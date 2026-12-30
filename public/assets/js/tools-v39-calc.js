/* cfi.ccwu.cc — v3.9.0 Calc Box additions
   prepay   : mortgage prepayment comparison (shorten term vs reduce payment)
   autocost : ICE / hybrid / EV running-cost and total-cost-of-ownership comparison with break-even */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;
  const fmtMoney = (n) => (Number.isFinite(n) ? n : 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtWan = (n) => (Number.isFinite(n) ? (n / 10000).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00') + ' 万元';
  const fmtInt = (n) => Math.round(Number.isFinite(n) ? n : 0).toLocaleString('zh-CN');
  const numVal = (el, def) => { const v = Number(String(el && el.value != null ? el.value : '').replace(/,/g, '').trim()); return Number.isFinite(v) ? v : (def || 0); };

  /* ======================================================================
     prepay — 房贷 / 提前还款对比
     ====================================================================== */
  function mSchedule(P, r, n, type) {
    const rows = []; let bal = P, totalInt = 0;
    if (n <= 0) return { rows: rows, totalInt: 0, monthly: 0, type: type };
    if (type === 'equal') {
      const pay = r === 0 ? P / n : P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
      for (let k = 1; k <= n; k++) {
        const int = bal * r;
        let prin = pay - int;
        if (k === n || prin > bal) prin = bal;
        if (prin < 0) prin = 0;
        bal = Math.max(0, bal - prin);
        totalInt += int;
        rows.push({ k: k, pay: int + prin, int: int, prin: prin, bal: bal });
      }
      return { rows: rows, totalInt: totalInt, monthly: pay, type: type };
    }
    const basePrin = P / n;
    for (let k = 1; k <= n; k++) {
      const int = bal * r;
      const prin = k === n ? bal : Math.min(basePrin, bal);
      bal = Math.max(0, bal - prin);
      totalInt += int;
      rows.push({ k: k, pay: int + prin, int: int, prin: prin, bal: bal });
    }
    return { rows: rows, totalInt: totalInt, monthly: rows[0].pay, type: type };
  }
  function mRemain(bal, r, type, opts) {
    // opts: { monthly (equal) } or { principal (equal-principal) } or { periods (equal / equal-principal reduce) }
    const rows = []; let b = bal, totalInt = 0, k = 0;
    if (b <= 0.005) return { rows: rows, totalInt: 0, months: 0 };
    if (opts.monthly != null) {
      const pay = opts.monthly;
      const maxIter = opts.maxIter || 1200;
      while (b > 0.005 && k < maxIter) {
        const int = b * r;
        let p = pay - int;
        if (p <= 0 && r > 0) { p = b; }
        if (p > b) p = b;
        b = Math.max(0, b - p); k++; totalInt += int;
        rows.push({ k: k, pay: int + p, int: int, prin: p, bal: b });
        if (r === 0 && k > maxIter) break;
      }
    } else if (opts.principal != null) {
      const principal = opts.principal;
      const maxIter = opts.maxIter || 1200;
      while (b > 0.005 && k < maxIter) {
        const int = b * r;
        const p = Math.min(principal, b);
        b = Math.max(0, b - p); k++; totalInt += int;
        rows.push({ k: k, pay: int + p, int: int, prin: p, bal: b });
      }
    } else if (opts.periods != null) {
      const rem = Math.max(1, Math.round(opts.periods));
      if (type === 'equal') {
        const pay = r === 0 ? b / rem : b * r * Math.pow(1 + r, rem) / (Math.pow(1 + r, rem) - 1);
        for (let i = 1; i <= rem; i++) {
          const int = b * r; let p = pay - int;
          if (i === rem || p > b) p = b;
          b = Math.max(0, b - p); k++; totalInt += int;
          rows.push({ k: k, pay: int + p, int: int, prin: p, bal: b });
        }
      } else {
        const principal = b / rem;
        for (let i = 1; i <= rem; i++) {
          const int = b * r; const p = i === rem ? b : Math.min(principal, b);
          b = Math.max(0, b - p); k++; totalInt += int;
          rows.push({ k: k, pay: int + p, int: int, prin: p, bal: b });
        }
      }
    }
    return { rows: rows, totalInt: totalInt, months: rows.length, monthly: rows[0] ? rows[0].pay : 0 };
  }
  function calcPrepay(P, annualRate, years, type, extra, m) {
    const n = Math.round(years * 12), r = annualRate / 100 / 12;
    const base = mSchedule(P, r, n, type);
    const paidRows = base.rows.slice(0, m);
    const paidInt = paidRows.reduce((s, x) => s + x.int, 0);
    const paidTotal = paidRows.reduce((s, x) => s + x.pay, 0);
    const balAfter = paidRows[m - 1].bal;
    const extraApplied = Math.min(extra, balAfter);
    const newBal = Math.max(0, balAfter - extraApplied);
    const remPeriods = n - m;
    const beforeNextPay = base.rows[m] ? base.rows[m].pay : 0;
    // A. shorten term, keep payment level
    let a;
    if (type === 'equal') a = mRemain(newBal, r, type, { monthly: base.monthly, maxIter: Math.max(remPeriods, 1) });
    else a = mRemain(newBal, r, type, { principal: P / n, maxIter: Math.max(remPeriods, 1) });
    // B. keep term, reduce payment
    const b = newBal > 0.005 ? mRemain(newBal, r, type, { periods: remPeriods }) : { rows: [], totalInt: 0, months: 0, monthly: 0 };
    const mk = (res) => ({
      totalInt: paidInt + res.totalInt,
      totalPay: P + paidInt + res.totalInt,
      remainMonths: res.months,
      remainInt: res.totalInt,
      firstMonthly: res.monthly || 0,
      monthlyDrop: Math.max(0, beforeNextPay - (res.monthly || 0)),
      savedInt: Math.max(0, base.totalInt - (paidInt + res.totalInt)),
      savedMonths: Math.max(0, remPeriods - res.months),
    });
    return {
      n: n, m: m, paidInt: paidInt, paidTotal: paidTotal, balAfter: balAfter, extraApplied: extraApplied, newBal: newBal, remPeriods: remPeriods,
      base: { totalInt: base.totalInt, totalPay: P + base.totalInt, monthly: base.monthly, firstPay: base.rows[0].pay, lastPay: base.rows[n - 1].pay },
      beforeNextPay: beforeNextPay,
      a: mk(a), b: mk(b),
    };
  }

  BT.prepay = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="v39-grid-4">
          <div class="field"><label class="field-label" for="pyAmount">贷款总额（万元）</label><input class="input input-mono" id="pyAmount" type="number" min="1" step="1" value="200"></div>
          <div class="field"><label class="field-label" for="pyRate">年利率（%）</label><input class="input input-mono" id="pyRate" type="number" min="0" max="30" step="0.05" value="3.1"></div>
          <div class="field"><label class="field-label" for="pyYears">贷款期限（年）</label><input class="input input-mono" id="pyYears" type="number" min="1" max="50" step="1" value="30"></div>
          <div class="field"><label class="field-label" for="pyMethod">还款方式</label><select class="select" id="pyMethod"><option value="equal" selected>等额本息</option><option value="principal">等额本金</option></select></div>
        </div>
        <div class="v39-grid-4">
          <div class="field"><label class="field-label" for="pyExtra">提前还款金额（万元）</label><input class="input input-mono" id="pyExtra" type="number" min="0" step="0.5" value="30"></div>
          <div class="field"><label class="field-label" for="pyPeriod">提前还款时点 <span>第 N 期月供之后</span></label><input class="input input-mono" id="pyPeriod" type="number" min="1" step="1" value="12"></div>
          <div class="field"><label class="field-label" for="pyUnit">金额单位</label><input class="input" id="pyUnit" type="text" value="示例：200 万 · 3.1% · 30 年 · 第 12 期还 30 万" readonly></div>
          <div class="field"><label class="field-label">&nbsp;</label><div class="chip-row"><button class="btn btn-primary btn-sm" type="button" id="pyRun">重新计算</button><button class="btn btn-ghost btn-sm" type="button" id="pyReset">恢复示例</button></div></div>
        </div>
        <div class="alert alert-error" id="pyError" hidden></div>
        <div class="stat-tiles" id="pyStats" hidden></div>
        <div class="v39-plan-grid" id="pyPlans"></div>
        <div class="result-box" id="pyCompareBox" hidden></div>
        <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="pyCopy">复制对比摘要</button><span class="hint">提前还款后默认月供按剩余本金重新计算，结果不含违约金、手续费与利率调整。</span></div>
        <p class="panel-note"><strong>两种提前还款思路：</strong>「缩短期限、月供不变」通常节省利息更多，适合现金流稳定、想尽快无债的人；「期限不变、减少月供」每月压力更小，适合收入波动或需要现金流的家庭。计算假设：第 N 期月供支付后立即提前还款，之后利率保持不变；等额本金模式下「月供不变」指每月归还的本金不变（月供随剩余本金递减）。请以贷款银行的实际试算为准。</p>
      </div>`;
    const errEl = $('#pyError', root), statsEl = $('#pyStats', root), plansEl = $('#pyPlans', root), compareBox = $('#pyCompareBox', root);
    let summary = '';
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    function planCard(no, title, tag, lines, accent) {
      return `<div class="result-box v39-plan-card${accent ? ' is-accent' : ''}"><div class="result-head"><span class="result-title">${esc(no)} · ${esc(title)}</span><span class="v39-badge ${accent ? 'is-acid' : 'is-muted'}">${esc(tag)}</span></div><div class="v39-kv-grid">${lines.map((l) => `<div><span>${esc(l[0])}</span><strong>${esc(l[1])}</strong></div>`).join('')}</div></div>`;
    }
    function run() {
      showErr('');
      const amountWan = numVal($('#pyAmount', root)), annualRate = numVal($('#pyRate', root)), years = numVal($('#pyYears', root));
      const type = $('#pyMethod', root).value, extraWan = numVal($('#pyExtra', root)), m = Math.round(numVal($('#pyPeriod', root)));
      if (!(amountWan > 0)) { showErr('贷款总额需大于 0 万元。'); statsEl.hidden = true; plansEl.innerHTML = ''; compareBox.hidden = true; return; }
      if (!(years >= 1) || years > 50 || Math.abs(years - Math.round(years)) > 1e-9) { showErr('贷款期限请输入 1–50 之间的整数年。'); statsEl.hidden = true; plansEl.innerHTML = ''; compareBox.hidden = true; return; }
      if (annualRate < 0 || annualRate > 30) { showErr('年利率请输入 0–30% 之间的数值。'); statsEl.hidden = true; plansEl.innerHTML = ''; compareBox.hidden = true; return; }
      if (!(extraWan > 0)) { showErr('提前还款金额需大于 0 万元。'); statsEl.hidden = true; plansEl.innerHTML = ''; compareBox.hidden = true; return; }
      const n = Math.round(years * 12);
      if (m < 1 || m >= n) { showErr('提前还款时点需在第 1 期到第 ' + (n - 1) + ' 期之间（不含最后一期）。'); statsEl.hidden = true; plansEl.innerHTML = ''; compareBox.hidden = true; return; }
      const P = amountWan * 10000, extra = extraWan * 10000;
      let res;
      try { res = calcPrepay(P, annualRate, years, type, extra, m); }
      catch (e) { showErr('计算失败：' + (e.message || '输入数值异常')); return; }
      const isEqual = type === 'equal';
      const methodName = isEqual ? '等额本息' : '等额本金';
      const extraNote = res.extraApplied < extra - 0.01 ? '（输入金额超过剩余本金，按剩余本金 ' + fmtWan(res.extraApplied) + ' 结清）' : '';
      statsEl.hidden = false;
      statsEl.innerHTML = K.statTiles([
        ['原计划总利息', fmtWan(res.base.totalInt), methodName + ' · 首月 ' + fmtMoney(res.base.firstPay) + ' 元'],
        ['方案 A 缩短期限', '省 ' + fmtWan(res.a.savedInt), '缩短 ' + res.a.savedMonths + ' 个月（约 ' + (res.a.savedMonths / 12).toFixed(1) + ' 年）'],
        ['方案 B 减少月供', '省 ' + fmtWan(res.b.savedInt), '月供减少 ' + fmtMoney(res.b.monthlyDrop) + ' 元'],
        ['提前还款', fmtWan(res.extraApplied), '第 ' + m + ' 期后 · 剩余本金 ' + fmtWan(res.newBal)],
      ], 0);
      const baseMonthlyText = isEqual ? fmtMoney(res.base.monthly) + ' 元' : '首月 ' + fmtMoney(res.base.firstPay) + ' 元（逐月递减）';
      const aMonthlyText = isEqual ? fmtMoney(res.a.firstMonthly || 0) + ' 元' : '首期 ' + fmtMoney(res.a.firstMonthly || 0) + ' 元（逐月递减）';
      const bMonthlyText = isEqual ? fmtMoney(res.b.firstMonthly || 0) + ' 元' : '首期 ' + fmtMoney(res.b.firstMonthly || 0) + ' 元（逐月递减）';
      plansEl.innerHTML = [
        planCard('原计划', '不提前还款', methodName, [
          ['月供', baseMonthlyText], ['贷款期数', res.n + ' 期'], ['总利息', fmtWan(res.base.totalInt)], ['总还款', fmtWan(res.base.totalPay)],
        ], false),
        planCard('方案 A', '缩短期限 · 月供不变' + (isEqual ? '' : '本金'), '通常更省息', [
          ['提前还款后月供', aMonthlyText], ['剩余期数', res.a.remainMonths + ' 期（原 ' + res.remPeriods + ' 期）'], ['节省利息', fmtWan(res.a.savedInt)], ['总利息', fmtWan(res.a.totalInt)], ['总还款', fmtWan(res.a.totalPay)], ['期限缩短', res.a.savedMonths + ' 个月'],
        ], true),
        planCard('方案 B', '期限不变 · 减少月供', '现金流更松', [
          ['提前还款后月供', bMonthlyText], ['剩余期数', res.b.remainMonths + ' 期（不变）'], ['节省利息', fmtWan(res.b.savedInt)], ['总利息', fmtWan(res.b.totalInt)], ['总还款', fmtWan(res.b.totalPay)], ['月供减少', fmtMoney(res.b.monthlyDrop) + ' 元'],
        ], false),
      ].join('');
      const diffAB = res.a.savedInt - res.b.savedInt;
      let advice;
      if (res.newBal <= 0.005) advice = '提前还款金额已覆盖全部剩余本金，贷款在第 ' + m + ' 期后结清；相比原计划节省利息 ' + fmtWan(res.a.savedInt) + '，少还 ' + res.remPeriods + ' 期。';
      else advice = '同样提前还 ' + fmtWan(res.extraApplied) + '，方案 A 比方案 B 多省利息 ' + fmtWan(Math.abs(diffAB)) + '，代价是前 ' + Math.max(0, res.b.remainMonths - res.a.remainMonths) + ' 个月仍按原月供还款；方案 B 则把月供降低 ' + fmtMoney(res.b.monthlyDrop) + ' 元。';
      let cmp = `第 ${m} 期月供后剩余本金：${fmtWan(res.balAfter)}；提前还款 ${fmtWan(res.extraApplied)}${extraNote} 后剩余本金 ${fmtWan(res.newBal)}（原剩余 ${res.remPeriods} 期）。${advice}`;
      compareBox.hidden = false;
      compareBox.innerHTML = `<div class="result-head"><span class="result-title">怎么选？</span><span class="hint">以固定利率估算</span></div><p>${esc(cmp)}</p><pre class="result-pre" id="pySteps">${esc(summaryText())}</pre>`;
      summary = summaryText();
      function summaryText() {
        return ['cfi.ccwu.cc · 提前还款对比', `贷款：${amountWan} 万元 · ${annualRate}% · ${years} 年（${methodName}）`, `提前还款：第 ${m} 期月供后还 ${extraWan} 万元${extraNote}`,
          `原计划：总利息 ${fmtWan(res.base.totalInt)}，总还款 ${fmtWan(res.base.totalPay)}`,
          `方案 A（缩短期限）：节省利息 ${fmtWan(res.a.savedInt)}，缩短 ${res.a.savedMonths} 个月，剩余 ${res.a.remainMonths} 期，总利息 ${fmtWan(res.a.totalInt)}`,
          `方案 B（减少月供）：节省利息 ${fmtWan(res.b.savedInt)}，月供减少 ${fmtMoney(res.b.monthlyDrop)} 元，总利息 ${fmtWan(res.b.totalInt)}`,
          `结论：${cmp}`].join('\n');
      }
      $('#pySteps', root).textContent = summary;
    }
    root.addEventListener('input', K.debounce(run, 180));
    root.addEventListener('change', run);
    $('#pyRun', root).addEventListener('click', run);
    $('#pyReset', root).addEventListener('click', () => {
      $('#pyAmount', root).value = '200'; $('#pyRate', root).value = '3.1'; $('#pyYears', root).value = '30'; $('#pyMethod', root).value = 'equal'; $('#pyExtra', root).value = '30'; $('#pyPeriod', root).value = '12'; run();
    });
    $('#pyCopy', root).addEventListener('click', () => { if (!summary) return ctx.toast('没有可复制的摘要'); ctx.copy(summary, '对比摘要已复制'); });
    run();
  };

  /* ======================================================================
     autocost — 通勤 / 油电成本对比
     ====================================================================== */
  function hueToRgb(p, q, t) {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }

  BT.autocost = function (root, ctx) {
    const CAR_DEFS = [
      { key: 'Ice', name: '燃油车', fuel: true, unit: 'L/100km', color: '#3A2E2A', defaults: { price: 15, use: 7.5, maint: 1800, ins: 4500, resale: 50 } },
      { key: 'Hev', name: '混动（HEV/PHEV）', fuel: true, unit: 'L/100km', color: '#3B6E5C', defaults: { price: 17.5, use: 4.8, maint: 1600, ins: 5000, resale: 48 } },
      { key: 'Ev', name: '纯电（BEV）', fuel: false, unit: 'kWh/100km', color: '#6C9A00', defaults: { price: 19, use: 15, maint: 800, ins: 5500, resale: 38 } },
    ];
    const carCard = (d) => `
      <div class="calc-card v39-car-card">
        <div class="calc-card-head"><span class="v39-car-dot" style="background:${d.color}"></span><strong>${esc(d.name)}</strong><span class="hint">${d.fuel ? '用油' : '用电'}</span></div>
        <div class="v39-car-fields">
          <div class="field"><label class="field-label" for="ac${d.key}Price">购车价（万元）</label><input class="input input-mono input-sm" id="ac${d.key}Price" type="number" min="0" step="0.5" value="${d.defaults.price}"></div>
          <div class="field"><label class="field-label" for="ac${d.key}Use">能耗（${d.unit}）</label><input class="input input-mono input-sm" id="ac${d.key}Use" type="number" min="0" step="0.1" value="${d.defaults.use}"></div>
          <div class="field"><label class="field-label" for="ac${d.key}Maint">保养 / 年（元）</label><input class="input input-mono input-sm" id="ac${d.key}Maint" type="number" min="0" step="100" value="${d.defaults.maint}"></div>
          <div class="field"><label class="field-label" for="ac${d.key}Ins">保险 / 年（元）</label><input class="input input-mono input-sm" id="ac${d.key}Ins" type="number" min="0" step="100" value="${d.defaults.ins}"></div>
          <div class="field"><label class="field-label" for="ac${d.key}Resale">${'{YEARS}'} 年后残值率（%）</label><input class="input input-mono input-sm" id="ac${d.key}Resale" type="number" min="0" max="100" step="1" value="${d.defaults.resale}"></div>
        </div>
      </div>`;
    root.innerHTML = `
      <div class="panel v39">
        <div class="v39-grid-4">
          <div class="field"><label class="field-label" for="acKm">每年行驶里程（km）</label><input class="input input-mono" id="acKm" type="number" min="1000" step="1000" value="15000"></div>
          <div class="field"><label class="field-label" for="acYears">使用年限（年）</label><input class="input input-mono" id="acYears" type="number" min="1" max="20" step="1" value="5"></div>
          <div class="field"><label class="field-label" for="acFuelPrice">油价（元 / L）</label><input class="input input-mono" id="acFuelPrice" type="number" min="0" step="0.1" value="7.8"></div>
          <div class="field"><label class="field-label" for="acElecPrice">综合电价（元 / kWh）</label><input class="input input-mono" id="acElecPrice" type="number" min="0" step="0.05" value="0.6"></div>
        </div>
        <div class="v39-car-grid" id="acCars">${CAR_DEFS.map(carCard).join('')}</div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="acRun">重新计算</button>
          <button class="btn btn-ghost btn-sm" type="button" id="acReset">恢复示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="acCopy">复制对比摘要</button>
          <span class="hint">默认值是示例假设，可改成你自己的车价、能耗与费用</span>
        </div>
        <div class="alert alert-error" id="acError" hidden></div>
        <div class="stat-tiles" id="acStats" hidden></div>
        <div class="result-box" id="acTableBox" hidden></div>
        <div class="result-box" id="acBreakBox" hidden></div>
        <p class="panel-note"><strong>口径说明：</strong>年使用成本 = 能源费（里程 × 能耗 × 油价/电价）+ 年保养 + 年保险；N 年总拥有成本（TCO）= 购车价 − N 年后残值 + 年使用成本 × N。回本线按「总拥有成本追平燃油车」计算：固定差额（折旧差）÷ 每公里使用成本差，再换算为每年里程。不计贷款利息、购置税/补贴差异、牌照、充电桩安装、停车/路桥、维修波动与资金时间价值；残值率为假设，不是任何具体车型的报价或投资建议。</p>
      </div>`;
   ['Ice', 'Hev', 'Ev'].forEach((k) => { const el = $('#ac' + k + 'Resale', root); if (el && el.previousElementSibling) el.previousElementSibling.textContent = '5 年后残值率（%）'; });
    const errEl = $('#acError', root), statsEl = $('#acStats', root), tableBox = $('#acTableBox', root), breakBox = $('#acBreakBox', root);
    let summary = '';
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    function compute() {
      const km = numVal($('#acKm', root)), years = Math.round(numVal($('#acYears', root))), fuelPrice = numVal($('#acFuelPrice', root)), elecPrice = numVal($('#acElecPrice', root));
      if (!(km > 0)) throw new Error('每年行驶里程需大于 0 km。');
      if (!(years >= 1) || years > 20) throw new Error('使用年限请输入 1–20 年的整数。');
      if (fuelPrice < 0 || elecPrice < 0) throw new Error('油价与电价不能为负数。');
      // sync year-dependent label
      CAR_DEFS.forEach((d) => { const el = $('#ac' + d.key + 'Resale', root); if (el && el.previousElementSibling) el.previousElementSibling.textContent = years + ' 年后残值率（%）'; });
      const cars = CAR_DEFS.map((d) => {
        const price = numVal($('#ac' + d.key + 'Price', root)), use = numVal($('#ac' + d.key + 'Use', root)), maint = numVal($('#ac' + d.key + 'Maint', root)), ins = numVal($('#ac' + d.key + 'Ins', root)), resale = numVal($('#ac' + d.key + 'Resale', root));
        if (price < 0 || use < 0 || maint < 0 || ins < 0 || resale < 0 || resale > 100) throw new Error(d.name + ' 的购车价 / 能耗 / 费用 / 残值率存在无效数值（残值率需在 0–100%）。');
        const unitPrice = d.fuel ? fuelPrice : elecPrice;
        const energyPerKm = use / 100 * unitPrice;
        const annualEnergy = energyPerKm * km;
        const annualRunning = annualEnergy + maint + ins;
        const purchase = price * 10000, residual = purchase * resale / 100, dep = purchase - residual;
        const total = dep + annualRunning * years;
        return Object.assign({}, d, { priceWan: price, use: use, maint: maint, ins: ins, resale: resale, energyPerKm: energyPerKm, annualEnergy: annualEnergy, annualRunning: annualRunning, purchase: purchase, residual: residual, dep: dep, total: total, perKmTotal: total / (km * years) });
      });
      const ice = cars[0], hev = cars[1], ev = cars[2];
      function compareToIce(c) {
        const fixedDiff = c.dep - ice.dep;
        const annualSave = ice.annualRunning - c.annualRunning;
        const perKmSave = annualSave / km;
        let totalKm = null, annualKm = null;
        if (fixedDiff <= 0) { totalKm = 0; annualKm = 0; }
        else if (perKmSave > 0) { totalKm = fixedDiff / perKmSave; annualKm = totalKm / years; }
        return { fixedDiff: fixedDiff, annualSave: annualSave, perKmSave: perKmSave, totalKm: totalKm, annualKm: annualKm, yearsAtCurrentKm: totalKm == null ? null : totalKm / km, deltaTotal: c.total - ice.total };
      }
      return { km: km, years: years, fuelPrice: fuelPrice, elecPrice: elecPrice, cars: cars, hevCmp: compareToIce(hev), evCmp: compareToIce(ev) };
    }
    function fmtBreakLine(name, cmp, km, years) {
      if (cmp.fixedDiff <= 0) return `${name}的购车折旧已不高于燃油车，TCO 从第 0 公里起就不吃亏。`;
      if (cmp.totalKm == null) return `${name}每年使用成本没有低于燃油车（节省 ${fmtMoney(cmp.annualSave)} 元/年），按当前假设无法通过使用成本回本。`;
      const yrs = cmp.yearsAtCurrentKm;
      const within = yrs <= years;
      return `${name}需先多承担 ${fmtWan(cmp.fixedDiff)} 折旧差额，但每年使用成本省 ${fmtWan(cmp.annualSave)}（约 ${fmtMoney(cmp.perKmSave * 100)} 元/100km）。回本线：累计约 ${fmtInt(cmp.totalKm)} km，折合每年 ${fmtInt(cmp.annualKm)} km；按你设定的 ${fmtInt(km)} km/年，约 ${yrs.toFixed(1)} 年回本（${within ? '在 ' + years + ' 年使用期内已回本' : '超出 ' + years + ' 年使用期，暂未回本'}）。`;
    }
    function run() {
      showErr('');
      let data;
      try { data = compute(); }
      catch (e) { showErr(e.message || '输入有误'); statsEl.hidden = true; tableBox.hidden = true; breakBox.hidden = true; return; }
      const { km, years, cars, hevCmp, evCmp } = data;
      const ice = cars[0], hev = cars[1], ev = cars[2];
      const fmtCmpTile = (cmp) => (cmp.deltaTotal <= 0 ? 'N 年省 ' : 'N 年多 ') + fmtWan(Math.abs(cmp.deltaTotal));
      statsEl.hidden = false;
      statsEl.innerHTML = K.statTiles([
        ['燃油车年使用成本', '¥' + fmtInt(ice.annualRunning), '能源 ¥' + fmtInt(ice.annualEnergy) + ' · 保养 ¥' + fmtInt(ice.maint) + ' · 保险 ¥' + fmtInt(ice.ins)],
        ['每公里能源成本', '油 ' + ice.energyPerKm.toFixed(2) + ' / 电 ' + ev.energyPerKm.toFixed(2) + ' 元', '混动 ' + hev.energyPerKm.toFixed(2) + ' 元/km'],
        ['混动 vs 燃油车', (hevCmp.annualSave >= 0 ? '年省 ' : '年多花 ') + '¥' + fmtInt(Math.abs(hevCmp.annualSave)), years + ' 年总成本：' + fmtCmpTile(hevCmp) + (hevCmp.annualKm == null ? ' · 难回本' : ' · 回本线 ' + fmtInt(hevCmp.annualKm) + ' km/年')],
        ['纯电 vs 燃油车', (evCmp.annualSave >= 0 ? '年省 ' : '年多花 ') + '¥' + fmtInt(Math.abs(evCmp.annualSave)), years + ' 年总成本：' + fmtCmpTile(evCmp) + (evCmp.annualKm == null ? ' · 难回本' : ' · 回本线 ' + fmtInt(evCmp.annualKm) + ' km/年')],
      ], 0);
      const rows = [
        ['购车价', '¥' + fmtInt(ice.purchase), '¥' + fmtInt(hev.purchase), '¥' + fmtInt(ev.purchase)],
        [years + ' 年后残值（' + ice.resale + '% / ' + hev.resale + '% / ' + ev.resale + '%）', '¥' + fmtInt(ice.residual), '¥' + fmtInt(hev.residual), '¥' + fmtInt(ev.residual)],
        ['折旧成本（购车 − 残值）', '¥' + fmtInt(ice.dep), '¥' + fmtInt(hev.dep), '¥' + fmtInt(ev.dep)],
        ['年能源费（' + fmtInt(km) + ' km）', '¥' + fmtInt(ice.annualEnergy), '¥' + fmtInt(hev.annualEnergy), '¥' + fmtInt(ev.annualEnergy)],
        ['年保养 + 保险', '¥' + fmtInt(ice.maint + ice.ins), '¥' + fmtInt(hev.maint + hev.ins), '¥' + fmtInt(ev.maint + ev.ins)],
        ['年使用成本', '¥' + fmtInt(ice.annualRunning), '¥' + fmtInt(hev.annualRunning), '¥' + fmtInt(ev.annualRunning)],
        [years + ' 年总拥有成本（TCO）', '¥' + fmtInt(ice.total), '¥' + fmtInt(hev.total), '¥' + fmtInt(ev.total)],
        ['每公里综合成本', ice.perKmTotal.toFixed(3) + ' 元', hev.perKmTotal.toFixed(3) + ' 元', ev.perKmTotal.toFixed(3) + ' 元'],
        ['相比燃油车（' + years + ' 年 TCO）', '基准', (hev.total <= ice.total ? '省 ' : '多 ') + '¥' + fmtInt(Math.abs(hev.total - ice.total)), (ev.total <= ice.total ? '省 ' : '多 ') + '¥' + fmtInt(Math.abs(ev.total - ice.total))],
      ];
      tableBox.hidden = false;
      tableBox.innerHTML = `<div class="result-head"><span class="result-title">${years} 年总拥有成本对比</span><span class="hint">${fmtInt(km)} km/年 · 油价 ${data.fuelPrice} 元/L · 电价 ${data.elecPrice} 元/kWh</span></div><div class="v39-table-wrap"><table class="v39-table v39-car-table"><thead><tr><th>项目</th><th><span class="v39-car-dot" style="background:${ice.color}"></span>燃油车</th><th><span class="v39-car-dot" style="background:${hev.color}"></span>混动</th><th><span class="v39-car-dot" style="background:${ev.color}"></span>纯电</th></tr></thead><tbody>${rows.map((r, i) => `<tr${i === 6 || i === 8 ? ' class="is-strong"' : ''}><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td></tr>`).join('')}</tbody></table></div>`;
      const lineHev = fmtBreakLine('混动', hevCmp, km, years);
      const lineEv = fmtBreakLine('纯电', evCmp, km, years);
      breakBox.hidden = false;
      breakBox.innerHTML = `<div class="result-head"><span class="result-title">回本线分析</span><span class="hint">总拥有成本追平燃油车</span></div><div class="v39-finding is-info"><strong>混动 vs 燃油车</strong><span>${esc(lineHev)}</span></div><div class="v39-finding is-info"><strong>纯电 vs 燃油车</strong><span>${esc(lineEv)}</span></div>`;
      summary = ['cfi.ccwu.cc · 通勤油电成本对比', `假设：${km} km/年 · 持有 ${years} 年 · 油价 ${data.fuelPrice} 元/L · 电价 ${data.elecPrice} 元/kWh`,
        ...cars.map((c) => `${c.name}：购车 ¥${fmtInt(c.purchase)}，年使用 ¥${fmtInt(c.annualRunning)}，${years} 年 TCO ¥${fmtInt(c.total)}，每公里 ${c.perKmTotal.toFixed(3)} 元`),
        `混动 vs 燃油：${lineHev}`, `纯电 vs 燃油：${lineEv}`].join('\n');
    }
    root.addEventListener('input', K.debounce(run, 180));
    root.addEventListener('change', run);
    $('#acRun', root).addEventListener('click', run);
    $('#acReset', root).addEventListener('click', () => {
      $('#acKm', root).value = '15000'; $('#acYears', root).value = '5'; $('#acFuelPrice', root).value = '7.8'; $('#acElecPrice', root).value = '0.6';
      CAR_DEFS.forEach((d) => { $('#ac' + d.key + 'Price', root).value = d.defaults.price; $('#ac' + d.key + 'Use', root).value = d.defaults.use; $('#ac' + d.key + 'Maint', root).value = d.defaults.maint; $('#ac' + d.key + 'Ins', root).value = d.defaults.ins; $('#ac' + d.key + 'Resale', root).value = d.defaults.resale; });
      run();
    });
    $('#acCopy', root).addEventListener('click', () => { if (!summary) return ctx.toast('没有可复制的摘要'); ctx.copy(summary, '对比摘要已复制'); });
    run();
  };
})();