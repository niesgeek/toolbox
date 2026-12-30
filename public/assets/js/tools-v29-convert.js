/* ==========================================================================
   cfi.ccwu.cc — v2.9 Convert Box additions
   properties · tablex · gzip · bbcode
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  /* ======================================================================
     1. .properties 与 JSON 互转
     ====================================================================== */
  function unescapeProp(s) {
    return String(s).replace(/\\(u[0-9a-fA-F]{4}|.)/g, (m, g) => {
      if (g[0] === 'u' && g.length === 5) return String.fromCharCode(parseInt(g.slice(1), 16));
      return { t: '\t', n: '\n', r: '\r', f: '\f', '\\': '\\', ':': ':', '=': '=', '#': '#', '!': '!' }[g] != null ? { t: '\t', n: '\n', r: '\r', f: '\f', '\\': '\\', ':': ':', '=': '=', '#': '#', '!': '!' }[g] : g;
    });
  }
  function parseProperties(text) {
    const rawLines = String(text).replace(/\r\n?/g, '\n').split('\n');
    const logical = [];
    let buf = '';
    for (const line of rawLines) {
      let cur = buf + line;
      // 统计行尾连续反斜杠数量：奇数表示续行
      let n = 0;
      for (let i = cur.length - 1; i >= 0 && cur[i] === '\\'; i--) n++;
      if (n % 2 === 1) { buf = cur.slice(0, -1); continue; }
      buf = '';
      logical.push(cur);
    }
    if (buf) logical.push(buf);
    const pairs = [];
    for (let line of logical) {
      line = line.replace(/^[ \t\f]+/, '');
      if (!line || line[0] === '#' || line[0] === '!') continue;
      let sep = -1;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '\\') { i++; continue; }
        if (c === '=' || c === ':') { sep = i; break; }
        if (c === ' ' || c === '\t' || c === '\f') { sep = i; break; }
      }
      let key, val;
      if (sep < 0) { key = line; val = ''; }
      else {
        key = line.slice(0, sep);
        let j = sep;
        if (line[j] === ' ' || line[j] === '\t' || line[j] === '\f') {
          while (j < line.length && (line[j] === ' ' || line[j] === '\t' || line[j] === '\f')) j++;
          if (line[j] === '=' || line[j] === ':') j++;
        } else if (line[j] === '=' || line[j] === ':') j++;
        while (j < line.length && (line[j] === ' ' || line[j] === '\t' || line[j] === '\f')) j++;
        val = line.slice(j);
      }
      pairs.push([unescapeProp(key), unescapeProp(val)]);
    }
    return pairs;
  }
  function setNested(obj, key, value) {
    const segs = key.split('.').map((s) => s.trim()).filter(Boolean);
    if (!segs.length) { obj[key] = value; return; }
    if (segs.some((x) => x === '__proto__' || x === 'constructor' || x === 'prototype')) { obj[key] = value; return; }
    let cur = obj;
    for (let i = 0; i < segs.length - 1; i++) {
      const s = segs[i];
      if (cur[s] == null || typeof cur[s] !== 'object' || Array.isArray(cur[s])) cur[s] = {};
      cur = cur[s];
    }
    cur[segs[segs.length - 1]] = value;
  }
  function escapePropKey(k) {
    return String(k).replace(/\\/g, '\\\\').replace(/ /g, '\\ ').replace(/([=:#!])/g, '\\$1').replace(/\t/g, '\\t').replace(/\n/g, '\\n').replace(/\r/g, '\\r');
  }
  function escapePropVal(v) {
    let s = v == null ? '' : String(v);
    s = s.replace(/\\/g, '\\\\').replace(/\t/g, '\\t').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\f/g, '\\f');
    if (/^[ \t]/.test(s)) s = '\\' + s.replace(/^(\s+)/, (m) => m.replace(/ /g, '\\ ').replace(/\t/g, '\\t'));
    return s;
  }
  function flattenToEntries(value, prefix, out) {
    if (value !== null && typeof value === 'object') {
      const keys = Object.keys(value);
      if (!keys.length && prefix) { out.push([prefix, '']); return; }
      for (const k of keys) {
        const nk = prefix ? prefix + '.' + k : k;
        flattenToEntries(value[k], nk, out);
      }
    } else {
      out.push([prefix || 'value', value === null ? 'null' : String(value)]);
    }
  }
  BT.properties = function (root, ctx) {
    const SAMPLE_P = `# cfi.ccwu.cc 应用配置\napp.name = cfi.ccwu.cc\napp.title = CFI 百宝箱\napp.desc = 打开箱，顺手解决小麻烦\nserver.port: 8080\nserver.host = 127.0.0.1\nfeature.search = true\nfeature.favorites = true\nui.accent = #D4FF33\nmessage = 欢迎使用 \\\n  cfi.ccwu.cc\nunicode = \\u4e2d\\u6587`;
    const SAMPLE_J = JSON.stringify({ app: { name: 'cfi.ccwu.cc', title: 'CFI 百宝箱' }, server: { port: 8080, host: '127.0.0.1' }, feature: { search: true, favorites: true }, ui: { accent: '#D4FF33' } }, null, 2);
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">解析 Java <code>.properties</code> 配置文件并转成 JSON，或把 JSON 展平成 <code>a.b.c=value</code>。支持注释、续行、<code>\\uXXXX</code> 转义与嵌套键。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="ppMode">转换方向</label><select class="select select-sm" id="ppMode"><option value="p2j" selected>Properties → JSON</option><option value="j2p">JSON → Properties</option></select></div>
          <label class="switch" for="ppNest"><input type="checkbox" id="ppNest" checked><span class="switch-track" aria-hidden="true"></span><span>点号键转嵌套对象</span></label>
          <label class="switch" for="ppSort"><input type="checkbox" id="ppSort"><span class="switch-track" aria-hidden="true"></span><span>按键名排序</span></label>
        </div>
        <div class="io-2col">
          <div class="field"><label class="field-label" for="ppIn">输入 <span id="ppMeta"></span></label><textarea class="textarea textarea-mono textarea-lg" id="ppIn" spellcheck="false">${esc(SAMPLE_P)}</textarea></div>
          <div class="field"><label class="field-label" for="ppOut">结果</label><textarea class="textarea textarea-mono textarea-lg" id="ppOut" readonly spellcheck="false"></textarea></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="ppCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="ppSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="ppClear">清空</button>
        </div>
        <div class="stat-tiles stat-tiles-wide" id="ppStats" hidden></div>
        <div class="alert alert-error" id="ppError" hidden></div>
      </div>`;
    const input = $('#ppIn', root), out = $('#ppOut', root), mode = $('#ppMode', root);
    const nest = $('#ppNest', root), sort = $('#ppSort', root), err = $('#ppError', root), stats = $('#ppStats', root), meta = $('#ppMeta', root);
    function run() {
      err.hidden = true; meta.textContent = '';
      const text = input.value;
      if (!text.trim()) { out.value = ''; stats.hidden = true; return; }
      try {
        if (mode.value === 'p2j') {
          const pairs = parseProperties(text);
          if (!pairs.length) throw new Error('没有找到有效的 key=value 配置项。');
          let obj = {};
          if (nest.checked) pairs.forEach(([k, v]) => setNested(obj, k, v));
          else pairs.forEach(([k, v]) => { obj[k] = v; });
          let keys = Object.keys(obj);
          if (sort.checked) keys = keys.sort((a, b) => a.localeCompare(b));
          const ordered = {};
          keys.forEach((k) => { ordered[k] = obj[k]; });
          out.value = JSON.stringify(ordered, null, 2);
          meta.textContent = `${pairs.length} 项配置`;
          stats.innerHTML = K.statTiles([[ '配置项', pairs.length ], [ '顶层键', keys.length ], [ '嵌套模式', nest.checked ? '是' : '否' ], [ '输出行数', out.value.split('\n').length ]], 0);
          stats.hidden = false;
        } else {
          let data;
          try { data = JSON.parse(text); } catch (e) { throw new Error('JSON 解析失败：' + e.message); }
          if (data === null || typeof data !== 'object' || Array.isArray(data)) throw new Error('JSON 顶层应为对象（键值映射）。');
          const entries = [];
          flattenToEntries(data, '', entries);
          if (sort.checked) entries.sort((a, b) => a[0].localeCompare(b[0]));
          out.value = entries.map(([k, v]) => escapePropKey(k) + '=' + escapePropVal(v)).join('\n');
          meta.textContent = `${entries.length} 项配置`;
          stats.innerHTML = K.statTiles([[ '配置项', entries.length ], [ '输出行数', entries.length ], [ '排序', sort.checked ? '是' : '否' ], [ '字符数', out.value.length ]], 0);
          stats.hidden = false;
        }
      } catch (e) {
        out.value = '';
        stats.hidden = true;
        err.textContent = '处理失败：' + (e && e.message ? e.message : String(e));
        err.hidden = false;
      }
    }
    const sched = K.debounce(run, 100);
    input.addEventListener('input', sched);
    mode.addEventListener('change', run);
    nest.addEventListener('change', run);
    sort.addEventListener('change', run);
    $('#ppCopy', root).addEventListener('click', () => { if (!out.value) return ctx.toast('还没有可复制的结果'); ctx.copy(out.value, '结果已复制'); });
    $('#ppSample', root).addEventListener('click', () => { input.value = mode.value === 'p2j' ? SAMPLE_P : SAMPLE_J; run(); });
    $('#ppClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    run();
  };

  /* ======================================================================
     2. 表格数据互转（CSV / TSV / Markdown / HTML / JSON）
     ====================================================================== */
  function parseDSV(text, delim) {
    const rows = [];
    let row = [], cell = '', inQ = false;
    const s = String(text);
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (inQ) {
        if (ch === '"') {
          if (s[i + 1] === '"') { cell += '"'; i++; }
          else inQ = false;
        } else cell += ch;
      } else if (ch === '"' && cell === '') inQ = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (ch === '\r') { /* skip */ }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => !(r.length === 1 && r[0] === ''));
  }
  function parseMDTable(text) {
    const rows = [];
    for (const raw of String(text).replace(/\r\n?/g, '\n').split('\n')) {
      const line = raw.trim();
      if (!line || line.indexOf('|') < 0) continue;
      let inner = line;
      if (inner.startsWith('|')) inner = inner.slice(1);
      if (inner.endsWith('|')) inner = inner.slice(0, -1);
      const cells = [];
      let cur = '', esc = false;
      for (let i = 0; i < inner.length; i++) {
        const ch = inner[i];
        if (esc) { cur += ch; esc = false; continue; }
        if (ch === '\\') { esc = true; continue; }
        if (ch === '|') { cells.push(cur.trim()); cur = ''; continue; }
        cur += ch;
      }
      cells.push(cur.trim());
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
      if (cells.every((c) => c === '')) continue;
      rows.push(cells);
    }
    return rows;
  }
  function parseHTMLTable(text) {
    const doc = new DOMParser().parseFromString(String(text), 'text/html');
    const table = doc.querySelector('table');
    if (!table) throw new Error('没有在输入中找到 <table> 元素。');
    const rows = [];
    for (const tr of Array.from(table.querySelectorAll('tr'))) {
      const cells = [];
      for (const cell of Array.from(tr.children)) {
        if (!/^(TD|TH)$/.test(cell.tagName)) continue;
        const v = (cell.textContent || '').replace(/\s+/g, ' ').trim();
        const span = Math.max(1, Math.min(50, parseInt(cell.getAttribute('colspan') || '1', 10) || 1));
        cells.push(v);
        for (let i = 1; i < span; i++) cells.push('');
      }
      if (cells.length) rows.push(cells);
    }
    return rows;
  }
  function inferCell(s) {
    if (typeof s !== 'string') return s;
    const t = s.trim();
    if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(t) && t.length <= 15 && Number.isFinite(Number(t))) return Number(t);
    if (/^(true|false)$/i.test(t)) return t.toLowerCase() === 'true';
    return s;
  }
  function rowsToJSON(rows, header, infer) {
    if (!rows.length) return [];
    if (!header) return rows.map((r) => r.map((c) => infer ? inferCell(c) : c));
    const heads = rows[0].map((h, i) => String(h).trim() || `列${i + 1}`);
    // 去重表头
    const seen = {};
    const uniq = heads.map((h) => {
      if (!seen[h]) { seen[h] = 1; return h; }
      seen[h]++; return h + '_' + seen[h];
    });
    return rows.slice(1).map((r) => {
      const o = {};
      uniq.forEach((h, i) => { const v = r[i] == null ? '' : r[i]; o[h] = infer ? inferCell(v) : v; });
      return o;
    });
  }
  function jsonToTable(data) {
    if (!Array.isArray(data)) {
      if (data && typeof data === 'object') data = [data];
      else throw new Error('JSON 需要是对象数组，例如 [{"name":"Box"}]。');
    }
    if (!data.length) return { heads: [], rows: [] };
    if (data.every((x) => Array.isArray(x))) return { heads: [], rows: data.map((r) => r.map((c) => fmtJsonCell(c))) };
    if (!data.every((x) => x && typeof x === 'object')) return { heads: ['value'], rows: data.map((v) => [fmtJsonCell(v)]) };
    const heads = [];
    data.forEach((o) => Object.keys(o).forEach((k) => { if (heads.indexOf(k) < 0) heads.push(k); }));
    return { heads, rows: data.map((o) => heads.map((h) => fmtJsonCell(o[h]))) };
  }
  function fmtJsonCell(v) {
    if (v == null) return '';
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  }
  function csvQuote(cell, delim) {
    const s = cell == null ? '' : String(cell);
    return (s.indexOf(delim) >= 0 || /["\n\r]/.test(s)) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toDSV(table, delim, header) {
    const lines = [];
    const all = header && table.heads.length ? [table.heads].concat(table.rows) : table.rows;
    all.forEach((r) => lines.push(r.map((c) => csvQuote(c, delim)).join(delim)));
    return lines.join('\n');
  }
  function mdEscape(c) { return String(c == null ? '' : c).replace(/\|/g, '\\|').replace(/\n/g, ' '); }
  function toMarkdown(table, header) {
    if (!table.rows.length && !table.heads.length) return '';
    const cols = Math.max(table.heads.length, ...table.rows.map((r) => r.length));
    const makeRow = (r) => '| ' + Array.from({ length: cols }, (_, i) => mdEscape(r && r[i] != null ? r[i] : '')).join(' | ') + ' |';
    const heads = table.heads.length ? table.heads : Array.from({ length: cols }, (_, i) => `列 ${i + 1}`);
    const lines = [makeRow(heads), '| ' + Array.from({ length: cols }, () => '---').join(' | ') + ' |'];
    table.rows.forEach((r) => lines.push(makeRow(r)));
    return lines.join('\n');
  }
  function toHTMLTable(table) {
    const cols = Math.max(table.heads.length, ...table.rows.map((r) => r.length), 0);
    const td = (r) => Array.from({ length: cols }, (_, i) => `<td>${esc(r && r[i] != null ? r[i] : '')}</td>`).join('');
    let html = '<table>\n';
    if (table.heads.length) html += '  <thead><tr>' + Array.from({ length: cols }, (_, i) => `<th>${esc(table.heads[i] != null ? table.heads[i] : '')}</th>`).join('') + '</tr></thead>\n';
    html += '  <tbody>\n' + table.rows.map((r) => '    <tr>' + td(r) + '</tr>').join('\n') + '\n  </tbody>\n</table>';
    return html;
  }
  BT.tablex = function (root, ctx) {
    const SAMPLE_CSV = 'name,city,tools,active\n"BOX, WZ",厦门,288,true\nNet Box,北京,18,true\nDev Box,上海,31,false';
    const SAMPLE_MD = '| name | city | tools |\n| --- | --- | --- |\n| cfi.ccwu.cc | 厦门 | 288 |\n| Net Box | 北京 | 18 |';
    const SAMPLE_HTML = '<table>\n  <thead><tr><th>姓名</th><th>城市</th><th>工具数</th></tr></thead>\n  <tbody><tr><td>cfi.ccwu.cc</td><td>厦门</td><td>288</td></tr><tr><td>Net Box</td><td>北京</td><td>18</td></tr></tbody>\n</table>';
    const SAMPLE_JSON = JSON.stringify([{ name: 'cfi.ccwu.cc', city: '厦门', tools: 288 }, { name: 'Net Box', city: '北京', tools: 18 }], null, 2);
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">在 CSV、TSV、Markdown 表格、HTML <code>&lt;table&gt;</code> 与 JSON 之间互转。CSV 支持引号、逗号与换行转义，全部在浏览器本地完成。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="txFrom">输入格式</label><select class="select select-sm" id="txFrom"><option value="csv" selected>CSV</option><option value="tsv">TSV</option><option value="json">JSON</option><option value="md">Markdown 表格</option><option value="html">HTML 表格</option></select></div>
          <div class="field opt-field"><label class="field-label" for="txTo">输出格式</label><select class="select select-sm" id="txTo"><option value="json" selected>JSON</option><option value="csv">CSV</option><option value="tsv">TSV</option><option value="md">Markdown 表格</option><option value="html">HTML 表格</option></select></div>
          <label class="switch" for="txHeader"><input type="checkbox" id="txHeader" checked><span class="switch-track" aria-hidden="true"></span><span>首行作为表头</span></label>
          <label class="switch" for="txInfer"><input type="checkbox" id="txInfer" checked><span class="switch-track" aria-hidden="true"></span><span>推断数字 / 布尔</span></label>
        </div>
        <div class="io-2col">
          <div class="field"><label class="field-label" for="txIn">输入 <span id="txMeta"></span></label><textarea class="textarea textarea-mono textarea-lg" id="txIn" spellcheck="false">${esc(SAMPLE_CSV)}</textarea></div>
          <div class="field"><label class="field-label" for="txOut">输出</label><textarea class="textarea textarea-mono textarea-lg" id="txOut" readonly spellcheck="false"></textarea></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="txCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="txDownload">下载结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="txSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="txClear">清空</button>
        </div>
        <div class="stat-tiles stat-tiles-wide" id="txStats" hidden></div>
        <div class="alert alert-error" id="txError" hidden></div>
      </div>`;
    const input = $('#txIn', root), out = $('#txOut', root), from = $('#txFrom', root), to = $('#txTo', root);
    const header = $('#txHeader', root), infer = $('#txInfer', root), err = $('#txError', root), stats = $('#txStats', root), meta = $('#txMeta', root);
    function samples() { return { csv: SAMPLE_CSV, tsv: SAMPLE_CSV.replace(/,/g, '\t').replace(/"/g, ''), json: SAMPLE_JSON, md: SAMPLE_MD, html: SAMPLE_HTML }; }
    function run() {
      err.hidden = true; meta.textContent = '';
      const text = input.value;
      if (!text.trim()) { out.value = ''; stats.hidden = true; return; }
      try {
        const f = from.value, t = to.value;
        if (f === t) { out.value = text; meta.textContent = '格式相同，原样输出'; stats.hidden = true; return; }
        let table, json = null, rows = null;
        if (f === 'json') {
          let data;
          try { data = JSON.parse(text); } catch (e) { throw new Error('JSON 解析失败：' + e.message); }
          table = jsonToTable(data);
          rows = (header.checked && table.heads.length ? [table.heads] : []).concat(table.rows);
        } else {
          if (f === 'csv') rows = parseDSV(text, ',');
          else if (f === 'tsv') rows = parseDSV(text, '\t');
          else if (f === 'md') rows = parseMDTable(text);
          else rows = parseHTMLTable(text);
          if (!rows.length) throw new Error('没有解析到表格数据。');
          if (t === 'json') {
            json = rowsToJSON(rows, header.checked, infer.checked);
            out.value = JSON.stringify(json, null, 2);
            meta.textContent = `${rows.length} 行 × ${Math.max(...rows.map((r) => r.length))} 列`;
            stats.innerHTML = K.statTiles([['数据行', header.checked ? rows.length - 1 : rows.length], ['列数', Math.max(...rows.map((r) => r.length))], ['JSON 记录', json.length], ['输出字符', out.value.length]], 0);
            stats.hidden = false;
            return;
          }
          const heads = header.checked ? rows[0] : [];
          const body = header.checked ? rows.slice(1) : rows;
          table = { heads, rows: body };
        }
        let output = '';
        if (t === 'json') {
          output = JSON.stringify(json != null ? json : rowsToJSON(rows, header.checked, infer.checked), null, 2);
        } else if (t === 'csv') output = toDSV(table, ',', header.checked || f === 'json');
        else if (t === 'tsv') output = toDSV(table, '\t', header.checked || f === 'json');
        else if (t === 'md') output = toMarkdown(table, header.checked || f === 'json');
        else output = toHTMLTable(table);
        out.value = output;
        const cols = Math.max(table.heads.length, ...table.rows.map((r) => r.length), 0);
        meta.textContent = `${table.rows.length + (table.heads.length ? 1 : 0)} 行 × ${cols} 列`;
        stats.innerHTML = K.statTiles([['数据行', table.rows.length], ['列数', cols], ['输出格式', t.toUpperCase()], ['输出字符', output.length]], 0);
        stats.hidden = false;
      } catch (e) {
        out.value = ''; stats.hidden = true;
        err.textContent = '转换失败：' + (e && e.message ? e.message : String(e));
        err.hidden = false;
      }
    }
    const sched = K.debounce(run, 110);
    input.addEventListener('input', sched);
    [from, to, header, infer].forEach((el) => el.addEventListener('change', run));
    $('#txCopy', root).addEventListener('click', () => { if (!out.value) return ctx.toast('还没有可复制的结果'); ctx.copy(out.value, '结果已复制'); });
    $('#txDownload', root).addEventListener('click', () => {
      if (!out.value) return ctx.toast('还没有可下载的结果');
      const ext = { json: 'json', csv: 'csv', tsv: 'tsv', md: 'md', html: 'html' }[to.value] || 'txt';
      ctx.download('table.' + ext, out.value, (to.value === 'json' ? 'application/json' : to.value === 'html' ? 'text/html' : 'text/plain') + ';charset=utf-8');
    });
    $('#txSample', root).addEventListener('click', () => { input.value = samples()[from.value]; run(); });
    $('#txClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    run();
  };

  /* ======================================================================
     3. Gzip 压缩 / 解压
     ====================================================================== */
  async function streamThrough(bytes, kind) {
    if (typeof CompressionStream === 'undefined' || typeof DecompressionStream === 'undefined') {
      throw new Error('当前浏览器不支持 CompressionStream / DecompressionStream，请更换新版 Chrome、Edge 或 Safari。');
    }
    const stream = new Blob([bytes]).stream().pipeThrough(kind === 'gzip' ? new CompressionStream('gzip') : new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  function isGzip(bytes) { return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b; }
  BT.gzip = function (root, ctx) {
    const SAMPLE = 'cfi.ccwu.cc — 打开百宝箱，顺手解决小麻烦。\nGzip 压缩与解压在浏览器本地完成，不上传文件。';
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">使用浏览器原生 <code>CompressionStream('gzip')</code> 进行压缩与解压，全部在本地完成。文本模式用 Base64 展示二进制结果；文件模式直接下载 <code>.gz</code> 或还原文件。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="gzOp">文本操作</label><select class="select select-sm" id="gzOp"><option value="compress" selected>压缩（文本 → gzip Base64）</option><option value="decompress">解压（gzip Base64 → 文本）</option></select></div>
        </div>
        <div class="io-2col">
          <div class="field"><label class="field-label" for="gzText">文本输入 <span id="gzInMeta"></span></label><textarea class="textarea textarea-mono textarea-lg" id="gzText" spellcheck="false">${esc(SAMPLE)}</textarea></div>
          <div class="field"><label class="field-label" for="gzOut">结果 <span id="gzOutMeta"></span></label><textarea class="textarea textarea-mono textarea-lg" id="gzOut" readonly spellcheck="false"></textarea></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="gzRun">执行压缩</button>
          <button class="btn btn-ghost btn-sm" type="button" id="gzCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="gzDownload" disabled>下载 .gz / .txt</button>
          <button class="btn btn-ghost btn-sm" type="button" id="gzSwap">结果作为输入</button>
          <button class="btn btn-ghost btn-sm" type="button" id="gzClear">清空</button>
        </div>
        <div class="stat-tiles stat-tiles-wide" id="gzStats" hidden></div>
        <div class="alert alert-error" id="gzError" hidden></div>
        <div class="divider" role="separator"></div>
        <h3 class="section-subtitle">文件压缩 / 解压</h3>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="gzFileOp">文件操作</label><select class="select select-sm" id="gzFileOp"><option value="compress" selected>压缩为 .gz</option><option value="decompress">解压 .gz 文件</option></select></div>
        </div>
        <div class="drop-zone" id="gzZone" tabindex="0" role="button" aria-label="选择或拖入要压缩或解压的文件">
          <input type="file" id="gzFile" hidden>
          <div class="drop-icon" aria-hidden="true">▤</div>
          <strong>选择或拖入任意文件</strong>
          <span>压缩模式输出 <code>文件名.gz</code>；解压模式读取 gzip 文件并还原下载</span>
          <button class="btn btn-primary btn-sm" type="button" id="gzPick">选择文件</button>
        </div>
        <div class="stat-tiles stat-tiles-wide" id="gzFileStats" hidden></div>
        <div class="v27-row" id="gzFileRow" hidden>
          <span class="v27-note" id="gzFileInfo"></span>
          <button class="btn btn-primary btn-sm" type="button" id="gzFileDownload">下载结果</button>
        </div>
      </div>`;
    const op = $('#gzOp', root), textEl = $('#gzText', root), out = $('#gzOut', root);
    const err = $('#gzError', root), stats = $('#gzStats', root), runBtn = $('#gzRun', root), dlText = $('#gzDownload', root), swap = $('#gzSwap', root);
    const inMeta = $('#gzInMeta', root), outMeta = $('#gzOutMeta', root);
    let lastText = null; // {name, mime, bytes}
    let lastFile = null; // {name, bytes}
    function clearErr() { err.hidden = true; }
    function showErr(e) { err.textContent = '处理失败：' + (e && e.message ? e.message : String(e)); err.hidden = false; }
    async function runText() {
      clearErr(); lastText = null; dlText.disabled = true;
      try {
        if (!textEl.value) { out.value = ''; stats.hidden = true; return; }
        if (op.value === 'compress') {
          const raw = K.bytes(textEl.value);
          const gz = await streamThrough(raw, 'gzip');
          out.value = K.b64(gz);
          lastText = { name: 'box-text.txt.gz', mime: 'application/gzip', bytes: gz };
          inMeta.textContent = `${raw.length} 字节`;
          outMeta.textContent = `Base64 · ${gz.length} 字节 gzip`;
          stats.innerHTML = K.statTiles([['原始大小', K.fmtBytes(raw.length)], ['压缩后', K.fmtBytes(gz.length)], ['压缩率', raw.length ? ((1 - gz.length / raw.length) * 100).toFixed(1) + '%' : '—'], ['输出字符', out.value.length]], 1);
        } else {
          const b64raw = textEl.value.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
          if (!/^[A-Za-z0-9+/]+=*$/.test(b64raw)) throw new Error('请输入有效的 gzip Base64 字符串。');
          const pad = b64raw.length % 4 ? '='.repeat(4 - (b64raw.length % 4)) : '';
          const gz = K.unb64(b64raw + pad);
          if (!isGzip(gz)) throw new Error('解码后的数据不是 gzip 格式（缺少 1F 8B 文件头）。');
          const raw = await streamThrough(gz, 'gunzip');
          const txt = new TextDecoder('utf-8', { fatal: false }).decode(raw);
          out.value = txt;
          lastText = { name: 'box-text.txt', mime: 'text/plain;charset=utf-8', bytes: raw };
          inMeta.textContent = `Base64 · ${gz.length} 字节`;
          outMeta.textContent = `解压后 ${raw.length} 字节`;
          stats.innerHTML = K.statTiles([['gzip 大小', K.fmtBytes(gz.length)], ['解压后', K.fmtBytes(raw.length)], ['字符数', Array.from(txt).length], ['UTF-8', txt.includes('\uFFFD') ? '含替换字符' : '正常']], 1);
        }
        dlText.disabled = false;
        stats.hidden = false;
      } catch (e) { out.value = ''; stats.hidden = true; showErr(e); }
    }
    function syncOpLabel() { runBtn.textContent = op.value === 'compress' ? '执行压缩' : '执行解压'; }
    runBtn.addEventListener('click', runText);
    op.addEventListener('change', syncOpLabel);
    $('#gzCopy', root).addEventListener('click', () => { if (!out.value) return ctx.toast('还没有可复制的结果'); ctx.copy(out.value, '结果已复制'); });
    dlText.addEventListener('click', () => {
      if (!lastText) return ctx.toast('请先执行一次压缩或解压');
      K.downloadBlob(lastText.name, new Blob([lastText.bytes], { type: lastText.mime }));
    });
    swap.addEventListener('click', () => {
      if (!out.value) return ctx.toast('还没有可转入的结果');
      op.value = op.value === 'compress' ? 'decompress' : 'compress';
      textEl.value = out.value;
      syncOpLabel(); runText();
    });
    $('#gzClear', root).addEventListener('click', () => { textEl.value = ''; out.value = ''; stats.hidden = true; clearErr(); dlText.disabled = true; textEl.focus(); });

    // 文件模式
    const fileInput = $('#gzFile', root), zone = $('#gzZone', root), fileOp = $('#gzFileOp', root);
    const fileStats = $('#gzFileStats', root), fileRow = $('#gzFileRow', root), fileInfo = $('#gzFileInfo', root), fileDl = $('#gzFileDownload', root);
    async function handleFile(file) {
      if (!file) return;
      clearErr();
      if (file.size > 80 * 1024 * 1024) { showErr(new Error('文件超过 80 MB，浏览器内存可能不足，建议先拆分。')); return; }
      try {
        const raw = new Uint8Array(await K.readAsArrayBuffer(file));
        let res, name, note;
        if (fileOp.value === 'compress') {
          res = await streamThrough(raw, 'gzip');
          name = file.name + '.gz';
          note = '已压缩为 gzip';
        } else {
          if (!isGzip(raw)) throw new Error('选择的文件不是 gzip 格式（缺少 1F 8B 文件头）。');
          res = await streamThrough(raw, 'gunzip');
          name = /\.gz$/i.test(file.name) ? file.name.replace(/\.gz$/i, '') : file.name + '.out';
          note = '已解压 gzip';
        }
        lastFile = { name, bytes: res };
        fileStats.innerHTML = K.statTiles([['原文件', file.name, K.fmtBytes(raw.length)], ['结果文件', name, K.fmtBytes(res.length)], ['变化', raw.length ? ((res.length / raw.length - 1) * 100).toFixed(1) + '%' : '—'], ['状态', note]], 3);
        fileStats.hidden = false;
        fileInfo.textContent = `${file.name} → ${name}（${K.fmtBytes(res.length)}）`;
        fileRow.hidden = false;
        fileDl.disabled = false;
        ctx.toast(note + '，点击“下载结果”保存');
      } catch (e) { fileStats.hidden = true; fileRow.hidden = true; showErr(e); }
    }
    fileDl.addEventListener('click', () => { if (lastFile) K.downloadBlob(lastFile.name, new Blob([lastFile.bytes], { type: 'application/octet-stream' })); });
    $('#gzPick', root).addEventListener('click', (e) => { e.stopPropagation(); fileInput.click(); });
    zone.addEventListener('click', () => fileInput.click());
    zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
    fileInput.addEventListener('change', () => { if (fileInput.files[0]) handleFile(fileInput.files[0]); });
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('is-drag'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('is-drag'));
    zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('is-drag'); if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]); });

    syncOpLabel(); runText();
  };

  /* ======================================================================
     4. BBCode ↔ HTML ↔ Markdown
     ====================================================================== */
  function escAttr(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#39;'); }
  function safeUrl(u) { const s = String(u || '').trim(); return /^(https?:|mailto:|\/|#)/i.test(s) ? s : ''; }
  function bbcodeToHtml(text) {
    let s = esc(String(text).replace(/\r\n?/g, '\n'));
    // code 区块先保护
    const codes = [];
    s = s.replace(/\[code(?:=([^\]]+))?\]([\s\S]*?)\[\/code\]/gi, (m, lang, code) => { codes.push(code); return `\u0000CODE${codes.length - 1}\u0000`; });
    s = s.replace(/\[code\]([\s\S]*?)\[\/code\]/gi, (m, code) => { codes.push(code); return `\u0000CODE${codes.length - 1}\u0000`; });
    // 列表
    s = s.replace(/\[list(?:=([^\]]+))?\]([\s\S]*?)\[\/list\]/gi, (m, type, inner) => {
      const tag = /^1$|^a$/i.test(type || '') ? 'ol' : 'ul';
      if (/^a$/i.test(type || '')) return `<${tag} type="a">` + inner.replace(/\[\*\]/gi, '<li>').replace(/(<\/li>)(?=<li>|$)/g, '$1') + `</${tag}>`;
      const items = inner.split(/\[\*\]/i).map((x) => x.trim()).filter(Boolean).map((x) => `<li>${x}</li>`).join('');
      return `<${tag}>${items || inner}</${tag}>`;
    });
    s = s.replace(/\[b\]([\s\S]*?)\[\/b\]/gi, '<strong>$1</strong>');
    s = s.replace(/\[i\]([\s\S]*?)\[\/i\]/gi, '<em>$1</em>');
    s = s.replace(/\[u\]([\s\S]*?)\[\/u\]/gi, '<u>$1</u>');
    s = s.replace(/\[s\]([\s\S]*?)\[\/s\]/gi, '<s>$1</s>');
    s = s.replace(/\[quote(?:=([^\]]+))?\]([\s\S]*?)\[\/quote\]/gi, (m, who, body) => `<blockquote>${who ? `<strong>${who} 写道：</strong>` : ''}${body}</blockquote>`);
    s = s.replace(/\[center\]([\s\S]*?)\[\/center\]/gi, '<div style="text-align:center">$1</div>');
    s = s.replace(/\[url=([^\]]+)\]([\s\S]*?)\[\/url\]/gi, (m, url, label) => { const u = safeUrl(url.replace(/&amp;/g, '&')); return u ? `<a href="${escAttr(u)}" target="_blank" rel="noopener">${label}</a>` : label; });
    s = s.replace(/\[url\]([\s\S]*?)\[\/url\]/gi, (m, url) => { const u = safeUrl(url.replace(/&amp;/g, '&')); return u ? `<a href="${escAttr(u)}" target="_blank" rel="noopener">${url}</a>` : url; });
    s = s.replace(/\[img\]([\s\S]*?)\[\/img\]/gi, (m, url) => { const u = safeUrl(url.replace(/&amp;/g, '&')); return u ? `<img src="${escAttr(u)}" alt="图片" loading="lazy">` : '[图片]'; });
    s = s.replace(/\[color=([#A-Za-z0-9(),.% -]+)\]([\s\S]*?)\[\/color\]/gi, (m, c, body) => `<span style="color:${escAttr(c)}">${body}</span>`);
    s = s.replace(/\[size=(\d{1,2})\]([\s\S]*?)\[\/size\]/gi, (m, n, body) => `<span style="font-size:${Math.max(8, Math.min(48, parseInt(n, 10)))}px">${body}</span>`);
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (m, i) => `<pre><code>${codes[+i]}</code></pre>`);
    // 简单换行处理：非块级标签外的换行转 <br>
    s = s.replace(/\n/g, '<br>');
    s = s.replace(/(<\/(?:blockquote|pre|ul|ol|li)>|<\/div>)<br>/gi, '$1');
    return s;
  }
  function domToText(node, mode) {
    if (!node) return '';
    if (node.nodeType === 3) return node.nodeValue || '';
    if (node.nodeType !== 1) return '';
    const tag = node.tagName.toLowerCase();
    const kids = (m) => Array.from(node.childNodes).map((c) => domToText(c, m)).join('');
    if (mode === 'bb') {
      if (tag === 'br') return '\n';
      if (tag === 'strong' || tag === 'b') return '[b]' + kids(mode) + '[/b]';
      if (tag === 'em' || tag === 'i') return '[i]' + kids(mode) + '[/i]';
      if (tag === 'u') return '[u]' + kids(mode) + '[/u]';
      if (tag === 's' || tag === 'del' || tag === 'strike') return '[s]' + kids(mode) + '[/s]';
      if (tag === 'a') { const href = node.getAttribute('href') || ''; return href ? `[url=${href}]${kids(mode)}[/url]` : kids(mode); }
      if (tag === 'img') { const src = node.getAttribute('src') || ''; return src ? `[img]${src}[/img]` : ''; }
      if (tag === 'pre') return '[code]' + (node.textContent || '') + '[/code]\n';
      if (tag === 'code' && tag !== 'pre') return '[code]' + (node.textContent || '') + '[/code]';
      if (tag === 'blockquote') return '[quote]' + kids(mode).trim() + '[/quote]\n';
      if (tag === 'ul' || tag === 'ol') return '[list]' + Array.from(node.children).map((li) => '[*]' + domToText(li, mode).trim()).join('') + '[/list]\n';
      if (tag === 'p' || tag === 'div' || tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') return kids(mode) + '\n';
      return kids(mode);
    }
    if (tag === 'br') return '  \n';
    if (tag === 'strong' || tag === 'b') return '**' + kids(mode) + '**';
    if (tag === 'em' || tag === 'i') return '*' + kids(mode) + '*';
    if (tag === 'u') return '<u>' + kids(mode) + '</u>';
    if (tag === 's' || tag === 'del' || tag === 'strike') return '~~' + kids(mode) + '~~';
    if (tag === 'a') { const href = node.getAttribute('href') || ''; return href ? `[${kids(mode)}](${href})` : kids(mode); }
    if (tag === 'img') { const src = node.getAttribute('src') || ''; return src ? `![图片](${src})` : ''; }
    if (tag === 'pre') return '\n```\n' + (node.textContent || '') + '\n```\n';
    if (tag === 'code') return '`' + (node.textContent || '') + '`';
    if (tag === 'blockquote') return kids(mode).split('\n').map((l) => '> ' + l).join('\n') + '\n';
    if (tag === 'ul') return Array.from(node.children).map((li) => '- ' + domToText(li, mode).trim()).join('\n') + '\n';
    if (tag === 'ol') return Array.from(node.children).map((li, i) => `${i + 1}. ` + domToText(li, mode).trim()).join('\n') + '\n';
    if (/^h[1-6]$/.test(tag)) return '\n' + '#'.repeat(+tag[1]) + ' ' + kids(mode).trim() + '\n';
    if (tag === 'p' || tag === 'div') return kids(mode) + '\n';
    return kids(mode);
  }
  function htmlToMarkup(html, mode) {
    const doc = new DOMParser().parseFromString(String(html), 'text/html');
    return Array.from(doc.body.childNodes).map((n) => domToText(n, mode)).join('').replace(/\n{3,}/g, '\n\n').trim();
  }
  function markdownToHTML(md) {
    // 仅用于 bbcode 转换里的 Markdown 基础语法，足够覆盖常见片段
    let s = esc(String(md).replace(/\r\n?/g, '\n'));
    s = s.replace(/```([\s\S]*?)```/g, (m, c) => `<pre><code>${c.trim()}</code></pre>`);
    s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, u) => `<img src="${escAttr(u)}" alt="${escAttr(alt)}" loading="lazy">`);
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => `<a href="${escAttr(u)}" target="_blank" rel="noopener">${t}</a>`);
    s = s.replace(/^###\s+(.+)$/gm, '<h3>$1</h3>').replace(/^##\s+(.+)$/gm, '<h2>$1</h2>').replace(/^#\s+(.+)$/gm, '<h1>$1</h1>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\n]+)\*/g, '<em>$1</em>').replace(/~~([^~]+)~~/g, '<s>$1</s>');
    s = s.replace(/^>\s?(.+)$/gm, '<blockquote>$1</blockquote>');
    s = s.replace(/^(?:-|\*)\s+(.+)$/gm, '<li>$1</li>').replace(/(?:<li>[\s\S]*?<\/li>\n?)+/g, (m) => '<ul>' + m.trim() + '</ul>');
    s = s.replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>');
    return s.startsWith('<') && /^<(h\d|ul|pre|blockquote)/.test(s) ? s : '<p>' + s + '</p>';
  }
  BT.bbcode = function (root, ctx) {
    const SAMPLE = '[b]cfi.ccwu.cc[/b] 百宝箱\n\n这是一段 [i]BBCode[/i] 示例，支持 [u]下划线[/u]、[s]删除线[/s] 与 [url=https://cfi.ccwu.cc]独立工具页[/url]。\n\n[quote]打开百宝箱，顺手解决小麻烦。[/quote]\n\n[list]\n[*]Net Box：IP、DNS、CIDR\n[*]Dev Box：JSON、JWT、正则\n[*]Daily Box：农历、时区、闹钟\n[/list]\n\n[code]curl -I https://cfi.ccwu.cc[/code]\n\n[color=#111111]灰度文字[/color] / [img]https://cfi.ccwu.cc/og.png[/img]';
    const SAMPLE_HTML = '<h2>cfi.ccwu.cc</h2><p><strong>打开百宝箱</strong>，顺手解决<em>小麻烦</em>。</p><ul><li>IP 查询</li><li>JSON 格式化</li><li>二维码生成</li></ul><blockquote>本地优先，免登录。</blockquote><p><a href="https://cfi.ccwu.cc">访问 cfi.ccwu.cc</a></p>';
    const SAMPLE_MD = '## cfi.ccwu.cc\n\n**打开百宝箱**，顺手解决*小麻烦*。\n\n- IP 查询\n- JSON 格式化\n- 二维码生成\n\n> 本地优先，免登录。\n\n[访问 cfi.ccwu.cc](https://cfi.ccwu.cc)';
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">在论坛 BBCode、HTML 与 Markdown 之间互转。支持粗体、斜体、下划线、删除线、链接、图片、引用、列表与代码块；安全过滤 <code>javascript:</code> 链接。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="bbMode">转换方向</label><select class="select select-sm" id="bbMode">
            <option value="bb2html" selected>BBCode → HTML</option>
            <option value="html2bb">HTML → BBCode</option>
            <option value="bb2md">BBCode → Markdown</option>
            <option value="md2bb">Markdown → BBCode</option>
          </select></div>
        </div>
        <div class="io-2col">
          <div class="field"><label class="field-label" for="bbIn">输入 <span id="bbMeta"></span></label><textarea class="textarea textarea-mono textarea-lg" id="bbIn" spellcheck="false">${esc(SAMPLE)}</textarea></div>
          <div class="field"><label class="field-label" for="bbOut">输出</label><textarea class="textarea textarea-mono textarea-lg" id="bbOut" readonly spellcheck="false"></textarea></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="bbCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="bbSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="bbClear">清空</button>
        </div>
        <div class="stat-tiles stat-tiles-wide" id="bbStats" hidden></div>
        <div class="alert alert-error" id="bbError" hidden></div>
        <div class="field" id="bbPreviewWrap" hidden><label class="field-label">HTML 预览 <span>沙箱渲染，不执行脚本</span></label><div class="md-preview" id="bbPreview"></div></div>
      </div>`;
    const input = $('#bbIn', root), out = $('#bbOut', root), mode = $('#bbMode', root);
    const err = $('#bbError', root), stats = $('#bbStats', root), meta = $('#bbMeta', root), preview = $('#bbPreview', root), previewWrap = $('#bbPreviewWrap', root);
    function sampleFor(m) {
      if (m === 'html2bb') return SAMPLE_HTML;
      if (m === 'md2bb') return SAMPLE_MD;
      return SAMPLE;
    }
    function run() {
      err.hidden = true; previewWrap.hidden = true;
      const text = input.value;
      if (!text.trim()) { out.value = ''; stats.hidden = true; meta.textContent = ''; return; }
      try {
        let res = '';
        if (mode.value === 'bb2html') { res = bbcodeToHtml(text); preview.innerHTML = res; previewWrap.hidden = false; }
        else if (mode.value === 'html2bb') res = htmlToMarkup(text, 'bb');
        else if (mode.value === 'bb2md') res = htmlToMarkup(bbcodeToHtml(text), 'md');
        else res = htmlToMarkup(markdownToHTML(text), 'bb');
        out.value = res;
        meta.textContent = { bb2html: 'BBCode 输入', html2bb: 'HTML 输入', bb2md: 'BBCode 输入', md2bb: 'Markdown 输入' }[mode.value];
        stats.innerHTML = K.statTiles([['输入字符', text.length], ['输出字符', res.length], ['输入行数', text.split('\n').length], ['输出行数', res.split('\n').length]], 1);
        stats.hidden = false;
      } catch (e) {
        out.value = ''; stats.hidden = true;
        err.textContent = '转换失败：' + (e && e.message ? e.message : String(e)); err.hidden = false;
      }
    }
    const sched = K.debounce(run, 100);
    input.addEventListener('input', sched);
    mode.addEventListener('change', () => { input.value = sampleFor(mode.value); run(); });
    $('#bbCopy', root).addEventListener('click', () => { if (!out.value) return ctx.toast('还没有可复制的结果'); ctx.copy(out.value, '结果已复制'); });
    $('#bbSample', root).addEventListener('click', () => { input.value = sampleFor(mode.value); run(); });
    $('#bbClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    run();
  };
})();