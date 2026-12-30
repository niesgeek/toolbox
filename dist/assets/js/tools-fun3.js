/* Fun box (part 2): blindbox/rps/memory/snake/2048/kaomoji/praise/whack/led/emoji/piano/tierlist/colorcard. Own implementation. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  /* ---------- shared helpers ---------- */
  function rnd(n) { // unbiased crypto random int in [0,n)
    if (n <= 1) return 0;
    const max = Math.floor(4294967296 / n) * n, a = new Uint32Array(1);
    do { crypto.getRandomValues(a); } while (a[0] >= max);
    return a[0] % n;
  }
  const pick = (arr) => arr[rnd(arr.length)];
  function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  let AC = null;
  function beep(freq, dur, type, vol, when) {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      const t = AC.currentTime + (when || 0), o = AC.createOscillator(), g = AC.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.15));
      o.connect(g).connect(AC.destination); o.start(t); o.stop(t + (dur || 0.15) + 0.02);
    } catch (e) {}
  }
  const jingle = (notes) => notes.forEach((f, i) => beep(f, 0.18, 'triangle', 0.14, i * 0.09));
  function pane(T, label, kids) { return T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: label })].concat(kids)); }
  function stats(T, el, items) {
    el.innerHTML = '';
    el.appendChild(T.statGrid(items));
  }
  function swipe(el, fn) {
    let sx = 0, sy = 0;
    el.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; }, { passive: true });
    el.addEventListener('touchend', (e) => {
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    }, { passive: true });
  }
  function keys(root, fn) {
    document.addEventListener('keydown', (e) => {
      if (!root.isConnected) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      fn(e);
    });
  }
  const DIRKEY = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };

  /* ---------- blindbox 随机盲盒 ---------- */
  window.BOX_TOOLS.blindbox = function (root, T) {
    const acts = '拍一张窗外的照片|给绿植浇水并夸它一句|用非惯用手写自己的名字|整理桌面只留三样东西|听一首没听过的歌|做十个深蹲|给老朋友发一条问候|写下今天最想吃的东西|把手机放远处专注十分钟|画一个自画像小人|学一个新单词并造句|清理相册里十张截图|站起来伸个大懒腰|泡一杯热饮慢慢喝完|列出三件小确幸|模仿一种动物叫声|把书架按颜色排一排|给未来的自己写一句话|闭眼听一分钟环境声|尝试一道没做过的菜|走一条没走过的路回家|夸夸镜子里的自己|把待办事项删掉一项不重要的|学一个魔术小把戏|给房间换个小摆件位置|读完收藏夹里的一篇文章|做一次深呼吸冥想|整理钱包或卡包|写一首四行小诗|给家人打个电话'.split('|');
    const kinds = ['小挑战', '脑洞', '放松许可', '社交任务'];
    const tasks = [];
    kinds.forEach((k, ki) => acts.forEach((a, i) => { if ((i + ki) % 1 === 0) tasks.push({ name: a, kind: k }); }));
    // 30 acts x 4 kinds = 120 entries (kind rotates by index for variety in display)
    tasks.forEach((t, i) => { t.kind = kinds[i % 4]; });
    let mode = 'task';
    const custom = T.textarea('每行一件奖品，可带权重与稀有标记：\n奶茶一杯,10\n电影票,3\n*隐藏款手办,1', 7);
    custom.value = '奶茶一杯,10\n小蛋糕,6\n电影票,3\n半天假期,2\n*隐藏款大奖,1';
    const pityOn = T.checkbox('开启保底', true);
    const pityN = T.input('number', '', '10'); pityN.min = 2; pityN.max = 100; pityN.style.width = '80px';
    const box = T.h('div', { class: 'big-display', text: '🎁', style: 'font-size:96px;text-align:center;padding:28px 0;cursor:pointer;user-select:none' });
    const out = T.resultBox('点盒子或按「开盒」，看看今天抽到什么');
    const statEl = T.h('div');
    const histEl = T.h('div', { class: 'stack' });
    let sinceRare = T.store.get('box_blindbox_pity', 0);
    let records = T.store.get('box_blindbox_records', []);
    let busy = false;
    function pool() {
      if (mode === 'task') return tasks.map((t) => ({ name: t.name, kind: t.kind, w: 1, rare: false }));
      return custom.value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
        const rare = l.startsWith('*'); const s = rare ? l.slice(1) : l;
        const m = s.match(/^(.*?)[,，]\s*([\d.]+)$/);
        return { name: m ? m[1].trim() : s, kind: rare ? '稀有' : '奖品', w: m ? Math.max(0.01, parseFloat(m[2])) : 1, rare };
      }).filter((p) => p.name);
    }
    function paintStats() {
      const totalW = pool().reduce((s, p) => s + p.w, 0);
      stats(T, statEl, [[records.length, '累计开盒'], [sinceRare, '距上次稀有'], [pool().length, mode === 'task' ? '任务池' : '奖品种类'], [mode === 'task' ? '等概率' : totalW.toFixed(1), '总权重']]);
      histEl.innerHTML = '';
      histEl.appendChild(T.h('div', { class: 'pane-label', text: '最近记录' }));
      if (!records.length) histEl.appendChild(T.h('div', { class: 'hint', text: '还没有记录' }));
      records.slice(0, 10).forEach((r) => histEl.appendChild(T.h('div', { class: 'hint', text: r.time + '　[' + r.kind + '] ' + r.name })));
    }
    function draw() {
      if (busy) return;
      const p = pool();
      if (!p.length) { T.toast('奖品池是空的，先填几件奖品'); return; }
      busy = true;
      box.textContent = '📦';
      let n = 0;
      const faces = ['🎁', '📦', '✨', '🎁', '📦', '💫'];
      const iv = setInterval(() => { box.textContent = faces[n++ % faces.length]; box.style.transform = 'rotate(' + (n % 2 ? -6 : 6) + 'deg) scale(1.05)'; beep(300 + n * 60, 0.05, 'square', 0.04); }, 90);
      setTimeout(() => {
        clearInterval(iv); box.style.transform = '';
        const rares = p.filter((x) => x.rare);
        const pityHit = pityOn.box.checked && rares.length && sinceRare + 1 >= Math.max(2, parseInt(pityN.value, 10) || 10);
        let win;
        if (pityHit) win = pick(rares);
        else {
          let r = (crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296) * p.reduce((s, x) => s + x.w, 0);
          win = p[p.length - 1];
          for (const x of p) { r -= x.w; if (r <= 0) { win = x; break; } }
        }
        sinceRare = win.rare ? 0 : sinceRare + 1;
        T.store.set('box_blindbox_pity', sinceRare);
        box.textContent = win.rare ? '🌟' : '🎉';
        out.set('[' + win.kind + '] ' + win.name + (pityHit ? '\n（保底触发！）' : ''));
        jingle(win.rare ? [523, 659, 784, 1047] : [523, 659, 784]);
        records.unshift({ name: win.name, kind: win.kind, time: new Date().toLocaleString('zh-CN', { hour12: false }) });
        records = records.slice(0, 50); T.store.set('box_blindbox_records', records);
        paintStats(); busy = false;
      }, 720);
    }
    const modeSeg = T.seg([['task', '今日任务（120）'], ['custom', '自定义奖品']], 'task', (v) => { mode = v; customWrap.style.display = v === 'custom' ? '' : 'none'; paintStats(); });
    const customWrap = T.h('div', { class: 'stack', style: 'display:none' }, [
      T.field('奖品清单（名称,权重；* 开头为稀有）', custom),
      T.h('div', { class: 'hint', text: '概率 = 该奖品权重 ÷ 总权重。保底：连续未出稀有达到设定次数，下一次必出稀有。' }),
    ]);
    T.onInput([custom], paintStats);
    box.addEventListener('click', draw);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, [
      modeSeg, pityOn, T.field('保底次数', pityN),
      T.btn('开盒', 'btn-primary', draw),
      T.copyBtn(() => out.el.textContent, '复制结果'),
      T.btn('清空记录', 'btn-ghost btn-sm', () => { records = []; sinceRare = 0; T.store.set('box_blindbox_records', []); T.store.set('box_blindbox_pity', 0); paintStats(); }),
    ])]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '盲盒', [box, out.el]),
      pane(T, '设置与记录', [customWrap, statEl, histEl]),
    ]));
    paintStats();
  };

  /* ---------- rps 石头剪刀布 ---------- */
  window.BOX_TOOLS.rps = function (root, T) {
    const MOVES = [['rock', '✊', '石头'], ['scissors', '✌️', '剪刀'], ['paper', '✋', '布']];
    const beats = { rock: 'scissors', scissors: 'paper', paper: 'rock' };
    let mode = 'cpu', p1 = null;
    let s = T.store.get('box_rps', { w: 0, l: 0, d: 0, streak: 0, best: 0, hist: [] });
    const stage = T.h('div', { class: 'big-display', text: '✊ ✌️ ✋', style: 'font-size:64px;text-align:center;padding:22px 0' });
    const msg = T.resultBox('选一个出拳吧');
    const statEl = T.h('div'), histEl = T.h('div', { class: 'stack' });
    function paint() {
      const total = s.w + s.l + s.d;
      stats(T, statEl, [[s.w, '胜'], [s.l, '负'], [s.d, '平'], [total ? Math.round(s.w / total * 100) + '%' : '-', '胜率'], [s.streak, '当前连胜'], [s.best, '最高连胜']]);
      histEl.innerHTML = '';
      histEl.appendChild(T.h('div', { class: 'pane-label', text: '历史对局' }));
      s.hist.slice(0, 12).forEach((x) => histEl.appendChild(T.h('div', { class: 'hint', text: x })));
    }
    function judge(a, b, labelA, labelB) {
      const ma = MOVES.find((m) => m[0] === a), mb = MOVES.find((m) => m[0] === b);
      stage.textContent = ma[1] + '  vs  ' + mb[1];
      let res;
      if (a === b) { res = '平局'; s.d++; s.streak = 0; beep(440, 0.15, 'sine', 0.1); }
      else if (beats[a] === b) { res = labelA + ' 胜'; s.w++; s.streak++; s.best = Math.max(s.best, s.streak); jingle([523, 659, 784]); }
      else { res = labelB + ' 胜'; s.l++; s.streak = 0; beep(220, 0.25, 'sawtooth', 0.06); }
      msg.set(labelA + '出' + ma[2] + '，' + labelB + '出' + mb[2] + ' —— ' + res + (s.streak >= 3 ? '（' + s.streak + ' 连胜！）' : ''));
      s.hist.unshift(labelA + ' ' + ma[1] + ' vs ' + mb[1] + ' ' + labelB + '：' + res);
      s.hist = s.hist.slice(0, 50); T.store.set('box_rps', s); paint();
    }
    function play(mv) {
      if (mode === 'cpu') {
        let n = 0; stage.textContent = '✊';
        const iv = setInterval(() => { stage.textContent = MOVES[n++ % 3][1]; }, 90);
        setTimeout(() => { clearInterval(iv); judge(mv, pick(MOVES)[0], '你', '电脑'); }, 540);
      } else if (!p1) {
        p1 = mv; stage.textContent = '🤫'; msg.set('玩家 1 已出拳（保密），请玩家 2 出拳');
      } else { const a = p1; p1 = null; judge(a, mv, '玩家 1', '玩家 2'); }
    }
    const modeSeg = T.seg([['cpu', '人机对战'], ['2p', '双人轮流']], 'cpu', (v) => { mode = v; p1 = null; msg.set(v === 'cpu' ? '选一个出拳吧' : '玩家 1 先出拳（保密）'); });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, [
      modeSeg,
      T.btn('清空战绩', 'btn-ghost btn-sm', () => { s = { w: 0, l: 0, d: 0, streak: 0, best: 0, hist: [] }; T.store.set('box_rps', s); paint(); }),
    ])]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '出拳', [stage, T.h('div', { class: 'row wrap', style: 'justify-content:center' },
        MOVES.map((m) => T.btn(m[1] + ' ' + m[2], 'btn-primary', () => play(m[0])))), msg.el]),
      pane(T, '战绩', [statEl, histEl]),
    ]));
    paint();
  };

  /* ---------- memory 记忆翻牌 ---------- */
  window.BOX_TOOLS.memory = function (root, T) {
    const ICONS = '🍎🍌🍇🍓🍑🍍🥝🍒🐶🐱🐼🦊🐸🐵🦁🐷🚗✈️🚀⛵🎸🎺⚽🏀🌸🌻🌵🍄⭐🌙🔥💧🎈🎁'.match(/./gu);
    let size = 4, cards = [], open = [], matched = 0, moves = 0, t0 = 0, timer = null, lock = false;
    const grid = T.h('div', { style: 'display:grid;gap:8px' });
    const statEl = T.h('div'), msg = T.resultBox('翻开两张相同的图案配对');
    function bestKey() { return 'box_memory_best_' + size; }
    function paint(sec) {
      const best = T.store.get(bestKey(), null);
      stats(T, statEl, [[moves, '步数'], [matched + '/' + (size * size / 2), '已配对'], [(sec != null ? sec : (t0 ? Math.floor((Date.now() - t0) / 1000) : 0)) + 's', '用时'],
        [best ? best.moves + ' 步 / ' + best.sec + 's' : '-', '最佳（' + size + '×' + size + '）']]);
    }
    function start() {
      clearInterval(timer); open = []; matched = 0; moves = 0; t0 = 0; lock = false;
      const pairs = shuffle(ICONS).slice(0, size * size / 2);
      cards = shuffle(pairs.concat(pairs)).map((icon) => ({ icon, up: false, done: false }));
      grid.style.gridTemplateColumns = 'repeat(' + size + ',1fr)';
      grid.innerHTML = '';
      cards.forEach((c, i) => {
        const b = T.h('button', { type: 'button', class: 'btn btn-ghost', style: 'aspect-ratio:1;font-size:' + (size === 4 ? 34 : 24) + 'px;padding:0', text: '▣' });
        b.addEventListener('click', () => flip(i, b));
        c.el = b; grid.appendChild(b);
      });
      msg.set('翻开两张相同的图案配对'); paint(0);
    }
    function flip(i, el) {
      const c = cards[i];
      if (lock || c.up || c.done) return;
      if (!t0) { t0 = Date.now(); timer = setInterval(() => paint(), 1000); }
      c.up = true; el.textContent = c.icon; el.classList.remove('btn-ghost'); el.classList.add('btn-primary');
      beep(520, 0.06, 'triangle', 0.06);
      open.push(i);
      if (open.length < 2) return;
      moves++;
      const [a, b] = open; open = [];
      if (cards[a].icon === cards[b].icon) {
        cards[a].done = cards[b].done = true; matched++;
        jingle([659, 880]);
        if (matched === size * size / 2) {
          clearInterval(timer);
          const sec = Math.floor((Date.now() - t0) / 1000);
          const best = T.store.get(bestKey(), null);
          if (!best || moves < best.moves || (moves === best.moves && sec < best.sec)) T.store.set(bestKey(), { moves, sec });
          msg.set('🎉 全部配对！' + moves + ' 步，用时 ' + sec + ' 秒');
          jingle([523, 659, 784, 1047]);
        }
        paint();
      } else {
        lock = true;
        setTimeout(() => {
          [a, b].forEach((j) => { cards[j].up = false; cards[j].el.textContent = '▣'; cards[j].el.classList.add('btn-ghost'); cards[j].el.classList.remove('btn-primary'); });
          lock = false; paint();
        }, 650);
        paint();
      }
    }
    const sizeSeg = T.seg([['4', '4×4 简单'], ['6', '6×6 挑战']], '4', (v) => { size = parseInt(v, 10); start(); });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, [sizeSeg, T.btn('重新开始', 'btn-primary', start)])]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [pane(T, '牌桌', [grid]), pane(T, '成绩', [statEl, msg.el])]));
    start();
  };

  /* ---------- snake 贪吃蛇 ---------- */
  window.BOX_TOOLS.snake = function (root, T) {
    const N = 20, CELL = 20;
    const cv = T.h('canvas', { class: 'tool-canvas', width: N * CELL, height: N * CELL, style: 'width:100%;max-width:440px;aspect-ratio:1;background:#111;border-radius:12px;touch-action:none;display:block;margin:0 auto' });
    const ctx = cv.getContext('2d');
    const statEl = T.h('div'), msg = T.resultBox('方向键 / WASD / 滑动 / 屏幕按钮控制，吃果实变长');
    let snake, dir, nextDir, food, score, speed, timer = null, running = false, paused = false;
    let best = T.store.get('box_snake_best', 0);
    function placeFood() {
      do { food = { x: rnd(N), y: rnd(N) }; } while (snake.some((s) => s.x === food.x && s.y === food.y));
    }
    function draw() {
      ctx.fillStyle = '#111'; ctx.fillRect(0, 0, N * CELL, N * CELL);
      ctx.fillStyle = '#1d1d1d';
      for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) if ((x + y) % 2 === 0) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      ctx.font = (CELL - 2) + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🍎', food.x * CELL + CELL / 2, food.y * CELL + CELL / 2 + 1);
      snake.forEach((s, i) => {
        ctx.fillStyle = i === 0 ? '#D4FF33' : 'hsl(84,80%,' + Math.max(28, 55 - i) + '%)';
        ctx.beginPath(); ctx.roundRect(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2, 5); ctx.fill();
      });
      const hd = snake[0];
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.arc(hd.x * CELL + 7, hd.y * CELL + 8, 2, 0, 7); ctx.arc(hd.x * CELL + 13, hd.y * CELL + 8, 2, 0, 7); ctx.fill();
    }
    function paint() { stats(T, statEl, [[score, '分数'], [snake.length, '长度'], [best, '最高分'], [Math.round(1000 / speed) + ' 格/秒', '速度']]); }
    function step() {
      dir = nextDir;
      const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
      const head = { x: snake[0].x + d[0], y: snake[0].y + d[1] };
      if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N || snake.some((s) => s.x === head.x && s.y === head.y)) return over();
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        score += 10; beep(880, 0.08, 'triangle', 0.1); placeFood();
        if (speed > 70) { speed = Math.max(70, speed - 6); clearInterval(timer); timer = setInterval(step, speed); }
      } else snake.pop();
      draw(); paint();
    }
    function over() {
      running = false; clearInterval(timer);
      if (score > best) { best = score; T.store.set('box_snake_best', best); }
      msg.set('💥 撞了！本局 ' + score + ' 分，长度 ' + snake.length + '。点「开始」再来一局');
      beep(180, 0.4, 'sawtooth', 0.08); draw(); paint();
    }
    function start() {
      snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
      dir = nextDir = 'right'; score = 0; speed = 170; paused = false; running = true;
      placeFood(); clearInterval(timer); timer = setInterval(step, speed);
      msg.set('出发！别撞墙也别咬到自己'); draw(); paint();
    }
    function turn(d) {
      const opp = { up: 'down', down: 'up', left: 'right', right: 'left' };
      if (running && opp[d] !== dir) nextDir = d;
    }
    keys(root, (e) => {
      const d = DIRKEY[e.key];
      if (d) { e.preventDefault(); if (!running) start(); turn(d); }
      if (e.key === ' ' && running) { e.preventDefault(); togglePause(); }
    });
    swipe(cv, (d) => { if (!running) start(); turn(d); });
    function togglePause() {
      if (!running) return;
      paused = !paused;
      if (paused) { clearInterval(timer); msg.set('已暂停，空格或点按钮继续'); }
      else { timer = setInterval(step, speed); msg.set('继续！'); }
    }
    const pad = (label, d) => T.btn(label, 'btn-ghost', () => { if (!running) start(); turn(d); });
    const padEl = T.h('div', { style: 'display:grid;grid-template-columns:repeat(3,64px);gap:6px;justify-content:center' }, [
      T.h('span'), pad('↑', 'up'), T.h('span'),
      pad('←', 'left'), pad('↓', 'down'), pad('→', 'right'),
    ]);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, [
      T.btn('开始 / 重开', 'btn-primary', start), T.btn('暂停 / 继续', 'btn-ghost', togglePause),
    ])]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '蛇场', [cv, padEl]),
      pane(T, '成绩', [statEl, msg.el, T.h('div', { class: 'hint', text: '键盘方向键或 WASD，空格暂停；手机可滑动蛇场或用屏幕按钮。吃得越多速度越快。' })]),
    ]));
    snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }]; score = 0; speed = 170; placeFood(); draw(); paint();
  };

  /* ---------- game2048 ---------- */
  window.BOX_TOOLS.game2048 = function (root, T) {
    const COLORS = { 2: '#eee4da', 4: '#ede0c8', 8: '#f2b179', 16: '#f59563', 32: '#f67c5f', 64: '#f65e3b', 128: '#edcf72', 256: '#edcc61', 512: '#edc850', 1024: '#edc53f', 2048: '#D4FF33' };
    let grid, score, history = [], won = false;
    let best = T.store.get('box_2048_best', 0);
    const board = T.h('div', { style: 'display:grid;grid-template-columns:repeat(4,1fr);gap:8px;background:#bbada0;padding:8px;border-radius:14px;max-width:440px;margin:0 auto;touch-action:none' });
    const statEl = T.h('div'), msg = T.resultBox('方向键 / WASD / 滑动合并相同数字，合成 2048');
    function emptyCells() { const a = []; grid.forEach((v, i) => { if (!v) a.push(i); }); return a; }
    function spawn() { const e = emptyCells(); if (e.length) grid[pick(e)] = rnd(10) === 0 ? 4 : 2; }
    function draw() {
      board.innerHTML = '';
      grid.forEach((v) => {
        board.appendChild(T.h('div', {
          style: 'aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:10px;font-weight:800;font-size:' + (v >= 1024 ? 24 : v >= 128 ? 30 : 36) + 'px;background:' + (v ? (COLORS[v] || '#3c3a32') : '#cdc1b4') + ';color:' + (v && v <= 4 ? '#776e65' : v === 2048 ? '#111' : '#fff'),
          text: v ? String(v) : '',
        }));
      });
      stats(T, statEl, [[score, '分数'], [best, '最高分'], [Math.max.apply(null, grid), '最大块']]);
    }
    function lineVals(idx) { return idx.map((i) => grid[i]).filter(Boolean); }
    function move(d) {
      const before = grid.slice(), beforeScore = score;
      for (let k = 0; k < 4; k++) {
        let idx = [];
        for (let j = 0; j < 4; j++) {
          if (d === 'left') idx.push(k * 4 + j);
          if (d === 'right') idx.push(k * 4 + (3 - j));
          if (d === 'up') idx.push(j * 4 + k);
          if (d === 'down') idx.push((3 - j) * 4 + k);
        }
        const vals = lineVals(idx), merged = [];
        for (let j = 0; j < vals.length; j++) {
          if (vals[j] === vals[j + 1]) { merged.push(vals[j] * 2); score += vals[j] * 2; j++; }
          else merged.push(vals[j]);
        }
        idx.forEach((cell, j) => { grid[cell] = merged[j] || 0; });
      }
      if (grid.join() === before.join()) return;
      history.push({ grid: before, score: beforeScore });
      if (history.length > 50) history.shift();
      spawn(); beep(600, 0.05, 'triangle', 0.05);
      if (score > best) { best = score; T.store.set('box_2048_best', best); }
      if (!won && grid.includes(2048)) { won = true; msg.set('🎉 合成 2048！可以继续冲更高分'); jingle([523, 659, 784, 1047]); }
      else if (!canMove()) msg.set('棋盘满了，本局 ' + score + ' 分。点「新局」再来');
      draw();
    }
    function canMove() {
      if (emptyCells().length) return true;
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        const v = grid[y * 4 + x];
        if (x < 3 && grid[y * 4 + x + 1] === v) return true;
        if (y < 3 && grid[(y + 1) * 4 + x] === v) return true;
      }
      return false;
    }
    function start() { grid = Array(16).fill(0); score = 0; history = []; won = false; spawn(); spawn(); msg.set('方向键 / WASD / 滑动合并相同数字，合成 2048'); draw(); }
    function undo() {
      const h = history.pop();
      if (!h) { T.toast('没有可撤销的步'); return; }
      grid = h.grid; score = h.score; msg.set('已撤销一步'); draw();
    }
    keys(root, (e) => { const d = DIRKEY[e.key]; if (d) { e.preventDefault(); move(d); } });
    swipe(board, move);
    const pad = (label, d) => T.btn(label, 'btn-ghost', () => move(d));
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, [
      T.btn('新局', 'btn-primary', start), T.btn('撤销一步', 'btn-ghost', undo),
    ])]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      pane(T, '棋盘', [board, T.h('div', { style: 'display:grid;grid-template-columns:repeat(3,64px);gap:6px;justify-content:center;margin-top:10px' }, [
        T.h('span'), pad('↑', 'up'), T.h('span'), pad('←', 'left'), pad('↓', 'down'), pad('→', 'right')])]),
      pane(T, '成绩', [statEl, msg.el]),
    ]));
    start();
  };

  /* ---------- kaomoji 颜文字库 ---------- */
  window.BOX_TOOLS.kaomoji = function (root, T) {
    const DATA = {
      '开心': '(≧▽≦)|(◕‿◕)|(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧|(｡♥‿♥｡)|(´▽`ʃ♡ƪ)|(≧◡≦)|(◠‿◠)|(ᵔᴥᵔ)|(≧∇≦)/|(☆▽☆)|(๑>ᴗ<๑)|(◍•ᴗ•◍)|(✿◠‿◠)|(≧ω≦)|(◕‿↼)|ヽ(>∀<☆)ノ|(´∀｀)♡|(◔‿◔)|(≧▽≦)ゞ|(＾▽＾)'.split('|'),
      '卖萌': '(｡･ω･｡)|(´･ω･`)|(ฅ^•ﻌ•^ฅ)|(◕ᴥ◕)|(≧◡≦) ♡|(๑´ڡ`๑)|(◍•ᴗ•◍)❤|(˶ᵔᵕᵔ˶)|(≧ω≦)ﾉ|(◕‿◕✿)|(´｡• ω •｡`)|(๑•̀ㅂ•́)و✧|(◠‿◠✿)|(≧∇≦)ﾉ|(｡◕‿◕｡)|(´▽`ʃƪ)|(◕‿◕)♡|(≧▽≦)つ|(๑>◡<๑)|(◍•ᴗ•◍)ゝ'.split('|'),
      '难过': '(╥_╥)|(ಥ_ಥ)|(´;ω;`)|(◞‸◟)|(╥﹏╥)|(T_T)|(；ω；)|(´-ω-`)|(◕︵◕)|(≧Д≦)|(ノ_<。)|(╯︵╰,)|(´･_･`)|(◞‸◟ )|(；￣Д￣)|(╥ω╥)|(´；ω；`)|(◕_◕)|(ಥ﹏ಥ)|(╯_╰)'.split('|'),
      '生气': '(╯°□°)╯︵ ┻━┻|(¬_¬)|(≧Д≦)ノ|(╬ಠ益ಠ)|(눈_눈)|(◣_◢)|(╯‵□′)╯|(¬‿¬)|(ಠ_ಠ)|(≧ヘ≦)|(╯°Д°)╯|(¬_¬ )|(◕‿◕)╬|(╬◣д◢)|(눈‸눈)|(≧д≦)|(╯︵╰)凸|(¬､¬)|(ಠ╭╮ಠ)|(╬≧д≦)'.split('|'),
      '惊讶': '(⊙_⊙)|(°o°)|(⊙o⊙)|(ﾟДﾟ)|(°ロ°)|(⊙_⊙;)|(ﾟoﾟ)|(°Д°)|(⊙△⊙)|(ﾟ∀ﾟ)|(°▽°)|(⊙﹏⊙)|(ﾟДﾟ≡ﾟДﾟ)|(°o° )|(⊙ω⊙)|(ﾟωﾟ)|(°_°)|(⊙.⊙)|(ﾟ▽ﾟ)|(°∀°)'.split('|'),
      '日常': '(￣▽￣)ノ|(´-ω-`)|_(:з」∠)_|(¦3[▓▓]|(￣o￣) . z Z|(´∀`)ノ|(￣▽￣)/|(¦3ꇤ[▓▓]|(´-ι_-｀)|(￣ω￣)|_(:3」∠)_|(´▽`)ノ|(￣▽￣)b|(¦3[▓▓]ﾉ|(´-ω-`)つ|(￣o￣)ノ|(¦3ꇤ[▓▓]ﾉ|(´∀`)b|(￣▽￣)ゞ|_(:з」∠)ﾉ'.split('|'),
    };
    let cat = '全部';
    const q = T.input('search', '搜索颜文字…');
    const grid = T.h('div', { class: 'row wrap' });
    const count = T.h('span', { class: 'hint' });
    function all() {
      const out = [];
      Object.keys(DATA).forEach((c) => DATA[c].forEach((k) => out.push({ k, c })));
      return out;
    }
    function paint() {
      const kw = q.value.trim();
      const list = all().filter((x) => (cat === '全部' || x.c === cat) && (!kw || x.k.includes(kw) || x.c.includes(kw)));
      count.textContent = '共 ' + all().length + ' 个，当前显示 ' + list.length + ' 个，点击复制';
      grid.innerHTML = '';
      if (!list.length) grid.appendChild(T.h('div', { class: 'hint', text: '没找到，换个关键词试试' }));
      list.forEach((x) => grid.appendChild(T.btn(x.k, 'btn-ghost', () => T.copyText(x.k))));
    }
    const catSeg = T.seg(['全部'].concat(Object.keys(DATA)), '全部', (v) => { cat = v; paint(); });
    T.onInput([q], paint);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, [
      catSeg, q, T.btn('随机抽一个', 'btn-primary', () => T.copyText(pick(all()).k)), count,
    ])]));
    root.appendChild(pane(T, '颜文字（点一下复制）', [grid]));
    paint();
  };

  /* ---------- praise 夸夸生成器 ---------- */
  window.BOX_TOOLS.praise = function (root, T) {
    const name = T.input('text', '名字，如：小明', '');
    const point = T.input('text', '想夸的点（可空），如：做饭、写代码、耐心', '');
    let style = 'gentle';
    const out = T.h('div', { class: 'stack' });
    const OPEN = ['说真的', '不得不说', '讲道理', '有一说一', '认真讲', '我发现'];
    const CORE = ['{n}身上有种让人安心的靠谱感', '{n}做事的那股认真劲儿特别打动人', '跟{n}相处久了会发现，靠谱两个字就是为{n}准备的', '{n}的审美和判断力一直在线', '{n}总能把复杂的事情处理得井井有条', '{n}笑起来的样子能把坏心情赶跑', '{n}的执行力强得不像话，说到就做到', '{n}待人接物的分寸感拿捏得恰到好处', '{n}脑子里总有让人眼前一亮的想法', '{n}的耐心和温柔是稀缺资源', '{n}往那儿一站，气场就稳了', '{n}的学习速度快得让人羡慕'];
    const POINT = ['尤其是{p}这件事，{n}做得比大多数人认真十倍', '单说{p}，{n}的水准已经可以开班授课了', '{n}在{p}上的功力，是时间一点点磨出来的', '每次看到{n}{p}，都觉得这就是热爱的样子', '{p}这块，{n}从来没让人失望过'];
    const RAINBOW = ['{n}是人间宝藏、行走的快乐源泉', '如果优秀有代言人，那一定是{n}', '{n}的存在让这个世界亮了好几个度', '夸{n}的词我词典里不够用，得现编', '{n}就是那种越了解越喜欢的人', '把{n}的好写成书，能出个三部曲', '{n}的闪光点多到需要戴墨镜看', '遇见{n}是今年最幸运的事之一'];
    const END = ['，继续保持！', '，这话我放这儿了。', '，不接受反驳。', '，值得被更多人看见。', '，今天也要开开心心。', '，好运气会一直跟着你。'];
    function gen() {
      const n = name.value.trim() || '你';
      const p = point.value.trim();
      const used = new Set(), lines = [];
      let guard = 0;
      while (lines.length < 6 && guard++ < 200) {
        let s;
        const r = rnd(10);
        if (p && r < 4) s = pick(POINT);
        else if (style === 'rainbow' && r < 8) s = pick(RAINBOW);
        else s = pick(CORE);
        s = (rnd(2) ? pick(OPEN) + '，' : '') + s.replace(/\{n\}/g, n).replace(/\{p\}/g, p) + pick(END);
        if (used.has(s)) continue;
        used.add(s); lines.push(s);
      }
      out.innerHTML = '';
      lines.forEach((s) => out.appendChild(T.h('div', { class: 'result', style: 'display:flex;justify-content:space-between;gap:10px;align-items:center' }, [
        T.h('span', { text: s }), T.copyBtn(s, '复制'),
      ])));
      out.dataset.all = lines.join('\n');
    }
    const styleSeg = T.seg([['gentle', '真诚轻夸'], ['rainbow', '彩虹屁']], 'gentle', (v) => { style = v; gen(); });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, [
      T.field('名字', name), T.field('想夸的点', point), styleSeg,
      T.btn('生成夸夸', 'btn-primary', gen),
      T.copyBtn(() => out.dataset.all || '', '复制全部'),
    ])]));
    root.appendChild(pane(T, '夸夸文案（每条可单独复制）', [out]));
    gen();
  };

  /* ---------- whack 打地鼠 ---------- */
  window.BOX_TOOLS.whack = function (root, T) {
    let diff = 'normal', score = 0, combo = 0, maxCombo = 0, hits = 0, shown = 0, timeLeft = 30, playing = false;
    let best = T.store.get('box_whack_best', 0);
    let spawnTimer = null, clockTimer = null;
    const HOLES = 9;
    const grid = T.h('div', { style: 'display:grid;grid-template-columns:repeat(3,1fr);gap:10px;max-width:420px;margin:0 auto' });
    const cells = [];
    for (let i = 0; i < HOLES; i++) {
      const b = T.h('button', { type: 'button', class: 'btn btn-ghost', style: 'aspect-ratio:1;font-size:44px;padding:0;background:#3a2d20', text: '🕳️' });
      b.addEventListener('click', () => hit(i));
      cells.push({ el: b, up: false, golden: false, hide: null });
      grid.appendChild(b);
    }
    const statEl = T.h('div'), msg = T.resultBox('选难度点开始，地鼠冒头就点它，金地鼠 3 分');
    const CONF = { easy: { gap: 850, stay: 1100 }, normal: { gap: 620, stay: 850 }, hard: { gap: 420, stay: 600 } };
    function paint() { stats(T, statEl, [[score, '分数'], [combo, '连击'], [maxCombo, '最高连击'], [shown ? Math.round(hits / shown * 100) + '%' : '-', '命中率'], [timeLeft + 's', '剩余时间'], [best, '最高分']]); }
    function pop() {
      if (!playing) return;
      const free = cells.map((c, i) => i).filter((i) => !cells[i].up);
      if (free.length) {
        const i = pick(free), c = cells[i];
        c.up = true; c.golden = rnd(10) === 0; shown++;
        c.el.textContent = c.golden ? '🌟🐹' : '🐹';
        c.el.style.fontSize = c.golden ? '30px' : '44px';
        c.hide = setTimeout(() => {
          if (c.up) { c.up = false; c.el.textContent = '🕳️'; combo = 0; paint(); }
        }, CONF[diff].stay);
      }
      spawnTimer = setTimeout(pop, CONF[diff].gap * (0.7 + rnd(60) / 100));
    }
    function hit(i) {
      const c = cells[i];
      if (!playing || !c.up) { if (playing) { combo = 0; paint(); } return; }
      clearTimeout(c.hide); c.up = false; c.el.textContent = '💥';
      setTimeout(() => { if (!c.up) c.el.textContent = '🕳️'; }, 180);
      hits++; combo++; maxCombo = Math.max(maxCombo, combo);
      score += (c.golden ? 3 : 1) + (combo >= 5 ? 1 : 0);
      beep(c.golden ? 1180 : 700 + combo * 30, 0.08, 'triangle', 0.1);
      paint();
    }
    function start() {
      score = 0; combo = 0; maxCombo = 0; hits = 0; shown = 0; timeLeft = 30; playing = true;
      cells.forEach((c) => { c.up = false; c.el.textContent = '🕳️'; clearTimeout(c.hide); });
      clearTimeout(spawnTimer); clearInterval(clockTimer);
      msg.set('打！金地鼠 3 分，连击 5 次以上每次额外 +1');
      clockTimer = setInterval(() => {
        timeLeft--; paint();
        if (timeLeft <= 0) {
          playing = false; clearTimeout(spawnTimer); clearInterval(clockTimer);
          cells.forEach((c) => { c.up = false; c.el.textContent = '🕳️'; });
          if (score > best) { best = score; T.store.set('box_whack_best', best); }
          msg.set('⏰ 时间到！' + score + ' 分，最高连击 ' + maxCombo + '，命中率 ' + (shown ? Math.round(hits / shown * 100) : 0) + '%');
          jingle([523, 659, 784]); paint();
        }
      }, 1000);
      pop(); paint();
    }
    const diffSeg = T.seg([['easy', '简单'], ['normal', '普通'], ['hard', '困难']], 'normal', (v) => { diff = v; });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, [diffSeg, T.btn('开始（30 秒）', 'btn-primary', start)])]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [pane(T, '地鼠洞', [grid]), pane(T, '成绩', [statEl, msg.el])]));
    paint();
  };

  /* ---------- led LED 滚动字幕 ---------- */
  window.BOX_TOOLS.led = function (root, T) {
    const text = T.input('text', '要滚动的文字', '欢迎来到我的直播间 ✨');
    const color = T.input('color', '', '#D4FF33'); color.style.width = '64px'; color.style.padding = '2px';
    const bg = T.input('color', '', '#000000'); bg.style.width = '64px'; bg.style.padding = '2px';
    const speed = T.input('range'); speed.min = 2; speed.max = 30; speed.value = 10;
    const size = T.input('range'); size.min = 40; size.max = 220; size.value = 120;
    const stage = T.h('div', { style: 'position:relative;overflow:hidden;height:220px;border-radius:14px;background:#000' });
    const line = T.h('div', { style: 'position:absolute;white-space:nowrap;font-weight:800;top:50%;transform:translateY(-50%);will-change:left' });
    stage.appendChild(line);
    let raf = null, x = 0, full = false;
    function apply() {
      line.textContent = text.value || 'LED';
      line.style.color = color.value;
      line.style.fontSize = size.value + 'px';
      line.style.textShadow = '0 0 18px ' + color.value;
      stage.style.background = bg.value;
      if (full) { stage.style.height = '100%'; }
    }
    function loop() {
      if (!root.isConnected && !full) return;
      x -= parseInt(speed.value, 10) / 2;
      if (x < -line.offsetWidth) x = stage.clientWidth;
      line.style.left = x + 'px';
      raf = requestAnimationFrame(loop);
    }
    function fullscreen() {
      full = true; apply();
      const fs = stage.requestFullscreen || stage.webkitRequestFullscreen;
      if (fs) fs.call(stage).catch(() => T.toast('全屏被浏览器拦截，已在页面内放大预览'));
      else T.toast('当前浏览器不支持全屏，已在页面内预览');
      x = stage.clientWidth;
      T.toast('横屏拿手机效果最佳，点任意处或按 Esc 退出全屏');
    }
    stage.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); });
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { full = false; stage.style.height = '220px'; } });
    T.onInput([text, color, bg, speed, size], apply);
    const presets = ['#D4FF33', '#FF4D6D', '#33CCFF', '#FFAA00', '#FFFFFF', '#B388FF'].map((c) =>
      T.btn('●', 'btn-ghost btn-sm', () => { color.value = c; apply(); }));
    presets.forEach((b, i) => { b.style.color = ['#D4FF33', '#FF4D6D', '#33CCFF', '#FFAA00', '#FFFFFF', '#B388FF'][i]; b.style.fontSize = '20px'; });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, [
      T.field('文字', text), T.field('字色', color), T.field('底色', bg),
      T.field('速度', speed), T.field('字号', size),
      T.btn('全屏滚动', 'btn-primary', fullscreen),
    ])]));
    root.appendChild(pane(T, '预览（点预览区可退出全屏）', [
      stage,
      T.h('div', { class: 'row wrap' }, [T.h('span', { class: 'hint', text: '常用字色：' })].concat(presets)),
      T.h('div', { class: 'hint', text: '演唱会、接机、直播间都适用。手机横屏 + 全屏就是一块手持 LED 牌。' }),
    ]));
    apply(); x = 600; loop();
  };

  /* ---------- emoji Emoji 大全 ---------- */
  window.BOX_TOOLS.emoji = function (root, T) {
    const DATA = {
      '表情': '😀微笑|😁露齿笑|😂笑哭|🤣笑翻|😊害羞笑|😍花痴|🥰喜爱|😘飞吻|😎酷|🤩星星眼|🥳派对脸|😏得意|😌放松|😴睡觉|🤤流口水|😋好吃|🤔思考|🤨挑眉|😐无语|😑面无表情|🙄翻白眼|😬龇牙|🤥说谎|😌释然|😪困|🤒生病|🤕受伤|🤢恶心|🥵热|🥶冷|🥴晕|😵眩晕|🤯爆炸头|🥺可怜|😢哭|😭大哭|😱尖叫|😤生气哼|😡愤怒|🤬骂人|😈恶魔笑|👿小恶魔|💀骷髅|💩便便|🤡小丑|👻幽灵|👽外星人|🤖机器人|🎃南瓜灯|😺笑猫|😻花痴猫|🙀惊吓猫'.split('|'),
      '手势人物': '👍点赞|👎差评|👌OK|✌️胜利|🤞祈祷交叉|🤟爱你手势|🤘摇滚|👈指左|👉指右|👆指上|👇指下|☝️指一|✋举手|🤚手背|🖐️五指|🖖瓦肯|👋挥手|🤙打电话|💪肌肉|🙏祈祷|👏鼓掌|🙌庆祝|👐张开双手|🤲掌心向上|🤝握手|✍️写字|💅美甲|🤳自拍|👀眼睛|👁️单眼|👂耳朵|👃鼻子|👄嘴唇|💋唇印|👶婴儿|👧女孩|👦男孩|👩女人|👨男人|👵奶奶|👴爷爷|👮警察|🕵️侦探|👷工人|👸公主|🤴王子|🦸超级英雄|🧙巫师|🧚仙女|🧛吸血鬼|🧟僵尸|👼天使|🎅圣诞老人'.split('|'),
      '动物自然': '🐶狗|🐱猫|🐭老鼠|🐹仓鼠|🐰兔子|🦊狐狸|🐻熊|🐼熊猫|🐨考拉|🐯老虎|🦁狮子|🐮牛|🐷猪|🐸青蛙|🐵猴子|🙈捂眼猴|🙉捂耳猴|🙊捂嘴猴|🐔鸡|🐧企鹅|🐦鸟|🐤小鸡|🦆鸭子|🦅鹰|🦉猫头鹰|🦇蝙蝠|🐺狼|🐗野猪|🐴马|🦄独角兽|🐝蜜蜂|🐛毛毛虫|🦋蝴蝶|🐌蜗牛|🐞瓢虫|🐜蚂蚁|🕷️蜘蛛|🦂蝎子|🐢乌龟|🐍蛇|🦎蜥蜴|🐙章鱼|🦑鱿鱼|🦐虾|🦀螃蟹|🐡河豚|🐠热带鱼|🐟鱼|🐬海豚|🐳鲸鱼|🦈鲨鱼|🌸樱花|🌹玫瑰|🌻向日葵|🌷郁金香|🌵仙人掌|🌲松树|🌳大树|🍀四叶草|🍁枫叶|🍂落叶|🌍地球|🌙月亮|⭐星星|☀️太阳|🌈彩虹|☁️云|⛈️雷雨|❄️雪花|🔥火焰|💧水滴|🌊海浪'.split('|'),
      '食物': '🍎苹果|🍐梨|🍊橙子|🍋柠檬|🍌香蕉|🍉西瓜|🍇葡萄|🍓草莓|🍈哈密瓜|🍒樱桃|🍑桃子|🥭芒果|🍍菠萝|🥥椰子|🥝猕猴桃|🍅番茄|🍆茄子|🥑牛油果|🥦西兰花|🥬生菜|🥒黄瓜|🌶️辣椒|🌽玉米|🥕胡萝卜|🥔土豆|🍠红薯|🥐可颂|🍞面包|🥖法棍|🥨椒盐卷|🧀奶酪|🥚鸡蛋|🍳煎蛋|🥞松饼|🥓培根|🍔汉堡|🍟薯条|🍕披萨|🌭热狗|🥪三明治|🌮塔可|🌯卷饼|🍜拉面|🍝意面|🍣寿司|🍱便当|🍛咖喱饭|🍚米饭|🥟饺子|🍤天妇罗|🍦冰淇淋|🍰蛋糕|🎂生日蛋糕|🍩甜甜圈|🍪饼干|🍫巧克力|🍬糖果|🍭棒棒糖|☕咖啡|🍵茶|🧋珍珠奶茶|🥤饮料|🍺啤酒|🍷红酒|🥂香槟|🍸鸡尾酒'.split('|'),
      '物品活动': '⚽足球|🏀篮球|🏈橄榄球|⚾棒球|🎾网球|🏐排球|🏓乒乓球|🏸羽毛球|🥅球门|🏒冰球|🥊拳击|🥋武道服|🎽运动背心|🛹滑板|🎿滑雪|🏂单板滑雪|🏄冲浪|🏊游泳|🚴骑行|🧘瑜伽|🎮游戏手柄|🕹️摇杆|🎲骰子|♟️国际象棋|🎯飞镖|🎳保龄球|🎸吉他|🎹钢琴|🎺小号|🎻小提琴|🥁鼓|🎤麦克风|🎧耳机|📱手机|💻电脑|⌨️键盘|🖥️显示器|📷相机|📹摄像机|📺电视|⏰闹钟|⌚手表|💡灯泡|🔦手电筒|🔋电池|🔌插头|💰钱袋|💵美元|💳信用卡|💎宝石|⚖️天平|🔧扳手|🔨锤子|⚙️齿轮|🧲磁铁|💣炸弹|🔪刀|🛡️盾牌|🚬香烟|⚰️棺材|🔮水晶球|🧿恶魔之眼|🎁礼物|🎈气球|🎉庆祝|🎊五彩纸屑|🏆奖杯|🥇金牌|🥈银牌|🥉铜牌|🏅奖章|🎖️军功章|👑皇冠|💍戒指|👗裙子|👕T恤|👖牛仔裤|👟运动鞋|🎒背包|👜手提包|🕶️墨镜|🌂雨伞'.split('|'),
      '旅行符号': '🚗汽车|🚕出租车|🚌公交车|🚎无轨电车|🏎️赛车|🚓警车|🚑救护车|🚒消防车|🚲自行车|🛵小摩托|🏍️摩托车|✈️飞机|🚀火箭|🛸飞碟|🚁直升机|⛵帆船|🚢轮船|🚤快艇|🚂火车|🚇地铁|🚉车站|🗺️地图|🧭指南针|🏖️海滩|🏝️小岛|🏜️沙漠|🌋火山|⛰️山|🏕️露营|🏠房子|🏢办公楼|🏥医院|🏦银行|🏨酒店|🏫学校|🗼东京塔|🗽自由女神|🎡摩天轮|🎢过山车|⛲喷泉|🌉夜桥|❤️红心|🧡橙心|💛黄心|💚绿心|💙蓝心|💜紫心|🖤黑心|🤍白心|💔心碎|💕双心|💖闪亮心|💗心跳|💓心动|💞旋转心|💟心形装饰|☮️和平|✝️十字架|☪️星月|🕉️唵|☸️法轮|✡️六芒星|🔯六角星|🛐礼拜场所|⛎蛇夫座|♈白羊座|♉金牛座|♊双子座|♋巨蟹座|♌狮子座|♍处女座|♎天秤座|♏天蝎座|♐射手座|♑摩羯座|♒水瓶座|♓双鱼座|🆔ID|⚛️原子|🉑可|☢️辐射|☣️生物危害|📴关机|📳振动|🈶有|🈚无|🈸申|🈺营|🈷️月|✴️八角星|🆚VS|💮白花|🉐得|㊙️秘|㊗️祝|🈴合|🈵满|🈹割|🈲禁|🅰️A型血|🅱️B型血|🆎AB型血|🆑CL|🅾️O型血|🆘SOS|❌叉|⭕圈|🛑停止|⛔禁止|📛名牌|🚫禁止进入|💯满分|💢愤怒符号|♨️温泉|🚷禁止行人|🚯禁止乱扔|🚳禁止自行车|🚱非饮用水|🔞十八禁|📵禁止手机|🚭禁止吸烟|❗感叹号|❕白色感叹号|❓问号|❔白色问号|‼️双感叹号|⁉️感叹问号|🔅低亮度|🔆高亮度|〽️庵点|⚠️警告|🚸儿童过街|🔱三叉戟|⚜️百合花|🔰初学者|♻️回收|✅勾|🈯指|💹图表上升|❇️火花|✳️八角星号|❎叉框|🌐带经纬网的地球|💠菱形|Ⓜ️M圈|🌀旋风|💤睡觉符号|🏧ATM|🚾洗手间|♿轮椅|🅿️停车|🈳空|🈂️服务|🛂护照检查|🛃海关|🛄行李提取|🛅行李寄存|🚹男士|🚺女士|🚼婴儿|🚻卫生间|🚮垃圾箱|🎦电影院|📶信号|🈁这里|🔣符号输入|ℹ️信息|🔤字母输入|🔡小写输入|🔠大写输入|🆖NG|🆗OK|🆙UP|🆒COOL|🆕NEW|🆓FREE|0️⃣0|1️⃣1|2️⃣2|3️⃣3|4️⃣4|5️⃣5|6️⃣6|7️⃣7|8️⃣8|9️⃣9|🔟10|🔢数字输入|#️⃣井号|*️⃣星号|⏏️弹出|▶️播放|⏸️暂停|⏯️播放暂停|⏹️停止|⏺️录制|⏭️下一曲|⏮️上一曲|⏩快进|⏪快退|⏫快速上升|⏬快速下降|◀️反向播放|🔼上升|🔽下降|➡️右箭头|⬅️左箭头|⬆️上箭头|⬇️下箭头|↗️右上|↘️右下|↙️左下|↖️左上|↕️上下|↔️左右|↩️右弯左|↪️左弯右|⤴️上弯右|⤵️下弯右|🔀随机播放|🔁循环|🔂单曲循环|🔄刷新|🔃顺时针|🎵音符|🎶音符组|➕加|➖减|➗除|✖️乘|♾️无穷|💲美元符号|💱货币兑换|™️商标|©️版权|®️注册|👁️‍🗨️眼睛气泡|🔚END|🔙BACK|🔛ON|🔝TOP|🔜SOON|〰️波浪线|➰卷曲环|➿双环|✔️勾选|☑️勾选框|🔘单选按钮|🔴红圈|🟠橙圈|🟡黄圈|🟢绿圈|🔵蓝圈|🟣紫圈|⚫黑圈|⚪白圈|🟤棕圈|🔺红三角上|🔻红三角下|🔸小橙菱形|🔹小蓝菱形|🔶大橙菱形|🔷大蓝菱形|🔳白方框|🔲黑方框|▪️小黑方|▫️小白方|◾中黑方|◽中白方|◼️大黑方|◻️大白方|🟥红方|🟧橙方|🟨黄方|🟩绿方|🟦蓝方|🟪紫方|⬛黑方|⬜白方|🟫棕方|🔈低音量|🔇静音|🔉中音量|🔊高音量|🔔铃铛|🔕静音铃|📣喇叭|📢扩音器|💬对话气泡|💭思考气泡|🗯️愤怒气泡|♠️黑桃|♣️梅花|♥️红桃|♦️方块|🃏小丑牌|🀄麻将|🕐一点|🕑两点|🕒三点|🕓四点|🕔五点|🕕六点|🕖七点|🕗八点|🕘九点|🕙十点|🕚十一点|🕛十二点'.split('|'),
    };
    let cat = '全部';
    const q = T.input('search', '搜中文名，如：猫、开心、爱心');
    const grid = T.h('div', { class: 'row wrap' });
    const combo = T.input('text', '点选的 emoji 会拼到这里，可编辑');
    const count = T.h('span', { class: 'hint' });
    const recentEl = T.h('div', { class: 'row wrap' });
    let recent = T.store.get('box_emoji_recent', []);
    function parse(tok) {
      const m = tok.match(/^([\s\S]*?)([\u4e00-\u9fff].*)$/);
      return m ? { e: m[1], name: m[2] } : { e: tok, name: tok };
    }
    function all() {
      const out = [];
      Object.keys(DATA).forEach((c) => DATA[c].forEach((tok) => { const p = parse(tok); out.push({ e: p.e, name: p.name, c }); }));
      return out;
    }
    function useEmoji(e) {
      combo.value += e;
      recent = [e].concat(recent.filter((x) => x !== e)).slice(0, 24);
      T.store.set('box_emoji_recent', recent); paintRecent();
      T.copyText(e);
    }
    function paintRecent() {
      recentEl.innerHTML = '';
      if (recent.length) recentEl.appendChild(T.h('span', { class: 'hint', text: '最近使用：' }));
      recent.forEach((e) => recentEl.appendChild(T.btn(e, 'btn-ghost btn-sm', () => useEmoji(e))));
    }
    function paint() {
      const kw = q.value.trim();
      const list = all().filter((x) => (cat === '全部' || x.c === cat) && (!kw || x.name.includes(kw) || x.c.includes(kw)));
      count.textContent = '共 ' + all().length + ' 个，显示 ' + list.length + ' 个';
      grid.innerHTML = '';
      if (!list.length) grid.appendChild(T.h('div', { class: 'hint', text: '没找到，换个关键词' }));
      list.slice(0, 600).forEach((x) => {
        const b = T.btn(x.e, 'btn-ghost', () => useEmoji(x.e));
        b.title = x.name; b.style.fontSize = '24px'; b.style.padding = '4px 8px';
        grid.appendChild(b);
      });
    }
    const catSeg = T.seg(['全部'].concat(Object.keys(DATA)), '全部', (v) => { cat = v; paint(); });
    T.onInput([q], paint);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, [catSeg, q, count])]));
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'row wrap' }, [combo, T.copyBtn(() => combo.value, '复制组合'), T.btn('清空', 'btn-ghost btn-sm', () => { combo.value = ''; })]),
      recentEl,
      pane(T, 'Emoji（点击复制并加入组合）', [grid]),
    ]));
    paint(); paintRecent();
  };

  /* ---------- piano 在线钢琴 ---------- */
  window.BOX_TOOLS.piano = function (root, T) {
    const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const KEYMAP = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16, "'": 17 };
    let baseOct = 4, timbre = 'piano', recording = false, recStart = 0, rec = [], playing = false;
    const sustain = T.checkbox('延音', false);
    const kb = T.h('div', { style: 'position:relative;height:220px;user-select:none;touch-action:none' });
    const msg = T.resultBox('点琴键或用键盘 A W S E D F T G Y H U J K O L P 弹奏');
    const freq = (semi) => 440 * Math.pow(2, ((baseOct + 1) * 12 + semi - 69) / 12);
    function tone(semi, when) {
      try {
        AC = AC || new (window.AudioContext || window.webkitAudioContext)();
        if (AC.state === 'suspended') AC.resume();
        const t = AC.currentTime + (when || 0), f = freq(semi);
        const g = AC.createGain(); g.connect(AC.destination);
        const dur = sustain.box.checked ? 2.6 : 1.4;
        const conf = { piano: ['triangle', 1, 2, 0.35], organ: ['square', 0.5, 2, 0.2], synth: ['sawtooth', 0.6, 1, 0.15], bell: ['sine', 1, 3.01, 0.5] }[timbre];
        const o1 = AC.createOscillator(), o2 = AC.createOscillator(), g2 = AC.createGain();
        o1.type = conf[0]; o1.frequency.value = f;
        o2.type = timbre === 'bell' ? 'sine' : conf[0]; o2.frequency.value = f * conf[2];
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.28 * conf[1], t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        g2.gain.value = conf[3];
        o1.connect(g); o2.connect(g2).connect(g);
        o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
      } catch (e) {}
    }
    const keyEls = {};
    function build() {
      kb.innerHTML = '';
      const whites = [];
      for (let s = 0; s < 24; s++) if (!NAMES[s % 12].includes('#')) whites.push(s);
      const ww = 100 / whites.length;
      whites.forEach((s, i) => {
        const el = T.h('div', { style: 'position:absolute;left:' + i * ww + '%;width:' + ww + '%;top:0;height:100%;background:#fff;border:1px solid #bbb;border-radius:0 0 8px 8px;box-sizing:border-box;display:flex;align-items:flex-end;justify-content:center;padding-bottom:8px;color:#888;font-size:12px;cursor:pointer', text: NAMES[s % 12] + (baseOct + Math.floor(s / 12)) });
        bind(el, s); kb.appendChild(el); keyEls[s] = el;
      });
      let wi = 0;
      for (let s = 0; s < 24; s++) {
        if (!NAMES[s % 12].includes('#')) { wi++; continue; }
        const el = T.h('div', { style: 'position:absolute;left:calc(' + wi * ww + '% - ' + ww * 0.32 + '%);width:' + ww * 0.64 + '%;top:0;height:62%;background:#111;border-radius:0 0 6px 6px;z-index:2;cursor:pointer', title: NAMES[s % 12] + (baseOct + Math.floor(s / 12)) });
        bind(el, s); kb.appendChild(el); keyEls[s] = el;
      }
    }
    function flash(s) {
      const el = keyEls[s]; if (!el) return;
      const old = el.style.background;
      el.style.background = '#D4FF33';
      setTimeout(() => { el.style.background = old; }, 180);
    }
    function play(s) {
      tone(s); flash(s);
      msg.set('♪ ' + NAMES[s % 12] + (baseOct + Math.floor(s / 12)) + '　' + freq(s).toFixed(1) + ' Hz');
      if (recording) rec.push({ s, t: Date.now() - recStart });
    }
    function bind(el, s) {
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); play(s); });
    }
    keys(root, (e) => {
      const s = KEYMAP[e.key.toLowerCase()];
      if (s != null && !e.repeat) play(s);
      if (e.key === 'z' || e.key === 'Z') setOct(baseOct - 1);
      if (e.key === 'x' || e.key === 'X') setOct(baseOct + 1);
    });
    function setOct(v) { baseOct = Math.max(2, Math.min(6, v)); octLabel.textContent = '起始八度 C' + baseOct; build(); }
    const octLabel = T.h('span', { class: 'hint', text: '起始八度 C4' });
    const SONGS = {
      '小星星': [[0, 1], [0, 1], [7, 1], [7, 1], [9, 1], [9, 1], [7, 2], [5, 1], [5, 1], [4, 1], [4, 1], [2, 1], [2, 1], [0, 2]],
      '欢乐颂': [[4, 1], [4, 1], [5, 1], [7, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 1], [0, 1], [2, 1], [4, 1], [4, 1.5], [2, 0.5], [2, 2]],
      '生日快乐': [[7, 0.75], [7, 0.25], [9, 1], [7, 1], [12, 1], [11, 2], [7, 0.75], [7, 0.25], [9, 1], [7, 1], [14, 1], [12, 2]],
    };
    function demo(name) {
      if (playing) return; playing = true;
      let t = 0;
      SONGS[name].forEach(([s, beats]) => {
        setTimeout(() => { tone(s); flash(s); }, t * 420);
        t += beats;
      });
      setTimeout(() => { playing = false; }, t * 420 + 300);
      msg.set('▶ 示范曲：' + name);
    }
    const timbreSeg = T.seg([['piano', '钢琴'], ['organ', '风琴'], ['synth', '合成器'], ['bell', '钟琴']], 'piano', (v) => { timbre = v; });
    const recBtn = T.btn('● 录制', 'btn-ghost', () => {
      if (!recording) { recording = true; rec = []; recStart = Date.now(); recBtn.textContent = '■ 停止录制'; msg.set('录制中…弹吧'); }
      else { recording = false; recBtn.textContent = '● 录制'; msg.set('录了 ' + rec.length + ' 个音，点回放听听'); }
    });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, [
      timbreSeg, sustain,
      T.btn('八度 −', 'btn-ghost btn-sm', () => setOct(baseOct - 1)), octLabel,
      T.btn('八度 +', 'btn-ghost btn-sm', () => setOct(baseOct + 1)),
      recBtn,
      T.btn('回放', 'btn-ghost', () => {
        if (!rec.length) { T.toast('还没有录制内容'); return; }
        rec.forEach((n) => setTimeout(() => { tone(n.s); flash(n.s); }, n.t));
      }),
    ])]));
    root.appendChild(pane(T, '琴键（键盘 A 起两排，Z/X 切八度）', [
      kb,
      T.h('div', { class: 'row wrap' }, [T.h('span', { class: 'hint', text: '示范曲：' })].concat(Object.keys(SONGS).map((n) => T.btn(n, 'btn-ghost btn-sm', () => demo(n))))),
      msg.el,
    ]));
    build();
  };

  /* ---------- tierlist 梯队排行 ---------- */
  window.BOX_TOOLS.tierlist = function (root, T) {
    const DEFAULT_COLORS = ['#FF7F7F', '#FFBF7F', '#FFDF7F', '#BFFF7F', '#7FBFFF', '#BF7FFF', '#FF7FBF'];
    let tiers = [
      { label: 'S', items: [] }, { label: 'A', items: [] }, { label: 'B', items: [] },
      { label: 'C', items: [] }, { label: 'D', items: [] },
    ];
    let pool = ['奶茶', '火锅', '烧烤', '寿司', '披萨', '拉面', '饺子', '汉堡'].map((t) => ({ t }));
    let selected = null; // {from: tierIndex|-1, idx}
    const title = T.input('text', '榜单标题', '我的美食梯队');
    const newItem = T.input('text', '新条目名称，回车添加');
    const board = T.h('div', { class: 'stack' });
    const poolEl = T.h('div', { class: 'row wrap', style: 'min-height:44px;border:1px dashed #bbb;border-radius:12px;padding:8px' });
    function itemEl(item, from, idx) {
      const chip = T.h('div', {
        draggable: 'true',
        style: 'display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border:1px solid #bbb;border-radius:999px;background:var(--card,#fff);cursor:grab;font-size:14px' +
          (selected && selected.from === from && selected.idx === idx ? ';outline:2px solid #D4FF33' : ''),
      });
      if (item.img) chip.appendChild(T.h('img', { src: item.img, style: 'width:34px;height:34px;object-fit:cover;border-radius:8px' }));
      chip.appendChild(T.h('span', { text: item.t || '图片' }));
      const del = T.h('span', { text: '×', style: 'cursor:pointer;color:#999', title: '删除条目' });
      del.addEventListener('click', (e) => { e.stopPropagation(); (from === -1 ? pool : tiers[from].items).splice(idx, 1); selected = null; paint(); });
      chip.appendChild(del);
      chip.addEventListener('click', (e) => { e.stopPropagation(); selected = (selected && selected.from === from && selected.idx === idx) ? null : { from, idx }; paint(); });
      chip.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', JSON.stringify({ from, idx })); });
      return chip;
    }
    function moveTo(to) {
      if (!selected) return;
      const src = selected.from === -1 ? pool : tiers[selected.from].items;
      const item = src.splice(selected.idx, 1)[0];
      (to === -1 ? pool : tiers[to].items).push(item);
      selected = null; paint();
    }
    function dropZone(el, to) {
      el.addEventListener('dragover', (e) => e.preventDefault());
      el.addEventListener('drop', (e) => {
        e.preventDefault();
        try { selected = JSON.parse(e.dataTransfer.getData('text/plain')); } catch (err) { return; }
        moveTo(to);
      });
      el.addEventListener('click', () => moveTo(to));
    }
    function paint() {
      board.innerHTML = '';
      tiers.forEach((tier, ti) => {
        const labelInp = T.input('text', '', tier.label);
        labelInp.style.cssText = 'width:64px;text-align:center;font-weight:800;font-size:20px;background:' + DEFAULT_COLORS[ti % DEFAULT_COLORS.length] + ';border:none;border-radius:10px;color:#111';
        labelInp.addEventListener('change', () => { tier.label = labelInp.value || tier.label; });
        labelInp.addEventListener('click', (e) => e.stopPropagation());
        const row = T.h('div', { class: 'row wrap', style: 'flex:1;min-height:52px;border:1px solid #ddd;border-radius:12px;padding:8px;align-items:center' });
        tier.items.forEach((item, idx) => row.appendChild(itemEl(item, ti, idx)));
        if (!tier.items.length) row.appendChild(T.h('span', { class: 'hint', text: '拖条目到这里，或先点选条目再点这一行' }));
        dropZone(row, ti);
        const delTier = T.btn('删行', 'btn-ghost btn-sm', () => { pool = pool.concat(tier.items); tiers.splice(ti, 1); paint(); });
        board.appendChild(T.h('div', { class: 'row', style: 'align-items:stretch;gap:8px' }, [labelInp, row, delTier]));
      });
      poolEl.innerHTML = '';
      pool.forEach((item, idx) => poolEl.appendChild(itemEl(item, -1, idx)));
      if (!pool.length) poolEl.appendChild(T.h('span', { class: 'hint', text: '待排区空了' }));
    }
    dropZone(poolEl, -1);
    function addItem() {
      const v = newItem.value.trim();
      if (!v) return;
      pool.push({ t: v }); newItem.value = ''; paint();
    }
    newItem.addEventListener('keydown', (e) => { if (e.key === 'Enter') addItem(); });
    const imgInput = T.h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
    imgInput.addEventListener('change', () => {
      Array.from(imgInput.files).forEach((f) => {
        const r = new FileReader();
        r.onload = () => { pool.push({ img: r.result, t: f.name.replace(/\.[^.]+$/, '') }); paint(); };
        r.readAsDataURL(f);
      });
      imgInput.value = '';
    });
    function exportPNG() {
      const W = 1000, rowH = 92, headH = 76;
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = headH + tiers.length * rowH + 16;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#1a1a1a'; ctx.fillRect(0, 0, W, cv.height);
      ctx.fillStyle = '#fff'; ctx.font = '800 34px sans-serif'; ctx.textBaseline = 'middle';
      ctx.fillText(title.value || '梯队排行', 28, headH / 2);
      const jobs = [];
      tiers.forEach((tier, ti) => {
        const y = headH + ti * rowH;
        ctx.fillStyle = DEFAULT_COLORS[ti % DEFAULT_COLORS.length];
        ctx.fillRect(16, y + 6, 96, rowH - 12);
        ctx.fillStyle = '#111'; ctx.font = '800 36px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(tier.label, 64, y + rowH / 2);
        ctx.textAlign = 'left';
        let x = 132;
        tier.items.forEach((item) => {
          if (item.img) {
            const ix = x;
            jobs.push(new Promise((res) => {
              const im = new Image();
              im.onload = () => { ctx.drawImage(im, ix, y + 10, rowH - 20, rowH - 20); res(); };
              im.onerror = res; im.src = item.img;
            }));
            x += rowH - 8;
          } else {
            ctx.font = '600 24px sans-serif';
            const w = ctx.measureText(item.t).width + 36;
            if (x + w > W - 16) return;
            ctx.fillStyle = '#2c2c2c';
            ctx.beginPath(); ctx.roundRect(x, y + 22, w, rowH - 44, 24); ctx.fill();
            ctx.fillStyle = '#fff'; ctx.fillText(item.t, x + 18, y + rowH / 2);
            x += w + 10;
          }
        });
      });
      Promise.all(jobs).then(() => cv.toBlob((b) => T.download('tierlist.png', b)));
    }
    const jsonInput = T.h('input', { type: 'file', accept: '.json,application/json', hidden: true });
    jsonInput.addEventListener('change', () => {
      const f = jsonInput.files[0]; if (!f) return;
      f.text().then((txt) => {
        try { const d = JSON.parse(txt); tiers = d.tiers; pool = d.pool || []; title.value = d.title || title.value; selected = null; paint(); T.toast('工程已导入'); }
        catch (e) { T.toast('JSON 格式不对'); }
      });
      jsonInput.value = '';
    });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, [
      T.field('标题', title), T.field('新条目', newItem),
      T.btn('添加', 'btn-ghost', addItem),
      T.btn('添加图片条目', 'btn-ghost', () => imgInput.click()),
      T.btn('加一行梯队', 'btn-ghost', () => { tiers.push({ label: String.fromCharCode(69 + tiers.length - 5), items: [] }); paint(); }),
      T.btn('导出 PNG', 'btn-primary', exportPNG),
      T.copyBtn(() => (title.value || '梯队排行') + '\n' + tiers.map((t) => t.label + '：' + t.items.map((i) => i.t).join('、')).join('\n'), '复制文本榜单'),
      T.btn('导出工程 JSON', 'btn-ghost btn-sm', () => T.download('tierlist.json', JSON.stringify({ title: title.value, tiers, pool }, null, 2), 'application/json')),
      T.btn('导入工程', 'btn-ghost btn-sm', () => jsonInput.click()),
      imgInput, jsonInput,
    ])]));
    root.appendChild(T.h('div', { class: 'stack' }, [
      pane(T, '梯队（拖拽或点选条目再点行；梯队名可改）', [board]),
      pane(T, '待排区', [poolEl]),
    ]));
    paint();
  };

  /* ---------- colorcard 色彩卡片 + 找不同 ---------- */
  window.BOX_TOOLS.colorcard = function (root, T) {
    let mode = 'card', harmony = 'analogous';
    let palette = [], locks = [false, false, false, false, false];
    let favs = T.store.get('box_colorcard_favs', []);
    const hsl = (h, s, l) => {
      h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
      const k = (n) => (n + h / 30) % 12;
      const a = s * Math.min(l, 1 - l);
      const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
      return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
    };
    function genPalette() {
      const base = rnd(360);
      const conf = {
        analogous: [0, 30, 60, 90, 120], complementary: [0, 180, 30, 210, 60],
        triadic: [0, 120, 240, 60, 180], pastel: [0, 72, 144, 216, 288], vivid: [0, 72, 144, 216, 288],
      }[harmony];
      return conf.map((off, i) => {
        if (locks[i] && palette[i]) return palette[i];
        const s = harmony === 'pastel' ? 55 + rnd(20) : 65 + rnd(30);
        const l = harmony === 'pastel' ? 72 + rnd(12) : 42 + rnd(24);
        return hsl(base + off + rnd(16) - 8, s, l);
      });
    }
    const cardsEl = T.h('div', { style: 'display:grid;grid-template-columns:repeat(5,1fr);gap:10px' });
    const favEl = T.h('div', { class: 'stack' });
    function paintCards() {
      cardsEl.innerHTML = '';
      palette.forEach((hex, i) => {
        const card = T.h('div', { style: 'border-radius:14px;overflow:hidden;border:1px solid #ddd;cursor:pointer' }, [
          T.h('div', { style: 'height:130px;background:' + hex }),
          T.h('div', { class: 'row', style: 'justify-content:space-between;padding:8px 10px;align-items:center' }, [
            T.h('span', { text: hex, style: 'font-family:monospace;font-weight:700' }),
            T.btn(locks[i] ? '🔒' : '🔓', 'btn-ghost btn-sm', (e) => { e.stopPropagation(); locks[i] = !locks[i]; paintCards(); }),
          ]),
        ]);
        card.addEventListener('click', () => T.copyText(hex));
        cardsEl.appendChild(card);
      });
      favEl.innerHTML = '';
      favEl.appendChild(T.h('div', { class: 'pane-label', text: '收藏的色卡' }));
      if (!favs.length) favEl.appendChild(T.h('div', { class: 'hint', text: '还没有收藏，生成喜欢的配色点「收藏这组」' }));
      favs.forEach((pal, fi) => {
        const row = T.h('div', { class: 'row', style: 'align-items:center;gap:8px' });
        const strip = T.h('div', { style: 'display:flex;flex:1;height:34px;border-radius:10px;overflow:hidden;cursor:pointer' });
        pal.forEach((hex) => strip.appendChild(T.h('div', { style: 'flex:1;background:' + hex, title: hex })));
        strip.addEventListener('click', () => { palette = pal.slice(); locks = [false, false, false, false, false]; paintCards(); });
        row.appendChild(strip);
        row.appendChild(T.copyBtn(pal.join(' '), '复制'));
        row.appendChild(T.btn('删除', 'btn-ghost btn-sm', () => { favs.splice(fi, 1); T.store.set('box_colorcard_favs', favs); paintCards(); }));
        favEl.appendChild(row);
      });
    }
    function downloadPNG() {
      const cv = document.createElement('canvas'); cv.width = 1000; cv.height = 620;
      const ctx = cv.getContext('2d');
      palette.forEach((hex, i) => {
        ctx.fillStyle = hex; ctx.fillRect(i * 200, 0, 200, 520);
        ctx.fillStyle = '#111'; ctx.font = '700 30px monospace'; ctx.textAlign = 'center';
        ctx.fillText(hex, i * 200 + 100, 575);
      });
      cv.toBlob((b) => T.download('colorcard.png', b));
    }
    /* find-the-different game */
    let level = 1, score = 0, timeLeft = 30, gameTimer = null, playing = false;
    let best = T.store.get('box_colorcard_best', 0);
    const gameGrid = T.h('div', { style: 'display:grid;grid-template-columns:repeat(5,1fr);gap:8px;max-width:420px;margin:0 auto' });
    const gameStat = T.h('div'), gameMsg = T.resultBox('5×5 色块里有一块颜色不同，点中它得分，越往后越难找');
    function paintGame() { stats(T, gameStat, [[score, '分数'], [level, '关卡'], [timeLeft + 's', '剩余时间'], [best, '最高分']]); }
    function newRound() {
      const baseH = rnd(360), s = 55 + rnd(30), l = 40 + rnd(25);
      const delta = Math.max(3, 26 - level * 2);
      const odd = rnd(25);
      gameGrid.innerHTML = '';
      for (let i = 0; i < 25; i++) {
        const hex = hsl(baseH, s, i === odd ? l + (rnd(2) ? delta : -delta) : l);
        const b = T.h('button', { type: 'button', style: 'aspect-ratio:1;border:none;border-radius:12px;background:' + hex + ';cursor:pointer' });
        b.addEventListener('click', () => {
          if (!playing) return;
          if (i === odd) {
            score += 10 + level; level++; timeLeft = Math.min(60, timeLeft + 3);
            beep(880, 0.08, 'triangle', 0.1); newRound(); paintGame();
          } else {
            timeLeft = Math.max(0, timeLeft - 3); beep(200, 0.15, 'sawtooth', 0.06);
            gameMsg.set('点错了，扣 3 秒'); paintGame();
          }
        });
        gameGrid.appendChild(b);
      }
    }
    function startGame() {
      level = 1; score = 0; timeLeft = 30; playing = true;
      clearInterval(gameTimer);
      gameMsg.set('开始！点中不同的那块 +时间，点错扣 3 秒');
      gameTimer = setInterval(() => {
        timeLeft--; paintGame();
        if (timeLeft <= 0) {
          playing = false; clearInterval(gameTimer);
          if (score > best) { best = score; T.store.set('box_colorcard_best', best); }
          gameMsg.set('⏰ 时间到！' + score + ' 分，到达第 ' + level + ' 关');
          jingle([523, 659, 784]); paintGame();
        }
      }, 1000);
      newRound(); paintGame();
    }
    const cardPane = pane(T, '五色色卡（点卡片复制 HEX，锁住喜欢的颜色再换一组）', [cardsEl, favEl]);
    const gamePane = pane(T, '找不同', [gameGrid, gameStat, gameMsg.el]);
    gamePane.style.display = 'none';
    const modeSeg = T.seg([['card', '色卡生成'], ['game', '找不同游戏']], 'card', (v) => {
      mode = v;
      cardPane.style.display = v === 'card' ? '' : 'none';
      gamePane.style.display = v === 'game' ? '' : 'none';
      harmonySeg.style.display = v === 'card' ? '' : 'none';
    });
    const harmonySeg = T.seg([['analogous', '邻近色'], ['complementary', '互补色'], ['triadic', '三角色'], ['pastel', '马卡龙'], ['vivid', '鲜艳']], 'analogous',
      (v) => { harmony = v; palette = genPalette(); paintCards(); });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, [
      modeSeg, harmonySeg,
      T.btn('换一组', 'btn-primary', () => { if (mode === 'card') { palette = genPalette(); paintCards(); } else startGame(); }),
      T.btn('收藏这组', 'btn-ghost', () => { favs.unshift(palette.slice()); favs = favs.slice(0, 20); T.store.set('box_colorcard_favs', favs); paintCards(); T.toast('已收藏'); }),
      T.copyBtn(() => palette.join(' '), '复制整组 HEX'),
      T.btn('下载 PNG', 'btn-ghost', downloadPNG),
    ])]));
    root.appendChild(T.h('div', { class: 'stack' }, [cardPane, gamePane]));
    palette = genPalette(); paintCards(); paintGame();
  };
})();
