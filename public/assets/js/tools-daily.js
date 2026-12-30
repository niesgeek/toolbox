/* ==========================================================================
   cfi.ccwu.cc — Daily Box v2 additions (countdown, stopwatch, todo, worldclock,
   dice, coin, picker, sleep)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc, pad2 = K.pad2;

  /* ---------- 倒计时 ---------- */
  BT.countdown = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="cdLabel">事件名称 <span>可选</span></label><input class="input" id="cdLabel" type="text" maxlength="40" value="cfi.ccwu.cc 上线纪念" placeholder="例如：元旦、项目发布、生日"></div>
          <div class="field"><label class="field-label" for="cdTarget">目标时间</label><input class="input" id="cdTarget" type="datetime-local" step="1"></div>
        </div>
        <div class="chip-row">
          <span class="micro-label">快捷设置</span>
          <button class="chip" type="button" data-cd-min="60">1 小时后</button>
          <button class="chip" type="button" data-cd-min="1440">24 小时后</button>
          <button class="chip" type="button" data-cd-min="10080">7 天后</button>
          <button class="chip" type="button" data-cd-fixed="2027-01-01T00:00:00">2027 元旦</button>
          <button class="chip" type="button" data-cd-fixed="2027-02-06T00:00:00">2027 春节</button>
          <button class="chip" type="button" data-cd-fixed="2027-06-01T00:00:00">2027 儿童节</button>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="cdStart">开始倒计时</button>
          <button class="btn btn-ghost btn-sm" type="button" id="cdCopy">复制剩余时间</button>
          <button class="btn btn-ghost btn-sm" type="button" id="cdStop">停止</button>
        </div>
        <div class="stat-tiles" id="cdMain"></div>
        <div class="prog-wrap">
          <div class="prog-head"><span id="cdLabelOut">—</span><span id="cdTargetOut">—</span></div>
          <div class="prog"><i id="cdBar" style="width:0%"></i></div>
          <div class="prog-foot"><span id="cdStartOut">—</span><span id="cdPct">0%</span><span>目标时间</span></div>
        </div>
        <div class="kv-grid" id="cdGrid"></div>
        <div class="alert alert-info" id="cdNote">设置目标时间后点击「开始倒计时」，页面会每秒刷新剩余时间，并在浏览器本地记住这次倒计时。</div>
      </div>`;
    const targetEl = $('#cdTarget', root), labelEl = $('#cdLabel', root), main = $('#cdMain', root), bar = $('#cdBar', root);
    const STORE = 'box_countdown_v2';
    let timer = null, targetTs = 0, startedTs = 0, running = false, done = false;
    function toLocalInput(ts) {
      const d = new Date(ts);
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    }
    function fmtDur(ms, compact) {
      ms = Math.max(0, ms);
      const sec = Math.floor(ms / 1000);
      const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
      if (compact) return (d ? d + ' 天 ' : '') + pad2(h) + ':' + pad2(m) + ':' + pad2(s);
      return `${d} 天 ${pad2(h)} 小时 ${pad2(m)} 分 ${pad2(s)} 秒`;
    }
    function tick() {
      const now = Date.now();
      const diff = targetTs - now;
      const sec = Math.floor(Math.abs(diff) / 1000);
      const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
      const ended = diff <= 0;
      main.innerHTML = K.statTiles([
        ['天', String(d), ended ? '已结束' : '剩余天数'],
        ['小时', pad2(h), '时分秒之和'],
        ['分钟', pad2(m), '精确到秒'],
        ['秒', pad2(s), ended ? '目标时间已到达' : '实时刷新'],
      ], 0);
      const total = targetTs - startedTs;
      const pct = total > 0 ? Math.min(100, Math.max(0, ((now - startedTs) / total) * 100)) : 100;
      bar.style.width = pct.toFixed(2) + '%';
      $('#cdPct', root).textContent = pct.toFixed(1) + '% 已流逝';
      $('#cdLabelOut', root).textContent = labelEl.value.trim() || '我的倒计时';
      $('#cdTargetOut', root).textContent = '目标：' + new Date(targetTs).toLocaleString('zh-CN', { hour12: false });
      $('#cdStartOut', root).textContent = '开始：' + new Date(startedTs).toLocaleString('zh-CN', { hour12: false });
      const note = $('#cdNote', root);
      if (ended) {
        if (!done) { done = true; note.innerHTML = '<strong>时间到！</strong> 目标时间已经到达，倒计时结束。'; note.className = 'alert alert-ok'; ctx.toast('倒计时结束'); }
      } else { note.className = 'alert alert-info'; note.textContent = '正在倒计时，关闭页面后再次打开会继续保留。'; }
      $('#cdGrid', root).innerHTML = K.kv([
        ['目标时间戳', String(targetTs)],
        ['剩余毫秒', String(Math.max(0, diff))],
        ['剩余总小时', (Math.max(0, diff) / 3600000).toFixed(2) + ' 小时'],
        ['剩余总分钟', Math.floor(Math.max(0, diff) / 60000) + ' 分钟'],
        ['状态', ended ? '已结束' : '倒计时中'],
        ['当前时间', new Date(now).toLocaleTimeString('zh-CN', { hour12: false })],
      ]);
    }
    function start() {
      const raw = targetEl.value;
      if (!raw) { ctx.toast('请先选择目标时间'); targetEl.focus(); return; }
      const ts = new Date(raw).getTime();
      if (!Number.isFinite(ts)) { ctx.toast('目标时间格式不正确'); return; }
      targetTs = ts; startedTs = Math.min(Date.now(), ts); done = false; running = true;
      try { localStorage.setItem(STORE, JSON.stringify({ target: raw, label: labelEl.value, started: startedTs })); } catch (e) { /* ignore */ }
      if (timer) clearInterval(timer);
      tick();
      timer = setInterval(() => { if (!running || !document.body.contains(root)) return; tick(); }, 250);
    }
    function stop() {
      running = false; if (timer) clearInterval(timer); timer = null;
      const note = $('#cdNote', root); note.className = 'alert alert-info'; note.textContent = '倒计时已暂停/停止，点击「开始倒计时」可重新计算。';
    }
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-cd-min],[data-cd-fixed]') : null;
      if (!b) return;
      if (b.dataset.cdMin) { targetEl.value = toLocalInput(Date.now() + Number(b.dataset.cdMin) * 60000); }
      else { targetEl.value = b.dataset.cdFixed; }
      start();
    });
    $('#cdStart', root).addEventListener('click', start);
    $('#cdStop', root).addEventListener('click', stop);
    $('#cdCopy', root).addEventListener('click', () => {
      if (!targetTs) { ctx.toast('还没有开始倒计时'); return; }
      const diff = targetTs - Date.now();
      ctx.copy((labelEl.value.trim() || '倒计时') + '：' + (diff > 0 ? '还剩 ' + fmtDur(diff) : '已结束') + '（目标 ' + new Date(targetTs).toLocaleString('zh-CN', { hour12: false }) + '）', '剩余时间已复制');
    });
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { saved = null; }
    if (saved && saved.target) {
      targetEl.value = saved.target; labelEl.value = saved.label || '';
      const ts = new Date(saved.target).getTime();
      if (Number.isFinite(ts)) {
        targetTs = ts; startedTs = saved.started || Math.min(Date.now(), ts); running = true; done = ts <= Date.now(); tick();
        timer = setInterval(() => { if (!running || !document.body.contains(root)) return; tick(); }, 250);
      }
    } else {
      targetEl.value = toLocalInput(Date.now() + 7 * 86400000);
      main.innerHTML = K.statTiles([['天', '7', '默认示例'], ['小时', '00', '点击开始'], ['分钟', '00', '精确到秒'], ['秒', '00', '本地运行']], 0);
    }
  };

  /* ---------- 秒表 ---------- */
  BT.stopwatch = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="stopwatch-face">
          <div class="stopwatch-time" id="swMain">00:00<span class="sw-ms">.00</span></div>
          <div class="stopwatch-sub" id="swSub">准备就绪 · 按空格键也可以开始 / 暂停</div>
        </div>
        <div class="panel-actions center-actions">
          <button class="btn btn-primary" type="button" id="swToggle">开始</button>
          <button class="btn btn-outline" type="button" id="swLap" disabled>记一圈</button>
          <button class="btn btn-ghost" type="button" id="swReset">重置</button>
          <button class="btn btn-ghost btn-sm" type="button" id="swCopy">复制记录</button>
        </div>
        <div class="stat-tiles" id="swStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">分段记录</span><span class="hint" id="swMeta">还没有分段</span></div>
          <div id="swLaps"></div>
        </div>
        <p class="hint">使用 <code>performance.now()</code> 高精度计时，切换标签页不会累计误差；最多保留最近 200 条分段。</p>
      </div>`;
    const main = $('#swMain', root), sub = $('#swSub', root), toggle = $('#swToggle', root), lapBtn = $('#swLap', root), lapsEl = $('#swLaps', root);
    let running = false, startAt = 0, elapsed = 0, laps = [], raf = null;
    function fmt(ms) {
      const total = Math.floor(ms), cs = Math.floor((ms - total) * 100), sec = Math.floor(total / 1000), m = Math.floor(sec / 60), h = Math.floor(m / 60);
      const base = h ? h + ':' + pad2(m % 60) + ':' + pad2(sec % 60) : pad2(m) + ':' + pad2(sec % 60);
      return { base, cs: '.' + pad2(cs) };
    }
    function now() { return elapsed + (running ? performance.now() - startAt : 0); }
    function paint() {
      const f = fmt(now());
      main.innerHTML = f.base + '<span class="sw-ms">' + f.cs + '</span>';
      if (running) raf = requestAnimationFrame(function loop() { if (!running || !document.body.contains(root)) return; paint(); raf = requestAnimationFrame(loop); });
    }
    function renderLaps() {
      const totalMs = now();
      const lens = laps.map((l) => l.total - l.prev);
      const min = lens.length ? Math.min.apply(null, lens) : 0, max = lens.length ? Math.max.apply(null, lens) : 0;
      const rows = laps.slice().reverse().map((l, idx) => {
        const i = laps.length - idx;
        const len = l.total - l.prev;
        const tag = laps.length > 2 && len === min ? ' <span class="badge badge-acid">最快</span>' : (laps.length > 2 && len === max ? ' <span class="badge">最慢</span>' : '');
        return `<tr><td class="mono">#${i}</td><td class="mono">${fmt(len).base}${fmt(len).cs}</td><td class="mono">${fmt(l.total).base}${fmt(l.total).cs}${tag}</td></tr>`;
      }).join('');
      lapsEl.innerHTML = laps.length ? K.table(['圈', '分段用时', '累计时间'], rows) : '<div class="empty-state"><strong>还没有分段记录</strong><span>计时开始后点击「记一圈」记录分段用时。</span></div>';
      const fastest = lens.length ? Math.min.apply(null, lens) : 0, slowest = lens.length ? Math.max.apply(null, lens) : 0;
      $('#swStats', root).innerHTML = K.statTiles([
        ['当前用时', fmt(totalMs).base + fmt(totalMs).cs, running ? '计时中' : (totalMs ? '已暂停' : '未开始')],
        ['分段数', String(laps.length), '最多保留 200 条'],
        ['最快分段', lens.length ? fmt(fastest).base + fmt(fastest).cs : '—', '单圈最短'],
        ['最慢分段', lens.length ? fmt(slowest).base + fmt(slowest).cs : '—', '单圈最长'],
      ], 0);
      $('#swMeta', root).textContent = laps.length ? '共 ' + laps.length + ' 条分段' : '还没有分段';
    }
    function setRunning(v) {
      running = v;
      if (v) { startAt = performance.now(); cancelAnimationFrame(raf); paint(); }
      toggle.textContent = v ? '暂停' : (elapsed ? '继续' : '开始');
      toggle.classList.toggle('btn-primary', !v); toggle.classList.toggle('btn-outline', v);
      lapBtn.disabled = !v;
      sub.textContent = v ? '计时中… 按空格键暂停' : (elapsed ? '已暂停 · 可继续或重置' : '准备就绪 · 按空格键也可以开始 / 暂停');
      renderLaps();
    }
    toggle.addEventListener('click', () => {
      if (running) { elapsed = now(); running = false; setRunning(false); paint(); }
      else setRunning(true);
    });
    lapBtn.addEventListener('click', () => {
      if (!running) return;
      const t = now();
      const prev = laps.length ? laps[laps.length - 1].total : 0;
      laps.push({ total: t, prev });
      if (laps.length > 200) laps.shift();
      renderLaps();
    });
    $('#swReset', root).addEventListener('click', () => {
      running = false; cancelAnimationFrame(raf); elapsed = 0; laps = [];
      toggle.textContent = '开始'; toggle.classList.remove('btn-outline'); toggle.classList.add('btn-primary');
      lapBtn.disabled = true; paint(); renderLaps();
      main.innerHTML = '00:00<span class="sw-ms">.00</span>'; sub.textContent = '准备就绪 · 按空格键也可以开始 / 暂停';
    });
    $('#swCopy', root).addEventListener('click', () => {
      if (!laps.length) { ctx.toast('还没有分段记录'); return; }
      ctx.copy(laps.map((l, i) => `#${i + 1}  分段 ${fmt(l.total - l.prev).base}${fmt(l.total - l.prev).cs}  累计 ${fmt(l.total).base}${fmt(l.total).cs}`).join('\n'), '分段记录已复制');
    });
    let spaceHandler = (e) => {
      if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName)) { e.preventDefault(); toggle.click(); }
    };
    document.addEventListener('keydown', spaceHandler);
    renderLaps();
  };

  /* ---------- 待办清单 ---------- */
  BT.todo = function (root, ctx) {
    const STORE = 'box_todo_v2';
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="tdIn">添加待办 <span>回车即可添加</span></label><input class="input" id="tdIn" type="text" maxlength="160" placeholder="例如：整理本周需求清单"></div>
          <div class="field field-narrow"><label class="field-label" for="tdPrio">优先级</label><select class="select" id="tdPrio"><option value="normal">普通</option><option value="high">重要</option><option value="low">稍后</option></select></div>
          <button class="btn btn-primary" type="button" id="tdAdd">添加</button>
        </div>
        <div class="panel-row">
          <div class="seg" id="tdFilters"><button class="is-active" type="button" data-td-filter="all">全部</button><button type="button" data-td-filter="active">未完成</button><button type="button" data-td-filter="done">已完成</button></div>
          <div class="panel-actions"><button class="btn btn-ghost btn-sm" type="button" id="tdClearDone">清除已完成</button><button class="btn btn-ghost btn-sm" type="button" id="tdCopy">复制清单</button></div>
        </div>
        <div class="stat-tiles" id="tdStats"></div>
        <div class="prog"><i id="tdBar" style="width:0%"></i></div>
        <div class="todo-list" id="tdList"></div>
        <p class="hint">数据保存在当前浏览器的 localStorage 中，不会上传服务器；换设备或清除站点数据后不会同步。</p>
      </div>`;
    const input = $('#tdIn', root), prio = $('#tdPrio', root), list = $('#tdList', root), stats = $('#tdStats', root), bar = $('#tdBar', root);
    let filter = 'all';
    let items = load();
    function load() {
      try {
        const raw = JSON.parse(localStorage.getItem(STORE) || 'null');
        if (Array.isArray(raw)) return raw;
      } catch (e) { /* ignore */ }
      const now = Date.now();
      return [
        { id: now - 3000, text: '打开 cfi.ccwu.cc 逛逛 14 只小盒子', done: true, prio: 'normal', at: now - 3000, doneAt: now - 1000 },
        { id: now - 2000, text: '试试 IP 查询与 JSON 格式化', done: false, prio: 'high', at: now - 2000, doneAt: 0 },
        { id: now - 1000, text: '把常用工具加到浏览器书签', done: false, prio: 'normal', at: now - 1000, doneAt: 0 },
      ];
    }
    function save() { try { localStorage.setItem(STORE, JSON.stringify(items)); } catch (e) { /* ignore */ } }
    function fmtTime(ts) { const d = new Date(ts); return `${K.pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
    const PRIO_TXT = { high: '重要', normal: '普通', low: '稍后' };
    function render() {
      const total = items.length, done = items.filter((i) => i.done).length, active = total - done;
      const pct = total ? Math.round((done / total) * 100) : 0;
      stats.innerHTML = K.statTiles([
        ['全部任务', String(total), '本地保存'],
        ['待完成', String(active), '包括重要 ' + items.filter((i) => !i.done && i.prio === 'high').length + ' 项'],
        ['已完成', String(done), '完成率 ' + pct + '%'],
        ['进度', pct + '%', done + ' / ' + total],
      ], 0);
      bar.style.width = pct + '%';
      const shown = items.filter((i) => filter === 'all' || (filter === 'active' && !i.done) || (filter === 'done' && i.done));
      list.innerHTML = shown.length ? shown.map((it) => `<div class="todo-item${it.done ? ' is-done' : ''}" data-id="${it.id}">
          <label class="todo-check"><input type="checkbox" ${it.done ? 'checked' : ''} aria-label="切换完成状态"><span class="todo-box" aria-hidden="true"></span></label>
          <div class="todo-main"><span class="todo-text">${esc(it.text)}</span><span class="todo-meta">${fmtTime(it.at)} · <span class="prio prio-${it.prio}">${PRIO_TXT[it.prio] || '普通'}</span>${it.done && it.doneAt ? ' · 完成于 ' + fmtTime(it.doneAt) : ''}</span></div>
          <button class="btn btn-xs btn-ghost todo-del" type="button" data-td-del aria-label="删除">删除</button>
        </div>`).join('') : `<div class="empty-state"><strong>${filter === 'done' ? '还没有已完成的任务' : filter === 'active' ? '没有待完成的任务，真棒！' : '待办清单是空的'}</strong><span>在上方输入框写下第一件事吧。</span></div>`;
    }
    function add() {
      const text = input.value.trim();
      if (!text) { input.focus(); ctx.toast('请先输入待办内容'); return; }
      items.unshift({ id: Date.now() + K.randomInt(1000), text, done: false, prio: prio.value, at: Date.now(), doneAt: 0 });
      input.value = ''; save(); render(); input.focus();
    }
    $('#tdAdd', root).addEventListener('click', add);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    $('#tdFilters', root).addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-td-filter]') : null;
      if (!b) return;
      filter = b.dataset.tdFilter;
      $$('[data-td-filter]', root).forEach((x) => x.classList.toggle('is-active', x === b));
      render();
    });
    list.addEventListener('change', (e) => {
      const row = e.target instanceof Element ? e.target.closest('.todo-item') : null;
      if (!row) return;
      const it = items.find((i) => String(i.id) === row.dataset.id);
      if (!it) return;
      it.done = e.target.checked; it.doneAt = it.done ? Date.now() : 0;
      save(); render();
    });
    list.addEventListener('click', (e) => {
      const del = e.target instanceof Element ? e.target.closest('[data-td-del]') : null;
      if (!del) return;
      const row = del.closest('.todo-item');
      items = items.filter((i) => String(i.id) !== row.dataset.id);
      save(); render();
    });
    $('#tdClearDone', root).addEventListener('click', () => {
      const n = items.filter((i) => i.done).length;
      if (!n) { ctx.toast('没有已完成的任务'); return; }
      items = items.filter((i) => !i.done); save(); render(); ctx.toast('已清除 ' + n + ' 项已完成任务');
    });
    $('#tdCopy', root).addEventListener('click', () => {
      if (!items.length) { ctx.toast('清单是空的'); return; }
      ctx.copy(items.map((i) => `${i.done ? '[x]' : '[ ]'} ${i.text}（${PRIO_TXT[i.prio]}）`).join('\n'), '待办清单已复制');
    });
    render();
  };

  /* ---------- 世界时钟 ---------- */
  BT.worldclock = function (root, ctx) {
    const CITIES = [
      ['北京 / 厦门', 'Asia/Shanghai', 'CN'], ['香港', 'Asia/Hong_Kong', 'CN'], ['台北', 'Asia/Taipei', 'CN'], ['东京', 'Asia/Tokyo', 'JP'], ['首尔', 'Asia/Seoul', 'KR'], ['新加坡', 'Asia/Singapore', 'SG'], ['曼谷', 'Asia/Bangkok', 'TH'], ['孟买', 'Asia/Kolkata', 'IN'], ['迪拜', 'Asia/Dubai', 'AE'],
      ['莫斯科', 'Europe/Moscow', 'RU'], ['柏林', 'Europe/Berlin', 'DE'], ['巴黎', 'Europe/Paris', 'FR'], ['伦敦', 'Europe/London', 'GB'], ['纽约', 'America/New_York', 'US'], ['芝加哥', 'America/Chicago', 'US'], ['丹佛', 'America/Denver', 'US'], ['洛杉矶', 'America/Los_Angeles', 'US'], ['温哥华', 'America/Vancouver', 'CA'], ['多伦多', 'America/Toronto', 'CA'], ['圣保罗', 'America/Sao_Paulo', 'BR'],
      ['开罗', 'Africa/Cairo', 'EG'], ['约翰内斯堡', 'Africa/Johannesburg', 'ZA'], ['悉尼', 'Australia/Sydney', 'AU'], ['奥克兰', 'Pacific/Auckland', 'NZ'], ['火奴鲁鲁', 'Pacific/Honolulu', 'US'],
    ];
    const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
    root.innerHTML = `
      <div class="panel">
        <div class="panel-row">
          <div class="field grow"><label class="field-label" for="wclFilter">筛选城市 <span>输入城市名或时区</span></label><input class="input" id="wclFilter" type="search" placeholder="例如：东京、Europe、纽约" autocomplete="off"></div>
          <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="wclCopy">复制全部时间</button></div>
        </div>
        <div class="stat-tiles" id="wclLocal"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">WORLD CLOCKS</span><span class="hint" id="wclMeta"></span></div>
          <div id="wclTable"></div>
        </div>
        <p class="hint">时区数据来自浏览器内置的 IANA 时区数据库，自动处理夏令时；「时差」以当前设备本地时间为基准。</p>
      </div>`;
    const filterEl = $('#wclFilter', root), localEl = $('#wclLocal', root), table = $('#wclTable', root), meta = $('#wclMeta', root);
    let lastCopy = '';
    function partsIn(date, zone) {
      const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short', hour12: false });
      const p = {};
      fmt.formatToParts(date).forEach((x) => { p[x.type] = x.value; });
      if (p.hour === '24') p.hour = '00';
      return p;
    }
    function offsetMinutes(date, zone) {
      const p = partsIn(date, zone);
      const asUTC = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
      return Math.round((asUTC - Math.floor(date.getTime() / 1000) * 1000) / 60000);
    }
    const WD = { Mon: '周一', Tue: '周二', Wed: '周三', Thu: '周四', Fri: '周五', Sat: '周六', Sun: '周日' };
    function render() {
      const now = new Date();
      const q = filterEl.value.trim().toLowerCase();
      const localP = partsIn(now, localZone);
      const localOff = offsetMinutes(now, localZone);
      localEl.innerHTML = K.statTiles([
        ['本地时间', localP.hour + ':' + localP.minute + ':' + localP.second, localP.year + '-' + localP.month + '-' + localP.day + ' ' + (WD[localP.weekday] || localP.weekday)],
        ['本地时区', localZone, 'IANA Time Zone'],
        ['UTC 偏移', 'UTC' + (localOff >= 0 ? '+' : '-') + Math.floor(Math.abs(localOff) / 60) + (Math.abs(localOff) % 60 ? ':' + pad2(Math.abs(localOff) % 60) : ''), '自动适应夏令时'],
        ['城市数量', String(CITIES.length), '可在下方筛选'],
      ], 0);
      const list = CITIES.filter((c) => !q || (c[0] + ' ' + c[1]).toLowerCase().indexOf(q) >= 0);
      meta.textContent = '显示 ' + list.length + ' / ' + CITIES.length + ' 个城市';
      const rows = list.map((c) => {
        const p = partsIn(now, c[1]);
        const off = offsetMinutes(now, c[1]);
        const diff = (off - localOff) / 60;
        const diffTxt = diff === 0 ? '与本地相同' : (diff > 0 ? '+' : '') + (Number.isInteger(diff) ? diff : diff.toFixed(1)) + ' 小时';
        const hh = Number(p.hour);
        const isDay = hh >= 6 && hh < 18;
        return `<tr><td><strong>${esc(c[0])}</strong> <span class="mono hint">${esc(c[1])}</span></td><td class="mono wcl-time">${p.hour}:${p.minute}<span class="hint">:${p.second}</span></td><td>${p.month}-${p.day} ${WD[p.weekday] || p.weekday}</td><td class="mono">${diffTxt}</td><td><span class="badge${isDay ? ' badge-acid' : ''}">${isDay ? '白天' : '夜晚'}</span></td></tr>`;
      }).join('');
      table.innerHTML = list.length ? K.table(['城市 / 时区', '当地时间', '日期', '相对本地', '昼夜'], rows) : '<div class="empty-state"><strong>没有匹配的城市</strong><span>换个城市名或时区关键词试试。</span></div>';
      lastCopy = list.map((c) => { const p = partsIn(now, c[1]); return `${c[0]}\t${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`; }).join('\n');
    }
    filterEl.addEventListener('input', K.debounce(render, 100));
    $('#wclCopy', root).addEventListener('click', () => ctx.copy(lastCopy || '暂无时间数据', '世界时间已复制'));
    render();
    const timer = setInterval(() => { if (!document.body.contains(root)) { clearInterval(timer); return; } render(); }, 1000);
  };

  /* ---------- 抛硬币 ---------- */
  BT.coin = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="panel-actions center-actions">
          <button class="btn btn-primary" type="button" id="cnFlip">抛一次硬币</button>
          <button class="btn btn-outline" type="button" id="cnTen">连续抛 10 次</button>
          <button class="btn btn-outline" type="button" id="cnBest">三局两胜</button>
          <button class="btn btn-ghost btn-sm" type="button" id="cnReset">重置统计</button>
        </div>
        <div class="coin-stage" id="cnStage"><div class="coin-face coin-idle">?</div></div>
        <div class="coin-result" id="cnResult">点击上方按钮开始</div>
        <div class="stat-tiles" id="cnStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">最近 30 次轨迹</span><span class="hint" id="cnMeta">正面 = H · 反面 = T</span></div>
          <div class="coin-tape" id="cnTape"></div>
        </div>
        <p class="hint">使用 <code>crypto.getRandomValues</code> 生成公平随机结果；长期统计会趋近 50% / 50%，但每一次抛掷都相互独立。</p>
      </div>`;
    const stage = $('#cnStage', root), resultEl = $('#cnResult', root), stats = $('#cnStats', root), tape = $('#cnTape', root);
    let seq = [], heads = 0, tails = 0, streak = 0, streakFace = '', flipping = false;
    function flipOne() { const buf = new Uint8Array(1); crypto.getRandomValues(buf); return buf[0] & 1 ? 1 : 0; }
    function paint(face, label) {
      stage.innerHTML = `<div class="coin-face${face === 1 ? ' is-head' : face === 0 ? ' is-tail' : ''}">${face === 1 ? '正' : face === 0 ? '反' : '?'}</div>`;
      if (label) resultEl.textContent = label;
    }
    function record(n) {
      for (let i = 0; i < n; i++) {
        const v = flipOne() ? 1 : 0;
        seq.push(v);
        if (v === 1) heads++; else tails++;
        const faceName = v === 1 ? '正' : '反';
        if (streakFace === faceName) streak++; else { streakFace = faceName; streak = 1; }
      }
      if (seq.length > 200) seq = seq.slice(-200);
    }
    function renderTape() {
      tape.innerHTML = seq.slice(-30).map((v) => `<span class="coin-chip ${v === 1 ? 'is-head' : 'is-tail'}">${v === 1 ? 'H' : 'T'}</span>`).join('') || '<span class="hint">还没有记录</span>';
    }
    function renderStats() {
      const total = heads + tails;
      stats.innerHTML = K.statTiles([
        ['总次数', String(total), '本次会话'],
        ['正面', heads + ' 次', total ? ((heads / total) * 100).toFixed(1) + '%' : '0%'],
        ['反面', tails + ' 次', total ? ((tails / total) * 100).toFixed(1) + '%' : '0%'],
        ['当前连出', streak ? streakFace + ' × ' + streak : '—', '连续相同结果'],
      ], 0);
      $('#cnMeta', root).textContent = '正面 = H · 反面 = T · 共 ' + total + ' 次';
    }
    function single(animate) {
      if (flipping) return; flipping = true;
      const v = flipOne();
      stage.innerHTML = '<div class="coin-face coin-flipping">…</div>';
      resultEl.textContent = '抛掷中…';
      setTimeout(() => {
        if (!document.body.contains(root)) return;
        flipping = false; recordOne(v);
        paint(v, v === 1 ? '结果：正面（H）' : '结果：反面（T）');
        renderStats(); renderTape();
      }, animate ? 320 : 0);
    }
    function recordOne(v) {
      seq.push(v); if (v === 1) heads++; else tails++;
      const n = v === 1 ? '正' : '反';
      if (streakFace === n) streak++; else { streakFace = n; streak = 1; }
      if (seq.length > 200) seq = seq.slice(-200);
    }
    $('#cnFlip', root).addEventListener('click', () => single(true));
    $('#cnTen', root).addEventListener('click', () => {
      if (flipping) return; flipping = true;
      stage.innerHTML = '<div class="coin-face coin-flipping">×10</div>'; resultEl.textContent = '连续抛掷 10 次…';
      setTimeout(() => {
        if (!document.body.contains(root)) return;
        const arr = [];
        for (let i = 0; i < 10; i++) { const v = flipOne(); arr.push(v); recordOne(v); }
        const h = arr.filter((x) => x === 1).length;
        flipping = false;
        paint(arr[9], '10 次结果：正面 ' + h + ' 次 · 反面 ' + (10 - h) + ' 次（' + arr.map((x) => x ? 'H' : 'T').join(' ') + '）');
        renderStats(); renderTape();
      }, 360);
    });
    $('#cnBest', root).addEventListener('click', () => {
      if (flipping) return; flipping = true;
      stage.innerHTML = '<div class="coin-face coin-flipping">BO3</div>'; resultEl.textContent = '三局两胜进行中…';
      setTimeout(() => {
        if (!document.body.contains(root)) return;
        const rounds = [];
        let h = 0, t = 0;
        while (h < 2 && t < 2) { const v = flipOne(); rounds.push(v); recordOne(v); if (v === 1) h++; else t++; }
        flipping = false;
        paint(rounds[rounds.length - 1], `三局两胜：${h > t ? '正面' : '反面'}胜（${rounds.map((x) => x ? 'H' : 'T').join(' ')}）`);
        renderStats(); renderTape();
      }, 380);
    });
    $('#cnReset', root).addEventListener('click', () => {
      seq = []; heads = 0; tails = 0; streak = 0; streakFace = ''; flipping = false;
      paint(null, '点击上方按钮开始'); renderStats(); renderTape();
    });
    renderStats(); renderTape();
  };

  /* ---------- 随机选择器 ---------- */
  BT.picker = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field">
          <label class="field-label" for="pkIn">候选列表 <span>每行一个选项，自动忽略空行</span></label>
          <textarea class="textarea" id="pkIn" style="min-height:160px" spellcheck="false">海底捞火锅
沙县小吃
兰州拉面
轻食沙拉
日式咖喱
煲仔饭
麦当劳
自己做饭</textarea>
        </div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="pkCount">抽取个数</label><input class="input input-sm input-num" id="pkCount" type="number" min="1" max="50" value="1"></div>
          <label class="switch" for="pkUnique"><input type="checkbox" id="pkUnique" checked><span class="switch-track" aria-hidden="true"></span><span>结果不重复</span></label>
          <label class="switch" for="pkShuffle"><input type="checkbox" id="pkShuffle"><span class="switch-track" aria-hidden="true"></span><span>同时给出完整随机排序</span></label>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="pkRun">帮我选一个</button>
          <button class="btn btn-outline btn-sm" type="button" id="pkCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="pkResetStat">重置抽取统计</button>
        </div>
        <div class="picker-stage" id="pkStage"><div class="picker-idle">准备好了吗？点击「帮我选一个」</div></div>
        <div class="stat-tiles" id="pkStats"></div>
        <div class="result-box" id="pkOrderBox" hidden><div class="result-head"><span class="result-title">完整随机排序</span></div><ol class="picker-order" id="pkOrder"></ol></div>
        <p class="hint">抽取基于 <code>crypto.getRandomValues</code> 的 Fisher–Yates 洗牌，每条候选被选中的概率完全相等。</p>
      </div>`;
    const input = $('#pkIn', root), stage = $('#pkStage', root), stats = $('#pkStats', root), orderBox = $('#pkOrderBox', root), orderEl = $('#pkOrder', root);
    let lastText = '', pickedCount = {}, history = [], busy = false;
    function options() { return input.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean); }
    function secureInt(max) {
      const limit = Math.floor(0x100000000 / max) * max;
      const buf = new Uint32Array(1);
      let v; do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= limit);
      return v % max;
    }
    function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = secureInt(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function run() {
      const opts = options();
      if (!opts.length) { ctx.toast('至少输入一个候选项'); input.focus(); return; }
      if (busy) return; busy = true;
      const n = Math.max(1, Math.min(50, parseInt($('#pkCount', root).value, 10) || 1));
      const unique = $('#pkUnique', root).checked;
      const wantOrder = $('#pkShuffle', root).checked;
      const pool = unique ? shuffle(opts).slice(0, Math.min(n, opts.length)) : (() => { const arr = []; for (let i = 0; i < n; i++) arr.push(opts[secureInt(opts.length)]); return arr; })();
      stage.innerHTML = '<div class="picker-rolling">抽取中…</div>';
      let ticks = 0;
      const roll = setInterval(() => {
        if (!document.body.contains(root)) { clearInterval(roll); busy = false; return; }
        stage.innerHTML = `<div class="picker-rolling">${esc(opts[secureInt(opts.length)])}</div>`;
        if (++ticks >= 9) {
          clearInterval(roll); busy = false;
          stage.innerHTML = `<div class="picker-winners">${pool.map((p, i) => `<div class="picker-win${pool.length === 1 ? ' is-main' : ''}"><span class="picker-win-no">${pool.length > 1 ? '#' + (i + 1) : 'WINNER'}</span><strong>${esc(p)}</strong></div>`).join('')}</div>`;
          pool.forEach((p) => { pickedCount[p] = (pickedCount[p] || 0) + 1; });
          history.unshift(pool.join('、')); if (history.length > 6) history.pop();
          lastText = pool.join(' · ');
          const uniqueCount = Object.keys(pickedCount).length;
          const top = Object.keys(pickedCount).sort((a, b) => pickedCount[b] - pickedCount[a])[0];
          stats.innerHTML = K.statTiles([
            ['候选数量', String(opts.length), '忽略空行后'],
            ['本次抽取', String(pool.length), unique ? '不重复抽取' : '可重复抽取'],
            ['累计次数', String(Object.values(pickedCount).reduce((a, b) => a + b, 0)), '本次会话'],
            ['最高频', top ? top : '—', top ? '被抽中 ' + pickedCount[top] + ' 次' : '暂无'],
          ], 0);
          if (wantOrder) { orderBox.hidden = false; orderEl.innerHTML = shuffle(opts).map((o) => `<li>${esc(o)}</li>`).join(''); }
          else { orderBox.hidden = true; orderEl.innerHTML = ''; }
        }
      }, 55);
    }
    $('#pkRun', root).addEventListener('click', run);
    $('#pkCopy', root).addEventListener('click', () => ctx.copy(lastText || '还没有抽取结果', lastText ? '抽取结果已复制' : '还没有可复制的结果'));
    $('#pkResetStat', root).addEventListener('click', () => { pickedCount = {}; history = []; lastText = ''; stats.innerHTML = ''; stage.innerHTML = '<div class="picker-idle">统计已重置，点击「帮我选一个」重新开始</div>'; orderBox.hidden = true; ctx.toast('抽取统计已重置'); });
  };

  /* ---------- 睡眠周期计算 ---------- */
  BT.sleep = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="panel-row">
          <div class="seg" id="slModes"><button class="is-active" type="button" data-sl="wake">按起床时间算入睡</button><button type="button" data-sl="sleep">按入睡时间算起床</button></div>
          <div class="panel-actions"><button class="btn btn-ghost btn-sm" type="button" id="slCopy">复制建议</button></div>
        </div>
        <div class="form-row">
          <div class="field field-narrow"><label class="field-label" for="slTime" id="slTimeLabel">计划起床时间</label><input class="input input-mono" id="slTime" type="time" value="07:00"></div>
          <div class="field field-narrow"><label class="field-label" for="slBuffer">入睡缓冲（分钟）<span>躺下到睡着的时间</span></label><input class="input input-num" id="slBuffer" type="number" min="0" max="60" value="15"></div>
          <div class="field grow"><label class="field-label" for="slNote">场景备注 <span>可选，仅本地显示</span></label><input class="input" id="slNote" type="text" value="工作日作息" maxlength="30"></div>
        </div>
        <div class="stat-tiles" id="slStats"></div>
        <div class="sleep-grid" id="slCards"></div>
        <div class="alert alert-info" id="slTip"><strong>睡眠周期小知识：</strong>一个完整睡眠周期约 90 分钟，包含浅睡、深睡与快速眼动期。成年人通常需要 4–6 个周期（约 6–9 小时）。在周期结束时醒来，通常比在深睡中被闹钟打断更清醒。</div>
      </div>`;
    const timeEl = $('#slTime', root), bufferEl = $('#slBuffer', root), noteEl = $('#slNote', root), cards = $('#slCards', root), stats = $('#slStats', root), labelEl = $('#slTimeLabel', root), tip = $('#slTip', root);
    let mode = 'wake';
    function parseHM(v) { const m = /^(\d{1,2}):(\d{2})$/.exec(v || ''); if (!m) return null; return Number(m[1]) * 60 + Number(m[2]); }
    function fmtHM(mins) { mins = ((mins % 1440) + 1440) % 1440; const h = Math.floor(mins / 60), m = mins % 60; const ap = h < 6 || h >= 22 ? '深夜' : h < 12 ? '上午' : h < 18 ? '下午' : '晚上'; return `${pad2(h)}:${pad2(m)}`; }
    function dayTag(base, target) { if (target < base) return '前一天'; if (target >= base + 1440) return '后一天'; return '当天'; }
    function run() {
      const mins = parseHM(timeEl.value);
      if (mins == null) { cards.innerHTML = '<div class="empty-state"><strong>请选择时间</strong><span>输入有效的时间后自动计算。</span></div>'; return; }
      const buffer = Math.max(0, Math.min(60, parseInt(bufferEl.value, 10) || 0));
      const cycles = [6, 5, 4, 3];
      const base = new Date();
      cards.innerHTML = cycles.map((c) => {
        const sleepMin = c * 90;
        let anchor;
        if (mode === 'wake') {
          anchor = (mins - sleepMin - buffer + 2880) % 1440;
          const bed = new Date(base); bed.setHours(mins, 0, 0, 0); bed.setDate(bed.getDate() - Math.floor((sleepMin + buffer) / 1440) - (mins - sleepMin - buffer < 0 ? 1 : 0));
        } else {
          anchor = (mins + sleepMin + buffer) % 1440;
        }
        const rel = mode === 'wake' ? (anchor > mins ? '前一天的入睡时间' : '当天入睡时间') : (anchor < mins ? '次日醒来时间' : '当天醒来时间');
        const totalH = (sleepMin / 60).toFixed(1);
        const badge = c === 5 ? '<span class="badge badge-acid">推荐</span>' : c === 6 ? '<span class="badge badge-acid">充足</span>' : c === 4 ? '<span class="badge">最少</span>' : '<span class="badge">偏少</span>';
        return `<div class="sleep-card${c === 5 ? ' is-best' : ''}"><div class="sleep-card-head"><span>${c} 个周期</span>${badge}</div><div class="sleep-time">${fmtHM(anchor)}</div><div class="sleep-desc">${mode === 'wake' ? '建议入睡' : '建议起床'}（${rel}）</div><div class="sleep-meta">纯睡眠 ${totalH} 小时 · 含 ${buffer} 分钟缓冲</div></div>`;
      }).join('');
      const best = mode === 'wake' ? (mins - 5 * 90 - buffer + 2880) % 1440 : (mins + 5 * 90 + buffer) % 1440;
      stats.innerHTML = K.statTiles([
        ['模式', mode === 'wake' ? '倒推入睡' : '顺推起床', mode === 'wake' ? '固定起床时间' : '固定上床时间'],
        ['基准时间', timeEl.value, noteEl.value.trim() || '未填写备注'],
        ['推荐时间', fmtHM(best), '5 个周期 · 7.5 小时'],
        ['入睡缓冲', buffer + ' 分钟', '计入总卧床时间'],
      ], 2);
      tip.innerHTML = mode === 'wake'
        ? '<strong>怎么用：</strong>把闹钟设在固定起床时间，从推荐列表里挑一个最接近你作息的入睡时间。如果常常躺下很久才睡着，可以适当增加缓冲分钟数。'
        : '<strong>怎么用：</strong>按计划上床时间，结合 90 分钟一个周期和入睡缓冲，选择最合适的起床时间；周末与工作日尽量保持相近节奏。';
    }
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-sl]') : null;
      if (!b) return;
      mode = b.dataset.sl;
      $$('[data-sl]', root).forEach((x) => x.classList.toggle('is-active', x === b));
      labelEl.textContent = mode === 'wake' ? '计划起床时间' : '计划入睡时间';
      timeEl.value = mode === 'wake' ? '07:00' : '23:30';
      run();
    });
    [timeEl, bufferEl, noteEl].forEach((el) => el.addEventListener('input', K.debounce(run, 100)));
    timeEl.addEventListener('change', run);
    $('#slCopy', root).addEventListener('click', () => {
      const mins = parseHM(timeEl.value);
      if (mins == null) { ctx.toast('请先设置时间'); return; }
      const buffer = Math.max(0, Math.min(60, parseInt(bufferEl.value, 10) || 0));
      const lines = [mode === 'wake' ? `计划起床 ${fmtHM(mins)}（${noteEl.value.trim() || '睡眠计划'}）` : `计划入睡 ${fmtHM(mins)}（${noteEl.value.trim() || '睡眠计划'}）`];
      [6, 5, 4, 3].forEach((c) => { const t = mode === 'wake' ? (mins - c * 90 - buffer + 2880) % 1440 : (mins + c * 90 + buffer) % 1440; lines.push(`${c} 个周期：${fmtHM(t)} ${mode === 'wake' ? '入睡' : '起床'}（纯睡 ${(c * 1.5).toFixed(1)}h）`); });
      ctx.copy(lines.join('\n'), '睡眠建议已复制');
    });
    run();
  };
})();
/* ==========================================================================
   cfi.ccwu.cc — v2.1 Daily Box additions (pomodoro, calendar, breath, habit)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc, pad2 = K.pad2;

  /* ---------- Pomodoro timer ---------- */
  BT.pomodoro = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="pomoFocus">专注时长（分钟）</label><input class="input input-sm input-mono input-num" id="pomoFocus" type="number" min="1" max="120" value="25"></div>
          <div class="field opt-field"><label class="field-label" for="pomoBreak">休息时长（分钟）</label><input class="input input-sm input-mono input-num" id="pomoBreak" type="number" min="1" max="60" value="5"></div>
          <label class="switch" for="pomoAuto"><input type="checkbox" id="pomoAuto" checked><span class="switch-track" aria-hidden="true"></span><span>自动开始下一阶段</span></label>
          <label class="switch" for="pomoSound"><input type="checkbox" id="pomoSound" checked><span class="switch-track" aria-hidden="true"></span><span>阶段结束提示音</span></label>
        </div>
        <div class="stopwatch-face pomo-face" id="pomoFace">
          <span class="badge badge-acid" id="pomoMode">专注</span>
          <div class="stopwatch-time" id="pomoMain">25:00</div>
          <div class="stopwatch-sub" id="pomoSub">准备开始 · 专注 25 分钟，休息 5 分钟</div>
        </div>
        <div class="prog pomo-prog"><i id="pomoBar" style="width:0%"></i></div>
        <div class="panel-actions center-actions">
          <button class="btn btn-primary" type="button" id="pomoToggle">开始专注</button>
          <button class="btn btn-outline" type="button" id="pomoSkip">跳过本阶段</button>
          <button class="btn btn-ghost" type="button" id="pomoReset">重置</button>
        </div>
        <div class="stat-tiles" id="pomoStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">本次记录</span><span class="hint" id="pomoLogMeta">还没有完成的阶段</span></div>
          <div id="pomoLog"></div>
        </div>
        <div class="alert alert-info">番茄工作法：专注一个时段后短暂休息，帮助维持注意力。切换标签页或锁屏时计时基于系统时间戳继续推进，不会因为浏览器定时器节流而变慢；但页面刷新或关闭会丢失当前进度。提示音使用浏览器 WebAudio 合成，不会请求任何外部文件。</div>
      </div>`;
    const focusEl = $('#pomoFocus', root), breakEl = $('#pomoBreak', root), autoEl = $('#pomoAuto', root), soundEl = $('#pomoSound', root), mainEl = $('#pomoMain', root), subEl = $('#pomoSub', root), modeEl = $('#pomoMode', root), faceEl = $('#pomoFace', root), barEl = $('#pomoBar', root), toggleEl = $('#pomoToggle', root), skipEl = $('#pomoSkip', root), resetEl = $('#pomoReset', root), statsEl = $('#pomoStats', root), logEl = $('#pomoLog', root), logMeta = $('#pomoLogMeta', root);
    let mode = 'focus', running = false, remaining = 25 * 60, total = 25 * 60, endAt = 0, rounds = 0, focusDoneMin = 0, phaseCount = 0, log = [], timer = 0, audio = null;
    function readSettings(silent) {
      let f = Math.round(K.num(focusEl.value, 25)); if (!(f >= 1)) f = 1; if (f > 120) f = 120;
      let b = Math.round(K.num(breakEl.value, 5)); if (!(b >= 1)) b = 1; if (b > 60) b = 60;
      if (!silent) { focusEl.value = String(f); breakEl.value = String(b); }
      return { f, b };
    }
    function fmt(sec) { sec = Math.max(0, Math.round(sec)); return pad2(Math.floor(sec / 60)) + ':' + pad2(sec % 60); }
    function beep() {
      if (!soundEl.checked) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audio = audio || new AC();
        if (audio.state === 'suspended') audio.resume();
        const now = audio.currentTime;
        [0, 0.18, 0.36].forEach((off, i) => {
          const osc = audio.createOscillator(), gain = audio.createGain();
          osc.type = 'sine'; osc.frequency.value = i === 2 ? 880 : 660;
          gain.gain.setValueAtTime(0.0001, now + off);
          gain.gain.exponentialRampToValueAtTime(0.12, now + off + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.15);
          osc.connect(gain); gain.connect(audio.destination);
          osc.start(now + off); osc.stop(now + off + 0.16);
        });
      } catch (e) { /* ignore */ }
    }
    function paint() {
      const sec = running ? Math.max(0, (endAt - Date.now()) / 1000) : remaining;
      mainEl.textContent = fmt(sec);
      const pct = total > 0 ? Math.min(100, Math.max(0, (1 - sec / total) * 100)) : 0;
      barEl.style.width = pct.toFixed(1) + '%';
      modeEl.textContent = mode === 'focus' ? '专注' : '休息';
      modeEl.className = 'badge ' + (mode === 'focus' ? 'badge-acid' : '');
      faceEl.classList.toggle('is-break', mode === 'break');
      const { f, b } = readSettings(true);
      if (running) subEl.textContent = mode === 'focus' ? `专注中… 已完成 ${rounds} 轮，按「暂停」可暂时停下` : '休息中… 起身活动一下，喝口水';
      else subEl.textContent = mode === 'focus' ? (remaining < total ? `已暂停 · 剩余 ${fmt(remaining)} · 专注 ${f} 分钟` : `准备开始 · 专注 ${f} 分钟，休息 ${b} 分钟`) : `休息已暂停 · 剩余 ${fmt(remaining)}`;
      toggleEl.textContent = running ? '暂停' : (mode === 'focus' ? (remaining < total ? '继续专注' : '开始专注') : (remaining < total ? '继续休息' : '开始休息'));
      toggleEl.classList.toggle('btn-primary', !running); toggleEl.classList.toggle('btn-outline', running);
      statsEl.innerHTML = K.statTiles([
        ['完成专注', rounds + ' 轮', focusDoneMin + ' 分钟'],
        ['当前阶段', mode === 'focus' ? '专注' : '休息', running ? '进行中' : (remaining < total ? '已暂停' : '待开始')],
        ['阶段进度', pct.toFixed(0) + '%', fmt(sec) + ' / ' + fmt(total)],
        ['番茄配置', `${f} / ${b}`, '专注 / 休息（分钟）'],
      ], 0);
      const recent = log.slice(-8).reverse();
      logMeta.textContent = log.length ? `共 ${log.length} 条，显示最近 ${recent.length} 条` : '还没有完成的阶段';
      logEl.innerHTML = recent.length ? K.table(['时间', '类型', '时长', '结果'], recent.map((l) => `<tr><td class="mono">${esc(l.time)}</td><td>${l.mode === 'focus' ? '<span class="badge badge-acid">专注</span>' : '<span class="badge">休息</span>'}</td><td class="mono">${l.min} 分钟</td><td>${esc(l.result)}</td></tr>`).join(''), '') : '<div class="empty-state"><strong>还没有记录</strong><span>点击「开始专注」，完成一个阶段后会记录在这里。</span></div>';
    }
    function clearTimer() { if (timer) { clearInterval(timer); timer = 0; } }
    function startTick() {
      clearTimer();
      timer = setInterval(() => {
        if (!document.body.contains(root)) { clearTimer(); return; }
        if (!running) return;
        const left = (endAt - Date.now()) / 1000;
        if (left <= 0.05) { finishPhase(true); return; }
        paint();
      }, 250);
    }
    function beepTime() { const d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()); }
    function finishPhase(complete) {
      clearTimer();
      running = false;
      const mins = Math.round(total / 60);
      if (complete) {
        log.push({ time: beepTime(), mode, min: mins, result: '完成' });
        if (mode === 'focus') { rounds++; focusDoneMin += mins; }
        beep();
      } else {
        log.push({ time: beepTime(), mode, min: mins, result: '跳过' });
      }
      const { f, b } = readSettings();
      if (complete) {
        mode = mode === 'focus' ? 'break' : 'focus';
        total = remaining = (mode === 'focus' ? f : b) * 60;
        if (autoEl.checked) { phaseCount++; startPhase(); return; }
      } else {
        const { f: nf, b: nb } = readSettings();
        mode = mode === 'focus' ? 'break' : 'focus';
        total = remaining = (mode === 'focus' ? nf : nb) * 60;
      }
      paint();
    }
    function startPhase() {
      const { f, b } = readSettings();
      if (!total) total = (mode === 'focus' ? f : b) * 60;
      remaining = remaining > 0 ? remaining : total;
      endAt = Date.now() + remaining * 1000;
      running = true;
      startTick();
      paint();
    }
    function toggle() { if (running) { remaining = Math.max(0, (endAt - Date.now()) / 1000); running = false; clearTimer(); paint(); } else startPhase(); }
    function resetAll() {
      clearTimer(); running = false; mode = 'focus'; rounds = 0; focusDoneMin = 0; log = [];
      const { f } = readSettings(); total = remaining = f * 60; paint();
    }
    toggleEl.addEventListener('click', toggle);
    skipEl.addEventListener('click', () => { if (!running && mode === 'focus' && remaining === total) { ctx.toast('还没有开始，无需跳过'); return; } finishPhase(false); });
    resetEl.addEventListener('click', resetAll);
    [focusEl, breakEl].forEach((el) => el.addEventListener('change', () => {
      const { f, b } = readSettings();
      if (!running && remaining === total) total = remaining = (mode === 'focus' ? f : b) * 60;
      paint();
    }));
    autoEl.addEventListener('change', paint);
    soundEl.addEventListener('change', paint);
    paint();
  };

  /* ---------- Calendar ---------- */
  BT.calendar = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="cal-toolbar">
          <div class="cal-nav">
            <button class="btn btn-ghost btn-sm" type="button" id="calPrev" aria-label="上个月">← 上月</button>
            <button class="btn btn-outline btn-sm" type="button" id="calToday">回到今天</button>
            <button class="btn btn-ghost btn-sm" type="button" id="calNext" aria-label="下个月">下月 →</button>
          </div>
          <div class="field cal-jump"><label class="field-label" for="calMonth">跳转到月份</label><input class="input input-mono input-sm" id="calMonth" type="month"></div>
        </div>
        <div class="cal-title-row"><h2 class="cal-title" id="calTitle">—</h2><span class="badge" id="calSub">—</span></div>
        <div class="cal-grid-wrap"><div class="cal-grid" id="calGrid"></div></div>
        <div class="alert alert-info" id="calHint" hidden></div>
        <div class="stat-tiles" id="calStats"></div>
        <div class="result-box"><div class="result-head"><span class="result-title">选中日期详情</span><button class="btn btn-ghost btn-xs" type="button" id="calCopy">复制日期</button></div><div id="calDetail"></div></div>
        <div class="alert alert-info">日历以周一为一周的开始，并显示 ISO 8601 周数（周一开始，含当年第一个周四的那周为第 1 周）。点击任意日期可查看它是星期几、年内第几天、所在季度、距离今天的天数以及当天 0 点与 24 点的本地时间戳。所有日期计算基于浏览器本地时区（当前为 ${esc(Intl.DateTimeFormat().resolvedOptions().timeZone || '本地时区')}）。</div>
      </div>`;
    const titleEl = $('#calTitle', root), subEl = $('#calSub', root), gridEl = $('#calGrid', root), monthEl = $('#calMonth', root), statsEl = $('#calStats', root), detailEl = $('#calDetail', root), hintEl = $('#calHint', root);
    const WD = ['一', '二', '三', '四', '五', '六', '日'];
    const MONTHS = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
    function ymd(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
    function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
    function isoWeek(d) {
      const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
      const day = t.getUTCDay() || 7;
      t.setUTCDate(t.getUTCDate() + 4 - day);
      const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
      return Math.ceil((((t - y0) / 86400000) + 1) / 7);
    }
    const today = startOfDay(new Date());
    let viewY = today.getFullYear(), viewM = today.getMonth(), selected = new Date(today);
    let copyText = '';
    function paint() {
      titleEl.textContent = `${viewY} 年 ${MONTHS[viewM]}`;
      monthEl.value = `${viewY}-${pad2(viewM + 1)}`;
      const first = new Date(viewY, viewM, 1);
      const offset = (first.getDay() + 6) % 7;
      const gridStart = new Date(viewY, viewM, 1 - offset);
      const daysInMonth = new Date(viewY, viewM + 1, 0).getDate();
      const rows = [];
      rows.push(`<div class="cal-head cal-wk">周</div>` + WD.map((w, i) => `<div class="cal-head${i >= 5 ? ' is-weekend' : ''}">周${w}</div>`).join(''));
      for (let r = 0; r < 6; r++) {
        const rowStart = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + r * 7);
        const wk = isoWeek(new Date(rowStart.getFullYear(), rowStart.getMonth(), rowStart.getDate() + 3));
        rows.push(`<div class="cal-wk">${wk}</div>`);
        for (let c = 0; c < 7; c++) {
          const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + r * 7 + c);
          const cls = ['cal-cell'];
          if (d.getMonth() !== viewM) cls.push('is-other');
          if (d.getDay() === 0 || d.getDay() === 6) cls.push('is-weekend');
          if (d.getTime() === today.getTime()) cls.push('is-today');
          if (d.getTime() === selected.getTime()) cls.push('is-selected');
          rows.push(`<button type="button" class="${cls.join(' ')}" data-cal="${ymd(d)}" aria-label="${ymd(d)}"><span class="cal-day">${d.getDate()}</span>${d.getTime() === today.getTime() ? '<span class="cal-today-dot"></span>' : ''}</button>`);
        }
      }
      gridEl.innerHTML = rows.join('');
      subEl.textContent = `${viewY} 年 · 共 ${daysInMonth} 天 · 第 ${isoWeek(first)} 周起`;
      const sel = selected;
      const dayOfYear = Math.floor((startOfDay(sel) - new Date(sel.getFullYear(), 0, 1)) / 86400000) + 1;
      const daysInYear = ((sel.getFullYear() % 4 === 0 && sel.getFullYear() % 100 !== 0) || sel.getFullYear() % 400 === 0) ? 366 : 365;
      const diffToday = Math.round((startOfDay(sel) - today) / 86400000);
      const wdName = '星期' + '日一二三四五六'[sel.getDay()].replace('星期', '');
      const wdFull = '星期' + '日一二三四五六'[sel.getDay()];
      const quarter = Math.floor(sel.getMonth() / 3) + 1;
      const startDay = new Date(sel.getFullYear(), sel.getMonth(), 1);
      const monthDays = new Date(sel.getFullYear(), sel.getMonth() + 1, 0).getDate();
      const dayStart = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate(), 0, 0, 0, 0);
      const dayEnd = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() + 1, 0, 0, 0, 0);
      const rel = diffToday === 0 ? '今天' : diffToday > 0 ? `${diffToday} 天后` : `${-diffToday} 天前`;
      statsEl.innerHTML = K.statTiles([
        ['选中日期', ymd(sel), wdFull],
        ['年内第几天', dayOfYear + ' / ' + daysInYear, `第 ${quarter} 季度`],
        ['ISO 周数', '第 ' + isoWeek(sel) + ' 周', '周一开始计算'],
        ['距离今天', diffToday === 0 ? '就是今天' : (diffToday > 0 ? '+' : '') + diffToday + ' 天', rel],
      ], 0);
      detailEl.innerHTML = K.kv([
        ['公历', `${sel.getFullYear()} 年 ${sel.getMonth() + 1} 月 ${sel.getDate()} 日`],
        ['星期', wdFull],
        ['ISO 日期', ymd(sel)],
        ['距离今天', rel],
        ['所在季度', `Q${quarter}`],
        ['本月天数', monthDays + ' 天'],
        ['本月 1 日', '星期' + '日一二三四五六'[startDay.getDay()]],
        ['当年天数 / 闰年', daysInYear + ' 天 · ' + (daysInYear === 366 ? '是闰年' : '平年')],
        ['当天 00:00 时间戳', String(Math.floor(dayStart.getTime() / 1000))],
        ['当天 24:00 时间戳', String(Math.floor(dayEnd.getTime() / 1000))],
      ], true);
      copyText = `${sel.getFullYear()}-${pad2(sel.getMonth() + 1)}-${pad2(sel.getDate())} ${wdFull} · 年内第 ${dayOfYear} 天 · ISO 第 ${isoWeek(sel)} 周`;
    }
    function go(delta) { viewM += delta; if (viewM < 0) { viewM = 11; viewY--; } if (viewM > 11) { viewM = 0; viewY++; } paint(); }
    function setViewDate(d) { viewY = d.getFullYear(); viewM = d.getMonth(); }
    $('#calPrev', root).addEventListener('click', () => go(-1));
    $('#calNext', root).addEventListener('click', () => go(1));
    $('#calToday', root).addEventListener('click', () => { selected = new Date(today); setViewDate(today); paint(); });
    monthEl.addEventListener('change', () => {
      const m = /^(\d{4})-(\d{2})$/.exec(monthEl.value);
      if (!m) return;
      const y = Number(m[1]), mo = Number(m[2]) - 1;
      if (y < 1900 || y > 2200 || mo < 0 || mo > 11) { ctx.toast('请输入 1900–2200 之间的月份'); monthEl.value = `${viewY}-${pad2(viewM + 1)}`; return; }
      viewY = y; viewM = mo; paint();
    });
    gridEl.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-cal]') : null;
      if (!btn) return;
      const [y, m, d] = btn.dataset.cal.split('-').map(Number);
      selected = new Date(y, m - 1, d);
      if (m - 1 !== viewM || y !== viewY) { viewY = y; viewM = m - 1; }
      paint();
    });
    $('#calCopy', root).addEventListener('click', () => { if (copyText) ctx.copy(copyText, '日期信息已复制'); });
    paint();
  };

  /* ---------- Breathing exercise ---------- */
  BT.breath = function (root, ctx) {
    const PATTERNS = {
      '478': { name: '4-7-8 放松呼吸', desc: '吸气 4 秒、屏息 7 秒、缓慢呼气 8 秒，适合睡前或紧张时帮助放松。', phases: [['吸气', 4], ['屏息', 7], ['呼气', 8]] },
      'box': { name: '盒式呼吸 4-4-4-4', desc: '吸气、屏息、呼气、屏息各 4 秒，节奏稳定，适合需要集中注意力时练习。', phases: [['吸气', 4], ['屏息', 4], ['呼气', 4], ['屏息', 4]] },
      '46': { name: '舒缓呼吸 4-6', desc: '吸气 4 秒、呼气 6 秒，让呼气长于吸气，温和地放慢呼吸频率。', phases: [['吸气', 4], ['呼气', 6]] },
      '426': { name: '深度呼吸 4-2-6', desc: '吸气 4 秒、短屏息 2 秒、呼气 6 秒，适合日常快速平复节奏。', phases: [['吸气', 4], ['屏息', 2], ['呼气', 6]] },
    };
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="brPattern">呼吸节拍</label><select class="select select-sm" id="brPattern">${Object.keys(PATTERNS).map((k) => `<option value="${k}"${k === '478' ? ' selected' : ''}>${PATTERNS[k].name}</option>`).join('')}</select></div>
          <div class="field opt-field"><label class="field-label" for="brCycles">目标循环</label><select class="select select-sm" id="brCycles"><option value="4">4 轮</option><option value="6" selected>6 轮</option><option value="8">8 轮</option><option value="0">不限时</option></select></div>
        </div>
        <div class="breath-stage" id="brStage">
          <div class="breath-circle" id="brCircle"><div class="breath-inner"><span class="breath-phase" id="brPhase">准备</span><strong class="breath-count" id="brCount">—</strong><span class="breath-cycle" id="brCycle">0 轮完成</span></div></div>
        </div>
        <div class="prog"><i id="brBar" style="width:0%"></i></div>
        <div class="panel-actions center-actions">
          <button class="btn btn-primary" type="button" id="brToggle">开始练习</button>
          <button class="btn btn-ghost" type="button" id="brReset">重置</button>
        </div>
        <div class="stat-tiles" id="brStats"></div>
        <div class="result-box"><div class="result-head"><span class="result-title">节拍说明</span><span class="hint" id="brMeta">—</span></div><div id="brPhases"></div></div>
        <div class="alert alert-info" id="brDesc">—</div>
        <div class="alert alert-warn">安全提示：呼吸练习仅作日常放松参考，不能替代医疗建议。如出现头晕、胸闷或不适请立即停止，恢复自然呼吸；不要在水中、驾驶或需要保持警觉时练习。</div>
      </div>`;
    const patEl = $('#brPattern', root), cyclesEl = $('#brCycles', root), circle = $('#brCircle', root), phaseEl = $('#brPhase', root), countEl = $('#brCount', root), cycleEl = $('#brCycle', root), barEl = $('#brBar', root), toggleEl = $('#brToggle', root), resetEl = $('#brReset', root), statsEl = $('#brStats', root), phasesEl = $('#brPhases', root), descEl = $('#brDesc', root), metaEl = $('#brMeta', root);
    let running = false, phaseIdx = 0, phaseStart = 0, cyclesDone = 0, timer = 0, paused = true;
    function pattern() { return PATTERNS[patEl.value] || PATTERNS['478']; }
    function totalPhaseSec() { return pattern().phases.reduce((a, p) => a + p[1], 0); }
    function targetCycles() { return Number(cyclesEl.value) || 0; }
    function view(phase, remain, runningNow) {
      const p = pattern();
      const ph = p.phases[phase];
      circle.style.transitionDuration = runningNow ? ph[1] + 's' : '0.4s';
      const kind = ph[0] === '吸气' ? 'in' : ph[0] === '呼气' ? 'out' : 'hold';
      circle.dataset.state = kind;
      phaseEl.textContent = ph[0];
      countEl.textContent = runningNow ? String(Math.max(0, Math.ceil(remain))) : '—';
      cycleEl.textContent = cyclesDone + ' 轮完成';
    }
    function renderPhases() {
      const p = pattern();
      const goal = targetCycles();
      metaEl.textContent = `每轮 ${totalPhaseSec()} 秒 · ${goal ? '目标 ' + goal + ' 轮约 ' + Math.round(totalPhaseSec() * goal / 60 * 10) / 10 + ' 分钟' : '不限时'}`;
      phasesEl.innerHTML = K.table(['阶段', '时长', '动作'], p.phases.map(([name, sec]) => `<tr><td><span class="badge${name === '吸气' ? ' badge-acid' : ''}">${name}</span></td><td class="mono">${sec} 秒</td><td>${name === '吸气' ? '用鼻子缓慢吸气，肩膀放松' : name === '呼气' ? '用嘴或鼻子缓慢呼气，不要用力' : '轻轻屏息，保持舒适'}</td></tr>`).join(''), '');
      descEl.textContent = p.desc;
    }
    let phaseOffsetMs = 0, circleScale = 0.86;
    function applyScale(kind, dur) {
      if (kind === 'in') circleScale = 1.12;
      else if (kind === 'out') circleScale = 0.72;
      circle.style.transitionDuration = dur;
      circle.style.transform = 'scale(' + circleScale + ')';
      circle.dataset.state = kind;
    }
    function paintStats(sec, pct, active) {
      const p = pattern();
      const idlePhase = phaseIdx > 0 || cyclesDone > 0 ? p.phases[phaseIdx][0] : '—';
      statsEl.innerHTML = K.statTiles([
        ['状态', running ? '练习中' : (phaseEl.textContent === '完成' ? '已完成' : (phaseIdx > 0 || cyclesDone > 0 ? '已暂停' : '待开始')), running ? '跟随圆圈节奏呼吸' : (phaseEl.textContent === '完成' ? '做得好，慢慢恢复自然呼吸' : '点击开始按钮')],
        ['当前阶段', active ? p.phases[phaseIdx][0] : idlePhase, p.name],
        ['完成轮数', cyclesDone + (targetCycles() ? ' / ' + targetCycles() : ''), '一轮 ' + totalPhaseSec() + ' 秒'],
        ['阶段进度', active ? (phaseIdx + 1) + ' / ' + p.phases.length : (phaseIdx > 0 || cyclesDone > 0 ? (phaseIdx + 1) + ' / ' + p.phases.length : '—'), active ? p.phases.map((x) => x[0] + x[1]).join(' · ') : (targetCycles() ? '目标 ' + targetCycles() + ' 轮' : '不限时')],
      ], 0);
      if (active) { toggleEl.textContent = '暂停'; toggleEl.classList.add('btn-outline'); toggleEl.classList.remove('btn-primary'); }
    }
    function paintIdle() {
      circle.style.transitionDuration = '0.4s';
      circleScale = 0.86;
      circle.style.transform = 'scale(' + circleScale + ')';
      circle.dataset.state = 'idle';
      phaseEl.textContent = '准备';
      countEl.textContent = '—';
      cycleEl.textContent = cyclesDone + ' 轮完成';
      barEl.style.width = '0%';
      paintStats(null, 0, false);
      toggleEl.textContent = running ? '暂停' : (phaseIdx > 0 || cyclesDone > 0 ? '继续练习' : '开始练习');
    }
    function clearTimer() { if (timer) { clearInterval(timer); timer = 0; } }
    function setPhase(idx) {
      const p = pattern();
      phaseIdx = idx % p.phases.length;
      phaseStart = Date.now();
      phaseOffsetMs = 0;
      const ph = p.phases[phaseIdx];
      const kind = ph[0] === '吸气' ? 'in' : ph[0] === '呼气' ? 'out' : 'hold';
      if (kind === 'in') { applyScale('out', '0.35s'); void circle.offsetWidth; phaseStart = Date.now(); applyScale('in', ph[1] + 's'); }
      else if (kind === 'out') { applyScale('in', '0.35s'); void circle.offsetWidth; phaseStart = Date.now(); applyScale('out', ph[1] + 's'); }
      else applyScale('hold', '0.4s');
      phaseEl.textContent = ph[0];
      countEl.textContent = String(ph[1]);
    }
    function tick() {
      if (!running) return;
      const p = pattern();
      let guard = 0;
      while (guard++ < 8) {
        const ph = p.phases[phaseIdx];
        const elapsed = (Date.now() - phaseStart + phaseOffsetMs) / 1000;
        if (elapsed < ph[1]) break;
        const next = phaseIdx + 1;
        if (next >= p.phases.length) {
          cyclesDone++;
          if (targetCycles() && cyclesDone >= targetCycles()) { finish(); return; }
          setPhase(0);
        } else setPhase(next);
      }
      const ph2 = p.phases[phaseIdx];
      const el2 = (Date.now() - phaseStart + phaseOffsetMs) / 1000;
      phaseEl.textContent = ph2[0];
      countEl.textContent = String(Math.max(0, Math.ceil(ph2[1] - el2)));
      cycleEl.textContent = cyclesDone + ' 轮完成';
      const totalSec = totalPhaseSec();
      const doneInCycle = p.phases.slice(0, phaseIdx).reduce((a, x) => a + x[1], 0) + Math.min(ph2[1], el2);
      const pct = Math.min(100, doneInCycle / totalSec * 100);
      barEl.style.width = pct.toFixed(1) + '%';
      paintStats(Math.max(0, ph2[1] - el2), pct, true);
    }
    function start() {
      running = true;
      if (phaseIdx === 0 && phaseOffsetMs === 0 && phaseEl.textContent === '准备') setPhase(0);
      else {
        const ph = pattern().phases[phaseIdx];
        const kind = ph[0] === '吸气' ? 'in' : ph[0] === '呼气' ? 'out' : 'hold';
        phaseStart = Date.now();
        applyScale(kind, '0.4s');
      }
      clearTimer();
      timer = setInterval(() => { if (!document.body.contains(root)) { clearTimer(); return; } tick(); }, 100);
      tick();
    }
    function pause() {
      running = false; clearTimer();
      const ph = pattern().phases[phaseIdx];
      phaseOffsetMs = Math.min(ph[1] * 1000, phaseOffsetMs + (Date.now() - phaseStart));
      toggleEl.textContent = '继续练习'; toggleEl.classList.add('btn-primary'); toggleEl.classList.remove('btn-outline');
      paintStats(null, 0, false);
    }
    function finish() {
      running = false; clearTimer();
      phaseIdx = 0; phaseOffsetMs = 0; circleScale = 0.86;
      circle.dataset.state = 'idle'; circle.style.transitionDuration = '0.6s'; circle.style.transform = 'scale(' + circleScale + ')';
      phaseEl.textContent = '完成'; countEl.textContent = '✓'; cycleEl.textContent = cyclesDone + ' 轮完成';
      barEl.style.width = '100%';
      statsEl.innerHTML = K.statTiles([
        ['状态', '已完成', '做得好，慢慢恢复自然呼吸'],
        ['完成轮数', cyclesDone + ' 轮', pattern().name],
        ['累计时长', Math.round(cyclesDone * totalPhaseSec()) + ' 秒', '约 ' + Math.round(cyclesDone * totalPhaseSec() / 60 * 10) / 10 + ' 分钟'],
        ['阶段进度', '0 / ' + pattern().phases.length, '点击重置可再来一轮'],
      ], 0);
      toggleEl.textContent = '再练一次'; toggleEl.classList.add('btn-primary'); toggleEl.classList.remove('btn-outline');
    }
    toggleEl.addEventListener('click', () => {
      if (running) { pause(); return; }
      if (phaseEl.textContent === '完成') { cyclesDone = 0; phaseIdx = 0; phaseOffsetMs = 0; barEl.style.width = '0%'; phaseEl.textContent = '准备'; }
      start();
    });
    resetEl.addEventListener('click', () => { running = false; clearTimer(); phaseIdx = 0; cyclesDone = 0; phaseOffsetMs = 0; phaseEl.textContent = '准备'; renderPhases(); paintIdle(); });
    patEl.addEventListener('change', () => { running = false; clearTimer(); phaseIdx = 0; cyclesDone = 0; phaseOffsetMs = 0; phaseEl.textContent = '准备'; renderPhases(); paintIdle(); });
    cyclesEl.addEventListener('change', () => { if (!running) { renderPhases(); if (phaseIdx === 0 && phaseEl.textContent === '准备') paintIdle(); else paintStats(null, 0, false); } else renderPhases(); });
    renderPhases(); paintIdle();
  };

  /* ---------- Habit tracker ---------- */
  BT.habit = function (root, ctx) {
    const STORE = 'box_habit_v2';
    root.innerHTML = `
      <div class="panel">
        <div class="form-row habit-add-row">
          <div class="field grow"><label class="field-label" for="habitName">新习惯 <span>最多 12 个，仅保存在当前浏览器</span></label><input class="input" id="habitName" type="text" maxlength="24" placeholder="例如：每天喝 8 杯水、阅读 20 分钟、早起…" autocomplete="off"></div>
          <button class="btn btn-primary" type="button" id="habitAdd">添加习惯</button>
        </div>
        <div class="alert alert-error" id="habitError" hidden></div>
        <div class="stat-tiles" id="habitStats"></div>
        <div class="result-box"><div class="result-head"><span class="result-title">最近 7 天打卡</span><span class="hint" id="habitMeta">—</span></div><div id="habitList"></div></div>
        <div class="result-box"><div class="result-head"><span class="result-title">如何计算连续天数</span></div>
          <ul class="plain-list">
            <li>「当前连续」从今天往前数：今天已打卡则从今天开始，今天还没打卡则从昨天开始数；只要中间断一天就归零。</li>
            <li>「最长连续」统计该习惯历史上连续打卡的最大天数。</li>
            <li>打卡记录按本地日期保存，跨时区旅行或修改系统时间可能导致日期边界变化；数据仅保存在当前浏览器的 localStorage 中，清除站点数据会一并删除。</li>
            <li>本工具不联网、不注册账号；更换设备或浏览器后记录不会自动同步，可用同一浏览器继续打卡。</li>
          </ul>
        </div>
      </div>`;
    const nameEl = $('#habitName', root), addBtn = $('#habitAdd', root), err = $('#habitError', root), statsEl = $('#habitStats', root), listEl = $('#habitList', root), metaEl = $('#habitMeta', root);
    function ymd(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
    function parseYmd(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
    function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
    function todayStr() { return ymd(new Date()); }
    function load() {
      try {
        const raw = localStorage.getItem(STORE);
        if (!raw) return [];
        const data = JSON.parse(raw);
        if (!data || !Array.isArray(data.habits)) return [];
        return data.habits.filter((h) => h && typeof h.id === 'string' && typeof h.name === 'string' && h.days && typeof h.days === 'object').slice(0, 12);
      } catch (e) { return []; }
    }
    function save() { try { localStorage.setItem(STORE, JSON.stringify({ habits })); } catch (e) { ctx.toast('浏览器禁用了本地存储，打卡记录无法保存'); } }
    let habits = load();
    function streaks(h) {
      const set = new Set(Object.keys(h.days).filter((k) => h.days[k]));
      let cur = 0;
      let cursor = parseYmd(todayStr());
      if (!set.has(ymd(cursor))) cursor = addDays(cursor, -1);
      while (set.has(ymd(cursor))) { cur++; cursor = addDays(cursor, -1); }
      let longest = 0, run = 0;
      const sorted = Array.from(set).sort();
      let prev = null;
      sorted.forEach((s) => {
        const d = parseYmd(s);
        if (prev && Math.round((d - prev) / 86400000) === 1) run++; else run = 1;
        if (run > longest) longest = run;
        prev = d;
      });
      return { cur, longest, total: set.size, set };
    }
    function paint() {
      err.hidden = true;
      const today = new Date();
      const dates = [];
      for (let i = 6; i >= 0; i--) dates.push(addDays(today, -i));
      const todayS = ymd(today);
      let totalToday = 0, bestStreak = 0, totalAll = 0;
      const allStreaks = habits.map((h) => { const s = streaks(h); if (s.set.has(todayS)) totalToday++; bestStreak = Math.max(bestStreak, s.longest); totalAll += s.total; return s; });
      statsEl.innerHTML = K.statTiles([
        ['习惯数量', String(habits.length), '最多 12 个'],
        ['今日已打卡', habits.length ? `${totalToday} / ${habits.length}` : '0 / 0', new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' })],
        ['最长连续', bestStreak + ' 天', '所有习惯中的最高纪录'],
        ['累计打卡', totalAll + ' 次', '全部习惯合计'],
      ], 0);
      metaEl.textContent = `${ymd(dates[0])} → ${ymd(dates[6])} · 点击格子切换打卡`;
      if (!habits.length) {
        listEl.innerHTML = '<div class="empty-state"><strong>还没有习惯</strong><span>在上方输入一个想坚持的小习惯，点击「添加习惯」开始打卡。</span></div>';
        return;
      }
      listEl.innerHTML = `<div class="habit-scroll"><div class="habit-grid-wrap"><div class="habit-head">习惯</div>${dates.map((d) => `<div class="habit-head${ymd(d) === todayS ? ' is-today' : ''}"><span>${'日一二三四五六'[d.getDay()]}</span><small>${d.getMonth() + 1}/${d.getDate()}</small></div>`).join('')}<div class="habit-head">连续 / 操作</div>` +
        habits.map((h, hi) => {
          const st = allStreaks[hi];
          return `<div class="habit-name"><strong>${esc(h.name)}</strong><small>累计 ${st.total} 次 · 最长 ${st.longest} 天</small></div>` +
            dates.map((d) => { const s = ymd(d); const done = !!h.days[s]; return `<div class="habit-cell-wrap${s === todayS ? ' is-today' : ''}"><button type="button" class="habit-cell${done ? ' is-done' : ''}${s === todayS ? ' is-today' : ''}" data-habit="${esc(h.id)}" data-day="${s}" aria-pressed="${done}" aria-label="${esc(h.name)} ${s} ${done ? '已打卡' : '未打卡'}">${done ? '✓' : ''}</button></div>`; }).join('') +
            `<div class="habit-actions"><span class="badge badge-acid">${st.cur} 天</span><button class="btn btn-ghost btn-xs habit-del" type="button" data-habit-del="${esc(h.id)}" aria-label="删除习惯 ${esc(h.name)}">删除</button></div>`;
        }).join('') + '</div></div>';
    }
    function add() {
      const name = nameEl.value.trim().replace(/\s+/g, ' ');
      err.hidden = true;
      if (!name) { err.textContent = '请输入习惯名称。'; err.hidden = false; nameEl.focus(); return; }
      if (habits.length >= 12) { err.textContent = '最多添加 12 个习惯，请先删除不再需要的习惯。'; err.hidden = false; return; }
      if (habits.some((h) => h.name.toLowerCase() === name.toLowerCase())) { err.textContent = '已经存在同名习惯，请换一个名称。'; err.hidden = false; return; }
      habits.push({ id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, days: {} });
      nameEl.value = '';
      save(); paint();
    }
    addBtn.addEventListener('click', add);
    nameEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    listEl.addEventListener('click', (e) => {
      if (!(e.target instanceof Element)) return;
      const del = e.target.closest('[data-habit-del]');
      if (del) {
        const id = del.dataset.habitDel;
        const h = habits.find((x) => x.id === id);
        if (!h) return;
        habits = habits.filter((x) => x.id !== id);
        save(); paint();
        ctx.toast(`已删除习惯「${h.name}」`);
        return;
      }
      const cell = e.target.closest('[data-habit]');
      if (!cell) return;
      const h = habits.find((x) => x.id === cell.dataset.habit);
      if (!h) return;
      const day = cell.dataset.day;
      if (h.days[day]) delete h.days[day]; else h.days[day] = true;
      save(); paint();
    });
    paint();
  };

/* ======================================================================
     v2.7 Daily Box additions — recorder, shelflife, calories, bloodtype,
     kinship, names
     ====================================================================== */
  /* ---------- 在线录屏 ---------- */
  BT.recorder = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="result-box">
          <div class="result-head"><span class="result-title">SCREEN RECORDER</span><span class="hint" id="recTime">00:00</span></div>
          <div class="v27-preview-stage" style="min-height:240px;background:#111111;border-color:#111111">
            <video id="recPreview" controls playsinline style="max-height:340px;display:none;width:100%;background:#000"></video>
            <div id="recPlaceholder" class="v27-note" style="color:#D4FF33;text-align:center;font-family:var(--font-mono);font-size:12px">点「开始录制」后，浏览器会弹出共享窗口选择器<br>可选择当前标签页、窗口或整个屏幕</div>
          </div>
          <div class="v27-row" style="margin-top:12px">
            <span class="v27-tag" id="recStatus">未开始</span>
            <span class="v27-note" id="recInfo">支持 WebM 容器；录制与文件生成都在本机完成。</span>
          </div>
          <div class="panel-actions" style="margin-top:10px">
            <button class="btn btn-primary" type="button" id="recStart">开始录制</button>
            <button class="btn btn-secondary" type="button" id="recPause" disabled>暂停</button>
            <button class="btn btn-ghost" type="button" id="recStop" disabled>停止</button>
            <button class="btn btn-ghost btn-sm" type="button" id="recDownload" disabled>下载录制文件</button>
          </div>
        </div>
        <div class="alert alert-error" id="recError" hidden></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">使用提示</span></div>
            <ul class="plain-list">
              <li>在弹窗中选择「标签页」可录制当前网页画面；选择「整个屏幕」可录制全屏，但请确认没有隐私内容。</li>
              <li>音频取决于浏览器与系统：Chrome 选择「标签页」时可勾选共享标签页音频；选择屏幕时可能无法录制系统声音。</li>
              <li>录制过程中可以暂停 / 继续；停止后先预览，再点击下载保存 WebM 文件。</li>
              <li>部分浏览器不支持 VP9 时会自动退回 VP8 或默认编码；Safari 支持情况以系统版本为准。</li>
            </ul>
          </div>
          <div class="result-box"><div class="result-head"><span class="result-title">录制参数</span></div>
            <div class="v27-stat-inline" id="recStats"><span>状态 <b>待机</b></span><span>时长 <b>00:00</b></span><span>大小 <b>0 B</b></span></div>
            <div class="alert alert-info" style="margin-top:10px">停止录制后，文件只保存在当前页面内存中；离开页面前请先下载。</div>
          </div>
        </div>
      </div>`;
    const err = $('#recError', root), preview = $('#recPreview', root), placeholder = $('#recPlaceholder', root);
    let stream = null, rec = null, chunks = [], timer = 0, state = 'idle', blob = null, previewUrl = '', mime = '', startAt = 0, elapsed = 0;
    function showErr(msg) { err.textContent = msg || ''; err.hidden = !msg; }
    function fmtTime(ms) {
      const s = Math.max(0, Math.floor(ms / 1000));
      return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    }
    function sizeNow() { return K.fmtBytes(chunks.reduce((n, c) => n + (c.size || 0), 0)); }
    function paint() {
      const cur = state === 'recording' ? Date.now() - startAt : elapsed;
      $('#recTime', root).textContent = fmtTime(cur);
      const labels = { idle: '未开始', recording: '录制中', paused: '已暂停', stopping: '正在生成文件', done: '录制完成' };
      $('#recStatus', root).textContent = labels[state] || state;
      $('#recStart', root).disabled = state === 'recording' || state === 'paused' || state === 'stopping';
      $('#recPause', root).disabled = !(state === 'recording' || state === 'paused');
      $('#recPause', root).textContent = state === 'paused' ? '继续' : '暂停';
      $('#recStop', root).disabled = !(state === 'recording' || state === 'paused');
      $('#recDownload', root).disabled = !blob;
      $('#recStats', root).innerHTML = '<span>状态 <b>' + (labels[state] || state) + '</b></span><span>时长 <b>' + fmtTime(cur) + '</b></span><span>大小 <b>' + sizeNow() + '</b></span>';
    }
    function tick() { if (state === 'recording') { $('#recTime', root).textContent = fmtTime(Date.now() - startAt); paint(); } }
    async function start() {
      showErr('');
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') { showErr('当前浏览器不支持屏幕录制 API，请使用最新版 Chrome / Edge / Firefox 桌面端。'); return; }
      if (typeof MediaRecorder === 'undefined') { showErr('当前浏览器不支持 MediaRecorder，无法录制。'); return; }
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
        const types = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
        mime = types.find((t) => MediaRecorder.isTypeSupported(t)) || '';
        rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        chunks = []; blob = null; elapsed = 0; startAt = Date.now(); state = 'recording';
        if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = ''; }
        preview.style.display = 'none'; preview.removeAttribute('src'); placeholder.style.display = '';
        $('#recDownload', root).disabled = true;
        rec.ondataavailable = (e) => { if (e.data && e.data.size) { chunks.push(e.data); } };
        rec.onstop = () => {
          state = 'stopping'; paint();
          window.clearInterval(timer);
          if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
          const finalBlob = new Blob(chunks, { type: (rec && rec.mimeType) || mime || 'video/webm' });
          blob = finalBlob;
          const ext = /mp4/.test(finalBlob.type) ? 'mp4' : 'webm';
          previewUrl = URL.createObjectURL(finalBlob);
          preview.src = previewUrl;
          preview.style.display = 'block'; placeholder.style.display = 'none';
          $('#recInfo', root).textContent = '录制完成：' + fmtTime(elapsed) + ' · ' + K.fmtBytes(finalBlob.size) + ' · ' + (ext.toUpperCase()) + '，可预览后下载。';
          state = 'done'; paint();
        };
        const vt = stream.getVideoTracks()[0];
        if (vt) vt.addEventListener('ended', () => { if (state === 'recording' || state === 'paused') stop(); });
        rec.start(1000);
        window.clearInterval(timer);
        timer = window.setInterval(tick, 500);
        paint();
      } catch (e) {
        showErr(e && e.name === 'NotAllowedError' ? '你取消了共享，或浏览器拒绝了屏幕录制权限。' : (e.message || '无法开始录制。'));
        if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
        state = 'idle'; paint();
      }
    }
    function togglePause() {
      if (!rec || state === 'idle' || state === 'done') return;
      if (state === 'recording') { rec.pause(); elapsed = Date.now() - startAt; state = 'paused'; }
      else if (state === 'paused') { rec.resume(); startAt = Date.now() - elapsed; state = 'recording'; }
      paint();
    }
    function stop() {
      if (!rec || state === 'idle' || state === 'done' || state === 'stopping') return;
      if (state === 'recording') elapsed = Date.now() - startAt;
      try { rec.stop(); } catch (e) { state = 'done'; }
    }
    $('#recStart', root).addEventListener('click', start);
    $('#recPause', root).addEventListener('click', togglePause);
    $('#recStop', root).addEventListener('click', stop);
    $('#recDownload', root).addEventListener('click', () => {
      if (!blob) return;
      const ext = /mp4/.test(blob.type) ? 'mp4' : 'webm';
      ctx.download('box-screen-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.' + ext, blob);
      ctx.toast('录制文件已开始下载');
    });
    paint();
    return function cleanup() {
      window.clearInterval(timer);
      if (rec && rec.state !== 'inactive') { try { rec.onstop = null; rec.stop(); } catch (e) { /* noop */ } }
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  };

  /* ---------- 保质期计算 ---------- */
  BT.shelflife = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="slProd">生产日期</label><input class="input input-sm" id="slProd" type="date"></div>
          <div class="field opt-field"><label class="field-label" for="slVal">保质期</label><input class="input input-sm input-mono" id="slVal" type="number" min="1" step="1" value="6" style="width:100px"></div>
          <div class="field opt-field"><label class="field-label" for="slUnit">单位</label><select class="select select-sm" id="slUnit"><option value="days">天</option><option value="months" selected>个月</option><option value="years">年</option></select></div>
          <div class="field opt-field" style="flex:1;min-width:160px"><label class="field-label" for="slName">物品名称 <span>可选</span></label><input class="input input-sm" id="slName" type="text" placeholder="例如 牛奶、零食、化妆品" maxlength="30"></div>
        </div>
        <div class="chip-row">
          <span class="micro-label">快捷保质期</span>
          <button class="chip" type="button" data-sl="7,days">7 天</button>
          <button class="chip" type="button" data-sl="30,days">30 天</button>
          <button class="chip" type="button" data-sl="3,months">3 个月</button>
          <button class="chip" type="button" data-sl="6,months">6 个月</button>
          <button class="chip" type="button" data-sl="12,months">12 个月</button>
          <button class="chip" type="button" data-sl="2,years">2 年</button>
          <button class="chip" type="button" data-sl="3,years">3 年</button>
        </div>
        <div class="stat-tiles" id="slStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title" id="slTitle">到期提醒</span><span class="hint" id="slHint"></span></div>
          <div id="slResult"></div>
        </div>
        <div class="alert alert-info">保质期按自然日 / 自然月 / 自然年推算：例如 1 月 31 日加 1 个月会落到 2 月最后一天。结果只做日期估算，实际以包装标注的贮存条件与到期日为准。</div>
      </div>`;
    const prod = $('#slProd', root), val = $('#slVal', root), unit = $('#slUnit', root), nameEl = $('#slName', root);
    function isoLocal(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    function parseDate(s) { const p = String(s).split('-').map(Number); if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return null; const d = new Date(p[0], p[1] - 1, p[2]); return isNaN(d.getTime()) ? null : d; }
    function addDays(d, n) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
    function addMonths(d, n) {
      const y = d.getFullYear(), m = d.getMonth(), day = d.getDate();
      const target = new Date(y, m + n, 1);
      const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
      return new Date(target.getFullYear(), target.getMonth(), Math.min(day, lastDay));
    }
    function addYears(d, n) { return addMonths(d, n * 12); }
    function run() {
      const p = parseDate(prod.value);
      const n = Math.max(0, Math.floor(Number(val.value) || 0));
      const u = unit.value;
      if (!p) { $('#slResult', root).innerHTML = '<p class="panel-note">请先选择生产日期。</p>'; $('#slStats', root).innerHTML = ''; return; }
      const expiry = u === 'days' ? addDays(p, n) : u === 'months' ? addMonths(p, n) : addYears(p, n);
      const today = new Date(); const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const msDay = 86400000;
      const totalDays = Math.max(1, Math.round((expiry - p) / msDay));
      const remain = Math.round((expiry - t0) / msDay);
      const elapsedDays = Math.max(0, Math.min(totalDays, Math.round((t0 - p) / msDay)));
      const pct = Math.max(0, Math.min(100, elapsedDays / totalDays * 100));
      let status = '正常', tone = '', advice = '还在保质期内，请按包装说明贮存，开封后尽快食用。';
      if (remain < 0) { status = '已过期'; tone = 'alert-error'; advice = '已经超过保质期 ' + Math.abs(remain) + ' 天，建议不要再食用或使用。'; }
      else if (remain === 0) { status = '今天到期'; tone = 'alert-ok'; advice = '今天就是最后一天，请尽快处理。'; }
      else if (remain <= 7) { status = '即将到期'; tone = 'alert-ok'; advice = '只剩 ' + remain + ' 天，优先安排使用。'; }
      const nm = nameEl.value.trim();
      $('#slHint', root).textContent = Math.abs(remain) + ' 天';
      $('#slTitle', root).textContent = nm ? '「' + nm + '」到期提醒' : '到期提醒';
      $('#slStats', root).innerHTML = K.statTiles([
        ['到期日期', isoLocal(expiry), (expiry.getMonth() + 1) + ' 月 ' + expiry.getDate() + ' 日'],
        ['距离到期', remain < 0 ? '已过 ' + Math.abs(remain) + ' 天' : (remain === 0 ? '就是今天' : remain + ' 天'), '按本地日期计算'],
        ['保质期总长', totalDays + ' 天', n + ' ' + ({ days: '天', months: '个月', years: '年' }[u])],
        ['当前状态', status, '已过 ' + pct.toFixed(0) + '%'],
      ], 0);
      $('#slResult', root).innerHTML = `
        <div class="alert ${tone || 'alert-info'}"><strong>${status}</strong>：${esc(advice)}</div>
        <div style="margin:12px 0 6px" class="v27-row-between"><span class="v27-note">保质期进度（已过 ${elapsedDays} / ${totalDays} 天）</span><span class="v27-note">${pct.toFixed(1)}%</span></div>
        <div style="height:14px;border:1px solid var(--ink);border-radius:999px;background:var(--white);overflow:hidden"><div style="height:100%;width:${pct.toFixed(1)}%;background:${remain < 0 ? '#111111' : 'var(--acid)'};border-right:1px solid var(--ink)"></div></div>
        <div class="v27-dict-result" style="margin-top:12px">
          <div class="v27-dict-card"><b>${isoLocal(p)}</b><span>生产日期</span></div>
          <div class="v27-dict-card"><b>${isoLocal(expiry)}</b><span>到期日期</span></div>
          <div class="v27-dict-card"><b>${totalDays} 天</b><span>保质期总天数</span></div>
        </div>`;
    }
    const today = new Date();
    prod.value = isoLocal(today);
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-sl]') : null;
      if (!b) return;
      const parts = b.dataset.sl.split(',');
      val.value = parts[0]; unit.value = parts[1]; run();
    });
    [prod, val, unit, nameEl].forEach((el) => { el.addEventListener('input', K.debounce(run, 80)); el.addEventListener('change', run); });
    run();
  };

  /* ---------- 食物热量查询 ---------- */
  BT.calories = function (root, ctx) {
    const FOODS = [
      ['米饭', '主食', 116, 2.6, 25.9, 0.3], ['馒头', '主食', 223, 7.0, 47.0, 1.1], ['面条（煮）', '主食', 110, 2.7, 24.3, 0.2], ['全麦面包', '主食', 246, 9.0, 41.0, 4.0],
      ['燕麦片', '主食', 377, 15.0, 66.0, 6.7], ['玉米', '主食', 112, 4.0, 22.8, 1.2], ['红薯', '主食', 86, 1.6, 20.1, 0.2], ['土豆', '主食', 81, 2.0, 17.8, 0.2],
      ['包子（猪肉）', '主食', 227, 8.0, 30.0, 8.5], ['饺子', '主食', 240, 9.0, 29.0, 9.5], ['油条', '主食', 388, 6.9, 51.0, 17.6], ['粥（白粥）', '主食', 46, 1.1, 9.9, 0.3],
      ['米粉', '主食', 109, 2.0, 24.5, 0.2], ['紫薯', '主食', 106, 1.5, 24.7, 0.2], ['鸡胸肉', '肉蛋', 133, 24.6, 2.5, 3.2], ['鸡蛋', '肉蛋', 144, 13.3, 2.8, 8.8],
      ['牛肉（瘦）', '肉蛋', 125, 20.2, 1.2, 4.2], ['猪肉（瘦）', '肉蛋', 143, 20.3, 1.5, 6.2], ['猪肉（五花）', '肉蛋', 395, 13.2, 2.4, 37.0], ['三文鱼', '肉蛋', 208, 20.4, 0.0, 13.4],
      ['虾', '肉蛋', 93, 18.6, 2.8, 0.8], ['鸡腿', '肉蛋', 181, 16.0, 0.0, 13.0], ['鸭肉', '肉蛋', 240, 15.5, 0.2, 19.7], ['火腿肠', '肉蛋', 212, 14.0, 15.6, 10.4],
      ['豆腐', '豆奶', 81, 8.1, 4.2, 3.7], ['豆浆', '豆奶', 31, 3.0, 1.2, 1.6], ['牛奶', '豆奶', 54, 3.0, 3.4, 3.2], ['酸奶', '豆奶', 72, 2.5, 9.3, 2.7],
      ['奶酪', '豆奶', 328, 25.7, 3.5, 23.5], ['苹果', '蔬果', 53, 0.4, 13.7, 0.2], ['香蕉', '蔬果', 93, 1.4, 22.0, 0.2], ['橙子', '蔬果', 48, 0.8, 11.1, 0.2],
      ['葡萄', '蔬果', 45, 0.5, 10.3, 0.2], ['西瓜', '蔬果', 31, 0.6, 7.9, 0.1], ['草莓', '蔬果', 32, 1.0, 7.1, 0.2], ['猕猴桃', '蔬果', 61, 0.8, 14.5, 0.6],
      ['蓝莓', '蔬果', 57, 0.7, 14.5, 0.3], ['芒果', '蔬果', 60, 0.8, 15.0, 0.4], ['梨', '蔬果', 51, 0.4, 13.3, 0.2], ['桃', '蔬果', 42, 0.9, 10.1, 0.1],
      ['火龙果', '蔬果', 55, 1.1, 13.3, 0.2], ['牛油果', '蔬果', 160, 2.0, 8.5, 14.7], ['西兰花', '蔬果', 34, 2.8, 6.6, 0.4], ['番茄', '蔬果', 18, 0.9, 3.9, 0.2],
      ['黄瓜', '蔬果', 16, 0.7, 3.6, 0.1], ['菠菜', '蔬果', 28, 2.6, 4.5, 0.3], ['生菜', '蔬果', 16, 1.4, 2.9, 0.2], ['胡萝卜', '蔬果', 39, 1.0, 9.6, 0.2],
      ['茄子', '蔬果', 23, 1.0, 5.4, 0.2], ['南瓜', '蔬果', 23, 0.7, 5.3, 0.1], ['冬瓜', '蔬果', 12, 0.4, 2.6, 0.2], ['可乐', '饮品', 43, 0.0, 10.6, 0.0],
      ['奶茶（全糖）', '饮品', 90, 1.0, 14.0, 3.5], ['美式咖啡', '饮品', 2, 0.1, 0.3, 0.0], ['绿茶（无糖）', '饮品', 1, 0.0, 0.2, 0.0], ['啤酒', '饮品', 32, 0.4, 3.1, 0.0],
      ['红酒', '饮品', 85, 0.1, 2.6, 0.0], ['薯片', '零食', 548, 6.6, 49.7, 33.0], ['巧克力（黑）', '零食', 589, 7.8, 45.9, 42.6], ['花生', '零食', 567, 25.8, 16.1, 49.2],
      ['杏仁', '零食', 578, 21.2, 21.7, 50.6], ['饼干', '零食', 433, 9.0, 71.7, 12.7], ['蛋糕（奶油）', '零食', 348, 5.0, 45.0, 16.0], ['冰淇淋', '零食', 127, 3.5, 21.0, 3.5],
      ['蜂蜜', '零食', 321, 0.4, 82.4, 0.0], ['白糖', '零食', 400, 0.0, 99.9, 0.0], ['泡面', '零食', 472, 10.0, 61.0, 21.0], ['汉堡', '零食', 295, 15.0, 29.0, 13.0],
      ['披萨', '零食', 268, 11.0, 33.0, 10.0], ['炸鸡', '零食', 279, 17.0, 14.0, 18.0], ['橄榄油', '零食', 899, 0.0, 0.0, 99.9], ['花生油', '零食', 899, 0.0, 0.0, 99.9],
    ];
    const CATS = ['全部', '主食', '肉蛋', '蔬果', '豆奶', '饮品', '零食'];
    root.innerHTML = `
      <div class="panel">
        <div class="v27-row-between">
          <div class="field" style="flex:1;min-width:220px"><label class="field-label" for="calSearch">搜索食物 <span>共 ${FOODS.length} 种常见食物 · 每 100g 数据</span></label><input class="input" id="calSearch" type="text" placeholder="输入食物名称，例如：米饭、鸡蛋、苹果"></div>
          <div class="v27-row"><span class="v27-tag" id="calCount">${FOODS.length} 项</span></div>
        </div>
        <div class="chip-row" id="calCats"></div>
        <div class="v27-grid-2" style="align-items:start">
          <div class="v27-stack">
            <div class="v27-dict-result" id="calList" style="max-height:420px;overflow:auto;padding-right:2px"></div>
          </div>
          <div class="v27-stack">
            <div class="result-box">
              <div class="result-head"><span class="result-title" id="calSelName">选择一种食物</span><span class="hint" id="calSelMeta">点击左侧食物查看</span></div>
              <div class="v27-row">
                <div class="field opt-field"><label class="field-label" for="calGrams">食用份量（g）</label><input class="input input-sm input-mono" id="calGrams" type="number" min="1" max="5000" step="10" value="100" style="width:110px"></div>
                <button class="btn btn-primary btn-sm" type="button" id="calAdd" disabled>加入今日清单</button>
                <button class="btn btn-ghost btn-sm" type="button" id="calQuick100" disabled>按 100g</button>
                <button class="btn btn-ghost btn-sm" type="button" id="calQuick200" disabled>按 200g</button>
              </div>
              <div class="stat-tiles" id="calSelStats" style="margin-top:10px"></div>
            </div>
            <div class="result-box">
              <div class="result-head"><span class="result-title">今日摄入清单</span><span class="hint" id="calMealMeta">0 项</span></div>
              <ul class="v27-list" id="calMeal"></ul>
              <div class="stat-tiles" id="calTotals" style="margin-top:10px"></div>
              <div class="panel-actions" style="margin-top:10px"><button class="btn btn-ghost btn-sm" type="button" id="calClear">清空清单</button><span class="v27-note">清单与合计仅保存在当前浏览器 localStorage，不会上传。</span></div>
            </div>
          </div>
        </div>
        <div class="alert alert-info">热量与营养素为常见食物每 100g 可食部参考值，不同品种、烹饪方式与品牌差异较大；数据仅作日常估算，不构成医学或营养处方建议。</div>
      </div>`;
    const listEl = $('#calList', root), mealEl = $('#calMeal', root);
    let cat = '全部', selected = FOODS[0], meal = [];
    const STORE_KEY = 'box27_calories_meal_v1';
    try { const raw = localStorage.getItem(STORE_KEY); if (raw) meal = JSON.parse(raw).filter((x) => x && x.name && Number.isFinite(x.grams)); } catch (e) { meal = []; }
    function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(meal)); } catch (e) { /* noop */ } }
    function filtered() {
      const q = $('#calSearch', root).value.trim().toLowerCase();
      return FOODS.filter((f) => (cat === '全部' || f[1] === cat) && (!q || f[0].toLowerCase().indexOf(q) >= 0));
    }
    function renderCats() {
      $('#calCats', root).innerHTML = CATS.map((c) => `<button class="chip ${c === cat ? 'is-active' : ''}" type="button" data-cat="${c}">${c}</button>`).join('');
    }
    function renderList() {
      const list = filtered();
      $('#calCount', root).textContent = list.length + ' 项';
      if (!list.length) { listEl.innerHTML = '<div class="v27-note">没有找到匹配的食物，换个关键词试试。</div>'; return; }
      listEl.innerHTML = list.map((f) => `<button type="button" class="v27-dict-card" data-food="${esc(f[0])}" style="text-align:left;cursor:pointer;${selected && selected[0] === f[0] ? 'border-color:var(--ink);background:#FAFDF0' : ''}"><b>${esc(f[0])}</b><span>${f[2]} kcal · 蛋白 ${f[3]}g · 碳水 ${f[4]}g · 脂肪 ${f[5]}g · ${f[1]}</span></button>`).join('');
    }
    function renderSelected() {
      const f = selected;
      if (!f) return;
      const g = Math.max(1, Math.min(5000, Number($('#calGrams', root).value) || 100));
      const k = g / 100;
      $('#calSelName', root).textContent = f[0];
      $('#calSelMeta', root).textContent = f[1] + ' · 每 100g ' + f[2] + ' kcal';
      $('#calSelStats', root).innerHTML = K.statTiles([
        ['热量', Math.round(f[2] * k) + ' kcal', '按 ' + g + 'g 计算'],
        ['蛋白质', (f[3] * k).toFixed(1) + ' g', '每 100g ' + f[3] + ' g'],
        ['碳水', (f[4] * k).toFixed(1) + ' g', '每 100g ' + f[4] + ' g'],
        ['脂肪', (f[5] * k).toFixed(1) + ' g', '每 100g ' + f[5] + ' g'],
      ], 0);
      ['calAdd', 'calQuick100', 'calQuick200'].forEach((id) => { $('#' + id, root).disabled = false; });
    }
    function renderMeal() {
      const totals = meal.reduce((a, m) => { const f = FOODS.find((x) => x[0] === m.name); const k = m.grams / 100; if (f) { a.kcal += f[2] * k; a.p += f[3] * k; a.c += f[4] * k; a.fat += f[5] * k; } return a; }, { kcal: 0, p: 0, c: 0, fat: 0 });
      $('#calMealMeta', root).textContent = meal.length + ' 项 · ' + Math.round(totals.kcal) + ' kcal';
      mealEl.innerHTML = meal.length ? meal.map((m, i) => {
        const f = FOODS.find((x) => x[0] === m.name) || [m.name, '', 0, 0, 0, 0];
        const k = m.grams / 100;
        return `<li class="v27-item"><span class="v27-tag">${m.grams}g</span><div class="v27-item-main"><span class="v27-item-title">${esc(m.name)}</span><span class="v27-item-sub">${Math.round(f[2] * k)} kcal · 蛋白 ${(f[3] * k).toFixed(1)}g · 碳水 ${(f[4] * k).toFixed(1)}g · 脂肪 ${(f[5] * k).toFixed(1)}g</span></div><div class="v27-item-actions"><button class="v27-icon-btn" type="button" data-calrm="${i}" title="移除">✕</button></div></li>`;
      }).join('') : '<li class="v27-note">还没有添加食物。选中左侧食物并设置份量后点击「加入今日清单」。</li>';
      $('#calTotals', root).innerHTML = K.statTiles([
        ['总热量', Math.round(totals.kcal) + ' kcal', meal.length + ' 项食物'],
        ['蛋白质', totals.p.toFixed(1) + ' g', '约 ' + Math.round(totals.p * 4) + ' kcal'],
        ['碳水', totals.c.toFixed(1) + ' g', '约 ' + Math.round(totals.c * 4) + ' kcal'],
        ['脂肪', totals.fat.toFixed(1) + ' g', '约 ' + Math.round(totals.fat * 9) + ' kcal'],
      ], 0);
    }
    $('#calSearch', root).addEventListener('input', K.debounce(renderList, 100));
    $('#calCats', root).addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-cat]') : null;
      if (!b) return;
      cat = b.dataset.cat; renderCats(); renderList();
    });
    listEl.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-food]') : null;
      if (!b) return;
      selected = FOODS.find((f) => f[0] === b.dataset.food) || null;
      renderList(); renderSelected();
    });
    $('#calGrams', root).addEventListener('input', K.debounce(renderSelected, 60));
    $('#calAdd', root).addEventListener('click', () => {
      if (!selected) return;
      const g = Math.max(1, Math.min(5000, Math.round(Number($('#calGrams', root).value) || 100)));
      meal.push({ name: selected[0], grams: g }); save(); renderMeal(); ctx.toast('已加入：' + selected[0] + ' ' + g + 'g');
    });
    $('#calQuick100', root).addEventListener('click', () => { $('#calGrams', root).value = 100; renderSelected(); });
    $('#calQuick200', root).addEventListener('click', () => { $('#calGrams', root).value = 200; renderSelected(); });
    mealEl.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-calrm]') : null;
      if (!b) return;
      meal.splice(Number(b.dataset.calrm), 1); save(); renderMeal();
    });
    $('#calClear', root).addEventListener('click', () => { meal = []; save(); renderMeal(); ctx.toast('今日清单已清空'); });
    renderCats(); renderList(); renderSelected(); renderMeal();
  };

  /* ---------- 血型遗传规律 ---------- */
  BT.bloodtype = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="btFA">父亲 ABO 血型</label><select class="select select-sm" id="btFA"><option value="A">A 型</option><option value="B">B 型</option><option value="AB">AB 型</option><option value="O" selected>O 型</option></select></div>
          <div class="field opt-field"><label class="field-label" for="btFR">父亲 Rh</label><select class="select select-sm" id="btFR"><option value="+" selected>Rh 阳性 (+)</option><option value="-">Rh 阴性 (-)</option></select></div>
          <div class="field opt-field"><label class="field-label" for="btMA">母亲 ABO 血型</label><select class="select select-sm" id="btMA"><option value="A" selected>A 型</option><option value="B">B 型</option><option value="AB">AB 型</option><option value="O">O 型</option></select></div>
          <div class="field opt-field"><label class="field-label" for="btMR">母亲 Rh</label><select class="select select-sm" id="btMR"><option value="+" selected>Rh 阳性 (+)</option><option value="-">Rh 阴性 (-)</option></select></div>
        </div>
        <div class="stat-tiles" id="btStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">孩子可能的血型</span><span class="hint" id="btMeta"></span></div><div class="v27-stack" id="btPossible"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">概率参考表</span><span class="hint">按常见基因型分布估算</span></div><div class="table-wrap" id="btTable"></div></div>
        </div>
        <div class="alert alert-info">ABO 血型中，A 型可能为 AA 或 AO，B 型可能为 BB 或 BO；本工具按 AA:AO≈1:2、BB:BO≈1:2、Rh 阳性中 ++:+-≈1:2 的常见基因型比例估算，仅作科普参考。医学诊断与产前检查请以医院检测为准。</div>
        <div class="v27-dict-result" id="btImpossible"></div>
      </div>`;
    const ABO_GENO = { A: [['AA', 1 / 3], ['AO', 2 / 3]], B: [['BB', 1 / 3], ['BO', 2 / 3]], AB: [['AB', 1]], O: [['OO', 1]] };
    const PHENO = { AA: 'A', AO: 'A', BB: 'B', BO: 'B', AB: 'AB', OO: 'O' };
    function childGeno(g1, g2) { const a = g1[0], b = g1[1], c = g2[0], d = g2[1]; return [a + c, a + d, b + c, b + d].map((s) => s[0] <= s[1] ? s : s[1] + s[0]); }
    function run() {
      const fa = $('#btFA', root).value, ma = $('#btMA', root).value, fr = $('#btFR', root).value, mr = $('#btMR', root).value;
      const aboDist = {};
      ABO_GENO[fa].forEach(([g1, p1]) => ABO_GENO[ma].forEach(([g2, p2]) => {
        const kids = childGeno(g1, g2);
        kids.forEach((kg) => { const ph = PHENO[kg]; aboDist[ph] = (aboDist[ph] || 0) + p1 * p2 / 4; });
      }));
      const rhs = fr === '+' ? [['++', 1 / 3], ['+-', 2 / 3]] : [['--', 1]];
      const rhs2 = mr === '+' ? [['++', 1 / 3], ['+-', 2 / 3]] : [['--', 1]];
      const rhDist = {};
      rhs.forEach(([g1, p1]) => rhs2.forEach(([g2, p2]) => {
        const kids = childGeno(g1.replace('+', 'P').replace('-', 'N'), g2.replace('+', 'P').replace('-', 'N'));
        kids.forEach((kg) => { const ph = kg.indexOf('P') >= 0 ? '+' : '-'; rhDist[ph] = (rhDist[ph] || 0) + p1 * p2 / 4; });
      }));
      const all = {};
      Object.keys(aboDist).forEach((a) => Object.keys(rhDist).forEach((r) => { all[a + r] = aboDist[a] * rhDist[r]; }));
      const rows = Object.keys(all).map((k, i) => ({ type: k, p: all[k], i })).sort((x, y) => y.p - x.p || x.i - y.i);
      const possibleAbo = Object.keys(aboDist).sort();
      const possibleRh = Object.keys(rhDist).sort();
      $('#btStats', root).innerHTML = K.statTiles([
        ['可能 ABO 血型', possibleAbo.join(' / '), possibleAbo.length + ' 种'],
        ['可能 Rh 血型', possibleRh.map((r) => r === '+' ? '阳性 (+)' : '阴性 (-)').join(' / '), possibleRh.length + ' 种'],
        ['组合血型', rows.length + ' 种', '最多的：' + rows[0].type + ' ' + (rows[0].p * 100).toFixed(1) + '%'],
        ['父母组合', fa + fr + ' × ' + ma + mr, 'ABO 与 Rh 独立遗传'],
      ], 0);
      $('#btMeta', root).textContent = '共 ' + rows.length + ' 种可能';
      $('#btPossible', root).innerHTML = rows.map((r) => `<div class="v27-row-between" style="border:1px solid var(--line);border-radius:10px;padding:8px 12px;background:var(--white)"><span class="v27-row"><span class="v27-tag v27-tag-acid">${r.type}</span><strong>${r.type.replace('+', ' 阳性').replace('-', ' 阴性')}</strong></span><span class="v27-mono">${(r.p * 100).toFixed(2).replace(/\.00$/, '')}%</span></div>`).join('');
      $('#btTable', root).innerHTML = `<table class="data-table"><thead><tr><th>血型</th><th>估算概率</th><th>说明</th></tr></thead><tbody>${rows.map((r) => `<tr><td><strong>${r.type}</strong></td><td class="mono">${(r.p * 100).toFixed(2)}%</td><td>${r.type.endsWith('+') ? 'Rh 阳性' : 'Rh 阴性'} · ${r.type.replace(/[+-]/, '')} 型</td></tr>`).join('')}</tbody></table>`;
      const allTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
      const imp = allTypes.filter((t) => !all[t]);
      $('#btImpossible', root).innerHTML = imp.length ? `<div class="v27-dict-card" style="grid-column:1/-1"><b>不可能出现的血型：${imp.join('、')}</b><span>上述组合在常规 ABO / Rh 遗传规律下不会出现这些血型。</span></div>` : '<div class="v27-dict-card" style="grid-column:1/-1"><b>所有 8 种血型均有出现可能</b><span>具体概率见上表参考。</span></div>';
    }
    ['btFA', 'btMA', 'btFR', 'btMR'].forEach((id) => $('#' + id, root).addEventListener('change', run));
    run();
  };

  /* ---------- 亲戚关系计算 ---------- */
  BT.kinship = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field"><label class="field-label" for="ksInput">输入关系链 <span>例如：爸爸的姐姐、妈妈的哥哥的儿子、老婆的妈妈</span></label><input class="input input-lg" id="ksInput" type="text" placeholder="输入关系，如：爸爸的姐姐" maxlength="60"></div>
        <div class="chip-row">
          <span class="micro-label">常用示例</span>
          <button class="chip" type="button" data-ks="爸爸的姐姐">爸爸的姐姐</button>
          <button class="chip" type="button" data-ks="爸爸的哥哥的儿子">爸爸的哥哥的儿子</button>
          <button class="chip" type="button" data-ks="妈妈的姐姐的女儿">妈妈的姐姐的女儿</button>
          <button class="chip" type="button" data-ks="老婆的妈妈">老婆的妈妈</button>
          <button class="chip" type="button" data-ks="老公的弟弟">老公的弟弟</button>
          <button class="chip" type="button" data-ks="姐姐的儿子">姐姐的儿子</button>
          <button class="chip" type="button" data-ks="爸爸的爸爸的哥哥">爸爸的爸爸的哥哥</button>
        </div>
        <div class="panel-actions"><button class="btn btn-primary" type="button" id="ksRun">换算称呼</button><button class="btn btn-ghost btn-sm" type="button" id="ksCopy">复制结果</button></div>
        <div class="alert alert-error" id="ksError" hidden></div>
        <div class="result-box" id="ksResultBox">
          <div class="result-head"><span class="result-title" id="ksResultTitle">换算结果</span><span class="hint" id="ksNorm"></span></div>
          <div id="ksResult" class="v27-note">输入一条亲属关系链，点击“换算称呼”查看日常称呼。</div>
        </div>
        <div class="alert alert-info">支持常见中文亲属关系，会自动把“父亲 / 母亲 / 老公 / 老婆 / 爷爷 / 奶奶 / 外公 / 外婆 / 伯父 / 叔叔 / 姑妈 / 舅舅 / 姨妈”等称呼展开后再计算。堂表兄弟姐妹会按年龄区分，不作唯一判断；方言称呼以普通话常见叫法为准。</div>
      </div>`;
    const ALIAS = {
      '父亲': '爸爸', '母亲': '妈妈', '老爸': '爸爸', '老妈': '妈妈', '爹': '爸爸', '娘': '妈妈', '爹地': '爸爸', '妈咪': '妈妈',
      '哥': '哥哥', '兄': '哥哥', '兄长': '哥哥', '大哥': '哥哥', '弟': '弟弟', '姐': '姐姐', '妹': '妹妹',
      '老公': '丈夫', '老婆': '妻子', '夫人': '妻子', '先生': '丈夫',
      '爷爷': '爸爸的爸爸', '祖父': '爸爸的爸爸', '奶奶': '爸爸的妈妈', '祖母': '爸爸的妈妈',
      '外公': '妈妈的爸爸', '姥爷': '妈妈的爸爸', '外祖父': '妈妈的爸爸', '外婆': '妈妈的妈妈', '姥姥': '妈妈的妈妈', '外祖母': '妈妈的妈妈',
      '伯父': '爸爸的哥哥', '伯伯': '爸爸的哥哥', '叔叔': '爸爸的弟弟', '姑姑': '爸爸的姐姐', '姑妈': '爸爸的姐姐', '小姑': '爸爸的妹妹',
      '伯母': '爸爸的哥哥的妻子', '婶婶': '爸爸的弟弟的妻子', '婶母': '爸爸的弟弟的妻子', '姑父': '爸爸的姐姐的丈夫', '姑丈': '爸爸的姐姐的丈夫',
      '舅舅': '妈妈的哥哥', '姨妈': '妈妈的姐姐', '阿姨': '妈妈的姐姐', '小姨': '妈妈的妹妹', '舅妈': '妈妈的哥哥的妻子', '姨父': '妈妈的姐姐的丈夫',
      '男票': '男朋友', '女票': '女朋友', '男友': '男朋友', '女友': '女朋友',
      '岳父': '妻子的爸爸', '丈人': '妻子的爸爸', '岳母': '妻子的妈妈', '丈母娘': '妻子的妈妈',
      '公公': '丈夫的爸爸', '婆婆': '丈夫的妈妈',
      '嫂子': '哥哥的妻子', '姐夫': '姐姐的丈夫', '弟媳': '弟弟的妻子', '弟妹': '弟弟的妻子', '妹夫': '妹妹的丈夫',
      '儿媳': '儿子的妻子', '儿媳妇': '儿子的妻子', '女婿': '女儿的丈夫',
      '孙子': '儿子的儿子', '孙女': '儿子的女儿', '外孙': '女儿的儿子', '外孙女': '女儿的女儿',
      '曾祖父': '爸爸的爸爸的爸爸', '太爷爷': '爸爸的爸爸的爸爸', '曾祖母': '爸爸的爸爸的妈妈', '太奶奶': '爸爸的爸爸的妈妈',
      '外曾祖父': '妈妈的爸爸的爸爸', '外曾祖母': '妈妈的爸爸的妈妈',
      '堂哥': '爸爸的哥哥的儿子', '堂姐': '爸爸的哥哥的女儿', '堂弟': '爸爸的弟弟的儿子', '堂妹': '爸爸的弟弟的女儿',
      '表哥': '爸爸的姐姐的儿子', '表姐': '爸爸的姐姐的女儿', '表弟': '妈妈的姐姐的儿子', '表妹': '妈妈的姐姐的女儿',
    };
    const TOKENS = ['爸爸', '妈妈', '哥哥', '弟弟', '姐姐', '妹妹', '儿子', '女儿', '丈夫', '妻子', '男朋友', '女朋友'];
    const REL = {};
    const put = (chain, label) => { REL[chain] = label; };
    // direct
    put('爸爸', '爸爸'); put('妈妈', '妈妈'); put('哥哥', '哥哥'); put('弟弟', '弟弟'); put('姐姐', '姐姐'); put('妹妹', '妹妹');
    put('儿子', '儿子'); put('女儿', '女儿'); put('丈夫', '丈夫'); put('妻子', '妻子');
    // grandparents & great grandparents
    put('爸爸的爸爸', '爷爷'); put('爸爸的妈妈', '奶奶'); put('妈妈的爸爸', '外公（姥爷）'); put('妈妈的妈妈', '外婆（姥姥）');
    ['爸爸的爸爸的爸爸', '爸爸的爸爸的妈妈的爸爸'].forEach(() => {});
    put('爸爸的爸爸的爸爸', '曾祖父（太爷爷）'); put('爸爸的爸爸的妈妈', '曾祖母（太奶奶）');
    put('爸爸的妈妈的爸爸', '外曾祖父'); put('爸爸的妈妈的妈妈', '外曾祖母');
    put('妈妈的爸爸的爸爸', '外曾祖父（太姥爷）'); put('妈妈的爸爸的妈妈', '外曾祖母（太姥姥）');
    put('妈妈的妈妈的爸爸', '外曾祖父'); put('妈妈的妈妈的妈妈', '外曾祖母');
    // parents' siblings & spouses
    put('爸爸的哥哥', '伯父（伯伯）'); put('爸爸的哥哥的妻子', '伯母'); put('爸爸的弟弟', '叔叔'); put('爸爸的弟弟的妻子', '婶婶（婶母）');
    put('爸爸的姐姐', '姑妈（姑姑）'); put('爸爸的妹妹', '姑妈（小姑）'); put('爸爸的姐姐的丈夫', '姑父'); put('爸爸的妹妹的丈夫', '姑父');
    put('妈妈的哥哥', '舅舅'); put('妈妈的弟弟', '舅舅'); put('妈妈的姐姐', '姨妈（大姨）'); put('妈妈的妹妹', '姨妈（小姨）');
    put('妈妈的哥哥的妻子', '舅妈'); put('妈妈的弟弟的妻子', '舅妈'); put('妈妈的姐姐的丈夫', '姨父'); put('妈妈的妹妹的丈夫', '姨父');
    // cousins
    [['爸爸的哥哥', '堂'], ['爸爸的弟弟', '堂'], ['爸爸的姐姐', '表'], ['爸爸的妹妹', '表'], ['妈妈的哥哥', '表'], ['妈妈的弟弟', '表'], ['妈妈的姐姐', '表'], ['妈妈的妹妹', '表']].forEach(([p, kind]) => {
      put(p + '的儿子', kind + '哥 / ' + kind + '弟（按年龄区分）');
      put(p + '的女儿', kind + '姐 / ' + kind + '妹（按年龄区分）');
    });
    // siblings' spouse & children
    put('哥哥的妻子', '嫂子（嫂嫂）'); put('弟弟的妻子', '弟媳（弟妹）'); put('姐姐的丈夫', '姐夫'); put('妹妹的丈夫', '妹夫');
    put('哥哥的儿子', '侄子'); put('哥哥的女儿', '侄女'); put('弟弟的儿子', '侄子'); put('弟弟的女儿', '侄女');
    put('姐姐的儿子', '外甥'); put('姐姐的女儿', '外甥女'); put('妹妹的儿子', '外甥'); put('妹妹的女儿', '外甥女');
    // children & grandchildren
    put('儿子的妻子', '儿媳'); put('女儿的丈夫', '女婿');
    put('儿子的儿子', '孙子'); put('儿子的女儿', '孙女'); put('女儿的儿子', '外孙'); put('女儿的女儿', '外孙女');
    put('儿子的儿子的儿子', '曾孙'); put('儿子的儿子的女儿', '曾孙女');
    // in-laws
    put('丈夫的爸爸', '公公'); put('丈夫的妈妈', '婆婆'); put('丈夫的哥哥', '大伯子'); put('丈夫的弟弟', '小叔子');
    put('丈夫的姐姐', '大姑子'); put('丈夫的妹妹', '小姑子'); put('丈夫的哥哥的妻子', '妯娌'); put('丈夫的弟弟的妻子', '妯娌');
    put('妻子的爸爸', '岳父（丈人）'); put('妻子的妈妈', '岳母（丈母娘）'); put('妻子的哥哥', '大舅子'); put('妻子的弟弟', '小舅子');
    put('妻子的姐姐', '大姨子'); put('妻子的妹妹', '小姨子'); put('妻子的姐姐的丈夫', '连襟'); put('妻子的妹妹的丈夫', '连襟');
    put('男朋友的爸爸', '准公公'); put('男朋友的妈妈', '准婆婆'); put('女朋友的爸爸', '准岳父'); put('女朋友的妈妈', '准岳母');
    put('爸爸的爸爸的哥哥', '伯祖父（伯爷爷）'); put('爸爸的爸爸的弟弟', '叔祖父（叔爷爷）'); put('爸爸的爸爸的姐姐', '姑祖母（姑奶奶）'); put('爸爸的爸爸的妹妹', '姑祖母（姑奶奶）');
    put('爸爸的妈妈的哥哥', '舅祖父（舅爷爷）'); put('爸爸的妈妈的弟弟', '舅祖父（舅爷爷）'); put('爸爸的妈妈的姐姐', '姨祖母（姨奶奶）'); put('爸爸的妈妈的妹妹', '姨祖母（姨奶奶）');
    put('妈妈的爸爸的哥哥', '舅姥爷（舅公）'); put('妈妈的爸爸的弟弟', '舅姥爷（舅公）'); put('妈妈的爸爸的姐姐', '姑姥姥（姑婆）'); put('妈妈的爸爸的妹妹', '姑姥姥（姑婆）');
    put('妈妈的妈妈的哥哥', '舅姥爷（舅公）'); put('妈妈的妈妈的弟弟', '舅姥爷（舅公）'); put('妈妈的妈妈的姐姐', '姨姥姥（姨婆）'); put('妈妈的妈妈的妹妹', '姨姥姥（姨婆）');
    function normalize(raw) {
      let s = String(raw || '').trim().replace(/[，,。.\s]+/g, '').replace(/^我的?/, '').replace(/的/g, '');
      if (!s) throw new Error('请输入关系链，例如：爸爸的姐姐。');
      // split into tokens greedily, supporting aliases and multi-token aliases
      const out = [];
      let i = 0;
      const keys = Object.keys(ALIAS).concat(TOKENS).sort((a, b) => b.length - a.length);
      while (i < s.length) {
        let matched = null;
        for (const k of keys) { if (s.startsWith(k, i)) { matched = k; break; } }
        if (!matched) throw new Error('无法识别“' + s[i] + '”。支持：爸爸、妈妈、哥哥、弟弟、姐姐、妹妹、儿子、女儿、丈夫、妻子，以及常见称呼（爷爷、奶奶、外公、外婆、伯父、叔叔、姑妈、舅舅、姨妈、老婆、老公等）。');
        const exp = ALIAS[matched] || matched;
        exp.split('的').forEach((t) => out.push(t));
        i += matched.length;
      }
      return out;
    }
    function run() {
      const err = $('#ksError', root);
      err.hidden = true; err.textContent = '';
      try {
        const tokens = normalize($('#ksInput', root).value);
        const chain = tokens.join('的');
        const label = REL[chain];
        $('#ksNorm', root).textContent = '展开后：' + tokens.join(' → ');
        if (!label) {
          $('#ksResultTitle', root).textContent = '暂未收录这条关系链';
          $('#ksResult', root).innerHTML = `<p class="panel-note">已识别为：<strong>${esc(tokens.join(' 的 '))}</strong>。这条关系比较少见或包含多层组合，暂未收录标准称呼。</p><p class="panel-note">可以拆成两段分别查，例如先查前半段，再把它当作新的起点。也欢迎尝试更常见的关系，如“妈妈的姐姐的女儿”“老公的弟弟”。</p>`;
          return;
        }
        $('#ksResultTitle', root).textContent = label;
        $('#ksResult', root).innerHTML = `<div class="v27-row" style="margin-bottom:8px"><span class="v27-tag v27-tag-acid">称呼</span><strong style="font-size:22px">${esc(label)}</strong></div><p class="panel-note">“你的 <strong>${esc(tokens.join('的'))}</strong>” 在日常普通话里通常称呼为 <strong>${esc(label)}</strong>。</p>`;
      } catch (e) {
        $('#ksResultTitle', root).textContent = '换算结果';
        $('#ksNorm', root).textContent = '';
        $('#ksResult', root).innerHTML = '<p class="panel-note">输入关系链后点击“换算称呼”。</p>';
        err.textContent = e.message; err.hidden = false;
      }
    }
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-ks]') : null;
      if (!b) return;
      $('#ksInput', root).value = b.dataset.ks; run();
    });
    $('#ksRun', root).addEventListener('click', run);
    $('#ksInput', root).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
    $('#ksCopy', root).addEventListener('click', () => { const t = $('#ksResultTitle', root).textContent; ctx.copy(t === '换算结果' || t === '暂未收录这条关系链' ? '' : t, '称呼已复制'); });
    run();
  };

  /* ---------- 随机名字生成 ---------- */
  BT.names = function (root, ctx) {
    const EN = {
      male: [['Ethan', '坚定、可靠'], ['Liam', '意志坚强的守护者'], ['Noah', '安宁与平静'], ['Lucas', '带来光明的人'], ['Mason', '巧手的工匠'], ['Logan', '小山谷'], ['Leo', '狮子般勇敢'], ['Owen', '年轻的战士'], ['Jack', '上帝的恩赐'], ['Henry', '家园的守护者'], ['Oliver', '和平的橄榄树'], ['William', '坚定的保护者'], ['James', '温和的替代者'], ['Benjamin', '幸运之子'], ['Daniel', '公正的裁判者'], ['Matthew', '珍贵的礼物'], ['Samuel', '善于倾听的人'], ['David', '被爱的人'], ['Aiden', '热情的小火苗'], ['Ryan', '小国王'], ['Dylan', '海洋之子'], ['Nathan', '慷慨的赠礼'], ['Caleb', '忠诚勇敢'], ['Isaac', '带来欢笑的人'], ['Adrian', '来自海边'], ['Julian', '朝气蓬勃'], ['Miles', '沉着的战士'], ['Theo', '神的礼物'], ['Evan', '年轻而充满活力'], ['Aaron', '高山般坚定']],
      female: [['Emma', '温柔而全能'], ['Olivia', '和平的橄榄树'], ['Sophia', '智慧'], ['Ava', '生命与活力'], ['Mia', '被珍爱的'], ['Isabella', '虔诚的誓言'], ['Amelia', '勤劳而坚韧'], ['Harper', '优雅的竖琴师'], ['Evelyn', '令人向往的孩子'], ['Luna', '皎洁的月亮'], ['Camila', '纯洁的侍者'], ['Sofia', '智慧与温柔'], ['Avery', '聪慧的精灵'], ['Ella', '明亮的光'], ['Scarlett', '热烈如红宝石'], ['Victoria', '胜利'], ['Grace', '优雅与恩典'], ['Chloe', '初春的嫩芽'], ['Lily', '纯洁的百合'], ['Nora', '荣誉与光亮'], ['Zoe', '蓬勃的生命'], ['Hazel', '智慧的榛树'], ['Violet', '谦逊的紫罗兰'], ['Aurora', '破晓的黎明'], ['Stella', '闪亮的星星'], ['Alice', '高贵真诚'], ['Ruby', '炽热的红宝石'], ['Iris', '彩虹与鸢尾花'], ['Clara', '清澈明亮'], ['Elena', '闪耀的光']],
      neutral: [['Alex', '守护者'], ['Casey', '警觉而敏锐'], ['Riley', '勇敢无畏'], ['Jordan', '自由流动'], ['Taylor', '巧手裁缝'], ['Morgan', '海边的守护者'], ['Quinn', '智慧'], ['Robin', '轻盈的知更鸟'], ['Sky', '辽阔的天空'], ['Jamie', '温和的替代者'], ['Ari', '勇敢的狮子'], ['Kai', '海洋'], ['Rowan', '坚韧的小红杨'], ['Sage', '沉静的智者'], ['Blake', '明亮或深色'], ['Cameron', '坦率真诚'], ['Eden', '乐园'], ['Finley', '公义的战士'], ['Reese', '热情洋溢'], ['Wren', '灵巧的鹪鹩']],
    };
    const NICK = {
      geek: { pre: ['深夜', '像素', '荧光', '开源', '终端', '代码', '递归', '极客', '赛博', '二进制', '云端', '模块'], noun: ['代码诗人', '调试员', '盒子守门人', '算法旅人', 'BUG 猎人', '像素小人', '命令行骑士', '变量收藏家', '布道师', '脚本玩家'], suf: ['_', '.exe', '404', '//', '_v2', '?', '0x1'] },
      fresh: { pre: ['晚风', '山野', '橘子', '汽水', '云朵', '青柠', '夏夜', '薄荷', '柚子', '月光', '海盐', '松间'], noun: ['漫游者', '收集家', '便利店', '来信', '信箱', '旅人', '观察员', '小岛', '放映厅', '捕风者'], suf: ['', '', '~', '。', '✨', '·'] },
      chuuni: { pre: ['暗夜', '苍穹', '烬灭', '星陨', '虚数', '炽焰', '深渊', '黎明', '终焉', '零度', '逆光', '永夜'], noun: ['裁决者', '观测者', '守望者', '剑士', '巡游者', '魔术师', '旅团', '零号', '继承者', '咏叹调'], suf: ['·零', 'Ω', 'EX', '·改', 'Ⅱ', '†'] },
      fish: { pre: ['带薪', '周一', '咖啡', '工位', '午休', '茶水间', '打卡', '下班', '摸鱼', '周报', '会议室', '差旅'], noun: ['摸鱼大师', '观察员', '生存专家', '战术家', '研究员', '预言家', '预备役', '特工', '养生家', '哲学家'], suf: ['', '', '®', '·', 'ing', '～'] },
    };
    const POEMS = [
      ['望舒', 'neutral', '屈原《离骚》', '“前望舒使先驱兮，后飞廉使奔属。”望舒为神话中为月亮驾车的神，清雅而有光。'],
      ['景行', 'male', '《诗经·小雅·车舝》', '“高山仰止，景行行止。”意指崇高光明的德行。'],
      ['思齐', 'neutral', '《论语·里仁》', '“见贤思齐焉，见不贤而内自省也。”取虚心向上、不断完善之意。'],
      ['晏如', 'neutral', '陶渊明《五柳先生传》', '“环堵萧然，不蔽风日……晏如也。”形容安然自若、内心从容。'],
      ['清和', 'neutral', '谢灵运《游赤石进帆海》', '“首夏犹清和，芳草亦未歇。”带着初夏清风般的温润气质。'],
      ['清欢', 'neutral', '苏轼《浣溪沙》', '“人间有味是清欢。”清淡之中的长久欢喜。'],
      ['云帆', 'male', '李白《行路难》', '“长风破浪会有时，直挂云帆济沧海。”寄寓乘风破浪、前程远大。'],
      ['长风', 'male', '李白《行路难》', '“长风破浪会有时”，豪迈开阔，适合志向高远的人。'],
      ['青冥', 'male', '李白《梦游天姥吟留别》', '“青冥浩荡不见底，日月照耀金银台。”深邃辽阔，有想象力。'],
      ['锦瑟', 'female', '李商隐《锦瑟》', '“锦瑟无端五十弦，一弦一柱思华年。”华美而带诗意。'],
      ['星垂', 'male', '杜甫《旅夜书怀》', '“星垂平野阔，月涌大江流。”沉静开阔，气场从容。'],
      ['月涌', 'neutral', '杜甫《旅夜书怀》', '“月涌大江流”，澄澈而有力量。'],
      ['晴川', 'neutral', '崔颢《黄鹤楼》', '“晴川历历汉阳树，芳草萋萋鹦鹉洲。”明朗舒展。'],
      ['芳洲', 'female', '崔颢《黄鹤楼》', '“芳草萋萋鹦鹉洲”，草木芬芳、清丽柔美。'],
      ['落霞', 'female', '王勃《滕王阁序》', '“落霞与孤鹜齐飞，秋水共长天一色。”浓淡相宜的画面感。'],
      ['秋水', 'female', '王勃《滕王阁序》', '“秋水共长天一色”，清澈通透、气质宁静。'],
      ['若水', 'neutral', '《道德经》', '“上善若水，水善利万物而不争。”温柔而有包容力。'],
      ['弘毅', 'male', '《论语·泰伯》', '“士不可以不弘毅，任重而道远。”胸怀宽广、意志坚定。'],
      ['三省', 'male', '《论语·学而》', '“吾日三省吾身。”自省、克制、稳重。'],
      ['笃行', 'neutral', '《礼记·中庸》', '“博学之，审问之，慎思之，明辨之，笃行之。”重实践与坚持。'],
      ['明辨', 'neutral', '《礼记·中庸》', '“明辨之，笃行之。”清醒而理性。'],
      ['静姝', 'female', '《诗经·邶风·静女》', '“静女其姝，俟我于城隅。”娴静美好。'],
      ['清扬', 'female', '《诗经·郑风·野有蔓草》', '“有美一人，清扬婉兮。”眉目清爽、神采飞扬。'],
      ['婉兮', 'female', '《诗经·郑风·野有蔓草》', '“有美一人，清扬婉兮。”温婉灵动。'],
      ['蒹葭', 'neutral', '《诗经·秦风·蒹葭》', '“蒹葭苍苍，白露为霜。”有古典朦胧之美。'],
      ['白露', 'female', '《诗经·秦风·蒹葭》', '“白露为霜”，清冽纯净，节气感十足。'],
      ['鹿鸣', 'male', '《诗经·小雅·鹿鸣》', '“呦呦鹿鸣，食野之苹。”友善好客、明朗自然。'],
      ['采薇', 'female', '《诗经·小雅·采薇》', '“采薇采薇，薇亦作止。”质朴而带古意。'],
      ['知微', 'neutral', '《周易·系辞下》', '“君子知微知彰，知柔知刚。”细致敏锐、见微知著。'],
      ['观澜', 'male', '《孟子·尽心上》', '“观水有术，必观其澜。”善于观察、格局开阔。'],
      ['扶摇', 'male', '《庄子·逍遥游》', '“抟扶摇而上者九万里。”乘势而上、自由高远。'],
      ['南冥', 'male', '《庄子·逍遥游》', '“海运则将徙于南冥。”辽远神秘，有探索精神。'],
      ['素心', 'neutral', '陶渊明《移居》', '“闻多素心人，乐与数晨夕。”心地纯白、真诚自然。'],
      ['悠然', 'neutral', '陶渊明《饮酒》', '“采菊东篱下，悠然见南山。”松弛从容的生活感。'],
      ['东篱', 'neutral', '陶渊明《饮酒》', '“采菊东篱下”，有田园诗意与闲适气质。'],
      ['烟波', 'neutral', '崔颢《黄鹤楼》', '“烟波江上使人愁。”浩渺悠远，适合偏文艺的名字。'],
      ['寒江', 'male', '柳宗元《江雪》', '“孤舟蓑笠翁，独钓寒江雪。”清冷孤高、极简意境。'],
      ['听雨', 'neutral', '蒋捷《虞美人·听雨》', '“而今听雨僧庐下，鬓已星星也。”沉静细腻，带一点旧时光的况味。'],
      ['明月', 'neutral', '张九龄《望月怀远》', '“海上生明月，天涯共此时。”温柔辽远、寄托思念。'],
      ['潮生', 'male', '张若虚《春江花月夜》', '“春江潮水连海平，海上明月共潮生。”气象开阔。'],
      ['朝露', 'female', '曹操《短歌行》', '“譬如朝露，去日苦多。”清透短暂，提醒珍惜当下。'],
      ['星汉', 'male', '曹操《观沧海》', '“星汉灿烂，若出其里。”星河浩瀚、胸怀宽广。'],
      ['凌绝', 'male', '杜甫《望岳》', '“会当凌绝顶，一览众山小。”志向高远、勇于攀登。'],
      ['雨眠', 'female', '韦庄《菩萨蛮》', '“春水碧于天，画船听雨眠。”竹雨入梦，安静温柔。'],
    ];
    root.innerHTML = `
      <div class="panel">
        <div class="seg" id="nmSeg">
          <button type="button" class="is-active" data-mode="en">英文名</button>
          <button type="button" data-mode="nick">网名</button>
          <button type="button" data-mode="poem">古诗词取名</button>
        </div>
        <div id="nmEnWrap" class="v27-stack">
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="nmEnStyle">风格</label><select class="select select-sm" id="nmEnStyle"><option value="all" selected>随机任意</option><option value="male">男孩名</option><option value="female">女孩名</option><option value="neutral">中性名</option></select></div>
            <div class="field opt-field"><label class="field-label" for="nmEnCount">生成数量</label><select class="select select-sm" id="nmEnCount"><option value="3" selected>3 个</option><option value="5">5 个</option><option value="8">8 个</option></select></div>
            <button class="btn btn-primary btn-sm" type="button" id="nmEnRun">换一批英文名</button>
          </div>
          <div class="v27-dict-result" id="nmEnOut"></div>
          <div class="alert alert-info">英文名按常见欧美流行度与寓意精选，可点击卡片复制单个名字；正式证件使用前请确认拼写与读音偏好。</div>
        </div>
        <div id="nmNickWrap" class="v27-stack" hidden>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="nmNickStyle">风格</label><select class="select select-sm" id="nmNickStyle"><option value="geek" selected>极客风</option><option value="fresh">清新风</option><option value="chuuni">中二风</option><option value="fish">摸鱼风</option></select></div>
            <button class="btn btn-primary btn-sm" type="button" id="nmNickRun">换一批网名</button>
          </div>
          <div class="v27-dict-result" id="nmNickOut"></div>
          <div class="alert alert-info">网名由本地词库随机拼接，点击卡片即可复制；多试几次找到顺眼的。</div>
        </div>
        <div id="nmPoemWrap" class="v27-stack" hidden>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="nmPoemStyle">气质</label><select class="select select-sm" id="nmPoemStyle"><option value="all" selected>全部</option><option value="male">偏男孩</option><option value="female">偏女孩</option><option value="neutral">中性</option></select></div>
            <button class="btn btn-primary btn-sm" type="button" id="nmPoemRun">换一批诗词名</button>
          </div>
          <div class="v27-dict-result" id="nmPoemOut"></div>
          <div class="alert alert-info">名字与诗句均来自本地内置的经典诗词与名句，点击卡片复制名字；如需用于正式起名，建议结合姓氏读音与生辰喜好再斟酌。</div>
        </div>
      </div>`;
    let mode = 'en';
    const rnd = (n) => Math.floor(Math.random() * n);
    function pickUnique(arr, count) {
      const pool = arr.slice(), out = [];
      while (pool.length && out.length < count) out.push(pool.splice(rnd(pool.length), 1)[0]);
      return out;
    }
    function renderEn() {
      const style = $('#nmEnStyle', root).value, count = Number($('#nmEnCount', root).value) || 3;
      const pool = style === 'all' ? EN.male.concat(EN.female, EN.neutral) : EN[style];
      const picks = pickUnique(pool, count);
      $('#nmEnOut', root).innerHTML = picks.map(([name, mean]) => `<button type="button" class="v27-dict-card" data-cp="${esc(name)}" style="text-align:left;cursor:pointer"><b style="font-size:18px">${esc(name)}</b><span>${esc(mean)}</span></button>`).join('');
    }
    function renderNick() {
      const st = NICK[$('#nmNickStyle', root).value] || NICK.geek;
      const out = [];
      let guard = 0;
      while (out.length < 5 && guard++ < 80) {
        const s = st.pre[rnd(st.pre.length)] + st.noun[rnd(st.noun.length)] + st.suf[rnd(st.suf.length)];
        if (out.indexOf(s) < 0) out.push(s);
      }
      $('#nmNickOut', root).innerHTML = out.map((s) => `<button type="button" class="v27-dict-card" data-cp="${esc(s)}" style="text-align:left;cursor:pointer"><b style="font-size:17px">${esc(s)}</b><span>点击复制网名</span></button>`).join('');
    }
    function renderPoem() {
      const st = $('#nmPoemStyle', root).value;
      const pool = st === 'all' ? POEMS : POEMS.filter((p) => p[1] === st);
      const picks = pickUnique(pool, 3);
      $('#nmPoemOut', root).innerHTML = picks.map((p) => `<button type="button" class="v27-dict-card" data-cp="${esc(p[0])}" style="text-align:left;cursor:pointer"><b style="font-size:20px">${esc(p[0])} <span style="font-weight:500;font-size:11px;color:var(--muted)">${esc(p[2])}</span></b><span>${esc(p[3])}</span></button>`).join('');
    }
    root.querySelectorAll('#nmSeg button').forEach((b) => b.addEventListener('click', () => {
      mode = b.dataset.mode;
      root.querySelectorAll('#nmSeg button').forEach((x) => x.classList.toggle('is-active', x === b));
      $('#nmEnWrap', root).hidden = mode !== 'en';
      $('#nmNickWrap', root).hidden = mode !== 'nick';
      $('#nmPoemWrap', root).hidden = mode !== 'poem';
      if (mode === 'en') renderEn(); else if (mode === 'nick') renderNick(); else renderPoem();
    }));
    $('#nmEnRun', root).addEventListener('click', renderEn);
    $('#nmNickRun', root).addEventListener('click', renderNick);
    $('#nmPoemRun', root).addEventListener('click', renderPoem);
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-cp]') : null;
      if (!b) return;
      ctx.copy(b.dataset.cp, '已复制：' + b.dataset.cp);
    });
    renderEn();
  };

})();