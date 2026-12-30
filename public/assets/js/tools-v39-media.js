/* cfi.ccwu.cc — v3.9.0 Media Box expansion
   audioedit  : multi-track trim / merge / gain studio with WAV & MP3 export
   audioconv  : local audio format converter (WAV / MP3 / AAC / OGG Opus)
   subconv    : subtitle converter (SRT / WebVTT / ASS)
   vidtransform: rotate / mute / change-speed video locally via Canvas + MediaRecorder */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  const V39_Media = (window.BoxV39Media = window.BoxV39Media || {});

  /* ---------- shared audio helpers ---------- */
  function clampSample(v) {
    v = Number(v) || 0;
    return v > 1 ? 1 : (v < -1 ? -1 : v);
  }

  function encodeWavFromChannels(channels, sampleRate) {
    const numCh = channels.length;
    const len = channels[0] ? channels[0].length : 0;
    const dataBytes = len * numCh * 2;
    const buf = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buf);
    const wr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
    wr(0, 'RIFF'); view.setUint32(4, 36 + dataBytes, true); wr(8, 'WAVE');
    wr(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, numCh, true);
    view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * numCh * 2, true);
    view.setUint16(32, numCh * 2, true); view.setUint16(34, 16, true);
    wr(36, 'data'); view.setUint32(40, dataBytes, true);
    let off = 44;
    for (let i = 0; i < len; i++) {
      for (let c = 0; c < numCh; c++) {
        const s = clampSample(channels[c][i]);
        view.setInt16(off, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7FFF), true);
        off += 2;
      }
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  function floatToInt16(ch) {
    const out = new Int16Array(ch.length);
    for (let i = 0; i < ch.length; i++) {
      const s = clampSample(ch[i]);
      out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7FFF);
    }
    return out;
  }

  function encodeMp3FromChannels(channels, sampleRate, kbps) {
    if (typeof window.lamejs !== 'function') throw new Error('MP3 编码库未加载，请刷新页面或改用 WAV 导出。');
    const numCh = Math.min(2, channels.length);
    const left = floatToInt16(channels[0]);
    const right = numCh > 1 ? floatToInt16(channels[1]) : null;
    const enc = new window.lamejs.Mp3Encoder(numCh, sampleRate, kbps || 192);
    const parts = [];
    const block = 1152;
    for (let i = 0; i < left.length; i += block) {
      const l = left.subarray(i, i + block);
      const r = right ? right.subarray(i, i + block) : null;
      const out = numCh > 1 ? enc.encodeBuffer(l, r) : enc.encodeBuffer(l);
      if (out.length) parts.push(new Uint8Array(out));
    }
    const tail = enc.flush();
    if (tail.length) parts.push(new Uint8Array(tail));
    const total = parts.reduce((n, p) => n + p.length, 0);
    const merged = new Uint8Array(total);
    let pos = 0;
    parts.forEach((p) => { merged.set(p, pos); pos += p.length; });
    return new Blob([merged], { type: 'audio/mpeg' });
  }

  async function decodeAudioFile(file) {
    const arr = await K.readAsArrayBuffer(file);
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) throw new Error('当前浏览器不支持 Web Audio API。');
    const ac = new Ctx();
    try {
      const buf = await ac.decodeAudioData(arr.slice(0));
      return buf;
    } finally {
      try { ac.close(); } catch (e) { /* ignore */ }
    }
  }

  async function renderPlan(plan, opts) {
    // plan: [{ buffer, start, end, gain }], opts: { sampleRate, channels, volume }
    const eff = plan.map((it) => {
      const dur = it.buffer.duration;
      const start = Math.max(0, Math.min(dur, Number(it.start) || 0));
      const end = Math.max(start, Math.min(dur, Number(it.end) || dur));
      return { buffer: it.buffer, start: start, dur: Math.max(0, end - start), gain: Number(it.gain) || 1 };
    }).filter((it) => it.dur > 0);
    if (!eff.length) throw new Error('没有可处理的音频片段，请检查裁剪区间。');
    const totalDur = eff.reduce((n, it) => n + it.dur, 0);
    const inCh = Math.max.apply(null, eff.map((it) => it.buffer.numberOfChannels));
    const channels = Math.max(1, Math.min(2, opts.channels || inCh || 1));
    const sr = Math.max(8000, Math.round(opts.sampleRate || 44100));
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Off) throw new Error('当前浏览器不支持 OfflineAudioContext。');
    const off = new Off(channels, Math.max(1, Math.ceil(totalDur * sr)), sr);
    const master = off.createGain();
    master.gain.value = Math.max(0, Math.min(4, opts.volume == null ? 1 : Number(opts.volume)));
    master.connect(off.destination);
    let cursor = 0;
    for (const it of eff) {
      const src = off.createBufferSource();
      src.buffer = it.buffer;
      const g = off.createGain();
      g.gain.value = it.gain;
      src.connect(g); g.connect(master);
      src.start(cursor, it.start, it.dur);
      cursor += it.dur;
    }
    const rendered = await off.startRendering();
    const chans = [];
    for (let c = 0; c < rendered.numberOfChannels; c++) chans.push(rendered.getChannelData(c));
    return { channels: chans, sampleRate: rendered.sampleRate, duration: totalDur };
  }

  V39_Media.encodeWavFromChannels = encodeWavFromChannels;
  V39_Media.encodeMp3FromChannels = encodeMp3FromChannels;
  V39_Media.renderPlan = renderPlan;
  V39_Media.decodeAudioFile = decodeAudioFile;

  function fmtTime(sec) {
    sec = Math.max(0, Number(sec) || 0);
    const m = Math.floor(sec / 60), s = sec - m * 60;
    return m + ':' + s.toFixed(2).padStart(5, '0');
  }

  /* ======================================================================
     1. audioedit — 音频剪辑工作台
     ====================================================================== */
  BT.audioedit = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="v39-callout">
          <div><strong>音频剪辑工作台</strong><span>上传多段音频，按顺序裁剪、拼接、调整每段音量，最后在浏览器本地合成导出。</span></div>
          <label class="btn btn-primary btn-sm v39-filebtn" for="aeFiles">添加音频文件</label>
          <input id="aeFiles" type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.opus" multiple hidden>
        </div>
        <div class="v39-drop" id="aeDrop"><strong>把音频拖到这里</strong><span>支持 MP3 / WAV / M4A / OGG / FLAC / AAC，可一次添加多个文件；文件只在本地解码。</span></div>
        <div class="alert alert-error" id="aeError" hidden></div>
        <div id="aeTracks"></div>
        <div class="v39-grid-3">
          <div class="field"><label class="field-label" for="aeFormat">导出格式</label><select class="select" id="aeFormat"><option value="wav">WAV · 16-bit PCM（无损）</option><option value="mp3">MP3 · LAME 编码</option></select></div>
          <div class="field"><label class="field-label" for="aeRate">采样率</label><select class="select" id="aeRate"><option value="44100" selected>44,100 Hz</option><option value="48000">48,000 Hz</option><option value="22050">22,050 Hz</option></select></div>
          <div class="field"><label class="field-label" for="aeChannels">声道</label><select class="select" id="aeChannels"><option value="auto" selected>自动</option><option value="1">单声道</option><option value="2">双声道</option></select></div>
          <div class="field"><label class="field-label" for="aeKbps">MP3 码率</label><select class="select" id="aeKbps"><option value="128">128 kbps</option><option value="192" selected>192 kbps</option><option value="256">256 kbps</option></select></div>
          <div class="field"><label class="field-label" for="aeVolume">总音量 <span>100% = 原始</span></label><input class="input input-num" id="aeVolume" type="number" min="0" max="200" step="5" value="100"></div>
          <div class="field"><label class="field-label" for="aeFade">整体淡入淡出 <span>毫秒</span></label><input class="input input-num" id="aeFade" type="number" min="0" max="1000" step="10" value="0"></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="aeRun">合成并导出</button>
          <button class="btn btn-ghost btn-sm" type="button" id="aeClear">清空列表</button>
          <span class="hint" id="aeMeta">还没有添加音频</span>
        </div>
        <div class="stat-tiles" id="aeStats" hidden></div>
        <div class="v39-result" id="aeResult" hidden>
          <audio id="aePreview" controls></audio>
          <a class="btn btn-primary btn-sm" id="aeDownload" download="audio-edit.wav">下载合成结果</a>
        </div>
        <p class="panel-note"><strong>怎么用：</strong>每段音频可以单独填开始/结束秒数（不填或超出会自动截到文件末尾）与音量百分比；列表顺序就是拼接顺序。所有解码、混音和编码都在本机完成，不会上传文件。超长音频（例如 1 小时以上）会占用较多内存，建议切成小段处理。</p>
      </div>`;
    const fileEl = $('#aeFiles', root), drop = $('#aeDrop', root), tracksEl = $('#aeTracks', root), errEl = $('#aeError', root);
    const statsEl = $('#aeStats', root), resultEl = $('#aeResult', root), previewEl = $('#aePreview', root), dlEl = $('#aeDownload', root);
    let tracks = [];
    let busy = false;
    let resultUrl = '';

    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    function updateMeta() {
      const total = tracks.reduce((n, t) => n + Math.max(0, (Number(t.end) || t.buffer.duration) - (Number(t.start) || 0)), 0);
      $('#aeMeta', root).textContent = tracks.length ? `${tracks.length} 段音频 · 预计总时长 ${fmtTime(total)}` : '还没有添加音频';
    }
    function renderTracks() {
      if (!tracks.length) { tracksEl.innerHTML = ''; updateMeta(); return; }
      tracksEl.innerHTML = `<div class="v39-track-list">${tracks.map((t, i) => `
        <div class="v39-track" data-idx="${i}">
          <span class="v39-track-no">${String(i + 1).padStart(2, '0')}</span>
          <div class="v39-track-main">
            <strong>${esc(t.name)}</strong>
            <small>${fmtTime(t.buffer.duration)} · ${t.buffer.sampleRate} Hz · ${t.buffer.numberOfChannels} 声道</small>
          </div>
          <label class="v39-mini-field"><span>开始 (s)</span><input class="input input-sm input-num ae-start" type="number" min="0" max="${t.buffer.duration.toFixed(2)}" step="0.01" value="${Number(t.start).toFixed(2)}"></label>
          <label class="v39-mini-field"><span>结束 (s)</span><input class="input input-sm input-num ae-end" type="number" min="0" max="${t.buffer.duration.toFixed(2)}" step="0.01" value="${Number(t.end).toFixed(2)}"></label>
          <label class="v39-mini-field"><span>音量 (%)</span><input class="input input-sm input-num ae-gain" type="number" min="0" max="300" step="5" value="${Math.round(Number(t.gain) * 100)}"></label>
          <div class="v39-track-btns">
            <button class="btn btn-ghost btn-xs" type="button" data-act="up" aria-label="上移">↑</button>
            <button class="btn btn-ghost btn-xs" type="button" data-act="down" aria-label="下移">↓</button>
            <button class="btn btn-ghost btn-xs" type="button" data-act="remove" aria-label="移除">×</button>
          </div>
        </div>`).join('')}</div>`;
      tracksEl.querySelectorAll('.v39-track').forEach((row) => {
        const i = Number(row.dataset.idx);
        row.querySelector('.ae-start').addEventListener('change', (e) => { tracks[i].start = Math.max(0, Math.min(tracks[i].buffer.duration, Number(e.target.value) || 0)); updateMeta(); });
        row.querySelector('.ae-end').addEventListener('change', (e) => { tracks[i].end = Math.max(0, Math.min(tracks[i].buffer.duration, Number(e.target.value) || tracks[i].buffer.duration)); updateMeta(); });
        row.querySelector('.ae-gain').addEventListener('change', (e) => { tracks[i].gain = Math.max(0, Math.min(3, (Number(e.target.value) || 0) / 100)); });
        row.querySelector('[data-act="up"]').addEventListener('click', () => { if (i > 0) { [tracks[i - 1], tracks[i]] = [tracks[i], tracks[i - 1]]; renderTracks(); } });
        row.querySelector('[data-act="down"]').addEventListener('click', () => { if (i < tracks.length - 1) { [tracks[i + 1], tracks[i]] = [tracks[i], tracks[i + 1]]; renderTracks(); } });
        row.querySelector('[data-act="remove"]').addEventListener('click', () => { tracks.splice(i, 1); renderTracks(); });
      });
      updateMeta();
    }

    async function addFiles(files) {
      showErr('');
      const list = Array.from(files || []);
      if (!list.length) return;
      let failed = 0;
      for (const f of list) {
        if (f.size > 120 * 1024 * 1024) { failed++; continue; }
        try {
          ctx.toast('正在解码：' + f.name);
          const buf = await decodeAudioFile(f);
          tracks.push({ name: f.name || '音频片段', buffer: buf, start: 0, end: buf.duration, gain: 1 });
        } catch (e) { failed++; }
      }
      renderTracks();
      if (failed) showErr(`有 ${failed} 个文件无法解码（格式不受浏览器支持或文件过大），已跳过。`);
      else if (list.length) ctx.toast('已添加 ' + list.length + ' 段音频');
    }

    fileEl.addEventListener('change', () => { addFiles(fileEl.files); fileEl.value = ''; });
    ;['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
    ;['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('is-over'); }));
    drop.addEventListener('drop', (e) => { if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });

    $('#aeClear', root).addEventListener('click', () => {
      tracks = []; renderTracks(); statsEl.hidden = true; resultEl.hidden = true; showErr('');
      if (resultUrl) { URL.revokeObjectURL(resultUrl); resultUrl = ''; }
      ctx.toast('列表已清空');
    });

    $('#aeRun', root).addEventListener('click', async () => {
      if (busy) return;
      showErr('');
      if (!tracks.length) { showErr('请先添加至少一段音频。'); return; }
      const format = $('#aeFormat', root).value;
      const sr = Number($('#aeRate', root).value) || 44100;
      const chSel = $('#aeChannels', root).value;
      const chCount = chSel === 'auto' ? 0 : Number(chSel);
      const vol = Math.max(0, (Number($('#aeVolume', root).value) || 0) / 100);
      const fadeMs = Math.max(0, Math.min(1000, Number($('#aeFade', root).value) || 0));
      const kbps = Number($('#aeKbps', root).value) || 192;
      busy = true;
      const btn = $('#aeRun', root); btn.disabled = true; btn.textContent = '正在合成…';
      try {
        // apply optional fade in/out using a temporary gain plan via rendered channels
        let rerendered = await renderPlan(tracks.map((t) => ({ buffer: t.buffer, start: t.start, end: t.end, gain: t.gain })), { sampleRate: sr, channels: chCount, volume: vol });
        if (fadeMs > 0) {
          const fadeN = Math.min(Math.floor(fadeMs / 1000 * sr), Math.floor(rerendered.channels[0].length / 2));
          rerendered.channels.forEach((ch) => {
            for (let i = 0; i < fadeN; i++) {
              const k = i / fadeN;
              ch[i] *= k; ch[ch.length - 1 - i] *= k;
            }
          });
        }
        let blob, ext, mime;
        if (format === 'mp3') {
          blob = encodeMp3FromChannels(rerendered.channels, rerendered.sampleRate, kbps); ext = 'mp3'; mime = 'audio/mpeg';
        } else {
          blob = encodeWavFromChannels(rerendered.channels, rerendered.sampleRate); ext = 'wav'; mime = 'audio/wav';
        }
        if (resultUrl) URL.revokeObjectURL(resultUrl);
        resultUrl = URL.createObjectURL(blob);
        previewEl.src = resultUrl;
        const fname = 'box-audio-edit.' + ext;
        dlEl.href = resultUrl; dlEl.download = fname;
        dlEl.dataset.blob = '1';
        resultEl.hidden = false;
        $('#aeStats', root).hidden = false;
        $('#aeStats', root).innerHTML = K.statTiles([
          ['片段数量', String(tracks.length), '按列表顺序拼接'],
          ['输出时长', fmtTime(rerendered.duration), sr.toLocaleString('en-US') + ' Hz'],
          ['声道', String(rerendered.channels.length), format === 'mp3' ? kbps + ' kbps MP3' : '16-bit PCM'],
          ['文件大小', K.fmtBytes(blob.size), ext.toUpperCase() + ' · ' + mime],
        ], 0);
        ctx.toast('合成完成，可试听并下载');
      } catch (e) {
        showErr(e && e.message ? e.message : '音频处理失败。');
      } finally {
        busy = false; btn.disabled = false; btn.textContent = '合成并导出';
      }
    });

    return function cleanup() {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  };

  /* ======================================================================
     2. audioconv — 音频格式转换
     ====================================================================== */
  const AAC_FREQ_INDEX = { 96000: 0, 88200: 1, 64000: 2, 48000: 3, 44100: 4, 32000: 5, 24000: 6, 22050: 7, 16000: 8, 12000: 9, 11025: 10, 8000: 11 };

  function adtsHeader(frameLen, sampleRate, channels) {
    const idx = AAC_FREQ_INDEX[sampleRate];
    if (idx == null) throw new Error('AAC 不支持该采样率：' + sampleRate);
    const h = new Uint8Array(7);
    h[0] = 0xFF; h[1] = 0xF1;
    h[2] = (1 << 6) | (idx << 2) | ((channels >> 2) & 1); // AAC-LC profile=1 (object type 2)
    h[3] = ((channels & 3) << 6) | ((frameLen >> 11) & 3);
    h[4] = (frameLen >> 3) & 0xFF;
    h[5] = ((frameLen & 7) << 5) | 0x1F;
    h[6] = 0xFC;
    return h;
  }

  function oggCrcTable() {
    if (oggCrcTable._t) return oggCrcTable._t;
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let r = i << 24;
      for (let j = 0; j < 8; j++) r = (r & 0x80000000) ? ((r << 1) ^ 0x04C11DB7) : (r << 1);
      t[i] = r >>> 0;
    }
    return (oggCrcTable._t = t);
  }
  function oggCrc(bytes) {
    const t = oggCrcTable();
    let crc = 0;
    for (let i = 0; i < bytes.length; i++) crc = ((crc << 8) ^ t[((crc >>> 24) ^ bytes[i]) & 0xFF]) >>> 0;
    return crc >>> 0;
  }
  function oggPage(packets, headerType, granule, serial, seq) {
    const segs = [];
    packets.forEach((p) => {
      let n = p.length;
      while (n >= 255) { segs.push(255); n -= 255; }
      segs.push(n);
    });
    if (segs.length > 255) throw new Error('Ogg 页面段数过多。');
    const head = new Uint8Array(27 + segs.length);
    const dv = new DataView(head.buffer);
    head.set([0x4F, 0x67, 0x67, 0x53, 0], 0); // OggS + version 0
    head[5] = headerType;
    // granulePosition 64-bit LE (values fit in 32-bit for our lengths)
    dv.setUint32(6, granule >>> 0, true); dv.setUint32(10, Math.floor(granule / 4294967296), true);
    dv.setUint32(14, serial >>> 0, true); dv.setUint32(18, seq >>> 0, true); dv.setUint32(22, 0, true);
    head[26] = segs.length;
    for (let i = 0; i < segs.length; i++) head[27 + i] = segs[i];
    const payloadLen = packets.reduce((n, p) => n + p.length, 0);
    const page = new Uint8Array(head.length + payloadLen);
    page.set(head, 0);
    let off = head.length;
    packets.forEach((p) => { page.set(p, off); off += p.length; });
    const crc = oggCrc(page);
    new DataView(page.buffer).setUint32(22, crc, true);
    return page;
  }
  function buildOggOpus(packets, channels, inputSampleRate) {
    const serial = (crypto.getRandomValues(new Uint32Array(1))[0] || 1) >>> 0;
    const enc = new TextEncoder();
    const vendor = enc.encode('cfi.ccwu.cc');
    const opusHead = new Uint8Array(19 + 0);
    opusHead.set(enc.encode('OpusHead'), 0);
    opusHead[8] = 1; opusHead[9] = channels;
    new DataView(opusHead.buffer).setUint16(10, 312, true); // pre-skip
    new DataView(opusHead.buffer).setUint32(12, inputSampleRate || 48000, true);
    new DataView(opusHead.buffer).setUint16(16, 0, true);
    opusHead[18] = 0;
    const tags = new Uint8Array(8 + 4 + vendor.length + 4 + 4);
    let p = 0;
    tags.set(enc.encode('OpusTags'), p); p += 8;
    new DataView(tags.buffer).setUint32(p, vendor.length, true); p += 4;
    tags.set(vendor, p); p += vendor.length;
    new DataView(tags.buffer).setUint32(p, 0, true); p += 4; // user comment count
    // comment 0 padding not needed
    const pages = [];
    pages.push(oggPage([opusHead], 0x02, 0, serial, 0));
    pages.push(oggPage([tags.subarray(0, p)], 0x00, 0, serial, 1));
    let granule = 0, seq = 2;
    packets.forEach((pkt, idx) => {
      granule += pkt.samples || 0;
      const last = idx === packets.length - 1;
      pages.push(oggPage([pkt.data], last ? 0x04 : 0x00, granule, serial, seq++));
    });
    return new Blob(pages, { type: 'audio/ogg' });
  }

  async function encodeWithWebCodecs(channels, sampleRate, channelsCount, codec, bitrate, kind) {
    if (typeof window.AudioEncoder === 'undefined' || typeof window.AudioData === 'undefined') {
      throw new Error('当前浏览器不支持 WebCodecs AudioEncoder，无法导出 ' + kind + '；请改用 MP3 或 WAV。');
    }
    const config = { codec: codec, sampleRate: sampleRate, numberOfChannels: channelsCount, bitrate: bitrate };
    if (typeof window.AudioEncoder.isConfigSupported === 'function') {
      const sup = await window.AudioEncoder.isConfigSupported(config).catch(() => ({ supported: false }));
      if (!sup || !sup.supported) throw new Error('当前浏览器不支持 ' + kind + ' 编码（' + codec + '），请改用 MP3 或 WAV。');
    }
    const chunks = [];
    let encErr = null;
    const encoder = new window.AudioEncoder({
      output: (chunk) => {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        chunks.push({ data: data, duration: chunk.duration || 0 });
      },
      error: (e) => { encErr = e; },
    });
    encoder.configure(config);
    const total = channels[0].length;
    const block = 4800;
    for (let pos = 0; pos < total; pos += block) {
      const n = Math.min(block, total - pos);
      const data = new Float32Array(n * channelsCount);
      for (let c = 0; c < channelsCount; c++) {
        const src = channels[c] || channels[0];
        data.set(src.subarray(pos, pos + n), c * n);
      }
      const ad = new window.AudioData({
        format: 'f32-planar', sampleRate: sampleRate, numberOfFrames: n, numberOfChannels: channelsCount,
        timestamp: Math.round(pos / sampleRate * 1e6), data: data,
      });
      encoder.encode(ad);
      ad.close();
      if (pos % (block * 24) === 0) await new Promise((r) => setTimeout(r, 0));
      if (encErr) throw encErr;
    }
    await encoder.flush();
    encoder.close();
    if (encErr) throw encErr;
    if (!chunks.length) throw new Error(kind + ' 编码器没有输出数据。');
    if (kind === 'AAC') {
      const parts = [];
      chunks.forEach((c) => {
        const frameLen = c.data.length + 7;
        parts.push(adtsHeader(frameLen, sampleRate, channelsCount), c.data);
      });
      return new Blob(parts, { type: 'audio/aac' });
    }
    // OGG Opus — WebCodecs Opus chunks are 48 kHz packets
    const packets = chunks.map((c) => ({ data: c.data, samples: Math.max(0, Math.round((c.duration || 0) / 1e6 * 48000)) }));
    return buildOggOpus(packets, channelsCount, sampleRate);
  }

  BT.audioconv = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="v39-callout">
          <div><strong>音频格式转换</strong><span>把常见音频转成 WAV / MP3 / AAC / OGG Opus，全部在本机解码与编码。</span></div>
          <label class="btn btn-primary btn-sm v39-filebtn" for="acFile">选择音频文件</label>
          <input id="acFile" type="file" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.opus" hidden>
        </div>
        <div id="acInfo" class="v39-file-meta">尚未选择文件</div>
        <div class="v39-grid-3">
          <div class="field"><label class="field-label" for="acFormat">输出格式</label><select class="select" id="acFormat"><option value="mp3" selected>MP3（兼容性最好）</option><option value="wav">WAV（16-bit PCM 无损）</option><option value="aac">AAC（ADTS）</option><option value="ogg">OGG Opus</option></select></div>
          <div class="field"><label class="field-label" for="acRate">输出采样率</label><select class="select" id="acRate"><option value="auto" selected>自动（推荐 44.1k / 48k）</option><option value="44100">44,100 Hz</option><option value="48000">48,000 Hz</option></select></div>
          <div class="field"><label class="field-label" for="acChannels">声道</label><select class="select" id="acChannels"><option value="auto" selected>保持原始</option><option value="1">单声道</option><option value="2">双声道</option></select></div>
          <div class="field"><label class="field-label" for="acKbps">有损码率</label><select class="select" id="acKbps"><option value="128000">128 kbps</option><option value="192000" selected>192 kbps</option><option value="256000">256 kbps</option></select></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="acRun" disabled>开始转换</button>
          <button class="btn btn-ghost btn-sm" type="button" id="acReset">重新选择</button>
          <span class="hint" id="acStatus">选择文件后开始</span>
        </div>
        <div class="alert alert-error" id="acError" hidden></div>
        <div class="stat-tiles" id="acStats" hidden></div>
        <div class="v39-result" id="acResult" hidden>
          <audio id="acPreview" controls></audio>
          <a class="btn btn-primary btn-sm" id="acDownload" download="converted.mp3">下载转换结果</a>
        </div>
        <p class="panel-note"><strong>格式说明：</strong>MP3 使用本地 LAME 编码器；AAC 与 OGG Opus 依赖较新版本 Chrome / Edge 的 WebCodecs 编码能力，不支持时请选择 MP3 或 WAV。FLAC 浏览器没有通用编码器，无损需求请导出 WAV；输入音频能否解码取决于浏览器对源格式的支持。</p>
      </div>`;
    const fileEl = $('#acFile', root), errEl = $('#acError', root), runBtn = $('#acRun', root), statusEl = $('#acStatus', root);
    const infoEl = $('#acInfo', root), statsEl = $('#acStats', root), resultEl = $('#acResult', root), previewEl = $('#acPreview', root), dlEl = $('#acDownload', root);
    let file = null, decoded = null, busy = false, outUrl = '';
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    async function resetAll() {
      file = null; decoded = null; fileEl.value = ''; runBtn.disabled = true; statusEl.textContent = '选择文件后开始';
      infoEl.textContent = '尚未选择文件'; statsEl.hidden = true; resultEl.hidden = true; showErr('');
      if (outUrl) { URL.revokeObjectURL(outUrl); outUrl = ''; }
      previewEl.removeAttribute('src');
    }
    fileEl.addEventListener('change', async () => {
      showErr(''); resultEl.hidden = true; statsEl.hidden = true; decoded = null; runBtn.disabled = true;
      file = fileEl.files && fileEl.files[0];
      if (!file) return;
      infoEl.textContent = file.name + ' · ' + K.fmtBytes(file.size) + ' · 正在解码…';
      statusEl.textContent = '正在读取音频…';
      try {
        decoded = await decodeAudioFile(file);
        infoEl.textContent = `${file.name} · ${K.fmtBytes(file.size)} · ${fmtTime(decoded.duration)} · ${decoded.sampleRate} Hz · ${decoded.numberOfChannels} 声道`;
        statusEl.textContent = '已就绪，点击开始转换';
        runBtn.disabled = false;
      } catch (e) {
        decoded = null; statusEl.textContent = '解码失败';
        showErr('无法解码该音频文件（浏览器可能不支持此格式），请换 MP3 / WAV / M4A / OGG 再试。');
      }
    });
    $('#acReset', root).addEventListener('click', resetAll);
    $('#acFormat', root).addEventListener('change', () => {
      const fmt = $('#acFormat', root).value;
      if (fmt === 'ogg' && $('#acRate', root).value === '44100') $('#acRate', root).value = '48000';
    });
    runBtn.addEventListener('click', async () => {
      if (busy || !decoded || !file) return;
      showErr('');
      busy = true; runBtn.disabled = true; runBtn.textContent = '转换中…';
      try {
        const fmt = $('#acFormat', root).value;
        const rateSel = $('#acRate', root).value;
        const chSel = $('#acChannels', root).value;
        const kbps = Number($('#acKbps', root).value) || 192000;
        const targetRate = rateSel === 'auto' ? (fmt === 'ogg' ? 48000 : 44100) : Number(rateSel);
        const origCh = Math.max(1, Math.min(2, decoded.numberOfChannels));
        const targetCh = chSel === 'auto' ? origCh : Number(chSel);
        statusEl.textContent = '正在重采样与混音…';
        const baseName = (file.name || 'audio').replace(/\.[^.]+$/, '') || 'audio';
        let blob, ext, mime;
        if (fmt === 'wav' || fmt === 'mp3') {
          const rendered = await renderPlan([{ buffer: decoded, start: 0, end: decoded.duration, gain: 1 }], { sampleRate: targetRate, channels: targetCh, volume: 1 });
          if (fmt === 'wav') {
            blob = encodeWavFromChannels(rendered.channels, rendered.sampleRate); ext = 'wav'; mime = 'audio/wav';
          } else {
            statusEl.textContent = '正在编码 MP3…';
            await new Promise((r) => setTimeout(r, 30));
            blob = encodeMp3FromChannels(rendered.channels, rendered.sampleRate, Math.round(kbps / 1000)); ext = 'mp3'; mime = 'audio/mpeg';
          }
        } else if (fmt === 'aac' || fmt === 'ogg') {
          statusEl.textContent = '正在重采样…';
          const rate = fmt === 'ogg' ? 48000 : targetRate;
          const rendered = await renderPlan([{ buffer: decoded, start: 0, end: decoded.duration, gain: 1 }], { sampleRate: rate, channels: targetCh, volume: 1 });
          // renderPlan may clamp channels to 2; ensure count matches arrays
          const chans = rendered.channels.slice(0, targetCh);
          while (chans.length < targetCh) chans.push(new Float32Array(chans[0].length));
          statusEl.textContent = '正在编码 ' + (fmt === 'aac' ? 'AAC' : 'OGG Opus') + '…';
          await new Promise((r) => setTimeout(r, 30));
          if (fmt === 'aac') {
            blob = await encodeWithWebCodecs(chans, 48000 === rate && [44100, 48000].includes(rate) ? rate : 44100, targetCh, 'mp4a.40.2', kbps, 'AAC');
            ext = 'aac'; mime = 'audio/aac';
          } else {
            blob = await encodeWithWebCodecs(chans, 48000, targetCh, 'opus', kbps, 'OGG Opus');
            ext = 'ogg'; mime = 'audio/ogg';
          }
        }
        if (outUrl) URL.revokeObjectURL(outUrl);
        outUrl = URL.createObjectURL(blob);
        previewEl.src = outUrl;
        dlEl.href = outUrl; dlEl.download = baseName + '.' + ext;
        resultEl.hidden = false;
        statsEl.hidden = false;
        statsEl.innerHTML = K.statTiles([
          ['输出格式', ext.toUpperCase(), mime],
          ['时长', fmtTime(decoded.duration), '原文件 ' + fmtTime(decoded.duration)],
          ['输出参数', (fmt === 'wav' ? '16-bit PCM' : Math.round(kbps / 1000) + ' kbps') + ' · ' + targetCh + ' 声道', '重采样由离线音频引擎完成'],
          ['文件大小', K.fmtBytes(blob.size), '原文件 ' + K.fmtBytes(file.size)],
        ], 0);
        statusEl.textContent = '转换完成，可试听并下载';
        ctx.toast('转换完成');
      } catch (e) {
        showErr(e && e.message ? e.message : '转换失败。');
        statusEl.textContent = '转换失败';
      } finally {
        busy = false; runBtn.disabled = false; runBtn.textContent = '开始转换';
      }
    });
    return function cleanup() { if (outUrl) URL.revokeObjectURL(outUrl); };
  };

  /* ======================================================================
     3. subconv — 字幕格式转换
     ====================================================================== */
  const SUB_SAMPLE = `1
00:00:00,500 --> 00:00:02,800
欢迎打开 cfi.ccwu.cc 百宝箱。

2
00:00:03,200 --> 00:00:06,400
本地处理，不上传文件。
<i>This line tests italic tags.</i>`;

  function fmtSrtTime(ms) {
    ms = Math.max(0, Math.round(ms));
    const h = Math.floor(ms / 3600000); ms -= h * 3600000;
    const m = Math.floor(ms / 60000); ms -= m * 60000;
    const s = Math.floor(ms / 1000); const r = ms - s * 1000;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + ',' + String(r).padStart(3, '0');
  }
  function fmtVttTime(ms) {
    ms = Math.max(0, Math.round(ms));
    const h = Math.floor(ms / 3600000); ms -= h * 3600000;
    const m = Math.floor(ms / 60000); ms -= m * 60000;
    const s = Math.floor(ms / 1000); const r = ms - s * 1000;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(r).padStart(3, '0');
  }
  function fmtAssTime(ms) {
    ms = Math.max(0, Math.round(ms));
    const h = Math.floor(ms / 3600000); ms -= h * 3600000;
    const m = Math.floor(ms / 60000); ms -= m * 60000;
    const s = Math.floor(ms / 1000); const cs = Math.floor((ms - s * 1000) / 10);
    return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
  }
  function parseTimestamp(str) {
    const m = String(str || '').trim().match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?[,.](\d{1,3})$/);
    if (!m) return NaN;
    const a = Number(m[1]), b = Number(m[2]), c = m[3] != null ? Number(m[3]) : 0;
    let frac = m[4]; frac = Number((frac + '00').slice(0, 3));
    if (m[3] == null) return ((a * 60 + b) * 60 + c >= 0 ? (a * 60 + b) * 60000 + c * 1000 + frac : NaN);
    return ((a * 60 + b) * 60 + c) * 1000 + frac;
  }
  function cleanSubText(text, mode) {
    let t = String(text || '').replace(/\r\n?/g, '\n').trim();
    if (mode === 'ass') {
      t = t.replace(/\{[^}]*\}/g, '').replace(/\\N/g, '\n').replace(/\\n/g, '\n').replace(/\\h/g, ' ');
    }
    // normalize common tags for SRT/VTT
    t = t.replace(/<\s*(\/?)\s*(b|i|u)\s*>/gi, (m, slash, tag) => '<' + (slash ? '/' : '') + tag.toLowerCase() + '>');
    t = t.replace(/<\s*(?:font|c)\b[^>]*>|<\/\s*(?:font|c)\s*>/gi, '');
    return t.trim();
  }
  function parseSrt(text) {
    const blocks = String(text).replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '').split(/\n\s*\n/);
    const cues = [];
    blocks.forEach((block) => {
      const lines = block.split('\n').map((l) => l.trim()).filter((l, i, arr) => l !== '' || (i > 0 && i < arr.length - 1));
      if (!lines.length) return;
      let idx = 0;
      if (/^\d+$/.test(lines[0]) && lines.length > 1) idx = 1;
      const tm = lines[idx] && lines[idx].match(/^(.+?)\s*-->\s*(.+?)(?:\s+.*)?$/);
      if (!tm) return;
      const start = parseTimestamp(tm[1]), end = parseTimestamp(tm[2]);
      if (!Number.isFinite(start) || !Number.isFinite(end)) return;
      cues.push({ start: start, end: Math.max(start, end), text: cleanSubText(lines.slice(idx + 1).join('\n'), 'srt') });
    });
    return cues;
  }
  function parseVtt(text) {
    const src = String(text).replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '').replace(/^WEBVTT[^\n]*\n/, '');
    const blocks = src.split(/\n\s*\n/);
    const cues = [];
    blocks.forEach((block) => {
      let lines = block.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim() !== '');
      if (!lines.length) return;
      if (/^NOTE($|\s)/.test(lines[0]) || /^STYLE$/i.test(lines[0]) || /^REGION$/i.test(lines[0])) return;
      let ti = lines.findIndex((l) => l.includes('-->'));
      if (ti < 0) return;
      const tm = lines[ti].match(/^\s*(\S+)\s*-->\s*(\S+)(?:\s+(.*))?$/);
      if (!tm) return;
      const start = parseTimestamp(tm[1]), end = parseTimestamp(tm[2]);
      if (!Number.isFinite(start) || !Number.isFinite(end)) return;
      cues.push({ start: start, end: Math.max(start, end), text: cleanSubText(lines.slice(ti + 1).join('\n'), 'vtt') });
    });
    return cues;
  }
  function parseAss(text) {
    const lines = String(text).replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '').split('\n');
    let inEvents = false, fmtFields = null, cues = [];
    for (const raw of lines) {
      const line = raw.trim();
      if (/^\[.*\]$/.test(line)) { inEvents = /^\[Events\]$/i.test(line); continue; }
      if (!inEvents) continue;
      if (/^Format:/i.test(line)) { fmtFields = line.replace(/^Format:\s*/i, '').split(',').map((s) => s.trim().toLowerCase()); continue; }
      if (/^Dialogue:/i.test(line)) {
        const fields = fmtFields || ['layer', 'start', 'end', 'style', 'name', 'marginl', 'marginr', 'marginv', 'effect', 'text'];
        const body = line.replace(/^Dialogue:\s*/i, '');
        const parts = [];
        let rest = body;
        for (let i = 0; i < fields.length - 1; i++) {
          const comma = rest.indexOf(',');
          if (comma < 0) break;
          parts.push(rest.slice(0, comma)); rest = rest.slice(comma + 1);
        }
        parts.push(rest);
        const get = (name) => { const i = fields.indexOf(name); return i >= 0 ? parts[i] : ''; };
        const start = parseAssRawTime(get('start')), end = parseAssRawTime(get('end'));
        if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
        cues.push({ start: start, end: Math.max(start, end), text: cleanSubText(get('text'), 'ass') });
      }
    }
    return cues;
  }
  function parseAssRawTime(str) {
    const m = String(str || '').trim().match(/^(\d+):(\d{1,2}):(\d{1,2})[.,](\d{1,3})$/);
    if (!m) return NaN;
    return (Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000 + Number((m[4] + '00').slice(0, 3));
  }
  function detectSubFormat(text) {
    const s = String(text || '');
    if (/^\s*WEBVTT/m.test(s)) return 'vtt';
    if (/\[Events\]/i.test(s) || /^Dialogue:/im.test(s)) return 'ass';
    return 'srt';
  }
  function toSrt(cues) {
    return cues.map((c, i) => `${i + 1}\n${fmtSrtTime(c.start)} --> ${fmtSrtTime(c.end)}\n${c.text.replace(/<[^>]+>/g, '')}`).join('\n\n') + (cues.length ? '\n' : '');
  }
  function toVtt(cues) {
    return 'WEBVTT\n\n' + cues.map((c) => `${fmtVttTime(c.start)} --> ${fmtVttTime(c.end)}\n${c.text}`).join('\n\n') + (cues.length ? '\n' : '');
  }
  function toAss(cues) {
    const body = cues.map((c) => {
      const t = c.text.replace(/<i>(.*?)<\/i>/gi, '{\\i1}$1{\\i0}').replace(/<b>(.*?)<\/b>/gi, '{\\b1}$1{\\b0}').replace(/<u>(.*?)<\/u>/gi, '{\\u1}$1{\\u0}').replace(/<[^>]+>/g, '').replace(/\n/g, '\\N');
      return `Dialogue: 0,${fmtAssTime(c.start)},${fmtAssTime(c.end)},Default,,0,0,0,,${t}`;
    }).join('\n');
    return `[Script Info]
Title: cfi.ccwu.cc Subtitle
ScriptType: v4.00+
WrapStyle: 0
PlayResX: 1920
PlayResY: 1080

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Noto Sans SC,64,&H00FFFFFF,&H000000FF,&H00111111,&H80000000,0,0,0,0,100,100,0,0,1,3,1,2,40,40,50,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${body}
`;
  }

  BT.subconv = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="panel-row">
          <div class="seg" id="scInFmt" role="group" aria-label="输入字幕格式">
            <button class="is-active" type="button" data-f="auto">自动识别</button>
            <button type="button" data-f="srt">SRT</button>
            <button type="button" data-f="vtt">WebVTT</button>
            <button type="button" data-f="ass">ASS / SSA</button>
          </div>
          <label class="switch" for="scStrip"><input type="checkbox" id="scStrip" checked><span class="switch-track" aria-hidden="true"></span><span>导出时去掉样式标签</span></label>
        </div>
        <div class="v39-io-2">
          <div class="field">
            <div class="panel-row"><label class="field-label" for="scIn">输入字幕</label><label class="btn btn-ghost btn-xs v39-filebtn" for="scFile">上传文件</label><input id="scFile" type="file" accept=".srt,.vtt,.ass,.ssa,.txt,text/*" hidden></div>
            <textarea class="textarea textarea-mono textarea-lg" id="scIn" spellcheck="false" placeholder="粘贴 SRT / WebVTT / ASS 字幕…">${esc(SUB_SAMPLE)}</textarea>
          </div>
          <div class="field">
            <label class="field-label" for="scOut">转换结果 <span id="scOutMeta"></span></label>
            <textarea class="textarea textarea-mono textarea-lg" id="scOut" readonly spellcheck="false"></textarea>
          </div>
        </div>
        <div class="v39-grid-4">
          <div class="field"><label class="field-label" for="scOutFmt">输出格式</label><select class="select" id="scOutFmt"><option value="vtt">WebVTT (.vtt)</option><option value="srt" selected>SubRip (.srt)</option><option value="ass">ASS (.ass)</option></select></div>
          <div class="field"><label class="field-label" for="scOffset">整体时间偏移 <span>秒，可为负</span></label><input class="input input-num" id="scOffset" type="number" step="0.1" value="0"></div>
          <div class="field"><label class="field-label" for="scScale">时间倍率 <span>1 = 不改</span></label><input class="input input-num" id="scScale" type="number" step="0.01" min="0.1" value="1"></div>
          <div class="field"><label class="field-label">操作</label><div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="scRun">转换</button><button class="btn btn-ghost btn-sm" type="button" id="scSample">示例</button></div></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-outline btn-sm" type="button" id="scCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="scDownload">下载字幕文件</button>
        </div>
        <div class="alert alert-error" id="scError" hidden></div>
        <div class="stat-tiles" id="scStats" hidden></div>
        <p class="panel-note"><strong>支持范围：</strong>读取 SRT / WebVTT / ASS（[Events] 中的 Dialogue）字幕；输出时统一时间轴，可整体平移或倍速。ASS 导出会生成可直接播放的基础样式，复杂特效/定位不会被保留；转换过程完全在本机完成。</p>
      </div>`;
    const inEl = $('#scIn', root), outEl = $('#scOut', root), errEl = $('#scError', root), fmtInEl = $('#scInFmt', root);
    const outFmtEl = $('#scOutFmt', root), offsetEl = $('#scOffset', root), scaleEl = $('#scScale', root), stripEl = $('#scStrip', root);
    let inFmt = 'auto';
    let lastText = '';
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    function run() {
      showErr('');
      try {
        const raw = inEl.value;
        if (!raw.trim()) throw new Error('请先粘贴或上传字幕内容。');
        const fmt = inFmt === 'auto' ? detectSubFormat(raw) : inFmt;
        let cues = fmt === 'vtt' ? parseVtt(raw) : (fmt === 'ass' ? parseAss(raw) : parseSrt(raw));
        if (!cues.length) throw new Error('没有解析到字幕条目，请检查格式（时间轴应为 00:00:01,000 --> 00:00:03,000）或切换输入格式。');
        const offset = Number(offsetEl.value) || 0;
        const scale = Number(scaleEl.value) || 1;
        if (scale <= 0) throw new Error('时间倍率必须大于 0。');
        cues = cues.map((c) => ({ start: Math.max(0, c.start * scale + offset * 1000), end: Math.max(0, c.end * scale + offset * 1000), text: c.text }));
        cues.sort((a, b) => a.start - b.start);
        if (stripEl.checked) cues = cues.map((c) => ({ start: c.start, end: c.end, text: c.text.replace(/<[^>]+>/g, '').replace(/\{[^}]*\}/g, '') }));
        const of = outFmtEl.value;
        lastText = of === 'vtt' ? toVtt(cues) : (of === 'ass' ? toAss(cues) : toSrt(cues));
        outEl.value = lastText;
        $('#scOutMeta', root).textContent = `检测为 ${fmt.toUpperCase()} → ${of.toUpperCase()}`;
        const first = cues[0], last = cues[cues.length - 1];
        const stats = $('#scStats', root); stats.hidden = false;
        stats.innerHTML = K.statTiles([
          ['字幕条数', String(cues.length), fmt.toUpperCase() + ' → ' + of.toUpperCase()],
          ['首条开始', fmtSrtTime(first.start), '格式化时间'],
          ['末条结束', fmtSrtTime(last.end), '总跨度 ' + fmtTime((last.end - first.start) / 1000)],
          ['时间调整', (offset >= 0 ? '+' : '') + offset + ' s', '倍率 ×' + scale],
        ], 0);
      } catch (e) { outEl.value = ''; lastText = ''; $('#scStats', root).hidden = true; showErr(e && e.message ? e.message : '转换失败。'); }
    }
    fmtInEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-f]'); if (!btn) return;
      fmtInEl.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b === btn));
      inFmt = btn.dataset.f; run();
    });
    [outFmtEl, stripEl, offsetEl, scaleEl].forEach((el) => el.addEventListener('change', run));
    inEl.addEventListener('input', K.debounce(run, 200));
    $('#scRun', root).addEventListener('click', run);
    $('#scCopy', root).addEventListener('click', () => { if (!lastText) return ctx.toast('还没有可复制的结果'); ctx.copy(lastText, '字幕已复制'); });
    $('#scDownload', root).addEventListener('click', () => {
      if (!lastText) return ctx.toast('还没有可下载的结果');
      const ext = outFmtEl.value;
      K.downloadBlob('subtitle.' + ext, new Blob([lastText], { type: 'text/plain;charset=utf-8' }));
    });
    $('#scFile', root).addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      try { inEl.value = await K.readAsText(f); const ext = (f.name.split('.').pop() || '').toLowerCase(); if (ext === 'vtt' || ext === 'srt' || ext === 'ass' || ext === 'ssa') { inFmt = ext === 'ssa' ? 'ass' : ext; fmtInEl.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b.dataset.f === inFmt)); } run(); ctx.toast('已读取：' + f.name); }
      catch (err) { showErr('读取文件失败'); }
      e.target.value = '';
    });
    $('#scSample', root).addEventListener('click', () => { inEl.value = SUB_SAMPLE; inFmt = 'auto'; fmtInEl.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b.dataset.f === 'auto')); outFmtEl.value = 'vtt'; run(); });
    run();
  };

  /* ======================================================================
     4. vidtransform — 视频旋转 / 静音 / 变速
     ====================================================================== */
  BT.vidtransform = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="v39-callout">
          <div><strong>视频旋转 · 静音 · 变速</strong><span>用 Canvas 重绘画面、WebAudio 处理音轨、MediaRecorder 重新录制，全程本地完成。</span></div>
          <label class="btn btn-primary btn-sm v39-filebtn" for="vtFile">选择视频文件</label>
          <input id="vtFile" type="file" accept="video/*,.mp4,.webm,.mov,.m4v" hidden>
        </div>
        <div class="v39-io-2">
          <div class="field">
            <label class="field-label">原视频 <span id="vtMeta">尚未选择</span></label>
            <div class="v39-video-wrap"><video id="vtSrc" controls playsinline preload="metadata"></video></div>
          </div>
          <div class="field">
            <label class="field-label">处理结果 <span id="vtOutMeta">处理完成后显示</span></label>
            <div class="v39-video-wrap"><canvas id="vtCanvas" width="640" height="360"></canvas><video id="vtDst" controls playsinline hidden></video></div>
          </div>
        </div>
        <div class="v39-grid-4">
          <div class="field"><label class="field-label" for="vtRotate">旋转</label><select class="select" id="vtRotate"><option value="0" selected>不旋转</option><option value="90">顺时针 90°</option><option value="180">旋转 180°</option><option value="270">顺时针 270°</option></select></div>
          <div class="field"><label class="field-label" for="vtSpeed">播放速度</label><select class="select" id="vtSpeed"><option value="0.5">0.5× 慢放</option><option value="0.75">0.75×</option><option value="1" selected>1× 原速</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2× 加速</option></select></div>
          <div class="field"><label class="field-label" for="vtMaxSide">输出最长边</label><select class="select" id="vtMaxSide"><option value="0" selected>保持原尺寸</option><option value="1920">1920 px</option><option value="1280">1280 px</option><option value="720">720 px</option></select></div>
          <div class="field"><label class="field-label">音轨</label><label class="switch" for="vtMute"><input type="checkbox" id="vtMute"><span class="switch-track" aria-hidden="true"></span><span>静音（去掉音轨）</span></label></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="vtRun" disabled>开始处理</button>
          <button class="btn btn-ghost btn-sm" type="button" id="vtCancel" disabled>取消</button>
          <span class="hint" id="vtStatus">选择视频后开始；变速会在播放过程中实时重录，耗时约等于输出时长</span>
        </div>
        <div class="alert alert-error" id="vtError" hidden></div>
        <div class="stat-tiles" id="vtStats" hidden></div>
        <div class="v39-result" id="vtResult" hidden>
          <a class="btn btn-primary btn-sm" id="vtDownload" download="transformed.webm">下载处理结果 (.webm)</a>
          <span class="hint">WebM（VP9/VP8 + Opus）兼容 Chrome / Edge / Firefox，如需 MP4 可在本地用播放器或剪辑软件再转封装。</span>
        </div>
        <p class="panel-note"><strong>说明：</strong>旋转按输出画布重绘，最长边可压到 720 / 1280 / 1920；静音会彻底不写入音轨；变速会同时改变画面与音频速度。为防止浏览器卡顿，建议处理 2 分钟以内的短视频；所有处理都在本机完成，不会上传视频。</p>
      </div>`;
    const fileEl = $('#vtFile', root), src = $('#vtSrc', root), dst = $('#vtDst', root), canvas = $('#vtCanvas', root);
    const errEl = $('#vtError', root), runBtn = $('#vtRun', root), cancelBtn = $('#vtCancel', root), statusEl = $('#vtStatus', root);
    const statsEl = $('#vtStats', root), resultEl = $('#vtResult', root), dlEl = $('#vtDownload', root);
    let srcUrl = '', outUrl = '';
    let busy = false, cancelFlag = false;
    let recorder = null, audioCtx = null, rafId = 0, mediaSource = null, stream = null;

    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    function cleanupProcessing() {
      cancelFlag = false;
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      try { if (recorder && recorder.state !== 'inactive') recorder.stop(); } catch (e) { /* ignore */ }
      if (stream) { stream.getTracks().forEach((t) => { try { t.stop(); } catch (e) {} }); stream = null; }
      try { src.pause(); } catch (e) {}
      if (mediaSource) { try { mediaSource.disconnect(); } catch (e) {} mediaSource = null; }
      if (audioCtx) { try { audioCtx.close(); } catch (e) {} audioCtx = null; }
      recorder = null;
    }
    function resetOutput() {
      resultEl.hidden = true; statsEl.hidden = true; showErr('');
      if (outUrl) { URL.revokeObjectURL(outUrl); outUrl = ''; }
      dst.hidden = true; dst.removeAttribute('src');
      canvas.hidden = false;
    }

    fileEl.addEventListener('change', () => {
      resetOutput();
      const f = fileEl.files && fileEl.files[0];
      if (srcUrl) { URL.revokeObjectURL(srcUrl); srcUrl = ''; }
      if (!f) return;
      srcUrl = URL.createObjectURL(f);
      src.src = srcUrl; src.load();
      $('#vtMeta', root).textContent = f.name + ' · ' + K.fmtBytes(f.size);
      statusEl.textContent = '正在读取视频信息…';
      runBtn.disabled = true;
    });
    src.addEventListener('loadedmetadata', () => {
      const w = src.videoWidth || 0, h = src.videoHeight || 0;
      if (!w || !h) { showErr('无法读取视频尺寸，浏览器可能不支持该文件编码（建议 MP4/H.264 或 WebM）。'); return; }
      runBtn.disabled = false;
      statusEl.textContent = `就绪 · ${w}×${h} · 时长 ${fmtTime(src.duration)}`;
    });
    src.addEventListener('error', () => { showErr('视频加载失败，请换一个 MP4 / WebM 文件再试。'); runBtn.disabled = true; });

    $('#vtRotate', root).addEventListener('change', () => { if (!busy && src.videoWidth) drawFramePreview(canvas, src, Number($('#vtRotate', root).value)); });
    function targetDims() {
      const rot = Number($('#vtRotate', root).value) || 0;
      let w = src.videoWidth, h = src.videoHeight;
      if (rot === 90 || rot === 270) { const t = w; w = h; h = t; }
      const maxSide = Number($('#vtMaxSide', root).value) || 0;
      if (maxSide && Math.max(w, h) > maxSide) {
        const k = maxSide / Math.max(w, h);
        w = Math.max(2, Math.round(w * k)); h = Math.max(2, Math.round(h * k));
      }
      // keep even dimensions for codecs
      w -= w % 2; h -= h % 2;
      return { w: Math.max(2, w), h: Math.max(2, h) };
    }
    function drawFramePreview(cv, video, rot) {
      const ctx2d = cv.getContext('2d');
      if (!ctx2d || !video.videoWidth) return;
      const d = targetDims();
      if (cv.width !== d.w) cv.width = d.w;
      if (cv.height !== d.h) cv.height = d.h;
      paintRotated(ctx2d, video, d.w, d.h, rot);
    }
    function paintRotated(g, video, w, h, rot) {
      g.save();
      g.clearRect(0, 0, w, h);
      if (rot === 90) { g.translate(w, 0); g.rotate(Math.PI / 2); g.drawImage(video, 0, 0, h, w); }
      else if (rot === 180) { g.translate(w, h); g.rotate(Math.PI); g.drawImage(video, 0, 0, w, h); }
      else if (rot === 270) { g.translate(0, h); g.rotate(-Math.PI / 2); g.drawImage(video, 0, 0, h, w); }
      else { g.drawImage(video, 0, 0, w, h); }
      g.restore();
    }

    cancelBtn.addEventListener('click', () => { if (busy) { cancelFlag = true; cleanupProcessing(); finishCancel(); } });
    function finishCancel() {
      busy = false; runBtn.disabled = false; runBtn.textContent = '开始处理'; cancelBtn.disabled = true;
      statusEl.textContent = '已取消';
    }

    runBtn.addEventListener('click', async () => {
      if (busy) return;
      if (!src.videoWidth) { showErr('请先选择可播放的视频文件。'); return; }
      if (typeof window.MediaRecorder === 'undefined') { showErr('当前浏览器不支持 MediaRecorder，无法在本地重录视频。'); return; }
      resetOutput();
      busy = true; cancelFlag = false; runBtn.disabled = true; cancelBtn.disabled = false;
      runBtn.textContent = '处理中…';
      const rot = Number($('#vtRotate', root).value) || 0;
      const speed = Number($('#vtSpeed', root).value) || 1;
      const mute = $('#vtMute', root).checked;
      const d = targetDims();
      canvas.width = d.w; canvas.height = d.h; canvas.hidden = false;
      const g = canvas.getContext('2d');
      const origW = src.videoWidth, origH = src.videoHeight, origDur = src.duration || 0, origSize = (fileEl.files[0] || {}).size || 0;
      statusEl.textContent = '正在准备编码器…';
      try {
        const candidates = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
        const mime = candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
        if (!mime) throw new Error('当前浏览器不支持 WebM 录制。');
        try { src.pause(); } catch (e) {}
        src.preservesPitch = false; src.webkitPreservesPitch = false; src.mozPreservesPitch = false;
        src.playbackRate = speed;
        try { src.currentTime = 0; } catch (e) {}
        await new Promise((resolve) => {
          if (src.readyState >= 2) return resolve();
          const on = () => { src.removeEventListener('loadeddata', on); resolve(); };
          src.addEventListener('loadeddata', on);
          setTimeout(resolve, 1200);
        });
        const canvasStream = canvas.captureStream(30);
        const tracks = canvasStream.getVideoTracks();
        if (!mute) {
          const AC = window.AudioContext || window.webkitAudioContext;
          audioCtx = new AC();
          if (audioCtx.state === 'suspended') { try { await audioCtx.resume(); } catch (e) {} }
          mediaSource = audioCtx.createMediaElementSource(src);
          const dest = audioCtx.createMediaStreamDestination();
          mediaSource.connect(dest);
          const at = dest.stream.getAudioTracks()[0];
          if (at) tracks.push(at);
        } else {
          // ensure input audio does not leak while muted
          src.muted = true;
        }
        stream = new MediaStream(tracks);
        const chunks = [];
        const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 3500000, audioBitsPerSecond: 128000 });
        recorder = rec;
        rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
        const done = new Promise((resolve, reject) => {
          rec.onstop = () => resolve();
          rec.onerror = (e) => reject(new Error('录制失败：' + (e && e.error && e.error.message ? e.error.message : '未知错误')));
        });
        // draw frames continuously
        let frames = 0;
        const drawLoop = () => {
          if (!busy) return;
          if (src.videoWidth) { paintRotated(g, src, d.w, d.h, rot); frames++; }
          if (src.ended || cancelFlag) return;
          rafId = requestAnimationFrame(drawLoop);
        };
        const startWall = performance.now();
        rec.start(250);
        await src.play();
        statusEl.textContent = `正在重录 · ${speed}×${mute ? ' · 静音' : ''}（约 ${fmtTime(origDur / speed)}）`;
        rafId = requestAnimationFrame(drawLoop);
        await new Promise((resolve) => {
          const onEnd = () => { src.removeEventListener('ended', onEnd); resolve(); };
          src.addEventListener('ended', onEnd);
          const timer = setInterval(() => { if (cancelFlag || src.ended) { clearInterval(timer); resolve(); } }, 200);
        });
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
        // paint final frame so tail is not blank
        if (src.videoWidth) paintRotated(g, src, d.w, d.h, rot);
        if (rec.state !== 'inactive') {
          try { rec.requestData(); } catch (e) {}
          rec.stop();
        }
        await done;
        const wall = (performance.now() - startWall) / 1000;
        if (cancelFlag) { finishCancel(); return; }
        const outBlob = new Blob(chunks, { type: 'video/webm' });
        if (!outBlob.size) throw new Error('录制结果为空，请尝试降低分辨率或换一个视频文件。');
        if (outUrl) URL.revokeObjectURL(outUrl);
        outUrl = URL.createObjectURL(outBlob);
        dst.src = outUrl; dst.hidden = false; canvas.hidden = true;
        dlEl.href = outUrl; dlEl.download = ((fileEl.files[0] && fileEl.files[0].name) || 'video').replace(/\.[^.]+$/, '') + '-box.webm';
        resultEl.hidden = false;
        statsEl.hidden = false;
        statsEl.innerHTML = K.statTiles([
          ['输出尺寸', d.w + ' × ' + d.h, '原视频 ' + origW + ' × ' + origH + ' · 旋转 ' + rot + '°'],
          ['速度 / 音轨', speed + '× · ' + (mute ? '静音' : '保留音轨'), '实时重录耗时 ' + fmtTime(wall)],
          ['预计时长', fmtTime(origDur / speed), '原时长 ' + fmtTime(origDur)],
          ['文件大小', K.fmtBytes(outBlob.size), '原文件 ' + K.fmtBytes(origSize) + ' · WebM'],
        ], 0);
        statusEl.textContent = '处理完成，可预览并下载';
        ctx.toast('视频处理完成');
      } catch (e) {
        cleanupProcessing();
        showErr(e && e.message ? e.message : '视频处理失败，请换 Chrome / Edge 与较短视频重试。');
        statusEl.textContent = '处理失败';
      } finally {
        cleanupProcessing();
        busy = false; cancelFlag = false;
        src.muted = false; src.playbackRate = 1;
        if (srcUrl) { try { src.pause(); src.currentTime = 0; } catch (e) {} }
        runBtn.disabled = false; runBtn.textContent = '开始处理'; cancelBtn.disabled = true;
      }
    });

    return function cleanup() {
      cleanupProcessing();
      if (srcUrl) URL.revokeObjectURL(srcUrl);
      if (outUrl) URL.revokeObjectURL(outUrl);
    };
  };
})();