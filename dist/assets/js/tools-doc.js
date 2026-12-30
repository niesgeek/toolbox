/* Doc Box: PDF tools (pdfpages/pdf2img/img2pdf/pdfwatermark/pdfpagenum/
   pdfmeta/pdfcrop/pdfsign/pdftext/pdfcompress/pdfnup/pdfview/html2pdf/
   pdfredact/pdfform/longimg). Own implementation, all local in browser.
   Vendor globals: PDFLib (pdf-lib), pdfjsLib (pdf.js), JSZip, html2canvas. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  /* ---------------- shared helpers ---------------- */
  const MM = 72 / 25.4; // pt per mm
  const PAPERS = { A4: [595.28, 841.89], A3: [841.89, 1190.55], Letter: [612, 792], A5: [419.53, 595.28] };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = (el, fallback) => { const v = parseFloat(el && el.value); return isFinite(v) ? v : fallback; };
  const baseName = (name) => String(name || 'document').replace(/\.[^.]+$/, '') || 'document';

  function progressBar() {
    const fill = document.createElement('i');
    const wrap = document.createElement('div');
    wrap.className = 'progress';
    wrap.appendChild(fill);
    wrap.style.display = 'none';
    return {
      el: wrap,
      set(frac) { wrap.style.display = ''; fill.style.width = clamp(frac || 0, 0, 1) * 100 + '%'; },
      hide() { wrap.style.display = 'none'; fill.style.width = '0'; },
    };
  }

  function ensurePdfJs() {
    if (!window.pdfjsLib) throw new Error('pdf.js 未加载，请刷新页面重试');
    if (!pdfjsLib.GlobalWorkerOptions.workerSrc)
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/assets/vendor/pdf.worker.min.js';
    return pdfjsLib;
  }
  function ensurePdfLib() {
    if (!window.PDFLib) throw new Error('pdf-lib 未加载，请刷新页面重试');
    return window.PDFLib;
  }
  async function readBytes(file) { return new Uint8Array(await file.arrayBuffer()); }

  /* pdf.js detaches the buffer it is given, so always hand it a copy. */
  async function openPdfJs(bytes) {
    const lib = ensurePdfJs();
    try {
      return await lib.getDocument({ data: bytes.slice() }).promise;
    } catch (e) {
      if (e && /password/i.test(e.name + ' ' + e.message))
        throw new Error('该 PDF 已加密（需要打开密码），本工具暂不支持加密文件');
      throw new Error('PDF 打开失败：文件可能已损坏或不是有效的 PDF');
    }
  }
  async function openPdfLib(bytes) {
    const { PDFDocument } = ensurePdfLib();
    try {
      return await PDFDocument.load(bytes, { ignoreEncryption: false });
    } catch (e) {
      if (e && /encrypt/i.test(e.message || ''))
        throw new Error('该 PDF 已加密，本工具暂不支持加密文件');
      throw new Error('PDF 打开失败：文件可能已损坏或不是有效的 PDF');
    }
  }

  async function renderPageCanvas(doc, pageNo, scale, rotation) {
    const page = await doc.getPage(pageNo);
    const viewport = page.getViewport({ scale: scale || 1, rotation: rotation || 0 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas;
  }
  const canvasBlob = (canvas, type, quality) =>
    new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('图片生成失败'))), type, quality));
  const canvasPngBytes = async (canvas) => new Uint8Array(await (await canvasBlob(canvas, 'image/png')).arrayBuffer());

  /* "1-3,5,8-" -> sorted unique 0-based indices; empty string = all pages. */
  function parsePageRange(str, total) {
    const s = String(str || '').trim();
    if (!s) return Array.from({ length: total }, (_, i) => i);
    const out = new Set();
    for (const part of s.split(/[,，\s]+/).filter(Boolean)) {
      const m = part.match(/^(\d+)?\s*[-~–]\s*(\d+)?$/);
      if (m) {
        let a = m[1] ? parseInt(m[1], 10) : 1;
        let b = m[2] ? parseInt(m[2], 10) : total;
        if (a > b) [a, b] = [b, a];
        for (let i = a; i <= b; i++) if (i >= 1 && i <= total) out.add(i - 1);
      } else if (/^\d+$/.test(part)) {
        const i = parseInt(part, 10);
        if (i >= 1 && i <= total) out.add(i - 1);
      } else {
        throw new Error('页码范围格式不对：「' + part + '」，示例：1-3,5,8-');
      }
    }
    const arr = [...out].sort((a, b) => a - b);
    if (!arr.length) throw new Error('页码范围为空（文档共 ' + total + ' 页）');
    return arr;
  }

  function guardBusy(btn, label) {
    let busy = false;
    return async (fn) => {
      if (busy) return;
      busy = true;
      const old = btn.textContent;
      btn.disabled = true;
      if (label) btn.textContent = label;
      try { await fn(); } finally { busy = false; btn.disabled = false; btn.textContent = old; }
    };
  }

  /* Draw an embedded image rotated around its own center (pdf-lib rotates
     around the x/y anchor, i.e. the image's bottom-left corner). */
  function drawImageCentered(page, img, cx, cy, w, h, deg, opacity) {
    const { degrees } = ensurePdfLib();
    const rad = (deg || 0) * Math.PI / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    page.drawImage(img, {
      x: cx + (-w / 2) * cos + (h / 2) * sin,
      y: cy + (-w / 2) * sin - (h / 2) * cos,
      width: w, height: h,
      rotate: degrees(deg || 0),
      opacity: opacity == null ? 1 : opacity,
    });
  }

  /* Render (possibly Chinese) text to a transparent PNG via Canvas, since
     pdf-lib's built-in Helvetica cannot encode CJK glyphs. */
  function textToCanvas(text, fontPx, color, fontFamily) {
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    const font = '600 ' + fontPx + 'px ' + (fontFamily || '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif');
    ctx.font = font;
    const w = Math.ceil(ctx.measureText(text).width) + Math.ceil(fontPx * 0.4);
    c.width = Math.max(2, w);
    c.height = Math.ceil(fontPx * 1.5);
    const ctx2 = c.getContext('2d');
    ctx2.font = font;
    ctx2.fillStyle = color || '#888888';
    ctx2.textAlign = 'center';
    ctx2.textBaseline = 'middle';
    ctx2.fillText(text, c.width / 2, c.height / 2);
    return c;
  }

  /* Minimal Markdown -> HTML (escaped first), shared by html2pdf/longimg. */
  function mdToHtml(src, T) {
    const lines = String(src || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let inCode = false, codeBuf = [], listType = null;
    const inline = (s) => T.esc(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>');
    const closeList = () => { if (listType) { out.push('</' + listType + '>'); listType = null; } };
    for (const line of lines) {
      if (/^```/.test(line)) {
        if (inCode) { out.push('<pre><code>' + T.esc(codeBuf.join('\n')) + '</code></pre>'); codeBuf = []; inCode = false; }
        else { closeList(); inCode = true; }
        continue;
      }
      if (inCode) { codeBuf.push(line); continue; }
      const h = line.match(/^(#{1,6})\s+(.*)$/);
      if (h) { closeList(); out.push('<h' + h[1].length + '>' + inline(h[2]) + '</h' + h[1].length + '>'); continue; }
      if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { closeList(); out.push('<hr>'); continue; }
      if (/^\s*>\s?/.test(line)) { closeList(); out.push('<blockquote>' + inline(line.replace(/^\s*>\s?/, '')) + '</blockquote>'); continue; }
      const ul = line.match(/^\s*[-*+]\s+(.*)$/);
      const ol = line.match(/^\s*\d+[.、)]\s+(.*)$/);
      if (ul || ol) {
        const t = ul ? 'ul' : 'ol';
        if (listType !== t) { closeList(); out.push('<' + t + '>'); listType = t; }
        out.push('<li>' + inline((ul || ol)[1]) + '</li>');
        continue;
      }
      closeList();
      if (!line.trim()) continue;
      out.push('<p>' + inline(line) + '</p>');
    }
    if (inCode) out.push('<pre><code>' + T.esc(codeBuf.join('\n')) + '</code></pre>');
    closeList();
    return out.join('\n');
  }

  const DOC_CSS = [
    'body{font-family:"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif;line-height:1.75;color:#1a1a1a;}',
    'h1{font-size:1.9em;line-height:1.3;margin:.4em 0 .6em}h2{font-size:1.5em;margin:1em 0 .5em}',
    'h3{font-size:1.25em;margin:.9em 0 .4em}h4,h5,h6{margin:.8em 0 .4em}',
    'p{margin:.55em 0}ul,ol{margin:.55em 0;padding-left:1.6em}li{margin:.25em 0}',
    'code{font-family:ui-monospace,Menlo,Consolas,monospace;background:#f0f0ee;padding:.1em .35em;border-radius:4px;font-size:.92em}',
    'pre{background:#f5f5f3;padding:14px 16px;border-radius:8px;overflow:auto}pre code{background:none;padding:0}',
    'blockquote{margin:.7em 0;padding:.2em 1em;border-left:3px solid #c9c9c4;color:#555}',
    'hr{border:none;border-top:1px solid #ddd;margin:1.4em 0}a{color:#0b5cad}',
    'table{border-collapse:collapse;margin:.7em 0}th,td{border:1px solid #ccc;padding:6px 10px}',
    'img{max-width:100%}',
  ].join('\n');

  /* Common single-PDF loader scaffold. onLoad({file,bytes,doc,pages}) */
  function pdfLoader(root, T, opts) {
    const err = T.errorBox();
    const info = T.h('span', { class: 'hint', text: opts.hint || '尚未选择文件' });
    let state = null;
    const drop = T.fileDrop('application/pdf,.pdf', false, async (files) => {
      const file = files[0];
      err.clear();
      info.textContent = '正在打开 ' + file.name + ' …';
      try {
        const bytes = await readBytes(file);
        const doc = opts.needJs === false ? null : await openPdfJs(bytes);
        state = { file, bytes, doc, pages: doc ? doc.numPages : 0 };
        info.textContent = file.name + ' · ' + T.fmtBytes(file.size) +
          (state.pages ? ' · 共 ' + state.pages + ' 页' : '');
        await opts.onLoad(state);
      } catch (e) {
        state = null;
        info.textContent = '尚未选择文件';
        err.show(e.message || String(e));
      }
    }, opts.dropLabel || '点击选择 PDF，或把 PDF 拖到这里');
    root.appendChild(drop);
    root.appendChild(T.h('div', { class: 'row', style: 'margin:8px 0' }, [info]));
    return { err, get: () => state, info };
  }

  /* ================= 1. pdfpages 页面管理 ================= */
  window.BOX_TOOLS.pdfpages = function (root, T) {
    const grid = T.h('div', { class: 'row wrap', style: 'align-items:flex-start;gap:14px' });
    const prog = progressBar();
    let items = []; // {idx, rot, deleted}
    let cur = null;
    let dragFrom = null;

    const exportBtn = T.btn('导出新 PDF', 'btn-primary', () => runExport());
    const restoreBtn = T.btn('恢复全部删除', 'btn-ghost btn-sm', () => { items.forEach((i) => (i.deleted = false)); paint(); });
    const resetBtn = T.btn('重置顺序', 'btn-ghost btn-sm', () => {
      if (!cur) return;
      items = Array.from({ length: cur.pages }, (_, i) => ({ idx: i, rot: 0, deleted: false }));
      paint();
    });
    const toolbar = T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [exportBtn, restoreBtn, resetBtn]),
      T.h('span', { class: 'hint', text: '拖拽卡片调序，或用 ← → 按钮移动' }),
    ]);
    toolbar.style.display = 'none';

    const loader = pdfLoader(root, T, {
      hint: '选择 PDF 后显示全部页面缩略图，可调序、旋转、删除再导出',
      onLoad: async (st) => {
        cur = st;
        items = Array.from({ length: st.pages }, (_, i) => ({ idx: i, rot: 0, deleted: false }));
        toolbar.style.display = '';
        grid.innerHTML = '';
        prog.set(0.02);
        for (let i = 0; i < st.pages; i++) {
          const canvas = await renderPageCanvas(st.doc, i + 1, 0.4);
          canvas.style.maxWidth = '150px';
          canvas.style.height = 'auto';
          canvas.className = 'tool-canvas';
          items[i].thumb = canvas;
          prog.set((i + 1) / st.pages);
          if (i % 8 === 7) await sleep(0);
        }
        prog.hide();
        paint();
      },
    });
    root.appendChild(toolbar);
    root.appendChild(prog.el);
    root.appendChild(grid);
    root.appendChild(loader.err.el);

    function move(from, to) {
      if (to < 0 || to >= items.length || from === to) return;
      const [it] = items.splice(from, 1);
      items.splice(to, 0, it);
      paint();
    }
    function paint() {
      grid.innerHTML = '';
      items.forEach((it, pos) => {
        const card = T.h('div', {
          class: 'stack', draggable: 'true',
          style: 'width:170px;padding:10px;border:1px solid var(--line);border-radius:14px;align-items:center;' +
            (it.deleted ? 'opacity:.35;filter:grayscale(1)' : ''),
        });
        if (it.thumb) {
          it.thumb.style.transform = 'rotate(' + it.rot + 'deg)';
          card.appendChild(it.thumb);
        }
        card.appendChild(T.h('div', { class: 'hint', text: '原第 ' + (it.idx + 1) + ' 页' + (it.rot ? ' · 旋转 ' + it.rot + '°' : '') + (it.deleted ? ' · 已删除' : '') }));
        card.appendChild(T.h('div', { class: 'row wrap', style: 'justify-content:center' }, [
          T.btn('←', 'btn-ghost btn-sm', () => move(pos, pos - 1)),
          T.btn('→', 'btn-ghost btn-sm', () => move(pos, pos + 1)),
          T.btn('旋转', 'btn-ghost btn-sm', () => { it.rot = (it.rot + 90) % 360; paint(); }),
          T.btn(it.deleted ? '恢复' : '删除', 'btn-ghost btn-sm', () => { it.deleted = !it.deleted; paint(); }),
        ]));
        card.addEventListener('dragstart', (e) => { dragFrom = pos; e.dataTransfer.effectAllowed = 'move'; });
        card.addEventListener('dragover', (e) => e.preventDefault());
        card.addEventListener('drop', (e) => { e.preventDefault(); if (dragFrom != null) move(dragFrom, pos); dragFrom = null; });
        grid.appendChild(card);
      });
      const kept = items.filter((i) => !i.deleted).length;
      exportBtn.textContent = '导出新 PDF（保留 ' + kept + ' 页）';
    }

    const runExport = guardBusy(exportBtn, '正在导出…');
    async function doExport() {
      loader.err.clear();
      if (!cur) { loader.err.show('请先选择 PDF 文件'); return; }
      const kept = items.filter((i) => !i.deleted);
      if (!kept.length) { loader.err.show('所有页面都被删除了，至少保留一页'); return; }
      try {
        const { PDFDocument, degrees } = ensurePdfLib();
        const src = await openPdfLib(cur.bytes);
        const out = await PDFDocument.create();
        const copied = await out.copyPages(src, kept.map((i) => i.idx));
        copied.forEach((page, k) => {
          if (kept[k].rot) page.setRotation(degrees((page.getRotation().angle + kept[k].rot) % 360));
          out.addPage(page);
        });
        T.download(baseName(cur.file.name) + '-pages.pdf', new Blob([await out.save()], { type: 'application/pdf' }));
        T.toast('已导出 ' + kept.length + ' 页');
      } catch (e) { loader.err.show(e.message || String(e)); }
    }
    exportBtn.onclick = () => runExport(doExport);
  };

  /* ================= 2. pdf2img PDF 转图片 ================= */
  window.BOX_TOOLS.pdf2img = function (root, T) {
    const fmtSeg = T.seg([['png', 'PNG'], ['jpeg', 'JPEG'], ['webp', 'WebP']], 'png');
    const scaleSel = T.select([['1', '1×（72 DPI）'], ['1.5', '1.5×'], ['2', '2×（144 DPI）'], ['3', '3×（216 DPI）'], ['4', '4×（288 DPI）']], '2');
    const quality = T.input('range'); quality.min = 40; quality.max = 100; quality.value = 90;
    const qLabel = T.h('span', { class: 'hint', text: '质量 90（仅 JPEG/WebP）' });
    quality.addEventListener('input', () => (qLabel.textContent = '质量 ' + quality.value + '（仅 JPEG/WebP）'));
    const rangeInp = T.input('text', '页码范围，留空 = 全部，如 1-3,5');
    const list = T.h('div', { class: 'row wrap', style: 'align-items:flex-start;gap:14px;margin-top:12px' });
    const prog = progressBar();
    let cur = null, rendered = []; // {pageNo, blob, url, ext}

    const renderBtn = T.btn('渲染图片', 'btn-primary');
    const zipBtn = T.btn('全部打包 ZIP 下载', 'btn-ghost');
    zipBtn.disabled = true;

    const loader = pdfLoader(root, T, {
      onLoad: (st) => { cur = st; rendered = []; list.innerHTML = ''; zipBtn.disabled = true; },
    });
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.field('图片格式', fmtSeg),
        T.field('渲染倍率', scaleSel),
        T.field('压缩质量', T.h('div', { class: 'row' }, [quality, qLabel])),
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.field('页码范围', rangeInp, '示例：1-3,5,8-（留空转换全部页）'),
        T.h('div', { class: 'row wrap' }, [renderBtn, zipBtn]),
        prog.el,
      ]),
    ]));
    root.appendChild(list);
    root.appendChild(loader.err.el);

    const runRender = guardBusy(renderBtn, '渲染中…');
    renderBtn.onclick = () => runRender(async () => {
      loader.err.clear();
      if (!cur) { loader.err.show('请先选择 PDF 文件'); return; }
      try {
        const fmt = fmtSeg.get();
        const mime = 'image/' + fmt;
        const ext = fmt === 'jpeg' ? 'jpg' : fmt;
        const pages = parsePageRange(rangeInp.value, cur.pages);
        rendered.forEach((r) => URL.revokeObjectURL(r.url));
        rendered = [];
        list.innerHTML = '';
        for (let k = 0; k < pages.length; k++) {
          const canvas = await renderPageCanvas(cur.doc, pages[k] + 1, parseFloat(scaleSel.value));
          const blob = await canvasBlob(canvas, mime, num(quality, 90) / 100);
          const item = { pageNo: pages[k] + 1, blob, url: URL.createObjectURL(blob), ext };
          rendered.push(item);
          const img = T.h('img', { src: item.url, alt: '第 ' + item.pageNo + ' 页' });
          img.style.cssText = 'max-width:200px;height:auto;border:1px solid var(--line);border-radius:10px;background:#fff';
          list.appendChild(T.h('div', { class: 'stack', style: 'align-items:center;width:220px' }, [
            img,
            T.h('div', { class: 'hint', text: '第 ' + item.pageNo + ' 页 · ' + canvas.width + '×' + canvas.height + ' · ' + T.fmtBytes(blob.size) }),
            T.btn('下载此页', 'btn-ghost btn-sm', () =>
              T.download(baseName(cur.file.name) + '-p' + item.pageNo + '.' + ext, blob)),
          ]));
          prog.set((k + 1) / pages.length);
          if (k % 4 === 3) await sleep(0);
        }
        prog.hide();
        zipBtn.disabled = !rendered.length;
        T.toast('已渲染 ' + rendered.length + ' 页');
      } catch (e) { prog.hide(); loader.err.show(e.message || String(e)); }
    });

    const runZip = guardBusy(zipBtn, '打包中…');
    zipBtn.onclick = () => runZip(async () => {
      if (!window.JSZip) { loader.err.show('JSZip 未加载，请刷新页面重试'); return; }
      const zip = new JSZip();
      rendered.forEach((r) => zip.file(baseName(cur.file.name) + '-p' + r.pageNo + '.' + r.ext, r.blob));
      T.download(baseName(cur.file.name) + '-images.zip', await zip.generateAsync({ type: 'blob' }));
    });
  };

  /* ================= 3. img2pdf 图片转 PDF ================= */
  window.BOX_TOOLS.img2pdf = function (root, T) {
    const err = T.errorBox();
    const list = T.h('div', { class: 'stack' });
    const paperSel = T.select([['A4', 'A4'], ['A3', 'A3'], ['A5', 'A5'], ['Letter', 'Letter'], ['fit', '跟随图片尺寸']], 'A4');
    const orientSeg = T.seg([['auto', '自动'], ['portrait', '竖版'], ['landscape', '横版']], 'auto');
    const marginInp = T.input('number', '边距 mm', '10'); marginInp.min = 0; marginInp.max = 60;
    const fitSeg = T.seg([['contain', '完整放入'], ['cover', '填满页面']], 'contain');
    let items = []; // {file, url, w, h}

    const drop = T.fileDrop('image/*', true, async (files) => {
      err.clear();
      for (const file of files) {
        if (!/^image\//.test(file.type)) continue;
        const url = URL.createObjectURL(file);
        try {
          const bmp = await createImageBitmap(file);
          items.push({ file, url, w: bmp.width, h: bmp.height });
          bmp.close && bmp.close();
        } catch (e) { err.show('图片读取失败：' + file.name); }
      }
      paint();
    }, '点击选择图片（可多选），或把图片拖到这里');
    root.appendChild(drop);
    root.appendChild(T.h('div', { class: 'tool-grid', style: 'margin-top:12px' }, [
      T.h('div', { class: 'pane stack' }, [
        T.field('纸张尺寸', paperSel), T.field('方向', orientSeg),
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.field('边距（mm）', marginInp), T.field('适配方式', fitSeg, '「填满页面」会裁掉超出部分'),
      ]),
    ]));
    const makeBtn = T.btn('生成 PDF 并下载', 'btn-primary');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [makeBtn, T.btn('清空', 'btn-ghost btn-sm', () => { items = []; paint(); })]),
      T.h('span', { class: 'hint', text: '每张图片一页，顺序可上下调整' }),
    ]));
    root.appendChild(list);
    root.appendChild(err.el);
    paint();

    function paint() {
      list.innerHTML = '';
      if (!items.length) list.appendChild(T.h('div', { class: 'hint', text: '尚未添加图片' }));
      items.forEach((it, i) => {
        const img = T.h('img', { src: it.url, alt: it.file.name });
        img.style.cssText = 'width:64px;height:64px;object-fit:cover;border-radius:8px;border:1px solid var(--line)';
        const swap = (j) => { if (j < 0 || j >= items.length) return; [items[i], items[j]] = [items[j], items[i]]; paint(); };
        list.appendChild(T.h('div', { class: 'row', style: 'align-items:center;gap:12px' }, [
          img,
          T.h('div', { class: 'stack', style: 'flex:1' }, [
            T.h('div', { text: (i + 1) + '. ' + it.file.name }),
            T.h('div', { class: 'hint', text: it.w + '×' + it.h + ' · ' + T.fmtBytes(it.file.size) }),
          ]),
          T.btn('↑', 'btn-ghost btn-sm', () => swap(i - 1)),
          T.btn('↓', 'btn-ghost btn-sm', () => swap(i + 1)),
          T.btn('删除', 'btn-ghost btn-sm', () => { URL.revokeObjectURL(it.url); items.splice(i, 1); paint(); }),
        ]));
      });
      makeBtn.textContent = '生成 PDF 并下载（' + items.length + ' 页）';
    }

    const runMake = guardBusy(makeBtn, '生成中…');
    makeBtn.onclick = () => runMake(async () => {
      err.clear();
      if (!items.length) { err.show('请先添加至少一张图片'); return; }
      try {
        const { PDFDocument } = ensurePdfLib();
        const doc = await PDFDocument.create();
        const margin = clamp(num(marginInp, 10), 0, 60) * MM;
        for (const it of items) {
          let embedded;
          const bytes = await readBytes(it.file);
          if (it.file.type === 'image/jpeg') embedded = await doc.embedJpg(bytes);
          else if (it.file.type === 'image/png') embedded = await doc.embedPng(bytes);
          else {
            const bmp = await createImageBitmap(it.file);
            const c = document.createElement('canvas');
            c.width = bmp.width; c.height = bmp.height;
            c.getContext('2d').drawImage(bmp, 0, 0);
            embedded = await doc.embedPng(await canvasPngBytes(c));
          }
          let pw, ph;
          if (paperSel.value === 'fit') {
            const scale = Math.min(1, 1190 / Math.max(it.w, it.h));
            pw = it.w * scale + margin * 2; ph = it.h * scale + margin * 2;
          } else {
            [pw, ph] = PAPERS[paperSel.value];
            const landscape = orientSeg.get() === 'landscape' ||
              (orientSeg.get() === 'auto' && it.w > it.h);
            if (landscape) [pw, ph] = [ph, pw];
          }
          const page = doc.addPage([pw, ph]);
          const availW = pw - margin * 2, availH = ph - margin * 2;
          const ratio = fitSeg.get() === 'cover'
            ? Math.max(availW / it.w, availH / it.h)
            : Math.min(availW / it.w, availH / it.h);
          const dw = it.w * ratio, dh = it.h * ratio;
          page.drawImage(embedded, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
        }
        T.download('images.pdf', new Blob([await doc.save()], { type: 'application/pdf' }));
        T.toast('已生成 ' + items.length + ' 页 PDF');
      } catch (e) { err.show(e.message || String(e)); }
    });
  };

  /* ================= 4. pdfwatermark 加水印 ================= */
  window.BOX_TOOLS.pdfwatermark = function (root, T) {
    const textInp = T.input('text', '水印文字', '机密文件 · 请勿外传');
    const sizeInp = T.input('number', '字号 pt', '42'); sizeInp.min = 8; sizeInp.max = 200;
    const opacity = T.input('range'); opacity.min = 5; opacity.max = 90; opacity.value = 22;
    const oLabel = T.h('span', { class: 'hint', text: '不透明度 22%' });
    opacity.addEventListener('input', () => (oLabel.textContent = '不透明度 ' + opacity.value + '%'));
    const angleInp = T.input('number', '旋转角度', '-30'); angleInp.min = -90; angleInp.max = 90;
    const colorInp = T.input('color'); colorInp.value = '#888888';
    const tileCheck = T.checkbox('平铺满整页（关 = 只在页面中央一个）', true);
    const rangeInp = T.input('text', '页码范围，留空 = 全部');
    let cur = null;

    const loader = pdfLoader(root, T, { onLoad: (st) => (cur = st) });
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.field('水印文字', textInp, '支持中文（以图片方式嵌入）'),
        T.field('字号（pt）', sizeInp),
        T.field('颜色', colorInp),
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.field('透明度', T.h('div', { class: 'row' }, [opacity, oLabel])),
        T.field('旋转角度（度）', angleInp),
        T.field('页码范围', rangeInp),
        tileCheck,
      ]),
    ]));
    const applyBtn = T.btn('添加水印并下载', 'btn-primary');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [applyBtn]));
    root.appendChild(loader.err.el);

    const run = guardBusy(applyBtn, '处理中…');
    applyBtn.onclick = () => run(async () => {
      loader.err.clear();
      if (!cur) { loader.err.show('请先选择 PDF 文件'); return; }
      const text = textInp.value.trim();
      if (!text) { loader.err.show('请填写水印文字'); return; }
      try {
        const doc = await openPdfLib(cur.bytes);
        const fontPt = clamp(num(sizeInp, 42), 8, 200);
        const SS = 4; // supersample for crisp text
        const canvas = textToCanvas(text, fontPt * SS, colorInp.value);
        const img = await doc.embedPng(await canvasPngBytes(canvas));
        const w = canvas.width / SS, h = canvas.height / SS;
        const angle = clamp(num(angleInp, -30), -90, 90);
        const alpha = num(opacity, 22) / 100;
        const pages = doc.getPages();
        const targets = parsePageRange(rangeInp.value, pages.length);
        for (const idx of targets) {
          const page = pages[idx];
          const { width: pw, height: ph } = page.getSize();
          if (tileCheck.box.checked) {
            const stepX = w * 1.25, stepY = Math.max(h * 3.2, fontPt * 3.4);
            for (let y = stepY / 2; y < ph + stepY; y += stepY)
              for (let x = stepX / 2 - ((Math.round(y / stepY) % 2) * stepX) / 2; x < pw + stepX; x += stepX)
                drawImageCentered(page, img, x, y, w, h, angle, alpha);
          } else {
            drawImageCentered(page, img, pw / 2, ph / 2, w, h, angle, alpha);
          }
        }
        T.download(baseName(cur.file.name) + '-watermark.pdf',
          new Blob([await doc.save()], { type: 'application/pdf' }));
        T.toast('已为 ' + targets.length + ' 页添加水印');
      } catch (e) { loader.err.show(e.message || String(e)); }
    });
  };

  /* ================= 5. pdfpagenum 加页码 ================= */
  window.BOX_TOOLS.pdfpagenum = function (root, T) {
    const fmtSel = T.select([
      ['{n}', '1'], ['第 {n} 页', '第 1 页'], ['{n} / {total}', '1 / 10'],
      ['- {n} -', '- 1 -'], ['Page {n} of {total}', 'Page 1 of 10'],
    ], '{n} / {total}');
    const posSeg = T.seg([
      ['bottom-center', '底部居中'], ['bottom-right', '底部右侧'], ['bottom-left', '底部左侧'],
      ['top-center', '顶部居中'], ['top-right', '顶部右侧'], ['top-left', '顶部左侧'],
    ], 'bottom-center');
    const startInp = T.input('number', '起始数字', '1'); startInp.min = 0;
    const sizeInp = T.input('number', '字号 pt', '11'); sizeInp.min = 6; sizeInp.max = 48;
    const marginInp = T.input('number', '距边 mm', '12'); marginInp.min = 2; marginInp.max = 60;
    const skipFirst = T.checkbox('跳过第一页（封面不编号）', false);
    const rangeInp = T.input('text', '页码范围，留空 = 全部');
    let cur = null;

    const loader = pdfLoader(root, T, { onLoad: (st) => (cur = st) });
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.field('页码格式', fmtSel), T.field('位置', posSeg), skipFirst,
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.field('起始数字', startInp), T.field('字号（pt）', sizeInp),
        T.field('距页面边缘（mm）', marginInp), T.field('页码范围', rangeInp),
      ]),
    ]));
    const applyBtn = T.btn('添加页码并下载', 'btn-primary');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [applyBtn]));
    root.appendChild(loader.err.el);

    const run = guardBusy(applyBtn, '处理中…');
    applyBtn.onclick = () => run(async () => {
      loader.err.clear();
      if (!cur) { loader.err.show('请先选择 PDF 文件'); return; }
      try {
        const { StandardFonts, rgb } = ensurePdfLib();
        const doc = await openPdfLib(cur.bytes);
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const pages = doc.getPages();
        const targets = parsePageRange(rangeInp.value, pages.length)
          .filter((i) => !(skipFirst.box.checked && i === 0));
        if (!targets.length) { loader.err.show('没有需要编号的页面'); return; }
        const size = clamp(num(sizeInp, 11), 6, 48);
        const margin = clamp(num(marginInp, 12), 2, 60) * MM;
        const start = Math.max(0, Math.round(num(startInp, 1)));
        const pos = posSeg.get();
        let counter = 0;
        for (const idx of targets) {
          const page = pages[idx];
          const { width: pw, height: ph } = page.getSize();
          const label = fmtSel.value
            .replace('{n}', String(start + counter))
            .replace('{total}', String(start + targets.length - 1));
          counter++;
          const cy = pos.startsWith('top') ? ph - margin : margin;
          if (/^[\x20-\x7e]*$/.test(label)) {
            const tw = font.widthOfTextAtSize(label, size);
            const x = pos.endsWith('left') ? margin
              : pos.endsWith('right') ? pw - margin - tw : (pw - tw) / 2;
            page.drawText(label, { x, y: cy - size / 2, size, font, color: rgb(0.25, 0.25, 0.25) });
          } else {
            const SS = 4;
            const canvas = textToCanvas(label, size * SS, '#404040');
            const img = await doc.embedPng(await canvasPngBytes(canvas));
            const w = canvas.width / SS, h = canvas.height / SS;
            const cx = pos.endsWith('left') ? margin + w / 2
              : pos.endsWith('right') ? pw - margin - w / 2 : pw / 2;
            drawImageCentered(page, img, cx, cy, w, h, 0, 1);
          }
        }
        T.download(baseName(cur.file.name) + '-pagenum.pdf',
          new Blob([await doc.save()], { type: 'application/pdf' }));
        T.toast('已为 ' + targets.length + ' 页添加页码');
      } catch (e) { loader.err.show(e.message || String(e)); }
    });
  };

  /* ================= 6. pdfmeta 元数据 ================= */
  window.BOX_TOOLS.pdfmeta = function (root, T) {
    const fields = {};
    const mk = (key, label, ph) => {
      fields[key] = T.input('text', ph || '');
      return T.field(label, fields[key]);
    };
    const infoBox = T.h('div', { class: 'stack' });
    let cur = null;

    const loader = pdfLoader(root, T, {
      hint: '选择 PDF 后读取现有元数据，可修改后另存',
      onLoad: async (st) => {
        cur = st;
        const doc = await openPdfLib(st.bytes);
        fields.title.value = doc.getTitle() || '';
        fields.author.value = doc.getAuthor() || '';
        fields.subject.value = doc.getSubject() || '';
        fields.keywords.value = doc.getKeywords() || '';
        fields.creator.value = doc.getCreator() || '';
        fields.producer.value = doc.getProducer() || '';
        const fmtDate = (d) => (d ? d.toLocaleString('zh-CN') : '（无）');
        const first = doc.getPage(0).getSize();
        infoBox.innerHTML = '';
        infoBox.appendChild(T.statGrid([
          [doc.getPageCount(), '页数'],
          [T.fmtBytes(st.file.size), '文件大小'],
          [Math.round(first.width / MM) + '×' + Math.round(first.height / MM) + ' mm', '第一页尺寸'],
        ]));
        infoBox.appendChild(T.kvTable([
          ['创建时间', fmtDate(doc.getCreationDate())],
          ['修改时间', fmtDate(doc.getModificationDate())],
          ['PDF 版本', '1.' + (doc.context.header ? String(doc.context.header).slice(-1) : '7')],
        ]));
      },
    });
    root.appendChild(infoBox);
    root.appendChild(T.h('div', { class: 'tool-grid', style: 'margin-top:12px' }, [
      T.h('div', { class: 'pane stack' }, [
        mk('title', '标题', '文档标题'), mk('author', '作者', '作者姓名'),
        mk('subject', '主题', '文档主题'),
      ]),
      T.h('div', { class: 'pane stack' }, [
        mk('keywords', '关键词', '多个关键词用逗号分隔'),
        mk('creator', '创建程序（Creator）'), mk('producer', '生成程序（Producer）'),
      ]),
    ]));
    const saveBtn = T.btn('保存修改并下载', 'btn-primary');
    const clearBtn = T.btn('清空全部元数据并下载', 'btn-ghost');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [saveBtn, clearBtn]),
    ]));
    root.appendChild(loader.err.el);

    async function save(clearAll) {
      loader.err.clear();
      if (!cur) { loader.err.show('请先选择 PDF 文件'); return; }
      try {
        const doc = await openPdfLib(cur.bytes);
        if (clearAll) {
          doc.setTitle(''); doc.setAuthor(''); doc.setSubject('');
          doc.setKeywords([]); doc.setCreator(''); doc.setProducer('');
        } else {
          doc.setTitle(fields.title.value.trim());
          doc.setAuthor(fields.author.value.trim());
          doc.setSubject(fields.subject.value.trim());
          doc.setKeywords(fields.keywords.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean));
          doc.setCreator(fields.creator.value.trim());
          doc.setProducer(fields.producer.value.trim());
        }
        doc.setModificationDate(new Date());
        T.download(baseName(cur.file.name) + (clearAll ? '-clean.pdf' : '-meta.pdf'),
          new Blob([await doc.save()], { type: 'application/pdf' }));
        T.toast(clearAll ? '已清空元数据' : '元数据已更新');
      } catch (e) { loader.err.show(e.message || String(e)); }
    }
    const runSave = guardBusy(saveBtn, '保存中…');
    const runClear = guardBusy(clearBtn, '处理中…');
    saveBtn.onclick = () => runSave(() => save(false));
    clearBtn.onclick = () => runClear(() => save(true));
  };

  /* ================= 7. pdfcrop 裁剪 / 统一尺寸 ================= */
  window.BOX_TOOLS.pdfcrop = function (root, T) {
    const modeSeg = T.seg([['crop', '按边距裁剪'], ['resize', '统一为纸张尺寸']], 'crop');
    const mkMm = (label, v) => {
      const el = T.input('number', 'mm', String(v)); el.min = 0; el.max = 200;
      return { el, node: T.field(label, el) };
    };
    const top = mkMm('上边裁掉（mm）', 10), bottom = mkMm('下边裁掉（mm）', 10);
    const left = mkMm('左边裁掉（mm）', 10), right = mkMm('右边裁掉（mm）', 10);
    const paperSel = T.select([['A4', 'A4'], ['A3', 'A3'], ['A5', 'A5'], ['Letter', 'Letter']], 'A4');
    const orientSeg = T.seg([['auto', '跟随原页'], ['portrait', '竖版'], ['landscape', '横版']], 'auto');
    const rangeInp = T.input('text', '页码范围，留空 = 全部');
    const sizeInfo = T.h('div', { class: 'hint' });
    const cropPane = T.h('div', { class: 'pane stack' }, [top.node, bottom.node, left.node, right.node]);
    const resizePane = T.h('div', { class: 'pane stack' }, [
      T.field('目标纸张', paperSel), T.field('方向', orientSeg),
      T.h('div', { class: 'hint', text: '页面内容等比缩放居中放入新纸张（矢量内容不栅格化）' }),
    ]);
    resizePane.style.display = 'none';
    modeSeg.addEventListener('click', () => {
      const crop = modeSeg.get() === 'crop';
      cropPane.style.display = crop ? '' : 'none';
      resizePane.style.display = crop ? 'none' : '';
    });
    let cur = null;

    const loader = pdfLoader(root, T, {
      onLoad: async (st) => {
        cur = st;
        const doc = await openPdfLib(st.bytes);
        const sizes = doc.getPages().map((p) => p.getSize());
        const uniq = [...new Set(sizes.map((s) =>
          Math.round(s.width / MM) + '×' + Math.round(s.height / MM) + ' mm'))];
        sizeInfo.textContent = '现有页面尺寸：' + uniq.join('、');
      },
    });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [modeSeg, sizeInfo]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      cropPane, resizePane,
      T.h('div', { class: 'pane stack' }, [T.field('页码范围', rangeInp)]),
    ]));
    const applyBtn = T.btn('处理并下载', 'btn-primary');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [applyBtn]));
    root.appendChild(loader.err.el);

    const run = guardBusy(applyBtn, '处理中…');
    applyBtn.onclick = () => run(async () => {
      loader.err.clear();
      if (!cur) { loader.err.show('请先选择 PDF 文件'); return; }
      try {
        const { PDFDocument } = ensurePdfLib();
        const targets = parsePageRange(rangeInp.value, cur.pages);
        if (modeSeg.get() === 'crop') {
          const doc = await openPdfLib(cur.bytes);
          const t = num(top.el, 0) * MM, b = num(bottom.el, 0) * MM;
          const l = num(left.el, 0) * MM, r = num(right.el, 0) * MM;
          for (const idx of targets) {
            const page = doc.getPage(idx);
            const { width: pw, height: ph } = page.getSize();
            const w = pw - l - r, h = ph - t - b;
            if (w < 36 || h < 36) throw new Error('裁剪量过大：第 ' + (idx + 1) + ' 页裁完只剩 ' +
              Math.round(w / MM) + '×' + Math.round(h / MM) + ' mm');
            page.setCropBox(l, b, w, h);
            page.setMediaBox(l, b, w, h);
          }
          T.download(baseName(cur.file.name) + '-cropped.pdf',
            new Blob([await doc.save()], { type: 'application/pdf' }));
          T.toast('已裁剪 ' + targets.length + ' 页');
        } else {
          const src = await openPdfLib(cur.bytes);
          const out = await PDFDocument.create();
          const embedded = await out.embedPdf(cur.bytes, targets);
          embedded.forEach((ep, k) => {
            let [pw, ph] = PAPERS[paperSel.value];
            const landscape = orientSeg.get() === 'landscape' ||
              (orientSeg.get() === 'auto' && ep.width > ep.height);
            if (landscape) [pw, ph] = [ph, pw];
            const page = out.addPage([pw, ph]);
            const scale = Math.min(pw / ep.width, ph / ep.height);
            const dw = ep.width * scale, dh = ep.height * scale;
            page.drawPage(ep, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
          });
          T.download(baseName(cur.file.name) + '-' + paperSel.value + '.pdf',
            new Blob([await out.save()], { type: 'application/pdf' }));
          T.toast('已统一为 ' + paperSel.value + '（' + targets.length + ' 页）');
        }
      } catch (e) { loader.err.show(e.message || String(e)); }
    });
  };

  /* ================= 8. pdfsign 签名 ================= */
  window.BOX_TOOLS.pdfsign = function (root, T) {
    const pad = document.createElement('canvas');
    pad.width = 640; pad.height = 220;
    pad.className = 'tool-canvas';
    pad.style.cssText = 'width:100%;max-width:640px;touch-action:none;cursor:crosshair;background:#fff';
    const padCtx = pad.getContext('2d');
    padCtx.lineCap = 'round'; padCtx.lineJoin = 'round';
    let drawing = false, hasInk = false, last = null;
    const penColor = T.input('color'); penColor.value = '#1a1a8c';
    const penWidth = T.select([['2', '细'], ['3.5', '中'], ['6', '粗']], '3.5');
    const pos = (e) => {
      const r = pad.getBoundingClientRect();
      return { x: (e.clientX - r.left) * pad.width / r.width, y: (e.clientY - r.top) * pad.height / r.height };
    };
    pad.addEventListener('pointerdown', (e) => {
      drawing = true; last = pos(e); pad.setPointerCapture(e.pointerId);
      padCtx.fillStyle = penColor.value;
      padCtx.beginPath(); padCtx.arc(last.x, last.y, parseFloat(penWidth.value) / 2, 0, 7); padCtx.fill();
      hasInk = true;
    });
    pad.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = pos(e);
      padCtx.strokeStyle = penColor.value;
      padCtx.lineWidth = parseFloat(penWidth.value);
      padCtx.beginPath(); padCtx.moveTo(last.x, last.y); padCtx.lineTo(p.x, p.y); padCtx.stroke();
      last = p;
    });
    ['pointerup', 'pointercancel'].forEach((ev) => pad.addEventListener(ev, () => (drawing = false)));

    const nameInp = T.input('text', '或输入姓名生成文字签名，如：张三');
    const sigImgState = { canvas: null };
    const sigDrop = T.fileDrop('image/*', false, async (files) => {
      const bmp = await createImageBitmap(files[0]);
      const c = document.createElement('canvas');
      c.width = bmp.width; c.height = bmp.height;
      c.getContext('2d').drawImage(bmp, 0, 0);
      sigImgState.canvas = c;
      T.toast('已载入签名图片：' + files[0].name);
    }, '或上传签名图片（PNG 透明底最佳）');

    const previewWrap = T.h('div', { style: 'position:relative;display:inline-block;max-width:100%' });
    const marker = T.h('div', {
      style: 'position:absolute;border:2px dashed #d43d2a;background:rgba(212,61,42,.12);' +
        'transform:translate(-50%,-50%);pointer-events:none;display:none',
    });
    const pageInp = T.input('number', '页码', '1'); pageInp.min = 1;
    const widthPct = T.input('range'); widthPct.min = 8; widthPct.max = 60; widthPct.value = 24;
    const wLabel = T.h('span', { class: 'hint', text: '签名宽度占页宽 24%' });
    const allPages = T.checkbox('签名放到每一页的相同位置', false);
    let cur = null, clickFrac = null, previewCanvas = null;

    function paintMarker() {
      if (!clickFrac || !previewCanvas) { marker.style.display = 'none'; return; }
      const r = previewCanvas.getBoundingClientRect();
      const w = r.width * num(widthPct, 24) / 100;
      marker.style.display = '';
      marker.style.left = clickFrac.x * r.width + 'px';
      marker.style.top = clickFrac.y * r.height + 'px';
      marker.style.width = w + 'px';
      marker.style.height = (w * 0.34) + 'px';
    }
    widthPct.addEventListener('input', () => {
      wLabel.textContent = '签名宽度占页宽 ' + widthPct.value + '%';
      paintMarker();
    });

    async function showPreview() {
      if (!cur) return;
      const pageNo = clamp(Math.round(num(pageInp, 1)), 1, cur.pages);
      pageInp.value = pageNo;
      previewCanvas = await renderPageCanvas(cur.doc, pageNo, 1.4);
      previewCanvas.className = 'tool-canvas';
      previewCanvas.style.cssText = 'max-width:100%;height:auto;cursor:crosshair';
      previewCanvas.title = '点击页面选择签名位置';
      previewCanvas.addEventListener('click', (e) => {
        const r = previewCanvas.getBoundingClientRect();
        clickFrac = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
        paintMarker();
      });
      previewWrap.innerHTML = '';
      previewWrap.appendChild(previewCanvas);
      previewWrap.appendChild(marker);
      paintMarker();
    }
    pageInp.addEventListener('change', showPreview);

    const loader = pdfLoader(root, T, {
      onLoad: async (st) => { cur = st; clickFrac = null; await showPreview(); },
    });
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '手写签名（鼠标 / 触屏绘制）' }),
        pad,
        T.h('div', { class: 'row wrap' }, [
          T.field('笔色', penColor), T.field('粗细', penWidth),
          T.btn('清除重写', 'btn-ghost btn-sm', () => {
            padCtx.clearRect(0, 0, pad.width, pad.height); hasInk = false;
          }),
        ]),
        T.field('文字签名', nameInp, '填了姓名则优先用文字签名（楷体）'),
        sigDrop,
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '放置位置（点击预览图定位）' }),
        previewWrap,
        T.h('div', { class: 'row wrap' }, [
          T.field('签名页码', pageInp),
          T.field('签名大小', T.h('div', { class: 'row' }, [widthPct, wLabel])),
        ]),
        allPages,
      ]),
    ]));
    const applyBtn = T.btn('签署并下载 PDF', 'btn-primary');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [applyBtn]));
    root.appendChild(loader.err.el);

    function signatureCanvas() {
      const name = nameInp.value.trim();
      if (name) return textToCanvas(name, 120, penColor.value, '"KaiTi","STKaiti","PingFang SC",serif');
      if (sigImgState.canvas) return sigImgState.canvas;
      if (hasInk) {
        // trim empty margins of the pad
        const data = padCtx.getImageData(0, 0, pad.width, pad.height).data;
        let minX = pad.width, minY = pad.height, maxX = 0, maxY = 0;
        for (let y = 0; y < pad.height; y++) for (let x = 0; x < pad.width; x++) {
          if (data[(y * pad.width + x) * 4 + 3] > 10) {
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
          }
        }
        const c = document.createElement('canvas');
        c.width = Math.max(2, maxX - minX + 9); c.height = Math.max(2, maxY - minY + 9);
        c.getContext('2d').drawImage(pad, minX - 4, minY - 4, c.width, c.height, 0, 0, c.width, c.height);
        return c;
      }
      return null;
    }

    const run = guardBusy(applyBtn, '签署中…');
    applyBtn.onclick = () => run(async () => {
      loader.err.clear();
      if (!cur) { loader.err.show('请先选择 PDF 文件'); return; }
      const sig = signatureCanvas();
      if (!sig) { loader.err.show('请先手写签名、输入姓名或上传签名图片'); return; }
      if (!clickFrac) { loader.err.show('请先在右侧预览图上点击选择签名位置'); return; }
      try {
        const doc = await openPdfLib(cur.bytes);
        const img = await doc.embedPng(await canvasPngBytes(sig));
        const pageNo = clamp(Math.round(num(pageInp, 1)), 1, cur.pages);
        const targets = allPages.box.checked
          ? doc.getPages().map((_, i) => i) : [pageNo - 1];
        for (const idx of targets) {
          const page = doc.getPage(idx);
          const { width: pw, height: ph } = page.getSize();
          const w = pw * num(widthPct, 24) / 100;
          const h = w * sig.height / sig.width;
          drawImageCentered(page, img, clickFrac.x * pw, (1 - clickFrac.y) * ph, w, h, 0, 1);
        }
        T.download(baseName(cur.file.name) + '-signed.pdf',
          new Blob([await doc.save()], { type: 'application/pdf' }));
        T.toast('已签署 ' + targets.length + ' 页');
      } catch (e) { loader.err.show(e.message || String(e)); }
    });
  };

  /* ================= 9. pdftext 转文本 ================= */
  window.BOX_TOOLS.pdftext = function (root, T) {
    const out = T.textarea('提取出的文字会显示在这里…', 16);
    out.readOnly = true;
    const stats = T.h('span', { class: 'hint' });
    const sepCheck = T.checkbox('分页分隔（插入「—— 第 N 页 ——」）', true);
    const rangeInp = T.input('text', '页码范围，留空 = 全部');
    const prog = progressBar();
    let cur = null;

    const extractBtn = T.btn('提取文字', 'btn-primary');
    const loader = pdfLoader(root, T, {
      hint: '逐页提取文字层；扫描版 PDF（图片）没有文字层，提取结果会为空',
      onLoad: (st) => { cur = st; out.value = ''; stats.textContent = ''; },
    });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        extractBtn, sepCheck,
        T.copyBtn(() => out.value, '复制全部'),
        T.btn('下载 TXT', 'btn-ghost btn-sm', () =>
          out.value ? T.download(baseName(cur && cur.file.name) + '.txt', out.value)
            : T.toast('还没有提取结果')),
      ]),
      stats,
    ]));
    root.appendChild(T.field('页码范围', rangeInp));
    root.appendChild(prog.el);
    root.appendChild(out);
    root.appendChild(loader.err.el);

    const run = guardBusy(extractBtn, '提取中…');
    extractBtn.onclick = () => run(async () => {
      loader.err.clear();
      if (!cur) { loader.err.show('请先选择 PDF 文件'); return; }
      try {
        const pages = parsePageRange(rangeInp.value, cur.pages);
        const chunks = [];
        let totalChars = 0;
        for (let k = 0; k < pages.length; k++) {
          const page = await cur.doc.getPage(pages[k] + 1);
          const tc = await page.getTextContent();
          let text = '', lastY = null;
          for (const item of tc.items) {
            if (!('str' in item)) continue;
            const y = Math.round(item.transform[5]);
            if (lastY !== null && Math.abs(y - lastY) > 2 && !text.endsWith('\n')) text += '\n';
            text += item.str;
            if (item.hasEOL) text += '\n';
            lastY = y;
          }
          text = text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
          totalChars += text.replace(/\s/g, '').length;
          chunks.push(sepCheck.box.checked ? '—— 第 ' + (pages[k] + 1) + ' 页 ——\n' + text : text);
          prog.set((k + 1) / pages.length);
          if (k % 10 === 9) await sleep(0);
        }
        prog.hide();
        out.value = chunks.join('\n\n');
        stats.textContent = '共 ' + pages.length + ' 页 · ' + totalChars + ' 字（不含空白）';
        if (!totalChars)
          loader.err.show('没有提取到文字：这可能是扫描版/图片版 PDF，没有文字层（需要 OCR 才能识别）');
        else T.toast('提取完成');
      } catch (e) { prog.hide(); loader.err.show(e.message || String(e)); }
    });
  };

  /* ================= 10. pdfcompress 压缩 ================= */
  window.BOX_TOOLS.pdfcompress = function (root, T) {
    const modeSeg = T.seg([['rebuild', '图片重建（压缩率高）'], ['meta', '仅清理元数据（保留文字层）']], 'rebuild');
    const scaleSel = T.select([
      ['1', '1×（72 DPI，屏幕阅读）'], ['1.5', '1.5×（108 DPI）'],
      ['2', '2×（144 DPI，推荐）'], ['2.5', '2.5×（180 DPI）'],
    ], '1.5');
    const quality = T.input('range'); quality.min = 30; quality.max = 95; quality.value = 72;
    const qLabel = T.h('span', { class: 'hint', text: 'JPEG 质量 72' });
    quality.addEventListener('input', () => (qLabel.textContent = 'JPEG 质量 ' + quality.value));
    const grayCheck = T.checkbox('转灰度（扫描件可再小很多）', false);
    const result = T.h('div', { class: 'stack' });
    const prog = progressBar();
    let cur = null;

    const loader = pdfLoader(root, T, {
      onLoad: (st) => { cur = st; result.innerHTML = ''; },
    });
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.field('压缩方式', modeSeg),
        T.h('div', { class: 'hint', text: '图片重建：每页渲染成 JPEG 重新组装，体积最小，但文字层、链接、表单会丢失，文字不可再选中复制。' }),
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.field('渲染倍率', scaleSel),
        T.field('图片质量', T.h('div', { class: 'row' }, [quality, qLabel])),
        grayCheck,
      ]),
    ]));
    const goBtn = T.btn('开始压缩并下载', 'btn-primary');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [goBtn]));
    root.appendChild(prog.el);
    root.appendChild(result);
    root.appendChild(loader.err.el);

    const run = guardBusy(goBtn, '压缩中…');
    goBtn.onclick = () => run(async () => {
      loader.err.clear();
      if (!cur) { loader.err.show('请先选择 PDF 文件'); return; }
      try {
        const { PDFDocument } = ensurePdfLib();
        let outBytes;
        if (modeSeg.get() === 'meta') {
          const doc = await openPdfLib(cur.bytes);
          doc.setTitle(''); doc.setAuthor(''); doc.setSubject('');
          doc.setKeywords([]); doc.setCreator(''); doc.setProducer('');
          outBytes = await doc.save({ useObjectStreams: true });
        } else {
          const srcLib = await openPdfLib(cur.bytes);
          const out = await PDFDocument.create();
          const scale = parseFloat(scaleSel.value);
          const q = num(quality, 72) / 100;
          for (let i = 0; i < cur.pages; i++) {
            const canvas = await renderPageCanvas(cur.doc, i + 1, scale);
            if (grayCheck.box.checked) {
              const ctx = canvas.getContext('2d');
              const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const d = data.data;
              for (let p = 0; p < d.length; p += 4) {
                const g = (d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114) | 0;
                d[p] = d[p + 1] = d[p + 2] = g;
              }
              ctx.putImageData(data, 0, 0);
            }
            const jpg = new Uint8Array(await (await canvasBlob(canvas, 'image/jpeg', q)).arrayBuffer());
            const img = await out.embedJpg(jpg);
            const { width: pw, height: ph } = srcLib.getPage(i).getSize();
            const page = out.addPage([pw, ph]);
            page.drawImage(img, { x: 0, y: 0, width: pw, height: ph });
            prog.set((i + 1) / cur.pages);
            if (i % 4 === 3) await sleep(0);
          }
          outBytes = await out.save({ useObjectStreams: true });
        }
        prog.hide();
        const before = cur.file.size, after = outBytes.length;
        const pct = before ? Math.round((1 - after / before) * 100) : 0;
        result.innerHTML = '';
        result.appendChild(T.statGrid([
          [T.fmtBytes(before), '压缩前'],
          [T.fmtBytes(after), '压缩后'],
          [(pct >= 0 ? '−' : '+') + Math.abs(pct) + '%', pct >= 0 ? '体积减小' : '体积反而变大'],
        ]));
        if (after >= before)
          result.appendChild(T.h('div', { class: 'hint', text: '提示：压缩后没有变小（原文件可能已高度优化，或倍率/质量设得太高）。可降低倍率与质量再试，或保留原文件。' }));
        T.download(baseName(cur.file.name) + '-compressed.pdf',
          new Blob([outBytes], { type: 'application/pdf' }));
        T.toast('压缩完成');
      } catch (e) { prog.hide(); loader.err.show(e.message || String(e)); }
    });
  };

  /* ================= 11. pdfnup 拼版 ================= */
  window.BOX_TOOLS.pdfnup = function (root, T) {
    const nSeg = T.seg([['2', '2 合 1'], ['4', '4 合 1'], ['6', '6 合 1'], ['9', '9 合 1']], '4');
    const paperSel = T.select([['A4', 'A4'], ['A3', 'A3'], ['Letter', 'Letter']], 'A4');
    const orientSeg = T.seg([['auto', '自动'], ['portrait', '竖版'], ['landscape', '横版']], 'auto');
    const gapInp = T.input('number', '间距 mm', '6'); gapInp.min = 0; gapInp.max = 40;
    const borderCheck = T.checkbox('给每小页加边框（方便裁切对齐）', false);
    let cur = null;

    const loader = pdfLoader(root, T, { onLoad: (st) => (cur = st) });
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.field('拼版方式', nSeg), T.field('纸张', paperSel),
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.field('方向', orientSeg), T.field('页间间距（mm）', gapInp), borderCheck,
      ]),
    ]));
    const goBtn = T.btn('拼版并下载', 'btn-primary');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [goBtn]));
    root.appendChild(loader.err.el);

    const run = guardBusy(goBtn, '拼版中…');
    goBtn.onclick = () => run(async () => {
      loader.err.clear();
      if (!cur) { loader.err.show('请先选择 PDF 文件'); return; }
      try {
        const { PDFDocument, rgb } = ensurePdfLib();
        const n = parseInt(nSeg.get(), 10);
        const grids = { 2: [2, 1], 4: [2, 2], 6: [3, 2], 9: [3, 3] }; // [cols, rows] on landscape-ish
        let [cols, rows] = grids[n];
        const src = await openPdfLib(cur.bytes);
        const firstSize = src.getPage(0).getSize();
        let [pw, ph] = PAPERS[paperSel.value];
        const landscape = orientSeg.get() === 'landscape' ||
          (orientSeg.get() === 'auto' && (n === 2 || n === 6) && firstSize.height >= firstSize.width);
        if (landscape) [pw, ph] = [ph, pw];
        if (ph > pw && cols > rows && n !== 4 && n !== 9) [cols, rows] = [rows, cols];
        const gap = clamp(num(gapInp, 6), 0, 40) * MM;
        const cellW = (pw - gap * (cols + 1)) / cols;
        const cellH = (ph - gap * (rows + 1)) / rows;
        const out = await PDFDocument.create();
        const embedded = await out.embedPdf(cur.bytes);
        for (let start = 0; start < embedded.length; start += n) {
          const page = out.addPage([pw, ph]);
          for (let k = 0; k < n && start + k < embedded.length; k++) {
            const ep = embedded[start + k];
            const col = k % cols, row = Math.floor(k / cols);
            const cellX = gap + col * (cellW + gap);
            const cellY = ph - gap - (row + 1) * cellH - row * gap;
            const scale = Math.min(cellW / ep.width, cellH / ep.height);
            const dw = ep.width * scale, dh = ep.height * scale;
            const x = cellX + (cellW - dw) / 2, y = cellY + (cellH - dh) / 2;
            page.drawPage(ep, { x, y, width: dw, height: dh });
            if (borderCheck.box.checked)
              page.drawRectangle({
                x, y, width: dw, height: dh,
                borderColor: rgb(0.75, 0.75, 0.75), borderWidth: 0.5,
              });
          }
        }
        T.download(baseName(cur.file.name) + '-' + n + 'up.pdf',
          new Blob([await out.save()], { type: 'application/pdf' }));
        T.toast('已拼版：' + cur.pages + ' 页 → ' + Math.ceil(cur.pages / n) + ' 张');
      } catch (e) { loader.err.show(e.message || String(e)); }
    });
  };

  /* ================= 12. pdfview 查看器 ================= */
  window.BOX_TOOLS.pdfview = function (root, T) {
    const stage = T.h('div', {
      style: 'text-align:center;padding:14px;border:1px solid var(--line);border-radius:14px;overflow:auto;max-height:78vh',
      tabindex: '0',
    }, T.h('div', { class: 'hint', text: '选择 PDF 后在这里阅读，支持键盘 ← → 翻页' }));
    const pageInp = T.input('number', '页码', '1'); pageInp.min = 1;
    pageInp.style.width = '76px';
    const pageInfo = T.h('span', { class: 'hint', text: '— / —' });
    const zoomLabel = T.h('span', { class: 'hint', text: '100%' });
    let cur = null, pageNo = 1, zoom = 1, rotation = 0, rendering = false;

    async function show() {
      if (!cur || rendering) return;
      rendering = true;
      try {
        pageNo = clamp(pageNo, 1, cur.pages);
        pageInp.value = pageNo;
        pageInfo.textContent = pageNo + ' / ' + cur.pages;
        const baseScale = Math.min(1.6, (stage.clientWidth - 40) / 595) || 1.2;
        const canvas = await renderPageCanvas(cur.doc, pageNo, baseScale * zoom, rotation);
        canvas.className = 'tool-canvas';
        canvas.style.maxWidth = zoom <= 1 ? '100%' : 'none';
        canvas.style.height = 'auto';
        stage.innerHTML = '';
        stage.appendChild(canvas);
        stage.scrollTop = 0;
        zoomLabel.textContent = Math.round(zoom * 100) + '%';
      } catch (e) { loader.err.show(e.message || String(e)); }
      rendering = false;
    }
    const loader = pdfLoader(root, T, {
      onLoad: async (st) => { cur = st; pageNo = 1; zoom = 1; rotation = 0; await show(); stage.focus(); },
    });
    const prevBtn = T.btn('← 上一页', 'btn-ghost btn-sm', () => { pageNo--; show(); });
    const nextBtn = T.btn('下一页 →', 'btn-ghost btn-sm', () => { pageNo++; show(); });
    pageInp.addEventListener('change', () => { pageNo = Math.round(num(pageInp, 1)); show(); });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        prevBtn, pageInp, pageInfo, nextBtn,
        T.btn('缩小', 'btn-ghost btn-sm', () => { zoom = clamp(zoom / 1.25, 0.4, 4); show(); }),
        zoomLabel,
        T.btn('放大', 'btn-ghost btn-sm', () => { zoom = clamp(zoom * 1.25, 0.4, 4); show(); }),
        T.btn('旋转 90°', 'btn-ghost btn-sm', () => { rotation = (rotation + 90) % 360; show(); }),
        T.btn('下载原文件', 'btn-ghost btn-sm', () => {
          if (cur) T.download(cur.file.name, cur.file);
          else T.toast('请先选择 PDF 文件');
        }),
      ]),
    ]));
    root.appendChild(stage);
    root.appendChild(loader.err.el);
    stage.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { pageNo--; show(); }
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); pageNo++; show(); }
    });
  };

  /* ================= 13. html2pdf HTML/Markdown 转 PDF ================= */
  window.BOX_TOOLS.html2pdf = function (root, T) {
    const typeSeg = T.seg([['md', 'Markdown'], ['html', 'HTML'], ['text', '纯文本']], 'md');
    const paperSel = T.select([['A4', 'A4'], ['Letter', 'Letter'], ['A5', 'A5']], 'A4');
    const marginInp = T.input('number', '页边距 mm', '18'); marginInp.min = 5; marginInp.max = 40;
    const titleInp = T.input('text', '文档标题（用于文件名）', 'document');
    const inp = T.textarea('在这里输入内容…', 14);
    inp.value = '# 项目周报\n\n## 本周进展\n\n- 完成 **PDF 工具盒** 的全部功能\n- 修复了 `workerSrc` 路径问题\n\n> 文件全程在本机浏览器处理，不上传服务器。\n\n## 下周计划\n\n1. 补齐剩余工具\n2. 部署到自己的域名';
    const preview = T.h('iframe', {
      title: '排版预览', sandbox: '',
      style: 'width:100%;height:520px;border:1px solid var(--line);border-radius:12px;background:#fff',
    });

    function bodyHtml() {
      const src = inp.value;
      if (typeSeg.get() === 'html') return src;
      if (typeSeg.get() === 'text')
        return src.split(/\n{2,}/).map((p) => '<p>' + T.esc(p).replace(/\n/g, '<br>') + '</p>').join('\n');
      return mdToHtml(src, T);
    }
    function fullHtml(forPrint) {
      const margin = clamp(num(marginInp, 18), 5, 40);
      return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">' +
        '<title>' + T.esc(titleInp.value.trim() || 'document') + '</title><style>' +
        '@page{size:' + paperSel.value + ';margin:' + margin + 'mm}' +
        'body{margin:0;padding:' + (forPrint ? '0' : margin + 'mm') + ';background:#fff}' +
        DOC_CSS + '</style></head><body>' + bodyHtml() + '</body></html>';
    }
    const refresh = T.debounce(() => { preview.srcdoc = fullHtml(false); }, 250);
    T.onInput([inp, titleInp, marginInp], refresh);
    typeSeg.addEventListener('click', refresh);
    paperSel.addEventListener('change', refresh);

    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [typeSeg, paperSel]),
      T.h('span', { class: 'hint', text: '用浏览器打印引擎排版，点「打印 / 另存 PDF」后在对话框里选「另存为 PDF」' }),
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '输入' }), inp,
        T.field('文档标题', titleInp), T.field('页边距（mm）', marginInp),
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '排版预览' }), preview,
      ]),
    ]));
    const err = T.errorBox();
    const printBtn = T.btn('打印 / 另存为 PDF', 'btn-primary', () => {
      err.clear();
      const w = window.open('', '_blank');
      if (!w) {
        err.show('浏览器拦截了新窗口，请允许本站弹窗后重试；也可以在预览区右键选择「打印」');
        return;
      }
      w.document.open();
      w.document.write(fullHtml(true));
      w.document.close();
      w.focus();
      setTimeout(() => { try { w.print(); } catch (e) { /* user can print manually */ } }, 350);
    });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      printBtn,
      T.btn('下载 HTML 文件', 'btn-ghost btn-sm', () =>
        T.download((titleInp.value.trim() || 'document') + '.html', fullHtml(false), 'text/html;charset=utf-8')),
    ]));
    root.appendChild(err.el);
    refresh();
  };

  /* ================= 14. pdfredact 涂黑脱敏 ================= */
  window.BOX_TOOLS.pdfredact = function (root, T) {
    const stage = T.h('div', {
      style: 'position:relative;display:inline-block;max-width:100%;line-height:0;' +
        'border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#fff',
    }, T.h('div', { class: 'hint', style: 'line-height:1.6;padding:18px', text: '选择 PDF 后，在页面上拖拽画黑框遮住敏感信息' }));
    const pageInp = T.input('number', '页码', '1'); pageInp.min = 1; pageInp.style.width = '76px';
    const pageInfo = T.h('span', { class: 'hint', text: '— / —' });
    const rectInfo = T.h('span', { class: 'hint' });
    const prog = progressBar();
    let cur = null, pageNo = 1;
    let rects = {}; // pageNo -> [{x,y,w,h}] fractions of page (y from top)
    let canvas = null, dragStart = null, draftEl = null;

    const totalRects = () => Object.values(rects).reduce((s, a) => s + a.length, 0);
    function paintRects() {
      stage.querySelectorAll('.redact-rect').forEach((el) => el.remove());
      if (!canvas) return;
      const r = canvas.getBoundingClientRect();
      (rects[pageNo] || []).forEach((rc) => {
        stage.appendChild(T.h('div', {
          class: 'redact-rect',
          style: 'position:absolute;background:#000;left:' + rc.x * r.width + 'px;top:' + rc.y * r.height +
            'px;width:' + rc.w * r.width + 'px;height:' + rc.h * r.height + 'px',
        }));
      });
      rectInfo.textContent = '本页 ' + (rects[pageNo] || []).length + ' 处 · 全部 ' + totalRects() + ' 处';
    }
    async function show() {
      if (!cur) return;
      pageNo = clamp(pageNo, 1, cur.pages);
      pageInp.value = pageNo;
      pageInfo.textContent = pageNo + ' / ' + cur.pages;
      canvas = await renderPageCanvas(cur.doc, pageNo, 1.6);
      canvas.style.cssText = 'max-width:100%;height:auto;cursor:crosshair;touch-action:none';
      stage.innerHTML = '';
      stage.appendChild(canvas);
      const frac = (e) => {
        const r = canvas.getBoundingClientRect();
        return { x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1), r };
      };
      canvas.addEventListener('pointerdown', (e) => {
        dragStart = frac(e);
        canvas.setPointerCapture(e.pointerId);
        draftEl = T.h('div', { style: 'position:absolute;background:rgba(0,0,0,.75);pointer-events:none' });
        stage.appendChild(draftEl);
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!dragStart || !draftEl) return;
        const p = frac(e);
        draftEl.style.left = Math.min(dragStart.x, p.x) * p.r.width + 'px';
        draftEl.style.top = Math.min(dragStart.y, p.y) * p.r.height + 'px';
        draftEl.style.width = Math.abs(p.x - dragStart.x) * p.r.width + 'px';
        draftEl.style.height = Math.abs(p.y - dragStart.y) * p.r.height + 'px';
      });
      canvas.addEventListener('pointerup', (e) => {
        if (!dragStart) return;
        const p = frac(e);
        const rc = {
          x: Math.min(dragStart.x, p.x), y: Math.min(dragStart.y, p.y),
          w: Math.abs(p.x - dragStart.x), h: Math.abs(p.y - dragStart.y),
        };
        dragStart = null;
        if (draftEl) { draftEl.remove(); draftEl = null; }
        if (rc.w > 0.004 && rc.h > 0.004) {
          (rects[pageNo] = rects[pageNo] || []).push(rc);
          paintRects();
        }
      });
      requestAnimationFrame(paintRects);
    }
    pageInp.addEventListener('change', () => { pageNo = Math.round(num(pageInp, 1)); show(); });
    window.addEventListener('resize', paintRects);

    const loader = pdfLoader(root, T, {
      hint: '导出为纯图片 PDF：文字层、链接、表单与元数据全部移除，黑框下内容无法还原',
      onLoad: async (st) => { cur = st; pageNo = 1; rects = {}; await show(); },
    });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('← 上一页', 'btn-ghost btn-sm', () => { pageNo--; show(); }),
        pageInp, pageInfo,
        T.btn('下一页 →', 'btn-ghost btn-sm', () => { pageNo++; show(); }),
        T.btn('撤销本页最后一处', 'btn-ghost btn-sm', () => { (rects[pageNo] || []).pop(); paintRects(); }),
        T.btn('清空本页', 'btn-ghost btn-sm', () => { rects[pageNo] = []; paintRects(); }),
      ]),
      rectInfo,
    ]));
    root.appendChild(T.h('div', { style: 'text-align:center' }, [stage]));
    const exportBtn = T.btn('导出脱敏 PDF', 'btn-primary');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      exportBtn,
      T.h('span', { class: 'hint', text: '逐页涂黑后导出；未涂黑的页也会转成图片' }),
    ]));
    root.appendChild(prog.el);
    root.appendChild(loader.err.el);

    const run = guardBusy(exportBtn, '导出中…');
    exportBtn.onclick = () => run(async () => {
      loader.err.clear();
      if (!cur) { loader.err.show('请先选择 PDF 文件'); return; }
      if (!totalRects()) { loader.err.show('还没有画任何黑框，请先在页面上拖拽涂黑敏感区域'); return; }
      try {
        const { PDFDocument } = ensurePdfLib();
        const srcLib = await openPdfLib(cur.bytes);
        const out = await PDFDocument.create();
        for (let i = 1; i <= cur.pages; i++) {
          const c = await renderPageCanvas(cur.doc, i, 2);
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#000';
          (rects[i] || []).forEach((rc) =>
            ctx.fillRect(rc.x * c.width, rc.y * c.height, rc.w * c.width, rc.h * c.height));
          const jpg = new Uint8Array(await (await canvasBlob(c, 'image/jpeg', 0.88)).arrayBuffer());
          const img = await out.embedJpg(jpg);
          const { width: pw, height: ph } = srcLib.getPage(i - 1).getSize();
          const page = out.addPage([pw, ph]);
          page.drawImage(img, { x: 0, y: 0, width: pw, height: ph });
          prog.set(i / cur.pages);
          if (i % 4 === 0) await sleep(0);
        }
        prog.hide();
        T.download(baseName(cur.file.name) + '-redacted.pdf',
          new Blob([await out.save()], { type: 'application/pdf' }));
        T.toast('已导出脱敏版（共涂黑 ' + totalRects() + ' 处）');
      } catch (e) { prog.hide(); loader.err.show(e.message || String(e)); }
    });
  };

  /* ================= 15. pdfform 表单填写 ================= */
  window.BOX_TOOLS.pdfform = function (root, T) {
    const formBox = T.h('div', { class: 'stack' },
      T.h('div', { class: 'hint', text: '选择带可交互表单的 PDF 后，这里会列出全部字段' }));
    const flattenCheck = T.checkbox('扁平化（填写后字段变为普通文字，不可再改）', false);
    let cur = null, controls = []; // {field, type, get()}

    const loader = pdfLoader(root, T, {
      needJs: false,
      hint: '读取 AcroForm 表单字段：文本、下拉、单选、复选框',
      onLoad: async (st) => {
        cur = st;
        controls = [];
        formBox.innerHTML = '';
        const doc = await openPdfLib(st.bytes);
        cur.pages = doc.getPageCount();
        const fields = doc.getForm().getFields();
        if (!fields.length) {
          formBox.appendChild(T.h('div', { class: 'hint', text: '这个 PDF 没有可交互表单字段（可能是普通文档或扫描件）。' }));
          return;
        }
        const { PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup, PDFOptionList } = ensurePdfLib();
        fields.forEach((f) => {
          const name = f.getName();
          if (f instanceof PDFTextField) {
            const el = T.input('text', name, f.getText() || '');
            controls.push({ name, kind: 'text', get: () => el.value });
            formBox.appendChild(T.field(name, el));
          } else if (f instanceof PDFCheckBox) {
            const el = T.checkbox(name, f.isChecked());
            controls.push({ name, kind: 'check', get: () => el.box.checked });
            formBox.appendChild(el);
          } else if (f instanceof PDFDropdown || f instanceof PDFOptionList) {
            const opts = f.getOptions();
            const sel = T.select(opts.map((o) => [o, o]), (f.getSelected() || [])[0]);
            controls.push({ name, kind: 'select', get: () => sel.value });
            formBox.appendChild(T.field(name, sel));
          } else if (f instanceof PDFRadioGroup) {
            const opts = f.getOptions();
            const seg = T.seg(opts.map((o) => [o, o]), f.getSelected() || opts[0]);
            controls.push({ name, kind: 'radio', get: () => seg.get() });
            formBox.appendChild(T.field(name, seg));
          } else {
            formBox.appendChild(T.h('div', { class: 'hint', text: '字段「' + name + '」类型为 ' + f.constructor.name + '，暂不支持编辑，导出时原样保留' }));
          }
        });
        formBox.prepend(T.h('div', { class: 'hint', text: '共 ' + fields.length + ' 个字段，可编辑 ' + controls.length + ' 个' }));
      },
    });
    root.appendChild(formBox);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [flattenCheck]));
    const saveBtn = T.btn('填写完成，导出 PDF', 'btn-primary');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [saveBtn]));
    root.appendChild(loader.err.el);

    const run = guardBusy(saveBtn, '导出中…');
    saveBtn.onclick = () => run(async () => {
      loader.err.clear();
      if (!cur) { loader.err.show('请先选择 PDF 文件'); return; }
      if (!controls.length) { loader.err.show('没有可填写的字段'); return; }
      try {
        const doc = await openPdfLib(cur.bytes);
        const form = doc.getForm();
        for (const c of controls) {
          try {
            if (c.kind === 'text') form.getTextField(c.name).setText(c.get());
            else if (c.kind === 'check') {
              const box = form.getCheckBox(c.name);
              if (c.get()) box.check(); else box.uncheck();
            } else if (c.kind === 'select') {
              try { form.getDropdown(c.name).select(c.get()); }
              catch (e) { form.getOptionList(c.name).select(c.get()); }
            } else if (c.kind === 'radio') form.getRadioGroup(c.name).select(c.get());
          } catch (e) { /* 单个字段失败不阻塞其余字段 */ }
        }
        let note = '';
        if (flattenCheck.box.checked) {
          try { form.flatten(); }
          catch (e) {
            note = '扁平化失败（字段含中文时标准字体无法绘制），已改为导出可编辑版；建议改用英文/数字填写后再扁平化。';
          }
        }
        T.download(baseName(cur.file.name) + '-filled.pdf',
          new Blob([await doc.save()], { type: 'application/pdf' }));
        if (note) loader.err.show(note); else T.toast('已导出填写版 PDF');
      } catch (e) { loader.err.show(e.message || String(e)); }
    });
  };

  /* ================= 16. longimg Markdown/HTML 转长图 ================= */
  window.BOX_TOOLS.longimg = function (root, T) {
    const typeSeg = T.seg([['md', 'Markdown'], ['html', 'HTML'], ['text', '纯文本']], 'md');
    const widthInp = T.input('number', '图片宽度 px', '800'); widthInp.min = 320; widthInp.max = 1600;
    const scaleSel = T.select([['1', '1×'], ['2', '2×（清晰）'], ['3', '3×（超清）']], '2');
    const themeSeg = T.seg([['light', '浅色'], ['dark', '深色']], 'light');
    const segInp = T.input('number', '分段高度 px，0 = 不分段', '0'); segInp.min = 0;
    const inp = T.textarea('在这里输入内容…', 12);
    inp.value = '# 工具盒使用指南\n\n把 **Markdown** 排版成长图，方便发到群里或朋友圈。\n\n## 特点\n\n- 文件只在本机浏览器处理\n- 支持深浅两种主题\n- 超长内容可按高度分段导出 ZIP\n\n> 宽度 800px、2 倍率是分享图的好选择。';
    const preview = T.h('div', { style: 'margin:0 auto;box-shadow:0 2px 18px rgba(0,0,0,.14);border-radius:6px;overflow:hidden' });
    const err = T.errorBox();
    const prog = progressBar();

    function bodyHtml() {
      if (typeSeg.get() === 'html') return inp.value;
      if (typeSeg.get() === 'text')
        return inp.value.split(/\n{2,}/).map((p) => '<p>' + T.esc(p).replace(/\n/g, '<br>') + '</p>').join('\n');
      return mdToHtml(inp.value, T);
    }
    function paint() {
      const dark = themeSeg.get() === 'dark';
      const w = clamp(num(widthInp, 800), 320, 1600);
      preview.style.width = w + 'px';
      preview.style.maxWidth = '100%';
      preview.innerHTML =
        '<style>' + DOC_CSS +
        (dark
          ? '.longimg-body{background:#17181a;color:#ececec}.longimg-body code{background:#26282c}' +
            '.longimg-body pre{background:#202226}.longimg-body blockquote{border-color:#444;color:#bbb}' +
            '.longimg-body hr{border-color:#333}.longimg-body a{color:#7db8f0}'
          : '.longimg-body{background:#ffffff}') +
        '</style><div class="longimg-body" style="padding:44px 48px">' + bodyHtml() + '</div>';
    }
    const refresh = T.debounce(paint, 250);
    T.onInput([inp, widthInp], refresh);
    typeSeg.addEventListener('click', refresh);
    themeSeg.addEventListener('click', refresh);

    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.h('div', { class: 'pane-label', text: '输入' }), inp,
      ]),
      T.h('div', { class: 'pane stack' }, [
        T.field('内容类型', typeSeg),
        T.field('图片宽度（px）', widthInp),
        T.field('导出倍率', scaleSel),
        T.field('主题', themeSeg),
        T.field('分段高度（px）', segInp, '填如 2000 可把超长图切成多张打包 ZIP；0 = 整张导出'),
      ]),
    ]));
    const exportBtn = T.btn('生成长图并下载', 'btn-primary');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      exportBtn,
      T.h('span', { class: 'hint', text: '预览即导出效果（按设定宽度渲染）' }),
    ]));
    root.appendChild(prog.el);
    root.appendChild(T.h('div', { style: 'overflow:auto;padding:6px 2px' }, [preview]));
    root.appendChild(err.el);
    paint();

    const run = guardBusy(exportBtn, '生成中…');
    exportBtn.onclick = () => run(async () => {
      err.clear();
      if (!window.html2canvas) { err.show('html2canvas 未加载，请刷新页面重试'); return; }
      if (!inp.value.trim()) { err.show('请先输入内容'); return; }
      try {
        paint();
        await sleep(60);
        const scale = parseFloat(scaleSel.value);
        const canvas = await html2canvas(preview, {
          scale, useCORS: true, logging: false,
          backgroundColor: themeSeg.get() === 'dark' ? '#17181a' : '#ffffff',
        });
        const segH = Math.round(num(segInp, 0));
        if (segH > 0 && canvas.height > segH * scale) {
          if (!window.JSZip) { err.show('JSZip 未加载，无法打包分段图'); return; }
          const zip = new JSZip();
          const step = segH * scale;
          const count = Math.ceil(canvas.height / step);
          for (let i = 0; i < count; i++) {
            const c = document.createElement('canvas');
            c.width = canvas.width;
            c.height = Math.min(step, canvas.height - i * step);
            c.getContext('2d').drawImage(canvas, 0, i * step, canvas.width, c.height, 0, 0, canvas.width, c.height);
            zip.file('longimg-' + String(i + 1).padStart(2, '0') + '.png', await canvasBlob(c, 'image/png'));
            prog.set((i + 1) / count);
          }
          prog.hide();
          T.download('longimg-segments.zip', await zip.generateAsync({ type: 'blob' }));
          T.toast('已分段导出 ' + count + ' 张');
        } else {
          if (canvas.height > 16000)
            err.show('图片高度 ' + canvas.height + 'px 超过部分平台限制，建议填写分段高度后分段导出（本次仍已导出整图）');
          T.download('longimg.png', await canvasBlob(canvas, 'image/png'));
          T.toast('长图已生成：' + canvas.width + '×' + canvas.height);
        }
      } catch (e) { prog.hide(); err.show('生成失败：' + (e.message || String(e))); }
    });
  };
})();
