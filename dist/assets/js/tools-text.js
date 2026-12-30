/* Text / AI tools: chat, clean, tokens, wordcount, markdown, sort, dedupe,
   replace, extract, slugify. Own implementation, no external resources. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};
  const TOOLS = window.BOX_TOOLS;

  const linesOf = (text) => {
    if (!text) return [];
    const arr = String(text).split(/\r\n|\r|\n/);
    if (arr.length && arr[arr.length - 1] === '') arr.pop();
    return arr;
  };
  const countHan = (s) => (String(s).match(/[㐀-鿿豈-﫿]/g) || []).length;
  const countWords = (s) => (String(s).match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || []).length;

  /* ================= 1. chat — AI 对话 ================= */
  TOOLS.chat = function (root, T) {
    const cfg = T.store.get('box_chat_cfg', {}) || {};
    const baseIn = T.input('text', 'https://api.openai.com/v1', cfg.base || 'https://api.openai.com/v1');
    const keyIn = T.input('password', 'sk-…（只存在本机浏览器）', cfg.key || '');
    const modelIn = T.input('text', 'gpt-4o-mini', cfg.model || 'gpt-4o-mini');
    const err = T.errorBox();
    const list = T.h('div', { class: 'stack' });
    const emptyTip = T.h('div', { class: 'hint', text: '填好接口地址、API Key 与模型名，在下方输入消息即可开始对话。密钥只保存在本机浏览器 localStorage，请求由浏览器直连你填写的接口。' });
    list.appendChild(emptyTip);
    const msgIn = T.textarea('输入消息，Enter 发送，Shift+Enter 换行…', 3);
    const messages = [];
    let sending = false;

    const saveCfg = () => T.store.set('box_chat_cfg', {
      base: baseIn.value.trim(), key: keyIn.value.trim(), model: modelIn.value.trim(),
    });
    [baseIn, keyIn, modelIn].forEach((el) => el.addEventListener('change', saveCfg));

    function renderContent(el, text) {
      el.textContent = '';
      const parts = String(text).split(/```(\w*)\n?([\s\S]*?)(?:```|$)/g);
      // split with capture groups: [text, lang, code, text, lang, code, ...]
      for (let i = 0; i < parts.length; i += 3) {
        if (parts[i]) {
          const d = T.h('div', { style: 'white-space:pre-wrap;word-break:break-word' });
          d.textContent = parts[i];
          el.appendChild(d);
        }
        if (i + 2 < parts.length && parts[i + 2] != null && parts[i + 2] !== '') {
          const pre = T.h('pre', { style: 'white-space:pre-wrap;word-break:break-word;margin:6px 0;padding:10px;border:1px solid var(--line,#ddd);border-radius:10px;overflow:auto' });
          const code = T.h('code');
          code.textContent = parts[i + 2].replace(/\n$/, '');
          pre.appendChild(code);
          el.appendChild(pre);
        }
      }
      if (!el.childNodes.length) el.textContent = text;
    }

    function addBubble(role, text) {
      if (emptyTip.parentNode) emptyTip.remove();
      const mine = role === 'user';
      const body = T.h('div');
      renderContent(body, text);
      const bubble = T.h('div', {
        class: 'result',
        style: 'max-width:88%;padding:10px 14px;' + (mine
          ? 'align-self:flex-end;background:var(--acid,#d4ff33);color:#111'
          : 'align-self:flex-start'),
      }, [
        T.h('div', { class: 'hint', text: mine ? '我' : '助手' }),
        body,
      ]);
      list.appendChild(bubble);
      bubble.scrollIntoView({ block: 'nearest' });
      return body;
    }

    function endpoint() {
      let base = baseIn.value.trim().replace(/\/+$/, '');
      if (/\/chat\/completions$/.test(base)) return base;
      return base + '/chat/completions';
    }

    async function request(stream, onToken) {
      const res = await fetch(endpoint(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + keyIn.value.trim(),
        },
        body: JSON.stringify({
          model: modelIn.value.trim() || 'gpt-4o-mini',
          messages,
          stream: !!stream,
        }),
      });
      if (!res.ok) {
        let detail = '';
        try {
          const j = await res.json();
          detail = (j.error && (j.error.message || j.error.code)) || '';
        } catch (e) { /* ignore */ }
        throw new Error('接口返回 HTTP ' + res.status + (detail ? '：' + detail : '，请检查地址、密钥与模型名'));
      }
      if (!stream) {
        const j = await res.json();
        const c = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
        if (typeof c !== 'string') throw new Error('接口响应里没有可用的回复内容');
        return c;
      }
      if (!res.body || !res.body.getReader) throw new Error('当前浏览器不支持流式读取');
      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buf = '', full = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, idx).trim();
          buf = buf.slice(idx + 1);
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim();
          if (data === '[DONE]') continue;
          try {
            const j = JSON.parse(data);
            const delta = j.choices && j.choices[0] && j.choices[0].delta;
            const piece = delta && typeof delta.content === 'string' ? delta.content : '';
            if (piece) { full += piece; onToken(full); }
          } catch (e) { /* 跳过不完整的事件行 */ }
        }
      }
      if (!full) throw new Error('流式响应没有返回内容');
      return full;
    }

    const sendBtn = T.btn('发送', 'btn-primary', () => send());
    async function send() {
      if (sending) return;
      const text = msgIn.value.trim();
      if (!text) { T.toast('先输入消息'); return; }
      if (!keyIn.value.trim()) { err.show('请先填写 API Key，再发送消息。'); keyIn.focus(); return; }
      if (!baseIn.value.trim()) { err.show('请先填写接口地址。'); baseIn.focus(); return; }
      err.clear();
      saveCfg();
      messages.push({ role: 'user', content: text });
      addBubble('user', text);
      msgIn.value = '';
      sending = true;
      sendBtn.disabled = true;
      sendBtn.textContent = '生成中…';
      const body = addBubble('assistant', '正在思考…');
      try {
        let reply;
        try {
          reply = await request(true, (partial) => renderContent(body, partial));
        } catch (streamErr) {
          // 流式失败（接口不支持 / CORS / 中断）时降级为非流式再试一次
          renderContent(body, '流式请求失败，正在改用普通请求重试…');
          try {
            reply = await request(false);
          } catch (e2) {
            throw new Error('请求失败：' + (e2.message || streamErr.message) +
              '。若是跨域（CORS）错误，说明该接口不允许浏览器直连，可换用支持 CORS 的中转接口地址。');
          }
        }
        renderContent(body, reply);
        messages.push({ role: 'assistant', content: reply });
      } catch (e) {
        renderContent(body, '⚠ ' + (e.message || String(e)));
        err.show(e.message || String(e));
        messages.pop(); // 失败的用户消息不留在上下文里，可修改后重发
      } finally {
        sending = false;
        sendBtn.disabled = false;
        sendBtn.textContent = '发送';
        msgIn.focus();
      }
    }
    msgIn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
    });

    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.field('接口地址（OpenAI 兼容）', baseIn, '如 https://api.openai.com/v1 或自建中转地址'),
      T.field('API Key', keyIn, '只存本机 localStorage，不经过本站服务器'),
      T.field('模型名', modelIn),
    ]));
    root.appendChild(list);
    root.appendChild(err.el);
    root.appendChild(T.h('div', { class: 'stack' }, [
      msgIn,
      T.h('div', { class: 'row wrap' }, [
        sendBtn,
        T.btn('清空对话', 'btn-ghost', () => {
          messages.length = 0;
          list.textContent = '';
          list.appendChild(emptyTip);
          err.clear();
          T.toast('对话已清空');
        }),
        T.copyBtn(() => messages.map((m) => (m.role === 'user' ? '我：' : '助手：') + m.content).join('\n\n'), '复制对话'),
      ]),
    ]));
  };

  /* ================= 2. clean — 文本清洗 ================= */
  TOOLS.clean = function (root, T) {
    const opts = {
      trimAll: T.checkbox('去首尾空格', true),
      trimLines: T.checkbox('去行首行尾空格', true),
      noEmpty: T.checkbox('去空行', true),
      dedupe: T.checkbox('去重复行', false),
      collapse: T.checkbox('合并多余空格', true),
      half: T.checkbox('全角转半角', false),
    };
    const toHalf = (s) => s.replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
      .replace(/　/g, ' ');
    T.ioTool(root, {
      inLabel: '原始文本', outLabel: '清洗结果',
      placeholder: '把从网页、PDF、聊天记录里粘贴的脏文本放进来…',
      example: '  第一行有首尾空格  \n\n\n第二行    中间    空格很多\n  第一行有首尾空格  \nＦｕｌｌｗｉｄｔｈ　全角字符１２３\n\n最后一行  ',
      prefillExample: true,
      actions: Object.values(opts),
      watch: Object.values(opts),
      transform(text) {
        if (!text) return '';
        let s = text;
        if (opts.half.box.checked) s = toHalf(s);
        let arr = s.split(/\r\n|\r|\n/);
        if (opts.collapse.box.checked) arr = arr.map((l) => l.replace(/[ \t]+/g, ' '));
        if (opts.trimLines.box.checked) arr = arr.map((l) => l.trim());
        if (opts.noEmpty.box.checked) arr = arr.filter((l) => l.trim() !== '');
        if (opts.dedupe.box.checked) {
          const seen = new Set();
          arr = arr.filter((l) => (seen.has(l) ? false : (seen.add(l), true)));
        }
        s = arr.join('\n');
        if (opts.trimAll.box.checked) s = s.trim();
        return s;
      },
      meta: (inp, out) => '行数 ' + linesOf(inp).length + ' → ' + linesOf(out).length +
        ' · 字符 ' + inp.length + ' → ' + out.length,
    });
  };

  /* ================= 3. tokens — Token 估算 ================= */
  TOOLS.tokens = function (root, T) {
    const inp = T.textarea('粘贴要估算的文本（中英文均可）…', 10);
    inp.value = '大语言模型按 Token 计费，中文一个汉字通常约等于 0.6 到 1 个 Token。\n' +
      'English text is usually about four characters per token on average.';
    const priceIn = T.input('number', '如 0.01', '0.01');
    priceIn.min = '0'; priceIn.step = 'any';
    const statsWrap = T.h('div');
    const note = T.h('div', { class: 'hint' });

    function run() {
      const s = inp.value;
      const han = countHan(s);
      const words = countWords(s);
      const chars = s.length;
      const other = Math.max(0, s.replace(/\s/g, '').length - han -
        (s.match(/[A-Za-z]/g) || []).length);
      // 启发式：汉字 0.6–1.0/字，英文约 1.33/词，其他符号约 0.25/个
      const low = Math.round(han * 0.6 + words * 1.1 + other * 0.2);
      const mid = Math.round(han * 0.85 + words * 1.33 + other * 0.3);
      const high = Math.round(han * 1.0 + words * 1.6 + other * 0.5);
      const price = parseFloat(priceIn.value);
      const cost = isFinite(price) && price > 0 ? (mid / 1000) * price : null;
      statsWrap.textContent = '';
      statsWrap.appendChild(T.statGrid([
        [chars, '总字符'],
        [han, '汉字'],
        [words, '英文单词'],
        [mid, '估算 Token（中位）'],
        [low + ' – ' + high, '估算区间'],
        [cost == null ? '—' : '¥' + cost.toFixed(4), '估算成本'],
      ]));
      note.textContent = '说明：这是启发式估算，不是任一模型的精确分词结果。汉字按每字 0.6–1.0 Token、' +
        '英文按每词约 1.1–1.6 Token 估算；不同模型（GPT / Claude / 国产模型）的实际 Token 数会有出入，' +
        '计费请以接口返回的 usage 为准。成本按中位估算 × 每千 Token 价格计算。';
    }
    T.onInput([inp, priceIn], run);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => inp.value, '复制原文'),
        T.btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; run(); inp.focus(); }),
      ]),
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '文本' }), inp]),
      T.h('div', { class: 'pane stack' }, [
        T.field('每千 Token 价格（元）', priceIn, '按你所用模型的价格填写，留空则不算成本'),
        statsWrap,
      ]),
    ]));
    root.appendChild(note);
    run();
  };

  /* ================= 4. wordcount — 字数统计 ================= */
  TOOLS.wordcount = function (root, T) {
    const inp = T.textarea('粘贴文章或段落，实时统计…', 12);
    inp.value = '字数统计是写作时最常用的小工具。\n\n' +
      '它统计字符、汉字、英文单词、行数与段落，并估算阅读时长。' +
      'Reading time is estimated at 200 English words per minute.';
    const statsWrap = T.h('div');
    function run() {
      const s = inp.value;
      const han = countHan(s);
      const words = countWords(s);
      const lines = s ? linesOf(s).length : 0;
      const paras = s.split(/\n\s*\n/).filter((p) => p.trim()).length;
      const sentences = (s.match(/[^。！？!?…\n]+[。！？!?…]+/g) || []).length;
      const minutes = han / 400 + words / 200;
      const read = minutes < 1
        ? '约 ' + Math.max(1, Math.round(minutes * 60)) + ' 秒'
        : '约 ' + minutes.toFixed(1) + ' 分钟';
      statsWrap.textContent = '';
      statsWrap.appendChild(T.statGrid([
        [s.length, '字符数（含空格）'],
        [s.replace(/\s/g, '').length, '字符数（不含空格）'],
        [han, '汉字'],
        [words, '英文单词'],
        [lines, '行数'],
        [paras, '段落'],
        [sentences, '句子'],
        [read, '预计阅读时长'],
      ]));
    }
    T.onInput(inp, run);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => inp.value, '复制原文'),
        T.btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; run(); inp.focus(); }),
      ]),
      T.h('span', { class: 'hint', text: '阅读时长按中文 400 字/分、英文 200 词/分估算' }),
    ]));
    root.appendChild(T.h('div', { class: 'pane' }, [
      T.h('div', { class: 'pane-label', text: '文本' }), inp,
    ]));
    root.appendChild(statsWrap);
    run();
  };

  /* ================= 5. markdown — Markdown 预览 ================= */
  function mdInline(escaped) {
    // 输入已 HTML 转义；先保护行内代码，再处理图片/链接/强调
    const codes = [];
    let s = escaped.replace(/`([^`]+)`/g, (m, c) => {
      codes.push(c);
      return '\u0001' + (codes.length - 1) + '\u0002';
    });
    const safeUrl = (u) => /^(https?:\/\/|mailto:|#|\/|\.)/i.test(u) ? u : '#';
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g,
      (m, alt, url) => '<img alt="' + alt + '" src="' + safeUrl(url) + '" style="max-width:100%">');
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g,
      (m, text, url) => '<a href="' + safeUrl(url) + '" target="_blank" rel="noopener noreferrer">' + text + '</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_]+)__/g, '<strong>$1</strong>')
      .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
      .replace(/(^|[^A-Za-z0-9])_([^_\n]+)_/g, '$1<em>$2</em>')
      .replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/\u0001(\d+)\u0002/g, (m, i) => '<code>' + codes[Number(i)] + '</code>');
    return s;
  }

  function mdRender(src, T) {
    const lines = String(src).split(/\r\n|\r|\n/);
    const out = [];
    let i = 0;
    const inline = (t) => mdInline(T.esc(t));
    const isTableSep = (l) => /^\s*\|?[\s:|-]+\|?\s*$/.test(l) && l.includes('-');
    const splitRow = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

    while (i < lines.length) {
      const line = lines[i];
      if (/^\s*```/.test(line)) {
        const buf = [];
        i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
        i++;
        out.push('<pre><code>' + T.esc(buf.join('\n')) + '</code></pre>');
        continue;
      }
      if (!line.trim()) { i++; continue; }
      const heading = line.match(/^(#{1,6})\s+(.*)$/);
      if (heading) {
        const n = heading[1].length;
        out.push('<h' + n + '>' + inline(heading[2].trim()) + '</h' + n + '>');
        i++; continue;
      }
      if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
      if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        const head = splitRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
          rows.push(splitRow(lines[i])); i++;
        }
        out.push('<table><thead><tr>' + head.map((c) => '<th>' + inline(c) + '</th>').join('') +
          '</tr></thead><tbody>' + rows.map((r) =>
            '<tr>' + head.map((_, k) => '<td>' + inline(r[k] || '') + '</td>').join('') + '</tr>'
          ).join('') + '</tbody></table>');
        continue;
      }
      if (/^\s*>\s?/.test(line)) {
        const buf = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          buf.push(lines[i].replace(/^\s*>\s?/, '')); i++;
        }
        out.push('<blockquote>' + buf.map((l) => inline(l)).join('<br>') + '</blockquote>');
        continue;
      }
      if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
        const ordered = /^\s*\d+[.)]\s+/.test(line);
        const items = [];
        while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) {
          let item = lines[i].replace(/^\s*([-*+]|\d+[.)])\s+/, '');
          i++;
          const task = item.match(/^\[([ xX])\]\s+(.*)$/);
          if (task) {
            items.push('<li><input type="checkbox" disabled' +
              (task[1].toLowerCase() === 'x' ? ' checked' : '') + '> ' + inline(task[2]) + '</li>');
          } else {
            items.push('<li>' + inline(item) + '</li>');
          }
        }
        out.push((ordered ? '<ol>' : '<ul>') + items.join('') + (ordered ? '</ol>' : '</ul>'));
        continue;
      }
      const buf = [line];
      i++;
      while (i < lines.length && lines[i].trim() &&
             !/^(#{1,6})\s+/.test(lines[i]) && !/^\s*(```|>|[-*+]\s|\d+[.)]\s)/.test(lines[i]) &&
             !(lines[i].includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1]))) {
        buf.push(lines[i]); i++;
      }
      out.push('<p>' + buf.map((l) => inline(l)).join('<br>') + '</p>');
    }
    return out.join('\n');
  }

  TOOLS.markdown = function (root, T) {
    const inp = T.textarea('在这里写 Markdown…', 16);
    inp.value = [
      '# Markdown 预览',
      '',
      '左边写，右边**实时渲染**。支持 *斜体*、~~删除线~~、`行内代码` 与 [链接](https://example.com)。',
      '',
      '## 列表与任务',
      '',
      '- 无序列表项',
      '- [x] 已完成任务',
      '- [ ] 待办任务',
      '',
      '1. 第一步',
      '2. 第二步',
      '',
      '> 引用一段话，预览前会先转义，不怕 XSS。',
      '',
      '| 功能 | 状态 |',
      '| --- | --- |',
      '| 表格 | 支持 |',
      '| 代码块 | 支持 |',
      '',
      '```js',
      'const hello = "world";',
      '```',
      '',
      '---',
    ].join('\n');
    const preview = T.h('div', { class: 'result', style: 'min-height:320px;overflow:auto' });
    const run = () => { preview.innerHTML = mdRender(inp.value, T) || '<span class="result-empty">预览会显示在这里</span>'; };
    T.onInput(inp, run);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('导出 HTML', 'btn-primary btn-sm', () => {
          const html = '<!DOCTYPE html>\n<html lang="zh-CN"><head><meta charset="utf-8">' +
            '<title>Markdown 导出</title><style>body{font-family:system-ui,sans-serif;' +
            'max-width:760px;margin:40px auto;padding:0 20px;line-height:1.7}' +
            'pre{background:#f4f4f4;padding:12px;border-radius:8px;overflow:auto}' +
            'code{background:#f0f0f0;padding:1px 5px;border-radius:4px}' +
            'table{border-collapse:collapse}th,td{border:1px solid #ccc;padding:6px 10px}' +
            'blockquote{border-left:4px solid #ddd;margin-left:0;padding-left:14px;color:#555}</style>' +
            '</head><body>\n' + mdRender(inp.value, T) + '\n</body></html>';
          T.download('markdown.html', html, 'text/html;charset=utf-8');
        }),
        T.copyBtn(() => mdRender(inp.value, T), '复制 HTML 片段'),
        T.btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; run(); inp.focus(); }),
      ]),
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: 'Markdown 源码' }), inp]),
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '预览' }), preview]),
    ]));
    run();
  };

  /* ================= 6. sort — 行排序 ================= */
  TOOLS.sort = function (root, T) {
    let tool = null;
    const rerun = () => { if (tool) tool.run(); };
    const mode = T.seg([
      ['alpha', '按字母'], ['number', '按数字'], ['length', '按长度'], ['natural', '自然顺序'],
    ], 'alpha', rerun);
    const order = T.seg([['asc', '升序'], ['desc', '降序']], 'asc', rerun);
    const ignoreCase = T.checkbox('忽略大小写', true);
    tool = T.ioTool(root, {
      inLabel: '待排序文本（每行一条）', outLabel: '排序结果',
      example: 'banana\nApple10\napple2\n橙子\n10\n2\ncherry\n苹果',
      prefillExample: true,
      actions: [mode, order, ignoreCase],
      watch: [ignoreCase],
      transform(text) {
        const arr = linesOf(text);
        const ic = ignoreCase.box.checked;
        const key = (s) => (ic ? s.toLowerCase() : s);
        const cmp = {
          alpha: (a, b) => key(a).localeCompare(key(b), 'zh-CN'),
          number: (a, b) => {
            const na = parseFloat(a), nb = parseFloat(b);
            if (isNaN(na) && isNaN(nb)) return key(a).localeCompare(key(b), 'zh-CN');
            if (isNaN(na)) return 1;
            if (isNaN(nb)) return -1;
            return na - nb;
          },
          length: (a, b) => (a.length - b.length) || key(a).localeCompare(key(b), 'zh-CN'),
          natural: (a, b) => key(a).localeCompare(key(b), 'zh-CN', { numeric: true }),
        }[mode.get()];
        arr.sort(cmp);
        if (order.get() === 'desc') arr.reverse();
        return arr.join('\n');
      },
      meta: (inp, out) => '共 ' + linesOf(out).length + ' 行',
    });
  };

  /* ================= 7. dedupe — 行去重 ================= */
  TOOLS.dedupe = function (root, T) {
    let tool = null;
    const keep = T.seg([['first', '保留首次'], ['last', '保留最后']], 'first',
      () => { if (tool) tool.run(); });
    const ignoreCase = T.checkbox('忽略大小写', false);
    const trimCmp = T.checkbox('去首尾空白后比较', true);
    tool = T.ioTool(root, {
      inLabel: '原始文本（每行一条）', outLabel: '去重结果',
      example: '苹果\n香蕉\n苹果\n  香蕉  \n橙子\nApple\napple',
      prefillExample: true,
      actions: [keep, ignoreCase, trimCmp],
      watch: [ignoreCase, trimCmp],
      transform(text) {
        const arr = linesOf(text);
        const norm = (s) => {
          let v = trimCmp.box.checked ? s.trim() : s;
          if (ignoreCase.box.checked) v = v.toLowerCase();
          return v;
        };
        if (keep.get() === 'first') {
          const seen = new Set();
          return arr.filter((l) => {
            const k = norm(l);
            return seen.has(k) ? false : (seen.add(k), true);
          }).join('\n');
        }
        const lastAt = new Map();
        arr.forEach((l, idx) => lastAt.set(norm(l), idx));
        return arr.filter((l, idx) => lastAt.get(norm(l)) === idx).join('\n');
      },
      meta: (inp, out) => {
        const a = linesOf(inp).length, b = linesOf(out).length;
        return '原 ' + a + ' 行 → 剩 ' + b + ' 行，去除 ' + (a - b) + ' 行重复';
      },
    });
  };

  /* ================= 8. replace — 查找替换 ================= */
  TOOLS.replace = function (root, T) {
    let tool = null;
    const rerun = () => { if (tool) tool.run(); };
    const mode = T.seg([['plain', '普通文本'], ['regex', '正则表达式']], 'plain', rerun);
    const caseSensitive = T.checkbox('区分大小写', false);
    const findIn = T.input('text', '查找内容（正则模式可用 \\d+ 等）', '工具');
    const replIn = T.input('text', '替换为（正则模式可用 $1 捕获组）', '小工具');
    const flagsIn = T.input('text', '额外 flags，如 m / s / u', '');
    [findIn, replIn, flagsIn].forEach((el) => el.addEventListener('input', T.debounce(rerun, 120)));
    let lastCount = 0;

    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.field('查找', findIn),
      T.field('替换为', replIn),
      T.field('正则 flags（可选）', flagsIn, 'g 已默认开启；区分大小写未勾选时自动加 i'),
    ]));
    tool = T.ioTool(root, {
      inLabel: '原文', outLabel: '替换结果',
      example: '这是一个工具，工具要顺手。\n联系电话 13800138000，另一个号码 13900139000。',
      prefillExample: true,
      actions: [mode, caseSensitive],
      watch: [caseSensitive],
      transform(text) {
        lastCount = 0;
        const find = findIn.value;
        if (!find || !text) return text;
        if (mode.get() === 'plain') {
          if (caseSensitive.box.checked) {
            lastCount = text.split(find).length - 1;
            return text.split(find).join(replIn.value);
          }
          const re = new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
          return text.replace(re, () => { lastCount++; return replIn.value; });
        }
        let flags = 'g' + flagsIn.value.replace(/[^dgimsuvy]/g, '');
        if (!caseSensitive.box.checked && !flags.includes('i')) flags += 'i';
        flags = Array.from(new Set(flags.split(''))).join('');
        let re;
        try { re = new RegExp(find, flags); }
        catch (e) { throw new Error('正则表达式不合法：' + e.message); }
        return text.replace(re, (...args) => {
          lastCount++;
          // 手动展开 $1 / $& / $$，避免把替换串当特殊模式误处理
          const groups = args.slice(1, -2);
          return replIn.value.replace(/\$(\$|&|\d{1,2})/g, (m, g) => {
            if (g === '$') return '$';
            if (g === '&') return args[0];
            const v = groups[Number(g) - 1];
            return v == null ? '' : v;
          });
        });
      },
      meta: () => '共替换 ' + lastCount + ' 处',
    });
  };

  /* ================= 9. extract — 信息提取 ================= */
  TOOLS.extract = function (root, T) {
    const CATS = [
      ['email', '邮箱', /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g],
      ['url', 'URL', /https?:\/\/[^\s<>"'）】]+/g],
      ['ipv4', 'IPv4', /\b(?:\d{1,3}\.){3}\d{1,3}\b/g],
      ['phone', '手机号', /(?<!\d)1[3-9]\d{9}(?!\d)/g],
      ['date', '日期', /\b\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}日?\b|\b\d{4}[-/.]\d{1,2}\b/g],
      ['number', '数字', /-?\d+(?:\.\d+)?%?/g],
    ];
    const inp = T.textarea('粘贴一段混杂文本，自动提取邮箱、URL、IP、手机号、日期与数字…', 9);
    inp.value = '联系我们：hello@example.com 或 support@test.org，官网 https://example.com/docs。\n' +
      '服务器 192.168.1.1 与 8.8.8.8，客服电话 13800138000。\n' +
      '活动日期 2026-12-30，价格 99.5 元，折扣 20%。';
    let active = 'all';
    const chips = T.h('div', { class: 'row wrap' });
    const resultWrap = T.h('div', { class: 'stack' });

    function extractAll(text) {
      const found = {};
      CATS.forEach(([key, , re]) => {
        let arr = text.match(re) || [];
        if (key === 'url') arr = arr.map((u) => u.replace(/[，。；、,.!?]+$/, ''));
        if (key === 'ipv4') arr = arr.filter((ip) => ip.split('.').every((n) => Number(n) <= 255));
        found[key] = Array.from(new Set(arr));
      });
      return found;
    }

    function paintChips(found) {
      chips.textContent = '';
      const total = CATS.reduce((n, [k]) => n + found[k].length, 0);
      const mk = (key, label) => {
        const b = T.btn(label, 'btn-ghost btn-sm' + (active === key ? ' btn-primary' : ''), () => {
          active = key; run();
        });
        b.classList.add('chip');
        return b;
      };
      chips.appendChild(mk('all', '全部（' + total + '）'));
      CATS.forEach(([key, label]) => chips.appendChild(mk(key, label + '（' + found[key].length + '）')));
    }

    function run() {
      const found = extractAll(inp.value);
      paintChips(found);
      resultWrap.textContent = '';
      let shown = 0;
      CATS.forEach(([key, label]) => {
        if (active !== 'all' && active !== key) return;
        const arr = found[key];
        if (!arr.length) return;
        shown += arr.length;
        const box = T.resultBox('');
        box.set(arr.join('\n'));
        resultWrap.appendChild(T.h('div', { class: 'pane stack' }, [
          T.h('div', { class: 'row wrap' }, [
            T.h('span', { class: 'pane-label', text: label + ' · ' + arr.length + ' 条（已去重）' }),
            T.copyBtn(() => arr.join('\n'), '复制' + label),
          ]),
          box.el,
        ]));
      });
      if (!shown) {
        resultWrap.appendChild(T.h('div', { class: 'hint', text: '没有提取到内容，换一段文本试试。' }));
      }
    }
    T.onInput(inp, run);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; run(); inp.focus(); }),
      ]),
    ]));
    root.appendChild(T.h('div', { class: 'pane' }, [
      T.h('div', { class: 'pane-label', text: '原始文本' }), inp,
    ]));
    root.appendChild(chips);
    root.appendChild(resultWrap);
    run();
  };

  /* ================= 10. slugify — URL Slug 生成 ================= */
  TOOLS.slugify = function (root, T) {
    let tool = null;
    const cnMode = T.seg([
      ['keep', '中文保留'], ['remove', '中文删除'], ['unicode', '中文转 Unicode 编码'],
    ], 'keep', () => { if (tool) tool.run(); });
    const slugOne = (line) => {
      let s = line.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
      s = s.replace(/&/g, ' and ').replace(/['’]/g, '');
      const mode = cnMode.get();
      let out = '';
      for (const ch of s) {
        if (/[A-Za-z0-9]/.test(ch)) out += ch.toLowerCase();
        else if (/[㐀-鿿豈-﫿]/.test(ch)) {
          if (mode === 'keep') out += ch;
          else if (mode === 'unicode') out += '-u' + ch.codePointAt(0).toString(16) + '-';
          // remove 模式直接丢弃
        } else out += '-';
      }
      return out.replace(/-+/g, '-').replace(/^-+|-+$/g, '');
    };
    tool = T.ioTool(root, {
      inLabel: '标题（每行一条，批量处理）', outLabel: 'Slug',
      example: 'Hello World! 我的第一篇文章\nCafé & Restaurant 菜单\nVue 3 入门指南（2026 版）\n  --Already--a--Slug--  ',
      prefillExample: true,
      actions: [cnMode],
      transform: (text) => linesOf(text).map(slugOne).join('\n'),
      meta: (inp, out) => '共生成 ' + linesOf(out).filter(Boolean).length + ' 条 Slug',
    });
    root.appendChild(T.h('div', { class: 'hint', text: '说明：无拼音库时中文有三种处理——保留原字（现代浏览器与搜索引擎可识别）、删除、或转成 uXXXX 编码保证纯 ASCII。' }));
  };
})();
