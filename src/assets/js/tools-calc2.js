/* Calc box batch 2: bmr, age, discount, tip, vat, salary, fuel, stats,
   roi, power, inflation, calc, insurance, bizdays, fee, iban, currency,
   eta, tax, prepay, autocost. Own implementation. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};
  const h = (tag, attrs, children) => window.T.h(tag, attrs, children);

  /* ---------------- shared helpers ---------------- */
  function fmt(n, d) {
    if (!isFinite(n)) return '-';
    const digits = d == null ? 2 : d;
    return Number(n).toLocaleString('zh-CN', {
      minimumFractionDigits: digits, maximumFractionDigits: digits,
    });
  }
  const M = (n, c) => (c || '¥') + fmt(n, 2);
  function trim(n, d) {
    if (!isFinite(n)) return '-';
    const v = parseFloat(Number(n).toFixed(d == null ? 4 : d));
    return v.toLocaleString('zh-CN', { maximumFractionDigits: d == null ? 4 : d });
  }
  const pct = (n, d) => trim(n, d == null ? 2 : d) + '%';

  function nf(label, value, hint, step) {
    const el = window.T.input('number', '', value);
    el.step = step || 'any'; el.inputMode = 'decimal';
    return { el, wrap: window.T.field(label, el, hint) };
  }
  function sf(label, options, value, hint) {
    const el = window.T.select(options, value);
    return { el, wrap: window.T.field(label, el, hint) };
  }
  function df(label, value, hint) {
    const el = window.T.input('date', '', value);
    return { el, wrap: window.T.field(label, el, hint) };
  }
  function tf(label, value, hint) {
    const el = window.T.input('text', '', value);
    return { el, wrap: window.T.field(label, el, hint) };
  }
  function val(f, label, opts) {
    opts = opts || {};
    const raw = String(f.el.value).trim();
    if (raw === '') {
      if (opts.allowEmpty) return opts.emptyValue != null ? opts.emptyValue : 0;
      throw new Error('请填写' + label);
    }
    const v = Number(raw);
    if (!isFinite(v)) throw new Error(label + '请输入有效数字');
    if (opts.gt != null && !(v > opts.gt)) throw new Error(label + '须大于 ' + opts.gt);
    if (opts.gte != null && !(v >= opts.gte)) throw new Error(label + '须不小于 ' + opts.gte);
    if (opts.int && !Number.isInteger(v)) throw new Error(label + '须为整数');
    return v;
  }
  function layout(root, T, formEls, note) {
    const err = T.errorBox();
    let text = '';
    const out = h('div', { class: 'stack' });
    root.appendChild(h('div', { class: 'tool-toolbar' }, [
      h('div', { class: 'row wrap' }, [T.copyBtn(() => text)]),
      note ? h('span', { class: 'hint', text: note }) : null,
    ]));
    root.appendChild(h('div', { class: 'tool-grid' }, [
      h('div', { class: 'pane' }, [h('div', { class: 'pane-label', text: '输入' }),
        h('div', { class: 'stack' }, formEls)]),
      h('div', { class: 'pane' }, [h('div', { class: 'pane-label', text: '结果' }), out, err.el]),
    ]));
    return {
      out, err,
      set(t) { text = t; },
      render(nodes, copyText) {
        out.innerHTML = '';
        (Array.isArray(nodes) ? nodes : [nodes]).forEach((n) => { if (n) out.appendChild(n); });
        text = copyText || '';
      },
    };
  }
  function wire(fields, run) {
    window.T.onInput(fields.map((f) => f.el || f), run);
    run();
  }
  function guard(L, fn) {
    return function () {
      L.err.clear();
      try { fn(); } catch (e) { L.out.innerHTML = ''; L.set(''); L.err.show(e.message || String(e)); }
    };
  }
  const hintP = (t) => h('p', { class: 'hint', text: t });

  function parseDate(el, label) {
    const v = String(el.value || '').trim();
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) throw new Error('请选择' + label);
    return new Date(+m[1], +m[2] - 1, +m[3]);
  }
  const pad2 = (n) => String(n).padStart(2, '0');
  function fmtDate(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      ' 周' + '日一二三四五六'[d.getDay()];
  }
  function isoDate(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  const todayStr = () => isoDate(new Date());

  /* 中国个税税率表（综合所得年度 / 年终奖月度换算） */
  const TAX_YEAR = [
    [36000, 0.03, 0], [144000, 0.10, 2520], [300000, 0.20, 16920],
    [420000, 0.25, 31920], [660000, 0.30, 52920], [960000, 0.35, 85920],
    [Infinity, 0.45, 181920],
  ];
  const TAX_BONUS = [
    [3000, 0.03, 0], [12000, 0.10, 210], [25000, 0.20, 1410],
    [35000, 0.25, 2660], [55000, 0.30, 4410], [80000, 0.35, 7160],
    [Infinity, 0.45, 15160],
  ];
  function taxByTable(taxable, table) {
    if (taxable <= 0) return { tax: 0, rate: 0, quick: 0 };
    for (const [limit, rate, quick] of table) {
      if (taxable <= limit) return { tax: taxable * rate - quick, rate, quick };
    }
    return { tax: 0, rate: 0, quick: 0 };
  }
  /* 年终奖单独计税：奖金÷12 找税率，税额 = 奖金全额 × 税率 − 速算扣除数 */
  function bonusTax(bonus) {
    if (bonus <= 0) return { tax: 0, rate: 0, quick: 0 };
    const monthly = bonus / 12;
    for (const [limit, rate, quick] of TAX_BONUS) {
      if (monthly <= limit) return { tax: bonus * rate - quick, rate, quick };
    }
    return { tax: 0, rate: 0, quick: 0 };
  }

  /* ---------------- 1. bmr ---------------- */
  window.BOX_TOOLS.bmr = function (root, T) {
    const sex = T.seg([['male', '男'], ['female', '女']], 'male', () => run());
    const age = nf('年龄（岁）', 30);
    const height = nf('身高（cm）', 175);
    const weight = nf('体重（kg）', 70);
    const act = sf('活动水平', [
      ['1.2', '久坐（几乎不运动）×1.2'], ['1.375', '轻度活动（每周 1–3 天）×1.375'],
      ['1.55', '中度活动（每周 3–5 天）×1.55'], ['1.725', '高度活动（每周 6–7 天）×1.725'],
      ['1.9', '运动员/体力劳动 ×1.9'],
    ], '1.55');
    const goal = sf('目标', [
      ['-500', '减脂（每日 −500 千卡）'], ['-250', '缓慢减脂（−250）'],
      ['0', '维持体重'], ['300', '增肌（+300）'], ['500', '快速增重（+500）'],
    ], '0');
    const L = layout(root, T, [T.field('性别', sex), age.wrap, height.wrap, weight.wrap, act.wrap, goal.wrap],
      'Mifflin-St Jeor 公式估算');
    const run = guard(L, () => {
      const a = val(age, '年龄', { gt: 0 }), ht = val(height, '身高', { gt: 0 }), w = val(weight, '体重', { gt: 0 });
      const bmr = 10 * w + 6.25 * ht - 5 * a + (sex.get() === 'male' ? 5 : -161);
      const tdee = bmr * Number(act.el.value);
      const target = Math.max(1200, tdee + Number(goal.el.value));
      const protein = w * (Number(goal.el.value) < 0 ? 2.0 : 1.8);
      const fat = target * 0.25 / 9;
      const carbs = Math.max(0, (target - protein * 4 - fat * 9) / 4);
      const bmi = w / Math.pow(ht / 100, 2);
      const lo = 18.5 * Math.pow(ht / 100, 2), hi = 24 * Math.pow(ht / 100, 2);
      const lines = [
        '基础代谢 BMR：' + fmt(bmr, 0) + ' 千卡/天',
        '每日总消耗 TDEE：' + fmt(tdee, 0) + ' 千卡/天',
        '目标摄入：' + fmt(target, 0) + ' 千卡/天',
        '蛋白质 ' + fmt(protein, 0) + ' g · 脂肪 ' + fmt(fat, 0) + ' g · 碳水 ' + fmt(carbs, 0) + ' g',
      ];
      L.render([
        T.statGrid([[fmt(bmr, 0), 'BMR 千卡/天'], [fmt(tdee, 0), 'TDEE 千卡/天'], [fmt(target, 0), '目标摄入 千卡/天']]),
        T.kvTable([
          ['蛋白质建议', fmt(protein, 0) + ' g/天（' + (Number(goal.el.value) < 0 ? '2.0' : '1.8') + ' g/kg 体重）'],
          ['脂肪建议', fmt(fat, 0) + ' g/天（约占热量 25%）'],
          ['碳水建议', fmt(carbs, 0) + ' g/天（剩余热量）'],
          ['BMI', trim(bmi, 1) + '（健康体重约 ' + fmt(lo, 1) + '–' + fmt(hi, 1) + ' kg）'],
        ]),
        hintP('口径：BMR = 10×体重 + 6.25×身高 − 5×年龄 ' + (sex.get() === 'male' ? '+ 5（男）' : '− 161（女）') +
          '；TDEE = BMR × 活动系数。均为估算值，个体差异较大。'),
      ], lines.join('\n'));
    });
    wire([age, height, weight, act, goal], run);
  };

  /* ---------------- 2. age ---------------- */
  window.BOX_TOOLS.age = function (root, T) {
    const birth = df('出生日期', '1995-06-15');
    const ref = df('计算日期', todayStr());
    const L = layout(root, T, [birth.wrap, ref.wrap], '周岁按生日是否已过计算');
    const ZODIAC = [[1, 20, '摩羯座'], [2, 19, '水瓶座'], [3, 21, '双鱼座'], [4, 20, '白羊座'],
      [5, 21, '金牛座'], [6, 22, '双子座'], [7, 23, '巨蟹座'], [8, 23, '狮子座'],
      [9, 23, '处女座'], [10, 24, '天秤座'], [11, 23, '天蝎座'], [12, 22, '射手座'], [13, 32, '摩羯座']];
    const ANIMALS = '鼠牛虎兔龙蛇马羊猴鸡狗猪';
    const run = guard(L, () => {
      const b = parseDate(birth.el, '出生日期');
      const r = parseDate(ref.el, '计算日期');
      if (r < b) throw new Error('计算日期不能早于出生日期');
      let years = r.getFullYear() - b.getFullYear();
      let months = r.getMonth() - b.getMonth();
      let days = r.getDate() - b.getDate();
      if (days < 0) { months--; days += new Date(r.getFullYear(), r.getMonth(), 0).getDate(); }
      if (months < 0) { years--; months += 12; }
      const totalDays = Math.round((r - b) / 86400000);
      const totalMonths = years * 12 + months;
      let next = new Date(r.getFullYear(), b.getMonth(), b.getDate());
      if (next <= r) next = new Date(r.getFullYear() + 1, b.getMonth(), b.getDate());
      const toNext = Math.round((next - r) / 86400000);
      const animal = ANIMALS[((b.getFullYear() - 4) % 12 + 12) % 12];
      let zodiac = '摩羯座';
      for (const [m, d, name] of ZODIAC) {
        if (b.getMonth() + 1 < m || (b.getMonth() + 1 === m && b.getDate() < d)) { zodiac = name; break; }
      }
      const lines = [
        '周岁：' + years + ' 岁 ' + months + ' 个月 ' + days + ' 天',
        '虚岁（按公历年份粗算）：' + (r.getFullYear() - b.getFullYear() + 1) + ' 岁',
        '生肖：' + animal + ' · 星座：' + zodiac,
        '已生活：' + fmt(totalDays, 0) + ' 天（约 ' + fmt(totalDays / 7, 0) + ' 周 / ' + fmt(totalMonths, 0) + ' 个月）',
        '下一个生日：' + fmtDate(next) + '，还有 ' + toNext + ' 天，届时满 ' + (next.getFullYear() - b.getFullYear()) + ' 周岁',
      ];
      L.render([
        h('div', { class: 'big-display', text: years + ' 岁 ' + months + ' 个月 ' + days + ' 天' }),
        T.kvTable([
          ['虚岁', (r.getFullYear() - b.getFullYear() + 1) + ' 岁（按公历年份粗算，农历虚岁以春节为界）'],
          ['生肖 / 星座', animal + ' / ' + zodiac + '（生肖按公历年份，春节前后出生请自行核对）'],
          ['已生活天数', fmt(totalDays, 0) + ' 天，约 ' + fmt(totalDays * 24, 0) + ' 小时'],
          ['总月数 / 总周数', fmt(totalMonths, 0) + ' 个月 / ' + fmt(Math.floor(totalDays / 7), 0) + ' 周零 ' + (totalDays % 7) + ' 天'],
          ['下一个生日', fmtDate(next) + '，倒计时 ' + toNext + ' 天，满 ' + (next.getFullYear() - b.getFullYear()) + ' 周岁'],
        ]),
      ], lines.join('\n'));
    });
    wire([birth, ref], run);
  };

  /* ---------------- 3. discount ---------------- */
  window.BOX_TOOLS.discount = function (root, T) {
    const price = nf('商品单价（元）', 299);
    const qty = nf('件数', 2, null, '1');
    const disc = nf('折扣（折，10 = 不打折）', 8, '如 8 表示八折');
    const second = nf('第二件折扣（折，0 = 无此活动）', 5, '如 5 表示第二件半价');
    const fullX = nf('满减门槛（元，0 = 无满减）', 500);
    const fullY = nf('满减金额（元）', 100);
    const L = layout(root, T, [price.wrap, qty.wrap, disc.wrap, second.wrap, fullX.wrap, fullY.wrap],
      '对比折扣 / 第二件 / 满减 / 叠加四种方案');
    const run = guard(L, () => {
      const p = val(price, '单价', { gte: 0 });
      const q = val(qty, '件数', { gt: 0, int: true });
      const d = val(disc, '折扣', { gt: 0 });
      if (d > 10) throw new Error('折扣不能超过 10 折');
      const sd = val(second, '第二件折扣', { gte: 0, allowEmpty: true });
      if (sd > 10) throw new Error('第二件折扣不能超过 10 折');
      const fx = val(fullX, '满减门槛', { gte: 0, allowEmpty: true });
      const fy = val(fullY, '满减金额', { gte: 0, allowEmpty: true });
      const total = p * q;
      const byDisc = total * d / 10;
      let bySecond = total;
      if (sd > 0) {
        const pairs = Math.floor(q / 2), rest = q % 2;
        bySecond = pairs * p * (1 + sd / 10) + rest * p;
      }
      const applyFull = (amt) => (fx > 0 && amt >= fx ? amt - Math.floor(amt / fx) * fy : amt);
      const byFull = applyFull(total);
      const stacked = applyFull(Math.min(byDisc, bySecond));
      const plans = [
        ['原价', total], ['打 ' + trim(d, 1) + ' 折', byDisc],
        [sd > 0 ? '第二件 ' + trim(sd, 1) + ' 折' : '第二件折扣（未启用）', bySecond],
        [fx > 0 ? '满 ' + fmt(fx, 0) + ' 减 ' + fmt(fy, 0) : '满减（未启用）', byFull],
        ['最优折扣 + 满减叠加', stacked],
      ];
      const best = plans.slice(1).reduce((a, b) => (b[1] < a[1] ? b : a));
      const lines = plans.map(([k, v]) => k + '：' + M(v) + '（省 ' + M(total - v) + '）');
      lines.push('最划算：' + best[0] + '，实付 ' + M(best[1]) + '，相当于 ' + trim(total ? best[1] / total * 10 : 10, 2) + ' 折');
      L.render([
        T.statGrid([[M(best[1]), '最优实付'], [M(total - best[1]), '共节省'],
          [trim(total ? best[1] / total * 10 : 10, 2) + ' 折', '折合折扣']]),
        T.kvTable(plans.map(([k, v]) => [k + (k === best[0] ? ' ★' : ''),
          M(v) + '（省 ' + M(total - v) + '，件均 ' + M(v / q) + '）'])),
        hintP('满减按每满门槛减一次计算；叠加方案先取折扣与第二件中较低者，再套满减。实际活动规则以商家为准。'),
      ], lines.join('\n'));
    });
    wire([price, qty, disc, second, fullX, fullY], run);
  };

  /* ---------------- 4. tip ---------------- */
  window.BOX_TOOLS.tip = function (root, T) {
    const bill = nf('账单金额（元）', 486);
    const tipPct = nf('小费比例（%）', 10);
    const people = nf('人数', 4, null, '1');
    const roundUp = sf('人均取整', [['0', '不取整（精确到分）'], ['1', '向上取整到元'], ['10', '向上取整到十元']], '0');
    const L = layout(root, T, [bill.wrap, tipPct.wrap, people.wrap, roundUp.wrap], 'AA 分账');
    const run = guard(L, () => {
      const b = val(bill, '账单金额', { gte: 0 });
      const tp = val(tipPct, '小费比例', { gte: 0 });
      const n = val(people, '人数', { gt: 0, int: true });
      const tipAmt = b * tp / 100;
      const grand = b + tipAmt;
      let per = grand / n;
      const unit = Number(roundUp.el.value);
      if (unit > 0) per = Math.ceil(per / unit) * unit;
      const collected = per * n;
      const lines = [
        '小费：' + M(tipAmt) + '，含小费总额：' + M(grand),
        '人均应付：' + M(per) + '（' + n + ' 人）',
      ];
      if (unit > 0) lines.push('取整后共收 ' + M(collected) + '，多出 ' + M(collected - grand));
      L.render([
        T.statGrid([[M(per), '人均应付'], [M(tipAmt), '小费总额'], [M(grand), '含小费总额']]),
        T.kvTable([
          ['人均餐费（不含小费）', M(b / n)],
          ['人均小费', M(tipAmt / n)],
          ...(unit > 0 ? [['取整后共收 / 多出', M(collected) + ' / ' + M(collected - grand)]] : []),
        ]),
      ], lines.join('\n'));
    });
    wire([bill, tipPct, people, roundUp], run);
  };

  /* ---------------- 5. vat ---------------- */
  window.BOX_TOOLS.vat = function (root, T) {
    const mode = T.seg([['incl', '含税价 → 不含税'], ['excl', '不含税 → 含税价']], 'incl', () => run());
    const amount = nf('金额（元）', 11300);
    const rate = sf('增值税税率', [
      ['13', '13%（货物/加工修理）'], ['9', '9%（交通/建筑/农产品等）'],
      ['6', '6%（现代服务/金融）'], ['5', '5%'], ['3', '3%（小规模征收率）'],
      ['1', '1%（小规模优惠）'], ['0', '0%（出口/免税）'],
    ], '13');
    const custom = nf('自定义税率 %（填了优先）', '', '留空则用上方档位');
    const L = layout(root, T, [T.field('换算方向', mode), amount.wrap, rate.wrap, custom.wrap],
      '税额 = 不含税价 × 税率');
    const run = guard(L, () => {
      const amt = val(amount, '金额', { gte: 0 });
      const r = custom.el.value.trim() === '' ? Number(rate.el.value)
        : val(custom, '自定义税率', { gte: 0 });
      let net, tax, gross;
      if (mode.get() === 'incl') { gross = amt; net = amt / (1 + r / 100); tax = gross - net; }
      else { net = amt; tax = net * r / 100; gross = net + tax; }
      const lines = [
        '不含税价：' + M(net), '税额（' + trim(r, 2) + '%）：' + M(tax), '含税价：' + M(gross),
      ];
      L.render([
        T.statGrid([[M(net), '不含税价'], [M(tax), '税额'], [M(gross), '含税价']]),
        hintP('口径：含税价 = 不含税价 × (1 + 税率)；不含税价 = 含税价 ÷ (1 + 税率)。'),
      ], lines.join('\n'));
    });
    wire([amount, rate, custom], run);
  };

  /* ---------------- 6. salary ---------------- */
  window.BOX_TOOLS.salary = function (root, T) {
    const mode = T.seg([['rate', '时薪换算'], ['tax', '个税到手']], 'rate', () => {
      rateBox.hidden = mode.get() !== 'rate';
      taxBox.hidden = mode.get() !== 'tax';
      run();
    });
    // 时薪换算
    const baseType = sf('输入的是', [['month', '月薪'], ['day', '日薪'], ['hour', '时薪'], ['year', '年薪']], 'month');
    const baseAmt = nf('金额（元）', 20000);
    const workDays = nf('每月计薪天数', 21.75, '法定月计薪天数 21.75');
    const workHours = nf('每天工作小时', 8);
    const months = nf('每年发薪月数', 12, '含年终奖可填 13/14/15');
    const rateBox = h('div', { class: 'stack' },
      [baseType.wrap, baseAmt.wrap, workDays.wrap, workHours.wrap, months.wrap]);
    // 个税到手
    const gross = nf('税前月薪（元）', 20000);
    const insRate = nf('五险一金个人比例合计 %', 22.5, '养老8+医疗2+失业0.5+公积金12=22.5（按工资全额估算）');
    const special = nf('专项附加扣除（元/月）', 2000, '子女教育/房贷/赡养老人等合计');
    const bonus = nf('年终奖（元，0 = 无）', 60000);
    const taxBox = h('div', { class: 'stack', hidden: true },
      [gross.wrap, insRate.wrap, special.wrap, bonus.wrap]);
    const L = layout(root, T, [T.field('模式', mode), rateBox, taxBox],
      '个税按 2024 年政策口径估算');
    const run = guard(L, () => {
      if (mode.get() === 'rate') {
        const amt = val(baseAmt, '金额', { gte: 0 });
        const wd = val(workDays, '计薪天数', { gt: 0 });
        const wh = val(workHours, '工作小时', { gt: 0 });
        const mo = val(months, '发薪月数', { gt: 0 });
        let month;
        if (baseType.el.value === 'month') month = amt;
        else if (baseType.el.value === 'day') month = amt * wd;
        else if (baseType.el.value === 'hour') month = amt * wd * wh;
        else month = amt / mo;
        const day = month / wd, hour = day / wh, year = month * mo;
        const lines = ['月薪 ' + M(month) + ' · 日薪 ' + M(day) + ' · 时薪 ' + M(hour) +
          ' · 分钟收入 ' + M(hour / 60) + ' · 年薪 ' + M(year)];
        L.render([
          T.statGrid([[M(month), '月薪'], [M(day), '日薪'], [M(hour), '时薪'], [M(year), '年薪']]),
          T.kvTable([
            ['分钟收入', M(hour / 60)], ['秒收入', M(hour / 3600)],
            ['全年工作天数 / 小时', fmt(wd * 12, 0) + ' 天 / ' + fmt(wd * wh * 12, 0) + ' 小时'],
          ]),
          hintP('口径：日薪 = 月薪 ÷ ' + trim(wd, 2) + '，时薪 = 日薪 ÷ ' + trim(wh, 1) + '。'),
        ], lines.join('\n'));
      } else {
        const g = val(gross, '税前月薪', { gte: 0 });
        const ir = val(insRate, '五险一金比例', { gte: 0 });
        const sp = val(special, '专项附加扣除', { gte: 0, allowEmpty: true });
        const bo = val(bonus, '年终奖', { gte: 0, allowEmpty: true });
        const ins = g * ir / 100;
        const annualTaxable = Math.max(0, (g - ins - sp - 5000) * 12);
        const t = taxByTable(annualTaxable, TAX_YEAR);
        const monthlyTax = t.tax / 12;
        const takeHome = g - ins - monthlyTax;
        const bonusSeparate = bonusTax(bo).tax;
        const bonusMerged = taxByTable(annualTaxable + bo, TAX_YEAR).tax - t.tax;
        const lines = [
          '税前月薪 ' + M(g) + '，五险一金个人 ' + M(ins) + '/月',
          '全年应纳税所得额 ' + M(annualTaxable) + '，全年个税 ' + M(t.tax) +
            '（边际税率 ' + pct(t.rate * 100, 0) + '），平均每月 ' + M(monthlyTax),
          '平均每月到手 ' + M(takeHome),
        ];
        if (bo > 0) lines.push('年终奖 ' + M(bo) + '：单独计税 ' + M(bonusSeparate) +
          '，并入综合所得多缴 ' + M(bonusMerged) + '，' +
          (bonusSeparate <= bonusMerged ? '单独计税更划算' : '并入综合所得更划算'));
        L.render([
          T.statGrid([[M(takeHome), '平均每月到手'], [M(monthlyTax), '平均每月个税'],
            [M(ins), '五险一金个人/月']]),
          T.kvTable([
            ['全年应纳税所得额', M(annualTaxable) + '（边际税率 ' + pct(t.rate * 100, 0) +
              '，速算扣除数 ' + M(t.quick) + '）'],
            ['全年个税 / 有效税率', M(t.tax) + ' / ' + pct(g ? t.tax / (g * 12) * 100 : 0)],
            ...(bo > 0 ? [
              ['年终奖单独计税', M(bonusSeparate) + '（奖金÷12 找税率 ' +
                pct(bonusTax(bo).rate * 100, 0) + '）'],
              ['年终奖并入综合所得', '多缴 ' + M(bonusMerged)],
              ['建议', bonusSeparate <= bonusMerged ? '年终奖单独计税' : '年终奖并入综合所得'],
            ] : []),
          ]),
          hintP('口径：2024 年政策，起征点 5000 元/月，假设全年工资与扣除不变、五险一金按工资全额比例估算；' +
            '实际按累计预扣法逐月扣缴（见「个税计算器」），各地社保基数上下限不同。'),
        ], lines.join('\n'));
      }
    });
    wire([baseType, baseAmt, workDays, workHours, months, gross, insRate, special, bonus], run);
  };

  /* ---------------- 7. fuel ---------------- */
  window.BOX_TOOLS.fuel = function (root, T) {
    const mode = T.seg([['est', '按油耗估算'], ['real', '实测油耗']], 'est', () => {
      estBox.hidden = mode.get() !== 'est';
      realBox.hidden = mode.get() !== 'real';
      run();
    });
    const dist = nf('行程里程（km）', 500);
    const cons = nf('百公里油耗（L/100km）', 7.5);
    const estBox = h('div', { class: 'stack' }, [dist.wrap, cons.wrap]);
    const litres = nf('加油量（L）', 40);
    const driven = nf('行驶里程（km）', 520);
    const realBox = h('div', { class: 'stack', hidden: true }, [litres.wrap, driven.wrap]);
    const price = nf('油价（元/L）', 7.8);
    const fuelType = sf('燃料类型', [['2.31', '汽油（CO₂ 2.31 kg/L）'], ['2.68', '柴油（CO₂ 2.68 kg/L）']], '2.31');
    const L = layout(root, T, [T.field('模式', mode), estBox, realBox, price.wrap, fuelType.wrap],
      '碳排放按燃料系数估算');
    const run = guard(L, () => {
      const pr = val(price, '油价', { gte: 0 });
      const co2k = Number(fuelType.el.value);
      let per100, km, used;
      if (mode.get() === 'est') {
        km = val(dist, '行程里程', { gte: 0 });
        per100 = val(cons, '百公里油耗', { gt: 0 });
        used = km * per100 / 100;
      } else {
        used = val(litres, '加油量', { gt: 0 });
        km = val(driven, '行驶里程', { gt: 0 });
        per100 = used / km * 100;
      }
      const cost = used * pr;
      const perKm = km ? cost / km : 0;
      const lines = [
        '百公里油耗 ' + trim(per100, 2) + ' L/100km',
        '耗油 ' + trim(used, 2) + ' L，油费 ' + M(cost) + '，每公里 ' + M(perKm),
        '百公里成本 ' + M(per100 * pr) + '，碳排放约 ' + fmt(used * co2k, 1) + ' kg CO₂',
      ];
      L.render([
        T.statGrid([[trim(per100, 2) + ' L', '百公里油耗'], [M(cost), '总油费'], [M(perKm), '每公里成本']]),
        T.kvTable([
          ['耗油量', trim(used, 2) + ' L'],
          ['百公里成本', M(per100 * pr)],
          ['碳排放', fmt(used * co2k, 1) + ' kg CO₂（' + fmt(km ? used * co2k / km * 1000 : 0, 0) + ' g/km）'],
          ['一箱 50L 可跑', per100 ? fmt(50 / per100 * 100, 0) + ' km' : '-'],
        ]),
      ], lines.join('\n'));
    });
    wire([dist, cons, litres, driven, price, fuelType], run);
  };

  /* ---------------- 8. stats ---------------- */
  window.BOX_TOOLS.stats = function (root, T) {
    const inp = T.textarea('输入一组数字，用空格、逗号或换行分隔', 8);
    inp.value = '12, 15, 18, 15, 22, 30, 15, 9, 27, 18';
    const L = layout(root, T, [T.field('数据', inp)], '分位数用线性插值法');
    function quantile(sorted, q) {
      const pos = (sorted.length - 1) * q;
      const base = Math.floor(pos), rest = pos - base;
      return sorted[base] + (sorted[base + 1] != null ? (sorted[base + 1] - sorted[base]) * rest : 0);
    }
    const run = guard(L, () => {
      const nums = inp.value.split(/[\s,，;；]+/).filter(Boolean).map(Number);
      if (!nums.length) throw new Error('请输入至少一个数字');
      if (nums.some((n) => !isFinite(n))) throw new Error('数据中含有非数字内容，请检查');
      const sorted = nums.slice().sort((a, b) => a - b);
      const n = nums.length;
      const sum = nums.reduce((a, b) => a + b, 0);
      const mean = sum / n;
      const median = quantile(sorted, 0.5);
      const freq = {};
      nums.forEach((x) => { freq[x] = (freq[x] || 0) + 1; });
      const maxFreq = Math.max.apply(null, Object.values(freq));
      const modes = Object.keys(freq).filter((k) => freq[k] === maxFreq);
      const varPop = nums.reduce((a, x) => a + (x - mean) * (x - mean), 0) / n;
      const varSam = n > 1 ? varPop * n / (n - 1) : 0;
      const q1 = quantile(sorted, 0.25), q3 = quantile(sorted, 0.75);
      const geo = nums.every((x) => x > 0)
        ? Math.exp(nums.reduce((a, x) => a + Math.log(x), 0) / n) : null;
      const rows = [
        ['个数 / 总和', n + ' / ' + trim(sum)],
        ['平均值', trim(mean, 6)],
        ['中位数', trim(median, 6)],
        ['众数', maxFreq > 1 ? modes.join(', ') + '（出现 ' + maxFreq + ' 次）' : '无（每个数只出现一次）'],
        ['最小值 / 最大值 / 极差', trim(sorted[0]) + ' / ' + trim(sorted[n - 1]) + ' / ' + trim(sorted[n - 1] - sorted[0])],
        ['四分位数 Q1 / Q3 / IQR', trim(q1) + ' / ' + trim(q3) + ' / ' + trim(q3 - q1)],
        ['P10 / P90', trim(quantile(sorted, 0.1)) + ' / ' + trim(quantile(sorted, 0.9))],
        ['方差（总体 / 样本）', trim(varPop, 6) + ' / ' + trim(varSam, 6)],
        ['标准差（总体 / 样本）', trim(Math.sqrt(varPop), 6) + ' / ' + trim(Math.sqrt(varSam), 6)],
        ['变异系数', mean ? pct(Math.sqrt(varPop) / Math.abs(mean) * 100) : '-'],
      ];
      if (geo != null) rows.push(['几何平均', trim(geo, 6)]);
      L.render([
        T.statGrid([[trim(mean), '平均值'], [trim(median), '中位数'],
          [trim(Math.sqrt(varPop)), '标准差（总体）'], [String(n), '个数']]),
        T.kvTable(rows),
      ], rows.map(([k, v]) => k + '：' + v).join('\n'));
    });
    wire([{ el: inp }], run);
  };

  /* ---------------- 9. roi ---------------- */
  window.BOX_TOOLS.roi = function (root, T) {
    const initial = nf('初始投入（元）', 100000);
    const finalV = nf('期末价值 / 累计回收（元）', 135000);
    const years = nf('持有年限（年）', 3);
    const yearly = nf('年净现金流（元，算回本周期）', 20000, '每年稳定回收的净现金');
    const L = layout(root, T, [initial.wrap, finalV.wrap, years.wrap, yearly.wrap],
      '年化 = (期末/期初)^(1/年数) − 1');
    const run = guard(L, () => {
      const i0 = val(initial, '初始投入', { gt: 0 });
      const fv = val(finalV, '期末价值', { gte: 0 });
      const y = val(years, '持有年限', { gt: 0 });
      const yc = val(yearly, '年净现金流', { gte: 0, allowEmpty: true });
      const profit = fv - i0;
      const roi = profit / i0 * 100;
      const annual = (Math.pow(fv / i0, 1 / y) - 1) * 100;
      const payback = yc > 0 ? i0 / yc : null;
      const doubleYears = annual > 0 ? Math.log(2) / Math.log(1 + annual / 100) : null;
      const lines = [
        '净收益 ' + M(profit) + '，总 ROI ' + pct(roi) + '，年化收益率 ' + pct(annual),
      ];
      if (payback != null) lines.push('按年净现金流 ' + M(yc) + '，回本周期约 ' + trim(payback, 2) + ' 年');
      L.render([
        T.statGrid([[pct(roi), '总 ROI'], [pct(annual), '年化收益率'], [M(profit), '净收益']]),
        T.kvTable([
          ['回本周期', payback != null ? trim(payback, 2) + ' 年（约 ' + fmt(payback * 12, 1) + ' 个月）' : '填年净现金流后计算'],
          ['翻倍所需时间', doubleYears != null ? trim(doubleYears, 2) + ' 年（按当前年化，72 法则约 ' +
            (annual ? trim(72 / annual, 2) : '-') + ' 年）' : '收益率为负，无法翻倍'],
          ['年均净收益', M(profit / y)],
        ]),
        hintP('口径：未计税费与资金时间价值；年化为复合年均增长率（CAGR）。'),
      ], lines.join('\n'));
    });
    wire([initial, finalV, years, yearly], run);
  };

  /* ---------------- 10. power ---------------- */
  window.BOX_TOOLS.power = function (root, T) {
    const preset = sf('家电预设', [
      ['', '自定义功率'], ['1500', '空调 1.5 匹 ≈1500W'], ['2000', '电热水器 ≈2000W'],
      ['100', '冰箱（平均）≈100W'], ['65', '电视 55 寸 ≈65W'], ['10', 'LED 灯 ≈10W'],
      ['1200', '电饭煲 ≈1200W'], ['500', '洗衣机 ≈500W'], ['200', '台式电脑 ≈200W'],
      ['1500', '电暖器 ≈1500W'], ['800', '微波炉 ≈800W'],
    ], '1500');
    const watt = nf('功率（W）', 1500);
    const hours = nf('每天使用（小时）', 8);
    const days = nf('每月使用（天）', 30);
    const qty = nf('台数', 1, null, '1');
    const price = nf('电价（元/度）', 0.55, '居民电价约 0.5–0.6 元/度，阶梯电价另计');
    const L = layout(root, T, [preset.wrap, watt.wrap, hours.wrap, days.wrap, qty.wrap, price.wrap],
      '1 度 = 1 kWh');
    preset.el.addEventListener('change', () => {
      if (preset.el.value) { watt.el.value = preset.el.value; run(); }
    });
    const run = guard(L, () => {
      const w = val(watt, '功率', { gte: 0 });
      const hd = val(hours, '每天使用', { gte: 0 });
      if (hd > 24) throw new Error('每天使用不能超过 24 小时');
      const dm = val(days, '每月使用', { gte: 0 });
      const q = val(qty, '台数', { gt: 0, int: true });
      const pr = val(price, '电价', { gte: 0 });
      const dayKwh = w / 1000 * hd * q;
      const monthKwh = dayKwh * dm;
      const yearKwh = monthKwh * 12;
      const lines = [
        '每天 ' + trim(dayKwh, 2) + ' 度，电费 ' + M(dayKwh * pr),
        '每月 ' + trim(monthKwh, 1) + ' 度，电费 ' + M(monthKwh * pr),
        '每年 ' + trim(yearKwh, 0) + ' 度，电费 ' + M(yearKwh * pr),
      ];
      L.render([
        T.statGrid([[M(dayKwh * pr), '每天电费'], [M(monthKwh * pr), '每月电费'], [M(yearKwh * pr), '每年电费']]),
        T.kvTable([
          ['用电量（天 / 月 / 年）', trim(dayKwh, 2) + ' / ' + trim(monthKwh, 1) + ' / ' + trim(yearKwh, 0) + ' 度'],
          ['每小时电费', M(w / 1000 * q * pr)],
          ['碳排放（年）', fmt(yearKwh * 0.581, 0) + ' kg CO₂（按 0.581 kg/度估算）'],
        ]),
      ], lines.join('\n'));
    });
    wire([watt, hours, days, qty, price], run);
  };

  /* ---------------- 11. inflation ---------------- */
  window.BOX_TOOLS.inflation = function (root, T) {
    const amount = nf('金额（元）', 100000);
    const rate = nf('年通胀率 %', 3);
    const years = nf('年数', 20, null, '1');
    const cpiList = tf('历年 CPI 涨幅 %（可选，逗号分隔）', '', '如 2.1,0.2,2.0；填了则按此逐年折算');
    const L = layout(root, T, [amount.wrap, rate.wrap, years.wrap, cpiList.wrap],
      '购买力 = 金额 ÷ (1+通胀率)^年数');
    const canvas = h('canvas', { class: 'tool-canvas', width: 640, height: 220 });
    const run = guard(L, () => {
      const amt = val(amount, '金额', { gte: 0 });
      const r = val(rate, '年通胀率', { gte: -50 });
      const y = val(years, '年数', { gt: 0, int: true });
      if (y > 100) throw new Error('年数请不超过 100');
      let rates = null;
      if (cpiList.el.value.trim()) {
        rates = cpiList.el.value.split(/[,，\s]+/).filter(Boolean).map(Number);
        if (rates.some((x) => !isFinite(x))) throw new Error('历年 CPI 中含有非数字内容');
      }
      const series = [amt];
      let factor = 1;
      for (let i = 1; i <= y; i++) {
        const ri = rates ? (rates[i - 1] != null ? rates[i - 1] : r) : r;
        factor *= 1 + ri / 100;
        series.push(amt / factor);
      }
      const futurePrice = amt * factor;
      const powerLeft = series[y];
      const rows = [];
      for (let i = 0; i <= y; i += (y > 30 ? 5 : 1)) {
        rows.push(['第 ' + i + ' 年', '购买力 ' + M(series[i]) + '（相当于现在的钱）']);
      }
      const lines = [
        M(amt) + ' 在 ' + y + ' 年后购买力约 ' + M(powerLeft) + '（缩水 ' +
          pct(amt ? (1 - powerLeft / amt) * 100 : 0) + '）',
        '现在 ' + M(amt) + ' 的商品，' + y + ' 年后约需 ' + M(futurePrice),
        '累计通胀 ' + pct((factor - 1) * 100),
      ];
      L.render([
        T.statGrid([[M(powerLeft), y + ' 年后购买力'], [M(futurePrice), '未来等值物价'],
          [pct((factor - 1) * 100), '累计通胀']]),
        canvas,
        T.kvTable(rows),
      ], lines.join('\n'));
      drawChart(canvas, series, '购买力（元）');
    });
    function drawChart(cv, data, label) {
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const W = cv.width, H = cv.height, padL = 70, padR = 16, padT = 26, padB = 30;
      ctx.clearRect(0, 0, W, H);
      const max = Math.max.apply(null, data) * 1.05 || 1;
      const x = (i) => padL + (W - padL - padR) * i / (data.length - 1 || 1);
      const yv = (v) => H - padB - (H - padT - padB) * v / max;
      ctx.strokeStyle = '#999'; ctx.fillStyle = '#888'; ctx.font = '12px sans-serif';
      ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, H - padB); ctx.lineTo(W - padR, H - padB); ctx.stroke();
      ctx.fillText(label, 6, 16);
      ctx.fillText(fmt(max / 1.05, 0), 6, yv(max / 1.05) + 4);
      ctx.fillText('0', 6, H - padB + 4);
      ctx.fillText('第 ' + (data.length - 1) + ' 年', W - padR - 52, H - 8);
      ctx.strokeStyle = '#7a9a00'; ctx.lineWidth = 2; ctx.beginPath();
      data.forEach((v, i) => { if (i === 0) ctx.moveTo(x(i), yv(v)); else ctx.lineTo(x(i), yv(v)); });
      ctx.stroke(); ctx.lineWidth = 1;
    }
    wire([amount, rate, years, cpiList], run);
  };

  /* ---------------- 12. calc ---------------- */
  window.BOX_TOOLS.calc = function (root, T) {
    const expr = T.input('text', '输入表达式，如 sqrt(2)^2 + sin(30)', 'sqrt(2)^2+sin(30)');
    const angle = T.seg([['deg', '角度 DEG'], ['rad', '弧度 RAD']], 'deg', () => run());
    const err = T.errorBox();
    const display = h('div', { class: 'big-display', text: '-' });
    const history = h('div', { class: 'stack' });
    let ans = 0;
    const hist = T.store.get('box_calc_hist_v1', []);
    root.appendChild(h('div', { class: 'tool-toolbar' }, [
      h('div', { class: 'row wrap' }, [angle, T.copyBtn(() => display.textContent, '复制结果')]),
      h('span', { class: 'hint', text: '支持 + − × ÷ % ^ ! 括号、函数与隐式乘法，自写解析不用 eval' }),
    ]));
    root.appendChild(h('div', { class: 'stack' }, [
      T.field('表达式', expr), display, err.el,
    ]));
    const keys = [
      ['C', 'clear'], ['⌫', 'back'], ['(', '('], [')', ')'], ['%', '%'],
      ['7', '7'], ['8', '8'], ['9', '9'], ['÷', '/'], ['√', 'sqrt('],
      ['4', '4'], ['5', '5'], ['6', '6'], ['×', '*'], ['x²', '^2'],
      ['1', '1'], ['2', '2'], ['3', '3'], ['−', '-'], ['xʸ', '^'],
      ['0', '0'], ['.', '.'], ['π', 'pi'], ['+', '+'], ['=', 'eq'],
      ['sin', 'sin('], ['cos', 'cos('], ['tan', 'tan('], ['ln', 'ln('], ['log', 'log('],
      ['e', 'e'], ['n!', '!'], ['ANS', 'ans'], ['|x|', 'abs('], ['1/x', '^-1'],
    ];
    const pad = h('div', {});
    pad.style.display = 'grid';
    pad.style.gridTemplateColumns = 'repeat(5, 1fr)';
    pad.style.gap = '6px';
    pad.style.marginTop = '10px';
    keys.forEach(([label, ins]) => {
      pad.appendChild(T.btn(label, ins === 'eq' ? 'btn-primary' : 'btn-ghost', () => {
        if (ins === 'clear') expr.value = '';
        else if (ins === 'back') expr.value = expr.value.slice(0, -1);
        else if (ins === 'eq') { commit(); return; }
        else expr.value += ins;
        run();
        expr.focus();
      }));
    });
    root.appendChild(pad);
    root.appendChild(h('div', { class: 'pane-label', text: '历史记录（点按回填）' }));
    root.appendChild(history);

    function renderHist() {
      history.innerHTML = '';
      if (!hist.length) { history.appendChild(hintP('暂无记录，按 = 或回车保存')); return; }
      hist.slice(0, 12).forEach((item) => {
        history.appendChild(T.btn(item.expr + ' = ' + item.result, 'btn-ghost btn-sm', () => {
          expr.value = item.expr; run();
        }));
      });
      history.appendChild(T.btn('清空历史', 'btn-ghost btn-sm', () => {
        hist.length = 0; T.store.set('box_calc_hist_v1', hist); renderHist();
      }));
    }
    function commit() {
      run();
      if (!err.el.hidden) return;
      const item = { expr: expr.value, result: display.textContent };
      if (hist[0] && hist[0].expr === item.expr) return;
      hist.unshift(item);
      if (hist.length > 50) hist.length = 50;
      T.store.set('box_calc_hist_v1', hist);
      renderHist();
    }
    expr.addEventListener('keydown', (e) => { if (e.key === 'Enter') commit(); });

    function gamma(z) { // Lanczos
      const p = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
        771.32342877765313, -176.61502916214059, 12.507343278686905,
        -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
      if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
      z -= 1;
      let x = p[0];
      for (let i = 1; i < 9; i++) x += p[i] / (z + i);
      const t = z + 7.5;
      return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
    }
    function evaluate(src) {
      const deg = angle.get() === 'deg';
      const toRad = (x) => deg ? x * Math.PI / 180 : x;
      const fromRad = (x) => deg ? x * 180 / Math.PI : x;
      const FUNCS = {
        sin: (x) => Math.sin(toRad(x)), cos: (x) => Math.cos(toRad(x)),
        tan: (x) => Math.tan(toRad(x)),
        asin: (x) => fromRad(Math.asin(x)), acos: (x) => fromRad(Math.acos(x)),
        atan: (x) => fromRad(Math.atan(x)),
        sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
        ln: Math.log, log: Math.log10, log2: Math.log2,
        sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp,
        floor: Math.floor, ceil: Math.ceil, round: Math.round,
      };
      const CONSTS = { pi: Math.PI, e: Math.E, tau: Math.PI * 2, ans };
      const tokens = [];
      let i = 0;
      const s = String(src).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-')
        .replace(/π/g, 'pi').replace(/,/g, '');
      while (i < s.length) {
        const c = s[i];
        if (/\s/.test(c)) { i++; continue; }
        if (/[0-9.]/.test(c)) {
          let j = i, dot = 0;
          while (j < s.length && /[0-9.]/.test(s[j])) { if (s[j] === '.') dot++; j++; }
          if (dot > 1) throw new Error('数字格式不正确');
          if ((s[j] === 'e' || s[j] === 'E') && /[0-9+-]/.test(s[j + 1] || '')) {
            j++; if (s[j] === '+' || s[j] === '-') j++;
            while (j < s.length && /[0-9]/.test(s[j])) j++;
          }
          tokens.push({ t: 'num', v: parseFloat(s.slice(i, j)) });
          i = j; continue;
        }
        if (/[a-zA-Z_]/.test(c)) {
          let j = i;
          while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) j++;
          tokens.push({ t: 'name', v: s.slice(i, j).toLowerCase() });
          i = j; continue;
        }
        if ('+-*/%^!()'.includes(c)) { tokens.push({ t: c }); i++; continue; }
        throw new Error('无法识别的字符「' + c + '」');
      }
      let pos = 0;
      const peek = () => tokens[pos];
      function parseExpr() {
        let v = parseTerm();
        while (peek() && (peek().t === '+' || peek().t === '-')) {
          const op = tokens[pos++].t;
          const r = parseTerm();
          v = op === '+' ? v + r : v - r;
        }
        return v;
      }
      function parseTerm() {
        let v = parseFactor();
        for (;;) {
          const tk = peek();
          if (!tk) break;
          if (tk.t === '*' || tk.t === '/' || tk.t === '%') {
            pos++;
            const r = parseFactor();
            if ((tk.t === '/' || tk.t === '%') && r === 0) throw new Error('除数不能为 0');
            v = tk.t === '*' ? v * r : tk.t === '/' ? v / r : v % r;
          } else if (tk.t === 'num' || tk.t === 'name' || tk.t === '(') {
            v = v * parseFactor(); // 隐式乘法
          } else break;
        }
        return v;
      }
      function parseFactor() {
        // 一元负号优先级低于幂：-2^2 = -4；指数可带负号：2^-2 = 0.25
        if (peek() && peek().t === '-') { pos++; return -parseFactor(); }
        if (peek() && peek().t === '+') { pos++; return parseFactor(); }
        const base = parsePostfix();
        if (peek() && peek().t === '^') {
          pos++;
          return Math.pow(base, parseFactor()); // 右结合
        }
        return base;
      }
      function parsePostfix() {
        let v = parseAtom();
        while (peek() && peek().t === '!') {
          pos++;
          if (v < 0 && Number.isInteger(v)) throw new Error('负整数没有阶乘');
          v = gamma(v + 1);
        }
        return v;
      }
      function parseAtom() {
        const tk = tokens[pos++];
        if (!tk) throw new Error('表达式不完整');
        if (tk.t === 'num') return tk.v;
        if (tk.t === '(') {
          const v = parseExpr();
          if (!peek() || peek().t !== ')') throw new Error('缺少右括号');
          pos++;
          return v;
        }
        if (tk.t === 'name') {
          if (tk.v in CONSTS) return CONSTS[tk.v];
          if (tk.v in FUNCS) {
            if (!peek() || peek().t !== '(') throw new Error('函数 ' + tk.v + ' 后需要括号');
            pos++;
            const arg = parseExpr();
            if (!peek() || peek().t !== ')') throw new Error('缺少右括号');
            pos++;
            return FUNCS[tk.v](arg);
          }
          throw new Error('未知名称「' + tk.v + '」');
        }
        throw new Error('表达式语法不正确');
      }
      if (!tokens.length) throw new Error('请输入表达式');
      const result = parseExpr();
      if (pos < tokens.length) throw new Error('表达式有多余内容');
      return result;
    }
    function run() {
      err.clear();
      if (!expr.value.trim()) { display.textContent = '-'; return; }
      try {
        const v = evaluate(expr.value);
        if (typeof v !== 'number' || isNaN(v)) throw new Error('结果无定义（NaN），请检查定义域');
        ans = v;
        display.textContent = isFinite(v) ? trim(v, 10) : (v > 0 ? '∞' : '-∞');
      } catch (e) {
        display.textContent = '-';
        err.show(e.message || String(e));
      }
    }
    T.onInput([expr], run);
    renderHist();
    run();
  };

  /* ---------------- 13. insurance ---------------- */
  window.BOX_TOOLS.insurance = function (root, T) {
    const mode = T.seg([['social', '五险一金'], ['cover', '保额估算']], 'social', () => {
      socialBox.hidden = mode.get() !== 'social';
      coverBox.hidden = mode.get() !== 'cover';
      run();
    });
    const wage = nf('税前月工资（元）', 20000);
    const base = nf('缴费基数（元，0 = 按工资）', 0, '各地有上下限，超出部分按限额缴');
    const pPension = nf('养老 个人% / 公司%', 8); const cPension = nf('养老公司 %', 16);
    const pMedical = nf('医疗个人 %', 2); const cMedical = nf('医疗公司 %', 9);
    const pUnemp = nf('失业个人 %', 0.5); const cUnemp = nf('失业公司 %', 0.5);
    const cInjury = nf('工伤公司 %', 0.4); const cBirth = nf('生育公司 %', 0.8);
    const pFund = nf('公积金个人 %', 12); const cFund = nf('公积金公司 %', 12);
    const socialBox = h('div', { class: 'stack' }, [wage.wrap, base.wrap,
      pPension.wrap, cPension.wrap, pMedical.wrap, cMedical.wrap,
      pUnemp.wrap, cUnemp.wrap, cInjury.wrap, cBirth.wrap, pFund.wrap, cFund.wrap]);
    const income = nf('家庭年收入（元）', 300000);
    const debt = nf('负债总额（房贷等，元）', 800000);
    const edu = nf('子女教育预留（元）', 300000);
    const support = nf('父母赡养预留（元）', 200000);
    const spend = nf('家庭年支出（元）', 150000);
    const existing = nf('已有保障保额（元）', 0);
    const ageF = nf('年龄（岁）', 35);
    const coverBox = h('div', { class: 'stack', hidden: true },
      [income.wrap, debt.wrap, edu.wrap, support.wrap, spend.wrap, existing.wrap, ageF.wrap]);
    const L = layout(root, T, [T.field('模式', mode), socialBox, coverBox],
      '比例各地不同，可自行修改');
    const run = guard(L, () => {
      if (mode.get() === 'social') {
        const w = val(wage, '税前工资', { gte: 0 });
        let b = val(base, '缴费基数', { gte: 0, allowEmpty: true });
        if (!b) b = w;
        const items = [
          ['养老保险', val(pPension, '养老个人', { gte: 0 }), val(cPension, '养老公司', { gte: 0 })],
          ['医疗保险', val(pMedical, '医疗个人', { gte: 0 }), val(cMedical, '医疗公司', { gte: 0 })],
          ['失业保险', val(pUnemp, '失业个人', { gte: 0 }), val(cUnemp, '失业公司', { gte: 0 })],
          ['工伤保险', 0, val(cInjury, '工伤公司', { gte: 0 })],
          ['生育保险', 0, val(cBirth, '生育公司', { gte: 0 })],
          ['住房公积金', val(pFund, '公积金个人', { gte: 0 }), val(cFund, '公积金公司', { gte: 0 })],
        ];
        let pSum = 0, cSum = 0;
        const rows = items.map(([name, p, c]) => {
          const pa = b * p / 100, ca = b * c / 100;
          pSum += pa; cSum += ca;
          return [name, '个人 ' + M(pa) + '（' + trim(p, 2) + '%）· 公司 ' + M(ca) + '（' + trim(c, 2) + '%）'];
        });
        const lines = [
          '缴费基数 ' + M(b) + '，个人合计 ' + M(pSum) + '/月，公司合计 ' + M(cSum) + '/月',
          '扣五险一金后（未扣个税）' + M(w - pSum) + '，公司总成本 ' + M(w + cSum) + '/月',
        ];
        L.render([
          T.statGrid([[M(pSum), '个人缴纳/月'], [M(cSum), '公司缴纳/月'], [M(w - pSum), '扣缴后工资（税前）']]),
          T.kvTable(rows.concat([
            ['公积金账户每月入账', M(b * (val(pFund, '公积金个人', { gte: 0 }) + val(cFund, '公积金公司', { gte: 0 })) / 100)],
            ['公司总用工成本', M(w + cSum) + '/月，年 ' + M((w + cSum) * 12)],
          ])),
          hintP('口径：默认比例为常见值（医疗/工伤/生育各地差异大）；缴费基数有上下限，未填时按工资全额估算。'),
        ], lines.join('\n'));
      } else {
        const inc = val(income, '年收入', { gte: 0 });
        const need = val(debt, '负债', { gte: 0, allowEmpty: true }) +
          val(edu, '教育预留', { gte: 0, allowEmpty: true }) +
          val(support, '赡养预留', { gte: 0, allowEmpty: true }) +
          val(spend, '年支出', { gte: 0, allowEmpty: true }) * 5;
        const gap = Math.max(0, need - val(existing, '已有保障', { gte: 0, allowEmpty: true }));
        const a = val(ageF, '年龄', { gt: 0 });
        const crit = inc * 4;
        const ratePerMille = a < 30 ? 2.5 : a < 40 ? 4 : a < 50 ? 7 : 12;
        const premium = gap / 1000 * ratePerMille;
        const lines = [
          '寿险保额需求（简易法）约 ' + M(need) + '，扣除已有保障后缺口 ' + M(gap),
          '重疾保额建议约 ' + M(crit) + '（年收入 3–5 倍取 4 倍）',
          '定期寿险保费粗算约 ' + M(premium) + '/年（费率约 ' + ratePerMille + '‰，仅估算）',
        ];
        L.render([
          T.statGrid([[M(gap), '寿险保额缺口'], [M(crit), '重疾建议保额'], [M(premium), '年保费粗算']]),
          T.kvTable([
            ['需求构成', '负债 + 教育 + 赡养 + 5 年家庭支出 = ' + M(need)],
            ['意外险建议', M(inc * 5) + ' 起（年收入 5–10 倍，保费通常较低）'],
            ['医疗险', '百万医疗险优先配置，关注续保条件与免赔额'],
            ['保费预算参考', '家庭年保费一般不超过年收入 10%，即 ' + M(inc * 0.1)],
          ]),
          hintP('仅为简易估算，不构成投保建议；实际保额与保费取决于健康状况、产品条款与核保结果。'),
        ], lines.join('\n'));
      }
    });
    wire([wage, base, pPension, cPension, pMedical, cMedical, pUnemp, cUnemp,
      cInjury, cBirth, pFund, cFund, income, debt, edu, support, spend, existing, ageF], run);
  };

  /* ---------------- 14. bizdays ---------------- */
  window.BOX_TOOLS.bizdays = function (root, T) {
    const start = df('开始日期', todayStr());
    const end = df('结束日期', isoDate(new Date(Date.now() + 30 * 86400000)));
    const nDays = nf('加减工作日数 N（负数往前）', 10, null, '1');
    const holidays = T.textarea('节假日，每行一个 YYYY-MM-DD（可留空）', 5);
    const workdays = T.textarea('调休上班日，每行一个 YYYY-MM-DD（可留空）', 3);
    const L = layout(root, T, [start.wrap, end.wrap, nDays.wrap,
      T.field('自定义节假日', holidays), T.field('调休上班日', workdays)],
      '周六日为休息日，节假日/调休可手动排除');
    function parseSet(ta, label) {
      const set = new Set();
      ta.value.split(/\s+/).filter(Boolean).forEach((s) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(label + '「' + s + '」格式应为 YYYY-MM-DD');
        set.add(s);
      });
      return set;
    }
    const run = guard(L, () => {
      const s = parseDate(start.el, '开始日期');
      const e = parseDate(end.el, '结束日期');
      const n = val(nDays, '工作日数', { int: true, allowEmpty: true });
      const hol = parseSet(holidays, '节假日');
      const extra = parseSet(workdays, '调休上班日');
      const isBiz = (d) => {
        const key = isoDate(d);
        if (extra.has(key)) return true;
        if (hol.has(key)) return false;
        return d.getDay() !== 0 && d.getDay() !== 6;
      };
      const from = s <= e ? s : e, to = s <= e ? e : s;
      let biz = 0, weekend = 0, total = 0;
      for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
        total++;
        if (isBiz(d)) biz++; else weekend++;
      }
      let target = new Date(s), step = n >= 0 ? 1 : -1, remain = Math.abs(n);
      while (remain > 0) {
        target.setDate(target.getDate() + step);
        if (isBiz(target)) remain--;
      }
      const lines = [
        fmtDate(from) + ' 至 ' + fmtDate(to) + '：共 ' + total + ' 天，工作日 ' + biz +
          ' 天，休息日 ' + weekend + ' 天（含两端）',
        '从 ' + fmtDate(s) + ' ' + (n >= 0 ? '加' : '减') + ' ' + Math.abs(n) +
          ' 个工作日 → ' + fmtDate(target),
      ];
      L.render([
        T.statGrid([[String(biz), '工作日天数'], [String(total), '总天数'], [String(weekend), '休息日天数']]),
        T.kvTable([
          ['区间', fmtDate(from) + ' 至 ' + fmtDate(to) + '（含两端）'],
          [(n >= 0 ? '加 ' : '减 ') + Math.abs(n) + ' 个工作日后', fmtDate(target)],
          ['开始日是否工作日', isBiz(s) ? '是' : '否（休息日）'],
        ]),
      ], lines.join('\n'));
    });
    wire([start, end, nDays, { el: holidays }, { el: workdays }], run);
  };

  /* ---------------- 15. fee ---------------- */
  window.BOX_TOOLS.fee = function (root, T) {
    const preset = sf('渠道预设', [
      ['', '自定义'], ['0.6,0', '微信/支付宝商家收款 0.6%'],
      ['2.9,0.3', 'Stripe 2.9% + $0.30'], ['4.4,0.3', 'PayPal 国际约 4.4% + $0.30'],
      ['3.9,0.3', 'PayPal 国内约 3.9% + $0.30'], ['0.1,0', '银行转账约 0.1%'],
    ], '');
    const mode = T.seg([['fwd', '正算到账'], ['rev', '反推应收']], 'fwd', () => run());
    const amount = nf('金额（元）', 1000, '正算填收款额，反推填希望到账额');
    const rate = nf('费率 %', 0.6);
    const fixed = nf('固定费（元/笔）', 0);
    const minFee = nf('保底手续费（元，0 = 无）', 0);
    const maxFee = nf('封顶手续费（元，0 = 无）', 0);
    const L = layout(root, T, [preset.wrap, T.field('模式', mode), amount.wrap, rate.wrap,
      fixed.wrap, minFee.wrap, maxFee.wrap], '预设费率为参考，以渠道最新规则为准');
    preset.el.addEventListener('change', () => {
      if (!preset.el.value) return;
      const [r, f] = preset.el.value.split(',');
      rate.el.value = r; fixed.el.value = f; run();
    });
    const run = guard(L, () => {
      const amt = val(amount, '金额', { gte: 0 });
      const r = val(rate, '费率', { gte: 0 });
      if (r >= 100) throw new Error('费率须小于 100%');
      const fx = val(fixed, '固定费', { gte: 0, allowEmpty: true });
      const mn = val(minFee, '保底手续费', { gte: 0, allowEmpty: true });
      const mx = val(maxFee, '封顶手续费', { gte: 0, allowEmpty: true });
      const clampFee = (fee) => {
        let f = fee;
        if (mn > 0) f = Math.max(f, mn);
        if (mx > 0) f = Math.min(f, mx);
        return f;
      };
      let gross, fee, net;
      if (mode.get() === 'fwd') {
        gross = amt;
        fee = clampFee(gross * r / 100 + fx);
        net = gross - fee;
      } else {
        net = amt;
        gross = (net + fx) / (1 - r / 100);
        // 保底/封顶生效时迭代修正
        for (let i = 0; i < 20; i++) {
          fee = clampFee(gross * r / 100 + fx);
          const g2 = net + fee;
          if (Math.abs(g2 - gross) < 0.0001) { gross = g2; break; }
          gross = g2;
        }
        fee = gross - net;
      }
      const lines = [
        '应收/收款 ' + M(gross) + '，手续费 ' + M(fee) + '，实际到账 ' + M(net),
        '实际费率 ' + pct(gross ? fee / gross * 100 : 0),
      ];
      L.render([
        T.statGrid([[M(gross), mode.get() === 'fwd' ? '收款金额' : '应收金额'],
          [M(fee), '手续费'], [M(net), '实际到账']]),
        T.kvTable([
          ['费率构成', trim(r, 3) + '% + 固定 ' + M(fx) +
            (mn > 0 ? '，保底 ' + M(mn) : '') + (mx > 0 ? '，封顶 ' + M(mx) : '')],
          ['实际费率', pct(gross ? fee / gross * 100 : 0)],
        ]),
      ], lines.join('\n'));
    });
    wire([amount, rate, fixed, minFee, maxFee], run);
  };

  /* ---------------- 16. iban ---------------- */
  const IBAN_LEN = {
    AL: 28, AD: 24, AO: 25, AT: 20, AZ: 28, BH: 22, BY: 28, BE: 16, BJ: 28,
    BA: 20, BR: 29, BG: 22, BF: 27, CM: 27, CV: 25, CF: 27, TD: 27, KM: 27,
    CG: 27, CR: 22, HR: 21, CY: 28, CZ: 24, DK: 18, DJ: 27, DO: 28, EG: 29,
    GQ: 27, EE: 20, FO: 18, FI: 18, FR: 27, GA: 27, GE: 22, DE: 22, GI: 23,
    GR: 27, GL: 18, GT: 28, GW: 27, HU: 28, IS: 26, IQ: 23, IE: 22, IL: 23,
    IT: 27, JO: 30, KZ: 20, XK: 20, KW: 30, LV: 21, LB: 28, LI: 21, LT: 20,
    LU: 20, LY: 25, MG: 27, ML: 28, MT: 31, MR: 27, MU: 30, MC: 27, MD: 24,
    ME: 22, MZ: 25, NL: 18, MK: 19, NO: 15, PK: 24, PS: 29, PL: 28, PT: 25,
    QA: 29, RO: 24, SM: 27, ST: 25, SA: 24, SN: 28, RS: 22, SC: 31, SL: 24,
    SK: 24, SI: 19, SO: 23, ES: 24, SE: 24, CH: 21, TL: 23, TG: 28, TN: 24,
    TR: 26, UA: 29, AE: 23, GB: 22, VA: 22, VG: 24,
  };
  const IBAN_NAMES = {
    DE: '德国', GB: '英国', FR: '法国', CH: '瑞士', NL: '荷兰', ES: '西班牙',
    IT: '意大利', BE: '比利时', AT: '奥地利', IE: '爱尔兰', LU: '卢森堡',
    SE: '瑞典', NO: '挪威', DK: '丹麦', FI: '芬兰', PL: '波兰', CZ: '捷克',
    HU: '匈牙利', PT: '葡萄牙', GR: '希腊', TR: '土耳其', AE: '阿联酋',
    SA: '沙特', QA: '卡塔尔', KW: '科威特', IL: '以色列', EG: '埃及',
    PK: '巴基斯坦', KZ: '哈萨克斯坦', UA: '乌克兰', BR: '巴西', MT: '马耳他',
    CY: '塞浦路斯', IS: '冰岛', LI: '列支敦士登', MC: '摩纳哥', AD: '安道尔',
    SM: '圣马力诺', VA: '梵蒂冈', GI: '直布罗陀', FO: '法罗群岛', GL: '格陵兰',
  };
  window.BOX_TOOLS.iban = function (root, T) {
    const ibanIn = tf('IBAN', 'DE89 3704 0044 0532 0130 00', '可带空格，自动去空格转大写');
    const genCountry = sf('生成校验位：国家', Object.keys(IBAN_LEN).sort().map((c) =>
      [c, c + (IBAN_NAMES[c] ? ' ' + IBAN_NAMES[c] : '') + '（总长 ' + IBAN_LEN[c] + '）']), 'DE');
    const bban = tf('BBAN（国家代码与校验位之后的部分）', '370400440532013000');
    const L = layout(root, T, [ibanIn.wrap, genCountry.wrap, bban.wrap],
      'ISO 13616，mod-97 校验，内置 ' + Object.keys(IBAN_LEN).length + ' 国长度表');
    function mod97(str) {
      let rem = 0;
      for (const ch of str) {
        const code = ch >= 'A' && ch <= 'Z' ? String(ch.charCodeAt(0) - 55) : ch;
        for (const d of code) rem = (rem * 10 + Number(d)) % 97;
      }
      return rem;
    }
    const group4 = (s) => s.replace(/(.{4})/g, '$1 ').trim();
    const run = guard(L, () => {
      const raw = ibanIn.el.value.replace(/\s+/g, '').toUpperCase();
      const rows = [];
      let valid = false;
      if (!raw) {
        rows.push(['校验结果', '请输入 IBAN']);
      } else if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(raw)) {
        rows.push(['校验结果', '✗ 格式不正确：应为 2 位国家代码 + 2 位校验位 + BBAN']);
      } else {
        const cc = raw.slice(0, 2);
        const expected = IBAN_LEN[cc];
        const lenOk = expected ? raw.length === expected : null;
        const modOk = mod97(raw.slice(4) + raw.slice(0, 4)) === 1;
        valid = modOk && lenOk !== false;
        rows.push(['校验结果', valid ? '✓ 有效 IBAN' : '✗ 无效 IBAN']);
        rows.push(['国家', cc + (IBAN_NAMES[cc] ? '（' + IBAN_NAMES[cc] + '）' : '')]);
        rows.push(['长度', raw.length + (expected ? ' / 该国标准 ' + expected +
          (lenOk ? ' ✓' : ' ✗ 长度不符') : '（该国不在长度表中）')]);
        rows.push(['校验位', raw.slice(2, 4) + '（mod-97 ' + (modOk ? '= 1 ✓' : '≠ 1 ✗') + '）']);
        rows.push(['BBAN', raw.slice(4)]);
        rows.push(['分组格式', group4(raw)]);
      }
      // 生成校验位
      const gc = genCountry.el.value;
      const bb = bban.el.value.replace(/\s+/g, '').toUpperCase();
      let genText = '';
      if (bb) {
        if (!/^[A-Z0-9]+$/.test(bb)) throw new Error('BBAN 只能含字母与数字');
        const need = IBAN_LEN[gc] - 4;
        const check = 98 - mod97(bb + gc + '00');
        const full = gc + String(check).padStart(2, '0') + bb;
        genText = group4(full);
        rows.push(['生成的 IBAN', genText + (bb.length === need ? '' :
          '（注意：BBAN 应为 ' + need + ' 位，当前 ' + bb.length + ' 位）')]);
      }
      const lines = rows.map(([k, v]) => k + '：' + v);
      L.render([
        h('div', { class: 'big-display', text: raw ? (valid ? '✓ 有效' : '✗ 无效') : 'IBAN 校验' }),
        T.kvTable(rows),
        hintP('口径：ISO 13616，将前 4 位移到末尾、字母转数字后 mod 97 应为 1；' +
          '校验位 = 98 − mod97(BBAN + 国家代码 + 00)。校验通过只说明格式无误，不代表账户存在。'),
      ], lines.join('\n'));
    });
    wire([ibanIn, genCountry, bban], run);
  };

  /* ---------------- 17. currency ---------------- */
  window.BOX_TOOLS.currency = function (root, T) {
    // 内置参考汇率：1 美元兑各货币（约 2024 年水平，非实时）
    const RATES = {
      USD: ['美元', 1], CNY: ['人民币', 7.25], EUR: ['欧元', 0.92], GBP: ['英镑', 0.79],
      JPY: ['日元', 155], HKD: ['港元', 7.80], TWD: ['新台币', 32.5], KRW: ['韩元', 1360],
      AUD: ['澳元', 1.52], CAD: ['加元', 1.36], CHF: ['瑞士法郎', 0.88], SGD: ['新加坡元', 1.34],
      NZD: ['新西兰元', 1.64], INR: ['印度卢比', 83.5], THB: ['泰铢', 36.0], MYR: ['马来西亚林吉特', 4.70],
      IDR: ['印尼盾', 16000], PHP: ['菲律宾比索', 58.0], VND: ['越南盾', 25400], RUB: ['卢布', 90],
      BRL: ['巴西雷亚尔', 5.10], MXN: ['墨西哥比索', 17.0], ZAR: ['南非兰特', 18.2],
      TRY: ['土耳其里拉', 32.0], AED: ['阿联酋迪拉姆', 3.67], SAR: ['沙特里亚尔', 3.75],
      PLN: ['波兰兹罗提', 4.00], SEK: ['瑞典克朗', 10.5], NOK: ['挪威克朗', 10.7],
      DKK: ['丹麦克朗', 6.87], CZK: ['捷克克朗', 23.5], HUF: ['匈牙利福林', 360],
      ILS: ['以色列谢克尔', 3.70], CLP: ['智利比索', 930], COP: ['哥伦比亚比索', 4100],
      PEN: ['秘鲁索尔', 3.75], UAH: ['乌克兰格里夫纳', 41.0], PKR: ['巴基斯坦卢比', 278],
      BDT: ['孟加拉塔卡', 110], MOP: ['澳门元', 8.03],
    };
    const saved = T.store.get('box_currency_rates_v1', {});
    Object.keys(saved).forEach((k) => { if (RATES[k] && saved[k] > 0) RATES[k][1] = saved[k]; });
    const opts = Object.keys(RATES).map((c) => [c, c + ' ' + RATES[c][0]]);
    const amount = nf('金额', 1000);
    const from = sf('从', opts, 'USD');
    const to = sf('换成', opts, 'CNY');
    const rateEdit = nf('手动汇率（1 单位源货币 = ? 目标货币，留空用内置）', '',
      '填了会保存到本机，下次自动套用');
    const L = layout(root, T, [amount.wrap, from.wrap, to.wrap, rateEdit.wrap],
      '内置参考汇率非实时，请按当日牌价校准');
    const swapBtn = T.btn('⇄ 互换币种', 'btn-ghost btn-sm', () => {
      const a = from.el.value; from.el.value = to.el.value; to.el.value = a;
      rateEdit.el.value = ''; run();
    });
    root.querySelector('.tool-toolbar .row').appendChild(swapBtn);
    const run = guard(L, () => {
      const amt = val(amount, '金额', { gte: 0 });
      const f = from.el.value, t = to.el.value;
      let rate = RATES[t][1] / RATES[f][1];
      if (rateEdit.el.value.trim() !== '') {
        rate = val(rateEdit, '手动汇率', { gt: 0 });
        // 反推并保存目标货币的美元汇率
        RATES[t][1] = rate * RATES[f][1];
        const store = T.store.get('box_currency_rates_v1', {});
        store[t] = RATES[t][1];
        T.store.set('box_currency_rates_v1', store);
      }
      const result = amt * rate;
      const table = Object.keys(RATES).map((c) => [
        c + ' ' + RATES[c][0], fmt(amt * RATES[c][1] / RATES[f][1], 2),
      ]);
      const lines = [
        fmt(amt, 2) + ' ' + f + ' ≈ ' + fmt(result, 2) + ' ' + t,
        '参考汇率：1 ' + f + ' = ' + trim(rate, 6) + ' ' + t + '；1 ' + t + ' = ' + trim(1 / rate, 6) + ' ' + f,
        '（内置参考汇率，非实时牌价）',
      ];
      L.render([
        h('div', { class: 'big-display', text: fmt(result, 2) + ' ' + t }),
        T.kvTable([
          ['汇率', '1 ' + f + ' = ' + trim(rate, 6) + ' ' + t],
          ['反向汇率', '1 ' + t + ' = ' + trim(1 / rate, 6) + ' ' + f],
        ]),
        h('div', { class: 'pane-label', text: fmt(amt, 2) + ' ' + f + ' 兑换各货币（参考）' }),
        T.kvTable(table),
        hintP('内置汇率为约 2024 年水平的参考值，非实时；手动汇率会保存在本机浏览器。'),
      ], lines.join('\n'));
    });
    wire([amount, from, to, rateEdit], run);
  };

  /* ---------------- 18. eta ---------------- */
  window.BOX_TOOLS.eta = function (root, T) {
    const mode = T.seg([['task', '任务完成'], ['trip', '出行到达']], 'task', () => {
      taskBox.hidden = mode.get() !== 'task';
      tripBox.hidden = mode.get() !== 'trip';
      run();
    });
    const nowLocal = () => {
      const d = new Date();
      return isoDate(d) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    };
    const total = nf('总量（如 MB / 件 / 页）', 2048);
    const done = nf('已完成量', 512);
    const speed = nf('速度（单位/分钟）', 25);
    const startAt = { el: T.input('datetime-local', '', nowLocal()) };
    startAt.wrap = T.field('开始时间', startAt.el);
    const taskBox = h('div', { class: 'stack' }, [total.wrap, done.wrap, speed.wrap, startAt.wrap]);
    const depart = { el: T.input('datetime-local', '', nowLocal()) };
    depart.wrap = T.field('出发时间', depart.el);
    const distKm = nf('距离（km）', 320);
    const speedKmh = nf('平均速度（km/h）', 80);
    const restMin = nf('途中休息（分钟）', 20);
    const tripBox = h('div', { class: 'stack', hidden: true },
      [depart.wrap, distKm.wrap, speedKmh.wrap, restMin.wrap]);
    const L = layout(root, T, [T.field('模式', mode), taskBox, tripBox], '跨日会自动标注');
    function fmtDur(mins) {
      if (!isFinite(mins)) return '-';
      const sign = mins < 0 ? '-' : '';
      let m = Math.round(Math.abs(mins));
      const d = Math.floor(m / 1440); m %= 1440;
      const hh = Math.floor(m / 60), mm = m % 60;
      return sign + (d ? d + ' 天 ' : '') + (hh ? hh + ' 小时 ' : '') + mm + ' 分钟';
    }
    function fmtMoment(d, base) {
      const dayDiff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) -
        new Date(base.getFullYear(), base.getMonth(), base.getDate())) / 86400000);
      const tag = dayDiff === 0 ? '当天' : dayDiff === 1 ? '次日' : dayDiff > 1 ? dayDiff + ' 天后' : '';
      return fmtDate(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) +
        (tag ? '（' + tag + '）' : '');
    }
    const run = guard(L, () => {
      if (mode.get() === 'task') {
        const tot = val(total, '总量', { gt: 0 });
        const dn = val(done, '已完成量', { gte: 0 });
        const sp = val(speed, '速度', { gt: 0 });
        const start = new Date(startAt.el.value);
        if (isNaN(start)) throw new Error('请选择开始时间');
        const remain = Math.max(0, tot - dn);
        const remainMin = remain / sp;
        const eta = new Date(start.getTime() + remainMin * 60000);
        const progress = Math.min(100, dn / tot * 100);
        const bar = h('div', { class: 'progress' });
        const fill = h('div', {});
        fill.style.width = progress + '%';
        fill.style.height = '100%';
        fill.style.background = '#7a9a00';
        bar.appendChild(fill);
        const lines = [
          '进度 ' + pct(progress, 1) + '，剩余 ' + trim(remain) + '，还需约 ' + fmtDur(remainMin),
          '预计完成：' + fmtMoment(eta, start),
        ];
        L.render([
          T.statGrid([[pct(progress, 1), '已完成进度'], [fmtDur(remainMin), '剩余耗时'],
            [trim(remain), '剩余量']]),
          bar,
          T.kvTable([
            ['预计完成时刻', fmtMoment(eta, start)],
            ['总耗时（按当前速度）', fmtDur(tot / sp)],
            ['速度换算', trim(sp * 60) + ' 单位/小时'],
          ]),
        ], lines.join('\n'));
      } else {
        const dep = new Date(depart.el.value);
        if (isNaN(dep)) throw new Error('请选择出发时间');
        const km = val(distKm, '距离', { gte: 0 });
        const v = val(speedKmh, '平均速度', { gt: 0 });
        const rest = val(restMin, '休息时间', { gte: 0, allowEmpty: true });
        const driveMin = km / v * 60;
        const arrive = new Date(dep.getTime() + (driveMin + rest) * 60000);
        const lines = [
          '行驶约 ' + fmtDur(driveMin) + (rest ? '，含休息 ' + rest + ' 分钟' : ''),
          '预计到达：' + fmtMoment(arrive, dep),
        ];
        L.render([
          h('div', { class: 'big-display', text: fmtMoment(arrive, dep) }),
          T.kvTable([
            ['纯行驶时间', fmtDur(driveMin)],
            ['总耗时（含休息）', fmtDur(driveMin + rest)],
            ['出发', fmtMoment(dep, dep)],
          ]),
        ], lines.join('\n'));
      }
    });
    wire([total, done, speed, startAt, depart, distKm, speedKmh, restMin], run);
  };

  /* ---------------- 19. tax ---------------- */
  window.BOX_TOOLS.tax = function (root, T) {
    const salaryM = nf('税前月薪（元）', 20000);
    const insM = nf('五险一金个人（元/月）', 4500);
    const specialM = nf('专项附加扣除（元/月）', 2000);
    const bonus = nf('年终奖（元）', 60000);
    const otherIncome = nf('其他综合所得（元/年，劳务/稿酬等）', 0,
      '劳务报酬、稿酬、特许权使用费按 80% 计入（稿酬再打七折），请填计入后的金额');
    const prepaid = nf('已预缴税额（元/年）', 0, '汇算时与应纳税额比较，多退少补；0 = 不比较');
    const L = layout(root, T, [salaryM.wrap, insM.wrap, specialM.wrap, bonus.wrap,
      otherIncome.wrap, prepaid.wrap], '累计预扣法 · 2024 年政策口径');
    const run = guard(L, () => {
      const g = val(salaryM, '税前月薪', { gte: 0 });
      const ins = val(insM, '五险一金', { gte: 0, allowEmpty: true });
      const sp = val(specialM, '专项附加扣除', { gte: 0, allowEmpty: true });
      const bo = val(bonus, '年终奖', { gte: 0, allowEmpty: true });
      const other = val(otherIncome, '其他综合所得', { gte: 0, allowEmpty: true });
      const pre = val(prepaid, '已预缴税额', { gte: 0, allowEmpty: true });
      const rows = [];
      let cumTaxable = 0, cumTaxPaid = 0, totalWithheld = 0;
      for (let m = 1; m <= 12; m++) {
        cumTaxable += g - ins - sp - 5000;
        const cumTax = taxByTable(Math.max(0, cumTaxable), TAX_YEAR).tax;
        const withheld = Math.max(0, cumTax - cumTaxPaid);
        cumTaxPaid += withheld;
        totalWithheld += withheld;
        rows.push([m + ' 月', '预扣 ' + M(withheld) + ' · 到手 ' + M(g - ins - withheld) +
          ' · 累计应纳税所得额 ' + M(Math.max(0, cumTaxable))]);
      }
      const annualTaxable = Math.max(0, cumTaxable);
      const bonusSeparate = bonusTax(bo).tax;
      const bonusMergedTax = taxByTable(annualTaxable + bo + other, TAX_YEAR).tax;
      const separateTotal = taxByTable(annualTaxable + other, TAX_YEAR).tax + bonusSeparate;
      const bestSeparate = separateTotal <= bonusMergedTax;
      const annualTax = Math.min(separateTotal, bonusMergedTax);
      const lines = [
        '工资全年预扣个税 ' + M(totalWithheld) + '，全年应纳税所得额 ' + M(annualTaxable),
        '年终奖单独计税总税额 ' + M(separateTotal) + '，并入综合所得总税额 ' + M(bonusMergedTax) +
          '，建议' + (bestSeparate ? '单独计税' : '并入综合所得'),
      ];
      const kv = [
        ['全年工资预扣个税', M(totalWithheld)],
        ['年终奖单独计税', '奖金税 ' + M(bonusSeparate) + '，全年总税额 ' + M(separateTotal)],
        ['年终奖并入综合所得', '全年总税额 ' + M(bonusMergedTax)],
        ['建议方案', bestSeparate ? '年终奖单独计税，省 ' + M(bonusMergedTax - separateTotal)
          : '年终奖并入综合所得，省 ' + M(separateTotal - bonusMergedTax)],
      ];
      if (pre > 0) {
        const diff = pre - annualTax;
        kv.push(['年度汇算估算', diff >= 0 ? '应退税 ' + M(diff) : '应补税 ' + M(-diff)]);
        lines.push('已预缴 ' + M(pre) + '，汇算' + (diff >= 0 ? '应退 ' + M(diff) : '应补 ' + M(-diff)));
      }
      L.render([
        T.statGrid([[M(totalWithheld), '全年工资预扣'], [M(annualTax), '最优方案全年总税额'],
          [bestSeparate ? '单独计税' : '并入综合', '年终奖建议']]),
        T.kvTable(kv),
        h('div', { class: 'pane-label', text: '逐月预扣明细（累计预扣法）' }),
        T.kvTable(rows),
        hintP('口径：2024 年政策，起征点 5000 元/月，假设全年工资与扣除不变；' +
          '累计预扣法下年初扣得少、跨档后扣得多。汇算估算未计捐赠、税收优惠等。'),
      ], lines.join('\n'));
    });
    wire([salaryM, insM, specialM, bonus, otherIncome, prepaid], run);
  };

  /* ---------------- 20. prepay ---------------- */
  window.BOX_TOOLS.prepay = function (root, T) {
    const principal = nf('贷款总额（元）', 1000000);
    const rateY = nf('年利率 %', 3.6);
    const months = nf('贷款总期数（月）', 360, '30 年 = 360 期', '1');
    const paid = nf('已还期数（月）', 36, null, '1');
    const prepayAmt = nf('提前还款金额（元）', 200000);
    const method = sf('还款方式', [['equal', '等额本息'], ['principal', '等额本金']], 'equal');
    const L = layout(root, T, [principal.wrap, rateY.wrap, months.wrap, paid.wrap,
      prepayAmt.wrap, method.wrap], '对比缩短期限 vs 减少月供');
    // 模拟还款：返回 {months, interest, firstPayment, lastPayment}
    function simulate(balance, monthlyRate, plan) {
      // plan: {type:'equal', payment} 或 {type:'principal', principalPart} 或 {type:'term', months, method}
      let bal = balance, interest = 0, m = 0, first = 0, last = 0;
      let payment = plan.payment || 0;
      let principalPart = plan.principalPart || 0;
      if (plan.type === 'term') {
        if (plan.method === 'equal') {
          payment = monthlyRate > 0
            ? bal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -plan.months))
            : bal / plan.months;
        } else {
          principalPart = bal / plan.months;
        }
      }
      while (bal > 0.005 && m < 1200) {
        const intPart = bal * monthlyRate;
        let prin;
        if (plan.method === 'equal' || plan.type === 'term' && plan.method === 'equal') {
          prin = payment - intPart;
        } else {
          prin = principalPart;
        }
        if (prin <= 0) throw new Error('月供不足以覆盖利息，请检查利率与金额');
        if (prin > bal) prin = bal;
        const pay = prin + intPart;
        if (m === 0) first = pay;
        last = pay;
        interest += intPart;
        bal -= prin;
        m++;
      }
      return { months: m, interest, firstPayment: first, lastPayment: last };
    }
    const run = guard(L, () => {
      const P = val(principal, '贷款总额', { gt: 0 });
      const r = val(rateY, '年利率', { gte: 0 }) / 100 / 12;
      const N = val(months, '总期数', { gt: 0, int: true });
      const paidN = val(paid, '已还期数', { gte: 0, int: true, allowEmpty: true });
      const pre = val(prepayAmt, '提前还款金额', { gte: 0, allowEmpty: true });
      if (paidN >= N) throw new Error('已还期数须小于总期数');
      const meth = method.el.value;
      // 已还部分模拟，得到当前剩余本金与原月供/月还本金
      let bal = P, paidInterest = 0;
      let origPayment = 0, origPrincipalPart = P / N;
      if (meth === 'equal') {
        origPayment = r > 0 ? P * r / (1 - Math.pow(1 + r, -N)) : P / N;
      }
      for (let i = 0; i < paidN; i++) {
        const intPart = bal * r;
        const prin = meth === 'equal' ? origPayment - intPart : origPrincipalPart;
        paidInterest += intPart;
        bal -= prin;
      }
      if (pre > bal) throw new Error('提前还款金额超过剩余本金 ' + M(bal));
      const remainMonths = N - paidN;
      const orig = simulate(bal, r, { type: 'term', months: remainMonths, method: meth });
      const newBal = bal - pre;
      // 方案一：缩短期限（月供/月还本金不变）
      const shorten = newBal <= 0 ? { months: 0, interest: 0, firstPayment: 0 }
        : simulate(newBal, r, meth === 'equal'
          ? { type: 'fixed', method: 'equal', payment: origPayment }
          : { type: 'fixed', method: 'principal', principalPart: origPrincipalPart });
      // 方案二：减少月供（期限不变）
      const reduce = newBal <= 0 ? { months: 0, interest: 0, firstPayment: 0 }
        : simulate(newBal, r, { type: 'term', months: remainMonths, method: meth });
      const payDesc = (s) => meth === 'equal'
        ? '月供 ' + M(s.firstPayment)
        : '首月月供 ' + M(s.firstPayment) + '（逐月递减）';
      const lines = [
        '剩余本金 ' + M(bal) + '，剩余 ' + remainMonths + ' 期，不提前还还需利息 ' + M(orig.interest),
        '提前还 ' + M(pre) + ' 后：',
        '方案一 缩短期限：剩 ' + shorten.months + ' 期，利息 ' + M(shorten.interest) +
          '，省利息 ' + M(orig.interest - shorten.interest) + '，提前 ' + (remainMonths - shorten.months) + ' 期还清',
        '方案二 减少月供：' + payDesc(reduce) + '，利息 ' + M(reduce.interest) +
          '，省利息 ' + M(orig.interest - reduce.interest),
      ];
      L.render([
        T.statGrid([[M(bal), '当前剩余本金'], [M(orig.interest - shorten.interest), '缩短期限省利息'],
          [M(orig.interest - reduce.interest), '减少月供省利息']]),
        T.kvTable([
          ['已还利息', M(paidInterest)],
          ['不提前还款', '剩 ' + remainMonths + ' 期，' + payDesc(orig) + '，利息 ' + M(orig.interest)],
          ['方案一：缩短期限', '剩 ' + shorten.months + ' 期（提前 ' + (remainMonths - shorten.months) +
            ' 期），' + payDesc(shorten) + '，利息 ' + M(shorten.interest)],
          ['方案二：减少月供', '剩 ' + remainMonths + ' 期，' + payDesc(reduce) +
            '，利息 ' + M(reduce.interest)],
          ['结论', '缩短期限省利息更多；减少月供现金流压力更小。注意银行可能收提前还款违约金。'],
        ]),
      ], lines.join('\n'));
    });
    wire([principal, rateY, months, paid, prepayAmt, method], run);
  };

  /* ---------------- 21. autocost ---------------- */
  window.BOX_TOOLS.autocost = function (root, T) {
    const years = nf('使用年限（年）', 8, null, '1');
    const kmYear = nf('年行驶里程（km）', 15000);
    const gasPrice = nf('燃油车购车价（元）', 150000);
    const gasCons = nf('燃油车油耗（L/100km）', 7.5);
    const oilPrice = nf('油价（元/L）', 7.8);
    const hybPrice = nf('混动车购车价（元）', 170000);
    const hybCons = nf('混动车油耗（L/100km）', 4.5);
    const evPrice = nf('纯电车购车价（元）', 180000);
    const evCons = nf('纯电电耗（kWh/100km）', 14);
    const elecPrice = nf('电价（元/度）', 0.6, '家充约 0.5–0.6，快充约 1.2–1.8');
    const insuranceY = nf('保险（元/年，三车相同估算）', 4500);
    const parkingY = nf('停车费（元/年）', 3600);
    const residual = nf('残值率 %（卖车时值购车价的比例）', 35);
    const L = layout(root, T, [years.wrap, kmYear.wrap, gasPrice.wrap, gasCons.wrap, oilPrice.wrap,
      hybPrice.wrap, hybCons.wrap, evPrice.wrap, evCons.wrap, elecPrice.wrap,
      insuranceY.wrap, parkingY.wrap, residual.wrap], '总拥有成本 = 折旧 + 能耗 + 保险 + 保养 + 停车');
    const canvas = h('canvas', { class: 'tool-canvas', width: 640, height: 240 });
    const run = guard(L, () => {
      const y = val(years, '使用年限', { gt: 0, int: true });
      const km = val(kmYear, '年里程', { gte: 0 });
      const ins = val(insuranceY, '保险', { gte: 0, allowEmpty: true });
      const park = val(parkingY, '停车费', { gte: 0, allowEmpty: true });
      const res = val(residual, '残值率', { gte: 0 }) / 100;
      const cars = [
        { name: '燃油车', price: val(gasPrice, '燃油车价', { gte: 0 }),
          energyPerKm: val(gasCons, '燃油油耗', { gte: 0 }) / 100 * val(oilPrice, '油价', { gte: 0 }),
          maint: 3000 },
        { name: '混动车', price: val(hybPrice, '混动车价', { gte: 0 }),
          energyPerKm: val(hybCons, '混动油耗', { gte: 0 }) / 100 * val(oilPrice, '油价', { gte: 0 }),
          maint: 3000 },
        { name: '纯电车', price: val(evPrice, '纯电车价', { gte: 0 }),
          energyPerKm: val(evCons, '电耗', { gte: 0 }) / 100 * val(elecPrice, '电价', { gte: 0 }),
          maint: 1200 },
      ];
      cars.forEach((c) => {
        c.depreciation = c.price * (1 - res);
        c.energy = c.energyPerKm * km * y;
        c.fixed = (ins + park + c.maint) * y;
        c.total = c.depreciation + c.energy + c.fixed;
        c.perKm = km * y ? c.total / (km * y) : 0;
        c.perYear = c.total / y;
      });
      const best = cars.reduce((a, b) => (b.total < a.total ? b : a));
      // 回本线：纯电 vs 燃油，年里程多少时总成本持平
      const ev = cars[2], gas = cars[0];
      const fixedDiff = (ev.depreciation + ev.fixed) - (gas.depreciation + gas.fixed);
      const savePerKm = gas.energyPerKm - ev.energyPerKm;
      const breakEvenKmYear = savePerKm > 0 && fixedDiff > 0
        ? fixedDiff / savePerKm / y : null;
      const rows = cars.map((c) => [c.name + (c === best ? ' ★' : ''),
        '总成本 ' + M(c.total) + '（折旧 ' + M(c.depreciation) + ' + 能耗 ' + M(c.energy) +
        ' + 保险保养停车 ' + M(c.fixed) + '），年均 ' + M(c.perYear) + '，每公里 ' + M(c.perKm)]);
      const lines = rows.map(([k, v]) => k + '：' + v);
      if (breakEvenKmYear != null) {
        lines.push('纯电相对燃油的回本线：年里程超过约 ' + fmt(breakEvenKmYear, 0) +
          ' km 时纯电总成本更低（' + y + ' 年周期）');
      }
      L.render([
        T.statGrid(cars.map((c) => [M(c.total), c.name + ' ' + y + ' 年总成本'])),
        canvas,
        T.kvTable(rows.concat([['纯电回本线', breakEvenKmYear != null
          ? '年里程 > ' + fmt(breakEvenKmYear, 0) + ' km 时纯电更划算'
          : (fixedDiff <= 0 ? '纯电固定成本已不高于燃油，直接更划算' : '能耗差不足以回本')]])),
        hintP('口径：保养按燃油/混动 3000 元/年、纯电 1200 元/年估算；未计购置税、充电桩安装、电池衰减与金融成本。'),
      ], lines.join('\n'));
      drawBars(canvas, cars);
    });
    function drawBars(cv, cars) {
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const W = cv.width, H = cv.height, padL = 90, padR = 90, padT = 20, rowH = 56;
      ctx.clearRect(0, 0, W, H);
      const max = Math.max.apply(null, cars.map((c) => c.total)) || 1;
      ctx.font = '13px sans-serif';
      const colors = ['#b0b0b0', '#6a9a3a', '#7a9a00'];
      cars.forEach((c, i) => {
        const y0 = padT + i * rowH;
        const w = (W - padL - padR) * c.total / max;
        ctx.fillStyle = '#888';
        ctx.fillText(c.name, 8, y0 + 24);
        ctx.fillStyle = colors[i];
        ctx.fillRect(padL, y0, Math.max(2, w), 34);
        ctx.fillStyle = '#888';
        ctx.fillText(fmt(c.total, 0) + ' 元', padL + w + 8, y0 + 24);
      });
    }
    wire([years, kmYear, gasPrice, gasCons, oilPrice, hybPrice, hybCons, evPrice,
      evCons, elecPrice, insuranceY, parkingY, residual], run);
  };
})();
