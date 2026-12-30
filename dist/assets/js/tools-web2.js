/* Web Box tools (batch 2): sitemap / OG / placeholder / htaccess / minify /
   status & MIME reference / chmod / SPF+DMARC / redirects / security.txt /
   embed / CSP / redirect tester / manifest. Own implementation. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};
  const B = window.BOX_TOOLS;

  /* ---------- shared helpers ---------- */
  const grid2 = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px';
  const grid3 = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px';

  function outBox(label, dlName, rows) {
    const ta = T.textarea('', rows || 12);
    ta.readOnly = true;
    const bar = T.h('div', { class: 'row wrap', style: 'margin-bottom:8px' }, [
      T.copyBtn(() => ta.value),
      dlName ? T.btn('下载 ' + dlName, 'btn-ghost btn-sm', () =>
        ta.value ? T.download(dlName, ta.value) : T.toast('没有可下载的内容')) : null,
    ]);
    const wrap = T.h('div', { class: 'pane' }, [
      T.h('div', { class: 'pane-label', text: label || '输出' }), bar, ta,
    ]);
    return { wrap, ta, set(v) { ta.value = v == null ? '' : String(v); } };
  }

  function watch(els, fn) { fn(); T.onInput(els, fn); return fn; }
  const lines = (s) => String(s || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  const bytes = (s) => new Blob([s]).size;
  const today = () => new Date().toISOString().slice(0, 10);

  function twoCol(left, right) {
    return T.h('div', { class: 'tool-grid' }, [left, right]);
  }
  function stack(children) { return T.h('div', { class: 'stack' }, children); }

  /* ================= sitemapgen ================= */
  B.sitemapgen = function (root, T) {
    const urls = T.textarea('每行一个网址，例如：\nhttps://example.com/\nhttps://example.com/about', 12);
    urls.value = 'https://example.com/\nhttps://example.com/about\nhttps://example.com/blog/hello-world\n/products';
    const base = T.input('text', '相对路径的站点域名，如 https://example.com', 'https://example.com');
    const prio = T.select(['1.0', '0.9', '0.8', '0.7', '0.6', '0.5', '0.3', '0.1'], '0.8');
    const freq = T.select([['', '不设置'], 'always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'], 'weekly');
    const useMod = T.checkbox('包含 lastmod（最后修改日期）', true);
    const modDate = T.input('date', '', today());
    const out = outBox('sitemap.xml', 'sitemap.xml', 16);
    const err = T.errorBox();
    const meta = T.h('p', { class: 'hint' });

    function run() {
      err.clear();
      const baseUrl = base.value.trim().replace(/\/+$/, '');
      const seen = new Set(); const items = []; const bad = [];
      lines(urls.value).forEach((line) => {
        const parts = line.split('|').map((x) => x.trim());
        let u = parts[0];
        if (u.startsWith('/')) {
          if (!/^https?:\/\//i.test(baseUrl)) { bad.push(line + '（相对路径需要先填站点域名）'); return; }
          u = baseUrl + u;
        }
        let parsed;
        try { parsed = new URL(u); } catch (e) { bad.push(line); return; }
        if (!/^https?:$/.test(parsed.protocol)) { bad.push(line); return; }
        if (seen.has(u)) return;
        seen.add(u);
        const p = parts[1] && /^(0(\.\d+)?|1(\.0)?)$/.test(parts[1]) ? parts[1] : prio.value;
        const f = parts[2] || freq.value;
        const m = parts[3] || (useMod.box.checked ? modDate.value : '');
        items.push({ u, p, f, m });
      });
      if (bad.length) err.show('以下行不是有效网址，已跳过：' + bad.join('；'));
      if (!items.length) { out.set(''); meta.textContent = '还没有有效网址。'; return; }
      const body = items.map((it) => {
        let s = '  <url>\n    <loc>' + xmlEsc(it.u) + '</loc>\n';
        if (it.m) s += '    <lastmod>' + xmlEsc(it.m) + '</lastmod>\n';
        if (it.f) s += '    <changefreq>' + xmlEsc(it.f) + '</changefreq>\n';
        s += '    <priority>' + it.p + '</priority>\n  </url>';
        return s;
      }).join('\n');
      out.set('<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + body + '\n</urlset>\n');
      meta.textContent = '共 ' + items.length + ' 个网址（已去重），文件约 ' + T.fmtBytes(bytes(out.ta.value)) +
        '。单行可写「网址 | 优先级 | 更新频率 | 日期」覆盖默认值；单个 sitemap 上限 50000 个网址 / 50MB，超了要拆分并用 sitemap 索引。生成后放到站点根目录，并在 robots.txt 里加一行 Sitemap: 指向它。';
    }
    root.appendChild(stack([
      twoCol(
        stack([
          T.field('网址列表（每行一个）', urls),
          T.h('div', { style: grid2 }, [
            T.field('站点域名（补全相对路径）', base),
            T.field('默认优先级 priority', prio),
            T.field('默认更新频率 changefreq', freq),
            T.field('lastmod 日期', modDate),
          ]),
          useMod,
        ]),
        out.wrap),
      err.el, meta,
    ]));
    watch([urls, base, prio, freq, useMod, modDate], run);
  };

  /* ================= opengraph ================= */
  B.opengraph = function (root, T) {
    const title = T.input('text', '分享标题', 'CFI 百宝箱 · 打开就能用的极客工具盒');
    const desc = T.textarea('分享描述，建议 60–120 字', 3);
    desc.value = '332 件小工具装进 14 只盒子：网络诊断、开发调试、PDF、文本、转换、计算、设计、安全与影音，免登录即开即用。';
    const img = T.input('url', '分享图 URL，建议 1200×630', 'https://example.com/og.png');
    const site = T.input('text', '站点名', 'CFI.CCWU.CC');
    const url = T.input('url', '页面 URL', 'https://example.com/');
    const type = T.select(['website', 'article', 'product', 'profile', 'video.other'], 'website');
    const card = T.select([['summary_large_image', 'summary_large_image（大图）'], ['summary', 'summary（小图）']], 'summary_large_image');
    const out = outBox('Meta 代码（粘贴到 <head>）', null, 12);
    const preview = T.h('div', { class: 'stack' });
    const counts = T.h('p', { class: 'hint' });

    function hostOf(u) { try { return new URL(u).hostname; } catch (e) { return u || 'example.com'; } }
    function run() {
      const t = title.value.trim(), d = desc.value.trim(), im = img.value.trim(),
        sn = site.value.trim(), u = url.value.trim();
      const meta = [];
      const add = (s) => meta.push(s);
      if (t) { add('<title>' + T.esc(t) + '</title>'); add('<meta name="description" content="' + T.esc(d) + '">'); }
      add('<meta property="og:type" content="' + T.esc(type.value) + '">');
      if (sn) add('<meta property="og:site_name" content="' + T.esc(sn) + '">');
      if (t) add('<meta property="og:title" content="' + T.esc(t) + '">');
      if (d) add('<meta property="og:description" content="' + T.esc(d) + '">');
      if (u) add('<meta property="og:url" content="' + T.esc(u) + '">');
      if (im) {
        add('<meta property="og:image" content="' + T.esc(im) + '">');
        add('<meta property="og:image:width" content="1200">');
        add('<meta property="og:image:height" content="630">');
      }
      add('<meta name="twitter:card" content="' + T.esc(card.value) + '">');
      if (t) add('<meta name="twitter:title" content="' + T.esc(t) + '">');
      if (d) add('<meta name="twitter:description" content="' + T.esc(d) + '">');
      if (im) add('<meta name="twitter:image" content="' + T.esc(im) + '">');
      out.set(meta.join('\n'));
      counts.textContent = '标题 ' + t.length + ' 字（建议 ≤60）· 描述 ' + d.length +
        ' 字（建议 60–120）· 分享图建议 1200×630、小于 5MB，用绝对 URL。';

      preview.innerHTML = '';
      const imgBox = T.h('div', {
        style: 'aspect-ratio:1200/630;background:linear-gradient(135deg,#D4FF33,#9BE15D);' +
          'display:grid;place-items:center;color:#111;font-weight:700;border-radius:12px 12px 0 0;overflow:hidden',
      }, '1200 × 630 分享图');
      if (im) {
        const imEl = T.h('img', { src: im, alt: '', style: 'width:100%;height:100%;object-fit:cover' });
        imEl.addEventListener('error', () => { imEl.remove(); });
        imEl.addEventListener('load', () => { imgBox.textContent = ''; imgBox.appendChild(imEl); });
      }
      const cardEl = T.h('div', {
        style: 'border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--white);max-width:520px',
      }, [
        imgBox,
        T.h('div', { style: 'padding:14px 16px' }, [
          T.h('div', { class: 'hint', text: hostOf(u).toUpperCase() }),
          T.h('div', { style: 'font-weight:800;font-size:17px;line-height:1.4', text: t || '（标题）' }),
          T.h('div', { style: 'color:var(--muted);font-size:14px;line-height:1.6', text: d || '（描述）' }),
        ]),
      ]);
      preview.appendChild(T.h('div', { class: 'pane-label', text: '分享卡片预览（近似效果）' }));
      preview.appendChild(cardEl);
      preview.appendChild(T.h('p', { class: 'hint', text: '各平台抓取后会缓存卡片，改完图/标题后可用平台的调试工具强制刷新（如 Facebook Sharing Debugger、X Card Validator）。' }));
    }
    root.appendChild(stack([
      twoCol(stack([
        T.field('标题 og:title', title),
        T.field('描述 og:description', desc),
        T.field('分享图 og:image', img),
        T.h('div', { style: grid2 }, [
          T.field('站点名 og:site_name', site),
          T.field('页面 URL og:url', url),
          T.field('类型 og:type', type),
          T.field('Twitter 卡片类型', card),
        ]),
        counts,
      ]), stack([preview, out.wrap])),
    ]));
    watch([title, desc, img, site, url, type, card], run);
  };

  /* ================= placeholder ================= */
  B.placeholder = function (root, T) {
    const w = T.input('number', '宽', '800');
    const hgt = T.input('number', '高', '450');
    const bg = T.input('color', '', '#D4FF33');
    const fg = T.input('color', '', '#111111');
    const bgText = T.input('text', '#RRGGBB', '#D4FF33');
    const text = T.input('text', '占位文字（留空显示尺寸）', '');
    const fontSize = T.input('number', '字号 px（0=自动）', '0');
    const radius = T.input('number', '圆角 px', '16');
    const canvas = T.h('canvas', { class: 'tool-canvas' });
    const out = outBox('SVG 代码', 'placeholder.svg', 8);
    const err = T.errorBox();
    const note = T.h('p', { class: 'hint' });
    const presets = T.h('div', { class: 'row wrap' },
      [[1200, 630, 'OG 图'], [800, 450, '16:9'], [600, 400, '3:2'], [400, 400, '1:1'], [1080, 1080, '方形帖'], [300, 250, '广告位']]
        .map(([pw, ph, label]) => T.btn(pw + '×' + ph + ' ' + label, 'btn-ghost btn-sm', () => {
          w.value = pw; hgt.value = ph; run();
        })));

    function dims() {
      const W = Math.round(Number(w.value)), H = Math.round(Number(hgt.value));
      if (!W || !H || W < 1 || H < 1 || W > 8000 || H > 8000) throw new Error('宽高请填 1–8000 的整数。');
      return [W, H];
    }
    function label(W, H) { return text.value.trim() || (W + ' × ' + H); }
    function fsize(W, H) {
      const manual = Number(fontSize.value);
      return manual > 0 ? manual : Math.max(12, Math.round(Math.min(W, H) / 8));
    }
    function run() {
      err.clear();
      let W, H;
      try { [W, H] = dims(); } catch (e) { err.show(e.message); return; }
      const bgc = bgText.value.trim() || bg.value;
      const fgc = fg.value;
      const r = Math.max(0, Math.min(Number(radius.value) || 0, W / 2, H / 2));
      const fs = fsize(W, H);
      canvas.width = W; canvas.height = H;
      canvas.style.width = '100%'; canvas.style.height = 'auto';
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = bgc;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(0, 0, W, H, r); else ctx.rect(0, 0, W, H);
      ctx.fill();
      ctx.fillStyle = fgc;
      ctx.font = '700 ' + fs + 'px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label(W, H), W / 2, H / 2, W * 0.92);
      out.set('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H +
        '" viewBox="0 0 ' + W + ' ' + H + '">\n' +
        '  <rect width="' + W + '" height="' + H + '" rx="' + r + '" fill="' + T.esc(bgc) + '"/>\n' +
        '  <text x="50%" y="50%" font-family="system-ui,sans-serif" font-size="' + fs +
        '" font-weight="700" fill="' + T.esc(fgc) + '" text-anchor="middle" dominant-baseline="middle">' +
        T.esc(label(W, H)) + '</text>\n</svg>\n');
      note.textContent = '也可以用在线占位图 URL 格式（需联网，仅作格式参考）：https://placehold.co/' +
        W + 'x' + H + '/' + bgc.replace('#', '') + '/' + fgc.replace('#', '') +
        '?text=' + encodeURIComponent(label(W, H)) + ' 。本地生成的 PNG/SVG 无需联网，推荐直接下载用。';
    }
    bg.addEventListener('input', () => { bgText.value = bg.value; });
    bgText.addEventListener('input', () => {
      if (/^#[0-9a-f]{6}$/i.test(bgText.value.trim())) bg.value = bgText.value.trim();
    });
    const dlPng = T.btn('下载 PNG', 'btn-primary btn-sm', () => {
      canvas.toBlob((blob) => {
        if (blob) T.download('placeholder-' + canvas.width + 'x' + canvas.height + '.png', blob);
      }, 'image/png');
    });
    const copyData = T.btn('复制 SVG Data URI', 'btn-ghost btn-sm', () =>
      T.copyText('data:image/svg+xml,' + encodeURIComponent(out.ta.value)));
    root.appendChild(stack([
      presets,
      twoCol(stack([
        T.h('div', { style: grid3 }, [
          T.field('宽度 px', w), T.field('高度 px', hgt), T.field('圆角 px', radius),
          T.field('背景色', bg), T.field('背景色值', bgText), T.field('文字色', fg),
          T.field('字号 px（0=自动）', fontSize),
        ]),
        T.field('占位文字', text),
        T.h('div', { class: 'row wrap' }, [dlPng, copyData]),
        err.el, note,
      ]), stack([
        T.h('div', { class: 'pane-label', text: '预览' }), canvas, out.wrap,
      ])),
    ]));
    watch([w, hgt, bg, fg, bgText, text, fontSize, radius], run);
  };

  /* ================= htaccess ================= */
  B.htaccess = function (root, T) {
    const https = T.checkbox('强制 HTTPS（http → https 301）', true);
    const wwwMode = T.seg([['none', '不处理 www'], ['www', '统一到 www'], ['nonwww', '统一到无 www']], 'nonwww', () => run());
    const domain = T.input('text', '你的域名，如 example.com', 'example.com');
    const slash = T.checkbox('去掉 URL 末尾斜杠（目录除外）', false);
    const listing = T.checkbox('禁止目录列表（Options -Indexes）', true);
    const gzip = T.checkbox('开启 Gzip 压缩（mod_deflate）', true);
    const cache = T.checkbox('静态资源缓存头（图片/CSS/JS 30 天）', true);
    const hotlink = T.checkbox('图片防盗链（只允许本站引用）', false);
    const notFound = T.input('text', '自定义 404 页面路径，可留空', '/404.html');
    const redirects = T.textarea('自定义重定向，每行：旧路径 新地址 状态码\n/old-page /new-page 301\n/blog/old https://example.com/blog/new 302', 5);
    redirects.value = '/old-page /new-page 301';
    const out = outBox('.htaccess 内容', '.htaccess', 18);
    const err = T.errorBox();

    function run() {
      err.clear();
      const dom = domain.value.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      const parts = ['# Generated by CFI Toolbox — 放到网站根目录，改前先备份原文件'];
      const rewrites = [];
      if (https.box.checked) rewrites.push(
        '# 强制 HTTPS',
        'RewriteCond %{HTTPS} off',
        'RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]');
      if (wwwMode.get() === 'www' && dom) rewrites.push(
        '# 统一到 www',
        'RewriteCond %{HTTP_HOST} ^' + dom.replace(/\./g, '\\.') + '$ [NC]',
        'RewriteRule ^ https://www.' + dom + '%{REQUEST_URI} [L,R=301]');
      if (wwwMode.get() === 'nonwww' && dom) rewrites.push(
        '# 统一到无 www',
        'RewriteCond %{HTTP_HOST} ^www\\.' + dom.replace(/\./g, '\\.') + '$ [NC]',
        'RewriteRule ^ https://' + dom + '%{REQUEST_URI} [L,R=301]');
      if (slash.box.checked) rewrites.push(
        '# 去掉末尾斜杠',
        'RewriteCond %{REQUEST_FILENAME} !-d',
        'RewriteRule ^(.+)/$ /$1 [L,R=301]');
      if (hotlink.box.checked && dom) rewrites.push(
        '# 图片防盗链',
        'RewriteCond %{HTTP_REFERER} !^$',
        'RewriteCond %{HTTP_REFERER} !^https?://(www\\.)?' + dom.replace(/\./g, '\\.') + '/ [NC]',
        'RewriteRule \\.(jpg|jpeg|png|gif|webp|svg)$ - [F,NC,L]');
      if (rewrites.length) parts.push('RewriteEngine On', ...rewrites);
      const redirLines = [];
      lines(redirects.value).forEach((line) => {
        const m = line.split(/\s+/);
        if (m.length < 2) { err.show('重定向行格式不对（应为：旧路径 新地址 [状态码]）：' + line); return; }
        const code = ['301', '302', '307', '308'].includes(m[2]) ? m[2] : '301';
        const from = m[0].startsWith('/') ? m[0] : '/' + m[0];
        redirLines.push('Redirect ' + code + ' ' + from + ' ' + m[1]);
      });
      if (redirLines.length) parts.push('', '# 自定义重定向', ...redirLines);
      if (listing.box.checked) parts.push('', 'Options -Indexes');
      if (notFound.value.trim()) parts.push('ErrorDocument 404 ' + notFound.value.trim());
      if (gzip.box.checked) parts.push('',
        '<IfModule mod_deflate.c>',
        '  AddOutputFilterByType DEFLATE text/html text/css application/javascript application/json image/svg+xml',
        '</IfModule>');
      if (cache.box.checked) parts.push('',
        '<IfModule mod_expires.c>',
        '  ExpiresActive On',
        '  ExpiresByType image/jpeg "access plus 30 days"',
        '  ExpiresByType image/png "access plus 30 days"',
        '  ExpiresByType image/webp "access plus 30 days"',
        '  ExpiresByType text/css "access plus 30 days"',
        '  ExpiresByType application/javascript "access plus 30 days"',
        '  ExpiresByType text/html "access plus 0 seconds"',
        '</IfModule>');
      out.set(parts.join('\n') + '\n');
    }
    root.appendChild(stack([
      twoCol(stack([
        T.field('域名', domain),
        T.field('www 处理', wwwMode),
        https, slash, listing, gzip, cache, hotlink,
        T.field('自定义 404', notFound),
        T.field('自定义重定向', redirects),
      ]), out.wrap),
      err.el,
      T.h('p', { class: 'hint', text: '仅适用于 Apache 且开启 AllowOverride；Nginx 不读 .htaccess，请用「重定向规则生成」里的 Nginx 格式。上传后逐条测试跳转，避免循环重定向。' }),
    ]));
    watch([domain, https, slash, listing, gzip, cache, hotlink, notFound, redirects], run);
    run();
  };

  /* ================= htmlmin ================= */
  B.htmlmin = function (root, T) {
    const comments = T.checkbox('移除注释（保留条件注释）', true);
    const collapse = T.checkbox('折叠多余空白', true);
    const tagSpace = T.checkbox('移除标签间空白', true);
    const attrQuotes = T.checkbox('移除可省的属性引号（谨慎）', false);

    function minify(src) {
      const stash = [];
      let s = src.replace(/<(pre|textarea|script|style)\b[\s\S]*?<\/\1\s*>/gi, (m) => {
        stash.push(m); return '\u0001' + (stash.length - 1) + '\u0002';
      });
      if (comments.box.checked) {
        s = s.replace(/<!--(?!\[if)[\s\S]*?-->/g, '');
      }
      if (collapse.box.checked) s = s.replace(/[ \t\r\n\f]+/g, ' ');
      if (tagSpace.box.checked) s = s.replace(/>\s+</g, '><');
      if (attrQuotes.box.checked) {
        s = s.replace(/(\s[\w-]+)="([A-Za-z0-9\-._~:\/?#\[\]@!$&'()*+,;=%]+)"/g, '$1=$2');
      }
      s = s.trim();
      s = s.replace(/\u0001(\d+)\u0002/g, (_, i) => stash[Number(i)]);
      return s;
    }
    const example = '<!DOCTYPE html>\n<html lang="zh-CN">\n  <head>\n    <!-- 页面标题 -->\n' +
      '    <title>  示例页面  </title>\n  </head>\n  <body>\n    <h1>  你好，世界  </h1>\n' +
      '    <p>这是一段    带有多余空白的\n       文本。</p>\n    <pre>  pre 里的  空白\n  会被保留</pre>\n  </body>\n</html>';
    T.ioTool(root, {
      placeholder: '粘贴 HTML…', rows: 14, example, prefillExample: true,
      inLabel: '原始 HTML', outLabel: '压缩后',
      actions: [comments, collapse, tagSpace, attrQuotes],
      watch: [comments, collapse, tagSpace, attrQuotes],
      downloadName: 'minified.html',
      transform(v) {
        if (!v.trim()) return '';
        return minify(v);
      },
      meta(inp, out) {
        if (!inp) return '';
        const a = bytes(inp), b = bytes(out);
        return '压缩前 ' + T.fmtBytes(a) + ' → 压缩后 ' + T.fmtBytes(b) +
          '，减少 ' + (a ? Math.round((1 - b / a) * 100) : 0) + '%（pre/textarea/script/style 内容原样保留）';
      },
    });
  };

  /* ================= cssmin ================= */
  B.cssmin = function (root, T) {
    const mode = T.seg([['min', '压缩'], ['beauty', '美化']], 'min', () => io.run());
    const keepBang = T.checkbox('保留 /*! 版权注释', true);

    function minifyCss(src) {
      const strings = [];
      let s = src.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, (m) => {
        strings.push(m); return '\u0001' + (strings.length - 1) + '\u0002';
      });
      s = s.replace(/\/\*[\s\S]*?\*\//g, (m) =>
        keepBang.box.checked && m.startsWith('/*!') ? m : '');
      s = s.replace(/\s+/g, ' ')
        .replace(/\s*([{}:;,>+~])\s*/g, '$1')
        .replace(/;}/g, '}')
        .replace(/:\s+/g, ':')
        .replace(/\b0(px|em|rem|%|vh|vw|s|ms)\b/g, '0')
        .replace(/(^|[\s:,(])0\.(\d)/g, '$1.$2')
        .trim();
      return s.replace(/\u0001(\d+)\u0002/g, (_, i) => strings[Number(i)]);
    }
    function beautifyCss(src) {
      const min = minifyCss(src);
      let indent = 0; const outLines = [];
      min.split(/([{};])/).forEach((tok) => {
        if (!tok) return;
        if (tok === '}') { indent = Math.max(0, indent - 1); outLines.push('  '.repeat(indent) + '}'); }
        else if (tok === '{') { outLines[outLines.length - 1] += ' {'; indent++; }
        else if (tok === ';') { outLines[outLines.length - 1] += ';'; }
        else {
          tok.split(',').forEach((part, i, arr) => {
            const p = part.trim();
            if (p) outLines.push('  '.repeat(indent) + p + (i < arr.length - 1 ? ',' : ''));
          });
        }
      });
      return outLines.join('\n');
    }
    const example = '/* 主样式 */\nbody {\n  margin : 0px ;\n  color : #111111 ;\n  font-size: 0.95rem;\n}\n' +
      '.btn , .card > .title {\n  padding: 10px  20px;\n  background: url("a b.png") no-repeat;\n}\n';
    const io = T.ioTool(root, {
      placeholder: '粘贴 CSS…', rows: 14, example, prefillExample: true,
      inLabel: '原始 CSS', outLabel: '处理后',
      actions: [mode, keepBang],
      watch: [keepBang],
      downloadName: 'style.min.css',
      transform(v) {
        if (!v.trim()) return '';
        return mode.get() === 'min' ? minifyCss(v) : beautifyCss(v);
      },
      meta(inp, out) {
        if (!inp) return '';
        const a = bytes(inp), b = bytes(out);
        return T.fmtBytes(a) + ' → ' + T.fmtBytes(b) +
          (mode.get() === 'min' && a ? '，减少 ' + Math.round((1 - b / a) * 100) + '%' : '');
      },
    });
  };

  /* ================= httpstatus ================= */
  const HTTP_CODES = [
    [100, 'Continue', '继续', '客户端应继续发送请求体'],
    [101, 'Switching Protocols', '切换协议', '升级协议，如 WebSocket 握手'],
    [102, 'Processing', '处理中', '服务器已收到请求正在处理（WebDAV）'],
    [103, 'Early Hints', '早期提示', '先返回 Link 等头加速预加载'],
    [200, 'OK', '成功', '请求成功，最常见的正常响应'],
    [201, 'Created', '已创建', '资源创建成功，常用于 POST'],
    [202, 'Accepted', '已接受', '已受理但尚未处理完，异步任务'],
    [203, 'Non-Authoritative Information', '非权威信息', '代理修改过的响应元信息'],
    [204, 'No Content', '无内容', '成功但无响应体，如 DELETE'],
    [205, 'Reset Content', '重置内容', '要求客户端重置表单视图'],
    [206, 'Partial Content', '部分内容', 'Range 分段下载/断点续传'],
    [207, 'Multi-Status', '多状态', 'WebDAV 多个资源状态'],
    [208, 'Already Reported', '已报告', 'WebDAV 避免重复列举'],
    [226, 'IM Used', '已使用实例操作', '增量编码响应'],
    [300, 'Multiple Choices', '多种选择', '多个可选资源，需客户端选择'],
    [301, 'Moved Permanently', '永久重定向', 'SEO 权重转移，浏览器会缓存'],
    [302, 'Found', '临时重定向', '临时跳转，方法可能被改成 GET'],
    [303, 'See Other', '查看其他', 'POST 后跳到结果页用 GET'],
    [304, 'Not Modified', '未修改', '协商缓存命中，用本地缓存'],
    [307, 'Temporary Redirect', '临时重定向', '保持请求方法不变地跳转'],
    [308, 'Permanent Redirect', '永久重定向', '保持方法不变的永久跳转'],
    [400, 'Bad Request', '请求错误', '参数/格式有误，服务器不理解'],
    [401, 'Unauthorized', '未认证', '需要登录或令牌无效'],
    [402, 'Payment Required', '需要付费', '预留，少数 API 用作欠费'],
    [403, 'Forbidden', '禁止访问', '已认证但无权限，或被 WAF 拦'],
    [404, 'Not Found', '未找到', '路径不存在或资源已删除'],
    [405, 'Method Not Allowed', '方法不允许', '如对只读接口发 POST'],
    [406, 'Not Acceptable', '不接受', '无法生成 Accept 要求的内容类型'],
    [407, 'Proxy Authentication Required', '需要代理认证', '先向代理服务器认证'],
    [408, 'Request Timeout', '请求超时', '客户端发送太慢被断开'],
    [409, 'Conflict', '冲突', '资源状态冲突，如重复创建'],
    [410, 'Gone', '已删除', '资源永久删除，比 404 更明确'],
    [411, 'Length Required', '需要长度', '缺少 Content-Length'],
    [412, 'Precondition Failed', '前置条件失败', 'If-Match 等条件不满足'],
    [413, 'Payload Too Large', '请求体过大', '上传文件超过限制'],
    [414, 'URI Too Long', 'URI 过长', 'URL 超过服务器上限'],
    [415, 'Unsupported Media Type', '媒体类型不支持', 'Content-Type 不被接受'],
    [416, 'Range Not Satisfiable', '范围不可满足', 'Range 超出文件大小'],
    [417, 'Expectation Failed', '期望失败', 'Expect 头无法满足'],
    [418, "I'm a teapot", '我是茶壶', '愚人节玩笑状态码'],
    [421, 'Misdirected Request', '请求错向', '请求发给了无法响应的服务器'],
    [422, 'Unprocessable Entity', '无法处理实体', '格式对但语义校验不过，表单错误常用'],
    [423, 'Locked', '已锁定', '资源被锁定（WebDAV）'],
    [424, 'Failed Dependency', '依赖失败', '依赖的请求先失败了'],
    [425, 'Too Early', '太早', '不愿处理可能被重放的请求'],
    [426, 'Upgrade Required', '需要升级协议', '要求切换到 TLS 等协议'],
    [428, 'Precondition Required', '需要前置条件', '要求带 If-Match 防覆盖'],
    [429, 'Too Many Requests', '请求过多', '限流，配合 Retry-After'],
    [431, 'Request Header Fields Too Large', '请求头过大', 'Cookie/头超出限制'],
    [451, 'Unavailable For Legal Reasons', '因法律原因不可用', '内容因法规被屏蔽'],
    [500, 'Internal Server Error', '服务器内部错误', '后端代码异常，看服务端日志'],
    [501, 'Not Implemented', '未实现', '服务器不支持该方法/功能'],
    [502, 'Bad Gateway', '网关错误', '反代上游返回了无效响应或已挂'],
    [503, 'Service Unavailable', '服务不可用', '过载/维护中，稍后重试'],
    [504, 'Gateway Timeout', '网关超时', '上游在时限内没响应'],
    [505, 'HTTP Version Not Supported', 'HTTP 版本不支持', '协议版本不被支持'],
    [507, 'Insufficient Storage', '存储不足', '服务器空间不够（WebDAV）'],
    [508, 'Loop Detected', '检测到循环', 'WebDAV 深度请求死循环'],
    [511, 'Network Authentication Required', '需要网络认证', '公共 Wi-Fi 登录页拦截'],
  ];
  B.httpstatus = function (root, T) {
    const q = T.input('search', '搜索状态码、英文名或中文，如 404 / 网关 / redirect');
    let cat = 'all';
    const seg = T.seg([['all', '全部'], ['1', '1xx 信息'], ['2', '2xx 成功'], ['3', '3xx 重定向'],
      ['4', '4xx 客户端错误'], ['5', '5xx 服务端错误']], 'all', (v) => { cat = v; run(); });
    const list = T.h('div', { class: 'stack' });
    const meta = T.h('p', { class: 'hint' });
    function run() {
      const kw = q.value.trim().toLowerCase();
      const rows = HTTP_CODES.filter(([code, en, zh, desc]) =>
        (cat === 'all' || String(code)[0] === cat) &&
        (!kw || String(code).includes(kw) || en.toLowerCase().includes(kw) ||
          zh.includes(kw) || desc.includes(kw)));
      list.innerHTML = '';
      if (!rows.length) list.appendChild(T.h('p', { class: 'hint', text: '没有匹配的状态码，换个关键词试试。' }));
      rows.forEach(([code, en, zh, desc]) => {
        const row = T.h('button', {
          type: 'button', class: 'chip',
          style: 'justify-content:flex-start;text-align:left;width:100%;padding:10px 14px;border-radius:12px',
          title: '点击复制',
          onclick: () => T.copyText(code + ' ' + en),
        }, [
          T.h('b', { style: 'font-family:var(--font-mono);min-width:44px', text: String(code) }),
          T.h('span', { style: 'font-weight:700', text: en + ' · ' + zh }),
          T.h('span', { class: 'hint', text: desc }),
        ]);
        list.appendChild(row);
      });
      meta.textContent = '显示 ' + rows.length + ' / ' + HTTP_CODES.length + ' 个状态码，点击任意行复制「代码 + 英文名」。';
    }
    root.appendChild(stack([
      T.h('div', { class: 'row wrap' }, [seg]),
      T.field('搜索', q), meta, list,
    ]));
    watch([q], run);
  };

  /* ================= mime ================= */
  const MIME_DATA = ('html|text/html|HTML 文档,htm|text/html|HTML 文档,css|text/css|样式表,' +
    'js|text/javascript|JavaScript,mjs|text/javascript|ES 模块,json|application/json|JSON 数据,' +
    'xml|application/xml|XML,txt|text/plain|纯文本,md|text/markdown|Markdown,csv|text/csv|CSV 表格,' +
    'png|image/png|PNG 图片,jpg|image/jpeg|JPEG 图片,jpeg|image/jpeg|JPEG 图片,gif|image/gif|GIF 动图,' +
    'webp|image/webp|WebP 图片,svg|image/svg+xml|SVG 矢量图,ico|image/x-icon|网站图标,' +
    'bmp|image/bmp|位图,tiff|image/tiff|TIFF 图片,avif|image/avif|AVIF 图片,heic|image/heic|HEIC 照片,' +
    'mp3|audio/mpeg|MP3 音频,wav|audio/wav|WAV 音频,ogg|audio/ogg|OGG 音频,m4a|audio/mp4|M4A 音频,' +
    'flac|audio/flac|FLAC 无损,aac|audio/aac|AAC 音频,opus|audio/opus|Opus 音频,' +
    'mp4|video/mp4|MP4 视频,webm|video/webm|WebM 视频,mov|video/quicktime|MOV 视频,' +
    'avi|video/x-msvideo|AVI 视频,mkv|video/x-matroska|MKV 视频,m3u8|application/vnd.apple.mpegurl|HLS 播放列表,' +
    'ts|video/mp2t|MPEG-TS 分片,pdf|application/pdf|PDF 文档,zip|application/zip|ZIP 压缩包,' +
    'gz|application/gzip|Gzip 压缩,tar|application/x-tar|Tar 归档,rar|application/vnd.rar|RAR 压缩包,' +
    '7z|application/x-7z-compressed|7z 压缩包,bz2|application/x-bzip2|Bzip2 压缩,xz|application/x-xz|XZ 压缩,' +
    'doc|application/msword|Word 旧版,docx|application/vnd.openxmlformats-officedocument.wordprocessingml.document|Word 文档,' +
    'xls|application/vnd.ms-excel|Excel 旧版,xlsx|application/vnd.openxmlformats-officedocument.spreadsheetml.sheet|Excel 表格,' +
    'ppt|application/vnd.ms-powerpoint|PPT 旧版,pptx|application/vnd.openxmlformats-officedocument.presentationml.presentation|PPT 演示,' +
    'odt|application/vnd.oasis.opendocument.text|OpenDocument 文本,rtf|application/rtf|RTF 文档,' +
    'epub|application/epub+zip|EPUB 电子书,mobi|application/x-mobipocket-ebook|MOBI 电子书,' +
    'woff|font/woff|WOFF 字体,woff2|font/woff2|WOFF2 字体,ttf|font/ttf|TrueType 字体,otf|font/otf|OpenType 字体,' +
    'eot|application/vnd.ms-fontobject|EOT 字体,wasm|application/wasm|WebAssembly,' +
    'bin|application/octet-stream|通用二进制,exe|application/octet-stream|Windows 程序,' +
    'dmg|application/octet-stream|macOS 镜像,iso|application/octet-stream|光盘镜像,' +
    'apk|application/vnd.android.package-archive|Android 安装包,deb|application/vnd.debian.binary-package|Debian 包,' +
    'sh|application/x-sh|Shell 脚本,py|text/x-python|Python 源码,php|application/x-httpd-php|PHP,' +
    'sql|application/sql|SQL 脚本,yaml|application/yaml|YAML,yml|application/yaml|YAML,' +
    'toml|application/toml|TOML,ini|text/plain|INI 配置,log|text/plain|日志,' +
    'ics|text/calendar|日历事件,vcf|text/vcard|名片,eml|message/rfc822|邮件,' +
    'rss|application/rss+xml|RSS 订阅,atom|application/atom+xml|Atom 订阅,' +
    'webmanifest|application/manifest+json|PWA Manifest,map|application/json|Source Map,' +
    'glb|model/gltf-binary|glTF 模型,gltf|model/gltf+json|glTF 模型,stl|model/stl|STL 模型,' +
    'psd|image/vnd.adobe.photoshop|Photoshop 文件,ai|application/pdf|Illustrator 文件,' +
    'sketch|application/octet-stream|Sketch 文件,fig|application/octet-stream|Figma 文件,' +
    'torrent|application/x-bittorrent|BT 种子,wasm|application/wasm|WebAssembly 模块,' +
    'mid|audio/midi|MIDI,midi|audio/midi|MIDI,kar|audio/midi|卡拉 OK MIDI,' +
    '3gp|video/3gpp|3GP 视频,flv|video/x-flv|FLV 视频,wmv|video/x-ms-wmv|WMV 视频,' +
    'swf|application/x-shockwave-flash|Flash,xhtml|application/xhtml+xml|XHTML,' +
    'jar|application/java-archive|Java 包,class|application/java-vm|Java 字节码')
    .split(',').map((s) => s.split('|'));
  B.mime = function (root, T) {
    const q = T.input('search', '输入扩展名或 MIME，如 png / image / 表格');
    const list = T.h('div', { class: 'stack' });
    const meta = T.h('p', { class: 'hint' });
    function run() {
      const kw = q.value.trim().toLowerCase().replace(/^\./, '');
      const rows = MIME_DATA.filter(([ext, mime, desc]) =>
        !kw || ext.includes(kw) || mime.toLowerCase().includes(kw) || desc.includes(kw));
      list.innerHTML = '';
      if (!rows.length) list.appendChild(T.h('p', { class: 'hint', text: '没找到，未知类型一般用 application/octet-stream。' }));
      rows.slice(0, 120).forEach(([ext, mime, desc]) => {
        list.appendChild(T.h('button', {
          type: 'button', class: 'chip',
          style: 'justify-content:flex-start;text-align:left;width:100%;padding:10px 14px;border-radius:12px',
          title: '点击复制 MIME',
          onclick: () => T.copyText(mime),
        }, [
          T.h('b', { style: 'font-family:var(--font-mono);min-width:90px', text: '.' + ext }),
          T.h('span', { style: 'font-family:var(--font-mono);font-size:13px', text: mime }),
          T.h('span', { class: 'hint', text: desc }),
        ]));
      });
      meta.textContent = '显示 ' + Math.min(rows.length, 120) + ' / ' + MIME_DATA.length +
        ' 条，点击任意行复制 MIME 类型。文本类建议带 charset，如 text/html; charset=utf-8。';
    }
    root.appendChild(stack([T.field('搜索扩展名 / MIME / 说明', q), meta, list]));
    watch([q], run);
  };

  /* ================= chmod ================= */
  B.chmod = function (root, T) {
    const groups = [['所有者 u', 'rwx'], ['所属组 g', 'rwx'], ['其他人 o', 'rwx']];
    const boxes = [];
    const groupEls = groups.map(([label], gi) => {
      const row = T.h('div', { class: 'row wrap' });
      ['读 r (4)', '写 w (2)', '执行 x (1)'].forEach((lab, bi) => {
        const cb = T.checkbox(lab, gi === 0 || bi === 0);
        boxes.push(cb);
        row.appendChild(cb);
      });
      return T.field(label, row);
    });
    const suid = T.checkbox('setuid (4)', false);
    const sgid = T.checkbox('setgid (2)', false);
    const sticky = T.checkbox('sticky 粘滞位 (1)', false);
    const octal = T.input('text', '如 755 或 4755', '755');
    const fname = T.input('text', '文件名', 'file.txt');
    const recursive = T.checkbox('递归 -R（目录）', false);
    const out = outBox('结果', null, 6);
    const err = T.errorBox();
    let syncing = false;

    function fromBoxes() {
      if (syncing) return;
      const digits = [0, 1, 2].map((gi) =>
        [0, 1, 2].reduce((sum, bi) => sum + (boxes[gi * 3 + bi].box.checked ? [4, 2, 1][bi] : 0), 0));
      const special = (suid.box.checked ? 4 : 0) + (sgid.box.checked ? 2 : 0) + (sticky.box.checked ? 1 : 0);
      syncing = true;
      octal.value = (special ? String(special) : '') + digits.join('');
      syncing = false;
      render(digits, special);
    }
    function fromOctal() {
      if (syncing) return;
      const v = octal.value.trim();
      if (!/^[0-7]{3,4}$/.test(v)) { err.show('八进制权限应为 3–4 位 0–7 数字，如 755、644、4755。'); return; }
      err.clear();
      const padded = v.padStart(4, '0');
      const special = Number(padded[0]);
      const digits = padded.slice(1).split('').map(Number);
      syncing = true;
      digits.forEach((d, gi) => [4, 2, 1].forEach((bit, bi) => {
        boxes[gi * 3 + bi].box.checked = !!(d & bit);
      }));
      suid.box.checked = !!(special & 4);
      sgid.box.checked = !!(special & 2);
      sticky.box.checked = !!(special & 1);
      syncing = false;
      render(digits, special);
    }
    function render(digits, special) {
      err.clear();
      const sym = digits.map((d, gi) => {
        let s = (d & 4 ? 'r' : '-') + (d & 2 ? 'w' : '-');
        const x = !!(d & 1);
        if (gi === 0 && (special & 4)) s += x ? 's' : 'S';
        else if (gi === 1 && (special & 2)) s += x ? 's' : 'S';
        else if (gi === 2 && (special & 1)) s += x ? 't' : 'T';
        else s += x ? 'x' : '-';
        return s;
      }).join('');
      const oct = (special ? String(special) : '') + digits.join('');
      const name = fname.value.trim() || 'file';
      const cmd = 'chmod ' + (recursive.box.checked ? '-R ' : '') + oct + ' ' + name;
      const explain = digits.map((d, i) =>
        groups[i][0] + '：' + (d & 4 ? '可读 ' : '') + (d & 2 ? '可写 ' : '') +
        (d & 1 ? '可执行' : '') + (d === 0 ? '无权限' : '')).join('；');
      out.set('八进制：' + oct + '\n符号表示：' + sym + '（ls -l 里文件为 -' + sym + '，目录为 d' + sym + '）\n' +
        '命令：' + cmd + '\n说明：' + explain +
        (special ? '\n特殊位：' + [suid.box.checked && 'setuid 以文件所有者身份运行',
          sgid.box.checked && 'setgid 以所属组身份运行/继承组',
          sticky.box.checked && 'sticky 只有所有者能删自己的文件（如 /tmp）'].filter(Boolean).join('；') : ''));
    }
    root.appendChild(stack([
      T.h('div', { style: grid3 }, groupEls),
      T.h('div', { class: 'row wrap' }, [suid, sgid, sticky, recursive]),
      T.h('div', { style: grid2 }, [
        T.field('八进制（可直接改）', octal),
        T.field('文件名', fname),
      ]),
      out.wrap, err.el,
      T.h('p', { class: 'hint', text: '常见值：755 可执行文件/目录、644 普通文件、600 私钥、777 所有人可写（危险，慎用）。' }),
    ]));
    boxes.concat([suid, sgid, sticky, recursive]).forEach((cb) =>
      cb.box.addEventListener('change', fromBoxes));
    T.onInput([fname], fromBoxes);
    octal.addEventListener('input', T.debounce(fromOctal, 150));
    fromOctal();
  };

  /* ================= spf (+DMARC) ================= */
  B.spf = function (root, T) {
    const domain = T.input('text', '发信域名，如 example.com', 'example.com');
    const presets = [
      ['_spf.google.com', 'Google Workspace', false],
      ['spf.protection.outlook.com', 'Microsoft 365', false],
      ['sendgrid.net', 'SendGrid', false],
      ['servers.mcsv.net', 'Mailchimp', false],
      ['amazonses.com', 'Amazon SES', false],
      ['spf.mail.qq.com', '腾讯企业邮', false],
      ['spf.163.com', '网易企业邮', false],
    ];
    const presetBoxes = presets.map(([host, label, on]) => {
      const cb = T.checkbox(label + '（include:' + host + '）', on);
      cb.dataset.host = host;
      return cb;
    });
    const includes = T.textarea('其他 include 域名，每行一个', 3);
    const ip4 = T.input('text', 'ip4 地址/网段，逗号分隔，如 203.0.113.10, 198.51.100.0/24');
    const ip6 = T.input('text', 'ip6 地址/网段，逗号分隔');
    const useMx = T.checkbox('mx（域名 MX 服务器可发信）', true);
    const useA = T.checkbox('a（域名 A 记录服务器可发信）', false);
    const all = T.seg([['-all', '-all 严格拒绝'], ['~all', '~all 软失败'], ['?all', '?all 中立'], ['+all', '+all 全放行（危险）']],
      '~all', () => run());
    const spfOut = outBox('SPF TXT 记录', null, 5);
    const dmarcPolicy = T.seg([['none', 'none 仅监控'], ['quarantine', 'quarantine 进垃圾箱'], ['reject', 'reject 拒绝']], 'none', () => run());
    const rua = T.input('email', '汇总报告邮箱，如 dmarc@example.com', 'dmarc@example.com');
    const pct = T.input('number', '生效百分比 0–100', '100');
    const align = T.checkbox('严格对齐 adkim=s; aspf=s', false);
    const dmarcOut = outBox('DMARC TXT 记录', null, 5);
    const note = T.h('p', { class: 'hint' });

    function run() {
      const dom = domain.value.trim() || 'example.com';
      const mechs = [];
      let lookups = 0;
      presetBoxes.forEach((cb) => {
        if (cb.box.checked) { mechs.push('include:' + cb.dataset.host); lookups++; }
      });
      lines(includes.value).forEach((h) => { mechs.push('include:' + h.replace(/^include:/, '')); lookups++; });
      if (useMx.box.checked) { mechs.push('mx'); lookups++; }
      if (useA.box.checked) { mechs.push('a'); lookups++; }
      ip4.value.split(/[,，\s]+/).filter(Boolean).forEach((ip) => mechs.push('ip4:' + ip));
      ip6.value.split(/[,，\s]+/).filter(Boolean).forEach((ip) => mechs.push('ip6:' + ip));
      const spf = 'v=spf1 ' + mechs.concat([all.get()]).join(' ');
      spfOut.set('主机记录：@（' + dom + '）\n记录类型：TXT\n记录值：' + spf);
      const p = Math.max(0, Math.min(100, Number(pct.value) || 100));
      let dmarc = 'v=DMARC1; p=' + dmarcPolicy.get() + '; pct=' + p;
      if (rua.value.trim()) dmarc += '; rua=mailto:' + rua.value.trim();
      if (align.box.checked) dmarc += '; adkim=s; aspf=s';
      dmarcOut.set('主机记录：_dmarc（_dmarc.' + dom + '）\n记录类型：TXT\n记录值：' + dmarc);
      note.textContent = 'SPF 当前 DNS 查询机制约 ' + lookups + ' 个（上限 10 个，超了会 permerror）；记录长度 ' +
        spf.length + ' 字符。建议顺序：先 SPF + DKIM 配好，DMARC 用 p=none 监控 1–2 周看报告，再逐步升到 quarantine / reject。' +
        (all.get() === '+all' ? ' 警告：+all 等于允许任何人冒充你的域名发信，不要用。' : '');
    }
    root.appendChild(stack([
      T.field('发信域名', domain),
      T.field('常用发信服务（include）', T.h('div', { class: 'row wrap' }, presetBoxes)),
      T.h('div', { style: grid2 }, [
        T.field('其他 include', includes),
        stack([T.field('ip4', ip4), T.field('ip6', ip6)]),
      ]),
      T.h('div', { class: 'row wrap' }, [useMx, useA]),
      T.field('all 策略（未匹配时如何处理）', all),
      spfOut.wrap,
      T.h('div', { style: grid3 }, [
        T.field('DMARC 策略 p', dmarcPolicy),
        T.field('报告邮箱 rua', rua),
        T.field('生效百分比 pct', pct),
      ]),
      align, dmarcOut.wrap, note,
    ]));
    watch([domain, includes, ip4, ip6, useMx, useA, rua, pct, align].concat(presetBoxes), run);
  };

  /* ================= redirects ================= */
  B.redirects = function (root, T) {
    const rules = T.textarea('每行一条：旧路径 新地址 状态码\n/old /new 301\n/blog/* https://example.com/articles/:splat 301', 7);
    rules.value = '/old-page /new-page 301\n/blog/* /articles/:splat 301\n/promo https://example.com/sale 302';
    let fmt = 'nginx';
    const seg = T.seg([['nginx', 'Nginx'], ['apache', '.htaccess'], ['netlify', 'Netlify _redirects'],
      ['cloudflare', 'Cloudflare CSV'], ['vercel', 'Vercel JSON']], 'nginx', (v) => { fmt = v; run(); });
    const out = outBox('规则输出', null, 14);
    const err = T.errorBox();

    function parse() {
      const list = []; const bad = [];
      lines(rules.value).forEach((line) => {
        const m = line.split(/\s+/);
        if (m.length < 2) { bad.push(line); return; }
        const code = ['301', '302', '307', '308'].includes(m[2]) ? m[2] : '301';
        list.push({ from: m[0], to: m[1], code });
      });
      return { list, bad };
    }
    function run() {
      const { list, bad } = parse();
      err.show(bad.length ? '格式不对的行已跳过：' + bad.join('；') : '');
      if (!list.length) { out.set(''); return; }
      let s = '';
      if (fmt === 'nginx') {
        s = list.map(({ from, to, code }) => {
          if (from.includes('*')) {
            const re = '^' + from.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '(.*)') + '$';
            const dest = to.replace(':splat', '$1');
            return 'location ~ ' + re + ' {\n    return ' + code + ' ' + dest + ';\n}';
          }
          return 'location = ' + from + ' {\n    return ' + code + ' ' + to + ';\n}';
        }).join('\n');
        s = '# 放进 server { } 块内，改完 nginx -t && nginx -s reload\n' + s + '\n';
      } else if (fmt === 'apache') {
        s = 'RewriteEngine On\n' + list.map(({ from, to, code }) => {
          if (from.includes('*')) {
            const re = '^' + from.replace(/^\//, '').replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '(.*)') + '$';
            return 'RewriteRule ' + re + ' ' + to.replace(':splat', '$1') + ' [R=' + code + ',L]';
          }
          return 'Redirect ' + code + ' ' + from + ' ' + to;
        }).join('\n') + '\n';
      } else if (fmt === 'netlify') {
        s = list.map(({ from, to, code }) => from + '  ' + to + '  ' + code).join('\n') +
          '\n# 保存为站点根目录的 _redirects 文件\n';
      } else if (fmt === 'cloudflare') {
        s = 'source_url,target_url,status_code,preserve_query_string,include_subdomains,subpath_matching,preserve_path_suffix\n' +
          list.map(({ from, to, code }) => {
            const src = from.startsWith('http') ? from : 'https://example.com' + from.replace(/\*$/, '');
            const dst = to.startsWith('http') ? to.replace(':splat', '') : 'https://example.com' + to.replace(':splat', '');
            const sub = from.includes('*') ? 'true' : 'false';
            return [src, dst, code, 'true', 'false', sub, sub].join(',');
          }).join('\n') +
          '\n# Cloudflare 控制台 → Bulk Redirects 导入此 CSV（把 example.com 换成你的域名）\n';
      } else {
        s = JSON.stringify({
          redirects: list.map(({ from, to, code }) => ({
            source: from.replace(/\*/g, ':splat*'),
            destination: to,
            permanent: code === '301' || code === '308',
          })),
        }, null, 2) + '\n// 合并进 vercel.json（permanent=true 为 308，false 为 307）\n';
      }
      out.set(s);
    }
    root.appendChild(stack([
      T.field('重定向规则（旧路径 新地址 状态码，* 为通配，:splat 为通配捕获）', rules),
      T.field('输出格式', seg),
      out.wrap, err.el,
    ]));
    watch([rules], run);
  };

  /* ================= securitytxt ================= */
  B.securitytxt = function (root, T) {
    const contact = T.textarea('联系方式，每行一个：邮箱或 URL', 3);
    contact.value = 'security@example.com\nhttps://example.com/security';
    const expires = T.input('date', '');
    const d = new Date(); d.setFullYear(d.getFullYear() + 1);
    expires.value = d.toISOString().slice(0, 10);
    const encryption = T.input('url', 'PGP 公钥 URL，可留空');
    const ack = T.input('url', '致谢页 URL，可留空');
    const policy = T.input('url', '漏洞披露政策 URL，可留空');
    const hiring = T.input('url', '安全岗位 URL，可留空');
    const langs = T.input('text', '首选语言，如 zh, en', 'zh, en');
    const canonical = T.input('url', '文件自身 URL，如 https://example.com/.well-known/security.txt');
    const out = outBox('security.txt', 'security.txt', 12);
    const err = T.errorBox();

    function run() {
      const warns = [];
      const contacts = lines(contact.value).map((c) =>
        /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c) ? 'mailto:' + c : c);
      if (!contacts.length) warns.push('Contact 是必填项，至少填一个邮箱或 URL。');
      contacts.forEach((c) => {
        if (!/^(mailto:|https:\/\/)/.test(c)) warns.push('Contact 应为 mailto: 邮箱或 https:// URL：' + c);
      });
      let expIso = '';
      if (expires.value) {
        const exp = new Date(expires.value + 'T00:00:00Z');
        expIso = exp.toISOString().replace(/\.\d+Z$/, 'Z');
        const days = (exp - Date.now()) / 86400000;
        if (days < 0) warns.push('Expires 已过期，请改到未来日期。');
        if (days > 366) warns.push('RFC 9116 建议 Expires 不超过 1 年。');
      } else warns.push('Expires 是必填项。');
      err.show(warns.join(' '));
      const rows = [];
      contacts.forEach((c) => rows.push('Contact: ' + c));
      if (expIso) rows.push('Expires: ' + expIso);
      if (encryption.value.trim()) rows.push('Encryption: ' + encryption.value.trim());
      if (ack.value.trim()) rows.push('Acknowledgments: ' + ack.value.trim());
      if (policy.value.trim()) rows.push('Policy: ' + policy.value.trim());
      if (hiring.value.trim()) rows.push('Hiring: ' + hiring.value.trim());
      if (langs.value.trim()) rows.push('Preferred-Languages: ' + langs.value.trim());
      if (canonical.value.trim()) rows.push('Canonical: ' + canonical.value.trim());
      out.set(rows.join('\n') + '\n');
    }
    root.appendChild(stack([
      twoCol(stack([
        T.field('Contact（必填）', contact),
        T.field('Expires 过期日期（必填，默认 +1 年）', expires),
        T.field('Encryption 公钥', encryption),
        T.field('Acknowledgments 致谢页', ack),
        T.field('Policy 披露政策', policy),
        T.field('Hiring 安全岗位', hiring),
        T.field('Preferred-Languages', langs),
        T.field('Canonical 文件 URL', canonical),
      ]), out.wrap),
      err.el,
      T.h('p', { class: 'hint', text: '按 RFC 9116 把文件放到 https://你的域名/.well-known/security.txt（根目录 /security.txt 也可），Content-Type 用 text/plain; charset=utf-8。到期前记得续期。' }),
    ]));
    watch([contact, expires, encryption, ack, policy, hiring, langs, canonical], run);
  };

  /* ================= embed ================= */
  B.embed = function (root, T) {
    let kind = 'iframe';
    const seg = T.seg([['iframe', '通用 iframe'], ['video', '视频'], ['map', '地图']], 'iframe',
      (v) => { kind = v; run(); });
    const url = T.input('url', '嵌入地址', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    const title = T.input('text', '标题（无障碍 title 属性）', '嵌入内容');
    const width = T.input('number', '宽', '800');
    const height = T.input('number', '高', '450');
    const responsive = T.checkbox('响应式（按宽高比自适应容器）', true);
    const lazy = T.checkbox('懒加载 loading="lazy"', true);
    const fullscreen = T.checkbox('允许全屏 allowfullscreen', true);
    const sandbox = T.checkbox('启用 sandbox 限制（allow-scripts allow-same-origin）', false);
    const referrer = T.select(['', 'no-referrer', 'strict-origin-when-cross-origin', 'origin'], 'strict-origin-when-cross-origin');
    const out = outBox('嵌入代码', null, 10);
    const preview = T.h('div', { class: 'stack' });
    const err = T.errorBox();

    function embedUrl(u) {
      let m = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/);
      if (m) return 'https://www.youtube.com/embed/' + m[1];
      m = u.match(/vimeo\.com\/(\d+)/);
      if (m) return 'https://player.vimeo.com/video/' + m[1];
      m = u.match(/bilibili\.com\/video\/(BV[\w]+)/);
      if (m) return 'https://player.bilibili.com/player.html?bvid=' + m[1] + '&autoplay=0';
      return u;
    }
    function build() {
      const raw = url.value.trim();
      if (!raw) throw new Error('请先填写嵌入地址。');
      const W = Math.max(50, Number(width.value) || 800);
      const H = Math.max(50, Number(height.value) || 450);
      const isFileVideo = kind === 'video' && /\.(mp4|webm|ogg)(\?|#|$)/i.test(raw);
      if (isFileVideo) {
        const code = '<video controls width="' + W + '" height="' + H + '"' +
          (lazy.box.checked ? ' preload="none"' : '') + '>\n  <source src="' + T.esc(raw) +
          '">\n  你的浏览器不支持 video 标签。\n</video>';
        return { code, src: raw, isFileVideo: true, W, H };
      }
      const src = kind === 'video' ? embedUrl(raw) : raw;
      const attrs = [
        'src="' + T.esc(src) + '"',
        'title="' + T.esc(title.value.trim() || '嵌入内容') + '"',
      ];
      if (!responsive.box.checked) attrs.push('width="' + W + '"', 'height="' + H + '"');
      attrs.push('style="border:0' + (responsive.box.checked ? ';position:absolute;inset:0;width:100%;height:100%' : '') + '"');
      if (lazy.box.checked) attrs.push('loading="lazy"');
      if (fullscreen.box.checked) attrs.push('allowfullscreen');
      if (kind === 'video') attrs.push('allow="accelerometer; autoplay; encrypted-media; picture-in-picture"');
      if (sandbox.box.checked) attrs.push('sandbox="allow-scripts allow-same-origin allow-popups"');
      if (referrer.value) attrs.push('referrerpolicy="' + referrer.value + '"');
      const iframe = '<iframe ' + attrs.join(' ') + '></iframe>';
      const code = responsive.box.checked
        ? '<div style="position:relative;width:100%;max-width:' + W + 'px;aspect-ratio:' + W + '/' + H + '">\n  ' + iframe + '\n</div>'
        : iframe;
      return { code, src, isFileVideo: false, W, H };
    }
    function run() {
      err.clear();
      try { out.set(build().code); }
      catch (e) { out.set(''); err.show(e.message); }
    }
    const previewBtn = T.btn('在下方预览（会加载外部地址）', 'btn-ghost btn-sm', () => {
      preview.innerHTML = '';
      let built;
      try { built = build(); } catch (e) { err.show(e.message); return; }
      if (built.isFileVideo) {
        preview.appendChild(T.h('video', {
          controls: true, src: built.src, style: 'width:100%;max-width:720px;border-radius:12px',
        }));
      } else {
        preview.appendChild(T.h('iframe', {
          src: built.src, title: title.value || '预览', loading: 'lazy',
          style: 'width:100%;max-width:720px;aspect-ratio:' + built.W + '/' + built.H +
            ';border:1px solid var(--line);border-radius:12px',
          allowfullscreen: true,
        }));
      }
      preview.appendChild(T.h('p', { class: 'hint', text: '若预览空白，多半是对方站点设置了 X-Frame-Options / CSP frame-ancestors 禁止被嵌入。地图请使用服务商提供的 embed 专用地址（如 Google Maps 的「分享→嵌入地图」链接）。' }));
    });
    root.appendChild(stack([
      T.field('嵌入类型', seg),
      twoCol(stack([
        T.field('地址 URL（视频可粘贴 YouTube/Bilibili/Vimeo 页面链接自动转换）', url),
        T.field('标题', title),
        T.h('div', { style: grid2 }, [T.field('宽度', width), T.field('高度', height)]),
        responsive, lazy, fullscreen, sandbox,
        T.field('referrerpolicy', referrer),
        previewBtn,
      ]), out.wrap),
      err.el, preview,
    ]));
    watch([url, title, width, height, responsive, lazy, fullscreen, sandbox, referrer], run);
  };

  /* ================= csp ================= */
  B.csp = function (root, T) {
    const DIRECTIVES = [
      ['default-src', "'self'"], ['script-src', "'self'"], ['style-src', "'self' 'unsafe-inline'"],
      ['img-src', "'self' data: https:"], ['font-src', "'self'"], ['connect-src', "'self'"],
      ['frame-src', "'none'"], ['object-src', "'none'"], ['base-uri', "'self'"],
      ['form-action', "'self'"], ['frame-ancestors', "'none'"], ['upgrade-insecure-requests', ''],
    ];
    const PRESETS = {
      strict: { 'default-src': "'self'", 'script-src': "'self'", 'style-src': "'self'",
        'img-src': "'self'", 'font-src': "'self'", 'connect-src': "'self'", 'frame-src': "'none'",
        'object-src': "'none'", 'base-uri': "'self'", 'form-action': "'self'", 'frame-ancestors': "'none'" },
      balanced: Object.fromEntries(DIRECTIVES),
      relaxed: { 'default-src': "'self' https:", 'script-src': "'self' 'unsafe-inline' 'unsafe-eval' https:",
        'style-src': "'self' 'unsafe-inline' https:", 'img-src': "'self' data: https:",
        'font-src': "'self' data: https:", 'connect-src': "'self' https: wss:", 'frame-src': 'https:',
        'object-src': "'none'", 'base-uri': "'self'", 'form-action': "'self'", 'frame-ancestors': "'self'" },
    };
    const inputs = {};
    const formRows = DIRECTIVES.map(([name, def]) => {
      const inp = T.input('text', name === 'upgrade-insecure-requests' ? '填 on 启用，留空禁用' : "如 'self' https://cdn.example.com", def);
      inputs[name] = inp;
      return T.field(name, inp);
    });
    const presetSeg = T.seg([['balanced', '均衡（推荐起步）'], ['strict', '严格'], ['relaxed', '宽松']], 'balanced', (v) => {
      const p = PRESETS[v];
      DIRECTIVES.forEach(([name]) => { inputs[name].value = p[name] != null ? p[name] : ''; });
      run();
    });
    const out = outBox('CSP 头与 Meta 写法', null, 8);
    const risks = T.h('div', { class: 'stack' });
    const parseIn = T.textarea('粘贴已有 CSP 策略解析风险，如：default-src \'self\'; script-src \'unsafe-inline\' *', 4);
    const parseOut = T.h('div', { class: 'stack' });

    function policyString() {
      return DIRECTIVES.map(([name]) => {
        const v = inputs[name].value.trim();
        if (!v) return '';
        if (name === 'upgrade-insecure-requests') return /^(on|true|1)$/i.test(v) ? name : '';
        return name + ' ' + v;
      }).filter(Boolean).join('; ');
    }
    function riskList(policy) {
      const map = {};
      policy.split(';').forEach((part) => {
        const seg2 = part.trim().split(/\s+/).filter(Boolean);
        if (seg2.length) map[seg2[0].toLowerCase()] = seg2.slice(1);
      });
      const list = [];
      const has = (d, v) => (map[d] || []).includes(v);
      if (!map['default-src']) list.push(['warn', '缺少 default-src：未声明的指令将不受限制。']);
      if (has('script-src', "'unsafe-inline'")) list.push(['err', "script-src 含 'unsafe-inline'：内联脚本可执行，XSS 防护大打折扣，建议改 nonce/hash。"]);
      if (has('script-src', "'unsafe-eval'")) list.push(['err', "script-src 含 'unsafe-eval'：eval 等动态执行被放行。"]);
      if (has('script-src', '*') || has('default-src', '*')) list.push(['err', '存在通配符 *：任意来源可加载，基本等于没设。']);
      if (has('script-src', 'data:')) list.push(['warn', 'script-src 含 data:：可被用来注入脚本。']);
      if (has('style-src', "'unsafe-inline'")) list.push(['warn', "style-src 含 'unsafe-inline'：常见但可逐步收紧。"]);
      if (!map['object-src'] && !has('default-src', "'none'")) list.push(['warn', "建议 object-src 'none' 禁用插件对象。"]);
      if (!map['base-uri']) list.push(['warn', "建议 base-uri 'self' 防 <base> 劫持。"]);
      if (!map['frame-ancestors']) list.push(['warn', '缺少 frame-ancestors：页面可被任意站 iframe 嵌入（点击劫持），注意它只能通过 HTTP 头生效，meta 里无效。']);
      if (has('img-src', '*')) list.push(['warn', 'img-src 为 *：图片来源不受限。']);
      return { map, list };
    }
    function renderRisks(el, policy) {
      const { list } = riskList(policy);
      el.innerHTML = '';
      if (!list.length) {
        el.appendChild(T.h('p', { class: 'hint', text: '✓ 未发现常见高风险配置。上线前建议先用 Content-Security-Policy-Report-Only 观察一周再正式启用。' }));
        return;
      }
      list.forEach(([level, msg]) => {
        el.appendChild(T.h('div', {
          class: level === 'err' ? 'error' : 'result',
          style: 'margin-top:0',
          text: (level === 'err' ? '✕ ' : '⚠ ') + msg,
        }));
      });
    }
    function run() {
      const policy = policyString();
      out.set('Content-Security-Policy: ' + policy +
        '\n\n<!-- 或写进 HTML（frame-ancestors / report-uri 在 meta 中无效） -->\n' +
        '<meta http-equiv="Content-Security-Policy" content="' + T.esc(policy) + '">');
      renderRisks(risks, policy);
    }
    const parseBtn = T.btn('解析并检查风险', 'btn-primary btn-sm', () => {
      const raw = parseIn.value.trim().replace(/^Content-Security-Policy(-Report-Only)?:\s*/i, '');
      parseOut.innerHTML = '';
      if (!raw) { parseOut.appendChild(T.h('p', { class: 'hint', text: '先粘贴一条 CSP 策略。' })); return; }
      const { map } = riskList(raw);
      parseOut.appendChild(T.kvTable(Object.entries(map).map(([k, v]) => [k, v.join(' ') || '（无值）'])));
      const riskEl = T.h('div', { class: 'stack' });
      renderRisks(riskEl, raw);
      parseOut.appendChild(riskEl);
    });
    root.appendChild(stack([
      T.field('预设', presetSeg),
      T.h('div', { style: grid2 }, formRows),
      out.wrap, risks,
      T.h('h3', { text: '解析已有策略', style: 'margin:8px 0 0' }),
      parseIn,
      T.h('div', { class: 'row wrap' }, [parseBtn]),
      parseOut,
    ]));
    watch(Object.values(inputs), run);
  };

  /* ================= redirtest ================= */
  B.redirtest = function (root, T) {
    let fmt = 'netlify';
    const seg = T.seg([['netlify', '_redirects 格式'], ['nginx', 'Nginx rewrite/return']], 'netlify',
      (v) => { fmt = v; run(); });
    const rules = T.textarea('重定向规则', 7);
    const paths = T.textarea('要测试的路径，每行一个', 4);
    paths.value = '/old-page\n/blog/hello-world\n/legacy/a/b\n/not-exist';
    const out = T.h('div', { class: 'stack' });
    const SAMPLES = {
      netlify: '/old-page  /new-page  301\n/blog/*  /articles/:splat  301\n/legacy/:id  /items/:id  302\n/new-page  /final  301',
      nginx: 'location = /old-page { return 301 /new-page; }\nrewrite ^/blog/(.*)$ /articles/$1 permanent;\nrewrite ^/legacy/(.*)$ /items/$1 redirect;\nlocation = /new-page { return 301 /final; }',
    };
    rules.value = SAMPLES.netlify;
    seg.addEventListener('click', () => {
      if (rules.value === SAMPLES[fmt === 'netlify' ? 'nginx' : 'netlify'] || !rules.value.trim()) {
        rules.value = SAMPLES[fmt];
      }
      run();
    });

    function parseNetlify() {
      return lines(rules.value).filter((l) => !l.startsWith('#')).map((line) => {
        const m = line.split(/\s+/);
        return { from: m[0], to: m[1] || '', code: m[2] || '301', raw: line };
      }).filter((r) => r.from && r.to);
    }
    function parseNginx() {
      const list = [];
      const text = rules.value;
      let m;
      const locRe = /location\s+(=|~\*?|\^~)?\s*(\S+)\s*\{[^}]*?return\s+(\d{3})\s+([^;\s}]+)/g;
      while ((m = locRe.exec(text))) {
        list.push({ kind: 'location', modifier: m[1] || '', from: m[2], code: m[3], to: m[4], raw: m[0].slice(0, 60) + '…' });
      }
      const rwRe = /rewrite\s+(\S+)\s+(\S+)(?:\s+(permanent|redirect|last|break))?\s*;/g;
      while ((m = rwRe.exec(text))) {
        list.push({
          kind: 'rewrite', from: m[1], to: m[2],
          code: m[3] === 'permanent' ? '301' : m[3] === 'redirect' ? '302' : '内部重写',
          raw: m[0],
        });
      }
      return list;
    }
    function matchNetlify(rule, path) {
      const fromParts = rule.from.split('/').filter(Boolean);
      const pathParts = path.split('/').filter(Boolean);
      const params = {};
      for (let i = 0; i < fromParts.length; i++) {
        const fp = fromParts[i];
        if (fp === '*') { params.splat = pathParts.slice(i).join('/'); return params; }
        if (i >= pathParts.length) return null;
        if (fp.startsWith(':')) params[fp.slice(1)] = pathParts[i];
        else if (fp !== pathParts[i]) return null;
      }
      return fromParts.length === pathParts.length ? params : null;
    }
    function step(path) {
      if (fmt === 'netlify') {
        for (const rule of parseNetlify()) {
          const params = matchNetlify(rule, path);
          if (params) {
            let to = rule.to;
            Object.entries(params).forEach(([k, v]) => { to = to.split(':' + k).join(v); });
            return { to, code: rule.code, raw: rule.raw };
          }
        }
        return null;
      }
      for (const rule of parseNginx()) {
        if (rule.kind === 'location') {
          if (rule.modifier === '=' && path === rule.from) return { to: rule.to, code: rule.code, raw: rule.raw };
          if ((rule.modifier === '~' || rule.modifier === '~*')) {
            try {
              const re = new RegExp(rule.from, rule.modifier === '~*' ? 'i' : '');
              const mm = path.match(re);
              if (mm) return { to: rule.to.replace(/\$(\d)/g, (_, n) => mm[Number(n)] || ''), code: rule.code, raw: rule.raw };
            } catch (e) { /* 正则无效则跳过 */ }
          }
          if (!rule.modifier && path.startsWith(rule.from)) return { to: rule.to, code: rule.code, raw: rule.raw };
        } else {
          try {
            const re = new RegExp(rule.from);
            const mm = path.match(re);
            if (mm) return { to: rule.to.replace(/\$(\d)/g, (_, n) => mm[Number(n)] || ''), code: rule.code, raw: rule.raw };
          } catch (e) { /* 跳过 */ }
        }
      }
      return null;
    }
    function run() {
      out.innerHTML = '';
      lines(paths.value).forEach((start) => {
        const chain = [start];
        const seen = new Set([start]);
        let cur = start, note = '';
        for (let i = 0; i < 10; i++) {
          const hit = step(cur);
          if (!hit) { note = i === 0 ? '未命中任何规则（将按原路径访问）' : '链结束'; break; }
          chain.push('─' + hit.code + '→ ' + hit.to);
          const nextPath = hit.to.replace(/^https?:\/\/[^/]+/, '') || '/';
          if (seen.has(nextPath)) { note = '⚠ 检测到重定向循环！'; break; }
          if (/^https?:\/\//.test(hit.to) && nextPath === hit.to) { note = '跳到外部地址'; break; }
          seen.add(nextPath);
          cur = nextPath;
          if (i === 9) note = '超过 10 跳，已停止（疑似循环）';
        }
        out.appendChild(T.h('div', { class: 'result', style: 'white-space:pre-wrap' },
          [T.h('b', { text: start + '  ' }),
           T.h('span', { text: chain.slice(1).join('  ') || '（无跳转）' }),
           T.h('div', { class: 'hint', text: note })]));
      });
      out.appendChild(T.h('p', { class: 'hint', text: '这里是按规则文本的本地模拟：真实链路还受服务器配置顺序、try_files、CDN 规则等影响，部署后请用 curl -I 或浏览器开发者工具 Network 面板核对实际跳转。' }));
    }
    root.appendChild(stack([
      T.field('规则格式', seg),
      T.field('规则（Netlify：旧路径 新路径 状态码；Nginx：粘贴 location/rewrite 片段）', rules),
      T.field('测试路径', paths),
      out,
    ]));
    watch([rules, paths], run);
  };

  /* ================= manifestcheck ================= */
  B.manifestcheck = function (root, T) {
    let mode = 'validate';
    const seg = T.seg([['validate', '校验已有 manifest'], ['generate', '生成 manifest']], 'validate',
      (v) => { mode = v; paint(); });
    const jsonIn = T.textarea('粘贴 manifest.json 内容', 12);
    jsonIn.value = JSON.stringify({
      name: 'CFI 百宝箱', short_name: '百宝箱', start_url: '/', scope: '/',
      display: 'standalone', background_color: '#F4F5F3', theme_color: '#D4FF33',
      description: '打开就能用的极客工具盒', lang: 'zh-CN',
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
    }, null, 2);
    const report = T.h('div', { class: 'stack' });
    const preview = T.h('div', { class: 'stack' });

    const gName = T.input('text', '应用全名 name', 'CFI 百宝箱');
    const gShort = T.input('text', '短名 short_name（≤12 字）', '百宝箱');
    const gStart = T.input('text', 'start_url', '/');
    const gDisplay = T.select(['standalone', 'minimal-ui', 'fullscreen', 'browser'], 'standalone');
    const gTheme = T.input('color', '', '#D4FF33');
    const gBg = T.input('color', '', '#F4F5F3');
    const gDesc = T.input('text', '描述 description', '打开就能用的极客工具盒');
    const gIcons = T.textarea('图标，每行：路径 尺寸 类型 用途\n/icon-192.png 192x192 image/png any', 4);
    gIcons.value = '/icon-192.png 192x192 image/png any\n/icon-512.png 512x512 image/png any maskable';
    const genOut = outBox('manifest.json', 'manifest.json', 14);

    function check(m) {
      const rows = [];
      const ok = (cond, pass, fail, warnOnly) =>
        rows.push([cond ? '✓' : warnOnly ? '⚠' : '✕', cond ? pass : fail]);
      ok(!!(m.name || m.short_name), '有 name/short_name', '缺少 name 或 short_name（安装必需）');
      ok(!!m.short_name, '有 short_name', '建议补 short_name（主屏图标下显示）', true);
      if (m.short_name) ok(m.short_name.length <= 12, 'short_name 长度合适', 'short_name 超过 12 字可能被截断', true);
      ok(!!m.start_url, '有 start_url：' + m.start_url, '缺少 start_url（安装必需）');
      ok(['standalone', 'minimal-ui', 'fullscreen'].includes(m.display),
        'display=' + m.display + '（可安装）',
        'display 应为 standalone/minimal-ui/fullscreen 才能安装，当前：' + (m.display || '未设置'));
      const icons = Array.isArray(m.icons) ? m.icons : [];
      const sizes = icons.flatMap((i) => String(i.sizes || '').split(/\s+/));
      ok(sizes.includes('192x192'), '有 192×192 图标', '缺少 192×192 图标（安装必需）');
      ok(sizes.includes('512x512'), '有 512×512 图标', '缺少 512×512 图标（安装必需）');
      ok(icons.some((i) => String(i.purpose || '').includes('maskable')),
        '有 maskable 图标', '建议加 maskable 图标适配安卓自适应图标', true);
      const colorOk = (c) => /^#([0-9a-f]{3,8})$/i.test(c || '');
      ok(colorOk(m.theme_color), 'theme_color 合法：' + m.theme_color, 'theme_color 缺失或格式不对', true);
      ok(colorOk(m.background_color), 'background_color 合法：' + m.background_color, 'background_color 缺失或格式不对', true);
      ok(!!m.description, '有 description', '建议补 description', true);
      ok(!!m.lang, '有 lang：' + m.lang, '建议补 lang', true);
      ok(!!m.id, '有 id：' + m.id, '建议补 id 稳定标识应用身份', true);
      if (m.scope && m.start_url && !String(m.start_url).startsWith(m.scope)) {
        rows.push(['✕', 'start_url 不在 scope 范围内']);
      }
      return rows;
    }
    function installPreview(m) {
      preview.innerHTML = '';
      const icon = (Array.isArray(m.icons) && m.icons[0]) || {};
      const imgBox = T.h('div', {
        style: 'width:64px;height:64px;border-radius:16px;background:' +
          (m.theme_color || '#D4FF33') + ';display:grid;place-items:center;font-weight:800;font-size:24px;color:#111;overflow:hidden',
      }, (m.short_name || m.name || 'A').slice(0, 1));
      if (icon.src) {
        const im = T.h('img', { src: icon.src, alt: '', style: 'width:100%;height:100%;object-fit:cover' });
        im.addEventListener('load', () => { imgBox.textContent = ''; imgBox.appendChild(im); });
        im.addEventListener('error', () => im.remove());
      }
      preview.appendChild(T.h('div', { class: 'pane-label', text: '安装卡片预览（近似）' }));
      preview.appendChild(T.h('div', {
        style: 'display:flex;gap:16px;align-items:center;border:1px solid var(--line);border-radius:16px;padding:16px;background:var(--white);max-width:420px',
      }, [imgBox, T.h('div', {}, [
        T.h('div', { style: 'font-weight:800', text: m.name || m.short_name || '（未命名）' }),
        T.h('div', { class: 'hint', text: (m.start_url || '/') + ' · ' + (m.display || 'browser') }),
        T.h('div', { class: 'hint', text: m.description || '' }),
      ])]));
    }
    function validate() {
      report.innerHTML = '';
      let m;
      try { m = JSON.parse(jsonIn.value); }
      catch (e) {
        report.appendChild(T.h('div', { class: 'error', style: 'margin-top:0', text: 'JSON 解析失败：' + e.message }));
        preview.innerHTML = '';
        return;
      }
      const rows = check(m);
      const fails = rows.filter(([s]) => s === '✕').length;
      const warns = rows.filter(([s]) => s === '⚠').length;
      report.appendChild(T.statGrid([
        [fails === 0 ? '可安装' : '还差 ' + fails + ' 项', '结论'],
        [rows.filter(([s]) => s === '✓').length, '通过'],
        [warns, '建议优化'],
        [fails, '必须修复'],
      ]));
      rows.forEach(([s, msg]) => report.appendChild(T.h('div', {
        class: s === '✕' ? 'error' : 'result', style: 'margin-top:0', text: s + ' ' + msg,
      })));
      installPreview(m);
    }
    function generate() {
      const icons = lines(gIcons.value).map((line) => {
        const [src, sizes, type, ...purpose] = line.split(/\s+/);
        const icon = { src, sizes: sizes || '192x192', type: type || 'image/png' };
        if (purpose.length) icon.purpose = purpose.join(' ');
        return icon;
      });
      const m = {
        name: gName.value.trim(), short_name: gShort.value.trim(),
        start_url: gStart.value.trim() || '/', scope: '/',
        display: gDisplay.value, background_color: gBg.value, theme_color: gTheme.value,
        description: gDesc.value.trim(), lang: 'zh-CN', icons,
      };
      genOut.set(JSON.stringify(m, null, 2) + '\n');
      installPreview(m);
    }
    const validatePane = stack([
      T.field('manifest.json 内容', jsonIn), report,
    ]);
    const generatePane = stack([
      T.h('div', { style: grid2 }, [
        T.field('name', gName), T.field('short_name', gShort),
        T.field('start_url', gStart), T.field('display', gDisplay),
        T.field('theme_color', gTheme), T.field('background_color', gBg),
        T.field('description', gDesc),
      ]),
      T.field('图标列表', gIcons),
      genOut.wrap,
      T.h('p', { class: 'hint', text: '在页面 <head> 里加 <link rel="manifest" href="/manifest.json">，并确保站点是 HTTPS、注册了 Service Worker，才会出现安装提示。' }),
    ]);
    function paint() {
      validatePane.style.display = mode === 'validate' ? '' : 'none';
      generatePane.style.display = mode === 'generate' ? '' : 'none';
      if (mode === 'validate') validate(); else generate();
    }
    root.appendChild(stack([
      T.field('模式', seg), validatePane, generatePane, preview,
    ]));
    watch([jsonIn], () => { if (mode === 'validate') validate(); });
    watch([gName, gShort, gStart, gDisplay, gTheme, gBg, gDesc, gIcons],
      () => { if (mode === 'generate') generate(); });
    paint();
  };
})();
