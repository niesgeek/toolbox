/* ==========================================================================
   cfi.ccwu.cc — Doc Box v2.7 (PDF toolkit, 100% local in browser)
   pdf-lib + pdf.js + Canvas. No upload, no server.
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;
  const PT_MM = 72 / 25.4;
  const PDF_TYPES = { pdf: 'application/pdf' };

  function lib() {
    if (!window.PDFLib) throw new Error('PDF 组件尚未加载，请刷新页面重试。');
    return window.PDFLib;
  }
  async function pdfjs() {
    if (!window.pdfjsLib) throw new Error('PDF 预览组件尚未加载，请刷新页面重试。');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/assets/vendor/pdf.worker.min.js?v=3.11.174';
    return window.pdfjsLib;
  }
  function showErr(el, msg) {
    el.textContent = msg || '';
    el.hidden = !msg;
  }
  function blobFromBytes(bytes, mime) {
    return new Blob([bytes], { type: mime || PDF_TYPES.pdf });
  }
  function baseName(name) {
    return String(name || 'document').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_') || 'document';
  }
  async function loadPdfDoc(file) {
    const bytes = await K.readAsArrayBuffer(file);
    let doc;
    try {
      doc = await lib().PDFDocument.load(bytes, { ignoreEncryption: true });
    } catch (e) {
      throw new Error('无法读取这个 PDF，文件可能已损坏或使用了不受支持的加密方式。');
    }
    if (!doc.getPageCount()) throw new Error('这个 PDF 没有页面。');
    return { doc, bytes, pages: doc.getPageCount() };
  }
  async function loadPdfJsDoc(file) {
    const bytes = await K.readAsArrayBuffer(file);
    const pj = await pdfjs();
    let doc;
    try {
      doc = await pj.getDocument({ data: bytes.slice(0) }).promise;
    } catch (e) {
      throw new Error('无法解析这个 PDF，文件可能已损坏或已加密。');
    }
    return { doc, bytes, pages: doc.numPages };
  }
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
  function parseRanges(spec, total) {
    const s = String(spec || '').trim();
    if (!s) return Array.from({ length: total }, (_, i) => i);
    const out = [];
    s.split(/[,，\s]+/).filter(Boolean).forEach((part) => {
      const m = part.match(/^(\d+)\s*[-–~至]\s*(\d+)$/);
      if (m) {
        let a = Number(m[1]), b = Number(m[2]);
        if (a > b) { const t = a; a = b; b = t; }
        if (a < 1 || b > total) throw new Error('页码 ' + part + ' 超出范围（共 ' + total + ' 页）');
        for (let i = a; i <= b; i++) out.push(i - 1);
      } else if (/^\d+$/.test(part)) {
        const n = Number(part);
        if (n < 1 || n > total) throw new Error('页码 ' + n + ' 超出范围（共 ' + total + ' 页）');
        out.push(n - 1);
      } else {
        throw new Error('无法识别页码格式：' + part + '（示例：1-3,5,8-10）');
      }
    });
    if (!out.length) throw new Error('请填写有效的页码范围，例如 1-3,5。');
    return out.filter((v, i, arr) => arr.indexOf(v) === i);
  }
  function parseRangesAllowDup(spec, total) {
    const s = String(spec || '').trim();
    if (!s) return Array.from({ length: total }, (_, i) => i);
    const out = [];
    s.split(/[,，\s]+/).filter(Boolean).forEach((part) => {
      const m = part.match(/^(\d+)\s*[-–~至]\s*(\d+)$/);
      if (m) {
        let a = Number(m[1]), b = Number(m[2]);
        if (a > b) { const t = a; a = b; b = t; }
        if (a < 1 || b > total) throw new Error('页码 ' + part + ' 超出范围（共 ' + total + ' 页）');
        for (let i = a; i <= b; i++) out.push(i - 1);
      } else if (/^\d+$/.test(part)) {
        const n = Number(part);
        if (n < 1 || n > total) throw new Error('页码 ' + n + ' 超出范围（共 ' + total + ' 页）');
        out.push(n - 1);
      } else {
        throw new Error('无法识别页码格式：' + part);
      }
    });
    if (!out.length) throw new Error('请填写有效的页码范围。');
    return out;
  }
  function textDataUrl(text, opt) {
    const o = Object.assign({ fontSize: 64, color: '#111111', bold: true, padding: 18, font: '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif', italic: false, stroke: false }, opt || {});
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    g.font = (o.italic ? 'italic ' : '') + (o.bold ? '700 ' : '400 ') + o.fontSize + 'px ' + o.font;
    const tw = Math.max(1, Math.ceil(g.measureText(String(text)).width));
    const th = Math.ceil(o.fontSize * 1.3);
    c.width = Math.max(2, tw + o.padding * 2);
    c.height = Math.max(2, th + o.padding * 2);
    const x = c.getContext('2d');
    x.font = (o.italic ? 'italic ' : '') + (o.bold ? '700 ' : '400 ') + o.fontSize + 'px ' + o.font;
    x.textBaseline = 'middle';
    x.textAlign = 'left';
    if (o.stroke) {
      x.lineWidth = Math.max(2, o.fontSize * 0.06);
      x.strokeStyle = o.stroke;
      x.lineJoin = 'round';
      x.strokeText(String(text), o.padding, c.height / 2);
    }
    x.fillStyle = o.color;
    x.fillText(String(text), o.padding, c.height / 2);
    return { dataUrl: c.toDataURL('image/png'), width: c.width, height: c.height };
  }
  async function renderPageCanvas(pdfDoc, pageNum, scale) {
    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: scale || 1 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx2d = canvas.getContext('2d');
    ctx2d.fillStyle = '#ffffff';
    ctx2d.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx2d, viewport: viewport }).promise;
    return { canvas, page, viewport };
  }
  function zipAvailable() { return typeof window.JSZip === 'function'; }

  /* ======================================================================
     1. PDF 合并
     ====================================================================== */
  BT.pdfmerge = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="pmZone" tabindex="0" role="button" aria-label="选择或拖入 PDF 文件">
          <input type="file" id="pmFile" accept="application/pdf,.pdf" multiple hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择一个或多个 PDF，或直接拖进来</strong>
          <span>全部在本机浏览器合并，文件不会上传到任何服务器</span>
          <button class="btn btn-primary btn-sm" type="button" id="pmPick">选择 PDF</button>
        </div>
        <div class="alert alert-error" id="pmError" hidden></div>
        <div id="pmWork" hidden class="v27-stack">
          <div class="panel-row">
            <div class="v27-row">
              <span class="v27-tag v27-tag-acid" id="pmCount">0 个文件</span>
              <span class="v27-note" id="pmTotal">共 0 页</span>
            </div>
            <div class="v27-row">
              <button class="btn btn-secondary btn-sm" type="button" id="pmAdd">继续添加</button>
              <button class="btn btn-ghost btn-sm" type="button" id="pmClear">清空列表</button>
            </div>
          </div>
          <ul class="v27-list" id="pmList"></ul>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="pmRun">合并并下载 PDF</button>
            <button class="btn btn-ghost btn-sm" type="button" id="pmRev">反转顺序</button>
          </div>
          <div class="alert alert-info">合并顺序即列表顺序，可用 ↑ ↓ 调整。相同页面尺寸会原样保留；不同尺寸的页面也能各自保持原尺寸。</div>
          <div class="result-box" id="pmResult" hidden>
            <div class="result-head"><span class="result-title">合并完成</span><span class="hint" id="pmResultMeta"></span></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="pmAgain">再次下载</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#pmError', root), work = $('#pmWork', root), fileInput = $('#pmFile', root), zone = $('#pmZone', root), listEl = $('#pmList', root);
    let items = [], lastBlob = null, lastName = 'merged.pdf', busy = false;

    function render() {
      const totalPages = items.reduce((n, it) => n + it.pages, 0);
      const totalSize = items.reduce((n, it) => n + it.size, 0);
      $('#pmCount', root).textContent = items.length + ' 个文件';
      $('#pmTotal', root).textContent = '共 ' + totalPages + ' 页 · ' + K.fmtBytes(totalSize);
      listEl.innerHTML = items.map((it, i) => `
        <li class="v27-item">
          <span class="v27-tag">${i + 1}</span>
          <div class="v27-item-main">
            <span class="v27-item-title">${esc(it.name)}</span>
            <span class="v27-item-sub">${it.pages} 页 · ${K.fmtBytes(it.size)}</span>
          </div>
          <div class="v27-item-actions">
            <button class="v27-icon-btn" type="button" data-act="up" data-i="${i}" title="上移" ${i === 0 ? 'disabled' : ''}>↑</button>
            <button class="v27-icon-btn" type="button" data-act="down" data-i="${i}" title="下移" ${i === items.length - 1 ? 'disabled' : ''}>↓</button>
            <button class="v27-icon-btn" type="button" data-act="del" data-i="${i}" title="移除">✕</button>
          </div>
        </li>`).join('');
      $('#pmRun', root).disabled = items.length < 2 || busy;
      if (!items.length) work.hidden = true;
    }
    async function addFiles(files) {
      showErr(err, '');
      work.hidden = false;
      for (const f of files) {
        if (!/pdf$/i.test(f.name) && f.type !== 'application/pdf') { ctx.toast('已跳过非 PDF 文件：' + f.name); continue; }
        try {
          const loaded = await loadPdfDoc(f);
          items.push({ name: f.name, size: f.size, bytes: loaded.bytes, pages: loaded.pages });
        } catch (e) {
          showErr(err, f.name + '：' + e.message);
        }
      }
      render();
      if (items.length) $('#pmWork', root).hidden = false;
    }
    bindDrop(zone, fileInput, addFiles, true);
    $('#pmPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pmAdd', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pmClear', root).addEventListener('click', () => { items = []; lastBlob = null; $('#pmResult', root).hidden = true; work.hidden = true; });
    $('#pmRev', root).addEventListener('click', () => { items.reverse(); render(); });
    listEl.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-act]') : null;
      if (!b) return;
      const i = Number(b.dataset.i), act = b.dataset.act;
      if (act === 'del') items.splice(i, 1);
      if (act === 'up' && i > 0) { const t = items[i - 1]; items[i - 1] = items[i]; items[i] = t; }
      if (act === 'down' && i < items.length - 1) { const t = items[i + 1]; items[i + 1] = items[i]; items[i] = t; }
      render();
    });
    $('#pmRun', root).addEventListener('click', async () => {
      if (items.length < 2 || busy) return;
      busy = true;
      $('#pmRun', root).innerHTML = '<span class="v27-spinner"></span> 合并中…';
      showErr(err, '');
      try {
        const P = lib();
        const out = await P.PDFDocument.create();
        for (const it of items) {
          const src = await P.PDFDocument.load(it.bytes, { ignoreEncryption: true });
          const pages = await out.copyPages(src, src.getPageIndices());
          pages.forEach((p) => out.addPage(p));
        }
        const bytes = await out.save();
        lastBlob = blobFromBytes(bytes);
        lastName = 'merged-' + new Date().toISOString().slice(0, 10) + '.pdf';
        ctx.download(lastName, lastBlob);
        $('#pmResultMeta', root).textContent = out.getPageCount() + ' 页 · ' + K.fmtBytes(bytes.length);
        $('#pmResult', root).hidden = false;
        ctx.toast('PDF 已合并并开始下载');
      } catch (e) {
        showErr(err, e.message || '合并失败，请检查 PDF 文件。');
      }
      busy = false;
      $('#pmRun', root).textContent = '合并并下载 PDF';
    });
    $('#pmAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastName, lastBlob); });
  };

  /* ======================================================================
     2. PDF 拆分 / 提取页面
     ====================================================================== */
  BT.pdfsplit = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="psZone" tabindex="0" role="button" aria-label="选择或拖入 PDF 文件">
          <input type="file" id="psFile" accept="application/pdf,.pdf" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入一个 PDF 文件</strong>
          <span>提取指定页、逐页拆分或按范围分组，全部在本地完成</span>
          <button class="btn btn-primary btn-sm" type="button" id="psPick">选择 PDF</button>
        </div>
        <div class="alert alert-error" id="psError" hidden></div>
        <div id="psWork" hidden class="v27-stack">
          <div class="v27-row-between">
            <div class="v27-row"><span class="v27-tag v27-tag-acid" id="psMeta">—</span><span class="v27-note" id="psSize"></span></div>
            <button class="btn btn-ghost btn-sm" type="button" id="psChange">更换文件</button>
          </div>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="psMode">拆分方式</label>
              <select class="select select-sm" id="psMode">
                <option value="extract">提取指定页面，合并为一个 PDF</option>
                <option value="single">每一页拆成独立 PDF（ZIP）</option>
                <option value="groups">按范围分组（用 ; 分隔）</option>
              </select>
            </div>
            <div class="field opt-field" style="flex:1;min-width:200px"><label class="field-label" for="psRange" id="psRangeLabel">页码范围 <span>留空 = 全部页面</span></label><input class="input input-sm input-mono" id="psRange" type="text" placeholder="例如 1-3,5,8-10"></div>
          </div>
          <div class="alert alert-info" id="psHint">提取模式下，会把填写的页面按顺序合并成一个新的 PDF；重复页码会自动去重。</div>
          <button class="btn btn-primary" type="button" id="psRun">开始拆分并下载</button>
          <div class="result-box" id="psResult" hidden>
            <div class="result-head"><span class="result-title" id="psResultTitle">处理完成</span><span class="hint" id="psResultMeta"></span></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="psAgain">再次下载</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#psError', root), work = $('#psWork', root), fileInput = $('#psFile', root), zone = $('#psZone', root);
    let loaded = null, fileName = '', busy = false, lastBlob = null, lastName = '';
    let lastBlobList = null;

    function syncMode() {
      const mode = $('#psMode', root).value;
      const hint = $('#psHint', root);
      if (mode === 'extract') {
        $('#psRangeLabel', root).innerHTML = '页码范围 <span>留空 = 全部页面</span>';
        $('#psRange', root).placeholder = '例如 1-3,5,8-10';
        hint.textContent = '提取模式下，会把填写的页面按顺序合并成一个新的 PDF；重复页码会自动去重。';
      } else if (mode === 'single') {
        $('#psRangeLabel', root).innerHTML = '页码范围 <span>留空 = 每一页</span>';
        $('#psRange', root).placeholder = '例如 1-10，留空为全部';
        hint.textContent = '逐页拆分：每一页输出一个独立 PDF，并打包为 ZIP 下载。';
      } else {
        $('#psRangeLabel', root).innerHTML = '分组范围 <span>用 ; 分隔每组</span>';
        $('#psRange', root).placeholder = '例如 1-3;4-6;7-10';
        hint.textContent = '按分号分组，每组生成一个 PDF 并打包为 ZIP；如果只有一组，则直接下载单个 PDF。';
      }
    }
    async function loadFile(file) {
      showErr(err, '');
      if (!/pdf$/i.test(file.name) && file.type !== 'application/pdf') { showErr(err, '请选择 PDF 文件。'); return; }
      try {
        const l = await loadPdfDoc(file);
        loaded = l; fileName = file.name;
        work.hidden = false;
        $('#psMeta', root).textContent = fileName + ' · 共 ' + l.pages + ' 页';
        $('#psSize', root).textContent = K.fmtBytes(file.size);
        $('#psResult', root).hidden = true;
        syncMode();
      } catch (e) {
        showErr(err, e.message);
      }
    }
    async function extractDoc(indices) {
      const P = lib();
      const out = await P.PDFDocument.create();
      const copied = await out.copyPages(loaded.doc, indices);
      copied.forEach((p) => out.addPage(p));
      return await out.save();
    }
    bindDrop(zone, fileInput, (files) => loadFile(files[0]), false);
    $('#psPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#psChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#psMode', root).addEventListener('change', syncMode);
    $('#psRun', root).addEventListener('click', async () => {
      if (!loaded || busy) return;
      busy = true;
      showErr(err, '');
      const btn = $('#psRun', root);
      btn.innerHTML = '<span class="v27-spinner"></span> 处理中…';
      try {
        const mode = $('#psMode', root).value;
        const spec = $('#psRange', root).value.trim();
        const base = baseName(fileName);
        let blob, name, summary;
        if (mode === 'extract') {
          const idx = parseRanges(spec, loaded.pages);
          const bytes = await extractDoc(idx);
          blob = blobFromBytes(bytes);
          name = base + '-pages-' + idx.map((n) => n + 1).join('_').slice(0, 40) + '.pdf';
          summary = '已提取 ' + idx.length + ' 页';
        } else if (mode === 'single') {
          const idx = parseRanges(spec, loaded.pages);
          if (!zipAvailable()) throw new Error('ZIP 组件未加载，请刷新页面重试。');
          const zip = new window.JSZip();
          for (let k = 0; k < idx.length; k++) {
            const bytes = await extractDoc([idx[k]]);
            zip.file(base + '-p' + String(idx[k] + 1).padStart(3, '0') + '.pdf', bytes);
          }
          blob = await zip.generateAsync({ type: 'blob' });
          name = base + '-split.zip';
          summary = '已拆分为 ' + idx.length + ' 个独立 PDF';
        } else {
          const groups = spec.split(/[;；]+/).map((s) => s.trim()).filter(Boolean);
          if (!groups.length) throw new Error('请填写分组范围，例如 1-3;4-6。');
          const parsed = groups.map((g) => parseRanges(g, loaded.pages));
          if (parsed.length === 1) {
            const bytes = await extractDoc(parsed[0]);
            blob = blobFromBytes(bytes);
            name = base + '-group-1.pdf';
            summary = '已生成 1 个 PDF（' + parsed[0].length + ' 页）';
          } else {
            if (!zipAvailable()) throw new Error('ZIP 组件未加载，请刷新页面重试。');
            const zip = new window.JSZip();
            for (let k = 0; k < parsed.length; k++) {
              const bytes = await extractDoc(parsed[k]);
              zip.file(base + '-part' + (k + 1) + '.pdf', bytes);
            }
            blob = await zip.generateAsync({ type: 'blob' });
            name = base + '-groups.zip';
            summary = '已生成 ' + parsed.length + ' 个 PDF 分组';
          }
        }
        lastBlob = blob; lastName = name;
        ctx.download(name, blob);
        $('#psResultTitle', root).textContent = '处理完成';
        $('#psResultMeta', root).textContent = summary + ' · ' + K.fmtBytes(blob.size) + ' · ' + name;
        $('#psResult', root).hidden = false;
        ctx.toast('处理完成，已开始下载');
      } catch (e) {
        showErr(err, e.message || '拆分失败。');
      }
      busy = false;
      btn.textContent = '开始拆分并下载';
    });
    $('#psAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastName, lastBlob); });
  };

  /* ======================================================================
     3. PDF 页面管理（可视化排序 / 旋转 / 删除）
     ====================================================================== */
  BT.pdfpages = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="poZone" tabindex="0" role="button" aria-label="选择或拖入 PDF 文件">
          <input type="file" id="poFile" accept="application/pdf,.pdf" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入 PDF，可视化整理页面</strong>
          <span>调整顺序、旋转 90°、删除或恢复页面，不会上传文件</span>
          <button class="btn btn-primary btn-sm" type="button" id="poPick">选择 PDF</button>
        </div>
        <div class="alert alert-error" id="poError" hidden></div>
        <div id="poWork" hidden class="v27-stack">
          <div class="v27-row-between">
            <div class="v27-row">
              <span class="v27-tag v27-tag-acid" id="poMeta">—</span>
              <span class="v27-note" id="poCount"></span>
            </div>
            <div class="v27-row">
              <button class="btn btn-ghost btn-sm" type="button" id="poReset">恢复全部</button>
              <button class="btn btn-ghost btn-sm" type="button" id="poChange">更换文件</button>
            </div>
          </div>
          <div class="v27-note" id="poLoading" hidden><span class="v27-spinner"></span> 正在生成页面缩略图…</div>
          <div class="v27-thumb-grid" id="poGrid"></div>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="poRun">保存并下载整理后的 PDF</button>
            <span class="v27-note">删除只影响导出结果，原始文件不会被修改。</span>
          </div>
          <div class="alert alert-info">页面较多时缩略图生成需要几秒；超过 120 页只渲染前 120 页缩略图，后面的页面仍会按原顺序保留在导出结果末尾。</div>
          <div class="result-box" id="poResult" hidden>
            <div class="result-head"><span class="result-title">整理完成</span><span class="hint" id="poResultMeta"></span></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="poAgain">再次下载</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#poError', root), work = $('#poWork', root), fileInput = $('#poFile', root), zone = $('#poZone', root), grid = $('#poGrid', root);
    let loaded = null, fileName = '', items = [], pdfjsDoc = null, busy = false, lastBlob = null, lastName = '', renderToken = 0;

    function renderGrid() {
      const alive = items.filter((it) => !it.deleted).length;
      $('#poCount', root).textContent = '共 ' + items.length + ' 页 · 保留 ' + alive + ' 页 · 已删除 ' + (items.length - alive) + ' 页';
      grid.innerHTML = items.map((it, i) => `
        <div class="v27-thumb ${it.deleted ? 'is-deleted' : ''}" style="${it.deleted ? 'opacity:.42' : ''}">
          <div style="position:relative;min-height:100px;display:flex;align-items:center;justify-content:center">
            ${it.thumb ? `<img src="${it.thumb}" alt="第 ${it.orig + 1} 页缩略图" style="transform:rotate(${it.rotation}deg)">` : '<span class="v27-note">等待渲染…</span>'}
          </div>
          <div class="v27-thumb-meta"><span>第 ${it.orig + 1} 页 · ${it.origRot + it.rotation}°</span><span>${it.deleted ? '已删除' : '#' + (items.slice(0, i + 1).filter((x) => !x.deleted).length)}</span></div>
          <div class="v27-row" style="justify-content:space-between;gap:4px">
            <button class="v27-icon-btn" type="button" data-act="left" data-i="${i}" title="左移" ${i === 0 || it.deleted ? 'disabled' : ''}>←</button>
            <button class="v27-icon-btn" type="button" data-act="rot" data-i="${i}" title="顺时针旋转 90°" ${it.deleted ? 'disabled' : ''}>↻</button>
            <button class="v27-icon-btn" type="button" data-act="del" data-i="${i}" title="${it.deleted ? '恢复' : '删除'}" ${it.deleted ? '' : ''}>${it.deleted ? '↺' : '✕'}</button>
            <button class="v27-icon-btn" type="button" data-act="right" data-i="${i}" title="右移" ${i === items.length - 1 || it.deleted ? 'disabled' : ''}>→</button>
          </div>
        </div>`).join('');
    }
    async function prepare(file) {
      showErr(err, '');
      if (!/pdf$/i.test(file.name) && file.type !== 'application/pdf') { showErr(err, '请选择 PDF 文件。'); return; }
      const token = ++renderToken;
      busy = true;
      try {
        const [pdoc, pj] = await Promise.all([loadPdfDoc(file), loadPdfJsDoc(file)]);
        if (token !== renderToken) return;
        loaded = pdoc; pdfjsDoc = pj.doc; fileName = file.name;
        const origPage = pdoc.doc.getPage(1);
        items = Array.from({ length: pdoc.pages }, (_, i) => ({ orig: i, rotation: 0, origRot: 0, deleted: false, thumb: '' }));
        // read original rotation for each page
        for (let i = 0; i < pdoc.pages; i++) {
          try { items[i].origRot = pdoc.doc.getPage(i + 1).getRotation().angle || 0; } catch (e) { items[i].origRot = 0; }
        }
        void origPage;
        work.hidden = false;
        $('#poMeta', root).textContent = fileName + ' · ' + pdoc.pages + ' 页';
        $('#poResult', root).hidden = true;
        renderGrid();
        const limit = Math.min(pdoc.pages, 120);
        if (pdoc.pages > limit) showErr(err, '注意：共 ' + pdoc.pages + ' 页，这里只渲染前 ' + limit + ' 页缩略图，后 ' + (pdoc.pages - limit) + ' 页仍会原样保留在末尾。');
        $('#poLoading', root).hidden = false;
        for (let i = 0; i < limit; i++) {
          if (token !== renderToken) return;
          try {
            const page = await pdfjsDoc.getPage(i + 1);
            const base = page.getViewport({ scale: 1 });
            const scale = Math.min(1.2, 220 / Math.max(base.width, base.height));
            const vp = page.getViewport({ scale: scale });
            const c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(vp.width)); c.height = Math.max(1, Math.round(vp.height));
            const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
            await page.render({ canvasContext: g, viewport: vp }).promise;
            items[i].thumb = c.toDataURL('image/jpeg', 0.72);
            const img = grid.querySelectorAll('.v27-thumb')[i];
            if (img) {
              const holder = img.firstElementChild;
              holder.innerHTML = `<img src="${items[i].thumb}" alt="第 ${items[i].orig + 1} 页缩略图" style="transform:rotate(${items[i].rotation}deg)">`;
            }
          } catch (e) { /* ignore single page thumbnail failure */ }
        }
        if (token === renderToken) $('#poLoading', root).hidden = true;
      } catch (e) {
        showErr(err, e.message || '读取 PDF 失败。');
      }
      busy = false;
    }
    bindDrop(zone, fileInput, (files) => prepare(files[0]), false);
    $('#poPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#poChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#poReset', root).addEventListener('click', () => {
      if (!loaded) return;
      items.forEach((it) => { it.rotation = 0; it.deleted = false; });
      renderGrid();
    });
    grid.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-act]') : null;
      if (!b) return;
      const i = Number(b.dataset.i), act = b.dataset.act;
      if (act === 'del') items[i].deleted = !items[i].deleted;
      if (act === 'rot') items[i].rotation = (items[i].rotation + 90) % 360;
      if (act === 'left' && i > 0) { const t = items[i - 1]; items[i - 1] = items[i]; items[i] = t; }
      if (act === 'right' && i < items.length - 1) { const t = items[i + 1]; items[i + 1] = items[i]; items[i] = t; }
      renderGrid();
    });
    $('#poRun', root).addEventListener('click', async () => {
      if (!loaded || busy) return;
      const keep = items.filter((it) => !it.deleted);
      if (!keep.length) { showErr(err, '至少保留一页才能导出。'); return; }
      busy = true;
      showErr(err, '');
      const btn = $('#poRun', root);
      btn.innerHTML = '<span class="v27-spinner"></span> 保存中…';
      try {
        const P = lib();
        const out = await P.PDFDocument.create();
        for (const it of keep) {
          const [p] = await out.copyPages(loaded.doc, [it.orig]);
          const angle = (it.origRot + it.rotation) % 360;
          p.setRotation(P.degrees(angle));
          out.addPage(p);
        }
        const bytes = await out.save();
        lastBlob = blobFromBytes(bytes);
        lastName = baseName(fileName) + '-organized.pdf';
        ctx.download(lastName, lastBlob);
        $('#poResultMeta', root).textContent = keep.length + ' 页 · ' + K.fmtBytes(bytes.length);
        $('#poResult', root).hidden = false;
        ctx.toast('整理后的 PDF 已开始下载');
      } catch (e) {
        showErr(err, e.message || '保存失败。');
      }
      busy = false;
      btn.textContent = '保存并下载整理后的 PDF';
    });
    $('#poAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastName, lastBlob); });
  };

  /* ======================================================================
     4. PDF 转图片
     ====================================================================== */
  BT.pdf2img = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="piZone" tabindex="0" role="button" aria-label="选择或拖入 PDF 文件">
          <input type="file" id="piFile" accept="application/pdf,.pdf" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入 PDF，转成 PNG / JPEG / WebP 图片</strong>
          <span>使用 pdf.js 在本机渲染，可单张下载或打包 ZIP</span>
          <button class="btn btn-primary btn-sm" type="button" id="piPick">选择 PDF</button>
        </div>
        <div class="alert alert-error" id="piError" hidden></div>
        <div id="piWork" hidden class="v27-stack">
          <div class="v27-row-between">
            <div class="v27-row"><span class="v27-tag v27-tag-acid" id="piMeta">—</span></div>
            <button class="btn btn-ghost btn-sm" type="button" id="piChange">更换文件</button>
          </div>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="piFmt">输出格式</label><select class="select select-sm" id="piFmt"><option value="image/png">PNG（无损）</option><option value="image/jpeg">JPEG（体积小）</option><option value="image/webp">WebP</option></select></div>
            <div class="field opt-field"><label class="field-label" for="piScale">清晰度</label><select class="select select-sm" id="piScale"><option value="1">1×（约 72 DPI）</option><option value="1.5" selected>1.5×（约 108 DPI）</option><option value="2">2×（约 144 DPI）</option><option value="3">3×（约 216 DPI）</option></select></div>
            <div class="field opt-field"><label class="field-label" for="piQ">JPEG / WebP 质量 <span id="piQVal">0.92</span></label><input id="piQ" type="range" min="0.4" max="1" step="0.02" value="0.92" style="width:120px"></div>
            <div class="field opt-field" style="flex:1;min-width:160px"><label class="field-label" for="piRange">页码范围 <span>留空 = 全部</span></label><input class="input input-sm input-mono" id="piRange" type="text" placeholder="例如 1-3,5"></div>
          </div>
          <div class="grid-2">
            <div class="result-box">
              <div class="result-head"><span class="result-title">首张预览</span><span class="hint" id="piPrevMeta">—</span></div>
              <div class="v27-preview-stage" id="piPreview"><span class="v27-note">点击下方按钮生成预览</span></div>
            </div>
            <div class="result-box">
              <div class="result-head"><span class="result-title">输出设置</span></div>
              <ul class="plain-list">
                <li>1× 适合屏幕阅读，2× / 3× 适合打印或需要放大查看的文档。</li>
                <li>JPEG 会把透明区域填白；PNG 保留透明；WebP 兼顾体积与画质。</li>
                <li>多页输出会打包为 ZIP，并在下方列出每一页，可单独下载。</li>
              </ul>
              <div class="v27-stat-inline" id="piStats"></div>
            </div>
          </div>
          <div class="v27-row">
            <button class="btn btn-secondary" type="button" id="piPreviewBtn">刷新预览</button>
            <button class="btn btn-primary" type="button" id="piRun">转换为图片并下载</button>
          </div>
          <div class="result-box" id="piResult" hidden>
            <div class="result-head"><span class="result-title">转换结果</span><span class="hint" id="piResultMeta"></span></div>
            <div class="v27-row" style="margin-bottom:8px"><button class="btn btn-secondary btn-sm" type="button" id="piZip">打包下载全部 ZIP</button></div>
            <ul class="v27-list" id="piList"></ul>
          </div>
        </div>
      </div>`;
    const err = $('#piError', root), work = $('#piWork', root), fileInput = $('#piFile', root), zone = $('#piZone', root);
    let pdoc = null, pdfjsDoc = null, fileName = '', busy = false, outputs = [], zipBlob = null;
    function getOpts() {
      return {
        fmt: $('#piFmt', root).value,
        scale: Number($('#piScale', root).value) || 1.5,
        quality: Number($('#piQ', root).value) || 0.92,
        range: $('#piRange', root).value,
      };
    }
    function extOf(fmt) { return fmt === 'image/png' ? 'png' : fmt === 'image/webp' ? 'webp' : 'jpg'; }
    async function renderToCanvas(pageNum, scale, fmt) {
      const r = await renderPageCanvas(pdfjsDoc, pageNum, scale);
      const out = document.createElement('canvas');
      out.width = r.canvas.width; out.height = r.canvas.height;
      const g = out.getContext('2d');
      if (fmt === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height); }
      g.drawImage(r.canvas, 0, 0);
      return out;
    }
    async function loadFile(file) {
      showErr(err, '');
      if (!/pdf$/i.test(file.name) && file.type !== 'application/pdf') { showErr(err, '请选择 PDF 文件。'); return; }
      try {
        const l = await loadPdfJsDoc(file);
        pdfjsDoc = l.doc; pdoc = l; fileName = file.name;
        work.hidden = false;
        $('#piMeta', root).textContent = fileName + ' · ' + l.pages + ' 页';
        $('#piResult', root).hidden = true;
        outputs = []; zipBlob = null;
        await updatePreview();
      } catch (e) {
        showErr(err, e.message);
      }
    }
    async function updatePreview() {
      if (!pdfjsDoc) return;
      try {
        const o = getOpts();
        const idx = parseRanges(o.range, pdoc.pages);
        const pageNum = idx[0] + 1;
        const canvas = await renderToCanvas(pageNum, o.scale, o.fmt);
        const box = $('#piPreview', root);
        box.innerHTML = '';
        canvas.style.maxHeight = '320px';
        box.appendChild(canvas);
        $('#piPrevMeta', root).textContent = '第 ' + pageNum + ' 页 · ' + canvas.width + ' × ' + canvas.height + ' px';
        $('#piStats', root).innerHTML = '<span>可输出 <b>' + idx.length + '</b> 页</span><span>格式 <b>' + extOf(o.fmt).toUpperCase() + '</b></span><span>倍率 <b>' + o.scale + '×</b></span>';
      } catch (e) {
        $('#piPrevMeta', root).textContent = e.message;
      }
    }
    bindDrop(zone, fileInput, (files) => loadFile(files[0]), false);
    $('#piPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#piChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#piQ', root).addEventListener('input', () => { $('#piQVal', root).textContent = Number($('#piQ', root).value).toFixed(2).replace(/0$/, ''); });
    $('#piFmt', root).addEventListener('change', () => { $('#piQ', root).disabled = $('#piFmt', root).value === 'image/png'; updatePreview(); });
    $('#piScale', root).addEventListener('change', K.debounce(updatePreview, 50));
    $('#piRange', root).addEventListener('change', K.debounce(updatePreview, 50));
    $('#piPreviewBtn', root).addEventListener('click', updatePreview);
    $('#piRun', root).addEventListener('click', async () => {
      if (!pdfjsDoc || busy) return;
      busy = true;
      showErr(err, '');
      const btn = $('#piRun', root);
      btn.innerHTML = '<span class="v27-spinner"></span> 渲染中…';
      outputs.forEach((o) => URL.revokeObjectURL(o.url));
      outputs = []; zipBlob = null;
      try {
        const o = getOpts();
        const idx = parseRanges(o.range, pdoc.pages);
        if (idx.length > 80) throw new Error('一次最多转换 80 页，请缩小页码范围后分批处理。');
        for (let k = 0; k < idx.length; k++) {
          const pageNum = idx[k] + 1;
          const canvas = await renderToCanvas(pageNum, o.scale, o.fmt);
          const blob = await K.canvasToBlob(canvas, o.fmt, o.fmt === 'image/png' ? undefined : o.quality);
          const name = baseName(fileName) + '-p' + String(pageNum).padStart(3, '0') + '.' + extOf(o.fmt);
          outputs.push({ name, blob, url: URL.createObjectURL(blob), w: canvas.width, h: canvas.height, page: pageNum });
        }
        if (outputs.length === 1) {
          ctx.download(outputs[0].name, outputs[0].blob);
        } else {
          if (!zipAvailable()) throw new Error('ZIP 组件未加载，请刷新页面重试。');
          const zip = new window.JSZip();
          outputs.forEach((x) => zip.file(x.name, x.blob));
          zipBlob = await zip.generateAsync({ type: 'blob' });
          ctx.download(baseName(fileName) + '-images.zip', zipBlob);
        }
        $('#piList', root).innerHTML = outputs.map((x, i) => `
          <li class="v27-item">
            <span class="v27-tag">P${x.page}</span>
            <div class="v27-item-main"><span class="v27-item-title">${esc(x.name)}</span><span class="v27-item-sub">${x.w} × ${x.h} px · ${K.fmtBytes(x.blob.size)}</span></div>
            <div class="v27-item-actions"><button class="btn btn-ghost btn-sm" type="button" data-dl="${i}">下载</button></div>
          </li>`).join('');
        $('#piZip', root).style.display = outputs.length > 1 ? '' : 'none';
        $('#piResultMeta', root).textContent = outputs.length + ' 张图片' + (outputs.length > 1 ? ' · 已打包 ZIP 并开始下载' : ' · 已开始下载');
        $('#piResult', root).hidden = false;
        ctx.toast('转换完成，共 ' + outputs.length + ' 张图片');
      } catch (e) {
        showErr(err, e.message || '转换失败。');
      }
      busy = false;
      btn.textContent = '转换为图片并下载';
    });
    $('#piList', root).addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-dl]') : null;
      if (!b) return;
      const x = outputs[Number(b.dataset.dl)];
      if (x) ctx.download(x.name, x.blob);
    });
    $('#piZip', root).addEventListener('click', () => { if (zipBlob) ctx.download(baseName(fileName) + '-images.zip', zipBlob); });
  };

  /* ======================================================================
     5. 图片转 PDF
     ====================================================================== */
  BT.img2pdf = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="ipZone" tabindex="0" role="button" aria-label="选择或拖入图片文件">
          <input type="file" id="ipFile" accept="image/*" multiple hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入多张图片，合成一个 PDF</strong>
          <span>支持 JPG / PNG / WebP / GIF 首帧等浏览器可解码格式，全部本地处理</span>
          <button class="btn btn-primary btn-sm" type="button" id="ipPick">选择图片</button>
        </div>
        <div class="alert alert-error" id="ipError" hidden></div>
        <div id="ipWork" hidden class="v27-stack">
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="ipSize">纸张尺寸</label><select class="select select-sm" id="ipSize"><option value="auto">自适应图片（96 DPI 换算）</option><option value="a4" selected>A4（210 × 297 mm）</option><option value="a3">A3（297 × 420 mm）</option><option value="letter">Letter（8.5 × 11 in）</option></select></div>
            <div class="field opt-field"><label class="field-label" for="ipOrient">页面方向</label><select class="select select-sm" id="ipOrient"><option value="auto" selected>自动（跟随每张图片）</option><option value="portrait">竖版</option><option value="landscape">横版</option></select></div>
            <div class="field opt-field"><label class="field-label" for="ipMargin">页边距（mm）</label><input class="input input-sm input-mono" id="ipMargin" type="number" min="0" max="50" step="1" value="10" style="width:110px"></div>
            <div class="field opt-field"><label class="field-label" for="ipFit">图片适配</label><select class="select select-sm" id="ipFit"><option value="contain" selected>完整显示（留白）</option><option value="cover">铺满页面（居中裁剪）</option></select></div>
          </div>
          <div class="panel-row">
            <div class="v27-row"><span class="v27-tag v27-tag-acid" id="ipCount">0 张图片</span><span class="v27-note" id="ipMeta"></span></div>
            <div class="v27-row"><button class="btn btn-ghost btn-sm" type="button" id="ipAdd">继续添加</button><button class="btn btn-ghost btn-sm" type="button" id="ipClear">清空</button></div>
          </div>
          <ul class="v27-list" id="ipList"></ul>
          <div class="v27-row"><button class="btn btn-primary" type="button" id="ipRun">合成 PDF 并下载</button><span class="v27-note">图片按列表顺序逐页排列，可调整先后顺序。</span></div>
          <div class="result-box" id="ipResult" hidden>
            <div class="result-head"><span class="result-title">PDF 已生成</span><span class="hint" id="ipResultMeta"></span></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="ipAgain">再次下载</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#ipError', root), work = $('#ipWork', root), fileInput = $('#ipFile', root), zone = $('#ipZone', root), listEl = $('#ipList', root);
    let items = [], busy = false, lastBlob = null, lastSig = '';
    function render() {
      $('#ipCount', root).textContent = items.length + ' 张图片';
      $('#ipMeta', root).textContent = items.length ? '合计 ' + K.fmtBytes(items.reduce((n, it) => n + it.file.size, 0)) : '';
      listEl.innerHTML = items.map((it, i) => `
        <li class="v27-item">
          <span class="v27-tag">${i + 1}</span>
          <div class="v27-item-main">
            <span class="v27-item-title">${esc(it.name)}</span>
            <span class="v27-item-sub">${it.w} × ${it.h} px · ${K.fmtBytes(it.file.size)}</span>
          </div>
          <div class="v27-item-actions">
            <button class="v27-icon-btn" type="button" data-act="up" data-i="${i}" ${i === 0 ? 'disabled' : ''}>↑</button>
            <button class="v27-icon-btn" type="button" data-act="down" data-i="${i}" ${i === items.length - 1 ? 'disabled' : ''}>↓</button>
            <button class="v27-icon-btn" type="button" data-act="del" data-i="${i}">✕</button>
          </div>
        </li>`).join('');
      $('#ipRun', root).disabled = !items.length || busy;
    }
    async function addFiles(files) {
      showErr(err, '');
      for (const f of files) {
        if (!/^image\//.test(f.type || '')) { ctx.toast('已跳过非图片文件：' + f.name); continue; }
        if (f.size > 25 * 1024 * 1024) { showErr(err, '图片 ' + f.name + ' 超过 25MB，请先压缩后再试。'); continue; }
        try {
          const img = await K.loadImageFile(f);
          items.push({ file: f, name: f.name, img, w: img.naturalWidth, h: img.naturalHeight });
        } catch (e) {
          showErr(err, f.name + '：' + e.message);
        }
      }
      if (items.length) work.hidden = false;
      render();
    }
    bindDrop(zone, fileInput, addFiles, true);
    $('#ipPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#ipAdd', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#ipClear', root).addEventListener('click', () => { items = []; work.hidden = true; lastBlob = null; render(); });
    listEl.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-act]') : null;
      if (!b) return;
      const i = Number(b.dataset.i), act = b.dataset.act;
      if (act === 'del') items.splice(i, 1);
      if (act === 'up' && i > 0) { const t = items[i - 1]; items[i - 1] = items[i]; items[i] = t; }
      if (act === 'down' && i < items.length - 1) { const t = items[i + 1]; items[i + 1] = items[i]; items[i] = t; }
      if (!items.length) work.hidden = true;
      render();
    });
    function targetSize(opt, w, h) {
      if (opt.size === 'auto') return [w * 0.75, h * 0.75];
      const sizes = { a4: [595.28, 841.89], a3: [841.89, 1190.55], letter: [612, 792] };
      let [pw, ph] = sizes[opt.size] || sizes.a4;
      let landscape = false;
      if (opt.orient === 'landscape') landscape = true;
      else if (opt.orient === 'auto') landscape = w > h;
      if (landscape) { const t = pw; pw = ph; ph = t; }
      return [pw, ph];
    }
    async function embedImage(out, it) {
      const f = it.file;
      const ab = await K.readAsArrayBuffer(f);
      try {
        if (f.type === 'image/jpeg') return await out.embedJpg(ab);
        if (f.type === 'image/png') return await out.embedPng(ab);
      } catch (e) { /* fall through to canvas conversion */ }
      const c = document.createElement('canvas');
      c.width = it.w; c.height = it.h;
      c.getContext('2d').drawImage(it.img, 0, 0);
      const blob = await K.canvasToBlob(c, 'image/png');
      return await out.embedPng(await blob.arrayBuffer());
    }
    $('#ipRun', root).addEventListener('click', async () => {
      if (!items.length || busy) return;
      busy = true;
      showErr(err, '');
      const btn = $('#ipRun', root);
      btn.innerHTML = '<span class="v27-spinner"></span> 生成中…';
      render();
      try {
        const P = lib();
        const out = await P.PDFDocument.create();
        const opt = {
          size: $('#ipSize', root).value,
          orient: $('#ipOrient', root).value,
          margin: Math.max(0, Math.min(50, Number($('#ipMargin', root).value) || 0)),
          fit: $('#ipFit', root).value,
        };
        for (const it of items) {
          const [pw, ph] = targetSize(opt, it.w, it.h);
          const marginPt = opt.margin * PT_MM;
          const aw = Math.max(10, pw - marginPt * 2), ah = Math.max(10, ph - marginPt * 2);
          const page = out.addPage([pw, ph]);
          if (opt.fit === 'cover') {
            const s = Math.max(aw / it.w, ah / it.h);
            const sw = Math.min(it.w, aw / s), sh = Math.min(it.h, ah / s);
            const sx = (it.w - sw) / 2, sy = (it.h - sh) / 2;
            const c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(sw)); c.height = Math.max(1, Math.round(sh));
            c.getContext('2d').drawImage(it.img, sx, sy, sw, sh, 0, 0, c.width, c.height);
            const pngBlob = await K.canvasToBlob(c, 'image/png');
            const embed = await out.embedPng(await pngBlob.arrayBuffer());
            page.drawImage(embed, { x: marginPt, y: marginPt, width: aw, height: ah });
          } else {
            const embed = await embedImage(out, it);
            const s = Math.min(aw / it.w, ah / it.h);
            const dw = it.w * s, dh = it.h * s;
            page.drawImage(embed, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
          }
        }
        const bytes = await out.save();
        lastBlob = blobFromBytes(bytes);
        lastSig = 'images-' + Date.now() + '.pdf';
        ctx.download(lastSig, lastBlob);
        $('#ipResultMeta', root).textContent = out.getPageCount() + ' 页 · ' + K.fmtBytes(bytes.length);
        $('#ipResult', root).hidden = false;
        ctx.toast('PDF 已生成并开始下载');
      } catch (e) {
        showErr(err, e.message || '生成 PDF 失败。');
      }
      busy = false;
      btn.textContent = '合成 PDF 并下载';
      render();
    });
    $('#ipAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastSig, lastBlob); });
  };

  /* ======================================================================
     6. PDF 加水印
     ====================================================================== */
  BT.pdfwatermark = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="pwZone" tabindex="0" role="button" aria-label="选择或拖入 PDF 文件">
          <input type="file" id="pwFile" accept="application/pdf,.pdf" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入 PDF，批量添加文字水印</strong>
          <span>支持中文水印、角度、透明度与平铺，全部在本机完成</span>
          <button class="btn btn-primary btn-sm" type="button" id="pwPick">选择 PDF</button>
        </div>
        <div class="alert alert-error" id="pwError" hidden></div>
        <div id="pwWork" hidden class="v27-stack">
          <div class="v27-row-between">
            <div class="v27-row"><span class="v27-tag v27-tag-acid" id="pwMeta">—</span></div>
            <button class="btn btn-ghost btn-sm" type="button" id="pwChange">更换文件</button>
          </div>
          <div class="field"><label class="field-label" for="pwText">水印文字 <span>支持中文</span></label><input class="input" id="pwText" type="text" value="内部资料 · 请勿外传" maxlength="60"></div>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="pwLayout">排布</label><select class="select select-sm" id="pwLayout"><option value="single" selected>居中单个</option><option value="tile">整页平铺</option></select></div>
            <div class="field opt-field"><label class="field-label" for="pwColor">颜色</label><select class="select select-sm" id="pwColor"><option value="#111111">深炭黑</option><option value="#999999" selected>中灰</option><option value="#D4FF33">荧光黄绿</option><option value="#FFFFFF">白色</option></select></div>
            <div class="field opt-field"><label class="field-label" for="pwSize">字号（pt） <span id="pwSizeVal">42</span></label><input id="pwSize" type="range" min="12" max="96" step="2" value="42" style="width:130px"></div>
            <div class="field opt-field"><label class="field-label" for="pwAngle">旋转角度 <span id="pwAngleVal">-30°</span></label><input id="pwAngle" type="range" min="-90" max="90" step="5" value="-30" style="width:130px"></div>
            <div class="field opt-field"><label class="field-label" for="pwOpacity">透明度 <span id="pwOpacityVal">0.14</span></label><input id="pwOpacity" type="range" min="0.04" max="0.8" step="0.02" value="0.14" style="width:130px"></div>
          </div>
          <div class="v27-row"><button class="btn btn-primary" type="button" id="pwRun">添加水印并下载 PDF</button><span class="v27-note">水印以矢量图片嵌入，文字不会乱码；透明度越低越隐蔽。</span></div>
          <div class="result-box" id="pwResult" hidden>
            <div class="result-head"><span class="result-title">水印已添加</span><span class="hint" id="pwResultMeta"></span></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="pwAgain">再次下载</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#pwError', root), work = $('#pwWork', root), fileInput = $('#pwFile', root), zone = $('#pwZone', root);
    let loaded = null, fileName = '', busy = false, lastBlob = null, lastName = '';
    function syncLabels() {
      $('#pwSizeVal', root).textContent = $('#pwSize', root).value;
      $('#pwAngleVal', root).textContent = $('#pwAngle', root).value + '°';
      $('#pwOpacityVal', root).textContent = Number($('#pwOpacity', root).value).toFixed(2);
    }
    async function loadFile(file) {
      showErr(err, '');
      try {
        loaded = await loadPdfDoc(file); fileName = file.name;
        work.hidden = false;
        $('#pwMeta', root).textContent = fileName + ' · ' + loaded.pages + ' 页';
        $('#pwResult', root).hidden = true;
      } catch (e) { showErr(err, e.message); }
    }
    bindDrop(zone, fileInput, (files) => loadFile(files[0]), false);
    $('#pwPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pwChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    ['pwSize', 'pwAngle', 'pwOpacity'].forEach((id) => $('#' + id, root).addEventListener('input', syncLabels));
    $('#pwRun', root).addEventListener('click', async () => {
      if (!loaded || busy) return;
      const text = $('#pwText', root).value.trim() || '内部资料';
      busy = true;
      showErr(err, '');
      const btn = $('#pwRun', root);
      btn.innerHTML = '<span class="v27-spinner"></span> 处理中…';
      try {
        const P = lib();
        const doc = await P.PDFDocument.load(loaded.bytes, { ignoreEncryption: true });
        const img = textDataUrl(text, { fontSize: 64, color: $('#pwColor', root).value });
        const png = await doc.embedPng(img.dataUrl);
        const fontPt = Number($('#pwSize', root).value) || 42;
        const scale = fontPt / 64;
        const drawW = img.width * scale, drawH = img.height * scale;
        const angle = Number($('#pwAngle', root).value) || 0;
        const opacity = Math.max(0.02, Math.min(1, Number($('#pwOpacity', root).value) || 0.14));
        const layout = $('#pwLayout', root).value;
        const pages = doc.getPages();
        for (const page of pages) {
          const { width: pw, height: ph } = page.getSize();
          if (layout === 'single') {
            const ratio = Math.min(1, (pw * 0.72) / drawW);
            const w = drawW * ratio, h = drawH * ratio;
            // pdf-lib 的 rotate 以图片左下角为锚点；按旋转后的包围盒计算锚点，让水印视觉中心落在页面中心
            const rad = angle * Math.PI / 180;
            const c = Math.cos(rad), s = Math.sin(rad), absS = Math.abs(s);
            const rw = w * c + h * absS;
            const minX = s > 0 ? -h * s : 0;
            const minY = s < 0 ? w * s : 0;
            const maxY = s < 0 ? h * c : w * s + h * c;
            const x = (pw - rw) / 2 - minX;
            const y = (ph - minY - maxY) / 2;
            page.drawImage(png, { x: x, y: y, width: w, height: h, opacity: opacity, rotate: P.degrees(angle) });
          } else {
            const ratio = Math.min(1, (pw * 0.5) / drawW);
            const w = drawW * ratio, h = drawH * ratio;
            const gapX = w * 1.25, gapY = h * 4.2;
            let row = 0;
            for (let y = -h * 2; y < ph + h * 2; y += gapY, row++) {
              const offset = row % 2 ? gapX / 2 : 0;
              for (let x = -w + offset; x < pw + w; x += gapX) {
                page.drawImage(png, { x: x, y: y, width: w, height: h, opacity: opacity, rotate: P.degrees(angle) });
              }
            }
          }
        }
        const bytes = await doc.save();
        lastBlob = blobFromBytes(bytes);
        lastName = baseName(fileName) + '-watermarked.pdf';
        ctx.download(lastName, lastBlob);
        $('#pwResultMeta', root).textContent = pages.length + ' 页 · ' + K.fmtBytes(bytes.length);
        $('#pwResult', root).hidden = false;
        ctx.toast('水印已添加并开始下载');
      } catch (e) {
        showErr(err, e.message || '添加水印失败。');
      }
      busy = false;
      btn.textContent = '添加水印并下载 PDF';
    });
    $('#pwAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastName, lastBlob); });
    syncLabels();
  };

  /* ======================================================================
     7. PDF 加页码
     ====================================================================== */
  BT.pdfpagenum = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="pnZone" tabindex="0" role="button" aria-label="选择或拖入 PDF 文件">
          <input type="file" id="pnFile" accept="application/pdf,.pdf" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入 PDF，为每一页添加页码</strong>
          <span>支持中文格式、起始页码、跳过首页与 6 个位置</span>
          <button class="btn btn-primary btn-sm" type="button" id="pnPick">选择 PDF</button>
        </div>
        <div class="alert alert-error" id="pnError" hidden></div>
        <div id="pnWork" hidden class="v27-stack">
          <div class="v27-row-between">
            <div class="v27-row"><span class="v27-tag v27-tag-acid" id="pnMeta">—</span></div>
            <button class="btn btn-ghost btn-sm" type="button" id="pnChange">更换文件</button>
          </div>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="pnFmt">页码格式</label><select class="select select-sm" id="pnFmt">
              <option value="{n}">1（仅数字）</option>
              <option value="{n} / {total}" selected>1 / 12</option>
              <option value="第 {n} 页">第 1 页</option>
              <option value="第 {n} 页 / 共 {total} 页">第 1 页 / 共 12 页</option>
              <option value="- {n} -">- 1 -</option>
              <option value="Page {n} of {total}">Page 1 of 12</option>
            </select></div>
            <div class="field opt-field"><label class="field-label" for="pnPos">位置</label><select class="select select-sm" id="pnPos">
              <option value="bottom-center" selected>页脚 · 居中</option>
              <option value="bottom-right">页脚 · 右侧</option>
              <option value="bottom-left">页脚 · 左侧</option>
              <option value="top-center">页眉 · 居中</option>
              <option value="top-right">页眉 · 右侧</option>
              <option value="top-left">页眉 · 左侧</option>
            </select></div>
            <div class="field opt-field"><label class="field-label" for="pnStart">起始数字</label><input class="input input-sm input-mono" id="pnStart" type="number" min="0" step="1" value="1" style="width:100px"></div>
            <div class="field opt-field"><label class="field-label" for="pnSize">字号（pt） <span id="pnSizeVal">12</span></label><input id="pnSize" type="range" min="8" max="24" step="1" value="12" style="width:110px"></div>
            <div class="field opt-field"><label class="field-label" for="pnColor">颜色</label><select class="select select-sm" id="pnColor"><option value="#111111" selected>深炭黑</option><option value="#777777">中灰</option><option value="#FFFFFF">白色</option></select></div>
            <label class="switch" for="pnSkip"><input type="checkbox" id="pnSkip"><span class="switch-track" aria-hidden="true"></span><span>跳过第 1 页</span></label>
          </div>
          <div class="v27-row"><button class="btn btn-primary" type="button" id="pnRun">添加页码并下载 PDF</button><span class="v27-note">页码以透明图片绘制，中文/英文/数字都不会乱码。</span></div>
          <div class="result-box" id="pnResult" hidden>
            <div class="result-head"><span class="result-title">页码已添加</span><span class="hint" id="pnResultMeta"></span></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="pnAgain">再次下载</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#pnError', root), work = $('#pnWork', root), fileInput = $('#pnFile', root), zone = $('#pnZone', root);
    let loaded = null, fileName = '', busy = false, lastBlob = null, lastName = '';
    async function loadFile(file) {
      showErr(err, '');
      try {
        loaded = await loadPdfDoc(file); fileName = file.name;
        work.hidden = false;
        $('#pnMeta', root).textContent = fileName + ' · ' + loaded.pages + ' 页';
        $('#pnResult', root).hidden = true;
      } catch (e) { showErr(err, e.message); }
    }
    bindDrop(zone, fileInput, (files) => loadFile(files[0]), false);
    $('#pnPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pnChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pnSize', root).addEventListener('input', () => { $('#pnSizeVal', root).textContent = $('#pnSize', root).value; });
    $('#pnRun', root).addEventListener('click', async () => {
      if (!loaded || busy) return;
      busy = true;
      showErr(err, '');
      const btn = $('#pnRun', root);
      btn.innerHTML = '<span class="v27-spinner"></span> 处理中…';
      try {
        const P = lib();
        const doc = await P.PDFDocument.load(loaded.bytes, { ignoreEncryption: true });
        const pages = doc.getPages();
        const total = pages.length;
        const fmt = $('#pnFmt', root).value;
        const pos = $('#pnPos', root).value;
        const start = Math.max(0, Math.round(Number($('#pnStart', root).value) || 0));
        const fontPt = Number($('#pnSize', root).value) || 12;
        const color = $('#pnColor', root).value;
        const skipFirst = $('#pnSkip', root).checked;
        const scale = fontPt / 64;
        const margin = fontPt * 1.7;
        for (let i = 0; i < total; i++) {
          if (skipFirst && i === 0) continue;
          const n = start + i;
          const text = fmt.replace(/\{n\}/g, String(n)).replace(/\{total\}/g, String(total));
          const img = textDataUrl(text, { fontSize: 64, color: color, bold: false, padding: 12 });
          const png = await doc.embedPng(img.dataUrl);
          const w = img.width * scale, h = img.height * scale;
          const page = pages[i];
          const { width: pw, height: ph } = page.getSize();
          let x = (pw - w) / 2;
          if (pos.endsWith('left')) x = margin;
          if (pos.endsWith('right')) x = pw - margin - w;
          let y = margin;
          if (pos.startsWith('top')) y = ph - margin - h;
          page.drawImage(png, { x: x, y: y, width: w, height: h, opacity: 1 });
        }
        const bytes = await doc.save();
        lastBlob = blobFromBytes(bytes);
        lastName = baseName(fileName) + '-numbered.pdf';
        ctx.download(lastName, lastBlob);
        $('#pnResultMeta', root).textContent = '已为 ' + (skipFirst ? total - 1 : total) + ' 页添加页码 · ' + K.fmtBytes(bytes.length);
        $('#pnResult', root).hidden = false;
        ctx.toast('页码已添加并开始下载');
      } catch (e) {
        showErr(err, e.message || '添加页码失败。');
      }
      busy = false;
      btn.textContent = '添加页码并下载 PDF';
    });
    $('#pnAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastName, lastBlob); });
  };

  /* ======================================================================
     8. PDF 元数据修改
     ====================================================================== */
  BT.pdfmeta = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="pdZone" tabindex="0" role="button" aria-label="选择或拖入 PDF 文件">
          <input type="file" id="pdFile" accept="application/pdf,.pdf" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入 PDF，查看并修改文档属性</strong>
          <span>标题、作者、主题、关键词，全部在浏览器本地读写</span>
          <button class="btn btn-primary btn-sm" type="button" id="pdPick">选择 PDF</button>
        </div>
        <div class="alert alert-error" id="pdError" hidden></div>
        <div id="pdWork" hidden class="v27-stack">
          <div class="v27-row-between">
            <div class="v27-row"><span class="v27-tag v27-tag-acid" id="pdMeta">—</span></div>
            <button class="btn btn-ghost btn-sm" type="button" id="pdChange">更换文件</button>
          </div>
          <div class="v27-grid-2">
            <div class="field"><label class="field-label" for="pdTitle">标题（Title）</label><input class="input" id="pdTitle" type="text" placeholder="文档标题"></div>
            <div class="field"><label class="field-label" for="pdAuthor">作者（Author）</label><input class="input" id="pdAuthor" type="text" placeholder="作者 / 机构"></div>
            <div class="field"><label class="field-label" for="pdSubject">主题（Subject）</label><input class="input" id="pdSubject" type="text" placeholder="文档主题或摘要"></div>
            <div class="field"><label class="field-label" for="pdKeywords">关键词（Keywords） <span>用逗号分隔</span></label><input class="input" id="pdKeywords" type="text" placeholder="工具, PDF, cfi.ccwu.cc"></div>
          </div>
          <div class="result-box">
            <div class="result-head"><span class="result-title">当前文档信息</span></div>
            <div class="v27-dict-result" id="pdInfo"></div>
          </div>
          <div class="v27-row"><button class="btn btn-primary" type="button" id="pdRun">保存元数据并下载 PDF</button><button class="btn btn-ghost btn-sm" type="button" id="pdClear">清空所有元数据</button></div>
          <div class="alert alert-info">PDF 阅读器显示的“创建工具 / 生成器”由文件内部决定，这里只会修改文档信息字典；修改后的文件会重新保存。</div>
          <div class="result-box" id="pdResult" hidden>
            <div class="result-head"><span class="result-title">元数据已保存</span><span class="hint" id="pdResultMeta"></span></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="pdAgain">再次下载</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#pdError', root), work = $('#pdWork', root), fileInput = $('#pdFile', root), zone = $('#pdZone', root);
    let loaded = null, fileName = '', busy = false, lastBlob = null, lastName = '';
    function safe(fn) { try { return fn(); } catch (e) { return ''; } }
    async function loadFile(file) {
      showErr(err, '');
      try {
        const l = await loadPdfDoc(file);
        loaded = l; fileName = file.name;
        const d = l.doc;
        const info = {
          title: safe(() => d.getTitle()) || '',
          author: safe(() => d.getAuthor()) || '',
          subject: safe(() => d.getSubject()) || '',
          keywords: (() => { const k = safe(() => d.getKeywords()); return Array.isArray(k) ? k.join(', ') : (k || ''); })(),
          creator: safe(() => d.getCreator()) || '',
          producer: safe(() => d.getProducer()) || '',
          created: (() => { const v = safe(() => d.getCreationDate()); return v instanceof Date && !isNaN(v) ? v.toLocaleString('zh-CN') : ''; })(),
          modified: (() => { const v = safe(() => d.getModificationDate()); return v instanceof Date && !isNaN(v) ? v.toLocaleString('zh-CN') : ''; })(),
        };
        $('#pdTitle', root).value = info.title;
        $('#pdAuthor', root).value = info.author;
        $('#pdSubject', root).value = info.subject;
        $('#pdKeywords', root).value = info.keywords;
        const rows = [
          ['页数', l.pages + ' 页'],
          ['文件大小', K.fmtBytes(file.size)],
          ['创建时间', info.created || '—'],
          ['修改时间', info.modified || '—'],
          ['创建工具', info.creator || '—'],
          ['生成器', info.producer || '—'],
        ];
        $('#pdInfo', root).innerHTML = rows.map(([k, v]) => `<div class="v27-dict-card"><b>${esc(v)}</b><span>${esc(k)}</span></div>`).join('');
        work.hidden = false;
        $('#pdMeta', root).textContent = fileName + ' · ' + l.pages + ' 页';
        $('#pdResult', root).hidden = true;
      } catch (e) { showErr(err, e.message); }
    }
    bindDrop(zone, fileInput, (files) => loadFile(files[0]), false);
    $('#pdPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pdChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pdClear', root).addEventListener('click', () => {
      ['pdTitle', 'pdAuthor', 'pdSubject', 'pdKeywords'].forEach((id) => { $('#' + id, root).value = ''; });
    });
    $('#pdRun', root).addEventListener('click', async () => {
      if (!loaded || busy) return;
      busy = true;
      showErr(err, '');
      const btn = $('#pdRun', root);
      btn.innerHTML = '<span class="v27-spinner"></span> 保存中…';
      try {
        const P = lib();
        const doc = await P.PDFDocument.load(loaded.bytes, { ignoreEncryption: true });
        const title = $('#pdTitle', root).value.trim();
        const author = $('#pdAuthor', root).value.trim();
        const subject = $('#pdSubject', root).value.trim();
        const kws = $('#pdKeywords', root).value.split(/[,，]+/).map((s) => s.trim()).filter(Boolean);
        doc.setTitle(title);
        doc.setAuthor(author);
        doc.setSubject(subject);
        try { doc.setKeywords(kws); } catch (e) { doc.setKeywords(kws.length ? kws : []); }
        doc.setModificationDate(new Date());
        const bytes = await doc.save();
        lastBlob = blobFromBytes(bytes);
        lastName = baseName(fileName) + '-meta.pdf';
        ctx.download(lastName, lastBlob);
        $('#pdResultMeta', root).textContent = K.fmtBytes(bytes.length) + ' · ' + lastName;
        $('#pdResult', root).hidden = false;
        ctx.toast('元数据已保存并开始下载');
      } catch (e) {
        showErr(err, e.message || '保存元数据失败。');
      }
      busy = false;
      btn.textContent = '保存元数据并下载 PDF';
    });
    $('#pdAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastName, lastBlob); });
  };

  /* ======================================================================
     9. PDF 页面尺寸与裁剪
     ====================================================================== */
  BT.pdfcrop = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="pcZone" tabindex="0" role="button" aria-label="选择或拖入 PDF 文件">
          <input type="file" id="pcFile" accept="application/pdf,.pdf" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入 PDF，调整纸张尺寸或裁剪边距</strong>
          <span>改为 A4 / A3 / Letter / A5，或按毫米裁剪四边</span>
          <button class="btn btn-primary btn-sm" type="button" id="pcPick">选择 PDF</button>
        </div>
        <div class="alert alert-error" id="pcError" hidden></div>
        <div id="pcWork" hidden class="v27-stack">
          <div class="v27-row-between">
            <div class="v27-row"><span class="v27-tag v27-tag-acid" id="pcMeta">—</span></div>
            <button class="btn btn-ghost btn-sm" type="button" id="pcChange">更换文件</button>
          </div>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="pcMode">处理方式</label><select class="select select-sm" id="pcMode"><option value="resize" selected>调整页面尺寸（缩放适配纸张）</option><option value="crop">裁剪四边（隐藏边缘内容）</option></select></div>
            <div class="field opt-field" id="pcTargetWrap"><label class="field-label" for="pcTarget">目标纸张</label><select class="select select-sm" id="pcTarget"><option value="a4" selected>A4 · 210 × 297 mm</option><option value="a3">A3 · 297 × 420 mm</option><option value="letter">Letter · 216 × 279 mm</option><option value="a5">A5 · 148 × 210 mm</option></select></div>
            <div class="field opt-field" id="pcAutoWrap"><label class="field-label" for="pcAutoOrient">&nbsp;</label><label class="switch" for="pcAutoOrient"><input type="checkbox" id="pcAutoOrient" checked><span class="switch-track" aria-hidden="true"></span><span>横版内容自动横向</span></label></div>
          </div>
          <div class="v27-grid-2" id="pcCropFields" hidden>
            <div class="field"><label class="field-label" for="pcLeft">左 / 右裁剪 (mm)</label><div class="v27-row"><input class="input input-sm input-mono" id="pcLeft" type="number" min="0" max="100" value="10" style="width:90px"><span class="v27-note">左</span><input class="input input-sm input-mono" id="pcRight" type="number" min="0" max="100" value="10" style="width:90px"><span class="v27-note">右</span></div></div>
            <div class="field"><label class="field-label" for="pcTop">上 / 下裁剪 (mm)</label><div class="v27-row"><input class="input input-sm input-mono" id="pcTop" type="number" min="0" max="100" value="10" style="width:90px"><span class="v27-note">上</span><input class="input input-sm input-mono" id="pcBottom" type="number" min="0" max="100" value="10" style="width:90px"><span class="v27-note">下</span></div></div>
          </div>
          <div class="alert alert-info" id="pcHint">调整尺寸会把原页面作为矢量内容嵌入新纸张并居中缩放，尽量保持清晰度；原页面比例不同会留白。</div>
          <div class="v27-row"><button class="btn btn-primary" type="button" id="pcRun">处理并下载 PDF</button></div>
          <div class="result-box" id="pcResult" hidden>
            <div class="result-head"><span class="result-title">处理完成</span><span class="hint" id="pcResultMeta"></span></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="pcAgain">再次下载</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#pcError', root), work = $('#pcWork', root), fileInput = $('#pcFile', root), zone = $('#pcZone', root);
    let loaded = null, fileName = '', busy = false, lastBlob = null, lastName = '';
    const SIZES = { a4: [595.28, 841.89], a3: [841.89, 1190.55], letter: [612, 792], a5: [419.53, 595.28] };
    function syncMode() {
      const crop = $('#pcMode', root).value === 'crop';
      $('#pcCropFields', root).hidden = !crop;
      $('#pcTargetWrap', root).hidden = crop;
      $('#pcAutoWrap', root).hidden = crop;
      $('#pcHint', root).textContent = crop
        ? '裁剪只是缩小页面的可见区域（CropBox），被裁掉的内容仍保留在文件内部；如需彻底去除，请先打印为 PDF。'
        : '调整尺寸会把原页面作为矢量内容嵌入新纸张并居中缩放，尽量保持清晰度；原页面比例不同会留白。';
    }
    async function loadFile(file) {
      showErr(err, '');
      try {
        loaded = await loadPdfDoc(file); fileName = file.name;
        work.hidden = false;
        const first = loaded.doc.getPage(1);
        const sz = first.getSize();
        $('#pcMeta', root).textContent = fileName + ' · ' + loaded.pages + ' 页 · 首页 ' + Math.round(sz.width / PT_MM) + ' × ' + Math.round(sz.height / PT_MM) + ' mm';
        $('#pcResult', root).hidden = true;
        syncMode();
      } catch (e) { showErr(err, e.message); }
    }
    bindDrop(zone, fileInput, (files) => loadFile(files[0]), false);
    $('#pcPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pcChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pcMode', root).addEventListener('change', syncMode);
    $('#pcRun', root).addEventListener('click', async () => {
      if (!loaded || busy) return;
      busy = true;
      showErr(err, '');
      const btn = $('#pcRun', root);
      btn.innerHTML = '<span class="v27-spinner"></span> 处理中…';
      try {
        const P = lib();
        const mode = $('#pcMode', root).value;
        let bytes, summary;
        if (mode === 'resize') {
          const [tw0, th0] = SIZES[$('#pcTarget', root).value] || SIZES.a4;
          const autoOrient = $('#pcAutoOrient', root).checked;
          const src = await P.PDFDocument.load(loaded.bytes, { ignoreEncryption: true });
          const out = await P.PDFDocument.create();
          for (const sp of src.getPages()) {
            const s = sp.getSize();
            let tw = tw0, th = th0;
            if (autoOrient && s.width > s.height) { tw = th0; th = tw0; }
            const np = out.addPage([tw, th]);
            const emb = await out.embedPage(sp);
            const sc = Math.min(tw / s.width, th / s.height);
            const dw = s.width * sc, dh = s.height * sc;
            np.drawPage(emb, { x: (tw - dw) / 2, y: (th - dh) / 2, xScale: sc, yScale: sc });
          }
          bytes = await out.save();
          summary = '已调整 ' + out.getPageCount() + ' 页';
        } else {
          const doc = await P.PDFDocument.load(loaded.bytes, { ignoreEncryption: true });
          const l = Math.max(0, Number($('#pcLeft', root).value) || 0) * PT_MM;
          const r = Math.max(0, Number($('#pcRight', root).value) || 0) * PT_MM;
          const t = Math.max(0, Number($('#pcTop', root).value) || 0) * PT_MM;
          const b = Math.max(0, Number($('#pcBottom', root).value) || 0) * PT_MM;
          const pages = doc.getPages();
          pages.forEach((page) => {
            const { width: pw, height: ph } = page.getSize();
            const x = l, y = b, w = pw - l - r, h = ph - t - b;
            if (w < 20 || h < 20) throw new Error('裁剪边距过大，页面内容区域不足 20pt。');
            page.setCropBox(x, y, w, h);
          });
          bytes = await doc.save();
          summary = '已裁剪 ' + pages.length + ' 页（可见区域）';
        }
        lastBlob = blobFromBytes(bytes);
        lastName = baseName(fileName) + (mode === 'resize' ? '-resized.pdf' : '-cropped.pdf');
        ctx.download(lastName, lastBlob);
        $('#pcResultMeta', root).textContent = summary + ' · ' + K.fmtBytes(bytes.length);
        $('#pcResult', root).hidden = false;
        ctx.toast('处理完成并开始下载');
      } catch (e) {
        showErr(err, e.message || '处理失败。');
      }
      busy = false;
      btn.textContent = '处理并下载 PDF';
    });
    $('#pcAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastName, lastBlob); });
  };

  /* ======================================================================
     10. PDF 签名
     ====================================================================== */
  BT.pdfsign = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="pgZone" tabindex="0" role="button" aria-label="选择或拖入 PDF 文件">
          <input type="file" id="pgFile" accept="application/pdf,.pdf" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入 PDF，在指定位置添加手写签名</strong>
          <span>手写或输入文字生成签名，点击预览定位，文件不上传</span>
          <button class="btn btn-primary btn-sm" type="button" id="pgPick">选择 PDF</button>
        </div>
        <div class="alert alert-error" id="pgError" hidden></div>
        <div id="pgWork" hidden class="v27-stack">
          <div class="v27-row-between">
            <div class="v27-row"><span class="v27-tag v27-tag-acid" id="pgMeta">—</span></div>
            <button class="btn btn-ghost btn-sm" type="button" id="pgChange">更换文件</button>
          </div>
          <div class="v27-grid-2">
            <div class="v27-stack">
              <div class="panel-row">
                <div class="seg" id="pgSeg">
                  <button type="button" class="is-active" data-mode="draw">手写签名</button>
                  <button type="button" data-mode="type">输入文字</button>
                </div>
                <button class="btn btn-ghost btn-sm" type="button" id="pgClear">清空重写</button>
              </div>
              <div id="pgDrawWrap">
                <canvas class="v27-handwriting" id="pgPad" width="560" height="150"></canvas>
                <div class="v27-note" style="margin-top:6px">在上方白色画布里按住鼠标 / 手指书写签名。</div>
              </div>
              <div id="pgTypeWrap" hidden>
                <div class="v27-row">
                  <input class="input" id="pgTypeText" type="text" placeholder="输入姓名，例如 张三" maxlength="20" style="flex:1;min-width:140px">
                  <select class="select select-sm" id="pgTypeFont" style="width:150px">
                    <option value="kai" selected>楷体 / 手写感</option>
                    <option value="song">宋体</option>
                    <option value="hei">黑体</option>
                    <option value="script">英文花体</option>
                  </select>
                  <button class="btn btn-secondary btn-sm" type="button" id="pgTypeGen">生成签名</button>
                </div>
                <div class="v27-note" style="margin-top:6px">输入姓名并点“生成签名”，签名会显示在上方预览画布中。</div>
              </div>
              <div class="v27-note">签名预览（透明底）：</div>
              <div class="v27-preview-stage" style="background:#fff;min-height:110px"><img id="pgSigPreview" alt="签名预览" style="max-height:96px" hidden></div>
            </div>
            <div class="v27-stack">
              <div class="v27-row">
                <div class="field opt-field" style="min-width:110px"><label class="field-label" for="pgPage">签名页码</label><select class="select select-sm" id="pgPage"></select></div>
                <div class="field opt-field" style="flex:1;min-width:160px"><label class="field-label" for="pgSize">签名宽度 <span id="pgSizeVal">30%</span></label><input id="pgSize" type="range" min="10" max="60" step="1" value="30"></div>
                <div class="field opt-field" style="flex:1;min-width:140px"><label class="field-label" for="pgOpacity">不透明度 <span id="pgOpacityVal">0.95</span></label><input id="pgOpacity" type="range" min="0.4" max="1" step="0.05" value="0.95"></div>
              </div>
              <div class="v27-note">点击下方页面预览，选择签名中心位置：</div>
              <div class="v27-sign-stage" id="pgStage">
                <canvas id="pgPageCanvas"></canvas>
                <div class="v27-sign-marker" id="pgMarker"></div>
              </div>
              <div class="v27-row"><button class="btn btn-primary" type="button" id="pgRun">添加签名并下载 PDF</button><span class="v27-note" id="pgPos">未选择位置，默认放在右下角。</span></div>
            </div>
          </div>
          <div class="alert alert-info">签名仅在浏览器本地绘制与嵌入；带旋转的页面位置按预览近似对应，建议签在常见未旋转页面。签名后请自行核对位置。</div>
          <div class="result-box" id="pgResult" hidden>
            <div class="result-head"><span class="result-title">签名已添加</span><span class="hint" id="pgResultMeta"></span></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="pgAgain">再次下载</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#pgError', root), work = $('#pgWork', root), fileInput = $('#pgFile', root), zone = $('#pgZone', root);
    const pad = $('#pgPad', root), padCtx = pad.getContext('2d', { willReadFrequently: true });
    const stage = $('#pgStage', root), pageCanvas = $('#pgPageCanvas', root), marker = $('#pgMarker', root);
    let loaded = null, pdfjsDoc = null, fileName = '', busy = false, lastBlob = null, lastName = '';
    let mode = 'draw', markerPos = { nx: 0.66, ny: 0.84 }, hasInk = false, sigAspect = 0.32, drawing = false, lastPt = null;
    let currentPageNum = 1;

    function clearPad() {
      padCtx.clearRect(0, 0, pad.width, pad.height);
      hasInk = false;
      $('#pgSigPreview', root).hidden = true;
      $('#pgSigPreview', root).src = '';
      updateMarker();
    }
    function drawPadDot(x, y) {
      padCtx.fillStyle = '#111111';
      padCtx.beginPath();
      padCtx.arc(x, y, 1.8, 0, Math.PI * 2);
      padCtx.fill();
    }
    function padPos(e) {
      const r = pad.getBoundingClientRect();
      return { x: (e.clientX - r.left) * pad.width / r.width, y: (e.clientY - r.top) * pad.height / r.height };
    }
    function trimSignature() {
      const w = pad.width, h = pad.height;
      const data = padCtx.getImageData(0, 0, w, h).data;
      let minX = w, minY = h, maxX = -1, maxY = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (data[(y * w + x) * 4 + 3] > 8) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < 0) return null;
      const padPx = 8;
      minX = Math.max(0, minX - padPx); minY = Math.max(0, minY - padPx);
      maxX = Math.min(w - 1, maxX + padPx); maxY = Math.min(h - 1, maxY + padPx);
      const tw = maxX - minX + 1, th = maxY - minY + 1;
      const c = document.createElement('canvas');
      c.width = tw; c.height = th;
      c.getContext('2d').drawImage(pad, minX, minY, tw, th, 0, 0, tw, th);
      return { canvas: c, dataUrl: c.toDataURL('image/png'), aspect: th / tw };
    }
    function updateSigPreview() {
      if (!hasInk) { $('#pgSigPreview', root).hidden = true; return; }
      const t = trimSignature();
      if (!t) { hasInk = false; $('#pgSigPreview', root).hidden = true; return; }
      sigAspect = t.aspect;
      const img = $('#pgSigPreview', root);
      img.src = t.dataUrl;
      img.hidden = false;
      updateMarker();
    }
    function updateMarker() {
      const pct = Number($('#pgSize', root).value) || 30;
      $('#pgSizeVal', root).textContent = pct + '%';
      $('#pgOpacityVal', root).textContent = Number($('#pgOpacity', root).value).toFixed(2);
      const rect = pageCanvas.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const cw = rect.width || pageCanvas.width, ch = rect.height || pageCanvas.height;
      const w = cw * pct / 100;
      const h = w * sigAspect;
      marker.style.width = Math.max(18, w) + 'px';
      marker.style.height = Math.max(10, h) + 'px';
      marker.style.left = (rect.left - stageRect.left + markerPos.nx * cw - Math.max(18, w) / 2) + 'px';
      marker.style.top = (rect.top - stageRect.top + markerPos.ny * ch - Math.max(10, h) / 2) + 'px';
      marker.style.display = hasInk ? 'block' : 'none';
    }
    async function renderPdfPage(n) {
      currentPageNum = n;
      try {
        const page = await pdfjsDoc.getPage(n);
        const vp0 = page.getViewport({ scale: 1 });
        const scale = Math.min(1.6, 720 / vp0.width);
        const vp = page.getViewport({ scale: scale });
        pageCanvas.width = Math.round(vp.width); pageCanvas.height = Math.round(vp.height);
        const g = pageCanvas.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        await page.render({ canvasContext: g, viewport: vp }).promise;
        updateMarker();
      } catch (e) { showErr(err, '页面预览失败：' + e.message); }
    }
    function setMode(m) {
      mode = m;
      root.querySelectorAll('#pgSeg button').forEach((b) => b.classList.toggle('is-active', b.dataset.mode === m));
      $('#pgDrawWrap', root).hidden = m !== 'draw';
      $('#pgTypeWrap', root).hidden = m !== 'type';
    }
    function generateTyped() {
      const text = $('#pgTypeText', root).value.trim();
      if (!text) { showErr(err, '请输入要生成的签名文字。'); return; }
      showErr(err, '');
      const fonts = {
        kai: '"Kaiti SC", "STKaiti", "KaiTi", "Microsoft YaHei", serif',
        song: '"Songti SC", "SimSun", "Noto Serif SC", serif',
        hei: '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif',
        script: '"Snell Roundhand", "Brush Script MT", "Segoe Script", cursive',
      };
      const font = fonts[$('#pgTypeFont', root).value] || fonts.kai;
      padCtx.clearRect(0, 0, pad.width, pad.height);
      padCtx.fillStyle = '#111111';
      padCtx.textBaseline = 'middle';
      padCtx.textAlign = 'center';
      let fs = 88;
      padCtx.font = 'italic 400 ' + fs + 'px ' + font;
      while (padCtx.measureText(text).width > pad.width - 40 && fs > 28) { fs -= 4; padCtx.font = 'italic 400 ' + fs + 'px ' + font; }
      padCtx.fillText(text, pad.width / 2, pad.height / 2);
      hasInk = true;
      updateSigPreview();
    }
    // handwriting events
    pad.addEventListener('pointerdown', (e) => {
      if (mode !== 'draw') return;
      e.preventDefault();
      pad.setPointerCapture(e.pointerId);
      drawing = true;
      lastPt = padPos(e);
      padCtx.strokeStyle = '#111111'; padCtx.fillStyle = '#111111'; padCtx.lineWidth = 3.6; padCtx.lineCap = 'round'; padCtx.lineJoin = 'round';
      drawPadDot(lastPt.x, lastPt.y);
      hasInk = true;
    });
    pad.addEventListener('pointermove', (e) => {
      if (!drawing || mode !== 'draw') return;
      const p = padPos(e);
      padCtx.beginPath(); padCtx.moveTo(lastPt.x, lastPt.y); padCtx.lineTo(p.x, p.y); padCtx.stroke();
      lastPt = p;
    });
    const endDraw = () => {
      if (!drawing) return;
      drawing = false;
      updateSigPreview();
    };
    pad.addEventListener('pointerup', endDraw);
    pad.addEventListener('pointercancel', endDraw);
    pad.addEventListener('pointerleave', endDraw);
    $('#pgClear', root).addEventListener('click', clearPad);
    root.querySelectorAll('#pgSeg button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
    $('#pgTypeGen', root).addEventListener('click', generateTyped);
    $('#pgTypeText', root).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); generateTyped(); } });
    stage.addEventListener('click', (e) => {
      const r = pageCanvas.getBoundingClientRect();
      markerPos.nx = Math.max(0.02, Math.min(0.98, (e.clientX - r.left) / r.width));
      markerPos.ny = Math.max(0.02, Math.min(0.98, (e.clientY - r.top) / r.height));
      $('#pgPos', root).textContent = '签名中心：' + Math.round(markerPos.nx * 100) + '%, ' + Math.round(markerPos.ny * 100) + '%';
      updateMarker();
    });
    $('#pgPage', root).addEventListener('change', () => { if (pdfjsDoc) renderPdfPage(Number($('#pgPage', root).value) || 1); });
    $('#pgSize', root).addEventListener('input', updateMarker);
    $('#pgOpacity', root).addEventListener('input', updateMarker);
    window.addEventListener('resize', K.debounce(updateMarker, 80));
    async function loadFile(file) {
      showErr(err, '');
      try {
        const [pdoc, pj] = await Promise.all([loadPdfDoc(file), loadPdfJsDoc(file)]);
        loaded = pdoc; pdfjsDoc = pj.doc; fileName = file.name;
        work.hidden = false;
        $('#pgMeta', root).textContent = fileName + ' · ' + pdoc.pages + ' 页';
        $('#pgPage', root).innerHTML = Array.from({ length: pdoc.pages }, (_, i) => `<option value="${i + 1}">第 ${i + 1} 页</option>`).join('');
        $('#pgResult', root).hidden = true;
        markerPos = { nx: 0.66, ny: 0.84 };
        $('#pgPos', root).textContent = '未选择位置，默认放在右下角。';
        clearPad();
        await renderPdfPage(1);
      } catch (e) { showErr(err, e.message); }
    }
    bindDrop(zone, fileInput, (files) => loadFile(files[0]), false);
    $('#pgPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pgChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pgRun', root).addEventListener('click', async () => {
      if (!loaded || busy) return;
      if (!hasInk) { showErr(err, '请先手写签名，或切换到“输入文字”生成签名。'); return; }
      const trimmed = trimSignature();
      if (!trimmed) { showErr(err, '签名内容为空，请重新书写。'); return; }
      busy = true;
      showErr(err, '');
      const btn = $('#pgRun', root);
      btn.innerHTML = '<span class="v27-spinner"></span> 签入中…';
      try {
        const P = lib();
        const doc = await P.PDFDocument.load(loaded.bytes, { ignoreEncryption: true });
        const pageNum = Math.min(doc.getPageCount(), Math.max(1, Number($('#pgPage', root).value) || 1));
        const page = doc.getPage(pageNum - 1);
        const { width: pw, height: ph } = page.getSize();
        const sig = await doc.embedPng(trimmed.dataUrl);
        const pct = Number($('#pgSize', root).value) || 30;
        const sw = pw * pct / 100;
        const sh = sw * trimmed.aspect;
        const cx = markerPos.nx * pw;
        const cy = (1 - markerPos.ny) * ph;
        const x = Math.max(0, Math.min(pw - sw, cx - sw / 2));
        const y = Math.max(0, Math.min(ph - sh, cy - sh / 2));
        const opacity = Number($('#pgOpacity', root).value) || 0.95;
        page.drawImage(sig, { x, y, width: sw, height: sh, opacity: opacity });
        const bytes = await doc.save();
        lastBlob = blobFromBytes(bytes);
        lastName = baseName(fileName) + '-signed.pdf';
        ctx.download(lastName, lastBlob);
        $('#pgResultMeta', root).textContent = '已签入第 ' + pageNum + ' 页 · ' + K.fmtBytes(bytes.length);
        $('#pgResult', root).hidden = false;
        ctx.toast('签名已添加并开始下载');
      } catch (e) {
        showErr(err, e.message || '添加签名失败。');
      }
      busy = false;
      btn.textContent = '添加签名并下载 PDF';
    });
    $('#pgAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastName, lastBlob); });
    clearPad();
  };
})();