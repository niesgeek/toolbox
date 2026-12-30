/* ==========================================================================
   cfi.ccwu.cc — Calc Box v2 additions (percent, loan, bmi, bmr, age, datecalc,
   discount, tip, vat, salary, fuel, compound)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;
  const money = (n, d) => (Number.isFinite(n) ? n : 0).toLocaleString('zh-CN', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d });
  const numOf = (el, def) => { const v = Number(String(el.value).replace(/,/g, '').trim()); return Number.isFinite(v) ? v : (def || 0); };

  /* ---------- 百分比计算 ---------- */
  BT.percent = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="calc-grid">
          <div class="calc-card">
            <div class="calc-card-head"><span class="badge badge-acid">01</span><strong>求百分之几</strong><span class="hint">X 的 Y% 是多少</span></div>
            <div class="form-row"><div class="field grow"><label class="field-label" for="pcA1">数值 X</label><input class="input input-mono" id="pcA1" type="number" value="250" step="any"></div><div class="field grow"><label class="field-label" for="pcA2">百分比 Y (%)</label><input class="input input-mono" id="pcA2" type="number" value="18" step="any"></div></div>
            <div class="calc-result"><strong id="pcR1">—</strong><span id="pcF1"></span></div>
          </div>
          <div class="calc-card">
            <div class="calc-card-head"><span class="badge badge-acid">02</span><strong>求占比</strong><span class="hint">X 占 Y 的百分之几</span></div>
            <div class="form-row"><div class="field grow"><label class="field-label" for="pcB1">部分 X</label><input class="input input-mono" id="pcB1" type="number" value="45" step="any"></div><div class="field grow"><label class="field-label" for="pcB2">总量 Y</label><input class="input input-mono" id="pcB2" type="number" value="200" step="any"></div></div>
            <div class="calc-result"><strong id="pcR2">—</strong><span id="pcF2"></span></div>
          </div>
          <div class="calc-card">
            <div class="calc-card-head"><span class="badge badge-acid">03</span><strong>求变化率</strong><span class="hint">从 X 变到 Y，增长或下降了百分之几</span></div>
            <div class="form-row"><div class="field grow"><label class="field-label" for="pcC1">原值 X</label><input class="input input-mono" id="pcC1" type="number" value="100" step="any"></div><div class="field grow"><label class="field-label" for="pcC2">新值 Y</label><input class="input input-mono" id="pcC2" type="number" value="125" step="any"></div></div>
            <div class="calc-result"><strong id="pcR3">—</strong><span id="pcF3"></span></div>
          </div>
          <div class="calc-card">
            <div class="calc-card-head"><span class="badge badge-acid">04</span><strong>涨跌后数值</strong><span class="hint">X 增加或减少 Y% 后是多少</span></div>
            <div class="form-row"><div class="field grow"><label class="field-label" for="pcD1">原值 X</label><input class="input input-mono" id="pcD1" type="number" value="200" step="any"></div><div class="field grow"><label class="field-label" for="pcD2">变化 Y (%)</label><input class="input input-mono" id="pcD2" type="number" value="15" step="any"></div><div class="field field-narrow"><label class="field-label" for="pcD3">方向</label><select class="select" id="pcD3"><option value="1">增加</option><option value="-1">减少</option></select></div></div>
            <div class="calc-result"><strong id="pcR4">—</strong><span id="pcF4"></span></div>
          </div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="pcCopy">复制全部结果</button><button class="btn btn-ghost btn-sm" type="button" id="pcReset">恢复示例</button></div>
        <div class="result-box"><div class="result-head"><span class="result-title">计算过程</span></div><pre class="result-pre" id="pcSteps"></pre></div>
        <p class="hint">百分比本质是「除以 100」：18% = 0.18。变化率公式为 (新值 − 原值) ÷ 原值 × 100%，注意区分「增长了 20%」与「增长到 120%」。</p>
      </div>`;
    const ids = ['pcA1', 'pcA2', 'pcB1', 'pcB2', 'pcC1', 'pcC2', 'pcD1', 'pcD2', 'pcD3'];
    const el = (id) => $('#' + id, root);
    let summary = '';
    function run() {
      const x = numOf(el('pcA1')), y = numOf(el('pcA2'));
      const r1 = x * y / 100;
      $('#pcR1', root).textContent = x.toLocaleString('zh-CN', { maximumFractionDigits: 6 }) + ' × ' + y + '% = ' + r1.toLocaleString('zh-CN', { maximumFractionDigits: 6 });
      $('#pcF1', root).textContent = `公式：${x} × ${y} ÷ 100 = ${Number(r1.toFixed(6))}`;
      const p = numOf(el('pcB1')), t = numOf(el('pcB2'));
      if (t === 0) { $('#pcR2', root).textContent = '总量不能为 0'; $('#pcF2', root).textContent = '请填写非零的总量 Y'; }
      else { const r2 = p / t * 100; $('#pcR2', root).textContent = Number(r2.toFixed(4)) + '%'; $('#pcF2', root).textContent = `公式：${p} ÷ ${t} × 100% = ${Number(r2.toFixed(4))}%`; }
      const oldV = numOf(el('pcC1')), newV = numOf(el('pcC2'));
      if (oldV === 0) { $('#pcR3', root).textContent = '原值不能为 0'; $('#pcF3', root).textContent = '变化率的分母不能为 0'; }
      else { const chg = (newV - oldV) / Math.abs(oldV) * 100; $('#pcR3', root).textContent = (chg > 0 ? '+' : '') + Number(chg.toFixed(4)) + '%'; $('#pcF3', root).textContent = `${chg > 0 ? '增长' : chg < 0 ? '下降' : '持平'} ${Math.abs(Number(chg.toFixed(4)))}%（${newV - oldV >= 0 ? '+' : ''}${Number((newV - oldV).toFixed(6))}）`; }
      const base = numOf(el('pcD1')), pct = numOf(el('pcD2')), dir = Number(el('pcD3').value);
      const r4 = base * (1 + dir * pct / 100);
      $('#pcR4', root).textContent = Number(r4.toFixed(6)).toLocaleString('zh-CN', { maximumFractionDigits: 6 });
      $('#pcF4', root).textContent = `公式：${base} × (1 ${dir > 0 ? '+' : '−'} ${Math.abs(pct)}%) = ${Number(r4.toFixed(6))}`;
      $('#pcSteps', root).textContent = [
        `① ${x} 的 ${y}% = ${x} × ${y} / 100 = ${Number(r1.toFixed(6))}`,
        `② ${p} 占 ${t} 的比例 = ${t === 0 ? '—' : Number((p / t * 100).toFixed(4)) + '%'}`,
        `③ 从 ${oldV} 到 ${newV} 的变化率 = (${newV} − ${oldV}) / ${oldV} × 100% = ${oldV === 0 ? '—' : (newV - oldV) / Math.abs(oldV) * 100 >= 0 ? '+' : ''}${oldV === 0 ? '' : Number(((newV - oldV) / Math.abs(oldV) * 100).toFixed(4)) + '%'}`,
        `④ ${base} ${dir > 0 ? '增加' : '减少'} ${Math.abs(pct)}% = ${base} × (1 ${dir > 0 ? '+' : '−'} ${Math.abs(pct)} / 100) = ${Number(r4.toFixed(6))}`,
      ].join('\n');
      summary = $('#pcSteps', root).textContent;
    }
    root.addEventListener('input', K.debounce(run, 80));
    $('#pcCopy', root).addEventListener('click', () => ctx.copy(summary, '百分比计算结果已复制'));
    $('#pcReset', root).addEventListener('click', () => { const vals = { pcA1: 250, pcA2: 18, pcB1: 45, pcB2: 200, pcC1: 100, pcC2: 125, pcD1: 200, pcD2: 15, pcD3: '1' }; ids.forEach((id) => { el(id).value = vals[id]; }); run(); ctx.toast('已恢复示例数值'); });
    run();
  };

  /* ---------- 贷款计算器 ---------- */
  BT.loan = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="lnAmount">贷款金额（元）</label><input class="input input-mono" id="lnAmount" type="number" min="0" step="1000" value="1000000"></div>
          <div class="field"><label class="field-label" for="lnRate">年利率（%）</label><input class="input input-mono" id="lnRate" type="number" min="0" step="0.05" value="3.6"></div>
          <div class="field field-narrow"><label class="field-label" for="lnYears">期限（年）</label><input class="input input-mono" id="lnYears" type="number" min="1" max="50" step="1" value="30"></div>
        </div>
        <div class="panel-row">
          <div class="seg" id="lnTypes"><button class="is-active" type="button" data-ln="equal">等额本息</button><button type="button" data-ln="principal">等额本金</button><button type="button" data-ln="interest">先息后本</button></div>
          <div class="chip-row"><span class="micro-label">快捷</span><button class="chip" type="button" data-ln-preset="1000000,3.6,30">100 万 · 3.6% · 30 年</button><button class="chip" type="button" data-ln-preset="500000,3.1,20">50 万 · 3.1% · 20 年</button><button class="chip" type="button" data-ln-preset="200000,2.8,10">20 万 · 2.8% · 10 年</button></div>
        </div>
        <div class="stat-tiles" id="lnStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">还款概览</span><span class="hint" id="lnMeta"></span></div>
          <div class="kv-grid kv-grid-2" id="lnGrid"></div>
        </div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">按年汇总</span></div><div id="lnYearly"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">逐月明细</span><span class="hint">最多显示前 360 期</span></div><div id="lnMonthly" style="max-height:420px;overflow:auto"></div></div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="lnCopy">复制还款摘要</button><button class="btn btn-ghost btn-sm" type="button" id="lnCsv">下载逐月明细 CSV</button></div>
        <p class="hint">等额本息：每月还款额相同，前期利息占比高；等额本金：每月归还相同本金，月供逐月递减，总利息更少；先息后本：每月只还利息，最后一期一次性归还本金（总利息最高）。结果按固定利率估算，实际以合同为准。</p>
      </div>`;
    const amountEl = $('#lnAmount', root), rateEl = $('#lnRate', root), yearsEl = $('#lnYears', root), stats = $('#lnStats', root), grid = $('#lnGrid', root), yearlyEl = $('#lnYearly', root), monthlyEl = $('#lnMonthly', root), meta = $('#lnMeta', root);
    let type = 'equal', lastSummary = '', lastCsv = '';
    function calc() {
      const P = Math.max(0, numOf(amountEl, 0));
      const annual = Math.max(0, numOf(rateEl, 0)) / 100;
      const years = Math.max(1, Math.min(50, Math.floor(numOf(yearsEl, 1))));
      const n = years * 12, r = annual / 12;
      const rows = [];
      let totalInterest = 0, firstPay = 0, lastPay = 0, maxPay = 0, minPay = Infinity;
      if (type === 'equal') {
        const monthly = r === 0 ? P / n : P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
        let bal = P;
        for (let i = 1; i <= n; i++) {
          const interest = bal * r;
          let principal = monthly - interest;
          if (i === n) principal = bal;
          bal = Math.max(0, bal - principal);
          rows.push({ i, pay: principal + interest, principal, interest, bal });
          totalInterest += interest;
        }
        firstPay = lastPay = monthly;
      } else if (type === 'principal') {
        const prin = P / n; let bal = P;
        for (let i = 1; i <= n; i++) {
          const interest = bal * r;
          const pay = prin + interest;
          bal = Math.max(0, bal - prin);
          rows.push({ i, pay, principal: prin, interest, bal });
          totalInterest += interest;
        }
        firstPay = rows[0].pay; lastPay = rows[rows.length - 1].pay;
      } else {
        const monthlyInt = P * r;
        for (let i = 1; i <= n; i++) {
          const interest = monthlyInt;
          const principal = i === n ? P : 0;
          rows.push({ i, pay: interest + principal, principal, interest, bal: i === n ? 0 : P });
          totalInterest += interest;
        }
        firstPay = monthlyInt; lastPay = monthlyInt + P;
      }
      rows.forEach((row) => { maxPay = Math.max(maxPay, row.pay); minPay = Math.min(minPay, row.pay); });
      const totalPay = P + totalInterest;
      const typeName = { equal: '等额本息', principal: '等额本金', interest: '先息后本' }[type];
      stats.innerHTML = K.statTiles([
        [type === 'principal' ? '首月月供' : type === 'interest' ? '每月利息' : '每月月供', '¥' + money(firstPay), type === 'principal' ? '每月递减 ¥' + money(rows[0].principal * r) : type === 'interest' ? '最后一期 ¥' + money(lastPay) : '固定月供'],
        ['总利息', '¥' + money(totalInterest), '占本金 ' + (P ? (totalInterest / P * 100).toFixed(1) : '0.0') + '%'],
        ['总还款', '¥' + money(totalPay), '本金 + 利息'],
        ['还款期数', String(n), years + ' 年 · 年利率 ' + (annual * 100).toFixed(2) + '%'],
      ], 1);
      meta.textContent = typeName + ' · 首月 ¥' + money(firstPay) + ' · 末月 ¥' + money(lastPay);
      grid.innerHTML = K.kv([
        ['还款方式', typeName],
        ['贷款本金', '¥' + money(P, 0)],
        ['年利率 / 月利率', (annual * 100).toFixed(3) + '% / ' + (r * 100).toFixed(4) + '%'],
        ['总还款', '¥' + money(totalPay)],
        ['总利息', '¥' + money(totalInterest)],
        ['利息占比', P ? (totalInterest / totalPay * 100).toFixed(2) + '%' : '—'],
        ['最高月供', '¥' + money(maxPay)],
        ['最低月供', '¥' + money(minPay)],
      ], true);
      // yearly aggregates
      const yearMap = [];
      rows.forEach((row) => {
        const yi = Math.floor((row.i - 1) / 12);
        if (!yearMap[yi]) yearMap[yi] = { year: yi + 1, pay: 0, principal: 0, interest: 0, bal: 0 };
        yearMap[yi].pay += row.pay; yearMap[yi].principal += row.principal; yearMap[yi].interest += row.interest; yearMap[yi].bal = row.bal;
      });
      yearlyEl.innerHTML = K.table(['年份', '年还款', '年本金', '年利息', '年末剩余本金'], yearMap.map((y) => `<tr><td class="mono">第 ${y.year} 年</td><td class="mono">${money(y.pay, 0)}</td><td class="mono">${money(y.principal, 0)}</td><td class="mono">${money(y.interest, 0)}</td><td class="mono">${money(y.bal, 0)}</td></tr>`).join(''));
      monthlyEl.innerHTML = K.table(['期数', '月供', '本金', '利息', '剩余本金'], rows.slice(0, 360).map((row) => `<tr><td class="mono">${row.i}</td><td class="mono">${money(row.pay)}</td><td class="mono">${money(row.principal)}</td><td class="mono">${money(row.interest)}</td><td class="mono">${money(row.bal)}</td></tr>`).join(''));
      lastSummary = `【${typeName}】贷款本金 ¥${money(P, 0)}，年利率 ${(annual * 100).toFixed(2)}%，期限 ${years} 年（${n} 期）\n首月月供：¥${money(firstPay)}${type === 'equal' ? '（固定）' : '，末月 ¥' + money(lastPay)}\n总利息：¥${money(totalInterest)}（占本金 ${P ? (totalInterest / P * 100).toFixed(2) : '0'}%）\n总还款：¥${money(totalPay)}`;
      lastCsv = '期数,月供,本金,利息,剩余本金\n' + rows.map((row) => [row.i, row.pay.toFixed(2), row.principal.toFixed(2), row.interest.toFixed(2), row.bal.toFixed(2)].join(',')).join('\n');
    }
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-ln]') : null;
      if (b) { type = b.dataset.ln; $$('[data-ln]', root).forEach((x) => x.classList.toggle('is-active', x === b)); calc(); return; }
      const p = e.target instanceof Element ? e.target.closest('[data-ln-preset]') : null;
      if (p) { const [a, r, y] = p.dataset.lnPreset.split(','); amountEl.value = a; rateEl.value = r; yearsEl.value = y; calc(); }
    });
    [amountEl, rateEl, yearsEl].forEach((x) => x.addEventListener('input', K.debounce(calc, 120)));
    $('#lnCopy', root).addEventListener('click', () => ctx.copy(lastSummary, '还款摘要已复制'));
    $('#lnCsv', root).addEventListener('click', () => ctx.download('box-loan-schedule.csv', '\uFEFF' + lastCsv, 'text/csv;charset=utf-8'));
    calc();
  };

  /* ---------- BMI 计算器 ---------- */
  BT.bmi = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="bmHeight">身高（cm）</label><input class="input input-mono" id="bmHeight" type="number" min="50" max="260" step="0.5" value="172"></div>
          <div class="field grow"><label class="field-label" for="bmWeight">体重（kg）</label><input class="input input-mono" id="bmWeight" type="number" min="10" max="400" step="0.1" value="68"></div>
          <div class="field field-narrow"><label class="field-label" for="bmStd">判定标准</label><select class="select" id="bmStd"><option value="cn" selected>中国成人标准</option><option value="who">WHO 国际标准</option></select></div>
        </div>
        <div class="bmi-hero">
          <div class="bmi-value" id="bmValue">—</div>
          <div class="bmi-cat" id="bmCat">—</div>
          <div class="bmi-gauge"><div class="bmi-zones"><i style="flex:18.5;background:#cfe8ff"></i><i style="flex:5.5;background:#D4FF33"></i><i style="flex:4;background:#ffe08a"></i><i style="flex:12;background:#ffc2b8"></i></div><div class="bmi-marker" id="bmMarker" style="left:0%"></div><div class="bmi-ticks"><span>15</span><span>18.5</span><span>24</span><span>28</span><span>35</span></div></div>
        </div>
        <div class="stat-tiles" id="bmStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">健康体重区间</span></div><div class="kv-grid" id="bmGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">BMI 分级表</span></div><div id="bmTable"></div></div>
        </div>
        <div class="alert alert-info" id="bmTip">BMI 只反映身高与体重的比例，无法区分肌肉与脂肪。健身人群、孕妇、儿童与老年人应结合体脂率、腰围等指标综合判断。</div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="bmCopy">复制结果</button></div>
      </div>`;
    const hEl = $('#bmHeight', root), wEl = $('#bmWeight', root), stdEl = $('#bmStd', root), valueEl = $('#bmValue', root), catEl = $('#bmCat', root), marker = $('#bmMarker', root), stats = $('#bmStats', root), grid = $('#bmGrid', root), table = $('#bmTable', root), tip = $('#bmTip', root);
    let summary = '';
    const CN = [[18.5, '偏瘦', '体重过低，建议适当增加营养摄入与力量训练。'], [24, '正常', '体重处于健康范围，继续保持均衡饮食与规律运动。'], [28, '超重', '体重略高，建议控制精制碳水与油脂，增加有氧运动。'], [Infinity, '肥胖', '建议在医生或营养师指导下制定减重计划。']];
    const WHO = [[18.5, '偏瘦', '体重过低，建议适当增加营养摄入。'], [25, '正常', '体重处于健康范围。'], [30, '超重', '体重偏高，建议控制饮食并增加运动。'], [Infinity, '肥胖', '建议咨询医生或营养师。']];
    function run() {
      const h = numOf(hEl, 0) / 100, w = numOf(wEl, 0);
      if (h < 0.5 || h > 2.6 || w < 10 || w > 400) {
        valueEl.textContent = '—'; catEl.textContent = '请输入合理的身高与体重'; stats.innerHTML = ''; grid.innerHTML = ''; table.innerHTML = ''; summary = ''; return;
      }
      const bmi = w / (h * h);
      const rules = stdEl.value === 'cn' ? CN : WHO;
      const row = rules.find((r) => bmi < r[0]) || rules[rules.length - 1];
      const minW = rules[0][0] * h * h, maxW = rules[1][0] * h * h;
      valueEl.textContent = bmi.toFixed(1);
      catEl.textContent = row[1] + ' · BMI ' + bmi.toFixed(2);
      catEl.className = 'bmi-cat cat-' + (row[1] === '偏瘦' ? 'low' : row[1] === '正常' ? 'ok' : row[1] === '超重' ? 'warn' : 'bad');
      const pct = Math.max(0, Math.min(100, (bmi - 15) / (35 - 15) * 100));
      marker.style.left = pct + '%';
      const prime = bmi / 22;
      const stdWeight = Math.round(((Number(hEl.value) || 0) - 105) * 10) / 10;
      stats.innerHTML = K.statTiles([
        ['BMI', bmi.toFixed(2), row[1]],
        ['BMI Prime', prime.toFixed(2), 'BMI ÷ 22（上限 1.0）'],
        ['健康体重区间', minW.toFixed(1) + ' – ' + maxW.toFixed(1) + ' kg', '对应 ' + rules[0][0] + ' – ' + rules[1][0]],
        ['与上限差值', w > maxW ? '+' + (w - maxW).toFixed(1) + ' kg' : (w < minW ? '-' + (minW - w).toFixed(1) + ' kg' : '0 kg'), w > maxW ? '超出健康上限' : w < minW ? '低于健康下限' : '在区间内'],
      ], 0);
      grid.innerHTML = K.kv([
        ['身高', Number(hEl.value).toFixed(1) + ' cm'],
        ['体重', w.toFixed(1) + ' kg'],
        ['BMI 指数', bmi.toFixed(2)],
        ['体型判定', row[1]],
        ['健康体重下限', minW.toFixed(1) + ' kg'],
        ['健康体重上限', maxW.toFixed(1) + ' kg'],
        ['标准体重（身高−105）', stdWeight.toFixed(1) + ' kg'],
        ['BMI Prime', prime.toFixed(2)],
      ], true);
      table.innerHTML = K.table(['分级', 'BMI 范围', '说明'], rules.map((r, i) => {
        const lo = i === 0 ? 0 : rules[i - 1][0];
        const range = r[0] === Infinity ? '≥ ' + lo : (i === 0 ? '< ' + r[0] : lo + ' – ' + r[0]);
        const active = r[1] === row[1];
        return `<tr${active ? ' class="row-active"' : ''}><td><strong>${r[1]}</strong>${active ? ' <span class="badge badge-acid">当前</span>' : ''}</td><td class="mono">${range}</td><td>${r[2]}</td></tr>`;
      }).join(''));
      tip.innerHTML = '<strong>健康提示：</strong>' + row[2] + ' BMI 只反映身高与体重的比例，无法区分肌肉与脂肪；健身人群、孕妇、儿童与老年人应结合体脂率、腰围等指标综合判断。';
      summary = `身高 ${Number(hEl.value)} cm · 体重 ${w} kg\nBMI：${bmi.toFixed(2)}（${row[1]}，${stdEl.value === 'cn' ? '中国标准' : 'WHO 标准'}）\n健康体重区间：${minW.toFixed(1)} – ${maxW.toFixed(1)} kg\n标准体重（身高−105）：${stdWeight.toFixed(1)} kg`;
    }
    [hEl, wEl, stdEl].forEach((x) => x.addEventListener('input', K.debounce(run, 90)));
    stdEl.addEventListener('change', run);
    $('#bmCopy', root).addEventListener('click', () => ctx.copy(summary, 'BMI 结果已复制'));
    run();
  };

  /* ---------- 基础代谢 BMR ---------- */
  BT.bmr = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="seg" id="brmSex"><button class="is-active" type="button" data-bmr-sex="m">男</button><button type="button" data-bmr-sex="f">女</button></div>
          <div class="field grow"><label class="field-label" for="brmAge">年龄（岁）</label><input class="input input-mono" id="brmAge" type="number" min="10" max="100" value="28"></div>
          <div class="field grow"><label class="field-label" for="brmHeight">身高（cm）</label><input class="input input-mono" id="brmHeight" type="number" min="100" max="250" value="172"></div>
          <div class="field grow"><label class="field-label" for="brmWeight">体重（kg）</label><input class="input input-mono" id="brmWeight" type="number" min="25" max="300" step="0.1" value="68"></div>
          <div class="field"><label class="field-label" for="brmAct">活动水平</label><select class="select" id="brmAct"><option value="1.2">久坐少动（×1.2）</option><option value="1.375" selected>轻度活动（×1.375）</option><option value="1.55">中度活动（×1.55）</option><option value="1.725">高度活动（×1.725）</option><option value="1.9">极高活动（×1.9）</option></select></div>
        </div>
        <div class="stat-tiles" id="brmStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">热量目标</span></div><div id="brmTargets"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">宏量营养素建议</span><span class="hint">按维持热量估算</span></div><div id="brmMacro"></div></div>
        </div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">不同活动水平下的每日消耗</span><span class="hint">点击任意行复制</span></div>
          <div id="brmTable"></div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="brmCopy">复制摘要</button></div>
        <p class="hint">BMR 采用 Mifflin-St Jeor 公式估算：男性 = 10×体重 + 6.25×身高 − 5×年龄 + 5；女性 = 10×体重 + 6.25×身高 − 5×年龄 − 161。TDEE = BMR × 活动系数。结果为统计估算，仅供饮食与训练规划参考。</p>
      </div>`;
    const sexEl = { v: 'm' };
    const ageEl = $('#brmAge', root), hEl = $('#brmHeight', root), wEl = $('#brmWeight', root), actEl = $('#brmAct', root), stats = $('#brmStats', root), targets = $('#brmTargets', root), macro = $('#brmMacro', root), table = $('#brmTable', root);
    let summary = '';
    const ACTS = [['1.2', '久坐少动', '几乎不运动，办公室工作'], ['1.375', '轻度活动', '每周 1–3 次轻运动'], ['1.55', '中度活动', '每周 3–5 次中等运动'], ['1.725', '高度活动', '每周 6–7 次高强度训练'], ['1.9', '极高活动', '体力劳动或每天两次训练']];
    function run() {
      const age = numOf(ageEl, 28), h = numOf(hEl, 172), w = numOf(wEl, 68), act = Number(actEl.value) || 1.375;
      const bmr = 10 * w + 6.25 * h - 5 * age + (sexEl.v === 'm' ? 5 : -161);
      const tdee = bmr * act;
      const lose = tdee - 500, gain = tdee + 300;
      stats.innerHTML = K.statTiles([
        ['基础代谢 BMR', Math.round(bmr) + ' kcal', '静息状态下每日最低消耗'],
        ['每日总消耗 TDEE', Math.round(tdee) + ' kcal', '活动系数 ×' + act],
        ['减脂目标', Math.round(lose) + ' kcal', '每日缺口约 500 kcal'],
        ['增肌目标', Math.round(gain) + ' kcal', '每日盈余约 300 kcal'],
      ], 1);
      targets.innerHTML = K.table(['目标', '每日热量', '相对维持', '预计每周体重变化'], [
        ['激进减脂', Math.round(tdee - 750) + ' kcal', '−750 kcal', '约 −0.65 kg'],
        ['稳健减脂', Math.round(lose) + ' kcal', '−500 kcal', '约 −0.45 kg'],
        ['维持体重', Math.round(tdee) + ' kcal', '0 kcal', '基本不变'],
        ['干净增肌', Math.round(gain) + ' kcal', '+300 kcal', '约 +0.25 kg'],
        ['增肌期上限', Math.round(tdee + 500) + ' kcal', '+500 kcal', '约 +0.4 kg（含脂肪）'],
      ].map((r) => `<tr><td><strong>${r[0]}</strong></td><td class="mono">${r[1]}</td><td class="mono">${r[2]}</td><td>${r[3]}</td></tr>`).join(''));
      const protein = Math.round(w * 1.6), fat = Math.round(tdee * 0.25 / 9), carb = Math.round((tdee - protein * 4 - fat * 9) / 4);
      macro.innerHTML = K.kv([
        ['蛋白质（1.6 g/kg）', protein + ' g / 天（' + protein * 4 + ' kcal）'],
        ['脂肪（25% 热量）', fat + ' g / 天（' + fat * 9 + ' kcal）'],
        ['碳水化合物（剩余）', Math.max(0, carb) + ' g / 天（' + Math.max(0, carb) * 4 + ' kcal）'],
        ['饮水建议', (w * 30 / 1000).toFixed(1) + ' – ' + (w * 35 / 1000).toFixed(1) + ' L / 天'],
      ], true);
      table.innerHTML = K.table(['活动水平', '系数', 'TDEE（kcal/天）', '说明'], ACTS.map(([f, name, desc]) => `<tr${Number(f) === act ? ' class="row-active"' : ''}><td><strong>${name}</strong></td><td class="mono">×${f}</td><td class="mono">${Math.round(bmr * Number(f))}</td><td>${desc}${Number(f) === act ? ' <span class="badge badge-acid">当前</span>' : ''}</td></tr>`).join(''));
      summary = `BMR（基础代谢）：${Math.round(bmr)} kcal/天\nTDEE（每日总消耗）：${Math.round(tdee)} kcal/天（活动系数 ${act}）\n减脂参考：${Math.round(lose)} kcal/天\n增肌参考：${Math.round(gain)} kcal/天\n蛋白质 ${protein}g · 脂肪 ${fat}g · 碳水 ${Math.max(0, carb)}g`;
    }
    $('#brmSex', root).addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-bmr-sex]') : null;
      if (!b) return;
      sexEl.v = b.dataset.bmrSex;
      $$('[data-bmr-sex]', root).forEach((x) => x.classList.toggle('is-active', x === b));
      run();
    });
    [ageEl, hEl, wEl, actEl].forEach((x) => x.addEventListener('input', K.debounce(run, 90)));
    actEl.addEventListener('change', run);
    $('#brmCopy', root).addEventListener('click', () => ctx.copy(summary, 'BMR 摘要已复制'));
    run();
  };

  /* ---------- 年龄计算器 ---------- */
  BT.age = function (root, ctx) {
    const today = new Date();
    const pad = K.pad2;
    const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="agBirth">出生日期</label><input class="input" id="agBirth" type="date" value="1995-06-15" max="2100-12-31"></div>
          <div class="field grow"><label class="field-label" for="agTo">计算到日期 <span>默认今天</span></label><input class="input" id="agTo" type="date" value="${iso(today)}"></div>
        </div>
        <div class="chip-row"><span class="micro-label">快捷</span><button class="chip" type="button" id="agToday">计算到今天</button><button class="chip" type="button" data-ag-birth="2000-01-01">2000-01-01</button><button class="chip" type="button" data-ag-birth="1995-06-15">1995-06-15</button><button class="chip" type="button" data-ag-birth="2026-12-23">2026-12-23</button></div>
        <div class="alert alert-error" id="agError" hidden></div>
        <div class="stat-tiles" id="agStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">精确年 / 月 / 日</span></div><div class="kv-grid" id="agGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">生日与星座</span></div><div class="kv-grid" id="agGrid2"></div></div>
        </div>
        <div class="prog-wrap">
          <div class="prog-head"><span>按 80 岁计算的人生进度</span><span id="agLifePct">—</span></div>
          <div class="prog"><i id="agLifeBar" style="width:0%"></i></div>
          <div class="prog-foot"><span id="agLifeStart">—</span><span id="agLifeEnd">—</span></div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="agCopy">复制结果</button></div>
        <p class="hint">周岁按公历生日精确计算（未到今年生日则减一岁）；总天数按本地日期差计算，不含出生当天；下次生日若遇 2 月 29 日会顺延到 3 月 1 日显示。</p>
      </div>`;
    const birthEl = $('#agBirth', root), toEl = $('#agTo', root), err = $('#agError', root), stats = $('#agStats', root), grid = $('#agGrid', root), grid2 = $('#agGrid2', root), bar = $('#agLifeBar', root);
    let summary = '';
    const ZODIAC = [[1, 20, '摩羯座'], [2, 19, '水瓶座'], [3, 21, '双鱼座'], [4, 20, '白羊座'], [5, 21, '金牛座'], [6, 22, '双子座'], [7, 23, '巨蟹座'], [8, 23, '狮子座'], [9, 23, '处女座'], [10, 24, '天秤座'], [11, 23, '天蝎座'], [12, 22, '射手座'], [12, 32, '摩羯座']];
    function parseDate(v) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); if (!m) return null; const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])); return (d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3])) ? d : null; }
    function run() {
      err.hidden = true;
      const b = parseDate(birthEl.value), t = parseDate(toEl.value);
      if (!b || !t) { err.textContent = '请选择有效的出生日期与计算日期。'; err.hidden = false; stats.innerHTML = ''; grid.innerHTML = ''; grid2.innerHTML = ''; bar.style.width = '0%'; summary = ''; return; }
      if (b > t) { err.textContent = '出生日期不能晚于计算日期。'; err.hidden = false; stats.innerHTML = ''; grid.innerHTML = ''; grid2.innerHTML = ''; bar.style.width = '0%'; summary = ''; return; }
      const msDay = 86400000;
      const days = Math.round((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / msDay);
      let years = t.getFullYear() - b.getFullYear();
      let months = t.getMonth() - b.getMonth();
      let dd = t.getDate() - b.getDate();
      if (dd < 0) { months--; const prevMonthDays = new Date(t.getFullYear(), t.getMonth(), 0).getDate(); dd += prevMonthDays; }
      if (months < 0) { years--; months += 12; }
      // next birthday
      let next = new Date(t.getFullYear(), b.getMonth(), b.getDate());
      if (b.getMonth() === 1 && b.getDate() === 29 && next.getMonth() !== 1) next = new Date(t.getFullYear(), 2, 1);
      if (next < t) { next = new Date(t.getFullYear() + 1, b.getMonth(), b.getDate()); if (b.getMonth() === 1 && b.getDate() === 29 && next.getMonth() !== 1) next = new Date(t.getFullYear() + 1, 2, 1); }
      const nextDays = Math.round((Date.UTC(next.getFullYear(), next.getMonth(), next.getDate()) - Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())) / msDay);
      const isBirthday = nextDays === 0;
      const wd = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][next.getDay()];
      const zodiac = (() => { const md = t.getMonth() + 1, day = t.getDate(); for (const z of ZODIAC) { if (md < z[0] || (md === z[0] && day < z[1])) return z[2]; } return '摩羯座'; })();
      const totalMonths = years * 12 + months;
      const totalHours = days * 24;
      const lifeTotalDays = 80 * 365.2425;
      const lifePct = Math.max(0, Math.min(100, days / lifeTotalDays * 100));
      bar.style.width = lifePct.toFixed(2) + '%';
      stats.innerHTML = K.statTiles([
        ['周岁', years + ' 岁', years + ' 年 ' + months + ' 个月 ' + dd + ' 天'],
        ['出生天数', days.toLocaleString('en-US'), '约 ' + (days / 7).toFixed(1) + ' 周'],
        ['下次生日', isBirthday ? '就是今天' : nextDays + ' 天后', iso(next) + ' ' + wd],
        ['人生进度', lifePct.toFixed(1) + '%', '按 80 岁 · 已过 ' + (days / 365.2425).toFixed(1) + ' 年'],
      ], 1);
      grid.innerHTML = K.kv([
        ['精确年龄', years + ' 岁 ' + months + ' 个月 ' + dd + ' 天'],
        ['总月数', totalMonths.toLocaleString('en-US') + ' 个月'],
        ['总周数', (days / 7).toFixed(1) + ' 周'],
        ['总小时', totalHours.toLocaleString('en-US') + ' 小时'],
        ['总分钟', (days * 1440).toLocaleString('en-US') + ' 分钟'],
        ['总秒数', (days * 86400).toLocaleString('en-US') + ' 秒'],
        ['出生星期', ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][b.getDay()]],
        ['计算日期星期', ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][t.getDay()]],
      ], true);
      grid2.innerHTML = K.kv([
        ['星座', zodiac],
        ['下次生日日期', iso(next)],
        ['下次生日星期', wd],
        ['生日倒计时', isBirthday ? '今天生日快乐！' : nextDays + ' 天'],
        ['满整十岁', (Math.floor(years / 10) * 10) + ' 岁'],
        ['下一个整百天', (Math.ceil((days + 1) / 100) * 100) + ' 天（还有 ' + (Math.ceil((days + 1) / 100) * 100 - days) + ' 天）'],
        ['出生年月日', `${b.getFullYear()} 年 ${b.getMonth() + 1} 月 ${b.getDate()} 日`],
        ['生肖（年份）', ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'][(b.getFullYear() - 4) % 12 < 0 ? (b.getFullYear() - 4) % 12 + 12 : (b.getFullYear() - 4) % 12]],
      ], true);
      $('#agLifePct', root).textContent = lifePct.toFixed(2) + '%';
      $('#agLifeStart', root).textContent = '出生 ' + iso(b);
      $('#agLifeEnd', root).textContent = '80 岁约 ' + iso(new Date(b.getFullYear() + 80, b.getMonth(), b.getDate()));
      summary = `出生日期：${iso(b)} → 计算日期：${iso(t)}\n周岁：${years} 岁 ${months} 个月 ${dd} 天\n总天数：${days} 天（${totalHours} 小时）\n下次生日：${iso(next)}（${wd}，${isBirthday ? '今天' : '还有 ' + nextDays + ' 天'}）\n星座：${zodiac}`;
    }
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-ag-birth]') : null;
      if (chip) { birthEl.value = chip.dataset.agBirth; run(); }
    });
    $('#agToday', root).addEventListener('click', () => { const d = new Date(); toEl.value = iso(d); run(); });
    [birthEl, toEl].forEach((x) => x.addEventListener('change', run));
    [birthEl, toEl].forEach((x) => x.addEventListener('input', K.debounce(run, 160)));
    $('#agCopy', root).addEventListener('click', () => ctx.copy(summary || '', summary ? '年龄结果已复制' : '还没有可复制的结果'));
    run();
  };

  /* ---------- 日期计算器 ---------- */
  BT.datecalc = function (root, ctx) {
    const today = new Date(); const iso = (d) => `${d.getFullYear()}-${K.pad2(d.getMonth() + 1)}-${K.pad2(d.getDate())}`;
    const plus = new Date(today.getTime() + 9 * 86400000);
    root.innerHTML = `
      <div class="panel">
        <div class="calc-grid calc-grid-2">
          <div class="calc-card">
            <div class="calc-card-head"><span class="badge badge-acid">01</span><strong>日期相差</strong><span class="hint">计算两个日期之间相差多久</span></div>
            <div class="form-row"><div class="field grow"><label class="field-label" for="dtA">开始日期</label><input class="input" id="dtA" type="date" value="${iso(today)}"></div><div class="field grow"><label class="field-label" for="dtB">结束日期</label><input class="input" id="dtB" type="date" value="${iso(plus)}"></div></div>
            <label class="switch" for="dtInc"><input type="checkbox" id="dtInc"><span class="switch-track" aria-hidden="true"></span><span>包含开始当天（+1 天）</span></label>
            <div class="stat-tiles" id="dtDiffStats"></div>
            <div class="kv-grid" id="dtDiffGrid"></div>
          </div>
          <div class="calc-card">
            <div class="calc-card-head"><span class="badge badge-acid">02</span><strong>日期加减</strong><span class="hint">从某天起加上或减去一段时间</span></div>
            <div class="form-row"><div class="field grow"><label class="field-label" for="dtBase">基准日期</label><input class="input" id="dtBase" type="date" value="${iso(today)}"></div><div class="field field-narrow"><label class="field-label" for="dtSign">方向</label><select class="select" id="dtSign"><option value="1">之后（+）</option><option value="-1">之前（−）</option></select></div></div>
            <div class="form-row"><div class="field"><label class="field-label" for="dtY">年</label><input class="input input-mono" id="dtY" type="number" value="0"></div><div class="field"><label class="field-label" for="dtM">月</label><input class="input input-mono" id="dtM" type="number" value="0"></div><div class="field"><label class="field-label" for="dtW">周</label><input class="input input-mono" id="dtW" type="number" value="0"></div><div class="field"><label class="field-label" for="dtD">天</label><input class="input input-mono" id="dtD" type="number" value="30"></div></div>
            <div class="calc-result"><strong id="dtAddOut">—</strong><span id="dtAddSub"></span></div>
            <div class="form-row" style="margin-top:10px"><div class="field grow"><label class="field-label" for="dtWorkN">工作日推算（跳过周末）</label><input class="input input-mono" id="dtWorkN" type="number" value="10"></div><div class="field grow"><label class="field-label">从基准日期开始，结果</label><div class="calc-result calc-result-sm"><strong id="dtWorkOut">—</strong></div></div></div>
          </div>
        </div>
        <div class="alert alert-error" id="dtError" hidden></div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="dtCopy">复制结果</button><button class="btn btn-ghost btn-sm" type="button" id="dtToday">设为今天</button></div>
        <p class="hint">日期加减按「先年、再月、再周、再天」的顺序计算；加月时若目标月份没有对应日期会自动落到该月最后一天。工作日推算只跳过周六与周日，不包含法定节假日调休。</p>
      </div>`;
    const A = $('#dtA', root), B = $('#dtB', root), base = $('#dtBase', root), err = $('#dtError', root);
    let summary = '';
    const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    function pd(v) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); if (!m) return null; const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])); return d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]) ? d : null; }
    function addWorkdays(d, n) { const sign = n < 0 ? -1 : 1; let left = Math.abs(n), cur = new Date(d.getTime()); let guard = 0; while (left > 0 && guard++ < 20000) { cur.setDate(cur.getDate() + sign); const w = cur.getDay(); if (w !== 0 && w !== 6) left--; } return cur; }
    function run() {
      err.hidden = true;
      const a = pd(A.value), b = pd(B.value), bs = pd(base.value);
      if (!a || !b || !bs) { err.textContent = '请填写有效的日期。'; err.hidden = false; return; }
      let days = Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
      if (days < 0) days = -days;
      const inc = $('#dtInc', root).checked ? 1 : 0;
      const totalDays = days + inc;
      let workdays = 0, weekends = 0;
      const from = a <= b ? a : b, to = a <= b ? b : a;
      const cursor = new Date(from.getTime());
      if (inc) {
        const n = Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / 86400000);
        for (let i = 0; i <= n; i++) { const w = cursor.getDay(); if (w === 0 || w === 6) weekends++; else workdays++; cursor.setDate(cursor.getDate() + 1); }
      } else {
        const n = Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / 86400000);
        for (let i = 0; i < n; i++) { const w = cursor.getDay(); if (w === 0 || w === 6) weekends++; else workdays++; cursor.setDate(cursor.getDate() + 1); }
      }
      const sign = a <= b ? 1 : -1;
      $('#dtDiffStats', root).innerHTML = K.statTiles([
        ['相差天数', String(totalDays) + ' 天', (inc ? '包含开始当天 · ' : '') + (sign < 0 ? '结束日期早于开始日期' : '日历日差')],
        ['工作日', String(workdays) + ' 天', '周一至周五'],
        ['周末', String(weekends) + ' 天', '周六与周日'],
        ['完整周数', Math.floor(totalDays / 7) + ' 周余 ' + (totalDays % 7) + ' 天', '按 7 天折算'],
      ], 0);
      const absA = a <= b ? a : b, absB = a <= b ? b : a;
      let y = absB.getFullYear() - absA.getFullYear(), m = absB.getMonth() - absA.getMonth(), d = absB.getDate() - absA.getDate();
      if (d < 0) { m--; d += new Date(absB.getFullYear(), absB.getMonth(), 0).getDate(); }
      if (m < 0) { y--; m += 12; }
      $('#dtDiffGrid', root).innerHTML = K.kv([
        ['开始日期', `${iso(a)} ${WD[a.getDay()]}`],
        ['结束日期', `${iso(b)} ${WD[b.getDay()]}`],
        ['年月日差', `${y} 年 ${m} 个月 ${d} 天`],
        ['折算小时', (totalDays * 24).toLocaleString('en-US') + ' 小时'],
        ['折算分钟', (totalDays * 1440).toLocaleString('en-US') + ' 分钟'],
        ['是否同一年', a.getFullYear() === b.getFullYear() ? '是' : '否'],
      ], true);
      const dy = parseInt($('#dtY', root).value, 10) || 0, dm = parseInt($('#dtM', root).value, 10) || 0, dw = parseInt($('#dtW', root).value, 10) || 0, dd = parseInt($('#dtD', root).value, 10) || 0, sgn = Number($('#dtSign', root).value);
      const res = new Date(bs.getTime());
      res.setFullYear(res.getFullYear() + sgn * dy);
      const targetMonth = res.getMonth() + sgn * dm;
      const dayOfMonth = res.getDate();
      res.setDate(1); res.setMonth(targetMonth); const lastDay = new Date(res.getFullYear(), res.getMonth() + 1, 0).getDate(); res.setDate(Math.min(dayOfMonth, lastDay));
      res.setDate(res.getDate() + sgn * (dw * 7 + dd));
      $('#dtAddOut', root).textContent = iso(res);
      $('#dtAddSub', root).textContent = `${WD[res.getDay()]} · ${res.getFullYear()} 年 ${res.getMonth() + 1} 月 ${res.getDate()} 日` + (isNaN(res.getTime()) ? '' : '');
      const wn = parseInt($('#dtWorkN', root).value, 10) || 0;
      const wres = addWorkdays(bs, wn);
      $('#dtWorkOut', root).textContent = iso(wres) + ' ' + WD[wres.getDay()];
      summary = `日期差：${iso(a)} → ${iso(b)}，相差 ${totalDays} 天（工作日 ${workdays} 天，周末 ${weekends} 天）\n日期加减：${iso(bs)} ${sgn > 0 ? '+' : '−'} ${dy} 年 ${dm} 月 ${dw} 周 ${dd} 天 = ${iso(res)}（${WD[res.getDay()]}）\n工作日推算：${iso(bs)} 起 ${wn} 个工作日后 = ${iso(wres)}（${WD[wres.getDay()]}）`;
    }
    root.addEventListener('input', K.debounce(run, 120));
    root.addEventListener('change', run);
    $('#dtToday', root).addEventListener('click', () => { const d = new Date(); A.value = iso(d); base.value = iso(d); run(); });
    $('#dtCopy', root).addEventListener('click', () => ctx.copy(summary || '', '日期计算结果已复制'));
    run();
  };

  /* ---------- 折扣计算器 ---------- */
  BT.discount = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="dcPrice2">原价（元）</label><input class="input input-mono" id="dcPrice2" type="number" min="0" step="0.01" value="1000"></div>
          <div class="field grow"><label class="field-label" for="dcZhe">折扣（几折）<span>8.5 即 85 折</span></label><input class="input input-mono" id="dcZhe" type="number" min="0" max="10" step="0.1" value="8.5"></div>
          <div class="field grow"><label class="field-label" for="dcOff">额外立减（元）</label><input class="input input-mono" id="dcOff" type="number" min="0" step="1" value="50"></div>
        </div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="dcThr">满减门槛（元）<span>0 表示不使用满减</span></label><input class="input input-mono" id="dcThr" type="number" min="0" step="10" value="600"></div>
          <div class="field grow"><label class="field-label" for="dcCut">满减金额（元）</label><input class="input input-mono" id="dcCut" type="number" min="0" step="10" value="100"></div>
          <div class="field grow"><label class="field-label" for="dcExtra">支付优惠（如红包 / 积分，元）</label><input class="input input-mono" id="dcExtra" type="number" min="0" step="1" value="20"></div>
        </div>
        <div class="stat-tiles" id="dcStats2"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">优惠明细</span></div><div id="dcTable2"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">反推：相当于几折</span><span class="hint">输入原价与实付金额</span></div>
            <div class="form-row" style="margin-bottom:10px"><div class="field grow"><label class="field-label" for="dcRevPay">实付金额（元）</label><input class="input input-mono" id="dcRevPay" type="number" min="0" step="0.01" value="680"></div></div>
            <div class="calc-result"><strong id="dcRevOut">—</strong><span id="dcRevSub"></span></div>
            <p class="hint" style="margin-top:10px">顺序：原价 × 折扣 → 减去立减 → 若折后价达到门槛再减满减 → 减去支付优惠。最终实付不为负。</p>
          </div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="dcCopy2">复制结果</button></div>
      </div>`;
    const pEl = $('#dcPrice2', root), zEl = $('#dcZhe', root), offEl = $('#dcOff', root), thrEl = $('#dcThr', root), cutEl = $('#dcCut', root), extraEl = $('#dcExtra', root), revEl = $('#dcRevPay', root);
    let summary = '';
    function run() {
      const price = Math.max(0, numOf(pEl, 0)), zhe = Math.max(0, numOf(zEl, 10)), off = Math.max(0, numOf(offEl, 0)), thr = Math.max(0, numOf(thrEl, 0)), cut = Math.max(0, numOf(cutEl, 0)), extra = Math.max(0, numOf(extraEl, 0));
      const afterZhe = price * zhe / 10;
      const afterOff = Math.max(0, afterZhe - off);
      const useCut = thr > 0 && cut > 0 && afterOff >= thr;
      const afterCut = Math.max(0, afterOff - (useCut ? cut : 0));
      const finalPay = Math.max(0, afterCut - extra);
      const saved = Math.max(0, price - finalPay);
      const savedPct = price ? saved / price * 100 : 0;
      $('#dcStats2', root).innerHTML = K.statTiles([
        ['最终实付', '¥' + money(finalPay), '原价 ¥' + money(price)],
        ['共省下', '¥' + money(saved), '省了 ' + savedPct.toFixed(1) + '%'],
        ['折扣力度', price ? (finalPay / price * 10).toFixed(2) + ' 折' : '—', '相当于整体打 ' + (price ? (finalPay / price * 100).toFixed(1) : '0') + '%'],
        ['原价 vs 实付', '¥' + money(price) + ' → ¥' + money(finalPay), '实付比例 ' + (price ? (finalPay / price * 100).toFixed(1) : '0') + '%'],
      ], 0);
      const rows = [
        ['原价', '¥' + money(price), '—'],
        [`折扣（${zhe} 折）`, '−¥' + money(price - afterZhe), '折后 ¥' + money(afterZhe)],
        ['额外立减', '−¥' + money(Math.min(off, afterZhe)), afterOff > 0 ? '小计 ¥' + money(afterOff) : '已减至 0'],
        [`满 ${thr} 减 ${cut}`, useCut ? '−¥' + money(cut) : '未满足', useCut ? '折后价 ≥ 门槛，已触发' : (thr ? '折后价 ¥' + money(afterOff) + ' 未达门槛 ¥' + money(thr) : '未启用')],
        ['支付优惠', '−¥' + money(Math.min(extra, afterCut)), '红包 / 积分等'],
        ['最终实付', '¥' + money(finalPay), '共节省 ¥' + money(saved)],
      ];
      $('#dcTable2', root).innerHTML = K.table(['项目', '金额变化', '说明'], rows.map((r, i) => `<tr${i === rows.length - 1 ? ' class="row-active"' : ''}><td><strong>${r[0]}</strong></td><td class="mono">${r[1]}</td><td>${r[2]}</td></tr>`).join(''));
      const rev = Math.max(0, numOf(revEl, 0));
      if (price > 0) {
        $('#dcRevOut', root).textContent = (rev / price * 10).toFixed(2) + ' 折';
        $('#dcRevSub', root).textContent = `实付 ¥${money(rev)} ÷ 原价 ¥${money(price)} = ${(rev / price * 100).toFixed(2)}%，节省 ¥${money(Math.max(0, price - rev))}`;
      } else { $('#dcRevOut', root).textContent = '—'; $('#dcRevSub', root).textContent = '请先填写原价'; }
      summary = `原价 ¥${money(price)}，${zhe} 折后 ¥${money(afterZhe)}\n立减 ¥${money(off)}${useCut ? '，满减 ¥' + money(cut) : '，满减未触发'}，支付优惠 ¥${money(extra)}\n最终实付：¥${money(finalPay)}，共省 ¥${money(saved)}（${savedPct.toFixed(1)}%），相当于 ${price ? (finalPay / price * 10).toFixed(2) : '0'} 折`;
    }
    root.addEventListener('input', K.debounce(run, 90));
    $('#dcCopy2', root).addEventListener('click', () => ctx.copy(summary, '折扣计算结果已复制'));
    run();
  };

  /* ---------- 小费 / AA 分摊 ---------- */
  BT.tip = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="tpBill">账单金额（元）</label><input class="input input-mono input-lg" id="tpBill" type="number" min="0" step="0.01" value="386"></div>
          <div class="field grow"><label class="field-label" for="tpPct">小费比例（%）</label><input class="input input-mono input-lg" id="tpPct" type="number" min="0" max="100" step="1" value="15"></div>
          <div class="field field-narrow"><label class="field-label" for="tpPeople">人数</label><input class="input input-mono input-lg" id="tpPeople" type="number" min="1" max="100" step="1" value="4"></div>
        </div>
        <div class="chip-row">
          <span class="micro-label">小费比例</span>
          <button class="chip" type="button" data-tp="0">0% 不给</button>
          <button class="chip" type="button" data-tp="10">10%</button>
          <button class="chip" type="button" data-tp="15">15%</button>
          <button class="chip" type="button" data-tp="18">18%</button>
          <button class="chip" type="button" data-tp="20">20%</button>
          <button class="chip" type="button" data-tp="25">25%</button>
        </div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="tpRound">每人应付取整</label><select class="select select-sm" id="tpRound"><option value="none">精确到分</option><option value="up1">向上取整到 1 元</option><option value="up10">向上取整到 10 元</option><option value="up100">向上取整到 100 元</option></select></div>
          <div class="field opt-field"><label class="field-label" for="tpCurrency">货币符号</label><select class="select select-sm" id="tpCurrency"><option value="¥">¥ 人民币</option><option value="$">$ 美元</option><option value="€">€ 欧元</option><option value="£">£ 英镑</option><option value="HK$">HK$ 港币</option><option value="JP¥">JP¥ 日元</option></select></div>
        </div>
        <div class="stat-tiles" id="tpStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">分摊明细</span></div><div class="kv-grid kv-grid-2" id="tpGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">不同小费比例对照</span><span class="hint">点击任意行复制</span></div><div id="tpTable"></div></div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="tpCopy">复制分摊结果</button></div>
        <p class="hint">若选择向上取整，多出的金额会作为「取整小费」显示在明细中；多人分摊时按总价除以人数计算每人应付。</p>
      </div>`;
    const billEl = $('#tpBill', root), pctEl = $('#tpPct', root), peopleEl = $('#tpPeople', root), roundEl = $('#tpRound', root), curEl = $('#tpCurrency', root), stats = $('#tpStats', root), grid = $('#tpGrid', root), table = $('#tpTable', root);
    let summary = '';
    function roundUp(v, unit) { return Math.ceil(v / unit) * unit; }
    function run() {
      const bill = Math.max(0, numOf(billEl, 0)), pct = Math.max(0, numOf(pctEl, 0)), people = Math.max(1, Math.min(100, Math.floor(numOf(peopleEl, 1))));
      const cur = curEl.value;
      const tip = bill * pct / 100;
      const total = bill + tip;
      const exactPer = total / people;
      const roundMode = roundEl.value;
      const unit = roundMode === 'up1' ? 1 : roundMode === 'up10' ? 10 : roundMode === 'up100' ? 100 : 0;
      const per = unit ? roundUp(Math.ceil(exactPer * 100) / 100, unit) : Math.round(exactPer * 100) / 100;
      const collect = per * people;
      const extra = Math.max(0, collect - total);
      stats.innerHTML = K.statTiles([
        ['每人应付', cur + money(per), people + ' 人分摊' + (unit ? ' · 向上取整' : '')],
        ['小费金额', cur + money(tip), pct + '% × 账单'],
        ['总金额（含小费）', cur + money(total), '账单 ' + cur + money(bill) + ' + 小费'],
        ['实际收款合计', cur + money(collect), extra > 0.0001 ? '取整多收 ' + cur + money(extra) : '与总额一致'],
      ], 0);
      grid.innerHTML = K.kv([
        ['账单金额', cur + money(bill)],
        ['小费比例', pct + '%'],
        ['小费金额', cur + money(tip)],
        ['总额（含小费）', cur + money(total)],
        ['人数', people + ' 人'],
        ['每人精确金额', cur + money(exactPer, 4)],
        ['每人应付（取整后）', cur + money(per)],
        ['取整差额', cur + money(extra)],
      ], true);
      const rows = [0, 5, 10, 15, 18, 20, 25].map((p) => {
        const tp = bill * p / 100, tt = bill + tp, pp = Math.round((tt / people) * 100) / 100;
        return `<tr${p === pct ? ' class="row-active"' : ''}><td class="mono">${p}%</td><td class="mono">${cur}${money(tp)}</td><td class="mono">${cur}${money(tt)}</td><td class="mono">${cur}${money(pp)}${p === pct ? ' <span class="badge badge-acid">当前</span>' : ''}</td></tr>`;
      }).join('');
      table.innerHTML = K.table(['小费', '小费金额', '总金额', '每人'], rows);
      summary = `账单 ${cur}${money(bill)}，小费 ${pct}%（${cur}${money(tip)}），总额 ${cur}${money(total)}\n${people} 人分摊，每人 ${cur}${money(per)}${extra > 0.0001 ? '（取整多收 ' + cur + money(extra) + '）' : ''}`;
    }
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-tp]') : null;
      if (b) { pctEl.value = b.dataset.tp; run(); }
    });
    root.addEventListener('input', K.debounce(run, 90));
    roundEl.addEventListener('change', run); curEl.addEventListener('change', run);
    $('#tpCopy', root).addEventListener('click', () => ctx.copy(summary, '分摊结果已复制'));
    run();
  };

  /* ---------- 增值税计算 ---------- */
  BT.vat = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="panel-row">
          <div class="seg" id="vtModes"><button class="is-active" type="button" data-vt="in">含税价 → 不含税价</button><button type="button" data-vt="ex">不含税价 → 含税价</button></div>
          <div class="chip-row"><span class="micro-label">税率</span><button class="chip" type="button" data-vt-rate="13">13%</button><button class="chip" type="button" data-vt-rate="9">9%</button><button class="chip" type="button" data-vt-rate="6">6%</button><button class="chip" type="button" data-vt-rate="3">3%</button><button class="chip" type="button" data-vt-rate="1">1%</button><button class="chip" type="button" data-vt-rate="0">0%</button></div>
        </div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="vtAmount">金额（元）</label><input class="input input-mono input-lg" id="vtAmount" type="number" min="0" step="0.01" value="1130"></div>
          <div class="field field-narrow"><label class="field-label" for="vtRate">税率（%）</label><input class="input input-mono input-lg" id="vtRate" type="number" min="0" max="100" step="0.1" value="13"></div>
        </div>
        <div class="stat-tiles" id="vtStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">价税拆解</span></div><div class="kv-grid kv-grid-2" id="vtGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">计算公式</span></div><pre class="result-pre" id="vtFormula"></pre><div class="alert alert-info" style="margin-top:10px">增值税是价外税：不含税价 × (1 + 税率) = 含税价；税额 = 不含税价 × 税率。一般纳税人常见税率 13% / 9% / 6%，小规模纳税人常见 3% / 1%。</div></div>
        </div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">常见税率速查（按当前金额）</span><span class="hint">点击任意行复制</span></div>
          <div id="vtTable"></div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="vtCopy">复制结果</button></div>
      </div>`;
    const amountEl = $('#vtAmount', root), rateEl = $('#vtRate', root), stats = $('#vtStats', root), grid = $('#vtGrid', root), formula = $('#vtFormula', root), table = $('#vtTable', root);
    let mode = 'in', summary = '';
    function calcFor(amount, rate, m) {
      const r = rate / 100;
      if (m === 'in') { const ex = amount / (1 + r), tax = amount - ex; return { ex, tax, inc: amount }; }
      const tax = amount * r; return { ex: amount, tax, inc: amount + tax };
    }
    function run() {
      const amount = Math.max(0, numOf(amountEl, 0)), rate = Math.max(0, Math.min(100, numOf(rateEl, 0)));
      const res = calcFor(amount, rate, mode);
      stats.innerHTML = K.statTiles([
        ['不含税金额', '¥' + money(res.ex), '税基'],
        ['税额', '¥' + money(res.tax), '税率 ' + rate + '%'],
        ['含税金额', '¥' + money(res.inc), '价税合计'],
        ['税额占比', res.inc ? (res.tax / res.inc * 100).toFixed(2) + '%' : '0%', '占含税价比例'],
      ], mode === 'in' ? 0 : 2);
      grid.innerHTML = K.kv([
        ['当前模式', mode === 'in' ? '含税 → 不含税' : '不含税 → 含税'],
        ['输入金额', '¥' + money(amount)],
        ['税率', rate + '%'],
        ['不含税金额', '¥' + money(res.ex)],
        ['增值税额', '¥' + money(res.tax)],
        ['含税金额', '¥' + money(res.inc)],
        ['不含税价占比', res.inc ? (res.ex / res.inc * 100).toFixed(2) + '%' : '0%'],
        ['税额（大写）', Number(res.tax.toFixed(2)).toFixed(2)],
      ], true);
      formula.textContent = mode === 'in'
        ? `不含税金额 = 含税金额 ÷ (1 + 税率)\n           = ${money(amount)} ÷ (1 + ${rate}%)\n           = ${money(res.ex)}\n\n增值税额 = 含税金额 − 不含税金额\n         = ${money(amount)} − ${money(res.ex)} = ${money(res.tax)}`
        : `增值税额 = 不含税金额 × 税率\n         = ${money(amount)} × ${rate}% = ${money(res.tax)}\n\n含税金额 = 不含税金额 + 增值税额\n         = ${money(amount)} + ${money(res.tax)} = ${money(res.inc)}`;
      const rates = [0, 1, 3, 6, 9, 13];
      table.innerHTML = K.table(['税率', '不含税金额', '税额', '含税金额'], rates.map((rt) => {
        const rr = calcFor(amount, rt, mode);
        return `<tr${rt === rate ? ' class="row-active"' : ''}><td class="mono">${rt}%${rt === rate ? ' <span class="badge badge-acid">当前</span>' : ''}</td><td class="mono">¥${money(rr.ex)}</td><td class="mono">¥${money(rr.tax)}</td><td class="mono">¥${money(rr.inc)}</td></tr>`;
      }).join(''));
      summary = `${mode === 'in' ? '含税' : '不含税'}金额 ¥${money(amount)}，税率 ${rate}%\n不含税金额：¥${money(res.ex)}\n增值税额：¥${money(res.tax)}\n含税金额：¥${money(res.inc)}`;
    }
    root.addEventListener('click', (e) => {
      const m = e.target instanceof Element ? e.target.closest('[data-vt]') : null;
      if (m) { mode = m.dataset.vt; $$('[data-vt]', root).forEach((x) => x.classList.toggle('is-active', x === m)); run(); return; }
      const r = e.target instanceof Element ? e.target.closest('[data-vt-rate]') : null;
      if (r) { rateEl.value = r.dataset.vtRate; run(); }
    });
    root.addEventListener('input', K.debounce(run, 100));
    $('#vtCopy', root).addEventListener('click', () => ctx.copy(summary, '增值税结果已复制'));
    run();
  };

  /* ---------- 工资个税计算器 ---------- */
  BT.salary = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="slGross">税前月薪（元）</label><input class="input input-mono" id="slGross" type="number" min="0" step="500" value="20000"></div>
          <div class="field grow"><label class="field-label" for="slSocialBase">社保基数（元）<span>0 表示按税前月薪</span></label><input class="input input-mono" id="slSocialBase" type="number" min="0" step="500" value="20000"></div>
          <div class="field grow"><label class="field-label" for="slHf">公积金比例（%）</label><input class="input input-mono" id="slHf" type="number" min="0" max="12" step="0.5" value="7"></div>
        </div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="slSocialRate">社保个人比例（%）<span>养老 8 + 医疗 2 + 失业 0.5</span></label><input class="input input-sm input-mono" id="slSocialRate" type="number" min="0" max="30" step="0.1" value="10.5"></div>
          <div class="field opt-field"><label class="field-label" for="slSpecial">专项附加扣除（元/月）</label><input class="input input-sm input-mono" id="slSpecial" type="number" min="0" step="500" value="0"></div>
        </div>
        <div class="stat-tiles" id="slStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">月度明细</span></div><div class="kv-grid kv-grid-2" id="slGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">个税税率表（月度速算）</span></div><div id="slTable"></div></div>
        </div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">收入分配比例</span></div>
          <div class="dist-bar" id="slDist"></div>
          <div class="dist-legend" id="slLegend"></div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="slCopy">复制工资摘要</button></div>
        <p class="hint">按中国个人所得税综合所得「月度速算」估算：应纳税所得额 = 税前月薪 − 社保个人部分 − 公积金个人部分 − 5000 − 专项附加扣除。实际扣缴采用累计预扣法，年初到手通常略多、年末略少，年终奖、企业年金、补充公积金等未计入，结果仅供参考。</p>
      </div>`;
    const grossEl = $('#slGross', root), baseEl = $('#slSocialBase', root), hfEl = $('#slHf', root), srEl = $('#slSocialRate', root), spEl = $('#slSpecial', root), stats = $('#slStats', root), grid = $('#slGrid', root), table = $('#slTable', root), dist = $('#slDist', root), legend = $('#slLegend', root);
    const BRACKETS = [[3000, 0.03, 0], [12000, 0.1, 210], [25000, 0.2, 1410], [35000, 0.25, 2660], [55000, 0.3, 4410], [80000, 0.35, 7160], [Infinity, 0.45, 15160]];
    let summary = '';
    function run() {
      const gross = Math.max(0, numOf(grossEl, 0));
      const base = Math.max(0, numOf(baseEl, 0)) || gross;
      const sr = Math.max(0, Math.min(30, numOf(srEl, 10.5)));
      const hf = Math.max(0, Math.min(12, numOf(hfEl, 7)));
      const special = Math.max(0, numOf(spEl, 0));
      const social = base * sr / 100, housing = base * hf / 100;
      const taxable = Math.max(0, gross - social - housing - 5000 - special);
      let rate = 0, quick = 0, bracket = '免税';
      for (let i = 0; i < BRACKETS.length; i++) {
        const [limit, r, q] = BRACKETS[i];
        if (taxable <= limit) { rate = r; quick = q; bracket = (i === 0 ? '0–3,000' : BRACKETS[i - 1][0].toLocaleString('en-US') + '–' + (limit === Infinity ? '∞' : limit.toLocaleString('en-US'))) + ' · ' + (r * 100) + '%'; break; }
      }
      const tax = Math.max(0, taxable * rate - quick);
      const net = gross - social - housing - tax;
      const annual = net * 12;
      const totalDeduction = social + housing + tax;
      const eff = gross ? tax / gross * 100 : 0;
      stats.innerHTML = K.statTiles([
        ['税后月薪', '¥' + money(net), '到手 ' + (gross ? (net / gross * 100).toFixed(1) : '0') + '%'],
        ['个人所得税', '¥' + money(tax), '实际税负 ' + eff.toFixed(1) + '%'],
        ['五险一金（个人）', '¥' + money(social + housing), '社保 ' + money(social) + ' + 公积金 ' + money(housing)],
        ['税后年薪（×12）', '¥' + money(annual, 0), '未计年终奖与补贴'],
      ], 0);
      grid.innerHTML = K.kv([
        ['税前月薪', '¥' + money(gross)],
        ['社保缴费基数', '¥' + money(base, 0)],
        ['社保个人部分', '¥' + money(social) + '（' + sr + '%）'],
        ['公积金个人部分', '¥' + money(housing) + '（' + hf + '%）'],
        ['起征点', '¥5,000.00'],
        ['专项附加扣除', '¥' + money(special)],
        ['应纳税所得额', '¥' + money(taxable)],
        ['适用税率 / 速算扣除', (rate * 100) + '% / ¥' + money(quick)],
        ['应纳税额', '¥' + money(tax)],
        ['扣除合计', '¥' + money(totalDeduction)],
        ['税后月薪', '¥' + money(net)],
        ['税前年薪', '¥' + money(gross * 12, 0)],
      ], true);
      table.innerHTML = K.table(['级数', '月应纳税所得额', '税率', '速算扣除'], BRACKETS.map(([limit, r, q], i) => {
        const lo = i === 0 ? 0 : BRACKETS[i - 1][0];
        const cur = r === rate && quick === q;
        return `<tr${cur ? ' class="row-active"' : ''}><td class="mono">${i + 1}</td><td class="mono">${i === 0 ? '≤ 3,000' : limit === Infinity ? '> 80,000' : lo.toLocaleString('en-US') + ' – ' + limit.toLocaleString('en-US')}</td><td class="mono">${(r * 100).toFixed(0)}%${cur ? ' <span class="badge badge-acid">当前</span>' : ''}</td><td class="mono">${q.toLocaleString('en-US')}</td></tr>`;
      }).join(''));
      const parts = [['到手工资', net, '#111111'], ['社保', social, '#9aa39a'], ['公积金', housing, '#D4FF33'], ['个税', tax, '#c9c9c9']];
      dist.innerHTML = gross > 0 ? parts.map(([name, val, color]) => `<i style="flex:${Math.max(0, val)};background:${color}" title="${name} ${money(val)}"></i>`).join('') : '<i style="flex:1;background:#e5e5e5"></i>';
      legend.innerHTML = parts.map(([name, val, color]) => `<span><i style="background:${color}"></i>${name} ¥${money(val)}（${gross ? (val / gross * 100).toFixed(1) : 0}%）</span>`).join('');
      summary = `税前月薪 ¥${money(gross)}\n社保个人 ¥${money(social)}（${sr}%），公积金 ¥${money(housing)}（${hf}%）\n应纳税所得额 ¥${money(taxable)}，适用 ${(rate * 100)}% 税率，速算扣除 ¥${money(quick)}\n个人所得税 ¥${money(tax)}，税负 ${eff.toFixed(1)}%\n税后到手：¥${money(net)}（年薪约 ¥${money(annual, 0)}）`;
    }
    [grossEl, baseEl, hfEl, srEl, spEl].forEach((x) => x.addEventListener('input', K.debounce(run, 100)));
    $('#slCopy', root).addEventListener('click', () => ctx.copy(summary, '工资摘要已复制'));
    run();
  };

  /* ---------- 油耗计算器 ---------- */
  BT.fuel = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="panel-row">
          <div class="seg" id="flModes"><button class="is-active" type="button" data-fl="fromOil">已知加油量 → 算油耗</button><button type="button" data-fl="fromCons">已知百公里油耗 → 算油费</button></div>
        </div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="flDist">行驶里程（km）</label><input class="input input-mono" id="flDist" type="number" min="0" step="1" value="520"></div>
          <div class="field grow"><label class="field-label" for="flCons" id="flConsLabel">本次加油量（L）</label><input class="input input-mono" id="flCons" type="number" min="0" step="0.01" value="42"></div>
          <div class="field grow"><label class="field-label" for="flPrice">油价（元 / L）</label><input class="input input-mono" id="flPrice" type="number" min="0" step="0.01" value="7.8"></div>
        </div>
        <div class="chip-row"><span class="micro-label">示例</span><button class="chip" type="button" data-fl-ex="520,42,7.8">通勤 520 km</button><button class="chip" type="button" data-fl-ex="1000,65,7.8">长途 1000 km</button><button class="chip" type="button" data-fl-ex="300,24,8.2">小车 300 km</button></div>
        <div class="stat-tiles" id="flStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">油耗与花费明细</span></div><div class="kv-grid kv-grid-2" id="flGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">不同里程油费预估</span><span class="hint">按当前百公里油耗与油价</span></div><div id="flTable"></div></div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="flCopy">复制结果</button></div>
        <p class="hint">百公里油耗（L/100km）= 加油量 ÷ 行驶里程 × 100；每公里油钱 = 油价 × 百公里油耗 ÷ 100。建议用「加满到加满」法记录多次加油的平均值，比单次估算更准确。</p>
      </div>`;
    const distEl = $('#flDist', root), consEl = $('#flCons', root), priceEl = $('#flPrice', root), labelEl = $('#flConsLabel', root), stats = $('#flStats', root), grid = $('#flGrid', root), table = $('#flTable', root);
    let mode = 'fromOil', summary = '';
    function run() {
      const dist = Math.max(0, numOf(distEl, 0)), v = Math.max(0, numOf(consEl, 0)), price = Math.max(0, numOf(priceEl, 0));
      if (!dist) { stats.innerHTML = ''; grid.innerHTML = ''; table.innerHTML = '<p class="hint">请输入大于 0 的行驶里程。</p>'; summary = ''; return; }
      let per100, liters, cost;
      if (mode === 'fromOil') { liters = v; per100 = liters / dist * 100; cost = liters * price; }
      else { per100 = v; liters = per100 * dist / 100; cost = liters * price; }
      const perKm = cost / dist;
      const kmPerL = per100 > 0 ? 100 / per100 : 0;
      stats.innerHTML = K.statTiles([
        ['百公里油耗', per100.toFixed(2) + ' L', 'L / 100km'],
        ['每公里油钱', '¥' + perKm.toFixed(3), '含油费折算'],
        ['总油费', '¥' + cost.toFixed(2), '共耗油 ' + liters.toFixed(2) + ' L'],
        ['每升可行驶', kmPerL ? kmPerL.toFixed(1) + ' km' : '—', '理想折算'],
      ], 0);
      grid.innerHTML = K.kv([
        ['行驶里程', dist.toFixed(1) + ' km'],
        ['百公里油耗', per100.toFixed(2) + ' L/100km'],
        ['消耗油量', liters.toFixed(2) + ' L'],
        ['油价', '¥' + price.toFixed(2) + ' / L'],
        ['总油费', '¥' + cost.toFixed(2)],
        ['每公里油钱', '¥' + perKm.toFixed(3) + ' / km'],
        ['每升行驶', kmPerL ? kmPerL.toFixed(2) + ' km' : '—'],
        ['每 100 元可行驶', price > 0 && per100 > 0 ? (100 / price * kmPerL).toFixed(1) + ' km' : '—'],
      ], true);
      table.innerHTML = K.table(['里程', '耗油量', '油费'], [100, 300, 500, 1000, 5000, 10000].map((d) => `<tr><td class="mono">${d.toLocaleString('en-US')} km</td><td class="mono">${(per100 * d / 100).toFixed(2)} L</td><td class="mono">¥${(per100 * d / 100 * price).toFixed(2)}</td></tr>`).join(''));
      summary = `行驶 ${dist} km，百公里油耗 ${per100.toFixed(2)} L/100km，共耗油 ${liters.toFixed(2)} L\n油价 ¥${price}/L，总油费 ¥${cost.toFixed(2)}，每公里 ¥${perKm.toFixed(3)}`;
    }
    root.addEventListener('click', (e) => {
      const m = e.target instanceof Element ? e.target.closest('[data-fl]') : null;
      if (m) { mode = m.dataset.fl; $$('[data-fl]', root).forEach((x) => x.classList.toggle('is-active', x === m)); labelEl.textContent = mode === 'fromOil' ? '本次加油量（L）' : '百公里油耗（L/100km）'; consEl.value = mode === 'fromOil' ? '42' : '8.1'; run(); return; }
      const ex = e.target instanceof Element ? e.target.closest('[data-fl-ex]') : null;
      if (ex) { const [d, c, p] = ex.dataset.flEx.split(','); distEl.value = d; consEl.value = c; priceEl.value = p; if (mode === 'fromCons') { mode = 'fromOil'; $$('[data-fl]', root).forEach((x) => x.classList.toggle('is-active', x.dataset.fl === 'fromOil')); labelEl.textContent = '本次加油量（L）'; } run(); }
    });
    root.addEventListener('input', K.debounce(run, 100));
    $('#flCopy', root).addEventListener('click', () => ctx.copy(summary || '', summary ? '油耗结果已复制' : '还没有可复制的结果'));
    run();
  };

  /* ---------- 复利 / 定投计算器 ---------- */
  BT.compound = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="cpInit">初始本金（元）</label><input class="input input-mono" id="cpInit" type="number" min="0" step="1000" value="100000"></div>
          <div class="field grow"><label class="field-label" for="cpMonthly">每月追加定投（元）</label><input class="input input-mono" id="cpMonthly" type="number" min="0" step="100" value="3000"></div>
          <div class="field grow"><label class="field-label" for="cpRate">年化收益率（%）</label><input class="input input-mono" id="cpRate" type="number" min="-50" max="100" step="0.1" value="7"></div>
          <div class="field field-narrow"><label class="field-label" for="cpYears">投资年限</label><input class="input input-mono" id="cpYears" type="number" min="1" max="60" step="1" value="20"></div>
        </div>
        <div class="opt-bar">
          <div class="seg" id="cpTiming"><button class="is-active" type="button" data-cp="end">每月月末定投</button><button type="button" data-cp="begin">每月月初定投</button></div>
          <div class="field opt-field"><label class="field-label" for="cpFreq">复利频率</label><select class="select select-sm" id="cpFreq"><option value="12">按月复利</option><option value="4">按季复利</option><option value="2">按半年复利</option><option value="1">按年复利</option></select></div>
        </div>
        <div class="chip-row"><span class="micro-label">场景</span><button class="chip" type="button" data-cp-preset="100000,3000,7,20">稳健 7%</button><button class="chip" type="button" data-cp-preset="50000,2000,10,30">指数 10% · 30 年</button><button class="chip" type="button" data-cp-preset="0,1000,4,10">每月 1000 · 4%</button><button class="chip" type="button" data-cp-preset="500000,0,3,15">单笔 50 万 · 3%</button></div>
        <div class="stat-tiles" id="cpStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">收益构成</span></div><div class="kv-grid kv-grid-2" id="cpGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">资产增长曲线</span><span class="hint">柱高为期末资产，深色部分为累计投入</span></div><div class="compound-chart" id="cpChart"></div></div>
        </div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">逐年明细</span><span class="hint">最多显示全部年份</span></div>
          <div id="cpTable" style="max-height:360px;overflow:auto"></div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="cpCopy">复制摘要</button><button class="btn btn-ghost btn-sm" type="button" id="cpCsv">下载 CSV</button></div>
        <p class="hint">按复利公式逐期计算：期末 = 上期 × (1 + 期利率) + 当期定投。年化收益率为名义年利率，未考虑税费、通胀与收益波动；市场有风险，历史收益不代表未来表现。</p>
      </div>`;
    const initEl = $('#cpInit', root), monEl = $('#cpMonthly', root), rateEl = $('#cpRate', root), yearsEl = $('#cpYears', root), freqEl = $('#cpFreq', root), stats = $('#cpStats', root), grid = $('#cpGrid', root), chart = $('#cpChart', root), table = $('#cpTable', root);
    let timing = 'end', summary = '', csv = '';
    // 月初定投：当月定投在期初投入，再参与当月增长
    function calc(init, monthly, annual, years, freq, timingMode) {
      const r = annual / 100, n = years * 12, mRate = Math.pow(1 + r / freq, freq / 12) - 1;
      let bal = init, invested = init;
      const yearly = [{ year: 0, invested, bal, gain: 0 }];
      for (let i = 1; i <= n; i++) {
        if (monthly > 0) {
          if (timingMode === 'begin') { bal += monthly; invested += monthly; }
          bal = bal * (1 + mRate);
          if (timingMode !== 'begin') { bal += monthly; invested += monthly; }
        } else bal = bal * (1 + mRate);
        if (i % 12 === 0) yearly.push({ year: i / 12, invested, bal, gain: bal - invested });
      }
      return { bal, invested, gain: bal - invested, yearly, mRate };
    }
    function run() {
      const init = Math.max(0, numOf(initEl, 0)), monthly = Math.max(0, numOf(monEl, 0)), annual = Math.max(-50, Math.min(100, numOf(rateEl, 0))), years = Math.max(1, Math.min(60, Math.floor(numOf(yearsEl, 1)))), freq = Number(freqEl.value) || 12;
      const res = calc(init, monthly, annual, years, freq, timing);
      const roi = res.invested > 0 ? res.gain / res.invested * 100 : 0;
      const multiple = res.invested > 0 ? res.bal / res.invested : 0;
      stats.innerHTML = K.statTiles([
        ['期末总资产', '¥' + money(res.bal, 0), years + ' 年后'],
        ['累计投入本金', '¥' + money(res.invested, 0), '初始 ' + money(init, 0) + ' + 定投 ' + money(monthly * 12 * years, 0)],
        ['累计收益', '¥' + money(res.gain, 0), '收益占比 ' + (res.bal > 0 ? (res.gain / res.bal * 100).toFixed(1) : '0') + '%'],
        ['投入回报率', roi.toFixed(1) + '%', '约为本金的 ' + multiple.toFixed(2) + ' 倍'],
      ], 0);
      grid.innerHTML = K.kv([
        ['初始本金', '¥' + money(init, 0)],
        ['每月定投', '¥' + money(monthly, 0) + '（' + (timing === 'begin' ? '月初' : '月末') + '）'],
        ['投入总本金', '¥' + money(res.invested, 0)],
        ['期末总资产', '¥' + money(res.bal, 0)],
        ['累计收益', '¥' + money(res.gain, 0)],
        ['月等效利率', (res.mRate * 100).toFixed(4) + '%'],
        ['收益倍数', (res.invested ? res.bal / res.invested : 0).toFixed(2) + ' ×'],
        ['定投本金占比', res.invested ? (monthly * 12 * years / res.invested * 100).toFixed(1) + '%' : '0%'],
      ], true);
      const maxBal = Math.max.apply(null, res.yearly.map((y) => y.bal).concat([1]));
      chart.innerHTML = res.yearly.filter((y) => y.year > 0).map((y) => {
        const totalH = Math.max(2, Math.round(y.bal / maxBal * 100));
        const invH = Math.max(1, Math.round(y.invested / maxBal * 100));
        return `<div class="compound-col" title="第 ${y.year} 年：资产 ¥${money(y.bal, 0)}，投入 ¥${money(y.invested, 0)}"><i class="compound-inv" style="height:${invH}%"></i><i class="compound-gain" style="height:${Math.max(0, totalH - invH)}%"></i><span>${y.year}</span></div>`;
      }).join('');
      table.innerHTML = K.table(['年份', '累计投入', '期末资产', '累计收益', '收益率'], res.yearly.map((y) => `<tr><td class="mono">第 ${y.year} 年</td><td class="mono">${money(y.invested, 0)}</td><td class="mono">${money(y.bal, 0)}</td><td class="mono">${money(y.gain, 0)}</td><td class="mono">${y.invested ? (y.gain / y.invested * 100).toFixed(1) + '%' : '—'}</td></tr>`).join(''));
      summary = `初始本金 ¥${money(init, 0)}，每月定投 ¥${money(monthly, 0)}（${timing === 'begin' ? '月初' : '月末'}），年化 ${annual}%，投资 ${years} 年（${freq === 12 ? '按月' : freq === 4 ? '按季' : freq === 2 ? '按半年' : '按年'}复利）\n累计投入：¥${money(res.invested, 0)}\n期末总资产：¥${money(res.bal, 0)}\n累计收益：¥${money(res.gain, 0)}（回报率 ${roi.toFixed(1)}%）`;
      csv = '年份,累计投入,期末资产,累计收益\n' + res.yearly.map((y) => [y.year, y.invested.toFixed(2), y.bal.toFixed(2), y.gain.toFixed(2)].join(',')).join('\n');
    }
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-cp]') : null;
      if (b) { timing = b.dataset.cp; $$('[data-cp]', root).forEach((x) => x.classList.toggle('is-active', x === b)); run(); return; }
      const p = e.target instanceof Element ? e.target.closest('[data-cp-preset]') : null;
      if (p) { const [a, b2, c, d] = p.dataset.cpPreset.split(','); initEl.value = a; monEl.value = b2; rateEl.value = c; yearsEl.value = d; run(); }
    });
    [initEl, monEl, rateEl, yearsEl, freqEl].forEach((x) => x.addEventListener('input', K.debounce(run, 110)));
    freqEl.addEventListener('change', run);
    $('#cpCopy', root).addEventListener('click', () => ctx.copy(summary, '复利摘要已复制'));
    $('#cpCsv', root).addEventListener('click', () => ctx.download('box-compound.csv', '\uFEFF' + csv, 'text/csv;charset=utf-8'));
    run();
  };
})();
/* ==========================================================================
   cfi.ccwu.cc — v2.1 Calc Box additions (stats, roi, power, inflation)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  /* ---------- Statistics summary ---------- */
  BT.stats = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field"><label class="field-label" for="stIn">输入一组数字 <span>用逗号、空格或换行分隔</span></label><textarea class="textarea textarea-mono" id="stIn" spellcheck="false">12, 15, 18, 22, 22, 27, 30, 35, 41</textarea></div>
        <div class="chip-row"><span class="micro-label">示例</span><button class="chip" type="button" data-st="68,72,75,78,80,82,85,88,90,95">考试成绩</button><button class="chip" type="button" data-st="4800,5200,5100,5600,5900,6100,5500,6200">月度开销</button><button class="chip" type="button" data-st="1,2,2,3,3,3,4,4,5,100">含离群值</button></div>
        <div class="alert alert-error" id="stError" hidden></div>
        <div class="stat-tiles" id="stStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">完整统计量</span><span class="hint">点击任意行复制</span></div><div id="stGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">排序后的数据</span><span class="hint" id="stSortedMeta">—</span></div><div class="chip-row" id="stSorted"></div><div style="margin-top:10px"><div class="prog-wrap"><div class="prog-head"><span>最小值</span><span>最大值</span></div><div class="prog"><i id="stRangeBar" style="width:100%"></i></div></div></div></div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="stCopy">复制统计报告</button><button class="btn btn-ghost btn-sm" type="button" id="stClear">清空</button></div>
        <div class="result-box"><div class="result-head"><span class="result-title">指标说明</span></div>
          <ul class="plain-list">
            <li><strong>平均值</strong>：所有数字之和除以个数，容易受极端值影响。</li>
            <li><strong>中位数</strong>：排序后位于中间的数；个数为偶数时取中间两数的平均，对离群值更稳健。</li>
            <li><strong>样本标准差</strong>：除以 n − 1，适合从总体中抽样得到的数据；总体标准差除以 n。</li>
            <li><strong>四分位数</strong>：使用线性插值法（Type 7）计算 Q1 与 Q3，IQR = Q3 − Q1，可用于箱线图与异常值判断。</li>
          </ul>
        </div>
      </div>`;
    const input = $('#stIn', root), err = $('#stError', root), statsEl = $('#stStats', root), gridEl = $('#stGrid', root), sortedEl = $('#stSorted', root), sortedMeta = $('#stSortedMeta', root), rangeBar = $('#stRangeBar', root);
    let report = '';
    function quantile(sorted, q) {
      const pos = (sorted.length - 1) * q;
      const base = Math.floor(pos), rest = pos - base;
      return sorted[base + 1] !== undefined ? sorted[base] + rest * (sorted[base + 1] - sorted[base]) : sorted[base];
    }
    function fmt(n) { return Number.isInteger(n) ? String(n) : n.toFixed(4).replace(/\.?0+$/, ''); }
    function render() {
      err.hidden = true;
      const raw = input.value.trim();
      const nums = raw ? raw.split(/[\s,，;；|]+/).filter(Boolean).map(Number) : [];
      if (!nums.length || nums.some((x) => !Number.isFinite(x))) {
        err.textContent = '请输入一组用逗号、空格或换行分隔的有效数字。';
        err.hidden = false; statsEl.innerHTML = ''; gridEl.innerHTML = ''; sortedEl.innerHTML = ''; sortedMeta.textContent = '—'; report = '';
        return;
      }
      const sorted = nums.slice().sort((a, b) => a - b);
      const n = nums.length, sum = nums.reduce((a, b) => a + b, 0);
      const mean = sum / n;
      const median = quantile(sorted, 0.5);
      const q1 = quantile(sorted, 0.25), q3 = quantile(sorted, 0.75);
      const varianceS = n > 1 ? nums.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (n - 1) : 0;
      const varianceP = nums.reduce((a, b) => a + (b - mean) * (b - mean), 0) / n;
      const sdS = Math.sqrt(varianceS), sdP = Math.sqrt(varianceP);
      const min = sorted[0], max = sorted[n - 1];
      const freq = new Map(); nums.forEach((x) => freq.set(x, (freq.get(x) || 0) + 1));
      const maxF = Math.max.apply(null, Array.from(freq.values()));
      const modes = maxF > 1 ? Array.from(freq.entries()).filter(([, c]) => c === maxF).map(([v]) => v) : [];
      const meanAbs = nums.reduce((a, b) => a + Math.abs(b - mean), 0) / n;
      statsEl.innerHTML = K.statTiles([
        ['数据个数', String(n), '有效数字'], ['平均值', fmt(mean), '总和 ' + fmt(sum)],
        ['中位数', fmt(median), '排序后中间值'], ['样本标准差', fmt(sdS), '分母 n − 1'],
      ], 1);
      const items = [
        ['总和', fmt(sum)], ['最小值', fmt(min)], ['最大值', fmt(max)], ['极差', fmt(max - min)],
        ['第一四分位 Q1', fmt(q1)], ['第三四分位 Q3', fmt(q3)], ['四分位距 IQR', fmt(q3 - q1)],
        ['样本方差', fmt(varianceS)], ['总体方差', fmt(varianceP)], ['总体标准差', fmt(sdP)],
        ['平均绝对偏差', fmt(meanAbs)], ['众数', modes.length ? modes.map(fmt).join('、') : '无重复值'],
      ];
      gridEl.innerHTML = items.map(([k, v]) => `<div class="unit-line" ${K.copyAttrs(v, '已复制 ' + k)}><span>${esc(k)}</span><strong class="mono" style="cursor:pointer">${esc(v)}</strong></div>`).join('');
      sortedEl.innerHTML = sorted.map((x) => `<span class="badge">${esc(fmt(x))}</span>`).join('');
      sortedMeta.textContent = `${n} 个数 · 最小 ${fmt(min)} · 最大 ${fmt(max)}`;
      rangeBar.style.width = '100%';
      report = `数据个数：${n}\n总和：${fmt(sum)}\n平均值：${fmt(mean)}\n中位数：${fmt(median)}\n最小值 / 最大值：${fmt(min)} / ${fmt(max)}\nQ1 / Q3 / IQR：${fmt(q1)} / ${fmt(q3)} / ${fmt(q3 - q1)}\n样本方差：${fmt(varianceS)}\n样本标准差：${fmt(sdS)}\n总体标准差：${fmt(sdP)}\n众数：${modes.length ? modes.map(fmt).join('、') : '无'}`;
    }
    input.addEventListener('input', K.debounce(render, 120));
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-st]') : null;
      if (!b) return;
      input.value = b.dataset.st; render();
    });
    $('#stCopy', root).addEventListener('click', () => { if (report) ctx.copy(report, '统计报告已复制'); else ctx.toast('请先输入数据'); });
    $('#stClear', root).addEventListener('click', () => { input.value = ''; render(); input.focus(); });
    K.bindCopy(root, ctx);
    render();
  };

  /* ---------- ROI & payback ---------- */
  BT.roi = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="roiInit">初始投入（元）</label><input class="input input-mono input-lg" id="roiInit" type="number" min="0" step="0.01" value="100000"></div>
          <div class="field grow"><label class="field-label" for="roiFinal">期末总价值 / 累计回收（元）</label><input class="input input-mono input-lg" id="roiFinal" type="number" min="0" step="0.01" value="150000"></div>
          <div class="field field-narrow"><label class="field-label" for="roiYears">持有年数</label><input class="input input-mono" id="roiYears" type="number" min="0.01" step="0.1" value="3"></div>
        </div>
        <div class="alert alert-error" id="roiError" hidden></div>
        <div class="stat-tiles" id="roiStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">收益明细</span></div><div id="roiGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">回本进度</span><span class="hint" id="roiProgressLabel">—</span></div>
            <div class="prog-wrap"><div class="prog-head"><span>累计回收 / 初始投入</span><span id="roiPct">—</span></div><div class="prog"><i id="roiBar" style="width:0%"></i></div><div class="prog-foot"><span>0%</span><span>回本线 100%</span><span id="roiBarRight">—</span></div></div>
            <ul class="plain-list" style="margin-top:14px">
              <li><strong>ROI（投资回报率）</strong> =（期末价值 − 初始投入）÷ 初始投入 × 100%。</li>
              <li><strong>年化收益率（CAGR）</strong> =（期末价值 ÷ 初始投入）^(1 / 年数) − 1，假设收益按年复利增长。</li>
              <li><strong>静态回本周期</strong> = 初始投入 ÷ 年均净收益（按总净收益平均到每年估算）。</li>
            </ul>
          </div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="roiCopy">复制结果</button></div>
        <div class="alert alert-info">本工具只做基础数学换算，不考虑税费、手续费、通胀与现金流时间价值，也不构成任何投资建议。</div>
      </div>`;
    const initEl = $('#roiInit', root), finalEl = $('#roiFinal', root), yearsEl = $('#roiYears', root), err = $('#roiError', root), statsEl = $('#roiStats', root), gridEl = $('#roiGrid', root), bar = $('#roiBar', root), pctEl = $('#roiPct', root), progLabel = $('#roiProgressLabel', root), barRight = $('#roiBarRight', root);
    let result = null;
    const money = (n) => (n < 0 ? '-¥' : '¥') + Math.abs(n).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    function render() {
      err.hidden = true;
      const init = K.num(initEl.value, NaN), fin = K.num(finalEl.value, NaN), years = K.num(yearsEl.value, NaN);
      if (!Number.isFinite(init) || !Number.isFinite(fin) || !Number.isFinite(years) || init <= 0 || years <= 0) {
        err.textContent = '请填写大于 0 的初始投入、期末价值与持有年数。'; err.hidden = false; statsEl.innerHTML = ''; gridEl.innerHTML = ''; result = null; return;
      }
      const profit = fin - init;
      const roi = profit / init * 100;
      const cagr = (Math.pow(fin / init, 1 / years) - 1) * 100;
      const annualProfit = profit / years;
      const payback = profit > 0 ? init / annualProfit : Infinity;
      const multiple = fin / init;
      result = { init, fin, years, profit, roi, cagr, payback, multiple };
      statsEl.innerHTML = K.statTiles([
        ['ROI 投资回报率', (roi >= 0 ? '+' : '') + roi.toFixed(2) + '%', '总收益 ÷ 初始投入'],
        ['净收益', money(profit), profit >= 0 ? '盈利' : '亏损'],
        ['年化收益率 CAGR', (cagr >= 0 ? '+' : '') + cagr.toFixed(2) + '%', years + ' 年复利折算'],
        ['回本周期', profit > 0 ? payback.toFixed(2) + ' 年' : '无法回本', profit > 0 ? '年均净收益 ' + money(annualProfit) : '期末价值低于投入'],
      ], 0);
      gridEl.innerHTML = K.kv([
        ['初始投入', money(init)], ['期末价值', money(fin)], ['净收益', money(profit)],
        ['收益倍数', multiple.toFixed(3) + ' 倍'], ['年均净收益', money(annualProfit)],
        ['持有时间', years + ' 年'], ['月均净收益', money(annualProfit / 12)], ['总收益率', roi.toFixed(2) + '%'],
      ], true);
      const pct = init > 0 ? Math.min(200, fin / init * 100) : 0;
      bar.style.width = Math.max(0, Math.min(100, pct)) + '%';
      pctEl.textContent = (fin / init * 100).toFixed(1) + '%';
      progLabel.textContent = fin >= init ? '已收回成本' : '尚未回本';
      barRight.textContent = fin >= init ? '回本后盈余 ' + money(profit) : '缺口 ' + money(-profit);
    }
    [initEl, finalEl, yearsEl].forEach((el) => el.addEventListener('input', K.debounce(render, 100)));
    $('#roiCopy', root).addEventListener('click', () => {
      if (!result) { ctx.toast('请先填写有效数据'); return; }
      const r = result;
      ctx.copy(`初始投入：${money(r.init)}\n期末价值：${money(r.fin)}\n净收益：${money(r.profit)}\nROI：${r.roi.toFixed(2)}%\n年化收益率 CAGR：${r.cagr.toFixed(2)}%\n回本周期：${r.profit > 0 ? r.payback.toFixed(2) + ' 年' : '无法回本'}`, '投资回报结果已复制');
    });
    render();
  };

  /* ---------- Electricity cost ---------- */
  BT.power = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="pwW">电器功率（W）</label><input class="input input-mono input-lg" id="pwW" type="number" min="0" step="1" value="1200"></div>
          <div class="field field-narrow"><label class="field-label" for="pwH">每日使用（小时）</label><input class="input input-mono" id="pwH" type="number" min="0" max="24" step="0.1" value="2"></div>
          <div class="field field-narrow"><label class="field-label" for="pwD">每月天数</label><input class="input input-mono" id="pwD" type="number" min="1" max="31" step="1" value="30"></div>
          <div class="field field-narrow"><label class="field-label" for="pwP">电价（元 / 度）</label><input class="input input-mono" id="pwP" type="number" min="0" step="0.01" value="0.65"></div>
        </div>
        <div class="chip-row"><span class="micro-label">常见电器</span><button class="chip" type="button" data-pw="15|24|30|0.65">路由器 15W</button><button class="chip" type="button" data-pw="100|8|30|0.65">冰箱 100W</button><button class="chip" type="button" data-pw="1200|2|30|0.65">空调 1200W</button><button class="chip" type="button" data-pw="2000|1|30|0.65">电热水器 2000W</button><button class="chip" type="button" data-pw="120|5|30|0.65">台式电脑 120W</button></div>
        <div class="alert alert-error" id="pwError" hidden></div>
        <div class="stat-tiles" id="pwStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">耗电与费用明细</span></div><div id="pwGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">换算说明</span></div>
            <ul class="plain-list">
              <li>1 度电 = 1 千瓦时（kWh）= 功率 1000W 的电器连续运行 1 小时。</li>
              <li>日耗电量 = 功率（W）× 每日小时数 ÷ 1000；月耗电量 = 日耗电量 × 每月天数。</li>
              <li>实际耗电会随档位、启停、待机功率与峰谷电价变化，本结果按恒定功率估算。</li>
              <li>若使用阶梯电价或峰谷电价，可把平均电价填入「电价」一栏。</li>
            </ul>
          </div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="pwCopy">复制结果</button></div>
        <div class="result-box"><div class="result-head"><span class="result-title">常见电器参考</span><span class="hint">按每天使用时长估算</span></div><div id="pwTable"></div></div>
      </div>`;
    const wEl = $('#pwW', root), hEl = $('#pwH', root), dEl = $('#pwD', root), pEl = $('#pwP', root), err = $('#pwError', root), statsEl = $('#pwStats', root), gridEl = $('#pwGrid', root);
    let res = null;
    const money = (n) => '¥' + n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    function render() {
      err.hidden = true;
      const w = K.num(wEl.value, NaN), h = K.num(hEl.value, NaN), d = K.num(dEl.value, NaN), p = K.num(pEl.value, NaN);
      if (!Number.isFinite(w) || !Number.isFinite(h) || !Number.isFinite(d) || !Number.isFinite(p) || w < 0 || h < 0 || h > 24 || d < 1 || d > 31 || p < 0) {
        err.textContent = '请检查参数：功率与电价需 ≥ 0，每日使用 0–24 小时，每月天数 1–31。'; err.hidden = false; statsEl.innerHTML = ''; gridEl.innerHTML = ''; res = null; return;
      }
      const dayKwh = w * h / 1000, monthKwh = dayKwh * d, yearKwh = monthKwh * 12;
      const dayCost = dayKwh * p, monthCost = monthKwh * p, yearCost = yearKwh * p;
      res = { w, h, d, p, dayKwh, monthKwh, yearKwh, dayCost, monthCost, yearCost };
      statsEl.innerHTML = K.statTiles([
        ['每日耗电', dayKwh.toFixed(2) + ' 度', money(dayCost)],
        ['每月耗电', monthKwh.toFixed(1) + ' 度', money(monthCost)],
        ['每月电费', money(monthCost), monthKwh.toFixed(1) + ' kWh'],
        ['每年电费', money(yearCost), yearKwh.toFixed(0) + ' kWh'],
      ], 2);
      gridEl.innerHTML = K.kv([
        ['电器功率', w + ' W'], ['每日使用', h + ' 小时'], ['每月天数', d + ' 天'],
        ['电价', '¥' + p + ' / 度'], ['每日电费', money(dayCost)], ['每年耗电', yearKwh.toFixed(1) + ' 度'],
        ['每天待机 / 每小时成本', money(w / 1000 * p)], ['折合每年', (yearKwh * 0.581).toFixed(0) + ' kg CO₂（参考）'],
      ], true);
      const apps = [['LED 灯泡 10W', 10, 5], ['路由器 15W', 15, 24], ['笔记本电脑 65W', 65, 8], ['台式电脑 120W', 120, 5], ['电风扇 60W', 60, 8], ['冰箱 100W', 100, 8], ['洗衣机 500W', 500, 0.5], ['空调 1200W', 1200, 2], ['电热水器 2000W', 2000, 1], ['电磁炉 2100W', 2100, 0.5]];
      $('#pwTable', root).innerHTML = K.table(['电器', '功率', '每天使用', '日耗电', '月电费（参考）'], apps.map(([n, ww, hh]) => {
        const m = ww * hh / 1000 * d * p;
        return `<tr><td>${n}</td><td class="mono">${ww} W</td><td class="mono">${hh} h</td><td class="mono">${(ww * hh / 1000).toFixed(2)} 度</td><td class="mono">${money(m)}</td></tr>`;
      }).join(''), '');
    }
    [wEl, hEl, dEl, pEl].forEach((el) => el.addEventListener('input', K.debounce(render, 100)));
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-pw]') : null;
      if (!b) return;
      const [w, h, d, p] = b.dataset.pw.split('|'); wEl.value = w; hEl.value = h; dEl.value = d; pEl.value = p; render();
    });
    $('#pwCopy', root).addEventListener('click', () => {
      if (!res) { ctx.toast('请先填写有效参数'); return; }
      ctx.copy(`功率：${res.w} W\n每日使用：${res.h} 小时\n每日耗电：${res.dayKwh.toFixed(2)} 度（${money(res.dayCost)}）\n每月耗电：${res.monthKwh.toFixed(1)} 度（${money(res.monthCost)}）\n每年耗电：${res.yearKwh.toFixed(1)} 度（${money(res.yearCost)}）`, '电费估算已复制');
    });
    render();
  };

  /* ---------- Inflation & purchasing power ---------- */
  BT.inflation = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="ifAmt">当前金额（元）</label><input class="input input-mono input-lg" id="ifAmt" type="number" min="0" step="1" value="10000"></div>
          <div class="field field-narrow"><label class="field-label" for="ifRate">年通胀率（%）</label><input class="input input-mono" id="ifRate" type="number" min="-50" max="100" step="0.1" value="3"></div>
          <div class="field field-narrow"><label class="field-label" for="ifYears">年数</label><input class="input input-mono" id="ifYears" type="number" min="1" max="80" step="1" value="10"></div>
        </div>
        <div class="chip-row"><span class="micro-label">快捷场景</span><button class="chip" type="button" data-if="10000|3|10">1 万 · 3% · 10 年</button><button class="chip" type="button" data-if="100000|2|20">10 万 · 2% · 20 年</button><button class="chip" type="button" data-if="5000|5|5">5 千 · 5% · 5 年</button><button class="chip" type="button" data-if="1000000|2.5|30">100 万 · 2.5% · 30 年</button></div>
        <div class="alert alert-error" id="ifError" hidden></div>
        <div class="stat-tiles" id="ifStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">关键结果</span></div><div id="ifGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">怎么理解</span></div>
            <ul class="plain-list">
              <li><strong>未来物价</strong>：今天花这笔钱能买到的商品，在 n 年后大约需要花多少钱。</li>
              <li><strong>购买力</strong>：今天这笔钱如果一直不增值，n 年后相当于现在的多少购买力。</li>
              <li><strong>累计通胀</strong>：(1 + 通胀率)^n − 1，反映价格累计上涨幅度。</li>
              <li>通胀率可按近年的平均 CPI 自行调整；负值表示通货紧缩。</li>
            </ul>
          </div>
        </div>
        <div class="result-box"><div class="result-head"><span class="result-title">逐年变化</span><span class="hint" id="ifTableMeta">—</span></div><div id="ifTable"></div></div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="ifCopy">复制结果</button></div>
      </div>`;
    const amtEl = $('#ifAmt', root), rateEl = $('#ifRate', root), yearsEl = $('#ifYears', root), err = $('#ifError', root), statsEl = $('#ifStats', root), gridEl = $('#ifGrid', root), tableEl = $('#ifTable', root), tableMeta = $('#ifTableMeta', root);
    let res = null;
    const money = (n) => '¥' + n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    function render() {
      err.hidden = true;
      const amount = K.num(amtEl.value, NaN), rate = K.num(rateEl.value, NaN), years = K.num(yearsEl.value, NaN);
      if (!Number.isFinite(amount) || !Number.isFinite(rate) || !Number.isFinite(years) || amount < 0 || rate <= -100 || rate > 100 || years < 1 || years > 80) {
        err.textContent = '请填写有效参数：金额 ≥ 0，年通胀率在 -100% 到 100% 之间，年数 1–80。'; err.hidden = false; statsEl.innerHTML = ''; gridEl.innerHTML = ''; tableEl.innerHTML = ''; res = null; return;
      }
      const r = rate / 100, factor = Math.pow(1 + r, years);
      const futureCost = amount * factor;
      const futurePower = factor > 0 ? amount / factor : 0;
      const cumInflation = (factor - 1) * 100;
      const lossRate = amount > 0 ? (1 - futurePower / amount) * 100 : 0;
      res = { amount, rate, years, futureCost, futurePower, cumInflation, lossRate };
      statsEl.innerHTML = K.statTiles([
        [years + ' 年后的物价', money(futureCost), '买今天同样的东西'],
        ['累计通胀率', (cumInflation >= 0 ? '+' : '') + cumInflation.toFixed(1) + '%', '价格累计变化'],
        [years + ' 年后购买力', money(futurePower), '今天这笔钱值多少'],
        ['购买力缩水', lossRate.toFixed(1) + '%', '相对今天的比例'],
      ], 0);
      gridEl.innerHTML = K.kv([
        ['当前金额', money(amount)], ['年通胀率', rate.toFixed(2) + '%'], ['年数', years + ' 年'],
        ['未来物价', money(futureCost)], ['未来购买力', money(futurePower)], ['累计通胀', (cumInflation >= 0 ? '+' : '') + cumInflation.toFixed(2) + '%'],
        ['每年物价增加', money(amount * r)], ['相当于每年购买力', money(amount / (1 + r))],
      ], true);
      const step = years <= 12 ? 1 : years <= 30 ? 3 : 5;
      const rows = [];
      for (let y = 0; y <= years; y += (y === 0 || years - y >= step ? step : years - y)) {
        const f = Math.pow(1 + r, y);
        rows.push(`<tr><td class="mono">${y} 年</td><td class="mono">${money(amount * f)}</td><td class="mono">${money(f > 0 ? amount / f : 0)}</td><td class="mono">${((f - 1) * 100).toFixed(1)}%</td></tr>`);
        if (y === years) break;
        if (years - y < step) { const fEnd = Math.pow(1 + r, years); rows.push(`<tr><td class="mono">${years} 年</td><td class="mono">${money(amount * fEnd)}</td><td class="mono">${money(amount / fEnd)}</td><td class="mono">${((fEnd - 1) * 100).toFixed(1)}%</td></tr>`); break; }
      }
      tableEl.innerHTML = K.table(['年数', '等值物价', '固定金额购买力', '累计通胀'], rows.join(''), '');
      tableMeta.textContent = `每 ${step} 年抽样 · 共 ${rows.length} 行`;
    }
    [amtEl, rateEl, yearsEl].forEach((el) => el.addEventListener('input', K.debounce(render, 100)));
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-if]') : null;
      if (!b) return;
      const [a, r, y] = b.dataset.if.split('|'); amtEl.value = a; rateEl.value = r; yearsEl.value = y; render();
    });
    $('#ifCopy', root).addEventListener('click', () => {
      if (!res) { ctx.toast('请先填写有效参数'); return; }
      ctx.copy(`当前金额：${money(res.amount)}\n年通胀率：${res.rate}%\n年数：${res.years} 年\n${res.years} 年后等值物价：${money(res.futureCost)}\n${res.years} 年后购买力：${money(res.futurePower)}\n累计通胀：${res.cumInflation.toFixed(2)}%`, '通胀计算结果已复制');
    });
    render();
  };

/* ======================================================================
     v2.7 Calc Box additions — calc (scientific calculator), insurance
     ====================================================================== */
  const c27esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const c27el = (id, root) => root.querySelector('#' + id);

  /* ---------- 科学计算器 ---------- */
  BT.calc = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field"><label class="field-label" for="calcExpr">表达式 <span>支持 + − × ÷ ^ ! % 括号与函数</span></label><input class="input input-mono" id="calcExpr" type="text" inputmode="text" autocomplete="off" spellcheck="false" placeholder="例如：(12+8)*3/5 或 sin(30)+sqrt(16)" style="font-size:20px;font-weight:700;height:56px"></div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="calcMode">三角函数角度</label><select class="select select-sm" id="calcMode"><option value="deg" selected>角度（deg）</option><option value="rad">弧度（rad）</option></select></div>
          <span class="v27-note">按 Enter 或 = 计算 · 支持键盘直接输入</span>
        </div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">计算结果</span><span class="v27-tag" id="calcTag">等待计算</span></div>
          <div id="calcResult" style="font-size:30px;font-weight:800;letter-spacing:-0.02em;word-break:break-all;padding:6px 0">—</div>
          <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="calcCopy">复制结果</button><button class="btn btn-ghost btn-sm" type="button" id="calcUseResult">把结果填入表达式</button></div>
        </div>
        <div class="v27-stack" id="calcPad" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px">
          <button class="btn btn-ghost" type="button" data-calc="C">C</button><button class="btn btn-ghost" type="button" data-calc="back">⌫</button><button class="btn btn-secondary" type="button" data-calc="(">(</button><button class="btn btn-secondary" type="button" data-calc=")">)</button><button class="btn btn-secondary" type="button" data-calc="÷">÷</button>
          <button class="btn btn-ghost" type="button" data-calc="sin(">sin</button><button class="btn btn-ghost" type="button" data-calc="cos(">cos</button><button class="btn btn-ghost" type="button" data-calc="tan(">tan</button><button class="btn btn-secondary" type="button" data-calc="π">π</button><button class="btn btn-secondary" type="button" data-calc="×">×</button>
          <button class="btn btn-secondary" type="button" data-calc="7">7</button><button class="btn btn-secondary" type="button" data-calc="8">8</button><button class="btn btn-secondary" type="button" data-calc="9">9</button><button class="btn btn-ghost" type="button" data-calc="√(">√</button><button class="btn btn-secondary" type="button" data-calc="−">−</button>
          <button class="btn btn-secondary" type="button" data-calc="4">4</button><button class="btn btn-secondary" type="button" data-calc="5">5</button><button class="btn btn-secondary" type="button" data-calc="6">6</button><button class="btn btn-secondary" type="button" data-calc="^">xʸ</button><button class="btn btn-secondary" type="button" data-calc="+">+</button>
          <button class="btn btn-secondary" type="button" data-calc="1">1</button><button class="btn btn-secondary" type="button" data-calc="2">2</button><button class="btn btn-secondary" type="button" data-calc="3">3</button><button class="btn btn-ghost" type="button" data-calc="!">n!</button><button class="btn btn-ghost" type="button" data-calc="%">%</button>
          <button class="btn btn-secondary" type="button" data-calc="0">0</button><button class="btn btn-secondary" type="button" data-calc=".">.</button><button class="btn btn-secondary" type="button" data-calc="e">e</button><button class="btn btn-secondary" type="button" data-calc="Ans">Ans</button><button class="btn btn-primary" type="button" data-calc="=">=</button>
        </div>
        <div class="chip-row"><span class="micro-label">更多函数</span><button class="chip" type="button" data-calc="log(">log₁₀</button><button class="chip" type="button" data-calc="ln(">ln</button><button class="chip" type="button" data-calc="abs(">abs</button><button class="chip" type="button" data-calc="asin(">asin</button><button class="chip" type="button" data-calc="acos(">acos</button><button class="chip" type="button" data-calc="atan(">atan</button><button class="chip" type="button" data-calc="exp(">exp</button><button class="chip" type="button" data-calc="round(">round</button></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">计算历史</span><button class="btn btn-ghost btn-sm" type="button" id="calcClearHist">清空历史</button></div>
          <div class="v27-list" id="calcHist"></div>
        </div>
        <div class="alert alert-error" id="calcErr" hidden></div>
        <div class="alert alert-info">使用本地自研表达式解析器计算，支持括号、幂（右结合）、阶乘（0–170 整数）、百分比后缀（50% = 0.5）、科学计数法 e / π、Ans 上一次结果，以及 sin / cos / tan / asin / acos / atan / log / ln / sqrt / abs / exp / round 等函数。结果保留 12 位有效数字，历史记录仅保存在当前浏览器。</div>
      </div>`;
    const exprEl = c27el('calcExpr', root), resEl = c27el('calcResult', root), errEl = c27el('calcErr', root), tagEl = c27el('calcTag', root);
    const HIST_KEY = 'box27_calc_history_v1';
    let ans = 0, hist = [];
    try { hist = JSON.parse(localStorage.getItem(HIST_KEY) || '[]').slice(0, 20); } catch (e) { hist = []; }
    function showErr(msg) { errEl.textContent = msg || ''; errEl.hidden = !msg; }
    function formatNum(v) {
      if (!isFinite(v)) throw new Error('结果不是有限数字（可能除以 0 或溢出）。');
      if (Object.is(v, -0)) v = 0;
      const abs = Math.abs(v);
      if (abs !== 0 && (abs >= 1e13 || abs < 1e-9)) return v.toExponential(8).replace(/\.?0+e/, 'e');
      return String(Number(v.toPrecision(12)));
    }
    function factorial(n) {
      if (!Number.isFinite(n) || n < 0 || Math.floor(n) !== n) throw new Error('阶乘只支持非负整数。');
      if (n > 170) throw new Error('阶乘过大（最大支持 170!）。');
      let r = 1; for (let i = 2; i <= n; i++) r *= i; return r;
    }
    function tokenize(input) {
      const s = String(input || '')
        .replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–—]/g, '-')
        .replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/²/g, '^2');
      const tokens = []; let i = 0;
      while (i < s.length) {
        const ch = s[i];
        if (/\s/.test(ch)) { i++; continue; }
        if (/[0-9.]/.test(ch)) {
          let j = i, dot = 0;
          while (j < s.length && /[0-9.]/.test(s[j])) { if (s[j] === '.' && ++dot > 1) throw new Error('数字格式有误：' + s.slice(i, j + 1)); j++; }
          if (s[j] === 'e' && /[0-9]/.test(s[j + 1] || '')) {
            j++;
            if (s[j] === '+' || s[j] === '-') j++;
            while (j < s.length && /[0-9]/.test(s[j])) j++;
          }
          const num = Number(s.slice(i, j));
          if (!Number.isFinite(num)) throw new Error('无法识别数字：' + s.slice(i, j));
          tokens.push({ type: 'num', value: num }); i = j; continue;
        }
        if (/[A-Za-z_]/.test(ch)) {
          let j = i; while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j++;
          tokens.push({ type: 'ident', value: s.slice(i, j) }); i = j; continue;
        }
        if ('+-*/^()!%'.indexOf(ch) >= 0) { tokens.push({ type: 'op', value: ch }); i++; continue; }
        throw new Error('表达式中包含不支持的字符：' + ch);
      }
      return tokens;
    }
    function evaluate(input, deg, ansVal) {
      const tokens = tokenize(input);
      if (!tokens.length) throw new Error('请输入表达式。');
      let pos = 0;
      const peek = () => tokens[pos];
      const eat = (v) => { if (peek() && peek().value === v) { pos++; return true; } return false; };
      const toRad = (x) => deg ? x * Math.PI / 180 : x;
      const fromRad = (x) => deg ? x * 180 / Math.PI : x;
      const FUNCS = {
        sin: (x) => Math.sin(toRad(x)), cos: (x) => Math.cos(toRad(x)), tan: (x) => Math.tan(toRad(x)),
        asin: (x) => fromRad(Math.asin(x)), acos: (x) => fromRad(Math.acos(x)), atan: (x) => fromRad(Math.atan(x)),
        sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
        log: (x) => { if (x <= 0) throw new Error('log 的参数必须大于 0。'); return Math.log10(x); },
        ln: (x) => { if (x <= 0) throw new Error('ln 的参数必须大于 0。'); return Math.log(x); },
        sqrt: (x) => { if (x < 0) throw new Error('sqrt 的参数不能为负数。'); return Math.sqrt(x); },
        cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round,
      };
      function parseExpr() {
        let v = parseTerm();
        while (peek() && (peek().value === '+' || peek().value === '-')) {
          const op = tokens[pos++].value; const r = parseTerm();
          v = op === '+' ? v + r : v - r;
        }
        return v;
      }
      function startsPrimary(t) {
        if (!t) return false;
        if (t.type === 'num') return true;
        if (t.type === 'ident') return true;
        return t.value === '(';
      }
      function parseTerm() {
        let v = parseUnary();
        for (;;) {
          const t = peek();
          if (t && (t.value === '*' || t.value === '/')) {
            pos++; const r = parseUnary();
            if (t.value === '/') { if (r === 0) throw new Error('不能除以 0。'); v = v / r; } else v = v * r;
          } else if (t && (t.type === 'num' || t.type === 'ident' || t.value === '(')) {
            // implicit multiplication: 2(3+4), 2pi, 3sin(30)
            const r = parseUnary(); v = v * r;
          } else break;
        }
        return v;
      }
      function parseUnary() {
        if (peek() && peek().value === '-') { pos++; return -parseUnary(); }
        if (peek() && peek().value === '+') { pos++; return parseUnary(); }
        return parsePower();
      }
      function parsePower() {
        const base = parsePostfix();
        if (peek() && peek().value === '^') { pos++; const exp = parseUnary(); const out = Math.pow(base, exp); if (!isFinite(out)) throw new Error('幂运算结果超出范围或无效。'); return out; }
        return base;
      }
      function parsePostfix() {
        let v = parsePrimary();
        for (;;) {
          if (eat('!')) v = factorial(v);
          else if (eat('%')) v = v / 100;
          else break;
        }
        return v;
      }
      function parsePrimary() {
        const t = peek();
        if (!t) throw new Error('表达式不完整。');
        if (t.type === 'num') { pos++; return t.value; }
        if (t.type === 'ident') {
          pos++;
          const name = t.value;
          if (name === 'pi') return Math.PI;
          if (name === 'e') return Math.E;
          if (/^ans$/i.test(name)) return ansVal;
          const fn = FUNCS[name] || FUNCS[name.toLowerCase()];
          if (fn) {
            if (!eat('(')) throw new Error('函数 ' + name + ' 后面需要括号，例如 ' + name + '(30)。');
            const arg = parseExpr();
            if (!eat(')')) throw new Error('缺少右括号 )。');
            const out = fn(arg);
            if (!isFinite(out) || Number.isNaN(out)) throw new Error('函数 ' + name + ' 的结果无效。');
            return out;
          }
          throw new Error('未知的名称或函数：' + name);
        }
        if (eat('(')) {
          const v = parseExpr();
          if (!eat(')')) throw new Error('括号不匹配：缺少右括号 )。');
          return v;
        }
        throw new Error('无法解析符号：' + t.value);
      }
      const out = parseExpr();
      if (pos < tokens.length) throw new Error('表达式末尾有多余内容：' + tokens.slice(pos).map((t) => t.value).join(' '));
      if (!isFinite(out) || Number.isNaN(out)) throw new Error('结果无效（可能除以 0 或超出范围）。');
      return out;
    }
    function paintHist() {
      c27el('calcHist', root).innerHTML = hist.length ? hist.map((h, i) => `<div class="v27-item"><div style="flex:1;min-width:0"><div class="v27-note" style="word-break:break-all">${c27esc(h.e)}</div><strong style="word-break:break-all">= ${c27esc(h.r)}</strong></div><button class="btn btn-ghost btn-sm" type="button" data-hist="${i}">填入</button></div>`).join('') : '<span class="v27-note">还没有计算记录，算一个试试。</span>';
    }
    function calculate() {
      showErr('');
      try {
        const expr = exprEl.value.trim();
        const v = evaluate(expr, c27el('calcMode', root).value === 'deg', ans);
        ans = v;
        const out = formatNum(v);
        resEl.textContent = out;
        tagEl.textContent = '已计算';
        tagEl.className = 'v27-tag v27-tag-acid';
        hist.unshift({ e: expr, r: out });
        hist = hist.slice(0, 20);
        try { localStorage.setItem(HIST_KEY, JSON.stringify(hist)); } catch (e) { /* ignore quota */ }
        paintHist();
      } catch (e) {
        resEl.textContent = '—';
        tagEl.textContent = '计算失败';
        tagEl.className = 'v27-tag';
        showErr(e && e.message ? e.message : '表达式无法计算。');
      }
    }
    function insert(str) {
      const el = exprEl;
      const start = typeof el.selectionStart === 'number' ? el.selectionStart : el.value.length;
      const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : el.value.length;
      el.value = el.value.slice(0, start) + str + el.value.slice(end);
      const p = start + str.length;
      try { el.focus(); el.setSelectionRange(p, p); } catch (e) { /* ignore */ }
    }
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-calc]') : null;
      if (b) {
        const v = b.dataset.calc;
        if (v === '=') calculate();
        else if (v === 'C') { exprEl.value = ''; resEl.textContent = '—'; tagEl.textContent = '等待计算'; tagEl.className = 'v27-tag'; showErr(''); exprEl.focus(); }
        else if (v === 'back') {
          const s = typeof exprEl.selectionStart === 'number' ? exprEl.selectionStart : exprEl.value.length;
          const e2 = typeof exprEl.selectionEnd === 'number' ? exprEl.selectionEnd : exprEl.value.length;
          if (s !== e2) exprEl.value = exprEl.value.slice(0, s) + exprEl.value.slice(e2);
          else if (s > 0) { exprEl.value = exprEl.value.slice(0, s - 1) + exprEl.value.slice(s); try { exprEl.setSelectionRange(s - 1, s - 1); } catch (err) {} }
          exprEl.focus();
        } else { insert(v); }
        return;
      }
      const hb = e.target instanceof Element ? e.target.closest('[data-hist]') : null;
      if (hb) { const h = hist[Number(hb.dataset.hist)]; if (h) { exprEl.value = h.e; exprEl.focus(); } }
    });
    exprEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); calculate(); } });
    c27el('calcMode', root).addEventListener('change', () => { if (resEl.textContent !== '—') calculate(); });
    c27el('calcCopy', root).addEventListener('click', () => ctx.copy(resEl.textContent === '—' ? '' : resEl.textContent, resEl.textContent === '—' ? '还没有可复制的结果' : '结果已复制'));
    c27el('calcUseResult', root).addEventListener('click', () => { if (resEl.textContent === '—') { showErr('请先计算出一个结果。'); return; } exprEl.value = ''; insert(resEl.textContent); exprEl.focus(); });
    c27el('calcClearHist', root).addEventListener('click', () => { hist = []; try { localStorage.removeItem(HIST_KEY); } catch (e) {} paintHist(); });
    paintHist();
    exprEl.value = '(12+8)*3/5';
    exprEl.focus();
  };

  /* ---------- 五险一金计算器 ---------- */
  BT.insurance = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="v27-grid-2">
          <div class="field"><label class="field-label" for="insSalary">税前月薪（元）</label><input class="input" id="insSalary" type="number" min="0" step="100" value="12000" inputmode="decimal"></div>
          <div class="field"><label class="field-label" for="insBase">社保 / 公积金缴费基数（元）<span>默认同月薪，可按当地上下限调整</span></label><input class="input" id="insBase" type="number" min="0" step="100" value="12000" inputmode="decimal"></div>
        </div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="insFund">公积金缴存比例（个人 = 公司）</label><select class="select select-sm" id="insFund"><option value="5">5%</option><option value="6">6%</option><option value="7" selected>7%</option><option value="8">8%</option><option value="10">10%</option><option value="12">12%</option></select></div>
          <label class="switch" for="insSync"><input type="checkbox" id="insSync" checked><span class="switch-track" aria-hidden="true"></span><span>缴费基数跟随月薪</span></label>
          <span class="v27-note">参考比例，各地政策不同，可在下方调整</span>
        </div>
        <details class="result-box" style="padding:14px 16px">
          <summary style="cursor:pointer;font-weight:700">自定义缴费比例（%）</summary>
          <div class="v27-grid-2" style="margin-top:12px">
            <div class="field"><label class="field-label" for="insPensionP">养老保险 · 个人</label><input class="input input-sm" id="insPensionP" type="number" min="0" max="30" step="0.1" value="8"></div>
            <div class="field"><label class="field-label" for="insPensionC">养老保险 · 公司</label><input class="input input-sm" id="insPensionC" type="number" min="0" max="30" step="0.1" value="16"></div>
            <div class="field"><label class="field-label" for="insMedicalP">医疗保险 · 个人</label><input class="input input-sm" id="insMedicalP" type="number" min="0" max="20" step="0.1" value="2"></div>
            <div class="field"><label class="field-label" for="insMedicalC">医疗保险 · 公司</label><input class="input input-sm" id="insMedicalC" type="number" min="0" max="20" step="0.1" value="9.8"></div>
            <div class="field"><label class="field-label" for="insUnempP">失业保险 · 个人</label><input class="input input-sm" id="insUnempP" type="number" min="0" max="5" step="0.1" value="0.5"></div>
            <div class="field"><label class="field-label" for="insUnempC">失业保险 · 公司</label><input class="input input-sm" id="insUnempC" type="number" min="0" max="5" step="0.1" value="0.5"></div>
            <div class="field"><label class="field-label" for="insInjuryC">工伤保险 · 公司</label><input class="input input-sm" id="insInjuryC" type="number" min="0" max="5" step="0.05" value="0.2"></div>
            <div class="field"><label class="field-label" for="insMaternityC">生育保险 · 公司</label><input class="input input-sm" id="insMaternityC" type="number" min="0" max="5" step="0.1" value="0.8"></div>
            <div class="field"><label class="field-label" for="insMedicalFix">大病医疗 · 个人固定额（元/月）</label><input class="input input-sm" id="insMedicalFix" type="number" min="0" step="0.5" value="3"></div>
          </div>
          <div class="panel-actions"><button class="btn btn-ghost btn-sm" type="button" id="insReset">恢复默认比例</button></div>
        </details>
        <div class="stat-tiles" id="insTiles"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">缴费明细</span><span class="v27-note">基数：<span id="insBaseMeta">—</span></span></div>
          <div class="table-wrap"><table class="data-table" id="insTable"></table></div>
        </div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">个人缴纳构成</span><span class="v27-note">占税前比例</span></div>
          <div class="v27-stack" id="insBars"></div>
        </div>
        <div class="alert alert-error" id="insErr" hidden></div>
        <div class="alert alert-info">五险一金 = 养老、医疗、失业、工伤、生育保险 + 住房公积金。默认比例仅为常见参考（个人合计约 10.5%+3 元，公司合计约 27.3%，公积金 7%），不同城市、户籍与年度基数上下限差异较大，请以当地社保 / 公积金中心口径为准。结果“到手”= 税前 − 个人五险一金，<strong>未扣除个人所得税</strong>与专项附加；企业总成本 = 税前 + 公司缴纳部分。</div>
      </div>`;
    const DEFAULTS = { insPensionP: 8, insPensionC: 16, insMedicalP: 2, insMedicalC: 9.8, insUnempP: 0.5, insUnempC: 0.5, insInjuryC: 0.2, insMaternityC: 0.8, insMedicalFix: 3 };
    const money = (n) => '¥' + (Math.round(n * 100) / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const val = (id) => { const v = parseFloat(c27el(id, root).value); return isFinite(v) && v >= 0 ? v : 0; };
    function showErr(msg) { const e = c27el('insErr', root); e.textContent = msg || ''; e.hidden = !msg; }
    function render() {
      showErr('');
      const salary = val('insSalary');
      if (c27el('insSync', root).checked) c27el('insBase', root).value = c27el('insSalary', root).value;
      const base = val('insBase');
      if (!(salary > 0)) { showErr('请输入大于 0 的税前月薪。'); }
      const fundRate = parseFloat(c27el('insFund', root).value) || 7;
      const rows = [
        { name: '养老保险', base, p: val('insPensionP'), c: val('insPensionC'), fixP: 0 },
        { name: '医疗保险', base, p: val('insMedicalP'), c: val('insMedicalC'), fixP: val('insMedicalFix') },
        { name: '失业保险', base, p: val('insUnempP'), c: val('insUnempC'), fixP: 0 },
        { name: '工伤保险', base, p: 0, c: val('insInjuryC'), fixP: 0 },
        { name: '生育保险', base, p: 0, c: val('insMaternityC'), fixP: 0 },
        { name: '住房公积金', base, p: fundRate, c: fundRate, fixP: 0 },
      ];
      rows.forEach((r) => { r.payP = r.base * r.p / 100 + r.fixP; r.payC = r.base * r.c / 100; });
      const totalP = rows.reduce((s, r) => s + r.payP, 0), totalC = rows.reduce((s, r) => s + r.payC, 0);
      const net = salary - totalP, cost = salary + totalC;
      c27el('insBaseMeta', root).textContent = money(base);
      c27el('insTiles', root).innerHTML = K.statTiles([
        ['税前月薪', money(salary), '应发工资'],
        ['个人五险一金', money(totalP), '占税前 ' + (salary > 0 ? (totalP / salary * 100).toFixed(1) : '0.0') + '%'],
        ['预计到手', money(net), '税前 − 个人缴纳（未计个税）'],
        ['公司缴纳', money(totalC), '企业总成本 ' + money(cost)],
      ], 0);
      const tr = rows.map((r) => `<tr><td><strong>${r.name}</strong></td><td class="num">${money(r.base)}</td><td class="num">${r.p}%${r.fixP ? ' + ' + r.fixP + ' 元' : ''}</td><td class="num">${money(r.payP)}</td><td class="num">${r.c}%</td><td class="num">${money(r.payC)}</td></tr>`).join('');
      c27el('insTable', root).innerHTML = `<thead><tr><th>项目</th><th class="num">缴费基数</th><th class="num">个人比例</th><th class="num">个人缴纳</th><th class="num">公司比例</th><th class="num">公司缴纳</th></tr></thead><tbody>${tr}</tbody><tfoot><tr><td><strong>合计</strong></td><td class="num">—</td><td class="num">—</td><td class="num"><strong>${money(totalP)}</strong></td><td class="num">—</td><td class="num"><strong>${money(totalC)}</strong></td></tr></tfoot>`;
      const max = Math.max(...rows.map((r) => r.payP), 1);
      c27el('insBars', root).innerHTML = rows.map((r) => `<div class="v27-row"><span style="width:84px;flex:none;font-weight:600">${r.name}</span><div style="flex:1;height:12px;border:1px solid #D4D4D4;background:#fff;overflow:hidden"><div style="height:100%;width:${Math.round(r.payP / max * 100)}%;background:${r.payP ? '#D4FF33' : 'transparent'};border-right:1px solid #1A1A1A"></div></div><span class="num" style="width:96px;flex:none;text-align:right">${money(r.payP)}</span></div>`).join('');
    }
    const ids = ['insSalary', 'insBase', 'insFund', 'insSync', 'insPensionP', 'insPensionC', 'insMedicalP', 'insMedicalC', 'insUnempP', 'insUnempC', 'insInjuryC', 'insMaternityC', 'insMedicalFix'];
    ids.forEach((id) => { const el = c27el(id, root); el.addEventListener('input', K.debounce(render, 100)); el.addEventListener('change', render); });
    c27el('insReset', root).addEventListener('click', () => {
      Object.keys(DEFAULTS).forEach((k) => { c27el(k, root).value = DEFAULTS[k]; });
      c27el('insFund', root).value = '7';
      render();
    });
    render();
  };

})();