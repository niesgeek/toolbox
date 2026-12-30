/* cfi.ccwu.cc — v3.8.0 PDF Redactor (toolfk-inspired)
   pdfredact: render PDF pages with pdf.js, drag normalized black boxes, export a flattened image-only PDF via pdf-lib.
   Everything runs locally in the browser; files are never uploaded. */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  function loadPdfJs() {
    if (!window.pdfjsLib) throw new Error('PDF 预览组件尚未加载，请刷新页面重试。');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/assets/vendor/pdf.worker.min.js?v=3.11.174';
    return window.pdfjsLib;
  }

  function loadPdfLib() {
    if (!window.PDFLib) throw new Error('PDF 生成组件尚未加载，请刷新页面重试。');
    return window.PDFLib;
  }

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function baseName(name) { return String(name || 'document').replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]+/g, '_') || 'document'; }

  BT.pdfredact = function (root, ctx) {
    root.innerHTML = `
      <div class="panel pr-panel">
        <div class="drop-zone" id="prZone" tabindex="0" role="button" aria-label="选择或拖入 PDF 文件">
          <input type="file" id="prFile" accept="application/pdf,.pdf" hidden>
          <div class="drop-icon" aria-hidden="true">▮</div>
          <strong>选择或拖入 PDF，逐页框选并涂黑敏感信息</strong>
          <span>拖拽画出黑框 · 导出纯图片 PDF，彻底移除文字层、链接与表单 · 纯本地处理，文件不上传</span>
          <button class="btn btn-primary btn-sm" type="button" id="prPick">选择 PDF</button>
        </div>
        <div class="alert alert-error" id="prError" hidden></div>
        <div id="prWork" hidden class="v27-stack">
          <div class="v27-row pr-meta-row" id="prMeta"></div>
          <div class="pr-toolbar">
            <div class="v27-row pr-nav">
              <button class="btn btn-ghost btn-sm" type="button" id="prPrev">← 上一页</button>
              <button class="btn btn-ghost btn-sm" type="button" id="prNext">下一页 →</button>
              <span class="badge badge-acid" id="prPageLabel">第 1 / 1 页</span>
            </div>
            <div class="opt-bar pr-opts">
              <div class="field opt-field"><label class="field-label" for="prZoom">预览倍率</label><select class="select select-sm" id="prZoom"><option value="1" selected>100%</option><option value="1.25">125%</option><option value="1.5">150%</option></select></div>
              <div class="field opt-field"><label class="field-label" for="prExportScale">导出清晰度</label><select class="select select-sm" id="prExportScale"><option value="1.5" selected>标准 1.5×</option><option value="2">高清 2×</option></select></div>
            </div>
          </div>
          <div class="pr-stage" id="prStage">
            <canvas id="prCanvas" aria-label="PDF 页面预览"></canvas>
            <div class="pr-overlay" id="prOverlay" aria-label="在页面上拖拽画涂黑框">
              <div class="pr-boxes" id="prBoxes"></div>
              <div class="pr-draft" id="prDraft" hidden></div>
            </div>
          </div>
          <div class="pr-legend"><span><i class="pr-legend-dot" aria-hidden="true"></i>在页面上按住鼠标或手指，拖拽框住敏感信息即可涂黑</span><span id="prRects">本页 0 个黑框 · 全部 0 个</span></div>
          <div class="v27-row">
            <button class="btn btn-ghost btn-sm" type="button" id="prUndo">撤销上一个黑框</button>
            <button class="btn btn-ghost btn-sm" type="button" id="prClearPage">清除本页</button>
            <button class="btn btn-ghost btn-sm" type="button" id="prClearAll">清除全部</button>
            <button class="btn btn-ghost btn-sm" type="button" id="prChange">更换 PDF</button>
          </div>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="prExport">导出脱敏 PDF</button>
            <span class="v27-note">导出时每一页都会转成图片并烧录黑框；原 PDF 的文字层、链接、表单与元数据不会保留。</span>
          </div>
          <div class="progress" id="prProgWrap" hidden><i id="prProg"></i></div>
          <div class="v27-note" id="prProgress" hidden></div>
          <div class="result-box" id="prResult" hidden>
            <div class="result-head"><span class="result-title">脱敏 PDF 已生成</span><span class="hint" id="prResultMeta"></span></div>
            <div class="stat-tiles" id="prStats"></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="prAgain">再次下载</button></div>
          </div>
        </div>
      </div>`;

    const err = $('#prError', root), work = $('#prWork', root), zone = $('#prZone', root), fileInput = $('#prFile', root);
    const canvas = $('#prCanvas', root), overlay = $('#prOverlay', root), boxesEl = $('#prBoxes', root), draftEl = $('#prDraft', root);
    const metaEl = $('#prMeta', root), pageLabel = $('#prPageLabel', root), rectsLabel = $('#prRects', root);
    const progWrap = $('#prProgWrap', root), prog = $('#prProg', root), progText = $('#prProgress', root);
    let pdfDoc = null, pageCount = 0, pageNum = 1, fileSize = 0, fileName = 'document';
    let rects = new Map(), busy = false, lastBlob = null, lastName = 'redacted.pdf';
    let renderToken = 0, drag = null;

    function showErr(msg) { err.textContent = msg || ''; err.hidden = !msg; }
    function totalRects() { let n = 0; rects.forEach((arr) => { n += arr.length; }); return n; }

    function reset() {
      renderToken++;
      if (pdfDoc) { try { pdfDoc.destroy(); } catch (_) { /* noop */ } }
      pdfDoc = null; pageCount = 0; pageNum = 1; rects = new Map(); busy = false; drag = null;
      lastBlob = null; work.hidden = true; $('#prResult', root).hidden = true;
      progWrap.hidden = true; progText.hidden = true;
    }

    function renderBoxes() {
      const list = rects.get(pageNum) || [];
      boxesEl.innerHTML = list.map((r) => `<div class="pr-box" style="left:${(r.x * 100).toFixed(3)}%;top:${(r.y * 100).toFixed(3)}%;width:${(r.w * 100).toFixed(3)}%;height:${(r.h * 100).toFixed(3)}%"></div>`).join('');
      rectsLabel.textContent = `本页 ${list.length} 个黑框 · 全部 ${totalRects()} 个`;
    }

    function updateMeta() {
      pageLabel.textContent = `第 ${pageNum} / ${pageCount} 页`;
      $('#prPrev', root).disabled = pageNum <= 1 || busy;
      $('#prNext', root).disabled = pageNum >= pageCount || busy;
      renderBoxes();
    }

    async function renderPage() {
      if (!pdfDoc) return;
      const token = ++renderToken;
      const scale = Number($('#prZoom', root).value) || 1;
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (token !== renderToken) return;
        const vp = page.getViewport({ scale });
        canvas.width = Math.max(1, Math.round(vp.width));
        canvas.height = Math.max(1, Math.round(vp.height));
        const g = canvas.getContext('2d');
        g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: g, viewport: vp }).promise;
        if (token !== renderToken) return;
        updateMeta();
      } catch (e) {
        if (token === renderToken) showErr('页面渲染失败：' + (e && e.message ? e.message : String(e)));
      }
    }

    async function loadFile(file) {
      showErr(''); reset();
      if (!file || (!/\.pdf$/i.test(file.name || '') && file.type !== 'application/pdf')) { showErr('请选择 PDF 文件。'); return; }
      const pickBtn = $('#prPick', root);
      pickBtn.disabled = true; pickBtn.innerHTML = '<span class="v27-spinner"></span> 读取中…';
      try {
        if (file.size > 100 * 1024 * 1024) throw new Error('PDF 超过 100 MB，浏览器内存可能不足，请先拆分后再试。');
        const pj = loadPdfJs();
        const bytes = await file.arrayBuffer();
        fileName = baseName(file.name); fileSize = file.size;
        try {
          pdfDoc = await pj.getDocument({ data: bytes.slice(0) }).promise;
        } catch (e) {
          if (e && e.name === 'PasswordException') throw new Error('该 PDF 设有密码保护，请先解锁后再脱敏。');
          throw e;
        }
        pageCount = pdfDoc.numPages; pageNum = 1; rects = new Map();
        metaEl.innerHTML = `<span class="badge badge-acid">${esc(file.name)}</span><span class="v27-note">${pageCount} 页 · ${K.fmtBytes(fileSize)} · 本地处理</span>`;
        work.hidden = false;
        await renderPage();
      } catch (e) {
        reset();
        showErr(e && e.message ? e.message : 'PDF 读取失败，请确认文件未损坏。');
      }
      pickBtn.disabled = false; pickBtn.textContent = '选择 PDF';
    }

    function normPoint(e) {
      const r = overlay.getBoundingClientRect();
      return { x: clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1), y: clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1) };
    }

    function draftRect() {
      if (!drag) return null;
      return { x: Math.min(drag.x0, drag.x), y: Math.min(drag.y0, drag.y), w: Math.abs(drag.x - drag.x0), h: Math.abs(drag.y - drag.y0) };
    }

    function paintDraft() {
      const r = draftRect();
      if (!r || (r.w <= 0 && r.h <= 0)) { draftEl.hidden = true; return; }
      draftEl.hidden = false;
      draftEl.style.left = (r.x * 100).toFixed(3) + '%'; draftEl.style.top = (r.y * 100).toFixed(3) + '%';
      draftEl.style.width = (r.w * 100).toFixed(3) + '%'; draftEl.style.height = (r.h * 100).toFixed(3) + '%';
    }

    overlay.addEventListener('pointerdown', (e) => {
      if (!pdfDoc || busy) return;
      if (e.button != null && e.button !== 0) return;
      const p = normPoint(e);
      drag = { x0: p.x, y0: p.y, x: p.x, y: p.y, pid: e.pointerId };
      try { overlay.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
      paintDraft();
      e.preventDefault();
    });
    overlay.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = normPoint(e);
      drag.x = p.x; drag.y = p.y;
      paintDraft();
    });
    function endDrag() {
      if (!drag) return;
      const r = draftRect();
      drag = null; draftEl.hidden = true;
      if (r && r.w >= 0.004 && r.h >= 0.004) {
        const list = rects.get(pageNum) || [];
        list.push({ x: r.x, y: r.y, w: r.w, h: r.h });
        rects.set(pageNum, list);
        renderBoxes();
      }
    }
    overlay.addEventListener('pointerup', endDrag);
    overlay.addEventListener('pointercancel', () => { drag = null; draftEl.hidden = true; });

    async function gotoPage(n) {
      if (!pdfDoc || busy) return;
      const next = clamp(n, 1, pageCount);
      if (next === pageNum) return;
      pageNum = next;
      await renderPage();
    }

    function bindDrop() {
      zone.addEventListener('click', (e) => {
        if (e.target instanceof Element && e.target.closest('#prPick, .drop-icon, strong, span')) { fileInput.value = ''; fileInput.click(); }
      });
      fileInput.addEventListener('change', () => { if (fileInput.files && fileInput.files[0]) loadFile(fileInput.files[0]); });
      ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('is-drag'); }));
      ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('is-drag'); }));
      zone.addEventListener('drop', (e) => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) loadFile(f); });
    }

    bindDrop();
    $('#prChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#prPrev', root).addEventListener('click', () => gotoPage(pageNum - 1));
    $('#prNext', root).addEventListener('click', () => gotoPage(pageNum + 1));
    $('#prZoom', root).addEventListener('change', () => { if (pdfDoc && !busy) renderPage(); });
    $('#prUndo', root).addEventListener('click', () => {
      if (!pdfDoc || busy) return;
      const list = rects.get(pageNum) || [];
      if (!list.length) { ctx.toast('本页还没有黑框'); return; }
      list.pop(); if (list.length) rects.set(pageNum, list); else rects.delete(pageNum);
      renderBoxes();
    });
    $('#prClearPage', root).addEventListener('click', () => {
      if (!pdfDoc || busy) return;
      rects.delete(pageNum); renderBoxes();
    });
    $('#prClearAll', root).addEventListener('click', () => {
      if (!pdfDoc || busy) return;
      rects = new Map(); renderBoxes();
    });

    $('#prExport', root).addEventListener('click', async () => {
      if (!pdfDoc || busy) return;
      showErr('');
      if (totalRects() < 1) { showErr('请先在页面上拖拽画出至少一个涂黑框，再导出脱敏 PDF。'); return; }
      const btn = $('#prExport', root);
      busy = true; btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 正在生成…';
      $('#prPrev', root).disabled = true; $('#prNext', root).disabled = true;
      progWrap.hidden = false; progText.hidden = false;
      try {
        const P = loadPdfLib();
        const out = await P.PDFDocument.create();
        const exportScale = Number($('#prExportScale', root).value) || 1.5;
        for (let i = 1; i <= pageCount; i++) {
          prog.style.width = Math.round((i - 1) / pageCount * 92 + 3) + '%';
          progText.textContent = `正在渲染并烧录第 ${i} / ${pageCount} 页…`;
          const page = await pdfDoc.getPage(i);
          const vp = page.getViewport({ scale: exportScale });
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(vp.width)); c.height = Math.max(1, Math.round(vp.height));
          const g = c.getContext('2d');
          g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height);
          await page.render({ canvasContext: g, viewport: vp }).promise;
          (rects.get(i) || []).forEach((r) => {
            g.fillStyle = '#000000';
            g.fillRect(Math.round(r.x * c.width), Math.round(r.y * c.height), Math.max(1, Math.round(r.w * c.width)), Math.max(1, Math.round(r.h * c.height)));
          });
          const blob = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('页面图像生成失败'))), 'image/jpeg', 0.9));
          const jpg = await out.embedJpg(await blob.arrayBuffer());
          const base = page.getViewport({ scale: 1 });
          const np = out.addPage([base.width, base.height]);
          np.drawImage(jpg, { x: 0, y: 0, width: base.width, height: base.height });
          if (i % 2 === 0) await new Promise((r) => setTimeout(r, 0));
        }
        prog.style.width = '96%'; progText.textContent = '正在写出脱敏 PDF…';
        out.setTitle(''); out.setAuthor(''); out.setSubject(''); out.setKeywords([]);
        out.setProducer('cfi.ccwu.cc'); out.setCreator('cfi.ccwu.cc');
        const outBytes = await out.save({ useObjectStreams: true });
        lastBlob = new Blob([outBytes], { type: 'application/pdf' });
        lastName = fileName + '-redacted.pdf';
        prog.style.width = '100%';
        $('#prStats', root).innerHTML = K.statTiles([
          ['页数', pageCount + ' 页', '全部转为图片'],
          ['涂黑区域', totalRects() + ' 个', '已永久烧录到页面'],
          ['原始大小', K.fmtBytes(fileSize), ''],
          ['输出大小', K.fmtBytes(lastBlob.size), '清晰度 ' + exportScale + '×']
        ], 1);
        $('#prResultMeta', root).textContent = '纯图片 PDF · 无可选中文字层 · 无链接与表单';
        $('#prResult', root).hidden = false;
        ctx.download(lastName, lastBlob);
        ctx.toast('脱敏 PDF 已生成并开始下载');
      } catch (e) {
        showErr('导出失败：' + (e && e.message ? e.message : String(e)));
      }
      progWrap.hidden = true; progText.hidden = true;
      busy = false; btn.disabled = false; btn.textContent = '导出脱敏 PDF';
      updateMeta();
    });
    $('#prAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastName, lastBlob); });
  };
})();