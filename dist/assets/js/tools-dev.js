/* Dev Box tools: json / base64 / qr / hash / regex / jwt / cron / yamljson / html2md.
   Own implementation, everything runs locally in the browser. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};
  const R = window.BOX_TOOLS;

  /* ---------- shared helpers ---------- */
  const enc = new TextEncoder();
  const byteLen = (s) => enc.encode(String(s)).length;

  function bytesToB64(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin);
  }
  function b64ToBytes(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  // Decode base64/base64url text to a UTF-8 string, with Chinese errors.
  function b64ToUtf8(text, what) {
    let s = String(text).replace(/\s+/g, '');
    if (!s) throw new Error((what || '输入') + '为空');
    if (/[^A-Za-z0-9+/=_-]/.test(s)) throw new Error((what || '输入') + '含有非法字符，不是有效的 Base64');
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    const pad = s.length % 4;
    if (pad === 1) throw new Error((what || '输入') + '长度不对，不是有效的 Base64');
    if (pad) s += '='.repeat(4 - pad);
    let bytes;
    try { bytes = b64ToBytes(s); } catch (e) { throw new Error((what || '输入') + '不是有效的 Base64'); }
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch (e) { throw new Error('解码结果不是有效的 UTF-8 文本（可能是二进制数据）'); }
  }

  function mono(el) { el.style.fontFamily = 'var(--font-mono, monospace)'; return el; }

  /* ================= JSON 格式化 ================= */
  R.json = function (root, T) {
    const inp = mono(T.textarea('粘贴 JSON，例如 {"name":"盒子","tools":332}', 14));
    const out = mono(T.textarea('格式化结果…', 14));
    out.readOnly = true;
    const err = T.errorBox();
    const meta = T.h('span', { class: 'hint' });
    const indentSel = T.select([['2', '2 空格'], ['4', '4 空格'], ['tab', 'Tab']], '2');
    const sortChk = T.checkbox('键名排序', false);
    let mode = 'format';

    function sortDeep(v) {
      if (Array.isArray(v)) return v.map(sortDeep);
      if (v && typeof v === 'object') {
        const o = {};
        Object.keys(v).sort().forEach((k) => { o[k] = sortDeep(v[k]); });
        return o;
      }
      return v;
    }
    function describe(v) {
      if (Array.isArray(v)) return '数组 · ' + v.length + ' 项';
      if (v && typeof v === 'object') return '对象 · ' + Object.keys(v).length + ' 个键';
      return '标量 · ' + (v === null ? 'null' : typeof v);
    }
    // Locate the first syntax error ourselves: some browsers' JSON.parse
    // messages carry no position. Validates structure only, returns index or -1.
    function locateError(text) {
      let i = 0;
      const fail = () => { throw i; };
      const ws = () => { while (i < text.length && ' \t\n\r'.includes(text[i])) i++; };
      function str() {
        i++; // opening quote
        while (i < text.length) {
          const c = text[i];
          if (c === '"') { i++; return; }
          if (c === '\\') { i += 2; continue; }
          if (c < ' ') fail();
          i++;
        }
        fail();
      }
      function value() {
        ws();
        const c = text[i];
        if (c === '{') {
          i++; ws();
          if (text[i] === '}') { i++; return; }
          for (;;) {
            ws(); if (text[i] !== '"') fail(); str(); ws();
            if (text[i] !== ':') fail(); i++; value(); ws();
            if (text[i] === ',') { i++; continue; }
            if (text[i] === '}') { i++; return; }
            fail();
          }
        }
        if (c === '[') {
          i++; ws();
          if (text[i] === ']') { i++; return; }
          for (;;) {
            value(); ws();
            if (text[i] === ',') { i++; continue; }
            if (text[i] === ']') { i++; return; }
            fail();
          }
        }
        if (c === '"') { str(); return; }
        const lit = /^(true|false|null)/.exec(text.slice(i));
        if (lit) { i += lit[0].length; return; }
        const num = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
        if (num) { i += num[0].length; return; }
        fail();
      }
      try {
        value(); ws();
        return i < text.length ? i : -1;
      } catch (pos) { return typeof pos === 'number' ? Math.min(pos, text.length) : -1; }
    }
    function parseError(text, e) {
      const msg = String(e && e.message || e);
      let pos = null;
      const m = msg.match(/position\s+(\d+)/i) || msg.match(/at line (\d+) column (\d+)/i);
      if (m && m.length === 2) pos = Number(m[1]);
      if (pos == null) { const p = locateError(text); if (p >= 0) pos = p; }
      if (pos != null && pos <= text.length) {
        const before = text.slice(0, pos);
        const line = before.split('\n').length;
        const col = pos - before.lastIndexOf('\n');
        const lineText = text.split('\n')[line - 1] || '';
        return 'JSON 语法错误：第 ' + line + ' 行第 ' + col + ' 列附近\n' +
          lineText.trim().slice(0, 80) + '\n' + ' '.repeat(Math.min(col - 1, 40)) + '↑ 这里\n（' + msg + '）';
      }
      if (m && m.length === 3) return 'JSON 语法错误：第 ' + m[1] + ' 行第 ' + m[2] + ' 列附近（' + msg + '）';
      return 'JSON 语法错误：' + msg;
    }
    function run() {
      err.clear();
      const text = inp.value;
      if (!text.trim()) { out.value = ''; meta.textContent = ''; return; }
      let data;
      try { data = JSON.parse(text); }
      catch (e) { out.value = ''; meta.textContent = ''; err.show(parseError(text, e)); return; }
      if (sortChk.box.checked) data = sortDeep(data);
      const indent = indentSel.value === 'tab' ? '\t'
        : [2, 4].includes(Number(indentSel.value)) ? Number(indentSel.value) : 2;
      out.value = mode === 'minify' ? JSON.stringify(data) : JSON.stringify(data, null, indent);
      meta.textContent = '✓ 校验通过 · ' + describe(data) + ' · 输入 ' + T.fmtBytes(byteLen(text)) +
        ' → 输出 ' + T.fmtBytes(byteLen(out.value));
    }
    const example = '{"name":"CFI 百宝箱","version":"4.0.5","boxes":14,"tools":332,"login":false,"tags":["本地优先","免登录"],"nested":{"a":1,"b":[1,2,3]}}';
    const actions = T.h('div', { class: 'row wrap' }, [
      T.btn('格式化', 'btn-primary btn-sm', () => { mode = 'format'; run(); }),
      T.btn('压缩', 'btn-ghost btn-sm', () => { mode = 'minify'; run(); }),
      T.field('缩进', indentSel),
      sortChk,
      T.copyBtn(() => out.value),
      T.btn('下载 .json', 'btn-ghost btn-sm', () =>
        out.value ? T.download('data.json', out.value, 'application/json;charset=utf-8') : T.toast('没有可下载的内容')),
      T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = example; mode = 'format'; run(); }),
      T.btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; run(); inp.focus(); }),
    ]);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [actions, meta]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '输入 JSON' }), inp]),
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '输出' }), out]),
    ]));
    root.appendChild(err.el);
    err.el.style.whiteSpace = 'pre-wrap';
    T.onInput([inp, indentSel, sortChk], run);
    inp.value = example; run();
  };

  /* ================= Base64 编解码 ================= */
  R.base64 = function (root, T) {
    let api = null;
    const modeSeg = T.seg([['encode', '编码'], ['decode', '解码']], 'encode', () => { if (api) api.run(); });
    const urlChk = T.checkbox('URL 安全（- _ 代替 + /，去掉 =）', false);
    api = T.ioTool(root, {
      inLabel: '输入文本 / Base64',
      outLabel: '输出',
      placeholder: '输入要编码的文本，或粘贴要解码的 Base64…',
      outPlaceholder: '转换结果…',
      rows: 10,
      actions: [modeSeg, urlChk],
      watch: [urlChk],
      example: '打开百宝箱，解决小麻烦。Hello, BOX!',
      prefillExample: true,
      downloadName: 'base64.txt',
      meta: (i, o) => i ? '输入 ' + T.fmtBytes(byteLen(i)) + ' · 输出 ' + o.length + ' 字符' : '',
      transform(text) {
        if (!text) return '';
        if (modeSeg.get() === 'encode') {
          let s = bytesToB64(enc.encode(text));
          if (urlChk.box.checked) s = s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
          return s;
        }
        return b64ToUtf8(text, '输入');
      },
    });
  };

  /* ================= 二维码生成 ================= */
  R.qr = function (root, T) {
    const inp = T.textarea('输入网址或文字，例如 https://cfi.ccwu.cc', 4);
    const err = T.errorBox();
    const meta = T.h('span', { class: 'hint' });
    let level = 'M';
    const levelSeg = T.seg([['L', 'L 低'], ['M', 'M 中'], ['Q', 'Q 较高'], ['H', 'H 高']], 'M',
      (v) => { level = v; run(); });
    const sizeRange = T.input('range');
    sizeRange.setAttribute('min', '160'); sizeRange.setAttribute('max', '640');
    sizeRange.setAttribute('step', '16'); sizeRange.value = '320';
    const sizeLabel = T.h('span', { class: 'hint', text: '320 px' });
    const fg = T.input('color', '', '#111111');
    const bg = T.input('color', '', '#ffffff');
    fg.style.width = '52px'; bg.style.width = '52px';
    const canvas = T.h('canvas', { width: '320', height: '320' });
    canvas.style.maxWidth = '100%'; canvas.style.height = 'auto';
    canvas.style.border = '1px solid var(--line, #d4d4d4)'; canvas.style.borderRadius = '12px';

    function build(text, lv) {
      window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
      const qr = window.qrcode(0, lv);
      qr.addData(text, 'Byte');
      qr.make();
      return qr;
    }
    function run() {
      err.clear();
      const text = inp.value;
      const size = Number(sizeRange.value);
      sizeLabel.textContent = size + ' px';
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = bg.value; ctx.fillRect(0, 0, size, size);
      if (!text.trim()) { meta.textContent = '输入内容后自动生成'; return; }
      if (typeof window.qrcode !== 'function') { err.show('二维码库未加载，请刷新页面重试'); return; }
      const order = ['H', 'Q', 'M', 'L'];
      let qr = null, used = level;
      for (const lv of order.slice(order.indexOf(level))) {
        try { qr = build(text, lv); used = lv; break; } catch (e) { qr = null; }
      }
      if (!qr) {
        meta.textContent = '';
        err.show('内容太长，超出二维码最大容量（约 ' + byteLen(text) + ' 字节）。请缩短内容，或把网址改成短链接再生成。');
        return;
      }
      const count = qr.getModuleCount();
      const quiet = 4;
      const cell = size / (count + quiet * 2);
      ctx.fillStyle = fg.value;
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.isDark(r, c)) {
            ctx.fillRect(Math.round((c + quiet) * cell), Math.round((r + quiet) * cell),
              Math.ceil(cell), Math.ceil(cell));
          }
        }
      }
      meta.textContent = count + ' × ' + count + ' 模块 · ' + byteLen(text) + ' 字节 · 纠错 ' + used +
        (used !== level ? '（内容较长，已自动从 ' + level + ' 降级）' : '');
    }
    const controls = T.h('div', { class: 'stack' }, [
      T.field('内容', inp),
      T.field('纠错等级', levelSeg, '等级越高，破损/遮挡后越容易扫出，但容量越小'),
      T.h('div', { class: 'row wrap' }, [T.h('span', { class: 'field-label', text: '尺寸' }), sizeRange, sizeLabel]),
      T.h('div', { class: 'row wrap' }, [
        T.h('span', { class: 'field-label', text: '前景色' }), fg,
        T.h('span', { class: 'field-label', text: '背景色' }), bg,
      ]),
      T.h('div', { class: 'row wrap' }, [
        T.btn('下载 PNG', 'btn-primary btn-sm', () => {
          if (!inp.value.trim()) { T.toast('先输入内容'); return; }
          if (canvas.toBlob) canvas.toBlob((b) => b && T.download('qrcode.png', b), 'image/png');
          else T.download('qrcode.png', canvas.toDataURL('image/png'));
        }),
        T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = 'https://cfi.ccwu.cc'; run(); }),
        T.btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; run(); inp.focus(); }),
      ]),
      meta,
    ]);
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '设置' }), controls]),
      T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: '预览' }),
        T.h('div', { class: 'row', style: 'justify-content:center;padding:12px 0' }, canvas),
      ]),
    ]));
    root.appendChild(err.el);
    T.onInput([inp, sizeRange, fg, bg], run);
    inp.value = 'https://cfi.ccwu.cc'; run();
  };

  /* ================= SHA 哈希 ================= */
  R.hash = function (root, T) {
    const ALGOS = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
    const inp = T.textarea('输入文本，实时计算哈希…', 5);
    const err = T.errorBox();
    const meta = T.h('span', { class: 'hint' });
    const rows = {};
    const list = T.h('div', { class: 'stack' }, ALGOS.map((algo) => {
      const val = T.h('code', { class: 'result', text: '—' });
      val.style.wordBreak = 'break-all'; val.style.flex = '1'; val.style.minWidth = '220px';
      rows[algo] = val;
      return T.h('div', { class: 'row wrap' }, [
        T.h('span', { class: 'chip', text: algo }),
        val,
        T.copyBtn(() => (val.textContent === '—' ? '' : val.textContent), '复制'),
      ]);
    }));
    let seq = 0;
    async function digestAll(buffer, label) {
      const my = ++seq;
      if (!window.crypto || !crypto.subtle) { err.show('当前浏览器不支持 WebCrypto，请用 HTTPS 或现代浏览器打开'); return; }
      err.clear();
      try {
        for (const algo of ALGOS) {
          const buf = await crypto.subtle.digest(algo, buffer);
          if (my !== seq) return;
          rows[algo].textContent = Array.from(new Uint8Array(buf))
            .map((b) => b.toString(16).padStart(2, '0')).join('');
        }
        meta.textContent = label;
      } catch (e) { err.show('计算失败：' + (e && e.message || e)); }
    }
    function runText() {
      if (!inp.value) {
        seq++;
        ALGOS.forEach((a) => { rows[a].textContent = '—'; });
        meta.textContent = '输入文本或拖入文件开始计算';
        return;
      }
      digestAll(enc.encode(inp.value), '文本 · ' + T.fmtBytes(byteLen(inp.value)) + '（UTF-8）');
    }
    const drop = T.fileDrop('', false, async (files) => {
      const f = files[0];
      meta.textContent = '正在读取 ' + f.name + '…';
      try {
        const buf = await f.arrayBuffer();
        digestAll(buf, '文件 ' + f.name + ' · ' + T.fmtBytes(f.size));
      } catch (e) { err.show('读取文件失败：' + (e && e.message || e)); }
    }, '点击选择文件，或把文件拖到这里算哈希');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = 'hello box'; runText(); }),
        T.btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; runText(); inp.focus(); }),
      ]),
      meta,
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '输入文本' }), inp, drop]),
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '哈希结果（十六进制小写）' }), list]),
    ]));
    root.appendChild(err.el);
    T.onInput([inp], runText);
    inp.value = 'hello box'; runText();
  };

  /* ================= 正则测试器 ================= */
  R.regex = function (root, T) {
    const pat = mono(T.input('text', '正则表达式，例如 \\d{4}-\\d{2}-\\d{2}'));
    const flags = mono(T.input('text', 'flags', 'g'));
    flags.style.width = '90px';
    const repl = T.input('text', '替换为（可选，支持 $1、$&）');
    const text = T.textarea('在这里粘贴要测试的文本…', 7);
    const err = T.errorBox();
    const hi = T.resultBox('匹配高亮会显示在这里');
    hi.el.style.whiteSpace = 'pre-wrap'; hi.el.style.wordBreak = 'break-word';
    const matchBox = T.h('div', { class: 'stack' });
    const replBox = T.resultBox('填写「替换为」后显示替换预览');
    replBox.el.style.whiteSpace = 'pre-wrap'; replBox.el.style.wordBreak = 'break-word';
    const meta = T.h('span', { class: 'hint' });
    let matchSummary = '';

    const TEMPLATES = [
      ['邮箱', '[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+', 'gi', '联系 a@cfi.ccwu.cc 或 support+dev@example.com'],
      ['手机号', '1[3-9]\\d{9}', 'g', '客服电话 13800138000，备用 19912345678'],
      ['URL', 'https?://[^\\s/$.?#].[^\\s]*', 'gi', '见 https://cfi.ccwu.cc/json 和 http://example.com/a?b=1'],
      ['IPv4', '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b', 'g', '网关 192.168.1.1，DNS 8.8.8.8，广播 255.255.255.255'],
      ['日期', '\\d{4}[-/]\\d{1,2}[-/]\\d{1,2}', 'g', '发布于 2026-12-30，截止 2027/1/15'],
      ['中文字符', '[\\u4e00-\\u9fa5]+', 'g', 'Hello 百宝箱 world 工具'],
    ];
    const tplRow = T.h('div', { class: 'row wrap' }, [T.h('span', { class: 'hint', text: '常用模板：' })].concat(
      TEMPLATES.map(([name, p, f, sample]) => T.btn(name, 'btn-ghost btn-sm', () => {
        pat.value = p; flags.value = f; text.value = sample; run();
      }))));

    function run() {
      err.clear(); matchBox.innerHTML = ''; matchSummary = '';
      const src = text.value;
      if (!pat.value) { hi.set(''); replBox.set(''); meta.textContent = '输入正则表达式开始测试'; return; }
      const fl = flags.value.trim();
      if (/[^dgimsuvy]/.test(fl) || new Set(fl).size !== fl.length) {
        err.show('flags 只能包含 d g i m s u v y 且不能重复，当前是「' + fl + '」');
        return;
      }
      let re;
      try { re = new RegExp(pat.value, fl.includes('g') ? fl : fl + 'g'); }
      catch (e) { err.show('正则表达式有误：' + e.message); hi.set(''); replBox.set(''); meta.textContent = ''; return; }
      const matches = [];
      let m, guard = 0;
      while ((m = re.exec(src)) !== null && guard++ < 10000) {
        matches.push(m);
        if (m[0] === '') re.lastIndex++;
        if (matches.length >= 500) break;
      }
      // Highlight
      if (!src) hi.set('');
      else {
        let html = '', last = 0;
        matches.forEach((mm) => {
          html += T.esc(src.slice(last, mm.index)) + '<mark>' + T.esc(mm[0] || '∅') + '</mark>';
          last = mm.index + mm[0].length;
        });
        html += T.esc(src.slice(last));
        hi.setHTML(html);
      }
      meta.textContent = '共 ' + matches.length + ' 处匹配' + (matches.length >= 500 ? '（只显示前 500 处）' : '') +
        (fl.includes('g') ? '' : ' · 已自动按全局匹配列出');
      if (!matches.length) {
        matchBox.appendChild(T.h('div', { class: 'hint', text: '没有匹配到任何内容，检查表达式或测试文本。' }));
      }
      const lines = [];
      matches.slice(0, 100).forEach((mm, i) => {
        const groups = [];
        for (let g = 1; g < mm.length; g++) groups.push('$' + g + ' = ' + (mm[g] == null ? '(未参与)' : mm[g]));
        if (mm.groups) Object.keys(mm.groups).forEach((k) =>
          groups.push('$<' + k + '> = ' + (mm.groups[k] == null ? '(未参与)' : mm.groups[k])));
        const line = '#' + (i + 1) + ' 位置 ' + mm.index + '「' + mm[0] + '」' +
          (groups.length ? ' · ' + groups.join(' · ') : '');
        lines.push(line);
        const row = T.h('div', { class: 'result', text: line });
        row.style.wordBreak = 'break-all';
        matchBox.appendChild(row);
      });
      if (matches.length > 100) matchBox.appendChild(T.h('div', { class: 'hint', text: '仅列出前 100 处匹配明细。' }));
      matchSummary = lines.join('\n');
      if (repl.value) {
        try { replBox.set(src.replace(new RegExp(pat.value, fl.includes('g') ? fl : fl + 'g'), repl.value)); }
        catch (e) { replBox.set(''); err.show('替换失败：' + e.message); }
      } else replBox.set('');
    }
    root.appendChild(tplRow);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => matchSummary, '复制匹配列表'),
        T.copyBtn(() => replBox.el.textContent, '复制替换结果'),
        T.btn('清空', 'btn-ghost btn-sm', () => { pat.value = ''; text.value = ''; repl.value = ''; run(); pat.focus(); }),
      ]),
      meta,
    ]));
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'row wrap' }, [
        T.h('span', { class: 'big-display', text: '/' }), pat,
        T.h('span', { class: 'big-display', text: '/' }), flags,
      ]),
      T.field('替换为（可选）', repl),
      T.h('div', { class: 'tool-grid' }, [
        T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '测试文本' }), text]),
        T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '匹配高亮' }), hi.el]),
      ]),
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '匹配明细与捕获组' }), matchBox]),
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '替换预览' }), replBox.el]),
    ]));
    root.appendChild(err.el);
    pat.style.flex = '1'; pat.style.minWidth = '220px';
    T.onInput([pat, flags, repl, text], run);
    pat.value = TEMPLATES[0][1]; flags.value = TEMPLATES[0][2]; text.value = TEMPLATES[0][3];
    run();
  };

  /* ================= JWT 解码器 ================= */
  R.jwt = function (root, T) {
    const inp = mono(T.textarea('粘贴 JWT（header.payload.signature）…', 5));
    const err = T.errorBox();
    const out = T.h('div', { class: 'stack' });
    const meta = T.h('span', { class: 'hint' });
    let headerJson = '', payloadJson = '';

    function fmtTime(sec) {
      const d = new Date(sec * 1000);
      const pad = (n) => String(n).padStart(2, '0');
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
        pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
    }
    function relTime(sec) {
      const diff = sec - Math.floor(Date.now() / 1000);
      const abs = Math.abs(diff);
      const unit = abs >= 86400 ? Math.round(abs / 86400) + ' 天'
        : abs >= 3600 ? Math.round(abs / 3600) + ' 小时'
        : abs >= 60 ? Math.round(abs / 60) + ' 分钟' : abs + ' 秒';
      return diff >= 0 ? '还有 ' + unit : '已过期 ' + unit;
    }
    function decodePart(part, name) {
      const json = b64ToUtf8(part, name + ' 段');
      try { return JSON.parse(json); }
      catch (e) { throw new Error(name + ' 段解码后不是合法 JSON：' + json.slice(0, 60)); }
    }
    function jsonPane(title, obj) {
      const pre = T.h('pre', { class: 'result', text: JSON.stringify(obj, null, 2) });
      pre.style.whiteSpace = 'pre-wrap'; pre.style.wordBreak = 'break-all'; pre.style.margin = '0';
      return T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: title }), pre]);
    }
    function run() {
      err.clear(); out.innerHTML = ''; headerJson = ''; payloadJson = '';
      const token = inp.value.trim().replace(/^Bearer\s+/i, '');
      if (!token) { meta.textContent = '粘贴 JWT 后自动解码'; return; }
      const parts = token.split('.');
      if (parts.length !== 3) {
        meta.textContent = '';
        err.show('这不像一个 JWT：应由 3 段以「.」分隔（header.payload.signature），当前有 ' + parts.length + ' 段。');
        return;
      }
      let header, payload;
      try {
        header = decodePart(parts[0], 'Header');
        payload = decodePart(parts[1], 'Payload');
      } catch (e) { meta.textContent = ''; err.show(e.message); return; }
      headerJson = JSON.stringify(header, null, 2);
      payloadJson = JSON.stringify(payload, null, 2);
      const now = Math.floor(Date.now() / 1000);
      const rows = [
        ['算法 alg', header.alg || '(未声明)'],
        ['类型 typ', header.typ || '(未声明)'],
      ];
      if (header.kid) rows.push(['密钥 ID kid', header.kid]);
      const claimNames = { iss: '签发者 iss', sub: '主体 sub', aud: '受众 aud', jti: '令牌 ID jti' };
      Object.keys(claimNames).forEach((k) => {
        if (payload[k] != null) rows.push([claimNames[k], Array.isArray(payload[k]) ? payload[k].join(', ') : String(payload[k])]);
      });
      [['iat', '签发时间 iat'], ['nbf', '生效时间 nbf'], ['exp', '过期时间 exp']].forEach(([k, label]) => {
        if (typeof payload[k] === 'number') {
          rows.push([label, fmtTime(payload[k]) + '（' + payload[k] + '）']);
        }
      });
      let status = '未声明过期时间';
      if (typeof payload.exp === 'number') status = payload.exp > now ? '✓ 未过期 · ' + relTime(payload.exp) : '✗ 已过期 · ' + relTime(payload.exp);
      if (typeof payload.nbf === 'number' && payload.nbf > now) status += ' · 尚未生效（' + relTime(payload.nbf) + '后）';
      rows.push(['状态', status]);
      meta.textContent = status;
      const sig = T.h('div', { class: 'result', text: parts[2] || '(空签名)' });
      sig.style.wordBreak = 'break-all';
      out.appendChild(T.h('div', { class: 'tool-grid' }, [
        jsonPane('Header（头部）', header),
        jsonPane('Payload（载荷）', payload),
      ]));
      out.appendChild(T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: '关键字段' }), T.kvTable(rows),
      ]));
      out.appendChild(T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: 'Signature（签名段，未验签）' }),
        sig,
        T.h('div', { class: 'hint', text: '这里只做解码展示，没有验证签名真伪。不要仅凭解码结果信任令牌内容，验签必须在服务端用密钥完成。' }),
      ]));
    }
    const b64url = (obj) => bytesToB64(enc.encode(JSON.stringify(obj)))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const example = b64url({ alg: 'HS256', typ: 'JWT' }) + '.' +
      b64url({ sub: 'user-1001', name: '盒子用户', iss: 'cfi.ccwu.cc', iat: 1767225600, exp: 1893456000 }) +
      '.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => headerJson, '复制 Header'),
        T.copyBtn(() => payloadJson, '复制 Payload'),
        T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = example; run(); }),
        T.btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; run(); inp.focus(); }),
      ]),
      meta,
    ]));
    root.appendChild(T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: 'JWT' }), inp]));
    root.appendChild(err.el);
    root.appendChild(out);
    T.onInput([inp], run);
    inp.value = example; run();
  };

  /* ================= Cron 表达式解析 ================= */
  R.cron = function (root, T) {
    const inp = mono(T.input('text', '例如 0 9 * * 1-5（分 时 日 月 周）', '0 9 * * 1-5'));
    inp.style.flex = '1'; inp.style.minWidth = '240px';
    const err = T.errorBox();
    const out = T.h('div', { class: 'stack' });
    const meta = T.h('span', { class: 'hint' });
    const FIELDS = [
      { name: '分钟', min: 0, max: 59, unit: '分' },
      { name: '小时', min: 0, max: 23, unit: '时' },
      { name: '日期（日）', min: 1, max: 31, unit: '日' },
      { name: '月份', min: 1, max: 12, unit: '月', names: { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 } },
      { name: '星期（周）', min: 0, max: 7, unit: '', names: { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 } },
    ];
    const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

    function parseField(raw, f, idx) {
      const label = '第 ' + (idx + 1) + ' 段（' + f.name + '）';
      const values = new Set();
      const val = (s) => {
        const low = s.toLowerCase();
        if (f.names && low in f.names) return f.names[low];
        if (!/^\d+$/.test(s)) throw new Error(label + '「' + raw + '」里有无法识别的值「' + s + '」');
        return Number(s);
      };
      const check = (n) => {
        if (n < f.min || n > f.max) throw new Error(label + '的值 ' + n + ' 超出范围，应在 ' + f.min + '–' + f.max + ' 之间');
        return n;
      };
      raw.split(',').forEach((part) => {
        if (!part) throw new Error(label + '「' + raw + '」格式不对：逗号之间不能为空');
        let base = part, step = 1;
        if (part.includes('/')) {
          const seg = part.split('/');
          if (seg.length !== 2 || !/^\d+$/.test(seg[1]) || Number(seg[1]) < 1) {
            throw new Error(label + '「' + part + '」步长写法不对，应像 */5 或 1-30/2');
          }
          base = seg[0]; step = Number(seg[1]);
        }
        let lo, hi;
        if (base === '*') { lo = f.min; hi = f.max === 7 ? 6 : f.max; }
        else if (base.includes('-')) {
          const seg = base.split('-');
          if (seg.length !== 2) throw new Error(label + '「' + part + '」范围写法不对，应像 1-5');
          lo = check(val(seg[0])); hi = check(val(seg[1]));
          if (lo > hi) throw new Error(label + '「' + part + '」范围起点大于终点');
        } else {
          lo = hi = check(val(base));
          if (step !== 1) hi = f.max === 7 ? 6 : f.max; // 2/3 表示从 2 开始每 3
        }
        for (let n = lo; n <= hi; n += step) values.add(idx === 4 && n === 7 ? 0 : n);
      });
      if (!values.size) throw new Error(label + '「' + raw + '」没有产生任何有效值');
      return { raw, values, restricted: raw !== '*' };
    }
    function fieldDesc(p, f, idx) {
      const sorted = Array.from(p.values).sort((a, b) => a - b);
      const fmt = (n) => idx === 4 ? WEEK[n] : n + f.unit;
      if (!p.restricted) return '每' + f.unit.replace('日', '天').replace('月', '个月') + (idx === 4 ? '天' : '');
      const stepM = p.raw.match(/^\*\/(\d+)$/);
      if (stepM) return '每 ' + stepM[1] + ' ' + (f.unit || '天');
      if (sorted.length <= 8) return sorted.map(fmt).join('、');
      return '共 ' + sorted.length + ' 个值（' + sorted.slice(0, 6).map(fmt).join('、') + '…）';
    }
    function nextRuns(parts, count) {
      const [min, hour, dom, mon, dow] = parts;
      const res = [];
      const d = new Date();
      d.setSeconds(0, 0);
      d.setMinutes(d.getMinutes() + 1);
      const limit = 60 * 24 * 366 * 4; // 最多推演 4 年，防死循环
      for (let i = 0; i < limit && res.length < count; i++) {
        const domOk = dom.values.has(d.getDate());
        const dowOk = dow.values.has(d.getDay());
        const dayOk = dom.restricted && dow.restricted ? (domOk || dowOk)
          : dom.restricted ? domOk : dow.restricted ? dowOk : true;
        if (min.values.has(d.getMinutes()) && hour.values.has(d.getHours()) &&
            mon.values.has(d.getMonth() + 1) && dayOk) {
          res.push(new Date(d.getTime()));
        }
        d.setMinutes(d.getMinutes() + 1);
      }
      return res;
    }
    function fmtDate(d) {
      const pad = (n) => String(n).padStart(2, '0');
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const day = new Date(d); day.setHours(0, 0, 0, 0);
      const diff = Math.round((day - today) / 86400000);
      const rel = diff === 0 ? '今天' : diff === 1 ? '明天' : diff === 2 ? '后天' : diff + ' 天后';
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
        WEEK[d.getDay()] + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + '（' + rel + '）';
    }
    let summary = '';
    function run() {
      err.clear(); out.innerHTML = ''; summary = '';
      const expr = inp.value.trim();
      if (!expr) { meta.textContent = '输入 5 段 Cron 表达式'; return; }
      const raws = expr.split(/\s+/);
      if (raws.length !== 5) {
        meta.textContent = '';
        err.show('Cron 表达式应为 5 段（分 时 日 月 周），当前有 ' + raws.length + ' 段。例：0 9 * * 1-5 表示工作日 9:00。');
        return;
      }
      let parts;
      try { parts = raws.map((raw, i) => parseField(raw, FIELDS[i], i)); }
      catch (e) { meta.textContent = ''; err.show(e.message); return; }
      const descs = parts.map((p, i) => fieldDesc(p, FIELDS[i], i));
      const bothDay = parts[2].restricted && parts[4].restricted;
      const sentence = '在' + descs[3] + '、' +
        (bothDay ? '日期为' + descs[2] + '或' + descs[4] + '（日与周任一满足即执行）'
          : parts[2].restricted ? '每月' + descs[2] : parts[4].restricted ? '每' + descs[4] : '每天') +
        '的 ' + descs[1] + ' ' + descs[0] + ' 执行';
      const runs = nextRuns(parts, 6);
      summary = expr + '\n' + sentence + '\n接下来执行：\n' + runs.map(fmtDate).join('\n');
      meta.textContent = runs.length ? '下一次：' + fmtDate(runs[0]) : '4 年内没有匹配的执行时间';
      const big = T.h('div', { class: 'result', text: sentence });
      big.style.fontSize = '16px';
      out.appendChild(big);
      out.appendChild(T.kvTable(FIELDS.map((f, i) => [
        '第 ' + (i + 1) + ' 段 · ' + f.name + '（' + raws[i] + '）', descs[i],
      ])));
      const list = T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: '接下来 6 次执行时间（本地时区）' }),
        runs.length
          ? T.h('div', { class: 'stack' }, runs.map((d, i) => {
              const row = T.h('div', { class: 'result', text: (i + 1) + '. ' + fmtDate(d) });
              return row;
            }))
          : T.h('div', { class: 'hint', text: '4 年内推演不到执行时间，检查日期组合是否存在（如 2 月 30 日）。' }),
      ]);
      out.appendChild(list);
      out.appendChild(T.h('div', { class: 'hint', text: '支持 */n 步长、a-b 范围、a,b 列表、a-b/n 组合，月份/星期可用英文缩写（jan、mon 等），星期 0 与 7 都表示周日。' }));
    }
    const PRESETS = [
      ['每分钟', '* * * * *'], ['每小时整点', '0 * * * *'], ['每天 9:00', '0 9 * * *'],
      ['工作日 9:00', '0 9 * * 1-5'], ['每 15 分钟', '*/15 * * * *'],
      ['每月 1 日 0:00', '0 0 1 * *'], ['每周一 8:30', '30 8 * * 1'],
    ];
    root.appendChild(T.h('div', { class: 'row wrap' }, [T.h('span', { class: 'hint', text: '常用示例：' })].concat(
      PRESETS.map(([name, expr]) => T.btn(name, 'btn-ghost btn-sm', () => { inp.value = expr; run(); })))));
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [inp, T.copyBtn(() => summary, '复制解析结果')]),
      meta,
    ]));
    root.appendChild(err.el);
    root.appendChild(out);
    T.onInput([inp], run);
    run();
  };

  /* ================= YAML ↔ JSON ================= */
  // 自写 YAML 常用子集解析/生成：嵌套映射、列表、标量、引号、注释、块标量 | >、流式 [ ] { }。
  function yamlParse(src) {
    const rawLines = String(src).split(/\r?\n/);
    const toks = [];
    rawLines.forEach((raw, i) => {
      if (/^\t/.test(raw) || /^ +\t/.test(raw)) {
        throw new Error('第 ' + (i + 1) + ' 行用了 Tab 缩进，YAML 只允许空格缩进');
      }
      let line = '', inS = false, inD = false;
      for (let j = 0; j < raw.length; j++) {
        const ch = raw[j];
        if (inD) { line += ch; if (ch === '\\') line += raw[++j] || ''; else if (ch === '"') inD = false; continue; }
        if (inS) { line += ch; if (ch === "'") inS = false; continue; }
        if (ch === '"') inD = true;
        else if (ch === "'") inS = true;
        else if (ch === '#' && (j === 0 || /\s/.test(raw[j - 1]))) break;
        line += ch;
      }
      line = line.replace(/\s+$/, '');
      if (!line.trim() || line.trim() === '---' || line.trim() === '...') return;
      const indent = line.match(/^ */)[0].length;
      toks.push({ indent, text: line.slice(indent), no: i + 1 });
    });
    if (!toks.length) return null;

    function parseScalar(s, no) {
      s = s.trim();
      if (s === '' || s === '~' || /^null$/i.test(s)) return null;
      if (/^true$/i.test(s)) return true;
      if (/^false$/i.test(s)) return false;
      if (/^-?(0|[1-9]\d*)$/.test(s)) return Number(s);
      if (/^-?(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)$/.test(s) || /^-?\d+\.\d+$/.test(s)) return Number(s);
      if (s.startsWith('"')) {
        try { return JSON.parse(s); }
        catch (e) { throw new Error('第 ' + no + ' 行双引号字符串有误：' + s); }
      }
      if (s.startsWith("'")) {
        if (!/^'(?:[^']|'')*'$/.test(s)) throw new Error('第 ' + no + ' 行单引号字符串未闭合：' + s);
        return s.slice(1, -1).replace(/''/g, "'");
      }
      if (s.startsWith('[') || s.startsWith('{')) return parseFlow(s, no);
      if (/^[&*!|>@`]/.test(s)) throw new Error('第 ' + no + ' 行用了锚点/标签等高级语法，本工具只支持常用子集');
      return s;
    }
    function splitFlow(inner, no) {
      const parts = []; let depth = 0, cur = '', inS = false, inD = false;
      for (let i = 0; i < inner.length; i++) {
        const ch = inner[i];
        if (inD) { cur += ch; if (ch === '\\') cur += inner[++i] || ''; else if (ch === '"') inD = false; continue; }
        if (inS) { cur += ch; if (ch === "'") inS = false; continue; }
        if (ch === '"') inD = true;
        else if (ch === "'") inS = true;
        else if (ch === '[' || ch === '{') depth++;
        else if (ch === ']' || ch === '}') depth--;
        else if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; continue; }
        cur += ch;
      }
      if (cur.trim() !== '' || parts.length) parts.push(cur);
      return parts.map((p) => p.trim()).filter((p) => p !== '');
    }
    function parseFlow(s, no) {
      if (s.startsWith('[')) {
        if (!s.endsWith(']')) throw new Error('第 ' + no + ' 行流式列表未闭合：' + s);
        return splitFlow(s.slice(1, -1), no).map((p) => parseScalar(p, no));
      }
      if (!s.endsWith('}')) throw new Error('第 ' + no + ' 行流式映射未闭合：' + s);
      const obj = {};
      splitFlow(s.slice(1, -1), no).forEach((p) => {
        const m = splitKey(p, no);
        if (!m) throw new Error('第 ' + no + ' 行流式映射项缺少冒号：' + p);
        obj[m[0]] = parseScalar(m[1], no);
      });
      return obj;
    }
    // Split "key: value" respecting quotes; returns [key, rest] or null.
    function splitKey(text, no) {
      let inS = false, inD = false, depth = 0;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (inD) { if (ch === '\\') i++; else if (ch === '"') inD = false; continue; }
        if (inS) { if (ch === "'") inS = false; continue; }
        if (ch === '"') inD = true;
        else if (ch === "'") inS = true;
        else if (ch === '[' || ch === '{') depth++;
        else if (ch === ']' || ch === '}') depth--;
        else if (ch === ':' && depth === 0 && (i === text.length - 1 || /\s/.test(text[i + 1]))) {
          let key = text.slice(0, i).trim();
          if (!key) return null;
          if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
            key = String(parseScalar(key, no));
          }
          return [key, text.slice(i + 1).trim()];
        }
      }
      return null;
    }
    const isItem = (t) => t.text === '-' || t.text.startsWith('- ');

    function parseBlock(list) {
      if (!list.length) return null;
      const base = list[0].indent;
      if (isItem(list[0])) {
        const arr = [];
        let i = 0;
        while (i < list.length) {
          const t = list[i];
          if (t.indent !== base || !isItem(t)) {
            throw new Error('第 ' + t.no + ' 行缩进不一致，列表项应对齐（当前缩进 ' + t.indent + '，期望 ' + base + '）');
          }
          const content = t.text === '-' ? '' : t.text.slice(2);
          const childIndent = base + 2;
          let j = i + 1;
          while (j < list.length && list[j].indent > base) j++;
          const children = list.slice(i + 1, j);
          if (content === '') {
            arr.push(children.length ? parseBlock(children) : null);
          } else if (splitKey(content, t.no) || isItem({ text: content })) {
            arr.push(parseBlock([{ indent: childIndent, text: content, no: t.no }].concat(children)));
          } else {
            if (children.length) throw new Error('第 ' + children[0].no + ' 行缩进多余，上一行是标量值');
            arr.push(parseScalar(content, t.no));
          }
          i = j;
        }
        return arr;
      }
      if (splitKey(list[0].text, list[0].no)) {
        const obj = {};
        let i = 0;
        while (i < list.length) {
          const t = list[i];
          if (t.indent !== base) {
            throw new Error('第 ' + t.no + ' 行缩进不一致（当前缩进 ' + t.indent + '，期望 ' + base + '）');
          }
          const kv = splitKey(t.text, t.no);
          if (!kv) throw new Error('第 ' + t.no + ' 行不是合法的「键: 值」：' + t.text);
          const [key, rest] = kv;
          let j = i + 1;
          // Nested block: deeper indent, or a sequence at the same indent as the key.
          if (j < list.length && list[j].indent === base && isItem(list[j]) && rest === '') {
            while (j < list.length && list[j].indent >= base && (list[j].indent > base || isItem(list[j]))) j++;
          } else {
            while (j < list.length && list[j].indent > base) j++;
          }
          const children = list.slice(i + 1, j);
          if (rest === '|' || rest === '>' || rest === '|-' || rest === '>-') {
            const body = children.map((c) => c.text);
            obj[key] = rest.startsWith('|') ? body.join('\n') + (rest === '|' ? '\n' : '') : body.join(' ');
          } else if (rest !== '') {
            if (children.length) throw new Error('第 ' + children[0].no + ' 行缩进多余，键「' + key + '」已有值');
            obj[key] = parseScalar(rest, t.no);
          } else {
            obj[key] = children.length ? parseBlock(children) : null;
          }
          i = j;
        }
        return obj;
      }
      if (list.length > 1) throw new Error('第 ' + list[1].no + ' 行无法解析，检查缩进与冒号');
      return parseScalar(list[0].text, list[0].no);
    }
    return parseBlock(toks);
  }

  function yamlDump(value) {
    const needQuote = (s) =>
      s === '' || /^\s|\s$/.test(s) || /^(true|false|null|~)$/i.test(s) ||
      /^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s) ||
      /[:#\[\]{}&*!|>'"%@`,]/.test(s) || /^[-?:]/.test(s) || /[\n\t]/.test(s);
    const scalar = (v) => {
      if (v === null || v === undefined) return 'null';
      if (typeof v === 'boolean' || typeof v === 'number') return String(v);
      const s = String(v);
      return needQuote(s) ? JSON.stringify(s) : s;
    };
    const keyStr = (k) => (needQuote(k) || k === '' ? JSON.stringify(k) : k);
    function dump(v, indent) {
      const pad = ' '.repeat(indent);
      if (Array.isArray(v)) {
        if (!v.length) return pad + '[]';
        return v.map((item) => {
          if (item && typeof item === 'object') {
            const inner = dump(item, indent + 2);
            return pad + '- ' + inner.slice(indent + 2);
          }
          return pad + '- ' + scalar(item);
        }).join('\n');
      }
      if (v && typeof v === 'object') {
        const keys = Object.keys(v);
        if (!keys.length) return pad + '{}';
        return keys.map((k) => {
          const val = v[k];
          if (val && typeof val === 'object') {
            if (Array.isArray(val) && !val.length) return pad + keyStr(k) + ': []';
            if (!Array.isArray(val) && !Object.keys(val).length) return pad + keyStr(k) + ': {}';
            return pad + keyStr(k) + ':\n' + dump(val, indent + 2);
          }
          return pad + keyStr(k) + ': ' + scalar(val);
        }).join('\n');
      }
      return pad + scalar(v);
    }
    return dump(value, 0) + '\n';
  }

  R.yamljson = function (root, T) {
    let api = null;
    const modeSeg = T.seg([['y2j', 'YAML → JSON'], ['j2y', 'JSON → YAML']], 'y2j',
      () => { if (api) api.run(); });
    const yamlExample = [
      '# 工具盒配置',
      'name: CFI 百宝箱',
      'version: 4.0.5',
      'login: false',
      'boxes:',
      '  - id: net',
      '    zh: 网络盒',
      '    tools: 20',
      '  - id: dev',
      '    zh: 开发盒',
      '    tools: 35',
      'tags: [本地优先, 免登录]',
      'note: "打开就能用"',
    ].join('\n');
    const jsonExample = JSON.stringify({
      name: 'CFI 百宝箱', version: '4.0.5', login: false,
      boxes: [{ id: 'net', zh: '网络盒', tools: 20 }],
      tags: ['本地优先', '免登录'],
    }, null, 2);
    api = T.ioTool(root, {
      inLabel: '输入',
      outLabel: '输出',
      placeholder: '粘贴 YAML 或 JSON…',
      outPlaceholder: '转换结果…',
      rows: 14,
      actions: [
        modeSeg,
        T.btn('下载结果', 'btn-ghost btn-sm', () => {
          if (!api.out.value) { T.toast('没有可下载的内容'); return; }
          const isJson = modeSeg.get() === 'y2j';
          T.download(isJson ? 'data.json' : 'data.yaml', api.out.value,
            isJson ? 'application/json;charset=utf-8' : 'text/yaml;charset=utf-8');
        }),
        T.btn('交换输入输出', 'btn-ghost btn-sm', () => {
          if (!api.out.value) { T.toast('先转换出结果再交换'); return; }
          const v = api.out.value;
          modeSeg.set(modeSeg.get() === 'y2j' ? 'j2y' : 'y2j');
          api.inp.value = v;
          api.run();
        }),
      ],
      example: yamlExample,
      prefillExample: true,
      meta: (i, o) => i ? '输入 ' + T.fmtBytes(byteLen(i)) + ' → 输出 ' + T.fmtBytes(byteLen(o)) : '',
      transform(text) {
        if (!text.trim()) return '';
        if (modeSeg.get() === 'y2j') {
          return JSON.stringify(yamlParse(text), null, 2);
        }
        let data;
        try { data = JSON.parse(text); }
        catch (e) { throw new Error('JSON 语法错误：' + e.message); }
        return yamlDump(data);
      },
    });
    root.appendChild(T.h('div', { class: 'hint', text: 'YAML 支持常用子集：嵌套映射、列表（含列表里套映射）、字符串/数字/布尔/null、单双引号、注释、块标量 | 与 >、流式 [a, b] 与 {k: v}；不支持锚点、标签、多文档。示例按钮填的是 YAML，JSON 示例：' }));
    const pre = T.h('pre', { class: 'result', text: jsonExample });
    pre.style.whiteSpace = 'pre-wrap'; pre.style.margin = '0';
    root.appendChild(pre);
  };

  /* ================= HTML 转 Markdown ================= */
  R.html2md = function (root, T) {
    function inline(node) {
      let s = '';
      node.childNodes.forEach((n) => { s += inlineNode(n); });
      return s;
    }
    function inlineNode(n) {
      if (n.nodeType === 3) return n.textContent.replace(/\s+/g, ' ');
      if (n.nodeType !== 1) return '';
      const tag = n.tagName.toLowerCase();
      if (tag === 'br') return '\n';
      if (tag === 'script' || tag === 'style' || tag === 'noscript') return '';
      if (tag === 'img') {
        const src = n.getAttribute('src') || '';
        return src ? '![' + (n.getAttribute('alt') || '') + '](' + src + ')' : '';
      }
      if (tag === 'code') {
        const code = n.textContent;
        const fence = code.includes('`') ? '``' : '`';
        return fence + code + fence;
      }
      const inner = inline(n);
      switch (tag) {
        case 'strong': case 'b': return inner.trim() ? '**' + inner.trim() + '**' : inner;
        case 'em': case 'i': return inner.trim() ? '*' + inner.trim() + '*' : inner;
        case 'del': case 's': case 'strike': return inner.trim() ? '~~' + inner.trim() + '~~' : inner;
        case 'a': {
          const href = n.getAttribute('href') || '';
          const title = n.getAttribute('title');
          if (!href) return inner;
          return '[' + (inner.trim() || href) + '](' + href + (title ? ' "' + title + '"' : '') + ')';
        }
        default: return inner;
      }
    }
    function listMd(node, depth) {
      const ordered = node.tagName.toLowerCase() === 'ol';
      const start = Number(node.getAttribute('start') || 1);
      const lines = [];
      let idx = 0;
      node.childNodes.forEach((li) => {
        if (li.nodeType !== 1 || li.tagName.toLowerCase() !== 'li') return;
        const marker = ordered ? (start + idx) + '. ' : '- ';
        idx++;
        const subLists = [];
        const cloneParts = [];
        li.childNodes.forEach((c) => {
          if (c.nodeType === 1 && /^(ul|ol)$/.test(c.tagName.toLowerCase())) subLists.push(c);
          else cloneParts.push(c);
        });
        let text = cloneParts.map((c) => inlineNode(c)).join('').replace(/\s+/g, ' ').trim();
        const checkbox = li.querySelector && li.querySelector('input[type="checkbox"]');
        if (checkbox) text = (checkbox.checked ? '[x] ' : '[ ] ') + text;
        lines.push('  '.repeat(depth) + marker + text);
        subLists.forEach((sub) => lines.push(listMd(sub, depth + 1)));
      });
      return lines.join('\n');
    }
    function tableMd(node) {
      const rows = [];
      node.querySelectorAll('tr').forEach((tr) => {
        const cells = [];
        tr.querySelectorAll('th,td').forEach((td) =>
          cells.push(inline(td).replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|')));
        if (cells.length) rows.push(cells);
      });
      if (!rows.length) return '';
      const cols = Math.max.apply(null, rows.map((r) => r.length));
      const norm = rows.map((r) => { while (r.length < cols) r.push(''); return r; });
      const lines = [
        '| ' + norm[0].join(' | ') + ' |',
        '| ' + Array(cols).fill('---').join(' | ') + ' |',
      ];
      norm.slice(1).forEach((r) => lines.push('| ' + r.join(' | ') + ' |'));
      return lines.join('\n');
    }
    function blocks(node) {
      const out = [];
      node.childNodes.forEach((n) => {
        const md = blockNode(n);
        if (md && md.trim()) out.push(md.trim());
      });
      return out.join('\n\n');
    }
    function blockNode(n) {
      if (n.nodeType === 3) return n.textContent.trim() ? n.textContent.replace(/\s+/g, ' ').trim() : '';
      if (n.nodeType !== 1) return '';
      const tag = n.tagName.toLowerCase();
      if (/^h[1-6]$/.test(tag)) return '#'.repeat(Number(tag[1])) + ' ' + inline(n).trim();
      switch (tag) {
        case 'script': case 'style': case 'noscript': case 'head': return '';
        case 'p': return inline(n).trim();
        case 'hr': return '---';
        case 'ul': case 'ol': return listMd(n, 0);
        case 'blockquote': {
          const inner = blocks(n) || inline(n).trim();
          return inner.split('\n').map((l) => '> ' + l).join('\n');
        }
        case 'pre': {
          const codeEl = n.querySelector('code');
          const cls = (codeEl && codeEl.className) || n.className || '';
          const langM = String(cls).match(/language-([\w-]+)/);
          const code = n.textContent.replace(/\n$/, '');
          const fence = code.includes('```') ? '````' : '```';
          return fence + (langM ? langM[1] : '') + '\n' + code + '\n' + fence;
        }
        case 'table': return tableMd(n);
        case 'figure': {
          const img = n.querySelector('img');
          const cap = n.querySelector('figcaption');
          const parts = [];
          if (img) parts.push(inlineNode(img));
          if (cap) parts.push('*' + inline(cap).trim() + '*');
          return parts.join('\n\n');
        }
        case 'div': case 'section': case 'article': case 'main': case 'header':
        case 'footer': case 'body': case 'html': case 'span': case 'li':
          return blocks(n) || inline(n).trim();
        default: {
          const inner = inline(n).trim();
          return inner;
        }
      }
    }
    const example = [
      '<h1>百宝箱使用指南</h1>',
      '<p>打开<strong>盒子</strong>，挑一件<em>顺手</em>的工具，<a href="https://cfi.ccwu.cc">点开就能用</a>。</p>',
      '<h2>特点</h2>',
      '<ul><li>免登录</li><li>本地处理<ul><li>文件不上传</li></ul></li><li>即开即用</li></ul>',
      '<blockquote><p>小工具，大用处。</p></blockquote>',
      '<pre><code class="language-js">const box = open();\nbox.pick("json");</code></pre>',
      '<table><tr><th>盒子</th><th>件数</th></tr><tr><td>开发盒</td><td>35</td></tr></table>',
      '<hr><p><img src="box.png" alt="盒子"> <code>Ctrl+K</code> 搜索</p>',
    ].join('\n');
    T.ioTool(root, {
      inLabel: '输入 HTML',
      outLabel: 'Markdown',
      placeholder: '粘贴 HTML 片段或完整页面源码…',
      outPlaceholder: '转换后的 Markdown…',
      rows: 14,
      example,
      prefillExample: true,
      downloadName: 'converted.md',
      meta: (i, o) => i ? 'HTML ' + T.fmtBytes(byteLen(i)) + ' → Markdown ' + T.fmtBytes(byteLen(o)) : '',
      transform(text) {
        if (!text.trim()) return '';
        const doc = new DOMParser().parseFromString(text, 'text/html');
        const md = blocks(doc.body);
        if (!md.trim()) throw new Error('没有解析出可转换的内容，检查 HTML 是否完整');
        return md.replace(/\n{3,}/g, '\n\n').trim() + '\n';
      },
    });
    root.appendChild(T.h('div', { class: 'hint', text: '支持标题、段落、链接、图片、粗斜体、删除线、行内代码、代码块（保留语言）、嵌套列表、任务列表、引用、表格与分割线；script/style 会被忽略。' }));
  };
})();
