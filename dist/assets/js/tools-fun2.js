/* Fun Box (part 1): answers dice bobing muyu almanac pixelpad life reaction
   typing lifebar telegraph nonsense clickbait. Own implementation & copy. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  /* ---------- shared helpers ---------- */
  function rndInt(n) { // crypto, unbiased-ish via rejection
    if (n <= 1) return 0;
    const limit = Math.floor(4294967296 / n) * n;
    const buf = new Uint32Array(1);
    let x;
    do { crypto.getRandomValues(buf); x = buf[0]; } while (x >= limit);
    return x % n;
  }
  const pick = (arr) => arr[rndInt(arr.length)];
  function shuffled(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = rndInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  let AC = null;
  function audio() {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (AC.state === 'suspended') AC.resume();
    return AC;
  }
  function tone(freq, dur, type, gain, slideTo, delay) {
    const ac = audio(); if (!ac) return;
    const t0 = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain || 0.15, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ac.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noiseBurst(dur, gain, delay) {
    const ac = audio(); if (!ac) return;
    const t0 = ac.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.8;
    const g = ac.createGain(); g.gain.value = gain || 0.12;
    src.connect(f).connect(g).connect(ac.destination);
    src.start(t0);
  }
  const diceSound = () => { for (let i = 0; i < 5; i++) noiseBurst(0.05, 0.10, i * 0.09 + Math.random() * 0.03); };
  const winSound = () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.14, null, i * 0.11)); };

  function injectStyle() {
    if (document.getElementById('fun2-style')) return;
    const s = document.createElement('style');
    s.id = 'fun2-style';
    s.textContent = [
      '.fun-center{display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center}',
      '.fun-book{width:min(420px,92%);min-height:300px;border:2px solid var(--ink,#111);border-radius:6px 18px 18px 6px;background:var(--card,#fbfcfa);box-shadow:8px 8px 0 rgba(0,0,0,.14);padding:34px 28px;display:flex;flex-direction:column;justify-content:center;gap:14px;transition:transform .45s ease,opacity .45s ease;transform-origin:left center}',
      '.fun-book.flip{transform:perspective(900px) rotateY(-72deg);opacity:.25}',
      '.fun-book .no{font-size:13px;letter-spacing:.25em;opacity:.55}',
      '.fun-book .ans{font-size:clamp(24px,4.5vw,34px);font-weight:800;line-height:1.45}',
      '.fun-book .en{font-size:15px;opacity:.65;font-style:italic}',
      '.fun-dice-row{display:flex;flex-wrap:wrap;gap:16px;justify-content:center;padding:10px 0}',
      '.fun-die{width:84px;height:84px;border:2px solid var(--ink,#111);border-radius:16px;background:var(--card,#fbfcfa);position:relative;box-shadow:4px 4px 0 rgba(0,0,0,.12);display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:800;font-variant-numeric:tabular-nums}',
      '.fun-die.small{width:64px;height:64px;border-radius:13px}',
      '.fun-die.rolling{animation:fun-shake .12s infinite alternate}',
      '@keyframes fun-shake{from{transform:rotate(-7deg) translateY(-3px)}to{transform:rotate(7deg) translateY(3px)}}',
      '.fun-pip{position:absolute;width:15px;height:15px;border-radius:50%;background:var(--ink,#111);transform:translate(-50%,-50%)}',
      '.fun-pip.red{background:#c62f2f}',
      '.fun-bowl{border:2px solid var(--ink,#111);border-radius:0 0 140px 140px/0 0 70px 70px;background:linear-gradient(180deg,rgba(0,0,0,.05),transparent);padding:22px 18px 34px}',
      '.fun-muyu{cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;transition:transform .08s ease;outline:none}',
      '.fun-muyu:active,.fun-muyu.hit{transform:scale(.94) rotate(-2deg)}',
      '.fun-float{position:absolute;font-weight:800;color:#b8860b;pointer-events:none;animation:fun-rise 1s ease-out forwards}',
      '@keyframes fun-rise{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(-72px)}}',
      '.fun-stage{position:relative;width:100%;min-height:280px;border:2px solid var(--ink,#111);border-radius:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;padding:24px;text-align:center;transition:background .1s}',
      '.fun-swatch{width:34px;height:34px;border-radius:9px;border:2px solid rgba(0,0,0,.25);cursor:pointer;padding:0}',
      '.fun-swatch.on{border-color:var(--ink,#111);box-shadow:0 0 0 2px var(--accent,#d4ff33)}',
      '.fun-lamp{width:54px;height:54px;border-radius:50%;border:2px solid var(--ink,#111);background:#8883;transition:background .05s,box-shadow .05s}',
      '.fun-lamp.on{background:#ffd83d;box-shadow:0 0 34px 10px rgba(255,216,61,.55)}',
      '.fun-key{width:170px;height:74px;border-radius:16px;font-size:18px;font-weight:800;touch-action:none;user-select:none}',
      '.fun-title-item{display:block;width:100%;text-align:left;margin:0 0 8px}',
      '.fun-type-text{font-size:19px;line-height:1.9;letter-spacing:.02em;white-space:pre-wrap;word-break:break-all}',
      '.fun-type-text .ok{color:#1a8f3c}.fun-type-text .bad{color:#c62f2f;background:rgba(198,47,47,.12)}',
      '.fun-type-text .cur{border-bottom:3px solid var(--accent,#d4ff33)}',
    ].join('\n');
    document.head.appendChild(s);
  }

  const PIP_POS = {
    1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
    6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
  };
  function dieEl(T, value, small) {
    const d = T.h('div', { class: 'fun-die' + (small ? ' small' : '') });
    if (value >= 1 && value <= 6) {
      PIP_POS[value].forEach(([x, y]) => {
        const p = T.h('span', { class: 'fun-pip' + (value === 1 || value === 4 ? ' red' : '') });
        p.style.left = x + '%'; p.style.top = y + '%';
        if (small) { p.style.width = '12px'; p.style.height = '12px'; }
        d.appendChild(p);
      });
    } else d.textContent = String(value);
    return d;
  }

  /* ================= answers 答案之书 ================= */
  const ANSWERS = [
    ['是的，就现在。', 'Yes — and the time is now.'], ['再等一等，答案在路上。', 'Wait a little; the answer is on its way.'],
    ['换个问法，问题本身藏着答案。', 'Ask it differently; the question hides the answer.'],
    ['放手去做，后果比想象中轻。', 'Go ahead — the cost is lighter than you fear.'],
    ['这一次，先听听直觉。', 'This time, trust your gut first.'],
    ['不。干脆一点，对大家都好。', 'No. Be decisive; it is kinder to everyone.'],
    ['你其实已经知道答案了。', 'You already know the answer.'],
    ['把大问题拆小，先解决第一块。', 'Break it down and solve the first piece.'],
    ['睡一觉，明早再决定。', 'Sleep on it and decide in the morning.'],
    ['值得，但别一个人扛。', 'It is worth it — but do not carry it alone.'],
    ['先完成，再完美。', 'Done first, perfect later.'],
    ['这件事需要一位同伴。', 'This needs a companion, not a hero.'],
    ['退一步，海阔天空不是套话。', 'Step back; the wider view is real.'],
    ['把钱花在刀刃上，其余免谈。', 'Spend where it matters, skip the rest.'],
    ['时机未到，但可以先热身。', 'Not yet — but you can warm up.'],
    ['答案藏在你最近忽略的那条消息里。', 'The answer hides in a message you ignored.'],
    ['说出来，别让猜测替你发言。', 'Say it out loud; do not let guessing speak for you.'],
    ['这次的运气站在坚持的人这边。', 'Luck favors the one who persists.'],
    ['小步快跑，别一步登天。', 'Small steps, quick pace.'],
    ['放弃旧计划，新路已经出现了。', 'Drop the old plan; a new road has appeared.'],
    ['先道歉，或者先道谢，二选一。', 'Apologize first, or say thanks — pick one.'],
    ['你缺的不是能力，是一个开始。', 'You do not lack ability, only a beginning.'],
    ['把期望调低一格，惊喜会自己来。', 'Lower the bar one notch; surprises will come.'],
    ['这件事，越拖越贵。', 'The longer you wait, the pricier it gets.'],
    ['听听那个一直反对你的人怎么说。', 'Hear out the person who keeps disagreeing.'],
    ['今天只做一件事，把它做完。', 'Do one thing today, and finish it.'],
    ['答案是肯定的，但方式要换。', 'The answer is yes — with a different approach.'],
    ['别在情绪最高点做决定。', 'Do not decide at the peak of emotion.'],
    ['你比三年前强得多，相信这一点。', 'You are far stronger than three years ago.'],
    ['这条路走得通，只是慢。', 'This road works; it is just slow.'],
    ['先把身体照顾好，其他排队。', 'Take care of your body; the rest can queue.'],
    ['一个意外的电话会改变局面。', 'An unexpected call will change things.'],
    ['把标准放回自己手里。', 'Take the standard back into your own hands.'],
    ['不是不行，是还没轮到。', 'It is not impossible — just not your turn yet.'],
    ['写下来，写下来就清楚了。', 'Write it down; clarity follows ink.'],
    ['这一次，选难的那条路。', 'This time, choose the harder road.'],
    ['给好运留个门缝：先行动。', 'Leave luck a crack in the door: act first.'],
    ['答案在下一页，也在明天。', 'The answer is on the next page — and tomorrow.'],
    ['别解释太多，做给人看。', 'Explain less; show them.'],
    ['这件事值得你认真一次。', 'This deserves your full seriousness, once.'],
  ];
  window.BOX_TOOLS.answers = function (root, T) {
    injectStyle();
    const q = T.input('text', '在心里默念，或把问题写在这里（可留空）');
    q.style.width = 'min(420px,92%)';
    const no = T.h('div', { class: 'no', text: '答 案 之 书' });
    const ans = T.h('div', { class: 'ans', text: '默念你的问题，然后翻开这一页' });
    const en = T.h('div', { class: 'en', text: 'Hold your question in mind, then turn the page.' });
    const book = T.h('div', { class: 'fun-book' }, [no, ans, en]);
    let last = -1, flipping = false, current = '';
    const flipBtn = T.btn('翻开答案', 'btn-primary', flip);
    function flip() {
      if (flipping) return; flipping = true;
      book.classList.add('flip');
      noiseBurst(0.18, 0.05);
      setTimeout(() => {
        let i; do { i = rndInt(ANSWERS.length); } while (i === last);
        last = i;
        no.textContent = '第 ' + (i + 1) + ' 页 · PAGE ' + (i + 1);
        ans.textContent = ANSWERS[i][0];
        en.textContent = ANSWERS[i][1];
        current = (q.value.trim() ? '问：' + q.value.trim() + '\n' : '') + '答：' + ANSWERS[i][0] + '（' + ANSWERS[i][1] + '）';
        book.classList.remove('flip');
        flipBtn.textContent = '再翻一页';
        flipping = false;
      }, 460);
    }
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') flip(); });
    root.appendChild(T.h('div', { class: 'fun-center' }, [
      book, q,
      T.h('div', { class: 'row wrap' }, [flipBtn, T.copyBtn(() => current, '复制这一页')]),
      T.h('div', { class: 'hint', text: '答案仅供娱乐与自我启发，重要决定请靠自己的判断。共 ' + ANSWERS.length + ' 页。' }),
    ]));
  };

  /* ================= dice 骰子 ================= */
  window.BOX_TOOLS.dice = function (root, T) {
    injectStyle();
    let count = 2, sides = 6, rolls = 0, sumAll = 0, rolling = false;
    const row = T.h('div', { class: 'fun-dice-row' });
    const stats = T.h('div', { class: 'stat-grid' });
    const hist = T.h('div', { class: 'result' }, '还没有掷过');
    const history = [];
    function paint(values) {
      row.innerHTML = '';
      values.forEach((v) => row.appendChild(dieEl(T, sides === 6 ? v : v, count > 4)));
      const total = values.reduce((a, b) => a + b, 0);
      stats.innerHTML = '';
      [['总点数', total], ['最大 / 最小', Math.max.apply(null, values) + ' / ' + Math.min.apply(null, values)],
       ['已掷次数', rolls], ['历史平均总点', rolls ? (sumAll / rolls).toFixed(1) : '—']]
        .forEach(([l, n]) => stats.appendChild(T.h('div', { class: 'stat-card' }, [
          T.h('div', { class: 'stat-num', text: String(n) }), T.h('div', { class: 'stat-label', text: l })])));
    }
    function roll() {
      if (rolling) return; rolling = true;
      diceSound();
      let ticks = 0;
      const iv = setInterval(() => {
        const vals = Array.from({ length: count }, () => rndInt(sides) + 1);
        paint(vals);
        row.querySelectorAll('.fun-die').forEach((d) => d.classList.add('rolling'));
        if (++ticks >= 9) {
          clearInterval(iv);
          const vals2 = Array.from({ length: count }, () => rndInt(sides) + 1);
          rolls++; sumAll += vals2.reduce((a, b) => a + b, 0);
          paint(vals2);
          history.unshift(count + 'd' + sides + '：' + vals2.join(' + ') + ' = ' + vals2.reduce((a, b) => a + b, 0));
          hist.textContent = history.slice(0, 12).join('\n');
          rolling = false;
        }
      }, 80);
    }
    const countSeg = T.seg([1, 2, 3, 4, 5, 6].map((n) => [n, n + ' 颗']), 2, (v) => { count = +v; paint(Array(count).fill(1)); });
    const sideSeg = T.seg([4, 6, 8, 10, 12, 20, 100].map((n) => [n, 'D' + n]), 6, (v) => { sides = +v; paint(Array(count).fill(1)); });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('掷骰子', 'btn-primary', roll),
        T.btn('清空历史', 'btn-ghost btn-sm', () => { rolls = 0; sumAll = 0; history.length = 0; hist.textContent = '还没有掷过'; paint(Array(count).fill(1)); }),
      ]),
      T.h('span', { class: 'hint', text: '随机由 crypto 生成；空格也可掷（先点一下页面）' }),
    ]));
    root.appendChild(T.h('div', { class: 'row wrap' }, [T.field('骰子颗数', countSeg), T.field('骰子面数', sideSeg)]));
    root.appendChild(row);
    root.appendChild(stats);
    root.appendChild(T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '历史记录' }), hist]));
    root.tabIndex = 0;
    root.addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); roll(); } });
    paint([3, 4]);
  };

  /* ================= bobing 博饼 ================= */
  function judgeBobing(vals) {
    const c = [0, 0, 0, 0, 0, 0, 0];
    vals.forEach((v) => c[v]++);
    const fours = c[4];
    const same = Math.max.apply(null, c.slice(1));
    const sameVal = c.indexOf(same);
    if (fours === 4 && c[1] === 2) return { name: '状元插金花', rank: 100, prize: '状元', desc: '四红带双一，最高彩头' };
    if (fours === 6) return { name: '六勃红', rank: 95, prize: '状元', desc: '六颗全是四点' };
    if (same === 6) return { name: '六勃黑', rank: 90, prize: '状元', desc: '六颗点数相同' };
    if (fours === 5) return { name: '五红', rank: 85, prize: '状元', desc: '五颗四点' };
    if (same === 5) return { name: '五子登科', rank: 80, prize: '状元', desc: '五颗点数相同' };
    if (fours === 4) return { name: '状元（四红）', rank: 70 + Math.max.apply(null, vals.filter((v) => v !== 4).concat(0)), prize: '状元', desc: '四颗四点' };
    if (c.slice(1).every((n) => n === 1)) return { name: '对堂', rank: 60, prize: '对堂', desc: '一二三四五六齐全' };
    if (fours === 3) return { name: '三红', rank: 50, prize: '三红', desc: '三颗四点' };
    if (same === 4) return { name: '四进', rank: 40, prize: '四进', desc: '四颗点数相同（非四点）' };
    if (fours === 2) return { name: '二举', rank: 30, prize: '二举', desc: '两颗四点' };
    if (fours === 1) return { name: '一秀', rank: 20, prize: '一秀', desc: '一颗四点' };
    return { name: '无彩', rank: 0, prize: null, desc: '没有四点，再接再厉' };
  }
  window.BOX_TOOLS.bobing = function (root, T) {
    injectStyle();
    const PRIZES = [['状元', 1], ['对堂', 2], ['三红', 4], ['四进', 8], ['二举', 16], ['一秀', 32]];
    let players = [], turn = 0, pool = {}, rolling = false, started = false;
    const row = T.h('div', { class: 'fun-dice-row' });
    const verdict = T.h('div', { class: 'big-display', text: '博饼' });
    const sub = T.h('div', { class: 'hint', text: '闽南中秋习俗：六颗骰子，博中四点得彩。63 份会饼：状元 1、对堂 2、三红 4、四进 8、二举 16、一秀 32。' });
    const board = T.h('div');
    const log = T.h('div', { class: 'result' }, '开局后这里记录每一博');
    const logs = [];
    const playerSeg = T.seg([[2, '2 人'], [3, '3 人'], [4, '4 人'], [6, '6 人'], [8, '8 人']], 4);
    function reset() {
      const n = +playerSeg.get();
      players = Array.from({ length: n }, (_, i) => ({ name: '玩家' + (i + 1), got: {}, best: null }));
      pool = {}; PRIZES.forEach(([k, v]) => pool[k] = v);
      turn = 0; started = true; logs.length = 0;
      log.textContent = '开局！轮到玩家1';
      verdict.textContent = '轮到玩家1';
      sub.textContent = '点「博一次」，或一键博完整个饼局。';
      paintDice([1, 2, 3, 4, 5, 6]); paintBoard();
    }
    function paintDice(vals) {
      row.innerHTML = '';
      vals.forEach((v) => row.appendChild(dieEl(T, v, false)));
    }
    function paintBoard() {
      board.innerHTML = '';
      const rows = players.map((p, i) => {
        const got = Object.keys(p.got).filter((k) => p.got[k]).map((k) => k + '×' + p.got[k]).join('、') || '暂无';
        return [(i === turn && started ? '▶ ' : '') + p.name, got + (p.best ? '（最佳：' + p.best + '）' : '')];
      });
      rows.push(['剩余会饼', PRIZES.map(([k]) => k + ' ' + pool[k]).join(' · ')]);
      board.appendChild(T.kvTable(rows));
    }
    function poolLeft() { return PRIZES.reduce((a, [k]) => a + pool[k], 0); }
    function doRoll(animate, done) {
      const vals = Array.from({ length: 6 }, () => rndInt(6) + 1);
      const j = judgeBobing(vals);
      const p = players[turn];
      let note = '';
      if (j.prize && pool[j.prize] > 0) {
        pool[j.prize]--; p.got[j.prize] = (p.got[j.prize] || 0) + 1;
        if (!p.best || j.rank > p.bestRank) { p.best = j.name; p.bestRank = j.rank; }
        note = '，得「' + j.prize + '」一份';
        if (animate) winSound();
      } else if (j.prize) note = '，可惜「' + j.prize + '」已被博完';
      logs.unshift(p.name + '：' + vals.join(' ') + ' → ' + j.name + note);
      if (animate) {
        paintDice(vals);
        verdict.textContent = j.name;
        sub.textContent = p.name + ' 博出 ' + vals.join('、') + '，' + j.desc + note + '。';
      }
      turn = (turn + 1) % players.length;
      if (poolLeft() === 0) {
        verdict.textContent = '饼局结束';
        sub.textContent = '63 份会饼全部博完，中秋快乐！可重新开局。';
        started = false;
      } else if (animate) verdict.textContent = j.name + ' · 轮到' + players[turn].name;
      log.textContent = logs.slice(0, 14).join('\n');
      paintBoard();
      if (done) done();
    }
    function rollOnce() {
      if (rolling) return;
      if (!started) reset();
      rolling = true; diceSound();
      let ticks = 0;
      const iv = setInterval(() => {
        paintDice(Array.from({ length: 6 }, () => rndInt(6) + 1));
        row.querySelectorAll('.fun-die').forEach((d) => d.classList.add('rolling'));
        if (++ticks >= 9) { clearInterval(iv); doRoll(true); rolling = false; }
      }, 80);
    }
    function rollAll() {
      if (rolling) return;
      if (!started) reset();
      let guard = 0;
      while (poolLeft() > 0 && guard++ < 20000) doRoll(false);
      paintDice([4, 4, 4, 4, 1, 1]);
      verdict.textContent = '饼局结束';
      sub.textContent = '一键博完：共博 ' + guard + ' 次，63 份会饼全部分完。';
      winSound();
      paintBoard();
    }
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.field('参与人数', playerSeg),
        T.btn('重新开局', 'btn-ghost', reset),
        T.btn('博一次', 'btn-primary', rollOnce),
        T.btn('一键博完', 'btn-ghost', rollAll),
      ]),
    ]));
    root.appendChild(T.h('div', { class: 'fun-bowl' }, [row]));
    root.appendChild(T.h('div', { class: 'fun-center' }, [verdict, sub]));
    root.appendChild(board);
    root.appendChild(T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '博饼记录' }), log]));
    reset();
  };

  /* ================= muyu 电子木鱼 ================= */
  window.BOX_TOOLS.muyu = function (root, T) {
    injectStyle();
    const KEY = 'box_muyu_v1';
    const today = new Date().toDateString();
    let st = T.store.get(KEY, { total: 0, today: 0, date: today, bestCombo: 0, muted: false });
    if (st.date !== today) { st.today = 0; st.date = today; }
    let combo = 0, lastHit = 0;
    const count = T.h('div', { class: 'big-display', text: String(st.total) });
    const meta = T.h('div', { class: 'hint' });
    const wrap = T.h('div', { style: 'position:relative;display:inline-block' });
    const fish = T.h('div', {
      class: 'fun-muyu', tabindex: '0', role: 'button', 'aria-label': '敲木鱼',
      html: '<svg width="240" height="200" viewBox="0 0 240 200" aria-hidden="true">' +
        '<ellipse cx="120" cy="112" rx="104" ry="76" fill="#8a5a33" stroke="#5d3a1e" stroke-width="5"/>' +
        '<ellipse cx="120" cy="100" rx="88" ry="60" fill="#a06a3c"/>' +
        '<path d="M40 118 Q120 78 200 118" fill="none" stroke="#5d3a1e" stroke-width="7" stroke-linecap="round"/>' +
        '<circle cx="86" cy="92" r="7" fill="#5d3a1e"/><circle cx="154" cy="92" r="7" fill="#5d3a1e"/>' +
        '<ellipse cx="120" cy="186" rx="72" ry="10" fill="#6b4423"/></svg>',
    });
    wrap.appendChild(fish);
    const muteBtn = T.btn(st.muted ? '取消静音' : '静音', 'btn-ghost btn-sm', () => {
      st.muted = !st.muted; save(); muteBtn.textContent = st.muted ? '取消静音' : '静音';
    });
    function save() { T.store.set(KEY, st); }
    function paint() {
      count.textContent = String(st.total);
      meta.textContent = '今日功德 ' + st.today + ' · 当前连击 ' + combo + ' · 最高连击 ' + st.bestCombo + '（保存在本机浏览器）';
    }
    function hit() {
      const now = Date.now();
      combo = now - lastHit < 1500 ? combo + 1 : 1;
      lastHit = now;
      st.total++; st.today++;
      if (combo > st.bestCombo) st.bestCombo = combo;
      save(); paint();
      fish.classList.add('hit');
      setTimeout(() => fish.classList.remove('hit'), 90);
      const f = T.h('span', { class: 'fun-float', text: '功德 +1' + (combo >= 10 ? ' · 连击' + combo : '') });
      f.style.left = (38 + rndInt(30)) + '%'; f.style.top = '6px';
      wrap.appendChild(f);
      setTimeout(() => f.remove(), 1000);
      if (!st.muted) { tone(420, 0.16, 'sine', 0.22, 150); noiseBurst(0.03, 0.05); }
      if (navigator.vibrate) navigator.vibrate(8);
    }
    fish.addEventListener('pointerdown', (e) => { e.preventDefault(); hit(); });
    fish.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); hit(); }
    });
    root.appendChild(T.h('div', { class: 'fun-center' }, [
      T.h('div', { class: 'hint', text: '功德总数' }), count, wrap, meta,
      T.h('div', { class: 'row wrap' }, [
        muteBtn,
        T.btn('重置功德', 'btn-ghost btn-sm', () => {
          if (!confirm('确定要清零全部功德吗？')) return;
          st = { total: 0, today: 0, date: today, bestCombo: 0, muted: st.muted };
          combo = 0; save(); paint(); T.toast('已清零，重新修行');
        }),
      ]),
      T.h('div', { class: 'hint', text: '点击木鱼或聚焦后按空格敲击；1.5 秒内连续敲击累计连击。纯属娱乐，放松一下。' }),
    ]));
    paint();
  };

  /* ================= almanac 程序员黄历 ================= */
  window.BOX_TOOLS.almanac = function (root, T) {
    injectStyle();
    const YI = ['写单元测试', '重构老代码', '给变量起个好名字', '备份重要文件', '清理桌面图标', '更新依赖小版本', '写提交说明', '喝水伸懒腰', '整理书签', '给同事点赞', '学习一个新快捷键', '删掉注释掉的死代码', '跑一遍完整构建', '整理待办清单', '早点下班', '给植物浇水', '复盘本周工作', '写一篇小笔记', '检查证书有效期', '升级浏览器'];
    const JI = ['周五上线', '直接改生产配置', '不看报错就重启', '把密码写进代码', ' force push 到主分支', '临睡前喝浓咖啡', '同时开十个需求', '忽略测试失败', '在会议里立 flag', '删库前不备份', '用「最终版2」命名文件', '空腹写复杂算法', '把锅甩给缓存', '深夜合并大分支', '跳过代码评审'];
    const COLORS = [['酸性绿', '#D4FF33'], ['终端黑', '#111111'], ['深海蓝', '#1450B4'], ['晚霞橙', '#E86A17'], ['葡萄紫', '#6C3FB5'], ['薄荷青', '#1FA08A'], ['樱桃红', '#C62F2F'], ['奶油黄', '#E8C547'], ['雾灰', '#8A8F98'], ['玫粉', '#D6457C']];
    const SIGNS = ['代码如诗，bug 自退。', '今日宜慢，慢即是快。', '山重水复，日志里有路。', '先备份，后冒险。', '灵感在散步时敲门。', '小步提交，心安理得。', '文档写好，未来省事。', '茶凉之前，问题会松口。', '把复杂留给机器，把简单留给自己。', '今天的耐心，明天的口碑。', '重启能解决的，都不算大事。', '留白也是设计。'];
    const DIRS = ['正东', '东南', '正南', '西南', '正西', '西北', '正北', '东北'];
    function seedRand(seed) { // mulberry32, deterministic per day
      let a = seed >>> 0;
      return function () {
        a |= 0; a = a + 0x6D2B79F5 | 0;
        let t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    }
    const dateIn = T.input('date');
    const out = T.h('div');
    function render() {
      const v = dateIn.value;
      const d = v ? new Date(v + 'T12:00:00') : new Date();
      const seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
      const rnd = seedRand(seed * 2654435761);
      const draw = (arr, n) => {
        const a = arr.slice(), r = [];
        while (r.length < n && a.length) r.push(a.splice(Math.floor(rnd() * a.length), 1)[0]);
        return r;
      };
      let lunar = '—', ganzhi = '—';
      try {
        const parts = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { year: 'numeric', month: 'long', day: 'numeric' }).formatToParts(d);
        const get = (t) => { const p = parts.find((x) => x.type === t); return p ? p.value : ''; };
        ganzhi = get('yearName') || get('relatedYear') || '';
        const dayNum = parseInt(get('day'), 10);
        const dayNames = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十', '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];
        lunar = (ganzhi ? ganzhi + '年 ' : '') + get('month') + (dayNames[dayNum - 1] || get('day'));
      } catch (e) { /* older browser */ }
      const week = '日一二三四五六'[d.getDay()];
      const color = COLORS[Math.floor(rnd() * COLORS.length)];
      const port = 1024 + Math.floor(rnd() * 64000);
      const yi = draw(YI, 4), ji = draw(JI, 3).map((s) => s.trim());
      out.innerHTML = '';
      out.appendChild(T.h('div', { class: 'fun-center' }, [
        T.h('div', { class: 'big-display', text: (d.getMonth() + 1) + '月' + d.getDate() + '日' }),
        T.h('div', { class: 'hint', text: d.getFullYear() + ' 年 · 星期' + week + ' · 农历 ' + lunar }),
        T.h('div', { style: 'font-size:20px;font-weight:700', text: '今日签文：' + SIGNS[Math.floor(rnd() * SIGNS.length)] }),
      ]));
      out.appendChild(T.kvTable([
        ['宜', yi.join(' · ')],
        ['忌', ji.join(' · ')],
        ['幸运色', T.h('span', {}, [T.h('span', { style: 'display:inline-block;width:16px;height:16px;border-radius:4px;border:1px solid #0003;vertical-align:-3px;margin-right:8px;background:' + color[1] }), color[0] + ' ' + color[1]])],
        ['幸运端口', String(port)],
        ['幸运数字', String(Math.floor(rnd() * 100))],
        ['财神方位（娱乐）', DIRS[Math.floor(rnd() * DIRS.length)]],
        ['今日运势指数', (() => { const n = 3 + Math.floor(rnd() * 3); return '★'.repeat(n) + '☆'.repeat(5 - n); })()],
      ]));
      out.appendChild(T.h('div', { class: 'hint', text: '同一天刷新结果一致（按日期种子生成）。宜忌与签文纯属娱乐，别拿它决定上线时间。' }));
    }
    const now = new Date();
    dateIn.value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    T.onInput([dateIn], render);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.field('查看日期', dateIn),
        T.btn('回到今天', 'btn-ghost btn-sm', () => {
          const n = new Date();
          dateIn.value = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
          render();
        }),
      ]),
    ]));
    root.appendChild(out);
    render();
  };

  /* ================= pixelpad 像素画板 ================= */
  window.BOX_TOOLS.pixelpad = function (root, T) {
    injectStyle();
    const PALETTE = ['#111111', '#ffffff', '#c62f2f', '#e86a17', '#e8c547', '#d4ff33', '#1fa08a', '#1450b4', '#6c3fb5', '#d6457c', '#8a5a33', '#8a8f98'];
    let size = 16, color = '#111111', tool = 'paint', drawing = false;
    let grid = new Array(size * size).fill(null);
    const undoStack = [];
    const canvas = T.h('canvas', { class: 'tool-canvas', width: 512, height: 512, style: 'width:min(512px,94vw);height:auto;touch-action:none;cursor:crosshair' });
    const ctx = canvas.getContext('2d');
    const codeOut = T.textarea('CSS box-shadow 代码会生成在这里', 5);
    codeOut.readOnly = true;
    function draw() {
      const cell = 512 / size;
      ctx.clearRect(0, 0, 512, 512);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const c = grid[y * size + x];
        ctx.fillStyle = c || ((x + y) % 2 ? '#f0f0ee' : '#ffffff');
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
      ctx.strokeStyle = 'rgba(0,0,0,.10)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= size; i++) {
        ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, 512); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(512, i * cell); ctx.stroke();
      }
      updateCode();
    }
    function updateCode() {
      const px = 16, shadows = [];
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const c = grid[y * size + x];
        if (c) shadows.push((x * px) + 'px ' + (y * px) + 'px ' + c);
      }
      codeOut.value = shadows.length
        ? '.pixel-art{width:' + px + 'px;height:' + px + 'px;box-shadow:' + shadows.join(',') + ';}'
        : '（画布为空，画几笔后这里生成 CSS box-shadow 代码）';
    }
    function snapshot() {
      undoStack.push(grid.slice());
      if (undoStack.length > 60) undoStack.shift();
    }
    function cellAt(e) {
      const r = canvas.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / r.width * size);
      const y = Math.floor((e.clientY - r.top) / r.height * size);
      return (x < 0 || y < 0 || x >= size || y >= size) ? null : [x, y];
    }
    function apply(x, y) {
      const i = y * size + x;
      if (tool === 'paint') grid[i] = color;
      else if (tool === 'erase') grid[i] = null;
      else if (tool === 'pick') {
        if (grid[i]) { color = grid[i]; paintPalette(); T.toast('已吸取颜色 ' + color); }
      } else if (tool === 'fill') {
        const target = grid[i];
        if (target === color) return;
        const stack = [[x, y]];
        while (stack.length) {
          const [cx, cy] = stack.pop();
          if (cx < 0 || cy < 0 || cx >= size || cy >= size) continue;
          const ci = cy * size + cx;
          if (grid[ci] !== target) continue;
          grid[ci] = color;
          stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
        }
      }
      draw();
    }
    canvas.addEventListener('pointerdown', (e) => {
      const c = cellAt(e); if (!c) return;
      snapshot(); drawing = true;
      canvas.setPointerCapture(e.pointerId);
      apply(c[0], c[1]);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drawing || tool === 'fill' || tool === 'pick') return;
      const c = cellAt(e); if (c) apply(c[0], c[1]);
    });
    ['pointerup', 'pointercancel'].forEach((ev) => canvas.addEventListener(ev, () => drawing = false));
    const palRow = T.h('div', { class: 'row wrap' });
    const custom = T.h('input', { type: 'color', value: color, style: 'width:44px;height:34px;padding:2px' });
    custom.addEventListener('input', () => { color = custom.value; paintPalette(); });
    function paintPalette() {
      palRow.innerHTML = '';
      PALETTE.forEach((c) => {
        const b = T.h('button', { class: 'fun-swatch' + (c === color ? ' on' : ''), type: 'button', 'aria-label': c, onclick: () => { color = c; custom.value = c; paintPalette(); } });
        b.style.background = c;
        palRow.appendChild(b);
      });
      palRow.appendChild(custom);
      palRow.appendChild(T.h('span', { class: 'hint', text: color }));
    }
    function exportPNG() {
      const scale = 32, c = document.createElement('canvas');
      c.width = c.height = size * scale;
      const g = c.getContext('2d');
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const col = grid[y * size + x];
        if (col) { g.fillStyle = col; g.fillRect(x * scale, y * scale, scale, scale); }
      }
      c.toBlob((b) => T.download('pixel-art-' + size + 'x' + size + '.png', b), 'image/png');
    }
    function exportSVG() {
      let rects = '';
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const col = grid[y * size + x];
        if (col) rects += '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="' + col + '"/>';
      }
      T.download('pixel-art.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges">' + rects + '</svg>', 'image/svg+xml');
    }
    function example() {
      snapshot();
      const heart = [
        '..XX....XX..', '.XXXX..XXXX.', 'XXXXXXXXXXXX', 'XXXXXXXXXXXX',
        '.XXXXXXXXXX.', '..XXXXXXXX..', '...XXXXXX...', '....XXXX....', '.....XX.....',
      ];
      grid.fill(null);
      const ox = Math.floor((size - 12) / 2), oy = Math.floor((size - 9) / 2);
      heart.forEach((line, y) => line.split('').forEach((ch, x) => {
        if (ch === 'X' && ox + x < size && oy + y < size) grid[(oy + y) * size + ox + x] = '#c62f2f';
      }));
      draw();
    }
    const sizeSeg = T.seg([[8, '8×8'], [16, '16×16'], [32, '32×32']], 16, (v) => {
      size = +v; grid = new Array(size * size).fill(null); undoStack.length = 0; draw();
    });
    const toolSeg = T.seg([['paint', '画笔'], ['erase', '橡皮'], ['fill', '填充'], ['pick', '吸管']], 'paint', (v) => tool = v);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.field('画布', sizeSeg), T.field('工具', toolSeg),
        T.btn('撤销', 'btn-ghost btn-sm', () => { const s = undoStack.pop(); if (s) { grid = s; draw(); } else T.toast('没有可撤销的步骤'); }),
        T.btn('示例爱心', 'btn-ghost btn-sm', example),
        T.btn('清空', 'btn-ghost btn-sm', () => { snapshot(); grid.fill(null); draw(); }),
        T.btn('导出 PNG', 'btn-primary btn-sm', exportPNG),
        T.btn('导出 SVG', 'btn-ghost btn-sm', exportSVG),
      ]),
    ]));
    root.appendChild(palRow);
    root.appendChild(T.h('div', { class: 'fun-center' }, [canvas]));
    root.appendChild(T.h('div', { class: 'pane' }, [
      T.h('div', { class: 'pane-label' }, ['CSS box-shadow 代码', T.copyBtn(() => codeOut.value, '复制代码')]),
      codeOut,
    ]));
    paintPalette(); draw();
  };

  /* ================= life 生命游戏 ================= */
  window.BOX_TOOLS.life = function (root, T) {
    injectStyle();
    const W = 56, H = 36, CELL = 14;
    let cells = new Uint8Array(W * H), gen = 0, timer = null, wrap = true, speed = 8;
    const canvas = T.h('canvas', { class: 'tool-canvas', width: W * CELL, height: H * CELL, style: 'width:min(784px,96vw);height:auto;touch-action:none;cursor:pointer' });
    const ctx = canvas.getContext('2d');
    const stats = T.h('div', { class: 'stat-grid' });
    function draw() {
      ctx.fillStyle = '#fbfcfa'; ctx.fillRect(0, 0, W * CELL, H * CELL);
      ctx.fillStyle = '#111111';
      let pop = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (cells[y * W + x]) { pop++; ctx.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2); }
      }
      ctx.strokeStyle = 'rgba(0,0,0,.06)';
      for (let x = 0; x <= W; x++) { ctx.beginPath(); ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, H * CELL); ctx.stroke(); }
      for (let y = 0; y <= H; y++) { ctx.beginPath(); ctx.moveTo(0, y * CELL); ctx.lineTo(W * CELL, y * CELL); ctx.stroke(); }
      stats.innerHTML = '';
      [[gen, '代数'], [pop, '存活细胞'], [W + '×' + H, '棋盘'], [wrap ? '环面' : '有界', '边界']]
        .forEach(([n, l]) => stats.appendChild(T.h('div', { class: 'stat-card' }, [
          T.h('div', { class: 'stat-num', text: String(n) }), T.h('div', { class: 'stat-label', text: l })])));
    }
    function step() {
      const next = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          let nx = x + dx, ny = y + dy;
          if (wrap) { nx = (nx + W) % W; ny = (ny + H) % H; }
          else if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          n += cells[ny * W + nx];
        }
        const alive = cells[y * W + x];
        next[y * W + x] = (alive && (n === 2 || n === 3)) || (!alive && n === 3) ? 1 : 0;
      }
      cells = next; gen++; draw();
    }
    function place(pattern, ox, oy) {
      pattern.forEach((line, y) => line.split('').forEach((ch, x) => {
        if (ch === 'X' && ox + x < W && oy + y < H) cells[(oy + y) * W + ox + x] = 1;
      }));
    }
    const PRESETS = {
      glider: ['.X.', '..X', 'XXX'],
      lwss: ['.X..X', 'X....', 'X...X', 'XXXX.'],
      pulsar: ['..XXX...XXX..', '.............', 'X....X.X....X', 'X....X.X....X', 'X....X.X....X', '..XXX...XXX..', '.............', '..XXX...XXX..', 'X....X.X....X', 'X....X.X....X', 'X....X.X....X', '.............', '..XXX...XXX..'],
      gun: ['........................X', '......................X.X', '............XX......XX............XX', '...........X...X....XX............XX', 'XX........X.....X...XX', 'XX........X...X.X....X.X', '..........X.....X......X', '...........X...X', '............XX'],
      rpent: ['.XX', 'XX.', '.X.'],
    };
    function loadPreset(name) {
      cells.fill(0); gen = 0;
      if (name === 'random') {
        for (let i = 0; i < cells.length; i++) cells[i] = rndInt(100) < 22 ? 1 : 0;
      } else {
        const p = PRESETS[name];
        place(p, Math.max(0, Math.floor((W - Math.max.apply(null, p.map((l) => l.length))) / 2)), Math.max(0, Math.floor((H - p.length) / 2)));
      }
      draw();
    }
    const playBtn = T.btn('开始演化', 'btn-primary', toggle);
    function toggle() {
      if (timer) { clearInterval(timer); timer = null; playBtn.textContent = '开始演化'; }
      else { timer = setInterval(step, Math.round(1000 / speed)); playBtn.textContent = '暂停'; }
    }
    const presetSel = T.select([['glider', '滑翔机'], ['lwss', '轻型飞船'], ['pulsar', '脉冲星'], ['gun', '高斯帕滑翔机枪'], ['rpent', 'R 五联骨牌'], ['random', '随机汤']], 'gun');
    const speedSel = T.select([[2, '慢速'], [8, '中速'], [20, '快速'], [40, '极速']], 8);
    speedSel.addEventListener('change', () => {
      speed = +speedSel.value;
      if (timer) { clearInterval(timer); timer = setInterval(step, Math.round(1000 / speed)); }
    });
    const wrapBox = T.checkbox('环面边界（边缘相连）', true);
    wrapBox.box.addEventListener('change', () => { wrap = wrapBox.box.checked; draw(); });
    let painting = false, paintVal = 1;
    function cellAt(e) {
      const r = canvas.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / r.width * W);
      const y = Math.floor((e.clientY - r.top) / r.height * H);
      return (x < 0 || y < 0 || x >= W || y >= H) ? null : y * W + x;
    }
    canvas.addEventListener('pointerdown', (e) => {
      const i = cellAt(e); if (i == null) return;
      painting = true; paintVal = cells[i] ? 0 : 1; cells[i] = paintVal; draw();
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!painting) return;
      const i = cellAt(e); if (i != null && cells[i] !== paintVal) { cells[i] = paintVal; draw(); }
    });
    ['pointerup', 'pointercancel'].forEach((ev) => canvas.addEventListener(ev, () => painting = false));
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.field('预设图案', presetSel),
        T.btn('载入', 'btn-ghost', () => loadPreset(presetSel.value)),
        playBtn,
        T.btn('单步', 'btn-ghost', step),
        T.btn('清空', 'btn-ghost', () => { cells.fill(0); gen = 0; draw(); }),
        T.field('速度', speedSel), wrapBox,
      ]),
    ]));
    root.appendChild(T.h('div', { class: 'fun-center' }, [canvas]));
    root.appendChild(stats);
    root.appendChild(T.h('div', { class: 'hint', text: '规则：活细胞有 2–3 个邻居存活，死细胞恰有 3 个邻居诞生。点击/拖动画布可手动增删细胞。' }));
    loadPreset('gun');
  };

  /* ================= reaction 反应速度 ================= */
  window.BOX_TOOLS.reaction = function (root, T) {
    injectStyle();
    let state = 'idle', timer = null, startAt = 0;
    const KEY = 'box_reaction_v1';
    let best = T.store.get(KEY, null);
    const times = [];
    const title = T.h('div', { style: 'font-size:clamp(24px,4vw,36px);font-weight:800', text: '点击这里开始' });
    const sub = T.h('div', { class: 'hint', text: '等背景变绿的一瞬间，立刻点击（或按空格）' });
    const stage = T.h('div', { class: 'fun-stage', tabindex: '0', role: 'button' }, [title, sub]);
    const stats = T.h('div', { class: 'stat-grid' });
    function paintStats(last) {
      const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
      stats.innerHTML = '';
      [[last != null ? last + ' ms' : '—', '本次'], [avg != null ? avg + ' ms' : '—', '平均（' + times.length + ' 次）'],
       [best != null ? best + ' ms' : '—', '历史最佳'], [rating(avg), '评级']]
        .forEach(([n, l]) => stats.appendChild(T.h('div', { class: 'stat-card' }, [
          T.h('div', { class: 'stat-num', text: String(n) }), T.h('div', { class: 'stat-label', text: l })])));
    }
    function rating(avg) {
      if (avg == null) return '—';
      if (avg < 180) return '电竞级';
      if (avg < 230) return '非常敏捷';
      if (avg < 300) return '正常水平';
      if (avg < 400) return '稍慢，多练练';
      return '佛系反应';
    }
    function setStage(bg, t, s) {
      stage.style.background = bg; title.textContent = t; sub.textContent = s;
    }
    function begin() {
      state = 'wait';
      setStage('#c62f2f', '等待变绿…', '别抢跑，抢跑要重来');
      title.style.color = '#fff'; sub.style.color = '#ffe9e9';
      timer = setTimeout(() => {
        state = 'ready';
        setStage('#1fa84f', '点！', '');
        startAt = performance.now();
      }, 1500 + rndInt(3000));
    }
    function press() {
      if (state === 'idle' || state === 'done' || state === 'early') { begin(); return; }
      if (state === 'wait') {
        clearTimeout(timer); state = 'early';
        title.style.color = ''; sub.style.color = '';
        setStage('rgba(232,197,71,.35)', '抢跑了！', '还没变绿呢，点击重新开始');
        return;
      }
      if (state === 'ready') {
        const ms = Math.round(performance.now() - startAt);
        times.push(ms);
        if (best == null || ms < best) { best = ms; T.store.set(KEY, best); }
        state = 'done';
        title.style.color = ''; sub.style.color = '';
        setStage('rgba(212,255,51,.35)', ms + ' 毫秒', rating(ms) + ' · 点击再来一次');
        paintStats(ms);
      }
    }
    stage.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
    stage.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) press(); }
    });
    root.appendChild(stage);
    root.appendChild(stats);
    root.appendChild(T.h('div', { class: 'row wrap' }, [
      T.btn('清空成绩', 'btn-ghost btn-sm', () => {
        times.length = 0; best = null; T.store.remove(KEY);
        state = 'idle'; setStage('', '点击这里开始', '等背景变绿的一瞬间，立刻点击（或按空格）');
        paintStats(null);
      }),
      T.h('span', { class: 'hint', text: '人类平均视觉反应约 250ms；最佳成绩保存在本机。' }),
    ]));
    paintStats(null);
  };

  /* ================= typing 打字速度 ================= */
  window.BOX_TOOLS.typing = function (root, T) {
    injectStyle();
    const TEXTS = {
      zh: [
        '清晨的街道还没有完全醒来，卖早点的摊子升起白雾，骑车的人按了一下铃，声音在巷子里轻轻回荡。',
        '把大目标拆成小步骤，每天完成一点点，时间会把这些碎片拼成完整的形状，这就是坚持的意义。',
        '图书馆靠窗的位置总是先被占满，阳光落在书页上，翻页的声音和远处的鸟鸣混在一起，格外安静。',
        '学一门手艺最难的不是开始，而是重复一千遍之后仍然愿意把细节做好，那份耐心比天赋更可靠。',
      ],
      en: [
        'the quick brown fox jumps over the lazy dog while the morning sun rises over the quiet harbor town',
        'practice makes progress and small daily habits compound into remarkable results over the course of a year',
        'a journey of a thousand miles begins with a single step taken in the right direction at the right time',
        'good design is honest and useful and as little design as possible in every detail of the final product',
      ],
      code: [
        'const sum = (a, b) => a + b; console.log(sum(20, 22));',
        'for (let i = 0; i < 10; i++) { if (i % 2 === 0) continue; print(i); }',
        'def greet(name): return f"hello, {name}" if name else "hello, world"',
        'SELECT name, COUNT(*) AS total FROM orders GROUP BY name ORDER BY total DESC;',
      ],
    };
    let mode = 'zh', target = '', startAt = null, finished = false, timer = null;
    const display = T.h('div', { class: 'pane fun-type-text' });
    const input = T.textarea('照着上面的文字输入，计时从第一个字开始…', 4);
    const stats = T.h('div', { class: 'stat-grid' });
    function newText() {
      target = pick(TEXTS[mode]);
      input.value = ''; startAt = null; finished = false;
      clearInterval(timer);
      paint(); input.focus();
    }
    function metrics() {
      const typed = input.value;
      let correct = 0;
      for (let i = 0; i < typed.length && i < target.length; i++) if (typed[i] === target[i]) correct++;
      const secs = startAt ? (Date.now() - startAt) / 1000 : 0;
      const mins = secs / 60;
      const wpm = mins > 0 ? Math.round((correct / 5) / mins) : 0;
      const cpm = mins > 0 ? Math.round(correct / mins) : 0;
      const acc = typed.length ? Math.round(correct / typed.length * 100) : 100;
      return { typed, correct, secs, wpm, cpm, acc };
    }
    function paint() {
      const m = metrics();
      display.innerHTML = '';
      target.split('').forEach((ch, i) => {
        const s = T.h('span', { text: ch });
        if (i < m.typed.length) s.className = m.typed[i] === ch ? 'ok' : 'bad';
        else if (i === m.typed.length) s.className = 'cur';
        display.appendChild(s);
      });
      stats.innerHTML = '';
      [[m.wpm + ' WPM', mode === 'zh' ? '速度（折算）' : '速度'], [m.cpm + ' 字/分', '正确字符速度'],
       [m.acc + '%', '准确率'], [m.secs.toFixed(1) + 's', '用时'],
       [Math.min(m.typed.length, target.length) + ' / ' + target.length, '进度']]
        .forEach(([n, l]) => stats.appendChild(T.h('div', { class: 'stat-card' }, [
          T.h('div', { class: 'stat-num', text: String(n) }), T.h('div', { class: 'stat-label', text: l })])));
      if (!finished && m.typed.length >= target.length && target.length) {
        finished = true; clearInterval(timer);
        const grade = m.acc >= 98 && m.wpm >= 60 ? '行云流水' : m.acc >= 95 && m.wpm >= 40 ? '稳健熟练' : m.acc >= 90 ? '渐入佳境' : '先求准，再求快';
        T.toast('完成！' + m.wpm + ' WPM，准确率 ' + m.acc + '%，' + grade);
        winSound();
      }
    }
    input.addEventListener('input', () => {
      if (!startAt && input.value) {
        startAt = Date.now();
        timer = setInterval(paint, 250);
      }
      paint();
    });
    const modeSeg = T.seg([['zh', '中文句子'], ['en', '英文单词'], ['code', '代码片段']], 'zh', (v) => { mode = v; newText(); });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.field('模式', modeSeg),
        T.btn('换一段', 'btn-primary', newText),
        T.btn('重打本段', 'btn-ghost', () => { input.value = ''; startAt = null; finished = false; clearInterval(timer); paint(); input.focus(); }),
      ]),
      T.h('span', { class: 'hint', text: 'WPM 按「正确字符 ÷ 5 ÷ 分钟」折算；中文另看字/分' }),
    ]));
    root.appendChild(display);
    root.appendChild(input);
    root.appendChild(stats);
    newText();
  };

  /* ================= lifebar 人生进度条 ================= */
  window.BOX_TOOLS.lifebar = function (root, T) {
    injectStyle();
    const birth = T.input('date', '', '1995-06-15');
    const lifeRange = T.h('input', { type: 'range', min: '60', max: '110', value: '80', style: 'width:180px' });
    const retireRange = T.h('input', { type: 'range', min: '45', max: '75', value: '60', style: 'width:180px' });
    const lifeLabel = T.h('span', { class: 'hint' });
    const retireLabel = T.h('span', { class: 'hint' });
    const canvas = T.h('canvas', { class: 'tool-canvas', width: 1040, height: 460, style: 'width:min(1040px,96vw);height:auto' });
    const stats = T.h('div', { class: 'stat-grid' });
    const err = T.errorBox();
    function render() {
      err.clear();
      const b = birth.value ? new Date(birth.value + 'T00:00:00') : null;
      const lifespan = +lifeRange.value, retireAge = +retireRange.value;
      lifeLabel.textContent = '假设寿命 ' + lifespan + ' 岁';
      retireLabel.textContent = '退休年龄 ' + retireAge + ' 岁';
      if (!b || isNaN(b) || b > new Date()) { err.show('请选择一个过去的出生日期'); return; }
      const now = new Date();
      const msDay = 86400000;
      const ageDays = Math.floor((now - b) / msDay);
      const ageYears = ageDays / 365.2425;
      const totalWeeks = Math.round(lifespan * 52.1775);
      const livedWeeks = Math.min(totalWeeks, Math.floor(ageDays / 7));
      const pct = Math.min(100, ageYears / lifespan * 100);
      const yearStart = new Date(now.getFullYear(), 0, 1);
      const yearPct = (now - yearStart) / (new Date(now.getFullYear() + 1, 0, 1) - yearStart) * 100;
      const retireDate = new Date(b.getFullYear() + retireAge, b.getMonth(), b.getDate());
      const toRetire = Math.round((retireDate - now) / msDay);
      // grid: one square per week, 52 per row
      const ctx = canvas.getContext('2d');
      const cols = 52, rows = Math.ceil(totalWeeks / cols);
      const cell = Math.floor(1040 / cols), gap = 2;
      canvas.height = rows * cell + 8;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < totalWeeks; i++) {
        const x = (i % cols) * cell + 2, y = Math.floor(i / cols) * cell + 4;
        const ageAt = i / 52.1775;
        ctx.fillStyle = i < livedWeeks ? (ageAt < 18 ? '#1fa08a' : ageAt < retireAge ? '#111111' : '#e86a17')
          : (i === livedWeeks ? '#c62f2f' : 'rgba(0,0,0,.10)');
        ctx.fillRect(x, y, cell - gap, cell - gap);
      }
      stats.innerHTML = '';
      [[ageYears.toFixed(1) + ' 岁', '当前年龄'], [pct.toFixed(1) + '%', '人生进度（按 ' + lifespan + ' 岁）'],
       [livedWeeks.toLocaleString() + ' 周', '已经度过'], [(totalWeeks - livedWeeks).toLocaleString() + ' 周', '还剩（假设）'],
       [yearPct.toFixed(1) + '%', '今年已过'], [toRetire > 0 ? toRetire.toLocaleString() + ' 天' : '已退休', '距离 ' + retireAge + ' 岁退休'],
       [ageDays.toLocaleString() + ' 天', '出生至今'], [Math.max(0, Math.round(lifespan * 365.2425) - ageDays).toLocaleString() + ' 天', '剩余天数（假设）']]
        .forEach(([n, l]) => stats.appendChild(T.h('div', { class: 'stat-card' }, [
          T.h('div', { class: 'stat-num', text: String(n) }), T.h('div', { class: 'stat-label', text: l })])));
    }
    T.onInput([birth, lifeRange, retireRange], render);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.field('出生日期', birth),
        T.field('假设寿命', T.h('span', { class: 'row' }, [lifeRange, lifeLabel])),
        T.field('退休年龄', T.h('span', { class: 'row' }, [retireRange, retireLabel])),
      ]),
    ]));
    root.appendChild(err.el);
    root.appendChild(stats);
    root.appendChild(T.h('div', { class: 'pane' }, [
      T.h('div', { class: 'pane-label', text: '人生周历：一个格子 = 一周，一行 = 一年' }),
      canvas,
      T.h('div', { class: 'hint', text: '青色 = 18 岁前，黑色 = 工作岁月，橙色 = 退休后，红色 = 本周，浅灰 = 未来。寿命只是假设，格子之外的人生更精彩。' }),
    ]));
    render();
  };

  /* ================= telegraph 摩尔斯发报机 ================= */
  window.BOX_TOOLS.telegraph = function (root, T) {
    injectStyle();
    const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', 0: '-----', '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..--.-', '"': '.-..-.', '@': '.--.-.' };
    const REV = {};
    Object.keys(MORSE).forEach((k) => REV[MORSE[k]] = k);
    const inp = T.textarea('输入英文 / 数字 / 常用标点，例如 SOS HELLO 73', 3);
    inp.value = 'SOS HELLO';
    const codeOut = T.textarea('摩尔斯电码（/ 分隔单词）', 3);
    codeOut.readOnly = true;
    const lamp = T.h('div', { class: 'fun-lamp' });
    const speedRange = T.h('input', { type: 'range', min: '5', max: '30', value: '15', style: 'width:160px' });
    const speedLabel = T.h('span', { class: 'hint' });
    let playing = false, stopFlag = false, osc = null, gainNode = null;
    function encode() {
      let skipped = 0;
      const words = inp.value.toUpperCase().trim().split(/\s+/).filter(Boolean);
      const out = words.map((w) => w.split('').map((ch) => {
        if (MORSE[ch]) return MORSE[ch];
        skipped++; return '';
      }).filter(Boolean).join(' ')).filter(Boolean).join(' / ');
      codeOut.value = out || '（没有可编码的字符；中文请先转拼音字母）';
      speedLabel.textContent = speedRange.value + ' WPM' + (skipped ? ' · 跳过 ' + skipped + ' 个不支持字符' : '');
      return out;
    }
    function beepOn() {
      const ac = audio(); if (!ac) return;
      osc = ac.createOscillator(); gainNode = ac.createGain();
      osc.type = 'sine'; osc.frequency.value = 620;
      gainNode.gain.value = 0.16;
      osc.connect(gainNode).connect(ac.destination);
      osc.start();
      lamp.classList.add('on');
    }
    function beepOff() {
      if (osc) { try { osc.stop(); } catch (e) {} osc = null; }
      lamp.classList.remove('on');
    }
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    async function play() {
      if (playing) { stopFlag = true; return; }
      const code = encode();
      if (!code || code.startsWith('（')) { T.toast('没有可发送的内容'); return; }
      playing = true; stopFlag = false;
      playBtn.textContent = '停止发报';
      const unit = 1200 / (+speedRange.value);
      for (const token of code.split(' ')) {
        if (stopFlag) break;
        if (token === '/') { await sleep(unit * 4); continue; }
        for (const sym of token) {
          if (stopFlag) break;
          beepOn();
          await sleep(unit * (sym === '-' ? 3 : 1));
          beepOff();
          await sleep(unit);
        }
        await sleep(unit * 2);
      }
      beepOff();
      playing = false;
      playBtn.textContent = '开始发报';
    }
    const playBtn = T.btn('开始发报', 'btn-primary', play);
    // manual key
    const manualOut = T.h('div', { class: 'result' }, '按住下方电键（或聚焦后按住空格）：短按 = 点，长按 = 划，停顿自动断字');
    let keyDownAt = 0, curSym = '', decoded = '', letterTimer = null, wordTimer = null;
    function flushLetter() {
      if (!curSym) return;
      decoded += REV[curSym] || '�';
      curSym = '';
      manualOut.textContent = decoded;
      wordTimer = setTimeout(() => { decoded += ' '; manualOut.textContent = decoded; }, 1400);
    }
    function keyDown() {
      if (keyDownAt) return;
      clearTimeout(letterTimer); clearTimeout(wordTimer);
      keyDownAt = Date.now();
      beepOn();
    }
    function keyUp() {
      if (!keyDownAt) return;
      const dur = Date.now() - keyDownAt;
      keyDownAt = 0;
      beepOff();
      curSym += dur < 200 ? '.' : '-';
      manualOut.textContent = decoded + ' [' + curSym + ']';
      letterTimer = setTimeout(flushLetter, 650);
    }
    const key = T.btn('按住发报', 'btn-ghost fun-key');
    key.addEventListener('pointerdown', (e) => { e.preventDefault(); key.setPointerCapture(e.pointerId); keyDown(); });
    ['pointerup', 'pointercancel'].forEach((ev) => key.addEventListener(ev, keyUp));
    key.addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) keyDown(); } });
    key.addEventListener('keyup', (e) => { if (e.code === 'Space') { e.preventDefault(); keyUp(); } });
    const table = T.h('div', { class: 'row wrap' },
      Object.keys(MORSE).slice(0, 36).map((k) => T.h('span', { class: 'chip', text: k + ' ' + MORSE[k] })));
    T.onInput([inp, speedRange], encode);
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '要发送的文字' }), inp]),
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label' }, ['摩尔斯电码', T.copyBtn(() => codeOut.value, '复制电码')]), codeOut]),
    ]));
    root.appendChild(T.h('div', { class: 'fun-center' }, [
      lamp,
      T.h('div', { class: 'row wrap' }, [playBtn, T.field('速度', T.h('span', { class: 'row' }, [speedRange, speedLabel]))]),
    ]));
    root.appendChild(T.h('div', { class: 'pane' }, [
      T.h('div', { class: 'pane-label', text: '手动电键（解码预览）' }),
      manualOut,
      T.h('div', { class: 'row wrap' }, [
        key,
        T.btn('清空解码', 'btn-ghost btn-sm', () => { decoded = ''; curSym = ''; manualOut.textContent = '已清空，按住电键重新发报'; }),
        T.copyBtn(() => decoded.trim(), '复制解码'),
      ]),
    ]));
    root.appendChild(T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '电码对照表（字母与数字）' }), table]));
    encode();
  };

  /* ================= nonsense 废话生成器 ================= */
  window.BOX_TOOLS.nonsense = function (root, T) {
    injectStyle();
    const topic = T.input('text', '主题（可留空），例如：项目延期 / 季度复盘', '项目推进');
    let style = 'work';
    const paraSel = T.select([[1, '1 段'], [2, '2 段'], [3, '3 段'], [5, '5 段']], 2);
    const out = T.textarea('生成结果…', 12);
    out.readOnly = true;
    const BANK = {
      work: {
        open: ['关于{t}，我们需要先对齐一下整体的思路。', '本周{t}的核心抓手，依然是把确定性做足。', '围绕{t}，团队已经形成了初步的共识。'],
        mid: ['从颗粒度上看，关键路径的每个节点都要有明确的负责人和时间锚点。', '我们要打通上下游的信息壁垒，让数据在闭环里流动起来。', '这件事不能只看单点效率，要站在全局视角做资源的最优配置。', '先把底座夯实，再谈上层建筑的快速迭代。', '风险前置、问题前置，是我们一贯坚持的方法论。', '用最小的成本验证最大的假设，这是当前阶段的最优解。'],
        end: ['下一步，我们将持续跟进，确保{t}按既定节奏落地。', '相信在大家的共同努力下，{t}一定能交出一份满意的答卷。', '以上，就是{t}的阶段性同步，欢迎补充。'],
      },
      net: {
        open: ['说起{t}，懂的都懂，不懂的说了也不懂。', '{t}这件事，表面看是小事，细品全是学问。', '最近{t}的风很大，我们来聊聊底层逻辑。'],
        mid: ['说白了，任何复杂问题拆到最后，都是认知和执行力的双重博弈。', '你以为的捷径，往往是别人走过的弯路合集。', '信息差从来不是秘密，秘密是大多数人懒得验证。', '情绪先行的人，永远在为理性买单。', '把时间线拉长，很多焦虑会自动过期。', '真正的门槛，从来不在工具，而在持续投入的意愿。'],
        end: ['总之，{t}没有标准答案，只有适合自己的答案。', '看到这里的都是真爱，{t}我们下期继续。', '以上纯属个人观点，不构成任何建议。'],
      },
      academic: {
        open: ['本文旨在探讨{t}的多维面向及其内在张力。', '{t}作为一个复合型议题，长期以来备受学界关注。', '在既有研究的基础上，{t}仍存在显著的解释空间。'],
        mid: ['从结构主义视角出发，相关变量之间呈现出非线性的耦合关系。', '值得注意的是，样本的异质性可能对结论的外部效度构成挑战。', '通过引入中介变量模型，我们得以窥见其作用机制的冰山一角。', '这一现象并非孤立存在，而是多重因素叠加的必然结果。', '尽管证据链尚不完整，但趋势已初现端倪。', '后续研究可进一步扩大样本，并引入纵向追踪设计。'],
        end: ['综上，{t}的研究仍任重而道远。', '本文的局限亦为未来探索留下了广阔空间。', '期待学界同仁就{t}展开更深入的对话。'],
      },
      lite: {
        open: ['众所周知，{t}是一件很重要的事。', '关于{t}，我简单说两句。', '说到{t}，那就不得不提{t}了。'],
        mid: ['它的重要性，主要体现在它很重要这一点上。', '上次这么重要的时候，还是在上次。', '懂得都懂，不懂的我也不多解释。', '这件事说复杂也复杂，说简单也简单，关键看怎么看。', '只要我们认真对待，认真就会被我们对待。', '时间会证明一切，证明不了的就交给更多时间。'],
        end: ['总之，{t}就是这样，希望对大家有所帮助。', '以上就是关于{t}的全部内容，感谢观看。', '最后祝大家在{t}上都能有所收获。'],
      },
    };
    function gen() {
      const t = topic.value.trim() || '这件事';
      const bank = BANK[style];
      const paras = [];
      const n = +paraSel.value;
      for (let i = 0; i < n; i++) {
        const s = [];
        s.push(pick(bank.open).replace(/\{t\}/g, t));
        shuffled(bank.mid).slice(0, 3 + rndInt(2)).forEach((m) => s.push(m.replace(/\{t\}/g, t)));
        s.push(pick(bank.end).replace(/\{t\}/g, t));
        paras.push(s.join(''));
      }
      out.value = paras.join('\n\n');
    }
    const styleSeg = T.seg([['work', '职场周报'], ['net', '互联网黑话'], ['academic', '学术装腔'], ['lite', '废话文学']], 'work', (v) => { style = v; gen(); });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.field('主题', topic), T.field('风格', styleSeg), T.field('段数', paraSel),
        T.btn('生成一篇', 'btn-primary', gen),
        T.copyBtn(() => out.value, '复制全文'),
        T.btn('下载', 'btn-ghost btn-sm', () => out.value && T.download('nonsense.txt', out.value)),
      ]),
    ]));
    root.appendChild(out);
    root.appendChild(T.h('div', { class: 'hint', text: '模板与文案均为本站自写，仅供娱乐；正式汇报请写人话。' }));
    gen();
  };

  /* ================= clickbait 标题党 ================= */
  window.BOX_TOOLS.clickbait = function (root, T) {
    injectStyle();
    const topic = T.input('text', '输入主题，例如：早起 / 副业 / 学英语', '早起');
    const out = T.h('div');
    let allTitles = [];
    const GROUPS = [
      ['震惊体', [
        '震惊！{t}的人，后来都怎么样了？', '刚刚确认：{t}这件事，终于藏不住了', '别再{t}了！这3个真相越早知道越好',
        '一夜之间，{t}变天了', '看完{t}的真相，我沉默了整整一分钟', '{t}的秘密，99%的人都不知道',
      ]],
      ['公众号体', [
        '{t}，是成年人最顶级的自律', '真正厉害的人，都在悄悄{t}', '你和高手的差距，就藏在{t}里',
        '{t}三年，我看清了生活的真相', '别让{t}，毁了你的人生下半场', '关于{t}，这是我见过最透彻的答案',
      ]],
      ['小红书体', [
        '姐妹们！{t}真的可以冲，亲测有效', '后悔没早点{t}，新手直接抄作业', '{t}保姆级教程，收藏这一篇就够了',
        '普通人{t}的真实感受，说点大实话', '低成本{t}清单，学生党闭眼入', '{t}避坑指南，这些雷我替你踩过了',
      ]],
      ['学术装腔体', [
        '论{t}：一个被长期低估的复合型议题', '{t}的多维面向与内在张力初探', '从结构主义视角看{t}的生成逻辑',
        '{t}研究述评：现状、争议与展望', '被忽视的变量：{t}的作用机制再审视',
      ]],
      ['朋友圈体', [
        '今天{t}了，感觉整个人都在发光', '坚持{t}的第30天，打卡留念', '{t}这件小事，治愈了我的焦虑',
        '和{t}和解后，生活开始变甜了', '记录一下：{t}带来的小确幸',
      ]],
    ];
    function gen() {
      const t = topic.value.trim() || '这件事';
      out.innerHTML = '';
      allTitles = [];
      GROUPS.forEach(([name, templates]) => {
        const titles = shuffled(templates).slice(0, 4).map((s) => s.replace(/\{t\}/g, t));
        allTitles.push('【' + name + '】');
        titles.forEach((title) => allTitles.push(title));
        out.appendChild(T.h('div', { class: 'pane' }, [
          T.h('div', { class: 'pane-label', text: name + '（点击标题复制）' }),
          ...titles.map((title) => T.btn(title, 'btn-ghost fun-title-item', () => T.copyText(title))),
        ]));
      });
    }
    topic.addEventListener('keydown', (e) => { if (e.key === 'Enter') gen(); });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.field('主题', topic),
        T.btn('生成标题', 'btn-primary', gen),
        T.btn('换一批', 'btn-ghost', gen),
        T.copyBtn(() => allTitles.join('\n'), '复制全部'),
      ]),
    ]));
    root.appendChild(out);
    root.appendChild(T.h('div', { class: 'hint', text: '标题模板为本站自写，仅供娱乐与灵感参考；好内容不需要标题党。' }));
    gen();
  };
})();
