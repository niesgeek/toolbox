/* Misc tools: web / safe / design / ref / fun. Own implementation, no external resources. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};
  const R = window.BOX_TOOLS;

  /* ---------- shared helpers ---------- */
  // Unbiased secure random integer in [0, n)
  function randBelow(n) {
    if (n <= 1) return 0;
    const limit = Math.floor(0x100000000 / n) * n;
    const buf = new Uint32Array(1);
    let x;
    do { crypto.getRandomValues(buf); x = buf[0]; } while (x >= limit);
    return x % n;
  }
  const pick = (s) => s[randBelow(s.length)];
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = randBelow(i + 1);
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const num = (el, fallback) => {
    const v = parseFloat(el.value);
    return isFinite(v) ? v : fallback;
  };

  function pane(T, label, children) {
    return T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: label })].concat(children));
  }
  function outArea(T, rows) {
    const ta = T.textarea('结果…', rows || 10);
    ta.readOnly = true;
    ta.classList.add('textarea-mono');
    return ta;
  }
  function linesOf(ta) {
    return ta.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  }

  /* ---------- color math (shared by color / palette / contrast) ---------- */
  function hexToRgb(hex) {
    let s = String(hex || '').trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(s)) s = s.split('').map((c) => c + c).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
    return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16) };
  }
  const toHex2 = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  const rgbToHex = (c) => '#' + toHex2(c.r) + toHex2(c.g) + toHex2(c.b);
  function rgbToHsl(c) {
    const r = c.r / 255, g = c.g / 255, b = c.b / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d) {
      if (mx === r) h = ((g - b) / d) % 6;
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    const l = (mx + mn) / 2;
    const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    return { h, s: s * 100, l: l * 100 };
  }
  function rgbToHsv(c) {
    const r = c.r / 255, g = c.g / 255, b = c.b / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d) {
      if (mx === r) h = ((g - b) / d) % 6;
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    return { h, s: mx ? (d / mx) * 100 : 0, v: mx * 100 };
  }
  function hueToRgb(h, s, l, isHsv) {
    h = ((h % 360) + 360) % 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
    const c = isHsv ? l * s : (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = isHsv ? l - c : l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
  }
  const hslToRgb = (h, s, l) => hueToRgb(h, s, l, false);
  const hsvToRgb = (h, s, v) => hueToRgb(h, s, v, true);
  function luminance(c) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }

  /* ================= 1. robots.txt 生成 ================= */
  R['robots'] = function (root, T) {
    const ua = T.input('text', '* 或 Googlebot', '*');
    const allow = T.textarea('每行一条，如 /', 4); allow.value = '/';
    const disallow = T.textarea('每行一条，如 /admin/', 4); disallow.value = '/admin/\n/private/';
    const sitemap = T.input('url', 'https://example.com/sitemap.xml', 'https://example.com/sitemap.xml');
    const delay = T.input('number', '秒，可留空', '');
    delay.min = '0'; delay.step = '1';
    const out = outArea(T, 12);
    const err = T.errorBox();

    function run() {
      err.clear();
      const agents = ua.value.split(',').map((s) => s.trim()).filter(Boolean);
      if (!agents.length) { err.show('请填写 User-agent，全部爬虫填 *'); out.value = ''; return; }
      const norm = (p) => (p.startsWith('/') || p.startsWith('*') ? p : '/' + p);
      const L = [];
      agents.forEach((a, i) => {
        if (i) L.push('');
        L.push('User-agent: ' + a);
        linesOf(allow).forEach((p) => L.push('Allow: ' + norm(p)));
        linesOf(disallow).forEach((p) => L.push('Disallow: ' + norm(p)));
        if (!linesOf(allow).length && !linesOf(disallow).length) L.push('Disallow:');
        const d = delay.value.trim();
        if (d !== '') {
          const n = parseFloat(d);
          if (!isFinite(n) || n < 0) { err.show('Crawl-delay 需为不小于 0 的数字（秒）'); }
          else L.push('Crawl-delay: ' + n);
        }
      });
      const sm = sitemap.value.trim();
      if (sm) {
        if (!/^https?:\/\//i.test(sm)) err.show('Sitemap 应填写完整网址（以 https:// 开头）');
        else { L.push('', 'Sitemap: ' + sm); }
      }
      out.value = L.join('\n') + '\n';
    }
    T.onInput([ua, allow, disallow, sitemap, delay], run);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => out.value),
        T.btn('下载 robots.txt', 'btn-ghost btn-sm', () =>
          out.value ? T.download('robots.txt', out.value) : T.toast('没有可下载的内容')),
      ]),
      T.h('span', { class: 'hint', text: '把生成的文件放到网站根目录 /robots.txt' }),
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '爬虫规则', [
        T.field('User-agent（多个用逗号分隔）', ua, '* 表示所有爬虫'),
        T.field('Allow 允许路径（每行一条）', allow),
        T.field('Disallow 禁止路径（每行一条）', disallow, '支持 * 通配与 $ 结尾，如 /*.pdf$'),
        T.field('Sitemap 地址', sitemap),
        T.field('Crawl-delay 抓取延迟（秒）', delay, '部分爬虫不识别此项，可留空'),
      ]),
      pane(T, '生成的 robots.txt', [out]),
    ]));
    root.appendChild(err.el);
    run();
  };

  /* ================= 2. Meta / SEO 标签生成 ================= */
  R['meta'] = function (root, T) {
    const title = T.input('text', '页面标题', '我的网站 — 一句话介绍');
    const desc = T.textarea('页面描述，概括页面内容', 3);
    desc.value = '这是一个示例页面描述，用一两句话说清这个页面提供什么、适合谁，方便搜索引擎与社交分享展示。';
    const keywords = T.input('text', '关键词，逗号分隔', '工具, 在线, 效率');
    const canonical = T.input('url', 'https://example.com/page', 'https://example.com/page');
    const robotsSel = T.select([
      ['index, follow', 'index, follow（允许收录与跟随）'],
      ['noindex, follow', 'noindex, follow（不收录）'],
      ['index, nofollow', 'index, nofollow（不跟随链接）'],
      ['noindex, nofollow', 'noindex, nofollow（都不允许）'],
    ], 'index, follow');
    const ogImage = T.input('url', 'https://example.com/og.png', 'https://example.com/og.png');
    const ogType = T.select(['website', 'article', 'product', 'profile'], 'website');
    const twCard = T.select([
      ['summary_large_image', 'summary_large_image（大图）'],
      ['summary', 'summary（小图）'],
    ], 'summary_large_image');
    const siteName = T.input('text', '站点名称', '我的网站');
    const out = outArea(T, 18);
    const countHint = T.h('div', { class: 'hint' });

    function run() {
      const t = title.value.trim(), d = desc.value.trim();
      const e = T.esc, L = [];
      if (t) L.push('<title>' + e(t) + '</title>');
      if (d) L.push('<meta name="description" content="' + e(d) + '">');
      if (keywords.value.trim()) L.push('<meta name="keywords" content="' + e(keywords.value.trim()) + '">');
      L.push('<meta name="robots" content="' + e(robotsSel.value) + '">');
      if (canonical.value.trim()) L.push('<link rel="canonical" href="' + e(canonical.value.trim()) + '">');
      L.push('', '<!-- Open Graph -->');
      L.push('<meta property="og:type" content="' + e(ogType.value) + '">');
      if (siteName.value.trim()) L.push('<meta property="og:site_name" content="' + e(siteName.value.trim()) + '">');
      if (t) L.push('<meta property="og:title" content="' + e(t) + '">');
      if (d) L.push('<meta property="og:description" content="' + e(d) + '">');
      if (canonical.value.trim()) L.push('<meta property="og:url" content="' + e(canonical.value.trim()) + '">');
      if (ogImage.value.trim()) L.push('<meta property="og:image" content="' + e(ogImage.value.trim()) + '">');
      L.push('', '<!-- Twitter Card -->');
      L.push('<meta name="twitter:card" content="' + e(twCard.value) + '">');
      if (t) L.push('<meta name="twitter:title" content="' + e(t) + '">');
      if (d) L.push('<meta name="twitter:description" content="' + e(d) + '">');
      if (ogImage.value.trim()) L.push('<meta name="twitter:image" content="' + e(ogImage.value.trim()) + '">');
      out.value = L.join('\n');
      const tOk = t.length >= 5 && t.length <= 60;
      const dOk = d.length >= 50 && d.length <= 160;
      countHint.textContent =
        '标题 ' + t.length + ' 字（建议 5–60 字' + (tOk ? '，合适' : '，偏' + (t.length < 5 ? '短' : '长')) + '） · ' +
        '描述 ' + d.length + ' 字（建议 50–160 字' + (dOk ? '，合适' : '，偏' + (d.length < 50 ? '短' : '长')) + '）';
    }
    T.onInput([title, desc, keywords, canonical, robotsSel, ogImage, ogType, twCard, siteName], run);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [T.copyBtn(() => out.value, '复制全部标签')]),
      countHint,
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '页面信息', [
        T.field('标题 title', title),
        T.field('描述 description', desc),
        T.field('关键词 keywords', keywords),
        T.field('规范链接 canonical', canonical),
        T.field('robots', robotsSel),
        T.field('站点名称 og:site_name', siteName),
        T.field('分享图 og:image（建议 1200×630）', ogImage),
        T.field('og:type', ogType),
        T.field('Twitter 卡片类型', twCard),
      ]),
      pane(T, '生成的 HTML 标签（粘贴到 <head> 内）', [out]),
    ]));
    run();
  };

  /* ================= 3. UTM 链接生成 ================= */
  R['utm'] = function (root, T) {
    const KEY = 'box_utm_history_v1';
    const base = T.input('url', 'https://example.com/landing', 'https://example.com/landing');
    const source = T.input('text', '如 google / newsletter', 'newsletter');
    const medium = T.input('text', '如 cpc / email / social', 'email');
    const campaign = T.input('text', '如 spring_sale', 'spring_sale');
    const term = T.input('text', '付费关键词，可选', '');
    const content = T.input('text', '区分同链接不同位置，可选', '');
    const out = outArea(T, 4);
    const err = T.errorBox();
    const histBox = T.h('div', { class: 'stack' });

    function build() {
      err.clear();
      const raw = base.value.trim();
      if (!raw) { out.value = ''; err.show('请填写基础 URL'); return ''; }
      let u;
      try { u = new URL(raw); } catch (e) { out.value = ''; err.show('基础 URL 格式不正确，请填写完整网址（带 https://）'); return ''; }
      if (!/^https?:$/.test(u.protocol)) { out.value = ''; err.show('基础 URL 只支持 http / https'); return ''; }
      [['utm_source', source], ['utm_medium', medium], ['utm_campaign', campaign],
       ['utm_term', term], ['utm_content', content]].forEach(([k, el]) => {
        const v = el.value.trim();
        if (v) u.searchParams.set(k, v); else u.searchParams.delete(k);
      });
      out.value = u.toString();
      return out.value;
    }
    function renderHistory() {
      const list = T.store.get(KEY, []);
      histBox.innerHTML = '';
      if (!list.length) {
        histBox.appendChild(T.h('div', { class: 'hint', text: '暂无历史记录，点「加入历史」保存最近 5 条' }));
        return;
      }
      list.forEach((item) => {
        const row = T.h('div', { class: 'row wrap' }, [
          T.h('span', { class: 'chip', text: item, title: item }),
          T.copyBtn(() => item, '复制'),
        ]);
        histBox.appendChild(row);
      });
    }
    function saveHistory() {
      const v = build();
      if (!v) return;
      let list = T.store.get(KEY, []).filter((x) => x !== v);
      list.unshift(v);
      list = list.slice(0, 5);
      T.store.set(KEY, list);
      renderHistory();
      T.toast('已加入历史');
    }
    T.onInput([base, source, medium, campaign, term, content], build);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => out.value, '复制链接'),
        T.btn('加入历史', 'btn-ghost btn-sm', saveHistory),
        T.btn('清空历史', 'btn-ghost btn-sm', () => { T.store.remove(KEY); renderHistory(); }),
      ]),
      T.h('span', { class: 'hint', text: '历史只保存在本机浏览器，最多 5 条' }),
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '链接参数', [
        T.field('基础 URL', base),
        T.field('utm_source 来源', source),
        T.field('utm_medium 媒介', medium),
        T.field('utm_campaign 活动', campaign),
        T.field('utm_term 关键词（可选）', term),
        T.field('utm_content 内容（可选）', content),
      ]),
      pane(T, '生成的推广链接', [out, T.h('div', { class: 'pane-label', text: '最近历史' }), histBox]),
    ]));
    root.appendChild(err.el);
    build();
    renderHistory();
  };

  /* ================= 4. 密码生成器 ================= */
  R['password'] = function (root, T) {
    const SETS = {
      upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      lower: 'abcdefghijklmnopqrstuvwxyz',
      digit: '0123456789',
      symbol: '!@#$%^&*()-_=+[]{};:,.<>?',
    };
    const AMBIG = /[Il1O0o]/g;
    const lenRange = T.input('range'); lenRange.min = '4'; lenRange.max = '64'; lenRange.value = '16';
    const lenNum = T.input('number'); lenNum.min = '4'; lenNum.max = '64'; lenNum.value = '16';
    const count = T.input('number'); count.min = '1'; count.max = '20'; count.value = '5';
    const cbUpper = T.checkbox('大写字母 A–Z', true);
    const cbLower = T.checkbox('小写字母 a–z', true);
    const cbDigit = T.checkbox('数字 0–9', true);
    const cbSymbol = T.checkbox('符号 !@#$…', true);
    const cbAmbig = T.checkbox('排除易混淆字符（I l 1 O 0 o）', false);
    const list = T.h('div', { class: 'stack' });
    const meta = T.h('span', { class: 'hint' });
    const err = T.errorBox();
    let current = [];

    function activeSets() {
      const pairs = [[cbUpper, SETS.upper], [cbLower, SETS.lower], [cbDigit, SETS.digit], [cbSymbol, SETS.symbol]];
      return pairs.filter(([cb]) => cb.box.checked)
        .map(([, s]) => (cbAmbig.box.checked ? s.replace(AMBIG, '') : s))
        .filter(Boolean);
    }
    function genOne(len, sets, pool) {
      const chars = [];
      // Guarantee at least one char from each selected set when length allows.
      if (len >= sets.length) sets.forEach((s) => chars.push(pick(s)));
      while (chars.length < len) chars.push(pick(pool));
      return shuffle(chars).join('');
    }
    function run() {
      err.clear();
      const len = clamp(Math.round(num(lenNum, 16)), 4, 64);
      const n = clamp(Math.round(num(count, 5)), 1, 20);
      lenNum.value = len; lenRange.value = len; count.value = n;
      const sets = activeSets();
      if (!sets.length) { err.show('请至少勾选一种字符集'); list.innerHTML = ''; current = []; meta.textContent = ''; return; }
      const pool = sets.join('');
      current = Array.from({ length: n }, () => genOne(len, sets, pool));
      list.innerHTML = '';
      current.forEach((pw) => {
        list.appendChild(T.h('div', { class: 'row wrap' }, [
          T.h('code', { class: 'chip', text: pw }),
          T.copyBtn(() => pw, '复制'),
        ]));
      });
      const entropy = Math.round(len * Math.log2(pool.length));
      const level = entropy < 40 ? '弱' : entropy < 60 ? '一般' : entropy < 80 ? '强' : '很强';
      meta.textContent = '字符池 ' + pool.length + ' 个 · 熵约 ' + entropy + ' bit · 强度：' + level + '（安全随机源生成）';
    }
    lenRange.addEventListener('input', () => { lenNum.value = lenRange.value; run(); });
    T.onInput([lenNum, count, cbUpper, cbLower, cbDigit, cbSymbol, cbAmbig], run);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('重新生成', 'btn-primary btn-sm', run),
        T.copyBtn(() => current.join('\n'), '复制全部'),
      ]),
      meta,
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '生成选项', [
        T.field('密码长度（4–64）', T.h('div', { class: 'row' }, [lenRange, lenNum])),
        T.field('生成数量（1–20）', count),
        T.h('div', { class: 'stack' }, [cbUpper, cbLower, cbDigit, cbSymbol, cbAmbig]),
      ]),
      pane(T, '生成的密码', [list]),
    ]));
    root.appendChild(err.el);
    run();
  };

  /* ================= 5. UUID 生成器 ================= */
  R['uuid'] = function (root, T) {
    const count = T.input('number'); count.min = '1'; count.max = '100'; count.value = '5';
    const cbUpper = T.checkbox('大写', false);
    const cbNoHyphen = T.checkbox('去掉横线', false);
    const cbBraces = T.checkbox('加花括号 { }', false);
    const out = outArea(T, 10);
    const meta = T.h('span', { class: 'hint' });

    function uuidV4() {
      if (crypto.randomUUID) return crypto.randomUUID();
      const b = new Uint8Array(16);
      crypto.getRandomValues(b);
      b[6] = (b[6] & 0x0f) | 0x40; // version 4
      b[8] = (b[8] & 0x3f) | 0x80; // variant 10xx
      const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
      return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' +
             hex.slice(16, 20) + '-' + hex.slice(20);
    }
    function fmt(u) {
      let s = u;
      if (cbNoHyphen.box.checked) s = s.replace(/-/g, '');
      if (cbUpper.box.checked) s = s.toUpperCase();
      if (cbBraces.box.checked) s = '{' + s + '}';
      return s;
    }
    function run() {
      const n = clamp(Math.round(num(count, 5)), 1, 100);
      count.value = n;
      out.value = Array.from({ length: n }, () => fmt(uuidV4())).join('\n');
      meta.textContent = '已生成 ' + n + ' 个 UUID v4（安全随机源）';
    }
    T.onInput([count, cbUpper, cbNoHyphen, cbBraces], run);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('重新生成', 'btn-primary btn-sm', run),
        T.copyBtn(() => out.value, '复制全部'),
        T.btn('下载 .txt', 'btn-ghost btn-sm', () =>
          out.value ? T.download('uuids.txt', out.value) : T.toast('没有可下载的内容')),
      ]),
      meta,
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '生成选项', [
        T.field('数量（1–100）', count),
        T.h('div', { class: 'stack' }, [cbUpper, cbNoHyphen, cbBraces]),
      ]),
      pane(T, '生成的 UUID', [out]),
    ]));
    run();
  };

  /* ================= 6. 随机数与随机串 ================= */
  R['random'] = function (root, T) {
    const mode = T.seg([['int', '整数区间'], ['str', '随机字符串'], ['hex', '十六进制密钥']], 'int', () => { paint(); run(); });
    const minEl = T.input('number', '最小值（含）', '1');
    const maxEl = T.input('number', '最大值（含）', '100');
    const cbUnique = T.checkbox('不重复', false);
    const lenEl = T.input('number'); lenEl.min = '1'; lenEl.max = '256'; lenEl.value = '16';
    const charsetSel = T.select([
      ['alnum', '字母 + 数字'],
      ['alpha', '仅字母'],
      ['digit', '仅数字'],
      ['full', '字母 + 数字 + 符号'],
    ], 'alnum');
    const byteEl = T.input('number'); byteEl.min = '1'; byteEl.max = '128'; byteEl.value = '32';
    const count = T.input('number'); count.min = '1'; count.max = '100'; count.value = '5';
    const out = outArea(T, 10);
    const err = T.errorBox();
    const intPane = T.h('div', { class: 'stack' }, [
      T.field('最小值（含）', minEl), T.field('最大值（含）', maxEl), cbUnique,
    ]);
    const strPane = T.h('div', { class: 'stack' }, [
      T.field('字符串长度（1–256）', lenEl), T.field('字符集', charsetSel),
    ]);
    const hexPane = T.h('div', { class: 'stack' }, [
      T.field('字节数（1–128，输出为 2 倍十六进制字符）', byteEl),
    ]);
    function paint() {
      const m = mode.get();
      intPane.hidden = m !== 'int';
      strPane.hidden = m !== 'str';
      hexPane.hidden = m !== 'hex';
    }
    function run() {
      err.clear();
      const n = clamp(Math.round(num(count, 5)), 1, 100);
      count.value = n;
      const m = mode.get();
      const results = [];
      try {
        if (m === 'int') {
          const lo = Math.ceil(num(minEl, 1)), hi = Math.floor(num(maxEl, 100));
          if (hi < lo) throw new Error('最大值不能小于最小值');
          const span = hi - lo + 1;
          if (span > 0x100000000) throw new Error('区间过大，请缩小范围');
          if (cbUnique.box.checked) {
            if (n > span) throw new Error('不重复模式下，数量不能超过区间大小（' + span + '）');
            const seen = new Set();
            while (results.length < n) {
              const v = lo + randBelow(span);
              if (!seen.has(v)) { seen.add(v); results.push(String(v)); }
            }
          } else {
            for (let i = 0; i < n; i++) results.push(String(lo + randBelow(span)));
          }
        } else if (m === 'str') {
          const len = clamp(Math.round(num(lenEl, 16)), 1, 256);
          lenEl.value = len;
          const pools = {
            alnum: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
            alpha: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
            digit: '0123456789',
            full: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+',
          };
          const pool = pools[charsetSel.value];
          for (let i = 0; i < n; i++) {
            let s = '';
            for (let j = 0; j < len; j++) s += pick(pool);
            results.push(s);
          }
        } else {
          const bytes = clamp(Math.round(num(byteEl, 32)), 1, 128);
          byteEl.value = bytes;
          for (let i = 0; i < n; i++) {
            const b = new Uint8Array(bytes);
            crypto.getRandomValues(b);
            results.push(Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''));
          }
        }
      } catch (e) {
        err.show(e.message || String(e));
        out.value = '';
        return;
      }
      out.value = results.join('\n');
    }
    T.onInput([minEl, maxEl, cbUnique, lenEl, charsetSel, byteEl, count], run);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        mode,
        T.btn('重新生成', 'btn-primary btn-sm', run),
        T.copyBtn(() => out.value, '复制全部'),
      ]),
      T.h('span', { class: 'hint', text: '全部使用 crypto 安全随机源' }),
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '参数', [intPane, strPane, hexPane, T.field('生成数量（1–100）', count)]),
      pane(T, '结果', [out]),
    ]));
    root.appendChild(err.el);
    paint();
    run();
  };

  /* ================= 7. AES 加解密 ================= */
  R['aes'] = function (root, T) {
    const mode = T.seg([['enc', '加密'], ['dec', '解密']], 'enc', () => paint());
    const pass = T.input('password', '输入口令', 'demo-password');
    const inp = T.textarea('输入要加密的文本，或粘贴密文解密', 8);
    inp.value = '这是一段示例文本，点「加密」生成自包含密文。';
    const out = outArea(T, 8);
    const err = T.errorBox();
    const inLabel = T.h('div', { class: 'pane-label', text: '明文' });
    const outLabel = T.h('div', { class: 'pane-label', text: '密文（base64）' });
    const runBtn = T.btn('加密', 'btn-primary btn-sm', run);

    function paint() {
      const enc = mode.get() === 'enc';
      inLabel.textContent = enc ? '明文' : '密文（base64）';
      outLabel.textContent = enc ? '密文（base64）' : '明文';
      runBtn.textContent = enc ? '加密' : '解密';
      err.clear();
    }
    const b64encode = (bytes) => {
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      }
      return btoa(s);
    };
    const b64decode = (str) => {
      const bin = atob(str.replace(/\s+/g, ''));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    };
    async function deriveKey(password, salt) {
      const material = await crypto.subtle.importKey(
        'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
        material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    }
    async function run() {
      err.clear();
      const password = pass.value;
      const text = inp.value;
      if (!password) { err.show('请先填写口令'); return; }
      if (!text) { err.show(mode.get() === 'enc' ? '请填写要加密的文本' : '请粘贴要解密的密文'); return; }
      runBtn.disabled = true;
      try {
        if (mode.get() === 'enc') {
          const salt = crypto.getRandomValues(new Uint8Array(16));
          const iv = crypto.getRandomValues(new Uint8Array(12));
          const key = await deriveKey(password, salt);
          const cipher = new Uint8Array(await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)));
          const packed = new Uint8Array(salt.length + iv.length + cipher.length);
          packed.set(salt, 0); packed.set(iv, salt.length); packed.set(cipher, salt.length + iv.length);
          out.value = b64encode(packed);
          T.toast('加密完成');
        } else {
          let packed;
          try { packed = b64decode(text.trim()); }
          catch (e) { throw new Error('密文不是有效的 base64，请检查是否复制完整'); }
          if (packed.length < 16 + 12 + 16) throw new Error('密文太短或已损坏，无法解密');
          const salt = packed.subarray(0, 16);
          const iv = packed.subarray(16, 28);
          const cipher = packed.subarray(28);
          const key = await deriveKey(password, salt);
          let plain;
          try {
            plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
          } catch (e) {
            throw new Error('解密失败：口令不正确，或密文已被改动');
          }
          out.value = new TextDecoder().decode(plain);
          T.toast('解密完成');
        }
      } catch (e) {
        out.value = '';
        err.show(e.message || '操作失败，请重试');
      } finally {
        runBtn.disabled = false;
      }
    }
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        mode, runBtn,
        T.copyBtn(() => out.value),
        T.btn('结果填回输入', 'btn-ghost btn-sm', () => {
          if (!out.value) { T.toast('没有可填回的结果'); return; }
          inp.value = out.value;
          mode.set(mode.get() === 'enc' ? 'dec' : 'enc');
          paint();
        }),
      ]),
      T.h('span', { class: 'hint', text: 'AES-256-GCM · PBKDF2-SHA256 10 万次 · 密文自带盐与 IV' }),
    ]));
    root.appendChild(T.h('div', { class: 'stack' }, [T.field('口令', pass, '口令只在本机派生密钥，不上传；忘掉口令密文无法恢复')]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [inLabel, inp]),
      T.h('div', { class: 'pane' }, [outLabel, out]),
    ]));
    root.appendChild(err.el);
    paint();
    run(); // 打开即给出示例密文
  };

  /* ================= 8. TOTP 动态口令 ================= */
  R['totp'] = function (root, T) {
    const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const secret = T.input('text', 'Base32 密钥，如 JBSWY3DPEHPK3PXP', 'JBSWY3DPEHPK3PXP');
    const digitsSeg = T.seg([['6', '6 位'], ['8', '8 位']], '6', () => tick(true));
    const big = T.h('div', { class: 'big-display', text: '------' });
    const remain = T.h('span', { class: 'hint', text: '' });
    const barWrap = T.h('div');
    barWrap.style.cssText = 'height:8px;border:1px solid var(--line,#ccc);border-radius:999px;overflow:hidden';
    const bar = T.h('div');
    bar.style.cssText = 'height:100%;width:100%;background:var(--acid,#d4ff33);transition:width .25s linear';
    barWrap.appendChild(bar);
    const err = T.errorBox();
    let currentCode = '';
    let lastCounter = -1;

    function base32Decode(str) {
      const clean = String(str).toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '');
      if (!clean) throw new Error('请填写 Base32 密钥');
      let bits = 0, value = 0;
      const bytes = [];
      for (const ch of clean) {
        const idx = B32.indexOf(ch);
        if (idx < 0) throw new Error('密钥含非法字符「' + ch + '」，Base32 只允许 A–Z 与 2–7');
        value = (value << 5) | idx;
        bits += 5;
        if (bits >= 8) {
          bits -= 8;
          bytes.push((value >>> bits) & 0xff);
        }
      }
      if (!bytes.length) throw new Error('密钥太短，无法生成验证码');
      return new Uint8Array(bytes);
    }
    function base32Encode(bytes) {
      let bits = 0, value = 0, out = '';
      for (const b of bytes) {
        value = (value << 8) | b;
        bits += 8;
        while (bits >= 5) {
          bits -= 5;
          out += B32[(value >>> bits) & 31];
        }
      }
      if (bits > 0) out += B32[(value << (5 - bits)) & 31];
      return out;
    }
    async function totpCode(keyBytes, counter, digits) {
      const msg = new ArrayBuffer(8);
      const dv = new DataView(msg);
      dv.setUint32(0, Math.floor(counter / 0x100000000));
      dv.setUint32(4, counter >>> 0);
      const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
      const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg));
      const offset = sig[sig.length - 1] & 0x0f;
      const binary = ((sig[offset] & 0x7f) << 24) | (sig[offset + 1] << 16) |
                     (sig[offset + 2] << 8) | sig[offset + 3];
      return String(binary % Math.pow(10, digits)).padStart(digits, '0');
    }
    async function tick(force) {
      if (!root.isConnected) { clearInterval(timer); return; }
      const now = Date.now() / 1000;
      const counter = Math.floor(now / 30);
      const left = 30 - (now % 30);
      remain.textContent = '剩余 ' + Math.ceil(left) + ' 秒后刷新';
      bar.style.width = (left / 30 * 100) + '%';
      if (!force && counter === lastCounter) return;
      lastCounter = counter;
      err.clear();
      try {
        const keyBytes = base32Decode(secret.value);
        currentCode = await totpCode(keyBytes, counter, parseInt(digitsSeg.get(), 10));
        big.textContent = currentCode;
      } catch (e) {
        currentCode = '';
        big.textContent = '------';
        err.show(e.message || '生成失败');
      }
    }
    const timer = setInterval(() => tick(false), 250);
    T.onInput([secret], () => tick(true));
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        digitsSeg,
        T.btn('生成随机密钥', 'btn-ghost btn-sm', () => {
          secret.value = base32Encode(crypto.getRandomValues(new Uint8Array(20)));
          tick(true);
          T.toast('已生成新密钥，请妥善保存');
        }),
        T.copyBtn(() => currentCode, '复制验证码'),
      ]),
      remain,
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '密钥', [
        T.field('Base32 密钥（容忍空格与小写）', secret, '与验证器 App 里保存的密钥相同；只在本机计算'),
      ]),
      pane(T, '当前验证码（30 秒刷新）', [big, barWrap]),
    ]));
    root.appendChild(err.el);
    tick(true);
  };

  /* ================= 9. 颜色转换器 ================= */
  R['color'] = function (root, T) {
    const picker = T.input('color'); picker.value = '#d4ff33';
    picker.style.width = '72px'; picker.style.height = '44px'; picker.style.padding = '2px';
    const hexIn = T.input('text', '#D4FF33', '#D4FF33');
    const mkNum = (v, max) => { const el = T.input('number'); el.min = '0'; el.max = String(max); el.value = v; return el; };
    const rIn = mkNum(212, 255), gIn = mkNum(255, 255), bIn = mkNum(51, 255);
    const hIn = mkNum(72, 360), sIn = mkNum(100, 100), lIn = mkNum(60, 100);
    const vhIn = mkNum(72, 360), vsIn = mkNum(80, 100), vvIn = mkNum(100, 100);
    const preview = T.h('div');
    preview.style.cssText = 'height:120px;border-radius:14px;border:1px solid var(--line,#ccc);display:flex;align-items:flex-end;padding:10px';
    const previewText = T.h('span', { class: 'chip', text: '#D4FF33' });
    preview.appendChild(previewText);
    const err = T.errorBox();
    const fmtRows = T.h('div', { class: 'stack' });
    let state = { r: 212, g: 255, b: 51 };

    function paint(sourceEl) {
      const c = { r: clamp(Math.round(state.r), 0, 255), g: clamp(Math.round(state.g), 0, 255), b: clamp(Math.round(state.b), 0, 255) };
      state = c;
      const hex = rgbToHex(c);
      const hsl = rgbToHsl(c), hsv = rgbToHsv(c);
      const set = (el, v) => { if (el !== sourceEl && document.activeElement !== el) el.value = v; };
      set(picker, hex.toLowerCase());
      set(hexIn, hex);
      set(rIn, c.r); set(gIn, c.g); set(bIn, c.b);
      set(hIn, Math.round(hsl.h)); set(sIn, Math.round(hsl.s)); set(lIn, Math.round(hsl.l));
      set(vhIn, Math.round(hsv.h)); set(vsIn, Math.round(hsv.s)); set(vvIn, Math.round(hsv.v));
      preview.style.background = hex;
      previewText.textContent = hex;
      const formats = [
        ['HEX', hex],
        ['RGB', 'rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')'],
        ['HSL', 'hsl(' + Math.round(hsl.h) + ', ' + Math.round(hsl.s) + '%, ' + Math.round(hsl.l) + '%)'],
        ['HSV', 'hsv(' + Math.round(hsv.h) + ', ' + Math.round(hsv.s) + '%, ' + Math.round(hsv.v) + '%)'],
      ];
      fmtRows.innerHTML = '';
      formats.forEach(([name, val]) => {
        fmtRows.appendChild(T.h('div', { class: 'row wrap' }, [
          T.h('span', { class: 'chip', text: name }),
          T.h('code', { class: 'chip', text: val }),
          T.copyBtn(() => val, '复制'),
        ]));
      });
    }
    picker.addEventListener('input', () => { const c = hexToRgb(picker.value); if (c) { state = c; err.clear(); paint(picker); } });
    T.onInput([hexIn], () => {
      const c = hexToRgb(hexIn.value);
      if (!c) { err.show('HEX 格式不正确，请输入如 #D4FF33 或 #DF3'); return; }
      err.clear(); state = c; paint(hexIn);
    });
    T.onInput([rIn, gIn, bIn], () => {
      state = { r: clamp(num(rIn, 0), 0, 255), g: clamp(num(gIn, 0), 0, 255), b: clamp(num(bIn, 0), 0, 255) };
      err.clear(); paint(document.activeElement);
    });
    T.onInput([hIn, sIn, lIn], () => {
      state = hslToRgb(num(hIn, 0), clamp(num(sIn, 0), 0, 100), clamp(num(lIn, 0), 0, 100));
      err.clear(); paint(document.activeElement);
    });
    T.onInput([vhIn, vsIn, vvIn], () => {
      state = hsvToRgb(num(vhIn, 0), clamp(num(vsIn, 0), 0, 100), clamp(num(vvIn, 0), 0, 100));
      err.clear(); paint(document.activeElement);
    });
    const triple = (a, b, c) => T.h('div', { class: 'row' }, [a, b, c]);
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '编辑颜色', [
        T.field('取色器 / HEX', T.h('div', { class: 'row' }, [picker, hexIn])),
        T.field('RGB（R / G / B，0–255）', triple(rIn, gIn, bIn)),
        T.field('HSL（H 0–360 / S% / L%）', triple(hIn, sIn, lIn)),
        T.field('HSV（H 0–360 / S% / V%）', triple(vhIn, vsIn, vvIn)),
      ]),
      pane(T, '预览与各格式', [preview, fmtRows]),
    ]));
    root.appendChild(err.el);
    paint(null);
  };

  /* ================= 10. 配色方案生成 ================= */
  R['palette'] = function (root, T) {
    const picker = T.input('color'); picker.value = '#3b82f6';
    picker.style.width = '72px'; picker.style.height = '44px'; picker.style.padding = '2px';
    const hexIn = T.input('text', '#3B82F6', '#3B82F6');
    const err = T.errorBox();
    const groupsBox = T.h('div', { class: 'stack' });

    function swatch(c, label) {
      const hex = rgbToHex(c);
      const dark = luminance(c) < 0.35;
      const el = T.h('button', {
        type: 'button', title: '点击复制 ' + hex,
        style: 'flex:1 1 90px;min-height:84px;border-radius:12px;border:1px solid var(--line,#ccc);' +
               'background:' + hex + ';color:' + (dark ? '#fff' : '#111') + ';cursor:pointer;' +
               'display:flex;flex-direction:column;justify-content:flex-end;align-items:flex-start;padding:8px;gap:2px;font:inherit',
        onclick: () => T.copyText(hex),
      }, [
        T.h('span', { text: label, style: 'font-size:12px;opacity:.85' }),
        T.h('strong', { text: hex }),
      ]);
      return el;
    }
    function group(title, items) {
      return T.h('div', { class: 'stack' }, [
        T.h('div', { class: 'pane-label', text: title }),
        T.h('div', { class: 'row wrap' }, items.map(([c, label]) => swatch(c, label))),
      ]);
    }
    function run() {
      const c = hexToRgb(hexIn.value);
      if (!c) { err.show('主色 HEX 格式不正确，请输入如 #3B82F6'); return; }
      err.clear();
      picker.value = rgbToHex(c).toLowerCase();
      const hsl = rgbToHsl(c);
      const rot = (deg) => hslToRgb(hsl.h + deg, hsl.s, hsl.l);
      const scale = [12, 24, 36, 48, 60, 72, 84].map((l) => [hslToRgb(hsl.h, hsl.s, l), 'L ' + l + '%']);
      groupsBox.innerHTML = '';
      groupsBox.appendChild(group('互补色（色相 +180°）', [[c, '主色'], [rot(180), '互补']]));
      groupsBox.appendChild(group('类似色（色相 ±30°）', [[rot(-30), '-30°'], [c, '主色'], [rot(30), '+30°']]));
      groupsBox.appendChild(group('三角色（色相 +120° / +240°）', [[c, '主色'], [rot(120), '+120°'], [rot(240), '+240°']]));
      groupsBox.appendChild(group('明暗色阶（同色相不同明度）', scale));
    }
    picker.addEventListener('input', () => { hexIn.value = picker.value.toUpperCase(); run(); });
    T.onInput([hexIn], run);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('随机主色', 'btn-ghost btn-sm', () => {
          const c = { r: randBelow(256), g: randBelow(256), b: randBelow(256) };
          hexIn.value = rgbToHex(c);
          run();
        }),
      ]),
      T.h('span', { class: 'hint', text: '点击任意色卡复制 HEX' }),
    ]));
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.field('主色', T.h('div', { class: 'row' }, [picker, hexIn])),
    ]));
    root.appendChild(groupsBox);
    root.appendChild(err.el);
    run();
  };

  /* ================= 11. 对比度检测 ================= */
  R['contrast'] = function (root, T) {
    function colorField(def) {
      const picker = T.input('color'); picker.value = def.toLowerCase();
      picker.style.width = '64px'; picker.style.height = '42px'; picker.style.padding = '2px';
      const hex = T.input('text', def, def);
      return { picker, hex, wrap: T.h('div', { class: 'row' }, [picker, hex]) };
    }
    const fg = colorField('#111111');
    const bg = colorField('#D4FF33');
    const err = T.errorBox();
    const big = T.h('div', { class: 'big-display', text: '-- : 1' });
    const badges = T.h('div', { class: 'row wrap' });
    const preview = T.h('div', null, [
      T.h('div', { text: '大字示例：打开百宝箱，解决小麻烦。', style: 'font-size:26px;font-weight:700' }),
      T.h('div', { text: '普通正文示例：这段文字用来检查前景色与背景色在日常阅读下的可读性。' }),
      T.h('div', { text: 'Small text sample 0123456789', style: 'font-size:13px' }),
    ]);
    preview.style.cssText = 'border-radius:14px;border:1px solid var(--line,#ccc);padding:20px;display:flex;flex-direction:column;gap:8px';

    function badge(label, pass) {
      return T.h('span', {
        class: 'chip',
        text: label + ' ' + (pass ? '✓ 达标' : '✗ 不达标'),
        style: pass ? 'background:var(--acid,#d4ff33);color:#111' : 'opacity:.65',
      });
    }
    function run() {
      const f = hexToRgb(fg.hex.value), b = hexToRgb(bg.hex.value);
      if (!f || !b) { err.show('颜色 HEX 格式不正确，请输入如 #111111'); return; }
      err.clear();
      fg.picker.value = rgbToHex(f).toLowerCase();
      bg.picker.value = rgbToHex(b).toLowerCase();
      const lf = luminance(f), lb = luminance(b);
      const ratio = (Math.max(lf, lb) + 0.05) / (Math.min(lf, lb) + 0.05);
      big.textContent = ratio.toFixed(2) + ' : 1';
      badges.innerHTML = '';
      badges.appendChild(badge('AA 普通文本（≥4.5）', ratio >= 4.5));
      badges.appendChild(badge('AA 大字（≥3）', ratio >= 3));
      badges.appendChild(badge('AAA 普通文本（≥7）', ratio >= 7));
      badges.appendChild(badge('AAA 大字（≥4.5）', ratio >= 4.5));
      preview.style.background = rgbToHex(b);
      preview.style.color = rgbToHex(f);
    }
    [fg, bg].forEach((f) => {
      f.picker.addEventListener('input', () => { f.hex.value = f.picker.value.toUpperCase(); run(); });
      T.onInput([f.hex], run);
    });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('交换前景 / 背景', 'btn-ghost btn-sm', () => {
          const t = fg.hex.value; fg.hex.value = bg.hex.value; bg.hex.value = t; run();
        }),
      ]),
      T.h('span', { class: 'hint', text: '按 WCAG 2.x 相对亮度公式计算' }),
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '颜色', [
        T.field('前景色（文字）', fg.wrap),
        T.field('背景色', bg.wrap),
        T.h('div', { class: 'pane-label', text: '对比度比值' }),
        big,
        badges,
      ]),
      pane(T, '示例预览', [preview]),
    ]));
    root.appendChild(err.el);
    run();
  };

  /* ================= 12. ASCII 码表 ================= */
  R['ascii'] = function (root, T) {
    const CTRL = [
      ['NUL', '空字符'], ['SOH', '标题开始'], ['STX', '正文开始'], ['ETX', '正文结束'],
      ['EOT', '传输结束'], ['ENQ', '询问'], ['ACK', '确认'], ['BEL', '响铃'],
      ['BS', '退格'], ['HT', '水平制表符 Tab'], ['LF', '换行'], ['VT', '垂直制表符'],
      ['FF', '换页'], ['CR', '回车'], ['SO', '移出'], ['SI', '移入'],
      ['DLE', '数据链路转义'], ['DC1', '设备控制 1'], ['DC2', '设备控制 2'], ['DC3', '设备控制 3'],
      ['DC4', '设备控制 4'], ['NAK', '否定确认'], ['SYN', '同步空闲'], ['ETB', '传输块结束'],
      ['CAN', '取消'], ['EM', '介质结束'], ['SUB', '替换'], ['ESC', '转义'],
      ['FS', '文件分隔符'], ['GS', '组分隔符'], ['RS', '记录分隔符'], ['US', '单元分隔符'],
    ];
    function describe(code) {
      if (code < 32) return { ch: CTRL[code][0], desc: '控制字符 · ' + CTRL[code][1], copy: CTRL[code][0] };
      if (code === 32) return { ch: '␣', desc: '空格', copy: ' ' };
      if (code === 127) return { ch: 'DEL', desc: '控制字符 · 删除', copy: 'DEL' };
      const ch = String.fromCharCode(code);
      let kind = '标点符号';
      if (code >= 48 && code <= 57) kind = '数字';
      else if (code >= 65 && code <= 90) kind = '大写字母';
      else if (code >= 97 && code <= 122) kind = '小写字母';
      return { ch, desc: kind, copy: ch };
    }
    const search = T.input('search', '搜索：字符 / 十进制 / 0x十六进制 / 名称，如 A、65、0x41、LF', '');
    const countHint = T.h('span', { class: 'hint' });
    const tbody = T.h('tbody');
    const table = T.h('table', { class: 'kv' }, [
      T.h('thead', {}, T.h('tr', {}, [
        T.h('th', { text: '十进制' }), T.h('th', { text: '十六进制' }),
        T.h('th', { text: '二进制' }), T.h('th', { text: '字符' }), T.h('th', { text: '说明' }),
      ])),
      tbody,
    ]);
    function render() {
      const q = search.value.trim().toLowerCase();
      tbody.innerHTML = '';
      let shown = 0;
      for (let code = 0; code < 128; code++) {
        const d = describe(code);
        const hex = '0x' + code.toString(16).toUpperCase().padStart(2, '0');
        const hay = [String(code), hex.toLowerCase(), code.toString(16), d.ch.toLowerCase(), d.desc].join(' ');
        if (q && !hay.includes(q)) continue;
        shown++;
        const row = T.h('tr', { title: '点击复制', style: 'cursor:pointer' }, [
          T.h('td', { text: String(code) }),
          T.h('td', { text: hex }),
          T.h('td', { text: code.toString(2).padStart(8, '0') }),
          T.h('td', {}, T.h('strong', { text: d.ch })),
          T.h('td', { text: d.desc }),
        ]);
        row.addEventListener('click', () => T.copyText(d.copy));
        tbody.appendChild(row);
      }
      countHint.textContent = '显示 ' + shown + ' / 128 · 点击任意行复制字符（控制字符复制其名称）';
      if (!shown) {
        tbody.appendChild(T.h('tr', {}, T.h('td', { colspan: '5', text: '没有匹配的字符，换个关键词试试' })));
      }
    }
    T.onInput([search], render);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [search]),
      countHint,
    ]));
    root.appendChild(pane(T, 'ASCII 0–127', [table]));
    render();
  };

  /* ================= 13. 键盘键码速查 ================= */
  R['keycodes'] = function (root, T) {
    const big = T.h('div', { class: 'big-display', text: '按下任意键' });
    const detail = T.h('div', { class: 'stack' });
    const history = T.h('div', { class: 'row wrap' });
    const hint = T.h('div', { class: 'hint', text: '在此页面按下键盘任意键即可查看；带 Ctrl / Cmd 的组合键不会被拦截' });
    const COMMON = [
      ['Enter', 'Enter', 13, '回车'], ['Escape', 'Escape', 27, '退出'],
      ['（空格）', 'Space', 32, '空格'], ['Tab', 'Tab', 9, '制表 / 切换焦点'],
      ['Backspace', 'Backspace', 8, '退格'], ['Delete', 'Delete', 46, '删除'],
      ['Shift', 'ShiftLeft', 16, '上档'], ['Control', 'ControlLeft', 17, '控制'],
      ['Alt', 'AltLeft', 18, '换挡'], ['ArrowUp', 'ArrowUp', 38, '上方向'],
      ['ArrowDown', 'ArrowDown', 40, '下方向'], ['ArrowLeft', 'ArrowLeft', 37, '左方向'],
      ['ArrowRight', 'ArrowRight', 39, '右方向'], ['a', 'KeyA', 65, '字母 A'],
      ['0', 'Digit0', 48, '数字 0'], ['F1', 'F1', 112, '功能键 F1'],
    ];
    const tbody = T.h('tbody');
    COMMON.forEach(([key, code, kc, desc]) => {
      tbody.appendChild(T.h('tr', {}, [
        T.h('td', {}, T.h('strong', { text: key })),
        T.h('td', { text: code }),
        T.h('td', { text: String(kc) }),
        T.h('td', { text: desc }),
      ]));
    });
    const table = T.h('table', { class: 'kv' }, [
      T.h('thead', {}, T.h('tr', {}, [
        T.h('th', { text: 'event.key' }), T.h('th', { text: 'event.code' }),
        T.h('th', { text: 'keyCode' }), T.h('th', { text: '说明' }),
      ])),
      tbody,
    ]);
    const recent = [];
    function onKey(e) {
      if (!root.isConnected) { document.removeEventListener('keydown', onKey, true); return; }
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      // Don't hijack browser shortcuts (Ctrl+K command palette etc.)
      if (!e.ctrlKey && !e.metaKey) {
        if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'PageUp', 'PageDown'].includes(e.key)) {
          e.preventDefault();
        }
      }
      big.textContent = e.key === ' ' ? '（空格）' : e.key;
      const mods = [];
      if (e.ctrlKey) mods.push('Ctrl');
      if (e.altKey) mods.push('Alt');
      if (e.shiftKey) mods.push('Shift');
      if (e.metaKey) mods.push('Meta/Cmd');
      detail.innerHTML = '';
      detail.appendChild(T.kvTable([
        ['event.key', e.key === ' ' ? '" "（空格）' : e.key],
        ['event.code', e.code || '—'],
        ['keyCode / which', String(e.keyCode) + ' / ' + String(e.which)],
        ['修饰键', mods.length ? mods.join(' + ') : '无'],
        ['长按重复 repeat', e.repeat ? '是' : '否'],
      ]));
      recent.unshift(e.key === ' ' ? 'Space' : e.key);
      if (recent.length > 12) recent.pop();
      history.innerHTML = '';
      recent.forEach((k) => history.appendChild(T.h('span', { class: 'chip', text: k })));
    }
    document.addEventListener('keydown', onKey, true);
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '按键检测', [big, detail, T.h('div', { class: 'pane-label', text: '最近按键' }), history, hint]),
      pane(T, '常用键位表', [table]),
    ]));
    detail.appendChild(T.h('div', { class: 'hint', text: '等待按键…' }));
  };

  /* ================= 14. 决定转盘 ================= */
  R['wheel'] = function (root, T) {
    const KEY = 'box_wheel_options_v1';
    const DEFAULTS = ['火锅', '烧烤', '寿司', '汉堡', '沙拉', '面条'];
    const COLORS = ['#d4ff33', '#ffb340', '#7dd3fc', '#f9a8d4', '#a7f3d0', '#c4b5fd',
                    '#fca5a5', '#fde68a', '#93c5fd', '#6ee7b7', '#fda4af', '#d9f99d'];
    const saved = T.store.get(KEY, null);
    const opts = T.textarea('每行一个选项，至少 2 个', 8);
    opts.value = (Array.isArray(saved) && saved.length >= 2 ? saved : DEFAULTS).join('\n');
    const SIZE = 420;
    const canvas = T.h('canvas', { class: 'tool-canvas', width: SIZE * 2, height: SIZE * 2 });
    canvas.style.width = '100%';
    canvas.style.maxWidth = SIZE + 'px';
    canvas.style.height = 'auto';
    const ctx = canvas.getContext('2d');
    const result = T.h('div', { class: 'big-display', text: '转一转，听天由命' });
    const err = T.errorBox();
    let rotation = 0;
    let spinning = false;
    let audioCtx = null;

    function options() {
      return linesOf(opts).slice(0, 24);
    }
    function draw() {
      const list = options();
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.clearRect(0, 0, SIZE, SIZE);
      const cx = SIZE / 2, cy = SIZE / 2, rad = SIZE / 2 - 14;
      if (list.length < 2) {
        ctx.fillStyle = '#888';
        ctx.font = '16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('至少填写 2 个选项', cx, cy);
        return;
      }
      const step = Math.PI * 2 / list.length;
      list.forEach((label, i) => {
        const a0 = rotation + i * step;
        const a1 = a0 + step;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, rad, a0, a1);
        ctx.closePath();
        ctx.fillStyle = COLORS[i % COLORS.length];
        ctx.fill();
        ctx.strokeStyle = 'rgba(17,17,17,.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Label along the sector bisector
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a0 + step / 2);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#111';
        ctx.font = 'bold 15px sans-serif';
        const text = label.length > 8 ? label.slice(0, 8) + '…' : label;
        ctx.fillText(text, rad - 14, 5);
        ctx.restore();
      });
      // Hub
      ctx.beginPath();
      ctx.arc(cx, cy, 30, 0, Math.PI * 2);
      ctx.fillStyle = '#111';
      ctx.fill();
      ctx.fillStyle = '#d4ff33';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GO', cx, cy + 5);
      // Pointer at top
      ctx.beginPath();
      ctx.moveTo(cx - 14, 2);
      ctx.lineTo(cx + 14, 2);
      ctx.lineTo(cx, 34);
      ctx.closePath();
      ctx.fillStyle = '#111';
      ctx.fill();
    }
    function tickSound() {
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.value = 1400;
        gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.03);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.035);
      } catch (e) { /* sound is optional */ }
    }
    function spin() {
      if (spinning) return;
      const list = options();
      err.clear();
      if (list.length < 2) { err.show('至少填写 2 个选项才能转'); return; }
      spinning = true;
      result.textContent = '转动中…';
      const step = Math.PI * 2 / list.length;
      const target = randBelow(list.length);
      // Final rotation: target sector center stops under the top pointer (-90°).
      const twoPi = Math.PI * 2;
      let final = -Math.PI / 2 - (target + 0.5) * step;
      final = final - Math.floor(final / twoPi) * twoPi; // normalize to [0, 2π)
      const start = rotation;
      const startNorm = start - Math.floor(start / twoPi) * twoPi;
      let delta = final - startNorm;
      if (delta < 0) delta += twoPi;
      delta += twoPi * (5 + randBelow(3)); // 5–7 extra turns
      const duration = 4500;
      const t0 = performance.now();
      let lastSector = Math.floor((-Math.PI / 2 - start) / step);
      function frame(now) {
        const p = clamp((now - t0) / duration, 0, 1);
        const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
        rotation = start + delta * eased;
        const sector = Math.floor((-Math.PI / 2 - rotation) / step);
        if (sector !== lastSector) { lastSector = sector; if (p < 1) tickSound(); }
        draw();
        if (p < 1) {
          requestAnimationFrame(frame);
        } else {
          spinning = false;
          result.textContent = '🎉 ' + list[target];
          T.toast('结果：' + list[target]);
        }
      }
      requestAnimationFrame(frame);
    }
    T.onInput([opts], () => { if (!spinning) draw(); });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('开始转动', 'btn-primary btn-sm', spin),
        T.btn('保存为常用清单', 'btn-ghost btn-sm', () => {
          const list = options();
          if (list.length < 2) { err.show('至少填写 2 个选项再保存'); return; }
          T.store.set(KEY, list);
          T.toast('已保存，下次打开自动载入');
        }),
        T.btn('恢复示例', 'btn-ghost btn-sm', () => {
          opts.value = DEFAULTS.join('\n');
          T.store.remove(KEY);
          draw();
        }),
      ]),
      T.h('span', { class: 'hint', text: '每行一个选项，最多 24 个；清单只存本机' }),
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '候选选项', [opts, result]),
      pane(T, '转盘', [canvas]),
    ]));
    root.appendChild(err.el);
    draw();
  };
})();
