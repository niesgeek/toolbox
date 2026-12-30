(() => {
  'use strict';
  const tools = window.BoxTools ||= {};
  const random = limit => Math.floor(Math.random() * limit);
  const pick = list => list[random(list.length)];

  function record(key, value, choose = Math.max) {
    try {
      const prev = Number(localStorage.getItem(key));
      const best = prev ? choose(prev, value) : value;
      if (value) localStorage.setItem(key, String(best));
      return best;
    } catch { return value; }
  }

  function node(parent, tag, cls, label = '') {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = label;
    parent.append(el);
    return el;
  }

  function button(parent, label, action, cls = 'btn btn-ghost btn-sm') {
    const el = node(parent, 'button', cls, label);
    el.type = 'button';
    el.onclick = action;
    return el;
  }

  function panel(root) {
    const area = node(root, 'section', 'play-area');
    const score = node(area, 'output', 'play-score');
    const actions = node(area, 'div', 'play-actions');
    const board = node(area, 'div', 'play-grid');
    const controls = node(area, 'div', 'play-actions');
    function grid(size, onPick) {
      board.replaceChildren();
      board.style.setProperty('--cols', size);
      return Array.from({ length: size ** 2 }, (_, index) => {
        if (!onPick) return node(board, 'span', '');
        const cell = button(board, '', () => onPick(index), '');
        cell.setAttribute('aria-label', '格子 ' + (index + 1));
        return cell;
      });
    }
    return { score, actions, board, controls, grid };
  }

  tools.memory = root => {
    const { score, actions, grid } = panel(root);
    const symbols = Array.from('★☂✿♫✈☕❤⚓☀☁⚡✂◆☯☘☾☃♞');
    let timer;
    function start(size) {
      clearTimeout(timer);
      let moves = 0, pairs = 0, first = null, busy = false;
      const cards = symbols.slice(0, size * size / 2);
      cards.push(...cards);
      for (let i = cards.length - 1; i > 0; i--) {
        const j = random(i + 1);
        [cards[i], cards[j]] = [cards[j], cards[i]];
      }
      const cells = grid(size, flip);
      const key = 'local.pairs.' + size;
      function update() {
        const won = pairs === cards.length / 2;
        const best = won ? record(key, moves, Math.min) : record(key, 0);
        score.value = (won ? '完成！' : '已配对 ' + pairs + ' 组') + ' · ' + moves + ' 步 · 最佳 ' + (best || '—');
      }
      function flip(i) {
        if (busy || cells[i].className) return;
        cells[i].textContent = cards[i];
        cells[i].className = 'lit';
        if (first === null) { first = i; return; }
        moves++;
        const prev = first;
        first = null;
        if (cards[prev] === cards[i]) {
          cells[prev].className = cells[i].className = 'match';
          pairs++;
        } else {
          busy = true;
          timer = setTimeout(() => {
            cells[i].textContent = cells[prev].textContent = '';
            cells[i].className = cells[prev].className = '';
            busy = false;
          }, 700);
        }
        update();
      }
      update();
    }
    for (const size of [4,6]) button(actions, size + ' × ' + size + ' 开局', () => start(size));
    start(4);
    return () => clearTimeout(timer);
  };

  tools.rps = root => {
    const { score, board, actions, controls } = panel(root);
    board.className = 'play-log';
    const choices = ['✊ 石头', '✋ 布', '✌ 剪刀'];
    const mode = node(actions, 'select', 'select select-auto');
    mode.setAttribute('aria-label', '对战模式');
    mode.add(new Option('人机对战', 'solo'));
    mode.add(new Option('双人轮流', 'pair'));
    let first = null;
    let stats = { wins: 0, total: 0, streak: 0, log: [] };
    try { stats = JSON.parse(localStorage.getItem('local.hands')) || stats; } catch {}
    function display() {
      score.value = stats.total ? '先手胜率 ' + Math.round(100 * stats.wins / stats.total) + '% · 连胜 ' + stats.streak : '请出拳';
      board.textContent = stats.log.join('\n');
    }
    mode.onchange = () => { first = null; display(); };
    choices.forEach((choice, i) => button(controls, choice, () => {
      if (mode.value === 'pair' && first === null) {
        first = i;
        score.value = '请第二位玩家出拳';
        document.activeElement.blur();
        return;
      }
      const a = first ?? i;
      const b = first === null ? random(3) : i;
      first = null;
      const result = (3 + a - b) % 3;
      stats.total++;
      stats.streak = result === 1 ? stats.streak + 1 : 0;
      if (result === 1) stats.wins++;
      stats.log.unshift([choices[a], choices[b], ['平局','先手胜','后手胜'][result]].join('  /  '));
      stats.log.length = Math.min(6, stats.log.length);
      try { localStorage.setItem('local.hands', JSON.stringify(stats)); } catch {}
      display();
    }));
    display();
  };

  tools.whack = root => {
    const { actions, score, grid } = panel(root);
    let hits, streak, target, deadline, timer;
    const cells = grid(3, i => {
      if (!timer) return;
      if (i !== target) { streak = 0; return; }
      hits++;
      streak++;
      clearTimeout(timer);
      advance();
    });
    function advance() {
      cells.forEach(cell => { cell.textContent = ''; cell.className = ''; });
      const seconds = Math.ceil((deadline - performance.now()) / 1000);
      if (seconds <= 0) {
        timer = null;
        score.value = '得分 ' + hits + ' · 最高 ' + record('local.taps', hits);
        return;
      }
      target = (target + 1 + random(8)) % 9;
      cells[target].className = 'target';
      cells[target].textContent = 'ʕ•ᴥ•ʔ';
      score.value = seconds + ' 秒 · 命中 ' + hits + ' · 连击 ' + streak;
      timer = setTimeout(() => { streak = 0; advance(); }, Math.min(deadline - performance.now(), Math.max(400, 950 - hits * 10)));
    }
    score.value = '30 秒 · 最高 ' + record('local.taps', 0);
    button(actions, '开始 / 重来', () => {
      clearTimeout(timer);
      hits = streak = 0;
      target = random(9);
      deadline = performance.now() + 30000;
      advance();
    });
    return () => clearTimeout(timer);
  };

  function directions(ui, move) {
    const keys = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
    const handle = event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      let dir = keys.indexOf(event.key);
      if (dir < 0) dir = ['w','d','s','a'].indexOf(event.key.toLowerCase());
      if (dir >= 0) { event.preventDefault(); move(dir); }
    };
    document.addEventListener('keydown', handle);
    const pad = ui.controls;
    for (const i of [3, 0, 2, 1]) {
      const key = button(pad, ['↑', '→', '↓', '←'][i], () => move(i));
      key.setAttribute('aria-label', ['上', '右', '下', '左'][i]);
    }
    ui.board.classList.add('play-board');
    let start;
    ui.board.onpointerdown = event => {
      start = [event.clientX, event.clientY];
      ui.board.setPointerCapture(event.pointerId);
    };
    ui.board.onpointerup = event => {
      if (!start) return;
      const x = event.clientX - start[0], y = event.clientY - start[1];
      start = null;
      if (Math.max(Math.abs(x), Math.abs(y)) < 18) return;
      if (Math.abs(x) > Math.abs(y)) move(x > 0 ? 1 : 3);
      else move(y > 0 ? 2 : 0);
    };
    return () => document.removeEventListener('keydown', handle);
  }

  tools.snake = root => {
    const ui = panel(root);
    const cells = ui.grid(16);
    ui.board.classList.add('play-field');
    let trail, food, timer, dir, next, ended;
    const pause = button(ui.actions, '开始', toggle);
    button(ui.actions, '重置', reset);
    function render() {
      cells.forEach((cell, i) => {
        cell.className = trail.includes(i) ? 'lit' : '';
        if (food === i) cell.className = 'fruit';
      });
      const points = trail.length - 3;
      ui.score.value = (ended ? '结束 · ' : '') + '得分 ' + points + ' · 最高 ' + record('local.trail', points);
    }
    function reset() {
      clearInterval(timer);
      timer = null;
      trail = [134,133,132];
      dir = next = 1;
      food = 139;
      ended = false;
      pause.textContent = '开始';
      render();
    }
    function tick() {
      dir = next;
      const head = trail[0];
      const dest = head + [-16,1,16,-1][dir];
      const edge = dest < 0 || dest >= 256 || Math.abs(head % 16 - dest % 16) > 1;
      const grow = dest === food;
      if (edge || trail.slice(0, grow ? trail.length : -1).includes(dest)) {
        ended = true;
      } else {
        trail.unshift(dest);
        if (grow) {
          food = pick(cells.map((_, i) => i).filter(i => !trail.includes(i)));
          ended = food === undefined;
        } else trail.pop();
      }
      if (ended) { clearInterval(timer); timer = null; pause.textContent = '再来'; }
      render();
    }
    function toggle() {
      if (ended) reset();
      if (timer) {
        clearInterval(timer);
        timer = null;
        pause.textContent = '继续';
      } else {
        timer = setInterval(tick, 190);
        pause.textContent = '暂停';
      }
    }
    reset();
    const remove = directions(ui, d => {
      if (ended) return;
      if ((dir + 2) % 4 !== d) next = d;
      if (!timer) toggle();
    });
    return () => { clearInterval(timer); remove(); };
  };

  tools.game2048 = root => {
    const ui = panel(root);
    const cells = ui.grid(5);
    const steps = [-5, 1, 5, -1];
    let tiles, points, turns;
    function spawn() {
      const empty = tiles.map((n,i) => n ? -1 : i).filter(i => i >= 0);
      if (empty.length) tiles[pick(empty)] = pick([2,4,8]);
    }
    function render() {
      cells.forEach((el, i) => {
        el.textContent = tiles[i] || '';
        el.className = tiles[i] ? 'lit' : '';
        el.style.backgroundColor = tiles[i] ? 'hsl(' + (Math.log2(tiles[i]) * 39 + 30) + ' 83% 74%)' : '';
      });
      const best = record('local.garden', points);
      ui.score.value = (turns ? '剩余 ' + turns + ' 步' : '结束') + ' · 得分 ' + points + ' · 最高 ' + best;
    }
    function reset() {
      points = 0;
      turns = 80;
      tiles = Array(25).fill(0);
      for (let i = 0; i < 9; i++) spawn();
      render();
    }
    button(ui.actions, '重新开局', reset);
    reset();
    return directions(ui, dir => {
      if (!turns) return;
      // Each pulse moves pieces one square. A merge also charges the neighbours.
      const order = cells.map((_,i) => i);
      if (steps[dir] > 0) order.reverse();
      const merged = [];
      let moved = false;
      for (const i of order) {
        const dest = i + steps[dir];
        if (!tiles[i] || dest < 0 || dest >= 25 || Math.abs(i%5 - dest%5) > 1) continue;
        if (tiles[dest] && tiles[dest] !== tiles[i]) continue;
        if (tiles[dest]) merged.push(dest);
        tiles[dest] += tiles[i];
        tiles[i] = 0;
        moved = true;
      }
      if (!moved) return;
      for (const center of merged) {
        points += tiles[center];
        const near = steps.map(step => center + step).filter(i => Math.abs(i%5 - center%5) <= 1);
        for (const i of near) {
          if (tiles[i] && tiles[i] < tiles[center]) tiles[i] *= 2;
        }
      }
      turns--;
      if (tiles.filter(Boolean).length < 16) spawn();
      render();
    });
  };

  tools.colorcard = (root, ctx) => {
    const ui = panel(root);
    const swatches = document.createElement('div');
    swatches.className = 'play-palette';
    ui.actions.after(swatches);
    const image = document.createElement('canvas');
    image.width = 1000;
    image.height = 400;
    const paint = image.getContext('2d');
    function palette(colors) {
      const hue = random(360);
      swatches.replaceChildren();
      const hex = [0, 27, 62, 177, 208].map((offset, i) => {
        paint.fillStyle = colors?.[i] || 'hsl(' + (hue + offset) + ' 75% ' + (40 + random(36)) + '%)';
        const color = paint.fillStyle.toUpperCase();
        paint.fillRect(200 * i, 0, 200, 400);
        const tile = button(swatches, '', () => ctx.copy(color), '');
        node(tile, 'i', '').style.backgroundColor = color;
        node(tile, 'span', '', color);
        return color;
      });
      try { localStorage.setItem('local.palette', JSON.stringify(hex)); } catch {}
    }
    button(ui.actions, '随机配色', () => palette());
    button(ui.actions, '下载 PNG', () => image.toBlob(blob => ctx.download('palette.png', blob)));
    let last;
    try { last = JSON.parse(localStorage.getItem('local.palette')); } catch {}
    palette(last);
    let target, wins = 0;
    const tiles = ui.grid(5, i => {
      const correct = i === target;
      wins = correct ? wins + 1 : 0;
      round(correct ? '答对了' : '再试一次');
    });
    function round(label) {
      target = random(25);
      const hue = random(360);
      tiles.forEach((tile, i) => {
        const light = i === target ? 48 + Math.max(4, 18 - wins) : 48;
        tile.style.backgroundColor = 'hsl(' + hue + ' 64% ' + light + '%)';
      });
      ui.score.value = label + ' · 连中 ' + wins + ' · 最高 ' + record('local.colors', wins);
    }
    round('找不同');
  };
})();
