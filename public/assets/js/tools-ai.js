/* ==========================================================================
   cfi.ccwu.cc — AI Box v2 additions (promptlib, wordcount, diff, markdown, freq, read)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  /* ---------- 提示词模板库 ---------- */
  BT.promptlib = function (root, ctx) {
    const TEMPLATES = [
      { id: 'sum', cat: '总结提炼', title: '长文三段式总结', desc: '把长文章压缩成结论、要点与行动项', prompt: '请阅读下面的内容，并按以下结构输出：\n1. 一句话结论（不超过 40 字）\n2. 关键要点（3–5 条，每条不超过 30 字）\n3. 可执行的下一步建议（2–3 条）\n\n要求：只基于原文信息，不编造数据；保留关键数字与专有名词。\n\n待总结内容：\n{{内容}}' },
      { id: 'rewrite', cat: '写作润色', title: '简洁有力改写', desc: '去掉套话和重复表达，让句子更短更清楚', prompt: '你是一名资深中文编辑。请改写下面的文字，使其更简洁、具体、有力：\n- 删除空话、套话、重复表达\n- 长句拆分，每句只表达一个意思\n- 保留原意、事实与语气，不新增信息\n- 输出改写后的正文，并在末尾列出 3 条主要修改说明\n\n原文：\n{{原文}}' },
      { id: 'code', cat: '编程开发', title: '代码审查清单', desc: '从正确性、边界、安全与可维护性审查代码', prompt: '请以资深工程师的视角审查下面的代码（语言：{{语言}}）。\n请按以下顺序输出：\n1. 潜在 Bug 与边界条件（按严重程度排序）\n2. 安全与性能风险\n3. 可读性与可维护性建议\n4. 修改后的关键代码片段\n\n如果信息不足，请明确说明假设，不要虚构不存在的 API。\n\n代码：\n{{代码}}' },
      { id: 'bug', cat: '编程开发', title: 'Bug 定位助手', desc: '根据现象、日志与代码给出排查步骤', prompt: '我在开发中遇到一个问题，请帮我定位原因。\n\n现象：{{现象}}\n复现步骤：{{步骤}}\n报错 / 日志：\n{{日志}}\n相关代码：\n{{代码}}\n\n请输出：最可能的 3 个原因（按概率排序）、每个原因的验证方法、最小修复方案。' },
      { id: 'translate', cat: '翻译改写', title: '地道双语翻译', desc: '翻译并保留术语，适合技术文档与产品文案', prompt: '请把下面的文本翻译成{{目标语言}}。\n要求：\n- 忠实原意，表达自然地道，避免机翻腔\n- 专业术语首次出现时用括号保留原文\n- 保留原有段落、列表与 Markdown 格式\n- 如原文有歧义，在译文后用「译注」说明\n\n原文：\n{{原文}}' },
      { id: 'email', cat: '办公沟通', title: '专业邮件起草', desc: '生成语气得体、结构清晰的邮件', prompt: '请帮我起草一封发给{{收件人}}的邮件，主题是{{主题}}。\n关键信息：{{关键信息}}\n语气：{{语气}}（正式 / 友好 / 简洁）\n\n要求：包含清晰的主题、开场、正文要点、明确的下一步行动与礼貌结尾；不要编造未提供的事实。' },
      { id: 'plan', cat: '办公沟通', title: '项目拆解与排期', desc: '把目标拆成里程碑、任务与风险', prompt: '请把下面的目标拆解为可执行计划：\n目标：{{目标}}\n时间范围：{{时间范围}}\n可用资源 / 限制：{{资源}}\n\n输出：\n1. 里程碑（3–5 个）\n2. 每个里程碑下的具体任务、预期产出与建议负责人角色\n3. 主要风险与应对措施\n4. 用 Markdown 表格呈现任务清单（任务、优先级、预计工时、依赖）。' },
      { id: 'explain', cat: '学习理解', title: '费曼学习法讲解', desc: '用通俗类比解释复杂概念并出题检验', prompt: '请用费曼学习法向一个{{基础水平}}解释「{{概念}}」。\n要求：\n1. 先用一句话说明它是什么\n2. 用一个生活化类比展开\n3. 分 3–5 步讲清核心机制\n4. 给出一个常见误解并纠正\n5. 出 3 道由浅入深的自测题（答案放在最后）' },
      { id: 'study', cat: '学习理解', title: '复习提纲与抽认卡', desc: '把材料整理成提纲、问答卡与易错点', prompt: '请把下面的学习材料整理成复习包：\n1. 知识提纲（多级标题）\n2. 8–12 张问答式抽认卡（正面问题 / 背面答案）\n3. 3 个最容易混淆的知识点对比\n4. 2 道应用题及参考答案\n\n材料：\n{{材料}}' },
      { id: 'seo', cat: '营销运营', title: 'SEO 标题与描述生成', desc: '围绕关键词生成多组标题和 meta description', prompt: '请围绕关键词「{{关键词}}」为目标读者「{{目标读者}}」生成：\n- 5 个不超过 30 字的中文 SEO 标题（包含关键词，避免标题党）\n- 3 条 70–120 字的 meta description\n- 3 个 H2 小标题方向\n- 1 段可直接放在页面开头的简介（80 字左右）\n\n产品 / 内容信息：{{信息}}' },
      { id: 'social', cat: '营销运营', title: '社媒多平台改写', desc: '一份内容改写成小红书、微博、公众号风格', prompt: '请把下面的核心内容改写成 3 个平台版本：\n1. 小红书：轻松真诚、分点清晰、带 5 个话题标签\n2. 微博：100 字以内，开头抓人，适合转发\n3. 公众号摘要：100–150 字，信息密度高\n\n核心内容：\n{{内容}}' },
      { id: 'sql', cat: '数据分析', title: '自然语言转 SQL', desc: '说明表结构后生成可读 SQL 并解释', prompt: '请根据下面的表结构，把需求写成 SQL 查询（数据库：{{数据库}}）。\n\n表结构：\n{{表结构}}\n\n需求：{{需求}}\n\n要求：先给 SQL，再逐段解释；考虑 NULL 与边界情况；使用清晰别名与缩进。' },
      { id: 'decision', cat: '思考决策', title: '利弊分析与决策建议', desc: '列出选项、假设、风险与推荐路径', prompt: '请帮我分析一个决策：{{决策问题}}\n背景与约束：{{背景}}\n候选方案：{{方案}}\n\n请输出：\n1. 每个方案的优点、缺点、成本与风险\n2. 关键假设与不确定性\n3. 用表格做对比评分\n4. 明确推荐及理由，并给出如果判断错误时的退路。' },
      { id: 'role', cat: '角色扮演', title: '面试官模拟', desc: '根据岗位生成面试问题并逐题点评', prompt: '你是一名经验丰富的{{岗位}}面试官。请针对候选人的背景进行模拟面试：\n1. 先提出 5 个由浅入深的问题（一次只问一个问题）\n2. 等我回答后再点评，并追问细节\n3. 最后给出综合评估：优势、风险、是否建议进入下一轮\n\n岗位 JD：{{JD}}\n候选人背景：{{背景}}' }
    ];
    root.innerHTML = `
      <div class="panel">
        <div class="panel-row">
          <div class="field grow">
            <label class="field-label" for="plSearch">搜索模板 <span>支持标题、场景与提示词内容</span></label>
            <input class="input" id="plSearch" type="search" placeholder="例如：总结、代码审查、面试、SEO…" autocomplete="off">
          </div>
          <span class="badge badge-acid" id="plCount"></span>
        </div>
        <div class="chip-row" id="plCats"></div>
        <div class="promptlib-layout">
          <div class="promptlib-list" id="plList"></div>
          <div class="promptlib-detail" id="plDetail">
            <div class="result-head"><span class="result-title" id="plTitle">选择模板</span><span class="badge" id="plCatBadge"></span></div>
            <p class="hint" id="plDesc" style="margin-bottom:8px"></p>
            <div id="plVars"></div>
            <div class="field" style="margin-top:8px"><label class="field-label" for="plOut">提示词预览 <span>可直接修改后复制</span></label><textarea class="textarea textarea-mono" id="plOut" style="min-height:210px" spellcheck="false"></textarea></div>
            <div class="panel-actions" style="margin-top:10px">
              <button class="btn btn-primary btn-sm" type="button" id="plCopy">复制提示词</button>
              <button class="btn btn-ghost btn-sm" type="button" id="plReset">恢复模板原文</button>
            </div>
          </div>
        </div>
        <p class="hint">模板是通用起点：把「{{变量}}」替换成你的具体信息，效果通常比一句模糊指令好很多。所有内容只保存在当前页面。</p>
      </div>`;
    const search = $('#plSearch', root), list = $('#plList', root), catsEl = $('#plCats', root), countEl = $('#plCount', root);
    const out = $('#plOut', root), varsEl = $('#plVars', root), titleEl = $('#plTitle', root), catBadge = $('#plCatBadge', root), descEl = $('#plDesc', root);
    let activeCat = 'all', current = TEMPLATES[0];

    const cats = [];
    TEMPLATES.forEach((t) => { if (cats.indexOf(t.cat) < 0) cats.push(t.cat); });

    function varsOf(text) {
      const arr = [];
      text.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (m, name) => { if (arr.indexOf(name) < 0) arr.push(name); return m; });
      return arr;
    }

    function renderDetail(keepVars) {
      titleEl.textContent = current.title;
      catBadge.textContent = current.cat;
      descEl.textContent = current.desc;
      out.value = current.prompt;
      const vars = varsOf(current.prompt);
      varsEl.innerHTML = vars.length ? `<div class="opt-bar">${vars.map((v, i) => `<div class="field opt-field"><label class="field-label" for="plVar${i}">${esc(v)}</label><input class="input input-sm" id="plVar${i}" data-var="${esc(v)}" type="text" placeholder="填写${esc(v)}"></div>`).join('')}</div>` : '';
      if (!keepVars) { /* fresh */ }
      syncVars();
    }

    function syncVars() {
      let text = current.prompt;
      $$('[data-var]', varsEl).forEach((inp) => {
        const val = inp.value.trim();
        if (!val) return;
        const k = inp.getAttribute('data-var');
        text = text.replace(new RegExp('\\{\\{\\s*' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\}\\}', 'g'), val);
      });
      out.value = text;
    }

    function renderList() {
      const q = search.value.trim().toLowerCase();
      const items = TEMPLATES.filter((t) => (activeCat === 'all' || t.cat === activeCat) && (!q || (t.title + t.desc + t.prompt + t.cat).toLowerCase().indexOf(q) >= 0));
      countEl.textContent = items.length + ' / ' + TEMPLATES.length;
      list.innerHTML = items.length ? items.map((t) => `<button class="promptlib-item${t.id === current.id ? ' is-active' : ''}" type="button" data-id="${t.id}"><span class="promptlib-item-cat">${esc(t.cat)}</span><strong>${esc(t.title)}</strong><small>${esc(t.desc)}</small></button>`).join('') : `<div class="empty-state"><strong>没有匹配的模板</strong><span>换个关键词试试，例如「写作」「代码」。</span></div>`;
    }

    catsEl.innerHTML = `<button class="chip is-active" type="button" data-cat="all">全部</button>` + cats.map((c) => `<button class="chip" type="button" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
    catsEl.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-cat]') : null;
      if (!b) return;
      activeCat = b.dataset.cat;
      $$('[data-cat]', catsEl).forEach((x) => x.classList.toggle('is-active', x === b));
      renderList();
    });
    list.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-id]') : null;
      if (!b) return;
      current = TEMPLATES.find((t) => t.id === b.dataset.id) || TEMPLATES[0];
      renderList(); renderDetail();
    });
    varsEl.addEventListener('input', syncVars);
    search.addEventListener('input', K.debounce(renderList, 80));
    $('#plReset', root).addEventListener('click', () => { renderDetail(); ctx.toast('已恢复模板原文'); });
    $('#plCopy', root).addEventListener('click', () => ctx.copy(out.value, '提示词已复制'));
    renderList(); renderDetail();
  };

  /* ---------- 字数统计 ---------- */
  BT.wordcount = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field">
          <label class="field-label" for="wcIn">输入或粘贴文本 <span>实时统计，中英文混合识别</span></label>
          <textarea class="textarea textarea-lg" id="wcIn" placeholder="在这里输入或粘贴要统计的文字…" spellcheck="false">打开百宝箱，顺手解决小麻烦。cfi.ccwu.cc is a lightweight toolbox with 332 handy tools. 不用登录，打开即用。</textarea>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="wcCopy">复制统计摘要</button>
          <button class="btn btn-ghost btn-sm" type="button" id="wcSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="wcClear">清空</button>
        </div>
        <div class="stat-tiles" id="wcStats"></div>
        <div class="kv-grid" id="wcGrid"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">高频词 TOP 8</span><span class="hint">按出现次数排序，已过滤常见停用词</span></div>
          <div class="chip-row" id="wcTop"></div>
        </div>
      </div>`;
    const input = $('#wcIn', root), stats = $('#wcStats', root), grid = $('#wcGrid', root), top = $('#wcTop', root);
    const STOP = new Set(['的', '了', '和', '是', '在', '我', '有', '就', '不', '人', '都', '一', '一个', '上', '也', '很', '到', '说', '要', '去', '你', '会', '着', '没有', '看', '好', '自己', '这', '那', '与', '及', '或', '而', '把', '被', '让', '对', '为', '以', '于', '中', '等', '可以', 'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'is', 'are', 'was', 'were', 'be', 'been', 'it', 'this', 'that', 'for', 'on', 'with', 'as', 'at', 'by', 'from', 'with', 'but', 'not', 'you', 'we', 'they', 'i']);
    let summary = '';
    function analyze() {
      const text = input.value;
      const chars = Array.from(text).length;
      const charsNoSpace = Array.from(text.replace(/\s+/g, '')).length;
      const cjk = (text.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g) || []).length;
      const latinWords = (text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length;
      const words = latinWords + cjk;
      const lines = text === '' ? 0 : text.split(/\r?\n/).length;
      const nonEmptyLines = text.split(/\r?\n/).filter((l) => l.trim()).length;
      const paragraphs = text.trim() ? text.trim().split(/\n\s*\n/).filter((p) => p.trim()).length : 0;
      const sentences = (text.match(/[^.!?。！？\n]+[.!?。！？]+|[^.!?。！？\n]+$/g) || []).filter((s) => s.trim()).length;
      const minutes = words ? words / (cjk > latinWords ? 300 : 220) : 0;
      const readTime = !words ? '0 秒' : minutes < 1 ? Math.max(1, Math.round(minutes * 60)) + ' 秒' : Math.ceil(minutes) + ' 分钟';
      stats.innerHTML = K.statTiles([
        ['字符数', chars.toLocaleString('en-US'), '含空格与换行'],
        ['汉字数', cjk.toLocaleString('en-US'), 'CJK 字符'],
        ['单词 / 词数', words.toLocaleString('en-US'), '英文词 + 汉字'],
        ['预计阅读', readTime, '约 300 字/分钟'],
      ], 0);
      grid.innerHTML = K.kv([
        ['不含空白字符', charsNoSpace.toLocaleString('en-US')],
        ['英文 / 数字词', latinWords.toLocaleString('en-US')],
        ['行数', lines + '（非空 ' + nonEmptyLines + '）'],
        ['段落数', String(paragraphs)],
        ['句子数', String(sentences)],
        ['平均句长', sentences ? (charsNoSpace / sentences).toFixed(1) + ' 字' : '—'],
      ]);
      const counts = new Map();
      if (window.Intl && Intl.Segmenter) {
        try {
          const seg = new Intl.Segmenter('zh-CN', { granularity: 'word' });
          for (const part of seg.segment(text)) {
            const w = part.segment.trim().toLowerCase();
            if (!part.isWordLike || w.length < 2 || STOP.has(w) || /^\d+$/.test(w)) continue;
            counts.set(w, (counts.get(w) || 0) + 1);
          }
        } catch (e) { /* fallback below */ }
      }
      if (!counts.size) {
        (text.toLowerCase().match(/[a-z0-9]{2,}|[\u4e00-\u9fff]{2}/g) || []).forEach((w) => { if (!STOP.has(w)) counts.set(w, (counts.get(w) || 0) + 1); });
      }
      const topWords = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
      top.innerHTML = topWords.length ? topWords.map(([w, n], i) => `<span class="badge${i === 0 ? ' badge-acid' : ''}">${esc(w)} × ${n}</span>`).join('') : '<span class="hint">输入更多内容后显示高频词</span>';
      summary = `字符数：${chars}\n汉字数：${cjk}\n英文/数字词：${latinWords}\n总词数：${words}\n行数：${lines}\n段落：${paragraphs}\n句子：${sentences}\n预计阅读：${readTime}`;
    }
    input.addEventListener('input', K.debounce(analyze, 90));
    $('#wcCopy', root).addEventListener('click', () => ctx.copy(summary, '统计摘要已复制'));
    $('#wcSample', root).addEventListener('click', () => { input.value = '山有峰顶，湖有彼岸。在人生漫漫长途中，万物皆有回转。When we say "open the box", we mean tools should be one click away. 好的工具，不需要说明书。'; analyze(); });
    $('#wcClear', root).addEventListener('click', () => { input.value = ''; analyze(); input.focus(); });
    analyze();
  };

  /* ---------- 文本对比 ---------- */
  BT.diff = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="grid-2">
          <div class="field"><label class="field-label" for="dfA">原文 A <span>旧版本</span></label><textarea class="textarea textarea-mono" id="dfA" spellcheck="false">第一行：打开百宝箱
第二行：原来的工具数量是 225 件
第三行：这一行会被删除
第四行：今天天气不错</textarea></div>
          <div class="field"><label class="field-label" for="dfB">新文本 B <span>新版本</span></label><textarea class="textarea textarea-mono" id="dfB" spellcheck="false">第一行：打开百宝箱
第二行：现在的工具数量是 332 件
第四行：今天天气不错
第五行：新增的一行内容</textarea></div>
        </div>
        <div class="opt-bar">
          <label class="switch" for="dfWs"><input type="checkbox" id="dfWs"><span class="switch-track" aria-hidden="true"></span><span>忽略首尾空白</span></label>
          <label class="switch" for="dfCase"><input type="checkbox" id="dfCase"><span class="switch-track" aria-hidden="true"></span><span>忽略大小写</span></label>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="dfRun">开始对比</button>
          <button class="btn btn-ghost btn-sm" type="button" id="dfSwap">交换 A / B</button>
          <button class="btn btn-ghost btn-sm" type="button" id="dfCopy">复制差异摘要</button>
          <button class="btn btn-ghost btn-sm" type="button" id="dfClear">清空</button>
        </div>
        <div class="stat-tiles" id="dfStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">LINE DIFF</span><span class="hint" id="dfMeta"></span></div>
          <div class="diff-list" id="dfOut"></div>
        </div>
        <p class="hint">使用 LCS（最长公共子序列）计算行级差异；绿色「+」是新版本新增，红色「-」是旧版本被删除。</p>
      </div>`;
    const a = $('#dfA', root), b = $('#dfB', root), out = $('#dfOut', root), meta = $('#dfMeta', root);
    let patchText = '';
    function norm(line) {
      let s = line;
      if ($('#dfWs', root).checked) s = s.trim();
      if ($('#dfCase', root).checked) s = s.toLowerCase();
      return s;
    }
    function run() {
      const A = a.value.split(/\r?\n/), B = b.value.split(/\r?\n/);
      const na = A.map(norm), nb = B.map(norm);
      const n = na.length, m = nb.length;
      if (n * m > 1800000) { meta.textContent = '文本过长，已跳过对比'; out.innerHTML = '<div class="empty-state"><strong>行数太多</strong><span>请将文本控制在 1300 行以内再对比。</span></div>'; return; }
      const dp = new Array(n + 1);
      for (let i = 0; i <= n; i++) dp[i] = new Uint16Array(m + 1);
      for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
          dp[i][j] = na[i] === nb[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
      const ops = [];
      let i = 0, j = 0, oldNo = 1, newNo = 1, added = 0, removed = 0, same = 0;
      while (i < n && j < m) {
        if (na[i] === nb[j]) { ops.push({ t: 'same', s: A[i], o: oldNo++, n: newNo++ }); i++; j++; same++; }
        else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push({ t: 'del', s: A[i], o: oldNo++, n: '' }); i++; removed++; }
        else { ops.push({ t: 'add', s: B[j], o: '', n: newNo++ }); j++; added++; }
      }
      while (i < n) { ops.push({ t: 'del', s: A[i], o: oldNo++, n: '' }); i++; removed++; }
      while (j < m) { ops.push({ t: 'add', s: B[j], o: '', n: newNo++ }); j++; added++; }
      const changed = added + removed;
      $('#dfStats', root).innerHTML = K.statTiles([
        ['新增行', '+' + added, '只在 B 中出现'],
        ['删除行', '-' + removed, '只在 A 中出现'],
        ['相同行', String(same), '两边一致'],
        ['差异占比', ((changed / Math.max(1, n + m)) * 100).toFixed(1) + '%', n + ' 行 vs ' + m + ' 行'],
      ], 0);
      meta.textContent = changed ? '共 ' + changed + ' 处行级差异' : '两段文本完全一致';
      out.innerHTML = ops.map((op) => `<div class="diff-line is-${op.t}"><span class="diff-no">${op.o || ''}</span><span class="diff-no">${op.n || ''}</span><span class="diff-sign">${op.t === 'add' ? '+' : op.t === 'del' ? '-' : ' '}</span><span class="diff-text">${esc(op.s) || '&nbsp;'}</span></div>`).join('');
      patchText = ops.filter((o) => o.t !== 'same').map((o) => (o.t === 'add' ? '+ ' : '- ') + o.s).join('\n');
      if (!changed) patchText = '（没有差异）';
    }
    $('#dfRun', root).addEventListener('click', run);
    ['#dfWs', '#dfCase'].forEach((sel) => $(sel, root).addEventListener('change', run));
    $('#dfSwap', root).addEventListener('click', () => { const t = a.value; a.value = b.value; b.value = t; run(); });
    $('#dfCopy', root).addEventListener('click', () => ctx.copy(patchText, '差异摘要已复制'));
    $('#dfClear', root).addEventListener('click', () => { a.value = ''; b.value = ''; run(); });
    a.addEventListener('input', K.debounce(run, 200));
    b.addEventListener('input', K.debounce(run, 200));
    run();
  };

  /* ---------- Markdown 预览 ---------- */
  BT.markdown = function (root, ctx) {
    const SAMPLE = '# cfi.ccwu.cc 百宝箱\n\n> 打开百宝箱，顺手解决小麻烦。\n\n这是一个**极简、免登录**的在线工具集合，支持 `Markdown` 实时预览。\n\n## 功能特点\n\n- 14 只小盒子，332 件工具\n- 本地优先，打开即用\n- 支持 *斜体*、**粗体**、~~删除线~~ 与 [链接](https://cfi.ccwu.cc/)\n\n## 代码示例\n\n```js\nconst box = { name: "cfi.ccwu.cc", tools: 332 };\nconsole.log(box.tools);\n```\n\n## 工具清单\n\n| 工具 | 路径 | 说明 |\n| --- | --- | --- |\n| IP 查询 | /ip | 公网 IP 与归属地 |\n| JSON 格式化 | /json | 美化与校验 |\n| 密码生成器 | /password | 安全随机密码 |\n\n1. 输入 Markdown\n2. 右侧实时预览\n3. 复制或导出 HTML\n';
    root.innerHTML = `
      <div class="panel">
        <div class="md-layout">
          <div class="field">
            <label class="field-label" for="mdIn">Markdown <span id="mdMeta"></span></label>
            <textarea class="textarea textarea-mono md-input" id="mdIn" spellcheck="false"></textarea>
          </div>
          <div class="field">
            <label class="field-label">实时预览 <span>已过滤危险标签</span></label>
            <div class="md-preview" id="mdOut"></div>
          </div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="mdCopy">复制 HTML</button>
          <button class="btn btn-ghost btn-sm" type="button" id="mdDownload">下载 HTML 文件</button>
          <button class="btn btn-ghost btn-sm" type="button" id="mdSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="mdClear">清空</button>
        </div>
        <p class="hint">支持标题、粗体、斜体、删除线、行内代码、代码块、引用、有序 / 无序列表、分割线、链接与表格；不执行原始 HTML，避免 XSS 风险。</p>
      </div>`;

    function inline(src) {
      let s = esc(src);
      const codes = [];
      s = s.replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return '\u0000C' + (codes.length - 1) + '\u0000'; });
      s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, url) => /^(https?:|data:image\/)/i.test(url) ? `<img src="${url}" alt="${alt}" loading="lazy">` : esc(m));
      s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, url) => /^(https?:|mailto:|\/|#)/i.test(url) ? `<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>` : esc(m));
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
      s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>').replace(/~~([^~]+)~~/g, '<del>$1</del>');
      s = s.replace(/\u0000C(\d+)\u0000/g, (m, i) => '<code>' + codes[Number(i)] + '</code>');
      return s;
    }

    function render(src) {
      const lines = String(src).replace(/\r\n?/g, '\n').split('\n');
      const out = [];
      let i = 0, headings = 0;
      while (i < lines.length) {
        const line = lines[i];
        if (/^```/.test(line)) {
          const lang = line.slice(3).trim().replace(/[^a-zA-Z0-9_-]/g, '');
          const buf = [];
          i++;
          while (i < lines.length && !/^```/.test(lines[i])) { buf.push(lines[i]); i++; }
          i++;
          out.push(`<pre><code${lang ? ` class="lang-${lang}"` : ''}>${esc(buf.join('\n'))}</code></pre>`);
          continue;
        }
        if (/^\s*$/.test(line)) { i++; continue; }
        const h = line.match(/^(#{1,6})\s+(.*)$/);
        if (h) { headings++; out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); i++; continue; }
        if (/^\s*([-*_])\s*\1\s*\1[\s\1]*$/.test(line)) { out.push('<hr>'); i++; continue; }
        if (/^>\s?/.test(line)) {
          const buf = [];
          while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, '')); i++; }
          out.push('<blockquote>' + buf.map((l) => inline(l)).join('<br>') + '</blockquote>');
          continue;
        }
        if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])) {
          const splitRow = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
          const head = splitRow(line);
          i += 2;
          const rows = [];
          while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(splitRow(lines[i])); i++; }
          out.push('<table><thead><tr>' + head.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table>');
          continue;
        }
        if (/^\s*[-*+]\s+/.test(line)) {
          const buf = [];
          while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) { buf.push(lines[i].replace(/^\s*[-*+]\s+/, '')); i++; }
          out.push('<ul>' + buf.map((l) => `<li>${inline(l)}</li>`).join('') + '</ul>');
          continue;
        }
        if (/^\s*\d+\.\s+/.test(line)) {
          const buf = [];
          while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) { buf.push(lines[i].replace(/^\s*\d+\.\s+/, '')); i++; }
          out.push('<ol>' + buf.map((l) => `<li>${inline(l)}</li>`).join('') + '</ol>');
          continue;
        }
        const para = [line];
        i++;
        while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>\s?|\s*[-*+]\s+|\s*\d+\.\s+|\s*\|)/.test(lines[i])) { para.push(lines[i]); i++; }
        out.push('<p>' + para.map((l) => inline(l)).join('<br>') + '</p>');
      }
      return { html: out.join('\n'), headings };
    }

    const input = $('#mdIn', root), preview = $('#mdOut', root), meta = $('#mdMeta', root);
    let lastHtml = '';
    function run() {
      const res = render(input.value);
      lastHtml = res.html;
      preview.innerHTML = res.html || '<p class="hint">左侧输入 Markdown，这里会实时渲染。</p>';
      meta.textContent = input.value.length + ' 字符 · ' + res.headings + ' 个标题';
    }
    input.addEventListener('input', K.debounce(run, 100));
    $('#mdSample', root).addEventListener('click', () => { input.value = SAMPLE; run(); });
    $('#mdClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    $('#mdCopy', root).addEventListener('click', () => ctx.copy(lastHtml, 'HTML 已复制'));
    $('#mdDownload', root).addEventListener('click', () => {
      const doc = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Markdown Export</title><style>body{max-width:760px;margin:40px auto;padding:0 20px;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.75;color:#111}pre{background:#f4f5f3;padding:14px;border-radius:10px;overflow:auto}code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.9em}blockquote{border-left:3px solid #D4FF33;margin:0;padding:4px 14px;color:#555}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ddd;padding:8px 10px;text-align:left}img{max-width:100%}</style></head><body>${lastHtml}</body></html>`;
      ctx.download('box-markdown.html', doc, 'text/html;charset=utf-8');
    });
    input.value = SAMPLE;
    run();
  };

  /* ---------- 词频统计 ---------- */
  BT.freq = function (root, ctx) {
    const SAMPLE = '打开百宝箱，顺手解决小麻烦。cfi.ccwu.cc 是一个轻量、免登录、即开即用的在线工具集合。这里有网络工具、开发工具、文本工具和日常工具。好的工具应该打开即用，不需要登录，不需要安装，也不需要复杂配置。打开百宝箱，找到你要的工具。';
    root.innerHTML = `
      <div class="panel">
        <div class="field">
          <label class="field-label" for="fqIn">输入文本 <span>支持中英文混合分词</span></label>
          <textarea class="textarea" id="fqIn" placeholder="粘贴文章、评论或关键词文本…" spellcheck="false"></textarea>
        </div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="fqTop">显示数量</label><select class="select select-sm" id="fqTop"><option value="10">TOP 10</option><option value="20" selected>TOP 20</option><option value="30">TOP 30</option></select></div>
          <div class="field opt-field"><label class="field-label" for="fqMin">最短词长</label><select class="select select-sm" id="fqMin"><option value="1">1 个字符</option><option value="2" selected>2 个字符</option><option value="3">3 个字符</option></select></div>
          <label class="switch" for="fqStop"><input type="checkbox" id="fqStop" checked><span class="switch-track" aria-hidden="true"></span><span>过滤常见停用词</span></label>
          <label class="switch" for="fqNum"><input type="checkbox" id="fqNum"><span class="switch-track" aria-hidden="true"></span><span>排除纯数字</span></label>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="fqCopy">复制词频表</button>
          <button class="btn btn-ghost btn-sm" type="button" id="fqSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="fqClear">清空</button>
        </div>
        <div class="stat-tiles" id="fqStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">WORD FREQUENCY</span><span class="hint" id="fqMeta"></span></div>
          <div id="fqTable"></div>
        </div>
      </div>`;
    const input = $('#fqIn', root), stats = $('#fqStats', root), table = $('#fqTable', root), meta = $('#fqMeta', root);
    const STOP_CN = ['的', '了', '和', '是', '在', '我', '有', '就', '不', '人', '都', '一', '一个', '上', '也', '很', '到', '说', '要', '去', '你', '会', '着', '没有', '看', '好', '自己', '这', '那', '与', '及', '或', '而', '把', '被', '让', '对', '为', '以', '于', '中', '等', '可以', '我们', '你们', '他们', '这个', '那个', '什么', '如果', '因为', '所以', '但是', '还是', '就是', '需要', '应该', '以及', '并且', '或者', '一个', '一些', '不是', '只是', '已经', '比较', '非常', '然后', '之后', '之前', '这里', '那里', '这么', '那么', '还要', '还能'];
    const STOP_EN = ['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'is', 'are', 'was', 'were', 'be', 'been', 'it', 'this', 'that', 'for', 'on', 'with', 'as', 'at', 'by', 'from', 'but', 'not', 'you', 'we', 'they', 'i', 'he', 'she', 'his', 'her', 'its', 'our', 'your', 'their', 'has', 'have', 'had', 'do', 'does', 'did', 'will', 'would', 'can', 'could', 'should', 'if', 'then', 'than', 'so', 'too', 'very', 'just', 'about', 'into', 'over', 'after', 'before', 'all', 'any', 'each', 'more', 'most', 'other', 'some', 'such', 'only', 'own', 'same', 'up', 'down', 'out', 'off', 'no', 'nor', 'when', 'where', 'why', 'how'];
    const STOP = new Set(STOP_CN.concat(STOP_EN));
    let tableText = '';
    function run() {
      const text = input.value;
      const stop = $('#fqStop', root).checked, noNum = $('#fqNum', root).checked, minLen = Number($('#fqMin', root).value), topN = Number($('#fqTop', root).value);
      const counts = new Map();
      let total = 0;
      if (window.Intl && Intl.Segmenter) {
        try {
          const seg = new Intl.Segmenter('zh-CN', { granularity: 'word' });
          for (const part of seg.segment(text)) {
            if (!part.isWordLike) continue;
            const w = part.segment.trim().toLowerCase();
            if (!w || Array.from(w).length < minLen) continue;
            if (noNum && /^\d+(\.\d+)?$/.test(w)) continue;
            if (stop && STOP.has(w)) continue;
            counts.set(w, (counts.get(w) || 0) + 1);
            total++;
          }
        } catch (e) { /* fallback */ }
      }
      if (!counts.size) {
        const fallback = text.toLowerCase().match(/[a-z0-9]+|[\u4e00-\u9fff]/g) || [];
        fallback.forEach((w) => {
          if (Array.from(w).length < minLen) return;
          if (noNum && /^\d+$/.test(w)) return;
          if (stop && STOP.has(w)) return;
          counts.set(w, (counts.get(w) || 0) + 1);
          total++;
        });
      }
      const list = Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, topN);
      const top = list[0];
      stats.innerHTML = K.statTiles([
        ['有效词数', total.toLocaleString('en-US'), '过滤后参与统计'],
        ['不同词数', String(counts.size), '词表大小'],
        ['最高频词', top ? top[0] : '—', top ? '出现 ' + top[1] + ' 次' : '暂无'],
        ['最高占比', top && total ? ((top[1] / total) * 100).toFixed(1) + '%' : '0%', 'Top1 词频密度'],
      ], 0);
      meta.textContent = '显示前 ' + list.length + ' 个词';
      if (!list.length) {
        table.innerHTML = `<div class="empty-state"><strong>还没有可统计的词</strong><span>输入一段文本，或载入示例试试。</span></div>`;
        tableText = '';
        return;
      }
      const max = top[1];
      const rows = list.map(([w, n], i) => `<tr><td class="mono">${i + 1}</td><td style="font-weight:700">${esc(w)}</td><td class="mono">${n}</td><td style="min-width:140px"><div class="bar"><i style="width:${Math.max(4, Math.round((n / max) * 100))}%"></i></div></td><td class="mono">${((n / Math.max(1, total)) * 100).toFixed(1)}%</td></tr>`).join('');
      table.innerHTML = K.table(['#', '词', '次数', '分布', '占比'], rows);
      tableText = list.map(([w, n]) => `${w}\t${n}`).join('\n');
    }
    input.addEventListener('input', K.debounce(run, 180));
    root.addEventListener('change', (e) => { if (e.target instanceof Element && e.target.closest('.opt-bar')) run(); });
    $('#fqCopy', root).addEventListener('click', () => ctx.copy(tableText || '暂无词频数据', '词频表已复制'));
    $('#fqSample', root).addEventListener('click', () => { input.value = SAMPLE; run(); });
    $('#fqClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    input.value = SAMPLE;
    run();
  };

  /* ---------- 可读性分析 ---------- */
  BT.read = function (root, ctx) {
    const SAMPLE = '好的工具应该让人一眼就会用。打开页面，输入内容，得到结果。我们不需要复杂的菜单，也不需要注册登录。把常用的小工具放在一个盒子里，需要的时候打开就能找到。这就是 cfi.ccwu.cc 想做的事情。';
    root.innerHTML = `
      <div class="panel">
        <div class="field">
          <label class="field-label" for="rdIn2">输入文章或段落 <span>分析句长、段落与阅读难度</span></label>
          <textarea class="textarea" id="rdIn2" style="min-height:148px" spellcheck="false"></textarea>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="rdCopy">复制分析报告</button>
          <button class="btn btn-ghost btn-sm" type="button" id="rdSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="rdClear">清空</button>
        </div>
        <div class="stat-tiles" id="rdStats"></div>
        <div class="kv-grid" id="rdGrid"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">句子明细</span><span class="hint">超过 60 字标记为长句</span></div>
          <div id="rdTable"></div>
        </div>
        <div class="alert alert-info" id="rdAdvice">输入文本后给出可读性建议。</div>
      </div>`;
    const input = $('#rdIn2', root), stats = $('#rdStats', root), grid = $('#rdGrid', root), table = $('#rdTable', root), advice = $('#rdAdvice', root);
    let report = '';
    function run() {
      const text = input.value.trim();
      if (!text) {
        stats.innerHTML = ''; grid.innerHTML = ''; table.innerHTML = '<div class="empty-state"><strong>等待输入</strong><span>粘贴一段文字，马上得到可读性分析。</span></div>';
        advice.textContent = '输入文本后给出可读性建议。';
        report = '';
        return;
      }
      const sentences = (text.match(/[^.!?。！？\n]+[.!?。！？]+|[^.!?。！？\n]+$/g) || []).map((s) => s.trim()).filter(Boolean);
      const charsNoSpace = Array.from(text.replace(/\s+/g, '')).length;
      const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
      const enWords = (text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || []);
      const enSyll = enWords.reduce((sum, w) => sum + Math.max(1, (w.toLowerCase().replace(/e$/, '').match(/[aeiouy]+/g) || []).length), 0);
      const sentLens = sentences.map((s) => Array.from(s.replace(/\s+/g, '')).length);
      const avg = sentLens.length ? sentLens.reduce((a, b) => a + b, 0) / sentLens.length : 0;
      const longest = sentLens.length ? Math.max.apply(null, sentLens) : 0;
      const longCount = sentLens.filter((n) => n > 60).length;
      const longRatio = sentences.length ? longCount / sentences.length : 0;
      let flesch = null;
      if (enWords.length >= 10) flesch = 206.835 - 1.015 * (enWords.length / Math.max(1, sentences.length)) - 84.6 * (enSyll / enWords.length);
      let level = '易读'; let levelSub = '句子短、信息清楚';
      if (avg > 45 || longRatio > 0.5) { level = '偏难'; levelSub = '长句较多，建议拆分'; }
      else if (avg > 28 || longRatio > 0.25) { level = '适中'; levelSub = '适合大多数读者'; }
      const diff = enWords.length >= 10 && flesch != null ? (flesch >= 70 ? '简单' : flesch >= 60 ? '标准' : flesch >= 50 ? '较难' : '困难') : '—';
      stats.innerHTML = K.statTiles([
        ['可读性', level, levelSub],
        ['平均句长', avg.toFixed(1) + ' 字', '共 ' + sentences.length + ' 句'],
        ['长句数量', String(longCount), longCount ? '占比 ' + (longRatio * 100).toFixed(0) + '%' : '没有超过 60 字的句子'],
        ['Flesch（英文）', flesch == null ? '—' : flesch.toFixed(1), enWords.length >= 10 ? '等级：' + diff : '英文词不足 10 个'],
      ], 0);
      grid.innerHTML = K.kv([
        ['总字符（不含空白）', charsNoSpace.toLocaleString('en-US')],
        ['汉字数量', String(cjk)],
        ['英文单词', String(enWords.length)],
        ['最长句', longest + ' 字'],
        ['段落数量', String(text.split(/\n\s*\n/).filter((p) => p.trim()).length)],
        ['中文阅读难度', avg <= 20 ? '轻松' : avg <= 32 ? '普通' : avg <= 45 ? '稍难' : '偏难'],
      ]);
      const rows = sentences.slice(0, 30).map((s, i) => {
        const n = sentLens[i];
        const tag = n > 60 ? '<span class="badge badge-acid">长句</span>' : n < 10 ? '<span class="badge">短句</span>' : '<span class="badge">适中</span>';
        return `<tr><td class="mono">${i + 1}</td><td>${esc(s.length > 80 ? s.slice(0, 80) + '…' : s)}</td><td class="mono">${n}</td><td>${tag}</td></tr>`;
      }).join('');
      table.innerHTML = K.table(['#', '句子', '字数', '标记'], rows);
      const tips = [];
      if (longCount) tips.push(`有 ${longCount} 个长句（超过 60 字），可以尝试拆成两句。`);
      if (avg > 28) tips.push('平均句长偏长，把每句控制在一个核心意思会更易读。');
      if (cjk && cjk / Math.max(1, sentences.length) > 50) tips.push('信息密度偏高，适当增加段落分隔或小标题。');
      if (!tips.length) tips.push('整体节奏不错：句子较短、表达清楚，适合直接发布。');
      advice.innerHTML = '<strong>写作建议</strong>：' + tips.join(' ');
      report = `可读性：${level}\n平均句长：${avg.toFixed(1)} 字\n句子数：${sentences.length}\n长句：${longCount}\n总字符：${charsNoSpace}\nFlesch：${flesch == null ? '—' : flesch.toFixed(1)}`;
    }
    input.addEventListener('input', K.debounce(run, 140));
    $('#rdCopy', root).addEventListener('click', () => ctx.copy(report || '暂无分析结果', '分析报告已复制'));
    $('#rdSample', root).addEventListener('click', () => { input.value = SAMPLE; run(); });
    $('#rdClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    input.value = SAMPLE;
    run();
  };
})();
/* ==========================================================================
   cfi.ccwu.cc — v2.1 AI Box additions (keywords, summary, outline, redact)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  const ZH_STOP = new Set(('的 了 和 是 在 我 有 就 不 人 都 一 一个 上 也 很 到 说 要 去 你 会 着 没有 看 好 自己 这 那 我们 你们 他们 它们 这个 那个 这些 那些 以及 或者 因为 所以 但是 如果 虽然 然后 可以 能 能够 把 被 让 对 与 及 等 中 里面 之后 之前 什么 怎么 如何 为什么 为了 通过 进行 使用 需要 已经 还是 只是 而且 并且 或 而 与 其 之 于 为 以 从 向 给 向 比 就是 不是 可能 应该 一些 一种 一个 一样 这样 那样 时候 现在 目前 同时 另外 此外 比如 例如 包括 以及 关于 对于 由于 根据 按照 每 各 该 此 本 其 我们 大家 自己 的 地 得 过 吗 呢 吧 啊 呀 哦 嗯').split(/\s+/).filter(Boolean));
  const EN_STOP = new Set(('a an the and or but if then than that this these those of to in on at by for with from as is are was were be been being it its into about over after before under between while during can could should would may might will just also not no yes do does did done have has had you your we our they their he she his her them i me my mine so such very more most much many each every some any all both few other own same too only up down out off again further once here there when where why how what which who whom').split(/\s+/).filter(Boolean));

  function tokenizeWords(text) {
    const out = [];
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      try {
        const seg = new Intl.Segmenter('zh', { granularity: 'word' });
        for (const part of seg.segment(text)) if (part.isWordLike) out.push(part.segment);
        return out;
      } catch (e) { /* fallthrough */ }
    }
    const m = text.match(/[\u3400-\u9fff]+|[A-Za-z][A-Za-z0-9'-]*/g);
    return m || [];
  }
  function isHan(s) { return /^[\u3400-\u9fff]+$/.test(s); }
  function normalizeToken(w) {
    if (isHan(w)) return w;
    return w.toLowerCase().replace(/^['-]+|['-]+$/g, '');
  }
  function filterTokens(list, stop) {
    const res = [];
    for (const raw of list) {
      const w = normalizeToken(raw);
      if (!w) continue;
      if (isHan(w)) { if (w.length < 2) continue; if (stop && ZH_STOP.has(w)) continue; }
      else { if (w.length < 2 || /^\d+$/.test(w)) continue; if (stop && EN_STOP.has(w)) continue; }
      res.push(w);
    }
    return res;
  }

  /* ---------- Keyword frequency ---------- */
  BT.keywords = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="kwTop">显示数量</label><select class="select select-sm" id="kwTop"><option value="10">Top 10</option><option value="15" selected>Top 15</option><option value="20">Top 20</option><option value="30">Top 30</option></select></div>
          <label class="switch" for="kwStop"><input type="checkbox" id="kwStop" checked><span class="switch-track" aria-hidden="true"></span><span>过滤停用词</span></label>
          <label class="switch" for="kwCase"><input type="checkbox" id="kwCase"><span class="switch-track" aria-hidden="true"></span><span>区分英文大小写</span></label>
        </div>
        <div class="field"><label class="field-label" for="kwIn">输入文本 <span id="kwMeta"></span></label><textarea class="textarea textarea-lg" id="kwIn" spellcheck="false" placeholder="粘贴中文或英文文本，自动分词并统计关键词…"></textarea></div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="kwCopy">复制关键词列表</button>
          <button class="btn btn-ghost btn-sm" type="button" id="kwSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="kwClear">清空</button>
        </div>
        <div class="alert alert-error" id="kwError" hidden></div>
        <div class="stat-tiles" id="kwStats" hidden></div>
        <div class="result-box" id="kwBox"><div class="result-head"><span class="result-title">关键词排行</span><span class="hint" id="kwHint">按出现次数排序</span></div><div id="kwTable"></div></div>
        <div class="alert alert-info">中文分词优先使用浏览器内置的 <code>Intl.Segmenter</code>，不支持时会退回按连续汉字切分；英文按单词切分并忽略大小写。停用词表内置常见中英文虚词，可关闭过滤以查看原始词频。所有文本只在本机浏览器中处理，不会上传服务器，适合分析文章主题、简历、评论或调研文本。</div>
      </div>`;
    const input = $('#kwIn', root), topEl = $('#kwTop', root), stopEl = $('#kwStop', root), caseEl = $('#kwCase', root), err = $('#kwError', root), statsEl = $('#kwStats', root), tableEl = $('#kwTable', root), metaEl = $('#kwMeta', root), hintEl = $('#kwHint', root);
    const SAMPLE = 'cfi.ccwu.cc 是一个打开就能用的百宝箱工具箱。百宝箱把网络查询、开发工具和日常效率工具装进一只只小盒子里。打开 ip 查询盒子，你可以快速查看 IP 地址与网络信息；打开开发盒子，JSON 格式化、Base64 编码与二维码生成都触手可及。每个工具都是独立页面，免登录、即开即用。轻量的工具箱让效率工具不再臃肿，让网络查询和开发调试变得更顺手。';
    let list = [];
    function render() {
      err.hidden = true;
      const text = input.value;
      metaEl.textContent = text.length ? `${text.length} 字符` : '';
      if (!text.trim()) { err.textContent = '请输入需要分析关键词的文本。'; err.hidden = false; statsEl.hidden = true; tableEl.innerHTML = ''; list = []; return; }
      const tokens = tokenizeWords(text);
      const toks = filterTokens(tokens, stopEl.checked);
      const map = new Map();
      toks.forEach((w) => { const key = caseEl.checked ? w : w.toLowerCase(); map.set(key, (map.get(key) || 0) + 1); });
      const all = Array.from(map.entries()).filter(([, c]) => c >= 1).sort((a, b) => b[1] - a[1] || (a[0].length < b[0].length ? -1 : 1) || a[0].localeCompare(b[0]));
      const topN = Number(topEl.value) || 15;
      list = all.slice(0, topN);
      const max = list.length ? list[0][1] : 1;
      const total = toks.length;
      const topOcc = list.reduce((a, x) => a + x[1], 0);
      statsEl.hidden = false;
      statsEl.innerHTML = K.statTiles([
        ['有效词数', String(total), '过滤后的总词次'],
        ['不同词数', String(all.length), '去重后的词汇量'],
        ['高频词', list.length ? list[0][0] : '—', list.length ? '出现 ' + list[0][1] + ' 次' : '—'],
        ['Top ' + topN + ' 占比', total ? Math.round(topOcc / total * 100) + '%' : '—', topOcc + ' / ' + total + ' 词次'],
      ], 0);
      hintEl.textContent = `共 ${all.length} 个不同词，展示前 ${list.length} 个`;
      if (!list.length) { tableEl.innerHTML = '<div class="empty-state"><strong>没有提取到有效关键词</strong><span>试试关闭停用词过滤，或输入更长的文本。</span></div>'; return; }
      tableEl.innerHTML = K.table(['排名', '关键词', '词频', '占比与权重'], list.map(([w, c], i) => `<tr><td class="mono">${i + 1}</td><td><strong>${esc(w)}</strong></td><td class="mono">${c}</td><td><div class="kw-bar-row"><div class="bar"><i style="width:${Math.max(4, c / max * 100)}%"></i></div><span class="mono">${(c / total * 100).toFixed(1)}%</span></div></td></tr>`).join(''), '');
    }
    input.addEventListener('input', K.debounce(render, 160));
    [topEl, stopEl, caseEl].forEach((el) => el.addEventListener('change', render));
    $('#kwSample', root).addEventListener('click', () => { input.value = SAMPLE; render(); });
    $('#kwClear', root).addEventListener('click', () => { input.value = ''; render(); input.focus(); });
    $('#kwCopy', root).addEventListener('click', () => { if (!list.length) { ctx.toast('还没有可复制的关键词'); return; } ctx.copy(list.map(([w, c], i) => `${i + 1}. ${w}  ${c}`).join('\n'), '关键词列表已复制'); });
    input.value = SAMPLE;
    render();
  };

  /* ---------- Extractive summary ---------- */
  BT.summary = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'sum',
      tall: true, outTall: true,
      inputLabel: '输入文章 / 段落',
      outputLabel: '摘要结果',
      inputMono: false, outputMono: false,
      defaultInput: '百宝箱是一个把常用工具装进小盒子的在线工具站。它把网络诊断、开发辅助、文本处理和日常计算分成十四个盒子，每个工具都有独立的网址，打开就能用。所有需要本地计算的数据都在浏览器里完成，不需要注册账号，也不会上传隐私内容。遇到记不住的命令或格式转换时，打开对应的盒子就能顺手解决。轻量、克制、免登录，是百宝箱希望带给人的体验。',
      placeholder: '粘贴一段中文或英文文章…',
      liveWait: 180,
      options: [
        { id: 'sumRatio', type: 'select', label: '摘要长度', def: '0.4', choices: [['0.25', '精简（约 1/4 句子）'], ['0.4', '适中（约 40% 句子）'], ['0.6', '较详细（约 60% 句子）']] },
        { id: 'sumOrder', type: 'select', label: '输出顺序', def: 'origin', choices: [['origin', '按原文顺序'], ['score', '按重要度排序']] },
      ],
      run(input, o) {
        const text = input.trim();
        if (!text) return { out: '', error: '请输入需要摘要的文本。', stats: [] };
        const rawSents = text.replace(/\s+/g, ' ').match(/[^。！？!?；;.\n]+[。！？!?；;.]?/g) || [];
        const sents = rawSents.map((s) => s.trim()).filter((s) => s.length >= 2);
        if (sents.length <= 1) return { out: text, error: '文本只有一句话，无需摘要；请输入更长的段落。', stats: [] };
        const toks = tokenizeWords(text);
        const words = filterTokens(toks, true);
        const freq = new Map();
        words.forEach((w) => freq.set(w, (freq.get(w) || 0) + 1));
        const maxF = Math.max(1, ...freq.values());
        const scored = sents.map((s, idx) => {
          const st = filterTokens(tokenizeWords(s), true);
          const uniq = Array.from(new Set(st));
          let score = 0;
          uniq.forEach((w) => { score += (freq.get(w) || 0) / maxF; });
          if (st.length) score = score / Math.sqrt(st.length);
          if (idx === 0) score *= 1.25;
          if (/\d/.test(s)) score *= 1.08;
          return { idx, s, score };
        });
        const ratio = Number(o.sumRatio) || 0.4;
        const n = Math.max(1, Math.min(sents.length, Math.round(sents.length * ratio)));
        const chosen = scored.slice().sort((a, b) => b.score - a.score).slice(0, n).sort((a, b) => o.sumOrder === 'score' ? b.score - a.score : a.idx - b.idx);
        const out = chosen.map((x) => x.s).join('');
        const comp = Math.round((1 - out.length / text.length) * 100);
        return {
          out,
          inMeta: `${sents.length} 句 · ${text.length} 字符`,
          outMeta: `${chosen.length} 句 · ${out.length} 字符`,
          stats: [
            ['原文句数', String(sents.length), text.length + ' 字符'],
            ['摘要句数', String(chosen.length), out.length + ' 字符'],
            ['压缩比例', (comp > 0 ? '压缩 ' + comp + '%' : '未压缩') , '按字符数计算'],
            ['最高分句子', '第 ' + (scored.slice().sort((a, b) => b.score - a.score)[0].idx + 1) + ' 句', '关键词密度与位置加权'],
          ],
          mainStat: 2,
          notice: '本工具使用抽取式摘要：按分词后的词频给每个句子打分，挑选得分最高的若干句并按原文顺序拼成摘要，不会改写原文。它适合快速抓取文章要点，不能替代人工理解，也不保证语句连贯；较短的文章建议把摘要长度调到「较详细」或直接阅读原文。所有计算在浏览器本地完成。',
        };
      },
    });
  };

  /* ---------- Markdown outline extractor ---------- */
  BT.outline = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'ol',
      tall: true, outTall: true,
      inputLabel: 'Markdown 文本',
      outputLabel: '大纲 / 目录',
      inputMono: true, outputMono: true,
      defaultInput: '# cfi.ccwu.cc 百宝箱\n\n## 一、网络盒 Net Box\n### IP 查询\n### DNS 检测\n## 二、开发盒 Dev Box\n### JSON 格式化\n### Base64 编解码\n## 三、日常盒 Daily Box\n### 番茄钟\n### 习惯打卡\n',
      placeholder: '粘贴带 # 标题的 Markdown 文本…',
      liveWait: 130,
      options: [
        { id: 'olStyle', type: 'select', label: '输出格式', def: 'tree', choices: [['tree', '缩进树状图'], ['toc', 'Markdown 目录列表'], ['json', 'JSON 结构']] },
      ],
      run(input, o) {
        if (!input.trim()) return { out: '', error: '请输入 Markdown 文本。', stats: [] };
        const lines = input.split(/\r?\n/);
        const heads = [];
        let inFence = false;
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; continue; }
          if (inFence) continue;
          const m = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
          if (m) {
            const title = m[2].replace(/`([^`]*)`/g, '$1').replace(/\*\*([^*]*)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
            if (title) heads.push({ level: m[1].length, title, line: i + 1 });
          }
        }
        if (!heads.length) return { out: '', error: '没有找到 # 开头的 Markdown 标题（支持 1–6 级标题）。', stats: [] };
        function slug(s) {
          return s.toLowerCase().trim().replace(/[`*_~[\](){}:：，。！？!?.,'"“”‘’/\\]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
        }
        let out = '';
        if (o.olStyle === 'json') {
          out = JSON.stringify(heads.map((h) => ({ level: h.level, title: h.title })), null, 2);
        } else if (o.olStyle === 'toc') {
          out = heads.map((h) => `${'  '.repeat(h.level - 1)}- [${h.title}](#${slug(h.title)})`).join('\n');
        } else {
          let min = 6;
          heads.forEach((h) => { if (h.level < min) min = h.level; });
          out = heads.map((h) => `${'  '.repeat(Math.max(0, h.level - min))}${h.level === 1 ? '■' : h.level === 2 ? '▸' : h.level === 3 ? '•' : '·'} ${h.title}  (H${h.level})`).join('\n');
        }
        const counts = [1, 2, 3, 4, 5, 6].map((lv) => heads.filter((h) => h.level === lv).length);
        const maxLevel = Math.max(...heads.map((h) => h.level));
        const h1 = counts[0];
        return {
          out,
          inMeta: lines.length + ' 行',
          outMeta: heads.length + ' 个标题',
          stats: [
            ['标题总数', String(heads.length), `H1 ${counts[0]} · H2 ${counts[1]} · H3 ${counts[2]}`],
            ['最大层级', 'H' + maxLevel, maxLevel <= 3 ? '结构较扁平' : '层级较深'],
            ['一级标题', String(h1), h1 === 1 ? '结构清晰' : h1 === 0 ? '缺少 H1' : '存在多个 H1'],
            ['输出格式', o.olStyle === 'json' ? 'JSON' : o.olStyle === 'toc' ? 'Markdown 目录' : '缩进树', '可直接复制使用'],
          ],
          mainStat: 0,
          notice: '提取时会自动跳过代码块（``` 或 ~~~ 包裹的内容）里的 # 注释；标题中的行内代码、粗体和链接会被清理成纯文本。若标题层级跳跃过大（例如 H1 直接到 H4），树状图按实际级别缩进，建议同时检查文档结构。Markdown 目录链接的锚点按常见规则生成（小写、空格转连字符、去除标点），不同渲染器的锚点规则可能略有差异。',
        };
      },
    });
  };

  /* ---------- Privacy redaction ---------- */
  BT.redact = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'rdc',
      tall: true, outTall: true,
      inputLabel: '输入包含敏感信息的文本',
      outputLabel: '脱敏结果',
      inputMono: false, outputMono: false,
      defaultInput: '联系人张三，手机 13812345678，邮箱 zhangsan@example.com，身份证 350203199001011234，常用出口 IP 203.0.113.45，测试卡号 4539 1488 0343 6467。请把以上信息脱敏后再发送给外部同事。',
      placeholder: '粘贴需要脱敏的客户信息、日志或聊天记录…',
      liveWait: 120,
      options: [
        { id: 'rdcMode', type: 'select', label: '脱敏方式', def: 'mask', choices: [['mask', '部分打码（保留首尾）'], ['replace', '整体替换为占位符']] },
        { id: 'rdcPhone', type: 'check', label: '手机号', def: true },
        { id: 'rdcEmail', type: 'check', label: '邮箱', def: true },
        { id: 'rdcId', type: 'check', label: '身份证号', def: true },
        { id: 'rdcIp', type: 'check', label: 'IP 地址', def: true },
        { id: 'rdcCard', type: 'check', label: '银行卡号', def: true },
      ],
      run(input, o) {
        if (!input) return { out: '', error: '请输入需要脱敏的文本。', stats: [] };
        const counts = { phone: 0, email: 0, id: 0, ip: 0, card: 0 };
        let s = input;
        const mask = o.rdcMode === 'mask';
        if (o.rdcEmail) {
          s = s.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, (m) => {
            counts.email++;
            if (!mask) return '[邮箱]';
            const at = m.indexOf('@'); const local = m.slice(0, at), domain = m.slice(at);
            return (local[0] || '*') + '***' + domain;
          });
        }
        if (o.rdcId) {
          s = s.replace(/(?<!\d)[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?!\d)/g, (m) => { counts.id++; return mask ? m.slice(0, 6) + '********' + m.slice(-4) : '[身份证号]'; });
        }
        if (o.rdcPhone) {
          s = s.replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, (m) => { counts.phone++; return mask ? m.slice(0, 3) + '****' + m.slice(-4) : '[手机号]'; });
        }
        if (o.rdcIp) {
          s = s.replace(/(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])/g, (m) => {
            if (m.split('.').some((x) => Number(x) > 255)) return m;
            counts.ip++; if (!mask) return '[IP地址]';
            const p = m.split('.'); return `${p[0]}.${p[1]}.*.*`;
          });
        }
        if (o.rdcCard) {
          s = s.replace(/(?<!\d)(?:\d[ -]?){15,18}\d(?!\d)/g, (m) => {
            const digits = m.replace(/\D/g, '');
            if (digits.length < 16 || digits.length > 19) return m;
            counts.card++; if (!mask) return '[银行卡号]';
            return digits.slice(0, 4) + ' **** **** ' + digits.slice(-4);
          });
        }
        const total = counts.phone + counts.email + counts.id + counts.ip + counts.card;
        return {
          out: s,
          inMeta: input.length + ' 字符',
          outMeta: s.length + ' 字符',
          stats: [
            ['共脱敏', String(total), '处敏感信息'],
            ['手机 / 邮箱', `${counts.phone} / ${counts.email}`, '处'],
            ['身份证 / 银行卡', `${counts.id} / ${counts.card}`, '处'],
            ['IP 地址', String(counts.ip), '处'],
          ],
          mainStat: 0,
          notice: '脱敏基于正则识别常见格式：中国大陆手机号（1 开头 11 位）、常规邮箱、18 位居民身份证号、IPv4 地址与 16–19 位银行卡号。所有处理都在浏览器本地完成，不会上传文本。正则可能漏掉带特殊分隔或非标准格式的信息，重要场景请人工复核后再发送；部分打码采用保留首尾字符的方式，邮件前缀、证件前 6 位、卡号前 4 位仍可见，需要更强隐私保护时请选择「整体替换为占位符」。',
        };
      },
    });
  };

/* ======================================================================
     v2.7 AI Box enhancements — diff file upload, markdown .md download
     (wraps existing BT.diff / BT.markdown without altering their logic)
     ====================================================================== */
  (function enhanceAiBox() {
    const origDiff = BT.diff;
    if (typeof origDiff === 'function') {
      BT.diff = function (root, ctx) {
        origDiff.call(BT, root, ctx);
        const a = root.querySelector('#dfA'), b = root.querySelector('#dfB'), bar = root.querySelector('.opt-bar');
        if (!a || !b || !bar) return;
        const ACCEPT = '.txt,.md,.markdown,.json,.csv,.tsv,.log,.js,.mjs,.ts,.css,.html,.htm,.xml,.yml,.yaml,.ini,.conf,.py,.java,.c,.cpp,.h,.go,.rs,.sql,text/*';
        function makeFileBtn(text, target, fileLabel) {
          const label = document.createElement('label');
          label.className = 'btn btn-secondary btn-sm';
          label.style.cursor = 'pointer';
          label.style.margin = '0';
          const input = document.createElement('input');
          input.type = 'file'; input.id = fileLabel === 'A' ? 'dfAFile' : 'dfBFile'; input.className = 'v27-hidden-file'; input.accept = ACCEPT;
          const span = document.createElement('span');
          span.textContent = text;
          label.appendChild(span); label.appendChild(input);
          input.addEventListener('change', () => {
            const f = input.files && input.files[0];
            if (!f) return;
            if (f.size > 3 * 1024 * 1024) { span.textContent = text; ctx.toast('文件过大（上限 3 MB），请精简后再试'); input.value = ''; return; }
            K.readAsText(f).then((text) => {
              target.value = text;
              target.dispatchEvent(new Event('input', { bubbles: true }));
              span.textContent = text + '：' + f.name + '（' + K.humanSize(f.size) + '）';
              ctx.toast('已载入 ' + f.name + '，正在对比');
            }).catch((err) => {
              span.textContent = text;
              ctx.toast('读取失败：' + (err && err.message ? err.message : '请确认文件为文本格式'));
            }).finally(() => { input.value = ''; });
          });
          return label;
        }
        const btnA = makeFileBtn('上传 A 文件', a, 'A');
        const btnB = makeFileBtn('上传 B 文件', b, 'B');
        bar.insertBefore(btnA, bar.firstChild);
        bar.insertBefore(btnB, btnA.nextSibling);
        const hint = document.createElement('span');
        hint.className = 'v27-note';
        hint.textContent = '支持直接上传 .txt / .md / .json / .csv / 代码等文本文件作为 A / B';
        bar.appendChild(hint);
      };
    }
    const origMd = BT.markdown;
    if (typeof origMd === 'function') {
      BT.markdown = function (root, ctx) {
        origMd.call(BT, root, ctx);
        const input = root.querySelector('#mdIn'), actions = root.querySelector('.panel-actions'), dl = root.querySelector('#mdDownload');
        if (!input || !actions || !dl) return;
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'btn btn-secondary btn-sm'; btn.id = 'mdDownloadMd';
        btn.textContent = '下载 .md 文件';
        btn.addEventListener('click', () => {
          const text = input.value || '';
          const firstLine = text.split(/\r?\n/).map((l) => l.replace(/^#+\s*/, '').trim()).filter(Boolean)[0] || 'document';
          const base = firstLine.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || 'document';
          ctx.download(base + '.md', text, 'text/markdown;charset=utf-8');
          ctx.toast('已开始下载 ' + base + '.md');
        });
        dl.parentNode.insertBefore(btn, dl.nextSibling);
      };
    }
  })();

})();