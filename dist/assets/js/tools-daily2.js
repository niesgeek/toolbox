/* Daily box (part 1): stopwatch / worldclock / coin / picker / sleep /
   pomodoro / calendar / breath / habit / recorder / shelflife / calories.
   Own implementation. Timers use timestamp differences to avoid drift.
   localStorage keys: box_worldclock_v1, box_pomodoro_v1, box_habits_v1. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  const pad = (n, w) => String(n).padStart(w || 2, '0');
  const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  function fmtMs(ms) {
    ms = Math.max(0, Math.floor(ms));
    const cs = Math.floor(ms / 10) % 100, s = Math.floor(ms / 1000) % 60;
    const m = Math.floor(ms / 60000) % 60, hh = Math.floor(ms / 3600000);
    return (hh ? pad(hh) + ':' : '') + pad(m) + ':' + pad(s) + '.' + pad(cs);
  }
  function fmtHMS(sec) {
    sec = Math.max(0, Math.round(sec));
    const s = sec % 60, m = Math.floor(sec / 60) % 60, hh = Math.floor(sec / 3600);
    return (hh ? pad(hh) + ':' : '') + pad(m) + ':' + pad(s);
  }
  function dateKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseDateKey(k) {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(k || '').trim());
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return (d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3]) ? d : null;
  }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function dayDiff(a, b) { // whole days from a to b (local dates)
    const A = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    const B = new Date(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((B - A) / 86400000);
  }
  function randInt(n) { // unbiased crypto random in [0, n)
    if (n <= 1) return 0;
    const max = Math.floor(4294967296 / n) * n;
    const buf = new Uint32Array(1);
    let v;
    do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= max);
    return v % n;
  }
  let audioCtx = null;
  function beep(freq, dur, delay) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const t0 = audioCtx.currentTime + (delay || 0);
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = freq || 880;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + (dur || 0.35));
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t0); o.stop(t0 + (dur || 0.35) + 0.05);
    } catch (e) { /* audio unavailable: stay silent */ }
  }
  function toolbar(T, items) { return T.h('div', { class: 'tool-toolbar' }, [T.h('div', { class: 'row wrap' }, items)]); }
  function progressBar(T) {
    const fill = T.h('div', { style: 'height:100%;width:0%;background:var(--accent,#d4ff33);border-radius:inherit;transition:width .2s linear' });
    const wrap = T.h('div', { class: 'progress', style: 'height:10px;border:1px solid var(--line,#d4d4d4);border-radius:99px;overflow:hidden;background:var(--surface-muted,transparent)' }, fill);
    return { el: wrap, set(p) { fill.style.width = Math.max(0, Math.min(100, p * 100)) + '%'; } };
  }

  /* ---------------- stopwatch 秒表 ---------------- */
  window.BOX_TOOLS.stopwatch = function (root, T) {
    const h = T.h;
    let running = false, startAt = 0, accumulated = 0, raf = 0;
    let laps = []; // {total, split}
    const display = h('div', { class: 'big-display', text: '00:00.00' });
    const sub = h('div', { class: 'hint', style: 'text-align:center', text: '未开始' });
    const lapBox = h('div', { class: 'stack' });
    const err = T.errorBox();

    const elapsed = () => accumulated + (running ? Date.now() - startAt : 0);
    function paint() { display.textContent = fmtMs(elapsed()); }
    function loop() { paint(); if (running) raf = requestAnimationFrame(loop); }

    const startBtn = T.btn('开始', 'btn-primary', () => {
      if (running) {
        accumulated = elapsed(); running = false; cancelAnimationFrame(raf);
        startBtn.textContent = '继续'; lapBtn.disabled = true; sub.textContent = '已暂停';
      } else {
        startAt = Date.now(); running = true; loop();
        startBtn.textContent = '暂停'; lapBtn.disabled = false; sub.textContent = '计时中…';
      }
      paint();
    });
    const lapBtn = T.btn('计次', 'btn-ghost', () => {
      if (!running) return;
      const total = elapsed();
      const prev = laps.length ? laps[laps.length - 1].total : 0;
      laps.push({ total, split: total - prev });
      renderLaps();
    });
    lapBtn.disabled = true;
    const resetBtn = T.btn('重置', 'btn-ghost', () => {
      running = false; accumulated = 0; laps = []; cancelAnimationFrame(raf);
      startBtn.textContent = '开始'; lapBtn.disabled = true; sub.textContent = '未开始';
      paint(); renderLaps();
    });

    function renderLaps() {
      lapBox.innerHTML = '';
      if (!laps.length) { lapBox.appendChild(h('p', { class: 'hint', text: '计时中点「计次」记录分段，最新一次排在最上面。' })); return; }
      const splits = laps.map((l) => l.split);
      const fastest = Math.min.apply(null, splits), slowest = Math.max.apply(null, splits);
      const rows = laps.map((l, i) => {
        let tag = '';
        if (laps.length > 1 && l.split === fastest) tag = ' · 最快';
        else if (laps.length > 1 && l.split === slowest) tag = ' · 最慢';
        return ['第 ' + (i + 1) + ' 次' + tag, '分段 ' + fmtMs(l.split) + '　总时 ' + fmtMs(l.total)];
      }).reverse();
      lapBox.appendChild(T.kvTable(rows));
      lapBox.appendChild(h('div', { class: 'row wrap' }, [
        T.copyBtn(() => laps.map((l, i) => '第' + (i + 1) + '次 分段 ' + fmtMs(l.split) + ' 总时 ' + fmtMs(l.total)).join('\n'), '复制计次'),
        h('span', { class: 'hint', text: '共 ' + laps.length + ' 次，平均分段 ' + fmtMs(laps[laps.length - 1].total / laps.length) }),
      ]));
    }
    renderLaps(); paint();
    root.appendChild(toolbar(T, [startBtn, lapBtn, resetBtn]));
    root.appendChild(h('div', { class: 'pane stack' }, [display, sub]));
    root.appendChild(lapBox);
    root.appendChild(err.el);
  };

  /* ---------------- worldclock 世界时钟 ---------------- */
  window.BOX_TOOLS.worldclock = function (root, T) {
    const h = T.h;
    const CITIES = [
      ['北京', 'Asia/Shanghai'], ['上海', 'Asia/Shanghai'], ['香港', 'Asia/Hong_Kong'],
      ['台北', 'Asia/Taipei'], ['东京', 'Asia/Tokyo'], ['首尔', 'Asia/Seoul'],
      ['新加坡', 'Asia/Singapore'], ['曼谷', 'Asia/Bangkok'], ['新德里', 'Asia/Kolkata'],
      ['迪拜', 'Asia/Dubai'], ['莫斯科', 'Europe/Moscow'], ['柏林', 'Europe/Berlin'],
      ['巴黎', 'Europe/Paris'], ['伦敦', 'Europe/London'], ['纽约', 'America/New_York'],
      ['芝加哥', 'America/Chicago'], ['丹佛', 'America/Denver'], ['洛杉矶', 'America/Los_Angeles'],
      ['多伦多', 'America/Toronto'], ['墨西哥城', 'America/Mexico_City'],
      ['圣保罗', 'America/Sao_Paulo'], ['悉尼', 'Australia/Sydney'],
      ['奥克兰', 'Pacific/Auckland'], ['开罗', 'Africa/Cairo'],
      ['约翰内斯堡', 'Africa/Johannesburg'], ['伊斯坦布尔', 'Europe/Istanbul'],
      ['雅加达', 'Asia/Jakarta'], ['马尼拉', 'Asia/Manila'], ['河内', 'Asia/Ho_Chi_Minh'],
      ['UTC', 'UTC'],
    ];
    const KEY = 'box_worldclock_v1';
    let cities = T.store.get(KEY, null);
    if (!Array.isArray(cities) || !cities.length) {
      cities = ['北京', '东京', '伦敦', '纽约', '洛杉矶', '悉尼', '巴黎', '迪拜'];
    }
    const grid = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px' });
    const err = T.errorBox();
    const picker = T.select(CITIES.map(([n]) => [n, n]), '首尔');
    let timer = 0;

    function tzParts(tz, now) {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short',
      }).formatToParts(now);
      const o = {};
      parts.forEach((p) => { o[p.type] = p.value; });
      if (o.hour === '24') o.hour = '00';
      return o;
    }
    function offsetLabel(tz, now) {
      try {
        const p = tzParts(tz, now);
        const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
        const diffMin = Math.round((asUTC - now.getTime()) / 60000);
        const sign = diffMin < 0 ? '-' : '+';
        const abs = Math.abs(diffMin);
        return 'UTC' + sign + pad(Math.floor(abs / 60)) + (abs % 60 ? ':' + pad(abs % 60) : '');
      } catch (e) { return ''; }
    }
    function render() {
      const now = new Date();
      grid.innerHTML = '';
      cities.forEach((name) => {
        const found = CITIES.find(([n]) => n === name);
        if (!found) return;
        const tz = found[1];
        let p;
        try { p = tzParts(tz, now); } catch (e) { return; }
        const hour = +p.hour;
        const isDay = hour >= 6 && hour < 18;
        const weekMap = { Sun: '周日', Mon: '周一', Tue: '周二', Wed: '周三', Thu: '周四', Fri: '周五', Sat: '周六' };
        grid.appendChild(h('div', { class: 'pane stack', style: 'gap:4px' }, [
          h('div', { class: 'row', style: 'justify-content:space-between;align-items:center' }, [
            h('strong', { text: name }),
            h('span', { class: 'chip', text: isDay ? '白天' : '夜晚' }),
          ]),
          h('div', { style: 'font-size:28px;font-weight:700;font-variant-numeric:tabular-nums', text: p.hour + ':' + p.minute + ':' + p.second }),
          h('div', { class: 'hint', text: p.year + '-' + p.month + '-' + p.day + ' ' + (weekMap[p.weekday] || '') + ' · ' + offsetLabel(tz, now) }),
          h('div', { class: 'row' }, [
            T.btn('移除', 'btn-ghost btn-sm', () => {
              cities = cities.filter((c) => c !== name);
              T.store.set(KEY, cities); render();
            }),
          ]),
        ]));
      });
      if (!cities.length) grid.appendChild(h('p', { class: 'hint', text: '还没有城市，在上方添加。' }));
    }
    const addBtn = T.btn('添加城市', 'btn-primary', () => {
      const name = picker.value;
      if (cities.includes(name)) { T.toast(name + ' 已在列表中'); return; }
      cities.push(name); T.store.set(KEY, cities); render();
    });
    const resetBtn = T.btn('恢复默认', 'btn-ghost', () => {
      cities = ['北京', '东京', '伦敦', '纽约', '洛杉矶', '悉尼', '巴黎', '迪拜'];
      T.store.set(KEY, cities); render();
    });
    root.appendChild(toolbar(T, [T.field('城市', picker), addBtn, resetBtn,
      h('span', { class: 'hint', text: '城市列表保存在本机浏览器（' + KEY + '），每秒刷新。' })]));
    root.appendChild(grid);
    root.appendChild(err.el);
    render();
    timer = setInterval(() => { if (document.body.contains(grid)) render(); else clearInterval(timer); }, 1000);
  };

  /* ---------------- coin 抛硬币 ---------------- */
  window.BOX_TOOLS.coin = function (root, T) {
    const h = T.h;
    let heads = 0, tails = 0, flips = 0, busy = false;
    const face = h('div', {
      style: 'width:140px;height:140px;margin:8px auto;border-radius:50%;display:flex;align-items:center;justify-content:center;' +
        'font-size:34px;font-weight:800;border:2px solid var(--ink,#111);background:var(--accent,#d4ff33);color:#111;' +
        'transition:transform .65s cubic-bezier(.2,.7,.3,1);transform-style:preserve-3d;user-select:none',
      text: '抛',
    });
    const result = h('div', { class: 'big-display', style: 'font-size:26px', text: '点「抛一次」开始' });
    const stats = h('div', { class: 'stack' });
    const bar = progressBar(T);
    const err = T.errorBox();

    function renderStats() {
      const total = heads + tails;
      stats.innerHTML = '';
      stats.appendChild(T.statGrid([
        [total, '总次数'], [heads, '正面' + (total ? '（' + (heads / total * 100).toFixed(1) + '%）' : '')],
        [tails, '反面' + (total ? '（' + (tails / total * 100).toFixed(1) + '%）' : '')],
      ]));
      bar.set(total ? heads / total : 0.5);
    }
    function toss(n, animate) {
      let hd = 0;
      for (let i = 0; i < n; i++) if (randInt(2) === 0) hd++;
      heads += hd; tails += n - hd;
      const lastIsHead = n === 1 ? hd === 1 : null;
      flips += 720 + randInt(2) * 180;
      if (animate) {
        busy = true;
        face.style.transform = 'rotateY(' + flips + 'deg)';
        face.textContent = '…';
        setTimeout(() => {
          busy = false;
          face.textContent = n === 1 ? (lastIsHead ? '正' : '反') : '抛';
          result.textContent = n === 1 ? (lastIsHead ? '正面' : '反面')
            : '连抛 ' + n + ' 次：正面 ' + hd + ' · 反面 ' + (n - hd);
          renderStats();
        }, 680);
      } else {
        result.textContent = '连抛 ' + n + ' 次：正面 ' + hd + ' · 反面 ' + (n - hd);
        renderStats();
      }
    }
    const onceBtn = T.btn('抛一次', 'btn-primary', () => { if (!busy) toss(1, true); });
    root.appendChild(toolbar(T, [
      onceBtn,
      T.btn('连抛 10 次', 'btn-ghost', () => { if (!busy) toss(10, true); }),
      T.btn('模拟 100 次', 'btn-ghost', () => toss(100, false)),
      T.btn('模拟 1000 次', 'btn-ghost', () => toss(1000, false)),
      T.btn('清零统计', 'btn-ghost', () => { heads = 0; tails = 0; face.textContent = '抛'; result.textContent = '已清零'; renderStats(); }),
      T.copyBtn(() => '抛硬币统计：共 ' + (heads + tails) + ' 次，正面 ' + heads + '，反面 ' + tails, '复制统计'),
    ]));
    root.appendChild(h('div', { class: 'pane stack' }, [face, result,
      h('div', { class: 'hint', style: 'text-align:center', text: '进度条为正面占比；随机数来自 crypto.getRandomValues。' }), bar.el]));
    root.appendChild(stats);
    root.appendChild(err.el);
    renderStats();
  };

  /* ---------------- picker 随机抽签 ---------------- */
  window.BOX_TOOLS.picker = function (root, T) {
    const h = T.h;
    const names = T.textarea('每行一个候选，可带权重：\n小明\n小红*3\n阿强,2', 9);
    names.value = '小明\n小红\n阿强\n小丽\n大伟\n小芳';
    const countIn = T.input('number', '抽几名', '1');
    countIn.min = '1'; countIn.max = '100';
    const noRepeat = T.checkbox('不重复抽取', true);
    const stage = h('div', { class: 'big-display', style: 'font-size:34px;min-height:52px', text: '准备抽签' });
    const resultBox = h('div', { class: 'stack' });
    const history = [];
    const histBox = h('div', { class: 'stack' });
    const err = T.errorBox();
    let rolling = false, lastResult = [];

    function parse() {
      const items = [];
      names.value.split(/\r?\n/).forEach((line) => {
        const s = line.trim();
        if (!s) return;
        const m = /^(.*?)\s*[*x×,，]\s*(\d+(?:\.\d+)?)$/.exec(s);
        if (m && m[1].trim()) items.push({ name: m[1].trim(), weight: Math.max(0.01, parseFloat(m[2])) });
        else items.push({ name: s, weight: 1 });
      });
      return items;
    }
    function weightedPick(items) {
      const total = items.reduce((a, b) => a + b.weight, 0);
      let r = (randInt(1000000) / 1000000) * total;
      for (const it of items) { r -= it.weight; if (r < 0) return it; }
      return items[items.length - 1];
    }
    function renderHistory() {
      histBox.innerHTML = '';
      if (!history.length) return;
      histBox.appendChild(h('div', { class: 'pane-label', text: '历史记录（最近 ' + history.length + ' 次）' }));
      histBox.appendChild(T.kvTable(history.slice(0, 10).map((rec) => [rec.time, rec.names.join('、')])));
    }
    function draw() {
      err.clear();
      if (rolling) return;
      const items = parse();
      if (!items.length) { err.show('请先输入至少一个候选（每行一个）。'); return; }
      let n = parseInt(countIn.value, 10);
      if (!isFinite(n) || n < 1) { err.show('抽取数量请填 1 以上的整数。'); return; }
      if (noRepeat.box.checked && n > items.length) {
        err.show('不重复抽取时数量不能超过候选数（当前 ' + items.length + ' 个）。'); return;
      }
      n = Math.min(n, 100);
      rolling = true;
      resultBox.innerHTML = '';
      let ticks = 0;
      const totalTicks = 22;
      const spin = () => {
        stage.textContent = items[randInt(items.length)].name;
        ticks++;
        if (ticks < totalTicks) { setTimeout(spin, 40 + ticks * 9); return; }
        const pool = items.slice();
        lastResult = [];
        for (let i = 0; i < n; i++) {
          const picked = weightedPick(pool);
          lastResult.push(picked.name);
          if (noRepeat.box.checked) pool.splice(pool.indexOf(picked), 1);
        }
        stage.textContent = lastResult.join('、');
        resultBox.appendChild(h('div', { class: 'row wrap' },
          lastResult.map((nm, i) => h('span', { class: 'chip', text: (i + 1) + '. ' + nm }))));
        const now = new Date();
        history.unshift({ time: pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds()), names: lastResult.slice() });
        if (history.length > 30) history.length = 30;
        renderHistory();
        beep(1046, 0.25);
        rolling = false;
      };
      spin();
    }
    root.appendChild(h('div', { class: 'tool-grid' }, [
      h('div', { class: 'pane stack' }, [
        h('div', { class: 'pane-label', text: '候选名单' }), names,
        h('p', { class: 'hint', text: '权重写法：名字*3 或 名字,2，数字越大越容易被抽中；不写默认为 1。' }),
        h('div', { class: 'row wrap' }, [T.field('抽取数量', countIn), noRepeat]),
      ]),
      h('div', { class: 'pane stack' }, [
        h('div', { class: 'pane-label', text: '抽签台' }), stage, resultBox,
        h('div', { class: 'row wrap' }, [
          T.btn('开始抽签', 'btn-primary', draw),
          T.copyBtn(() => lastResult.join('\n'), '复制结果'),
          T.btn('导出 TXT', 'btn-ghost btn-sm', () => {
            if (!lastResult.length) { T.toast('还没有抽签结果'); return; }
            T.download('抽签结果.txt', lastResult.join('\n'));
          }),
          T.btn('导出 CSV', 'btn-ghost btn-sm', () => {
            if (!history.length) { T.toast('还没有历史记录'); return; }
            const csv = '时间,结果\n' + history.map((r) =>
              r.time + ',"' + r.names.join('、').replace(/"/g, '""') + '"').join('\n');
            T.download('抽签历史.csv', '﻿' + csv, 'text/csv;charset=utf-8');
          }),
        ]),
      ]),
    ]));
    root.appendChild(err.el);
    root.appendChild(histBox);
  };

  /* ---------------- sleep 睡眠周期计算 ---------------- */
  window.BOX_TOOLS.sleep = function (root, T) {
    const h = T.h;
    let mode = 'wake'; // wake: 按起床推入睡; bed: 按入睡推起床; now: 现在睡
    const timeIn = T.input('time', '', '07:00');
    const latencyIn = T.input('number', '入睡耗时（分钟）', '14');
    latencyIn.min = '0'; latencyIn.max = '120';
    const out = h('div', { class: 'stack' });
    const err = T.errorBox();
    let copyText = '';

    const modeSeg = T.seg([['wake', '几点起 → 何时睡'], ['bed', '几点睡 → 何时起'], ['now', '现在就睡']], 'wake', (v) => {
      mode = v; timeIn.disabled = v === 'now'; calc();
    });

    function fmtTime(d) {
      const today = new Date();
      const diff = dayDiff(today, d);
      const tag = diff === 0 ? '' : diff === 1 ? '（次日）' : diff === -1 ? '（前一日）' : '（' + (diff > 0 ? '+' : '') + diff + ' 天）';
      return pad(d.getHours()) + ':' + pad(d.getMinutes()) + tag;
    }
    function calc() {
      err.clear(); out.innerHTML = '';
      const latency = Math.max(0, Math.min(120, parseInt(latencyIn.value, 10) || 0));
      let base;
      if (mode === 'now') base = new Date();
      else {
        const m = /^(\d{1,2}):(\d{2})$/.exec(timeIn.value || '');
        if (!m) { err.show('请填写时间（时:分）。'); return; }
        base = new Date(); base.setHours(+m[1], +m[2], 0, 0);
        if (mode === 'wake' && base <= new Date()) base = addDays(base, 1);
      }
      const rows = [];
      const lines = [];
      for (let cycles = 6; cycles >= 3; cycles--) {
        const mins = cycles * 90;
        let t;
        if (mode === 'wake') t = new Date(base.getTime() - (mins + latency) * 60000);
        else t = new Date(base.getTime() + (mins + latency) * 60000);
        const label = cycles + ' 个周期 · 睡 ' + (mins / 60).toFixed(1).replace(/\.0$/, '') + ' 小时'
          + (cycles >= 5 ? '（推荐）' : cycles === 4 ? '（勉强）' : '（偏少）');
        rows.push([label, (mode === 'wake' ? '建议 ' + fmtTime(t) + ' 躺下' : '建议 ' + fmtTime(t) + ' 起床')]);
        lines.push(label + '：' + fmtTime(t));
      }
      const head = mode === 'wake' ? '想在 ' + fmtTime(base) + ' 起床，按 90 分钟周期倒推（含约 ' + latency + ' 分钟入睡时间）：'
        : mode === 'bed' ? '在 ' + fmtTime(base) + ' 躺下（含约 ' + latency + ' 分钟入睡时间），建议在周期结束时起床：'
        : '现在躺下（含约 ' + latency + ' 分钟入睡时间），建议在周期结束时起床：';
      copyText = head + '\n' + lines.join('\n');
      out.appendChild(h('p', { text: head }));
      out.appendChild(T.kvTable(rows));
      out.appendChild(h('div', { class: 'row wrap' }, [
        T.copyBtn(() => copyText, '复制建议'),
        h('span', { class: 'hint', text: '在浅睡期醒来更清醒；周期长度因人而异，90 分钟为常用估算。' }),
      ]));
    }
    T.onInput([timeIn, latencyIn], calc);
    root.appendChild(toolbar(T, [modeSeg, T.field('时间', timeIn), T.field('入睡耗时（分钟）', latencyIn)]));
    root.appendChild(out);
    root.appendChild(err.el);
    calc();
  };

  /* ---------------- pomodoro 番茄钟 ---------------- */
  window.BOX_TOOLS.pomodoro = function (root, T) {
    const h = T.h;
    const KEY = 'box_pomodoro_v1';
    const focusIn = T.input('number', '专注分钟', '25');
    const shortIn = T.input('number', '短休分钟', '5');
    const longIn = T.input('number', '长休分钟', '15');
    const roundsIn = T.input('number', '几轮长休', '4');
    [focusIn, shortIn, longIn, roundsIn].forEach((el) => { el.min = '1'; el.max = '180'; el.style.maxWidth = '90px'; });
    const taskIn = T.input('text', '当前任务（可选）', '');
    const phaseLabel = h('div', { style: 'text-align:center;font-size:18px;font-weight:700', text: '准备专注' });
    const display = h('div', { class: 'big-display', text: '25:00' });
    const sub = h('div', { class: 'hint', style: 'text-align:center' });
    const bar = progressBar(T);
    const todayBox = h('div', { class: 'stack' });
    const err = T.errorBox();

    let phase = 'focus'; // focus | short | long
    let running = false, endAt = 0, remainMs = 25 * 60000, totalMs = remainMs;
    let roundInCycle = 1, timer = 0;

    function today() {
      const data = T.store.get(KEY, null);
      if (!data || data.date !== dateKey(new Date())) return { date: dateKey(new Date()), count: 0, minutes: 0, log: [] };
      return data;
    }
    function renderToday() {
      const d = today();
      todayBox.innerHTML = '';
      todayBox.appendChild(T.statGrid([[d.count, '今日完成番茄'], [d.minutes, '今日专注分钟'], ['第 ' + roundInCycle + ' 轮', '当前轮次']]));
      if (d.log.length) {
        todayBox.appendChild(T.kvTable(d.log.slice(-8).reverse().map((r) => [r.time, (r.task || '专注') + ' · ' + r.minutes + ' 分钟'])));
      }
      todayBox.appendChild(h('div', { class: 'row wrap' }, [
        T.copyBtn(() => '今日番茄：完成 ' + d.count + ' 个，专注 ' + d.minutes + ' 分钟', '复制今日统计'),
        h('span', { class: 'hint', text: '统计保存在本机浏览器（' + KEY + '），跨天自动清零。' }),
      ]));
    }
    function phaseMinutes(p) {
      const v = p === 'focus' ? focusIn.value : p === 'short' ? shortIn.value : longIn.value;
      return Math.max(1, Math.min(180, parseInt(v, 10) || 25));
    }
    function phaseName(p) { return p === 'focus' ? '专注' : p === 'short' ? '短休息' : '长休息'; }
    function setPhase(p, autoStart) {
      phase = p;
      totalMs = phaseMinutes(p) * 60000;
      remainMs = totalMs;
      phaseLabel.textContent = phaseName(p) + (p === 'focus' && taskIn.value.trim() ? '：' + taskIn.value.trim() : '');
      paint();
      if (autoStart) start();
    }
    function paint() {
      const left = running ? Math.max(0, endAt - Date.now()) : remainMs;
      display.textContent = fmtHMS(Math.ceil(left / 1000));
      bar.set(totalMs ? 1 - left / totalMs : 0);
      sub.textContent = running ? phaseName(phase) + '进行中…' : '已暂停 / 未开始';
    }
    function tick() {
      if (!running) return;
      if (Date.now() >= endAt) { finishPhase(); return; }
      paint();
    }
    function start() {
      if (running) return;
      if (remainMs <= 0) remainMs = totalMs;
      endAt = Date.now() + remainMs;
      running = true;
      startBtn.textContent = '暂停';
      clearInterval(timer); timer = setInterval(tick, 200);
      paint();
    }
    function pause() {
      if (!running) return;
      remainMs = Math.max(0, endAt - Date.now());
      running = false; clearInterval(timer);
      startBtn.textContent = '继续';
      paint();
    }
    function finishPhase() {
      running = false; clearInterval(timer);
      beep(880, 0.4); beep(1174, 0.5, 0.45);
      const roundsPerLong = Math.max(1, parseInt(roundsIn.value, 10) || 4);
      if (phase === 'focus') {
        const d = today();
        const now = new Date();
        d.count += 1; d.minutes += phaseMinutes('focus');
        d.log.push({ time: pad(now.getHours()) + ':' + pad(now.getMinutes()), task: taskIn.value.trim(), minutes: phaseMinutes('focus') });
        T.store.set(KEY, d);
        T.toast('专注完成，休息一下');
        if (roundInCycle >= roundsPerLong) { roundInCycle = 1; setPhase('long', true); }
        else { roundInCycle += 1; setPhase('short', true); }
      } else {
        T.toast('休息结束，开始专注');
        setPhase('focus', true);
      }
      startBtn.textContent = '暂停';
      renderToday();
    }
    const startBtn = T.btn('开始', 'btn-primary', () => { running ? pause() : start(); });
    const skipBtn = T.btn('跳过本阶段', 'btn-ghost', () => { pause(); finishPhase(); });
    const resetBtn = T.btn('重置', 'btn-ghost', () => {
      pause(); roundInCycle = 1; startBtn.textContent = '开始'; setPhase('focus', false); renderToday();
    });
    [focusIn, shortIn, longIn].forEach((el) => el.addEventListener('change', () => { if (!running) setPhase(phase, false); }));
    taskIn.addEventListener('input', () => { if (phase === 'focus') phaseLabel.textContent = '专注' + (taskIn.value.trim() ? '：' + taskIn.value.trim() : ''); });

    root.appendChild(toolbar(T, [
      T.field('专注（分）', focusIn), T.field('短休（分）', shortIn),
      T.field('长休（分）', longIn), T.field('几轮后长休', roundsIn), T.field('任务名', taskIn),
    ]));
    root.appendChild(h('div', { class: 'pane stack' }, [phaseLabel, display, bar.el, sub,
      h('div', { class: 'row wrap', style: 'justify-content:center' }, [startBtn, skipBtn, resetBtn])]));
    root.appendChild(todayBox);
    root.appendChild(err.el);
    setPhase('focus', false);
    renderToday();
  };

  /* ---------------- calendar 月历查看 ---------------- */
  window.BOX_TOOLS.calendar = function (root, T) {
    const h = T.h;
    const HOLIDAYS = {
      '1-1': '元旦', '2-14': '情人节', '3-8': '妇女节', '3-12': '植树节', '4-1': '愚人节',
      '5-1': '劳动节', '5-4': '青年节', '6-1': '儿童节', '7-1': '建党节', '8-1': '建军节',
      '9-10': '教师节', '10-1': '国庆节', '12-24': '平安夜', '12-25': '圣诞节',
    };
    const LUNAR_DAY = ['', '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
      '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
      '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];
    let lunarFmt = null, lunarYearFmt = null;
    try {
      lunarFmt = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { month: 'long', day: 'numeric' });
      lunarYearFmt = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch (e) { /* old browser: lunar hidden */ }
    function lunar(d) {
      if (!lunarFmt) return '';
      try {
        const parts = lunarFmt.formatToParts(d);
        let month = '', day = 0;
        parts.forEach((p) => { if (p.type === 'month') month = p.value; if (p.type === 'day') day = +p.value; });
        return month + (LUNAR_DAY[day] || day + '日');
      } catch (e) { return ''; }
    }
    function lunarFull(d) {
      if (!lunarYearFmt) return lunar(d);
      try {
        return lunarYearFmt.format(d).replace(/(\d+)日?$/, (m, n) => LUNAR_DAY[+n] || m);
      } catch (e) { return lunar(d); }
    }
    function isoWeek(d) {
      const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
      const day = x.getUTCDay() || 7;
      x.setUTCDate(x.getUTCDate() + 4 - day);
      const yearStart = new Date(Date.UTC(x.getUTCFullYear(), 0, 1));
      return Math.ceil(((x - yearStart) / 86400000 + 1) / 7);
    }

    const now = new Date();
    let viewYear = now.getFullYear(), viewMonth = now.getMonth();
    let selected = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const yearIn = T.input('number', '年份', String(viewYear));
    yearIn.min = '1900'; yearIn.max = '2100'; yearIn.style.maxWidth = '100px';
    const monthSel = T.select(Array.from({ length: 12 }, (_, i) => [String(i), (i + 1) + ' 月']), String(viewMonth));
    const jumpIn = T.input('date', '', dateKey(now));
    const title = h('div', { style: 'font-size:20px;font-weight:800', text: '' });
    const grid = h('div', { style: 'display:grid;grid-template-columns:repeat(7,1fr);gap:6px' });
    const detail = h('div', { class: 'stack' });
    const err = T.errorBox();

    function renderDetail() {
      const d = selected;
      const start = new Date(d.getFullYear(), 0, 1);
      const end = new Date(d.getFullYear(), 11, 31);
      const dayOfYear = dayDiff(start, d) + 1;
      const yearDays = dayDiff(start, end) + 1;
      const hol = HOLIDAYS[(d.getMonth() + 1) + '-' + d.getDate()];
      detail.innerHTML = '';
      detail.appendChild(T.kvTable([
        ['日期', dateKey(d) + ' ' + WEEK[d.getDay()] + (hol ? ' · ' + hol : '')],
        ['农历', lunarFull(d) || '（浏览器不支持农历换算）'],
        ['ISO 周数', '第 ' + isoWeek(d) + ' 周'],
        ['当年进度', '第 ' + dayOfYear + ' 天 / 共 ' + yearDays + ' 天（' + (dayOfYear / yearDays * 100).toFixed(1) + '%），还剩 ' + (yearDays - dayOfYear) + ' 天'],
        ['距今天', (() => { const n = dayDiff(new Date(), d); return n === 0 ? '就是今天' : n > 0 ? n + ' 天后' : Math.abs(n) + ' 天前'; })()],
      ]));
      detail.appendChild(T.copyBtn(() => dateKey(d) + ' ' + WEEK[d.getDay()] + ' 农历' + lunarFull(d), '复制日期'));
    }
    function render() {
      yearIn.value = String(viewYear); monthSel.value = String(viewMonth);
      title.textContent = viewYear + ' 年 ' + (viewMonth + 1) + ' 月';
      grid.innerHTML = '';
      ['一', '二', '三', '四', '五', '六', '日'].forEach((w, i) => {
        grid.appendChild(h('div', {
          style: 'text-align:center;font-weight:700;padding:4px 0;' + (i >= 5 ? 'color:#c0392b' : ''),
          text: '周' + w,
        }));
      });
      const first = new Date(viewYear, viewMonth, 1);
      const lead = (first.getDay() + 6) % 7; // Monday first
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      const todayKey = dateKey(new Date());
      for (let i = 0; i < lead; i++) grid.appendChild(h('div'));
      for (let day = 1; day <= daysInMonth; day++) {
        const d = new Date(viewYear, viewMonth, day);
        const isToday = dateKey(d) === todayKey;
        const isSel = dateKey(d) === dateKey(selected);
        const weekend = d.getDay() === 0 || d.getDay() === 6;
        const hol = HOLIDAYS[(viewMonth + 1) + '-' + day];
        const cell = h('button', {
          type: 'button',
          style: 'border:1px solid var(--line,#d4d4d4);border-radius:10px;padding:6px 2px;cursor:pointer;text-align:center;' +
            'background:' + (isSel ? 'var(--accent,#d4ff33)' : 'transparent') + ';color:inherit;' +
            (isToday ? 'outline:2px solid var(--ink,#111);outline-offset:-2px;' : ''),
          onclick: () => { selected = d; render(); },
        }, [
          h('div', { style: 'font-weight:700;font-size:16px;' + (weekend && !isSel ? 'color:#c0392b' : ''), text: String(day) }),
          h('div', { class: 'hint', style: 'font-size:11px;line-height:1.3', text: hol || lunar(d).replace(/^.*月/, '') }),
        ]);
        grid.appendChild(cell);
      }
      renderDetail();
    }
    function shiftMonth(n) {
      const d = new Date(viewYear, viewMonth + n, 1);
      viewYear = d.getFullYear(); viewMonth = d.getMonth(); render();
    }
    yearIn.addEventListener('change', () => {
      const y = parseInt(yearIn.value, 10);
      if (y >= 1900 && y <= 2100) { viewYear = y; render(); }
      else err.show('年份请填 1900–2100。');
    });
    monthSel.addEventListener('change', () => { viewMonth = +monthSel.value; render(); });

    root.appendChild(toolbar(T, [
      T.btn('‹ 上月', 'btn-ghost btn-sm', () => shiftMonth(-1)),
      T.field('年', yearIn), T.field('月', monthSel),
      T.btn('下月 ›', 'btn-ghost btn-sm', () => shiftMonth(1)),
      T.btn('回到今天', 'btn-ghost btn-sm', () => {
        const t = new Date(); viewYear = t.getFullYear(); viewMonth = t.getMonth();
        selected = new Date(t.getFullYear(), t.getMonth(), t.getDate()); render();
      }),
      T.field('跳转到日期', jumpIn),
      T.btn('跳转', 'btn-primary btn-sm', () => {
        const d = parseDateKey(jumpIn.value);
        if (!d) { err.show('请选择有效日期。'); return; }
        err.clear(); selected = d; viewYear = d.getFullYear(); viewMonth = d.getMonth(); render();
      }),
    ]));
    root.appendChild(h('div', { class: 'pane stack' }, [title, grid,
      h('p', { class: 'hint', text: '农历由浏览器 Intl 中国历换算；节日仅标常见公历节日，法定节假日调休请以官方公布为准。点日期看详情。' })]));
    root.appendChild(detail);
    root.appendChild(err.el);
    render();
  };

  /* ---------------- breath 呼吸节拍训练 ---------------- */
  window.BOX_TOOLS.breath = function (root, T) {
    const h = T.h;
    const MODES = {
      box: { name: '盒式呼吸 4-4-4-4', phases: [['吸气', 4], ['屏息', 4], ['呼气', 4], ['屏息', 4]] },
      '478': { name: '4-7-8 放松', phases: [['吸气', 4], ['屏息', 7], ['呼气', 8]] },
      relax: { name: '放松呼吸 4-2-6', phases: [['吸气', 4], ['屏息', 2], ['呼气', 6]] },
      coherent: { name: '匀速呼吸 5-5', phases: [['吸气', 5], ['呼气', 5]] },
    };
    let modeKey = 'box';
    const roundsIn = T.input('number', '目标轮次', '6');
    roundsIn.min = '1'; roundsIn.max = '60'; roundsIn.style.maxWidth = '90px';
    const soundChk = T.checkbox('阶段提示音', true);
    const circle = h('div', {
      style: 'width:150px;height:150px;margin:18px auto;border-radius:50%;border:2px solid var(--ink,#111);' +
        'background:var(--accent,#d4ff33);display:flex;align-items:center;justify-content:center;' +
        'font-size:20px;font-weight:800;color:#111;transform:scale(0.72);transition:transform 4s ease-in-out',
      text: '准备',
    });
    const status = h('div', { class: 'hint', style: 'text-align:center', text: '选好节拍，点开始，跟着圆圈呼吸' });
    const err = T.errorBox();
    let running = false, phaseIdx = 0, round = 0, phaseEndAt = 0, timer = 0, remainMs = 0;

    const modeSeg = T.seg(Object.keys(MODES).map((k) => [k, MODES[k].name]), 'box', (v) => {
      modeKey = v; stop(true);
    });
    function scaleFor(name) { return name === '吸气' ? 1.18 : name === '呼气' ? 0.72 : null; }
    function beginPhase() {
      const phases = MODES[modeKey].phases;
      const [name, secs] = phases[phaseIdx];
      circle.textContent = name;
      const target = scaleFor(name);
      circle.style.transition = 'transform ' + secs + 's ease-in-out';
      if (target != null) circle.style.transform = 'scale(' + target + ')';
      phaseEndAt = Date.now() + secs * 1000;
      if (soundChk.box.checked) beep(name === '吸气' ? 660 : name === '呼气' ? 440 : 550, 0.3);
      paintStatus();
    }
    function paintStatus() {
      const phases = MODES[modeKey].phases;
      const left = Math.max(0, Math.ceil((phaseEndAt - Date.now()) / 1000));
      status.textContent = '第 ' + round + ' / ' + (parseInt(roundsIn.value, 10) || 6) + ' 轮 · '
        + phases[phaseIdx][0] + ' 还剩 ' + left + ' 秒';
    }
    function tick() {
      if (!running) return;
      if (Date.now() >= phaseEndAt) {
        phaseIdx++;
        if (phaseIdx >= MODES[modeKey].phases.length) {
          phaseIdx = 0; round++;
          if (round > (parseInt(roundsIn.value, 10) || 6)) { finish(); return; }
        }
        beginPhase();
      } else paintStatus();
    }
    function finish() {
      stop(false);
      circle.textContent = '完成';
      circle.style.transition = 'transform 1s ease';
      circle.style.transform = 'scale(0.9)';
      status.textContent = '已完成 ' + (parseInt(roundsIn.value, 10) || 6) + ' 轮 ' + MODES[modeKey].name + '，感觉如何？';
      beep(880, 0.4); beep(1174, 0.5, 0.45);
      startBtn.textContent = '再来一组';
    }
    function stop(reset) {
      running = false; clearInterval(timer);
      if (reset) {
        phaseIdx = 0; round = 1; remainMs = 0;
        circle.textContent = '准备';
        circle.style.transition = 'transform .6s ease';
        circle.style.transform = 'scale(0.72)';
        status.textContent = '选好节拍，点开始，跟着圆圈呼吸';
        startBtn.textContent = '开始';
      }
    }
    const startBtn = T.btn('开始', 'btn-primary', () => {
      if (running) {
        remainMs = Math.max(0, phaseEndAt - Date.now());
        running = false; clearInterval(timer);
        startBtn.textContent = '继续';
        status.textContent = '已暂停';
        return;
      }
      running = true;
      startBtn.textContent = '暂停';
      if (remainMs > 0) { // resume mid-phase
        phaseEndAt = Date.now() + remainMs; remainMs = 0;
        const phases = MODES[modeKey].phases;
        circle.style.transition = 'transform ' + Math.max(0.3, (phaseEndAt - Date.now()) / 1000) + 's ease-in-out';
        const target = scaleFor(phases[phaseIdx][0]);
        if (target != null) circle.style.transform = 'scale(' + target + ')';
        paintStatus();
      } else {
        if (round < 1 || round > (parseInt(roundsIn.value, 10) || 6)) round = 1;
        beginPhase();
      }
      clearInterval(timer); timer = setInterval(tick, 150);
    });
    root.appendChild(toolbar(T, [modeSeg, T.field('目标轮次', roundsIn), soundChk]));
    root.appendChild(h('div', { class: 'pane stack' }, [circle, status,
      h('div', { class: 'row wrap', style: 'justify-content:center' }, [
        startBtn, T.btn('重置', 'btn-ghost', () => stop(true)),
      ])]));
    root.appendChild(err.el);
  };

  /* ---------------- habit 每日打卡 ---------------- */
  window.BOX_TOOLS.habit = function (root, T) {
    const h = T.h;
    const KEY = 'box_habits_v1';
    let habits = T.store.get(KEY, null);
    if (!Array.isArray(habits)) {
      habits = [
        { id: 'h1', name: '喝水 8 杯', days: {} },
        { id: 'h2', name: '运动 30 分钟', days: {} },
        { id: 'h3', name: '读书 20 页', days: {} },
      ];
    }
    let view = 'week'; // week | month
    const nameIn = T.input('text', '新习惯，如：背单词 50 个', '');
    const list = h('div', { class: 'stack' });
    const err = T.errorBox();

    function save() { T.store.set(KEY, habits); }
    function streak(habit) {
      let n = 0;
      let d = new Date();
      if (!habit.days[dateKey(d)]) d = addDays(d, -1); // today not yet done: count from yesterday
      while (habit.days[dateKey(d)]) { n++; d = addDays(d, -1); }
      return n;
    }
    function cell(habit, d, small) {
      const key = dateKey(d);
      const done = !!habit.days[key];
      const isToday = key === dateKey(new Date());
      return h('button', {
        type: 'button',
        title: key + ' ' + WEEK[d.getDay()] + (done ? ' 已打卡' : ' 未打卡'),
        style: 'border:1px solid var(--line,#d4d4d4);border-radius:8px;cursor:pointer;color:inherit;' +
          'min-width:' + (small ? '30px' : '44px') + ';padding:' + (small ? '3px 0' : '6px 0') + ';text-align:center;' +
          'background:' + (done ? 'var(--accent,#d4ff33)' : 'transparent') + ';' +
          (isToday ? 'outline:2px solid var(--ink,#111);outline-offset:-2px;' : ''),
        onclick: () => {
          if (habit.days[key]) delete habit.days[key]; else habit.days[key] = 1;
          save(); render();
        },
      }, [
        h('div', { style: 'font-size:' + (small ? '12px' : '14px') + ';font-weight:700', text: done ? '✓' : String(d.getDate()) }),
        small ? null : h('div', { class: 'hint', style: 'font-size:11px', text: WEEK[d.getDay()].slice(1) }),
      ]);
    }
    function render() {
      list.innerHTML = '';
      if (!habits.length) {
        list.appendChild(h('p', { class: 'hint', text: '还没有习惯，在上方添加第一个吧。' }));
        return;
      }
      const today = new Date();
      habits.forEach((habit) => {
        const total = Object.keys(habit.days).length;
        const cells = h('div', { class: 'row wrap', style: 'gap:6px' });
        if (view === 'week') {
          for (let i = 6; i >= 0; i--) cells.appendChild(cell(habit, addDays(today, -i), false));
        } else {
          const first = new Date(today.getFullYear(), today.getMonth(), 1);
          const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
          for (let day = 1; day <= daysInMonth; day++) {
            cells.appendChild(cell(habit, new Date(today.getFullYear(), today.getMonth(), day), true));
          }
          void first;
        }
        list.appendChild(h('div', { class: 'pane stack' }, [
          h('div', { class: 'row wrap', style: 'justify-content:space-between;align-items:center' }, [
            h('strong', { text: habit.name }),
            h('span', { class: 'hint', text: '连续 ' + streak(habit) + ' 天 · 累计 ' + total + ' 天' }),
            T.btn('删除', 'btn-ghost btn-sm', () => {
              habits = habits.filter((x) => x.id !== habit.id); save(); render();
            }),
          ]),
          cells,
        ]));
      });
    }
    const viewSeg = T.seg([['week', '最近 7 天'], ['month', '本月视图']], 'week', (v) => { view = v; render(); });
    const addBtn = T.btn('添加习惯', 'btn-primary', () => {
      const name = nameIn.value.trim();
      if (!name) { err.show('请先填写习惯名称。'); return; }
      err.clear();
      habits.push({ id: 'h' + Date.now(), name, days: {} });
      nameIn.value = ''; save(); render();
    });
    nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') addBtn.click(); });
    root.appendChild(toolbar(T, [T.field('新习惯', nameIn), addBtn, viewSeg,
      T.copyBtn(() => habits.map((x) => x.name + '：连续 ' + streak(x) + ' 天，累计 ' + Object.keys(x.days).length + ' 天').join('\n'), '复制打卡汇总'),
      h('span', { class: 'hint', text: '点格子打卡/取消，数据保存在本机（' + KEY + '）。' })]));
    root.appendChild(list);
    root.appendChild(err.el);
    render();
  };

  /* ---------------- recorder 在线录屏 / 录音 ---------------- */
  window.BOX_TOOLS.recorder = function (root, T) {
    const h = T.h;
    let mode = 'screen'; // screen | audio
    const micChk = T.checkbox('同时录麦克风声音', false);
    const status = h('div', { class: 'big-display', style: 'font-size:26px', text: '00:00' });
    const sub = h('div', { class: 'hint', style: 'text-align:center', text: '录制内容只保存在本机，不上传' });
    const preview = h('div', { class: 'stack' });
    const canvas = h('canvas', { class: 'tool-canvas', width: '720', height: '140', style: 'width:100%;display:none' });
    const err = T.errorBox();
    let stream = null, micStream = null, recorder = null, chunks = [];
    let startedAt = 0, pausedTotal = 0, pauseAt = 0, timer = 0, raf = 0;
    let resultBlob = null, resultUrl = '';

    const modeSeg = T.seg([['screen', '录屏'], ['audio', '录音']], 'screen', (v) => {
      mode = v; micChk.style.display = v === 'screen' ? '' : 'none';
    });
    function elapsedMs() {
      if (!startedAt) return 0;
      const end = pauseAt || Date.now();
      return Math.max(0, end - startedAt - pausedTotal);
    }
    function paint() { status.textContent = fmtHMS(elapsedMs() / 1000); }
    function setButtons(state) { // idle | recording | paused
      startBtn.disabled = state !== 'idle';
      pauseBtn.disabled = state === 'idle';
      pauseBtn.textContent = state === 'paused' ? '继续' : '暂停';
      stopBtn.disabled = state === 'idle';
    }
    function cleanupStreams() {
      [stream, micStream].forEach((s) => { if (s) s.getTracks().forEach((t) => t.stop()); });
      stream = null; micStream = null;
      cancelAnimationFrame(raf);
    }
    function drawWave(analyser) {
      const ctx = canvas.getContext('2d');
      const data = new Uint8Array(analyser.fftSize);
      const draw = () => {
        raf = requestAnimationFrame(draw);
        analyser.getByteTimeDomainData(data);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#7a9a00'; ctx.lineWidth = 2; ctx.beginPath();
        const step = Math.ceil(data.length / canvas.width);
        for (let x = 0; x < canvas.width; x++) {
          const v = data[x * step] / 255;
          const y = v * canvas.height;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };
      draw();
    }
    function friendlyError(e) {
      const name = e && e.name;
      if (name === 'NotAllowedError') return '权限被拒绝：请在浏览器弹窗中允许' + (mode === 'screen' ? '共享屏幕' : '使用麦克风') + '后重试。';
      if (name === 'NotFoundError') return mode === 'screen' ? '没有可共享的屏幕/窗口。' : '没有找到麦克风设备。';
      if (name === 'NotReadableError') return '设备被其他程序占用，请关闭占用后重试。';
      if (name === 'AbortError') return '已取消选择。';
      return '启动失败：' + (e && e.message ? e.message : String(e));
    }
    async function start() {
      err.clear();
      if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') {
        err.show('当前浏览器不支持录制（需要 MediaRecorder 与 getDisplayMedia/getUserMedia，请用新版 Chrome/Edge/Firefox，并通过 HTTPS 或 localhost 打开）。');
        return;
      }
      try {
        let recordStream;
        if (mode === 'screen') {
          if (!navigator.mediaDevices.getDisplayMedia) throw new Error('当前浏览器不支持录屏');
          stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
          recordStream = stream;
          if (micChk.box.checked) {
            micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const dest = ctx.createMediaStreamDestination();
            if (stream.getAudioTracks().length) ctx.createMediaStreamSource(stream).connect(dest);
            ctx.createMediaStreamSource(micStream).connect(dest);
            recordStream = new MediaStream(stream.getVideoTracks().concat(dest.stream.getAudioTracks()));
          }
          canvas.style.display = 'none';
        } else {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          recordStream = stream;
          canvas.style.display = '';
          const ctx = new (window.AudioContext || window.webkitAudioContext)();
          const analyser = ctx.createAnalyser(); analyser.fftSize = 2048;
          ctx.createMediaStreamSource(stream).connect(analyser);
          drawWave(analyser);
        }
        const mime = ['video/webm;codecs=vp9,opus', 'video/webm', 'audio/webm;codecs=opus', 'audio/webm', '']
          .find((m) => !m || MediaRecorder.isTypeSupported(m));
        recorder = new MediaRecorder(recordStream, mime ? { mimeType: mime } : undefined);
        chunks = []; resultBlob = null;
        recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
        recorder.onstop = onStopped;
        if (stream.getVideoTracks().length) {
          stream.getVideoTracks()[0].addEventListener('ended', () => {
            if (recorder && recorder.state !== 'inactive') stop();
          });
        }
        recorder.start(500);
        startedAt = Date.now(); pausedTotal = 0; pauseAt = 0;
        clearInterval(timer); timer = setInterval(paint, 250); paint();
        setButtons('recording');
        sub.textContent = mode === 'screen' ? '录屏中…点「停止」结束并生成文件' : '录音中…点「停止」结束并生成文件';
      } catch (e) {
        cleanupStreams();
        err.show(friendlyError(e));
        setButtons('idle');
      }
    }
    function togglePause() {
      if (!recorder) return;
      if (recorder.state === 'recording') {
        recorder.pause(); pauseAt = Date.now(); setButtons('paused'); sub.textContent = '已暂停';
      } else if (recorder.state === 'paused') {
        recorder.resume(); pausedTotal += Date.now() - pauseAt; pauseAt = 0;
        setButtons('recording'); sub.textContent = '继续录制中…';
      }
      paint();
    }
    function stop() {
      if (recorder && recorder.state !== 'inactive') recorder.stop();
    }
    function onStopped() {
      clearInterval(timer); paint();
      const type = (recorder && recorder.mimeType) || 'video/webm';
      resultBlob = new Blob(chunks, { type });
      if (resultUrl) URL.revokeObjectURL(resultUrl);
      resultUrl = URL.createObjectURL(resultBlob);
      cleanupStreams();
      setButtons('idle');
      sub.textContent = '录制完成：时长 ' + fmtHMS(elapsedMs() / 1000) + '，文件 ' + T.fmtBytes(resultBlob.size);
      preview.innerHTML = '';
      const isVideo = type.indexOf('video') === 0;
      preview.appendChild(h(isVideo ? 'video' : 'audio', {
        src: resultUrl, controls: true, style: 'width:100%;max-height:420px;border-radius:12px;background:#000',
      }));
      const stamp = dateKey(new Date()) + '-' + pad(new Date().getHours()) + pad(new Date().getMinutes()) + pad(new Date().getSeconds());
      preview.appendChild(h('div', { class: 'row wrap' }, [
        T.btn('下载 ' + (isVideo ? '录屏' : '录音') + ' (.webm)', 'btn-primary', () =>
          T.download((isVideo ? '录屏-' : '录音-') + stamp + '.webm', resultBlob)),
        h('span', { class: 'hint', text: 'WebM 格式，Chrome/Edge 可直接播放；需要 MP4 可用格式转换工具转码。' }),
      ]));
    }
    const startBtn = T.btn('开始录制', 'btn-primary', start);
    const pauseBtn = T.btn('暂停', 'btn-ghost', togglePause);
    const stopBtn = T.btn('停止', 'btn-ghost', stop);
    setButtons('idle');
    root.appendChild(toolbar(T, [modeSeg, micChk,
      h('span', { class: 'hint', text: '录屏可选标签页/窗口/整个屏幕；录音带实时波形。' })]));
    root.appendChild(h('div', { class: 'pane stack' }, [status, sub, canvas,
      h('div', { class: 'row wrap', style: 'justify-content:center' }, [startBtn, pauseBtn, stopBtn])]));
    root.appendChild(preview);
    root.appendChild(err.el);
  };

  /* ---------------- shelflife 保质期计算 ---------------- */
  window.BOX_TOOLS.shelflife = function (root, T) {
    const h = T.h;
    const today = new Date();
    const prodIn = T.input('date', '', dateKey(addDays(today, -30)));
    const valueIn = T.input('number', '保质期数值', '180');
    valueIn.min = '1'; valueIn.max = '36500'; valueIn.style.maxWidth = '110px';
    const unitSel = T.select([['day', '天'], ['month', '个月'], ['year', '年']], 'day');
    const nameIn = T.input('text', '物品名（可选）', '');
    const out = h('div', { class: 'stack' });
    const bar = progressBar(T);
    const err = T.errorBox();
    let copyText = '';

    function calc() {
      err.clear(); out.innerHTML = '';
      const prod = parseDateKey(prodIn.value);
      const value = parseInt(valueIn.value, 10);
      if (!prod) { err.show('请选择生产日期。'); return; }
      if (!isFinite(value) || value < 1) { err.show('保质期请填 1 以上的整数。'); return; }
      const expiry = new Date(prod);
      if (unitSel.value === 'day') expiry.setDate(expiry.getDate() + value);
      else if (unitSel.value === 'month') expiry.setMonth(expiry.getMonth() + value);
      else expiry.setFullYear(expiry.getFullYear() + value);
      const totalDays = Math.max(1, dayDiff(prod, expiry));
      const remain = dayDiff(new Date(), expiry);
      const used = dayDiff(prod, new Date());
      const pct = Math.max(0, Math.min(1, used / totalDays));
      let status, advice;
      if (remain < 0) { status = '已过期 ' + Math.abs(remain) + ' 天'; advice = '已超过保质期，请勿食用/使用，妥善处理。'; }
      else if (remain === 0) { status = '今天到期'; advice = '今天是最后一天，尽快用完。'; }
      else if (remain <= 7 || remain / totalDays <= 0.1) { status = '临期，还剩 ' + remain + ' 天'; advice = '接近到期，优先安排使用。'; }
      else { status = '还剩 ' + remain + ' 天'; advice = '状态良好，按储存条件保存。'; }
      const unitName = unitSel.value === 'day' ? '天' : unitSel.value === 'month' ? '个月' : '年';
      copyText = (nameIn.value.trim() ? nameIn.value.trim() + '：' : '')
        + '生产日期 ' + dateKey(prod) + '，保质期 ' + value + unitName
        + '，到期日 ' + dateKey(expiry) + '，' + status + '。';
      out.appendChild(T.statGrid([[dateKey(expiry), '到期日'], [status, '状态'], [(pct * 100).toFixed(0) + '%', '已用进度']]));
      out.appendChild(bar.el); bar.set(pct);
      out.appendChild(T.kvTable([
        ['生产日期', dateKey(prod) + ' ' + WEEK[prod.getDay()]],
        ['保质期', value + ' ' + unitName + '（约 ' + totalDays + ' 天）'],
        ['到期日', dateKey(expiry) + ' ' + WEEK[expiry.getDay()]],
        ['已存放', Math.max(0, used) + ' 天'],
        ['建议', advice],
      ]));
      out.appendChild(h('div', { class: 'row wrap' }, [
        T.copyBtn(() => copyText, '复制结果'),
        h('span', { class: 'hint', text: '到期日 = 生产日期 + 保质期；包装标注「保质期至」时以包装日期为准。' }),
      ]));
    }
    T.onInput([prodIn, valueIn, unitSel, nameIn], calc);
    root.appendChild(toolbar(T, [
      T.field('物品名', nameIn), T.field('生产日期', prodIn),
      T.field('保质期', valueIn), T.field('单位', unitSel),
      T.btn('生产日期设为今天', 'btn-ghost btn-sm', () => { prodIn.value = dateKey(new Date()); calc(); }),
    ]));
    root.appendChild(out);
    root.appendChild(err.el);
    calc();
  };

  /* ---------------- calories 食物热量查询 ---------------- */
  window.BOX_TOOLS.calories = function (root, T) {
    const h = T.h;
    // [名称, 分类, 千卡/100g, 蛋白质g, 碳水g, 脂肪g] 常见食物近似值，自行整理
    const FOODS = [
      ['米饭（熟）', '主食', 116, 2.6, 25.9, 0.3], ['馒头', '主食', 223, 7.0, 47.0, 1.1],
      ['面条（煮）', '主食', 110, 3.5, 22.0, 0.5], ['全麦面包', '主食', 246, 13.0, 41.0, 3.4],
      ['白面包', '主食', 265, 9.0, 49.0, 3.2], ['玉米（鲜）', '主食', 112, 4.0, 22.8, 1.2],
      ['红薯', '主食', 86, 1.6, 20.1, 0.1], ['土豆', '主食', 77, 2.0, 17.5, 0.1],
      ['燕麦片（干）', '主食', 389, 16.9, 66.3, 6.9], ['小米（干）', '主食', 358, 9.0, 75.1, 3.1],
      ['饺子（猪肉白菜）', '主食', 240, 9.0, 28.0, 10.0], ['包子（猪肉）', '主食', 227, 8.0, 32.0, 7.0],
      ['鸡蛋', '蛋奶', 144, 13.3, 2.8, 8.8], ['牛奶（全脂）', '蛋奶', 54, 3.0, 3.4, 3.2],
      ['酸奶（原味）', '蛋奶', 72, 2.5, 9.3, 2.7], ['奶酪（切达）', '蛋奶', 402, 25.0, 1.3, 33.0],
      ['豆浆（无糖）', '蛋奶', 31, 3.0, 1.2, 1.6], ['豆腐（北）', '蛋奶', 98, 9.2, 4.2, 4.8],
      ['鸡胸肉', '肉类', 133, 24.6, 1.3, 3.0], ['鸡腿（去皮）', '肉类', 181, 20.0, 0.5, 10.5],
      ['瘦牛肉', '肉类', 250, 26.0, 0.0, 15.0], ['猪里脊', '肉类', 155, 20.2, 1.5, 7.9],
      ['五花肉', '肉类', 395, 13.2, 2.4, 37.0], ['羊肉（瘦）', '肉类', 294, 25.0, 0.0, 21.0],
      ['三文鱼', '肉类', 208, 20.4, 0.0, 13.4], ['鲈鱼', '肉类', 105, 18.6, 0.0, 3.4],
      ['虾仁', '肉类', 99, 24.0, 0.2, 0.3], ['火腿肠', '肉类', 212, 14.0, 5.0, 15.0],
      ['苹果', '水果', 52, 0.3, 13.8, 0.2], ['香蕉', '水果', 89, 1.1, 22.8, 0.3],
      ['橙子', '水果', 47, 0.9, 11.8, 0.1], ['西瓜', '水果', 30, 0.6, 7.6, 0.2],
      ['葡萄', '水果', 69, 0.7, 18.1, 0.2], ['草莓', '水果', 32, 0.7, 7.7, 0.3],
      ['梨', '水果', 57, 0.4, 15.2, 0.1], ['芒果', '水果', 60, 0.8, 15.0, 0.4],
      ['牛油果', '水果', 160, 2.0, 8.5, 14.7], ['榴莲', '水果', 147, 1.5, 27.1, 5.3],
      ['西兰花', '蔬菜', 34, 2.8, 6.6, 0.4], ['菠菜', '蔬菜', 23, 2.9, 3.6, 0.4],
      ['胡萝卜', '蔬菜', 41, 0.9, 9.6, 0.2], ['黄瓜', '蔬菜', 15, 0.7, 3.6, 0.1],
      ['番茄', '蔬菜', 18, 0.9, 3.9, 0.2], ['生菜', '蔬菜', 15, 1.4, 2.9, 0.2],
      ['白菜', '蔬菜', 13, 1.5, 2.2, 0.1], ['茄子', '蔬菜', 25, 1.0, 5.9, 0.2],
      ['花生', '零食', 567, 25.8, 16.1, 49.2], ['核桃', '零食', 654, 15.2, 13.7, 65.2],
      ['杏仁', '零食', 579, 21.2, 21.6, 49.9], ['薯片', '零食', 536, 7.0, 53.0, 34.6],
      ['巧克力（牛奶）', '零食', 535, 7.7, 59.4, 30.0], ['饼干（曲奇）', '零食', 502, 5.0, 64.0, 25.0],
      ['蛋糕（海绵）', '零食', 290, 6.0, 51.0, 7.0], ['冰淇淋', '零食', 207, 3.5, 23.6, 11.0],
      ['可乐', '饮料', 42, 0.0, 10.6, 0.0], ['橙汁', '饮料', 45, 0.7, 10.4, 0.2],
      ['拿铁咖啡', '饮料', 42, 2.2, 4.0, 1.8], ['啤酒', '饮料', 43, 0.5, 3.6, 0.0],
      ['奶茶（珍珠）', '饮料', 65, 1.0, 12.0, 1.5], ['蜂蜜', '调味', 304, 0.3, 82.4, 0.0],
      ['白砂糖', '调味', 400, 0.0, 100.0, 0.0], ['食用油', '调味', 900, 0.0, 0.0, 100.0],
      ['番茄酱', '调味', 112, 1.7, 26.0, 0.4], ['沙拉酱', '调味', 680, 1.0, 12.0, 70.0],
    ];
    const ACTIVITIES = [
      ['散步（4km/h）', 3.0], ['快走（6km/h）', 4.3], ['慢跑（8km/h）', 8.3],
      ['跑步（10km/h）', 9.8], ['骑行（休闲）', 6.8], ['游泳（自由泳）', 8.3],
      ['跳绳', 11.8], ['瑜伽', 3.0], ['力量训练', 6.0], ['羽毛球', 7.0],
      ['篮球', 8.0], ['爬楼梯', 9.0], ['做家务', 3.3], ['静坐办公', 1.5],
    ];
    const searchIn = T.input('text', '搜索食物，如：鸡胸 / 米饭', '');
    const catSel = T.select([['全部', '全部']].concat(
      Array.from(new Set(FOODS.map((f) => f[1]))).map((c) => [c, c])), '全部');
    const tableBox = h('div', { class: 'stack' });
    const meal = []; // {food, grams}
    const mealBox = h('div', { class: 'stack' });
    const weightIn = T.input('number', '体重 kg', '65');
    const minsIn = T.input('number', '运动分钟', '30');
    const actSel = T.select(ACTIVITIES.map(([n, m]) => [String(m), n]), '8.3');
    const burnOut = h('div', { class: 'stack' });
    const err = T.errorBox();

    function renderTable() {
      const kw = searchIn.value.trim();
      const cat = catSel.value;
      const rows = FOODS.filter((f) => (cat === '全部' || f[1] === cat) && (!kw || f[0].includes(kw)));
      tableBox.innerHTML = '';
      if (!rows.length) { tableBox.appendChild(h('p', { class: 'hint', text: '没有匹配的食物，换个关键词试试。' })); return; }
      const tb = h('tbody');
      rows.slice(0, 30).forEach((f) => {
        const gramsIn = T.input('number', '克', '100');
        gramsIn.min = '1'; gramsIn.max = '5000'; gramsIn.style.maxWidth = '80px';
        tb.appendChild(h('tr', {}, [
          h('td', { text: f[0] }),
          h('td', { text: f[2] + ' 千卡' }),
          h('td', { text: '蛋白 ' + f[3] + 'g · 碳水 ' + f[4] + 'g · 脂肪 ' + f[5] + 'g' }),
          h('td', {}, [gramsIn]),
          h('td', {}, [T.btn('加入一餐', 'btn-ghost btn-sm', () => {
            const g = Math.max(1, parseFloat(gramsIn.value) || 100);
            meal.push({ food: f, grams: g });
            renderMeal();
            T.toast('已加入 ' + f[0] + ' ' + g + 'g');
          })]),
        ]));
      });
      tableBox.appendChild(h('table', { class: 'kv' }, [
        h('thead', {}, h('tr', {}, ['食物（每 100g）', '热量', '三大营养素', '份量(克)', ''].map((t) => h('th', { text: t })))),
        tb,
      ]));
      if (rows.length > 30) tableBox.appendChild(h('p', { class: 'hint', text: '只显示前 30 条，缩小搜索范围看更多。' }));
    }
    function mealTotals() {
      const t = { kcal: 0, p: 0, c: 0, f: 0 };
      meal.forEach(({ food, grams }) => {
        const k = grams / 100;
        t.kcal += food[2] * k; t.p += food[3] * k; t.c += food[4] * k; t.f += food[5] * k;
      });
      return t;
    }
    function renderMeal() {
      mealBox.innerHTML = '';
      mealBox.appendChild(h('div', { class: 'pane-label', text: '我的一餐' }));
      if (!meal.length) {
        mealBox.appendChild(h('p', { class: 'hint', text: '在左侧表格点「加入一餐」，这里汇总总热量与营养素。' }));
        return;
      }
      const rows = meal.map((item, i) => {
        const kcal = item.food[2] * item.grams / 100;
        return [item.food[0] + ' ' + item.grams + 'g', kcal.toFixed(0) + ' 千卡'];
      });
      mealBox.appendChild(T.kvTable(rows));
      const t = mealTotals();
      mealBox.appendChild(T.statGrid([
        [t.kcal.toFixed(0) + ' 千卡', '总热量'], [t.p.toFixed(1) + 'g', '蛋白质'],
        [t.c.toFixed(1) + 'g', '碳水'], [t.f.toFixed(1) + 'g', '脂肪'],
      ]));
      mealBox.appendChild(h('div', { class: 'row wrap' }, [
        T.copyBtn(() => '一餐汇总：' + meal.map((m) => m.food[0] + ' ' + m.grams + 'g').join('、')
          + '；总热量 ' + t.kcal.toFixed(0) + ' 千卡，蛋白 ' + t.p.toFixed(1) + 'g，碳水 '
          + t.c.toFixed(1) + 'g，脂肪 ' + t.f.toFixed(1) + 'g', '复制汇总'),
        T.btn('清空一餐', 'btn-ghost btn-sm', () => { meal.length = 0; renderMeal(); }),
      ]));
    }
    function renderBurn() {
      const weight = parseFloat(weightIn.value), mins = parseFloat(minsIn.value), met = parseFloat(actSel.value);
      burnOut.innerHTML = '';
      if (!(weight > 0) || !(mins > 0) || !(met > 0)) {
        burnOut.appendChild(h('p', { class: 'hint', text: '填体重与时长后估算消耗（千卡 ≈ MET × 体重kg × 小时）。' }));
        return;
      }
      const kcal = met * weight * (mins / 60);
      burnOut.appendChild(T.statGrid([[kcal.toFixed(0) + ' 千卡', '预计消耗']]));
      burnOut.appendChild(T.copyBtn(() => '运动消耗估算：' + kcal.toFixed(0) + ' 千卡', '复制消耗'));
    }
    T.onInput([searchIn, catSel], renderTable);
    T.onInput([weightIn, minsIn, actSel], renderBurn);

    root.appendChild(h('div', { class: 'tool-grid' }, [
      h('div', { class: 'pane stack' }, [
        h('div', { class: 'row wrap' }, [T.field('搜索', searchIn), T.field('分类', catSel)]),
        tableBox,
        h('p', { class: 'hint', text: '数值为常见食物近似值（每 100g），实际以包装营养标签为准。' }),
      ]),
      h('div', { class: 'stack' }, [
        h('div', { class: 'pane stack' }, [mealBox]),
        h('div', { class: 'pane stack' }, [
          h('div', { class: 'pane-label', text: '运动消耗估算' }),
          h('div', { class: 'row wrap' }, [
            T.field('运动', actSel), T.field('体重（kg）', weightIn), T.field('时长（分钟）', minsIn),
          ]),
          burnOut,
        ]),
      ]),
    ]));
    root.appendChild(err.el);
    renderTable(); renderMeal(); renderBurn();
  };
})();
