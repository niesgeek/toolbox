/* cfi.ccwu.cc — v3.9.0 Net Box expansion
   harview : local HAR 1.2 viewer with waterfall, filters and request details
   hdrcmp  : compare two HTTP header sets with security header review */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  function fmtMs(n) {
    n = Number(n) || 0;
    if (n < 1000) return Math.round(n) + ' ms';
    return (n / 1000).toFixed(n < 10000 ? 2 : 1) + ' s';
  }

  const SAMPLE_HAR = {
    log: {
      version: '1.2',
      creator: { name: 'cfi.ccwu.cc demo', version: '1.0' },
      pages: [{ startedDateTime: '2026-12-26T10:00:00.000Z', id: 'page_1', title: 'https://cfi.ccwu.cc/', pageTimings: { onContentLoad: 420, onLoad: 980 } }],
      entries: [
        {
          startedDateTime: '2026-12-26T10:00:00.000Z', time: 126.4,
          request: { method: 'GET', url: 'https://cfi.ccwu.cc/', httpVersion: 'HTTP/2', cookies: [], queryString: [], headers: [{ name: 'Accept', value: 'text/html' }, { name: 'User-Agent', value: 'Chrome/143' }], headersSize: -1, bodySize: 0 },
          response: { status: 200, statusText: 'OK', httpVersion: 'HTTP/2', cookies: [], headers: [{ name: 'content-type', value: 'text/html; charset=utf-8' }, { name: 'cache-control', value: 'public, max-age=0, must-revalidate' }, { name: 'content-security-policy', value: "default-src 'self'; script-src 'self'" }], content: { size: 18420, mimeType: 'text/html', text: '<!doctype html><title>cfi.ccwu.cc</title>' }, redirectURL: '', headersSize: -1, bodySize: 5120 },
          cache: {}, timings: { blocked: 2, dns: -1, connect: -1, send: 1, wait: 82, receive: 41 }, _resourceType: 'document',
        },
        {
          startedDateTime: '2026-12-26T10:00:00.130Z', time: 48.2,
          request: { method: 'GET', url: 'https://cfi.ccwu.cc/assets/css/styles.css?v=3.9.0', httpVersion: 'HTTP/2', cookies: [], queryString: [{ name: 'v', value: '3.9.0' }], headers: [{ name: 'Accept', value: 'text/css,*/*;q=0.1' }], headersSize: -1, bodySize: 0 },
          response: { status: 200, statusText: 'OK', httpVersion: 'HTTP/2', cookies: [], headers: [{ name: 'content-type', value: 'text/css' }, { name: 'cache-control', value: 'public, max-age=31536000, immutable' }], content: { size: 268430, mimeType: 'text/css' }, redirectURL: '', headersSize: -1, bodySize: 64120 },
          cache: {}, timings: { blocked: 1, dns: -1, connect: 12, send: 1, wait: 22, receive: 12 }, _resourceType: 'stylesheet',
        },
        {
          startedDateTime: '2026-12-26T10:00:00.135Z', time: 62.8,
          request: { method: 'GET', url: 'https://cfi.ccwu.cc/assets/js/app.js?v=3.9.0', httpVersion: 'HTTP/2', cookies: [], queryString: [{ name: 'v', value: '3.9.0' }], headers: [{ name: 'Accept', value: '*/*' }], headersSize: -1, bodySize: 0 },
          response: { status: 200, statusText: 'OK', httpVersion: 'HTTP/2', cookies: [], headers: [{ name: 'content-type', value: 'application/javascript' }], content: { size: 56600, mimeType: 'application/javascript' }, redirectURL: '', headersSize: -1, bodySize: 19240 },
          cache: {}, timings: { blocked: 0, dns: -1, connect: 11, send: 1, wait: 34, receive: 16 }, _resourceType: 'script',
        },
        {
          startedDateTime: '2026-12-26T10:00:00.520Z', time: 214.6,
          request: { method: 'POST', url: 'https://cfi.ccwu.cc/api/feedback?source=web', httpVersion: 'HTTP/2', cookies: [], queryString: [{ name: 'source', value: 'web' }], headers: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Accept', value: 'application/json' }], postData: { mimeType: 'application/json', text: '{"message":"hello","page":"/contact"}' }, headersSize: -1, bodySize: 38 },
          response: { status: 200, statusText: 'OK', httpVersion: 'HTTP/2', cookies: [], headers: [{ name: 'content-type', value: 'application/json' }], content: { size: 42, mimeType: 'application/json', text: '{"ok":true,"queued":true}' }, redirectURL: '', headersSize: -1, bodySize: 240 },
          cache: {}, timings: { blocked: 0, dns: -1, connect: -1, send: 2, wait: 188, receive: 24 }, _resourceType: 'xhr',
        },
        {
          startedDateTime: '2026-12-26T10:00:00.610Z', time: 84.1,
          request: { method: 'GET', url: 'https://cfi.ccwu.cc/assets/missing.webp', httpVersion: 'HTTP/2', cookies: [], queryString: [], headers: [], headersSize: -1, bodySize: 0 },
          response: { status: 404, statusText: 'Not Found', httpVersion: 'HTTP/2', cookies: [], headers: [{ name: 'content-type', value: 'text/html; charset=utf-8' }], content: { size: 4120, mimeType: 'text/html' }, redirectURL: '', headersSize: -1, bodySize: 3120 },
          cache: {}, timings: { blocked: 0, dns: -1, connect: -1, send: 1, wait: 64, receive: 19 }, _resourceType: 'other',
        },
      ],
    },
  };

  BT.harview = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="panel-row">
          <div><strong>HAR 查看器</strong><span class="hint"> · 粘贴或上传浏览器导出的 .har 文件，查看请求耗时瀑布、响应头与响应体</span></div>
          <div class="panel-actions">
            <label class="btn btn-outline btn-sm v39-filebtn" for="hvFile">上传 .har</label>
            <input id="hvFile" type="file" accept=".har,.json,application/json" hidden>
            <button class="btn btn-ghost btn-sm" type="button" id="hvSample">载入示例</button>
          </div>
        </div>
        <div class="v39-io-2">
          <div class="field"><label class="field-label" for="hvIn">HAR JSON</label><textarea class="textarea textarea-mono" id="hvIn" spellcheck="false" placeholder='{"log":{"entries":[...]}}'></textarea></div>
          <div class="field"><label class="field-label">使用说明</label>
            <div class="result-box">
              <ul class="plain-list">
                <li>Chrome / Edge：开发者工具 → Network → 右键请求列表 → “Save all as HAR with content”。</li>
                <li>Firefox：Network → 导出 HAR。</li>
                <li>解析在本机进行，URL、Cookie 和响应内容都不会上传；请勿把含生产 Cookie 的 HAR 随意分享给第三方网页工具。</li>
              </ul>
            </div>
          </div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary" type="button" id="hvParse">解析 HAR</button><span class="hint" id="hvHint">也可以直接粘贴后点击解析</span></div>
        <div class="alert alert-error" id="hvError" hidden></div>
        <div class="stat-tiles" id="hvStats" hidden></div>
        <div id="hvMain" hidden>
          <div class="v39-toolbar">
            <input class="input input-sm" id="hvSearch" type="search" placeholder="搜索 URL / 方法 / 状态码 / 域名…" aria-label="筛选请求">
            <div class="chip-row" id="hvStatusChips" role="group" aria-label="状态筛选">
              <button class="chip is-active" type="button" data-s="all">全部</button>
              <button class="chip" type="button" data-s="2xx">2xx</button>
              <button class="chip" type="button" data-s="3xx">3xx</button>
              <button class="chip" type="button" data-s="4xx">4xx</button>
              <button class="chip" type="button" data-s="5xx">5xx</button>
              <button class="chip" type="button" data-s="err">失败</button>
            </div>
            <select class="select select-sm v39-filter-select" id="hvType" aria-label="资源类型">
              <option value="all">全部类型</option><option value="document">Document</option><option value="xhr">XHR / Fetch</option><option value="script">Script</option><option value="stylesheet">Stylesheet</option><option value="image">Image</option><option value="font">Font</option><option value="other">Other</option>
            </select>
          </div>
          <div class="v39-har-layout">
            <div class="v39-har-table-wrap">
              <table class="v39-table v39-har-table">
                <thead><tr><th>#</th><th>方法</th><th>状态</th><th>请求</th><th>类型</th><th>大小</th><th>耗时 / 瀑布</th></tr></thead>
                <tbody id="hvRows"></tbody>
              </table>
            </div>
            <div class="v39-detail" id="hvDetail"><div class="v39-empty">点击左侧任意请求查看详情</div></div>
          </div>
        </div>
        <p class="panel-note"><strong>提示：</strong>瀑布图以最早的请求开始时间为 0 点，按每条请求的耗时占比绘制；<code>_resourceType</code> 缺失时会从 MIME 粗略推断。HAR 中的敏感 Cookie / Authorization 头会按原文展示，仅建议在本地查看。</p>
      </div>`;
    const inEl = $('#hvIn', root), errEl = $('#hvError', root), statsEl = $('#hvStats', root), mainEl = $('#hvMain', root);
    let entries = [], activeIdx = -1, baseTime = 0, totalSpan = 1, filterStatus = 'all', filterType = 'all', filterText = '';
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    function entryStart(e) { const t = Date.parse(e.startedDateTime || ''); return Number.isFinite(t) ? t : baseTime; }
    function entryType(e) {
      const rt = String(e._resourceType || '').toLowerCase();
      if (rt) {
        if (rt === 'fetch' || rt === 'xhr') return 'xhr';
        if (rt === 'css' || rt === 'stylesheet') return 'stylesheet';
        if (rt === 'js' || rt === 'script') return 'script';
        if (['document', 'image', 'font'].includes(rt)) return rt;
        return 'other';
      }
      const mt = String((e.response && e.response.content && e.response.content.mimeType) || '').toLowerCase();
      if (mt.includes('html')) return 'document';
      if (mt.includes('css')) return 'stylesheet';
      if (mt.includes('javascript') || mt.includes('ecmascript')) return 'script';
      if (mt.startsWith('image/')) return 'image';
      if (mt.includes('font')) return 'font';
      if (mt.includes('json')) return 'xhr';
      return 'other';
    }
    function entrySize(e) {
      const bs = e.response && e.response.bodySize;
      if (Number.isFinite(bs) && bs > 0) return bs;
      const cs = e.response && e.response.content && e.response.content.size;
      if (Number.isFinite(cs) && cs > 0) return cs;
      const hs = e.response && e.response.headersSize;
      return Number.isFinite(hs) && hs > 0 ? hs : 0;
    }
    function entryTime(e) {
      if (Number.isFinite(e.time) && e.time >= 0) return e.time;
      const t = e.timings || {};
      return ['blocked', 'dns', 'connect', 'send', 'wait', 'receive', 'ssl'].reduce((n, k) => n + (Number(t[k]) > 0 ? Number(t[k]) : 0), 0);
    }
    function statusClass(st) {
      if (!st) return 'is-err';
      if (st >= 500) return 'is-5xx'; if (st >= 400) return 'is-4xx'; if (st >= 300) return 'is-3xx'; return 'is-2xx';
    }
    function filtered() {
      return entries.map((e, i) => ({ e, i })).filter(({ e }) => {
        const st = e.response ? e.response.status : 0;
        if (filterStatus === 'err') { if (st > 0) return false; }
        else if (filterStatus === '2xx') { if (!(st >= 200 && st < 300)) return false; }
        else if (filterStatus === '3xx') { if (!(st >= 300 && st < 400)) return false; }
        else if (filterStatus === '4xx') { if (!(st >= 400 && st < 500)) return false; }
        else if (filterStatus === '5xx') { if (!(st >= 500 && st < 600)) return false; }
        if (filterType !== 'all' && entryType(e) !== filterType) return false;
        if (filterText) {
          const hay = [e.request && e.request.method, st, e.request && e.request.url].join(' ').toLowerCase();
          if (!hay.includes(filterText.toLowerCase())) return false;
        }
        return true;
      });
    }
    function renderRows() {
      const rows = filtered();
      const tb = $('#hvRows', root);
      if (!rows.length) { tb.innerHTML = '<tr><td colspan="7"><div class="v39-empty">没有符合筛选条件的请求</div></td></tr>'; return; }
      tb.innerHTML = rows.map(({ e, i }) => {
        const st = e.response ? e.response.status : 0;
        const t = entryTime(e), off = Math.max(0, entryStart(e) - baseTime);
        const left = Math.min(99, off / totalSpan * 100), width = Math.max(1.5, Math.min(100 - left, t / totalSpan * 100));
        const url = String((e.request && e.request.url) || '');
        let shown = url; try { const u = new URL(url); shown = u.host + u.pathname + u.search; } catch (err) {}
        return `<tr data-i="${i}" class="${i === activeIdx ? 'is-active' : ''}" tabindex="0">
          <td class="v39-num">${i + 1}</td>
          <td><span class="v39-method m-${esc(String((e.request && e.request.method) || 'GET').toUpperCase())}">${esc(String((e.request && e.request.method) || 'GET').toUpperCase())}</span></td>
          <td><span class="v39-status ${statusClass(st)}">${st || '—'}</span></td>
          <td class="v39-url-cell" title="${esc(url)}">${esc(shown)}</td>
          <td>${esc(entryType(e))}</td>
          <td class="v39-num">${K.fmtBytes(entrySize(e))}</td>
          <td class="v39-wf-cell"><div class="v39-wf"><span>${fmtMs(t)}</span><div class="v39-wf-track"><i class="v39-wf-bar ${statusClass(st)}" style="left:${left.toFixed(1)}%;width:${width.toFixed(1)}%"></i></div></div></td>
        </tr>`;
      }).join('');
      tb.querySelectorAll('tr[data-i]').forEach((tr) => {
        const go = () => { activeIdx = Number(tr.dataset.i); renderRows(); renderDetail(); };
        tr.addEventListener('click', go);
        tr.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } });
      });
    }
    function headersTable(headers) {
      if (!headers || !headers.length) return '<p class="hint">没有记录到头部。</p>';
      return `<div class="table-wrap"><table class="v39-table"><thead><tr><th>Header</th><th>Value</th></tr></thead><tbody>${headers.map((h) => `<tr><td class="v39-code">${esc(h.name || '')}</td><td class="v39-code">${esc(h.value == null ? '' : h.value)}</td></tr>`).join('')}</tbody></table></div>`;
    }
    function renderDetail() {
      const box = $('#hvDetail', root);
      const e = entries[activeIdx];
      if (!e) { box.innerHTML = '<div class="v39-empty">点击左侧任意请求查看详情</div>'; return; }
      const req = e.request || {}, resp = e.response || {}, tm = e.timings || {};
      const st = resp.status || 0;
      const qs = req.queryString || [];
      const timings = ['blocked', 'dns', 'connect', 'send', 'wait', 'receive', 'ssl'].filter((k) => Number(tm[k]) > 0);
      const maxT = Math.max(1, ...timings.map((k) => Number(tm[k]) || 0));
      const content = resp.content || {};
      const preview = typeof content.text === 'string' && content.text ? content.text.slice(0, 12000) : '';
      const previewNote = content.encoding === 'base64' ? '（内容为 Base64 编码，可能为二进制，未展开）' : '';
      box.innerHTML = `
        <div class="v39-detail-head">
          <div><span class="v39-status ${statusClass(st)}">${st || 'ERR'}</span> <strong>${esc(req.method || 'GET')}</strong> <span class="v39-code v39-break">${esc(req.url || '')}</span></div>
          <button class="btn btn-ghost btn-xs" type="button" id="hvCopyCurl">复制为 cURL</button>
        </div>
        <div class="v39-kv-grid">
          <div><span>开始时间</span><strong>${esc(e.startedDateTime || '—')}</strong></div>
          <div><span>总耗时</span><strong>${fmtMs(entryTime(e))}</strong></div>
          <div><span>HTTP 版本</span><strong>${esc(resp.httpVersion || req.httpVersion || '—')}</strong></div>
          <div><span>MIME</span><strong>${esc(content.mimeType || '—')}</strong></div>
          <div><span>传输大小</span><strong>${K.fmtBytes(entrySize(e))}</strong>${content.size ? `（解压后 ${K.fmtBytes(content.size)}）` : ''}</div>
          <div><span>资源类型</span><strong>${esc(entryType(e))}</strong></div>
        </div>
        ${qs.length ? `<h4 class="v39-sub">查询参数</h4><div class="table-wrap"><table class="v39-table"><thead><tr><th>Name</th><th>Value</th></tr></thead><tbody>${qs.map((q) => `<tr><td class="v39-code">${esc(q.name)}</td><td class="v39-code">${esc(q.value == null ? '' : q.value)}</td></tr>`).join('')}</tbody></table></div>` : ''}
        ${timings.length ? `<h4 class="v39-sub">Timings</h4><div class="v39-timings">${timings.map((k) => `<div class="v39-timing-row"><span>${k}</span><div class="v39-timing-track"><i style="width:${Math.max(2, (Number(tm[k]) || 0) / maxT * 100).toFixed(1)}%"></i></div><strong>${fmtMs(tm[k])}</strong></div>`).join('')}</div>` : ''}
        <h4 class="v39-sub">Request headers (${(req.headers || []).length})</h4>${headersTable(req.headers)}
        ${req.postData && req.postData.text ? `<h4 class="v39-sub">Request body (${esc(req.postData.mimeType || '')})</h4><pre class="v39-pre">${esc(String(req.postData.text).slice(0, 8000))}</pre>` : ''}
        <h4 class="v39-sub">Response headers (${(resp.headers || []).length})</h4>${headersTable(resp.headers)}
        ${preview ? `<h4 class="v39-sub">Response preview ${esc(previewNote)}</h4><pre class="v39-pre">${esc(preview)}</pre>` : (content.text ? `<h4 class="v39-sub">Response preview</h4><p class="hint">${esc(previewNote || '内容已省略。')}</p>` : '')}
      `;
      const curlBtn = $('#hvCopyCurl', root);
      if (curlBtn) curlBtn.addEventListener('click', () => {
        const parts = ['curl -X ' + (req.method || 'GET')].concat((req.headers || []).filter((h) => h && h.name && !/^:/.test(h.name)).map((h) => `-H ${JSON.stringify((h.name || '') + ': ' + (h.value || ''))}`));
        if (req.postData && req.postData.text) parts.push(`--data-raw ${JSON.stringify(req.postData.text)}`);
        parts.push(JSON.stringify(req.url || ''));
        ctx.copy(parts.join(' '), 'cURL 已复制');
      });
    }
    function parseHarText(text) {
      showErr('');
      let data;
      try { data = JSON.parse(text); } catch (e) { throw new Error('不是合法 JSON：' + e.message); }
      const entriesRaw = data && data.log && data.log.entries;
      if (!Array.isArray(entriesRaw)) throw new Error('没有找到 log.entries，请确认上传的是标准 HAR 1.2 文件。');
      if (!entriesRaw.length) throw new Error('HAR 里没有请求记录。');
      entries = entriesRaw.filter((e) => e && typeof e === 'object');
      const starts = entries.map(entryStart).filter(Number.isFinite);
      baseTime = starts.length ? Math.min.apply(null, starts) : Date.now();
      totalSpan = Math.max(1, ...entries.map((e) => Math.max(0, entryStart(e) - baseTime) + Math.max(0, entryTime(e))));
      activeIdx = 0;
      const failed = entries.filter((e) => !(e.response && e.response.status > 0) || (e.response.status >= 400)).length;
      const totalBytes = entries.reduce((n, e) => n + entrySize(e), 0);
      const slowest = entries.reduce((m, e) => Math.max(m, entryTime(e)), 0);
      statsEl.hidden = false; mainEl.hidden = false;
      statsEl.innerHTML = K.statTiles([
        ['请求数量', String(entries.length), (data.log.creator && data.log.creator.name) ? '来源：' + data.log.creator.name : 'HAR 1.2'],
        ['传输总量', K.fmtBytes(totalBytes), 'response.bodySize / content.size 估算'],
        ['最长请求', fmtMs(slowest), '单条请求耗时'],
        ['失败 / 4xx+', String(failed), '状态码 ≥ 400 或无响应'],
      ], 0);
      renderRows(); renderDetail();
    }
    $('#hvParse', root).addEventListener('click', () => {
      try { parseHarText(inEl.value); ctx.toast('HAR 已解析'); }
      catch (e) { showErr(e.message || 'HAR 解析失败'); statsEl.hidden = true; mainEl.hidden = true; }
    });
    $('#hvSample', root).addEventListener('click', () => { inEl.value = JSON.stringify(SAMPLE_HAR, null, 2); try { parseHarText(inEl.value); } catch (e) { showErr(e.message); } });
    $('#hvFile', root).addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      try { inEl.value = await K.readAsText(f); parseHarText(inEl.value); ctx.toast('已读取：' + f.name); }
      catch (err) { showErr(err.message || '读取失败'); }
      e.target.value = '';
    });
    $('#hvSearch', root).addEventListener('input', (e) => { filterText = e.target.value.trim(); renderRows(); });
    $('#hvStatusChips', root).addEventListener('click', (e) => {
      const b = e.target.closest('button[data-s]'); if (!b) return;
      filterStatus = b.dataset.s;
      $('#hvStatusChips', root).querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === b));
      renderRows();
    });
    $('#hvType', root).addEventListener('change', (e) => { filterType = e.target.value; renderRows(); });
    // pre-load sample so the page is immediately useful
    inEl.value = JSON.stringify(SAMPLE_HAR, null, 2);
    try { parseHarText(inEl.value); } catch (e) { /* ignore */ }
  };

  /* ======================================================================
     hdrcmp — HTTP 响应头对比
     ====================================================================== */
  const HDR_A = `HTTP/2 200
content-type: text/html; charset=utf-8
cache-control: public, max-age=0, must-revalidate
content-security-policy: default-src 'self'; script-src 'self'
strict-transport-security: max-age=31536000; includeSubDomains
x-content-type-options: nosniff
x-frame-options: DENY
referrer-policy: strict-origin-when-cross-origin
server: cloudflare
cf-cache-status: DYNAMIC`;

  const HDR_B = `HTTP/2 200
content-type: text/html; charset=utf-8
cache-control: public, max-age=3600
content-security-policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.example.com
strict-transport-security: max-age=31536000; includeSubDomains
x-frame-options: SAMEORIGIN
referrer-policy: strict-origin-when-cross-origin
permissions-policy: camera=(), microphone=(), geolocation=()
server: cloudflare
cf-cache-status: HIT`;

  const SEC_HEADERS = [
    ['content-security-policy', 'Content-Security-Policy（内容安全策略）'],
    ['strict-transport-security', 'Strict-Transport-Security（强制 HTTPS）'],
    ['x-content-type-options', 'X-Content-Type-Options（禁止 MIME 嗅探）'],
    ['x-frame-options', 'X-Frame-Options（防点击劫持）'],
    ['referrer-policy', 'Referrer-Policy（来源信息）'],
    ['permissions-policy', 'Permissions-Policy（浏览器权限）'],
    ['cross-origin-opener-policy', 'Cross-Origin-Opener-Policy（跨源隔离）'],
    ['cross-origin-embedder-policy', 'Cross-Origin-Embedder-Policy（跨源隔离）'],
  ];

  function parseHeadersText(text) {
    const map = new Map();
    const errors = [];
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    lines.forEach((raw, i) => {
      const line = raw.trim();
      if (!line) return;
      if (i === 0 && /^(HTTP\/\d|GET |POST |PUT |DELETE |HEAD |OPTIONS |PATCH )/i.test(line)) return;
      if (line.startsWith('//') || line.startsWith('#')) return;
      const colon = line.indexOf(':');
      if (colon <= 0) { errors.push('第 ' + (i + 1) + ' 行不是 Name: Value 格式：' + line.slice(0, 60)); return; }
      const name = line.slice(0, colon).trim();
      const value = line.slice(colon + 1).trim();
      if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) { errors.push('第 ' + (i + 1) + ' 行字段名不合法：' + name.slice(0, 40)); return; }
      const key = name.toLowerCase();
      if (!map.has(key)) map.set(key, { name: name, values: [] });
      map.get(key).values.push(value);
    });
    return { map: map, errors: errors };
  }

  function headerRisk(name, value) {
    const v = String(value || '').toLowerCase();
    if (name === 'content-security-policy') {
      if (v.includes("'unsafe-inline'") || v.includes("'unsafe-eval'") || /(^|[\s;])\*([\s;]|$)/.test(v)) return '含 unsafe-inline / unsafe-eval / 通配符，策略偏宽松';
      return '';
    }
    if (name === 'strict-transport-security') {
      const m = v.match(/max-age=(\d+)/);
      if (!m) return '缺少 max-age';
      if (Number(m[1]) < 15552000) return 'max-age 少于 180 天';
      return '';
    }
    if (name === 'x-content-type-options' && v !== 'nosniff') return '推荐值为 nosniff';
    if (name === 'x-frame-options' && !['deny', 'sameorigin'].includes(v)) return '推荐 DENY 或 SAMEORIGIN';
    return '';
  }

  BT.hdrcmp = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="v39-io-2">
          <div class="field"><label class="field-label" for="hcA">响应头 A <span>可粘贴完整头或仅 Name: Value 行</span></label><textarea class="textarea textarea-mono" id="hcA" spellcheck="false">${esc(HDR_A)}</textarea></div>
          <div class="field"><label class="field-label" for="hcB">响应头 B <span>另一环境 / 修改后</span></label><textarea class="textarea textarea-mono" id="hcB" spellcheck="false">${esc(HDR_B)}</textarea></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="hcRun">对比响应头</button>
          <button class="btn btn-ghost btn-sm" type="button" id="hcSwap">交换 A / B</button>
          <button class="btn btn-ghost btn-sm" type="button" id="hcSample">恢复示例</button>
          <label class="switch" for="hcDiffOnly"><input type="checkbox" id="hcDiffOnly" checked><span class="switch-track" aria-hidden="true"></span><span>只看差异</span></label>
          <button class="btn btn-ghost btn-sm" type="button" id="hcCopy">复制报告</button>
        </div>
        <div class="alert alert-error" id="hcError" hidden></div>
        <div class="stat-tiles" id="hcStats" hidden></div>
        <div class="result-box" id="hcTableBox" hidden>
          <div class="result-head"><span class="result-title">字段对比</span></div>
          <div class="table-wrap"><table class="v39-table" id="hcTable"><thead><tr><th>字段</th><th>响应头 A</th><th>响应头 B</th><th>结论</th></tr></thead><tbody id="hcRows"></tbody></table></div>
        </div>
        <div class="result-box" id="hcSecBox" hidden>
          <div class="result-head"><span class="result-title">安全响应头体检</span><span class="hint">根据常见基线做提示，不替代专业安全审计</span></div>
          <div class="table-wrap"><table class="v39-table"><thead><tr><th>安全字段</th><th>A</th><th>B</th><th>提示</th></tr></thead><tbody id="hcSecRows"></tbody></table></div>
        </div>
        <p class="panel-note"><strong>说明：</strong>字段名按 HTTP 规范不区分大小写；同名多值会按出现顺序合并展示。对比完全在本地完成，不发送任何网络请求。</p>
      </div>`;
    const aEl = $('#hcA', root), bEl = $('#hcB', root), errEl = $('#hcError', root);
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    let reportText = '';
    function run() {
      showErr('');
      const A = parseHeadersText(aEl.value), B = parseHeadersText(bEl.value);
      if (A.errors.length || B.errors.length) {
        showErr([].concat(A.errors.map((x) => 'A：' + x), B.errors.map((x) => 'B：' + x)).slice(0, 4).join('；'));
      }
      if (!A.map.size && !B.map.size) return;
      const keys = [];
      A.map.forEach((_, k) => keys.push(k));
      B.map.forEach((_, k) => { if (!B.map.has(k) || !A.map.has(k)) keys.push(k); });
      const uniq = Array.from(new Set(keys)).sort((x, y) => {
        const rank = (k) => { const i = SEC_HEADERS.findIndex((s) => s[0] === k); return i < 0 ? 999 : i; };
        return rank(x) - rank(y) || x.localeCompare(y);
      });
      const rows = uniq.map((k) => {
        const a = A.map.get(k), b = B.map.get(k);
        const av = a ? a.values.join('\n') : '';
        const bv = b ? b.values.join('\n') : '';
        let status; if (a && b) status = av === bv ? 'same' : 'changed'; else if (a) status = 'onlyA'; else status = 'onlyB';
        return { key: k, name: (a && a.name) || (b && b.name) || k, av: av, bv: bv, status: status };
      });
      const diff = rows.filter((r) => r.status !== 'same');
      const changed = rows.filter((r) => r.status === 'changed').length;
      const onlyA = rows.filter((r) => r.status === 'onlyA').length;
      const onlyB = rows.filter((r) => r.status === 'onlyB').length;
      const sameCount = rows.filter((r) => r.status === 'same').length;
      const stats = $('#hcStats', root); stats.hidden = false;
      stats.innerHTML = K.statTiles([
        ['A 字段数', String(A.map.size), '响应头 A'],
        ['B 字段数', String(B.map.size), '响应头 B'],
        ['差异字段', String(diff.length), `变更 ${changed} · 仅 A ${onlyA} · 仅 B ${onlyB}`],
        ['相同字段', String(sameCount), '忽略字段名大小写'],
      ], 0);
      const diffOnly = $('#hcDiffOnly', root).checked;
      const visible = diffOnly ? diff : rows;
      const badge = (s) => s === 'same' ? '<span class="v39-badge is-ok">相同</span>' : (s === 'changed' ? '<span class="v39-badge is-warn">变更</span>' : (s === 'onlyA' ? '<span class="v39-badge is-off">仅 A</span>' : '<span class="v39-badge is-on">仅 B</span>'));
      $('#hcRows', root).innerHTML = visible.length ? visible.map((r) => `<tr class="hc-${r.status}"><td class="v39-code">${esc(r.name)}</td><td class="v39-code v39-pre-cell">${r.av ? esc(r.av) : '<span class="v39-none">—</span>'}</td><td class="v39-code v39-pre-cell">${r.bv ? esc(r.bv) : '<span class="v39-none">—</span>'}</td><td>${badge(r.status)}</td></tr>`).join('') : '<tr><td colspan="4"><div class="v39-empty">两边响应头完全一致，没有差异。</div></td></tr>';
      $('#hcTableBox', root).hidden = false;
      $('#hcTableBox', root).querySelector('.result-title').textContent = diffOnly ? `差异字段（${visible.length}）` : `全部字段（${visible.length}）`;
      // security checklist
      $('#hcSecRows', root).innerHTML = SEC_HEADERS.map(([k, label]) => {
        const a = A.map.get(k), b = B.map.get(k);
        const av = a ? a.values.join(', ') : '', bv = b ? b.values.join(', ') : '';
        const cell = (v) => v ? `<span class="v39-badge is-ok">有</span> <span class="v39-code">${esc(v.length > 80 ? v.slice(0, 80) + '…' : v)}</span>` : '<span class="v39-badge is-off">缺失</span>';
        const notes = [];
        const ar = av ? headerRisk(k, av) : '', br = bv ? headerRisk(k, bv) : '';
        if (av && ar) notes.push('A：' + ar); if (bv && br) notes.push('B：' + br);
        if (!av && !bv) notes.push('两边都未设置');
        return `<tr><td><strong>${esc(label)}</strong><br><span class="v39-code">${esc(k)}</span></td><td>${cell(av)}</td><td>${cell(bv)}</td><td>${notes.length ? esc(notes.join('；')) : '—'}</td></tr>`;
      }).join('');
      $('#hcSecBox', root).hidden = false;
      reportText = '# 响应头对比报告\n\n' + statsLines(rows) + '\n\n' + rows.map((r) => `- [${r.status === 'same' ? '相同' : r.status === 'changed' ? '变更' : r.status === 'onlyA' ? '仅 A' : '仅 B'}] ${r.name}: A=${r.av || '—'} | B=${r.bv || '—'}`).join('\n');
    }
    function statsLines(rows) {
      const d = rows.filter((r) => r.status !== 'same').length;
      return `共 ${rows.length} 个字段，差异 ${d} 个。`;
    }
    $('#hcRun', root).addEventListener('click', () => { run(); ctx.toast('对比完成'); });
    $('#hcSwap', root).addEventListener('click', () => { const t = aEl.value; aEl.value = bEl.value; bEl.value = t; run(); });
    $('#hcDiffOnly', root).addEventListener('change', run);
    $('#hcSample', root).addEventListener('click', () => { aEl.value = HDR_A; bEl.value = HDR_B; $('#hcDiffOnly', root).checked = true; run(); });
    $('#hcCopy', root).addEventListener('click', () => { if (!reportText) return ctx.toast('请先对比'); ctx.copy(reportText, '对比报告已复制'); });
    run();
  };
})();