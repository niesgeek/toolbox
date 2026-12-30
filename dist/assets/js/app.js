/* Site shell: theme, search / command palette, favorites, recent, filters. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const BOXES = window.BOX_CATALOG || [];
  const INDEX = [];
  BOXES.forEach((box) => box.tools.forEach((tool, i) =>
    INDEX.push({ tool, box, idx: i, code: box.code + '-' + String(i + 1).padStart(2, '0') })));
  const BY_SLUG = {};
  INDEX.forEach((e) => { BY_SLUG[e.tool.slug] = e; });

  /* ---------- pixel icons (deterministic 5x5 from slug) ---------- */
  function pixelIcon(slug, cls) {
    let hash = 2166136261;
    for (let i = 0; i < slug.length; i++) { hash ^= slug.charCodeAt(i); hash = Math.imul(hash, 16777619); }
    let rects = '';
    for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
      hash ^= hash << 13; hash ^= hash >>> 17; hash ^= hash << 5;
      if ((hash >>> 0) % 100 < 46) {
        rects += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
        if (x !== 2) rects += `<rect x="${4 - x}" y="${y}" width="1" height="1"/>`;
      }
    }
    return `<svg class="pixel-icon ${cls || ''}" viewBox="0 0 5 5" aria-hidden="true">${rects}</svg>`;
  }
  window.BOX_PIXEL = pixelIcon;
  $$('[data-pixel]').forEach((el) => { el.innerHTML = pixelIcon(el.dataset.pixel); });

  /* ---------- favorites + recent ---------- */
  const FAV_KEY = 'box_favorites_v1', RECENT_KEY = 'box_recent_v1';
  const readList = (key) => {
    try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v.filter((s) => BY_SLUG[s]) : []; }
    catch (e) { return []; }
  };
  const writeList = (key, list) => { try { localStorage.setItem(key, JSON.stringify(list)); } catch (e) {} };
  const getFavs = () => readList(FAV_KEY);
  const isFav = (slug) => getFavs().includes(slug);
  function toggleFav(slug) {
    const list = getFavs();
    const i = list.indexOf(slug);
    if (i >= 0) list.splice(i, 1); else list.unshift(slug);
    writeList(FAV_KEY, list);
    paintStars(); paintPinned();
    if (window.T) T.toast(i >= 0 ? '已取消收藏' : '已收藏到「我的常用」');
    return i < 0;
  }
  function recordRecent(slug) {
    if (!BY_SLUG[slug]) return;
    const list = readList(RECENT_KEY).filter((s) => s !== slug);
    list.unshift(slug);
    writeList(RECENT_KEY, list.slice(0, 6));
  }
  function paintStars() {
    const favs = new Set(getFavs());
    $$('[data-star]').forEach((b) => {
      const on = favs.has(b.dataset.star);
      b.classList.toggle('on', on);
      b.textContent = on ? '★' : '☆';
      b.setAttribute('aria-pressed', String(on));
      b.title = on ? '取消收藏' : '收藏';
    });
    const pin = $('#toolPinToggle');
    if (pin) {
      const on = favs.has(pin.dataset.slug);
      pin.classList.toggle('on', on);
      pin.querySelector('span').textContent = on ? '已收藏' : '收藏';
    }
  }
  document.addEventListener('click', (e) => {
    const star = e.target.closest('[data-star]');
    if (star) { e.preventDefault(); toggleFav(star.dataset.star); }
  });

  function toolRowHTML(entry) {
    const t = entry.tool;
    return `<a class="tool-open" href="/${t.slug}/">
      <span class="tool-idx">${String(entry.idx + 1).padStart(2, '0')}</span>
      <span class="tool-info"><span class="tool-name">${t.name}</span>
      <span class="tool-desc">${t.desc}</span></span>
      <span class="tool-arrow">↗</span></a>
      <button class="tool-star" data-star="${t.slug}" aria-label="收藏 ${t.name}">☆</button>`;
  }
  let pinTab = 'fav';
  function paintPinned() {
    const wrap = $('#pinnedBox');
    if (!wrap) return;
    const listEl = $('#pinnedList');
    const slugs = (pinTab === 'fav' ? getFavs() : readList(RECENT_KEY)).slice(0, 12);
    $$('[data-pin-tab]', wrap).forEach((b) =>
      b.classList.toggle('on', b.dataset.pinTab === pinTab));
    if (!slugs.length) {
      listEl.innerHTML = '<div class="pin-empty">' + (pinTab === 'fav'
        ? '点任意工具右上角的 ☆，它会出现在这里。'
        : '最近用过的工具会自动记下，方便下次直达。') + '</div>';
      return;
    }
    listEl.innerHTML = slugs.map((slug) => {
      const e = BY_SLUG[slug];
      return `<span class="pin-tool"><a class="pin-tool-link" href="/${slug}/">` +
        `<span class="pin-tool-px"></span>${e.tool.name}` +
        `<span class="pin-tool-box">${e.box.en.toUpperCase()}</span></a></span>`;
    }).join('');
  }
  $$('[data-pin-tab]').forEach((b) => b.addEventListener('click', () => {
    pinTab = b.dataset.pinTab; paintPinned();
  }));
  const pinClear = $('#pinnedClear');
  if (pinClear) pinClear.addEventListener('click', () => {
    writeList(pinTab === 'fav' ? FAV_KEY : RECENT_KEY, []);
    paintStars(); paintPinned();
    if (window.T) T.toast(pinTab === 'fav' ? '已清空收藏' : '已清空最近使用');
  });

  /* ---------- theme ---------- */
  const THEME_KEY = 'boxwz_theme';
  const themeBtn = $('#themeToggle');
  function applyTheme(pref) {
    const dark = pref === 'dark' || (pref === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.themePref = pref;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? '#11130C' : '#F4F5F3';
    if (themeBtn) themeBtn.querySelector('.theme-toggle-label').textContent = pref.toUpperCase();
  }
  if (themeBtn) themeBtn.addEventListener('click', () => {
    const order = ['auto', 'light', 'dark'];
    const cur = document.documentElement.dataset.themePref || 'auto';
    const next = order[(order.indexOf(cur) + 1) % 3];
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    applyTheme(next);
    if (window.T) T.toast(next === 'auto' ? '已切换为跟随系统' : next === 'light' ? '已切换为浅色' : '已切换为深色');
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if ((document.documentElement.dataset.themePref || 'auto') === 'auto') applyTheme('auto');
  });
  applyTheme(document.documentElement.dataset.themePref || 'auto');

  /* ---------- search scoring ---------- */
  function score(entry, q) {
    const t = entry.tool;
    q = q.toLowerCase().trim();
    if (!q) return 0;
    const fields = [
      [t.name.toLowerCase(), 100], [t.slug, 90], [t.py || '', 80], [t.ini || '', 75],
      [(t.kw || '').toLowerCase(), 50], [t.desc.toLowerCase(), 30],
      [entry.box.zh, 20], [entry.box.en.toLowerCase(), 20],
    ];
    let best = 0;
    for (const [f, w] of fields) {
      if (!f) continue;
      if (f === q) best = Math.max(best, w + 40);
      else if (f.startsWith(q)) best = Math.max(best, w + 20);
      else if (f.includes(q)) best = Math.max(best, w);
    }
    return best;
  }
  function search(q, limit) {
    return INDEX.map((e) => ({ e, s: score(e, q) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || a.e.tool.slug.localeCompare(b.e.tool.slug))
      .slice(0, limit || 12).map((x) => x.e);
  }
  window.BOX_SEARCH = search;

  /* ---------- command palette ---------- */
  const cmdk = $('#cmdk'), cmdkInput = $('#cmdkInput'), cmdkList = $('#cmdkList'), cmdkCount = $('#cmdkCount');
  let active = 0, results = [];
  function renderCmdk() {
    const q = cmdkInput.value.trim();
    results = q ? search(q, 14) : readList(RECENT_KEY).concat(getFavs())
      .filter((s, i, a) => a.indexOf(s) === i).slice(0, 8).map((s) => BY_SLUG[s]);
    if (!q && !results.length) results = INDEX.slice(0, 8);
    active = Math.min(active, Math.max(0, results.length - 1));
    cmdkCount.textContent = q ? results.length + ' 件匹配' : '最近与常用';
    cmdkList.innerHTML = results.length ? results.map((e, i) => `
      <a class="cmdk-item${i === active ? ' active' : ''}" href="/${e.tool.slug}/" data-i="${i}">
        ${pixelIcon(e.tool.slug)}
        <span class="cmdk-info"><span class="cmdk-name">${e.tool.name}</span>
        <span class="cmdk-desc">${e.tool.desc}</span></span>
        <span class="cmdk-path">/${e.tool.slug}</span>
      </a>`).join('')
      : '<div class="cmdk-empty">没找到这件工具，换个关键词试试（支持拼音与首字母）</div>';
  }
  function openCmdk(prefill) {
    if (!cmdk) return;
    cmdk.hidden = false;
    document.body.classList.add('no-scroll');
    if (prefill != null) cmdkInput.value = prefill;
    active = 0; renderCmdk();
    setTimeout(() => cmdkInput.focus(), 30);
  }
  function closeCmdk() {
    if (!cmdk) return;
    cmdk.hidden = true;
    document.body.classList.remove('no-scroll');
  }
  window.BOX_OPEN_CMDK = openCmdk;
  if (cmdk) {
    cmdkInput.addEventListener('input', () => { active = 0; renderCmdk(); });
    cmdkInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(active + 1, results.length - 1); renderCmdk(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, 0); renderCmdk(); }
      else if (e.key === 'Enter' && results[active]) { location.href = '/' + results[active].tool.slug + '/'; }
      else if (e.key === 'Escape') closeCmdk();
    });
    cmdk.addEventListener('click', (e) => { if (e.target.closest('[data-cmdk-close]')) closeCmdk(); });
    cmdkList.addEventListener('mousemove', (e) => {
      const item = e.target.closest('.cmdk-item');
      if (item && Number(item.dataset.i) !== active) { active = Number(item.dataset.i); renderCmdk(); }
    });
  }
  const cmdTrigger = $('#cmdTrigger');
  if (cmdTrigger) cmdTrigger.addEventListener('click', () => openCmdk(''));
  document.addEventListener('keydown', (e) => {
    const tag = (document.activeElement || {}).tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' ||
      (document.activeElement && document.activeElement.isContentEditable);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmdk(''); }
    else if (e.key === '/' && !typing) { e.preventDefault(); openCmdk(''); }
    else if (e.key === 'Escape') closeCmdk();
  });

  /* hero search */
  const heroSearch = $('#heroSearch');
  if (heroSearch) {
    heroSearch.addEventListener('focus', () => openCmdk(heroSearch.value));
    heroSearch.addEventListener('input', () => openCmdk(heroSearch.value));
  }
  const params = new URLSearchParams(location.search);
  if (params.get('q')) openCmdk(params.get('q'));

  /* quick pills: fixed popular set */
  const randomWrap = $('#randomPills');
  if (randomWrap) {
    const picks = ['ip', 'json', 'qr', 'time', 'password', 'base64', 'dns', 'hash']
      .filter((slug) => BY_SLUG[slug]).map((slug) => BY_SLUG[slug]);
    randomWrap.innerHTML = picks.map((e) =>
      `<a class="quick-pill" href="/${e.tool.slug}/">${pixelIcon(e.tool.slug, 'pill-px')}${e.tool.name}</a>`).join('');
  }
  const randomOpen = $('#randomOpen');
  if (randomOpen) randomOpen.addEventListener('click', () => {
    const done = INDEX.filter((e) => e.tool.done);
    const e = done[Math.floor(Math.random() * done.length)];
    if (e) location.href = '/' + e.tool.slug + '/';
  });
  const ctaSearch = $('#ctaSearch');
  if (ctaSearch) ctaSearch.addEventListener('click', () => openCmdk(''));
  const faqTry = $('#faqTrySearch');
  if (faqTry) faqTry.addEventListener('click', () => openCmdk('IP 查询'));
  const indexSearch = $('#indexSearch');
  if (indexSearch) indexSearch.addEventListener('click', () => openCmdk(''));

  /* expand boxes on home */
  $$('.box-more-toggle').forEach((btnEl) => btnEl.addEventListener('click', () => {
    const card = btnEl.closest('.box-card');
    const more = card.querySelector('.tool-list-more');
    const open = more.hidden;
    more.hidden = !open;
    btnEl.setAttribute('aria-expanded', String(open));
    btnEl.querySelector('.more-closed').hidden = open;
    btnEl.querySelector('.more-open').hidden = !open;
  }));

  /* tools index filters */
  const dir = $('#allToolsDir');
  if (dir) {
    let boxFilter = 'all', letterFilter = 'all';
    const rows = $$('.tool-row', dir), sections = $$('.dir-box', dir);
    const countEl = $('#dirCount');
    function apply() {
      let shown = 0;
      rows.forEach((r) => {
        const e = BY_SLUG[r.dataset.tool];
        const okBox = boxFilter === 'all' || e.box.id === boxFilter;
        const first = (e.tool.slug[0] || '#').toUpperCase();
        const okLetter = letterFilter === 'all' || first === letterFilter ||
          (letterFilter === '#' && !/[A-Z]/.test(first));
        r.hidden = !(okBox && okLetter);
        if (!r.hidden) shown++;
      });
      sections.forEach((s) => {
        s.hidden = !$$('.tool-row', s).some((r) => !r.hidden);
      });
      if (countEl) countEl.textContent = '显示 ' + shown + ' / ' + rows.length + ' 件';
    }
    $$('[data-filter-box]').forEach((b) => b.addEventListener('click', () => {
      boxFilter = b.dataset.filterBox;
      $$('[data-filter-box]').forEach((x) => x.classList.toggle('on', x === b));
      apply();
    }));
    $$('[data-filter-letter]').forEach((b) => b.addEventListener('click', () => {
      letterFilter = b.dataset.filterLetter;
      $$('[data-filter-letter]').forEach((x) => x.classList.toggle('on', x === b));
      apply();
    }));
    apply();
  }

  /* tool page: record recent, pin, share, mount */
  const toolPage = $('#toolPage');
  if (toolPage) {
    const slug = toolPage.dataset.slug;
    recordRecent(slug);
    const pin = $('#toolPinToggle');
    if (pin) pin.addEventListener('click', () => toggleFav(slug));
    const share = $('#toolShareBtn');
    if (share) share.addEventListener('click', async () => {
      const data = { title: document.title, url: location.href };
      if (navigator.share) { try { await navigator.share(data); } catch (e) {} }
      else if (window.T) T.copyText(location.href);
    });
    const root = $('#toolRoot');
    const mount = (window.BOX_TOOLS || {})[slug];
    if (root && mount) {
      try { mount(root, window.T); }
      catch (err) {
        root.innerHTML = '<div class="error">这件工具启动失败：' +
          String(err && err.message || err).replace(/</g, '&lt;') + '</div>';
      }
    }
  }

  paintStars();
  paintPinned();

  /* service worker */
  if ('serviceWorker' in navigator &&
      (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }
})();
