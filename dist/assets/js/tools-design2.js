/* Design Box tools (batch 4, group 1). Own implementation, all local Canvas processing. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  /* ---------- shared helpers ---------- */
  const num = (v, d) => { const n = parseFloat(v); return isFinite(n) ? n : (d || 0); };
  const trimNum = (n, digits) => {
    if (!isFinite(n)) return '0';
    const s = n.toFixed(digits == null ? 4 : digits);
    return s.replace(/\.?0+$/, '') || '0';
  };
  const gcd = (a, b) => { a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b)); while (b) { const t = a % b; a = b; b = t; } return a || 1; };

  function codeBox(T, label, rows) {
    const ta = T.textarea('', rows || 4);
    ta.readOnly = true;
    const wrap = T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'row' }, [
        T.h('span', { class: 'pane-label', text: label || 'CSS 代码' }),
        T.copyBtn(() => ta.value, '复制代码'),
      ]),
      ta,
    ]);
    return { el: wrap, ta, set(v) { ta.value = v; } };
  }

  /* slider + number input kept in sync; onChange(value) */
  function sliderField(T, label, min, max, step, value, unit, onChange) {
    const range = T.h('input', { type: 'range', class: 'input', min, max, step });
    range.value = value;
    const box = T.input('number', '', value);
    box.style.width = '84px';
    const fire = () => onChange(num(box.value, value));
    range.addEventListener('input', () => { box.value = range.value; fire(); });
    box.addEventListener('input', () => { range.value = box.value; fire(); });
    const el = T.field(label + (unit ? '（' + unit + '）' : ''),
      T.h('div', { class: 'row' }, [range, box]));
    return { el, get: () => num(box.value, value),
      set(v) { box.value = v; range.value = v; } };
  }

  function colorField(T, label, value, onChange) {
    const picker = T.h('input', { type: 'color', class: 'input', value });
    picker.style.width = '56px'; picker.style.padding = '2px';
    const box = T.input('text', '#000000', value);
    box.style.width = '104px';
    picker.addEventListener('input', () => { box.value = picker.value; onChange(picker.value); });
    box.addEventListener('input', () => {
      if (/^#[0-9a-fA-F]{6}$/.test(box.value.trim())) { picker.value = box.value.trim(); onChange(box.value.trim()); }
    });
    return { el: T.field(label, T.h('div', { class: 'row' }, [picker, box])),
      get: () => box.value.trim() || value,
      set(v) { box.value = v; if (/^#[0-9a-fA-F]{6}$/.test(v)) picker.value = v; } };
  }

  const hexToRgb = (hex) => {
    const m = /^#?([0-9a-fA-F]{6})$/.exec(String(hex).trim());
    if (!m) return { r: 0, g: 0, b: 0 };
    const n = parseInt(m[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  };
  const rgbaStr = (hex, alpha) => {
    const c = hexToRgb(hex);
    return alpha >= 1 ? hex : 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + trimNum(alpha, 2) + ')';
  };

  function loadImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type || '')) { reject(new Error('请选择图片文件')); return; }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve({ img, url, name: file.name, size: file.size, type: file.type });
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读取失败，格式可能不受浏览器支持')); };
      img.src = url;
    });
  }
  const canvasBlob = (canvas, type, quality) => new Promise((resolve) => {
    if (canvas.toBlob) canvas.toBlob((b) => resolve(b), type, quality);
    else resolve(null);
  });
  function drawToCanvas(img, w, h, bg) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    const ctx = c.getContext('2d');
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  const baseName = (name) => String(name || 'image').replace(/\.[^.]+$/, '') || 'image';

  /* ================= pxrem ================= */
  window.BOX_TOOLS.pxrem = function (root, T) {
    const base = T.input('number', '16', 16);
    const px = T.input('number', '16', 24);
    const rem = T.input('number', '1', 1.5);
    const vwWidth = T.input('number', '1440', 1440);
    const out = T.resultBox();
    const tableWrap = T.h('div');
    const batchIn = T.textarea('粘贴 CSS，批量把 px 转成 rem，如：\nfont-size: 16px; padding: 8px 24px;', 6);
    batchIn.value = '.card { font-size: 16px; padding: 12px 24px; border-radius: 8px; margin: 0 auto 32px; }';
    const batchOut = T.textarea('转换结果…', 6);
    batchOut.readOnly = true;
    let dir = 'px2rem';
    const dirSeg = T.seg([['px2rem', 'px → rem'], ['rem2px', 'rem → px']], dir, (v) => { dir = v; run(); });

    function run() {
      const b = num(base.value, 16) || 16;
      const p = num(px.value), r = num(rem.value), vw = num(vwWidth.value, 1440) || 1440;
      out.setHTML(
        '<strong>' + trimNum(p, 2) + 'px</strong> = ' + trimNum(p / b) + 'rem = ' + trimNum(p / b) + 'em（父级 ' + b + 'px）= ' +
        trimNum(p / vw * 100) + 'vw（视口 ' + vw + 'px）<br>' +
        '<strong>' + trimNum(r) + 'rem</strong> = ' + trimNum(r * b, 2) + 'px');
      const sizes = [10, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64];
      tableWrap.innerHTML = '';
      tableWrap.appendChild(T.kvTable(sizes.map((s) => [s + 'px', trimNum(s / b) + 'rem'])));
      const src = batchIn.value;
      batchOut.value = dir === 'px2rem'
        ? src.replace(/(-?\d*\.?\d+)px\b/g, (m, n) => num(n) === 0 ? '0' : trimNum(num(n) / b) + 'rem')
        : src.replace(/(-?\d*\.?\d+)rem\b/g, (m, n) => trimNum(num(n) * b, 2) + 'px');
    }
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '单值换算' }),
        T.field('基准字号 root font-size（px）', base, '浏览器默认 16px；移动端方案常用 37.5 / 75'),
        T.field('px 值', px),
        T.field('rem 值', rem),
        T.field('视口宽度（算 vw 用，px）', vwWidth),
        out.el,
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '常用字号对照表' }),
        tableWrap,
      ]),
    ]));
    root.appendChild(T.h('div', { class: 'pane stack' }, [
      T.h('div', { class: 'row' }, [T.h('span', { class: 'pane-label', text: '批量转换 CSS' }), dirSeg,
        T.copyBtn(() => batchOut.value, '复制结果')]),
      T.h('div', { class: 'tool-grid' }, [batchIn, batchOut]),
      T.h('div', { class: 'hint', text: '0px 转为 0；em 与 rem 数值相同，但 em 相对父元素字号，rem 相对根元素。' }),
    ]));
    T.onInput([base, px, rem, vwWidth, batchIn], run);
    run();
  };

  /* ================= aspect ================= */
  window.BOX_TOOLS.aspect = function (root, T) {
    const w = T.input('number', '1920', 1920);
    const hgt = T.input('number', '1080', 1080);
    const targetW = T.input('number', '1280', 1280);
    const targetH = T.input('number', '720', 720);
    const out = T.resultBox();
    const presets = [
      ['16:9', '视频 / 宽屏'], ['4:3', '老式屏幕 / 平板'], ['21:9', '带鱼屏'], ['3:2', '相机照片'],
      ['1:1', '方形'], ['9:16', '竖屏视频'], ['3:4', '竖版照片'], ['2.39:1', '电影宽银幕'],
      ['1.618:1', '黄金比例'], ['4:5', '社交竖图'],
    ];
    const presetRow = T.h('div', { class: 'row wrap' }, presets.map(([r, label]) =>
      T.btn(r + ' ' + label, 'btn-ghost btn-sm', () => {
        const [a, b] = r.split(':').map(Number);
        w.value = Math.round(a * 100); hgt.value = Math.round(b * 100); run();
      })));
    const resolutions = [
      ['3840 × 2160', '4K UHD'], ['2560 × 1440', '2K QHD'], ['1920 × 1080', '1080p'], ['1366 × 768', '笔记本常见'],
      ['1280 × 720', '720p'], ['1080 × 1920', '竖屏 1080'], ['1170 × 2532', 'iPhone 竖屏'], ['2048 × 2732', 'iPad Pro 竖屏'],
    ];
    function run() {
      const W = num(w.value), H = num(hgt.value);
      if (W <= 0 || H <= 0) { out.set('请输入大于 0 的宽高'); return; }
      const g = gcd(W, H);
      const ratio = (W / g) + ' : ' + (H / g);
      const dec = W / H;
      const tw = num(targetW.value), th = num(targetH.value);
      const lines = [
        '化简比例 <strong>' + ratio + '</strong>（' + trimNum(dec, 4) + ' : 1）',
        'CSS：<code>aspect-ratio: ' + (W / g) + ' / ' + (H / g) + ';</code>',
        '对角线像素 ' + trimNum(Math.hypot(W, H), 1) + '，总像素 ' + (W * H / 1e6).toFixed(2) + ' MP',
      ];
      if (tw > 0) lines.push('宽为 ' + tw + ' 时，高 = <strong>' + trimNum(tw / dec, 2) + '</strong>');
      if (th > 0) lines.push('高为 ' + th + ' 时，宽 = <strong>' + trimNum(th * dec, 2) + '</strong>');
      out.setHTML(lines.join('<br>'));
    }
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '宽高比计算' }),
        T.h('div', { class: 'row' }, [T.field('宽', w), T.field('高', hgt),
          T.btn('交换', 'btn-ghost btn-sm', () => { const t = w.value; w.value = hgt.value; hgt.value = t; run(); })]),
        T.h('div', { class: 'row' }, [T.field('按宽推算', targetW), T.field('按高推算', targetH)]),
        out.el,
        T.h('div', { class: 'pane-label', text: '常见比例预设' }),
        presetRow,
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '常见分辨率速查' }),
        T.kvTable(resolutions.map(([r, label]) => {
          const [a, b] = r.split(' × ').map(Number);
          const g = gcd(a, b);
          return [r, label + ' · ' + (a / g) + ':' + (b / g)];
        })),
      ]),
    ]));
    T.onInput([w, hgt, targetW, targetH], run);
    run();
  };

  /* ================= image2base64 ================= */
  window.BOX_TOOLS.image2base64 = function (root, T) {
    const err = T.errorBox();
    const info = T.h('div');
    const preview = T.h('img', { alt: '预览' });
    preview.style.maxWidth = '100%'; preview.style.maxHeight = '220px'; preview.style.display = 'none';
    const outs = {
      datauri: codeBox(T, 'Data URI', 5),
      img: codeBox(T, 'img 标签', 3),
      css: codeBox(T, 'CSS 背景', 3),
      raw: codeBox(T, '纯 Base64', 5),
    };
    let mode = 'datauri';
    const pane = T.h('div', { class: 'stack' }, [outs.datauri.el]);
    const modeSeg = T.seg([['datauri', 'Data URI'], ['img', 'img 标签'], ['css', 'CSS 背景'], ['raw', '纯 Base64']],
      mode, (v) => { mode = v; pane.innerHTML = ''; pane.appendChild(outs[v].el); });

    function handle(files) {
      const file = files[0];
      err.clear();
      if (!file || !/^image\//.test(file.type || '')) { err.show('请选择图片文件'); return; }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUri = String(reader.result);
        const raw = dataUri.split(',')[1] || '';
        const img = new Image();
        img.onload = () => {
          preview.src = dataUri; preview.style.display = 'block';
          const warn = file.size > 100 * 1024
            ? '注意：文件较大，Base64 会比原图再大约 33%，不适合内嵌到页面，建议走外链或压缩后再转。'
            : '体积较小，适合内嵌小图标，避免一次请求。';
          info.innerHTML = '';
          info.appendChild(T.statGrid([
            [img.naturalWidth + ' × ' + img.naturalHeight, '尺寸 px'],
            [T.fmtBytes(file.size), '原文件'],
            [T.fmtBytes(dataUri.length), 'Data URI 长度'],
            ['+' + Math.round((dataUri.length / file.size - 1) * 100) + '%', '体积膨胀'],
          ]));
          info.appendChild(T.h('div', { class: 'hint', text: warn }));
        };
        img.src = dataUri;
        outs.datauri.set(dataUri);
        outs.img.set('<img src="' + dataUri + '" alt="">');
        outs.css.set('.bg {\n  background-image: url("' + dataUri + '");\n  background-size: cover;\n  background-position: center;\n}');
        outs.raw.set(raw);
      };
      reader.onerror = () => err.show('文件读取失败');
      reader.readAsDataURL(file);
    }
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.fileDrop('image/*', false, handle, '点击选择图片，或把图片拖到这里'),
      err.el, preview, info,
      T.h('div', { class: 'row' }, [modeSeg]),
      pane,
    ]));
  };

  /* ================= imgresize ================= */
  window.BOX_TOOLS.imgresize = function (root, T) {
    const err = T.errorBox();
    const list = T.h('div', { class: 'stack' });
    let items = [];
    let mode = 'max';
    const modeSeg = T.seg([['max', '最大边'], ['percent', '百分比'], ['wh', '指定宽高']], mode,
      (v) => { mode = v; syncMode(); });
    const maxEdge = T.input('number', '1600', 1600);
    const percent = T.input('number', '50', 50);
    const targetW = T.input('number', '宽', 800);
    const targetH = T.input('number', '高（留空按比例）', '');
    const keepRatio = T.checkbox('保持宽高比', true);
    const format = T.select([['image/jpeg', 'JPEG'], ['image/png', 'PNG'], ['image/webp', 'WebP']], 'image/jpeg');
    const quality = sliderField(T, '质量（JPEG/WebP）', 10, 100, 1, 82, '%', () => {});
    const modeFields = {
      max: T.field('最大边长（px）', maxEdge, '长边超过此值才缩小，不放大'),
      percent: T.field('缩放百分比（%）', percent),
      wh: T.h('div', { class: 'stack' }, [
        T.h('div', { class: 'row' }, [T.field('目标宽（px）', targetW), T.field('目标高（px）', targetH)]),
        keepRatio,
      ]),
    };
    const modePane = T.h('div');
    function syncMode() { modePane.innerHTML = ''; modePane.appendChild(modeFields[mode]); }
    syncMode();

    function targetSize(img) {
      const W = img.naturalWidth, H = img.naturalHeight;
      if (mode === 'max') {
        const m = Math.max(1, num(maxEdge.value, 1600));
        const s = Math.min(1, m / Math.max(W, H));
        return [Math.round(W * s), Math.round(H * s)];
      }
      if (mode === 'percent') {
        const s = Math.max(1, num(percent.value, 50)) / 100;
        return [Math.round(W * s), Math.round(H * s)];
      }
      const tw = num(targetW.value), th = num(targetH.value);
      if (keepRatio.box.checked) {
        if (tw > 0 && th > 0) { const s = Math.min(tw / W, th / H); return [Math.round(W * s), Math.round(H * s)]; }
        if (tw > 0) return [tw, Math.round(H * tw / W)];
        if (th > 0) return [Math.round(W * th / H), th];
        return [W, H];
      }
      return [tw > 0 ? tw : W, th > 0 ? th : H];
    }

    async function processAll() {
      if (!items.length) { err.show('先选择图片'); return; }
      err.clear();
      const type = format.value;
      const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
      for (const it of items) {
        const [tw, th] = targetSize(it.img);
        const canvas = drawToCanvas(it.img, tw, th, type === 'image/jpeg' ? '#ffffff' : null);
        const blob = await canvasBlob(canvas, type, quality.get() / 100);
        if (!blob) { it.note.textContent = '浏览器不支持导出该格式'; continue; }
        it.blob = blob; it.outName = baseName(it.name) + '-' + tw + 'x' + th + '.' + ext;
        const pct = Math.round((blob.size / it.size - 1) * 100);
        it.note.textContent = it.img.naturalWidth + '×' + it.img.naturalHeight + ' ' + T.fmtBytes(it.size) +
          ' → ' + tw + '×' + th + ' ' + T.fmtBytes(blob.size) + '（' + (pct <= 0 ? '' : '+') + pct + '%）';
        it.dl.disabled = false;
      }
      T.toast('处理完成');
    }

    function addFiles(files) {
      err.clear();
      Promise.all(files.map((f) => loadImageFile(f).catch((e) => { err.show(e.message); return null; })))
        .then((loaded) => {
          loaded.filter(Boolean).forEach((it) => {
            const thumb = T.h('img', { alt: it.name, src: it.url });
            thumb.style.width = '72px'; thumb.style.height = '72px'; thumb.style.objectFit = 'cover';
            it.note = T.h('div', { class: 'hint', text: it.img.naturalWidth + '×' + it.img.naturalHeight + ' · ' + T.fmtBytes(it.size) });
            it.dl = T.btn('下载', 'btn-primary btn-sm', () => { if (it.blob) T.download(it.outName, it.blob); });
            it.dl.disabled = true;
            const row = T.h('div', { class: 'row' }, [
              thumb,
              T.h('div', { class: 'stack' }, [T.h('div', { text: it.name }), it.note]),
              it.dl,
              T.btn('移除', 'btn-ghost btn-sm', () => {
                items = items.filter((x) => x !== it); row.remove(); URL.revokeObjectURL(it.url);
              }),
            ]);
            items.push(it);
            list.appendChild(row);
          });
        });
    }

    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '缩放设置' }),
        modeSeg, modePane,
        T.field('输出格式', format),
        quality.el,
        T.h('div', { class: 'row' }, [
          T.btn('开始处理', 'btn-primary', processAll),
          T.btn('全部下载', 'btn-ghost', () => {
            const ready = items.filter((i) => i.blob);
            if (!ready.length) { err.show('还没有处理好的图片，先点「开始处理」'); return; }
            ready.forEach((it, i) => setTimeout(() => T.download(it.outName, it.blob), i * 350));
          }),
        ]),
        T.h('div', { class: 'hint', text: 'JPEG 无透明通道，透明区域会填白；PNG 忽略质量设置。' }),
        err.el,
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.fileDrop('image/*', true, addFiles, '点击选择图片（可多选），或拖到这里'),
        list,
      ]),
    ]));
  };

  /* ================= favicon ================= */
  function buildIco(pngEntries) {
    // pngEntries: [{size, bytes:Uint8Array}] — PNG-compressed ICO (Vista+)
    const count = pngEntries.length;
    const headerSize = 6 + count * 16;
    let offset = headerSize;
    const total = headerSize + pngEntries.reduce((s, e) => s + e.bytes.length, 0);
    const buf = new ArrayBuffer(total);
    const view = new DataView(buf);
    const bytes = new Uint8Array(buf);
    view.setUint16(0, 0, true);      // reserved
    view.setUint16(2, 1, true);      // type: icon
    view.setUint16(4, count, true);
    pngEntries.forEach((e, i) => {
      const p = 6 + i * 16;
      bytes[p] = e.size >= 256 ? 0 : e.size;     // width (0 = 256)
      bytes[p + 1] = e.size >= 256 ? 0 : e.size; // height
      bytes[p + 2] = 0;                          // palette colors
      bytes[p + 3] = 0;                          // reserved
      view.setUint16(p + 4, 1, true);            // color planes
      view.setUint16(p + 6, 32, true);           // bits per pixel
      view.setUint32(p + 8, e.bytes.length, true);
      view.setUint32(p + 12, offset, true);
      bytes.set(e.bytes, offset);
      offset += e.bytes.length;
    });
    return new Blob([buf], { type: 'image/x-icon' });
  }

  window.BOX_TOOLS.favicon = function (root, T) {
    const err = T.errorBox();
    const SIZES = [16, 32, 48, 64, 128, 180, 192, 256, 512];
    const checks = SIZES.map((s) => ({ size: s, box: T.checkbox(s + 'px', [16, 32, 48, 180, 192, 512].includes(s)) }));
    let source = null; // {img} or {text...}
    let srcMode = 'image';
    const textIn = T.input('text', '如 B 或 🚀', 'B');
    const bgColor = colorField(T, '背景色', '#d4ff33', () => renderPreview());
    const fgColor = colorField(T, '文字颜色', '#111111', () => renderPreview());
    const shape = T.seg([['rounded', '圆角方形'], ['square', '方形'], ['circle', '圆形']], 'rounded', () => renderPreview());
    const previewRow = T.h('div', { class: 'row wrap' });
    const code = codeBox(T, 'HTML 引入代码', 7);
    code.set([
      '<link rel="icon" href="/favicon.ico" sizes="any">',
      '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
      '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
      '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
      '<link rel="manifest" href="/site.webmanifest">',
    ].join('\n'));

    function drawIcon(size) {
      const c = document.createElement('canvas');
      c.width = size; c.height = size;
      const ctx = c.getContext('2d');
      if (srcMode === 'image' && source) {
        const img = source.img;
        const s = Math.max(size / img.naturalWidth, size / img.naturalHeight);
        const w = img.naturalWidth * s, h = img.naturalHeight * s;
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      } else {
        const r = shape.get() === 'circle' ? size / 2 : shape.get() === 'rounded' ? size * 0.22 : 0;
        ctx.fillStyle = bgColor.get();
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(0, 0, size, size, r); else ctx.rect(0, 0, size, size);
        ctx.fill();
        const text = (textIn.value || 'B').slice(0, 4);
        ctx.fillStyle = fgColor.get();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '700 ' + Math.round(size * (text.length > 1 ? 0.42 : 0.62)) + 'px "Space Grotesk", "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText(text, size / 2, size / 2 + size * 0.03);
      }
      return c;
    }
    function renderPreview() {
      previewRow.innerHTML = '';
      [64, 48, 32, 16].forEach((s) => {
        const c = drawIcon(s * 2);
        c.style.width = s + 'px'; c.style.height = s + 'px';
        c.title = s + 'px 预览';
        previewRow.appendChild(c);
      });
    }
    const selectedSizes = () => checks.filter((c) => c.box.box.checked).map((c) => c.size);

    async function downloadPngs() {
      err.clear();
      if (srcMode === 'image' && !source) { err.show('先选择一张图片，或切换到文字模式'); return; }
      const sizes = selectedSizes();
      if (!sizes.length) { err.show('至少勾选一个尺寸'); return; }
      for (let i = 0; i < sizes.length; i++) {
        const blob = await canvasBlob(drawIcon(sizes[i]), 'image/png');
        if (blob) setTimeout(() => T.download('favicon-' + sizes[i] + 'x' + sizes[i] + '.png', blob), i * 300);
      }
      T.toast('开始下载 ' + sizes.length + ' 个 PNG');
    }
    async function downloadIco() {
      err.clear();
      if (srcMode === 'image' && !source) { err.show('先选择一张图片，或切换到文字模式'); return; }
      const entries = [];
      for (const s of [16, 32, 48, 256]) {
        const blob = await canvasBlob(drawIcon(s), 'image/png');
        if (blob) entries.push({ size: s, bytes: new Uint8Array(await blob.arrayBuffer()) });
      }
      T.download('favicon.ico', buildIco(entries));
      T.toast('favicon.ico 已生成（含 16/32/48/256 四档）');
    }

    const imgPane = T.h('div', { class: 'stack' }, [
      T.fileDrop('image/*', false, (files) => {
        loadImageFile(files[0]).then((it) => { source = it; err.clear(); renderPreview(); T.toast('已载入 ' + it.name); })
          .catch((e) => err.show(e.message));
      }, '点击选择源图片（建议 ≥512px 方图），或拖到这里'),
    ]);
    const textPane = T.h('div', { class: 'stack' }, [
      T.field('文字 / Emoji（1–2 字效果最好）', textIn),
      T.h('div', { class: 'row' }, [bgColor.el, fgColor.el]),
      T.field('形状', shape),
    ]);
    const srcPane = T.h('div', {}, [imgPane]);
    const srcSeg = T.seg([['image', '图片生成'], ['text', '文字生成']], srcMode, (v) => {
      srcMode = v; srcPane.innerHTML = ''; srcPane.appendChild(v === 'image' ? imgPane : textPane); renderPreview();
    });
    T.onInput([textIn], renderPreview);

    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: 'Favicon 生成' }),
        srcSeg, srcPane, err.el,
        T.h('div', { class: 'pane-label', text: '预览（64 / 48 / 32 / 16）' }),
        previewRow,
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '导出尺寸' }),
        T.h('div', { class: 'row wrap' }, checks.map((c) => c.box)),
        T.h('div', { class: 'row wrap' }, [
          T.btn('下载 PNG（多尺寸）', 'btn-primary', downloadPngs),
          T.btn('下载 favicon.ico', 'btn-ghost', downloadIco),
        ]),
        T.h('div', { class: 'hint', text: 'ICO 内含 16/32/48/256 四档 PNG 压缩图层，现代浏览器与 Windows 均可识别。180px 供 apple-touch-icon，192/512 供 PWA manifest。' }),
        code.el,
      ]),
    ]));
    renderPreview();
  };

  /* ================= shadow ================= */
  window.BOX_TOOLS.shadow = function (root, T) {
    const preview = T.h('div', { text: '预览卡片' });
    preview.style.cssText = 'width:180px;height:120px;display:flex;align-items:center;justify-content:center;' +
      'background:var(--card,#fff);border-radius:14px;margin:36px auto;font-weight:600;';
    const stage = T.h('div', {}, [preview]);
    stage.style.cssText = 'background:var(--bg,#f4f5f3);border:1px solid var(--line,#d4d4d4);border-radius:14px;overflow:hidden;';
    const code = codeBox(T, 'CSS 代码', 4);
    const layersEl = T.h('div', { class: 'stack' });
    let layers = [{ x: 0, y: 12, blur: 32, spread: -8, color: '#111111', alpha: 0.22, inset: false }];

    function layerCss(l) {
      return (l.inset ? 'inset ' : '') + l.x + 'px ' + l.y + 'px ' + l.blur + 'px ' + l.spread + 'px ' + rgbaStr(l.color, l.alpha);
    }
    function render() {
      const value = layers.map(layerCss).join(', ');
      preview.style.boxShadow = value;
      code.set('box-shadow: ' + value + ';');
    }
    function buildLayers() {
      layersEl.innerHTML = '';
      layers.forEach((l, idx) => {
        const mk = (label, min, max, key) => sliderField(T, label, min, max, 1, l[key], 'px',
          (v) => { l[key] = v; render(); }).el;
        const color = colorField(T, '颜色', l.color, (v) => { l.color = v; render(); });
        const alpha = sliderField(T, '不透明度', 0, 100, 1, Math.round(l.alpha * 100), '%',
          (v) => { l.alpha = v / 100; render(); });
        const inset = T.checkbox('内阴影 inset', l.inset);
        inset.box.addEventListener('change', () => { l.inset = inset.box.checked; render(); });
        layersEl.appendChild(T.h('div', { class: 'pane stack' }, [
          T.h('div', { class: 'row' }, [
            T.h('span', { class: 'pane-label', text: '第 ' + (idx + 1) + ' 层' }),
            layers.length > 1 ? T.btn('删除本层', 'btn-ghost btn-sm', () => { layers.splice(idx, 1); buildLayers(); render(); }) : null,
          ]),
          mk('水平偏移 X', -60, 60, 'x'), mk('垂直偏移 Y', -60, 60, 'y'),
          mk('模糊半径', 0, 120, 'blur'), mk('扩散半径', -40, 60, 'spread'),
          T.h('div', { class: 'row' }, [color.el, inset]),
          alpha.el,
        ]));
      });
    }
    const presets = [
      ['柔和卡片', [{ x: 0, y: 12, blur: 32, spread: -8, color: '#111111', alpha: 0.22, inset: false }]],
      ['悬浮弹窗', [{ x: 0, y: 24, blur: 64, spread: -12, color: '#000000', alpha: 0.35, inset: false }]],
      ['硬阴影', [{ x: 6, y: 6, blur: 0, spread: 0, color: '#111111', alpha: 1, inset: false }]],
      ['双层自然', [
        { x: 0, y: 2, blur: 6, spread: 0, color: '#000000', alpha: 0.12, inset: false },
        { x: 0, y: 16, blur: 40, spread: -8, color: '#000000', alpha: 0.18, inset: false }]],
      ['内凹', [{ x: 0, y: 4, blur: 12, spread: 0, color: '#000000', alpha: 0.25, inset: true }]],
      ['彩色辉光', [{ x: 0, y: 10, blur: 36, spread: -4, color: '#7c3aed', alpha: 0.55, inset: false }]],
    ];
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '预览' }), stage,
        T.h('div', { class: 'row wrap' }, presets.map(([name, ls]) =>
          T.btn(name, 'btn-ghost btn-sm', () => { layers = JSON.parse(JSON.stringify(ls)); buildLayers(); render(); }))),
        code.el,
      ]),
      T.h('div', { class: 'stack' }, [
        layersEl,
        T.btn('＋ 添加一层阴影', 'btn-ghost', () => {
          layers.push({ x: 0, y: 6, blur: 16, spread: 0, color: '#000000', alpha: 0.15, inset: false });
          buildLayers(); render();
        }),
      ]),
    ]));
    buildLayers(); render();
  };

  /* ================= fontpair ================= */
  window.BOX_TOOLS.fontpair = function (root, T) {
    const pairs = [
      { name: '现代无衬线', head: '"Space Grotesk", "PingFang SC", "Microsoft YaHei", sans-serif',
        body: 'Inter, "PingFang SC", "Microsoft YaHei", sans-serif', note: '科技感标题 + 高可读正文，本站同款思路' },
      { name: '中文衬线标题', head: '"Songti SC", "SimSun", "Noto Serif SC", serif',
        body: '"PingFang SC", "Microsoft YaHei", sans-serif', note: '宋体标题显庄重，适合文章 / 文化类' },
      { name: '全衬线阅读', head: 'Georgia, "Songti SC", "Noto Serif SC", serif',
        body: 'Georgia, "Songti SC", "Noto Serif SC", serif', note: '长文阅读，书卷气' },
      { name: '黑体力量感', head: '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif',
        body: '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif', note: '标题加粗 800，正文 400，靠字重拉开层级' },
      { name: '等宽极客', head: '"JetBrains Mono", "SF Mono", Consolas, monospace',
        body: 'Inter, "PingFang SC", "Microsoft YaHei", sans-serif', note: '代码感标题，适合开发者工具站' },
      { name: '圆润亲和', head: '"Yuanti SC", "PingFang SC", "Microsoft YaHei", sans-serif',
        body: '"PingFang SC", "Microsoft YaHei", sans-serif', note: '圆体标题，适合儿童 / 生活类产品' },
      { name: '楷体人文', head: '"Kaiti SC", "KaiTi", "STKaiti", serif',
        body: '"PingFang SC", "Microsoft YaHei", sans-serif', note: '楷书标题带手写温度，适合教育 / 传统文化' },
      { name: '英文经典', head: '"Playfair Display", Georgia, "Songti SC", serif',
        body: 'Inter, "Helvetica Neue", "PingFang SC", sans-serif', note: '时尚杂志风，需自备 Playfair Display 字体文件' },
    ];
    const headText = T.input('text', '标题文字', '设计让工具更好用');
    const bodyText = T.input('text', '正文文字', '好的排版是标题有性格、正文不抢戏。The quick brown fox jumps over the lazy dog. 0123456789');
    const cards = T.h('div', { class: 'stack' });
    function render() {
      cards.innerHTML = '';
      pairs.forEach((p) => {
        const css = 'h1, h2, h3 {\n  font-family: ' + p.head + ';\n}\nbody {\n  font-family: ' + p.body + ';\n}';
        const title = T.h('div', { text: headText.value || '标题文字' });
        title.style.cssText = 'font-family:' + p.head + ';font-size:26px;font-weight:700;line-height:1.3;';
        const body = T.h('div', { text: bodyText.value || '正文文字' });
        body.style.cssText = 'font-family:' + p.body + ';font-size:15px;line-height:1.7;opacity:.85;';
        cards.appendChild(T.h('div', { class: 'pane stack' }, [
          T.h('div', { class: 'row' }, [
            T.h('strong', { text: p.name }),
            T.h('span', { class: 'hint', text: p.note }),
            T.copyBtn(() => css, '复制 CSS'),
          ]),
          title, body,
        ]));
      });
    }
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'tool-grid' }, [
        T.field('预览标题', headText), T.field('预览正文', bodyText),
      ]),
      T.h('div', { class: 'hint', text: '均为系统字体栈，零加载成本；栈中靠前的字体本机没有时自动回退到后面的。' }),
      cards,
    ]));
    T.onInput([headText, bodyText], render);
    render();
  };

  /* ================= radius ================= */
  window.BOX_TOOLS.radius = function (root, T) {
    const preview = T.h('div', { text: '预览' });
    preview.style.cssText = 'width:220px;height:160px;margin:28px auto;display:flex;align-items:center;justify-content:center;' +
      'background:#d4ff33;color:#111;border:2px solid #111;font-weight:700;';
    const stage = T.h('div', {}, [preview]);
    stage.style.cssText = 'background:var(--bg,#f4f5f3);border:1px solid var(--line,#d4d4d4);border-radius:14px;';
    const code = codeBox(T, 'CSS 代码', 3);
    const corners = { tl: 24, tr: 24, br: 24, bl: 24 };
    const link = T.checkbox('四角联动', true);
    const sliders = {};
    function render() {
      const { tl, tr, br, bl } = corners;
      const value = (tl === tr && tr === br && br === bl)
        ? tl + 'px'
        : tl + 'px ' + tr + 'px ' + br + 'px ' + bl + 'px';
      preview.style.borderRadius = value;
      code.set('border-radius: ' + value + ';');
    }
    [['tl', '左上'], ['tr', '右上'], ['br', '右下'], ['bl', '左下']].forEach(([key, label]) => {
      sliders[key] = sliderField(T, label, 0, 120, 1, corners[key], 'px', (v) => {
        corners[key] = v;
        if (link.box.checked) {
          Object.keys(corners).forEach((k) => { corners[k] = v; sliders[k].set(v); });
        }
        render();
      });
    });
    const presets = [['小圆角 8', 8], ['卡片 16', 16], ['大圆角 28', 28], ['胶囊 999', 999], ['直角 0', 0]];
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '预览' }), stage,
        T.h('div', { class: 'row wrap' }, presets.map(([name, v]) =>
          T.btn(name, 'btn-ghost btn-sm', () => {
            Object.keys(corners).forEach((k) => { corners[k] = v; sliders[k].set(Math.min(v, 120)); });
            render();
          }))),
        code.el,
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '四角半径' }),
        link,
        sliders.tl.el, sliders.tr.el, sliders.br.el, sliders.bl.el,
        T.h('div', { class: 'hint', text: '取消联动后可做不对称圆角，如左上/右下大、另两角小。椭圆圆角可用斜杠语法 border-radius: 40px / 20px。' }),
        T.btn('试试斜杠椭圆', 'btn-ghost btn-sm', () => {
          preview.style.borderRadius = '60px / 30px';
          code.set('border-radius: 60px / 30px;');
        }),
      ]),
    ]));
    render();
  };

  /* ================= cssfilter ================= */
  window.BOX_TOOLS.cssfilter = function (root, T) {
    const err = T.errorBox();
    const img = T.h('img', { alt: '滤镜预览' });
    img.style.cssText = 'max-width:100%;max-height:340px;display:block;margin:0 auto;border-radius:12px;';
    // built-in gradient placeholder so the tool works before any upload
    const ph = document.createElement('canvas'); ph.width = 640; ph.height = 400;
    const pctx = ph.getContext('2d');
    const grad = pctx.createLinearGradient(0, 0, 640, 400);
    grad.addColorStop(0, '#d4ff33'); grad.addColorStop(0.5, '#38bdf8'); grad.addColorStop(1, '#a78bfa');
    pctx.fillStyle = grad; pctx.fillRect(0, 0, 640, 400);
    pctx.fillStyle = 'rgba(17,17,17,.85)';
    pctx.font = '700 44px sans-serif'; pctx.textAlign = 'center';
    pctx.fillText('FILTER', 320, 215);
    img.src = ph.toDataURL();
    const code = codeBox(T, 'CSS 代码', 3);
    const defs = [
      ['brightness', '亮度', 0, 200, 100, '%'], ['contrast', '对比度', 0, 200, 100, '%'],
      ['saturate', '饱和度', 0, 300, 100, '%'], ['grayscale', '灰度', 0, 100, 0, '%'],
      ['sepia', '复古棕', 0, 100, 0, '%'], ['hue-rotate', '色相旋转', 0, 360, 0, 'deg'],
      ['blur', '模糊', 0, 20, 0, 'px'], ['invert', '反色', 0, 100, 0, '%'],
      ['opacity', '不透明度', 0, 100, 100, '%'],
    ];
    const state = {}; const sliders = {};
    defs.forEach(([key, , , , dflt]) => { state[key] = dflt; });
    function render() {
      const parts = defs
        .filter(([key, , , , dflt]) => state[key] !== dflt)
        .map(([key, , , , , unit]) => key + '(' + state[key] + unit + ')');
      const value = parts.length ? parts.join(' ') : 'none';
      img.style.filter = value;
      code.set('filter: ' + value + ';');
    }
    const sliderEls = defs.map(([key, label, min, max, dflt, unit]) => {
      sliders[key] = sliderField(T, label, min, max, 1, dflt, unit, (v) => { state[key] = v; render(); });
      return sliders[key].el;
    });
    const presets = [
      ['原图', {}],
      ['黑白', { grayscale: 100, contrast: 110 }],
      ['复古胶片', { sepia: 45, contrast: 105, brightness: 102, saturate: 85 }],
      ['鲜艳', { saturate: 160, contrast: 108 }],
      ['冷色调', { 'hue-rotate': 18, saturate: 90, brightness: 103 }],
      ['暖阳', { sepia: 30, saturate: 130, brightness: 106 }],
      ['毛玻璃感', { blur: 4, brightness: 108, saturate: 120 }],
    ];
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '预览' }),
        img,
        T.fileDrop('image/*', false, (files) => {
          loadImageFile(files[0]).then((it) => { img.src = it.url; err.clear(); })
            .catch((e) => err.show(e.message));
        }, '换一张自己的图片预览'),
        err.el,
        T.h('div', { class: 'row wrap' }, presets.map(([name, vals]) =>
          T.btn(name, 'btn-ghost btn-sm', () => {
            defs.forEach(([key, , , , dflt]) => {
              state[key] = vals[key] != null ? vals[key] : dflt;
              sliders[key].set(state[key]);
            });
            render();
          }))),
        code.el,
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '滤镜参数' }),
        ...sliderEls,
        T.btn('全部重置', 'btn-ghost btn-sm', () => {
          defs.forEach(([key, , , , dflt]) => { state[key] = dflt; sliders[key].set(dflt); });
          render();
        }),
      ]),
    ]));
    render();
  };

  /* ================= pattern ================= */
  window.BOX_TOOLS.pattern = function (root, T) {
    const preview = T.h('div');
    preview.style.cssText = 'height:260px;border:1px solid var(--line,#d4d4d4);border-radius:14px;';
    const code = codeBox(T, 'CSS 代码', 6);
    let kind = 'dots';
    const fg = colorField(T, '图案颜色', '#111111', render);
    const bg = colorField(T, '背景颜色', '#f4f5f3', render);
    const size = sliderField(T, '图案尺寸', 6, 80, 1, 24, 'px', render);
    const weight = sliderField(T, '线条粗细', 1, 20, 1, 2, 'px', render);
    const angle = sliderField(T, '角度（条纹）', 0, 180, 5, 45, 'deg', render);

    function build() {
      const f = fg.get(), b = bg.get(), s = size.get(), w = weight.get(), a = angle.get();
      switch (kind) {
        case 'dots':
          return { bg: 'radial-gradient(circle, ' + f + ' ' + w + 'px, transparent ' + (w + 0.5) + 'px)',
            size: s + 'px ' + s + 'px', color: b };
        case 'grid':
          return { bg: 'linear-gradient(' + f + ' ' + w + 'px, transparent ' + w + 'px), ' +
              'linear-gradient(90deg, ' + f + ' ' + w + 'px, transparent ' + w + 'px)',
            size: s + 'px ' + s + 'px', color: b };
        case 'stripes':
          return { bg: 'repeating-linear-gradient(' + a + 'deg, ' + f + ' 0 ' + w + 'px, transparent ' + w + 'px ' + s + 'px)',
            size: 'auto', color: b };
        case 'checker':
          return { bg: 'conic-gradient(' + f + ' 25%, transparent 0 50%, ' + f + ' 0 75%, transparent 0)',
            size: s * 2 + 'px ' + s * 2 + 'px', color: b };
        case 'cross':
          return { bg: 'linear-gradient(' + f + ' ' + w + 'px, transparent ' + w + 'px), ' +
              'linear-gradient(90deg, ' + f + ' ' + w + 'px, transparent ' + w + 'px)',
            size: s + 'px ' + s + 'px', color: b, pos: 'center' };
        case 'diagonal':
          return { bg: 'repeating-linear-gradient(45deg, ' + f + ' 0 ' + w + 'px, transparent ' + w + 'px ' + s + 'px), ' +
              'repeating-linear-gradient(-45deg, ' + f + ' 0 ' + w + 'px, transparent ' + w + 'px ' + s + 'px)',
            size: 'auto', color: b };
        default: return { bg: 'none', size: 'auto', color: b };
      }
    }
    function render() {
      const p = build();
      preview.style.backgroundColor = p.color;
      preview.style.backgroundImage = p.bg;
      preview.style.backgroundSize = p.size;
      code.set('.pattern {\n  background-color: ' + p.color + ';\n  background-image: ' + p.bg + ';\n' +
        (p.size !== 'auto' ? '  background-size: ' + p.size + ';\n' : '') + '}');
    }
    const kindSeg = T.seg(
      [['dots', '圆点'], ['grid', '网格'], ['stripes', '条纹'], ['checker', '棋盘格'], ['diagonal', '交叉斜纹']],
      kind, (v) => { kind = v; render(); });
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '预览' }), preview, code.el,
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '图案参数' }),
        kindSeg,
        T.h('div', { class: 'row' }, [fg.el, bg.el]),
        size.el, weight.el, angle.el,
        T.h('div', { class: 'hint', text: '纯 CSS 渐变生成，无图片请求；把代码贴到任意元素即可平铺。' }),
      ]),
    ]));
    render();
  };

  /* ================= clamp ================= */
  window.BOX_TOOLS.clamp = function (root, T) {
    const minVp = T.input('number', '375', 375);
    const maxVp = T.input('number', '1440', 1440);
    const minFs = T.input('number', '16', 16);
    const maxFs = T.input('number', '24', 24);
    const rootFs = T.input('number', '16', 16);
    const prop = T.select([['font-size', 'font-size 字号'], ['padding', 'padding 内边距'],
      ['margin', 'margin 外边距'], ['gap', 'gap 间距'], ['width', 'width 宽度']], 'font-size');
    const code = codeBox(T, 'CSS 代码', 4);
    const demo = T.h('div', { text: '流式排版演示 Fluid Type 123' });
    demo.style.cssText = 'font-weight:700;line-height:1.3;padding:18px;border:1px dashed var(--line,#d4d4d4);border-radius:12px;';
    const err = T.errorBox();
    const tableWrap = T.h('div');

    function run() {
      err.clear();
      const v1 = num(minVp.value), v2 = num(maxVp.value);
      const f1 = num(minFs.value), f2 = num(maxFs.value);
      const r = num(rootFs.value, 16) || 16;
      if (!(v2 > v1) || v1 <= 0) { err.show('最大视口必须大于最小视口'); return; }
      if (f1 <= 0 || f2 <= 0) { err.show('字号必须大于 0'); return; }
      const slope = (f2 - f1) / (v2 - v1);           // px per px viewport
      const intercept = f1 - slope * v1;             // px
      const vwPart = trimNum(slope * 100, 4) + 'vw';
      const mid = (intercept >= 0 ? trimNum(intercept / r) + 'rem + ' : '-' + trimNum(-intercept / r) + 'rem + ') + vwPart;
      const expr = 'clamp(' + trimNum(Math.min(f1, f2) / r) + 'rem, ' + mid + ', ' + trimNum(Math.max(f1, f2) / r) + 'rem)';
      code.set(prop.value + ': ' + expr + ';\n/* 视口 ' + v1 + 'px → ' + f1 + 'px，' + v2 + 'px → ' + f2 + 'px，线性插值 */');
      demo.style.fontSize = expr;
      const samples = [320, 375, 768, 1024, 1280, 1440, 1920];
      tableWrap.innerHTML = '';
      tableWrap.appendChild(T.kvTable(samples.map((vp) => {
        const fs = Math.max(Math.min(f1, f2), Math.min(Math.max(f1, f2), intercept + slope * vp));
        return ['视口 ' + vp + 'px', trimNum(fs, 2) + 'px'];
      })));
    }
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '参数' }),
        T.h('div', { class: 'row' }, [T.field('最小视口（px）', minVp), T.field('最大视口（px）', maxVp)]),
        T.h('div', { class: 'row' }, [T.field('最小值（px）', minFs), T.field('最大值（px）', maxFs)]),
        T.h('div', { class: 'row' }, [T.field('根字号（px）', rootFs), T.field('应用属性', prop)]),
        err.el, code.el,
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '实时演示（随当前窗口宽度变化）' }),
        demo,
        T.h('div', { class: 'pane-label', text: '各视口下的计算值' }),
        tableWrap,
      ]),
    ]));
    T.onInput([minVp, maxVp, minFs, maxFs, rootFs, prop], run);
    run();
  };

  /* ================= imgconvert ================= */
  function encodeBmp(canvas) {
    const w = canvas.width, h = canvas.height;
    const ctx = canvas.getContext('2d');
    const data = ctx.getImageData(0, 0, w, h).data;
    const rowSize = Math.floor((24 * w + 31) / 32) * 4;
    const pixelSize = rowSize * h;
    const buf = new ArrayBuffer(54 + pixelSize);
    const view = new DataView(buf);
    const bytes = new Uint8Array(buf);
    bytes[0] = 0x42; bytes[1] = 0x4d;                 // "BM"
    view.setUint32(2, 54 + pixelSize, true);
    view.setUint32(10, 54, true);                     // pixel data offset
    view.setUint32(14, 40, true);                     // DIB header size
    view.setInt32(18, w, true);
    view.setInt32(22, h, true);                       // positive = bottom-up
    view.setUint16(26, 1, true);                      // planes
    view.setUint16(28, 24, true);                     // bpp
    view.setUint32(34, pixelSize, true);
    for (let y = 0; y < h; y++) {
      const srcY = h - 1 - y;
      let p = 54 + y * rowSize;
      for (let x = 0; x < w; x++) {
        const i = (srcY * w + x) * 4;
        bytes[p++] = data[i + 2]; bytes[p++] = data[i + 1]; bytes[p++] = data[i];
      }
    }
    return new Blob([buf], { type: 'image/bmp' });
  }

  window.BOX_TOOLS.imgconvert = function (root, T) {
    const err = T.errorBox();
    const list = T.h('div', { class: 'stack' });
    let items = [];
    const format = T.select([
      ['image/png', 'PNG（无损，支持透明）'], ['image/jpeg', 'JPEG（照片，体积小）'],
      ['image/webp', 'WebP（现代浏览器）'], ['image/bmp', 'BMP（无损，体积大）'],
      ['image/x-icon', 'ICO（图标，含多尺寸）'],
    ], 'image/webp');
    const quality = sliderField(T, '质量（JPEG/WebP）', 10, 100, 1, 88, '%', () => {});
    const bgColor = colorField(T, '透明填充底色（JPEG/BMP）', '#ffffff', () => {});

    async function convertOne(it) {
      const type = format.value;
      const img = it.img;
      if (type === 'image/x-icon') {
        const entries = [];
        for (const s of [16, 32, 48, 256]) {
          const c = document.createElement('canvas'); c.width = s; c.height = s;
          const ctx = c.getContext('2d');
          const sc = Math.max(s / img.naturalWidth, s / img.naturalHeight);
          ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, (s - img.naturalWidth * sc) / 2, (s - img.naturalHeight * sc) / 2,
            img.naturalWidth * sc, img.naturalHeight * sc);
          const blob = await canvasBlob(c, 'image/png');
          if (blob) entries.push({ size: s, bytes: new Uint8Array(await blob.arrayBuffer()) });
        }
        return { blob: buildIco(entries), ext: 'ico' };
      }
      const needBg = type === 'image/jpeg' || type === 'image/bmp';
      const canvas = drawToCanvas(img, img.naturalWidth, img.naturalHeight, needBg ? bgColor.get() : null);
      if (type === 'image/bmp') return { blob: encodeBmp(canvas), ext: 'bmp' };
      const blob = await canvasBlob(canvas, type, quality.get() / 100);
      if (!blob || (type === 'image/webp' && blob.type !== 'image/webp')) {
        throw new Error('当前浏览器不支持导出 ' + type + '，请换一种格式');
      }
      return { blob, ext: type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg' };
    }

    async function convertAll() {
      if (!items.length) { err.show('先选择图片'); return; }
      err.clear();
      for (const it of items) {
        try {
          const { blob, ext } = await convertOne(it);
          it.blob = blob; it.outName = baseName(it.name) + '.' + ext;
          const pct = Math.round((blob.size / it.size - 1) * 100);
          it.note.textContent = T.fmtBytes(it.size) + ' → ' + ext.toUpperCase() + ' ' + T.fmtBytes(blob.size) +
            '（' + (pct <= 0 ? '' : '+') + pct + '%）';
          it.dl.disabled = false;
        } catch (e) { it.note.textContent = e.message; }
      }
      T.toast('转换完成');
    }

    function addFiles(files) {
      err.clear();
      Promise.all(files.map((f) => loadImageFile(f).catch((e) => { err.show(e.message); return null; })))
        .then((loaded) => {
          loaded.filter(Boolean).forEach((it) => {
            const thumb = T.h('img', { alt: it.name, src: it.url });
            thumb.style.width = '72px'; thumb.style.height = '72px'; thumb.style.objectFit = 'cover';
            it.note = T.h('div', { class: 'hint', text: it.img.naturalWidth + '×' + it.img.naturalHeight + ' · ' + T.fmtBytes(it.size) });
            it.dl = T.btn('下载', 'btn-primary btn-sm', () => { if (it.blob) T.download(it.outName, it.blob); });
            it.dl.disabled = true;
            const row = T.h('div', { class: 'row' }, [
              thumb,
              T.h('div', { class: 'stack' }, [T.h('div', { text: it.name }), it.note]),
              it.dl,
              T.btn('移除', 'btn-ghost btn-sm', () => {
                items = items.filter((x) => x !== it); row.remove(); URL.revokeObjectURL(it.url);
              }),
            ]);
            items.push(it);
            list.appendChild(row);
          });
        });
    }

    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '转换设置' }),
        T.field('目标格式', format),
        quality.el, bgColor.el,
        T.h('div', { class: 'row' }, [
          T.btn('开始转换', 'btn-primary', convertAll),
          T.btn('全部下载', 'btn-ghost', () => {
            const ready = items.filter((i) => i.blob);
            if (!ready.length) { err.show('还没有转换好的图片，先点「开始转换」'); return; }
            ready.forEach((it, i) => setTimeout(() => T.download(it.outName, it.blob), i * 350));
          }),
        ]),
        T.h('div', { class: 'hint', text: '保持原始尺寸只换格式；要改尺寸请用「图片压缩缩放」。BMP 由本页自写编码器生成（24 位），ICO 含 16/32/48/256 四档。GIF/AVIF 浏览器 Canvas 无法编码，故不提供。' }),
        err.el,
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.fileDrop('image/*', true, addFiles, '点击选择图片（可多选），或拖到这里'),
        list,
      ]),
    ]));
  };
})();
