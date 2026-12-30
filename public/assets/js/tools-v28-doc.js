/* ==========================================================================
   cfi.ccwu.cc — Doc Box v2.8 additions
   pdftext · pdfcompress · pdfnup · pdfview
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;
  const PT_MM = 72 / 25.4;

  function lib() {
    if (!window.PDFLib) throw new Error('PDF 组件尚未加载，请刷新页面重试。');
    return window.PDFLib;
  }
  async function pdfjs() {
    if (!window.pdfjsLib) throw new Error('PDF 预览组件尚未加载，请刷新页面重试。');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/assets/vendor/pdf.worker.min.js?v=3.11.174';
    return window.pdfjsLib;
  }
  function dErr(el, msg) { el.textContent = msg || ''; el.hidden = !msg; }
  function baseName(name) { return String(name || 'document').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_') || 'document'; }
  function bindDrop(zone, input, onFiles, multiple) {
    const open = () => { input.value = ''; input.click(); };
    zone.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('button, a, input, label, select')) return;
      open();
    });
    zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('is-drag', 'v27-drop-active'); }));
    ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('is-drag', 'v27-drop-active'); }));
    zone.addEventListener('drop', (e) => {
      const files = e.dataTransfer && e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
      if (files.length) onFiles(multiple ? files : files.slice(0, 1));
    });
    input.addEventListener('change', () => {
      const files = input.files ? Array.from(input.files) : [];
      if (files.length) onFiles(multiple ? files : files.slice(0, 1));
    });
  }
  async function loadPdfJsDoc(file) {
    const bytes = await K.readAsArrayBuffer(file);
    const pj = await pdfjs();
    let doc;
    try { doc = await pj.getDocument({ data: bytes.slice(0) }).promise; }
    catch (e) { throw new Error('无法解析这个 PDF，文件可能已损坏或已加密。'); }
    return { doc, bytes, pages: doc.numPages };
  }
  async function loadPdfLibDoc(file) {
    const bytes = await K.readAsArrayBuffer(file);
    let doc;
    try { doc = await lib().PDFDocument.load(bytes, { ignoreEncryption: true }); }
    catch (e) { throw new Error('无法读取这个 PDF，文件可能已损坏或使用了不支持的加密方式。'); }
    return { doc, bytes, pages: doc.getPageCount() };
  }
  function parseRange(str, total) {
    const s = String(str || '').trim();
    if (!s) return Array.from({ length: total }, (_, i) => i + 1);
    const out = [];
    s.split(/[,，\s]+/).filter(Boolean).forEach((part) => {
      const m = /^(\d+)\s*[-–~]\s*(\d+)$/.exec(part);
      if (m) {
        let a = Number(m[1]), b = Number(m[2]); if (a > b) { const t = a; a = b; b = t; }
        if (a < 1 || b > total) throw new Error('页码范围超出总页数（共 ' + total + ' 页）。');
        for (let i = a; i <= b; i++) out.push(i);
      } else if (/^\d+$/.test(part)) {
        const n = Number(part);
        if (n < 1 || n > total) throw new Error('页码 ' + n + ' 超出总页数（共 ' + total + ' 页）。');
        out.push(n);
      } else throw new Error('无法识别页码：' + part + '（示例：1-3,5）');
    });
    return out;
  }
  async function renderPdfCanvas(pdfDoc, pageNum, scale) {
    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: scale || 1 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const g = canvas.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: g, viewport: viewport }).promise;
    return { canvas, page, viewport };
  }

  /* ======================================================================
     1. PDF 转文本
     ====================================================================== */
  BT.pdftext = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="ptxZone" tabindex="0" role="button" aria-label="选择或拖入 PDF 文件">
          <input type="file" id="ptxFile" accept="application/pdf,.pdf" hidden>
          <div class="drop-icon" aria-hidden="true">T</div>
          <strong>选择或拖入 PDF，提取里面的可选中文本</strong>
          <span>使用 pdf.js 逐页解析文本层 · 支持页码范围 · 纯本地处理，文件不上传</span>
          <button class="btn btn-primary btn-sm" type="button" id="ptxPick">选择 PDF</button>
        </div>
        <div class="alert alert-error" id="ptxError" hidden></div>
        <div id="ptxWork" hidden class="v27-stack">
          <div class="v27-row" id="ptxMeta"></div>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="ptxPages">页码范围 <span>留空 = 全部</span></label><input class="input input-sm" id="ptxPages" type="text" placeholder="例如 1-3,5" style="width:150px"></div>
            <div class="field opt-field"><label class="field-label" for="ptxSep">分页方式</label><select class="select select-sm" id="ptxSep"><option value="mark" selected>带页码分隔标题</option><option value="page">仅换页分隔</option><option value="none">连续拼接</option></select></div>
            <div class="field opt-field"><label class="field-label" for="ptxSmart">文本拼接</label><select class="select select-sm" id="ptxSmart"><option value="smart" selected>智能补齐空格</option><option value="raw">保留原始文本节点</option></select></div>
          </div>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="ptxRun">提取文本并下载 TXT</button>
            <button class="btn btn-ghost btn-sm" type="button" id="ptxChange">更换 PDF</button>
            <span class="v27-note" id="ptxHint">适合带文本层的 PDF；扫描件需要先 OCR，提取结果可能为空。</span>
          </div>
          <div class="progress" id="ptxProgWrap" hidden><i id="ptxProg"></i></div>
          <div class="v27-note" id="ptxProgress" hidden></div>
          <div class="result-box" id="ptxResult" hidden>
            <div class="result-head"><span class="result-title">提取结果</span><span class="hint" id="ptxResultMeta"></span></div>
            <textarea class="textarea textarea-mono textarea-lg" id="ptxOut" readonly placeholder="提取出的文本会显示在这里"></textarea>
            <div class="panel-actions">
              <button class="btn btn-primary btn-sm" type="button" id="ptxCopy">复制文本</button>
              <button class="btn btn-secondary btn-sm" type="button" id="ptxAgain">再次下载 TXT</button>
            </div>
          </div>
        </div>
      </div>`;
    const err = $('#ptxError', root), work = $('#ptxWork', root), zone = $('#ptxZone', root), fileInput = $('#ptxFile', root);
    const progWrap = $('#ptxProgWrap', root), prog = $('#ptxProg', root), progText = $('#ptxProgress', root);
    let loaded = null, fileName = 'document', busy = false, lastText = '', lastBlob = null;
    function reset() { loaded = null; lastText = ''; lastBlob = null; work.hidden = true; $('#ptxResult', root).hidden = true; }
    async function loadFile(file) {
      dErr(err, ''); reset();
      if (!/\.pdf$/i.test(file.name || '') && file.type !== 'application/pdf') { dErr(err, '请选择 PDF 文件。'); return; }
      const btn = $('#ptxPick', root); btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 读取中…';
      try {
        loaded = await loadPdfJsDoc(file); fileName = baseName(file.name);
        $('#ptxMeta', root).innerHTML = `<span class="badge badge-acid">${esc(file.name)}</span><span class="v27-note">${loaded.pages} 页 · ${K.fmtBytes(file.size)}</span>`;
        work.hidden = false;
      } catch (e) { reset(); dErr(err, e.message || 'PDF 读取失败。'); }
      btn.disabled = false; btn.textContent = '选择 PDF';
    }
    bindDrop(zone, fileInput, (files) => loadFile(files[0]), false);
    $('#ptxPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#ptxChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#ptxRun', root).addEventListener('click', async () => {
      if (!loaded || busy) return;
      dErr(err, '');
      let pages;
      try { pages = parseRange($('#ptxPages', root).value, loaded.pages); }
      catch (e) { dErr(err, e.message); return; }
      busy = true;
      const btn = $('#ptxRun', root); btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 提取中…';
      progWrap.hidden = false; progText.hidden = false; prog.style.width = '2%';
      try {
        const sep = $('#ptxSep', root).value, smart = $('#ptxSmart', root).value === 'smart';
        const chunks = [];
        for (let i = 0; i < pages.length; i++) {
          const pno = pages[i];
          const page = await loaded.doc.getPage(pno);
          const tc = await page.getTextContent();
          let text = '';
          (tc.items || []).forEach((item) => {
            const s = item.str || '';
            if (!s) return;
            if (smart && text && !/\s$/.test(text) && !/^\s/.test(s) && /[A-Za-z0-9)]$/.test(text) && /^[A-Za-z0-9(]/.test(s)) text += ' ';
            text += s;
            if (item.hasEOL) text += '\n';
          });
          text = text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
          if (sep === 'mark') chunks.push(`===== 第 ${pno} 页 =====\n${text}`);
          else chunks.push(text);
          prog.style.width = Math.round((i + 1) / pages.length * 100) + '%';
          progText.textContent = `正在提取第 ${pno} 页（${i + 1} / ${pages.length}）…`;
          if (i % 2 === 0) await new Promise((r) => setTimeout(r, 0));
        }
        lastText = chunks.join(sep === 'none' ? '\n' : '\n\n');
        lastBlob = new Blob([lastText], { type: 'text/plain;charset=utf-8' });
        const empty = !lastText.trim();
        $('#ptxOut', root).value = lastText;
        const chars = lastText.replace(/\s/g, '').length;
        const cjk = (lastText.match(/[\u4e00-\u9fff]/g) || []).length;
        $('#ptxResultMeta', root).textContent = `${pages.length} 页 · ${chars} 字符 · ${cjk} 个汉字 · ${K.fmtBytes(lastBlob.size)}`;
        $('#ptxResult', root).hidden = false;
        if (empty) { dErr(err, '没有提取到文字：这份 PDF 可能只有扫描图片，需要 OCR 才能转文字。'); ctx.toast('未提取到文本'); }
        else {
          ctx.download(fileName + '.txt', lastBlob);
          ctx.toast('文本已提取并开始下载');
        }
      } catch (e) { dErr(err, e.message || '文本提取失败。'); }
      busy = false; btn.disabled = false; btn.textContent = '提取文本并下载 TXT';
      window.setTimeout(() => { progWrap.hidden = true; progText.hidden = true; }, 700);
    });
    $('#ptxCopy', root).addEventListener('click', () => { if (lastText) ctx.copy(lastText, '文本已复制'); });
    $('#ptxAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(fileName + '.txt', lastBlob); });
  };

  /* ======================================================================
     2. PDF 压缩
     ====================================================================== */
  BT.pdfcompress = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="pcmpZone" tabindex="0" role="button" aria-label="选择或拖入 PDF 文件">
          <input type="file" id="pcmpFile" accept="application/pdf,.pdf" hidden>
          <div class="drop-icon" aria-hidden="true">↓</div>
          <strong>选择或拖入 PDF，压缩文件体积</strong>
          <span>把每一页重新渲染为 JPEG 重建 PDF，或只清理元数据 · 纯本地处理，文件不上传</span>
          <button class="btn btn-primary btn-sm" type="button" id="pcmpPick">选择 PDF</button>
        </div>
        <div class="alert alert-error" id="pcmpError" hidden></div>
        <div id="pcmpWork" hidden class="v27-stack">
          <div class="v27-row" id="pcmpMeta"></div>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="pcmpMode">压缩方式</label><select class="select select-sm" id="pcmpMode"><option value="render" selected>重新渲染（推荐，压缩明显）</option><option value="clean">仅清理元数据（保留文字）</option></select></div>
            <div class="field opt-field"><label class="field-label" for="pcmpQuality">JPEG 质量</label><select class="select select-sm" id="pcmpQuality"><option value="0.5">50%（最小）</option><option value="0.65" selected>65%（均衡）</option><option value="0.8">80%（清晰）</option><option value="0.9">90%（高质量）</option></select></div>
            <div class="field opt-field"><label class="field-label" for="pcmpScale">渲染倍率</label><select class="select select-sm" id="pcmpScale"><option value="0.75">0.75×（更小）</option><option value="1" selected>1×（标准）</option><option value="1.25">1.25×</option><option value="1.5">1.5×（更清晰）</option></select></div>
            <div class="field opt-field"><label class="field-label" for="pcmpGray">颜色</label><select class="select select-sm" id="pcmpGray"><option value="color" selected>彩色</option><option value="gray">灰度（更小）</option></select></div>
          </div>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="pcmpRun">压缩并下载 PDF</button>
            <button class="btn btn-ghost btn-sm" type="button" id="pcmpChange">更换 PDF</button>
            <span class="v27-note">重新渲染后 PDF 会变成图片版，文字不可选中；对扫描件/图片型 PDF 压缩效果最好。</span>
          </div>
          <div class="progress" id="pcmpProgWrap" hidden><i id="pcmpProg"></i></div>
          <div class="v27-note" id="pcmpProgress" hidden></div>
          <div class="result-box" id="pcmpResult" hidden>
            <div class="result-head"><span class="result-title">压缩完成</span><span class="hint" id="pcmpResultMeta"></span></div>
            <div class="stat-tiles" id="pcmpStats"></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="pcmpAgain">再次下载</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#pcmpError', root), work = $('#pcmpWork', root), zone = $('#pcmpZone', root), fileInput = $('#pcmpFile', root);
    const progWrap = $('#pcmpProgWrap', root), prog = $('#pcmpProg', root), progText = $('#pcmpProgress', root);
    let loaded = null, fileName = 'document', busy = false, lastBlob = null, lastName = 'compressed.pdf';
    function reset() { loaded = null; lastBlob = null; work.hidden = true; $('#pcmpResult', root).hidden = true; }
    async function loadFile(file) {
      dErr(err, ''); reset();
      if (!/\.pdf$/i.test(file.name || '') && file.type !== 'application/pdf') { dErr(err, '请选择 PDF 文件。'); return; }
      const btn = $('#pcmpPick', root); btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 读取中…';
      try {
        loaded = { file, bytes: await K.readAsArrayBuffer(file), pages: 0, size: file.size };
        const pj = await loadPdfJsDoc(file); loaded.pages = pj.pages; loaded.pj = pj.doc;
        fileName = baseName(file.name);
        $('#pcmpMeta', root).innerHTML = `<span class="badge badge-acid">${esc(file.name)}</span><span class="v27-note">${loaded.pages} 页 · ${K.fmtBytes(file.size)}</span>`;
        work.hidden = false;
      } catch (e) { reset(); dErr(err, e.message || 'PDF 读取失败。'); }
      btn.disabled = false; btn.textContent = '选择 PDF';
    }
    bindDrop(zone, fileInput, (files) => loadFile(files[0]), false);
    $('#pcmpPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pcmpChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pcmpRun', root).addEventListener('click', async () => {
      if (!loaded || busy) return;
      dErr(err, ''); busy = true;
      const btn = $('#pcmpRun', root); btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 压缩中…';
      progWrap.hidden = false; progText.hidden = false; prog.style.width = '3%';
      try {
        const mode = $('#pcmpMode', root).value;
        const quality = Number($('#pcmpQuality', root).value) || 0.65;
        const scale = Number($('#pcmpScale', root).value) || 1;
        const gray = $('#pcmpGray', root).value === 'gray';
        let bytes;
        if (mode === 'clean') {
          const P = lib();
          const doc = await P.PDFDocument.load(loaded.bytes, { ignoreEncryption: true });
          doc.setTitle(''); doc.setAuthor(''); doc.setSubject(''); doc.setKeywords([]); doc.setProducer('cfi.ccwu.cc'); doc.setCreator('cfi.ccwu.cc');
          bytes = await doc.save({ useObjectStreams: true });
          prog.style.width = '100%'; progText.textContent = '已清理文档元数据';
        } else {
          const P = lib();
          const out = await P.PDFDocument.create();
          for (let i = 0; i < loaded.pages; i++) {
            const { canvas, viewport } = await renderPdfCanvas(loaded.pj, i + 1, scale);
            const g = canvas.getContext('2d');
            if (gray) {
              const img = g.getImageData(0, 0, canvas.width, canvas.height), d = img.data;
              for (let p = 0; p < d.length; p += 4) { const y = Math.round(d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114); d[p] = d[p + 1] = d[p + 2] = y; }
              g.putImageData(img, 0, 0);
            }
            const blob = await K.canvasToBlob(canvas, 'image/jpeg', quality);
            const jpg = await out.embedJpg(await blob.arrayBuffer());
            const base = await loaded.pj.getPage(i + 1).then((pg) => pg.getViewport({ scale: 1 }));
            const page = out.addPage([base.width, base.height]);
            page.drawImage(jpg, { x: 0, y: 0, width: base.width, height: base.height });
            prog.style.width = Math.round((i + 1) / loaded.pages * 92) + '%';
            progText.textContent = `正在渲染第 ${i + 1} / ${loaded.pages} 页…`;
            if (i % 2 === 0) await new Promise((r) => setTimeout(r, 0));
          }
          prog.style.width = '96%'; progText.textContent = '正在写出 PDF…';
          bytes = await out.save({ useObjectStreams: true });
          prog.style.width = '100%';
        }
        lastBlob = new Blob([bytes], { type: 'application/pdf' });
        lastName = fileName + '-compressed.pdf';
        const before = loaded.size, after = lastBlob.size;
        const saved = before > 0 ? Math.round((1 - after / before) * 1000) / 10 : 0;
        $('#pcmpStats', root).innerHTML = K.statTiles([
          ['原始大小', K.fmtBytes(before), ''],
          ['压缩后', K.fmtBytes(after), ''],
          ['变化', (saved >= 0 ? '减少 ' + saved + '%' : '增加 ' + Math.abs(saved) + '%'), mode === 'render' ? 'JPEG ' + Math.round(quality * 100) + '%' : '清理元数据'],
          ['页数', loaded.pages + ' 页', ''],
        ], 1);
        $('#pcmpResultMeta', root).textContent = mode === 'render' ? `重新渲染 · JPEG ${Math.round(quality * 100)}% · ${scale}× · ${gray ? '灰度' : '彩色'}` : '仅清理元数据，保留可选中文字';
        $('#pcmpResult', root).hidden = false;
        ctx.download(lastName, lastBlob);
        ctx.toast(saved >= 0 ? 'PDF 已压缩并开始下载' : 'PDF 已生成（体积未减小，可降低画质重试）');
      } catch (e) { dErr(err, e.message || 'PDF 压缩失败。'); }
      busy = false; btn.disabled = false; btn.textContent = '压缩并下载 PDF';
      window.setTimeout(() => { progWrap.hidden = true; progText.hidden = true; }, 700);
    });
    $('#pcmpAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastName, lastBlob); });
  };

  /* ======================================================================
     3. PDF 拼版 N-up
     ====================================================================== */
  BT.pdfnup = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="pnZone" tabindex="0" role="button" aria-label="选择或拖入 PDF 文件">
          <input type="file" id="pnFile" accept="application/pdf,.pdf" hidden>
          <div class="drop-icon" aria-hidden="true">▦</div>
          <strong>选择或拖入 PDF，把多页拼到一张纸上</strong>
          <span>2 / 4 / 6 / 9 合 1 · 支持 A4 / Letter / 原页面尺寸 · 适合打印省纸与讲义</span>
          <button class="btn btn-primary btn-sm" type="button" id="pnPick">选择 PDF</button>
        </div>
        <div class="alert alert-error" id="pnError" hidden></div>
        <div id="pnWork" hidden class="v27-stack">
          <div class="v27-row" id="pnMeta"></div>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="pnLayout">每张页数</label><select class="select select-sm" id="pnLayout"><option value="2">2 合 1（2×1）</option><option value="4" selected>4 合 1（2×2）</option><option value="6">6 合 1（3×2）</option><option value="9">9 合 1（3×3）</option></select></div>
            <div class="field opt-field"><label class="field-label" for="pnPaper">纸张尺寸</label><select class="select select-sm" id="pnPaper"><option value="a4" selected>A4（210×297 mm）</option><option value="letter">Letter（8.5×11 in）</option><option value="auto">跟随原页面</option></select></div>
            <div class="field opt-field"><label class="field-label" for="pnOrient">方向</label><select class="select select-sm" id="pnOrient"><option value="auto" selected>自动（2 合 1 横向）</option><option value="portrait">纵向</option><option value="landscape">横向</option></select></div>
            <div class="field opt-field"><label class="field-label" for="pnMargin">页边距 mm</label><input class="input input-sm input-num" id="pnMargin" type="number" min="0" max="30" step="1" value="8" style="width:82px"></div>
            <div class="field opt-field"><label class="field-label" for="pnGap">格子间距 mm</label><input class="input input-sm input-num" id="pnGap" type="number" min="0" max="20" step="1" value="4" style="width:82px"></div>
            <label class="switch" for="pnBorder"><input type="checkbox" id="pnBorder" checked><span class="switch-track" aria-hidden="true"></span><span>显示格子细边框</span></label>
          </div>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="pnRun">拼版并下载 PDF</button>
            <button class="btn btn-ghost btn-sm" type="button" id="pnChange">更换 PDF</button>
            <span class="v27-note" id="pnNote">输出页数会自动向上取整；每一页等比缩放并居中。</span>
          </div>
          <div class="progress" id="pnProgWrap" hidden><i id="pnProg"></i></div>
          <div class="v27-note" id="pnProgress" hidden></div>
          <div class="result-box" id="pnResult" hidden>
            <div class="result-head"><span class="result-title">拼版完成</span><span class="hint" id="pnResultMeta"></span></div>
            <div class="stat-tiles" id="pnStats"></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="pnAgain">再次下载</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#pnError', root), work = $('#pnWork', root), zone = $('#pnZone', root), fileInput = $('#pnFile', root);
    const progWrap = $('#pnProgWrap', root), prog = $('#pnProg', root), progText = $('#pnProgress', root);
    let loaded = null, fileName = 'document', busy = false, lastBlob = null, lastName = 'nup.pdf';
    function reset() { loaded = null; lastBlob = null; work.hidden = true; $('#pnResult', root).hidden = true; }
    async function loadFile(file) {
      dErr(err, ''); reset();
      if (!/\.pdf$/i.test(file.name || '') && file.type !== 'application/pdf') { dErr(err, '请选择 PDF 文件。'); return; }
      const btn = $('#pnPick', root); btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 读取中…';
      try {
        loaded = await loadPdfLibDoc(file); fileName = baseName(file.name);
        $('#pnMeta', root).innerHTML = `<span class="badge badge-acid">${esc(file.name)}</span><span class="v27-note">${loaded.pages} 页 · ${K.fmtBytes(file.size)}</span>`;
        work.hidden = false;
        $('#pnNote', root).textContent = `原 PDF 共 ${loaded.pages} 页，预计输出 ${Math.ceil(loaded.pages / Number($('#pnLayout', root).value))} 页。`;
      } catch (e) { reset(); dErr(err, e.message || 'PDF 读取失败。'); }
      btn.disabled = false; btn.textContent = '选择 PDF';
    }
    bindDrop(zone, fileInput, (files) => loadFile(files[0]), false);
    $('#pnPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pnChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pnLayout', root).addEventListener('change', () => { if (loaded) $('#pnNote', root).textContent = `原 PDF 共 ${loaded.pages} 页，预计输出 ${Math.ceil(loaded.pages / Number($('#pnLayout', root).value))} 页。`; });
    $('#pnRun', root).addEventListener('click', async () => {
      if (!loaded || busy) return;
      dErr(err, ''); busy = true;
      const btn = $('#pnRun', root); btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 拼版中…';
      progWrap.hidden = false; progText.hidden = false; prog.style.width = '5%';
      try {
        const P = lib();
        const layout = Number($('#pnLayout', root).value) || 4;
        const grid = { 2: [2, 1], 4: [2, 2], 6: [3, 2], 9: [3, 3] }[layout] || [2, 2];
        const cols = grid[0], rows = grid[1];
        const paper = $('#pnPaper', root).value;
        const orient = $('#pnOrient', root).value;
        const margin = Math.max(0, Math.min(30, Number($('#pnMargin', root).value) || 0)) * PT_MM;
        const gap = Math.max(0, Math.min(20, Number($('#pnGap', root).value) || 0)) * PT_MM;
        const border = $('#pnBorder', root).checked;
        const src = await P.PDFDocument.load(loaded.bytes, { ignoreEncryption: true });
        const pages = src.getPages();
        const firstSize = pages[0].getSize();
        let [pw, ph] = paper === 'letter' ? [612, 792] : paper === 'auto' ? [firstSize.width, firstSize.height] : [595.28, 841.89];
        const wantLandscape = orient === 'landscape' || (orient === 'auto' && layout === 2);
        if (wantLandscape && pw < ph) { const t = pw; pw = ph; ph = t; }
        if (!wantLandscape && orient === 'portrait' && pw > ph) { const t = pw; pw = ph; ph = t; }
        const usableW = pw - margin * 2, usableH = ph - margin * 2;
        if (usableW < 80 || usableH < 80) throw new Error('页边距太大，剩余内容区域不足。');
        const cellW = (usableW - gap * (cols - 1)) / cols;
        const cellH = (usableH - gap * (rows - 1)) / rows;
        if (cellW < 20 || cellH < 20) throw new Error('格子太小，请减少每张页数或调小页边距。');
        const out = await P.PDFDocument.create();
        const perSheet = cols * rows;
        const sheetCount = Math.ceil(pages.length / perSheet);
        for (let s = 0; s < sheetCount; s++) {
          const outPage = out.addPage([pw, ph]);
          for (let k = 0; k < perSheet; k++) {
            const idx = s * perSheet + k;
            if (idx >= pages.length) break;
            const sp = pages[idx];
            const sz = sp.getSize();
            const col = k % cols, row = Math.floor(k / cols);
            const cx = margin + col * (cellW + gap);
            const cyTop = ph - margin - row * (cellH + gap);
            const cy = cyTop - cellH;
            if (border) outPage.drawRectangle({ x: cx, y: cy, width: cellW, height: cellH, borderWidth: 0.6, borderColor: P.rgb(0.78, 0.78, 0.78) });
            const sc = Math.min(cellW / sz.width, cellH / sz.height);
            const dw = sz.width * sc, dh = sz.height * sc;
            const emb = await out.embedPage(sp);
            outPage.drawPage(emb, { x: cx + (cellW - dw) / 2, y: cy + (cellH - dh) / 2, xScale: sc, yScale: sc });
          }
          prog.style.width = Math.round((s + 1) / sheetCount * 92) + '%';
          progText.textContent = `正在排版第 ${s + 1} / ${sheetCount} 张…`;
          if (s % 2 === 0) await new Promise((r) => setTimeout(r, 0));
        }
        prog.style.width = '96%'; progText.textContent = '正在写出 PDF…';
        const bytes = await out.save();
        lastBlob = new Blob([bytes], { type: 'application/pdf' });
        lastName = fileName + '-' + layout + 'up.pdf';
        const layoutLabel = cols + '×' + rows + ' · ' + layout + ' 合 1';
        $('#pnStats', root).innerHTML = K.statTiles([
          ['原始页数', loaded.pages + ' 页', ''],
          ['输出页数', sheetCount + ' 页', ''],
          ['拼版方式', layoutLabel, rows + ' 行 ' + cols + ' 列'],
          ['文件大小', K.fmtBytes(lastBlob.size), Math.round(pw) + '×' + Math.round(ph) + ' pt'],
        ], 1);
        $('#pnResultMeta', root).textContent = layoutLabel + ' · ' + (paper === 'a4' ? 'A4' : paper === 'letter' ? 'Letter' : '原页面') + ' · ' + (pw > ph ? '横向' : '纵向');
        $('#pnResult', root).hidden = false;
        prog.style.width = '100%';
        ctx.download(lastName, lastBlob);
        ctx.toast('PDF 拼版完成并开始下载');
      } catch (e) { dErr(err, e.message || 'PDF 拼版失败。'); }
      busy = false; btn.disabled = false; btn.textContent = '拼版并下载 PDF';
      window.setTimeout(() => { progWrap.hidden = true; progText.hidden = true; }, 700);
    });
    $('#pnAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastName, lastBlob); });
  };

  /* ======================================================================
     4. PDF 查看器
     ====================================================================== */
  BT.pdfview = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="pvZone" tabindex="0" role="button" aria-label="选择或拖入 PDF 文件">
          <input type="file" id="pvFile" accept="application/pdf,.pdf" hidden>
          <div class="drop-icon" aria-hidden="true">▤</div>
          <strong>选择或拖入 PDF，在浏览器里直接翻页阅读</strong>
          <span>缩放、翻页、旋转、下载原文件 · 使用 pdf.js 本地渲染，不需要上传到任何服务器</span>
          <button class="btn btn-primary btn-sm" type="button" id="pvPick">选择 PDF</button>
        </div>
        <div class="alert alert-error" id="pvError" hidden></div>
        <div id="pvWork" hidden class="v27-stack">
          <div class="v27-row-between">
            <div class="v27-row">
              <button class="btn btn-ghost btn-sm" type="button" id="pvPrev">← 上一页</button>
              <span class="v27-note">第 <input class="input input-sm input-num" id="pvPage" type="number" min="1" value="1" style="width:64px;text-align:center"> / <strong id="pvTotal">1</strong> 页</span>
              <button class="btn btn-ghost btn-sm" type="button" id="pvNext">下一页 →</button>
            </div>
            <div class="v27-row">
              <select class="select select-sm" id="pvZoom" aria-label="缩放"><option value="fit" selected>适应宽度</option><option value="0.75">75%</option><option value="1">100%</option><option value="1.25">125%</option><option value="1.5">150%</option><option value="2">200%</option></select>
              <button class="btn btn-ghost btn-sm" type="button" id="pvRotate">旋转 90°</button>
              <button class="btn btn-ghost btn-sm" type="button" id="pvDownload">下载原 PDF</button>
              <button class="btn btn-ghost btn-sm" type="button" id="pvChange">更换 PDF</button>
            </div>
          </div>
          <div class="pv-stage" id="pvStage" tabindex="0" aria-label="PDF 页面预览"><canvas id="pvCanvas"></canvas></div>
          <div class="v27-row-between"><span class="v27-note" id="pvMeta"></span><span class="v27-note" id="pvStatus"></span></div>
        </div>
      </div>`;
    const err = $('#pvError', root), work = $('#pvWork', root), zone = $('#pvZone', root), fileInput = $('#pvFile', root);
    const stage = $('#pvStage', root), canvas = $('#pvCanvas', root);
    let loaded = null, fileRef = null, pageNum = 1, zoom = 'fit', rotation = 0, busy = false, renderToken = 0;
    function reset() { loaded = null; fileRef = null; pageNum = 1; rotation = 0; work.hidden = true; }
    async function render() {
      if (!loaded) return;
      const token = ++renderToken;
      busy = true;
      $('#pvStatus', root).textContent = '渲染中…';
      try {
        const page = await loaded.doc.getPage(pageNum);
        const base = page.getViewport({ scale: 1, rotation: (page.rotate + rotation) % 360 });
        let scale;
        if (zoom === 'fit') {
          const cs = window.getComputedStyle(stage);
          const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
          const avail = Math.max(240, Math.min(stage.clientWidth - padX - 2, 980));
          scale = avail / base.width;
        } else scale = Number(zoom) || 1;
        const vp = page.getViewport({ scale: scale, rotation: (page.rotate + rotation) % 360 });
        if (token !== renderToken) return;
        canvas.width = Math.max(1, Math.round(vp.width));
        canvas.height = Math.max(1, Math.round(vp.height));
        canvas.style.width = Math.round(vp.width) + 'px';
        canvas.style.height = Math.round(vp.height) + 'px';
        const g = canvas.getContext('2d');
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: g, viewport: vp }).promise;
        if (token !== renderToken) return;
        $('#pvPage', root).value = pageNum;
        $('#pvTotal', root).textContent = loaded.pages;
        $('#pvPrev', root).disabled = pageNum <= 1;
        $('#pvNext', root).disabled = pageNum >= loaded.pages;
        $('#pvStatus', root).textContent = `第 ${pageNum} / ${loaded.pages} 页 · ${Math.round(vp.width)} × ${Math.round(vp.height)} px · ${zoom === 'fit' ? '适应宽度' : Math.round(scale * 100) + '%'}`;
        $('#pvMeta', root).textContent = `${fileRef.name} · ${K.fmtBytes(fileRef.size)} · 旋转 ${rotation}°`;
      } catch (e) { dErr(err, e.message || '页面渲染失败。'); $('#pvStatus', root).textContent = ''; }
      busy = false;
    }
    async function loadFile(file) {
      dErr(err, ''); reset();
      if (!/\.pdf$/i.test(file.name || '') && file.type !== 'application/pdf') { dErr(err, '请选择 PDF 文件。'); return; }
      const btn = $('#pvPick', root); btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 读取中…';
      try {
        const pj = await loadPdfJsDoc(file);
        loaded = pj; fileRef = file; pageNum = 1; rotation = 0; zoom = 'fit';
        $('#pvZoom', root).value = 'fit';
        work.hidden = false;
        await render();
      } catch (e) { reset(); dErr(err, e.message || 'PDF 读取失败。'); }
      btn.disabled = false; btn.textContent = '选择 PDF';
    }
    bindDrop(zone, fileInput, (files) => loadFile(files[0]), false);
    $('#pvPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pvChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pvPrev', root).addEventListener('click', () => { if (loaded && pageNum > 1) { pageNum--; render(); } });
    $('#pvNext', root).addEventListener('click', () => { if (loaded && pageNum < loaded.pages) { pageNum++; render(); } });
    $('#pvPage', root).addEventListener('change', () => {
      if (!loaded) return;
      const n = Math.floor(Number($('#pvPage', root).value) || 1);
      pageNum = Math.max(1, Math.min(loaded.pages, n));
      render();
    });
    $('#pvZoom', root).addEventListener('change', () => { zoom = $('#pvZoom', root).value; render(); });
    $('#pvRotate', root).addEventListener('click', () => { rotation = (rotation + 90) % 360; render(); });
    $('#pvDownload', root).addEventListener('click', () => { if (fileRef) ctx.download(fileRef.name || 'document.pdf', fileRef); });
    window.addEventListener('resize', K.debounce(() => { if (loaded && zoom === 'fit') render(); }, 160));
  };
})();