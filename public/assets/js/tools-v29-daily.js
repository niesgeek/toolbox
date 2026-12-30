/* ==========================================================================
   cfi.ccwu.cc — v2.9 Daily Box additions
   lunar · weeknum · duration · moonphase · suncalc · tzlist · alarm
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  /* ================= 农历数据 1900–2099（经典 lunarInfo 表） ================= */
  const LUNAR_INFO = [
    0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2,
    0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977,
    0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970,
    0x06566, 0x0d4a0, 0x0ea50, 0x16a95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950,
    0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557,
    0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0,
    0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0,
    0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b6a0, 0x195a6,
    0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570,
    0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x05ac0, 0x0ab60, 0x096d5, 0x092e0,
    0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5,
    0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930,
    0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530,
    0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45,
    0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0,
    0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06aa0, 0x1a6c4, 0x0aae0,
    0x092e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4,
    0x052d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0,
    0x0b273, 0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160,
    0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a2d0, 0x0d150, 0x0f252,
  ];
  const LUNAR_MONTHS = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
  const LUNAR_DAYS = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十', '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];
  const STEMS = '甲乙丙丁戊己庚辛壬癸';
  const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
  const ZODIAC = '鼠牛虎兔龙蛇马羊猴鸡狗猪';
  function lYearDays(y) {
    let sum = 348;
    for (let i = 0x8000; i > 0x8; i >>= 1) sum += (LUNAR_INFO[y - 1900] & i) ? 1 : 0;
    return sum + leapDays(y);
  }
  function leapMonth(y) { return LUNAR_INFO[y - 1900] & 0xf; }
  function leapDays(y) { if (leapMonth(y)) return (LUNAR_INFO[y - 1900] & 0x10000) ? 30 : 29; return 0; }
  function monthDays(y, m) { return (LUNAR_INFO[y - 1900] & (0x10000 >> m)) ? 30 : 29; }
  function ganzhi(y) { return STEMS[(y - 4) % 10] + BRANCHES[(y - 4) % 12]; }
  function lunarFestival(year, month, day, isLeap) {
    if (isLeap) return '';
    if (month === 1 && day === 1) return '春节';
    if (month === 1 && day === 15) return '元宵节';
    if (month === 2 && day === 2) return '龙抬头';
    if (month === 5 && day === 5) return '端午节';
    if (month === 7 && day === 7) return '七夕';
    if (month === 7 && day === 15) return '中元节';
    if (month === 8 && day === 15) return '中秋节';
    if (month === 9 && day === 9) return '重阳节';
    if (month === 12 && day === 8) return '腊八节';
    if (month === 12 && day === 23) return '小年';
    // 除夕：第二天是正月初一
    if (month === 12 && day >= 29) {
      const mdays = monthDays(year, 12);
      if (day === mdays) return '除夕';
    }
    return '';
  }
  function solar2lunar(y, m, d) {
    const t = Date.UTC(y, m - 1, d);
    if (!Number.isFinite(t)) return null;
    if (y < 1900 || y > 2099 || (y === 1900 && m === 1 && d < 31)) return null;
    let offset = Math.round((t - Date.UTC(1900, 0, 31)) / 86400000);
    if (offset < 0) return null;
    let i, temp = 0;
    for (i = 1900; i < 2100 && offset > 0; i++) { temp = lYearDays(i); offset -= temp; }
    if (offset < 0) { offset += temp; i--; }
    const year = i;
    const leap = leapMonth(year);
    let isLeap = false;
    for (i = 1; i < 13 && offset > 0; i++) {
      if (leap > 0 && i === leap + 1 && !isLeap) { --i; isLeap = true; temp = leapDays(year); }
      else temp = monthDays(year, i);
      if (isLeap && i === leap + 1) isLeap = false;
      offset -= temp;
    }
    if (offset === 0 && leap > 0 && i === leap + 1) {
      if (isLeap) isLeap = false;
      else { isLeap = true; --i; }
    }
    if (offset < 0) { offset += temp; --i; }
    const month = i;
    const day = offset + 1;
    const mName = (isLeap ? '闰' : '') + LUNAR_MONTHS[(month - 1 + 12) % 12] + '月';
    const dName = LUNAR_DAYS[Math.max(0, Math.min(29, day - 1))];
    return { year, month, day, isLeap, monthDays: isLeap ? leapDays(year) : monthDays(year, month), yearDays: lYearDays(year), leapMonth: leap, leapDays: leapDays(year), text: mName + dName, monthName: mName, dayName: dName, ganzhi: ganzhi(year), zodiac: ZODIAC[(year - 4) % 12], festival: lunarFestival(year, month, day, isLeap) };
  }

  /* ======================================================================
     1. 农历 / 万年历
     ====================================================================== */
  BT.lunar = function (root, ctx) {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">公历日期与农历（1900–2099）互查，显示干支生肖、农历月日、大小月、闰月、传统节日与年内进度。纯本地计算，不依赖网络接口。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="luDate">选择公历日期</label><input class="input input-sm" type="date" id="luDate" min="1900-01-31" max="2099-12-31" value="${todayStr}"></div>
          <button class="btn btn-ghost btn-sm" type="button" id="luToday">回到今天</button>
          <button class="btn btn-ghost btn-sm" type="button" id="luPrev">← 前一天</button>
          <button class="btn btn-ghost btn-sm" type="button" id="luNext">后一天 →</button>
          <button class="btn btn-ghost btn-sm" type="button" id="luCopy">复制结果</button>
        </div>
        <div class="alert alert-error" id="luError" hidden></div>
        <div class="v29-lunar-hero" id="luHero"></div>
        <div class="stat-tiles stat-tiles-wide" id="luStats"></div>
        <div id="luGrid"></div>
        <p class="hint">农历数据覆盖 1900-01-31 至 2099-12-31；历史与未来农历以本表算法为准，极少数边界日期可能与紫金山天文台历书有差异。</p>
      </div>`;
    const dateEl = $('#luDate', root), err = $('#luError', root), hero = $('#luHero', root), stats = $('#luStats', root), grid = $('#luGrid', root);
    let lastText = '';
    function pad(n) { return String(n).padStart(2, '0'); }
    function run() {
      err.hidden = true;
      const v = dateEl.value;
      if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) { err.textContent = '请选择有效日期。'; err.hidden = false; hero.innerHTML = ''; stats.innerHTML = ''; grid.innerHTML = ''; return; }
      const [y, m, d] = v.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) { err.textContent = '日期无效，请重新选择。'; err.hidden = false; return; }
      const lu = solar2lunar(y, m, d);
      if (!lu) { err.textContent = '日期超出农历数据支持范围（1900-01-31 至 2099-12-31）。'; err.hidden = false; hero.innerHTML = ''; stats.innerHTML = ''; grid.innerHTML = ''; return; }
      const week = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][dt.getDay()];
      const dayOfYear = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000) + 1;
      const daysInYear = ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 366 : 365;
      hero.innerHTML = `<div class="v29-lunar-lu"><small>农历</small><strong>${esc(lu.text)}</strong><span>${esc(lu.ganzhi + '年 · ' + lu.zodiac + '年')}</span></div><div class="v29-lunar-solar"><small>公历</small><strong>${y} 年 ${m} 月 ${d} 日</strong><span>${week}${lu.festival ? ' · <b class="v29-fest">' + esc(lu.festival) + '</b>' : ''}</span></div>`;
      stats.innerHTML = K.statTiles([
        ['农历月日', lu.text, lu.isLeap ? '闰月' : (LUNAR_MONTHS[lu.month - 1] + '月')],
        ['年干支', lu.ganzhi + '年', '生肖 ' + lu.zodiac],
        ['本月天数', lu.monthDays + ' 天', lu.isLeap ? '闰月' : (lu.monthDays === 30 ? '大月' : '小月')],
        ['年内第几天', dayOfYear + ' / ' + daysInYear, ((dayOfYear / daysInYear) * 100).toFixed(1) + '%'],
      ], 0);
      const rows = [
        ['公历日期', `${y}-${pad(m)}-${pad(d)}（${week}）`],
        ['农历日期', `农历 ${lu.ganzhi}（${lu.zodiac}）年 ${lu.text}`],
        ['农历月', `${lu.monthName}（${lu.isLeap ? '闰月' : (lu.monthDays === 30 ? '大月 30 天' : '小月 29 天')}）`],
        ['农历日', `${lu.dayName}（第 ${lu.day} 天）`],
        ['当年闰月', lu.leapMonth ? `闰${LUNAR_MONTHS[lu.leapMonth - 1]}月（${lu.leapDays} 天）` : '无闰月'],
        ['农历年天数', `${lu.yearDays} 天`],
        ['传统节日', lu.festival || '—'],
        ['公历年内进度', `第 ${dayOfYear} 天 / 共 ${daysInYear} 天（${((dayOfYear / daysInYear) * 100).toFixed(1)}%）`],
      ];
      grid.innerHTML = `<div class="kv-grid kv-grid-2">${rows.map(([k, val]) => `<div class="kv-card"><span>${esc(k)}</span><strong>${esc(val)}</strong></div>`).join('')}</div>`;
      lastText = `公历：${y}-${pad(m)}-${pad(d)}（${week}）\n农历：${lu.ganzhi}（${lu.zodiac}）年 ${lu.text}\n${lu.leapMonth ? '当年闰' + LUNAR_MONTHS[lu.leapMonth - 1] + '月' : '当年无闰月'}${lu.festival ? '\n节日：' + lu.festival : ''}`;
    }
    function shift(delta) {
      const v = dateEl.value; if (!v) return;
      const [y, m, d] = v.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d + delta));
      const yy = dt.getUTCFullYear(), mm = dt.getUTCMonth() + 1, dd = dt.getUTCDate();
      if (yy < 1900 || yy > 2099) return ctx.toast('已到达支持范围边界');
      dateEl.value = `${yy}-${pad(mm)}-${pad(dd)}`;
      run();
    }
    dateEl.addEventListener('change', run);
    dateEl.addEventListener('input', run);
    $('#luToday', root).addEventListener('click', () => { dateEl.value = todayStr; run(); });
    $('#luPrev', root).addEventListener('click', () => shift(-1));
    $('#luNext', root).addEventListener('click', () => shift(1));
    $('#luCopy', root).addEventListener('click', () => { if (!lastText) return; ctx.copy(lastText, '农历信息已复制'); });
    run();
  };

  /* ======================================================================
     2. 周数 / 年内进度
     ====================================================================== */
  function weekInfo(y, m, d) {
    const dt = new Date(Date.UTC(y, m - 1, d));
    const year = dt.getUTCFullYear();
    const start = Date.UTC(year, 0, 1);
    const dayOfYear = Math.floor((dt.getTime() - start) / 86400000) + 1;
    const daysInYear = ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) ? 366 : 365;
    const weekday = dt.getUTCDay(); // 0 Sun
    const isoDay = weekday === 0 ? 7 : weekday;
    // ISO 周：所在周的周四决定年份
    const thursday = new Date(dt.getTime() + (4 - isoDay) * 86400000);
    const isoYear = thursday.getUTCFullYear();
    const jan1Iso = new Date(Date.UTC(isoYear, 0, 1));
    const firstThursdayDay = 1 + ((4 - (jan1Iso.getUTCDay() || 7) + 7) % 7); // 当年第一个周四的日号（可能 <=0?）
    // 更稳妥：计算周四距 isoYear 1/1 的天数 / 7
    const isoWeek = Math.floor((thursday.getTime() - Date.UTC(isoYear, 0, 1)) / 86400000 / 7) + 1;
    const weeksInIsoYear = (() => {
      const dec28 = new Date(Date.UTC(isoYear, 11, 28));
      const wd = dec28.getUTCDay() || 7;
      const dec28Thu = new Date(dec28.getTime() + (4 - wd) * 86400000);
      return Math.floor((dec28Thu.getTime() - Date.UTC(isoYear, 0, 1)) / 86400000 / 7) + 1;
    })();
    const quarter = Math.floor((m - 1) / 3) + 1;
    const qStart = new Date(Date.UTC(y, (quarter - 1) * 3, 1));
    const qEnd = new Date(Date.UTC(y, quarter * 3, 1));
    const dayOfQuarter = Math.floor((dt.getTime() - qStart.getTime()) / 86400000) + 1;
    const daysInQuarter = Math.round((qEnd.getTime() - qStart.getTime()) / 86400000);
    const daysRemaining = daysInYear - dayOfYear;
    const monthDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const firstWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay() || 7;
    const weekOfMonth = Math.ceil((d + firstWeekday - 1) / 7);
    return { dayOfYear, daysInYear, daysRemaining, weekday: weekday === 0 ? 7 : weekday, weekdayName: ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][weekday], isoWeek, isoYear, weeksInIsoYear, quarter, dayOfQuarter, daysInQuarter, monthDays, weekOfMonth, progress: dayOfYear / daysInYear, daysUntilWeekend: (6 - (weekday === 0 ? 7 : weekday) + 7) % 7 };
  }
  BT.weeknum = function (root, ctx) {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">查看任意日期是年内第几天、ISO 第几周、第几季度，以及本周、本月、本季和全年的进度百分比。适合写周报、排期与倒计时。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="wnDate">日期</label><input class="input input-sm" type="date" id="wnDate" value="${todayStr}"></div>
          <button class="btn btn-ghost btn-sm" type="button" id="wnToday">今天</button>
          <button class="btn btn-ghost btn-sm" type="button" id="wnCopy">复制摘要</button>
        </div>
        <div class="alert alert-error" id="wnError" hidden></div>
        <div class="stat-tiles stat-tiles-wide" id="wnStats"></div>
        <div class="result-box" id="wnHero" tabindex="0"></div>
        <div id="wnBars"></div>
        <div id="wnGrid"></div>
      </div>`;
    const dateEl = $('#wnDate', root), err = $('#wnError', root), stats = $('#wnStats', root), hero = $('#wnHero', root), bars = $('#wnBars', root), grid = $('#wnGrid', root);
    let lastText = '';
    function run() {
      err.hidden = true;
      const v = dateEl.value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) { err.textContent = '请选择有效日期。'; err.hidden = false; return; }
      const [y, m, d] = v.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) { err.textContent = '日期无效。'; err.hidden = false; return; }
      if (y < 1900 || y > 2200) { err.textContent = '请选择 1900–2200 年之间的日期。'; err.hidden = false; return; }
      const w = weekInfo(y, m, d);
      stats.innerHTML = K.statTiles([
        ['ISO 周数', '第 ' + w.isoWeek + ' 周', `${w.isoYear} 年 · 共 ${w.weeksInIsoYear} 周`],
        ['年内第几天', w.dayOfYear + ' / ' + w.daysInYear, '剩余 ' + w.daysRemaining + ' 天'],
        ['季度', 'Q' + w.quarter, `第 ${w.dayOfQuarter} / ${w.daysInQuarter} 天`],
        ['周几', w.weekdayName, '本月第 ' + w.weekOfMonth + ' 周'],
      ], 0);
      hero.innerHTML = `<strong>${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} · ${w.weekdayName}</strong><span>${w.isoYear} 年第 ${w.isoWeek} 周 · 全年已过 ${(w.progress * 100).toFixed(2)}% · 距年末 ${w.daysRemaining} 天</span>`;
      const progressBar = (label, pct, sub) => `<div class="v29-progress-row"><div class="v29-progress-head"><strong>${esc(label)}</strong><span>${esc(sub)}</span></div><div class="v29-progress"><i style="width:${Math.max(0, Math.min(100, pct)).toFixed(1)}%"></i></div></div>`;
      const monthElapsed = d / w.monthDays * 100;
      const weekPct = w.weekday / 7 * 100;
      bars.innerHTML = `<div class="v29-progress-list">` +
        progressBar('年度进度', w.progress * 100, `${w.dayOfYear} / ${w.daysInYear} 天 · ${(w.progress * 100).toFixed(2)}%`) +
        progressBar('季度进度', w.dayOfQuarter / w.daysInQuarter * 100, `Q${w.quarter} 第 ${w.dayOfQuarter} / ${w.daysInQuarter} 天`) +
        progressBar('月度进度', monthElapsed, `${m} 月第 ${d} / ${w.monthDays} 天`) +
        progressBar('本周进度', weekPct, `${w.weekdayName}，一周第 ${w.weekday} 天`) +
        `</div>`;
      const rows = [
        ['公历日期', `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}（${w.weekdayName}）`],
        ['ISO 周编号', `${w.isoYear}-W${String(w.isoWeek).padStart(2, '0')}（该年共 ${w.weeksInIsoYear} 周）`],
        ['年内序号', `第 ${w.dayOfYear} 天 / 共 ${w.daysInYear} 天`],
        ['距年末', `还剩 ${w.daysRemaining} 天`],
        ['季度进度', `Q${w.quarter} · 第 ${w.dayOfQuarter} 天 / 共 ${w.daysInQuarter} 天（${((w.dayOfQuarter / w.daysInQuarter) * 100).toFixed(1)}%）`],
        ['本月', `${m} 月共 ${w.monthDays} 天，这是本月第 ${w.weekOfMonth} 周`],
        ['距周末', w.weekday <= 5 ? `还有 ${6 - w.weekday} 天到周六` : '今天就是周末'],
        ['年进度', `${(w.progress * 100).toFixed(2)}%（剩余 ${(100 - w.progress * 100).toFixed(2)}%）`],
      ];
      grid.innerHTML = `<div class="kv-grid kv-grid-2">${rows.map(([k, val]) => `<div class="kv-card"><span>${esc(k)}</span><strong>${esc(val)}</strong></div>`).join('')}</div>`;
      lastText = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} ${w.weekdayName}：${w.isoYear} 年第 ${w.isoWeek} 周，年内第 ${w.dayOfYear}/${w.daysInYear} 天，Q${w.quarter}，年度进度 ${(w.progress * 100).toFixed(2)}%`;
    }
    dateEl.addEventListener('change', run);
    dateEl.addEventListener('input', run);
    $('#wnToday', root).addEventListener('click', () => { dateEl.value = todayStr; run(); });
    $('#wnCopy', root).addEventListener('click', () => { if (!lastText) return; ctx.copy(lastText, '日期摘要已复制'); });
    run();
  };

  /* ======================================================================
     3. 时长单位换算
     ====================================================================== */
  const DUR_UNITS = [
    ['ns', '纳秒', 1e-9], ['us', '微秒', 1e-6], ['ms', '毫秒', 1e-3], ['s', '秒', 1],
    ['min', '分钟', 60], ['h', '小时', 3600], ['d', '天', 86400], ['wk', '周', 604800],
    ['mo', '月（30.44 天）', 2629800], ['yr', '年（365.25 天）', 31557600], ['decade', '十年', 315576000], ['century', '世纪', 3155760000],
  ];
  const DUR_MAP = Object.fromEntries(DUR_UNITS.map(([id, label, sec]) => [id, { label, sec }]));
  function fmtNum(n) {
    if (!Number.isFinite(n)) return '—';
    if (n === 0) return '0';
    const abs = Math.abs(n);
    if (abs >= 1e15 || abs < 1e-6) return n.toExponential(6).replace('e+', 'e');
    return n.toLocaleString('en-US', { maximumFractionDigits: Math.abs(n) >= 1000 ? 4 : 10 });
  }
  function humanDuration(sec) {
    if (!Number.isFinite(sec)) return '—';
    const neg = sec < 0; sec = Math.abs(sec);
    if (sec < 0.001) return (neg ? '-' : '') + (sec * 1e6).toFixed(1) + ' 微秒';
    const d = Math.floor(sec / 86400);
    let rem = sec - d * 86400;
    const h = Math.floor(rem / 3600); rem -= h * 3600;
    const mi = Math.floor(rem / 60); rem -= mi * 60;
    const s = Math.floor(rem + 1e-9); const ms = Math.round((rem - s) * 1000);
    let out = '';
    if (d) out += d + ' 天 ';
    if (h || out) out += h + ' 小时 ';
    if (mi || out) out += mi + ' 分 ';
    out += s + ' 秒';
    if (ms) out += ' ' + ms + ' 毫秒';
    return (neg ? '-' : '') + out;
  }
  BT.duration = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">在纳秒、微秒、毫秒、秒、分钟、小时、天、周、月、年、十年、世纪之间换算时长，支持两个时长相加、相减与比较，并给出「X 天 X 小时 X 分 X 秒」可读格式。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="duMode">模式</label><select class="select select-sm" id="duMode"><option value="convert" selected>单值换算</option><option value="add">A + B</option><option value="sub">A − B</option><option value="compare">比较 A 与 B</option></select></div>
          <div class="field opt-field"><label class="field-label" for="duTo">结果单位</label><select class="select select-sm" id="duTo">${DUR_UNITS.map(([id, label]) => `<option value="${id}"${id === 'min' ? ' selected' : ''}>${label} (${id})</option>`).join('')}</select></div>
        </div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="duVal">时长 A</label><input class="input input-sm input-mono" id="duVal" type="number" step="any" value="1.5"></div>
          <div class="field opt-field"><label class="field-label" for="duFrom">A 的单位</label><select class="select select-sm" id="duFrom">${DUR_UNITS.map(([id, label]) => `<option value="${id}"${id === 'h' ? ' selected' : ''}>${label} (${id})</option>`).join('')}</select></div>
          <div class="field opt-field"><label class="field-label" for="duVal2">时长 B</label><input class="input input-sm input-mono" id="duVal2" type="number" step="any" value="30" disabled></div>
          <div class="field opt-field"><label class="field-label" for="duFrom2">B 的单位</label><select class="select select-sm" id="duFrom2" disabled>${DUR_UNITS.map(([id, label]) => `<option value="${id}"${id === 'min' ? ' selected' : ''}>${label} (${id})</option>`).join('')}</select></div>
          <button class="btn btn-ghost btn-sm" type="button" id="duSwap">交换 A/B 单位</button>
        </div>
        <div class="alert alert-error" id="duError" hidden></div>
        <div class="result-box" id="duResult" tabindex="0"></div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="duCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="duReset">重置示例</button>
        </div>
        <div id="duTable"></div>
      </div>`;
    const modeEl = $('#duMode', root), toEl = $('#duTo', root), v1 = $('#duVal', root), f1 = $('#duFrom', root), v2 = $('#duVal2', root), f2 = $('#duFrom2', root);
    const err = $('#duError', root), result = $('#duResult', root), table = $('#duTable', root), copyBtn = $('#duCopy', root);
    let lastText = '';
    function run() {
      err.hidden = true;
      const a = parseFloat(v1.value), b = parseFloat(v2.value), mode = modeEl.value, to = DUR_MAP[toEl.value] || DUR_MAP.min;
      const ua = DUR_MAP[f1.value] || DUR_MAP.s, ub = DUR_MAP[f2.value] || DUR_MAP.min;
      const secondOn = mode !== 'convert';
      v2.disabled = !secondOn; f2.disabled = !secondOn;
      if (!Number.isFinite(a)) { err.textContent = '请输入有效的时长 A 数值。'; err.hidden = false; result.textContent = '—'; table.innerHTML = ''; lastText = ''; return; }
      if (secondOn && !Number.isFinite(b)) { err.textContent = '请输入有效的时长 B 数值。'; err.hidden = false; result.textContent = '—'; table.innerHTML = ''; lastText = ''; return; }
      const secA = a * ua.sec;
      if (mode === 'compare') {
        const secB = b * ub.sec;
        const diff = secA - secB;
        const word = Math.abs(diff) < 1e-9 ? '相等' : (diff > 0 ? 'A 大于 B' : 'A 小于 B');
        result.innerHTML = `<strong>${word}</strong><span>A = ${esc(fmtNum(a))} ${esc(ua.label)}（${esc(fmtNum(secA))} 秒） · B = ${esc(fmtNum(b))} ${esc(ub.label)}（${esc(fmtNum(secB))} 秒） · 差值 ${esc(fmtNum(Math.abs(diff)))} 秒</span>`;
        lastText = `${word}：A=${fmtNum(a)} ${ua.label}，B=${fmtNum(b)} ${ub.label}，差值 ${fmtNum(Math.abs(diff))} 秒`;
        table.innerHTML = `<div class="kv-grid kv-grid-2"><div class="kv-card"><span>A 的换算</span><strong>${esc(fmtNum(secA))} 秒 · ${esc(humanDuration(secA))}</strong></div><div class="kv-card"><span>B 的换算</span><strong>${esc(fmtNum(secB))} 秒 · ${esc(humanDuration(secB))}</strong></div></div>`;
        return;
      }
      let totalSec = secA;
      if (mode === 'add') totalSec = secA + b * ub.sec;
      else if (mode === 'sub') totalSec = secA - b * ub.sec;
      const val = totalSec / to.sec;
      const opLabel = mode === 'add' ? `A + B = ${fmtNum(secA)} 秒 + ${fmtNum(b * ub.sec)} 秒` : mode === 'sub' ? `A − B = ${fmtNum(secA)} 秒 − ${fmtNum(b * ub.sec)} 秒` : `${fmtNum(a)} ${ua.label}`;
      result.innerHTML = `<strong>${esc(fmtNum(val))} ${esc(to.label)} <small>(${esc(toEl.value)})</small></strong><span>${esc(opLabel)}</span><span>可读时长：${esc(humanDuration(totalSec))} · 总计 ${esc(fmtNum(totalSec))} 秒</span>`;
      lastText = `${fmtNum(val)} ${to.label} (${toEl.value})\n${opLabel}\n可读时长：${humanDuration(totalSec)}\n总计 ${fmtNum(totalSec)} 秒`;
      const rows = DUR_UNITS.map(([id, label, sec]) => {
        const v = totalSec / sec;
        return `<tr><td>${esc(label)}</td><td class="v29-mono">${esc(id)}</td><td class="v29-num">${esc(fmtNum(v))}</td></tr>`;
      }).join('');
      table.innerHTML = K.table(['单位', '符号', '换算结果'], rows);
    }
    const sched = K.debounce(run, 80);
    [v1, v2].forEach((el) => el.addEventListener('input', sched));
    [modeEl, toEl, f1, f2].forEach((el) => el.addEventListener('change', run));
    $('#duSwap', root).addEventListener('click', () => {
      const t = f1.value; f1.value = f2.value; f2.value = t;
      const tv = v1.value; v1.value = v2.value; v2.value = tv;
      run();
    });
    copyBtn.addEventListener('click', () => { if (!lastText) return ctx.toast('还没有可复制的结果'); ctx.copy(lastText, '换算结果已复制'); });
    $('#duReset', root).addEventListener('click', () => { modeEl.value = 'convert'; toEl.value = 'min'; v1.value = '1.5'; f1.value = 'h'; v2.value = '30'; f2.value = 'min'; run(); });
    run();
  };

  /* ======================================================================
     4. 月相查询
     ====================================================================== */
  const SYNODIC = 29.530588853;
  function moonInfo(y, m, d) {
    const jd = Date.UTC(y, m - 1, d, 12) / 86400000 + 2440587.5;
    const ref = 2451550.26; // 2000-01-06 18:14 UTC 新月
    let age = ((jd - ref) % SYNODIC + SYNODIC) % SYNODIC;
    const phase = age / SYNODIC; // 0..1
    const illumination = (1 - Math.cos(2 * Math.PI * phase)) / 2 * 100;
    let name, emoji;
    if (phase < 0.03 || phase >= 0.97) { name = '新月'; emoji = '🌑'; }
    else if (phase < 0.22) { name = '娥眉月'; emoji = '🌒'; }
    else if (phase < 0.28) { name = '上弦月'; emoji = '🌓'; }
    else if (phase < 0.47) { name = '盈凸月'; emoji = '🌔'; }
    else if (phase < 0.53) { name = '满月'; emoji = '🌕'; }
    else if (phase < 0.72) { name = '亏凸月'; emoji = '🌖'; }
    else if (phase < 0.78) { name = '下弦月'; emoji = '🌗'; }
    else { name = '残月'; emoji = '🌘'; }
    const waxing = phase < 0.5;
    const toFull = phase < 0.5 ? (0.5 - phase) * SYNODIC : (1.5 - phase) * SYNODIC;
    const toNew = phase < 0.03 ? 0 : (1 - phase) * SYNODIC;
    const addDays = (baseY, baseM, baseD, days) => { const t = new Date(Date.UTC(baseY, baseM - 1, baseD) + Math.round(days * 86400000)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`; };
    return { age, phase, illumination, name, emoji, waxing, toFull, toNew, nextFull: addDays(y, m, d, toFull), nextNew: addDays(y, m, d, toNew), synodic: SYNODIC };
  }
  function drawPixelMoon(canvas, phase) {
    const c2d = canvas.getContext('2d');
    if (!c2d) return;
    const N = 16, cell = canvas.width / N;
    c2d.clearRect(0, 0, canvas.width, canvas.height);
    const phi = 2 * Math.PI * phase;
    const cosPhi = Math.cos(phi);
    const waxing = phase < 0.5;
    for (let gy = 0; gy < N; gy++) {
      for (let gx = 0; gx < N; gx++) {
        const x = ((gx + 0.5) / N) * 2 - 1;
        const y = ((gy + 0.5) / N) * 2 - 1;
        const r2 = x * x + y * y;
        if (r2 > 1) continue;
        // 用球面近似判断明暗：月面球体法线 (x, y, sqrt(1-r2))，光源由相位角决定
        const z = Math.sqrt(Math.max(0, 1 - r2));
        // 亮区边界：waxing 亮右侧，waning 亮左侧；用 x > cos(phi)*z 判断
        const xx = waxing ? x : -x;
        const lit = xx > cosPhi * z;
        c2d.fillStyle = lit ? '#D4FF33' : '#1A1A1A';
        c2d.fillRect(Math.floor(gx * cell), Math.floor(gy * cell), Math.ceil(cell) + 0.5, Math.ceil(cell) + 0.5);
      }
    }
    // 像素描边
    c2d.strokeStyle = '#1A1A1A'; c2d.lineWidth = 2;
    c2d.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
  }
  BT.moonphase = function (root, ctx) {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">按平均朔望月（29.530588853 天）计算任意日期的月相、月龄、照亮比例，以及下一次满月与新月日期。像素月亮由 Canvas 本地绘制。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="mpDate">日期</label><input class="input input-sm" type="date" id="mpDate" value="${todayStr}"></div>
          <button class="btn btn-ghost btn-sm" type="button" id="mpToday">今天</button>
          <button class="btn btn-ghost btn-sm" type="button" id="mpPrev">← 前一天</button>
          <button class="btn btn-ghost btn-sm" type="button" id="mpNext">后一天 →</button>
          <button class="btn btn-ghost btn-sm" type="button" id="mpCopy">复制结果</button>
        </div>
        <div class="alert alert-error" id="mpError" hidden></div>
        <div class="v29-moon-wrap">
          <canvas id="mpMoon" width="192" height="192" aria-label="像素月相"></canvas>
          <div class="v29-moon-info">
            <div class="v29-moon-title"><strong id="mpName"></strong><span id="mpEmoji"></span></div>
            <p id="mpDesc"></p>
            <div id="mpStats" class="stat-tiles stat-tiles-wide"></div>
          </div>
        </div>
        <div id="mpGrid"></div>
      </div>`;
    const dateEl = $('#mpDate', root), err = $('#mpError', root), canvas = $('#mpMoon', root), nameEl = $('#mpName', root), emojiEl = $('#mpEmoji', root), desc = $('#mpDesc', root), stats = $('#mpStats', root), grid = $('#mpGrid', root);
    let lastText = '';
    function run() {
      err.hidden = true;
      const v = dateEl.value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) { err.textContent = '请选择有效日期。'; err.hidden = false; return; }
      const [y, m, d] = v.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) { err.textContent = '日期无效。'; err.hidden = false; return; }
      const info = moonInfo(y, m, d);
      nameEl.textContent = info.name;
      emojiEl.textContent = info.emoji;
      desc.textContent = `${info.waxing ? '月相渐盈（盈凸方向）' : '月相渐亏（亏凸方向）'}，距上次新月约 ${info.age.toFixed(2)} 天，照亮比例 ${info.illumination.toFixed(1)}%。`;
      drawPixelMoon(canvas, info.phase);
      stats.innerHTML = K.statTiles([
        ['月龄', info.age.toFixed(2) + ' 天', '朔望周期 ' + SYNODIC.toFixed(3) + ' 天'],
        ['照亮比例', info.illumination.toFixed(1) + '%'],
        ['下次满月', info.nextFull, '约 ' + info.toFull.toFixed(1) + ' 天后'],
        ['下次新月', info.nextNew, info.toNew < 0.05 ? '就是今天' : '约 ' + info.toNew.toFixed(1) + ' 天后'],
      ], 0);
      const rows = [
        ['公历日期', v],
        ['月相名称', `${info.name} ${info.emoji}`],
        ['月龄（距新月天数）', `${info.age.toFixed(2)} 天`],
        ['月相进度', `${(info.phase * 100).toFixed(1)}%（0% 新月 → 50% 满月 → 100% 新月）`],
        ['照亮比例', `${info.illumination.toFixed(1)}%`],
        ['盈亏方向', info.waxing ? '盈（渐圆）' : '亏（渐缺）'],
        ['下次满月', `${info.nextFull}（约 ${info.toFull.toFixed(1)} 天后）`],
        ['下次新月', `${info.nextNew}${info.toNew < 0.05 ? '（今天）' : '（约 ' + info.toNew.toFixed(1) + ' 天后）'}`],
      ];
      grid.innerHTML = `<div class="kv-grid kv-grid-2">${rows.map(([k, val]) => `<div class="kv-card"><span>${esc(k)}</span><strong>${esc(val)}</strong></div>`).join('')}</div>`;
      lastText = `${v} 月相：${info.name}，月龄 ${info.age.toFixed(2)} 天，照亮 ${info.illumination.toFixed(1)}%，下次满月 ${info.nextFull}，下次新月 ${info.nextNew}`;
    }
    function shift(delta) {
      const v = dateEl.value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return;
      const [y, m, d] = v.split('-').map(Number);
      const t = new Date(Date.UTC(y, m - 1, d + delta));
      dateEl.value = `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
      run();
    }
    dateEl.addEventListener('change', run);
    dateEl.addEventListener('input', run);
    $('#mpToday', root).addEventListener('click', () => { dateEl.value = todayStr; run(); });
    $('#mpPrev', root).addEventListener('click', () => shift(-1));
    $('#mpNext', root).addEventListener('click', () => shift(1));
    $('#mpCopy', root).addEventListener('click', () => { if (!lastText) return; ctx.copy(lastText, '月相信息已复制'); });
    run();
  };

  /* ======================================================================
     5. 日出日落计算
     ====================================================================== */
  const SUN_CITIES = [
    ['xiamen', '厦门', 24.4798, 118.0894, 8], ['beijing', '北京', 39.9042, 116.4074, 8], ['shanghai', '上海', 31.2304, 121.4737, 8],
    ['guangzhou', '广州', 23.1291, 113.2644, 8], ['shenzhen', '深圳', 22.5431, 114.0579, 8], ['chengdu', '成都', 30.5728, 104.0668, 8],
    ['hangzhou', '杭州', 30.2741, 120.1551, 8], ['hongkong', '香港', 22.3193, 114.1694, 8], ['taipei', '台北', 25.0330, 121.5654, 8],
    ['tokyo', '东京', 35.6762, 139.6503, 9], ['seoul', '首尔', 37.5665, 126.9780, 9], ['singapore', '新加坡', 1.3521, 103.8198, 8],
    ['london', '伦敦', 51.5074, -0.1278, 0], ['paris', '巴黎', 48.8566, 2.3522, 1], ['berlin', '柏林', 52.5200, 13.4050, 1],
    ['moscow', '莫斯科', 55.7558, 37.6173, 3], ['dubai', '迪拜', 25.2048, 55.2708, 4], ['newyork', '纽约', 40.7128, -74.0060, -5],
    ['losangeles', '洛杉矶', 34.0522, -118.2437, -8], ['sydney', '悉尼', -33.8688, 151.2093, 11],
  ];
  function sunTimes(y, m, d, lat, lon, tz) {
    const N = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000);
    const gamma = 2 * Math.PI / 365 * (N - 1 + 0.5);
    const eqtime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
    const decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
    const latR = lat * Math.PI / 180;
    const zen = 90.833 * Math.PI / 180;
    const cosH = Math.cos(zen) / (Math.cos(latR) * Math.cos(decl)) - Math.tan(latR) * Math.tan(decl);
    const noonMin = 720 - 4 * lon - eqtime + tz * 60;
    function hourAngle(zRad) { const c = Math.cos(zRad) / (Math.cos(latR) * Math.cos(decl)) - Math.tan(latR) * Math.tan(decl); return c; }
    function minsToHHMM(min) { min = ((min % 1440) + 1440) % 1440; const h = Math.floor(min / 60), mm = Math.round(min - h * 60); if (mm === 60) return String((h + 1) % 24).padStart(2, '0') + ':00'; return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); }
    let sunrise, sunset, dayLen, polar = '';
    if (cosH > 1) { polar = '极夜'; sunrise = sunset = '—'; dayLen = 0; }
    else if (cosH < -1) { polar = '极昼'; sunrise = sunset = '—'; dayLen = 24 * 60; }
    else {
      const H = Math.acos(cosH) * 180 / Math.PI;
      sunrise = minsToHHMM(noonMin - 4 * H); sunset = minsToHHMM(noonMin + 4 * H); dayLen = 8 * H;
    }
    const cCiv = hourAngle(96 * Math.PI / 180);
    let civDawn = '—', civDusk = '—';
    if (cCiv <= 1 && cCiv >= -1) { const Hc = Math.acos(cCiv) * 180 / Math.PI; civDawn = minsToHHMM(noonMin - 4 * Hc); civDusk = minsToHHMM(noonMin + 4 * Hc); }
    const cGolden = hourAngle(94 * Math.PI / 180);
    let goldMorn = '—', goldEven = '—';
    if (cGolden <= 1 && cGolden >= -1) { const Hg = Math.acos(cGolden) * 180 / Math.PI; goldMorn = minsToHHMM(noonMin - 4 * Hg); goldEven = minsToHHMM(noonMin + 4 * Hg); }
    return { sunrise, sunset, solarNoon: minsToHHMM(noonMin), dayLenMin: dayLen, dayLenText: `${Math.floor(dayLen / 60)} 小时 ${Math.round(dayLen % 60)} 分`, civilDawn: civDawn, civilDusk: civDusk, goldMorn, goldEven, eqtime, decl: decl * 180 / Math.PI, polar, N };
  }
  BT.suncalc = function (root, ctx) {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">基于 NOAA 简化太阳位置算法，计算指定日期与地点的日出、日落、太阳正午、昼长、民用晨昏蒙影与黄金时刻。选择城市会自动填入经纬度，也可以手动修改。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="scCity">城市预设</label><select class="select select-sm" id="scCity">${SUN_CITIES.map(([id, name]) => `<option value="${id}"${id === 'xiamen' ? ' selected' : ''}>${name}</option>`).join('')}<option value="custom">自定义坐标</option></select></div>
          <div class="field opt-field"><label class="field-label" for="scDate">日期</label><input class="input input-sm" type="date" id="scDate" value="${todayStr}"></div>
          <button class="btn btn-ghost btn-sm" type="button" id="scToday">今天</button>
          <button class="btn btn-ghost btn-sm" type="button" id="scCopy">复制结果</button>
        </div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="scLat">纬度（-90 ~ 90）</label><input class="input input-sm input-mono" id="scLat" type="number" step="0.0001" value="24.4798"></div>
          <div class="field opt-field"><label class="field-label" for="scLon">经度（-180 ~ 180）</label><input class="input input-sm input-mono" id="scLon" type="number" step="0.0001" value="118.0894"></div>
          <div class="field opt-field"><label class="field-label" for="scTz">UTC 偏移（小时）</label><input class="input input-sm input-mono" id="scTz" type="number" step="0.25" value="8"></div>
        </div>
        <div class="alert alert-error" id="scError" hidden></div>
        <div class="stat-tiles stat-tiles-wide" id="scStats"></div>
        <div class="v29-progress-row"><div class="v29-progress-head"><strong id="scDayLabel">昼长</strong><span id="scDayPct"></span></div><div class="v29-progress"><i id="scDayBar" style="width:0%"></i></div></div>
        <div id="scGrid"></div>
      </div>`;
    const cityEl = $('#scCity', root), dateEl = $('#scDate', root), latEl = $('#scLat', root), lonEl = $('#scLon', root), tzEl = $('#scTz', root);
    const err = $('#scError', root), stats = $('#scStats', root), grid = $('#scGrid', root), bar = $('#scDayBar', root), dayLabel = $('#scDayLabel', root), dayPct = $('#scDayPct', root);
    let lastText = '';
    function run() {
      err.hidden = true;
      const v = dateEl.value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) { err.textContent = '请选择有效日期。'; err.hidden = false; return; }
      const [y, m, d] = v.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) { err.textContent = '日期无效。'; err.hidden = false; return; }
      const lat = parseFloat(latEl.value), lon = parseFloat(lonEl.value), tz = parseFloat(tzEl.value);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) { err.textContent = '纬度需要在 -90 到 90 之间。'; err.hidden = false; return; }
      if (!Number.isFinite(lon) || lon < -180 || lon > 180) { err.textContent = '经度需要在 -180 到 180 之间。'; err.hidden = false; return; }
      if (!Number.isFinite(tz) || tz < -14 || tz > 14) { err.textContent = 'UTC 偏移需要在 -14 到 14 之间。'; err.hidden = false; return; }
      const r = sunTimes(y, m, d, lat, lon, tz);
      const cityName = cityEl.options[cityEl.selectedIndex] ? cityEl.options[cityEl.selectedIndex].textContent : '自定义';
      stats.innerHTML = K.statTiles([
        ['日出', r.sunrise, r.polar || '当地标准时间'],
        ['日落', r.sunset, r.polar || '当地标准时间'],
        ['太阳正午', r.solarNoon, '太阳过中天'],
        ['昼长', r.dayLenText, r.polar || '含大气折射修正'],
      ], 0);
      const pct = Math.max(0, Math.min(100, r.dayLenMin / 1440 * 100));
      bar.style.width = pct.toFixed(1) + '%';
      dayLabel.textContent = '昼长占全天比例';
      dayPct.textContent = r.dayLenMin ? `${r.dayLenText} · ${pct.toFixed(1)}%` : r.polar;
      const rows = [
        ['地点', cityName],
        ['日期', `${v}（年内第 ${r.N} 天）`],
        ['经纬度 / 时区', `${lat.toFixed(4)}°, ${lon.toFixed(4)}° · UTC${tz >= 0 ? '+' : ''}${tz}`],
        ['日出 / 日落', `${r.sunrise} / ${r.sunset}`],
        ['太阳正午', r.solarNoon],
        ['昼长', r.dayLenText],
        ['民用晨光始 / 昏影终', `${r.civilDawn} / ${r.civilDusk}（太阳 -6°）`],
        ['黄金时刻（早 / 晚）', `${r.goldMorn} / ${r.goldEven}（太阳 -4°）`],
        ['太阳赤纬', `${r.decl.toFixed(2)}°`],
        ['均时差', `${r.eqtime >= 0 ? '+' : ''}${r.eqtime.toFixed(2)} 分钟`],
      ];
      grid.innerHTML = `<div class="kv-grid kv-grid-2">${rows.map(([k, val]) => `<div class="kv-card"><span>${esc(k)}</span><strong>${esc(val)}</strong></div>`).join('')}</div>`;
      lastText = `${cityName} ${v}：日出 ${r.sunrise}，日落 ${r.sunset}，正午 ${r.solarNoon}，昼长 ${r.dayLenText}`;
    }
    cityEl.addEventListener('change', () => {
      const c = SUN_CITIES.find(([id]) => id === cityEl.value);
      if (c) { latEl.value = c[2]; lonEl.value = c[3]; tzEl.value = c[4]; }
      run();
    });
    [latEl, lonEl, tzEl].forEach((el) => { el.addEventListener('input', () => { cityEl.value = 'custom'; K.debounce(run, 120)(); }); el.addEventListener('change', run); });
    dateEl.addEventListener('change', run);
    dateEl.addEventListener('input', K.debounce(run, 150));
    $('#scToday', root).addEventListener('click', () => { dateEl.value = todayStr; run(); });
    $('#scCopy', root).addEventListener('click', () => { if (!lastText) return ctx.copy(lastText, '日出日落信息已复制'); });
    run();
  };

  /* ======================================================================
     6. 时区列表
     ====================================================================== */
  const TZ_ALIASES = {
    'Asia/Shanghai': '北京 上海 中国 北京时间 china beijing shanghai', 'Asia/Hong_Kong': '香港 hongkong hk', 'Asia/Taipei': '台北 台湾 taipei taiwan',
    'Asia/Tokyo': '东京 日本 tokyo japan', 'Asia/Seoul': '首尔 韩国 seoul korea', 'Asia/Singapore': '新加坡 singapore',
    'Asia/Dubai': '迪拜 阿联酋 dubai uae', 'Europe/London': '伦敦 英国 london uk', 'Europe/Paris': '巴黎 法国 paris france',
    'Europe/Berlin': '柏林 德国 berlin germany', 'Europe/Moscow': '莫斯科 俄罗斯 moscow russia', 'America/New_York': '纽约 美国东部 newyork nyc',
    'America/Los_Angeles': '洛杉矶 旧金山 美国西部 losangeles sanfrancisco', 'America/Chicago': '芝加哥 美国中部 chicago', 'America/Toronto': '多伦多 toronto',
    'America/Vancouver': '温哥华 vancouver', 'Australia/Sydney': '悉尼 澳大利亚 sydney australia', 'Pacific/Auckland': '奥克兰 新西兰 auckland',
    'Asia/Kolkata': '印度 孟买 新德里 mumbai delhi india', 'Asia/Bangkok': '曼谷 泰国 bangkok thailand', 'Asia/Kuala_Lumpur': '吉隆坡 malaysia',
    'UTC': 'utc 协调世界时 格林威治',
  };
  function offsetLabel(tz, date) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(date);
      const nm = parts.find((p) => p.type === 'timeZoneName');
      if (nm) {
        const s = nm.value || 'GMT';
        const m = /^GMT([+-])(\d{1,2})(?::?(\d{2}))?$/.exec(s);
        if (m) return `UTC${m[1]}${String(m[2]).padStart(2, '0')}:${m[3] || '00'}`;
        if (s === 'GMT' || s === 'UTC') return 'UTC+00:00';
        return s.replace('GMT', 'UTC');
      }
    } catch (e) { /* fallback */ }
    // 回退：利用本地时间拼出偏移（仅整点近似）
    try {
      const s = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' }).format(date);
      const m = /GMT([+-])(\d{1,2})(?::?(\d{2}))?/.exec(s);
      if (m) return `UTC${m[1]}${String(m[2]).padStart(2, '0')}:${m[3] || '00'}`;
    } catch (e) { /* ignore */ }
    return 'UTC±??:??';
  }
  function tzTimeText(tz, date) {
    try {
      const fmt = new Intl.DateTimeFormat('zh-CN', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
      return fmt.format(date).replace(/\//g, '-');
    } catch (e) { return '—'; }
  }
  BT.tzlist = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">列出浏览器支持的全部 IANA 时区及其当前本地时间与 UTC 偏移，支持中文城市名或英文时区名搜索（如“上海”“tokyo”“UTC+9”）。点击任意行可复制时区标识。</div>
        <div class="panel-row">
          <div class="field grow"><label class="field-label" for="tzSearch">搜索时区 <span>支持中文城市 / 英文 / 偏移</span></label><input class="input" id="tzSearch" type="search" placeholder="例如：上海、new york、UTC+8、tokyo" autocomplete="off" spellcheck="false"></div>
          <span class="badge badge-acid" id="tzCount"></span>
          <button class="btn btn-ghost btn-sm" type="button" id="tzRefresh">刷新时间</button>
        </div>
        <div class="stat-tiles stat-tiles-wide" id="tzStats"></div>
        <div id="tzTable" class="v29-scroll"></div>
        <p class="hint">时区数据来自浏览器的 <code>Intl.supportedValuesOf('timeZone')</code>；时间与偏移按当前时刻动态计算。</p>
      </div>`;
    const search = $('#tzSearch', root), countEl = $('#tzCount', root), stats = $('#tzStats', root), tableWrap = $('#tzTable', root);
    let zones = [];
    try { if (typeof Intl.supportedValuesOf === 'function') zones = Intl.supportedValuesOf('timeZone'); } catch (e) { /* ignore */ }
    if (!Array.isArray(zones) || !zones.length) zones = Object.keys(TZ_ALIASES).concat(['Europe/Madrid', 'Africa/Cairo', 'America/Sao_Paulo', 'Asia/Jakarta']);
    if (zones.indexOf('UTC') < 0) zones.push('UTC');
    let rows = [];
    function buildRows() {
      const now = new Date();
      rows = zones.map((tz) => {
        const off = offsetLabel(tz, now);
        return { tz, off, time: tzTimeText(tz, now), hay: (tz + ' ' + (TZ_ALIASES[tz] || '') + ' ' + off).toLowerCase() };
      }).sort((a, b) => {
        const parse = (s) => { const m = /UTC([+-])(\d{2}):(\d{2})/.exec(s); if (!m) return 99999; return (m[1] === '-' ? -1 : 1) * (parseInt(m[2], 10) * 60 + parseInt(m[3], 10)); };
        const da = parse(a.off), db = parse(b.off);
        return da - db || a.tz.localeCompare(b.tz);
      });
    }
    function render() {
      const q = search.value.trim().toLowerCase();
      const terms = q.split(/\s+/).filter(Boolean).map((t) => t.replace(/^utc([+-])(\d{1,2})(?::?(\d{2}))?$/, (m, sign, h, min) => `utc${sign}${h.padStart(2, '0')}:${min || '00'}`));
      const list = rows.filter((r) => terms.every((t) => r.hay.indexOf(t) >= 0));
      countEl.textContent = `${list.length} / ${rows.length} 个时区`;
      const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || '—';
      const now = new Date();
      stats.innerHTML = K.statTiles([
        ['本机时区', localTz, offsetLabel(localTz, now)],
        ['本机时间', tzTimeText(localTz, now), '本地'],
        ['时区总数', rows.length + ' 个', 'IANA 数据库'],
        ['当前匹配', list.length + ' 个', q ? '搜索：' + search.value.trim() : '全部显示'],
      ], 0);
      const html = list.map((r) => `<tr class="is-copyable" data-copy="${esc(r.tz)}" data-copy-msg="${esc(r.tz)} 已复制" title="点击复制时区标识"><td><strong>${esc(r.tz)}</strong>${TZ_ALIASES[r.tz] ? `<small class="v29-tz-alias">${esc(TZ_ALIASES[r.tz].split(' ').slice(0, 3).join(' / '))}</small>` : ''}</td><td class="v29-mono">${esc(r.off)}</td><td class="v29-mono">${esc(r.time)}</td></tr>`).join('');
      tableWrap.innerHTML = list.length ? K.table(['时区标识', 'UTC 偏移', '当前当地时间'], html) : '<div class="empty-state"><span class="empty-px"><i></i><i></i><i></i></span><strong>没有匹配的时区</strong><span>试试更短的城市名或时区标识。</span></div>';
    }
    search.addEventListener('input', K.debounce(render, 80));
    $('#tzRefresh', root).addEventListener('click', () => { buildRows(); render(); ctx.toast('已刷新全部时区时间'); });
    tableWrap.addEventListener('click', (e) => { const tr = e.target instanceof Element ? e.target.closest('tr[data-copy]') : null; if (tr) ctx.copy(tr.getAttribute('data-copy') || '', tr.getAttribute('data-copy-msg') || '已复制'); });
    buildRows(); render();
    setInterval(() => { if (document.body.contains(root) && !document.hidden) { buildRows(); render(); } }, 30000);
  };

  /* ======================================================================
     7. 在线闹钟
     ====================================================================== */
  const ALARM_KEY = 'boxwz_alarm_v29';
  BT.alarm = function (root, ctx) {
    const now = new Date();
    const nextMin = new Date(now.getTime() + 60000);
    const defTime = `${String(nextMin.getHours()).padStart(2, '0')}:${String(nextMin.getMinutes()).padStart(2, '0')}`;
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">设置每日闹钟：到点后页面弹出响铃提示并播放合成提示音（需保持页面打开，浏览器可能要求先与页面交互才能发声）。闹钟保存在本机 localStorage，不会上传。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="alTime">响铃时间</label><input class="input input-sm input-mono" id="alTime" type="time" value="${defTime}"></div>
          <div class="field opt-field grow"><label class="field-label" for="alLabel">备注</label><input class="input input-sm" id="alLabel" type="text" maxlength="40" placeholder="例如：起床、会议、喝水" autocomplete="off"></div>
          <button class="btn btn-primary btn-sm" type="button" id="alSet">设置闹钟</button>
          <button class="btn btn-ghost btn-sm" type="button" id="alTest">试听铃声</button>
          <label class="switch" for="alMute"><input type="checkbox" id="alMute"><span class="switch-track" aria-hidden="true"></span><span>静音</span></label>
        </div>
        <div class="alert alert-error" id="alError" hidden></div>
        <div class="result-box" id="alStatus" tabindex="0"></div>
        <div id="alList"></div>
        <p class="hint">提示：闹钟依赖页面定时器，请勿关闭或休眠该标签页；响铃时会显示全屏提示，可点击“停止响铃”或“稍后 5 分钟”。</p>
        <div class="v29-alarm-ring" id="alRing" hidden role="alertdialog" aria-modal="true" aria-label="闹钟响铃">
          <div class="v29-alarm-card">
            <span class="v29-alarm-kicker">ALARM · cfi.ccwu.cc</span>
            <strong id="alRingTime">--:--</strong>
            <span id="alRingLabel">闹钟时间到了</span>
            <div class="panel-actions">
              <button class="btn btn-primary btn-sm" type="button" id="alStop">停止响铃</button>
              <button class="btn btn-ghost btn-sm" type="button" id="alSnooze">稍后 5 分钟</button>
            </div>
          </div>
        </div>
      </div>`;
    const timeEl = $('#alTime', root), labelEl = $('#alLabel', root), err = $('#alError', root), status = $('#alStatus', root), listEl = $('#alList', root);
    const ring = $('#alRing', root), ringTime = $('#alRingTime', root), ringLabel = $('#alRingLabel', root), muteEl = $('#alMute', root);
    let alarms = [];
    let ringing = null;
    let audioCtx = null, beepTimer = 0, snoozeUntil = 0, snoozeAlarm = null, snoozeTimer = 0;
    function load() {
      try {
        const raw = localStorage.getItem(ALARM_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        alarms = Array.isArray(arr) ? arr.filter((a) => a && /^\d{2}:\d{2}$/.test(a.time || '')) : [];
      } catch (e) { alarms = []; }
    }
    function save() { try { localStorage.setItem(ALARM_KEY, JSON.stringify(alarms)); } catch (e) { /* ignore */ } }
    function pad(n) { return String(n).padStart(2, '0'); }
    function dayKey(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
    function nextOccurrence(time, now) {
      const [h, m] = time.split(':').map(Number);
      const c = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
      if (c.getTime() <= now.getTime()) c.setDate(c.getDate() + 1);
      return c;
    }
    function fmtCountdown(ms) {
      if (ms < 0) ms = 0;
      const total = Math.floor(ms / 1000);
      const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
      return `${pad(h)}:${pad(m)}:${pad(s)}`;
    }
    function audio() {
      if (!audioCtx) {
        try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
      }
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    }
    function beep(freq, dur) {
      const ac = audio(); if (!ac) return;
      try {
        const osc = ac.createOscillator(), gain = ac.createGain();
        osc.type = 'square'; osc.frequency.value = freq || 880;
        gain.gain.setValueAtTime(0.0001, ac.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.12, ac.currentTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + (dur || 0.18));
        osc.connect(gain); gain.connect(ac.destination);
        osc.start(); osc.stop(ac.currentTime + (dur || 0.18) + 0.02);
      } catch (e) { /* ignore */ }
    }
    function startBeeps() {
      stopBeeps();
      if (muteEl.checked) return;
      const tick = () => { beep(880, 0.16); setTimeout(() => beep(1170, 0.16), 190); };
      tick();
      beepTimer = setInterval(tick, 850);
    }
    function stopBeeps() { if (beepTimer) { clearInterval(beepTimer); beepTimer = 0; } }
    function startRing(time, label) {
      ringing = { time, label };
      ringTime.textContent = time;
      ringLabel.textContent = label ? label : '闹钟时间到了';
      ring.hidden = false;
      startBeeps();
      // 聚焦“停止”按钮，便于键盘确认
      const stop = $('#alStop', root); if (stop) stop.focus();
    }
    function stopRing() {
      ringing = null; ring.hidden = true; stopBeeps();
      if (snoozeTimer) { clearTimeout(snoozeTimer); snoozeTimer = 0; }
    }
    function renderList() {
      if (!alarms.length) {
        listEl.innerHTML = '<div class="empty-state"><span class="empty-px"><i></i><i></i><i></i></span><strong>还没有闹钟</strong><span>选择时间后点击“设置闹钟”，每天到点提醒。</span></div>';
        return;
      }
      const now = new Date();
      const sorted = alarms.slice().sort((a, b) => a.time.localeCompare(b.time));
      listEl.innerHTML = sorted.map((a) => {
        const next = a.enabled === false ? null : nextOccurrence(a.time, now);
        const diff = next ? next.getTime() - now.getTime() : 0;
        const nextTxt = next ? `下次响铃：${next.getMonth() + 1} 月 ${next.getDate()} 日 ${a.time}（${diff < 86400000 ? '今天/明天' : '约 ' + Math.round(diff / 3600000) + ' 小时后'}，${fmtCountdown(diff)}）` : '已停用';
        return `<div class="v29-alarm-row"><div class="v29-alarm-time">${esc(a.time)}</div><div class="v29-alarm-meta"><strong>${esc(a.label || '闹钟')}</strong><span>${esc(nextTxt)}</span></div><div class="panel-actions"><button class="btn btn-ghost btn-sm" type="button" data-al-toggle="${esc(a.id)}">${a.enabled === false ? '启用' : '停用'}</button><button class="btn btn-ghost btn-sm" type="button" data-al-del="${esc(a.id)}">删除</button></div></div>`;
      }).join('');
    }
    function renderStatus() {
      const now = new Date();
      const active = alarms.filter((a) => a.enabled !== false);
      if (!active.length) { status.innerHTML = '<span class="panel-note">当前没有启用的闹钟。设置一个闹钟后，这里会显示最近一次响铃的倒计时。</span>'; return; }
      let best = null, bestDiff = Infinity;
      active.forEach((a) => { const n = nextOccurrence(a.time, now); const d = n.getTime() - now.getTime(); if (d < bestDiff) { bestDiff = d; best = { a, n }; } });
      const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || '本地时区';
      status.innerHTML = `<strong>下一次响铃：${esc(best.a.time)}${best.a.label ? ' · ' + esc(best.a.label) : ''}</strong><span>倒计时 ${esc(fmtCountdown(bestDiff))} · ${esc(localTz)} · 共 ${active.length} 个启用中的闹钟</span>`;
    }
    function tick() {
      const now = new Date();
      const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      const today = dayKey(now);
      let changed = false;
      if (!ringing) {
        for (const a of alarms) {
          if (a.enabled === false) continue;
          if (a.time === hhmm && now.getSeconds() < 2) {
            const firedKey = today + ' ' + a.time;
            if (a.lastFired !== firedKey) {
              a.lastFired = firedKey; changed = true;
              snoozeUntil = 0; snoozeAlarm = null;
              startRing(a.time, a.label || '闹钟时间到了');
              break;
            }
          }
        }
      }
      // 稍后提醒
      if (!ringing && snoozeUntil && Date.now() >= snoozeUntil) {
        const s = snoozeAlarm; snoozeUntil = 0;
        startRing(s ? s.time : hhmm, (s && s.label ? s.label + ' · ' : '') + '稍后提醒');
      }
      if (changed) save();
      renderStatus();
      if (changed || now.getSeconds() % 5 === 0) renderList();
    }
    $('#alSet', root).addEventListener('click', () => {
      err.hidden = true;
      const t = (timeEl.value || '').trim();
      if (!/^\d{2}:\d{2}$/.test(t)) { err.textContent = '请选择有效的响铃时间（HH:MM）。'; err.hidden = false; return; }
      const [h, m] = t.split(':').map(Number);
      if (h < 0 || h > 23 || m < 0 || m > 59) { err.textContent = '时间超出范围。'; err.hidden = false; return; }
      const label = (labelEl.value || '').trim().slice(0, 40);
      if (alarms.some((a) => a.time === t && (a.label || '') === label)) { ctx.toast('已经有一个相同的闹钟了'); return; }
      alarms.push({ id: 'al_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), time: t, label, enabled: true, createdAt: Date.now() });
      save();
      labelEl.value = '';
      audio(); // 用户手势内尝试解锁音频
      renderStatus(); renderList();
      ctx.toast(`已设置每天 ${t} 的闹钟`);
    });
    listEl.addEventListener('click', (e) => {
      const t = e.target instanceof Element ? e.target.closest('[data-al-del]') : null;
      if (t) { const id = t.getAttribute('data-al-del'); alarms = alarms.filter((a) => a.id !== id); save(); renderStatus(); renderList(); ctx.toast('闹钟已删除'); return; }
      const g = e.target instanceof Element ? e.target.closest('[data-al-toggle]') : null;
      if (g) { const a = alarms.find((x) => x.id === g.getAttribute('data-al-toggle')); if (a) { a.enabled = a.enabled === false; save(); renderStatus(); renderList(); ctx.toast(a.enabled === false ? '已停用闹钟' : '已启用闹钟'); } }
    });
    $('#alTest', root).addEventListener('click', () => { audio(); muteEl.checked ? ctx.toast('当前为静音模式，不会播放铃声') : null; startRing('00:00', '试听铃声（5 秒后自动停止）'); setTimeout(() => { if (ringing && ringing.label && ringing.label.indexOf('试听') >= 0) stopRing(); }, 5000); });
    $('#alStop', root).addEventListener('click', () => { stopRing(); ctx.toast('已停止响铃'); });
    $('#alSnooze', root).addEventListener('click', () => {
      const s = ringing; stopRing();
      if (!s) return;
      snoozeAlarm = { time: s.time, label: s.label };
      snoozeUntil = Date.now() + 5 * 60000;
      ctx.toast('将在 5 分钟后再次响铃');
      renderStatus();
    });
    muteEl.addEventListener('change', () => { if (muteEl.checked) stopBeeps(); else if (ringing) startBeeps(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
    load();
    renderStatus(); renderList(); tick();
    const timer = setInterval(tick, 1000);
    // 卸载清理：页面切走后 interval 仍在但 DOM 已不存在；检查 contains
    const origCleanup = setInterval(() => { if (!document.body.contains(root)) { clearInterval(timer); clearInterval(origCleanup); stopBeeps(); } }, 15000);
  };

  BT._v29daily = { solar2lunar, weekInfo, sunTimes, moonInfo };
})();