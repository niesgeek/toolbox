/* ==========================================================================
   cfi.ccwu.cc — Media Box v2.8 (video / audio, 100% local in browser)
   aud2wav · mediainfo · vidframe · vid2gif
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  function mErr(el, msg) { el.textContent = msg || ''; el.hidden = !msg; }
  function fmtTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    if (s < 60) return s.toFixed(2) + ' s';
    const m = Math.floor(s / 60);
    return m + ' 分 ' + (s - m * 60).toFixed(1) + ' 秒';
  }
  function bindDrop(zone, input, onFile) {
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
      if (files.length) onFile(files[0]);
    });
    input.addEventListener('change', () => {
      if (input.files && input.files[0]) onFile(input.files[0]);
    });
  }
  function waitMedia(el) {
    return new Promise((resolve, reject) => {
      if (el.readyState >= 2) { resolve(); return; }
      const ok = () => { cleanup(); resolve(); };
      const bad = () => { cleanup(); reject(new Error('浏览器无法加载这个媒体文件，可能格式不受支持。')); };
      const cleanup = () => { el.removeEventListener('loadeddata', ok); el.removeEventListener('canplay', ok); el.removeEventListener('error', bad); };
      el.addEventListener('loadeddata', ok, { once: true });
      el.addEventListener('canplay', ok, { once: true });
      el.addEventListener('error', bad, { once: true });
      window.setTimeout(() => { if (!el.error && el.readyState >= 2) ok(); }, 2500);
    });
  }
  function seekVideo(video, t) {
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        video.removeEventListener('seeked', finish);
        resolve();
      };
      video.addEventListener('seeked', finish);
      const target = Math.max(0, Math.min(t, Math.max(0, (video.duration || 0) - 0.001)));
      if (Math.abs(video.currentTime - target) < 0.0005 && video.readyState >= 2) {
        window.setTimeout(finish, 50);
      } else {
        try { video.currentTime = target; } catch (e) { finish(); }
      }
      window.setTimeout(finish, 2600);
    });
  }
  function nextFrame() {
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }
  /* MediaRecorder / 录屏生成的 WebM 常缺少时长元数据，Chrome 会把 duration 报成 Infinity。
     通过跳到极大时间点触发 durationchange，读取真实时长后回到开头。 */
  function resolveVideoDuration(video, fallbackWait) {
    return new Promise((resolve) => {
      if (isFinite(video.duration) && video.duration > 0) { resolve(video.duration); return; }
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        video.removeEventListener('durationchange', onChange);
        video.removeEventListener('seeked', finish);
        const d = isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
        try { video.currentTime = 0; } catch (_) {}
        resolve(d);
      };
      const onChange = () => { if (isFinite(video.duration) && video.duration > 0) finish(); };
      video.addEventListener('durationchange', onChange);
      video.addEventListener('seeked', finish);
      try { video.currentTime = 1e7; } catch (_) { finish(); }
      window.setTimeout(finish, fallbackWait || 1800);
    });
  }

  /* ---------- 音频转 WAV ---------- */
  BT.aud2wav = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="awZone" tabindex="0" role="button" aria-label="选择或拖入音频文件">
          <input type="file" id="awFile" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.opus" hidden>
          <div class="drop-icon" aria-hidden="true">♪</div>
          <strong>选择或拖入音频文件，在本地转成 WAV</strong>
          <span>支持 MP3 / WAV / M4A / OGG / FLAC 等浏览器可解码格式 · 可裁剪片段、改采样率与声道</span>
          <button class="btn btn-primary btn-sm" type="button" id="awPick">选择音频</button>
        </div>
        <div class="alert alert-error" id="awError" hidden></div>
        <div id="awWork" hidden class="v27-stack">
          <div class="v27-preview-stage"><canvas id="awWave" width="900" height="112" style="width:100%;max-height:none"></canvas></div>
          <div class="v27-row" id="awMeta"></div>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="awRate">输出采样率</label><select class="select select-sm" id="awRate"><option value="keep" selected>保持原始</option><option value="44100">44.1 kHz</option><option value="48000">48 kHz</option><option value="32000">32 kHz</option><option value="22050">22.05 kHz</option><option value="16000">16 kHz</option><option value="8000">8 kHz</option></select></div>
            <div class="field opt-field"><label class="field-label" for="awCh">输出声道</label><select class="select select-sm" id="awCh"><option value="keep" selected>保持原始</option><option value="mono">单声道（混合）</option></select></div>
            <div class="field opt-field"><label class="field-label" for="awStart">开始（秒）</label><input class="input input-sm input-num" id="awStart" type="number" min="0" step="0.01" value="0" style="width:96px"></div>
            <div class="field opt-field"><label class="field-label" for="awEnd">结束（秒）</label><input class="input input-sm input-num" id="awEnd" type="number" min="0" step="0.01" placeholder="到结尾" style="width:96px"></div>
          </div>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="awRun">转换为 WAV 并下载</button>
            <button class="btn btn-ghost btn-sm" type="button" id="awChange">更换文件</button>
            <span class="v27-note">输出 16-bit PCM WAV · 建议 30 MB 以内的音频</span>
          </div>
          <div class="progress" id="awProgWrap" hidden><i id="awProg"></i></div>
          <div class="result-box" id="awResult" hidden>
            <div class="result-head"><span class="result-title">WAV 已生成</span><span class="hint" id="awResultMeta"></span></div>
            <audio id="awAudio" controls style="width:100%;margin-bottom:10px"></audio>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="awAgain">再次下载 WAV</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#awError', root), work = $('#awWork', root), zone = $('#awZone', root), fileInput = $('#awFile', root);
    const wave = $('#awWave', root), metaEl = $('#awMeta', root), progWrap = $('#awProgWrap', root), prog = $('#awProg', root);
    let audioBuf = null, fileName = 'audio', busy = false, lastBlob = null, lastUrl = '', previewUrl = '';
    const pname = (f) => String(f.name || 'audio').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_') || 'audio';

    function drawWave(buf) {
      const w = wave.width, h = wave.height, g = wave.getContext('2d');
      g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#F4F5F3'; g.fillRect(0, h / 2 - 1, w, 2);
      const data = buf.getChannelData(0);
      const bars = Math.min(180, Math.max(60, Math.floor(w / 5)));
      const step = Math.max(1, Math.floor(data.length / bars));
      const bw = w / bars;
      g.fillStyle = '#111111';
      for (let i = 0; i < bars; i++) {
        let min = 1, max = -1;
        const s = i * step, e = Math.min(data.length, s + step);
        for (let j = s; j < e; j += Math.max(1, Math.floor(step / 80))) {
          const v = data[j];
          if (v < min) min = v;
          if (v > max) max = v;
        }
        if (max < min) { min = 0; max = 0; }
        const y1 = h / 2 - max * (h / 2 - 5), y2 = h / 2 - min * (h / 2 - 5);
        g.fillRect(Math.round(i * bw) + 1, y1, Math.max(1, Math.round(bw) - 2), Math.max(1.5, y2 - y1));
      }
      g.fillStyle = '#D4FF33'; g.fillRect(0, h - 4, w, 4);
    }
    function reset() {
      audioBuf = null; lastBlob = null; renderResult();
      if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = ''; }
      $('#awAudio', root).removeAttribute('src');
      work.hidden = true; progWrap.hidden = true; prog.style.width = '0%';
    }
    function renderResult() {
      const box = $('#awResult', root);
      box.hidden = !lastBlob;
      if (lastBlob) {
        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(lastBlob);
        $('#awAudio', root).src = lastUrl;
      }
    }
    async function loadFile(file) {
      mErr(err, '');
      if (!/^(audio|video)\//.test(file.type || '') && !/\.(mp3|wav|m4a|ogg|oga|flac|aac|opus)$/i.test(file.name || '')) {
        mErr(err, '请选择音频文件（MP3 / WAV / M4A / OGG / FLAC 等）。'); return;
      }
      try {
        const ab = await K.readAsArrayBuffer(file);
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) throw new Error('当前浏览器不支持 Web Audio，无法转换音频。');
        const ac = new AC();
        let decoded;
        try { decoded = await ac.decodeAudioData(ab); }
        catch (e) { try { await ac.close(); } catch (_) {} throw new Error('这个音频无法解码，请换成 MP3 / WAV / M4A / OGG 等常见格式。'); }
        try { await ac.close(); } catch (_) {}
        audioBuf = decoded; fileName = pname(file);
        drawWave(decoded);
        metaEl.innerHTML = `<span class="badge badge-acid">${esc(file.name)}</span><span class="v27-note">${fmtTime(decoded.duration)} · ${decoded.numberOfChannels} 声道 · ${(decoded.sampleRate / 1000).toFixed(1)} kHz · ${K.fmtBytes(file.size)}</span>`;
        $('#awStart', root).value = '0';
        $('#awEnd', root).value = Math.min(decoded.duration, 99999).toFixed(2);
        $('#awStart', root).max = decoded.duration.toFixed(2);
        $('#awEnd', root).max = decoded.duration.toFixed(2);
        work.hidden = false; $('#awResult', root).hidden = true; lastBlob = null;
      } catch (e) { reset(); mErr(err, e.message || '音频读取失败。'); }
    }
    function encodeWav(buf, mono) {
      const srcCh = buf.numberOfChannels;
      const ch = mono ? 1 : srcCh;
      const len = buf.length;
      const dataSize = len * ch * 2;
      const ab = new ArrayBuffer(44 + dataSize);
      const dv = new DataView(ab);
      const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)); };
      writeStr(0, 'RIFF'); dv.setUint32(4, 36 + dataSize, true); writeStr(8, 'WAVE');
      writeStr(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
      dv.setUint32(24, buf.sampleRate, true); dv.setUint32(28, buf.sampleRate * ch * 2, true);
      dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true);
      writeStr(36, 'data'); dv.setUint32(40, dataSize, true);
      const chans = []; for (let c = 0; c < srcCh; c++) chans.push(buf.getChannelData(c));
      let off = 44;
      for (let i = 0; i < len; i++) {
        let v;
        if (mono) {
          let sum = 0; for (let c = 0; c < srcCh; c++) sum += chans[c][i];
          v = sum / srcCh;
        } else v = chans[0][i];
        v = Math.max(-1, Math.min(1, v));
        dv.setInt16(off, v < 0 ? Math.round(v * 32768) : Math.round(v * 32767), true);
        off += 2;
        if (!mono && ch > 1) {
          for (let c = 1; c < ch; c++) {
            let x = Math.max(-1, Math.min(1, chans[c][i]));
            dv.setInt16(off, x < 0 ? Math.round(x * 32768) : Math.round(x * 32767), true);
            off += 2;
          }
        }
      }
      return ab;
    }
    bindDrop(zone, fileInput, (f) => loadFile(f));
    $('#awPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#awChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#awRun', root).addEventListener('click', async () => {
      if (!audioBuf || busy) return;
      mErr(err, '');
      const rateSel = $('#awRate', root).value;
      const rate = rateSel === 'keep' ? audioBuf.sampleRate : Number(rateSel);
      const start = Math.max(0, Number($('#awStart', root).value) || 0);
      const rawEnd = $('#awEnd', root).value.trim();
      const end = rawEnd === '' ? audioBuf.duration : Math.min(audioBuf.duration, Number(rawEnd));
      if (!(end > start)) { mErr(err, '结束时间必须大于开始时间，且不能超过音频总时长。'); return; }
      const dur = end - start;
      const btn = $('#awRun', root);
      busy = true; btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 转换中…'; progWrap.hidden = false; prog.style.width = '35%';
      try {
        let rendered = audioBuf;
        if (start > 0 || dur < audioBuf.duration - 0.001 || rate !== audioBuf.sampleRate) {
          const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
          if (!Off) throw new Error('当前浏览器不支持离线音频渲染，请升级浏览器后重试。');
          const offCtx = new Off(audioBuf.numberOfChannels, Math.max(1, Math.ceil(dur * rate)), rate);
          const src = offCtx.createBufferSource();
          src.buffer = audioBuf; src.connect(offCtx.destination); src.start(0, start, dur);
          rendered = await offCtx.startRendering();
        }
        prog.style.width = '75%';
        const wav = encodeWav(rendered, $('#awCh', root).value === 'mono');
        lastBlob = new Blob([wav], { type: 'audio/wav' });
        const outCh = $('#awCh', root).value === 'mono' ? 1 : audioBuf.numberOfChannels;
        const outName = fileName + '-' + Math.round(rendered.sampleRate / 1000) + 'k.wav';
        lastUrl = URL.createObjectURL(lastBlob);
        $('#awAudio', root).src = lastUrl;
        $('#awResultMeta', root).textContent = `${fmtTime(rendered.duration)} · ${rendered.sampleRate} Hz · ${outCh} 声道 · ${K.fmtBytes(lastBlob.size)}`;
        $('#awResult', root).hidden = false;
        $('#awAgain', root).dataset.name = outName;
        prog.style.width = '100%';
        ctx.download(outName, lastBlob);
        ctx.toast('WAV 已生成并开始下载');
      } catch (e) { mErr(err, e.message || '音频转换失败。'); }
      busy = false; btn.disabled = false; btn.textContent = '转换为 WAV 并下载';
      closeProg();
    });
    function closeProg() { window.setTimeout(() => { progWrap.hidden = true; prog.style.width = '0%'; }, 500); }
    $('#awAgain', root).addEventListener('click', () => {
      if (!lastBlob) return;
      ctx.download($('#awAgain', root).dataset.name || 'audio.wav', lastBlob);
    });
  };

  /* ---------- 音视频信息 ---------- */
  BT.mediainfo = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="miZone" tabindex="0" role="button" aria-label="选择或拖入音频或视频文件">
          <input type="file" id="miFile" accept="video/*,audio/*" hidden>
          <div class="drop-icon" aria-hidden="true">▶</div>
          <strong>选择或拖入音频 / 视频文件，查看媒体信息</strong>
          <span>时长、分辨率、宽高比、文件大小与估算码率 · 文件只在本机读取，不会上传</span>
          <button class="btn btn-primary btn-sm" type="button" id="miPick">选择媒体文件</button>
        </div>
        <div class="alert alert-error" id="miError" hidden></div>
        <div id="miWork" hidden class="v27-stack">
          <div class="v27-preview-stage" id="miPreview"></div>
          <div class="stat-tiles" id="miStats"></div>
          <div class="result-box" id="miWaveBox" hidden>
            <div class="result-head"><span class="result-title">音频波形</span><span class="hint" id="miWaveMeta"></span></div>
            <canvas class="mi-wave" id="miWave" width="960" height="160" aria-label="音频第一声道波形图"></canvas>
          </div>
          <div id="miTable"></div>
          <div class="v27-row">
            <button class="btn btn-primary btn-sm" type="button" id="miCopy">复制 JSON 信息</button>
            <button class="btn btn-ghost btn-sm" type="button" id="miDownload">下载 JSON</button>
            <button class="btn btn-ghost btn-sm" type="button" id="miChange">更换文件</button>
          </div>
        </div>
      </div>`;
    const err = $('#miError', root), work = $('#miWork', root), zone = $('#miZone', root), fileInput = $('#miFile', root);
    let info = null, objectUrl = '';
    function reset() {
      loadWaveform._token = (loadWaveform._token || 0) + 1;
      info = null; if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = ''; }
      $('#miPreview', root).innerHTML = ''; work.hidden = true;
      const wb = $('#miWaveBox', root); if (wb) wb.hidden = true;
      const wc = $('#miWave', root); if (wc) { const g = wc.getContext('2d'); g.clearRect(0, 0, wc.width, wc.height); }
    }
    function gcd(a, b) { a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b)); while (b) { const t = a % b; a = b; b = t; } return a || 1; }
    function render() {
      if (!info) return;
      const dur = info.duration;
      const tiles = [
        ['时长', isFinite(dur) ? (dur >= 3600 ? (dur / 3600).toFixed(2) + ' h' : (dur >= 60 ? Math.floor(dur / 60) + ' 分 ' + (dur % 60).toFixed(1) + ' 秒' : dur.toFixed(2) + ' 秒')) : '—', ''],
        ['文件大小', K.fmtBytes(info.size), ''],
        [info.videoWidth ? '分辨率' : '类型', info.videoWidth ? info.videoWidth + ' × ' + info.videoHeight : (info.kind === 'video' ? '视频' : '音频'), info.videoWidth ? info.aspect : info.mime],
        ['估算码率', isFinite(dur) && dur > 0 ? Math.round(info.size * 8 / dur / 1000) + ' kbps' : '—', ''],
      ];
      $('#miStats', root).innerHTML = K.statTiles(tiles, 0);
      const rows = [
        ['文件名', info.name], ['文件大小', info.size + ' 字节（' + K.fmtBytes(info.size) + '）'], ['MIME 类型', info.mime || '未知'],
        ['最后修改', info.lastModified ? new Date(info.lastModified).toLocaleString('zh-CN') : '未知'],
        ['媒体类型', info.kind === 'video' ? (info.videoWidth ? '视频（含画面）' : '视频 / 音频容器') : '音频'],
        ['时长', isFinite(dur) ? dur.toFixed(3) + ' 秒' : '未知'],
        ['分辨率', info.videoWidth ? info.videoWidth + ' × ' + info.videoHeight + ' px' : '无视频画面'],
        ['宽高比', info.videoWidth && info.videoHeight ? (() => { const g = gcd(info.videoWidth, info.videoHeight); return (info.videoWidth / g) + ':' + (info.videoHeight / g) + '（' + (info.videoWidth / info.videoHeight).toFixed(3) + '）'; })() : '—'],
        ['估算码率', isFinite(dur) && dur > 0 ? Math.round(info.size * 8 / dur / 1000) + ' kbps（按文件大小估算）' : '—'],
        ['浏览器解码', '可以播放 / 已读取元数据'],
      ];
      if (info.decodedSampleRate) {
        rows.push(['解码采样率', info.decodedSampleRate + ' Hz（浏览器解码值，可能与源文件不同）']);
        rows.push(['声道数', info.channels + ' 声道']);
      }
      $('#miTable', root).innerHTML = K.table(['项目', '值'], rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="mono">${esc(v)}</td></tr>`));
    }
    function drawWaveCanvas(audioBuf, canvas, metaEl) {
      const data = audioBuf.getChannelData(0);
      const W = 960, H = 160;
      canvas.width = W; canvas.height = H;
      const g = canvas.getContext('2d');
      g.fillStyle = '#F7F8F4'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#E2E4DC'; g.lineWidth = 1;
      [H * 0.25, H * 0.5, H * 0.75].forEach((y) => { g.beginPath(); g.moveTo(0, Math.round(y) + 0.5); g.lineTo(W, Math.round(y) + 0.5); g.stroke(); });
      [0.25, 0.5, 0.75].forEach((x) => { g.beginPath(); g.moveTo(Math.round(W * x) + 0.5, 0); g.lineTo(Math.round(W * x) + 0.5, H); g.stroke(); });
      const mid = H / 2, amp = H * 0.41;
      const block = Math.max(1, Math.floor(data.length / W));
      g.fillStyle = '#14170F';
      for (let x = 0; x < W; x++) {
        const start = x * block, end = Math.min(data.length, start + block);
        if (start >= data.length) break;
        let lo = 0, hi = 0;
        for (let i = start; i < end; i++) { const v = data[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
        const y1 = Math.round(mid - hi * amp), y2 = Math.round(mid - lo * amp);
        g.fillRect(x, y1, 1, Math.max(1, y2 - y1));
      }
      g.fillStyle = '#7A7F73'; g.font = '11px system-ui, sans-serif'; g.textBaseline = 'bottom';
      g.textAlign = 'left'; g.fillText('0:00', 6, H - 4);
      const dur = audioBuf.duration || 0;
      const label = dur >= 60 ? Math.floor(dur / 60) + ':' + String(Math.floor(dur % 60)).padStart(2, '0') : dur.toFixed(2) + ' s';
      g.textAlign = 'right'; g.fillText(label, W - 6, H - 4);
      metaEl.textContent = audioBuf.sampleRate + ' Hz · ' + audioBuf.numberOfChannels + ' 声道 · 第 1 声道波形 · ' + dur.toFixed(2) + ' 秒';
    }
    async function loadWaveform(file) {
      const isAudio = /^audio\//.test(file.type || '') || (!/^video\//.test(file.type || '') && /\.(mp3|wav|m4a|ogg|oga|flac|aac|opus)$/i.test(file.name || ''));
      if (!isAudio) return;
      const box = $('#miWaveBox', root), canvas = $('#miWave', root), metaEl = $('#miWaveMeta', root);
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { box.hidden = false; metaEl.textContent = '当前浏览器不支持 Web Audio，无法绘制波形。'; return; }
      box.hidden = false; metaEl.textContent = '正在解码音频并绘制波形…';
      let ac = null;
      const token = (loadWaveform._token = (loadWaveform._token || 0) + 1);
      try {
        ac = new AC();
        const arr = await file.arrayBuffer();
        const audioBuf = await new Promise((resolve, reject) => {
          let done = false;
          const ok = (buf) => { if (!done) { done = true; resolve(buf); } };
          const bad = (err) => { if (!done) { done = true; reject(err || new Error('音频解码失败')); } };
          try {
            const maybe = ac.decodeAudioData(arr.slice(0), ok, bad);
            if (maybe && typeof maybe.then === 'function') maybe.then(ok, bad);
          } catch (e) { bad(e); }
        });
        if (token !== loadWaveform._token || !info) return;
        info.decodedSampleRate = audioBuf.sampleRate;
        info.channels = audioBuf.numberOfChannels;
        drawWaveCanvas(audioBuf, canvas, metaEl);
        render();
      } catch (e) {
        if (token === loadWaveform._token) metaEl.textContent = '浏览器无法解码这段音频的波形（格式可能不受支持），上方播放器仍可尝试播放。';
      } finally {
        if (ac) { try { ac.close(); } catch (_) { /* noop */ } }
      }
    }
    async function loadFile(file) {
      mErr(err, '');
      reset();
      const kind = /^audio\//.test(file.type || '') || (!/^video\//.test(file.type || '') && /\.(mp3|wav|m4a|ogg|oga|flac|aac|opus)$/i.test(file.name || '')) ? 'audio' : 'video';
      objectUrl = URL.createObjectURL(file);
      const el = document.createElement(kind === 'audio' ? 'audio' : 'video');
      el.controls = true; el.preload = 'metadata'; el.playsInline = true; el.src = objectUrl;
      if (kind === 'video') el.style.width = '100%'; else el.style.width = '100%';
      const stage = $('#miPreview', root); stage.innerHTML = ''; stage.appendChild(el);
      try {
        await new Promise((resolve, reject) => {
          let done = false;
          const ok = () => { if (done) return; done = true; resolve(); };
          el.addEventListener('loadedmetadata', ok, { once: true });
          el.addEventListener('error', () => { if (done) return; done = true; reject(new Error('浏览器无法读取这个文件，可能不是有效的音频或视频。')); }, { once: true });
          window.setTimeout(() => { if (!done && (el.duration || el.videoWidth)) ok(); }, 3000);
        });
        const resolvedDur = await resolveVideoDuration(el, 1500);
        info = {
          name: file.name, size: file.size, mime: file.type || '未知', lastModified: file.lastModified,
          kind, duration: (isFinite(el.duration) && el.duration > 0) ? el.duration : resolvedDur,
          videoWidth: el.videoWidth || 0, videoHeight: el.videoHeight || 0,
          aspect: el.videoWidth && el.videoHeight ? (el.videoWidth / el.videoHeight).toFixed(3) : ''
        };
        work.hidden = false;
        render();
        loadWaveform(file);
      } catch (e) { reset(); mErr(err, e.message || '读取媒体信息失败。'); }
    }
    bindDrop(zone, fileInput, (f) => loadFile(f));
    $('#miPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#miChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#miCopy', root).addEventListener('click', () => { if (info) ctx.copy(JSON.stringify(info, null, 2), '媒体信息 JSON 已复制'); });
    $('#miDownload', root).addEventListener('click', () => {
      if (!info) return;
      ctx.download((info.name || 'media').replace(/\.[^.]+$/, '') + '-info.json', JSON.stringify(info, null, 2), 'application/json;charset=utf-8');
    });
  };

  /* ---------- 视频截帧 ---------- */
  BT.vidframe = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="vfZone" tabindex="0" role="button" aria-label="选择或拖入视频文件">
          <input type="file" id="vfFile" accept="video/*" hidden>
          <div class="drop-icon" aria-hidden="true">▣</div>
          <strong>选择或拖入视频，截取任意一帧做封面图</strong>
          <span>拖动时间轴选帧，导出 PNG / JPEG · 使用浏览器原生视频解码，本地完成</span>
          <button class="btn btn-primary btn-sm" type="button" id="vfPick">选择视频</button>
        </div>
        <div class="alert alert-error" id="vfError" hidden></div>
        <div id="vfWork" hidden class="v27-stack">
          <div class="v27-preview-stage"><video id="vfVideo" controls playsinline preload="metadata" style="width:100%;max-height:360px"></video></div>
          <div class="v27-row">
            <div class="field opt-field grow" style="min-width:220px"><label class="field-label" for="vfRange">时间轴 <span id="vfTimeLabel">0.00 s</span></label><input class="range" id="vfRange" type="range" min="0" max="1" step="0.01" value="0"></div>
            <div class="field opt-field"><label class="field-label" for="vfTime">精确时间（秒）</label><input class="input input-sm input-num" id="vfTime" type="number" min="0" step="0.01" value="0" style="width:104px"></div>
            <div class="field opt-field"><label class="field-label" for="vfMaxW">最大宽度</label><select class="select select-sm" id="vfMaxW"><option value="0" selected>原始尺寸</option><option value="1920">1920 px</option><option value="1280">1280 px</option><option value="800">800 px</option></select></div>
            <div class="field opt-field"><label class="field-label" for="vfFmt">图片格式</label><select class="select select-sm" id="vfFmt"><option value="image/png" selected>PNG</option><option value="image/jpeg">JPEG</option></select></div>
          </div>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="vfRun">截取当前帧</button>
            <button class="btn btn-ghost btn-sm" type="button" id="vfChange">更换视频</button>
            <span class="v27-note" id="vfMeta"></span>
          </div>
          <div class="result-box" id="vfResult" hidden>
            <div class="result-head"><span class="result-title">当前帧预览</span><span class="hint" id="vfResultMeta"></span></div>
            <div class="v27-preview-stage"><img id="vfOut" alt="截取的视频画面"></div>
            <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="vfDownload">下载图片</button><button class="btn btn-ghost btn-sm" type="button" id="vfDownloadPng">下载为 PNG</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#vfError', root), work = $('#vfWork', root), zone = $('#vfZone', root), fileInput = $('#vfFile', root);
    const video = $('#vfVideo', root), range = $('#vfRange', root), timeInput = $('#vfTime', root), label = $('#vfTimeLabel', root);
    let file = null, videoUrl = '', busy = false, lastBlob = null, lastJpeg = false, baseName = 'frame';
    function reset() {
      if (videoUrl) { URL.revokeObjectURL(videoUrl); videoUrl = ''; }
      lastBlob = null; work.hidden = true; $('#vfResult', root).hidden = true;
      video.removeAttribute('src'); try { video.load(); } catch (_) {}
    }
    function setTime(t) {
      const d = isFinite(video.duration) ? video.duration : 0;
      const v = Math.max(0, Math.min(d, Number(t) || 0));
      range.value = v.toFixed(2); timeInput.value = v.toFixed(2); label.textContent = v.toFixed(2) + ' s / ' + (d ? d.toFixed(2) + ' s' : '—');
    }
    async function capture(auto) {
      if (!video.videoWidth || busy) { if (!auto) mErr(err, '视频尚未加载完成，请稍等片刻再试。'); return; }
      mErr(err, '');
      busy = true;
      try {
        await seekVideo(video, Number(range.value) || 0);
        await nextFrame();
        const maxW = Number($('#vfMaxW', root).value) || 0;
        const scale = maxW && video.videoWidth > maxW ? maxW / video.videoWidth : 1;
        const w = Math.max(1, Math.round(video.videoWidth * scale)), h = Math.max(1, Math.round(video.videoHeight * scale));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'); g.drawImage(video, 0, 0, w, h);
        const fmt = $('#vfFmt', root).value;
        const blob = await K.canvasToBlob(c, fmt, fmt === 'image/jpeg' ? 0.92 : undefined);
        lastBlob = blob; lastJpeg = fmt === 'image/jpeg';
        const out = $('#vfOut', root);
        if (out.src) URL.revokeObjectURL(out.src);
        out.src = URL.createObjectURL(blob);
        $('#vfResult', root).hidden = false;
        $('#vfResultMeta', root).textContent = `${w} × ${h} px · ${fmt === 'image/png' ? 'PNG' : 'JPEG'} · ${K.fmtBytes(blob.size)}`;
        $('#vfMeta', root).textContent = `视频：${video.videoWidth} × ${video.videoHeight} · ${isFinite(video.duration) ? video.duration.toFixed(2) + ' s' : ''}`;
        if (!auto) ctx.toast('已截取当前帧');
      } catch (e) { mErr(err, e.message || '截帧失败。'); }
      busy = false;
    }
    bindDrop(zone, fileInput, async (f) => {
      mErr(err, '');
      if (!/^video\//.test(f.type || '') && !/\.(mp4|webm|mov|m4v|ogv|mkv)$/i.test(f.name || '')) { mErr(err, '请选择视频文件（MP4 / WebM / MOV 等）。'); return; }
      reset();
      file = f; baseName = (f.name || 'video').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_') || 'video';
      videoUrl = URL.createObjectURL(f);
      video.src = videoUrl;
      try {
        await new Promise((resolve, reject) => {
          let done = false;
          const ok = () => { if (done) return; done = true; resolve(); };
          video.addEventListener('loadeddata', ok, { once: true });
          video.addEventListener('error', () => { if (done) return; done = true; reject(new Error('浏览器无法解码这个视频，请换成 MP4 (H.264) 或 WebM。')); }, { once: true });
          window.setTimeout(() => { if (!done && video.readyState >= 2) ok(); }, 3500);
        });
        const resolvedDur = await resolveVideoDuration(video, 1500);
        work.hidden = false;
        range.max = (resolvedDur || 0).toFixed(2);
        setTime(0);
        $('#vfMeta', root).textContent = `视频：${video.videoWidth} × ${video.videoHeight} · ${resolvedDur ? resolvedDur.toFixed(2) + ' s' : ''}`;
        await capture(true);
      } catch (e) { reset(); mErr(err, e.message || '视频加载失败。'); }
    });
    $('#vfPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#vfChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    range.addEventListener('input', () => setTime(range.value));
    timeInput.addEventListener('change', () => setTime(timeInput.value));
    $('#vfRun', root).addEventListener('click', () => capture(false));
    $('#vfDownload', root).addEventListener('click', () => {
      if (!lastBlob) return;
      ctx.download(baseName + '-frame.' + (lastJpeg ? 'jpg' : 'png'), lastBlob);
    });
    $('#vfDownloadPng', root).addEventListener('click', async () => {
      if (!video.videoWidth || busy) return;
      busy = true;
      try {
        await seekVideo(video, Number(range.value) || 0); await nextFrame();
        const maxW = Number($('#vfMaxW', root).value) || 0;
        const scale = maxW && video.videoWidth > maxW ? maxW / video.videoWidth : 1;
        const w = Math.round(video.videoWidth * scale), h = Math.round(video.videoHeight * scale);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(video, 0, 0, w, h);
        const b = await K.canvasToBlob(c, 'image/png');
        ctx.download(baseName + '-frame.png', b);
      } catch (e) { mErr(err, e.message || '导出失败。'); }
      busy = false;
    });
  };

  /* ---------- 视频转 GIF ---------- */
  BT.vid2gif = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="vgZone" tabindex="0" role="button" aria-label="选择或拖入视频文件">
          <input type="file" id="vgFile" accept="video/*" hidden>
          <div class="drop-icon" aria-hidden="true">◉</div>
          <strong>选择或拖入视频，截一段做成 GIF 动图</strong>
          <span>支持 MP4 / WebM / MOV 等浏览器可播放视频 · 建议选取 10 秒以内片段，本地逐帧编码</span>
          <button class="btn btn-primary btn-sm" type="button" id="vgPick">选择视频</button>
        </div>
        <div class="alert alert-error" id="vgError" hidden></div>
        <div id="vgWork" hidden class="v27-stack">
          <div class="v27-preview-stage"><video id="vgVideo" controls playsinline preload="metadata" muted style="width:100%;max-height:340px"></video></div>
          <div class="v27-row" id="vgMetaRow"></div>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="vgStart">开始（秒）</label><input class="input input-sm input-num" id="vgStart" type="number" min="0" step="0.1" value="0" style="width:92px"></div>
            <div class="field opt-field"><label class="field-label" for="vgEnd">结束（秒）</label><input class="input input-sm input-num" id="vgEnd" type="number" min="0.1" step="0.1" value="3" style="width:92px"></div>
            <div class="field opt-field"><label class="field-label" for="vgWidth">输出宽度</label><select class="select select-sm" id="vgWidth"><option value="160">160 px（小）</option><option value="240" selected>240 px</option><option value="320">320 px</option><option value="480">480 px（大）</option></select></div>
            <div class="field opt-field"><label class="field-label" for="vgFps">帧率</label><select class="select select-sm" id="vgFps"><option value="5">5 fps</option><option value="8" selected>8 fps</option><option value="10">10 fps</option><option value="12">12 fps</option><option value="15">15 fps</option></select></div>
            <div class="field opt-field"><label class="field-label" for="vgLoop">播放方式</label><select class="select select-sm" id="vgLoop"><option value="0" selected>无限循环</option><option value="1">播放一次</option></select></div>
          </div>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="vgRun">生成 GIF 并下载</button>
            <button class="btn btn-ghost btn-sm" type="button" id="vgChange">更换视频</button>
            <span class="v27-note">单次最多 10 秒 / 150 帧；GIF 由本机逐帧编码，大视频会慢一些</span>
          </div>
          <div class="progress" id="vgProgWrap" hidden><i id="vgProg"></i></div>
          <div class="v27-note" id="vgProgress" hidden></div>
          <div class="result-box" id="vgResult" hidden>
            <div class="result-head"><span class="result-title">GIF 已生成</span><span class="hint" id="vgResultMeta"></span></div>
            <div class="v27-preview-stage"><img id="vgPreview" alt="GIF 预览"></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="vgAgain">再次下载 GIF</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#vgError', root), work = $('#vgWork', root), zone = $('#vgZone', root), fileInput = $('#vgFile', root);
    const video = $('#vgVideo', root), progWrap = $('#vgProgWrap', root), prog = $('#vgProg', root), progText = $('#vgProgress', root);
    let videoUrl = '', baseName = 'video', busy = false, lastBlob = null, previewUrl = '', gifPalette = null;
    function makePalette() {
      if (gifPalette) return gifPalette;
      const p = [];
      for (let r = 0; r < 8; r++) for (let g = 0; g < 8; g++) for (let b = 0; b < 4; b++) {
        p.push((255 << 24) | (Math.round(r * 255 / 7) << 16) | (Math.round(g * 255 / 7) << 8) | Math.round(b * 255 / 3));
      }
      gifPalette = p; return p;
    }
    function reset() {
      if (videoUrl) { URL.revokeObjectURL(videoUrl); videoUrl = ''; }
      lastBlob = null; work.hidden = true; $('#vgResult', root).hidden = true; progWrap.hidden = true; progText.hidden = true;
      video.removeAttribute('src'); try { video.load(); } catch (_) {}
    }
    function setProgress(pct, text) {
      progWrap.hidden = false; progText.hidden = false;
      prog.style.width = Math.max(0, Math.min(100, pct)) + '%';
      progText.textContent = text || '';
    }
    function encodeFrames(frames, w, h, delayCs, loop) {
      if (typeof window.GifWriter !== 'function') throw new Error('GIF 组件尚未加载，请刷新页面重试。');
      const factors = [0.8, 1.2, 2, 3.5, 6];
      let lastErr = null;
      for (const factor of factors) {
        try {
          const buf = new Uint8Array(Math.ceil(4096 + frames.length * w * h * factor));
          const writer = new window.GifWriter(buf, w, h, { loop: loop, palette: makePalette() });
          for (const indexed of frames) writer.addFrame(0, 0, w, h, indexed, { delay: delayCs });
          const end = writer.end();
          return buf.slice(0, end);
        } catch (e) { lastErr = e; }
      }
      throw new Error('GIF 编码失败：' + (lastErr && lastErr.message ? lastErr.message : '内存不足'));
    }
    bindDrop(zone, fileInput, async (f) => {
      mErr(err, '');
      if (!/^video\//.test(f.type || '') && !/\.(mp4|webm|mov|m4v|ogv|mkv)$/i.test(f.name || '')) { mErr(err, '请选择视频文件（MP4 / WebM / MOV 等）。'); return; }
      reset();
      baseName = (f.name || 'video').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_') || 'video';
      videoUrl = URL.createObjectURL(f);
      video.src = videoUrl;
      try {
        await new Promise((resolve, reject) => {
          let done = false;
          const ok = () => { if (done) return; done = true; resolve(); };
          video.addEventListener('loadedmetadata', ok, { once: true });
          video.addEventListener('error', () => { if (done) return; done = true; reject(new Error('浏览器无法解码这个视频，请换成 MP4 (H.264) 或 WebM。')); }, { once: true });
          window.setTimeout(() => { if (!done && video.readyState >= 1) ok(); }, 3000);
        });
        if (!video.videoWidth || !video.videoHeight) throw new Error('没有读取到视频画面，可能这个文件只有音频。');
        const dur = await resolveVideoDuration(video, 1800);
        work.hidden = false;
        $('#vgStart', root).value = '0';
        $('#vgStart', root).max = dur.toFixed(2);
        $('#vgEnd', root).value = Math.min(dur || 3, 3).toFixed(1);
        $('#vgEnd', root).max = dur.toFixed(2);
        $('#vgMetaRow', root).innerHTML = `<span class="badge badge-acid">${esc(f.name)}</span><span class="v27-note">${video.videoWidth} × ${video.videoHeight} px · ${dur.toFixed(2)} s · ${K.fmtBytes(f.size)}</span>`;
      } catch (e) { reset(); mErr(err, e.message || '视频加载失败。'); }
    });
    $('#vgPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#vgChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#vgRun', root).addEventListener('click', async () => {
      if (busy || !video.videoWidth) return;
      mErr(err, '');
      const dur = isFinite(video.duration) && video.duration > 0 ? video.duration : (Number($('#vgEnd', root).max) || 0);
      const start = Math.max(0, Number($('#vgStart', root).value) || 0);
      const end = Math.min(dur || 0, Number($('#vgEnd', root).value) || 0);
      if (end <= start) { mErr(err, '结束时间必须大于开始时间。'); return; }
      const span = end - start;
      if (span > 10) { mErr(err, '为保证浏览器性能，单次最多转换 10 秒，请把时间范围缩小到 10 秒以内。'); return; }
      const fps = Number($('#vgFps', root).value) || 8;
      const frameCount = Math.max(1, Math.min(150, Math.floor(span * fps)));
      if (span * fps > 150) { mErr(err, '帧数过多（最多 150 帧），请降低帧率或缩短片段。'); return; }
      const targetW = Number($('#vgWidth', root).value) || 240;
      const scale = Math.min(targetW / video.videoWidth, 960 / video.videoHeight, 1);
      const w = Math.max(2, Math.round(video.videoWidth * scale / 2) * 2);
      const h = Math.max(2, Math.round(video.videoHeight * scale / 2) * 2);
      const delayCs = Math.max(2, Math.round(100 / fps));
      const loop = Number($('#vgLoop', root).value) || 0;
      const btn = $('#vgRun', root);
      busy = true; btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 逐帧处理中…';
      setProgress(2, '准备解码视频…');
      try {
        await waitMedia(video);
        const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
        const g = canvas.getContext('2d', { willReadFrequently: true });
        const frames = [];
        for (let i = 0; i < frameCount; i++) {
          const t = Math.min(end, start + (i / fps));
          await seekVideo(video, t);
          await nextFrame();
          g.drawImage(video, 0, 0, w, h);
          const d = g.getImageData(0, 0, w, h).data;
          const indexed = new Uint8Array(w * h);
          for (let p = 0, k = 0; p < w * h; p++, k += 4) {
            const ri = Math.min(7, d[k] >> 5), gi = Math.min(7, d[k + 1] >> 5), bi = Math.min(3, d[k + 2] >> 6);
            indexed[p] = ri * 32 + gi * 4 + bi;
          }
          frames.push(indexed);
          setProgress(5 + Math.round((i + 1) / frameCount * 65), `截取帧 ${i + 1} / ${frameCount} · ${t.toFixed(2)} s`);
          if (i % 2 === 0) await new Promise((r) => setTimeout(r, 0));
        }
        setProgress(74, '正在编码 GIF…');
        await new Promise((r) => setTimeout(r, 20));
        const bytes = encodeFrames(frames, w, h, delayCs, loop);
        lastBlob = new Blob([bytes], { type: 'image/gif' });
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = URL.createObjectURL(lastBlob);
        $('#vgPreview', root).src = previewUrl;
        $('#vgResultMeta', root).textContent = `${w} × ${h} px · ${frames.length} 帧 · ${fps} fps · ${K.fmtBytes(lastBlob.size)}`;
        $('#vgResult', root).hidden = false;
        setProgress(100, '完成');
        ctx.download(baseName + '.gif', lastBlob);
        ctx.toast('GIF 已生成并开始下载');
      } catch (e) { mErr(err, e.message || '视频转 GIF 失败，请换一个较短的视频片段重试。'); }
      busy = false; btn.disabled = false; btn.textContent = '生成 GIF 并下载';
      window.setTimeout(() => { progWrap.hidden = true; progText.hidden = true; }, 700);
    });
    $('#vgAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download(baseName + '.gif', lastBlob); });
  };
})();