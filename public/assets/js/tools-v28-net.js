/* ==========================================================================
   cfi.ccwu.cc — v2.8 Net / Calc / Daily / Ref additions
   ptr · randomip · transfer · bizdays · fee · iban · meeting · cidrref
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  function nErr(el, msg) { el.textContent = msg || ''; el.hidden = !msg; }
  const DAY = 86400000;

  /* ======================================================================
     1. PTR 反向解析名工具
     ====================================================================== */
  function parseV4(s) {
    const p = String(s || '').trim().split('.');
    if (p.length !== 4) throw new Error('IPv4 地址应为 4 段，例如 8.8.8.8。');
    return p.map((x) => { if (!/^\d{1,3}$/.test(x)) throw new Error('IPv4 每段应为 0–255 的整数。'); const n = Number(x); if (n > 255) throw new Error('IPv4 每段应在 0–255 之间。'); return n; });
  }
  function expandV6(addr) {
    let s = String(addr || '').trim().toLowerCase();
    if (s.startsWith('[') && s.endsWith(']')) s = s.slice(1, -1);
    if (s.includes('.')) {
      const last = s.lastIndexOf(':');
      if (last < 0) throw new Error('IPv6 地址格式不正确。');
      const v4 = parseV4(s.slice(last + 1));
      s = s.slice(0, last + 1) + ((v4[0] << 8) | v4[1]).toString(16) + ':' + ((v4[2] << 8) | v4[3]).toString(16);
    }
    const halves = s.split('::');
    if (halves.length > 2) throw new Error('IPv6 地址里只能出现一个 ::。');
    const left = halves[0] ? halves[0].split(':') : [];
    const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
    if (halves.length === 1 && left.length !== 8) throw new Error('IPv6 地址应有 8 组，每组 1–4 位十六进制。');
    if (halves.length === 2 && left.length + right.length > 7) throw new Error('IPv6 地址的 :: 展开后超过 8 组。');
    const need = 8 - left.length - right.length;
    const all = left.concat(Array(need).fill('0'), right);
    return all.map((g) => { if (!/^[0-9a-f]{1,4}$/.test(g)) throw new Error('IPv6 地址包含无效分组：' + g); return parseInt(g, 16); });
  }
  function compressV6(groups) {
    let bestStart = -1, bestLen = 0;
    for (let i = 0; i < 8;) {
      if (groups[i] !== 0) { i++; continue; }
      let j = i; while (j < 8 && groups[j] === 0) j++;
      if (j - i > bestLen) { bestLen = j - i; bestStart = i; }
      i = j;
    }
    const hex = (g) => g.toString(16);
    if (bestLen >= 2) {
      const left = groups.slice(0, bestStart).map(hex).join(':');
      const right = groups.slice(bestStart + bestLen).map(hex).join(':');
      return left + '::' + right;
    }
    return groups.map(hex).join(':');
  }
  BT.ptr = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="prMode">转换方向</label><select class="select select-sm" id="prMode"><option value="v4ptr" selected>IPv4 → PTR 域名</option><option value="ptrv4">PTR 域名 → IPv4</option><option value="v6ptr">IPv6 → PTR 域名（ip6.arpa）</option><option value="ptrv6">ip6.arpa → IPv6</option></select></div>
        </div>
        <div class="field">
          <label class="field-label" for="prIn">输入 <span id="prHint">例如 8.8.8.8</span></label>
          <input class="input input-mono" id="prIn" type="text" value="8.8.8.8" spellcheck="false" autocomplete="off" placeholder="输入 IP 或反向解析域名…">
        </div>
        <div class="result-box" id="prResult">
          <div class="result-head"><span class="result-title">转换结果</span><span class="hint" id="prKind"></span></div>
          <div class="v27-row-between"><code class="pr-out" id="prOut">—</code><button class="btn btn-secondary btn-sm" type="button" id="prCopy">复制结果</button></div>
        </div>
        <div class="alert alert-error" id="prError" hidden></div>
        <div class="v27-row" style="margin-top:14px">
          <button class="btn btn-primary btn-sm" type="button" id="prQuery">通过 DoH 查询 PTR 记录</button>
          <button class="btn btn-ghost btn-sm" type="button" id="prSample">载入示例</button>
          <span class="v27-note">换算纯本地完成；点击查询才向 Cloudflare DoH 发送 PTR 请求，直连受阻时自动经本站 Worker 同源兜底</span>
        </div>
        <div id="prDns" hidden></div>
        <div class="alert alert-info">PTR（Pointer Record）用于反向 DNS 解析：IPv4 使用 <code>in-addr.arpa</code>，IPv6 使用 <code>ip6.arpa</code>（32 个十六进制半字节倒序）。它只表示反向域名，不等于 IP 的真实归属。</div>
      </div>`;
    const modeEl = $('#prMode', root), inEl = $('#prIn', root), err = $('#prError', root), outEl = $('#prOut', root), kindEl = $('#prKind', root), hintEl = $('#prHint', root);
    let ptrName = '', lastResult = '';
    const SAMPLES = { v4ptr: '8.8.8.8', ptrv4: '8.8.8.8.in-addr.arpa', v6ptr: '2001:4860:4860::8888', ptrv6: '8.8.8.8.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.6.8.4.0.6.8.4.1.0.0.2.ip6.arpa' };
    const HINTS = { v4ptr: '例如 8.8.8.8', ptrv4: '例如 8.8.8.8.in-addr.arpa', v6ptr: '例如 2001:4860:4860::8888', ptrv6: '例如 ...ip6.arpa（32 段十六进制）' };
    function convert() {
      nErr(err, '');
      const mode = modeEl.value;
      hintEl.textContent = HINTS[mode];
      try {
        const v = inEl.value.trim();
        if (!v) { outEl.textContent = '—'; kindEl.textContent = ''; ptrName = ''; lastResult = ''; return; }
        if (mode === 'v4ptr') {
          const p = parseV4(v);
          ptrName = lastResult = p.slice().reverse().join('.') + '.in-addr.arpa';
          kindEl.textContent = 'IPv4 → PTR';
        } else if (mode === 'ptrv4') {
          const m = v.toLowerCase().replace(/\.$/, '').replace(/\.in-addr\.arpa$/, '');
          if (!/\.in-addr\.arpa$/.test(v.toLowerCase().replace(/\.$/, ''))) throw new Error('IPv4 的 PTR 域名应以 .in-addr.arpa 结尾。');
          const p = parseV4(m.split('.').reverse().join('.'));
          ptrName = v.toLowerCase().replace(/\.$/, '');
          lastResult = p.join('.');
          kindEl.textContent = 'PTR → IPv4';
        } else if (mode === 'v6ptr') {
          const groups = expandV6(v);
          const full = groups.map((g) => g.toString(16).padStart(4, '0')).join('');
          ptrName = lastResult = full.split('').reverse().join('.') + '.ip6.arpa';
          kindEl.textContent = 'IPv6 → PTR（展开 ' + compressV6(groups) + '）';
        } else {
          const low = v.toLowerCase().replace(/\.$/, '');
          if (!/\.ip6\.arpa$/.test(low)) throw new Error('IPv6 的 PTR 域名应以 .ip6.arpa 结尾。');
          const nibbles = low.replace(/\.ip6\.arpa$/, '').split('.').filter(Boolean);
          if (nibbles.length !== 32) throw new Error('ip6.arpa 域名应包含 32 段十六进制半字节，当前有 ' + nibbles.length + ' 段。');
          if (nibbles.some((x) => !/^[0-9a-f]$/.test(x))) throw new Error('ip6.arpa 每段只能是 0–9 / a–f 的一个字符。');
          const hex = nibbles.slice().reverse().join('');
          const groups = [];
          for (let i = 0; i < 32; i += 4) groups.push(parseInt(hex.slice(i, i + 4), 16));
          ptrName = low;
          lastResult = compressV6(groups);
          kindEl.textContent = 'ip6.arpa → IPv6';
        }
        outEl.textContent = lastResult;
      } catch (e) { outEl.textContent = '—'; kindEl.textContent = ''; lastResult = ''; ptrName = ''; nErr(err, e.message || '转换失败'); }
    }
    modeEl.addEventListener('change', () => {
      inEl.value = SAMPLES[modeEl.value]; $('#prDns', root).hidden = true; convert();
    });
    inEl.addEventListener('input', K.debounce(convert, 80));
    $('#prCopy', root).addEventListener('click', () => { if (lastResult) ctx.copy(lastResult, '结果已复制'); });
    $('#prSample', root).addEventListener('click', () => { inEl.value = SAMPLES[modeEl.value]; $('#prDns', root).hidden = true; convert(); });
    $('#prQuery', root).addEventListener('click', async () => {
      nErr(err, '');
      convert();
      if (err.hidden === false) return;
      if (!ptrName) { nErr(err, '请先输入有效的 IP 地址或 PTR 域名。'); return; }
      const box = $('#prDns', root), btn = $('#prQuery', root);
      btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 查询中…';
      try {
        let data = null, viaDirect = true, directErr = null;
        try {
          const res = await ctx.fetchTimeout('https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(ptrName) + '&type=PTR&ct=application/dns-json', { headers: { Accept: 'application/dns-json' }, cache: 'no-store' }, 3500);
          if (!res.ok) throw new Error('DNS 服务返回 HTTP ' + res.status);
          data = await res.json();
          if (!data || typeof data.Status !== 'number') throw new Error('响应格式异常');
        } catch (e) {
          directErr = e;
          const res = await ctx.fetchTimeout('/api/domain/doh?name=' + encodeURIComponent(ptrName) + '&type=PTR&resolver=cloudflare', { headers: { Accept: 'application/json' }, cache: 'no-store' }, 12000);
          if (!res.ok) throw new Error('DNS 服务返回 HTTP ' + res.status);
          data = await res.json();
          if (!data || typeof data.Status !== 'number') throw new Error('响应格式异常');
          viaDirect = false;
        }
        const ans = (data.Answer || []).filter((a) => a.type === 12);
        const source = viaDirect ? '直连 DoH' : '本站 Worker 同源兜底';
        if (!ans.length) {
          box.innerHTML = `<div class="alert alert-info">没有查询到 PTR 记录（${esc(ptrName)} · ${esc(source)}）。很多 IP 本来就没有配置反向 DNS。</div>`;
        } else {
          box.innerHTML = `<div class="result-box"><div class="result-head"><span class="result-title">DoH PTR 查询结果</span><span class="hint">${esc(ptrName)} · TTL ${ans[0].TTL || '—'}s · ${esc(source)}</span></div>${K.table(['主机名（PTR）'], ans.map((a) => `<tr class="is-copyable" ${K.copyAttrs(a.data, '已复制 PTR 记录')}><td class="mono">${esc(a.data)}</td></tr>`))}</div>`;
        }
        box.hidden = false;
      } catch (e) { box.hidden = true; nErr(err, 'PTR 查询失败：' + (e.message || '直连与同源兜底均不可用')); }
      btn.disabled = false; btn.textContent = '通过 DoH 查询 PTR 记录';
    });
    convert();
  };

  /* ======================================================================
     2. 随机网络地址生成（IP / MAC / 端口 / ULA）
     ====================================================================== */
  function randBig(bits) {
    const bytes = Math.ceil(bits / 8);
    const buf = new Uint8Array(bytes); crypto.getRandomValues(buf);
    let v = 0n; for (let i = 0; i < bytes; i++) v = (v << 8n) | BigInt(buf[i]);
    return v & ((1n << BigInt(bits)) - 1n);
  }
  function randRange(range) {
    if (range <= 1n) return 0n;
    const limit = (1n << 64n) - ((1n << 64n) % range);
    for (let i = 0; i < 20; i++) {
      const buf = new Uint8Array(8); crypto.getRandomValues(buf);
      let v = 0n; for (let j = 0; j < 8; j++) v = (v << 8n) | BigInt(buf[j]);
      if (v < limit) return v % range;
    }
    return randBig(63) % range;
  }
  function intToV4(n) { n >>>= 0; return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'); }
  function v6FromBig(v) {
    const groups = [];
    for (let i = 7; i >= 0; i--) groups.push(Number((v >> BigInt(i * 16)) & 0xFFFFn));
    return compressV6(groups);
  }
  function parseV4Cidr(str) {
    const s = String(str || '').trim();
    const m = /^(\d{1,3}(?:\.\d{1,3}){3})(?:\/(\d{1,2}))?$/.exec(s);
    if (!m) throw new Error('IPv4 CIDR 格式应为 192.168.1.0/24。');
    const oct = parseV4(m[1]);
    const prefix = m[2] == null ? 32 : Number(m[2]);
    if (prefix < 0 || prefix > 32) throw new Error('IPv4 前缀长度应在 0–32 之间。');
    const base = ((oct[0] << 24) | (oct[1] << 16) | (oct[2] << 8) | oct[3]) >>> 0;
    const mask = prefix === 0 ? 0 : (0xFFFFFFFF << (32 - prefix)) >>> 0;
    return { base: (base & mask) >>> 0, prefix, hostBits: 32 - prefix };
  }
  BT.randomip = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="riType">生成类型</label><select class="select select-sm" id="riType"><option value="ipv4" selected>随机 IPv4（CIDR 范围内）</option><option value="ipv6">随机 IPv6（前缀范围内）</option><option value="ula">随机 IPv6 ULA（fd00::/8）</option><option value="mac">随机 MAC 地址（本地管理）</option><option value="port">随机端口（1–65535）</option></select></div>
          <div class="field opt-field" id="riRangeWrap"><label class="field-label" for="riRange" id="riRangeLabel">IPv4 CIDR 范围</label><input class="input input-sm input-mono" id="riRange" type="text" value="192.168.1.0/24" style="width:190px"></div>
          <div class="field opt-field"><label class="field-label" for="riCount">生成数量</label><input class="input input-sm input-num" id="riCount" type="number" min="1" max="100" value="8" style="width:78px"></div>
          <label class="switch" id="riNoNetWrap" for="riNoNet"><input type="checkbox" id="riNoNet" checked><span class="switch-track" aria-hidden="true"></span><span>排除网络/广播地址</span></label>
          <div class="field opt-field" id="riMacFmtWrap" hidden><label class="field-label" for="riMacFmt">MAC 格式</label><select class="select select-sm" id="riMacFmt"><option value="colon" selected>aa:bb:cc:dd:ee:ff</option><option value="dash">AA-BB-CC-DD-EE-FF</option><option value="plain">aabbccddeeff</option></select></div>
        </div>
        <div class="v27-row">
          <button class="btn btn-primary" type="button" id="riRun">生成</button>
          <button class="btn btn-ghost btn-sm" type="button" id="riCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="riDownload">下载 TXT</button>
          <span class="v27-note" id="riNote">使用 Web Crypto 安全随机数生成，适合测试数据、造数与配置示例。</span>
        </div>
        <div class="alert alert-error" id="riError" hidden></div>
        <textarea class="textarea textarea-mono" id="riOut" readonly rows="10" placeholder="点击生成后结果会显示在这里"></textarea>
        <div id="riDupNote" class="hint"></div>
        <div class="alert alert-info">随机 IP 仅用于测试与示例，不代表真实可路由地址；MAC 地址首字节已设置为本地管理、单播位（<code>x2</code> / <code>x6</code> / <code>xA</code> / <code>xE</code>）。ULA 地址属于 <code>fd00::/8</code>，不会在公网路由。</div>
      </div>`;
    const typeEl = $('#riType', root), rangeEl = $('#riRange', root), countEl = $('#riCount', root), out = $('#riOut', root), err = $('#riError', root);
    function sync() {
      const t = typeEl.value;
      $('#riRangeWrap', root).hidden = !(t === 'ipv4' || t === 'ipv6');
      $('#riNoNetWrap', root).hidden = t !== 'ipv4';
      $('#riMacFmtWrap', root).hidden = t !== 'mac';
      const cfg = {
        ipv4: ['IPv4 CIDR 范围', '192.168.1.0/24', '在指定 IPv4 网段内随机取地址；/31 与 /32 不排除地址。'],
        ipv6: ['IPv6 前缀（如 2001:db8::/32）', '2001:db8::/32', '保留前缀位，随机填充剩余位。'],
        ula: ['', '', '生成 fd00::/8 内的唯一本地地址（ULA）。'],
        mac: ['', '', '生成 6 字节本地管理单播 MAC 地址。'],
        port: ['', '', '生成 1–65535 之间的 TCP / UDP 端口号。'],
      }[t];
      if (t === 'ipv4' || t === 'ipv6') { $('#riRangeLabel', root).textContent = cfg[0]; if (!rangeEl.dataset['t' + t]) rangeEl.dataset['t' + t] = cfg[1]; rangeEl.value = rangeEl.dataset['t' + t]; }
      $('#riNote', root).textContent = cfg[2];
    }
    function genV4(count, cidr, noNet) {
      const { base, hostBits } = parseV4Cidr(cidr);
      const total = 1n << BigInt(hostBits);
      let start = 0n, size = total;
      if (noNet && hostBits >= 2) { start = 1n; size = total - 2n; }
      const list = [];
      for (let i = 0; i < count; i++) {
        const off = randRange(size);
        const val = (BigInt(base) + start + off) & 0xFFFFFFFFn;
        list.push(intToV4(Number(val)));
      }
      return list;
    }
    function genV6(count, prefixStr, ula) {
      let fixed = ula ? (0xFDn << 120n) : 0n, prefix = 8;
      if (!ula) {
        const m = /^([0-9a-fA-F:.]+)\/(\d{1,3})$/.exec(String(prefixStr || '').trim());
        if (!m) throw new Error('IPv6 前缀格式应为 2001:db8::/32。');
        prefix = Number(m[2]);
        if (prefix < 0 || prefix > 128) throw new Error('IPv6 前缀长度应在 0–128 之间。');
        const groups = expandV6(m[1]);
        let v = 0n; groups.forEach((g) => { v = (v << 16n) | BigInt(g); });
        const keepMask = prefix === 0 ? 0n : (((1n << BigInt(prefix)) - 1n) << BigInt(128 - prefix));
        fixed = v & keepMask;
      }
      const freeBits = 128 - prefix;
      const outList = [];
      for (let i = 0; i < count; i++) {
        const r = freeBits > 0 ? randBig(freeBits) : 0n;
        outList.push(v6FromBig(fixed | r));
      }
      return outList;
    }
    function run() {
      nErr(err, '');
      try {
        const t = typeEl.value, count = Math.max(1, Math.min(100, Math.floor(Number(countEl.value) || 1)));
        let list;
        if (t === 'ipv4') list = genV4(count, rangeEl.value, $('#riNoNet', root).checked);
        else if (t === 'ipv6') list = genV6(count, rangeEl.value, false);
        else if (t === 'ula') list = genV6(count, '', true);
        else if (t === 'mac') {
          const fmt = $('#riMacFmt', root).value;
          list = [];
          for (let i = 0; i < count; i++) {
            const b = new Uint8Array(6); crypto.getRandomValues(b);
            b[0] = (b[0] | 0x02) & 0xFE;
            const hex = Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join(fmt === 'colon' ? ':' : fmt === 'dash' ? '-' : '');
            list.push(fmt === 'dash' ? hex.toUpperCase() : hex);
          }
        } else {
          list = [];
          for (let i = 0; i < count; i++) list.push(String(1 + Number(randRange(65535n))));
        }
        out.value = list.join('\n');
        rangeEl.dataset['t' + t] = rangeEl.value;
        const uniq = new Set(list).size;
        $('#riDupNote', root).textContent = `共生成 ${list.length} 条，去重后 ${uniq} 条。`;
      } catch (e) { out.value = ''; $('#riDupNote', root).textContent = ''; nErr(err, e.message || '生成失败'); }
    }
    typeEl.addEventListener('change', () => { sync(); run(); });
    rangeEl.addEventListener('change', () => { if (typeEl.value === 'ipv4' || typeEl.value === 'ipv6') rangeEl.dataset['t' + typeEl.value] = rangeEl.value; });
    countEl.addEventListener('change', run);
    $('#riNoNet', root).addEventListener('change', run);
    $('#riMacFmt', root).addEventListener('change', run);
    $('#riRun', root).addEventListener('click', run);
    $('#riCopy', root).addEventListener('click', () => { if (!out.value) { ctx.toast('请先生成'); return; } ctx.copy(out.value, '结果已复制'); });
    $('#riDownload', root).addEventListener('click', () => { if (!out.value) { ctx.toast('请先生成'); return; } ctx.download('random-addresses.txt', out.value + '\n'); });
    sync(); run();
  };

  /* ======================================================================
     3. 传输时间计算器
     ====================================================================== */
  BT.transfer = function (root, ctx) {
    const UNITS = { MB: 1000000, GB: 1000000000, TB: 1000000000000, MiB: 1048576, GiB: 1073741824 };
    function fmtDuration(sec) {
      if (!isFinite(sec)) return '—';
      if (sec < 1) return (sec * 1000).toFixed(0) + ' 毫秒';
      if (sec < 60) return sec.toFixed(2) + ' 秒';
      if (sec < 3600) return Math.floor(sec / 60) + ' 分 ' + (sec % 60).toFixed(1) + ' 秒';
      if (sec < 86400) return Math.floor(sec / 3600) + ' 小时 ' + Math.floor((sec % 3600) / 60) + ' 分';
      return Math.floor(sec / 86400) + ' 天 ' + Math.floor((sec % 86400) / 3600) + ' 小时';
    }
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="trSize">文件大小</label><div class="v27-row" style="gap:6px"><input class="input input-sm input-num" id="trSize" type="number" min="0" step="any" value="1" style="width:110px"><select class="select select-sm" id="trSizeUnit"><option value="MB" selected>MB（10^6）</option><option value="GB">GB（10^9）</option><option value="TB">TB（10^12）</option><option value="MiB">MiB（1024²）</option><option value="GiB">GiB（1024³）</option></select></div></div>
          <div class="field opt-field"><label class="field-label" for="trSpeed">带宽 / 速度</label><div class="v27-row" style="gap:6px"><input class="input input-sm input-num" id="trSpeed" type="number" min="0" step="any" value="100" style="width:100px"><select class="select select-sm" id="trSpeedUnit"><option value="mbps" selected>Mbps（兆比特/秒）</option><option value="gbps">Gbps（千兆比特/秒）</option><option value="mbs">MB/s（兆字节/秒）</option></select></div></div>
          <div class="field opt-field"><label class="field-label" for="trOverhead">协议开销 %</label><input class="input input-sm input-num" id="trOverhead" type="number" min="0" max="100" step="0.1" value="3" style="width:90px"></div>
        </div>
        <div class="stat-tiles" id="trStats"></div>
        <div class="alert alert-error" id="trError" hidden></div>
        <div id="trTable"></div>
        <div class="alert alert-info">计算方式：比特数 = 字节数 × 8 × (1 + 开销%)，带宽按 1 Mbps = 10^6 bit/s（十进制）。结果未计入服务器限速、磁盘读写与网络抖动，仅供参考。</div>
      </div>`;
    const err = $('#trError', root);
    function run() {
      nErr(err, '');
      const size = Number($('#trSize', root).value), speed = Number($('#trSpeed', root).value), overhead = Number($('#trOverhead', root).value) || 0;
      if (!(size > 0)) { nErr(err, '请输入大于 0 的文件大小。'); $('#trStats', root).innerHTML = ''; $('#trTable', root).innerHTML = ''; return; }
      if (!(speed > 0)) { nErr(err, '请输入大于 0 的带宽或速度。'); $('#trStats', root).innerHTML = ''; $('#trTable', root).innerHTML = ''; return; }
      const bytes = size * UNITS[$('#trSizeUnit', root).value];
      const su = $('#trSpeedUnit', root).value;
      const bps = su === 'mbps' ? speed * 1e6 : su === 'gbps' ? speed * 1e9 : speed * 8e6;
      const sec = bytes * 8 * (1 + overhead / 100) / bps;
      const effMbps = bps / 1e6;
      $('#trStats', root).innerHTML = K.statTiles([
        ['预计耗时', fmtDuration(sec), ''],
        ['数据量', K.fmtBytes(bytes), bytes.toLocaleString('en-US') + ' 字节'],
        ['有效速率', effMbps >= 1000 ? (effMbps / 1000).toFixed(2) + ' Gbps' : effMbps.toFixed(1) + ' Mbps', '含 ' + overhead + '% 开销'],
        ['每秒传输', K.fmtBytes(bytes / Math.max(sec, 1e-9)) + '/s', ''],
      ], 0);
      const refSpeeds = [10, 50, 100, 500, 1000, 2500];
      $('#trTable', root).innerHTML = K.table(['常见带宽', '预计耗时', '每小时可传输'], refSpeeds.map((mbps) => {
        const t = bytes * 8 * (1 + overhead / 100) / (mbps * 1e6);
        return `<tr><td class="mono">${mbps} Mbps</td><td class="mono">${esc(fmtDuration(t))}</td><td class="mono">${esc(K.fmtBytes(mbps * 1e6 / 8 * 3600))}</td></tr>`;
      }));
    }
    ['trSize', 'trSizeUnit', 'trSpeed', 'trSpeedUnit', 'trOverhead'].forEach((id) => { $('#' + id, root).addEventListener('input', K.debounce(run, 80)); $('#' + id, root).addEventListener('change', run); });
    run();
  };

  /* ======================================================================
     4. 工作日计算器
     ====================================================================== */
  function parseYmd(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
    if (!m) throw new Error('日期格式应为 YYYY-MM-DD。');
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) throw new Error('无效日期：' + s);
    return d;
  }
  function fmtYmd(d) { return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); }
  function parseDateSet(text) {
    const set = new Set();
    String(text || '').split(/[\s,，;；]+/).forEach((p) => { if (p.trim()) set.add(fmtYmd(parseYmd(p.trim()))); });
    return set;
  }
  function isBusinessDay(d, holidays, extraWork) {
    const key = fmtYmd(d), wd = d.getUTCDay();
    if (extraWork.has(key)) return true;
    if (holidays.has(key)) return false;
    return wd !== 0 && wd !== 6;
  }
  BT.bizdays = function (root, ctx) {
    const today = fmtYmd(new Date());
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="bdMode">计算方式</label><select class="select select-sm" id="bdMode"><option value="add" selected>起始日期 + N 个工作日</option><option value="diff">两个日期之间的工作日</option></select></div>
          <div class="field opt-field"><label class="field-label" for="bdStart">起始日期</label><input class="input input-sm input-mono" id="bdStart" type="date" value="${today}"></div>
          <div class="field opt-field" id="bdDaysWrap"><label class="field-label" for="bdDays">工作日天数 <span>可为负数</span></label><input class="input input-sm input-num" id="bdDays" type="number" step="1" value="5" style="width:92px"></div>
          <div class="field opt-field" id="bdEndWrap" hidden><label class="field-label" for="bdEnd">结束日期（含当天）</label><input class="input input-sm input-mono" id="bdEnd" type="date" value="${today}"></div>
        </div>
        <div class="v27-grid-2">
          <div class="field"><label class="field-label" for="bdHolidays">额外节假日 <span>每行/空格分隔 YYYY-MM-DD</span></label><textarea class="textarea textarea-mono" id="bdHolidays" rows="3" placeholder="例如 2026-10-01 2026-10-02" spellcheck="false"></textarea></div>
          <div class="field"><label class="field-label" for="bdExtra">调休工作日 <span>周末但需要上班的日期</span></label><textarea class="textarea textarea-mono" id="bdExtra" rows="3" placeholder="例如 2026-10-10" spellcheck="false"></textarea></div>
        </div>
        <div class="v27-row"><button class="btn btn-primary" type="button" id="bdRun">计算</button><span class="v27-note" id="bdNote">默认排除周六、周日；可叠加自定义节假日与调休工作日。</span></div>
        <div class="alert alert-error" id="bdError" hidden></div>
        <div class="stat-tiles" id="bdStats"></div>
        <div id="bdDetail"></div>
        <div class="alert alert-info">日期按 UTC 日历日计算，避免时区与夏令时偏差。工作日之间的差异按“含起始日与结束日”统计（若起止顺序相反会自动交换）。</div>
      </div>`;
    const modeEl = $('#bdMode', root), err = $('#bdError', root);
    const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    function sync() { const m = modeEl.value; $('#bdDaysWrap', root).hidden = m !== 'add'; $('#bdEndWrap', root).hidden = m !== 'diff'; }
    function run() {
      nErr(err, '');
      try {
        const start = parseYmd($('#bdStart', root).value);
        const holidays = parseDateSet($('#bdHolidays', root).value);
        const extraWork = parseDateSet($('#bdExtra', root).value);
        if (modeEl.value === 'add') {
          const n = Math.trunc(Number($('#bdDays', root).value) || 0);
          if (Math.abs(n) > 5000) throw new Error('工作日天数请控制在 ±5000 以内。');
          let d = new Date(start.getTime()), step = n >= 0 ? 1 : -1, left = Math.abs(n), passed = 0;
          while (left > 0) {
            d = new Date(d.getTime() + step * DAY);
            if (isBusinessDay(d, holidays, extraWork)) left--;
            passed++;
            if (passed > 40000) throw new Error('日期超出可计算范围，请减少天数。');
          }
          const weekends = Array.from({ length: passed }, (_, i) => i + 1).filter((k) => { const x = new Date(start.getTime() + step * k * DAY); return !isBusinessDay(x, holidays, extraWork); }).length;
          $('#bdStats', root).innerHTML = K.statTiles([
            ['起始日期', fmtYmd(start), WD[start.getUTCDay()]],
            ['结果日期', fmtYmd(d), WD[d.getUTCDay()]],
            ['跨越日历天', passed + ' 天', n === 0 ? '未移动' : (n > 0 ? '向后推 ' + n + ' 个工作日' : '向前推 ' + Math.abs(n) + ' 个工作日')],
            ['跳过非工作日', weekends + ' 天', '周末 / 节假日'],
          ], 1);
          $('#bdDetail', root).innerHTML = K.kv([['计算方式', (n >= 0 ? '向后' : '向前') + '推进 ' + Math.abs(n) + ' 个工作日'], ['结果日期', fmtYmd(d) + '（' + WD[d.getUTCDay()] + '）'], ['节假日数量', holidays.size + ' 天'], ['调休工作日', extraWork.size + ' 天']], true);
        } else {
          let a = start, b = parseYmd($('#bdEnd', root).value);
          if (a > b) { const t = a; a = b; b = t; }
          let total = 0, biz = 0, hol = 0;
          for (let t = a.getTime(); t <= b.getTime(); t += DAY) {
            const d = new Date(t); const key = fmtYmd(d); total++;
            if (isBusinessDay(d, holidays, extraWork)) biz++;
            else if (holidays.has(key) && d.getUTCDay() !== 0 && d.getUTCDay() !== 6) hol++;
          }
          $('#bdStats', root).innerHTML = K.statTiles([
            ['工作日', biz + ' 天', '含起始与结束'],
            ['日历天数', total + ' 天', ''],
            ['周末 / 非工作日', (total - biz) + ' 天', ''],
            ['涉及节假日', hol + ' 天', '自定义列表'],
          ], 0);
          $('#bdDetail', root).innerHTML = K.kv([['起始日期', fmtYmd(a) + '（' + WD[a.getUTCDay()] + '）'], ['结束日期', fmtYmd(b) + '（' + WD[b.getUTCDay()] + '）'], ['工作日', biz + ' 天'], ['非工作日', (total - biz) + ' 天']], true);
        }
      } catch (e) { $('#bdStats', root).innerHTML = ''; $('#bdDetail', root).innerHTML = ''; nErr(err, e.message || '计算失败'); }
    }
    modeEl.addEventListener('change', () => { sync(); run(); });
    ['bdStart', 'bdEnd', 'bdDays', 'bdHolidays', 'bdExtra'].forEach((id) => { $('#' + id, root).addEventListener('input', K.debounce(run, 120)); $('#' + id, root).addEventListener('change', run); });
    $('#bdRun', root).addEventListener('click', run);
    sync(); run();
  };

  /* ======================================================================
     5. 手续费 / 到账计算器
     ====================================================================== */
  BT.fee = function (root, ctx) {
    const PRESETS = {
      custom: { label: '自定义', rate: 0, fixed: 0 },
      paypal: { label: 'PayPal（跨境参考）', rate: 4.4, fixed: 0.3 },
      stripe: { label: 'Stripe（参考）', rate: 2.9, fixed: 0.3 },
      alipay: { label: '支付宝（参考）', rate: 0.6, fixed: 0 },
      wechat: { label: '微信支付（参考）', rate: 0.6, fixed: 0 },
      card: { label: '信用卡收单（参考）', rate: 2.5, fixed: 0.3 },
    };
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="feMode">计算方式</label><select class="select select-sm" id="feMode"><option value="gross" selected>已知收款金额 → 算到账</option><option value="net">想拿到手金额 → 倒推应收</option></select></div>
          <div class="field opt-field"><label class="field-label" for="fePreset">平台费率预设</label><select class="select select-sm" id="fePreset">${Object.keys(PRESETS).map((k) => `<option value="${k}"${k === 'paypal' ? ' selected' : ''}>${esc(PRESETS[k].label)}</option>`).join('')}</select></div>
          <div class="field opt-field"><label class="field-label" for="feUnit">金额单位</label><select class="select select-sm" id="feUnit"><option value="" selected>元 / 通用</option><option value="$">$</option><option value="€">€</option><option value="£">£</option><option value="¥">¥</option></select></div>
          <div class="field opt-field"><label class="field-label" for="feAmount">金额</label><input class="input input-sm input-num" id="feAmount" type="number" min="0" step="0.01" value="100" style="width:110px"></div>
          <div class="field opt-field"><label class="field-label" for="feRate">手续费率 %</label><input class="input input-sm input-num" id="feRate" type="number" min="0" max="100" step="0.01" value="4.4" style="width:90px"></div>
          <div class="field opt-field"><label class="field-label" for="feFixed">固定手续费</label><input class="input input-sm input-num" id="feFixed" type="number" min="0" step="0.01" value="0.3" style="width:90px"></div>
        </div>
        <div class="stat-tiles" id="feStats"></div>
        <div class="alert alert-error" id="feError" hidden></div>
        <div id="feTable"></div>
        <div class="alert alert-info">实际费率 = 手续费 ÷ 收款金额。各平台费率会因国家/地区、卡种、币种与账户类型不同而变化，预设仅作快速估算，请以平台官方页面为准；所有计算在浏览器本地完成。</div>
      </div>`;
    const err = $('#feError', root);
    function fmtMoney(v, unit) { return (unit || '') + v.toFixed(2); }
    function run() {
      nErr(err, '');
      const mode = $('#feMode', root).value, unit = $('#feUnit', root).value;
      const amount = Number($('#feAmount', root).value), rate = Number($('#feRate', root).value), fixed = Number($('#feFixed', root).value) || 0;
      if (!(amount >= 0) || !(rate >= 0) || rate >= 100) { nErr(err, '请输入有效的金额（≥0）与手续费率（0–100%）。'); $('#feStats', root).innerHTML = ''; $('#feTable', root).innerHTML = ''; return; }
      const r = rate / 100;
      let gross, net, fee;
      if (mode === 'gross') { gross = amount; fee = gross * r + fixed; net = gross - fee; }
      else { net = amount; gross = (net + fixed) / (1 - r); fee = gross - net; }
      if (!isFinite(gross) || !isFinite(net)) { nErr(err, '无法计算，请检查费率。'); return; }
      const effRate = gross > 0 ? fee / gross * 100 : 0;
      $('#feStats', root).innerHTML = K.statTiles([
        [mode === 'gross' ? '客户支付' : '目标到手', fmtMoney(gross), ''],
        [mode === 'gross' ? '实际到账' : '需收款（含手续费）', fmtMoney(net), ''],
        ['手续费', fmtMoney(fee), `${rate}% + ${fixed}`],
        ['实际费率', effRate.toFixed(2) + '%', '手续费 ÷ 应收'],
      ], mode === 'gross' ? 1 : 1);
      const scenarios = [20, 50, 100, 200, 500, 1000, 2000, 5000];
      $('#feTable', root).innerHTML = K.table(['收款金额', '手续费', '实际到账', '实际费率'], scenarios.map((g) => {
        const f = g * r + fixed, n = g - f;
        return `<tr><td class="mono">${esc(unit + g.toFixed(2))}</td><td class="mono">${esc(unit + f.toFixed(2))}</td><td class="mono">${esc(unit + n.toFixed(2))}</td><td class="mono">${g > 0 ? (f / g * 100).toFixed(2) + '%' : '—'}</td></tr>`;
      }));
    }
    $('#fePreset', root).addEventListener('change', () => {
      const p = PRESETS[$('#fePreset', root).value];
      $('#feRate', root).value = p.rate; $('#feFixed', root).value = p.fixed; run();
    });
    ['feMode', 'feUnit', 'feAmount', 'feRate', 'feFixed'].forEach((id) => { $('#' + id, root).addEventListener('input', K.debounce(run, 80)); $('#' + id, root).addEventListener('change', run); });
    run();
  };

  /* ======================================================================
     6. IBAN 校验与格式化
     ====================================================================== */
  const IBAN_LENGTHS = { AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22, BH: 22, BR: 29, BY: 28, CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22, DK: 18, DO: 28, EE: 20, EG: 29, ES: 24, FI: 18, FO: 18, FR: 27, GB: 22, GE: 22, GI: 23, GL: 18, GR: 27, GT: 28, HR: 21, HU: 28, IE: 22, IL: 23, IQ: 23, IS: 26, IT: 27, JO: 30, KW: 30, KZ: 20, LB: 28, LC: 32, LI: 21, LT: 20, LU: 20, LV: 21, LY: 25, MC: 27, MD: 24, ME: 22, MK: 19, MR: 27, MT: 31, MU: 30, NL: 18, NO: 15, PK: 24, PL: 28, PS: 29, PT: 25, QA: 29, RO: 24, RS: 22, SA: 24, SC: 31, SD: 18, SE: 24, SI: 19, SK: 24, SM: 27, ST: 25, SV: 28, TL: 23, TN: 24, TR: 26, UA: 29, VA: 22, VG: 24, XK: 20, YE: 30 };
  function mod97(str) {
    let rem = 0;
    for (let i = 0; i < str.length; i++) rem = (rem * 10 + Number(str[i])) % 97;
    return rem;
  }
  function ibanValidate(raw) {
    const clean = String(raw || '').toUpperCase().replace(/\s+/g, '');
    if (!clean) throw new Error('请输入 IBAN。');
    if (!/^[A-Z0-9]+$/.test(clean)) throw new Error('IBAN 只能包含字母和数字（可含空格）。');
    if (clean.length < 15 || clean.length > 34) throw new Error('IBAN 长度应在 15–34 位之间，当前 ' + clean.length + ' 位。');
    const cc = clean.slice(0, 2), check = clean.slice(2, 4);
    if (!/^[A-Z]{2}$/.test(cc)) throw new Error('前两位应为国家代码（如 DE、GB、NL）。');
    if (!/^\d{2}$/.test(check)) throw new Error('第 3–4 位应为两位校验码。');
    const expected = IBAN_LENGTHS[cc];
    if (expected && clean.length !== expected) throw new Error(`${cc} 的 IBAN 应为 ${expected} 位，当前 ${clean.length} 位。`);
    const rearranged = clean.slice(4) + cc + check;
    let digits = '';
    for (const ch of rearranged) digits += /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    const rem = mod97(digits);
    if (rem !== 1) throw new Error('MOD 97 校验失败（余数 ' + rem + '），IBAN 无效。');
    const groups = clean.replace(/(.{4})/g, '$1 ').trim();
    return { clean, formatted: groups, cc, check, bban: clean.slice(4), expected: expected || null, valid: true };
  }
  BT.iban = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field">
          <label class="field-label" for="ibIn">IBAN 号码 <span>可带空格，例如 GB82 WEST 1234 5698 7654 32</span></label>
          <input class="input input-mono" id="ibIn" type="text" placeholder="输入 IBAN…" spellcheck="false" autocomplete="off" value="GB82 WEST 1234 5698 7654 32">
        </div>
        <div class="v27-row"><button class="btn btn-primary btn-sm" type="button" id="ibRun">校验并格式化</button><button class="btn btn-ghost btn-sm" type="button" id="ibSampleDE">载入 DE 示例</button><button class="btn btn-ghost btn-sm" type="button" id="ibSampleBad">载入错误示例</button><button class="btn btn-ghost btn-sm" type="button" id="ibCopy">复制格式化结果</button></div>
        <div class="alert alert-error" id="ibError" hidden></div>
        <div id="ibResult"></div>
        <div class="alert alert-info">校验规则：移除空格并转大写 → 取前 4 位移到末尾 → 字母替换为 10–35 → 对 97 取模，余数必须为 1；同时核对国家代码对应的 IBAN 长度。校验通过不代表账户真实存在。</div>
      </div>`;
    const input = $('#ibIn', root), err = $('#ibError', root), box = $('#ibResult', root);
    let current = null;
    function run() {
      nErr(err, ''); box.innerHTML = ''; current = null;
      try {
        const info = ibanValidate(input.value);
        current = info;
        box.innerHTML = `<div class="result-box"><div class="result-head"><span class="result-title">IBAN 有效</span><span class="badge badge-acid">MOD 97 = 1</span></div>
          <div class="pr-out" style="margin-bottom:10px">${esc(info.formatted)}</div>
          ${K.kv([['国家 / 地区代码', info.cc], ['校验码', info.check], ['BBAN 长度', info.bban.length + ' 位'], ['总长度', info.clean.length + ' 位' + (info.expected ? '（符合标准）' : '（未收录国家，按通用规则校验）')], ['BBAN', info.bban], ['格式化分组', info.formatted]], true)}
        </div>`;
      } catch (e) { nErr(err, e.message || 'IBAN 无效'); }
    }
    input.addEventListener('input', K.debounce(run, 100));
    $('#ibRun', root).addEventListener('click', run);
    $('#ibSampleDE', root).addEventListener('click', () => { input.value = 'DE89 3704 0044 0532 0130 00'; run(); });
    $('#ibSampleBad', root).addEventListener('click', () => { input.value = 'GB82 WEST 1234 5698 7654 33'; run(); });
    $('#ibCopy', root).addEventListener('click', () => { if (current) ctx.copy(current.formatted, '格式化 IBAN 已复制'); else ctx.toast('还没有有效的 IBAN'); });
    run();
  };

  /* ======================================================================
     7. 跨时区会议时间规划
     ====================================================================== */
  const MEETING_ZONES = [
    ['Asia/Shanghai', '北京 / 上海（中国）'], ['Asia/Hong_Kong', '香港'], ['Asia/Taipei', '台北'], ['Asia/Tokyo', '东京'], ['Asia/Seoul', '首尔'],
    ['Asia/Singapore', '新加坡'], ['Asia/Bangkok', '曼谷'], ['Asia/Kolkata', '孟买 / 新德里'], ['Asia/Dubai', '迪拜'], ['Europe/Moscow', '莫斯科'],
    ['Europe/Berlin', '柏林 / 巴黎 / 罗马'], ['Europe/London', '伦敦'], ['Europe/Lisbon', '里斯本'], ['Africa/Cairo', '开罗'], ['Africa/Johannesburg', '约翰内斯堡'],
    ['America/New_York', '纽约 / 多伦多'], ['America/Chicago', '芝加哥'], ['America/Denver', '丹佛'], ['America/Los_Angeles', '洛杉矶 / 温哥华'],
    ['America/Sao_Paulo', '圣保罗'], ['America/Mexico_City', '墨西哥城'], ['Australia/Sydney', '悉尼 / 墨尔本'], ['Pacific/Auckland', '奥克兰'], ['Pacific/Honolulu', '檀香山'],
  ];
  const DEFAULT_MEETING = ['Asia/Shanghai', 'Asia/Tokyo', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'Australia/Sydney'];
  function tzParts(ms, tz) {
    const dtf = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    const o = {};
    dtf.formatToParts(new Date(ms)).forEach((p) => { o[p.type] = p.value; });
    return { y: Number(o.year), mo: Number(o.month), d: Number(o.day), h: Number(o.hour), mi: Number(o.minute) };
  }
  function tzOffsetAt(ms, tz) { const p = tzParts(ms, tz); return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi) - Math.floor(ms / 60000) * 60000; }
  function wallToUtc(y, mo, d, h, mi, tz) {
    const guess = Date.UTC(y, mo - 1, d, h, mi);
    let utc = guess - tzOffsetAt(guess, tz);
    utc = guess - tzOffsetAt(utc, tz);
    return utc;
  }
  function ymdInTz(ms, tz) { const p = tzParts(ms, tz); return p.y + '-' + String(p.mo).padStart(2, '0') + '-' + String(p.d).padStart(2, '0'); }
  BT.meeting = function (root, ctx) {
    const now = new Date();
    const today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="mtBase">基准时区</label><select class="select select-sm" id="mtBase">${MEETING_ZONES.map(([tz, name]) => `<option value="${tz}"${tz === 'Asia/Shanghai' ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select></div>
          <div class="field opt-field"><label class="field-label" for="mtDate">基准日期</label><input class="input input-sm input-mono" id="mtDate" type="date" value="${today}"></div>
          <div class="field opt-field"><label class="field-label" for="mtTime">开始时间</label><input class="input input-sm input-mono" id="mtTime" type="time" value="15:00"></div>
          <div class="field opt-field"><label class="field-label" for="mtDur">会议时长</label><select class="select select-sm" id="mtDur"><option value="30">30 分钟</option><option value="45">45 分钟</option><option value="60" selected>1 小时</option><option value="90">1.5 小时</option><option value="120">2 小时</option></select></div>
        </div>
        <div class="micro-label" style="margin:4px 0 8px">参与地区（勾选后加入对照表）</div>
        <div class="mt-zones" id="mtZones">${MEETING_ZONES.map(([tz, name]) => `<label class="mt-zone"><input type="checkbox" value="${tz}"${DEFAULT_MEETING.includes(tz) ? ' checked' : ''}><span>${esc(name)}</span></label>`).join('')}</div>
        <div class="alert alert-error" id="mtError" hidden></div>
        <div class="stat-tiles" id="mtStats"></div>
        <div id="mtTable"></div>
        <div class="alert alert-info">“工作时间”按当地时间 09:00–18:00 判断，仅覆盖所选会议时段的第一天；跨日会议会标注 +1 / -1 天。时区数据来自浏览器内置的 IANA 时区数据库，已自动考虑夏令时。</div>
      </div>`;
    const err = $('#mtError', root);
    function run() {
      nErr(err, '');
      try {
        const baseTz = $('#mtBase', root).value;
        const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec($('#mtDate', root).value);
        const tm = /^(\d{2}):(\d{2})$/.exec($('#mtTime', root).value);
        if (!dm) throw new Error('请选择有效的基准日期。');
        if (!tm) throw new Error('请选择有效的开始时间。');
        const startUtc = wallToUtc(Number(dm[1]), Number(dm[2]), Number(dm[3]), Number(tm[1]), Number(tm[2]), baseTz);
        const dur = Number($('#mtDur', root).value) || 60;
        const endUtc = startUtc + dur * 60000;
        const checked = $$('#mtZones input:checked', root).map((el) => el.value);
        if (!checked.length) throw new Error('请至少勾选一个参与地区。');
        const baseYmd = ymdInTz(startUtc, baseTz);
        const rows = checked.map((tz) => {
          const p = tzParts(startUtc, tz), pEnd = tzParts(endUtc, tz);
          const ymd = ymdInTz(startUtc, tz);
          const dayDiff = Math.round((Date.parse(ymd + 'T00:00:00Z') - Date.parse(baseYmd + 'T00:00:00Z')) / DAY);
          const wd = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date(Date.parse(ymd + 'T00:00:00Z')).getUTCDay()];
          const startMin = p.h * 60 + p.mi, endMin = startMin + dur;
          const overlap = Math.max(0, Math.min(endMin, 18 * 60) - Math.max(startMin, 9 * 60));
          const works = overlap > 0;
          const name = (MEETING_ZONES.find((z) => z[0] === tz) || [tz, tz])[1];
          return { tz, name, p, pEnd, ymd, dayDiff, wd, works, overlap, startStr: String(p.h).padStart(2, '0') + ':' + String(p.mi).padStart(2, '0'), endStr: String(pEnd.h).padStart(2, '0') + ':' + String(pEnd.mi).padStart(2, '0') };
        });
        rows.sort((a, b) => b.overlap - a.overlap);
        const workCount = rows.filter((r) => r.works).length;
        $('#mtStats', root).innerHTML = K.statTiles([
          ['基准时间', baseTz.split('/').pop().replace('_', ' ') + ' ' + $('#mtTime', root).value, $('#mtDate', root).value],
          ['会议时长', dur + ' 分钟', ''],
          ['处于工作时间', workCount + ' / ' + rows.length + ' 个地区', '当地时间 09–18 点'],
          ['UTC 时间', new Date(startUtc).toISOString().slice(0, 16).replace('T', ' '), 'UTC'],
        ], 2);
        $('#mtTable', root).innerHTML = `<div class="table-wrap"><table class="data-table"><thead><tr><th>地区</th><th>当地日期</th><th>当地会议时间</th><th>日期偏移</th><th>状态</th></tr></thead><tbody>${rows.map((r) => `<tr data-tz="${esc(r.tz)}" class="${r.works ? 'is-work' : ''}"><td><strong>${esc(r.name)}</strong><br><span class="hint">${esc(r.tz)}</span></td><td class="mono">${esc(r.ymd)} ${esc(r.wd)}</td><td class="mono"><strong>${esc(r.startStr)} – ${esc(r.endStr)}</strong></td><td class="mono">${r.dayDiff === 0 ? '同一天' : r.dayDiff > 0 ? '+' + r.dayDiff + ' 天' : r.dayDiff + ' 天'}</td><td>${r.works ? '<span class="badge badge-acid">工作时间</span>' : '<span class="badge">非工作时间</span>'}</td></tr>`).join('')}</tbody></table></div>`;
      } catch (e) { $('#mtStats', root).innerHTML = ''; $('#mtTable', root).innerHTML = ''; nErr(err, e.message || '计算失败'); }
    }
    ['mtBase', 'mtDate', 'mtTime', 'mtDur'].forEach((id) => { $('#' + id, root).addEventListener('input', K.debounce(run, 100)); $('#' + id, root).addEventListener('change', run); });
    $('#mtZones', root).addEventListener('change', run);
    run();
  };

  /* ======================================================================
     8. CIDR 速查表
     ====================================================================== */
  BT.cidrref = function (root, ctx) {
    const rows = [];
    const USES = { 0: '默认路由 / 全部 IPv4', 8: '大型网络（如 10.0.0.0/8）', 16: '中型网络 / 私有网段', 24: '常见家庭 / 办公局域网', 25: '拆分 /24 为两个半区', 26: '小型子网', 27: '部门 / 小组子网', 28: '小型点对点分组', 29: '6 台主机的小子网', 30: '点对点链路（2 台主机）', 31: '点对点 / RFC 3021', 32: '单一主机地址' };
    for (let p = 0; p <= 32; p++) {
      const mask = p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0;
      const wild = (~mask) >>> 0;
      const addrCount = Math.pow(2, 32 - p);
      const usable = p >= 31 ? (p === 31 ? 2 : 1) : Math.max(0, addrCount - 2);
      const use = USES[p] || (p < 24 ? '大型子网划分' : '小型子网划分');
      rows.push({
        title: '/' + p, sub: intToV4(mask), cat: 'IPv4',
        desc: `掩码 ${intToV4(mask)} · 通配符 ${intToV4(wild)} · 地址数 ${addrCount.toLocaleString('en-US')} · 可用主机 ${usable.toLocaleString('en-US')} · ${use}`,
        p, mask: intToV4(mask), wild: intToV4(wild), addrCount: addrCount.toLocaleString('en-US'), usable: usable.toLocaleString('en-US'), use, search: ['ipv4', '子网', '掩码', 'netmask', use],
      });
    }
    const V6 = [
      [0, '::/0', '默认路由 / 全部 IPv6 地址'], [16, '2000::/3 之外的部分前缀', '聚合与分配大块'], [32, '2001:db8::/32', '文档示例 / ISP 大块分配'],
      [48, '2001:db8:1::/48', '站点（Site）分配'], [56, '2001:db8:1:2::/56', '多子网站点（常见云/企业）'], [64, '2001:db8:1:2::/64', '单个 LAN 子网（SLAAC 标准）'],
      [96, '前 96 位固定，后 32 位主机', '小规模点对点 / 隧道'], [112, '前 112 位固定', '小范围地址池'], [120, '前 120 位固定', '约 256 个地址的小子网'], [128, '单个 IPv6 地址', '主机路由'],
    ];
    V6.forEach(([p, ex, use]) => {
      const addrCount = p === 0 ? '2^128 ≈ 3.4×10^38' : p === 128 ? '1' : '2^' + (128 - p) + '（≈ ' + (Math.pow(2, 128 - p) >= 1e12 ? (Math.pow(2, 128 - p)).toExponential(2) : (Math.pow(2, 128 - p)).toLocaleString('en-US')) + '）';
      rows.push({ title: '/' + p, sub: 'IPv6', cat: 'IPv6', desc: `${ex} · 地址数 ${addrCount} · ${use}`, p, mask: 'IPv6 /' + p, wild: addrCount, addrCount, usable: '—（IPv6 通常不做广播地址）', use, search: ['ipv6', '前缀', '子网', 'prefix', use] });
    });
    K.reference(root, ctx, {
      prefix: 'cr',
      searchHint: '前缀、掩码或用途',
      placeholder: '搜索 /24、255.255.255.0、局域网、SLAAC…',
      heads: ['前缀', '子网掩码 / 示例', '通配符 / 地址数', '地址数量', 'IPv4 可用主机', '典型用途'],
      rows,
      row(r) {
        const subText = r.mask + (r.cat === 'IPv6' ? '' : ' · ' + r.sub);
        return `<tr class="is-copyable" ${K.copyAttrs(r.cat === 'IPv4' ? '/' + r.p + ' ' + r.mask : '/' + r.p, '已复制 ' + r.cat + ' /' + r.p + ' 信息')}>
          <td class="mono"><strong>/${r.p}</strong></td>
          <td class="mono">${esc(r.cat === 'IPv4' ? r.mask : r.sub)}</td>
          <td class="mono">${esc(r.wild)}</td>
          <td class="mono">${esc(r.addrCount)}</td>
          <td class="mono">${esc(r.usable)}</td>
          <td>${esc(r.use)}</td>
        </tr>`;
      },
      footnote: '点击任意行可复制前缀信息；IPv4 可用主机数已扣除网络地址与广播地址（/31 与 /32 按 RFC 3021 特殊处理）。',
    });
  };
})();