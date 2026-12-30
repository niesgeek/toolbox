/* cfi.ccwu.cc — v3.6.0 TinyWow-inspired tools
   avatar / imgcollage / imgfilter / imgborder / csvxlsx / csvsplit
   All processing runs locally in the browser (Canvas + JSZip). */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;
  const MAX_LOAD_DIM = 3200;

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  function fmtBytes(n) {
    if (!Number.isFinite(n)) return '0 B';
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  }

  function imgW(src) { return src.naturalWidth || src.width || 0; }
  function imgH(src) { return src.naturalHeight || src.height || 0; }

  function rrPath(g, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r || 0, Math.min(w, h) / 2));
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }

  function drawCover(g, src, x, y, w, h, zoom, panX, panY) {
    const sw = imgW(src), sh = imgH(src);
    const z = zoom || 1;
    const s = Math.max(w / sw, h / sh) * z;
    const dw = sw * s, dh = sh * s;
    const dx = x + (w - dw) / 2 + (panX || 0);
    const dy = y + (h - dh) / 2 + (panY || 0);
    g.drawImage(src, dx, dy, dw, dh);
  }

  /* Normalize an uploaded image: downscale huge photos to keep Canvas memory sane. */
  function loadImageFile(file, maxDim, maxBytes) {
    return new Promise((resolve, reject) => {
      if (!file) { reject(new Error('没有选择文件')); return; }
      const isImage = (file.type && file.type.indexOf('image/') === 0) || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name || '');
      if (!isImage) { reject(new Error('请选择图片文件（PNG / JPG / WebP / GIF）')); return; }
      const limit = maxBytes || (30 * 1024 * 1024);
      if (file.size > limit) { reject(new Error('图片超过 ' + Math.round(limit / 1048576) + ' MB，请压缩后再试')); return; }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        try {
          const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          if (!w || !h) { reject(new Error('图片尺寸无效')); return; }
          const cap = maxDim || MAX_LOAD_DIM;
          if (Math.max(w, h) <= cap) { img._thumbUrl = file; resolve(img); return; }
          const k = cap / Math.max(w, h);
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w * k));
          c.height = Math.max(1, Math.round(h * k));
          const g = c.getContext('2d');
          g.imageSmoothingQuality = 'high';
          g.drawImage(img, 0, 0, c.width, c.height);
          c._thumbUrl = file;
          resolve(c);
        } catch (err) { reject(err); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片解码失败，请换一张图片')); };
      img.src = url;
    });
  }

  /* Upload thumbnails may be either a File (object URL) or a dataURL (demo). */
  function thumbSrc(src) {
    if (src && src._thumbUrl instanceof File) return URL.createObjectURL(src._thumbUrl);
    if (src && src._thumbUrl && typeof src._thumbUrl === 'string') return src._thumbUrl;
    return src && src.src ? src.src : '';
  }

  /* Deterministic local demo artwork drawn on Canvas (no network / no external assets). */
  function demoImage(w, h, variant) {
    const c = document.createElement('canvas');
    c.width = w || 900; c.height = h || 640;
    const g = c.getContext('2d');
    const v = (variant || 0) % 3;
    const pals = [
      { sky: ['#D4FF33', '#7CC9FF'], sun: '#FF6B4A', m1: '#24513F', m2: '#12251D', sea: '#B9EAFF', card: '#FFFFFF', ink: '#14170F' },
      { sky: ['#FFE29A', '#FF8A66'], sun: '#FFF7E2', m1: '#6A3A7A', m2: '#2A1738', sea: '#FFD3B8', card: '#FFF9EF', ink: '#2A1738' },
      { sky: ['#7CD2FF', '#E1FF8A'], sun: '#FFFFFF', m1: '#1B5C6B', m2: '#0B2C36', sea: '#C9F3FF', card: '#F7FFE7', ink: '#0B2C36' }
    ][v];
    const W = c.width, H = c.height;

    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, pals.sky[0]);
    sky.addColorStop(1, pals.sky[1]);
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    // pixel sun
    const sx = Math.round(W * (v === 1 ? 0.24 : 0.72));
    const sy = Math.round(H * 0.26);
    const r = Math.round(Math.min(W, H) * 0.14);
    g.fillStyle = pals.sun;
    g.beginPath(); g.arc(sx, sy, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.28)';
    g.beginPath(); g.arc(sx - r * 0.28, sy - r * 0.28, r * 0.42, 0, Math.PI * 2); g.fill();

    // clouds
    g.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 3; i++) {
      const cx = ((i * 0.37 + 0.08 + v * 0.11) % 0.86) * W;
      const cy = H * (0.15 + i * 0.07);
      const cw = W * 0.13;
      g.fillRect(Math.round(cx), Math.round(cy), Math.round(cw), Math.round(H * 0.022));
      g.fillRect(Math.round(cx + cw * 0.22), Math.round(cy - H * 0.028), Math.round(cw * 0.55), Math.round(H * 0.03));
    }

    // layered hills
    const horizon = H * 0.62;
    g.fillStyle = pals.m1;
    g.beginPath();
    g.moveTo(0, horizon + H * 0.04);
    g.lineTo(W * 0.18, horizon - H * 0.16);
    g.lineTo(W * 0.34, horizon + H * 0.02);
    g.lineTo(W * 0.54, horizon - H * 0.21);
    g.lineTo(W * 0.76, horizon + H * 0.01);
    g.lineTo(W * 0.9, horizon - H * 0.1);
    g.lineTo(W, horizon + H * 0.03);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.closePath();
    g.fill();

    g.fillStyle = pals.m2;
    g.beginPath();
    g.moveTo(0, horizon + H * 0.12);
    g.quadraticCurveTo(W * 0.22, horizon - H * 0.02, W * 0.48, horizon + H * 0.12);
    g.quadraticCurveTo(W * 0.74, horizon + H * 0.24, W, horizon + H * 0.08);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.closePath();
    g.fill();

    // sea / foreground band
    const seaY = Math.round(H * 0.8);
    g.fillStyle = pals.sea;
    g.fillRect(0, seaY, W, H - seaY);
    g.strokeStyle = 'rgba(20,23,15,0.18)';
    g.lineWidth = Math.max(1, Math.round(W / 450));
    for (let i = 1; i <= 4; i++) {
      const yy = seaY + Math.round((H - seaY) * (i / 5));
      g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.stroke();
    }
    for (let i = 1; i < 9; i++) {
      const xx = Math.round(W * (i / 9));
      g.beginPath(); g.moveTo(xx, seaY); g.lineTo(xx, H); g.stroke();
    }

    // badge card
    const bw = Math.round(W * 0.29), bh = Math.round(H * 0.17);
    const bx = Math.round(W * 0.055), by = Math.round(H * 0.055);
    g.fillStyle = pals.card;
    g.fillRect(bx, by, bw, bh);
    g.strokeStyle = pals.ink;
    g.lineWidth = Math.max(2, Math.round(W / 260));
    g.strokeRect(bx, by, bw, bh);
    g.fillStyle = pals.ink;
    g.font = '700 ' + Math.max(12, Math.round(bh * 0.36)) + 'px "Courier New", monospace';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText('DEMO 0' + (v + 1), bx + bw * 0.1, by + bh * 0.38);
    g.font = '600 ' + Math.max(9, Math.round(bh * 0.2)) + 'px "Courier New", monospace';
    g.fillText('cfi.ccwu.cc', bx + bw * 0.1, by + bh * 0.7);
    // small acid box mark
    const bs = Math.round(bh * 0.42);
    g.fillStyle = '#D4FF33';
    g.fillRect(bx + bw - bs - bh * 0.14, by + (bh - bs) / 2, bs, bs);
    g.strokeStyle = pals.ink;
    g.lineWidth = Math.max(1.5, Math.round(W / 400));
    g.strokeRect(bx + bw - bs - bh * 0.14, by + (bh - bs) / 2, bs, bs);

    // pixel dots accent
    g.fillStyle = 'rgba(20,23,15,0.5)';
    const dot = Math.max(2, Math.round(W / 180));
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
      g.fillRect(Math.round(W * 0.86 + i * dot * 2.2), Math.round(H * 0.88 + j * dot * 2.2), dot, dot);
    }

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.src = c.toDataURL('image/png');
    });
  }

  function bindDrop(zone, fileInput, onFiles) {
    zone.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      fileInput.click();
    });
    zone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
    });
    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => {
      e.preventDefault(); e.stopPropagation(); zone.classList.add('is-drag');
    }));
    ['dragleave', 'dragend'].forEach((ev) => zone.addEventListener(ev, (e) => {
      e.preventDefault(); zone.classList.remove('is-drag');
    }));
    zone.addEventListener('drop', (e) => {
      e.preventDefault(); e.stopPropagation(); zone.classList.remove('is-drag');
      const files = e.dataTransfer && e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
      if (files.length) onFiles(files);
    });
    fileInput.addEventListener('change', () => {
      const files = fileInput.files ? Array.from(fileInput.files) : [];
      if (files.length) onFiles(files);
      fileInput.value = '';
    });
  }

  function bindPaste(root, onFiles) {
    const handler = (ev) => {
      if (!root.isConnected) { document.removeEventListener('paste', handler); return; }
      const tag = (ev.target && ev.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      const files = ev.clipboardData && ev.clipboardData.files ? Array.from(ev.clipboardData.files) : [];
      const imgs = files.filter((f) => f.type && f.type.indexOf('image/') === 0);
      if (imgs.length) { ev.preventDefault(); onFiles(imgs); }
    };
    document.addEventListener('paste', handler);
  }

  function setSwatches(scope, selector, onChange) {
    $$(selector, scope).forEach((btn) => {
      btn.addEventListener('click', () => {
        $$(selector, scope).forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        onChange(btn);
      });
    });
  }

  /* ======================================================================
     1. 圆形头像制作 · Profile Photo Maker  (/avatar)
     ====================================================================== */
  BT.avatar = function (root, ctx) {
    root.innerHTML = `
      <div class="panel pf-panel">
        <div class="pf-layout">
          <div class="pf-side">
            <div class="iw-drop" id="pfDrop" tabindex="0" role="button" aria-label="选择头像图片">
              <input type="file" id="pfFile" accept="image/*" hidden>
              <div class="iw-drop-inner">
                <span class="iw-drop-ico" aria-hidden="true">+</span>
                <div><strong id="pfDropTitle">选择照片</strong><span>点击、拖入或粘贴截图</span></div>
                <small>PNG / JPG / WebP / GIF 首帧 · 长边超过 2400px 会等比缩小</small>
              </div>
            </div>
            <div class="pf-demo-row">
              <button class="btn btn-ghost btn-sm" type="button" id="pfDemo">用示例图片</button>
              <span class="pf-tip">拖动预览取景 · 滚轮缩放</span>
            </div>
            <div class="pf-controls">
              <div class="field">
                <label class="field-label" for="pfShape">头像形状</label>
                <select class="select select-sm" id="pfShape">
                  <option value="circle" selected>圆形（透明圆角 PNG）</option>
                  <option value="rounded">圆角方形</option>
                  <option value="square">方形</option>
                </select>
              </div>
              <div class="pf-grid">
                <div class="field">
                  <label class="field-label" for="pfZoom">缩放 <span id="pfZoomVal">100%</span></label>
                  <input type="range" id="pfZoom" min="100" max="320" value="100" step="1">
                </div>
                <div class="field">
                  <label class="field-label" for="pfSize">导出尺寸</label>
                  <select class="select select-sm" id="pfSize">
                    <option value="256">256 × 256</option>
                    <option value="512" selected>512 × 512</option>
                    <option value="1024">1024 × 1024</option>
                  </select>
                </div>
              </div>
              <div class="pf-grid">
                <div class="field">
                  <label class="field-label" for="pfBg">背景色 <span>取消透明时生效</span></label>
                  <div class="iw-color-row">
                    <input type="color" id="pfBg" value="#f4f5f3" aria-label="头像背景色">
                    <button class="iw-swatch" type="button" data-pf-bg="#ffffff" style="background:#ffffff" aria-label="白色"></button>
                    <button class="iw-swatch" type="button" data-pf-bg="#14170f" style="background:#14170f" aria-label="黑色"></button>
                    <button class="iw-swatch" type="button" data-pf-bg="#d4ff33" style="background:#d4ff33" aria-label="酸性绿"></button>
                    <button class="iw-swatch" type="button" data-pf-bg="#ff6b5a" style="background:#ff6b5a" aria-label="珊瑚红"></button>
                  </div>
                </div>
                <div class="field">
                  <label class="field-label" for="pfBorder">外圈描边 <span id="pfBorderVal">6 px</span></label>
                  <input type="range" id="pfBorder" min="0" max="24" value="6" step="1">
                </div>
              </div>
              <div class="pf-grid">
                <div class="field">
                  <label class="field-label" for="pfRing">描边颜色</label>
                  <div class="iw-color-row">
                    <input type="color" id="pfRing" value="#ffffff" aria-label="描边颜色">
                    <button class="iw-swatch" type="button" data-pf-ring="#ffffff" style="background:#ffffff" aria-label="白色"></button>
                    <button class="iw-swatch" type="button" data-pf-ring="#14170f" style="background:#14170f" aria-label="黑色"></button>
                    <button class="iw-swatch" type="button" data-pf-ring="#d4ff33" style="background:#d4ff33" aria-label="酸性绿"></button>
                  </div>
                </div>
                <div class="field pf-check-field">
                  <label class="switch" for="pfTransparent"><input type="checkbox" id="pfTransparent" checked><span class="switch-track" aria-hidden="true"></span><span>透明背景</span></label>
                </div>
              </div>
            </div>
            <div class="pf-actions">
              <button class="btn btn-primary btn-sm" type="button" id="pfDownload" disabled>下载 PNG</button>
              <button class="btn btn-ghost btn-sm" type="button" id="pfReset" disabled>清空图片</button>
            </div>
          </div>
          <div class="pf-preview-wrap">
            <div class="pf-stage" id="pfStage">
              <div class="iw-empty" id="pfEmpty">
                <span class="iw-empty-px" aria-hidden="true">+</span>
                <strong>上传照片后在这里调整头像取景</strong>
                <span>圆形 / 圆角 / 方形裁剪，拖动与滚轮调整构图</span>
              </div>
              <canvas id="pfCanvas" width="512" height="512" hidden></canvas>
            </div>
            <div class="pf-meta" id="pfMeta">等待选择图片</div>
            <p class="hint">全部裁剪与导出都在浏览器 Canvas 完成，照片不会上传。导出为正方形 PNG；圆形与圆角形状的透明角落可直接用于头像。</p>
          </div>
        </div>
      </div>`;

    const drop = $('#pfDrop', root), fileIn = $('#pfFile', root), titleEl = $('#pfDropTitle', root);
    const shapeIn = $('#pfShape', root), zoomIn = $('#pfZoom', root), sizeIn = $('#pfSize', root);
    const bgIn = $('#pfBg', root), ringIn = $('#pfRing', root), borderIn = $('#pfBorder', root), transIn = $('#pfTransparent', root);
    const preview = $('#pfCanvas', root), empty = $('#pfEmpty', root), meta = $('#pfMeta', root);
    const btnDl = $('#pfDownload', root), btnReset = $('#pfReset', root);
    let state = null; // {src, w, h, name, zoom, panX, panY}
    let dragging = false, dragStart = null;

    setSwatches(root, '[data-pf-bg]', (btn) => { bgIn.value = btn.getAttribute('data-pf-bg'); render(); });
    setSwatches(root, '[data-pf-ring]', (btn) => { ringIn.value = btn.getAttribute('data-pf-ring'); render(); });

    function limits() {
      if (!state || !state.src) return { x: 0, y: 0 };
      const S = 512, z = Number(zoomIn.value) / 100;
      const s = Math.max(S / state.w, S / state.h) * z;
      return { x: Math.max(0, (state.w * s - S) / 2), y: Math.max(0, (state.h * s - S) / 2) };
    }

    function paint(canvas, size) {
      canvas.width = size; canvas.height = size;
      const g = canvas.getContext('2d');
      g.clearRect(0, 0, size, size);
      if (!state || !state.src) return;
      const k = size / 512;
      const shape = shapeIn.value;
      const radius = shape === 'circle' ? size / 2 : shape === 'rounded' ? 88 * k : 0;
      const transparent = transIn.checked;
      if (!transparent) { g.fillStyle = bgIn.value; g.fillRect(0, 0, size, size); }
      g.save();
      if (shape === 'circle') { g.beginPath(); g.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); g.closePath(); }
      else if (shape === 'rounded') { rrPath(g, 0, 0, size, size, radius); }
      else { g.beginPath(); g.rect(0, 0, size, size); }
      g.clip();
      drawCover(g, state.src, 0, 0, size, size, Number(zoomIn.value) / 100, state.panX * k, state.panY * k);
      g.restore();
      const bw = Number(borderIn.value) * k;
      if (bw > 0) {
        g.save();
        g.lineWidth = bw;
        g.strokeStyle = ringIn.value;
        if (shape === 'circle') { g.beginPath(); g.arc(size / 2, size / 2, size / 2 - bw / 2, 0, Math.PI * 2); g.stroke(); }
        else if (shape === 'rounded') { rrPath(g, bw / 2, bw / 2, size - bw, size - bw, Math.max(0, radius - bw / 2)); g.stroke(); }
        else { g.strokeRect(bw / 2, bw / 2, size - bw, size - bw); }
        g.restore();
      }
    }

    function updateMeta() {
      if (!state) { meta.textContent = '等待选择图片'; return; }
      const out = Number(sizeIn.value);
      const shapeLabel = { circle: '圆形', rounded: '圆角方形', square: '方形' }[shapeIn.value] || '圆形';
      meta.textContent = '原图 ' + state.w + ' × ' + state.h + ' · ' + shapeLabel + ' · 导出 ' + out + ' × ' + out + ' PNG · 缩放 ' + zoomIn.value + '%';
    }

    function render() {
      $('#pfZoomVal', root).textContent = zoomIn.value + '%';
      $('#pfBorderVal', root).textContent = borderIn.value + ' px';
      if (!state) { preview.hidden = true; empty.hidden = false; btnDl.disabled = true; btnReset.disabled = true; updateMeta(); return; }
      const lim = limits();
      state.panX = clamp(state.panX, -lim.x, lim.x);
      state.panY = clamp(state.panY, -lim.y, lim.y);
      preview.hidden = false; empty.hidden = true;
      btnDl.disabled = false; btnReset.disabled = false;
      paint(preview, 512);
      updateMeta();
    }

    async function useSource(src, label) {
      const w = imgW(src), h = imgH(src);
      state = { src, w, h, name: label || 'image', zoom: 1, panX: 0, panY: 0 };
      zoomIn.value = 100;
      titleEl.textContent = label || '已选择图片';
      render();
      ctx.toast('已载入图片（' + w + ' × ' + h + '）');
    }

    async function handleFiles(files) {
      const file = files && files[0];
      if (!file) return;
      try {
        const src = await loadImageFile(file, 2400);
        await useSource(src, file.name || 'image');
      } catch (err) { ctx.toast(err.message || '图片载入失败'); }
    }

    bindDrop(drop, fileIn, handleFiles);
    bindPaste(root, handleFiles);

    $('#pfDemo', root).addEventListener('click', async () => {
      try { const img = await demoImage(900, 900, 0); await useSource(img, '示例图片 demo-01.png'); } catch (err) { ctx.toast('示例图片生成失败'); }
    });

    zoomIn.addEventListener('input', render);
    sizeIn.addEventListener('change', render);
    shapeIn.addEventListener('change', render);
    borderIn.addEventListener('input', render);
    ringIn.addEventListener('input', render);
    bgIn.addEventListener('input', render);
    transIn.addEventListener('change', render);
    [bgIn, ringIn].forEach((inp) => inp.addEventListener('input', () => {
      $$('.iw-swatch.is-active', root).forEach((b) => b.classList.remove('is-active'));
    }));

    preview.addEventListener('pointerdown', (e) => {
      if (!state) return;
      e.preventDefault();
      dragging = true;
      preview.classList.add('is-dragging');
      try { preview.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      dragStart = { x: e.clientX, y: e.clientY, panX: state.panX, panY: state.panY };
    });
    preview.addEventListener('pointermove', (e) => {
      if (!dragging || !state || !dragStart) return;
      const rect = preview.getBoundingClientRect();
      const k = 512 / Math.max(1, rect.width);
      const lim = limits();
      state.panX = clamp(dragStart.panX + (e.clientX - dragStart.x) * k, -lim.x, lim.x);
      state.panY = clamp(dragStart.panY + (e.clientY - dragStart.y) * k, -lim.y, lim.y);
      render();
    });
    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false; dragStart = null;
      preview.classList.remove('is-dragging');
      try { preview.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    };
    preview.addEventListener('pointerup', endDrag);
    preview.addEventListener('pointercancel', endDrag);
    preview.addEventListener('wheel', (e) => {
      if (!state) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 8 : -8;
      zoomIn.value = clamp(Number(zoomIn.value) + delta, 100, 320);
      render();
    }, { passive: false });

    btnDl.addEventListener('click', async () => {
      if (!state) return;
      const outSize = Number(sizeIn.value);
      const old = btnDl.textContent;
      btnDl.disabled = true; btnDl.textContent = '正在导出…';
      try {
        await new Promise((r) => setTimeout(r, 20));
        const cvs = document.createElement('canvas');
        paint(cvs, outSize);
        const blob = await K.canvasToBlob(cvs, 'image/png');
        ctx.download('avatar-' + outSize + '.png', blob);
        ctx.toast('已导出 ' + outSize + ' × ' + outSize + ' 头像 PNG');
      } catch (err) {
        ctx.toast('导出失败，请重试');
      } finally {
        btnDl.disabled = false; btnDl.textContent = old;
      }
    });

    btnReset.addEventListener('click', () => {
      state = null; dragging = false; dragStart = null;
      zoomIn.value = 100;
      titleEl.textContent = '选择照片';
      render();
      ctx.toast('已清空图片');
    });

    render();
  };

  /* ======================================================================
     2. 图片拼贴 · Collage Maker  (/imgcollage)
     ====================================================================== */
  BT.imgcollage = function (root, ctx) {
    const MAX_ITEMS = 12;
    const CELL = 640;
    root.innerHTML = `
      <div class="panel cg-panel">
        <div class="cg-layout">
          <div class="cg-side">
            <div class="iw-drop" id="cgDrop" tabindex="0" role="button" aria-label="选择多张图片">
              <input type="file" id="cgFile" accept="image/*" multiple hidden>
              <div class="iw-drop-inner">
                <span class="iw-drop-ico" aria-hidden="true">+</span>
                <div><strong>添加图片（可多选）</strong><span>点击、拖入多张图片或粘贴</span></div>
                <small>PNG / JPG / WebP · 最多 12 张 · 长边超过 2400px 会等比缩小</small>
              </div>
            </div>
            <div class="cg-demo-row">
              <button class="btn btn-ghost btn-sm" type="button" id="cgDemo">用示例图片</button>
              <button class="btn btn-ghost btn-sm" type="button" id="cgClear" disabled>清空全部</button>
            </div>
            <ul class="cg-list" id="cgList" aria-label="已添加图片"></ul>
            <div class="cg-controls">
              <div class="cg-grid">
                <div class="field">
                  <label class="field-label" for="cgLayout">拼贴方式</label>
                  <select class="select select-sm" id="cgLayout">
                    <option value="grid" selected>网格拼贴</option>
                    <option value="hstrip">横向等高拼接</option>
                    <option value="vstrip">纵向等宽拼接</option>
                  </select>
                </div>
                <div class="field" id="cgColsField">
                  <label class="field-label" for="cgCols">网格列数</label>
                  <select class="select select-sm" id="cgCols">
                    <option value="2">2 列</option>
                    <option value="3" selected>3 列</option>
                    <option value="4">4 列</option>
                    <option value="5">5 列</option>
                    <option value="6">6 列</option>
                  </select>
                </div>
              </div>
              <div class="field" id="cgRatioField">
                <label class="field-label" for="cgRatio">格子比例</label>
                <select class="select select-sm" id="cgRatio">
                  <option value="1:1" selected>1 : 1 方形</option>
                  <option value="4:3">4 : 3 横图</option>
                  <option value="3:4">3 : 4 竖图</option>
                  <option value="16:9">16 : 9 宽屏</option>
                  <option value="first">跟随第一张图片比例</option>
                </select>
              </div>
              <div class="cg-grid">
                <div class="field">
                  <label class="field-label" for="cgGap">间距与外边距 <span id="cgGapVal">16 px</span></label>
                  <input type="range" id="cgGap" min="0" max="80" value="16" step="1">
                </div>
                <div class="field">
                  <label class="field-label" for="cgRadius">圆角 <span id="cgRadiusVal">14 px</span></label>
                  <input type="range" id="cgRadius" min="0" max="80" value="14" step="1">
                </div>
              </div>
              <div class="field">
                <label class="field-label" for="cgBg">背景色</label>
                <div class="iw-color-row">
                  <input type="color" id="cgBg" value="#f4f5f3" aria-label="拼贴背景色">
                  <button class="iw-swatch" type="button" data-cg-bg="#ffffff" style="background:#ffffff" aria-label="白色"></button>
                  <button class="iw-swatch" type="button" data-cg-bg="#f4f5f3" style="background:#f4f5f3" aria-label="浅灰"></button>
                  <button class="iw-swatch" type="button" data-cg-bg="#14170f" style="background:#14170f" aria-label="黑色"></button>
                  <button class="iw-swatch" type="button" data-cg-bg="#d4ff33" style="background:#d4ff33" aria-label="酸性绿"></button>
                </div>
              </div>
            </div>
            <div class="cg-actions">
              <button class="btn btn-primary btn-sm" type="button" id="cgPng" disabled>下载 PNG</button>
              <button class="btn btn-ghost btn-sm" type="button" id="cgJpg" disabled>下载 JPG</button>
            </div>
          </div>
          <div class="cg-preview-wrap">
            <div class="cg-stage" id="cgStage">
              <div class="iw-empty" id="cgEmpty">
                <span class="iw-empty-px" aria-hidden="true">+</span>
                <strong>添加图片后在这里预览拼贴效果</strong>
                <span>支持网格、横向等高、纵向等宽三种拼贴方式</span>
              </div>
              <canvas id="cgCanvas" hidden></canvas>
            </div>
            <div class="cg-meta" id="cgMeta">等待添加图片</div>
            <p class="hint">拼贴全部在浏览器 Canvas 本地合成，图片不会上传。网格模式使用居中裁切填满格子；条带模式按原比例直接拼接。</p>
          </div>
        </div>
      </div>`;

    const drop = $('#cgDrop', root), fileIn = $('#cgFile', root);
    const listEl = $('#cgList', root), canvas = $('#cgCanvas', root), empty = $('#cgEmpty', root), meta = $('#cgMeta', root);
    const layoutIn = $('#cgLayout', root), colsIn = $('#cgCols', root), ratioIn = $('#cgRatio', root);
    const gapIn = $('#cgGap', root), radiusIn = $('#cgRadius', root), bgIn = $('#cgBg', root);
    const colsField = $('#cgColsField', root), ratioField = $('#cgRatioField', root);
    const btnPng = $('#cgPng', root), btnJpg = $('#cgJpg', root), btnClear = $('#cgClear', root);
    let items = [];
    let uid = 0;

    setSwatches(root, '[data-cg-bg]', (btn) => { bgIn.value = btn.getAttribute('data-cg-bg'); render(); });

    function renderList() {
      listEl.innerHTML = items.map((it, i) => `
        <li class="cg-item" data-id="${it.id}">
          <span class="cg-num">${String(i + 1).padStart(2, '0')}</span>
          <img src="${esc(it.thumb)}" alt="">
          <div class="cg-info"><strong title="${esc(it.name)}">${esc(it.name)}</strong><small>${it.w} × ${it.h}</small></div>
          <div class="cg-ops">
            <button type="button" data-act="up" data-id="${it.id}" aria-label="上移"${i === 0 ? ' disabled' : ''}>↑</button>
            <button type="button" data-act="down" data-id="${it.id}" aria-label="下移"${i === items.length - 1 ? ' disabled' : ''}>↓</button>
            <button type="button" data-act="del" data-id="${it.id}" aria-label="移除">×</button>
          </div>
        </li>`).join('');
    }

    function computeLayout(n) {
      const layout = layoutIn.value;
      const gap = Number(gapIn.value);
      const first = items[0];
      if (layout === 'grid') {
        const cols = Number(colsIn.value);
        let rw = 1, rh = 1;
        if (ratioIn.value === 'first' && first) {
          const r = first.w / first.h;
          rw = 1; rh = clamp(1 / r, 0.55, 1.8);
        } else {
          const parts = ratioIn.value.split(':').map(Number);
          rw = parts[0]; rh = parts[1];
        }
        const cw = CELL, ch = Math.round(CELL * rh / rw);
        const rows = Math.ceil(n / cols);
        const W = cols * cw + (cols + 1) * gap;
        const H = rows * ch + (rows + 1) * gap;
        const cells = items.map((it, i) => ({
          item: it,
          x: gap + (i % cols) * (cw + gap),
          y: gap + Math.floor(i / cols) * (ch + gap),
          w: cw, h: ch
        }));
        return { W, H, cells, desc: '网格 ' + rows + ' 行 × ' + cols + ' 列', layout };
      }
      if (layout === 'hstrip') {
        const H0 = 560;
        let widths = items.map((it) => Math.max(80, Math.round(H0 * it.w / it.h)));
        let total = widths.reduce((a, b) => a + b, 0) + (n + 1) * gap;
        let scale = 1;
        if (total > 7600) { scale = 7600 / total; widths = widths.map((w) => Math.max(40, Math.round(w * scale))); total = widths.reduce((a, b) => a + b, 0) + (n + 1) * gap; }
        const H = Math.max(80, Math.round(H0 * scale)) + gap * 2;
        let x = gap;
        const cells = items.map((it, i) => {
          const w = widths[i], cell = { item: it, x, y: gap, w, h: H - gap * 2 };
          x += w + gap;
          return cell;
        });
        return { W: total, H, cells, desc: '横向等高拼接 · ' + n + ' 张', layout };
      }
      const W0 = 560;
      let heights = items.map((it) => Math.max(80, Math.round(W0 * it.h / it.w)));
      let total = heights.reduce((a, b) => a + b, 0) + (n + 1) * gap;
      let scale = 1;
      if (total > 7600) { scale = 7600 / total; heights = heights.map((h) => Math.max(40, Math.round(h * scale))); total = heights.reduce((a, b) => a + b, 0) + (n + 1) * gap; }
      const W = Math.max(80, Math.round(W0 * scale)) + gap * 2;
      let y = gap;
      const cells = items.map((it, i) => {
        const h = heights[i], cell = { item: it, x: gap, y, w: W - gap * 2, h };
        y += h + gap;
        return cell;
      });
      return { W, H: total, cells, desc: '纵向等宽拼接 · ' + n + ' 张', layout };
    }

    function drawTo(cvs, plan) {
      cvs.width = plan.W; cvs.height = plan.H;
      const g = cvs.getContext('2d');
      g.fillStyle = bgIn.value;
      g.fillRect(0, 0, plan.W, plan.H);
      const r = Number(radiusIn.value);
      for (const cell of plan.cells) {
        g.save();
        rrPath(g, cell.x, cell.y, cell.w, cell.h, r);
        g.clip();
        drawCover(g, cell.item.src, cell.x, cell.y, cell.w, cell.h, 1, 0, 0);
        g.restore();
      }
    }

    function render() {
      const layout = layoutIn.value;
      colsField.hidden = layout !== 'grid';
      ratioField.hidden = layout !== 'grid';
      $('#cgGapVal', root).textContent = gapIn.value + ' px';
      $('#cgRadiusVal', root).textContent = radiusIn.value + ' px';
      btnClear.disabled = !items.length;
      if (!items.length) {
        canvas.hidden = true; empty.hidden = false;
        btnPng.disabled = true; btnJpg.disabled = true;
        meta.textContent = '等待添加图片';
        return;
      }
      const plan = computeLayout(items.length);
      canvas.hidden = false; empty.hidden = true;
      btnPng.disabled = false; btnJpg.disabled = false;
      drawTo(canvas, plan);
      meta.textContent = items.length + ' 张图片 · ' + plan.desc + ' · 输出 ' + plan.W + ' × ' + plan.H + ' px · 间距 ' + gapIn.value + 'px';
    }

    function addSources(list) {
      for (const entry of list) {
        if (items.length >= MAX_ITEMS) { ctx.toast('最多拼接 ' + MAX_ITEMS + ' 张图片'); break; }
        items.push({
          id: ++uid,
          src: entry.src,
          w: imgW(entry.src),
          h: imgH(entry.src),
          name: entry.name,
          thumb: entry.thumb
        });
      }
      renderList();
      render();
    }

    async function handleFiles(files) {
      const imgs = Array.from(files || []).filter((f) => (f.type && f.type.indexOf('image/') === 0) || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name || ''));
      if (!imgs.length) { ctx.toast('请选择图片文件'); return; }
      const room = MAX_ITEMS - items.length;
      if (room <= 0) { ctx.toast('最多拼接 ' + MAX_ITEMS + ' 张图片'); return; }
      const batch = imgs.slice(0, room);
      if (imgs.length > room) ctx.toast('最多 ' + MAX_ITEMS + ' 张，已忽略多出的 ' + (imgs.length - room) + ' 张');
      let added = 0;
      for (const f of batch) {
        try {
          const src = await loadImageFile(f, 2400);
          const t = thumbSrc(src);
          addSources([{ src, name: f.name || ('图片 ' + (items.length + 1)), thumb: t }]);
          added++;
        } catch (err) { ctx.toast((f.name || '图片') + '：' + (err.message || '载入失败')); }
      }
      if (added) ctx.toast('已添加 ' + added + ' 张图片');
    }

    bindDrop(drop, fileIn, handleFiles);
    bindPaste(root, handleFiles);

    $('#cgDemo', root).addEventListener('click', async () => {
      const specs = [
        { w: 960, h: 640, v: 0, name: 'demo-01.png' },
        { w: 720, h: 900, v: 1, name: 'demo-02.png' },
        { w: 1000, h: 560, v: 2, name: 'demo-03.png' }
      ];
      const room = MAX_ITEMS - items.length;
      if (room <= 0) { ctx.toast('最多拼接 ' + MAX_ITEMS + ' 张图片'); return; }
      try {
        const list = [];
        for (const sp of specs.slice(0, room)) {
          const img = await demoImage(sp.w, sp.h, sp.v);
          list.push({ src: img, name: sp.name, thumb: img.src });
        }
        addSources(list);
        ctx.toast('已载入 ' + list.length + ' 张示例图片');
      } catch (err) { ctx.toast('示例图片生成失败'); }
    });

    listEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const id = Number(btn.getAttribute('data-id'));
      const idx = items.findIndex((it) => it.id === id);
      if (idx < 0) return;
      const act = btn.getAttribute('data-act');
      if (act === 'del') items.splice(idx, 1);
      else if (act === 'up' && idx > 0) { const t = items[idx - 1]; items[idx - 1] = items[idx]; items[idx] = t; }
      else if (act === 'down' && idx < items.length - 1) { const t = items[idx + 1]; items[idx + 1] = items[idx]; items[idx] = t; }
      renderList();
      render();
    });

    [layoutIn, colsIn, ratioIn, gapIn, radiusIn, bgIn].forEach((el) => {
      el.addEventListener('input', render);
      el.addEventListener('change', render);
    });

    btnClear.addEventListener('click', () => {
      items = [];
      renderList();
      render();
      ctx.toast('已清空全部图片');
    });

    async function exportCollage(type) {
      if (!items.length) return;
      const btn = type === 'image/png' ? btnPng : btnJpg;
      const other = type === 'image/png' ? btnJpg : btnPng;
      const old = btn.textContent;
      btn.disabled = true; other.disabled = true; btn.textContent = '正在导出…';
      try {
        await new Promise((r) => setTimeout(r, 20));
        const plan = computeLayout(items.length);
        const out = document.createElement('canvas');
        drawTo(out, plan);
        let blob;
        if (type === 'image/jpeg') {
          blob = await K.canvasToBlob(out, 'image/jpeg', 0.92);
        } else {
          blob = await K.canvasToBlob(out, 'image/png');
        }
        const ext = type === 'image/png' ? 'png' : 'jpg';
        ctx.download('collage-' + plan.W + 'x' + plan.H + '.' + ext, blob);
        ctx.toast('已导出 ' + plan.W + ' × ' + plan.H + ' 拼贴图');
      } catch (err) {
        ctx.toast('导出失败，请减少图片数量或降低分辨率后重试');
      } finally {
        btn.disabled = false; other.disabled = false; btn.textContent = old;
      }
    }

    btnPng.addEventListener('click', () => exportCollage('image/png'));
    btnJpg.addEventListener('click', () => exportCollage('image/jpeg'));

    render();
  };

  /* ======================================================================
     3. 图片滤镜工作台 · Photo Filters  (/imgfilter)
     ====================================================================== */
  BT.imgfilter = function (root, ctx) {
    const DEFS = [
      { key: 'brightness', id: 'Brightness', label: '亮度', min: 0, max: 200, step: 1, def: 100, unit: '%' },
      { key: 'contrast', id: 'Contrast', label: '对比度', min: 0, max: 200, step: 1, def: 100, unit: '%' },
      { key: 'saturate', id: 'Saturate', label: '饱和度', min: 0, max: 200, step: 1, def: 100, unit: '%' },
      { key: 'hue', id: 'Hue', label: '色相旋转', min: -180, max: 180, step: 1, def: 0, unit: '°' },
      { key: 'grayscale', id: 'Grayscale', label: '灰度', min: 0, max: 100, step: 1, def: 0, unit: '%' },
      { key: 'sepia', id: 'Sepia', label: '复古棕褐', min: 0, max: 100, step: 1, def: 0, unit: '%' },
      { key: 'invert', id: 'Invert', label: '反相', min: 0, max: 100, step: 1, def: 0, unit: '%' },
      { key: 'blur', id: 'Blur', label: '模糊', min: 0, max: 20, step: 0.5, def: 0, unit: 'px' },
      { key: 'sharpen', id: 'Sharpen', label: '锐化', min: 0, max: 100, step: 1, def: 0, unit: '%' }
    ];
    const PRESETS = [
      { id: 'original', name: '原图', vals: {} },
      { id: 'bw', name: '黑白', vals: { brightness: 104, contrast: 112, saturate: 0, grayscale: 100, sharpen: 30 } },
      { id: 'vintage', name: '复古', vals: { brightness: 106, contrast: 92, saturate: 80, sepia: 62, hue: -8 } },
      { id: 'invert', name: '反色', vals: { invert: 100, saturate: 105 } },
      { id: 'cool', name: '冷调', vals: { brightness: 102, contrast: 104, saturate: 88, hue: 195 } },
      { id: 'warm', name: '暖调', vals: { brightness: 104, contrast: 103, saturate: 114, sepia: 26, hue: -6 } },
      { id: 'contrast', name: '高对比', vals: { brightness: 98, contrast: 148, saturate: 112, sharpen: 35 } },
      { id: 'soft', name: '柔光', vals: { brightness: 107, contrast: 88, saturate: 96, blur: 2.5 } }
    ];

    function fmtVal(d, v) {
      const n = Number(v);
      if (d.key === 'blur') return n.toFixed(1).replace(/\.0$/, '') + d.unit;
      return String(n) + d.unit;
    }

    const slidersHTML = DEFS.map((d) => `
      <div class="fl-slider">
        <label for="fl${d.id}"><span>${d.label}</span><b id="fl${d.id}Val">${fmtVal(d, d.def)}</b></label>
        <input type="range" id="fl${d.id}" min="${d.min}" max="${d.max}" step="${d.step}" value="${d.def}">
      </div>`).join('');
    const presetsHTML = PRESETS.map((p, i) => `<button class="fl-preset${i === 0 ? ' is-active' : ''}" type="button" data-preset="${p.id}" aria-pressed="${i === 0 ? 'true' : 'false'}">${p.name}</button>`).join('');

    root.innerHTML = `
      <div class="panel fl-panel">
        <div class="fl-layout">
          <div class="fl-side">
            <div class="iw-drop" id="flDrop" tabindex="0" role="button" aria-label="选择要加滤镜的图片">
              <input type="file" id="flFile" accept="image/*" hidden>
              <div class="iw-drop-inner">
                <span class="iw-drop-ico" aria-hidden="true">+</span>
                <div><strong id="flDropTitle">选择图片</strong><span>点击、拖入或粘贴截图</span></div>
                <small>PNG / JPG / WebP / GIF 首帧 · 长边超过 3200px 会等比缩小</small>
              </div>
            </div>
            <div class="fl-demo-row">
              <button class="btn btn-ghost btn-sm" type="button" id="flDemo">用示例图片</button>
              <button class="btn btn-ghost btn-sm" type="button" id="flClear" disabled>清空图片</button>
            </div>
            <div class="fl-presets" id="flPresets" role="group" aria-label="滤镜预设">${presetsHTML}</div>
            <div class="fl-controls" id="flControls">${slidersHTML}</div>
            <div class="fl-actions">
              <button class="btn btn-primary btn-sm" type="button" id="flPng" disabled>下载 PNG</button>
              <button class="btn btn-ghost btn-sm" type="button" id="flJpg" disabled>下载 JPG</button>
              <button class="btn btn-ghost btn-sm" type="button" id="flReset" disabled>重置滤镜</button>
            </div>
          </div>
          <div class="fl-preview-wrap">
            <div class="fl-stage" id="flStage">
              <div class="iw-empty" id="flEmpty">
                <span class="iw-empty-px" aria-hidden="true">+</span>
                <strong>上传图片后在这里实时预览滤镜</strong>
                <span>8 组预设 + 亮度 / 对比 / 饱和 / 色相 / 模糊 / 锐化微调</span>
              </div>
              <canvas id="flCanvas" hidden></canvas>
            </div>
            <div class="fl-meta" id="flMeta">等待选择图片</div>
            <p class="hint">滤镜与锐化都在浏览器 Canvas 本地计算，图片不会上传。预览按长边不超过 1100px 实时渲染，导出使用原图分辨率（长边上限 4096px）。</p>
          </div>
        </div>
      </div>`;

    const drop = $('#flDrop', root), fileIn = $('#flFile', root), titleEl = $('#flDropTitle', root);
    const preview = $('#flCanvas', root), empty = $('#flEmpty', root), meta = $('#flMeta', root);
    const btnPng = $('#flPng', root), btnJpg = $('#flJpg', root), btnReset = $('#flReset', root), btnClear = $('#flClear', root);
    const presetWrap = $('#flPresets', root);
    let state = null;
    let rafId = 0;

    function getVals() {
      const v = {};
      DEFS.forEach((d) => { v[d.key] = Number($('#fl' + d.id, root).value); });
      return v;
    }

    function filterString(v) {
      return 'brightness(' + v.brightness + '%) contrast(' + v.contrast + '%) saturate(' + v.saturate + '%) hue-rotate(' + v.hue + 'deg) grayscale(' + v.grayscale + '%) sepia(' + v.sepia + '%) invert(' + v.invert + '%) blur(' + v.blur + 'px)';
    }

    function sharpenCanvas(g, w, h, amount) {
      if (w < 3 || h < 3) return;
      const a = clamp(amount / 100, 0, 1) * 1.15;
      if (a <= 0) return;
      const c = 1 + 4 * a;
      const id = g.getImageData(0, 0, w, h);
      const src = id.data;
      const out = new Uint8ClampedArray(src);
      const row = w * 4;
      for (let y = 1; y < h - 1; y++) {
        const yo = y * row;
        for (let x = 1; x < w - 1; x++) {
          const i = yo + x * 4;
          for (let k = 0; k < 3; k++) {
            out[i + k] = c * src[i + k] - a * (src[i - 4 + k] + src[i + 4 + k] + src[i - row + k] + src[i + row + k]);
          }
        }
      }
      id.data.set(out);
      g.putImageData(id, 0, 0);
    }

    function renderTo(canvas, src, maxDim, vals) {
      const sw = imgW(src), sh = imgH(src);
      const scale = Math.min(1, maxDim / Math.max(sw, sh));
      const w = Math.max(1, Math.round(sw * scale));
      const h = Math.max(1, Math.round(sh * scale));
      canvas.width = w; canvas.height = h;
      const g = canvas.getContext('2d');
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#FFFFFF';
      g.fillRect(0, 0, w, h);
      g.save();
      g.filter = filterString(vals);
      g.drawImage(src, 0, 0, w, h);
      g.restore();
      g.filter = 'none';
      if (vals.sharpen > 0) sharpenCanvas(g, w, h, vals.sharpen);
      return { w, h };
    }

    function markPreset(id) {
      $$('.fl-preset', presetWrap).forEach((b) => {
        const on = b.getAttribute('data-preset') === id;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    function updateLabel(d) {
      const el = $('#fl' + d.id, root);
      $('#fl' + d.id + 'Val', root).textContent = fmtVal(d, el.value);
    }

    function applyPreset(id) {
      const p = PRESETS.find((x) => x.id === id) || PRESETS[0];
      DEFS.forEach((d) => {
        const el = $('#fl' + d.id, root);
        el.value = p.vals[d.key] != null ? p.vals[d.key] : d.def;
        updateLabel(d);
      });
      markPreset(p.id);
      schedule();
    }

    function renderPreview() {
      if (!state) {
        preview.hidden = true; empty.hidden = false;
        btnPng.disabled = true; btnJpg.disabled = true; btnReset.disabled = true; btnClear.disabled = true;
        meta.textContent = '等待选择图片';
        return;
      }
      const vals = getVals();
      const size = renderTo(preview, state, 1100, vals);
      preview.hidden = false; empty.hidden = true;
      btnPng.disabled = false; btnJpg.disabled = false; btnReset.disabled = false; btnClear.disabled = false;
      const expScale = Math.min(1, 4096 / Math.max(imgW(state), imgH(state)));
      const ew = Math.max(1, Math.round(imgW(state) * expScale));
      const eh = Math.max(1, Math.round(imgH(state) * expScale));
      meta.textContent = '原图 ' + imgW(state) + ' × ' + imgH(state) + ' · 预览 ' + size.w + ' × ' + size.h + ' · 导出 ' + ew + ' × ' + eh + ' px';
    }

    function schedule() {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        try { renderPreview(); } catch (err) { ctx.toast('预览渲染失败：' + (err.message || '未知错误')); }
      });
    }

    async function useSource(src, label) {
      state = src;
      titleEl.textContent = label || '已选择图片';
      applyPreset('original');
      ctx.toast('已载入图片（' + imgW(src) + ' × ' + imgH(src) + '）');
    }

    async function handleFiles(files) {
      const file = files && files[0];
      if (!file) return;
      try {
        const src = await loadImageFile(file, MAX_LOAD_DIM);
        await useSource(src, file.name || 'image');
      } catch (err) { ctx.toast(err.message || '图片载入失败'); }
    }

    bindDrop(drop, fileIn, handleFiles);
    bindPaste(root, handleFiles);

    $('#flDemo', root).addEventListener('click', async () => {
      try { const img = await demoImage(960, 640, 0); await useSource(img, '示例图片 demo-01.png'); } catch (err) { ctx.toast('示例图片生成失败'); }
    });

    presetWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-preset]');
      if (btn) applyPreset(btn.getAttribute('data-preset'));
    });

    DEFS.forEach((d) => {
      const el = $('#fl' + d.id, root);
      el.addEventListener('input', () => {
        updateLabel(d);
        markPreset('');
        schedule();
      });
    });

    btnReset.addEventListener('click', () => {
      applyPreset('original');
      ctx.toast('已重置为原图');
    });

    btnClear.addEventListener('click', () => {
      state = null;
      titleEl.textContent = '选择图片';
      applyPreset('original');
      renderPreview();
      ctx.toast('已清空图片');
    });

    async function exportImage(type) {
      if (!state) return;
      const isPng = type === 'image/png';
      const btn = isPng ? btnPng : btnJpg;
      const other = isPng ? btnJpg : btnPng;
      const old = btn.textContent;
      btn.disabled = true; other.disabled = true; btn.textContent = '正在导出…';
      try {
        await new Promise((r) => setTimeout(r, 30));
        const vals = getVals();
        const out = document.createElement('canvas');
        const size = renderTo(out, state, 4096, vals);
        let blob;
        if (isPng) {
          blob = await K.canvasToBlob(out, 'image/png');
        } else {
          blob = await K.canvasToBlob(out, 'image/jpeg', 0.92);
        }
        ctx.download('photo-filter.' + (isPng ? 'png' : 'jpg'), blob);
        ctx.toast('已导出 ' + (isPng ? 'PNG' : 'JPG') + '（' + size.w + ' × ' + size.h + '）');
      } catch (err) {
        ctx.toast('导出失败，请重试');
      } finally {
        btn.disabled = false; other.disabled = false; btn.textContent = old;
      }
    }

    btnPng.addEventListener('click', () => exportImage('image/png'));
    btnJpg.addEventListener('click', () => exportImage('image/jpeg'));

    markPreset('original');
    renderPreview();
  };

  /* ======================================================================
     4. 图片加边框 · Image Border  (/imgborder)
     ====================================================================== */
  BT.imgborder = function (root, ctx) {
    root.innerHTML = `
      <div class="panel brd-panel">
        <div class="brd-layout">
          <div class="brd-side">
            <div class="iw-drop" id="brdDrop" tabindex="0" role="button" aria-label="选择要加边框的图片">
              <input type="file" id="brdFile" accept="image/*" hidden>
              <div class="iw-drop-inner">
                <span class="iw-drop-ico" aria-hidden="true">+</span>
                <div><strong id="brdDropTitle">选择图片</strong><span>点击、拖入或粘贴截图</span></div>
                <small>PNG / JPG / WebP / GIF 首帧 · 长边超过 3200px 会等比缩小</small>
              </div>
            </div>
            <div class="brd-demo-row">
              <button class="btn btn-ghost btn-sm" type="button" id="brdDemo">用示例图片</button>
              <button class="btn btn-ghost btn-sm" type="button" id="brdClear" disabled>清空图片</button>
            </div>
            <div class="brd-controls">
              <div class="field">
                <label class="field-label" for="brdStyle">边框样式</label>
                <select class="select select-sm" id="brdStyle">
                  <option value="classic" selected>经典纯色边框</option>
                  <option value="rounded">圆角边框（透明外角）</option>
                  <option value="polaroid">拍立得白边相框</option>
                  <option value="double">双线相框</option>
                </select>
              </div>
              <div class="brd-grid">
                <div class="field">
                  <label class="field-label" for="brdWidth">边框宽度 <span id="brdWidthVal">32 px</span></label>
                  <input type="range" id="brdWidth" min="0" max="120" value="32" step="1">
                </div>
                <div class="field" id="brdRadiusField">
                  <label class="field-label" for="brdRadius">圆角 <span id="brdRadiusVal">0 px</span></label>
                  <input type="range" id="brdRadius" min="0" max="120" value="0" step="1">
                </div>
              </div>
              <div class="brd-grid">
                <div class="field">
                  <label class="field-label" for="brdColor">边框颜色</label>
                  <div class="iw-color-row">
                    <input type="color" id="brdColor" value="#ffffff" aria-label="边框颜色">
                    <button class="iw-swatch" type="button" data-color="#ffffff" style="background:#ffffff" aria-label="白色"></button>
                    <button class="iw-swatch" type="button" data-color="#14170f" style="background:#14170f" aria-label="黑色"></button>
                    <button class="iw-swatch" type="button" data-color="#d4ff33" style="background:#d4ff33" aria-label="酸性绿"></button>
                    <button class="iw-swatch" type="button" data-color="#ff6b5a" style="background:#ff6b5a" aria-label="珊瑚红"></button>
                  </div>
                </div>
                <div class="field" id="brdColor2Field" hidden>
                  <label class="field-label" for="brdColor2">内线颜色</label>
                  <div class="iw-color-row">
                    <input type="color" id="brdColor2" value="#d4ff33" aria-label="内线颜色">
                    <button class="iw-swatch" type="button" data-color2="#d4ff33" style="background:#d4ff33" aria-label="酸性绿"></button>
                    <button class="iw-swatch" type="button" data-color2="#ffffff" style="background:#ffffff" aria-label="白色"></button>
                    <button class="iw-swatch" type="button" data-color2="#14170f" style="background:#14170f" aria-label="黑色"></button>
                  </div>
                </div>
              </div>
              <div class="field" id="brdCaptionField" hidden>
                <label class="field-label" for="brdCaption">底部说明文字 <span>可留空</span></label>
                <input class="input" id="brdCaption" type="text" maxlength="60" placeholder="例如：厦门 · 2026 夏" autocomplete="off">
              </div>
            </div>
            <div class="brd-actions">
              <button class="btn btn-primary btn-sm" type="button" id="brdPng" disabled>下载 PNG</button>
              <button class="btn btn-ghost btn-sm" type="button" id="brdJpg" disabled>下载 JPG</button>
            </div>
          </div>
          <div class="brd-preview-wrap">
            <div class="brd-stage" id="brdStage">
              <div class="iw-empty" id="brdEmpty">
                <span class="iw-empty-px" aria-hidden="true">+</span>
                <strong>上传图片后在这里预览相框效果</strong>
                <span>纯色 / 圆角 / 拍立得 / 双线四种边框样式</span>
              </div>
              <canvas id="brdCanvas" hidden></canvas>
            </div>
            <div class="brd-meta" id="brdMeta">等待选择图片</div>
            <p class="hint">边框与文字都在浏览器 Canvas 本地合成，图片不会上传。圆角边框的外侧透明角导出 PNG 时可保留透明，导出 JPG 时自动铺白底。</p>
          </div>
        </div>
      </div>`;

    const drop = $('#brdDrop', root), fileIn = $('#brdFile', root), titleEl = $('#brdDropTitle', root);
    const preview = $('#brdCanvas', root), empty = $('#brdEmpty', root), meta = $('#brdMeta', root);
    const styleIn = $('#brdStyle', root), widthIn = $('#brdWidth', root), radiusIn = $('#brdRadius', root);
    const colorIn = $('#brdColor', root), color2In = $('#brdColor2', root), captionIn = $('#brdCaption', root);
    const radiusField = $('#brdRadiusField', root), color2Field = $('#brdColor2Field', root), captionField = $('#brdCaptionField', root);
    const btnPng = $('#brdPng', root), btnJpg = $('#brdJpg', root), btnClear = $('#brdClear', root);
    let state = null;

    function bindColorGroup(selector, inputEl) {
      const btns = $$(selector, root);
      function sync() { btns.forEach((b) => b.classList.toggle('is-active', (b.getAttribute('data-color') || b.getAttribute('data-color2') || '').toLowerCase() === inputEl.value.toLowerCase())); }
      btns.forEach((b) => b.addEventListener('click', () => {
        inputEl.value = b.getAttribute('data-color') || b.getAttribute('data-color2');
        sync();
        render();
      }));
      inputEl.addEventListener('input', () => { sync(); render(); });
      sync();
    }
    bindColorGroup('#brdColor ~ .iw-swatch, .iw-color-row [data-color]', colorIn);
    bindColorGroup('[data-color2]', color2In);

    function renderBorder(canvas, src, opts, flatten) {
      const sw = imgW(src), sh = imgH(src);
      const b = Math.max(0, Math.round(opts.width));
      const style = opts.style;
      const styleR = style === 'polaroid' ? 0 : clamp(Math.round(opts.radius), 0, 300);
      const extraBottom = style === 'polaroid' ? Math.round(b * 3) : 0;
      const W = sw + b * 2;
      const H = sh + b * 2 + extraBottom;
      canvas.width = W; canvas.height = H;
      const g = canvas.getContext('2d');
      g.clearRect(0, 0, W, H);
      if (flatten) { g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H); }

      if (style === 'rounded') {
        const maxR = Math.min(styleR, W / 2, H / 2);
        rrPath(g, 0, 0, W, H, maxR);
        g.fillStyle = opts.color;
        g.fill();
        g.save();
        rrPath(g, b, b, sw, sh, Math.max(0, maxR - b));
        g.clip();
        g.drawImage(src, b, b, sw, sh);
        g.restore();
      } else {
        g.fillStyle = opts.color;
        g.fillRect(0, 0, W, H);
        g.save();
        rrPath(g, b, b, sw, sh, styleR);
        g.clip();
        g.drawImage(src, b, b, sw, sh);
        g.restore();
        if (style === 'double' && b > 0) {
          const gap = Math.max(4, Math.round(b * 0.28));
          const lw = Math.max(2, Math.round(b * 0.14));
          const iw = sw - gap * 2, ih = sh - gap * 2;
          if (iw > lw * 2 && ih > lw * 2) {
            g.save();
            g.strokeStyle = opts.color2;
            g.lineWidth = lw;
            rrPath(g, b + gap, b + gap, iw, ih, Math.max(0, styleR - gap));
            g.stroke();
            g.restore();
          }
        }
        if (style === 'polaroid' && extraBottom > 10) {
          const text = String(opts.caption || '').trim();
          if (text) {
            let fs = clamp(Math.round(extraBottom * 0.34), 12, Math.round(sw * 0.12));
            const maxW = Math.max(40, sw - 2 * Math.min(48, Math.round(sw * 0.08)));
            g.fillStyle = '#14170F';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            const fontOf = (px) => '600 ' + px + 'px "Space Grotesk", "Inter", "PingFang SC", "Microsoft YaHei", sans-serif';
            g.font = fontOf(fs);
            let shown = text;
            while (fs > 10 && g.measureText(shown).width > maxW) {
              fs -= 1;
              g.font = fontOf(fs);
            }
            if (g.measureText(shown).width > maxW) {
              while (shown.length > 1 && g.measureText(shown + '…').width > maxW) shown = shown.slice(0, -1);
              shown += '…';
            }
            g.fillText(shown, W / 2, b + sh + extraBottom * 0.5);
          }
        }
      }
      return { W, H };
    }

    function opts() {
      return {
        style: styleIn.value,
        width: Number(widthIn.value),
        radius: Number(radiusIn.value),
        color: colorIn.value,
        color2: color2In.value,
        caption: captionIn.value
      };
    }

    function render() {
      const style = styleIn.value;
      radiusField.hidden = style === 'polaroid';
      color2Field.hidden = style !== 'double';
      captionField.hidden = style !== 'polaroid';
      $('#brdWidthVal', root).textContent = widthIn.value + ' px';
      $('#brdRadiusVal', root).textContent = radiusIn.value + ' px';
      if (!state) {
        preview.hidden = true; empty.hidden = false;
        btnPng.disabled = true; btnJpg.disabled = true; btnClear.disabled = true;
        meta.textContent = '等待选择图片';
        return;
      }
      const res = renderBorder(preview, state, opts(), false);
      preview.hidden = false; empty.hidden = true;
      btnPng.disabled = false; btnJpg.disabled = false; btnClear.disabled = false;
      const styleLabel = { classic: '纯色边框', rounded: '圆角边框', polaroid: '拍立得相框', double: '双线相框' }[style] || '边框';
      meta.textContent = '原图 ' + imgW(state) + ' × ' + imgH(state) + ' · ' + styleLabel + ' · 输出 ' + res.W + ' × ' + res.H + ' px · 边框 ' + widthIn.value + 'px';
    }

    async function useSource(src, label) {
      state = src;
      titleEl.textContent = label || '已选择图片';
      render();
      ctx.toast('已载入图片（' + imgW(src) + ' × ' + imgH(src) + '）');
    }

    async function handleFiles(files) {
      const file = files && files[0];
      if (!file) return;
      try {
        const src = await loadImageFile(file, MAX_LOAD_DIM);
        await useSource(src, file.name || 'image');
      } catch (err) { ctx.toast(err.message || '图片载入失败'); }
    }

    bindDrop(drop, fileIn, handleFiles);
    bindPaste(root, handleFiles);

    $('#brdDemo', root).addEventListener('click', async () => {
      try { const img = await demoImage(960, 640, 0); await useSource(img, '示例图片 demo-01.png'); } catch (err) { ctx.toast('示例图片生成失败'); }
    });

    [styleIn, widthIn, radiusIn].forEach((el) => {
      el.addEventListener('input', render);
      el.addEventListener('change', render);
    });
    captionIn.addEventListener('input', render);

    btnClear.addEventListener('click', () => {
      state = null;
      titleEl.textContent = '选择图片';
      render();
      ctx.toast('已清空图片');
    });

    async function exportBorder(type) {
      if (!state) return;
      const isPng = type === 'image/png';
      const btn = isPng ? btnPng : btnJpg;
      const other = isPng ? btnJpg : btnPng;
      const old = btn.textContent;
      btn.disabled = true; other.disabled = true; btn.textContent = '正在导出…';
      try {
        await new Promise((r) => setTimeout(r, 20));
        const out = document.createElement('canvas');
        const res = renderBorder(out, state, opts(), !isPng);
        let blob;
        if (isPng) blob = await K.canvasToBlob(out, 'image/png');
        else blob = await K.canvasToBlob(out, 'image/jpeg', 0.92);
        ctx.download('photo-border.' + (isPng ? 'png' : 'jpg'), blob);
        ctx.toast('已导出 ' + res.W + ' × ' + res.H + ' 边框图');
      } catch (err) {
        ctx.toast('导出失败，请重试');
      } finally {
        btn.disabled = false; other.disabled = false; btn.textContent = old;
      }
    }

    btnPng.addEventListener('click', () => exportBorder('image/png'));
    btnJpg.addEventListener('click', () => exportBorder('image/jpeg'));

    render();
  };

  /* ======================================================================
     Shared CSV helpers (used by csvxlsx + csvsplit)
     ====================================================================== */
  function resolveDelim(val, text) {
    if (val === 'comma') return ',';
    if (val === 'semicolon') return ';';
    if (val === 'tab') return '\t';
    let inQ = false, best = ',', counts = { ',': 0, ';': 0, '\t': 0 };
    const s = String(text || '');
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '"') { inQ = !inQ; continue; }
      if (inQ) continue;
      if (ch === '\n' || ch === '\r') break;
      if (ch === ',' || ch === ';' || ch === '\t') counts[ch]++;
    }
    if (counts[';'] > counts[best]) best = ';';
    if (counts['\t'] > counts[best]) best = '\t';
    return best;
  }

  function delimLabel(ch) {
    if (ch === '\t') return 'Tab';
    if (ch === ';') return '分号 ;';
    return '逗号 ,';
  }

  function parseCSV(text, delim) {
    const s = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    if (!s.trim()) return [];
    const d = delim || ',';
    const rows = [];
    let row = [], field = '', inQ = false, started = false, i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (inQ) {
        if (ch === '"') {
          if (s[i + 1] === '"') { field += '"'; i += 2; started = true; continue; }
          inQ = false; i++; continue;
        }
        field += ch; started = true; i++; continue;
      }
      if (ch === '"' && field === '') { inQ = true; started = true; i++; continue; }
      if (ch === d) { row.push(field); field = ''; started = true; i++; continue; }
      if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && s[i + 1] === '\n') i++;
        row.push(field); rows.push(row); row = []; field = ''; started = false; i++; continue;
      }
      field += ch; started = true; i++;
    }
    if (started || field !== '' || row.length > 0) { row.push(field); rows.push(row); }
    return rows.filter((r) => !(r.length === 1 && r[0] === ''));
  }

  function csvField(v, delim) {
    const s = String(v == null ? '' : v);
    if (s.indexOf('"') >= 0 || s.indexOf('\n') >= 0 || s.indexOf('\r') >= 0 || s.indexOf(delim) >= 0) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function rowsToCsv(rows, delim) {
    return rows.map((r) => r.map((v) => csvField(v, delim)).join(delim)).join('\r\n');
  }

  function updateCols(rows) {
    return rows.reduce((m, r) => Math.max(m, r.length), 0);
  }

  function padRows(rows, width) {
    return rows.map((r) => {
      const out = new Array(width);
      for (let i = 0; i < width; i++) out[i] = r[i] == null ? '' : String(r[i]);
      return out;
    });
  }

  function safeFileName(name, fallback) {
    let s = String(name == null ? '' : name).trim().replace(/[\\/:*?"<>|\u0000-\u001F]/g, '-').replace(/\s+/g, '-').replace(/^[.\-\s]+|[.\-\s]+$/g, '');
    s = s.slice(0, 48);
    return s || fallback || 'file';
  }

  const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

  function xmlEsc(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  function colName(n) {
    let s = '';
    let x = n + 1;
    while (x > 0) {
      const m = (x - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      x = Math.floor((x - 1) / 26);
    }
    return s;
  }

  function colIndex(letters) {
    let n = 0;
    for (let i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
    return n - 1;
  }

  function isNumericCell(s) {
    if (typeof s !== 'string' || !s || s !== s.trim()) return false;
    if (!/^-?(?:0|[1-9]\d{0,14})(?:\.\d+)?$/.test(s)) return false;
    return Number.isFinite(Number(s));
  }

  function displayWidth(s) {
    let n = 0;
    for (let i = 0; i < s.length; i++) n += s.charCodeAt(i) > 255 ? 2 : 1;
    return n;
  }

  function parseXmlDoc(text) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('XML 内容解析失败');
    return doc;
  }

  function xmlTags(node, local) {
    try {
      const list = node.getElementsByTagNameNS('*', local);
      if (list && list.length) return Array.from(list);
    } catch (err) { /* fallback */ }
    return Array.from(node.getElementsByTagName(local));
  }

  async function buildXlsx(rows, opts) {
    if (!window.JSZip) throw new Error('JSZip 未加载，请刷新页面后重试');
    const o = opts || {};
    const header = !!o.header;
    const width = updateCols(rows);
    if (!rows.length || !width) throw new Error('没有可写入的数据');
    let sheetName = String(o.sheetName || 'Sheet1').replace(/[\[\]:*?\/\\]/g, ' ').trim().slice(0, 31) || 'Sheet1';

    const colXml = [];
    for (let c = 0; c < width; c++) {
      let w = 10;
      for (let r = 0; r < rows.length; r++) {
        const v = rows[r][c] == null ? '' : String(rows[r][c]);
        w = Math.max(w, Math.min(60, displayWidth(v) + 2));
      }
      colXml.push('<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + w + '" customWidth="1"/>');
    }

    const rowXml = [];
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const isHead = header && r === 0;
      const cells = [];
      for (let c = 0; c < width; c++) {
        const raw = row[c] == null ? '' : String(row[c]);
        if (raw === '') continue;
        const ref = colName(c) + (r + 1);
        if (!isHead && isNumericCell(raw)) {
          cells.push('<c r="' + ref + '"><v>' + raw + '</v></c>');
        } else {
          const space = /^\s|\s$/.test(raw) ? ' xml:space="preserve"' : '';
          cells.push('<c r="' + ref + '" t="inlineStr"' + (isHead ? ' s="1"' : '') + '><is><t' + space + '>' + xmlEsc(raw) + '</t></is></c>');
        }
      }
      rowXml.push('<row r="' + (r + 1) + '"' + (isHead ? ' ht="20" customHeight="1"' : '') + '>' + cells.join('') + '</row>');
    }

    const lastRef = colName(Math.max(0, width - 1)) + rows.length;
    const freeze = header && rows.length > 1
      ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/>'
      : '';
    const autoFilter = header && rows.length > 1 ? '<autoFilter ref="A1:' + lastRef + '"/>' : '';

    const worksheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + '<dimension ref="A1:' + lastRef + '"/>'
      + '<sheetViews><sheetView tabSelected="1" workbookViewId="0">' + freeze + '</sheetView></sheetViews>'
      + '<sheetFormatPr defaultRowHeight="15"/>'
      + '<cols>' + colXml.join('') + '</cols>'
      + '<sheetData>' + rowXml.join('') + '</sheetData>'
      + autoFilter
      + '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>'
      + '</worksheet>';

    const workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
      + '<sheets><sheet name="' + xmlEsc(sheetName) + '" sheetId="1" r:id="rId1"/></sheets>'
      + '</workbook>';

    const workbookRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
      + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
      + '</Relationships>';

    const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
      + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>'
      + '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>'
      + '</Relationships>';

    const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
      + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      + '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'
      + '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'
      + '</Types>';

    const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + '<fonts count="2"><font><sz val="11"/><color rgb="FF14170F"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FF14170F"/><name val="Calibri"/><family val="2"/></font></fonts>'
      + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEFFAC8"/><bgColor indexed="64"/></patternFill></fill></fills>'
      + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>'
      + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
      + '<dxfs count="0"/>'
      + '<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>'
      + '</styleSheet>';

    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
      + '<dc:creator>cfi.ccwu.cc</dc:creator><cp:lastModifiedBy>cfi.ccwu.cc</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified>'
      + '</cp:coreProperties>';

    const app = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">'
      + '<Application>cfi.ccwu.cc CSV to Excel</Application></Properties>';

    const zip = new JSZip();
    zip.file('[Content_Types].xml', contentTypes);
    zip.file('_rels/.rels', rootRels);
    zip.file('docProps/core.xml', core);
    zip.file('docProps/app.xml', app);
    zip.file('xl/workbook.xml', workbook);
    zip.file('xl/_rels/workbook.xml.rels', workbookRels);
    zip.file('xl/styles.xml', styles);
    zip.file('xl/worksheets/sheet1.xml', worksheet);
    const raw = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    return new Blob([raw], { type: XLSX_MIME });
  }

  async function parseXlsxFile(data) {
    if (!window.JSZip) throw new Error('JSZip 未加载，请刷新页面后重试');
    let zip;
    try { zip = await JSZip.loadAsync(data); }
    catch (err) { throw new Error('无法打开该文件，请确认是标准 .xlsx 工作簿（不支持旧版 .xls）'); }
    const wbEntry = zip.file('xl/workbook.xml');
    if (!wbEntry) throw new Error('未找到工作簿结构（缺少 xl/workbook.xml）');
    const wbDoc = parseXmlDoc(await wbEntry.async('string'));
    const sheetEls = xmlTags(wbDoc, 'sheet');
    if (!sheetEls.length) throw new Error('工作簿里没有工作表');
    const firstSheet = sheetEls[0];
    const sheetName = firstSheet.getAttribute('name') || 'Sheet1';
    const rid = firstSheet.getAttribute('r:id') || firstSheet.getAttributeNS(REL_NS, 'id') || '';
    let target = '';
    const relEntry = zip.file('xl/_rels/workbook.xml.rels');
    if (relEntry && rid) {
      try {
        const relDoc = parseXmlDoc(await relEntry.async('string'));
        const rel = xmlTags(relDoc, 'Relationship').find((r) => r.getAttribute('Id') === rid);
        if (rel) target = rel.getAttribute('Target') || '';
      } catch (err) { /* fallback to default sheet path */ }
    }
    if (!target) target = 'worksheets/sheet1.xml';
    target = target.replace(/^\/+/, '');
    const sheetPath = target.indexOf('xl/') === 0 ? target : 'xl/' + target.replace(/^\.\//, '');
    let sheetEntry = zip.file(sheetPath);
    if (!sheetEntry) {
      const cand = Object.keys(zip.files).find((n) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(n));
      if (cand) sheetEntry = zip.file(cand);
    }
    if (!sheetEntry) throw new Error('未找到工作表数据（xl/worksheets/sheet*.xml）');

    const shared = [];
    const ssEntry = zip.file('xl/sharedStrings.xml');
    if (ssEntry) {
      try {
        const ssDoc = parseXmlDoc(await ssEntry.async('string'));
        xmlTags(ssDoc, 'si').forEach((si) => {
          const ts = xmlTags(si, 't').map((t) => t.textContent || '');
          shared.push(ts.join(''));
        });
      } catch (err) { /* shared strings optional */ }
    }

    const doc = parseXmlDoc(await sheetEntry.async('string'));
    const rowEls = xmlTags(doc, 'row');
    const rows = [];
    let autoRow = 0;
    for (const rowEl of rowEls) {
      let rIdx = parseInt(rowEl.getAttribute('r') || '', 10);
      if (!Number.isFinite(rIdx) || rIdx < 1) rIdx = autoRow + 1;
      autoRow = rIdx;
      const row = [];
      let autoCol = 0;
      for (const c of xmlTags(rowEl, 'c')) {
        const ref = c.getAttribute('r') || '';
        const m = /^([A-Za-z]+)/.exec(ref);
        let ci = autoCol;
        if (m) ci = colIndex(m[1].toUpperCase());
        if (ci < 0) ci = autoCol;
        autoCol = ci + 1;
        const type = c.getAttribute('t') || '';
        const vEl = xmlTags(c, 'v')[0];
        let val = '';
        if (type === 's') {
          const idx = parseInt(vEl ? (vEl.textContent || '') : '', 10);
          val = Number.isFinite(idx) && shared[idx] != null ? shared[idx] : '';
        } else if (type === 'inlineStr') {
          val = xmlTags(c, 't').map((t) => t.textContent || '').join('');
        } else if (type === 'b') {
          val = vEl && String(vEl.textContent || '').trim() === '1' ? 'TRUE' : 'FALSE';
        } else {
          val = vEl ? (vEl.textContent || '') : '';
        }
        row[ci] = val;
      }
      for (let i = 0; i < row.length; i++) if (row[i] == null) row[i] = '';
      rows[rIdx - 1] = row;
    }

    let maxCol = 0;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i] || [];
      for (let c = 0; c < r.length; c++) if (r[c] !== '' && r[c] != null) maxCol = Math.max(maxCol, c + 1);
    }
    const outRows = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i] || [];
      const out = [];
      for (let c = 0; c < maxCol; c++) out.push(r[c] == null ? '' : String(r[c]));
      outRows.push(out);
    }
    while (outRows.length && outRows[outRows.length - 1].every((v) => v === '')) outRows.pop();
    if (!outRows.length) throw new Error('工作表里没有可导出的数据');
    return { rows: outRows, sheetName };
  }

  /* ======================================================================
     5. CSV ↔ Excel  (/csvxlsx)
     ====================================================================== */
  BT.csvxlsx = function (root, ctx) {
    const SAMPLE_CSV = '姓名,部门,工号,绩效,备注\n'
      + '张三,研发,00123,92.5,"负责 ""核心"" 模块, 绩效 A"\n'
      + '李四,设计,00456,88.0,"跨行\n备注：远程办公"\n'
      + '王五,运营,00789,95.25,季度优秀';

    root.innerHTML = `
      <div class="panel cx-panel">
        <div class="cx-tabs" role="tablist" aria-label="转换方向">
          <button class="cx-tab is-active" type="button" role="tab" aria-selected="true" data-cx-pane="toXlsx" id="cxTabToXlsx">CSV → Excel</button>
          <button class="cx-tab" type="button" role="tab" aria-selected="false" data-cx-pane="toCsv" id="cxTabToCsv">Excel → CSV</button>
        </div>
        <div class="cx-pane" id="cxPaneToXlsx" role="tabpanel" aria-labelledby="cxTabToXlsx">
          <div class="cx-toolbar">
            <button class="btn btn-ghost btn-sm" type="button" id="cxCsvPick">选择 CSV 文件</button>
            <input type="file" id="cxCsvFile" accept=".csv,.tsv,.txt,text/csv,text/plain" hidden>
            <button class="btn btn-ghost btn-sm" type="button" id="cxCsvSample">填入示例</button>
            <button class="btn btn-ghost btn-sm" type="button" id="cxCsvClear">清空</button>
            <span class="cx-file" id="cxCsvFileName">未选择文件</span>
          </div>
          <div class="field">
            <label class="field-label" for="cxCsvInput">CSV 内容</label>
            <textarea class="textarea cx-textarea" id="cxCsvInput" spellcheck="false" placeholder="粘贴 CSV / TSV 内容，或点击上方选择文件…"></textarea>
          </div>
          <div class="cx-opts">
            <div class="field">
              <label class="field-label" for="cxCsvDelim">分隔符</label>
              <select class="select select-sm" id="cxCsvDelim">
                <option value="auto" selected>自动识别</option>
                <option value="comma">逗号 ,</option>
                <option value="semicolon">分号 ;</option>
                <option value="tab">制表符 Tab</option>
              </select>
            </div>
            <div class="field">
              <label class="field-label" for="cxSheetName">工作表名称</label>
              <input class="input" id="cxSheetName" type="text" value="Sheet1" maxlength="31" autocomplete="off">
            </div>
            <div class="field">
              <label class="field-label" for="cxOutName">输出文件名</label>
              <input class="input" id="cxOutName" type="text" value="box-table" maxlength="60" autocomplete="off">
            </div>
            <label class="switch cx-switch" for="cxHeader"><input type="checkbox" id="cxHeader" checked><span class="switch-track" aria-hidden="true"></span><span>首行作为表头（加粗并冻结）</span></label>
          </div>
          <div class="cx-err" id="cxErr" hidden></div>
          <div class="cx-stats" id="cxStats">等待输入 CSV 内容</div>
          <div class="cx-preview-wrap"><table class="cx-table" id="cxTable" hidden aria-label="CSV 预览"></table></div>
          <div class="cx-actions">
            <button class="btn btn-primary btn-sm" type="button" id="cxDownloadXlsx" disabled>下载 Excel (.xlsx)</button>
            <span class="hint">纯本地生成标准 OOXML 工作簿：数字列自动识别为数值，其余按文本写入。</span>
          </div>
        </div>
        <div class="cx-pane" id="cxPaneToCsv" role="tabpanel" aria-labelledby="cxTabToCsv" hidden>
          <div class="iw-drop cx-drop" id="cxXlsxDrop" tabindex="0" role="button" aria-label="选择 Excel 文件">
            <input type="file" id="cxXlsxFile" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
            <div class="iw-drop-inner">
              <span class="iw-drop-ico" aria-hidden="true">+</span>
              <div><strong id="cxXlsxName">选择 .xlsx 文件</strong><span>点击或拖入 Excel 工作簿（读取第一个工作表）</span></div>
              <small>仅支持 .xlsx 格式 · 本地使用 JSZip 解析，文件不会上传</small>
            </div>
          </div>
          <div class="cx-demo-row">
            <button class="btn btn-ghost btn-sm" type="button" id="cxXlsxDemo">载入示例工作簿</button>
            <button class="btn btn-ghost btn-sm" type="button" id="cxXlsxClear">清空</button>
          </div>
          <div class="cx-opts">
            <div class="field">
              <label class="field-label" for="cxOutDelim">CSV 分隔符</label>
              <select class="select select-sm" id="cxOutDelim">
                <option value="comma" selected>逗号 ,</option>
                <option value="semicolon">分号 ;</option>
                <option value="tab">制表符 Tab</option>
              </select>
            </div>
            <div class="field">
              <label class="field-label" for="cxCsvOutName">输出文件名</label>
              <input class="input" id="cxCsvOutName" type="text" value="sheet" maxlength="60" autocomplete="off">
            </div>
            <label class="switch cx-switch" for="cxBom"><input type="checkbox" id="cxBom" checked><span class="switch-track" aria-hidden="true"></span><span>加 UTF-8 BOM（Excel 中文不乱码）</span></label>
          </div>
          <div class="cx-err" id="cxXlsxErr" hidden></div>
          <div class="cx-stats" id="cxXlsxStats">等待选择 .xlsx 文件</div>
          <div class="field">
            <label class="field-label" for="cxCsvOut">转换结果（CSV）</label>
            <textarea class="textarea cx-textarea" id="cxCsvOut" readonly spellcheck="false" placeholder="上传 .xlsx 后在这里显示首个工作表的 CSV…"></textarea>
          </div>
          <div class="cx-actions">
            <button class="btn btn-primary btn-sm" type="button" id="cxDownloadCsv" disabled>下载 CSV</button>
            <button class="btn btn-ghost btn-sm" type="button" id="cxCopyCsv" disabled>复制 CSV</button>
          </div>
        </div>
      </div>`;

    // ---- CSV -> XLSX ----
    const csvInput = $('#cxCsvInput', root), csvDelim = $('#cxCsvDelim', root);
    const sheetNameIn = $('#cxSheetName', root), outNameIn = $('#cxOutName', root), headerIn = $('#cxHeader', root);
    const errEl = $('#cxErr', root), statsEl = $('#cxStats', root), tableEl = $('#cxTable', root);
    const btnXlsx = $('#cxDownloadXlsx', root), fileNameEl = $('#cxCsvFileName', root);
    let csvState = { rows: [], width: 0, delim: ',' };

    function showErr(el, msg) { el.textContent = msg; el.hidden = false; }
    function hideErr(el) { el.textContent = ''; el.hidden = true; }

    function renderTable(rows, width, header) {
      const nr = Math.min(rows.length, 6), nc = Math.min(width, 8);
      if (!nr || !nc) { tableEl.hidden = true; tableEl.innerHTML = ''; return; }
      let html = '';
      for (let r = 0; r < nr; r++) {
        const tag = header && r === 0 ? 'th' : 'td';
        html += '<tr>' + Array.from({ length: nc }, (_, c) => '<' + tag + '>' + esc(rows[r][c] == null ? '' : rows[r][c]) + '</' + tag + '>').join('') + '</tr>';
      }
      if (rows.length > nr || width > nc) {
        html += '<tr><td class="cx-more" colspan="' + nc + '">预览前 ' + nr + ' 行 × ' + nc + ' 列，共 ' + rows.length + ' 行 × ' + width + ' 列</td></tr>';
      }
      tableEl.innerHTML = html;
      tableEl.hidden = false;
    }

    function updateCsvToXlsx() {
      hideErr(errEl);
      const raw = csvInput.value;
      if (!raw.trim()) {
        csvState = { rows: [], width: 0, delim: ',' };
        statsEl.textContent = '等待输入 CSV 内容';
        tableEl.hidden = true; tableEl.innerHTML = '';
        btnXlsx.disabled = true;
        return;
      }
      try {
        const delim = resolveDelim(csvDelim.value, raw);
        const rows = parseCSV(raw, delim);
        if (!rows.length) throw new Error('没有解析到有效数据');
        if (rows.length > 10000) throw new Error('行数超过 10,000 行，建议拆分为多个文件处理');
        const width = updateCols(rows);
        if (width > 100) throw new Error('列数超过 100 列，建议改用专业表格工具处理');
        csvState = { rows, width, delim };
        statsEl.textContent = rows.length + ' 行 × ' + width + ' 列 · ' + (headerIn.checked ? '首行作为表头' : '无表头') + ' · 分隔符 ' + delimLabel(delim);
        renderTable(rows, width, headerIn.checked);
        btnXlsx.disabled = false;
      } catch (err) {
        csvState = { rows: [], width: 0, delim: ',' };
        showErr(errEl, err.message || 'CSV 解析失败');
        statsEl.textContent = '无法转换';
        tableEl.hidden = true; tableEl.innerHTML = '';
        btnXlsx.disabled = true;
      }
    }

    btnXlsx.addEventListener('click', async () => {
      if (!csvState.rows.length) return;
      const old = btnXlsx.textContent;
      btnXlsx.disabled = true; btnXlsx.textContent = '正在生成…';
      hideErr(errEl);
      try {
        const rows = padRows(csvState.rows, csvState.width);
        const blob = await buildXlsx(rows, {
          sheetName: sheetNameIn.value.trim() || 'Sheet1',
          header: headerIn.checked
        });
        const name = safeFileName(outNameIn.value.trim() || 'box-table', 'box-table') + '.xlsx';
        ctx.download(name, blob);
        ctx.toast('已生成 ' + name + '（' + rows.length + ' 行）');
      } catch (err) {
        showErr(errEl, err.message || '生成 Excel 失败');
        ctx.toast('生成失败：' + (err.message || '未知错误'));
      } finally {
        btnXlsx.disabled = false; btnXlsx.textContent = old;
      }
    });

    csvInput.addEventListener('input', updateCsvToXlsx);
    csvDelim.addEventListener('change', updateCsvToXlsx);
    headerIn.addEventListener('change', updateCsvToXlsx);

    const csvFileIn = $('#cxCsvFile', root);
    async function loadCsvFile(file) {
      if (!file) return;
      try {
        const text = await file.text();
        csvInput.value = text.replace(/^\uFEFF/, '');
        fileNameEl.textContent = file.name + ' · ' + fmtBytes(file.size);
        outNameIn.value = safeFileName(file.name.replace(/\.(csv|tsv|txt)$/i, ''), 'box-table');
        updateCsvToXlsx();
        ctx.toast('已载入 ' + file.name);
      } catch (err) { ctx.toast('读取 CSV 文件失败'); }
    }
    $('#cxCsvPick', root).addEventListener('click', () => csvFileIn.click());
    csvFileIn.addEventListener('change', () => {
      const f = csvFileIn.files && csvFileIn.files[0];
      if (f) loadCsvFile(f);
      csvFileIn.value = '';
    });

    $('#cxCsvSample', root).addEventListener('click', () => {
      csvInput.value = SAMPLE_CSV;
      fileNameEl.textContent = '示例 CSV';
      outNameIn.value = 'box-sample';
      sheetNameIn.value = '员工绩效';
      updateCsvToXlsx();
      ctx.toast('已填入示例 CSV');
    });
    $('#cxCsvClear', root).addEventListener('click', () => {
      csvInput.value = '';
      fileNameEl.textContent = '未选择文件';
      outNameIn.value = 'box-table';
      sheetNameIn.value = 'Sheet1';
      updateCsvToXlsx();
    });

    // ---- XLSX -> CSV ----
    const xlsxFileIn = $('#cxXlsxFile', root), xlsxDrop = $('#cxXlsxDrop', root), xlsxNameEl = $('#cxXlsxName', root);
    const xlsxErr = $('#cxXlsxErr', root), xlsxStats = $('#cxXlsxStats', root), csvOut = $('#cxCsvOut', root);
    const outDelim = $('#cxOutDelim', root), csvOutName = $('#cxCsvOutName', root), bomIn = $('#cxBom', root);
    const btnCsv = $('#cxDownloadCsv', root), btnCopy = $('#cxCopyCsv', root);
    let xlsxState = null;
    let csvOutText = '';

    function outDelimChar() {
      if (outDelim.value === 'semicolon') return ';';
      if (outDelim.value === 'tab') return '\t';
      return ',';
    }

    function refreshXlsxOutput() {
      if (!xlsxState) {
        csvOutText = ''; csvOut.value = '';
        btnCsv.disabled = true; btnCopy.disabled = true;
        return;
      }
      const delim = outDelimChar();
      csvOutText = rowsToCsv(xlsxState.rows, delim);
      csvOut.value = csvOutText;
      btnCsv.disabled = false; btnCopy.disabled = false;
    }

    async function loadXlsxData(blob, displayName, isDemo) {
      hideErr(xlsxErr);
      xlsxStats.textContent = '正在解析工作簿…';
      xlsxState = null; refreshXlsxOutput();
      try {
        const res = await parseXlsxFile(blob);
        const width = updateCols(res.rows);
        xlsxState = { rows: res.rows, sheetName: res.sheetName || 'Sheet1' };
        xlsxStats.textContent = '工作表「' + (res.sheetName || 'Sheet1') + '」 · ' + res.rows.length + ' 行 × ' + width + ' 列';
        if (!isDemo) csvOutName.value = safeFileName(String(displayName || 'sheet').replace(/\.xlsx$/i, ''), 'sheet');
        refreshXlsxOutput();
        ctx.toast('已解析工作簿（' + res.rows.length + ' 行）');
      } catch (err) {
        xlsxState = null;
        showErr(xlsxErr, err.message || '无法解析该 .xlsx 文件');
        xlsxStats.textContent = '解析失败';
        refreshXlsxOutput();
        ctx.toast('解析失败：' + (err.message || '未知错误'));
      }
    }

    async function handleXlsxFiles(files) {
      const file = files && files[0];
      if (!file) return;
      if (!/\.xlsx$/i.test(file.name || '') && !/sheet/.test(file.type || '')) {
        showErr(xlsxErr, '请选择 .xlsx 格式的 Excel 工作簿（不支持 .xls / .csv）');
        ctx.toast('请选择 .xlsx 文件');
        return;
      }
      xlsxNameEl.textContent = file.name + ' · ' + fmtBytes(file.size);
      await loadXlsxData(file, file.name || 'sheet.xlsx', false);
    }

    bindDrop(xlsxDrop, xlsxFileIn, handleXlsxFiles);

    outDelim.addEventListener('change', refreshXlsxOutput);
    btnCopy.addEventListener('click', () => {
      if (!csvOutText) return;
      ctx.copy(csvOutText, '已复制 CSV 文本');
    });
    btnCsv.addEventListener('click', () => {
      if (!csvOutText) return;
      const name = safeFileName(csvOutName.value.trim() || 'sheet', 'sheet') + '.csv';
      const prefix = bomIn.checked ? '\uFEFF' : '';
      ctx.download(name, new Blob([prefix + csvOutText], { type: 'text/csv;charset=utf-8' }));
      ctx.toast('已导出 ' + name + '（' + xlsxState.rows.length + ' 行）');
    });
    $('#cxXlsxClear', root).addEventListener('click', () => {
      xlsxState = null; xlsxNameEl.textContent = '选择 .xlsx 文件';
      xlsxStats.textContent = '等待选择 .xlsx 文件';
      csvOutName.value = 'sheet';
      hideErr(xlsxErr);
      refreshXlsxOutput();
    });
    $('#cxXlsxDemo', root).addEventListener('click', async () => {
      const sampleRows = [
        ['城市', '门店', '销量', '同比'],
        ['厦门', '思明店', '1280', '+12.5%'],
        ['福州', '鼓楼店', '960', '-3.2%'],
        ['泉州', '丰泽店', '1105', '+8.1%']
      ];
      try {
        const blob = await buildXlsx(sampleRows, { sheetName: '门店数据', header: true });
        xlsxNameEl.textContent = '示例工作簿 · 门店数据.xlsx';
        await loadXlsxData(blob, '门店数据.xlsx', true);
        csvOutName.value = '门店数据';
      } catch (err) {
        showErr(xlsxErr, err.message || '示例工作簿生成失败');
        ctx.toast('示例工作簿生成失败');
      }
    });

    // ---- tabs ----
    $$('.cx-tab', root).forEach((tab) => {
      tab.addEventListener('click', () => {
        const paneId = tab.getAttribute('data-cx-pane');
        $$('.cx-tab', root).forEach((t) => {
          const on = t === tab;
          t.classList.toggle('is-active', on);
          t.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        $('#cxPaneToXlsx', root).hidden = paneId !== 'toXlsx';
        $('#cxPaneToCsv', root).hidden = paneId !== 'toCsv';
      });
    });

    updateCsvToXlsx();
    refreshXlsxOutput();
  };

  /* ======================================================================
     6. CSV 拆分  (/csvsplit)
     ====================================================================== */
  BT.csvsplit = function (root, ctx) {
    const SAMPLE_CSV = '区域,订单号,客户,金额,状态\n'
      + '华东,A1001,陈女士,128.50,已发货\n'
      + '华北,A1002,林先生,89.00,待付款\n'
      + '华东,A1003,周女士,240.00,已发货\n'
      + '华南,A1004,吴先生,56.80,已完成\n'
      + '华东,A1005,郑先生,312.00,待发货\n'
      + '华北,A1006,王女士,75.20,已发货\n'
      + '华南,A1007,赵先生,198.00,已完成\n'
      + '华东,A1008,孙女士,64.50,已发货\n'
      + '华北,A1009,钱先生,420.00,已完成\n'
      + '华南,A1010,李女士,33.00,待付款\n'
      + '华东,A1011,冯先生,156.00,已发货\n'
      + '华北,A1012,褚女士,99.90,已完成';

    root.innerHTML = `
      <div class="panel csvs-panel">
        <div class="csvs-toolbar">
          <button class="btn btn-ghost btn-sm" type="button" id="csvsPick">选择 CSV 文件</button>
          <input type="file" id="csvsFile" accept=".csv,.tsv,.txt,text/csv,text/plain" hidden>
          <button class="btn btn-ghost btn-sm" type="button" id="csvsSample">填入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="csvsClear">清空</button>
          <span class="csvs-file" id="csvsFileName">未选择文件</span>
        </div>
        <div class="field">
          <label class="field-label" for="csvsInput">CSV 内容</label>
          <textarea class="textarea csvs-textarea" id="csvsInput" spellcheck="false" placeholder="粘贴 CSV 内容，或点击上方选择 .csv 文件…"></textarea>
        </div>
        <div class="csvs-opts">
          <div class="field">
            <label class="field-label" for="csvsDelim">分隔符</label>
            <select class="select select-sm" id="csvsDelim">
              <option value="auto" selected>自动识别</option>
              <option value="comma">逗号 ,</option>
              <option value="semicolon">分号 ;</option>
              <option value="tab">制表符 Tab</option>
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="csvsBase">文件名前缀</label>
            <input class="input" id="csvsBase" type="text" value="csv-split" maxlength="50" autocomplete="off">
          </div>
          <label class="switch csvs-switch" for="csvsHeader"><input type="checkbox" id="csvsHeader" checked><span class="switch-track" aria-hidden="true"></span><span>首行是表头（每个分表保留）</span></label>
          <label class="switch csvs-switch" for="csvsBom"><input type="checkbox" id="csvsBom" checked><span class="switch-track" aria-hidden="true"></span><span>CSV 加 UTF-8 BOM</span></label>
        </div>
        <div class="csvs-mode-row">
          <div class="cx-tabs csvs-modes" role="group" aria-label="拆分方式">
            <button class="cx-tab is-active" type="button" data-csvs-mode="rows" id="csvsModeRows" aria-pressed="true">按行数拆分</button>
            <button class="cx-tab" type="button" data-csvs-mode="column" id="csvsModeCol" aria-pressed="false">按列值拆分</button>
          </div>
          <div class="field csvs-mode-opt" id="csvsRowsOpt">
            <label class="field-label" for="csvsRowCount">每份行数（不含表头）</label>
            <input class="input" type="number" id="csvsRowCount" min="1" max="100000" step="1" value="100">
          </div>
          <div class="csvs-col-opt" id="csvsColOpt" hidden>
            <div class="field">
              <label class="field-label" for="csvsCol">按哪一列分组</label>
              <select class="select select-sm" id="csvsCol"></select>
            </div>
            <label class="switch csvs-switch" for="csvsTrim"><input type="checkbox" id="csvsTrim"><span class="switch-track" aria-hidden="true"></span><span>忽略首尾空格与大小写</span></label>
          </div>
        </div>
        <div class="cx-err" id="csvsErr" hidden></div>
        <div class="csvs-stats" id="csvsStats">等待输入 CSV 内容</div>
        <div class="csvs-groups" id="csvsGroups"></div>
        <div class="csvs-actions">
          <button class="btn btn-primary btn-sm" type="button" id="csvsGo" disabled>拆分并下载 ZIP</button>
          <span class="hint">每个分表会保留表头；ZIP 在浏览器本地打包，文件不会上传。</span>
        </div>
        <div class="csvs-done" id="csvsDone" hidden></div>
      </div>`;

    const input = $('#csvsInput', root), delimIn = $('#csvsDelim', root), baseIn = $('#csvsBase', root);
    const headerIn = $('#csvsHeader', root), bomIn = $('#csvsBom', root);
    const rowsOpt = $('#csvsRowsOpt', root), colOpt = $('#csvsColOpt', root), rowCountIn = $('#csvsRowCount', root);
    const colSel = $('#csvsCol', root), trimIn = $('#csvsTrim', root);
    const errEl = $('#csvsErr', root), statsEl = $('#csvsStats', root), groupsEl = $('#csvsGroups', root);
    const goBtn = $('#csvsGo', root), doneEl = $('#csvsDone', root), fileIn = $('#csvsFile', root), fileNameEl = $('#csvsFileName', root);
    let mode = 'rows';
    let plan = [];
    let planDelim = ',';
    let planBase = 'csv-split';

    function showErr(msg) { errEl.textContent = msg; errEl.hidden = false; doneEl.hidden = true; }
    function hideErr() { errEl.textContent = ''; errEl.hidden = true; doneEl.hidden = true; }

    function populateColSelect(names, width, headerRow) {
      const prev = colSel.value;
      const opts = [];
      for (let i = 0; i < width; i++) {
        let label = names && names[i] != null ? String(names[i]) : ('第 ' + (i + 1) + ' 列');
        if (!label.trim()) label = '第 ' + (i + 1) + ' 列';
        opts.push('<option value="' + i + '">' + esc(label) + '（第 ' + (i + 1) + ' 列）</option>');
      }
      colSel.innerHTML = opts.join('');
      if (prev !== '' && Number(prev) < width) colSel.value = prev;
      else colSel.value = '0';
    }

    function renderGroups() {
      if (!plan.length) { groupsEl.innerHTML = ''; return; }
      const shown = plan.slice(0, 16);
      let html = shown.map((g) => '<span class="csvs-chip"><b>' + esc(g.label) + '</b><small>' + g.count + ' 行 → ' + esc(g.file) + '</small></span>').join('');
      if (plan.length > shown.length) html += '<span class="csvs-more">… 还有 ' + (plan.length - shown.length) + ' 份</span>';
      groupsEl.innerHTML = html;
    }

    function computePlan() {
      hideErr();
      plan = [];
      const raw = input.value;
      if (!raw.trim()) {
        statsEl.textContent = '等待输入 CSV 内容';
        groupsEl.innerHTML = '';
        goBtn.disabled = true;
        return;
      }
      try {
        const delim = resolveDelim(delimIn.value, raw);
        const rows = parseCSV(raw, delim);
        if (!rows.length) throw new Error('没有可拆分的 CSV 内容');
        if (rows.length > 100001) throw new Error('行数超过 100,000 行，建议先按行拆分或分割文件');
        const width = updateCols(rows);
        if (width > 100) throw new Error('列数超过 100 列，建议改用专业表格工具处理');
        const header = headerIn.checked;
        const headerRow = header ? rows[0] : null;
        const dataRows = header ? rows.slice(1) : rows;
        const base = safeFileName(baseIn.value.trim() || 'csv-split', 'csv-split');

        if (mode === 'rows') {
          const n = parseInt(rowCountIn.value, 10);
          if (!Number.isFinite(n) || n < 1) throw new Error('每份行数必须是大于 0 的整数');
          if (!dataRows.length) throw new Error('没有可拆分的行（至少需要一行数据）');
          const chunks = [];
          for (let i = 0; i < dataRows.length; i += n) chunks.push(dataRows.slice(i, i + n));
          plan = chunks.map((chunk, idx) => ({
            label: '第 ' + (idx + 1) + ' 份',
            count: chunk.length,
            rows: header ? [headerRow].concat(chunk) : chunk,
            file: base + '-part' + (idx + 1) + '.csv'
          }));
          statsEl.textContent = '共 ' + dataRows.length + ' 行数据 → 将拆成 ' + plan.length + ' 份，每份最多 ' + n + ' 行';
        } else {
          if (!dataRows.length) throw new Error('没有可拆分的行（至少需要一行数据）');
          populateColSelect(headerRow, width, headerRow);
          const ci = parseInt(colSel.value, 10) || 0;
          const trimMode = trimIn.checked;
          const map = new Map();
          for (const r of dataRows) {
            const rawKey = r[ci] == null ? '' : String(r[ci]);
            const key = trimMode ? rawKey.trim().toLowerCase() : rawKey;
            if (!map.has(key)) map.set(key, { label: rawKey.trim(), rows: [] });
            map.get(key).rows.push(r);
          }
          if (map.size > 500) throw new Error('该列有 ' + map.size + ' 个不同取值，超过 500 份上限，建议改用按行数拆分');
          const used = new Set();
          let idx = 0;
          for (const [key, g] of map) {
            idx++;
            const labelRaw = g.label === '' ? '空值' : g.label;
            const safe = (safeFileName(labelRaw, 'value').slice(0, 36) || 'value');
            let fname = base + '-' + safe + '.csv';
            let dedupe = 2;
            while (used.has(fname.toLowerCase())) { fname = base + '-' + safe + '-' + (dedupe++) + '.csv'; }
            used.add(fname.toLowerCase());
            plan.push({
              label: g.label === '' ? '(空值)' : g.label,
              count: g.rows.length,
              rows: header ? [headerRow].concat(g.rows) : g.rows,
              file: fname
            });
          }
          const colNameTxt = headerRow && headerRow[ci] && String(headerRow[ci]).trim() ? String(headerRow[ci]).trim() : ('第 ' + (ci + 1) + ' 列');
          statsEl.textContent = '共 ' + dataRows.length + ' 行数据 → 按「' + colNameTxt + '」拆成 ' + plan.length + ' 份';
        }
        planDelim = delim;
        planBase = base;
        renderGroups();
        goBtn.disabled = false;
      } catch (err) {
        plan = [];
        groupsEl.innerHTML = '';
        showErr(err.message || '拆分方案计算失败');
        statsEl.textContent = '无法拆分';
        goBtn.disabled = true;
      }
    }

    function setMode(next) {
      mode = next;
      rowsOpt.hidden = mode !== 'rows';
      colOpt.hidden = mode !== 'column';
      $$('[data-csvs-mode]', root).forEach((b) => {
        const on = b.getAttribute('data-csvs-mode') === mode;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      computePlan();
    }
    $$('[data-csvs-mode]', root).forEach((b) => b.addEventListener('click', () => setMode(b.getAttribute('data-csvs-mode'))));

    input.addEventListener('input', computePlan);
    delimIn.addEventListener('change', computePlan);
    baseIn.addEventListener('input', computePlan);
    headerIn.addEventListener('change', computePlan);
    rowCountIn.addEventListener('input', computePlan);
    colSel.addEventListener('change', computePlan);
    trimIn.addEventListener('change', computePlan);

    fileIn.addEventListener('change', async () => {
      const f = fileIn.files && fileIn.files[0];
      fileIn.value = '';
      if (!f) return;
      try {
        const text = await f.text();
        input.value = text.replace(/^\uFEFF/, '');
        fileNameEl.textContent = f.name + ' · ' + fmtBytes(f.size);
        baseIn.value = safeFileName(f.name.replace(/\.(csv|tsv|txt)$/i, ''), 'csv-split');
        computePlan();
        ctx.toast('已载入 ' + f.name);
      } catch (err) { ctx.toast('读取 CSV 文件失败'); }
    });
    $('#csvsPick', root).addEventListener('click', () => fileIn.click());

    $('#csvsSample', root).addEventListener('click', () => {
      input.value = SAMPLE_CSV;
      fileNameEl.textContent = '示例 CSV';
      baseIn.value = 'orders';
      rowCountIn.value = '4';
      setMode('rows');
      ctx.toast('已填入示例 CSV 并设为每份 4 行');
    });
    $('#csvsClear', root).addEventListener('click', () => {
      input.value = '';
      fileNameEl.textContent = '未选择文件';
      baseIn.value = 'csv-split';
      computePlan();
    });

    goBtn.addEventListener('click', async () => {
      if (!plan.length) return;
      const old = goBtn.textContent;
      goBtn.disabled = true; goBtn.textContent = '正在打包…';
      hideErr();
      try {
        await new Promise((r) => setTimeout(r, 20));
        const zip = new JSZip();
        const bom = bomIn.checked ? '\uFEFF' : '';
        for (const g of plan) {
          zip.file(g.file, bom + rowsToCsv(g.rows, planDelim));
        }
        const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
        const zipName = planBase + '-split.zip';
        const fileCount = plan.length;
        const rowCount = plan.reduce((a, g) => a + g.count, 0);
        ctx.download(zipName, blob);
        doneEl.hidden = false;
        doneEl.textContent = '已打包 ' + fileCount + ' 个 CSV 文件 · 共 ' + rowCount + ' 行数据 · ZIP 约 ' + fmtBytes(blob.size) + ' · 下载 ' + zipName;
        ctx.toast('已生成 ' + fileCount + ' 个 CSV 并打包下载');
      } catch (err) {
        showErr('打包失败：' + (err.message || '未知错误'));
        ctx.toast('打包失败，请重试');
      } finally {
        goBtn.disabled = false; goBtn.textContent = old;
      }
    });

    computePlan();
  };
})();