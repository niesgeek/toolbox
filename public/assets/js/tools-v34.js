/* ==========================================================================
   cfi.ccwu.cc — v3.4.0 additions (inspired by toolinone.com/cn audit)
   piano · 虚拟钢琴 (Web Audio)
   fancytext · 花体英文转换
   chart · 图表生成器
   imgwatermark · 图片加水印
   imgcompare · 图片对比
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  function basename(name, fallback) {
    return String(name || fallback || 'image').replace(/\.[^.]+$/, '') || 'image';
  }

  /* ======================================================================
     1. 虚拟钢琴 · Virtual Piano
     ====================================================================== */
  BT.piano = function (root, ctx) {
    const WHITE_OFFSETS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23];
    const BLACK_OFFSETS = [
      [1, 0], [3, 1], [6, 3], [8, 4], [10, 5],
      [13, 7], [15, 8], [18, 10], [20, 11], [22, 12],
    ];
    const KEY_CHARS = {
      0: 'Z', 1: 'S', 2: 'X', 3: 'D', 4: 'C', 5: 'V', 6: 'G', 7: 'B', 8: 'H', 9: 'N', 10: 'J', 11: 'M',
      12: 'Q', 13: '2', 14: 'W', 15: '3', 16: 'E', 17: 'R', 18: '5', 19: 'T', 20: '6', 21: 'Y', 22: '7', 23: 'U',
    };
    const KEY_CODES = {
      KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11,
      KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18, KeyT: 19, Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23,
    };
    const TIMBRES = [
      ['piano', '三角钢琴'],
      ['musicbox', '八音盒'],
      ['synth', '合成器'],
      ['organ', '管风琴'],
    ];
    const PC_SOL = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
    const PC_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const SONGS = {
      scale: { name: '音阶', notes: [0,2,4,5,7,9,11,12].map(n => [n, 1]) },
      thirds: { name: '三度', notes: [0,4,2,5,4,7,5,9,7,11,9,12].map(n => [n, 1]) },
      arp: { name: '琶音', notes: [0,4,7,12,7,4,0].map(n => [n, 1]) },
    };

    root.innerHTML = `
      <div class="panel piano-panel">
        <div class="piano-top">
          <div class="piano-timbres" id="pnTimbre" role="group" aria-label="音色">
            <span class="micro-label">TIMBRE</span>
            ${TIMBRES.map(([id, label], i) => `<button class="chip${i === 0 ? ' is-active' : ''}" type="button" data-timbre="${id}" aria-pressed="${i === 0}">${label}</button>`).join('')}
          </div>
          <div class="piano-tools">
            <button class="btn btn-ghost btn-sm" type="button" id="pnOctDown" aria-label="降低一个八度">◀ 低八度</button>
            <span class="badge" id="pnOctLabel">C4 – B5</span>
            <button class="btn btn-ghost btn-sm" type="button" id="pnOctUp" aria-label="升高一个八度">高八度 ▶</button>
            <label class="switch" for="pnSustain"><input type="checkbox" id="pnSustain"><span class="switch-track" aria-hidden="true"></span><span>延音</span></label>
            <label class="piano-vol" for="pnVol"><span class="micro-label">VOL</span><input type="range" id="pnVol" min="0" max="100" value="72" step="1" aria-label="音量"><span id="pnVolVal">72</span></label>
          </div>
        </div>
        <div class="piano-now">
          <span class="piano-now-dot" aria-hidden="true"></span>
          <strong id="pnNow" aria-live="polite">点击琴键，或用键盘 Z–M / Q–U 开始弹奏</strong>
          <span class="piano-now-meta" id="pnMeta">C4 · Do</span>
        </div>
        <div class="piano-case">
          <div class="piano-brand" aria-hidden="true"><span>BOX</span><i>88</i><span>PIANO</span></div>
          <div class="piano-keys" id="pnKeys"></div>
        </div>
        <div class="piano-foot">
          <div class="piano-demos">
            <span class="micro-label">DEMO</span>
            ${Object.keys(SONGS).map((id) => `<button class="chip" type="button" data-song="${id}">${SONGS[id].name}</button>`).join('')}
            <button class="btn btn-ghost btn-sm" type="button" id="pnStop" disabled>停止示范</button>
          </div>
          <p class="hint">黑键：S D G H J（低八度）· 2 3 5 6 7（高八度）；手机可直接点按琴键。全部音色由 Web Audio 实时合成，不加载任何音频文件。</p>
        </div>
      </div>`;

    const app = $('.piano-panel', root);
    const keysEl = $('#pnKeys', root);
    const nowEl = $('#pnNow', root);
    const metaEl = $('#pnMeta', root);
    const octLabel = $('#pnOctLabel', root);
    const volInput = $('#pnVol', root);
    const volVal = $('#pnVolVal', root);
    const stopBtn = $('#pnStop', root);

    let timbre = 'piano';
    let baseOct = 4;
    let sustainOn = false;
    let volume = 0.72;
    let audio = null;
    let master = null;
    let songRun = 0;
    let songTimers = [];
    let songActive = '';
    let noteCount = 0;
    const voices = new Map();
    const sustained = new Set();
    const pointerNotes = new Map();
    const heldCodes = new Set();

    function midiName(midi) {
      const pc = ((midi % 12) + 12) % 12;
      return PC_NAMES[pc] + (Math.floor(midi / 12) - 1);
    }

    function ensureAudio() {
      if (!audio) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { audio = new AC(); } catch (e) { return null; }
        master = audio.createGain();
        master.gain.value = volume;
        master.connect(audio.destination);
      }
      if (audio.state === 'suspended') { audio.resume().catch(() => {}); }
      return audio;
    }

    function buildKeys() {
      keysEl.innerHTML =
        WHITE_OFFSETS.map((off) => {
          const midi = 60 + off;
          const name = midiName(midi);
          return `<button type="button" class="piano-key piano-white" data-off="${off}" data-midi="${midi}" aria-label="${name} ${PC_SOL[off % 12]}">` +
            `<span class="piano-key-kbd">${KEY_CHARS[off]}</span><span class="piano-key-note">${name}</span></button>`;
        }).join('') +
        BLACK_OFFSETS.map(([off, wi]) => {
          const midi = 60 + off;
          const name = midiName(midi);
          return `<button type="button" class="piano-key piano-black" data-off="${off}" data-midi="${midi}" style="left:${((wi + 1) / 14 * 100).toFixed(3)}%" aria-label="${name} ${PC_SOL[off % 12]}">` +
            `<span class="piano-key-kbd">${KEY_CHARS[off]}</span></button>`;
        }).join('');
    }

    function makeVoice(midi) {
      const c = ensureAudio();
      if (!c) return null;
      const t = c.currentTime;
      const f = 440 * Math.pow(2, (midi - 69) / 12);
      const env = c.createGain();
      env.gain.value = 0.0001;
      env.connect(master);
      const oscs = [];
      const extras = [];
      let peak = 0.55;
      let release = 0.32;
      let naturalDecay = null;

      function osc(type, freq, level, detune) {
        const o = c.createOscillator();
        o.type = type;
        o.frequency.value = freq;
        if (detune) o.detune.value = detune;
        const g = c.createGain();
        g.gain.value = level;
        o.connect(g);
        oscs.push(o);
        extras.push(g);
        return { o, g };
      }

      if (timbre === 'piano') {
        peak = 0.5; release = 0.34;
        const a = osc('triangle', f, 0.55, -3);
        const b = osc('sine', f * 2, 0.16, 2);
        const d = osc('sine', f * 3, 0.07);
        a.g.connect(env); b.g.connect(env); d.g.connect(env);
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(peak, t + 0.008);
        env.gain.exponentialRampToValueAtTime(0.15, t + 0.5);
        naturalDecay = { end: 2.6, floor: 0.07 };
      } else if (timbre === 'musicbox') {
        peak = 0.56; release = 0.28;
        const a = osc('sine', f, 0.62);
        const b = osc('sine', f * 2.01, 0.2);
        const d = osc('triangle', f * 4.02, 0.06);
        a.g.connect(env); b.g.connect(env); d.g.connect(env);
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(peak, t + 0.002);
        env.gain.exponentialRampToValueAtTime(0.22, t + 0.16);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
        naturalDecay = { end: 1.5, floor: 0.0001 };
      } else if (timbre === 'synth') {
        peak = 0.36; release = 0.22;
        const filter = c.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1500, t);
        filter.frequency.exponentialRampToValueAtTime(760, t + 0.7);
        filter.Q.value = 2.2;
        filter.connect(env);
        const a = osc('sawtooth', f, 0.24, 5);
        const b = osc('sawtooth', f, 0.24, -5);
        const d = osc('triangle', f * 0.5, 0.1);
        a.g.connect(filter); b.g.connect(filter); d.g.connect(filter);
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(peak, t + 0.016);
        env.gain.exponentialRampToValueAtTime(0.24, t + 0.32);
      } else {
        peak = 0.48; release = 0.14;
        const a = osc('sine', f, 0.36);
        const b = osc('sine', f * 2, 0.21);
        const d = osc('sine', f * 3, 0.13);
        const e = osc('sine', f * 4, 0.08);
        a.g.connect(env); b.g.connect(env); d.g.connect(env); e.g.connect(env);
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(peak, t + 0.02);
        env.gain.setValueAtTime(peak, t + 0.4);
      }

      if (naturalDecay) {
        env.gain.exponentialRampToValueAtTime(Math.max(naturalDecay.floor, 0.0001), t + naturalDecay.end);
      }
      const now = c.currentTime;
      oscs.forEach((o) => {
        try { o.start(now); } catch (e) {}
        try { o.stop(now + 6); } catch (e) {}
      });
      const voice = { midi, env, oscs, release, startedAt: now };
      voices.set(midi, voice);
      return voice;
    }

    function releaseVoice(midi, fast) {
      const v = voices.get(midi);
      if (!v) return;
      voices.delete(midi);
      sustained.delete(midi);
      const c = audio;
      if (!c) return;
      const now = c.currentTime;
      const rel = fast ? Math.min(0.08, v.release) : v.release;
      try {
        if (typeof v.env.gain.cancelAndHoldAtTime === 'function') v.env.gain.cancelAndHoldAtTime(now);
        else { const cur = Math.max(v.env.gain.value, 0.0001); v.env.gain.cancelScheduledValues(now); v.env.gain.setValueAtTime(cur, now); }
        v.env.gain.exponentialRampToValueAtTime(0.0001, now + rel + 0.02);
      } catch (e) {}
      v.oscs.forEach((o) => { try { o.stop(now + rel + 0.06); } catch (e) {} });
    }

    function stopAll(fast) {
      Array.from(voices.keys()).forEach((m) => releaseVoice(m, fast !== false));
      sustained.clear();
    }

    function noteOn(midi, source, opts) {
      if (!ensureAudio()) {
        nowEl.textContent = '当前浏览器不支持 Web Audio，无法发声';
        return;
      }
      const isRetrigger = voices.has(midi);
      if (isRetrigger) releaseVoice(midi, true);
      sustained.delete(midi);
      if (voices.size >= 18) {
        const oldest = Array.from(voices.values()).sort((a, b) => a.startedAt - b.startedAt)[0];
        if (oldest) releaseVoice(oldest.midi, true);
      }
      makeVoice(midi);
      noteCount++;
      app.dataset.last = String(midi);
      app.dataset.notes = String(noteCount);
      const pc = ((midi % 12) + 12) % 12;
      nowEl.textContent = '正在发声：' + midiName(midi) + ' · ' + PC_SOL[pc];
      metaEl.textContent = midiName(midi) + ' · ' + PC_SOL[pc];
      const el = keyElForMidi(midi);
      if (el) el.classList.add('is-down');
      if (source === 'song') {
        // demo keys fade out automatically
      }
    }

    function noteOff(midi, force) {
      const el = keyElForMidi(midi);
      if (el) el.classList.remove('is-down');
      if (!voices.has(midi)) return;
      if (sustainOn && !force) { sustained.add(midi); return; }
      releaseVoice(midi, false);
    }

    function keyElForMidi(midi) {
      const off = midi - (60 + (baseOct - 4) * 12);
      if (off < 0 || off > 23) return null;
      return keysEl.querySelector(`.piano-key[data-off="${off}"]`);
    }

    function setBase(next) {
      baseOct = Math.max(2, Math.min(6, next));
      app.dataset.base = String(baseOct);
      octLabel.textContent = 'C' + baseOct + ' – B' + (baseOct + 1);
      keysEl.querySelectorAll('.piano-key').forEach((k) => {
        const off = Number(k.dataset.off);
        const midi = 60 + (baseOct - 4) * 12 + off;
        const pc = ((midi % 12) + 12) % 12;
        k.dataset.midi = String(midi);
        const name = midiName(midi);
        k.setAttribute('aria-label', name + ' ' + PC_SOL[pc]);
        const noteSpan = k.querySelector('.piano-key-note');
        if (noteSpan) noteSpan.textContent = name;
      });
      stopAll(false);
    }

    function stopSong() {
      songRun++;
      songTimers.forEach((id) => clearTimeout(id));
      songTimers = [];
      if (songActive) {
        const chip = root.querySelector(`[data-song="${songActive}"]`);
        if (chip) chip.classList.remove('is-playing');
        songActive = '';
      }
      stopBtn.disabled = true;
      keysEl.querySelectorAll('.piano-key.is-down').forEach((k) => k.classList.remove('is-down'));
    }

    function playSong(id) {
      const song = SONGS[id];
      if (!song) return;
      stopSong();
      if (!ensureAudio()) { nowEl.textContent = '当前浏览器不支持 Web Audio'; return; }
      songActive = id;
      const run = songRun;
      const chip = root.querySelector(`[data-song="${id}"]`);
      if (chip) chip.classList.add('is-playing');
      stopBtn.disabled = false;
      nowEl.textContent = '练习：' + song.name + '（按任意琴键可继续弹奏）';
      metaEl.textContent = song.name;
      let at = 60;
      const unit = 265;
      song.notes.forEach(([off, beats]) => {
        const midi = 60 + off;
        const dur = beats * unit;
        songTimers.push(setTimeout(() => {
          if (run !== songRun || !document.body.contains(root)) return;
          noteOn(midi, 'song');
          const el = keyElForMidi(midi);
          if (el) el.classList.add('is-down');
          songTimers.push(setTimeout(() => {
            if (run !== songRun || !document.body.contains(root)) return;
            noteOff(midi, true);
          }, Math.max(90, dur * 0.82)));
        }, at));
        at += dur;
      });
      songTimers.push(setTimeout(() => {
        if (run !== songRun || !document.body.contains(root)) return;
        songActive = '';
        if (chip) chip.classList.remove('is-playing');
        stopBtn.disabled = true;
        nowEl.textContent = '示范结束 · 接着弹点什么吧';
      }, at + 120));
    }

    function pressKey(off, source) {
      const midi = 60 + (baseOct - 4) * 12 + off;
      noteOn(midi, source);
    }

    function releaseKey(off, source, force) {
      const midi = 60 + (baseOct - 4) * 12 + off;
      noteOff(midi, force);
    }

    /* pointer (mouse + multi-touch) */
    function onPointerDown(e) {
      const key = e.target instanceof Element ? e.target.closest('.piano-key') : null;
      if (!key || !keysEl.contains(key)) return;
      if (e.button != null && e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      const off = Number(key.dataset.off);
      pointerNotes.set(e.pointerId, off);
      pressKey(off, 'pointer');
      try { key.setPointerCapture(e.pointerId); } catch (err) {}
    }
    function onPointerEnd(e) {
      if (!pointerNotes.has(e.pointerId)) return;
      const off = pointerNotes.get(e.pointerId);
      pointerNotes.delete(e.pointerId);
      releaseKey(off, 'pointer', false);
    }
    keysEl.addEventListener('pointerdown', onPointerDown);
    keysEl.addEventListener('pointerup', onPointerEnd);
    keysEl.addEventListener('pointercancel', onPointerEnd);
    keysEl.addEventListener('lostpointercapture', (e) => {
      if (pointerNotes.has(e.pointerId)) onPointerEnd(e);
    });

    /* computer keyboard */
    function isTypingTarget(el) {
      if (!(el instanceof Element)) return false;
      return !!el.closest('input, textarea, select, [contenteditable="true"]');
    }
    function onKeyDown(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        const focused = document.activeElement;
        if (focused instanceof HTMLElement && focused.classList.contains('piano-key') && keysEl.contains(focused)) {
          e.preventDefault();
          if (!e.repeat) {
            const off = Number(focused.dataset.off);
            heldCodes.add('focus-' + off);
            pressKey(off, 'focus');
          }
          return;
        }
      }
      const off = KEY_CODES[e.code];
      if (off == null) return;
      e.preventDefault();
      if (e.repeat || heldCodes.has(e.code)) return;
      heldCodes.add(e.code);
      pressKey(off, 'keyboard');
    }
    function onKeyUp(e) {
      const off = KEY_CODES[e.code];
      if (off != null) {
        if (heldCodes.has(e.code)) {
          heldCodes.delete(e.code);
          releaseKey(off, 'keyboard', false);
        }
        return;
      }
      if (e.code === 'Enter' || e.code === 'Space') {
        const focused = document.activeElement;
        if (focused instanceof HTMLElement && focused.classList.contains('piano-key') && keysEl.contains(focused)) {
          const off = Number(focused.dataset.off);
          if (heldCodes.has('focus-' + off)) {
            heldCodes.delete('focus-' + off);
            releaseKey(off, 'keyboard', false);
          }
        }
      }
    }
    function onBlur() {
      heldCodes.forEach((code) => {
        if (code.startsWith('focus-')) return;
        const off = KEY_CODES[code];
        if (off != null) releaseKey(off, 'keyboard', false);
      });
      heldCodes.clear();
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    root.querySelector('#pnTimbre').addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-timbre]') : null;
      if (!btn) return;
      timbre = btn.dataset.timbre;
      app.dataset.timbre = timbre;
      root.querySelectorAll('#pnTimbre [data-timbre]').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      stopAll(false);
      const label = (TIMBRES.find((t) => t[0] === timbre) || ['', ''])[1];
      nowEl.textContent = '音色已切换为「' + label + '」';
    });

    root.querySelector('#pnOctDown').addEventListener('click', () => setBase(baseOct - 1));
    root.querySelector('#pnOctUp').addEventListener('click', () => setBase(baseOct + 1));
    $('#pnSustain', root).addEventListener('change', (e) => {
      sustainOn = e.target.checked;
      app.classList.toggle('is-sustain', sustainOn);
      if (!sustainOn) {
        Array.from(sustained).forEach((m) => releaseVoice(m, false));
        sustained.clear();
      }
    });
    volInput.addEventListener('input', () => {
      const v = Math.max(0, Math.min(100, Number(volInput.value) || 0));
      volume = (v / 100) * 0.9;
      volVal.textContent = String(v);
      if (master) master.gain.value = volume;
      if (v === 0) { stopAll(true); nowEl.textContent = '音量已静音'; }
    });
    root.querySelector('.piano-demos').addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-song]') : null;
      if (chip) { playSong(chip.dataset.song); return; }
      if (e.target instanceof Element && e.target.closest('#pnStop')) {
        stopSong();
        stopAll(true);
        nowEl.textContent = '已停止示范';
      }
    });

    buildKeys();
    setBase(4);
    app.dataset.timbre = 'piano';
    app.dataset.notes = '0';

    return function cleanup() {
      stopSong();
      stopAll(true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      if (audio && audio.state !== 'closed') { try { audio.close(); } catch (e) {} }
      audio = null;
    };
  };

  /* ======================================================================
     2. 花体英文转换 · Fancy Text Generator
     ====================================================================== */
  BT.fancytext = function (root, ctx) {
    function rangeMap(up, low, overU, overL) {
      const m = {};
      for (let i = 0; i < 26; i++) {
        const U = String.fromCharCode(65 + i), Lc = String.fromCharCode(97 + i);
        m[U] = (overU && overU[U]) || String.fromCodePoint(up + i);
        m[Lc] = (overL && overL[Lc]) || String.fromCodePoint(low + i);
      }
      return m;
    }
    function addDigits(map, start) {
      for (let i = 0; i < 10; i++) map[String(i)] = String.fromCodePoint(start + i);
      return map;
    }
    function mapStyle(map) {
      return (text) => Array.from(text, (ch) => map[ch] || ch).join('');
    }
    function fromEntries(entries) {
      const m = {};
      Object.keys(entries).forEach((k) => { m[k] = entries[k]; });
      return m;
    }
    function combining(mark, skipSpace) {
      return (text) => Array.from(text, (ch) => (ch === '\n' ? ch : (skipSpace && ch === ' ' ? ch : ch + mark))).join('');
    }

    const M = {};
    M.bold = addDigits(rangeMap(0x1D400, 0x1D41A), 0x1D7CE);
    M.italic = rangeMap(0x1D434, 0x1D44E, null, { h: '\u210E' });
    M.boldItalic = rangeMap(0x1D468, 0x1D482);
    M.sansBold = addDigits(rangeMap(0x1D5D4, 0x1D5EE), 0x1D7E2);
    M.sansItalic = rangeMap(0x1D608, 0x1D622);
    M.sansBoldItalic = rangeMap(0x1D63C, 0x1D656);
    M.mono = addDigits(rangeMap(0x1D670, 0x1D68A), 0x1D7F6);
    M.script = rangeMap(0x1D49C, 0x1D4B6,
      { B: '\u212C', E: '\u2130', F: '\u2131', H: '\u210B', I: '\u2110', L: '\u2112', M: '\u2133', R: '\u211B' },
      { e: '\u212F', g: '\u210A', o: '\u2134' });
    M.boldScript = rangeMap(0x1D4D0, 0x1D4EA);
    M.fraktur = rangeMap(0x1D504, 0x1D51E,
      { C: '\u212D', H: '\u210C', I: '\u2111', R: '\u211C', Z: '\u2128' });
    M.boldFraktur = rangeMap(0x1D56C, 0x1D586);
    M.doubleStruck = addDigits(rangeMap(0x1D538, 0x1D552,
      { C: '\u2102', H: '\u210D', N: '\u2115', P: '\u2119', Q: '\u211A', R: '\u211D', Z: '\u2124' }), 0x1D7D8);

    const circled = {};
    for (let i = 0; i < 26; i++) {
      circled[String.fromCharCode(65 + i)] = String.fromCodePoint(0x24B6 + i);
      circled[String.fromCharCode(97 + i)] = String.fromCodePoint(0x24D0 + i);
    }
    circled['0'] = '\u24EA';
    for (let i = 1; i <= 9; i++) circled[String(i)] = String.fromCodePoint(0x2460 + i - 1);
    M.circled = circled;

    const negCircled = {};
    for (let i = 0; i < 26; i++) {
      const glyph = String.fromCodePoint(0x1F150 + i);
      negCircled[String.fromCharCode(65 + i)] = glyph;
      negCircled[String.fromCharCode(97 + i)] = glyph;
    }
    negCircled['0'] = '\u24FF';
    for (let i = 1; i <= 9; i++) negCircled[String(i)] = String.fromCodePoint(0x2776 + i - 1);
    M.negCircled = negCircled;

    const squared = {};
    for (let i = 0; i < 26; i++) {
      const glyph = String.fromCodePoint(0x1F130 + i);
      squared[String.fromCharCode(65 + i)] = glyph;
      squared[String.fromCharCode(97 + i)] = glyph;
    }
    M.squared = squared;

    const parenthed = {};
    for (let i = 0; i < 26; i++) {
      const glyph = String.fromCodePoint(0x249C + i);
      parenthed[String.fromCharCode(65 + i)] = glyph;
      parenthed[String.fromCharCode(97 + i)] = glyph;
    }
    M.parenthed = parenthed;

    M.fullwidth = (text) => Array.from(text, (ch) => {
      const c = ch.codePointAt(0);
      if (ch === ' ') return '\u3000';
      if (c >= 0x21 && c <= 0x7E) return String.fromCodePoint(c + 0xFEE0);
      return ch;
    }).join('');

    M.smallCaps = fromEntries({
      a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ',
      n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ',
    });
    ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'].forEach((u) => {
      M.smallCaps[u] = M.smallCaps[u.toLowerCase()];
    });

    const sup = {
      a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ',
      n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', q: 'q', r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ',
      0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹',
      '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾',
    };
    const sub = {
      a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ',
      t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ',
      0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉',
      '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
    };
    ['sup', 'sub'].forEach((key) => {
      const src = key === 'sup' ? sup : sub;
      const m = {};
      Object.keys(src).forEach((k) => {
        m[k] = src[k];
        if (/[a-z]/.test(k)) m[k.toUpperCase()] = src[k];
      });
      M[key] = m;
    });

    const upside = {
      a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'ʃ', m: 'ɯ',
      n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z',
      0: '0', 1: 'Ɩ', 2: 'ᄅ', 3: 'Ɛ', 4: 'ㄣ', 5: 'ϛ', 6: '9', 7: 'ㄥ', 8: '8', 9: '6',
      '.': '˙', ',': "'", '?': '¿', '!': '¡', "'": ',', '"': '„', '(': ')', ')': '(', '[': ']', ']': '[',
      '{': '}', '}': '{', '<': '>', '>': '<', '&': '⅋', '_': '‾',
    };
    ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'].forEach((u) => {
      upside[u] = upside[u.toLowerCase()];
    });
    M.upside = (text) => Array.from(text, (ch) => upside[ch] || ch).reverse().join('');

    const marks = ['\u0300', '\u0301', '\u0308', '\u0304', '\u0336', '\u0337', '\u0303', '\u0311', '\u030F', '\u0316', '\u0317', '\u0330'];

    const STYLES = [
      { id: 'bold', name: '粗体衬线', fn: mapStyle(M.bold) },
      { id: 'italic', name: '斜体衬线', fn: mapStyle(M.italic) },
      { id: 'boldItalic', name: '粗斜衬线', fn: mapStyle(M.boldItalic) },
      { id: 'sansBold', name: '无衬线粗体', fn: mapStyle(M.sansBold) },
      { id: 'sansItalic', name: '无衬线斜体', fn: mapStyle(M.sansItalic) },
      { id: 'sansBoldItalic', name: '无衬线粗斜', fn: mapStyle(M.sansBoldItalic) },
      { id: 'mono', name: '等宽字体', fn: mapStyle(M.mono) },
      { id: 'script', name: '手写花体', fn: mapStyle(M.script) },
      { id: 'boldScript', name: '粗手写花体', fn: mapStyle(M.boldScript) },
      { id: 'fraktur', name: '哥特体', fn: mapStyle(M.fraktur) },
      { id: 'boldFraktur', name: '粗哥特体', fn: mapStyle(M.boldFraktur) },
      { id: 'doubleStruck', name: '双线黑板', fn: mapStyle(M.doubleStruck) },
      { id: 'circled', name: '圆圈字母', fn: mapStyle(M.circled) },
      { id: 'negCircled', name: '实心圆字母', fn: mapStyle(M.negCircled) },
      { id: 'squared', name: '方框字母', fn: mapStyle(M.squared) },
      { id: 'parenthed', name: '括号小写', fn: mapStyle(M.parenthed) },
      { id: 'fullwidth', name: '全角字符', fn: M.fullwidth },
      { id: 'smallCaps', name: '小型大写', fn: mapStyle(M.smallCaps) },
      { id: 'sup', name: '上标文字', fn: mapStyle(M.sup) },
      { id: 'sub', name: '下标文字', fn: mapStyle(M.sub) },
      { id: 'upside', name: '倒置翻转', fn: M.upside },
      { id: 'strike', name: '删除线', fn: combining('\u0336', false) },
      { id: 'slash', name: '斜线穿过', fn: combining('\u0337', false) },
      { id: 'underline', name: '下划线', fn: combining('\u0332', true) },
      { id: 'glitch', name: '故障风（轻度）', fn: (text) => Array.from(text, (ch, i) => {
        if (ch === ' ' || ch === '\n' || ch === '\t') return ch;
        const c = ch.codePointAt(0) || 1;
        const a = marks[(c * 7 + i * 3) % marks.length];
        const b = marks[(c * 11 + i * 5 + 4) % marks.length];
        return ch + a + b;
      }).join('') },
    ];

    root.innerHTML = `
      <div class="panel ft-panel">
        <div class="field">
          <label class="field-label" for="ftIn">输入英文或数字 <span>中文、Emoji 与标点会原样保留</span></label>
          <input class="input input-mono ft-input" id="ftIn" type="text" value="Hello 2026" maxlength="200" placeholder="输入要变换的文字，例如 Hello 2026" spellcheck="false" autocomplete="off">
        </div>
        <div class="chip-row">
          <span class="micro-label">FILL</span>
          <button class="chip" type="button" data-ft-sample="Hello 2026">Hello 2026</button>
          <button class="chip" type="button" data-ft-sample="cfi.ccwu.cc">cfi.ccwu.cc</button>
          <button class="chip" type="button" data-ft-sample="I love you">I love you</button>
          <button class="chip" type="button" data-ft-sample="Good Luck">Good Luck</button>
        </div>
        <div class="ft-grid" id="ftGrid">
          ${STYLES.map((s) => `
            <div class="ft-card" data-ft-card="${s.id}">
              <div class="ft-card-head">
                <span class="ft-style-name">${esc(s.name)}</span>
                <button class="btn btn-ghost btn-sm ft-copy" type="button" data-ft-copy="${s.id}">复制</button>
              </div>
              <div class="ft-out" data-ft-out="${s.id}"></div>
            </div>`).join('')}
        </div>
        <p class="hint">输出使用 Unicode 特殊字符，可直接粘贴到微信、微博、小红书、游戏昵称与个性签名；部分平台或字体可能显示为方框，属于对方字体不支持。</p>
      </div>`;

    const input = $('#ftIn', root);
    const map = {};
    STYLES.forEach((s) => { map[s.id] = s; });
    const outs = {};
    root.querySelectorAll('[data-ft-out]').forEach((el) => { outs[el.dataset.ftOut] = el; });
    const copyBtns = {};
    root.querySelectorAll('[data-ft-copy]').forEach((el) => { copyBtns[el.dataset.ftCopy] = el; });

    function update() {
      const text = input.value;
      const empty = !text.length;
      STYLES.forEach((s) => {
        const out = outs[s.id];
        if (empty) {
          out.textContent = '输入文字后实时变换';
          out.classList.add('is-empty');
        } else {
          out.textContent = s.fn(text);
          out.classList.remove('is-empty');
        }
        copyBtns[s.id].disabled = empty;
      });
    }

    input.addEventListener('input', update);
    root.querySelector('.ft-panel').addEventListener('click', (e) => {
      const sample = e.target instanceof Element ? e.target.closest('[data-ft-sample]') : null;
      if (sample) {
        input.value = sample.dataset.ftSample;
        update();
        input.focus();
        return;
      }
      const copy = e.target instanceof Element ? e.target.closest('[data-ft-copy]') : null;
      if (!copy) return;
      const style = map[copy.dataset.ftCopy];
      if (!style || !input.value.length) return;
      ctx.copy(style.fn(input.value), '已复制「' + style.name + '」');
    });

    update();
  };

  /* ======================================================================
     3. 图表生成器 · Chart Maker (SVG)
     ====================================================================== */
  BT.chart = function (root, ctx) {
    const W = 760, H = 460;
    const FONT = "Arial, 'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif";
    const INK = '#14170F', MUTED = '#687060', GRID = '#DDE1D2', PAPER = '#FFFFFF';
    const PALETTES = {
      acid: ['#D4FF33', '#14170F', '#7E9720', '#9AA58F', '#5E6B2C', '#C2D46A', '#3F4A1C', '#E3EE9E'],
      vivid: ['#FF6B4A', '#2D7FF9', '#FFC53D', '#22C55E', '#9B5DE5', '#00B8D9', '#F15BB5', '#6B7280'],
      ocean: ['#0EA5E9', '#0369A1', '#38BDF8', '#14B8A6', '#6366F1', '#0F172A', '#7DD3FC', '#115E59'],
      warm: ['#F97316', '#EA580C', '#FACC15', '#84CC16', '#DC2626', '#7C2D12', '#FB923C', '#A3E635'],
      pastel: ['#F4A7B9', '#A7C7E7', '#B5E48C', '#FFD6A5', '#CDB4DB', '#9AD1D4', '#FBC4AB', '#B8C0FF'],
      mono: ['#14170F', '#3F4633', '#6B7355', '#979F7C', '#C3C9A9', '#E8EBCF', '#535B3D', '#D6DBBF'],
    };
    const TYPES = [
      ['bar', '柱状图'], ['hbar', '条形图'], ['line', '折线图'], ['area', '面积图'],
      ['pie', '饼图'], ['donut', '环形图'], ['scatter', '散点图'], ['radar', '雷达图'], ['funnel', '漏斗图'],
    ];
    const SAMPLE_TITLE = '示例：季度营收（万元）';
    const SAMPLE_DATA = ['季度,直营,经销,线上', 'Q1,128,86,54', 'Q2,156,92,73', 'Q3,171,104,96', 'Q4,204,118,132'].join('\n');

    root.innerHTML = `
      <div class="panel chart-panel">
        <div class="chart-layout">
          <div class="chart-form">
            <div class="field">
              <label class="field-label" for="chTitle">图表标题</label>
              <input class="input" id="chTitle" type="text" maxlength="60" value="${esc(SAMPLE_TITLE)}" placeholder="输入图表标题（可留空）" autocomplete="off">
            </div>
            <div class="field">
              <span class="field-label">图表类型</span>
              <div class="chart-types" id="chTypes" role="group" aria-label="图表类型">
                ${TYPES.map(([id, label], i) => `<button class="chip${i === 0 ? ' is-active' : ''}" type="button" data-type="${id}" aria-pressed="${i === 0}">${label}</button>`).join('')}
              </div>
            </div>
            <div class="chart-opts">
              <label class="switch" for="chStack" id="chStackWrap" hidden><input type="checkbox" id="chStack"><span class="switch-track" aria-hidden="true"></span><span>堆叠显示</span></label>
              <label class="switch" for="chValues"><input type="checkbox" id="chValues" checked><span class="switch-track" aria-hidden="true"></span><span>显示数值</span></label>
              <label class="switch" for="chLegend"><input type="checkbox" id="chLegend" checked><span class="switch-track" aria-hidden="true"></span><span>显示图例</span></label>
              <label class="switch" for="chGrid"><input type="checkbox" id="chGrid" checked><span class="switch-track" aria-hidden="true"></span><span>网格线</span></label>
              <div class="field opt-field chart-palette-field">
                <label class="field-label" for="chPalette">配色</label>
                <select class="select select-sm" id="chPalette">
                  <option value="acid" selected>酸性绿</option>
                  <option value="vivid">明快</option>
                  <option value="ocean">海洋</option>
                  <option value="warm">暖色</option>
                  <option value="pastel">柔和</option>
                  <option value="mono">黑白</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label class="field-label" for="chData">数据 <span>每行一条：类别, 数值1, 数值2 …（逗号或 Tab 分隔）</span></label>
              <textarea class="textarea textarea-mono chart-data" id="chData" spellcheck="false">${esc(SAMPLE_DATA)}</textarea>
              <span class="field-hint" id="chDataHint">示例数据，可直接替换；第一行填系列名（全为数字时会自动当作数据）。</span>
            </div>
            <div class="chart-form-actions">
              <button class="btn btn-ghost btn-sm" type="button" id="chSample">恢复示例</button>
              <button class="btn btn-ghost btn-sm" type="button" id="chClear">清空数据</button>
            </div>
          </div>
          <div class="chart-preview">
            <div class="chart-stage" id="chStage" aria-live="polite"></div>
            <div class="chart-meta" id="chMeta"></div>
            <div class="chart-actions">
              <button class="btn btn-primary btn-sm" type="button" id="chSvg" disabled>下载 SVG</button>
              <button class="btn btn-ghost btn-sm" type="button" id="chPng" disabled>下载 PNG（2×）</button>
              <span class="hint" id="chHint">纯本地 SVG 绘制，导出后可直接用于报告、PPT 与网页。</span>
            </div>
          </div>
        </div>
      </div>`;

    const titleIn = $('#chTitle', root), dataIn = $('#chData', root), typesEl = $('#chTypes', root);
    const stackWrap = $('#chStackWrap', root), stackIn = $('#chStack', root), valuesIn = $('#chValues', root);
    const legendIn = $('#chLegend', root), gridIn = $('#chGrid', root), paletteIn = $('#chPalette', root);
    const stage = $('#chStage', root), metaEl = $('#chMeta', root), hintEl = $('#chHint', root);
    const btnSvg = $('#chSvg', root), btnPng = $('#chPng', root);
    let type = 'bar';
    let currentSvg = '';
    let currentInfo = '';

    function clip(s, n) {
      const arr = Array.from(String(s == null ? '' : s));
      return arr.length > n ? arr.slice(0, n - 1).join('') + '…' : arr.join('');
    }
    function fmt(v) {
      const n = Number(v) || 0;
      if (Math.abs(n) >= 1000000) return (n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1) + 'M';
      if (Math.abs(n) >= 10000) return (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1) + 'k';
      return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
    }
    function estW(s, fs) {
      let w = 0;
      for (const ch of String(s)) w += /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/.test(ch) ? fs : fs * 0.56;
      return w;
    }
    function lum(hex) {
      const h = String(hex).replace('#', '');
      if (h.length !== 6) return 1;
      const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
      return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    }
    function contrastText(bg) { return lum(bg) > 0.62 ? INK : '#FFFFFF'; }
    function txt(x, y, s, o) {
      o = o || {};
      return `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-size="${o.size || 11.5}" font-weight="${o.weight || 400}" fill="${o.fill || INK}" text-anchor="${o.anchor || 'start'}"${o.opacity ? ` opacity="${o.opacity}"` : ''} font-family="${FONT}">${esc(s)}</text>`;
    }
    function line(x1, y1, x2, y2, stroke, width, dash) {
      return `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${stroke}" stroke-width="${width || 1}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
    }
    function rect(x, y, w, h, fill, extra) {
      return `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${Math.max(0, w).toFixed(2)}" height="${Math.max(0, h).toFixed(2)}" fill="${fill}"${extra || ''}/>`;
    }
    function niceMax(v) {
      if (!(v > 0)) return 1;
      const exp = Math.floor(Math.log10(v));
      const f = v / Math.pow(10, exp);
      let nf = 10;
      if (f <= 1) nf = 1; else if (f <= 2) nf = 2; else if (f <= 2.5) nf = 2.5; else if (f <= 5) nf = 5;
      return nf * Math.pow(10, exp);
    }
    function parsePayload(raw) {
      const lines = String(raw || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (!lines.length) return { error: '还没有数据，请先在左侧粘贴或输入数据。' };
      if (lines.length < 2) return { error: '至少需要两行：第一行可写系列名，下面至少一行数据。' };
      if (lines.length > 61) return { error: '数据最多支持 60 行，请精简后再试。' };
      const splitLine = (l) => l.split(/[\t,，]/).map((s) => s.trim());
      const cells = lines.map(splitLine);
      const first = cells[0];
      if (first.length < 2) return { error: '每行至少需要两列：类别 + 至少一个数值。' };
      const num = (s) => {
        if (s == null) return NaN;
        const t = String(s).replace(/[,\s%¥￥$]/g, '');
        if (t === '') return NaN;
        const n = Number(t);
        return Number.isFinite(n) ? n : NaN;
      };
      const firstDataLike = first.slice(1).some((v) => v !== '' && Number.isFinite(num(v))) && first.slice(1).every((v) => v === '' || Number.isFinite(num(v)));
      let header = null;
      let dataCells = cells;
      if (!firstDataLike) { header = first; dataCells = cells.slice(1); }
      if (dataCells.length < 1) return { error: '至少需要一行数据（类别 + 数值）。' };
      let seriesCount = Math.max(...dataCells.map((r) => r.length)) - 1;
      if (seriesCount < 1) return { error: '没有找到数值列，请用逗号或 Tab 分隔类别与数值。' };
      if (seriesCount > 8) return { error: '最多支持 8 个系列，请减少数值列。' };
      const seriesNames = [];
      for (let j = 0; j < seriesCount; j++) {
        const h = header && header[j + 1] ? String(header[j + 1]) : '';
        seriesNames.push(h || ('系列 ' + (j + 1)));
      }
      const rows = [];
      for (let i = 0; i < dataCells.length; i++) {
        const r = dataCells[i];
        if (!r.length) continue;
        const vals = [];
        let hasNum = false;
        for (let j = 0; j < seriesCount; j++) {
          const n = num(r[j + 1]);
          if (Number.isFinite(n)) hasNum = true;
          vals.push(Number.isFinite(n) ? n : 0);
        }
        if (!hasNum) continue;
        rows.push({ label: r[0] !== '' && r[0] != null ? r[0] : ('项目 ' + (rows.length + 1)), values: vals });
      }
      if (!rows.length) return { error: '没有解析到数值，请检查数据格式（类别, 数值1, 数值2 …）。' };
      return { header, seriesCount, seriesNames, rows };
    }

    function headerAndLegend(svg, title, legendItems, showLegend, palette) {
      let y = 32;
      if (title) { svg.push(txt(28, y, title, { size: 19, weight: 700 })); y = 58; } else { y = 26; }
      let legendBottom = 0;
      if (showLegend && legendItems && legendItems.length > 1) {
        let x = 28;
        const lineH = 21;
        legendItems.forEach((it) => {
          const label = clip(it.label, 10);
          const w = 13 + 6 + estW(label, 11.5) + 18;
          if (x + w > W - 24 && x > 28) { x = 28; y += lineH; }
          svg.push(rect(x, y - 9, 11, 11, it.color, ` stroke="${INK}" stroke-width="0.8"`));
          svg.push(txt(x + 16, y, label, { size: 11.5, fill: INK }));
          x += w;
        });
        legendBottom = y + 12;
      }
      return legendBottom ? legendBottom + 8 : (title ? 70 : 40);
    }

    function render() {
      const title = titleIn.value.trim();
      const parsed = parsePayload(dataIn.value);
      stackWrap.hidden = !(type === 'bar' || type === 'hbar');
      if (parsed.error) {
        currentSvg = ''; currentInfo = '';
        stage.innerHTML = `<div class="chart-empty"><strong>暂时画不出来</strong><span>${esc(parsed.error)}</span></div>`;
        metaEl.innerHTML = '';
        btnSvg.disabled = true; btnPng.disabled = true;
        return;
      }
      const rows = parsed.rows, seriesCount = parsed.seriesCount, names = parsed.seriesNames;
      const palette = PALETTES[paletteIn.value] || PALETTES.acid;
      const showValues = valuesIn.checked, showLegend = legendIn.checked, showGrid = gridIn.checked;
      const stacked = stackIn.checked && (type === 'bar' || type === 'hbar');
      const svg = [];
      let legendItems, errorMsg = '';

      if (type === 'pie' || type === 'donut' || type === 'funnel') {
        legendItems = rows.map((r, i) => ({ label: r.label, color: palette[i % palette.length] }));
      } else if (type === 'scatter' && seriesCount < 2) {
        legendItems = [];
      } else {
        legendItems = names.map((n, i) => ({ label: n, color: palette[i % palette.length] }));
      }

      let top = 40;
      let body = [];

      if (type === 'bar' || type === 'hbar') {
        top = headerAndLegend(svg, title, legendItems, showLegend && seriesCount > 1, palette);
        const left = type === 'hbar' ? 108 : 58, right = W - 28, bottom = H - 56;
        const pw = right - left, ph = bottom - top;
        let maxVal = 0;
        if (stacked) rows.forEach((r) => { const s = r.values.reduce((a, b) => a + Math.max(0, b), 0); maxVal = Math.max(maxVal, s); });
        else rows.forEach((r) => r.values.forEach((v) => { maxVal = Math.max(maxVal, v); }));
        const yMax = niceMax(maxVal);
        const ticks = [0, 0.25, 0.5, 0.75, 1];
        if (type === 'bar') {
          ticks.forEach((t, i) => {
            const y = bottom - ph * t;
            if (i > 0 && showGrid) body.push(line(left, y, right, y, GRID, 1, '3 4'));
            body.push(txt(left - 8, y + 4, fmt(yMax * t), { size: 11, fill: MUTED, anchor: 'end' }));
          });
          body.push(line(left, bottom, right, bottom, INK, 1.2));
          const n = rows.length, groupW = pw / n;
          rows.forEach((r, i) => {
            const cx = left + (i + 0.5) * groupW;
            body.push(txt(cx, bottom + 22, clip(r.label, n > 12 ? 5 : 8), { size: n > 12 ? 10 : 11.5, fill: INK, anchor: 'middle' }));
            if (stacked) {
              const bw = Math.min(36, groupW * 0.58);
              const x = cx - bw / 2;
              let acc = 0;
              r.values.forEach((v0, j) => {
                const v = Math.max(0, v0);
                const h = (v / yMax) * ph;
                const y = bottom - ((acc + v) / yMax) * ph;
                if (h > 0.2) body.push(rect(x, y, bw, h, palette[j % palette.length], ` stroke="#FFFFFF" stroke-width="1"`));
                if (showValues && h >= 16 && v !== 0) body.push(txt(cx, y + h / 2 + 4, fmt(v), { size: 10, weight: 600, fill: contrastText(palette[j % palette.length]), anchor: 'middle' }));
                acc += v;
              });
              if (showValues && n <= 12) body.push(txt(cx, bottom - (acc / yMax) * ph - 6, fmt(acc), { size: 10, weight: 700, fill: INK, anchor: 'middle' }));
            } else {
              const inner = groupW * 0.7;
              const gap = seriesCount > 1 ? Math.min(4, inner * 0.08) : 0;
              const bw = Math.max(3, (inner - gap * (seriesCount - 1)) / seriesCount);
              const totalW = bw * seriesCount + gap * (seriesCount - 1);
              const x0 = cx - totalW / 2;
              r.values.forEach((v0, j) => {
                const v = Math.max(0, v0);
                const h = (v / yMax) * ph;
                const x = x0 + j * (bw + gap);
                if (h > 0.2) body.push(rect(x, bottom - h, bw, h, palette[j % palette.length], ` stroke="${INK}" stroke-width="0.8"`));
                if (showValues && v !== 0 && bw >= 13) body.push(txt(x + bw / 2, bottom - h - 6, fmt(v), { size: 10, weight: 600, fill: INK, anchor: 'middle' }));
              });
            }
          });
        } else {
          ticks.forEach((t, i) => {
            const x = left + pw * t;
            if (i > 0 && showGrid) body.push(line(x, top, x, bottom, GRID, 1, '3 4'));
            body.push(txt(x, bottom + 18, fmt(yMax * t), { size: 11, fill: MUTED, anchor: 'middle' }));
          });
          body.push(line(left, top, left, bottom, INK, 1.2));
          const n = rows.length, groupH = ph / n;
          rows.forEach((r, i) => {
            const cy = top + (i + 0.5) * groupH;
            body.push(txt(left - 10, cy + 4, clip(r.label, 7), { size: 11.5, fill: INK, anchor: 'end' }));
            if (stacked) {
              const bh = Math.min(30, groupH * 0.58);
              const y = cy - bh / 2;
              let acc = 0;
              r.values.forEach((v0, j) => {
                const v = Math.max(0, v0);
                const w = (v / yMax) * pw;
                const x = left + (acc / yMax) * pw;
                if (w > 0.2) body.push(rect(x, y, w, bh, palette[j % palette.length], ` stroke="#FFFFFF" stroke-width="1"`));
                if (showValues && w >= 24 && v !== 0) body.push(txt(x + w / 2, cy + 4, fmt(v), { size: 10, weight: 600, fill: contrastText(palette[j % palette.length]), anchor: 'middle' }));
                acc += v;
              });
              if (showValues && n <= 12) body.push(txt(left + (acc / yMax) * pw + 6, cy + 4, fmt(acc), { size: 10, weight: 700, fill: INK }));
            } else {
              const inner = groupH * 0.68;
              const gap = seriesCount > 1 ? Math.min(3, inner * 0.08) : 0;
              const bh = Math.max(3, (inner - gap * (seriesCount - 1)) / seriesCount);
              const totalH = bh * seriesCount + gap * (seriesCount - 1);
              const y0 = cy - totalH / 2;
              r.values.forEach((v0, j) => {
                const v = Math.max(0, v0);
                const w = (v / yMax) * pw;
                const y = y0 + j * (bh + gap);
                if (w > 0.2) body.push(rect(left, y, w, bh, palette[j % palette.length], ` stroke="${INK}" stroke-width="0.8"`));
                if (showValues && v !== 0 && bh >= 12) body.push(txt(left + w + 6, y + bh / 2 + 3.5, fmt(v), { size: 10, weight: 600, fill: INK }));
              });
            }
          });
        }
      } else if (type === 'line' || type === 'area') {
        top = headerAndLegend(svg, title, legendItems, showLegend && seriesCount > 1, palette);
        const left = 58, right = W - 28, bottom = H - 56;
        const pw = right - left, ph = bottom - top;
        let maxVal = 0;
        rows.forEach((r) => r.values.forEach((v) => { maxVal = Math.max(maxVal, v); }));
        const yMax = niceMax(maxVal);
        const ticks = [0, 0.25, 0.5, 0.75, 1];
        ticks.forEach((t, i) => {
          const y = bottom - ph * t;
          if (i > 0 && showGrid) body.push(line(left, y, right, y, GRID, 1, '3 4'));
          body.push(txt(left - 8, y + 4, fmt(yMax * t), { size: 11, fill: MUTED, anchor: 'end' }));
        });
        body.push(line(left, bottom, right, bottom, INK, 1.2));
        const n = rows.length;
        const xAt = (i) => n === 1 ? left + pw / 2 : left + 14 + i * (pw - 28) / (n - 1);
        rows.forEach((r, i) => body.push(txt(xAt(i), bottom + 22, clip(r.label, n > 12 ? 5 : 8), { size: n > 12 ? 10 : 11.5, fill: INK, anchor: 'middle' })));
        const pts = [];
        for (let j = 0; j < seriesCount; j++) {
          const arr = [];
          for (let i = 0; i < n; i++) {
            const v = Math.max(0, rows[i].values[j]);
            arr.push({ x: xAt(i), y: bottom - (v / yMax) * ph, v });
          }
          pts.push(arr);
        }
        if (type === 'area') {
          pts.forEach((arr, j) => {
            if (!arr.length) return;
            let d = `M${arr[0].x.toFixed(2)} ${bottom.toFixed(2)} `;
            arr.forEach((p) => { d += `L${p.x.toFixed(2)} ${p.y.toFixed(2)} `; });
            d += `L${arr[arr.length - 1].x.toFixed(2)} ${bottom.toFixed(2)} Z`;
            body.push(`<path d="${d}" fill="${palette[j % palette.length]}" opacity="0.18"/>`);
          });
        }
        pts.forEach((arr, j) => {
          const color = palette[j % palette.length];
          if (arr.length > 1) body.push(`<polyline points="${arr.map((p) => p.x.toFixed(2) + ',' + p.y.toFixed(2)).join(' ')}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`);
          arr.forEach((p, i) => {
            body.push(`<circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="3.8" fill="#FFFFFF" stroke="${color}" stroke-width="2.4"/>`);
            if (showValues && n * seriesCount <= 32) body.push(txt(p.x, p.y - 10, fmt(p.v), { size: 10, weight: 600, fill: INK, anchor: 'middle' }));
          });
        });
      } else if (type === 'scatter') {
        top = headerAndLegend(svg, title, legendItems, showLegend && seriesCount > 1, palette);
        const left = 62, right = W - 30, bottom = H - 56;
        const pw = right - left, ph = bottom - top;
        const xs = [], ys = [];
        rows.forEach((r, i) => {
          if (seriesCount >= 2) { xs.push(r.values[0]); ys.push(r.values[1]); }
          else { xs.push(i + 1); ys.push(r.values[0]); }
        });
        let minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
        if (maxX === minX) { minX -= 1; maxX += 1; } else { const pad = (maxX - minX) * 0.08; minX -= pad; maxX += pad; }
        if (maxY === minY) { minY = Math.min(0, minY - 1); maxY += 1; } else { const pad = (maxY - minY) * 0.08; minY -= pad; maxY += pad; }
        const tx = (v) => left + ((v - minX) / (maxX - minX)) * pw;
        const ty = (v) => bottom - ((v - minY) / (maxY - minY)) * ph;
        const intervals = 4;
        for (let i = 0; i <= intervals; i++) {
          const vx = minX + (maxX - minX) * i / intervals;
          const vy = minY + (maxY - minY) * i / intervals;
          const x = tx(vx), y = ty(vy);
          if (i > 0 && showGrid) {
            body.push(line(x, top, x, bottom, GRID, 1, '3 4'));
            body.push(line(left, y, right, y, GRID, 1, '3 4'));
          }
          body.push(txt(x, bottom + 18, fmt(Math.round(vx * 100) / 100), { size: 10.5, fill: MUTED, anchor: 'middle' }));
          body.push(txt(left - 8, y + 4, fmt(Math.round(vy * 100) / 100), { size: 10.5, fill: MUTED, anchor: 'end' }));
        }
        body.push(line(left, bottom, right, bottom, INK, 1.2));
        body.push(line(left, top, left, bottom, INK, 1.2));
        body.push(txt(right, bottom + 38, seriesCount >= 2 ? clip(names[0], 12) : '序号', { size: 10.5, fill: MUTED, anchor: 'end' }));
        body.push(txt(left, top - 8, seriesCount >= 2 ? clip(names[1], 12) : clip(names[0], 12), { size: 10.5, fill: MUTED, anchor: 'start' }));
        const color = palette[0];
        rows.forEach((r, i) => {
          const x = tx(xs[i]), y = ty(ys[i]);
          body.push(`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="5.2" fill="${color}" opacity="0.88" stroke="${INK}" stroke-width="1.2"/>`);
        });
        hintEl.textContent = '散点图：第 1 列数值作 X、第 2 列作 Y；只有一列时按行号作 X。';
      } else if (type === 'radar') {
        const n = rows.length;
        if (n < 3) errorMsg = '雷达图至少需要 3 行数据作为维度。';
        else if (n > 12) errorMsg = '雷达图最多支持 12 个维度。';
        else {
          top = headerAndLegend(svg, title, legendItems, showLegend && seriesCount > 1, palette);
          const cx = W / 2, cy = (top + H - 36) / 2, R = Math.min(W - 140, H - 36 - top) / 2 - 12;
          let maxVal = 0;
          rows.forEach((r) => r.values.forEach((v) => { maxVal = Math.max(maxVal, v); }));
          const yMax = niceMax(maxVal);
          const angleAt = (i) => -Math.PI / 2 + i * 2 * Math.PI / n;
          const pt = (i, ratio) => [cx + Math.cos(angleAt(i)) * R * ratio, cy + Math.sin(angleAt(i)) * R * ratio];
          for (let ring = 1; ring <= 4; ring++) {
            const p = rows.map((_, i) => pt(i, ring / 4).map((v) => v.toFixed(2)).join(',')).join(' ');
            body.push(`<polygon points="${p}" fill="none" stroke="${ring === 4 ? INK : GRID}" stroke-width="${ring === 4 ? 1.2 : 1}"${ring === 4 ? '' : ' stroke-dasharray="3 4"'}/>`);
          }
          rows.forEach((r, i) => {
            const [x, y] = pt(i, 1);
            body.push(line(cx, cy, x, y, GRID, 1));
            const c = Math.cos(angleAt(i)), s = Math.sin(angleAt(i));
            const lx = cx + c * (R + 18), ly = cy + s * (R + 18) + 4;
            const anchor = c > 0.25 ? 'start' : c < -0.25 ? 'end' : 'middle';
            body.push(txt(lx, ly, clip(r.label, 7), { size: 11.5, fill: INK, anchor }));
          });
          for (let j = 0; j < seriesCount; j++) {
            const color = palette[j % palette.length];
            const poly = rows.map((r, i) => pt(i, Math.max(0, r.values[j]) / yMax).map((v) => v.toFixed(2)).join(',')).join(' ');
            body.push(`<polygon points="${poly}" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="2.4" stroke-linejoin="round"/>`);
            rows.forEach((r, i) => {
              const [x, y] = pt(i, Math.max(0, r.values[j]) / yMax);
              body.push(`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="3.4" fill="${color}" stroke="#FFFFFF" stroke-width="1"/>`);
              if (showValues && n * seriesCount <= 32) body.push(txt(x, y - 8, fmt(r.values[j]), { size: 9.5, weight: 600, fill: INK, anchor: 'middle' }));
            });
          }
          // scale hint
          body.push(txt(W - 28, H - 16, '刻度上限 ' + fmt(yMax), { size: 10.5, fill: MUTED, anchor: 'end' }));
        }
      } else if (type === 'pie' || type === 'donut') {
        const vals = rows.map((r) => Math.max(0, r.values[0] || 0));
        const sum = vals.reduce((a, b) => a + b, 0);
        if (!(sum > 0)) errorMsg = '饼图 / 环形图需要第 1 列数值大于 0。';
        else {
          top = headerAndLegend(svg, title, legendItems, showLegend, palette);
          const cx = W / 2, cy = (top + H - 26) / 2, R = Math.max(60, Math.min((H - 26 - top) / 2 - 12, 155));
          const inner = type === 'donut' ? R * 0.56 : 0;
          let a0 = -Math.PI / 2;
          let nonZero = vals.filter((v) => v > 0).length;
          vals.forEach((v, i) => {
            if (v <= 0) return;
            const frac = v / sum;
            const color = palette[i % palette.length];
            const a1 = a0 + frac * Math.PI * 2;
            if (frac > 0.9999) {
              if (type === 'donut') {
                body.push(`<path d="M${(cx - R).toFixed(2)} ${cy.toFixed(2)} a${R.toFixed(2)} ${R.toFixed(2)} 0 1 0 ${(2 * R).toFixed(2)} 0 a${R.toFixed(2)} ${R.toFixed(2)} 0 1 0 ${(-2 * R).toFixed(2)} 0 M${(cx - inner).toFixed(2)} ${cy.toFixed(2)} a${inner.toFixed(2)} ${inner.toFixed(2)} 0 1 1 ${(2 * inner).toFixed(2)} 0 a${inner.toFixed(2)} ${inner.toFixed(2)} 0 1 1 ${(-2 * inner).toFixed(2)} 0" fill="${color}" fill-rule="evenodd" stroke="#FFFFFF" stroke-width="2"/>`);
              } else {
                body.push(`<circle cx="${cx}" cy="${cy}" r="${R.toFixed(2)}" fill="${color}" stroke="#FFFFFF" stroke-width="2"/>`);
              }
            } else {
              const x0 = cx + Math.cos(a0) * R, y0 = cy + Math.sin(a0) * R;
              const x1 = cx + Math.cos(a1) * R, y1 = cy + Math.sin(a1) * R;
              const large = frac > 0.5 ? 1 : 0;
              let d;
              if (type === 'donut') {
                const ix0 = cx + Math.cos(a1) * inner, iy0 = cy + Math.sin(a1) * inner;
                const ix1 = cx + Math.cos(a0) * inner, iy1 = cy + Math.sin(a0) * inner;
                d = `M${x0.toFixed(2)} ${y0.toFixed(2)} A${R.toFixed(2)} ${R.toFixed(2)} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} L${ix0.toFixed(2)} ${iy0.toFixed(2)} A${inner.toFixed(2)} ${inner.toFixed(2)} 0 ${large} 0 ${ix1.toFixed(2)} ${iy1.toFixed(2)} Z`;
              } else {
                d = `M${cx} ${cy} L${x0.toFixed(2)} ${y0.toFixed(2)} A${R.toFixed(2)} ${R.toFixed(2)} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
              }
              body.push(`<path d="${d}" fill="${color}" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>`);
            }
            if (showValues && frac >= 0.055 && nonZero > 1) {
              const mid = (a0 + a1) / 2;
              const lr = type === 'donut' ? (R + inner) / 2 : R * 0.66;
              const lx = cx + Math.cos(mid) * lr, ly = cy + Math.sin(mid) * lr + 4;
              const pct = frac >= 0.1 ? Math.round(frac * 100) + '%' : (frac * 100).toFixed(1) + '%';
              body.push(txt(lx, ly, pct, { size: 11, weight: 700, fill: contrastText(color), anchor: 'middle' }));
            }
            a0 = a1;
          });
          if (type === 'donut') {
            body.push(txt(cx, cy - 2, fmt(sum), { size: 20, weight: 700, fill: INK, anchor: 'middle' }));
            body.push(txt(cx, cy + 16, '总计', { size: 11, fill: MUTED, anchor: 'middle' }));
          }
          body.push(txt(W - 28, H - 16, '共 ' + rows.length + ' 项 · 第 1 列数值', { size: 10.5, fill: MUTED, anchor: 'end' }));
        }
      } else if (type === 'funnel') {
        const stages = rows.map((r, i) => ({ label: r.label, value: Math.max(0, r.values[0] || 0), color: palette[i % palette.length] }))
          .filter((s) => s.value > 0).sort((a, b) => b.value - a.value);
        if (!stages.length) errorMsg = '漏斗图需要第 1 列存在大于 0 的数值。';
        else if (stages.length > 10) errorMsg = '漏斗图最多支持 10 个阶段。';
        else {
          top = headerAndLegend(svg, title, legendItems, showLegend, palette);
          const left = 40, right = W - 40, bottom = H - 28;
          const pw = right - left, ph = bottom - top;
          const max = stages[0].value, total = stages.reduce((a, s) => a + s.value, 0);
          const gap = stages.length > 7 ? 4 : 8;
          const bh = Math.min(50, (ph - gap * (stages.length - 1)) / stages.length);
          const startY = top + Math.max(0, (ph - (bh * stages.length + gap * (stages.length - 1))) / 2);
          const cx = W / 2;
          stages.forEach((s, i) => {
            const y = startY + i * (bh + gap);
            const next = i < stages.length - 1 ? stages[i + 1].value : s.value * 0.8;
            const wTop = Math.max(96, (s.value / max) * (pw - 20));
            const wBot = Math.max(80, (next / max) * (pw - 20) * 0.94);
            const x1 = cx - wTop / 2, x2 = cx + wTop / 2, x3 = cx + wBot / 2, x4 = cx - wBot / 2;
            body.push(`<polygon points="${x1.toFixed(2)},${y.toFixed(2)} ${x2.toFixed(2)},${y.toFixed(2)} ${x3.toFixed(2)},${(y + bh).toFixed(2)} ${x4.toFixed(2)},${(y + bh).toFixed(2)}" fill="${s.color}" stroke="${INK}" stroke-width="0.9" stroke-linejoin="round"/>`);
            const pct = Math.round((s.value / total) * 100);
            const label = s.label + (showValues ? ' · ' + fmt(s.value) + ' · ' + pct + '%' : '');
            const fs = estW(label, 12) + 20 <= Math.min(wTop, wBot) ? 12 : 10.5;
            body.push(txt(cx, y + bh / 2 + fs * 0.36, clip(label, 32), { size: fs, weight: 600, fill: contrastText(s.color), anchor: 'middle' }));
          });
          body.push(txt(W - 28, H - 12, '共 ' + stages.length + ' 个阶段 · 第 1 列数值', { size: 10.5, fill: MUTED, anchor: 'end' }));
        }
      }

      if (errorMsg) {
        currentSvg = ''; currentInfo = '';
        stage.innerHTML = `<div class="chart-empty"><strong>暂时画不出来</strong><span>${esc(errorMsg)}</span></div>`;
        metaEl.innerHTML = '';
        btnSvg.disabled = true; btnPng.disabled = true;
        return;
      }
      const header = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title || '数据图表')}">`;
      const full = header + `<rect width="${W}" height="${H}" fill="${PAPER}"/>` + svg.join('') + body.join('') + '</svg>';
      currentSvg = full;
      const typeLabel = (TYPES.find((t) => t[0] === type) || ['', type])[1];
      currentInfo = typeLabel + ' · ' + rows.length + ' 行 × ' + seriesCount + ' 系列';
      stage.innerHTML = full;
      metaEl.innerHTML = '';
      [typeLabel, rows.length + ' 行数据', seriesCount + ' 个系列', 'SVG 矢量 · PNG 2×'].forEach((t, i) => {
        const b = document.createElement('span');
        b.className = 'badge' + (i === 0 ? ' badge-acid' : '');
        b.textContent = t;
        metaEl.appendChild(b);
      });
      btnSvg.disabled = false;
      btnPng.disabled = false;
      hintEl.textContent = '纯本地 SVG 绘制，导出后可直接用于报告、PPT 与网页。';
    }

    const renderDebounced = K.debounce(render, 120);

    typesEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-type]') : null;
      if (!btn) return;
      type = btn.dataset.type;
      typesEl.querySelectorAll('[data-type]').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      render();
    });
    titleIn.addEventListener('input', renderDebounced);
    dataIn.addEventListener('input', renderDebounced);
    stackIn.addEventListener('change', render);
    valuesIn.addEventListener('change', render);
    legendIn.addEventListener('change', render);
    gridIn.addEventListener('change', render);
    paletteIn.addEventListener('change', render);

    $('#chSample', root).addEventListener('click', () => {
      titleIn.value = SAMPLE_TITLE;
      dataIn.value = SAMPLE_DATA;
      type = 'bar';
      typesEl.querySelectorAll('[data-type]').forEach((b) => {
        const on = b.dataset.type === 'bar';
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      render();
      ctx.toast('已恢复示例数据');
    });
    $('#chClear', root).addEventListener('click', () => {
      dataIn.value = '';
      titleIn.value = '';
      render();
      dataIn.focus();
    });

    btnSvg.addEventListener('click', () => {
      if (!currentSvg) return;
      ctx.download('box-chart.svg', currentSvg, 'image/svg+xml;charset=utf-8');
      ctx.toast('已开始下载 SVG');
    });
    btnPng.addEventListener('click', () => {
      if (!currentSvg) return;
      const blob = new Blob([currentSvg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        try {
          const cvs = document.createElement('canvas');
          cvs.width = W * 2;
          cvs.height = H * 2;
          const g = cvs.getContext('2d');
          g.fillStyle = '#FFFFFF';
          g.fillRect(0, 0, cvs.width, cvs.height);
          g.drawImage(img, 0, 0, cvs.width, cvs.height);
          K.canvasToBlob(cvs, 'image/png').then((png) => {
            ctx.download('box-chart.png', png);
            ctx.toast('已开始下载 PNG（' + (W * 2) + ' × ' + (H * 2) + '）');
          }).catch(() => ctx.toast('PNG 导出失败，请重试'));
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      img.onerror = () => { URL.revokeObjectURL(url); ctx.toast('PNG 导出失败，请重试'); };
      img.src = url;
    });

    render();
  };

  /* ======================================================================
     4. 图片加水印 · Image Watermark
     ====================================================================== */
  BT.imgwatermark = function (root, ctx) {
    const MAX_DIM = 3000;
    const FONTS = {
      sans: "Arial, 'Microsoft YaHei', 'PingFang SC', sans-serif",
      serif: "Georgia, 'Songti SC', SimSun, serif",
      mono: "'Courier New', Consolas, monospace",
      script: "'Segoe Script', 'Brush Script MT', KaiTi, cursive",
    };
    const POS = [
      ['br', '右下角'], ['bc', '底部居中'], ['bl', '左下角'],
      ['mr', '右侧居中'], ['mc', '正中央'], ['ml', '左侧居中'],
      ['tr', '右上角'], ['tc', '顶部居中'], ['tl', '左上角'],
    ];

    root.innerHTML = `
      <div class="panel iw-panel">
        <div class="iw-layout">
          <div class="iw-side">
            <div class="iw-drop" id="iwDrop" tabindex="0" role="button" aria-label="选择要加水印的图片">
              <input type="file" id="iwFile" accept="image/*" hidden>
              <div class="iw-drop-inner" id="iwDropInner">
                <span class="iw-drop-ico" aria-hidden="true">+</span>
                <div><strong>选择图片</strong><span>点击、拖入或直接粘贴截图</span></div>
                <small>PNG / JPG / WebP / GIF 首帧 · 长边超过 ${MAX_DIM}px 会等比缩小</small>
              </div>
            </div>
            <div class="iw-controls">
              <div class="field">
                <label class="field-label" for="iwText">水印文字</label>
                <input class="input" id="iwText" type="text" value="cfi.ccwu.cc" maxlength="60" placeholder="输入水印文字，例如 © 你的名字" autocomplete="off">
              </div>
              <div class="iw-grid">
                <div class="field">
                  <label class="field-label" for="iwSize">字号 <span id="iwSizeVal">48</span></label>
                  <input type="range" id="iwSize" min="12" max="140" value="48" step="1">
                </div>
                <div class="field">
                  <label class="field-label" for="iwOpacity">透明度 <span id="iwOpacityVal">45%</span></label>
                  <input type="range" id="iwOpacity" min="5" max="100" value="45" step="1">
                </div>
                <div class="field">
                  <label class="field-label" for="iwAngle">旋转 <span id="iwAngleVal">-24°</span></label>
                  <input type="range" id="iwAngle" min="-90" max="90" value="-24" step="1">
                </div>
                <div class="field">
                  <label class="field-label" for="iwColor">颜色</label>
                  <div class="iw-color-row">
                    <input type="color" id="iwColor" value="#ffffff" aria-label="水印颜色">
                    <button class="iw-swatch" type="button" data-iw-color="#ffffff" style="background:#ffffff" aria-label="白色"></button>
                    <button class="iw-swatch" type="button" data-iw-color="#14170f" style="background:#14170f" aria-label="黑色"></button>
                    <button class="iw-swatch" type="button" data-iw-color="#d4ff33" style="background:#d4ff33" aria-label="酸性绿"></button>
                    <button class="iw-swatch" type="button" data-iw-color="#ff4d4d" style="background:#ff4d4d" aria-label="红色"></button>
                  </div>
                </div>
              </div>
              <div class="iw-grid">
                <div class="field">
                  <label class="field-label" for="iwFont">字体</label>
                  <select class="select select-sm" id="iwFont">
                    <option value="sans">无衬线（现代）</option>
                    <option value="serif">衬线（印刷）</option>
                    <option value="mono">等宽（代码）</option>
                    <option value="script">手写体</option>
                  </select>
                </div>
                <div class="field">
                  <label class="field-label" for="iwPos">位置 <span>仅单枚水印</span></label>
                  <select class="select select-sm" id="iwPos" disabled>
                    ${POS.map(([v, l]) => `<option value="${v}"${v === 'br' ? ' selected' : ''}>${l}</option>`).join('')}
                  </select>
                </div>
              </div>
              <div class="iw-switches">
                <label class="switch" for="iwTile"><input type="checkbox" id="iwTile" checked><span class="switch-track" aria-hidden="true"></span><span>平铺水印</span></label>
                <label class="switch" for="iwBold"><input type="checkbox" id="iwBold" checked><span class="switch-track" aria-hidden="true"></span><span>加粗</span></label>
                <label class="switch" for="iwShadow"><input type="checkbox" id="iwShadow" checked><span class="switch-track" aria-hidden="true"></span><span>阴影描边</span></label>
                <label class="iw-density" for="iwDensity"><span>平铺密度 <b id="iwDensityVal">3</b></span><input type="range" id="iwDensity" min="1" max="8" value="3" step="1"></label>
              </div>
            </div>
            <div class="iw-actions">
              <button class="btn btn-primary btn-sm" type="button" id="iwPng" disabled>下载 PNG</button>
              <button class="btn btn-ghost btn-sm" type="button" id="iwJpg" disabled>下载 JPG</button>
              <button class="btn btn-ghost btn-sm" type="button" id="iwReset" disabled>清空图片</button>
            </div>
          </div>
          <div class="iw-preview-wrap">
            <div class="iw-stage" id="iwStage">
              <div class="iw-empty" id="iwEmpty">
                <span class="iw-empty-px" aria-hidden="true">+</span>
                <strong>上传图片后在这里预览水印效果</strong>
                <span>九宫格定位或平铺都能实时调整，导出原图分辨率</span>
              </div>
              <canvas id="iwCanvas" hidden></canvas>
            </div>
            <div class="iw-meta" id="iwMeta"></div>
            <p class="hint">全部处理都在浏览器 Canvas 内完成，图片不会上传。字号按图片宽度自适应，保证不同尺寸的照片观感一致。</p>
          </div>
        </div>
      </div>`;

    const drop = $('#iwDrop', root), dropInner = $('#iwDropInner', root), fileIn = $('#iwFile', root);
    const canvas = $('#iwCanvas', root), emptyEl = $('#iwEmpty', root), stage = $('#iwStage', root);
    const textIn = $('#iwText', root), sizeIn = $('#iwSize', root), opIn = $('#iwOpacity', root), angleIn = $('#iwAngle', root);
    const colorIn = $('#iwColor', root), fontIn = $('#iwFont', root), posIn = $('#iwPos', root);
    const tileIn = $('#iwTile', root), boldIn = $('#iwBold', root), shadowIn = $('#iwShadow', root), densityIn = $('#iwDensity', root);
    const btnPng = $('#iwPng', root), btnJpg = $('#iwJpg', root), btnReset = $('#iwReset', root);
    let state = null;
    let raf = 0;

    function syncLabels() {
      $('#iwSizeVal', root).textContent = sizeIn.value;
      $('#iwOpacityVal', root).textContent = opIn.value + '%';
      const ang = Number(angleIn.value);
      $('#iwAngleVal', root).textContent = (ang > 0 ? '+' : '') + ang + '°';
      $('#iwDensityVal', root).textContent = densityIn.value;
      posIn.disabled = tileIn.checked;
      densityIn.disabled = !tileIn.checked;
    }

    function setEmpty() {
      state = null;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      canvas.hidden = true;
      canvas.width = 0;
      canvas.height = 0;
      emptyEl.hidden = false;
      btnPng.disabled = true; btnJpg.disabled = true; btnReset.disabled = true;
      $('#iwMeta', root).innerHTML = '';
      drop.classList.remove('has-file');
      dropInner.innerHTML = `<span class="iw-drop-ico" aria-hidden="true">+</span><div><strong>选择图片</strong><span>点击、拖入或直接粘贴截图</span></div><small>PNG / JPG / WebP / GIF 首帧 · 长边超过 ${MAX_DIM}px 会等比缩小</small>`;
    }

    function draw() {
      raf = 0;
      if (!state) return;
      const w = canvas.width, h = canvas.height;
      const g = canvas.getContext('2d');
      if (!g) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.clearRect(0, 0, w, h);
      g.drawImage(state.img, 0, 0, w, h);
      const text = textIn.value;
      if (!text.trim()) return;
      const unit = Math.max(0.45, w / 800);
      const fs = Math.max(10, Number(sizeIn.value) * unit);
      const alpha = Math.max(0, Math.min(1, Number(opIn.value) / 100));
      const angle = (Number(angleIn.value) * Math.PI) / 180;
      const family = FONTS[fontIn.value] || FONTS.sans;
      const weight = boldIn.checked ? '700' : '400';
      g.font = weight + ' ' + fs.toFixed(1) + 'px ' + family;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = colorIn.value || '#ffffff';
      g.globalAlpha = alpha;
      if (shadowIn.checked) {
        g.shadowColor = 'rgba(0,0,0,0.5)';
        g.shadowBlur = Math.max(2, fs * 0.09);
        g.shadowOffsetX = 0;
        g.shadowOffsetY = Math.max(1, fs * 0.045);
      } else {
        g.shadowColor = 'transparent';
        g.shadowBlur = 0;
        g.shadowOffsetX = 0;
        g.shadowOffsetY = 0;
      }
      if (tileIn.checked) {
        const tw = Math.max(fs, g.measureText(text).width);
        const dens = Math.max(1, Math.min(8, Number(densityIn.value) || 3));
        const stepX = tw + fs * (0.55 + (8 - dens) * 0.34);
        const stepY = fs * (1.9 + (8 - dens) * 0.3);
        const rad = Math.hypot(w, h) * 0.5 + fs * 2;
        let row = 0;
        for (let y = -rad; y <= h + rad; y += stepY, row++) {
          const offset = (row & 1) ? stepX / 2 : 0;
          for (let x = -rad - offset; x <= w + rad; x += stepX) {
            g.save();
            g.translate(x, y);
            g.rotate(angle);
            g.fillText(text, 0, 0);
            g.restore();
          }
        }
      } else {
        const tw = g.measureText(text).width;
        const th = fs;
        const pad = Math.max(18, Math.min(w, h) * 0.045) + Math.max(tw, th) * 0.18;
        const pos = posIn.value || 'br';
        let px = w / 2, py = h / 2;
        if (pos === 'tl') { px = pad + tw / 2; py = pad + th / 2; }
        else if (pos === 'tc') { px = w / 2; py = pad + th / 2; }
        else if (pos === 'tr') { px = w - pad - tw / 2; py = pad + th / 2; }
        else if (pos === 'ml') { px = pad + tw / 2; py = h / 2; }
        else if (pos === 'mr') { px = w - pad - tw / 2; py = h / 2; }
        else if (pos === 'bl') { px = pad + tw / 2; py = h - pad - th / 2; }
        else if (pos === 'bc') { px = w / 2; py = h - pad - th / 2; }
        else if (pos === 'br') { px = w - pad - tw / 2; py = h - pad - th / 2; }
        g.save();
        g.translate(px, py);
        g.rotate(angle);
        g.fillText(text, 0, 0);
        g.restore();
      }
      g.globalAlpha = 1;
    }

    function scheduleDraw() {
      if (!state) { syncLabels(); return; }
      syncLabels();
      if (!raf) raf = requestAnimationFrame(draw);
    }

    function updateMeta() {
      const meta = $('#iwMeta', root);
      meta.innerHTML = '';
      if (!state) return;
      const items = [
        '原图 ' + state.nw + ' × ' + state.nh,
        '输出 ' + state.w + ' × ' + state.h,
        K.fmtBytes(state.size),
        tileIn.checked ? '平铺水印' : '单枚水印 · ' + ((POS.find((p) => p[0] === posIn.value) || ['', ''])[1] || ''),
      ];
      items.forEach((t, i) => {
        const b = document.createElement('span');
        b.className = 'badge' + (i === 1 ? ' badge-acid' : '');
        b.textContent = t;
        meta.appendChild(b);
      });
    }

    function renderNow() { syncLabels(); draw(); updateMeta(); }

    async function loadFile(file) {
      if (!file) return;
      try {
        const img = await K.loadImageFile(file);
        const nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height;
        if (!nw || !nh) throw new Error('图片尺寸无效');
        const scale = Math.min(1, MAX_DIM / Math.max(nw, nh));
        const w = Math.max(1, Math.round(nw * scale)), h = Math.max(1, Math.round(nh * scale));
        canvas.width = w;
        canvas.height = h;
        state = { img: img, nw: nw, nh: nh, w: w, h: h, size: file.size || 0, name: file.name || 'image' };
        canvas.hidden = false;
        emptyEl.hidden = true;
        btnPng.disabled = false; btnJpg.disabled = false; btnReset.disabled = false;
        drop.classList.add('has-file');
        dropInner.innerHTML = `<span class="iw-file-badge" aria-hidden="true">IMG</span><div><strong>${esc(file.name || '已载入图片')}</strong><span>${nw} × ${nh} · ${K.fmtBytes(file.size || 0)} · 点击更换图片</span></div>`;
        renderNow();
      } catch (err) {
        ctx.toast(err && err.message ? err.message : '图片解码失败，请更换文件');
      }
    }

    drop.addEventListener('click', () => fileIn.click());
    drop.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileIn.click(); }
    });
    fileIn.addEventListener('change', () => {
      const f = fileIn.files && fileIn.files[0];
      fileIn.value = '';
      if (f) loadFile(f);
    });
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => {
      e.preventDefault();
      drop.classList.add('is-drag');
    }));
    ['dragleave', 'dragend'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove('is-drag')));
    drop.addEventListener('drop', (e) => {
      e.preventDefault();
      drop.classList.remove('is-drag');
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) loadFile(f);
    });
    function onPaste(e) {
      if (!document.body.contains(root)) return;
      const items = e.clipboardData && e.clipboardData.items ? Array.from(e.clipboardData.items) : [];
      const item = items.find((it) => it.kind === 'file' && /^image\//.test(it.type));
      if (!item) return;
      const f = item.getAsFile();
      if (f) { e.preventDefault(); loadFile(f); }
    }
    document.addEventListener('paste', onPaste);

    [textIn, sizeIn, opIn, angleIn, colorIn].forEach((el) => {
      el.addEventListener('input', scheduleDraw);
    });
    [fontIn, posIn].forEach((el) => el.addEventListener('change', scheduleDraw));
    [tileIn, boldIn, shadowIn].forEach((el) => el.addEventListener('change', () => { syncLabels(); scheduleDraw(); updateMeta(); }));
    densityIn.addEventListener('input', scheduleDraw);
    root.querySelector('.iw-color-row').addEventListener('click', (e) => {
      const sw = e.target instanceof Element ? e.target.closest('[data-iw-color]') : null;
      if (!sw) return;
      colorIn.value = sw.dataset.iwColor;
      scheduleDraw();
    });

    async function exportImage(fmt) {
      if (!state) return;
      try {
        const name = basename(state.name);
        if (fmt === 'png') {
          const blob = await K.canvasToBlob(canvas, 'image/png');
          ctx.download(name + '-watermarked.png', blob);
          ctx.toast('已导出 PNG（' + state.w + ' × ' + state.h + '）');
        } else {
          const tmp = document.createElement('canvas');
          tmp.width = canvas.width; tmp.height = canvas.height;
          const g = tmp.getContext('2d');
          g.fillStyle = '#FFFFFF';
          g.fillRect(0, 0, tmp.width, tmp.height);
          g.drawImage(canvas, 0, 0);
          const blob = await K.canvasToBlob(tmp, 'image/jpeg', 0.92);
          ctx.download(name + '-watermarked.jpg', blob);
          ctx.toast('已导出 JPG（' + state.w + ' × ' + state.h + '）');
        }
      } catch (err) {
        ctx.toast('导出失败，请重试');
      }
    }
    btnPng.addEventListener('click', () => exportImage('png'));
    btnJpg.addEventListener('click', () => exportImage('jpg'));
    btnReset.addEventListener('click', () => { setEmpty(); ctx.toast('已清空图片'); });

    syncLabels();
    return function cleanup() {
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener('paste', onPaste);
    };
  };

  /* ======================================================================
     5. 图片对比 · Image Compare
     ====================================================================== */
  BT.imgcompare = function (root, ctx) {
    const W = 1200, H = 760;
    root.innerHTML = `
      <div class="panel ic-panel">
        <div class="ic-uploads">
          <div class="ic-up" id="icZoneA" tabindex="0" role="button" aria-label="选择原图 A">
            <input type="file" id="icFileA" accept="image/*" hidden>
            <div class="ic-up-inner" id="icInnerA">
              <span class="ic-label">A · 原图</span>
              <strong>选择图片 A</strong>
              <span>点击、拖入，或直接粘贴</span>
            </div>
          </div>
          <div class="ic-up" id="icZoneB" tabindex="0" role="button" aria-label="选择对比图 B">
            <input type="file" id="icFileB" accept="image/*" hidden>
            <div class="ic-up-inner" id="icInnerB">
              <span class="ic-label">B · 对比图</span>
              <strong>选择图片 B</strong>
              <span>点击、拖入，或直接粘贴</span>
            </div>
          </div>
        </div>
        <div class="ic-toolbar">
          <div class="chip-row" id="icMode" role="group" aria-label="对比方式">
            <span class="micro-label">MODE</span>
            <button class="chip is-active" type="button" data-mode="slider" aria-pressed="true">滑块对比</button>
            <button class="chip" type="button" data-mode="side" aria-pressed="false">并排对比</button>
            <button class="chip" type="button" data-mode="blend" aria-pressed="false">叠加对比</button>
          </div>
          <div class="ic-blend-wrap" id="icBlendWrap" hidden>
            <label for="icBlend">B 的叠加比例 <b id="icBlendVal">50%</b></label>
            <input type="range" id="icBlend" min="0" max="100" value="50" step="1">
          </div>
          <div class="ic-toolbar-actions">
            <button class="btn btn-ghost btn-sm" type="button" id="icSwap" disabled>交换 A / B</button>
            <button class="btn btn-ghost btn-sm" type="button" id="icReset" disabled>清空</button>
            <button class="btn btn-primary btn-sm" type="button" id="icDownload" disabled>下载对比图</button>
          </div>
        </div>
        <div class="ic-stage">
          <div class="ic-empty" id="icEmpty">
            <span class="ic-empty-px" aria-hidden="true">↔</span>
            <strong>添加两张图片开始对比</strong>
            <span>滑块拖动 / 左右并排 / 半透明叠加，全部在浏览器本地完成</span>
          </div>
          <canvas id="icCanvas" width="${W}" height="${H}" hidden aria-label="图片对比画布"></canvas>
        </div>
        <div class="ic-meta" id="icMeta"></div>
        <p class="hint">A 为原图、B 为对比图。滑块对比模式下拖动画面上的竖线；叠加模式可调 B 的不透明度；导出的对比图带 A / B 标记。</p>
      </div>`;

    const zones = { A: $('#icZoneA', root), B: $('#icZoneB', root) };
    const inners = { A: $('#icInnerA', root), B: $('#icInnerB', root) };
    const files = { A: $('#icFileA', root), B: $('#icFileB', root) };
    const canvas = $('#icCanvas', root), emptyEl = $('#icEmpty', root);
    const metaEl = $('#icMeta', root), modeEl = $('#icMode', root);
    const blendWrap = $('#icBlendWrap', root), blendIn = $('#icBlend', root), blendVal = $('#icBlendVal', root);
    const btnSwap = $('#icSwap', root), btnReset = $('#icReset', root), btnDownload = $('#icDownload', root);

    const imgs = { A: null, B: null };
    let mode = 'slider';
    let split = 0.5;
    let blend = 50;
    let dragging = false;

    function roundRect(g, x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      g.beginPath();
      g.moveTo(x + rr, y);
      g.arcTo(x + w, y, x + w, y + h, rr);
      g.arcTo(x + w, y + h, x, y + h, rr);
      g.arcTo(x, y + h, x, y, rr);
      g.arcTo(x, y, x + w, y, rr);
      g.closePath();
    }
    function textWidth(g, s, fs) { return g.measureText(s).width; }
    function pill(g, label, x, y, bg, fg, alignRight) {
      g.save();
      g.font = "600 15px Arial, 'Microsoft YaHei', 'PingFang SC', sans-serif";
      const tw = textWidth(g, label, 15);
      const w = tw + 24, h = 30;
      const px = alignRight ? x - w : x;
      roundRect(g, px, y, w, h, 15);
      g.fillStyle = bg;
      g.fill();
      g.strokeStyle = '#14170F';
      g.lineWidth = 1.2;
      g.stroke();
      g.fillStyle = fg;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(label, px + 12, y + h / 2 + 0.5);
      g.restore();
    }
    function fit(im, bx, by, bw, bh) {
      const s = Math.min(bw / im.w, bh / im.h);
      const w = im.w * s, h = im.h * s;
      return { x: bx + (bw - w) / 2, y: by + (bh - h) / 2, w: w, h: h };
    }
    function drawSingle(g, im, label, bg, fg) {
      const f = fit(im, 24, 24, W - 48, H - 48);
      g.save();
      g.shadowColor = 'rgba(20,23,15,0.18)';
      g.shadowBlur = 24;
      g.shadowOffsetY = 8;
      g.fillStyle = '#FFFFFF';
      g.fillRect(f.x, f.y, f.w, f.h);
      g.restore();
      g.drawImage(im.img, f.x, f.y, f.w, f.h);
      pill(g, label, 30, 28, bg, fg, false);
    }
    function draw() {
      const g = canvas.getContext('2d');
      if (!g) return;
      const a = imgs.A, b = imgs.B;
      const hasAny = !!(a || b);
      canvas.hidden = !hasAny;
      emptyEl.hidden = hasAny;
      canvas.style.cursor = (mode === 'slider' && a && b) ? 'ew-resize' : 'default';
      canvas.style.touchAction = (mode === 'slider' && a && b) ? 'none' : 'auto';
      btnSwap.disabled = !(a && b);
      btnReset.disabled = !hasAny;
      btnDownload.disabled = !(a && b);
      renderMeta();
      if (!hasAny) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.fillStyle = '#ECEFE3';
      g.fillRect(0, 0, W, H);

      if (a && !b) { drawSingle(g, a, 'A · 原图（再添加图片 B 开始对比）', '#14170F', '#FFFFFF'); return; }
      if (b && !a) { drawSingle(g, b, 'B · 对比图（再添加图片 A 开始对比）', '#D4FF33', '#14170F'); return; }

      if (mode === 'side') {
        const pad = 16, gap = 12;
        const bw = (W - pad * 2 - gap) / 2, bh = H - pad * 2;
        const fa = fit(a, pad, pad, bw, bh);
        const fb = fit(b, pad + bw + gap, pad, bw, bh);
        g.fillStyle = '#F7F8F2';
        g.fillRect(pad, pad, bw, bh);
        g.fillRect(pad + bw + gap, pad, bw, bh);
        g.drawImage(a.img, fa.x, fa.y, fa.w, fa.h);
        g.drawImage(b.img, fb.x, fb.y, fb.w, fb.h);
        g.strokeStyle = 'rgba(20,23,15,0.18)';
        g.lineWidth = 1;
        g.strokeRect(pad + 0.5, pad + 0.5, bw - 1, bh - 1);
        g.strokeRect(pad + bw + gap + 0.5, pad + 0.5, bw - 1, bh - 1);
        pill(g, 'A · 原图', pad + 12, pad + 12, '#14170F', '#FFFFFF', false);
        pill(g, 'B · 对比图', W - pad - 12, pad + 12, '#D4FF33', '#14170F', true);
        return;
      }

      const fa = fit(a, 16, 16, W - 32, H - 32);
      const fb = fit(b, 16, 16, W - 32, H - 32);

      if (mode === 'blend') {
        g.drawImage(a.img, fa.x, fa.y, fa.w, fa.h);
        g.globalAlpha = Math.max(0, Math.min(1, blend / 100));
        g.drawImage(b.img, fb.x, fb.y, fb.w, fb.h);
        g.globalAlpha = 1;
        pill(g, 'A · 原图 + B · 对比图 · ' + blend + '%', 28, 26, '#14170F', '#FFFFFF', false);
        return;
      }

      // slider
      g.drawImage(b.img, fb.x, fb.y, fb.w, fb.h);
      const sx = Math.max(2, Math.min(W - 2, Math.round(split * W)));
      g.save();
      g.beginPath();
      g.rect(0, 0, sx, H);
      g.clip();
      g.drawImage(a.img, fa.x, fa.y, fa.w, fa.h);
      g.restore();
      // labels only when there's room
      if (sx > 150) pill(g, 'A · 原图', 28, 26, '#14170F', '#FFFFFF', false);
      if (W - sx > 150) pill(g, 'B · 对比图', W - 28, 26, '#D4FF33', '#14170F', true);
      // divider
      g.strokeStyle = '#FFFFFF';
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, H); g.stroke();
      g.strokeStyle = '#14170F';
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, H); g.stroke();
      // handle
      const cy = H / 2;
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.25)';
      g.shadowBlur = 10;
      g.shadowOffsetY = 3;
      g.beginPath();
      g.arc(sx, cy, 25, 0, Math.PI * 2);
      g.fillStyle = '#D4FF33';
      g.fill();
      g.restore();
      g.beginPath();
      g.arc(sx, cy, 25, 0, Math.PI * 2);
      g.strokeStyle = '#14170F';
      g.lineWidth = 2.4;
      g.stroke();
      g.fillStyle = '#14170F';
      g.beginPath(); g.moveTo(sx - 7, cy - 7); g.lineTo(sx - 15, cy); g.lineTo(sx - 7, cy + 7); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(sx + 7, cy - 7); g.lineTo(sx + 15, cy); g.lineTo(sx + 7, cy + 7); g.closePath(); g.fill();
    }

    function renderMeta() {
      metaEl.innerHTML = '';
      const items = [];
      if (imgs.A) items.push({ t: 'A · ' + imgs.A.w + '×' + imgs.A.h + ' · ' + K.fmtBytes(imgs.A.size), acid: false });
      if (imgs.B) items.push({ t: 'B · ' + imgs.B.w + '×' + imgs.B.h + ' · ' + K.fmtBytes(imgs.B.size), acid: false });
      if (imgs.A && imgs.B) {
        const label = mode === 'slider' ? '滑块对比' : mode === 'side' ? '并排对比' : '叠加对比 · ' + blend + '%';
        items.push({ t: label, acid: true });
        if (imgs.A.w * imgs.A.h !== imgs.B.w * imgs.B.h) items.push({ t: '两张尺寸不同，已等比居中显示', acid: false });
      }
      items.forEach((it) => {
        const b = document.createElement('span');
        b.className = 'badge' + (it.acid ? ' badge-acid' : '');
        b.textContent = it.t;
        metaEl.appendChild(b);
      });
    }

    function renderZone(slot) {
      const zone = zones[slot], inner = inners[slot], im = imgs[slot];
      const label = slot === 'A' ? 'A · 原图' : 'B · 对比图';
      if (!im) {
        zone.classList.remove('has-file');
        inner.innerHTML = `<span class="ic-label">${label}</span><strong>选择图片 ${slot}</strong><span>点击、拖入，或直接粘贴</span>`;
        return;
      }
      zone.classList.add('has-file');
      inner.innerHTML = `<img class="ic-thumb" src="${im.src}" alt="图片 ${slot} 预览"><div class="ic-up-info"><span class="ic-label">${label}</span><strong>${esc(im.name)}</strong><span>${im.w} × ${im.h} · ${K.fmtBytes(im.size)} · 点击更换</span></div>`;
    }

    async function loadSlot(slot, file) {
      if (!file) return;
      try {
        const img = await K.loadImageFile(file);
        const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        if (!w || !h) throw new Error('图片尺寸无效');
        imgs[slot] = { img: img, src: img.src, name: file.name || ('图片 ' + slot), size: file.size || 0, w: w, h: h };
        renderZone(slot);
        draw();
      } catch (err) {
        ctx.toast(err && err.message ? err.message : '图片解码失败，请更换文件');
      }
    }

    ['A', 'B'].forEach((slot) => {
      const zone = zones[slot], fileIn = files[slot];
      zone.addEventListener('click', () => fileIn.click());
      zone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileIn.click(); }
      });
      fileIn.addEventListener('change', () => {
        const f = fileIn.files && fileIn.files[0];
        fileIn.value = '';
        if (f) loadSlot(slot, f);
      });
      ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('is-drag'); }));
      ['dragleave', 'dragend'].forEach((ev) => zone.addEventListener(ev, () => zone.classList.remove('is-drag')));
      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('is-drag');
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) loadSlot(slot, f);
      });
    });

    function onPaste(e) {
      if (!document.body.contains(root)) return;
      const items = e.clipboardData && e.clipboardData.items ? Array.from(e.clipboardData.items) : [];
      const item = items.find((it) => it.kind === 'file' && /^image\//.test(it.type));
      if (!item) return;
      const f = item.getAsFile();
      if (!f) return;
      e.preventDefault();
      if (!imgs.A) loadSlot('A', f);
      else if (!imgs.B) loadSlot('B', f);
      else ctx.toast('两张图片都已就绪，点击 A 或 B 卡片可更换');
    }
    document.addEventListener('paste', onPaste);

    modeEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-mode]') : null;
      if (!btn) return;
      mode = btn.dataset.mode;
      modeEl.querySelectorAll('[data-mode]').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      blendWrap.hidden = mode !== 'blend';
      draw();
    });
    blendIn.addEventListener('input', () => {
      blend = Math.max(0, Math.min(100, Number(blendIn.value) || 0));
      blendVal.textContent = blend + '%';
      draw();
    });

    function splitFromEvent(e) {
      const r = canvas.getBoundingClientRect();
      if (!r.width) return;
      split = Math.max(0.015, Math.min(0.985, (e.clientX - r.left) / r.width));
    }
    canvas.addEventListener('pointerdown', (e) => {
      if (mode !== 'slider' || !imgs.A || !imgs.B) return;
      e.preventDefault();
      dragging = true;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      splitFromEvent(e);
      draw();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      splitFromEvent(e);
      draw();
    });
    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    btnSwap.addEventListener('click', () => {
      if (!imgs.A || !imgs.B) return;
      const t = imgs.A; imgs.A = imgs.B; imgs.B = t;
      renderZone('A'); renderZone('B');
      draw();
      ctx.toast('已交换 A / B');
    });
    btnReset.addEventListener('click', () => {
      imgs.A = null; imgs.B = null;
      split = 0.5;
      renderZone('A'); renderZone('B');
      draw();
      ctx.toast('已清空对比图片');
    });
    btnDownload.addEventListener('click', async () => {
      if (!imgs.A || !imgs.B) return;
      try {
        const blob = await K.canvasToBlob(canvas, 'image/png');
        ctx.download('box-compare.png', blob);
        ctx.toast('已导出对比图 PNG');
      } catch (err) {
        ctx.toast('导出失败，请重试');
      }
    });

    renderZone('A');
    renderZone('B');
    draw();
    return function cleanup() {
      document.removeEventListener('paste', onPaste);
    };
  };

  /* @@V34_NEXT@@ */
})();