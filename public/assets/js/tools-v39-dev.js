/* cfi.ccwu.cc — v3.9.0 Dev Box upgrades & additions
   jsonpath   : safe JSONPath engine upgraded (recursive descent / slices / unions / filters) + JMESPath mode
   openapi    : OpenAPI 3.x / Swagger 2.0 previewer with grouped endpoints, schemas and cURL
   sqldialect : MySQL / PostgreSQL / SQLite conversion hints and common-rewrite checks */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  /* ======================================================================
     JSONPath engine (no eval / new Function)
     ====================================================================== */
  function jpSplitTop(str, sep) {
    const out = []; let cur = '', q = null, depth = 0;
    for (let i = 0; i < str.length; i++) {
      const c = str[i];
      if (q) { cur += c; if (c === '\\' && i + 1 < str.length) { cur += str[++i]; continue; } if (c === q) q = null; continue; }
      if (c === "'" || c === '"') { q = c; cur += c; continue; }
      if (c === '(' || c === '[') depth++;
      else if (c === ')' || c === ']') depth--;
      if (c === sep && depth === 0) { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur);
    return out;
  }
  function jpUnquote(raw) {
    const q = raw[0]; let s = '';
    for (let i = 1; i < raw.length - 1; i++) {
      const c = raw[i];
      if (c === '\\' && i + 1 < raw.length - 1) {
        const n = raw[++i];
        s += n === 'n' ? '\n' : (n === 't' ? '\t' : (n === 'r' ? '\r' : n));
      } else s += c;
    }
    return s;
  }
  function jpParsePath(expr) {
    const s = String(expr).trim();
    let i = 0;
    const steps = [];
    const skipWs = () => { while (i < s.length && /\s/.test(s[i])) i++; };
    const isIdentChar = (c) => /[A-Za-z0-9_$\-\u0080-\uffff]/.test(c);
    const readIdent = () => { const st = i; while (i < s.length && isIdentChar(s[i])) i++; return s.slice(st, i); };
    if (s[i] === '$') i++;
    while (i < s.length) {
      skipWs();
      if (i >= s.length) break;
      if (s[i] === '.') {
        i++;
        if (s[i] === '.') {
          i++;
          if (s[i] === '*') { i++; steps.push({ type: 'wildcard', recursive: true }); continue; }
          if (s[i] === '[') continue;
          const name = readIdent();
          if (!name) throw new Error('表达式在 .. 之后缺少属性名');
          steps.push({ type: 'key', name: name, recursive: true });
          continue;
        }
        if (s[i] === '*') { i++; steps.push({ type: 'wildcard' }); continue; }
        if (s[i] === '[') continue;
        const name = readIdent();
        if (!name) throw new Error('表达式在 . 之后缺少属性名（位置 ' + (i + 1) + '）');
        steps.push({ type: 'key', name: name });
        continue;
      }
      if (s[i] === '[') {
        i++; skipWs();
        if (s[i] === '?') {
          i++; skipWs();
          let filterExpr = null;
          if (s[i] === '(') {
            let depth = 0, st = i + 1, q = null;
            for (; i < s.length; i++) {
              const c = s[i];
              if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
              if (c === "'" || c === '"') { q = c; continue; }
              if (c === '(') depth++;
              else if (c === ')') { depth--; if (depth === 0) { filterExpr = s.slice(st, i); i++; break; } }
            }
            if (filterExpr == null) throw new Error('过滤表达式缺少闭合的 )');
          } else {
            const st = i; let q = null;
            for (; i < s.length; i++) {
              const c = s[i];
              if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
              if (c === "'" || c === '"') { q = c; continue; }
              if (c === ']') break;
            }
            filterExpr = s.slice(st, i);
          }
          skipWs();
          if (s[i] !== ']') throw new Error('过滤表达式后缺少 ]');
          i++;
          const src = filterExpr.trim();
          if (!src) throw new Error('过滤表达式为空');
          steps.push({ type: 'filter', source: src, predicate: jpParsePredicate(src) });
          continue;
        }
        let st = i, q = null, depth = 0;
        for (; i < s.length; i++) {
          const c = s[i];
          if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
          if (c === "'" || c === '"') { q = c; continue; }
          if (c === '[') depth++;
          else if (c === ']') { if (depth === 0) break; depth--; }
        }
        if (i >= s.length) throw new Error('缺少闭合的 ]');
        const content = s.slice(st, i).trim(); i++;
        if (!content) throw new Error('方括号内容为空');
        if (content === '*') { steps.push({ type: 'wildcard' }); continue; }
        if (/^[-+]?\d*\s*:\s*[-+]?\d*\s*(:\s*[-+]?\d*)?$/.test(content)) {
          const p = content.split(':');
          const step = (p[2] == null || p[2].trim() === '') ? 1 : parseInt(p[2], 10);
          if (!step) throw new Error('切片步长不能为 0');
          steps.push({
            type: 'slice',
            start: p[0].trim() === '' ? null : parseInt(p[0], 10),
            end: p[1].trim() === '' ? null : parseInt(p[1], 10),
            step: step,
          });
          continue;
        }
        const parts = jpSplitTop(content, ',');
        const selectors = parts.map((raw) => {
          const it = raw.trim();
          if (!it) throw new Error('方括号中存在空选择器');
          if ((it[0] === "'" && it[it.length - 1] === "'") || (it[0] === '"' && it[it.length - 1] === '"')) return { type: 'key', name: jpUnquote(it) };
          if (/^-?\d+$/.test(it)) return { type: 'index', index: parseInt(it, 10) };
          if (it === '*') return { type: 'wildcard' };
          if (/^[-+]?\d*\s*:\s*[-+]?\d*\s*(:\s*[-+]?\d*)?$/.test(it)) {
            const p = it.split(':'); const step = (p[2] == null || p[2].trim() === '') ? 1 : parseInt(p[2], 10);
            if (!step) throw new Error('切片步长不能为 0');
            return { type: 'slice', start: p[0].trim() === '' ? null : parseInt(p[0], 10), end: p[1].trim() === '' ? null : parseInt(p[1], 10), step: step };
          }
          throw new Error('不支持的方括号选择器：' + it);
        });
        if (selectors.length === 1) steps.push(selectors[0]); else steps.push({ type: 'union', selectors: selectors });
        continue;
      }
      const bare = readIdent();
      if (bare) { steps.push({ type: 'key', name: bare }); continue; }
      throw new Error('无法解析表达式，位置 ' + (i + 1) + '：' + s.slice(i, i + 14));
    }
    return steps;
  }
  function jpParsePredicate(src) {
    let i = 0;
    const s = src;
    const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; };
    const parseOr = () => {
      let left = parseAnd(); ws();
      while (s.startsWith('||', i)) { i += 2; const a = left, b = parseAnd(); left = (ctx) => a(ctx) || b(ctx); ws(); }
      return left;
    };
    const parseAnd = () => {
      let left = parseNot(); ws();
      while (s.startsWith('&&', i)) { i += 2; const a = left, b = parseNot(); left = (ctx) => a(ctx) && b(ctx); ws(); }
      return left;
    };
    const parseNot = () => {
      ws();
      if (s[i] === '!' && s[i + 1] !== '=') { i++; const x = parseNot(); return (ctx) => !x(ctx); }
      return parseAtom();
    };
    const parseAtom = () => {
      ws();
      if (s[i] === '(') {
        i++; const x = parseOr(); ws();
        if (s[i] !== ')') throw new Error('过滤表达式缺少 )');
        i++; return x;
      }
      const left = parseValue(); ws();
      let op = null;
      ['===', '!==', '==', '!=', '<=', '>=', '<', '>', '=~'].some((o) => { if (s.startsWith(o, i)) { op = o; i += o.length; return true; } return false; });
      if (!op) return (ctx) => !!left(ctx);
      const right = parseValue(); ws();
      return (ctx) => jpCompare(op, left(ctx), right(ctx));
    };
    const parseValue = () => {
      ws();
      const c = s[i];
      if (c === '@' || c === '$') {
        const fromRoot = c === '$'; i++;
        const steps = [];
        while (i < s.length) {
          if (s[i] === '.') {
            i++;
            if (s[i] === '.') throw new Error('过滤表达式暂不支持递归下降');
            if (s[i] === '*') { i++; steps.push({ type: 'wildcard' }); continue; }
            const st = i; while (i < s.length && /[A-Za-z0-9_$\-\u0080-\uffff]/.test(s[i])) i++;
            if (i === st) throw new Error('过滤路径在 . 后缺少属性名');
            steps.push({ type: 'key', name: s.slice(st, i) });
          } else if (s[i] === '[') {
            const close = s.indexOf(']', i);
            if (close < 0) throw new Error('过滤路径缺少 ]');
            const inner = s.slice(i + 1, close).trim(); i = close + 1;
            if (/^-?\d+$/.test(inner)) steps.push({ type: 'index', index: parseInt(inner, 10) });
            else if ((inner[0] === "'" && inner[inner.length - 1] === "'") || (inner[0] === '"' && inner[inner.length - 1] === '"')) steps.push({ type: 'key', name: jpUnquote(inner) });
            else if (inner === '*') steps.push({ type: 'wildcard' });
            else throw new Error('过滤路径不支持的选择器：' + inner);
          } else break;
        }
        return (ctx) => {
          let cur = fromRoot ? ctx.root : ctx.item;
          let missing = false;
          for (const st of steps) {
            if (cur == null) { missing = true; break; }
            if (st.type === 'key') {
              if (typeof cur === 'object' && !Array.isArray(cur) && Object.prototype.hasOwnProperty.call(cur, st.name)) cur = cur[st.name];
              else { missing = true; break; }
            } else if (st.type === 'index') {
              if (Array.isArray(cur)) { const idx = st.index < 0 ? cur.length + st.index : st.index; if (idx >= 0 && idx < cur.length) cur = cur[idx]; else { missing = true; break; } }
              else { missing = true; break; }
            } else if (st.type === 'wildcard') {
              if (Array.isArray(cur)) cur = cur[0]; else if (typeof cur === 'object') cur = Object.values(cur)[0]; else { missing = true; break; }
            }
          }
          return missing ? undefined : cur;
        };
      }
      if (c === "'" || c === '"') {
        const q = c; let j = i + 1, val = '';
        for (; j < s.length; j++) {
          const ch = s[j];
          if (ch === '\\' && j + 1 < s.length) { const n = s[++j]; val += n === 'n' ? '\n' : (n === 't' ? '\t' : n); continue; }
          if (ch === q) break;
          val += ch;
        }
        if (j >= s.length) throw new Error('过滤表达式中的字符串未闭合');
        i = j + 1;
        return () => val;
      }
      if (c === '/' && s.slice(i).match(/^\/[^/]+\/[a-z]*/)) {
        let j = i + 1, pat = '', q = null;
        for (; j < s.length; j++) {
          const ch = s[j];
          if (q) { pat += ch; q = null; continue; }
          if (ch === '\\') { pat += ch; q = 'esc'; continue; }
          if (ch === '/') break;
          pat += ch;
        }
        let k = j + 1, flags = '';
        while (k < s.length && /[a-z]/i.test(s[k])) flags += s[k++];
        i = k;
        let re;
        try { re = new RegExp(pat, flags.replace(/[^imsu]/g, '')); } catch (e) { throw new Error('无效的正则字面量：' + e.message); }
        return () => re;
      }
      if (s.startsWith('true', i)) { i += 4; return () => true; }
      if (s.startsWith('false', i)) { i += 5; return () => false; }
      if (s.startsWith('null', i)) { i += 4; return () => null; }
      const m = s.slice(i).match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/);
      if (m) { i += m[0].length; const num = Number(m[0]); return () => num; }
      throw new Error('过滤表达式无法解析，位置 ' + (i + 1) + '：' + s.slice(i, i + 14));
    };
    const pred = parseOr();
    ws();
    if (i < s.length) throw new Error('过滤表达式存在多余内容：' + s.slice(i, i + 14));
    return pred;
  }
  function jpCompare(op, a, b) {
    if (op === '=~') { if (!(b instanceof RegExp) || a == null) return false; b.lastIndex = 0; return b.test(String(a)); }
    if (op === '==' || op === '===') return op === '==' ? a == b : a === b;
    if (op === '!=' || op === '!==') return op === '!=' ? a != b : a !== b;
    if (a == null || b == null) return false;
    if ((typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string')) {
      if (op === '<') return a < b;
      if (op === '<=') return a <= b;
      if (op === '>') return a > b;
      if (op === '>=') return a >= b;
    }
    return false;
  }
  function jpIsObj(v) { return v != null && typeof v === 'object' && !Array.isArray(v); }
  function jpWalkAll(node, fn, depth) {
    if ((depth || 0) > 60) return;
    fn(node);
    if (Array.isArray(node)) node.forEach((c) => jpWalkAll(c, fn, (depth || 0) + 1));
    else if (jpIsObj(node)) Object.keys(node).forEach((k) => jpWalkAll(node[k], fn, (depth || 0) + 1));
  }
  function jpApplySimple(node, sel, push) {
    if (sel.type === 'key') {
      if (jpIsObj(node) && Object.prototype.hasOwnProperty.call(node, sel.name)) push(node[sel.name]);
    } else if (sel.type === 'index') {
      if (Array.isArray(node)) { const idx = sel.index < 0 ? node.length + sel.index : sel.index; if (idx >= 0 && idx < node.length) push(node[idx]); }
    } else if (sel.type === 'wildcard') {
      if (Array.isArray(node)) node.forEach(push);
      else if (jpIsObj(node)) Object.keys(node).forEach((k) => push(node[k]));
    } else if (sel.type === 'slice') {
      if (!Array.isArray(node)) return;
      const len = node.length, step = sel.step || 1;
      let start = sel.start == null ? (step > 0 ? 0 : len - 1) : (sel.start < 0 ? len + sel.start : sel.start);
      let end = sel.end == null ? (step > 0 ? len : -1) : (sel.end < 0 ? len + sel.end : sel.end);
      if (step > 0) { start = Math.max(0, start); end = Math.min(len, end); for (let i = start; i < end; i += step) push(node[i]); }
      else { start = Math.min(len - 1, start); end = Math.max(-1, end); for (let i = start; i > end; i += step) push(node[i]); }
    }
  }
  function jpEval(data, steps, cap) {
    cap = cap || 5000;
    let nodes = [data], truncated = false;
    for (const st of steps) {
      const next = [];
      const push = (v) => { if (next.length < cap) next.push(v); else truncated = true; };
      if (st.type === 'filter') {
        for (const n of nodes) {
          if (n == null || typeof n !== 'object') continue;
          const children = Array.isArray(n) ? n : Object.keys(n).map((k) => n[k]);
          for (const child of children) if (st.predicate({ item: child, root: data })) push(child);
        }
      } else if (st.recursive) {
        for (const n of nodes) {
          jpWalkAll(n, (v) => {
            if (st.type === 'key') { if (jpIsObj(v) && Object.prototype.hasOwnProperty.call(v, st.name)) push(v[st.name]); }
            else if (st.type === 'wildcard') { if (Array.isArray(v)) v.forEach(push); else if (jpIsObj(v)) Object.keys(v).forEach((k) => push(v[k])); }
          });
        }
      } else if (st.type === 'union') {
        for (const n of nodes) for (const sel of st.selectors) jpApplySimple(n, sel, push);
      } else {
        for (const n of nodes) jpApplySimple(n, st, push);
      }
      nodes = next;
    }
    return { values: nodes, truncated: truncated };
  }

  const JP_SAMPLE = JSON.stringify({
    site: 'cfi.ccwu.cc',
    meta: { toolCount: 332, boxes: 14, localFirst: true },
    tools: [
      { id: 'ip', name: 'IP 查询', box: 'net', price: 0, tags: ['network', 'local'], author: { name: 'WZ' } },
      { id: 'json', name: 'JSON 格式化', box: 'dev', price: 0, tags: ['dev', 'local'], author: { name: 'WZ' } },
      { id: 'audioedit', name: '音频剪辑工作台', box: 'media', price: 0, tags: ['audio', 'local'], author: { name: 'AudioLab' } },
      { id: 'qr', name: '二维码生成', box: 'design', price: 12, tags: ['design'], author: { name: 'Canvas' } },
    ],
  }, null, 2);
  const JP_CHIPS = {
    jsonpath: [
      ['tools[*].name', 'tools[*].name'],
      ['按盒子过滤', "tools[?(@.box == 'net')].name"],
      ['递归所有 author', '$..author.name'],
      ['切片前 2 个', 'tools[0:2].id'],
      ['组合条件', 'tools[?(@.price < 50 && @.box != \'net\')].id'],
      ['最后一个', 'tools[-1].name'],
      ['meta 全部值', 'meta.*'],
    ],
    jmespath: [
      ["tools[?box == 'net'].name", '按盒子过滤'],
      ['length(tools)', '工具数量'],
      ['tools[*].{id: id, name: name}', '投影对象'],
      ['sort_by(tools, &price)[0:2].id', '按 price 排序'],
      ["tools[?contains(tags, 'local')].name", '包含 local 标签'],
      ['max_by(tools, &price).name', '最贵工具'],
    ],
  };

  BT.jsonpath = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="field">
          <label class="field-label" for="jpIn">JSON 数据</label>
          <textarea class="textarea textarea-mono" id="jpIn" style="min-height:180px" spellcheck="false"></textarea>
        </div>
        <div class="v39-toolbar">
          <div class="seg" id="jpMode" role="group" aria-label="查询语法">
            <button type="button" class="is-active" data-mode="jsonpath">JSONPath</button>
            <button type="button" data-mode="jmespath">JMESPath</button>
          </div>
          <div class="field grow"><label class="field-label" for="jpPath" id="jpPathLabel">路径表达式 <span>支持递归 ..、切片、并集、过滤 [?(...)]，无需 $ 开头</span></label><input class="input input-mono" id="jpPath" type="text" value="tools[*].name" spellcheck="false" autocomplete="off"></div>
          <button class="btn btn-primary btn-sm" type="button" id="jpRun">查询</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jpCopy">复制提取结果</button>
        </div>
        <div class="chip-row" id="jpChips"><span class="micro-label">示例</span></div>
        <div class="alert alert-error" id="jpError" hidden></div>
        <div class="stat-tiles" id="jpStats"></div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="jpOut">提取结果（JSON）</label><textarea class="textarea textarea-mono" id="jpOut" readonly spellcheck="false"></textarea></div>
          <div class="result-box"><div class="result-head"><span class="result-title">结果摘要</span><span class="v39-badge is-muted" id="jpEngine">JSONPath</span></div><div id="jpInfo" class="plain-list"></div></div>
        </div>
        <p class="panel-note"><strong>JSONPath 支持：</strong><code>$</code> 根、<code>.key</code>、<code>['key']</code>、<code>[n]</code>（负下标从末尾计数）、<code>[*]</code> 通配、<code>[a:b:c]</code> 切片、<code>[a,b]</code> 并集、<code>..key / ..*</code> 递归下降、<code>[?(@.price &lt; 50 &amp;&amp; @.box == 'net')]</code> 过滤（支持 ==、!=、&lt;、&lt;=、&gt;、&gt;=、=~ 正则、&amp;&amp;、||、!）。<strong>JMESPath 模式</strong>使用本地 jmespath.js 引擎，支持 <code>sort_by</code>、<code>length</code>、<code>contains</code>、投影等完整语法。所有求值在本机完成，不使用 eval。</p>
      </div>`;
    const input = $('#jpIn', root), pathEl = $('#jpPath', root), out = $('#jpOut', root), err = $('#jpError', root), stats = $('#jpStats', root), info = $('#jpInfo', root), chips = $('#jpChips', root), engineEl = $('#jpEngine', root), pathLabel = $('#jpPathLabel', root);
    let mode = 'jsonpath', lastText = '';
    function typeName(v) {
      if (v === null) return 'null';
      if (Array.isArray(v)) return 'array[' + v.length + ']';
      if (typeof v === 'object') return 'object{' + Object.keys(v).length + '}';
      return typeof v;
    }
    function renderChips() {
      chips.innerHTML = '<span class="micro-label">示例</span>' + JP_CHIPS[mode].map((c) => `<button class="chip" type="button" data-jp="${esc(c[0])}">${esc(c[1])}</button>`).join('');
    }
    function setMode(m, keepExpr) {
      mode = m;
      root.querySelectorAll('#jpMode button').forEach((b) => b.classList.toggle('is-active', b.dataset.mode === m));
      engineEl.textContent = m === 'jsonpath' ? 'JSONPath' : 'JMESPath';
      if (m === 'jsonpath') pathLabel.innerHTML = '路径表达式 <span>支持递归 ..、切片、并集、过滤 [?(...)]，无需 $ 开头</span>';
      else pathLabel.innerHTML = 'JMESPath 表达式 <span>使用本地 jmespath.js 引擎，支持 sort_by / length / contains / 投影</span>';
      renderChips();
      if (!keepExpr) pathEl.value = JP_CHIPS[m][0][0];
    }
    function run() {
      err.hidden = true;
      let data;
      try { data = JSON.parse(input.value); }
      catch (e) { err.textContent = 'JSON 解析失败：' + e.message; err.hidden = false; stats.innerHTML = ''; out.value = ''; info.innerHTML = ''; lastText = ''; return; }
      const expr = pathEl.value.trim();
      if (!expr) { out.value = JSON.stringify(data, null, 2); lastText = out.value; stats.innerHTML = K.statTiles([['匹配数量', '1', '未填写表达式，返回完整 JSON'], ['结果类型', typeName(data), '根节点'], ['字符长度', out.value.length.toLocaleString('en-US'), '格式化后 JSON'], ['引擎', mode === 'jsonpath' ? 'JSONPath' : 'JMESPath', '—']], 0); info.innerHTML = '<span class="hint">未填写表达式，默认显示全部 JSON。</span>'; return; }
      let result, vals, truncated = false, detail = '';
      try {
        if (mode === 'jsonpath') {
          const steps = jpParsePath(expr);
          const res = jpEval(data, steps);
          vals = res.values; truncated = res.truncated;
          detail = steps.length + ' 个路径片段';
          result = vals.length === 1 ? vals[0] : vals;
        } else {
          if (!window.jmespath || typeof window.jmespath.search !== 'function') throw new Error('JMESPath 引擎未加载，请刷新页面重试。');
          result = window.jmespath.search(data, expr);
          vals = result === undefined ? [] : (Array.isArray(result) ? result : [result]);
          detail = 'jmespath.search';
        }
      } catch (e) {
        err.textContent = (mode === 'jsonpath' ? 'JSONPath ' : 'JMESPath ') + '解析失败：' + (e && e.message ? e.message : '表达式有误');
        err.hidden = false; out.value = ''; lastText = '';
        stats.innerHTML = K.statTiles([['匹配数量', '0', expr], ['状态', '语法错误', '请检查表达式'], ['引擎', mode === 'jsonpath' ? 'JSONPath' : 'JMESPath', '—'], ['表达式字数', String(expr.length), '—']], 0);
        info.innerHTML = '<span class="hint">修正表达式后会自动重新查询。</span>';
        return;
      }
      if (mode === 'jmespath' && result === undefined) {
        out.value = ''; lastText = '';
        stats.innerHTML = K.statTiles([['匹配数量', '0', expr], ['结果类型', '—', '无匹配'], ['字符长度', '0', '格式化后 JSON'], ['引擎', 'JMESPath', detail]], 0);
        info.innerHTML = '<span class="hint">表达式没有匹配到任何值（JMESPath 对不存在的路径返回 null，投影过滤后为空时也可能无结果）。</span>';
        return;
      }
      const text = JSON.stringify(result, null, 2);
      out.value = text == null ? String(result) : text; lastText = out.value;
      const shownCount = vals.length;
      stats.innerHTML = K.statTiles([
        ['匹配数量', String(shownCount) + (truncated ? '+' : ''), truncated ? '结果超过上限，已截断到 5000 条' : (mode === 'jsonpath' ? '结果节点数' : '返回数组/单值按元素计数')],
        ['结果类型', typeName(result), vals.length <= 1 ? '单个值' : '自动合并为数组'],
        ['字符长度', out.value.length.toLocaleString('en-US'), '格式化后 JSON'],
        ['引擎', mode === 'jsonpath' ? 'JSONPath' : 'JMESPath', detail],
      ], 0);
      const previews = vals.slice(0, 30).map((v, i) => `<div class="unit-line"><span>结果 ${i + 1} · ${typeName(v)}</span><strong>${esc(typeof v === 'object' && v !== null ? JSON.stringify(v).slice(0, 80) : String(v))}</strong></div>`).join('');
      info.innerHTML = (previews || '<span class="hint">没有匹配到结果。</span>') + (vals.length > 30 ? `<p class="hint" style="margin-top:8px">仅展示前 30 条，共 ${vals.length} 条${truncated ? '（已截断）' : ''}。</p>` : '') + `<p class="hint" style="margin-top:8px">${esc(mode === 'jsonpath' ? '路径解析：' + detail : '引擎：本地 jmespath.js · ' + detail)}</p>`;
    }
    root.querySelector('#jpMode').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-mode]'); if (!b || b.dataset.mode === mode) return;
      setMode(b.dataset.mode, false); run();
    });
    root.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-jp]');
      if (chip && !chip.closest('#jpMode')) { pathEl.value = chip.dataset.jp; run(); }
    });
    $('#jpRun', root).addEventListener('click', run);
    input.addEventListener('input', K.debounce(run, 220));
    pathEl.addEventListener('input', K.debounce(run, 140));
    pathEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
    $('#jpCopy', root).addEventListener('click', () => { if (!lastText) { ctx.toast('没有可复制的结果'); return; } ctx.copy(lastText, '提取结果已复制'); });
    setMode('jsonpath', true);
    input.value = JP_SAMPLE;
    run();
  };

  /* ======================================================================
     OpenAPI / Swagger previewer
     ====================================================================== */
  const OA_SAMPLE = {
    openapi: '3.0.3',
    info: { title: 'cfi.ccwu.cc Demo API', version: '1.0.0', description: '演示用 REST API：工具目录、单件工具详情与反馈提交。纯前端预览，不发送任何请求。' },
    servers: [{ url: 'https://cfi.ccwu.cc', description: '生产环境' }],
    tags: [{ name: 'tools', description: '工具目录' }, { name: 'feedback', description: '反馈' }],
    paths: {
      '/api/tools': {
        get: {
          tags: ['tools'], summary: '列出工具', operationId: 'listTools', description: '按盒子或关键词筛选工具目录。',
          parameters: [
            { name: 'box', in: 'query', required: false, description: '盒子 ID，例如 net / media', schema: { type: 'string' } },
            { name: 'limit', in: 'query', required: false, description: '返回数量上限', schema: { type: 'integer', default: 20, maximum: 100 } },
          ],
          responses: {
            '200': { description: '工具列表', content: { 'application/json': { schema: { type: 'object', required: ['items'], properties: { total: { type: 'integer', description: '匹配总数' }, items: { type: 'array', items: { $ref: '#/components/schemas/Tool' } } } }, example: { total: 2, items: [{ id: 'ip', name: 'IP 查询', box: 'net', local: true }, { id: 'audioedit', name: '音频剪辑工作台', box: 'media', local: true }] } } } },
          },
        },
      },
      '/api/tools/{id}': {
        get: {
          tags: ['tools'], summary: '获取单件工具', operationId: 'getTool',
          parameters: [{ name: 'id', in: 'path', required: true, description: '工具 slug', schema: { type: 'string' } }],
          responses: {
            '200': { description: '工具详情', content: { 'application/json': { schema: { $ref: '#/components/schemas/Tool' } } } },
            '404': { description: '工具不存在', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          },
        },
      },
      '/api/feedback': {
        post: {
          tags: ['feedback'], summary: '提交反馈', operationId: 'submitFeedback',
          requestBody: { required: true, description: '反馈内容', content: { 'application/json': { schema: { $ref: '#/components/schemas/Feedback' }, example: { message: '很好用，希望增加批量导出。', contact: 'hi@example.com' } } } },
          responses: {
            '200': { description: '已接收', content: { 'application/json': { schema: { type: 'object', properties: { ok: { type: 'boolean', example: true } } } } } },
            '400': { description: '参数校验失败', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          },
        },
      },
    },
    components: {
      schemas: {
        Tool: { type: 'object', required: ['id', 'name', 'box'], properties: { id: { type: 'string', example: 'audioedit' }, name: { type: 'string', example: '音频剪辑工作台' }, box: { type: 'string', example: 'media' }, local: { type: 'boolean', description: '是否纯本地运行', example: true } } },
        Feedback: { type: 'object', required: ['message'], properties: { message: { type: 'string', minLength: 2, maxLength: 2000, example: '很好用' }, contact: { type: 'string', format: 'email', example: 'hi@example.com' } } },
        Error: { type: 'object', required: ['error'], properties: { error: { type: 'string', example: 'Not Found' }, message: { type: 'string', example: '工具不存在' } } },
      },
    },
  };
  const OA_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace'];

  function oaPointer(spec, ref) {
    if (!ref || ref[0] !== '#') return null;
    const parts = ref.replace(/^#\/?/, '').split('/').map((p) => decodeURIComponent(p).replace(/~1/g, '/').replace(/~0/g, '~'));
    let cur = spec;
    for (const p of parts) { if (cur == null || typeof cur !== 'object' || !(p in cur)) return null; cur = cur[p]; }
    return cur;
  }
  function oaResolveSchema(spec, schema, depth, seen) {
    depth = depth || 0; seen = seen || new Set();
    if (!schema || typeof schema !== 'object' || depth > 14) return schema;
    if (schema.$ref) {
      if (seen.has(schema.$ref)) return { type: 'object', description: '循环引用 ' + schema.$ref, 'x-cycle': true };
      const target = oaPointer(spec, schema.$ref);
      if (!target) return { type: 'object', description: '未找到引用 ' + schema.$ref, 'x-missing': true };
      const nextSeen = new Set(seen); nextSeen.add(schema.$ref);
      return oaResolveSchema(spec, target, depth + 1, nextSeen);
    }
    if (schema.allOf && Array.isArray(schema.allOf)) {
      const merged = { type: 'object', properties: {}, required: [] };
      schema.allOf.forEach((sub) => {
        const r = oaResolveSchema(spec, sub, depth + 1, seen);
        if (r && r.properties) Object.assign(merged.properties, r.properties);
        if (r && r.required) merged.required = merged.required.concat(r.required);
      });
      if (schema.description) merged.description = schema.description;
      return merged;
    }
    if ((schema.oneOf || schema.anyOf) && !schema.type) {
      const first = oaResolveSchema(spec, (schema.oneOf || schema.anyOf)[0], depth + 1, seen);
      if (first && typeof first === 'object') return Object.assign({}, first, { description: (schema.description || '') + '（oneOf/anyOf 显示第一个分支）' });
    }
    if (schema.type === 'array' && schema.items) return Object.assign({}, schema, { items: oaResolveSchema(spec, schema.items, depth + 1, seen) });
    if (schema.properties) {
      const props = {};
      Object.keys(schema.properties).forEach((k) => { props[k] = oaResolveSchema(spec, schema.properties[k], depth + 1, seen); });
      return Object.assign({}, schema, { properties: props });
    }
    if (schema.additionalProperties && typeof schema.additionalProperties === 'object') return Object.assign({}, schema, { additionalProperties: oaResolveSchema(spec, schema.additionalProperties, depth + 1, seen) });
    return schema;
  }
  function oaSampleValue(spec, schema, depth) {
    depth = depth || 0;
    const s = oaResolveSchema(spec, schema);
    if (!s || typeof s !== 'object' || depth > 10) return null;
    if (s.example !== undefined) return s.example;
    if (s.default !== undefined) return s.default;
    if (s.enum && s.enum.length) return s.enum[0];
    const type = s.type || (s.properties ? 'object' : (s.items ? 'array' : 'string'));
    if (type === 'object') {
      const o = {};
      Object.keys(s.properties || {}).forEach((k) => { o[k] = oaSampleValue(spec, s.properties[k], depth + 1); });
      return o;
    }
    if (type === 'array') return [oaSampleValue(spec, s.items || { type: 'string' }, depth + 1)];
    if (type === 'integer' || type === 'number') return s.minimum !== undefined ? s.minimum : 1;
    if (type === 'boolean') return false;
    if (s.format === 'date-time') return '2026-01-01T00:00:00Z';
    if (s.format === 'date') return '2026-01-01';
    if (s.format === 'email') return 'user@example.com';
    if (s.format === 'uri' || s.format === 'url') return 'https://cfi.ccwu.cc';
    return 'string';
  }
  function oaExampleForContent(spec, content) {
    if (!content || typeof content !== 'object') return null;
    const types = Object.keys(content);
    const ct = types.includes('application/json') ? 'application/json' : types[0];
    if (!ct) return null;
    const media = content[ct] || {};
    if (media.example !== undefined) return { contentType: ct, value: media.example };
    if (media.examples && typeof media.examples === 'object') {
      const first = Object.values(media.examples)[0];
      if (first && first.value !== undefined) return { contentType: ct, value: first.value };
    }
    if (media.schema) return { contentType: ct, value: oaSampleValue(spec, media.schema) };
    return null;
  }
  function oaNormalize(spec) {
    if (!spec || typeof spec !== 'object' || Array.isArray(spec)) throw new Error('规范内容必须是 JSON 对象或 YAML 映射。');
    const swagger2 = String(spec.swagger || '').startsWith('2');
    if (!swagger2 && !spec.openapi) throw new Error('未发现 openapi 或 swagger 字段：请确认粘贴的是 OpenAPI 3.x 或 Swagger 2.0 文档。');
    const info = spec.info || {};
    const servers = [];
    if (Array.isArray(spec.servers)) spec.servers.forEach((s) => { if (s && s.url) servers.push({ url: s.url, description: s.description || '' }); });
    if (swagger2) {
      const base = (spec.basePath || '');
      const schemes = Array.isArray(spec.schemes) && spec.schemes.length ? spec.schemes : ['https'];
      const host = spec.host || '';
      if (host) schemes.forEach((sc) => servers.push({ url: sc + '://' + host + base, description: 'Swagger 2.0 server' }));
      else if (base) servers.push({ url: base, description: 'Swagger 2.0 basePath' });
    }
    if (!servers.length) servers.push({ url: '/', description: '相对当前主机' });
    const tagDefs = Array.isArray(spec.tags) ? spec.tags.filter((t) => t && t.name) : [];
    const endpoints = [];
    const paths = spec.paths && typeof spec.paths === 'object' ? spec.paths : {};
    Object.keys(paths).forEach((path) => {
      const item = paths[path];
      if (!item || typeof item !== 'object') return;
      OA_METHODS.forEach((method) => {
        const op = item[method];
        if (!op || typeof op !== 'object') return;
        let params = Array.isArray(op.parameters) ? op.parameters.slice() : (Array.isArray(item.parameters) ? item.parameters.slice() : []);
        let requestBody = op.requestBody || null;
        if (swagger2) {
          params = params.filter((p) => p && p.in !== 'body' && p.in !== 'formData');
          const bodyParam = (Array.isArray(op.parameters) ? op.parameters : []).find((p) => p && p.in === 'body');
          if (bodyParam) requestBody = { required: !!bodyParam.required, description: bodyParam.description || '', content: { 'application/json': { schema: bodyParam.schema || {} } } };
          else {
            const formParams = (Array.isArray(op.parameters) ? op.parameters : []).filter((p) => p && p.in === 'formData');
            if (formParams.length) {
              const props = {}; const req = [];
              formParams.forEach((p) => { const s = p.schema || { type: p.type || 'string' }; if (p.description) s.description = p.description; props[p.name] = s; if (p.required) req.push(p.name); });
              requestBody = { required: req.length > 0, content: { 'application/x-www-form-urlencoded': { schema: { type: 'object', properties: props, required: req } } } };
            }
          }
        }
        const responses = {};
        const rawResp = op.responses || {};
        Object.keys(rawResp).forEach((code) => {
          const r = rawResp[code] || {};
          if (swagger2) {
            const schema = r.schema || null;
            const ctype = schema ? (Array.isArray(r.produces) && r.produces[0]) || ((Array.isArray(spec.produces) && spec.produces[0]) || 'application/json') : null;
            responses[code] = { description: r.description || '', content: ctype ? { [ctype]: { schema: schema || {} } } : {} };
          } else responses[code] = { description: r.description || '', content: r.content || {} };
        });
        const tags = Array.isArray(op.tags) && op.tags.length ? op.tags : ['default'];
        endpoints.push({ method: method.toUpperCase(), path: path, summary: op.summary || '', description: op.description || '', operationId: op.operationId || '', tags: tags, deprecated: !!op.deprecated, parameters: params.filter(Boolean), requestBody: requestBody, responses: responses, security: op.security !== undefined ? op.security : spec.security, raw: op });
      });
    });
    const schemas = (spec.components && spec.components.schemas) || spec.definitions || {};
    return {
      swagger2: swagger2, version: spec.openapi || spec.swagger || '—', title: info.title || '未命名 API', apiVersion: info.version || '—', description: info.description || '',
      servers: servers, tagDefs: tagDefs, endpoints: endpoints, schemas: schemas, spec: spec,
    };
  }
  function oaMethodClass(m) { return 'm-' + m.toLowerCase(); }
  function oaBuildCurl(spec, ep, servers) {
    const base = (servers[0] && servers[0].url) || '';
    let url = (base === '/' ? '' : base.replace(/\/+$/, '')) + ep.path;
    const query = [];
    const headers = [];
    ep.parameters.forEach((p) => {
      if (!p || !p.name) return;
      if (p.in === 'path') {
        const val = oaSampleValue(spec.spec, p.schema || { type: 'string' });
        url = url.replace(new RegExp('\\{' + p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\}', 'g'), encodeURIComponent(String(val == null ? 'value' : val)));
      } else if (p.in === 'query') {
        const val = oaSampleValue(spec.spec, p.schema || p || { type: 'string' });
        query.push(encodeURIComponent(p.name) + '=' + encodeURIComponent(String(val == null ? '' : val)));
      } else if (p.in === 'header') headers.push([p.name, String(oaSampleValue(spec.spec, p.schema || p || { type: 'string' }))]);
    });
    if (query.length) url += (url.includes('?') ? '&' : '?') + query.join('&');
    const sec = ep.security;
    if (Array.isArray(sec) && sec.length) headers.push(['Authorization', 'Bearer <token>']);
    const sh = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";
    let cmd = 'curl -X ' + ep.method + ' ' + sh(url);
    headers.forEach(([k, v]) => { cmd += ' \\\n  -H ' + sh(k + ': ' + v); });
    if (ep.requestBody && ep.requestBody.content) {
      const ex = oaExampleForContent(spec.spec, ep.requestBody.content);
      if (ex) {
        cmd += ' \\\n  -H ' + sh('Content-Type: ' + ex.contentType);
        if (ex.contentType.includes('json')) cmd += ' \\\n  -d ' + sh(JSON.stringify(ex.value, null, 2));
      }
    }
    return cmd;
  }
  function oaSchemaBlock(spec, schema, title) {
    const resolved = oaResolveSchema(spec, schema);
    return `<details class="v39-oa-schema" open><summary>${esc(title || 'Schema')}</summary><pre class="v39-pre">${esc(JSON.stringify(resolved, null, 2))}</pre></details>`;
  }

  BT.openapi = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="field">
          <div class="panel-row"><label class="field-label" for="oaIn">OpenAPI / Swagger 规范 <span>支持 OpenAPI 3.x 与 Swagger 2.0，JSON 或 YAML</span></label><label class="btn btn-outline btn-sm v39-filebtn" for="oaFile">上传 .json / .yaml</label><input id="oaFile" type="file" accept=".json,.yaml,.yml,.txt" hidden></div>
          <textarea class="textarea textarea-mono textarea-lg" id="oaIn" spellcheck="false"></textarea>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="oaRun">解析并预览</button>
          <button class="btn btn-ghost btn-sm" type="button" id="oaSample">载入示例 API</button>
          <button class="btn btn-ghost btn-sm" type="button" id="oaClear">清空</button>
          <span class="hint" id="oaStatus">本地解析，不会发起 API 请求</span>
        </div>
        <div class="alert alert-error" id="oaError" hidden></div>
        <div class="stat-tiles" id="oaStats" hidden></div>
        <div class="result-box" id="oaMeta" hidden></div>
        <div class="v39-oa-layout" id="oaMain" hidden>
          <div class="v39-oa-side">
            <input class="input input-sm" id="oaSearch" type="search" placeholder="搜索路径 / 摘要 / 方法 / 标签" autocomplete="off">
            <div class="v39-oa-list" id="oaList"></div>
          </div>
          <div class="v39-oa-detail" id="oaDetail"></div>
        </div>
        <p class="panel-note"><strong>预览内容：</strong>标题、版本、服务器、按标签分组的接口列表、参数表、请求体示例、响应状态与 Schema、可直接复制的 cURL 示例。支持本地 <code>$ref</code> 解析（<code>#/components/schemas/...</code> 与 Swagger 2.0 <code>#/definitions/...</code>），循环引用会保留占位说明。YAML 解析为常见子集；不验证规范合法性。规范文本只在本机处理。</p>
      </div>`;
    const inEl = $('#oaIn', root), errEl = $('#oaError', root), mainEl = $('#oaMain', root), listEl = $('#oaList', root), detailEl = $('#oaDetail', root), searchEl = $('#oaSearch', root), metaEl = $('#oaMeta', root), statsEl = $('#oaStats', root), statusEl = $('#oaStatus', root);
    let state = null, activeIndex = 0, filterText = '';
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    function parseInput() {
      const raw = inEl.value.trim();
      if (!raw) throw new Error('请粘贴 OpenAPI / Swagger 规范内容，或上传文件。');
      let spec = null;
      try { spec = JSON.parse(raw); }
      catch (jsonErr) {
        if (typeof K.parseYaml !== 'function') throw new Error('JSON 解析失败，且 YAML 解析器未加载：' + jsonErr.message);
        try { spec = K.parseYaml(raw); } catch (yamlErr) { throw new Error('JSON 解析失败（' + jsonErr.message + '）；YAML 解析失败（' + yamlErr.message + '）。'); }
      }
      return oaNormalize(spec);
    }
    function groupEndpoints(eps) {
      const groups = []; const map = new Map();
      state.tagDefs.forEach((t) => { map.set(t.name, { name: t.name, description: t.description || '', items: [] }); });
      eps.forEach((ep) => {
        const tag = ep.tags[0] || 'default';
        if (!map.has(tag)) { const g = { name: tag, description: '', items: [] }; map.set(tag, g); groups.push(g); }
        map.get(tag).items.push(ep);
      });
      state.tagDefs.forEach((t) => { const g = map.get(t.name); if (g && g.items.length && !groups.includes(g)) groups.push(g); });
      return groups.filter((g) => g.items.length);
    }
    function renderList() {
      if (!state) return;
      const q = filterText.trim().toLowerCase();
      const eps = state.endpoints.filter((ep) => {
        if (!q) return true;
        return (ep.method + ' ' + ep.path + ' ' + ep.summary + ' ' + ep.operationId + ' ' + ep.tags.join(' ')).toLowerCase().includes(q);
      });
      if (!eps.length) { listEl.innerHTML = '<p class="hint" style="padding:12px">没有匹配的接口。</p>'; return; }
      const groups = groupEndpoints(eps);
      listEl.innerHTML = groups.map((g) => `<div class="v39-oa-group"><div class="v39-oa-group-head"><strong>${esc(g.name)}</strong>${g.description ? `<span>${esc(g.description)}</span>` : ''}</div>${g.items.map((ep) => {
        const idx = state.endpoints.indexOf(ep);
        return `<button type="button" class="v39-oa-item${idx === activeIndex ? ' is-active' : ''}" data-idx="${idx}"><span class="v39-method ${oaMethodClass(ep.method)}">${esc(ep.method)}</span><span class="v39-oa-item-main"><code>${esc(ep.path)}</code><em>${esc(ep.summary || ep.operationId || '—')}${ep.deprecated ? ' · deprecated' : ''}</em></span></button>`;
      }).join('')}</div>`).join('');
      listEl.querySelectorAll('.v39-oa-item').forEach((b) => b.addEventListener('click', () => {
        activeIndex = Number(b.dataset.idx); renderList(); renderDetail();
      }));
    }
    function renderDetail() {
      const ep = state && state.endpoints[activeIndex];
      if (!ep) { detailEl.innerHTML = '<p class="hint">选择左侧接口查看详情。</p>'; return; }
      const spec = state.spec;
      const curl = oaBuildCurl(state, ep, state.servers);
      const paramRows = ep.parameters.map((p0) => {
        const p = p0.$ref ? (oaPointer(spec, p0.$ref) || p0) : p0;
        const schema = oaResolveSchema(spec, p.schema || { type: p.type || 'string', format: p.format, enum: p.enum, default: p.default });
        const typeStr = (schema && (schema.type || (schema.$ref ? '$ref' : ''))) || (p.type || '—') + (schema && schema.format ? ' · ' + schema.format : '');
        return `<tr><td><code>${esc(p.name || '—')}</code></td><td><span class="v39-badge is-muted">${esc(p.in || '—')}</span></td><td>${p.required ? '<span class="v39-badge is-warn">必填</span>' : '<span class="hint">可选</span>'}</td><td><span class="v39-code">${esc(String(typeStr))}</span></td><td>${esc(p.description || (schema && schema.description) || '—')}</td></tr>`;
      }).join('');
      let bodyHtml = '<p class="hint">此接口没有请求体。</p>';
      if (ep.requestBody) {
        const rb = ep.requestBody.$ref ? (oaPointer(spec, ep.requestBody.$ref) || ep.requestBody) : ep.requestBody;
        const content = rb.content || {};
        const ctypes = Object.keys(content);
        const ex = oaExampleForContent(spec, content);
        const schema = ctypes.length && content[ctypes[0]].schema ? content[ctypes[0]].schema : null;
        bodyHtml = `<div class="v39-pills">${ctypes.map((ct) => `<span class="v39-pill">${esc(ct)}</span>`).join('')}${rb.required ? '<span class="v39-badge is-warn">必填</span>' : ''}</div>`
          + (rb.description ? `<p class="hint">${esc(rb.description)}</p>` : '')
          + (ex ? `<h4 class="v39-sub">示例请求体（${esc(ex.contentType)}）</h4><pre class="v39-pre">${esc(JSON.stringify(ex.value, null, 2))}</pre>` : '')
          + (schema ? oaSchemaBlock(spec, schema, '请求体 Schema') : '');
      }
      const respHtml = Object.keys(ep.responses).map((code) => {
        const r = ep.responses[code] || {};
        const ex = oaExampleForContent(spec, r.content);
        const ctypes = Object.keys(r.content || {});
        const schema = ctypes.length && r.content[ctypes[0]].schema ? r.content[ctypes[0]].schema : null;
        const cls = /^2/.test(code) ? 'is-ok' : (/^3/.test(code) ? 'is-info' : (/^4/.test(code) ? 'is-warn' : (/^5/.test(code) ? 'is-error' : 'is-muted')));
        return `<div class="v39-oa-resp"><div class="v39-oa-resp-head"><span class="v39-badge ${cls}">${esc(code)}</span><strong>${esc(r.description || '—')}</strong>${ctypes.length ? `<span class="v39-pill">${esc(ctypes.join(' / '))}</span>` : ''}</div>${ex ? `<pre class="v39-pre">${esc(JSON.stringify(ex.value, null, 2))}</pre>` : ''}${schema ? oaSchemaBlock(spec, schema, '响应 Schema') : ''}</div>`;
      }).join('') || '<p class="hint">没有定义响应。</p>';
      detailEl.innerHTML = `
        <div class="v39-oa-head"><div class="v39-oa-title"><span class="v39-method ${oaMethodClass(ep.method)}">${esc(ep.method)}</span><code>${esc(ep.path)}</code></div><h3>${esc(ep.summary || state.title)}</h3>${ep.description ? `<p class="hint">${esc(ep.description)}</p>` : ''}<div class="v39-pills">${ep.operationId ? `<span class="v39-pill">operationId: ${esc(ep.operationId)}</span>` : ''}${ep.tags.map((t) => `<span class="v39-pill">#${esc(t)}</span>`).join('')}${ep.deprecated ? '<span class="v39-badge is-warn">已弃用 deprecated</span>' : ''}</div></div>
        <div class="v39-snippet"><div class="v39-snippet-head"><strong>cURL 示例</strong><button class="btn btn-ghost btn-xs" type="button" id="oaCopyCurl">复制 cURL</button></div><pre class="v39-pre" id="oaCurl">${esc(curl)}</pre></div>
        <h4 class="v39-sub">参数（${ep.parameters.length}）</h4>${ep.parameters.length ? `<div class="v39-table-wrap"><table class="v39-table"><thead><tr><th>名称</th><th>位置</th><th>必填</th><th>类型</th><th>说明</th></tr></thead><tbody>${paramRows}</tbody></table></div>` : '<p class="hint">此接口没有参数。</p>'}
        <h4 class="v39-sub">请求体</h4>${bodyHtml}
        <h4 class="v39-sub">响应（${Object.keys(ep.responses).length}）</h4>${respHtml}
        <p class="hint" style="margin-top:10px">Operation 对象字段：${esc(Object.keys(ep.raw).join('、') || '—')}</p>`;
      const copyBtn = $('#oaCopyCurl', detailEl);
      if (copyBtn) copyBtn.addEventListener('click', () => ctx.copy(curl, 'cURL 已复制'));
    }
    function run() {
      showErr('');
      try {
        state = parseInput();
      } catch (e) {
        showErr(e.message || '解析失败');
        statsEl.hidden = true; metaEl.hidden = true; mainEl.hidden = true; state = null; return;
      }
      activeIndex = 0; filterText = ''; searchEl.value = '';
      statsEl.hidden = false;
      statsEl.innerHTML = K.statTiles([
        ['接口数量', String(state.endpoints.length), Object.keys(state.spec.paths || {}).length + ' 条路径'],
        ['规范版本', state.swagger2 ? 'Swagger ' + state.version : 'OpenAPI ' + state.version, state.title + ' · v' + state.apiVersion],
        ['模型 Schema', String(Object.keys(state.schemas).length), 'components.schemas / definitions'],
        ['服务器', String(state.servers.length), state.servers[0] ? state.servers[0].url : '—'],
      ], 0);
      metaEl.hidden = false;
      metaEl.innerHTML = `<div class="result-head"><span class="result-title">${esc(state.title)} <span class="v39-badge is-ok">v${esc(state.apiVersion)}</span></span><span class="hint">${state.swagger2 ? 'Swagger 2.0' : 'OpenAPI ' + esc(state.version)}</span></div>${state.description ? `<p>${esc(state.description)}</p>` : ''}<div class="v39-pills">${state.servers.map((s) => `<span class="v39-pill">${esc(s.url)}${s.description ? ' · ' + esc(s.description) : ''}</span>`).join('')}</div>`;
      mainEl.hidden = false;
      renderList(); renderDetail();
      statusEl.textContent = '解析完成：' + state.endpoints.length + ' 个接口';
    }
    $('#oaRun', root).addEventListener('click', run);
    $('#oaSample', root).addEventListener('click', () => { inEl.value = JSON.stringify(OA_SAMPLE, null, 2); run(); ctx.toast('已载入示例 API'); });
    $('#oaClear', root).addEventListener('click', () => { inEl.value = ''; state = null; errEl.hidden = true; statsEl.hidden = true; metaEl.hidden = true; mainEl.hidden = true; statusEl.textContent = '已清空'; inEl.focus(); });
    searchEl.addEventListener('input', K.debounce(() => { filterText = searchEl.value; renderList(); }, 120));
    $('#oaFile', root).addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      try { inEl.value = await K.readAsText(f); run(); ctx.toast('已读取：' + f.name); } catch (err) { showErr('读取文件失败'); }
      e.target.value = '';
    });
    inEl.addEventListener('input', K.debounce(() => { if (inEl.value.trim()) run(); }, 600));
    inEl.value = JSON.stringify(OA_SAMPLE, null, 2);
    run();
  };

  /* ======================================================================
     SQL dialect converter
     ====================================================================== */
  const SQL_SAMPLE = [
    'CREATE TABLE `users` (',
    '  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,',
    '  `name` VARCHAR(64) NOT NULL,',
    '  `active` TINYINT(1) DEFAULT 1,',
    '  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,',
    '  PRIMARY KEY (`id`)',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;',
    '',
    "SELECT `id`, IFNULL(`name`, '匿名') AS display_name",
    'FROM `users`',
    'WHERE `created_at` >= NOW()',
    'ORDER BY `id` DESC',
    'LIMIT 10, 20;',
  ].join('\n');
  const SQL_LANG = { mysql: 'MySQL', postgres: 'PostgreSQL', sqlite: 'SQLite' };

  function sqlProtect(sql) {
    const store = []; let out = '', i = 0;
    while (i < sql.length) {
      const c = sql[i], n = sql[i + 1];
      if (c === "'") {
        let j = i + 1;
        for (; j < sql.length; j++) {
          if (sql[j] === '\\') { j++; continue; }
          if (sql[j] === "'") { if (sql[j + 1] === "'") { j++; continue; } break; }
        }
        const key = '\u0001S' + store.length + '\u0001'; store.push(sql.slice(i, j + 1)); out += key; i = j + 1; continue;
      }
      if (c === '-' && n === '-') { const e = sql.indexOf('\n', i); const j = e < 0 ? sql.length : e; const key = '\u0001C' + store.length + '\u0001'; store.push(sql.slice(i, j)); out += key; i = j; continue; }
      if (c === '/' && n === '*') { const e = sql.indexOf('*/', i + 2); const j = e < 0 ? sql.length : e + 2; const key = '\u0001C' + store.length + '\u0001'; store.push(sql.slice(i, j)); out += key; i = j; continue; }
      out += c; i++;
    }
    return { text: out, store: store };
  }
  function sqlRestore(text, store) { return text.replace(/\u0001[SC](\d+)\u0001/g, (m, idx) => store[Number(idx)]); }
  function sqlConvertQuotes(text, target) {
    let out = '', i = 0;
    while (i < text.length) {
      const c = text[i];
      if (c === '"' || c === '`') {
        let j = i + 1, inner = '';
        while (j < text.length) {
          if (text[j] === c) { if (text[j + 1] === c) { inner += c; j += 2; continue; } break; }
          inner += text[j++];
        }
        out += target === 'mysql' ? '`' + inner + '`' : '"' + inner + '"';
        i = j + 1; continue;
      }
      out += c; i++;
    }
    return out;
  }
  function sqlConvert(sql, source, target) {
    const diags = [];
    const add = (level, title, desc) => { if (!diags.some((d) => d.title === title)) diags.push({ level: level, title: title, desc: desc }); };
    if (source === target) {
      add('info', '源方言与目标方言相同', '未做任何改写，仅完成风险扫描。');
      return { out: sql, diags: diags };
    }
    if (source === 'mysql' && target !== 'mysql' && /`[^`]+`/.test(sql)) add('info', '标识符引号改写', target === 'postgres' ? '反引号 `name` 已改写为标准双引号 "name"；PostgreSQL 中未加引号的名字会被折叠为小写。' : '反引号 `name` 已改写为双引号 "name"（SQLite 同时兼容两种写法）。');
    if (target === 'mysql' && source !== 'mysql' && /"[^"]+"/.test(sql)) add('info', '标识符引号改写', target === 'mysql' ? '双引号已改写为反引号；字符串请使用单引号。' : '');
    const prot = sqlProtect(sql);
    let t = sqlConvertQuotes(prot.text, target);

    if (target === 'postgres') {
      if (/\bAUTO_INCREMENT\b/i.test(sql)) { t = t.replace(/\bAUTO_INCREMENT\b/gi, 'GENERATED BY DEFAULT AS IDENTITY'); add('info', 'AUTO_INCREMENT → IDENTITY', '已改写为 GENERATED BY DEFAULT AS IDENTITY（PostgreSQL 10+）；如使用更早版本需改为 SERIAL。'); }
      if (/\bUNSIGNED\b/i.test(sql)) { t = t.replace(/\bUNSIGNED\b/gi, ''); add('warn', '移除了 UNSIGNED', 'PostgreSQL 没有无符号整数类型；取值范围与负值约束需用 CHECK（如 CHECK (col >= 0)）或改为 NUMERIC 自行保证。'); }
      if (/\bTINYINT\s*\(\s*1\s*\)/i.test(sql)) { t = t.replace(/\bTINYINT\s*\(\s*1\s*\)/gi, 'SMALLINT'); add('info', 'TINYINT(1) → SMALLINT', '如需表达布尔语义，建议改为 BOOLEAN（注意 0/1 与 true/false 的兼容）。'); }
      else if (/\bTINYINT\b/i.test(sql)) { t = t.replace(/\bTINYINT\b/gi, 'SMALLINT'); add('info', 'TINYINT → SMALLINT', 'PostgreSQL 无 TINYINT 单字节整数，已提升为 SMALLINT。'); }
      if (/\bDATETIME\b/i.test(sql)) { t = t.replace(/\bDATETIME\b/gi, 'TIMESTAMP'); add('info', 'DATETIME → TIMESTAMP', 'PostgreSQL 的 TIMESTAMP 不保存时区；需要按绝对时间存储时请改用 TIMESTAMPTZ。'); }
      if (/\bMEDIUMTEXT\b|\bLONGTEXT\b/i.test(sql)) { t = t.replace(/\bMEDIUMTEXT\b|\bLONGTEXT\b/gi, 'TEXT'); add('info', 'MEDIUMTEXT / LONGTEXT → TEXT', 'PostgreSQL 的 TEXT 没有 64KB 限制。'); }
      if (/\bIFNULL\s*\(/i.test(sql)) { t = t.replace(/\bIFNULL\s*\(/gi, 'COALESCE('); add('info', 'IFNULL → COALESCE', 'COALESCE 是标准 SQL 写法，接受多个参数。'); }
      if (/\bNOW\s*\(\s*\)/i.test(sql)) { t = t.replace(/\bNOW\s*\(\s*\)/gi, 'CURRENT_TIMESTAMP'); add('info', 'NOW() → CURRENT_TIMESTAMP', '标准 SQL 当前时间函数，事务内保持一致。'); }
      let limitFixed = false;
      t = t.replace(/\bLIMIT\s+(\d+)\s*,\s*(\d+)/gi, (m, a, b) => { limitFixed = true; return 'LIMIT ' + b + ' OFFSET ' + a; });
      if (limitFixed) add('info', 'LIMIT offset, count → LIMIT count OFFSET offset', '已交换参数顺序为 PostgreSQL 语法。');
      if (/ENGINE\s*=|DEFAULT\s+CHARSET|CHARSET\s*=/i.test(sql)) { t = t.replace(/\s*ENGINE\s*=\s*[A-Za-z0-9_]+/gi, '').replace(/\s*DEFAULT\s+CHARSET\s*=\s*[A-Za-z0-9_]+/gi, '').replace(/\s*CHARSET\s*=\s*[A-Za-z0-9_]+/gi, ''); add('info', '已移除 MySQL 表选项', 'ENGINE / CHARSET 没有 PostgreSQL 等价表选项，已删除。'); }
      if (/\bCOLLATE\s+utf8mb4/i.test(sql)) { t = t.replace(/\bCOLLATE\s+utf8mb4\w*/gi, ''); add('warn', '已移除 MySQL 排序规则', 'PostgreSQL 排序规则需改写为 COLLATE "C" / "zh-x-icu" 等；默认行为可能不同。'); }
      if (/\bDOUBLE\b/i.test(sql)) { t = t.replace(/\bDOUBLE\b(?!\s+PRECISION)/gi, 'DOUBLE PRECISION'); add('info', 'DOUBLE → DOUBLE PRECISION', 'PostgreSQL 的双精度类型名称。'); }
      if (/\bGROUP_CONCAT\s*\(/i.test(sql)) add('warn', 'GROUP_CONCAT 需手动改写', 'PostgreSQL 对应 STRING_AGG(expr, delimiter)；DISTINCT 与 ORDER BY 写法不同，请按实际需求改写。');
      if (/\bON\s+DUPLICATE\s+KEY\b/i.test(sql)) add('warn', 'ON DUPLICATE KEY UPDATE 需手动改写', 'PostgreSQL 使用 INSERT ... ON CONFLICT (column) DO UPDATE SET ...，必须显式指定冲突列 / 约束。');
      if (/\bIF\s*\(/i.test(sql)) add('warn', 'IF(cond, a, b) 需手动改写', 'PostgreSQL 可用 CASE WHEN cond THEN a ELSE b END 或 FILTER 子句。');
      if (/\bREGEXP\b/i.test(sql)) add('warn', 'REGEXP 需手动改写', 'PostgreSQL 用 ~ / ~* 或 regexp_match() / regexp_replace()。');
      if (/JSON_EXTRACT\s*\(|->>?\s*/i.test(sql)) add('warn', 'JSON 函数差异', 'MySQL JSON_EXTRACT 与 PostgreSQL -> / ->> / #>> 运算符不完全等价，复杂路径请逐条核对。');
    } else if (target === 'sqlite') {
      let autoHandled = false, autoCol = null;
      const autoRe = /("([^"]+)"|`([^`]+)`|([A-Za-z_][\w$]*))\s+(BIGINT|INT|INTEGER)\s+(?:UNSIGNED\s+)?(?:NOT\s+NULL\s+)?AUTO_INCREMENT/gi;
      t = t.replace(autoRe, (m, q, dq, bq, plain) => {
        autoCol = dq || bq || plain; autoHandled = true;
        return (q || autoCol) + ' INTEGER PRIMARY KEY AUTOINCREMENT';
      });
      if (autoHandled) {
        const escCol = autoCol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        t = t.replace(new RegExp(',\\s*PRIMARY\\s+KEY\\s*\\(\\s*"?' + escCol + '"?\\s*\\)', 'i'), '');
        t = t.replace(new RegExp('\\n?\\s*PRIMARY\\s+KEY\\s*\\(\\s*"?' + escCol + '"?\\s*\\)\\s*,?', 'i'), '');
        t = t.replace(/,(\s*\))/g, '$1');
        add('info', 'AUTO_INCREMENT 已改写', '已把自增列改为 SQLite 的 INTEGER PRIMARY KEY AUTOINCREMENT，并移除重复的表级 PRIMARY KEY。复合主键或复杂列定义需手动处理。');
      } else if (/\bAUTO_INCREMENT\b/i.test(sql)) { t = t.replace(/\s*\bAUTO_INCREMENT\b/gi, ''); add('warn', 'AUTO_INCREMENT 需手动处理', 'SQLite 自增列必须写成 INTEGER PRIMARY KEY AUTOINCREMENT，且一张表只能有一个；复杂定义请手动改写。'); }
      if (/\bUNSIGNED\b/i.test(sql)) { t = t.replace(/\bUNSIGNED\b/gi, ''); add('warn', '移除了 UNSIGNED', 'SQLite 没有无符号整数类型；如需非负约束请添加 CHECK (col >= 0)。'); }
      if (/\bTINYINT\s*\(\s*1\s*\)/i.test(sql)) { t = t.replace(/\bTINYINT\s*\(\s*1\s*\)/gi, 'INTEGER'); add('info', 'TINYINT(1) → INTEGER', 'SQLite 没有布尔类型，用 0/1 存储；建议在应用层映射 true/false。'); }
      else if (/\bTINYINT\b/i.test(sql)) { t = t.replace(/\bTINYINT\b/gi, 'INTEGER'); add('info', 'TINYINT → INTEGER', 'SQLite 只有动态整数类型。'); }
      if (/\bDATETIME\b/i.test(sql)) { t = t.replace(/\bDATETIME\b/gi, 'TEXT'); add('warn', 'DATETIME → TEXT', 'SQLite 没有日期类型：建议以 ISO-8601 文本或 Unix 时间戳存储；CURRENT_TIMESTAMP 生成的是 UTC 时间。'); }
      if (/\bMEDIUMTEXT\b|\bLONGTEXT\b/i.test(sql)) { t = t.replace(/\bMEDIUMTEXT\b|\bLONGTEXT\b/gi, 'TEXT'); add('info', 'MEDIUMTEXT / LONGTEXT → TEXT', 'SQLite 的 TEXT 不限制长度。'); }
      if (/\bNOW\s*\(\s*\)/i.test(sql)) { t = t.replace(/\bNOW\s*\(\s*\)/gi, 'CURRENT_TIMESTAMP'); add('info', 'NOW() → CURRENT_TIMESTAMP', 'SQLite 支持 CURRENT_TIMESTAMP（UTC）。'); }
      let limitFixed = false;
      t = t.replace(/\bLIMIT\s+(\d+)\s*,\s*(\d+)/gi, (m, a, b) => { limitFixed = true; return 'LIMIT ' + b + ' OFFSET ' + a; });
      if (limitFixed) add('info', 'LIMIT offset, count → LIMIT count OFFSET offset', 'SQLite 与 PostgreSQL 一样使用 LIMIT count OFFSET offset。');
      if (/ENGINE\s*=|DEFAULT\s+CHARSET|CHARSET\s*=/i.test(sql)) { t = t.replace(/\s*ENGINE\s*=\s*[A-Za-z0-9_]+/gi, '').replace(/\s*DEFAULT\s+CHARSET\s*=\s*[A-Za-z0-9_]+/gi, '').replace(/\s*CHARSET\s*=\s*[A-Za-z0-9_]+/gi, ''); add('info', '已移除 MySQL 表选项', 'ENGINE / CHARSET 对 SQLite 无意义，已删除。'); }
      if (/\bDOUBLE\b(?!\s+PRECISION)/i.test(sql)) { t = t.replace(/\bDOUBLE\b/gi, 'REAL'); add('info', 'DOUBLE → REAL', 'SQLite 浮点存储类为 REAL。'); }
      if (/\bON\s+DUPLICATE\s+KEY\b/i.test(sql)) add('warn', 'ON DUPLICATE KEY UPDATE 需手动改写', 'SQLite 使用 INSERT ... ON CONFLICT (column) DO UPDATE SET ...。');
      if (/\bGROUP_CONCAT\s*\(/i.test(sql)) add('info', 'GROUP_CONCAT 原生支持', 'SQLite 支持 GROUP_CONCAT(expr, separator)；MySQL 的 SEPARATOR 关键字需改为逗号参数写法。');
      if (/\bIFNULL\s*\(/i.test(sql)) add('info', 'IFNULL 原生支持', 'SQLite 同时支持 IFNULL(x, y) 与 COALESCE(x, y)。');
      if (/\bIF\s*\(/i.test(sql)) add('warn', 'IF(cond, a, b) 需手动改写', 'SQLite 使用 CASE WHEN cond THEN a ELSE b END 或 IIF(cond, a, b)（3.32+）。');
      if (/\bREGEXP\b/i.test(sql)) add('warn', 'REGEXP 需注册函数', 'SQLite 默认不内置 REGEXP 运算符，需要应用层注册 regexp 函数。');
      if (/\bAUTO_INCREMENT\b/i.test(sql) && !autoHandled) add('warn', '仍存在 AUTO_INCREMENT', '请检查自增主键定义。');
    } else if (target === 'mysql') {
      if (/GENERATED\s+(?:ALWAYS|BY\s+DEFAULT)\s+AS\s+IDENTITY/i.test(sql)) { t = t.replace(/\bGENERATED\s+(?:ALWAYS|BY\s+DEFAULT)\s+AS\s+IDENTITY(?:\s*\([^)]*\))?/gi, 'AUTO_INCREMENT'); add('info', 'IDENTITY → AUTO_INCREMENT', 'MySQL 使用 AUTO_INCREMENT，且列需为索引列（通常是主键）。'); }
      if (/\bBOOLEAN\b|\bBOOL\b/i.test(sql)) { t = t.replace(/\bBOOLEAN\b|\bBOOL\b/gi, 'TINYINT(1)'); add('info', 'BOOLEAN → TINYINT(1)', 'MySQL 的 BOOL/BOOLEAN 是 TINYINT(1) 的别名，改写后语义一致。'); }
      let limitFixed = false;
      t = t.replace(/\bLIMIT\s+(\d+)\s+OFFSET\s+(\d+)/gi, (m, cnt, off) => { limitFixed = true; return 'LIMIT ' + off + ', ' + cnt; });
      if (limitFixed) add('info', 'LIMIT count OFFSET offset → LIMIT offset, count', '已交换为 MySQL 习惯语法（两种写法 MySQL 都支持，但旧版本仅支持逗号形式）。');
      if (/\bILIKE\b/i.test(sql)) { t = t.replace(/\bILIKE\b/gi, 'LIKE'); add('info', 'ILIKE → LIKE', 'MySQL 默认排序规则通常大小写不敏感；如需区分大小写可用 BINARY 或指定 *_bin / *_cs 排序规则。'); }
      if (/::\s*[A-Za-z_][\w ]*/i.test(sql)) add('warn', 'PostgreSQL :: 类型转换需手动改写', 'MySQL 使用 CAST(expr AS type)；例如 created_at::date 改为 CAST(created_at AS DATE)。');
      if (/\bSERIAL\b|\bBIGSERIAL\b|\bSMALLSERIAL\b/i.test(sql)) add('warn', 'SERIAL 类型需手动改写', 'MySQL 使用 INT / BIGINT AUTO_INCREMENT 并设为主键；SERIAL 默认附带 NOT NULL 与序列。');
      if (/\bON\s+CONFLICT\b/i.test(sql)) add('warn', 'ON CONFLICT 需手动改写', 'MySQL 使用 INSERT ... ON DUPLICATE KEY UPDATE col = VALUES(col)（8.0.20+ 也可用别名）。');
      if (/\bRETURNING\b/i.test(sql)) add('warn', 'RETURNING 支持因版本而异', 'MySQL 8.0 对 INSERT ... RETURNING 并不通用；可用 LAST_INSERT_ID() 或在事务中再查询。');
      if (/\bSTRING_AGG\s*\(/i.test(sql)) add('warn', 'STRING_AGG 需手动改写', 'MySQL 使用 GROUP_CONCAT(expr SEPARATOR ...)。');
      if (/\bFILTER\s*\(\s*WHERE\b/i.test(sql)) add('warn', 'FILTER 子句需手动改写', 'MySQL 不支持 aggregate FILTER (WHERE ...)，需改用 CASE WHEN 或条件聚合。');
      if (/\bGENERATED\s+BY\s+DEFAULT\s+AS\s+IDENTITY\b/i.test(sql)) add('info', '自增标识', '已改为 AUTO_INCREMENT。');
    }
    const out = sqlRestore(t, prot.store).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!diags.length) add('info', '未发现常见方言差异', '转换结果仅做基础改写，复杂 SQL 请在目标数据库实测。');
    return { out: out + '\n', diags: diags };
  }

  BT.sqldialect = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="v39-grid-3">
          <div class="field"><label class="field-label" for="sdSrc">源方言</label><select class="select" id="sdSrc"><option value="mysql">MySQL</option><option value="postgres">PostgreSQL</option><option value="sqlite">SQLite</option></select></div>
          <div class="field"><label class="field-label" for="sdDst">目标方言</label><select class="select" id="sdDst"><option value="postgres" selected>PostgreSQL</option><option value="mysql">MySQL</option><option value="sqlite">SQLite</option></select></div>
          <div class="field"><label class="field-label">&nbsp;</label><button class="btn btn-ghost btn-sm" type="button" id="sdSwap">⇄ 互换源 / 目标</button></div>
        </div>
        <div class="field">
          <div class="panel-row"><label class="field-label" for="sdIn">SQL 输入 <span>覆盖建表与常见查询改写，不执行 SQL</span></label><button class="btn btn-ghost btn-xs" type="button" id="sdSample">载入 MySQL 示例</button></div>
          <textarea class="textarea textarea-mono textarea-lg" id="sdIn" spellcheck="false">${esc(SQL_SAMPLE)}</textarea>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="sdRun">转换并检查</button>
          <button class="btn btn-ghost btn-sm" type="button" id="sdCopy">复制转换结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="sdDownload">下载 .sql</button>
        </div>
        <div class="alert alert-error" id="sdError" hidden></div>
        <div class="stat-tiles" id="sdStats" hidden></div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="sdOut">转换结果（<span id="sdOutLang">PostgreSQL</span>）</label><textarea class="textarea textarea-mono" id="sdOut" readonly spellcheck="false"></textarea></div>
          <div class="result-box"><div class="result-head"><span class="result-title">方言差异与风险提示</span><span class="v39-badge is-muted" id="sdCount">0 项</span></div><div id="sdDiag" class="v39-diag-list"><p class="hint">点击「转换并检查」查看提示。</p></div></div>
        </div>
        <p class="panel-note"><strong>转换边界：</strong>重点处理建表语句与常见查询的机械差异（标识符引号、自增主键、无符号整数、TINYINT(1)、DATETIME、IFNULL / NOW、LIMIT 逗号写法、ENGINE / CHARSET、BOOLEAN、IDENTITY / ILIKE 等）；字符串字面量与注释内容保持不变。存储过程、触发器、窗口函数、JSON 路径、字符集排序规则、复杂函数语义与性能差异不会自动等价改写，均会给出提示，上线前请在目标数据库实测。</p>
      </div>`;
    const srcEl = $('#sdSrc', root), dstEl = $('#sdDst', root), inEl = $('#sdIn', root), outEl = $('#sdOut', root), errEl = $('#sdError', root), statsEl = $('#sdStats', root), diagEl = $('#sdDiag', root), countEl = $('#sdCount', root), outLangEl = $('#sdOutLang', root);
    let lastOut = '';
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    function run() {
      showErr('');
      const sql = inEl.value;
      if (!sql.trim()) { showErr('请输入需要转换的 SQL。'); outEl.value = ''; statsEl.hidden = true; diagEl.innerHTML = '<p class="hint">等待输入 SQL。</p>'; countEl.textContent = '0 项'; lastOut = ''; return; }
      const src = srcEl.value, dst = dstEl.value;
      outLangEl.textContent = SQL_LANG[dst];
      let res;
      try { res = sqlConvert(sql, src, dst); }
      catch (e) { showErr('转换失败：' + (e.message || '未知错误')); return; }
      outEl.value = res.out; lastOut = res.out;
      const warns = res.diags.filter((d) => d.level === 'warn').length;
      statsEl.hidden = false;
      statsEl.innerHTML = K.statTiles([
        ['转换方向', SQL_LANG[src] + ' → ' + SQL_LANG[dst], src === dst ? '同方言，仅扫描' : '常见差异机械改写'],
        ['提示数量', String(res.diags.length), '含转换说明与风险项'],
        ['需人工核对', String(warns), warns ? '请逐条确认后再上线' : '未发现高风险模式'],
        ['输出长度', outEl.value.length.toLocaleString('en-US'), '字符'],
      ], 0);
      countEl.textContent = res.diags.length + ' 项' + (warns ? ' · ' + warns + ' 项需核对' : '');
      countEl.className = 'v39-badge ' + (warns ? 'is-warn' : 'is-ok');
      diagEl.innerHTML = res.diags.map((d) => `<div class="v39-finding is-${d.level === 'warn' ? 'warn' : 'info'}"><strong>${esc(d.title)}</strong><span>${esc(d.desc)}</span></div>`).join('');
      ctx.toast('已转换：' + SQL_LANG[src] + ' → ' + SQL_LANG[dst]);
    }
    $('#sdRun', root).addEventListener('click', run);
    srcEl.addEventListener('change', run);
    dstEl.addEventListener('change', run);
    $('#sdSwap', root).addEventListener('click', () => { const a = srcEl.value; srcEl.value = dstEl.value; dstEl.value = a; run(); });
    $('#sdSample', root).addEventListener('click', () => { srcEl.value = 'mysql'; dstEl.value = 'postgres'; inEl.value = SQL_SAMPLE; run(); });
    inEl.addEventListener('input', K.debounce(run, 450));
    $('#sdCopy', root).addEventListener('click', () => { if (!lastOut) return ctx.toast('没有可复制的结果'); ctx.copy(lastOut, '转换结果已复制'); });
    $('#sdDownload', root).addEventListener('click', () => { if (!lastOut) return ctx.toast('没有可下载的结果'); K.downloadBlob('converted-' + dstEl.value + '.sql', new Blob([lastOut], { type: 'text/plain;charset=utf-8' })); });
    if (srcEl.value === dstEl.value) dstEl.value = srcEl.value === 'postgres' ? 'mysql' : 'postgres';
    run();
  };
})();