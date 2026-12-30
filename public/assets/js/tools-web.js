/* ==========================================================================
   cfi.ccwu.cc — Web Box v2 additions (robots, meta, utm, sitemapgen, opengraph,
   placeholder, htaccess, htmlmin, cssmin, httpstatus, mime, chmod)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  /* ---------- robots.txt 生成器 ---------- */
  BT.robots = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="chip-row">
          <span class="micro-label">常见预设</span>
          <button class="chip" type="button" data-rb-preset="open">允许全站</button>
          <button class="chip" type="button" data-rb-preset="block">禁止全站</button>
          <button class="chip" type="button" data-rb-preset="cms">禁止后台与搜索</button>
          <button class="chip" type="button" data-rb-preset="wp">WordPress 常见</button>
          <button class="chip" type="button" data-rb-preset="ai">屏蔽常见 AI 爬虫</button>
        </div>
        <div class="form-row">
          <div class="field field-narrow"><label class="field-label" for="rbAgent">User-agent</label><input class="input input-mono" id="rbAgent" type="text" value="*" spellcheck="false"></div>
          <div class="field grow"><label class="field-label" for="rbAllow">Allow 路径 <span>每行一条，可选</span></label><textarea class="textarea textarea-mono" id="rbAllow" rows="2" spellcheck="false">/</textarea></div>
          <div class="field grow"><label class="field-label" for="rbDisallow">Disallow 路径 <span>每行一条</span></label><textarea class="textarea textarea-mono" id="rbDisallow" rows="2" spellcheck="false">/admin/
/private/
/api/</textarea></div>
        </div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="rbSitemap">Sitemap 地址</label><input class="input input-mono" id="rbSitemap" type="text" value="https://cfi.ccwu.cc/sitemap.xml" spellcheck="false"></div>
          <div class="field field-narrow"><label class="field-label" for="rbDelay">Crawl-delay（秒）<span>0 不输出</span></label><input class="input input-mono" id="rbDelay" type="number" min="0" max="120" step="1" value="0"></div>
          <div class="field grow"><label class="field-label" for="rbHost">Host（可选，Yandex 用）</label><input class="input input-mono" id="rbHost" type="text" value="" placeholder="例如 cfi.ccwu.cc" spellcheck="false"></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="rbCopy">复制 robots.txt</button>
          <button class="btn btn-ghost btn-sm" type="button" id="rbDownload">下载 robots.txt</button>
          <button class="btn btn-ghost btn-sm" type="button" id="rbClear">清空规则</button>
        </div>
        <div class="alert alert-error" id="rbError" hidden></div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="rbOut">robots.txt 输出</label><textarea class="textarea textarea-mono textarea-lg" id="rbOut" readonly spellcheck="false"></textarea></div>
          <div class="result-box"><div class="result-head"><span class="result-title">规则说明</span></div><div class="plain-list" id="rbTips"></div></div>
        </div>
        <div class="stat-tiles" id="rbStats"></div>
        <p class="hint">robots.txt 放在站点根目录（<code>https://cfi.ccwu.cc/robots.txt</code>）。Allow 与 Disallow 按最长匹配优先；如需屏蔽多个爬虫，请为每个 User-agent 分别生成一段规则。</p>
      </div>`;
    const agentEl = $('#rbAgent', root), allowEl = $('#rbAllow', root), disEl = $('#rbDisallow', root), mapEl = $('#rbSitemap', root), delayEl = $('#rbDelay', root), hostEl = $('#rbHost', root), out = $('#rbOut', root), err = $('#rbError', root), stats = $('#rbStats', root), tips = $('#rbTips', root);
    const PRESETS = {
      open: { agent: '*', allow: '/', disallow: '', sitemap: 'https://cfi.ccwu.cc/sitemap.xml' },
      block: { agent: '*', allow: '', disallow: '/', sitemap: '' },
      cms: { agent: '*', allow: '/', disallow: '/admin/\n/private/\n/api/\n/login/\n/cart/\n/checkout/', sitemap: 'https://cfi.ccwu.cc/sitemap.xml' },
      wp: { agent: '*', allow: '/wp-admin/admin-ajax.php', disallow: '/wp-admin/\n/wp-includes/\n/wp-content/plugins/\n/wp-content/themes/\n/?s=\n/trackback/', sitemap: 'https://cfi.ccwu.cc/wp-sitemap.xml' },
      ai: { agent: 'GPTBot', allow: '', disallow: '/', sitemap: '' },
    };
    function run() {
      err.hidden = true;
      const lines = [];
      const agent = agentEl.value.trim() || '*';
      const allows = allowEl.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      const disallows = disEl.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      const bad = [];
      allows.concat(disallows).forEach((p) => { if (!p.startsWith('/') && !p.startsWith('*')) bad.push(p); });
      if (bad.length) { err.textContent = '路径通常应以 / 开头：' + bad.slice(0, 3).join('、'); err.hidden = false; }
      lines.push('# robots.txt for cfi.ccwu.cc');
      lines.push('# Generated by https://cfi.ccwu.cc/robots');
      lines.push('');
      lines.push('User-agent: ' + agent);
      if (allowEl.value.trim() === '/' && disallows.length === 0) lines.push('Allow: /');
      else {
        disallows.forEach((p) => lines.push('Disallow: ' + (p.startsWith('/') ? p : '/' + p)));
        allows.forEach((p) => lines.push('Allow: ' + (p.startsWith('/') ? p : '/' + p)));
      }
      const delay = Math.max(0, Number(delayEl.value) || 0);
      if (delay > 0) lines.push('Crawl-delay: ' + delay);
      const host = hostEl.value.trim();
      if (host) lines.push('Host: ' + host);
      const sitemap = mapEl.value.trim();
      if (sitemap) {
        if (/^https?:\/\/\S+$/i.test(sitemap)) { lines.push(''); lines.push('Sitemap: ' + sitemap); }
        else { err.textContent = 'Sitemap 需要是完整的 http(s) 地址。'; err.hidden = false; }
      }
      out.value = lines.join('\n') + '\n';
      const disallowAll = disallows.indexOf('/') >= 0 && allows.filter((a) => a !== '/').length === 0;
      stats.innerHTML = K.statTiles([
        ['规则条数', String(allows.length + disallows.length), 'Allow ' + allows.length + ' · Disallow ' + disallows.length],
        ['User-agent', agent, agent === '*' ? '对所有爬虫生效' : '仅对指定爬虫生效'],
        ['抓取状态', disallowAll ? '全站禁止抓取' : '允许抓取', disallowAll ? 'Disallow: /' : (disallows.length ? '部分目录被屏蔽' : '没有屏蔽路径')],
        ['Sitemap', sitemap ? '已配置' : '未配置', sitemap || '建议添加站点地图地址'],
      ], 2);
      tips.innerHTML = `
        <div class="unit-line"><span>放置位置</span><strong>https://cfi.ccwu.cc/robots.txt</strong></div>
        <div class="unit-line"><span>默认爬虫</span><strong>User-agent: *</strong></div>
        <div class="unit-line"><span>路径匹配</span><strong>支持前缀与 * $ 通配</strong></div>
        <div class="unit-line"><span>Sitemap</span><strong>帮助搜索引擎发现页面</strong></div>
        <p class="hint">${disallowAll ? '<strong>注意：</strong>当前规则禁止所有爬虫抓取全站，搜索引擎将不会收录任何页面。' : disallows.length ? '被屏蔽的目录：' + esc(disallows.join('、')) : '当前未屏蔽任何路径。'} robots.txt 只是爬虫协议，不能阻止他人直接访问；敏感内容应使用登录鉴权。</p>`;
    }
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-rb-preset]') : null;
      if (!b) return;
      const p = PRESETS[b.dataset.rbPreset];
      agentEl.value = p.agent; allowEl.value = p.allow; disEl.value = p.disallow; mapEl.value = p.sitemap;
      run();
    });
    [agentEl, allowEl, disEl, mapEl, delayEl, hostEl].forEach((x) => x.addEventListener('input', K.debounce(run, 100)));
    $('#rbCopy', root).addEventListener('click', () => ctx.copy(out.value, 'robots.txt 已复制'));
    $('#rbDownload', root).addEventListener('click', () => ctx.download('robots.txt', out.value, 'text/plain;charset=utf-8'));
    $('#rbClear', root).addEventListener('click', () => { allowEl.value = ''; disEl.value = ''; run(); ctx.toast('已清空 Allow 与 Disallow 规则'); });
    run();
  };

  /* ---------- SEO Meta 标签生成器 ---------- */
  BT.meta = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="grid-2">
          <div>
            <div class="field"><label class="field-label" for="mtTitle">页面标题 <span id="mtTitleCount">0 / 60</span></label><input class="input" id="mtTitle" type="text" maxlength="120" value="cfi.ccwu.cc · 打开就能用的极客工具盒"></div>
            <div class="field"><label class="field-label" for="mtDesc">页面描述 <span id="mtDescCount">0 / 160</span></label><textarea class="textarea" id="mtDesc" rows="3" spellcheck="false">轻量、免登录、即开即用的在线工具集，包含网络、开发、文本、计算、安全等 332 件小工具。</textarea></div>
            <div class="form-row">
              <div class="field grow"><label class="field-label" for="mtUrl">Canonical URL</label><input class="input input-mono" id="mtUrl" type="text" value="https://cfi.ccwu.cc/" spellcheck="false"></div>
              <div class="field field-narrow"><label class="field-label" for="mtRobots">Robots</label><select class="select" id="mtRobots"><option>index, follow</option><option>noindex, nofollow</option><option>index, nofollow</option><option>noindex, follow</option><option>noarchive</option></select></div>
            </div>
            <div class="form-row">
              <div class="field grow"><label class="field-label" for="mtKeywords">关键词 <span>逗号分隔</span></label><input class="input" id="mtKeywords" type="text" value="在线工具,工具箱,IP查询,JSON格式化,二维码生成" spellcheck="false"></div>
              <div class="field grow"><label class="field-label" for="mtAuthor">作者 / 站点名</label><input class="input" id="mtAuthor" type="text" value="cfi.ccwu.cc" spellcheck="false"></div>
            </div>
            <div class="form-row">
              <div class="field grow"><label class="field-label" for="mtImage">分享图 URL（og:image）</label><input class="input input-mono" id="mtImage" type="text" value="https://cfi.ccwu.cc/og.png" spellcheck="false"></div>
              <div class="field field-narrow"><label class="field-label" for="mtType">页面类型</label><select class="select" id="mtType"><option value="website">website</option><option value="article">article</option><option value="profile">profile</option><option value="product">product</option></select></div>
            </div>
            <label class="switch" for="mtTwitter"><input type="checkbox" id="mtTwitter" checked><span class="switch-track" aria-hidden="true"></span><span>同时生成 Twitter Card 标签</span></label>
          </div>
          <div>
            <div class="result-box">
              <div class="result-head"><span class="result-title">搜索结果预览</span><span class="hint">Google 风格</span></div>
              <div class="serp-card">
                <div class="serp-url" id="mtSerpUrl">https://cfi.ccwu.cc/</div>
                <div class="serp-title" id="mtSerpTitle">—</div>
                <div class="serp-desc" id="mtSerpDesc">—</div>
              </div>
            </div>
            <div class="result-box" style="margin-top:12px">
              <div class="result-head"><span class="result-title">SEO 检查</span></div>
              <div id="mtChecks"></div>
            </div>
          </div>
        </div>
        <div class="field" style="margin-top:12px"><label class="field-label" for="mtOut">生成的 HTML 标签</label><textarea class="textarea textarea-mono" id="mtOut" readonly style="min-height:220px" spellcheck="false"></textarea></div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="mtCopy">复制全部标签</button>
          <button class="btn btn-ghost btn-sm" type="button" id="mtCopyHead">只复制核心标签</button>
          <button class="btn btn-ghost btn-sm" type="button" id="mtReset">恢复示例</button>
        </div>
        <p class="hint">建议标题 30–60 个字符、描述 70–160 个字符；标题与描述中的品牌名和核心关键词尽量靠前。本工具只生成标签，不会修改你的网站。</p>
      </div>`;
    const titleEl = $('#mtTitle', root), descEl = $('#mtDesc', root), urlEl = $('#mtUrl', root), robotsEl = $('#mtRobots', root), kwEl = $('#mtKeywords', root), authorEl = $('#mtAuthor', root), imgEl = $('#mtImage', root), typeEl = $('#mtType', root), twEl = $('#mtTwitter', root), out = $('#mtOut', root);
    let coreTags = '';
    function countClass(el, len, max) { el.textContent = len + ' / ' + max; el.className = len > max ? 'is-over' : len > max * 0.85 ? 'is-warn' : 'is-ok'; }
    function run() {
      const title = titleEl.value.trim(), desc = descEl.value.trim(), url = urlEl.value.trim(), author = authorEl.value.trim(), img = imgEl.value.trim(), kw = kwEl.value.trim();
      countClass($('#mtTitleCount', root), Array.from(title).length, 60);
      countClass($('#mtDescCount', root), Array.from(desc).length, 160);
      $('#mtSerpUrl', root).textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '').replace(/\//g, ' › ');
      $('#mtSerpTitle', root).textContent = title || '（未填写页面标题）';
      $('#mtSerpDesc', root).textContent = desc || '（未填写页面描述）';
      const core = [];
      if (title) core.push(`<title>${esc(title)}</title>`);
      if (desc) core.push(`<meta name="description" content="${esc(desc)}">`);
      if (kw) core.push(`<meta name="keywords" content="${esc(kw)}">`);
      if (author) core.push(`<meta name="author" content="${esc(author)}">`);
      core.push(`<meta name="robots" content="${esc(robotsEl.value)}">`);
      if (url) core.push(`<link rel="canonical" href="${esc(url)}">`);
      coreTags = core.join('\n');
      const og = [];
      if (title) og.push(`<meta property="og:title" content="${esc(title)}">`);
      if (desc) og.push(`<meta property="og:description" content="${esc(desc)}">`);
      og.push(`<meta property="og:type" content="${esc(typeEl.value)}">`);
      if (url) og.push(`<meta property="og:url" content="${esc(url)}">`);
      if (author) og.push(`<meta property="og:site_name" content="${esc(author)}">`);
      if (img) og.push(`<meta property="og:image" content="${esc(img)}">`);
      const tw = [];
      if (twEl.checked) {
        tw.push(`<meta name="twitter:card" content="${img ? 'summary_large_image' : 'summary'}">`);
        if (title) tw.push(`<meta name="twitter:title" content="${esc(title)}">`);
        if (desc) tw.push(`<meta name="twitter:description" content="${esc(desc)}">`);
        if (img) tw.push(`<meta name="twitter:image" content="${esc(img)}">`);
      }
      out.value = `<!-- 核心标签 -->\n${core.join('\n')}\n\n<!-- Open Graph -->\n${og.join('\n')}${tw.length ? '\n\n<!-- Twitter Card -->\n' + tw.join('\n') : ''}\n`;
      const tl = Array.from(title).length, dl = Array.from(desc).length;
      const checks = [];
      const add = (ok, text) => checks.push(`<div class="check-line ${ok ? 'is-ok' : 'is-warn'}"><span class="check-icon">${ok ? '✓' : '!'}</span><span>${text}</span></div>`);
      add(tl >= 15 && tl <= 60, tl === 0 ? '页面标题为空' : tl > 60 ? `标题 ${tl} 字符，超过 60 字符可能被截断` : tl < 15 ? `标题偏短（${tl} 字符），建议 30–60 字符` : `标题长度合适（${tl} 字符）`);
      add(dl >= 50 && dl <= 160, dl === 0 ? '页面描述为空' : dl > 160 ? `描述 ${dl} 字符，超过 160 字符会被截断` : dl < 50 ? `描述偏短（${dl} 字符），建议 70–160 字符` : `描述长度合适（${dl} 字符）`);
      add(/^https:\/\//i.test(url), url ? (/^https:\/\//i.test(url) ? 'Canonical 使用 HTTPS' : 'Canonical 建议使用 HTTPS 绝对地址') : '未填写 Canonical URL');
      add(!!author, author ? '已填写站点名 / 作者' : '建议填写站点名（og:site_name）');
      add(!!img && /^https?:\/\//i.test(img), img ? '已配置分享图 og:image' : '未配置 og:image，分享到社交平台时缺少大图');
      add(!/noindex/i.test(robotsEl.value), /noindex/i.test(robotsEl.value) ? 'robots 包含 noindex，页面不会被收录' : 'robots 允许索引');
      $('#mtChecks', root).innerHTML = checks.join('');
    }
    [titleEl, descEl, urlEl, robotsEl, kwEl, authorEl, imgEl, typeEl].forEach((x) => x.addEventListener('input', K.debounce(run, 80)));
    [robotsEl, typeEl].forEach((x) => x.addEventListener('change', run));
    twEl.addEventListener('change', run);
    $('#mtCopy', root).addEventListener('click', () => ctx.copy(out.value, 'Meta 标签已复制'));
    $('#mtCopyHead', root).addEventListener('click', () => ctx.copy(coreTags, '核心标签已复制'));
    $('#mtReset', root).addEventListener('click', () => {
      titleEl.value = 'cfi.ccwu.cc · 打开就能用的极客工具盒';
      descEl.value = '轻量、免登录、即开即用的在线工具集，包含网络、开发、文本、计算、安全等 332 件小工具。';
      urlEl.value = 'https://cfi.ccwu.cc/'; kwEl.value = '在线工具,工具箱,IP查询,JSON格式化,二维码生成'; authorEl.value = 'cfi.ccwu.cc'; imgEl.value = 'https://cfi.ccwu.cc/og.png'; robotsEl.value = 'index, follow'; typeEl.value = 'website'; twEl.checked = true;
      run();
    });
    run();
  };

  /* ---------- UTM 链接生成器 ---------- */
  BT.utm = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field"><label class="field-label" for="utBase">落地页 URL <span>支持已带查询参数的链接</span></label><input class="input input-mono" id="utBase" type="text" value="https://cfi.ccwu.cc/ip" spellcheck="false"></div>
        <div class="chip-row"><span class="micro-label">渠道预设</span><button class="chip" type="button" data-ut="wechat">微信公众号</button><button class="chip" type="button" data-ut="weibo">微博</button><button class="chip" type="button" data-ut="email">邮件简报</button><button class="chip" type="button" data-ut="ad">付费广告</button><button class="chip" type="button" data-ut="social">社交分享</button></div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="utSource">utm_source <span>来源（必填）</span></label><input class="input input-mono" id="utSource" type="text" value="wechat" spellcheck="false"></div>
          <div class="field grow"><label class="field-label" for="utMedium">utm_medium <span>媒介（必填）</span></label><input class="input input-mono" id="utMedium" type="text" value="social" spellcheck="false"></div>
          <div class="field grow"><label class="field-label" for="utCampaign">utm_campaign <span>活动名称</span></label><input class="input input-mono" id="utCampaign" type="text" value="v2-launch" spellcheck="false"></div>
        </div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="utTerm">utm_term <span>关键词（可选）</span></label><input class="input input-mono" id="utTerm" type="text" value="" placeholder="例如 ip-query" spellcheck="false"></div>
          <div class="field grow"><label class="field-label" for="utContent">utm_content <span>内容区分（可选）</span></label><input class="input input-mono" id="utContent" type="text" value="header-button" placeholder="例如 banner-a" spellcheck="false"></div>
          <div class="field field-narrow"><label class="field-label" for="utCase">大小写</label><select class="select" id="utCase"><option value="lower">统一小写</option><option value="keep">保持原样</option></select></div>
        </div>
        <div class="alert alert-error" id="utError" hidden></div>
        <div class="field"><label class="field-label" for="utOut">生成的 UTM 链接</label><textarea class="textarea textarea-mono" id="utOut" readonly style="min-height:86px" spellcheck="false"></textarea></div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="utCopy">复制链接</button>
          <button class="btn btn-ghost btn-sm" type="button" id="utClear">清空可选参数</button>
          <button class="btn btn-ghost btn-sm" type="button" id="utReset">恢复示例</button>
        </div>
        <div class="stat-tiles" id="utStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">参数明细</span></div><div id="utTable"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">UTM 命名规范</span></div>
            <ul class="plain-list">
              <li><strong>source</strong>：流量来自哪里，如 wechat、weibo、baidu、newsletter。</li>
              <li><strong>medium</strong>：媒介类型，如 social、email、cpc、banner、referral。</li>
              <li><strong>campaign</strong>：具体活动名，如 v2-launch、2026-winter-sale。</li>
              <li><strong>term</strong>：付费搜索关键词；<strong>content</strong>：同一渠道内的 A/B 版本或位置。</li>
              <li>统一小写、用连字符代替空格，避免同一渠道被统计成多个来源；UTM 参数不要用于站内链接。</li>
            </ul>
          </div>
        </div>
      </div>`;
    const baseEl = $('#utBase', root), srcEl = $('#utSource', root), medEl = $('#utMedium', root), cmpEl = $('#utCampaign', root), termEl = $('#utTerm', root), cntEl = $('#utContent', root), caseEl = $('#utCase', root), out = $('#utOut', root), err = $('#utError', root), stats = $('#utStats', root), table = $('#utTable', root);
    const PRESETS = {
      wechat: ['wechat', 'social', 'v2-launch', '', 'article-link'],
      weibo: ['weibo', 'social', 'v2-launch', '', 'post'],
      email: ['newsletter', 'email', '2026-dec-digest', '', 'cta-button'],
      ad: ['baidu', 'cpc', 'brand-ip-query', 'ip 查询', 'ad-a'],
      social: ['x', 'social', 'v2-launch', '', 'share-card'],
    };
    function run() {
      err.hidden = true;
      const raw = baseEl.value.trim();
      if (!raw) { err.textContent = '请输入落地页 URL。'; err.hidden = false; out.value = ''; stats.innerHTML = ''; table.innerHTML = ''; return; }
      let u;
      try { u = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw); } catch (e) { err.textContent = 'URL 格式不正确，请输入完整链接，例如 https://cfi.ccwu.cc/ip。'; err.hidden = false; out.value = ''; stats.innerHTML = ''; table.innerHTML = ''; return; }
      const lower = caseEl.value === 'lower';
      const norm = (s) => { let v = s.trim(); if (lower) v = v.toLowerCase(); return v; };
      const params = [['utm_source', norm(srcEl.value)], ['utm_medium', norm(medEl.value)], ['utm_campaign', norm(cmpEl.value)], ['utm_term', termEl.value.trim()], ['utm_content', cntEl.value.trim()]];
      const missing = [];
      ['utm_source', 'utm_medium', 'utm_campaign'].forEach((k) => { const p = params.find((x) => x[0] === k); if (!p || !p[1]) missing.push(k); });
      if (missing.length) { err.textContent = '以下推广必填参数为空：' + missing.join('、') + '。'; err.hidden = false; }
      params.forEach(([k, v]) => { if (v) u.searchParams.set(k, v); });
      out.value = u.toString();
      const active = params.filter((p) => p[1]);
      stats.innerHTML = K.statTiles([
        ['链接总长度', String(u.toString().length) + ' 字符', u.toString().length > 200 ? '偏长，部分平台可能截断' : '长度适中'],
        ['有效参数', String(active.length) + ' / 5', 'source / medium / campaign / term / content'],
        ['完整状态', missing.length ? '缺少必填参数' : '参数完整', missing.length ? missing.join('、') : '可用于推广投放'],
        ['原链接参数', String(u.searchParams.size - active.length > 0 ? u.searchParams.size - active.length : 0) + ' 个', '已保留原有查询参数'],
      ], 2);
      table.innerHTML = K.table(['参数', '值', '作用'], [
        ...[['utm_source', srcEl.value.trim(), '来源'], ['utm_medium', medEl.value.trim(), '媒介'], ['utm_campaign', cmpEl.value.trim(), '活动'], ['utm_term', termEl.value.trim(), '关键词'], ['utm_content', cntEl.value.trim(), '内容 / 版本']].map(([k, v, d]) => `<tr><td class="mono">${k}</td><td class="mono">${v ? esc(v) : '<span class="hint">未设置</span>'}</td><td>${d}</td></tr>`),
        ...Array.from(u.searchParams.entries()).filter(([k]) => !k.startsWith('utm_')).map(([k, v]) => `<tr><td class="mono">${esc(k)}</td><td class="mono">${esc(v)}</td><td><span class="badge">原有参数</span></td></tr>`),
      ].join(''));
    }
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-ut]') : null;
      if (!b) return;
      const p = PRESETS[b.dataset.ut];
      [srcEl.value, medEl.value, cmpEl.value, termEl.value, cntEl.value] = p;
      run();
    });
    [baseEl, srcEl, medEl, cmpEl, termEl, cntEl, caseEl].forEach((x) => x.addEventListener('input', K.debounce(run, 100)));
    caseEl.addEventListener('change', run);
    $('#utCopy', root).addEventListener('click', () => ctx.copy(out.value, out.value ? 'UTM 链接已复制' : '还没有生成链接'));
    $('#utClear', root).addEventListener('click', () => { termEl.value = ''; cntEl.value = ''; run(); });
    $('#utReset', root).addEventListener('click', () => { baseEl.value = 'https://cfi.ccwu.cc/ip'; [srcEl.value, medEl.value, cmpEl.value, termEl.value, cntEl.value] = PRESETS.wechat; caseEl.value = 'lower'; run(); });
    run();
  };

  /* ---------- Sitemap 生成器 ---------- */
  BT.sitemapgen = function (root, ctx) {
    const SAMPLE = 'https://cfi.ccwu.cc/\nhttps://cfi.ccwu.cc/ip\nhttps://cfi.ccwu.cc/dns\nhttps://cfi.ccwu.cc/json | 2026-12-23 | weekly | 0.9\nhttps://cfi.ccwu.cc/qr';
    root.innerHTML = `
      <div class="panel">
        <div class="grid-2">
          <div class="field">
            <label class="field-label" for="smIn">页面 URL 列表 <span>每行一条；可选：URL | lastmod | changefreq | priority</span></label>
            <textarea class="textarea textarea-mono" id="smIn" style="min-height:220px" spellcheck="false">${esc(SAMPLE)}</textarea>
          </div>
          <div class="field">
            <label class="field-label" for="smOut">sitemap.xml 输出</label>
            <textarea class="textarea textarea-mono" id="smOut" readonly style="min-height:220px" spellcheck="false"></textarea>
          </div>
        </div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="smFreq">默认 changefreq</label><select class="select select-sm" id="smFreq"><option value="">不输出</option><option value="daily">daily 每天</option><option value="weekly" selected>weekly 每周</option><option value="monthly">monthly 每月</option><option value="yearly">yearly 每年</option><option value="always">always</option><option value="never">never</option></select></div>
          <div class="field opt-field"><label class="field-label" for="smPrio">默认 priority</label><input class="input input-sm input-num" id="smPrio" type="number" min="0" max="1" step="0.1" value="0.8"></div>
          <label class="switch" for="smLast"><input type="checkbox" id="smLast" checked><span class="switch-track" aria-hidden="true"></span><span>未指定时使用今天作为 lastmod</span></label>
          <label class="switch" for="smDedup"><input type="checkbox" id="smDedup" checked><span class="switch-track" aria-hidden="true"></span><span>自动去重</span></label>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="smCopy">复制 XML</button>
          <button class="btn btn-ghost btn-sm" type="button" id="smDownload">下载 sitemap.xml</button>
          <button class="btn btn-ghost btn-sm" type="button" id="smClear">清空</button>
        </div>
        <div class="alert alert-error" id="smError" hidden></div>
        <div class="stat-tiles" id="smStats"></div>
        <div class="result-box"><div class="result-head"><span class="result-title">解析预览</span><span class="hint">前 30 条</span></div><div id="smTable"></div></div>
        <p class="hint">sitemap.xml 可放在网站根目录并提交给 Google Search Console / Bing Webmaster Tools。单个 sitemap 最多 50,000 条 URL、未压缩不超过 50MB；超过时请拆分并在 sitemap index 中引用。生成后别忘了在 robots.txt 中写上 <code>Sitemap: https://cfi.ccwu.cc/sitemap.xml</code>。</p>
      </div>`;
    const input = $('#smIn', root), out = $('#smOut', root), freqEl = $('#smFreq', root), prioEl = $('#smPrio', root), lastEl = $('#smLast', root), dedupEl = $('#smDedup', root), err = $('#smError', root), stats = $('#smStats', root), table = $('#smTable', root);
    const FREQS = ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'];
    function today() { const d = new Date(); return `${d.getFullYear()}-${K.pad2(d.getMonth() + 1)}-${K.pad2(d.getDate())}`; }
    function xmlEsc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function run() {
      err.hidden = true;
      const defFreq = freqEl.value, defPrio = Math.max(0, Math.min(1, Number(prioEl.value) || 0)), useToday = lastEl.checked, dedup = dedupEl.checked;
      const lines = input.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      const entries = [], invalid = [], seen = new Set();
      lines.forEach((line) => {
        const parts = line.split('|').map((s) => s.trim());
        const rawUrl = parts[0];
        let url;
        try { url = new URL(rawUrl); } catch (e) { invalid.push(line); return; }
        if (!/^https?:$/.test(url.protocol)) { invalid.push(line); return; }
        const loc = url.toString();
        if (dedup) { if (seen.has(loc)) return; seen.add(loc); }
        let lastmod = parts[1] || (useToday ? today() : '');
        if (lastmod && !/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) { invalid.push(line + '（lastmod 应为 YYYY-MM-DD）'); lastmod = ''; }
        let changefreq = parts[2] || defFreq;
        if (changefreq && FREQS.indexOf(changefreq) < 0) { changefreq = defFreq; }
        let priority = parts[3] !== undefined && parts[3] !== '' ? Number(parts[3]) : defPrio;
        if (!Number.isFinite(priority) || priority < 0 || priority > 1) priority = defPrio;
        entries.push({ loc, lastmod, changefreq, priority });
      });
      if (invalid.length) { err.textContent = '发现 ' + invalid.length + ' 行无法解析：' + invalid.slice(0, 3).join('；'); err.hidden = false; }
      const xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
      entries.forEach((e) => {
        xml.push('  <url>');
        xml.push('    <loc>' + xmlEsc(e.loc) + '</loc>');
        if (e.lastmod) xml.push('    <lastmod>' + e.lastmod + '</lastmod>');
        if (e.changefreq) xml.push('    <changefreq>' + e.changefreq + '</changefreq>');
        if (Number.isFinite(e.priority)) xml.push('    <priority>' + e.priority.toFixed(1) + '</priority>');
        xml.push('  </url>');
      });
      xml.push('</urlset>');
      out.value = entries.length ? xml.join('\n') + '\n' : '';
      stats.innerHTML = K.statTiles([
        ['有效 URL', String(entries.length), '去重后' + (dedup ? '（已开启去重）' : '')],
        ['输入行数', String(lines.length), invalid.length ? invalid.length + ' 行无效' : '全部解析成功'],
        ['XML 大小', K.fmtBytes(K.bytes(out.value).length), out.value.split('\n').length + ' 行'],
        ['默认规则', defFreq || '不输出', 'priority ' + defPrio.toFixed(1) + (useToday ? ' · lastmod 今日' : '')],
      ], 0);
      table.innerHTML = entries.length ? K.table(['#', 'URL', 'lastmod', 'changefreq', 'priority'], entries.slice(0, 30).map((e, i) => `<tr><td class="mono">${i + 1}</td><td class="mono" style="word-break:break-all">${esc(e.loc)}</td><td class="mono">${e.lastmod || '—'}</td><td class="mono">${e.changefreq || '—'}</td><td class="mono">${Number.isFinite(e.priority) ? e.priority.toFixed(1) : '—'}</td></tr>`).join('')) : '<div class="empty-state"><strong>还没有有效 URL</strong><span>在上方每行输入一个以 http(s):// 开头的页面地址。</span></div>';
    }
    input.addEventListener('input', K.debounce(run, 180));
    root.addEventListener('change', (e) => { if (e.target instanceof Element && (e.target.closest('.opt-bar') || e.target === input)) run(); });
    $('#smCopy', root).addEventListener('click', () => ctx.copy(out.value, out.value ? 'sitemap.xml 已复制' : '还没有可复制的 XML'));
    $('#smDownload', root).addEventListener('click', () => { if (!out.value) { ctx.toast('还没有生成 sitemap'); return; } ctx.download('sitemap.xml', out.value, 'application/xml;charset=utf-8'); });
    $('#smClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    run();
  };

  /* ---------- OG 社交分享卡片预览 ---------- */
  BT.opengraph = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="grid-2">
          <div>
            <div class="field"><label class="field-label" for="ogTitle">分享标题 <span id="ogTitleN">0 字符</span></label><input class="input" id="ogTitle" type="text" value="cfi.ccwu.cc · 打开就能用的极客工具盒"></div>
            <div class="field"><label class="field-label" for="ogDesc">分享描述 <span id="ogDescN">0 字符</span></label><textarea class="textarea" id="ogDesc" rows="3">14 只小盒子、332 件在线工具，免登录、即开即用。</textarea></div>
            <div class="form-row">
              <div class="field grow"><label class="field-label" for="ogUrl">页面 URL</label><input class="input input-mono" id="ogUrl" type="text" value="https://cfi.ccwu.cc/" spellcheck="false"></div>
              <div class="field grow"><label class="field-label" for="ogSite">站点名称</label><input class="input" id="ogSite" type="text" value="cfi.ccwu.cc"></div>
            </div>
            <div class="form-row">
              <div class="field grow"><label class="field-label" for="ogImage">图片 URL <span>建议 1200×630</span></label><input class="input input-mono" id="ogImage" type="text" value="https://cfi.ccwu.cc/og.png" spellcheck="false"></div>
              <div class="field field-narrow"><label class="field-label" for="ogCard">Twitter Card</label><select class="select" id="ogCard"><option value="summary_large_image">大图</option><option value="summary">小图</option></select></div>
              <div class="field field-narrow"><label class="field-label" for="ogTw">@账号</label><input class="input" id="ogTw" type="text" placeholder="@cficcwucc" spellcheck="false"></div>
            </div>
          </div>
          <div>
            <div class="og-preview">
              <div class="og-preview-label">TG / Facebook / 微信卡片预览</div>
              <div class="og-card">
                <div class="og-card-img" id="ogImgBox"><img id="ogImg" alt="分享图预览" referrerpolicy="no-referrer"></div>
                <div class="og-card-body">
                  <div class="og-card-domain" id="ogDomain">cfi.ccwu.cc</div>
                  <div class="og-card-title" id="ogCardTitle">—</div>
                  <div class="og-card-desc" id="ogCardDesc">—</div>
                </div>
              </div>
              <div class="og-tw" id="ogTwBox"><span class="og-tw-avatar">B</span><div><strong id="ogTwTitle">—</strong><small id="ogTwDesc">—</small><em id="ogTwDomain">cfi.ccwu.cc</em></div></div>
            </div>
          </div>
        </div>
        <div class="field" style="margin-top:12px"><label class="field-label" for="ogOut">Open Graph / Twitter 标签</label><textarea class="textarea textarea-mono" id="ogOut" readonly style="min-height:180px" spellcheck="false"></textarea></div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="ogCopy">复制标签</button><button class="btn btn-ghost btn-sm" type="button" id="ogReset">恢复示例</button><button class="btn btn-ghost btn-sm" type="button" id="ogTestImg">使用占位图测试</button></div>
        <p class="hint">Open Graph 标签写在 <code>&lt;head&gt;</code> 中，社交平台抓取时会以 og:image、og:title、og:description 渲染分享卡片。图片必须是可公开访问的绝对 HTTPS 地址，推荐 1200×630（1.91:1）。国内平台通常还会读取页面 title 与 description。</p>
      </div>`;
    const titleEl = $('#ogTitle', root), descEl = $('#ogDesc', root), urlEl = $('#ogUrl', root), siteEl = $('#ogSite', root), imgEl = $('#ogImage', root), cardEl = $('#ogCard', root), twEl = $('#ogTw', root), out = $('#ogOut', root);
    const DEMO_IMG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#F4F5F3"/><rect x="72" y="72" width="1056" height="486" fill="none" stroke="#111" stroke-width="3"/><rect x="150" y="350" width="330" height="150" fill="#111"/><rect x="170" y="315" width="290" height="40" fill="#D4FF33"/><rect x="270" y="275" width="90" height="45" fill="#D4FF33"/><g fill="#D4FF33"><rect x="560" y="170" width="36" height="36"/><rect x="630" y="210" width="24" height="24"/><rect x="720" y="150" width="48" height="48"/><rect x="810" y="220" width="30" height="30"/><rect x="540" y="260" width="20" height="20"/><rect x="760" y="290" width="26" height="26"/></g><text x="150" y="235" font-family="monospace" font-weight="700" font-size="72" fill="#111">cfi.ccwu.cc</text></svg>');
    function run() {
      const title = titleEl.value.trim(), desc = descEl.value.trim(), url = urlEl.value.trim(), site = siteEl.value.trim(), img = imgEl.value.trim(), card = cardEl.value, tw = twEl.value.trim();
      $('#ogTitleN', root).textContent = Array.from(title).length + ' 字符';
      $('#ogDescN', root).textContent = Array.from(desc).length + ' 字符';
      let domain = site || 'cfi.ccwu.cc';
      try { domain = new URL(url).hostname.toUpperCase(); } catch (e) { /* keep site */ }
      $('#ogDomain', root).textContent = domain;
      $('#ogCardTitle', root).textContent = title || '未填写标题';
      $('#ogCardDesc', root).textContent = desc || '未填写描述';
      $('#ogTwTitle', root).textContent = title || '未填写标题';
      $('#ogTwDesc', root).textContent = desc || '未填写描述';
      $('#ogTwDomain', root).textContent = domain;
      const imgElDom = $('#ogImg', root);
      if (img) { imgElDom.src = img; imgElDom.style.display = 'block'; } else { imgElDom.removeAttribute('src'); imgElDom.style.display = 'none'; }
      imgElDom.onerror = () => { $('#ogImgBox', root).classList.add('is-broken'); };
      imgElDom.onload = () => { $('#ogImgBox', root).classList.remove('is-broken'); };
      const tags = [];
      if (title) tags.push(`<meta property="og:title" content="${esc(title)}">`);
      if (desc) tags.push(`<meta property="og:description" content="${esc(desc)}">`);
      tags.push(`<meta property="og:type" content="website">`);
      if (url) tags.push(`<meta property="og:url" content="${esc(url)}">`);
      if (site) tags.push(`<meta property="og:site_name" content="${esc(site)}">`);
      if (img) { tags.push(`<meta property="og:image" content="${esc(img)}">`); tags.push(`<meta property="og:image:width" content="1200">`); tags.push(`<meta property="og:image:height" content="630">`); }
      tags.push('');
      tags.push(`<meta name="twitter:card" content="${card}">`);
      if (title) tags.push(`<meta name="twitter:title" content="${esc(title)}">`);
      if (desc) tags.push(`<meta name="twitter:description" content="${esc(desc)}">`);
      if (img) tags.push(`<meta name="twitter:image" content="${esc(img)}">`);
      if (tw) tags.push(`<meta name="twitter:site" content="${esc(tw)}">`);
      out.value = tags.join('\n') + '\n';
    }
    [titleEl, descEl, urlEl, siteEl, imgEl, twEl].forEach((x) => x.addEventListener('input', K.debounce(run, 100)));
    cardEl.addEventListener('change', run);
    $('#ogCopy', root).addEventListener('click', () => ctx.copy(out.value, '分享标签已复制'));
    $('#ogTestImg', root).addEventListener('click', () => { imgEl.value = DEMO_IMG; run(); });
    $('#ogReset', root).addEventListener('click', () => { titleEl.value = 'cfi.ccwu.cc · 打开就能用的极客工具盒'; descEl.value = '14 只小盒子、332 件在线工具，免登录、即开即用。'; urlEl.value = 'https://cfi.ccwu.cc/'; siteEl.value = 'cfi.ccwu.cc'; imgEl.value = 'https://cfi.ccwu.cc/og.png'; cardEl.value = 'summary_large_image'; twEl.value = ''; run(); });
    run();
  };

  /* ---------- 占位图生成器 ---------- */
  BT.placeholder = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="phW">宽度（px）</label><input class="input input-mono" id="phW" type="number" min="16" max="2400" step="1" value="600"></div>
          <div class="field grow"><label class="field-label" for="phH">高度（px）</label><input class="input input-mono" id="phH" type="number" min="16" max="2400" step="1" value="400"></div>
          <div class="field grow"><label class="field-label" for="phBg">背景色</label><input class="input input-mono" id="phBg" type="text" value="#F4F5F3" maxlength="9"></div>
          <div class="field grow"><label class="field-label" for="phFg">文字色</label><input class="input input-mono" id="phFg" type="text" value="#111111" maxlength="9"></div>
          <div class="field grow"><label class="field-label" for="phFmt">格式</label><select class="select" id="phFmt"><option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option></select></div>
        </div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="phText">显示文字 <span>留空自动显示尺寸</span></label><input class="input" id="phText" type="text" value="cfi.ccwu.cc" maxlength="60"></div>
          <div class="field field-narrow"><label class="field-label" for="phSize">字号（0 自动）</label><input class="input input-mono" id="phSize" type="number" min="0" max="400" value="0"></div>
          <div class="field field-narrow"><label class="field-label" for="phBorder">边框</label><select class="select" id="phBorder"><option value="none">无边框</option><option value="1" selected>1px 实线</option><option value="2">2px 实线</option></select></div>
          <label class="switch" for="phGrid"><input type="checkbox" id="phGrid" checked><span class="switch-track" aria-hidden="true"></span><span>点阵装饰</span></label>
        </div>
        <div class="chip-row"><span class="micro-label">常用尺寸</span><button class="chip" type="button" data-ph-wh="1200,630">OG 1200×630</button><button class="chip" type="button" data-ph-wh="1920,1080">16:9 1920×1080</button><button class="chip" type="button" data-ph-wh="800,800">1:1 800×800</button><button class="chip" type="button" data-ph-wh="400,300">4:3 400×300</button><button class="chip" type="button" data-ph-wh="300,600">广告 300×600</button></div>
        <div class="placeholder-stage"><img id="phImg" alt="占位图预览"></div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="phDownload">下载图片</button>
          <button class="btn btn-ghost btn-sm" type="button" id="phCopyData">复制 Data URL</button>
          <button class="btn btn-ghost btn-sm" type="button" id="phCopyHtml">复制 &lt;img&gt; 标签</button>
        </div>
        <div class="stat-tiles" id="phStats"></div>
        <p class="hint">图片完全在浏览器本地用 Canvas 绘制，不会上传到任何服务器。JPEG 不支持透明背景；颜色支持 #RGB / #RRGGBB / 常见颜色名。Data URL 适合小尺寸占位图直接内联到 HTML 或 CSS。</p>
      </div>`;
    const wEl = $('#phW', root), hEl = $('#phH', root), bgEl = $('#phBg', root), fgEl = $('#phFg', root), fmtEl = $('#phFmt', root), textEl = $('#phText', root), sizeEl = $('#phSize', root), borderEl = $('#phBorder', root), gridEl = $('#phGrid', root), imgEl = $('#phImg', root), stats = $('#phStats', root);
    let lastData = '', lastW = 600, lastH = 400, lastMime = 'image/png';
    function safeColor(c, fallback) { const t = c.trim(); const test = document.createElement('canvas').getContext('2d'); test.fillStyle = '#000'; test.fillStyle = t; return test.fillStyle === '#000000' && t.toLowerCase() !== '#000' && t.toLowerCase() !== '#000000' && t.toLowerCase() !== 'black' ? fallback : test.fillStyle; }
    function run() {
      const w = Math.max(16, Math.min(2400, Math.floor(Number(wEl.value) || 600)));
      const h = Math.max(16, Math.min(2400, Math.floor(Number(hEl.value) || 400)));
      const mime = fmtEl.value;
      const bg = safeColor(bgEl.value, '#F4F5F3'), fg = safeColor(fgEl.value, '#111111');
      const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
      const c = canvas.getContext('2d');
      if (mime === 'image/jpeg') { c.fillStyle = bg; c.fillRect(0, 0, w, h); }
      else { c.fillStyle = bg; c.fillRect(0, 0, w, h); }
      // dot grid
      if (gridEl.checked && w >= 100 && h >= 100) {
        c.fillStyle = 'rgba(17,17,17,0.12)';
        for (let y = 12; y < h; y += 22) for (let x = 12; x < w; x += 22) c.fillRect(x, y, 2, 2);
      }
      // border
      const bw = Number(borderEl.value) || 0;
      if (bw) { c.strokeStyle = fg; c.lineWidth = bw; c.strokeRect(bw / 2, bw / 2, w - bw, h - bw); }
      // text
      const label = textEl.value.trim() || `${w} × ${h}`;
      let fs = parseInt(sizeEl.value, 10) || 0;
      if (!fs) fs = Math.max(14, Math.min(Math.floor(w / Math.max(5, label.length * 0.62)), Math.floor(h / 4)));
      c.font = '700 ' + fs + 'px "JetBrains Mono", "Space Grotesk", ui-monospace, Menlo, Consolas, monospace';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fg;
      const maxW = w - Math.max(24, w * 0.12);
      const measured = c.measureText(label).width;
      if (measured > maxW) { fs = Math.max(10, Math.floor(fs * maxW / measured)); c.font = '700 ' + fs + 'px "JetBrains Mono", "Space Grotesk", ui-monospace, Menlo, Consolas, monospace'; }
      c.fillText(label, w / 2, h / 2);
      lastData = canvas.toDataURL(mime, 0.92);
      lastW = w; lastH = h; lastMime = mime;
      imgEl.src = lastData;
      const bytes = Math.round((lastData.length - lastData.indexOf(',') - 1) * 0.75);
      stats.innerHTML = K.statTiles([
        ['尺寸', w + ' × ' + h + ' px', (w * h).toLocaleString('en-US') + ' 像素'],
        ['格式', mime.split('/')[1].toUpperCase(), 'Canvas 实时生成'],
        ['Data URL 体积', K.fmtBytes(bytes), '约 ' + K.fmtBytes(bytes * 1.37) + ' Base64'],
        ['宽高比', (w / h).toFixed(2) + ' : 1', w > h ? '横图' : w < h ? '竖图' : '方图'],
      ], 0);
    }
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-ph-wh]') : null;
      if (b) { const [w, h] = b.dataset.phWh.split(','); wEl.value = w; hEl.value = h; run(); }
    });
    [wEl, hEl, bgEl, fgEl, fmtEl, textEl, sizeEl, borderEl].forEach((x) => x.addEventListener('input', K.debounce(run, 120)));
    [fmtEl, borderEl].forEach((x) => x.addEventListener('change', run));
    gridEl.addEventListener('change', run);
    $('#phDownload', root).addEventListener('click', () => {
      const ext = lastMime === 'image/png' ? 'png' : lastMime === 'image/jpeg' ? 'jpg' : 'webp';
      const a = document.createElement('a'); a.href = lastData; a.download = `placeholder-${lastW}x${lastH}.${ext}`; document.body.appendChild(a); a.click(); a.remove();
      ctx.toast('占位图已开始下载');
    });
    $('#phCopyData', root).addEventListener('click', () => ctx.copy(lastData, 'Data URL 已复制'));
    $('#phCopyHtml', root).addEventListener('click', () => ctx.copy(`<img src="${lastData}" width="${lastW}" height="${lastH}" alt="placeholder">`, '<img> 标签已复制'));
    run();
  };

  /* ---------- .htaccess 生成器 ---------- */
  BT.htaccess = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="htDomain">站点域名 <span>用于跳转与 HSTS，不含协议</span></label><input class="input input-mono" id="htDomain" type="text" value="cfi.ccwu.cc" spellcheck="false"></div>
          <div class="field field-narrow"><label class="field-label" for="htWww">www 处理</label><select class="select" id="htWww"><option value="none">不处理</option><option value="strip">去掉 www</option><option value="add">强制加 www</option></select></div>
          <div class="field field-narrow"><label class="field-label" for="ht404">自定义 404 路径</label><input class="input input-mono" id="ht404" type="text" value="/404.html" spellcheck="false"></div>
        </div>
        <div class="opt-bar">
          <label class="switch" for="htHttps"><input type="checkbox" id="htHttps" checked><span class="switch-track" aria-hidden="true"></span><span>强制 HTTPS</span></label>
          <label class="switch" for="htHsts"><input type="checkbox" id="htHsts" checked><span class="switch-track" aria-hidden="true"></span><span>HSTS 头（1 年）</span></label>
          <label class="switch" for="htGzip"><input type="checkbox" id="htGzip" checked><span class="switch-track" aria-hidden="true"></span><span>Gzip / Deflate 压缩</span></label>
          <label class="switch" for="htCache"><input type="checkbox" id="htCache" checked><span class="switch-track" aria-hidden="true"></span><span>静态资源缓存</span></label>
          <label class="switch" for="htIndexes"><input type="checkbox" id="htIndexes" checked><span class="switch-track" aria-hidden="true"></span><span>禁止目录列表</span></label>
          <label class="switch" for="htErr404"><input type="checkbox" id="htErr404" checked><span class="switch-track" aria-hidden="true"></span><span>自定义 404 页面</span></label>
          <label class="switch" for="htCors"><input type="checkbox" id="htCors"><span class="switch-track" aria-hidden="true"></span><span>允许跨域（CORS）</span></label>
          <label class="switch" for="htSecurity"><input type="checkbox" id="htSecurity" checked><span class="switch-track" aria-hidden="true"></span><span>基础安全响应头</span></label>
        </div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="htOut">.htaccess 输出</label><textarea class="textarea textarea-mono" id="htOut" readonly style="min-height:440px" spellcheck="false"></textarea></div>
          <div class="result-box"><div class="result-head"><span class="result-title">配置说明</span></div>
            <ul class="plain-list">
              <li>适用于 Apache 2.4 + mod_rewrite / mod_deflate / mod_headers / mod_expires，需服务器允许 <code>AllowOverride All</code>。</li>
              <li>修改 .htaccess 会立即生效；语法错误可能导致 500，请先备份原文件。</li>
              <li>Cloudflare Pages / Netlify / Vercel 不读取 .htaccess，请改用 <code>_headers</code> 与 <code>_redirects</code>。</li>
              <li>强制 HTTPS 与 HSTS 请在确认证书正常后再同时启用。</li>
              <li>若使用 LiteSpeed 或 OpenLiteSpeed，大部分规则同样兼容。</li>
            </ul>
            <div class="panel-note" id="htInfo" style="margin-top:10px"></div>
          </div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="htCopy">复制 .htaccess</button>
          <button class="btn btn-ghost btn-sm" type="button" id="htDownload">下载文件</button>
          <button class="btn btn-ghost btn-sm" type="button" id="htReset">恢复默认</button>
        </div>
        <div class="alert alert-error" id="htError" hidden></div>
        <p class="hint">生成的规则按功能分块并带注释，可按需删减。启用缓存前请确认静态资源文件名带版本号或哈希，避免更新后用户拿到旧文件。</p>
      </div>`;
    const domainEl = $('#htDomain', root), wwwEl = $('#htWww', root), p404El = $('#ht404', root), out = $('#htOut', root), err = $('#htError', root), info = $('#htInfo', root);
    function run() {
      err.hidden = true;
      const domain = domainEl.value.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
      if (!domain) { err.textContent = '请填写站点域名。'; err.hidden = false; out.value = ''; return; }
      const blocks = [];
      blocks.push('# ==========================================\n# .htaccess for ' + domain.toUpperCase() + '\n# Generated by https://cfi.ccwu.cc/htaccess\n# ==========================================');
      if ($('#htIndexes', root).checked) blocks.push('# 禁止目录列表\nOptions -Indexes');
      if ($('#htHttps', root).checked) blocks.push('# 强制 HTTPS\n<IfModule mod_rewrite.c>\n  RewriteEngine On\n  RewriteCond %{HTTPS} !=on\n  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]\n</IfModule>');
      const www = wwwEl.value;
      if (www === 'strip' && !/^www\./i.test(domain)) blocks.push('# 去掉 www\n<IfModule mod_rewrite.c>\n  RewriteEngine On\n  RewriteCond %{HTTP_HOST} ^www\\.(.+)$ [NC]\n  RewriteRule ^ https://%1%{REQUEST_URI} [L,R=301]\n</IfModule>');
      if (www === 'add' && !/^www\./i.test(domain)) blocks.push('# 强制 www\n<IfModule mod_rewrite.c>\n  RewriteEngine On\n  RewriteCond %{HTTP_HOST} !^www\\. [NC]\n  RewriteRule ^ https://www.' + domain.replace(/\./g, '\\.') + '%{REQUEST_URI} [L,R=301]\n</IfModule>');
      if ($('#htErr404', root).checked) {
        const p = p404El.value.trim() || '/404.html';
        blocks.push('# 自定义 404\nErrorDocument 404 ' + p);
      }
      if ($('#htGzip', root).checked) blocks.push('# Gzip / Deflate 压缩\n<IfModule mod_deflate.c>\n  AddOutputFilterByType DEFLATE text/html text/plain text/css text/xml\n  AddOutputFilterByType DEFLATE application/javascript application/json application/xml\n  AddOutputFilterByType DEFLATE image/svg+xml font/woff2\n</IfModule>');
      if ($('#htCache', root).checked) blocks.push('# 静态资源缓存\n<IfModule mod_expires.c>\n  ExpiresActive On\n  ExpiresByType text/css "access plus 7 days"\n  ExpiresByType application/javascript "access plus 7 days"\n  ExpiresByType image/png "access plus 30 days"\n  ExpiresByType image/jpeg "access plus 30 days"\n  ExpiresByType image/webp "access plus 30 days"\n  ExpiresByType image/svg+xml "access plus 30 days"\n  ExpiresByType font/woff2 "access plus 1 year"\n  ExpiresByType text/html "access plus 0 seconds"\n</IfModule>');
      if ($('#htSecurity', root).checked) blocks.push('# 基础安全响应头\n<IfModule mod_headers.c>\n  Header always set X-Content-Type-Options "nosniff"\n  Header always set X-Frame-Options "SAMEORIGIN"\n  Header always set Referrer-Policy "strict-origin-when-cross-origin"\n  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=()"\n</IfModule>');
      if ($('#htHsts', root).checked) blocks.push('# HSTS（确认 HTTPS 正常后再启用）\n<IfModule mod_headers.c>\n  Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains" env=HTTPS\n</IfModule>');
      if ($('#htCors', root).checked) blocks.push('# 允许跨域访问静态资源\n<IfModule mod_headers.c>\n  Header always set Access-Control-Allow-Origin "*"\n  Header always set Access-Control-Allow-Methods "GET, HEAD, OPTIONS"\n  Header always set Access-Control-Allow-Headers "Content-Type, Range"\n</IfModule>');
      out.value = blocks.join('\n\n') + '\n';
      const count = ($('#htIndexes', root).checked ? 1 : 0) + ($('#htHttps', root).checked ? 1 : 0) + (www !== 'none' ? 1 : 0) + ($('#htErr404', root).checked ? 1 : 0) + ($('#htGzip', root).checked ? 1 : 0) + ($('#htCache', root).checked ? 1 : 0) + ($('#htSecurity', root).checked ? 1 : 0) + ($('#htHsts', root).checked ? 1 : 0) + ($('#htCors', root).checked ? 1 : 0);
      info.innerHTML = `已启用 <strong>${count}</strong> 项配置，约 ${out.value.split('\n').length} 行。` + ($('#htHttps', root).checked && www === 'strip' ? ' 已同时启用 HTTPS 与去 www，两条规则会按顺序执行。' : '') + ($('#htCache', root).checked ? ' 缓存策略：HTML 不缓存，字体 1 年，图片 30 天。' : '');
    }
    root.addEventListener('input', K.debounce((e) => { if (!(e.target instanceof Element) || !e.target.closest('.panel-actions')) run(); }, 100));
    root.addEventListener('change', run);
    $('#htCopy', root).addEventListener('click', () => ctx.copy(out.value, '.htaccess 已复制'));
    $('#htDownload', root).addEventListener('click', () => ctx.download('htaccess.txt', out.value, 'text/plain;charset=utf-8'));
    $('#htReset', root).addEventListener('click', () => {
      domainEl.value = 'cfi.ccwu.cc'; wwwEl.value = 'none'; p404El.value = '/404.html';
      $('#htHttps', root).checked = true; $('#htHsts', root).checked = true; $('#htGzip', root).checked = true; $('#htCache', root).checked = true; $('#htIndexes', root).checked = true; $('#htErr404', root).checked = true; $('#htCors', root).checked = false; $('#htSecurity', root).checked = true;
      run();
    });
    run();
  };

  /* ---------- HTML 压缩 ---------- */
  BT.htmlmin = function (root, ctx) {
    const SAMPLE = '<!doctype html>\n<html lang="zh-CN">\n<head>\n  <!-- 页面样式 -->\n  <meta charset="utf-8">\n  <title>cfi.ccwu.cc</title>\n  <style>\n    body { margin: 0; font-family: system-ui; }\n  </style>\n</head>\n<body>\n  <main class="box">\n    <h1>打开百宝箱</h1>\n    <p>轻量、免登录、即开即用的工具集。</p>\n  </main>\n  <script>\n    console.log("hello box");\n  </script>\n</body>\n</html>';
    K.textTransform(root, ctx, {
      prefix: 'hmin',
      inputLabel: 'HTML 源码',
      outputLabel: '压缩结果',
      tall: true, outTall: true,
      defaultInput: SAMPLE,
      placeholder: '粘贴 HTML 源码…',
      options: [
        { id: 'hminComment', type: 'check', label: '移除注释', def: true },
        { id: 'hminSpace', type: 'check', label: '折叠标签间空白', def: true },
        { id: 'hminInline', type: 'check', label: '保留内联标签前的空格', def: true },
      ],
      run(input, o) {
        if (!input.trim()) return { out: '', stats: [] };
        const tokens = input.match(/<!--[\s\S]*?-->|<!doctype[^>]*>|<\/?[A-Za-z][^>]*>|[^<]+/gi) || [];
        const RAW = new Set(['pre', 'textarea', 'script', 'style']);
        let raw = null, res = '';
        for (const tk of tokens) {
          if (raw) { res += tk; if (new RegExp('</' + raw + '\\s*>', 'i').test(tk)) raw = null; continue; }
          if (/^<!--/.test(tk)) {
            if (!o.hminComment || /^<!--\[if|^<!--<!\[endif/i.test(tk)) res += tk;
            continue;
          }
          if (/^<!doctype/i.test(tk)) { res += tk.trim(); continue; }
          const mo = tk.match(/^<([A-Za-z][A-Za-z0-9-]*)\b/);
          if (mo && RAW.has(mo[1].toLowerCase()) && !/\/>$/.test(tk)) { raw = mo[1].toLowerCase(); res += tk; continue; }
          if (/^</.test(tk)) { res += tk.replace(/\s+/g, ' ').replace(/\s+>/, '>').trim(); continue; }
          let txt = tk.replace(/\s+/g, ' ');
          if (o.hminSpace) { if (/^\s+$/.test(tk)) continue; txt = txt.trim(); }
          if (!txt) continue;
          res += txt;
        }
        let out = res;
        if (o.hminSpace) out = out.replace(/>\s+</g, '><').replace(/\s{2,}/g, (m, off) => {
          const around = out.slice(Math.max(0, off - 1), off + m.length + 1);
          if (/>\s+</.test(around) || /[\u4e00-\u9fff]/.test(around)) return m;
          return ' ';
        });
        const a = K.bytes(input).length, b = K.bytes(out).length;
        return {
          out,
          inMeta: a.toLocaleString('en-US') + ' B',
          outMeta: b.toLocaleString('en-US') + ' B',
          stats: [
            ['原始大小', K.fmtBytes(a), a.toLocaleString('en-US') + ' 字节'],
            ['压缩后大小', K.fmtBytes(b), b.toLocaleString('en-US') + ' 字节'],
            ['节省体积', (a ? ((a - b) / a * 100).toFixed(1) : '0.0') + '%', '移除 ' + (a - b).toLocaleString('en-US') + ' 字节'],
            ['输出行数', String(out.split('\n').length), o.hminComment ? '已移除注释' : '保留注释'],
          ],
          notice: '<code>&lt;pre&gt;</code>、<code>&lt;textarea&gt;</code>、<code>&lt;script&gt;</code>、<code>&lt;style&gt;</code> 内部内容原样保留；条件注释（<!--[if）不会被删除。',
        };
      },
    });
  };

  /* ---------- CSS 压缩 ---------- */
  BT.cssmin = function (root, ctx) {
    const SAMPLE = '/* cfi.ccwu.cc 样式 */\n.hero {\n  display: flex;\n  gap: 24px;\n  padding: 64px 0;\n  background-color: #ffffff;\n  margin: 0px;\n}\n\n.hero-title {\n  font-family: "Space Grotesk", system-ui, sans-serif;\n  font-size: 56px;\n  color: #111111;\n}\n\n.hl {\n  background: #D4FF33;\n  border-radius: 14px;\n  padding: 0 0.12em;\n}\n\n@media (max-width: 680px) {\n  .hero { padding: 34px 0; }\n}';
    K.textTransform(root, ctx, {
      prefix: 'cmin',
      inputLabel: 'CSS 源码',
      outputLabel: '压缩结果',
      outputMono: true,
      defaultInput: SAMPLE,
      placeholder: '粘贴 CSS 代码…',
      options: [
        { id: 'cminComment', type: 'check', label: '移除注释', def: true },
        { id: 'cminZero', type: 'check', label: '0px → 0', def: true },
        { id: 'cminHex', type: 'check', label: '#ffffff → #fff', def: true },
        { id: 'cminLast', type: 'check', label: '移除最后分号', def: true },
      ],
      run(input, o) {
        if (!input.trim()) return { out: '', stats: [] };
        const strings = [];
        let s = input.replace(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g, (m) => { strings.push(m); return '\u0001S' + (strings.length - 1) + '\u0001'; });
        if (o.cminComment) s = s.replace(/\/\*[\s\S]*?\*\//g, '');
        s = s.replace(/\s+/g, ' ');
        s = s.replace(/\s*([{}:;,>+~])\s*/g, '$1');
        s = s.replace(/;}/g, '}');
        if (o.cminLast) s = s.replace(/;}/g, '}');
        if (o.cminZero) s = s.replace(/(^|[^\d.])-?0(?:px|em|rem|%|pt|pc|in|cm|mm|ex|ch|vw|vh|vmin|vmax|s|ms)(?=[{}:;,) ]|$)/gi, '$10').replace(/\b0\.(\d+)/g, '.$1');
        if (o.cminHex) s = s.replace(/#([0-9a-fA-F])\1([0-9a-fA-F])\2([0-9a-fA-F])\3\b/g, '#$1$2$3');
        s = s.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim();
        s = s.replace(/\u0001S(\d+)\u0001/g, (m, i) => strings[Number(i)]);
        const a = K.bytes(input).length, b = K.bytes(s).length;
        return {
          out: s,
          inMeta: a.toLocaleString('en-US') + ' B',
          outMeta: b.toLocaleString('en-US') + ' B',
          stats: [
            ['原始大小', K.fmtBytes(a), a.toLocaleString('en-US') + ' 字节'],
            ['压缩后大小', K.fmtBytes(b), b.toLocaleString('en-US') + ' 字节'],
            ['节省体积', (a ? ((a - b) / a * 100).toFixed(1) : '0.0') + '%', '移除 ' + (a - b).toLocaleString('en-US') + ' 字节'],
            ['安全处理', '保留字符串', 'url() / content 内的内容不会被改写'],
          ],
          notice: '压缩会移除多余空白、注释与最后一个分号，可选的 <code>0px → 0</code> 与颜色缩写仅作用于声明值；不会做属性合并或重排，输出可安全用于生产环境。',
        };
      },
    });
  };

  /* ---------- HTTP 状态码速查 ---------- */
  BT.httpstatus = function (root, ctx) {
    const ROWS = [
      ['100', 'Continue', '继续', '1xx 信息响应', '客户端应继续发送请求体；常用于大文件上传前的 Expect: 100-continue 协商。'],
      ['101', 'Switching Protocols', '切换协议', '1xx 信息响应', '服务器同意升级协议，例如 WebSocket 握手成功后返回 101。'],
      ['102', 'Processing', '处理中', '1xx 信息响应', 'WebDAV 扩展，表示服务器已收到并正在处理请求，但尚无最终响应。'],
      ['103', 'Early Hints', '早期提示', '1xx 信息响应', '在最终响应前提前返回 Link 头，让浏览器预加载 CSS / 字体等关键资源。'],
      ['200', 'OK', '成功', '2xx 成功', '最常见的成功响应，GET 请求正常返回资源内容。'],
      ['201', 'Created', '已创建', '2xx 成功', 'POST / PUT 成功创建新资源，通常配合 Location 头返回新资源地址。'],
      ['202', 'Accepted', '已接受', '2xx 成功', '请求已进入队列异步处理，最终结果尚未确定。'],
      ['204', 'No Content', '无内容', '2xx 成功', '成功处理但无响应体，适合 DELETE、PUT 更新等无需返回数据的接口。'],
      ['206', 'Partial Content', '部分内容', '2xx 成功', 'Range 分片请求成功，视频拖动进度条、断点续传常见。'],
      ['301', 'Moved Permanently', '永久重定向', '3xx 重定向', '资源已永久迁移，搜索引擎会传递权重；如 http → https、加/去 www。'],
      ['302', 'Found', '临时重定向', '3xx 重定向', '资源临时位于新地址，后续请求仍应访问原地址。'],
      ['303', 'See Other', '查看其他地址', '3xx 重定向', 'POST 后跳转到结果页（PRG 模式），客户端应改用 GET 访问 Location。'],
      ['304', 'Not Modified', '未修改', '3xx 重定向', '配合 If-None-Match / If-Modified-Since 使用，协商缓存命中时返回，不传输响应体。'],
      ['307', 'Temporary Redirect', '临时重定向（保持方法）', '3xx 重定向', '与 302 类似，但严格保持原请求方法与请求体。'],
      ['308', 'Permanent Redirect', '永久重定向（保持方法）', '3xx 重定向', '与 301 类似，但严格保持原请求方法与请求体。'],
      ['400', 'Bad Request', '错误请求', '4xx 客户端错误', '请求语法错误、参数缺失或格式不合法，服务器无法理解。'],
      ['401', 'Unauthorized', '未认证', '4xx 客户端错误', '需要身份认证，通常缺失或无效的 Authorization 头；响应应带 WWW-Authenticate。'],
      ['402', 'Payment Required', '需要付款', '4xx 客户端错误', '预留状态码，部分接口用于表示余额不足或需订阅。'],
      ['403', 'Forbidden', '禁止访问', '4xx 客户端错误', '服务器理解请求但拒绝执行，常见于权限不足、IP 被封、目录禁止访问。'],
      ['404', 'Not Found', '未找到', '4xx 客户端错误', '请求的资源不存在，或有意隐藏资源是否存在（防止枚举）。'],
      ['405', 'Method Not Allowed', '方法不允许', '4xx 客户端错误', 'URL 存在但不支持该 HTTP 方法，需在 Allow 头列出可用方法。'],
      ['406', 'Not Acceptable', '不可接受', '4xx 客户端错误', '无法满足 Accept 头要求的响应格式（如只支持 JSON 但要求 XML）。'],
      ['408', 'Request Timeout', '请求超时', '4xx 客户端错误', '服务器等待客户端发送请求超时，可重试。'],
      ['409', 'Conflict', '冲突', '4xx 客户端错误', '请求与服务器当前状态冲突，如乐观锁版本号不一致、重复创建。'],
      ['410', 'Gone', '已删除', '4xx 客户端错误', '资源曾存在但已永久删除，搜索引擎会更快移除索引。'],
      ['411', 'Length Required', '需要长度', '4xx 客户端错误', '请求缺少 Content-Length 头。'],
      ['412', 'Precondition Failed', '前置条件失败', '4xx 客户端错误', 'If-Match 等条件请求不满足，如使用 ETag 更新资源时发生冲突。'],
      ['413', 'Payload Too Large', '请求体过大', '4xx 客户端错误', '上传文件或请求体超过服务器限制（如 Nginx client_max_body_size）。'],
      ['414', 'URI Too Long', 'URI 过长', '4xx 客户端错误', '请求 URL 超过服务器可处理长度，常见于过长的查询参数。'],
      ['415', 'Unsupported Media Type', '不支持的媒体类型', '4xx 客户端错误', 'Content-Type 不是接口支持的格式，如上传了非 JSON 数据。'],
      ['418', 'I\'m a teapot', '我是茶壶', '4xx 客户端错误', '愚人节彩蛋状态码（RFC 2324 超文本咖啡壶控制协议），部分网站用于反爬或趣味响应。'],
      ['422', 'Unprocessable Entity', '无法处理的实体', '4xx 客户端错误', '语法正确但语义校验失败，如表单字段格式不符，REST API 常用于参数校验。'],
      ['429', 'Too Many Requests', '请求过多', '4xx 客户端错误', '触发了限流，应读取 Retry-After 头并退避重试。'],
      ['431', 'Request Header Fields Too Large', '请求头过大', '4xx 客户端错误', 'Cookie 或请求头总大小超过服务器限制。'],
      ['451', 'Unavailable For Legal Reasons', '因法律原因不可用', '4xx 客户端错误', '因法律要求或版权限制无法提供该资源。'],
      ['500', 'Internal Server Error', '服务器内部错误', '5xx 服务端错误', '服务器处理请求时发生未预期异常，应查看错误日志定位。'],
      ['501', 'Not Implemented', '未实现', '5xx 服务端错误', '服务器不支持该请求方法或功能。'],
      ['502', 'Bad Gateway', '网关错误', '5xx 服务端错误', '网关或代理从上游服务器收到无效响应，常见于后端进程挂掉或重启。'],
      ['503', 'Service Unavailable', '服务不可用', '5xx 服务端错误', '服务器暂时过载或维护中，可配合 Retry-After 提示恢复时间。'],
      ['504', 'Gateway Timeout', '网关超时', '5xx 服务端错误', '网关等待上游响应超时，常见于后端处理过慢或网络不通。'],
      ['505', 'HTTP Version Not Supported', 'HTTP 版本不支持', '5xx 服务端错误', '服务器不支持请求使用的 HTTP 协议版本。'],
      ['507', 'Insufficient Storage', '存储不足', '5xx 服务端错误', 'WebDAV 扩展，服务器存储空间不足无法完成请求。'],
    ];
    K.reference(root, ctx, {
      prefix: 'hs',
      searchHint: '按状态码、英文名或中文含义搜索',
      placeholder: '例如：404、NotFound、重定向、限流…',
      heads: ['状态码', '名称', '类别', '说明（点击复制）'],
      rows: ROWS.map(([code, en, cn, cat, desc]) => ({ cat, title: code, sub: en, desc: cn + ' · ' + desc, search: [code, en, cn, desc], raw: [code, en, cn, cat, desc] })),
      row: (r) => K.rowCopy(r.raw.join(' '), `<td class="mono"><strong>${r.title}</strong></td><td>${K.esc(r.sub)}</td><td><span class="badge">${K.esc(r.cat)}</span></td><td>${K.esc(r.desc)}</td>`, '状态码信息已复制'),
      footnote: '点击任意行可复制该状态码的完整说明。1xx 信息响应、2xx 成功、3xx 重定向、4xx 客户端错误、5xx 服务端错误；排查线上问题时先看状态码，再结合响应头与日志分析。',
    });
    K.bindCopy(root, ctx);
  };

  /* ---------- MIME 类型速查 ---------- */
  BT.mime = function (root, ctx) {
    const RAW = [
      ['.html', 'text/html; charset=utf-8', '文档', '网页文档'],
      ['.htm', 'text/html; charset=utf-8', '文档', '网页文档'],
      ['.css', 'text/css; charset=utf-8', '样式', '层叠样式表'],
      ['.js', 'text/javascript; charset=utf-8', '脚本', 'JavaScript 模块（RFC 9239 推荐 text/javascript）'],
      ['.mjs', 'text/javascript; charset=utf-8', '脚本', 'ES Module'],
      ['.json', 'application/json', '数据', 'JSON 数据'],
      ['.jsonld', 'application/ld+json', '数据', '结构化数据'],
      ['.xml', 'application/xml', '数据', 'XML 文档'],
      ['.txt', 'text/plain; charset=utf-8', '文档', '纯文本'],
      ['.md', 'text/markdown; charset=utf-8', '文档', 'Markdown 文本'],
      ['.csv', 'text/csv; charset=utf-8', '数据', '逗号分隔表格'],
      ['.tsv', 'text/tab-separated-values', '数据', '制表符分隔表格'],
      ['.pdf', 'application/pdf', '文档', 'PDF 文件'],
      ['.doc', 'application/msword', '文档', '旧版 Word 文档'],
      ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '文档', 'Word 文档'],
      ['.xls', 'application/vnd.ms-excel', '文档', '旧版 Excel 表格'],
      ['.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '文档', 'Excel 表格'],
      ['.ppt', 'application/vnd.ms-powerpoint', '文档', '旧版 PPT'],
      ['.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', '文档', 'PowerPoint 演示文稿'],
      ['.png', 'image/png', '图片', 'PNG 位图'],
      ['.jpg', 'image/jpeg', '图片', 'JPEG 位图'],
      ['.jpeg', 'image/jpeg', '图片', 'JPEG 位图'],
      ['.webp', 'image/webp', '图片', 'WebP 图片'],
      ['.avif', 'image/avif', '图片', 'AVIF 图片'],
      ['.gif', 'image/gif', '图片', 'GIF 动图'],
      ['.svg', 'image/svg+xml', '图片', 'SVG 矢量图（可内嵌 XML）'],
      ['.ico', 'image/x-icon', '图片', '图标文件'],
      ['.bmp', 'image/bmp', '图片', 'BMP 位图'],
      ['.tiff', 'image/tiff', '图片', 'TIFF 图片'],
      ['.woff', 'font/woff', '字体', 'Web Open Font Format'],
      ['.woff2', 'font/woff2', '字体', 'WOFF2 字体'],
      ['.ttf', 'font/ttf', '字体', 'TrueType 字体'],
      ['.otf', 'font/otf', '字体', 'OpenType 字体'],
      ['.eot', 'application/vnd.ms-fontobject', '字体', '旧版 IE 字体'],
      ['.mp3', 'audio/mpeg', '音视频', 'MP3 音频'],
      ['.wav', 'audio/wav', '音视频', 'WAV 音频'],
      ['.ogg', 'audio/ogg', '音视频', 'Ogg 音频'],
      ['.m4a', 'audio/mp4', '音视频', 'MP4 音频'],
      ['.flac', 'audio/flac', '音视频', 'FLAC 无损音频'],
      ['.mp4', 'video/mp4', '音视频', 'MP4 视频'],
      ['.webm', 'video/webm', '音视频', 'WebM 视频'],
      ['.ogv', 'video/ogg', '音视频', 'Ogg 视频'],
      ['.mov', 'video/quicktime', '音视频', 'QuickTime 视频'],
      ['.m3u8', 'application/vnd.apple.mpegurl', '音视频', 'HLS 播放列表'],
      ['.zip', 'application/zip', '压缩包', 'ZIP 压缩包'],
      ['.gz', 'application/gzip', '压缩包', 'Gzip 压缩文件'],
      ['.tar', 'application/x-tar', '压缩包', 'TAR 归档'],
      ['.rar', 'application/vnd.rar', '压缩包', 'RAR 压缩包'],
      ['.7z', 'application/x-7z-compressed', '压缩包', '7-Zip 压缩包'],
      ['.wasm', 'application/wasm', '脚本', 'WebAssembly 模块'],
      ['.rss', 'application/rss+xml', '数据', 'RSS 订阅源'],
      ['.atom', 'application/atom+xml', '数据', 'Atom 订阅源'],
      ['.ics', 'text/calendar', '数据', 'iCalendar 日历'],
      ['.vcf', 'text/vcard', '数据', '电子名片'],
      ['.yaml', 'application/yaml', '数据', 'YAML 配置'],
      ['.bin', 'application/octet-stream', '其他', '未知二进制流（触发下载）'],
      ['.exe', 'application/octet-stream', '其他', '可执行文件，浏览器通常会下载而非打开'],
      ['.apk', 'application/vnd.android.package-archive', '其他', 'Android 安装包'],
      ['.dmg', 'application/x-apple-diskimage', '其他', 'macOS 磁盘映像'],
    ];
    K.reference(root, ctx, {
      prefix: 'mime',
      searchHint: '按扩展名、MIME 或类别搜索',
      placeholder: '例如：png、woff2、json、font、json 数据…',
      heads: ['扩展名', 'MIME 类型', '类别', '说明（点击复制）'],
      rows: RAW.map(([ext, mime, cat, desc]) => ({ cat, title: ext, sub: mime, desc, search: [ext, mime, cat, desc], raw: [ext, mime, cat, desc] })),
      row: (r) => K.rowCopy(r.raw.join('\t'), `<td class="mono"><strong>${r.title}</strong></td><td class="mono" style="word-break:break-all">${K.esc(r.sub)}</td><td><span class="badge">${K.esc(r.cat)}</span></td><td>${K.esc(r.desc)}</td>`, 'MIME 类型已复制'),
      footnote: '现代浏览器以服务端返回的 Content-Type 为准，而不是文件扩展名；配合 <code>X-Content-Type-Options: nosniff</code> 可防止 MIME 嗅探攻击。文本类资源建议显式声明 charset=utf-8。',
    });
    K.bindCopy(root, ctx);
  };

  /* ---------- chmod 权限计算器 ---------- */
  BT.chmod = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="cmOctal">八进制权限 <span>3–4 位，例如 755、0644</span></label><input class="input input-mono input-lg" id="cmOctal" type="text" value="755" maxlength="4" spellcheck="false" autocomplete="off"></div>
          <div class="field grow"><label class="field-label" for="cmType">对象类型</label><select class="select" id="cmType"><option value="file">文件（file）</option><option value="dir">目录（directory）</option></select></div>
        </div>
        <div class="chip-row"><span class="micro-label">常用权限</span><button class="chip" type="button" data-cm="644">644 普通文件</button><button class="chip" type="button" data-cm="755">755 脚本 / 目录</button><button class="chip" type="button" data-cm="600">600 私钥配置</button><button class="chip" type="button" data-cm="700">700 私有目录</button><button class="chip" type="button" data-cm="775">775 团队目录</button><button class="chip" type="button" data-cm="777">777 全权限</button><button class="chip" type="button" data-cm="400">400 只读</button></div>
        <div class="alert alert-error" id="cmError" hidden></div>
        <div class="stat-tiles" id="cmStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">权限位矩阵</span><span class="hint">勾选或取消即可反向更新八进制值</span></div>
          <div class="chmod-grid" id="cmGrid"></div>
        </div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">命令与结果</span></div><pre class="result-pre" id="cmCmd"></pre></div>
          <div class="result-box"><div class="result-head"><span class="result-title">这种权限意味着什么？</span></div><div class="plain-list" id="cmExplain"></div></div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="cmCopy">复制 chmod 命令</button><button class="btn btn-ghost btn-sm" type="button" id="cmCopySym">复制符号权限</button></div>
        <p class="hint">权限位按「所有者 owner / 所属组 group / 其他用户 others」三组，每组由读 r=4、写 w=2、执行 x=1 相加。目录的 x 表示能否进入该目录，文件的 x 表示能否直接执行。</p>
      </div>`;
    const octalEl = $('#cmOctal', root), typeEl = $('#cmType', root), err = $('#cmError', root), stats = $('#cmStats', root), grid = $('#cmGrid', root), cmdEl = $('#cmCmd', root), explainEl = $('#cmExplain', root);
    const GROUPS = [['u', '所有者 owner'], ['g', '所属组 group'], ['o', '其他用户 others']];
    let bits = [[true, true, true], [true, false, true], [true, false, true]]; // [r,w,x] per group
    let octStr = '755', sym = 'rwxr-xr-x';
    function fromOctal(v) { return [(v >> 6) & 7, (v >> 3) & 7, v & 7]; }
    function toOctal(vals) { return vals.map((n) => String(n)).join(''); }
    function symOf(vals) { return vals.map((n) => (n & 4 ? 'r' : '-') + (n & 2 ? 'w' : '-') + (n & 1 ? 'x' : '-')).join(''); }
    function render(updateInput) {
      err.hidden = true;
      if (updateInput !== null && updateInput !== undefined) { octalEl.value = updateInput; }
      const raw = octalEl.value.trim();
      const m = /^0?([0-7]{3,4})$/.exec(raw);
      if (!m) { err.textContent = '请输入 3 位或 4 位八进制数字（0–7），例如 755 或 0644。'; err.hidden = false; stats.innerHTML = ''; grid.innerHTML = ''; cmdEl.textContent = ''; explainEl.innerHTML = ''; return; }
      const tail = m[1].slice(-3);
      const vals = fromOctal(parseInt(tail, 8));
      // special bits: 4 setuid, 2 setgid, 1 sticky
      const special = m[1].length === 4 ? parseInt(m[1][0], 8) : 0;
      bits = vals.map((n) => [(n & 4) !== 0, (n & 2) !== 0, (n & 1) !== 0]);
      octStr = (special ? String(special) : '') + tail;
      sym = (special ? (special & 4 ? 's' : '-') + (special & 2 ? 's' : '-') + (special & 1 ? 't' : '-') : '') + symOf(vals);
      const isDir = typeEl.value === 'dir';
      grid.innerHTML = `<div class="chmod-row chmod-head"><span></span><span>读 r (4)</span><span>写 w (2)</span><span>执行 x (1)</span><span>八进制</span><span>符号</span></div>` + GROUPS.map(([key, name], gi) => `<div class="chmod-row"><strong>${name}</strong>${[0, 1, 2].map((bi) => `<label class="chmod-cell"><input type="checkbox" data-cm-bit="${gi}-${bi}" ${bits[gi][bi] ? 'checked' : ''} aria-label="${name} ${['读', '写', '执行'][bi]}"><span>${['r', 'w', 'x'][bi]}</span></label>`).join('')}<span class="mono">${vals[gi]}</span><span class="mono">${symOf([vals[gi]])}</span></div>`).join('');
      stats.innerHTML = K.statTiles([
        ['八进制', octStr, 'chmod ' + octStr],
        ['符号权限', sym, (isDir ? '目录' : '文件') + ' · ' + symOf(vals)],
        ['安全评级', vals[2] & 2 ? (vals[2] & 4 ? '危险' : '偏宽松') : (vals[2] & 1 ? '常见' : vals[2] & 4 ? '安全' : '仅所有者'), vals[2] & 2 ? '其他用户可写' : '其他用户不可写'],
        ['执行权限', vals[0] & 1 ? '所有者可执行' : '所有者不可执行', isDir && !(vals[0] & 1) ? '目录缺少 x 将无法进入' : '按位决定'],
      ], 0);
      cmdEl.textContent = `chmod ${octStr} <${isDir ? '目录名' : '文件名'}>\n# 或递归应用到整个目录\nchmod -R ${octStr} <目录名>\n\n# 符号写法等价命令\nchmod ${sym} <${isDir ? '目录名' : '文件名'}>\n\n# 查看当前权限\nstat -c "%a %A %n" <路径>   # Linux\nls -l <路径>`;
      const items = [];
      if (vals[0] & 4) items.push(['所有者可读', isDir ? '可列出目录内容 (ls)' : '可查看文件内容']);
      if (vals[0] & 2) items.push(['所有者可写', isDir ? '可在目录中新建 / 删除文件' : '可修改文件内容或删除文件']);
      if (vals[0] & 1) items.push(['所有者可执行', isDir ? '可进入该目录 (cd)' : '可把文件当程序运行']);
      if (vals[1] & 4) items.push(['同组只读', '同组用户可查看']);
      if (vals[1] & 2) items.push(['同组可写', '同组用户可修改']);
      if (vals[1] & 1) items.push(['同组可执行', isDir ? '同组用户可进入' : '同组用户可执行']);
      if (vals[2] & 4) items.push(['其他用户可读', '任何可访问服务器的人都能查看']);
      if (vals[2] & 2) items.push(['其他用户可写', '<strong>高风险：</strong>任何人都能修改，公网环境应避免']);
      if (vals[2] & 1) items.push(['其他用户可执行', isDir ? '任何人可进入目录' : '任何人可执行文件']);
      items.push(['对应数字', `owner ${vals[0]} · group ${vals[1]} · others ${vals[2]}`]);
      explainEl.innerHTML = items.map(([k, v]) => `<div class="unit-line"><span>${k}</span><strong>${v}</strong></div>`).join('');
    }
    octalEl.addEventListener('input', K.debounce(() => render(), 100));
    typeEl.addEventListener('change', () => render());
    grid.addEventListener('change', (e) => {
      const cb = e.target instanceof Element ? e.target.closest('[data-cm-bit]') : null;
      if (!cb) return;
      const [gi, bi] = cb.dataset.cmBit.split('-').map(Number);
      bits[gi][bi] = cb.checked;
      const vals = bits.map((b) => (b[0] ? 4 : 0) + (b[1] ? 2 : 0) + (b[2] ? 1 : 0));
      render(toOctal(vals));
    });
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-cm]') : null;
      if (chip) render(chip.dataset.cm);
    });
    $('#cmCopy', root).addEventListener('click', () => ctx.copy(`chmod ${octStr} <${typeEl.value === 'dir' ? '目录名' : '文件名'}>`, 'chmod 命令已复制'));
    $('#cmCopySym', root).addEventListener('click', () => ctx.copy(sym, '符号权限已复制'));
    render();
  };
})();
/* ==========================================================================
   cfi.ccwu.cc — v2.1 Web Box additions (spf, redirects, securitytxt, embed)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  /* ---------- SPF / DMARC generator ---------- */
  BT.spf = function (root, ctx) {
    const INCLUDES = [
      ['google', 'Google Workspace', '_spf.google.com'],
      ['ms', 'Microsoft 365', 'spf.protection.outlook.com'],
      ['ses', 'Amazon SES', 'amazonses.com'],
      ['mailgun', 'Mailgun', 'mailgun.org'],
      ['sendgrid', 'SendGrid', 'sendgrid.net'],
      ['qq', '腾讯企业邮', 'spf.mail.qq.com'],
      ['163', '网易企业邮', 'spf.163.com'],
      ['cf', 'Cloudflare Email Routing', '_spf.mx.cloudflare.net'],
    ];
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="spfDomain">发信域名 <span>例如 example.com</span></label><input class="input input-mono" id="spfDomain" type="text" value="example.com" spellcheck="false" autocomplete="off"></div>
          <div class="field field-narrow"><label class="field-label" for="spfPolicy">SPF 未授权处理</label><select class="select" id="spfPolicy"><option value="-all" selected>-all（严格拒绝）</option><option value="~all">~all（软失败）</option><option value="?all">?all（中立）</option></select></div>
          <div class="field field-narrow"><label class="field-label" for="spfDmarc">DMARC 策略</label><select class="select" id="spfDmarc"><option value="reject" selected>reject（拒绝）</option><option value="quarantine">quarantine（隔离）</option><option value="none">none（只监控）</option></select></div>
        </div>
        <div class="field"><label class="field-label">发信服务（可多选）</label><div class="chip-row" id="spfServices">${INCLUDES.map(([id, label]) => `<label class="switch" for="spf_${id}"><input type="checkbox" id="spf_${id}" data-spf-inc="${id}"><span class="switch-track" aria-hidden="true"></span><span>${label}</span></label>`).join('')}</div></div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="spfIp4">IPv4 发信地址 <span>每行或逗号分隔，自动补 ip4:</span></label><input class="input input-mono input-sm" id="spfIp4" type="text" placeholder="203.0.113.10, 198.51.100.0/24" spellcheck="false"></div>
          <div class="field grow"><label class="field-label" for="spfIp6">IPv6 发信地址 <span>自动补 ip6:</span></label><input class="input input-mono input-sm" id="spfIp6" type="text" placeholder="2001:db8::1" spellcheck="false"></div>
          <div class="field field-narrow"><label class="field-label" for="spfRua">DMARC 报告邮箱</label><input class="input input-mono input-sm" id="spfRua" type="text" value="dmarc@example.com" spellcheck="false"></div>
        </div>
        <div class="opt-bar">
          <label class="switch" for="spfMx"><input type="checkbox" id="spfMx" checked><span class="switch-track" aria-hidden="true"></span><span>包含 a / mx 记录</span></label>
          <div class="field opt-field"><label class="field-label" for="spfDkim">DKIM 选择器（仅提示）</label><input class="input input-sm input-mono" id="spfDkim" type="text" value="default" spellcheck="false"></div>
        </div>
        <div class="alert alert-error" id="spfError" hidden></div>
        <div class="stat-tiles" id="spfStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">SPF 记录（TXT）</span><button class="btn btn-ghost btn-xs" type="button" id="spfCopyTxt" data-copy="">复制 SPF</button></div><div class="result-head"><span class="hint" id="spfHost">主机记录：@</span></div><pre class="result-pre" id="spfOut">—</pre></div>
          <div class="result-box"><div class="result-head"><span class="result-title">DMARC 记录（TXT）</span><button class="btn btn-ghost btn-xs" type="button" id="spfCopyDmarc" data-copy="">复制 DMARC</button></div><div class="result-head"><span class="hint" id="spfDmarcHost">主机记录：_dmarc</span></div><pre class="result-pre" id="spfDmarcOut">—</pre></div>
        </div>
        <div class="result-box"><div class="result-head"><span class="result-title">DNS 配置提示</span></div>
          <ul class="plain-list">
            <li>SPF 记录添加在域名根（主机记录 <code>@</code>），类型 <code>TXT</code>；DMARC 记录添加在 <code>_dmarc</code> 子域。</li>
            <li>同一个域名只能有一条 SPF 记录；如果已存在，请合并 include 而不是再加一条 TXT。</li>
            <li>SPF 的 DNS 查询次数上限为 10 次，每次 <code>include</code>、<code>a</code>、<code>mx</code> 都可能消耗查询额度。</li>
            <li>DKIM 需要在域名下添加发信服务提供的 <code>selector._domainkey</code> TXT 记录，本工具不生成密钥。</li>
            <li>修改 DNS 后通常需要几分钟到 24 小时生效，可把 DMARC 先设为 <code>p=none</code> 观察报告。</li>
          </ul>
        </div>
      </div>`;
    const domainEl = $('#spfDomain', root), policyEl = $('#spfPolicy', root), dmarcEl = $('#spfDmarc', root), ip4El = $('#spfIp4', root), ip6El = $('#spfIp6', root), ruaEl = $('#spfRua', root), mxEl = $('#spfMx', root), dkimEl = $('#spfDkim', root), err = $('#spfError', root), statsEl = $('#spfStats', root), outEl = $('#spfOut', root), dmarcOut = $('#spfDmarcOut', root), hostEl = $('#spfHost', root), dmarcHostEl = $('#spfDmarcHost', root);
    let spfText = '', dmarcText = '';
    function render() {
      err.hidden = true;
      let domain = domainEl.value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/\.$/, '');
      const validDomain = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain);
      if (!validDomain) { err.textContent = '请输入合法的域名，例如 example.com。'; err.hidden = false; statsEl.innerHTML = ''; outEl.textContent = '—'; dmarcOut.textContent = '—'; spfText = dmarcText = ''; return; }
      const parts = ['v=spf1'];
      let includes = K.$$('[data-spf-inc]:checked', root).map((el) => el.dataset.spfInc);
      if (mxEl.checked) { parts.push('a', 'mx'); }
      const ip4s = ip4El.value.split(/[\s,，;；]+/).map((s) => s.trim()).filter(Boolean);
      const ip6s = ip6El.value.split(/[\s,，;；]+/).map((s) => s.trim()).filter(Boolean);
      if (ip4s.some((x) => !/^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/.test(x.replace(/^ip4:/, '')))) { err.textContent = 'IPv4 地址格式不正确，例如 203.0.113.10 或 198.51.100.0/24。'; err.hidden = false; statsEl.innerHTML = ''; return; }
      ip4s.forEach((x) => parts.push('ip4:' + x.replace(/^ip4:/, '')));
      ip6s.forEach((x) => parts.push('ip6:' + x.replace(/^ip6:/, '')));
      const seen = new Set();
      INCLUDES.forEach(([id, , inc]) => { if (includes.includes(id) && !seen.has(inc)) { seen.add(inc); parts.push('include:' + inc); } });
      parts.push(policyEl.value);
      spfText = parts.join(' ');
      const rua = ruaEl.value.trim();
      const ruaOk = !rua || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rua);
      if (!ruaOk) { err.textContent = 'DMARC 报告邮箱格式不正确（留空则不写 rua）。'; err.hidden = false; }
      dmarcText = `v=DMARC1; p=${dmarcEl.value}; rua=mailto:${rua || 'dmarc@' + domain}; pct=100; adkim=r; aspf=r`;
      const includeCount = parts.filter((p) => p.startsWith('include:')).length;
      const dkimHost = (dkimEl.value.trim() || 'default') + '._domainkey.' + domain;
      outEl.textContent = spfText; dmarcOut.textContent = dmarcText;
      hostEl.textContent = '主机记录：@ · 域名：' + domain;
      dmarcHostEl.textContent = '主机记录：_dmarc · 域名：' + domain;
      const lookups = includeCount + (mxEl.checked ? 2 : 0);
      statsEl.innerHTML = K.statTiles([
        ['SPF 长度', String(spfText.length), '上限 255 字符（单条 TXT）'],
        ['include 数量', String(includeCount), 'DNS 查询额度约 ' + lookups + ' / 10'],
        ['策略', policyEl.value + ' / ' + dmarcEl.value, 'SPF / DMARC'],
        ['DKIM 主机', dkimHost, '需另行添加 TXT 公钥'],
      ], 1);
      $('#spfCopyTxt', root).setAttribute('data-copy', spfText);
      $('#spfCopyDmarc', root).setAttribute('data-copy', dmarcText);
      const bad = spfText.length > 255 || lookups > 10 || !ruaOk;
      if (spfText.length > 255) { err.textContent = 'SPF 记录超过 255 字符，部分 DNS 服务商可能拆分为多段，建议精简 include。'; err.hidden = false; }
      else if (lookups > 10) { err.textContent = 'SPF DNS 查询次数可能超过 10 次上限，请减少 include / a / mx。'; err.hidden = false; }
      else if (bad) { err.hidden = false; }
    }
    [domainEl, policyEl, dmarcEl, ip4El, ip6El, ruaEl, mxEl, dkimEl].forEach((el) => { el.addEventListener('input', K.debounce(render, 120)); el.addEventListener('change', render); });
    K.bindCopy(root, ctx);
    render();
  };

  /* ---------- Redirect rule generator ---------- */
  BT.redirects = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="rdFrom">旧路径 <span>以 / 开头，例如 /old-page</span></label><input class="input input-mono input-lg" id="rdFrom" type="text" value="/old-page" spellcheck="false" autocomplete="off"></div>
          <div class="field grow"><label class="field-label" for="rdTo">目标 URL <span>完整地址或站内路径</span></label><input class="input input-mono input-lg" id="rdTo" type="text" value="https://cfi.ccwu.cc/new-page" spellcheck="false" autocomplete="off"></div>
          <div class="field field-narrow"><label class="field-label" for="rdCode">状态码</label><select class="select" id="rdCode"><option value="301" selected>301 永久重定向</option><option value="302">302 临时重定向</option><option value="307">307 临时保留方法</option><option value="308">308 永久保留方法</option></select></div>
        </div>
        <div class="chip-row"><span class="micro-label">示例</span><button class="chip" type="button" data-rd="/old-page|https://cfi.ccwu.cc/new-page|301">站内迁移</button><button class="chip" type="button" data-rd="/blog/*|https://blog.example.com/:splat|301">通配子路径</button><button class="chip" type="button" data-rd="/promo|/landing|302">活动跳转</button></div>
        <div class="alert alert-error" id="rdError" hidden></div>
        <div class="stat-tiles" id="rdStats"></div>
        <div class="grid-2" id="rdGrid"></div>
        <div class="alert alert-info">不同平台的规则语法略有差异：<code>_redirects</code> 通配符使用 <code>:splat</code>；Apache 的 <code>Redirect</code> 是前缀匹配，精确匹配建议用 <code>RewriteRule</code>；Nginx 用 <code>location =</code> 做精确匹配。上线前请根据自己的服务器与测试环境验证。</div>
      </div>`;
    const fromEl = $('#rdFrom', root), toEl = $('#rdTo', root), codeEl = $('#rdCode', root), err = $('#rdError', root), statsEl = $('#rdStats', root), gridEl = $('#rdGrid', root);
    let blocks = [];
    function render() {
      err.hidden = true;
      let from = fromEl.value.trim(), to = toEl.value.trim(), code = codeEl.value;
      if (!from.startsWith('/')) { err.textContent = '旧路径需要以 / 开头，例如 /old-page。'; err.hidden = false; statsEl.innerHTML = ''; gridEl.innerHTML = ''; blocks = []; return; }
      if (!to || !/^(https?:\/\/|\/)/i.test(to)) { err.textContent = '目标 URL 需要以 http(s):// 或 / 开头。'; err.hidden = false; statsEl.innerHTML = ''; gridEl.innerHTML = ''; blocks = []; return; }
      from = from.replace(/\s+/g, '');
      const hasWildcard = from.includes('*');
      const apacheTarget = to.startsWith('/') ? 'https://example.com' + to : to;
      const apache = hasWildcard
        ? `RewriteEngine On\nRewriteRule ^${from.replace(/^\//, '').replace(/\*/g, '(.*)')}$ ${apacheTarget.replace(/\*/g, '$1')} [R=${code},L]`
        : `Redirect ${code} ${from} ${to}`;
      const netlifyTo = to.replace(/\*/g, ':splat');
      const pages = `${from} ${netlifyTo} ${code}`;
      let nginx;
      if (hasWildcard) {
        const re = '^' + from.replace(/\*/g, '(.*)') + '$';
        nginx = `location ~ ${re} {\n  return ${code} ${to.replace(/\*/g, '$1')};\n}`;
      } else {
        nginx = `location = ${from} {\n  return ${code} ${to};\n}`;
      }
      const permanent = code === '301' || code === '308';
      const vercel = JSON.stringify({ redirects: [{ source: from, destination: to, permanent, statusCode: Number(code) }] }, null, 2);
      blocks = [
        ['Cloudflare Pages / Netlify（_redirects）', pages],
        ['Apache（.htaccess）', apache],
        ['Nginx', nginx],
        ['Vercel（vercel.json）', vercel],
      ];
      statsEl.innerHTML = K.statTiles([
        ['状态码', code, code === '301' ? '永久重定向' : code === '302' ? '临时重定向' : code === '307' ? '临时 · 保留请求方法' : '永久 · 保留请求方法'],
        ['旧路径', from, hasWildcard ? '包含通配符 *' : '精确匹配'],
        ['目标', to.length > 34 ? to.slice(0, 32) + '…' : to, to.startsWith('/') ? '站内相对路径' : '完整 URL'],
        ['输出格式', '4 种', '_redirects / Apache / Nginx / Vercel'],
      ], 0);
      gridEl.innerHTML = blocks.map(([title, codeText], i) => `<div class="result-box"><div class="result-head"><span class="result-title">${esc(title)}</span><button class="btn btn-ghost btn-xs" type="button" data-rd-copy="${i}">复制</button></div><pre class="result-pre" id="rdBlock${i}">${esc(codeText)}</pre></div>`).join('');
    }
    [fromEl, toEl, codeEl].forEach((el) => { el.addEventListener('input', K.debounce(render, 110)); el.addEventListener('change', render); });
    root.addEventListener('click', (e) => {
      const c = e.target instanceof Element ? e.target.closest('[data-rd-copy]') : null;
      if (c) { const b = blocks[Number(c.dataset.rdCopy)]; if (b) ctx.copy(b[1], b[0] + ' 规则已复制'); return; }
      const b = e.target instanceof Element ? e.target.closest('[data-rd]') : null;
      if (b) { const [f, t, c2] = b.dataset.rd.split('|'); fromEl.value = f; toEl.value = t; codeEl.value = c2; render(); }
    });
    render();
  };

  /* ---------- security.txt generator ---------- */
  BT.securitytxt = function (root, ctx) {
    const plusYear = (d) => { const x = new Date(d.getTime()); x.setFullYear(x.getFullYear() + 1); return x.toISOString().slice(0, 10); };
    const today = new Date();
    const defaultExpires = plusYear(today);
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="sctContact">安全联系渠道 <span>每行一个，需以 mailto: 或 https:// 开头</span></label><textarea class="textarea textarea-mono" id="sctContact" spellcheck="false">mailto:security@example.com
https://example.com/security-report</textarea></div>
          <div class="field field-narrow"><label class="field-label" for="sctExpires">过期日期（UTC）</label><input class="input input-mono" id="sctExpires" type="date" value="${defaultExpires}"></div>
        </div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="sctCanonical">Canonical URL</label><input class="input input-mono input-sm" id="sctCanonical" type="text" value="https://cfi.ccwu.cc/.well-known/security.txt" spellcheck="false"></div>
          <div class="field grow"><label class="field-label" for="sctPolicy">漏洞披露政策 URL</label><input class="input input-mono input-sm" id="sctPolicy" type="text" value="https://cfi.ccwu.cc/security-policy" spellcheck="false"></div>
          <div class="field grow"><label class="field-label" for="sctLang">首选语言 <span>逗号分隔</span></label><input class="input input-mono input-sm" id="sctLang" type="text" value="zh-CN, en" spellcheck="false"></div>
        </div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="sctAck">致谢页面 URL（可选）</label><input class="input input-mono input-sm" id="sctAck" type="text" value="" placeholder="https://example.com/security-thanks" spellcheck="false"></div>
          <div class="field grow"><label class="field-label" for="sctAckName">致谢机构名称（可选）</label><input class="input input-mono input-sm" id="sctAckName" type="text" value="" placeholder="Example Security Team" spellcheck="false"></div>
        </div>
        <div class="alert alert-error" id="sctError" hidden></div>
        <div class="stat-tiles" id="sctStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">security.txt 预览</span><span class="hint">保存到 <code>/.well-known/security.txt</code></span></div>
          <pre class="result-pre" id="sctOut">—</pre>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="sctCopy">复制内容</button>
          <button class="btn btn-outline" type="button" id="sctDownload">下载 security.txt</button>
        </div>
        <div class="result-box"><div class="result-head"><span class="result-title">部署说明（RFC 9116）</span></div>
          <ul class="plain-list">
            <li>把生成的文件放到 <code>https://你的域名/.well-known/security.txt</code>；若无法使用该路径，可放在根目录 <code>/security.txt</code>。</li>
            <li><code>Contact</code> 必填，至少一个 <code>mailto:</code> 或 <code>https://</code> 地址；<code>Expires</code> 必须为 ISO 8601 UTC 时间，且建议不超过发布后一年。</li>
            <li>文件需以 <code>text/plain</code> 提供，并建议使用 UTF-8 编码；过期后安全研究者可能不再信任其中的联系方式。</li>
            <li><code>Canonical</code> 指向该文件自身的 URL，<code>Policy</code> 与 <code>Acknowledgments</code> 为可选的补充链接。</li>
          </ul>
        </div>
      </div>`;
    const contactEl = $('#sctContact', root), expiresEl = $('#sctExpires', root), canonicalEl = $('#sctCanonical', root), policyEl = $('#sctPolicy', root), langEl = $('#sctLang', root), ackEl = $('#sctAck', root), ackNameEl = $('#sctAckName', root), err = $('#sctError', root), statsEl = $('#sctStats', root), outEl = $('#sctOut', root);
    let text = '';
    function render() {
      err.hidden = true;
      const contacts = contactEl.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      if (!contacts.length) { err.textContent = '至少填写一个 Contact（例如 mailto:security@example.com）。'; err.hidden = false; statsEl.innerHTML = ''; outEl.textContent = '—'; text = ''; return; }
      const bad = contacts.filter((c) => !/^(mailto:[^\s@]+@[^\s@]+\.[^\s@]+|https:\/\/\S+)$/i.test(c));
      const lines = [];
      contacts.forEach((c) => lines.push('Contact: ' + c));
      const exp = expiresEl.value;
      if (exp) lines.push('Expires: ' + exp + 'T00:00:00.000Z');
      if (canonicalEl.value.trim()) lines.push('Canonical: ' + canonicalEl.value.trim());
      const langs = langEl.value.split(/[,，\s]+/).filter(Boolean);
      langs.forEach((l) => lines.push('Preferred-Languages: ' + l));
      if (policyEl.value.trim()) lines.push('Policy: ' + policyEl.value.trim());
      if (ackEl.value.trim()) lines.push('Acknowledgments: ' + ackEl.value.trim());
      if (ackNameEl.value.trim()) lines.push('Acknowledgments-Name: ' + ackNameEl.value.trim());
      text = lines.join('\n') + '\n';
      outEl.textContent = text;
      const expDate = exp ? new Date(exp + 'T00:00:00Z') : null;
      const expired = expDate && expDate.getTime() < Date.now();
      const daysLeft = expDate ? Math.ceil((expDate.getTime() - Date.now()) / 86400000) : null;
      statsEl.innerHTML = K.statTiles([
        ['字段数量', String(lines.length), '每行一个字段'],
        ['联系渠道', String(contacts.length), 'Contact 行'],
        ['有效期至', exp || '—', expired ? '已过期' : daysLeft != null ? '剩余 ' + daysLeft + ' 天' : '未设置'],
        ['文件大小', text.length + ' B', '纯文本 UTF-8'],
      ], 2);
      if (bad.length) { err.textContent = '以下 Contact 格式不正确（需 mailto:邮箱 或 https:// 链接）：' + bad.join('、'); err.hidden = false; }
      else if (expired) { err.textContent = 'Expires 日期已经过期，请更新为一个未来的日期。'; err.hidden = false; }
      else if (daysLeft != null && daysLeft > 366) { err.textContent = 'Expires 超过一年，RFC 9116 建议有效期不超过 12 个月。'; err.hidden = false; }
    }
    [contactEl, expiresEl, canonicalEl, policyEl, langEl, ackEl, ackNameEl].forEach((el) => { el.addEventListener('input', K.debounce(render, 120)); el.addEventListener('change', render); });
    $('#sctCopy', root).addEventListener('click', () => { if (text) ctx.copy(text, 'security.txt 已复制'); else ctx.toast('请先修正错误'); });
    $('#sctDownload', root).addEventListener('click', () => { if (text) ctx.download('security.txt', text, 'text/plain;charset=utf-8'); else ctx.toast('请先修正错误'); });
    render();
  };

  /* ---------- Embed code generator ---------- */
  BT.embed = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row embed-row">
          <div class="field grow"><label class="field-label" for="embUrl">内容 URL <span>支持 iframe 地址、YouTube / Bilibili 视频链接或图片地址</span></label><input class="input input-mono" id="embUrl" type="text" value="https://www.youtube.com/watch?v=dQw4w9WgXcQ" spellcheck="false" autocomplete="off"></div>
          <div class="field field-narrow"><label class="field-label" for="embType">内容类型</label><select class="select" id="embType"><option value="iframe">iframe / 网页</option><option value="youtube" selected>YouTube 视频</option><option value="bilibili">Bilibili 视频</option><option value="image">图片</option></select></div>
          <div class="field field-narrow"><label class="field-label" for="embRatio">宽高比</label><select class="select" id="embRatio"><option value="16/9" selected>16 : 9</option><option value="4/3">4 : 3</option><option value="1/1">1 : 1</option><option value="9/16">9 : 16</option><option value="custom">自定义</option></select></div>
        </div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="embTitle">标题 / 替代文本</label><input class="input input-sm" id="embTitle" type="text" value="cfi.ccwu.cc 演示视频" spellcheck="false"></div>
          <div class="field field-narrow" id="embWH" hidden><label class="field-label" for="embW">宽度（px）</label><input class="input input-sm input-mono" id="embW" type="number" min="1" max="4000" value="640"></div>
          <div class="field field-narrow" id="embWH2" hidden><label class="field-label" for="embH">高度（px）</label><input class="input input-sm input-mono" id="embH" type="number" min="1" max="4000" value="360"></div>
          <label class="switch" for="embLazy"><input type="checkbox" id="embLazy" checked><span class="switch-track" aria-hidden="true"></span><span>懒加载 loading="lazy"</span></label>
          <label class="switch" for="embResponsive"><input type="checkbox" id="embResponsive" checked><span class="switch-track" aria-hidden="true"></span><span>响应式容器</span></label>
          <label class="switch" for="embFull"><input type="checkbox" id="embFull" checked><span class="switch-track" aria-hidden="true"></span><span>允许全屏</span></label>
        </div>
        <div class="alert alert-error" id="embError" hidden></div>
        <div class="stat-tiles" id="embStats"></div>
        <div class="result-box"><div class="result-head"><span class="result-title">嵌入代码</span><span class="hint">复制后粘贴到 HTML 中即可</span></div><pre class="result-pre" id="embOut">—</pre></div>
        <div class="panel-actions"><button class="btn btn-primary" type="button" id="embCopy">复制嵌入代码</button></div>
        <div class="result-box"><div class="result-head"><span class="result-title">预览比例</span><span class="hint" id="embPreviewMeta">—</span></div><div class="placeholder-stage"><div class="embed-preview" id="embPreview"><span>嵌入预览</span></div></div></div>
        <div class="alert alert-info">响应式模式使用外层容器按比例撑开高度，内部 iframe 绝对定位铺满，能在手机与桌面端保持比例；如果目标网站通过 <code>X-Frame-Options</code> 或 CSP 禁止被嵌入，iframe 会显示空白，此时只能改为新窗口打开链接。</div>
      </div>`;
    const urlEl = $('#embUrl', root), typeEl = $('#embType', root), ratioEl = $('#embRatio', root), titleEl = $('#embTitle', root), lazyEl = $('#embLazy', root), respEl = $('#embResponsive', root), fullEl = $('#embFull', root), wEl = $('#embW', root), hEl = $('#embH', root), whEl = $('#embWH', root), wh2El = $('#embWH2', root), err = $('#embError', root), statsEl = $('#embStats', root), outEl = $('#embOut', root), preview = $('#embPreview', root), previewMeta = $('#embPreviewMeta', root);
    const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    let code = '', ratioCss = 16 / 9;
    function render() {
      err.hidden = true;
      const raw = urlEl.value.trim();
      const type = typeEl.value;
      const title = titleEl.value.trim() || '嵌入内容';
      const ratioVal = ratioEl.value;
      whEl.hidden = wh2El.hidden = ratioVal !== 'custom';
      if (!raw) { err.textContent = '请输入要嵌入的内容 URL。'; err.hidden = false; statsEl.innerHTML = ''; outEl.textContent = '—'; code = ''; return; }
      if (!/^(https?:\/\/|\/)/i.test(raw)) { err.textContent = 'URL 需要以 https:// 或 / 开头。'; err.hidden = false; statsEl.innerHTML = ''; outEl.textContent = '—'; code = ''; return; }
      let src = raw, kind = type;
      if (type === 'youtube') {
        const m = raw.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
        if (!m && !/youtube\.com\/embed\//.test(raw)) { err.textContent = '无法从链接中识别 YouTube 视频 ID，请检查 URL 或改用 iframe 类型。'; err.hidden = false; statsEl.innerHTML = ''; outEl.textContent = '—'; code = ''; return; }
        if (m) src = 'https://www.youtube.com/embed/' + m[1];
      } else if (type === 'bilibili') {
        const bv = raw.match(/BV[0-9A-Za-z]{10,}/);
        if (!bv) { err.textContent = '无法从链接中识别 Bilibili BV 号，请检查 URL 或改用 iframe 类型。'; err.hidden = false; statsEl.innerHTML = ''; outEl.textContent = '—'; code = ''; return; }
        src = 'https://player.bilibili.com/player.html?bvid=' + bv[0] + '&page=1&high_quality=1';
      }
      let w = 640, h = 360;
      if (ratioVal === 'custom') {
        w = K.num(wEl.value, 640); h = K.num(hEl.value, 360);
        if (!(w > 0) || !(h > 0)) { err.textContent = '自定义宽度和高度需要大于 0 的数字。'; err.hidden = false; statsEl.innerHTML = ''; return; }
        ratioCss = w / h;
      } else {
        const [a, b] = ratioVal.split('/').map(Number);
        ratioCss = a / b; w = 640; h = Math.round(640 * b / a);
      }
      if (kind === 'image') {
        code = `<figure style="margin:0;max-width:100%">\n  <img src="${escAttr(src)}" alt="${escAttr(title)}"${lazyEl.checked ? ' loading="lazy"' : ''} style="max-width:100%;height:auto;border-radius:12px">\n  <figcaption>${escAttr(title)}</figcaption>\n</figure>`;
      } else {
        const attrs = [`src="${escAttr(src)}"`, `title="${escAttr(title)}"`];
        if (lazyEl.checked) attrs.push('loading="lazy"');
        if (respEl.checked) {
          const pad = (h / w * 100).toFixed(4).replace(/\.?0+$/, '');
          code = `<div style="position:relative;width:100%;padding-bottom:${ratioVal === 'custom' ? (100 / ratioCss).toFixed(3) + '%' : pad + '%'};height:0;overflow:hidden;border-radius:12px">\n  <iframe ${attrs.join(' ')} style="position:absolute;inset:0;width:100%;height:100%;border:0"${fullEl.checked ? ' allowfullscreen' : ''}></iframe>\n</div>`;
        } else {
          code = `<iframe ${attrs.join(' ')} width="${w}" height="${h}" style="border:0"${fullEl.checked ? ' allowfullscreen' : ''}></iframe>`;
        }
      }
      outEl.textContent = code;
      statsEl.innerHTML = K.statTiles([
        ['内容类型', type === 'image' ? '图片' : type === 'iframe' ? 'iframe 网页' : type === 'youtube' ? 'YouTube' : 'Bilibili', '自动规范化地址'],
        ['实际地址', src.length > 34 ? src.slice(0, 32) + '…' : src, '嵌入 src'],
        ['宽高比', ratioVal === 'custom' ? `${w} : ${h}` : ratioVal.replace('/', ' : '), respEl.checked ? '响应式自适应宽度' : `固定 ${w} × ${h}`],
        ['代码长度', code.length + ' 字符', '可直接粘贴到 HTML'],
      ], 0);
      preview.style.aspectRatio = String(ratioCss.toFixed(4));
      preview.style.width = ratioCss < 0.8 ? 'auto' : '100%';
      preview.style.height = ratioCss < 0.8 ? '260px' : 'auto';
      previewMeta.textContent = `${ratioVal === 'custom' ? `${w} × ${h}` : ratioVal.replace('/', ' : ')} · ${src}`;
    }
    [urlEl, typeEl, ratioEl, titleEl, wEl, hEl, lazyEl, respEl, fullEl].forEach((el) => { el.addEventListener('input', K.debounce(render, 120)); el.addEventListener('change', render); });
    $('#embCopy', root).addEventListener('click', () => { if (code) ctx.copy(code, '嵌入代码已复制'); else ctx.toast('请先修正错误'); });
    render();
  };
})();