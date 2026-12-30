/* cfi.ccwu.cc — v3.8.0 Tier List Maker (toolfk-inspired)
   tierlist: drag / tap-to-place tier board with text & image items, PNG export and JSON project files.
   Everything runs locally in the browser. */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;
  const STORE_KEY = 'box_wz_tierlist_v1';
  const ITEM_H = 64, MAX_TEXT_W = 228, LABEL_W = 112, CANVAS_W = 1400, PAD = 44, GAP = 8;

  let uidCounter = 0;
  function uid(prefix) { uidCounter += 1; return (prefix || 'i') + '-' + Date.now().toString(36) + '-' + uidCounter; }

  function demoState() {
    return {
      title: '我的分级榜',
      tiers: [
        { id: uid('t'), label: 'S', color: '#ff8a80', items: [] },
        { id: uid('t'), label: 'A', color: '#ffc078', items: [] },
        { id: uid('t'), label: 'B', color: '#ffe58a', items: [] },
        { id: uid('t'), label: 'C', color: '#b9e88a', items: [] },
        { id: uid('t'), label: 'D', color: '#8ecbff', items: [] }
      ],
      pool: ['咖啡', '奶茶', '火锅', '烧烤', '寿司', '披萨'].map((text) => ({ id: uid('i'), type: 'text', text }))
    };
  }

  const TIER_COLORS = ['#ff8a80', '#ffc078', '#ffe58a', '#b9e88a', '#8ecbff', '#c7b3ff', '#ffa8d4', '#b8f2e6'];

  function normalizeState(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.tiers)) return null;
    const cleanItems = (arr) => (Array.isArray(arr) ? arr : []).filter((it) => it && (it.type === 'image' ? typeof it.img === 'string' : typeof it.text === 'string'))
      .map((it) => ({ id: it.id || uid('i'), type: it.type === 'image' ? 'image' : 'text', text: it.type === 'image' ? '' : String(it.text).slice(0, 80), img: it.type === 'image' ? it.img : '', name: it.name ? String(it.name) : '' }));
    const tiers = raw.tiers.slice(0, 10).map((t, i) => ({
      id: t.id || uid('t'), label: String(t.label == null ? '' : t.label).slice(0, 6) || String(i + 1),
      color: /^#[0-9a-f]{6}$/i.test(t.color || '') ? t.color : TIER_COLORS[i % TIER_COLORS.length], items: cleanItems(t.items)
    }));
    if (tiers.length < 2) return null;
    return { title: String(raw.title || '我的分级榜').slice(0, 60), tiers, pool: cleanItems(raw.pool) };
  }

  function getItem(state, id) {
    for (let i = 0; i < state.pool.length; i++) if (state.pool[i].id === id) return { list: state.pool, index: i, item: state.pool[i], where: 'pool' };
    for (const tier of state.tiers) {
      for (let i = 0; i < tier.items.length; i++) if (tier.items[i].id === id) return { list: tier.items, index: i, item: tier.items[i], where: tier.id };
    }
    return null;
  }

  function removeItem(state, id) {
    const found = getItem(state, id);
    if (!found) return null;
    found.list.splice(found.index, 1);
    return found.item;
  }

  BT.tierlist = function (root, ctx) {
    let state = demoState();
    let selectedId = '';
    let dragId = '';

    root.innerHTML = `
      <div class="panel tl-panel">
        <div class="tl-toolbar">
          <div class="field tl-title-field"><label class="field-label" for="tlTitle">榜单标题</label><input class="input" id="tlTitle" type="text" maxlength="60" value="我的分级榜" autocomplete="off"></div>
          <div class="tl-toolbar-actions">
            <button class="btn btn-primary btn-sm" type="button" data-tl-action="png">导出 PNG 榜单</button>
            <button class="btn btn-ghost btn-sm" type="button" data-tl-action="export-json">导出工程 JSON</button>
            <button class="btn btn-ghost btn-sm" type="button" data-tl-action="import-json">导入 JSON</button>
            <button class="btn btn-ghost btn-sm" type="button" data-tl-action="reset">重置示例</button>
            <input type="file" id="tlJsonFile" accept="application/json,.json" hidden>
            <input type="file" id="tlImgFile" accept="image/*" multiple hidden>
          </div>
        </div>
        <div class="tl-hint">把条目拖到分级行里，或先点选条目再点目标分级行；拖动条目可调整先后顺序，点条目右上角 × 可删除。</div>
        <div class="tl-board" id="tlBoard"></div>
        <div class="tl-board-actions">
          <button class="btn btn-ghost btn-sm" type="button" data-tl-action="add-row">＋ 添加分级行</button>
          <span class="hint">行名称与颜色都可以直接修改</span>
        </div>
        <div class="tl-pool-wrap">
          <div class="tl-pool-head">
            <div class="tl-pool-title"><strong>待分级条目</strong><span class="hint" id="tlPoolCount"></span></div>
            <div class="tl-add-row">
              <input class="input input-sm" id="tlNewText" type="text" maxlength="40" placeholder="输入文字条目，回车添加" autocomplete="off">
              <button class="btn btn-secondary btn-sm" type="button" data-tl-action="add-text">添加文字</button>
              <button class="btn btn-ghost btn-sm" type="button" data-tl-action="add-image">添加图片</button>
            </div>
          </div>
          <div class="tl-pool-list" id="tlPool"></div>
        </div>
        <div class="alert alert-error" id="tlError" hidden></div>
        <p class="hint">所有条目与图片只保存在当前浏览器中，不会上传；导出的 PNG 与 JSON 工程在本地生成。图片条目会等比缩略，单张不超过 20 MB。</p>
      </div>`;

    const board = $('#tlBoard', root), poolEl = $('#tlPool', root), titleInput = $('#tlTitle', root), err = $('#tlError', root);
    const jsonInput = $('#tlJsonFile', root), imgInput = $('#tlImgFile', root);

    function showErr(msg) { err.textContent = msg || ''; err.hidden = !msg; }

    function save() {
      try {
        const raw = JSON.stringify(state);
        if (raw.length > 2600000) return; // images too large for localStorage: keep session state only
        localStorage.setItem(STORE_KEY, raw);
      } catch (_) { /* ignore quota / privacy mode */ }
    }

    function loadSaved() {
      try {
        const raw = localStorage.getItem(STORE_KEY);
        if (!raw) return null;
        return normalizeState(JSON.parse(raw));
      } catch (_) { return null; }
    }

    function itemHTML(it) {
      const selected = it.id === selectedId ? ' is-selected' : '';
      const del = `<button class="tl-item-del" type="button" data-tl-del="${esc(it.id)}" title="删除条目" aria-label="删除条目">×</button>`;
      if (it.type === 'image') {
        return `<div class="tl-item tl-item-img${selected}" draggable="true" data-tl-item="${esc(it.id)}" title="${esc(it.name || '图片条目')}"><img src="${esc(it.img)}" alt="${esc(it.name || '条目图片')}" draggable="false">${del}</div>`;
      }
      return `<div class="tl-item${selected}" draggable="true" data-tl-item="${esc(it.id)}" title="${esc(it.text)}"><span>${esc(it.text)}</span>${del}</div>`;
    }

    function renderBoard() {
      board.innerHTML = state.tiers.map((tier, idx) => `
        <div class="tl-row" data-tl-tier="${esc(tier.id)}">
          <div class="tl-label" style="background:${esc(tier.color)}">
            <input class="tl-label-input" type="text" maxlength="6" value="${esc(tier.label)}" data-tl-tier-label="${esc(tier.id)}" aria-label="第 ${idx + 1} 行分级名称">
            <div class="tl-label-tools">
              <input type="color" class="tl-color" value="${esc(tier.color)}" data-tl-tier-color="${esc(tier.id)}" aria-label="第 ${idx + 1} 行颜色">
              <button class="tl-row-del" type="button" data-tl-action="del-row" data-row="${esc(tier.id)}" title="删除该分级行" aria-label="删除该分级行">×</button>
            </div>
          </div>
          <div class="tl-items" data-tl-drop="tier" data-tier-id="${esc(tier.id)}">
            ${tier.items.length ? tier.items.map(itemHTML).join('') : '<span class="tl-empty">拖到这里，或点选条目后再点这一行</span>'}
          </div>
        </div>`).join('');
      poolEl.innerHTML = state.pool.length ? state.pool.map(itemHTML).join('') : '<span class="tl-empty">条目池是空的，先添加文字或图片条目</span>';
      const total = state.pool.length + state.tiers.reduce((s, t) => s + t.items.length, 0);
      $('#tlPoolCount', root).textContent = `待分级 ${state.pool.length} 个 · 全部 ${total} 个`;
    }

    function addTextItem() {
      const el = $('#tlNewText', root);
      const text = el.value.trim();
      if (!text) { showErr('请输入要添加的文字条目。'); el.focus(); return; }
      showErr('');
      state.pool.push({ id: uid('i'), type: 'text', text: text.slice(0, 40) });
      el.value = '';
      save(); renderBoard();
    }

    function downscaleImage(file) {
      return new Promise((resolve, reject) => {
        if (!file || !/^image\//.test(file.type || '')) { reject(new Error('请选择图片文件')); return; }
        if (file.size > 20 * 1024 * 1024) { reject(new Error('图片 ' + file.name + ' 超过 20 MB，请压缩后再添加')); return; }
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          try {
            const max = 220;
            const s = Math.min(1, max / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
            const w = Math.max(1, Math.round((img.naturalWidth || 1) * s));
            const h = Math.max(1, Math.round((img.naturalHeight || 1) * s));
            const c = document.createElement('canvas'); c.width = w; c.height = h;
            const g = c.getContext('2d');
            g.imageSmoothingQuality = 'high';
            g.drawImage(img, 0, 0, w, h);
            const hasAlpha = /png|webp|gif/i.test(file.type || '');
            resolve(hasAlpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.86));
          } catch (e) { reject(e); }
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片解码失败：' + file.name)); };
        img.src = url;
      });
    }

    async function addImages(fileList) {
      const files = Array.from(fileList || []).filter(Boolean);
      if (!files.length) return;
      showErr('');
      const errors = [];
      for (const f of files.slice(0, 30)) {
        try {
          const data = await downscaleImage(f);
          state.pool.push({ id: uid('i'), type: 'image', text: '', img: data, name: f.name || '图片' });
        } catch (e) { errors.push(e.message || String(e)); }
      }
      save(); renderBoard();
      if (errors.length) showErr(errors.join('；'));
    }

    function moveItemTo(itemId, targetTierId, beforeId, toPool) {
      const item = removeItem(state, itemId);
      if (!item) return;
      if (toPool) { state.pool.push(item); return; }
      const tier = state.tiers.find((t) => t.id === targetTierId);
      if (!tier) { state.pool.push(item); return; }
      const at = beforeId ? tier.items.findIndex((it) => it.id === beforeId) : -1;
      if (at >= 0) tier.items.splice(at, 0, item); else tier.items.push(item);
    }

    /* ---------- Canvas export ---------- */
    function wrapCanvasText(g, text, maxW, maxLines) {
      const chars = Array.from(String(text || ''));
      const lines = []; let line = '';
      for (const ch of chars) {
        if (ch === '\n') { lines.push(line); line = ''; continue; }
        const test = line + ch;
        if (g.measureText(test).width > maxW && line) { lines.push(line); line = ch; } else line = test;
      }
      if (line || !lines.length) lines.push(line);
      if (lines.length > maxLines) { const kept = lines.slice(0, maxLines); kept[maxLines - 1] = kept[maxLines - 1].slice(0, Math.max(1, kept[maxLines - 1].length - 1)) + '…'; return kept; }
      return lines;
    }

    function measureItem(g, it) {
      if (it.type === 'image') return { w: 72, h: 64 };
      g.font = '600 16px "Inter", "PingFang SC", "Microsoft YaHei", sans-serif';
      const lines = wrapCanvasText(g, it.text, MAX_TEXT_W - 26, 2);
      const w = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width), 38)) + 26;
      return { w: Math.max(64, Math.min(MAX_TEXT_W, w)), h: ITEM_H, lines };
    }

    const imgCache = new Map();

    function drawToCanvas() {
      const c = document.createElement('canvas');
      const g = c.getContext('2d');
      const fontUI = '"Inter", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      const fontDisplay = '"Space Grotesk", "Inter", "PingFang SC", "Microsoft YaHei", sans-serif';
      const itemsAreaW = CANVAS_W - PAD * 2 - LABEL_W - 28;
      const rows = state.tiers.map((tier) => {
        const measured = tier.items.map((it) => ({ it, ...measureItem(g, it) }));
        const lines = []; let cur = [], curW = 0;
        measured.forEach((m) => {
          if (cur.length && curW + GAP + m.w > itemsAreaW) { lines.push(cur); cur = []; curW = 0; }
          cur.push(m);
          curW += (cur.length > 1 ? GAP : 0) + m.w;
        });
        if (cur.length) lines.push(cur);
        const rowH = Math.max(76, lines.length * ITEM_H + Math.max(1, lines.length) * GAP);
        return { tier, lines, rowH };
      });
      const headerH = 64;
      const rowsH = rows.reduce((s, r) => s + r.rowH, 0);
      const canvasH = PAD + headerH + rowsH + 46 + PAD / 2;
      c.width = CANVAS_W * 2; c.height = Math.round(canvasH * 2);
      g.scale(2, 2);
      g.fillStyle = '#F4F5F3'; g.fillRect(0, 0, CANVAS_W, canvasH);

      g.fillStyle = '#14170F';
      g.font = '700 34px ' + fontDisplay; g.textBaseline = 'top'; g.textAlign = 'left';
      const title = (titleInput.value || '我的分级榜').trim() || '我的分级榜';
      g.fillText(title, PAD, PAD - 4);
      g.font = '600 13px ' + fontDisplay; g.fillStyle = '#6B7065'; g.textAlign = 'right';
      g.fillText('cfi.ccwu.cc · TIER LIST', CANVAS_W - PAD, PAD + 13);

      let y = PAD + headerH;
      rows.forEach(({ tier, lines, rowH }) => {
        g.fillStyle = '#FFFFFF'; g.fillRect(PAD, y, CANVAS_W - PAD * 2, rowH);
        g.strokeStyle = '#14170F'; g.lineWidth = 1.5; g.strokeRect(PAD, y, CANVAS_W - PAD * 2, rowH);

        g.fillStyle = tier.color && /^#[0-9a-f]{6}$/i.test(tier.color) ? tier.color : '#D4FF33';
        g.fillRect(PAD, y, LABEL_W, rowH);
        g.strokeRect(PAD, y, LABEL_W, rowH);
        let labelSize = 32;
        g.font = '700 ' + labelSize + 'px ' + fontDisplay;
        const label = tier.label || '';
        while (g.measureText(label).width > LABEL_W - 20 && labelSize > 12) { labelSize -= 2; g.font = '700 ' + labelSize + 'px ' + fontDisplay; }
        g.fillStyle = '#14170F'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(label, PAD + LABEL_W / 2, y + rowH / 2 + 1, LABEL_W - 18);

        let lineY = y + Math.max(GAP, Math.round((rowH - (lines.length * ITEM_H + (lines.length - 1) * GAP)) / 2));
        lines.forEach((line) => {
          let x = PAD + LABEL_W + 14;
          line.forEach((m) => {
            g.fillStyle = '#FFFFFF'; g.fillRect(x, lineY, m.w, m.h);
            g.strokeStyle = '#14170F'; g.lineWidth = 1.25; g.strokeRect(x, lineY, m.w, m.h);
            if (m.it.type === 'image') {
              g.fillStyle = '#F4F5F3'; g.fillRect(x + 3, lineY + 3, m.w - 6, m.h - 6);
              const im = imgCache.get(m.it.img);
              try {
                if (im) {
                  const iw = im.naturalWidth || 1, ih = im.naturalHeight || 1;
                  const s = Math.min((m.w - 10) / iw, (m.h - 10) / ih);
                  const dw = iw * s, dh = ih * s;
                  g.drawImage(im, x + (m.w - dw) / 2, lineY + (m.h - dh) / 2, dw, dh);
                }
              } catch (_) { /* ignore */ }
            } else {
              g.fillStyle = '#14170F'; g.font = '600 16px ' + fontUI; g.textAlign = 'center'; g.textBaseline = 'middle';
              g.fillText(m.lines[0] || '', x + m.w / 2, lineY + m.h / 2 - (m.lines.length > 1 ? 9 : 0), m.w - 14);
              if (m.lines[1]) g.fillText(m.lines[1], x + m.w / 2, lineY + m.h / 2 + 10, m.w - 14);
            }
            x += m.w + GAP;
          });
          lineY += ITEM_H + GAP;
        });
        y += rowH;
      });

      g.fillStyle = '#6B7065'; g.font = '500 12px ' + fontUI; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillText('本地生成 · 图片与数据不上传', PAD, canvasH - 28);
      return c;
    }

    function preloadImages() {
      const srcs = [];
      state.tiers.forEach((t) => t.items.forEach((it) => { if (it.type === 'image') srcs.push(it.img); }));
      state.pool.forEach((it) => { if (it.type === 'image') srcs.push(it.img); });
      return Promise.all(srcs.map((src) => new Promise((resolve) => {
        if (imgCache.has(src)) { resolve(); return; }
        const im = new Image();
        im.onload = () => { imgCache.set(src, im); resolve(); };
        im.onerror = () => resolve();
        im.src = src;
      })));
    }

    async function exportPng() {
      showErr('');
      await preloadImages();
      const canvas = drawToCanvas();
      canvas.toBlob((blob) => {
        if (!blob) { showErr('图片导出失败，请重试。'); return; }
        const name = ((titleInput.value || 'tier-list').trim().replace(/[\\/:*?"<>|]+/g, '_') || 'tier-list') + '.png';
        ctx.download(name, blob);
        ctx.toast('榜单 PNG 已生成');
      }, 'image/png');
    }

    function exportJson() {
      const data = Object.assign({ v: 1, title: (titleInput.value || '我的分级榜').trim() || '我的分级榜' }, state);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      ctx.download(((titleInput.value || 'tier-list').trim() || 'tier-list') + '.json', blob);
      ctx.toast('工程 JSON 已导出');
    }

    function importJson(file) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = normalizeState(JSON.parse(String(reader.result || '')));
          if (!parsed) throw new Error('JSON 结构不符合分级榜工程格式');
          state = parsed; selectedId = ''; titleInput.value = state.title;
          showErr(''); save(); renderBoard();
          ctx.toast('已导入分级榜工程');
        } catch (e) { showErr('导入失败：' + (e.message || 'JSON 解析失败')); }
      };
      reader.onerror = () => showErr('读取 JSON 文件失败。');
      reader.readAsText(file, 'utf-8');
    }

    /* ---------- Events ---------- */
    titleInput.addEventListener('input', () => { state.title = titleInput.value; save(); });
    $('#tlNewText', root).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addTextItem(); } });

    root.addEventListener('click', (e) => {
      const action = e.target instanceof Element ? e.target.closest('[data-tl-action]') : null;
      if (action) {
        const act = action.dataset.tlAction;
        if (act === 'png') { exportPng(); return; }
        if (act === 'export-json') { exportJson(); return; }
        if (act === 'import-json') { jsonInput.value = ''; jsonInput.click(); return; }
        if (act === 'reset') { state = demoState(); selectedId = ''; titleInput.value = state.title; showErr(''); save(); renderBoard(); ctx.toast('已恢复示例榜单'); return; }
        if (act === 'add-row') {
          if (state.tiers.length >= 10) { showErr('最多支持 10 个分级行。'); return; }
          const nextLabel = String.fromCharCode(65 + state.tiers.length);
          state.tiers.push({ id: uid('t'), label: nextLabel, color: TIER_COLORS[state.tiers.length % TIER_COLORS.length], items: [] });
          save(); renderBoard(); return;
        }
        if (act === 'del-row') {
          if (state.tiers.length <= 2) { showErr('至少保留 2 个分级行。'); return; }
          const id = action.dataset.row;
          const idx = state.tiers.findIndex((t) => t.id === id);
          if (idx >= 0) { const [removed] = state.tiers.splice(idx, 1); state.pool.push(...removed.items); }
          save(); renderBoard(); return;
        }
        if (act === 'add-text') { addTextItem(); return; }
        if (act === 'add-image') { imgInput.value = ''; imgInput.click(); return; }
      }
      const delEl = e.target instanceof Element ? e.target.closest('[data-tl-del]') : null;
      if (delEl) {
        const id = delEl.dataset.tlDel;
        removeItem(state, id); if (selectedId === id) selectedId = '';
        save(); renderBoard(); return;
      }
      const itemEl = e.target instanceof Element ? e.target.closest('[data-tl-item]') : null;
      if (itemEl) {
        const id = itemEl.dataset.tlItem;
        selectedId = selectedId === id ? '' : id;
        renderBoard(); return;
      }
      const row = e.target instanceof Element ? e.target.closest('.tl-row') : null;
      if (row && selectedId) {
        const tierId = row.dataset.tlTier;
        if (tierId) { moveItemTo(selectedId, tierId, null, false); selectedId = ''; save(); renderBoard(); return; }
      }
      if (e.target instanceof Element && e.target.closest('#tlPool') && selectedId) {
        moveItemTo(selectedId, null, null, true); selectedId = ''; save(); renderBoard();
      }
    });

    root.addEventListener('input', (e) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      if (t.matches('[data-tl-tier-label]')) {
        const tier = state.tiers.find((x) => x.id === t.dataset.tlTierLabel);
        if (tier) { tier.label = t.value.slice(0, 6); save(); }
      } else if (t.matches('[data-tl-tier-color]')) {
        const tier = state.tiers.find((x) => x.id === t.dataset.tlTierColor);
        if (tier) { tier.color = t.value; const cell = t.closest('.tl-label'); if (cell) cell.style.background = t.value; save(); }
      }
    });
    root.addEventListener('change', (e) => {
      const t = e.target;
      if (t === jsonInput && t.files && t.files[0]) importJson(t.files[0]);
      if (t === imgInput && t.files && t.files.length) addImages(t.files);
      if (t instanceof Element && t.matches('[data-tl-tier-color]')) {
        const tier = state.tiers.find((x) => x.id === t.dataset.tlTierColor);
        if (tier) { tier.color = t.value; save(); }
      }
    });

    /* Drag & drop */
    root.addEventListener('dragstart', (e) => {
      const itemEl = e.target instanceof Element ? e.target.closest('[data-tl-item]') : null;
      if (!itemEl) return;
      dragId = itemEl.dataset.tlItem;
      selectedId = dragId;
      itemEl.classList.add('is-dragging');
      if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); }
    });
    root.addEventListener('dragend', () => { dragId = ''; renderBoard(); });

    function dropPosition(container, e) {
      const itemTarget = e.target instanceof Element ? e.target.closest('[data-tl-item]') : null;
      if (!itemTarget || !container.contains(itemTarget) || itemTarget.dataset.tlItem === dragId) return { beforeId: null };
      const r = itemTarget.getBoundingClientRect();
      const isBefore = e.clientX < r.left + r.width / 2;
      if (isBefore) return { beforeId: itemTarget.dataset.tlItem };
      const items = Array.from(container.querySelectorAll('[data-tl-item]'));
      const idx = items.indexOf(itemTarget);
      return { beforeId: idx >= 0 && items[idx + 1] ? items[idx + 1].dataset.tlItem : null };
    }

    function handleDrop(e) {
      const id = dragId || (e.dataTransfer ? e.dataTransfer.getData('text/plain') : '');
      if (!id) return;
      e.preventDefault();
      const tierRow = e.target instanceof Element ? e.target.closest('[data-tl-drop="tier"]') : null;
      if (tierRow) {
        const pos = dropPosition(tierRow, e);
        moveItemTo(id, tierRow.dataset.tierId, pos.beforeId, false);
      } else if (e.target instanceof Element && e.target.closest('#tlPool')) {
        if (!getItem(state, id) || getItem(state, id).where !== 'pool') moveItemTo(id, null, null, true);
      } else return;
      dragId = ''; selectedId = ''; save(); renderBoard();
    }
    root.addEventListener('dragover', (e) => {
      if (!dragId) return;
      const zone = e.target instanceof Element ? e.target.closest('[data-tl-drop="tier"], #tlPool') : null;
      if (!zone) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      zone.classList.add('is-over');
    });
    root.addEventListener('dragleave', (e) => {
      const zone = e.target instanceof Element ? e.target.closest('[data-tl-drop="tier"], #tlPool') : null;
      if (zone && !zone.contains(e.relatedTarget)) zone.classList.remove('is-over');
    });
    root.addEventListener('drop', handleDrop);

    const saved = loadSaved();
    if (saved) state = saved;
    titleInput.value = state.title;
    renderBoard();
  };
})();