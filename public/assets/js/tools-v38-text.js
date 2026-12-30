/* cfi.ccwu.cc — v3.8.0 Social Caption Counter (toolfk-inspired)
   caption: count caption characters (Unicode code points), reference platform limits, clean spacing and move hashtags to the end. */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  const SAMPLE = '周末把 cfi.ccwu.cc 的工具箱翻了一遍，发现好多顺手的小工具！   #效率工具\n\n\n从 PDF 到图片压缩，全部本地处理，不用上传～ #本地优先 #效率工具\n\n你最喜欢哪一个？#工具箱 #效率工具';
  const PLATFORMS = [
    { name: 'X（Twitter）', limit: 280 },
    { name: '小红书', limit: 1000 },
    { name: '微博', limit: 2000 },
    { name: 'Instagram', limit: 2200 },
    { name: 'LinkedIn', limit: 3000 }
  ];

  function countHan(text) {
    try { return (text.match(/\p{Script=Han}/gu) || []).length; } catch (_) { return (text.match(/[\u4e00-\u9fff]/g) || []).length; }
  }

  function cleanSpacing(raw) {
    const lines = String(raw).replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/[ \t\u3000]+/g, ' ').trim());
    const out = []; let pendingBlank = false;
    lines.forEach((l) => {
      if (!l) { if (out.length) pendingBlank = true; return; }
      if (pendingBlank) out.push('');
      pendingBlank = false;
      out.push(l);
    });
    return out.join('\n');
  }

  function moveHashtags(raw) {
    const tags = []; const seen = new Set();
    const bodyRaw = String(raw).replace(/#([^\s#，。！？、；：,.!?;:)）】」』"'…]+)#?/g, (m, name) => {
      if (!seen.has(name)) { seen.add(name); tags.push('#' + name); }
      return ' ';
    });
    if (!tags.length) return raw;
    const body = cleanSpacing(bodyRaw);
    return (body ? body + '\n\n' : '') + tags.join(' ');
  }

  BT.caption = function (root, ctx) {
    root.innerHTML = `
      <div class="panel cap-panel">
        <div class="field">
          <label class="field-label" for="capInput">社交媒体文案 <span>按 Unicode 码点统计字符数，表情和组合字符也逐个计入</span></label>
          <textarea class="textarea cap-input" id="capInput" rows="7" spellcheck="false"></textarea>
        </div>
        <div class="panel-actions cap-actions">
          <button class="btn btn-secondary btn-sm" type="button" id="capClean">清理排版</button>
          <button class="btn btn-secondary btn-sm" type="button" id="capTags">话题标签移到末尾</button>
          <button class="btn btn-ghost btn-sm" type="button" id="capUndo" disabled>撤销修改</button>
          <button class="btn btn-primary btn-sm" type="button" id="capCopy">复制文案</button>
          <button class="btn btn-ghost btn-sm" type="button" id="capSample">载入示例</button>
        </div>
        <div class="stat-tiles" id="capStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">常见平台字数参考</span><span class="hint" id="capLimitMeta"></span></div>
          <div class="cap-bars" id="capBars"></div>
          <p class="hint" style="margin:10px 0 0">参考值仅用于写稿时估算：平台可能对链接、表情、组合字符、话题或规则做额外折算，发布前请以应用内计数为准。</p>
        </div>
        <div class="alert alert-info">「清理排版」会去掉每行首尾空格、合并连续空格，并把连续空行压缩成最多一个空行；「话题标签移到末尾」会把正文里的 #话题 收集、去重并按首次出现顺序放到文末，原有换行段落会尽量保留。</div>
      </div>`;
    const ta = $('#capInput', root), stats = $('#capStats', root), bars = $('#capBars', root), limitMeta = $('#capLimitMeta', root);
    const undoBtn = $('#capUndo', root);
    const undoStack = [];

    function pushUndo() {
      undoStack.push(ta.value);
      if (undoStack.length > 20) undoStack.shift();
      undoBtn.disabled = undoStack.length === 0;
    }

    function update() {
      const text = ta.value;
      const cps = Array.from(text).length;
      const han = countHan(text);
      const words = (text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length;
      const tags = text.match(/#([^\s#，。！？、；：,.!?;:)）】」』"'…]+)#?/g) || [];
      const uniqueTags = new Set(tags.map((t) => t.replace(/#/g, ''))).size;
      const lines = text ? text.split(/\r?\n/).length : 0;
      stats.innerHTML = K.statTiles([
        ['字符数（码点）', String(cps), 'UTF-16 长度 ' + text.length],
        ['话题标签', String(tags.length), '去重后 ' + uniqueTags + ' 个'],
        ['中文汉字', String(han), '含中文字符'],
        ['英文 / 数字词', String(words), lines + ' 行 · ' + (text ? text.split(/\r?\n/).filter((l) => l.trim()).length : 0) + ' 个非空行']
      ], 0);
      bars.innerHTML = PLATFORMS.map((p) => {
        const pct = p.limit > 0 ? cps / p.limit * 100 : 0;
        const cls = cps > p.limit ? ' is-over' : (pct >= 90 ? ' is-warn' : '');
        const status = cps > p.limit ? ('超出 ' + (cps - p.limit)) : ('余 ' + (p.limit - cps));
        return `<div class="cap-bar-row${cls}">
          <div class="cap-bar-name"><strong>${esc(p.name)}</strong><span>${cps} / ${p.limit}</span></div>
          <div class="cap-bar-track"><i style="width:${Math.min(100, Math.max(0, pct)).toFixed(1)}%"></i></div>
          <span class="cap-bar-status">${esc(status)}</span>
        </div>`;
      }).join('');
      limitMeta.textContent = '当前 ' + cps + ' 字符 · 共 ' + PLATFORMS.length + ' 个参考值';
    }

    ta.addEventListener('input', update);
    $('#capClean', root).addEventListener('click', () => {
      const before = ta.value, after = cleanSpacing(before);
      if (after === before) { ctx.toast('排版已经很干净，没有变化'); return; }
      pushUndo(); ta.value = after; update(); ctx.toast('已清理空格与多余空行');
    });
    $('#capTags', root).addEventListener('click', () => {
      const before = ta.value, after = moveHashtags(before);
      if (after === before) { ctx.toast('没有找到可以移动的 #话题 标签'); return; }
      pushUndo(); ta.value = after; update(); ctx.toast('话题标签已去重并移到文末');
    });
    undoBtn.addEventListener('click', () => {
      if (!undoStack.length) return;
      ta.value = undoStack.pop();
      undoBtn.disabled = undoStack.length === 0;
      update(); ctx.toast('已撤销上一次修改');
    });
    $('#capCopy', root).addEventListener('click', () => {
      if (!ta.value.trim()) { ctx.toast('文案为空，没有可复制的内容'); return; }
      ctx.copy(ta.value, '文案已复制');
    });
    $('#capSample', root).addEventListener('click', () => {
      pushUndo(); ta.value = SAMPLE; update(); ctx.toast('已载入示例文案');
    });

    ta.value = SAMPLE;
    update();
  };
})();