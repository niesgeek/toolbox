/* cfi.ccwu.cc — v3.9.0 Web Box expansion
   csp          : Content-Security-Policy builder + parser + risk audit
   redirtest    : _redirects / Nginx redirect rule tester
   manifestcheck: PWA web app manifest validator */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  /* ======================================================================
     1. csp — CSP 生成器与解析器
     ====================================================================== */
  const CSP_DIRECTIVES = [
    'default-src', 'script-src', 'script-src-elem', 'script-src-attr', 'style-src', 'style-src-elem', 'style-src-attr',
    'img-src', 'font-src', 'connect-src', 'media-src', 'object-src', 'frame-src', 'worker-src', 'manifest-src',
    'frame-ancestors', 'base-uri', 'form-action', 'sandbox', 'upgrade-insecure-requests', 'block-all-mixed-content',
    'require-trusted-types-for', 'report-uri', 'report-to',
  ];
  const CSP_VALUELESS = new Set(['upgrade-insecure-requests', 'block-all-mixed-content']);
  const CSP_PRESETS = {
    static: [
      ['default-src', "'self'"], ['script-src', "'self'"], ['style-src', "'self' 'unsafe-inline'"],
      ['img-src', "'self' data: blob:"], ['font-src', "'self'"], ['connect-src', "'self'"],
      ['object-src', "'none'"], ['base-uri', "'self'"], ['form-action', "'self'"], ['frame-ancestors', "'none'"],
      ['upgrade-insecure-requests', ''],
    ],
    cf: [
      ['default-src', "'self'"], ['script-src', "'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com"],
      ['style-src', "'self' 'unsafe-inline'"], ['img-src', "'self' data: blob:"], ['font-src', "'self'"],
      ['connect-src', "'self' https://cloudflareinsights.com"], ['frame-src', 'https://challenges.cloudflare.com'],
      ['object-src', "'none'"], ['base-uri', "'self'"], ['form-action', "'self'"], ['frame-ancestors', "'none'"],
      ['upgrade-insecure-requests', ''],
    ],
    dev: [
      ['default-src', "'self'"], ['script-src', "'self' 'unsafe-eval'"],
      ['style-src', "'self' 'unsafe-inline'"], ['img-src', "'self' data: blob:"], ['font-src', "'self' data:"],
      ['connect-src', "'self' ws: wss: http://localhost:* http://127.0.0.1:*"], ['object-src', "'none'"],
      ['base-uri', "'self'"], ['frame-ancestors', "'none'"],
    ],
  };
  const CSP_PARSE_SAMPLE = "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.example.com; style-src 'self' 'unsafe-inline'; img-src * data:; object-src 'none'; base-uri 'self'";

  function auditCspMap(map) {
    const out = [];
    const add = (level, title, desc) => out.push({ level: level, title: title, desc: desc });
    const has = (k) => map.has(k);
    const get = (k) => (map.get(k) || []).map((x) => x.toLowerCase());
    const effScript = has('script-src') ? get('script-src') : get('default-src');
    const effStyle = has('style-src') ? get('style-src') : get('default-src');
    if (!has('default-src')) add('medium', '缺少 default-src', '没有兜底策略，未显式列出的资源类型默认不受限制。建议设置 default-src \'self\'。');
    if (effScript.includes("'unsafe-inline'")) add('high', "script-src 含 'unsafe-inline'", '允许内联脚本会大幅削弱 XSS 防护，建议改用 nonce 或 hash。');
    if (effScript.includes("'unsafe-eval'")) add('high', "script-src 含 'unsafe-eval'", '允许 eval / new Function 等动态执行，攻击面更大。');
    if (effScript.includes('*')) add('high', 'script-src 使用通配符 *', '任意来源脚本都可执行，几乎等同于关闭脚本限制。');
    if (effScript.some((t) => t === 'http:' || t === 'https:')) add('medium', 'script-src 允许整个 HTTP(S) 来源', '只应列出实际需要的具体域名，而不是 http: / https:。');
    if (effScript.includes('data:') || effScript.includes('blob:')) add('medium', 'script-src 允许 data: / blob:', '可被注入内容利用执行脚本，现代站点一般不需要。');
    if (effStyle.includes("'unsafe-inline'")) add('low', "style-src 含 'unsafe-inline'", '静态站或内联 style 常见，属于可接受折中；如能改为外部 CSS 或 hash 更严格。');
    const allSources = [];
    map.forEach((vals, name) => vals.forEach((v) => allSources.push([name, String(v).toLowerCase()])));
    if (allSources.some(([n, v]) => v === '*' && ['default-src', 'script-src', 'object-src', 'connect-src', 'frame-src'].includes(n))) add('medium', '存在通配符 * 来源', '检查 default-src / script-src / connect-src 等是否真的需要放开到任意域名。');
    if (allSources.some(([n, v]) => v === 'http:' && ['default-src', 'script-src', 'style-src', 'object-src'].includes(n))) add('medium', '允许明文 http: 来源', '会带来混合内容与中间人注入风险，建议改用 https: 并配合 upgrade-insecure-requests。');
    const obj = has('object-src') ? get('object-src') : get('default-src');
    if (!has('object-src') && obj.join(' ') !== "'none'") add('medium', '未限制 object-src', '建议显式设置 object-src \'none\'，避免 Flash / 插件类向量。');
    if (!has('base-uri')) add('medium', '缺少 base-uri', '建议设置 base-uri \'self\' 或 \'none\'，防止 <base> 标签劫持相对路径。');
    if (!has('frame-ancestors')) add('low', '缺少 frame-ancestors', '不能通过 Header 禁止页面被嵌入 iframe（注意 meta 标签不支持该指令）。');
    if (!has('form-action')) add('low', '缺少 form-action', '未限制表单可提交的目标地址；可按需设置 form-action \'self\'。');
    if (!out.length) add('ok', '未发现明显风险项', '指令覆盖相对完整；仍建议结合实际第三方资源逐项核对。');
    return out;
  }

  function parseCspText(text) {
    let s = String(text || '').trim();
    if (!s) return new Map();
    // meta tag
    const meta = s.match(/<meta[^>]+http-equiv\s*=\s*["']?content-security-policy(?:-report-only)?["']?[^>]*>/i);
    if (meta) {
      const cm = meta[0].match(/content\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i);
      s = cm ? (cm[2] != null ? cm[2] : (cm[3] != null ? cm[3] : (cm[4] || ''))) : '';
    } else {
      s = s.replace(/^\s*content-security-policy(?:-report-only)?\s*:\s*/i, '');
    }
    const map = new Map();
    s.split(';').forEach((part) => {
      const tokens = part.trim().split(/\s+/).filter(Boolean);
      if (!tokens.length) return;
      const name = tokens[0].toLowerCase();
      const vals = tokens.slice(1);
      if (map.has(name)) map.get(name).push.apply(map.get(name), vals); else map.set(name, vals);
    });
    return map;
  }

  function cspMapToString(map) {
    const parts = [];
    map.forEach((vals, name) => {
      if (CSP_VALUELESS.has(name)) parts.push(name);
      else if (vals.length) parts.push(name + ' ' + vals.join(' '));
      else parts.push(name);
    });
    return parts.join('; ');
  }

  BT.csp = function (root, ctx) {
    const directiveOpts = (sel) => CSP_DIRECTIVES.map((d) => `<option value="${d}"${d === sel ? ' selected' : ''}>${d}</option>`).join('');
    root.innerHTML = `
      <div class="panel v39">
        <div class="panel-row">
          <div class="seg" id="cspTabs" role="tablist" aria-label="CSP 工具模式">
            <button class="is-active" type="button" role="tab" data-tab="gen">生成器</button>
            <button type="button" role="tab" data-tab="parse">解析与体检</button>
          </div>
          <span class="hint">拼接、复制并提前发现宽松或缺失的 CSP 指令；全部本地运行</span>
        </div>

        <div id="cspGenPane">
          <div class="v39-toolbar">
            <label class="field-label" for="cspPreset" style="margin:0">快速预设</label>
            <select class="select select-sm" id="cspPreset">
              <option value="static">严格静态站（推荐）</option>
              <option value="cf">静态站 + Cloudflare Turnstile / Insights</option>
              <option value="dev">本地开发调试（较宽松）</option>
            </select>
            <button class="btn btn-outline btn-sm" type="button" id="cspApplyPreset">应用预设</button>
            <button class="btn btn-ghost btn-sm" type="button" id="cspAddRow">＋ 添加指令</button>
            <label class="switch" for="cspReportOnly"><input type="checkbox" id="cspReportOnly"><span class="switch-track" aria-hidden="true"></span><span>Report-Only（只报告不拦截）</span></label>
          </div>
          <div class="v39-csp-rows" id="cspRows"></div>
          <div class="grid-2">
            <div class="field">
              <label class="field-label" for="cspOutHeader">HTTP 响应头 <span>整行可直接放入 Header 配置</span></label>
              <textarea class="textarea textarea-mono" id="cspOutHeader" readonly rows="4"></textarea>
              <div class="panel-actions">
                <button class="btn btn-primary btn-sm" type="button" id="cspCopyHeader">复制响应头</button>
                <button class="btn btn-ghost btn-sm" type="button" id="cspCopyMeta">复制 Meta 标签</button>
                <button class="btn btn-ghost btn-sm" type="button" id="cspReset">重置预设</button>
              </div>
            </div>
            <div class="field">
              <label class="field-label" for="cspOutMeta">HTML &lt;meta&gt; 版本</label>
              <textarea class="textarea textarea-mono" id="cspOutMeta" readonly rows="4"></textarea>
              <p class="hint" id="cspMetaNote"></p>
            </div>
          </div>
          <div class="stat-tiles" id="cspGenStats"></div>
          <div class="result-box">
            <div class="result-head"><span class="result-title">策略体检</span><span class="hint">随输入实时更新</span></div>
            <div id="cspGenAudit"></div>
          </div>
        </div>

        <div id="cspParsePane" hidden>
          <div class="field">
            <label class="field-label" for="cspParseIn">粘贴 CSP <span>支持完整响应头、纯策略字符串或 &lt;meta&gt; 标签</span></label>
            <textarea class="textarea textarea-mono" id="cspParseIn" spellcheck="false">${esc(CSP_PARSE_SAMPLE)}</textarea>
          </div>
          <div class="panel-actions">
            <button class="btn btn-primary" type="button" id="cspParseRun">解析并体检</button>
            <button class="btn btn-ghost btn-sm" type="button" id="cspParseSample">恢复示例</button>
          </div>
          <div class="alert alert-error" id="cspParseError" hidden></div>
          <div class="stat-tiles" id="cspParseStats" hidden></div>
          <div class="grid-2">
            <div class="result-box"><div class="result-head"><span class="result-title">指令拆解</span></div><div id="cspParseTable"></div></div>
            <div class="result-box"><div class="result-head"><span class="result-title">体检结果</span></div><div id="cspParseAudit"></div></div>
          </div>
        </div>
        <p class="panel-note"><strong>注意：</strong><code>frame-ancestors</code>、<code>report-uri</code>、<code>sandbox</code> 等指令在 <code>&lt;meta&gt;</code> 中无效，必须通过 HTTP 响应头下发；CSP 需要结合站点实际加载的字体、统计、支付、验证码等第三方资源逐步收紧，建议先观察 Report-Only 报告再强制拦截。</p>
      </div>`;

    const rowsEl = $('#cspRows', root), headerOut = $('#cspOutHeader', root), metaOut = $('#cspOutMeta', root);
    const auditEl = $('#cspGenAudit', root), metaNote = $('#cspMetaNote', root);

    function auditHtml(list) {
      return list.map((f) => `<div class="v39-finding is-${f.level}"><span class="v39-badge is-${f.level}">${f.level === 'high' ? '高风险' : f.level === 'medium' ? '建议修复' : f.level === 'low' ? '提示' : '通过'}</span><div><strong>${esc(f.title)}</strong><p>${esc(f.desc)}</p></div></div>`).join('');
    }
    function harvestRows() {
      const map = new Map();
      rowsEl.querySelectorAll('.v39-csp-row').forEach((row) => {
        const name = row.querySelector('.csp-name').value;
        const val = row.querySelector('.csp-val').value.trim();
        if (!name) return;
        const tokens = val ? val.split(/\s+/).filter(Boolean) : [];
        if (map.has(name)) map.get(name).push.apply(map.get(name), tokens); else map.set(name, tokens);
      });
      return map;
    }
    function renderRow(name, val) {
      const div = document.createElement('div');
      div.className = 'v39-csp-row';
      div.innerHTML = `<select class="select select-sm csp-name" aria-label="指令名">${directiveOpts(name)}</select><input class="input input-sm input-mono csp-val" type="text" value="${esc(val || '')}" placeholder="来源，如 'self' https://example.com" aria-label="指令值" spellcheck="false"><button class="btn btn-ghost btn-xs csp-del" type="button" aria-label="删除指令">×</button>`;
      div.querySelector('.csp-del').addEventListener('click', () => { div.remove(); update(); });
      div.querySelectorAll('select,input').forEach((el) => el.addEventListener('input', update));
      return div;
    }
    function applyPreset(key) {
      rowsEl.innerHTML = '';
      (CSP_PRESETS[key] || CSP_PRESETS.static).forEach(([n, v]) => rowsEl.appendChild(renderRow(n, v)));
      update();
    }
    function buildMeta(policy) {
      const unsupported = [];
      if (policy.includes('frame-ancestors')) unsupported.push('frame-ancestors');
      if (policy.includes('report-uri')) unsupported.push('report-uri');
      if (policy.includes('sandbox')) unsupported.push('sandbox');
      metaNote.textContent = unsupported.length ? '注意：' + unsupported.join('、') + ' 在 <meta> 中会被浏览器忽略。' : '所有指令都可以通过 <meta> 下发。';
      const attr = policy.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
      return `<meta http-equiv="${$('#cspReportOnly', root).checked ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy'}" content="${attr}">`;
    }
    function update() {
      const map = harvestRows();
      const policy = cspMapToString(map);
      const ro = $('#cspReportOnly', root).checked;
      const hname = ro ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy';
      headerOut.value = policy ? `${hname}: ${policy}` : '';
      metaOut.value = policy ? buildMeta(policy) : '';
      const audit = auditCspMap(map);
      auditEl.innerHTML = auditHtml(audit);
      const srcCount = Array.from(map.values()).reduce((n, arr) => n + arr.length, 0);
      const high = audit.filter((x) => x.level === 'high').length;
      $('#cspGenStats', root).innerHTML = K.statTiles([
        ['指令数量', String(map.size), ro ? 'Report-Only 模式' : '强制拦截模式'],
        ['来源 / 值数量', String(srcCount), 'token 计数'],
        ['高风险项', String(high), high ? '请先处理' : '未发现'],
        ['策略长度', policy.length + ' 字符', '不含响应头名称'],
      ], 0);
    }
    rowsEl.addEventListener('click', (e) => { const del = e.target.closest('.csp-del'); if (del) { del.closest('.v39-csp-row').remove(); update(); } });
    $('#cspApplyPreset', root).addEventListener('click', () => applyPreset($('#cspPreset', root).value));
    $('#cspPreset', root).addEventListener('change', () => applyPreset($('#cspPreset', root).value));
    $('#cspAddRow', root).addEventListener('click', () => { const r = renderRow('script-src', "'self'"); rowsEl.appendChild(r); r.querySelector('.csp-val').focus(); update(); });
    $('#cspReportOnly', root).addEventListener('change', update);
    $('#cspCopyHeader', root).addEventListener('click', () => { if (!headerOut.value) return ctx.toast('还没有可复制的策略'); ctx.copy(headerOut.value, '响应头已复制'); });
    $('#cspCopyMeta', root).addEventListener('click', () => { if (!metaOut.value) return ctx.toast('还没有可复制的策略'); ctx.copy(metaOut.value, 'Meta 标签已复制'); });
    $('#cspReset', root).addEventListener('click', () => applyPreset($('#cspPreset', root).value));

    // Parse pane
    function runParse() {
      const err = $('#cspParseError', root); err.hidden = true;
      const map = parseCspText($('#cspParseIn', root).value);
      if (!map.size) { err.textContent = '没有解析到 CSP 指令，请检查输入格式。'; err.hidden = false; $('#cspParseStats', root).hidden = true; $('#cspParseTable', root).innerHTML = ''; $('#cspParseAudit', root).innerHTML = ''; return; }
      $('#cspParseTable', root).innerHTML = `<div class="v39-csp-parsed">${Array.from(map.entries()).map(([name, vals]) => `<div class="v39-csp-line"><strong>${esc(name)}</strong><div class="v39-pills">${vals.length ? vals.map((v) => `<span class="v39-pill">${esc(v)}</span>`).join('') : '<span class="v39-pill is-muted">（无值）</span>'}</div></div>`).join('')}</div>`;
      const audit = auditCspMap(map);
      $('#cspParseAudit', root).innerHTML = auditHtml(audit);
      const stats = $('#cspParseStats', root); stats.hidden = false;
      const srcCount = Array.from(map.values()).reduce((n, arr) => n + arr.length, 0);
      stats.innerHTML = K.statTiles([
        ['指令数量', String(map.size), '已识别指令'],
        ['来源 / 值数量', String(srcCount), 'token 总数'],
        ['高风险项', String(audit.filter((x) => x.level === 'high').length), 'unsafe-inline / unsafe-eval / *'],
        ['建议修复项', String(audit.filter((x) => x.level === 'medium').length), '中等级别问题'],
      ], 0);
    }
    $('#cspTabs', root).addEventListener('click', (e) => {
      const b = e.target.closest('button[data-tab]'); if (!b) return;
      $('#cspTabs', root).querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === b));
      $('#cspGenPane', root).hidden = b.dataset.tab !== 'gen';
      $('#cspParsePane', root).hidden = b.dataset.tab !== 'parse';
      if (b.dataset.tab === 'parse') runParse();
    });
    $('#cspParseRun', root).addEventListener('click', () => { runParse(); ctx.toast('CSP 已解析'); });
    $('#cspParseIn', root).addEventListener('input', K.debounce(runParse, 220));
    $('#cspParseSample', root).addEventListener('click', () => { $('#cspParseIn', root).value = CSP_PARSE_SAMPLE; runParse(); });
    applyPreset('static');
  };

  /* ======================================================================
     2. redirtest — 重定向规则测试器
     ====================================================================== */
  const RD_SAMPLES = {
    redirects: {
      rules: `# Cloudflare Pages / Netlify _redirects 规则示例
/old-blog            /blog                301
/legacy              /new-home            302
/docs/:slug          /guides/:slug        301
/tools/*             /:splat              200
/dead-link           /404.html            404`,
      paths: `/old-blog\n/legacy?from=footer\n/docs/getting-started\n/tools/audioedit\n/tools/net/harview\n/dead-link\n/about`,
    },
    nginx: {
      rules: `# Nginx 规则片段（支持 location / return / rewrite 常见子集）
server {
    listen 443 ssl;
    server_name example.com;

    location = /old-blog {
        return 301 /blog;
    }
    location /docs/ {
        rewrite ^/docs/(.*)$ /guides/$1 permanent;
    }
    location ~ ^/tools/(.+)$ {
        return 302 /$1;
    }
    location = /legacy {
        return 302 /new-home;
    }
    location / {
        try_files $uri $uri/ /index.html;
    }
}`,
      paths: `/old-blog\n/legacy?from=footer\n/docs/getting-started\n/tools/audioedit\n/tools/net/harview\n/about`,
    },
  };

  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function compileRedirectsRule(from, to, status, raw, order) {
    const names = [];
    let rx = '';
    let i = 0;
    const src = from;
    let splat = false;
    while (i < src.length) {
      const ch = src[i];
      if (ch === '*') { rx += '(.*)'; splat = true; names.push('__splat'); i++; continue; }
      if (ch === ':' ) {
        let j = i + 1;
        while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
        if (j > i + 1 && (i === 0 || src[i - 1] === '/')) {
          const nm = src.slice(i + 1, j);
          rx += '([^/]+)'; names.push(nm); i = j; continue;
        }
      }
      rx += escapeRe(ch); i++;
    }
    // trailing slash flexibility for rules ending in /*
    return {
      kind: 'redirects', fromRaw: from, toRaw: to, status: status, raw: raw, order: order,
      regex: new RegExp('^' + rx + '$'), names: names,
    };
  }
  function parseRedirects(text) {
    const rules = [], errors = [];
    String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach((rawLine, idx) => {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) return;
      const parts = line.split(/\s+/);
      if (parts.length < 2) { errors.push('第 ' + (idx + 1) + ' 行字段不足（至少需要 from 和 to）'); return; }
      const from = parts[0], to = parts[1];
      if (!from.startsWith('/')) { errors.push('第 ' + (idx + 1) + ' 行来源路径应以 / 开头'); return; }
      let status = 301;
      for (let k = 2; k < parts.length; k++) {
        if (/^\d{3}$/.test(parts[k])) { status = Number(parts[k]); break; }
      }
      rules.push(compileRedirectsRule(from, to, status, line, rules.length + 1));
    });
    return { rules: rules, errors: errors };
  }
  function testRedirects(parsed, rawPath) {
    const qIdx = rawPath.indexOf('?');
    const path = qIdx >= 0 ? rawPath.slice(0, qIdx) : rawPath;
    for (const r of parsed.rules) {
      const m = path.match(r.regex);
      if (!m) continue;
      const caps = {};
      r.names.forEach((nm, idx) => { caps[nm] = m[idx + 1] == null ? '' : m[idx + 1]; });
      let target = r.toRaw;
      target = target.replace(/:([A-Za-z0-9_]+)/g, (all, nm) => caps[nm] != null ? caps[nm] : all);
      if (caps.__splat != null) {
        target = target.replace(/:splat\b/g, caps.__splat).replace(/\*/g, caps.__splat);
      }
      // collapse accidental double slashes except scheme
      const mScheme = target.match(/^([a-z]+:\/\/)(.*)$/i);
      if (mScheme) target = mScheme[1] + mScheme[2].replace(/\/{2,}/g, '/');
      else target = target.replace(/\/{2,}/g, '/');
      let action = 'redirect', note = '命中第 ' + r.order + ' 条规则';
      if (r.status === 200) { action = 'rewrite'; note += ' · 200 重写（地址栏不变，由目标路径提供内容）'; }
      else if (r.status === 404) { action = 'error'; note += ' · 返回 404'; }
      else if (r.status === 410) { action = 'error'; note += ' · 返回 410 Gone'; }
      else if (r.status >= 300 && r.status < 400) { action = 'redirect'; note += ' · 按顺序第一条命中'; }
      return { matched: true, rule: r.fromRaw + ' → ' + r.toRaw, order: r.order, status: r.status, target: target, action: action, note: note, input: rawPath };
    }
    return { matched: false, status: '—', target: path, action: 'none', note: '没有命中重定向规则（按静态文件 / 404 处理）', input: rawPath };
  }

  function parseNginx(text) {
    const rules = [], errors = [];
    const src = String(text || '').replace(/\r\n?/g, '\n');
    const locationRe = /location\s+(=|\^~|~\*|~)?\s*([^\s{]+)\s*\{/g;
    let m;
    while ((m = locationRe.exec(src))) {
      const mod = m[1] || '';
      const loc = m[2].replace(/^["']|["']$/g, '');
      // balanced braces from opening brace
      let start = locationRe.lastIndex;
      let depth = 1, i = start;
      while (i < src.length && depth > 0) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}') depth--;
        i++;
      }
      const body = src.slice(start, i - 1);
      // strip comments
      const cleanBody = body.split('\n').map((l) => l.replace(/#.*$/, '')).join('\n');
      const rule = { kind: 'nginx', mod: mod, loc: loc, order: rules.length + 1, body: cleanBody, type: null, status: 200, target: '', flag: '', line: 'location ' + (mod ? mod + ' ' : '') + loc };
      const ret = cleanBody.match(/\breturn\s+(\d{3})(?:\s+([^;]+))?;/);
      const rw = cleanBody.match(/\brewrite\s+(\S+)\s+(\S+)(?:\s+(permanent|redirect|last|break))?\s*;/);
      if (ret) {
        rule.type = 'return'; rule.status = Number(ret[1]); rule.target = ret[2] ? ret[2].trim().replace(/^["']|["']$/g, '') : '';
        rule.line += ' → return ' + rule.status + (rule.target ? ' ' + rule.target : '');
      } else if (rw) {
        rule.type = 'rewrite'; rule.pattern = rw[1].replace(/^["']|["']$/g, ''); rule.replacement = rw[2].replace(/^["']|["']$/g, ''); rule.flag = rw[3] || '';
        rule.status = rule.flag === 'permanent' ? 301 : (rule.flag === 'redirect' ? 302 : 200);
        rule.line += ' → rewrite ' + rw[1] + ' ' + rw[2] + (rule.flag ? ' ' + rule.flag : '');
      } else {
        rule.type = 'static'; rule.status = 200; rule.target = loc;
        rule.line += ' → 静态文件 / 反代处理';
      }
      if (mod === '~' || mod === '~*') {
        try { rule.regex = new RegExp(loc, mod === '~*' ? 'i' : ''); }
        catch (e) { errors.push('location 正则无法解析：' + loc); continue; }
      }
      rules.push(rule);
    }
    if (!rules.length) {
      // simple single-line rewrites/returns without location blocks
      const lines = src.split('\n').map((l) => l.replace(/#.*$/, '').trim()).filter(Boolean);
      lines.forEach((line) => {
        const rw = line.match(/^rewrite\s+(\S+)\s+(\S+)(?:\s+(permanent|redirect|last|break))?\s*;$/);
        const ret = line.match(/^return\s+(\d{3})(?:\s+([^;]+))?;$/);
        if (rw) rules.push({ kind: 'nginx', mod: '', loc: '/', type: 'rewrite', pattern: rw[1], replacement: rw[2], flag: rw[3] || '', status: rw[3] === 'permanent' ? 301 : (rw[3] === 'redirect' ? 302 : 200), order: rules.length + 1, line: line });
        else if (ret) rules.push({ kind: 'nginx', mod: '', loc: '/', type: 'return', status: Number(ret[1]), target: (ret[2] || '').trim(), order: rules.length + 1, line: line });
      });
    }
    return { rules: rules, errors: errors };
  }
  function nginxVars(str, path, query) {
    return String(str || '').replace(/\$host/g, 'example.com').replace(/\$request_uri/g, path + (query ? '?' + query : '')).replace(/\$uri/g, path).replace(/\$args/g, query || '').replace(/\$scheme/g, 'https');
  }
  function nginxMatchLocation(rules, path) {
    let exact = null, bestPrefix = null;
    for (const r of rules) {
      if (r.mod === '=') { if (r.loc === path) { exact = r; break; } }
      else if (r.mod !== '~' && r.mod !== '~*') {
        if (path.startsWith(r.loc) && (!bestPrefix || r.loc.length > bestPrefix.loc.length)) bestPrefix = r;
      }
    }
    if (exact) return exact;
    if (bestPrefix && bestPrefix.mod === '^~') return bestPrefix;
    for (const r of rules) {
      if (r.mod === '~' || r.mod === '~*') { r._m = path.match(r.regex); if (r._m) return r; }
    }
    return bestPrefix;
  }
  function testNginx(parsed, rawPath) {
    const qIdx = rawPath.indexOf('?');
    const path = qIdx >= 0 ? rawPath.slice(0, qIdx) : rawPath;
    const query = qIdx >= 0 ? rawPath.slice(qIdx + 1) : '';
    parsed.rules.forEach((r) => { r._m = null; });
    const rule = nginxMatchLocation(parsed.rules, path);
    if (!rule) return { matched: false, status: '—', target: path, action: 'none', rule: '无匹配 location', note: '没有命中 location，可能由默认 server 或静态文件处理', input: rawPath };
    if (rule.type === 'static') return { matched: false, status: 200, target: path, action: 'static', rule: rule.line, note: '命中 location，但未发现 return / rewrite（交给静态文件或反代）', input: rawPath };
    if (rule.type === 'return') {
      let target = nginxVars(rule.target, path, query);
      const action = rule.status >= 300 && rule.status < 400 ? 'redirect' : (rule.status === 200 ? 'rewrite' : 'error');
      return { matched: true, status: rule.status, target: target || path, action: action, rule: rule.line, note: '命中 location' + (rule.mod ? ' ' + rule.mod : '') + ' · return ' + rule.status, input: rawPath };
    }
    if (rule.type === 'rewrite') {
      let matchedPath = path, target = rule.replacement;
      if (rule.pattern.startsWith('^') || /[\\^$.*+?()[\]{}|]/.test(rule.pattern)) {
        try {
          const rx = new RegExp(rule.pattern);
          const m = path.match(rx);
          if (!m) return { matched: false, status: 200, target: path, action: 'static', rule: rule.line, note: '命中 location，但 rewrite 正则未匹配当前路径（继续按静态文件处理）', input: rawPath };
          target = target.replace(/\$(\d+)/g, (all, n) => m[Number(n)] == null ? '' : m[Number(n)]);
        } catch (e) { return { matched: false, status: '—', target: path, action: 'none', rule: rule.line, note: 'rewrite 正则解析失败', input: rawPath }; }
      } else {
        const rx = new RegExp('^' + escapeRe(rule.pattern));
        matchedPath = path.replace(rx, '');
        target = target.replace(/\$(\d+)/g, (all, n) => Number(n) === 1 ? matchedPath : '');
      }
      target = nginxVars(target, path, query);
      const action = rule.status >= 300 && rule.status < 400 ? 'redirect' : 'rewrite';
      return { matched: true, status: rule.status, target: target, action: action, rule: rule.line, note: '命中 location' + (rule.mod ? ' ' + rule.mod : '') + ' · rewrite ' + (rule.flag || '内部重写'), input: rawPath };
    }
    return { matched: false, status: '—', target: path, action: 'none', rule: rule.line, note: '未识别的规则', input: rawPath };
  }

  BT.redirtest = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="v39-toolbar">
          <div class="field opt-field"><label class="field-label" for="rdFmt">规则语法</label><select class="select select-sm" id="rdFmt"><option value="redirects">Cloudflare Pages / Netlify _redirects</option><option value="nginx">Nginx 规则片段</option></select></div>
          <button class="btn btn-ghost btn-sm" type="button" id="rdSample">载入示例</button>
          <button class="btn btn-primary btn-sm" type="button" id="rdRun">测试规则</button>
        </div>
        <div class="v39-io-2">
          <div class="field"><label class="field-label" for="rdRules">规则配置</label><textarea class="textarea textarea-mono textarea-lg" id="rdRules" spellcheck="false"></textarea></div>
          <div class="field"><label class="field-label" for="rdPaths">待测试路径 <span>每行一个，可带 ?query</span></label><textarea class="textarea textarea-mono textarea-lg" id="rdPaths" spellcheck="false"></textarea></div>
        </div>
        <div class="alert alert-error" id="rdError" hidden></div>
        <div class="stat-tiles" id="rdStats" hidden></div>
        <div class="result-box" id="rdResultBox" hidden>
          <div class="result-head"><span class="result-title">命中结果</span><button class="btn btn-ghost btn-xs" type="button" id="rdCopy">复制结果</button></div>
          <div class="table-wrap"><table class="v39-table"><thead><tr><th>测试路径</th><th>命中规则</th><th>状态码</th><th>跳转 / 重写目标</th><th>说明</th></tr></thead><tbody id="rdRows"></tbody></table></div>
        </div>
        <p class="panel-note"><strong>支持范围：</strong><code>_redirects</code> 支持静态路径、<code>:占位符</code>、<code>*</code> 通配、<code>:splat</code> 替换与 200 / 301 / 302 / 303 / 307 / 308 / 404 / 410；Nginx 支持常见 <code>location = /前缀 / 正则</code> 中的 <code>return</code> 与 <code>rewrite</code>（permanent / redirect / last / break）。本工具只预演路径匹配，不模拟托管平台静态资源优先级、查询串合并、缓存或反代行为；<code>_redirects</code> 按书写顺序第一条命中。</p>
      </div>`;
    const fmtEl = $('#rdFmt', root), rulesEl = $('#rdRules', root), pathsEl = $('#rdPaths', root), errEl = $('#rdError', root);
    let lastReport = '';
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    function loadSample() {
      const s = RD_SAMPLES[fmtEl.value];
      rulesEl.value = s.rules; pathsEl.value = s.paths; showErr('');
    }
    function badgeFor(r) {
      if (r.action === 'redirect') return '<span class="v39-badge is-on">' + r.status + ' 跳转</span>';
      if (r.action === 'rewrite') return '<span class="v39-badge is-warn">' + r.status + ' 重写</span>';
      if (r.action === 'static') return '<span class="v39-badge is-muted">' + r.status + ' 静态</span>';
      if (r.action === 'error') return '<span class="v39-badge is-off">' + r.status + ' 错误</span>';
      return '<span class="v39-badge is-muted">未命中</span>';
    }
    function run() {
      showErr('');
      const fmt = fmtEl.value;
      const parsed = fmt === 'nginx' ? parseNginx(rulesEl.value) : parseRedirects(rulesEl.value);
      const errs = parsed.errors.slice(0, 5);
      if (errs.length) showErr(errs.join('；'));
      if (!parsed.rules.length) { showErr('没有解析到可用规则，请检查格式或点击“载入示例”。'); $('#rdResultBox', root).hidden = true; $('#rdStats', root).hidden = true; return; }
      const paths = pathsEl.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      if (!paths.length) { showErr('请至少输入一条待测试路径。'); return; }
      const results = paths.map((p) => {
        const norm = p.startsWith('/') ? p : '/' + p;
        return fmt === 'nginx' ? testNginx(parsed, norm) : testRedirects(parsed, norm);
      });
      $('#rdRows', root).innerHTML = results.map((r) => `<tr><td class="v39-code">${esc(r.input)}</td><td>${esc(r.rule || '—')}</td><td>${badgeFor(r)}</td><td class="v39-code v39-break">${r.action === 'none' ? '—' : esc(r.target)}</td><td>${esc(r.note)}</td></tr>`).join('');
      $('#rdResultBox', root).hidden = false;
      const matched = results.filter((r) => r.action !== 'none').length;
      const redirects = results.filter((r) => r.action === 'redirect').length;
      const rewrites = results.filter((r) => r.action === 'rewrite').length;
      const staticN = results.filter((r) => r.action === 'static').length;
      const stats = $('#rdStats', root); stats.hidden = false;
      stats.innerHTML = K.statTiles([
        ['测试路径', String(results.length), fmt === 'nginx' ? 'Nginx 规则片段' : '_redirects 规则'],
        ['命中规则', String(matched), '重定向 ' + redirects + ' · 重写 ' + rewrites],
        ['静态 / 未命中', String(staticN + results.filter((r) => r.action === 'none').length), '未显式跳转'],
        ['解析到的规则', String(parsed.rules.length), errs.length ? '有 ' + parsed.errors.length + ' 行解析警告' : '全部解析成功'],
      ], 0);
      lastReport = results.map((r) => `${r.input} => ${r.action === 'none' ? '无命中' : r.status + ' ' + r.target}    // ${r.rule} | ${r.note}`).join('\n');
    }
    fmtEl.addEventListener('change', () => { loadSample(); run(); });
    $('#rdSample', root).addEventListener('click', () => { loadSample(); run(); });
    $('#rdRun', root).addEventListener('click', () => { run(); ctx.toast('测试完成'); });
    $('#rdCopy', root).addEventListener('click', () => { if (!lastReport) return ctx.toast('请先测试'); ctx.copy(lastReport, '测试结果已复制'); });
    loadSample();
    run();
  };

  /* ======================================================================
     3. manifestcheck — PWA Manifest 检查器
     ====================================================================== */
  const MANIFEST_SAMPLE = {
    id: '/',
    name: 'cfi.ccwu.cc — CFI 百宝箱',
    short_name: 'cfi.ccwu.cc',
    description: '免登录、本地优先的在线小工具百宝箱',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F4F5F3',
    theme_color: '#D4FF33',
    lang: 'zh-CN',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };

  BT.manifestcheck = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="panel-row">
          <div><strong>Manifest / PWA 检查器</strong><span class="hint"> · 校验 manifest.json 的安装必备字段、图标尺寸与常见遗漏</span></div>
          <div class="panel-actions">
            <label class="btn btn-outline btn-sm v39-filebtn" for="mcFile">上传 manifest</label>
            <input id="mcFile" type="file" accept=".json,.webmanifest,application/json,application/manifest+json" hidden>
            <button class="btn btn-ghost btn-sm" type="button" id="mcSample">载入示例</button>
          </div>
        </div>
        <div class="field"><label class="field-label" for="mcIn">Manifest JSON <span>通常名为 manifest.json / manifest.webmanifest</span></label><textarea class="textarea textarea-mono textarea-lg" id="mcIn" spellcheck="false"></textarea></div>
        <div class="panel-actions"><button class="btn btn-primary" type="button" id="mcRun">检查 Manifest</button><span class="hint">纯本地校验，支持粘贴 JSON 或上传文件</span></div>
        <div class="alert alert-error" id="mcError" hidden></div>
        <div class="stat-tiles" id="mcStats" hidden></div>
        <div id="mcBody" hidden>
          <div class="v39-manifest-grid">
            <div class="result-box">
              <div class="result-head"><span class="result-title">检查清单</span><span class="hint" id="mcCounts"></span></div>
              <div id="mcChecks" class="v39-check-list"></div>
            </div>
            <div class="result-box">
              <div class="result-head"><span class="result-title">安装卡片预览</span></div>
              <div id="mcPreview" class="v39-install-preview"></div>
              <div id="mcIcons"></div>
            </div>
          </div>
        </div>
        <p class="panel-note"><strong>检查依据：</strong>基于 Chromium / W3C Web App Manifest 的常见安装建议：至少提供 192×192 与 512×512 图标、<code>name</code> 或 <code>short_name</code>、<code>start_url</code>、<code>display</code> 为 standalone / fullscreen / minimal-ui，以及 <code>theme_color</code>、<code>background_color</code> 与 maskable 图标等。浏览器安装判定会随版本变化，结果仅供上线前自查。</p>
      </div>`;
    const inEl = $('#mcIn', root), errEl = $('#mcError', root);
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    function isColor(v) {
      if (typeof v !== 'string' || !v.trim()) return false;
      try { return !!(window.CSS && CSS.supports && CSS.supports('color', v.trim())); } catch (e) { return /^#([0-9a-f]{3,8})$/i.test(v.trim()); }
    }
    function parseSizes(s) {
      return String(s || '').toLowerCase().split(/\s+/).filter(Boolean).map((tok) => {
        if (tok === 'any') return { any: true, w: 0, h: 0 };
        const m = tok.match(/^(\d+)x(\d+)$/);
        return m ? { any: false, w: Number(m[1]), h: Number(m[2]) } : null;
      }).filter(Boolean);
    }
    function run() {
      showErr('');
      let m;
      try { m = JSON.parse(inEl.value); } catch (e) { showErr('JSON 解析失败：' + e.message); $('#mcStats', root).hidden = true; $('#mcBody', root).hidden = true; return; }
      if (!m || typeof m !== 'object' || Array.isArray(m)) { showErr('Manifest 顶层应为 JSON 对象 { ... }。'); return; }
      const checks = [];
      const add = (level, title, desc) => checks.push({ level: level, title: title, desc: desc });
      const name = typeof m.name === 'string' ? m.name.trim() : '';
      const shortName = typeof m.short_name === 'string' ? m.short_name.trim() : '';
      if (name) add('pass', 'name 已设置', `应用名称：${name}`); else add('error', '缺少 name', '安装横幅与启动画面会使用 name（或 short_name），建议填写完整名称。');
      if (shortName) {
        if (shortName.length > 12) add('warn', 'short_name 偏长', `short_name「${shortName}」有 ${shortName.length} 个字符，主屏幕图标下方可能被截断，建议控制在 12 个字符以内。`);
        else add('pass', 'short_name 已设置', `主屏幕名称：${shortName}`);
      } else if (name) add('warn', '缺少 short_name', '主屏幕空间有限，建议提供较短的 short_name。');
      else add('error', 'short_name 与 name 均缺失', '至少需要设置其中一个作为应用名称。');

      // start_url & scope
      let startPath = '/', scopePath = '/';
      if (typeof m.start_url === 'string' && m.start_url.trim()) {
        try { const u = new URL(m.start_url, 'https://example.com/'); startPath = u.pathname; add('pass', 'start_url 已设置', m.start_url); }
        catch (e) { add('error', 'start_url 不是合法 URL', String(m.start_url)); }
      } else add('error', '缺少 start_url', 'PWA 需要 start_url 指定启动时打开的地址，通常是 "/"。');
      if (typeof m.scope === 'string' && m.scope.trim()) {
        try { const u = new URL(m.scope, 'https://example.com/'); scopePath = u.pathname; add('pass', 'scope 已设置', m.scope); }
        catch (e) { add('warn', 'scope 不是合法 URL', String(m.scope)); }
      } else add('warn', '缺少 scope', '未声明时默认以 start_url 所在目录作为导航作用域，建议显式写出 "/"。');
      if (!startPath.startsWith(scopePath)) add('error', 'start_url 不在 scope 范围内', `start_url 路径 ${startPath} 不属于 scope ${scopePath}，安装后启动可能落到浏览器标签页。`);

      // display
      const DISPLAY_OK = ['standalone', 'fullscreen', 'minimal-ui'];
      if (typeof m.display === 'string' && m.display) {
        if (DISPLAY_OK.includes(m.display)) add('pass', 'display 已设置', m.display);
        else if (m.display === 'browser') add('warn', 'display 为 browser', '不会以独立应用窗口打开，PWA 安装体验较弱；建议改为 standalone。');
        else add('warn', 'display 值不在常见范围', `${m.display}；常见可选值：${DISPLAY_OK.join(' / ')} / browser`);
      } else add('warn', '缺少 display', '建议设置为 standalone，安装后以独立窗口打开。');

      // colors
      if (m.theme_color != null) { if (isColor(m.theme_color)) add('pass', 'theme_color 有效', m.theme_color); else add('error', 'theme_color 不是合法颜色', String(m.theme_color)); }
      else add('warn', '缺少 theme_color', '影响状态栏、任务切换器等界面的主题色，建议填写有效的 CSS 颜色。');
      if (m.background_color != null) { if (isColor(m.background_color)) add('pass', 'background_color 有效', m.background_color); else add('error', 'background_color 不是合法颜色', String(m.background_color)); }
      else add('warn', '缺少 background_color', '启动画面底色，建议与页面背景一致。');

      // icons
      const icons = Array.isArray(m.icons) ? m.icons : [];
      let has192 = false, has512 = false, hasMaskable = false, hasAny = false;
      if (!Array.isArray(m.icons)) add('error', '缺少 icons 数组', 'PWA 安装至少需要 192×192 与 512×512 图标。');
      else if (!icons.length) add('error', 'icons 为空', 'PWA 安装至少需要 192×192 与 512×512 图标。');
      else add('pass', 'icons 数组存在', `共 ${icons.length} 个图标条目`);
      icons.forEach((ic, idx) => {
        if (!ic || typeof ic !== 'object') { add('error', `icons[${idx}] 不是对象`, '图标条目应包含 src / sizes / type。'); return; }
        const src = typeof ic.src === 'string' ? ic.src.trim() : '';
        const sizes = parseSizes(ic.sizes);
        const purpose = String(ic.purpose || 'any').toLowerCase();
        if (purpose.split(/\s+/).includes('maskable')) hasMaskable = true;
        if (purpose.split(/\s+/).includes('any') || !ic.purpose) hasAny = true;
        if (!src) { add('error', `icons[${idx}] 缺少 src`, '每个图标都必须提供 src。'); return; }
        if (/^data:/i.test(src) && !/^data:image\/(png|webp|svg\+xml)/i.test(src)) add('warn', `icons[${idx}] data URL 类型可疑`, src.slice(0, 48));
        if (!sizes.length) add('warn', `icons[${idx}] 缺少或无法识别 sizes`, `sizes = ${JSON.stringify(ic.sizes == null ? '' : ic.sizes)}；建议写成 "192x192" 或 "512x512"`);
        sizes.forEach((s) => { if (!s.any && s.w === s.h) { if (s.w === 192) has192 = true; if (s.w === 512) has512 = true; } });
        if ((ic.type || '').toLowerCase().startsWith('image/svg')) add('warn', `icons[${idx}] 使用 SVG 图标`, '部分平台安装要求位图 PNG 图标（192 / 512），SVG 只能作为补充。');
        else if (!ic.type && sizes.some((s) => s.w >= 192)) add('warn', `icons[${idx}] 缺少 type`, '建议显式声明 "type": "image/png"，帮助浏览器识别格式。');
        if (src && !/^(https?:|data:|\/)/i.test(src)) add('info', `icons[${idx}] 使用相对路径`, `${src}；相对路径以 manifest 所在 URL 为基准，确保部署后能正确解析。`);
      });
      if (Array.isArray(m.icons) && m.icons.length) {
        if (has192 && has512) add('pass', '安装尺寸图标齐全', '检测到 192×192 与 512×512 图标');
        else {
          if (!has192) add('error', '缺少 192×192 图标', 'Chromium 安装条件要求至少一个 192×192 图标（sizes 必须准确声明）。');
          if (!has512) add('error', '缺少 512×512 图标', '应用商店 / 启动画面通常要求 512×512 图标。');
        }
        if (hasMaskable) add('pass', '提供了 maskable 图标', '在 Android 自适应图标中显示效果更稳'); else add('warn', '没有 maskable 图标', '建议增加 purpose 含 maskable 的 512×512 图标，避免被系统圆形裁切。');
        if (!hasAny && hasMaskable) add('info', '只有 maskable 图标', '可再补一个 purpose: "any" 的普通图标用于安装横幅。');
      }

      if (typeof m.id === 'string' && m.id.trim()) add('pass', 'id 已设置', m.id); else add('warn', '缺少 id', '建议设置稳定的应用 ID（如 "/"），避免不同部署路径被识别成两个应用。');
      if (typeof m.description === 'string' && m.description.trim()) add('pass', 'description 已设置', m.description.slice(0, 80)); else add('info', '缺少 description', '可选，但会用于安装提示与部分应用目录展示。');
      if (typeof m.lang === 'string' && m.lang.trim()) add('pass', 'lang 已设置', m.lang); else add('info', '未设置 lang', '可帮助辅助技术与商店理解默认语言，如 zh-CN。');

      if (Array.isArray(m.shortcuts)) {
        if (m.shortcuts.length) {
          let bad = 0;
          m.shortcuts.forEach((sc) => { if (!sc || !sc.name || !sc.url) bad++; });
          if (bad) add('warn', 'shortcuts 条目缺少字段', `${bad} 个快捷方式缺少 name 或 url`); else add('pass', 'shortcuts 已配置', `${m.shortcuts.length} 个快捷方式`);
        }
      } else add('info', '未配置 shortcuts', '可选：长按应用图标时展示的快捷入口，例如“全部工具 / 随机开箱”。');
      if (!Array.isArray(m.screenshots) || !m.screenshots.length) add('info', '未提供 screenshots', '可选：更丰富的安装界面会展示应用截图。');

      const errors = checks.filter((c) => c.level === 'error').length;
      const warns = checks.filter((c) => c.level === 'warn').length;
      const passes = checks.filter((c) => c.level === 'pass').length;
      const infos = checks.filter((c) => c.level === 'info').length;
      const total = passes + warns + errors;
      const score = total ? Math.round(passes / total * 100) : 0;

      const stats = $('#mcStats', root); stats.hidden = false;
      stats.innerHTML = K.statTiles([
        ['完成度', score + '%', passes + ' 项通过 / 共 ' + total + ' 项关键检查'],
        ['错误', String(errors), errors ? '需要优先修复' : '没有阻断项'],
        ['警告', String(warns), '建议补齐'],
        ['提示', String(infos), '可选增强项'],
      ], 0);
      const badge = (l) => l === 'pass' ? '<span class="v39-badge is-ok">通过</span>' : (l === 'error' ? '<span class="v39-badge is-off">错误</span>' : (l === 'warn' ? '<span class="v39-badge is-warn">警告</span>' : '<span class="v39-badge is-muted">提示</span>'));
      const order = { error: 0, warn: 1, info: 2, pass: 3 };
      const sorted = checks.slice().sort((a, b) => order[a.level] - order[b.level]);
      $('#mcChecks', root).innerHTML = sorted.map((c) => `<div class="v39-finding is-${c.level === 'pass' ? 'ok' : c.level}">${badge(c.level)}<div><strong>${esc(c.title)}</strong><p>${esc(c.desc)}</p></div></div>`).join('');
      $('#mcCounts', root).textContent = `${errors} 错误 · ${warns} 警告 · ${infos} 提示 · ${passes} 通过`;

      const bg = isColor(m.background_color) ? m.background_color : '#F4F5F3';
      const theme = isColor(m.theme_color) ? m.theme_color : '#D4FF33';
      const disp = m.display || 'browser';
      $('#mcPreview', root).innerHTML = `
        <div class="v39-install-card" style="background:${esc(bg)}">
          <div class="v39-install-icon" style="background:${esc(theme)}"><span>cfi</span><small>.ccwu.cc</small></div>
          <div class="v39-install-copy"><strong style="background:${esc(theme)}">${esc(shortName || name || '未命名应用')}</strong><span>${esc(name || '—')}</span><small>display: ${esc(disp)} · start_url: ${esc(m.start_url || '—')}</small></div>
        </div>
        <div class="v39-swatches"><span style="background:${esc(theme)}" title="theme_color"></span><span style="background:${esc(bg)}" title="background_color"></span><small>theme / background</small></div>`;
      $('#mcIcons', root).innerHTML = icons.length ? `<h4 class="v39-sub">图标清单（${icons.length}）</h4><div class="table-wrap"><table class="v39-table"><thead><tr><th>src</th><th>sizes</th><th>type</th><th>purpose</th></tr></thead><tbody>${icons.map((ic) => `<tr><td class="v39-code v39-break">${esc((ic && ic.src) || '—')}</td><td>${esc((ic && ic.sizes) || '—')}</td><td>${esc((ic && ic.type) || '—')}</td><td>${esc((ic && ic.purpose) || 'any')}</td></tr>`).join('')}</tbody></table></div>` : '';
      $('#mcBody', root).hidden = false;
    }
    $('#mcRun', root).addEventListener('click', () => { run(); if (!$('#mcBody', root).hidden) ctx.toast('Manifest 检查完成'); });
    $('#mcSample', root).addEventListener('click', () => { inEl.value = JSON.stringify(MANIFEST_SAMPLE, null, 2); run(); });
    $('#mcFile', root).addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      try { inEl.value = await K.readAsText(f); run(); ctx.toast('已读取：' + f.name); } catch (err) { showErr('读取文件失败'); }
      e.target.value = '';
    });
    inEl.addEventListener('input', K.debounce(() => { if (inEl.value.trim()) run(); }, 350));
    inEl.value = JSON.stringify(MANIFEST_SAMPLE, null, 2);
    run();
  };
})();