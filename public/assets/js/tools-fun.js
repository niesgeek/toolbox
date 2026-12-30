/* ==========================================================================
   cfi.ccwu.cc — Fun Box v2.2 (20 playful, local-first mini tools)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc, pad2 = K.pad2;

  const FUN = {
    storeGet(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (err) { return fallback; }
    },
    storeSet(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (err) { return false; }
    },
    localDateStr(d) {
      const dt = d || new Date();
      return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
    },
    parseLocalDate(str) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || ''));
      if (!m) return null;
      const y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3]);
      const dt = new Date(y, mo, d);
      if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
      return dt;
    },
    hash32(str) {
      let h = 2166136261 >>> 0;
      const s = String(str);
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 15;
      return h >>> 0;
    },
    rng(seed) {
      let a = (Number(seed) || 1) >>> 0;
      return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },
    pick(list) {
      return list[Math.floor(Math.random() * list.length)];
    },
    pickN(list, n, rand) {
      const pool = list.slice();
      const out = [];
      while (pool.length && out.length < n) {
        const idx = Math.floor((rand || Math.random)() * pool.length);
        out.push(pool.splice(idx, 1)[0]);
      }
      return out;
    },
    beep(ac, freq, dur, type, gain) {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(gain || 0.08, ac.currentTime + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + Math.max(0.03, dur));
      osc.connect(g); g.connect(ac.destination);
      osc.start(); osc.stop(ac.currentTime + Math.max(0.04, dur) + 0.02);
      return osc;
    }
  };

  /* ---------- Web Audio 音效引擎（骰子 / 博饼共用，纯合成不加载音频文件） ---------- */
  const SFX_STORE = 'boxwz_fun_sfx';
  let sfxAC = null, sfxBus = null, sfxBuf = null;
  function sfxOn() {
    try { return localStorage.getItem(SFX_STORE) !== 'off'; } catch (err) { return true; }
  }
  function sfxSet(on) {
    try { localStorage.setItem(SFX_STORE, on ? 'on' : 'off'); } catch (err) {}
    if (!on && sfxAC) { try { if (sfxAC.state === 'running') sfxAC.suspend(); } catch (err) {} }
  }
  function sfxGet() {
    if (!sfxOn()) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!sfxAC) {
      try {
        sfxAC = new AC();
        sfxBus = sfxAC.createGain();
        sfxBus.gain.value = 0.6;
        sfxBus.connect(sfxAC.destination);
      } catch (err) { sfxAC = null; sfxBus = null; return null; }
    }
    if (sfxAC.state === 'suspended') { try { sfxAC.resume(); } catch (err) {} }
    return sfxAC;
  }
  function sfxNoiseBuf(ac) {
    if (!sfxBuf) {
      const len = Math.max(1, Math.floor(ac.sampleRate * 0.5));
      sfxBuf = ac.createBuffer(1, len, ac.sampleRate);
      const data = sfxBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.18 * w) / 1.18;
        data[i] = w * 0.72 + last * 0.5;
      }
    }
    return sfxBuf;
  }
  function sfxClink(ac, when, dur, freq, q, gain, type) {
    try {
      const src = ac.createBufferSource();
      src.buffer = sfxNoiseBuf(ac);
      const f = ac.createBiquadFilter();
      f.type = type || 'bandpass';
      f.frequency.setValueAtTime(freq, when);
      f.Q.setValueAtTime(q, when);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      src.connect(f); f.connect(g); g.connect(sfxBus);
      src.start(when, Math.random() * 0.12, dur + 0.03);
    } catch (err) {}
  }
  function sfxTone(ac, when, freq, dur, type, gain, slide) {
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, when);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), when + dur);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      osc.connect(g); g.connect(sfxBus);
      osc.start(when); osc.stop(when + dur + 0.03);
    } catch (err) {}
  }
  function sfxDice(count, sec, bowl) {
    const ac = sfxGet();
    if (!ac) return;
    const t0 = ac.currentTime + 0.012;
    const dur = Math.max(0.22, Math.min(1.8, Number(sec) || 0.62));
    const n = Math.max(7, Math.min(24, Math.round(9 + (Number(count) || 2) * 1.5)));
    const rollEnd = dur * 0.84;
    for (let i = 0; i < n; i++) {
      const p = n > 1 ? i / (n - 1) : 0;
      const at = Math.max(t0, t0 + rollEnd * (0.04 + 0.92 * p) + (Math.random() - 0.5) * 0.02);
      if (bowl) {
        sfxClink(ac, at, 0.022 + Math.random() * 0.018, 3000 + Math.random() * 2300, 7 + Math.random() * 5, 0.028 + Math.random() * 0.042);
        if (i % 4 === 0) sfxTone(ac, at, 205 + Math.random() * 90, 0.032, 'sine', 0.024 + Math.random() * 0.018, 150);
      } else {
        sfxClink(ac, at, 0.026 + Math.random() * 0.02, 1450 + Math.random() * 1400, 3 + Math.random() * 3, 0.032 + Math.random() * 0.042);
        if (i % 3 === 0) sfxTone(ac, at, 155 + Math.random() * 70, 0.042, 'sine', 0.032 + Math.random() * 0.022, 95);
      }
    }
    const land = t0 + Math.max(0.14, dur * 0.9);
    if (bowl) {
      sfxClink(ac, land, 0.07, 2300 + Math.random() * 500, 4.5, 0.1);
      sfxClink(ac, land + 0.045, 0.052, 3300 + Math.random() * 600, 6, 0.055);
      sfxTone(ac, land, 188, 0.075, 'sine', 0.085, 110);
    } else {
      sfxClink(ac, land, 0.062, 1200 + Math.random() * 320, 2.8, 0.105);
      sfxClink(ac, land + 0.034, 0.04, 2300 + Math.random() * 450, 4.5, 0.048);
      sfxTone(ac, land, 118, 0.08, 'sine', 0.1, 64);
    }
  }
  function sfxAward(kind, delay) {
    const ac = sfxGet();
    if (!ac) return;
    const t = ac.currentTime + 0.012 + (Number(delay) || 0);
    if (kind === 'zhuang') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        sfxTone(ac, t + i * 0.085, f, i === 3 ? 0.52 : 0.28, 'triangle', 0.058);
        sfxTone(ac, t + i * 0.085, f * 2, 0.16, 'sine', 0.02);
      });
      sfxClink(ac, t + 0.25, 0.22, 5200, 1.2, 0.024, 'highpass');
    } else if (kind === 'prize') {
      sfxTone(ac, t, 659.25, 0.16, 'triangle', 0.046);
      sfxTone(ac, t + 0.085, 880, 0.24, 'triangle', 0.05);
    } else if (kind === 'final') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        sfxTone(ac, t + i * 0.095, f, i === 4 ? 0.55 : 0.26, 'triangle', 0.06);
        if (i === 4) sfxTone(ac, t + i * 0.095, f / 2, 0.6, 'sine', 0.035);
      });
      sfxClink(ac, t + 0.36, 0.34, 5600, 1.0, 0.026, 'highpass');
    } else if (kind === 'preview') {
      sfxClink(ac, t, 0.04, 1900, 3.2, 0.06);
      sfxTone(ac, t, 150, 0.06, 'sine', 0.05, 95);
    }
  }
  function sfxPreview() { sfxAward('preview'); }
  function sfxTick() {
    const ac = sfxGet();
    if (!ac) return;
    const t = ac.currentTime + 0.005;
    sfxClink(ac, t, 0.02, 1750 + Math.random() * 650, 4.5, 0.05);
    sfxTone(ac, t, 300 + Math.random() * 46, 0.022, 'square', 0.016, 170);
  }
  function sfxPage(longTurn) {
    const ac = sfxGet();
    if (!ac) return;
    const t = ac.currentTime + 0.008;
    const dur = longTurn ? 0.3 : 0.2;
    try {
      const src = ac.createBufferSource();
      src.buffer = sfxNoiseBuf(ac);
      const f = ac.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 1.1;
      f.frequency.setValueAtTime(680 + Math.random() * 160, t);
      f.frequency.exponentialRampToValueAtTime(2250 + Math.random() * 380, t + dur * 0.56);
      f.frequency.exponentialRampToValueAtTime(880, t + dur);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(longTurn ? 0.062 : 0.046, t + 0.032);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(sfxBus);
      src.start(t, Math.random() * 0.08, dur + 0.04);
    } catch (err) {}
    if (longTurn) sfxTone(ac, t, 96, 0.13, 'sine', 0.034, 62);
    sfxClink(ac, t + dur * 0.82, 0.036, 1750 + Math.random() * 450, 2.2, 0.026);
  }
  function sfxBox(kind) {
    const ac = sfxGet();
    if (!ac) return;
    const t = ac.currentTime + 0.008;
    sfxClink(ac, t, 0.028, 1600 + Math.random() * 500, 3.2, 0.055);
    sfxTone(ac, t, 145, 0.085, 'sine', 0.068, 82);
    try {
      const src = ac.createBufferSource();
      src.buffer = sfxNoiseBuf(ac);
      const f = ac.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 1.3;
      f.frequency.setValueAtTime(520, t + 0.025);
      f.frequency.exponentialRampToValueAtTime(2100, t + 0.17);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.072);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
      src.connect(f); f.connect(g); g.connect(sfxBus);
      src.start(t + 0.02, 0.02, 0.23);
    } catch (err) {}
    const d = t + 0.17;
    if (kind === 'hidden') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        sfxTone(ac, d + i * 0.078, f, i === 4 ? 0.52 : 0.25, 'triangle', 0.052);
        if (i === 4) sfxTone(ac, d + i * 0.078, f / 2, 0.55, 'sine', 0.03);
      });
      sfxClink(ac, d + 0.34, 0.32, 5600, 1.1, 0.026, 'highpass');
    } else if (kind === 'rare') {
      [659.25, 880, 1174.66].forEach((f, i) => {
        sfxTone(ac, d + i * 0.072, f, i === 2 ? 0.36 : 0.21, 'triangle', 0.047);
      });
      sfxClink(ac, d + 0.16, 0.18, 4800, 1.2, 0.018, 'highpass');
    } else {
      sfxTone(ac, d, 659.25, 0.15, 'triangle', 0.04);
      sfxTone(ac, d + 0.078, 880, 0.21, 'sine', 0.036);
    }
  }
  FUN.sfx = { on: sfxOn, set: sfxSet, dice: sfxDice, award: sfxAward, preview: sfxPreview, tick: sfxTick, page: sfxPage, box: sfxBox };

/* ---------- 01 · 答案之书 Book of Answers ---------- */
  const ANS_QUOTES = [
    ["现在就是最好的时机。", "Now is the best time."],
    ["先做五分钟，再决定要不要放弃。", "Do five minutes first, then decide."],
    ["答案在你已经忽略的那条消息里。", "The answer is in the message you ignored."],
    ["别问了，你心里其实有数。", "You already know the answer."],
    ["慢一点，反而会更快。", "Slow is smooth, smooth is fast."],
    ["今天先完成，明天再完美。", "Done today, perfect tomorrow."],
    ["你担心的那件事，八成不会发生。", "Most of what you worry about will not happen."],
    ["去喝杯水，再回来看看。", "Drink some water, then look again."],
    ["不要因为别人跑得快，就否定自己的路线。", "Do not judge your path by someone else's pace."],
    ["这件事值得你认真试一次。", "This is worth one serious try."],
    ["先睡一觉，宇宙会帮你整理思路。", "Sleep on it; the universe will sort the rest."],
    ["你已经比昨天更接近答案了。", "You are closer than you were yesterday."],
    ["别再改第三版了，第一版就挺好。", "Stop revising the third draft; the first was fine."],
    ["把一个大问题，拆成三个小问题。", "Split one big problem into three small ones."],
    ["直接问，被拒绝也比猜来猜去强。", "Just ask; a no beats guessing."],
    ["你的直觉这次是对的。", "Your gut is right this time."],
    ["先整理桌面，再整理心情。", "Clear the desk, then clear the mind."],
    ["不需要让所有人都满意。", "You do not need to please everyone."],
    ["这是成长，不是倒霉。", "This is growth, not bad luck."],
    ["发出去，然后不要再读一遍。", "Send it, and do not read it again."],
    ["今天适合说不。", "Today is a good day to say no."],
    ["多走两步，风景会不一样。", "Take a few more steps; the view changes."],
    ["答案不是 yes 就是 no，先选一个。", "The answer is yes or no; pick one."],
    ["等等看，但别等到忘了。", "Wait and see, but do not wait too long."],
    ["你缺的不是时间，是开始。", "What you lack is not time; it is a start."],
    ["把手机放远一点，答案会更清楚。", "Put your phone away; the answer gets clearer."],
    ["这次不妨听自己的。", "Listen to yourself this time."],
    ["先笑一下，事情没那么严重。", "Smile first; it is not that serious."],
    ["值得的人，不会让你一直猜。", "Someone who matters will not keep you guessing."],
    ["写下三个选项，划掉最不心动的。", "Write three options and cross out the least exciting one."],
    ["去散步，回来就有答案。", "Take a walk; the answer will be waiting."],
    ["你不需要更多信息，你需要决定。", "You do not need more data; you need a decision."],
    ["今天的运气藏在主动里。", "Today's luck hides in taking initiative."],
    ["如果你还在犹豫，说明还没那么想要。", "If you are still hesitating, you do not want it enough."],
    ["先照顾好自己的情绪，再处理事情。", "Feelings first, tasks second."],
    ["别把一次失误，当成全部结局。", "One mistake is not the whole story."],
    ["尝试一下，最坏也只是回到今天。", "Try it; the worst case is today."],
    ["该拒绝就拒绝，省下的时间是你的。", "Say no and keep your time."],
    ["把标准降低一点，快乐会多一点。", "Lower the bar a little; joy rises."],
    ["答案可能会晚到，但不会缺席。", "The answer may be late, but it will arrive."],
    ["先做最不想做的那件小事。", "Do the smallest dreaded task first."],
    ["你已经做得足够好了。", "You are already doing well enough."],
    ["今天不适合内耗，适合吃顿好的。", "Not a day for overthinking; a day for a good meal."],
    ["把「万一」改成「大不了」。", "Swap what if for so what."],
    ["别人怎么看，没那么重要。", "What others think matters less than you think."],
    ["先迈出一步，路会自己出现。", "Take one step and the road appears."],
    ["这次选让你轻松的那个。", "Choose the option that feels lighter."],
    ["别急着回复，先放十分钟。", "Do not reply yet; wait ten minutes."],
    ["你正在对的路上，只是还没看到路牌。", "You are on the right road; the sign is ahead."],
    ["买不买都行，那就先不买。", "If it is either way, skip it for now."],
    ["把注意力放回自己能控制的事。", "Put your focus back on what you control."],
    ["值得等的东西，值得多等一天。", "What is worth waiting for is worth one more day."],
    ["今天会遇到一件小确幸。", "A small good thing is on its way."],
    ["少想一点，多做一点。", "Think less, do more."],
    ["不要用别人的尺子量自己。", "Do not measure yourself with someone else's ruler."],
    ["说清楚你的需要，别让人猜。", "Say what you need; do not make people guess."],
    ["先保存，再继续折腾。", "Save first, then tinker."],
    ["这不是终点，只是拐弯。", "This is a turn, not the end."],
    ["把今天过好，明天自然接上。", "Live today well; tomorrow follows."],
    ["放弃不适合你的，也是一种收获。", "Letting go of the wrong fit is a gain."],
    ["给好运留个入口：先出门。", "Leave room for luck: go outside."],
    ["你不需要准备好，开始了就会准备。", "You do not need to be ready; starting makes you ready."],
    ["在心里说三遍：我值得。", "Say it three times: I am worth it."],
    ["有点乱也没关系，先走一步。", "It is okay to be messy; just take one step."],
    ["别回头看了，前面有新的。", "Do not look back; something new is ahead."],
    ["把这句当成提醒：休息一下。", "Take this as a reminder: rest."],
    ["做得到的就做，做不到的先放。", "Do what you can; park the rest."],
    ["你以为的来不及，其实刚刚好。", "What feels too late is right on time."],
    ["今天的好运关键词是：开口。", "Today's lucky word is: ask."],
    ["换个环境，答案会自己冒出来。", "Change the room; answers surface."],
    ["别急着证明自己，先享受过程。", "Do not rush to prove; enjoy the process."],
    ["这件事没有你想的那么糟。", "It is not as bad as it looks."],
    ["给未来的自己留一条好走的路。", "Leave an easier path for future you."],
    ["拒绝一次消耗，换来一整天清爽。", "One no buys a clear day."],
    ["选那个能让你早睡的决定。", "Pick the choice that lets you sleep early."],
    ["先承认想要，再谈可不可能。", "Admit you want it, then talk possibility."],
    ["你不需要解释第二次。", "You do not owe a second explanation."],
    ["把大目标写在纸上，它会变轻。", "Write the big goal down; it gets lighter."],
    ["今天的答案很简单：继续。", "Today's answer is simple: keep going."],
    ["认真吃饭，比什么都重要。", "Eat properly; that matters most."],
    ["不要因为害怕错过，就抓住所有。", "Do not grab everything out of fear of missing out."],
    ["先关掉一个标签页。", "Close one tab first."],
    ["你正在吸引和你同频的人。", "You are drawing in people on your wavelength."],
    ["如果它让你反复想起，就去试试。", "If it keeps coming back, try it."],
    ["把「应该」换成「想要」。", "Swap should for want."],
    ["今天适合把话说开。", "Today favors clearing the air."],
    ["答案不在搜索框里，在你动作里。", "The answer is in your action, not the search bar."],
    ["亏一点没关系，舒服最重要。", "A small loss is fine; comfort matters more."],
    ["你已经熬过更难的了。", "You have survived harder days."],
    ["比昨天早睡十分钟，就算赢。", "Ten minutes earlier to bed counts as a win."],
    ["把节奏还给自己。", "Take your pace back."],
    ["这次不解释，直接做给他们看。", "Skip the explanation; show them."],
    ["你担心的事，说出来就小一半。", "Say the worry aloud; it shrinks by half."],
    ["留一点空间，好事才放得进来。", "Leave some space for good things."],
    ["今天适合重启，不是重来。", "Reboot, do not restart."],
    ["慢慢来，比较快。", "Go slow to go fast."],
    ["选那个值得你多走几步的。", "Choose the one worth extra steps."],
    ["不要让三分钟热度羞愧你，它至少有热度。", "Do not shame your short burst of enthusiasm; it was heat."],
    ["先做对，再做好。", "Make it work, then make it good."],
    ["别在深夜做重大决定。", "Do not make big decisions late at night."],
    ["你比自己想象中更有余地。", "You have more room than you think."],
    ["与其纠结，不如设个期限。", "Set a deadline instead of agonizing."],
    ["今天的幸运藏在十分钟的专注里。", "Today's luck lives in ten focused minutes."],
    ["去窗边看看，世界不止这个屏幕。", "Look out the window; the world is bigger than this screen."],
    ["把请求说具体，别人更容易答应。", "Make the ask specific; people say yes more easily."],
    ["你已经够努力了，歇会儿不丢人。", "You have worked hard; resting is not shameful."],
    ["如果不确定，就选更善良的那边。", "When unsure, choose the kinder option."],
    ["先收拾一个小角落，运气会跟上。", "Tidy one small corner; luck follows."],
    ["这次不用赢，只要参与。", "You do not have to win; just show up."],
    ["别把明天的问题，提前搬到今晚。", "Do not move tomorrow's problems into tonight."],
    ["你需要的是一次深呼吸。", "What you need is one deep breath."],
    ["把「我不行」改成「我还没试」。", "Change I cannot to I have not tried."],
    ["真正在乎你的人，会主动靠近。", "People who care will move toward you."],
    ["先完成这一件，再去想下一件。", "Finish this one before thinking about the next."],
    ["今天适合把复杂的事变简单。", "Today favors making complex things simple."],
    ["你的努力没有清零，它在暗处累积。", "Your effort is not lost; it is compounding in the dark."],
    ["想要什么，就先给出什么。", "Give what you want to receive."],
    ["这件事可以被解决，也可以被放下。", "It can be solved or released."],
    ["答案已经在路上，别催。", "The answer is on its way; do not rush it."],
    ["相信自己一次，就这次。", "Trust yourself once, just this time."]
  ];

  BT.answers = function (root, ctx) {
    const total = ANS_QUOTES.length;
    root.innerHTML = `
      <div class="panel fun-answers" id="ansApp">
        <div class="ans-top">
          <div class="seg" id="ansLang" role="group" aria-label="答案语言">
            <button type="button" data-lang="zh" class="is-active">中文</button>
            <button type="button" data-lang="en">English</button>
          </div>
          <div class="ans-top-right">
            <label class="switch" for="ansSound"><input type="checkbox" id="ansSound" checked><span class="switch-track" aria-hidden="true"></span><span>翻书音效</span></label>
            <span class="badge">BOOK OF ANSWERS · ${total * 2} ENTRIES</span>
          </div>
        </div>
        <div class="ans-stage">
          <div class="ans-book" id="ansBook" role="group" aria-label="答案之书" tabindex="0">
            <div class="ans-cover">
              <div class="ans-cover-front" aria-hidden="true">
                <span class="ans-spine" aria-hidden="true"></span>
                <span class="ans-cover-frame" aria-hidden="true"></span>
                <span class="ans-cover-kicker">cfi.ccwu.cc · FUN BOX</span>
                <span class="ans-cover-emblem" aria-hidden="true">?</span>
                <span class="ans-cover-title">答案之书</span>
                <span class="ans-cover-rule" aria-hidden="true"></span>
                <span class="ans-cover-sub">BOOK OF ANSWERS</span>
                <span class="ans-cover-foot">${total} 组中英双语短答 · NO. 01</span>
              </div>
              <div class="ans-cover-back" id="ansLeft" inert>
                <div class="ans-page-head"><span class="ans-kicker">EX LIBRIS · 扉页</span><span class="ans-pg" id="ansPgL">P. ---</span></div>
                <div class="ans-left-body">
                  <span class="ans-left-mark" aria-hidden="true">?</span>
                  <label class="ans-q-label" for="ansQuestion">此刻，你想问什么？</label>
                  <input class="ans-q-input" id="ansQuestion" type="text" maxlength="60" placeholder="写在这里，或只在心里默念…" autocomplete="off" spellcheck="false">
                  <p class="ans-q-hint">问题只留在这台设备上，不联网、不上传。写好后，翻开右页看答案。</p>
                </div>
                <div class="ans-page-foot"><span>cfi.ccwu.cc · 答案之书</span><span>ONE QUESTION, ONE PAGE</span></div>
              </div>
            </div>
            <div class="ans-pages" id="ansPages" inert>
              <span class="ans-pages-edge" aria-hidden="true"></span>
              <div class="ans-page ans-page-right">
                <div class="ans-mobile-q">
                  <label class="ans-q-label" for="ansQuestionM">此刻，你想问什么？<span>可留空</span></label>
                  <input class="ans-q-input" id="ansQuestionM" type="text" maxlength="60" placeholder="写在这里，或只在心里默念…" autocomplete="off" spellcheck="false">
                </div>
                <div class="ans-page-head"><span class="ans-kicker">THE ANSWER · 答案</span><span class="ans-no" id="ansNo">NO. ---</span></div>
                <div class="ans-answer">
                  <span class="ans-quote-mark" aria-hidden="true">“</span>
                  <span class="ans-quote" id="ansQuote">先在心里默念你的问题，然后翻开这一页。</span>
                  <span class="ans-answer-rule" aria-hidden="true"></span>
                </div>
                <div class="ans-page-foot"><span id="ansFoot">CLICK TO OPEN · 点击翻开</span><span id="ansPager">P. --- / ${total}</span></div>
              </div>
            </div>
            <span class="ans-ribbon" aria-hidden="true"></span>
            <span class="ans-sheet" id="ansSheet" aria-hidden="true"></span>
          </div>
        </div>
        <div class="panel-actions ans-actions">
          <button class="btn btn-primary" type="button" id="ansOpen">翻开答案</button>
          <button class="btn btn-ghost" type="button" id="ansCopy">复制这句</button>
          <button class="btn btn-ghost" type="button" id="ansReset">合上书页</button>
        </div>
        <p class="hint ans-meta" id="ansMeta">内置 ${total} 组中英双语短答（共 ${total * 2} 条）· 纯本地随机，不联网 · 翻书音效在浏览器内实时合成。</p>
        <div class="ans-history-wrap">
          <div class="micro-label">RECENT FLIPS · 最近翻到的</div>
          <div class="ans-history" id="ansHistory"><span class="hint">还没有翻过，先问它一个问题。</span></div>
        </div>
      </div>`;

    const book = $('#ansBook', root);
    const pages = $('#ansPages', root);
    const leftPage = $('#ansLeft', root);
    const sheet = $('#ansSheet', root);
    const noEl = $('#ansNo', root);
    const quoteEl = $('#ansQuote', root);
    const footEl = $('#ansFoot', root);
    const pagerEl = $('#ansPager', root);
    const pgLEl = $('#ansPgL', root);
    const histEl = $('#ansHistory', root);
    const openBtn = $('#ansOpen', root);
    const soundChk = $('#ansSound', root);
    const qInputs = [$('#ansQuestion', root), $('#ansQuestionM', root)];
    const langBtns = $$('#ansLang button', root);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lang = 'zh';
    let current = -1;
    let revealed = false;
    let opened = false;
    let question = '';
    let history = [];
    let sheetTimer = 0;

    soundChk.checked = FUN.sfx.on();
    soundChk.addEventListener('change', () => {
      FUN.sfx.set(soundChk.checked);
      if (soundChk.checked) FUN.sfx.page(false);
      ctx.toast(soundChk.checked ? '翻书音效已开启' : '翻书音效已静音');
    });

    qInputs.forEach((inp) => {
      inp.addEventListener('input', () => {
        question = inp.value;
        qInputs.forEach((other) => { if (other !== inp && other.value !== question) other.value = question; });
      });
      inp.addEventListener('click', (e) => e.stopPropagation());
      inp.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          inp.blur();
          openPage();
        }
      });
    });

    function quoteText(item) {
      return Array.isArray(item) ? (lang === 'en' ? item[1] : item[0]) : String(item || '');
    }

    function paint() {
      langBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.lang === lang));
      book.classList.toggle('is-open', opened);
      pages.inert = !opened;
      leftPage.inert = !opened;
      if (opened) leftPage.removeAttribute('aria-hidden'); else leftPage.setAttribute('aria-hidden', 'true');
      book.setAttribute('aria-label', opened ? '答案之书，已翻开，点击书页再翻一页' : '答案之书，点击翻开');
      openBtn.textContent = opened ? '再翻一页' : '翻开答案';
      if (revealed && current >= 0) {
        const pad = String(current + 1).padStart(3, '0');
        quoteEl.textContent = quoteText(ANS_QUOTES[current]);
        noEl.textContent = `NO. ${pad}`;
        pagerEl.textContent = `P. ${pad} / ${total}`;
        pgLEl.textContent = `P. ${pad}`;
        footEl.textContent = lang === 'en' ? 'TAP THE PAGE · FLIP AGAIN' : '再点书页 · 再翻一页';
      } else {
        quoteEl.textContent = lang === 'en' ? 'Think of a question, then open this page.' : '先在心里默念你的问题，然后翻开这一页。';
        footEl.textContent = lang === 'en' ? 'CLICK TO OPEN · Open the book' : 'CLICK TO OPEN · 点击翻开';
        noEl.textContent = 'NO. ---';
        pagerEl.textContent = `P. --- / ${total}`;
        pgLEl.textContent = 'P. ---';
      }
      if (!history.length) {
        histEl.innerHTML = `<span class="hint">${lang === 'en' ? 'No flips yet. Ask it a question first.' : '还没有翻过，先问它一个问题。'}</span>`;
      } else {
        histEl.innerHTML = history.map((idx) => `<button type="button" class="ans-h-item" data-ans-idx="${idx}"><span class="ans-h-no">${String(idx + 1).padStart(3, '0')}</span><span>${esc(quoteText(ANS_QUOTES[idx]))}</span></button>`).join('');
      }
    }

    function flipTo(idx, animate, fromHistory) {
      const wasOpen = opened;
      current = idx;
      revealed = true;
      opened = true;
      if (!fromHistory) history = [idx].concat(history.filter((x) => x !== idx)).slice(0, 6);
      paint();
      if (animate && wasOpen) {
        if (!reduceMotion) {
          sheet.classList.remove('is-turning');
          void sheet.offsetWidth;
          sheet.classList.add('is-turning');
          window.clearTimeout(sheetTimer);
          sheetTimer = window.setTimeout(() => sheet.classList.remove('is-turning'), 560);
        }
        if (FUN.sfx.on()) FUN.sfx.page(false);
      } else if (animate && !wasOpen) {
        if (FUN.sfx.on()) FUN.sfx.page(true);
      }
    }

    function openPage() {
      let idx = K.randomInt(total);
      if (total > 1 && idx === current) idx = (idx + 1 + K.randomInt(total - 1)) % total;
      flipTo(idx, true, false);
    }

    openBtn.addEventListener('click', openPage);
    book.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('input, label, button, a')) return;
      if (opened && e.target instanceof Element && e.target.closest('.ans-cover-back')) return;
      openPage();
    });
    book.addEventListener('keydown', (e) => {
      if (e.target !== book) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openPage();
      }
    });
    $('#ansCopy', root).addEventListener('click', () => {
      if (!revealed || current < 0) { ctx.toast('先翻开一页，再复制答案'); return; }
      ctx.copy(quoteText(ANS_QUOTES[current]), '答案已复制');
    });
    $('#ansReset', root).addEventListener('click', () => {
      opened = false; revealed = false; current = -1; history = []; question = '';
      qInputs.forEach((inp) => { inp.value = ''; });
      sheet.classList.remove('is-turning');
      window.clearTimeout(sheetTimer);
      paint();
      ctx.toast('书本已合上');
    });
    langBtns.forEach((btn) => btn.addEventListener('click', () => {
      lang = btn.dataset.lang === 'en' ? 'en' : 'zh';
      paint();
    }));
    histEl.addEventListener('click', (e) => {
      const item = e.target instanceof Element ? e.target.closest('[data-ans-idx]') : null;
      if (!item) return;
      const idx = Number(item.dataset.ansIdx);
      if (Number.isInteger(idx) && idx >= 0 && idx < total) flipTo(idx, true, true);
    });

    paint();
    return () => {
      window.clearTimeout(sheetTimer);
    };
  };

/* ---------- 02 · 决定转盘 Decision Wheel ---------- */
  const WHEEL_DEFAULTS = {
    '工作日午饭': ['麻辣烫', '黄焖鸡', '沙县小吃', '牛肉面', '盖浇饭', '轻食沙拉', '兰州拉面', '便利店饭团'],
    '周末去哪': ['逛公园', '看电影', '咖啡馆', '书店', '爬山', '宅家打游戏', '逛展', '骑车'],
    '今晚做什么': ['早点睡', '看一集剧', '读 20 页书', '整理房间', '散步 30 分钟', '学点新东西', '打游戏', '发呆']
  };

  BT.wheel = function (root, ctx) {
    const saved = FUN.storeGet('box_wheel_v1', null);
    const lists = Object.assign({}, WHEEL_DEFAULTS, saved && saved.lists && typeof saved.lists === 'object' ? saved.lists : {});
    Object.keys(lists).forEach((key) => {
      if (!Array.isArray(lists[key]) || !lists[key].length) lists[key] = WHEEL_DEFAULTS['工作日午饭'].slice();
    });
    let active = saved && typeof saved.active === 'string' && Object.prototype.hasOwnProperty.call(lists, saved.active)
      ? saved.active : Object.keys(lists)[0];

    root.innerHTML = `
      <div class="panel fun-wheel" id="whApp">
        <div class="wheel-layout">
          <div class="wheel-stage">
            <span class="wheel-pointer" aria-hidden="true"></span>
            <canvas id="whCanvas" width="560" height="560" role="img" aria-label="决定转盘"></canvas>
            <button class="wheel-hub" id="whHub" type="button" aria-label="开始转动转盘">转</button>
          </div>
          <div class="wheel-side">
            <div class="field">
              <label class="field-label" for="whListSel">常用清单<span>保存在当前浏览器</span></label>
              <select class="select" id="whListSel"></select>
            </div>
            <div class="field">
              <label class="field-label" for="whItems">候选选项<span>每行一个，至少 2 个</span></label>
              <textarea class="textarea" id="whItems" rows="8" spellcheck="false" placeholder="每行写一个选项…"></textarea>
            </div>
            <div class="field">
              <label class="field-label" for="whNewName">新清单名称<span>留空则覆盖保存当前清单</span></label>
              <input class="input" id="whNewName" type="text" maxlength="20" placeholder="例如：周五晚上" autocomplete="off">
            </div>
            <div class="panel-actions">
              <button class="btn btn-primary" type="button" id="whSpin">开始转</button>
              <button class="btn btn-ghost btn-sm" type="button" id="whSave">保存清单</button>
              <button class="btn btn-ghost btn-sm" type="button" id="whNew">新建清单</button>
              <button class="btn btn-ghost btn-sm" type="button" id="whDel">删除当前</button>
            </div>
          </div>
        </div>
        <div class="wheel-result" id="whResult" aria-live="polite">
          <span class="micro-label">RESULT · 转盘结果</span>
          <strong id="whResultText">准备好了就点「开始转」</strong>
          <span class="hint" id="whResultHint">转盘会从当前候选里随机选出一项</span>
        </div>
        <div class="wheel-foot">
          <div class="switch-row">
            <label class="switch" for="whSound"><input type="checkbox" id="whSound" checked><span class="switch-track" aria-hidden="true"></span><span>转盘音效</span></label>
            <label class="switch" for="whRemove"><input type="checkbox" id="whRemove"><span class="switch-track" aria-hidden="true"></span><span>抽中后从本轮移出</span></label>
          </div>
          <button class="btn btn-ghost btn-xs" type="button" id="whResetRounds">恢复被移出的选项</button>
        </div>
        <p class="hint">选择困难的时候，把决定交给转盘。清单保存在本机 localStorage；转动由 Web Crypto 随机数驱动，不依赖网络。转动咔哒声与结果提示音由 Web Audio 实时合成，可用「转盘音效」开关静音。</p>
      </div>`;

    const canvas = $('#whCanvas', root);
    const c2d = canvas.getContext('2d');
    const listSel = $('#whListSel', root);
    const itemsEl = $('#whItems', root);
    const newNameEl = $('#whNewName', root);
    const spinBtn = $('#whSpin', root);
    const hubBtn = $('#whHub', root);
    const resultEl = $('#whResult', root);
    const resultText = $('#whResultText', root);
    const resultHint = $('#whResultHint', root);
    const removeChk = $('#whRemove', root);
    const soundChk = $('#whSound', root);
    soundChk.checked = FUN.sfx.on();
    soundChk.addEventListener('change', () => {
      FUN.sfx.set(soundChk.checked);
      if (soundChk.checked) FUN.sfx.tick();
      ctx.toast(soundChk.checked ? '转盘音效已开启' : '转盘音效已静音');
    });

    const PALETTE = ['#D4FF33', '#FFFFFF', '#E6E9DF', '#111111'];
    const TAU = Math.PI * 2;
    let rot = -0.35;
    let spinning = false;
    let rafId = 0;
    let lastItems = [];

    function persist() {
      FUN.storeSet('box_wheel_v1', { lists, active });
    }

    function readItems() {
      const seen = {};
      return itemsEl.value.split(/\r?\n/).map((s) => s.trim()).filter((s) => {
        if (!s || seen[s]) return false;
        seen[s] = true;
        return true;
      });
    }

    function drawWheel(items) {
      const n = items.length;
      const size = canvas.width;
      const cx = size / 2, cy = size / 2, R = size / 2 - 12;
      c2d.clearRect(0, 0, size, size);
      c2d.save();
      c2d.translate(cx, cy);
      c2d.beginPath();
      c2d.arc(0, 0, R, 0, TAU);
      c2d.fillStyle = '#FFFFFF';
      c2d.fill();
      if (!n) {
        c2d.fillStyle = '#111111';
        c2d.textAlign = 'center';
        c2d.textBaseline = 'middle';
        c2d.font = '700 20px "Inter Variable", sans-serif';
        c2d.fillText('先写下至少 2 个候选', 0, 0);
        c2d.restore();
        c2d.beginPath(); c2d.arc(cx, cy, R, 0, TAU);
        c2d.lineWidth = 3; c2d.strokeStyle = '#111111'; c2d.stroke();
        return;
      }
      const step = TAU / n;
      for (let i = 0; i < n; i++) {
        const a0 = -Math.PI / 2 + rot + i * step;
        const a1 = a0 + step;
        const fill = PALETTE[i % PALETTE.length];
        c2d.beginPath();
        c2d.moveTo(0, 0);
        c2d.arc(0, 0, R, a0, a1);
        c2d.closePath();
        c2d.fillStyle = fill;
        c2d.fill();
        c2d.lineWidth = 1.5;
        c2d.strokeStyle = '#111111';
        c2d.stroke();
        if (n <= 40) {
          const mid = a0 + step / 2;
          let label = items[i];
          const maxChars = n > 16 ? 6 : (n > 10 ? 8 : 11);
          if (Array.from(label).length > maxChars) label = Array.from(label).slice(0, maxChars - 1).join('') + '…';
          c2d.save();
          c2d.rotate(mid);
          c2d.textAlign = 'right';
          c2d.textBaseline = 'middle';
          const fs = n <= 6 ? 22 : (n <= 10 ? 18 : (n <= 16 ? 15 : 12));
          c2d.font = `700 ${fs}px "Inter Variable", "PingFang SC", "Microsoft YaHei", sans-serif`;
          c2d.fillStyle = fill === '#111111' ? '#FFFFFF' : '#111111';
          c2d.fillText(label, R - 24, 0);
          c2d.restore();
        }
      }
      c2d.restore();
      c2d.beginPath();
      c2d.arc(cx, cy, R, 0, TAU);
      c2d.lineWidth = 3;
      c2d.strokeStyle = '#111111';
      c2d.stroke();
      c2d.beginPath();
      c2d.arc(cx, cy, 58, 0, TAU);
      c2d.fillStyle = '#FFFFFF';
      c2d.fill();
      c2d.lineWidth = 2;
      c2d.strokeStyle = '#111111';
      c2d.stroke();
    }

    function updateFromTextarea() {
      const items = readItems();
      lastItems = items;
      drawWheel(items);
      if (spinning) return;
      if (!items.length) {
        resultEl.classList.remove('is-win');
        resultText.textContent = '先写几个候选吧';
        resultHint.textContent = '每行一个选项，至少 2 个才能转动';
      } else if (!resultEl.classList.contains('is-win')) {
        resultText.textContent = `已就绪 · ${items.length} 个候选`;
        resultHint.textContent = '点「开始转」或转盘中间的「转」';
      }
      spinBtn.disabled = items.length < 2;
      hubBtn.disabled = items.length < 2;
    }

    function renderListSelect() {
      listSel.innerHTML = Object.keys(lists).map((name) => `<option value="${esc(name)}"${name === active ? ' selected' : ''}>${esc(name)} (${lists[name].length})</option>`).join('');
    }

    function loadActive(preferred) {
      const name = typeof preferred === 'string' ? preferred : active;
      active = Object.prototype.hasOwnProperty.call(lists, name) ? name : Object.keys(lists)[0];
      renderListSelect();
      itemsEl.value = lists[active].join('\n');
      resultEl.classList.remove('is-win');
      resultText.textContent = `已就绪 · ${lists[active].length} 个候选`;
      resultHint.textContent = '点「开始转」或转盘中间的「转」';
      updateFromTextarea();
      persist();
    }

    function normalizeAngle(a) {
      return ((a % TAU) + TAU) % TAU;
    }

    function finishSpin(items, index) {
      spinning = false;
      spinBtn.disabled = false;
      hubBtn.disabled = false;
      hubBtn.textContent = '转';
      spinBtn.textContent = '再转一次';
      const chosen = items[index];
      resultEl.classList.add('is-win');
      resultText.textContent = chosen;
      resultHint.textContent = `从 ${items.length} 个候选里选出 · 已转到「${chosen}」`;
      if (removeChk.checked) {
        const rest = items.filter((x) => x !== chosen);
        if (rest.length >= 2) {
          itemsEl.value = rest.join('\n');
          drawWheel(rest);
          resultHint.textContent = `已从本轮移出 · 还剩 ${rest.length} 个候选`;
        } else {
          resultHint.textContent = '本轮候选不足 2 个，点「恢复被移出的选项」继续';
        }
      }
      if (FUN.sfx.on()) FUN.sfx.award('prize');
      ctx.toast(`转盘选中：${chosen}`);
    }

    function spin() {
      if (spinning) return;
      const items = readItems();
      if (items.length < 2) {
        resultEl.classList.remove('is-win');
        resultText.textContent = '至少需要 2 个候选';
        resultHint.textContent = '每行写一个选项后再转动';
        ctx.toast('至少写 2 个候选');
        return;
      }
      spinning = true;
      lastItems = items;
      resultEl.classList.remove('is-win');
      resultText.textContent = '转动中…';
      resultHint.textContent = '转盘正在减速，看看停在哪儿';
      spinBtn.disabled = true;
      hubBtn.disabled = true;
      hubBtn.textContent = '…';
      spinBtn.textContent = '转动中…';
      const n = items.length;
      const index = K.randomInt(n);
      const step = TAU / n;
      const targetLocal = normalizeAngle(-(index + 0.5) * step);
      const currentLocal = normalizeAngle(rot);
      const extra = 5 + K.randomInt(3);
      const delta = normalizeAngle(targetLocal - currentLocal) + extra * TAU;
      const startRot = rot;
      const duration = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 900 : 3300;
      const t0 = performance.now();
      let lastSeg = Math.floor(normalizeAngle(-startRot) / step) % n;
      if (FUN.sfx.on()) FUN.sfx.tick();
      function frame(now) {
        const t = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        rot = startRot + delta * eased;
        const seg = Math.floor(normalizeAngle(-rot) / step) % n;
        if (seg !== lastSeg) {
          lastSeg = seg;
          if (FUN.sfx.on()) FUN.sfx.tick();
        }
        drawWheel(items);
        if (t < 1) {
          rafId = window.requestAnimationFrame(frame);
        } else {
          rot = startRot + delta;
          drawWheel(items);
          finishSpin(items, index);
        }
      }
      rafId = window.requestAnimationFrame(frame);
    }

    listSel.addEventListener('change', () => {
      if (spinning) { listSel.value = active; return; }
      const current = readItems();
      if (current.length) lists[active] = current;
      loadActive(listSel.value);
    });
    itemsEl.addEventListener('input', () => {
      if (spinning) return;
      resultEl.classList.remove('is-win');
      updateFromTextarea();
    });
    spinBtn.addEventListener('click', spin);
    hubBtn.addEventListener('click', spin);
    $('#whSave', root).addEventListener('click', () => {
      const items = readItems();
      if (items.length < 2) { ctx.toast('至少写 2 个候选再保存'); return; }
      const wanted = newNameEl.value.trim();
      if (wanted) {
        if (Object.prototype.hasOwnProperty.call(lists, wanted) && wanted !== active) {
          ctx.toast(`清单「${wanted}」已存在，换个名字`);
          return;
        }
        const old = active;
        lists[wanted] = items;
        if (wanted !== old && lists[old] && !lists[old].length) delete lists[old];
        active = wanted;
        newNameEl.value = '';
      } else {
        lists[active] = items;
      }
      persist();
      renderListSelect();
      updateFromTextarea();
      ctx.toast(wanted ? `已保存到本机：${wanted}` : `已保存清单「${active}」`);
    });
    $('#whNew', root).addEventListener('click', () => {
      const name = newNameEl.value.trim();
      if (!name) { ctx.toast('先在「新清单名称」里填个名字'); newNameEl.focus(); return; }
      if (Object.prototype.hasOwnProperty.call(lists, name)) { ctx.toast(`清单「${name}」已经存在`); return; }
      const items = readItems();
      lists[name] = items.length >= 2 ? items : ['选项 A', '选项 B', '选项 C'];
      newNameEl.value = '';
      persist();
      loadActive(name);
      ctx.toast(`已新建清单「${name}」`);
    });
    $('#whDel', root).addEventListener('click', () => {
      const names = Object.keys(lists);
      if (names.length <= 1) { ctx.toast('至少要保留一只清单'); return; }
      const gone = active;
      delete lists[gone];
      persist();
      loadActive(Object.keys(lists)[0]);
      ctx.toast(`已删除清单「${gone}」`);
    });
    $('#whResetRounds', root).addEventListener('click', () => {
      if (spinning) return;
      itemsEl.value = (lists[active] || []).join('\n');
      resultEl.classList.remove('is-win');
      resultText.textContent = `已恢复 · ${(lists[active] || []).length} 个候选`;
      resultHint.textContent = '被移出的选项回来了';
      updateFromTextarea();
      ctx.toast('已恢复本轮选项');
    });

    loadActive(active);

    return () => { window.cancelAnimationFrame(rafId); };
  };

/* ---------- 03 · 赛博木鱼 Cyber Muyu ---------- */
  BT.muyu = function (root, ctx) {
    root.innerHTML = `
      <div class="panel fun-muyu" id="myApp">
        <div class="muyu-top">
          <div class="stat-tiles">
            <div class="stat-tile is-main"><small>MERIT · 本次功德</small><strong id="myCount">0</strong><span id="mySub">功德 +1</span></div>
            <div class="stat-tile"><small>TOTAL · 累计功德</small><strong id="myTotal">0</strong><span>保存在本机</span></div>
            <div class="stat-tile"><small>COMBO · 连击</small><strong id="myCombo">0</strong><span>1.2 秒内连敲</span></div>
            <div class="stat-tile"><small>BEST · 最高连击</small><strong id="myBest">0</strong><span>本次会话</span></div>
          </div>
          <label class="switch" for="mySound"><input type="checkbox" id="mySound" checked><span class="switch-track" aria-hidden="true"></span><span>木鱼音效</span></label>
        </div>
        <div class="muyu-stage">
          <div class="muyu-float" id="myFloat" aria-hidden="true"></div>
          <button class="muyu-btn" id="myBtn" type="button" aria-label="敲木鱼，功德加一">
            <span class="muyu-px" aria-hidden="true">
              <svg viewBox="0 0 24 16" shape-rendering="crispEdges" focusable="false">
                <rect x="6" y="1" width="12" height="2" fill="#111111"/>
                <rect x="3" y="3" width="18" height="2" fill="#111111"/>
                <rect x="1" y="5" width="21" height="6" fill="#111111"/>
                <rect x="3" y="11" width="18" height="2" fill="#111111"/>
                <rect x="6" y="13" width="12" height="2" fill="#111111"/>
                <rect x="7" y="5" width="12" height="2" fill="#D4FF33"/>
                <rect x="8" y="7" width="2" height="2" fill="#111111"/>
                <rect x="14" y="7" width="2" height="2" fill="#111111"/>
                <rect x="10" y="9" width="5" height="2" fill="#D4FF33"/>
                <rect x="17" y="0" width="5" height="2" fill="#111111"/>
                <rect x="19" y="2" width="2" height="5" fill="#111111"/>
                <rect x="16" y="0" width="2" height="1" fill="#D4FF33"/>
              </svg>
            </span>
            <span class="muyu-label">敲一下 · 功德 +1</span>
          </button>
          <p class="hint" id="myHint">点击木鱼，或按空格键；连续敲击会累积连击。</p>
        </div>
        <div class="muyu-combo-meter" aria-hidden="true"><i id="myMeter"></i></div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="myTen">连敲 10 下</button>
          <button class="btn btn-ghost" type="button" id="myReset">清零本次</button>
        </div>
        <div class="alert alert-info">功德是假的，开心是真的。计数器与木鱼音效全部在本地运行，不联网、不上传。</div>
      </div>`;

    const countEl = $('#myCount', root);
    const totalEl = $('#myTotal', root);
    const comboEl = $('#myCombo', root);
    const bestEl = $('#myBest', root);
    const subEl = $('#mySub', root);
    const meterEl = $('#myMeter', root);
    const floatEl = $('#myFloat', root);
    const btn = $('#myBtn', root);
    const soundChk = $('#mySound', root);

    let total = Number(FUN.storeGet('box_muyu_v1', 0)) || 0;
    let session = 0;
    let combo = 0;
    let bestCombo = 0;
    let lastHit = 0;
    let comboTimer = 0;
    let hitTimer = 0;
    let ac = null;

    function soundKnock() {
      if (!soundChk.checked) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!ac) ac = new AC();
        if (ac.state === 'suspended') ac.resume();
        const t = ac.currentTime;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(820, t);
        osc.frequency.exponentialRampToValueAtTime(310, t + 0.095);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.16, t + 0.007);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
        osc.connect(g); g.connect(ac.destination);
        osc.start(t); osc.stop(t + 0.17);
        const o2 = ac.createOscillator();
        const g2 = ac.createGain();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(170, t);
        g2.gain.setValueAtTime(0.11, t);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
        o2.connect(g2); g2.connect(ac.destination);
        o2.start(t); o2.stop(t + 0.12);
      } catch (err) { /* audio is optional */ }
    }

    function update() {
      countEl.textContent = String(session);
      totalEl.textContent = String(total);
      comboEl.textContent = String(combo);
      bestEl.textContent = String(bestCombo);
      subEl.textContent = combo > 1 ? `连击 ×${combo} · 功德 +1` : '功德 +1';
      meterEl.style.width = Math.min(100, combo * 10) + '%';
    }

    function spawnFloat(text) {
      if (floatEl.children.length > 10) floatEl.removeChild(floatEl.firstElementChild);
      const span = document.createElement('span');
      span.className = 'muyu-plus';
      span.textContent = text;
      span.style.left = (22 + K.randomInt(56)) + '%';
      floatEl.appendChild(span);
      window.setTimeout(() => { if (span.parentNode) span.parentNode.removeChild(span); }, 760);
    }

    function addMerit(amount, opts) {
      const n = amount || 1;
      const now = performance.now();
      if (session > 0 && now - lastHit <= 1200) combo += n;
      else combo = n;
      lastHit = now;
      session += n;
      total += n;
      if (combo > bestCombo) bestCombo = combo;
      FUN.storeSet('box_muyu_v1', total);
      spawnFloat('+' + n);
      btn.classList.remove('is-hit');
      void btn.offsetWidth;
      btn.classList.add('is-hit');
      window.clearTimeout(hitTimer);
      hitTimer = window.setTimeout(() => btn.classList.remove('is-hit'), 150);
      window.clearTimeout(comboTimer);
      comboTimer = window.setTimeout(() => {
        combo = 0;
        update();
      }, 1250);
      if (!opts || opts.sound !== false) soundKnock();
      update();
    }

    btn.addEventListener('click', () => addMerit(1));
    $('#myTen', root).addEventListener('click', () => addMerit(10));
    $('#myReset', root).addEventListener('click', () => {
      session = 0; combo = 0; bestCombo = 0; lastHit = 0;
      window.clearTimeout(comboTimer);
      floatEl.innerHTML = '';
      update();
      ctx.toast('本次功德已清零，累计功德保留');
    });
    soundChk.addEventListener('change', () => {
      if (soundChk.checked) {
        soundKnock();
        ctx.toast('木鱼音效已开启');
      } else {
        ctx.toast('木鱼音效已静音');
      }
    });

    function onKey(e) {
      if (e.code !== 'Space' && e.key !== ' ') return;
      const t = e.target;
      if (t instanceof Element && (t.closest('input, textarea, select, button, a, [contenteditable="true"]'))) return;
      e.preventDefault();
      addMerit(1);
    }
    document.addEventListener('keydown', onKey);

    update();
    return () => {
      document.removeEventListener('keydown', onKey);
      window.clearTimeout(comboTimer);
      window.clearTimeout(hitTimer);
      if (ac && ac.close) { try { ac.close(); } catch (err) { /* ignore */ } }
    };
  };

/* ---------- 04 · 程序员黄历 Dev Almanac ---------- */
  const AL_GOOD = [
    '重构一段旧代码', '写一个单元测试', '整理桌面与文件夹', '早睡一小时', '备份数据库', '散步 20 分钟',
    '喝够八杯水', '读 20 页书', '给代码写注释', '提交一个小 PR', '清理未读消息', '泡一杯热茶',
    '认真吃午饭', '把需求问清楚', '删掉不用的分支', '和同事同步进度', '做五分钟拉伸', '打开窗通风',
    '把待办减到三件', '复盘一次小失误', '提前十分钟出门', '用 Git stash 收尾', '给变量起个好名字',
    '关掉多余的标签页', '记录一个灵感', '为明天准备好衣服', '给朋友发条消息', '学会一个新快捷键',
    '把大任务拆成小步', '准点下班', '听一张完整的专辑', '整理下载文件夹', '夸自己一句', '检查一次依赖更新',
    '写三行日记', '专心发呆五分钟'
  ];
  const AL_BAD = [
    '直接改生产配置', '周五下午上线', '不写测试就发布', '删除远端分支', '熬夜到三点', '临睡前刷短视频',
    '在群里秒回情绪消息', '跳过备份', '把密码写在便签上', '需求没确认就开工', '连续开三小时会',
    '边吃饭边改 Bug', '在线上库执行 DELETE', '强行 force push', '忽略 code review 意见',
    '把临时方案当永久方案', '无限期推迟休息', '同时开二十个标签页', '用周一早晨发大版本',
    '不吃饭硬扛', '把焦虑当成动力', '承诺不可能的死线', '在深夜做重大决定', '省掉回滚方案',
    '关掉告警通知', '嘲笑别人的命名', '连喝三杯冰美式', '把全局变量当传家宝'
  ];
  const AL_POEMS = [
    ['上上签', '代码一次通过，线上风平浪静。'],
    ['上上签', '今天的 Bug 会自己说出原因。'],
    ['上上签', '键盘敲得噼啪响，思路一路通畅。'],
    ['上上签', '喝口水，再回来，问题就少了。'],
    ['上签', '灵感在你打开编辑器的那一刻抵达。'],
    ['上签', '评审一次过，合并零冲突。'],
    ['上签', '周报写得顺，会议按时散。'],
    ['上签', '今天适合提交一版小但确定的改动。'],
    ['上签', '把复杂留给系统，把轻松留给自己。'],
    ['中上签', '慢慢改，改着改着就对了。'],
    ['中上签', '一杯热茶，能救活半个下午。'],
    ['中上签', '今天适合把复杂问题删到只剩一行。'],
    ['中上签', '先提交，再优化，进度条会给你答案。'],
    ['中上签', '今天的文档会写得格外清楚。'],
    ['中上签', '灵感在散步时自动上线。'],
    ['中签', '测试跑得慢，但总会绿。'],
    ['中签', '记得 CSS 里也有诗，别只盯着控制台。'],
    ['中签', '需求会变，但你的午休值得守住。'],
    ['中签', '今天的关键词是：先保存。'],
    ['中签', '别跟环境较劲，重启试试。'],
    ['小吉签', '晚一点也没关系，路还在。'],
    ['小吉签', '关掉一个标签页，世界会安静一点。'],
    ['小吉签', '今天最好的算法是：休息。'],
    ['小吉签', '暂时跑不通，不代表永远跑不通。']
  ];
  const AL_COLORS = [
    ['荧光黄绿', '#D4FF33'], ['炭黑', '#111111'], ['雾白', '#FBFCFA'], ['薄荷', '#8FE3C0'],
    ['天空蓝', '#7CB7FF'], ['番茄', '#FF7A59'], ['琥珀', '#F4B942'], ['薰衣草', '#B79CFF'],
    ['莓果', '#F06C9B'], ['青灰', '#91A39A'], ['奶油', '#FFE7A3'], ['海盐', '#6ED3D8']
  ];
  const AL_KEYS = ['Ctrl + S', 'Ctrl + Z', 'Ctrl + F', 'Ctrl + R', 'Ctrl + D', 'Ctrl + /', 'Ctrl + Shift + P', '⌘ + K', 'Esc', 'Tab', 'Shift + Tab', 'Alt + ←'];
  const AL_PORTS = [3000, 3001, 3002, 4000, 4321, 5000, 5173, 5432, 6379, 7860, 8000, 8001, 8080, 8081, 8888, 9000, 9090, 9229, 11434, 27017];

  function almanacFor(dateStr) {
    const rng = FUN.rng(FUN.hash32('box-almanac-v1|' + dateStr));
    const [level, poem] = AL_POEMS[Math.floor(rng() * AL_POEMS.length)];
    const good = FUN.pickN(AL_GOOD, 3, rng);
    const bad = FUN.pickN(AL_BAD, 2, rng);
    const color = AL_COLORS[Math.floor(rng() * AL_COLORS.length)];
    const port = AL_PORTS[Math.floor(rng() * AL_PORTS.length)];
    const key = AL_KEYS[Math.floor(rng() * AL_KEYS.length)];
    const luckyNum = Math.floor(rng() * 100);
    const codeScore = 58 + Math.floor(rng() * 43);
    const slackScore = 50 + Math.floor(rng() * 50);
    const startHour = 8 + Math.floor(rng() * 12);
    return { level, poem, good, bad, color, port, key, luckyNum, codeScore, slackScore, hour: startHour };
  }

  BT.almanac = function (root, ctx) {
    root.innerHTML = `
      <div class="panel fun-almanac" id="alApp">
        <div class="al-head">
          <div class="al-head-copy">
            <div class="micro-label">DEV ALMANAC · 程序员黄历</div>
            <h2 class="al-date" id="alDate">----</h2>
            <p class="hint" id="alSub">按日期生成 · 同一天刷新结果一致</p>
          </div>
          <div class="al-date-pick">
            <div class="field">
              <label class="field-label" for="alDateInput">选择日期<span>支持回看与预演</span></label>
              <input class="input" type="date" id="alDateInput" min="1970-01-01" max="2099-12-31">
            </div>
          </div>
        </div>
        <div class="al-sign" id="alSign">
          <span class="badge badge-acid" id="alLevel">上上签</span>
          <strong id="alPoem">代码一次通过，线上风平浪静。</strong>
          <span class="hint" id="alSignSub">今日签文 · 本地确定性生成</span>
        </div>
        <div class="al-grid">
          <section class="al-card al-good" aria-labelledby="alGoodTitle">
            <div class="al-card-title" id="alGoodTitle"><span class="al-mark">宜</span><span>DO · 今天适合</span></div>
            <ul id="alGood"></ul>
          </section>
          <section class="al-card al-bad" aria-labelledby="alBadTitle">
            <div class="al-card-title" id="alBadTitle"><span class="al-mark">忌</span><span>DON'T · 尽量避开</span></div>
            <ul id="alBad"></ul>
          </section>
        </div>
        <div class="stat-tiles" id="alStats"></div>
        <div class="al-lucky">
          <div class="al-swatch-wrap">
            <span class="al-swatch" id="alSwatch" aria-hidden="true"></span>
            <div><span class="micro-label">LUCKY COLOR · 幸运色</span><strong id="alColor">--</strong></div>
          </div>
          <div><span class="micro-label">LUCKY PORT · 幸运端口</span><strong id="alPort">--</strong></div>
          <div><span class="micro-label">LUCKY KEY · 幸运快捷键</span><strong id="alKey">--</strong></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="alCopy">复制今日黄历</button>
          <button class="btn btn-ghost" type="button" id="alToday">回到今天</button>
          <button class="btn btn-ghost" type="button" id="alWhy">为什么不能重抽？</button>
        </div>
        <p class="hint">黄历由日期做确定性哈希生成：同一天无论刷新多少次结果都一样，换一天才会换一份。纯本地计算，仅供娱乐。</p>
      </div>`;

    const dateInput = $('#alDateInput', root);
    const dateEl = $('#alDate', root);
    const subEl = $('#alSub', root);
    const levelEl = $('#alLevel', root);
    const poemEl = $('#alPoem', root);
    const goodEl = $('#alGood', root);
    const badEl = $('#alBad', root);
    const statsEl = $('#alStats', root);
    const swatchEl = $('#alSwatch', root);
    const colorEl = $('#alColor', root);
    const portEl = $('#alPort', root);
    const keyEl = $('#alKey', root);
    let current = null;

    function render(dateStr) {
      const dt = FUN.parseLocalDate(dateStr);
      if (!dt) return false;
      const data = almanacFor(dateStr);
      const weeks = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
      const start = new Date(dt.getFullYear(), 0, 1);
      const dayOfYear = Math.floor((dt - start) / 86400000) + 1;
      const weekOfYear = Math.ceil(dayOfYear / 7);
      current = Object.assign({ dateStr, dt, week: weeks[dt.getDay()], dayOfYear }, data);
      dateInput.value = dateStr;
      dateEl.textContent = `${dateStr} · ${weeks[dt.getDay()]}`;
      subEl.textContent = `${dt.getFullYear()} 年第 ${dayOfYear} 天 · 第 ${weekOfYear} 周 · 同一天刷新结果一致`;
      levelEl.textContent = data.level;
      poemEl.textContent = data.poem;
      goodEl.innerHTML = data.good.map((item) => `<li><span class="al-dot" aria-hidden="true"></span><span>${esc(item)}</span></li>`).join('');
      badEl.innerHTML = data.bad.map((item) => `<li><span class="al-dot" aria-hidden="true"></span><span>${esc(item)}</span></li>`).join('');
      statsEl.innerHTML = K.statTiles([
        ['LUCKY NO. · 幸运数字', String(data.luckyNum).padStart(2, '0'), '今天多看它一眼'],
        ['CODE INDEX · 代码指数', data.codeScore + '%', '适合提交一个小改动'],
        ['SLACK INDEX · 摸鱼指数', data.slackScore + '%', '合理摸鱼，保护颈椎'],
        ['GOOD HOUR · 吉时', `${pad2(data.hour)}:00–${pad2(data.hour + 2)}:00`, '这段时间效率较高']
      ], 1);
      swatchEl.style.backgroundColor = data.color[1];
      colorEl.textContent = `${data.color[0]} ${data.color[1]}`;
      portEl.textContent = String(data.port);
      keyEl.textContent = data.key;
      return true;
    }

    dateInput.addEventListener('change', () => {
      if (!render(dateInput.value)) {
        ctx.toast('日期无效，已回到今天');
        render(FUN.localDateStr());
      }
    });
    $('#alToday', root).addEventListener('click', () => {
      render(FUN.localDateStr());
      ctx.toast('已回到今天');
    });
    $('#alWhy', root).addEventListener('click', () => {
      ctx.toast('黄历按日期固定，同一天不会变；想抽新的就等明天');
    });
    $('#alCopy', root).addEventListener('click', () => {
      if (!current) return;
      const text = [
        `【程序员黄历】${current.dateStr} ${current.week}`,
        `签文：${current.level} · ${current.poem}`,
        `宜：${current.good.join('、')}`,
        `忌：${current.bad.join('、')}`,
        `幸运数字：${current.luckyNum} ｜ 代码指数：${current.codeScore}% ｜ 摸鱼指数：${current.slackScore}%`,
        `幸运色：${current.color[0]} ${current.color[1]} ｜ 幸运端口：${current.port} ｜ 幸运快捷键：${current.key}`,
        '— cfi.ccwu.cc/almanac'
      ].join('\n');
      ctx.copy(text, '今日黄历已复制');
    });

    render(FUN.localDateStr());
  };

/* ---------- 05 · 像素画板 Pixel Art Pad ---------- */
  const PIXELPAD_16 = [
    '................',
    '.......+........',
    '......+++.......',
    '.......+........',
    '..###########...',
    '..#....+....#...',
    '..###########...',
    '..#+++++++++#...',
    '..#+#######+#...',
    '..#+++++++++#...',
    '..#+#######+#...',
    '..#+++++++++#...',
    '..###########...',
    '..###########...',
    '................',
    '................'
  ];
  const PIXELPAD_8 = [
    '........',
    '...+....',
    '..####..',
    '..#++#..',
    '..#++#..',
    '..####..',
    '........',
    '........'
  ];

  BT.pixelpad = function (root, ctx) {
    const PALETTE = [
      ['#111111', '墨黑'], ['#D4FF33', '荧光黄绿'], ['#FFFFFF', '纯白'],
      ['#9AA096', '石墨灰'], ['#FF7A59', '番茄'], ['#6AA9FF', '天空']
    ];
    root.innerHTML = `
      <div class="panel fun-pixelpad" id="ppApp">
        <div class="pp-toolbar">
          <div class="seg" id="ppSize" role="group" aria-label="网格尺寸">
            <button type="button" data-size="8">8 × 8</button>
            <button type="button" data-size="16" class="is-active">16 × 16</button>
            <button type="button" data-size="32">32 × 32</button>
          </div>
          <div class="seg" id="ppTool" role="group" aria-label="绘制工具">
            <button type="button" data-tool="pen" class="is-active">画笔</button>
            <button type="button" data-tool="eraser">橡皮</button>
          </div>
          <div class="pp-palette" id="ppPalette" role="group" aria-label="调色板"></div>
        </div>
        <div class="pp-workspace">
          <div class="pp-board-wrap">
            <div class="pp-grid" id="ppGrid" role="grid" aria-label="像素画布"></div>
          </div>
          <aside class="pp-side">
            <div class="pp-preview-box">
              <span class="micro-label">PREVIEW · 实时预览</span>
              <canvas id="ppPreview" width="256" height="256" aria-label="像素画预览"></canvas>
            </div>
            <div class="stat-tiles pp-stats">
              <div class="stat-tile"><small>SIZE</small><strong id="ppSizeLabel">16×16</strong><span>点阵网格</span></div>
              <div class="stat-tile"><small>FILLED</small><strong id="ppFilled">0</strong><span>已上色像素</span></div>
            </div>
            <div class="panel-actions pp-actions">
              <button class="btn btn-primary btn-sm" type="button" id="ppPng">导出 PNG</button>
              <button class="btn btn-ghost btn-sm" type="button" id="ppSvg">导出 SVG</button>
              <button class="btn btn-ghost btn-sm" type="button" id="ppUndo">撤销</button>
              <button class="btn btn-ghost btn-sm" type="button" id="ppSample">示例</button>
              <button class="btn btn-ghost btn-sm" type="button" id="ppClear">清空</button>
            </div>
            <p class="hint">按住鼠标或手指拖动可连续绘制；支持 6 色调色板。导出文件完全在浏览器本地生成。</p>
          </aside>
        </div>
      </div>`;

    const grid = $('#ppGrid', root);
    const preview = $('#ppPreview', root);
    const pctx = preview.getContext('2d');
    const paletteEl = $('#ppPalette', root);
    const sizeLabel = $('#ppSizeLabel', root);
    const filledEl = $('#ppFilled', root);
    const sizeSeg = $('#ppSize', root);
    const toolSeg = $('#ppTool', root);
    const undoBtn = $('#ppUndo', root);

    let size = 16;
    let colors = new Array(size * size).fill('');
    let tool = 'pen';
    let color = '#111111';
    let undoStack = [];
    let drawing = false;
    let strokeBase = null;
    let strokeChanged = false;
    let lastPointerTs = 0;

    paletteEl.innerHTML = PALETTE.map(([hex, name], i) =>
      `<button type="button" class="pp-swatch${i === 0 ? ' is-active' : ''}" data-color="${hex}" style="background-color:${hex}" title="${name}" aria-label="${name} ${hex}" aria-pressed="${i === 0 ? 'true' : 'false'}"></button>`
    ).join('');

    function updateMeta() {
      const filled = colors.reduce((n, c) => n + (c ? 1 : 0), 0);
      sizeLabel.textContent = `${size}×${size}`;
      filledEl.textContent = String(filled);
      undoBtn.disabled = undoStack.length === 0;
      const cs = 256 / size;
      pctx.clearRect(0, 0, 256, 256);
      pctx.fillStyle = '#FFFFFF';
      pctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const c = colors[y * size + x];
          if (c) { pctx.fillStyle = c; pctx.fillRect(x * cs, y * cs, cs, cs); }
        }
      }
      pctx.strokeStyle = 'rgba(17,17,17,0.08)';
      pctx.lineWidth = 1;
      for (let i = 1; i < size; i++) {
        pctx.beginPath(); pctx.moveTo(i * cs, 0); pctx.lineTo(i * cs, 256); pctx.stroke();
        pctx.beginPath(); pctx.moveTo(0, i * cs); pctx.lineTo(256, i * cs); pctx.stroke();
      }
    }

    function renderGrid() {
      grid.style.setProperty('--pp-n', String(size));
      grid.innerHTML = '';
      const frag = document.createDocumentFragment();
      for (let i = 0; i < size * size; i++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pp-cell';
        btn.dataset.i = String(i);
        btn.setAttribute('aria-label', `像素 ${i + 1}`);
        if (colors[i]) {
          btn.style.backgroundColor = colors[i];
          btn.classList.add('is-filled');
        }
        frag.appendChild(btn);
      }
      grid.appendChild(frag);
    }

    function paintCell(cell) {
      const i = Number(cell.dataset.i);
      if (!Number.isInteger(i) || i < 0 || i >= colors.length) return false;
      const next = tool === 'eraser' ? '' : color;
      if (colors[i] === next) return false;
      colors[i] = next;
      if (next) {
        cell.style.backgroundColor = next;
        cell.classList.add('is-filled');
      } else {
        cell.style.removeProperty('background-color');
        cell.classList.remove('is-filled');
      }
      strokeChanged = true;
      updateMeta();
      return true;
    }

    function pushUndo(snapshot) {
      undoStack.push(snapshot);
      if (undoStack.length > 30) undoStack.shift();
      undoBtn.disabled = false;
    }

    function cellFromPoint(x, y) {
      const el = document.elementFromPoint(x, y);
      if (!(el instanceof Element)) return null;
      const cell = el.closest('.pp-cell');
      if (!cell || !grid.contains(cell)) return null;
      return cell;
    }

    function endStroke() {
      if (!drawing) return;
      drawing = false;
      if (strokeChanged && strokeBase) pushUndo(strokeBase);
      strokeBase = null;
      strokeChanged = false;
      updateMeta();
      lastPointerTs = performance.now();
    }

    grid.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const cell = e.target instanceof Element ? e.target.closest('.pp-cell') : null;
      if (!cell) return;
      e.preventDefault();
      drawing = true;
      strokeBase = colors.slice();
      strokeChanged = false;
      paintCell(cell);
      lastPointerTs = performance.now();
      try { grid.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    grid.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const cell = cellFromPoint(e.clientX, e.clientY);
      if (cell) paintCell(cell);
    });
    grid.addEventListener('pointerup', endStroke);
    grid.addEventListener('pointercancel', endStroke);
    grid.addEventListener('click', (e) => {
      if (performance.now() - lastPointerTs < 450) return;
      const cell = e.target instanceof Element ? e.target.closest('.pp-cell') : null;
      if (!cell) return;
      const base = colors.slice();
      if (paintCell(cell)) {
        pushUndo(base);
        strokeChanged = false;
        updateMeta();
      }
    });

    sizeSeg.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-size]') : null;
      if (!btn) return;
      const next = Number(btn.dataset.size);
      if (![8, 16, 32].includes(next) || next === size) return;
      size = next;
      $$('button', sizeSeg).forEach((b) => b.classList.toggle('is-active', b === btn));
      colors = new Array(size * size).fill('');
      undoStack = [];
      drawing = false;
      lastPointerTs = 0;
      renderGrid();
      updateMeta();
      ctx.toast(`已切换到 ${size}×${size} 画布`);
    });

    toolSeg.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-tool]') : null;
      if (!btn) return;
      tool = btn.dataset.tool === 'eraser' ? 'eraser' : 'pen';
      $$('button', toolSeg).forEach((b) => b.classList.toggle('is-active', b === btn));
    });

    paletteEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-color]') : null;
      if (!btn) return;
      color = btn.dataset.color;
      $$('.pp-swatch', paletteEl).forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (tool === 'eraser') {
        tool = 'pen';
        $$('button', toolSeg).forEach((b) => b.classList.toggle('is-active', b.dataset.tool === 'pen'));
      }
    });

    $('#ppClear', root).addEventListener('click', () => {
      if (!colors.some(Boolean)) { ctx.toast('画布已经是空的'); return; }
      pushUndo(colors.slice());
      colors = new Array(size * size).fill('');
      renderGrid();
      updateMeta();
      ctx.toast('画布已清空，可撤销');
    });

    $('#ppUndo', root).addEventListener('click', () => {
      if (!undoStack.length) { ctx.toast('没有可以撤销的步骤'); return; }
      colors = undoStack.pop();
      renderGrid();
      updateMeta();
      ctx.toast('已撤销上一步');
    });

    $('#ppSample', root).addEventListener('click', () => {
      const base = colors.slice();
      let next = new Array(size * size).fill('');
      function place(ch, x, y, scale) {
        const col = ch === '+' ? '#D4FF33' : (ch === '#' ? '#111111' : (ch === 'o' ? '#FFFFFF' : ''));
        if (!col) return;
        for (let dy = 0; dy < scale; dy++) {
          for (let dx = 0; dx < scale; dx++) {
            const xx = x * scale + dx, yy = y * scale + dy;
            if (xx < size && yy < size) next[yy * size + xx] = col;
          }
        }
      }
      if (size === 8) {
        PIXELPAD_8.forEach((row, y) => row.split('').forEach((ch, x) => place(ch, x, y, 1)));
      } else {
        const scale = size === 32 ? 2 : 1;
        PIXELPAD_16.forEach((row, y) => row.split('').forEach((ch, x) => place(ch, x, y, scale)));
      }
      pushUndo(base);
      colors = next;
      renderGrid();
      updateMeta();
      ctx.toast('已载入像素百宝箱示例');
    });

    function exportPng() {
      const scale = 32;
      const cv = document.createElement('canvas');
      cv.width = size * scale;
      cv.height = size * scale;
      const c = cv.getContext('2d');
      c.fillStyle = '#FFFFFF';
      c.fillRect(0, 0, cv.width, cv.height);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const col = colors[y * size + x];
          if (!col) continue;
          c.fillStyle = col;
          c.fillRect(x * scale, y * scale, scale, scale);
        }
      }
      const dataUrl = cv.toDataURL('image/png');
      const bin = atob(dataUrl.split(',')[1]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      ctx.download(`pixel-art-${size}x${size}.png`, new Blob([bytes], { type: 'image/png' }), 'image/png');
      ctx.toast(`已导出 PNG · ${size * scale}×${size * scale}`);
    }

    function exportSvg() {
      const parts = [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${size * 32}" height="${size * 32}" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">`,
        `<rect width="${size}" height="${size}" fill="#FFFFFF"/>`
      ];
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const col = colors[y * size + x];
          if (col) parts.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${col}"/>`);
        }
      }
      parts.push('</svg>');
      ctx.download(`pixel-art-${size}x${size}.svg`, parts.join('\n'), 'image/svg+xml;charset=utf-8');
      ctx.toast('已导出 SVG 矢量文件');
    }

    $('#ppPng', root).addEventListener('click', exportPng);
    $('#ppSvg', root).addEventListener('click', exportSvg);

    renderGrid();
    updateMeta();
  };

/* ---------- 06 · 生命游戏 Conway's Game of Life ---------- */
  const LIFE_COLS = 40, LIFE_ROWS = 24, LIFE_CELL = 12;
  const LIFE_PRESETS = {
    glider: { name: '滑翔机', cells: [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]], ox: 18, oy: 10 },
    pulsar: {
      name: '脉冲星',
      rows: [
        '..OOO...OOO..', '.............', 'O....O.O....O', 'O....O.O....O', 'O....O.O....O',
        '..OOO...OOO..', '.............', '..OOO...OOO..', 'O....O.O....O', 'O....O.O....O',
        'O....O.O....O', '.............', '..OOO...OOO..'
      ],
      ox: 13, oy: 5
    },
    beacon: { name: '信标', rows: ['OO..', 'OO..', '..OO', '..OO'], ox: 18, oy: 10 },
    toad: { name: '蟾蜍', rows: ['.OOO', 'OOO.'], ox: 18, oy: 11 },
    lwss: { name: '轻量飞船', rows: ['.O..O', 'O....', 'O...O', 'OOOO.'], ox: 18, oy: 10 },
    gosper: {
      name: '高斯帕滑翔机枪',
      rle: [
        '24bo', '22bobo', '12b2o6b2o12b2o', '11bo3bo4b2o12b2o', '2o8bo5bo3b2o',
        '2o8bo3bob2o4bobo', '10bo5bo7bo', '11bo3bo', '12b2o'
      ],
      ox: 2, oy: 6
    }
  };

  function lifePatternCells(preset) {
    const out = [];
    if (preset.cells) {
      preset.cells.forEach(([x, y]) => out.push([preset.ox + x, preset.oy + y]));
    } else if (preset.rows) {
      preset.rows.forEach((row, y) => row.split('').forEach((ch, x) => {
        if (ch === 'O') out.push([preset.ox + x, preset.oy + y]);
      }));
    } else if (preset.rle) {
      preset.rle.forEach((row, y) => {
        let x = 0;
        const re = /(\d*)([bo])/g;
        let m;
        while ((m = re.exec(row))) {
          const n = m[1] ? Number(m[1]) : 1;
          if (m[2] === 'o') {
            for (let k = 0; k < n; k++) out.push([preset.ox + x + k, preset.oy + y]);
          }
          x += n;
        }
      });
    }
    return out.filter(([x, y]) => x >= 0 && x < LIFE_COLS && y >= 0 && y < LIFE_ROWS);
  }

  BT.life = function (root, ctx) {
    root.innerHTML = `
      <div class="panel fun-life" id="lfApp">
        <div class="life-toolbar">
          <div class="life-controls">
            <button class="btn btn-primary" type="button" id="lfStart">开始演化</button>
            <button class="btn btn-ghost btn-sm" type="button" id="lfStep">单步</button>
            <button class="btn btn-ghost btn-sm" type="button" id="lfRandom">随机播种</button>
            <button class="btn btn-ghost btn-sm" type="button" id="lfClear">清空</button>
            <div class="field life-speed">
              <label class="field-label" for="lfSpeed">速度</label>
              <select class="select select-sm" id="lfSpeed">
                <option value="320">慢</option>
                <option value="160" selected>中</option>
                <option value="70">快</option>
              </select>
            </div>
          </div>
          <div class="life-stats">
            <span class="badge" id="lfState">PAUSED</span>
            <span class="badge">GEN <b id="lfGen">0</b></span>
            <span class="badge badge-acid">ALIVE <b id="lfAlive">0</b></span>
          </div>
        </div>
        <div class="life-stage">
          <canvas id="lfCanvas" width="${LIFE_COLS * LIFE_CELL}" height="${LIFE_ROWS * LIFE_CELL}" aria-label="生命游戏画布：点击格子可切换细胞"></canvas>
        </div>
        <div class="life-presets-wrap">
          <span class="micro-label">PATTERNS · 经典图案</span>
          <div class="chip-row life-presets" id="lfPresets">
            <button class="chip is-active" type="button" data-preset="glider">滑翔机 Glider</button>
            <button class="chip" type="button" data-preset="pulsar">脉冲星 Pulsar</button>
            <button class="chip" type="button" data-preset="gosper">滑翔机枪 Gun</button>
            <button class="chip" type="button" data-preset="lwss">轻量飞船 LWSS</button>
            <button class="chip" type="button" data-preset="toad">蟾蜍 Toad</button>
            <button class="chip" type="button" data-preset="beacon">信标 Beacon</button>
          </div>
        </div>
        <p class="hint">规则只有四条：活细胞周围有 2 或 3 个邻居则存活；死细胞周围恰有 3 个邻居则复活；其余情况死亡。点击画布任意格子可手动增删细胞，切换图案或单步会重置代数。</p>
      </div>`;

    const canvas = $('#lfCanvas', root);
    const c2d = canvas.getContext('2d');
    const stateEl = $('#lfState', root);
    const genEl = $('#lfGen', root);
    const aliveEl = $('#lfAlive', root);
    const startBtn = $('#lfStart', root);
    const speedSel = $('#lfSpeed', root);
    const presetsEl = $('#lfPresets', root);

    let grid = new Uint8Array(LIFE_COLS * LIFE_ROWS);
    let gen = 0;
    let running = false;
    let loopTimer = 0;

    function indexOf(x, y) { return y * LIFE_COLS + x; }

    function aliveCount() {
      let n = 0;
      for (let i = 0; i < grid.length; i++) n += grid[i];
      return n;
    }

    function draw() {
      const w = canvas.width, h = canvas.height;
      c2d.fillStyle = '#FFFFFF';
      c2d.fillRect(0, 0, w, h);
      for (let y = 0; y < LIFE_ROWS; y++) {
        for (let x = 0; x < LIFE_COLS; x++) {
          const px = x * LIFE_CELL, py = y * LIFE_CELL;
          c2d.strokeStyle = '#ECEFE7';
          c2d.lineWidth = 1;
          c2d.strokeRect(px + 0.5, py + 0.5, LIFE_CELL - 1, LIFE_CELL - 1);
          if (grid[indexOf(x, y)]) {
            c2d.fillStyle = '#D4FF33';
            c2d.fillRect(px + 1, py + 1, LIFE_CELL - 2, LIFE_CELL - 2);
            c2d.strokeStyle = '#111111';
            c2d.lineWidth = 1;
            c2d.strokeRect(px + 1.5, py + 1.5, LIFE_CELL - 3, LIFE_CELL - 3);
          }
        }
      }
    }

    function refresh() {
      genEl.textContent = String(gen);
      aliveEl.textContent = String(aliveCount());
      stateEl.textContent = running ? 'RUNNING' : 'PAUSED';
      stateEl.classList.toggle('badge-solid', running);
      startBtn.textContent = running ? '暂停演化' : '开始演化';
    }

    function step() {
      const next = new Uint8Array(LIFE_COLS * LIFE_ROWS);
      for (let y = 0; y < LIFE_ROWS; y++) {
        for (let x = 0; x < LIFE_COLS; x++) {
          let n = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (!dx && !dy) continue;
              const nx = x + dx, ny = y + dy;
              if (nx >= 0 && nx < LIFE_COLS && ny >= 0 && ny < LIFE_ROWS) n += grid[indexOf(nx, ny)];
            }
          }
          const alive = grid[indexOf(x, y)] === 1;
          next[indexOf(x, y)] = (alive && (n === 2 || n === 3)) || (!alive && n === 3) ? 1 : 0;
        }
      }
      grid = next;
      gen += 1;
      draw();
      refresh();
    }

    function stopLoop(quiet) {
      running = false;
      window.clearTimeout(loopTimer);
      loopTimer = 0;
      refresh();
      if (!quiet) ctx.toast('已暂停演化');
    }

    function loop() {
      if (!running) return;
      step();
      if (aliveCount() === 0) {
        stopLoop(true);
        ctx.toast('所有细胞都安静了，换个图案或随机播种吧');
        return;
      }
      loopTimer = window.setTimeout(loop, Math.max(30, Number(speedSel.value) || 160));
    }

    function loadCells(cells, resetGen) {
      grid = new Uint8Array(LIFE_COLS * LIFE_ROWS);
      cells.forEach(([x, y]) => {
        if (x >= 0 && x < LIFE_COLS && y >= 0 && y < LIFE_ROWS) grid[indexOf(x, y)] = 1;
      });
      if (resetGen) gen = 0;
      draw();
      refresh();
    }

    function loadPreset(key) {
      const preset = LIFE_PRESETS[key];
      if (!preset) return;
      stopLoop(true);
      loadCells(lifePatternCells(preset), true);
      $$('[data-preset]', presetsEl).forEach((b) => b.classList.toggle('is-active', b.dataset.preset === key));
      ctx.toast(`${preset.name} 已就位，点「开始演化」看看`);
    }

    function setPresetActive(key) {
      $$('[data-preset]', presetsEl).forEach((b) => b.classList.toggle('is-active', b.dataset.preset === key));
    }

    startBtn.addEventListener('click', () => {
      if (running) { stopLoop(false); return; }
      if (aliveCount() === 0) { ctx.toast('先选一个图案或随机播种，再开始演化'); return; }
      running = true;
      refresh();
      loopTimer = window.setTimeout(loop, Math.max(30, Number(speedSel.value) || 160));
    });
    $('#lfStep', root).addEventListener('click', () => {
      if (running) stopLoop(true);
      setPresetActive('');
      step();
    });
    $('#lfRandom', root).addEventListener('click', () => {
      stopLoop(true);
      setPresetActive('');
      const cells = [];
      for (let y = 0; y < LIFE_ROWS; y++) {
        for (let x = 0; x < LIFE_COLS; x++) {
          if (K.randomInt(100) < 26) cells.push([x, y]);
        }
      }
      if (cells.length < 12) cells.push([15, 10], [16, 10], [17, 10], [16, 11], [17, 12]);
      loadCells(cells, true);
      ctx.toast('随机播下了新的细胞');
    });
    $('#lfClear', root).addEventListener('click', () => {
      stopLoop(true);
      setPresetActive('');
      loadCells([], true);
      ctx.toast('画布已清空');
    });
    presetsEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-preset]') : null;
      if (!btn) return;
      loadPreset(btn.dataset.preset);
    });
    speedSel.addEventListener('change', () => {
      if (running) { window.clearTimeout(loopTimer); loopTimer = window.setTimeout(loop, Math.max(30, Number(speedSel.value) || 160)); }
    });
    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = Math.floor((e.clientX - rect.left) / rect.width * LIFE_COLS);
      const y = Math.floor((e.clientY - rect.top) / rect.height * LIFE_ROWS);
      if (x < 0 || x >= LIFE_COLS || y < 0 || y >= LIFE_ROWS) return;
      grid[indexOf(x, y)] = grid[indexOf(x, y)] ? 0 : 1;
      setPresetActive('');
      draw();
      refresh();
    });

    loadCells(lifePatternCells(LIFE_PRESETS.glider), true);
    return () => { window.clearTimeout(loopTimer); };
  };

/* ---------- 07 · 反应速度测试 Reaction Time ---------- */
  BT.reaction = function (root, ctx) {
    const saved = FUN.storeGet('box_reaction_v1', null);
    let best = saved && typeof saved.best === 'number' && saved.best > 0 ? saved.best : null;
    let history = saved && Array.isArray(saved.history) ? saved.history.filter((x) => x && typeof x.ms === 'number').slice(0, 8) : [];

    root.innerHTML = `
      <div class="panel fun-reaction" id="rxApp">
        <div class="stat-tiles">
          <div class="stat-tile is-main"><small>LAST · 本次反应</small><strong id="rxLast">--</strong><span>毫秒 (ms)</span></div>
          <div class="stat-tile"><small>BEST · 最佳成绩</small><strong id="rxBest">--</strong><span>保存在本机</span></div>
          <div class="stat-tile"><small>RATING · 评价</small><strong id="rxRating">待测</strong><span id="rxRatingSub">点击开始</span></div>
          <div class="stat-tile"><small>RECORDS · 记录数</small><strong id="rxTries">0</strong><span>最近 8 次</span></div>
        </div>
        <button class="rx-pad" id="rxPad" type="button" data-state="idle" aria-live="polite">
          <span class="rx-pad-kicker" id="rxKicker">REACTION TEST</span>
          <strong class="rx-pad-text" id="rxText">准备好了吗？</strong>
          <span class="rx-pad-sub" id="rxSub">点击这里开始，等屏幕变绿后立刻再点一下</span>
        </button>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="rxStart">开始测试</button>
          <button class="btn btn-ghost" type="button" id="rxReset">清空记录</button>
        </div>
        <div class="rx-history-wrap">
          <div class="micro-label">RECENT · 最近成绩</div>
          <div class="rx-history" id="rxHistory"><span class="hint">还没有成绩，先来测一次。</span></div>
        </div>
        <p class="hint">等待阶段屏幕为红色，变绿的一瞬间立刻点击。计时使用 performance.now()，最佳成绩保存在本机浏览器，纯本地运行。</p>
      </div>`;

    const pad = $('#rxPad', root);
    const kicker = $('#rxKicker', root);
    const textEl = $('#rxText', root);
    const subEl = $('#rxSub', root);
    const lastEl = $('#rxLast', root);
    const bestEl = $('#rxBest', root);
    const ratingEl = $('#rxRating', root);
    const ratingSub = $('#rxRatingSub', root);
    const triesEl = $('#rxTries', root);
    const startBtn = $('#rxStart', root);
    const histEl = $('#rxHistory', root);

    let state = 'idle';
    let timer = 0;
    let goAt = 0;

    function ratingFor(ms) {
      if (ms < 180) return '闪电反应';
      if (ms < 240) return '职业选手';
      if (ms < 320) return '相当不错';
      if (ms < 420) return '正常发挥';
      return '慢热型';
    }

    function persist() {
      FUN.storeSet('box_reaction_v1', { best, history });
    }

    function renderStats() {
      lastEl.textContent = history.length ? history[0].ms + ' ms' : '--';
      bestEl.textContent = best ? best + ' ms' : '--';
      triesEl.textContent = String(history.length);
      if (history.length) {
        ratingEl.textContent = history[0].rating || ratingFor(history[0].ms);
        ratingSub.textContent = `最佳 ${best || history[0].ms} ms`;
      }
      if (!history.length) {
        histEl.innerHTML = '<span class="hint">还没有成绩，先来测一次。</span>';
      } else {
        histEl.innerHTML = history.map((item) => `<span class="rx-h-item"><strong>${esc(item.ms)}</strong> ms<span>${esc(item.rating || ratingFor(item.ms))}</span></span>`).join('');
      }
    }

    function setState(next) {
      state = next;
      pad.dataset.state = next;
    }

    function idlePad() {
      setState('idle');
      kicker.textContent = 'REACTION TEST';
      textEl.textContent = '准备好了吗？';
      subEl.textContent = '点击这里开始，等屏幕变绿后立刻再点一下';
    }

    function startTest() {
      if (state === 'waiting' || state === 'go') return;
      window.clearTimeout(timer);
      setState('waiting');
      kicker.textContent = 'WAIT...';
      textEl.textContent = '等它变绿…';
      subEl.textContent = '屏幕现在是红色，变绿后马上点这里';
      startBtn.disabled = true;
      startBtn.textContent = '等待中…';
      const delay = 900 + K.randomInt(1500);
      timer = window.setTimeout(() => {
        if (state !== 'waiting') return;
        setState('go');
        kicker.textContent = 'GO!';
        textEl.textContent = '现在点！';
        subEl.textContent = '越快越好，立刻点击这里';
        goAt = performance.now();
      }, delay);
    }

    function earlyClick() {
      window.clearTimeout(timer);
      setState('early');
      kicker.textContent = 'TOO SOON';
      textEl.textContent = '太早了！';
      subEl.textContent = '还没变绿就点了，点「重新开始」再来一次';
      ratingEl.textContent = '抢跑';
      ratingSub.textContent = '等变绿再点';
      startBtn.disabled = false;
      startBtn.textContent = '重新开始';
      ctx.toast('太早了，等变绿再点');
    }

    function finishTest() {
      const ms = Math.max(1, Math.round(performance.now() - goAt));
      const rating = ratingFor(ms);
      setState('result');
      kicker.textContent = 'RESULT';
      textEl.textContent = ms + ' ms';
      subEl.textContent = `${rating} · 再点一次继续测`;
      ratingEl.textContent = rating;
      ratingSub.textContent = `${ms} ms`;
      if (best == null || ms < best) best = ms;
      history.unshift({ ms, rating });
      history = history.slice(0, 8);
      persist();
      renderStats();
      tryBestUpdate();
      startBtn.disabled = false;
      startBtn.textContent = '再测一次';
      ctx.toast(`${ms} ms · ${rating}`);
    }

    function tryBestUpdate() {
      const isBest = history.length && best === history[0].ms;
      pad.classList.toggle('is-best', !!isBest);
    }

    pad.addEventListener('click', () => {
      if (state === 'waiting') { earlyClick(); return; }
      if (state === 'go') { finishTest(); return; }
      startTest();
    });
    startBtn.addEventListener('click', startTest);
    $('#rxReset', root).addEventListener('click', () => {
      window.clearTimeout(timer);
      best = null;
      history = [];
      persist();
      state = 'idle';
      idlePad();
      pad.classList.remove('is-best');
      ratingEl.textContent = '待测';
      ratingSub.textContent = '点击开始';
      startBtn.disabled = false;
      startBtn.textContent = '开始测试';
      renderStats();
      ctx.toast('记录已清空');
    });

    renderStats();
    return () => { window.clearTimeout(timer); };
  };

/* ---------- 08 · 打字速度与手感测试 Typing Test ---------- */
  const TY_WORDS = [
    'function', 'pixel', 'signal', 'matrix', 'keyboard', 'coffee', 'deploy', 'buffer', 'socket', 'render',
    'cloud', 'commit', 'branch', 'cache', 'latency', 'vector', 'module', 'cursor', 'packet', 'static',
    'layout', 'string', 'runtime', 'memory', 'canvas', 'prompt', 'server', 'window', 'object', 'filter',
    'syntax', 'script', 'engine', 'search', 'update', 'export', 'import', 'review', 'bridge', 'launch'
  ];
  const TY_CODE = [
    ['const pick = (list) => {', '  const i = Math.floor(Math.random() * list.length);', '  return list[i];', '};'].join('\n'),
    ['function debounce(fn, wait = 200) {', '  let timer;', '  return (...args) => {', '    clearTimeout(timer);', '    timer = setTimeout(() => fn(...args), wait);', '  };', '}'].join('\n'),
    ['const sum = (arr) =>', '  arr.reduce((acc, item) => acc + item, 0);', '', 'console.log(sum([1, 2, 3, 4]));'].join('\n'),
    ['async function load(url) {', '  const res = await fetch(url);', '  if (!res.ok) throw new Error(res.status);', '  return res.json();', '}'].join('\n')
  ];
  const TY_ZH = [
    '像素是构成数字世界的最小单位，一格格亮起来，就成了我们看见的屏幕。',
    '把复杂的事情拆成几步，先完成最小的一步，再回头看，路已经走了很远。',
    '慢一点没有关系，重要的是别停下来；今天的进度条，也会往前挪一小格。',
    '打开一只小盒子，找到顺手的工具，把时间留给真正重要的问题。',
    '写代码的时候记得喝水，离开屏幕五分钟，回来常常就有答案了。'
  ];

  BT.typing = function (root, ctx) {
    let best = Number(FUN.storeGet('box_typing_v1', 0)) || 0;

    root.innerHTML = `
      <div class="panel fun-typing" id="tyApp">
        <div class="ty-top">
          <div class="seg" id="tyMode" role="group" aria-label="文本类型">
            <button type="button" data-mode="words" class="is-active">英文单词</button>
            <button type="button" data-mode="code">代码片段</button>
            <button type="button" data-mode="zh">中文句子</button>
          </div>
          <div class="ty-controls">
            <label class="switch" for="tySound"><input type="checkbox" id="tySound"><span class="switch-track" aria-hidden="true"></span><span>键盘音效</span></label>
            <div class="field ty-time">
              <label class="field-label" for="tyTime">时长</label>
              <select class="select select-sm" id="tyTime">
                <option value="15" selected>15 秒</option>
                <option value="30">30 秒</option>
                <option value="60">60 秒</option>
              </select>
            </div>
            <button class="btn btn-primary btn-sm" type="button" id="tyStart">开始测试</button>
            <button class="btn btn-ghost btn-sm" type="button" id="tyNew">换一段</button>
            <button class="btn btn-ghost btn-sm" type="button" id="tyStop" disabled>提前结束</button>
          </div>
        </div>
        <div class="stat-tiles">
          <div class="stat-tile is-main"><small>WPM · 速度</small><strong id="tyWpm">0</strong><span>词 / 分钟</span></div>
          <div class="stat-tile"><small>ACCURACY · 准确率</small><strong id="tyAcc">100%</strong><span id="tyAccSub">0 / 0 字符</span></div>
          <div class="stat-tile"><small>TIME · 剩余时间</small><strong id="tyLeft">15s</strong><span id="tyStateSub">等待开始</span></div>
          <div class="stat-tile"><small>BEST · 最佳 WPM</small><strong id="tyBest">${best || 0}</strong><span>保存在本机</span></div>
        </div>
        <div class="ty-prompt" id="tyText" aria-live="polite"></div>
        <div class="field ty-input-wrap">
          <label class="field-label" for="tyInput">在这里打字<span id="tyHint">点击「开始测试」后开始计时</span></label>
          <textarea class="textarea textarea-mono" id="tyInput" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="点击「开始测试」后在这里输入…" disabled></textarea>
        </div>
        <div class="ty-result alert alert-ok" id="tyResult" hidden></div>
        <p class="hint">WPM 按「正确字符数 ÷ 5 ÷ 已用分钟」估算；准确率按正确字符 ÷ 已输入字符计算。最佳成绩保存在本机，输入内容不会上传。</p>
      </div>`;

    const modeSeg = $('#tyMode', root);
    const modeBtns = $$('#tyMode button', root);
    const timeSel = $('#tyTime', root);
    const soundChk = $('#tySound', root);
    const startBtn = $('#tyStart', root);
    const stopBtn = $('#tyStop', root);
    const promptEl = $('#tyText', root);
    const input = $('#tyInput', root);
    const wpmEl = $('#tyWpm', root);
    const accEl = $('#tyAcc', root);
    const accSub = $('#tyAccSub', root);
    const leftEl = $('#tyLeft', root);
    const stateSub = $('#tyStateSub', root);
    const bestEl = $('#tyBest', root);
    const resultEl = $('#tyResult', root);

    let mode = 'words';
    let prompt = '';
    let spans = [];
    let running = false;
    let finished = false;
    let startAt = 0;
    let finishedAt = 0;
    let duration = Number(timeSel.value) || 15;
    let tickTimer = 0;
    let lastPick = { words: '', code: -1, zh: -1 };
    let ac = null;

    function keyClick() {
      if (!soundChk.checked) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!ac) ac = new AC();
        if (ac.state === 'suspended') ac.resume();
        const t = ac.currentTime;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(1000 + K.randomInt(220), t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.035, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
        osc.connect(g); g.connect(ac.destination);
        osc.start(t); osc.stop(t + 0.04);
      } catch (err) { /* audio optional */ }
    }

    function makePrompt(kind) {
      if (kind === 'words') {
        const words = [];
        for (let i = 0; i < 28; i++) {
          let w = TY_WORDS[K.randomInt(TY_WORDS.length)];
          let guard = 0;
          while (words.length && w === words[words.length - 1] && guard++ < 8) w = TY_WORDS[K.randomInt(TY_WORDS.length)];
          words.push(w);
        }
        let text = words.join(' ');
        if (text === lastPick.words) text = words.slice(1).concat(words[0]).join(' ');
        lastPick.words = text;
        return text;
      }
      const pool = kind === 'code' ? TY_CODE : TY_ZH;
      let idx = K.randomInt(pool.length);
      if (idx === lastPick[kind]) idx = (idx + 1) % pool.length;
      lastPick[kind] = idx;
      return pool[idx];
    }

    function renderPrompt() {
      promptEl.classList.toggle('is-code', mode === 'code');
      promptEl.classList.toggle('is-zh', mode === 'zh');
      promptEl.innerHTML = '';
      spans = [];
      const frag = document.createDocumentFragment();
      for (let i = 0; i < prompt.length; i++) {
        const span = document.createElement('span');
        span.className = 'ty-ch';
        const ch = prompt[i];
        if (ch === '\n') {
          span.classList.add('ty-nl');
          span.textContent = '↵\n';
        } else {
          span.textContent = ch;
        }
        frag.appendChild(span);
        spans.push(span);
      }
      promptEl.appendChild(frag);
    }

    function elapsedSec(now) {
      if (!running && !finished) return 0;
      const end = finished ? finishedAt : (now || performance.now());
      return Math.min(duration, Math.max(0.05, (end - startAt) / 1000));
    }

    function compute(now) {
      const typed = input.value;
      const len = Math.min(typed.length, prompt.length);
      const total = typed.length;
      let correct = 0;
      for (let i = 0; i < len; i++) if (typed[i] === prompt[i]) correct++;
      const acc = total ? Math.round(correct / total * 100) : 100;
      const sec = elapsedSec(now);
      const wpm = sec > 0 ? Math.round((correct / 5) / (sec / 60)) : 0;
      return { typed, correct, total, acc, sec, wpm };
    }

    function updateView(now) {
      const stat = compute(now);
      const typed = stat.typed;
      for (let i = 0; i < spans.length; i++) {
        let cls = 'ty-ch';
        const ch = prompt[i];
        if (i < typed.length) cls += typed[i] === ch ? ' is-ok' : ' is-bad';
        else if (i === typed.length && running) cls += ' is-cur';
        if (ch === '\n') cls += ' ty-nl';
        spans[i].className = cls;
      }
      wpmEl.textContent = String(stat.wpm);
      accEl.textContent = stat.acc + '%';
      accSub.textContent = `${stat.correct} / ${stat.total} 字符`;
      if (running) {
        const remain = Math.max(0, Math.ceil(duration - (performance.now() - startAt) / 1000));
        leftEl.textContent = remain + 's';
      } else {
        leftEl.textContent = (finished ? 0 : duration) + 's';
      }
    }

    function stopTimer() {
      window.clearInterval(tickTimer);
      tickTimer = 0;
    }

    function finishTest(auto) {
      if (!running) return;
      running = false;
      finished = true;
      finishedAt = performance.now();
      stopTimer();
      input.disabled = true;
      stopBtn.disabled = true;
      timeSel.disabled = false;
      modeBtns.forEach((b) => { b.disabled = false; });
      startBtn.textContent = '重新开始';
      stateSub.textContent = auto ? '时间到' : '已提前结束';
      updateView(finishedAt);
      const stat = compute(finishedAt);
      resultEl.hidden = false;
      if (!stat.total) {
        resultEl.textContent = '还没开始输入就结束了，点「开始测试」再来一次。';
        return;
      }
      let msg = `本轮结束：${stat.wpm} WPM · 准确率 ${stat.acc}% · 正确 ${stat.correct}/${stat.total} 字符`;
      if (stat.correct >= 10 && stat.sec >= 2 && stat.wpm > best) {
        best = stat.wpm;
        FUN.storeSet('box_typing_v1', best);
        bestEl.textContent = String(best);
        msg += ' · 新纪录！';
      }
      resultEl.textContent = msg;
      ctx.toast(`WPM ${stat.wpm} · 准确率 ${stat.acc}%`);
    }

    function tick() {
      if (!running) return;
      const now = performance.now();
      if ((now - startAt) / 1000 >= duration) {
        finishTest(true);
        return;
      }
      updateView(now);
    }

    function startTest() {
      if (running) {
        stopTimer();
        running = false;
        finished = false;
      }
      window.clearInterval(tickTimer);
      duration = Number(timeSel.value) || 15;
      startAt = performance.now();
      finishedAt = 0;
      running = true;
      finished = false;
      input.value = '';
      input.disabled = false;
      stopBtn.disabled = false;
      timeSel.disabled = true;
      modeBtns.forEach((b) => { b.disabled = true; });
      startBtn.textContent = '重新开始';
      resultEl.hidden = true;
      stateSub.textContent = '进行中';
      updateView(startAt);
      input.focus();
      tickTimer = window.setInterval(tick, 100);
    }

    function resetIdle() {
      stopTimer();
      running = false;
      finished = false;
      duration = Number(timeSel.value) || 15;
      input.value = '';
      input.disabled = true;
      stopBtn.disabled = true;
      timeSel.disabled = false;
      modeBtns.forEach((b) => { b.disabled = false; });
      startBtn.textContent = '开始测试';
      resultEl.hidden = true;
      stateSub.textContent = '等待开始';
      prompt = makePrompt(mode);
      renderPrompt();
      updateView();
    }

    startBtn.addEventListener('click', startTest);
    stopBtn.addEventListener('click', () => finishTest(false));
    $('#tyNew', root).addEventListener('click', () => {
      resetIdle();
      ctx.toast('换了一段新文本');
    });
    timeSel.addEventListener('change', () => {
      if (running) return;
      resetIdle();
    });
    modeSeg.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-mode]') : null;
      if (!btn) return;
      if (running) { ctx.toast('先结束本轮测试，再切换文本类型'); return; }
      mode = btn.dataset.mode;
      modeBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      resetIdle();
    });
    input.addEventListener('input', () => {
      if (!running) return;
      updateView();
      const stat = compute();
      if (stat.correct >= prompt.length && input.value.length >= prompt.length) {
        finishTest(false);
      }
    });
    input.addEventListener('keydown', (e) => {
      if (!running || !soundChk.checked) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter') keyClick();
    });
    soundChk.addEventListener('change', () => {
      ctx.toast(soundChk.checked ? '键盘音效已开启' : '键盘音效已关闭');
    });

    resetIdle();

    return () => {
      stopTimer();
      if (ac && ac.close) { try { ac.close(); } catch (err) { /* ignore */ } }
    };
  };

/* ---------- 09 · 人生进度条 Life Progress Bar ---------- */
  BT.lifebar = function (root, ctx) {
    const saved = FUN.storeGet('box_lifebar_v1', null) || {};
    const init = {
      year: Number.isInteger(saved.year) && saved.year >= 1900 ? saved.year : 1995,
      month: Number.isInteger(saved.month) && saved.month >= 1 && saved.month <= 12 ? saved.month : 6,
      expectancy: Number.isInteger(saved.expectancy) && saved.expectancy >= 40 && saved.expectancy <= 120 ? saved.expectancy : 80,
      retire: Number.isInteger(saved.retire) && saved.retire >= 40 && saved.retire <= 80 ? saved.retire : 60
    };

    root.innerHTML = `
      <div class="panel fun-lifebar" id="lbApp">
        <div class="lb-form">
          <div class="field"><label class="field-label" for="lbYear">出生年份</label><input class="input input-num" id="lbYear" type="number" min="1900" max="2099" step="1" value="${init.year}"></div>
          <div class="field"><label class="field-label" for="lbMonth">出生月份</label><select class="select" id="lbMonth">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}"${init.month === i + 1 ? ' selected' : ''}>${i + 1} 月</option>`).join('')}</select></div>
          <div class="field"><label class="field-label" for="lbExpect">预期寿命<span>岁</span></label><input class="input input-num" id="lbExpect" type="number" min="40" max="120" step="1" value="${init.expectancy}"></div>
          <div class="field"><label class="field-label" for="lbRetire">退休年龄<span>岁</span></label><input class="input input-num" id="lbRetire" type="number" min="40" max="80" step="1" value="${init.retire}"></div>
          <button class="btn btn-primary" type="button" id="lbCalc">重新计算</button>
        </div>
        <div class="alert alert-error" id="lbError" hidden></div>
        <div class="stat-tiles">
          <div class="stat-tile is-main"><small>AGE · 当前年龄</small><strong id="lbAge">--</strong><span id="lbAgeSub">按出生年月计算</span></div>
          <div class="stat-tile"><small>THIS YEAR · 今年已过</small><strong id="lbYearPct">--</strong><span id="lbYearSub">--</span></div>
          <div class="stat-tile"><small>LIFE · 人生已过</small><strong id="lbLifePct">--</strong><span id="lbLifeSub">--</span></div>
          <div class="stat-tile"><small>RETIRE · 距离退休</small><strong id="lbRetireLeft">--</strong><span id="lbRetireSub">--</span></div>
        </div>
        <div class="lb-block">
          <div class="lb-block-head">
            <span class="micro-label">LIFE GRID · 人生方格（每格 1 年）</span>
            <span class="hint" id="lbGridNote">--</span>
          </div>
          <div class="lb-grid" id="lbGrid" role="img" aria-label="人生进度方格"></div>
          <div class="lb-legend">
            <span><i class="lb-dot is-passed"></i>已走过</span>
            <span><i class="lb-dot is-now"></i>今年</span>
            <span><i class="lb-dot is-retire"></i>退休节点</span>
            <span><i class="lb-dot is-future"></i>未来</span>
          </div>
        </div>
        <div class="lb-bars">
          <div><div class="progress-meta"><span>今年进度</span><span id="lbBarYearLabel">--</span></div><div class="progress"><i id="lbBarYear"></i></div></div>
          <div><div class="progress-meta"><span>人生进度</span><span id="lbBarLifeLabel">--</span></div><div class="progress"><i id="lbBarLife"></i></div></div>
          <div><div class="progress-meta"><span>到退休为止</span><span id="lbBarRetireLabel">--</span></div><div class="progress"><i id="lbBarRetire"></i></div></div>
        </div>
        <div class="lb-milestones" id="lbMilestones"></div>
        <p class="hint">按自然年与每月 1 日近似估算：每格代表一年，今年用荧光黄绿标出，退休节点带粗边框。计算完全在本地完成，出生年月只保存在当前浏览器。</p>
      </div>`;

    const yearEl = $('#lbYear', root);
    const monthEl = $('#lbMonth', root);
    const expectEl = $('#lbExpect', root);
    const retireEl = $('#lbRetire', root);
    const errorEl = $('#lbError', root);
    const gridEl = $('#lbGrid', root);
    const gridNote = $('#lbGridNote', root);
    const milestonesEl = $('#lbMilestones', root);

    yearEl.setAttribute('max', String(new Date().getFullYear()));

    function showError(msg) {
      errorEl.textContent = msg;
      errorEl.hidden = false;
    }

    function clearToDash() {
      $('#lbAge', root).textContent = '--';
      $('#lbAgeSub', root).textContent = '按出生年月计算';
      $('#lbYearPct', root).textContent = '--';
      $('#lbYearSub', root).textContent = '--';
      $('#lbLifePct', root).textContent = '--';
      $('#lbLifeSub', root).textContent = '--';
      $('#lbRetireLeft', root).textContent = '--';
      $('#lbRetireSub', root).textContent = '--';
    }

    function calc() {
      errorEl.hidden = true;
      const year = Number(yearEl.value);
      const month = Number(monthEl.value);
      const expectancy = Number(expectEl.value);
      const retire = Number(retireEl.value);
      const today = new Date();
      const curY = today.getFullYear();
      const curM = today.getMonth() + 1;
      if (!Number.isInteger(year) || year < 1900 || year > curY) { showError('请输入 1900 到当前年份之间的出生年份。'); clearToDash(); return; }
      if (!Number.isInteger(month) || month < 1 || month > 12) { showError('请选择 1–12 月之间的出生月份。'); clearToDash(); return; }
      if (year === curY && month > curM) { showError('出生年月不能晚于当前月份。'); clearToDash(); return; }
      if (!Number.isInteger(expectancy) || expectancy < 40 || expectancy > 120) { showError('预期寿命请输入 40–120 之间的整数。'); clearToDash(); return; }
      if (!Number.isInteger(retire) || retire < 40 || retire > 80) { showError('退休年龄请输入 40–80 之间的整数。'); clearToDash(); return; }
      if (retire > expectancy) { showError('退休年龄不能大于预期寿命，调整一下再算。'); clearToDash(); return; }

      const startOfToday = new Date(curY, today.getMonth(), today.getDate());
      const birth = new Date(year, month - 1, 1);
      const totalMonths = Math.max(0, (curY - year) * 12 + (today.getMonth() - (month - 1)));
      const ageYears = Math.floor(totalMonths / 12);
      const livedDays = Math.max(0, Math.floor((startOfToday - birth) / 86400000));
      const expectedDays = expectancy * 365.2425;
      const lifePct = Math.max(0, Math.min(100, livedDays / expectedDays * 100));
      const remainingDays = Math.max(0, Math.round(expectedDays - livedDays));

      const ys = new Date(curY, 0, 1);
      const ye = new Date(curY + 1, 0, 1);
      const daysInYear = Math.round((ye - ys) / 86400000);
      const yearDay = Math.floor((startOfToday - ys) / 86400000) + 1;
      const yearPct = Math.max(0, Math.min(100, yearDay / daysInYear * 100));

      const retireDate = new Date(year + retire, month - 1, 1);
      const retireMonths = (retireDate.getFullYear() - curY) * 12 + (retireDate.getMonth() - today.getMonth());
      const retired = retireMonths <= 0;
      const retireY = Math.floor(Math.max(0, retireMonths) / 12);
      const retireM = Math.max(0, retireMonths) % 12;
      const retireLeftText = retired ? '已退休' : (retireY > 0 ? `${retireY} 年 ${retireM} 个月` : `${retireM} 个月`);
      const retirePct = Math.max(0, Math.min(100, totalMonths / (retire * 12) * 100));

      const bdayThisYear = new Date(curY, month - 1, 1);
      let nextBday = bdayThisYear >= startOfToday ? bdayThisYear : new Date(curY + 1, month - 1, 1);
      const daysToBday = Math.max(0, Math.round((nextBday - startOfToday) / 86400000));

      $('#lbAge', root).textContent = `${ageYears} 岁`;
      $('#lbAgeSub', root).textContent = `已生活 ${totalMonths.toLocaleString('en-US')} 个月 · ${livedDays.toLocaleString('en-US')} 天`;
      $('#lbYearPct', root).textContent = `${yearPct.toFixed(1)}%`;
      $('#lbYearSub', root).textContent = `第 ${yearDay} / ${daysInYear} 天`;
      $('#lbLifePct', root).textContent = `${lifePct.toFixed(1)}%`;
      $('#lbLifeSub', root).textContent = `${livedDays.toLocaleString('en-US')} / ${Math.round(expectedDays).toLocaleString('en-US')} 天`;
      $('#lbRetireLeft', root).textContent = retireLeftText;
      $('#lbRetireSub', root).textContent = retired ? `已到 ${retire} 岁退休线` : `还有 ${retireMonths} 个月 · 按 ${retire} 岁退休`;
      $('#lbBarYear', root).style.width = yearPct.toFixed(1) + '%';
      $('#lbBarLife', root).style.width = lifePct.toFixed(1) + '%';
      $('#lbBarRetire', root).style.width = retirePct.toFixed(1) + '%';
      $('#lbBarYearLabel', root).textContent = `${yearPct.toFixed(1)}% · ${yearDay} / ${daysInYear} 天`;
      $('#lbBarLifeLabel', root).textContent = `${lifePct.toFixed(1)}% · 预期 ${expectancy} 岁`;
      $('#lbBarRetireLabel', root).textContent = retired ? `已达退休线 · ${retire} 岁` : `${retirePct.toFixed(1)}% · ${ageYears} / ${retire} 岁`;

      const cols = expectancy <= 80 ? 10 : 12;
      gridEl.style.setProperty('--lb-cols', String(cols));
      gridEl.innerHTML = '';
      const frag = document.createDocumentFragment();
      let lit = 0;
      for (let i = 0; i < expectancy; i++) {
        const cell = document.createElement('span');
        cell.className = 'lb-cell';
        let label = `第 ${i + 1} 岁`;
        if (i < ageYears) {
          cell.classList.add('is-passed');
          label += ' · 已走过';
          lit++;
        } else if (i === ageYears) {
          cell.classList.add('is-now');
          label += ' · 今年';
          lit++;
        } else {
          cell.classList.add('is-future');
          label += ' · 未来';
        }
        if (i === retire) {
          cell.classList.add('is-retire');
          label += ` · ${retire} 岁退休节点`;
        }
        cell.title = label;
        frag.appendChild(cell);
      }
      gridEl.appendChild(frag);
      gridEl.setAttribute('aria-label', `人生方格：共 ${expectancy} 格，当前 ${ageYears} 岁，已点亮 ${lit} 格`);
      gridNote.textContent = `${expectancy} 格 · 已点亮 ${lit} 格 · 每格 1 年`;
      if (ageYears >= expectancy) gridNote.textContent = `${expectancy} 格 · 已超过预期寿命，之后的每一天都是加时赛`;

      milestonesEl.innerHTML = K.kv([
        ['已走过天数', livedDays.toLocaleString('en-US') + ' 天'],
        ['预期寿命内剩余', remainingDays.toLocaleString('en-US') + ' 天'],
        ['已生活月数', totalMonths.toLocaleString('en-US') + ' 个月'],
        ['距离下个生日月', daysToBday === 0 ? '就是今天' : daysToBday + ' 天']
      ], true);

      FUN.storeSet('box_lifebar_v1', { year, month, expectancy, retire });
    }

    $('#lbCalc', root).addEventListener('click', calc);
    [yearEl, monthEl, expectEl, retireEl].forEach((el) => {
      el.addEventListener('change', calc);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); calc(); }
      });
    });

    calc();
  };

/* ---------- 10 · 摩尔斯电码发报机 Morse Telegraph ---------- */
  const MORSE_MAP = {
    A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
    K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
    U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
    '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....',
    '6': '-....', '7': '--...', '8': '---..', '9': '----.',
    '.': '.-.-.-', ',': '--..--', '?': '..--..', '/': '-..-.', "'": '.----.', '!': '-.-.--',
    '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-',
    '+': '.-.-.', '-': '-....-', '_': '..--.-', '"': '.-..-.', '$': '...-..-', '@': '.--.-.'
  };

  function toMorseCode(text) {
    const words = String(text || '').toUpperCase().split(/\s+/).filter(Boolean);
    return words.map((word) => word.split('').map((ch) => MORSE_MAP[ch] || '').filter(Boolean).join(' ')).filter(Boolean).join(' / ');
  }

  function morseTimeline(code, wpm) {
    const unit = 1200 / Math.max(4, wpm);
    const events = [];
    const words = String(code).split(' / ');
    let t = 0;
    words.forEach((word, wi) => {
      if (wi > 0) t += 7 * unit;
      const letters = word.split(' ').filter(Boolean);
      letters.forEach((letter, li) => {
        if (li > 0) t += 3 * unit;
        for (let si = 0; si < letter.length; si++) {
          if (si > 0) t += unit;
          const dur = (letter[si] === '-' ? 3 : 1) * unit;
          events.push({ start: t, end: t + dur });
          t += dur;
        }
      });
    });
    return events;
  }

  BT.telegraph = function (root, ctx) {
    root.innerHTML = `
      <div class="panel fun-telegraph" id="tgApp">
        <div class="tg-lamp-wrap">
          <div class="tg-lamp" id="tgLamp" aria-hidden="true">
            <span class="tg-lamp-stem"></span>
            <span class="tg-lamp-hood"></span>
            <span class="tg-lamp-core"></span>
            <span class="tg-lamp-label">SIGNAL LAMP</span>
          </div>
          <div class="tg-status-box">
            <span class="micro-label">TELEGRAPH · 发报机</span>
            <strong id="tgStatus">待机中 · 输入文字或按下电键</strong>
            <span class="hint" id="tgStatusSub">蜂鸣器音效由浏览器 Web Audio 实时合成</span>
          </div>
        </div>
        <div class="grid-2 tg-io">
          <div class="field">
            <label class="field-label" for="tgText">要发送的文字<span>支持 A–Z、0–9 与常用标点</span></label>
            <textarea class="textarea" id="tgText" rows="4" spellcheck="false" placeholder="例如：SOS">SOS</textarea>
            <div class="panel-actions">
              <button class="btn btn-primary btn-sm" type="button" id="tgPlay">播放发报</button>
              <button class="btn btn-ghost btn-sm" type="button" id="tgStop" disabled>停止</button>
              <button class="btn btn-ghost btn-sm" type="button" id="tgCopy">复制电码</button>
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="tgOut">摩尔斯电码<span id="tgLen">--</span></label>
            <textarea class="textarea textarea-mono tg-out" id="tgOut" readonly placeholder="摩尔斯电码会显示在这里"></textarea>
          </div>
        </div>
        <div class="tg-controls">
          <div class="field tg-speed">
            <label class="field-label" for="tgWpm">发报速度<span id="tgWpmLabel">18 WPM</span></label>
            <input type="range" id="tgWpm" min="8" max="30" value="18" step="1">
          </div>
          <label class="switch" for="tgSound"><input type="checkbox" id="tgSound" checked><span class="switch-track" aria-hidden="true"></span><span>蜂鸣器音效</span></label>
          <label class="switch" for="tgLight"><input type="checkbox" id="tgLight" checked><span class="switch-track" aria-hidden="true"></span><span>闪光灯模拟</span></label>
        </div>
        <div class="tg-keyer">
          <div class="tg-keyer-head">
            <span class="micro-label">MANUAL KEY · 手动电键</span>
            <span class="hint" id="tgKeyHint">点按「嘀」或「哒」，连起来就是一段电码</span>
          </div>
          <div class="tg-keyer-buttons">
            <button class="tg-key tg-key-dot" id="tgDot" type="button"><span class="tg-key-glyph">·</span><span>嘀 DOT</span></button>
            <button class="tg-key tg-key-dash" id="tgDash" type="button"><span class="tg-key-glyph">—</span><span>哒 DASH</span></button>
          </div>
          <div class="tg-keyer-out">
            <span class="micro-label">手键记录</span>
            <div class="tg-keyer-code" id="tgKeyOut" aria-live="polite">—</div>
            <div class="panel-actions">
              <button class="btn btn-ghost btn-xs" type="button" id="tgKeySpace">字母间隔 /</button>
              <button class="btn btn-ghost btn-xs" type="button" id="tgKeyClear">清空手键</button>
            </div>
          </div>
        </div>
        <div class="tg-legend">
          <span><b>·</b> 短音 dit</span>
          <span><b>—</b> 长音 dah</span>
          <span>字母之间 <b>/</b></span>
          <span>单词之间 <b>//</b></span>
        </div>
        <p class="hint">输入文字会即时转换为国际摩尔斯电码；播放时蜂鸣器与像素闪光灯同步。所有转换和音效均在本地完成，无需网络或麦克风。</p>
      </div>`;

    const textEl = $('#tgText', root);
    const outEl = $('#tgOut', root);
    const lenEl = $('#tgLen', root);
    const playBtn = $('#tgPlay', root);
    const stopBtn = $('#tgStop', root);
    const statusEl = $('#tgStatus', root);
    const statusSub = $('#tgStatusSub', root);
    const wpmRange = $('#tgWpm', root);
    const wpmLabel = $('#tgWpmLabel', root);
    const soundChk = $('#tgSound', root);
    const lightChk = $('#tgLight', root);
    const lamp = $('#tgLamp', root);
    const keyOut = $('#tgKeyOut', root);
    const dotBtn = $('#tgDot', root);
    const dashBtn = $('#tgDash', root);

    let playing = false;
    let playTimers = [];
    let playAc = null;
    let sentCount = 0;
    let keySeq = [];
    let keyTimers = [];
    let lampTimer = 0;
    let manualAc = null;

    function setLamp(on) {
      lamp.classList.toggle('is-on', !!on && lightChk.checked);
    }

    function currentWpm() {
      return Number(wpmRange.value) || 18;
    }

    function updateOut() {
      const code = toMorseCode(textEl.value);
      outEl.value = code;
      const chars = String(textEl.value || '').toUpperCase().replace(/\s+/g, '').split('').filter((ch) => MORSE_MAP[ch]).length;
      const signals = code.replace(/[^.\-]/g, '').length;
      lenEl.textContent = code ? `${chars} 个字符 · ${signals} 个信号` : '等待输入';
      return code;
    }

    function stopPlayback(silent) {
      const was = playing;
      playing = false;
      playTimers.forEach((id) => window.clearTimeout(id));
      playTimers = [];
      lamp.classList.remove('is-on');
      if (playAc) { try { playAc.close(); } catch (err) { /* ignore */ } playAc = null; }
      playBtn.disabled = false;
      stopBtn.disabled = true;
      if (was && !silent) {
        statusEl.textContent = '已停止发报';
        statusSub.textContent = '电键已松开，可以重新播放或按手键';
        ctx.toast('已停止发报');
      }
    }

    function finishPlayback(count, wpm) {
      playing = false;
      playTimers = [];
      lamp.classList.remove('is-on');
      playBtn.disabled = false;
      stopBtn.disabled = true;
      statusEl.textContent = '发报完成';
      statusSub.textContent = `共 ${count} 个信号 · ${wpm} WPM · 蜂鸣器与闪光灯同步完成`;
      ctx.toast('发报完成');
    }

    function play() {
      if (playing) return;
      const code = updateOut();
      if (!code) { ctx.toast('先输入要发送的文字'); return; }
      const wpm = currentWpm();
      const events = morseTimeline(code, wpm);
      if (!events.length) { ctx.toast('没有可发送的电码'); return; }
      playing = true;
      sentCount = 0;
      playBtn.disabled = true;
      stopBtn.disabled = false;
      statusEl.textContent = '正在发报…';
      statusSub.textContent = `共 ${events.length} 个信号 · ${wpm} WPM`;
      const endTime = events[events.length - 1].end;

      if (soundChk.checked) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) {
            playAc = new AC();
            if (playAc.state === 'suspended') playAc.resume();
            const t0 = playAc.currentTime + 0.06;
            events.forEach((ev) => {
              const osc = playAc.createOscillator();
              const g = playAc.createGain();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(650, t0 + ev.start / 1000);
              g.gain.setValueAtTime(0.0001, t0 + ev.start / 1000);
              g.gain.exponentialRampToValueAtTime(0.09, t0 + ev.start / 1000 + 0.008);
              g.gain.setValueAtTime(0.09, t0 + Math.max(ev.start / 1000 + 0.012, ev.end / 1000 - 0.008));
              g.gain.exponentialRampToValueAtTime(0.0001, t0 + ev.end / 1000);
              osc.connect(g); g.connect(playAc.destination);
              osc.start(t0 + ev.start / 1000);
              osc.stop(t0 + ev.end / 1000 + 0.02);
            });
          }
        } catch (err) { playAc = null; }
      }

      events.forEach((ev) => {
        playTimers.push(window.setTimeout(() => {
          if (!playing) return;
          setLamp(true);
          sentCount += 1;
          statusSub.textContent = `正在发送信号 ${sentCount} / ${events.length} · ${wpm} WPM`;
        }, Math.max(0, ev.start)));
        playTimers.push(window.setTimeout(() => {
          if (!playing) return;
          setLamp(false);
        }, ev.end));
      });
      playTimers.push(window.setTimeout(() => {
        if (!playing) return;
        finishPlayback(events.length, wpm);
      }, endTime + 80));
    }

    function renderKeySeq() {
      keyOut.textContent = keySeq.length ? keySeq.join(' ') : '—';
    }

    function manualKey(sym) {
      if (playing) { ctx.toast('正在播放发报，先停止再按手动电键'); return; }
      const wpm = currentWpm();
      const unit = 1200 / Math.max(4, wpm);
      const dur = (sym === '—' ? 3 : 1) * unit;
      keySeq.push(sym);
      renderKeySeq();
      statusEl.textContent = '手动电键发报中';
      statusSub.textContent = `已记录 ${keySeq.filter((s) => s !== '/').length} 个信号 · ${wpm} WPM`;
      if (soundChk.checked) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) {
            if (!manualAc) manualAc = new AC();
            if (manualAc.state === 'suspended') manualAc.resume();
            FUN.beep(manualAc, 650, dur / 1000, 'sine', 0.09);
          }
        } catch (err) { /* ignore */ }
      }
      if (lightChk.checked) {
        setLamp(true);
        window.clearTimeout(lampTimer);
        lampTimer = window.setTimeout(() => setLamp(false), dur + 30);
      }
    }

    textEl.addEventListener('input', () => {
      const wasPlaying = playing;
      if (wasPlaying) stopPlayback(true);
      updateOut();
      if (wasPlaying) {
        statusEl.textContent = '待机中 · 内容已更新';
        statusSub.textContent = '点击「播放发报」重新发送';
      }
    });
    playBtn.addEventListener('click', play);
    stopBtn.addEventListener('click', () => stopPlayback(false));
    $('#tgCopy', root).addEventListener('click', () => {
      if (!outEl.value) { ctx.toast('还没有可复制的电码'); return; }
      ctx.copy(outEl.value, '摩尔斯电码已复制');
    });
    wpmRange.addEventListener('input', () => {
      wpmLabel.textContent = currentWpm() + ' WPM';
    });
    lightChk.addEventListener('change', () => {
      if (!lightChk.checked) lamp.classList.remove('is-on');
    });
    dotBtn.addEventListener('click', () => manualKey('·'));
    dashBtn.addEventListener('click', () => manualKey('—'));
    $('#tgKeySpace', root).addEventListener('click', () => {
      if (playing) { ctx.toast('正在播放发报，先停止再记录间隔'); return; }
      if (!keySeq.length || keySeq[keySeq.length - 1] === '/') return;
      keySeq.push('/');
      renderKeySeq();
      ctx.toast('已插入字母间隔 /');
    });
    $('#tgKeyClear', root).addEventListener('click', () => {
      keySeq = [];
      renderKeySeq();
      statusEl.textContent = '待机中 · 手键记录已清空';
      statusSub.textContent = '点按「嘀」或「哒」，连起来就是一段电码';
      ctx.toast('手键记录已清空');
    });

    updateOut();
    wpmLabel.textContent = currentWpm() + ' WPM';

    return () => {
      stopPlayback(true);
      window.clearTimeout(lampTimer);
      keyTimers.forEach((id) => window.clearTimeout(id));
      if (manualAc) { try { manualAc.close(); } catch (err) { /* ignore */ } }
    };
  };

/* ---------- 11 · 废话生成器 Corporate Nonsense ---------- */
  const NS_DATA = {
    corp: {
      label: 'CORP SPEAK · 互联网黑话',
      openers: [
        '从长期主义的角度来看，我们需要在不确定性中找到确定性的抓手。',
        '这件事本质上不是一个单点问题，而是一个系统性的协同问题。',
        '在当前的业务语境下，我们首先要对齐的是认知颗粒度。',
        '围绕核心目标，我们需要进一步打通从策略到执行的完整链路。',
        '站在更高的维度看，这件事考验的是组织能力与资源编排能力。'
      ],
      bodies: [
        '换句话说，只有把底层逻辑拆解清楚，才能在关键路径上形成闭环。',
        '进一步说，这要求我们在方法论层面持续沉淀可复用的能力。',
        '与此同时，我们也要警惕局部最优带来的整体效率损耗。',
        '在具体落地上，要找到那个能够撬动全局的最小支点。',
        '更关键的是，要让信息在上下游之间高效流转，减少不必要的摩擦成本。',
        '从复盘的视角出发，任何一次动作都应该留下可追踪的数据痕迹。'
      ],
      closers: [
        '最终，我们要让每一个动作都能被度量、被复盘、被复用，从而形成正向飞轮。',
        '归根结底，还是要回到用户价值本身，用小步快跑的方式持续验证。',
        '所以，与其纠结于表面的形式，不如先把最小可行性方案跑通。',
        '只有这样，才能在变化中保持韧性，在不确定中拿到确定的结果。',
        '整体来看，这是一次从点到面的能力升级，也是一次面向未来的主动选择。'
      ]
    },
    weekly: {
      label: 'WEEKLY · 职场周报',
      openers: [
        '本周我主要围绕核心目标推进了三项重点工作。',
        '本周围绕业务主线，持续完善了日常协作与流程沉淀。',
        '本周在保障既有节奏的基础上，进一步梳理了关键事项。',
        '本周聚焦重点任务，稳步推进了各项计划的落地执行。',
        '本周按照既定安排，有序开展了多项日常工作。'
      ],
      bodies: [
        '在推进过程中，我同步拉齐了相关方的预期，并针对关键节点做了拆解。',
        '同时，我结合实际情况优化了执行路径，确保信息流转更加顺畅。',
        '期间也发现了若干可提升空间，并已纳入后续的优化清单。',
        '针对过程中出现的卡点，我及时做了沟通协调，保障了整体进度。',
        '在细节层面，我也补充了相应的记录与沉淀，方便后续复用。',
        '此外，我还配合团队完成了部分临时事项，确保整体节奏不受影响。'
      ],
      closers: [
        '下周计划继续保持节奏，聚焦重点事项，推动结果稳定落地。',
        '后续我将进一步强化过程跟进，确保各项任务有序推进。',
        '整体来看，本周工作稳中有进，为下一阶段打下了良好基础。',
        '下一步会继续围绕目标拆解动作，把每一项计划落到实处。',
        '以上是本周的主要工作，如有需要补充的地方请随时同步。'
      ]
    },
    academic: {
      label: 'ACADEMIC · 学术装腔',
      openers: [
        '基于现有理论框架与经验材料的交叉验证，本文尝试对这一现象进行再阐释。',
        '从范式转型的视角出发，该问题呈现出多层次的张力与耦合关系。',
        '在既有研究脉络中，相关讨论仍存在一定的概念模糊与路径依赖。',
        '伴随社会结构的持续变迁，这一议题逐渐进入更广泛的分析视野。',
        '本文试图跳出既有的二元叙事，在更开放的框架中重新审视这一问题。'
      ],
      bodies: [
        '需要指出的是，这一机制并非线性因果，而是在多重情境下动态建构的结果。',
        '进一步来看，制度安排与个体实践之间存在着持续互构的复杂关系。',
        '换言之，我们应当在更宏观的结构语境中理解其生成逻辑与边界条件。',
        '在此意义上，经验材料不仅构成论证的依据，也反过来重塑了问题本身。',
        '值得注意的是，不同行动者之间的意义协商，构成了理解该现象的关键线索。',
        '从方法论层面看，单一视角的解释力终究有限，需要多维度证据的相互印证。'
      ],
      closers: [
        '因此，后续研究有必要引入更具解释力的分析框架，以拓展既有讨论的纵深。',
        '总体而言，这一议题兼具理论意义与现实关切，仍需在经验层面持续检验。',
        '综上所述，本文的讨论仅为抛砖引玉，相关命题尚待更充分的实证支撑。',
        '在这个意义上，回到具体情境，或许比追求普遍规律更接近问题的实质。',
        '未来研究可进一步关注其历史脉络与比较维度，以呈现更完整的图景。'
      ]
    },
    literary: {
      label: 'LITERARY · 废话文学',
      openers: [
        '时间像一条没有尽头的走廊，我们走过的时候，连脚步声都显得很轻。',
        '风从很远的地方吹来，带来了某个下午没有说完的话。',
        '后来我才明白，有些答案并不在终点，而在你停下来的那一刻。',
        '那天的光落在桌角，像一封没有署名的信，安静地等着被拆开。',
        '人总会在某个普通的傍晚，突然想起一件很久以前的小事。'
      ],
      bodies: [
        '可生活偏偏是这样，它把重要的东西藏进最普通的细节里，等你不经意地想起。',
        '那些看似无关紧要的瞬间，最后都悄悄长成了记忆的形状。',
        '而人总是要走过一些弯路，才知道自己真正想留住的是什么。',
        '于是我们一边告别，一边把没来得及说的话，叠成很小心的一页。',
        '有些情绪不需要命名，它只是刚好经过，然后留下一点不会消失的温度。',
        '直到很久以后才发现，那些空着的位置，其实一直都在等我们回头。'
      ],
      closers: [
        '所以别急着抵达，路本身已经是回答。',
        '也许所谓成长，就是学会和没有答案的问题坐在一起。',
        '等到某天回头看，你会发现那些空白，其实都很满。',
        '日子就这样慢慢往前走，而我们终于不再追问为什么。',
        '就这样吧，让风继续吹，让该发生的慢慢发生。'
      ]
    }
  };

  BT.nonsense = function (root, ctx) {
    root.innerHTML = `
      <div class="panel fun-nonsense" id="nsApp">
        <div class="ns-controls">
          <div class="seg" id="nsTheme" role="group" aria-label="废话风格">
            <button type="button" data-theme="corp" class="is-active">互联网黑话</button>
            <button type="button" data-theme="weekly">职场周报</button>
            <button type="button" data-theme="academic">学术装腔</button>
            <button type="button" data-theme="literary">废话文学</button>
          </div>
          <div class="seg" id="nsLen" role="group" aria-label="篇幅长度">
            <button type="button" data-len="short" class="is-active">短</button>
            <button type="button" data-len="mid">中</button>
            <button type="button" data-len="long">长</button>
          </div>
        </div>
        <div class="ns-paper">
          <div class="ns-paper-head">
            <span class="micro-label" id="nsTag">CORP SPEAK · 互联网黑话</span>
            <span class="badge" id="nsCount">0 字</span>
          </div>
          <div class="ns-out" id="nsOut"></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="nsGen">生成废话</button>
          <button class="btn btn-ghost" type="button" id="nsCopy">复制废话</button>
        </div>
        <p class="hint">纯本地模板拼接，不使用网络或 AI 接口。适合周报凑字数、会议暖场与摸鱼时放空大脑。</p>
      </div>`;

    const themesEl = $('#nsTheme', root);
    const lensEl = $('#nsLen', root);
    const tagEl = $('#nsTag', root);
    const countEl = $('#nsCount', root);
    const outEl = $('#nsOut', root);
    let theme = 'corp';
    let length = 'short';
    let lastText = '';

    function build(themeKey, lenKey) {
      const d = NS_DATA[themeKey];
      const paras = lenKey === 'short' ? 1 : (lenKey === 'mid' ? 2 : 3);
      const out = [];
      for (let p = 0; p < paras; p++) {
        const parts = [];
        parts.push(FUN.pick(d.openers));
        const b1 = FUN.pick(d.bodies);
        let b2 = FUN.pick(d.bodies);
        if (b2 === b1) b2 = d.bodies[(d.bodies.indexOf(b1) + 1) % d.bodies.length];
        parts.push(b1);
        if (p === paras - 1) parts.push(FUN.pick(d.closers));
        else parts.push(b2);
        out.push(parts.join(''));
      }
      return out;
    }

    function generate() {
      let paras = build(theme, length);
      let text = paras.join('\n\n');
      let guard = 0;
      while (text === lastText && guard++ < 8) {
        paras = build(theme, length);
        text = paras.join('\n\n');
      }
      lastText = text;
      tagEl.textContent = NS_DATA[theme].label;
      countEl.textContent = `共 ${text.replace(/\s/g, '').length} 字 · ${paras.length} 段`;
      outEl.innerHTML = paras.map((p) => `<p>${esc(p)}</p>`).join('');
    }

    themesEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-theme]') : null;
      if (!btn) return;
      theme = btn.dataset.theme;
      $$('button', themesEl).forEach((b) => b.classList.toggle('is-active', b === btn));
      generate();
    });
    lensEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-len]') : null;
      if (!btn) return;
      length = btn.dataset.len;
      $$('button', lensEl).forEach((b) => b.classList.toggle('is-active', b === btn));
      generate();
    });
    $('#nsGen', root).addEventListener('click', generate);
    $('#nsCopy', root).addEventListener('click', () => {
      const text = $$('p', outEl).map((p) => p.textContent).join('\n\n');
      if (!text) { ctx.toast('先点一下「生成废话」'); return; }
      ctx.copy(text, '废话已复制');
    });

    generate();
  };

/* ---------- 12 · 标题党改写器 Clickbait Rewriter ---------- */
  const CB_STYLES = {
    shock: {
      label: 'SHOCK · 震惊体',
      templates: [
        '震惊！{t}，99% 的人都没注意到这一点',
        '看完沉默了：关于{t}，真相竟然是这样',
        '紧急提醒：{t}，现在知道还不算晚',
        '没想到吧？{t}背后藏着这样的逻辑',
        '速看！{t}的正确姿势，最后一个太关键了',
        '惊了！原来{t}还能这么做，早知道早受益',
        '不要再瞎忙了！{t}的答案就藏在这三句话里'
      ]
    },
    wechat: {
      label: 'WECHAT · 公众号',
      templates: [
        '关于{t}，我整理了 7 条真正有用的建议',
        '{t}：那些藏在细节里的长期主义',
        '为什么你总是做不好{t}？答案可能和你想的不一样',
        '从入门到通透：一篇讲清{t}',
        '{t}的底层逻辑，终于有人说明白了',
        '我花了三年才明白的{t}：其实没那么复杂',
        '真正厉害的人，都在悄悄做好{t}这件小事'
      ]
    },
    xiaohongshu: {
      label: 'XIAOHONGSHU · 小红书',
      templates: [
        '救命！{t}原来可以这么简单✨',
        '{t}｜亲测有效的 5 个小技巧，建议收藏',
        '谁懂啊！{t}终于被我整明白了',
        '姐妹们！{t}避坑指南，一篇就够了',
        '后悔没早点知道：{t}的隐藏玩法',
        '{t}这样做，效率直接翻倍｜附清单',
        '我不允许还有人不知道{t}可以这样搞'
      ]
    },
    academic: {
      label: 'ACADEMIC · 学术装腔',
      templates: [
        '论{t}的结构性困境与可能出路',
        '{t}：一个被长期忽视的分析维度',
        '重思{t}：从实践逻辑到理论建构',
        '当我们在讨论{t}时，我们究竟在讨论什么',
        '{t}的范式转型与边界重构',
        '超越二元对立：{t}的再语境化',
        '从经验到理论：{t}研究的路径反思'
      ]
    },
    friend: {
      label: 'MOMENTS · 朋友圈',
      templates: [
        '今天终于把{t}想明白了。',
        '关于{t}，说点大实话。',
        '原来{t}这件事，真的急不来。',
        '如果早点懂{t}，能少走很多弯路。',
        '{t}这件事，我劝你别想太复杂。',
        '有些道理，只有做过{t}才懂。',
        '最近在练{t}，进度比想象中慢，但还挺开心。'
      ]
    }
  };

  BT.clickbait = function (root, ctx) {
    root.innerHTML = `
      <div class="panel fun-clickbait" id="cbApp">
        <div class="form-row">
          <div class="field grow">
            <label class="field-label" for="cbTopic">主题 / 原标题<span>输入一个关键词或短句</span></label>
            <input class="input" id="cbTopic" type="text" value="如何写好周报" maxlength="40" placeholder="例如：早起、周报、学英语…" autocomplete="off">
          </div>
          <button class="btn btn-primary" type="button" id="cbGen">生成标题</button>
        </div>
        <div class="seg" id="cbStyle" role="group" aria-label="标题风格">
          <button type="button" data-style="shock" class="is-active">震惊体</button>
          <button type="button" data-style="wechat">公众号</button>
          <button type="button" data-style="xiaohongshu">小红书</button>
          <button type="button" data-style="academic">学术装腔</button>
          <button type="button" data-style="friend">朋友圈</button>
        </div>
        <div class="cb-head">
          <span class="micro-label" id="cbLabel">SHOCK · 震惊体</span>
          <span class="badge badge-acid" id="cbCount">4 条备选</span>
        </div>
        <div class="cb-list" id="cbList"></div>
        <p class="hint">纯本地模板生成，换风格或再点一次「生成标题」就会重写一批。点击任意一条右侧按钮即可复制。</p>
      </div>`;

    const topicEl = $('#cbTopic', root);
    const styleEl = $('#cbStyle', root);
    const labelEl = $('#cbLabel', root);
    const countEl = $('#cbCount', root);
    const listEl = $('#cbList', root);
    let style = 'shock';
    let lastKey = '';

    function generate() {
      const topic = topicEl.value.trim();
      if (!topic) { ctx.toast('先输入一个主题或原标题'); topicEl.focus(); return; }
      const d = CB_STYLES[style];
      let picks = FUN.pickN(d.templates, 4, Math.random);
      let key = picks.join('|') + '::' + topic;
      let guard = 0;
      while (key === lastKey && guard++ < 5) {
        picks = FUN.pickN(d.templates, 4, Math.random);
        key = picks.join('|') + '::' + topic;
      }
      lastKey = key;
      labelEl.textContent = d.label;
      countEl.textContent = `${picks.length} 条备选`;
      listEl.innerHTML = picks.map((tpl, i) => {
        const title = tpl.replace(/\{t\}/g, topic);
        return `<div class="cb-item">
          <span class="cb-no" aria-hidden="true">${pad2(i + 1)}</span>
          <p class="cb-text">${esc(title)}</p>
          <button class="btn btn-ghost btn-xs cb-copy" type="button" data-cb-copy="${esc(title)}">复制</button>
        </div>`;
      }).join('');
    }

    $('#cbGen', root).addEventListener('click', generate);
    topicEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); generate(); } });
    styleEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-style]') : null;
      if (!btn) return;
      style = btn.dataset.style;
      $$('button', styleEl).forEach((b) => b.classList.toggle('is-active', b === btn));
      generate();
    });
    listEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-cb-copy]') : null;
      if (!btn) return;
      ctx.copy(btn.dataset.cbCopy, '标题已复制');
    });

    generate();
  };

/* ---------- 13 · 随机盲盒 Daily Blind Box ---------- */
  const BB_CATS = { all: '全部', relax: '放松', idea: '脑洞', action: '行动', social: '社交' };
  const BB_RAW = [
    ['relax', '给自己泡一杯茶或咖啡，专心喝完，不许看屏幕。', '把注意力交给一杯热饮。'],
    ['relax', '把手机调成飞行模式，安静待 10 分钟。', '世界不会因为十分钟而停摆。'],
    ['relax', '盯着窗外发呆 3 分钟，什么也不想。', '允许大脑空白一会儿。'],
    ['relax', '听一首很久没听过的歌，把音量调大一点。', '让耳朵先下班。'],
    ['relax', '出门走 15 分钟，不戴耳机。', '听听真实的街道声。'],
    ['relax', '做 5 分钟肩颈拉伸，顺便伸个懒腰。', '身体也需要保存一下。'],
    ['relax', '把桌面上的东西归位，只留正在用的。', '清爽的桌面会带来清爽的脑子。'],
    ['relax', '今天准点收工，把工作消息留到明天。', '边界感是最好的充电器。'],
    ['relax', '喝 300ml 水，然后夸自己一句。', '认真补水，顺便认真自恋。'],
    ['relax', '找一首白噪音，闭眼休息 5 分钟。', '雨声、海浪或咖啡馆都行。'],
    ['relax', '把灯光调暗一点，听一段喜欢的播客。', '给眼睛放个假。'],
    ['idea', '用 10 个字总结今天，越离谱越好。', '离谱一点才有记忆点。'],
    ['idea', '给桌边任意一件物品编一个科幻设定。', '比如：这支笔来自 3026 年。'],
    ['idea', '想一个不可能的工作需求，再给它一个更荒诞的解法。', '脑洞不需要验收。'],
    ['idea', '随手翻开一本书的任意一页，读三行。', '随机阅读是一种低成本的远行。'],
    ['idea', '把今天遇到的一件小事，改写成三行小说。', '平凡的事换个说法就很有戏。'],
    ['idea', '设计一只只属于你的像素小怪兽，并给它起名。', '它可以是方的，也可以是圆的。'],
    ['idea', '给未来的产品起 5 个奇怪但好记的名字。', '名字先到，产品随后就来。'],
    ['idea', '用一个符号形容你现在的精神状态。', '例如：◐、▲、或者一排省略号。'],
    ['idea', '猜猜下一个弹出的通知会是什么，猜错也没关系。', '和手机斗智斗勇。'],
    ['idea', '想一个让周一不那么难过的迷你仪式。', '比如周一早上固定喝一杯拿铁。'],
    ['idea', '在纸上画三个方框，把脑子里的杂事装进去。', '画完就可以先放下。'],
    ['action', '删掉 10 封不重要的邮件。', ' inbox 减负，心情也减负。'],
    ['action', '关掉一个不用的浏览器标签页。', '就现在，不用挑最不重要的。'],
    ['action', '把待办清单里最小的那件立刻做掉。', '两分钟内能完成的那种。'],
    ['action', '整理下载文件夹里的 3 个文件。', '只需处理三个，不需要全部。'],
    ['action', '写下明天最重要的 3 件事。', '不要超过三件。'],
    ['action', '退订一个再也不会点开的公众号。', '把注意力留给自己。'],
    ['action', '给正在写的东西按一次保存。', '这一下可能值好几个小时。'],
    ['action', '删掉 3 个从来不用的浏览器扩展。', '让工具栏轻一点。'],
    ['action', '把桌面壁纸换成纯色，试一天。', '极简一天，也许就回不去了。'],
    ['action', '清空回收站里躺了很久的 5 个文件。', '和过去体面告别。'],
    ['action', '给手机相册里重复的 5 张截图点删除。', '相册也需要呼吸。'],
    ['social', '给朋友发一个冷笑话。', '冷到对方回你一个问号就算成功。'],
    ['social', '具体地夸一位同事今天做得好的地方。', '越具体越好。'],
    ['social', '给家人发一张今天的照片。', '不用构图，拍到就行。'],
    ['social', '在群里发一句真诚的晚安。', '早睡的人先享受世界。'],
    ['social', '问问朋友今天吃了什么。', '一个简单的问题，就能聊起来。'],
    ['social', '对快递员或外卖员说一句谢谢。', '顺便祝对方今天顺利。'],
    ['social', '分享一首最近单曲循环的歌给朋友。', '附上一句「突然想到你」。'],
    ['social', '给很久没见的人点个赞。', '让对方知道你还记得。'],
    ['social', '约一个人本周吃顿饭，成不成再说。', '先发出邀请。'],
    ['social', '发一条不带滤镜的动态。', '真实也值得被看见。'],
    ['social', '认真回复一条被你搁置很久的消息。', '现在回复还不算晚。'],
    ['relax', '做三次深呼吸：吸气 4 秒、停 4 秒、呼气 6 秒。', '把节奏慢下来，身体会先知道。'],
    ['relax', '把窗帘拉开一点，让自然光进来。', '光线是最好的开机键。'],
    ['relax', '给自己切一盘水果，慢慢吃完。', '甜味值得认真对待。'],
    ['relax', '闭眼听 1 分钟周围的声音，不评价它们。', '只是听，不用回应。'],
    ['relax', '泡个脚或洗个热水澡，把水温调得刚刚好。', '把疲惫交给热水。'],
    ['relax', '整理相册里最近 10 张照片，挑一张留下。', '给回忆做个小标本。'],
    ['relax', '午间闭眼小睡 15 分钟，定好闹钟。', '短睡比硬撑有用。'],
    ['relax', '放下手机，靠窗坐 5 分钟看云。', '云在赶路，你不用。'],
    ['relax', '把房间的一扇窗打开通风 3 分钟。', '换气，也换心情。'],
    ['relax', '听一首纯音乐，只留意其中一件乐器。', '给耳朵一个焦点。'],
    ['relax', '做 10 个缓慢的深蹲或原地踮脚。', '让血液走一圈。'],
    ['relax', '今天少看一次热搜，把时间留给自己。', '世界新闻不缺你这一眼。'],
    ['relax', '给书桌换一个小小的摆件位置。', '微小的新鲜感也算搬家。'],
    ['relax', '用温水洗脸，顺便把眉头松开。', '放松从脸部表情开始。'],
    ['relax', '允许自己今天有一件事没做完。', '完成比完美更值得庆祝。'],
    ['relax', '找一段雨声或篝火声，配着它读两页书。', '背景音会让安静更具体。'],
    ['relax', '把手机亮度调低一档，给眼睛减负。', '眼睛也需要下班。'],
    ['relax', '提前十分钟上床，关灯躺好。', '早十分钟，明天从容一点。'],
    ['relax', '写下今天三件值得感谢的小事。', '微小但真实的好事。'],
    ['idea', '用三个表情符号描述今天。', '越抽象越准确。'],
    ['idea', '给窗外的云或树取一个代号。', '它今天只属于你。'],
    ['idea', '想一句只有你能看懂的座右铭。', '可以中二，也可以认真。'],
    ['idea', '把此刻的心情比作一种天气。', '不需要预报，只需形容。'],
    ['idea', '设计一份「懒人也能坚持」的每日计划。', '标准放宽一点，才走得远。'],
    ['idea', '给未来的自己发一条 20 字的留言。', '不用寄出，记下来就好。'],
    ['idea', '用便利贴画一个今天专属的符号。', '贴在显示器边上。'],
    ['idea', '想一个把家务变成游戏的点子。', '比如把叠衣服想象成俄罗斯方块。'],
    ['idea', '为一只路过的猫或楼下的狗写一句旁白。', '给平凡加一点配音。'],
    ['idea', '想一个不需要理由的小庆祝。', '比如为今天的太阳鼓个掌。'],
    ['idea', '把最近循环的一首歌重新起个歌名。', '按你此刻的心情命名。'],
    ['idea', '用三行对话写一个发生在电梯里的故事。', '只有三层楼的时间。'],
    ['idea', '给一款不存在的饮料写广告语。', '口味越离谱越好。'],
    ['idea', '把今天最普通的一餐描述成米其林菜名。', '比如「清晨番茄炒蛋配白饭」。'],
    ['idea', '想一件你愿意花一整天去做也不觉得累的事。', '记下来，哪天有空就去做。'],
    ['idea', '设计一枚属于你的「今日成就」徽章。', '哪怕只是认真听完了一首歌。'],
    ['idea', '把屋里一件旧物想象成外星人留下的信物。', '它为什么会来到地球？'],
    ['idea', '想一个新奇的减压方法。', '越无厘头越有效。'],
    ['idea', '写一句八个字以内的季节标语。', '像旧广告牌上的口吻。'],
    ['action', '把手机里 10 张模糊或重复的照片删掉。', '10 张就够了。'],
    ['action', '整理一个抽屉，只处理一层。', '不用一口气全部整理完。'],
    ['action', '关闭一个不用的自动续费服务。', '省钱，也省一份惦记。'],
    ['action', '把电脑桌面上的文件移进一个文件夹。', '给桌面留点呼吸空间。'],
    ['action', '给邮箱里 5 封过期活动邮件点取消订阅。', '让收件箱安静一点。'],
    ['action', '清理聊天软件收藏夹里 10 条无用的内容。', '收藏不等于会看。'],
    ['action', '把「稍后再看」列表里最早的一条看完。', '一条就好。'],
    ['action', '给手机通知关掉一个不重要的 App 权限。', '少一个打断，多一份专注。'],
    ['action', '花 5 分钟列出本周想做的 3 件小事。', '小到能完成。'],
    ['action', '把桌上或抽屉里的零食分给同事或朋友。', '分享出去，快乐不会减半。'],
    ['action', '给钱包或背包做一次 3 分钟清灰归类。', '顺手带出门。'],
    ['action', '把明天要穿的衣服提前准备好。', '给明天的你省五分钟。'],
    ['action', '删掉手机里 3 个再也不玩的游戏。', '给存储和应用列表都减个负。'],
    ['action', '给电脑安排一个 10 分钟的无干扰专注时段。', '只做一件事。'],
    ['action', '把收藏的一篇文章或视频打开看一页，再决定要不要留。', '用 30 秒判断它值不值得。'],
    ['action', '检查纸巾、电池或常用小物是否需要补货。', '提前一步，不慌不忙。'],
    ['action', '整理一个文件夹，给它换个清楚的名字。', '下次找它更省事。'],
    ['action', '写下一条想坚持一周的小习惯。', '只写一条。'],
    ['action', '关掉电脑上三个不用的后台程序。', '轻装运行。'],
    ['action', '把包里过期的票据或纸条清出来。', '让包轻一点。'],
    ['action', '设一个 15 分钟计时，做完一件拖了很久的小事。', '开始就算赢。'],
    ['social', '给一个不太常联系的朋友发个表情包。', '不用寒暄，先打个招呼。'],
    ['social', '夸一位家人做的饭或点心。', '具体说出好吃在哪里。'],
    ['social', '给同事带一杯饮料，或者顺手帮个小忙。', '小善意最容易流通。'],
    ['social', '在家人群里分享一张今天拍的照片。', '不用精致，真实就好。'],
    ['social', '问朋友一个有趣的问题：最近什么让你开心？', '听对方说完。'],
    ['social', '给好友推荐一部你最喜欢的电影或剧。', '说清推荐的原因。'],
    ['social', '向外卖员、快递员或司机说一句「辛苦了」。', '让辛苦被看见。'],
    ['social', '给今天帮助过你的人正式说一声谢谢。', '别只在心里感谢。'],
    ['social', '给朋友发一句「刚才想起你了」。', '突然的惦记很珍贵。'],
    ['social', '约家人一起散步 20 分钟，或者一起喝杯茶。', '不用聊正事。'],
    ['social', '给一个旧朋友的朋友圈或动态写句真诚的评论。', '不是点赞，是回应。'],
    ['social', '把你最喜欢的一首歌分享给一个人，并告诉对方理由。', '你喜欢的也许会变成对方的。'],
    ['social', '对镜子里的自己说一句鼓励的话。', '你也是最值得被鼓励的人。'],
    ['social', '给小区保安或保洁阿姨问一声好。', '日常里的陌生人，也值得被看见。'],
    ['social', '和朋友定一个「下次见」的具体日期。', '不要只说「改天」。'],
    ['social', '认真听一个人说话 3 分钟，不打断，也不急着给建议。', '只听。'],
    ['social', '给一个帮过你的人写一段 30 字的感谢。', '发过去，不用很正式。']
  ];
  const BB_ITEMS = BB_RAW.map(([cat, title, desc], idx) => ({
    idx, cat, title, desc,
    rarity: idx % 13 === 0 ? '隐藏款' : (idx % 4 === 0 ? '稀有款' : '普通款')
  }));

  BT.blindbox = function (root, ctx) {
    const saved = FUN.storeGet('box_blindbox_v1', null) || {};
    const opened = Array.isArray(saved.opened) ? saved.opened.filter((i) => Number.isInteger(i) && i >= 0 && i < BB_ITEMS.length) : [];
    const favs = Array.isArray(saved.favs) ? saved.favs.filter((i) => Number.isInteger(i) && i >= 0 && i < BB_ITEMS.length) : [];

    root.innerHTML = `
      <div class="panel fun-blindbox" id="bbApp">
        <div class="bb-top">
          <div class="seg" id="bbCat" role="group" aria-label="盲盒分类">
            <button type="button" data-cat="all" class="is-active">全部</button>
            <button type="button" data-cat="relax">放松</button>
            <button type="button" data-cat="idea">脑洞</button>
            <button type="button" data-cat="action">行动</button>
            <button type="button" data-cat="social">社交</button>
          </div>
          <div class="bb-meta">
            <label class="switch bb-sound" for="bbSound"><input type="checkbox" id="bbSound" checked><span class="switch-track" aria-hidden="true"></span><span>盲盒音效</span></label>
            <span class="badge" id="bbCollected">已开 0 / ${BB_ITEMS.length}</span>
            <span class="badge badge-acid">${BB_ITEMS.length} 个任务</span>
          </div>
        </div>
        <div class="bb-stage">
          <button class="bb-box" id="bbBox" type="button" aria-label="打开盲盒">
            <span class="bb-lid" aria-hidden="true"></span>
            <span class="bb-body" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="bb-spark bb-spark-1" aria-hidden="true"></span>
            <span class="bb-spark bb-spark-2" aria-hidden="true"></span>
          </button>
          <div class="bb-reveal" id="bbReveal" aria-live="polite">
            <span class="micro-label" id="bbRarity">READY · 等待开启</span>
            <strong id="bbTitle">点一下盲盒，抽取今天的随机任务</strong>
            <p id="bbDesc">可能是脑洞、放松许可、一个小行动，或者一句刚刚好的话。</p>
          </div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="bbOpen">打开盲盒</button>
          <button class="btn btn-ghost" type="button" id="bbTodayBtn">今日盲盒</button>
          <button class="btn btn-ghost" type="button" id="bbFav" aria-pressed="false">收藏这条</button>
          <button class="btn btn-ghost btn-sm" type="button" id="bbCopy">复制任务</button>
        </div>
        <div class="bb-history-wrap">
          <div class="panel-row">
            <span class="micro-label">OPENED · 最近开出</span>
            <button class="btn btn-ghost btn-xs" type="button" id="bbReset">重置收集</button>
          </div>
          <div class="bb-history" id="bbHistory"><span class="hint">还没有开启记录。</span></div>
        </div>
        <p class="hint">内置 ${BB_ITEMS.length} 个任务，在本地随机抽取；「今日盲盒」由当天日期固定生成，同一天结果一致。开盒咔哒声与普通 / 稀有 / 隐藏款提示音由 Web Audio 实时合成，不下载任何音频文件，可用「盲盒音效」开关静音。开启记录与收藏保存在浏览器本地，纯本地运行。</p>
      </div>`;

    const catEl = $('#bbCat', root);
    const collectedEl = $('#bbCollected', root);
    const box = $('#bbBox', root);
    const revealEl = $('#bbReveal', root);
    const rarityEl = $('#bbRarity', root);
    const titleEl = $('#bbTitle', root);
    const descEl = $('#bbDesc', root);
    const favBtn = $('#bbFav', root);
    const histEl = $('#bbHistory', root);
    const soundChk = $('#bbSound', root);
    soundChk.checked = FUN.sfx.on();
    soundChk.addEventListener('change', () => {
      FUN.sfx.set(soundChk.checked);
      if (soundChk.checked) FUN.sfx.preview();
      ctx.toast(soundChk.checked ? '盲盒音效已开启' : '盲盒音效已静音');
    });

    let activeCat = 'all';
    let current = null;
    let boxTimer = 0;
    let openedIds = opened.slice();
    let favIds = favs.slice();

    function persist() {
      FUN.storeSet('box_blindbox_v1', { opened: openedIds, favs: favIds });
    }

    function paintFav() {
      const isFav = !!(current && favIds.includes(current.idx));
      favBtn.textContent = isFav ? '已收藏' : '收藏这条';
      favBtn.classList.toggle('is-active', isFav);
      favBtn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
    }

    function renderHistory() {
      const recent = openedIds.slice(-6).reverse();
      if (!recent.length) {
        histEl.innerHTML = '<span class="hint">还没有开启记录。</span>';
        return;
      }
      histEl.innerHTML = recent.map((idx) => {
        const it = BB_ITEMS[idx];
        if (!it) return '';
        const label = it.title.length > 20 ? it.title.slice(0, 19) + '…' : it.title;
        return `<button type="button" class="bb-h-item" data-bb-idx="${idx}"><span class="bb-h-cat">${esc(BB_CATS[it.cat])}</span><span>${esc(label)}</span></button>`;
      }).join('');
    }

    function paintCollected() {
      collectedEl.textContent = `已开 ${openedIds.length} / ${BB_ITEMS.length}`;
    }

    function reveal(item, mode) {
      if (!item) return;
      current = item;
      window.clearTimeout(boxTimer);
      box.classList.remove('is-opening');
      void box.offsetWidth;
      box.classList.add('is-opening');
      boxTimer = window.setTimeout(() => box.classList.remove('is-opening'), 700);
      if (mode === 'history') {
        FUN.sfx.tick();
      } else {
        const kind = item.rarity === '隐藏款' ? 'hidden' : (item.rarity === '稀有款' ? 'rare' : 'common');
        FUN.sfx.box(kind);
      }
      const prefix = mode === 'today' ? '今日盲盒 · ' : (mode === 'history' ? '回看 · ' : '');
      rarityEl.textContent = `${prefix}${BB_CATS[item.cat]} · ${item.rarity}`;
      titleEl.textContent = item.title;
      descEl.textContent = item.desc;
      revealEl.dataset.cat = item.cat;
      if (!openedIds.includes(item.idx)) {
        openedIds.push(item.idx);
        paintCollected();
        renderHistory();
        persist();
      }
      paintFav();
      if (mode !== 'history') ctx.toast(`${item.rarity}：${item.title.length > 18 ? item.title.slice(0, 17) + '…' : item.title}`);
    }

    function openRandom() {
      let pool = BB_ITEMS.filter((it) => activeCat === 'all' || it.cat === activeCat);
      if (!pool.length) pool = BB_ITEMS;
      let pick = pool[K.randomInt(pool.length)];
      let guard = 0;
      while (pool.length > 1 && current && pick.idx === current.idx && guard++ < 8) pick = pool[K.randomInt(pool.length)];
      reveal(pick, 'random');
    }

    function todayItem() {
      const rng = FUN.rng(FUN.hash32('box-blindbox-today|' + FUN.localDateStr()));
      return BB_ITEMS[Math.floor(rng() * BB_ITEMS.length)];
    }

    catEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-cat]') : null;
      if (!btn) return;
      activeCat = btn.dataset.cat;
      $$('button', catEl).forEach((b) => b.classList.toggle('is-active', b === btn));
    });
    $('#bbOpen', root).addEventListener('click', openRandom);
    box.addEventListener('click', openRandom);
    $('#bbTodayBtn', root).addEventListener('click', () => {
      reveal(todayItem(), 'today');
    });
    favBtn.addEventListener('click', () => {
      if (!current) { ctx.toast('先打开一只盲盒再收藏'); return; }
      if (favIds.includes(current.idx)) {
        favIds = favIds.filter((i) => i !== current.idx);
        ctx.toast('已取消收藏');
      } else {
        favIds.push(current.idx);
        ctx.toast('已收藏到本机');
      }
      persist();
      paintFav();
    });
    $('#bbCopy', root).addEventListener('click', () => {
      if (!current) { ctx.toast('先打开一只盲盒'); return; }
      ctx.copy(`${current.title}\n${current.desc}\n— cfi.ccwu.cc/blindbox`, '盲盒任务已复制');
    });
    $('#bbReset', root).addEventListener('click', () => {
      openedIds = [];
      favIds = [];
      current = null;
      persist();
      paintCollected();
      renderHistory();
      paintFav();
      rarityEl.textContent = 'READY · 等待开启';
      titleEl.textContent = '点一下盲盒，抽取今天的随机任务';
      descEl.textContent = '可能是脑洞、放松许可、一个小行动，或者一句刚刚好的话。';
      ctx.toast('收集记录已重置');
    });
    histEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-bb-idx]') : null;
      if (!btn) return;
      const item = BB_ITEMS[Number(btn.dataset.bbIdx)];
      if (item) reveal(item, 'history');
    });

    paintCollected();
    renderHistory();
    paintFav();
    return () => { window.clearTimeout(boxTimer); };
  };
  const KM_META = {
    happy: { label: '开心', tags: '开心 高兴 笑 哈哈 快乐 好耶' },
    chill: { label: '摸鱼', tags: '摸鱼 放松 躺平 发呆 上班 摸鱼中' },
    cheer: { label: '加油', tags: '加油 打气 冲 努力 必胜' },
    sigh: { label: '无语', tags: '无语 叹气 摆烂 无奈 翻桌 服了' },
    shock: { label: '震惊', tags: '震惊 惊讶 吓 惊呆 居然 不会吧' },
    love: { label: '比心', tags: '比心 爱 喜欢 心动 贴贴 么么' },
    night: { label: '晚安', tags: '晚安 睡觉 困 熬夜 休息 zzz' },
    animal: { label: '小动物', tags: '猫 狗 熊 动物 可爱 猫猫 狗狗' }
  };
  const KM_RAW = [
    ['happy', '(๑•̀ㅂ•́)و✧'], ['happy', 'ヽ(✿ﾟ▽ﾟ)ノ'], ['happy', '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧'],
    ['happy', '(*^▽^*)'], ['happy', '(≧▽≦)'], ['happy', 'o(〃＾▽＾〃)o'],
    ['happy', '( •̀ ω •́ )✧'], ['happy', '＼(^o^)／'], ['happy', '( ´ ▽ ` )ﾉ'], ['happy', '(⌒▽⌒)☆'],

    ['chill', '_(:3 」∠)_'], ['chill', '(－_－) zzZ'], ['chill', '(￣▽￣)~*'],
    ['chill', '( ˘ω˘ )'], ['chill', '(¯﹃¯)'], ['chill', '(っ˘ω˘ς )'],
    ['chill', '(￣ω￣;)'], ['chill', '~(=^‥^)ノ'], ['chill', '( ˙-˙ )'], ['chill', '(ᵕ—ᴗ—)'],

    ['cheer', '(ง •̀_•́)ง'], ['cheer', '(๑•̀ㅂ•́)و'], ['cheer', '٩(ˊᗜˋ*)و'],
    ['cheer', '((o(´∀｀)o))'], ['cheer', '(ﾉ>ω<)ﾉ'], ['cheer', '(*•̀ᴗ•́*)و ̑̑'],
    ['cheer', 'ᕦ(ò_óˇ)ᕤ'], ['cheer', '(๑•̀ㅁ•́๑)✧'], ['cheer', '＼(｀0´)／'], ['cheer', 'o(｀ω´ )o'],

    ['sigh', '(￣_￣)'], ['sigh', '(－‸－)'], ['sigh', '(눈_눈)'],
    ['sigh', '(╯°□°）╯︵ ┻━┻'], ['sigh', '┐(￣ヘ￣)┌'], ['sigh', '(¬_¬)'],
    ['sigh', '( ˘_˘ )'], ['sigh', '(￣ヘ￣)'], ['sigh', '(・_・;)'], ['sigh', '(；￣Д￣)'],

    ['shock', '(°ロ°)'], ['shock', 'Σ(°△°|||)︴'], ['shock', '(⊙_⊙)'],
    ['shock', '(゜ロ゜)'], ['shock', 'w(ﾟДﾟ)w'], ['shock', '(ﾟДﾟ;)'],
    ['shock', '(°◇°;)'], ['shock', 'Σ(っ °Д °;)っ'], ['shock', '(๑°⌓°๑)'], ['shock', '(○´･д･)ﾉ'],

    ['love', '(｡♥‿♥｡)'], ['love', '(♡°▽°♡)'], ['love', '(´｡• ᵕ •｡) ♡'],
    ['love', '(づ￣ ³￣)づ'], ['love', '(ɔˆ ³(ˆ⌣ˆc)'], ['love', '(｡･ω･｡)ﾉ♡'],
    ['love', '(〃∀〃)ゞ'], ['love', '(*/ω＼*)♡'], ['love', '(´,,•ω•,,)♡'], ['love', '♡(ӦｖӦ｡)'],

    ['night', '(－ω－) zzZ'], ['night', '(ᴗ˳ᴗ)'], ['night', '(∪｡∪)｡｡｡zzZ'],
    ['night', '(￣o￣) zzZZzzZZ'], ['night', '(｡-ω-)ノ'], ['night', '(っ˘з(˘⌣˘ )'],
    ['night', '(´-ω-)'], ['night', '(︶｡︶✽)'], ['night', '(ᵕ、ᵕ )'], ['night', '( ˘ω˘ )…zzz'],

    ['animal', 'ʕ•ᴥ•ʔ'], ['animal', '(=^･ω･^=)'], ['animal', '(・Θ・)'],
    ['animal', 'U・ᴥ・U'], ['animal', '(=ↀωↀ=)'], ['animal', '(⁀ᗢ⁀)'],
    ['animal', '(･θ･)'], ['animal', 'ヾ(•ω•`)o'], ['animal', '(´･ω･`)'], ['animal', '(=ＴェＴ=)']
  ];
  const KM_ITEMS = KM_RAW.map(([cat, text], idx) => ({ idx, cat, text }));

  BT.kaomoji = function (root, ctx) {
    root.innerHTML = `
      <div class="panel fun-kaomoji" id="kmApp">
        <div class="panel-row km-toolbar">
          <div class="field grow">
            <label class="field-label" for="kmSearch">搜索颜文字<span id="kmCount">${KM_ITEMS.length} 条</span></label>
            <input class="input" id="kmSearch" type="search" placeholder="搜索：摸鱼、加油、猫、晚安…" autocomplete="off" spellcheck="false">
          </div>
          <button class="btn btn-primary btn-sm" type="button" id="kmRandom">随机来一个</button>
        </div>
        <div class="chip-row" id="kmCats" role="group" aria-label="颜文字分类"></div>
        <div class="km-feature" id="kmFeature" aria-live="polite">
          <div class="km-feature-copy">
            <span class="micro-label">FEATURED · 随机一条</span>
            <strong id="kmFeatureText">${esc(KM_ITEMS[0].text)}</strong>
          </div>
          <button class="btn btn-ghost btn-xs" type="button" id="kmCopyFeature">复制这条</button>
        </div>
        <div class="km-grid" id="kmGrid"></div>
        <p class="hint">点击任意颜文字即可复制；所有 ${KM_ITEMS.length} 条表情内置在页面中，支持按情绪分类与关键词筛选，纯本地运行，不联网。</p>
      </div>`;

    const searchEl = $('#kmSearch', root);
    const countEl = $('#kmCount', root);
    const catsEl = $('#kmCats', root);
    const gridEl = $('#kmGrid', root);
    const featureText = $('#kmFeatureText', root);
    let activeCat = 'all';
    let featureIdx = 0;

    catsEl.innerHTML = `<button class="chip is-active" type="button" data-kcat="all">全部 (${KM_ITEMS.length})</button>` +
      Object.keys(KM_META).map((key) => {
        const n = KM_ITEMS.filter((it) => it.cat === key).length;
        return `<button class="chip" type="button" data-kcat="${key}">${esc(KM_META[key].label)} (${n})</button>`;
      }).join('');

    function filtered() {
      const q = String(searchEl.value || '').trim().toLowerCase();
      return KM_ITEMS.filter((it) => {
        if (activeCat !== 'all' && it.cat !== activeCat) return false;
        if (!q) return true;
        const meta = KM_META[it.cat];
        const hay = (it.text + ' ' + meta.label + ' ' + meta.tags).toLowerCase();
        return q.split(/\s+/).every((term) => hay.includes(term));
      });
    }

    function renderGrid() {
      const list = filtered();
      countEl.textContent = `${list.length} / ${KM_ITEMS.length} 条`;
      if (!list.length) {
        gridEl.innerHTML = '<div class="empty-state km-empty"><span class="empty-px"><i></i><i></i><i></i></span><strong>没有匹配的颜文字</strong><span>换个更短的关键词，或者切回「全部」。</span></div>';
        return;
      }
      gridEl.innerHTML = list.map((it) => `
        <button type="button" class="km-item" data-km-copy="${esc(it.text)}" title="点击复制">
          <span class="km-text">${esc(it.text)}</span>
          <span class="km-cat">${esc(KM_META[it.cat].label)}</span>
        </button>`).join('');
    }

    function setFeature(it) {
      featureIdx = it.idx;
      featureText.textContent = it.text;
      const card = $('#kmFeature', root);
      card.classList.remove('is-pop');
      void card.offsetWidth;
      card.classList.add('is-pop');
    }

    searchEl.addEventListener('input', renderGrid);
    catsEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-kcat]') : null;
      if (!btn) return;
      activeCat = btn.dataset.kcat;
      $$('button', catsEl).forEach((b) => b.classList.toggle('is-active', b === btn));
      renderGrid();
    });
    gridEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-km-copy]') : null;
      if (!btn) return;
      const text = btn.dataset.kmCopy || '';
      if (!text) return;
      ctx.copy(text, '颜文字已复制');
    });
    $('#kmCopyFeature', root).addEventListener('click', () => {
      ctx.copy(featureText.textContent, '颜文字已复制');
    });
    $('#kmRandom', root).addEventListener('click', () => {
      const list = filtered();
      const pool = list.length ? list : KM_ITEMS;
      let pick = pool[K.randomInt(pool.length)];
      let guard = 0;
      while (pool.length > 1 && pick.idx === featureIdx && guard++ < 8) pick = pool[K.randomInt(pool.length)];
      setFeature(pick);
    });

    renderGrid();
  };

/* ---------- 19 · 夸夸生成器 Praise Generator ---------- */
  const PR_SCENES = {
    daily: {
      label: '日常',
      gentle: [
        '{n}，在「{x}」这件事上，你真的做得很好，认真本身就很有力量。',
        '认识{n}之后才发现，原来「{x}」也能做得这么有温度。',
        '{n}，今天也想认真夸夸你：你的「{x}」让人觉得很踏实。',
        '不用怀疑，{n}在「{x}」上的用心，大家都看得见。',
        '{n}，你身上有一种把「{x}」慢慢做好的耐心，这很难得。',
        '如果说「{x}」有颜色，那{n}的一定是让人看了心情变好的那种。'
      ],
      rainbow: [
        '{n}！你的「{x}」简直是今日份小太阳，照亮了周围三公里！',
        '救命，{n}怎么连「{x}」都这么厉害，是不是偷偷开了天赋挂？',
        '{n}的「{x}」值得被裱起来挂在墙上，路过的人都要鼓个掌！',
        '如果「{x}」有段位，{n}现在至少是王者级别，不接受反驳！',
        '{n}，你做的「{x}」已经超出人类正常发挥范围了，请收下我的膝盖！',
        '今天也是被{n}的「{x}」惊艳到的一天，建议出个教程！'
      ]
    },
    work: {
      label: '职场',
      gentle: [
        '{n}，你在「{x}」上的专业和靠谱，是团队里很珍贵的存在。',
        '和{n}一起推进「{x}」，会让人莫名觉得事情一定能成。',
        '{n}处理的「{x}」条理清楚、考虑周全，这背后一定是很多看不见的用心。',
        '每次看到{n}在「{x}」里的投入，都会觉得认真做事的人真的会发光。',
        '{n}，你的「{x}」不仅完成得漂亮，还照顾到了很多细节，很厉害。',
        '有{n}这样对「{x}」较真的人在，质量就有了底气。'
      ],
      rainbow: [
        '{n}！你负责的「{x}」简直是教科书级别，建议直接写进团队最佳实践！',
        '每次看{n}做「{x}」，我都想把「厉害」两个字打在公屏上！',
        '{n}的「{x}」已经强到让甲方沉默、让同事鼓掌、让 Bug 主动退散！',
        '如果靠谱有排行榜，{n}在「{x}」上的表现至少能霸榜一整年！',
        '{n}，你做的「{x}」不是完成，是艺术品，建议申请专利！',
        '今日份职场震撼：{n}居然把「{x}」做得这么漂亮，太强了！'
      ]
    },
    study: {
      label: '学习',
      gentle: [
        '{n}，你在「{x}」上的坚持，已经悄悄把很多人甩在身后了。',
        '能沉下心把「{x}」做好，{n}的专注力真的很让人佩服。',
        '{n}，学习本来就是慢慢积累的事，你在「{x}」上的每一步都算数。',
        '每次看到{n}认真研究「{x}」的样子，都会觉得未来很有希望。',
        '{n}对「{x}」的耐心和好奇心，比结果本身更珍贵。',
        '不用着急，{n}在「{x}」上的积累正在一点点变成底气。'
      ],
      rainbow: [
        '{n}！你学「{x}」的速度也太快了吧，脑子是装了涡轮增压吗？',
        '救命，{n}连「{x}」都能啃下来，学霸属性藏不住了！',
        '{n}在「{x}」上的表现，建议直接保送下一阶段，太稳了！',
        '如果努力有声音，{n}学「{x}」的动静已经震耳欲聋了！',
        '{n}，你研究「{x}」的专注程度，连图书馆都想给你颁个奖！',
        '今日份学神：{n}和「{x}」，请收下我的崇拜！'
      ]
    },
    social: {
      label: '朋友圈',
      gentle: [
        '{n}，你在「{x}」里流露出来的真诚，会让人很想和你做朋友。',
        '和{n}聊「{x}」的时候，总能感觉到一种很舒服的分寸感。',
        '{n}，你身上那种把「{x}」放在心上的细腻，真的很难得。',
        '认识{n}之后，连「{x}」这种小事都变得有意思起来了。',
        '{n}在「{x}」上的坦率和温柔，是很圈粉的特质。',
        '如果朋友圈有最佳氛围奖，{n}的「{x}」一定高票当选。'
      ],
      rainbow: [
        '{n}！你的「{x}」简直是社交天花板，让人忍不住想靠近！',
        '{n}，你分享的「{x}」也太有魅力了吧，建议每天更新！',
        '怎么会有{n}这样把「{x}」做得又真诚又好看的人，太犯规了！',
        '{n}的「{x}」，已经成功让我的心情原地起飞！',
        '如果温柔有名字，那一定叫{n}的「{x}」！',
        '今日份心动：{n}和「{x}」，请多多营业！'
      ]
    }
  };

  BT.praise = function (root, ctx) {
    root.innerHTML = `
      <div class="panel fun-praise" id="prApp">
        <div class="form-row pr-form">
          <div class="field">
            <label class="field-label" for="prName">要夸的人 / 昵称</label>
            <input class="input" id="prName" type="text" value="小明" maxlength="20" autocomplete="off" placeholder="例如：小明">
          </div>
          <div class="field grow">
            <label class="field-label" for="prTrait">想夸的点<span>选填，默认「认真生活的样子」</span></label>
            <input class="input" id="prTrait" type="text" value="认真生活的样子" maxlength="30" autocomplete="off" placeholder="例如：今天写的代码、做的 PPT">
          </div>
          <button class="btn btn-primary" type="button" id="prGen">夸夸 TA</button>
        </div>
        <div class="pr-controls">
          <div class="seg" id="prScene" role="group" aria-label="夸夸场景">
            <button type="button" data-scene="daily" class="is-active">日常</button>
            <button type="button" data-scene="work">职场</button>
            <button type="button" data-scene="study">学习</button>
            <button type="button" data-scene="social">朋友圈</button>
          </div>
          <div class="seg" id="prLevel" role="group" aria-label="夸夸浓度">
            <button type="button" data-level="gentle" class="is-active">真诚轻夸</button>
            <button type="button" data-level="rainbow">彩虹屁</button>
          </div>
        </div>
        <div class="cb-head">
          <span class="micro-label" id="prLabel">日常 · 真诚轻夸</span>
          <span class="badge badge-acid" id="prCount">3 句</span>
        </div>
        <div class="pr-list" id="prList"></div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="prCopyAll">复制全部</button>
          <button class="btn btn-ghost btn-sm" type="button" id="prAgain">换一批</button>
        </div>
        <p class="hint">纯本地模板拼接，不使用 AI 或网络接口。可以复制单句或整组，拿去夸朋友、同事、家人，或者夸夸自己。</p>
      </div>`;

    const nameEl = $('#prName', root);
    const traitEl = $('#prTrait', root);
    const sceneEl = $('#prScene', root);
    const levelEl = $('#prLevel', root);
    const sceneBtns = $$('#prScene button', root);
    const levelBtns = $$('#prLevel button', root);
    const labelEl = $('#prLabel', root);
    const listEl = $('#prList', root);
    let scene = 'daily';
    let level = 'gentle';
    let lastKey = '';

    function generate() {
      const name = nameEl.value.trim();
      if (!name) { ctx.toast('先输入要夸的人或昵称'); nameEl.focus(); return; }
      const trait = traitEl.value.trim() || '认真生活的样子';
      const pool = PR_SCENES[scene][level];
      let picks = FUN.pickN(pool, 3, Math.random);
      let key = picks.join('|');
      let guard = 0;
      while (key === lastKey && guard++ < 5) {
        picks = FUN.pickN(pool, 3, Math.random);
        key = picks.join('|');
      }
      lastKey = key;
      labelEl.textContent = `${PR_SCENES[scene].label} · ${level === 'rainbow' ? '彩虹屁' : '真诚轻夸'}`;
      listEl.innerHTML = picks.map((tpl, i) => {
        const text = tpl.replace(/\{n\}/g, name).replace(/\{x\}/g, trait);
        return `<div class="pr-item">
          <span class="cb-no" aria-hidden="true">${pad2(i + 1)}</span>
          <p class="pr-text">${esc(text)}</p>
          <button class="btn btn-ghost btn-xs pr-copy" type="button" data-pr-copy="${esc(text)}">复制</button>
        </div>`;
      }).join('');
    }

    $('#prGen', root).addEventListener('click', generate);
    $('#prAgain', root).addEventListener('click', generate);
    [nameEl, traitEl].forEach((el) => el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); generate(); }
    }));
    sceneEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-scene]') : null;
      if (!btn) return;
      scene = btn.dataset.scene;
      sceneBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      generate();
    });
    levelEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-level]') : null;
      if (!btn) return;
      level = btn.dataset.level;
      levelBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      generate();
    });
    listEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-pr-copy]') : null;
      if (!btn) return;
      ctx.copy(btn.dataset.prCopy, '这句夸夸已复制');
    });
    $('#prCopyAll', root).addEventListener('click', () => {
      const items = $$('.pr-text', listEl).map((p) => p.textContent);
      if (!items.length) { ctx.toast('先点一下「夸夸 TA」'); return; }
      ctx.copy(items.join('\n'), '全部夸夸已复制');
    });

    generate();
  };

/* ---------- 20 · 像素打地鼠 Pixel Whack-a-Mole ---------- */
  BT.led = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field"><label class="field-label" for="ledText">滚动文字 <span id="ledLen">0 字</span></label><textarea class="textarea" id="ledText" rows="2" placeholder="输入要在 LED 屏上滚动的文字…">cfi.ccwu.cc · 打开百宝箱，顺手解决小麻烦 ▸ 加油！</textarea></div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="ledSpeed">滚动速度 <span id="ledSpeedVal">120 px/s</span></label><input id="ledSpeed" type="range" min="40" max="320" step="10" value="120" style="width:150px"></div>
          <div class="field opt-field"><label class="field-label" for="ledSize">字号 <span id="ledSizeVal">120 px</span></label><input id="ledSize" type="range" min="48" max="220" step="4" value="120" style="width:150px"></div>
          <div class="field opt-field"><label class="field-label" for="ledCustom">自定义颜色</label><input id="ledCustom" type="color" value="#D4FF33" style="width:54px;height:32px;padding:2px;border:1px solid #D4D4D4;border-radius:8px;background:#fff"></div>
        </div>
        <div class="v27-swatch-row" id="ledSwatches"><span class="micro-label">预设颜色</span></div>
        <div class="v27-row">
          <button class="btn btn-primary btn-sm" type="button" id="ledPause">暂停滚动</button>
          <button class="btn btn-secondary btn-sm" type="button" id="ledReset">从头滚动</button>
          <button class="btn btn-secondary btn-sm" type="button" id="ledFull">全屏展示</button>
          <span class="v27-note">全屏后按 Esc 或点击右上角按钮退出</span>
        </div>
        <div class="v27-led-stage" id="ledStage">
          <button class="btn btn-sm" type="button" id="ledExit" style="display:none;position:absolute;top:14px;right:14px;z-index:3;background:#fff;color:#111;border:1px solid #111">退出全屏</button>
          <div class="v27-led-track" id="ledTrack"></div>
        </div>
        <div class="alert alert-info">手持弹幕 / 跑马灯效果：在手机或电脑上横向滚动展示大号文字，适合接机、应援、活动提示、给同事看一句话等场景。所有内容仅本地渲染，不会上传；可调速度、字号、颜色，支持全屏展示。部分手机浏览器全屏可用但旋转屏幕后请重新调整字号。</div>
      </div>`;
    const stage = root.querySelector('#ledStage'), track = root.querySelector('#ledTrack'), textEl = root.querySelector('#ledText');
    const speedEl = root.querySelector('#ledSpeed'), sizeEl = root.querySelector('#ledSize'), customEl = root.querySelector('#ledCustom'), pauseBtn = root.querySelector('#ledPause'), exitBtn = root.querySelector('#ledExit');
    const COLORS = [['#D4FF33', '荧光黄绿'], ['#FFFFFF', '纯白'], ['#7CFF6B', '荧光绿'], ['#5AD7FF', '电光蓝'], ['#FFB347', '琥珀橙'], ['#FF5A5A', '信号红'], ['#FF8AE2', '霓虹粉']];
    let color = '#D4FF33', paused = false, full = false, onKey = null;
    function updateLen() {
      const n = Array.from(textEl.value.replace(/\s+/g, ' ').trim()).length;
      root.querySelector('#ledLen').textContent = n + ' 字';
    }
    function applyStyle() {
      const size = Number(sizeEl.value) || 120, speed = Number(speedEl.value) || 120;
      root.querySelector('#ledSpeedVal').textContent = speed + ' px/s';
      root.querySelector('#ledSizeVal').textContent = size + ' px';
      track.style.fontSize = size + 'px';
      track.style.color = color;
      stage.style.background = '#111111';
      const txt = textEl.value.replace(/\s+/g, ' ').trim() || 'cfi.ccwu.cc';
      track.textContent = txt + '   ';
      // measure after text/font update
      const sw = stage.clientWidth || 640;
      const tw = track.scrollWidth || 0;
      const distance = Math.max(sw + tw, 400);
      const dur = Math.max(1.5, distance / speed);
      track.style.animationDuration = dur.toFixed(2) + 's';
    }
    function applyPause() {
      track.classList.toggle('is-paused', paused);
      pauseBtn.textContent = paused ? '继续滚动' : '暂停滚动';
    }
    function resetAnim() {
      paused = false; applyPause();
      track.style.animationName = 'none';
      void track.offsetWidth;
      track.style.animationName = '';
    }
    function setColor(c) {
      color = c;
      customEl.value = /^#[0-9a-fA-F]{6}$/.test(c) ? c : '#D4FF33';
      root.querySelectorAll('[data-led-color]').forEach((b) => b.classList.toggle('is-active', b.dataset.ledColor.toLowerCase() === c.toLowerCase()));
      applyStyle();
    }
    const swWrap = root.querySelector('#ledSwatches');
    COLORS.forEach(([c, name], i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'v27-swatch' + (i === 0 ? ' is-active' : ''); b.dataset.ledColor = c;
      b.title = name + ' ' + c; b.style.background = c; if (c === '#FFFFFF') b.style.borderColor = '#1A1A1A';
      swWrap.appendChild(b);
    });
    function enterFull() {
      full = true;
      stage.classList.add('is-fullscreen');
      exitBtn.style.display = 'inline-flex';
      document.body.style.overflow = 'hidden';
      onKey = (e) => { if (e.key === 'Escape') exitFull(); };
      document.addEventListener('keydown', onKey);
      // recalc after layout
      setTimeout(applyStyle, 50);
    }
    function exitFull() {
      full = false;
      stage.classList.remove('is-fullscreen');
      exitBtn.style.display = 'none';
      document.body.style.overflow = '';
      if (onKey) { document.removeEventListener('keydown', onKey); onKey = null; }
      setTimeout(applyStyle, 50);
    }
    const onResize = K.debounce(() => applyStyle(), 150);
    window.addEventListener('resize', onResize);
    textEl.addEventListener('input', K.debounce(() => { updateLen(); applyStyle(); }, 120));
    speedEl.addEventListener('input', applyStyle);
    sizeEl.addEventListener('input', applyStyle);
    customEl.addEventListener('input', () => setColor(customEl.value));
    swWrap.addEventListener('click', (e) => { const b = e.target instanceof Element ? e.target.closest('[data-led-color]') : null; if (b) setColor(b.dataset.ledColor); });
    pauseBtn.addEventListener('click', () => { paused = !paused; applyPause(); });
    root.querySelector('#ledReset').addEventListener('click', resetAnim);
    root.querySelector('#ledFull').addEventListener('click', enterFull);
    exitBtn.addEventListener('click', exitFull);
    updateLen();
    applyStyle();
    return function cleanup() {
      window.removeEventListener('resize', onResize);
      if (onKey) document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  };

  /* ---------- 3D 骰子公共渲染（骰子模拟器 / 博饼共用） ---------- */
  const DICE_PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  // 标准骰子：相对面之和为 7（1-6、2-5、3-4）
  const DICE_FACES = [[1, 'front'], [6, 'back'], [3, 'right'], [4, 'left'], [2, 'top'], [5, 'bottom']];
  // 把指定点数所在面转到正前方所需的 cube 旋转
  const DICE_SHOW = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
  function diceSecureInt(max) {
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    let v;
    do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= limit);
    return v % max;
  }
  function diceTilt(i) {
    return {
      rx: -(14 + (i % 3) * 2.4 + Math.random() * 4),
      ry: 15 + (i % 3) * 2.4 + Math.random() * 4,
      rz: -7 + (i % 4) * 4 + Math.random() * 2.5,
    };
  }
  function diceCubeHtml(n, i) {
    const [fx, fy] = DICE_SHOW[n] || [0, 0];
    const { rx, ry, rz } = diceTilt(i);
    const end = `rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) rotateZ(${rz.toFixed(1)}deg) rotateX(${fx}deg) rotateY(${fy}deg)`;
    const faces = DICE_FACES.map(([v, cls]) => {
      const red = v === 1 || v === 4;
      return `<div class="die-face die-${cls}${v === 1 ? ' is-one' : ''}" aria-hidden="true">${DICE_PIPS[v].map((p) => `<i class="die-pip${red ? ' is-red' : ''} dp-${p}"></i>`).join('')}</div>`;
    }).join('');
    const core = ['front', 'back', 'right', 'left', 'top', 'bottom'].map((c) => `<i class="dc-${c}"></i>`).join('');
    return `<div class="die-wrap"><div class="die-scene" role="img" aria-label="骰子：${n} 点"><div class="die" style="transform:${end}" data-fx="${fx}" data-fy="${fy}" data-rx="${rx.toFixed(2)}" data-ry="${ry.toFixed(2)}" data-rz="${rz.toFixed(2)}"><div class="die-core" aria-hidden="true">${core}</div>${faces}</div></div></div>`;
  }
  function diceSpinCubes(stage, reduceMotion, baseDuration) {
    if (reduceMotion) return;
    const base = baseDuration || 560;
    stage.querySelectorAll('.die').forEach((el, i) => {
      if (typeof el.animate !== 'function') return;
      const fx = el.dataset.fx, fy = el.dataset.fy;
      const rx = Number(el.dataset.rx), ry = Number(el.dataset.ry), rz = Number(el.dataset.rz);
      const tx = rx + 360 * (1 + Math.floor(Math.random() * 2));
      const ty = ry + 360 * (1 + Math.floor(Math.random() * 2));
      const tz = rz + 360 * (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2));
      const from = `rotateX(${tx}deg) rotateY(${ty}deg) rotateZ(${tz}deg) rotateX(${fx}deg) rotateY(${fy}deg)`;
      el.animate([{ transform: from }, { transform: el.style.transform }], { duration: base + i * 28, easing: 'cubic-bezier(.17,.72,.24,1)' });
    });
  }

  /* ---------- 骰子模拟器（3D 骰子） ---------- */
  BT.dice = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="dcCount">骰子数量</label><select class="select select-sm" id="dcCount"><option>1</option><option selected>2</option><option>3</option><option>4</option><option>5</option><option>6</option></select></div>
          <div class="field opt-field"><label class="field-label" for="dcSides">面数</label><select class="select select-sm" id="dcSides"><option value="4">D4</option><option value="6" selected>D6</option><option value="8">D8</option><option value="10">D10</option><option value="12">D12</option><option value="20">D20</option><option value="100">D100</option></select></div>
          <div class="field opt-field"><label class="field-label" for="dcMod">修正值 ±</label><input class="input input-sm input-num" id="dcMod" type="number" value="0" min="-99" max="99"></div>
          <label class="switch" for="dcSound"><input type="checkbox" id="dcSound" checked><span class="switch-track" aria-hidden="true"></span><span>掷骰音效</span></label>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="dcRoll">投掷骰子</button>
          <button class="btn btn-ghost btn-sm" type="button" id="dcCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="dcReset">清空记录</button>
        </div>
        <div class="dice-stage" id="dcStage"></div>
        <div class="stat-tiles" id="dcStats" aria-live="polite"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">投掷记录</span><span class="hint">最近 10 次</span></div>
          <div id="dcHist"></div>
        </div>
        <p class="hint">六面骰使用真实 3D 立方体呈现，所有面点数不会重复；随机数由 <code>crypto.getRandomValues</code> 生成，并通过拒绝采样消除取模偏差，保证每个面概率相等。滚动与落定音效由 Web Audio 实时合成，可用上方「掷骰音效」开关静音。</p>
      </div>`;
    const stage = $('#dcStage', root), stats = $('#dcStats', root), histEl = $('#dcHist', root), rollBtn = $('#dcRoll', root);
    const soundChk = $('#dcSound', root);
    soundChk.checked = FUN.sfx.on();
    soundChk.addEventListener('change', () => {
      FUN.sfx.set(soundChk.checked);
      if (soundChk.checked) FUN.sfx.preview();
      ctx.toast(soundChk.checked ? '掷骰音效已开启' : '掷骰音效已静音');
    });
    const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    let history = [], lastText = '没有任何投掷记录', busy = false, timer = null;

    function polySvg(n, sides) {
      const lines = (d) => `<path d="${d}" fill="none" stroke="#8491a0" stroke-opacity=".32" stroke-width=".9"/>`;
      const edge = (pts) => `<polygon points="${pts}" fill="none" stroke="#6d7783" stroke-width="1.2" stroke-linejoin="round"/>`;
      const num = (x, y, size) => `<text class="die-poly-num" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" fill="#D4FF33">${n}</text>`;
      if (sides === 4) {
        return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <polygon points="50,5 95,92 5,92" fill="#1e2227"/>
          <polygon points="50,5 5,92 38,68" fill="#39414a"/>
          <polygon points="50,5 95,92 49,61" fill="#181b1f"/>
          <polygon points="38,68 49,61 62,68 50,92" fill="#293037"/>
          ${lines('M50 5 L49 61 M5 92 L49 61 L95 92 M38 68 L62 68 L50 92')}
          ${edge('50,5 95,92 5,92')}${num(50, 72, 23)}</svg>`;
      }
      if (sides === 8) {
        return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <polygon points="50,3 95,50 50,97 5,50" fill="#1d2125"/>
          <polygon points="50,3 95,50 50,50" fill="#343c45"/>
          <polygon points="95,50 50,97 50,50" fill="#1a1d21"/>
          <polygon points="50,97 5,50 50,50" fill="#272d34"/>
          <polygon points="5,50 50,3 50,50" fill="#303841"/>
          ${lines('M5 50 L95 50 M50 3 L50 97')}
          ${edge('50,3 95,50 50,97 5,50')}${num(50, 52, 25)}</svg>`;
      }
      if (sides === 12) {
        return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <polygon points="50,4 93,35 79,93 21,93 7,35" fill="#1d2125"/>
          <polygon points="50,4 93,35 50,52" fill="#343c45"/>
          <polygon points="93,35 79,93 50,52" fill="#1a1d21"/>
          <polygon points="79,93 21,93 50,52" fill="#272d34"/>
          <polygon points="21,93 7,35 50,52" fill="#2e353d"/>
          <polygon points="7,35 50,4 50,52" fill="#3a434d"/>
          ${lines('M50 4 L50 52 M93 35 L50 52 M79 93 L50 52 M21 93 L50 52 M7 35 L50 52')}
          ${edge('50,4 93,35 79,93 21,93 7,35')}${num(50, 56, 25)}</svg>`;
      }
      if (sides === 20) {
        return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <polygon points="50,2 93,25 93,75 50,98 7,75 7,25" fill="#1a1d21"/>
          <polygon points="50,2 93,25 50,50" fill="#343c45"/>
          <polygon points="93,25 93,75 50,50" fill="#1a1d21"/>
          <polygon points="93,75 50,98 50,50" fill="#242a30"/>
          <polygon points="50,98 7,75 50,50" fill="#2d343c"/>
          <polygon points="7,75 7,25 50,50" fill="#191c20"/>
          <polygon points="7,25 50,2 50,50" fill="#39424c"/>
          ${lines('M50 2 L50 50 M93 25 L50 50 M93 75 L50 50 M50 98 L50 50 M7 75 L50 50 M7 25 L50 50')}
          <polygon points="50,24 75,68 25,68" fill="#3a434e" stroke="#8d99a7" stroke-opacity=".45" stroke-width="1"/>
          ${edge('50,2 93,25 93,75 50,98 7,75 7,25')}${num(50, 54, 23)}</svg>`;
      }
      // D10 / D100
      const size = sides === 100 ? 19 : 25;
      return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <polygon points="50,3 92,34 50,97 8,34" fill="#1a1d21"/>
        <polygon points="50,3 8,34 50,47" fill="#38414a"/>
        <polygon points="50,3 92,34 50,47" fill="#23282e"/>
        <polygon points="8,34 50,47 50,97" fill="#2b3138"/>
        <polygon points="92,34 50,47 50,97" fill="#181b1f"/>
        ${lines('M8 34 L50 47 L92 34 M50 3 L50 47 L50 97')}
        ${edge('50,3 92,34 50,97 8,34')}${num(50, 55, size)}</svg>`;
    }
    function animateDice() {
      if (reduceMotion) return;
      diceSpinCubes(stage, reduceMotion, 560);
      stage.querySelectorAll('.die-poly').forEach((el, i) => {
        if (typeof el.animate !== 'function') return;
        el.animate([
          { transform: 'translateY(-16px) rotate(-16deg) scale(.92)', opacity: .55 },
          { transform: 'translateY(3px) rotate(6deg) scale(1.03)', opacity: 1, offset: .72 },
          { transform: 'translateY(0) rotate(0deg) scale(1)', opacity: 1 },
        ], { duration: 420 + i * 35, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    }
    function renderResults(results, sides) {
      stage.innerHTML = results.map((n, i) => sides === 6
        ? diceCubeHtml(n, i)
        : `<div class="die-wrap"><div class="die-poly" role="img" aria-label="D${sides} 骰子：${n}">${polySvg(n, sides)}</div></div>`).join('');
    }
    function roll() {
      if (busy) return;
      const count = Number($('#dcCount', root).value), sides = Number($('#dcSides', root).value), mod = Math.max(-99, Math.min(99, parseInt($('#dcMod', root).value, 10) || 0));
      const results = [];
      for (let i = 0; i < count; i++) results.push(1 + diceSecureInt(sides));
      busy = true;
      rollBtn.disabled = true;
      rollBtn.textContent = '投掷中…';
      renderResults(results, sides);
      stage.classList.add('is-rolling');
      animateDice();
      const wait = reduceMotion ? 80 : (sides === 6 ? 590 + (count - 1) * 35 : 450 + (count - 1) * 35);
      FUN.sfx.dice(count, Math.max(0.3, (wait + 20) / 1000), false);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (!document.body.contains(root)) return;
        busy = false;
        rollBtn.disabled = false;
        rollBtn.textContent = '投掷骰子';
        stage.classList.remove('is-rolling');
        const sum = results.reduce((a, b) => a + b, 0), total = sum + mod;
        stats.innerHTML = K.statTiles([
          ['总点数', String(total), mod ? '骰面 ' + sum + ' ' + (mod > 0 ? '+' : '') + mod : count + ' × D' + sides],
          ['单次结果', results.join(' + '), '每个骰子点数'],
          ['平均值', (sum / results.length).toFixed(2), '骰面平均'],
          ['范围', '1 – ' + sides, count + ' 颗 D' + sides],
        ], 0);
        history.unshift({ results: results.slice(), sides, mod, total, at: new Date() });
        if (history.length > 10) history.pop();
        renderHist();
      }, wait);
    }
    function renderHist() {
      histEl.innerHTML = history.length ? K.table(['时间', '骰子', '修正', '总点数'], history.map((h) => `<tr><td class="mono">${pad2(h.at.getHours())}:${pad2(h.at.getMinutes())}:${pad2(h.at.getSeconds())}</td><td class="mono">${h.results.join(' + ')} <span class="hint">(D${h.sides})</span></td><td class="mono">${h.mod > 0 ? '+' + h.mod : h.mod}</td><td class="mono"><strong>${h.total}</strong></td></tr>`).join('')) : '<div class="empty-state"><strong>还没有记录</strong><span>点击「投掷骰子」开始吧。</span></div>';
    }
    rollBtn.addEventListener('click', roll);
    $('#dcReset', root).addEventListener('click', () => {
      if (timer) clearTimeout(timer);
      busy = false; rollBtn.disabled = false; rollBtn.textContent = '投掷骰子';
      history = []; renderHist();
      stage.classList.remove('is-rolling');
      stage.innerHTML = '<div class="dice-idle">准备投掷 · 选择骰子数量与面数</div>';
      stats.innerHTML = '';
      lastText = '没有任何投掷记录';
    });
    $('#dcCopy', root).addEventListener('click', () => {
      if (history.length) { const h = history[0]; lastText = `${h.results.length}D${h.sides}${h.mod ? (h.mod > 0 ? '+' + h.mod : h.mod) : ''}：${h.results.join(' + ')}${h.mod ? ' ' + (h.mod > 0 ? '+' : '') + h.mod : ''} = ${h.total}`; }
      ctx.copy(lastText, history.length ? '投掷结果已复制' : '还没有可复制的投掷结果');
    });
    stage.innerHTML = '<div class="dice-idle">准备投掷 · 选择骰子数量与面数</div>';
  };

  /* ---------- 博饼模拟（闽南博饼） ---------- */
  BT.bobing = function (root, ctx) {
    const playerOpts = Array.from({ length: 9 }, (_, i) => i + 2).map((n) => `<option value="${n}"${n === 6 ? ' selected' : ''}>${n} 人</option>`).join('');
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="bbPlayers">一桌人数</label><select class="select select-sm" id="bbPlayers">${playerOpts}</select></div>
          <div class="field opt-field"><span class="field-label">当前轮到</span><div class="bb-turn" id="bbTurn">玩家 1</div></div>
          <label class="switch" for="bbSound"><input type="checkbox" id="bbSound" checked><span class="switch-track" aria-hidden="true"></span><span>掷骰音效</span></label>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="bbRoll">掷骰子 · 玩家 1</button>
          <button class="btn btn-ghost btn-sm" type="button" id="bbAuto">自动博完</button>
          <button class="btn btn-ghost btn-sm" type="button" id="bbReset">重开一桌</button>
        </div>
        <div class="bobing-stage" id="bbStage"></div>
        <div class="bb-result" id="bbResult" aria-live="polite"></div>
        <div class="bb-prize-grid" id="bbPrizes"></div>
        <div class="bb-players" id="bbPlayersList"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">博饼记录</span><span class="hint" id="bbLogMeta">第 0 轮</span></div>
          <div id="bbLog"></div>
        </div>
        <details class="bb-rules">
          <summary>博饼规则 · 一桌 63 份会饼</summary>
          <div class="bb-rules-body">
            <p><strong>六颗骰子</strong>轮流掷入碗中，按组合得饼：一颗红四为一秀，两颗红四为二举，三颗红四为三红，四颗非四同点为四进，一至六点齐全为对堂；四颗红四起步为状元。</p>
            <p><strong>状元大小</strong>：状元插金花 ＞ 六杯红 ＞ 遍地锦 ＞ 六杯黑 ＞ 五红 ＞ 五子登科 ＞ 四红（四红比较另外两骰点数之和）；同点先博者胜。</p>
            <p><strong>会饼数量</strong>：状元 1 · 对堂 2 · 三红 4 · 四进 8 · 二举 16 · 一秀 32，共 63 份。全部博完即结束；普通奖项博完即止，不设追饼。</p>
          </div>
        </details>
        <p class="hint">六颗 3D 骰子复用「骰子模拟器」的同一套骰子渲染，点数 1、4 为红色；随机数由 <code>crypto.getRandomValues</code> 生成，纯本地运行。骰子落入瓷碗的清脆碰撞与中奖提示音均由 Web Audio 实时合成，可用上方「掷骰音效」开关静音。</p>
      </div>`;
    const stage = $('#bbStage', root), resultEl = $('#bbResult', root), prizesEl = $('#bbPrizes', root), playersEl = $('#bbPlayersList', root);
    const logEl = $('#bbLog', root), logMeta = $('#bbLogMeta', root), turnEl = $('#bbTurn', root);
    const rollBtn = $('#bbRoll', root), autoBtn = $('#bbAuto', root), resetBtn = $('#bbReset', root), playersSel = $('#bbPlayers', root);
    const soundChk = $('#bbSound', root);
    soundChk.checked = FUN.sfx.on();
    soundChk.addEventListener('change', () => {
      FUN.sfx.set(soundChk.checked);
      if (soundChk.checked) FUN.sfx.preview();
      ctx.toast(soundChk.checked ? '掷骰音效已开启' : '掷骰音效已静音');
    });
    const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const PRIZES = [
      { key: 'zhuang', name: '状元', alias: '插金花 / 六杯红 / 五红 / 四红', total: 1 },
      { key: 'duitang', name: '对堂', alias: '榜眼 · 1–6 齐全', total: 2 },
      { key: 'sanhong', name: '三红', alias: '探花 · 三个红四', total: 4 },
      { key: 'sijin', name: '四进', alias: '进士 · 四个相同（非四）', total: 8 },
      { key: 'erju', name: '二举', alias: '举人 · 两个红四', total: 16 },
      { key: 'yixiu', name: '一秀', alias: '秀才 · 一个红四', total: 32 },
    ];
    const PRIZE_MAP = Object.fromEntries(PRIZES.map((p) => [p.key, p]));
    let state = null, busy = false, runToken = 0, timer = null;

    function evalRoll(dice) {
      const cnt = [0, 0, 0, 0, 0, 0, 0];
      dice.forEach((v) => { cnt[v]++; });
      const fours = cnt[4], ones = cnt[1];
      const others = dice.filter((v) => v !== 4);
      // ---- 状元及特殊组合（从大到小）----
      if (fours === 6) return { rank: 'zhuang', title: '六杯红', desc: '六个红四 · 满堂红', score: 600, grand: true };
      if (ones === 6) return { rank: 'zhuang', title: '遍地锦', desc: '六个红一', score: 500, grand: true };
      for (const v of [6, 5, 3, 2]) if (cnt[v] === 6) return { rank: 'zhuang', title: '六杯黑', desc: `六个 ${v} 点`, score: 400 + v };
      if (fours === 5) { const k = dice.find((v) => v !== 4) || 0; return { rank: 'zhuang', title: '五红', desc: `五红带 ${k}`, score: 300 + k }; }
      for (const v of [6, 5, 3, 2, 1]) if (cnt[v] === 5) {
        const k = dice.find((x) => x !== v) || 0;
        return { rank: 'zhuang', title: '五子登科', desc: `五个 ${v} 带 ${k}`, score: 200 + v * 10 + k };
      }
      if (fours === 4) {
        if (ones === 2) return { rank: 'zhuang', title: '状元插金花', desc: '四红带双壹', score: 700, grand: true };
        const sum = others.reduce((a, b) => a + b, 0);
        return { rank: 'zhuang', title: '四红', desc: `四红带 ${sum} 点`, score: 100 + sum };
      }
      // ---- 普通奖项 ----
      if ([1, 2, 3, 4, 5, 6].every((v) => cnt[v] === 1)) return { rank: 'duitang', title: '对堂', desc: '一至六点齐全 · 榜眼' };
      if (fours === 3) return { rank: 'sanhong', title: '三红', desc: '三个红四 · 探花' };
      for (const v of [1, 2, 3, 5, 6]) if (cnt[v] >= 4) return { rank: 'sijin', title: '四进', desc: `四个 ${v} 点 · 进士` };
      if (fours === 2) return { rank: 'erju', title: '二举', desc: '两个红四 · 举人' };
      if (fours === 1) return { rank: 'yixiu', title: '一秀', desc: '一个红四 · 秀才' };
      return { rank: null, title: '未中奖', desc: '没有红四或成组点数', score: 0 };
    }
    function isOver() {
      return !!state.zhuang && ['duitang', 'sanhong', 'sijin', 'erju', 'yixiu'].every((k) => state.left[k] === 0);
    }
    function freshState(count) {
      const emptyCounts = () => Object.fromEntries(PRIZES.map((p) => [p.key, 0]));
      return {
        playerCount: count,
        players: Array.from({ length: count }, (_, i) => ({ name: `玩家 ${i + 1}`, counts: emptyCounts(), total: 0 })),
        left: { duitang: 2, sanhong: 4, sijin: 8, erju: 16, yixiu: 32 },
        zhuang: null, turn: 0, round: 0, log: [], over: false, lastAwardKey: null,
      };
    }
    function renderBowl(dice, spin, baseDuration) {
      stage.innerHTML = dice.map((n, i) => diceCubeHtml(n, i)).join('');
      if (spin) diceSpinCubes(stage, reduceMotion, baseDuration || 500);
    }
    function resolveRoll(pIdx, dice) {
      const res = evalRoll(dice);
      const pName = state.players[pIdx].name;
      let awardKey = null, awardText = '未中奖', msg = '未中奖，再接再厉。';
      if (res.rank === 'zhuang') {
        if (!state.zhuang) {
          state.zhuang = { player: pIdx, title: res.title, desc: res.desc, score: res.score, dice: dice.slice() };
          state.players[pIdx].counts.zhuang += 1; state.players[pIdx].total += 1;
          awardKey = 'zhuang'; awardText = '状元归位';
          msg = `博得状元 · ${res.title}（${res.desc}）！`;
        } else if (res.score > state.zhuang.score) {
          const old = state.zhuang;
          if (old.player === pIdx) {
            state.zhuang = { player: pIdx, title: res.title, desc: res.desc, score: res.score, dice: dice.slice() };
            awardKey = 'zhuang'; awardText = '刷新状元';
            msg = `刷新自己的状元：${res.title}（${res.desc}）！`;
          } else {
            state.players[old.player].counts.zhuang -= 1; state.players[old.player].total -= 1;
            state.zhuang = { player: pIdx, title: res.title, desc: res.desc, score: res.score, dice: dice.slice() };
            state.players[pIdx].counts.zhuang += 1; state.players[pIdx].total += 1;
            awardKey = 'zhuang'; awardText = '抢得状元';
            msg = `以「${res.title}」抢得状元，压过 ${state.players[old.player].name} 的「${old.title}」！`;
          }
        } else {
          msg = `掷出「${res.title}」，但压不过 ${state.players[state.zhuang.player].name} 的「${state.zhuang.title}」，状元未易主。`;
        }
      } else if (res.rank) {
        const def = PRIZE_MAP[res.rank];
        if (state.left[res.rank] > 0) {
          state.left[res.rank] -= 1;
          state.players[pIdx].counts[res.rank] += 1; state.players[pIdx].total += 1;
          awardKey = res.rank; awardText = `+1 ${def.name}`;
          msg = `获得 ${def.name} ×1（${res.desc}）`;
        } else {
          msg = `掷出「${res.title}」，但 ${def.name} 已被博完，本轮无饼。`;
        }
      }
      const entry = { round: state.round, player: pIdx, playerName: pName, dice: dice.slice(), rank: res.rank, title: res.title, desc: res.desc, grand: !!res.grand, awardKey, awardText, msg };
      state.log.push(entry);
      if (state.log.length > 800) state.log.splice(0, state.log.length - 800);
      state.lastAwardKey = awardKey;
      return entry;
    }
    function renderPrizes(hitKey) {
      prizesEl.innerHTML = PRIZES.map((p) => {
        const left = p.key === 'zhuang' ? (state.zhuang ? 0 : 1) : state.left[p.key];
        const holder = p.key === 'zhuang' && state.zhuang ? `${state.players[state.zhuang.player].name} · ${state.zhuang.title}` : '';
        return `<div class="bb-prize bb-prize-${p.key}${hitKey === p.key ? ' is-hit' : ''}${left === 0 ? ' is-empty' : ''}">
          <div class="bb-prize-top"><span class="bb-prize-name">${p.name}</span><span class="bb-prize-left">余 ${left}<small>/${p.total}</small></span></div>
          <div class="bb-prize-alias">${p.alias}</div>
          ${holder ? `<div class="bb-prize-holder">${holder}</div>` : ''}
        </div>`;
      }).join('');
    }
    function renderPlayers() {
      playersEl.innerHTML = state.players.map((pl, i) => {
        const isCur = !state.over && i === state.turn;
        const isHolder = !!state.zhuang && state.zhuang.player === i;
        const isWinner = state.over && isHolder;
        const tags = PRIZES.filter((p) => p.key !== 'zhuang' && pl.counts[p.key] > 0)
          .map((p) => `<span class="bb-tag bb-tag-${p.key}">${p.name} ×${pl.counts[p.key]}</span>`).join('');
        return `<div class="bb-player${isCur ? ' is-current' : ''}${isHolder ? ' is-holder' : ''}${isWinner ? ' is-winner' : ''}">
          <div class="bb-player-head"><span class="bb-player-name">${pl.name}</span><span class="bb-player-total">${pl.total} 饼</span></div>
          <div class="bb-player-tags">${isHolder ? `<span class="bb-crown">${isWinner ? '本桌状元' : '状元'}</span>` : ''}${tags || (isHolder ? '' : '<span class="bb-none">还没开张</span>')}</div>
        </div>`;
      }).join('');
    }
    function idleResult() {
      resultEl.className = 'bb-result';
      resultEl.innerHTML = '<div class="bb-result-idle"><strong>六骰已入碗</strong><span>选择人数后点击「掷骰子」，从玩家 1 开始轮流开博。</span></div>';
    }
    function renderResult(entry) {
      if (state.over) {
        const w = state.zhuang ? state.players[state.zhuang.player] : null;
        resultEl.className = 'bb-result is-grand is-final';
        resultEl.innerHTML = `<div class="bb-result-main"><span class="bb-result-rank">本桌结束</span><div class="bb-result-copy"><strong>状元：${w ? w.name : '—'} · ${state.zhuang ? state.zhuang.title : ''}</strong><span>共 ${state.round} 轮，一桌 63 份会饼全部博完。</span></div></div>`;
        return;
      }
      if (!entry) { idleResult(); return; }
      const cls = ['bb-result', entry.rank ? 'is-win' : 'is-none', entry.rank === 'zhuang' ? 'is-zhuang' : '', entry.grand ? 'is-grand' : ''].filter(Boolean).join(' ');
      resultEl.className = cls;
      resultEl.innerHTML = `<div class="bb-result-main"><span class="bb-result-rank">${entry.title}</span><div class="bb-result-copy"><strong>${entry.playerName}${entry.rank ? '' : ' · 未中奖'}</strong><span>${entry.msg}</span></div></div>`;
    }
    function renderLog() {
      const recent = state.log.slice(-40).reverse();
      logMeta.textContent = state.round ? `共 ${state.round} 轮${state.log.length > 40 ? ' · 最近 40 轮' : ''}` : '第 0 轮';
      if (!recent.length) {
        logEl.innerHTML = '<div class="empty-state"><strong>还没有开博</strong><span>点击「掷骰子」开启第一轮。</span></div>';
        return;
      }
      logEl.innerHTML = `<div class="bb-log-list">${recent.map((e) => `<div class="bb-log-row">
        <span class="bb-log-no mono">#${e.round}</span>
        <span class="bb-log-player">${e.playerName}</span>
        <span class="bb-log-dice">${e.dice.map((v) => `<i class="bb-chip${v === 1 || v === 4 ? ' is-red' : ''}">${v}</i>`).join('')}</span>
        <span class="bb-log-rank${e.rank === 'zhuang' ? ' is-zhuang' : e.rank ? '' : ' is-none'}">${e.title}</span>
        <span class="bb-log-award${e.awardKey ? ' is-award' : ''}">${e.awardText}</span>
      </div>`).join('')}</div>`;
    }
    function syncChrome() {
      if (state.over) {
        turnEl.textContent = '本桌结束';
        rollBtn.textContent = '本桌已结束';
        rollBtn.disabled = true;
        autoBtn.disabled = true;
      } else {
        turnEl.textContent = `${state.players[state.turn].name} · 第 ${state.round + 1} 轮`;
        rollBtn.textContent = busy ? '掷骰中…' : `掷骰子 · ${state.players[state.turn].name}`;
        rollBtn.disabled = busy;
        autoBtn.disabled = busy;
      }
    }
    function roll() {
      if (busy || state.over) return;
      const pIdx = state.turn;
      const myToken = ++runToken;
      busy = true;
      state.round += 1;
      const dice = Array.from({ length: 6 }, () => 1 + diceSecureInt(6)).sort((a, b) => a - b);
      renderBowl(dice, true, 500);
      resultEl.className = 'bb-result is-rolling';
      resultEl.innerHTML = `<div class="bb-roll-msg">${state.players[pIdx].name} 掷骰中…</div>`;
      syncChrome();
      if (timer) clearTimeout(timer);
      const wait = reduceMotion ? 60 : 500 + 5 * 28 + 60;
      FUN.sfx.dice(6, Math.max(0.3, (wait + 20) / 1000), true);
      timer = setTimeout(() => {
        if (myToken !== runToken || !document.body.contains(root)) return;
        const entry = resolveRoll(pIdx, dice);
        state.turn = (pIdx + 1) % state.playerCount;
        state.over = isOver();
        busy = false;
        syncChrome();
        renderResult(entry);
        renderPrizes(entry.awardKey);
        renderPlayers();
        renderLog();
        if (state.over) FUN.sfx.award('final', 0.04);
        else if (entry.rank === 'zhuang') FUN.sfx.award('zhuang', 0.04);
        else if (entry.rank) FUN.sfx.award('prize', 0.04);
      }, wait);
    }
    function autoSimulate() {
      if (busy || state.over) return;
      runToken++;
      if (timer) clearTimeout(timer);
      busy = false;
      let last = null, guard = 0;
      while (!isOver() && guard < 20000) {
        const pIdx = state.turn;
        state.round += 1;
        const dice = Array.from({ length: 6 }, () => 1 + diceSecureInt(6)).sort((a, b) => a - b);
        last = resolveRoll(pIdx, dice);
        state.turn = (pIdx + 1) % state.playerCount;
        state.over = isOver();
        guard++;
      }
      if (last) renderBowl(last.dice, false);
      syncChrome();
      renderResult(last);
      renderPrizes(last ? last.awardKey : null);
      renderPlayers();
      renderLog();
      FUN.sfx.dice(6, 0.42, true);
      FUN.sfx.award(state.over ? 'final' : 'zhuang', 0.46);
    }
    function reset() {
      runToken++;
      if (timer) clearTimeout(timer);
      busy = false;
      state = freshState(Number(playersSel.value));
      renderBowl([1, 2, 3, 4, 5, 6], false);
      idleResult();
      renderPrizes(null);
      renderPlayers();
      renderLog();
      syncChrome();
    }
    playersSel.addEventListener('change', reset);
    rollBtn.addEventListener('click', roll);
    autoBtn.addEventListener('click', autoSimulate);
    resetBtn.addEventListener('click', reset);
    reset();
  };

})();
