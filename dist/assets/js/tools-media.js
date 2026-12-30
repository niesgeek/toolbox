/* Media Box tools: mediainfo / vidframe / vid2gif / audioedit / audioconv /
   subconv / vidtransform. All processing is local (WebAudio / Canvas /
   MediaRecorder / vendor lamejs + omggif). Own implementation. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  /* ---------------- shared helpers ---------------- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const baseName = (name) => String(name || 'media').replace(/\.[^.]+$/, '') || 'media';

  function fmtTime(sec, ms) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
    const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
    let out = (h > 0 ? h + ':' : '') + mm + ':' + ss;
    if (ms) out += '.' + String(Math.floor((sec % 1) * 1000)).padStart(3, '0');
    return out;
  }
  const fmtDur = (sec) => {
    if (!isFinite(sec)) return '未知';
    if (sec < 60) return sec.toFixed(2).replace(/\.?0+$/, '') + ' 秒';
    return fmtTime(sec) + '（' + sec.toFixed(1) + ' 秒）';
  };
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  const aspect = (w, h) => {
    if (!w || !h) return '-';
    const g = gcd(w, h) || 1;
    return (w / g) + ':' + (h / g) + '（' + (w / h).toFixed(3) + '）';
  };

  let sharedCtx = null;
  function audioCtx() {
    if (!sharedCtx) sharedCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (sharedCtx.state === 'suspended') sharedCtx.resume();
    return sharedCtx;
  }
  async function decodeAudio(file) {
    const buf = await file.arrayBuffer();
    try {
      return await audioCtx().decodeAudioData(buf);
    } catch (e) {
      throw new Error('无法解码这个音频文件，浏览器可能不支持该格式（常见支持：MP3 / WAV / OGG / M4A / FLAC / WebM 音频）。');
    }
  }
  /* Resample / downmix an AudioBuffer; returns {sampleRate, channels:[Float32Array]} */
  async function renderBuffer(buffer, targetRate, mono) {
    const rate = targetRate || buffer.sampleRate;
    const ch = mono ? 1 : Math.min(2, buffer.numberOfChannels);
    if (rate === buffer.sampleRate && ch === buffer.numberOfChannels) {
      const channels = [];
      for (let i = 0; i < ch; i++) channels.push(buffer.getChannelData(i).slice());
      return { sampleRate: rate, channels, duration: buffer.duration };
    }
    const len = Math.max(1, Math.ceil(buffer.duration * rate));
    const off = new OfflineAudioContext(ch, len, rate);
    const src = off.createBufferSource();
    src.buffer = buffer;
    src.connect(off.destination);
    src.start();
    const rendered = await off.startRendering();
    const channels = [];
    for (let i = 0; i < ch; i++) channels.push(rendered.getChannelData(i).slice());
    return { sampleRate: rate, channels, duration: rendered.duration };
  }
  function encodeWAV(sampleRate, channels) {
    const nCh = channels.length, len = channels[0].length;
    const bytes = 44 + len * nCh * 2;
    const ab = new ArrayBuffer(bytes), v = new DataView(ab);
    const wstr = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
    wstr(0, 'RIFF'); v.setUint32(4, bytes - 8, true); wstr(8, 'WAVE');
    wstr(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, nCh, true); v.setUint32(24, sampleRate, true);
    v.setUint32(28, sampleRate * nCh * 2, true); v.setUint16(32, nCh * 2, true);
    v.setUint16(34, 16, true); wstr(36, 'data'); v.setUint32(40, len * nCh * 2, true);
    let off = 44;
    for (let i = 0; i < len; i++) for (let c = 0; c < nCh; c++) {
      const s = clamp(channels[c][i], -1, 1);
      v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
      off += 2;
    }
    return new Blob([ab], { type: 'audio/wav' });
  }
  function encodeMP3(sampleRate, channels, kbps) {
    if (typeof lamejs === 'undefined' || !lamejs.Mp3Encoder)
      throw new Error('MP3 编码库未加载，请刷新页面重试。');
    const nCh = Math.min(2, channels.length);
    const enc = new lamejs.Mp3Encoder(nCh, sampleRate, kbps);
    const toI16 = (f32) => {
      const out = new Int16Array(f32.length);
      for (let i = 0; i < f32.length; i++) {
        const s = clamp(f32[i], -1, 1);
        out[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
      }
      return out;
    };
    const L = toI16(channels[0]), R = nCh > 1 ? toI16(channels[1]) : L;
    const parts = [], CHUNK = 1152;
    for (let i = 0; i < L.length; i += CHUNK) {
      const d = enc.encodeBuffer(L.subarray(i, i + CHUNK), R.subarray(i, i + CHUNK));
      if (d.length) parts.push(new Uint8Array(d));
    }
    const tail = enc.flush();
    if (tail.length) parts.push(new Uint8Array(tail));
    return new Blob(parts, { type: 'audio/mpeg' });
  }
  function progressBar(T) {
    const bar = T.h('div', { class: 'progress', hidden: true }, T.h('i'));
    return {
      el: bar,
      set(pct) { bar.hidden = false; bar.firstChild.style.width = clamp(pct, 0, 100) + '%'; },
      hide() { bar.hidden = true; bar.firstChild.style.width = '0'; },
    };
  }
  function loadVideo(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;
      const timer = setTimeout(() => reject(new Error('读取视频超时，文件可能损坏或格式不受浏览器支持（常见支持：MP4 / WebM / MOV(H.264)）。')), 20000);
      video.onloadedmetadata = () => { clearTimeout(timer); resolve({ video, url }); };
      video.onerror = () => { clearTimeout(timer); URL.revokeObjectURL(url); reject(new Error('无法读取这个视频，浏览器可能不支持该编码（常见支持：MP4(H.264) / WebM）。')); };
      video.src = url;
    });
  }
  function seekTo(video, t) {
    return new Promise((resolve) => {
      if (Math.abs(video.currentTime - t) < 0.001 && video.readyState >= 2) return resolve();
      const done = () => { video.removeEventListener('seeked', done); resolve(); };
      video.addEventListener('seeked', done);
      video.currentTime = t;
      setTimeout(done, 3000);
    });
  }
  const isVideoFile = (f) => /^video\//.test(f.type) || /\.(mp4|webm|mov|m4v|mkv|avi)$/i.test(f.name);
  const isAudioFile = (f) => /^audio\//.test(f.type) || /\.(mp3|wav|ogg|m4a|aac|flac|opus|weba)$/i.test(f.name);

  /* ---------------- mediainfo ---------------- */
  window.BOX_TOOLS.mediainfo = function (root, T) {
    const err = T.errorBox();
    const out = T.h('div', { class: 'stack' });
    let info = null;

    function drawWaveform(buffer) {
      const W = 960, H = 180;
      const canvas = T.h('canvas', { class: 'tool-canvas', width: W, height: H });
      canvas.style.width = '100%';
      const ctx = canvas.getContext('2d');
      const dark = document.documentElement.dataset.theme === 'dark';
      ctx.fillStyle = dark ? '#20231A' : '#FFFFFF';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = dark ? '#33372A' : '#DDE1D8';
      ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
      const data = buffer.getChannelData(0);
      const step = Math.max(1, Math.floor(data.length / W));
      ctx.fillStyle = '#7FB800';
      for (let x = 0; x < W; x++) {
        let min = 1, max = -1;
        const start = x * step;
        for (let i = 0; i < step; i += Math.max(1, Math.floor(step / 64))) {
          const v = data[start + i] || 0;
          if (v < min) min = v;
          if (v > max) max = v;
        }
        const y1 = (1 - max) * H / 2, y2 = (1 - min) * H / 2;
        ctx.fillRect(x, y1, 1, Math.max(1, y2 - y1));
      }
      return canvas;
    }

    async function handle(file) {
      err.clear(); out.innerHTML = ''; info = null;
      const rows = [
        ['文件名', file.name],
        ['类型', file.type || '未知'],
        ['大小', T.fmtBytes(file.size) + '（' + file.size + ' 字节）'],
      ];
      info = { name: file.name, type: file.type, size: file.size };
      const previewWrap = T.h('div', { class: 'stack' });
      try {
        if (isVideoFile(file)) {
          const { video, url } = await loadVideo(file);
          video.controls = true;
          video.style.maxWidth = '100%';
          video.style.borderRadius = '12px';
          const dur = video.duration;
          rows.push(['时长', fmtDur(dur)],
            ['分辨率', video.videoWidth + ' × ' + video.videoHeight],
            ['宽高比', aspect(video.videoWidth, video.videoHeight)],
            ['总码率（估算）', isFinite(dur) && dur > 0 ? (file.size * 8 / dur / 1e6).toFixed(2) + ' Mbps' : '-'],
            ['帧率', '浏览器不提供精确帧率，可用「视频截帧」逐帧查看']);
          Object.assign(info, { duration: dur, width: video.videoWidth, height: video.videoHeight });
          previewWrap.appendChild(video);
          // try audio track info too
          try {
            const buf = await decodeAudio(file);
            rows.push(['音轨采样率', buf.sampleRate + ' Hz'], ['音轨声道', buf.numberOfChannels]);
            Object.assign(info, { audioSampleRate: buf.sampleRate, audioChannels: buf.numberOfChannels });
            previewWrap.appendChild(T.h('div', { class: 'pane-label', text: '音轨波形' }));
            previewWrap.appendChild(drawWaveform(buf));
          } catch (e) { /* no audio track or undecodable: fine */ }
          video.addEventListener('emptied', () => URL.revokeObjectURL(url));
        } else if (isAudioFile(file)) {
          const url = URL.createObjectURL(file);
          const audio = T.h('audio', { controls: true, src: url });
          audio.style.width = '100%';
          const buf = await decodeAudio(file);
          rows.push(['时长', fmtDur(buf.duration)],
            ['采样率', buf.sampleRate + ' Hz'],
            ['声道数', buf.numberOfChannels],
            ['采样点数', buf.length.toLocaleString()],
            ['总码率（估算）', buf.duration > 0 ? Math.round(file.size * 8 / buf.duration / 1000) + ' kbps' : '-']);
          Object.assign(info, {
            duration: buf.duration, sampleRate: buf.sampleRate,
            channels: buf.numberOfChannels, samples: buf.length,
          });
          previewWrap.appendChild(audio);
          previewWrap.appendChild(T.h('div', { class: 'pane-label', text: '波形图' }));
          previewWrap.appendChild(drawWaveform(buf));
        } else {
          throw new Error('请选择音视频文件（MP4 / WebM / MP3 / WAV / OGG / M4A 等）。');
        }
      } catch (e) {
        err.show(e.message || String(e));
        return;
      }
      out.appendChild(T.kvTable(rows));
      out.appendChild(previewWrap);
      out.appendChild(T.h('div', { class: 'row wrap' }, [
        T.btn('导出 JSON', 'btn-primary btn-sm', () =>
          T.download(baseName(file.name) + '-info.json', JSON.stringify(info, null, 2), 'application/json')),
        T.copyBtn(() => JSON.stringify(info, null, 2), '复制 JSON'),
      ]));
    }

    root.appendChild(T.h('div', { class: 'stack' }, [
      T.fileDrop('audio/*,video/*', false, (files) => handle(files[0]),
        '点击选择音视频文件，或拖到这里查看信息'),
      err.el, out,
      T.h('p', { class: 'hint', text: '时长 / 分辨率来自浏览器媒体元数据；采样率 / 声道来自本地解码。文件不上传。' }),
    ]));
  };

  /* ---------------- vidframe ---------------- */
  window.BOX_TOOLS.vidframe = function (root, T) {
    const err = T.errorBox();
    const stage = T.h('div', { class: 'stack' });
    let video = null, fileName = 'video', frames = [];

    function capture(format) {
      if (!video || !video.videoWidth) { T.toast('请先选择视频'); return; }
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d').drawImage(video, 0, 0);
      const t = video.currentTime;
      canvas.toBlob((blob) => {
        if (!blob) { err.show('截帧失败，请换个时间点重试。'); return; }
        const ext = format === 'image/jpeg' ? 'jpg' : 'png';
        const name = baseName(fileName) + '-' + fmtTime(t, true).replace(/[:.]/g, '-') + '.' + ext;
        const url = URL.createObjectURL(blob);
        const item = { blob, name, url, t };
        frames.push(item);
        renderFrames();
        T.toast('已截取 ' + fmtTime(t, true) + ' 的画面');
      }, format, 0.92);
    }
    const frameList = T.h('div', { class: 'stack' });
    function renderFrames() {
      frameList.innerHTML = '';
      if (!frames.length) return;
      frameList.appendChild(T.h('div', { class: 'pane-label', text: '已截取 ' + frames.length + ' 帧' }));
      const grid = T.h('div', { class: 'stat-grid' });
      frames.forEach((f, i) => {
        const img = T.h('img', { src: f.url, alt: f.name });
        img.style.cssText = 'width:100%;border-radius:8px;display:block';
        grid.appendChild(T.h('div', { class: 'stat-card' }, [
          img,
          T.h('div', { class: 'stat-label', text: fmtTime(f.t, true) }),
          T.h('div', { class: 'row', style: 'justify-content:center;margin-top:6px' }, [
            T.btn('下载', 'btn-ghost btn-sm', () => T.download(f.name, f.blob)),
            T.btn('删除', 'btn-ghost btn-sm', () => {
              URL.revokeObjectURL(f.url); frames.splice(i, 1); renderFrames();
            }),
          ]),
        ]));
      });
      frameList.appendChild(grid);
      frameList.appendChild(T.btn('全部下载', 'btn-primary btn-sm', () => {
        frames.forEach((f, i) => setTimeout(() => T.download(f.name, f.blob), i * 350));
        T.toast('正在依次下载，请允许浏览器多文件下载');
      }));
    }

    async function handle(file) {
      err.clear(); stage.innerHTML = ''; frames = []; renderFrames();
      fileName = file.name;
      try {
        const loaded = await loadVideo(file);
        video = loaded.video;
        video.controls = true;
        video.muted = false;
        video.style.cssText = 'width:100%;border-radius:12px;background:#000';
        const dur = video.duration;
        const slider = T.h('input', { type: 'range', min: '0', max: String(dur || 0), step: '0.01', value: '0' });
        const timeInput = T.input('number', '秒', '0');
        timeInput.step = '0.01'; timeInput.min = '0'; timeInput.style.maxWidth = '130px';
        const timeLabel = T.h('span', { class: 'hint', text: '00:00.000 / ' + fmtTime(dur, true) });
        const sync = () => {
          slider.value = String(video.currentTime);
          timeInput.value = video.currentTime.toFixed(2);
          timeLabel.textContent = fmtTime(video.currentTime, true) + ' / ' + fmtTime(dur, true);
        };
        video.addEventListener('timeupdate', sync);
        slider.addEventListener('input', () => { video.pause(); seekTo(video, parseFloat(slider.value)); });
        timeInput.addEventListener('change', () => {
          const t = clamp(parseFloat(timeInput.value) || 0, 0, dur || 0);
          video.pause(); seekTo(video, t).then(sync);
        });
        const fmtSeg = T.seg([['image/png', 'PNG'], ['image/jpeg', 'JPEG']], 'image/png');
        stage.appendChild(T.kvTable([
          ['文件', file.name], ['时长', fmtDur(dur)],
          ['分辨率', video.videoWidth + ' × ' + video.videoHeight],
        ]));
        stage.appendChild(video);
        stage.appendChild(slider);
        stage.appendChild(T.h('div', { class: 'row wrap' }, [
          T.h('span', { class: 'hint', text: '定位到（秒）' }), timeInput, timeLabel,
          T.btn('后退 1 秒', 'btn-ghost btn-sm', () => seekTo(video, Math.max(0, video.currentTime - 1)).then(sync)),
          T.btn('前进 1 秒', 'btn-ghost btn-sm', () => seekTo(video, Math.min(dur, video.currentTime + 1)).then(sync)),
        ]));
        stage.appendChild(T.h('div', { class: 'row wrap' }, [
          fmtSeg,
          T.btn('截取当前帧', 'btn-primary', () => capture(fmtSeg.get())),
          T.h('span', { class: 'hint', text: '可连续截多帧，再批量下载' }),
        ]));
        sync();
      } catch (e) { err.show(e.message || String(e)); }
    }

    root.appendChild(T.h('div', { class: 'stack' }, [
      T.fileDrop('video/*', false, (files) => handle(files[0]), '点击选择视频，或拖到这里截帧'),
      err.el, stage, frameList,
    ]));
  };

  /* ---------------- vid2gif ---------------- */
  function medianCutPalette(samples, maxColors) {
    // samples: array of [r,g,b]
    let boxes = [samples];
    while (boxes.length < maxColors) {
      let bi = -1, bestRange = -1, bestCh = 0;
      boxes.forEach((box, i) => {
        if (box.length < 2) return;
        for (let c = 0; c < 3; c++) {
          let mn = 255, mx = 0;
          for (const p of box) { if (p[c] < mn) mn = p[c]; if (p[c] > mx) mx = p[c]; }
          if (mx - mn > bestRange) { bestRange = mx - mn; bi = i; bestCh = c; }
        }
      });
      if (bi < 0 || bestRange === 0) break;
      const box = boxes.splice(bi, 1)[0].sort((a, b) => a[bestCh] - b[bestCh]);
      const mid = Math.floor(box.length / 2);
      boxes.push(box.slice(0, mid), box.slice(mid));
    }
    const palette = boxes.map((box) => {
      let r = 0, g = 0, b = 0;
      for (const p of box) { r += p[0]; g += p[1]; b += p[2]; }
      const n = Math.max(1, box.length);
      return (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n);
    });
    while (palette.length < 256) palette.push(0);
    return palette.slice(0, 256);
  }

  window.BOX_TOOLS.vid2gif = function (root, T) {
    const err = T.errorBox();
    const stage = T.h('div', { class: 'stack' });
    const prog = progressBar(T);
    const result = T.h('div', { class: 'stack' });
    let video = null, fileName = 'video', busy = false;

    async function handle(file) {
      err.clear(); stage.innerHTML = ''; result.innerHTML = '';
      fileName = file.name;
      try {
        const loaded = await loadVideo(file);
        video = loaded.video;
        video.controls = true;
        video.style.cssText = 'width:100%;border-radius:12px;background:#000';
        const dur = video.duration || 0;
        const startIn = T.input('number', '开始秒', '0');
        const endIn = T.input('number', '结束秒', String(Math.min(5, dur).toFixed(1)));
        [startIn, endIn].forEach((el) => { el.step = '0.1'; el.min = '0'; el.style.maxWidth = '130px'; });
        const fpsSel = T.select([[5, '5 fps'], [8, '8 fps'], [10, '10 fps'], [12, '12 fps'], [15, '15 fps']], 10);
        const widthSel = T.select([[240, '240 px'], [320, '320 px'], [400, '400 px'], [480, '480 px']], 320);
        const loopChk = T.checkbox('无限循环', true);
        const makeBtn = T.btn('生成 GIF', 'btn-primary', async () => {
          if (busy) return;
          err.clear(); result.innerHTML = '';
          if (typeof GifWriter === 'undefined') { err.show('GIF 编码库未加载，请刷新页面重试。'); return; }
          let start = clamp(parseFloat(startIn.value) || 0, 0, dur);
          let end = clamp(parseFloat(endIn.value) || 0, 0, dur);
          if (end <= start) { err.show('结束时间必须大于开始时间。'); return; }
          if (end - start > 10) { end = start + 10; T.toast('片段最长 10 秒，已自动截断'); }
          const fps = parseInt(fpsSel.value, 10);
          const outW = parseInt(widthSel.value, 10);
          const outH = Math.max(2, Math.round(outW * video.videoHeight / video.videoWidth / 2) * 2);
          const frameCount = Math.max(2, Math.round((end - start) * fps));
          busy = true; makeBtn.disabled = true;
          try {
            const canvas = document.createElement('canvas');
            canvas.width = outW; canvas.height = outH;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            // pass 1: sample pixels for palette
            const samples = [];
            for (const t of [start, start + (end - start) / 2, Math.max(start, end - 0.05)]) {
              await seekTo(video, t);
              ctx.drawImage(video, 0, 0, outW, outH);
              const d = ctx.getImageData(0, 0, outW, outH).data;
              for (let i = 0; i < d.length; i += 16) samples.push([d[i], d[i + 1], d[i + 2]]);
            }
            const palette = medianCutPalette(samples, 256);
            const palRgb = palette.map((c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255]);
            const cache = new Map();
            const nearest = (r, g, b) => {
              const key = (r << 16) | (g << 8) | b;
              let idx = cache.get(key);
              if (idx !== undefined) return idx;
              let best = 0, bestD = Infinity;
              for (let i = 0; i < 256; i++) {
                const p = palRgb[i];
                const dr = r - p[0], dg = g - p[1], db = b - p[2];
                const dist = dr * dr * 3 + dg * dg * 4 + db * db * 2;
                if (dist < bestD) { bestD = dist; best = i; if (!dist) break; }
              }
              if (cache.size > 200000) cache.clear();
              cache.set(key, best);
              return best;
            };
            const buf = new Uint8Array(Math.ceil(outW * outH * frameCount * 1.5) + 65536);
            const gw = new GifWriter(buf, outW, outH,
              Object.assign({ palette }, loopChk.box.checked ? { loop: 0 } : {}));
            const delay = Math.max(2, Math.round(100 / fps));
            for (let f = 0; f < frameCount; f++) {
              const t = start + (end - start) * f / frameCount;
              await seekTo(video, t);
              ctx.drawImage(video, 0, 0, outW, outH);
              const d = ctx.getImageData(0, 0, outW, outH).data;
              const indexed = new Uint8Array(outW * outH);
              for (let i = 0, j = 0; i < d.length; i += 4, j++)
                indexed[j] = nearest(d[i], d[i + 1], d[i + 2]);
              gw.addFrame(0, 0, outW, outH, indexed, { delay });
              prog.set((f + 1) / frameCount * 100);
            }
            const len = gw.end();
            const blob = new Blob([buf.slice(0, len)], { type: 'image/gif' });
            const url = URL.createObjectURL(blob);
            const img = T.h('img', { src: url, alt: '生成的 GIF' });
            img.style.cssText = 'max-width:100%;border-radius:12px;border:1px solid var(--line)';
            result.appendChild(img);
            result.appendChild(T.h('div', { class: 'row wrap' }, [
              T.h('span', { class: 'chip', text: outW + '×' + outH + ' · ' + frameCount + ' 帧 · ' + T.fmtBytes(blob.size) }),
              T.btn('下载 GIF', 'btn-primary btn-sm', () => T.download(baseName(fileName) + '.gif', blob)),
            ]));
            T.toast('GIF 生成完成');
          } catch (e) {
            err.show('生成失败：' + (e.message || e));
          } finally {
            busy = false; makeBtn.disabled = false; prog.hide();
          }
        });
        stage.appendChild(T.kvTable([
          ['文件', file.name], ['时长', fmtDur(dur)],
          ['分辨率', video.videoWidth + ' × ' + video.videoHeight],
        ]));
        stage.appendChild(video);
        stage.appendChild(T.h('div', { class: 'tool-grid' }, [
          T.field('开始（秒）', startIn), T.field('结束（秒，最多截 10 秒）', endIn),
          T.field('帧率', fpsSel), T.field('宽度', widthSel),
        ]));
        stage.appendChild(T.h('div', { class: 'row wrap' }, [loopChk, makeBtn]));
      } catch (e) { err.show(e.message || String(e)); }
    }

    root.appendChild(T.h('div', { class: 'stack' }, [
      T.fileDrop('video/*', false, (files) => handle(files[0]), '点击选择视频，或拖到这里转 GIF'),
      err.el, stage, prog.el, result,
      T.h('p', { class: 'hint', text: '逐帧在本地取像素并量化到 256 色编码，片段越长、宽度越大生成越慢。' }),
    ]));
  };

  /* ---------------- audioedit ---------------- */
  window.BOX_TOOLS.audioedit = function (root, T) {
    const err = T.errorBox();
    const listEl = T.h('div', { class: 'stack' });
    const result = T.h('div', { class: 'stack' });
    let clips = []; // {name, buffer, startIn, endIn, volIn}

    function renderList() {
      listEl.innerHTML = '';
      if (!clips.length) {
        listEl.appendChild(T.h('p', { class: 'hint', text: '还没有音频，可一次选多个文件，按列表顺序拼接。' }));
        return;
      }
      clips.forEach((clip, i) => {
        const row = T.h('div', { class: 'panel', style: 'padding:16px' }, [
          T.h('div', { class: 'row wrap', style: 'justify-content:space-between' }, [
            T.h('b', { text: (i + 1) + '. ' + clip.name }),
            T.h('span', { class: 'hint', text: '时长 ' + fmtDur(clip.buffer.duration) + ' · ' + clip.buffer.sampleRate + ' Hz · ' + clip.buffer.numberOfChannels + ' 声道' }),
          ]),
          T.h('div', { class: 'tool-grid', style: 'margin-top:10px' }, [
            T.field('裁剪开始（秒）', clip.startIn),
            T.field('裁剪结束（秒，留空到结尾）', clip.endIn),
          ]),
          T.h('div', { class: 'row wrap', style: 'margin-top:10px' }, [
            T.h('span', { class: 'hint', text: '音量 %' }), clip.volIn,
            T.btn('上移', 'btn-ghost btn-sm', () => { if (i > 0) { [clips[i - 1], clips[i]] = [clips[i], clips[i - 1]]; renderList(); } }),
            T.btn('下移', 'btn-ghost btn-sm', () => { if (i < clips.length - 1) { [clips[i + 1], clips[i]] = [clips[i], clips[i + 1]]; renderList(); } }),
            T.btn('试听片段', 'btn-ghost btn-sm', () => previewClip(clip)),
            T.btn('删除', 'btn-ghost btn-sm', () => { clips.splice(i, 1); renderList(); }),
          ]),
        ]);
        listEl.appendChild(row);
      });
    }
    function clipRange(clip) {
      const dur = clip.buffer.duration;
      const start = clamp(parseFloat(clip.startIn.value) || 0, 0, dur);
      let end = parseFloat(clip.endIn.value);
      if (!isFinite(end) || end <= 0) end = dur;
      end = clamp(end, 0, dur);
      if (end <= start) throw new Error('「' + clip.name + '」的裁剪结束必须大于开始。');
      return { start, end };
    }
    function previewClip(clip) {
      try {
        const { start, end } = clipRange(clip);
        const ctx = audioCtx();
        const src = ctx.createBufferSource();
        src.buffer = clip.buffer;
        const gain = ctx.createGain();
        gain.gain.value = clamp(parseFloat(clip.volIn.value) || 100, 0, 200) / 100;
        src.connect(gain); gain.connect(ctx.destination);
        src.start(0, start, end - start);
        T.toast('试听 ' + fmtTime(start, true) + ' – ' + fmtTime(end, true));
      } catch (e) { err.show(e.message); }
    }

    const fadeInIn = T.input('number', '秒', '0');
    const fadeOutIn = T.input('number', '秒', '0');
    [fadeInIn, fadeOutIn].forEach((el) => { el.step = '0.1'; el.min = '0'; el.style.maxWidth = '130px'; });
    const fmtSeg = T.seg([['wav', 'WAV'], ['mp3', 'MP3']], 'wav');
    const kbpsSel = T.select([[128, '128 kbps'], [192, '192 kbps'], [256, '256 kbps'], [320, '320 kbps']], 192);

    async function merge() {
      err.clear(); result.innerHTML = '';
      if (!clips.length) { err.show('请先添加音频文件。'); return; }
      try {
        const rate = 44100;
        const parts = [];
        let totalLen = 0, stereo = false;
        for (const clip of clips) {
          const { start, end } = clipRange(clip);
          const rendered = await renderBuffer(clip.buffer, rate, false);
          const s0 = Math.floor(start * rate), s1 = Math.floor(end * rate);
          const vol = clamp(parseFloat(clip.volIn.value) || 100, 0, 200) / 100;
          const chans = rendered.channels.map((ch) => {
            const seg = ch.slice(s0, s1);
            if (vol !== 1) for (let i = 0; i < seg.length; i++) seg[i] *= vol;
            return seg;
          });
          if (chans.length > 1) stereo = true;
          parts.push(chans);
          totalLen += chans[0].length;
        }
        const nCh = stereo ? 2 : 1;
        const merged = Array.from({ length: nCh }, () => new Float32Array(totalLen));
        let off = 0;
        for (const chans of parts) {
          for (let c = 0; c < nCh; c++) {
            const src = chans[Math.min(c, chans.length - 1)];
            merged[c].set(src, off);
          }
          off += chans[0].length;
        }
        const fadeIn = Math.floor(clamp(parseFloat(fadeInIn.value) || 0, 0, totalLen / rate) * rate);
        const fadeOut = Math.floor(clamp(parseFloat(fadeOutIn.value) || 0, 0, totalLen / rate) * rate);
        for (let c = 0; c < nCh; c++) {
          for (let i = 0; i < fadeIn; i++) merged[c][i] *= i / fadeIn;
          for (let i = 0; i < fadeOut; i++) merged[c][totalLen - 1 - i] *= i / fadeOut;
        }
        const fmt = fmtSeg.get();
        const blob = fmt === 'mp3'
          ? encodeMP3(rate, merged, parseInt(kbpsSel.value, 10))
          : encodeWAV(rate, merged);
        const url = URL.createObjectURL(blob);
        const audio = T.h('audio', { controls: true, src: url });
        audio.style.width = '100%';
        result.appendChild(T.kvTable([
          ['合并结果', clips.length + ' 段 · ' + fmtDur(totalLen / rate) + ' · ' + nCh + ' 声道 · ' + T.fmtBytes(blob.size)],
        ]));
        result.appendChild(audio);
        result.appendChild(T.btn('下载 ' + fmt.toUpperCase(), 'btn-primary btn-sm',
          () => T.download('merged-audio.' + fmt, blob)));
        T.toast('合并完成');
      } catch (e) { err.show(e.message || String(e)); }
    }

    root.appendChild(T.h('div', { class: 'stack' }, [
      T.fileDrop('audio/*', true, async (files) => {
        err.clear();
        for (const file of files) {
          try {
            const buffer = await decodeAudio(file);
            const startIn = T.input('number', '0', '0');
            const endIn = T.input('number', buffer.duration.toFixed(2), '');
            const volIn = T.input('number', '100', '100');
            [startIn, endIn].forEach((el) => { el.step = '0.1'; el.min = '0'; });
            volIn.step = '5'; volIn.min = '0'; volIn.max = '200'; volIn.style.maxWidth = '90px';
            clips.push({ name: file.name, buffer, startIn, endIn, volIn });
          } catch (e) { err.show(file.name + '：' + e.message); }
        }
        renderList();
      }, '点击选择音频（可多选），或拖到这里剪辑合并'),
      err.el, listEl,
      T.h('div', { class: 'tool-grid' }, [
        T.field('整体淡入（秒）', fadeInIn),
        T.field('整体淡出（秒）', fadeOutIn),
      ]),
      T.h('div', { class: 'row wrap' }, [
        fmtSeg, kbpsSel,
        T.btn('合并并导出', 'btn-primary', merge),
        T.h('span', { class: 'hint', text: '统一重采样到 44100 Hz 后拼接' }),
      ]),
      result,
    ]));
    renderList();
  };

  /* ---------------- audioconv ---------------- */
  window.BOX_TOOLS.audioconv = function (root, T) {
    const err = T.errorBox();
    const stage = T.h('div', { class: 'stack' });
    const result = T.h('div', { class: 'stack' });
    let buffer = null, fileName = 'audio';

    const fmtSeg = T.seg([['mp3', '转 MP3'], ['wav', '转 WAV']], 'mp3');
    const kbpsSel = T.select([[96, '96 kbps'], [128, '128 kbps'], [192, '192 kbps'], [256, '256 kbps'], [320, '320 kbps']], 192);
    const rateSel = T.select([[0, '原采样率'], [48000, '48000 Hz'], [44100, '44100 Hz'], [32000, '32000 Hz'], [22050, '22050 Hz'], [16000, '16000 Hz']], 0);
    const monoChk = T.checkbox('单声道', false);

    async function convert() {
      err.clear(); result.innerHTML = '';
      if (!buffer) { err.show('请先选择音频文件。'); return; }
      try {
        const fmt = fmtSeg.get();
        const targetRate = parseInt(rateSel.value, 10) || buffer.sampleRate;
        // MP3 encoder supports common rates; snap unusual ones to 44100
        const mp3Rates = [8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000];
        const rate = fmt === 'mp3' && !mp3Rates.includes(targetRate) ? 44100 : targetRate;
        const rendered = await renderBuffer(buffer, rate, monoChk.box.checked);
        const blob = fmt === 'mp3'
          ? encodeMP3(rate, rendered.channels, parseInt(kbpsSel.value, 10))
          : encodeWAV(rate, rendered.channels);
        const url = URL.createObjectURL(blob);
        const audio = T.h('audio', { controls: true, src: url });
        audio.style.width = '100%';
        result.appendChild(T.kvTable([
          ['转换结果', fmt.toUpperCase() + ' · ' + rate + ' Hz · ' + rendered.channels.length + ' 声道 · ' +
            fmtDur(rendered.duration) + ' · ' + T.fmtBytes(blob.size)],
        ]));
        result.appendChild(audio);
        result.appendChild(T.btn('下载 ' + fmt.toUpperCase(), 'btn-primary btn-sm',
          () => T.download(baseName(fileName) + '.' + fmt, blob)));
        T.toast('转换完成');
      } catch (e) { err.show('转换失败：' + (e.message || e)); }
    }

    root.appendChild(T.h('div', { class: 'stack' }, [
      T.fileDrop('audio/*', false, async (files) => {
        err.clear(); stage.innerHTML = ''; result.innerHTML = '';
        const file = files[0];
        fileName = file.name;
        try {
          buffer = await decodeAudio(file);
          stage.appendChild(T.kvTable([
            ['文件', file.name + '（' + T.fmtBytes(file.size) + '）'],
            ['解码信息', fmtDur(buffer.duration) + ' · ' + buffer.sampleRate + ' Hz · ' + buffer.numberOfChannels + ' 声道'],
          ]));
        } catch (e) { buffer = null; err.show(e.message); }
      }, '点击选择音频，或拖到这里转换格式'),
      err.el, stage,
      T.h('div', { class: 'tool-grid' }, [
        T.field('目标格式', fmtSeg),
        T.field('MP3 码率', kbpsSel),
        T.field('采样率', rateSel),
        T.field('声道', monoChk),
      ]),
      T.h('div', { class: 'row wrap' }, [
        T.btn('开始转换', 'btn-primary', convert),
        T.h('span', { class: 'hint', text: '浏览器本地解码后重新编码；OGG / AAC 编码浏览器不提供，故导出 WAV / MP3' }),
      ]),
      result,
    ]));
  };

  /* ---------------- subconv ---------------- */
  const SUB = (() => {
    const parseTime = (s) => {
      const m = String(s).trim().match(/(?:(\d+):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})/);
      if (!m) return null;
      return (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4].padEnd(3, '0')) / 1000;
    };
    const parseAssTime = (s) => {
      const m = String(s).trim().match(/(\d+):(\d{1,2}):(\d{1,2})[.,](\d{1,2})/);
      if (!m) return null;
      return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4].padEnd(2, '0')) / 100;
    };
    const fmtSrt = (t) => {
      const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = Math.floor(t % 60);
      const ms = Math.round((t % 1) * 1000);
      return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':') + ',' + String(ms).padStart(3, '0');
    };
    const fmtVtt = (t) => fmtSrt(t).replace(',', '.');
    const fmtAss = (t) => {
      const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = Math.floor(t % 60);
      const cs = Math.round((t % 1) * 100);
      return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
    };
    // cues: {start, end, text (plain, \n lines), style}
    function parseSrtVtt(text) {
      const cues = [];
      const blocks = text.replace(/\r\n?/g, '\n').split(/\n{2,}/);
      for (const block of blocks) {
        const lines = block.split('\n').filter((l) => l.trim() !== '');
        const ti = lines.findIndex((l) => l.includes('-->'));
        if (ti < 0) continue;
        const [a, b] = lines[ti].split('-->');
        const start = parseTime(a), end = parseTime((b || '').trim().split(/\s+/)[0]);
        if (start == null || end == null) continue;
        const body = lines.slice(ti + 1).join('\n')
          .replace(/<[^>]+>/g, '').replace(/\{[^}]*\}/g, '').trim();
        if (body) cues.push({ start, end, text: body, style: 'Default' });
      }
      return cues;
    }
    function parseAss(text) {
      const cues = [];
      let inEvents = false, fields = null;
      for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
        const line = raw.trim();
        if (/^\[events\]/i.test(line)) { inEvents = true; continue; }
        if (/^\[/.test(line)) { inEvents = false; continue; }
        if (!inEvents) continue;
        if (/^format:/i.test(line)) {
          fields = line.slice(7).split(',').map((s) => s.trim().toLowerCase());
          continue;
        }
        if (/^dialogue:/i.test(line)) {
          const rest = line.slice(9);
          const f = fields || ['layer', 'start', 'end', 'style', 'name', 'marginl', 'marginr', 'marginv', 'effect', 'text'];
          const parts = [];
          let cur = rest;
          for (let i = 0; i < f.length - 1; i++) {
            const idx = cur.indexOf(',');
            if (idx < 0) break;
            parts.push(cur.slice(0, idx)); cur = cur.slice(idx + 1);
          }
          parts.push(cur);
          const get = (name) => parts[f.indexOf(name)] || '';
          const start = parseAssTime(get('start')), end = parseAssTime(get('end'));
          if (start == null || end == null) continue;
          const body = get('text')
            .replace(/\{[^}]*\}/g, '')
            .replace(/\\N/gi, '\n').replace(/\\h/g, ' ')
            .trim();
          if (body) cues.push({ start, end, text: body, style: get('style') || 'Default' });
        }
      }
      return cues;
    }
    function detect(text) {
      if (/\[script info\]|\[events\]|^dialogue:/im.test(text)) return 'ass';
      if (/^\s*WEBVTT/.test(text)) return 'vtt';
      return 'srt';
    }
    function parse(text) {
      const fmt = detect(text);
      const cues = fmt === 'ass' ? parseAss(text) : parseSrtVtt(text);
      cues.sort((a, b) => a.start - b.start);
      return { fmt, cues };
    }
    function toSrt(cues) {
      return cues.map((c, i) =>
        (i + 1) + '\n' + fmtSrt(c.start) + ' --> ' + fmtSrt(c.end) + '\n' + c.text + '\n').join('\n');
    }
    function toVtt(cues) {
      return 'WEBVTT\n\n' + cues.map((c) =>
        fmtVtt(c.start) + ' --> ' + fmtVtt(c.end) + '\n' + c.text + '\n').join('\n');
    }
    function toAss(cues) {
      const head = [
        '[Script Info]', 'Title: Converted subtitles', 'ScriptType: v4.00+',
        'PlayResX: 1920', 'PlayResY: 1080', '',
        '[V4+ Styles]',
        'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
        'Style: Default,Arial,48,&H00FFFFFF,&H0000FFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,2,0,2,20,20,40,1',
        '', '[Events]',
        'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
      ].join('\n');
      const lines = cues.map((c) =>
        'Dialogue: 0,' + fmtAss(c.start) + ',' + fmtAss(c.end) + ',' + (c.style || 'Default') +
        ',,0,0,0,,' + c.text.replace(/\n/g, '\\N'));
      return head + '\n' + lines.join('\n') + '\n';
    }
    return { parse, toSrt, toVtt, toAss, fmtSrt };
  })();

  window.BOX_TOOLS.subconv = function (root, T) {
    const err = T.errorBox();
    const inp = T.textarea('把字幕内容粘贴到这里，或用上方按钮选择字幕文件…', 12);
    const out = T.textarea('转换结果…', 12);
    out.readOnly = true;
    const targetSeg = T.seg([['srt', 'SRT'], ['vtt', 'WebVTT'], ['ass', 'ASS']], 'vtt');
    const meta = T.h('span', { class: 'hint' });
    const preview = T.h('div', { class: 'stack' });
    let lastCues = [];

    function run() {
      err.clear(); preview.innerHTML = '';
      const text = inp.value.trim();
      if (!text) { out.value = ''; meta.textContent = ''; lastCues = []; return; }
      const { fmt, cues } = SUB.parse(text);
      lastCues = cues;
      if (!cues.length) {
        out.value = '';
        err.show('没有解析到字幕条目，请确认是 SRT / WebVTT / ASS / SSA 格式。');
        meta.textContent = '';
        return;
      }
      const target = targetSeg.get();
      out.value = target === 'srt' ? SUB.toSrt(cues) : target === 'ass' ? SUB.toAss(cues) : SUB.toVtt(cues);
      meta.textContent = '识别为 ' + fmt.toUpperCase() + ' · 共 ' + cues.length + ' 条 · ' +
        fmtTime(cues[0].start) + ' – ' + fmtTime(cues[cues.length - 1].end);
      const rows = cues.slice(0, 8).map((c) =>
        [SUB.fmtSrt(c.start) + ' → ' + SUB.fmtSrt(c.end), c.text.replace(/\n/g, ' / ')]);
      preview.appendChild(T.h('div', { class: 'pane-label', text: '预览（前 ' + rows.length + ' 条）' }));
      preview.appendChild(T.kvTable(rows));
    }
    T.onInput([inp], run);
    targetSeg.addEventListener('click', () => setTimeout(run, 0));

    const example = '1\n00:00:01,000 --> 00:00:03,500\n你好，欢迎使用字幕转换。\n\n2\n00:00:04,000 --> 00:00:06,200\n第二行字幕，\n可以有两行。\n';
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.fileDrop('.srt,.vtt,.ass,.ssa,text/plain', false, async (files) => {
        err.clear();
        try {
          inp.value = await files[0].text();
          run();
          T.toast('已载入 ' + files[0].name);
        } catch (e) { err.show('读取文件失败：' + e.message); }
      }, '点击选择字幕文件（SRT / VTT / ASS / SSA），或拖到这里'),
      err.el,
      T.h('div', { class: 'tool-toolbar' }, [
        T.h('div', { class: 'row wrap' }, [
          T.h('span', { class: 'hint', text: '转换为' }), targetSeg,
          T.copyBtn(() => out.value),
          T.btn('下载', 'btn-ghost btn-sm', () => {
            if (!out.value) { T.toast('没有可下载的内容'); return; }
            T.download('subtitles.' + targetSeg.get(), out.value);
          }),
          T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = example; run(); }),
          T.btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; run(); }),
        ]),
        meta,
      ]),
      T.h('div', { class: 'tool-grid' }, [
        T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '输入字幕' }), inp]),
        T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '转换结果' }), out]),
      ]),
      preview,
      T.h('p', { class: 'hint', text: '保留时间轴与文本；ASS 的复杂特效标签会被剥离，样式名会保留。' }),
    ]));
    inp.value = example;
    run();
  };

  /* ---------------- vidtransform ---------------- */
  window.BOX_TOOLS.vidtransform = function (root, T) {
    const err = T.errorBox();
    const stage = T.h('div', { class: 'stack' });
    const prog = progressBar(T);
    const result = T.h('div', { class: 'stack' });
    let file = null, busy = false;

    const muteChk = T.checkbox('静音（不保留声音）', true);
    const rotSeg = T.seg([['0', '0°'], ['90', '90°'], ['180', '180°'], ['270', '270°']], '0');
    const speedSeg = T.seg([['0.5', '0.5×'], ['1', '1×'], ['1.5', '1.5×'], ['2', '2×']], '1');

    async function transform() {
      err.clear(); result.innerHTML = '';
      if (!file) { err.show('请先选择视频文件。'); return; }
      if (busy) return;
      if (typeof MediaRecorder === 'undefined') {
        err.show('当前浏览器不支持 MediaRecorder，无法重录导出（建议用 Chrome / Edge / Firefox）。');
        return;
      }
      busy = true;
      let url = null;
      try {
        const loaded = await loadVideo(file);
        const video = loaded.video;
        url = loaded.url;
        const rot = parseInt(rotSeg.get(), 10);
        const speed = parseFloat(speedSeg.get());
        const swap = rot === 90 || rot === 270;
        const canvas = document.createElement('canvas');
        canvas.width = swap ? video.videoHeight : video.videoWidth;
        canvas.height = swap ? video.videoWidth : video.videoHeight;
        canvas.style.cssText = 'width:100%;border-radius:12px;background:#000';
        const ctx = canvas.getContext('2d');
        result.appendChild(T.h('div', { class: 'pane-label', text: '重录预览（实时播放中）' }));
        result.appendChild(canvas);

        const stream = canvas.captureStream(30);
        let audioCtxRef = null;
        if (!muteChk.box.checked) {
          try {
            audioCtxRef = audioCtx();
            const srcNode = audioCtxRef.createMediaElementSource(video);
            const dest = audioCtxRef.createMediaStreamDestination();
            const gain = audioCtxRef.createGain();
            gain.gain.value = 1;
            srcNode.connect(gain);
            gain.connect(dest);
            // also monitor quietly so user hears progress
            gain.connect(audioCtxRef.destination);
            dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
          } catch (e) {
            T.toast('音频轨道接入失败，将只导出画面');
          }
        }
        const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
          .find((m) => MediaRecorder.isTypeSupported(m)) || '';
        const recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 5_000_000 } : undefined);
        const chunks = [];
        recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
        const stopped = new Promise((res) => { recorder.onstop = res; });

        const draw = () => {
          ctx.save();
          ctx.translate(canvas.width / 2, canvas.height / 2);
          ctx.rotate(rot * Math.PI / 180);
          ctx.drawImage(video, -video.videoWidth / 2, -video.videoHeight / 2);
          ctx.restore();
        };
        let raf = 0;
        const loop = () => {
          draw();
          if (isFinite(video.duration) && video.duration > 0)
            prog.set(video.currentTime / video.duration * 100);
          if (!video.ended && !video.paused) raf = requestAnimationFrame(loop);
        };
        video.playbackRate = speed;
        video.muted = muteChk.box.checked;
        draw();
        recorder.start(250);
        await video.play();
        loop();
        await new Promise((res) => {
          video.onended = res;
          // safety: duration/speed + 5s
          setTimeout(res, (video.duration / speed + 5) * 1000);
        });
        cancelAnimationFrame(raf);
        draw();
        recorder.stop();
        await stopped;
        prog.hide();
        const blob = new Blob(chunks, { type: 'video/webm' });
        if (!blob.size) throw new Error('重录结果为空，可能是视频编码不受支持。');
        const outUrl = URL.createObjectURL(blob);
        const outVideo = T.h('video', { controls: true, src: outUrl });
        outVideo.style.cssText = 'width:100%;border-radius:12px;background:#000';
        result.appendChild(T.kvTable([
          ['导出结果', 'WebM · ' + canvas.width + ' × ' + canvas.height + ' · 旋转 ' + rot + '° · ' +
            speed + '× · ' + (muteChk.box.checked ? '静音' : '保留声音') + ' · ' + T.fmtBytes(blob.size)],
        ]));
        result.appendChild(outVideo);
        result.appendChild(T.btn('下载 WebM', 'btn-primary btn-sm',
          () => T.download(baseName(file.name) + '-transformed.webm', blob)));
        T.toast('处理完成');
      } catch (e) {
        err.show('处理失败：' + (e.message || e));
        prog.hide();
      } finally {
        busy = false;
        if (url) setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    }

    root.appendChild(T.h('div', { class: 'stack' }, [
      T.fileDrop('video/*', false, async (files) => {
        err.clear(); stage.innerHTML = ''; result.innerHTML = '';
        file = files[0];
        try {
          const { video } = await loadVideo(file);
          stage.appendChild(T.kvTable([
            ['文件', file.name + '（' + T.fmtBytes(file.size) + '）'],
            ['时长', fmtDur(video.duration)],
            ['分辨率', video.videoWidth + ' × ' + video.videoHeight],
          ]));
        } catch (e) { file = null; err.show(e.message); }
      }, '点击选择视频，或拖到这里静音 / 旋转 / 变速'),
      err.el, stage,
      T.h('div', { class: 'tool-grid' }, [
        T.field('旋转', rotSeg),
        T.field('倍速', speedSeg),
        T.field('声音', muteChk),
      ]),
      T.h('div', { class: 'row wrap' }, [
        T.btn('开始处理并导出 WebM', 'btn-primary', transform),
        T.h('span', { class: 'hint', text: '原理是实时重录：处理耗时约等于视频时长 ÷ 倍速，处理时请勿切走页面' }),
      ]),
      prog.el, result,
    ]));
  };
})();
