/* cfi.ccwu.cc — v3.9.0 Daily Box upgrades & additions
   picker  : upgraded with optional `选项 | 权重` weighted drawing and TXT / CSV export
   groupgen: random team / group generator with weight balancing and TXT / CSV / JSON export */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  function cryptoFloat() {
    const b = new Uint32Array(1);
    crypto.getRandomValues(b);
    return b[0] / 4294967296;
  }
  function cryptoInt(max) {
    if (max <= 0) return 0;
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    let v;
    do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= limit);
    return v % max;
  }
  function secureShuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = cryptoInt(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function parseWeightedLines(text) {
    return String(text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean).map((line) => {
      const m = line.match(/^(.*?)\s*[|｜]\s*([0-9]+(?:\.[0-9]+)?)$/);
      if (m && m[1].trim() && Number(m[2]) > 0 && Number.isFinite(Number(m[2]))) return { label: m[1].trim(), weight: Math.min(1000000, Number(m[2])) };
      return { label: line, weight: 1 };
    });
  }
  function csvCell(v) { const s = String(v == null ? '' : v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function nowLabel() { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); }

  /* ======================================================================
     picker — 帮我选一个（支持权重 + 导出）
     ====================================================================== */
  BT.picker = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="field">
          <label class="field-label" for="pkIn">候选列表 <span>每行一个选项，自动忽略空行；可写「选项 | 权重」，例如 火锅 | 3</span></label>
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
          <button class="btn btn-ghost btn-sm" type="button" id="pkExportTxt">导出 TXT</button>
          <button class="btn btn-ghost btn-sm" type="button" id="pkExportCsv">导出 CSV</button>
          <button class="btn btn-ghost btn-sm" type="button" id="pkResetStat">重置抽取统计</button>
        </div>
        <div class="picker-stage" id="pkStage"><div class="picker-idle">准备好了吗？点击「帮我选一个」</div></div>
        <div class="stat-tiles" id="pkStats"></div>
        <div class="result-box" id="pkOrderBox" hidden><div class="result-head"><span class="result-title">完整随机排序</span><span class="hint" id="pkOrderHint"></span></div><ol class="picker-order" id="pkOrder"></ol></div>
        <p class="hint">默认每个候选概率相等，使用 <code>crypto.getRandomValues</code> 的 Fisher–Yates 洗牌。写「选项 | 权重」后按权重抽取（权重 3 的选项被抽中的概率是权重 1 的 3 倍）；不重复抽取时按加权无放回抽样。完整随机排序在有权重时也是加权顺序。所有计算在本机完成。</p>
      </div>`;
    const input = $('#pkIn', root), stage = $('#pkStage', root), stats = $('#pkStats', root), orderBox = $('#pkOrderBox', root), orderEl = $('#pkOrder', root), orderHint = $('#pkOrderHint', root);
    let lastText = '', lastPool = [], lastOrder = [], pickedCount = {}, history = [], busy = false;
    function options() { return parseWeightedLines(input.value); }
    function pickWeighted(pool) {
      let total = 0; pool.forEach((o) => { total += o.weight; });
      if (total <= 0) return 0;
      let r = cryptoFloat() * total;
      for (let i = 0; i < pool.length; i++) { r -= pool[i].weight; if (r < 0) return i; }
      return pool.length - 1;
    }
    function weightedShuffle(pool) {
      const rest = pool.slice(), out = [];
      while (rest.length) { out.push(rest.splice(pickWeighted(rest), 1)[0]); }
      return out;
    }
    function weightedRandomLabel(pool) { return pool[pickWeighted(pool)].label; }
    function run() {
      const opts = options();
      if (!opts.length) { ctx.toast('至少输入一个候选项'); input.focus(); return; }
      if (busy) return; busy = true;
      const n = Math.max(1, Math.min(50, parseInt($('#pkCount', root).value, 10) || 1));
      const unique = $('#pkUnique', root).checked;
      const wantOrder = $('#pkShuffle', root).checked;
      const totalWeight = opts.reduce((s, o) => s + o.weight, 0);
      const weighted = opts.some((o) => Math.abs(o.weight - 1) > 1e-9);
      let pool;
      if (unique) pool = weightedShuffle(opts).slice(0, Math.min(n, opts.length));
      else { pool = []; for (let i = 0; i < n; i++) pool.push(opts[pickWeighted(opts)]); }
      stage.innerHTML = '<div class="picker-rolling">抽取中…</div>';
      let ticks = 0;
      const roll = setInterval(() => {
        if (!document.body.contains(root)) { clearInterval(roll); busy = false; return; }
        stage.innerHTML = `<div class="picker-rolling">${esc(weightedRandomLabel(opts))}</div>`;
        if (++ticks >= 9) {
          clearInterval(roll); busy = false;
          stage.innerHTML = `<div class="picker-winners">${pool.map((p, i) => `<div class="picker-win${pool.length === 1 ? ' is-main' : ''}"><span class="picker-win-no">${pool.length > 1 ? '#' + (i + 1) : 'WINNER'}</span><strong>${esc(p.label)}</strong>${weighted ? `<span class="hint">权重 ${p.weight}</span>` : ''}</div>`).join('')}</div>`;
          pool.forEach((p) => { pickedCount[p.label] = (pickedCount[p.label] || 0) + 1; });
          lastPool = pool.slice();
          const labels = pool.map((p) => p.label);
          lastText = labels.join(' · ');
          history.unshift({ time: nowLabel(), results: pool.map((p) => ({ label: p.label, weight: p.weight })), order: [] });
          if (history.length > 30) history.pop();
          const uniqueCount = Object.keys(pickedCount).length;
          const top = Object.keys(pickedCount).sort((a, b) => pickedCount[b] - pickedCount[a])[0];
          stats.innerHTML = K.statTiles([
            ['候选数量', String(opts.length) + ' 项', weighted ? '总权重 ' + Number(totalWeight.toFixed(3)) : '每个选项权重相同'],
            ['本次抽取', String(pool.length), unique ? '不重复抽取' : '可重复抽取'],
            ['累计次数', String(Object.values(pickedCount).reduce((a, b) => a + b, 0)), '本次会话 · 已出现 ' + uniqueCount + ' 个选项'],
            ['最高频', top ? top : '—', top ? '被抽中 ' + pickedCount[top] + ' 次' : '暂无'],
          ], 0);
          if (wantOrder) {
            const order = weighted ? weightedShuffle(opts) : secureShuffle(opts);
            lastOrder = order.map((o) => o.label);
            orderBox.hidden = false;
            orderHint.textContent = weighted ? '加权随机顺序' : '等概率随机顺序';
            orderEl.innerHTML = order.map((o) => `<li>${esc(o.label)}${weighted ? ` <span class="hint">权重 ${o.weight}</span>` : ''}</li>`).join('');
            if (history[0]) history[0].order = lastOrder.slice();
          } else { lastOrder = []; orderBox.hidden = true; orderEl.innerHTML = ''; orderHint.textContent = ''; }
        }
      }, 55);
    }
    function exportTxt() {
      if (!lastPool.length) { ctx.toast('还没有抽取结果，先抽一次吧'); return; }
      const opts = options();
      const weighted = opts.some((o) => Math.abs(o.weight - 1) > 1e-9);
      const totalDraws = Object.values(pickedCount).reduce((a, b) => a + b, 0);
      const lines = [
        'cfi.ccwu.cc · 帮我选一个', '导出时间：' + nowLabel(), '',
        '本次结果：' + lastPool.map((p) => p.label + (weighted ? '（权重 ' + p.weight + '）' : '')).join('、'),
      ];
      if (lastOrder.length) lines.push('完整随机排序：' + lastOrder.join(' → '));
      lines.push('', '候选数：' + opts.length + (weighted ? '（总权重 ' + opts.reduce((s, o) => s + o.weight, 0) + '）' : ''), '本次会话累计抽取：' + totalDraws + ' 次');
      Object.keys(pickedCount).sort((a, b) => pickedCount[b] - pickedCount[a]).forEach((k) => lines.push('  ' + k + '：' + pickedCount[k] + ' 次'));
      K.downloadBlob('pick-result-' + Date.now() + '.txt', new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' }));
      ctx.toast('TXT 已导出');
    }
    function exportCsv() {
      if (!history.length) { ctx.toast('还没有抽取记录，先抽一次吧'); return; }
      const rows = [['时间', '抽中结果', '完整随机排序']];
      history.slice().reverse().forEach((h) => { rows.push([h.time, h.results.map((r) => r.label).join(' / '), (h.order || []).join(' > ')]); });
      const csv = '\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
      K.downloadBlob('pick-history-' + Date.now() + '.csv', new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      ctx.toast('CSV 已导出（最近 ' + history.length + ' 次）');
    }
    $('#pkRun', root).addEventListener('click', run);
    $('#pkCopy', root).addEventListener('click', () => ctx.copy(lastText || '还没有抽取结果', lastText ? '抽取结果已复制' : '还没有可复制的结果'));
    $('#pkExportTxt', root).addEventListener('click', exportTxt);
    $('#pkExportCsv', root).addEventListener('click', exportCsv);
    $('#pkResetStat', root).addEventListener('click', () => { pickedCount = {}; history = []; lastText = ''; lastPool = []; lastOrder = []; stats.innerHTML = ''; stage.innerHTML = '<div class="picker-idle">统计已重置，点击「帮我选一个」重新开始</div>'; orderBox.hidden = true; ctx.toast('抽取统计已重置'); });
  };

  /* ======================================================================
     groupgen — 随机抽签 / 分组器（带权重与导出）
     ====================================================================== */
  const GG_SAMPLE = ['小林 | 3', '小周 | 2', '小陈 | 1', '小吴 | 2', '小郑 | 1', '小冯 | 1', '小许 | 3', '小何 | 1'].join('\n');

  BT.groupgen = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="field">
          <div class="panel-row"><label class="field-label" for="ggIn">参与者名单 <span>每行一人；可写「姓名 | 权重」（权重越高，越能平衡到各组总权重）</span></label><button class="btn btn-ghost btn-xs" type="button" id="ggSample">载入示例</button></div>
          <textarea class="textarea textarea-mono" id="ggIn" style="min-height:150px" spellcheck="false">${esc(GG_SAMPLE)}</textarea>
        </div>
        <div class="v39-toolbar">
          <div class="seg" id="ggMode" role="group" aria-label="分组方式"><button type="button" data-mode="groups" class="is-active">按组数</button><button type="button" data-mode="size">按每组人数</button></div>
          <div class="field v39-mini-field"><label class="field-label" for="ggVal" id="ggValLabel">分成几组</label><input class="input input-sm input-num" id="ggVal" type="number" min="1" step="1" value="3"></div>
          <label class="switch" for="ggBalance"><input type="checkbox" id="ggBalance" checked><span class="switch-track" aria-hidden="true"></span><span>按权重均衡各组总权重</span></label>
          <button class="btn btn-primary btn-sm" type="button" id="ggRun">随机分组</button>
        </div>
        <div class="alert alert-error" id="ggError" hidden></div>
        <div class="stat-tiles" id="ggStats" hidden></div>
        <div id="ggOut" class="v39-group-grid"></div>
        <div class="panel-actions">
          <button class="btn btn-outline btn-sm" type="button" id="ggCopy">复制分组结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="ggTxt">导出 TXT</button>
          <button class="btn btn-ghost btn-sm" type="button" id="ggCsv">导出 CSV</button>
          <button class="btn btn-ghost btn-sm" type="button" id="ggJson">导出 JSON</button>
        </div>
        <p class="panel-note"><strong>规则：</strong>按组数分组时各组人数尽量相差不超过 1 人；按每组人数分组时最后一组可能少人。开启「按权重均衡」后，先按权重从高到低（同权重随机）分配，每次把当前成员放入人数未满且总权重最轻的组，使各组权重尽量接近；关闭后仅做等概率随机分组（权重仅随成员显示）。随机数来自 <code>crypto.getRandomValues</code>，全部在浏览器本机完成，适合班级分组、团建抽签、值日排班、桌游分队等。</p>
      </div>`;
    const errEl = $('#ggError', root), statsEl = $('#ggStats', root), outEl = $('#ggOut', root), inEl = $('#ggIn', root), valEl = $('#ggVal', root), labelEl = $('#ggValLabel', root);
    let mode = 'groups', groups = [], participants = [], lastText = '';
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    function run() {
      showErr('');
      participants = parseWeightedLines(inEl.value);
      if (!participants.length) { showErr('请至少输入一位参与者。'); statsEl.hidden = true; outEl.innerHTML = ''; groups = []; lastText = ''; return; }
      const val = Math.floor(Number(valEl.value));
      if (!Number.isFinite(val) || val < 1) { showErr(mode === 'groups' ? '组数需为大于等于 1 的整数。' : '每组人数需为大于等于 1 的整数。'); statsEl.hidden = true; outEl.innerHTML = ''; groups = []; lastText = ''; return; }
      const n = participants.length;
      let groupCount, sizes = [];
      if (mode === 'groups') {
        if (val > n) { showErr('组数（' + val + '）不能超过参与人数（' + n + '）。'); statsEl.hidden = true; outEl.innerHTML = ''; groups = []; lastText = ''; return; }
        groupCount = val;
        const base = Math.floor(n / groupCount), extra = n % groupCount;
        for (let g = 0; g < groupCount; g++) sizes.push(base + (g < extra ? 1 : 0));
      } else {
        groupCount = Math.ceil(n / val);
        let left = n;
        for (let g = 0; g < groupCount; g++) { const take = Math.min(val, left); sizes.push(take); left -= take; }
      }
      const balance = $('#ggBalance', root).checked;
      const bucket = Array.from({ length: groupCount }, () => ({ members: [], weight: 0 }));
      if (!balance) {
        let idx = 0;
        secureShuffle(participants).forEach((p) => {
          while (idx < groupCount && bucket[idx].members.length >= sizes[idx]) idx++;
          if (idx >= groupCount) idx = groupCount - 1;
          bucket[idx].members.push(p); bucket[idx].weight += p.weight;
        });
      } else {
        const items = participants.map((p, i) => ({ label: p.label, weight: p.weight, rnd: cryptoFloat(), i: i }));
        items.sort((a, b) => (b.weight - a.weight) || (a.rnd - b.rnd));
        items.forEach((it) => {
          let best = -1, bestKey = Infinity;
          for (let g = 0; g < groupCount; g++) {
            if (bucket[g].members.length >= sizes[g]) continue;
            // 主排序：总权重低优先；同权重：人数少优先；再同：随机打分
            const key = bucket[g].weight * 10000 + bucket[g].members.length * 100 + cryptoFloat() * 50;
            if (key < bestKey) { bestKey = key; best = g; }
          }
          if (best < 0) best = 0;
          bucket[best].members.push(it); bucket[best].weight += it.weight;
        });
      }
      groups = bucket.map((b, i) => ({ name: '第 ' + (i + 1) + ' 组', members: secureShuffle(b.members).map((m) => ({ label: m.label, weight: m.weight })), weight: Number(b.weight.toFixed(6)) }));
      const anyWeighted = participants.some((p) => Math.abs(p.weight - 1) > 1e-9);
      const totalW = participants.reduce((s, p) => s + p.weight, 0);
      const ws = groups.map((g) => g.weight);
      const maxW = Math.max.apply(null, ws), minW = Math.min.apply(null, ws);
      const spread = maxW - minW;
      statsEl.hidden = false;
      statsEl.innerHTML = K.statTiles([
        ['参与人数', String(n), anyWeighted ? '总权重 ' + Number(totalW.toFixed(3)) : '每人均等权重'],
        ['分组结果', groups.length + ' 组', '人数：' + sizes.join(' / ')],
        ['各组权重', balance ? '极差 ' + Number(spread.toFixed(3)) : '未均衡', '最重 ' + Number(maxW.toFixed(3)) + ' / 最轻 ' + Number(minW.toFixed(3))],
        ['随机源', '浏览器加密随机', balance ? '权重均衡模式' : '纯随机模式'],
      ], 0);
      outEl.innerHTML = groups.map((g) => `<div class="v39-group-card"><div class="v39-group-head"><strong>${esc(g.name)}</strong><span class="v39-badge is-muted">${g.members.length} 人</span>${anyWeighted || balance ? `<span class="v39-badge is-acid">权重 ${Number(g.weight.toFixed(3))}</span>` : ''}</div><div class="v39-group-members">${g.members.map((m) => `<div class="v39-group-member"><strong>${esc(m.label)}</strong>${anyWeighted ? `<span>权重 ${m.weight}</span>` : ''}</div>`).join('')}</div></div>`).join('');
      lastText = groups.map((g) => g.name + '（' + g.members.length + ' 人' + ((anyWeighted || balance) ? '，权重 ' + g.weight : '') + '）：' + g.members.map((m) => m.label).join('、')).join('\n');
      ctx.toast('已随机分为 ' + groups.length + ' 组');
    }
    function requireResult() { if (!groups.length) { ctx.toast('请先点击「随机分组」'); return false; } return true; }
    $('#ggRun', root).addEventListener('click', run);
    $('#ggSample', root).addEventListener('click', () => { mode = 'groups'; outEl.querySelectorAll && root.querySelectorAll('#ggMode button').forEach((b) => b.classList.toggle('is-active', b.dataset.mode === 'groups')); labelEl.textContent = '分成几组'; valEl.value = '3'; inEl.value = GG_SAMPLE; $('#ggBalance', root).checked = true; run(); });
    root.querySelector('#ggMode').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-mode]'); if (!b || b.dataset.mode === mode) return;
      mode = b.dataset.mode;
      root.querySelectorAll('#ggMode button').forEach((x) => x.classList.toggle('is-active', x === b));
      labelEl.textContent = mode === 'groups' ? '分成几组' : '每组人数';
      valEl.value = mode === 'groups' ? '3' : '3';
      if (groups.length) run();
    });
    inEl.addEventListener('input', K.debounce(() => { if (groups.length) run(); }, 350));
    valEl.addEventListener('input', K.debounce(() => { if (groups.length) run(); }, 250));
    $('#ggBalance', root).addEventListener('change', () => { if (groups.length) run(); });
    $('#ggCopy', root).addEventListener('click', () => { if (!requireResult()) return; ctx.copy(lastText, '分组结果已复制'); });
    $('#ggTxt', root).addEventListener('click', () => {
      if (!requireResult()) return;
      const lines = ['cfi.ccwu.cc · 随机分组结果', '导出时间：' + nowLabel(), '模式：' + (mode === 'groups' ? '按组数' : '按每组人数') + ' · 权重均衡：' + ($('#ggBalance', root).checked ? '开启' : '关闭'), ''];
      groups.forEach((g) => {
        lines.push(g.name + '（' + g.members.length + ' 人，总权重 ' + g.weight + '）');
        g.members.forEach((m, i) => lines.push('  ' + (i + 1) + '. ' + m.label + '（权重 ' + m.weight + '）'));
        lines.push('');
      });
      K.downloadBlob('group-result-' + Date.now() + '.txt', new Blob([lines.join('\r\n')], { type: 'text/plain;charset=utf-8' }));
      ctx.toast('TXT 已导出');
    });
    $('#ggCsv', root).addEventListener('click', () => {
      if (!requireResult()) return;
      const rows = [['组名', '组内序号', '成员', '权重', '组人数', '组总权重']];
      groups.forEach((g) => g.members.forEach((m, i) => rows.push([g.name, i + 1, m.label, m.weight, g.members.length, g.weight])));
      const csv = '\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
      K.downloadBlob('group-result-' + Date.now() + '.csv', new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      ctx.toast('CSV 已导出');
    });
    $('#ggJson', root).addEventListener('click', () => {
      if (!requireResult()) return;
      const payload = { site: 'cfi.ccwu.cc', exportedAt: new Date().toISOString(), mode: mode, balanceWeight: $('#ggBalance', root).checked, groups: groups.map((g) => ({ name: g.name, weight: g.weight, members: g.members.map((m) => ({ name: m.label, weight: m.weight })) })) };
      K.downloadBlob('group-result-' + Date.now() + '.json', new Blob([JSON.stringify(payload, null, 2) + '\n'], { type: 'application/json;charset=utf-8' }));
      ctx.toast('JSON 已导出');
    });
    run();
  };
})();