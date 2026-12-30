/* ==========================================================================
   cfi.ccwu.cc — shared shell, catalog helpers, homepage & tool page bootstrap
   ========================================================================== */
(function () {
  'use strict';

  const DEFAULT_TITLE = 'CFI 百宝箱 · 打开就能用的极客工具盒 — cfi.ccwu.cc';

  /* ---------- Pixel icon maps (16 × 16) ---------- */
  const PIXEL_ICONS = {
    net: [
      '................',
      '.....######.....',
      '...##......##...',
      '..#..........#..',
      '.#....++++....#.',
      '.#...++++++...#.',
      '#...+++..+++...#',
      '#...+++##+++...#',
      '#...+++##+++...#',
      '#...+++..+++...#',
      '#...+++..+++...#',
      '.#...++++++...#.',
      '.#....++++....#.',
      '..#..........#..',
      '...##......##...',
      '.....######.....'
    ],
    ai: [
      '................',
      '..############..',
      '..#..........#..',
      '..#..........#..',
      '..#.##....##.#..',
      '..#.##....##.#..',
      '..#..........#..',
      '..#...#++#...#..',
      '..#...####...#..',
      '..#..........#..',
      '..#..........#..',
      '..#####..#####..',
      '.......##.......',
      '........##......',
      '.......###......',
      '................'
    ],
    dev: [
      '................',
      '.##############.',
      '.#............#.',
      '.#............#.',
      '.#..++........#.',
      '.#...++.......#.',
      '.#....++......#.',
      '.#...++.......#.',
      '.#..++........#.',
      '.#............#.',
      '.#....++++++..#.',
      '.#............#.',
      '.#............#.',
      '.##############.',
      '................',
      '................'
    ],
    daily: [
      '................',
      '..############..',
      '..#..##..##..#..',
      '..#..##..##..#..',
      '..############..',
      '..#..........#..',
      '..#..++..++..#..',
      '..#..++..++..#..',
      '..#..........#..',
      '..#..++..++..#..',
      '..#..++..++..#..',
      '..#..........#..',
      '..#..++..++..#..',
      '..#..........#..',
      '..############..',
      '................'
    ],
    text: [
      '................',
      '..############..',
      '..#..........#..',
      '..#.++++++++.#..',
      '..#..........#..',
      '..#.+++++++..#..',
      '..#..........#..',
      '..#.+++++++..#..',
      '..#..........#..',
      '..#.++++++++.#..',
      '..#..........#..',
      '..#.+++++++..#..',
      '..#..........#..',
      '..############..',
      '................',
      '................'
    ],
    convert: [
      '................',
      '.......++.......',
      '......++++......',
      '.....++++++.....',
      '....++++++++....',
      '.......++.......',
      '.......++.......',
      '.......##.......',
      '.......##.......',
      '.......##.......',
      '....########....',
      '.....######.....',
      '......####......',
      '.......##.......',
      '................',
      '................'
    ],
    calc: [
      '................',
      '...##########...',
      '...#........#...',
      '...#.++++++.#...',
      '...#.++++++.#...',
      '...##########...',
      '...#.##..##.#...',
      '...#.##..##.#...',
      '...#.++..++.#...',
      '...#.##..##.#...',
      '...#.++..++.#...',
      '...#.##..##.#...',
      '...#.++..++.#...',
      '...##########...',
      '................',
      '................'
    ],
    web: [
      '................',
      '.##############.',
      '.#............#.',
      '.#.++..++..#..#.',
      '.##############.',
      '.#............#.',
      '.#...++++++...#.',
      '.#..++....++..#.',
      '.#..++.##.++..#.',
      '.#..++.##.++..#.',
      '.#..++....++..#.',
      '.#...++++++...#.',
      '.#............#.',
      '.##############.',
      '................',
      '................'
    ],
    safe: [
      '................',
      '....########....',
      '....#......#....',
      '....#......#....',
      '....#......#....',
      '..############..',
      '..#..........#..',
      '..#....++....#..',
      '..#....++....#..',
      '..#....++....#..',
      '..#....++....#..',
      '..#..........#..',
      '..#..........#..',
      '..############..',
      '................',
      '................'
    ],
    design: [
      '................',
      '.....######.....',
      '...##......##...',
      '..#..........#..',
      '.#...##.......#.',
      '.#..####......#.',
      '.#...##...++...#',
      '.#........++...#',
      '.#...##...++...#',
      '.#..####......#.',
      '..#..##......#..',
      '...##......##...',
      '.....######.....',
      '................',
      '................',
      '................'
    ],
    ref: [
      '................',
      '..#####..#####..',
      '..#+++#..#+++#..',
      '..#+++#..#+++#..',
      '..#+++#..#+++#..',
      '..#####..#####..',
      '................',
      '..#####..#####..',
      '..#+++#..#+++#..',
      '..#+++#..#+++#..',
      '..#+++#..#+++#..',
      '..#####..#####..',
      '................',
      '................',
      '................',
      '................'
    ],
    fun: [
      '................',
      '....########....',
      '..##........##..',
      '..#..........#..',
      '.#....#..#....#.',
      '.#....#..#....#.',
      '.#....#..#....#.',
      '.#............#.',
      '.#..++....++..#.',
      '.#..++....++..#.',
      '.#............#.',
      '.#....####....#.',
      '..#...####...#..',
      '..##........##..',
      '....########....',
      '................'
    ],
    media: [
      '................',
      '..############..',
      '..#..........#..',
      '..#..........#..',
      '..#....##....#..',
      '..#....###...#..',
      '..#....####..#..',
      '..#....#####.#..',
      '..#....#####.#..',
      '..#....####..#..',
      '..#....###...#..',
      '..#....##....#..',
      '..#..........#..',
      '..############..',
      '................',
      '................'
    ]
  };

  function pixelIcon(name, extraClass) {
    const rows = PIXEL_ICONS[name];
    if (!rows) return '';
    const colors = { '#': '#111111', '+': '#D4FF33' };
    let rects = '';
    rows.forEach((row, y) => {
      let runStart = 0;
      let runChar = '';
      const flush = (end) => {
        if (!runChar || runChar === '.') return;
        rects += `<rect x="${runStart}" y="${y}" width="${end - runStart}" height="1" fill="${colors[runChar]}"/>`;
      };
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch !== runChar) {
          flush(x);
          runChar = ch;
          runStart = x;
        }
      }
      flush(row.length);
    });
    const cls = 'pixel-icon' + (extraClass ? ' ' + extraClass : '');
    return `<svg class="${cls}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${rects}</svg>`;
  }

  const STAR_ICON_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.9 12.55 6.98l5.65.82-4.09 3.98.97 5.62L10 14.71 4.92 17.4l.97-5.62L1.8 7.8l5.65-.82z"/></svg>';

  /* ---------- Tool catalog ---------- */
  const BOXES = Array.isArray(window.BOX_CATALOG) ? window.BOX_CATALOG : [];
  const SEARCH_META = window.BOX_SEARCH_META || {};
  const TOOLS_INDEX = [];
  BOXES.forEach((box) => {
    box.tools.forEach((tool, index) => {
      TOOLS_INDEX.push({
        tool, box, index,
        code: box.code + '-' + String(index + 1).padStart(2, '0'),
        meta: SEARCH_META[tool.id] || {}
      });
    });
  });
  const TOOL_MAP = new Map(TOOLS_INDEX.map((entry) => [entry.tool.id, entry]));
  const toolPath = (id) => '/' + id;

  /* ---------- Local-first store: favorites + recent ---------- */
  const STORE_FAV = 'box_favorites_v1';
  const STORE_RECENT = 'box_recent_v1';
  const RECENT_LIMIT = 6;

  function readIdList(key, limit) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const seen = new Set();
      const out = [];
      parsed.forEach((id) => {
        if (typeof id !== 'string' || seen.has(id) || !TOOL_MAP.has(id)) return;
        seen.add(id);
        out.push(id);
      });
      return typeof limit === 'number' ? out.slice(0, limit) : out;
    } catch (err) {
      return [];
    }
  }

  function writeIdList(key, ids) {
    try {
      window.localStorage.setItem(key, JSON.stringify(ids));
      return true;
    } catch (err) {
      return false;
    }
  }

  function getFavorites() {
    return readIdList(STORE_FAV);
  }

  function getRecent() {
    return readIdList(STORE_RECENT, RECENT_LIMIT);
  }

  function isFavorite(id) {
    return getFavorites().includes(id);
  }

  function toggleFavorite(id) {
    if (!TOOL_MAP.has(id)) return false;
    const favs = getFavorites();
    const idx = favs.indexOf(id);
    let on;
    if (idx >= 0) {
      favs.splice(idx, 1);
      on = false;
    } else {
      favs.unshift(id);
      on = true;
    }
    writeIdList(STORE_FAV, favs);
    return on;
  }

  function recordRecent(id) {
    if (!TOOL_MAP.has(id)) return;
    const list = getRecent().filter((item) => item !== id);
    list.unshift(id);
    writeIdList(STORE_RECENT, list.slice(0, RECENT_LIMIT));
  }

  function clearRecent() {
    writeIdList(STORE_RECENT, []);
  }

  /* ---------- Small utilities ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function normalizeText(value) {
    return String(value || '').toLowerCase().normalize('NFKC').replace(/\s+/g, ' ').trim();
  }

  function searchTools(query) {
    const q = normalizeText(query);
    if (!q) return [];
    const terms = q.split(' ').filter(Boolean);
    const compactQ = q.replace(/\s+/g, '');
    const results = [];
    TOOLS_INDEX.forEach((entry) => {
      const { tool, box, meta } = entry;
      const id = normalizeText(tool.id);
      const name = normalizeText(tool.name);
      const en = normalizeText(tool.en || '');
      const desc = normalizeText(tool.desc);
      const keywords = normalizeText(tool.keywords);
      const alias = normalizeText(meta.alias);
      const py = normalizeText(meta.py);
      const pyf = normalizeText(meta.pyf);
      const pyi = normalizeText(meta.pyi);
      const boxPy = normalizeText(meta.boxPy);
      const boxPyf = normalizeText(meta.boxPyf);
      const boxEn = normalizeText(box.en);
      const boxZh = normalizeText(box.zh);
      const haystack = normalizeText([
        tool.id, tool.name, tool.en || '', tool.desc, tool.keywords,
        meta.alias || '', meta.py || '', meta.pyf || '', meta.pyi || '',
        meta.boxPy || '', meta.boxPyf || '', box.en, box.zh, box.code
      ].join(' '));
      if (!terms.every((t) => haystack.includes(t))) return;

      let score = 0;
      if (id === q) score += 200;
      if (name === q || en === q) score += 160;
      else if (name.startsWith(q) || en.startsWith(q)) score += 82;
      else if (name.includes(q) || en.includes(q)) score += 56;
      if (pyf && pyf === compactQ) score += 110;
      else if (pyi && pyi === compactQ) score += 104;
      else if (pyf && pyf.startsWith(compactQ)) score += 58;
      else if (pyi && pyi.startsWith(compactQ)) score += 54;
      else if ((pyf && pyf.includes(compactQ)) || (pyi && pyi.includes(compactQ))) score += 26;
      if (alias.split(' ').includes(q)) score += 120;
      terms.forEach((t) => {
        if (id === t) score += 50;
        if (name.includes(t)) score += 18;
        if (en.includes(t)) score += 12;
        if (keywords.includes(t)) score += 14;
        if (alias.includes(t)) score += 16;
        if (py.includes(t) || pyf.includes(t) || pyi.includes(t)) score += 12;
        if (desc.includes(t)) score += 6;
        if (boxEn.includes(t) || boxZh.includes(t) || boxPy.includes(t) || boxPyf.includes(t)) score += 4;
      });
      results.push({ entry, score });
    });
    return results
      .sort((a, b) => b.score - a.score || a.entry.tool.name.localeCompare(b.entry.tool.name, 'zh-Hans-CN'))
      .slice(0, 12)
      .map((r) => r.entry);
  }

  /* ---------- Shared helpers exposed to tools ---------- */
  const toastEl = $('#toast');
  let toastTimer = 0;
  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('is-show'), 2300);
  }

  async function copyText(text) {
    const value = String(text == null ? '' : text);
    if (!value) return false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch (err) { /* fall through to legacy path */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (err) {
      return false;
    }
  }

  async function ctxCopy(text, okMessage) {
    const value = String(text == null ? '' : text);
    if (!value) {
      toast('没有可复制的内容');
      return false;
    }
    const ok = await copyText(value);
    toast(ok ? (okMessage || '已复制到剪贴板') : '复制失败，请手动选择复制');
    return ok;
  }

  function ctxDownload(filename, content, mime) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'download.txt';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function fetchTimeout(url, options, timeoutMs) {
    const opts = Object.assign({}, options || {});
    const outerSignal = opts.signal || null;
    const ms = timeoutMs || 15000;
    const controller = new AbortController();
    let timer = 0;
    if (outerSignal) {
      if (outerSignal.aborted) {
        controller.abort(outerSignal.reason);
      } else {
        outerSignal.addEventListener('abort', () => controller.abort(outerSignal.reason), { once: true });
      }
    }
    opts.signal = controller.signal;
    timer = window.setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), ms);
    return fetch(url, opts).finally(() => window.clearTimeout(timer));
  }

  function createCtx(entry) {
    return {
      copy: ctxCopy,
      download: ctxDownload,
      toast,
      fetchTimeout,
      icon: pixelIcon,
      entry,
      box: entry.box,
      tool: entry.tool
    };
  }

  /* ---------- Public namespace ---------- */
  window.BOX = {
    BOXES,
    TOOLS_INDEX,
    TOOL_MAP,
    toolPath,
    pixelIcon,
    toast,
    copyText,
    ctxCopy,
    ctxDownload,
    fetchTimeout,
    createCtx,
    prefersReducedMotion,
    normalizeText,
    searchTools,
    getFavorites,
    getRecent,
    isFavorite,
    toggleFavorite,
    recordRecent,
    clearRecent,
    openCommandPalette: null
  };

  /* ======================================================================
     Homepage
     ====================================================================== */
  function initHome() {
    const boxesGrid = $('#boxesGrid');
    if (!boxesGrid) return;

    const searchWrap = $('#searchWrap');
    const searchForm = $('#searchForm');
    const searchInput = $('#toolSearch');
    const searchResults = $('#searchResults');
    const filterPills = $$('#filterPills .filter-pill');
    const railPills = $$('#boxRail [data-box-link]');
    const ARROW_UP_RIGHT = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M5.5 4H12v6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const STAR_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.9 12.55 6.98l5.65.82-4.09 3.98.97 5.62L10 14.71 4.92 17.4l.97-5.62L1.8 7.8l5.65-.82z"/></svg>';

    const pinnedZone = $('#pinnedZone');
    const pinnedFav = $('#pinnedFav');
    const pinnedFavList = $('#pinnedFavList');
    const pinnedFavCount = $('#pinnedFavCount');
    const pinnedRecent = $('#pinnedRecent');
    const pinnedRecentList = $('#pinnedRecentList');
    const clearRecentBtn = $('#clearRecent');

    const state = {
      activeFilter: 'all',
      searchResults: [],
      searchActive: -1,
      searchOpen: false
    };

    function renderRandomQuick() {
      const row = $('.quick-row');
      if (!row) return;
      const pool = Array.from(TOOL_MAP.values());
      if (!pool.length) return;
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const count = Math.min(8, pool.length);
      const label = $('.quick-label', row);
      if (label) label.textContent = '随机：';
      row.setAttribute('aria-label', '随机工具快捷入口');
      $$('.quick-pill', row).forEach((el) => el.remove());
      row.insertAdjacentHTML('beforeend', pool.slice(0, count).map(({ tool }) =>
        `<a class="pill quick-pill" href="${toolPath(tool.id)}" title="${tool.desc}"><span class="pill-px" aria-hidden="true"></span>${tool.name}</a>`
      ).join(''));
    }

    function initHeroBoxEasterEgg() {
      const btn = $('#heroBoxBtn');
      if (!btn) return;
      const canvas = btn.closest('.art-canvas');
      const pool = Array.from(TOOL_MAP.values());
      if (!canvas || !pool.length) return;
      let rolling = false;
      btn.addEventListener('click', () => {
        if (rolling) return;
        rolling = true;
        const { tool, box } = pool[Math.floor(Math.random() * pool.length)];
        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        canvas.classList.add('is-rolling');
        const pop = document.createElement('div');
        pop.className = 'hero-box-pop';
        pop.setAttribute('role', 'status');
        pop.setAttribute('aria-live', 'polite');
        pop.innerHTML = `<span class="hero-box-pop-meta"><i aria-hidden="true"></i>${box.code} / ${box.en.toUpperCase()}</span><strong class="hero-box-pop-name">${tool.name}</strong><span class="hero-box-pop-go">抽到啦 · 即将打开 ${toolPath(tool.id)} →</span>`;
        canvas.appendChild(pop);
        window.setTimeout(() => { window.location.href = toolPath(tool.id); }, reduced ? 220 : 720);
      });
    }

    function renderBoxes() {
      if (boxesGrid.dataset.prerendered === 'true' && $$('.box-card', boxesGrid).length === BOXES.length) {
        syncStarButtons();
        return;
      }
      const favSet = new Set(getFavorites());
      const PREVIEW_COUNT = 4;
      const makeRow = (box, tool, i) => {
        const on = favSet.has(tool.id);
        const starLabel = `${on ? '取消收藏' : '收藏'} ${tool.name}`;
        return `
          <div class="tool-row${on ? ' is-starred' : ''}" data-tool="${tool.id}" data-box="${box.id}">
            <a class="tool-open" href="${toolPath(tool.id)}" aria-label="打开${tool.name}：${tool.desc}">
              <span class="tool-idx" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
              <span class="tool-info">
                <span class="tool-name">${tool.name}</span>
                <span class="tool-desc">${tool.desc}</span>
              </span>
              <span class="tool-arrow" aria-hidden="true">${ARROW_UP_RIGHT}</span>
            </a>
            <button class="tool-star${on ? ' is-on' : ''}" type="button" data-star="${tool.id}" aria-pressed="${on ? 'true' : 'false'}" aria-label="${starLabel}" title="${on ? '取消收藏' : '收藏到我的常用'}">${STAR_SVG}</button>
          </div>`;
      };
      boxesGrid.innerHTML = BOXES.map((box) => {
        const previewRows = box.tools.slice(0, PREVIEW_COUNT).map((tool, i) => makeRow(box, tool, i)).join('');
        const restTools = box.tools.slice(PREVIEW_COUNT);
        const restRows = restTools.map((tool, i) => makeRow(box, tool, i + PREVIEW_COUNT)).join('');
        const more = restTools.length ? `
            <details class="box-more">
              <summary class="box-more-toggle">
                <span class="box-more-label"><span class="more-closed">展开其余 ${restTools.length} 件</span><span class="more-open">收起其余 ${restTools.length} 件</span></span>
                <span class="box-more-tail"><span class="box-more-meta" aria-hidden="true">MORE ${String(restTools.length).padStart(2, '0')}</span><span class="box-more-plus" aria-hidden="true"></span></span>
              </summary>
              <div class="tool-list tool-list-more">${restRows}</div>
            </details>` : '';
        return `
          <article class="box-card" id="box-${box.id}" data-box="${box.id}" aria-labelledby="boxTitle-${box.id}">
            <header class="box-head">
              <span class="box-icon" aria-hidden="true">${pixelIcon(box.id)}</span>
              <div class="box-heading">
                <div class="box-code">${box.code}<span>/</span>${box.en.toUpperCase()}</div>
                <h3 id="boxTitle-${box.id}">${box.en} <span class="box-zh">${box.zh}</span></h3>
              </div>
              <span class="box-count" aria-label="${box.tools.length} 件工具">${String(box.tools.length).padStart(2, '0')}</span>
            </header>
            <p class="box-desc">${box.desc} <a class="box-desc-link" href="/box/${box.id}">盒子主页 <span aria-hidden="true">→</span></a></p>
            <div class="tool-list tool-list-preview">${previewRows}</div>${more}
          </article>`;
      }).join('');
    }

    function syncStarButtons() {
      const favSet = new Set(getFavorites());
      $$('.tool-row', boxesGrid).forEach((row) => {
        const id = row.dataset.tool;
        const on = favSet.has(id);
        row.classList.toggle('is-starred', on);
        const btn = $('.tool-star', row);
        if (!btn) return;
        const entry = TOOL_MAP.get(id);
        const name = entry ? entry.tool.name : id;
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.setAttribute('aria-label', `${on ? '取消收藏' : '收藏'} ${name}`);
        btn.title = on ? '取消收藏' : '收藏到我的常用';
      });
    }

    function renderPinnedZone() {
      if (!pinnedZone) return;
      const favEntries = getFavorites().map((id) => TOOL_MAP.get(id)).filter(Boolean);
      const recentEntries = getRecent().map((id) => TOOL_MAP.get(id)).filter(Boolean);
      pinnedZone.hidden = favEntries.length === 0 && recentEntries.length === 0;
      if (pinnedFav) pinnedFav.hidden = favEntries.length === 0;
      if (pinnedRecent) pinnedRecent.hidden = recentEntries.length === 0;
      if (pinnedFavCount) pinnedFavCount.textContent = `${String(favEntries.length).padStart(2, '0')} 件`;

      if (pinnedFavList) {
        pinnedFavList.innerHTML = favEntries.map(({ tool, box }) => `
          <span class="pin-tool pin-tool-fav">
            <a class="pin-tool-link" href="${toolPath(tool.id)}">
              <span class="pin-tool-px" aria-hidden="true"></span>
              <span class="pin-tool-name">${tool.name}</span>
              <span class="pin-tool-box">${box.en.replace(' Box', '').toUpperCase()}</span>
            </a>
            <button class="pin-remove" type="button" data-star="${tool.id}" aria-label="取消收藏 ${tool.name}" title="取消收藏">×</button>
          </span>`).join('');
      }

      if (pinnedRecentList) {
        pinnedRecentList.innerHTML = recentEntries.map(({ tool, box }) => `
          <a class="pin-tool pin-tool-recent" href="${toolPath(tool.id)}">
            <span class="pin-tool-px" aria-hidden="true"></span>
            <span class="pin-tool-name">${tool.name}</span>
            <span class="pin-tool-box">${box.en.replace(' Box', '').toUpperCase()}</span>
          </a>`).join('');
      }
    }

    function toggleFavoriteFromUI(id) {
      const entry = TOOL_MAP.get(id);
      if (!entry) return;
      const on = toggleFavorite(id);
      syncStarButtons();
      renderPinnedZone();
      toast(on ? `已收藏「${entry.tool.name}」到我的常用` : `已取消收藏「${entry.tool.name}」`);
    }

    function applyFilter(filter, options) {
      const opts = options || {};
      const valid = filter === 'all' || BOXES.some((b) => b.id === filter);
      const next = valid ? filter : 'all';
      state.activeFilter = next;

      filterPills.forEach((btn) => {
        const active = btn.dataset.filter === next;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      railPills.forEach((pill) => {
        const active = pill.dataset.boxLink === next;
        pill.classList.toggle('is-active', active);
        if (active) pill.setAttribute('aria-current', 'true');
        else pill.removeAttribute('aria-current');
      });

      $$('.box-card', boxesGrid).forEach((card) => {
        const show = next === 'all' || card.dataset.box === next;
        card.hidden = !show;
        if (show && next !== 'all') {
          const more = $('details.box-more', card);
          if (more) more.open = true;
        }
      });
      boxesGrid.classList.toggle('is-filtered', next !== 'all');

      if (opts.scroll) {
        const target = document.getElementById('boxes');
        if (target) target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      }
    }

    function renderSearchResults(results, query) {
      state.searchResults = results;
      state.searchActive = results.length ? 0 : -1;
      searchResults.innerHTML = '';
      searchResults.hidden = false;

      const head = document.createElement('div');
      head.className = 'search-results-head';
      const headLeft = document.createElement('span');
      headLeft.textContent = results.length ? `FOUND ${String(results.length).padStart(2, '0')} / ${String(TOOLS_INDEX.length)} TOOLS` : 'NO MATCH IN THE BOX';
      const headRight = document.createElement('span');
      headRight.textContent = '↑↓ 选择 · ENTER 打开';
      head.append(headLeft, headRight);
      searchResults.appendChild(head);

      if (!results.length) {
        const empty = document.createElement('div');
        empty.className = 'sr-empty';
        const strong = document.createElement('strong');
        strong.textContent = '盒子里没找到这件工具';
        const span = document.createElement('span');
        span.textContent = `没有匹配「${String(query).trim().slice(0, 32)}」的结果，换个短一点的关键词试试。`;
        empty.append(strong, span);
        searchResults.appendChild(empty);
        searchInput.setAttribute('aria-expanded', 'true');
        searchInput.removeAttribute('aria-activedescendant');
        state.searchOpen = true;
        return;
      }

      results.forEach((entry, i) => {
        const { tool, box, code } = entry;
        const link = document.createElement('a');
        link.href = toolPath(tool.id);
        link.className = 'sr-item' + (i === 0 ? ' is-active' : '');
        link.id = 'sr-opt-' + i;
        link.setAttribute('role', 'option');
        link.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
        link.dataset.resultId = tool.id;

        const icon = document.createElement('span');
        icon.className = 'sr-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.innerHTML = pixelIcon(box.id);

        const copy = document.createElement('span');
        copy.className = 'sr-copy';
        const nameRow = document.createElement('span');
        nameRow.className = 'sr-name';
        const nameText = document.createElement('span');
        nameText.textContent = tool.name;
        const cat = document.createElement('span');
        cat.className = 'sr-cat';
        cat.textContent = box.en.toUpperCase();
        nameRow.append(nameText, cat);
        const desc = document.createElement('span');
        desc.className = 'sr-desc';
        desc.textContent = tool.desc;
        copy.append(nameRow, desc);

        const arrow = document.createElement('span');
        arrow.className = 'sr-arrow';
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '↗';

        link.append(icon, copy, arrow);
        link.addEventListener('mouseenter', () => setSearchActive(i));
        link.addEventListener('click', () => closeSearch());
        searchResults.appendChild(link);
      });

      searchInput.setAttribute('aria-expanded', 'true');
      searchInput.setAttribute('aria-activedescendant', 'sr-opt-0');
      state.searchOpen = true;
    }

    function setSearchActive(index) {
      if (!state.searchResults.length) return;
      const total = state.searchResults.length;
      const next = (index + total) % total;
      state.searchActive = next;
      $$('.sr-item', searchResults).forEach((el, i) => {
        const active = i === next;
        el.classList.toggle('is-active', active);
        el.setAttribute('aria-selected', active ? 'true' : 'false');
        if (active) {
          el.scrollIntoView({ block: 'nearest' });
          searchInput.setAttribute('aria-activedescendant', el.id);
        }
      });
    }

    function closeSearch() {
      searchResults.hidden = true;
      state.searchOpen = false;
      state.searchActive = -1;
      searchInput.setAttribute('aria-expanded', 'false');
      searchInput.removeAttribute('aria-activedescendant');
    }

    function clearSearchInput() {
      searchInput.value = '';
      state.searchResults = [];
      closeSearch();
    }

    function handleSearchInput() {
      const q = searchInput.value;
      if (!q.trim()) {
        state.searchResults = [];
        closeSearch();
        return;
      }
      renderSearchResults(searchTools(q), q);
    }

    function goToTool(id) {
      const entry = TOOL_MAP.get(id);
      if (!entry) {
        toast('这只工具还没装进盒子');
        return;
      }
      window.location.href = toolPath(id);
    }

    function syncFromHash() {
      const boxMatch = location.hash.match(/^#box-([a-z0-9-]+)$/);
      if (boxMatch && BOXES.some((b) => b.id === boxMatch[1])) {
        applyFilter(boxMatch[1], { scroll: true });
        return;
      }
      const legacy = location.hash.match(/^#tool=([a-z0-9-]+)$/i);
      if (legacy) {
        const entry = TOOL_MAP.get(legacy[1]);
        if (entry) window.location.replace(toolPath(entry.tool.id));
      }
    }

    renderRandomQuick();
    initHeroBoxEasterEgg();
    renderBoxes();
    renderPinnedZone();
    applyFilter('all');

    const initialQuery = new URLSearchParams(location.search).get('q');
    if (initialQuery && initialQuery.trim()) {
      searchInput.value = initialQuery.trim();
      handleSearchInput();
    }

    // Delegated clicks: search outside close, filter pills, box links
    document.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;

      if (!target.closest('#searchWrap') && state.searchOpen) closeSearch();

      const starBtn = target.closest('[data-star]');
      if (starBtn) {
        e.preventDefault();
        e.stopPropagation();
        toggleFavoriteFromUI(starBtn.dataset.star);
        return;
      }

      const filterBtn = target.closest('[data-filter]');
      if (filterBtn) {
        applyFilter(filterBtn.dataset.filter);
        return;
      }

      const boxLink = target.closest('[data-box-link]');
      if (boxLink) {
        e.preventDefault();
        const boxId = boxLink.dataset.boxLink;
        if (boxId === 'all') {
          applyFilter('all', { scroll: true });
          history.replaceState(null, '', '#boxes');
        } else {
          applyFilter(boxId, { scroll: true });
          history.replaceState(null, '', '#box-' + boxId);
        }
      }
    });

    // Search interactions
    searchInput.addEventListener('focus', () => {
      if (searchInput.value.trim()) handleSearchInput();
    });
    searchInput.addEventListener('input', handleSearchInput);
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        if (!state.searchOpen && searchInput.value.trim()) handleSearchInput();
        e.preventDefault();
        setSearchActive(state.searchActive + 1);
      } else if (e.key === 'ArrowUp') {
        if (!state.searchOpen) return;
        e.preventDefault();
        setSearchActive(state.searchActive - 1);
      } else if (e.key === 'Enter') {
        if (state.searchOpen && state.searchResults.length) {
          e.preventDefault();
          const chosen = state.searchResults[Math.max(0, state.searchActive)];
          if (chosen) {
            clearSearchInput();
            goToTool(chosen.tool.id);
          }
        } else if (searchInput.value.trim()) {
          e.preventDefault();
          const results = searchTools(searchInput.value);
          if (results.length) {
            clearSearchInput();
            goToTool(results[0].tool.id);
          } else {
            toast('没找到相关工具，换个关键词试试');
          }
        }
      } else if (e.key === 'Escape') {
        if (state.searchOpen) {
          e.stopPropagation();
          closeSearch();
        }
      }
    });

    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = searchInput.value.trim();
      if (!q) {
        searchInput.focus();
        toast('先输入工具名或关键词');
        return;
      }
      const results = searchTools(q);
      if (results.length) {
        const chosen = state.searchOpen && state.searchActive >= 0 ? results[Math.min(state.searchActive, results.length - 1)] : results[0];
        clearSearchInput();
        goToTool(chosen.tool.id);
      } else {
        renderSearchResults([], q);
        toast('没找到相关工具，换个关键词试试');
      }
    });

    // CTA search button → global command palette
    const ctaSearch = $('#ctaSearch');
    if (ctaSearch) {
      ctaSearch.addEventListener('click', () => {
        if (typeof window.BOX.openCommandPalette === 'function') {
          window.BOX.openCommandPalette();
        } else {
          window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
          window.setTimeout(() => searchInput.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 420);
        }
      });
    }

    if (clearRecentBtn) {
      clearRecentBtn.addEventListener('click', () => {
        clearRecent();
        renderPinnedZone();
        toast('已清空最近使用');
      });
    }

    window.addEventListener('storage', (e) => {
      if (e.key === STORE_FAV || e.key === STORE_RECENT) {
        syncStarButtons();
        renderPinnedZone();
      }
    });

    window.addEventListener('hashchange', syncFromHash);
    syncFromHash();
  }

  /* ======================================================================
     Appearance theme: system / light / dark
     ====================================================================== */
  const STORE_THEME = 'boxwz_theme';
  const THEME_CYCLE = ['system', 'light', 'dark'];
  const THEME_META = {
    system: { label: 'AUTO', name: '跟随系统', icon: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="8.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 13.5h5M8 11v2.5M4.5 5.2h7v3.2h-7z" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>' },
    light: { label: 'LIGHT', name: '浅色', icon: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1.2v1.6M8 13.2v1.6M1.2 8h1.6M13.2 8h1.6M3.2 3.2l1.1 1.1M11.7 11.7l1.1 1.1M12.8 3.2l-1.1 1.1M4.3 11.7l-1.1 1.1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>' },
    dark: { label: 'DARK', name: '深色', icon: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.1 9.7A5.5 5.5 0 0 1 6.3 2.9 5.5 5.5 0 1 0 13.1 9.7Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>' }
  };

  function readThemePref() {
    try {
      const saved = window.localStorage.getItem(STORE_THEME);
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch (err) { /* ignore */ }
    return 'system';
  }

  function resolveTheme(pref) {
    if (pref === 'light' || pref === 'dark') return pref;
    try {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch (err) {
      return 'light';
    }
  }

  function applyTheme(pref, options) {
    const opts = options || {};
    const next = THEME_CYCLE.includes(pref) ? pref : 'system';
    const resolved = resolveTheme(next);
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.setAttribute('data-theme-pref', next);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0B0D09' : '#F4F5F3');
    if (opts.persist) {
      try { window.localStorage.setItem(STORE_THEME, next); } catch (err) { /* ignore */ }
    }
    const btn = $('#themeToggle');
    if (btn) {
      const info = THEME_META[next];
      const nextPref = THEME_CYCLE[(THEME_CYCLE.indexOf(next) + 1) % THEME_CYCLE.length];
      const ico = btn.querySelector('.theme-toggle-ico');
      const label = btn.querySelector('.theme-toggle-label');
      if (ico) ico.innerHTML = info.icon;
      if (label) label.textContent = info.label;
      btn.setAttribute('aria-label', `外观主题：${info.name}（点击切换为${THEME_META[nextPref].name}）`);
      btn.title = `外观主题：${info.name} · 点击切换（跟随系统 / 浅色 / 深色）`;
    }
    return resolved;
  }

  function initTheme() {
    const headerActions = $('.header-actions');
    if (headerActions && !$('#themeToggle')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'themeToggle';
      btn.className = 'theme-toggle';
      btn.innerHTML = '<span class="theme-toggle-ico" aria-hidden="true"></span><span class="theme-toggle-label"></span>';
      const cta = $('.header-cta', headerActions);
      const anchor = headerActions.querySelector('.header-status') || cta;
      headerActions.insertBefore(btn, anchor && anchor.parentNode === headerActions ? anchor : null);
      btn.addEventListener('click', () => {
        const current = readThemePref();
        const next = THEME_CYCLE[(THEME_CYCLE.indexOf(current) + 1) % THEME_CYCLE.length];
        const resolved = applyTheme(next, { persist: true });
        const modeName = next === 'system' ? `跟随系统（当前${resolved === 'dark' ? '深色' : '浅色'}）` : THEME_META[next].name;
        toast(`外观主题：${modeName}`);
      });
    }
    applyTheme(readThemePref(), {});
    try {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onSystemChange = () => { if (readThemePref() === 'system') applyTheme('system', {}); };
      if (mq.addEventListener) mq.addEventListener('change', onSystemChange);
      else if (mq.addListener) mq.addListener(onSystemChange);
    } catch (err) { /* ignore */ }
    window.addEventListener('storage', (event) => {
      if (event.key === STORE_THEME) applyTheme(readThemePref(), {});
    });
    window.addEventListener('boxwz:theme-refresh', () => applyTheme(readThemePref(), {}));
    window.BoxTheme = {
      apply: (pref) => applyTheme(pref, { persist: true }),
      refresh: () => applyTheme(readThemePref(), {}),
      getPref: readThemePref,
      resolve: resolveTheme
    };
  }

  /* ======================================================================
     Global command palette (Ctrl/Cmd+K or /)
     ====================================================================== */
  function initCommandPalette() {
    const headerActions = $('.header-actions');
    const isMac = /Mac|iPhone|iPad/i.test((navigator.platform || '') + ' ' + (navigator.userAgent || ''));
    const shortcutLabel = isMac ? '⌘K' : 'Ctrl K';

    if (headerActions && !$('#cmdTrigger')) {
      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.id = 'cmdTrigger';
      trigger.className = 'cmd-trigger';
      trigger.setAttribute('aria-label', '打开全局搜索（Ctrl 或 Command + K）');
      trigger.title = '全局搜索工具 · / 或 Ctrl/⌘ + K';
      trigger.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m10.2 10.2 3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span class="cmd-trigger-text">搜索工具</span><kbd class="cmd-trigger-kbd">' + shortcutLabel + '</kbd>';
      headerActions.insertBefore(trigger, headerActions.firstChild);
    }

    const wrap = document.createElement('div');
    wrap.className = 'cmdk';
    wrap.id = 'cmdk';
    wrap.hidden = true;
    wrap.innerHTML = `
      <div class="cmdk-backdrop" data-cmdk-close></div>
      <div class="cmdk-dialog" role="dialog" aria-modal="true" aria-labelledby="cmdkLabel">
        <div class="cmdk-bar">
          <span class="cmdk-mark" aria-hidden="true">${pixelIcon('fun')}</span>
          <label class="sr-only" id="cmdkLabel" for="cmdkInput">全局搜索工具</label>
          <input class="cmdk-input" id="cmdkInput" type="text" inputmode="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="搜索 ${TOOLS_INDEX.length} 件工具：名称、拼音、首字母或别名…" role="combobox" aria-expanded="true" aria-controls="cmdkList" aria-autocomplete="list" aria-activedescendant="">
          <button class="cmdk-close" id="cmdkClose" type="button" aria-label="关闭命令面板"><span>ESC</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 3.5 9 9M12.5 3.5l-9 9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button>
        </div>
        <div class="cmdk-meta">
          <span id="cmdkHint">输入工具名、拼音、首字母或别名</span>
          <span id="cmdkCount">${TOOLS_INDEX.length} TOOLS IN THE BOX</span>
        </div>
        <div class="cmdk-list" id="cmdkList" role="listbox" aria-label="工具搜索结果"></div>
        <div class="cmdk-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
          <span><kbd>↵</kbd> 打开</span>
          <span><kbd>ESC</kbd> 关闭</span>
          <span class="cmdk-foot-brand">cfi.ccwu.cc / COMMAND</span>
        </div>
      </div>`;
    document.body.appendChild(wrap);

    const input = $('#cmdkInput', wrap);
    const list = $('#cmdkList', wrap);
    const hint = $('#cmdkHint', wrap);
    const count = $('#cmdkCount', wrap);
    const closeBtn = $('#cmdkClose', wrap);
    const trigger = $('#cmdTrigger');
    const POPULAR_IDS = ['ip', 'json', 'qr', 'time', 'password', 'aes', 'base64', 'pixelpad', 'answers', 'whack'];

    let isOpen = false;
    let activeIndex = -1;
    let flat = [];
    let lastFocus = null;

    function buildGroups(query) {
      const q = query.trim();
      if (q) {
        const results = searchTools(q);
        return [{ label: '匹配结果 · RESULTS', entries: results.map((entry) => ({ entry, badge: null })) }];
      }
      const favs = getFavorites();
      const recents = getRecent();
      const groups = [];
      if (favs.length) {
        groups.push({
          label: '我的常用 · PINNED',
          entries: favs.map((id) => ({ entry: TOOL_MAP.get(id), badge: 'fav' })).filter((item) => item.entry)
        });
      }
      const favSet = new Set(favs);
      const recentOnly = recents.filter((id) => !favSet.has(id));
      if (recentOnly.length) {
        groups.push({
          label: '最近使用 · RECENT',
          entries: recentOnly.map((id) => ({ entry: TOOL_MAP.get(id), badge: 'recent' })).filter((item) => item.entry)
        });
      }
      const used = new Set([...favs, ...recents]);
      const popular = POPULAR_IDS.filter((id) => !used.has(id)).map((id) => TOOL_MAP.get(id)).filter(Boolean).slice(0, 8);
      if (popular.length) {
        groups.push({
          label: '常用推荐 · POPULAR',
          entries: popular.map((entry) => ({ entry, badge: null }))
        });
      }
      return groups;
    }

    function itemMarkup(entry, badge) {
      const { tool, box } = entry;
      const badgeHtml = badge === 'fav'
        ? '<span class="cmdk-badge cmdk-badge-fav">★ 已收藏</span>'
        : badge === 'recent'
          ? '<span class="cmdk-badge cmdk-badge-recent">最近</span>'
          : '';
      return `
        <span class="cmdk-item-icon" aria-hidden="true">${pixelIcon(box.id)}</span>
        <span class="cmdk-item-copy">
          <span class="cmdk-item-name">${tool.name}${badgeHtml}</span>
          <span class="cmdk-item-desc">${tool.desc}</span>
        </span>
        <span class="cmdk-item-meta">
          <span class="cmdk-item-box">${box.en.replace(' Box', '').toUpperCase()}</span>
          <span class="cmdk-item-id">/${tool.id}</span>
        </span>
        <span class="cmdk-item-arrow" aria-hidden="true">↗</span>`;
    }

    function render(query) {
      const q = query.trim();
      const groups = buildGroups(q);
      flat = [];
      list.innerHTML = '';
      groups.forEach((group) => {
        if (!group.entries.length) return;
        const head = document.createElement('div');
        head.className = 'cmdk-group';
        head.innerHTML = `<span>${group.label}</span><span>${String(group.entries.length).padStart(2, '0')}</span>`;
        list.appendChild(head);
        group.entries.forEach(({ entry, badge }) => {
          const idx = flat.length;
          flat.push({ entry, badge });
          const el = document.createElement('a');
          el.className = 'cmdk-item';
          el.id = 'cmdk-opt-' + idx;
          el.href = toolPath(entry.tool.id);
          el.setAttribute('role', 'option');
          el.setAttribute('aria-selected', 'false');
          el.tabIndex = -1;
          el.dataset.cmdId = entry.tool.id;
          el.innerHTML = itemMarkup(entry, badge);
          el.addEventListener('mouseenter', () => setActive(idx, false));
          el.addEventListener('click', () => closeCmd(false));
          list.appendChild(el);
        });
      });

      if (!flat.length) {
        const empty = document.createElement('div');
        empty.className = 'cmdk-empty';
        empty.innerHTML = '<span class="cmdk-empty-mark" aria-hidden="true">[ ? ]</span><strong>盒子里没找到这件工具</strong><span>换个关键词，或试试拼音 / 首字母：<code>erweima</code>、<code>ewm</code>、<code>shijianchuo</code></span>';
        list.appendChild(empty);
      }

      if (q) {
        hint.textContent = flat.length ? '↑↓ 选择 · ENTER 直达 · ESC 关闭' : '没有匹配结果，换个关键词试试';
        count.textContent = `FOUND ${String(flat.length).padStart(2, '0')} / ${TOOLS_INDEX.length}`;
      } else {
        hint.textContent = '输入工具名、拼音、首字母或别名';
        count.textContent = `${TOOLS_INDEX.length} TOOLS IN THE BOX`;
      }
      activeIndex = flat.length ? 0 : -1;
      syncActive(false);
    }

    function syncActive(scroll) {
      $$('.cmdk-item', list).forEach((el, i) => {
        const on = i === activeIndex;
        el.classList.toggle('is-active', on);
        el.setAttribute('aria-selected', on ? 'true' : 'false');
        if (on && scroll) el.scrollIntoView({ block: 'nearest' });
      });
      if (activeIndex >= 0) input.setAttribute('aria-activedescendant', 'cmdk-opt-' + activeIndex);
      else input.removeAttribute('aria-activedescendant');
    }

    function setActive(index, scroll) {
      if (!flat.length) return;
      const n = flat.length;
      activeIndex = ((index % n) + n) % n;
      syncActive(scroll !== false);
    }

    function openCmd(prefill) {
      if (isOpen) return;
      lastFocus = document.activeElement;
      isOpen = true;
      wrap.hidden = false;
      document.body.classList.add('modal-open');
      input.value = typeof prefill === 'string' ? prefill : '';
      render(input.value);
      window.requestAnimationFrame(() => {
        input.focus({ preventScroll: true });
        input.select();
      });
    }

    function closeCmd(restore) {
      if (!isOpen) return;
      isOpen = false;
      wrap.hidden = true;
      document.body.classList.remove('modal-open');
      if (restore !== false && lastFocus && document.contains(lastFocus) && typeof lastFocus.focus === 'function') {
        try { lastFocus.focus({ preventScroll: true }); } catch (err) { lastFocus.focus(); }
      }
    }

    input.addEventListener('input', () => render(input.value));
    input.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActive(activeIndex + 1, true);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive(activeIndex - 1, true);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = activeIndex >= 0 ? flat[activeIndex] : null;
        if (chosen) {
          const url = toolPath(chosen.entry.tool.id);
          closeCmd(false);
          window.location.href = url;
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeCmd(true);
      } else if (e.key === 'Tab') {
        e.preventDefault();
      }
    });

    if (trigger) trigger.addEventListener('click', () => openCmd());
    if (closeBtn) closeBtn.addEventListener('click', () => closeCmd(true));
    document.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target : null;
      const opener = target ? target.closest('[data-cmdk-open]') : null;
      if (!opener) return;
      e.preventDefault();
      openCmd();
    });
    wrap.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target && target.closest('[data-cmdk-close]')) closeCmd(true);
    });

    document.addEventListener('keydown', (e) => {
      const target = e.target instanceof Element ? e.target : null;
      const isEditable = !!target && (target.matches('input, textarea, select') || target.isContentEditable);
      const key = (e.key || '').toLowerCase();
      const cmdK = (e.ctrlKey || e.metaKey) && !e.altKey && key === 'k';
      const slash = e.key === '/' && !isEditable && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (cmdK) {
        e.preventDefault();
        if (isOpen) closeCmd(true); else openCmd();
        return;
      }
      if (slash && !isOpen) {
        e.preventDefault();
        openCmd();
        return;
      }
      if (isOpen && e.key === 'Escape' && !(target && target.id === 'cmdkInput')) {
        e.preventDefault();
        closeCmd(true);
      }
    });

    window.addEventListener('storage', (e) => {
      if (isOpen && !input.value.trim() && (e.key === STORE_FAV || e.key === STORE_RECENT)) render('');
    });

    window.BOX.openCommandPalette = (prefill) => openCmd(prefill);
  }

  /* ======================================================================
     Independent tool page
     ====================================================================== */
  function mountToolFavorite(entry, page) {
    const metaBar = $('.tool-meta', page);
    if (!metaBar || $('#toolPinToggle', page)) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'toolPinToggle';
    btn.className = 'tool-pin-toggle';
    const sync = () => {
      const on = isFavorite(entry.tool.id);
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.setAttribute('aria-label', `${on ? '取消收藏' : '收藏'} ${entry.tool.name}`);
      btn.title = on ? '取消收藏，移出我的常用' : '收藏到首页「我的常用」';
      btn.innerHTML = `${STAR_ICON_SVG}<span>${on ? '已收藏' : '收藏'}</span>`;
    };
    btn.addEventListener('click', () => {
      const on = toggleFavorite(entry.tool.id);
      sync();
      toast(on ? `已收藏「${entry.tool.name}」到我的常用` : `已取消收藏「${entry.tool.name}」`);
    });
    sync();
    metaBar.appendChild(btn);
  }

  const SHARE_ICON_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="12" cy="3.4" r="2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="4" cy="8" r="2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12.6" r="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m5.8 7 4.4-2.5M5.9 9l4.4 2.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

  async function mountToolShare(entry, page) {
    const metaBar = $('.tool-meta', page);
    if (!metaBar || $('#toolShareBtn', page)) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'toolShareBtn';
    btn.className = 'tool-share-btn';
    btn.setAttribute('aria-label', `复制「${entry.tool.name}」的页面链接`);
    btn.title = '复制工具链接';
    btn.innerHTML = `${SHARE_ICON_SVG}<span>分享</span>`;
    btn.addEventListener('click', async () => {
      const shareUrl = document.querySelector('link[rel="canonical"]')?.href || (location.origin + location.pathname);
      try {
        await copyText(shareUrl);
        toast('已复制工具链接');
      } catch (err) {
        toast('复制失败，请手动复制地址栏链接');
      }
    });
    metaBar.appendChild(btn);
  }

  /* ======================================================================
     All tools directory (/tools): sticky box filter + A–Z initial filter
     ====================================================================== */
  function initToolsDir() {
    const root = $('#allToolsDir');
    if (!root) return;
    const toolbar = $('#dirToolbar');
    const boxes = $$('.dir-box', root);
    const allTools = $$('.dir-tool', root);
    if (!toolbar || !boxes.length || !allTools.length) return;

    const boxBtns = $$('[data-dir-box]', toolbar);
    const alphaBtns = $$('[data-dir-alpha]', toolbar);
    const jumpLinks = $$('[data-dir-jump]');
    const resultEl = $('#dirResult');
    const clearBtn = $('#dirFilterClear');
    const emptyEl = $('#dirEmpty');
    const emptyReset = $('#dirEmptyReset');
    const state = { box: 'all', alpha: '' };

    function apply(opts) {
      const o = opts || {};
      let shown = 0;
      boxes.forEach((box) => {
        const boxMatch = state.box === 'all' || box.dataset.box === state.box;
        let boxCount = 0;
        $$('.dir-tool', box).forEach((tool) => {
          const toolMatch = !state.alpha || tool.dataset.initial === state.alpha;
          const visible = boxMatch && toolMatch;
          tool.hidden = !visible;
          if (visible) { boxCount += 1; shown += 1; }
        });
        box.hidden = !boxMatch || boxCount === 0;
      });
      boxBtns.forEach((btn) => {
        const active = btn.dataset.dirBox === state.box;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      alphaBtns.forEach((btn) => {
        const active = btn.dataset.dirAlpha === state.alpha;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (resultEl) resultEl.textContent = `显示 ${shown} / ${allTools.length} 件`;
      if (clearBtn) clearBtn.hidden = state.box === 'all' && !state.alpha;
      if (emptyEl) emptyEl.hidden = shown !== 0;
      root.classList.toggle('is-filtered', state.box !== 'all' || !!state.alpha);
      if (o.scroll) {
        toolbar.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      }
    }

    function setBox(box, opts) {
      const valid = box === 'all' || boxes.some((b) => b.dataset.box === box);
      state.box = valid ? box : 'all';
      apply(opts);
    }

    function reset(opts) {
      state.box = 'all';
      state.alpha = '';
      apply(opts);
    }

    function syncBoxHash(opts) {
      const m = (location.hash || '').match(/^#(?:dir-)?box-([a-z0-9-]+)$/);
      if (m && boxes.some((b) => b.dataset.box === m[1])) {
        state.box = m[1];
        apply(opts);
        return true;
      }
      return false;
    }

    boxBtns.forEach((btn) => btn.addEventListener('click', () => {
      setBox(btn.dataset.dirBox, { scroll: true });
      if (state.box === 'all' && !state.alpha) history.replaceState(null, '', '#allToolsDir');
      else if (state.box !== 'all') history.replaceState(null, '', '#box-' + state.box);
    }));

    alphaBtns.forEach((btn) => btn.addEventListener('click', () => {
      const next = btn.dataset.dirAlpha;
      state.alpha = state.alpha === next ? '' : next;
      apply({ scroll: false });
    }));

    jumpLinks.forEach((link) => link.addEventListener('click', (e) => {
      e.preventDefault();
      state.alpha = '';
      setBox(link.dataset.dirJump, { scroll: true });
      history.replaceState(null, '', '#box-' + link.dataset.dirJump);
    }));

    const doReset = () => {
      reset({ scroll: true });
      history.replaceState(null, '', '#allToolsDir');
    };
    if (clearBtn) clearBtn.addEventListener('click', doReset);
    if (emptyReset) emptyReset.addEventListener('click', doReset);

    window.addEventListener('hashchange', () => { syncBoxHash({ scroll: true }); });
    if (!syncBoxHash({ scroll: !!location.hash })) apply({});
  }

  function initToolPage() {
    const page = $('#toolPage');
    if (!page) return;
    const id = page.dataset.tool;
    const entry = TOOL_MAP.get(id);
    const mount = $('#toolRoot');
    if (!mount) return;

    if (!entry) {
      mount.innerHTML = '<div class="alert alert-error">找不到这件工具，请回到首页重新选择。</div>';
      return;
    }

    const { tool, box } = entry;
    document.title = `${tool.name} · ${box.en} 在线工具 — cfi.ccwu.cc`;
    page.dataset.box = box.id;
    recordRecent(id);
    mountToolFavorite(entry, page);
    mountToolShare(entry, page);

    let cleanup = null;
    function runCleanup() {
      if (typeof cleanup === 'function') {
        try { cleanup(); } catch (err) { /* ignore cleanup errors */ }
        cleanup = null;
      }
    }

    mount.innerHTML = '';
    const ctx = createCtx(entry);
    try {
      const factory = window.BoxTools && window.BoxTools[tool.id];
      if (typeof factory !== 'function') throw new Error('Tool handler missing: ' + tool.id);
      const result = factory(mount, ctx);
      if (typeof result === 'function') cleanup = result;
    } catch (err) {
      console.error('[cfi.ccwu.cc] failed to open tool:', err);
      mount.innerHTML = '';
      const alert = document.createElement('div');
      alert.className = 'alert alert-error';
      alert.textContent = '这件工具暂时没能打开，请刷新页面后再试一次。';
      mount.appendChild(alert);
    }

    window.addEventListener('pagehide', runCleanup, { once: true });
  }

  /* ---------- Catalog-driven copy ---------- */
  function syncCatalogCounts() {
    $$('[data-tool-count]').forEach((el) => { el.textContent = String(TOOLS_INDEX.length); });
    $$('[data-box-count]').forEach((el) => { el.textContent = String(BOXES.length); });
  }

  /* ---------- Offline PWA service worker ---------- */
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    const host = location.hostname;
    const okProto = location.protocol === 'https:' || host === 'localhost' || host === '127.0.0.1';
    if (!okProto) return;
    const doRegister = () => {
      const appScript = document.querySelector('script[src*="/assets/js/app.js"]');
      const appVer = appScript ? new URL(appScript.src, location.href).searchParams.get('v') : '';
      const swUrl = '/sw.js' + (appVer ? '?v=' + encodeURIComponent(appVer) : '');
      const hadController = !!navigator.serviceWorker.controller;
      let refreshing = false;
      // 新版 Service Worker 接管后自动刷新一次，让访客立刻拿到新页面与新资源
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || refreshing) return;
        refreshing = true;
        location.reload();
      });
      navigator.serviceWorker.register(swUrl, { scope: '/', updateViaCache: 'none' })
        .then((reg) => { try { reg.update(); } catch (err) { /* ignore */ } })
        .catch((err) => console.warn('[cfi.ccwu.cc] Service worker registration failed:', err));
    };
    if (document.readyState === 'complete') doRegister();
    else window.addEventListener('load', doRegister, { once: true });
  }

  /* ---------- Bootstrap ---------- */
  initTheme();
  initCommandPalette();
  syncCatalogCounts();
  registerServiceWorker();
  if ($('#boxesGrid')) initHome();
  if ($('#allToolsDir')) initToolsDir();
  if ($('#toolPage')) initToolPage();
})();
