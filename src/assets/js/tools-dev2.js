/* Dev Box (part 1): xmljson/sqlfmt/jsonpath/mock/json2ts/htmlfmt/cssfmt/
   jsondiff/envparse/hello/jsfmt/jsonschema/metachecker. Own implementation. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  function parseJSON(text, label) {
    if (!String(text || '').trim()) throw new Error((label || 'JSON') + ' 为空，请先输入内容');
    try { return JSON.parse(text); }
    catch (e) { throw new Error((label || 'JSON') + ' 解析失败：' + e.message); }
  }
  const pretty = (v) => JSON.stringify(v, null, 2);
  function makePane(T, label, control) {
    return T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: label }), control]);
  }
  function toolbar(T, items, meta) {
    return T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, items), meta || null]);
  }
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  function typeName(v) {
    if (v === null) return 'null';
    if (Array.isArray(v)) return 'array';
    return typeof v;
  }
  function shortVal(v, max) {
    let s;
    try { s = JSON.stringify(v); } catch (e) { s = String(v); }
    if (s === undefined) s = String(v);
    max = max || 120;
    return s.length > max ? s.slice(0, max) + '…' : s;
  }

  /* ---------------- xmljson ---------------- */
  window.BOX_TOOLS['xmljson'] = function (root, T) {
    const dir = T.seg([['x2j', 'XML → JSON'], ['j2x', 'JSON → XML']], 'x2j', () => run());
    const rootName = T.input('text', '根元素名', 'root');
    const coerce = T.checkbox('推断数字 / 布尔值', true);
    const exXml = '<book id="bk101" lang="zh">\n  <title>三体</title>\n  <author>刘慈欣</author>\n  <price currency="CNY">23.00</price>\n  <tags><tag>科幻</tag><tag>小说</tag></tags>\n  <inStock>true</inStock>\n</book>';
    const exJson = pretty({ book: { '@id': 'bk101', title: '三体', price: { '@currency': 'CNY', '#text': 23 }, tags: { tag: ['科幻', '小说'] } } });

    function coerceVal(s) {
      if (!coerce.box.checked) return s;
      if (/^-?\d+$/.test(s)) return parseInt(s, 10);
      if (/^-?\d*\.\d+([eE][+-]?\d+)?$/.test(s)) return parseFloat(s);
      if (s === 'true') return true;
      if (s === 'false') return false;
      if (s === 'null') return null;
      return s;
    }
    function elemToObj(el) {
      const obj = {};
      for (let i = 0; i < el.attributes.length; i++) {
        const a = el.attributes[i];
        obj['@' + a.name] = coerceVal(a.value);
      }
      let text = '';
      const kids = {};
      for (let i = 0; i < el.childNodes.length; i++) {
        const n = el.childNodes[i];
        if (n.nodeType === 3 || n.nodeType === 4) text += n.nodeValue;
        else if (n.nodeType === 1) {
          const v = elemToObj(n);
          if (kids[n.nodeName] === undefined) kids[n.nodeName] = v;
          else if (Array.isArray(kids[n.nodeName])) kids[n.nodeName].push(v);
          else kids[n.nodeName] = [kids[n.nodeName], v];
        }
      }
      Object.assign(obj, kids);
      text = text.trim();
      if (!Object.keys(obj).length) return text === '' ? null : coerceVal(text);
      if (text !== '') obj['#text'] = coerceVal(text);
      return obj;
    }
    function xmlToJson(src) {
      const doc = new DOMParser().parseFromString(src, 'application/xml');
      const err = doc.querySelector('parsererror');
      if (err) throw new Error('XML 解析失败：' + err.textContent.replace(/\s+/g, ' ').slice(0, 200));
      if (!doc.documentElement) throw new Error('XML 没有根元素');
      const out = {};
      out[doc.documentElement.nodeName] = elemToObj(doc.documentElement);
      return pretty(out);
    }
    const escXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const escAttr = (s) => escXml(s).replace(/"/g, '&quot;');
    function nodeToXml(name, val, depth) {
      const pad = '  '.repeat(depth);
      if (Array.isArray(val)) return val.map((v) => nodeToXml(name, v, depth)).join('\n');
      if (!isObj(val)) {
        if (val === null || val === undefined) return pad + '<' + name + '/>';
        return pad + '<' + name + '>' + escXml(val) + '</' + name + '>';
      }
      let attrs = '', text = null;
      const children = [];
      Object.keys(val).forEach((k) => {
        if (k[0] === '@') attrs += ' ' + k.slice(1) + '="' + escAttr(val[k]) + '"';
        else if (k === '#text') text = val[k];
        else children.push([k, val[k]]);
      });
      if (!children.length) {
        if (text === null || text === '') return pad + '<' + name + attrs + '/>';
        return pad + '<' + name + attrs + '>' + escXml(text) + '</' + name + '>';
      }
      let s = pad + '<' + name + attrs + '>\n';
      if (text !== null && text !== '') s += pad + '  ' + escXml(text) + '\n';
      s += children.map(([k, v]) => nodeToXml(k, v, depth + 1)).join('\n');
      s += '\n' + pad + '</' + name + '>';
      return s;
    }
    function jsonToXml(src) {
      const data = parseJSON(src, 'JSON');
      let body;
      if (isObj(data) && Object.keys(data).length === 1) {
        const k = Object.keys(data)[0];
        body = nodeToXml(k, data[k], 0);
      } else {
        const rn = (rootName.value || 'root').trim() || 'root';
        if (!/^[A-Za-z_][\w.-]*$/.test(rn)) throw new Error('根元素名不合法：' + rn);
        body = nodeToXml(rn, data, 0);
      }
      return '<?xml version="1.0" encoding="UTF-8"?>\n' + body;
    }
    const tool = T.ioTool(root, {
      inLabel: '输入', outLabel: '输出', rows: 14,
      placeholder: '粘贴 XML 或 JSON…',
      actions: [dir, T.field('根元素名（JSON→XML 且多键时用）', rootName), coerce],
      transform: (src) => {
        if (!src.trim()) return '';
        return dir.get() === 'x2j' ? xmlToJson(src) : jsonToXml(src);
      },
      meta: (i, o) => o ? '输出 ' + o.length + ' 字符' : '',
    });
    const run = tool.run;
    // 示例按钮按方向切换内容
    const exBtn = T.btn('填入对应示例', 'btn-ghost btn-sm', () => {
      tool.inp.value = dir.get() === 'x2j' ? exXml : exJson; run();
    });
    root.querySelector('.tool-toolbar .row').appendChild(exBtn);
    T.onInput([rootName, coerce], run);
    tool.inp.value = exXml; run();
    root.appendChild(T.h('p', { class: 'hint', text: '约定：属性加 @ 前缀，混合文本节点用 #text，同名子元素合并为数组；JSON 转回 XML 时按同一约定还原。' }));
  };

  /* ---------------- sqlfmt ---------------- */
  window.BOX_TOOLS['sqlfmt'] = function (root, T) {
    const mode = T.seg([['fmt', '格式化'], ['min', '压缩']], 'fmt', () => tool.run());
    const upper = T.checkbox('关键字大写', true);
    const indentSel = T.select([['2', '缩进 2 空格'], ['4', '缩进 4 空格'], ['\t', '缩进 Tab']], '2');
    const KEYWORDS = new Set(('select from where group order by having limit offset join inner left right full outer cross on and or not in is null like between exists case when then else end union all distinct as asc desc insert into values update set delete create table primary key foreign references alter drop index view if exists returning with recursive over partition row_number count sum avg min max coalesce cast').split(' '));
    const NEWLINE = new Set(['from', 'where', 'group', 'order', 'having', 'limit', 'offset', 'join', 'inner', 'left', 'right', 'full', 'cross', 'union', 'values', 'set', 'returning', 'window']);
    function tokenize(sql) {
      const toks = [];
      let i = 0;
      while (i < sql.length) {
        const c = sql[i];
        if (/\s/.test(c)) { i++; continue; }
        if (sql.startsWith('--', i)) { let j = sql.indexOf('\n', i); if (j < 0) j = sql.length; toks.push({ t: 'comment', v: sql.slice(i, j) }); i = j; continue; }
        if (sql.startsWith('/*', i)) { let j = sql.indexOf('*/', i + 2); j = j < 0 ? sql.length : j + 2; toks.push({ t: 'comment', v: sql.slice(i, j) }); i = j; continue; }
        if (c === "'" || c === '"' || c === '`') {
          let j = i + 1;
          while (j < sql.length) { if (sql[j] === c) { if (sql[j + 1] === c) { j += 2; continue; } j++; break; } if (sql[j] === '\\') j++; j++; }
          toks.push({ t: 'str', v: sql.slice(i, j) }); i = j; continue;
        }
        if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(sql[i + 1] || ''))) {
          let j = i; while (j < sql.length && /[0-9a-fA-FxX._eE+-]/.test(sql[j])) { if ((sql[j] === '+' || sql[j] === '-') && !/[eE]/.test(sql[j - 1])) break; j++; }
          toks.push({ t: 'num', v: sql.slice(i, j) }); i = j; continue;
        }
        if (/[A-Za-z_\u0080-\uffff]/.test(c)) {
          let j = i; while (j < sql.length && /[\w$\u0080-\uffff]/.test(sql[j])) j++;
          toks.push({ t: 'word', v: sql.slice(i, j) }); i = j; continue;
        }
        const two = sql.slice(i, i + 2);
        if (['<=', '>=', '<>', '!=', '||', '::', ':='].includes(two)) { toks.push({ t: 'sym', v: two }); i += 2; continue; }
        toks.push({ t: 'sym', v: c }); i++;
      }
      return toks;
    }
    function kw(v) { return upper.box.checked ? v.toUpperCase() : v.toLowerCase(); }
    function format(sql) {
      const toks = tokenize(sql);
      const ind = indentSel.value === '\t' ? '\t' : ' '.repeat(parseInt(indentSel.value, 10));
      let out = '', depth = 0, lineStart = true;
      const newline = (extra) => { out = out.replace(/[ \t]+$/, ''); out += '\n' + ind.repeat(Math.max(0, depth + (extra || 0))); lineStart = true; };
      const put = (s, spaceBefore) => {
        if (!lineStart && spaceBefore) out += ' ';
        out += s; lineStart = false;
      };
      toks.forEach((tok, idx) => {
        const prev = toks[idx - 1];
        const low = tok.t === 'word' ? tok.v.toLowerCase() : '';
        const prevLow = prev && prev.t === 'word' ? prev.v.toLowerCase() : '';
        if (tok.t === 'comment') { if (!lineStart) newline(0); put(tok.v, false); newline(0); return; }
        if (tok.v === '(') { const fnNames = ['count', 'sum', 'avg', 'min', 'max', 'coalesce', 'cast', 'row_number']; put('(', prev && prev.t === 'word' && (!KEYWORDS.has(prevLow) || fnNames.includes(prevLow)) ? false : !!prev && prev.v !== '('); depth++; return; }
        if (tok.v === ')') { depth = Math.max(0, depth - 1); put(')', false); return; }
        if (tok.v === ',') { put(',', false); if (depth === 0) newline(1); else put('', true); return; }
        if (tok.v === ';') { put(';', false); out += '\n\n'; lineStart = true; return; }
        if (tok.v === '.') { put('.', false); return; }
        if (prev && prev.v === '.') { put(tok.t === 'word' && KEYWORDS.has(low) ? kw(tok.v) : tok.v, false); return; }
        if (tok.t === 'word' && NEWLINE.has(low) && !(low === 'set' && prevLow !== 'update') && !(low === 'join' && ['left', 'right', 'full', 'inner', 'cross', 'outer'].includes(prevLow)) && idx > 0) {
          // GROUP/ORDER 后跟 BY 时整体换行；BY 本身不换
          newline(0); put(kw(tok.v), false); return;
        }
        if (tok.t === 'word' && (low === 'and' || low === 'or') && depth === 0) { newline(1); put(kw(tok.v), false); return; }
        if (tok.t === 'word' && low === 'on' && depth === 0) { newline(1); put(kw(tok.v), false); return; }
        const val = tok.t === 'word' && KEYWORDS.has(low) ? kw(tok.v) : tok.v;
        put(val, !!prev && prev.v !== '(');
      });
      return out.replace(/\n{3,}/g, '\n\n').trim();
    }
    function compress(sql) {
      const toks = tokenize(sql).filter((t) => t.t !== 'comment');
      let out = '';
      toks.forEach((tok, idx) => {
        const prev = toks[idx - 1];
        const low = tok.t === 'word' ? tok.v.toLowerCase() : '';
        const val = tok.t === 'word' && KEYWORDS.has(low) ? kw(tok.v) : tok.v;
        if (prev) {
          const needSpace = /[\w$'"]$/.test(prev.v) && /^[\w$'"]/.test(val);
          if (needSpace) out += ' ';
        }
        out += val;
      });
      return out.trim();
    }
    const tool = T.ioTool(root, {
      rows: 12, inLabel: 'SQL 输入', outLabel: '结果',
      placeholder: '粘贴 SQL 语句…',
      actions: [mode, upper, indentSel],
      transform: (src) => !src.trim() ? '' : (mode.get() === 'fmt' ? format(src) : compress(src)),
      meta: (i, o) => o ? i.length + ' → ' + o.length + ' 字符' : '',
      example: "select u.id,u.name,count(o.id) as orders from users u left join orders o on o.user_id=u.id where u.status='active' and u.created_at>='2026-01-01' group by u.id,u.name having count(o.id)>3 order by orders desc limit 20;",
      prefillExample: true,
    });
    T.onInput([upper, indentSel], tool.run);
    root.appendChild(T.h('p', { class: 'hint', text: '字符串与注释内容原样保护；压缩模式会移除注释。格式化按子句换行，复杂嵌套子查询建议再人工微调。' }));
  };

  /* ---------------- jsonpath ---------------- */
  window.BOX_TOOLS['jsonpath'] = function (root, T) {
    const expr = T.input('text', '例如 $.store.book[*].title', '$.store.book[?(@.price < 30)].title');
    const example = pretty({
      store: {
        book: [
          { category: 'reference', author: 'Nigel Rees', title: 'Sayings of the Century', price: 8.95 },
          { category: 'fiction', author: 'Evelyn Waugh', title: 'Sword of Honour', price: 12.99 },
          { category: 'fiction', author: '刘慈欣', title: '三体', price: 23.0 },
          { category: 'fiction', author: 'J. R. R. Tolkien', title: 'The Lord of the Rings', price: 22.99 },
        ],
        bicycle: { color: 'red', price: 399 },
      },
      expensive: 10,
    });
    function parseExpr(e) {
      e = e.trim();
      if (!e.startsWith('$')) throw new Error('表达式须以 $ 开头');
      const steps = [];
      let i = 1;
      while (i < e.length) {
        if (e.startsWith('..', i)) {
          i += 2;
          if (e[i] === '*') { steps.push({ k: 'deepAll' }); i++; }
          else if (e[i] === '[') { const seg = readBracket(e, i); steps.push({ k: 'deepBracket', inner: seg.inner }); i = seg.end; }
          else { const m = /^[A-Za-z_$][\w$]*/.exec(e.slice(i)); if (!m) throw new Error('.. 后缺少键名（位置 ' + i + '）'); steps.push({ k: 'deepKey', key: m[0] }); i += m[0].length; }
        } else if (e[i] === '.') {
          i++;
          if (e[i] === '*') { steps.push({ k: 'wild' }); i++; }
          else { const m = /^[A-Za-z_$][\w$-]*/.exec(e.slice(i)); if (!m) throw new Error('. 后缺少键名（位置 ' + i + '）'); steps.push({ k: 'key', key: m[0] }); i += m[0].length; }
        } else if (e[i] === '[') {
          const seg = readBracket(e, i); steps.push({ k: 'bracket', inner: seg.inner }); i = seg.end;
        } else throw new Error('无法识别的字符「' + e[i] + '」（位置 ' + i + '）');
      }
      return steps;
    }
    function readBracket(e, i) {
      let depth = 0, inStr = null;
      for (let j = i; j < e.length; j++) {
        const c = e[j];
        if (inStr) { if (c === inStr && e[j - 1] !== '\\') inStr = null; continue; }
        if (c === "'" || c === '"') inStr = c;
        else if (c === '[') depth++;
        else if (c === ']') { depth--; if (depth === 0) return { inner: e.slice(i + 1, j).trim(), end: j + 1 }; }
      }
      throw new Error('方括号未闭合');
    }
    function collectDeep(v, out) {
      out.push(v);
      if (Array.isArray(v)) v.forEach((x) => collectDeep(x, out));
      else if (isObj(v)) Object.values(v).forEach((x) => collectDeep(x, out));
    }
    function parseLiteral(s) {
      s = s.trim();
      if (/^'.*'$/.test(s) || /^".*"$/.test(s)) return s.slice(1, -1);
      if (s === 'true') return true;
      if (s === 'false') return false;
      if (s === 'null') return null;
      const n = Number(s);
      if (!Number.isNaN(n) && s !== '') return n;
      throw new Error('过滤表达式字面量不合法：' + s);
    }
    function evalFilter(item, cond) {
      // 支持 @.a.b OP literal / @.a 存在性 / @ OP literal，OP: == != > >= < <= =~
      const m = /^@((?:\.[A-Za-z_$][\w$]*|\[\d+\])*)\s*(==|!=|>=|<=|>|<|=~)?\s*(.*)$/.exec(cond.trim());
      if (!m) throw new Error('过滤表达式不合法：?(' + cond + ')');
      let cur = item;
      const path = m[1];
      if (path) {
        const parts = path.match(/\.[A-Za-z_$][\w$]*|\[\d+\]/g) || [];
        for (const p of parts) {
          if (cur == null) return false;
          cur = p[0] === '.' ? cur[p.slice(1)] : cur[parseInt(p.slice(1, -1), 10)];
        }
      }
      if (!m[2]) return cur !== undefined;
      const lit = parseLiteral(m[3]);
      switch (m[2]) {
        case '==': return cur === lit;
        case '!=': return cur !== lit;
        case '>': return cur > lit;
        case '>=': return cur >= lit;
        case '<': return cur < lit;
        case '<=': return cur <= lit;
        case '=~': return typeof cur === 'string' && new RegExp(String(lit)).test(cur);
      }
      return false;
    }
    function applyBracket(values, inner) {
      const out = [];
      const pushVal = (v) => { if (v !== undefined) out.push(v); };
      if (inner === '*') {
        values.forEach((v) => {
          if (Array.isArray(v)) v.forEach(pushVal);
          else if (isObj(v)) Object.values(v).forEach(pushVal);
        });
        return out;
      }
      if (inner.startsWith('?(') && inner.endsWith(')')) {
        const cond = inner.slice(2, -1);
        values.forEach((v) => {
          const items = Array.isArray(v) ? v : (isObj(v) ? Object.values(v) : []);
          items.forEach((it) => { if (evalFilter(it, cond)) out.push(it); });
        });
        return out;
      }
      if (/^-?\d*\s*:\s*-?\d*(\s*:\s*-?\d+)?$/.test(inner)) {
        const [a, b, s] = inner.split(':').map((x) => x.trim() === '' ? null : parseInt(x, 10));
        values.forEach((v) => {
          if (!Array.isArray(v)) return;
          const step = s == null ? 1 : s;
          if (step === 0) throw new Error('切片步长不能为 0');
          const len = v.length;
          const norm = (x, def) => x == null ? def : (x < 0 ? Math.max(len + x, step > 0 ? 0 : -1) : Math.min(x, step > 0 ? len : len - 1));
          let start = norm(a, step > 0 ? 0 : len - 1);
          let end = norm(b, step > 0 ? len : -1);
          for (let idx = start; step > 0 ? idx < end : idx > end; idx += step) pushVal(v[idx]);
        });
        return out;
      }
      // 索引 / 键 / 联合
      const parts = splitUnion(inner);
      values.forEach((v) => {
        parts.forEach((p) => {
          p = p.trim();
          if (/^-?\d+$/.test(p)) {
            if (Array.isArray(v)) { const idx = parseInt(p, 10); pushVal(v[idx < 0 ? v.length + idx : idx]); }
          } else if (/^'.*'$/.test(p) || /^".*"$/.test(p)) {
            const key = p.slice(1, -1);
            if (isObj(v)) pushVal(v[key]);
          } else throw new Error('方括号内容不合法：[' + inner + ']');
        });
      });
      return out;
    }
    function splitUnion(s) {
      const parts = []; let cur = '', inStr = null;
      for (const c of s) {
        if (inStr) { cur += c; if (c === inStr) inStr = null; continue; }
        if (c === "'" || c === '"') { inStr = c; cur += c; continue; }
        if (c === ',') { parts.push(cur); cur = ''; continue; }
        cur += c;
      }
      parts.push(cur);
      return parts;
    }
    function query(data, e) {
      const steps = parseExpr(e);
      let values = [data];
      let multi = false;
      steps.forEach((st) => {
        if (st.k === 'key') {
          const out = [];
          values.forEach((v) => { if (isObj(v) && v[st.key] !== undefined) out.push(v[st.key]); });
          values = out;
        } else if (st.k === 'wild') {
          multi = true;
          values = applyBracket(values, '*');
        } else if (st.k === 'bracket') {
          if (st.inner === '*' || st.inner.startsWith('?(') || st.inner.includes(':') || st.inner.includes(',')) multi = true;
          values = applyBracket(values, st.inner);
        } else if (st.k === 'deepKey') {
          multi = true;
          const all = []; values.forEach((v) => collectDeep(v, all));
          values = all.filter((v) => isObj(v) && v[st.key] !== undefined).map((v) => v[st.key]);
        } else if (st.k === 'deepAll') {
          multi = true;
          const all = []; values.forEach((v) => collectDeep(v, all));
          values = all.slice(1);
        } else if (st.k === 'deepBracket') {
          multi = true;
          const all = []; values.forEach((v) => collectDeep(v, all));
          values = applyBracket(all, st.inner);
        }
      });
      return { values, multi };
    }
    const tool = T.ioTool(root, {
      rows: 14, inLabel: 'JSON 数据', outLabel: '查询结果',
      placeholder: '粘贴 JSON…',
      actions: [T.field('JSONPath 表达式', expr)],
      transform: (src) => {
        const data = parseJSON(src, 'JSON');
        const { values, multi } = query(data, expr.value);
        if (!values.length) return '（无匹配结果）';
        return pretty(multi || values.length !== 1 ? values : values[0]);
      },
      meta: () => '',
      example, prefillExample: true,
    });
    T.onInput([expr], tool.run);
    const chips = ['$.store.book[*].author', '$..price', '$.store.book[0:2].title', "$.store.book[?(@.category == 'fiction')].title", '$.store.*', '$..book[2]'];
    root.appendChild(T.h('div', { class: 'row wrap' }, chips.map((c) =>
      T.h('button', { class: 'chip', type: 'button', onclick: () => { expr.value = c; tool.run(); } }, c))));
    root.appendChild(T.h('p', { class: 'hint', text: '支持 $、.键、[索引]、[*] 通配、..递归下降、[a:b:步长] 切片、[\'a\',\'b\'] 联合、[?(@.字段 运算符 值)] 过滤（== != > >= < <= =~ 正则匹配）。' }));
  };

  /* ---------------- mock ---------------- */
  window.BOX_TOOLS['mock'] = function (root, T) {
    const FIELDS = [
      ['id', '自增 ID'], ['name', '姓名'], ['email', '邮箱'], ['phone', '手机号'],
      ['address', '地址'], ['company', '公司'], ['date', '日期'], ['uuid', 'UUID'],
      ['age', '年龄'], ['gender', '性别'], ['url', '网址'], ['ip', 'IP 地址'],
      ['price', '金额'], ['active', '布尔值'],
    ];
    const checks = {};
    const checkRow = T.h('div', { class: 'row wrap' }, FIELDS.map(([k, label]) => {
      const c = T.checkbox(label, ['id', 'name', 'email', 'phone', 'address', 'company', 'date'].includes(k));
      checks[k] = c;
      return c;
    }));
    const count = T.input('number', '条数', '10');
    count.min = '1'; count.max = '1000';
    const fmt = T.seg([['json', 'JSON'], ['csv', 'CSV']], 'json', () => gen());
    const out = T.textarea('生成结果…', 16); out.readOnly = true;
    const err = T.errorBox();
    const meta = T.h('span', { class: 'hint' });

    const SURNAMES = '王李张刘陈杨黄赵周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金陆郝孔白崔康毛邱秦江史顾侯邵孟龙万段雷钱汤尹黎易常武莫贺赖龚文'.split('');
    const GIVEN = ['伟', '芳', '娜', '敏', '静', '磊', '洋', '艳', '勇', '杰', '涛', '明', '超', '雪', '晨', '子涵', '雨泽', '欣怡', '浩然', '一诺', '思远', '嘉琪', '文博', '晓彤', '天宇', '若曦', '俊杰', '美玲', '建国', '秀英', '子墨', '语桐', '宇航', '可馨', '博文', '诗涵'];
    const CITIES = [['北京市', '朝阳区'], ['上海市', '浦东新区'], ['广东省深圳市', '南山区'], ['广东省广州市', '天河区'], ['浙江省杭州市', '西湖区'], ['四川省成都市', '武侯区'], ['江苏省南京市', '鼓楼区'], ['湖北省武汉市', '江汉区'], ['陕西省西安市', '雁塔区'], ['湖南省长沙市', '岳麓区'], ['福建省厦门市', '思明区'], ['山东省青岛市', '市南区']];
    const ROADS = ['中山路', '人民路', '解放大道', '科技园路', '滨江路', '幸福街', '建设路', '和平路', '文化路', '创业大道'];
    const COMPANIES = ['云启', '星野', '蓝桥', '恒信', '启明', '澜江', '拾光', '青禾', '远山', '明州', '云杉', '栖迟'];
    const COMPANY_SUFFIX = ['科技有限公司', '信息技术有限公司', '网络科技有限公司', '数据服务有限公司', '智能科技有限公司'];
    const DOMAINS = ['example.com', 'example.cn', 'test.dev', 'mail.example.org'];
    function rnd(max) {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return a[0] % max;
    }
    const pick = (arr) => arr[rnd(arr.length)];
    function uuid() {
      const b = new Uint8Array(16); crypto.getRandomValues(b);
      b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
      const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
      return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
    }
    function genRow(i) {
      const name = pick(SURNAMES) + pick(GIVEN);
      const row = {};
      FIELDS.forEach(([k]) => {
        if (!checks[k].box.checked) return;
        switch (k) {
          case 'id': row.id = i + 1; break;
          case 'name': row.name = name; break;
          case 'email': row.email = 'user' + (1000 + rnd(9000)) + '@' + pick(DOMAINS); break;
          case 'phone': row.phone = '1' + pick(['3', '5', '7', '8', '9']) + String(100000000 + rnd(900000000)); break;
          case 'address': { const c = pick(CITIES); row.address = c[0] + c[1] + pick(ROADS) + (1 + rnd(300)) + '号'; break; }
          case 'company': row.company = pick(COMPANIES) + pick(COMPANY_SUFFIX); break;
          case 'date': {
            const d = new Date(Date.now() - rnd(365 * 3) * 86400000);
            row.date = d.toISOString().slice(0, 10) + ' ' + String(rnd(24)).padStart(2, '0') + ':' + String(rnd(60)).padStart(2, '0') + ':' + String(rnd(60)).padStart(2, '0');
            break;
          }
          case 'uuid': row.uuid = uuid(); break;
          case 'age': row.age = 18 + rnd(48); break;
          case 'gender': row.gender = pick(['男', '女']); break;
          case 'url': row.url = 'https://www.' + pick(['example', 'demo', 'sample', 'test']) + rnd(100) + '.com/path/' + rnd(1000); break;
          case 'ip': row.ip = [1 + rnd(223), rnd(256), rnd(256), 1 + rnd(254)].join('.'); break;
          case 'price': row.price = Math.round((rnd(100000) + 100) / 100 * 100) / 100; break;
          case 'active': row.active = rnd(2) === 0; break;
        }
      });
      return row;
    }
    function gen() {
      err.clear();
      const n = Math.max(1, Math.min(1000, parseInt(count.value, 10) || 10));
      const keys = FIELDS.filter(([k]) => checks[k].box.checked).map(([k]) => k);
      if (!keys.length) { err.show('请至少勾选一个字段'); out.value = ''; return; }
      const rows = Array.from({ length: n }, (_, i) => genRow(i));
      if (fmt.get() === 'json') out.value = pretty(rows);
      else {
        const escCsv = (v) => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
        out.value = [keys.join(',')].concat(rows.map((r) => keys.map((k) => escCsv(r[k])).join(','))).join('\n');
      }
      meta.textContent = '已生成 ' + n + ' 条 · ' + keys.length + ' 个字段';
    }
    root.appendChild(toolbar(T, [
      T.field('条数（1–1000）', count), fmt,
      T.btn('重新生成', 'btn-primary btn-sm', gen),
      T.copyBtn(() => out.value),
      T.btn('下载', 'btn-ghost btn-sm', () => out.value ? T.download(fmt.get() === 'json' ? 'mock.json' : 'mock.csv', out.value) : T.toast('没有可下载的内容')),
    ], meta));
    root.appendChild(checkRow);
    root.appendChild(makePane(T, '生成结果', out));
    root.appendChild(err.el);
    T.onInput([count].concat(Object.values(checks)), gen);
    gen();
    root.appendChild(T.h('p', { class: 'hint', text: '随机数来自 crypto.getRandomValues；姓名/地址/公司均为虚构组合，仅供开发测试。' }));
  };

  /* ---------------- json2ts ---------------- */
  window.BOX_TOOLS['json2ts'] = function (root, T) {
    const rootName = T.input('text', '根接口名', 'Root');
    const exportOpt = T.checkbox('加 export', true);
    const optionalOpt = T.checkbox('数组中缺失字段标可选 ?', true);
    const pascal = (s) => {
      const p = String(s).replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => c ? c.toUpperCase() : '').replace(/^[a-z]/, (c) => c.toUpperCase());
      return /^[A-Za-z_$]/.test(p) ? p : 'Field' + p;
    };
    function inferRoot(data, name) {
      const registry = new Map();
      const walk = (val, nm, siblings) => {
        if (val === null) return 'null';
        if (Array.isArray(val)) {
          if (!val.length) return 'unknown[]';
          const types = [];
          const objItems = val.filter(isObj);
          val.forEach((item) => {
            const t = walk(item, nm.replace(/s$/, '') || nm, isObj(item) ? objItems : null);
            if (!types.includes(t)) types.push(t);
          });
          const inner = types.join(' | ');
          return (types.length > 1 ? '(' + inner + ')' : inner) + '[]';
        }
        if (isObj(val)) {
          const objs = siblings && siblings.length ? siblings : [val];
          const keys = [];
          objs.forEach((o) => Object.keys(o).forEach((k) => { if (!keys.includes(k)) keys.push(k); }));
          const lines = keys.map((k) => {
            const present = objs.filter((o) => k in o);
            const optional = optionalOpt.box.checked && present.length < objs.length;
            const types = [];
            present.forEach((o) => {
              const t = walk(o[k], pascal(k), null);
              if (!types.includes(t)) types.push(t);
            });
            const keyStr = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
            return '  ' + keyStr + (optional ? '?' : '') + ': ' + types.join(' | ') + ';';
          });
          const body = lines.join('\n');
          let finalName = nm, n = 2;
          while (registry.has(finalName) && registry.get(finalName) !== body) finalName = nm + (n++);
          if (!registry.has(finalName)) registry.set(finalName, body);
          return finalName;
        }
        return typeof val;
      };
      const rootType = walk(data, pascal(name || 'Root'), null);
      const exp = exportOpt.box.checked ? 'export ' : '';
      const parts = [];
      // 根类型不是接口时给 type 别名
      if (!registry.has(rootType)) parts.push(exp + 'type ' + pascal(name || 'Root') + ' = ' + rootType + ';');
      registry.forEach((body, nm) => {
        parts.push(exp + 'interface ' + nm + ' {\n' + body + '\n}');
      });
      return parts.join('\n\n');
    }
    const tool = T.ioTool(root, {
      rows: 14, inLabel: 'JSON 数据', outLabel: 'TypeScript 定义',
      placeholder: '粘贴 JSON…',
      actions: [T.field('根接口名', rootName), exportOpt, optionalOpt],
      transform: (src) => inferRoot(parseJSON(src, 'JSON'), rootName.value.trim() || 'Root'),
      downloadName: 'types.ts',
      example: pretty({ id: 1, name: '三体', tags: ['科幻', '小说'], author: { name: '刘慈欣', born: 1963 }, editions: [{ year: 2008, price: 23 }, { year: 2014, price: 39.5, note: '修订版' }], available: true, rating: null }),
      prefillExample: true,
    });
    T.onInput([rootName, exportOpt, optionalOpt], tool.run);
    root.appendChild(T.h('p', { class: 'hint', text: '嵌套对象生成独立 interface；数组元素字段自动合并，时有时无的字段标为可选；混合类型生成联合类型。' }));
  };

  /* ---------------- htmlfmt ---------------- */
  window.BOX_TOOLS['htmlfmt'] = function (root, T) {
    const mode = T.seg([['fmt', '美化'], ['min', '压缩']], 'fmt', () => tool.run());
    const VOID = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
    const RAW = new Set(['pre', 'textarea', 'script', 'style']);
    function protectRaw(html) {
      const store = [];
      const out = html.replace(/<(pre|textarea|script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, (m) => {
        store.push(m);
        return '\u0001RAW' + (store.length - 1) + '\u0001';
      });
      return { out, store };
    }
    function restoreRaw(s, store) {
      return s.replace(/\u0001RAW(\d+)\u0001/g, (_, i) => store[Number(i)]);
    }
    function beautify(html) {
      const { out, store } = protectRaw(html);
      const tokens = out.match(/<!--[\s\S]*?-->|<!doctype[^>]*>|<\/?[A-Za-z][^>]*>|[^<]+/gi) || [];
      const lines = [];
      let depth = 0;
      const pad = () => '  '.repeat(Math.max(0, depth));
      tokens.forEach((tok) => {
        const t = tok.trim();
        if (!t) return;
        if (t.startsWith('</')) {
          depth = Math.max(0, depth - 1);
          // 与上一行开标签合并成 <tag>text</tag> 的情况已在文本处理时合并
          if (lines.length && lines[lines.length - 1].endsWith('\u0002')) {
            lines[lines.length - 1] = lines[lines.length - 1].slice(0, -1) + t;
          } else lines.push(pad() + t);
          return;
        }
        if (t.startsWith('<')) {
          const m = /^<([A-Za-z][\w-]*)/.exec(t);
          const tag = m ? m[1].toLowerCase() : '';
          const selfClose = /\/>$/.test(t) || VOID.has(tag) || t.startsWith('<!');
          lines.push(pad() + t + (selfClose ? '' : '\u0002'));
          if (!selfClose) depth++;
          return;
        }
        // 文本节点：若上一行是未闭合开标签，拼在同一行
        const text = t.replace(/\s+/g, ' ');
        if (lines.length && lines[lines.length - 1].endsWith('\u0002')) {
          lines[lines.length - 1] = lines[lines.length - 1].slice(0, -1) + text + '\u0002';
        } else lines.push(pad() + text);
      });
      return restoreRaw(lines.map((l) => l.replace(/\u0002$/, '')).join('\n'), store);
    }
    function compress(html) {
      const { out, store } = protectRaw(html);
      let s = out
        .replace(/<!--(?!\[if)[\s\S]*?-->/g, '')
        .replace(/>\s+</g, '><')
        .replace(/\s{2,}/g, ' ')
        .replace(/\s+>/g, '>')
        .trim();
      return restoreRaw(s, store);
    }
    const tool = T.ioTool(root, {
      rows: 14, inLabel: 'HTML 输入', outLabel: '结果',
      placeholder: '粘贴 HTML…',
      actions: [mode],
      transform: (src) => !src.trim() ? '' : (mode.get() === 'fmt' ? beautify(src) : compress(src)),
      meta: (i, o) => o ? i.length + ' → ' + o.length + ' 字符（' + Math.round(o.length / Math.max(1, i.length) * 100) + '%）' : '',
      example: '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>示例页</title></head><body><header class="top"><h1>标题</h1><nav><a href="/">首页</a><a href="/about">关于</a></nav></header><main><p>第一段文字。</p><ul><li>苹果</li><li>香蕉</li></ul><img src="a.png" alt="示例图"></main></body></html>',
      prefillExample: true,
    });
    root.appendChild(T.h('p', { class: 'hint', text: 'pre / textarea / script / style 内容原样保护；压缩会移除普通注释（保留条件注释）与标签间空白。' }));
  };

  /* ---------------- cssfmt ---------------- */
  window.BOX_TOOLS['cssfmt'] = function (root, T) {
    const mode = T.seg([['fmt', '美化'], ['min', '压缩']], 'fmt', () => tool.run());
    function splitProtected(css) {
      const store = [];
      const out = css.replace(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, (m) => {
        store.push(m);
        return '\u0001S' + (store.length - 1) + '\u0001';
      });
      return { out, store };
    }
    const restore = (s, store) => s.replace(/\u0001S(\d+)\u0001/g, (_, i) => store[Number(i)]);
    function beautify(css) {
      const { out, store } = splitProtected(css);
      let depth = 0, res = '', buf = '';
      const flush = (suffix) => {
        const t = buf.trim(); buf = '';
        if (t) res += '  '.repeat(depth) + t.replace(/\s+/g, ' ').replace(/\s*:\s*/, ': ') + suffix + '\n';
      };
      for (let i = 0; i < out.length; i++) {
        const c = out[i];
        if (c === '{') { const sel = buf.trim().replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', '); buf = ''; res += '  '.repeat(depth) + sel + ' {\n'; depth++; }
        else if (c === '}') { flush(';'); depth = Math.max(0, depth - 1); res += '  '.repeat(depth) + '}\n'; }
        else if (c === ';') flush(';');
        else buf += c;
      }
      flush('');
      return restore(res.trim(), store);
    }
    function compress(css) {
      const { out, store } = splitProtected(css);
      let s = out
        .replace(/\s+/g, ' ')
        .replace(/\s*([{}:;,>~+])\s*/g, '$1')
        .replace(/;}/g, '}')
        .replace(/:\s*0(px|em|rem|%|vh|vw|s|ms)\b/g, ':0')
        .replace(/([:(,])0\.(\d)/g, '$1.$2')
        .trim();
      // calc() 内 + - 两侧需保留空格：上面只处理了 + 作为选择器符号的情况，calc 中 + 前后空格已被去掉，需修复
      s = s.replace(/calc\(([^)]*)\)/g, (m, inner) => 'calc(' + inner.replace(/([0-9%\)])([+-])([0-9\(])/g, '$1 $2 $3') + ')');
      return restore(s, store);
    }
    const tool = T.ioTool(root, {
      rows: 14, inLabel: 'CSS 输入', outLabel: '结果',
      placeholder: '粘贴 CSS…',
      actions: [mode],
      transform: (src) => !src.trim() ? '' : (mode.get() === 'fmt' ? beautify(src) : compress(src)),
      meta: (i, o) => o ? i.length + ' → ' + o.length + ' 字符（' + Math.round(o.length / Math.max(1, i.length) * 100) + '%）' : '',
      example: '/* 主按钮 */.btn,.btn-primary{display:inline-flex;align-items:center;padding:8px 16px;border-radius:999px;background:#d4ff33;color:#111;font-weight:600}.btn:hover{filter:brightness(0.95)}@media (max-width:680px){.btn{width:100%;justify-content:center}}',
      prefillExample: true,
    });
    root.appendChild(T.h('p', { class: 'hint', text: '字符串与注释内容受保护；压缩会去掉 0 单位与小数点前导 0，calc() 内的加减号空格会保留。' }));
  };

  /* ---------------- jsondiff ---------------- */
  window.BOX_TOOLS['jsondiff'] = function (root, T) {
    const ignoreOrder = T.checkbox('忽略数组顺序', false);
    const inpA = T.textarea('旧 JSON…', 14);
    const inpB = T.textarea('新 JSON…', 14);
    const err = T.errorBox();
    const stats = T.h('div');
    const listBox = T.h('div', { class: 'stack' });
    let lastText = '';
    function diff(a, b, path, out) {
      if (JSON.stringify(a) === JSON.stringify(b)) return;
      if (isObj(a) && isObj(b)) {
        const keys = Array.from(new Set(Object.keys(a).concat(Object.keys(b))));
        keys.forEach((k) => {
          const p = path + (/^[A-Za-z_$][\w$]*$/.test(k) ? '.' + k : '[' + JSON.stringify(k) + ']');
          if (!(k in a)) out.push({ kind: '新增', path: p, to: b[k] });
          else if (!(k in b)) out.push({ kind: '删除', path: p, from: a[k] });
          else diff(a[k], b[k], p, out);
        });
        return;
      }
      if (Array.isArray(a) && Array.isArray(b)) {
        if (ignoreOrder.box.checked) {
          const pool = b.map((x) => JSON.stringify(x));
          a.forEach((x, i) => {
            const idx = pool.indexOf(JSON.stringify(x));
            if (idx >= 0) pool.splice(idx, 1);
            else out.push({ kind: '删除', path: path + '[' + i + ']', from: x });
          });
          pool.forEach((s) => out.push({ kind: '新增', path: path + '[+]', to: JSON.parse(s) }));
          return;
        }
        const len = Math.max(a.length, b.length);
        for (let i = 0; i < len; i++) {
          if (i >= a.length) out.push({ kind: '新增', path: path + '[' + i + ']', to: b[i] });
          else if (i >= b.length) out.push({ kind: '删除', path: path + '[' + i + ']', from: a[i] });
          else diff(a[i], b[i], path + '[' + i + ']', out);
        }
        return;
      }
      out.push({ kind: '修改', path, from: a, to: b });
    }
    function run() {
      err.clear(); listBox.innerHTML = ''; stats.innerHTML = ''; lastText = '';
      if (!inpA.value.trim() || !inpB.value.trim()) return;
      let a, b;
      try { a = parseJSON(inpA.value, '旧 JSON'); b = parseJSON(inpB.value, '新 JSON'); }
      catch (e) { err.show(e.message); return; }
      const out = [];
      diff(a, b, '$', out);
      const counts = { '新增': 0, '删除': 0, '修改': 0 };
      out.forEach((d) => counts[d.kind]++);
      stats.appendChild(T.statGrid([[out.length, '差异总数'], [counts['新增'], '新增'], [counts['删除'], '删除'], [counts['修改'], '修改']]));
      if (!out.length) {
        listBox.appendChild(T.h('p', { class: 'hint', text: '两份 JSON 内容完全一致，没有差异。' }));
        lastText = '无差异';
        return;
      }
      const rows = out.map((d) => {
        const detail = d.kind === '新增' ? '+ ' + shortVal(d.to)
          : d.kind === '删除' ? '- ' + shortVal(d.from)
          : shortVal(d.from) + ' → ' + shortVal(d.to);
        return [d.kind + '  ' + d.path, detail];
      });
      listBox.appendChild(T.kvTable(rows));
      lastText = rows.map(([k, v]) => k + '  ' + v).join('\n');
    }
    const exampleA = pretty({ name: '三体', price: 23, tags: ['科幻', '小说'], author: { name: '刘慈欣', born: 1963 }, stock: 10 });
    const exampleB = pretty({ name: '三体（修订版）', price: 39.5, tags: ['科幻', '长篇'], author: { name: '刘慈欣', born: 1963, city: '北京' }, rating: 9.3 });
    root.appendChild(toolbar(T, [
      ignoreOrder,
      T.btn('填入示例', 'btn-ghost btn-sm', () => { inpA.value = exampleA; inpB.value = exampleB; run(); }),
      T.copyBtn(() => lastText, '复制差异清单'),
      T.btn('交换 A/B', 'btn-ghost btn-sm', () => { const t = inpA.value; inpA.value = inpB.value; inpB.value = t; run(); }),
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [makePane(T, '旧 JSON（A）', inpA), makePane(T, '新 JSON（B）', inpB)]));
    root.appendChild(err.el);
    root.appendChild(stats);
    root.appendChild(listBox);
    T.onInput([inpA, inpB, ignoreOrder], run);
    inpA.value = exampleA; inpB.value = exampleB; run();
  };

  /* ---------------- envparse ---------------- */
  window.BOX_TOOLS['envparse'] = function (root, T) {
    const mode = T.seg([['parse', '.env → JSON'], ['gen', 'JSON → .env']], 'parse', () => tool.run());
    const expand = T.checkbox('展开 ${VAR} 变量引用', true);
    const tableBox = T.h('div');
    function parseEnv(src) {
      const vars = {};
      const lines = src.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim();
        if (!line || line.startsWith('#')) continue;
        if (line.startsWith('export ')) line = line.slice(7).trim();
        const eq = line.indexOf('=');
        if (eq < 0) throw new Error('第 ' + (i + 1) + ' 行缺少 =：' + lines[i]);
        const key = line.slice(0, eq).trim();
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) throw new Error('第 ' + (i + 1) + ' 行变量名不合法：' + key);
        let val = line.slice(eq + 1).trim();
        if (val.startsWith('"')) {
          // 支持多行双引号；闭合引号后可跟行内注释
          const findClose = (s) => { for (let j = 1; j < s.length; j++) { if (s[j] === '"' && s[j - 1] !== '\\') return j; } return -1; };
          while (findClose(val) < 0 && i + 1 < lines.length) { i++; val += '\n' + lines[i]; }
          const close = findClose(val);
          if (close < 0) throw new Error('第 ' + (i + 1) + ' 行双引号未闭合');
          val = val.slice(1, close).replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\t/g, '\t').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
        } else if (val.startsWith("'")) {
          const close = val.indexOf("'", 1);
          if (close < 0) throw new Error('第 ' + (i + 1) + ' 行单引号未闭合');
          val = val.slice(1, close);
        } else {
          const hash = val.indexOf(' #');
          if (hash >= 0) val = val.slice(0, hash).trim();
        }
        if (expand.box.checked) {
          val = val.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$([A-Za-z_][A-Za-z0-9_]*)/g,
            (_, a, b) => vars[a || b] !== undefined ? vars[a || b] : '');
        }
        vars[key] = val;
      }
      return vars;
    }
    function genEnv(src) {
      const data = parseJSON(src, 'JSON');
      if (!isObj(data)) throw new Error('JSON 顶层必须是对象');
      return Object.entries(data).map(([k, v]) => {
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) throw new Error('变量名不合法：' + k);
        const s = v === null ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v));
        if (/[\s#"'\\]/.test(s) || s === '') {
          return k + '="' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
        }
        return k + '=' + s;
      }).join('\n');
    }
    const tool = T.ioTool(root, {
      rows: 12, inLabel: '输入', outLabel: '输出',
      placeholder: '粘贴 .env 或 JSON…',
      actions: [mode, expand],
      transform: (src) => {
        tableBox.innerHTML = '';
        if (!src.trim()) return '';
        if (mode.get() === 'parse') {
          const vars = parseEnv(src);
          tableBox.appendChild(T.kvTable(Object.entries(vars).map(([k, v]) => [k, v])));
          return pretty(vars);
        }
        return genEnv(src);
      },
      meta: (i, o) => o ? '输出 ' + o.split('\n').length + ' 行' : '',
      example: '# 应用配置\nAPP_NAME=BoxTools\nAPP_ENV=production\nPORT=8080\nexport DEBUG=false\nDATABASE_URL="postgres://user:pass@localhost:5432/app" # 数据库\nCACHE_DIR=${APP_NAME}/cache\nGREETING=\'Hello # World\'',
      prefillExample: true,
    });
    root.appendChild(tableBox);
    T.onInput([expand], tool.run);
    root.appendChild(T.h('p', { class: 'hint', text: '支持 export 前缀、单/双引号、多行双引号值、行内注释与 ${VAR} 展开（仅引用前面已定义的变量）。' }));
  };

  /* ---------------- hello ---------------- */
  window.BOX_TOOLS['hello'] = function (root, T) {
    const LANGS = [
      ['Python', 'print("Hello, World!")'],
      ['JavaScript', 'console.log("Hello, World!");'],
      ['TypeScript', 'const msg: string = "Hello, World!";\nconsole.log(msg);'],
      ['Java', 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello, World!");\n  }\n}'],
      ['C', '#include <stdio.h>\nint main(void) {\n  printf("Hello, World!\\n");\n  return 0;\n}'],
      ['C++', '#include <iostream>\nint main() {\n  std::cout << "Hello, World!" << std::endl;\n  return 0;\n}'],
      ['C#', 'using System;\nclass Program {\n  static void Main() {\n    Console.WriteLine("Hello, World!");\n  }\n}'],
      ['Go', 'package main\nimport "fmt"\nfunc main() {\n  fmt.Println("Hello, World!")\n}'],
      ['Rust', 'fn main() {\n  println!("Hello, World!");\n}'],
      ['PHP', '<?php\necho "Hello, World!\\n";'],
      ['Ruby', 'puts "Hello, World!"'],
      ['Swift', 'print("Hello, World!")'],
      ['Kotlin', 'fun main() {\n  println("Hello, World!")\n}'],
      ['Scala', 'object Main extends App {\n  println("Hello, World!")\n}'],
      ['Perl', 'print "Hello, World!\\n";'],
      ['R', 'cat("Hello, World!\\n")'],
      ['Lua', 'print("Hello, World!")'],
      ['Haskell', 'main :: IO ()\nmain = putStrLn "Hello, World!"'],
      ['Elixir', 'IO.puts("Hello, World!")'],
      ['Erlang', '-module(hello).\n-export([world/0]).\nworld() -> io:format("Hello, World!~n").'],
      ['Clojure', '(println "Hello, World!")'],
      ['Dart', 'void main() {\n  print("Hello, World!");\n}'],
      ['Objective-C', '#import <Foundation/Foundation.h>\nint main(void) {\n  NSLog(@"Hello, World!");\n  return 0;\n}'],
      ['Bash / Shell', '#!/bin/bash\necho "Hello, World!"'],
      ['PowerShell', 'Write-Host "Hello, World!"'],
      ['SQL', "SELECT 'Hello, World!' AS greeting;"],
      ['HTML', '<!doctype html>\n<html><body>\n  <h1>Hello, World!</h1>\n</body></html>'],
      ['Assembly (x86-64 Linux)', 'section .data\n  msg db "Hello, World!", 10\n  len equ $ - msg\nsection .text\n  global _start\n_start:\n  mov rax, 1\n  mov rdi, 1\n  mov rsi, msg\n  mov rdx, len\n  syscall\n  mov rax, 60\n  xor rdi, rdi\n  syscall'],
      ['MATLAB', "disp('Hello, World!')"],
      ['Julia', 'println("Hello, World!")'],
      ['Groovy', 'println "Hello, World!"'],
      ['VB.NET', 'Module Program\n  Sub Main()\n    Console.WriteLine("Hello, World!")\n  End Sub\nEnd Module'],
      ['F#', 'printfn "Hello, World!"'],
      ['OCaml', 'print_endline "Hello, World!"'],
      ['Common Lisp', '(format t "Hello, World!~%")'],
      ['Scheme', '(display "Hello, World!")\n(newline)'],
      ['Prolog', ":- initialization(main).\nmain :- write('Hello, World!'), nl."],
      ['Fortran', 'program hello\n  print *, "Hello, World!"\nend program hello'],
      ['COBOL', 'IDENTIFICATION DIVISION.\nPROGRAM-ID. HELLO.\nPROCEDURE DIVISION.\n  DISPLAY "Hello, World!".\n  STOP RUN.'],
      ['Pascal', "program Hello;\nbegin\n  writeln('Hello, World!');\nend."],
      ['Ada', 'with Ada.Text_IO;\nprocedure Hello is\nbegin\n  Ada.Text_IO.Put_Line ("Hello, World!");\nend Hello;'],
      ['D', 'import std.stdio;\nvoid main() {\n  writeln("Hello, World!");\n}'],
      ['Nim', 'echo "Hello, World!"'],
      ['Crystal', 'puts "Hello, World!"'],
      ['Zig', 'const std = @import("std");\npub fn main() void {\n  std.debug.print("Hello, World!\\n", .{});\n}'],
      ['Solidity', '// SPDX-License-Identifier: MIT\npragma solidity ^0.8.0;\ncontract Hello {\n  string public greeting = "Hello, World!";\n}'],
      ['Verilog', 'module hello;\n  initial $display("Hello, World!");\nendmodule'],
      ['VHDL', 'entity hello is end hello;\narchitecture beh of hello is\nbegin\n  process begin\n    report "Hello, World!";\n    wait;\n  end process;\nend beh;'],
      ['Tcl', 'puts "Hello, World!"'],
      ['AWK', "BEGIN { print \"Hello, World!\" }"],
      ['Brainfuck', '++++++++[>++++[>++>+++>+++>+<<<<-]>+>+>->>+[<]<-]>>.>---.+++++++..+++.>>.<-.<.+++.------.--------.>>+.>++.'],
      ['Vimscript', 'echo "Hello, World!"'],
      ['Racket', '#lang racket\n(displayln "Hello, World!")'],
    ];
    const search = T.input('search', '搜索语言，如 rust / py / 脚本…');
    const grid = T.h('div', { class: 'stack' });
    const meta = T.h('span', { class: 'hint' });
    function render() {
      const q = search.value.trim().toLowerCase();
      const list = LANGS.filter(([name, code]) => !q || name.toLowerCase().includes(q) || code.toLowerCase().includes(q));
      grid.innerHTML = '';
      meta.textContent = '共 ' + LANGS.length + ' 门语言' + (q ? '，匹配 ' + list.length + ' 门' : '');
      if (!list.length) { grid.appendChild(T.h('p', { class: 'hint', text: '没有匹配的语言，换个关键词试试。' })); return; }
      list.forEach(([name, code]) => {
        const pre = T.h('pre', { class: 'result', text: code });
        grid.appendChild(T.h('div', { class: 'pane' }, [
          T.h('div', { class: 'row wrap' }, [
            T.h('strong', { text: name }),
            T.copyBtn(() => code, '复制代码'),
          ]),
          pre,
        ]));
      });
    }
    root.appendChild(toolbar(T, [T.field('搜索语言', search)], meta));
    root.appendChild(grid);
    T.onInput([search], render);
    render();
  };

  /* ---------------- jsfmt ---------------- */
  window.BOX_TOOLS['jsfmt'] = function (root, T) {
    const mode = T.seg([['fmt', '格式化'], ['min', '压缩']], 'fmt', () => tool.run());
    let checkMsg = '';
    function tokenize(src) {
      const toks = [];
      let i = 0, prev = null;
      const regexAllowed = () => !prev || (prev.t === 'sym' && ![')', ']', '}'].includes(prev.v)) || (prev.t === 'word' && ['return', 'typeof', 'case', 'in', 'of', 'new', 'delete', 'void', 'instanceof', 'do', 'else'].includes(prev.v));
      while (i < src.length) {
        const c = src[i];
        if (/\s/.test(c)) { i++; continue; }
        if (src.startsWith('//', i)) { let j = src.indexOf('\n', i); if (j < 0) j = src.length; toks.push({ t: 'comment', v: src.slice(i, j) }); i = j; continue; }
        if (src.startsWith('/*', i)) { let j = src.indexOf('*/', i + 2); j = j < 0 ? src.length : j + 2; toks.push({ t: 'comment', v: src.slice(i, j) }); i = j; continue; }
        if (c === '"' || c === "'") {
          let j = i + 1;
          while (j < src.length && src[j] !== c) { if (src[j] === '\\') j++; j++; }
          j = Math.min(j + 1, src.length);
          toks.push({ t: 'str', v: src.slice(i, j) }); prev = toks[toks.length - 1]; i = j; continue;
        }
        if (c === '`') {
          let j = i + 1, depth = 0;
          while (j < src.length) {
            if (src[j] === '\\') { j += 2; continue; }
            if (src.startsWith('${', j)) { depth++; j += 2; continue; }
            if (src[j] === '}' && depth > 0) { depth--; j++; continue; }
            if (src[j] === '`' && depth === 0) { j++; break; }
            j++;
          }
          toks.push({ t: 'str', v: src.slice(i, j) }); prev = toks[toks.length - 1]; i = j; continue;
        }
        if (c === '/' && regexAllowed()) {
          let j = i + 1, inClass = false, ok = false;
          while (j < src.length && src[j] !== '\n') {
            if (src[j] === '\\') { j += 2; continue; }
            if (src[j] === '[') inClass = true;
            if (src[j] === ']') inClass = false;
            if (src[j] === '/' && !inClass) { ok = true; j++; break; }
            j++;
          }
          if (ok) {
            while (j < src.length && /[a-z]/i.test(src[j])) j++;
            toks.push({ t: 'str', v: src.slice(i, j) }); prev = toks[toks.length - 1]; i = j; continue;
          }
        }
        if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
          let j = i; while (j < src.length && /[\w.]/.test(src[j])) j++;
          toks.push({ t: 'num', v: src.slice(i, j) }); prev = toks[toks.length - 1]; i = j; continue;
        }
        if (/[A-Za-z_$]/.test(c)) {
          let j = i; while (j < src.length && /[\w$]/.test(src[j])) j++;
          toks.push({ t: 'word', v: src.slice(i, j) }); prev = toks[toks.length - 1]; i = j; continue;
        }
        const three = src.slice(i, i + 3), two = src.slice(i, i + 2);
        if (['===', '!==', '...', '**=', '<<=', '>>=', '&&=', '||=', '??='].includes(three)) { toks.push({ t: 'sym', v: three }); i += 3; }
        else if (['=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '**', '<<', '>>'].includes(two)) { toks.push({ t: 'sym', v: two }); i += 2; }
        else { toks.push({ t: 'sym', v: c }); i++; }
        prev = toks[toks.length - 1];
      }
      return toks;
    }
    const NO_SPACE_BEFORE = new Set([';', ',', ')', ']', '.', '?.', '++', '--']);
    const NO_SPACE_AFTER = new Set(['(', '[', '.', '?.', '!', '~']);
    function needsSpace(prev, tok) {
      if (!prev) return false;
      if (NO_SPACE_BEFORE.has(tok.v) || NO_SPACE_AFTER.has(prev.v)) return false;
      if (tok.v === '(' && prev.t === 'word') return ['if', 'for', 'while', 'switch', 'catch', 'return', 'typeof', 'function'].includes(prev.v);
      if (tok.v === '[' && (prev.t === 'word' || prev.t === 'str' || prev.t === 'num' || prev.v === ']' || prev.v === ')')) return false;
      if ((prev.v === '+' && tok.v.startsWith('+')) || (prev.v === '-' && tok.v.startsWith('-'))) return true;
      if (prev.t === 'word' || prev.t === 'num' || prev.t === 'str') {
        if (tok.t === 'word' || tok.t === 'num' || tok.t === 'str') return true;
        if (['{', '=>'].includes(tok.v)) return true;
        return ['=', '==', '===', '!=', '!==', '<', '>', '<=', '>=', '+', '-', '*', '/', '%', '&&', '||', '??', '?', ':', '+=', '-=', '*=', '/=', '**'].includes(tok.v);
      }
      if (['=', '==', '===', '!=', '!==', '<', '>', '<=', '>=', '+', '-', '*', '/', '%', '&&', '||', '??', '?', ':', '=>', '+=', '-=', '*=', '/=', '**'].includes(prev.v)) return true;
      if (prev.v === '}' && tok.t === 'word') return true;
      if (prev.v === ')' && tok.v === '{') return true;
      return false;
    }
    function format(src) {
      const toks = tokenize(src);
      let out = '', depth = 0, lineStart = true, prev = null;
      const newline = () => { out = out.replace(/[ \t]+$/, '') + '\n' + '  '.repeat(Math.max(0, depth)); lineStart = true; };
      toks.forEach((tok) => {
        if (tok.t === 'comment') {
          if (!lineStart) out += ' ';
          else out += '';
          out += tok.v; lineStart = false; prev = tok;
          if (tok.v.startsWith('//')) newline();
          return;
        }
        if (tok.v === '}') { depth = Math.max(0, depth - 1); newline(); out += '}'; lineStart = false; prev = tok; return; }
        if (tok.v === '{') {
          if (!lineStart) out += ' ';
          out += '{'; depth++; newline(); prev = tok; return;
        }
        if (tok.v === ';') { out += ';'; newline(); prev = tok; return; }
        if (!lineStart && needsSpace(prev, tok)) out += ' ';
        out += tok.v; lineStart = false; prev = tok;
      });
      return out.replace(/\n[ \t]*\n+/g, '\n').replace(/[ \t]+\n/g, '\n').trim();
    }
    function compress(src) {
      const toks = tokenize(src).filter((t) => t.t !== 'comment');
      let out = '', prev = null;
      toks.forEach((tok) => {
        if (prev && needsSpace(prev, tok)) out += ' ';
        // 分号在 } 前可省
        if (tok.v === '}' && out.endsWith(';')) out = out.slice(0, -1);
        out += tok.v; prev = tok;
      });
      return out.trim();
    }
    function syntaxCheck(src) {
      try { new Function(src); return '语法检查通过 ✓'; }
      catch (e) {
        if (/\b(import|export)\b/.test(src)) return '含 import/export 模块语法，浏览器内无法直接校验（格式化结果仍可用）';
        return '语法错误：' + e.message;
      }
    }
    const tool = T.ioTool(root, {
      rows: 14, inLabel: 'JavaScript 输入', outLabel: '结果',
      placeholder: '粘贴 JavaScript 代码…',
      actions: [mode],
      transform: (src) => {
        if (!src.trim()) { checkMsg = ''; return ''; }
        checkMsg = syntaxCheck(src);
        return mode.get() === 'fmt' ? format(src) : compress(src);
      },
      meta: (i, o) => o ? i.length + ' → ' + o.length + ' 字符 · ' + checkMsg : '',
      example: 'function greet(name){const msg=`Hello, ${name}!`;if(!name){return "Hello, World!";}return msg;}const users=[{id:1,name:"小明"},{id:2,name:"小红"}];users.forEach(u=>console.log(greet(u.name)));',
      prefillExample: true,
    });
    root.appendChild(T.h('p', { class: 'hint', text: '简易缩进格式化（非完整 AST）：字符串、模板字符串、正则与注释内容原样保护；语法检查用 new Function 编译校验，不执行代码。复杂代码建议用 Prettier 做最终排版。' }));
  };

  /* ---------------- jsonschema ---------------- */
  window.BOX_TOOLS['jsonschema'] = function (root, T) {
    const schemaIn = T.textarea('JSON Schema…', 14);
    const dataIn = T.textarea('待校验数据…', 14);
    const err = T.errorBox();
    const stats = T.h('div');
    const listBox = T.h('div');
    let lastText = '';
    const FORMATS = {
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      uri: /^[a-zA-Z][a-zA-Z0-9+.-]*:\S+$/,
      'date-time': /^\d{4}-\d{2}-\d{2}[Tt ]\d{2}:\d{2}:\d{2}(\.\d+)?([Zz]|[+-]\d{2}:\d{2})?$/,
      date: /^\d{4}-\d{2}-\d{2}$/,
      time: /^\d{2}:\d{2}:\d{2}(\.\d+)?$/,
      ipv4: /^(\d{1,3}\.){3}\d{1,3}$/,
      ipv6: /^[0-9a-fA-F:]+$/,
      uuid: /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/,
      hostname: /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)*$/,
    };
    function resolveRef(ref, rootSchema) {
      if (!ref.startsWith('#')) throw new Error('仅支持本地 $ref（#/...）：' + ref);
      const parts = ref.slice(2).split('/').map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'));
      let cur = rootSchema;
      for (const p of parts) {
        if (cur == null || !(p in Object(cur))) throw new Error('$ref 找不到目标：' + ref);
        cur = cur[p];
      }
      return cur;
    }
    function checkType(v, t) {
      switch (t) {
        case 'string': return typeof v === 'string';
        case 'number': return typeof v === 'number' && isFinite(v);
        case 'integer': return typeof v === 'number' && Number.isInteger(v);
        case 'boolean': return typeof v === 'boolean';
        case 'object': return isObj(v);
        case 'array': return Array.isArray(v);
        case 'null': return v === null;
        default: return true;
      }
    }
    function validate(v, schema, path, rootSchema, errors) {
      if (schema === true || schema == null) return;
      if (schema === false) { errors.push(path + '：此处不允许任何值'); return; }
      if (!isObj(schema)) return;
      if (schema.$ref) validate(v, resolveRef(schema.$ref, rootSchema), path, rootSchema, errors);
      if (Array.isArray(schema.allOf)) schema.allOf.forEach((s) => validate(v, s, path, rootSchema, errors));
      if (Array.isArray(schema.anyOf)) {
        const ok = schema.anyOf.some((s) => { const e = []; validate(v, s, path, rootSchema, e); return e.length === 0; });
        if (!ok) errors.push(path + '：不满足 anyOf 中任意一个子模式');
      }
      if (Array.isArray(schema.oneOf)) {
        const n = schema.oneOf.filter((s) => { const e = []; validate(v, s, path, rootSchema, e); return e.length === 0; }).length;
        if (n !== 1) errors.push(path + '：oneOf 需恰好满足一个，实际满足 ' + n + ' 个');
      }
      if (schema.not) {
        const e = []; validate(v, schema.not, path, rootSchema, e);
        if (e.length === 0) errors.push(path + '：不应满足 not 中的模式');
      }
      if (schema.type !== undefined) {
        const types = Array.isArray(schema.type) ? schema.type : [schema.type];
        if (!types.some((t) => checkType(v, t))) {
          errors.push(path + '：类型应为 ' + types.join(' / ') + '，实际为 ' + typeName(v));
          return;
        }
      }
      if (schema.enum !== undefined && !schema.enum.some((x) => JSON.stringify(x) === JSON.stringify(v))) {
        errors.push(path + '：值 ' + shortVal(v, 60) + ' 不在枚举 ' + shortVal(schema.enum, 80) + ' 内');
      }
      if (schema.const !== undefined && JSON.stringify(schema.const) !== JSON.stringify(v)) {
        errors.push(path + '：值应恒为 ' + shortVal(schema.const, 60));
      }
      if (typeof v === 'number') {
        if (schema.minimum !== undefined && v < schema.minimum) errors.push(path + '：' + v + ' 小于 minimum ' + schema.minimum);
        if (schema.maximum !== undefined && v > schema.maximum) errors.push(path + '：' + v + ' 大于 maximum ' + schema.maximum);
        if (schema.exclusiveMinimum !== undefined) {
          const ex = typeof schema.exclusiveMinimum === 'number' ? schema.exclusiveMinimum : (schema.exclusiveMinimum === true ? schema.minimum : null);
          if (ex !== null && ex !== undefined && v <= ex) errors.push(path + '：' + v + ' 须大于 ' + ex);
        }
        if (schema.exclusiveMaximum !== undefined) {
          const ex = typeof schema.exclusiveMaximum === 'number' ? schema.exclusiveMaximum : (schema.exclusiveMaximum === true ? schema.maximum : null);
          if (ex !== null && ex !== undefined && v >= ex) errors.push(path + '：' + v + ' 须小于 ' + ex);
        }
        if (schema.multipleOf !== undefined && Math.abs(v / schema.multipleOf - Math.round(v / schema.multipleOf)) > 1e-9) {
          errors.push(path + '：' + v + ' 不是 ' + schema.multipleOf + ' 的倍数');
        }
      }
      if (typeof v === 'string') {
        const len = Array.from(v).length;
        if (schema.minLength !== undefined && len < schema.minLength) errors.push(path + '：长度 ' + len + ' 小于 minLength ' + schema.minLength);
        if (schema.maxLength !== undefined && len > schema.maxLength) errors.push(path + '：长度 ' + len + ' 大于 maxLength ' + schema.maxLength);
        if (schema.pattern !== undefined) {
          let re; try { re = new RegExp(schema.pattern); } catch (e) { errors.push(path + '：Schema 中 pattern 不合法：' + schema.pattern); re = null; }
          if (re && !re.test(v)) errors.push(path + '：「' + v + '」不匹配 pattern ' + schema.pattern);
        }
        if (schema.format && FORMATS[schema.format] && !FORMATS[schema.format].test(v)) {
          errors.push(path + '：「' + v + '」不符合 format=' + schema.format);
        }
      }
      if (Array.isArray(v)) {
        if (schema.minItems !== undefined && v.length < schema.minItems) errors.push(path + '：元素数 ' + v.length + ' 小于 minItems ' + schema.minItems);
        if (schema.maxItems !== undefined && v.length > schema.maxItems) errors.push(path + '：元素数 ' + v.length + ' 大于 maxItems ' + schema.maxItems);
        if (schema.uniqueItems) {
          const seen = new Set(); let dup = false;
          v.forEach((x) => { const s = JSON.stringify(x); if (seen.has(s)) dup = true; seen.add(s); });
          if (dup) errors.push(path + '：数组元素须唯一（uniqueItems）');
        }
        if (Array.isArray(schema.items)) {
          schema.items.forEach((s, i) => { if (i < v.length) validate(v[i], s, path + '[' + i + ']', rootSchema, errors); });
          if (v.length > schema.items.length && schema.additionalItems !== undefined) {
            for (let i = schema.items.length; i < v.length; i++) validate(v[i], schema.additionalItems, path + '[' + i + ']', rootSchema, errors);
          }
        } else if (schema.items !== undefined) {
          v.forEach((x, i) => validate(x, schema.items, path + '[' + i + ']', rootSchema, errors));
        }
        if (schema.contains !== undefined) {
          const ok = v.some((x) => { const e = []; validate(x, schema.contains, path, rootSchema, e); return e.length === 0; });
          if (!ok) errors.push(path + '：数组中没有元素满足 contains 模式');
        }
      }
      if (isObj(v)) {
        if (Array.isArray(schema.required)) {
          schema.required.forEach((k) => { if (!(k in v)) errors.push(path + '：缺少必填字段「' + k + '」'); });
        }
        if (schema.minProperties !== undefined && Object.keys(v).length < schema.minProperties) errors.push(path + '：字段数小于 minProperties ' + schema.minProperties);
        if (schema.maxProperties !== undefined && Object.keys(v).length > schema.maxProperties) errors.push(path + '：字段数大于 maxProperties ' + schema.maxProperties);
        const props = isObj(schema.properties) ? schema.properties : {};
        const patternProps = isObj(schema.patternProperties) ? Object.entries(schema.patternProperties) : [];
        Object.keys(v).forEach((k) => {
          const p = path + (/^[A-Za-z_$][\w$]*$/.test(k) ? '.' + k : '[' + JSON.stringify(k) + ']');
          let matched = false;
          if (k in props) { matched = true; validate(v[k], props[k], p, rootSchema, errors); }
          patternProps.forEach(([pat, s]) => {
            let re; try { re = new RegExp(pat); } catch (e) { return; }
            if (re.test(k)) { matched = true; validate(v[k], s, p, rootSchema, errors); }
          });
          if (!matched && schema.additionalProperties !== undefined) {
            if (schema.additionalProperties === false) errors.push(p + '：不允许的额外字段「' + k + '」');
            else validate(v[k], schema.additionalProperties, p, rootSchema, errors);
          }
        });
        if (isObj(schema.dependencies)) {
          Object.entries(schema.dependencies).forEach(([k, dep]) => {
            if (!(k in v)) return;
            if (Array.isArray(dep)) dep.forEach((d) => { if (!(d in v)) errors.push(path + '：字段「' + k + '」要求同时存在「' + d + '」'); });
            else validate(v, dep, path, rootSchema, errors);
          });
        }
      }
    }
    function run() {
      err.clear(); stats.innerHTML = ''; listBox.innerHTML = ''; lastText = '';
      if (!schemaIn.value.trim() || !dataIn.value.trim()) return;
      let schema, data;
      try { schema = parseJSON(schemaIn.value, 'Schema'); data = parseJSON(dataIn.value, '数据'); }
      catch (e) { err.show(e.message); return; }
      const errors = [];
      try { validate(data, schema, '$', schema, errors); }
      catch (e) { err.show(e.message); return; }
      stats.appendChild(T.statGrid([[errors.length === 0 ? '通过 ✓' : '不通过 ✗', '校验结论'], [errors.length, '错误条数']]));
      if (errors.length) {
        listBox.appendChild(T.kvTable(errors.map((e, i) => ['#' + (i + 1), e])));
        lastText = errors.join('\n');
      } else {
        listBox.appendChild(T.h('p', { class: 'hint', text: '数据完全符合该 JSON Schema。' }));
        lastText = '校验通过';
      }
    }
    const exSchema = pretty({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      required: ['name', 'email', 'age'],
      properties: {
        name: { type: 'string', minLength: 1, maxLength: 50 },
        email: { type: 'string', format: 'email' },
        age: { type: 'integer', minimum: 0, maximum: 150 },
        role: { type: 'string', enum: ['admin', 'user', 'guest'] },
        tags: { type: 'array', items: { type: 'string' }, uniqueItems: true },
      },
      additionalProperties: false,
    });
    const exData = pretty({ name: '小明', email: 'not-an-email', age: 200, role: 'root', tags: ['a', 'a'], extra: 1 });
    root.appendChild(toolbar(T, [
      T.btn('填入示例', 'btn-ghost btn-sm', () => { schemaIn.value = exSchema; dataIn.value = exData; run(); }),
      T.copyBtn(() => lastText, '复制校验结果'),
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [makePane(T, 'JSON Schema（draft-07）', schemaIn), makePane(T, '待校验数据', dataIn)]));
    root.appendChild(err.el);
    root.appendChild(stats);
    root.appendChild(listBox);
    T.onInput([schemaIn, dataIn], run);
    schemaIn.value = exSchema; dataIn.value = exData; run();
    root.appendChild(T.h('p', { class: 'hint', text: '支持 type/required/properties/patternProperties/additionalProperties/items/contains/enum/const/数值与字符串约束/format/allOf/anyOf/oneOf/not/本地 $ref 等常用关键字；示例数据故意带多处错误，方便看报错格式。' }));
  };

  /* ---------------- metachecker ---------------- */
  window.BOX_TOOLS['metachecker'] = function (root, T) {
    const urlIn = T.input('url', '输入网址尝试抓取（受 CORS 限制，失败请粘贴源码）');
    const htmlIn = T.textarea('或直接粘贴页面 HTML 源码…', 12);
    const err = T.errorBox();
    const stats = T.h('div');
    const listBox = T.h('div');
    let lastText = '';
    function analyze(html) {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const meta = (sel) => { const el = doc.querySelector(sel); return el ? (el.getAttribute('content') || '').trim() : ''; };
      const link = (rel) => { const el = doc.querySelector('link[rel="' + rel + '"]'); return el ? (el.getAttribute('href') || '').trim() : ''; };
      const title = (doc.querySelector('title') ? doc.querySelector('title').textContent : '').trim();
      const desc = meta('meta[name="description"]');
      const canonical = link('canonical');
      const checks = [];
      const add = (name, score, max, detail, tip) => checks.push({ name, score, max, detail, tip });
      add('Title 标题', title ? (title.length >= 10 && title.length <= 60 ? 15 : 10) : 0, 15,
        title ? '「' + title + '」（' + title.length + ' 字）' : '缺失',
        !title ? '添加 <title>，是搜索结果最显眼的一行' : (title.length < 10 || title.length > 60 ? '建议控制在 10–60 字，过长会被截断' : '长度合适'));
      add('Meta Description', desc ? (desc.length >= 50 && desc.length <= 160 ? 15 : 10) : 0, 15,
        desc ? '「' + desc.slice(0, 80) + (desc.length > 80 ? '…' : '') + '」（' + desc.length + ' 字）' : '缺失',
        !desc ? '添加 meta description，影响搜索摘要与点击率' : (desc.length < 50 || desc.length > 160 ? '建议 50–160 字' : '长度合适'));
      add('Canonical', canonical ? (/^https?:\/\//.test(canonical) ? 10 : 6) : 0, 10,
        canonical || '缺失',
        !canonical ? '添加 canonical 指向规范 URL，避免重复内容' : (/^https?:\/\//.test(canonical) ? '绝对地址，规范' : '建议使用绝对地址'));
      const og = ['og:title', 'og:description', 'og:image', 'og:url', 'og:type'].map((p) => [p, meta('meta[property="' + p + '"]')]);
      const ogHave = og.filter(([, v]) => v).length;
      add('Open Graph', Math.round(ogHave / 5 * 20), 20,
        og.map(([p, v]) => p + (v ? ' ✓' : ' ✗')).join(' · '),
        ogHave === 5 ? '齐全，分享卡片完整' : '补齐缺失的 og:*，否则微信/微博等分享无图无题');
      const twCard = meta('meta[name="twitter:card"]');
      const twHave = [twCard, meta('meta[name="twitter:title"]'), meta('meta[name="twitter:description"]'), meta('meta[name="twitter:image"]')].filter(Boolean).length;
      add('Twitter Card', twCard ? 5 + Math.round((twHave - 1) / 3 * 5) : 0, 10,
        twCard ? 'card=' + twCard + '，共 ' + twHave + '/4 项' : '缺失',
        twCard ? (twHave === 4 ? '齐全' : '可补 title/description/image（缺省时回退 OG）') : '添加 twitter:card（常用 summary_large_image）');
      const robots = meta('meta[name="robots"]');
      add('Robots', robots ? (/noindex/.test(robots) ? 2 : 8) : 6, 8,
        robots || '未声明（默认 index,follow）',
        /noindex/.test(robots) ? '含 noindex：搜索引擎不会收录，确认是否有意' : '正常');
      const viewport = meta('meta[name="viewport"]');
      add('Viewport', viewport ? 7 : 0, 7, viewport || '缺失', viewport ? '移动端适配已声明' : '添加 viewport，否则移动端按桌面宽度渲染');
      const charsetEl = doc.querySelector('meta[charset]');
      const charset = charsetEl ? charsetEl.getAttribute('charset') : '';
      add('Charset', charset ? 5 : 0, 5, charset || '缺失', charset ? '已声明' : '在 head 最前面声明 charset=utf-8');
      const lang = doc.documentElement ? (doc.documentElement.getAttribute('lang') || '') : '';
      add('html lang', lang ? 5 : 0, 5, lang || '缺失', lang ? '已声明' : '给 <html> 加 lang="zh-CN" 等语言标记');
      const favicon = link('icon') || link('shortcut icon');
      add('Favicon', favicon ? 5 : 0, 5, favicon || '缺失', favicon ? '已声明' : '添加 favicon，浏览器标签与收藏夹会用到');
      const h1s = doc.querySelectorAll('h1').length;
      add('H1 标题', h1s === 1 ? 0 : 0, 0, '共 ' + h1s + ' 个（不计分）',
        h1s === 1 ? '恰好一个，规范' : (h1s === 0 ? '页面缺少 H1' : '多个 H1，建议只保留一个主标题'));
      const total = checks.reduce((s, c) => s + c.score, 0);
      const max = checks.reduce((s, c) => s + c.max, 0);
      const grade = total >= 90 ? '优秀' : total >= 75 ? '良好' : total >= 60 ? '及格' : '待改进';
      stats.innerHTML = '';
      stats.appendChild(T.statGrid([[total + ' / ' + max, 'Meta 评分'], [grade, '评级'], [checks.filter((c) => c.max && c.score === c.max).length + ' 项', '满分项']]));
      listBox.innerHTML = '';
      listBox.appendChild(T.kvTable(checks.map((c) => [
        (c.max === 0 ? '· ' : c.score === c.max ? '✓ ' : c.score > 0 ? '! ' : '✗ ') + c.name + (c.max ? '（' + c.score + '/' + c.max + '）' : ''),
        c.detail + ' —— ' + c.tip,
      ])));
      lastText = 'Meta 评分 ' + total + '/' + max + '（' + grade + '）\n' +
        checks.map((c) => c.name + ': ' + c.detail + ' —— ' + c.tip).join('\n');
    }
    function run() {
      err.clear(); stats.innerHTML = ''; listBox.innerHTML = ''; lastText = '';
      const src = htmlIn.value.trim();
      if (!src) return;
      if (/^https?:\/\/\S+$/.test(src)) { fetchUrl(src); return; }
      if (!/<[a-zA-Z!]/.test(src)) { err.show('输入看起来不像 HTML 源码；请输入网址抓取，或粘贴完整页面源码'); return; }
      analyze(src);
    }
    async function fetchUrl(url) {
      err.clear();
      stats.innerHTML = '';
      listBox.innerHTML = '';
      listBox.appendChild(T.h('p', { class: 'hint', text: '正在抓取 ' + url + ' …' }));
      try {
        const resp = await fetch(url, { mode: 'cors' });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const text = await resp.text();
        htmlIn.value = text;
        analyze(text);
      } catch (e) {
        listBox.innerHTML = '';
        err.show('抓取失败（' + e.message + '）。浏览器跨域限制下多数站点无法直接抓取，请打开目标页「查看源代码」后把 HTML 粘贴到下方文本框再体检。');
      }
    }
    const example = '<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Box 工具盒 - 在线小工具集合</title>\n<meta name="description" content="一个装满在线小工具的盒子：JSON、正则、二维码、图片处理等上百件工具，全部在浏览器本地运行，打开即用。">\n<link rel="canonical" href="https://example.com/">\n<link rel="icon" href="/favicon.ico">\n<meta property="og:title" content="Box 工具盒">\n<meta property="og:description" content="上百件在线小工具，本地运行。">\n<meta property="og:image" content="https://example.com/og.png">\n<meta property="og:url" content="https://example.com/">\n<meta property="og:type" content="website">\n<meta name="twitter:card" content="summary_large_image">\n</head>\n<body><h1>Box 工具盒</h1></body>\n</html>';
    root.appendChild(toolbar(T, [
      T.field('网址抓取', urlIn),
      T.btn('抓取并体检', 'btn-primary btn-sm', () => {
        const u = urlIn.value.trim();
        if (!u) { T.toast('先输入网址'); return; }
        fetchUrl(/^https?:\/\//.test(u) ? u : 'https://' + u);
      }),
      T.btn('填入示例', 'btn-ghost btn-sm', () => { htmlIn.value = example; run(); }),
      T.copyBtn(() => lastText, '复制体检报告'),
    ]));
    root.appendChild(makePane(T, 'HTML 源码', htmlIn));
    root.appendChild(err.el);
    root.appendChild(stats);
    root.appendChild(listBox);
    T.onInput([htmlIn], run);
    htmlIn.value = example; run();
    root.appendChild(T.h('p', { class: 'hint', text: '评分权重：Title/Description 各 15，OG 20，Canonical/Twitter 各 10，Robots 8，Viewport 7，Charset/lang/Favicon 各 5；H1 仅提示不计分。' }));
  };
})();
