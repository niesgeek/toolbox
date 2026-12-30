/* Dev Box tools (part 2): feed, device, json-ld, php, xml, loc, ulid, jwt sign,
   html preview, docker compose, curl2code, openapi, sql dialect. Own implementation. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  /* ---------- shared helpers ---------- */
  function pane(T, label, children) {
    return T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: label })].concat(children));
  }
  function toolbar(T, children) { return T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, children)]); }
  function outArea(T, rows) { const el = T.textarea('结果…', rows || 12); el.readOnly = true; return el; }
  function table(T, head, rows) {
    const tb = T.h('tbody');
    rows.forEach((r) => tb.appendChild(T.h('tr', {}, r.map((c, i) =>
      T.h(i === 0 ? 'th' : 'td', {}, (c && typeof c === 'object') ? c : String(c == null ? '' : c))))));
    const thead = head ? T.h('thead', {}, T.h('tr', {}, head.map((x) => T.h('th', { text: x })))) : null;
    return T.h('table', { class: 'kv' }, [thead, tb]);
  }
  /* POSIX-ish shell word splitter: quotes, escapes, line continuations. */
  function shellWords(s) {
    const words = []; let cur = '', quote = null, started = false;
    const src = String(s || '').replace(/\\\r?\n/g, ' ');
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (quote === "'") {
        if (c === "'") quote = null; else cur += c;
      } else if (quote === '"') {
        if (c === '"') quote = null;
        else if (c === '\\' && i + 1 < src.length && '"\\$`'.includes(src[i + 1])) cur += src[++i];
        else cur += c;
      } else if (c === "'" || c === '"') { quote = c; started = true; }
      else if (c === '\\' && i + 1 < src.length) { cur += src[++i]; started = true; }
      else if (/\s/.test(c)) { if (started || cur) { words.push(cur); cur = ''; started = false; } }
      else { cur += c; started = true; }
    }
    if (quote) throw new Error('命令里有未闭合的引号，请检查');
    if (started || cur) words.push(cur);
    return words;
  }
  function yamlScalar(v) {
    const s = String(v);
    if (s === '') return "''";
    if (/^(true|false|null|~|[-+]?[0-9][0-9._eE+-]*)$/i.test(s) || /[:#\[\]{}&*!|>'"%@`,]/.test(s) || /^\s|\s$/.test(s) || /^[-?:]/.test(s))
      return "'" + s.replace(/'/g, "''") + "'";
    return s;
  }
  function b64urlBytes(bytes) {
    let bin = ''; bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlText(s) { return b64urlBytes(new TextEncoder().encode(s)); }
  function pemEncode(label, buf) {
    const bytes = new Uint8Array(buf); let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000)
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    const b64 = btoa(bin).replace(/(.{64})/g, '$1\n').trim();
    return '-----BEGIN ' + label + '-----\n' + b64 + '\n-----END ' + label + '-----';
  }
  function childText(el, names) {
    if (!el) return '';
    for (const n of names) {
      const found = el.getElementsByTagName(n)[0] || el.getElementsByTagNameNS('*', n.split(':').pop())[0];
      if (found && found.parentNode === el) return (found.textContent || '').trim();
      if (found && n.indexOf(':') >= 0) return (found.textContent || '').trim();
    }
    return '';
  }

  /* ================= feedcheck ================= */
  window.BOX_TOOLS['feedcheck'] = function (root, T) {
    const example = '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>\n<title>示例博客</title><link>https://example.com/</link>\n<description>示例订阅源</description><language>zh-CN</language>\n<lastBuildDate>Mon, 29 Dec 2025 08:00:00 +0800</lastBuildDate>\n<item><title>第一篇文章</title><link>https://example.com/posts/1</link>\n<guid>https://example.com/posts/1</guid><pubDate>Mon, 29 Dec 2025 08:00:00 +0800</pubDate>\n<description>摘要文字</description></item>\n<item><title>第二篇文章</title><link>https://example.com/posts/2</link>\n<pubDate>Sun, 28 Dec 2025 08:00:00 +0800</pubDate></item>\n</channel></rss>';
    const inp = T.textarea('粘贴 RSS 2.0 / Atom 1.0 的 XML 内容…', 14); inp.value = example;
    const err = T.errorBox(); const summary = T.h('div', { class: 'stack' });
    const issuesBox = T.h('div', { class: 'stack' }); const itemsBox = T.h('div', { class: 'stack' });
    function run() {
      err.clear(); summary.textContent = ''; issuesBox.textContent = ''; itemsBox.textContent = '';
      const text = inp.value.trim(); if (!text) return;
      const doc = new DOMParser().parseFromString(text, 'text/xml');
      const perr = doc.getElementsByTagName('parsererror')[0];
      if (perr) { err.show('XML 解析失败：' + (perr.textContent || '').trim().split('\n')[0]); return; }
      const rootEl = doc.documentElement, tag = rootEl.localName;
      const issues = []; let type = '', title = '', link = '', updated = '', items = [];
      if (tag === 'rss' || tag === 'RDF') {
        type = tag === 'rss' ? 'RSS ' + (rootEl.getAttribute('version') || '2.0') : 'RSS 1.0 (RDF)';
        const ch = rootEl.getElementsByTagName('channel')[0];
        if (!ch) { err.show('未找到 <channel>，不是有效的 RSS'); return; }
        title = childText(ch, ['title']); link = childText(ch, ['link']);
        updated = childText(ch, ['lastBuildDate', 'pubDate', 'dc:date']);
        if (!title) issues.push('channel 缺少 <title>（必填）');
        if (!link) issues.push('channel 缺少 <link>（必填）');
        if (!childText(ch, ['description'])) issues.push('channel 缺少 <description>（RSS 2.0 必填）');
        items = Array.from(rootEl.getElementsByTagName('item')).map((it, i) => {
          const t = childText(it, ['title']), l = childText(it, ['link']);
          const d = childText(it, ['pubDate', 'dc:date']);
          if (!t && !childText(it, ['description'])) issues.push('第 ' + (i + 1) + ' 条 item 同时缺少 title 与 description');
          if (d && isNaN(Date.parse(d))) issues.push('第 ' + (i + 1) + ' 条 pubDate 无法解析：' + d);
          if (!childText(it, ['guid'])) issues.push('第 ' + (i + 1) + ' 条 item 缺少 <guid>（建议补上，防重复推送）');
          return { title: t || '(无标题)', link: l, date: d };
        });
      } else if (tag === 'feed') {
        type = 'Atom 1.0';
        title = childText(rootEl, ['title']); updated = childText(rootEl, ['updated']);
        const links = Array.from(rootEl.children).filter((e) => e.localName === 'link');
        const alt = links.find((e) => !e.getAttribute('rel') || e.getAttribute('rel') === 'alternate');
        link = alt ? alt.getAttribute('href') || '' : '';
        if (!title) issues.push('feed 缺少 <title>（必填）');
        if (!childText(rootEl, ['id'])) issues.push('feed 缺少 <id>（必填）');
        if (!updated) issues.push('feed 缺少 <updated>（必填）');
        else if (isNaN(Date.parse(updated))) issues.push('feed <updated> 不是合法 RFC 3339 时间：' + updated);
        items = Array.from(rootEl.getElementsByTagName('entry')).map((en, i) => {
          const t = childText(en, ['title']);
          const ls = Array.from(en.children).filter((e) => e.localName === 'link');
          const a = ls.find((e) => !e.getAttribute('rel') || e.getAttribute('rel') === 'alternate');
          const d = childText(en, ['updated', 'published']);
          if (!t) issues.push('第 ' + (i + 1) + ' 条 entry 缺少 <title>');
          if (!childText(en, ['id'])) issues.push('第 ' + (i + 1) + ' 条 entry 缺少 <id>（必填）');
          if (d && isNaN(Date.parse(d))) issues.push('第 ' + (i + 1) + ' 条 entry 时间无法解析：' + d);
          return { title: t || '(无标题)', link: a ? a.getAttribute('href') || '' : '', date: d };
        });
      } else { err.show('根元素是 <' + tag + '>，不是 RSS（<rss>）或 Atom（<feed>）订阅源'); return; }
      if (!items.length) issues.push('订阅源里没有任何条目');
      const dates = items.map((i) => Date.parse(i.date)).filter((n) => !isNaN(n));
      const newest = dates.length ? new Date(Math.max.apply(null, dates)).toLocaleString('zh-CN') : '—';
      summary.appendChild(T.statGrid([[type, '格式'], [items.length, '条目数'],
        [issues.length ? issues.length + ' 处' : '通过', '校验问题'], [newest, '最新条目时间']]));
      summary.appendChild(T.kvTable([['标题', title || '—'], ['主页链接', link || '—'], ['源更新时间', updated || '—']]));
      if (issues.length) {
        issuesBox.appendChild(T.h('div', { class: 'pane-label', text: '校验提示' }));
        issues.forEach((s) => issuesBox.appendChild(T.h('div', { class: 'hint', text: '⚠ ' + s })));
      } else issuesBox.appendChild(T.h('div', { class: 'hint', text: '✓ 基础校验全部通过' }));
      itemsBox.appendChild(T.h('div', { class: 'pane-label', text: '条目预览（前 50 条）' }));
      itemsBox.appendChild(table(T, ['标题', '链接', '时间'],
        items.slice(0, 50).map((i) => [i.title, i.link || '—', i.date || '—'])));
    }
    root.appendChild(toolbar(T, [T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = example; run(); }),
      T.btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; run(); })]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '订阅源 XML', [inp]),
      pane(T, '校验结果', [summary, issuesBox]),
    ]));
    root.appendChild(err.el); root.appendChild(itemsBox);
    T.onInput([inp], run); run();
  };

  /* ================= deviceinfo ================= */
  window.BOX_TOOLS['deviceinfo'] = function (root, T) {
    const box = T.h('div', { class: 'stack' }); const err = T.errorBox();
    let snapshot = {};
    function glInfo() {
      try {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl2') || c.getContext('webgl');
        if (!gl) return ['不支持', '—', '—'];
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        return [gl.getParameter(gl.VERSION),
          ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
          ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)];
      } catch (e) { return ['读取失败', '—', '—']; }
    }
    async function collect() {
      const nav = navigator, scr = screen, conn = nav.connection || {};
      const [glVer, glVendor, glRenderer] = glInfo();
      let storage = '不支持', battery = '不支持或未授权';
      const withTimeout = (p) => Promise.race([p,
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 1500))]);
      try {
        if (nav.storage && nav.storage.estimate) {
          const e = await withTimeout(nav.storage.estimate());
          storage = '已用 ' + T.fmtBytes(e.usage || 0) + ' / 配额 ' + T.fmtBytes(e.quota || 0);
        }
      } catch (e) { storage = '读取失败或超时'; }
      try {
        if (nav.getBattery) {
          const b = await withTimeout(nav.getBattery());
          battery = Math.round(b.level * 100) + '%' + (b.charging ? '（充电中）' : '（未充电）');
        }
      } catch (e) { battery = '读取失败或超时'; }
      const rows = [
        ['浏览器 UA', nav.userAgent],
        ['平台', (nav.userAgentData && nav.userAgentData.platform) || nav.platform || '—'],
        ['语言', (nav.languages || [nav.language]).join(', ')],
        ['时区', Intl.DateTimeFormat().resolvedOptions().timeZone + '（UTC' +
          (-new Date().getTimezoneOffset() / 60 >= 0 ? '+' : '') + (-new Date().getTimezoneOffset() / 60) + '）'],
        ['当前时间', new Date().toLocaleString('zh-CN')],
        ['屏幕分辨率', scr.width + ' × ' + scr.height + '（可用 ' + scr.availWidth + ' × ' + scr.availHeight + '）'],
        ['窗口尺寸', window.innerWidth + ' × ' + window.innerHeight],
        ['设备像素比 DPR', String(window.devicePixelRatio || 1)],
        ['色深', scr.colorDepth + ' bit'],
        ['CPU 逻辑线程', nav.hardwareConcurrency ? nav.hardwareConcurrency + ' 线程' : '未知'],
        ['设备内存（约）', nav.deviceMemory ? nav.deviceMemory + ' GB' : '未知（浏览器未提供）'],
        ['触控点数', String(nav.maxTouchPoints || 0)],
        ['网络类型', conn.effectiveType ? conn.effectiveType + '，下行约 ' + (conn.downlink || '?') + ' Mbps，RTT 约 ' + (conn.rtt || '?') + ' ms' + (conn.saveData ? '，省流模式开' : '') : '未知'],
        ['在线状态', nav.onLine ? '在线' : '离线'],
        ['存储估算', storage],
        ['电池', battery],
        ['WebGL 版本', glVer], ['GPU 厂商', glVendor], ['GPU 渲染器', glRenderer],
        ['Cookie 启用', nav.cookieEnabled ? '是' : '否'],
        ['偏好深色模式', window.matchMedia('(prefers-color-scheme: dark)').matches ? '是' : '否'],
        ['偏好减少动效', window.matchMedia('(prefers-reduced-motion: reduce)').matches ? '是' : '否'],
      ];
      snapshot = {}; rows.forEach(([k, v]) => { snapshot[k] = v; });
      box.textContent = ''; box.appendChild(T.kvTable(rows));
    }
    root.appendChild(toolbar(T, [
      T.btn('重新探测', 'btn-primary btn-sm', () => collect().catch((e) => err.show(e.message))),
      T.copyBtn(() => JSON.stringify(snapshot, null, 2), '复制 JSON'),
      T.btn('下载 JSON', 'btn-ghost btn-sm', () => T.download('device-info.json', JSON.stringify(snapshot, null, 2), 'application/json')),
    ]));
    root.appendChild(box); root.appendChild(err.el);
    root.appendChild(T.h('p', { class: 'hint', text: '全部信息只在本机读取展示，不上传；内存、网络、电池等字段取决于浏览器是否提供。' }));
    collect().catch((e) => err.show('探测失败：' + e.message));
  };

  /* ================= jsonld ================= */
  window.BOX_TOOLS['jsonld'] = function (root, T) {
    const F = (key, label, ph, multi) => ({ key, label, ph: ph || '', multi: !!multi });
    const TYPES = {
      Article: { label: 'Article 文章', fields: [F('headline', '标题', '文章标题'), F('description', '摘要'), F('image', '封面图 URL'), F('author', '作者'), F('publisher', '发布机构'), F('datePublished', '发布日期', '2025-12-30'), F('url', '文章 URL')],
        build: (v) => ({ '@type': 'Article', headline: v.headline, description: v.description, image: v.image ? [v.image] : undefined,
          author: v.author ? { '@type': 'Person', name: v.author } : undefined,
          publisher: v.publisher ? { '@type': 'Organization', name: v.publisher } : undefined,
          datePublished: v.datePublished, mainEntityOfPage: v.url }) },
      FAQPage: { label: 'FAQPage 问答', fields: [F('qa', '问答（每组两行：问题 / 答案，空行分隔）', '问题一？\n答案一\n\n问题二？\n答案二', true)],
        build: (v) => ({ '@type': 'FAQPage', mainEntity: v.qa.split(/\n\s*\n/).map((g) => g.split('\n').filter(Boolean))
          .filter((g) => g.length >= 2).map((g) => ({ '@type': 'Question', name: g[0],
            acceptedAnswer: { '@type': 'Answer', text: g.slice(1).join(' ') } })) }) },
      BreadcrumbList: { label: 'BreadcrumbList 面包屑', fields: [F('items', '层级（每行：名称 | URL）', '首页 | https://example.com/\n博客 | https://example.com/blog', true)],
        build: (v) => ({ '@type': 'BreadcrumbList', itemListElement: v.items.split('\n').filter(Boolean).map((l, i) => {
          const p = l.split('|').map((x) => x.trim());
          return { '@type': 'ListItem', position: i + 1, name: p[0], item: p[1] || undefined }; }) }) },
      Product: { label: 'Product 产品', fields: [F('name', '产品名'), F('description', '描述'), F('image', '图片 URL'), F('brand', '品牌'), F('sku', 'SKU'), F('price', '价格', '199.00'), F('currency', '货币', 'CNY'), F('availability', '库存状态', 'InStock / OutOfStock')],
        build: (v) => ({ '@type': 'Product', name: v.name, description: v.description, image: v.image ? [v.image] : undefined,
          brand: v.brand ? { '@type': 'Brand', name: v.brand } : undefined, sku: v.sku,
          offers: v.price ? { '@type': 'Offer', price: v.price, priceCurrency: v.currency || 'CNY',
            availability: 'https://schema.org/' + (v.availability || 'InStock') } : undefined }) },
      Organization: { label: 'Organization 组织', fields: [F('name', '名称'), F('url', '官网 URL'), F('logo', 'Logo URL'), F('email', '邮箱'), F('phone', '电话'), F('sameAs', '社交主页（每行一个）', '', true)],
        build: (v) => ({ '@type': 'Organization', name: v.name, url: v.url, logo: v.logo, email: v.email, telephone: v.phone,
          sameAs: v.sameAs ? v.sameAs.split('\n').filter(Boolean) : undefined }) },
      WebSite: { label: 'WebSite 网站（含站内搜索）', fields: [F('name', '站名'), F('url', '站点 URL'), F('searchUrl', '搜索 URL 模板', 'https://example.com/search?q={search_term_string}')],
        build: (v) => ({ '@type': 'WebSite', name: v.name, url: v.url,
          potentialAction: v.searchUrl ? { '@type': 'SearchAction', target: v.searchUrl,
            'query-input': 'required name=search_term_string' } : undefined }) },
      Person: { label: 'Person 人物', fields: [F('name', '姓名'), F('jobTitle', '职位'), F('url', '主页 URL'), F('image', '头像 URL'), F('email', '邮箱')],
        build: (v) => ({ '@type': 'Person', name: v.name, jobTitle: v.jobTitle, url: v.url, image: v.image, email: v.email }) },
      Event: { label: 'Event 活动', fields: [F('name', '活动名'), F('startDate', '开始时间', '2026-01-10T09:00'), F('endDate', '结束时间'), F('location', '地点'), F('description', '描述'), F('url', '活动 URL')],
        build: (v) => ({ '@type': 'Event', name: v.name, startDate: v.startDate, endDate: v.endDate, description: v.description, url: v.url,
          location: v.location ? { '@type': 'Place', name: v.location } : undefined }) },
      Recipe: { label: 'Recipe 食谱', fields: [F('name', '菜名'), F('description', '描述'), F('image', '图片 URL'), F('ingredients', '食材（每行一种）', '', true), F('steps', '步骤（每行一步）', '', true), F('cookTime', '烹饪时长', 'PT30M')],
        build: (v) => ({ '@type': 'Recipe', name: v.name, description: v.description, image: v.image ? [v.image] : undefined,
          recipeIngredient: v.ingredients ? v.ingredients.split('\n').filter(Boolean) : undefined,
          recipeInstructions: v.steps ? v.steps.split('\n').filter(Boolean).map((s) => ({ '@type': 'HowToStep', text: s })) : undefined,
          cookTime: v.cookTime }) },
      LocalBusiness: { label: 'LocalBusiness 本地商家', fields: [F('name', '店名'), F('address', '地址'), F('phone', '电话'), F('openingHours', '营业时间', 'Mo-Su 09:00-21:00'), F('priceRange', '价位', '¥¥'), F('url', '网址')],
        build: (v) => ({ '@type': 'LocalBusiness', name: v.name, telephone: v.phone, openingHours: v.openingHours,
          priceRange: v.priceRange, url: v.url, address: v.address ? { '@type': 'PostalAddress', streetAddress: v.address } : undefined }) },
    };
    const typeSel = T.select(Object.keys(TYPES).map((k) => [k, TYPES[k].label]), 'Article');
    const formBox = T.h('div', { class: 'stack' }); const out = outArea(T, 16); const err = T.errorBox();
    let controls = {};
    function prune(o) {
      if (Array.isArray(o)) { const a = o.map(prune).filter((x) => x !== undefined && x !== ''); return a.length ? a : undefined; }
      if (o && typeof o === 'object') {
        const r = {}; Object.keys(o).forEach((k) => { const v = prune(o[k]); if (v !== undefined && v !== '') r[k] = v; });
        return Object.keys(r).length ? r : undefined;
      }
      return o === '' ? undefined : o;
    }
    function run() {
      err.clear();
      const v = {}; Object.keys(controls).forEach((k) => { v[k] = controls[k].value.trim(); });
      try {
        const obj = prune(Object.assign({ '@context': 'https://schema.org' }, TYPES[typeSel.value].build(v)));
        out.value = '<script type="application/ld+json">\n' + JSON.stringify(obj, null, 2) + '\n</' + 'script>';
      } catch (e) { err.show('生成失败：' + e.message); }
    }
    function renderForm() {
      formBox.textContent = ''; controls = {};
      TYPES[typeSel.value].fields.forEach((f) => {
        const c = f.multi ? T.textarea(f.ph, 5) : T.input('text', f.ph);
        if (f.key === 'currency') c.value = 'CNY';
        if (f.key === 'availability') c.value = 'InStock';
        controls[f.key] = c; formBox.appendChild(T.field(f.label, c));
      });
      T.onInput(Object.values(controls), run); run();
    }
    typeSel.addEventListener('change', renderForm);
    root.appendChild(toolbar(T, [T.copyBtn(() => out.value),
      T.btn('下载 .json', 'btn-ghost btn-sm', () => {
        const m = out.value.match(/\{[\s\S]*\}/); if (m) T.download('structured-data.json', m[0], 'application/json');
      })]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '填写信息', [T.field('结构化数据类型', typeSel), formBox]),
      pane(T, 'JSON-LD 代码（粘贴到页面 <head>）', [out]),
    ]));
    root.appendChild(err.el); renderForm();
  };

  /* ================= phpunserialize ================= */
  window.BOX_TOOLS['phpunserialize'] = function (root, T) {
    const example = 'a:3:{s:4:"name";s:6:"张三";s:3:"age";i:28;s:5:"roles";a:2:{i:0;s:5:"admin";i:1;s:4:"user";}}';
    function parsePhp(str) {
      const bytes = new TextEncoder().encode(str.trim());
      const dec = new TextDecoder('utf-8', { fatal: false });
      let pos = 0; const refs = [null]; /* PHP 引用序号从 1 起，按值出现顺序 */
      const peek = () => String.fromCharCode(bytes[pos]);
      function expect(ch) {
        if (peek() !== ch) throw new Error('位置 ' + pos + ' 期望 "' + ch + '"，实际 "' + (peek() || 'EOF') + '"');
        pos++;
      }
      function readUntil(ch) {
        const start = pos;
        while (pos < bytes.length && String.fromCharCode(bytes[pos]) !== ch) pos++;
        if (pos >= bytes.length) throw new Error('意外结束，缺少 "' + ch + '"');
        const s = dec.decode(bytes.subarray(start, pos)); pos++; return s;
      }
      function parseValue() {
        const t = peek(); pos++;
        if (t === 'N') { expect(';'); refs.push(null); return null; }
        if (t === 'b') { expect(':'); const v = readUntil(';') === '1'; refs.push(v); return v; }
        if (t === 'i') { expect(':'); const v = parseInt(readUntil(';'), 10); refs.push(v); return v; }
        if (t === 'd') {
          expect(':'); const raw = readUntil(';');
          const v = raw === 'INF' ? Infinity : raw === '-INF' ? -Infinity : raw === 'NAN' ? NaN : parseFloat(raw);
          refs.push(v); return v;
        }
        if (t === 's') {
          expect(':'); const len = parseInt(readUntil(':'), 10);
          expect('"');
          if (pos + len > bytes.length) throw new Error('字符串长度 ' + len + ' 超出数据（字节长度按 UTF-8 计算）');
          const v = dec.decode(bytes.subarray(pos, pos + len)); pos += len;
          expect('"'); expect(';'); refs.push(v); return v;
        }
        if (t === 'a' || t === 'O') {
          expect(':'); let className = null;
          if (t === 'O') {
            const len = parseInt(readUntil(':'), 10); expect('"');
            className = dec.decode(bytes.subarray(pos, pos + len)); pos += len; expect('"'); expect(':');
          }
          const count = parseInt(readUntil(':'), 10); expect('{');
          const obj = {}; const slot = refs.length; refs.push(obj);
          for (let i = 0; i < count; i++) {
            const k = parseValue(); const v = parseValue();
            obj[String(k).replace(/^\0[^\0]*\0/, '')] = v; /* 去掉 private/protected 的 \0 前缀 */
          }
          expect('}');
          if (className) { obj['__class'] = className; return obj; }
          const keys = Object.keys(obj);
          if (keys.every((k, i) => k === String(i))) { const arr = keys.map((k) => obj[k]); refs[slot] = arr; return arr; }
          return obj;
        }
        if (t === 'C') { /* Serializable 接口：C:len:"Class":len:{data} */
          expect(':'); const len = parseInt(readUntil(':'), 10); expect('"');
          const className = dec.decode(bytes.subarray(pos, pos + len)); pos += len; expect('"'); expect(':');
          const dlen = parseInt(readUntil(':'), 10); expect('{');
          const data = dec.decode(bytes.subarray(pos, pos + dlen)); pos += dlen; expect('}');
          const v = { __class: className, __data: data }; refs.push(v); return v;
        }
        if (t === 'r' || t === 'R') {
          expect(':'); const idx = parseInt(readUntil(';'), 10);
          if (idx < 1 || idx >= refs.length) throw new Error('引用序号 ' + idx + ' 无效');
          return refs[idx];
        }
        throw new Error('位置 ' + (pos - 1) + ' 出现未知类型 "' + t + '"（支持 N/b/i/d/s/a/O/C/r/R）');
      }
      const value = parseValue();
      if (pos < bytes.length) throw new Error('解析完成后还有 ' + (bytes.length - pos) + ' 字节尾随数据');
      return value;
    }
    function tree(v, indent, seen) {
      indent = indent || ''; seen = seen || new Set();
      if (v === null) return 'null';
      if (typeof v !== 'object') return typeof v === 'string' ? JSON.stringify(v) : String(v);
      if (seen.has(v)) return '(引用 ↑)';
      seen.add(v);
      const entries = Array.isArray(v) ? v.map((x, i) => [i, x]) : Object.keys(v).map((k) => [k, v[k]]);
      if (!entries.length) return Array.isArray(v) ? '[]' : '{}';
      const lines = entries.map(([k, x]) => indent + '  ' + k + ': ' + tree(x, indent + '  ', seen));
      return (Array.isArray(v) ? 'array' : 'object') + ' {\n' + lines.join('\n') + '\n' + indent + '}';
    }
    const inp = T.textarea('粘贴 PHP serialize() 字符串…', 8); inp.value = example;
    const out = outArea(T, 14); const err = T.errorBox();
    const mode = T.seg([['json', 'JSON'], ['tree', '树形']], 'json', () => run());
    let parsed;
    function run() {
      err.clear(); parsed = undefined;
      if (!inp.value.trim()) { out.value = ''; return; }
      try {
        parsed = parsePhp(inp.value);
        out.value = mode.get() === 'json'
          ? JSON.stringify(parsed, (k, v) => (typeof v === 'number' && !isFinite(v) ? String(v) : v), 2)
          : tree(parsed);
      } catch (e) { out.value = ''; err.show('解析失败：' + e.message); }
    }
    root.appendChild(toolbar(T, [mode, T.copyBtn(() => out.value),
      T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = example; run(); }),
      T.btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; run(); })]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, 'serialize 字符串', [inp]), pane(T, '解析结果', [out]),
    ]));
    root.appendChild(err.el);
    root.appendChild(T.h('p', { class: 'hint', text: '字符串长度按 UTF-8 字节数解析，中文不会错位；对象显示为带 __class 字段的对象，private/protected 属性名已去掉 \\0 前缀。本工具只解析不执行，切勿把不可信数据喂给 PHP unserialize()。' }));
    T.onInput([inp], run); run();
  };

  /* ================= xmlfmt ================= */
  window.BOX_TOOLS['xmlfmt'] = function (root, T) {
    const example = '<?xml version="1.0" encoding="UTF-8"?><catalog><book id="1" lang="zh"><title>示例书</title><price currency="CNY">59.00</price><tags><tag>技术</tag><tag>入门</tag></tags></book><!-- 注释 --><book id="2"><title>另一本</title><empty/></book></catalog>';
    const inp = T.textarea('粘贴 XML…', 14); inp.value = example;
    const out = outArea(T, 14); const err = T.errorBox(); const meta = T.h('span', { class: 'hint' });
    const mode = T.seg([['pretty', '格式化'], ['min', '压缩']], 'pretty', () => run());
    const indentSel = T.select([['2', '缩进 2 空格'], ['4', '缩进 4 空格'], ['\t', '缩进 Tab']], '2');
    function escAttr(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
    function escText(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function serialize(node, depth, pretty, unit) {
      const pad = pretty ? unit.repeat(depth) : '';
      if (node.nodeType === 3 || node.nodeType === 4) {
        const txt = node.nodeType === 4 ? '<![CDATA[' + node.nodeValue + ']]>' : escText(node.nodeValue);
        return pretty && node.nodeValue.trim() === '' ? '' : txt;
      }
      if (node.nodeType === 8) return pad + '<!--' + node.nodeValue + '-->';
      if (node.nodeType === 7) return pad + '<?' + node.target + (node.data ? ' ' + node.data : '') + '?>';
      if (node.nodeType !== 1) return '';
      const attrs = Array.from(node.attributes).map((a) => ' ' + a.name + '="' + escAttr(a.value) + '"').join('');
      const kids = Array.from(node.childNodes);
      const elemKids = kids.filter((k) => k.nodeType === 1 || k.nodeType === 8);
      if (!kids.length) return pad + '<' + node.nodeName + attrs + '/>';
      if (!elemKids.length) {
        const inner = kids.map((k) => serialize(k, depth + 1, false, unit)).join('');
        return pad + '<' + node.nodeName + attrs + '>' + (pretty ? inner.trim() : inner) + '</' + node.nodeName + '>';
      }
      const inner = kids.map((k) => serialize(k, depth + 1, pretty, unit)).filter(Boolean)
        .join(pretty ? '\n' : '');
      return pad + '<' + node.nodeName + attrs + '>' + (pretty ? '\n' : '') + inner +
        (pretty ? '\n' + pad : '') + '</' + node.nodeName + '>';
    }
    function run() {
      err.clear(); meta.textContent = '';
      const text = inp.value.trim(); if (!text) { out.value = ''; return; }
      const doc = new DOMParser().parseFromString(text, 'text/xml');
      const perr = doc.getElementsByTagName('parsererror')[0];
      if (perr) {
        out.value = '';
        err.show('XML 不合法（标签未闭合/不匹配等）：' + (perr.textContent || '').trim().split('\n').slice(0, 2).join(' '));
        return;
      }
      const pretty = mode.get() === 'pretty';
      const unit = indentSel.value === '\t' ? '\t' : ' '.repeat(parseInt(indentSel.value, 10));
      const parts = [];
      Array.from(doc.childNodes).forEach((n) => {
        if (n.nodeType === 10) parts.push('<!DOCTYPE ' + n.name + '>');
        else { const s = serialize(n, 0, pretty, unit); if (s) parts.push(s); }
      });
      const decl = text.startsWith('<?xml') ? '<?xml version="1.0" encoding="UTF-8"?>' : '';
      out.value = (decl ? decl + (pretty ? '\n' : '') : '') + parts.join(pretty ? '\n' : '');
      const elems = doc.getElementsByTagName('*').length;
      meta.textContent = '✓ 合法 XML · ' + elems + ' 个元素 · ' + out.value.length + ' 字符';
    }
    root.appendChild(toolbar(T, [mode, indentSel, T.copyBtn(() => out.value),
      T.btn('下载 .xml', 'btn-ghost btn-sm', () => out.value ? T.download('formatted.xml', out.value, 'application/xml') : T.toast('没有可下载的内容')),
      T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = example; run(); }), meta]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '输入 XML', [inp]), pane(T, '输出', [out]),
    ]));
    root.appendChild(err.el);
    T.onInput([inp, indentSel], run); run();
  };

  /* ================= loc ================= */
  window.BOX_TOOLS['loc'] = function (root, T) {
    const LANG = {
      js: ['JavaScript', ['//'], [['/*', '*/']]], mjs: ['JavaScript', ['//'], [['/*', '*/']]],
      ts: ['TypeScript', ['//'], [['/*', '*/']]], tsx: ['TypeScript', ['//'], [['/*', '*/']]],
      jsx: ['JavaScript', ['//'], [['/*', '*/']]], java: ['Java', ['//'], [['/*', '*/']]],
      c: ['C', ['//'], [['/*', '*/']]], h: ['C/C++ 头文件', ['//'], [['/*', '*/']]],
      cpp: ['C++', ['//'], [['/*', '*/']]], cs: ['C#', ['//'], [['/*', '*/']]],
      go: ['Go', ['//'], [['/*', '*/']]], rs: ['Rust', ['//'], [['/*', '*/']]],
      php: ['PHP', ['//', '#'], [['/*', '*/']]], swift: ['Swift', ['//'], [['/*', '*/']]],
      kt: ['Kotlin', ['//'], [['/*', '*/']]], scala: ['Scala', ['//'], [['/*', '*/']]],
      py: ['Python', ['#'], [['"""', '"""'], ["'''", "'''"]]],
      rb: ['Ruby', ['#'], [['=begin', '=end']]], sh: ['Shell', ['#'], []],
      bash: ['Shell', ['#'], []], zsh: ['Shell', ['#'], []], pl: ['Perl', ['#'], []],
      yml: ['YAML', ['#'], []], yaml: ['YAML', ['#'], []], toml: ['TOML', ['#'], []],
      ini: ['INI', [';', '#'], []], sql: ['SQL', ['--'], [['/*', '*/']]],
      lua: ['Lua', ['--'], [['--[[', ']]']]], hs: ['Haskell', ['--'], [['{-', '-}']]],
      html: ['HTML', [], [['<!--', '-->']]], xml: ['XML', [], [['<!--', '-->']]],
      css: ['CSS', [], [['/*', '*/']]], scss: ['SCSS', ['//'], [['/*', '*/']]],
      less: ['Less', ['//'], [['/*', '*/']]], md: ['Markdown', [], [['<!--', '-->']]],
      json: ['JSON', [], []], txt: ['纯文本', [], []],
    };
    function analyze(text, ext) {
      const spec = LANG[ext] || ['未知', ['//', '#'], [['/*', '*/']]];
      const lineMarks = spec[1], blocks = spec[2];
      const lines = text === '' ? [] : text.split(/\r?\n/);
      if (lines.length && lines[lines.length - 1] === '' && /\n$/.test(text)) lines.pop();
      let blank = 0, comment = 0, code = 0, inBlock = null;
      lines.forEach((raw) => {
        let line = raw, hasCode = false, hasComment = false;
        while (line.length) {
          if (inBlock) {
            hasComment = true;
            const end = line.indexOf(inBlock[1]);
            if (end < 0) { line = ''; break; }
            line = line.slice(end + inBlock[1].length); inBlock = null; continue;
          }
          const trimmed = line.replace(/^\s+/, '');
          if (!trimmed) break;
          const lm = lineMarks.find((m) => trimmed.startsWith(m));
          if (lm) { hasComment = true; break; }
          const bm = blocks.find((b) => trimmed.startsWith(b[0]));
          if (bm) { hasComment = true; inBlock = bm; line = trimmed.slice(bm[0].length); continue; }
          /* 行内块注释起始（粗略：忽略字符串内的注释符） */
          let cut = -1, cutBlock = null;
          blocks.forEach((b) => { const i = line.indexOf(b[0]); if (i >= 0 && (cut < 0 || i < cut)) { cut = i; cutBlock = b; } });
          lineMarks.forEach((m) => { const i = line.indexOf(' ' + m); if (i >= 0 && (cut < 0 || i < cut)) { cut = i; cutBlock = null; } });
          hasCode = true;
          if (cut < 0) break;
          hasComment = true;
          if (cutBlock) { inBlock = cutBlock; line = line.slice(cut + cutBlock[0].length); }
          else break;
        }
        if (!raw.trim()) blank++;
        else if (hasCode) code++;
        else if (hasComment) comment++;
        else blank++;
      });
      return { lang: spec[0], total: lines.length, blank, comment, code, chars: text.length };
    }
    const example = '// 示例代码\nfunction add(a, b) {\n  /* 返回两数之和 */\n  return a + b; // 行尾注释\n}\n\n/* 多行\n   注释 */\nconsole.log(add(1, 2));';
    const inp = T.textarea('粘贴源码…', 12); inp.value = example;
    const extSel = T.select(Object.keys(LANG).map((k) => [k, LANG[k][0] + ' (.' + k + ')']), 'js');
    const stats = T.h('div', { class: 'stack' }); const filesBox = T.h('div', { class: 'stack' });
    const err = T.errorBox(); let lastReport = '';
    function renderStats(r, title) {
      stats.textContent = '';
      stats.appendChild(T.h('div', { class: 'pane-label', text: title }));
      stats.appendChild(T.statGrid([[r.total, '总行数'], [r.code, '代码行'], [r.comment, '注释行'],
        [r.blank, '空白行'], [r.chars, '字符数'],
        [r.total ? Math.round(r.comment / r.total * 100) + '%' : '0%', '注释率']]));
    }
    function runPaste() {
      filesBox.textContent = '';
      const r = analyze(inp.value, extSel.value);
      renderStats(r, '粘贴内容 · ' + r.lang);
      lastReport = '总行 ' + r.total + '，代码 ' + r.code + '，注释 ' + r.comment + '，空白 ' + r.blank + '，字符 ' + r.chars;
    }
    async function onFiles(files) {
      err.clear();
      try {
        const rows = []; const tot = { total: 0, code: 0, comment: 0, blank: 0, chars: 0 };
        for (const f of files.slice(0, 200)) {
          const text = await f.text();
          const ext = (f.name.split('.').pop() || '').toLowerCase();
          const r = analyze(text, ext);
          rows.push([f.name, r.lang, r.total, r.code, r.comment, r.blank, r.chars]);
          ['total', 'code', 'comment', 'blank', 'chars'].forEach((k) => { tot[k] += r[k]; });
        }
        renderStats(tot, '合计 ' + rows.length + ' 个文件');
        filesBox.textContent = '';
        filesBox.appendChild(table(T, ['文件', '语言', '总行', '代码', '注释', '空白', '字符'], rows));
        lastReport = rows.map((r) => r.join('\t')).join('\n') +
          '\n合计\t\t' + tot.total + '\t' + tot.code + '\t' + tot.comment + '\t' + tot.blank + '\t' + tot.chars;
        if (files.length > 200) err.show('文件超过 200 个，只统计了前 200 个');
      } catch (e) { err.show('读取文件失败：' + e.message); }
    }
    root.appendChild(toolbar(T, [T.field('粘贴内容的语言', extSel), T.copyBtn(() => lastReport, '复制统计'),
      T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = example; extSel.value = 'js'; runPaste(); })]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '粘贴源码', [inp]),
      pane(T, '统计结果', [stats, T.fileDrop('', true, onFiles, '或上传多个源码文件批量统计')]),
    ]));
    root.appendChild(err.el); root.appendChild(filesBox);
    root.appendChild(T.h('p', { class: 'hint', text: '按扩展名识别注释符（//、#、/* */、<!-- --> 等）；代码与行尾注释同行时计为代码行。字符串字面量内的注释符可能造成少量误判。' }));
    T.onInput([inp, extSel], runPaste); runPaste();
  };

  /* ================= ulid ================= */
  window.BOX_TOOLS['ulid'] = function (root, T) {
    const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
    function encodeTime(ms) {
      let out = '', n = ms;
      for (let i = 0; i < 10; i++) { out = ALPHABET[n % 32] + out; n = Math.floor(n / 32); }
      return out;
    }
    function encodeRandom(bytes) { /* 80 bit -> 16 个 Crockford 字符 */
      let bits = 0, value = 0, out = '';
      bytes.forEach((b) => {
        value = (value << 8) | b; bits += 8;
        while (bits >= 5) { bits -= 5; out += ALPHABET[(value >>> bits) & 31]; value &= (1 << bits) - 1; }
      });
      return out;
    }
    function generate(ms) {
      const rnd = new Uint8Array(10); crypto.getRandomValues(rnd);
      return encodeTime(ms == null ? Date.now() : ms) + encodeRandom(rnd);
    }
    function parseUlid(s) {
      const up = s.trim().toUpperCase().replace(/-/g, '');
      if (up.length !== 26) throw new Error('ULID 应为 26 位，当前 ' + up.length + ' 位');
      let ms = 0;
      for (let i = 0; i < 26; i++) {
        const idx = ALPHABET.indexOf(up[i]);
        if (idx < 0) throw new Error('第 ' + (i + 1) + ' 位字符 "' + up[i] + '" 不在 Crockford Base32 字母表内（无 I/L/O/U）');
        if (i < 10) ms = ms * 32 + idx;
      }
      if (up[0] > '7') throw new Error('首字符大于 7，时间戳超出 48 位范围，不是合法 ULID');
      return { ulid: up, ms, random: up.slice(10) };
    }
    const count = T.input('number', '数量', '10'); count.min = '1'; count.max = '1000';
    const out = outArea(T, 12); const err = T.errorBox();
    const parseInp = T.input('text', '粘贴一个 ULID 解析时间戳，如 01ARZ3NDEKTSV4RRFFQ69G5FAV');
    const parseOut = T.h('div', { class: 'stack' });
    function gen() {
      err.clear();
      const n = Math.max(1, Math.min(1000, parseInt(count.value, 10) || 1));
      const base = Date.now(); const list = [];
      for (let i = 0; i < n; i++) list.push(generate(base));
      list.sort(); out.value = list.join('\n');
    }
    function parse() {
      parseOut.textContent = '';
      if (!parseInp.value.trim()) return;
      try {
        const p = parseUlid(parseInp.value);
        parseOut.appendChild(T.kvTable([
          ['ULID', p.ulid], ['时间戳（毫秒）', String(p.ms)],
          ['生成时间', new Date(p.ms).toLocaleString('zh-CN') + '（' + new Date(p.ms).toISOString() + '）'],
          ['随机段', p.random],
        ]));
      } catch (e) { parseOut.appendChild(T.h('div', { class: 'error', text: e.message })); }
    }
    root.appendChild(toolbar(T, [T.field('批量数量', count),
      T.btn('生成 ULID', 'btn-primary btn-sm', gen), T.copyBtn(() => out.value),
      T.btn('下载 .txt', 'btn-ghost btn-sm', () => out.value ? T.download('ulids.txt', out.value) : T.toast('先生成'))]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '生成结果（字典序即时间序）', [out]),
      pane(T, '解析 ULID', [T.field('ULID', parseInp), parseOut]),
    ]));
    root.appendChild(err.el);
    root.appendChild(T.h('p', { class: 'hint', text: 'ULID = 48 位毫秒时间戳 + 80 位随机，Crockford Base32 编码 26 位，可直接按字符串排序，与 UUID 相比更适合做数据库主键。' }));
    T.onInput([parseInp], parse); gen();
  };

  /* ================= jwtsign ================= */
  window.BOX_TOOLS['jwtsign'] = function (root, T) {
    const algSel = T.select([['HS256', 'HS256（HMAC）'], ['HS384', 'HS384（HMAC）'], ['HS512', 'HS512（HMAC）'],
      ['RS256', 'RS256（RSA）'], ['PS256', 'PS256（RSA-PSS）'], ['ES256', 'ES256（ECDSA P-256）'],
      ['ES384', 'ES384（ECDSA P-384）'], ['EdDSA', 'EdDSA（Ed25519）']], 'HS256');
    const payload = T.textarea('Payload JSON…', 8);
    payload.value = JSON.stringify({ sub: '1234567890', name: '张三', admin: true,
      iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 }, null, 2);
    const secret = T.input('text', 'HMAC 密钥（HS 系列）', 'your-256-bit-secret');
    const kid = T.input('text', 'kid（可选）', '');
    const out = outArea(T, 6); const pubOut = outArea(T, 8); const err = T.errorBox();
    const meta = T.h('span', { class: 'hint' });
    let keyPair = null, keyAlg = '';
    const HASH = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512', RS256: 'SHA-256', PS256: 'SHA-256', ES256: 'SHA-256', ES384: 'SHA-384' };
    function keyGenParams(alg) {
      if (alg === 'RS256') return { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
      if (alg === 'PS256') return { name: 'RSA-PSS', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
      if (alg === 'ES256') return { name: 'ECDSA', namedCurve: 'P-256' };
      if (alg === 'ES384') return { name: 'ECDSA', namedCurve: 'P-384' };
      if (alg === 'EdDSA') return { name: 'Ed25519' };
      return null;
    }
    async function ensureKeys(alg) {
      if (keyPair && keyAlg === alg) return keyPair;
      const params = keyGenParams(alg);
      keyPair = await crypto.subtle.generateKey(params, true, ['sign', 'verify']);
      keyAlg = alg;
      const spki = await crypto.subtle.exportKey('spki', keyPair.publicKey);
      pubOut.value = pemEncode('PUBLIC KEY', spki);
      return keyPair;
    }
    async function sign() {
      err.clear(); meta.textContent = '';
      const alg = algSel.value;
      let claims;
      try { claims = JSON.parse(payload.value); }
      catch (e) { err.show('Payload 不是合法 JSON：' + e.message); return; }
      const header = { alg, typ: 'JWT' };
      if (kid.value.trim()) header.kid = kid.value.trim();
      const signingInput = b64urlText(JSON.stringify(header)) + '.' + b64urlText(JSON.stringify(claims));
      const data = new TextEncoder().encode(signingInput);
      try {
        let sig;
        if (alg.startsWith('HS')) {
          if (!secret.value) { err.show('请填写 HMAC 密钥'); return; }
          const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret.value),
            { name: 'HMAC', hash: HASH[alg] }, false, ['sign']);
          sig = await crypto.subtle.sign('HMAC', key, data);
          pubOut.value = '（HS 系列为对称密钥，无公钥；验签方需持有同一密钥）';
        } else {
          meta.textContent = '正在生成演示密钥对…';
          const pair = await ensureKeys(alg);
          const signParams = alg === 'PS256' ? { name: 'RSA-PSS', saltLength: 32 }
            : alg.startsWith('ES') ? { name: 'ECDSA', hash: HASH[alg] }
            : alg === 'EdDSA' ? { name: 'Ed25519' } : { name: 'RSASSA-PKCS1-v1_5' };
          sig = await crypto.subtle.sign(signParams, pair.privateKey, data);
        }
        out.value = signingInput + '.' + b64urlBytes(new Uint8Array(sig));
        meta.textContent = '✓ 已签发 · ' + alg + ' · ' + out.value.length + ' 字符';
      } catch (e) {
        err.show('签发失败：' + e.message + (alg === 'EdDSA' ? '（当前浏览器可能不支持 WebCrypto Ed25519）' : ''));
      }
    }
    algSel.addEventListener('change', () => { keyPair = null; pubOut.value = ''; });
    root.appendChild(toolbar(T, [T.btn('签发 JWT', 'btn-primary btn-sm', sign), T.copyBtn(() => out.value, '复制 JWT'), meta]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '签发参数', [T.field('算法', algSel), T.field('Payload（JSON）', payload),
        T.field('HMAC 密钥（仅 HS 系列）', secret), T.field('kid（可选）', kid)]),
      pane(T, '结果', [T.h('div', { class: 'pane-label', text: 'JWT' }), out,
        T.h('div', { class: 'pane-label', text: '演示公钥 PEM（RS/PS/ES/EdDSA 自动生成）' }), pubOut,
        T.copyBtn(() => pubOut.value, '复制公钥')]),
    ]));
    root.appendChild(err.el);
    root.appendChild(T.h('p', { class: 'hint', text: '非对称算法的密钥对在浏览器本地现场生成、仅供演示联调，私钥不导出；生产环境请用服务端保管的正式密钥签发。' }));
    sign();
  };

  /* ================= htmlpreview ================= */
  window.BOX_TOOLS['htmlpreview'] = function (root, T) {
    const htmlInp = T.textarea('HTML 片段…', 8);
    htmlInp.value = '<main class="card">\n  <h1>你好，世界</h1>\n  <p>在左侧改代码，右侧实时预览。</p>\n  <button id="btn">点我计数</button>\n  <p>已点击 <b id="n">0</b> 次</p>\n</main>';
    const cssInp = T.textarea('CSS…', 8);
    cssInp.value = 'body{font-family:system-ui,sans-serif;background:#f4f5f3;margin:0;padding:24px}\n.card{background:#fff;border:1px solid #d4d4d4;border-radius:14px;padding:24px;max-width:480px;margin:auto}\nbutton{background:#111;color:#d4ff33;border:0;border-radius:999px;padding:8px 18px;cursor:pointer}';
    const jsInp = T.textarea('JavaScript…', 6);
    jsInp.value = "let n = 0;\ndocument.getElementById('btn').onclick = () => {\n  document.getElementById('n').textContent = ++n;\n};";
    const frame = T.h('iframe', { title: 'HTML 预览', sandbox: 'allow-scripts allow-modals' });
    frame.style.cssText = 'width:100%;height:480px;border:1px solid var(--line,#d4d4d4);border-radius:14px;background:#fff;display:block;margin:auto';
    const widthSeg = T.seg([['100%', '全宽'], ['768px', '平板 768'], ['375px', '手机 375']], '100%',
      (v) => { frame.style.width = v; });
    function run() {
      const css = cssInp.value.replace(/<\/style/gi, '<\\/style');
      const js = jsInp.value.replace(/<\/script/gi, '<\\/script');
      frame.srcdoc = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width,initial-scale=1"><style>' + css +
        '</style></head><body>' + htmlInp.value + '<script>' + js + '</' + 'script></body></html>';
    }
    const combined = () => '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>预览页</title>\n<style>\n' +
      cssInp.value + '\n</style>\n</head>\n<body>\n' + htmlInp.value + '\n<script>\n' + jsInp.value +
      '\n</' + 'script>\n</body>\n</html>';
    root.appendChild(toolbar(T, [widthSeg, T.btn('刷新预览', 'btn-primary btn-sm', run),
      T.copyBtn(combined, '复制完整 HTML'),
      T.btn('下载 .html', 'btn-ghost btn-sm', () => T.download('preview.html', combined(), 'text/html'))]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '代码', [T.h('div', { class: 'pane-label', text: 'HTML' }), htmlInp,
        T.h('div', { class: 'pane-label', text: 'CSS' }), cssInp,
        T.h('div', { class: 'pane-label', text: 'JavaScript' }), jsInp]),
      pane(T, '实时预览（沙箱 iframe）', [frame]),
    ]));
    root.appendChild(T.h('p', { class: 'hint', text: '预览运行在 sandbox iframe 中（仅允许脚本与弹窗，不给 allow-same-origin），预览代码无法访问本站的 Cookie 与 localStorage。' }));
    T.onInput([htmlInp, cssInp, jsInp], run); run();
  };

  /* ================= dockercompose ================= */
  window.BOX_TOOLS['dockercompose'] = function (root, T) {
    const example = 'docker run -d --name web \\\n  -p 8080:80 -p 8443:443 \\\n  -v ./html:/usr/share/nginx/html:ro \\\n  -e TZ=Asia/Shanghai -e NGINX_HOST=example.com \\\n  --network frontend --restart unless-stopped \\\n  --memory 512m --cpus 1.5 \\\n  --health-cmd "curl -f http://localhost/ || exit 1" \\\n  --health-interval 30s --health-retries 3 \\\n  nginx:1.27-alpine nginx -g "daemon off;"';
    const inp = T.textarea('粘贴 docker run 命令（支持多行续行与引号）…', 10); inp.value = example;
    const out = outArea(T, 16); const err = T.errorBox(); const warnBox = T.h('div', { class: 'stack' });
    const svcName = T.input('text', '服务名（默认取 --name 或镜像名）', '');
    const FLAG_OPTS = { d: 'detach', i: 'interactive', t: 'tty', P: 'publishAll' };
    function parseDockerRun(words) {
      if (words[0] === 'sudo') words.shift();
      if (words[0] !== 'docker') throw new Error('命令应以 docker run 开头');
      words.shift();
      if (words[0] === 'container') words.shift();
      if (words[0] !== 'run') throw new Error('只支持 docker run 命令转换');
      words.shift();
      const svc = { ports: [], volumes: [], environment: [], env_file: [], networks: [], expose: [],
        labels: [], cap_add: [], cap_drop: [], devices: [], dns: [], extra_hosts: [], tmpfs: [],
        sysctls: {}, ulimits: {}, logging: null, healthcheck: null, deploy: null };
      const warnings = []; let image = '', command = [];
      const VALUE_OPTS = {
        name: 'container_name', p: 'ports', publish: 'ports', v: 'volumes', volume: 'volumes',
        e: 'environment', env: 'environment', 'env-file': 'env_file', network: 'networks', net: 'networks',
        restart: 'restart', expose: 'expose', l: 'labels', label: 'labels', 'cap-add': 'cap_add',
        'cap-drop': 'cap_drop', device: 'devices', dns: 'dns', 'add-host': 'extra_hosts',
        hostname: 'hostname', u: 'user', user: 'user', w: 'working_dir', workdir: 'working_dir',
        entrypoint: 'entrypoint', platform: 'platform', pull: 'pull_policy', m: 'mem_limit', memory: 'mem_limit',
        cpus: 'cpus', 'memory-swap': 'memswap_limit', 'stop-timeout': 'stop_grace_period',
        'stop-signal': 'stop_signal', 'log-driver': 'log_driver', 'log-opt': 'log_opt',
        'health-cmd': 'health_cmd', 'health-interval': 'health_interval', 'health-timeout': 'health_timeout',
        'health-retries': 'health_retries', 'health-start-period': 'health_start_period',
        mount: 'mount', tmpfs: 'tmpfs', sysctl: 'sysctl', ulimit: 'ulimit', gpus: 'gpus',
        'network-alias': 'network_alias', ip: 'ipv4_address', mac: 'mac_address', runtime: 'runtime',
        'cgroup-parent': 'cgroup_parent', 'cpu-shares': 'cpu_shares', 'pids-limit': 'pids_limit',
      };
      const BOOL_OPTS = { d: 'detach', detach: 'detach', i: 'interactive', interactive: 'interactive',
        t: 'tty', tty: 'tty', rm: 'rm', privileged: 'privileged', 'read-only': 'read_only',
        init: 'init', P: 'publish_all', 'publish-all': 'publish_all' };
      let i = 0;
      while (i < words.length) {
        const w = words[i];
        if (image) { command = words.slice(i); break; }
        if (w === '--') { i++; continue; }
        if (!w.startsWith('-') || w === '-') { image = w; i++; continue; }
        let name, inlineVal = null;
        if (w.startsWith('--')) {
          const eq = w.indexOf('=');
          name = eq >= 0 ? w.slice(2, eq) : w.slice(2);
          if (eq >= 0) inlineVal = w.slice(eq + 1);
        } else {
          const short = w.slice(1);
          if (/^[ditP]+$/.test(short)) { short.split('').forEach((c) => { svc[FLAG_OPTS[c]] = true; }); i++; continue; }
          name = short[0];
          if (short.length > 1) inlineVal = short.slice(1).replace(/^=/, '');
        }
        if (BOOL_OPTS[name] && inlineVal === null) { svc[BOOL_OPTS[name]] = true; i++; continue; }
        if (!(name in VALUE_OPTS)) {
          warnings.push('未识别的选项 --' + name + ' 已忽略，请手动核对');
          i++; continue;
        }
        const val = inlineVal !== null ? inlineVal : words[++i];
        if (val === undefined) throw new Error('选项 -' + name + ' 缺少参数值');
        const key = VALUE_OPTS[name];
        if (Array.isArray(svc[key])) svc[key].push(val);
        else if (key === 'mount') {
          const parts = {}; val.split(',').forEach((p) => { const eq = p.indexOf('='); if (eq > 0) parts[p.slice(0, eq)] = p.slice(eq + 1); else parts[p] = true; });
          const src = parts.source || parts.src || '', dst = parts.target || parts.dst || parts.destination || '';
          svc.volumes.push(src + ':' + dst + (parts.readonly || parts.ro ? ':ro' : ''));
        } else if (key === 'sysctl') { const eq = val.indexOf('='); svc.sysctls[val.slice(0, eq)] = val.slice(eq + 1); }
        else if (key === 'ulimit') {
          const eq = val.indexOf('='); const range = val.slice(eq + 1).split(':');
          svc.ulimits[val.slice(0, eq)] = range.length > 1 ? { soft: range[0], hard: range[1] } : range[0];
        } else svc[key] = val;
        i++;
      }
      if (!image) throw new Error('未找到镜像名，请检查命令');
      svc.image = image; svc.command = command;
      if (svc.rm) warnings.push('--rm 在 compose 中无对应项，已忽略（可用 docker compose run --rm）');
      if (svc.detach) warnings.push('-d 后台运行在 compose 中由 up -d 控制，无需写入文件');
      if (svc.publish_all) warnings.push('-P 随机发布所有 EXPOSE 端口，compose 需逐个写明 ports');
      return { svc, warnings };
    }
    function toYaml(svc, nameOverride) {
      const base = (svc.container_name || svc.image.split('/').pop().split(':')[0] || 'app')
        .replace(/[^a-zA-Z0-9_-]/g, '-');
      const name = (nameOverride || base).trim() || 'app';
      const L = ['services:', '  ' + name + ':'];
      const put = (k, v) => L.push('    ' + k + ': ' + yamlScalar(v));
      const putList = (k, arr) => { if (arr && arr.length) { L.push('    ' + k + ':'); arr.forEach((x) => L.push('      - ' + yamlScalar(x))); } };
      put('image', svc.image);
      if (svc.container_name) put('container_name', svc.container_name);
      if (svc.hostname) put('hostname', svc.hostname);
      if (svc.user) put('user', svc.user);
      if (svc.working_dir) put('working_dir', svc.working_dir);
      if (svc.entrypoint) { L.push('    entrypoint:'); shellWords(svc.entrypoint).forEach((x) => L.push('      - ' + yamlScalar(x))); }
      if (svc.command && svc.command.length) { L.push('    command:'); svc.command.forEach((x) => L.push('      - ' + yamlScalar(x))); }
      putList('ports', svc.ports); putList('expose', svc.expose); putList('volumes', svc.volumes);
      putList('environment', svc.environment); putList('env_file', svc.env_file);
      putList('labels', svc.labels); putList('cap_add', svc.cap_add); putList('cap_drop', svc.cap_drop);
      putList('devices', svc.devices); putList('dns', svc.dns); putList('extra_hosts', svc.extra_hosts);
      putList('tmpfs', svc.tmpfs);
      if (svc.networks.length) putList('networks', svc.networks);
      if (svc.restart) put('restart', svc.restart);
      if (svc.privileged) L.push('    privileged: true');
      if (svc.read_only) L.push('    read_only: true');
      if (svc.init) L.push('    init: true');
      if (svc.stdin_open || svc.interactive) L.push('    stdin_open: true');
      if (svc.tty) L.push('    tty: true');
      if (svc.platform) put('platform', svc.platform);
      if (svc.pull_policy) put('pull_policy', svc.pull_policy);
      if (svc.runtime) put('runtime', svc.runtime);
      if (svc.mac_address) put('mac_address', svc.mac_address);
      if (svc.stop_signal) put('stop_signal', svc.stop_signal);
      if (svc.stop_grace_period) put('stop_grace_period', svc.stop_grace_period + 's');
      if (svc.mem_limit) put('mem_limit', svc.mem_limit);
      if (svc.memswap_limit) put('memswap_limit', svc.memswap_limit);
      if (svc.cpus) put('cpus', svc.cpus);
      if (svc.cpu_shares) put('cpu_shares', svc.cpu_shares);
      if (svc.pids_limit) put('pids_limit', svc.pids_limit);
      if (Object.keys(svc.sysctls).length) {
        L.push('    sysctls:');
        Object.keys(svc.sysctls).forEach((k) => L.push('      ' + k + ': ' + yamlScalar(svc.sysctls[k])));
      }
      if (Object.keys(svc.ulimits).length) {
        L.push('    ulimits:');
        Object.keys(svc.ulimits).forEach((k) => {
          const v = svc.ulimits[k];
          if (typeof v === 'object') L.push('      ' + k + ':', '        soft: ' + v.soft, '        hard: ' + v.hard);
          else L.push('      ' + k + ': ' + v);
        });
      }
      if (svc.log_driver || svc.log_opt) {
        L.push('    logging:');
        if (svc.log_driver) L.push('      driver: ' + yamlScalar(svc.log_driver));
        if (svc.log_opt) {
          const eq = svc.log_opt.indexOf('=');
          L.push('      options:', '        ' + svc.log_opt.slice(0, eq) + ': ' + yamlScalar(svc.log_opt.slice(eq + 1)));
        }
      }
      if (svc.health_cmd) {
        L.push('    healthcheck:', '      test: ["CMD-SHELL", ' + JSON.stringify(svc.health_cmd) + ']');
        if (svc.health_interval) L.push('      interval: ' + svc.health_interval);
        if (svc.health_timeout) L.push('      timeout: ' + svc.health_timeout);
        if (svc.health_retries) L.push('      retries: ' + svc.health_retries);
        if (svc.health_start_period) L.push('      start_period: ' + svc.health_start_period);
      }
      if (svc.gpus) {
        L.push('    deploy:', '      resources:', '        reservations:', '          devices:',
          '            - driver: nvidia', '              count: ' + (svc.gpus === 'all' ? 'all' : svc.gpus),
          '              capabilities: [gpu]');
      }
      if (svc.networks.length) {
        L.push('', 'networks:');
        svc.networks.forEach((n) => { if (n !== 'host' && n !== 'none' && n !== 'bridge') L.push('  ' + n + ':', '    external: true'); });
      }
      return L.join('\n') + '\n';
    }
    function run() {
      err.clear(); warnBox.textContent = '';
      if (!inp.value.trim()) { out.value = ''; return; }
      try {
        const { svc, warnings } = parseDockerRun(shellWords(inp.value));
        out.value = toYaml(svc, svcName.value);
        warnings.forEach((w) => warnBox.appendChild(T.h('div', { class: 'hint', text: '⚠ ' + w })));
      } catch (e) { out.value = ''; err.show('解析失败：' + e.message); }
    }
    root.appendChild(toolbar(T, [T.field('服务名', svcName), T.copyBtn(() => out.value),
      T.btn('下载 docker-compose.yml', 'btn-ghost btn-sm', () => out.value ? T.download('docker-compose.yml', out.value, 'text/yaml') : T.toast('先输入命令')),
      T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = example; run(); })]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, 'docker run 命令', [inp]), pane(T, 'docker-compose.yml', [out]),
    ]));
    root.appendChild(err.el); root.appendChild(warnBox);
    T.onInput([inp, svcName], run); run();
  };

  /* ================= curl2code ================= */
  window.BOX_TOOLS['curl2code'] = function (root, T) {
    const example = 'curl -X POST "https://api.example.com/v1/users?page=1" \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer TOKEN" \\\n  -d \'{"name":"张三","age":28}\'';
    const inp = T.textarea('粘贴 cURL 命令…', 8); inp.value = example;
    const out = outArea(T, 16); const err = T.errorBox(); const warnBox = T.h('div', { class: 'stack' });
    const lang = T.seg([['python', 'Python requests'], ['fetch', 'JS fetch'], ['axios', 'Node axios'],
      ['go', 'Go'], ['php', 'PHP'], ['java', 'Java 11']], 'python', () => run());
    function parseCurl(words) {
      if (words[0] !== 'curl') throw new Error('命令应以 curl 开头');
      words.shift();
      const req = { method: '', url: '', headers: [], data: null, form: [], user: '', cookie: '', insecure: false };
      const warnings = [];
      const VALUE = { X: 'method', request: 'method', H: 'header', header: 'header', d: 'data', data: 'data',
        'data-raw': 'data', 'data-binary': 'data', 'data-ascii': 'data', 'data-urlencode': 'urlencode',
        json: 'json', F: 'form', form: 'form', u: 'user', user: 'user', b: 'cookie', cookie: 'cookie',
        A: 'ua', 'user-agent': 'ua', e: 'referer', referer: 'referer', url: 'url', o: 'output', output: 'output' };
      let getFlag = false, i = 0;
      while (i < words.length) {
        const w = words[i];
        if (!w.startsWith('-')) { if (!req.url) req.url = w; else warnings.push('多余参数 "' + w + '" 已忽略'); i++; continue; }
        let name, inlineVal = null;
        if (w.startsWith('--')) {
          const eq = w.indexOf('='); name = eq >= 0 ? w.slice(2, eq) : w.slice(2);
          if (eq >= 0) inlineVal = w.slice(eq + 1);
        } else { name = w.slice(1, 2); if (w.length > 2) inlineVal = w.slice(2).replace(/^=/, ''); }
        if (name === 'G' || name === 'get') { getFlag = true; i++; continue; }
        if (name === 'k' || name === 'insecure') { req.insecure = true; i++; continue; }
        if (['s', 'S', 'v', 'i', 'I', 'L', 'compressed', 'silent', 'verbose', 'location', 'fail'].includes(name)) { i++; continue; }
        if (!(name in VALUE)) { warnings.push('未识别的选项 -' + name + ' 已忽略'); i++; continue; }
        const val = inlineVal !== null ? inlineVal : words[++i];
        if (val === undefined) throw new Error('选项 -' + name + ' 缺少参数值');
        const kind = VALUE[name];
        if (kind === 'method') req.method = val.toUpperCase();
        else if (kind === 'header') {
          const c = val.indexOf(':');
          if (c > 0) req.headers.push([val.slice(0, c).trim(), val.slice(c + 1).trim()]);
          else warnings.push('请求头格式异常已忽略：' + val);
        } else if (kind === 'data' || kind === 'json') {
          req.data = req.data === null ? val : req.data + '&' + val;
          if (kind === 'json' && !req.headers.some((h) => h[0].toLowerCase() === 'content-type'))
            req.headers.push(['Content-Type', 'application/json']);
        } else if (kind === 'urlencode') req.data = req.data === null ? val : req.data + '&' + val;
        else if (kind === 'form') req.form.push(val);
        else if (kind === 'user') req.user = val;
        else if (kind === 'cookie') req.cookie = val;
        else if (kind === 'ua') req.headers.push(['User-Agent', val]);
        else if (kind === 'referer') req.headers.push(['Referer', val]);
        else if (kind === 'url') req.url = val;
        else if (kind === 'output') warnings.push('-o 输出文件选项在代码中未体现，请自行保存响应');
        i++;
      }
      if (!req.url) throw new Error('未找到请求 URL');
      if (getFlag && req.data) { req.url += (req.url.includes('?') ? '&' : '?') + req.data; req.data = null; }
      if (!req.method) req.method = (req.data !== null || req.form.length) ? 'POST' : 'GET';
      if (req.user) {
        const basic = btoa(unescape(encodeURIComponent(req.user)));
        req.headers.push(['Authorization', 'Basic ' + basic]);
      }
      if (req.cookie) req.headers.push(['Cookie', req.cookie]);
      if (req.insecure) warnings.push('-k 跳过证书校验：生成代码默认仍校验，注释里标注了关闭方法（不建议生产使用）');
      return { req, warnings };
    }
    const q = (s) => JSON.stringify(String(s));
    function genPython(r) {
      const L = ['import requests', ''];
      if (r.headers.length) { L.push('headers = {'); r.headers.forEach(([k, v]) => L.push('    ' + q(k) + ': ' + q(v) + ',')); L.push('}', ''); }
      let bodyArg = '';
      if (r.form.length) {
        L.push('files = {');
        r.form.forEach((f) => { const eq = f.indexOf('='); L.push('    ' + q(f.slice(0, eq)) + ': (None, ' + q(f.slice(eq + 1)) + '),'); });
        L.push('}', ''); bodyArg = ', files=files';
      } else if (r.data !== null) {
        let isJson = false; try { JSON.parse(r.data); isJson = true; } catch (e) {}
        if (isJson) { L.push('json_data = ' + JSON.stringify(JSON.parse(r.data), null, 4).replace(/: true/g, ': True').replace(/: false/g, ': False').replace(/: null/g, ': None'), ''); bodyArg = ', json=json_data'; }
        else { L.push('data = ' + q(r.data), ''); bodyArg = ', data=data'; }
      }
      L.push('response = requests.' + r.method.toLowerCase() + '(' + q(r.url) +
        (r.headers.length ? ', headers=headers' : '') + bodyArg + (r.insecure ? ', verify=False  # -k：跳过证书校验' : '') + ')');
      L.push('print(response.status_code)', 'print(response.text)');
      return L.join('\n');
    }
    function genFetch(r) {
      const L = ['const response = await fetch(' + q(r.url) + ', {', '  method: ' + q(r.method) + ','];
      if (r.headers.length) { L.push('  headers: {'); r.headers.forEach(([k, v]) => L.push('    ' + q(k) + ': ' + q(v) + ',')); L.push('  },'); }
      if (r.form.length) {
        L.push('  body: (() => { const fd = new FormData();');
        r.form.forEach((f) => { const eq = f.indexOf('='); L.push('    fd.append(' + q(f.slice(0, eq)) + ', ' + q(f.slice(eq + 1)) + ');'); });
        L.push('    return fd; })(),');
      } else if (r.data !== null) L.push('  body: ' + q(r.data) + ',');
      L.push('});', 'console.log(response.status);', 'console.log(await response.text());');
      if (r.insecure) L.unshift('// 注意：浏览器 fetch 无法跳过证书校验（原命令带 -k）');
      return L.join('\n');
    }
    function genAxios(r) {
      const L = ["const axios = require('axios');", '', 'const config = {',
        '  method: ' + q(r.method.toLowerCase()) + ',', '  url: ' + q(r.url) + ','];
      if (r.headers.length) { L.push('  headers: {'); r.headers.forEach(([k, v]) => L.push('    ' + q(k) + ': ' + q(v) + ',')); L.push('  },'); }
      if (r.data !== null) {
        let isJson = false; try { JSON.parse(r.data); isJson = true; } catch (e) {}
        L.push('  data: ' + (isJson ? JSON.stringify(JSON.parse(r.data), null, 2).replace(/\n/g, '\n  ') : q(r.data)) + ',');
      }
      if (r.form.length) L.push('  // multipart 表单请改用 form-data 包构造 data');
      if (r.insecure) L.push('  // httpsAgent: new (require("https").Agent)({ rejectUnauthorized: false }), // -k');
      L.push('};', '', 'axios(config).then(res => console.log(res.status, res.data))',
        '  .catch(err => console.error(err.response?.status, err.message));');
      return L.join('\n');
    }
    function genGo(r) {
      const L = ['package main', '', 'import (', '\t"fmt"', '\t"io"', '\t"net/http"'];
      if (r.data !== null) L.push('\t"strings"');
      L.push(')', '', 'func main() {');
      if (r.data !== null) L.push('\tbody := strings.NewReader(' + q(r.data) + ')');
      L.push('\treq, err := http.NewRequest(' + q(r.method) + ', ' + q(r.url) + ', ' + (r.data !== null ? 'body' : 'nil') + ')',
        '\tif err != nil { panic(err) }');
      r.headers.forEach(([k, v]) => L.push('\treq.Header.Set(' + q(k) + ', ' + q(v) + ')'));
      if (r.form.length) L.push('\t// multipart 表单请用 mime/multipart 构造 body');
      if (r.insecure) L.push('\t// -k 跳过校验：client.Transport = &http.Transport{TLSClientConfig: &tls.Config{InsecureSkipVerify: true}}');
      L.push('\tresp, err := http.DefaultClient.Do(req)', '\tif err != nil { panic(err) }',
        '\tdefer resp.Body.Close()', '\tdata, _ := io.ReadAll(resp.Body)',
        '\tfmt.Println(resp.Status)', '\tfmt.Println(string(data))', '}');
      return L.join('\n');
    }
    function genPhp(r) {
      const sq = (s) => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
      const L = ['<?php', '$ch = curl_init(' + sq(r.url) + ');', 'curl_setopt_array($ch, [',
        '    CURLOPT_RETURNTRANSFER => true,',
        '    CURLOPT_CUSTOMREQUEST => ' + sq(r.method) + ','];
      if (r.headers.length) {
        L.push('    CURLOPT_HTTPHEADER => [');
        r.headers.forEach(([k, v]) => L.push('        ' + sq(k + ': ' + v) + ','));
        L.push('    ],');
      }
      if (r.form.length) {
        L.push('    CURLOPT_POSTFIELDS => [');
        r.form.forEach((f) => { const eq = f.indexOf('='); L.push('        ' + sq(f.slice(0, eq)) + ' => ' + sq(f.slice(eq + 1)) + ','); });
        L.push('    ],');
      } else if (r.data !== null) L.push('    CURLOPT_POSTFIELDS => ' + sq(r.data) + ',');
      if (r.insecure) L.push('    CURLOPT_SSL_VERIFYPEER => false, // -k：跳过证书校验');
      L.push(']);', '$response = curl_exec($ch);',
        'echo curl_getinfo($ch, CURLINFO_RESPONSE_CODE), PHP_EOL;',
        'echo $response, PHP_EOL;', 'curl_close($ch);');
      return L.join('\n');
    }
    function genJava(r) {
      const L = ['import java.net.URI;', 'import java.net.http.*;', '', 'var client = HttpClient.newHttpClient();',
        'var request = HttpRequest.newBuilder()', '    .uri(URI.create(' + q(r.url) + '))'];
      r.headers.forEach(([k, v]) => L.push('    .header(' + q(k) + ', ' + q(v) + ')'));
      if (r.data !== null) L.push('    .method(' + q(r.method) + ', HttpRequest.BodyPublishers.ofString(' + q(r.data) + '))');
      else if (r.method === 'GET') L.push('    .GET()');
      else L.push('    .method(' + q(r.method) + ', HttpRequest.BodyPublishers.noBody())');
      if (r.form.length) L.push('    // multipart 表单需自行构造 BodyPublisher');
      L.push('    .build();', '',
        'var response = client.send(request, HttpResponse.BodyHandlers.ofString());',
        'System.out.println(response.statusCode());', 'System.out.println(response.body());');
      if (r.insecure) L.unshift('// 注意：Java HttpClient 默认校验证书，原命令带 -k 需自定义 SSLContext');
      return L.join('\n');
    }
    const GENS = { python: genPython, fetch: genFetch, axios: genAxios, go: genGo, php: genPhp, java: genJava };
    function run() {
      err.clear(); warnBox.textContent = '';
      if (!inp.value.trim()) { out.value = ''; return; }
      try {
        const { req, warnings } = parseCurl(shellWords(inp.value));
        out.value = GENS[lang.get()](req);
        warnings.forEach((w) => warnBox.appendChild(T.h('div', { class: 'hint', text: '⚠ ' + w })));
      } catch (e) { out.value = ''; err.show('解析失败：' + e.message); }
    }
    root.appendChild(toolbar(T, [lang, T.copyBtn(() => out.value),
      T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = example; run(); })]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, 'cURL 命令', [inp]), pane(T, '生成代码', [out]),
    ]));
    root.appendChild(err.el); root.appendChild(warnBox);
    T.onInput([inp], run); run();
  };

  /* ================= openapi ================= */
  window.BOX_TOOLS['openapi'] = function (root, T) {
    const example = JSON.stringify({
      openapi: '3.0.3', info: { title: '示例 API', version: '1.0.0' },
      servers: [{ url: 'https://api.example.com/v1' }],
      paths: {
        '/users': {
          get: { tags: ['用户'], summary: '用户列表', parameters: [
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }],
            responses: { 200: { description: '成功' } } },
          post: { tags: ['用户'], summary: '创建用户',
            requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' },
              example: { name: '张三', age: 28 } } } },
            responses: { 201: { description: '已创建' }, 400: { description: '参数错误' } } },
        },
        '/users/{id}': {
          get: { tags: ['用户'], summary: '用户详情', parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
            responses: { 200: { description: '成功' }, 404: { description: '不存在' } } },
          delete: { tags: ['用户'], summary: '删除用户', parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
            responses: { 204: { description: '已删除' } } },
        },
        '/health': { get: { tags: ['系统'], summary: '健康检查', responses: { 200: { description: '正常' } } } },
      },
    }, null, 2);
    const inp = T.textarea('粘贴 OpenAPI 3.x / Swagger 2.0 的 JSON…', 14); inp.value = example;
    const baseInp = T.input('text', 'Base URL（默认取 servers[0] / host）', '');
    const search = T.input('text', '搜索路径 / 摘要…', '');
    const listBox = T.h('div', { class: 'stack' }); const err = T.errorBox();
    const meta = T.h('span', { class: 'hint' });
    function schemaType(s) {
      if (!s) return '—';
      if (s.$ref) return s.$ref.split('/').pop();
      if (s.type === 'array') return 'array<' + schemaType(s.items) + '>';
      return (s.type || 'object') + (s.format ? '(' + s.format + ')' : '');
    }
    function exampleOf(schema, content) {
      if (content && content.example !== undefined) return content.example;
      if (!schema) return undefined;
      if (schema.example !== undefined) return schema.example;
      if (schema.default !== undefined) return schema.default;
      if (schema.$ref) return undefined;
      if (schema.type === 'object' && schema.properties) {
        const o = {}; Object.keys(schema.properties).forEach((k) => { o[k] = exampleOf(schema.properties[k]); });
        return o;
      }
      if (schema.type === 'array') return [exampleOf(schema.items)];
      return { string: 'string', integer: 1, number: 1.5, boolean: true }[schema.type];
    }
    function curlFor(base, method, path, op, pathParams) {
      let url = base.replace(/\/$/, '') + path;
      const params = (pathParams || []).concat(op.parameters || []);
      params.filter((p) => p.in === 'path').forEach((p) => {
        url = url.replace('{' + p.name + '}', String(exampleOf(p.schema) != null ? exampleOf(p.schema) : '1'));
      });
      const qs = params.filter((p) => p.in === 'query')
        .map((p) => p.name + '=' + encodeURIComponent(exampleOf(p.schema) != null ? exampleOf(p.schema) : ''));
      if (qs.length) url += '?' + qs.join('&');
      const L = ['curl -X ' + method.toUpperCase() + ' "' + url + '"'];
      params.filter((p) => p.in === 'header').forEach((p) => L.push('  -H "' + p.name + ': <value>"'));
      const rb = op.requestBody && op.requestBody.content;
      if (rb) {
        const ct = Object.keys(rb)[0];
        L.push('  -H "Content-Type: ' + ct + '"');
        const ex = exampleOf(rb[ct].schema, rb[ct]);
        if (ex !== undefined) L.push("  -d '" + (typeof ex === 'string' ? ex : JSON.stringify(ex)) + "'");
      } else if (op.parameters) {
        const bodyParam = op.parameters.find((p) => p.in === 'body');
        if (bodyParam) {
          L.push('  -H "Content-Type: application/json"');
          const ex = exampleOf(bodyParam.schema);
          if (ex !== undefined) L.push("  -d '" + JSON.stringify(ex) + "'");
        }
      }
      return L.join(' \\\n');
    }
    function run() {
      err.clear(); listBox.textContent = ''; meta.textContent = '';
      const text = inp.value.trim(); if (!text) return;
      if (!text.startsWith('{')) {
        err.show('当前只支持 JSON 格式：YAML 请先用「YAML ↔ JSON」工具转成 JSON 再粘贴');
        return;
      }
      let spec;
      try { spec = JSON.parse(text); }
      catch (e) { err.show('JSON 解析失败：' + e.message); return; }
      if (!spec.paths) { err.show('未找到 paths 字段，不是有效的 OpenAPI / Swagger 文档'); return; }
      const isV2 = !!spec.swagger;
      let base = baseInp.value.trim();
      if (!base) {
        if (spec.servers && spec.servers[0]) base = spec.servers[0].url || '';
        else if (spec.host) base = (spec.schemes && spec.schemes[0] ? spec.schemes[0] : 'https') + '://' + spec.host + (spec.basePath || '');
        else base = 'https://api.example.com';
      }
      const kw = search.value.trim().toLowerCase();
      const groups = {}; let total = 0;
      Object.keys(spec.paths).forEach((path) => {
        const item = spec.paths[path] || {};
        ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'].forEach((method) => {
          const op = item[method]; if (!op) return;
          const tag = (op.tags && op.tags[0]) || '未分组';
          const hay = (method + ' ' + path + ' ' + (op.summary || '') + ' ' + tag).toLowerCase();
          if (kw && !hay.includes(kw)) return;
          (groups[tag] = groups[tag] || []).push({ method, path, op, pathParams: item.parameters });
          total++;
        });
      });
      meta.textContent = (spec.info ? spec.info.title + ' ' + (spec.info.version || '') + ' · ' : '') +
        (isV2 ? 'Swagger 2.0' : 'OpenAPI ' + (spec.openapi || '3.x')) + ' · 共 ' + total + ' 个接口 · Base: ' + base;
      if (!total) { listBox.appendChild(T.h('div', { class: 'hint', text: '没有匹配的接口' })); return; }
      Object.keys(groups).forEach((tag) => {
        listBox.appendChild(T.h('div', { class: 'pane-label', text: tag + '（' + groups[tag].length + '）' }));
        groups[tag].forEach(({ method, path, op, pathParams }) => {
          const params = (pathParams || []).concat(op.parameters || []);
          const rows = params.map((p) => [p.name, p.in, schemaType(p.schema || p),
            p.required ? '必填' : '可选', p.description || '']);
          const resp = op.responses ? Object.keys(op.responses).map((code) =>
            code + ' ' + ((op.responses[code] || {}).description || '')).join('；') : '—';
          const curl = curlFor(base, method, path, op, pathParams);
          const detail = T.h('div', { class: 'stack', hidden: true }, [
            rows.length ? table(T, ['参数', '位置', '类型', '必填', '说明'], rows)
              : T.h('div', { class: 'hint', text: '无参数' }),
            T.h('div', { class: 'hint', text: '响应：' + resp }),
            T.h('div', { class: 'result', text: curl }),
            T.copyBtn(() => curl, '复制 cURL'),
          ]);
          const head = T.h('div', { class: 'row wrap' }, [
            T.h('span', { class: 'chip', text: method.toUpperCase() }),
            T.h('b', { text: path }),
            T.h('span', { class: 'hint', text: op.summary || op.operationId || '' }),
            T.btn('详情 / cURL', 'btn-ghost btn-sm', () => { detail.hidden = !detail.hidden; }),
          ]);
          listBox.appendChild(T.h('div', { class: 'pane stack' }, [head, detail]));
        });
      });
    }
    root.appendChild(toolbar(T, [T.field('Base URL', baseInp), T.field('搜索', search),
      T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = example; run(); }), meta]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, 'OpenAPI / Swagger JSON', [inp]),
      pane(T, '接口列表（按 tag 分组）', [listBox]),
    ]));
    root.appendChild(err.el);
    T.onInput([inp, baseInp, search], run); run();
  };

  /* ================= sqldialect ================= */
  window.BOX_TOOLS['sqldialect'] = function (root, T) {
    const NAMES = { mysql: 'MySQL', pg: 'PostgreSQL', sqlite: 'SQLite' };
    const example = 'CREATE TABLE `users` (\n  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,\n  `name` VARCHAR(64) NOT NULL DEFAULT \'\',\n  `active` TINYINT(1) NOT NULL DEFAULT 1,\n  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n  PRIMARY KEY (`id`)\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\nSELECT `id`, IFNULL(`name`, \'匿名\') AS n, NOW() AS ts\nFROM `users` WHERE `active` = 1 LIMIT 10, 20;';
    const inp = T.textarea('粘贴 SQL…', 12); inp.value = example;
    const out = outArea(T, 12); const err = T.errorBox(); const notesBox = T.h('div', { class: 'stack' });
    const fromSel = T.select(Object.keys(NAMES).map((k) => [k, NAMES[k]]), 'mysql');
    const toSel = T.select(Object.keys(NAMES).map((k) => [k, NAMES[k]]), 'pg');
    function convert(sql, from, to) {
      const notes = []; let s = sql;
      const rep = (re, fn, note) => {
        if (re.test(s)) { s = s.replace(re, fn); if (note) notes.push(note); }
      };
      if (from === to) return { sql: s, notes: ['源与目标方言相同，未做转换'] };
      /* 标识符引号 */
      if (from === 'mysql' && to !== 'mysql') rep(/`([^`]+)`/g, '"$1"', '反引号标识符已改为双引号');
      if (to === 'mysql') rep(/"([A-Za-z_][A-Za-z0-9_]*)"/g, '`$1`', '双引号标识符已改为反引号（注意字符串字面量请用单引号）');
      /* 自增主键 */
      if (to === 'pg') {
        rep(/\b(?:BIGINT|INT|INTEGER|SMALLINT)(?:\s+UNSIGNED)?(?:\s+NOT\s+NULL)?\s+AUTO_INCREMENT\b/gi,
          (m) => (/BIGINT/i.test(m) ? 'BIGSERIAL' : 'SERIAL'), 'AUTO_INCREMENT 已改为 SERIAL/BIGSERIAL（注意原 PRIMARY KEY 约束保留）');
        rep(/\bINTEGER\s+PRIMARY\s+KEY\s+AUTOINCREMENT\b/gi, 'SERIAL PRIMARY KEY', 'SQLite 自增主键已改为 SERIAL');
      }
      if (to === 'sqlite') {
        rep(/\b(?:BIGINT|INT|INTEGER)(?:\s+UNSIGNED)?(?:\s+NOT\s+NULL)?\s+AUTO_INCREMENT\b/gi,
          'INTEGER PRIMARY KEY AUTOINCREMENT', 'AUTO_INCREMENT 已改为 INTEGER PRIMARY KEY AUTOINCREMENT（若下方还有 PRIMARY KEY(id) 需手动删除）');
        rep(/\bBIGSERIAL\b/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT', 'BIGSERIAL 已改为 SQLite 自增主键');
        rep(/\bSERIAL\b/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT', 'SERIAL 已改为 SQLite 自增主键');
      }
      if (to === 'mysql') {
        rep(/\bBIGSERIAL\b/gi, 'BIGINT NOT NULL AUTO_INCREMENT', 'BIGSERIAL 已改为 BIGINT AUTO_INCREMENT');
        rep(/\bSERIAL\b/gi, 'INT NOT NULL AUTO_INCREMENT', 'SERIAL 已改为 INT AUTO_INCREMENT');
        rep(/\bINTEGER\s+PRIMARY\s+KEY\s+AUTOINCREMENT\b/gi, 'INT NOT NULL AUTO_INCREMENT PRIMARY KEY', 'SQLite 自增主键已改为 AUTO_INCREMENT');
      }
      /* 类型 */
      if (to !== 'mysql') {
        rep(/\bTINYINT\s*\(\s*1\s*\)/gi, 'BOOLEAN', 'TINYINT(1) 已改为 BOOLEAN（默认值 1/0 请改 TRUE/FALSE）');
        rep(/\bDATETIME\b/gi, to === 'pg' ? 'TIMESTAMP' : 'TEXT', 'DATETIME 已改为 ' + (to === 'pg' ? 'TIMESTAMP' : 'TEXT（SQLite 无日期类型）'));
        rep(/\b(?:INT|BIGINT|SMALLINT)\s+UNSIGNED\b/gi, (m) => m.replace(/\s+UNSIGNED/i, ''),
          'UNSIGNED 已去掉（' + NAMES[to] + ' 无无符号整数，注意取值范围）');
        rep(/\bLONGTEXT\b/gi, 'TEXT', 'LONGTEXT 已改为 TEXT');
        rep(/\bMEDIUMTEXT\b/gi, 'TEXT', 'MEDIUMTEXT 已改为 TEXT');
        rep(/\)\s*ENGINE\s*=\s*\w+[^;]*/gi, ')', 'ENGINE/CHARSET 等表选项已删除');
        rep(/\s+COMMENT\s+'[^']*'/gi, '', '列 COMMENT 已删除（PG 可用 COMMENT ON COLUMN 单独写）');
        rep(/\bON\s+UPDATE\s+CURRENT_TIMESTAMP\b/gi, '', 'ON UPDATE CURRENT_TIMESTAMP 已删除（需改用触发器）');
      } else {
        rep(/\bBOOLEAN\b/gi, 'TINYINT(1)', 'BOOLEAN 已改为 TINYINT(1)');
        rep(/\bTIMESTAMP(?:TZ)?\b/gi, 'DATETIME', 'TIMESTAMP 已改为 DATETIME（时区语义丢失，请确认）');
        rep(/\bJSONB\b/gi, 'JSON', 'JSONB 已改为 JSON');
        rep(/\bUUID\b/gi, 'CHAR(36)', 'UUID 类型已改为 CHAR(36)');
        rep(/\bTEXT\[\]/gi, 'JSON', '数组类型 TEXT[] 已改为 JSON（语义不同，需人工确认）');
      }
      if (to === 'sqlite') {
        rep(/\bVARCHAR\s*\(\s*\d+\s*\)/gi, 'TEXT', 'VARCHAR(n) 已改为 TEXT（SQLite 不强制长度）');
        rep(/\bDECIMAL\s*\(\s*\d+\s*,\s*\d+\s*\)/gi, 'NUMERIC', 'DECIMAL 已改为 NUMERIC');
      }
      /* 函数 */
      if (from === 'mysql') {
        rep(/\bNOW\s*\(\s*\)/gi, 'CURRENT_TIMESTAMP', 'NOW() 已改为 CURRENT_TIMESTAMP');
        rep(/\bIFNULL\s*\(/gi, 'COALESCE(', 'IFNULL 已改为 COALESCE');
        rep(/\bUUID\s*\(\s*\)/gi, to === 'pg' ? 'gen_random_uuid()' : "lower(hex(randomblob(16)))",
          'UUID() 已替换（SQLite 方案仅生成 32 位十六进制串，无连字符）');
        rep(/\bCONCAT\s*\(([^()]*)\)/gi, (m, args) => args.split(',').map((x) => x.trim()).join(' || '),
          'CONCAT(a,b) 已改为 a || b（嵌套/含括号参数需人工核对）');
        rep(/\bDATE_FORMAT\s*\(\s*([^,]+),\s*'%Y-%m-%d'\s*\)/gi,
          to === 'pg' ? "to_char($1, 'YYYY-MM-DD')" : "strftime('%Y-%m-%d', $1)", 'DATE_FORMAT 常见格式已转换');
        if (/\bDATE_FORMAT\b/i.test(s)) notes.push('仍有 DATE_FORMAT 未转换：格式串需逐个改写（%Y→YYYY、%m→MM 等）');
        rep(/\bINSERT\s+IGNORE\b/gi, to === 'pg' ? 'INSERT' : 'INSERT OR IGNORE',
          to === 'pg' ? 'INSERT IGNORE 已改为 INSERT，PG 需在末尾加 ON CONFLICT DO NOTHING' : 'INSERT IGNORE 已改为 INSERT OR IGNORE');
        if (/\bON\s+DUPLICATE\s+KEY\s+UPDATE\b/i.test(s))
          notes.push('ON DUPLICATE KEY UPDATE 需手动改：PG/SQLite 用 ON CONFLICT (唯一列) DO UPDATE SET col = EXCLUDED.col');
        rep(/\bREPLACE\s+INTO\b/gi, 'INSERT OR REPLACE INTO', 'REPLACE INTO 已改为 INSERT OR REPLACE INTO');
      }
      if (to === 'mysql') {
        rep(/\bgen_random_uuid\s*\(\s*\)/gi, 'UUID()', 'gen_random_uuid() 已改为 UUID()');
        rep(/\bCOALESCE\s*\(/gi, 'COALESCE(', null);
        if (/\|\|/.test(s)) notes.push('|| 在 MySQL 默认是逻辑或，字符串拼接请改 CONCAT()（或开启 PIPES_AS_CONCAT）');
        rep(/\bINSERT\s+OR\s+IGNORE\b/gi, 'INSERT IGNORE', 'INSERT OR IGNORE 已改为 INSERT IGNORE');
        rep(/\bINSERT\s+OR\s+REPLACE\b/gi, 'REPLACE', 'INSERT OR REPLACE 已改为 REPLACE');
        if (/\bON\s+CONFLICT\b/i.test(s)) notes.push('ON CONFLICT 需手动改：MySQL 用 ON DUPLICATE KEY UPDATE col = VALUES(col)');
        rep(/\bRETURNING\b[^;]*/gi, '', 'RETURNING 子句已删除（MySQL 不支持，需另行 SELECT）');
        rep(/\bILIKE\b/gi, 'LIKE', 'ILIKE 已改为 LIKE（MySQL 默认排序规则通常不区分大小写）');
        rep(/::[A-Za-z_][A-Za-z0-9_]*(?:\[\])?/g, '', '::类型 强制转换已删除，请改 CAST(x AS 类型)');
      }
      if (from === 'pg' && to === 'sqlite') {
        rep(/\bILIKE\b/gi, 'LIKE', 'ILIKE 已改为 LIKE');
        rep(/::[A-Za-z_][A-Za-z0-9_]*(?:\[\])?/g, '', '::类型 强制转换已删除，请改 CAST(x AS 类型)');
        if (/\bRETURNING\b/i.test(s)) notes.push('SQLite 3.35+ 支持 RETURNING，旧版本需删除');
      }
      /* LIMIT 偏移写法 */
      if (from === 'mysql' && to !== 'mysql') {
        rep(/\bLIMIT\s+(\d+)\s*,\s*(\d+)/gi, 'LIMIT $2 OFFSET $1', 'LIMIT offset,count 已改为 LIMIT count OFFSET offset');
      }
      if (to === 'mysql') {
        rep(/\bLIMIT\s+(\d+)\s+OFFSET\s+(\d+)/gi, 'LIMIT $2, $1', 'LIMIT count OFFSET offset 已改为 LIMIT offset, count');
      }
      /* 布尔字面量提示 */
      if (to !== 'mysql' && /=\s*[01]\b/.test(s)) notes.push('与 1/0 比较的布尔列在 PG 需改 TRUE/FALSE；SQLite 可保留 1/0');
      if (/\bREGEXP\b/i.test(s)) notes.push('REGEXP 语法各方言不同（PG 用 ~，SQLite 需自定义函数），请人工改写');
      if (!notes.length) notes.push('未检测到需要转换的常见差异，请仍逐句核对');
      return { sql: s, notes };
    }
    function run() {
      err.clear(); notesBox.textContent = '';
      if (!inp.value.trim()) { out.value = ''; return; }
      try {
        const { sql, notes } = convert(inp.value, fromSel.value, toSel.value);
        out.value = sql;
        notesBox.appendChild(T.h('div', { class: 'pane-label', text: '转换说明与人工确认项' }));
        notes.forEach((n) => notesBox.appendChild(T.h('div', { class: 'hint', text: '• ' + n })));
      } catch (e) { out.value = ''; err.show('转换失败：' + e.message); }
    }
    root.appendChild(toolbar(T, [T.field('源方言', fromSel),
      T.btn('⇄ 互换', 'btn-ghost btn-sm', () => {
        const a = fromSel.value; fromSel.value = toSel.value; toSel.value = a;
        if (out.value) inp.value = out.value; run();
      }),
      T.field('目标方言', toSel), T.copyBtn(() => out.value),
      T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = example; fromSel.value = 'mysql'; toSel.value = 'pg'; run(); })]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '输入 SQL', [inp]), pane(T, '转换结果', [out]),
    ]));
    root.appendChild(err.el); root.appendChild(notesBox);
    root.appendChild(T.h('p', { class: 'hint', text: '规则转换覆盖标识符引号、自增主键、常见类型与函数、LIMIT 写法等高频差异，不是完整语义转换；上线前请在目标数据库实际执行验证。' }));
    T.onInput([inp, fromSel, toSel], run); run();
  };
})();
