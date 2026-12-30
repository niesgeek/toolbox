/* ==========================================================================
   cfi.ccwu.cc — Convert Box v2.8 additions
   Archives: unzip · zipmake · untar · tarpack
   Data:     tomljson · jsonl · ini
   Encoding: basex
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  function cErr(el, msg) { el.textContent = msg || ''; el.hidden = !msg; }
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
  function guessMime(name) {
    const ext = (String(name).match(/\.([a-z0-9]+)$/i) || [])[1];
    const map = { txt: 'text/plain', md: 'text/markdown', json: 'application/json', csv: 'text/csv', html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript', xml: 'application/xml', yml: 'text/yaml', yaml: 'text/yaml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', pdf: 'application/pdf' };
    return ext ? map[ext.toLowerCase()] || '' : '';
  }
  function isTextName(name) { return /\.(txt|md|json|csv|tsv|html?|css|js|mjs|ts|xml|yml|yaml|ini|toml|log|sh|py|go|rs|java|c|h|cpp|sql|svg)$/i.test(name) || guessMime(name).startsWith('text/'); }
  function baseNoExt(name) { return String(name || 'file').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_') || 'file'; }

  /* ---------- 通用文件列表（解压结果） ---------- */
  function renderArchiveList(root, prefix, entries, ctx) {
    // entries: [{ name, size, getBlob(), previewBlob?() }]
    const listEl = $('#' + prefix + 'List', root);
    const previewBox = $('#' + prefix + 'Preview', root);
    const previewTitle = $('#' + prefix + 'PreviewTitle', root);
    const previewBody = $('#' + prefix + 'PreviewBody', root);
    if (!entries.length) {
      listEl.innerHTML = '<div class="empty-state"><strong>归档里没有文件</strong><span>可能它只包含空目录。</span></div>';
      return;
    }
    const shown = entries.slice(0, 400);
    listEl.innerHTML = `<ul class="v27-list">${shown.map((item, i) => `
      <li class="v27-item">
        <span class="v27-tag">${i + 1}</span>
        <div class="v27-item-main"><span class="v27-item-title">${esc(item.name)}</span><span class="v27-item-sub">${K.fmtBytes(item.size)}</span></div>
        <div class="v27-item-actions">
          <button class="btn btn-ghost btn-sm" type="button" data-a="${prefix}" data-i="${i}" data-act="preview">预览</button>
          <button class="btn btn-secondary btn-sm" type="button" data-a="${prefix}" data-i="${i}" data-act="download">下载</button>
        </div>
      </li>`).join('')}</ul>${entries.length > shown.length ? `<p class="hint">仅显示前 ${shown.length} 个文件，共 ${entries.length} 个。</p>` : ''}`;
    listEl.onclick = async (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-act]') : null;
      if (!btn) return;
      const item = entries[Number(btn.dataset.i)];
      if (!item) return;
      try {
        const blob = await item.getBlob();
        if (btn.dataset.act === 'download') {
          K.downloadBlob(item.name.split('/').pop() || 'file', blob);
          ctx.toast('开始下载：' + (item.name.split('/').pop() || item.name));
          return;
        }
        previewBox.hidden = false;
        previewTitle.textContent = item.name + ' · ' + K.fmtBytes(blob.size);
        const mime = guessMime(item.name);
        if (mime && mime.startsWith('image/')) {
          const url = URL.createObjectURL(blob);
          previewBody.innerHTML = `<div class="v27-preview-stage"><img src="${url}" alt="${esc(item.name)} 预览"></div>`;
          window.setTimeout(() => URL.revokeObjectURL(url), 60000);
        } else if (isTextName(item.name) || !mime) {
          if (blob.size > 512 * 1024) {
            previewBody.innerHTML = '<p class="hint">文件较大（超过 512 KB），请下载后查看。</p>';
          } else {
            const text = await blob.text();
            previewBody.innerHTML = `<pre class="v27-pre">${esc(text.slice(0, 20000))}${text.length > 20000 ? '\n…（内容过长，已截断）' : ''}</pre>`;
          }
        } else {
          previewBody.innerHTML = '<p class="hint">该类型暂不支持内联预览，请下载后打开。</p>';
        }
      } catch (err) { ctx.toast(err.message || '读取文件失败'); }
    };
  }

  /* ---------- ZIP 解压 ---------- */
  BT.unzip = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="uzZone" tabindex="0" role="button" aria-label="选择或拖入 ZIP 文件">
          <input type="file" id="uzFile" accept=".zip,application/zip,application/x-zip-compressed" hidden>
          <div class="drop-icon" aria-hidden="true">▤</div>
          <strong>选择或拖入 ZIP 文件，列出并解压里面的文件</strong>
          <span>支持中文文件名 / 嵌套目录 · 使用 JSZip 在本机解压，不上传文件</span>
          <button class="btn btn-primary btn-sm" type="button" id="uzPick">选择 ZIP</button>
        </div>
        <div class="alert alert-error" id="uzError" hidden></div>
        <div id="uzWork" hidden class="v27-stack">
          <div class="stat-tiles" id="uzStats"></div>
          <div class="v27-row"><button class="btn btn-ghost btn-sm" type="button" id="uzChange">更换 ZIP</button><span class="v27-note" id="uzMeta"></span></div>
          <div id="uzList"></div>
          <div class="result-box" id="uzPreview" hidden>
            <div class="result-head"><span class="result-title">文件预览</span><span class="hint" id="uzPreviewTitle"></span></div>
            <div id="uzPreviewBody"></div>
          </div>
        </div>
      </div>`;
    const err = $('#uzError', root), work = $('#uzWork', root), zone = $('#uzZone', root), fileInput = $('#uzFile', root);
    let entries = [], busy = false;
    async function loadFile(file) {
      cErr(err, ''); work.hidden = true; entries = []; $('#uzPreview', root).hidden = true;
      if (!/\.zip$/i.test(file.name || '') && !/zip/i.test(file.type || '')) { cErr(err, '请选择 .zip 文件。'); return; }
      if (file.size > 120 * 1024 * 1024) { cErr(err, 'ZIP 文件超过 120 MB，浏览器内存可能不足，请拆分后重试。'); return; }
      const btn = $('#uzPick', root); btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 解压中…';
      try {
        if (!window.JSZip) throw new Error('ZIP 组件尚未加载，请刷新页面重试。');
        const zip = await window.JSZip.loadAsync(await K.readAsArrayBuffer(file));
        let total = 0, compressed = 0;
        Object.keys(zip.files).forEach((name) => {
          const f = zip.files[name];
          if (f.dir) return;
          const size = (f._data && f._data.uncompressedSize) || 0;
          total += size;
          compressed += (f._data && f._data.compressedSize) || size;
          entries.push({ name, size, getBlob: () => f.async('blob') });
        });
        entries.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
        $('#uzStats', root).innerHTML = K.statTiles([
          ['文件数量', entries.length + ' 个', ''],
          ['解压后大小', K.fmtBytes(total), '约值'],
          ['压缩包大小', K.fmtBytes(file.size), ''],
          ['压缩率', total ? Math.max(0, Math.round((1 - file.size / total) * 100)) + '%' : '—', ''],
        ], 0);
        $('#uzMeta', root).textContent = '来源：' + file.name;
        work.hidden = false;
        renderArchiveList(root, 'uz', entries, ctx);
      } catch (e) {
        cErr(err, 'ZIP 解析失败：' + (e.message || '文件可能已损坏或密码保护。'));
      }
      btn.disabled = false; btn.textContent = '选择 ZIP';
    }
    bindDrop(zone, fileInput, (files) => loadFile(files[0]), false);
    $('#uzPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#uzChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
  };

  /* ---------- ZIP 压缩 ---------- */
  BT.zipmake = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="zmZone" tabindex="0" role="button" aria-label="选择或拖入多个文件">
          <input type="file" id="zmFile" multiple hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入多个文件，打包成 ZIP</strong>
          <span>支持任意文件类型与中文文件名 · 可选择压缩级别 · 全程本地打包</span>
          <button class="btn btn-primary btn-sm" type="button" id="zmPick">添加文件</button>
        </div>
        <div class="alert alert-error" id="zmError" hidden></div>
        <div id="zmWork" hidden class="v27-stack">
          <div class="v27-row-between">
            <span class="v27-note" id="zmMeta"></span>
            <div class="field opt-field"><label class="field-label" for="zmLevel">压缩级别</label><select class="select select-sm" id="zmLevel"><option value="0">仅打包（STORE）</option><option value="6" selected>标准压缩</option><option value="9">最大压缩（较慢）</option></select></div>
          </div>
          <ul class="v27-list" id="zmList"></ul>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="zmRun">打包为 ZIP 并下载</button>
            <button class="btn btn-ghost btn-sm" type="button" id="zmAdd">继续添加</button>
            <button class="btn btn-ghost btn-sm" type="button" id="zmClear">清空列表</button>
          </div>
          <div class="progress" id="zmProgWrap" hidden><i id="zmProg"></i></div>
          <div class="result-box" id="zmResult" hidden>
            <div class="result-head"><span class="result-title">ZIP 已生成</span><span class="hint" id="zmResultMeta"></span></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="zmAgain">再次下载 ZIP</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#zmError', root), work = $('#zmWork', root), zone = $('#zmZone', root), fileInput = $('#zmFile', root);
    const listEl = $('#zmList', root), progWrap = $('#zmProgWrap', root), prog = $('#zmProg', root);
    let files = [], busy = false, lastBlob = null, lastName = 'archive.zip';
    function render() {
      $('#zmMeta', root).textContent = files.length + ' 个文件 · ' + K.fmtBytes(files.reduce((s, f) => s + f.size, 0));
      listEl.innerHTML = files.map((f, i) => `
        <li class="v27-item">
          <span class="v27-tag">${i + 1}</span>
          <div class="v27-item-main"><span class="v27-item-title">${esc(f.name)}</span><span class="v27-item-sub">${K.fmtBytes(f.size)}</span></div>
          <div class="v27-item-actions"><button class="v27-icon-btn" type="button" data-i="${i}" data-act="del" aria-label="移除">✕</button></div>
        </li>`).join('');
      $('#zmRun', root).disabled = !files.length || busy;
      if (!files.length) { work.hidden = true; $('#zmResult', root).hidden = true; }
    }
    function addFiles(list) {
      cErr(err, '');
      list.forEach((f) => {
        if (f.size > 80 * 1024 * 1024) { cErr(err, '单个文件建议不超过 80 MB：' + f.name); return; }
        const exists = files.some((x) => x.name === f.name && x.size === f.size);
        if (!exists) files.push(f);
      });
      if (files.length > 80) files = files.slice(0, 80);
      if (files.length) work.hidden = false;
      render();
    }
    bindDrop(zone, fileInput, addFiles, true);
    $('#zmPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#zmAdd', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#zmClear', root).addEventListener('click', () => { files = []; lastBlob = null; $('#zmResult', root).hidden = true; render(); });
    listEl.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-act="del"]') : null;
      if (!b) return;
      files.splice(Number(b.dataset.i), 1); render();
    });
    $('#zmRun', root).addEventListener('click', async () => {
      if (!files.length || busy) return;
      cErr(err, ''); busy = true;
      const btn = $('#zmRun', root); btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 打包中…';
      progWrap.hidden = false; prog.style.width = '8%';
      try {
        if (!window.JSZip) throw new Error('ZIP 组件尚未加载，请刷新页面重试。');
        const level = Number($('#zmLevel', root).value) || 0;
        const zip = new window.JSZip();
        const used = {};
        for (const f of files) {
          let name = f.name || 'file';
          if (used[name]) { used[name]++; const dot = name.lastIndexOf('.'); name = dot > 0 ? name.slice(0, dot) + '-' + used[name] + name.slice(dot) : name + '-' + used[name]; }
          else used[name] = 1;
          zip.file(name, f, { binary: true });
        }
        const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/zip', compression: level === 0 ? 'STORE' : 'DEFLATE', compressionOptions: { level: level } }, (meta) => {
          prog.style.width = Math.max(8, Math.min(96, Math.round(meta.percent))) + '%';
        });
        lastBlob = blob;
        lastName = baseNoExt(files.length === 1 ? files[0].name : 'box-archive') + '.zip';
        prog.style.width = '100%';
        $('#zmResultMeta', root).textContent = `${files.length} 个文件 · ${K.fmtBytes(blob.size)} · ${level === 0 ? 'STORE' : 'DEFLATE ' + level}`;
        $('#zmResult', root).hidden = false;
        ctx.download(lastName, blob);
        ctx.toast('ZIP 已生成并开始下载');
      } catch (e) { cErr(err, e.message || 'ZIP 打包失败。'); }
      busy = false; btn.disabled = !files.length; btn.textContent = '打包为 ZIP 并下载';
      window.setTimeout(() => { progWrap.hidden = true; prog.style.width = '0%'; }, 500);
    });
    $('#zmAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastName, lastBlob); });
    render();
  };

  /* ---------- TAR / TAR.GZ 解析 ---------- */
  function decodeText(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i++) { if (bytes[i] === 0) break; s += String.fromCharCode(bytes[i]); }
    try { return decodeURIComponent(escape(s)); } catch (_) { return s; }
  }
  function parseOctal(bytes) {
    const s = decodeText(bytes).replace(/[^0-7]/g, '');
    return s ? parseInt(s, 8) : 0;
  }
  function parseTar(buffer) {
    const u8 = new Uint8Array(buffer);
    const files = [];
    let offset = 0, longName = '';
    while (offset + 512 <= u8.length) {
      const block = u8.subarray(offset, offset + 512);
      let empty = true;
      for (let i = 0; i < 512; i++) { if (block[i] !== 0) { empty = false; break; } }
      if (empty) break;
      const name = decodeText(block.subarray(0, 100));
      const prefix = decodeText(block.subarray(345, 500));
      const size = parseOctal(block.subarray(124, 136));
      const type = String.fromCharCode(block[156] || 48);
      const dataStart = offset + 512;
      const dataEnd = dataStart + size;
      if (dataEnd > u8.length) throw new Error('TAR 数据不完整，文件可能已损坏。');
      if (type === 'L') {
        longName = decodeText(u8.subarray(dataStart, dataEnd));
      } else if (type === '0' || type === '\0' || type === '7') {
        const full = longName || (prefix ? prefix + '/' + name : name);
        const data = u8.slice(dataStart, dataEnd);
        files.push({ name: full, size: size, data: data });
        longName = '';
      } else longName = '';
      offset = dataStart + Math.ceil(size / 512) * 512;
    }
    return files;
  }
  async function gunzipBuffer(buffer) {
    if (typeof DecompressionStream !== 'function') throw new Error('当前浏览器不支持 gzip 解压，请使用新版 Chrome / Edge / Firefox / Safari。');
    const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).arrayBuffer();
  }
  function bindArchiveDrop(zone, input, onFile) {
    bindDrop(zone, input, (files) => onFile(files[0]), false);
  }
  function makeTarEntries(files) {
    return files.map((f) => ({ name: f.name, size: f.size, getBlob: () => new Blob([f.data], { type: guessMime(f.name) || 'application/octet-stream' }) }));
  }

  /* ---------- TAR / TAR.GZ 解压 ---------- */
  BT.untar = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="utZone" tabindex="0" role="button" aria-label="选择或拖入 TAR 或 TAR.GZ 文件">
          <input type="file" id="utFile" accept=".tar,.gz,.tgz,application/x-tar,application/gzip" hidden>
          <div class="drop-icon" aria-hidden="true">▦</div>
          <strong>选择或拖入 .tar / .tar.gz / .tgz 归档</strong>
          <span>纯本地解析 ustar 归档，支持 gzip 自动识别与中文文件名 · 不上传文件</span>
          <button class="btn btn-primary btn-sm" type="button" id="utPick">选择 TAR 文件</button>
        </div>
        <div class="alert alert-error" id="utError" hidden></div>
        <div id="utWork" hidden class="v27-stack">
          <div class="stat-tiles" id="utStats"></div>
          <div class="v27-row"><button class="btn btn-ghost btn-sm" type="button" id="utChange">更换文件</button><span class="v27-note" id="utMeta"></span></div>
          <div id="utList"></div>
          <div class="result-box" id="utPreview" hidden>
            <div class="result-head"><span class="result-title">文件预览</span><span class="hint" id="utPreviewTitle"></span></div>
            <div id="utPreviewBody"></div>
          </div>
        </div>
      </div>`;
    const err = $('#utError', root), work = $('#utWork', root), zone = $('#utZone', root), fileInput = $('#utFile', root);
    async function loadFile(file) {
      cErr(err, ''); work.hidden = true; $('#utPreview', root).hidden = true;
      if (!/\.(tar|tar\.gz|tgz)$/i.test(file.name || '')) { cErr(err, '请选择 .tar、.tar.gz 或 .tgz 文件。'); return; }
      if (file.size > 150 * 1024 * 1024) { cErr(err, '归档超过 150 MB，浏览器内存可能不足，请先拆分。'); return; }
      const btn = $('#utPick', root); btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 解析中…';
      try {
        let buffer = await K.readAsArrayBuffer(file);
        const head = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
        const gz = head.length >= 2 && head[0] === 0x1f && head[1] === 0x8b;
        if (gz) buffer = await gunzipBuffer(buffer);
        const files = parseTar(buffer);
        if (!files.length) throw new Error('没有在归档里找到普通文件，可能不是标准的 TAR 文件。');
        const total = files.reduce((s, f) => s + f.size, 0);
        const entries = makeTarEntries(files);
        $('#utStats', root).innerHTML = K.statTiles([
          ['文件数量', files.length + ' 个', ''],
          ['解压后大小', K.fmtBytes(total), ''],
          ['归档大小', K.fmtBytes(file.size), gz ? 'gzip 压缩' : '未压缩 TAR'],
          ['格式', gz ? 'TAR.GZ' : 'TAR', 'ustar'],
        ], 0);
        $('#utMeta', root).textContent = '来源：' + file.name;
        work.hidden = false;
        renderArchiveList(root, 'ut', entries, ctx);
      } catch (e) { cErr(err, e.message || 'TAR 解析失败，请确认文件格式。'); }
      btn.disabled = false; btn.textContent = '选择 TAR 文件';
    }
    bindArchiveDrop(zone, fileInput, loadFile);
    $('#utPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#utChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
  };

  /* ---------- TAR / TAR.GZ 打包 ---------- */
  function tarHeader(name, size, mtime) {
    const h = new Uint8Array(512);
    const enc = new TextEncoder();
    let nameBytes = enc.encode(name);
    if (nameBytes.length > 100) {
      // split prefix/name at a slash near the end
      let cut = name.lastIndexOf('/', Math.min(name.length - 1, 99));
      if (cut > 0) {
        const prefixBytes = enc.encode(name.slice(0, cut));
        const baseBytes = enc.encode(name.slice(cut + 1));
        if (prefixBytes.length <= 155 && baseBytes.length <= 100) {
          h.set(prefixBytes.subarray(0, 155), 345); nameBytes = baseBytes;
        }
      }
    }
    h.set(nameBytes.subarray(0, 100), 0);
    const oct = (n, len) => { const s = Math.max(0, Math.floor(n)).toString(8).padStart(len - 1, '0').slice(-(len - 1)); return s + '\0'; };
    const put = (str, off, len) => { const b = new TextEncoder().encode(str); h.set(b.subarray(0, len), off); };
    put(oct(0o644, 8), 100, 8); put(oct(0, 8), 108, 8); put(oct(0, 8), 116, 8);
    put(oct(size, 12), 124, 12); put(oct(mtime ? Math.floor(mtime / 1000) : Math.floor(Date.now() / 1000), 12), 136, 12);
    put('        ', 148, 8); h[156] = 48; put('ustar\0', 257, 6); put('00', 263, 2); put('cfi.ccwu.cc', 265, 16);
    let sum = 0; for (let i = 0; i < 512; i++) sum += h[i];
    put(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8);
    return h;
  }
  function buildTar(parts) {
    const chunks = []; let total = 0;
    parts.forEach((p) => { chunks.push(tarHeader(p.name, p.data.byteLength, p.mtime)); chunks.push(new Uint8Array(p.data)); total += 512 + p.data.byteLength; const pad = (512 - (p.data.byteLength % 512)) % 512; if (pad) { chunks.push(new Uint8Array(pad)); total += pad; } });
    chunks.push(new Uint8Array(1024)); total += 1024;
    const out = new Uint8Array(total); let off = 0;
    chunks.forEach((c) => { out.set(c, off); off += c.byteLength; });
    return out;
  }
  async function gzipBuffer(u8) {
    if (typeof CompressionStream !== 'function') throw new Error('当前浏览器不支持 gzip 压缩，请使用新版 Chrome / Edge / Firefox / Safari。');
    const stream = new Blob([u8]).stream().pipeThrough(new CompressionStream('gzip'));
    return await new Response(stream).arrayBuffer();
  }
  BT.tarpack = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="tpZone" tabindex="0" role="button" aria-label="选择或拖入多个文件">
          <input type="file" id="tpFile" multiple hidden>
          <div class="drop-icon" aria-hidden="true">▧</div>
          <strong>选择或拖入多个文件，打包成 TAR 或 TAR.GZ</strong>
          <span>生成标准 ustar 归档 · 可选 gzip 压缩 · 适合 Linux 服务器与脚本分发</span>
          <button class="btn btn-primary btn-sm" type="button" id="tpPick">添加文件</button>
        </div>
        <div class="alert alert-error" id="tpError" hidden></div>
        <div id="tpWork" hidden class="v27-stack">
          <div class="v27-row-between">
            <span class="v27-note" id="tpMeta"></span>
            <div class="field opt-field"><label class="field-label" for="tpFmt">输出格式</label><select class="select select-sm" id="tpFmt"><option value="tar.gz" selected>.tar.gz（gzip 压缩）</option><option value="tar">.tar（不压缩）</option></select></div>
          </div>
          <ul class="v27-list" id="tpList"></ul>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="tpRun">生成归档并下载</button>
            <button class="btn btn-ghost btn-sm" type="button" id="tpAdd">继续添加</button>
            <button class="btn btn-ghost btn-sm" type="button" id="tpClear">清空列表</button>
          </div>
          <div class="progress" id="tpProgWrap" hidden><i id="tpProg"></i></div>
          <div class="result-box" id="tpResult" hidden>
            <div class="result-head"><span class="result-title">归档已生成</span><span class="hint" id="tpResultMeta"></span></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="tpAgain">再次下载</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#tpError', root), work = $('#tpWork', root), zone = $('#tpZone', root), fileInput = $('#tpFile', root);
    const listEl = $('#tpList', root), progWrap = $('#tpProgWrap', root), prog = $('#tpProg', root);
    let files = [], busy = false, lastBlob = null, lastName = 'archive.tar.gz';
    function render() {
      $('#tpMeta', root).textContent = files.length + ' 个文件 · ' + K.fmtBytes(files.reduce((s, f) => s + f.size, 0));
      listEl.innerHTML = files.map((f, i) => `
        <li class="v27-item"><span class="v27-tag">${i + 1}</span>
          <div class="v27-item-main"><span class="v27-item-title">${esc(f.name)}</span><span class="v27-item-sub">${K.fmtBytes(f.size)}</span></div>
          <div class="v27-item-actions"><button class="v27-icon-btn" type="button" data-i="${i}" data-act="del" aria-label="移除">✕</button></div>
        </li>`).join('');
      $('#tpRun', root).disabled = !files.length || busy;
      if (!files.length) { work.hidden = true; $('#tpResult', root).hidden = true; }
    }
    function addFiles(list) {
      cErr(err, '');
      list.forEach((f) => { if (f.size > 60 * 1024 * 1024) { cErr(err, '单个文件建议不超过 60 MB：' + f.name); return; } if (!files.some((x) => x.name === f.name && x.size === f.size)) files.push(f); });
      if (files.length > 60) files = files.slice(0, 60);
      if (files.length) work.hidden = false;
      render();
    }
    bindDrop(zone, fileInput, addFiles, true);
    $('#tpPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#tpAdd', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#tpClear', root).addEventListener('click', () => { files = []; lastBlob = null; $('#tpResult', root).hidden = true; render(); });
    listEl.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-act="del"]') : null;
      if (!b) return;
      files.splice(Number(b.dataset.i), 1); render();
    });
    $('#tpRun', root).addEventListener('click', async () => {
      if (!files.length || busy) return;
      cErr(err, ''); busy = true;
      const btn = $('#tpRun', root); btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 打包中…';
      progWrap.hidden = false; prog.style.width = '20%';
      try {
        const fmt = $('#tpFmt', root).value;
        const parts = [];
        let i = 0;
        for (const f of files) {
          parts.push({ name: f.name || 'file', data: await K.readAsArrayBuffer(f), mtime: f.lastModified });
          i++; prog.style.width = (20 + Math.round(i / files.length * 45)) + '%';
        }
        prog.style.width = '70%';
        const tarBytes = buildTar(parts);
        let outBuf, mime, ext;
        if (fmt === 'tar.gz') { outBuf = await gzipBuffer(tarBytes); mime = 'application/gzip'; ext = '.tar.gz'; }
        else { outBuf = tarBytes.buffer; mime = 'application/x-tar'; ext = '.tar'; }
        lastBlob = new Blob([outBuf], { type: mime });
        lastName = baseNoExt(files.length === 1 ? files[0].name : 'box-archive') + ext;
        prog.style.width = '100%';
        $('#tpResultMeta', root).textContent = `${files.length} 个文件 · ${fmt === 'tar.gz' ? 'gzip 压缩' : '未压缩'} · ${K.fmtBytes(lastBlob.size)}`;
        $('#tpResult', root).hidden = false;
        ctx.download(lastName, lastBlob);
        ctx.toast('归档已生成并开始下载');
      } catch (e) { cErr(err, e.message || 'TAR 打包失败。'); }
      busy = false; btn.disabled = !files.length; btn.textContent = '生成归档并下载';
      window.setTimeout(() => { progWrap.hidden = true; prog.style.width = '0%'; }, 500);
    });
    $('#tpAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastName, lastBlob); });
    render();
  };

  /* ---------- TOML ↔ JSON ---------- */
  function parseToml(text) {
    let i = 0, n = text.length, root = {}, cur = root;
    function fail(msg) { const line = text.slice(0, i).split('\n').length; throw new Error(`第 ${line} 行：${msg}`); }
    function skip() {
      while (i < n) {
        const c = text[i];
        if (c === ' ' || c === '\t' || c === '\r' || c === '\n') { i++; continue; }
        if (c === '#') { while (i < n && text[i] !== '\n') i++; continue; }
        break;
      }
    }
    function parseString() {
      const q = text[i];
      const triple = text.slice(i, i + 3) === q + q + q;
      if (triple) {
        i += 3; let out = '';
        if (text[i] === '\r' && text[i + 1] === '\n') i += 2; else if (text[i] === '\n') i++;
        while (i < n && text.slice(i, i + 3) !== q + q + q) {
          let ch = text[i++];
          if (q === '"' && ch === '\\') {
            if (text[i] === '\n') { i++; continue; }
            if (text[i] === '\r' && text[i + 1] === '\n') { i += 2; continue; }
            const r = readEscape(); out += r;
          } else out += ch;
        }
        if (i >= n) fail('多行字符串没有闭合');
        i += 3; return out.replace(/\r\n/g, '\n');
      }
      i++; let out = '';
      while (i < n) {
        const ch = text[i++];
        if (ch === q) return out;
        if (ch === '\n' || ch === '\r') fail('字符串没有闭合');
        if (q === '"' && ch === '\\') { out += readEscape(); }
        else out += ch;
      }
      fail('字符串没有闭合');
    }
    function readEscape() {
      const e = text[i++];
      if (e === 'n') return '\n';
      if (e === 't') return '\t';
      if (e === 'r') return '\r';
      if (e === 'b') return '\b';
      if (e === 'f') return '\f';
      if (e === '"') return '"';
      if (e === '\\') return '\\';
      if (e === 'u' || e === 'U') {
        const len = e === 'u' ? 4 : 8;
        const hex = text.slice(i, i + len);
        if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length !== len) fail('无效的 Unicode 转义');
        i += len;
        try { return String.fromCodePoint(parseInt(hex, 16)); } catch (_) { fail('无效的 Unicode 码点'); }
      }
      return e;
    }
    function parseKey() {
      skipInline();
      const parts = [];
      while (i < n) {
        skipInline();
        if (text[i] === '"' || text[i] === "'") parts.push(parseString());
        else {
          const m = /^[A-Za-z0-9_-]+/.exec(text.slice(i));
          if (!m) fail('无效的键名');
          parts.push(m[0]); i += m[0].length;
        }
        skipInline();
        if (text[i] === '.') { i++; continue; }
        break;
      }
      return parts;
    }
    function skipInline() { while (i < n && (text[i] === ' ' || text[i] === '\t')) i++; }
    function parseValue() {
      skip();
      const c = text[i];
      if (c === '"' || c === "'") return parseString();
      if (c === '[') {
        i++; const arr = [];
        while (true) {
          skip();
          if (text[i] === ']') { i++; return arr; }
          if (i >= n) fail('数组没有闭合');
          arr.push(parseValue());
          skip();
          if (text[i] === ',') { i++; continue; }
          if (text[i] === ']') { i++; return arr; }
          fail('数组元素之间缺少逗号');
        }
      }
      if (c === '{') {
        i++; const obj = {};
        while (true) {
          skip();
          if (text[i] === '}') { i++; return obj; }
          if (i >= n) fail('内联表没有闭合');
          const parts = parseKey();
          skipInline();
          if (text[i] !== '=') fail('内联表缺少 =');
          i++; const val = parseValue();
          setPath(obj, parts, val);
          skip();
          if (text[i] === ',') { i++; continue; }
          if (text[i] === '}') { i++; return obj; }
          fail('内联表元素之间缺少逗号');
        }
      }
      let start = i;
      while (i < n && !',]}\n\r#'.includes(text[i])) i++;
      let tok = text.slice(start, i).trim();
      if (!tok) fail('缺少值');
      if (tok === 'true') return true;
      if (tok === 'false') return false;
      const clean = tok.replace(/_/g, '');
      if (/^[+-]?0x[0-9a-fA-F]+$/.test(clean)) return parseInt(clean.replace('_', ''), 16);
      if (/^[+-]?0o[0-7]+$/.test(clean)) return parseInt(clean, 8);
      if (/^[+-]?0b[01]+$/.test(clean)) return parseInt(clean, 2);
      if (/^[+-]?\d+$/.test(clean)) return Number(clean);
      if (/^[+-]?(inf|nan)$/.test(clean)) return null;
      if (/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(clean)) return Number(clean);
      if (/^\d{4}-\d{2}-\d{2}/.test(tok) || /^\d{2}:\d{2}(:\d{2})?/.test(tok) || /^\d{4}-\d{2}-\d{2} \d/.test(tok)) return tok;
      fail('无法识别的值：' + tok.slice(0, 30));
    }
    function setPath(target, parts, val) {
      let obj = target;
      for (let p = 0; p < parts.length - 1; p++) {
        const k = parts[p];
        if (Array.isArray(obj[k])) obj = obj[k][obj[k].length - 1];
        else {
          if (!obj[k] || typeof obj[k] !== 'object') obj[k] = {};
          obj = obj[k];
        }
      }
      const last = parts[parts.length - 1];
      if (Object.prototype.hasOwnProperty.call(obj, last)) fail('重复的键：' + last + '（TOML 不允许重复定义）');
      obj[last] = val;
    }
    function resolveTable(path, isArray) {
      let obj = root;
      for (let p = 0; p < path.length; p++) {
        const k = path[p], last = p === path.length - 1;
        if (!last) {
          if (Array.isArray(obj[k])) obj = obj[k][obj[k].length - 1];
          else { if (!obj[k] || typeof obj[k] !== 'object') obj[k] = {}; obj = obj[k]; }
        } else if (isArray) {
          if (!Array.isArray(obj[k])) obj[k] = [];
          const nxt = {}; obj[k].push(nxt);
          return nxt;
        } else {
          if (Array.isArray(obj[k])) return obj[k][obj[k].length - 1];
          if (!obj[k] || typeof obj[k] !== 'object') obj[k] = {};
          return obj[k];
        }
      }
      return obj;
    }
    skip();
    while (i < n) {
      skip();
      if (i >= n) break;
      if (text[i] === '[') {
        const isArray = text.slice(i, i + 2) === '[[';
        i += isArray ? 2 : 1;
        const path = parseKey();
        skipInline();
        if (isArray) { if (text.slice(i, i + 2) !== ']]') fail('数组表缺少 ]]'); i += 2; }
        else { if (text[i] !== ']') fail('表头缺少 ]'); i++; }
        cur = resolveTable(path, isArray);
      } else {
        const key = parseKey();
        skipInline();
        if (text[i] !== '=') fail('缺少 =');
        i++;
        const val = parseValue();
        setPath(cur, key, val);
      }
      skip();
    }
    return root;
  }
  function tomlKey(k) { return /^[A-Za-z0-9_-]+$/.test(k) ? k : JSON.stringify(String(k)); }
  function tomlVal(v) {
    if (v === null) return '""';
    if (typeof v === 'string') return JSON.stringify(v);
    if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '0';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (Array.isArray(v)) return '[' + v.map(tomlVal).join(', ') + ']';
    if (typeof v === 'object') return '{ ' + Object.keys(v).map((k) => tomlKey(k) + ' = ' + tomlVal(v[k])).join(', ') + ' }';
    return JSON.stringify(String(v));
  }
  function stringifyToml(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('JSON 顶层必须是对象才能转换成 TOML。');
    const blocks = [];
    function isTable(v) { return v && typeof v === 'object' && !Array.isArray(v); }
    function isTableArray(v) { return Array.isArray(v) && v.length && v.every(isTable); }
    function emit(obj, path, header) {
      const lines = [];
      const tables = [], arrTables = [];
      Object.keys(obj).forEach((k) => {
        const v = obj[k];
        if (isTable(v)) tables.push(k);
        else if (isTableArray(v)) arrTables.push(k);
        else lines.push(tomlKey(k) + ' = ' + tomlVal(v));
      });
      const head = header === false ? [] : (typeof header === 'string' ? [header] : (path ? ['[' + path.split('.').map(tomlKey).join('.') + ']'] : []));
      if (header !== false || lines.length) blocks.push([...head, ...lines].join('\n'));
      else if (path) blocks.push(head.join('\n'));
      tables.forEach((k) => emit(obj[k], path ? path + '.' + k : k));
      arrTables.forEach((k) => {
        const p = path ? path + '.' + k : k;
        const head = '[[' + p.split('.').map(tomlKey).join('.') + ']]';
        obj[k].forEach((item) => emit(item, p, head));
      });
    }
    emit(obj, '', true);
    return blocks.filter(Boolean).join('\n\n') + '\n';
  }
  BT.tomljson = function (root, ctx) {
    const SAMPLE_TOML = `# cfi.ccwu.cc 配置示例\n title = "CFI 百宝箱"\nversion = 2.8\nenabled = true\nports = [ 8000, 8001, 8002 ]\n\n[owner]\nname = "Box"\nemail = "box@example.com"\ndob = 1979-05-27T07:32:00Z\n\n[database]\nserver = "192.168.1.1"\nports = [ 8001, 8001, 8002 ]\nconnection_max = 5000\nenabled = true\n\n[[products]]\nname = "Hammer"\nsku = 738594937\n\n[[products]]\nname = "Nail"\nsku = 284758393\ncolor = "gray"`;
    const SAMPLE_JSON = JSON.stringify({ title: 'CFI 百宝箱', version: 2.8, enabled: true, ports: [8000, 8001, 8002], owner: { name: 'Box', email: 'box@example.com' }, database: { server: '192.168.1.1', ports: [8001, 8001, 8002], connection_max: 5000, enabled: true }, products: [{ name: 'Hammer', sku: 738594937 }, { name: 'Nail', sku: 284758393, color: 'gray' }] }, null, 2);
    let runFn = null;
    runFn = K.textTransform(root, ctx, {
      prefix: 'tj',
      inputLabel: '输入内容', outputLabel: '转换结果',
      tall: true,
      defaultInput: SAMPLE_TOML,
      placeholder: '粘贴 TOML 或 JSON…',
      options: [
        { id: 'tjMode', type: 'select', label: '转换方向', def: 'toml2json', choices: [['toml2json', 'TOML → JSON'], ['json2toml', 'JSON → TOML']] },
        { id: 'tjIndent', type: 'select', label: 'JSON 缩进', def: '2', choices: [['2', '2 空格'], ['4', '4 空格'], ['0', '单行压缩']] },
      ],
      sample() { const mode = $('#tjMode', root).value; return mode === 'json2toml' ? SAMPLE_JSON : SAMPLE_TOML; },
      run(input, o) {
        if (!input.trim()) return { out: '', outMeta: '' };
        try {
          if (o.tjMode === 'toml2json') {
            const data = parseToml(input);
            const indent = Number(o.tjIndent) || 0;
            const out = indent ? JSON.stringify(data, null, indent) : JSON.stringify(data);
            return { out, outMeta: 'TOML → JSON', stats: [['顶层键', Object.keys(data).length], ['输出字节', K.fmtBytes(K.bytes(out).length)], ['模式', 'TOML → JSON']] };
          }
          const data = JSON.parse(input);
          const out = stringifyToml(data);
          return { out, outMeta: 'JSON → TOML', stats: [['输入键', Object.keys(data).length], ['输出行数', out.trim().split('\n').length], ['模式', 'JSON → TOML']] };
        } catch (e) { return { out: '', error: e.message || '转换失败', outMeta: '' }; }
      },
    });
  };

  /* ---------- JSON Lines ---------- */
  function csvCell(v) {
    if (v == null) return '';
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCsv(rows, cols) { return [cols.map(csvCell).join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n'); }
  BT.jsonl = function (root, ctx) {
    const SAMPLE_JSONL = '{"id":1,"name":"Box","tags":["tools","fast"],"active":true}\n{"id":2,"name":"WZ","tags":["pixel"],"active":false}\n{"id":3,"name":"Lime","tags":[],"active":true}';
    const SAMPLE_JSON = '[\n  { "id": 1, "name": "Box", "tags": ["tools", "fast"], "active": true },\n  { "id": 2, "name": "WZ", "tags": ["pixel"], "active": false }\n]';
    K.textTransform(root, ctx, {
      prefix: 'jl',
      inputLabel: '输入内容', outputLabel: '转换结果',
      tall: true,
      defaultInput: SAMPLE_JSONL,
      placeholder: '粘贴 JSON Lines（每行一条 JSON）或 JSON 数组…',
      options: [
        { id: 'jlMode', type: 'select', label: '转换方向', def: 'jsonl2json', choices: [['jsonl2json', 'JSONL → JSON 数组'], ['json2jsonl', 'JSON 数组 → JSONL'], ['jsonl2csv', 'JSONL → CSV 表格']] },
        { id: 'jlPretty', type: 'check', label: 'JSON 输出格式化缩进', def: true },
      ],
      sample() { return $('#jlMode', root).value === 'json2jsonl' ? SAMPLE_JSON : SAMPLE_JSONL; },
      run(input, o) {
        if (!input.trim()) return { out: '', outMeta: '' };
        try {
          if (o.jlMode === 'json2jsonl') {
            const data = JSON.parse(input);
            if (!Array.isArray(data)) throw new Error('请输入 JSON 数组（顶层为 [ ... ]）。');
            const out = data.map((item) => JSON.stringify(item)).join('\n');
            return { out, outMeta: 'JSON → JSONL', stats: [['条目数', data.length], ['输出行数', data.length], ['输出字节', K.fmtBytes(K.bytes(out).length)]] };
          }
          const lines = input.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          if (!lines.length) throw new Error('没有可解析的 JSONL 行。');
          const rows = lines.map((line, idx) => {
            try { return JSON.parse(line); }
            catch (_) { throw new Error('第 ' + (idx + 1) + ' 行不是合法的 JSON：' + line.slice(0, 40)); }
          });
          if (o.jlMode === 'jsonl2csv') {
            const cols = [];
            rows.forEach((r) => { if (r && typeof r === 'object' && !Array.isArray(r)) Object.keys(r).forEach((k) => { if (cols.indexOf(k) < 0) cols.push(k); }); });
            if (!cols.length) throw new Error('这些 JSONL 条目不是对象，无法转成 CSV 列。');
            const out = toCsv(rows, cols);
            return { out, outMeta: 'JSONL → CSV', stats: [['条目数', rows.length], ['列数', cols.length], ['输出字节', K.fmtBytes(K.bytes(out).length)]] };
          }
          const out = o.jlPretty ? JSON.stringify(rows, null, 2) : JSON.stringify(rows);
          const invalid = rows.some((r) => r == null);
          return { out, outMeta: 'JSONL → JSON', stats: [['条目数', rows.length], ['输出字节', K.fmtBytes(K.bytes(out).length)], ['每行一条', '是']], notice: invalid ? '包含 null 条目，请检查输入。' : '' };
        } catch (e) { return { out: '', error: e.message || '解析失败', outMeta: '' }; }
      },
    });
  };

  /* ---------- INI ↔ JSON ---------- */
  function parseIniText(text, infer) {
    const rootObj = {}; let cur = rootObj;
    const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    function cast(raw) {
      let s = raw.trim();
      if (!infer) return s;
      if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) return s.slice(1, -1);
      if (s === 'true') return true;
      if (s === 'false') return false;
      if (s === 'null' || s === '') return s === 'null' ? null : '';
      if (/^[+-]?\d+$/.test(s)) return parseInt(s, 10);
      if (/^[+-]?(\d+\.\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) return Number(s);
      return s;
    }
    lines.forEach((line, idx) => {
      const t = line.trim();
      if (!t || t.startsWith(';') || t.startsWith('#')) return;
      if (t.startsWith('[')) {
        const m = /^\[([^\]]+)\]/.exec(t);
        if (!m) throw new Error('第 ' + (idx + 1) + ' 行：节名缺少 ]');
        const sec = m[1].trim();
        if (!rootObj[sec] || typeof rootObj[sec] !== 'object') rootObj[sec] = {};
        cur = rootObj[sec];
        return;
      }
      const eq = t.indexOf('=');
      const sep = eq < 0 ? t.indexOf(':') : eq;
      if (sep <= 0) throw new Error('第 ' + (idx + 1) + ' 行：缺少 = 或 :');
      const key = t.slice(0, sep).trim();
      const val = cast(t.slice(sep + 1));
      if (Object.prototype.hasOwnProperty.call(cur, key)) {
        if (Array.isArray(cur[key])) cur[key].push(val); else cur[key] = [cur[key], val];
      } else cur[key] = val;
    });
    return rootObj;
  }
  function iniVal(v) {
    if (v === null) return '';
    if (typeof v === 'boolean' || typeof v === 'number') return String(v);
    if (Array.isArray(v)) return v.map(iniVal).join(', ');
    if (typeof v === 'object') return JSON.stringify(v);
    const s = String(v);
    return /^[\s]|[\s]$|^[;#[]|[\r\n]/.test(s) ? JSON.stringify(s) : s;
  }
  function stringifyIni(obj, rootName) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('JSON 顶层必须是对象才能转换成 INI。');
    const rootLines = [], sections = [];
    Object.keys(obj).forEach((k) => {
      const v = obj[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        const lines = [];
        Object.keys(v).forEach((sk) => {
          const sv = v[sk];
          if (sv && typeof sv === 'object' && !Array.isArray(sv)) {
            const sub = Object.keys(sv).map((ssk) => sk + '.' + ssk + ' = ' + iniVal(sv[ssk])).join('\n');
            sections.push('[' + k + ']\n' + sub);
          } else lines.push(sk + ' = ' + iniVal(sv));
        });
        sections.push('[' + k + ']\n' + lines.join('\n'));
      } else rootLines.push(k + ' = ' + iniVal(v));
    });
    return [rootLines.join('\n'), ...sections].filter(Boolean).join('\n\n') + '\n';
  }
  BT.ini = function (root, ctx) {
    const SAMPLE_INI = `; cfi.ccwu.cc 示例配置\napp_name = 百宝箱\nversion = 2.8\ndebug = false\n\n[database]\nhost = 127.0.0.1\nport = 5432\nenabled = true\ntimeout = 1.5\n\n[features]\ntools = true\nhigh_contrast = true`;
    const SAMPLE_JSON = '{\n  "app_name": "百宝箱",\n  "version": 2.8,\n  "debug": false,\n  "database": {\n    "host": "127.0.0.1",\n    "port": 5432,\n    "enabled": true\n  }\n}';
    K.textTransform(root, ctx, {
      prefix: 'ini',
      inputLabel: '输入内容', outputLabel: '转换结果',
      tall: true,
      defaultInput: SAMPLE_INI,
      placeholder: '粘贴 INI / .conf 或 JSON…',
      options: [
        { id: 'iniMode', type: 'select', label: '转换方向', def: 'ini2json', choices: [['ini2json', 'INI → JSON'], ['json2ini', 'JSON → INI']] },
        { id: 'iniInfer', type: 'check', label: 'INI 解析时自动识别布尔与数字', def: true },
      ],
      sample() { return $('#iniMode', root).value === 'json2ini' ? SAMPLE_JSON : SAMPLE_INI; },
      run(input, o) {
        if (!input.trim()) return { out: '', outMeta: '' };
        try {
          if (o.iniMode === 'ini2json') {
            const data = parseIniText(input, o.iniInfer);
            const out = JSON.stringify(data, null, 2);
            return { out, outMeta: 'INI → JSON', stats: [['顶层条目', Object.keys(data).length], ['输出字节', K.fmtBytes(K.bytes(out).length)], ['值推断', o.iniInfer ? '开启' : '关闭']] };
          }
          const data = JSON.parse(input);
          const out = stringifyIni(data);
          return { out, outMeta: 'JSON → INI', stats: [['顶层键', Object.keys(data).length], ['输出行数', out.trim().split('\n').length], ['模式', 'JSON → INI']] };
        } catch (e) { return { out: '', error: e.message || '转换失败', outMeta: '' }; }
      },
    });
  };

  /* ---------- Base 全家桶 ---------- */
  const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const B45 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
  const B85 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;<=>?@^_`{|}~';
  const Z85 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#';
  const B91 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,./:;<=>?@[]^_`{|}~"';
  function bytesToBig(bytes) { let b = 0n; for (let i = 0; i < bytes.length; i++) b = (b << 8n) | BigInt(bytes[i]); return b; }
  function bigToBytes(b) { const out = []; while (b > 0n) { out.unshift(Number(b & 255n)); b >>= 8n; } return new Uint8Array(out); }
  function b62Enc(bytes) {
    let zeros = 0; while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
    let b = bytesToBig(bytes.subarray(zeros)), s = '';
    while (b > 0n) { s = B62[Number(b % 62n)] + s; b /= 62n; }
    return '0'.repeat(zeros) + s;
  }
  function b62Dec(str) {
    let zeros = 0; while (zeros < str.length && str[zeros] === '0') zeros++;
    let b = 0n; for (let i = zeros; i < str.length; i++) { const v = B62.indexOf(str[i]); if (v < 0) throw new Error('包含无效的 Base62 字符：' + str[i]); b = b * 62n + BigInt(v); }
    const body = bigToBytes(b); const out = new Uint8Array(zeros + body.length); out.set(body, zeros); return out;
  }
  function b45Enc(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 2) {
      const x = bytes[i];
      if (i + 1 < bytes.length) {
        const n = x * 256 + bytes[i + 1];
        out += B45[n % 45] + B45[Math.floor(n / 45) % 45] + B45[Math.floor(n / 2025)];
      } else {
        out += B45[x % 45] + B45[Math.floor(x / 45)];
      }
    }
    return out;
  }
  function b45Dec(str) {
    str = str.trim(); const out = [];
    for (let i = 0; i < str.length; i += 3) {
      const chunk = str.slice(i, i + 3);
      if (chunk.length < 2) throw new Error('Base45 长度不合法');
      const a = B45.indexOf(chunk[0]), b = B45.indexOf(chunk[1]), c = chunk.length === 3 ? B45.indexOf(chunk[2]) : 0;
      if (a < 0 || b < 0 || c < 0) throw new Error('包含无效的 Base45 字符');
      const n = a + b * 45 + c * 2025;
      if (chunk.length === 2) { if (n > 255) throw new Error('Base45 末组数值越界'); out.push(n); }
      else { if (n > 65535) throw new Error('Base45 三字符组数值越界'); out.push(Math.floor(n / 256), n % 256); }
    }
    return new Uint8Array(out);
  }
  function ascii85Enc(bytes, useZ) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 4) {
      const n = Math.min(4, bytes.length - i);
      let v = 0;
      for (let j = 0; j < 4; j++) v = v * 256 + (j < n ? bytes[i + j] : 0);
      if (n === 4 && v === 0 && useZ) { out += 'z'; continue; }
      let chunk = '';
      for (let j = 0; j < 5; j++) { chunk = String.fromCharCode(33 + (v % 85)) + chunk; v = Math.floor(v / 85); }
      out += chunk.slice(0, n + 1);
    }
    return out;
  }
  function ascii85Dec(str) {
    str = String(str).trim().replace(/^<~/, '').replace(/~>$/, '').replace(/\s+/g, '');
    const out = [];
    for (let i = 0; i < str.length;) {
      if (str[i] === 'z') { if (out.length % 4 !== 0) throw new Error('Ascii85 的 z 只能出现在 4 字节边界'); out.push(0, 0, 0, 0); i++; continue; }
      let chunk = '';
      while (i < str.length && str[i] !== 'z' && chunk.length < 5) chunk += str[i++];
      if (chunk.length === 1) throw new Error('Ascii85 末尾字符数不合法');
      const n = chunk.length;
      let v = 0;
      for (let j = 0; j < 5; j++) { const code = j < n ? chunk.charCodeAt(j) - 33 : 84; if (code < 0 || code > 84) throw new Error('包含无效的 Ascii85 字符'); v = v * 85 + code; }
      if (v > 0xFFFFFFFF) throw new Error('Ascii85 数据越界');
      const full = [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
      for (let j = 0; j < n - 1; j++) out.push(full[j]);
    }
    return new Uint8Array(out);
  }
  function b85Enc(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 4) {
      const n = Math.min(4, bytes.length - i);
      let v = 0;
      for (let j = 0; j < 4; j++) v = v * 256 + (j < n ? bytes[i + j] : 0);
      let chunk = '';
      for (let j = 0; j < 5; j++) { chunk = B85[v % 85] + chunk; v = Math.floor(v / 85); }
      out += chunk.slice(0, n + 1);
    }
    return out;
  }
  function b85Dec(str) {
    str = String(str).replace(/\s+/g, '');
    const out = [];
    for (let i = 0; i < str.length; i += 5) {
      const chunk = str.slice(i, i + 5), last = i + 5 >= str.length;
      if (chunk.length < 2 || (!last && chunk.length !== 5)) throw new Error('Base85 长度不合法');
      let v = 0;
      for (let j = 0; j < 5; j++) { const c = j < chunk.length ? chunk[j] : B85[84]; const d = B85.indexOf(c); if (d < 0) throw new Error('包含无效的 Base85 字符：' + c); v = v * 85 + d; }
      if (v > 0xFFFFFFFF) throw new Error('Base85 数据越界');
      if (last) { for (let j = 0; j < chunk.length - 1; j++) out.push((v >>> (24 - j * 8)) & 255); }
      else out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);
    }
    return new Uint8Array(out);
  }
  function z85Enc(bytes) {
    if (bytes.length % 4 !== 0) throw new Error('Z85 要求输入字节数是 4 的倍数（当前 ' + bytes.length + ' 字节）。');
    let out = '';
    for (let i = 0; i < bytes.length; i += 4) {
      let v = ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
      let chunk = '';
      for (let j = 0; j < 5; j++) { chunk = Z85[v % 85] + chunk; v = Math.floor(v / 85); }
      out += chunk;
    }
    return out;
  }
  function z85Dec(str) {
    str = String(str).replace(/\s+/g, '');
    if (str.length % 5 !== 0) throw new Error('Z85 要求输入长度是 5 的倍数。');
    const out = [];
    for (let i = 0; i < str.length; i += 5) {
      let v = 0;
      for (let j = 0; j < 5; j++) { const d = Z85.indexOf(str[i + j]); if (d < 0) throw new Error('包含无效的 Z85 字符：' + str[i + j]); v = v * 85 + d; }
      if (v > 0xFFFFFFFF) throw new Error('Z85 数据越界');
      out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);
    }
    return new Uint8Array(out);
  }
  function b91Enc(bytes) {
    let b = 0, n = 0, out = '';
    for (let i = 0; i < bytes.length; i++) {
      b |= bytes[i] << n; n += 8;
      if (n > 13) {
        let v = b & 8191;
        if (v > 88) { b >>= 13; n -= 13; } else { v = b & 16383; b >>= 14; n -= 14; }
        out += B91[v % 91] + B91[Math.floor(v / 91)];
      }
    }
    if (n) { out += B91[b % 91]; if (n > 7 || b > 90) out += B91[Math.floor(b / 91)]; }
    return out;
  }
  function b91Dec(str) {
    let v = -1, b = 0, n = 0; const out = [];
    for (let i = 0; i < str.length; i++) {
      const c = B91.indexOf(str[i]);
      if (c < 0) throw new Error('包含无效的 Base91 字符：' + str[i]);
      if (v < 0) v = c;
      else {
        v += c * 91;
        b |= v << n; n += (v & 8191) > 88 ? 13 : 14;
        while (n > 7) { out.push(b & 255); b >>>= 8; n -= 8; }
        v = -1;
      }
    }
    if (v > -1) { b |= v << n; out.push(b & 255); }
    return new Uint8Array(out);
  }
  const BASEX_MODES = {
    base62: { label: 'Base62', enc: (b) => b62Enc(b), dec: b62Dec },
    base45: { label: 'Base45 (RFC 9285)', enc: b45Enc, dec: b45Dec },
    ascii85: { label: 'Ascii85 / Base85 (Adobe)', enc: (b, z) => ascii85Enc(b, z), dec: ascii85Dec },
    rfc1924: { label: 'Base85 (RFC 1924)', enc: b85Enc, dec: b85Dec },
    z85: { label: 'Z85 (ZeroMQ)', enc: z85Enc, dec: z85Dec },
    base91: { label: 'Base91', enc: b91Enc, dec: b91Dec },
  };
  BT.basex = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'bx',
      inputLabel: '文本 / 编码结果', outputLabel: '编码 / 解码结果',
      inputMono: false, outputMono: false,
      tall: true,
      defaultInput: 'Hello, cfi.ccwu.cc!',
      placeholder: '输入要编码的文本，或粘贴编码结果后切换为解码…',
      options: [
        { id: 'bxMode', type: 'select', label: '编码家族', def: 'base62', choices: Object.keys(BASEX_MODES).map((k) => [k, BASEX_MODES[k].label]) },
        { id: 'bxDir', type: 'select', label: '方向', def: 'encode', choices: [['encode', '编码（UTF-8 文本 → 编码）'], ['decode', '解码（编码 → UTF-8 文本）']] },
        { id: 'bxZ', type: 'check', label: 'Ascii85 使用 z 压缩全零块', def: true },
      ],
      sample() {
        const mode = $('#bxMode', root).value, dir = $('#bxDir', root).value;
        const text = 'Hello, cfi.ccwu.cc!';
        if (dir === 'encode') return text;
        try { return BASEX_MODES[mode].enc(K.bytes(text), true); } catch (_) { return text; }
      },
      run(input, o) {
        if (!input) return { out: '', outMeta: '' };
        const def = BASEX_MODES[o.bxMode] || BASEX_MODES.base62;
        try {
          if (o.bxDir === 'encode') {
            const bytes = K.bytes(input);
            let out;
            try { out = def.enc(bytes, o.bxZ); } catch (e) { return { out: '', error: e.message, outMeta: def.label + ' 编码' }; }
            return { out, outMeta: def.label + ' 编码', stats: [['输入字节', bytes.length], ['输出字符', out.length], ['膨胀率', bytes.length ? (out.length / bytes.length).toFixed(2) + '×' : '—'], ['编码', def.label]] };
          }
          const bytes = def.dec(input.trim());
          const out = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
          return { out, outMeta: def.label + ' 解码', stats: [['输入字符', input.trim().length], ['解码字节', bytes.length], ['UTF-8 可读', out.includes('\uFFFD') ? '含替换字符' : '是'], ['编码', def.label]], notice: out.includes('\uFFFD') ? '解码得到的字节不是有效 UTF-8 文本，已用替换字符 U+FFFD 显示；可编码后核对。' : '' };
        } catch (e) { return { out: '', error: e.message || '处理失败', outMeta: def.label }; }
      },
    });
  };
})();