/* Design Box tools part 2: grid9 / img2ascii / pixelate / qrstyle / qrscan /
   qrcard / gifsplit / gifmake / meme / svg2png / barcode / chromakey.
   Own implementation; vendor globals: qrcode, jsQR, JsBarcode, omggif, JSZip. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  /* ---------- shared helpers ---------- */
  function mkCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }
  function previewCanvas() {
    const c = mkCanvas(640, 400); c.className = 'tool-canvas'; return c;
  }
  function downloadCanvas(canvas, name, type, quality) {
    if (canvas.toBlob) canvas.toBlob((b) => { if (b) T.download(name, b); else T.toast('导出失败'); }, type || 'image/png', quality);
    else T.toast('当前浏览器不支持导出图片');
  }
  function loadImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('没有选择文件'));
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve({ img, url, w: img.naturalWidth, h: img.naturalHeight, name: file.name });
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读取失败，换一张试试（支持 JPG/PNG/WebP/GIF 首帧）')); };
      img.src = url;
    });
  }
  /* Built-in demo picture so every image tool works before any upload. */
  function demoSource() {
    const c = mkCanvas(800, 600), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 800, 600);
    g.addColorStop(0, '#7ec8e3'); g.addColorStop(0.55, '#fdf6d8'); g.addColorStop(1, '#f6b17a');
    x.fillStyle = g; x.fillRect(0, 0, 800, 600);
    x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(640, 130, 62, 0, 7); x.fill();
    x.fillStyle = '#4a7c59';
    x.beginPath(); x.moveTo(0, 600); x.lineTo(240, 300); x.lineTo(470, 600); x.closePath(); x.fill();
    x.fillStyle = '#38604a';
    x.beginPath(); x.moveTo(300, 600); x.lineTo(560, 260); x.lineTo(800, 600); x.closePath(); x.fill();
    x.fillStyle = '#ffffff';
    [[150, 110], [330, 80], [480, 150]].forEach(([cx, cy]) => {
      x.beginPath(); x.ellipse(cx, cy, 70, 26, 0, 0, 7); x.ellipse(cx + 45, cy + 8, 52, 20, 0, 0, 7); x.fill();
    });
    x.fillStyle = '#17301f'; x.font = 'bold 44px sans-serif'; x.textAlign = 'center';
    x.fillText('示例图片', 400, 545);
    return { img: c, w: 800, h: 600, name: 'demo.png' };
  }
  function rangeField(label, min, max, value, unit) {
    const r = T.input('range'); r.min = min; r.max = max; r.value = value; r.step = 1;
    const val = T.h('span', { class: 'hint', text: value + (unit || '') });
    r.addEventListener('input', () => { val.textContent = r.value + (unit || ''); });
    const wrap = T.field(label, T.h('div', { class: 'row' }, [r, val]));
    wrap.range = r;
    return wrap;
  }
  function colorField(label, value) {
    const c = T.input('color'); c.value = value;
    const wrap = T.field(label, c); wrap.color = c; return wrap;
  }
  function numField(label, value, min, max) {
    const n = T.input('number', '', value); if (min != null) n.min = min; if (max != null) n.max = max;
    const wrap = T.field(label, n); wrap.num = n; return wrap;
  }
  function layout(root, controls, main) {
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '设置' })].concat(controls)),
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '预览 / 结果' })].concat(main)),
    ]));
  }
  function zipDownload(files, zipName, err) {
    if (typeof JSZip === 'undefined') { err.show('ZIP 库未加载，请刷新页面重试'); return Promise.resolve(); }
    const zip = new JSZip();
    files.forEach(([name, blob]) => zip.file(name, blob));
    return zip.generateAsync({ type: 'blob' }).then((b) => T.download(zipName, b));
  }
  const canvasBlob = (c, type, q) => new Promise((res) => c.toBlob(res, type || 'image/png', q));
  function makeQr(text, level) {
    if (typeof window.qrcode !== 'function') throw new Error('二维码库未加载，请刷新页面重试');
    if (window.qrcode.stringToBytesFuncs && window.qrcode.stringToBytesFuncs['UTF-8']) {
      window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
    }
    const qr = window.qrcode(0, level || 'M');
    qr.addData(text); qr.make();
    return qr;
  }

  /* ================= grid9 九宫格切图 ================= */
  window.BOX_TOOLS['grid9'] = function (root, T) {
    const err = T.errorBox();
    let src = demoSource(), tiles = [];
    const rowsF = numField('行数', 3, 1, 10), colsF = numField('列数', 3, 1, 10);
    const square = T.checkbox('先居中裁成正方形（朋友圈九宫格）', true);
    const fmt = T.select([['image/png', 'PNG'], ['image/jpeg', 'JPEG']], 'image/png');
    const grid = T.h('div', { class: 'row wrap' });
    const meta = T.h('div', { class: 'hint' });
    const drop = T.fileDrop('image/*', false, (files) => {
      loadImageFile(files[0]).then((s) => { src = s; render(); })
        .catch((e) => err.show(e.message));
    }, '点击选择图片，或拖到这里（不传则用示例图）');
    function render() {
      err.clear();
      const rows = Math.min(10, Math.max(1, parseInt(rowsF.num.value, 10) || 3));
      const cols = Math.min(10, Math.max(1, parseInt(colsF.num.value, 10) || 3));
      let sx = 0, sy = 0, sw = src.w, sh = src.h;
      if (square.box.checked) { const s = Math.min(sw, sh); sx = (sw - s) / 2; sy = (sh - s) / 2; sw = sh = s; }
      const tw = Math.floor(sw / cols), th = Math.floor(sh / rows);
      tiles = []; grid.innerHTML = '';
      grid.style.display = 'grid';
      grid.style.gridTemplateColumns = 'repeat(' + cols + ',1fr)';
      grid.style.gap = '4px';
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const cv = mkCanvas(tw, th);
        cv.getContext('2d').drawImage(src.img, sx + c * tw, sy + r * th, tw, th, 0, 0, tw, th);
        cv.className = 'tool-canvas'; cv.style.width = '100%'; cv.style.cursor = 'pointer';
        cv.title = '点击下载这一块';
        const idx = r * cols + c + 1;
        cv.addEventListener('click', () => downloadCanvas(cv, 'grid-' + idx + (fmt.value === 'image/jpeg' ? '.jpg' : '.png'), fmt.value, 0.92));
        tiles.push(cv); grid.appendChild(cv);
      }
      meta.textContent = '原图 ' + src.w + '×' + src.h + '，每块 ' + tw + '×' + th + '，共 ' + tiles.length + ' 块；点击任意一块单独下载。';
    }
    const zipBtn = T.btn('打包 ZIP 下载全部', 'btn-primary', async () => {
      const ext = fmt.value === 'image/jpeg' ? '.jpg' : '.png';
      const files = [];
      for (let i = 0; i < tiles.length; i++) files.push(['grid-' + String(i + 1).padStart(2, '0') + ext, await canvasBlob(tiles[i], fmt.value, 0.92)]);
      zipDownload(files, 'grid-' + tiles.length + '.zip', err);
    });
    T.onInput([rowsF.num, colsF.num, square, fmt], render);
    layout(root, [drop, rowsF, colsF, square, T.field('导出格式', fmt), zipBtn, err.el],
      [grid, meta]);
    render();
  };

  /* ================= img2ascii 图片转字符画 ================= */
  window.BOX_TOOLS['img2ascii'] = function (root, T) {
    const err = T.errorBox();
    let src = demoSource();
    const widthF = rangeField('宽度（字符数）', 20, 200, 90);
    const charset = T.select([
      [' .:-=+*#%@', '经典灰阶'], [' ░▒▓█', '方块'], [' .oO@', '简洁'],
      [' 123456789', '数字'], [' .,:;i1tfLCG08@', '细腻'],
    ], ' .:-=+*#%@');
    const invert = T.checkbox('反色（深底浅字时勾选）', false);
    const out = T.textarea('字符画会生成在这里…', 24); out.readOnly = true;
    out.style.fontFamily = 'monospace'; out.style.fontSize = '8px'; out.style.lineHeight = '1';
    out.style.whiteSpace = 'pre';
    const meta = T.h('div', { class: 'hint' });
    const drop = T.fileDrop('image/*', false, (files) => {
      loadImageFile(files[0]).then((s) => { src = s; render(); }).catch((e) => err.show(e.message));
    }, '点击选择图片，或拖到这里（不传则用示例图）');
    function render() {
      err.clear();
      const w = parseInt(widthF.range.value, 10);
      const h = Math.max(1, Math.round(w * (src.h / src.w) * 0.5)); // char cells are ~2x tall
      const cv = mkCanvas(w, h), x = cv.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
      x.drawImage(src.img, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data;
      const chars = charset.value, lines = [];
      for (let j = 0; j < h; j++) {
        let line = '';
        for (let i = 0; i < w; i++) {
          const p = (j * w + i) * 4;
          let lum = (0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]) / 255;
          if (invert.box.checked) lum = 1 - lum;
          line += chars[Math.min(chars.length - 1, Math.floor((1 - lum) * chars.length))];
        }
        lines.push(line.replace(/\s+$/, ''));
      }
      out.value = lines.join('\n');
      meta.textContent = w + ' × ' + h + ' 字符，共 ' + out.value.length + ' 字符。粘贴时请用等宽字体。';
    }
    T.onInput([widthF.range, charset, invert], render);
    layout(root, [drop, widthF, T.field('字符集', charset), invert,
      T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => out.value, '复制字符画'),
        T.btn('下载 .txt', 'btn-ghost btn-sm', () => out.value && T.download('ascii.txt', out.value)),
      ]), err.el],
      [out, meta]);
    render();
  };

  /* ================= pixelate 图片像素化 ================= */
  window.BOX_TOOLS['pixelate'] = function (root, T) {
    const err = T.errorBox();
    let src = demoSource(), rect = null, dragStart = null;
    const mode = T.seg([['whole', '全图像素风'], ['region', '局部马赛克']], 'whole', () => render());
    const blockF = rangeField('像素块大小', 2, 80, 16, 'px');
    const levelsF = rangeField('色阶（越小越复古，256=原色）', 2, 256, 256);
    const canvas = previewCanvas();
    const meta = T.h('div', { class: 'hint', text: '局部模式：在预览图上拖拽框选要打码的区域。' });
    const drop = T.fileDrop('image/*', false, (files) => {
      loadImageFile(files[0]).then((s) => { src = s; rect = null; render(); }).catch((e) => err.show(e.message));
    }, '点击选择图片，或拖到这里（不传则用示例图）');
    function posterize(ctx, w, h, levels) {
      if (levels >= 256) return;
      const img = ctx.getImageData(0, 0, w, h), d = img.data, step = 255 / (levels - 1);
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.round(Math.round(d[i] / step) * step);
        d[i + 1] = Math.round(Math.round(d[i + 1] / step) * step);
        d[i + 2] = Math.round(Math.round(d[i + 2] / step) * step);
      }
      ctx.putImageData(img, 0, 0);
    }
    function pixelRegion(ctx, x0, y0, w, h, block) {
      const sw = Math.max(1, Math.round(w / block)), sh = Math.max(1, Math.round(h / block));
      const small = mkCanvas(sw, sh);
      small.getContext('2d').drawImage(src.img, x0, y0, w, h, 0, 0, sw, sh);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, sw, sh, x0, y0, w, h);
      ctx.imageSmoothingEnabled = true;
    }
    function render() {
      err.clear();
      canvas.width = src.w; canvas.height = src.h;
      const x = canvas.getContext('2d');
      const block = parseInt(blockF.range.value, 10), levels = parseInt(levelsF.range.value, 10);
      if (mode.get() === 'whole') {
        x.drawImage(src.img, 0, 0);
        pixelRegion(x, 0, 0, src.w, src.h, block);
        posterize(x, src.w, src.h, levels);
      } else {
        x.drawImage(src.img, 0, 0);
        if (rect && rect.w > 4 && rect.h > 4) {
          pixelRegion(x, rect.x, rect.y, rect.w, rect.h, block);
          x.strokeStyle = '#e33'; x.lineWidth = Math.max(2, src.w / 400);
          x.setLineDash([8, 6]); x.strokeRect(rect.x, rect.y, rect.w, rect.h); x.setLineDash([]);
        }
      }
    }
    function toImgCoords(e) {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height };
    }
    canvas.addEventListener('pointerdown', (e) => {
      if (mode.get() !== 'region') return;
      dragStart = toImgCoords(e); canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragStart) return;
      const p = toImgCoords(e);
      rect = { x: Math.min(dragStart.x, p.x), y: Math.min(dragStart.y, p.y),
               w: Math.abs(p.x - dragStart.x), h: Math.abs(p.y - dragStart.y) };
      render();
    });
    canvas.addEventListener('pointerup', () => { dragStart = null; render(); });
    const dlBtn = T.btn('下载 PNG', 'btn-primary', () => {
      // export without the selection outline
      const keep = rect; rect = mode.get() === 'region' ? keep : null;
      const out = mkCanvas(src.w, src.h), x = out.getContext('2d');
      const block = parseInt(blockF.range.value, 10), levels = parseInt(levelsF.range.value, 10);
      x.drawImage(src.img, 0, 0);
      if (mode.get() === 'whole') { pixelRegion(x, 0, 0, src.w, src.h, block); posterize(x, src.w, src.h, levels); }
      else if (keep && keep.w > 4 && keep.h > 4) pixelRegion(x, keep.x, keep.y, keep.w, keep.h, block);
      downloadCanvas(out, 'pixelate.png');
    });
    T.onInput([blockF.range, levelsF.range], render);
    layout(root, [drop, T.field('模式', mode), blockF, levelsF, dlBtn,
      T.btn('清除选区', 'btn-ghost btn-sm', () => { rect = null; render(); }), err.el],
      [canvas, meta]);
    render();
  };

  /* ================= qrstyle 二维码美化 ================= */
  window.BOX_TOOLS['qrstyle'] = function (root, T) {
    const err = T.errorBox();
    let logo = null;
    const text = T.textarea('输入网址或文字…', 3); text.value = 'https://example.com';
    const fgF = colorField('前景色', '#111111'), bgF = colorField('背景色', '#ffffff');
    const style = T.seg([['square', '方块'], ['dot', '圆点'], ['round', '圆角']], 'round', () => render());
    const sizeF = rangeField('导出尺寸', 256, 1600, 800, 'px');
    const centerText = T.input('text', '中心文字（可选，如 扫码）', '');
    const level = T.select([['M', 'M（15%）'], ['Q', 'Q（25%）'], ['H', 'H（30%，带 Logo 推荐）'], ['L', 'L（7%）']], 'H');
    const canvas = previewCanvas();
    const meta = T.h('div', { class: 'hint' });
    const logoDrop = T.fileDrop('image/*', false, (files) => {
      loadImageFile(files[0]).then((s) => { logo = s; render(); }).catch((e) => err.show(e.message));
    }, '可选：上传中心 Logo 图片');
    function roundRect(x, px, py, w, h, r) {
      x.beginPath();
      x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r);
      x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r);
      x.arcTo(px, py, px + w, py, r); x.closePath();
    }
    function render() {
      err.clear();
      const content = text.value.trim();
      if (!content) { err.show('先输入要编码的内容'); return; }
      let qr;
      try { qr = makeQr(content, level.value); }
      catch (e) { err.show('生成失败：内容太长或纠错等级太高，试着缩短内容或降低等级'); return; }
      const n = qr.getModuleCount(), quiet = 2, size = parseInt(sizeF.range.value, 10);
      canvas.width = size; canvas.height = size;
      const x = canvas.getContext('2d'), cell = size / (n + quiet * 2);
      x.fillStyle = bgF.color.value; x.fillRect(0, 0, size, size);
      x.fillStyle = fgF.color.value;
      const st = style.get();
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (!qr.isDark(r, c)) continue;
        const px = (c + quiet) * cell, py = (r + quiet) * cell;
        if (st === 'dot') { x.beginPath(); x.arc(px + cell / 2, py + cell / 2, cell * 0.46, 0, 7); x.fill(); }
        else if (st === 'round') { roundRect(x, px + cell * 0.06, py + cell * 0.06, cell * 0.88, cell * 0.88, cell * 0.3); x.fill(); }
        else x.fillRect(px, py, cell + 0.5, cell + 0.5);
      }
      const label = centerText.value.trim();
      if (logo || label) {
        const box = size * 0.22, bx = (size - box) / 2, by = (size - box) / 2;
        x.fillStyle = bgF.color.value; roundRect(x, bx - 6, by - 6, box + 12, box + 12, 14); x.fill();
        if (logo) x.drawImage(logo.img, bx, by, box, box);
        else {
          x.fillStyle = fgF.color.value; x.textAlign = 'center'; x.textBaseline = 'middle';
          x.font = 'bold ' + Math.round(box / Math.max(2, label.length) * 1.1) + 'px sans-serif';
          x.fillText(label, size / 2, size / 2 + 2, box);
        }
      }
      meta.textContent = n + '×' + n + ' 模块，导出 ' + size + '×' + size + ' PNG。美化后请先用手机扫一遍确认可识别（深色前景+浅色背景最稳）。';
    }
    T.onInput([text, fgF.color, bgF.color, sizeF.range, centerText, level], render);
    layout(root, [T.field('内容', text), T.h('div', { class: 'row wrap' }, [fgF, bgF]),
      T.field('模块风格', style), sizeF, T.field('纠错等级', level),
      T.field('中心文字', centerText), logoDrop,
      T.h('div', { class: 'row wrap' }, [
        T.btn('下载 PNG', 'btn-primary', () => downloadCanvas(canvas, 'qrcode-style.png')),
        T.btn('移除 Logo', 'btn-ghost btn-sm', () => { logo = null; render(); }),
      ]), err.el],
      [canvas, meta]);
    render();
  };

  /* ================= qrscan 二维码扫描 ================= */
  window.BOX_TOOLS['qrscan'] = function (root, T) {
    const err = T.errorBox();
    const result = T.resultBox('识别结果会显示在这里');
    const meta = T.h('div', { class: 'hint' });
    let lastText = '', stream = null, scanTimer = null;
    const video = T.h('video', { class: 'tool-canvas', playsinline: true, muted: true });
    video.style.maxWidth = '100%'; video.style.display = 'none';
    const openBtn = T.btn('打开链接', 'btn-ghost btn-sm', () => {
      if (/^https?:\/\//i.test(lastText)) window.open(lastText, '_blank', 'noopener');
      else T.toast('结果不是网址');
    });
    openBtn.style.display = 'none';
    function describe(text) {
      if (/^https?:\/\//i.test(text)) return '网址链接';
      if (/^WIFI:/i.test(text)) return 'Wi-Fi 配置';
      if (/^BEGIN:VCARD/i.test(text)) return '联系人名片 vCard';
      if (/^mailto:/i.test(text) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return '邮箱';
      if (/^tel:/i.test(text) || /^\+?\d[\d\s-]{6,}$/.test(text)) return '电话号码';
      if (/^otpauth:/i.test(text)) return '两步验证密钥';
      return '纯文本';
    }
    function showResult(text) {
      lastText = text;
      result.set(text);
      meta.textContent = '类型：' + describe(text) + '，共 ' + text.length + ' 字符';
      openBtn.style.display = /^https?:\/\//i.test(text) ? '' : 'none';
    }
    function decodeCanvas(cv) {
      if (typeof jsQR !== 'function') { err.show('识别库未加载，请刷新页面重试'); return null; }
      const x = cv.getContext('2d');
      const img = x.getImageData(0, 0, cv.width, cv.height);
      const code = jsQR(img.data, cv.width, cv.height, { inversionAttempts: 'attemptBoth' });
      return code ? code.data : null;
    }
    const drop = T.fileDrop('image/*', false, (files) => {
      err.clear();
      loadImageFile(files[0]).then((s) => {
        // try a few scales: original can be huge, small codes need upscaling
        for (const scale of [1, 0.5, 2, 0.25]) {
          const w = Math.min(2400, Math.round(s.w * scale)), h = Math.round(s.h * w / s.w);
          if (w < 40) continue;
          const cv = mkCanvas(w, h);
          cv.getContext('2d').drawImage(s.img, 0, 0, w, h);
          const text = decodeCanvas(cv);
          if (text) { showResult(text); return; }
        }
        err.show('没识别出二维码：确认图片里有完整清晰的二维码，或换一张更清楚的图');
      }).catch((e) => err.show(e.message));
    }, '点击选择二维码图片，或拖到这里');
    function stopCamera() {
      if (scanTimer) { clearInterval(scanTimer); scanTimer = null; }
      if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
      video.style.display = 'none'; video.srcObject = null;
    }
    const camBtn = T.btn('打开摄像头扫码', 'btn-ghost', async () => {
      if (stream) { stopCamera(); camBtn.textContent = '打开摄像头扫码'; return; }
      err.clear();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        err.show('当前浏览器不支持摄像头（需 HTTPS 或 localhost）'); return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        video.srcObject = stream; video.style.display = '';
        await video.play();
        camBtn.textContent = '关闭摄像头';
        const cv = mkCanvas(640, 480);
        scanTimer = setInterval(() => {
          if (!video.videoWidth) return;
          cv.width = video.videoWidth; cv.height = video.videoHeight;
          cv.getContext('2d').drawImage(video, 0, 0);
          const text = decodeCanvas(cv);
          if (text) { showResult(text); T.toast('识别成功'); stopCamera(); camBtn.textContent = '打开摄像头扫码'; }
        }, 300);
      } catch (e) {
        err.show('摄像头打开失败：' + (e && e.name === 'NotAllowedError' ? '权限被拒绝，请在浏览器设置里允许' : (e.message || e)));
      }
    });
    layout(root, [drop, camBtn,
      T.h('div', { class: 'hint', text: '识别全在本机完成，图片不上传。摄像头扫码需 HTTPS 环境。' }), err.el],
      [video, result.el, meta,
       T.h('div', { class: 'row wrap' }, [T.copyBtn(() => lastText, '复制结果'), openBtn])]);
  };

  /* ================= qrcard 二维码名片 ================= */
  window.BOX_TOOLS['qrcard'] = function (root, T) {
    const err = T.errorBox();
    const f = {
      name: T.input('text', '姓名（必填）', '张三'),
      org: T.input('text', '公司 / 组织', '示例科技有限公司'),
      title: T.input('text', '职位', '产品经理'),
      mobile: T.input('tel', '手机号', '13800000000'),
      phone: T.input('tel', '座机（可选）', ''),
      email: T.input('email', '邮箱', 'zhangsan@example.com'),
      url: T.input('url', '网址（可选）', ''),
      address: T.input('text', '地址（可选）', ''),
      note: T.input('text', '备注（可选）', ''),
    };
    const canvas = previewCanvas();
    const vcardOut = T.textarea('', 8); vcardOut.readOnly = true;
    const escV = (s) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    function buildVCard() {
      const v = (k) => f[k].value.trim();
      const lines = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + escV(v('name') || '未命名'),
        'N:' + escV(v('name') || '未命名') + ';;;;'];
      if (v('org')) lines.push('ORG:' + escV(v('org')));
      if (v('title')) lines.push('TITLE:' + escV(v('title')));
      if (v('mobile')) lines.push('TEL;TYPE=CELL:' + v('mobile'));
      if (v('phone')) lines.push('TEL;TYPE=WORK:' + v('phone'));
      if (v('email')) lines.push('EMAIL:' + v('email'));
      if (v('url')) lines.push('URL:' + v('url'));
      if (v('address')) lines.push('ADR;TYPE=WORK:;;' + escV(v('address')) + ';;;;');
      if (v('note')) lines.push('NOTE:' + escV(v('note')));
      lines.push('END:VCARD');
      return lines.join('\r\n');
    }
    function render() {
      err.clear();
      const vcard = buildVCard();
      vcardOut.value = vcard;
      let qr;
      try { qr = makeQr(vcard, 'M'); }
      catch (e) { err.show('内容太长，二维码装不下，删减备注/地址再试'); return; }
      // name-card image: text left, QR right
      canvas.width = 1000; canvas.height = 560;
      const x = canvas.getContext('2d');
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 1000, 560);
      x.fillStyle = '#111111'; x.fillRect(0, 0, 1000, 14);
      x.textAlign = 'left'; x.textBaseline = 'alphabetic';
      const v = (k) => f[k].value.trim();
      x.fillStyle = '#111'; x.font = 'bold 64px sans-serif';
      x.fillText(v('name') || '未命名', 56, 120, 520);
      x.font = '30px sans-serif'; x.fillStyle = '#555';
      let y = 176;
      if (v('title') || v('org')) { x.fillText([v('title'), v('org')].filter(Boolean).join(' · '), 56, y, 520); y += 56; }
      x.font = '28px sans-serif'; x.fillStyle = '#222';
      [['手机', v('mobile')], ['座机', v('phone')], ['邮箱', v('email')], ['网址', v('url')], ['地址', v('address')]]
        .forEach(([k, val]) => { if (val) { x.fillText(k + '：' + val, 56, y, 540); y += 48; } });
      const n = qr.getModuleCount(), quiet = 2, box = 420, cell = box / (n + quiet * 2);
      const ox = 1000 - box - 48, oy = (560 - box) / 2;
      x.fillStyle = '#fff'; x.fillRect(ox, oy, box, box);
      x.fillStyle = '#111';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) x.fillRect(ox + (c + quiet) * cell, oy + (r + quiet) * cell, cell + 0.5, cell + 0.5);
      }
      x.fillStyle = '#888'; x.font = '22px sans-serif'; x.textAlign = 'center';
      x.fillText('扫码保存联系人', ox + box / 2, oy + box + 36);
    }
    T.onInput(Object.values(f), render);
    layout(root, [
      T.field('姓名', f.name), T.field('公司', f.org), T.field('职位', f.title),
      T.field('手机号', f.mobile), T.field('座机', f.phone), T.field('邮箱', f.email),
      T.field('网址', f.url), T.field('地址', f.address), T.field('备注', f.note),
      T.h('div', { class: 'row wrap' }, [
        T.btn('下载名片图 PNG', 'btn-primary', () => downloadCanvas(canvas, 'name-card.png')),
        T.btn('下载 .vcf', 'btn-ghost btn-sm', () => T.download('contact.vcf', buildVCard(), 'text/vcard;charset=utf-8')),
        T.copyBtn(() => vcardOut.value, '复制 vCard'),
      ]), err.el],
      [canvas, T.h('div', { class: 'pane-label', text: 'vCard 内容（二维码编码的就是它）' }), vcardOut]);
    render();
  };

  /* ================= gifsplit GIF 分解 ================= */
  window.BOX_TOOLS['gifsplit'] = function (root, T) {
    const err = T.errorBox();
    let frames = []; // {canvas, delay}
    const grid = T.h('div', { class: 'row wrap' });
    const meta = T.h('div', { class: 'hint' });
    const prog = T.h('div', { class: 'progress' }, T.h('i'));
    prog.style.display = 'none';
    const drop = T.fileDrop('image/gif', false, (files) => {
      err.clear(); frames = []; grid.innerHTML = ''; meta.textContent = '解析中…';
      files[0].arrayBuffer().then((buf) => {
        if (typeof GifReader === 'undefined') throw new Error('GIF 解码库未加载，请刷新页面重试');
        const reader = new GifReader(new Uint8Array(buf));
        const W = reader.width, H = reader.height, count = reader.numFrames();
        if (!count) throw new Error('这个 GIF 里没有帧');
        // composite with disposal handling (2=clear rect, 3=restore previous)
        const pixels = new Uint8ClampedArray(W * H * 4);
        let saved = null;
        prog.style.display = '';
        for (let i = 0; i < count; i++) {
          const info = reader.frameInfo(i);
          if (info.disposal === 3) saved = new Uint8ClampedArray(pixels);
          reader.decodeAndBlitFrameRGBA(i, pixels);
          const cv = mkCanvas(W, H);
          cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels), W, H), 0, 0);
          frames.push({ canvas: cv, delay: (info.delay || 10) * 10 });
          if (info.disposal === 2) {
            for (let yy = info.y; yy < info.y + info.height; yy++) {
              const start = (yy * W + info.x) * 4;
              pixels.fill(0, start, start + info.width * 4);
            }
          } else if (info.disposal === 3 && saved) pixels.set(saved);
          prog.firstChild.style.width = Math.round((i + 1) / count * 100) + '%';
        }
        prog.style.display = 'none';
        const totalMs = frames.reduce((a, fr) => a + fr.delay, 0);
        meta.textContent = W + '×' + H + '，共 ' + count + ' 帧，总时长约 ' + (totalMs / 1000).toFixed(2) + ' 秒。点击任意帧单独下载 PNG。';
        grid.style.display = 'grid';
        grid.style.gridTemplateColumns = 'repeat(auto-fill,minmax(110px,1fr))';
        grid.style.gap = '8px';
        frames.forEach((fr, i) => {
          const thumb = mkCanvas(fr.canvas.width, fr.canvas.height);
          thumb.getContext('2d').drawImage(fr.canvas, 0, 0);
          thumb.className = 'tool-canvas'; thumb.style.width = '100%'; thumb.style.cursor = 'pointer';
          thumb.title = '第 ' + (i + 1) + ' 帧 · ' + fr.delay + 'ms，点击下载';
          thumb.addEventListener('click', () => downloadCanvas(fr.canvas, 'frame-' + String(i + 1).padStart(3, '0') + '.png'));
          grid.appendChild(T.h('div', {}, [thumb,
            T.h('div', { class: 'hint', text: '#' + (i + 1) + ' · ' + fr.delay + 'ms' })]));
        });
      }).catch((e) => { prog.style.display = 'none'; err.show('解析失败：' + e.message); meta.textContent = ''; });
    }, '点击选择 GIF 文件，或拖到这里');
    const zipBtn = T.btn('打包 ZIP 下载全部帧', 'btn-primary', async () => {
      if (!frames.length) { T.toast('先选择一个 GIF'); return; }
      const files = [];
      for (let i = 0; i < frames.length; i++) {
        files.push(['frame-' + String(i + 1).padStart(3, '0') + '.png', await canvasBlob(frames[i].canvas)]);
      }
      zipDownload(files, 'gif-frames.zip', err);
    });
    layout(root, [drop, zipBtn,
      T.h('div', { class: 'hint', text: '逐帧合成（含透明与处置方式处理），导出的是每一帧的完整画面。' }), err.el],
      [prog, meta, grid]);
  };

  /* ================= gifmake GIF 合成 ================= */
  window.BOX_TOOLS['gifmake'] = function (root, T) {
    const err = T.errorBox();
    let items = []; // {img,w,h,name}
    const list = T.h('div', { class: 'stack' });
    const widthF = rangeField('输出宽度', 120, 960, 480, 'px');
    const delayF = rangeField('帧间隔', 40, 2000, 200, 'ms');
    const loopSel = T.select([['0', '无限循环'], ['1', '播放 1 次'], ['3', '播放 3 次'], ['5', '播放 5 次']], '0');
    const result = T.h('img', { class: 'tool-canvas', alt: '合成的 GIF 预览' });
    result.style.maxWidth = '100%'; result.style.display = 'none';
    const meta = T.h('div', { class: 'hint', text: '至少选 2 张图片，按列表顺序合成。' });
    const prog = T.h('div', { class: 'progress' }, T.h('i'));
    prog.style.display = 'none';
    let resultBlob = null;
    function paintList() {
      list.innerHTML = '';
      items.forEach((it, i) => {
        const thumb = mkCanvas(64, 48);
        thumb.getContext('2d').drawImage(it.img, 0, 0, 64, 48);
        thumb.className = 'tool-canvas';
        list.appendChild(T.h('div', { class: 'row' }, [thumb,
          T.h('span', { class: 'hint', text: (i + 1) + '. ' + it.name + ' ' + it.w + '×' + it.h }),
          T.btn('↑', 'btn-ghost btn-sm', () => { if (i > 0) { [items[i - 1], items[i]] = [items[i], items[i - 1]]; paintList(); } }),
          T.btn('↓', 'btn-ghost btn-sm', () => { if (i < items.length - 1) { [items[i + 1], items[i]] = [items[i], items[i + 1]]; paintList(); } }),
          T.btn('删除', 'btn-ghost btn-sm', () => { items.splice(i, 1); paintList(); }),
        ]));
      });
      meta.textContent = items.length ? '已选 ' + items.length + ' 张，点「合成 GIF」生成。' : '至少选 2 张图片，按列表顺序合成。';
    }
    const drop = T.fileDrop('image/*', true, async (files) => {
      err.clear();
      for (const file of files) {
        try { items.push(await loadImageFile(file)); }
        catch (e) { err.show(file.name + '：' + e.message); }
      }
      paintList();
    }, '点击选择多张图片，或拖到这里（可分多次添加）');
    /* median-cut palette (same approach as the media box) */
    function medianCutPalette(samples, maxColors) {
      let boxes = [samples];
      while (boxes.length < maxColors) {
        let bi = -1, best = -1;
        boxes.forEach((box, i) => {
          if (box.length < 2) return;
          const mins = [255, 255, 255], maxs = [0, 0, 0];
          box.forEach((p) => { for (let k = 0; k < 3; k++) { if (p[k] < mins[k]) mins[k] = p[k]; if (p[k] > maxs[k]) maxs[k] = p[k]; } });
          const range = Math.max(maxs[0] - mins[0], maxs[1] - mins[1], maxs[2] - mins[2]);
          if (range > best) { best = range; bi = i; }
        });
        if (bi < 0 || best === 0) break;
        const box = boxes[bi];
        const mins = [255, 255, 255], maxs = [0, 0, 0];
        box.forEach((p) => { for (let k = 0; k < 3; k++) { if (p[k] < mins[k]) mins[k] = p[k]; if (p[k] > maxs[k]) maxs[k] = p[k]; } });
        let ch = 0;
        for (let k = 1; k < 3; k++) if (maxs[k] - mins[k] > maxs[ch] - mins[ch]) ch = k;
        box.sort((a, b) => a[ch] - b[ch]);
        const mid = box.length >> 1;
        boxes.splice(bi, 1, box.slice(0, mid), box.slice(mid));
      }
      return boxes.map((box) => {
        const avg = [0, 0, 0];
        box.forEach((p) => { avg[0] += p[0]; avg[1] += p[1]; avg[2] += p[2]; });
        const n = Math.max(1, box.length);
        return [Math.round(avg[0] / n), Math.round(avg[1] / n), Math.round(avg[2] / n)];
      });
    }
    const makeBtn = T.btn('合成 GIF', 'btn-primary', async () => {
      err.clear();
      if (items.length < 2) { err.show('至少需要 2 张图片'); return; }
      if (typeof GifWriter === 'undefined') { err.show('GIF 编码库未加载，请刷新页面重试'); return; }
      makeBtn.disabled = true; prog.style.display = '';
      try {
        const outW = parseInt(widthF.range.value, 10);
        const outH = Math.max(1, Math.round(outW * items[0].h / items[0].w));
        const delay = Math.max(2, Math.round(parseInt(delayF.range.value, 10) / 10)); // centiseconds
        const framesData = items.map((it) => {
          const cv = mkCanvas(outW, outH), x = cv.getContext('2d');
          x.fillStyle = '#fff'; x.fillRect(0, 0, outW, outH);
          // cover-fit each frame
          const scale = Math.max(outW / it.w, outH / it.h);
          const dw = it.w * scale, dh = it.h * scale;
          x.drawImage(it.img, (outW - dw) / 2, (outH - dh) / 2, dw, dh);
          return x.getImageData(0, 0, outW, outH).data;
        });
        const samples = [];
        framesData.forEach((d) => {
          for (let i = 0; i < d.length; i += 4 * 7) samples.push([d[i], d[i + 1], d[i + 2]]);
        });
        const palette = medianCutPalette(samples, 256);
        while (palette.length & (palette.length - 1)) palette.push([0, 0, 0]); // GifWriter needs power-of-2 palette
        const palFlat = [];
        palette.forEach((p) => palFlat.push((p[0] << 16) | (p[1] << 8) | p[2]));
        const cache = new Map();
        const nearest = (r, g, b) => {
          const key = (r << 16) | (g << 8) | b;
          let idx = cache.get(key);
          if (idx !== undefined) return idx;
          let best = 1e18; idx = 0;
          for (let i = 0; i < palette.length; i++) {
            const dr = r - palette[i][0], dg = g - palette[i][1], db = b - palette[i][2];
            const dist = dr * dr + dg * dg + db * db;
            if (dist < best) { best = dist; idx = i; }
          }
          cache.set(key, idx); return idx;
        };
        const buf = new Uint8Array(outW * outH * items.length + 1024 * 64);
        const gw = new GifWriter(buf, outW, outH, { loop: parseInt(loopSel.value, 10), palette: palFlat });
        for (let fi = 0; fi < framesData.length; fi++) {
          const d = framesData[fi], indexed = new Uint8Array(outW * outH);
          for (let i = 0, p = 0; i < d.length; i += 4, p++) indexed[p] = nearest(d[i], d[i + 1], d[i + 2]);
          gw.addFrame(0, 0, outW, outH, indexed, { delay });
          prog.firstChild.style.width = Math.round((fi + 1) / framesData.length * 100) + '%';
          await new Promise((r) => setTimeout(r, 0)); // let progress paint
        }
        const bytes = buf.subarray(0, gw.end());
        resultBlob = new Blob([bytes], { type: 'image/gif' });
        result.src = URL.createObjectURL(resultBlob);
        result.style.display = '';
        meta.textContent = '合成完成：' + outW + '×' + outH + '，' + items.length + ' 帧，' + T.fmtBytes(resultBlob.size) + '。';
      } catch (e) { err.show('合成失败：' + e.message); }
      prog.style.display = 'none'; makeBtn.disabled = false;
    });
    layout(root, [drop, list, widthF, delayF, T.field('循环', loopSel),
      T.h('div', { class: 'row wrap' }, [makeBtn,
        T.btn('下载 GIF', 'btn-ghost btn-sm', () => resultBlob ? T.download('animated.gif', resultBlob) : T.toast('先合成 GIF')),
        T.btn('清空图片', 'btn-ghost btn-sm', () => { items = []; paintList(); }),
      ]), err.el],
      [prog, result, meta]);
    paintList();
  };

  /* ================= meme 表情包制作 ================= */
  window.BOX_TOOLS['meme'] = function (root, T) {
    const err = T.errorBox();
    let src = null; // null = blank template
    const topText = T.input('text', '上方文字', '当你发现');
    const bottomText = T.input('text', '下方文字', '周五下午还要开会');
    const sizeF = rangeField('字号（相对图片宽度 %）', 3, 20, 9);
    const fgF = colorField('文字颜色', '#ffffff'), strokeF = colorField('描边颜色', '#000000');
    const strokeW = rangeField('描边粗细', 0, 20, 8);
    const blank = T.seg([['white', '白底'], ['black', '黑底'], ['acid', '荧光绿底'], ['photo', '示例图']], 'photo', () => render());
    const canvas = previewCanvas();
    const drop = T.fileDrop('image/*', false, (files) => {
      loadImageFile(files[0]).then((s) => { src = s; blank.set('photo'); render(); })
        .catch((e) => err.show(e.message));
    }, '点击选择底图，或拖到这里');
    function wrapLines(x, text, maxW) {
      const lines = [];
      let line = '';
      for (const ch of text) {
        if (x.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; }
        else line += ch;
      }
      if (line) lines.push(line);
      return lines.length ? lines : [''];
    }
    function drawCaption(x, text, W, H, atTop) {
      if (!text.trim()) return;
      const fs = Math.round(W * parseInt(sizeF.range.value, 10) / 100);
      x.font = '900 ' + fs + 'px "PingFang SC","Microsoft YaHei",sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineJoin = 'round';
      const lines = wrapLines(x, text.trim(), W * 0.92);
      const lh = fs * 1.15;
      lines.forEach((line, i) => {
        const y = atTop ? lh / 2 + i * lh + H * 0.02
                        : H - lh / 2 - (lines.length - 1 - i) * lh - H * 0.02;
        const sw = parseInt(strokeW.range.value, 10);
        if (sw > 0) { x.strokeStyle = strokeF.color.value; x.lineWidth = sw * fs / 48; x.strokeText(line, W / 2, y); }
        x.fillStyle = fgF.color.value; x.fillText(line, W / 2, y);
      });
    }
    function render() {
      err.clear();
      const kind = blank.get();
      let W = 800, H = 800;
      if (kind === 'photo') { const s = src || demoSource(); W = s.w; H = s.h; }
      canvas.width = W; canvas.height = H;
      const x = canvas.getContext('2d');
      if (kind === 'photo') x.drawImage((src || demoSource()).img, 0, 0);
      else { x.fillStyle = kind === 'black' ? '#111' : kind === 'acid' ? '#d4ff33' : '#ffffff'; x.fillRect(0, 0, W, H); }
      drawCaption(x, topText.value, W, H, true);
      drawCaption(x, bottomText.value, W, H, false);
    }
    T.onInput([topText, bottomText, sizeF.range, fgF.color, strokeF.color, strokeW.range], render);
    layout(root, [drop, T.field('底图', blank), T.field('上方文字', topText), T.field('下方文字', bottomText),
      sizeF, T.h('div', { class: 'row wrap' }, [fgF, strokeF]), strokeW,
      T.btn('下载 PNG', 'btn-primary', () => downloadCanvas(canvas, 'meme.png')), err.el],
      [canvas]);
    render();
  };

  /* ================= svg2png SVG 转 PNG ================= */
  window.BOX_TOOLS['svg2png'] = function (root, T) {
    const err = T.errorBox();
    const mode = T.seg([['svg2png', 'SVG → PNG'], ['png2svg', '图片 → SVG（嵌入）']], 'svg2png', () => paintMode());
    const svgText = T.textarea('粘贴 SVG 源码…', 10);
    svgText.value = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">\n  <rect width="400" height="300" rx="24" fill="#111"/>\n  <circle cx="200" cy="130" r="64" fill="#d4ff33"/>\n  <text x="200" y="248" font-size="34" fill="#fff" text-anchor="middle" font-family="sans-serif">BOX</text>\n</svg>';
    const scaleF = rangeField('倍率', 1, 8, 2, '×');
    const bgMode = T.seg([['transparent', '透明'], ['color', '纯色背景']], 'transparent', () => render());
    const bgF = colorField('背景色', '#ffffff');
    const canvas = previewCanvas();
    const meta = T.h('div', { class: 'hint' });
    const svgPane = T.h('div', { class: 'stack' }, [T.field('SVG 源码', svgText)]);
    const imgPane = T.h('div', { class: 'stack' });
    imgPane.style.display = 'none';
    let embedImg = null;
    const svgDrop = T.fileDrop('.svg,image/svg+xml', false, (files) => {
      files[0].text().then((t) => { svgText.value = t; render(); }).catch(() => err.show('文件读取失败'));
    }, '或上传 .svg 文件');
    svgPane.appendChild(svgDrop);
    const imgDrop = T.fileDrop('image/*', false, (files) => {
      loadImageFile(files[0]).then((s) => { embedImg = { s, file: files[0] }; renderEmbed(); })
        .catch((e) => err.show(e.message));
    }, '选择要嵌入 SVG 的图片（PNG/JPG）');
    imgPane.appendChild(imgDrop);
    function paintMode() {
      const m = mode.get();
      svgPane.style.display = m === 'svg2png' ? '' : 'none';
      imgPane.style.display = m === 'png2svg' ? '' : 'none';
      if (m === 'svg2png') render(); else renderEmbed();
    }
    function svgSize(svg) {
      const w = /<svg[^>]*\swidth="([\d.]+)/i.exec(svg);
      const h = /<svg[^>]*\sheight="([\d.]+)/i.exec(svg);
      const vb = /viewBox="([\d.\s-]+)"/i.exec(svg);
      if (w && h) return [parseFloat(w[1]), parseFloat(h[1])];
      if (vb) { const p = vb[1].trim().split(/\s+/).map(Number); if (p.length === 4) return [p[2], p[3]]; }
      return [800, 600];
    }
    function render() {
      if (mode.get() !== 'svg2png') return;
      err.clear();
      const svg = svgText.value.trim();
      if (!svg) { err.show('先粘贴 SVG 源码'); return; }
      if (!/<svg[\s>]/i.test(svg)) { err.show('内容里没有 <svg> 标签，检查一下源码'); return; }
      const [bw, bh] = svgSize(svg);
      const scale = parseInt(scaleF.range.value, 10);
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        canvas.width = Math.round(bw * scale); canvas.height = Math.round(bh * scale);
        const x = canvas.getContext('2d');
        if (bgMode.get() === 'color') { x.fillStyle = bgF.color.value; x.fillRect(0, 0, canvas.width, canvas.height); }
        x.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        meta.textContent = '原始 ' + bw + '×' + bh + '，导出 ' + canvas.width + '×' + canvas.height + ' PNG。';
      };
      img.onerror = () => { URL.revokeObjectURL(url); err.show('SVG 解析失败：检查标签是否闭合、是否含外部引用图片'); };
      img.src = url;
    }
    function renderEmbed() {
      err.clear();
      if (!embedImg) { meta.textContent = '选择图片后生成内嵌 base64 的 SVG 文件。'; return; }
      const reader = new FileReader();
      reader.onload = () => {
        const { s } = embedImg;
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + s.w + '" height="' + s.h +
          '" viewBox="0 0 ' + s.w + ' ' + s.h + '"><image width="' + s.w + '" height="' + s.h +
          '" href="' + reader.result + '"/></svg>';
        canvas.width = s.w; canvas.height = s.h;
        canvas.getContext('2d').drawImage(s.img, 0, 0);
        meta.textContent = '将生成 ' + s.w + '×' + s.h + ' 的 SVG（图片以 base64 内嵌，文件约 ' +
          T.fmtBytes(svg.length) + '）。注意：这只是把位图装进 SVG，并不会矢量化。';
        canvas._svgOut = svg;
      };
      reader.readAsDataURL(embedImg.file);
    }
    T.onInput([svgText, scaleF.range, bgF.color], render);
    layout(root, [T.field('方向', mode), svgPane, imgPane, scaleF,
      T.field('背景', bgMode), bgF,
      T.btn('下载', 'btn-primary', () => {
        if (mode.get() === 'svg2png') downloadCanvas(canvas, 'image.png');
        else if (canvas._svgOut) T.download('image.svg', canvas._svgOut, 'image/svg+xml;charset=utf-8');
        else T.toast('先选择图片');
      }), err.el],
      [canvas, meta]);
    render();
  };

  /* ================= barcode 条形码生成 ================= */
  window.BOX_TOOLS['barcode'] = function (root, T) {
    const err = T.errorBox();
    const format = T.select([
      ['CODE128', 'CODE128（通用）'], ['EAN13', 'EAN-13（商品）'], ['EAN8', 'EAN-8'],
      ['UPC', 'UPC-A'], ['CODE39', 'CODE39'], ['ITF14', 'ITF-14（箱码）'],
      ['codabar', 'Codabar'], ['MSI', 'MSI'],
    ], 'EAN13');
    const content = T.input('text', '条码内容', '690123456789');
    const hint = T.h('div', { class: 'hint' });
    const widthF = rangeField('条宽', 1, 6, 2);
    const heightF = rangeField('条高', 40, 300, 110, 'px');
    const showText = T.checkbox('显示下方数字', true);
    const fgF = colorField('条码颜色', '#000000'), bgF = colorField('背景色', '#ffffff');
    const canvas = previewCanvas();
    const hints = {
      EAN13: '输入 12 位数字自动补校验位，或输入完整 13 位。',
      EAN8: '输入 7 位数字自动补校验位，或完整 8 位。',
      UPC: '输入 11 位数字自动补校验位，或完整 12 位。',
      ITF14: '输入 13 位数字自动补校验位，或完整 14 位。',
      CODE128: '支持字母、数字与常用符号。',
      CODE39: '支持大写字母、数字与 - . $ / + % 空格。',
      codabar: '以 A/B/C/D 开头结尾，中间为数字与 - $ : / . +。',
      MSI: '纯数字。',
    };
    function render() {
      err.clear();
      hint.textContent = hints[format.value] || '';
      const text = content.value.trim();
      if (!text) { err.show('先输入条码内容'); return; }
      if (typeof JsBarcode !== 'function') { err.show('条码库未加载，请刷新页面重试'); return; }
      try {
        JsBarcode(canvas, text, {
          format: format.value,
          width: parseInt(widthF.range.value, 10),
          height: parseInt(heightF.range.value, 10),
          displayValue: showText.box.checked,
          lineColor: fgF.color.value, background: bgF.color.value,
          fontSize: 20, margin: 16,
        });
        canvas.className = 'tool-canvas';
      } catch (e) {
        err.show('生成失败：内容不符合 ' + format.value + ' 规范。' + (hints[format.value] || ''));
      }
    }
    T.onInput([format, content, widthF.range, heightF.range, showText, fgF.color, bgF.color], render);
    layout(root, [T.field('码制', format), T.field('内容', content), hint, widthF, heightF,
      showText, T.h('div', { class: 'row wrap' }, [fgF, bgF]),
      T.h('div', { class: 'row wrap' }, [
        T.btn('下载 PNG', 'btn-primary', () => downloadCanvas(canvas, 'barcode.png')),
        T.btn('下载 SVG', 'btn-ghost btn-sm', () => {
          const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          try {
            JsBarcode(svg, content.value.trim(), {
              format: format.value, width: parseInt(widthF.range.value, 10),
              height: parseInt(heightF.range.value, 10), displayValue: showText.box.checked,
              lineColor: fgF.color.value, background: bgF.color.value, fontSize: 20, margin: 16,
            });
            T.download('barcode.svg', new XMLSerializer().serializeToString(svg), 'image/svg+xml;charset=utf-8');
          } catch (e) { err.show('生成失败：内容不符合该码制规范'); }
        }),
      ]), err.el],
      [canvas]);
    render();
  };

  /* ================= chromakey 纯色背景抠图 ================= */
  window.BOX_TOOLS['chromakey'] = function (root, T) {
    const err = T.errorBox();
    let src = demoSource(), keyColor = [126, 200, 227];
    const tolF = rangeField('容差（越大抠得越多）', 0, 200, 60);
    const featherF = rangeField('边缘过渡', 0, 120, 30);
    const despill = T.checkbox('去除边缘色溢（压制背景色反光）', true);
    const bgMode = T.seg([['transparent', '透明底'], ['color', '换纯色底']], 'transparent', () => render());
    const bgF = colorField('新背景色', '#ffffff');
    const swatch = T.h('span', { class: 'chip', text: '背景色：点击预览图吸取' });
    const canvas = previewCanvas();
    canvas.style.background = 'repeating-conic-gradient(#ddd 0% 25%, #fff 0% 50%) 0 0/20px 20px';
    canvas.style.cursor = 'crosshair';
    const meta = T.h('div', { class: 'hint', text: '先点击预览图吸取要抠掉的背景色，再调容差。纯色背景（绿幕/白底证件照）效果最好。' });
    const drop = T.fileDrop('image/*', false, (files) => {
      loadImageFile(files[0]).then((s) => {
        src = s;
        // default key = top-left corner color
        const cv = mkCanvas(s.w, s.h), x = cv.getContext('2d');
        x.drawImage(s.img, 0, 0);
        const p = x.getImageData(2, 2, 1, 1).data;
        keyColor = [p[0], p[1], p[2]];
        render();
      }).catch((e) => err.show(e.message));
    }, '点击选择图片，或拖到这里（不传则用示例图）');
    function paintSwatch() {
      swatch.textContent = '背景色 rgb(' + keyColor.join(',') + ')';
      swatch.style.background = 'rgb(' + keyColor.join(',') + ')';
    }
    function process(target) {
      const W = src.w, H = src.h;
      target.width = W; target.height = H;
      const x = target.getContext('2d');
      x.drawImage(src.img, 0, 0);
      const img = x.getImageData(0, 0, W, H), d = img.data;
      const tol = parseInt(tolF.range.value, 10), feather = Math.max(1, parseInt(featherF.range.value, 10));
      const [kr, kg, kb] = keyColor;
      const keyMax = Math.max(kr, kg, kb), keyChan = [kr, kg, kb].indexOf(keyMax);
      for (let i = 0; i < d.length; i += 4) {
        const dr = d[i] - kr, dg = d[i + 1] - kg, db = d[i + 2] - kb;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);
        let alpha = (dist - tol) / feather;
        alpha = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;
        d[i + 3] = Math.round(d[i + 3] * alpha);
        if (despill.box.checked && alpha > 0 && alpha < 1) {
          // pull the dominant key channel down toward the other two
          const others = [d[i], d[i + 1], d[i + 2]].filter((_, k) => k !== keyChan);
          const cap = Math.max(others[0], others[1]);
          if (d[i + keyChan] > cap) d[i + keyChan] = cap;
        }
      }
      if (bgMode.get() === 'color') {
        const tmp = mkCanvas(W, H);
        tmp.getContext('2d').putImageData(img, 0, 0);
        x.fillStyle = bgF.color.value; x.fillRect(0, 0, W, H);
        x.drawImage(tmp, 0, 0);
      } else x.putImageData(img, 0, 0);
    }
    function render() { err.clear(); paintSwatch(); process(canvas); }
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      const px = Math.floor((e.clientX - r.left) * src.w / r.width);
      const py = Math.floor((e.clientY - r.top) * src.h / r.height);
      const cv = mkCanvas(src.w, src.h), x = cv.getContext('2d');
      x.drawImage(src.img, 0, 0);
      const p = x.getImageData(Math.max(0, px), Math.max(0, py), 1, 1).data;
      keyColor = [p[0], p[1], p[2]];
      render();
      T.toast('已吸取背景色 rgb(' + keyColor.join(',') + ')');
    });
    T.onInput([tolF.range, featherF.range, despill, bgF.color], render);
    layout(root, [drop, swatch, tolF, featherF, despill,
      T.field('输出底色', bgMode), bgF,
      T.btn('下载 PNG', 'btn-primary', () => {
        const out = mkCanvas(src.w, src.h); process(out); downloadCanvas(out, 'cutout.png');
      }), err.el],
      [canvas, meta]);
    render();
  };
})();
