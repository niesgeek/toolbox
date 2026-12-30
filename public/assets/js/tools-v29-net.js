/* ==========================================================================
   cfi.ccwu.cc — v2.9 Net Box addition
   range2cidr · IPv4 地址范围与 CIDR 互转
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  function parseIPv4(str) {
    const s = String(str || '').trim();
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
    if (!m) return null;
    const parts = m.slice(1).map(Number);
    if (parts.some((x) => x < 0 || x > 255)) return null;
    if (m.slice(1).some((p) => p.length > 1 && p[0] === '0')) return null;
    return (BigInt(parts[0]) << 24n) | (BigInt(parts[1]) << 16n) | (BigInt(parts[2]) << 8n) | BigInt(parts[3]);
  }
  function ipToStr(n) {
    n &= 0xffffffffn;
    return [Number((n >> 24n) & 255n), Number((n >> 16n) & 255n), Number((n >> 8n) & 255n), Number(n & 255n)].join('.');
  }
  function rangeToCidrs(startStr, endStr) {
    let s = parseIPv4(startStr), e = parseIPv4(endStr);
    if (s == null) throw new Error('起始 IP 无效：' + startStr);
    if (e == null) throw new Error('结束 IP 无效：' + endStr);
    if (s > e) throw new Error('起始 IP 不能大于结束 IP。');
    const out = [];
    let guard = 0;
    while (s <= e) {
      if (++guard > 1024) throw new Error('范围过大，生成的 CIDR 超过 1024 条。');
      let tz = 0, t = s;
      while (tz < 32 && (t & 1n) === 0n) { tz++; t >>= 1n; }
      const remaining = e - s + 1n;
      let fit = 0;
      while (fit < 32 && (1n << BigInt(fit + 1)) <= remaining) fit++;
      const hostBits = Math.min(tz, fit);
      const prefix = 32 - hostBits;
      const block = 1n << BigInt(hostBits);
      out.push({ cidr: `${ipToStr(s)}/${prefix}`, network: ipToStr(s), broadcast: ipToStr(s + block - 1n), prefix, size: block });
      s += block;
    }
    return out;
  }
  function cidrToRange(str) {
    const s = String(str || '').trim();
    const m = /^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/.exec(s);
    if (!m) throw new Error('CIDR 格式应为 192.168.1.0/24。');
    const ip = parseIPv4(m[1]); if (ip == null) throw new Error('IPv4 地址无效：' + m[1]);
    const prefix = Number(m[2]);
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) throw new Error('前缀长度需要在 0–32 之间。');
    const hostBits = BigInt(32 - prefix);
    const block = 1n << hostBits;
    const mask = ((1n << 32n) - 1n) ^ (block - 1n);
    const network = ip & mask;
    const broadcast = network + block - 1n;
    const hostBitsSet = (ip & (block - 1n)) !== 0n;
    const total = Number(block);
    const usable = prefix === 32 ? 1 : prefix === 31 ? 2 : Math.max(0, total - 2);
    return { network: ipToStr(network), broadcast: ipToStr(broadcast), mask: ipToStr(mask), prefix, total, usable, hostBitsSet };
  }
  BT.range2cidr = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">把 IPv4 起止地址范围合并为最简 CIDR 列表（如 <code>10.0.0.5–10.0.0.10 → .5/32, .6/31, .8/31, .10/32</code>），也支持 CIDR 反查网络地址、广播地址、子网掩码与主机数量。纯本地计算。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="rcStart">起始 IPv4</label><input class="input input-sm input-mono" id="rcStart" type="text" value="192.168.1.0" spellcheck="false" inputmode="decimal"></div>
          <div class="field opt-field"><label class="field-label" for="rcEnd">结束 IPv4</label><input class="input input-sm input-mono" id="rcEnd" type="text" value="192.168.1.255" spellcheck="false" inputmode="decimal"></div>
          <button class="btn btn-ghost btn-sm" type="button" id="rcSample1">示例：/24</button>
          <button class="btn btn-ghost btn-sm" type="button" id="rcSample2">示例：.5–.10</button>
          <button class="btn btn-ghost btn-sm" type="button" id="rcCopy">复制 CIDR 列表</button>
        </div>
        <div class="alert alert-error" id="rcError" hidden></div>
        <div class="stat-tiles stat-tiles-wide" id="rcStats" hidden></div>
        <div class="field"><label class="field-label" for="rcOut">CIDR 列表 <span id="rcOutMeta"></span></label><textarea class="textarea textarea-mono textarea-lg" id="rcOut" readonly spellcheck="false"></textarea></div>
        <div id="rcTable"></div>
        <div class="divider" role="separator"></div>
        <h3 class="section-subtitle">CIDR 反查范围</h3>
        <div class="opt-bar">
          <div class="field opt-field grow"><label class="field-label" for="rcCidr">CIDR 表示法</label><input class="input input-sm input-mono" id="rcCidr" type="text" value="10.0.0.0/24" spellcheck="false" placeholder="例如 192.168.1.0/24 或 2001:db8::/32（仅 IPv4）"></div>
          <button class="btn btn-primary btn-sm" type="button" id="rcRevRun">反查</button>
        </div>
        <div class="alert alert-error" id="rcRevError" hidden></div>
        <div class="stat-tiles stat-tiles-wide" id="rcRevStats" hidden></div>
        <div id="rcRevGrid"></div>
      </div>`;
    const startEl = $('#rcStart', root), endEl = $('#rcEnd', root), err = $('#rcError', root), stats = $('#rcStats', root), out = $('#rcOut', root), meta = $('#rcOutMeta', root), tableEl = $('#rcTable', root);
    const cidrEl = $('#rcCidr', root), revErr = $('#rcRevError', root), revStats = $('#rcRevStats', root), revGrid = $('#rcRevGrid', root);
    let lastList = '';
    function run() {
      err.hidden = true;
      try {
        const list = rangeToCidrs(startEl.value, endEl.value);
        lastList = list.map((x) => x.cidr).join('\n');
        out.value = lastList;
        const totalIps = list.reduce((acc, x) => acc + x.size, 0n);
        meta.textContent = `${list.length} 条 CIDR`;
        stats.innerHTML = K.statTiles([
          ['CIDR 数量', list.length + ' 条', '最简聚合结果'],
          ['覆盖地址数', totalIps.toLocaleString('en-US') + ' 个', '含网络与广播地址'],
          ['起始 / 结束', `${ipToStr(parseIPv4(startEl.value))} → ${ipToStr(parseIPv4(endEl.value))}`],
          ['起始前缀', '/' + list[0].prefix, `结束前缀 /${list[list.length - 1].prefix}`],
        ], 0);
        stats.hidden = false;
        const rows = list.map((x, i) => {
          const usable = x.prefix === 32 ? 1 : x.prefix === 31 ? 2 : Math.max(0, Number(x.size) - 2);
          const mask = ipToStr(((1n << 32n) - 1n) ^ (x.size - 1n));
          return `<tr class="is-copyable" data-copy="${esc(x.cidr)}" data-copy-msg="${esc(x.cidr)} 已复制"><td>${i + 1}</td><td><strong>${esc(x.cidr)}</strong></td><td class="v29-mono">${esc(x.network)}</td><td class="v29-mono">${esc(x.broadcast)}</td><td class="v29-mono">${esc(mask)}</td><td class="v29-num">${x.size.toLocaleString('en-US')}</td><td class="v29-num">${usable.toLocaleString('en-US')}</td></tr>`;
        }).join('');
        tableEl.innerHTML = rows ? K.table(['#', 'CIDR', '网络地址', '广播地址', '子网掩码', '地址数', '可用主机'], rows) : '';
      } catch (e) {
        out.value = ''; meta.textContent = ''; stats.hidden = true; tableEl.innerHTML = ''; lastList = '';
        err.textContent = '转换失败：' + (e && e.message ? e.message : String(e)); err.hidden = false;
      }
    }
    function runReverse() {
      revErr.hidden = true;
      try {
        const r = cidrToRange(cidrEl.value);
        revStats.innerHTML = K.statTiles([
          ['网络地址', r.network, '前缀 /' + r.prefix],
          ['广播地址', r.broadcast],
          ['子网掩码', r.mask],
          ['可用主机', r.usable.toLocaleString('en-US') + ' 个', '总地址 ' + r.total.toLocaleString('en-US') + ' 个'],
        ], 0);
        revStats.hidden = false;
        const rows = [
          ['CIDR', `${r.network}/${r.prefix}`],
          ['地址范围', `${r.network} — ${r.broadcast}`],
          ['子网掩码', r.mask],
          ['通配符掩码（反掩码）', ipToStr(((1n << 32n) - 1n) ^ parseIPv4(r.mask))],
          ['总地址数', r.total.toLocaleString('en-US') + ' 个'],
          ['可用主机数', r.usable.toLocaleString('en-US') + ' 个（/31 与 /32 按 RFC 3021 规则）'],
          ['输入检查', r.hostBitsSet ? '输入 IP 的主机位不为 0，已按网络地址归零展示。' : '主机位为 0，是标准网络地址。'],
        ];
        revGrid.innerHTML = `<div class="kv-grid kv-grid-2">${rows.map(([k, v]) => `<div class="kv-card"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('')}</div>`;
      } catch (e) {
        revStats.hidden = true; revGrid.innerHTML = '';
        revErr.textContent = '反查失败：' + (e && e.message ? e.message : String(e)); revErr.hidden = false;
      }
    }
    const sched = K.debounce(run, 140);
    startEl.addEventListener('input', sched); endEl.addEventListener('input', sched);
    startEl.addEventListener('change', run); endEl.addEventListener('change', run);
    $('#rcSample1', root).addEventListener('click', () => { startEl.value = '192.168.1.0'; endEl.value = '192.168.1.255'; run(); });
    $('#rcSample2', root).addEventListener('click', () => { startEl.value = '10.0.0.5'; endEl.value = '10.0.0.10'; run(); });
    $('#rcCopy', root).addEventListener('click', () => { if (!lastList) return ctx.toast('还没有可复制的结果'); ctx.copy(lastList, 'CIDR 列表已复制'); });
    cidrEl.addEventListener('input', K.debounce(runReverse, 150));
    cidrEl.addEventListener('change', runReverse);
    $('#rcRevRun', root).addEventListener('click', runReverse);
    tableEl.addEventListener('click', (e) => { const tr = e.target instanceof Element ? e.target.closest('tr[data-copy]') : null; if (tr) ctx.copy(tr.getAttribute('data-copy') || '', tr.getAttribute('data-copy-msg') || '已复制'); });
    run(); runReverse();
  };
  BT._range2cidr = { parseIPv4, ipToStr, rangeToCidrs, cidrToRange };
})();