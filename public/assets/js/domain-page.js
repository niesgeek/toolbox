/* cfi.ccwu.cc — Domain Lookup workbench (Net Box /rdap)
 * Full port of domain.fs.kg's lookup flow, styled for cfi.ccwu.cc:
 *   RDAP direct → Worker proxy fallback · port-43 WHOIS via Worker
 *   registry / platform / third-party namespaces · reference prices
 *   bulk compare (20 max, 4 concurrent) + CSV · IP RDAP fallback
 */
(function () {
  'use strict';

  const LIB = window.DFSK_LIB;
  const API = window.BTD_API;
  if (!LIB || !API) return;

  const DAY = 86400000;
  const RECENT_KEY = 'box_domain_recent_v1';
  const BATCH_MAX = 20;
  const BATCH_PLATFORM_CAP = 5;
  const BATCH_CONCURRENCY = 4;

  const STATUS_ZH = {
    'active': '域名正常生效，解析可用。',
    'ok': '域名正常生效，没有额外限制。',
    'inactive': '域名未配置可用的域名服务器，解析不通。',
    'client transfer prohibited': '注册商侧禁止转移：别人不能把它未经你同意转出。',
    'client delete prohibited': '注册商侧禁止删除。',
    'client update prohibited': '注册商侧禁止修改注册信息。',
    'client renew prohibited': '注册商侧禁止续费（通常由到期流程控制）。',
    'client hold': '注册商暂停了解析：域名不解析，一般是欠费或争议处理中。',
    'server transfer prohibited': '注册局侧禁止转移（ccTLD 常见，锁得更死）。',
    'server delete prohibited': '注册局侧禁止删除。',
    'server update prohibited': '注册局侧禁止修改。',
    'server hold': '注册局暂停了解析，通常因为合规或争议。',
    'pending transfer': '正在转移中，等待注册局完成。',
    'pending delete': '已进入删除流程，到期后会被释放。',
    'pending renew': '续费流程处理中。',
    'pending create': '注册流程处理中。',
    'redemption period': '赎回期：已过期并被申请删除，原持有人仍可付费赎回。',
    'auto renew period': '自动续费后的 45 天宽限期，仍可退款取消。',
    'add period': '新注册后的初始期。',
    'locked': '被注册局或注册商锁定。',
    'reserved': '被注册局保留，不对外注册。',
    'transfer prohibited': '禁止转移。',
    'no object': '对象不存在。'
  };
  const STATUS_DICT = {};
  Object.keys(STATUS_ZH).forEach(function (k) { STATUS_DICT[LIB.statusKey(k)] = STATUS_ZH[k]; });

  const EVENT_LABEL = {
    'registration': '注册时间',
    'expiration': '到期时间',
    'last changed': '最近变更',
    'last update': '最近更新',
    'last update of rdap database': 'RDAP 数据库更新',
    'transfer': '转移时间',
    'locked': '锁定时间',
    'registrar registration expiration': '注册商到期时间',
    'reregistration': '重新注册'
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function safeUrl(u) {
    if (!u) return null;
    try {
      const url = new URL(String(u), location.href);
      return (url.protocol === 'http:' || url.protocol === 'https:') ? url.href : null;
    } catch (e) { return null; }
  }

  function fmtDate(d) { return d ? LIB.fmtDate(d) : '—'; }
  function fmtDT(d) { return d ? LIB.fmtDateTime(d) : '—'; }
  function human(ms, future) { return LIB.humanSpan(ms, future, 'zh'); }
  function tldOfDomain(domain) { const p = String(domain).split('.'); return p[p.length - 1]; }

  function money(n) {
    const v = Number(n);
    if (!isFinite(v)) return '—';
    return v.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
  }

  function priceWhen(s) {
    if (!s) return '';
    const d = new Date(String(s).replace(' ', 'T'));
    if (isNaN(d.getTime())) return String(s).slice(0, 10);
    return fmtDate(d);
  }

  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 1800);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('已复制'); }, function () { fallbackCopy(text); });
    } else fallbackCopy(text);
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      toast('已复制');
    } catch (e) { /* ignore */ }
  }

  function kvRow(k, v) {
    return '<div class="domain-kv-row"><dt>' + esc(k) + '</dt><dd>' + v + '</dd></div>';
  }

  function badge(text, tone) {
    return '<span class="domain-badge' + (tone ? ' is-' + tone : '') + '">' + esc(text) + '</span>';
  }

  function loader(text, sub) {
    return '<div class="domain-loading"><span class="loading-px"><i></i><i></i><i></i></span><strong>' +
      esc(text) + '</strong><span>' + esc(sub || '') + '</span></div>';
  }

  function noticeCard(kind, title, body, extra) {
    const icons = { info: 'i', warn: '!', error: '×', ok: '✓' };
    return '<div class="domain-notice is-' + kind + '"><span class="domain-notice-mark" aria-hidden="true">' +
      (icons[kind] || '·') + '</span><div><strong>' + esc(title) + '</strong><p>' + body + '</p>' +
      (extra ? '<div class="domain-notice-extra">' + extra + '</div>' : '') + '</div></div>';
  }

  window.BoxTools = window.BoxTools || {};
  window.BoxTools.rdap = function (root) {
    /* ── skeleton ── */
    root.innerHTML = ''
      + '<div class="domain-tool">'
      + '  <form class="domain-search" id="dmForm" autocomplete="off" novalidate>'
      + '    <label class="domain-search-label" for="dmInput">域名 / IP 查询</label>'
      + '    <div class="domain-search-row">'
      + '      <div class="domain-input-wrap">'
      + '        <span class="domain-input-mark" aria-hidden="true">&#9656;</span>'
      + '        <input class="input domain-input" id="dmInput" name="domain" type="text" inputmode="url" spellcheck="false" autocapitalize="none" placeholder="example.com / cfi.ccwu.cc / 中文域名 / IPv4" aria-describedby="dmInputHint">'
      + '      </div>'
      + '      <button class="btn btn-primary domain-go" id="dmGo" type="submit">查询</button>'
      + '      <button class="btn btn-ghost domain-batch-toggle" id="dmBatchToggle" type="button" aria-expanded="false" aria-controls="dmBatch">批量对比</button>'
      + '    </div>'
      + '    <div class="domain-quick" id="dmQuick">'
      + '      <span class="domain-quick-label">试试</span>'
      + '      <button type="button" class="domain-chip" data-domain="example.com">example.com</button>'
      + '      <button type="button" class="domain-chip" data-domain="cfi.ccwu.cc">cfi.ccwu.cc</button>'
      + '      <button type="button" class="domain-chip" data-domain="example.cn">example.cn</button>'
      + '      <button type="button" class="domain-chip" data-domain="github.com">github.com</button>'
      + '    </div>'
      + '    <div class="domain-quick domain-recent" id="dmRecent" hidden></div>'
      + '    <p class="hint domain-search-hint" id="dmInputHint">RDAP 优先由浏览器直连注册局；CORS / HTTP 受限时自动走本站 <code>/api/domain/rdap</code> 代理。WHOIS（43 端口）与价格查询经本站 Worker 转发。支持 1322+ 后缀，含中文域名（自动转 Punycode）与 IP RDAP。</p>'
      + '  </form>'
      + '  <div class="domain-status" id="dmStatus" role="status" aria-live="polite"><span class="domain-status-dot"></span><span id="dmStatusText">输入域名开始查询</span></div>'
      + '  <section class="domain-batch" id="dmBatch" hidden aria-label="批量域名对比">'
      + '    <div class="domain-batch-head">'
      + '      <div><strong>批量对比</strong><span class="hint">每行一个域名（也可用逗号 / 分号分隔），单批最多 20 个 · 并发 4</span></div>'
      + '      <button class="btn btn-primary btn-sm" id="dmBatchGo" type="button">开始对比</button>'
      + '    </div>'
      + '    <textarea class="textarea textarea-mono domain-batch-input" id="dmBatchInput" rows="6" spellcheck="false" placeholder="example.com&#10;example.cn&#10;cfi.ccwu.cc"></textarea>'
      + '    <div class="domain-batch-bar">'
      + '      <span class="domain-batch-status" id="dmBatchStatus">等待输入</span>'
      + '      <button class="btn btn-ghost btn-sm" id="dmBatchCsv" type="button" hidden>导出 CSV</button>'
      + '    </div>'
      + '    <div class="domain-batch-table-wrap" id="dmBatchWrap" hidden>'
      + '      <table class="domain-batch-table"><thead><tr><th>域名</th><th>来源</th><th>注册商</th><th>到期日</th><th>剩余</th><th>状态</th></tr></thead><tbody id="dmBatchBody"></tbody></table>'
      + '    </div>'
      + '    <p class="hint">批量仅用于核验自己持有或获授权的域名，请勿用来扫描他人域名。剩余天数取自注册局记录；不足 30 天时请以注册商后台为准。</p>'
      + '  </section>'
      + '  <div class="domain-result" id="dmResult"></div>'
      + '  <div class="domain-empty" id="dmEmpty">'
      + '    <div class="domain-empty-grid">'
      + '      <div class="domain-feature"><span class="domain-feature-no">01</span><strong>RDAP + WHOIS 一次查全</strong><p>注册商、注册 / 到期日期、EPP 状态码与释义、DNSSEC、名称服务器、时间线与原始返回。覆盖 1322+ 后缀，含 86 个 WHOIS-only 后缀和平台自有命名空间。</p></div>'
      + '      <div class="domain-feature"><span class="domain-feature-no">02</span><strong>注册 / 续费 / 转入参考价</strong><p>按后缀给出三个环节的最低公开报价，含优惠券码、标准价与限用条件。数据来自 nazhumi.com 的公开列表，人民币为上游参考折算。</p></div>'
      + '      <div class="domain-feature"><span class="domain-feature-no">03</span><strong>批量对比与 CSV</strong><p>一次粘贴多个域名，并行查询注册商、到期日与剩余天数，表格实时刷新并可导出 CSV，适合迁移或盘点自有域名。</p></div>'
      + '    </div>'
      + '    <p class="hint domain-empty-foot">「未找到记录」不等于「可以注册」：域名可能被保留、刚删除或未公开。健康度评分由本站按状态码 / DNSSEC / 到期时间 / NS 数量在前端计算，仅供参考。</p>'
      + '  </div>'
      + '</div>';

    const $ = function (sel) { return root.querySelector(sel); };
    const el = {
      form: $('#dmForm'), input: $('#dmInput'), go: $('#dmGo'), status: $('#dmStatus'), statusText: $('#dmStatusText'),
      quick: $('#dmQuick'), recent: $('#dmRecent'), batchToggle: $('#dmBatchToggle'),
      batch: $('#dmBatch'), batchInput: $('#dmBatchInput'), batchGo: $('#dmBatchGo'), batchStatus: $('#dmBatchStatus'),
      batchCsv: $('#dmBatchCsv'), batchWrap: $('#dmBatchWrap'), batchBody: $('#dmBatchBody'),
      result: $('#dmResult'), empty: $('#dmEmpty')
    };

    let busy = false;
    let lookupSeq = 0;
    let priceSeq = 0;
    let priceState = null;
    let batchBusy = false;
    let batchRows = [];
    let currentParsed = null;

    function setStatus(kind, text) {
      el.status.className = 'domain-status' + (kind ? ' is-' + kind : '');
      el.statusText.textContent = text || '输入域名开始查询';
    }

    function setBusy(v, label) {
      busy = v;
      el.go.disabled = v;
      el.go.textContent = v ? (label || '查询中…') : '查询';
    }

    function showLoading(title, sub) {
      el.empty.hidden = true;
      el.result.innerHTML = loader(title, sub);
    }

    function clearResult() {
      el.result.innerHTML = '';
      el.empty.hidden = false;
    }

    /* ── recent domains (localStorage key shares the box_ prefix so /backup picks it up) ── */
    function readRecent() {
      try {
        const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
        return Array.isArray(list) ? list.filter(function (x) { return typeof x === 'string' && x; }).slice(0, 8) : [];
      } catch (e) { return []; }
    }
    function remember(domain) {
      try {
        const next = [domain].concat(readRecent().filter(function (d) { return d !== domain; })).slice(0, 8);
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch (e) { /* private mode */ }
      paintRecent();
    }
    function paintRecent() {
      const list = readRecent();
      if (!list.length) { el.recent.hidden = true; el.recent.innerHTML = ''; return; }
      el.recent.hidden = false;
      el.recent.innerHTML = '<span class="domain-quick-label">最近</span>' + list.map(function (d) {
        return '<button type="button" class="domain-chip" data-domain="' + esc(d) + '">' + esc(d) + '</button>';
      }).join('');
    }

    /* ── price ── */
    function priceItemHasQuote(it) { return it && !it.empty && it.effectiveCny != null; }

    function priceTile(order, it) {
      const labels = { register: '注册', renew: '续费', transfer: '转入' };
      const label = labels[order] || order;
      if (!priceItemHasQuote(it)) {
        const why = it && it.origValue != null ? money(it.origValue) + ' ' + String(it.currency || '').toUpperCase() : '该环节暂无报价';
        return '<div class="domain-price-tile is-empty"><span class="domain-price-kind">' + esc(label) + '</span><div class="domain-price-num is-empty">暂无报价</div><div class="domain-price-meta">' + esc(why) + '</div></div>';
      }
      const regUrl = safeUrl(it.registrarWeb);
      const reg = it.registrarName
        ? (regUrl ? '<a class="domain-price-reg" href="' + esc(regUrl) + '" target="_blank" rel="noopener nofollow">' + esc(it.registrarName) + ' ↗</a>' : '<span class="domain-price-reg">' + esc(it.registrarName) + '</span>')
        : '<span class="domain-price-reg">—</span>';
      const bits = [];
      if (it.promo && it.promo.priceCny != null) {
        if (it.standardCny != null) bits.push('标准价 ¥' + money(it.standardCny));
        if (it.promo.limit) bits.push('限 ' + it.promo.limit + ' 次');
        if (it.promo.newUser) bits.push('仅新用户');
      } else if (it.currency && String(it.currency).toLowerCase() !== 'cny' && it.origValue != null) {
        bits.push('原价 ' + money(it.origValue) + ' ' + String(it.currency).toUpperCase());
      }
      if (it.updatedtime) bits.push('采集 ' + priceWhen(it.updatedtime));
      const meta = bits.join(' · ');
      const coupon = it.promo && it.promo.code
        ? '<button type="button" class="domain-coupon" data-code="' + esc(it.promo.code) + '" title="点击复制优惠码"><span>券</span><b>' + esc(it.promo.code) + '</b></button>'
        : '';
      return '<div class="domain-price-tile">'
        + '<span class="domain-price-kind">' + esc(label) + '</span>'
        + '<div class="domain-price-num">¥' + esc(money(it.effectiveCny)) + '<small>CNY</small></div>'
        + '<div class="domain-price-tags">' + coupon + reg + '</div>'
        + '<div class="domain-price-meta">' + esc(meta) + '</div>'
        + '</div>';
    }

    function paintPriceSection(parsed) {
      const host = root.querySelector('#dmPriceSection');
      if (!host) return;
      const st = priceState;
      if (!st) return;
      const head = '<div class="domain-panel-head"><div><span class="domain-panel-kicker">PRICE REFERENCE</span><h3>注册参考价</h3></div><span class="domain-badge is-muted">nazhumi.com</span></div>';
      if (st.loading) {
        host.innerHTML = head + loader('正在查询参考价…', '注册 / 续费 / 转入三个环节各取最低公开报价').replace('domain-loading', 'domain-loading is-compact');
        return;
      }
      if (st.failed || !st.data || !st.data.ok) {
        host.innerHTML = head + '<p class="domain-price-note">价格数据暂时没有取回，不影响上面的注册局记录。</p>';
        return;
      }
      const data = st.data;
      const byOrder = {};
      (data.items || []).forEach(function (x) { if (x && x.order) byOrder[x.order] = x; });
      const quoted = (data.items || []).filter(priceItemHasQuote);
      if (!quoted.length) {
        host.innerHTML = head + '<p class="domain-price-note">nazhumi 还没有收录 .' + esc(parsed.tld) + ' 的公开报价。它覆盖 100+ 家注册商，但并非每个后缀都有。</p>';
        return;
      }
      const srcUrl = safeUrl(data.sourceUrl);
      const updated = data.updated ? '更新于 ' + priceWhen(data.updated) : '';
      host.innerHTML = head
        + '<div class="domain-price-grid">' + ['register', 'renew', 'transfer'].map(function (o) { return priceTile(o, byOrder[o]); }).join('') + '</div>'
        + '<p class="domain-price-note">'
        + (srcUrl ? '<a href="' + esc(srcUrl) + '" target="_blank" rel="noopener nofollow">nazhumi.com</a> · ' : 'nazhumi.com · ')
        + '各环节取最低公开报价，三格可能来自不同注册商，并非一次购买的套餐。人民币按上游参考汇率折算' + (updated ? '，' + esc(updated) : '') + '。'
        + '</p>';
    }

    async function loadPrice(parsed) {
      priceSeq++;
      const seq = priceSeq;
      priceState = { loading: true, failed: false, data: null };
      paintPriceSection(parsed);

      function hasQuote(d) {
        return !!(d && d.ok && (d.items || []).some(function (x) { return priceItemHasQuote(x); }));
      }
      let out = null;
      const labels = String(parsed.domain || '').split('.');
      // multi-label public suffixes (co.uk, com.cn, wz.org…) try the last two labels first
      if (labels.length >= 3) {
        try {
          const alt = await API.fetchPrice(labels.slice(-2).join('.'));
          if (alt && alt.res.ok && hasQuote(alt.data)) out = alt;
        } catch (e) { /* fall back to last label */ }
      }
      if (!out) {
        try { out = await API.fetchPrice(tldOfDomain(parsed.domain)); } catch (e) { out = null; }
      }
      if (seq !== priceSeq) return;
      priceState = { loading: false, failed: !out || !out.res.ok || !out.data || !out.data.ok, data: out && out.data };
      paintPriceSection(parsed);
    }

    /* ── rendering: summary ── */
    function healthTips(health) {
      const map = {
        statusDanger: '状态码含 hold / inactive / 赎回期，解析可能已停用',
        dnssecOff: 'DNSSEC 未签名，可在注册商处开启',
        expired: '已过期，域名可能被删除或进入赎回期',
        dueSoon: '距到期不足 30 天，建议尽快续费',
        dueQuarter: '距到期不足 90 天，可以安排续费',
        noNs: '没有返回名称服务器，解析可能不可用',
        oneNs: '只有 1 台名称服务器，建议至少配置 2 台',
        noRegistrar: '注册局没有公开注册商信息'
      };
      return (health.tips || []).map(function (t) {
        if (t.key === 'dueSoon' || t.key === 'dueQuarter') return map[t.key] + '（剩 ' + t.days + ' 天）';
        return map[t.key] || t.key;
      });
    }

    function renderHealth(doc) {
      const h = LIB.healthScore(doc);
      const levelText = { good: '健康', warn: '留意', bad: '风险' };
      const tips = healthTips(h);
      return '<div class="domain-health is-' + h.level + '">'
        + '<div class="domain-health-top"><div><span class="domain-panel-kicker">HEALTH SCORE</span><h3>域名健康度</h3></div>'
        + '<span class="domain-health-level">' + esc(levelText[h.level] || h.level) + '</span></div>'
        + '<div class="domain-health-score"><strong>' + h.score + '</strong><span>/ 100</span></div>'
        + '<div class="domain-health-bar"><i style="width:' + h.score + '%"></i></div>'
        + (tips.length
          ? '<ul class="domain-health-tips">' + tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'
          : '<p class="domain-health-ok">状态码、DNSSEC、到期时间与名称服务器都没有发现明显问题。</p>')
        + '<p class="hint">由浏览器本地按 5 个维度计算，仅供参考。</p>'
        + '</div>';
    }

    function renderExpiry(created, expires, suspended, permanent, kind) {
      if (permanent) {
        return '<section class="domain-panel domain-expiry"><div class="domain-panel-head"><div><span class="domain-panel-kicker">EXPIRY</span><h3>到期时间</h3></div></div>'
          + '<p class="domain-price-note">这是平台的永久记录，没有设置到期时间，因此没有倒计时。</p></section>';
      }
      if (!expires) {
        return '<section class="domain-panel domain-expiry"><div class="domain-panel-head"><div><span class="domain-panel-kicker">EXPIRY</span><h3>到期时间</h3></div></div>'
          + '<p class="domain-price-note">' + (kind === 'whois' ? '注册局 whois 原文没有写明到期时间。' : '注册局返回里没有到期事件。') + '</p></section>';
      }
      const now = Date.now();
      const left = Math.ceil((expires - now) / DAY);
      const pct = created && expires > created ? Math.min(100, Math.max(0, ((now - created) / (expires - created)) * 100)) : 0;
      const tone = left < 0 ? 'is-danger' : left < 30 ? 'is-danger' : left < 90 ? 'is-warn' : 'is-ok';
      const leftText = left < 0 ? '已过期' : (left > 3650 ? human(expires - now, true) : left + ' 天');
      return '<section class="domain-panel domain-expiry"><div class="domain-panel-head"><div><span class="domain-panel-kicker">EXPIRY</span><h3>到期倒计时</h3></div><span class="domain-expiry-left ' + tone + '">' + esc(leftText) + '</span></div>'
        + '<div class="domain-expiry-bar"><i class="' + tone + '" style="width:' + (pct ? pct.toFixed(1) : 0) + '%"></i></div>'
        + '<div class="domain-expiry-dates"><span>注册 ' + esc(fmtDate(created)) + '</span><span>已使用 ' + Math.round(pct) + '%</span><span>到期 ' + esc(fmtDate(expires)) + '</span></div>'
        + (suspended ? '<p class="domain-expiry-warn">当前状态码包含 hold / inactive / 赎回类标记，解析可能已暂停。</p>' : '')
        + '</section>';
    }

    function renderTimeline(doc) {
      const list = (doc.events || []).map(function (e) {
        return { action: e.eventAction, date: LIB.parseDate(e.eventDate) };
      }).filter(function (x) { return x.date; }).sort(function (a, b) { return a.date - b.date; });
      if (!list.length) {
        return '<section class="domain-panel"><div class="domain-panel-head"><div><span class="domain-panel-kicker">TIMELINE</span><h3>事件时间线</h3></div></div><p class="domain-price-note">注册局没有返回事件记录。</p></section>';
      }
      const now = Date.now();
      return '<section class="domain-panel"><div class="domain-panel-head"><div><span class="domain-panel-kicker">TIMELINE</span><h3>事件时间线</h3></div><span class="domain-count">' + list.length + ' 个节点</span></div>'
        + '<div class="domain-timeline">' + list.map(function (x) {
          const key = String(x.action || '').toLowerCase();
          const label = EVENT_LABEL[key] || x.action || '事件';
          const rel = human(x.date - now, x.date > now);
          return '<div class="domain-timeline-row"><span class="domain-timeline-dot" aria-hidden="true"></span><div><strong>' + esc(label) + '</strong><span>' + esc(fmtDT(x.date)) + ' · ' + esc(rel) + '</span></div></div>';
        }).join('') + '</div></section>';
    }

    function renderStatuses(statuses) {
      if (!statuses.length) {
        return '<section class="domain-panel"><div class="domain-panel-head"><div><span class="domain-panel-kicker">EPP STATUS</span><h3>域名状态</h3></div></div><p class="domain-price-note">注册局没有返回状态码。</p></section>';
      }
      return '<section class="domain-panel"><div class="domain-panel-head"><div><span class="domain-panel-kicker">EPP STATUS</span><h3>域名状态</h3></div><span class="domain-count">' + statuses.length + ' 项</span></div>'
        + '<div class="domain-status-chips">' + statuses.map(function (s) {
          const why = STATUS_DICT[LIB.statusKey(s)];
          return '<span class="domain-status-chip' + (why ? '' : ' is-unknown') + '" title="' + esc(why || '') + '">' + esc(s) + '</span>';
        }).join('') + '</div>'
        + '<dl class="domain-status-list">' + statuses.map(function (s) {
          return '<div><dt>' + esc(s) + '</dt><dd>' + esc(STATUS_DICT[LIB.statusKey(s)] || '暂无中文释义，请参考 EPP 状态码规范。') + '</dd></div>';
        }).join('') + '</dl></section>';
    }

    function renderNameservers(doc, kind) {
      const ns = (doc.nameservers || []).map(function (n) { return n && (n.ldhName || n.unicodeName); }).filter(Boolean);
      if (!ns.length) {
        return '<section class="domain-panel"><div class="domain-panel-head"><div><span class="domain-panel-kicker">NAMESERVERS</span><h3>名称服务器</h3></div></div><p class="domain-price-note">注册局没有返回名称服务器（可能尚未配置或未公开）。</p></section>';
      }
      return '<section class="domain-panel"><div class="domain-panel-head"><div><span class="domain-panel-kicker">NAMESERVERS</span><h3>名称服务器</h3></div><span class="domain-count">' + ns.length + ' 台</span></div>'
        + '<div class="domain-ns-grid">' + ns.map(function (h) {
          return '<div class="domain-ns-item"><span>' + esc(h) + '</span><small>' + (kind === 'whois' ? 'WHOIS' : kind === 'platform' ? 'PLATFORM' : 'RDAP') + ' 登记</small></div>';
        }).join('') + '</div></section>';
    }

    function renderSource(meta) {
      const kindLabel = meta.kind === 'whois' ? 'WHOIS · 43 端口文本（经本站代理）' : meta.kind === 'platform' ? '平台 API（非注册局数据）' : 'RDAP（注册局数据）';
      const viaLabel = meta.via === 'direct' ? '浏览器直连' : '本站代理';
      let host = meta.host || '';
      if (!host && meta.url) {
        try { host = new URL(meta.url, location.href).host; } catch (e) { host = meta.url; }
      }
      return '<section class="domain-panel domain-source-panel"><div class="domain-panel-head"><div><span class="domain-panel-kicker">SOURCE</span><h3>数据来源</h3></div></div>'
        + '<dl class="domain-kv domain-kv-compact">'
        + kvRow('数据链路', esc(kindLabel))
        + kvRow('请求方式', esc(viaLabel) + (meta.kind === 'rdap' && meta.via === 'proxy' ? '（浏览器直连失败或端点仅支持 HTTP）' : ''))
        + kvRow('对端主机', '<span class="domain-mono">' + esc(host || '—') + '</span>')
        + kvRow('耗时 / 体积', esc(String(meta.elapsed == null ? '—' : meta.elapsed + ' ms')) + ' · ' + esc(String(meta.bytes || 0)) + ' B')
        + '</dl>'
        + '<p class="hint">' + (meta.kind === 'whois'
          ? 'WHOIS 是 43 端口裸 TCP，浏览器无法直连，所以这一段一定经过本站 Worker 代理；原文原样转发，不落库，按域名缓存 30 分钟。'
          : meta.kind === 'platform'
            ? '这条记录来自平台自己的 API，注册局只登记到父域那层。'
            : 'RDAP 数据来自注册局；代理仅作为跨域或 HTTP 端点兜底，边缘缓存约 30 分钟，不写入数据库。') + '</p>'
        + '</section>';
    }

    function renderSummary(doc, meta, parsed, opts) {
      opts = opts || {};
      if (!opts.isIp) priceState = priceState || null;
      const ev = LIB.eventMap(doc);
      const created = ev['registration'] || null;
      const expires = ev['expiration'] || null;
      const changed = ev['last changed'] || ev['last update'] || null;
      const statuses = LIB.statusList(doc);
      const ents = LIB.entitiesByRole(doc);
      const registrar = ents.registrar || {};
      const isIp = !!opts.isIp;
      const name = String(isIp ? (parsed.domain || doc.name || doc.handle) : (doc.ldhName || doc.unicodeName || parsed.domain)).toLowerCase();
      const lastDot = name.lastIndexOf('.');
      const head = !isIp && lastDot > 0 ? name.slice(0, lastDot) : name;
      const tail = !isIp && lastDot > 0 ? name.slice(lastDot) : '';
      const suspended = statuses.some(function (s) { return /hold|inactive|redemption|pending delete|reserved/i.test(s); });
      const left = expires ? Math.ceil((expires - Date.now()) / DAY) : null;

      let badges = '';
      if (isIp) {
        badges += badge(doc.type || 'IP', 'muted');
        if (doc.country) badges += badge(doc.country, 'muted');
      } else if (statuses.length) {
        badges += badge(suspended ? '解析受限' : '正常生效', suspended ? 'danger' : 'ok');
      } else {
        badges += badge('未提供状态码', 'muted');
      }
      const sd = doc.secureDNS;
      if (!isIp) {
        if (sd && typeof sd.delegationSigned === 'boolean') badges += badge(sd.delegationSigned ? 'DNSSEC 已签名' : 'DNSSEC 未签名', sd.delegationSigned ? 'ok' : 'warn');
        if (left != null) badges += badge(left < 0 ? '已过期' : (left > 3650 ? human(expires - Date.now(), true) : left + ' 天后到期'), left < 30 ? 'danger' : left < 90 ? 'warn' : 'muted');
      }
      if (opts.platform) badges += badge('平台记录 · 非注册局', 'warn');

      let kv = '';
      if (isIp) {
        if (doc.name) kv += kvRow('网络名称', esc(doc.name));
        if (doc.handle) kv += kvRow('Handle', '<span class="domain-mono">' + esc(doc.handle) + '</span>');
        if (doc.startAddress) kv += kvRow('地址范围', '<span class="domain-mono">' + esc(doc.startAddress) + (doc.endAddress ? ' — ' + esc(doc.endAddress) : '') + '</span>');
        if (doc.country) kv += kvRow('国家 / 地区', esc(doc.country));
        if (doc.parentHandle) kv += kvRow('上级 Handle', '<span class="domain-mono">' + esc(doc.parentHandle) + '</span>');
        if (doc.type) kv += kvRow('网络类型', esc(doc.type));
        if (registrar.fn) kv += kvRow('机构', esc(registrar.fn));
      } else {
        kv += kvRow('注册商', registrar.fn
          ? (safeUrl(registrar.url) ? '<a href="' + esc(safeUrl(registrar.url)) + '" target="_blank" rel="noopener nofollow">' + esc(registrar.fn) + ' ↗</a>' : esc(registrar.fn))
          : '<span class="domain-muted">注册局未公开</span>');
        kv += kvRow('注册时间', created ? esc(fmtDate(created)) + ' <small>· ' + esc(human(Date.now() - created, false)) + '</small>' : '—');
        kv += kvRow('到期时间', opts.permanent ? '<span class="domain-accent">永久（平台未设到期时间）</span>' : (expires ? esc(fmtDate(expires)) + ' <small>· ' + esc(human(expires - Date.now(), expires > Date.now())) + '</small>' : '—'));
        kv += kvRow('最近更新', changed ? esc(fmtDate(changed)) : '—');
        if (doc.handle) kv += kvRow('域名 ID / ROID', '<span class="domain-mono">' + esc(doc.handle) + '</span>');
        if (doc.port43) kv += kvRow('WHOIS 主机', '<span class="domain-mono">' + esc(doc.port43) + '</span>');
        if (registrar.email) kv += kvRow('注册商邮箱', esc(registrar.email));
      }

      const health = isIp ? '' : renderHealth(doc);
      const expiry = isIp ? '' : renderExpiry(created, expires, suspended, !!opts.permanent, meta.kind);
      const price = (opts.withPrice && !isIp) ? '<section class="domain-panel domain-price-panel" id="dmPriceSection" aria-live="polite"></section>' : '';

      el.empty.hidden = true;
      el.result.innerHTML = '<article class="domain-card">'
        + '<header class="domain-head">'
        + '  <div class="domain-head-main">'
        + '    <span class="domain-head-kicker">' + (isIp ? 'IP RDAP' : opts.platform ? opts.platform.name.toUpperCase() + ' · PLATFORM RECORD' : meta.kind === 'whois' ? 'WHOIS · PORT 43' : 'RDAP · REGISTRY DATA') + '</span>'
        + '    <h2 class="domain-name">' + esc(head) + (tail ? '<span>' + esc(tail) + '</span>' : '') + '</h2>'
        + '    <div class="domain-badges">' + badges + '</div>'
        + '  </div>'
        + '  <div class="domain-head-meta">'
        + '    <span class="domain-source-pill is-' + esc(meta.via || 'direct') + '">' + (meta.via === 'proxy' ? '经本站代理' : '浏览器直连') + '</span>'
        + '    <span class="domain-source-pill">' + esc(String(meta.elapsed == null ? '—' : meta.elapsed + ' ms')) + '</span>'
        + '    <span class="domain-source-pill">' + esc(String(meta.bytes || 0)) + ' B</span>'
        + '  </div>'
        + '</header>'
        + (opts.notice ? opts.notice : '')
        + '<div class="domain-layout-top' + (isIp ? ' is-single' : '') + '">'
        + '  <section class="domain-panel domain-panel-info"><div class="domain-panel-head"><div><span class="domain-panel-kicker">' + (isIp ? 'NETWORK' : 'REGISTRATION') + '</span><h3>' + (isIp ? '网络信息' : (opts.platform ? '平台登记信息' : '注册信息')) + '</h3></div></div><dl class="domain-kv">' + kv + '</dl></section>'
        + (health || expiry ? '<div class="domain-side">' + health + expiry + '</div>' : '')
        + '</div>'
        + (isIp ? '' : '<div class="domain-layout-mid">' + renderTimeline(doc) + renderStatuses(statuses) + '</div>')
        + (isIp ? '' : renderNameservers(doc, meta.kind))
        + price
        + renderSource(meta)
        + '<details class="details-box domain-raw"><summary>查看原始返回' + (meta.kind === 'rdap' ? ' RDAP JSON' : meta.kind === 'platform' ? '平台记录' : ' WHOIS 文本') + ' <span>' + esc(String(meta.bytes || 0)) + ' B</span></summary>'
        + '  <div class="domain-raw-actions"><button type="button" class="btn btn-ghost btn-sm" id="dmCopyRaw">复制原文</button><button type="button" class="btn btn-ghost btn-sm" id="dmDlRaw">下载文本</button></div>'
        + '  <pre class="result-pre domain-raw-pre" id="dmRawPre"></pre>'
        + '</details>'
        + '</article>';

      const rawPre = root.querySelector('#dmRawPre');
      const rawText = meta.raw != null ? String(meta.raw) : '';
      if (rawPre) rawPre.textContent = rawText;
      const copyBtn = root.querySelector('#dmCopyRaw');
      const dlBtn = root.querySelector('#dmDlRaw');
      if (copyBtn) copyBtn.addEventListener('click', function () { copyText(rawText); });
      if (dlBtn) dlBtn.addEventListener('click', function () {
        const blob = new Blob([rawText], { type: 'text/plain;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name.replace(/[^a-z0-9.\-\u00a1-\uffff]/gi, '_') + (meta.kind === 'rdap' ? '.rdap.json' : '.whois.txt');
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
      });
      if (price) paintPriceSection(parsed);
      el.result.querySelectorAll('.domain-coupon').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const code = btn.getAttribute('data-code') || '';
          copyText(code);
          toast('优惠码已复制：' + code);
        });
      });
      currentParsed = parsed;
    }

    function renderSingleError(title, body, detail) {
      el.empty.hidden = true;
      el.result.innerHTML = noticeCard('error', title, body, detail ? '<span class="domain-mono">' + esc(detail) + '</span>' : '');
    }

    function renderThirdParty(parsed, tp) {
      const info = tp.info || {};
      const url = safeUrl(info.url);
      const extra = url ? '<a class="btn btn-ghost btn-sm" href="' + esc(url) + '" target="_blank" rel="noopener nofollow">前往 ' + esc(info.name || '平台') + ' 查询 ↗</a>' : '';
      el.empty.hidden = true;
      el.result.innerHTML = noticeCard('warn', '该名字由第三方平台自行分配',
        esc(parsed.domain) + ' 属于 <strong>' + esc(tp.suffix) + '</strong>，由 <strong>' + esc(info.name || '第三方平台') + '</strong> 自行分配三级名字。注册局只登记到父域这一层，所以 RDAP / WHOIS 查不到它，这不代表可以注册。',
        extra);
      setStatus('warn', '第三方平台命名空间，注册局不登记');
    }

    function renderNotFound(parsed, meta, whoisText) {
      el.empty.hidden = true;
      const body = (whoisText
        ? '注册局的 43 端口 whois 返回了「没有找到」。'
        : '注册局返回 404，没有这条记录。')
        + '<br>这通常表示域名尚未注册，但也可能是注册局保留、刚删除或未公开 — <strong>不要直接当成「可以注册」</strong>。';
      el.result.innerHTML = noticeCard('warn', '未查到 ' + parsed.domain + ' 的注册记录', body,
        meta ? '<span class="domain-source-pill is-' + esc(meta.via || 'direct') + '">' + (meta.via === 'proxy' ? '经本站代理' : '浏览器直连') + '</span> <span class="domain-source-pill">' + esc(String(meta.elapsed == null ? '—' : meta.elapsed + ' ms')) + '</span>' : '');
      setStatus('warn', '注册局没有这条记录（不代表可以注册）');
    }

    function renderPlatformNotFound(parsed, pf, meta) {
      el.empty.hidden = true;
      const live = meta && meta.dns;
      const dnsLine = live === true
        ? '但它的 DNS 里仍有 NS 记录，说明这个名字可能在其他地方委派使用 — 更不代表可以注册。'
        : live === false
          ? 'DNS 里也没有查到 NS 记录。仍然不能据此判断可注册，请以平台为准。'
          : '';
      const url = safeUrl(pf.url);
      el.result.innerHTML = noticeCard('warn', pf.name + ' 平台里没有这条记录',
        esc(parsed.domain) + ' 属于 ' + esc(pf.name) + ' 自建的命名空间，注册局不登记这一层。' + dnsLine,
        url ? '<a class="btn btn-ghost btn-sm" href="' + esc(url) + '" target="_blank" rel="noopener nofollow">前往 ' + esc(pf.name) + ' 查询 ↗</a>' : '');
      setStatus('warn', pf.name + ' 平台里没有这条记录');
    }

    /* ── lookup flow ── */
    async function runWhois(parsed, mode) {
      const seq = ++lookupSeq;
      const pf = mode && mode.kind === 'platform' ? mode.info : null;
      const seusMode = !!(mode && mode.platform === 'seus');
      setBusy(true, '查询中…');
      setStatus('busy', pf ? '正在查询 ' + pf.name + ' 平台记录…' : '正在经本站代理查询注册局 WHOIS（43 端口）…');
      showLoading(pf ? '正在查询 ' + pf.name + ' 平台记录…' : '正在连接注册局 WHOIS…', '43 端口裸 TCP 由本站 Worker 代为连接');

      let r = null;
      try {
        r = await API.fetchWhois(parsed.domain, seusMode ? '&platform=seus&suffix=' + encodeURIComponent((mode && mode.suffix) || '') : '');
      } catch (e) { r = null; }
      if (pf && !seusMode && !pf.noDirect && (!r || (r.data && r.data.code === 'PLATFORM_RATE_LIMITED'))) {
        try {
          const direct = await API.fetchPlatformDirect(parsed.domain, (mode && mode.suffix) || '');
          if (direct) r = direct;
        } catch (e) { /* keep original r */ }
      }
      if (seq !== lookupSeq) return;
      setBusy(false);

      if (!r) {
        renderSingleError('WHOIS 查询失败', '没能连上本站的域名查询接口，请稍后再试。');
        setStatus('error', 'WHOIS 查询失败');
        return;
      }
      if (!r.data || !r.data.ok) {
        const code = (r.data && r.data.code) || 'WHOIS_UNREACHABLE';
        if (pf && code === 'PLATFORM_NOT_FOUND') {
          renderPlatformNotFound(parsed, pf, { dns: r.data && r.data.dns });
          remember(parsed.domain);
          return;
        }
        const map = {
          NO_WHOIS: ['该后缀没有登记的 WHOIS 主机', 'IANA 与公开列表里没有这个后缀的 whois 服务器。'],
          RATE_LIMITED: ['请求有点频繁', '本站按 IP 限制了 WHOIS 查询频率（每 5 分钟 40 次），稍等片刻再试。'],
          BAD_DOMAIN: ['域名格式不合法', '请检查输入是否包含空格、路径或其他非域名字符。'],
          TIMEOUT: ['注册局 WHOIS 响应超时', '已等待 10 秒仍没有读完返回，可能是注册局繁忙或网络拥塞。'],
          UNREACHABLE: ['连不上注册局的 WHOIS 端口', '对端 43 端口拒绝连接或网络不可达。'],
          SOCKET_ERROR: ['WHOIS 连接中断', '与注册局 43 端口的连接异常中断。'],
          EMPTY: ['注册局没有返回内容', 'WHOIS 连接成功但对端返回为空。'],
          PLATFORM_UNREACHABLE: ['连不上平台的查询接口', '平台的 whois API 当前不可达。'],
          PLATFORM_UNAVAILABLE: ['平台接口没有返回可用记录', '响应格式异常，暂时无法判断。'],
          PLATFORM_RATE_LIMITED: ['平台接口限流', '平台按出口 IP 限流了（HTTP 429），稍后再查。'],
          THIRD_PARTY: ['该名字由第三方平台自行分配', '注册局不登记这一层，请前往对应平台查询。'],
          NO_ENDPOINT: ['该顶级域没有登记 RDAP 端点', '这个后缀既没有 RDAP 端点也没有可用的 whois 主机。']
        };
        const m = map[code] || ['查询失败', '注册局或接口返回了错误。'];
        renderSingleError(m[0], m[1], (r.data && (r.data.detail || r.data.error)) || ('HTTP ' + r.res.status));
        setStatus('error', m[0]);
        return;
      }

      const meta = {
        kind: pf ? 'platform' : 'whois', host: r.data.server, via: r.via || 'proxy',
        elapsed: r.data.elapsed || r.elapsed, bytes: r.data.bytes || (r.data.raw || '').length,
        raw: r.data.raw, url: pf ? pf.url : 'whois://' + r.data.server
      };
      const w = LIB.parseWhois(r.data.raw);
      if (w.notFound) {
        renderNotFound(parsed, meta, true);
        remember(parsed.domain);
        return;
      }
      const doc = API.docFromWhois(parsed.domain, w, r.data.server);
      const pd = (r.data.data && (r.data.data.domain || r.data.data)) || {};
      const permanent = !!(pd.is_permanent || pd.permanent);
      let notice = '';
      if (pf) {
        const url = safeUrl(pf.url || r.data.providerUrl);
        const direct = meta.via === 'direct';
        notice = noticeCard('warn', '这是平台记录，不是注册局记录',
          '注册局只登记到上级域名那层；' + esc(parsed.domain) + ' 的归属由 ' + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener nofollow">' + esc(pf.name) + '</a>' : esc(pf.name)) + ' 自己维护。'
          + (seusMode ? '这个后缀是 ' + esc(pf.name) + ' 的「自带域名接入」（BYOS）后缀。' : '这个后缀是 ' + esc(pf.name) + ' 自己切的命名空间。')
          + ' 本次记录' + (direct ? '由你的浏览器直连平台取回（共享边缘 IP 被限流时的兜底路径）' : '经本站 Worker 代理取回') + '。',
          '');
      }
      renderSummary(doc, meta, parsed, { platform: pf, permanent: permanent, withPrice: !pf && !!(mode && mode.withPrice), notice: notice });
      setStatus('ok', pf ? '已取到 ' + pf.name + ' 平台自己的记录（' + (meta.via === 'direct' ? '浏览器直连平台' : '经本站代理') + '）' : '已取到注册局 WHOIS 记录（经本站代理）');
      remember(parsed.domain);
      updateUrl(parsed.domain);
    }

    async function runDomain(raw) {
      if (busy) return;
      const seq = ++lookupSeq;
      const parsed = LIB.normalize(raw);
      if (parsed.error) {
        if (parsed.error === 'ip') {
          const ipRaw = String(raw || '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
          runIp(ipRaw);
          return;
        }
        const msg = parsed.error === 'short' ? '至少要有两段，比如 example.com' : parsed.error === 'empty' ? '请输入域名' : '域名格式不合法';
        setStatus('error', msg);
        return;
      }

      setBusy(true, '查询中…');
      setStatus('busy', '正在解析并查询 ' + parsed.domain + '…');
      showLoading('正在查询 ' + parsed.domain + '…', 'RDAP 直连注册局 · 失败自动切换本站代理');
      priceState = null;

      const pfm = LIB.platformOf(parsed.domain);
      if (pfm) {
        setBusy(false);
        runWhois(parsed, { kind: 'platform', info: pfm.info, suffix: pfm.suffix });
        return;
      }

      let seusSuf = API.seusOf(parsed.domain);
      if (!seusSuf) {
        try { await API.loadSeusPlatforms(); } catch (e) { /* no directory */ }
        seusSuf = API.seusOf(parsed.domain);
      }
      if (seq !== lookupSeq) return;
      if (seusSuf) {
        setBusy(false);
        runWhois(parsed, { kind: 'platform', info: API.SEUS_INFO, suffix: seusSuf, platform: 'seus' });
        return;
      }

      const tp = LIB.thirdPartyOf(parsed.domain);
      if (tp) {
        setBusy(false);
        renderThirdParty(parsed, tp);
        remember(parsed.domain);
        updateUrl(parsed.domain);
        return;
      }

      const endpoint = API.endpointFor(parsed.tld);
      const whoisHost = API.SUFFIX_WHOIS[parsed.tld] || API.WHOIS_TLD[parsed.tld];
      const bareTld = tldOfDomain(parsed.domain);
      if (!endpoint && !whoisHost) {
        setBusy(false);
        const known = API.KNOWN_TLDS.length && (API.KNOWN_TLDS.indexOf(bareTld) > -1 || API.KNOWN_TLDS.indexOf(parsed.tld) > -1);
        if (known) {
          renderSingleError('该后缀没有 RDAP 端点，也没有可用的 WHOIS', '.' + esc(bareTld) + ' 在 IANA / 公共后缀列表里存在，但注册局没有公开机器可读的查询接口（或只有网页查询表单）。本站如实说明，不把空结果伪装成「未注册」。');
        } else {
          renderSingleError('未知后缀 .' + esc(bareTld), '这个后缀不在 IANA RDAP 与公共后缀列表登记的 1322 个后缀里，可能是拼写错误，或者根本不是域名后缀。');
        }
        setStatus('error', known ? '该后缀没有公开查询接口' : '未知后缀 .' + bareTld);
        return;
      }

      loadPrice(parsed);
      if (!endpoint && whoisHost) {
        setBusy(false);
        runWhois(parsed, { withPrice: true });
        return;
      }

      let result = null;
      let failure = null;
      try {
        result = await API.fetchDirect(endpoint, parsed.domain);
        if (!result.res.ok && result.res.status !== 404 && result.res.status !== 429) {
          const proxy = await API.fetchProxy(parsed.domain);
          if (proxy.res.ok || proxy.res.status === 404) result = proxy;
        }
      } catch (e) {
        failure = e;
        try { result = await API.fetchProxy(parsed.domain); } catch (e2) { failure = e2; result = null; }
      }
      if (seq !== lookupSeq) return;
      setBusy(false);

      if (!result) {
        const msg = String((failure && failure.message) || '');
        renderSingleError(/timeout|timed out/i.test(msg) ? '注册局 RDAP 响应超时' : '连不上注册局 RDAP 端点',
          '浏览器直连注册局失败，本站代理也没能取回数据。请稍后再试，或确认域名拼写。', msg);
        setStatus('error', 'RDAP 查询失败');
        return;
      }

      const res = result.res;
      const text = result.text;
      const metaBase = { kind: 'rdap', via: result.via, url: result.url, elapsed: result.elapsed, bytes: text.length, raw: text };

      if (res.status === 404) {
        priceState = null;
        renderNotFound(parsed, metaBase, false);
        remember(parsed.domain);
        updateUrl(parsed.domain);
        return;
      }
      if (res.status === 429) {
        renderSingleError('注册局接口限流', '注册局或本站代理返回 HTTP 429，请稍等一会儿再查。');
        setStatus('error', '请求过于频繁（429）');
        return;
      }
      if (!res.ok) {
        renderSingleError('RDAP 查询失败（HTTP ' + res.status + '）', '注册局返回了非成功状态。', text ? text.slice(0, 180) : '');
        setStatus('error', 'RDAP HTTP ' + res.status);
        return;
      }
      if (!API.looksLikeRDAP(text)) {
        renderSingleError('RDAP 返回的内容不是有效 JSON', '对端可能返回了网页或拦截页，已停止解析。', text ? text.slice(0, 180) : '');
        setStatus('error', 'RDAP 响应格式异常');
        return;
      }
      let doc;
      try { doc = JSON.parse(text); } catch (e) {
        renderSingleError('RDAP JSON 解析失败', '注册局返回的 JSON 无法解析，可能被截断。');
        setStatus('error', 'RDAP JSON 解析失败');
        return;
      }
      if (doc && doc.errorCode && !doc.ldhName) {
        renderNotFound(parsed, metaBase, false);
        remember(parsed.domain);
        updateUrl(parsed.domain);
        return;
      }
      renderSummary(doc, metaBase, parsed, { withPrice: true });
      setStatus('ok', '查询完成：' + (result.via === 'proxy' ? '经本站代理取回注册局 RDAP' : '浏览器直连注册局 RDAP'));
      remember(parsed.domain);
      updateUrl(parsed.domain);
    }

    async function runIp(raw) {
      if (busy) return;
      const seq = ++lookupSeq;
      setBusy(true, '查询 IP…');
      setStatus('busy', '正在通过 rdap.org 查询 ' + raw + ' 的 RDAP 记录…');
      showLoading('正在查询 IP ' + raw + '…', '走 rdap.org 聚合的 RDAP 记录（当前页为 IP 查询兜底）');
      priceState = null;
      const t0 = performance.now();
      let res = null, text = '';
      try {
        res = await fetch('https://rdap.org/ip/' + encodeURIComponent(raw), {
          headers: { accept: 'application/rdap+json, application/json' },
          signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined
        });
        text = await res.text();
      } catch (e) {
        if (seq !== lookupSeq) return;
        setBusy(false);
        renderSingleError('IP RDAP 查询失败', '浏览器直连 rdap.org 失败，可能是网络不可达或跨域受限。', String((e && e.message) || e));
        setStatus('error', 'IP RDAP 查询失败');
        return;
      }
      if (seq !== lookupSeq) return;
      setBusy(false);
      const meta = { kind: 'rdap', via: 'direct', url: 'https://rdap.org', host: 'rdap.org', elapsed: Math.round(performance.now() - t0), bytes: text.length, raw: text, isIp: true };
      if (res.status === 404) {
        renderNotFound({ domain: raw }, meta, false);
        return;
      }
      if (!res.ok) {
        renderSingleError('IP RDAP 查询失败（HTTP ' + res.status + '）', 'rdap.org 返回了非成功状态。', text.slice(0, 180));
        setStatus('error', 'IP RDAP HTTP ' + res.status);
        return;
      }
      let doc;
      try { doc = JSON.parse(text); } catch (e) {
        renderSingleError('IP RDAP 返回无法解析', '对端返回的不是有效 JSON。', text.slice(0, 180));
        setStatus('error', 'IP RDAP 响应格式异常');
        return;
      }
      if (doc && doc.errorCode && !doc.handle) {
        renderNotFound({ domain: raw }, meta, false);
        return;
      }
      renderSummary(doc, meta, { domain: raw, tld: '', isIp: true }, { isIp: true });
      setStatus('ok', '已取回 IP 的 RDAP 记录（rdap.org）');
      updateUrl(raw);
    }

    function updateUrl(value) {
      try {
        const u = new URL(location.href);
        if (u.searchParams.get('q') && !u.searchParams.get('d')) u.searchParams.set('q', value);
        else u.searchParams.set('d', value);
        history.replaceState(null, '', u.toString());
      } catch (e) { /* ignore */ }
    }

    /* ── bulk compare ── */
    function batchParseList(text) {
      const seen = {};
      const list = [];
      const skipped = { invalid: 0, dup: 0, tooMany: 0 };
      String(text || '').split(/[\r\n,;]+/).forEach(function (line) {
        if (!line.trim()) return;
        const p = LIB.normalize(line);
        if (!p.domain) { skipped.invalid++; return; }
        if (seen[p.domain]) { skipped.dup++; return; }
        seen[p.domain] = true;
        list.push(p.domain);
      });
      return { list: list, skipped: skipped };
    }

    function sumFromDoc(doc) {
      const ev = LIB.eventMap(doc);
      const statuses = LIB.statusList(doc);
      const ents = LIB.entitiesByRole(doc);
      const reg = ents.registrar || {};
      return { registrar: reg.fn || null, expires: ev['expiration'] || null, status: statuses };
    }

    function batchSetStatus(kind, text) {
      el.batchStatus.className = 'domain-batch-status' + (kind ? ' is-' + kind : '');
      el.batchStatus.textContent = text;
    }

    function batchRowHtml(r) {
      const left = r.state === 'ok' && r.expires ? Math.floor((r.expires - Date.now()) / DAY) : null;
      const leftHtml = left == null ? '—'
        : left < 0 ? '<span class="is-dead">已过期</span>'
          : left < 30 ? '<span class="is-warn">' + left + ' 天</span>'
            : left + ' 天';
      const stTxt = r.state === 'ok'
        ? ((r.status || []).slice(0, 2).join(' · ') || '—')
        : r.state === 'rate' ? '被限流'
          : r.state === 'notfound' ? '未找到*'
            : r.state === 'third' ? '第三方平台'
              : r.state === 'pending' ? '查询中…'
                : '查询失败';
      const cls = r.state === 'ok' ? 'is-ok' : (r.state === 'notfound' || r.state === 'third') ? 'is-warn' : r.state === 'pending' ? 'is-muted' : 'is-danger';
      return '<tr>'
        + '<td class="domain-batch-dom">' + esc(r.domain) + '</td>'
        + '<td>' + esc(r.source || '—') + '</td>'
        + '<td>' + esc(r.registrar || '—') + '</td>'
        + '<td>' + esc(r.expires ? fmtDate(r.expires) : (r.permanent ? '永久' : '—')) + '</td>'
        + '<td>' + leftHtml + '</td>'
        + '<td><span class="domain-badge ' + cls + '">' + esc(stTxt) + '</span></td>'
        + '</tr>';
    }

    function paintBatch() {
      el.batchBody.innerHTML = batchRows.map(batchRowHtml).join('');
      el.batchWrap.hidden = batchRows.length === 0;
      el.batchCsv.hidden = batchRows.length === 0;
    }

    async function batchLookupOne(domain) {
      const pfm = LIB.platformOf(domain);
      const seusSuf = API.seusOf(domain);
      const p = LIB.normalize(domain);
      const tp = LIB.thirdPartyOf(domain);
      if (tp) return { domain: domain, source: (tp.info && tp.info.name) || '', registrar: null, expires: null, status: null, state: 'third' };

      if (pfm || seusSuf) {
        const extra = seusSuf ? '&platform=seus&suffix=' + encodeURIComponent(seusSuf) : '';
        let r = null;
        try { r = await API.fetchWhois(domain, extra); } catch (e) { r = null; }
        const provider = r && r.data && r.data.provider || (pfm ? pfm.info.name : 'SEUS');
        if (!r || !r.data) return { domain: domain, source: provider, registrar: null, expires: null, status: null, state: 'error' };
        if (r.data.code === 'PLATFORM_RATE_LIMITED' || r.data.code === 'RATE_LIMITED') return { domain: domain, source: provider, registrar: null, expires: null, status: null, state: 'rate' };
        if (!r.data.ok) return { domain: domain, source: provider, registrar: null, expires: null, status: null, state: 'notfound' };
        const w = LIB.parseWhois(r.data.raw || '');
        if (w.notFound) return { domain: domain, source: provider, registrar: null, expires: null, status: null, state: 'notfound' };
        const doc = API.docFromWhois(domain, w, r.data.server || 'platform');
        const s = sumFromDoc(doc);
        const pd = (r.data.data && (r.data.data.domain || r.data.data)) || {};
        const permanent = !!(pd.is_permanent || pd.permanent);
        return { domain: domain, source: provider, registrar: s.registrar, expires: s.expires, status: s.status, state: 'ok', permanent: permanent };
      }

      const endpoint = API.endpointFor(p.tld);
      const whoisHost = API.SUFFIX_WHOIS[p.tld] || API.WHOIS_TLD[p.tld];
      if (!endpoint && !whoisHost) return { domain: domain, source: '—', registrar: null, expires: null, status: null, state: 'error' };

      if (endpoint) {
        let result = null;
        try {
          result = await API.fetchDirect(endpoint, domain);
          if (!result.res.ok && result.res.status !== 404 && result.res.status !== 429) result = await API.fetchProxy(domain);
        } catch (e) {
          try { result = await API.fetchProxy(domain); } catch (e2) { result = null; }
        }
        if (!result) return { domain: domain, source: 'RDAP', registrar: null, expires: null, status: null, state: 'error' };
        if (result.res.status === 429) return { domain: domain, source: 'RDAP', registrar: null, expires: null, status: null, state: 'rate' };
        if (result.res.status === 404) return { domain: domain, source: 'RDAP', registrar: null, expires: null, status: null, state: 'notfound' };
        if (!result.res.ok) return { domain: domain, source: 'RDAP', registrar: null, expires: null, status: null, state: 'error' };
        try {
          const doc = JSON.parse(result.text);
          if (doc && doc.errorCode && !doc.ldhName) return { domain: domain, source: 'RDAP', registrar: null, expires: null, status: null, state: 'notfound' };
          const s = sumFromDoc(doc);
          return { domain: domain, source: 'RDAP', registrar: s.registrar, expires: s.expires, status: s.status, state: 'ok' };
        } catch (e) { return { domain: domain, source: 'RDAP', registrar: null, expires: null, status: null, state: 'error' }; }
      }

      let r = null;
      try { r = await API.fetchWhois(domain, ''); } catch (e) { r = null; }
      if (!r || !r.data) return { domain: domain, source: 'WHOIS', registrar: null, expires: null, status: null, state: 'error' };
      if (r.data.code === 'RATE_LIMITED') return { domain: domain, source: 'WHOIS', registrar: null, expires: null, status: null, state: 'rate' };
      if (!r.data.ok) return { domain: domain, source: 'WHOIS', registrar: null, expires: null, status: null, state: 'error' };
      const w = LIB.parseWhois(r.data.raw || '');
      if (w.notFound) return { domain: domain, source: 'WHOIS', registrar: null, expires: null, status: null, state: 'notfound' };
      const doc = API.docFromWhois(domain, w, r.data.server);
      const s = sumFromDoc(doc);
      return { domain: domain, source: 'WHOIS', registrar: s.registrar, expires: s.expires, status: s.status, state: 'ok' };
    }

    async function runBatch() {
      if (batchBusy) return;
      const parsed = batchParseList(el.batchInput.value);
      if (!parsed.list.length) { batchSetStatus('error', '没有可查询的域名：每行一个，例如 example.com'); return; }
      let list = parsed.list;
      const notices = [];
      if (parsed.skipped.invalid) notices.push('忽略 ' + parsed.skipped.invalid + ' 条不合法输入');
      if (parsed.skipped.dup) notices.push('去重 ' + parsed.skipped.dup + ' 条');
      if (list.length > BATCH_MAX) {
        notices.push('单批最多 ' + BATCH_MAX + ' 个，多余的已忽略');
        list = list.slice(0, BATCH_MAX);
      }
      try { await API.loadSeusPlatforms(); } catch (e) { /* no directory */ }
      const isPlatform = function (d) { return !!(LIB.platformOf(d) || API.seusOf(d)); };
      if (list.filter(isPlatform).length > BATCH_PLATFORM_CAP) {
        let kept = 0;
        list = list.filter(function (d) {
          if (!isPlatform(d)) return true;
          kept++;
          return kept <= BATCH_PLATFORM_CAP;
        });
        notices.push('平台后缀每批最多 ' + BATCH_PLATFORM_CAP + ' 个，多余的已跳过');
      }

      batchBusy = true;
      el.batchGo.disabled = true;
      batchRows = list.map(function (d) { return { domain: d, source: '…', registrar: null, expires: null, status: null, state: 'pending' }; });
      batchSetStatus('busy', '正在查询 0 / ' + list.length + '…');
      paintBatch();

      let done = 0;
      const results = new Array(list.length);
      let idx = 0;
      async function worker() {
        while (idx < list.length) {
          const i = idx++;
          results[i] = await batchLookupOne(list[i]);
          done++;
          batchRows = results.map(function (r, j) { return r || batchRows[j]; });
          paintBatch();
          batchSetStatus('busy', '正在查询 ' + done + ' / ' + list.length + '…');
        }
      }
      const workers = [];
      for (let w = 0; w < Math.min(BATCH_CONCURRENCY, list.length); w++) workers.push(worker());
      await Promise.all(workers);
      batchBusy = false;
      el.batchGo.disabled = false;
      batchSetStatus('ok', '批量完成：共 ' + list.length + ' 个' + (notices.length ? '（' + notices.join('；') + '）' : ''));
    }

    function batchExportCsv() {
      if (!batchRows.length) return;
      const lines = ['domain,source,registrar,expires,days_left,state'];
      batchRows.forEach(function (r) {
        const left = r.state === 'ok' && r.expires ? Math.floor((r.expires - Date.now()) / DAY) : '';
        const st = r.state === 'ok' ? ((r.status || []).join(' ')) : (r.state === 'notfound' ? 'not_found' : r.state);
        const cell = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
        lines.push([cell(r.domain), cell(r.source), cell(r.registrar || ''), cell(r.expires ? r.expires.toISOString().slice(0, 10) : (r.permanent ? 'permanent' : '')), cell(left), cell(st)].join(','));
      });
      const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'domain-compare.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
    }

    /* ── events ── */
    el.form.addEventListener('submit', function (e) {
      e.preventDefault();
      runDomain(el.input.value);
    });
    el.quick.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-domain]');
      if (!btn) return;
      el.input.value = btn.getAttribute('data-domain');
      runDomain(el.input.value);
    });
    el.recent.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-domain]');
      if (!btn) return;
      el.input.value = btn.getAttribute('data-domain');
      runDomain(el.input.value);
    });
    el.batchToggle.addEventListener('click', function () {
      const open = el.batch.hidden;
      el.batch.hidden = !open;
      el.batchToggle.setAttribute('aria-expanded', String(open));
      el.batchToggle.textContent = open ? '收起批量' : '批量对比';
      if (open) el.batchInput.focus();
    });
    el.batchGo.addEventListener('click', runBatch);
    el.batchCsv.addEventListener('click', batchExportCsv);

    paintRecent();

    // deep links: ?d= / ?q= — comma/newline values open bulk mode
    const usp = new URLSearchParams(location.search);
    const deep = usp.get('d') || usp.get('q');
    if (deep) {
      if (/[,\n;]/.test(deep)) {
        el.batch.hidden = false;
        el.batchToggle.setAttribute('aria-expanded', 'true');
        el.batchToggle.textContent = '收起批量';
        el.batchInput.value = deep;
        runBatch();
      } else {
        el.input.value = deep;
        runDomain(deep);
      }
    }

    return function cleanup() { /* listeners are scoped to nodes removed with root */ };
  };
})();