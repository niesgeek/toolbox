/* ==========================================================================
   cfi.ccwu.cc — Dev Box v2.8 additions
   jsfmt · xmlfmt · loc · ulid · jwtsign · htmlpreview
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  function dErr(el, msg) { el.textContent = msg || ''; el.hidden = !msg; }
  function readTextFile(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = () => reject(new Error('读取文件失败'));
      r.readAsText(file);
    });
  }

  /* ======================================================================
     1. JS 格式化 / 压缩
     ====================================================================== */
  const JS_MULTI_OPS = ['>>>=', '===', '!==', '**=', '&&=', '||=', '??=', '>>>', '<<=', '>>=', '...', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '**', '<<', '>>'];
  const JS_REGEX_PREV = new Set(['(', '[', '{', ',', ';', ':', '=', '==', '===', '!=', '!==', '+', '-', '*', '/', '%', '&&', '||', '??', '!', '~', '<', '>', '<=', '>=', '?', '=>', 'return', 'case', 'throw', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'do', 'else', 'yield', 'await']);
  const JS_KEYWORDS_SPACE_PAREN = new Set(['if', 'for', 'while', 'switch', 'catch', 'with']);
  const JS_RETURN_RISK = new Set(['return', 'throw', 'break', 'continue', 'yield']);

  function tokenizeJS(src) {
    const tokens = [];
    const n = src.length;
    let i = 0, prevSig = null;
    const regexAllowed = () => !prevSig || (prevSig.type === 'punct' && JS_REGEX_PREV.has(prevSig.v)) || (prevSig.type === 'word' && JS_REGEX_PREV.has(prevSig.v));
    while (i < n) {
      const c = src[i];
      if (/\s/.test(c)) {
        let j = i; while (j < n && /\s/.test(src[j])) j++;
        i = j; continue;
      }
      if (c === '/' && src[i + 1] === '/') {
        let j = i + 2; while (j < n && src[j] !== '\n' && src[j] !== '\r') j++;
        tokens.push({ t: 'linecomment', v: src.slice(i, j) }); i = j; continue;
      }
      if (c === '/' && src[i + 1] === '*') {
        let j = src.indexOf('*/', i + 2); j = j < 0 ? n : j + 2;
        tokens.push({ t: 'blockcomment', v: src.slice(i, j) }); i = j; continue;
      }
      if (c === '"' || c === "'" || c === '`') {
        let j = i + 1;
        while (j < n) {
          if (src[j] === '\\') { j += 2; continue; }
          if (src[j] === c) { j++; break; }
          if (c !== '`' && (src[j] === '\n' || src[j] === '\r')) break;
          j++;
        }
        const v = src.slice(i, j);
        tokens.push({ t: 'str', v }); prevSig = { type: 'str', v }; i = j; continue;
      }
      if (c === '/' && regexAllowed()) {
        let j = i + 1, inClass = false, closed = false;
        while (j < n) {
          const ch = src[j];
          if (ch === '\\') { j += 2; continue; }
          if (ch === '\n' || ch === '\r') break;
          if (ch === '[') inClass = true;
          else if (ch === ']') inClass = false;
          else if (ch === '/' && !inClass) { j++; while (j < n && /[a-z]/i.test(src[j])) j++; closed = true; break; }
          j++;
        }
        if (closed) {
          const v = src.slice(i, j);
          tokens.push({ t: 'regex', v }); prevSig = { type: 'regex', v }; i = j; continue;
        }
      }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
        const m = /^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d[\d_]*)?)n?/.exec(src.slice(i));
        const v = m ? m[0] : c;
        tokens.push({ t: 'num', v }); prevSig = { type: 'num', v }; i += v.length; continue;
      }
      if (/[A-Za-z_$\u0080-\uFFFF]/.test(c)) {
        let j = i + 1; while (j < n && /[\w$\u0080-\uFFFF]/.test(src[j])) j++;
        const v = src.slice(i, j);
        tokens.push({ t: 'word', v }); prevSig = { type: 'word', v }; i = j; continue;
      }
      let op = '';
      for (const o of JS_MULTI_OPS) { if (src.startsWith(o, i)) { op = o; break; } }
      if (!op) op = c;
      tokens.push({ t: 'punct', v: op }); prevSig = { type: 'punct', v: op }; i += op.length;
    }
    return tokens;
  }
  function jsBeautify(src, indentUnit) {
    const toks = tokenizeJS(src);
    const lines = [];
    let cur = '', indent = 0;
    const parens = [];
    const pad = () => indentUnit.repeat(indent);
    const flush = () => { const s = cur.replace(/[ \t]+$/g, ''); if (s.trim() || lines.length) lines.push(s); cur = pad(); };
    const trimCurSpace = () => { cur = cur.replace(/[ \t]+$/g, ''); };
    const curHasCode = () => cur.trim().length > 0 && cur.trim() !== pad().trim();
    const nextSig = (i) => { for (let j = i + 1; j < toks.length; j++) if (toks[j].t !== 'linecomment' && toks[j].t !== 'blockcomment') return toks[j]; return null; };
    const prevSigTok = (i) => { for (let j = i - 1; j >= 0; j--) if (toks[j].t !== 'linecomment' && toks[j].t !== 'blockcomment') return toks[j]; return null; };
    for (let i = 0; i < toks.length; i++) {
      const tk = toks[i], v = tk.v;
      if (tk.t === 'linecomment') {
        if (curHasCode()) cur += ' ';
        cur += v; lines.push(cur.replace(/[ \t]+$/g, '')); cur = pad(); continue;
      }
      if (tk.t === 'blockcomment') {
        if (curHasCode()) cur += ' ';
        cur += v; cur += ' ';
        continue;
      }
      if (tk.t === 'word' || tk.t === 'str' || tk.t === 'regex' || tk.t === 'num') {
        const prev = prevSigTok(i);
        if (curHasCode() && prev) {
          const noSpace = prev.t === 'punct' && (prev.v === '(' || prev.v === '[' || prev.v === '{' || prev.v === '.' || prev.v === '?.' || prev.v === '!' || prev.v === '~' || prev.v === '@');
          if (!noSpace) cur += ' ';
        }
        cur += v; continue;
      }
      // punctuation
      if (v === '(') {
        const prev = prevSigTok(i);
        if (prev && (prev.t === 'word' && JS_KEYWORDS_SPACE_PAREN.has(prev.v))) { trimCurSpace(); cur += ' ('; }
        else { trimCurSpace(); cur += '('; }
        const before = prevSigTok(i);
        parens.push(before && before.t === 'word' && before.v === 'for');
        continue;
      }
      if (v === ')') { trimCurSpace(); cur += ')'; parens.pop(); continue; }
      if (v === '[') { trimCurSpace(); cur += '['; continue; }
      if (v === ']') { trimCurSpace(); cur += ']'; continue; }
      if (v === '{') {
        if (curHasCode()) { const prev = prevSigTok(i); if (!(prev && prev.t === 'punct' && (prev.v === '(' || prev.v === '[' || prev.v === '.'))) cur += ' '; }
        cur += '{';
        const next = nextSig(i);
        if (next && next.v === '}') { cur += '}'; i++; const nx = nextSig(i); if (nx && nx.v !== ')' && nx.v !== ',' && nx.v !== ';' && nx.v !== ']') flush(); continue; }
        indent++; flush(); continue;
      }
      if (v === '}') {
        trimCurSpace();
        if (curHasCode()) flush();
        indent = Math.max(0, indent - 1);
        cur = pad() + '}';
        const next = nextSig(i);
        if (!next || ![';', ',', ')', ']', '.', 'else', 'catch', 'finally', 'while'].includes(next.v)) flush();
        continue;
      }
      if (v === ';') {
        trimCurSpace(); cur += ';';
        if (parens.length && parens[parens.length - 1]) cur += ' '; else flush();
        continue;
      }
      if (v === ',') { trimCurSpace(); cur += ', '; continue; }
      if (v === '.') { trimCurSpace(); cur += '.'; continue; }
      if (v === '?.') { trimCurSpace(); cur += '?.'; continue; }
      if (v === ':') { trimCurSpace(); cur += ': '; continue; }
      if (v === '++' || v === '--') { cur += v; continue; }
      if (v === '!' || v === '~') { if (curHasCode() && prevSigTok(i) && !(prevSigTok(i).t === 'punct' && ['(', '[', '{', ',', ':', '?', '=', '=>'].includes(prevSigTok(i).v))) cur += ' '; cur += v; continue; }
      // operators
      if (curHasCode()) cur += ' ';
      cur += v + ' ';
    }
    trimCurSpace();
    if (cur.trim()) lines.push(cur.replace(/[ \t]+$/g, ''));
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }
  function jsMinify(src) {
    const toks = tokenizeJS(src);
    let out = '';
    const wordRe = /[\w$\u0080-\uFFFF]/;
    const needSpace = (a, b) => {
      if (!a) return false;
      const x = a[a.length - 1], y = b[0];
      if (wordRe.test(x) && wordRe.test(y)) return true;
      if ((x === '+' && y === '+') || (x === '-' && y === '-')) return true;
      if (x === '/' && (y === '/' || y === '*')) return true;
      if (x === '<' && y === '!') return true;
      if (wordRe.test(x) && y === '/') return true;
      if (wordRe.test(x) && (y === '`' || y === '"' || y === "'")) return true;
      if ((x === '"' || x === "'" || x === '`') && wordRe.test(y)) return true;
      if (x === '.' && /[0-9]/.test(y)) return true;
      return false;
    };
    let prevWord = '';
    for (const tk of toks) {
      if (tk.t === 'blockcomment') { if (out && !/\s$/.test(out)) out += ' '; continue; }
      if (tk.t === 'linecomment') {
        if (out && !/\n$/.test(out)) out += (JS_RETURN_RISK.has(prevWord) ? '\n' : ' ');
        continue;
      }
      let v = tk.v;
      if (tk.t === 'str' || tk.t === 'regex') v = v.replace(/\r?\n/g, '');
      if (needSpace(out, v)) out += ' ';
      out += v;
      prevWord = tk.t === 'word' ? tk.v : '';
    }
    return out.replace(/\n+/g, '\n').replace(/[ \t]+\n/g, '\n').trim();
  }
  BT.jsfmt = function (root, ctx) {
    const SAMPLE = `// 计算购物车总价（示例）\nconst items = [\n  { name: 'Pixel Box', price: 39, qty: 2 },\n  { name: 'Lime Keycap', price: 12.5, qty: 1 }\n];\n\nfunction total(list, discount = 0) {\n  const sum = list.reduce((acc, item) => acc + item.price * item.qty, 0);\n  /* 检查折扣范围 */\n  const rate = Math.max(0, Math.min(1, discount));\n  return Math.round(sum * (1 - rate) * 100) / 100;\n}\n\nconst label = \`Total: \${total(items, 0.1)}\`;\nconst pattern = /price\\s*:\\s*\\d+/g;\nconsole.log(label, items.map((it) => it.name).join(' / '), pattern.test('price: 39'));`;
    K.textTransform(root, ctx, {
      prefix: 'jsf',
      inputLabel: 'JavaScript 代码', outputLabel: '格式化结果',
      tall: true,
      defaultInput: SAMPLE,
      placeholder: '粘贴 JavaScript 代码…',
      options: [
        { id: 'jsfMode', type: 'select', label: '处理方式', def: 'pretty', choices: [['pretty', '格式化（缩进换行）'], ['minify', '压缩为一行']] },
        { id: 'jsfIndent', type: 'select', label: '缩进', def: '2', choices: [['2', '2 空格'], ['4', '4 空格'], ['\t', 'Tab']] },
      ],
      sample: SAMPLE,
      run(input, o) {
        if (!input.trim()) return { out: '', outMeta: '' };
        try {
          const out = o.jsfMode === 'minify' ? jsMinify(input) : jsBeautify(input, o.jsfIndent === '\t' ? '\t' : ' '.repeat(Number(o.jsfIndent) || 2));
          // syntax sanity check via Function constructor (does not execute)
          try { new Function(out); } catch (e) { return { out, outMeta: o.jsfMode === 'minify' ? '已压缩（语法警告）' : '已格式化（语法警告）', error: '语法检查未通过：' + e.message + '（结果已输出，请检查原始代码）' }; }
          const inBytes = K.bytes(input).length, outBytes = K.bytes(out).length;
          const saved = inBytes ? Math.round((1 - outBytes / inBytes) * 100) : 0;
          return { out, outMeta: o.jsfMode === 'minify' ? 'JavaScript 压缩' : 'JavaScript 格式化', stats: [['输入字节', K.fmtBytes(inBytes)], ['输出字节', K.fmtBytes(outBytes)], ['体积变化', (saved >= 0 ? '减少 ' + saved + '%' : '增加 ' + Math.abs(saved) + '%')], ['输出行数', out.split('\n').length]], notice: '格式化与压缩基于词法分析，不会执行代码；复杂模板字符串或带注释的极端语法建议在测试后再用于生产。' };
        } catch (e) { return { out: '', error: '处理失败：' + (e.message || String(e)), outMeta: '' }; }
      },
    });
  };

  /* ======================================================================
     2. XML 格式化 / 校验
     ====================================================================== */
  function xmlEscapeText(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function xmlEscapeAttr(s) { return xmlEscapeText(s).replace(/"/g, '&quot;'); }
  function xmlPretty(doc, indentUnit) {
    function walk(node, depth) {
      if (node.nodeType === 3) {
        const t = node.nodeValue.replace(/\s+/g, ' ').trim();
        return t ? xmlEscapeText(t) : '';
      }
      if (node.nodeType === 4) return '<![CDATA[' + node.nodeValue + ']]>';
      if (node.nodeType === 8) return '<!--' + node.nodeValue + '-->';
      if (node.nodeType === 7) return '<?' + node.target + (node.data ? ' ' + node.data : '') + '?>';
      if (node.nodeType !== 1) return '';
      const attrs = Array.from(node.attributes || []).map((a) => ` ${a.name}="${xmlEscapeAttr(a.value)}"`).join('');
      const kids = Array.from(node.childNodes || []);
      if (!kids.length) return `<${node.tagName}${attrs}/>`;
      const onlyText = kids.every((k) => k.nodeType === 3 || k.nodeType === 4);
      if (onlyText) {
        const text = kids.map((k) => k.nodeType === 4 ? '<![CDATA[' + k.nodeValue + ']]>' : xmlEscapeText(k.nodeValue)).join('').replace(/\s+/g, ' ').trim();
        return `<${node.tagName}${attrs}>${text}</${node.tagName}>`;
      }
      const inner = kids.map((k) => walk(k, depth + 1)).filter((s) => s !== '').map((s) => indentUnit.repeat(depth + 1) + s).join('\n');
      return `<${node.tagName}${attrs}>\n${inner}\n${indentUnit.repeat(depth)}</${node.tagName}>`;
    }
    const decl = doc.xmlVersion ? `<?xml version="${doc.xmlVersion}" encoding="UTF-8"?>\n` : '';
    const body = Array.from(doc.childNodes).map((n) => walk(n, 0)).filter(Boolean).join('\n');
    return decl + body + '\n';
  }
  BT.xmlfmt = function (root, ctx) {
    const SAMPLE = '<?xml version="1.0" encoding="UTF-8"?>\n<catalog store="cfi.ccwu.cc"><book id="bk101" lang="zh"><title>CFI 百宝箱</title><author>Box</author><price currency="CNY">39.00</price><tags><tag>tools</tag><tag>pixel</tag></tags></book><!-- 一本示例书 --><book id="bk102" lang="en"><title>Lime Guide</title><price currency="USD">12.50</price></book></catalog>';
    K.textTransform(root, ctx, {
      prefix: 'xmlf',
      inputLabel: 'XML 内容', outputLabel: '输出结果',
      tall: true,
      defaultInput: SAMPLE,
      placeholder: '粘贴 XML 片段…',
      options: [
        { id: 'xmlfMode', type: 'select', label: '处理方式', def: 'pretty', choices: [['pretty', '格式化（缩进换行）'], ['minify', '压缩（去除多余空白）']] },
        { id: 'xmlfIndent', type: 'select', label: '缩进', def: '2', choices: [['2', '2 空格'], ['4', '4 空格'], ['\t', 'Tab']] },
      ],
      sample: SAMPLE,
      run(input, o) {
        if (!input.trim()) return { out: '', outMeta: '' };
        try {
          const doc = new DOMParser().parseFromString(input, 'application/xml');
          const pe = doc.getElementsByTagName('parsererror')[0];
          if (pe) throw new Error((pe.textContent || 'XML 语法错误').replace(/\s+/g, ' ').trim().slice(0, 180));
          const rootEl = doc.documentElement;
          if (!rootEl) throw new Error('没有找到根元素。');
          let out;
          if (o.xmlfMode === 'minify') {
            out = new XMLSerializer().serializeToString(doc).replace(/>\s+</g, '><').trim();
          } else {
            out = xmlPretty(doc, o.xmlfIndent === '\t' ? '\t' : ' '.repeat(Number(o.xmlfIndent) || 2));
          }
          const elements = doc.getElementsByTagName('*').length;
          const attrs = Array.from(doc.getElementsByTagName('*')).reduce((s, el) => s + el.attributes.length, 0);
          return { out, outMeta: o.xmlfMode === 'minify' ? 'XML 已压缩' : 'XML 已格式化', stats: [['元素数量', elements], ['属性数量', attrs], ['根元素', rootEl.tagName], ['输出字节', K.fmtBytes(K.bytes(out).length)]] };
        } catch (e) { return { out: '', error: e.message || 'XML 解析失败', outMeta: '' }; }
      },
    });
  };

  /* ======================================================================
     3. 代码行数统计
     ====================================================================== */
  const LOC_LANGS = {
    js: { name: 'JavaScript / TypeScript', line: ['//'], block: [['/*', '*/']] },
    python: { name: 'Python', line: ['#'], block: [] },
    html: { name: 'HTML / XML', line: [], block: [['<!--', '-->']] },
    css: { name: 'CSS / SCSS', line: ['//'], block: [['/*', '*/']] },
    go: { name: 'Go', line: ['//'], block: [['/*', '*/']] },
    java: { name: 'Java / C / C++', line: ['//'], block: [['/*', '*/']] },
    sh: { name: 'Shell / Bash', line: ['#'], block: [] },
    sql: { name: 'SQL', line: ['--'], block: [['/*', '*/']] },
    yaml: { name: 'YAML / TOML / INI', line: ['#', ';'], block: [] },
    md: { name: 'Markdown / 文本', line: [], block: [] },
  };
  function countLoc(text, lang) {
    const cfg = LOC_LANGS[lang] || LOC_LANGS.js;
    const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    let code = 0, comment = 0, blank = 0;
    let inBlock = null;
    lines.forEach((line) => {
      let i = 0, hasCode = false, hasComment = false;
      while (i < line.length) {
        if (inBlock) {
          const end = line.indexOf(inBlock, i);
          if (end < 0) { i = line.length; break; }
          i = end + inBlock.length; inBlock = null; continue;
        }
        const c = line[i];
        if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
        // strings
        if (c === '"' || c === "'" || c === '`') {
          const q = c; hasCode = true; i++;
          while (i < line.length) { if (line[i] === '\\') { i += 2; continue; } if (line[i] === q) { i++; break; } i++; }
          continue;
        }
        let matched = false;
        for (const b of cfg.block) {
          if (line.startsWith(b[0], i)) { inBlock = b[1]; hasComment = true; i += b[0].length; matched = true; break; }
        }
        if (matched) continue;
        for (const l of cfg.line) {
          if (line.startsWith(l, i)) { hasComment = true; i = line.length; matched = true; break; }
        }
        if (matched) break;
        hasCode = true; i++;
      }
      if (hasCode) code++; else if (hasComment) comment++; else if (!line.trim()) blank++; else comment++;
    });
    return { total: lines.length, code, comment, blank };
  }
  BT.loc = function (root, ctx) {
    const SAMPLE = `// 统计代码行数示例\nimport { readFile } from 'fs';\n\n/* 计算购物车总价\n   支持折扣 */\nexport function total(list, discount = 0) {\n  const rate = Math.max(0, Math.min(1, discount));\n  return list.reduce((sum, item) => sum + item.price * item.qty, 0) * (1 - rate);\n}\n\n// 导出入口\nconsole.log(total([], 0));`;
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="locLang">语言</label><select class="select select-sm" id="locLang">${Object.keys(LOC_LANGS).map((k) => `<option value="${k}"${k === 'js' ? ' selected' : ''}>${esc(LOC_LANGS[k].name)}</option>`).join('')}</select></div>
          <label class="switch" for="locUpload"><input type="file" id="locUpload" accept=".js,.ts,.tsx,.jsx,.py,.html,.htm,.xml,.css,.scss,.go,.java,.c,.h,.cpp,.sh,.sql,.yml,.yaml,.toml,.ini,.md,.txt" style="position:absolute;opacity:0;pointer-events:none"><span class="switch-track" aria-hidden="true"></span><span>上传代码文件</span></label>
        </div>
        <div class="field">
          <label class="field-label" for="locIn">代码内容 <span id="locInMeta"></span></label>
          <textarea class="textarea textarea-mono textarea-lg" id="locIn" placeholder="粘贴代码，或点击上方上传文件…" spellcheck="false">${esc(SAMPLE)}</textarea>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="locCopy">复制统计报告</button>
          <button class="btn btn-ghost btn-sm" type="button" id="locSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="locClear">清空</button>
        </div>
        <div class="stat-tiles" id="locStats"></div>
        <div class="alert alert-info" id="locNote">逐行扫描并跳过字符串里的注释符号；Markdown / 纯文本会把非空行都算作代码行。统计在本机完成，代码不会上传。</div>
      </div>`;
    const input = $('#locIn', root), langEl = $('#locLang', root), statsEl = $('#locStats', root);
    let lastReport = '';
    function run() {
      const r = countLoc(input.value, langEl.value);
      const nonBlank = r.total - r.blank;
      const ratio = nonBlank ? Math.round(r.code / nonBlank * 100) : 0;
      statsEl.innerHTML = K.statTiles([
        ['总行数', r.total, ''],
        ['代码行', r.code, ''],
        ['注释行', r.comment, ''],
        ['空行', r.blank, ''],
      ], 1);
      $('#locInMeta', root).textContent = `${K.fmtBytes(K.bytes(input.value).length)} · ${LOC_LANGS[langEl.value].name}`;
      lastReport = `总行数: ${r.total}\n代码行: ${r.code}\n注释行: ${r.comment}\n空行: ${r.blank}\n代码占比: ${ratio}%\n字符数: ${input.value.length}`;
    }
    input.addEventListener('input', K.debounce(run, 100));
    langEl.addEventListener('change', run);
    $('#locUpload', root).addEventListener('change', async () => {
      const f = $('#locUpload', root).files && $('#locUpload', root).files[0];
      if (!f) return;
      try {
        const text = await readTextFile(f);
        input.value = text;
        const ext = (f.name.split('.').pop() || '').toLowerCase();
        const map = { js: 'js', jsx: 'js', ts: 'js', tsx: 'js', mjs: 'js', cjs: 'js', py: 'python', html: 'html', htm: 'html', xml: 'html', svg: 'html', css: 'css', scss: 'css', less: 'css', go: 'go', java: 'java', c: 'java', h: 'java', cpp: 'java', cc: 'java', sh: 'sh', bash: 'sh', zsh: 'sh', sql: 'sql', yml: 'yaml', yaml: 'yaml', toml: 'yaml', ini: 'yaml', conf: 'yaml', md: 'md', txt: 'md' };
        if (map[ext]) { langEl.value = map[ext]; }
        run(); ctx.toast('已读取：' + f.name);
      } catch (e) { ctx.toast(e.message || '读取失败'); }
    });
    $('#locCopy', root).addEventListener('click', () => ctx.copy(lastReport, '统计报告已复制'));
    $('#locSample', root).addEventListener('click', () => { input.value = SAMPLE; langEl.value = 'js'; run(); });
    $('#locClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    run();
  };

  /* ======================================================================
     4. ULID 生成 / 解析
     ====================================================================== */
  const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  function cryptoBytes(n) { const b = new Uint8Array(n); crypto.getRandomValues(b); return b; }
  function encodeUlid(ms, randomBytes) {
    let rand = 0n;
    for (let i = 0; i < 10; i++) rand = (rand << 8n) | BigInt(randomBytes[i]);
    let v = (BigInt(Math.max(0, Math.floor(ms))) << 80n) | (rand & ((1n << 80n) - 1n));
    let out = '';
    for (let i = 0; i < 26; i++) { out = CROCKFORD[Number(v & 31n)] + out; v >>= 5n; }
    return out;
  }
  function decodeUlid(str) {
    const s = String(str || '').trim().toUpperCase().replace(/[ILO]/g, (c) => ({ I: '1', L: '1', O: '0' }[c]));
    if (!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(s)) throw new Error('不是合法的 ULID（应为 26 位 Crockford Base32 字符）。');
    let v = 0n;
    for (const ch of s) { const idx = CROCKFORD.indexOf(ch); if (idx < 0) throw new Error('包含无效字符：' + ch); v = (v << 5n) | BigInt(idx); }
    const ts = Number(v >> 80n);
    const rand = v & ((1n << 80n) - 1n);
    return { ms: ts, time: new Date(ts), randomHex: rand.toString(16).padStart(20, '0'), normalized: s };
  }
  BT.ulid = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="v27-grid-2">
          <div class="v27-stack">
            <div class="micro-label">生成 ULID</div>
            <div class="opt-bar">
              <div class="field opt-field"><label class="field-label" for="ulCount">生成数量</label><input class="input input-sm input-num" id="ulCount" type="number" min="1" max="100" value="5" style="width:82px"></div>
              <div class="field opt-field"><label class="field-label" for="ulTs">指定毫秒时间戳 <span>留空=当前</span></label><input class="input input-sm input-mono" id="ulTs" type="text" placeholder="例如 1700000000000" style="width:170px"></div>
              <div class="field opt-field"><label class="field-label" for="ulMono">单调递增</label><select class="select select-sm" id="ulMono"><option value="0" selected>关闭（每条随机）</option><option value="1">开启（同毫秒随机数 +1）</option></select></div>
            </div>
            <div class="v27-row">
              <button class="btn btn-primary" type="button" id="ulRun">生成 ULID</button>
              <button class="btn btn-ghost btn-sm" type="button" id="ulCopy">复制全部</button>
              <button class="btn btn-ghost btn-sm" type="button" id="ulDownload">下载 TXT</button>
            </div>
            <textarea class="textarea textarea-mono" id="ulOut" readonly rows="8" placeholder="点击生成，每条 ULID 占一行"></textarea>
            <div class="stat-tiles" id="ulStats"></div>
          </div>
          <div class="v27-stack">
            <div class="micro-label">解析 ULID</div>
            <div class="field">
              <label class="field-label" for="ulParseIn">粘贴一个 ULID <span>大小写不敏感</span></label>
              <input class="input input-mono" id="ulParseIn" type="text" placeholder="例如 01ARZ3NDEKTSV4RRFFQ69G5FAV" spellcheck="false">
            </div>
            <div class="v27-row"><button class="btn btn-secondary btn-sm" type="button" id="ulParse">解析时间与随机数</button></div>
            <div class="alert alert-error" id="ulError" hidden></div>
            <div id="ulParseOut"></div>
            <div class="alert alert-info">ULID = 48 位毫秒时间戳 + 80 位随机数，用 26 位 Crockford Base32 表示，按字典序排序即按时间排序。<br>示例：<code>01ARZ3NDEKTSV4RRFFQ69G5FAV</code></div>
          </div>
        </div>
      </div>`;
    const outEl = $('#ulOut', root), err = $('#ulError', root);
    let lastList = [];
    $('#ulRun', root).addEventListener('click', () => {
      try {
        const count = Math.max(1, Math.min(100, Math.floor(Number($('#ulCount', root).value) || 1)));
        const rawTs = $('#ulTs', root).value.trim();
        let ms = rawTs ? Number(rawTs) : Date.now();
        if (!Number.isFinite(ms) || ms < 0 || ms > 0xFFFFFFFFFFFF) throw new Error('时间戳必须是 0 到 281474976710655 之间的毫秒数。');
        const mono = $('#ulMono', root).value === '1';
        const list = [];
        let rand = cryptoBytes(10);
        let randBig = 0n; for (let i = 0; i < 10; i++) randBig = (randBig << 8n) | BigInt(rand[i]);
        for (let i = 0; i < count; i++) {
          const stamp = rawTs ? ms : Date.now();
          if (i > 0 && mono && (!rawTs || stamp === list.lastStamp)) {
            randBig = (randBig + 1n) & ((1n << 80n) - 1n);
            const rb = new Uint8Array(10); let tmp = randBig;
            for (let j = 9; j >= 0; j--) { rb[j] = Number(tmp & 255n); tmp >>= 8n; }
            rand = rb;
          } else if (i > 0 && !mono) rand = cryptoBytes(10);
          const id = encodeUlid(stamp, rand);
          list.push(id); list.lastStamp = stamp;
        }
        delete list.lastStamp;
        lastList = list;
        outEl.value = list.join('\n');
        $('#ulStats', root).innerHTML = K.statTiles([
          ['生成数量', list.length + ' 条', ''],
          ['长度', '26 字符', 'Crockford Base32'],
          ['时间戳', rawTs ? new Date(ms).toLocaleString('zh-CN') : '当前时间', ''],
          ['单调递增', mono ? '开启' : '关闭', ''],
        ], 0);
        err.hidden = true;
      } catch (e) { err.textContent = e.message || '生成失败'; err.hidden = false; }
    });
    $('#ulCopy', root).addEventListener('click', () => { if (!outEl.value) { ctx.toast('请先生成 ULID'); return; } ctx.copy(outEl.value, 'ULID 已复制'); });
    $('#ulDownload', root).addEventListener('click', () => { if (!outEl.value) { ctx.toast('请先生成 ULID'); return; } ctx.download('ulid.txt', outEl.value + '\n'); });
    function parse() {
      try {
        const info = decodeUlid($('#ulParseIn', root).value);
        err.hidden = true;
        $('#ulParseOut', root).innerHTML = K.kv([
          ['标准形式', info.normalized],
          ['毫秒时间戳', String(info.ms)],
          ['本地时间', info.time.toLocaleString('zh-CN', { hour12: false })],
          ['UTC 时间', info.time.toISOString()],
          ['随机部分 HEX', info.randomHex],
          ['时间部分（前 10 位）', info.normalized.slice(0, 10)],
        ], false);
      } catch (e) { $('#ulParseOut', root).innerHTML = ''; err.textContent = e.message; err.hidden = false; }
    }
    $('#ulParse', root).addEventListener('click', parse);
    $('#ulParseIn', root).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); parse(); } });
    $('#ulParseIn', root).value = '01ARZ3NDEKTSV4RRFFQ69G5FAV';
    parse();
    $('#ulRun', root).click();
  };

  /* ======================================================================
     5. JWT 签名生成器（HS256 / HS384 / HS512）
     ====================================================================== */
  function b64urlFromBytes(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlFromText(text) { return b64urlFromBytes(new TextEncoder().encode(text)); }
  BT.jwtsign = function (root, ctx) {
    const now = Math.floor(Date.now() / 1000);
    const samplePayload = JSON.stringify({ sub: '10086', name: 'CFI Box', role: 'admin', iat: now, exp: now + 3600 }, null, 2);
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="jwAlg">签名算法</label><select class="select select-sm" id="jwAlg"><option value="HS256" selected>HS256（HMAC-SHA256）</option><option value="HS384">HS384（HMAC-SHA384）</option><option value="HS512">HS512（HMAC-SHA512）</option></select></div>
          <label class="switch" for="jwAutoIat"><input type="checkbox" id="jwAutoIat" checked><span class="switch-track" aria-hidden="true"></span><span>自动写入 iat</span></label>
          <div class="field opt-field"><label class="field-label" for="jwExp">有效期（分钟） <span>0 = 不自动写 exp</span></label><input class="input input-sm input-num" id="jwExp" type="number" min="0" step="1" value="60" style="width:96px"></div>
        </div>
        <div class="io-2col">
          <div class="field">
            <label class="field-label" for="jwPayload">Payload（JSON 对象）</label>
            <textarea class="textarea textarea-mono textarea-lg" id="jwPayload" spellcheck="false" placeholder='{"sub":"10086","name":"Box"}'>${esc(samplePayload)}</textarea>
          </div>
          <div class="field">
            <label class="field-label" for="jwSecret">签名密钥（Secret） <span>只在当前页面内存中使用</span></label>
            <input class="input input-mono" id="jwSecret" type="text" placeholder="输入你的 HMAC 密钥" spellcheck="false" autocomplete="off" value="cfi-ccwu-cc-secret">
            <div class="field" style="margin-top:12px">
              <label class="field-label" for="jwOut">生成的 JWT</label>
              <textarea class="textarea textarea-mono" id="jwOut" readonly rows="7" placeholder="签名后的 JWT 会显示在这里"></textarea>
            </div>
          </div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="jwRun">签名并生成 JWT</button>
          <button class="btn btn-secondary btn-sm" type="button" id="jwCopy">复制 JWT</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jwSample">恢复示例</button>
        </div>
        <div class="alert alert-error" id="jwError" hidden></div>
        <div class="stat-tiles" id="jwStats" hidden></div>
        <div id="jwDecoded"></div>
        <p class="hint">使用浏览器 Web Crypto 的 HMAC 在本机完成签名，密钥和内容不会上传；仅用于开发调试，请勿在公共电脑输入生产密钥。</p>
      </div>`;
    const err = $('#jwError', root), out = $('#jwOut', root);
    $('#jwRun', root).addEventListener('click', async () => {
      dErr(err, ''); $('#jwDecoded', root).innerHTML = ''; $('#jwStats', root).hidden = true;
      try {
        const alg = $('#jwAlg', root).value;
        const secret = $('#jwSecret', root).value;
        if (!secret) throw new Error('请输入签名密钥（Secret）。');
        let payload;
        try { payload = JSON.parse($('#jwPayload', root).value); }
        catch (e) { throw new Error('Payload 不是合法 JSON：' + e.message); }
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Payload 必须是 JSON 对象（{ ... }）。');
        const nowSec = Math.floor(Date.now() / 1000);
        if ($('#jwAutoIat', root).checked && payload.iat == null) payload.iat = nowSec;
        const expMin = Number($('#jwExp', root).value);
        if (expMin > 0 && payload.exp == null) payload.exp = (Number(payload.iat) || nowSec) + Math.round(expMin * 60);
        const header = { alg: alg, typ: 'JWT' };
        const h64 = b64urlFromText(JSON.stringify(header));
        const p64 = b64urlFromText(JSON.stringify(payload));
        const data = h64 + '.' + p64;
        const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-' + alg.slice(2) }, false, ['sign']);
        const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
        const token = data + '.' + b64urlFromBytes(new Uint8Array(sig));
        out.value = token;
        $('#jwStats', root).hidden = false;
        $('#jwStats', root).innerHTML = K.statTiles([
          ['算法', alg, ''],
          ['Token 长度', token.length + ' 字符', ''],
          ['签发时间', payload.iat ? new Date(payload.iat * 1000).toLocaleString('zh-CN') : '未设置', ''],
          ['过期时间', payload.exp ? new Date(payload.exp * 1000).toLocaleString('zh-CN') : '未设置', ''],
        ], 0);
        $('#jwDecoded', root).innerHTML = `<div class="v27-grid-2" style="margin-top:12px"><div><div class="micro-label">HEADER</div><pre class="v27-pre">${esc(JSON.stringify(header, null, 2))}</pre></div><div><div class="micro-label">PAYLOAD</div><pre class="v27-pre">${esc(JSON.stringify(payload, null, 2))}</pre></div></div>`;
        ctx.toast('JWT 已生成');
      } catch (e) { out.value = ''; dErr(err, e.message || 'JWT 生成失败。'); }
    });
    $('#jwCopy', root).addEventListener('click', () => { if (!out.value) { ctx.toast('请先生成 JWT'); return; } ctx.copy(out.value, 'JWT 已复制'); });
    $('#jwSample', root).addEventListener('click', () => {
      const n = Math.floor(Date.now() / 1000);
      $('#jwPayload', root).value = JSON.stringify({ sub: '10086', name: 'CFI Box', role: 'admin', iat: n, exp: n + 3600 }, null, 2);
      $('#jwAlg', root).value = 'HS256'; $('#jwExp', root).value = '60';
      $('#jwRun', root).click();
    });
    $('#jwRun', root).click();
  };

  /* ======================================================================
     6. HTML 实时预览
     ====================================================================== */
  BT.htmlpreview = function (root, ctx) {
    const SAMPLE = `<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>cfi.ccwu.cc 预览</title>\n<style>\n  body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; margin: 0; padding: 32px; background: #F4F5F3; color: #111; }\n  .card { max-width: 520px; margin: 0 auto; border: 1px solid #111; border-radius: 16px; background: #fff; padding: 24px; }\n  .tag { display: inline-block; background: #D4FF33; border: 1px solid #111; border-radius: 999px; padding: 2px 10px; font-size: 12px; font-weight: 700; }\n  h1 { font-size: 28px; line-height: 1.15; margin: 14px 0 10px; }\n  button { border: 1px solid #111; background: #111; color: #fff; border-radius: 999px; padding: 8px 16px; cursor: pointer; }\n  button:hover { background: #D4FF33; color: #111; }\n</style>\n</head>\n<body>\n  <div class="card">\n    <span class="tag">LIVE PREVIEW</span>\n    <h1>打开百宝箱，顺手解决小麻烦</h1>\n    <p>修改左侧 HTML / CSS / JS，右侧会跟着刷新。</p>\n    <button id="btn">点我计数：<span id="n">0</span></button>\n  </div>\n  <script>\n    let n = 0;\n    document.getElementById('btn').addEventListener('click', () => {\n      document.getElementById('n').textContent = ++n;\n    });\n  <\/script>\n</body>\n</html>`;
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="chip-row" id="hpWidths" role="group" aria-label="预览宽度">
            <button class="chip is-active" type="button" data-w="100%">自适应</button>
            <button class="chip" type="button" data-w="1024px">桌面 1024</button>
            <button class="chip" type="button" data-w="768px">平板 768</button>
            <button class="chip" type="button" data-w="390px">手机 390</button>
          </div>
          <label class="switch" for="hpAuto"><input type="checkbox" id="hpAuto" checked><span class="switch-track" aria-hidden="true"></span><span>输入时自动刷新</span></label>
        </div>
        <div class="hp-layout">
          <div class="field">
            <label class="field-label" for="hpIn">HTML 代码 <span id="hpMeta"></span></label>
            <textarea class="textarea textarea-mono textarea-lg" id="hpIn" spellcheck="false">${esc(SAMPLE)}</textarea>
            <div class="panel-actions">
              <button class="btn btn-primary btn-sm" type="button" id="hpRun">刷新预览</button>
              <button class="btn btn-ghost btn-sm" type="button" id="hpCopy">复制代码</button>
              <button class="btn btn-ghost btn-sm" type="button" id="hpDownload">下载 HTML</button>
              <button class="btn btn-ghost btn-sm" type="button" id="hpSample">载入示例</button>
              <button class="btn btn-ghost btn-sm" type="button" id="hpClear">清空</button>
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="hpFrame">实时预览 <span>沙箱 iframe 隔离运行</span></label>
            <div class="hp-stage" id="hpStage"><iframe id="hpFrame" title="HTML 预览" sandbox="allow-scripts allow-modals allow-forms allow-popups"></iframe></div>
          </div>
        </div>
        <p class="hint">代码在带 sandbox 的 iframe 中运行，无法访问本站页面与 localStorage；外部网络资源能否加载取决于目标站点是否允许。建议只预览自己信任的 HTML。</p>
      </div>`;
    const input = $('#hpIn', root), frame = $('#hpFrame', root), stage = $('#hpStage', root), meta = $('#hpMeta', root);
    let timer = 0;
    function sync() {
      frame.srcdoc = input.value;
      meta.textContent = `${K.fmtBytes(K.bytes(input.value).length)} · ${input.value.split('\n').length} 行`;
    }
    function schedule() { window.clearTimeout(timer); timer = window.setTimeout(sync, 280); }
    input.addEventListener('input', () => { if ($('#hpAuto', root).checked) schedule(); });
    $('#hpRun', root).addEventListener('click', () => { sync(); ctx.toast('预览已刷新'); });
    $('#hpCopy', root).addEventListener('click', () => ctx.copy(input.value, 'HTML 代码已复制'));
    $('#hpDownload', root).addEventListener('click', () => ctx.download('box-preview.html', input.value, 'text/html;charset=utf-8'));
    $('#hpSample', root).addEventListener('click', () => { input.value = SAMPLE; sync(); });
    $('#hpClear', root).addEventListener('click', () => { input.value = ''; sync(); input.focus(); });
    $('#hpWidths', root).addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-w]') : null;
      if (!b) return;
      $$('[data-w]', root).forEach((x) => x.classList.toggle('is-active', x === b));
      stage.style.maxWidth = b.dataset.w;
      stage.style.margin = b.dataset.w === '100%' ? '0' : '0 auto';
    });
    sync();
  };
})();