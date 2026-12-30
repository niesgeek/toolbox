/* cfi.ccwu.cc — v3.8.0 China Individual Income Tax Calculator (toolfk-inspired)
   tax: cumulative withholding estimate for monthly salary + annual bonus comparison (separate vs merged). */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  const YEAR_BRACKETS = [
    { limit: 36000, rate: 0.03, quick: 0 },
    { limit: 144000, rate: 0.10, quick: 2520 },
    { limit: 300000, rate: 0.20, quick: 16920 },
    { limit: 420000, rate: 0.25, quick: 31920 },
    { limit: 660000, rate: 0.30, quick: 52920 },
    { limit: 960000, rate: 0.35, quick: 85920 },
    { limit: Infinity, rate: 0.45, quick: 181920 }
  ];
  const BONUS_BRACKETS = [
    { limit: 3000, rate: 0.03, quick: 0 },
    { limit: 12000, rate: 0.10, quick: 210 },
    { limit: 25000, rate: 0.20, quick: 1410 },
    { limit: 35000, rate: 0.25, quick: 2660 },
    { limit: 55000, rate: 0.30, quick: 4410 },
    { limit: 80000, rate: 0.35, quick: 7160 },
    { limit: Infinity, rate: 0.45, quick: 15160 }
  ];

  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function bracketFor(amount, table) {
    for (let i = 0; i < table.length; i++) if (amount <= table[i].limit) return table[i];
    return table[table.length - 1];
  }
  function annualTax(taxable) {
    if (!(taxable > 0)) return 0;
    const b = bracketFor(taxable, YEAR_BRACKETS);
    return Math.max(0, round2(taxable * b.rate - b.quick));
  }
  function bonusSeparate(bonus) {
    if (!(bonus > 0)) return { tax: 0, rate: 0, quick: 0 };
    const b = bracketFor(round2(bonus / 12), BONUS_BRACKETS);
    return { tax: Math.max(0, round2(bonus * b.rate - b.quick)), rate: b.rate, quick: b.quick };
  }
  function fmt(n) { return (Number.isFinite(n) ? n : 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function money(n) { return '¥' + fmt(n); }

  BT.tax = function (root, ctx) {
    root.innerHTML = `
      <div class="panel tax-panel">
        <div class="tax-grid">
          <div class="field"><label class="field-label" for="taxSalary">税前月薪（元）</label><input class="input" id="taxSalary" type="number" min="0" step="100" value="20000" inputmode="decimal"></div>
          <div class="field"><label class="field-label" for="taxIns">个人五险一金（元 / 月）<span>可先用五险一金计算器估算</span></label><input class="input" id="taxIns" type="number" min="0" step="100" value="3000" inputmode="decimal"></div>
          <div class="field"><label class="field-label" for="taxAdd">专项附加扣除（元 / 月）<span>子女教育、住房、赡养老人等合计</span></label><input class="input" id="taxAdd" type="number" min="0" step="100" value="0" inputmode="decimal"></div>
          <div class="field"><label class="field-label" for="taxOther">其他扣除（元 / 月）<span>个人养老金、商业健康险等</span></label><input class="input" id="taxOther" type="number" min="0" step="100" value="0" inputmode="decimal"></div>
          <div class="field"><label class="field-label" for="taxThreshold">基本减除费用（元 / 月）</label><input class="input" id="taxThreshold" type="number" min="0" step="500" value="5000" inputmode="decimal"></div>
          <div class="field"><label class="field-label" for="taxMonth">计算到第几个月 <span>累计预扣，税额随月份变化</span></label>
            <select class="select" id="taxMonth">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}"${i === 11 ? ' selected' : ''}>第 ${i + 1} 个月${i === 11 ? '（全年）' : ''}</option>`).join('')}</select>
          </div>
        </div>
        <div class="alert alert-error" id="taxError" hidden></div>
        <div class="stat-tiles" id="taxTiles"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">累计预扣明细</span><span class="hint" id="taxMeta"></span></div>
          <div id="taxTable"></div>
        </div>
        <div class="result-box tax-bonus-box">
          <div class="result-head"><span class="result-title">年终奖计税对比</span><span class="hint">单独计税 vs 并入综合所得（按全年 12 个月估算）</span></div>
          <div class="tax-bonus-input"><div class="field"><label class="field-label" for="taxBonus">全年一次性奖金（元）<span>填 0 不看对比</span></label><input class="input" id="taxBonus" type="number" min="0" step="100" value="0" inputmode="decimal"></div></div>
          <div id="taxBonusOut"></div>
        </div>
        <div class="alert alert-info">按居民个人工资薪金「累计预扣法」估算：累计预扣预缴应纳税所得额 = 累计收入 − 累计基本减除费用 − 累计专项扣除（五险一金）− 累计专项附加扣除 − 累计依法确定的其他扣除，再按 3%–45% 七级超额累进预扣率表计算。未考虑跨单位任职、劳务报酬、稿酬、补退税、捐赠等特殊情形，实际以扣缴义务人申报和税务机关口径为准；年终奖单独计税政策现行延续至 2027 年 12 月 31 日，如有调整以官方最新规定为准。</div>
      </div>`;

    const ids = ['taxSalary', 'taxIns', 'taxAdd', 'taxOther', 'taxThreshold', 'taxMonth', 'taxBonus'];
    const err = $('#taxError', root), tiles = $('#taxTiles', root), tableEl = $('#taxTable', root), metaEl = $('#taxMeta', root), bonusOut = $('#taxBonusOut', root);
    function val(id) { const v = parseFloat($('#' + id, root).value); return Number.isFinite(v) && v > 0 ? v : 0; }
    function showErr(msg) { err.textContent = msg || ''; err.hidden = !msg; }

    function calc() {
      showErr('');
      const salary = val('taxSalary');
      if (!(salary > 0)) {
        showErr('请输入大于 0 的税前月薪。');
        tiles.innerHTML = ''; tableEl.innerHTML = ''; metaEl.textContent = ''; bonusOut.innerHTML = '<p class="hint">填写月薪与年终奖后自动对比两种计税方式。</p>';
        return;
      }
      const social = val('taxIns'), add = val('taxAdd'), other = val('taxOther'), threshold = val('taxThreshold');
      const N = clamp(parseInt($('#taxMonth', root).value, 10) || 12, 1, 12);
      const months = [];
      let prevCum = 0;
      for (let m = 1; m <= N; m++) {
        const cumDeduct = (threshold + social + add + other) * m;
        const cumTaxable = Math.max(0, salary * m - cumDeduct);
        const cumDue = annualTax(cumTaxable);
        const monthTax = Math.max(0, round2(cumDue - prevCum));
        const net = round2(salary - social - monthTax);
        months.push({ m, cumDeduct, cumTaxable, cumDue, monthTax, net });
        prevCum = round2(prevCum + monthTax);
      }
      const last = months[months.length - 1];
      tiles.innerHTML = K.statTiles([
        ['累计应税所得', money(last.cumTaxable), '截至第 ' + N + ' 个月'],
        ['累计预扣个税', money(prevCum), '累计预扣法'],
        ['第 ' + N + ' 月个税', money(last.monthTax), '当月应预扣'],
        ['第 ' + N + ' 月到手', money(last.net), '税前 − 五险一金 − 本月个税']
      ], 2);
      metaEl.textContent = '共计算 1–' + N + ' 个月 · 每月基本减除 ' + money(threshold);
      const rows = months.map((r) => `<tr><td class="num">${r.m}</td><td class="num">${money(salary)}</td><td class="num">${money(r.cumDeduct)}</td><td class="num">${money(r.cumTaxable)}</td><td class="num">${money(r.cumDue)}</td><td class="num"><strong>${money(r.monthTax)}</strong></td><td class="num">${money(r.net)}</td></tr>`).join('');
      tableEl.innerHTML = `<div class="table-wrap"><table class="data-table tax-table"><thead><tr><th class="num">月份</th><th class="num">税前月薪</th><th class="num">累计减除</th><th class="num">累计应税所得</th><th class="num">累计税额</th><th class="num">本月个税</th><th class="num">本月到手</th></tr></thead><tbody>${rows}</tbody></table></div>`;

      const bonus = val('taxBonus');
      if (!(bonus > 0)) {
        bonusOut.innerHTML = '<p class="hint">填写年终奖金额后，会同时计算「单独计税」与「并入综合所得」两种方式的税额与到手金额。</p>';
        return;
      }
      const baseAnnualTaxable = Math.max(0, (salary - threshold - social - add - other) * 12);
      const baseTax = annualTax(baseAnnualTaxable);
      const mergedExtra = Math.max(0, round2(annualTax(baseAnnualTaxable + bonus) - baseTax));
      const sep = bonusSeparate(bonus);
      const sepNet = round2(bonus - sep.tax), mergedNet = round2(bonus - mergedExtra), mergedRate = bracketFor(baseAnnualTaxable + bonus, YEAR_BRACKETS).rate;
      const better = sep.tax < mergedExtra ? 'separate' : (mergedExtra < sep.tax ? 'merged' : 'equal');
      const diff = round2(Math.abs(sep.tax - mergedExtra));
      const tr1 = `<tr class="${better === 'separate' ? 'is-best' : ''}"><td><strong>单独计税</strong></td><td>${(sep.rate * 100).toFixed(0)}%（月均 ${fmt(round2(bonus / 12))} 元）</td><td class="num">${money(sep.tax)}</td><td class="num"><strong>${money(sepNet)}</strong></td></tr>`;
      const tr2 = `<tr class="${better === 'merged' ? 'is-best' : ''}"><td><strong>并入综合所得</strong></td><td>${(mergedRate * 100).toFixed(0)}%（全年综合所得边际档）</td><td class="num">${money(mergedExtra)}</td><td class="num"><strong>${money(mergedNet)}</strong></td></tr>`;
      const table = K.table(['计税方式', '适用税率', '奖金应纳税额', '奖金到手'], tr1 + tr2, 'tax-bonus-table');
      const msg = better === 'separate'
        ? '推荐单独计税：比并入综合所得少缴 ' + money(diff) + '。'
        : (better === 'merged' ? '推荐并入综合所得：比单独计税少缴 ' + money(diff) + '。' : '两种计税方式税额相同，可任选其一。');
      bonusOut.innerHTML = table + `<div class="alert alert-ok tax-bonus-tip">${esc(msg)}</div>` +
        '<p class="hint">「并入综合所得」按当前月薪、五险一金与扣除项持续 12 个月估算，增量税额 = 含奖金后的全年综合所得税额 − 不含奖金的全年税额。</p>';
    }

    ids.forEach((id) => {
      const el = $('#' + id, root);
      el.addEventListener('input', K.debounce(calc, 80));
      el.addEventListener('change', calc);
    });
    calc();
  };
})();