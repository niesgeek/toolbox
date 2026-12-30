/* ==========================================================================
   cfi.ccwu.cc — 16 tool implementations
   Every tool is a factory: (root, ctx) => optional cleanup()
   ========================================================================== */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const pad2 = (n) => String(n).padStart(2, '0');

  function debounce(fn, wait) {
    let timer = 0;
    return function () {
      const args = arguments;
      const self = this;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fn.apply(self, args), wait);
    };
  }

  function fmtBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 2 : 1) + ' KB';
    return (n / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function setText(el, text) {
    if (el) el.textContent = text;
  }

  function showError(el, message) {
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
  }

  function hideError(el) {
    if (!el) return;
    el.hidden = true;
    el.textContent = '';
  }

  function friendlyError(err) {
    if (!err) return '未知错误';
    if (err.name === 'TimeoutError' || /timed out|timeout/i.test(String(err.message))) return '请求超时';
    if (err.name === 'AbortError') return '请求已取消';
    if (err instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(String(err.message))) {
      return '网络请求失败（可能是网络不可达、接口不允许跨域，或地址有误）';
    }
    return String(err.message || err);
  }

  function makeEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  }

  function bindCopyEls(root, ctx) {
    root.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-copy-el]') : null;
      if (!btn) return;
      const el = root.querySelector(btn.dataset.copyEl);
      if (!el) return;
      const isField = el.tagName === 'TEXTAREA' || el.tagName === 'INPUT';
      const text = isField ? el.value : el.textContent;
      ctx.copy(text, btn.dataset.copyMsg || undefined);
    });
  }

  function loadingMarkup(title, sub) {
    return `<div class="empty-state"><span class="loading-px" aria-hidden="true"><i></i><i></i><i></i></span><strong>${title}</strong>${sub ? `<span>${sub}</span>` : ''}</div>`;
  }

  /* ======================================================================
     NET BOX
     ====================================================================== */

  /* ---------- 01 · IP 查询 ---------- */
  BT.ip = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="panel-row">
          <div class="panel-actions">
            <button class="btn btn-primary" type="button" id="ipRun">查询我的 IP</button>
          </div>
          <span class="hint">请求由浏览器直达 ipwho.is，本站不中转、不记录。</span>
        </div>
        <div id="ipLoading" hidden>${loadingMarkup('正在问网络：我的 IP 是多少？', '通常只需要一两秒')}</div>
        <div class="alert alert-error" id="ipError" hidden></div>
        <div class="panel" id="ipResult" hidden>
          <div class="ip-hero">
            <div>
              <div class="micro-label">PUBLIC IP ADDRESS</div>
              <div class="ip-value" id="ipAddress">—</div>
              <div class="chip-row" id="ipTags"></div>
            </div>
            <button class="btn btn-sm" type="button" id="ipCopy">复制 IP</button>
          </div>
          <div class="kv-grid" id="ipGrid"></div>
          <p class="hint" id="ipFootnote">数据来自 ipwho.is，仅供粗略参考，不代表精确位置。</p>
        </div>
      </div>`;

    const runBtn = $('#ipRun', root);
    const loading = $('#ipLoading', root);
    const errorBox = $('#ipError', root);
    const result = $('#ipResult', root);
    const addressEl = $('#ipAddress', root);
    const tagsEl = $('#ipTags', root);
    const gridEl = $('#ipGrid', root);
    const footnote = $('#ipFootnote', root);
    const copyBtn = $('#ipCopy', root);

    let alive = true;
    let controller = null;

    function renderTags(tags) {
      tagsEl.innerHTML = '';
      tags.forEach((tag, i) => tagsEl.appendChild(makeEl('span', 'badge' + (i === 0 ? ' badge-acid' : ''), tag)));
    }

    function renderGrid(items) {
      gridEl.innerHTML = '';
      items.forEach(([label, value]) => {
        const card = makeEl('div', 'kv-card');
        card.append(makeEl('span', '', label), makeEl('strong', '', value || '—'));
        gridEl.appendChild(card);
      });
    }

    function renderFull(data) {
      addressEl.textContent = data.ip || '—';
      const conn = data.connection || {};
      renderTags([
        data.type || 'IP',
        data.country_code || 'GEO',
        conn.asn ? 'AS' + conn.asn : 'NETWORK'
      ]);
      renderGrid([
        ['国家 / 地区', [data.country, data.country_code].filter(Boolean).join(' · ') || '—'],
        ['省 / 州 · 城市', [data.region, data.city].filter(Boolean).join(' · ') || '—'],
        ['运营商', conn.isp || conn.org || '—'],
        ['ASN', conn.asn ? 'AS' + conn.asn + (conn.org ? ' · ' + conn.org : '') : '—'],
        ['时区', data.timezone && data.timezone.id ? data.timezone.id + (data.timezone.utc ? ' · UTC' + data.timezone.utc : '') : '—'],
        ['经纬度', Number.isFinite(data.latitude) && Number.isFinite(data.longitude) ? data.latitude.toFixed(4) + ', ' + data.longitude.toFixed(4) : '—']
      ]);
      footnote.textContent = '数据来自 ipwho.is，仅供粗略参考，不代表精确位置。';
    }

    function renderSimple(ip, note) {
      addressEl.textContent = ip || '—';
      renderTags(['PUBLIC IP', 'FALLBACK']);
      renderGrid([['详细归属地', '暂时不可用'], ['查询来源', 'ipify.org']]);
      footnote.textContent = note;
    }

    async function run() {
      if (!alive) return;
      if (controller) controller.abort();
      controller = new AbortController();
      const signal = controller.signal;

      loading.hidden = false;
      result.hidden = true;
      hideError(errorBox);
      runBtn.disabled = true;
      runBtn.textContent = '查询中…';

      try {
        const res = await ctx.fetchTimeout('https://ipwho.is/', { cache: 'no-store', signal }, 12000);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        if (!alive || signal.aborted) return;
        if (!data || data.success === false) throw new Error((data && data.message) || 'ipwho.is 查询失败');
        renderFull(data);
        result.hidden = false;
      } catch (err) {
        if (!alive || signal.aborted) return;
        // Fallback: ipify only returns the public IP
        try {
          const res2 = await ctx.fetchTimeout('https://api.ipify.org?format=json', { cache: 'no-store', signal }, 9000);
          if (!res2.ok) throw new Error('HTTP ' + res2.status);
          const data2 = await res2.json();
          if (!alive || signal.aborted) return;
          renderSimple(data2.ip, 'ipwho.is 的详情接口暂时不可用，已通过 ipify.org 获取 IP，归属地信息暂缺。');
          result.hidden = false;
        } catch (err2) {
          if (!alive || signal.aborted) return;
          result.hidden = true;
          showError(errorBox, '查询失败：' + friendlyError(err) + '。请检查网络后重试。');
        }
      } finally {
        if (alive) {
          loading.hidden = true;
          runBtn.disabled = false;
          runBtn.textContent = '重新查询';
        }
      }
    }

    runBtn.addEventListener('click', run);
    copyBtn.addEventListener('click', () => ctx.copy(addressEl.textContent === '—' ? '' : addressEl.textContent, 'IP 已复制'));
    run();
    return () => { alive = false; if (controller) controller.abort(); };
  };

  /* ---------- 02 · DNS 检测 ---------- */
  BT.dns = function (root, ctx) {
    const TYPES = { 1: 'A', 2: 'NS', 5: 'CNAME', 6: 'SOA', 15: 'MX', 16: 'TXT', 28: 'AAAA', 33: 'SRV', 257: 'CAA' };
    const STATUS = { 0: 'NOERROR', 1: 'FORMERR', 2: 'SERVFAIL', 3: 'NXDOMAIN', 4: 'NOTIMP', 5: 'REFUSED' };

    root.innerHTML = `
      <div class="panel">
        <form class="form-row" id="dnsForm" novalidate>
          <div class="field grow">
            <label class="field-label" for="dnsName">域名</label>
            <input class="input input-mono" id="dnsName" type="text" value="example.com" placeholder="example.com" spellcheck="false" autocomplete="off" autocapitalize="off">
          </div>
          <div class="field field-narrow">
            <label class="field-label" for="dnsType">记录类型</label>
            <select class="select" id="dnsType">
              <option value="A">A</option><option value="AAAA">AAAA</option><option value="CNAME">CNAME</option>
              <option value="MX">MX</option><option value="TXT">TXT</option><option value="NS">NS</option>
              <option value="SOA">SOA</option><option value="CAA">CAA</option>
            </select>
          </div>
          <button class="btn btn-primary" type="submit" id="dnsRun">检测解析</button>
        </form>

        <div class="chip-row" id="dnsQuick">
          <span class="micro-label">QUICK</span>
          <button class="chip" type="button" data-domain="example.com">example.com</button>
          <button class="chip" type="button" data-domain="cloudflare.com">cloudflare.com</button>
          <button class="chip" type="button" data-domain="github.com">github.com</button>
          <button class="chip" type="button" data-domain="cfi.ccwu.cc">cfi.ccwu.cc</button>
        </div>

        <div id="dnsLoading" hidden>${loadingMarkup('正在向 Cloudflare DoH 查询解析记录…', '通过 DNS over HTTPS 直接查询')}</div>
        <div class="alert alert-error" id="dnsError" hidden></div>
        <div class="dns-summary" id="dnsSummary" hidden></div>
        <div class="result-box" id="dnsTableWrap" hidden>
          <div class="table-wrap">
            <table class="dns-table">
              <thead><tr><th>TYPE</th><th class="col-ttl">TTL</th><th>记录值</th></tr></thead>
              <tbody id="dnsBody"></tbody>
            </table>
          </div>
        </div>
        <div class="empty-state" id="dnsEmpty" hidden></div>
        <div class="panel-row">
          <p class="hint">查询请求由浏览器直接发送到 Cloudflare 公共 DNS（1.1.1.1），不经过本站服务器。</p>
          <button class="btn btn-ghost btn-sm" type="button" id="dnsCopy" disabled>复制结果</button>
        </div>
      </div>`;

    const form = $('#dnsForm', root);
    const nameInput = $('#dnsName', root);
    const typeSelect = $('#dnsType', root);
    const runBtn = $('#dnsRun', root);
    const loading = $('#dnsLoading', root);
    const errorBox = $('#dnsError', root);
    const summary = $('#dnsSummary', root);
    const tableWrap = $('#dnsTableWrap', root);
    const tbody = $('#dnsBody', root);
    const emptyBox = $('#dnsEmpty', root);
    const copyBtn = $('#dnsCopy', root);

    let alive = true;
    let runSeq = 0;
    let controller = null;
    let lastText = '';

    function normalizeDomain(input) {
      let s = String(input || '').trim().toLowerCase();
      if (!s) return '';
      s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
      s = s.split(/[\/?#]/)[0];
      s = s.replace(/^[^@]*@/, '');
      if (s.startsWith('[')) {
        s = s.replace(/^\[|\](:\d+)?$/g, '');
      } else if (/:\d+$/.test(s) && (s.match(/:/g) || []).length === 1) {
        s = s.replace(/:\d+$/, '');
      }
      s = s.replace(/\.$/, '');
      if (!s || s.length > 253 || !s.includes('.')) return '';
      if (/\s/.test(s) || /[^a-z0-9\u00a1-\uffff.-]/.test(s)) return '';
      if (/\.\./.test(s) || /^-|-$/.test(s) || /\.-|-\./.test(s)) return '';
      return s;
    }

    function resetView() {
      summary.hidden = true;
      tableWrap.hidden = true;
      emptyBox.hidden = true;
      copyBtn.disabled = true;
      hideError(errorBox);
    }

    async function runQuery() {
      if (!alive) return;
      const domain = normalizeDomain(nameInput.value);
      if (!domain) {
        resetView();
        showError(errorBox, '请输入有效的域名，例如 example.com（不需要带 https:// 或路径）。');
        nameInput.focus();
        return;
      }
      if (nameInput.value.trim() !== domain) nameInput.value = domain;

      const type = typeSelect.value;
      const mySeq = ++runSeq;
      if (controller) controller.abort();
      controller = new AbortController();
      const signal = controller.signal;

      resetView();
      loading.hidden = false;
      runBtn.disabled = true;
      runBtn.textContent = '查询中…';
      const started = performance.now();

      try {
        const url = 'https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(domain) + '&type=' + encodeURIComponent(type);
        const res = await ctx.fetchTimeout(url, { headers: { accept: 'application/dns-json' }, cache: 'no-store', signal }, 12000);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        if (!alive || mySeq !== runSeq) return;

        const elapsed = Math.max(1, Math.round(performance.now() - started));
        const statusCode = typeof data.Status === 'number' ? data.Status : -1;
        const statusName = STATUS[statusCode] || ('STATUS ' + statusCode);
        const answers = Array.isArray(data.Answer) ? data.Answer : [];

        loading.hidden = true;
        runBtn.disabled = false;
        runBtn.textContent = '检测解析';

        if (statusCode === 3) {
          resetView();
          showError(errorBox, `域名「${domain}」不存在（NXDOMAIN）。请检查拼写，或确认域名已注册并生效。`);
          return;
        }
        if (statusCode !== 0) {
          resetView();
          showError(errorBox, `DNS 服务器返回 ${statusName}，暂时无法完成查询，请稍后重试。`);
          return;
        }

        summary.hidden = false;
        summary.innerHTML = '';
        summary.append(
          makeEl('span', 'badge ' + (answers.length ? 'badge-acid' : ''), statusName),
          makeEl('strong', '', domain + ' · ' + type),
          makeEl('span', 'hint', answers.length + ' 条记录 · ' + elapsed + ' ms'),
          makeEl('span', 'spacer'),
          makeEl('span', 'hint', 'Cloudflare DoH')
        );

        if (!answers.length) {
          emptyBox.hidden = false;
          emptyBox.innerHTML = '';
          const px = makeEl('span', 'empty-px');
          px.setAttribute('aria-hidden', 'true');
          px.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
          emptyBox.append(px, makeEl('strong', '', `没有查到 ${type} 记录`), makeEl('span', '', '域名存在，但没有配置这种类型的解析。可以换一个记录类型再看看。'));
          return;
        }

        tbody.innerHTML = '';
        const lines = [];
        answers.forEach((ans) => {
          const tr = document.createElement('tr');
          const typeName = TYPES[ans.type] || String(ans.type || type);
          const dataText = String(ans.data == null ? '' : ans.data);
          tr.append(
            makeEl('td', 'col-type', typeName),
            makeEl('td', 'col-ttl', String(ans.TTL == null ? '—' : ans.TTL + 's')),
            makeEl('td', 'col-data', dataText)
          );
          tbody.appendChild(tr);
          lines.push((ans.name || domain) + '\t' + (ans.TTL == null ? '' : ans.TTL) + '\t' + typeName + '\t' + dataText);
        });
        tableWrap.hidden = false;
        lastText = lines.join('\n');
        copyBtn.disabled = false;
      } catch (err) {
        if (!alive || mySeq !== runSeq || signal.aborted) return;
        loading.hidden = true;
        runBtn.disabled = false;
        runBtn.textContent = '检测解析';
        resetView();
        showError(errorBox, '查询失败：' + friendlyError(err) + '。请检查网络后重试。');
      }
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      runQuery();
    });

    $('#dnsQuick', root).addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-domain]') : null;
      if (!btn) return;
      nameInput.value = btn.dataset.domain;
      runQuery();
    });

    copyBtn.addEventListener('click', () => ctx.copy(lastText, '解析记录已复制'));
    bindCopyEls(root, ctx);

    runQuery();
    return () => { alive = false; runSeq++; if (controller) controller.abort(); };
  };

  /* ---------- 03 · 网络测速 ---------- */
  BT.speed = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="panel-row">
          <div class="panel-actions">
            <button class="btn btn-primary" type="button" id="spRun">开始测速</button>
            <span class="hint">使用 Cloudflare 公共测速节点，消耗约 12 MB 流量。</span>
          </div>
        </div>

        <div class="speed-board">
          <div class="speed-metric">
            <small>LATENCY</small>
            <strong id="spPing">—</strong>
            <span id="spPingSub">等待测速</span>
          </div>
          <div class="speed-metric is-primary">
            <small>DOWNLOAD</small>
            <strong id="spDown">—</strong>
            <span id="spDownSub">Mbps</span>
          </div>
          <div class="speed-metric">
            <small>UPLOAD</small>
            <strong id="spUp">—</strong>
            <span id="spUpSub">Mbps</span>
          </div>
        </div>

        <div>
          <div class="progress" aria-hidden="true"><i id="spBar"></i></div>
          <div class="progress-meta">
            <span id="spStatus" role="status">准备好后点击「开始测速」</span>
            <span id="spPercent">0%</span>
          </div>
        </div>

        <div class="alert alert-error" id="spError" hidden></div>
        <p class="hint">测速经本站 Cloudflare Worker 同源边缘节点：先测 4 次延迟，再下载 10 MB、上传 2 MB 数据。结果受当前网络、设备和节点影响，仅供参考。</p>
      </div>`;

    const runBtn = $('#spRun', root);
    const pingEl = $('#spPing', root);
    const pingSub = $('#spPingSub', root);
    const downEl = $('#spDown', root);
    const downSub = $('#spDownSub', root);
    const upEl = $('#spUp', root);
    const upSub = $('#spUpSub', root);
    const bar = $('#spBar', root);
    const statusEl = $('#spStatus', root);
    const percentEl = $('#spPercent', root);
    const errorBox = $('#spError', root);

    const SPEED_ENDPOINT = '/api/domain/speed';
    let alive = true;
    let running = false;
    let runSeq = 0;
    let controller = null;

    function setProgress(percent, label) {
      const p = Math.max(0, Math.min(100, Math.round(percent)));
      bar.style.width = p + '%';
      percentEl.textContent = p + '%';
      if (label) statusEl.textContent = label;
    }

    function resetMetrics() {
      pingEl.textContent = '…';
      downEl.textContent = '…';
      upEl.textContent = '…';
      pingSub.textContent = '测量中';
      downSub.textContent = 'Mbps';
      upSub.textContent = 'Mbps';
    }

    async function start() {
      if (running || !alive) return;
      running = true;
      const mySeq = ++runSeq;
      controller = new AbortController();
      const signal = controller.signal;

      hideError(errorBox);
      runBtn.disabled = true;
      runBtn.textContent = '测速中…';
      resetMetrics();
      bar.style.width = '4%';
      percentEl.textContent = '4%';
      statusEl.textContent = '正在连接测速节点…';

      try {
        // 1) latency: 4 tiny requests, drop the first (connection warm-up)
        const rtts = [];
        for (let i = 0; i < 4; i++) {
          const t0 = performance.now();
          const res = await ctx.fetchTimeout(SPEED_ENDPOINT + '?bytes=0&t=' + Date.now() + '_' + i, { cache: 'no-store', signal }, 15000);
          if (!res.ok) throw new Error('延迟测试失败（HTTP ' + res.status + '）');
          await res.arrayBuffer();
          rtts.push(performance.now() - t0);
          if (!alive || mySeq !== runSeq) return;
          setProgress(8 + (i + 1) * 3, '正在测量延迟…');
        }
        const valid = rtts.slice(1);
        const ping = Math.min.apply(null, valid);
        let jitter = 0;
        if (valid.length > 1) {
          let sum = 0;
          for (let i = 1; i < valid.length; i++) sum += Math.abs(valid[i] - valid[i - 1]);
          jitter = sum / (valid.length - 1);
        }
        pingEl.textContent = ping.toFixed(0);
        pingSub.textContent = 'ms · 抖动 ' + jitter.toFixed(1) + ' ms';
        setProgress(24, '延迟测试完成，开始下载测速（10 MB）…');

        // 2) download
        const downBytes = 10000000;
        const d0 = performance.now();
        const dres = await ctx.fetchTimeout(SPEED_ENDPOINT + '?bytes=' + downBytes + '&t=' + Date.now(), { cache: 'no-store', signal }, 60000);
        if (!dres.ok) throw new Error('下载测速失败（HTTP ' + dres.status + '）');
        const dbuf = await dres.arrayBuffer();
        const dsec = (performance.now() - d0) / 1000;
        if (!alive || mySeq !== runSeq) return;
        const downMbps = (dbuf.byteLength * 8) / (dsec * 1000000);
        downEl.textContent = downMbps.toFixed(1);
        downSub.textContent = 'Mbps · ' + dsec.toFixed(1) + ' 秒';
        setProgress(64, '下载测速完成，正在上传 2 MB 测试数据…');

        // 3) upload
        try {
          const upBytes = 2000000;
          const payload = new Uint8Array(upBytes);
          if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
            for (let offset = 0; offset < upBytes; offset += 65536) {
              window.crypto.getRandomValues(payload.subarray(offset, Math.min(offset + 65536, upBytes)));
            }
          }
          const u0 = performance.now();
          const ures = await ctx.fetchTimeout(SPEED_ENDPOINT + '?t=' + Date.now(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/octet-stream' },
            body: payload,
            cache: 'no-store',
            signal
          }, 60000);
          if (!ures.ok) throw new Error('HTTP ' + ures.status);
          await ures.arrayBuffer();
          const usec = (performance.now() - u0) / 1000;
          if (!alive || mySeq !== runSeq) return;
          const upMbps = (upBytes * 8) / (usec * 1000000);
          upEl.textContent = upMbps.toFixed(1);
          upSub.textContent = 'Mbps · ' + usec.toFixed(1) + ' 秒';
          setProgress(100, '测速完成 · ' + new Date().toLocaleTimeString('zh-CN', { hour12: false }));
        } catch (upErr) {
          if (!alive || mySeq !== runSeq || signal.aborted) return;
          upEl.textContent = '—';
          upSub.textContent = '上传失败';
          setProgress(82, '下载已完成，上传测速失败');
          showError(errorBox, '上传测速失败：' + friendlyError(upErr) + '。延迟与下载结果仍可参考。');
        }
      } catch (err) {
        if (!alive || mySeq !== runSeq || signal.aborted) return;
        setProgress(0, '测速中断');
        pingEl.textContent = '—';
        downEl.textContent = '—';
        upEl.textContent = '—';
        pingSub.textContent = '连接失败';
        downSub.textContent = 'Mbps';
        upSub.textContent = 'Mbps';
        showError(errorBox, '测速失败：' + friendlyError(err) + '。请检查网络后重试。');
      } finally {
        if (alive && mySeq === runSeq) {
          running = false;
          runBtn.disabled = false;
          runBtn.textContent = '重新测速';
        }
      }
    }

    runBtn.addEventListener('click', start);
    return () => { alive = false; runSeq++; if (controller) controller.abort(); };
  };

  /* ---------- 04 · UA 解析 ---------- */
  BT.ua = function (root, ctx) {
    function parseUA(ua, uad) {
      const out = { browser: '未知', version: '', os: '未知', osVersion: '', engine: '未知', device: '桌面设备', platform: '—' };
      const hasUad = uad && Array.isArray(uad.brands);
      if (hasUad && typeof uad.platform === 'string' && uad.platform) out.platform = uad.platform;

      let m;
      if ((m = ua.match(/Edg(?:e|A|iOS)?\/([\d.]+)/))) { out.browser = 'Microsoft Edge'; out.version = m[1]; out.engine = 'Blink'; }
      else if ((m = ua.match(/OPR\/([\d.]+)/))) { out.browser = 'Opera'; out.version = m[1]; out.engine = 'Blink'; }
      else if ((m = ua.match(/Firefox\/([\d.]+)/))) { out.browser = 'Firefox'; out.version = m[1]; out.engine = 'Gecko'; }
      else if ((m = ua.match(/Chrome\/([\d.]+)/))) { out.browser = 'Chrome'; out.version = m[1]; out.engine = 'Blink'; }
      else if ((m = ua.match(/Version\/([\d.]+).*Safari/))) { out.browser = 'Safari'; out.version = m[1]; out.engine = 'WebKit'; }
      else if (/Safari\//.test(ua)) { out.browser = 'Safari'; out.engine = 'WebKit'; }

      if (hasUad) {
        const brandNames = uad.brands.map((b) => b.brand).join(' ');
        if (/Microsoft Edge/i.test(brandNames) && out.browser === '未知') { out.browser = 'Microsoft Edge'; out.engine = 'Blink'; }
        else if (/Google Chrome/i.test(brandNames) && out.browser === '未知') { out.browser = 'Chrome'; out.engine = 'Blink'; }
        else if (/Chromium/i.test(brandNames) && out.browser === '未知') { out.browser = 'Chromium'; out.engine = 'Blink'; }
        if (!out.platform || out.platform === '—') out.platform = uad.platform || '—';
      }

      if ((m = ua.match(/Windows NT ([\d.]+)/))) {
        out.os = 'Windows';
        const map = { '10.0': '10 / 11', '6.3': '8.1', '6.2': '8', '6.1': '7' };
        out.osVersion = map[m[1]] || m[1];
      } else if ((m = ua.match(/Android ([\d.]+)/))) {
        out.os = 'Android'; out.osVersion = m[1];
      } else if ((m = ua.match(/(?:iPhone|CPU) OS ([\d_]+)/))) {
        out.os = 'iOS'; out.osVersion = m[1].replace(/_/g, '.');
      } else if ((m = ua.match(/Mac OS X ([\d_]+)/))) {
        out.os = 'macOS'; out.osVersion = m[1].replace(/_/g, '.');
      } else if (/CrOS/.test(ua)) {
        out.os = 'ChromeOS';
      } else if (/Linux/.test(ua)) {
        out.os = 'Linux';
      }

      if (/iPad|Tablet/i.test(ua) || (uad && uad.mobile === false && /Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
        out.device = '平板';
      } else if (/Mobi|iPhone|Android/i.test(ua) || (uad && uad.mobile === true)) {
        out.device = '手机';
      } else {
        out.device = '桌面设备';
      }
      return out;
    }

    const ua = navigator.userAgent || '';
    const uad = navigator.userAgentData || null;
    const parsed = parseUA(ua, uad);
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '未知';
    const offsetMin = -new Date().getTimezoneOffset();
    const offsetSign = offsetMin >= 0 ? '+' : '-';
    const offsetAbs = Math.abs(offsetMin);

    const cells = [
      ['BROWSER', parsed.browser, parsed.version ? 'v' + parsed.version : '版本未识别'],
      ['OS', parsed.os, parsed.osVersion || '版本未识别'],
      ['DEVICE', parsed.device, parsed.platform !== '—' ? parsed.platform : (navigator.platform || '—')],
      ['ENGINE', parsed.engine, (uad && uad.mobile !== undefined) ? ('移动端: ' + (uad.mobile ? '是' : '否')) : 'User-Agent 解析']
    ];

    const details = [
      ['语言', (navigator.languages && navigator.languages.join(', ')) || navigator.language || '—'],
      ['时区', tz + ' · UTC' + offsetSign + pad2(Math.floor(offsetAbs / 60)) + ':' + pad2(offsetAbs % 60)],
      ['屏幕', screen.width + ' × ' + screen.height + ' · ' + (window.devicePixelRatio || 1) + 'x'],
      ['视口', window.innerWidth + ' × ' + window.innerHeight],
      ['CPU 线程', String(navigator.hardwareConcurrency || '未提供')],
      ['设备内存', navigator.deviceMemory ? navigator.deviceMemory + ' GB（近似）' : '未提供'],
      ['触控点数', String(navigator.maxTouchPoints == null ? '未提供' : navigator.maxTouchPoints)],
      ['色彩深度', String(screen.colorDepth || '—') + ' bit'],
      ['Cookie', navigator.cookieEnabled ? '已启用' : '已禁用'],
      ['网络状态', navigator.onLine ? '在线' : '离线']
    ];

    root.innerHTML = `
      <div class="panel">
        <div class="ua-summary" id="uaSummary"></div>
        <div class="kv-grid" id="uaDetails"></div>
        <div class="result-box">
          <div class="result-head">
            <span class="result-title">RAW USER-AGENT</span>
            <button class="btn btn-ghost btn-xs" type="button" id="uaCopy">复制 UA</button>
          </div>
          <div class="ua-raw" id="uaRaw"></div>
        </div>
        <p class="hint">以上信息全部由浏览器本地读取，不发送任何网络请求。</p>
      </div>`;

    const summaryEl = $('#uaSummary', root);
    cells.forEach(([label, main, sub]) => {
      const cell = makeEl('div', 'ua-cell');
      cell.append(makeEl('small', '', label), makeEl('strong', '', main), makeEl('span', '', sub));
      summaryEl.appendChild(cell);
    });

    const detailsEl = $('#uaDetails', root);
    details.forEach(([label, value]) => {
      const card = makeEl('div', 'kv-card');
      card.append(makeEl('span', '', label), makeEl('strong', '', value));
      detailsEl.appendChild(card);
    });

    $('#uaRaw', root).textContent = ua || '—';
    $('#uaCopy', root).addEventListener('click', () => ctx.copy(ua, 'User-Agent 已复制'));
  };

  /* ======================================================================
     AI BOX
     ====================================================================== */

  /* ---------- 05 · AI 对话 ---------- */
  BT.chat = function (root, ctx) {
    const LS_KEY = 'box_ai_cfg_v1';
    const PRESETS = {
      openai: { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
      deepseek: { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' }
    };

    function loadCfg() {
      try {
        const raw = localStorage.getItem(LS_KEY);
        if (!raw) return {};
        const obj = JSON.parse(raw);
        return obj && typeof obj === 'object' ? obj : {};
      } catch (err) { return {}; }
    }

    const saved = loadCfg();
    const cfg = {
      provider: saved.provider || 'openai',
      baseUrl: typeof saved.baseUrl === 'string' ? saved.baseUrl : '',
      model: typeof saved.model === 'string' ? saved.model : '',
      apiKey: typeof saved.apiKey === 'string' ? saved.apiKey : '',
      system: typeof saved.system === 'string' ? saved.system : ''
    };
    if (!PRESETS[cfg.provider]) cfg.provider = 'custom';

    root.innerHTML = `
      <div class="panel">
        <details class="chat-config" id="chatConfig">
          <summary>
            <span>接口设置</span>
            <span class="cfg-state" id="chatCfgState">未配置</span>
          </summary>
          <div class="chat-config-body">
            <div class="chip-row" id="chatPresets">
              <span class="micro-label">PROVIDER</span>
              <button class="chip" type="button" data-provider="openai">OpenAI</button>
              <button class="chip" type="button" data-provider="deepseek">DeepSeek</button>
              <button class="chip" type="button" data-provider="custom">自定义</button>
            </div>
            <div class="grid-2">
              <div class="field">
                <label class="field-label" for="chatBase">接口地址 Base URL</label>
                <input class="input input-mono" id="chatBase" type="url" placeholder="https://api.openai.com/v1" spellcheck="false" autocomplete="off">
              </div>
              <div class="field">
                <label class="field-label" for="chatModel">模型</label>
                <input class="input input-mono" id="chatModel" type="text" placeholder="gpt-4o-mini" spellcheck="false" autocomplete="off">
              </div>
            </div>
            <div class="field">
              <label class="field-label" for="chatKey">API Key <span>仅保存在此浏览器 localStorage</span></label>
              <input class="input input-mono" id="chatKey" type="password" placeholder="sk-..." autocomplete="off" spellcheck="false">
            </div>
            <div class="field">
              <label class="field-label" for="chatSystem">系统提示词 <span>可选</span></label>
              <input class="input" id="chatSystem" type="text" maxlength="400" placeholder="你是一位简洁、可靠的中文助手。">
            </div>
            <div class="panel-actions">
              <button class="btn btn-primary btn-sm" type="button" id="chatSave">保存设置</button>
              <button class="btn btn-ghost btn-sm" type="button" id="chatClearKey">清除密钥</button>
              <span class="hint">浏览器会直接请求你填写的接口；密钥不会发往 cfi.ccwu.cc。请确认接口允许跨域访问。</span>
            </div>
          </div>
        </details>

        <div class="alert alert-info" id="chatNotice">填入 API Key 后即可开始对话。密钥只保存在当前浏览器，不会发往 cfi.ccwu.cc。</div>

        <div class="chat-log" id="chatLog" aria-live="polite" aria-label="对话内容"></div>

        <div class="chat-compose">
          <label class="sr-only" for="chatInput">输入消息</label>
          <textarea class="textarea" id="chatInput" rows="1" placeholder="先完成接口设置，再开始对话…" disabled></textarea>
          <button class="btn btn-primary" type="button" id="chatSend" disabled>发送</button>
          <button class="btn btn-ghost" type="button" id="chatStop" hidden>停止</button>
        </div>

        <div class="panel-row">
          <div class="chip-row" id="chatIdeas">
            <span class="micro-label">TRY</span>
            <button class="chip" type="button" data-idea="帮我把下面这句话改得更简洁有力：">改写句子</button>
            <button class="chip" type="button" data-idea="用三点解释这个概念，并各举一个生活例子：">解释概念</button>
            <button class="chip" type="button" data-idea="请帮我写一段简洁专业的自我介绍：">写段介绍</button>
          </div>
          <button class="btn btn-ghost btn-xs" type="button" id="chatReset">清空对话</button>
        </div>
      </div>`;

    const details = $('#chatConfig', root);
    const stateEl = $('#chatCfgState', root);
    const presetRow = $('#chatPresets', root);
    const baseInput = $('#chatBase', root);
    const modelInput = $('#chatModel', root);
    const keyInput = $('#chatKey', root);
    const systemInput = $('#chatSystem', root);
    const saveBtn = $('#chatSave', root);
    const clearKeyBtn = $('#chatClearKey', root);
    const notice = $('#chatNotice', root);
    const log = $('#chatLog', root);
    const input = $('#chatInput', root);
    const sendBtn = $('#chatSend', root);
    const stopBtn = $('#chatStop', root);
    const ideas = $('#chatIdeas', root);
    const resetBtn = $('#chatReset', root);

    let messages = [];
    let busy = false;
    let activeController = null;
    let reqSeq = 0;
    let alive = true;

    function isReady() {
      return !!(cfg.apiKey && cfg.baseUrl && cfg.model);
    }

    function updatePresetUI() {
      $$('[data-provider]', presetRow).forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.provider === cfg.provider);
      });
    }

    function setBusy(next) {
      busy = next;
      const ready = isReady();
      sendBtn.hidden = next;
      stopBtn.hidden = !next;
      sendBtn.disabled = next || !ready;
      input.disabled = !ready || next;
    }

    function syncReadyUI() {
      const ready = isReady();
      stateEl.textContent = ready ? '已就绪' : '未配置';
      stateEl.classList.toggle('is-ready', ready);
      notice.hidden = ready;
      input.placeholder = ready ? '问点什么…（Enter 发送，Shift + Enter 换行）' : '先完成接口设置，再开始对话…';
      updatePresetUI();
      setBusy(busy && ready);
    }

    function fillFieldsFromCfg() {
      const preset = PRESETS[cfg.provider] || PRESETS.openai;
      baseInput.value = cfg.baseUrl || preset.baseUrl;
      modelInput.value = cfg.model || preset.model;
      keyInput.value = cfg.apiKey || '';
      systemInput.value = cfg.system || '';
    }

    function appendMsg(role, text, extraClass) {
      const wrap = makeEl('div', 'msg ' + role + (extraClass ? ' ' + extraClass : ''));
      wrap.append(makeEl('span', 'msg-role', role === 'user' ? 'YOU' : 'BOX AI'));
      const bubble = makeEl('div', 'msg-bubble', text || '');
      wrap.appendChild(bubble);
      log.appendChild(wrap);
      return bubble;
    }

    function scrollLog() {
      log.scrollTop = log.scrollHeight;
    }

    function resetChat() {
      reqSeq++;
      if (activeController) { try { activeController.abort(); } catch (err) { /* ignore */ } }
      activeController = null;
      messages = [];
      log.innerHTML = '';
      appendMsg('assistant', '把问题丢进来。支持多轮对话、代码和文案；对话只保留在当前页面，刷新即清空。');
      input.value = '';
      autoGrow();
      setBusy(false);
      if (isReady()) input.focus({ preventScroll: true });
    }

    function autoGrow() {
      input.style.height = 'auto';
      input.style.height = Math.min(150, Math.max(50, input.scrollHeight)) + 'px';
    }

    function saveConfig(silent) {
      const baseUrl = baseInput.value.trim().replace(/\/+$/, '');
      const model = modelInput.value.trim();
      const apiKey = keyInput.value.trim();
      const system = systemInput.value.trim();
      if (!/^https?:\/\//i.test(baseUrl)) {
        ctx.toast('接口地址需要以 http:// 或 https:// 开头');
        baseInput.focus();
        return false;
      }
      if (!model) {
        ctx.toast('请填写模型名称');
        modelInput.focus();
        return false;
      }
      if (!apiKey) {
        ctx.toast('请填写 API Key');
        keyInput.focus();
        return false;
      }
      cfg.baseUrl = baseUrl;
      cfg.model = model;
      cfg.apiKey = apiKey;
      cfg.system = system;
      try {
        localStorage.setItem(LS_KEY, JSON.stringify({
          provider: cfg.provider, baseUrl: cfg.baseUrl, model: cfg.model, apiKey: cfg.apiKey, system: cfg.system
        }));
      } catch (err) { /* private mode / storage disabled: still usable in memory */ }
      syncReadyUI();
      if (!silent) {
        ctx.toast('接口设置已保存');
        details.open = false;
      }
      return true;
    }

    function endpointUrl() {
      const base = cfg.baseUrl.replace(/\/+$/, '');
      return /\/chat\/completions$/i.test(base) ? base : base + '/chat/completions';
    }

    async function sendMessage() {
      if (busy || !alive) return;
      const text = input.value.trim();
      if (!text) return;
      if (!isReady()) {
        details.open = true;
        ctx.toast('先填入并保存 API 设置');
        return;
      }

      messages.push({ role: 'user', content: text });
      appendMsg('user', text);
      input.value = '';
      autoGrow();

      const bubble = appendMsg('assistant', '', 'is-pending');
      const bubbleWrap = bubble.closest('.msg');
      const myReq = ++reqSeq;
      activeController = new AbortController();
      const signal = activeController.signal;
      setBusy(true);
      scrollLog();

      let full = '';
      let streamDone = false;

      try {
        const payload = {
          model: cfg.model,
          stream: true,
          messages: [
            { role: 'system', content: cfg.system || '你是一位简洁、可靠、乐于助人的中文助手。回答直接、结构清晰，必要时使用 Markdown。' },
            ...messages.slice(-16)
          ]
        };
        const res = await ctx.fetchTimeout(endpointUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.apiKey },
          body: JSON.stringify(payload),
          signal
        }, 120000);

        if (!res.ok) {
          let detail = '';
          try {
            const raw = await res.text();
            try {
              const j = JSON.parse(raw);
              detail = (j.error && (j.error.message || j.error)) || j.message || raw;
            } catch (parseErr) { detail = raw; }
          } catch (readErr) { /* ignore */ }
          throw new Error('接口返回 ' + res.status + (detail ? '：' + String(detail).slice(0, 220) : ''));
        }

        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('text/event-stream') && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder('utf-8');
          let buffer = '';
          while (!streamDone) {
            const chunk = await reader.read();
            if (chunk.done) break;
            buffer += decoder.decode(chunk.value, { stream: true });
            let nl;
            while ((nl = buffer.indexOf('\n')) >= 0) {
              const line = buffer.slice(0, nl).trim();
              buffer = buffer.slice(nl + 1);
              if (!line || line.startsWith(':') || !line.startsWith('data:')) continue;
              const dataStr = line.slice(5).trim();
              if (dataStr === '[DONE]') { streamDone = true; break; }
              try {
                const obj = JSON.parse(dataStr);
                const choice = obj.choices && obj.choices[0];
                const delta = choice && (choice.delta ? choice.delta.content : (choice.message ? choice.message.content : choice.text));
                if (typeof delta === 'string' && delta) {
                  full += delta;
                  if (myReq === reqSeq) {
                    bubbleWrap.classList.remove('is-pending');
                    bubble.textContent = full;
                    scrollLog();
                  }
                }
              } catch (parseErr) { /* ignore partial JSON lines */ }
            }
          }
          if (myReq !== reqSeq) return;
          if (!full) full = '（模型没有返回内容）';
        } else {
          const raw = await res.text();
          let data = null;
          try { data = JSON.parse(raw); } catch (parseErr) { throw new Error('接口返回了无法解析的内容：' + raw.slice(0, 100)); }
          const choice = data.choices && data.choices[0];
          const content = choice && (choice.message ? choice.message.content : choice.text);
          if (typeof content !== 'string') throw new Error('接口返回格式不兼容，未找到 choices[0].message.content');
          full = content;
        }

        if (myReq !== reqSeq) return;
        bubbleWrap.classList.remove('is-pending');
        bubble.textContent = full.trim() ? full : '（模型没有返回内容）';
        messages.push({ role: 'assistant', content: full.trim() ? full : '（模型没有返回内容）' });
      } catch (err) {
        if (myReq !== reqSeq) return;
        if (signal.aborted) {
          if (full) {
            bubbleWrap.classList.remove('is-pending');
            bubble.textContent = full;
            messages.push({ role: 'assistant', content: full });
          } else if (bubbleWrap.parentNode) {
            bubbleWrap.remove();
          }
        } else {
          if (bubbleWrap.parentNode) bubbleWrap.remove();
          appendMsg('assistant', '请求失败：' + friendlyError(err) + '\n\n排查一下：接口地址与模型名是否填写正确、API Key 是否有效、该服务是否允许浏览器跨域（CORS）调用。');
          ctx.toast('请求失败，请查看对话里的提示');
        }
      } finally {
        if (myReq === reqSeq && alive) {
          activeController = null;
          setBusy(false);
          scrollLog();
          if (isReady()) input.focus({ preventScroll: true });
        }
      }
    }

    presetRow.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-provider]') : null;
      if (!btn) return;
      const provider = btn.dataset.provider;
      cfg.provider = provider;
      if (PRESETS[provider]) {
        baseInput.value = PRESETS[provider].baseUrl;
        modelInput.value = PRESETS[provider].model;
      }
      updatePresetUI();
      if (keyInput.value.trim()) saveConfig(true);
      ctx.toast(PRESETS[provider] ? '已填入 ' + PRESETS[provider].name + ' 预设，保存后生效' : '自定义接口：请填写 Base URL 与模型');
    });

    saveBtn.addEventListener('click', () => saveConfig(false));
    [baseInput, modelInput, keyInput, systemInput].forEach((el) => {
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault();
          saveConfig(false);
        }
      });
    });

    clearKeyBtn.addEventListener('click', () => {
      keyInput.value = '';
      cfg.apiKey = '';
      try { localStorage.removeItem(LS_KEY); } catch (err) { /* ignore */ }
      baseInput.value = cfg.baseUrl || baseInput.value;
      modelInput.value = cfg.model || modelInput.value;
      syncReadyUI();
      details.open = true;
      ctx.toast('已清除本机保存的接口设置');
    });

    sendBtn.addEventListener('click', sendMessage);
    stopBtn.addEventListener('click', () => {
      if (activeController) { try { activeController.abort(); } catch (err) { /* ignore */ } }
    });
    input.addEventListener('input', autoGrow);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        sendMessage();
      }
    });

    ideas.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-idea]') : null;
      if (!btn) return;
      input.value = btn.dataset.idea;
      if (!isReady()) details.open = true;
      autoGrow();
      if (isReady()) {
        input.focus({ preventScroll: true });
        input.setSelectionRange(input.value.length, input.value.length);
      } else {
        ctx.toast('先完成接口设置，再发送内容');
      }
    });

    resetBtn.addEventListener('click', resetChat);

    fillFieldsFromCfg();
    resetChat();
    syncReadyUI();
    if (!isReady()) details.open = true;
    else details.open = false;

    return () => {
      alive = false;
      reqSeq++;
      if (activeController) { try { activeController.abort(); } catch (err) { /* ignore */ } }
      activeController = null;
    };
  };

  /* ---------- 06 · 提示词工坊 ---------- */
  BT.prompt = function (root, ctx) {
    const PRESETS = {
      general: {
        role: '严谨、务实的资深助手', audience: '需要快速拿到可用结果的人',
        tone: '清晰、直接、不绕弯子', format: 'Markdown 分点', language: '中文',
        constraints: '信息不足时先说明假设；不要编造事实；给出可执行的建议。',
        task: '把下面这件事拆解成清晰的步骤，并给出每一步的关键注意事项：\n「在这里描述你的任务」'
      },
      copy: {
        role: '擅长短句和节奏感的品牌文案', audience: '习惯快速浏览的移动端读者',
        tone: '干净、有态度、不说空话', format: '先给 3 个版本，再用一句话说明差异', language: '中文',
        constraints: '每版不超过 40 字；不使用夸张营销词；保留原意。',
        task: '把下面这段文案改得更简洁、更有记忆点：\n「在这里粘贴你的原文」'
      },
      code: {
        role: '注重可维护性的全栈工程师', audience: '熟悉 JavaScript 的开发者',
        tone: '准确、克制、先结论后细节', format: '编号步骤 + 可运行代码块', language: '中文',
        constraints: '先说清楚假设；代码保持最小可运行；指出潜在边界情况。',
        task: '审查下面这段代码的问题，并给出修改后的版本：\n「在这里粘贴代码」'
      },
      summary: {
        role: '擅长抓重点的信息提炼编辑', audience: '没时间读原文的忙碌读者',
        tone: '客观、精炼、不遗漏关键数字', format: '3 条核心要点 + 1 句总结', language: '中文',
        constraints: '只基于原文，不补充未出现的信息；保留关键数字和结论。',
        task: '把下面的内容提炼成最重要的信息：\n「在这里粘贴长文」'
      },
      idea: {
        role: '善于跨界联想的创意策略顾问', audience: '需要打开思路的小团队',
        tone: '有画面感、具体、可落地', format: '表格：想法 / 做法 / 第一步', language: '中文',
        constraints: '给出 8 个不同方向的点子；至少 2 个反常识；避免空泛口号。',
        task: '围绕这个主题，给出可以马上动手尝试的点子：\n「在这里写主题」'
      }
    };

    root.innerHTML = `
      <div class="panel">
        <div class="chip-row" id="prPresets">
          <span class="micro-label">PRESETS</span>
          <button class="chip is-active" type="button" data-preset="general">通用助手</button>
          <button class="chip" type="button" data-preset="copy">文案润色</button>
          <button class="chip" type="button" data-preset="code">代码搭档</button>
          <button class="chip" type="button" data-preset="summary">总结提炼</button>
          <button class="chip" type="button" data-preset="idea">头脑风暴</button>
        </div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="prRole">角色</label><input class="input" id="prRole" type="text" placeholder="例如：资深产品文案"></div>
          <div class="field"><label class="field-label" for="prAudience">目标受众 <span>可选</span></label><input class="input" id="prAudience" type="text" placeholder="例如：第一次了解这个产品的人"></div>
        </div>
        <div class="field"><label class="field-label" for="prTask">任务</label><textarea class="textarea" id="prTask" placeholder="你想让 AI 具体做什么？"></textarea></div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="prTone">风格 / 语气</label><input class="input" id="prTone" type="text"></div>
          <div class="field">
            <label class="field-label" for="prFormat">输出格式</label>
            <select class="select" id="prFormat">
              <option>Markdown 分点</option><option>纯文本段落</option><option>编号步骤</option><option>表格</option><option>JSON</option>
            </select>
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label class="field-label" for="prLanguage">输出语言</label>
            <select class="select" id="prLanguage"><option>中文</option><option>English</option><option>中英双语</option></select>
          </div>
          <div class="field"><label class="field-label" for="prConstraints">约束条件</label><input class="input" id="prConstraints" type="text"></div>
        </div>
        <div class="result-box prompt-output">
          <div class="result-head">
            <span class="result-title">GENERATED PROMPT</span>
            <div class="panel-actions">
              <span class="badge" id="prCount">0 字</span>
              <button class="btn btn-primary btn-xs" type="button" id="prCopy">复制提示词</button>
            </div>
          </div>
          <pre class="result-pre" id="prOut"></pre>
        </div>
        <p class="hint">提示词会随输入实时拼装。把角色、任务、受众、格式和约束说清楚，通常比一句“帮我写好一点”有效得多。</p>
      </div>`;

    const fields = {
      role: $('#prRole', root), audience: $('#prAudience', root), task: $('#prTask', root),
      tone: $('#prTone', root), format: $('#prFormat', root), language: $('#prLanguage', root),
      constraints: $('#prConstraints', root)
    };
    const outEl = $('#prOut', root);
    const countEl = $('#prCount', root);
    const presetsEl = $('#prPresets', root);

    function buildPrompt() {
      const role = fields.role.value.trim() || '专业、可靠的助手';
      const task = fields.task.value.trim() || '（在这里写清楚你想让 AI 完成的具体任务）';
      const audience = fields.audience.value.trim();
      const tone = fields.tone.value.trim() || '清晰、直接、自然';
      const format = fields.format.value;
      const language = fields.language.value;
      const constraints = fields.constraints.value.trim();

      const lines = [];
      lines.push('# 角色', '你是一位' + role + '。', '');
      lines.push('# 任务', task, '');
      if (audience) lines.push('# 目标受众', audience, '');
      lines.push('# 输出要求', '- 风格与语气：' + tone, '- 输出格式：' + format, '- 输出语言：' + language);
      if (constraints) lines.push('- 约束条件：' + constraints);
      lines.push('', '# 执行前检查', '- 如果关键信息不足，先用一句话说明你的假设，再给出结果。', '- 直接输出成品，不要重复本提示词。');
      const text = lines.join('\n');
      outEl.textContent = text;
      countEl.textContent = text.length + ' 字';
    }

    function applyPreset(name) {
      const preset = PRESETS[name];
      if (!preset) return;
      Object.keys(fields).forEach((key) => { fields[key].value = preset[key] || ''; });
      $$('[data-preset]', presetsEl).forEach((btn) => btn.classList.toggle('is-active', btn.dataset.preset === name));
      buildPrompt();
    }

    presetsEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-preset]') : null;
      if (btn) applyPreset(btn.dataset.preset);
    });
    Object.values(fields).forEach((el) => {
      el.addEventListener('input', buildPrompt);
      el.addEventListener('change', buildPrompt);
    });
    $('#prCopy', root).addEventListener('click', () => ctx.copy(outEl.textContent, '提示词已复制'));

    applyPreset('general');
  };

  /* ---------- 07 · 文本清洗 ---------- */
  BT.clean = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="clean-io">
          <div class="field">
            <label class="field-label" for="clIn">原始文本 <span id="clInMeta">0 字</span></label>
            <textarea class="textarea" id="clIn" placeholder="把杂乱文本粘贴到这里…" spellcheck="false"></textarea>
          </div>
          <div class="field">
            <label class="field-label" for="clOut">清洗结果 <span id="clOutMeta">0 字</span></label>
            <textarea class="textarea textarea-mono" id="clOut" readonly placeholder="结果会实时出现在这里"></textarea>
          </div>
        </div>
        <div class="switch-row" id="clOpts">
          <label class="switch"><input type="checkbox" data-opt="trim" checked><span class="switch-track"></span>去首尾空白</label>
          <label class="switch"><input type="checkbox" data-opt="spaces" checked><span class="switch-track"></span>合并多余空格</label>
          <label class="switch"><input type="checkbox" data-opt="blank" checked><span class="switch-track"></span>移除空行</label>
          <label class="switch"><input type="checkbox" data-opt="dedupe" checked><span class="switch-track"></span>去除重复行</label>
          <label class="switch"><input type="checkbox" data-opt="numbers"><span class="switch-track"></span>去掉行首编号</label>
          <label class="switch"><input type="checkbox" data-opt="join"><span class="switch-track"></span>合并为一段</label>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="clCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="clDownload">下载 .txt</button>
          <button class="btn btn-ghost btn-sm" type="button" id="clExample">填入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="clClear">清空</button>
        </div>
        <div class="alert alert-info" id="clStats">等待输入：清洗会实时进行，全部在浏览器本地完成。</div>
      </div>`;

    const input = $('#clIn', root);
    const output = $('#clOut', root);
    const inMeta = $('#clInMeta', root);
    const outMeta = $('#clOutMeta', root);
    const stats = $('#clStats', root);
    const optInputs = $$('#clOpts input[data-opt]', root);

    const EXAMPLE = '  1.   cfi.ccwu.cc   是一个轻量工具盒  \n  2.  打开就能用，不需要登录\n\n  3.  打开就能用，不需要登录  \n  4.   JSON、Base64、二维码都装在里面  ';

    function getOptions() {
      const opts = {};
      optInputs.forEach((el) => { opts[el.dataset.opt] = el.checked; });
      return opts;
    }

    function cleanText(text, opts) {
      let lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
      if (opts.trim) lines = lines.map((line) => line.trim());
      if (opts.numbers) lines = lines.map((line) => line.replace(/^\s*(?:\d+\s*[\.、\)）]|[-*•·])\s*/, ''));
      if (opts.spaces) lines = lines.map((line) => line.replace(/[ \t\u3000]+/g, ' ').replace(/\s+$/, opts.trim ? '' : ' '));
      if (opts.blank) lines = lines.filter((line) => line.trim() !== '');
      if (opts.dedupe) {
        const seen = new Set();
        lines = lines.filter((line) => {
          // 比较时忽略行首编号/项目符号，避免「2. 同一句话 / 3. 同一句话」逃过去重
          const key = line.trim().replace(/^(?:\d+\s*[\.、\)）]|[-*•·])\s*/, '');
          if (!key) return true;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      }
      let out = lines.join('\n');
      if (opts.join) out = out.replace(/\n+/g, ' ').replace(/[ \t\u3000]{2,}/g, ' ').trim();
      else if (opts.trim) out = out.trim();
      return out;
    }

    function update() {
      const raw = input.value;
      const opts = getOptions();
      const cleaned = cleanText(raw, opts);
      output.value = cleaned;
      inMeta.textContent = Array.from(raw).length + ' 字';
      outMeta.textContent = Array.from(cleaned).length + ' 字';
      if (!raw.trim()) {
        stats.textContent = '等待输入：清洗会实时进行，全部在浏览器本地完成。';
        return;
      }
      const inLines = raw.replace(/\r\n?/g, '\n').split('\n').length;
      const outLines = cleaned ? cleaned.split('\n').length : 0;
      const before = Array.from(raw).length;
      const after = Array.from(cleaned).length;
      const diff = before - after;
      const pct = before ? Math.round((diff / before) * 100) : 0;
      stats.textContent = `已处理：${before} 字 / ${inLines} 行 → ${after} 字 / ${outLines} 行，${diff >= 0 ? '减少' : '增加'} ${Math.abs(diff)} 字（${Math.abs(pct)}%）。`;
    }

    input.addEventListener('input', update);
    optInputs.forEach((el) => el.addEventListener('change', update));
    $('#clCopy', root).addEventListener('click', () => ctx.copy(output.value, '清洗结果已复制'));
    $('#clDownload', root).addEventListener('click', () => {
      if (!output.value) { ctx.toast('没有可下载的内容'); return; }
      ctx.download('cleaned-text.txt', output.value, 'text/plain;charset=utf-8');
      ctx.toast('已开始下载 cleaned-text.txt');
    });
    $('#clExample', root).addEventListener('click', () => { input.value = EXAMPLE; update(); input.focus(); });
    $('#clClear', root).addEventListener('click', () => { input.value = ''; update(); input.focus(); });
    update();
  };

  /* ---------- 08 · Token 估算 ---------- */
  BT.tokens = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field">
          <label class="field-label" for="tkIn">文本内容 <span>实时估算</span></label>
          <textarea class="textarea token-text" id="tkIn" placeholder="粘贴一段中文或英文内容…" spellcheck="false"></textarea>
        </div>
        <div class="stat-tiles">
          <div class="stat-tile is-main"><small>TOKENS ≈</small><strong id="tkTokens">0</strong><span>估算 Token</span></div>
          <div class="stat-tile"><small>CHARS</small><strong id="tkChars">0</strong><span>字符数</span></div>
          <div class="stat-tile"><small>WORDS</small><strong id="tkWords">0</strong><span>中文单字 + 英文词</span></div>
          <div class="stat-tile"><small>LINES</small><strong id="tkLines">0</strong><span>行数</span></div>
        </div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="tkPriceIn">输入单价 <span>元 / 百万 Token</span></label><input class="input input-num" id="tkPriceIn" type="number" min="0" step="0.1" value="2"></div>
          <div class="field"><label class="field-label" for="tkPriceOut">输出单价 <span>元 / 百万 Token</span></label><input class="input input-num" id="tkPriceOut" type="number" min="0" step="0.1" value="8"></div>
        </div>
        <div class="token-cost">
          <span>输入成本 ≈ <strong id="tkCostIn">¥0.0000</strong></span>
          <span>输出同长度内容 ≈ <strong id="tkCostOut">¥0.0000</strong></span>
        </div>
        <div class="panel-row">
          <p class="hint">估算规则：CJK 字符约 0.65 Token/字，英文与数字按字符和词块折算，标点单独计数。实际 Token 数因模型分词器而异，单价请按所用模型修改。</p>
          <button class="btn btn-ghost btn-sm" type="button" id="tkClear">清空</button>
        </div>
      </div>`;

    const input = $('#tkIn', root);
    const tokensEl = $('#tkTokens', root);
    const charsEl = $('#tkChars', root);
    const wordsEl = $('#tkWords', root);
    const linesEl = $('#tkLines', root);
    const priceIn = $('#tkPriceIn', root);
    const priceOut = $('#tkPriceOut', root);
    const costIn = $('#tkCostIn', root);
    const costOut = $('#tkCostOut', root);

    function estimate(text) {
      const cjkRe = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3040-\u30FF\uAC00-\uD7AF]/g;
      const cjk = (text.match(cjkRe) || []).length;
      const rest = text.replace(cjkRe, ' ');
      const latinWords = rest.match(/[A-Za-z0-9_]+(?:['’-][A-Za-z0-9_]+)*/g) || [];
      const latinChars = latinWords.reduce((sum, word) => sum + word.length, 0);
      const punct = (rest.match(/[^\sA-Za-z0-9_]/g) || []).length;
      const raw = cjk * 0.65 + latinChars / 4.1 + latinWords.length * 0.25 + punct * 0.9;
      const tokens = text.trim() ? Math.max(1, Math.round(raw)) : 0;
      return {
        tokens,
        chars: Array.from(text).length,
        words: cjk + latinWords.length,
        lines: text ? text.split(/\r\n?|\n/).length : 0
      };
    }

    function money(value) {
      if (!value) return '¥0.0000';
      if (value < 0.0001) return '< ¥0.0001';
      return '¥' + value.toFixed(4);
    }

    function update() {
      const text = input.value;
      const est = estimate(text);
      tokensEl.textContent = est.tokens.toLocaleString('zh-CN');
      charsEl.textContent = est.chars.toLocaleString('zh-CN');
      wordsEl.textContent = est.words.toLocaleString('zh-CN');
      linesEl.textContent = String(est.lines);
      const pIn = Math.max(0, parseFloat(priceIn.value) || 0);
      const pOut = Math.max(0, parseFloat(priceOut.value) || 0);
      costIn.textContent = money(est.tokens / 1000000 * pIn);
      costOut.textContent = money(est.tokens / 1000000 * pOut);
    }

    input.addEventListener('input', update);
    priceIn.addEventListener('input', update);
    priceOut.addEventListener('input', update);
    $('#tkClear', root).addEventListener('click', () => { input.value = ''; update(); input.focus(); });
    update();
  };

  /* ======================================================================
     DEV BOX
     ====================================================================== */

  /* ---------- 09 · JSON 格式化 ---------- */
  BT.json = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="panel-row">
          <div class="panel-actions">
            <button class="btn btn-primary btn-sm" type="button" id="jsFormat">格式化</button>
            <button class="btn btn-ghost btn-sm" type="button" id="jsMinify">压缩</button>
            <button class="btn btn-ghost btn-sm" type="button" id="jsCopy">复制结果</button>
            <button class="btn btn-ghost btn-sm" type="button" id="jsDownload">下载 .json</button>
          </div>
          <div class="panel-actions">
            <label class="switch"><input type="checkbox" id="jsSort"><span class="switch-track"></span>键名排序</label>
            <select class="select select-auto" id="jsIndent" aria-label="缩进空格数">
              <option value="2">2 空格</option><option value="4">4 空格</option>
            </select>
          </div>
        </div>

        <div class="grid-2 json-io">
          <div class="field">
            <label class="field-label" for="jsIn">输入 JSON <span>Ctrl / ⌘ + Enter 格式化</span></label>
            <textarea class="textarea textarea-mono" id="jsIn" spellcheck="false" placeholder='{"box":"wz","tools":16,"open":true}'></textarea>
          </div>
          <div class="field">
            <label class="field-label" for="jsOut">输出 <span id="jsMeta">等待输入</span></label>
            <textarea class="textarea textarea-mono json-out" id="jsOut" readonly spellcheck="false" placeholder="格式化后的 JSON 会出现在这里"></textarea>
          </div>
        </div>

        <div class="panel-actions">
          <button class="btn btn-ghost btn-sm" type="button" id="jsExample">填入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jsClear">清空</button>
          <span class="hint">解析与格式化全部在本机浏览器完成，数据不会上传。</span>
        </div>
        <div class="alert alert-error" id="jsError" hidden></div>
      </div>`;

    const input = $('#jsIn', root);
    const output = $('#jsOut', root);
    const meta = $('#jsMeta', root);
    const errorBox = $('#jsError', root);
    const sortEl = $('#jsSort', root);
    const indentEl = $('#jsIndent', root);
    const copyBtn = $('#jsCopy', root);
    let lastMode = 'format';
    let hasOutput = false;

    const EXAMPLE = {
      name: 'cfi.ccwu.cc',
      tagline: 'Open the box, get the tools.',
      accent: '#D4FF33',
      boxes: [
        { id: 'net', name: 'Net Box', tools: ['IP 查询', 'DNS 检测', '网络测速', 'UA 解析'] },
        { id: 'dev', name: 'Dev Box', tools: ['JSON', 'Base64', 'QR', 'SHA'] }
      ],
      meta: { free: true, login: false, toolCount: 16 }
    };

    function sortDeep(value) {
      if (Array.isArray(value)) return value.map(sortDeep);
      if (value && typeof value === 'object') {
        const out = Object.create(null);
        Object.keys(value).sort((a, b) => a.localeCompare(b)).forEach((key) => { out[key] = sortDeep(value[key]); });
        return out;
      }
      return value;
    }

    function countKeys(value) {
      if (Array.isArray(value)) return value.reduce((sum, item) => sum + countKeys(item), 0);
      if (value && typeof value === 'object') {
        return Object.keys(value).length + Object.keys(value).reduce((sum, key) => sum + countKeys(value[key]), 0);
      }
      return 0;
    }

    function parse() {
      const raw = input.value;
      if (!raw.trim()) {
        hideError(errorBox);
        return { ok: true, empty: true };
      }
      try {
        let value = JSON.parse(raw);
        if (sortEl.checked) value = sortDeep(value);
        hideError(errorBox);
        return { ok: true, empty: false, value };
      } catch (err) {
        const message = String(err && err.message ? err.message : 'JSON 解析失败');
        let detail = message;
        const posMatch = message.match(/position (\d+)/i);
        if (posMatch) {
          const pos = Math.min(raw.length, Number(posMatch[1]));
          const before = raw.slice(0, pos);
          const line = before.split('\n').length;
          const col = pos - before.lastIndexOf('\n');
          detail = '第 ' + line + ' 行，第 ' + col + ' 列：' + message;
        }
        showError(errorBox, 'JSON 校验失败 — ' + detail);
        meta.textContent = 'INVALID';
        output.value = '';
        hasOutput = false;
        return { ok: false };
      }
    }

    function run(mode) {
      lastMode = mode || 'format';
      const parsed = parse();
      if (!parsed.ok) return;
      if (parsed.empty) {
        output.value = '';
        meta.textContent = '等待输入';
        hasOutput = false;
        return;
      }
      const indent = lastMode === 'minify' ? 0 : Number(indentEl.value);
      let text;
      try {
        text = JSON.stringify(parsed.value, null, indent);
      } catch (err) {
        showError(errorBox, 'JSON 序列化失败：' + String(err.message || err));
        return;
      }
      output.value = text;
      hasOutput = true;
      const size = new Blob([text]).size;
      const keys = countKeys(parsed.value);
      meta.textContent = (lastMode === 'minify' ? '已压缩' : '已格式化') + ' · ' + fmtBytes(size) + ' · ' + keys + ' 个字段';
    }

    copyBtn.addEventListener('click', () => ctx.copy(output.value, 'JSON 已复制'));
    $('#jsDownload', root).addEventListener('click', () => {
      if (!hasOutput) { ctx.toast('还没有可下载的 JSON'); return; }
      ctx.download('box-data.json', output.value, 'application/json;charset=utf-8');
      ctx.toast('已开始下载 box-data.json');
    });
    $('#jsFormat', root).addEventListener('click', () => run('format'));
    $('#jsMinify', root).addEventListener('click', () => run('minify'));
    $('#jsExample', root).addEventListener('click', () => {
      input.value = JSON.stringify(EXAMPLE);
      run('format');
      input.focus();
    });
    $('#jsClear', root).addEventListener('click', () => {
      input.value = '';
      output.value = '';
      hasOutput = false;
      meta.textContent = '等待输入';
      hideError(errorBox);
      input.focus();
    });
    indentEl.addEventListener('change', () => { if (hasOutput) run(lastMode); });
    sortEl.addEventListener('change', () => { if (hasOutput || input.value.trim()) run(lastMode); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        run('format');
      }
    });
  };

  /* ---------- 10 · Base64 编解码 ---------- */
  BT.base64 = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="panel-row">
          <div class="panel-actions">
            <button class="btn btn-primary btn-sm" type="button" id="b64Encode">编码 ↓</button>
            <button class="btn btn-ghost btn-sm" type="button" id="b64Decode">解码 ↑</button>
            <button class="btn btn-ghost btn-sm" type="button" id="b64Clear">清空</button>
          </div>
          <label class="switch"><input type="checkbox" id="b64Url"><span class="switch-track"></span>URL 安全（无 = / +）</label>
        </div>
        <div class="b64-io">
          <div class="field">
            <label class="field-label" for="b64Plain">原始文本 <span id="b64PlainMeta">UTF-8 · 0 字</span></label>
            <textarea class="textarea" id="b64Plain" placeholder="输入要编码的文字，或在这里看到解码结果…" spellcheck="false"></textarea>
          </div>
          <div class="field">
            <label class="field-label" for="b64Enc">Base64 <span id="b64EncMeta">0 字符</span></label>
            <textarea class="textarea textarea-mono" id="b64Enc" placeholder="输入 Base64 进行解码，或在这里看到编码结果…" spellcheck="false"></textarea>
          </div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-ghost btn-sm" type="button" data-copy-el="#b64Plain" data-copy-msg="原文已复制">复制原文</button>
          <button class="btn btn-ghost btn-sm" type="button" data-copy-el="#b64Enc" data-copy-msg="Base64 已复制">复制 Base64</button>
          <span class="hint">自动按 UTF-8 处理中文与 Emoji；两个输入框都可以直接输入，全部本地计算。</span>
        </div>
        <div class="alert alert-error" id="b64Error" hidden></div>
      </div>`;

    const plain = $('#b64Plain', root);
    const encoded = $('#b64Enc', root);
    const urlSafe = $('#b64Url', root);
    const errorBox = $('#b64Error', root);
    const plainMeta = $('#b64PlainMeta', root);
    const encMeta = $('#b64EncMeta', root);
    let updating = false;

    function encodeB64(str) {
      const bytes = new TextEncoder().encode(str);
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      }
      let out = btoa(binary);
      if (urlSafe.checked) out = out.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
      return out;
    }

    function decodeB64(str) {
      let s = String(str || '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
      if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw new Error('包含非 Base64 字符');
      const mod = s.length % 4;
      if (mod === 1) throw new Error('长度不是有效的 Base64');
      if (mod) s += '='.repeat(4 - mod);
      const binary = atob(s);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    }

    function updateMeta() {
      plainMeta.textContent = 'UTF-8 · ' + Array.from(plain.value).length + ' 字';
      encMeta.textContent = encoded.value.length + ' 字符';
    }

    function encodeFromPlain() {
      if (updating) return;
      updating = true;
      try {
        encoded.value = encodeB64(plain.value);
        hideError(errorBox);
      } catch (err) {
        showError(errorBox, '编码失败：' + String(err.message || err));
      }
      updating = false;
      updateMeta();
    }

    function decodeFromEncoded() {
      if (updating) return;
      if (!encoded.value.trim()) {
        updating = true;
        plain.value = '';
        hideError(errorBox);
        updating = false;
        updateMeta();
        return;
      }
      updating = true;
      try {
        const decoded = decodeB64(encoded.value);
        plain.value = decoded;
        hideError(errorBox);
      } catch (err) {
        plain.value = '';
        showError(errorBox, '解码失败：' + String(err.message || err) + '。请检查 Base64 内容是否为合法 UTF-8 文本。');
      }
      updating = false;
      updateMeta();
    }

    plain.addEventListener('input', encodeFromPlain);
    encoded.addEventListener('input', decodeFromEncoded);
    urlSafe.addEventListener('change', encodeFromPlain);
    $('#b64Encode', root).addEventListener('click', () => {
      if (encoded.value.trim() && !plain.value.trim() && !updating) {
        // If only Base64 is filled, keep it and focus the plain field instead of overwriting.
        plain.focus();
        return;
      }
      encodeFromPlain();
      ctx.toast(plain.value ? '已编码为 Base64' : '请先输入原始文本');
    });
    $('#b64Decode', root).addEventListener('click', () => {
      if (!encoded.value.trim() && plain.value.trim()) {
        encodeFromPlain();
        ctx.toast('已先将原文编码，再进行解码');
      }
      decodeFromEncoded();
      if (!errorBox.hidden) ctx.toast('解码失败，请查看下方提示');
      else if (encoded.value.trim()) ctx.toast('已解码为原文');
      else ctx.toast('请先输入 Base64 内容');
    });
    $('#b64Clear', root).addEventListener('click', () => {
      updating = true;
      plain.value = '';
      encoded.value = '';
      updating = false;
      hideError(errorBox);
      updateMeta();
      plain.focus();
    });
    bindCopyEls(root, ctx);
    updateMeta();
  };

  /* ---------- 11 · 二维码生成 ---------- */
  BT.qr = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="qr-layout">
          <div class="qr-form">
            <div class="field">
              <span class="field-label">内容类型 <span>Wi-Fi、短信、邮件与名片会自动生成规范内容</span></span>
              <div class="chip-row qr-types" id="qrTypes" role="group" aria-label="二维码内容类型">
                <button class="chip is-active" type="button" data-qrt="text" aria-pressed="true">文本 / 网址</button>
                <button class="chip" type="button" data-qrt="wifi" aria-pressed="false">Wi-Fi</button>
                <button class="chip" type="button" data-qrt="sms" aria-pressed="false">短信</button>
                <button class="chip" type="button" data-qrt="email" aria-pressed="false">邮件</button>
                <button class="chip" type="button" data-qrt="tel" aria-pressed="false">电话</button>
                <button class="chip" type="button" data-qrt="vcard" aria-pressed="false">名片</button>
              </div>
            </div>
            <div class="qr-tpl" id="qrTpl" hidden></div>
            <div class="qr-payload-wrap" id="qrPayloadWrap" hidden>
              <span class="micro-label">SCAN CONTENT</span>
              <code class="qr-payload" id="qrPayload"></code>
            </div>
            <div class="field" id="qrTextField">
              <label class="field-label" for="qrText">内容 <span>网址、文字或任意文本</span></label>
              <textarea class="textarea" id="qrText" maxlength="1200" placeholder="输入要生成二维码的内容，例如 https://cfi.ccwu.cc" spellcheck="false"></textarea>
            </div>
            <div class="chip-row" id="qrSamples">
              <span class="micro-label">FILL</span>
              <button class="chip" type="button" data-sample="https://cfi.ccwu.cc">cfi.ccwu.cc</button>
              <button class="chip" type="button" data-sample="Open the box, get the tools.">Slogan</button>
              <button class="chip" type="button" data-sample="WIFI:T:WPA;S:MyBox;P:12345678;;">Wi-Fi 模板</button>
            </div>
            <div class="grid-2">
              <div class="field">
                <label class="field-label" for="qrSize">PNG 目标尺寸</label>
                <select class="select" id="qrSize"><option value="256">约 256 × 256</option><option value="512" selected>约 512 × 512</option><option value="1024">约 1024 × 1024</option></select>
              </div>
              <div class="field">
                <label class="field-label" for="qrEcc">纠错等级</label>
                <select class="select" id="qrEcc"><option value="L">L · 7%</option><option value="M" selected>M · 15%</option><option value="Q">Q · 25%</option><option value="H">H · 30%</option></select>
              </div>
            </div>
            <div class="panel-actions">
              <button class="btn btn-ghost btn-sm" type="button" id="qrClear">清空</button>
              <span class="hint">二维码在浏览器本地生成，黑白色块以保证最佳扫码识别率。</span>
            </div>
          </div>

          <div class="qr-preview">
            <div class="qr-canvas" id="qrCanvas" aria-live="polite"></div>
            <div class="qr-meta" id="qrMeta"></div>
            <div class="qr-actions">
              <button class="btn btn-primary btn-sm" type="button" id="qrSvg" disabled>下载 SVG</button>
              <button class="btn btn-ghost btn-sm" type="button" id="qrPng" disabled>下载 PNG</button>
            </div>
          </div>
        </div>
        <div class="alert alert-error" id="qrError" hidden></div>
      </div>`;

    const textInput = $('#qrText', root);
    const eccSelect = $('#qrEcc', root);
    const sizeSelect = $('#qrSize', root);
    const canvas = $('#qrCanvas', root);
    const meta = $('#qrMeta', root);
    const btnSvg = $('#qrSvg', root);
    const btnPng = $('#qrPng', root);
    const errorBox = $('#qrError', root);
    let current = null;

    /* v3.4.0 — structured QR templates (inspired by toolinone.com QR sub-tools) */
    const tplEl = $('#qrTpl', root);
    const textField = $('#qrTextField', root);
    const payloadWrap = $('#qrPayloadWrap', root);
    const payloadEl = $('#qrPayload', root);
    const samplesEl = $('#qrSamples', root);
    const escQ = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const tplState = {
      wifi: { ssid: '', pass: '', enc: 'WPA', hidden: false },
      sms: { num: '', msg: '' },
      email: { to: '', subj: '', body: '' },
      tel: { num: '' },
      vcard: { name: '', tel: '', org: '', title: '', email: '', url: '', addr: '' },
    };
    let qrType = 'text';
    let savedText = 'https://cfi.ccwu.cc';

    function renderTpl(type) {
      const st = tplState[type] || {};
      if (type === 'wifi') {
        tplEl.innerHTML = `
          <div class="grid-2">
            <div class="field">
              <label class="field-label" for="qrWifiSsid">网络名称 SSID <em class="req">*</em></label>
              <input class="input" id="qrWifiSsid" type="text" value="${escQ(st.ssid)}" placeholder="例如 HomeWiFi" maxlength="64" autocomplete="off" spellcheck="false">
            </div>
            <div class="field">
              <label class="field-label" for="qrWifiEnc">加密方式</label>
              <select class="select" id="qrWifiEnc">
                <option value="WPA"${st.enc === 'WPA' ? ' selected' : ''}>WPA / WPA2 / WPA3</option>
                <option value="WEP"${st.enc === 'WEP' ? ' selected' : ''}>WEP</option>
                <option value="nopass"${st.enc === 'nopass' ? ' selected' : ''}>无密码（开放网络）</option>
              </select>
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label class="field-label" for="qrWifiPass">Wi-Fi 密码</label>
              <input class="input" id="qrWifiPass" type="text" value="${escQ(st.pass)}" placeholder="至少 8 位，注意区分大小写" maxlength="63" autocomplete="off" spellcheck="false"${st.enc === 'nopass' ? ' disabled' : ''}>
            </div>
            <div class="field qr-tpl-check">
              <span class="field-label">网络选项</span>
              <label class="switch" for="qrWifiHidden"><input type="checkbox" id="qrWifiHidden"${st.hidden ? ' checked' : ''}><span class="switch-track" aria-hidden="true"></span><span>隐藏网络（不广播 SSID）</span></label>
            </div>
          </div>`;
      } else if (type === 'sms') {
        tplEl.innerHTML = `
          <div class="field">
            <label class="field-label" for="qrSmsNum">手机号码 <em class="req">*</em></label>
            <input class="input" id="qrSmsNum" type="tel" value="${escQ(st.num)}" placeholder="例如 13800138000" maxlength="32" autocomplete="off" spellcheck="false">
          </div>
          <div class="field">
            <label class="field-label" for="qrSmsMsg">短信内容 <span>扫码后自动填入</span></label>
            <textarea class="textarea" id="qrSmsMsg" maxlength="300" placeholder="例如：你好，我想咨询一下……" spellcheck="false">${escQ(st.msg)}</textarea>
          </div>`;
      } else if (type === 'email') {
        tplEl.innerHTML = `
          <div class="field">
            <label class="field-label" for="qrEmailTo">收件人邮箱 <em class="req">*</em></label>
            <input class="input" id="qrEmailTo" type="email" value="${escQ(st.to)}" placeholder="例如 hello@example.com" maxlength="120" autocomplete="off" spellcheck="false">
          </div>
          <div class="field">
            <label class="field-label" for="qrEmailSubj">主题</label>
            <input class="input" id="qrEmailSubj" type="text" value="${escQ(st.subj)}" placeholder="邮件主题（可留空）" maxlength="120" autocomplete="off">
          </div>
          <div class="field">
            <label class="field-label" for="qrEmailBody">正文</label>
            <textarea class="textarea" id="qrEmailBody" maxlength="600" placeholder="邮件正文（可留空）" spellcheck="false">${escQ(st.body)}</textarea>
          </div>`;
      } else if (type === 'tel') {
        tplEl.innerHTML = `
          <div class="field">
            <label class="field-label" for="qrTelNum">电话号码 <em class="req">*</em></label>
            <input class="input" id="qrTelNum" type="tel" value="${escQ(st.num)}" placeholder="例如 +8613800138000 或 400-123-4567" maxlength="40" autocomplete="off" spellcheck="false">
            <span class="field-hint">扫码后会打开拨号界面并填入该号码，不会自动拨出。</span>
          </div>`;
      } else if (type === 'vcard') {
        tplEl.innerHTML = `
          <div class="grid-2">
            <div class="field">
              <label class="field-label" for="qrVcName">姓名 <em class="req">*</em></label>
              <input class="input" id="qrVcName" type="text" value="${escQ(st.name)}" placeholder="例如 张三" maxlength="60" autocomplete="off">
            </div>
            <div class="field">
              <label class="field-label" for="qrVcTel">手机</label>
              <input class="input" id="qrVcTel" type="tel" value="${escQ(st.tel)}" placeholder="例如 13800138000" maxlength="40" autocomplete="off">
            </div>
            <div class="field">
              <label class="field-label" for="qrVcOrg">公司 / 组织</label>
              <input class="input" id="qrVcOrg" type="text" value="${escQ(st.org)}" placeholder="例如 BOX Studio" maxlength="80" autocomplete="off">
            </div>
            <div class="field">
              <label class="field-label" for="qrVcTitle">职位</label>
              <input class="input" id="qrVcTitle" type="text" value="${escQ(st.title)}" placeholder="例如 产品经理" maxlength="60" autocomplete="off">
            </div>
            <div class="field">
              <label class="field-label" for="qrVcEmail">邮箱</label>
              <input class="input" id="qrVcEmail" type="email" value="${escQ(st.email)}" placeholder="例如 hello@example.com" maxlength="120" autocomplete="off">
            </div>
            <div class="field">
              <label class="field-label" for="qrVcUrl">网址</label>
              <input class="input" id="qrVcUrl" type="url" value="${escQ(st.url)}" placeholder="例如 https://cfi.ccwu.cc" maxlength="160" autocomplete="off">
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="qrVcAddr">地址</label>
            <input class="input" id="qrVcAddr" type="text" value="${escQ(st.addr)}" placeholder="例如 厦门市思明区……" maxlength="160" autocomplete="off">
          </div>`;
      } else {
        tplEl.innerHTML = '';
      }
    }

    function collectTpl() {
      if (qrType === 'text' || qrType === 'tel') {
        if (qrType === 'tel') tplState.tel.num = ($('#qrTelNum', root) || {}).value || '';
        return;
      }
      const val = (id) => { const el = $('#' + id, root); return el ? el.value : ''; };
      const chk = (id) => { const el = $('#' + id, root); return !!(el && el.checked); };
      if (qrType === 'wifi') {
        tplState.wifi = { ssid: val('qrWifiSsid'), pass: val('qrWifiPass'), enc: val('qrWifiEnc') || 'WPA', hidden: chk('qrWifiHidden') };
      } else if (qrType === 'sms') {
        tplState.sms = { num: val('qrSmsNum'), msg: val('qrSmsMsg') };
      } else if (qrType === 'email') {
        tplState.email = { to: val('qrEmailTo'), subj: val('qrEmailSubj'), body: val('qrEmailBody') };
      } else if (qrType === 'vcard') {
        tplState.vcard = {
          name: val('qrVcName'), tel: val('qrVcTel'), org: val('qrVcOrg'), title: val('qrVcTitle'),
          email: val('qrVcEmail'), url: val('qrVcUrl'), addr: val('qrVcAddr'),
        };
      }
    }

    function buildPayload() {
      if (qrType === 'text') return textInput.value;
      if (qrType === 'wifi') {
        const st = tplState.wifi;
        const ssid = st.ssid.trim();
        if (!ssid) return '';
        const escW = (v) => String(v).replace(/([\\;,:"])/g, '\\$1');
        const enc = st.enc === 'nopass' || st.enc === 'WEP' ? st.enc : 'WPA';
        let out = 'WIFI:T:' + enc + ';S:' + escW(ssid) + ';';
        if (enc !== 'nopass' && st.pass) out += 'P:' + escW(st.pass) + ';';
        if (st.hidden) out += 'H:true;';
        return out + ';';
      }
      if (qrType === 'sms') {
        const num = tplState.sms.num.trim();
        if (!num) return '';
        return 'SMSTO:' + num + ':' + tplState.sms.msg;
      }
      if (qrType === 'email') {
        const to = tplState.email.to.trim();
        if (!to) return '';
        const q = [];
        if (tplState.email.subj) q.push('subject=' + encodeURIComponent(tplState.email.subj));
        if (tplState.email.body) q.push('body=' + encodeURIComponent(tplState.email.body));
        return 'mailto:' + to + (q.length ? '?' + q.join('&') : '');
      }
      if (qrType === 'tel') {
        const num = tplState.tel.num.trim();
        return num ? 'tel:' + num.replace(/\s+/g, '') : '';
      }
      if (qrType === 'vcard') {
        const st = tplState.vcard;
        const name = st.name.trim();
        if (!name) return '';
        const vEsc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
        const lines = ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + vEsc(name) + ';;;;', 'FN:' + vEsc(name)];
        if (st.org.trim()) lines.push('ORG:' + vEsc(st.org.trim()));
        if (st.title.trim()) lines.push('TITLE:' + vEsc(st.title.trim()));
        if (st.tel.trim()) lines.push('TEL;TYPE=CELL:' + vEsc(st.tel.trim()));
        if (st.email.trim()) lines.push('EMAIL:' + vEsc(st.email.trim()));
        if (st.url.trim()) lines.push('URL:' + vEsc(st.url.trim()));
        if (st.addr.trim()) lines.push('ADR;TYPE=WORK:;;' + vEsc(st.addr.trim()) + ';;;;');
        lines.push('END:VCARD');
        return lines.join('\r\n');
      }
      return '';
    }

    function updatePayload() {
      if (qrType === 'text') return;
      collectTpl();
      const payload = buildPayload();
      textInput.value = payload;
      payloadEl.textContent = payload || '填写带 * 的必填项后，会自动生成扫码内容';
      generate();
    }

    function setType(next) {
      if (next === qrType) return;
      if (qrType === 'text') savedText = textInput.value;
      else collectTpl();
      qrType = next;
      root.querySelectorAll('#qrTypes [data-qrt]').forEach((b) => {
        const on = b.dataset.qrt === next;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      const isText = next === 'text';
      textField.hidden = !isText;
      tplEl.hidden = isText;
      payloadWrap.hidden = isText;
      samplesEl.hidden = !isText;
      if (isText) {
        textInput.value = savedText;
        hideError(errorBox);
        generate();
      } else {
        renderTpl(next);
        updatePayload();
      }
    }
    const updatePayloadDebounced = debounce(updatePayload, 100);

    function showEmpty() {
      canvas.innerHTML = '';
      const wrap = makeEl('div', 'qr-empty');
      const px = makeEl('span', 'empty-px');
      px.setAttribute('aria-hidden', 'true');
      px.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
      wrap.append(px, makeEl('span', '', qrType === 'text' ? '输入内容后，这里会出现二维码' : '填写左侧字段后，这里会出现二维码'));
      canvas.appendChild(wrap);
      meta.innerHTML = '';
      btnSvg.disabled = true;
      btnPng.disabled = true;
    }

    function pngSize() {
      if (!current) return 0;
      const target = Number(sizeSelect.value) || 512;
      const scale = Math.max(1, Math.floor(target / current.view));
      return { scale, px: scale * current.view };
    }

    function updateMeta() {
      meta.innerHTML = '';
      if (!current) return;
      meta.append(
        makeEl('span', 'badge', current.n + ' × ' + current.n + ' 模块'),
        makeEl('span', 'badge', eccSelect.value + ' 级纠错'),
        makeEl('span', 'badge badge-acid', 'PNG ' + pngSize().px + 'px')
      );
    }

    function generate() {
      const text = textInput.value;
      if (!text) {
        current = null;
        hideError(errorBox);
        showEmpty();
        return;
      }
      try {
        if (typeof window.qrcode !== 'function') throw new Error('二维码组件未能加载');
        window.qrcode.stringToBytes = function (s) { return Array.from(new TextEncoder().encode(s)); };
        const qr = window.qrcode(0, eccSelect.value);
        qr.addData(text);
        qr.make();
        const n = qr.getModuleCount();
        let path = '';
        for (let r = 0; r < n; r++) {
          let c = 0;
          while (c < n) {
            if (qr.isDark(r, c)) {
              const start = c;
              while (c < n && qr.isDark(r, c)) c++;
              path += 'M' + (start + 4) + ' ' + (r + 4) + 'h' + (c - start) + 'v1h-' + (c - start) + 'z';
            } else {
              c++;
            }
          }
        }
        const view = n + 8;
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + view + ' ' + view + '" shape-rendering="crispEdges" role="img" aria-label="二维码"><rect width="' + view + '" height="' + view + '" fill="#FFFFFF"/><path d="' + path + '" fill="#111111"/></svg>';
        current = { text: text, ecc: eccSelect.value, n: n, view: view, svg: svg, qr: qr };
        canvas.innerHTML = svg;
        hideError(errorBox);
        btnSvg.disabled = false;
        btnPng.disabled = false;
        updateMeta();
      } catch (err) {
        current = null;
        showEmpty();
        showError(errorBox, '生成失败：内容可能过长，超出了当前纠错等级能容纳的范围。可以缩短内容，或把纠错等级调到 L。');
      }
    }

    const debouncedGenerate = debounce(generate, 160);

    textInput.addEventListener('input', debouncedGenerate);
    eccSelect.addEventListener('change', generate);
    sizeSelect.addEventListener('change', updateMeta);

    $('#qrSamples', root).addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-sample]') : null;
      if (!btn) return;
      if (qrType !== 'text') {
        savedText = btn.dataset.sample;
        setType('text');
        textInput.value = btn.dataset.sample;
      } else {
        textInput.value = btn.dataset.sample;
      }
      generate();
    });
    $('#qrTypes', root).addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-qrt]') : null;
      if (btn) setType(btn.dataset.qrt);
    });
    tplEl.addEventListener('input', () => {
      collectTpl();
      if (qrType === 'wifi') {
        const passEl = $('#qrWifiPass', root);
        if (passEl) passEl.disabled = tplState.wifi.enc === 'nopass';
      }
      updatePayloadDebounced();
    });
    tplEl.addEventListener('change', () => {
      collectTpl();
      if (qrType === 'wifi') {
        const passEl = $('#qrWifiPass', root);
        if (passEl) passEl.disabled = tplState.wifi.enc === 'nopass';
      }
      updatePayload();
    });
    $('#qrClear', root).addEventListener('click', () => {
      if (qrType !== 'text') {
        const fresh = { wifi: { ssid: '', pass: '', enc: 'WPA', hidden: false }, sms: { num: '', msg: '' }, email: { to: '', subj: '', body: '' }, tel: { num: '' }, vcard: { name: '', tel: '', org: '', title: '', email: '', url: '', addr: '' } };
        tplState[qrType] = fresh[qrType];
        renderTpl(qrType);
        updatePayload();
        const first = tplEl.querySelector('input, textarea');
        if (first) first.focus();
        return;
      }
      textInput.value = '';
      savedText = '';
      current = null;
      hideError(errorBox);
      showEmpty();
      textInput.focus();
    });

    btnSvg.addEventListener('click', () => {
      if (!current) return;
      ctx.download('box-qr.svg', current.svg, 'image/svg+xml;charset=utf-8');
      ctx.toast('已开始下载 SVG');
    });

    btnPng.addEventListener('click', () => {
      if (!current) return;
      const size = pngSize();
      const canvasEl = document.createElement('canvas');
      canvasEl.width = size.px;
      canvasEl.height = size.px;
      const g = canvasEl.getContext('2d');
      if (!g) { ctx.toast('当前浏览器无法导出 PNG'); return; }
      g.fillStyle = '#FFFFFF';
      g.fillRect(0, 0, size.px, size.px);
      g.fillStyle = '#111111';
      const n = current.n;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (current.qr.isDark(r, c)) {
            g.fillRect((c + 4) * size.scale, (r + 4) * size.scale, size.scale, size.scale);
          }
        }
      }
      canvasEl.toBlob((blob) => {
        if (!blob) { ctx.toast('PNG 导出失败，请重试'); return; }
        ctx.download('box-qr.png', blob);
        ctx.toast('已开始下载 PNG（' + size.px + ' × ' + size.px + '）');
      }, 'image/png');
    });

    textInput.value = 'https://cfi.ccwu.cc';
    generate();
    return () => { /* nothing to clean up */ };
  };

  /* ---------- 12 · SHA 哈希 ---------- */
  BT.hash = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field">
          <label class="field-label" for="hsIn">输入文本 <span id="hsMeta">UTF-8 · 0 字</span></label>
          <textarea class="textarea" id="hsIn" placeholder="输入要计算哈希的文本，结果会实时生成…" spellcheck="false"></textarea>
        </div>
        <div class="panel-row">
          <label class="switch"><input type="checkbox" id="hsUpper"><span class="switch-track"></span>大写输出</label>
          <div class="panel-actions">
            <button class="btn btn-ghost btn-sm" type="button" id="hsExample">填入示例</button>
            <button class="btn btn-ghost btn-sm" type="button" id="hsClear">清空</button>
          </div>
        </div>
        <div class="hash-rows">
          <div class="hash-row">
            <div class="hash-head"><span>SHA-256</span><button class="btn btn-ghost btn-xs" type="button" data-hash-copy="sha256">复制</button></div>
            <div class="hash-value hash-empty" id="hsSha256">等待输入…</div>
          </div>
          <div class="hash-row">
            <div class="hash-head"><span>SHA-512</span><button class="btn btn-ghost btn-xs" type="button" data-hash-copy="sha512">复制</button></div>
            <div class="hash-value hash-empty" id="hsSha512">等待输入…</div>
          </div>
          <div class="hash-row">
            <div class="hash-head"><span>SHA-1 · 兼容校验</span><button class="btn btn-ghost btn-xs" type="button" data-hash-copy="sha1">复制</button></div>
            <div class="hash-value hash-empty" id="hsSha1">等待输入…</div>
          </div>
        </div>
        <p class="hint">使用浏览器原生 Web Crypto 在本地计算，文本不会离开设备。SHA-1 仅用于兼容旧校验，不建议用于安全场景。</p>
        <div class="alert alert-error" id="hsError" hidden></div>
      </div>`;

    const input = $('#hsIn', root);
    const meta = $('#hsMeta', root);
    const upper = $('#hsUpper', root);
    const errorBox = $('#hsError', root);
    const outputs = { sha256: $('#hsSha256', root), sha512: $('#hsSha512', root), sha1: $('#hsSha1', root) };
    const latest = { sha256: '', sha512: '', sha1: '' };
    let seq = 0;

    function toHex(buffer) {
      return Array.from(new Uint8Array(buffer)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }

    function paint() {
      ['sha256', 'sha512', 'sha1'].forEach((key) => {
        const el = outputs[key];
        if (!el) return;
        if (!latest[key]) {
          el.textContent = input.value ? '计算中…' : '等待输入…';
          el.classList.add('hash-empty');
        } else {
          el.textContent = upper.checked ? latest[key].toUpperCase() : latest[key];
          el.classList.remove('hash-empty');
        }
      });
    }

    async function compute() {
      const my = ++seq;
      const text = input.value;
      meta.textContent = 'UTF-8 · ' + Array.from(text).length + ' 字';
      latest.sha256 = latest.sha512 = latest.sha1 = '';
      hideError(errorBox);
      if (!text) { paint(); return; }
      if (!(window.crypto && window.crypto.subtle)) {
        showError(errorBox, '当前环境不支持 Web Crypto，无法计算哈希。请通过 HTTPS 打开本页面。');
        paint();
        return;
      }
      paint();
      try {
        const data = new TextEncoder().encode(text);
        const [a, b, c] = await Promise.all([
          window.crypto.subtle.digest('SHA-256', data),
          window.crypto.subtle.digest('SHA-512', data),
          window.crypto.subtle.digest('SHA-1', data)
        ]);
        if (my !== seq) return;
        latest.sha256 = toHex(a);
        latest.sha512 = toHex(b);
        latest.sha1 = toHex(c);
        paint();
      } catch (err) {
        if (my !== seq) return;
        showError(errorBox, '哈希计算失败：' + String(err.message || err));
        paint();
      }
    }

    const debouncedCompute = debounce(compute, 140);
    input.addEventListener('input', debouncedCompute);
    upper.addEventListener('change', paint);
    root.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-hash-copy]') : null;
      if (!btn) return;
      const key = btn.dataset.hashCopy;
      const val = latest[key];
      if (!val) { ctx.toast('还没有可复制的哈希'); return; }
      ctx.copy(upper.checked ? val.toUpperCase() : val, key.toUpperCase() + ' 已复制');
    });
    $('#hsExample', root).addEventListener('click', () => {
      input.value = 'Open the box, get the tools.';
      compute();
    });
    $('#hsClear', root).addEventListener('click', () => {
      input.value = '';
      compute();
      input.focus();
    });
    paint();
  };

  /* ======================================================================
     DAILY BOX
     ====================================================================== */

  /* ---------- 13 · 专注计时器 ---------- */
  BT.timer = function (root, ctx) {
    const RING = 741.416; // 2π × 118
    const COUNT_KEY = 'box_focus_count_v1';
    const MODES = {
      focus: { minutes: 25, label: 'FOCUS · 25 MIN', name: '专注', start: '开始专注' },
      short: { minutes: 5, label: 'BREAK · 05 MIN', name: '短休', start: '开始休息' },
      long: { minutes: 15, label: 'LONG BREAK · 15 MIN', name: '长休', start: '开始休息' }
    };

    root.innerHTML = `
      <div class="panel">
        <div class="timer-layout">
          <div class="seg" id="tmModes" role="group" aria-label="计时模式">
            <button type="button" class="is-active" data-mode="focus">专注 25</button>
            <button type="button" data-mode="short">短休 5</button>
            <button type="button" data-mode="long">长休 15</button>
          </div>
          <div class="timer-ring">
            <svg viewBox="0 0 280 280" aria-hidden="true">
              <circle class="ring-track" cx="140" cy="140" r="118"></circle>
              <circle class="ring-progress" id="tmRing" cx="140" cy="140" r="118" stroke-dasharray="${RING}" stroke-dashoffset="0"></circle>
            </svg>
            <div class="timer-center">
              <span class="timer-mode-label" id="tmModeLabel">FOCUS · 25 MIN</span>
              <span class="timer-digits" id="tmDigits" role="timer">25:00</span>
              <span class="timer-sub" id="tmSub">准备好就开始</span>
            </div>
          </div>
          <div class="timer-actions">
            <button class="btn btn-primary" type="button" id="tmStart">开始专注</button>
            <button class="btn btn-ghost" type="button" id="tmReset">重置</button>
          </div>
          <div class="timer-count" id="tmCount"></div>
          <p class="hint">计时只在本页面运行；完成时会响一声提示音（需保持标签页打开）。</p>
        </div>
      </div>`;

    const modesEl = $('#tmModes', root);
    const ring = $('#tmRing', root);
    const modeLabel = $('#tmModeLabel', root);
    const digits = $('#tmDigits', root);
    const sub = $('#tmSub', root);
    const countEl = $('#tmCount', root);
    const startBtn = $('#tmStart', root);
    const resetBtn = $('#tmReset', root);

    const baseTitle = '专注计时器 · Daily Box — cfi.ccwu.cc';
    let modeKey = 'focus';
    let totalMs = MODES.focus.minutes * 60000;
    let remainingMs = totalMs;
    let endAt = 0;
    let running = false;
    let tickId = 0;
    let audioCtx = null;

    function todayKey() {
      const d = new Date();
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    }

    function loadCount() {
      try {
        const raw = JSON.parse(localStorage.getItem(COUNT_KEY) || 'null');
        if (raw && raw.date === todayKey() && Number.isFinite(raw.count)) return raw.count;
      } catch (err) { /* ignore */ }
      return 0;
    }

    function saveCount(n) {
      try { localStorage.setItem(COUNT_KEY, JSON.stringify({ date: todayKey(), count: n })); } catch (err) { /* ignore */ }
    }

    function renderCount() {
      countEl.innerHTML = '';
      countEl.append(document.createTextNode('今日已完成 '));
      const strong = makeEl('strong', '', String(loadCount()));
      countEl.append(strong, document.createTextNode(' 个专注'));
    }

    function ensureAudio() {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === 'suspended') audioCtx.resume();
      } catch (err) { /* ignore */ }
    }

    function playChime() {
      try {
        ensureAudio();
        if (!audioCtx) return;
        const t0 = audioCtx.currentTime + 0.02;
        [783.99, 987.77, 1174.66].forEach((freq, i) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'square';
          osc.frequency.value = freq;
          const at = t0 + i * 0.16;
          gain.gain.setValueAtTime(0.0001, at);
          gain.gain.exponentialRampToValueAtTime(0.055, at + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.15);
          osc.connect(gain).connect(audioCtx.destination);
          osc.start(at);
          osc.stop(at + 0.17);
        });
      } catch (err) { /* ignore audio errors */ }
    }

    function formatClock(ms) {
      const totalSec = Math.max(0, Math.ceil(ms / 1000));
      return pad2(Math.floor(totalSec / 60)) + ':' + pad2(totalSec % 60);
    }

    function render() {
      const text = formatClock(remainingMs);
      digits.textContent = text;
      const ratio = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
      ring.style.strokeDashoffset = String(RING * (1 - ratio));
      const mode = MODES[modeKey];
      modeLabel.textContent = mode.label;
      if (running) {
        sub.textContent = mode.name + '进行中…';
        startBtn.textContent = '暂停';
        document.title = text + ' · ' + mode.name + ' — cfi.ccwu.cc';
      } else {
        startBtn.textContent = remainingMs > 0 && remainingMs < totalMs ? '继续' : mode.start;
        if (remainingMs <= 0) sub.textContent = '时间到！';
        else if (remainingMs < totalMs) sub.textContent = '已暂停 · 点继续接着来';
        else sub.textContent = '准备好就开始';
        document.title = baseTitle;
      }
    }

    function stopTick() {
      if (tickId) { window.clearInterval(tickId); tickId = 0; }
    }

    function tick() {
      if (!running) return;
      remainingMs = Math.max(0, endAt - Date.now());
      if (remainingMs <= 0) { finish(); return; }
      render();
    }

    function finish() {
      stopTick();
      running = false;
      remainingMs = 0;
      render();
      playChime();
      if (modeKey === 'focus') {
        const next = loadCount() + 1;
        saveCount(next);
        renderCount();
        sub.textContent = '专注完成，起身伸个懒腰吧';
        ctx.toast('专注完成！起身伸个懒腰吧。');
      } else {
        sub.textContent = '休息结束，继续专注吧';
        ctx.toast('休息结束，继续专注吧。');
      }
      startBtn.textContent = '再来一轮';
    }

    function startOrPause() {
      if (running) {
        remainingMs = Math.max(0, endAt - Date.now());
        running = false;
        stopTick();
        render();
        return;
      }
      if (remainingMs <= 0) remainingMs = totalMs;
      ensureAudio();
      running = true;
      endAt = Date.now() + remainingMs;
      stopTick();
      tickId = window.setInterval(tick, 250);
      render();
    }

    function resetTimer() {
      stopTick();
      running = false;
      remainingMs = totalMs;
      endAt = 0;
      render();
    }

    function setMode(key) {
      if (!MODES[key]) return;
      stopTick();
      running = false;
      modeKey = key;
      totalMs = MODES[key].minutes * 60000;
      remainingMs = totalMs;
      $$('button[data-mode]', modesEl).forEach((btn) => btn.classList.toggle('is-active', btn.dataset.mode === key));
      render();
    }

    modesEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-mode]') : null;
      if (btn) setMode(btn.dataset.mode);
    });
    startBtn.addEventListener('click', startOrPause);
    resetBtn.addEventListener('click', resetTimer);

    renderCount();
    render();

    return () => {
      stopTick();
      running = false;
      document.title = baseTitle;
      if (audioCtx) {
        try { audioCtx.close(); } catch (err) { /* ignore */ }
        audioCtx = null;
      }
    };
  };

  /* ---------- 14 · 随手笔记 ---------- */
  BT.notes = function (root, ctx) {
    const STORE_KEY = 'box_notes_v1';
    root.innerHTML = `
      <div class="panel">
        <div class="notes-layout">
          <aside class="notes-side" aria-label="笔记列表">
            <button class="btn btn-primary btn-sm btn-block" type="button" id="ntNew">+ 新建笔记</button>
            <div class="notes-list" id="ntList" role="listbox" aria-label="全部笔记"></div>
          </aside>
          <section class="notes-editor" aria-label="笔记编辑">
            <label class="sr-only" for="ntTitle">笔记标题</label>
            <input class="input notes-title" id="ntTitle" type="text" maxlength="80" placeholder="无标题笔记" autocomplete="off">
            <label class="sr-only" for="ntBody">笔记正文</label>
            <textarea class="textarea notes-body" id="ntBody" placeholder="在这里写点什么…" spellcheck="false"></textarea>
            <div class="notes-foot">
              <span class="notes-status" id="ntStatus">自动保存</span>
              <div class="panel-actions">
                <button class="btn btn-ghost btn-xs" type="button" id="ntDownload">下载 .txt</button>
                <button class="btn btn-ghost btn-xs" type="button" id="ntDelete">删除</button>
              </div>
            </div>
          </section>
        </div>
        <p class="hint">笔记保存在当前浏览器的 localStorage 中，清除站点数据会一并删除；重要内容请及时导出。</p>
      </div>`;

    const listEl = $('#ntList', root);
    const titleEl = $('#ntTitle', root);
    const bodyEl = $('#ntBody', root);
    const statusEl = $('#ntStatus', root);
    const newBtn = $('#ntNew', root);
    const delBtn = $('#ntDelete', root);
    const dlBtn = $('#ntDownload', root);

    let storageOk = true;
    let notes = [];
    let activeId = null;
    let saveTimer = 0;
    let dirty = false;

    function uid() {
      return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    function fmtFull(ts) {
      const d = new Date(ts);
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    }

    function fmtShort(ts) {
      const d = new Date(ts);
      const now = new Date();
      const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
      if (sameDay) return '今天 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    }

    function load() {
      try {
        const raw = localStorage.getItem(STORE_KEY);
        if (!raw) return null;
        const arr = JSON.parse(raw);
        if (!Array.isArray(arr)) return null;
        return arr.filter((n) => n && typeof n.id === 'string').map((n) => ({
          id: n.id, title: String(n.title || ''), body: String(n.body || ''), updatedAt: Number(n.updatedAt) || Date.now()
        }));
      } catch (err) {
        storageOk = false;
        return null;
      }
    }

    function persist() {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(notes));
        storageOk = true;
      } catch (err) {
        storageOk = false;
      }
      return storageOk;
    }

    function activeNote() {
      return notes.find((n) => n.id === activeId) || null;
    }

    function updateStatus(extra) {
      const n = activeNote();
      if (!n) { statusEl.textContent = '没有笔记'; return; }
      if (!storageOk) {
        statusEl.textContent = '浏览器存储不可用 · 内容仅保留在当前页面';
        return;
      }
      statusEl.textContent = (extra || '已自动保存') + ' · ' + fmtFull(n.updatedAt).slice(11) + ' · ' + Array.from(n.body).length + ' 字';
    }

    function renderList() {
      listEl.innerHTML = '';
      const sorted = notes.slice().sort((a, b) => b.updatedAt - a.updatedAt);
      if (!sorted.length) {
        listEl.appendChild(makeEl('div', 'notes-empty', '还没有笔记，点上方按钮新建一条。'));
        return;
      }
      sorted.forEach((note) => {
        const btn = makeEl('button', 'note-item' + (note.id === activeId ? ' is-active' : ''));
        btn.type = 'button';
        btn.dataset.id = note.id;
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-selected', note.id === activeId ? 'true' : 'false');
        const title = note.title.trim() || '无标题笔记';
        const preview = (note.body.replace(/\s+/g, ' ').trim() || '空白笔记').slice(0, 28);
        btn.append(makeEl('strong', '', title), makeEl('span', '', preview + ' · ' + fmtShort(note.updatedAt)));
        btn.addEventListener('click', () => switchNote(note.id));
        listEl.appendChild(btn);
      });
    }

    function loadActiveIntoEditor() {
      const n = activeNote();
      if (!n) return;
      titleEl.value = n.title;
      bodyEl.value = n.body;
      updateStatus();
    }

    function flush() {
      window.clearTimeout(saveTimer);
      saveTimer = 0;
      const n = activeNote();
      if (!n) return;
      n.title = titleEl.value;
      n.body = bodyEl.value;
      persist();
      if (dirty) {
        dirty = false;
        n.updatedAt = Date.now();
        renderList();
      }
      updateStatus();
    }

    function scheduleSave() {
      const n = activeNote();
      if (!n) return;
      n.title = titleEl.value;
      n.body = bodyEl.value;
      n.updatedAt = Date.now();
      dirty = true;
      statusEl.textContent = '正在保存…';
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(flush, 320);
    }

    function switchNote(id) {
      if (id === activeId) return;
      flush();
      activeId = id;
      renderList();
      loadActiveIntoEditor();
    }

    function createNote(select) {
      const note = { id: uid(), title: '', body: '', updatedAt: Date.now() };
      notes.unshift(note);
      persist();
      if (select !== false) {
        activeId = note.id;
        renderList();
        loadActiveIntoEditor();
      }
      return note;
    }

    function newNote() {
      flush();
      const cur = activeNote();
      if (cur && !cur.title.trim() && !cur.body.trim()) {
        titleEl.focus();
        return;
      }
      createNote(true);
      titleEl.focus();
    }

    function deleteNote() {
      const cur = activeNote();
      if (!cur) return;
      flush();
      const ok = window.confirm('删除这篇笔记？此操作不可恢复。');
      if (!ok) return;
      notes = notes.filter((n) => n.id !== cur.id);
      if (notes.length) {
        const sorted = notes.slice().sort((a, b) => b.updatedAt - a.updatedAt);
        activeId = sorted[0].id;
      } else {
        const fresh = { id: uid(), title: '', body: '', updatedAt: Date.now() };
        notes.push(fresh);
        activeId = fresh.id;
      }
      persist();
      renderList();
      loadActiveIntoEditor();
      ctx.toast('笔记已删除');
    }

    newBtn.addEventListener('click', newNote);
    delBtn.addEventListener('click', deleteNote);
    dlBtn.addEventListener('click', () => {
      const n = activeNote();
      if (!n) return;
      const title = titleEl.value.trim();
      const body = bodyEl.value;
      if (!title && !body.trim()) { ctx.toast('空白笔记没有可下载的内容'); return; }
      const safe = (title || 'box-note').replace(/[\\/:*?"<>|]/g, '-').slice(0, 40) + '.txt';
      ctx.download(safe, (title ? title + '\n\n' : '') + body, 'text/plain;charset=utf-8');
      ctx.toast('已开始下载 ' + safe);
    });
    titleEl.addEventListener('input', scheduleSave);
    bodyEl.addEventListener('input', scheduleSave);
    titleEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); bodyEl.focus(); }
    });

    // init
    const loaded = load();
    if (loaded && loaded.length) {
      notes = loaded;
      const sorted = notes.slice().sort((a, b) => b.updatedAt - a.updatedAt);
      activeId = sorted[0].id;
    } else {
      notes = [{
        id: uid(),
        title: '欢迎来到随手笔记',
        body: '这里是一张存在浏览器里的小纸条。\n\n· 输入即自动保存，不需要点保存按钮\n· 内容只存在当前浏览器（localStorage），不会上传服务器\n· 可以随时导出为 .txt，或删除重来\n\n试着把今天要做的三件小事写下来：\n1. \n2. \n3. ',
        updatedAt: Date.now()
      }];
      activeId = notes[0].id;
      persist();
    }
    renderList();
    loadActiveIntoEditor();

    return () => {
      if (saveTimer || dirty) flush();
    };
  };

  /* ---------- 15 · 单位换算 ---------- */
  BT.units = function (root, ctx) {
    const CATS = {
      length: {
        name: '长度', defaults: ['m', 'ft'], units: [
          { id: 'mm', name: '毫米', symbol: 'mm', factor: 0.001 },
          { id: 'cm', name: '厘米', symbol: 'cm', factor: 0.01 },
          { id: 'm', name: '米', symbol: 'm', factor: 1 },
          { id: 'km', name: '千米', symbol: 'km', factor: 1000 },
          { id: 'in', name: '英寸', symbol: 'in', factor: 0.0254 },
          { id: 'ft', name: '英尺', symbol: 'ft', factor: 0.3048 },
          { id: 'yd', name: '码', symbol: 'yd', factor: 0.9144 },
          { id: 'mi', name: '英里', symbol: 'mi', factor: 1609.344 },
          { id: 'nmi', name: '海里', symbol: 'nmi', factor: 1852 }
        ]
      },
      weight: {
        name: '重量', defaults: ['kg', 'lb'], units: [
          { id: 'mg', name: '毫克', symbol: 'mg', factor: 0.000001 },
          { id: 'g', name: '克', symbol: 'g', factor: 0.001 },
          { id: 'kg', name: '千克', symbol: 'kg', factor: 1 },
          { id: 't', name: '吨', symbol: 't', factor: 1000 },
          { id: 'jin', name: '斤', symbol: '斤', factor: 0.5 },
          { id: 'liang', name: '两', symbol: '两', factor: 0.05 },
          { id: 'lb', name: '磅', symbol: 'lb', factor: 0.45359237 },
          { id: 'oz', name: '盎司', symbol: 'oz', factor: 0.028349523125 }
        ]
      },
      temp: {
        name: '温度', defaults: ['c', 'f'], units: [
          { id: 'c', name: '摄氏度', symbol: '°C' },
          { id: 'f', name: '华氏度', symbol: '°F' },
          { id: 'k', name: '开尔文', symbol: 'K' }
        ]
      },
      data: {
        name: '存储', defaults: ['mb', 'gb'], units: [
          { id: 'bit', name: '比特', symbol: 'bit', factor: 0.125 },
          { id: 'b', name: '字节', symbol: 'B', factor: 1 },
          { id: 'kb', name: '千字节', symbol: 'KB', factor: 1024 },
          { id: 'mb', name: '兆字节', symbol: 'MB', factor: 1048576 },
          { id: 'gb', name: '吉字节', symbol: 'GB', factor: 1073741824 },
          { id: 'tb', name: '太字节', symbol: 'TB', factor: 1099511627776 }
        ]
      },
      time: {
        name: '时间', defaults: ['h', 'min'], units: [
          { id: 'ms', name: '毫秒', symbol: 'ms', factor: 0.001 },
          { id: 's', name: '秒', symbol: 's', factor: 1 },
          { id: 'min', name: '分钟', symbol: 'min', factor: 60 },
          { id: 'h', name: '小时', symbol: 'h', factor: 3600 },
          { id: 'd', name: '天', symbol: 'd', factor: 86400 },
          { id: 'wk', name: '周', symbol: 'wk', factor: 604800 },
          { id: 'mo', name: '月（30 天）', symbol: 'mo', factor: 2592000 },
          { id: 'yr', name: '年（365 天）', symbol: 'yr', factor: 31536000 }
        ]
      },
      area: {
        name: '面积', defaults: ['m2', 'ft2'], units: [
          { id: 'mm2', name: '平方毫米', symbol: 'mm²', factor: 0.000001 },
          { id: 'cm2', name: '平方厘米', symbol: 'cm²', factor: 0.0001 },
          { id: 'm2', name: '平方米', symbol: 'm²', factor: 1 },
          { id: 'km2', name: '平方千米', symbol: 'km²', factor: 1000000 },
          { id: 'ha', name: '公顷', symbol: 'ha', factor: 10000 },
          { id: 'mu', name: '亩', symbol: '亩', factor: 666.6666666667 },
          { id: 'acre', name: '英亩', symbol: 'acre', factor: 4046.8564224 },
          { id: 'in2', name: '平方英寸', symbol: 'in²', factor: 0.00064516 },
          { id: 'ft2', name: '平方英尺', symbol: 'ft²', factor: 0.09290304 },
          { id: 'yd2', name: '平方码', symbol: 'yd²', factor: 0.83612736 },
          { id: 'mi2', name: '平方英里', symbol: 'mi²', factor: 2589988.110336 }
        ]
      },
      volume: {
        name: '体积', defaults: ['l', 'gal'], units: [
          { id: 'ml', name: '毫升', symbol: 'mL', factor: 0.001 },
          { id: 'cm3', name: '立方厘米', symbol: 'cm³', factor: 0.001 },
          { id: 'l', name: '升', symbol: 'L', factor: 1 },
          { id: 'm3', name: '立方米', symbol: 'm³', factor: 1000 },
          { id: 'in3', name: '立方英寸', symbol: 'in³', factor: 0.016387064 },
          { id: 'ft3', name: '立方英尺', symbol: 'ft³', factor: 28.316846592 },
          { id: 'gal', name: '美制加仑', symbol: 'gal', factor: 3.785411784 },
          { id: 'galuk', name: '英制加仑', symbol: 'gal (UK)', factor: 4.54609 },
          { id: 'pt', name: '美制品脱', symbol: 'pt', factor: 0.473176473 },
          { id: 'floz', name: '美制液盎司', symbol: 'fl oz', factor: 0.0295735295625 },
          { id: 'cup', name: '美制杯', symbol: 'cup', factor: 0.2365882365 }
        ]
      },
      speed: {
        name: '速度', defaults: ['kmh', 'mph'], units: [
          { id: 'ms', name: '米每秒', symbol: 'm/s', factor: 1 },
          { id: 'kmh', name: '千米每小时', symbol: 'km/h', factor: 0.2777777778 },
          { id: 'mph', name: '英里每小时', symbol: 'mph', factor: 0.44704 },
          { id: 'kn', name: '节', symbol: 'kn', factor: 0.5144444444 },
          { id: 'fts', name: '英尺每秒', symbol: 'ft/s', factor: 0.3048 },
          { id: 'mach', name: '马赫（标准大气）', symbol: 'Ma', factor: 340.29 }
        ]
      },
      energy: {
        name: '能量', defaults: ['kcal', 'kj'], units: [
          { id: 'j', name: '焦耳', symbol: 'J', factor: 0.001 },
          { id: 'kj', name: '千焦', symbol: 'kJ', factor: 1 },
          { id: 'cal', name: '卡路里', symbol: 'cal', factor: 0.004184 },
          { id: 'kcal', name: '千卡 / 大卡', symbol: 'kcal', factor: 4.184 },
          { id: 'wh', name: '瓦时', symbol: 'Wh', factor: 3.6 },
          { id: 'kwh', name: '千瓦时', symbol: 'kWh', factor: 3600 },
          { id: 'btu', name: '英热单位', symbol: 'BTU', factor: 1.05505585262 },
          { id: 'ev', name: '电子伏特', symbol: 'eV', factor: 1.602176634e-22 }
        ]
      }
    };

    root.innerHTML = `
      <div class="panel">
        <div class="chip-row" id="unTabs" role="group" aria-label="换算类别">
          <button class="chip is-active" type="button" data-cat="length">长度</button>
          <button class="chip" type="button" data-cat="weight">重量</button>
          <button class="chip" type="button" data-cat="temp">温度</button>
          <button class="chip" type="button" data-cat="data">存储</button>
          <button class="chip" type="button" data-cat="time">时间</button>
          <button class="chip" type="button" data-cat="area">面积</button>
          <button class="chip" type="button" data-cat="volume">体积</button>
          <button class="chip" type="button" data-cat="speed">速度</button>
          <button class="chip" type="button" data-cat="energy">能量</button>
        </div>

        <div class="unit-convert">
          <div class="field">
            <label class="field-label" for="unValue">数值</label>
            <input class="input input-num" id="unValue" type="number" inputmode="decimal" value="1" step="any">
          </div>
          <div class="field">
            <label class="field-label" for="unFrom">从</label>
            <select class="select" id="unFrom"></select>
          </div>
          <button class="unit-arrow-btn" type="button" id="unSwap" aria-label="交换单位" title="交换单位">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5.5h11M10 2.5l3 3-3 3M14 10.5H3M6 7.5l-3 3 3 3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <div class="field">
            <label class="field-label" for="unTo">到</label>
            <select class="select" id="unTo"></select>
          </div>
        </div>

        <div class="unit-result">
          <div class="unit-result-copy">
            <div class="unit-result-label" id="unFormulaLabel">RESULT</div>
            <div class="unit-result-value"><span id="unResult">—</span><span class="unit-result-unit" id="unResultUnit"></span></div>
          </div>
          <button class="btn btn-sm" type="button" id="unCopy">复制结果</button>
        </div>

        <div class="unit-list" id="unList"></div>
        <p class="hint">换算在浏览器本地即时完成。存储单位按 1 KB = 1024 B 计算，月和年按固定天数折算。</p>
      </div>`;

    const tabsEl = $('#unTabs', root);
    const valueEl = $('#unValue', root);
    const fromEl = $('#unFrom', root);
    const toEl = $('#unTo', root);
    const swapBtn = $('#unSwap', root);
    const resultEl = $('#unResult', root);
    const resultUnitEl = $('#unResultUnit', root);
    const formulaLabel = $('#unFormulaLabel', root);
    const listEl = $('#unList', root);
    const copyBtn = $('#unCopy', root);
    let catKey = 'length';
    let lastPlain = '';
    let lastUnitSymbol = '';

    function unitById(cat, id) {
      return cat.units.find((u) => u.id === id) || cat.units[0];
    }

    function convert(catKeyLocal, cat, value, fromId, toId) {
      if (catKeyLocal === 'temp') {
        let c;
        if (fromId === 'c') c = value;
        else if (fromId === 'f') c = (value - 32) * 5 / 9;
        else c = value - 273.15;
        if (toId === 'c') return c;
        if (toId === 'f') return c * 9 / 5 + 32;
        return c + 273.15;
      }
      const from = unitById(cat, fromId);
      const to = unitById(cat, toId);
      return value * from.factor / to.factor;
    }

    function plainNumber(n) {
      if (!Number.isFinite(n)) return '—';
      if (Math.abs(n) >= 1e12 || (Math.abs(n) > 0 && Math.abs(n) < 1e-7)) return n.toExponential(6);
      return String(Number(n.toPrecision(10)));
    }

    function prettyNumber(n) {
      if (!Number.isFinite(n)) return '—';
      if (Math.abs(n) >= 1e12 || (Math.abs(n) > 0 && Math.abs(n) < 1e-7)) return n.toExponential(6);
      return Number(n.toPrecision(10)).toLocaleString('zh-CN', { maximumFractionDigits: 8 });
    }

    function fillSelects() {
      const cat = CATS[catKey];
      [fromEl, toEl].forEach((sel) => {
        sel.innerHTML = '';
        cat.units.forEach((u) => {
          const opt = document.createElement('option');
          opt.value = u.id;
          opt.textContent = u.name + ' (' + u.symbol + ')';
          sel.appendChild(opt);
        });
      });
      fromEl.value = cat.defaults[0];
      toEl.value = cat.defaults[1];
    }

    function update() {
      const cat = CATS[catKey];
      const from = unitById(cat, fromEl.value);
      const to = unitById(cat, toEl.value);
      const raw = valueEl.value.trim();
      const value = raw === '' ? NaN : Number(raw);
      const valid = raw !== '' && Number.isFinite(value);

      if (!valid) {
        resultEl.textContent = '—';
        resultUnitEl.textContent = '';
        formulaLabel.textContent = 'RESULT · 输入数值开始换算';
        lastPlain = '';
        lastUnitSymbol = '';
      } else {
        const out = convert(catKey, cat, value, from.id, to.id);
        resultEl.textContent = prettyNumber(out);
        resultUnitEl.textContent = to.name + ' ' + to.symbol;
        formulaLabel.textContent = 'RESULT · ' + cat.name + '换算';
        lastPlain = plainNumber(out);
        lastUnitSymbol = to.symbol;
      }

      listEl.innerHTML = '';
      cat.units.forEach((u) => {
        const line = makeEl('div', 'unit-line');
        const out = valid ? convert(catKey, cat, value, from.id, u.id) : NaN;
        line.append(makeEl('span', '', u.name + ' (' + u.symbol + ')'), makeEl('strong', '', valid ? plainNumber(out) + ' ' + u.symbol : '—'));
        listEl.appendChild(line);
      });
    }

    tabsEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-cat]') : null;
      if (!btn) return;
      catKey = btn.dataset.cat;
      $$('[data-cat]', tabsEl).forEach((b) => b.classList.toggle('is-active', b === btn));
      fillSelects();
      update();
    });
    valueEl.addEventListener('input', update);
    fromEl.addEventListener('change', update);
    toEl.addEventListener('change', update);
    swapBtn.addEventListener('click', () => {
      const tmp = fromEl.value;
      fromEl.value = toEl.value;
      toEl.value = tmp;
      update();
    });
    copyBtn.addEventListener('click', () => {
      if (!lastPlain) { ctx.toast('没有可复制的换算结果'); return; }
      ctx.copy(lastPlain + ' ' + lastUnitSymbol, '换算结果已复制');
    });

    fillSelects();
    update();
  };

  /* ---------- 16 · 时间戳转换 ---------- */
  BT.time = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="ts-live">
          <div>
            <div class="micro-label">CURRENT UNIX TIMESTAMP · <span id="tsZone"></span></div>
            <div class="ts-live-value" id="tsNowSec">—</div>
            <div class="ts-live-ms" id="tsNowMs">—</div>
            <div class="hint ts-live-date" id="tsNowDate">—</div>
          </div>
          <div class="ts-live-actions">
            <button class="btn btn-sm" type="button" id="tsCopySec">复制秒</button>
            <button class="btn btn-sm" type="button" id="tsCopyMs">复制毫秒</button>
          </div>
        </div>

        <div class="grid-2">
          <div class="ts-card">
            <div class="ts-card-title"><span>时间戳 → 日期</span><span class="badge">AUTO 秒 / 毫秒</span></div>
            <div class="field">
              <label class="field-label" for="tsInput">Unix 时间戳</label>
              <input class="input input-mono" id="tsInput" type="text" inputmode="numeric" placeholder="例如 1797940800" spellcheck="false" autocomplete="off">
            </div>
            <div class="panel-actions">
              <button class="btn btn-ghost btn-xs" type="button" id="tsFillNow">填入当前</button>
              <button class="btn btn-ghost btn-xs" type="button" id="tsClear">清空</button>
            </div>
            <div class="ts-result">
              <div class="ts-line"><span>本地时间</span><strong id="tsLocal">—</strong></div>
              <div class="ts-line"><span>ISO 8601</span><strong id="tsIso">—</strong></div>
              <div class="ts-line"><span>UTC 时间</span><strong id="tsUtc">—</strong></div>
              <div class="ts-line"><span>相对现在</span><strong id="tsRel">—</strong></div>
              <div class="ts-inline-actions">
                <button class="btn btn-ghost btn-xs" type="button" id="tsCopyLocal">复制本地时间</button>
                <button class="btn btn-ghost btn-xs" type="button" id="tsCopyIso">复制 ISO</button>
              </div>
            </div>
            <div class="alert alert-error" id="tsToDateError" hidden></div>
          </div>

          <div class="ts-card">
            <div class="ts-card-title"><span>日期 → 时间戳</span><span class="badge">LOCAL TIME</span></div>
            <div class="field">
              <label class="field-label" for="tsDateInput">本地日期时间</label>
              <input class="input input-mono" id="tsDateInput" type="datetime-local" step="1">
            </div>
            <div class="panel-actions">
              <button class="btn btn-ghost btn-xs" type="button" id="tsDateNow">填入现在</button>
            </div>
            <div class="ts-result">
              <div class="ts-line"><span>Unix 秒</span><strong id="tsOutSec">—</strong></div>
              <div class="ts-line"><span>Unix 毫秒</span><strong id="tsOutMs">—</strong></div>
              <div class="ts-line"><span>ISO 8601</span><strong id="tsOutIso">—</strong></div>
              <div class="ts-inline-actions">
                <button class="btn btn-ghost btn-xs" type="button" id="tsCopyOutSec">复制秒</button>
                <button class="btn btn-ghost btn-xs" type="button" id="tsCopyOutMs">复制毫秒</button>
              </div>
            </div>
          </div>
        </div>

        <p class="hint">自动识别 10 位（秒）与 13 位（毫秒）时间戳：绝对值大于等于 1e11 按毫秒处理。日期换算使用本机时区。</p>
      </div>`;

    const zoneEl = $('#tsZone', root);
    const nowSecEl = $('#tsNowSec', root);
    const nowMsEl = $('#tsNowMs', root);
    const nowDateEl = $('#tsNowDate', root);
    const tsInput = $('#tsInput', root);
    const localEl = $('#tsLocal', root);
    const isoEl = $('#tsIso', root);
    const utcEl = $('#tsUtc', root);
    const relEl = $('#tsRel', root);
    const tsError = $('#tsToDateError', root);
    const dateInput = $('#tsDateInput', root);
    const outSecEl = $('#tsOutSec', root);
    const outMsEl = $('#tsOutMs', root);
    const outIsoEl = $('#tsOutIso', root);

    const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    let targetMs = null;
    let outSecText = '';
    let outMsText = '';
    let outIsoText = '';

    function fmtLocal(d) {
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
    }

    function fmtUtc(d) {
      return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate()) + ' ' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ':' + pad2(d.getUTCSeconds()) + ' UTC';
    }

    function toInputValue(d) {
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
    }

    function relTime(ms) {
      const diff = ms - Date.now();
      const abs = Math.abs(diff);
      if (abs < 5000) return '刚刚';
      const units = [
        [31536000000, '年'], [2592000000, '个月'], [86400000, '天'], [3600000, '小时'], [60000, '分钟'], [1000, '秒']
      ];
      for (const [size, name] of units) {
        if (abs >= size) {
          const n = Math.floor(abs / size);
          return diff > 0 ? n + ' ' + name + '后' : n + ' ' + name + '前';
        }
      }
      return '刚刚';
    }

    function setNowLabels(d) {
      nowSecEl.textContent = String(Math.floor(d.getTime() / 1000));
      nowMsEl.textContent = String(d.getTime());
      nowDateEl.textContent = fmtLocal(d) + ' ' + WEEKDAYS[d.getDay()] + ' · UTC' + (d.getTimezoneOffset() <= 0 ? '+' : '-') + pad2(Math.floor(Math.abs(d.getTimezoneOffset()) / 60)) + ':' + pad2(Math.abs(d.getTimezoneOffset()) % 60);
      if (targetMs !== null) relEl.textContent = relTime(targetMs);
    }

    function clearDateResult() {
      [localEl, isoEl, utcEl, relEl].forEach((el) => { el.textContent = '—'; });
      targetMs = null;
    }

    function convertTsToDate() {
      const raw = tsInput.value.trim();
      if (!raw) { hideError(tsError); clearDateResult(); return; }
      if (!/^[-+]?\d+(\.\d+)?$/.test(raw)) {
        clearDateResult();
        showError(tsError, '请输入纯数字时间戳，例如 1797940800 或 1797940800000。');
        return;
      }
      const num = Number(raw);
      if (!Number.isFinite(num)) {
        clearDateResult();
        showError(tsError, '这个数字太大了，无法识别为时间戳。');
        return;
      }
      const isMs = Math.abs(num) >= 1e11;
      const ms = isMs ? num : num * 1000;
      const d = new Date(ms);
      if (isNaN(d.getTime())) {
        clearDateResult();
        showError(tsError, '时间戳超出可表示的日期范围，请检查输入。');
        return;
      }
      hideError(tsError);
      targetMs = ms;
      localEl.textContent = fmtLocal(d) + ' ' + WEEKDAYS[d.getDay()];
      isoEl.textContent = d.toISOString();
      utcEl.textContent = fmtUtc(d);
      relEl.textContent = relTime(ms);
    }

    function convertDateToTs() {
      const raw = dateInput.value;
      if (!raw) {
        outSecEl.textContent = '—'; outMsEl.textContent = '—'; outIsoEl.textContent = '—';
        outSecText = outMsText = outIsoText = '';
        return;
      }
      const d = new Date(raw);
      if (isNaN(d.getTime())) {
        outSecEl.textContent = '—'; outMsEl.textContent = '—'; outIsoEl.textContent = '无效日期';
        outSecText = outMsText = outIsoText = '';
        return;
      }
      const ms = d.getTime();
      outSecText = String(Math.floor(ms / 1000));
      outMsText = String(ms);
      outIsoText = d.toISOString();
      outSecEl.textContent = outSecText;
      outMsEl.textContent = outMsText;
      outIsoEl.textContent = outIsoText;
    }

    function fillNow() {
      const now = new Date();
      tsInput.value = String(Math.floor(now.getTime() / 1000));
      dateInput.value = toInputValue(now);
      convertTsToDate();
      convertDateToTs();
    }

    tsInput.addEventListener('input', convertTsToDate);
    dateInput.addEventListener('input', convertDateToTs);
    dateInput.addEventListener('change', convertDateToTs);
    $('#tsFillNow', root).addEventListener('click', () => {
      tsInput.value = String(Math.floor(Date.now() / 1000));
      convertTsToDate();
    });
    $('#tsClear', root).addEventListener('click', () => {
      tsInput.value = '';
      convertTsToDate();
      tsInput.focus();
    });
    $('#tsDateNow', root).addEventListener('click', () => {
      dateInput.value = toInputValue(new Date());
      convertDateToTs();
    });
    $('#tsCopySec', root).addEventListener('click', () => ctx.copy(String(Math.floor(Date.now() / 1000)), '秒级时间戳已复制'));
    $('#tsCopyMs', root).addEventListener('click', () => ctx.copy(String(Date.now()), '毫秒级时间戳已复制'));
    $('#tsCopyLocal', root).addEventListener('click', () => ctx.copy(localEl.textContent === '—' ? '' : localEl.textContent, '本地时间已复制'));
    $('#tsCopyIso', root).addEventListener('click', () => ctx.copy(isoEl.textContent === '—' ? '' : isoEl.textContent, 'ISO 时间已复制'));
    $('#tsCopyOutSec', root).addEventListener('click', () => ctx.copy(outSecText, '秒级时间戳已复制'));
    $('#tsCopyOutMs', root).addEventListener('click', () => ctx.copy(outMsText, '毫秒级时间戳已复制'));

    // init
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
    const offMin = -new Date().getTimezoneOffset();
    zoneEl.textContent = tz + ' · UTC' + (offMin >= 0 ? '+' : '-') + pad2(Math.floor(Math.abs(offMin) / 60)) + ':' + pad2(Math.abs(offMin) % 60);
    fillNow();
    setNowLabels(new Date());

    const timer = window.setInterval(() => setNowLabels(new Date()), 500);
    return () => window.clearInterval(timer);
  };
})();