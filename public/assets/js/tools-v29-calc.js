/* ==========================================================================
   cfi.ccwu.cc — v2.9 Calc Box addition
   currency · 实时汇率换算
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;
  const CUR = [
    ['USD', '美元', '$'], ['CNY', '人民币', '¥'], ['EUR', '欧元', '€'], ['JPY', '日元', '¥'], ['GBP', '英镑', '£'],
    ['HKD', '港币', 'HK$'], ['TWD', '新台币', 'NT$'], ['KRW', '韩元', '₩'], ['AUD', '澳元', 'A$'], ['CAD', '加元', 'C$'],
    ['SGD', '新加坡元', 'S$'], ['CHF', '瑞士法郎', 'Fr'], ['NZD', '新西兰元', 'NZ$'], ['THB', '泰铢', '฿'], ['MYR', '马来西亚林吉特', 'RM'],
    ['IDR', '印尼盾', 'Rp'], ['PHP', '菲律宾比索', '₱'], ['VND', '越南盾', '₫'], ['INR', '印度卢比', '₹'], ['RUB', '俄罗斯卢布', '₽'],
    ['BRL', '巴西雷亚尔', 'R$'], ['MXN', '墨西哥比索', 'MX$'], ['ZAR', '南非兰特', 'R'], ['TRY', '土耳其里拉', '₺'], ['AED', '阿联酋迪拉姆', 'د.إ'],
    ['SAR', '沙特里亚尔', '﷼'], ['SEK', '瑞典克朗', 'kr'], ['NOK', '挪威克朗', 'kr'], ['DKK', '丹麦克朗', 'kr'], ['PLN', '波兰兹罗提', 'zł'],
    ['CZK', '捷克克朗', 'Kč'], ['HUF', '匈牙利福林', 'Ft'], ['ILS', '以色列新谢克尔', '₪'], ['EGP', '埃及镑', 'E£'], ['NGN', '尼日利亚奈拉', '₦'],
    ['KES', '肯尼亚先令', 'KSh'], ['PKR', '巴基斯坦卢比', '₨'], ['BDT', '孟加拉塔卡', '৳'], ['LKR', '斯里兰卡卢比', 'Rs'], ['MMK', '缅甸元', 'K'],
    ['KHR', '柬埔寨瑞尔', '៛'], ['LAK', '老挝基普', '₭'], ['KZT', '哈萨克斯坦坚戈', '₸'], ['ARS', '阿根廷比索', 'AR$'], ['CLP', '智利比索', 'CL$'],
    ['COP', '哥伦比亚比索', 'CO$'], ['PEN', '秘鲁索尔', 'S/'], ['UAH', '乌克兰格里夫纳', '₴'], ['RON', '罗马尼亚列伊', 'lei'],
  ];
  const CUR_MAP = Object.fromEntries(CUR.map(([code, name, sym]) => [code, { code, name, sym }]));
  // 离线参考汇率（以 1 USD 为基准，仅作网络不可用时的兜底，非实时）
  const FALLBACK = {
    USD: 1, CNY: 7.24, EUR: 0.92, JPY: 155.2, GBP: 0.79, HKD: 7.81, TWD: 32.4, KRW: 1375, AUD: 1.53, CAD: 1.37,
    SGD: 1.34, CHF: 0.89, NZD: 1.66, THB: 34.6, MYR: 4.68, IDR: 15850, PHP: 57.6, VND: 25400, INR: 83.9, RUB: 92.5,
    BRL: 5.15, MXN: 17.1, ZAR: 18.4, TRY: 33.8, AED: 3.6725, SAR: 3.75, SEK: 10.9, NOK: 10.8, DKK: 6.87, PLN: 4.05,
    CZK: 23.2, HUF: 355, ILS: 3.72, EGP: 48.5, NGN: 1520, KES: 129, PKR: 278, BDT: 118, LKR: 295, MMK: 2100,
    KHR: 4080, LAK: 21800, KZT: 480, ARS: 920, CLP: 940, COP: 4100, PEN: 3.74, UAH: 41.5, RON: 4.58,
  };
  const CACHE_KEY = 'boxwz_fx_v29';
  function fmt(n, digits) {
    if (!Number.isFinite(n)) return '—';
    if (digits == null) digits = Math.abs(n) >= 1000 ? 2 : Math.abs(n) >= 1 ? 4 : 6;
    return n.toLocaleString('zh-CN', { minimumFractionDigits: Math.min(2, digits), maximumFractionDigits: digits });
  }
  BT.currency = function (root, ctx) {
    const opts = CUR.map(([code, name]) => `<option value="${code}">${code} · ${name}</option>`).join('');
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">实时汇率换算：数据来自开放汇率接口 <code>open.er-api.com</code>（以 USD 为基准），结果仅供参考，不构成交易或投资建议。网络不可用时会回退到本地缓存或离线参考汇率，也可以手动输入汇率。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="cuAmount">金额</label><input class="input input-sm input-mono" id="cuAmount" type="number" step="any" min="0" value="100"></div>
          <div class="field opt-field"><label class="field-label" for="cuFrom">从</label><select class="select select-sm" id="cuFrom">${opts}</select></div>
          <button class="btn btn-ghost btn-sm" type="button" id="cuSwap" aria-label="交换币种">⇄ 交换</button>
          <div class="field opt-field"><label class="field-label" for="cuTo">到</label><select class="select select-sm" id="cuTo">${opts}</select></div>
          <button class="btn btn-ghost btn-sm" type="button" id="cuRefresh">刷新汇率</button>
        </div>
        <div class="panel-actions">
          <button class="btn btn-ghost btn-sm" type="button" data-cu-quick="1">1</button>
          <button class="btn btn-ghost btn-sm" type="button" data-cu-quick="10">10</button>
          <button class="btn btn-ghost btn-sm" type="button" data-cu-quick="100">100</button>
          <button class="btn btn-ghost btn-sm" type="button" data-cu-quick="1000">1,000</button>
          <button class="btn btn-ghost btn-sm" type="button" data-cu-quick="10000">10,000</button>
        </div>
        <div class="result-box" id="cuStatus" tabindex="0">正在获取汇率…</div>
        <div class="alert alert-error" id="cuError" hidden></div>
        <div class="result-box v29-fx-result" id="cuResult" tabindex="0">—</div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="cuCopy">复制换算结果</button>
        </div>
        <div class="opt-bar" id="cuManual" hidden>
          <div class="field opt-field"><label class="field-label" for="cuManualRate">手动汇率（1 From = ? To）</label><input class="input input-sm input-mono" id="cuManualRate" type="number" step="any" min="0" placeholder="例如 7.24"></div>
          <button class="btn btn-primary btn-sm" type="button" id="cuManualApply">使用手动汇率</button>
          <button class="btn btn-ghost btn-sm" type="button" id="cuManualReset">恢复接口汇率</button>
        </div>
        <h3 class="section-subtitle">其他币种参考</h3>
        <div id="cuTable"></div>
        <p class="hint">汇率数据由第三方接口提供，按当前最新价计算；实际换汇价格请以银行或支付机构为准。离线参考汇率仅用于断网演示。</p>
      </div>`;
    const amtEl = $('#cuAmount', root), fromEl = $('#cuFrom', root), toEl = $('#cuTo', root);
    const statusEl = $('#cuStatus', root), err = $('#cuError', root), resultEl = $('#cuResult', root), tableEl = $('#cuTable', root), manualBox = $('#cuManual', root), manualRateEl = $('#cuManualRate', root);
    fromEl.value = 'USD'; toEl.value = 'CNY';
    let state = { rates: null, source: '', updated: '', base: 'USD', manual: null, loading: false };
    let lastText = '';
    function cacheLoad() {
      try { const raw = localStorage.getItem(CACHE_KEY); if (!raw) return null; const d = JSON.parse(raw); if (d && d.rates && d.rates.USD) return d; } catch (e) { /* ignore */ }
      return null;
    }
    function setStatus(text, cls) { statusEl.className = 'result-box' + (cls ? ' ' + cls : ''); statusEl.innerHTML = text; }
    function render() {
      err.hidden = true;
      const amount = parseFloat(amtEl.value);
      const from = fromEl.value, to = toEl.value;
      const f = CUR_MAP[from] || { code: from, name: from, sym: '' }, t = CUR_MAP[to] || { code: to, name: to, sym: '' };
      const rates = state.rates;
      if (!rates) { resultEl.innerHTML = '<strong>等待汇率数据…</strong>'; lastText = ''; tableEl.innerHTML = ''; return; }
      if (!Number.isFinite(amount) || amount < 0) { err.textContent = '请输入有效且不小于 0 的金额。'; err.hidden = false; resultEl.textContent = '—'; tableEl.innerHTML = ''; lastText = ''; return; }
      let perUnit, out, list;
      if (state.manual != null) {
        perUnit = state.manual;
        out = amount * perUnit;
        list = [{ c: to, name: t.name, sym: t.sym, rate: perUnit, v: out }];
      } else {
        const rf = rates[from], rt = rates[to];
        if (!rf || !rt) { err.textContent = `缺少 ${from} 或 ${to} 的汇率数据，请刷新或手动输入汇率。`; err.hidden = false; return; }
        perUnit = rt / rf;
        out = amount * perUnit;
        list = CUR.filter(([c]) => rates[c]).map(([c, name, sym]) => ({ c, name, sym, rate: rates[c] / rf, v: amount * rates[c] / rf }));
      }
      list.sort((a, b) => a.c === to ? -1 : b.c === to ? 1 : 0);
      resultEl.innerHTML = `<strong>${esc(fmt(amount, 2))} ${esc(from)} = ${esc(fmt(out, Math.abs(out) >= 1000 ? 2 : 4))} ${esc(to)}</strong><span>${esc(f.code)} ${esc(f.name)} → ${esc(t.code)} ${esc(t.name)} · 1 ${esc(from)} = ${esc(fmt(perUnit, 6))} ${esc(to)}${state.manual != null ? ' · 手动汇率' : ''}</span>`;
      lastText = `${fmt(amount, 2)} ${from} = ${fmt(out, 4)} ${to}（1 ${from} = ${fmt(perUnit, 6)} ${to}）`;
      // 参考表：当前金额换成各币种
      const rows = list.map((x) => `<tr${x.c === to ? ' class="is-active"' : ''}><td><strong>${esc(x.c)}</strong> ${esc(x.name)}</td><td class="v29-num">${esc(fmt(x.rate, 6))}</td><td class="v29-num">${esc(x.sym)} ${esc(fmt(x.v, 2))}</td></tr>`).join('');
      tableEl.innerHTML = K.table([`币种（1 ${from} 可兑换）`, '汇率', `${fmt(amount, 2)} ${from} 约合`], rows);
    }
    function describeSource() {
      if (!state.rates) return;
      const tag = state.source === 'api' ? '实时接口' : state.source === 'cache' ? '本地缓存' : '离线参考汇率（非实时）';
      setStatus(`<strong>${esc(tag)}</strong><span>${state.updated ? '更新时间：' + esc(state.updated) + ' · ' : ''}基准：1 USD = ${esc(fmt(state.rates.CNY || 0, 4))} CNY${state.source === 'offline' ? ' · 网络请求失败，已使用内置参考数据，可在下方手动输入汇率' : ''}</span>`);
      manualBox.hidden = state.source === 'api' || state.source === 'cache';
    }
    async function loadRates(force) {
      if (state.loading) return;
      const cached = cacheLoad();
      if (cached && !force && Date.now() - (cached.fetchedAt || 0) < 30 * 60 * 1000) {
        state.rates = cached.rates; state.source = 'cache'; state.updated = cached.updated || ''; state.manual = null;
        describeSource(); manualBox.hidden = true; render(); return;
      }
      state.loading = true;
      setStatus('正在获取实时汇率…');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const res = await fetch('https://open.er-api.com/v6/latest/USD', { signal: controller.signal, cache: 'no-store' });
        clearTimeout(timer);
        if (!res.ok) throw new Error('接口返回 HTTP ' + res.status);
        const data = await res.json();
        if (!data || !data.rates || !data.rates.USD) throw new Error('汇率数据格式异常');
        state.rates = data.rates; state.source = 'api'; state.manual = null;
        state.updated = data.time_last_update_utc || data.time_last_update_unix || '';
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ rates: data.rates, updated: state.updated, fetchedAt: Date.now() })); } catch (e) { /* ignore */ }
        describeSource(); manualBox.hidden = true; render();
      } catch (e) {
        clearTimeout(timer);
        const c = cacheLoad();
        if (c) { state.rates = c.rates; state.source = 'cache'; state.updated = c.updated || ''; }
        else { state.rates = FALLBACK; state.source = 'offline'; state.updated = '离线内置参考'; }
        state.manual = null;
        describeSource(); manualBox.hidden = false; render();
      } finally { state.loading = false; }
    }
    const sched = K.debounce(render, 80);
    amtEl.addEventListener('input', sched);
    fromEl.addEventListener('change', () => { state.manual = null; manualRateEl.value = ''; render(); });
    toEl.addEventListener('change', () => { state.manual = null; manualRateEl.value = ''; render(); });
    $('#cuSwap', root).addEventListener('click', () => { const t = fromEl.value; fromEl.value = toEl.value; toEl.value = t; state.manual = null; manualRateEl.value = ''; render(); });
    $('#cuRefresh', root).addEventListener('click', () => { loadRates(true); ctx.toast('正在刷新汇率…'); });
    root.querySelectorAll('[data-cu-quick]').forEach((b) => b.addEventListener('click', () => { amtEl.value = b.getAttribute('data-cu-quick'); render(); }));
    $('#cuCopy', root).addEventListener('click', () => { if (!lastText) return ctx.toast('还没有可复制的结果'); ctx.copy(lastText, '换算结果已复制'); });
    manualRateEl.addEventListener('input', () => { /* wait for apply */ });
    $('#cuManualApply', root).addEventListener('click', () => {
      const r = parseFloat(manualRateEl.value);
      if (!Number.isFinite(r) || r <= 0) { err.textContent = '手动汇率需要是大于 0 的数字。'; err.hidden = false; return; }
      state.manual = r; state.source = 'manual'; state.updated = '手动输入';
      setStatus('<strong>手动汇率</strong><span>已使用你输入的汇率，点“恢复接口汇率”可切回接口数据。</span>');
      render();
    });
    $('#cuManualReset', root).addEventListener('click', () => { state.manual = null; manualRateEl.value = ''; loadRates(true); });
    // 首次用缓存/离线渲染，再异步刷新
    const cached = cacheLoad();
    if (cached) { state.rates = cached.rates; state.source = 'cache'; state.updated = cached.updated || ''; describeSource(); manualBox.hidden = true; render(); }
    else { state.rates = FALLBACK; state.source = 'offline'; state.updated = '离线内置参考'; describeSource(); manualBox.hidden = false; render(); }
    loadRates(false);
  };
})();