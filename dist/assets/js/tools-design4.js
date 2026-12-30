/* Design Box tools group 4: image editing & cover generation. Own implementation. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};
  var B = window.BOX_TOOLS;

  /* ---------- shared helpers ---------- */
  function mkCanvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function styleCanvas(c) { c.className = 'tool-canvas'; c.style.maxWidth = '100%'; c.style.height = 'auto'; c.style.display = 'block'; c.style.border = '1px solid var(--line,#d4d4d4)'; c.style.borderRadius = '10px'; c.style.background = '#fff'; return c; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function hex2(n) { return ('0' + Math.round(clamp(n, 0, 255)).toString(16)).slice(-2); }
  function rgbHex(r, g, b) { return '#' + hex2(r) + hex2(g) + hex2(b); }
  function hexRgb(hex) { var m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return [0, 0, 0]; var n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function rgba(hex, a) { var c = hexRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function baseName(name) { return String(name || 'image').replace(/\.[^.]+$/, '') || 'image'; }
  function downloadCanvas(T, canvas, name, fmt, quality) {
    fmt = fmt || 'png';
    var mime = fmt === 'jpg' ? 'image/jpeg' : fmt === 'webp' ? 'image/webp' : 'image/png';
    var out = canvas;
    if (fmt === 'jpg') { out = mkCanvas(canvas.width, canvas.height); var x = out.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, out.width, out.height); x.drawImage(canvas, 0, 0); }
    if (out.toBlob) out.toBlob(function (blob) { if (blob) T.download(baseName(name) + '.' + fmt, blob); else T.toast('导出失败，请重试'); }, mime, quality == null ? 0.92 : quality);
    else T.toast('当前浏览器不支持导出');
  }
  function fmtSelect(T) { return T.select([['png', 'PNG'], ['jpg', 'JPG'], ['webp', 'WebP']], 'png'); }
  function rangeField(T, label, min, max, val, step, unit) {
    var inp = T.input('range'); inp.min = min; inp.max = max; inp.step = step || 1; inp.value = val; inp.style.width = '100%';
    var num = T.h('span', { class: 'hint', text: val + (unit || '') });
    inp.addEventListener('input', function () { num.textContent = inp.value + (unit || ''); });
    var wrap = T.field(label, T.h('div', { class: 'row' }, [inp, num]));
    wrap.input = inp; wrap.val = function () { return parseFloat(inp.value); };
    return wrap;
  }
  function colorField(T, label, val) {
    var inp = T.input('color'); inp.value = val || '#111111'; inp.style.width = '56px'; inp.style.height = '36px'; inp.style.padding = '2px';
    var txt = T.input('text', '#RRGGBB', inp.value); txt.style.maxWidth = '110px';
    inp.addEventListener('input', function () { txt.value = inp.value; });
    txt.addEventListener('input', function () { if (/^#[0-9a-f]{6}$/i.test(txt.value)) inp.value = txt.value; });
    var wrap = T.field(label, T.h('div', { class: 'row' }, [inp, txt]));
    wrap.input = inp; wrap.val = function () { return inp.value; };
    return wrap;
  }
  function loadImageFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('请选择图片文件')); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { resolve({ img: img, url: url, name: file.name, size: file.size, type: file.type, file: file }); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('图片读取失败，格式可能不受浏览器支持')); };
      img.src = url;
    });
  }
  function demoImage(seed) {
    var c = mkCanvas(960, 640), x = c.getContext('2d');
    var palettes = [['#7ec8e3', '#1d5f7a', '#f4d35e', '#ee964b'], ['#f6bd60', '#84a59d', '#f28482', '#3d405b'], ['#a8dadc', '#457b9d', '#e63946', '#f1faee']];
    var p = palettes[(seed || 0) % palettes.length];
    var g = x.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, p[0]); g.addColorStop(1, '#ffffff');
    x.fillStyle = g; x.fillRect(0, 0, 960, 640);
    x.fillStyle = p[2]; x.beginPath(); x.arc(760, 140, 78, 0, 7); x.fill();
    x.fillStyle = p[1]; x.beginPath(); x.moveTo(0, 640); x.lineTo(300, 250); x.lineTo(560, 640); x.closePath(); x.fill();
    x.fillStyle = p[3]; x.beginPath(); x.moveTo(360, 640); x.lineTo(680, 320); x.lineTo(960, 640); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(56, 56, 360, 104);
    x.fillStyle = '#111'; x.font = '700 44px sans-serif'; x.fillText('示例图片', 84, 112);
    x.font = '24px sans-serif'; x.fillStyle = '#444'; x.fillText('上传图片后替换', 84, 146);
    var img = new Image(); img.src = c.toDataURL('image/png');
    return { img: img, canvas: c, name: 'demo.png', size: 0, type: 'image/png', demo: true };
  }
  function srcOf(o) { return o.canvas || o.img; }
  function imgSize(o) { return { w: o.img.naturalWidth || o.img.width || (o.canvas && o.canvas.width) || 960, h: o.img.naturalHeight || o.img.height || (o.canvas && o.canvas.height) || 640 }; }
  function drawCover(x, o, dx, dy, dw, dh) {
    var s = imgSize(o), scale = Math.max(dw / s.w, dh / s.h), sw = dw / scale, sh = dh / scale;
    x.drawImage(srcOf(o), (s.w - sw) / 2, (s.h - sh) / 2, sw, sh, dx, dy, dw, dh);
  }
  function rr(x, px, py, w, h, r) {
    r = Math.min(r, w / 2, h / 2); x.beginPath();
    x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r);
    x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
  }
  function layout(T, controls, previewChildren, err) {
    return T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, controls),
      T.h('div', { class: 'pane stack' }, previewChildren.concat(err ? [err.el] : [])),
    ]);
  }
  function infoLine(T, o) {
    var s = imgSize(o);
    return o.name + ' · ' + s.w + '×' + s.h + (o.size ? ' · ' + T.fmtBytes(o.size) : ' · 内置示例');
  }
  function wrapText(x, text, maxW) {
    var lines = [];
    String(text || '').split('\n').forEach(function (para) {
      if (!para) { lines.push(''); return; }
      var line = '';
      Array.from(para).forEach(function (ch) {
        if (x.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch;
      });
      lines.push(line);
    });
    return lines;
  }

  /* ================= imgblur 图片局部打码 ================= */
  B.imgblur = function (root, T) {
    var err = T.errorBox(), cur = demoImage(0), work = mkCanvas(960, 640), history = [];
    var view = styleCanvas(mkCanvas(960, 640)); view.style.cursor = 'crosshair'; view.style.touchAction = 'none';
    var meta = T.h('div', { class: 'hint' });
    var mode = T.seg([['mosaic', '框选马赛克'], ['blur', '框选模糊'], ['brush', '画笔涂抹'], ['whole', '整图模糊']], 'mosaic');
    var strength = rangeField(T, '强度 / 马赛克块大小', 4, 80, 24, 1, 'px');
    var fmt = fmtSelect(T);
    function syncWorkFrom(o) { var s = imgSize(o); work = mkCanvas(s.w, s.h); work.getContext('2d').drawImage(srcOf(o), 0, 0); history = []; paint(); }
    function paint(sel) {
      view.width = work.width; view.height = work.height;
      var x = view.getContext('2d'); x.drawImage(work, 0, 0);
      if (sel) { x.strokeStyle = '#d4ff33'; x.lineWidth = Math.max(2, work.width / 400); x.setLineDash([8, 6]); x.strokeRect(sel.x, sel.y, sel.w, sel.h); }
      meta.textContent = infoLine(T, cur) + ' · 已打码 ' + history.length + ' 步，可撤销';
    }
    function pushHistory() { try { history.push(work.getContext('2d').getImageData(0, 0, work.width, work.height)); if (history.length > 20) history.shift(); } catch (e) {} }
    function mosaicRegion(rx, ry, rw, rh) {
      var x = work.getContext('2d'), block = Math.max(4, strength.val());
      rx = clamp(Math.round(rx), 0, work.width - 1); ry = clamp(Math.round(ry), 0, work.height - 1);
      rw = clamp(Math.round(rw), 1, work.width - rx); rh = clamp(Math.round(rh), 1, work.height - ry);
      var small = mkCanvas(Math.max(1, rw / block), Math.max(1, rh / block)), sx = small.getContext('2d');
      sx.drawImage(work, rx, ry, rw, rh, 0, 0, small.width, small.height);
      x.save(); x.imageSmoothingEnabled = false; x.drawImage(small, 0, 0, small.width, small.height, rx, ry, rw, rh); x.restore();
    }
    function blurRegion(rx, ry, rw, rh) {
      var x = work.getContext('2d'), r = Math.max(2, strength.val() / 2);
      rx = clamp(Math.round(rx), 0, work.width - 1); ry = clamp(Math.round(ry), 0, work.height - 1);
      rw = clamp(Math.round(rw), 1, work.width - rx); rh = clamp(Math.round(rh), 1, work.height - ry);
      var tmp = mkCanvas(rw, rh), tx = tmp.getContext('2d');
      tx.drawImage(work, rx, ry, rw, rh, 0, 0, rw, rh);
      x.save(); x.beginPath(); x.rect(rx, ry, rw, rh); x.clip();
      if ('filter' in x) { x.filter = 'blur(' + r + 'px)'; x.drawImage(tmp, rx - r, ry - r, rw + r * 2, rh + r * 2); x.filter = 'none'; }
      else { var s = mkCanvas(Math.max(1, rw / (r * 2)), Math.max(1, rh / (r * 2))); s.getContext('2d').drawImage(tmp, 0, 0, s.width, s.height); x.imageSmoothingEnabled = true; x.drawImage(s, rx, ry, rw, rh); }
      x.restore();
    }
    function pos(e) { var b = view.getBoundingClientRect(); return { x: (e.clientX - b.left) * work.width / b.width, y: (e.clientY - b.top) * work.height / b.height }; }
    var drag = null;
    view.addEventListener('pointerdown', function (e) {
      var p = pos(e); view.setPointerCapture(e.pointerId);
      if (mode.get() === 'brush') { pushHistory(); drag = { brush: true }; mosaicRegion(p.x - strength.val(), p.y - strength.val(), strength.val() * 2, strength.val() * 2); paint(); }
      else if (mode.get() !== 'whole') drag = { x0: p.x, y0: p.y, x: p.x, y: p.y, w: 0, h: 0 };
    });
    view.addEventListener('pointermove', function (e) {
      if (!drag) return; var p = pos(e);
      if (drag.brush) { mosaicRegion(p.x - strength.val(), p.y - strength.val(), strength.val() * 2, strength.val() * 2); paint(); }
      else { drag.x = Math.min(drag.x0, p.x); drag.y = Math.min(drag.y0, p.y); drag.w = Math.abs(p.x - drag.x0); drag.h = Math.abs(p.y - drag.y0); paint(drag); }
    });
    view.addEventListener('pointerup', function () {
      if (!drag) return;
      if (!drag.brush && drag.w > 4 && drag.h > 4) { pushHistory(); if (mode.get() === 'blur') blurRegion(drag.x, drag.y, drag.w, drag.h); else mosaicRegion(drag.x, drag.y, drag.w, drag.h); }
      drag = null; paint();
    });
    var drop = T.fileDrop('image/*', false, function (files) {
      loadImageFile(files[0]).then(function (o) { cur = o; err.clear(); syncWorkFrom(o); }).catch(function (e) { err.show(e.message); });
    }, '点击选择图片，或把图片拖到这里');
    root.appendChild(layout(T, [
      drop, T.field('打码方式', mode), strength,
      T.h('div', { class: 'hint', text: '框选模式在右侧预览上拖动框选；画笔模式按住涂抹；可连续打码。' }),
      T.h('div', { class: 'row wrap' }, [
        T.btn('应用整图模糊', 'btn-ghost btn-sm', function () { pushHistory(); blurRegion(0, 0, work.width, work.height); paint(); }),
        T.btn('撤销', 'btn-ghost btn-sm', function () { var last = history.pop(); if (last) { work.getContext('2d').putImageData(last, 0, 0); paint(); } else T.toast('没有可撤销的步骤'); }),
        T.btn('恢复原图', 'btn-ghost btn-sm', function () { syncWorkFrom(cur); }),
      ]),
      T.field('导出格式', fmt),
      T.btn('下载打码图', 'btn-primary', function () { downloadCanvas(T, work, baseName(cur.name) + '-打码', fmt.value); }),
    ], [view, meta], err));
    if (cur.img.naturalWidth) syncWorkFrom(cur); else cur.img.onload = function () { syncWorkFrom(cur); };
  };

  /* ================= exif EXIF 查看与清除 ================= */
  function parseExif(buf) {
    var v = new DataView(buf), u8 = new Uint8Array(buf);
    if (v.getUint16(0) !== 0xFFD8) throw new Error('不是 JPEG 文件，EXIF 解析仅支持 JPEG');
    var off = 2, app1 = null, segments = [];
    while (off + 4 <= buf.byteLength) {
      if (u8[off] !== 0xFF) break;
      var marker = u8[off + 1];
      if (marker === 0xDA) break; // SOS
      var len = v.getUint16(off + 2);
      segments.push({ marker: marker, start: off, len: len + 2 });
      if (marker === 0xE1 && off + 10 <= buf.byteLength && String.fromCharCode.apply(null, Array.from(u8.slice(off + 4, off + 10))) === 'Exif\0\0') app1 = off + 10;
      off += 2 + len;
    }
    if (app1 == null) return { tags: {}, segments: segments, none: true };
    var little = v.getUint16(app1) === 0x4949;
    var g16 = function (o) { return v.getUint16(app1 + o, little); }, g32 = function (o) { return v.getUint32(app1 + o, little); };
    if (g16(2) !== 42) throw new Error('EXIF TIFF 头损坏');
    var typeSize = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
    function readVal(type, count, valOff) {
      var size = (typeSize[type] || 1) * count, p = size <= 4 ? valOff : app1 + v.getUint32(valOff, little), out = [], i;
      if (type === 2) { var s = ''; for (i = 0; i < count; i++) { var ch = u8[p + i]; if (!ch) break; s += String.fromCharCode(ch); } return s.trim(); }
      for (i = 0; i < count; i++) {
        if (type === 1 || type === 7) out.push(u8[p + i]);
        else if (type === 3) out.push(v.getUint16(p + i * 2, little));
        else if (type === 4) out.push(v.getUint32(p + i * 4, little));
        else if (type === 9) out.push(v.getInt32(p + i * 4, little));
        else if (type === 5) { var d = v.getUint32(p + i * 8 + 4, little); out.push(d ? v.getUint32(p + i * 8, little) / d : 0); }
        else if (type === 10) { var d2 = v.getInt32(p + i * 8 + 4, little); out.push(d2 ? v.getInt32(p + i * 8, little) / d2 : 0); }
      }
      return count === 1 ? out[0] : out;
    }
    var tags = {};
    function readIFD(ifdOff, prefix, depth) {
      if (!ifdOff || depth > 4 || app1 + ifdOff + 2 > buf.byteLength) return;
      var n = g16(ifdOff);
      for (var i = 0; i < n; i++) {
        var e = app1 + ifdOff + 2 + i * 12; if (e + 12 > buf.byteLength) break;
        var tag = v.getUint16(e, little), type = v.getUint16(e + 2, little), count = v.getUint32(e + 4, little);
        try { tags[prefix + tag] = readVal(type, count, e + 8); } catch (_) {}
      }
      var next = g32(ifdOff + 2 + n * 12);
      if (next && prefix === '') readIFD(next, 'ifd1:', depth + 1);
    }
    readIFD(g32(4), '', 0);
    if (tags[0x8769]) readIFD(tags[0x8769], 'exif:', 1);
    if (tags[0x8825]) readIFD(tags[0x8825], 'gps:', 1);
    if (tags['exif:' + 0xA005]) readIFD(tags['exif:' + 0xA005], 'interop:', 2);
    return { tags: tags, segments: segments };
  }
  function stripJpegMeta(buf) {
    var u8 = new Uint8Array(buf), v = new DataView(buf);
    if (v.getUint16(0) !== 0xFFD8) throw new Error('不是 JPEG 文件');
    var parts = [u8.slice(0, 2)], off = 2;
    while (off + 4 <= buf.byteLength) {
      if (u8[off] !== 0xFF) { parts.push(u8.slice(off)); break; }
      var marker = u8[off + 1];
      if (marker === 0xDA) { parts.push(u8.slice(off)); break; }
      var len = v.getUint16(off + 2);
      var isMeta = (marker >= 0xE1 && marker <= 0xEF) || marker === 0xFE; // APP1-APP15, COM (keep APP0 JFIF)
      if (!isMeta) parts.push(u8.slice(off, off + 2 + len));
      off += 2 + len;
    }
    return new Blob(parts, { type: 'image/jpeg' });
  }
  B.exif = function (root, T) {
    var err = T.errorBox(), cur = null, buf = null;
    var out = T.h('div', { class: 'stack' }, [T.h('div', { class: 'hint', text: '上传 JPEG 照片后显示相机、镜头、曝光、时间与 GPS 信息。' })]);
    var preview = T.h('img', { alt: '预览' }); preview.style.maxWidth = '100%'; preview.style.borderRadius = '10px'; preview.style.display = 'none';
    function fmtVal(x) { if (Array.isArray(x)) return x.map(fmtVal).join(', '); if (typeof x === 'number') return Math.abs(x) < 1 && x !== 0 ? x.toFixed(4).replace(/0+$/, '').replace(/\.$/, '') : String(Math.round(x * 1000) / 1000); return String(x == null ? '' : x); }
    function show(file, arrayBuf) {
      var r = parseExif(arrayBuf), t = r.tags, rows = [];
      rows.push(['文件', file.name + ' · ' + T.fmtBytes(file.size)]);
      if (r.none) rows.push(['EXIF', '未发现 EXIF 段（可能已被清除或截图生成）']);
      var defs = [
        ['相机品牌', t[0x010F]], ['相机型号', t[0x0110]], ['镜头', t['exif:' + 0xA434] || t['exif:' + 0xA435]],
        ['拍摄时间', t['exif:' + 0x9003] || t[0x0132]], ['软件', t[0x0131]], ['作者', t[0x013B]],
        ['图片尺寸', (t['exif:' + 0xA002] && t['exif:' + 0xA003]) ? t['exif:' + 0xA002] + '×' + t['exif:' + 0xA003] : ''],
        ['方向', t[0x0112]], ['ISO', t['exif:' + 0x8827]],
        ['光圈', t['exif:' + 0x829D] ? 'f/' + fmtVal(t['exif:' + 0x829D]) : ''],
        ['快门', t['exif:' + 0x829A] ? (t['exif:' + 0x829A] < 1 ? '1/' + Math.round(1 / t['exif:' + 0x829A]) + 's' : fmtVal(t['exif:' + 0x829A]) + 's') : ''],
        ['焦距', t['exif:' + 0x920A] ? fmtVal(t['exif:' + 0x920A]) + 'mm' : ''],
        ['35mm 等效焦距', t['exif:' + 0xA405] ? t['exif:' + 0xA405] + 'mm' : ''],
        ['曝光补偿', t['exif:' + 0x9204] != null ? fmtVal(t['exif:' + 0x9204]) + ' EV' : ''],
        ['闪光灯', t['exif:' + 0x9209] != null ? ((t['exif:' + 0x9209] & 1) ? '已触发' : '未触发') : ''],
        ['白平衡', t['exif:' + 0xA403] != null ? (t['exif:' + 0xA403] ? '手动' : '自动') : ''],
      ];
      defs.forEach(function (d) { if (d[1] !== '' && d[1] != null) rows.push([d[0], fmtVal(d[1])]); });
      var lat = t['gps:' + 2], lon = t['gps:' + 4];
      if (Array.isArray(lat) && Array.isArray(lon)) {
        var la = lat[0] + lat[1] / 60 + lat[2] / 3600, lo = lon[0] + lon[1] / 60 + lon[2] / 3600;
        if (t['gps:' + 1] === 'S') la = -la; if (t['gps:' + 3] === 'W') lo = -lo;
        var coord = la.toFixed(6) + ', ' + lo.toFixed(6);
        rows.push(['GPS 坐标', coord]);
        if (t['gps:' + 6] != null) rows.push(['海拔', fmtVal(t['gps:' + 6]) + 'm']);
        rows.push(['坐标操作', T.h('span', { class: 'row wrap' }, [T.copyBtn(coord, '复制坐标'),
          T.h('a', { class: 'btn btn-ghost btn-sm', href: 'https://www.openstreetmap.org/?mlat=' + la + '&mlon=' + lo + '#map=15/' + la + '/' + lo, target: '_blank', rel: 'noopener', text: '在地图打开' })])]);
      }
      var known = {};
      out.innerHTML = '';
      out.appendChild(T.kvTable(rows));
      var raw = Object.keys(t).filter(function (k) { return typeof t[k] !== 'object' || Array.isArray(t[k]); }).slice(0, 80)
        .map(function (k) { return k + ' = ' + fmtVal(t[k]); }).join('\n');
      if (raw) out.appendChild(T.h('details', {}, [T.h('summary', { text: '原始标签（' + Object.keys(t).length + ' 项）' }), T.h('pre', { class: 'result', text: raw })]));
      void known;
    }
    var drop = T.fileDrop('image/jpeg,.jpg,.jpeg', false, function (files) {
      var f = files[0]; cur = f; err.clear();
      f.arrayBuffer().then(function (ab) {
        buf = ab;
        try { show(f, ab); } catch (e) { err.show(e.message); }
        preview.src = URL.createObjectURL(f); preview.style.display = 'block';
      }).catch(function () { err.show('文件读取失败'); });
    }, '点击选择 JPEG 照片，或拖到这里');
    root.appendChild(layout(T, [
      drop,
      T.h('div', { class: 'hint', text: '清除方式一：无损剥离 APP1 等元数据段，画质不变（推荐）。方式二：Canvas 重编码，元数据全清但有轻微画质损失。' }),
      T.btn('无损清除元数据并下载', 'btn-primary', function () {
        if (!buf) { T.toast('请先上传 JPEG'); return; }
        try { T.download(baseName(cur.name) + '-无元数据.jpg', stripJpegMeta(buf)); } catch (e) { err.show(e.message); }
      }),
      T.btn('重编码清除并下载', 'btn-ghost', function () {
        if (!cur) { T.toast('请先上传 JPEG'); return; }
        loadImageFile(cur).then(function (o) { var s = imgSize(o), c = mkCanvas(s.w, s.h); c.getContext('2d').drawImage(srcOf(o), 0, 0); downloadCanvas(T, c, baseName(cur.name) + '-重编码', 'jpg', 0.92); })
          .catch(function (e) { err.show(e.message); });
      }),
    ], [preview, out], err));
  };

  /* ================= imgpalette 图片主色板 ================= */
  function medianCut(pixels, count) {
    if (!pixels.length) return [];
    var boxes = [pixels];
    while (boxes.length < count) {
      var bi = -1, bestRange = -1, bestCh = 0;
      boxes.forEach(function (box, i) {
        if (box.length < 2) return;
        for (var ch = 0; ch < 3; ch++) {
          var mn = 255, mx = 0;
          box.forEach(function (p) { if (p[ch] < mn) mn = p[ch]; if (p[ch] > mx) mx = p[ch]; });
          if (mx - mn > bestRange) { bestRange = mx - mn; bi = i; bestCh = ch; }
        }
      });
      if (bi < 0 || bestRange <= 0) break;
      var box = boxes.splice(bi, 1)[0].sort(function (a, b) { return a[bestCh] - b[bestCh]; });
      var mid = Math.floor(box.length / 2);
      boxes.push(box.slice(0, mid), box.slice(mid));
    }
    var total = pixels.length;
    return boxes.map(function (box) {
      var sum = [0, 0, 0]; box.forEach(function (p) { sum[0] += p[0]; sum[1] += p[1]; sum[2] += p[2]; });
      var n = Math.max(1, box.length);
      return { r: sum[0] / n, g: sum[1] / n, b: sum[2] / n, share: box.length / total };
    }).sort(function (a, b) { return b.share - a.share; });
  }
  B.imgpalette = function (root, T) {
    var err = T.errorBox(), cur = demoImage(1), colors = [];
    var view = styleCanvas(mkCanvas(960, 640));
    var swatches = T.h('div', { class: 'stack' });
    var countSel = T.select([['5', '5 色'], ['8', '8 色'], ['12', '12 色'], ['16', '16 色']], '8');
    var ignoreWhite = T.checkbox('忽略近白/近黑像素', false);
    function extract() {
      if (!cur.canvas && !cur.img.naturalWidth) { cur.img.onload = extract; return; }
      var s = imgSize(cur), scale = Math.min(1, 240 / Math.max(s.w, s.h));
      var c = mkCanvas(s.w * scale, s.h * scale), x = c.getContext('2d');
      x.drawImage(srcOf(cur), 0, 0, c.width, c.height);
      var data;
      try { data = x.getImageData(0, 0, c.width, c.height).data; } catch (e) { err.show('无法读取像素'); return; }
      var pixels = [];
      for (var i = 0; i < data.length; i += 16) {
        if (data[i + 3] < 200) continue;
        if (ignoreWhite.box.checked && ((data[i] > 245 && data[i + 1] > 245 && data[i + 2] > 245) || (data[i] < 12 && data[i + 1] < 12 && data[i + 2] < 12))) continue;
        pixels.push([data[i], data[i + 1], data[i + 2]]);
      }
      colors = medianCut(pixels, parseInt(countSel.value, 10));
      view.width = s.w; view.height = s.h; view.getContext('2d').drawImage(srcOf(cur), 0, 0);
      swatches.innerHTML = '';
      var grid = T.h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px' });
      colors.forEach(function (col) {
        var hex = rgbHex(col.r, col.g, col.b).toUpperCase();
        var lum = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b;
        var card = T.h('button', { type: 'button', title: '点击复制 ' + hex, style: 'border:1px solid var(--line,#d4d4d4);border-radius:12px;overflow:hidden;padding:0;cursor:pointer;text-align:left;background:var(--card,#fff)' }, [
          T.h('div', { style: 'height:64px;background:' + hex }),
          T.h('div', { style: 'padding:8px;font-size:13px', html: '<b>' + hex + '</b><br>rgb(' + Math.round(col.r) + ',' + Math.round(col.g) + ',' + Math.round(col.b) + ')<br>' + (col.share * 100).toFixed(1) + '%' }),
        ]);
        void lum;
        card.addEventListener('click', function () { T.copyText(hex); });
        grid.appendChild(card);
      });
      swatches.appendChild(grid);
      swatches.appendChild(T.h('div', { class: 'hint', text: infoLine(T, cur) + ' · 点击色卡复制 HEX，占比为采样像素比例' }));
    }
    var drop = T.fileDrop('image/*', false, function (files) {
      loadImageFile(files[0]).then(function (o) { cur = o; err.clear(); extract(); }).catch(function (e) { err.show(e.message); });
    }, '点击选择图片，或把图片拖到这里');
    T.onInput([countSel, ignoreWhite], extract);
    root.appendChild(layout(T, [
      drop, T.field('提取色数', countSel), ignoreWhite,
      T.h('div', { class: 'row wrap' }, [
        T.copyBtn(function () { return colors.map(function (c, i) { return '--color-' + (i + 1) + ': ' + rgbHex(c.r, c.g, c.b).toUpperCase() + ';'; }).join('\n'); }, '复制 CSS 变量'),
        T.copyBtn(function () { return colors.map(function (c) { return rgbHex(c.r, c.g, c.b).toUpperCase(); }).join(' '); }, '复制 HEX 列表'),
        T.btn('导出 JSON', 'btn-ghost btn-sm', function () {
          T.download('palette.json', JSON.stringify(colors.map(function (c) { return { hex: rgbHex(c.r, c.g, c.b).toUpperCase(), rgb: [Math.round(c.r), Math.round(c.g), Math.round(c.b)], share: +(c.share * 100).toFixed(2) }; }), null, 2), 'application/json');
        }),
        T.btn('下载色卡图', 'btn-ghost btn-sm', function () {
          var c = mkCanvas(1200, 360), x = c.getContext('2d'), w = 1200 / Math.max(1, colors.length);
          colors.forEach(function (col, i) { x.fillStyle = rgbHex(col.r, col.g, col.b); x.fillRect(i * w, 0, w + 1, 280); x.fillStyle = '#111'; x.font = '700 26px monospace'; x.fillText(rgbHex(col.r, col.g, col.b).toUpperCase(), i * w + 14, 330); });
          downloadCanvas(T, c, 'palette', 'png');
        }),
      ]),
    ], [view, swatches], err));
    if (cur.img.naturalWidth) extract(); else cur.img.onload = extract;
  };

  /* ================= chart 图表生成器 ================= */
  var CHART_PALETTES = {
    vivid: ['#2563eb', '#e63946', '#2a9d8f', '#f4a261', '#7b2cbf', '#06b6d4', '#e9c46a', '#ef476f'],
    mono: ['#111111', '#555555', '#888888', '#bbbbbb', '#333333', '#777777', '#aaaaaa', '#dddddd'],
    pastel: ['#a8dadc', '#f4acb7', '#ffe5d9', '#b7e4c7', '#cdb4db', '#ffc8dd', '#a2d2ff', '#fdffb6'],
    earth: ['#606c38', '#283618', '#dda15e', '#bc6c25', '#fefae0', '#8a7967', '#5f6f52', '#a98467'],
  };
  function parseChartData(text) {
    var lines = String(text || '').trim().split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (lines.length < 2) throw new Error('至少需要表头 + 1 行数据');
    var split = function (l) { return l.split(/[\t,，;]/).map(function (s) { return s.trim(); }); };
    var head = split(lines[0]), labels = [], series = [];
    for (var c = 1; c < head.length; c++) series.push({ name: head[c] || ('系列' + c), data: [] });
    if (!series.length) throw new Error('第一行需为：类目,系列1,系列2…');
    lines.slice(1).forEach(function (l) {
      var cells = split(l); labels.push(cells[0]);
      series.forEach(function (s, i) { var n = parseFloat(cells[i + 1]); s.data.push(isFinite(n) ? n : 0); });
    });
    return { labels: labels, series: series };
  }
  function niceTicks(min, max, count) {
    if (min === max) { min -= 1; max += 1; }
    var span = max - min, step0 = span / count, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    var step = [1, 2, 2.5, 5, 10].map(function (m) { return m * mag; }).filter(function (s) { return span / s <= count + 1; })[0] || 10 * mag;
    var lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, ticks = [];
    for (var v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e9) / 1e9);
    return { lo: lo, hi: hi, ticks: ticks };
  }
  B.chart = function (root, T) {
    var err = T.errorBox();
    var dataIn = T.textarea('类目,销量,利润\n1月,120,40\n2月,180,65', 9);
    dataIn.value = '类目,销量,利润\n1月,120,40\n2月,180,65\n3月,150,52\n4月,230,88\n5月,210,76\n6月,290,110';
    var titleIn = T.input('text', '图表标题', '上半年销售');
    var type = T.seg([['bar', '柱状'], ['hbar', '条形'], ['line', '折线'], ['area', '面积'], ['pie', '饼图'], ['donut', '环形'], ['scatter', '散点'], ['radar', '雷达'], ['funnel', '漏斗']], 'bar', function () { draw(); });
    var palSel = T.select([['vivid', '鲜明'], ['pastel', '柔和'], ['earth', '大地'], ['mono', '黑白']], 'vivid');
    var showVal = T.checkbox('显示数值', true), showGrid = T.checkbox('显示网格', true);
    var bgSel = T.select([['#ffffff', '白底'], ['#f4f5f3', '纸面'], ['#111111', '深色'], ['transparent', '透明']], '#ffffff');
    var view = styleCanvas(mkCanvas(1200, 720));
    var ops = [];
    function op(o) { ops.push(o); }
    function buildOps() {
      ops = [];
      var d = parseChartData(dataIn.value), pal = CHART_PALETTES[palSel.value], W = 1200, H = 720;
      var dark = bgSel.value === '#111111', ink = dark ? '#f5f5f5' : '#111111', sub = dark ? '#aaaaaa' : '#666666', gridC = dark ? '#333333' : '#e3e3e3';
      if (bgSel.value !== 'transparent') op({ t: 'rect', x: 0, y: 0, w: W, h: H, fill: bgSel.value });
      if (titleIn.value.trim()) op({ t: 'text', x: W / 2, y: 52, s: titleIn.value.trim(), size: 34, bold: true, fill: ink, align: 'center' });
      var kind = type.get(), top = titleIn.value.trim() ? 96 : 48;
      var allVals = []; d.series.forEach(function (s) { allVals = allVals.concat(s.data); });
      function legend(x0, y0) {
        var x = x0;
        d.series.forEach(function (s, i) { op({ t: 'rect', x: x, y: y0 - 14, w: 22, h: 14, fill: pal[i % pal.length] }); op({ t: 'text', x: x + 30, y: y0, s: s.name, size: 20, fill: ink }); x += 60 + s.name.length * 22; });
      }
      if (kind === 'pie' || kind === 'donut') {
        var vals = d.series[0].data.map(function (v) { return Math.max(0, v); }), total = vals.reduce(function (a, b) { return a + b; }, 0) || 1;
        var cx = 430, cy = top + (H - top) / 2, R = Math.min(250, (H - top) / 2 - 30), a0 = -Math.PI / 2;
        vals.forEach(function (v, i) {
          var a1 = a0 + v / total * Math.PI * 2;
          op({ t: 'slice', cx: cx, cy: cy, r: R, r0: kind === 'donut' ? R * 0.55 : 0, a0: a0, a1: a1, fill: pal[i % pal.length] });
          var mid = (a0 + a1) / 2, lx = cx + Math.cos(mid) * (R + 36), ly = cy + Math.sin(mid) * (R + 36);
          if (showVal.box.checked && v / total > 0.03) op({ t: 'text', x: lx, y: ly, s: (v / total * 100).toFixed(1) + '%', size: 20, fill: ink, align: lx < cx ? 'right' : 'left' });
          a0 = a1;
        });
        d.labels.forEach(function (lb, i) {
          var y = top + 40 + i * 44;
          op({ t: 'rect', x: 830, y: y - 18, w: 24, h: 24, fill: pal[i % pal.length] });
          op({ t: 'text', x: 868, y: y + 2, s: lb + '  ' + d.series[0].data[i], size: 22, fill: ink });
        });
        return;
      }
      if (kind === 'radar') {
        var cx2 = W / 2, cy2 = top + (H - top) / 2 + 10, R2 = Math.min(240, (H - top) / 2 - 60);
        var maxV = Math.max.apply(null, allVals.concat([1])) * 1.1, n = d.labels.length;
        for (var ring = 1; ring <= 4; ring++) {
          var pts = d.labels.map(function (_, i) { var a = -Math.PI / 2 + i / n * Math.PI * 2; return [cx2 + Math.cos(a) * R2 * ring / 4, cy2 + Math.sin(a) * R2 * ring / 4]; });
          op({ t: 'poly', pts: pts, stroke: gridC, close: true });
        }
        d.labels.forEach(function (lb, i) {
          var a = -Math.PI / 2 + i / n * Math.PI * 2;
          op({ t: 'line', x1: cx2, y1: cy2, x2: cx2 + Math.cos(a) * R2, y2: cy2 + Math.sin(a) * R2, stroke: gridC });
          op({ t: 'text', x: cx2 + Math.cos(a) * (R2 + 34), y: cy2 + Math.sin(a) * (R2 + 34) + 7, s: lb, size: 21, fill: ink, align: 'center' });
        });
        d.series.forEach(function (s, si) {
          var pts = s.data.map(function (v, i) { var a = -Math.PI / 2 + i / n * Math.PI * 2, r = clamp(v / maxV, 0, 1) * R2; return [cx2 + Math.cos(a) * r, cy2 + Math.sin(a) * r]; });
          op({ t: 'poly', pts: pts, stroke: pal[si % pal.length], fill: rgba(pal[si % pal.length], 0.22), close: true, width: 3 });
          pts.forEach(function (p) { op({ t: 'circle', x: p[0], y: p[1], r: 5, fill: pal[si % pal.length] }); });
        });
        legend(90, H - 26); return;
      }
      if (kind === 'funnel') {
        var fvals = d.series[0].data, fmax = Math.max.apply(null, fvals.concat([1]));
        var fh = Math.min(86, (H - top - 60) / fvals.length), gap = 10;
        fvals.forEach(function (v, i) {
          var w = Math.max(90, v / fmax * 760), x = (W - w) / 2, y = top + 24 + i * (fh + gap);
          op({ t: 'rect', x: x, y: y, w: w, h: fh, fill: pal[i % pal.length], radius: 10 });
          op({ t: 'text', x: W / 2, y: y + fh / 2 + 8, s: d.labels[i] + '  ' + v + (i && fvals[i - 1] ? '  (' + (v / fvals[i - 1] * 100).toFixed(1) + '%)' : ''), size: 23, bold: true, fill: '#ffffff', align: 'center' });
        });
        return;
      }
      var L = 110, Rr = W - 50, Tt = top + 30, Bb = H - 96;
      if (kind === 'scatter') {
        var xs = d.series[0].data, ys = (d.series[1] || d.series[0]).data;
        var tx = niceTicks(Math.min.apply(null, xs), Math.max.apply(null, xs), 6), ty = niceTicks(Math.min.apply(null, ys), Math.max.apply(null, ys), 6);
        ty.ticks.forEach(function (v) { var y = Bb - (v - ty.lo) / (ty.hi - ty.lo) * (Bb - Tt); if (showGrid.box.checked) op({ t: 'line', x1: L, y1: y, x2: Rr, y2: y, stroke: gridC }); op({ t: 'text', x: L - 12, y: y + 6, s: String(v), size: 18, fill: sub, align: 'right' }); });
        tx.ticks.forEach(function (v) { var x = L + (v - tx.lo) / (tx.hi - tx.lo) * (Rr - L); op({ t: 'text', x: x, y: Bb + 32, s: String(v), size: 18, fill: sub, align: 'center' }); });
        xs.forEach(function (v, i) {
          var x = L + (v - tx.lo) / (tx.hi - tx.lo) * (Rr - L), y = Bb - (ys[i] - ty.lo) / (ty.hi - ty.lo) * (Bb - Tt);
          op({ t: 'circle', x: x, y: y, r: 8, fill: rgba(pal[0], 0.75) });
          if (showVal.box.checked) op({ t: 'text', x: x + 12, y: y - 8, s: d.labels[i], size: 17, fill: ink });
        });
        op({ t: 'text', x: (L + Rr) / 2, y: H - 24, s: d.series[0].name, size: 20, fill: ink, align: 'center' });
        op({ t: 'text', x: 34, y: (Tt + Bb) / 2, s: (d.series[1] || d.series[0]).name, size: 20, fill: ink, align: 'center', rotate: -90 });
        return;
      }
      if (kind === 'hbar') {
        var tk = niceTicks(Math.min(0, Math.min.apply(null, allVals)), Math.max.apply(null, allVals), 6);
        var nLab = d.labels.length, groupH = (Bb - Tt) / nLab, barH = Math.min(34, groupH * 0.72 / d.series.length);
        tk.ticks.forEach(function (v) { var x = L + 90 + (v - tk.lo) / (tk.hi - tk.lo) * (Rr - L - 90); if (showGrid.box.checked) op({ t: 'line', x1: x, y1: Tt, x2: x, y2: Bb, stroke: gridC }); op({ t: 'text', x: x, y: Bb + 32, s: String(v), size: 18, fill: sub, align: 'center' }); });
        d.labels.forEach(function (lb, i) {
          var gy = Tt + i * groupH;
          op({ t: 'text', x: L + 78, y: gy + groupH / 2 + 7, s: lb, size: 20, fill: ink, align: 'right' });
          d.series.forEach(function (s, si) {
            var v = s.data[i], x0 = L + 90 + (0 - tk.lo) / (tk.hi - tk.lo) * (Rr - L - 90), x1 = L + 90 + (v - tk.lo) / (tk.hi - tk.lo) * (Rr - L - 90);
            var y = gy + groupH / 2 - barH * d.series.length / 2 + si * barH;
            op({ t: 'rect', x: Math.min(x0, x1), y: y + 2, w: Math.max(1, Math.abs(x1 - x0)), h: barH - 4, fill: pal[si % pal.length], radius: 4 });
            if (showVal.box.checked) op({ t: 'text', x: x1 + 8, y: y + barH / 2 + 6, s: String(v), size: 17, fill: ink });
          });
        });
        legend(L + 90, H - 22); return;
      }
      var tk2 = niceTicks(Math.min(0, Math.min.apply(null, allVals)), Math.max.apply(null, allVals), 6);
      var Y = function (v) { return Bb - (v - tk2.lo) / (tk2.hi - tk2.lo) * (Bb - Tt); };
      tk2.ticks.forEach(function (v) { var y = Y(v); if (showGrid.box.checked) op({ t: 'line', x1: L, y1: y, x2: Rr, y2: y, stroke: gridC }); op({ t: 'text', x: L - 12, y: y + 6, s: String(v), size: 18, fill: sub, align: 'right' }); });
      var n2 = d.labels.length, slot = (Rr - L) / n2;
      d.labels.forEach(function (lb, i) { op({ t: 'text', x: L + slot * (i + 0.5), y: Bb + 34, s: lb, size: 19, fill: ink, align: 'center' }); });
      if (kind === 'bar') {
        var bw = Math.min(52, slot * 0.72 / d.series.length);
        d.series.forEach(function (s, si) {
          s.data.forEach(function (v, i) {
            var x = L + slot * i + slot / 2 - bw * d.series.length / 2 + si * bw;
            op({ t: 'rect', x: x + 2, y: Math.min(Y(v), Y(0)), w: bw - 4, h: Math.max(1, Math.abs(Y(0) - Y(v))), fill: pal[si % pal.length], radius: 4 });
            if (showVal.box.checked) op({ t: 'text', x: x + bw / 2, y: Y(v) - 8, s: String(v), size: 16, fill: ink, align: 'center' });
          });
        });
      } else { // line / area
        d.series.forEach(function (s, si) {
          var pts = s.data.map(function (v, i) { return [L + slot * (i + 0.5), Y(v)]; });
          if (kind === 'area') op({ t: 'poly', pts: pts.concat([[pts[pts.length - 1][0], Y(0)], [pts[0][0], Y(0)]]), fill: rgba(pal[si % pal.length], 0.25), close: true });
          op({ t: 'poly', pts: pts, stroke: pal[si % pal.length], width: 3.5 });
          pts.forEach(function (p, i) {
            op({ t: 'circle', x: p[0], y: p[1], r: 5.5, fill: pal[si % pal.length] });
            if (showVal.box.checked) op({ t: 'text', x: p[0], y: p[1] - 14, s: String(s.data[i]), size: 16, fill: ink, align: 'center' });
          });
        });
      }
      legend(L, H - 22);
    }
    function renderCanvas() {
      var x = view.getContext('2d'); x.clearRect(0, 0, 1200, 720);
      ops.forEach(function (o) {
        if (o.t === 'rect') { x.fillStyle = o.fill; if (o.radius) { rr(x, o.x, o.y, o.w, o.h, o.radius); x.fill(); } else x.fillRect(o.x, o.y, o.w, o.h); }
        else if (o.t === 'line') { x.strokeStyle = o.stroke; x.lineWidth = o.width || 1; x.beginPath(); x.moveTo(o.x1, o.y1); x.lineTo(o.x2, o.y2); x.stroke(); }
        else if (o.t === 'circle') { x.fillStyle = o.fill; x.beginPath(); x.arc(o.x, o.y, o.r, 0, 7); x.fill(); }
        else if (o.t === 'slice') { x.fillStyle = o.fill; x.beginPath(); x.arc(o.cx, o.cy, o.r, o.a0, o.a1); if (o.r0) x.arc(o.cx, o.cy, o.r0, o.a1, o.a0, true); else x.lineTo(o.cx, o.cy); x.closePath(); x.fill(); }
        else if (o.t === 'poly') { x.beginPath(); o.pts.forEach(function (p, i) { if (i) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); }); if (o.close) x.closePath(); if (o.fill) { x.fillStyle = o.fill; x.fill(); } if (o.stroke) { x.strokeStyle = o.stroke; x.lineWidth = o.width || 1.5; x.stroke(); } }
        else if (o.t === 'text') { x.save(); x.translate(o.x, o.y); if (o.rotate) x.rotate(o.rotate * Math.PI / 180); x.font = (o.bold ? '700 ' : '') + o.size + 'px sans-serif'; x.fillStyle = o.fill; x.textAlign = o.align || 'left'; x.fillText(o.s, 0, 0); x.restore(); }
      });
    }
    function toSVG() {
      var e = T.esc, parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="720" viewBox="0 0 1200 720">'];
      ops.forEach(function (o) {
        if (o.t === 'rect') parts.push('<rect x="' + o.x + '" y="' + o.y + '" width="' + o.w + '" height="' + o.h + '"' + (o.radius ? ' rx="' + o.radius + '"' : '') + ' fill="' + o.fill + '"/>');
        else if (o.t === 'line') parts.push('<line x1="' + o.x1 + '" y1="' + o.y1 + '" x2="' + o.x2 + '" y2="' + o.y2 + '" stroke="' + o.stroke + '" stroke-width="' + (o.width || 1) + '"/>');
        else if (o.t === 'circle') parts.push('<circle cx="' + o.x + '" cy="' + o.y + '" r="' + o.r + '" fill="' + o.fill + '"/>');
        else if (o.t === 'slice') {
          var p = function (r, a) { return (o.cx + Math.cos(a) * r).toFixed(1) + ' ' + (o.cy + Math.sin(a) * r).toFixed(1); };
          var large = (o.a1 - o.a0) > Math.PI ? 1 : 0, dAttr;
          if (o.r0) dAttr = 'M' + p(o.r, o.a0) + ' A' + o.r + ' ' + o.r + ' 0 ' + large + ' 1 ' + p(o.r, o.a1) + ' L' + p(o.r0, o.a1) + ' A' + o.r0 + ' ' + o.r0 + ' 0 ' + large + ' 0 ' + p(o.r0, o.a0) + ' Z';
          else dAttr = 'M' + o.cx + ' ' + o.cy + ' L' + p(o.r, o.a0) + ' A' + o.r + ' ' + o.r + ' 0 ' + large + ' 1 ' + p(o.r, o.a1) + ' Z';
          parts.push('<path d="' + dAttr + '" fill="' + o.fill + '"/>');
        } else if (o.t === 'poly') {
          var pts = o.pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
          parts.push('<' + (o.close ? 'polygon' : 'polyline') + ' points="' + pts + '" fill="' + (o.fill || 'none') + '"' + (o.stroke ? ' stroke="' + o.stroke + '" stroke-width="' + (o.width || 1.5) + '"' : '') + '/>');
        } else if (o.t === 'text') {
          var anchor = o.align === 'center' ? 'middle' : o.align === 'right' ? 'end' : 'start';
          parts.push('<text x="' + o.x + '" y="' + o.y + '" font-size="' + o.size + '" font-family="sans-serif"' + (o.bold ? ' font-weight="700"' : '') + ' fill="' + o.fill + '" text-anchor="' + anchor + '"' + (o.rotate ? ' transform="rotate(' + o.rotate + ' ' + o.x + ' ' + o.y + ')"' : '') + '>' + e(o.s) + '</text>');
        }
      });
      parts.push('</svg>');
      return parts.join('\n');
    }
    function draw() { err.clear(); try { buildOps(); renderCanvas(); } catch (e) { err.show(e.message); } }
    T.onInput([dataIn, titleIn, palSel, bgSel, showVal, showGrid], draw);
    root.appendChild(layout(T, [
      T.field('数据（CSV / TSV，第一列类目）', dataIn, '散点图取前两列数值作 X / Y；饼图/漏斗取第一列数值'),
      T.field('标题', titleIn), T.field('图表类型', type),
      T.h('div', { class: 'row wrap' }, [T.field('配色', palSel), T.field('背景', bgSel)]),
      showVal, showGrid,
      T.h('div', { class: 'row wrap' }, [
        T.btn('下载 PNG', 'btn-primary btn-sm', function () { downloadCanvas(T, view, 'chart', 'png'); }),
        T.btn('下载 SVG', 'btn-ghost btn-sm', function () { T.download('chart.svg', toSVG(), 'image/svg+xml'); }),
        T.copyBtn(toSVG, '复制 SVG 代码'),
      ]),
    ], [view], err));
    draw();
  };

  /* ================= imgwatermark 图片水印 ================= */
  B.imgwatermark = function (root, T) {
    var err = T.errorBox(), items = [demoImage(2)], logo = null, idx = 0;
    var view = styleCanvas(mkCanvas(960, 640));
    var meta = T.h('div', { class: 'hint' });
    var textIn = T.input('text', '水印文字', '© 我的作品');
    var sizeR = rangeField(T, '字号（相对宽度 %）', 1, 12, 4, 0.5, '%');
    var opacityR = rangeField(T, '不透明度', 5, 100, 55, 1, '%');
    var rotateR = rangeField(T, '旋转角度', -60, 60, -18, 1, '°');
    var colorC = colorField(T, '文字颜色', '#ffffff');
    var posSel = T.select([['tile', '平铺'], ['tl', '左上'], ['tc', '上中'], ['tr', '右上'], ['ml', '左中'], ['mc', '正中'], ['mr', '右中'], ['bl', '左下'], ['bc', '下中'], ['br', '右下']], 'tile');
    var densityR = rangeField(T, '平铺密度（列数）', 1, 6, 3, 1, '列');
    var logoScaleR = rangeField(T, 'Logo 宽度（相对 %）', 4, 40, 16, 1, '%');
    var fmt = fmtSelect(T);
    function render(o) {
      var s = imgSize(o), c = mkCanvas(s.w, s.h), x = c.getContext('2d');
      x.drawImage(srcOf(o), 0, 0);
      var fs = Math.max(12, s.w * sizeR.val() / 100);
      x.font = '700 ' + fs + 'px sans-serif';
      var tw = Math.max(x.measureText(textIn.value || ' ').width, logo ? s.w * logoScaleR.val() / 100 : 0);
      var th = logo ? tw * (imgSize(logo).h / imgSize(logo).w) : fs * 1.3;
      function stamp(cx, cy) {
        x.save(); x.translate(cx, cy); x.rotate(rotateR.val() * Math.PI / 180);
        x.globalAlpha = opacityR.val() / 100;
        if (logo) x.drawImage(srcOf(logo), -tw / 2, -th / 2, tw, th);
        else {
          x.fillStyle = colorC.val(); x.textAlign = 'center'; x.textBaseline = 'middle';
          x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = fs / 8; x.shadowOffsetY = 2;
          x.fillText(textIn.value, 0, 0);
        }
        x.restore();
      }
      if (posSel.value === 'tile') {
        var cols = densityR.val(), rows = Math.max(1, Math.round(cols * s.h / s.w));
        for (var r = 0; r < rows; r++) for (var col = 0; col < cols; col++)
          stamp((col + (r % 2 ? 0.75 : 0.25)) * s.w / cols, (r + 0.5) * s.h / rows);
      } else {
        var px = { l: tw / 2 + s.w * 0.03, c: s.w / 2, r: s.w - tw / 2 - s.w * 0.03 }[posSel.value[1]];
        var py = { t: th / 2 + s.h * 0.04, m: s.h / 2, b: s.h - th / 2 - s.h * 0.04 }[posSel.value[0]];
        stamp(px, py);
      }
      return c;
    }
    function paint() {
      var c = render(items[idx]);
      view.width = c.width; view.height = c.height; view.getContext('2d').drawImage(c, 0, 0);
      meta.textContent = '第 ' + (idx + 1) + '/' + items.length + ' 张 · ' + infoLine(T, items[idx]) + (logo ? ' · Logo 水印模式' : ' · 文字水印模式');
    }
    var drop = T.fileDrop('image/*', true, function (files) {
      Promise.all(files.map(loadImageFile)).then(function (list) { items = list; idx = 0; err.clear(); paint(); })
        .catch(function (e) { err.show(e.message); });
    }, '选择图片（可多选批量加水印）');
    var logoDrop = T.fileDrop('image/*', false, function (files) {
      loadImageFile(files[0]).then(function (o) { logo = o; paint(); T.toast('已切换为 Logo 水印'); }).catch(function (e) { err.show(e.message); });
    }, '可选：上传 Logo 作为水印');
    T.onInput([textIn, sizeR.input, opacityR.input, rotateR.input, colorC.input, posSel, densityR.input, logoScaleR.input], paint);
    root.appendChild(layout(T, [
      drop, T.field('水印文字', textIn), sizeR, colorC, opacityR, rotateR,
      T.field('位置', posSel), densityR, logoDrop, logoScaleR,
      T.h('div', { class: 'row wrap' }, [
        T.btn('上一张', 'btn-ghost btn-sm', function () { idx = (idx - 1 + items.length) % items.length; paint(); }),
        T.btn('下一张', 'btn-ghost btn-sm', function () { idx = (idx + 1) % items.length; paint(); }),
        T.btn('清除 Logo', 'btn-ghost btn-sm', function () { logo = null; paint(); }),
      ]),
      T.field('导出格式', fmt),
      T.h('div', { class: 'row wrap' }, [
        T.btn('下载当前', 'btn-primary btn-sm', function () { downloadCanvas(T, render(items[idx]), baseName(items[idx].name) + '-水印', fmt.value); }),
        T.btn('批量下载全部', 'btn-ghost btn-sm', function () {
          items.forEach(function (o, i) { setTimeout(function () { downloadCanvas(T, render(o), baseName(o.name) + '-水印', fmt.value); }, i * 450); });
          if (items.length > 1) T.toast('将依次下载 ' + items.length + ' 张，浏览器询问时请允许多文件下载');
        }),
      ]),
    ], [view, meta], err));
    if (items[0].img.naturalWidth) paint(); else items[0].img.onload = paint;
  };

  /* ================= imgcompare 图片对比 ================= */
  B.imgcompare = function (root, T) {
    var err = T.errorBox(), A = demoImage(0), Bimg = demoImage(1);
    var view = styleCanvas(mkCanvas(960, 640)); view.style.touchAction = 'none';
    var info = T.h('div', { class: 'stack' });
    var mode = T.seg([['slider', '滑杆'], ['side', '并排'], ['overlay', '叠加']], 'slider', function () { paint(); });
    var posR = rangeField(T, '滑杆位置 / 叠加透明度', 0, 100, 50, 1, '%');
    function paint() {
      var sa = imgSize(A), sb = imgSize(Bimg), W = 1200, H = 800;
      if (mode.get() === 'side') { W = 1400; H = 760; }
      view.width = W; view.height = H;
      var x = view.getContext('2d');
      x.fillStyle = '#ececec'; x.fillRect(0, 0, W, H);
      function label(txt, px, py) { x.font = '700 30px sans-serif'; var w = x.measureText(txt).width + 36; x.fillStyle = 'rgba(17,17,17,.78)'; rr(x, px, py, w, 52, 10); x.fill(); x.fillStyle = '#d4ff33'; x.fillText(txt, px + 18, py + 37); }
      if (mode.get() === 'side') {
        drawCover(x, A, 0, 0, W / 2 - 4, H); drawCover(x, Bimg, W / 2 + 4, 0, W / 2 - 4, H);
        label('A', 24, 24); label('B', W / 2 + 28, 24);
      } else if (mode.get() === 'overlay') {
        drawCover(x, A, 0, 0, W, H); x.globalAlpha = posR.val() / 100; drawCover(x, Bimg, 0, 0, W, H); x.globalAlpha = 1;
        label('A + B ' + posR.val() + '%', 24, 24);
      } else {
        drawCover(x, Bimg, 0, 0, W, H);
        var cut = W * posR.val() / 100;
        x.save(); x.beginPath(); x.rect(0, 0, cut, H); x.clip(); drawCover(x, A, 0, 0, W, H); x.restore();
        x.fillStyle = '#d4ff33'; x.fillRect(cut - 3, 0, 6, H);
        x.fillStyle = '#111'; x.beginPath(); x.arc(cut, H / 2, 30, 0, 7); x.fill();
        x.fillStyle = '#d4ff33'; x.font = '700 30px sans-serif'; x.textAlign = 'center'; x.fillText('↔', cut, H / 2 + 11); x.textAlign = 'left';
        label('A', 24, 24); label('B', W - 92, 24);
      }
      info.innerHTML = '';
      info.appendChild(T.kvTable([
        ['图片 A', A.name + ' · ' + sa.w + '×' + sa.h + (A.size ? ' · ' + T.fmtBytes(A.size) : '')],
        ['图片 B', Bimg.name + ' · ' + sb.w + '×' + sb.h + (Bimg.size ? ' · ' + T.fmtBytes(Bimg.size) : '')],
        ['宽高比', (sa.w / sa.h).toFixed(3) + ' vs ' + (sb.w / sb.h).toFixed(3)],
      ]));
    }
    function bindDrop(which) {
      return T.fileDrop('image/*', false, function (files) {
        loadImageFile(files[0]).then(function (o) { if (which === 'A') A = o; else Bimg = o; err.clear(); paint(); })
          .catch(function (e) { err.show(e.message); });
      }, '选择图片 ' + which);
    }
    var dragging = false;
    function setFromEvent(e) { var b = view.getBoundingClientRect(); posR.input.value = clamp((e.clientX - b.left) / b.width * 100, 0, 100); posR.input.dispatchEvent(new Event('input')); }
    view.addEventListener('pointerdown', function (e) { if (mode.get() === 'slider') { dragging = true; view.setPointerCapture(e.pointerId); setFromEvent(e); } });
    view.addEventListener('pointermove', function (e) { if (dragging) setFromEvent(e); });
    view.addEventListener('pointerup', function () { dragging = false; });
    T.onInput([posR.input], paint);
    root.appendChild(layout(T, [
      bindDrop('A'), bindDrop('B'), T.field('对比方式', mode), posR,
      T.h('div', { class: 'hint', text: '滑杆模式可直接在预览图上拖动分隔线。' }),
      T.h('div', { class: 'row wrap' }, [
        T.btn('交换 A / B', 'btn-ghost btn-sm', function () { var t = A; A = Bimg; Bimg = t; paint(); }),
        T.btn('导出对比图', 'btn-primary btn-sm', function () { downloadCanvas(T, view, 'compare', 'png'); }),
      ]),
    ], [view, info], err));
    var loaded = 0, onl = function () { if (++loaded >= 2) paint(); };
    [A, Bimg].forEach(function (o) { if (o.img.naturalWidth) onl(); else o.img.onload = onl; });
  };

  /* ================= avatar 头像生成 ================= */
  B.avatar = function (root, T) {
    var err = T.errorBox(), photo = demoImage(2), seed = 7;
    var view = styleCanvas(mkCanvas(512, 512)); view.style.maxWidth = '340px'; view.style.touchAction = 'none'; view.style.cursor = 'move';
    var mode = T.seg([['photo', '照片裁剪'], ['text', '文字头像'], ['geo', '渐变几何'], ['pixel', '像素头像']], 'photo', function () { paint(); });
    var shape = T.seg([['circle', '圆形'], ['rounded', '圆角'], ['square', '方形']], 'circle', function () { paint(); });
    var nameIn = T.input('text', '姓名 / 文字', '小明');
    var zoomR = rangeField(T, '照片缩放', 100, 300, 100, 1, '%');
    var borderR = rangeField(T, '描边宽度', 0, 40, 0, 1, 'px');
    var borderC = colorField(T, '描边颜色', '#111111');
    var bgC = colorField(T, '底色（文字/几何）', '#1d5f7a');
    var sizeSel = T.select([['256', '256×256'], ['512', '512×512'], ['1024', '1024×1024']], '512');
    var pan = { x: 0, y: 0 };
    var PAL = [['#1d5f7a', '#7ec8e3'], ['#e63946', '#f4a261'], ['#2a9d8f', '#e9c46a'], ['#7b2cbf', '#ef476f'], ['#111111', '#d4ff33'], ['#606c38', '#dda15e']];
    function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
    function render(S) {
      var c = mkCanvas(S, S), x = c.getContext('2d');
      x.save();
      if (shape.get() === 'circle') { x.beginPath(); x.arc(S / 2, S / 2, S / 2, 0, 7); x.clip(); }
      else if (shape.get() === 'rounded') { rr(x, 0, 0, S, S, S * 0.18); x.clip(); }
      var pal = PAL[(hashStr(nameIn.value || 'A') + seed) % PAL.length];
      if (mode.get() === 'photo') {
        x.fillStyle = '#eee'; x.fillRect(0, 0, S, S);
        var s = imgSize(photo), base = Math.max(S / s.w, S / s.h) * zoomR.val() / 100;
        var dw = s.w * base, dh = s.h * base;
        x.drawImage(srcOf(photo), (S - dw) / 2 + pan.x * S / 512, (S - dh) / 2 + pan.y * S / 512, dw, dh);
      } else if (mode.get() === 'text') {
        var g = x.createLinearGradient(0, 0, S, S); g.addColorStop(0, bgC.val()); g.addColorStop(1, pal[1]);
        x.fillStyle = g; x.fillRect(0, 0, S, S);
        var txt = (nameIn.value || 'A').trim(), show = /[\u4e00-\u9fff]/.test(txt) ? txt.slice(-2) : txt.split(/\s+/).map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
        x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.font = '700 ' + (show.length > 1 ? S * 0.36 : S * 0.46) + 'px sans-serif';
        x.fillText(show, S / 2, S / 2 + S * 0.02);
      } else if (mode.get() === 'geo') {
        var g2 = x.createLinearGradient(0, 0, S, S); g2.addColorStop(0, pal[0]); g2.addColorStop(1, pal[1]);
        x.fillStyle = g2; x.fillRect(0, 0, S, S);
        var rnd = hashStr(nameIn.value + seed), rand = function () { rnd = (Math.imul(rnd, 1103515245) + 12345) >>> 0; return rnd / 4294967296; };
        for (var i = 0; i < 14; i++) {
          x.fillStyle = 'rgba(255,255,255,' + (0.08 + rand() * 0.22) + ')';
          x.beginPath(); x.arc(rand() * S, rand() * S, S * (0.05 + rand() * 0.22), 0, 7); x.fill();
        }
        var txt2 = (nameIn.value || 'A').trim().slice(0, 1).toUpperCase();
        x.fillStyle = 'rgba(255,255,255,.95)'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.font = '700 ' + S * 0.42 + 'px sans-serif'; x.fillText(txt2, S / 2, S / 2);
      } else {
        x.fillStyle = '#f4f5f3'; x.fillRect(0, 0, S, S);
        var h = hashStr((nameIn.value || 'A') + ':' + seed), cell = S / 7;
        x.fillStyle = pal[0];
        for (var r = 0; r < 5; r++) for (var col = 0; col < 3; col++) {
          h = (Math.imul(h, 1103515245) + 12345) >>> 0;
          if (h % 2) { x.fillRect((col + 1) * cell, (r + 1) * cell, cell, cell); x.fillRect((5 - col) * cell, (r + 1) * cell, cell, cell); }
        }
      }
      x.restore();
      if (borderR.val() > 0) {
        x.strokeStyle = borderC.val(); x.lineWidth = borderR.val() * S / 512;
        if (shape.get() === 'circle') { x.beginPath(); x.arc(S / 2, S / 2, S / 2 - x.lineWidth / 2, 0, 7); x.stroke(); }
        else if (shape.get() === 'rounded') { rr(x, x.lineWidth / 2, x.lineWidth / 2, S - x.lineWidth, S - x.lineWidth, S * 0.18); x.stroke(); }
        else x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, S - x.lineWidth, S - x.lineWidth);
      }
      return c;
    }
    function paint() { var c = render(512); view.getContext('2d').clearRect(0, 0, 512, 512); view.getContext('2d').drawImage(c, 0, 0); }
    var drag = null;
    view.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; view.setPointerCapture(e.pointerId); });
    view.addEventListener('pointermove', function (e) {
      if (!drag || mode.get() !== 'photo') return;
      var b = view.getBoundingClientRect(), k = 512 / b.width;
      pan.x = drag.px + (e.clientX - drag.x) * k; pan.y = drag.py + (e.clientY - drag.y) * k; paint();
    });
    view.addEventListener('pointerup', function () { drag = null; });
    var drop = T.fileDrop('image/*', false, function (files) {
      loadImageFile(files[0]).then(function (o) { photo = o; pan = { x: 0, y: 0 }; mode.set('photo'); err.clear(); paint(); })
        .catch(function (e) { err.show(e.message); });
    }, '上传照片裁剪头像');
    T.onInput([nameIn, zoomR.input, borderR.input, borderC.input, bgC.input], paint);
    root.appendChild(layout(T, [
      drop, T.field('模式', mode), T.field('形状', shape), T.field('姓名 / 文字', nameIn),
      zoomR, borderR, borderC, bgC,
      T.h('div', { class: 'hint', text: '照片模式可拖动预览取景，滑杆缩放；文字/像素头像由姓名生成，换一批改变配色与图案。' }),
      T.h('div', { class: 'row wrap' }, [
        T.btn('换一批', 'btn-ghost btn-sm', function () { seed++; paint(); }),
        T.btn('重置取景', 'btn-ghost btn-sm', function () { pan = { x: 0, y: 0 }; zoomR.input.value = 100; paint(); }),
      ]),
      T.field('导出尺寸', sizeSel),
      T.btn('下载头像 PNG', 'btn-primary', function () { downloadCanvas(T, render(parseInt(sizeSel.value, 10)), 'avatar-' + sizeSel.value, 'png'); }),
    ], [view], err));
    if (photo.img.naturalWidth) paint(); else photo.img.onload = paint;
  };

  /* ================= imgcollage 图片拼图 ================= */
  B.imgcollage = function (root, T) {
    var err = T.errorBox(), items = [demoImage(0), demoImage(1), demoImage(2), demoImage(0)];
    var view = styleCanvas(mkCanvas(1200, 900));
    var meta = T.h('div', { class: 'hint' });
    var layoutSel = T.seg([['grid', '网格'], ['row', '横向等高'], ['col', '纵向等宽']], 'grid', function () { paint(); });
    var colsR = rangeField(T, '网格列数', 1, 6, 2, 1, '列');
    var gapR = rangeField(T, '间距', 0, 80, 16, 1, 'px');
    var radiusR = rangeField(T, '圆角', 0, 60, 12, 1, 'px');
    var bgC = colorField(T, '背景色', '#f4f5f3');
    var ratioSel = T.select([['1', '网格格子 1:1'], ['1.333', '网格格子 4:3'], ['0.75', '网格格子 3:4'], ['1.778', '网格格子 16:9']], '1');
    var fmt = fmtSelect(T);
    function render() {
      var gap = gapR.val(), radius = radiusR.val(), n = items.length, c, x;
      function cell(o, dx, dy, dw, dh) {
        x.save(); rr(x, dx, dy, dw, dh, radius); x.clip(); drawCover(x, o, dx, dy, dw, dh); x.restore();
      }
      if (layoutSel.get() === 'row') {
        var H = 800, widths = items.map(function (o) { var s = imgSize(o); return H * s.w / s.h; });
        var W = widths.reduce(function (a, b) { return a + b; }, 0) + gap * (n + 1);
        var scale = Math.min(1, 2400 / W); W *= scale; H *= scale;
        c = mkCanvas(W, H + gap * 2 * scale); x = c.getContext('2d');
        x.fillStyle = bgC.val(); x.fillRect(0, 0, c.width, c.height);
        var cx = gap * scale;
        items.forEach(function (o, i) { cell(o, cx, gap * scale, widths[i] * scale, H); cx += widths[i] * scale + gap * scale; });
      } else if (layoutSel.get() === 'col') {
        var W2 = 900, heights = items.map(function (o) { var s = imgSize(o); return W2 * s.h / s.w; });
        var H2 = heights.reduce(function (a, b) { return a + b; }, 0) + gap * (n + 1);
        var scale2 = Math.min(1, 3200 / H2); W2 *= scale2; H2 *= scale2;
        c = mkCanvas(W2 + gap * 2 * scale2, H2); x = c.getContext('2d');
        x.fillStyle = bgC.val(); x.fillRect(0, 0, c.width, c.height);
        var cy = gap * scale2;
        items.forEach(function (o, i) { cell(o, gap * scale2, cy, W2, heights[i] * scale2); cy += heights[i] * scale2 + gap * scale2; });
      } else {
        var cols = Math.min(colsR.val(), n), rows = Math.ceil(n / cols), cellW = 560, cellH = cellW / parseFloat(ratioSel.value);
        c = mkCanvas(cols * cellW + gap * (cols + 1), rows * cellH + gap * (rows + 1)); x = c.getContext('2d');
        x.fillStyle = bgC.val(); x.fillRect(0, 0, c.width, c.height);
        items.forEach(function (o, i) {
          cell(o, gap + (i % cols) * (cellW + gap), gap + Math.floor(i / cols) * (cellH + gap), cellW, cellH);
        });
      }
      return c;
    }
    function paint() {
      var c = render();
      view.width = c.width; view.height = c.height; view.getContext('2d').drawImage(c, 0, 0);
      meta.textContent = items.length + ' 张图片 · 拼图尺寸 ' + c.width + '×' + c.height;
    }
    var drop = T.fileDrop('image/*', true, function (files) {
      Promise.all(files.map(loadImageFile)).then(function (list) { items = list; err.clear(); paint(); })
        .catch(function (e) { err.show(e.message); });
    }, '选择多张图片拼图');
    T.onInput([colsR.input, gapR.input, radiusR.input, bgC.input, ratioSel], paint);
    root.appendChild(layout(T, [
      drop, T.field('布局', layoutSel), colsR, T.field('格子比例', ratioSel), gapR, radiusR, bgC,
      T.h('div', { class: 'row wrap' }, [
        T.btn('打乱顺序', 'btn-ghost btn-sm', function () { items.sort(function () { return Math.random() - 0.5; }); paint(); }),
        T.btn('移除最后一张', 'btn-ghost btn-sm', function () { if (items.length > 1) { items.pop(); paint(); } }),
        T.btn('原图打包 ZIP', 'btn-ghost btn-sm', function () {
          if (typeof JSZip === 'undefined') { T.toast('ZIP 组件未加载'); return; }
          var zip = new JSZip();
          items.forEach(function (o, i) { if (o.file) zip.file((i + 1) + '-' + o.name, o.file); });
          zip.generateAsync({ type: 'blob' }).then(function (blob) { T.download('collage-images.zip', blob); })
            .catch(function () { err.show('打包失败'); });
        }),
      ]),
      T.field('导出格式', fmt),
      T.btn('下载拼图', 'btn-primary', function () { downloadCanvas(T, render(), 'collage', fmt.value); }),
    ], [view, meta], err));
    var loaded = 0, onl = function () { if (++loaded >= items.length) paint(); };
    items.forEach(function (o) { if (o.img.naturalWidth) onl(); else o.img.onload = onl; });
  };

  /* ================= imgfilter 图片滤镜 ================= */
  B.imgfilter = function (root, T) {
    var err = T.errorBox(), cur = demoImage(1);
    var view = styleCanvas(mkCanvas(960, 640));
    var PRESETS = {
      original: { label: '原图', b: 100, c: 100, s: 100, h: 0, blur: 0, sepia: 0, gray: 0, inv: 0, sharp: 0 },
      bw: { label: '黑白', b: 102, c: 112, s: 100, h: 0, blur: 0, sepia: 0, gray: 100, inv: 0, sharp: 20 },
      vintage: { label: '复古', b: 104, c: 92, s: 78, h: -8, blur: 0, sepia: 48, gray: 0, inv: 0, sharp: 0 },
      cold: { label: '冷调', b: 102, c: 104, s: 92, h: 14, blur: 0, sepia: 0, gray: 0, inv: 0, sharp: 10 },
      warm: { label: '暖调', b: 106, c: 100, s: 112, h: -12, blur: 0, sepia: 22, gray: 0, inv: 0, sharp: 0 },
      vivid: { label: '鲜艳', b: 103, c: 112, s: 155, h: 0, blur: 0, sepia: 0, gray: 0, inv: 0, sharp: 30 },
      fade: { label: '褪色', b: 112, c: 82, s: 70, h: 0, blur: 0, sepia: 14, gray: 0, inv: 0, sharp: 0 },
      film: { label: '胶片', b: 100, c: 118, s: 88, h: -5, blur: 0, sepia: 18, gray: 0, inv: 0, sharp: 15 },
      invert: { label: '反色', b: 100, c: 100, s: 100, h: 0, blur: 0, sepia: 0, gray: 0, inv: 100, sharp: 0 },
      soft: { label: '柔焦', b: 108, c: 94, s: 108, h: 0, blur: 2, sepia: 0, gray: 0, inv: 0, sharp: 0 },
    };
    var sliders = {
      b: rangeField(T, '亮度', 40, 180, 100, 1, '%'), c: rangeField(T, '对比度', 40, 200, 100, 1, '%'),
      s: rangeField(T, '饱和度', 0, 250, 100, 1, '%'), h: rangeField(T, '色相旋转', -180, 180, 0, 1, '°'),
      blur: rangeField(T, '模糊', 0, 12, 0, 0.5, 'px'), sepia: rangeField(T, '怀旧 sepia', 0, 100, 0, 1, '%'),
      gray: rangeField(T, '灰度', 0, 100, 0, 1, '%'), inv: rangeField(T, '反色', 0, 100, 0, 1, '%'),
      sharp: rangeField(T, '锐化', 0, 100, 0, 1, '%'),
    };
    var strengthR = rangeField(T, '滤镜强度（与原图混合）', 0, 100, 100, 1, '%');
    var fmt = fmtSelect(T), showOriginal = false;
    function sharpen(x, w, h, amt) {
      if (!amt) return;
      var src = x.getImageData(0, 0, w, h), dst = x.createImageData(w, h), k = amt / 100;
      var kern = [0, -k, 0, -k, 1 + 4 * k, -k, 0, -k, 0];
      for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
        var idx = (yy * w + xx) * 4;
        for (var ch = 0; ch < 3; ch++) {
          var sum = 0, ki = 0;
          for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++, ki++) {
            var px = clamp(xx + dx, 0, w - 1), py = clamp(yy + dy, 0, h - 1);
            sum += src.data[(py * w + px) * 4 + ch] * kern[ki];
          }
          dst.data[idx + ch] = clamp(sum, 0, 255);
        }
        dst.data[idx + 3] = src.data[idx + 3];
      }
      x.putImageData(dst, 0, 0);
    }
    function render() {
      var s = imgSize(cur), c = mkCanvas(s.w, s.h), x = c.getContext('2d');
      x.drawImage(srcOf(cur), 0, 0);
      if (showOriginal) return c;
      var f = mkCanvas(s.w, s.h), fx = f.getContext('2d');
      var blurPx = sliders.blur.val() * Math.max(s.w, s.h) / 960;
      fx.filter = 'brightness(' + sliders.b.val() + '%) contrast(' + sliders.c.val() + '%) saturate(' + sliders.s.val() +
        '%) hue-rotate(' + sliders.h.val() + 'deg) blur(' + blurPx + 'px) sepia(' + sliders.sepia.val() +
        '%) grayscale(' + sliders.gray.val() + '%) invert(' + sliders.inv.val() + '%)';
      fx.drawImage(srcOf(cur), 0, 0);
      fx.filter = 'none';
      try { sharpen(fx, s.w, s.h, sliders.sharp.val()); } catch (e) {}
      x.globalAlpha = strengthR.val() / 100; x.drawImage(f, 0, 0); x.globalAlpha = 1;
      return c;
    }
    function paint() { var c = render(); view.width = c.width; view.height = c.height; view.getContext('2d').drawImage(c, 0, 0); }
    var presetRow = T.h('div', { class: 'row wrap' });
    Object.keys(PRESETS).forEach(function (key) {
      presetRow.appendChild(T.btn(PRESETS[key].label, 'btn-ghost btn-sm', function () {
        var p = PRESETS[key];
        Object.keys(sliders).forEach(function (k) { sliders[k].input.value = p[k]; sliders[k].input.dispatchEvent(new Event('input')); });
        paint();
      }));
    });
    var drop = T.fileDrop('image/*', false, function (files) {
      loadImageFile(files[0]).then(function (o) { cur = o; err.clear(); paint(); }).catch(function (e) { err.show(e.message); });
    }, '选择图片加滤镜');
    var holdBtn = T.btn('按住看原图', 'btn-ghost btn-sm');
    holdBtn.addEventListener('pointerdown', function () { showOriginal = true; paint(); });
    ['pointerup', 'pointerleave'].forEach(function (ev) { holdBtn.addEventListener(ev, function () { showOriginal = false; paint(); }); });
    T.onInput(Object.keys(sliders).map(function (k) { return sliders[k].input; }).concat([strengthR.input]), paint);
    root.appendChild(layout(T, [
      drop, T.field('预设滤镜', presetRow),
      sliders.b, sliders.c, sliders.s, sliders.h, sliders.blur, sliders.sepia, sliders.gray, sliders.inv, sliders.sharp, strengthR,
      T.field('导出格式', fmt),
      T.h('div', { class: 'row wrap' }, [
        holdBtn,
        T.btn('重置', 'btn-ghost btn-sm', function () { presetRow.querySelector('button').click(); strengthR.input.value = 100; paint(); }),
        T.btn('下载滤镜图', 'btn-primary btn-sm', function () { downloadCanvas(T, render(), baseName(cur.name) + '-滤镜', fmt.value); }),
      ]),
    ], [view, T.h('div', { class: 'hint', text: '滑杆实时预览；锐化为卷积处理，大图导出可能稍慢。' })], err));
    if (cur.img.naturalWidth) paint(); else cur.img.onload = paint;
  };

  /* ================= imgborder 图片边框 ================= */
  B.imgborder = function (root, T) {
    var err = T.errorBox(), cur = demoImage(0);
    var view = styleCanvas(mkCanvas(960, 640));
    var styleSel = T.seg([['solid', '纯色边框'], ['rounded', '圆角边框'], ['polaroid', '拍立得'], ['double', '双线相框'], ['shadow', '阴影卡片']], 'polaroid', function () { paint(); });
    var widthR = rangeField(T, '边框宽度（相对 %）', 0, 16, 5, 0.5, '%');
    var radiusR = rangeField(T, '圆角', 0, 80, 18, 1, 'px');
    var frameC = colorField(T, '边框颜色', '#ffffff');
    var bgC = colorField(T, '外围背景', '#f4f5f3');
    var captionIn = T.input('text', '拍立得说明文字', '2026 · 夏日');
    var fmt = fmtSelect(T);
    function render() {
      var s = imgSize(cur), bw = Math.round(s.w * widthR.val() / 100);
      var extraBottom = styleSel.get() === 'polaroid' ? Math.round(s.w * 0.16) : 0;
      var pad = styleSel.get() === 'shadow' ? Math.round(s.w * 0.06) : 0;
      var c = mkCanvas(s.w + bw * 2 + pad * 2, s.h + bw * 2 + extraBottom + pad * 2), x = c.getContext('2d');
      x.fillStyle = bgC.val(); x.fillRect(0, 0, c.width, c.height);
      var fx = pad, fy = pad, fw = s.w + bw * 2, fh = s.h + bw * 2 + extraBottom;
      if (styleSel.get() === 'shadow') { x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = s.w * 0.04; x.shadowOffsetY = s.w * 0.015; x.fillStyle = frameC.val(); rr(x, fx, fy, fw, fh, radiusR.val()); x.fill(); x.restore(); }
      else { x.fillStyle = frameC.val(); if (styleSel.get() === 'rounded') { rr(x, fx, fy, fw, fh, radiusR.val() + bw); x.fill(); } else x.fillRect(fx, fy, fw, fh); }
      x.save();
      if (styleSel.get() === 'rounded' || styleSel.get() === 'shadow') { rr(x, fx + bw, fy + bw, s.w, s.h, radiusR.val()); x.clip(); }
      x.drawImage(srcOf(cur), fx + bw, fy + bw);
      x.restore();
      if (styleSel.get() === 'double') {
        x.strokeStyle = frameC.val(); x.lineWidth = Math.max(2, bw * 0.18);
        x.strokeRect(fx + bw * 0.45, fy + bw * 0.45, fw - bw * 0.9, fh - bw * 0.9);
        x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = Math.max(1, bw * 0.08);
        x.strokeRect(fx + bw, fy + bw, s.w, s.h);
      }
      if (styleSel.get() === 'polaroid' && captionIn.value.trim()) {
        x.fillStyle = '#333333'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.font = Math.round(s.w * 0.045) + 'px "Segoe Script","KaiTi",cursive,sans-serif';
        x.fillText(captionIn.value.trim(), c.width / 2, fy + bw + s.h + extraBottom / 2 + bw / 2);
      }
      return c;
    }
    function paint() { var c = render(); view.width = c.width; view.height = c.height; view.getContext('2d').drawImage(c, 0, 0); }
    var drop = T.fileDrop('image/*', false, function (files) {
      loadImageFile(files[0]).then(function (o) { cur = o; err.clear(); paint(); }).catch(function (e) { err.show(e.message); });
    }, '选择照片加边框');
    T.onInput([widthR.input, radiusR.input, frameC.input, bgC.input, captionIn], paint);
    root.appendChild(layout(T, [
      drop, T.field('边框样式', styleSel), widthR, radiusR, frameC, bgC,
      T.field('拍立得说明文字', captionIn), T.field('导出格式', fmt),
      T.btn('下载带框图', 'btn-primary', function () { downloadCanvas(T, render(), baseName(cur.name) + '-边框', fmt.value); }),
    ], [view], err));
    if (cur.img.naturalWidth) paint(); else cur.img.onload = paint;
  };

  /* ================= socialcover 社媒封面 ================= */
  B.socialcover = function (root, T) {
    var err = T.errorBox(), bgImg = null, seed = 3;
    var SIZES = [
      ['og', 'OG 分享图 1200×630', 1200, 630], ['wechat', '微信公众号 900×383', 900, 383],
      ['xhs', '小红书 1080×1440', 1080, 1440], ['weibo', '微博 1080×1080', 1080, 1080],
      ['story', 'Story / 抖音 1080×1920', 1080, 1920], ['yt', 'YouTube 1280×720', 1280, 720],
      ['bili', 'B站 1146×717', 1146, 717], ['square', '方形 1080×1080', 1080, 1080],
    ];
    var sizeSel = T.select(SIZES.map(function (s) { return [s[0], s[1]]; }), 'xhs');
    var titleIn = T.textarea('封面大标题', 2); titleIn.value = '三分钟学会\n手机摄影构图';
    var subIn = T.input('text', '副标题', '新手也能拍出大片感 · 附参数表');
    var tagIn = T.input('text', '角标 / 标签', '干货分享');
    var alignSel = T.seg([['left', '左对齐'], ['center', '居中']], 'left', function () { paint(); });
    var fontSel = T.select([['sans', '黑体（粗）'], ['serif', '宋体 / 衬线'], ['kai', '楷体']], 'sans');
    var titleScaleR = rangeField(T, '标题字号（相对宽度 %）', 4, 16, 9, 0.5, '%');
    var darkenR = rangeField(T, '背景压暗', 0, 80, 35, 1, '%');
    var textC = colorField(T, '文字颜色', '#ffffff');
    var accentC = colorField(T, '强调色', '#d4ff33');
    var fmt = T.select([['png', 'PNG'], ['jpg', 'JPG']], 'png');
    var view = styleCanvas(mkCanvas(1080, 1440)); view.style.maxHeight = '72vh'; view.style.width = 'auto'; view.style.maxWidth = '100%';
    var GRADS = [['#1d5f7a', '#0b2530'], ['#e63946', '#5c164e'], ['#2a9d8f', '#123332'], ['#111111', '#3a3a3a'], ['#f4a261', '#bc4749'], ['#7b2cbf', '#10002b'], ['#606c38', '#283618']];
    function fontFamily() { return fontSel.value === 'serif' ? '"Songti SC","SimSun",serif' : fontSel.value === 'kai' ? '"KaiTi","STKaiti",serif' : '"PingFang SC","Microsoft YaHei",sans-serif'; }
    function render() {
      var spec = SIZES.filter(function (s) { return s[0] === sizeSel.value; })[0], W = spec[2], H = spec[3];
      var c = mkCanvas(W, H), x = c.getContext('2d');
      if (bgImg) drawCover(x, bgImg, 0, 0, W, H);
      else {
        var g = GRADS[seed % GRADS.length], grad = x.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, g[0]); grad.addColorStop(1, g[1]); x.fillStyle = grad; x.fillRect(0, 0, W, H);
        x.fillStyle = 'rgba(255,255,255,.10)';
        x.beginPath(); x.arc(W * 0.88, H * 0.12, W * 0.34, 0, 7); x.fill();
        x.beginPath(); x.arc(W * 0.08, H * 0.92, W * 0.26, 0, 7); x.fill();
      }
      if (darkenR.val() > 0) { x.fillStyle = 'rgba(0,0,0,' + darkenR.val() / 100 + ')'; x.fillRect(0, 0, W, H); }
      var pad = W * 0.08, center = alignSel.get() === 'center';
      var tx = center ? W / 2 : pad;
      x.textAlign = center ? 'center' : 'left';
      var ty = H * (H > W ? 0.16 : 0.2);
      if (tagIn.value.trim()) {
        x.font = '700 ' + W * 0.032 + 'px ' + fontFamily();
        var tw = x.measureText(tagIn.value.trim()).width + W * 0.05, th = W * 0.062;
        var bx = center ? W / 2 - tw / 2 : pad;
        x.fillStyle = accentC.val(); rr(x, bx, ty, tw, th, th / 2); x.fill();
        x.fillStyle = '#111111'; x.textBaseline = 'middle';
        x.fillText(tagIn.value.trim(), center ? W / 2 : bx + W * 0.025, ty + th / 2 + 2);
        ty += th + H * 0.045;
      }
      var fs = W * titleScaleR.val() / 100;
      x.font = '800 ' + fs + 'px ' + fontFamily();
      x.fillStyle = textC.val(); x.textBaseline = 'top';
      x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = fs * 0.12; x.shadowOffsetY = 3;
      var lines = wrapText(x, titleIn.value, W - pad * 2);
      lines.forEach(function (line) { x.fillText(line, tx, ty); ty += fs * 1.22; });
      x.shadowBlur = 0; x.shadowOffsetY = 0;
      ty += H * 0.02;
      x.fillStyle = accentC.val();
      x.fillRect(center ? W / 2 - W * 0.06 : pad, ty, W * 0.12, Math.max(5, W * 0.008));
      ty += H * 0.035;
      if (subIn.value.trim()) {
        x.font = '500 ' + W * 0.038 + 'px ' + fontFamily();
        x.fillStyle = textC.val(); x.globalAlpha = 0.92;
        wrapText(x, subIn.value.trim(), W - pad * 2).forEach(function (line) { x.fillText(line, tx, ty); ty += W * 0.052; });
        x.globalAlpha = 1;
      }
      return c;
    }
    function paint() { var c = render(); view.width = c.width; view.height = c.height; view.getContext('2d').drawImage(c, 0, 0); }
    var drop = T.fileDrop('image/*', false, function (files) {
      loadImageFile(files[0]).then(function (o) { bgImg = o; err.clear(); paint(); }).catch(function (e) { err.show(e.message); });
    }, '可选：上传背景图（不传用渐变）');
    T.onInput([sizeSel, titleIn, subIn, tagIn, fontSel, titleScaleR.input, darkenR.input, textC.input, accentC.input], paint);
    root.appendChild(layout(T, [
      T.field('平台尺寸', sizeSel), drop,
      T.field('大标题（可换行）', titleIn), T.field('副标题', subIn), T.field('角标标签', tagIn),
      T.field('对齐', alignSel), T.field('字体', fontSel), titleScaleR, darkenR, textC, accentC,
      T.h('div', { class: 'row wrap' }, [
        T.btn('换渐变配色', 'btn-ghost btn-sm', function () { seed++; paint(); }),
        T.btn('清除背景图', 'btn-ghost btn-sm', function () { bgImg = null; paint(); }),
      ]),
      T.field('导出格式', fmt),
      T.btn('下载封面', 'btn-primary', function () { downloadCanvas(T, render(), 'cover-' + sizeSel.value, fmt.value, 0.94); }),
    ], [view], err));
    paint();
  };
})();
