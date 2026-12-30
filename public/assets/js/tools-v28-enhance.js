/* ==========================================================================
   cfi.ccwu.cc — v2.8 progressive enhancements for existing tools
   markdown: 打印 / 存为 PDF（浏览器打印对话框）
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const origMd = BT.markdown;
  if (typeof origMd !== 'function') return;
  BT.markdown = function (root, ctx) {
    origMd.call(BT, root, ctx);
    const preview = root.querySelector('#mdOut'), actions = root.querySelector('.panel-actions');
    if (!preview || !actions || root.querySelector('#mdPrintPdf')) return;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn btn-secondary btn-sm'; btn.id = 'mdPrintPdf';
    btn.textContent = '打印 / 存为 PDF';
    btn.title = '在打印对话框中选择“另存为 PDF”即可导出';
    actions.appendChild(btn);
    btn.addEventListener('click', () => {
      const body = preview.innerHTML || '<p>（空文档）</p>';
      const first = preview.querySelector('h1, h2, h3');
      const title = (first ? first.textContent : 'Markdown 文档').trim().slice(0, 60) || 'Markdown 文档';
      const doc = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${title.replace(/[<>&"]/g, '')}</title><style>
        @page{size:A4;margin:16mm 15mm}
        *{box-sizing:border-box}
        body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;font-size:14px;line-height:1.75;color:#111;margin:0}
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
        @media print{a{color:#111}}
      </style></head><body>${body}</body></html>`;
      const old = document.getElementById('mdPrintFrame');
      if (old) old.remove();
      const iframe = document.createElement('iframe');
      iframe.id = 'mdPrintFrame';
      iframe.setAttribute('title', 'Markdown 打印预览');
      iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none';
      document.body.appendChild(iframe);
      const fdoc = iframe.contentWindow.document;
      fdoc.open(); fdoc.write(doc); fdoc.close();
      const go = () => {
        try { iframe.contentWindow.focus(); iframe.contentWindow.print(); }
        catch (e) { ctx.toast('打印失败，请尝试使用“下载 HTML 文件”后在浏览器中打印'); }
      };
      if (fdoc.readyState === 'complete') window.setTimeout(go, 120);
      else iframe.addEventListener('load', () => window.setTimeout(go, 120), { once: true });
      window.setTimeout(() => { if (document.getElementById('mdPrintFrame') === iframe) iframe.remove(); }, 120000);
      ctx.toast('已打开打印对话框，可选择“另存为 PDF”');
    });
  };
})();