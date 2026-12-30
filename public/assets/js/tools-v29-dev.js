/* ==========================================================================
   cfi.ccwu.cc — v2.9 Dev Box additions
   jsonschema · metachecker · feedcheck · deviceinfo · jsonld · phpunserialize
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  /* ======================================================================
     1. JSON Schema 校验（draft-07 子集）
     ====================================================================== */
  function resolvePointer(rootSchema, ref) {
    if (typeof ref !== 'string') return null;
    if (ref === '#') return rootSchema;
    if (!ref.startsWith('#/')) return null;
    const parts = ref.slice(2).split('/').map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'));
    let cur = rootSchema;
    for (const p of parts) {
      if (cur && typeof cur === 'object' && p in cur) cur = cur[p];
      else return null;
    }
    return cur;
  }
  function typeOf(v) {
    if (v === null) return 'null';
    if (Array.isArray(v)) return 'array';
    if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
    return typeof v;
  }
  function matchesType(v, t) {
    if (t === 'integer') return typeof v === 'number' && Number.isInteger(v);
    if (t === 'number') return typeof v === 'number' && Number.isFinite(v);
    if (t === 'array') return Array.isArray(v);
    if (t === 'object') return v !== null && typeof v === 'object' && !Array.isArray(v);
    if (t === 'null') return v === null;
    return typeof v === t;
  }
  function deepEqual(a, b) {
    if (a === b) return true;
    if (typeof a !== typeof b || a === null || b === null) return false;
    if (Array.isArray(a) || Array.isArray(b)) {
      if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
      return a.every((x, i) => deepEqual(x, b[i]));
    }
    if (typeof a === 'object') {
      const ka = Object.keys(a), kb = Object.keys(b);
      if (ka.length !== kb.length) return false;
      return ka.every((k) => kb.indexOf(k) >= 0 && deepEqual(a[k], b[k]));
    }
    return false;
  }
  function checkFormat(fmt, v) {
    if (typeof v !== 'string') return true;
    const s = v;
    if (fmt === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
    if (fmt === 'uri' || fmt === 'uri-reference' || fmt === 'url') { try { new URL(s); return fmt !== 'uri' || /^[a-z][a-z0-9+.-]*:/i.test(s); } catch (e) { return false; } }
    if (fmt === 'date') return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z'));
    if (fmt === 'date-time') return /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(s) && !isNaN(Date.parse(s));
    if (fmt === 'time') return /^\d{2}:\d{2}(:\d{2})?/.test(s);
    if (fmt === 'ipv4') return /^(\d{1,3}\.){3}\d{1,3}$/.test(s) && s.split('.').every((x) => +x >= 0 && +x <= 255);
    if (fmt === 'ipv6') return /^[0-9a-f:]+$/i.test(s) && s.indexOf(':') >= 0;
    if (fmt === 'uuid') return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
    if (fmt === 'hostname') return /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i.test(s);
    return true;
  }
  function validateSchema(schema, data) {
    const root = schema;
    const errors = [];
    const MAX = 120;
    function add(path, msg) { if (errors.length < MAX) errors.push({ path, message: msg }); }
    function walk(sch, val, path, depth, refStack) {
      if (errors.length >= MAX || depth > 60) return;
      if (sch === true || sch == null) return;
      if (sch === false) { add(path, '不允许任何值（false schema）'); return; }
      if (typeof sch !== 'object') { add(path, 'Schema 节点不是对象'); return; }
      if (typeof sch.$ref === 'string') {
        if (refStack.indexOf(sch.$ref) >= 0) { add(path, '检测到循环 $ref：' + sch.$ref); return; }
        const target = resolvePointer(root, sch.$ref);
        if (!target) { add(path, '无法解析 $ref：' + sch.$ref); return; }
        walk(target, val, path, depth + 1, refStack.concat([sch.$ref]));
      }
      if (sch.type != null) {
        const types = Array.isArray(sch.type) ? sch.type : [sch.type];
        if (!types.some((t) => matchesType(val, t))) {
          add(path, `类型应为 ${types.join(' / ')}，实际为 ${typeOf(val)}`);
          return;
        }
      }
      if (sch.enum != null && Array.isArray(sch.enum)) {
        if (!sch.enum.some((x) => deepEqual(x, val))) add(path, '值不在 enum 允许列表中：' + JSON.stringify(sch.enum));
      }
      if (Object.prototype.hasOwnProperty.call(sch, 'const')) {
        if (!deepEqual(sch.const, val)) add(path, '值应等于 const：' + JSON.stringify(sch.const));
      }
      if (typeof val === 'string') {
        const len = Array.from(val).length;
        if (sch.minLength != null && len < sch.minLength) add(path, `字符串长度应 ≥ ${sch.minLength}（当前 ${len}）`);
        if (sch.maxLength != null && len > sch.maxLength) add(path, `字符串长度应 ≤ ${sch.maxLength}（当前 ${len}）`);
        if (sch.pattern != null) {
          try { if (!new RegExp(sch.pattern, sch.patternFlags || '').test(val)) add(path, `不匹配正则 /${sch.pattern}/`); }
          catch (e) { add(path, '无效的 pattern 正则：' + sch.pattern); }
        }
        if (sch.format != null && !checkFormat(sch.format, val)) add(path, `不符合 format "${sch.format}"`);
      }
      if (typeof val === 'number') {
        if (sch.minimum != null && val < sch.minimum) add(path, `应 ≥ ${sch.minimum}（当前 ${val}）`);
        if (sch.maximum != null && val > sch.maximum) add(path, `应 ≤ ${sch.maximum}（当前 ${val}）`);
        if (sch.exclusiveMinimum != null && typeof sch.exclusiveMinimum === 'number' && val <= sch.exclusiveMinimum) add(path, `应 > ${sch.exclusiveMinimum}（当前 ${val}）`);
        if (sch.exclusiveMaximum != null && typeof sch.exclusiveMaximum === 'number' && val >= sch.exclusiveMaximum) add(path, `应 < ${sch.exclusiveMaximum}（当前 ${val}）`);
        if (sch.multipleOf != null && sch.multipleOf > 0) {
          const q = val / sch.multipleOf;
          if (Math.abs(q - Math.round(q)) > 1e-9) add(path, `应为 ${sch.multipleOf} 的整数倍`);
        }
      }
      if (Array.isArray(val)) {
        if (sch.minItems != null && val.length < sch.minItems) add(path, `数组元素应 ≥ ${sch.minItems} 个（当前 ${val.length}）`);
        if (sch.maxItems != null && val.length > sch.maxItems) add(path, `数组元素应 ≤ ${sch.maxItems} 个（当前 ${val.length}）`);
        if (sch.uniqueItems === true) {
          const seen = new Set();
          val.forEach((x, i) => { const key = JSON.stringify(x); if (seen.has(key)) add(`${path}[${i}]`, '数组元素重复（uniqueItems）'); seen.add(key); });
        }
        if (sch.items != null) {
          if (Array.isArray(sch.items)) {
            val.forEach((x, i) => { if (i < sch.items.length) walk(sch.items[i], x, `${path}[${i}]`, depth + 1, refStack); else if (sch.additionalItems === false) add(`${path}[${i}]`, '不允许额外元素（additionalItems: false）'); else if (sch.additionalItems && typeof sch.additionalItems === 'object') walk(sch.additionalItems, x, `${path}[${i}]`, depth + 1, refStack); });
          } else {
            val.forEach((x, i) => walk(sch.items, x, `${path}[${i}]`, depth + 1, refStack));
          }
        }
        if (sch.contains != null) {
          const ok = val.some((x, i) => { const before = errors.length; walk(sch.contains, x, `${path}[${i}]`, depth + 1, refStack); const pass = errors.length === before; errors.length = before; return pass; });
          if (!ok) add(path, '数组中没有满足 contains 条件的元素');
        }
      }
      if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
        const keys = Object.keys(val);
        if (sch.minProperties != null && keys.length < sch.minProperties) add(path, `对象属性应 ≥ ${sch.minProperties} 个（当前 ${keys.length}）`);
        if (sch.maxProperties != null && keys.length > sch.maxProperties) add(path, `对象属性应 ≤ ${sch.maxProperties} 个（当前 ${keys.length}）`);
        if (Array.isArray(sch.required)) {
          sch.required.forEach((k) => { if (!Object.prototype.hasOwnProperty.call(val, k)) add(path, `缺少必填字段 "${k}"`); });
        }
        const props = sch.properties && typeof sch.properties === 'object' ? sch.properties : {};
        const patProps = sch.patternProperties && typeof sch.patternProperties === 'object' ? sch.patternProperties : {};
        keys.forEach((k) => {
          let matched = false;
          if (Object.prototype.hasOwnProperty.call(props, k)) { matched = true; walk(props[k], val[k], `${path}.${k}`, depth + 1, refStack); }
          Object.keys(patProps).forEach((pat) => {
            try { if (new RegExp(pat).test(k)) { matched = true; walk(patProps[pat], val[k], `${path}.${k}`, depth + 1, refStack); } } catch (e) { /* ignore bad pattern */ }
          });
          if (!matched) {
            if (sch.additionalProperties === false) add(`${path}.${k}`, `不允许未知字段 "${k}"（additionalProperties: false）`);
            else if (sch.additionalProperties && typeof sch.additionalProperties === 'object') walk(sch.additionalProperties, val[k], `${path}.${k}`, depth + 1, refStack);
          }
        });
        if (sch.propertyNames && typeof sch.propertyNames === 'object') {
          keys.forEach((k) => walk(sch.propertyNames, k, `${path}.${k}(key)`, depth + 1, refStack));
        }
        if (sch.dependentRequired && typeof sch.dependentRequired === 'object') {
          Object.keys(sch.dependentRequired).forEach((k) => {
            if (Object.prototype.hasOwnProperty.call(val, k)) (sch.dependentRequired[k] || []).forEach((req) => { if (!Object.prototype.hasOwnProperty.call(val, req)) add(path, `字段 "${k}" 存在时缺少依赖字段 "${req}"`); });
          });
        }
      }
      if (Array.isArray(sch.allOf)) sch.allOf.forEach((sub, i) => walk(sub, val, path, depth + 1, refStack));
      if (Array.isArray(sch.anyOf)) {
        const ok = sch.anyOf.some((sub) => { const snap = errors.length; walk(sub, val, path, depth + 1, refStack); const pass = errors.length === snap; errors.length = snap; return pass; });
        if (!ok) add(path, '不满足 anyOf 中任意一个分支');
      }
      if (Array.isArray(sch.oneOf)) {
        let count = 0;
        sch.oneOf.forEach((sub) => { const snap = errors.length; walk(sub, val, path, depth + 1, refStack); if (errors.length === snap) count++; errors.length = snap; });
        if (count !== 1) add(path, `应恰好满足 oneOf 中一个分支（当前满足 ${count} 个）`);
      }
      if (sch.not != null) {
        const snap = errors.length; walk(sch.not, val, path, depth + 1, refStack);
        const pass = errors.length === snap; errors.length = snap;
        if (pass) add(path, '不应满足 not 分支');
      }
      if (sch.if != null) {
        const snap = errors.length; walk(sch.if, val, path, depth + 1, refStack);
        const pass = errors.length === snap; errors.length = snap;
        if (pass && sch.then != null) walk(sch.then, val, path, depth + 1, refStack);
        else if (!pass && sch.else != null) walk(sch.else, val, path, depth + 1, refStack);
      }
    }
    walk(schema, data, '$', 0, []);
    return errors;
  }
  BT.jsonschema = function (root, ctx) {
    const SAMPLE_SCHEMA = JSON.stringify({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object', required: ['name', 'tools'], additionalProperties: false,
      properties: {
        name: { type: 'string', minLength: 1, maxLength: 60 },
        tools: { type: 'integer', minimum: 1, maximum: 500 },
        tags: { type: 'array', items: { type: 'string' }, uniqueItems: true, maxItems: 8 },
        contact: { type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' } } },
        site: { type: 'string', format: 'uri' },
      },
    }, null, 2);
    const SAMPLE_OK = JSON.stringify({ name: 'cfi.ccwu.cc', tools: 288, tags: ['极客', '工具'], contact: { email: 'hello@cfi.ccwu.cc' }, site: 'https://cfi.ccwu.cc' }, null, 2);
    const SAMPLE_BAD = JSON.stringify({ name: '', tools: 999, tags: ['极客', '极客'], contact: { email: 'not-an-email' }, extra: true, site: 'cfi.ccwu.cc' }, null, 2);
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">在浏览器本地按 JSON Schema draft-07 校验数据，支持 <code>type / enum / const / properties / required / additionalProperties / items / pattern / format / anyOf / oneOf / allOf / $ref</code> 等常用关键字。</div>
        <div class="io-2col">
          <div class="field"><label class="field-label" for="jsSchema">JSON Schema <span>规则</span></label><textarea class="textarea textarea-mono textarea-lg" id="jsSchema" spellcheck="false">${esc(SAMPLE_SCHEMA)}</textarea></div>
          <div class="field"><label class="field-label" for="jsData">待校验 JSON 数据</label><textarea class="textarea textarea-mono textarea-lg" id="jsData" spellcheck="false">${esc(SAMPLE_OK)}</textarea></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="jsRun">校验数据</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jsCopy">复制报告</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jsSampleOk">合法示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jsSampleBad">错误示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jsClear">清空数据</button>
        </div>
        <div id="jsAlert" class="alert" hidden></div>
        <div class="result-box" id="jsResult" tabindex="0">等待校验…</div>
        <div class="stat-tiles stat-tiles-wide" id="jsStats" hidden></div>
        <div class="alert alert-error" id="jsError" hidden></div>
      </div>`;
    const schemaEl = $('#jsSchema', root), dataEl = $('#jsData', root), result = $('#jsResult', root);
    const alertEl = $('#jsAlert', root), err = $('#jsError', root), stats = $('#jsStats', root);
    let report = '';
    function run() {
      err.hidden = true; alertEl.hidden = true;
      const rawS = schemaEl.value.trim(), rawD = dataEl.value.trim();
      if (!rawS || !rawD) { result.className = 'result-box'; result.textContent = '请同时填写 Schema 与待校验数据。'; report = ''; stats.hidden = true; return; }
      let schema, data;
      try { schema = JSON.parse(rawS); } catch (e) { err.textContent = 'Schema JSON 解析失败：' + e.message; err.hidden = false; result.textContent = 'Schema 无法解析'; result.className = 'result-box'; stats.hidden = true; return; }
      try { data = JSON.parse(rawD); } catch (e) { err.textContent = '数据 JSON 解析失败：' + e.message; err.hidden = false; result.textContent = '数据无法解析'; result.className = 'result-box'; stats.hidden = true; return; }
      const errors = validateSchema(schema, data);
      if (!errors.length) {
        result.className = 'result-box alert-ok';
        result.innerHTML = '<strong>✓ 校验通过</strong><span>数据完全符合所给 JSON Schema。</span>';
        alertEl.className = 'alert alert-ok'; alertEl.textContent = '校验通过：0 个问题。'; alertEl.hidden = false;
        report = 'JSON Schema 校验通过 ✓\n0 errors';
        stats.innerHTML = K.statTiles([['状态', '通过'], ['错误数', 0], ['Schema 字符', rawS.length], ['数据字符', rawD.length]], 0);
        stats.hidden = false;
        return;
      }
      result.className = 'result-box alert-error';
      result.innerHTML = `<strong>✗ 校验未通过：发现 ${errors.length} 个问题</strong><ul class="v29-error-list">${errors.map((er) => `<li><code>${esc(er.path)}</code> — ${esc(er.message)}</li>`).join('')}</ul>` + (errors.length >= 120 ? '<span>问题过多，仅显示前 120 条。</span>' : '');
      alertEl.className = 'alert alert-error'; alertEl.textContent = `校验未通过：${errors.length} 个问题`; alertEl.hidden = false;
      report = 'JSON Schema 校验未通过 ✗\n' + errors.map((er, i) => `${i + 1}. ${er.path} — ${er.message}`).join('\n');
      stats.innerHTML = K.statTiles([['状态', '未通过'], ['问题数', errors.length], ['Schema 字符', rawS.length], ['数据字符', rawD.length]], 0);
      stats.hidden = false;
    }
    const sched = K.debounce(run, 180);
    schemaEl.addEventListener('input', sched);
    dataEl.addEventListener('input', sched);
    $('#jsRun', root).addEventListener('click', run);
    $('#jsCopy', root).addEventListener('click', () => { run(); if (report) ctx.copy(report, '校验报告已复制'); else ctx.toast('还没有可复制的报告'); });
    $('#jsSampleOk', root).addEventListener('click', () => { dataEl.value = SAMPLE_OK; run(); });
    $('#jsSampleBad', root).addEventListener('click', () => { dataEl.value = SAMPLE_BAD; run(); });
    $('#jsClear', root).addEventListener('click', () => { dataEl.value = ''; run(); dataEl.focus(); });
    run();
  };

  /* ======================================================================
     2. Meta 标签体检
     ====================================================================== */
  function auditMeta(html) {
    const doc = new DOMParser().parseFromString(String(html), 'text/html');
    const pick = (sel) => { const el = doc.querySelector(sel); return el ? (el.getAttribute('content') || '').trim() : ''; };
    const title = doc.title ? doc.title.trim() : '';
    const desc = pick('meta[name="description"]');
    const canonicalEl = doc.querySelector('link[rel="canonical"]');
    const canonical = canonicalEl ? (canonicalEl.getAttribute('href') || '').trim() : '';
    const ogTitle = pick('meta[property="og:title"]'), ogDesc = pick('meta[property="og:description"]'), ogImg = pick('meta[property="og:image"]'), ogUrl = pick('meta[property="og:url"]'), ogType = pick('meta[property="og:type"]');
    const twCard = pick('meta[name="twitter:card"]'), twTitle = pick('meta[name="twitter:title"]'), twImg = pick('meta[name="twitter:image"]');
    const viewport = doc.querySelector('meta[name="viewport"]') ? true : false;
    const robots = pick('meta[name="robots"]');
    const charset = doc.querySelector('meta[charset]') || doc.querySelector('meta[http-equiv="Content-Type"]');
    const lang = (doc.documentElement.getAttribute('lang') || '').trim();
    const favicon = doc.querySelector('link[rel~="icon"]');
    const h1s = $$('h1', doc).map((h) => (h.textContent || '').trim()).filter(Boolean);
    const h2s = $$('h2', doc).map((h) => (h.textContent || '').trim()).filter(Boolean);
    const imgs = $$('img', doc);
    const noAlt = imgs.filter((im) => !(im.getAttribute('alt') || '').trim());
    const links = $$('a[href]', doc);
    const external = links.filter((a) => /^https?:\/\//i.test(a.getAttribute('href') || ''));
    const jsonLdEls = $$('script[type="application/ld+json"]', doc);
    const jsonLd = [];
    jsonLdEls.forEach((sc) => {
      try { const j = JSON.parse(sc.textContent || ''); const arr = Array.isArray(j) ? j : [j]; arr.forEach((x) => { if (x && x['@type']) jsonLd.push(Array.isArray(x['@type']) ? x['@type'].join('/') : x['@type']); else jsonLd.push('无效类型'); }); }
      catch (e) { jsonLd.push('解析失败'); }
    });
    const text = (doc.body && doc.body.textContent ? doc.body.textContent : '').replace(/\s+/g, ' ').trim();
    const zhChars = (text.match(/[\u4e00-\u9fff]/g) || []).length;
    const enWords = (text.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9]+/g) || []).length;
    const checks = [];
    function chk(state, label, detail) { checks.push({ state, label, detail }); }
    if (!title) chk('fail', 'Title 标题', '缺少 <title>');
    else if (title.length < 15) chk('warn', 'Title 标题', `偏短（${title.length} 字符）：${title}`);
    else if (title.length > 65) chk('warn', 'Title 标题', `偏长（${title.length} 字符），移动端可能截断`);
    else chk('pass', 'Title 标题', `${title.length} 字符：${title}`);
    if (!desc) chk('fail', 'Meta Description', '缺少 description');
    else if (desc.length < 50) chk('warn', 'Meta Description', `偏短（${desc.length} 字符）`);
    else if (desc.length > 170) chk('warn', 'Meta Description', `偏长（${desc.length} 字符），建议 ≤ 160`);
    else chk('pass', 'Meta Description', `${desc.length} 字符`);
    if (!canonical) chk('warn', 'Canonical', '未声明 canonical，可能产生重复收录');
    else if (!/^https?:\/\//i.test(canonical)) chk('warn', 'Canonical', '建议使用绝对 URL：' + canonical);
    else chk('pass', 'Canonical', canonical);
    chk(viewport ? 'pass' : 'fail', 'Viewport', viewport ? '已声明移动端 viewport' : '缺少 viewport，移动端适配会有问题');
    chk(charset ? 'pass' : 'warn', '字符集', charset ? '已声明字符集' : '未发现 meta charset');
    chk(lang ? 'pass' : 'warn', '页面语言 lang', lang || '建议在 <html> 上声明 lang');
    chk(robots ? 'pass' : 'warn', 'Robots', robots || '未设置 robots，将使用默认 index,follow');
    if (!h1s.length) chk('fail', 'H1 主标题', '缺少 <h1>');
    else if (h1s.length > 1) chk('warn', 'H1 主标题', `发现 ${h1s.length} 个 H1，建议只保留 1 个`);
    else chk('pass', 'H1 主标题', h1s[0].slice(0, 50));
    chk(h2s.length ? 'pass' : 'warn', 'H2 小标题', `共 ${h2s.length} 个 H2`);
    if (!imgs.length) chk('pass', '图片 Alt', '页面没有 <img>');
    else if (noAlt.length) chk('warn', '图片 Alt', `${noAlt.length}/${imgs.length} 张图片缺少 alt`);
    else chk('pass', '图片 Alt', `${imgs.length} 张图片全部有 alt`);
    if (!ogTitle && !ogDesc && !ogImg) chk('warn', 'Open Graph', '未发现 og:title / og:description / og:image');
    else {
      const missing = [!ogTitle && 'og:title', !ogDesc && 'og:description', !ogImg && 'og:image', !ogUrl && 'og:url'].filter(Boolean);
      chk(missing.length ? 'warn' : 'pass', 'Open Graph', missing.length ? '缺少 ' + missing.join('、') : `og:type=${ogType || 'website'}，og:image 已设置`);
    }
    if (!twCard) chk('warn', 'Twitter Card', '未发现 twitter:card');
    else chk('pass', 'Twitter Card', twCard + (twTitle ? ' + twitter:title' : ''));
    if (!jsonLd.length) chk('warn', 'JSON-LD 结构化数据', '未发现 JSON-LD');
    else if (jsonLd.some((x) => x === '解析失败')) chk('fail', 'JSON-LD 结构化数据', '存在无法解析的 JSON-LD 块');
    else chk('pass', 'JSON-LD 结构化数据', jsonLd.join('、'));
    chk(favicon ? 'pass' : 'warn', 'Favicon', favicon ? (favicon.getAttribute('href') || '已声明') : '未声明 favicon');
    chk(external.length ? 'pass' : 'warn', '外部链接', `${links.length} 个链接，其中 ${external.length} 个外链`);
    const fails = checks.filter((c) => c.state === 'fail').length, warns = checks.filter((c) => c.state === 'warn').length, passes = checks.filter((c) => c.state === 'pass').length;
    const score = Math.max(0, Math.round(((passes + warns * 0.5) / checks.length) * 100));
    return { title, desc, canonical, checks, score, fails, warns, passes, stats: { imgs: imgs.length, noAlt: noAlt.length, h2: h2s.length, jsonLd: jsonLd.length, words: zhChars + enWords } };
  }
  BT.metachecker = function (root, ctx) {
    const SAMPLE = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>页面标题示例 — cfi.ccwu.cc</title>
  <meta name="description" content="这是一段长度合适的 Meta Description 示例，说明页面核心内容，控制在 70–160 个字符之间，方便搜索引擎展示摘要。">
  <link rel="canonical" href="https://cfi.ccwu.cc/example">
  <link rel="icon" href="/favicon.ico">
  <meta property="og:type" content="website">
  <meta property="og:title" content="页面标题示例 — cfi.ccwu.cc">
  <meta property="og:description" content="Open Graph 描述示例。">
  <meta property="og:url" content="https://cfi.ccwu.cc/example">
  <meta property="og:image" content="https://cfi.ccwu.cc/og.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="页面标题示例 — cfi.ccwu.cc">
  <meta name="twitter:image" content="https://cfi.ccwu.cc/og.png">
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"cfi.ccwu.cc","url":"https://cfi.ccwu.cc"}</script>
</head>
<body>
  <h1>页面主标题</h1>
  <h2>小节一</h2>
  <p>正文内容示例。</p>
  <img src="/cover.png" alt="封面示例图">
  <a href="https://cfi.ccwu.cc/">首页</a>
</body>
</html>`;
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">粘贴整页 HTML，本地检查 Title、Description、Canonical、Open Graph、Twitter Card、标题层级、图片 alt 与 JSON-LD，并给出体检评分与修改建议。</div>
        <div class="field"><label class="field-label" for="mcIn">HTML 源码 <span id="mcMeta"></span></label><textarea class="textarea textarea-mono textarea-lg" id="mcIn" spellcheck="false" placeholder="粘贴完整 HTML 或 <head> 片段…">${esc(SAMPLE)}</textarea></div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="mcRun">重新体检</button>
          <button class="btn btn-ghost btn-sm" type="button" id="mcCopy">复制体检报告</button>
          <button class="btn btn-ghost btn-sm" type="button" id="mcSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="mcClear">清空</button>
        </div>
        <div class="alert alert-error" id="mcError" hidden></div>
        <div class="stat-tiles stat-tiles-wide" id="mcStats" hidden></div>
        <div class="result-box" id="mcList" tabindex="0"></div>
      </div>`;
    const input = $('#mcIn', root), list = $('#mcList', root), stats = $('#mcStats', root), meta = $('#mcMeta', root), err = $('#mcError', root);
    let report = '';
    function run() {
      err.hidden = true;
      if (!input.value.trim()) { list.innerHTML = '<span class="panel-note">粘贴 HTML 后自动开始体检。</span>'; stats.hidden = true; meta.textContent = ''; report = ''; return; }
      try {
        const r = auditMeta(input.value);
        meta.textContent = `${r.checks.length} 项检查`;
        stats.innerHTML = K.statTiles([
          ['体检得分', r.score + ' / 100', `${r.fails} 错误 · ${r.warns} 提醒 · ${r.passes} 通过`],
          ['Title 长度', r.title.length + ' 字符', r.title.slice(0, 26)],
          ['Description', (r.desc.length || '缺失') + (r.desc ? ' 字符' : '')],
          ['图片 Alt', r.stats.imgs ? `${r.stats.imgs - r.stats.noAlt}/${r.stats.imgs} 有 alt` : '无图片'],
        ], 0);
        stats.hidden = false;
        const icon = { pass: '✓', warn: '!', fail: '✗' };
        list.className = 'result-box';
        list.innerHTML = `<ul class="v29-check-list">${r.checks.map((c) => `<li class="is-${c.state}"><span class="v29-state" aria-hidden="true">${icon[c.state]}</span><div><strong>${esc(c.label)}</strong><span>${esc(c.detail)}</span></div></li>`).join('')}</ul>`;
        report = `Meta 体检得分：${r.score}/100（${r.fails} 错误 / ${r.warns} 提醒 / ${r.passes} 通过）\n` + r.checks.map((c) => `[${c.state.toUpperCase()}] ${c.label}：${c.detail}`).join('\n');
      } catch (e) {
        list.textContent = ''; stats.hidden = true;
        err.textContent = '体检失败：' + (e && e.message ? e.message : String(e)); err.hidden = false;
      }
    }
    const sched = K.debounce(run, 220);
    input.addEventListener('input', sched);
    $('#mcRun', root).addEventListener('click', run);
    $('#mcCopy', root).addEventListener('click', () => { if (report) ctx.copy(report, '体检报告已复制'); else ctx.toast('还没有可复制的报告'); });
    $('#mcSample', root).addEventListener('click', () => { input.value = SAMPLE; run(); });
    $('#mcClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    run();
  };

  /* ======================================================================
     3. RSS / Atom 校验与预览
     ====================================================================== */
  function parseFeed(xmlText) {
    const doc = new DOMParser().parseFromString(String(xmlText), 'application/xml');
    const perr = doc.querySelector('parsererror');
    if (perr) throw new Error('XML 解析失败：' + (perr.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 150));
    const root = doc.documentElement;
    if (!root) throw new Error('没有找到 XML 根节点。');
    const tag = root.localName ? root.localName.toLowerCase() : root.tagName.toLowerCase();
    const pickText = (el, names) => {
      if (!el) return '';
      for (const n of names) {
        const found = Array.from(el.children).find((c) => c.localName && c.localName.toLowerCase() === n);
        if (found) return (found.textContent || '').trim();
      }
      return '';
    };
    const pickBy = (el, local, attrName) => {
      if (!el) return '';
      const found = Array.from(el.children).find((c) => c.localName && c.localName.toLowerCase() === local && (!attrName || c.getAttribute(attrName) != null));
      return found ? (found.getAttribute(attrName) || found.textContent || '').trim() : '';
    };
    let info, items = [];
    if (tag === 'rss' || tag === 'rdf') {
      const channel = tag === 'rss' ? Array.from(root.children).find((c) => c.localName.toLowerCase() === 'channel') : root;
      if (!channel) throw new Error('RSS 缺少 <channel> 元素。');
      info = {
        format: tag === 'rss' ? 'RSS 2.0' : 'RSS 1.0 (RDF)',
        title: pickText(channel, ['title']), link: pickText(channel, ['link']),
        description: pickText(channel, ['description', 'subtitle']), language: pickText(channel, ['language']),
        updated: pickText(channel, ['lastbuilddate', 'pubdate', 'updated']),
      };
      const nodes = tag === 'rss' ? Array.from(channel.children).filter((c) => c.localName.toLowerCase() === 'item') : Array.from(root.children).filter((c) => c.localName.toLowerCase() === 'item');
      items = nodes.map((it) => ({
        title: pickText(it, ['title']),
        link: pickText(it, ['link']) || pickBy(it, 'link', 'href'),
        guid: pickText(it, ['guid', 'id']),
        date: pickText(it, ['pubdate', 'date', 'published', 'updated']),
        desc: pickText(it, ['description', 'summary', 'encoded']).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      }));
    } else if (tag === 'feed') {
      info = {
        format: 'Atom 1.0',
        title: pickText(root, ['title']), link: pickBy(root, 'link', 'href') || pickText(root, ['link']),
        description: pickText(root, ['subtitle']), language: root.getAttribute('xml:lang') || pickText(root, ['language']),
        updated: pickText(root, ['updated']),
      };
      items = Array.from(root.children).filter((c) => c.localName && c.localName.toLowerCase() === 'entry').map((it) => ({
        title: pickText(it, ['title']),
        link: pickBy(it, 'link', 'href') || pickText(it, ['link']),
        guid: pickText(it, ['id']),
        date: pickText(it, ['published', 'updated']),
        desc: pickText(it, ['summary', 'content']).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      }));
    } else {
      throw new Error(`无法识别的根节点 <${root.tagName}>，请提供 RSS 2.0、RSS 1.0 或 Atom 订阅源。`);
    }
    const issues = [];
    const add = (state, text) => issues.push({ state, text });
    if (!info.title) add('fail', '缺少订阅源标题 <title>');
    if (!info.link) add('warn', '缺少订阅源链接 <link>');
    if (!items.length) add('fail', '没有任何条目（item / entry）');
    if (items.length) add('pass', `共 ${items.length} 条内容`);
    const noTitle = items.filter((x) => !x.title).length, noLink = items.filter((x) => !x.link).length, noDate = items.filter((x) => !x.date).length;
    if (noTitle) add('warn', `${noTitle} 条内容缺少标题`);
    if (noLink) add('warn', `${noLink} 条内容缺少链接`);
    if (noDate) add('warn', `${noDate} 条内容缺少发布时间`);
    const ids = items.map((x) => x.guid || x.link || x.title).filter(Boolean);
    const dupIds = ids.length - new Set(ids).size;
    if (dupIds > 0) add('warn', `发现 ${dupIds} 个重复的 GUID / 链接`);
    const dates = items.map((x) => Date.parse(x.date)).filter((n) => !isNaN(n));
    const newest = dates.length ? new Date(Math.max(...dates)) : null;
    const oldest = dates.length ? new Date(Math.min(...dates)) : null;
    if (items.length && dates.length && dates.length < items.length) add('warn', `${items.length - dates.length} 条内容的日期无法解析`);
    return { info, items, issues, newest, oldest };
  }
  BT.feedcheck = function (root, ctx) {
    const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>cfi.ccwu.cc 更新日志</title>
    <link>https://cfi.ccwu.cc/</link>
    <description>CFI 百宝箱的新工具与版本更新</description>
    <language>zh-CN</language>
    <lastBuildDate>Thu, 24 Dec 2026 10:00:00 +0800</lastBuildDate>
    <item>
      <title>v2.9.0 — 288 件工具上线</title>
      <link>https://cfi.ccwu.cc/</link>
      <guid isPermaLink="false">cfi-ccwu-cc-2-9-0</guid>
      <pubDate>Thu, 24 Dec 2026 10:00:00 +0800</pubDate>
      <description>新增农历、JSON Schema、Meta 体检、Gzip 压缩等 24 件工具。</description>
    </item>
    <item>
      <title>v2.8.0 — Media Box 与新转换工具</title>
      <link>https://cfi.ccwu.cc/</link>
      <guid isPermaLink="false">cfi-ccwu-cc-2-8-0</guid>
      <pubDate>Wed, 23 Dec 2026 18:30:00 +0800</pubDate>
      <description>新增 Media Box，接入视频、音频与 PDF 本地处理工具。</description>
    </item>
  </channel>
</rss>`;
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">粘贴 RSS 2.0 / Atom 1.0 XML，本地解析订阅源结构与条目，检查缺失字段、重复 GUID、日期可解析性，并生成预览列表。</div>
        <div class="field"><label class="field-label" for="fcIn">Feed XML <span id="fcMeta"></span></label><textarea class="textarea textarea-mono textarea-lg" id="fcIn" spellcheck="false" placeholder="粘贴 RSS 或 Atom XML…">${esc(SAMPLE)}</textarea></div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="fcRun">重新校验</button>
          <button class="btn btn-ghost btn-sm" type="button" id="fcCopy">复制报告</button>
          <button class="btn btn-ghost btn-sm" type="button" id="fcSampleRss">RSS 示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="fcSampleAtom">Atom 示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="fcClear">清空</button>
        </div>
        <div class="alert alert-error" id="fcError" hidden></div>
        <div class="stat-tiles stat-tiles-wide" id="fcStats" hidden></div>
        <div class="result-box" id="fcIssues" tabindex="0"></div>
        <div id="fcPreview"></div>
      </div>`;
    const SAMPLE_ATOM = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>cfi.ccwu.cc Atom Feed</title>
  <link href="https://cfi.ccwu.cc/" rel="alternate"/>
  <subtitle>CFI 百宝箱 · 打开就能用的极客工具盒</subtitle>
  <updated>2026-12-24T10:00:00+08:00</updated>
  <entry>
    <title>v2.9.0 发布</title>
    <link href="https://cfi.ccwu.cc/"/>
    <id>urn:cfi-ccwu-cc:2.9.0</id>
    <published>2026-12-24T10:00:00+08:00</published>
    <updated>2026-12-24T10:00:00+08:00</updated>
    <summary>288 件工具，14 只小盒子。</summary>
  </entry>
</feed>`;
    const input = $('#fcIn', root), err = $('#fcError', root), stats = $('#fcStats', root), issuesEl = $('#fcIssues', root), preview = $('#fcPreview', root), meta = $('#fcMeta', root);
    let report = '';
    const fmtDate = (d) => d ? d.toLocaleString('zh-CN', { hour12: false }) : '—';
    function run() {
      err.hidden = true;
      if (!input.value.trim()) { issuesEl.innerHTML = '<span class="panel-note">粘贴 RSS / Atom XML 后自动校验。</span>'; preview.innerHTML = ''; stats.hidden = true; meta.textContent = ''; report = ''; return; }
      try {
        const r = parseFeed(input.value);
        meta.textContent = `${r.info.format} · ${r.items.length} 条`;
        stats.innerHTML = K.statTiles([
          ['订阅格式', r.info.format],
          ['条目数', r.items.length],
          ['最新条目', fmtDate(r.newest)],
          ['最早条目', fmtDate(r.oldest)],
        ], 0);
        stats.hidden = false;
        const icon = { pass: '✓', warn: '!', fail: '✗' };
        issuesEl.className = 'result-box';
        issuesEl.innerHTML = `<ul class="v29-check-list">${r.issues.map((c) => `<li class="is-${c.state}"><span class="v29-state" aria-hidden="true">${icon[c.state]}</span><div><span>${esc(c.text)}</span></div></li>`).join('')}</ul>`;
        const rows = r.items.map((it, i) => `<tr><td>${i + 1}</td><td>${it.link ? `<a href="${esc(/^https?:/i.test(it.link) ? it.link : '#')}" target="_blank" rel="noopener">${esc(it.title || '（无标题）')}</a>` : esc(it.title || '（无标题）')}</td><td>${esc(it.date || '—')}</td><td>${esc((it.guid || '').slice(0, 48))}</td></tr>`).join('');
        preview.innerHTML = `<h3 class="section-subtitle">内容预览 · ${esc(r.info.title || '未命名订阅源')}</h3>` + (r.items.length ? K.table(['#', '标题', '发布日期', 'GUID / ID'], rows) : '<div class="alert alert-warn">没有可预览的条目。</div>');
        report = `Feed 校验：${r.info.format} | ${r.info.title || '未命名'} | ${r.items.length} 条\n` + r.issues.map((c) => `[${c.state.toUpperCase()}] ${c.text}`).join('\n');
      } catch (e) {
        stats.hidden = true; preview.innerHTML = '';
        issuesEl.innerHTML = '<span class="panel-note">修正 XML 后会显示校验结果。</span>';
        err.textContent = 'Feed 校验失败：' + (e && e.message ? e.message : String(e)); err.hidden = false;
      }
    }
    const sched = K.debounce(run, 220);
    input.addEventListener('input', sched);
    $('#fcRun', root).addEventListener('click', run);
    $('#fcCopy', root).addEventListener('click', () => { if (report) ctx.copy(report, 'Feed 报告已复制'); else ctx.toast('还没有可复制的报告'); });
    $('#fcSampleRss', root).addEventListener('click', () => { input.value = SAMPLE; run(); });
    $('#fcSampleAtom', root).addEventListener('click', () => { input.value = SAMPLE_ATOM; run(); });
    $('#fcClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    run();
  };

  /* ======================================================================
     4. 设备与浏览器信息
     ====================================================================== */
  async function collectDeviceInfo() {
    const nav = navigator;
    const out = {};
    out['用户代理 UA'] = nav.userAgent || '—';
    out['平台'] = nav.platform || '—';
    out['语言'] = (nav.languages && nav.languages.join(', ')) || nav.language || '—';
    out['时区'] = Intl.DateTimeFormat().resolvedOptions().timeZone || '—';
    const off = -new Date().getTimezoneOffset();
    out['UTC 偏移'] = 'UTC' + (off >= 0 ? '+' : '-') + String(Math.floor(Math.abs(off) / 60)).padStart(2, '0') + ':' + String(Math.abs(off) % 60).padStart(2, '0');
    out['当前时间'] = new Date().toLocaleString('zh-CN', { hour12: false });
    out['屏幕分辨率'] = `${screen.width} × ${screen.height}`;
    out['视口尺寸'] = `${window.innerWidth} × ${window.innerHeight}`;
    out['设备像素比 DPR'] = String(window.devicePixelRatio || 1);
    out['色深'] = (screen.colorDepth || 0) + ' bit';
    out['屏幕方向'] = (screen.orientation && screen.orientation.type) || (window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait');
    out['CPU 逻辑核心'] = nav.hardwareConcurrency != null ? nav.hardwareConcurrency + ' 核' : '浏览器未公开';
    out['设备内存'] = nav.deviceMemory != null ? nav.deviceMemory + ' GB（近似值）' : '浏览器未公开';
    out['最大触控点'] = nav.maxTouchPoints != null ? nav.maxTouchPoints + ' 点' : '—';
    out['在线状态'] = nav.onLine ? '在线' : '离线';
    const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
    out['网络估算'] = conn ? [conn.effectiveType, conn.downlink != null ? conn.downlink + ' Mbps' : '', conn.rtt != null ? conn.rtt + ' ms RTT' : '', conn.saveData ? '省流量模式' : ''].filter(Boolean).join(' · ') : '浏览器未公开';
    out['Cookie 可用'] = nav.cookieEnabled ? '是' : '否';
    out['Do Not Track'] = nav.doNotTrack || '未设置';
    out['色彩偏好'] = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? '深色' : '浅色';
    out['减少动态效果'] = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? '开启' : '关闭';
    let ls = false; try { localStorage.setItem('__boxwz_test', '1'); localStorage.removeItem('__boxwz_test'); ls = true; } catch (e) { ls = false; }
    out['localStorage'] = ls ? '可用' : '不可用（隐私模式或被禁用）';
    try {
      if (nav.storage && nav.storage.estimate) {
        const est = await nav.storage.estimate();
        out['存储配额'] = est.quota != null ? `${K.fmtBytes(est.quota)}（已用 ${K.fmtBytes(est.usage || 0)}）` : '—';
      } else out['存储配额'] = '浏览器未公开';
    } catch (e) { out['存储配额'] = '读取失败'; }
    let gl = '不可用';
    try {
      const c = document.createElement('canvas');
      const g = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (g) {
        const ext = g.getExtension('WEBGL_debug_renderer_info');
        gl = ext ? `${g.getParameter(ext.UNMASKED_RENDERER_WEBGL)} · ${g.getParameter(ext.UNMASKED_VENDOR_WEBGL)}` : (g.getParameter(g.RENDERER) || '可用');
      }
    } catch (e) { gl = '检测失败'; }
    out['WebGL 渲染器'] = gl;
    out['Canvas 指纹友好度'] = (() => { try { const c = document.createElement('canvas'); return c.getContext('2d') ? '可用（2D）' : '不可用'; } catch (e) { return '不可用'; } })();
    try {
      if (nav.getBattery) {
        const b = await Promise.race([nav.getBattery(), new Promise((res) => setTimeout(() => res(null), 900))]);
        out['电池'] = b ? `${Math.round(b.level * 100)}% · ${b.charging ? '充电中' : '使用电池'}` : '未获取到';
      } else out['电池'] = '浏览器未提供 Battery API';
    } catch (e) { out['电池'] = '读取失败'; }
    out['WebGPU'] = nav.gpu ? 'API 可用' : '不可用';
    return out;
  }
  BT.deviceinfo = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">汇总当前设备、屏幕、时区、CPU / 内存、网络、存储、电池与 WebGL 渲染器信息。全部在浏览器内本地读取，不会上传；部分字段浏览器出于隐私保护不会公开。</div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="diRefresh">重新检测</button>
          <button class="btn btn-ghost btn-sm" type="button" id="diCopy">复制全部信息</button>
          <button class="btn btn-ghost btn-sm" type="button" id="diDownload">下载 JSON</button>
        </div>
        <div class="stat-tiles stat-tiles-wide" id="diStats"></div>
        <div id="diGrid"></div>
        <div class="field"><label class="field-label" for="diOut">原始 JSON</label><textarea class="textarea textarea-mono" id="diOut" rows="10" readonly spellcheck="false"></textarea></div>
        <div class="alert alert-error" id="diError" hidden></div>
      </div>`;
    const grid = $('#diGrid', root), out = $('#diOut', root), stats = $('#diStats', root), err = $('#diError', root);
    let latest = null;
    async function refresh() {
      err.hidden = true;
      try {
        const info = await collectDeviceInfo();
        latest = info;
        const entries = Object.entries(info);
        grid.innerHTML = `<div class="kv-grid kv-grid-2">${entries.map(([k, v]) => `<div class="kv-card"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('')}</div>`;
        out.value = JSON.stringify(info, null, 2);
        stats.innerHTML = K.statTiles([
          ['屏幕', `${screen.width}×${screen.height}`],
          ['DPR', String(window.devicePixelRatio || 1)],
          ['时区', info['时区']],
          ['CPU 核心', info['CPU 逻辑核心']],
        ], 0);
      } catch (e) {
        err.textContent = '读取设备信息失败：' + (e && e.message ? e.message : String(e)); err.hidden = false;
      }
    }
    $('#diRefresh', root).addEventListener('click', () => { refresh(); ctx.toast('已重新检测设备信息'); });
    $('#diCopy', root).addEventListener('click', () => { if (!latest) return ctx.toast('信息尚未加载完成'); ctx.copy(out.value, '设备信息已复制'); });
    $('#diDownload', root).addEventListener('click', () => { if (!latest) return ctx.toast('信息尚未加载完成'); ctx.download('device-info.json', out.value, 'application/json;charset=utf-8'); });
    refresh();
  };

  /* ======================================================================
     5. JSON-LD 结构化数据生成器
     ====================================================================== */
  const JLDS_TYPES = {
    website: {
      label: 'WebSite · 网站', marker: 'WebSite',
      fields: [
        ['name', '网站名称', 'text', true, 'cfi.ccwu.cc'],
        ['url', '网站地址', 'url', true, 'https://cfi.ccwu.cc/'],
        ['description', '网站简介', 'textarea', false, 'CFI 百宝箱 · 打开就能用的极客工具盒'],
        ['language', '语言代码', 'text', false, 'zh-CN'],
        ['searchUrl', '站内搜索地址（含 {search_term_string}）', 'text', false, 'https://cfi.ccwu.cc/tools?q={search_term_string}'],
      ],
      build: (v) => ({ '@type': 'WebSite', name: v.name, url: v.url, description: v.description || undefined, inLanguage: v.language || undefined, potentialAction: v.searchUrl ? { '@type': 'SearchAction', target: v.searchUrl, 'query-input': 'required name=search_term_string' } : undefined }),
    },
    organization: {
      label: 'Organization · 组织 / 品牌', marker: 'Organization',
      fields: [
        ['name', '组织名称', 'text', true, 'cfi.ccwu.cc'],
        ['url', '官网地址', 'url', true, 'https://cfi.ccwu.cc/'],
        ['logo', 'Logo 图片地址', 'url', true, 'https://cfi.ccwu.cc/assets/img/og.png'],
        ['description', '简介', 'textarea', false, '个人效率与网络工具集，轻量、免登录、即开即用。'],
        ['email', '联系邮箱', 'text', false, 'hello@cfi.ccwu.cc'],
        ['sameAs', '社交主页（每行一个 URL）', 'textarea', false, ''],
      ],
      build: (v) => ({ '@type': 'Organization', name: v.name, url: v.url, logo: v.logo, description: v.description || undefined, email: v.email || undefined, sameAs: splitLines(v.sameAs) }),
    },
    article: {
      label: 'Article · 文章', marker: 'Article',
      fields: [
        ['headline', '文章标题', 'text', true, '打开百宝箱，顺手解决小麻烦'],
        ['description', '摘要', 'textarea', true, '介绍 cfi.ccwu.cc 的工具集与使用方式。'],
        ['author', '作者', 'text', true, 'WZ'],
        ['datePublished', '发布日期（ISO）', 'text', true, '2026-12-24T10:00:00+08:00'],
        ['dateModified', '修改日期（ISO）', 'text', false, '2026-12-24T10:00:00+08:00'],
        ['image', '封面图 URL', 'url', false, 'https://cfi.ccwu.cc/og.png'],
        ['publisher', '发布者', 'text', false, 'cfi.ccwu.cc'],
        ['publisherLogo', '发布者 Logo URL', 'url', false, 'https://cfi.ccwu.cc/assets/img/og.png'],
        ['mainEntityOfPage', '文章地址', 'url', true, 'https://cfi.ccwu.cc/about'],
      ],
      build: (v) => ({ '@type': 'Article', headline: v.headline, description: v.description, image: v.image ? [v.image] : undefined, datePublished: v.datePublished, dateModified: v.dateModified || v.datePublished, author: { '@type': 'Person', name: v.author }, publisher: { '@type': 'Organization', name: v.publisher || v.author, logo: v.publisherLogo ? { '@type': 'ImageObject', url: v.publisherLogo } : undefined }, mainEntityOfPage: { '@type': 'WebPage', '@id': v.mainEntityOfPage } }),
    },
    product: {
      label: 'Product · 商品', marker: 'Product',
      fields: [
        ['name', '商品名称', 'text', true, 'cfi.ccwu.cc 极客工具盒'],
        ['description', '商品描述', 'textarea', true, '288 件轻量效率与网络工具。'],
        ['image', '商品图片 URL', 'url', false, 'https://cfi.ccwu.cc/og.png'],
        ['sku', 'SKU', 'text', false, 'cfi-ccwu-cc'],
        ['brand', '品牌', 'text', false, 'cfi.ccwu.cc'],
        ['price', '价格（数字）', 'text', false, '0'],
        ['currency', '币种', 'text', false, 'CNY'],
        ['availability', '库存状态', 'text', false, 'https://schema.org/InStock'],
        ['url', '商品页面', 'url', false, 'https://cfi.ccwu.cc/'],
      ],
      build: (v) => ({ '@type': 'Product', name: v.name, description: v.description, image: v.image || undefined, sku: v.sku || undefined, brand: v.brand ? { '@type': 'Brand', name: v.brand } : undefined, offers: v.price ? { '@type': 'Offer', price: v.price, priceCurrency: v.currency || 'CNY', availability: v.availability || 'https://schema.org/InStock', url: v.url || undefined } : undefined }),
    },
    faq: {
      label: 'FAQPage · 常见问题', marker: 'FAQPage',
      repeat: 'faq',
      fields: [['intro', '可选：页面标题说明', 'text', false, '']],
      build: (v, rows) => ({ '@type': 'FAQPage', mainEntity: rows.filter((r) => r.q && r.a).map((r) => ({ '@type': 'Question', name: r.q, acceptedAnswer: { '@type': 'Answer', text: r.a } })) }),
    },
    breadcrumb: {
      label: 'BreadcrumbList · 面包屑', marker: 'BreadcrumbList',
      repeat: 'crumb',
      fields: [],
      build: (v, rows) => ({ '@type': 'BreadcrumbList', itemListElement: rows.filter((r) => r.name && r.url).map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.name, item: r.url })) }),
    },
    person: {
      label: 'Person · 人物', marker: 'Person',
      fields: [
        ['name', '姓名', 'text', true, 'WZ'],
        ['jobTitle', '职位 / 身份', 'text', false, '独立开发者'],
        ['url', '个人主页', 'url', true, 'https://cfi.ccwu.cc/'],
        ['image', '头像 URL', 'url', false, ''],
        ['description', '个人简介', 'textarea', false, 'cfi.ccwu.cc 的作者。'],
        ['sameAs', '社交主页（每行一个 URL）', 'textarea', false, ''],
      ],
      build: (v) => ({ '@type': 'Person', name: v.name, jobTitle: v.jobTitle || undefined, url: v.url, image: v.image || undefined, description: v.description || undefined, sameAs: splitLines(v.sameAs) }),
    },
    localbusiness: {
      label: 'LocalBusiness · 本地商家', marker: 'LocalBusiness',
      fields: [
        ['name', '商家名称', 'text', true, 'cfi.ccwu.cc 工作室'],
        ['description', '简介', 'textarea', false, '轻量工具与 Web 应用工作室。'],
        ['url', '网站', 'url', true, 'https://cfi.ccwu.cc/'],
        ['telephone', '电话', 'text', false, ''],
        ['streetAddress', '街道地址', 'text', true, '思明区软件园'],
        ['city', '城市', 'text', true, '厦门'],
        ['region', '省份', 'text', false, '福建'],
        ['postalCode', '邮编', 'text', false, '361000'],
        ['country', '国家代码', 'text', false, 'CN'],
        ['openingHours', '营业时间', 'text', false, 'Mo-Fr 09:00-18:00'],
        ['priceRange', '价位', 'text', false, '免费'],
      ],
      build: (v) => ({ '@type': 'LocalBusiness', name: v.name, description: v.description || undefined, url: v.url, telephone: v.telephone || undefined, address: { '@type': 'PostalAddress', streetAddress: v.streetAddress, addressLocality: v.city, addressRegion: v.region || undefined, postalCode: v.postalCode || undefined, addressCountry: v.country || 'CN' }, openingHours: v.openingHours || undefined, priceRange: v.priceRange || undefined }),
    },
    event: {
      label: 'Event · 活动', marker: 'Event',
      fields: [
        ['name', '活动名称', 'text', true, 'cfi.ccwu.cc v2.9 发布'],
        ['startDate', '开始时间（ISO）', 'text', true, '2026-12-24T20:00:00+08:00'],
        ['endDate', '结束时间（ISO）', 'text', false, '2026-12-24T21:00:00+08:00'],
        ['location', '地点', 'text', true, '线上'],
        ['description', '活动说明', 'textarea', false, '发布 288 件工具与 v2.9 新功能。'],
        ['url', '活动页面', 'url', false, 'https://cfi.ccwu.cc/'],
      ],
      build: (v) => ({ '@type': 'Event', name: v.name, startDate: v.startDate, endDate: v.endDate || undefined, eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode', location: { '@type': 'VirtualLocation', name: v.location }, description: v.description || undefined, url: v.url || undefined }),
    },
    video: {
      label: 'VideoObject · 视频', marker: 'VideoObject',
      fields: [
        ['name', '视频标题', 'text', true, 'cfi.ccwu.cc 工具演示'],
        ['description', '视频简介', 'textarea', true, '演示 cfi.ccwu.cc 的核心工具。'],
        ['thumbnailUrl', '缩略图 URL', 'url', true, 'https://cfi.ccwu.cc/og.png'],
        ['uploadDate', '上传日期（ISO）', 'text', true, '2026-12-24T10:00:00+08:00'],
        ['duration', '时长（ISO 8601，如 PT2M30S）', 'text', false, 'PT2M30S'],
        ['contentUrl', '视频文件 URL', 'url', false, ''],
        ['embedUrl', '嵌入页面 URL', 'url', false, ''],
      ],
      build: (v) => ({ '@type': 'VideoObject', name: v.name, description: v.description, thumbnailUrl: [v.thumbnailUrl], uploadDate: v.uploadDate, duration: v.duration || undefined, contentUrl: v.contentUrl || undefined, embedUrl: v.embedUrl || undefined }),
    },
  };
  function splitLines(s) { return String(s || '').split(/\n+/).map((x) => x.trim()).filter(Boolean); }
  function cleanJSONLD(obj) {
    if (Array.isArray(obj)) return obj.map(cleanJSONLD).filter((x) => x !== undefined);
    if (obj !== null && typeof obj === 'object') {
      const out = {};
      Object.keys(obj).forEach((k) => {
        const v = cleanJSONLD(obj[k]);
        if (v !== undefined && !(Array.isArray(v) && v.length === 0)) out[k] = v;
      });
      return out;
    }
    return obj;
  }
  BT.jsonld = function (root, ctx) {
    const FAQ_ROWS = [{ q: 'cfi.ccwu.cc 需要登录吗？', a: '不需要，绝大多数工具纯本地运行，即开即用。' }, { q: '有哪些工具分类？', a: '包含 Net Box、Dev Box、Daily Box、Fun Box 等 14 只小盒子。' }];
    const CRUMB_ROWS = [{ name: '首页', url: 'https://cfi.ccwu.cc/' }, { name: '工具索引', url: 'https://cfi.ccwu.cc/tools' }, { name: 'JSON-LD 生成器', url: 'https://cfi.ccwu.cc/jsonld' }];
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">选择 Schema.org 类型，填写基础字段，一键生成可直接粘贴到 <code>&lt;head&gt;</code> 的 JSON-LD 结构化数据。支持 WebSite、Organization、Article、Product、FAQPage、BreadcrumbList、Person、LocalBusiness、Event、VideoObject。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="jlType">Schema 类型</label><select class="select select-sm" id="jlType">${Object.keys(JLDS_TYPES).map((k) => `<option value="${k}">${esc(JLDS_TYPES[k].label)}</option>`).join('')}</select></div>
        </div>
        <div id="jlForm" class="v29-form-grid"></div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="jlGen">生成 JSON-LD</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jlCopy">复制 script 代码</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jlDownload">下载 .jsonld</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jlClear">清空表单</button>
        </div>
        <div class="alert alert-error" id="jlError" hidden></div>
        <div class="field"><label class="field-label" for="jlOut">JSON-LD 代码</label><textarea class="textarea textarea-mono textarea-lg" id="jlOut" readonly spellcheck="false"></textarea></div>
        <div class="field"><label class="field-label">片段预览 <span>不会执行</span></label><pre class="result-box v29-pre" id="jlPreview"></pre></div>
      </div>`;
    const typeEl = $('#jlType', root), form = $('#jlForm', root), out = $('#jlOut', root), preview = $('#jlPreview', root), err = $('#jlError', root);
    let currentType = 'website';
    function renderForm(type) {
      currentType = type;
      const cfg = JLDS_TYPES[type];
      let html = '';
      (cfg.fields || []).forEach(([name, label, kind, req, def]) => {
        const id = 'jl_f_' + name;
        html += `<div class="field${kind === 'textarea' ? ' v29-span-2' : ''}"><label class="field-label" for="${id}">${esc(label)}${req ? ' <span class="v29-req">*</span>' : ''}</label>` +
          (kind === 'textarea' ? `<textarea class="textarea textarea-mono" id="${id}" rows="2" spellcheck="false">${esc(def || '')}</textarea>` : `<input class="input${kind === 'url' ? ' input-mono' : ''}" id="${id}" type="text" value="${esc(def || '')}" spellcheck="false" autocomplete="off">`) + '</div>';
      });
      if (cfg.repeat === 'faq') {
        html += `<div class="v29-span-2"><div class="panel-row"><strong>问答列表</strong><button class="btn btn-ghost btn-sm" type="button" id="jlAddRow">+ 添加一组问答</button></div><div id="jlRows" class="v29-rows"></div></div>`;
      } else if (cfg.repeat === 'crumb') {
        html += `<div class="v29-span-2"><div class="panel-row"><strong>面包屑层级</strong><button class="btn btn-ghost btn-sm" type="button" id="jlAddRow">+ 添加一级</button></div><div id="jlRows" class="v29-rows"></div></div>`;
      }
      form.innerHTML = html;
      if (cfg.repeat === 'faq' || cfg.repeat === 'crumb') {
        const rowsEl = $('#jlRows', root);
        const initial = cfg.repeat === 'faq' ? FAQ_ROWS : CRUMB_ROWS;
        const rowHtml = (r) => cfg.repeat === 'faq'
          ? `<div class="v29-row-item"><input class="input input-sm" data-k="q" placeholder="问题" value="${esc(r.q || '')}" spellcheck="false"><textarea class="textarea textarea-mono" data-k="a" rows="2" placeholder="回答" spellcheck="false">${esc(r.a || '')}</textarea><button class="btn btn-ghost btn-sm v29-row-del" type="button" aria-label="删除这一组">删除</button></div>`
          : `<div class="v29-row-item"><input class="input input-sm" data-k="name" placeholder="页面名称，如 工具索引" value="${esc(r.name || '')}" spellcheck="false"><input class="input input-sm input-mono" data-k="url" placeholder="https://cfi.ccwu.cc/tools" value="${esc(r.url || '')}" spellcheck="false"><button class="btn btn-ghost btn-sm v29-row-del" type="button" aria-label="删除这一级">删除</button></div>`;
        rowsEl.innerHTML = initial.map(rowHtml).join('');
        $('#jlAddRow', root).addEventListener('click', () => { rowsEl.insertAdjacentHTML('beforeend', rowHtml(cfg.repeat === 'faq' ? {} : {})); generate(); });
        rowsEl.addEventListener('click', (e) => { const b = e.target instanceof Element ? e.target.closest('.v29-row-del') : null; if (!b) return; b.closest('.v29-row-item').remove(); generate(); });
      }
    }
    function readForm() {
      const cfg = JLDS_TYPES[currentType];
      const values = {};
      (cfg.fields || []).forEach(([name]) => { const el = $('#jl_f_' + name, root); values[name] = el ? el.value.trim() : ''; });
      let rows = [];
      if (cfg.repeat) {
        rows = $$('.v29-row-item', root).map((row) => {
          const o = {};
          $$('[data-k]', row).forEach((el) => { o[el.dataset.k] = el.value.trim(); });
          return o;
        });
      }
      return { cfg, values, rows };
    }
    let lastJson = '';
    function generate() {
      err.hidden = true;
      const { cfg, values, rows } = readForm();
      try {
        const missing = (cfg.fields || []).filter(([name, label, kind, req]) => req && !values[name]).map(([, label]) => label);
        if (missing.length) throw new Error('请填写必填字段：' + missing.join('、'));
        if (cfg.repeat === 'faq' && !rows.some((r) => r.q && r.a)) throw new Error('至少填写一组完整的“问题 + 回答”。');
        if (cfg.repeat === 'crumb' && !rows.some((r) => r.name && r.url)) throw new Error('至少填写一级“名称 + URL”的面包屑。');
        const body = cfg.build(values, rows);
        const obj = cleanJSONLD(Object.assign({ '@context': 'https://schema.org' }, body));
        lastJson = JSON.stringify(obj, null, 2);
        out.value = `<script type="application/ld+json">\n${lastJson}\n<\/script>`;
        preview.textContent = lastJson;
      } catch (e) {
        out.value = ''; preview.textContent = ''; lastJson = '';
        err.textContent = '生成失败：' + (e && e.message ? e.message : String(e)); err.hidden = false;
      }
    }
    typeEl.addEventListener('change', () => { renderForm(typeEl.value); generate(); });
    form.addEventListener('input', K.debounce(generate, 160));
    form.addEventListener('change', generate);
    $('#jlGen', root).addEventListener('click', generate);
    $('#jlCopy', root).addEventListener('click', () => { if (!out.value) return ctx.toast('还没有可复制的内容'); ctx.copy(out.value, 'JSON-LD 代码已复制'); });
    $('#jlDownload', root).addEventListener('click', () => { if (!lastJson) return ctx.toast('还没有可下载的 JSON-LD'); ctx.download('schema.jsonld', lastJson, 'application/ld+json;charset=utf-8'); });
    $('#jlClear', root).addEventListener('click', () => { $$('input, textarea', form).forEach((el) => { if (el.closest('.v29-row-item')) { el.closest('.v29-row-item').remove(); } else if (el.type !== 'button') el.value = ''; }); generate(); });
    renderForm('website');
    generate();
  };

  /* ======================================================================
     6. PHP serialize 解析
     ====================================================================== */
  function parsePHPSerialize(text) {
    const s = String(text);
    const enc = new TextEncoder();
    let i = 0;
    let nodes = 0;
    function fail(msg) { throw new Error(`${msg}（位置 ${i}）`); }
    function ws() { while (i < s.length && /\s/.test(s[i])) i++; }
    function expect(str) { if (s.slice(i, i + str.length) !== str) fail(`期望 "${str}"`); i += str.length; }
    function readUntil(ch) { const j = s.indexOf(ch, i); if (j < 0) fail(`缺少 "${ch}"`); const v = s.slice(i, j); i = j + 1; return v; }
    function readBytes(len) {
      let out = '', bytes = 0;
      while (bytes < len) {
        if (i >= s.length) fail('字符串字节长度超出输入范围');
        const cp = s.codePointAt(i);
        const ch = String.fromCodePoint(cp);
        const b = enc.encode(ch).length;
        if (bytes + b > len) fail('字符串字节长度与声明不一致');
        out += ch; bytes += b; i += ch.length;
      }
      return out;
    }
    function parseKey() {
      ws();
      const t = s[i];
      if (t === 'i') { i += 2; const n = parseInt(readUntil(';'), 10); if (!Number.isFinite(n)) fail('无效的整数键'); return n; }
      if (t === 's') { i += 2; const len = parseInt(readUntil(':'), 10); expect('"'); const str = readBytes(len); expect('";'); return str; }
      fail('数组 / 对象的键必须是 i 或 s');
    }
    function cleanPropKey(k) {
      const m = /^\u0000([^\u0000]*)\u0000(.*)$/.exec(k);
      return m ? m[2] : k;
    }
    function val(depth) {
      if (depth > 100) fail('嵌套层级过深');
      ws(); nodes++;
      const t = s[i];
      if (t === 'N') { expect('N;'); return null; }
      if (t === 'b') { i += 2; const v = readUntil(';'); if (v !== '0' && v !== '1') fail('无效的布尔值'); return v === '1'; }
      if (t === 'i') { i += 2; const v = readUntil(';'); const n = Number(v); if (!/^[+-]?\d+$/.test(v) || !Number.isSafeInteger(n)) fail('无效的整数：' + v); return n; }
      if (t === 'd') { i += 2; const v = readUntil(';'); if (v === 'INF') return Infinity; if (v === '-INF') return -Infinity; if (v === 'NAN') return NaN; const n = Number(v); if (Number.isNaN(n)) fail('无效的浮点数：' + v); return n; }
      if (t === 's') { i += 2; const len = parseInt(readUntil(':'), 10); if (!Number.isFinite(len) || len < 0) fail('无效的字符串长度'); expect('"'); const str = readBytes(len); expect('";'); return str; }
      if (t === 'a') {
        i += 2; const count = parseInt(readUntil(':'), 10); expect('{');
        if (!Number.isFinite(count) || count < 0) fail('无效的数组长度');
        const entries = [];
        for (let k = 0; k < count; k++) { const key = parseKey(); const v = val(depth + 1); entries.push([key, v]); }
        expect('}');
        const allInt = entries.every(([k]) => typeof k === 'number');
        const seq = allInt && entries.every(([k], idx) => k === idx);
        if (seq) return entries.map(([, v]) => v);
        const obj = {};
        entries.forEach(([k, v]) => { obj[String(k)] = v; });
        return obj;
      }
      if (t === 'O') {
        i += 2; const len = parseInt(readUntil(':'), 10); if (!Number.isFinite(len) || len < 0) fail('无效的类名长度'); expect('"'); const cls = readBytes(len); expect('":'); const count = parseInt(readUntil(':'), 10); expect('{');
        if (!Number.isFinite(count) || count < 0) fail('无效的对象属性数量');
        const obj = { __class: cls };
        for (let k = 0; k < count; k++) { const rawKey = parseKey(); const key = typeof rawKey === 'string' ? cleanPropKey(rawKey) : String(rawKey); let v = val(depth + 1); if (cls === 'ArrayObject' && (key === 'storage' || key === 'flag')) { /* keep */ } obj[key] = v; }
        expect('}');
        return obj;
      }
      if (t === 'C') {
        i += 2; const len = parseInt(readUntil(':'), 10); if (!Number.isFinite(len) || len < 0) fail('无效的自定义序列化长度'); expect('"'); const cls = readBytes(len); expect('":'); const bodyLen = parseInt(readUntil(':'), 10); expect('{'); const body = readBytes(bodyLen); expect('}');
        return { __class: cls, __custom: body };
      }
      if (t === 'r' || t === 'R') { i += 2; const idx = parseInt(readUntil(';'), 10); return { __ref: idx }; }
      fail('不支持的序列化类型：' + (t == null ? '输入提前结束' : t));
    }
    const value = val(0);
    ws();
    if (i < s.length) fail('末尾存在多余内容');
    return { value, nodes };
  }
  BT.phpunserialize = function (root, ctx) {
    const SAMPLE = 'a:5:{s:4:"name";s:10:"cfi.ccwu.cc";s:5:"tools";i:288;s:7:"enabled";b:1;s:5:"ratio";d:0.75;s:4:"tags";a:3:{i:0;s:3:"Dev";i:1;s:3:"Net";i:2;s:5:"Daily";}}';
    const SAMPLE_OBJ = 'O:8:"stdClass":3:{s:4:"name";s:10:"cfi.ccwu.cc";s:4:"list";a:2:{i:0;i:1;i:1;i:2;}s:7:"enabled";b:1;}';
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">解析 PHP <code>serialize()</code> 字符串为 JSON 视图，支持 <code>N / b / i / d / s / a / O / C / r / R</code>，正确按 UTF-8 字节长度读取中文与对象私有属性。纯本地运行。</div>
        <div class="io-2col">
          <div class="field"><label class="field-label" for="puIn">PHP serialize 字符串 <span id="puMeta"></span></label><textarea class="textarea textarea-mono textarea-lg" id="puIn" spellcheck="false">${esc(SAMPLE)}</textarea></div>
          <div class="field"><label class="field-label" for="puOut">解析结果（JSON）</label><textarea class="textarea textarea-mono textarea-lg" id="puOut" readonly spellcheck="false"></textarea></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="puRun">解析</button>
          <button class="btn btn-ghost btn-sm" type="button" id="puCopy">复制 JSON</button>
          <button class="btn btn-ghost btn-sm" type="button" id="puSample">数组示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="puSampleObj">对象示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="puClear">清空</button>
        </div>
        <div class="alert alert-error" id="puError" hidden></div>
        <div class="stat-tiles stat-tiles-wide" id="puStats" hidden></div>
      </div>`;
    const input = $('#puIn', root), out = $('#puOut', root), err = $('#puError', root), stats = $('#puStats', root), meta = $('#puMeta', root);
    function run() {
      err.hidden = true;
      if (!input.value.trim()) { out.value = ''; stats.hidden = true; meta.textContent = ''; return; }
      try {
        const r = parsePHPSerialize(input.value.trim());
        out.value = JSON.stringify(r.value, null, 2);
        meta.textContent = `${r.nodes} 个节点`;
        let nulls = 0; (function count(v) { if (v === null) nulls++; else if (Array.isArray(v)) v.forEach(count); else if (v && typeof v === 'object') Object.values(v).forEach(count); })(r.value);
        stats.innerHTML = K.statTiles([
          ['顶层类型', Array.isArray(r.value) ? 'array' : (r.value === null ? 'null' : typeof r.value)],
          ['节点数', r.nodes],
          ['键数量', r.value && typeof r.value === 'object' ? Object.keys(r.value).length : 0],
          ['JSON 字符', out.value.length],
        ], 0);
        stats.hidden = false;
      } catch (e) {
        out.value = ''; stats.hidden = true;
        err.textContent = '解析失败：' + (e && e.message ? e.message : String(e)); err.hidden = false;
      }
    }
    const sched = K.debounce(run, 120);
    input.addEventListener('input', sched);
    $('#puRun', root).addEventListener('click', run);
    $('#puCopy', root).addEventListener('click', () => { if (!out.value) return ctx.toast('还没有可复制的结果'); ctx.copy(out.value, 'JSON 已复制'); });
    $('#puSample', root).addEventListener('click', () => { input.value = SAMPLE; run(); });
    $('#puSampleObj', root).addEventListener('click', () => { input.value = SAMPLE_OBJ; run(); });
    $('#puClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    run();
  };
})();