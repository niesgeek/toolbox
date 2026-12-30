/* ==========================================================================
   cfi.ccwu.cc — v2.9 Doc Box addition
   html2pdf · HTML / Markdown / 纯文本排版预览并打印为 PDF
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  function mdInline(src) {
    let s = esc(src);
    const codes = [];
    s = s.replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return '\u0000C' + (codes.length - 1) + '\u0000'; });
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, url) => /^(https?:|data:image\/)/i.test(url) ? `<img src="${esc(url)}" alt="${esc(alt)}" loading="lazy">` : m);
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, url) => /^(https?:|mailto:|#|\/)/i.test(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener">${text}</a>` : text);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/\u0000C(\d+)\u0000/g, (m, i) => `<code>${codes[+i]}</code>`);
    return s;
  }
  function markdownToHTML(md) {
    const lines = String(md).replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let i = 0;
    function flushPara(buf) { if (!buf.length) return; out.push('<p>' + buf.map(mdInline).join('<br>') + '</p>'); buf.length = 0; }
    const para = [];
    while (i < lines.length) {
      const line = lines[i];
      if (/^```/.test(line)) {
        flushPara(para);
        const buf = []; i++;
        while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
        i++;
        out.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>');
        continue;
      }
      if (!line.trim()) { flushPara(para); i++; continue; }
      const h = /^(#{1,6})\s+(.+)$/.exec(line);
      if (h) { flushPara(para); out.push(`<h${h[1].length}>${mdInline(h[2])}</h${h[1].length}>`); i++; continue; }
      if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) { flushPara(para); out.push('<hr>'); i++; continue; }
      if (/^>\s?/.test(line)) {
        flushPara(para);
        const buf = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
        out.push('<blockquote>' + buf.map(mdInline).join('<br>') + '</blockquote>');
        continue;
      }
      if (/^\s*[-*+]\s+/.test(line)) {
        flushPara(para);
        const buf = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) buf.push('<li>' + mdInline(lines[i++].replace(/^\s*[-*+]\s+/, '')) + '</li>');
        out.push('<ul>' + buf.join('') + '</ul>');
        continue;
      }
      if (/^\s*\d+[.)]\s+/.test(line)) {
        flushPara(para);
        const buf = [];
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) buf.push('<li>' + mdInline(lines[i++].replace(/^\s*\d+[.)]\s+/, '')) + '</li>');
        out.push('<ol>' + buf.join('') + '</ol>');
        continue;
      }
      // 表格
      if (line.indexOf('|') >= 0 && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
        flushPara(para);
        const splitRow = (r) => { let t = r.trim(); if (t.startsWith('|')) t = t.slice(1); if (t.endsWith('|')) t = t.slice(0, -1); return t.split('|').map((x) => x.trim()); };
        const heads = splitRow(line); i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim() && lines[i].indexOf('|') >= 0) rows.push(splitRow(lines[i++]));
        out.push('<table><thead><tr>' + heads.map((x) => `<th>${mdInline(x)}</th>`).join('') + '</tr></thead><tbody>' + rows.map((r) => '<tr>' + heads.map((_, j) => `<td>${mdInline(r[j] || '')}</td>`).join('') + '</tr>').join('') + '</tbody></table>');
        continue;
      }
      para.push(line); i++;
    }
    flushPara(para);
    return out.join('\n');
  }
  function plainToHTML(text) {
    return String(text).replace(/\r\n?/g, '\n').split(/\n{2,}/).map((p) => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('\n');
  }
  function sanitizeHTML(html) {
    const doc = new DOMParser().parseFromString(String(html), 'text/html');
    doc.querySelectorAll('script, iframe, frame, object, embed, link, meta, base, form, input, button, textarea, select, audio, video, source, canvas, svg').forEach((el) => el.remove());
    doc.querySelectorAll('*').forEach((el) => {
      Array.from(el.attributes).forEach((attr) => {
        const n = attr.name.toLowerCase();
        if (n.startsWith('on') || n === 'srcdoc' || n === 'formaction' || n === 'xlink:href') el.removeAttribute(attr.name);
        else if ((n === 'href' || n === 'src') && /^\s*(javascript|data:text\/html|vbscript):/i.test(attr.value)) el.removeAttribute(attr.name);
        else if (n === 'style' && /expression\s*\(|url\s*\(\s*['"]?\s*javascript/i.test(attr.value)) el.removeAttribute(attr.name);
      });
    });
    return (doc.body && doc.body.innerHTML ? doc.body.innerHTML : '') || '';
  }
  function buildBody(mode, input) {
    if (mode === 'markdown') return markdownToHTML(input);
    if (mode === 'text') return plainToHTML(input);
    return sanitizeHTML(input);
  }
  function buildDoc(bodyHtml, opts, title) {
    const sizes = { A4: 'A4', Letter: 'letter' };
    const margins = { normal: '16mm 15mm', narrow: '10mm 10mm', none: '0mm' };
    const size = sizes[opts.size] || 'A4';
    const margin = margins[opts.margin] || margins.normal;
    const safeTitle = String(title || 'cfi.ccwu.cc 文档').replace(/[<>&"]/g, '');
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${safeTitle}</title><style>
      @page{size:${size};margin:${margin}}
      *{box-sizing:border-box}
      html,body{margin:0;padding:0}
      body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;font-size:14px;line-height:1.75;color:#111;background:#fff}
      h1,h2,h3,h4,h5,h6{line-height:1.3;margin:1.1em 0 .5em;font-weight:800;break-after:avoid}
      h1{font-size:26px;border-bottom:2px solid #111;padding-bottom:8px}
      h2{font-size:20px;border-left:5px solid #D4FF33;padding-left:10px}
      h3{font-size:16px}
      p{margin:.6em 0}
      a{color:#111;text-decoration:underline;text-decoration-color:#D4FF33;text-decoration-thickness:2px}
      code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.88em;background:#F4F5F3;border:1px solid #E2E3E0;border-radius:4px;padding:1px 5px}
      pre{background:#F8F9F8;border:1px solid #D4D4D4;border-radius:8px;padding:12px 14px;overflow:auto;white-space:pre-wrap;word-break:break-word;break-inside:avoid}
      pre code{background:none;border:0;padding:0}
      blockquote{margin:.8em 0;padding:6px 14px;border-left:4px solid #D4FF33;background:#F8F9F8;color:#333}
      ul,ol{padding-left:1.5em;margin:.5em 0}
      li{margin:.25em 0}
      hr{border:0;border-top:1px solid #D4D4D4;margin:1.4em 0}
      table{border-collapse:collapse;width:100%;margin:.9em 0;break-inside:auto}
      th,td{border:1px solid #C9CAC7;padding:7px 9px;text-align:left;vertical-align:top}
      th{background:#F4F5F3;font-weight:700}
      tr{break-inside:avoid}
      img{max-width:100%;height:auto}
      @media print{a{color:#111} body{padding:0}}
    </style></head><body>${bodyHtml || '<p>（空文档）</p>'}</body></html>`;
  }

  BT.html2pdf = function (root, ctx) {
    const SAMPLE_MD = `# cfi.ccwu.cc 工具盒使用说明

> 打开百宝箱，顺手解决小麻烦。

这是 **HTML / Markdown 转 PDF** 的排版示例：先在本地预览，再点击「打印 / 存为 PDF」，在系统打印对话框中选择「另存为 PDF」即可。

## 工具分类

| 盒子 | 数量 | 代表工具 |
| --- | --- | --- |
| Net Box | 18 | IP 查询、CIDR 计算 |
| Dev Box | 31 | JSON 格式化、正则测试 |
| Daily Box | 30 | 农历、时区、闹钟 |
| Fun Box | 22 | 答案之书、摇骰子 |

## 使用步骤

1. 选择输入格式（HTML / Markdown / 纯文本）
2. 在下方实时预览排版效果
3. 点击「打印 / 存为 PDF」，选择「另存为 PDF」

- 纯本地渲染，内容不会上传
- 支持 A4 / Letter 与页边距设置
- 可下载排版后的 HTML 留档

\`\`\`js
const box = { name: 'cfi.ccwu.cc', tools: 288 };
console.log(box.name);
\`\`\`

---

*页面底部说明：cfi.ccwu.cc — 极简、免登录、即开即用。*`;
    const SAMPLE_HTML = `<h1>cfi.ccwu.cc 文档标题</h1>
<p>这是一段 <strong>HTML 输入</strong> 示例，支持标题、段落、列表、表格与图片（图片需为可访问的 URL）。</p>
<h2>小节标题</h2>
<ul><li>纯本地渲染，不上传内容</li><li>打印对话框选择“另存为 PDF”</li><li>也可以下载排版后的 HTML</li></ul>
<blockquote>提示：脚本、iframe 等危险标签会在预览前自动过滤。</blockquote>`;
    const SAMPLE_TEXT = 'cfi.ccwu.cc 纯文本排版示例\n\n第一段：粘贴纯文本，自动按空行分成段落并保留换行。\n\n第二段：适合把备忘录、会议记录或说明文字打印成 PDF。';
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">把 HTML、Markdown 或纯文本排成 A4 / Letter 文档，本地实时预览后调用浏览器打印并「另存为 PDF」。脚本、iframe 等危险内容会被过滤，全程不上传。</div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="hpMode">输入格式</label><select class="select select-sm" id="hpMode"><option value="markdown" selected>Markdown</option><option value="html">HTML</option><option value="text">纯文本</option></select></div>
          <div class="field opt-field"><label class="field-label" for="hpSize">纸张</label><select class="select select-sm" id="hpSize"><option value="A4" selected>A4</option><option value="Letter">Letter</option></select></div>
          <div class="field opt-field"><label class="field-label" for="hpMargin">页边距</label><select class="select select-sm" id="hpMargin"><option value="normal" selected>标准（16mm）</option><option value="narrow">窄（10mm）</option><option value="none">无</option></select></div>
        </div>
        <div class="field"><label class="field-label" for="hpIn">文档内容 <span id="hpMeta"></span></label><textarea class="textarea textarea-mono" id="hpIn" rows="12" spellcheck="false">${esc(SAMPLE_MD)}</textarea></div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="hpPrint">打印 / 存为 PDF</button>
          <button class="btn btn-ghost btn-sm" type="button" id="hpDownload">下载排版 HTML</button>
          <button class="btn btn-ghost btn-sm" type="button" id="hpSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="hpClear">清空</button>
        </div>
        <div class="alert alert-error" id="hpError" hidden></div>
        <div class="field"><label class="field-label">排版预览 <span id="hpCount"></span></label><iframe id="hpFrame" class="v29-frame" title="文档排版预览" sandbox="allow-same-origin"></iframe></div>
        <p class="hint">点击「打印 / 存为 PDF」后，浏览器会打开系统打印窗口；目标打印机选择「另存为 PDF」即可保存。若浏览器拦截打印，可先下载 HTML 再用浏览器打开打印。</p>
      </div>`;
    const modeEl = $('#hpMode', root), sizeEl = $('#hpSize', root), marginEl = $('#hpMargin', root);
    const input = $('#hpIn', root), frame = $('#hpFrame', root), err = $('#hpError', root), meta = $('#hpMeta', root), countEl = $('#hpCount', root);
    let lastDoc = '', lastBody = '';
    const sampleFor = (m) => m === 'html' ? SAMPLE_HTML : m === 'text' ? SAMPLE_TEXT : SAMPLE_MD;
    function build() {
      err.hidden = true;
      const inputVal = input.value;
      if (!inputVal.trim()) { lastDoc = ''; lastBody = ''; frame.srcdoc = '<!doctype html><html><body style="font-family:sans-serif;color:#777;padding:24px">（空文档）</body></html>'; meta.textContent = ''; countEl.textContent = ''; return; }
      try {
        const body = buildBody(modeEl.value, inputVal);
        lastBody = body;
        lastDoc = buildDoc(body, { size: sizeEl.value, margin: marginEl.value }, 'cfi.ccwu.cc 文档');
        frame.srcdoc = lastDoc;
        const textLen = body.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().length;
        meta.textContent = `${inputVal.length} 字符输入`;
        countEl.textContent = `约 ${textLen} 字 · ${sizeEl.value}`;
      } catch (e) {
        err.textContent = '构建预览失败：' + (e && e.message ? e.message : String(e)); err.hidden = false;
      }
    }
    const sched = K.debounce(build, 180);
    input.addEventListener('input', sched);
    modeEl.addEventListener('change', () => { input.value = sampleFor(modeEl.value); build(); });
    sizeEl.addEventListener('change', build);
    marginEl.addEventListener('change', build);
    $('#hpSample', root).addEventListener('click', () => { input.value = sampleFor(modeEl.value); build(); });
    $('#hpClear', root).addEventListener('click', () => { input.value = ''; build(); input.focus(); });
    $('#hpDownload', root).addEventListener('click', () => {
      if (!lastDoc) return ctx.toast('还没有可下载的文档');
      ctx.download('box-document.html', lastDoc, 'text/html;charset=utf-8');
    });
    $('#hpPrint', root).addEventListener('click', () => {
      if (!input.value.trim()) return ctx.toast('请先输入文档内容');
      const body = buildBody(modeEl.value, input.value);
      const doc = buildDoc(body, { size: sizeEl.value, margin: marginEl.value }, 'cfi.ccwu.cc 文档');
      const old = document.getElementById('hpPrintFrame');
      if (old) old.remove();
      const iframe = document.createElement('iframe');
      iframe.id = 'hpPrintFrame';
      iframe.setAttribute('title', '文档打印');
      iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none';
      document.body.appendChild(iframe);
      const fdoc = iframe.contentWindow.document;
      fdoc.open(); fdoc.write(doc); fdoc.close();
      const go = () => {
        try { iframe.contentWindow.focus(); iframe.contentWindow.print(); }
        catch (e) { ctx.toast('打印失败，请尝试下载排版 HTML 后在浏览器中打开打印'); }
      };
      if (fdoc.readyState === 'complete') window.setTimeout(go, 150);
      else iframe.addEventListener('load', () => window.setTimeout(go, 150), { once: true });
      window.setTimeout(() => { if (document.getElementById('hpPrintFrame') === iframe) iframe.remove(); }, 120000);
      ctx.toast('已打开打印窗口，可选择“另存为 PDF”');
    });
    build();
  };
})();