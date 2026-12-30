/* ==========================================================================
   cfi.ccwu.cc — v2.9 Design Box additions
   exif · 图片 EXIF 查看与清除
   imgpalette · 图片主色板提取
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  /* ======================================================================
     1. EXIF 查看与清除
     ====================================================================== */
  const EXIF_TAGS = {
    ifd0: {
      0x010e: '图像描述', 0x010f: '相机制造商', 0x0110: '相机型号', 0x0112: '方向', 0x011a: 'X 分辨率', 0x011b: 'Y 分辨率',
      0x011c: '分辨率单位', 0x0128: '分辨率单位', 0x0131: '处理软件', 0x0132: '修改时间', 0x013b: '作者', 0x8298: '版权信息',
      0x0213: 'YCbCr 定位', 0x9c9b: 'XPTitle', 0x9c9c: 'XPComment', 0x9c9d: 'XPAuthor', 0x9c9e: 'XPKeywords', 0x9c9f: 'XPSubject',
    },
    exif: {
      0x829a: '曝光时间', 0x829d: '光圈', 0x8822: '曝光程序', 0x8827: 'ISO 感光度', 0x8830: '感光度类型', 0x9000: 'Exif 版本',
      0x9003: '拍摄时间', 0x9004: '数字化时间', 0x9010: '时区偏移', 0x9011: '原始时区偏移', 0x9012: '数字化时区偏移',
      0x9201: '快门速度', 0x9202: '光圈值', 0x9203: '亮度值', 0x9204: '曝光补偿', 0x9205: '最大光圈', 0x9206: '主体距离',
      0x9207: '测光模式', 0x9208: '光源', 0x9209: '闪光灯', 0x920a: '焦距', 0x9214: '主体区域', 0x927c: 'MakerNote',
      0x9286: '用户注释', 0x9290: '秒（亚秒）', 0x9291: '原始亚秒', 0x9292: '数字化亚秒', 0xa000: 'FlashPix 版本',
      0xa001: '色彩空间', 0xa002: '像素 X 尺寸', 0xa003: '像素 Y 尺寸', 0xa004: '相关音频文件', 0xa20e: '焦平面 X 分辨率',
      0xa20f: '焦平面 Y 分辨率', 0xa210: '焦平面分辨率单位', 0xa217: '感光方式', 0xa300: '文件来源', 0xa301: '场景类型',
      0xa401: '自定义渲染', 0xa402: '曝光模式', 0xa403: '白平衡', 0xa404: '数字变焦', 0xa405: '35mm 等效焦距',
      0xa406: '场景拍摄类型', 0xa407: '增益控制', 0xa408: '对比度', 0xa409: '饱和度', 0xa40a: '锐度', 0xa40c: '主体距离范围',
      0xa420: '图像唯一 ID', 0xa430: '相机所有者', 0xa431: '机身序列号', 0xa432: '镜头规格', 0xa433: '镜头制造商', 0xa434: '镜头型号', 0xa435: '镜头序列号',
    },
    gps: {
      0x0000: 'GPS 版本', 0x0001: '纬度参考', 0x0002: '纬度', 0x0003: '经度参考', 0x0004: '经度', 0x0005: '海拔参考',
      0x0006: '海拔', 0x0007: 'GPS 时间', 0x0008: 'GPS 卫星', 0x0009: 'GPS 状态', 0x000a: '测量模式', 0x000b: '精度因子',
      0x000c: '速度参考', 0x000d: '速度', 0x000e: '速度方向参考', 0x000f: '速度方向', 0x0010: '图像方向参考', 0x0011: '图像方向',
      0x0012: '大地基准', 0x001d: 'GPS 日期',
    },
  };
  const TYPE_SIZES = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };
  function parseTIFF(bytes, tiffStart, dv) {
    const b0 = bytes[tiffStart], b1 = bytes[tiffStart + 1];
    if (!((b0 === 0x49 && b1 === 0x49) || (b0 === 0x4d && b1 === 0x4d))) return null;
    const le = b0 === 0x49;
    if (dv.getUint16(tiffStart + 2, le) !== 42) return null;
    const ifd0Off = dv.getUint32(tiffStart + 4, le);
    function readValue(type, count, off) {
      const size = TYPE_SIZES[type] || 1;
      const total = size * count;
      if (off < 0 || off + total > bytes.length) return null;
      const vals = [];
      for (let i = 0; i < count; i++) {
        const p = off + i * size;
        switch (type) {
          case 1: vals.push(bytes[p]); break;
          case 6: vals.push((bytes[p] << 24) >> 24); break;
          case 2: vals.push(bytes[p]); break;
          case 3: vals.push(dv.getUint16(p, le)); break;
          case 8: vals.push(dv.getInt16(p, le)); break;
          case 4: vals.push(dv.getUint32(p, le)); break;
          case 9: vals.push(dv.getInt32(p, le)); break;
          case 5: vals.push([dv.getUint32(p, le), dv.getUint32(p + 4, le)]); break;
          case 10: vals.push([dv.getInt32(p, le), dv.getInt32(p + 4, le)]); break;
          case 11: vals.push(dv.getFloat32(p, le)); break;
          case 12: vals.push(dv.getFloat64(p, le)); break;
          case 7: vals.push(bytes[p]); break;
          default: vals.push(bytes[p]);
        }
      }
      if (type === 2) {
        let s = '';
        for (const c of vals) { if (c === 0) break; s += String.fromCharCode(c); }
        return s.trim();
      }
      if (type === 7) return { bytes: vals, ascii: vals.every((c) => c >= 32 && c < 127) ? String.fromCharCode(...vals) : '' };
      return count === 1 ? vals[0] : vals;
    }
    function readIFD(off) {
      const abs = tiffStart + off;
      const out = {};
      if (abs < 0 || abs + 2 > bytes.length) return out;
      const n = dv.getUint16(abs, le);
      for (let i = 0; i < n; i++) {
        const p = abs + 2 + i * 12;
        if (p + 12 > bytes.length) break;
        const tag = dv.getUint16(p, le), type = dv.getUint16(p + 2, le), count = dv.getUint32(p + 4, le);
        const size = TYPE_SIZES[type] || 1;
        const total = size * count;
        const dataOff = total <= 4 ? p + 8 : tiffStart + dv.getUint32(p + 8, le);
        if (total > 400000 && tag !== 0x927c) { out[tag] = '（数据过大，已省略）'; continue; }
        out[tag] = readValue(type, count, dataOff);
      }
      return out;
    }
    const ifd0 = readIFD(ifd0Off);
    let exif = {}, gps = {};
    if (typeof ifd0[0x8769] === 'number') exif = readIFD(ifd0[0x8769]);
    if (typeof ifd0[0x8825] === 'number') gps = readIFD(ifd0[0x8825]);
    let interop = {};
    if (typeof exif[0xa005] === 'number') interop = readIFD(exif[0xa005]);
    delete ifd0[0x8769]; delete ifd0[0x8825]; delete exif[0xa005]; delete exif[0x927c];
    return { ifd0, exif, gps, interop };
  }
  function readJpegMeta(bytes) {
    const meta = { hasExif: false, hasXmp: false, hasIcc: false, hasIptc: false, exif: null, comment: '' };
    if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return meta;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let off = 2;
    const dec = new TextDecoder('latin1');
    while (off + 4 <= bytes.length) {
      if (bytes[off] !== 0xff) { off++; continue; }
      let marker = bytes[off + 1];
      while (marker === 0xff && off + 2 < bytes.length) { off++; marker = bytes[off + 1]; }
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker >= 0xd0 && marker <= 0xd7) { off += 2; continue; }
      const len = dv.getUint16(off + 2, false);
      if (len < 2 || off + 2 + len > bytes.length) break;
      const start = off + 4, end = off + 2 + len;
      if (marker === 0xe1 && len > 8) {
        const sig = dec.decode(bytes.subarray(start, Math.min(start + 32, end)));
        if (sig.startsWith('Exif\u0000\u0000')) {
          meta.hasExif = true;
          const parsed = parseTIFF(bytes, start + 6, dv);
          if (parsed) meta.exif = parsed;
        } else if (sig.indexOf('http://ns.adobe.com/xap/1.0/') === 0) meta.hasXmp = true;
      } else if (marker === 0xe2 && len > 14) {
        const sig = dec.decode(bytes.subarray(start, Math.min(start + 14, end)));
        if (sig.indexOf('ICC_PROFILE') === 0) meta.hasIcc = true;
      } else if (marker === 0xed && len > 8) meta.hasIptc = true;
      else if (marker === 0xfe && len > 2) meta.comment = dec.decode(bytes.subarray(start, end)).slice(0, 200);
      off = end;
    }
    return meta;
  }
  function ratNum(v) {
    if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number') return v[1] ? v[0] / v[1] : 0;
    return null;
  }
  function fmtExifValue(group, tag, val) {
    if (val == null || val === '') return '';
    if (typeof val === 'object' && !Array.isArray(val) && val.bytes) return val.ascii || `[${val.bytes.length} 字节]`;
    const name = (EXIF_TAGS[group] || {})[tag] || '';
    if (group === 'exif') {
      if (tag === 0x829a) { const n = ratNum(val); return n != null ? (n > 0 && n < 1 ? `1/${Math.round(1 / n)} 秒` : `${+n.toFixed(3)} 秒`) : String(val); }
      if (tag === 0x829d) { const n = ratNum(val); return n != null ? 'f/' + (+n.toFixed(2)) : String(val); }
      if (tag === 0x920a) { const n = ratNum(val); return n != null ? `${+n.toFixed(2)} mm` : String(val); }
      if (tag === 0x9204) { const n = ratNum(val); return n != null ? `${n > 0 ? '+' : ''}${+n.toFixed(2)} EV` : String(val); }
      if (tag === 0xa432 && Array.isArray(val)) return val.map((x) => { const n = ratNum(x); return n != null ? +n.toFixed(1) : x; }).join('–') + ' mm';
      if (tag === 0x8822) return ({ 0: '未定义', 1: '手动', 2: '程序自动', 3: '光圈优先', 4: '快门优先', 5: '创意程序', 6: '动作程序', 7: '人像模式', 8: '风景模式' })[val] || String(val);
      if (tag === 0x9209) return (Number(val) & 1) ? '闪光灯已触发' : '未使用闪光灯';
      if (tag === 0xa001) return val === 1 ? 'sRGB' : (val === 65535 ? '未校准' : 'Adobe RGB / 其他');
    }
    if (group === 'ifd0') {
      if (tag === 0x0112) return ({ 1: '正常', 2: '水平翻转', 3: '旋转 180°', 4: '垂直翻转', 5: '顺时针 90° + 水平翻转', 6: '顺时针 90°', 7: '逆时针 90° + 水平翻转', 8: '逆时针 90°' })[val] || String(val);
      if (tag === 0x011a || tag === 0x011b) { const n = ratNum(val); if (n != null) return +n.toFixed(2) + ' dpi'; }
    }
    if (Array.isArray(val)) {
      if (val.length && Array.isArray(val[0])) return val.map((x) => (x[1] ? (x[0] / x[1]).toFixed(2) : String(x[0]))).join(', ');
      if (val.length > 16) return `[${val.length} 项]`;
      return val.join(', ');
    }
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
  }
  function gpsDecimal(degVal, ref) {
    if (!Array.isArray(degVal) || degVal.length < 3) return null;
    const d = ratNum(degVal[0]), m = ratNum(degVal[1]), s = ratNum(degVal[2]);
    if (d == null || m == null || s == null) return null;
    let dec = d + m / 60 + s / 3600;
    if (/^[SW]$/i.test(String(ref || '').trim())) dec = -dec;
    return dec;
  }
  async function readFileBytes(file) { return new Uint8Array(await K.readAsArrayBuffer(file)); }
  BT.exif = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">读取 JPEG 照片的 EXIF（相机、镜头、曝光、拍摄时间、GPS 坐标等），并可在本地重新编码图片、一键清除 EXIF / GPS / XMP / ICC 等全部元数据后下载。图片不会上传。</div>
        <div class="drop-zone" id="exZone" tabindex="0" role="button" aria-label="选择或拖入图片查看 EXIF">
          <input type="file" id="exFile" accept="image/*" hidden>
          <div class="drop-icon" aria-hidden="true">▣</div>
          <strong>选择或拖入一张图片</strong>
          <span>支持 JPEG（完整 EXIF / GPS / 曝光信息）；PNG、WebP 等可查看尺寸并清除元数据</span>
          <button class="btn btn-primary btn-sm" type="button" id="exPick">选择图片</button>
        </div>
        <div class="alert alert-error" id="exError" hidden></div>
        <div id="exEmpty" class="panel-note">尚未选择图片。选择后会在本地解析元数据并显示在这里。</div>
        <div id="exContent" hidden>
          <div class="v29-media-hero">
            <img id="exImg" alt="图片预览" class="v29-thumb">
            <div class="v29-media-meta">
              <strong id="exName"></strong>
              <span id="exFileMeta"></span>
              <div class="panel-actions">
                <button class="btn btn-primary btn-sm" type="button" id="exClean">清除元数据并下载</button>
                <button class="btn btn-ghost btn-sm" type="button" id="exCopy">复制 EXIF JSON</button>
                <button class="btn btn-ghost btn-sm" type="button" id="exDownloadJson">下载 EXIF JSON</button>
              </div>
              <span class="hint" id="exCleanNote"></span>
            </div>
          </div>
          <div class="stat-tiles stat-tiles-wide" id="exStats"></div>
          <div class="result-box" id="exPresence" tabindex="0"></div>
          <div id="exSections"></div>
          <div class="field"><label class="field-label" for="exRaw">完整 EXIF JSON</label><textarea class="textarea textarea-mono" id="exRaw" rows="12" readonly spellcheck="false"></textarea></div>
        </div>
      </div>`;
    const zone = $('#exZone', root), fileInput = $('#exFile', root), err = $('#exError', root), empty = $('#exEmpty', root), content = $('#exContent', root);
    const img = $('#exImg', root), nameEl = $('#exName', root), fileMeta = $('#exFileMeta', root), stats = $('#exStats', root), presence = $('#exPresence', root);
    const sections = $('#exSections', root), raw = $('#exRaw', root), cleanNote = $('#exCleanNote', root), cleanBtn = $('#exClean', root);
    let state = null;
    function fmtSize(n) { return K.fmtBytes(n, 1); }
    async function handleFile(file) {
      if (!file) return;
      err.hidden = true;
      if (!/^image\//.test(file.type || '')) { err.textContent = '请选择图片文件（JPEG / PNG / WebP / GIF 等）。'; err.hidden = false; return; }
      try {
        const bytes = await readFileBytes(file);
        const meta = readJpegMeta(bytes);
        const url = await K.readAsDataURL(file);
        const image = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('图片解码失败')); im.src = url; });
        const exif = meta.exif || { ifd0: {}, exif: {}, gps: {}, interop: {} };
        const width = image.naturalWidth || image.width, height = image.naturalHeight || image.height;
        const camera = [exif.ifd0[0x010f], exif.ifd0[0x0110]].filter(Boolean).join(' ').trim();
        const taken = exif.exif[0x9003] || exif.exif[0x9004] || exif.ifd0[0x0132] || '';
        const lat = gpsDecimal(exif.gps[0x0002], exif.gps[0x0001]);
        const lon = gpsDecimal(exif.gps[0x0004], exif.gps[0x0003]);
        const gpsText = lat != null && lon != null ? `${lat.toFixed(6)}, ${lon.toFixed(6)}` : '无';
        const summary = {
          file: { name: file.name, size: file.size, type: file.type || 'image/*', width, height, megapixels: +((width * height) / 1e6).toFixed(2) },
          hasExif: meta.hasExif, hasXmp: meta.hasXmp, hasIcc: meta.hasIcc, hasIptc: meta.hasIptc, comment: meta.comment || '',
          camera: camera || '未知', taken: taken || '未知', gps: gpsText,
          exif: exif,
        };
        state = { file, image, bytes, meta, summary, exif, width, height };
        lastUrl = url;
        img.src = url;
        nameEl.textContent = file.name;
        fileMeta.textContent = `${(file.type || 'image').toUpperCase()} · ${fmtSize(file.size)} · ${width} × ${height}`;
        stats.innerHTML = K.statTiles([
          ['分辨率', `${width} × ${height}`, `${((width * height) / 1e6).toFixed(2)} MP`],
          ['相机', camera || '未记录', exif.exif[0xa434] ? String(typeof exif.exif[0xa434] === 'string' ? exif.exif[0xa434] : '') : ''],
          ['拍摄时间', taken || '未记录', ''],
          ['GPS 位置', gpsText, lat != null ? '含精确拍摄地点' : ''],
        ], 0);
        const badges = [
          ['EXIF', meta.hasExif], ['XMP', meta.hasXmp], ['ICC 色彩配置', meta.hasIcc], ['IPTC', meta.hasIptc],
        ];
        presence.innerHTML = '<div class="v29-badges">' + badges.map(([label, on]) => `<span class="v29-badge ${on ? 'is-on' : ''}">${on ? '● ' : '○ '}${label}：${on ? '存在' : '无'}</span>`).join('') + `</div>` + `<p class="panel-note">${meta.hasExif ? '发现 EXIF 元数据，可查看下方明细；点击“清除元数据并下载”可重新编码去除全部元信息。' : (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8 ? '这张 JPEG 未包含 EXIF 数据。' : '当前图片不是 JPEG，未发现 EXIF；仍可使用“清除元数据并下载”重新编码。')}</p>`;
        const groups = [['ifd0', '基础信息 IFD0'], ['exif', 'Exif 拍摄参数'], ['gps', 'GPS 定位'], ['interop', 'Interop 兼容信息']];
        let html = '';
        for (const [g, title] of groups) {
          const obj = exif[g] || {};
          const tags = Object.keys(obj).filter((k) => !/^\d+$/.test(k) || true);
          if (!tags.length) continue;
          const rows = tags.map((k) => {
            const id = Number(k);
            const label = (EXIF_TAGS[g] || {})[id] || `Tag 0x${id.toString(16).padStart(4, '0')}`;
            let val = fmtExifValue(g, id, obj[k]);
            if (g === 'ifd0' && (id === 0x9c9b || id === 0x9c9c || id === 0x9c9d || id === 0x9c9e || id === 0x9c9f) && typeof obj[k] === 'string') val = obj[k];
            if (val === '') return '';
            return `<div class="kv-card"><span>${esc(label)}<em>0x${id.toString(16).padStart(4, '0').toUpperCase()}</em></span><strong>${esc(val)}</strong></div>`;
          }).filter(Boolean).join('');
          if (rows) html += `<h3 class="section-subtitle">${esc(title)}</h3><div class="kv-grid kv-grid-2">${rows}</div>`;
        }
        if (lat != null && lon != null) {
          html += `<h3 class="section-subtitle">GPS 坐标</h3><div class="kv-grid kv-grid-2"><div class="kv-card"><span>十进制坐标</span><strong>${lat.toFixed(6)}, ${lon.toFixed(6)}</strong></div><div class="kv-card"><span>OpenStreetMap</span><strong><a href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=15/${lat}/${lon}" target="_blank" rel="noopener">在地图中查看</a></strong></div></div>`;
        }
        sections.innerHTML = html || '<p class="panel-note">没有可展示的 EXIF 明细字段。</p>';
        raw.value = JSON.stringify(summary, null, 2);
        empty.hidden = true; content.hidden = false;
        cleanNote.textContent = '';
        cleanBtn.disabled = false;
      } catch (e) {
        empty.hidden = false; content.hidden = true;
        err.textContent = '解析失败：' + (e && e.message ? e.message : String(e)); err.hidden = false;
      }
    }
    let lastUrl = '';
    zone.addEventListener('click', () => fileInput.click());
    zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
    $('#exPick', root).addEventListener('click', (e) => { e.stopPropagation(); fileInput.click(); });
    fileInput.addEventListener('change', () => { if (fileInput.files[0]) handleFile(fileInput.files[0]); });
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('is-drag'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('is-drag'));
    zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('is-drag'); if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]); });
    $('#exCopy', root).addEventListener('click', () => { if (!state) return ctx.toast('请先选择图片'); ctx.copy(raw.value, 'EXIF JSON 已复制'); });
    $('#exDownloadJson', root).addEventListener('click', () => { if (!state) return ctx.toast('请先选择图片'); ctx.download((state.file.name || 'image').replace(/\.[^.]+$/, '') + '-exif.json', raw.value, 'application/json;charset=utf-8'); });
    cleanBtn.addEventListener('click', async () => {
      if (!state) return;
      err.hidden = true;
      cleanBtn.disabled = true;
      try {
        const maxDim = 6000;
        const scale = Math.min(1, maxDim / Math.max(state.width, state.height));
        const w = Math.max(1, Math.round(state.width * scale)), h = Math.max(1, Math.round(state.height * scale));
        const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
        const c2d = canvas.getContext('2d');
        if (!c2d) throw new Error('无法创建 Canvas 2D 上下文');
        c2d.fillStyle = '#ffffff';
        if (!/png|webp/i.test(state.file.type || '')) c2d.fillRect(0, 0, w, h);
        c2d.drawImage(state.image, 0, 0, w, h);
        const isPng = /png/i.test(state.file.type || '');
        const isWebp = /webp/i.test(state.file.type || '');
        const mime = isPng ? 'image/png' : (isWebp ? 'image/webp' : 'image/jpeg');
        const blob = await K.canvasToBlob(canvas, mime, 0.92);
        const ext = isPng ? 'png' : (isWebp ? 'webp' : 'jpg');
        const base = (state.file.name || 'image').replace(/\.[^.]+$/, '');
        const outName = `${base}-clean.${ext}`;
        K.downloadBlob(outName, blob);
        cleanNote.textContent = `已重新编码并下载 ${outName}（${K.fmtBytes(blob.size, 1)}），EXIF / GPS / XMP / ICC 等元数据已全部移除${scale < 1 ? '，并缩放至 ' + w + '×' + h : ''}。`;
        ctx.toast('已清除元数据并开始下载');
      } catch (e) {
        err.textContent = '清除元数据失败：' + (e && e.message ? e.message : String(e)); err.hidden = false;
      } finally { cleanBtn.disabled = false; }
    });
  };

  /* ======================================================================
     2. 图片主色板提取
     ====================================================================== */
  function rgbToHex(r, g, b) { return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase(); }
  function extractPalette(image, maxColors) {
    const maxSide = 160;
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth || image.width || 1, image.naturalHeight || image.height || 1));
    const w = Math.max(1, Math.round((image.naturalWidth || image.width) * scale));
    const h = Math.max(1, Math.round((image.naturalHeight || image.height) * scale));
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const c2d = canvas.getContext('2d', { willReadFrequently: true });
    if (!c2d) throw new Error('无法创建 Canvas 2D 上下文');
    c2d.drawImage(image, 0, 0, w, h);
    const data = c2d.getImageData(0, 0, w, h).data;
    const buckets = new Map();
    let sampled = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 128) continue;
      sampled++;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      let bk = buckets.get(key);
      if (!bk) { bk = { n: 0, r: 0, g: 0, b: 0 }; buckets.set(key, bk); }
      bk.n++; bk.r += r; bk.g += g; bk.b += b;
    }
    if (!sampled) throw new Error('图片完全透明或没有可采样像素。');
    let list = Array.from(buckets.values()).map((bk) => ({ r: bk.r / bk.n, g: bk.g / bk.n, b: bk.b / bk.n, n: bk.n })).sort((a, b) => b.n - a.n);
    // 合并相近颜色，同时保留排名靠前的颜色
    const merged = [];
    const THRESH = 34;
    for (const c of list) {
      let hit = null;
      for (const m of merged) {
        const d = Math.sqrt((c.r - m.r) ** 2 + (c.g - m.g) ** 2 + (c.b - m.b) ** 2);
        if (d < THRESH) { hit = m; break; }
      }
      if (hit) {
        const total = hit.n + c.n;
        hit.r = (hit.r * hit.n + c.r * c.n) / total; hit.g = (hit.g * hit.n + c.g * c.n) / total; hit.b = (hit.b * hit.n + c.b * c.n) / total; hit.n = total;
      } else if (merged.length < maxColors) merged.push({ r: c.r, g: c.g, b: c.b, n: c.n });
    }
    return { colors: merged.sort((a, b) => b.n - a.n).map((c) => ({ hex: rgbToHex(c.r, c.g, c.b), r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b), share: +(c.n / sampled * 100).toFixed(1) })), sampled, width: w, height: h };
  }
  BT.imgpalette = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">从图片中提取主色板：本地缩放采样、量化合并相近颜色，输出 HEX / RGB、占比、CSS 变量与 JSON，点击色块即可复制色值。图片不会上传。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="ipK">提取颜色数量</label><select class="select select-sm" id="ipK"><option value="4">4 色</option><option value="6" selected>6 色</option><option value="8">8 色</option><option value="10">10 色</option><option value="12">12 色</option></select></div>
        </div>
        <div class="drop-zone" id="ipZone" tabindex="0" role="button" aria-label="选择或拖入图片提取主色板">
          <input type="file" id="ipFile" accept="image/*" hidden>
          <div class="drop-icon" aria-hidden="true">◈</div>
          <strong>选择或拖入一张图片</strong>
          <span>支持 JPG / PNG / WebP / GIF / AVIF（浏览器可解码的图片）</span>
          <button class="btn btn-primary btn-sm" type="button" id="ipPick">选择图片</button>
        </div>
        <div class="alert alert-error" id="ipError" hidden></div>
        <div id="ipContent" hidden>
          <div class="v29-media-hero">
            <img id="ipImg" alt="图片预览" class="v29-thumb">
            <div class="v29-media-meta">
              <strong id="ipName"></strong>
              <span id="ipFileMeta"></span>
              <div id="ipStats" class="stat-tiles stat-tiles-wide"></div>
            </div>
          </div>
          <div class="v29-swatches" id="ipSwatches"></div>
          <div class="panel-actions">
            <button class="btn btn-primary btn-sm" type="button" id="ipCopyHex">复制 HEX 列表</button>
            <button class="btn btn-ghost btn-sm" type="button" id="ipCopyCss">复制 CSS 变量</button>
            <button class="btn btn-ghost btn-sm" type="button" id="ipCopyJson">复制 JSON</button>
            <button class="btn btn-ghost btn-sm" type="button" id="ipDownload">下载 JSON</button>
          </div>
          <div class="field"><label class="field-label" for="ipOut">色板代码</label><textarea class="textarea textarea-mono" id="ipOut" rows="8" readonly spellcheck="false"></textarea></div>
        </div>
        <div id="ipEmpty" class="panel-note">尚未选择图片。选择后会自动提取主色板。</div>
      </div>`;
    const zone = $('#ipZone', root), fileInput = $('#ipFile', root), kEl = $('#ipK', root), err = $('#ipError', root);
    const content = $('#ipContent', root), empty = $('#ipEmpty', root), img = $('#ipImg', root), nameEl = $('#ipName', root), fileMeta = $('#ipFileMeta', root);
    const swatches = $('#ipSwatches', root), out = $('#ipOut', root), stats = $('#ipStats', root);
    let state = null;
    function renderPalette() {
      if (!state) return;
      const res = extractPalette(state.image, parseInt(kEl.value, 10) || 6);
      state.result = res;
      const colors = res.colors;
      swatches.innerHTML = colors.map((c, i) => `<button type="button" class="v29-swatch" data-copy="${c.hex}" data-copy-msg="${c.hex} 已复制" title="点击复制 ${c.hex}" style="border-color:#1A1A1A"><span class="v29-swatch-chip" style="background:${c.hex}"></span><span class="v29-swatch-info"><strong>${c.hex}</strong><small>RGB ${c.r}, ${c.g}, ${c.b}</small><small>${c.share}%</small></span></button>`).join('');
      const css = `:root {\n${colors.map((c, i) => `  --palette-${i + 1}: ${c.hex};`).join('\n')}\n}`;
      const json = JSON.stringify({ image: state.file.name, width: state.image.naturalWidth, height: state.image.naturalHeight, sampled: res.sampled, colors }, null, 2);
      state.css = css; state.json = json;
      out.value = css + '\n\n' + json;
      stats.innerHTML = K.statTiles([
        ['主色', colors[0] ? colors[0].hex : '—', colors[0] ? colors[0].share + '% 占比' : ''],
        ['提取颜色', colors.length + ' 色'],
        ['采样像素', res.sampled.toLocaleString('en-US')],
        ['图片尺寸', `${state.image.naturalWidth}×${state.image.naturalHeight}`],
      ], 0);
    }
    async function handleFile(file) {
      if (!file) return;
      err.hidden = true;
      try {
        const image = await K.loadImageFile(file);
        state = { file, image };
        const url = await K.readAsDataURL(file);
        img.src = url;
        nameEl.textContent = file.name;
        fileMeta.textContent = `${(file.type || 'image').toUpperCase()} · ${K.fmtBytes(file.size, 1)}`;
        empty.hidden = true; content.hidden = false;
        renderPalette();
      } catch (e) {
        state = null; empty.hidden = false; content.hidden = true;
        err.textContent = '提取主色板失败：' + (e && e.message ? e.message : String(e)); err.hidden = false;
      }
    }
    zone.addEventListener('click', () => fileInput.click());
    zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
    $('#ipPick', root).addEventListener('click', (e) => { e.stopPropagation(); fileInput.click(); });
    fileInput.addEventListener('change', () => { if (fileInput.files[0]) handleFile(fileInput.files[0]); });
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('is-drag'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('is-drag'));
    zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('is-drag'); if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]); });
    kEl.addEventListener('change', () => { if (state) { try { renderPalette(); } catch (e) { err.textContent = '提取失败：' + e.message; err.hidden = false; } } });
    swatches.addEventListener('click', (e) => { const b = e.target instanceof Element ? e.target.closest('[data-copy]') : null; if (b) ctx.copy(b.getAttribute('data-copy') || '', b.getAttribute('data-copy-msg') || '已复制'); });
    $('#ipCopyHex', root).addEventListener('click', () => { if (!state || !state.result) return ctx.toast('请先选择图片'); ctx.copy(state.result.colors.map((c) => c.hex).join(', '), 'HEX 列表已复制'); });
    $('#ipCopyCss', root).addEventListener('click', () => { if (!state || !state.css) return ctx.toast('请先选择图片'); ctx.copy(state.css, 'CSS 变量已复制'); });
    $('#ipCopyJson', root).addEventListener('click', () => { if (!state || !state.json) return ctx.toast('请先选择图片'); ctx.copy(state.json, '色板 JSON 已复制'); });
    $('#ipDownload', root).addEventListener('click', () => { if (!state || !state.json) return ctx.toast('请先选择图片'); ctx.download((state.file.name || 'image').replace(/\.[^.]+$/, '') + '-palette.json', state.json, 'application/json;charset=utf-8'); });
  };
})();