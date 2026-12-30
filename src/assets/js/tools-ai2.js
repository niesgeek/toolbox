/* AI Box batch 2: prompt, promptlib, diff, freq, read, keywords,
   summary, outline, redact. Own implementation, no external resources. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};
  const R = (slug, fn) => { window.BOX_TOOLS[slug] = fn; };

  /* ---------- shared text helpers ---------- */
  const EN_STOP = new Set(('the of and a an in is it you that he was for on are as with his they i at be this have from or one had by word but not what all were we when your can said there use each which she do how their if will up other about out many then them these so some her would make like him into time has look two more write go see number no way could people my than first water been call who oil its now find long down day did get come made may part over new sound take only little work know place year live me back give most very after thing our just name good sentence man think say great where help through much before line right too mean old any same tell boy follow came want show also around form three small set put end does another large must big even such because turn here why ask went men read need land different home us move try kind hand picture again change off play spell air away animal house point page letter mother answer found study still learn should world high every near add food between own below country plant last school father keep tree never start city earth eye light thought head under story saw left few while along might close something seem next hard open example begin life always those both paper together got group often run am is are was were been being have has had do does did will would shall should can could may might must').split(' '));
  const ZH_STOP = new Set('的了是在和与及或而但如果因为所以虽然然而只是就是也是还有没有可以这个那个这些那些我们你们他们她们它们自己什么怎么为什么哪里谁哪一个一种一些一样已经正在将要会能要想去来上下中里外前后左右大小多少好很非常更最也都就还又再才刚已曾被把让给向从到对为以于之其此该本每各某另其他其它之后之前以上以下以内以外之间当中其中因此于是然后接着同时另外此外不过只是只有只要除非无论不管尽管即使哪怕与其不如宁可与其或者还是而且并且并既又不但不仅而且虽然但是然而可是却偏偏竟然居然果然难怪其实实际上事实上总之总而言之换句话说也就是说例如比如譬如即如如下以上所述综上所述第一第二第三首先其次最后最终总的来说'.split(''));
  // note: ZH_STOP above is char-level; bigram stopwords below
  const ZH_STOP2 = new Set(['的了','了的','是在','和与','因为','所以','如果','但是','然而','只是','就是','也是','还有','没有','可以','这个','那个','这些','那些','我们','你们','他们','她们','它们','自己','什么','怎么','为什么','已经','正在','一个','一种','一些','一样','之后','之前','以上','以下','之间','其中','因此','于是','然后','同时','另外','此外','不过','只有','只要','除非','无论','尽管','即使','或者','还是','而且','并且','不但','不仅','虽然','可是','其实','例如','比如','总之','首先','其次','最后','第一','第二','第三','进行','通过','对于','关于','由于','为了','以及','或者','还是','的话','时候','这样','那样','这里','那里','哪里','谁的','他的','她的','它的','我的','你的','我们的','他们的','什么样','怎么样','为什么','如何','是否','能否','应该','需要','可能','已经','曾经','一直','总是','经常','通常','一般','特别','非常','十分','比较','更加','越来越','已经','正在','将要','即将','马上','立刻','已经']);

  function tokenize(text, zhMode) {
    // returns array of tokens: english words (lowercase) + chinese unigrams/bigrams
    const tokens = [];
    const lower = String(text || '').toLowerCase();
    const en = lower.match(/[a-z][a-z'-]*/g) || [];
    en.forEach((w) => { const t = w.replace(/^[-']+|[-']+$/g, ''); if (t.length > 1) tokens.push(t); });
    const zhRuns = String(text || '').match(/[\u4e00-\u9fff]+/g) || [];
    zhRuns.forEach((run) => {
      if (zhMode === 'uni') {
        for (const ch of run) tokens.push(ch);
      } else {
        for (let i = 0; i + 1 < run.length; i++) tokens.push(run.slice(i, i + 2));
        if (run.length === 1) tokens.push(run);
      }
    });
    return tokens;
  }
  const isStop = (t) => EN_STOP.has(t) || ZH_STOP2.has(t) || (t.length === 1 && ZH_STOP.has(t));

  function splitSentences(text) {
    const parts = String(text || '').replace(/\r\n/g, '\n')
      .split(/(?<=[。！？!?…])\s*|(?<=\.)\s+(?=[A-Z\u4e00-\u9fff])|\n{2,}/)
      .map((s) => s.trim()).filter(Boolean);
    return parts;
  }
  const pct = (n, d) => (d ? (n / d * 100).toFixed(1) + '%' : '0%');

  function barRow(T, label, valueText, ratio) {
    const bar = T.h('div', { style: 'height:10px;border-radius:999px;background:var(--acid,#D4FF33);width:' +
      Math.max(2, Math.min(100, ratio * 100)).toFixed(1) + '%;min-width:6px' });
    const track = T.h('div', { style: 'flex:1;background:rgba(127,127,127,.18);border-radius:999px;overflow:hidden' }, bar);
    return T.h('div', { class: 'row', style: 'gap:12px;align-items:center;padding:5px 0' }, [
      T.h('span', { style: 'min-width:110px;font-weight:600;word-break:break-all', text: label }),
      track,
      T.h('span', { class: 'hint', style: 'min-width:110px;text-align:right', text: valueText }),
    ]);
  }

  const SAMPLE_ARTICLE = '人工智能正在改变我们的工作方式。过去需要数小时完成的文本整理，现在几分钟就能完成。\n\n' +
    '在日常办公中，智能工具可以帮助我们撰写邮件、整理会议纪要、分析数据报表。它不会取代人的判断，但能把重复劳动降到最低。\n\n' +
    '当然，工具越强大，越需要使用者保持清醒。生成的内容需要核对，重要决策仍然要由人来做。把工具当作助手，而不是替代品，这才是长期受益的用法。\n\n' +
    '未来几年，人工智能会进一步融入每个人的工作流。谁能更早学会与它协作，谁就能把时间留给更有创造力的事情。';

  /* ================= prompt 提示词工坊 ================= */
  R('prompt', function (root, T) {
    const role = T.input('text', '例如：资深产品经理 / 小学语文老师 / Python 专家');
    const task = T.textarea('你希望 AI 完成什么？一句话说清目标', 3);
    const background = T.textarea('背景信息：受众、场景、已有材料、限制条件…', 3);
    const requirements = T.textarea('具体要求，每行一条：\n语气正式\n不超过 300 字\n给出 3 个方案', 4);
    const format = T.input('text', '例如：Markdown 表格 / 分点列表 / JSON / 一段话');
    const example = T.textarea('可选：给一个输入→输出的示例，AI 会照着学', 3);
    const out = T.textarea('拼好的提示词会出现在这里', 14);
    out.readOnly = true;
    const meta = T.h('span', { class: 'hint' });
    let style = 'structured';
    const styleSeg = T.seg(
      [['structured', '结构化'], ['concise', '简洁指令'], ['roleplay', '角色扮演'], ['cot', '思维链引导']],
      'structured', (v) => { style = v; build(); });

    function build() {
      const v = {
        role: role.value.trim(), task: task.value.trim(), bg: background.value.trim(),
        req: requirements.value.trim(), fmt: format.value.trim(), ex: example.value.trim(),
      };
      const reqLines = v.req ? v.req.split('\n').map((s) => s.trim()).filter(Boolean) : [];
      let text = '';
      if (style === 'concise') {
        const parts = [];
        if (v.role) parts.push('你是一名' + v.role + '。');
        if (v.task) parts.push(v.task.endsWith('。') ? v.task : v.task + '。');
        if (v.bg) parts.push('背景：' + v.bg);
        if (reqLines.length) parts.push('要求：' + reqLines.join('；') + '。');
        if (v.fmt) parts.push('输出格式：' + v.fmt + '。');
        if (v.ex) parts.push('示例：\n' + v.ex);
        text = parts.join('\n');
      } else if (style === 'roleplay') {
        const parts = [];
        parts.push('请你扮演' + (v.role || '一位经验丰富的专家') + '，全程保持这个身份和语气回答。');
        if (v.bg) parts.push('【场景】\n' + v.bg);
        if (v.task) parts.push('【你的任务】\n' + v.task);
        if (reqLines.length) parts.push('【必须遵守】\n' + reqLines.map((r, i) => (i + 1) + '. ' + r).join('\n'));
        if (v.fmt) parts.push('【回答形式】\n' + v.fmt);
        if (v.ex) parts.push('【参考示例】\n' + v.ex);
        parts.push('如果信息不足，先向我提问，不要自行编造。');
        text = parts.join('\n\n');
      } else if (style === 'cot') {
        const parts = [];
        if (v.role) parts.push('你是一名' + v.role + '。');
        if (v.bg) parts.push('## 背景\n' + v.bg);
        if (v.task) parts.push('## 任务\n' + v.task);
        parts.push('## 思考方式\n请一步一步思考：先拆解问题，再逐项分析，最后给出结论。思考过程用「推理：」开头，结论用「结论：」开头。');
        if (reqLines.length) parts.push('## 要求\n' + reqLines.map((r) => '- ' + r).join('\n'));
        if (v.fmt) parts.push('## 输出格式\n' + v.fmt);
        if (v.ex) parts.push('## 示例\n' + v.ex);
        text = parts.join('\n\n');
      } else {
        const parts = [];
        if (v.role) parts.push('# 角色\n你是一名' + v.role + '。');
        if (v.task) parts.push('# 任务\n' + v.task);
        if (v.bg) parts.push('# 背景\n' + v.bg);
        if (reqLines.length) parts.push('# 要求\n' + reqLines.map((r) => '- ' + r).join('\n'));
        if (v.fmt) parts.push('# 输出格式\n' + v.fmt);
        if (v.ex) parts.push('# 示例\n' + v.ex);
        text = parts.join('\n\n');
      }
      out.value = text;
      meta.textContent = text ? '共 ' + text.length + ' 字' : '填左侧任意一项即可生成';
    }
    const fillExample = () => {
      role.value = '资深新媒体编辑';
      task.value = '为一款保温杯写 5 条小红书种草标题';
      background.value = '产品主打 24 小时保温、316 不锈钢、奶油色外观；目标用户是 25-35 岁上班族女性';
      requirements.value = '每条不超过 20 字\n带 1 个 emoji\n突出通勤场景\n不要夸张营销词';
      format.value = '编号列表，每条标题后附一句推荐理由';
      example.value = '';
      build();
    };
    const clearAll = () => {
      [role, task, background, requirements, format, example].forEach((el) => { el.value = ''; });
      build();
    };
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        styleSeg,
        T.btn('填入示例', 'btn-ghost btn-sm', fillExample),
        T.btn('清空', 'btn-ghost btn-sm', clearAll),
        T.copyBtn(() => out.value, '复制提示词'),
      ]),
      meta,
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane stack' }, [
        T.field('角色', role, '让 AI 以什么身份回答'),
        T.field('任务', task),
        T.field('背景', background),
        T.field('要求（每行一条）', requirements),
        T.field('输出格式', format),
        T.field('示例（可选）', example),
      ]),
      T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: '生成的提示词' }),
        out,
        T.h('p', { class: 'hint', text: '四种风格可切换对比：结构化适合复杂任务，简洁指令适合快速提问，角色扮演适合对话场景，思维链引导适合推理类问题。' }),
      ]),
    ]));
    T.onInput([role, task, background, requirements, format, example], build);
    fillExample();
  });

  /* ================= promptlib 提示词模板库 ================= */
  const TEMPLATES = [
    // 写作
    { cat: '写作', title: '文章润色', desc: '改顺句子、提升表达，保留原意', body: '请润色下面这段文字，要求：{风格}，保留原意，不要增删关键信息。润色后请简要说明改了哪里。\n\n原文：\n{原文}' },
    { cat: '写作', title: '标题生成', desc: '为文章/视频起多个标题', body: '为下面内容起 {数量} 个标题，要求吸引人但不标题党，风格偏{风格}。每个标题附一句推荐理由。\n\n内容主题：{主题}' },
    { cat: '写作', title: '小红书文案', desc: '种草笔记结构化生成', body: '你是一名小红书博主。为{产品}写一篇种草笔记：开头抓痛点，中间讲 3 个真实使用感受，结尾引导互动。目标人群是{人群}，全文带适量 emoji，300 字左右。' },
    { cat: '写作', title: '故事续写', desc: '按设定续写小说片段', body: '请续写下面的故事，保持人物性格和叙事风格一致，续写约 {字数} 字，在结尾留一个悬念。\n\n已有情节：\n{情节}' },
    { cat: '写作', title: '演讲稿', desc: '按场合与时长生成演讲稿', body: '帮我写一篇演讲稿，场合是{场合}，听众是{听众}，时长约 {分钟} 分钟。结构：开场抓注意力、三个要点、结尾升华。语气{语气}。' },
    // 编程
    { cat: '编程', title: '代码解释', desc: '逐段讲解代码在做什么', body: '请解释下面这段 {语言} 代码：先用一句话概括功能，再逐段说明逻辑，最后指出潜在问题和可优化点。\n\n```\n{代码}\n```' },
    { cat: '编程', title: 'Bug 排查', desc: '根据报错定位问题', body: '我的 {语言} 程序报错了。报错信息：\n{报错}\n\n相关代码：\n```\n{代码}\n```\n\n请分析最可能的原因，给出修复代码，并说明如何避免再次发生。' },
    { cat: '编程', title: '写单元测试', desc: '为函数生成测试用例', body: '为下面的 {语言} 函数写单元测试，覆盖正常输入、边界值和异常输入，使用 {框架}。\n\n```\n{代码}\n```' },
    { cat: '编程', title: 'SQL 生成', desc: '自然语言转 SQL', body: '已知表结构：\n{表结构}\n\n请写一条 {数据库} SQL 实现：{需求}。只输出 SQL 和一句简短说明，注意性能。' },
    { cat: '编程', title: '正则表达式', desc: '按需求生成并解释正则', body: '帮我写一个正则表达式，匹配：{需求}。请给出表达式、逐段解释，并提供 3 个匹配和 2 个不匹配的例子。' },
    { cat: '编程', title: '代码重构建议', desc: '指出坏味道并给出改法', body: '请评审下面这段 {语言} 代码，从可读性、性能、健壮性三个角度指出问题，并给出重构后的代码。\n\n```\n{代码}\n```' },
    // 办公
    { cat: '办公', title: '会议纪要整理', desc: '把流水账整理成纪要', body: '把下面的会议记录整理成正式纪要，包含：会议主题、参会人、讨论要点、决议事项、待办（负责人+截止时间）。\n\n记录：\n{记录}' },
    { cat: '办公', title: '工作周报', desc: '流水账变结构化周报', body: '根据下面的工作流水账，写一份周报：本周完成、进行中、下周计划、风险与求助。用数据说话，语气专业简洁。\n\n流水账：\n{流水账}' },
    { cat: '办公', title: '商务邮件', desc: '按目的生成得体邮件', body: '帮我写一封商务邮件。收件人是{收件人}，目的是{目的}，关键信息：{要点}。语气礼貌专业，附邮件主题。' },
    { cat: '办公', title: 'PPT 大纲', desc: '生成演示文稿结构', body: '为主题「{主题}」设计一份 PPT 大纲，听众是{听众}，时长 {分钟} 分钟。逐页给出标题、核心观点和配图建议。' },
    { cat: '办公', title: '数据分析解读', desc: '解读一组数据背后的含义', body: '下面是一组{数据说明}数据：\n{数据}\n\n请分析趋势、异常点和可能原因，并给出 3 条可执行建议。' },
    // 学习
    { cat: '学习', title: '概念讲解', desc: '用通俗比喻讲清概念', body: '请用通俗易懂的方式解释「{概念}」：先给一句话定义，再用一个生活中的比喻说明，最后举一个实际例子。假设我是{水平}。' },
    { cat: '学习', title: '苏格拉底提问', desc: '用提问引导思考', body: '你是一位苏格拉底式导师。我想搞懂{主题}，请不要直接给答案，而是每次问我一个问题，根据我的回答逐步引导，直到我自己得出结论。先问第一个问题。' },
    { cat: '学习', title: '学习计划', desc: '按目标和时间排计划', body: '我想在 {周数} 周内学会{技能}，每天能投入 {小时} 小时，目前水平是{水平}。请制定周计划，包含学习资源类型、练习任务和检验方式。' },
    { cat: '学习', title: '出练习题', desc: '按知识点出题附答案', body: '围绕「{知识点}」出 {数量} 道练习题，难度{难度}，题型包含选择和简答。题目和答案分开列，答案附解析。' },
    { cat: '学习', title: '英文改错', desc: '批改英文并讲解', body: '请批改下面这段英文：标出语法和用词问题，给出修改后版本，并逐条解释错误原因。\n\n{英文}' },
    // 营销
    { cat: '营销', title: '产品卖点提炼', desc: '把功能翻译成用户收益', body: '产品是{产品}，功能特点：{特点}。目标用户是{人群}。请提炼 5 条卖点，每条用「功能→用户收益」的句式，并给一句广告语。' },
    { cat: '营销', title: '竞品分析框架', desc: '结构化对比竞品', body: '帮我做竞品分析：我们的产品是{产品}，竞品有{竞品}。从定位、功能、价格、渠道、口碑五个维度对比，最后给出差异化机会。已知信息不足处请标注「待调研」。' },
    { cat: '营销', title: '短视频脚本', desc: '口播脚本分镜', body: '为{产品或主题}写一条 {秒数} 秒短视频口播脚本：前 3 秒钩子、中间干货或演示、结尾行动号召。逐句给出画面建议。' },
    { cat: '营销', title: '用户画像', desc: '生成目标用户画像', body: '为{产品}生成 3 个典型用户画像：年龄职业、生活场景、核心痛点、购买动机、触媒习惯。每个画像起一个名字。' },
    // 生活
    { cat: '生活', title: '旅行行程规划', desc: '按天排旅行路线', body: '帮我规划 {天数} 天的{目的地}旅行，预算约 {预算}，偏好{偏好}，同行人是{同行人}。按天给出路线、交通方式、吃饭建议和避坑提示。' },
    { cat: '生活', title: '菜谱生成', desc: '用现有食材凑一餐', body: '我冰箱里有：{食材}。请设计 {人数} 人份的一餐（{菜数} 道菜），给出每道菜的做法步骤和总耗时，口味偏{口味}。' },
    { cat: '生活', title: '健身计划', desc: '按条件排一周训练', body: '我是{性别年龄}，目标是{目标}，每周能练 {天数} 天，器械条件：{器械}。请排一周训练计划，含动作、组数、次数和注意事项。' },
    { cat: '生活', title: '礼物推荐', desc: '按对象和预算推荐礼物', body: '要给{对象}送礼物，场合是{场合}，预算 {预算}，对方喜欢{喜好}。推荐 5 个礼物并说明理由和挑选要点。' },
  ];

  R('promptlib', function (root, T) {
    const cats = ['全部'].concat(Array.from(new Set(TEMPLATES.map((t) => t.cat))));
    const search = T.input('text', '搜索模板：标题、描述或分类…');
    let curCat = '全部';
    const listWrap = T.h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px' });
    const detail = T.h('div', { class: 'stack' });
    const count = T.h('span', { class: 'hint' });
    let selected = null;
    const varInputs = {};

    function renderList() {
      const q = search.value.trim().toLowerCase();
      const items = TEMPLATES.filter((t) =>
        (curCat === '全部' || t.cat === curCat) &&
        (!q || (t.title + t.desc + t.cat).toLowerCase().includes(q)));
      count.textContent = '共 ' + items.length + ' 个模板';
      listWrap.innerHTML = '';
      if (!items.length) {
        listWrap.appendChild(T.h('p', { class: 'hint', text: '没有匹配的模板，换个关键词试试。' }));
        return;
      }
      items.forEach((t) => {
        const card = T.h('button', {
          type: 'button',
          style: 'text-align:left;border:1px solid var(--line,#ddd);border-radius:14px;padding:14px 16px;background:var(--paper,#fff);cursor:pointer' +
            (selected === t ? ';outline:2px solid var(--ink,#111)' : ''),
          onclick: () => { selected = t; renderList(); renderDetail(); },
        }, [
          T.h('span', { class: 'chip', text: t.cat }),
          T.h('div', { style: 'font-weight:700;margin:8px 0 4px', text: t.title }),
          T.h('div', { class: 'hint', text: t.desc }),
        ]);
        listWrap.appendChild(card);
      });
    }

    function renderDetail() {
      detail.innerHTML = '';
      if (!selected) {
        detail.appendChild(T.h('p', { class: 'hint', text: '点上方任意模板，在这里填变量并复制。' }));
        return;
      }
      const vars = Array.from(new Set(
        (selected.body.match(/\{[^{}]+\}/g) || []).map((s) => s.slice(1, -1))));
      const preview = T.textarea('', 10);
      preview.readOnly = true;
      const update = () => {
        preview.value = selected.body.replace(/\{([^{}]+)\}/g, (m, name) => {
          const v = varInputs[name] && varInputs[name].value.trim();
          return v || m;
        });
      };
      Object.keys(varInputs).forEach((k) => delete varInputs[k]);
      const fields = vars.map((name) => {
        const long = /原文|代码|记录|流水账|数据|情节|英文|报错|表结构/.test(name);
        const ctl = long ? T.textarea('填写' + name + '…', 4) : T.input('text', '填写' + name + '…');
        varInputs[name] = ctl;
        return T.field(name, ctl);
      });
      detail.appendChild(T.h('div', { class: 'pane-label', text: selected.cat + ' · ' + selected.title }));
      if (fields.length) {
        detail.appendChild(T.h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px' }, fields));
      }
      detail.appendChild(preview);
      detail.appendChild(T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => preview.value, '复制填好的提示词'),
        T.h('span', { class: 'hint', text: '未填的变量会保留 {变量} 占位，方便复制后手动替换。' }),
      ]));
      T.onInput(Object.values(varInputs), update);
      update();
    }

    const catSeg = T.seg(cats.map((c) => [c, c]), '全部', (v) => { curCat = v; renderList(); });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [catSeg]), count,
    ]));
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.field('搜索', search),
      listWrap,
      T.h('hr', { style: 'border:none;border-top:1px solid var(--line,#ddd);width:100%' }),
      detail,
    ]));
    T.onInput([search], renderList);
    selected = TEMPLATES[0];
    renderList();
    renderDetail();
  });
  /* ================= diff 文本对比 ================= */
  R('diff', function (root, T) {
    const aIn = T.textarea('原文（A）…', 12);
    const bIn = T.textarea('新文（B）…', 12);
    const ignoreWs = T.checkbox('忽略行首行尾空白', false);
    const ignoreBlank = T.checkbox('忽略空行', false);
    const stats = T.h('div');
    const out = T.h('div', {
      class: 'result',
      style: 'font-family:var(--font-mono,monospace);font-size:13.5px;line-height:1.7;white-space:pre-wrap;word-break:break-word;max-height:560px;overflow:auto',
    });
    const err = T.errorBox();
    let plainDiff = '';

    function linesOf(text) {
      let lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
      if (lines.length && lines[lines.length - 1] === '') lines.pop();
      if (ignoreBlank.box.checked) lines = lines.filter((l) => l.trim() !== '');
      return lines;
    }
    const norm = (l) => (ignoreWs.box.checked ? l.trim() : l);

    function run() {
      err.clear();
      const A = linesOf(aIn.value), B = linesOf(bIn.value);
      if (!A.length && !B.length) {
        stats.innerHTML = '';
        out.innerHTML = '<span class="result-empty">两边都输入文本后，这里逐行对比</span>';
        plainDiff = '';
        return;
      }
      if (A.length > 2000 || B.length > 2000) {
        err.show('文本太长（单边超过 2000 行），请分段对比。');
        return;
      }
      // LCS DP
      const n = A.length, m = B.length;
      const dp = new Uint32Array((n + 1) * (m + 1));
      const at = (i, j) => dp[i * (m + 1) + j];
      for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
          dp[i * (m + 1) + j] = norm(A[i]) === norm(B[j])
            ? at(i + 1, j + 1) + 1
            : Math.max(at(i + 1, j), at(i, j + 1));
        }
      }
      const ops = [];
      let i = 0, j = 0;
      while (i < n && j < m) {
        if (norm(A[i]) === norm(B[j])) { ops.push([' ', A[i]]); i++; j++; }
        else if (at(i + 1, j) >= at(i, j + 1)) { ops.push(['-', A[i]]); i++; }
        else { ops.push(['+', B[j]]); j++; }
      }
      while (i < n) ops.push(['-', A[i++]]);
      while (j < m) ops.push(['+', B[j++]]);
      const added = ops.filter((o) => o[0] === '+').length;
      const removed = ops.filter((o) => o[0] === '-').length;
      const same = ops.length - added - removed;
      stats.innerHTML = '';
      stats.appendChild(T.statGrid([
        ['+' + added, '新增行'], ['-' + removed, '删除行'], [same, '相同行'],
        [pct(same, Math.max(n, m)), '相似度'],
      ]));
      plainDiff = ops.map((o) => o[0] + ' ' + o[1]).join('\n');
      out.innerHTML = ops.map(([sign, line]) => {
        const bg = sign === '+' ? 'background:rgba(46,160,67,.16)'
          : sign === '-' ? 'background:rgba(248,81,73,.16)' : '';
        const color = sign === '+' ? 'color:#1a7f37' : sign === '-' ? 'color:#cf222e' : 'color:var(--muted,#666)';
        return '<div style="' + bg + ';padding:1px 8px;border-radius:4px">' +
          '<span style="' + color + ';font-weight:700">' + sign + '</span> ' +
          T.esc(line === '' ? ' ' : line) + '</div>';
      }).join('');
    }
    const fillExample = () => {
      aIn.value = '会议纪要\n时间：周一上午十点\n参会：张三、李四\n议题：新版上线计划\n结论：周五发布';
      bIn.value = '会议纪要\n时间：周一上午十点半\n参会：张三、李四、王五\n议题：新版上线计划\n结论：周五发布\n备注：提前通知客服';
      run();
    };
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        ignoreWs, ignoreBlank,
        T.btn('填入示例', 'btn-ghost btn-sm', fillExample),
        T.btn('交换 A/B', 'btn-ghost btn-sm', () => {
          const t = aIn.value; aIn.value = bIn.value; bIn.value = t; run();
        }),
        T.copyBtn(() => plainDiff, '复制 Diff'),
      ]),
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '原文 A' }), aIn]),
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '新文 B' }), bIn]),
    ]));
    root.appendChild(T.h('div', { class: 'stack', style: 'margin-top:16px' }, [stats, out, err.el]));
    T.onInput([aIn, bIn, ignoreWs, ignoreBlank], run);
    fillExample();
  });

  /* ================= freq 词频统计 ================= */
  R('freq', function (root, T) {
    const inp = T.textarea('粘贴要统计的文本（中英文均可）…', 10);
    const stopChk = T.checkbox('过滤停用词', true);
    let zhMode = 'bi';
    const modeSeg = T.seg([['bi', '中文双字词'], ['uni', '中文单字']], 'bi', (v) => { zhMode = v; run(); });
    const stats = T.h('div');
    const tableWrap = T.h('div');
    let copyText = '';

    function run() {
      const text = inp.value;
      const tokens = tokenize(text, zhMode);
      const kept = stopChk.box.checked ? tokens.filter((t) => !isStop(t)) : tokens;
      const freq = new Map();
      kept.forEach((t) => freq.set(t, (freq.get(t) || 0) + 1));
      const sorted = Array.from(freq.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      const top = sorted.slice(0, 50);
      stats.innerHTML = '';
      stats.appendChild(T.statGrid([
        [tokens.length, '总词数'], [freq.size, '不重复词'],
        [sorted.length ? sorted[0][0] : '—', '最高频词'],
        [sorted.length ? pct(sorted[0][1], kept.length) : '0%', '最高频密度'],
      ]));
      copyText = top.map(([w, c]) => w + '\t' + c + '\t' + pct(c, kept.length)).join('\n');
      tableWrap.innerHTML = '';
      if (!top.length) {
        tableWrap.appendChild(T.h('p', { class: 'hint', text: '输入文本后显示 Top 50 高频词。' }));
        return;
      }
      const max = top[0][1];
      top.forEach(([w, c], idx) => {
        tableWrap.appendChild(barRow(T, (idx + 1) + '. ' + w,
          c + ' 次 · ' + pct(c, kept.length), c / max));
      });
    }
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        modeSeg, stopChk,
        T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = SAMPLE_ARTICLE; run(); }),
        T.copyBtn(() => copyText, '复制词频表'),
      ]),
    ]));
    root.appendChild(T.h('div', { class: 'stack' }, [inp, stats, tableWrap]));
    T.onInput([inp, stopChk], run);
    inp.value = SAMPLE_ARTICLE;
    run();
  });

  /* ================= read 可读性分析 ================= */
  R('read', function (root, T) {
    const inp = T.textarea('粘贴文章，评估易读性…', 12);
    const stats = T.h('div');
    const detail = T.h('div', { class: 'stack' });

    function syllables(word) {
      const w = word.toLowerCase().replace(/[^a-z]/g, '');
      if (!w) return 0;
      if (w.length <= 3) return 1;
      const groups = w.replace(/e$/, '').match(/[aeiouy]+/g);
      return Math.max(1, groups ? groups.length : 1);
    }
    function run() {
      const text = inp.value.trim();
      stats.innerHTML = ''; detail.innerHTML = '';
      if (!text) {
        detail.appendChild(T.h('p', { class: 'hint', text: '输入文章后显示句长分布与易读性评级。' }));
        return;
      }
      const paras = text.split(/\n\s*\n|\n/).map((s) => s.trim()).filter(Boolean);
      const sentences = splitSentences(text);
      const chars = text.replace(/\s/g, '').length;
      const zhChars = (text.match(/[\u4e00-\u9fff]/g) || []).length;
      const enWords = text.match(/[A-Za-z][A-Za-z'-]*/g) || [];
      const sentLens = sentences.map((s) => s.replace(/\s/g, '').length);
      const avgSent = sentLens.length ? sentLens.reduce((a, b) => a + b, 0) / sentLens.length : 0;
      const longRatio = sentLens.length
        ? sentLens.filter((l) => l > 50).length / sentLens.length : 0;
      const avgPara = paras.length ? chars / paras.length : 0;

      let flesch = null;
      if (enWords.length >= 20 && sentences.length) {
        const syl = enWords.reduce((a, w) => a + syllables(w), 0);
        flesch = 206.835 - 1.015 * (enWords.length / sentences.length) -
          84.6 * (syl / enWords.length);
        flesch = Math.max(0, Math.min(100, flesch));
      }
      // grade: mainly zh sentence length, flesch if english-heavy
      let grade, advice;
      if (flesch != null && enWords.length > zhChars) {
        if (flesch >= 70) { grade = '容易'; advice = '英文部分通俗易懂，适合大众读者。'; }
        else if (flesch >= 50) { grade = '中等'; advice = '英文部分需要一定阅读能力，可拆分长句降低难度。'; }
        else { grade = '较难'; advice = '英文句子偏长、用词偏复杂，建议拆句并换常用词。'; }
      } else if (avgSent <= 25) { grade = '容易'; advice = '句子短而清晰，读起来轻松。'; }
      else if (avgSent <= 40) { grade = '适中'; advice = '句长适中，适合一般读者；注意控制超长句比例。'; }
      else if (avgSent <= 60) { grade = '偏难'; advice = '平均句长偏长，建议把长句拆成两句，多用短句和分段。'; }
      else { grade = '很难'; advice = '句子过长、信息密度高，建议大幅拆句、分段，并删减修饰成分。'; }

      stats.appendChild(T.statGrid([
        [grade, '易读性评级'],
        [avgSent.toFixed(1) + ' 字', '平均句长'],
        [sentences.length, '句子数'],
        [paras.length, '段落数'],
        [pct(longRatio * 100, 100), '长句占比（>50字）'],
        [flesch != null ? flesch.toFixed(0) : '—', 'Flesch 分数（英文）'],
      ]));
      const buckets = [
        ['≤15 字', sentLens.filter((l) => l <= 15).length],
        ['16–30 字', sentLens.filter((l) => l > 15 && l <= 30).length],
        ['31–50 字', sentLens.filter((l) => l > 30 && l <= 50).length],
        ['51–80 字', sentLens.filter((l) => l > 50 && l <= 80).length],
        ['>80 字', sentLens.filter((l) => l > 80).length],
      ];
      const maxB = Math.max(1, ...buckets.map((b) => b[1]));
      detail.appendChild(T.h('div', { class: 'pane-label', text: '句长分布' }));
      buckets.forEach(([label, c]) => {
        detail.appendChild(barRow(T, label, c + ' 句 · ' + pct(c, sentences.length), c / maxB));
      });
      detail.appendChild(T.kvTable([
        ['总字数（不含空白）', chars],
        ['汉字 / 英文单词', zhChars + ' / ' + enWords.length],
        ['平均段长', avgPara.toFixed(0) + ' 字'],
        ['最长句', (sentLens.length ? Math.max(...sentLens) : 0) + ' 字'],
        ['建议', advice],
      ]));
    }
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = SAMPLE_ARTICLE; run(); }),
        T.btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; run(); }),
      ]),
    ]));
    root.appendChild(T.h('div', { class: 'stack' }, [inp, stats, detail]));
    T.onInput([inp], run);
    inp.value = SAMPLE_ARTICLE;
    run();
  });

  /* ================= keywords 关键词提取 ================= */
  R('keywords', function (root, T) {
    const inp = T.textarea('粘贴文章，提取关键词…', 12);
    const topSel = T.select([[10, 'Top 10'], [20, 'Top 20'], [30, 'Top 30']], 20);
    const wrap = T.h('div');
    let copyText = '';

    function run() {
      const text = inp.value;
      const tokens = tokenize(text, 'bi').filter((t) => !isStop(t));
      wrap.innerHTML = '';
      if (!tokens.length) {
        wrap.appendChild(T.h('p', { class: 'hint', text: '输入文本后按词频与位置权重提取关键词。' }));
        copyText = '';
        return;
      }
      const freq = new Map(), firstPos = new Map();
      tokens.forEach((t, i) => {
        freq.set(t, (freq.get(t) || 0) + 1);
        if (!firstPos.has(t)) firstPos.set(t, i);
      });
      const firstLine = (text.split('\n').find((l) => l.trim()) || '').toLowerCase();
      const maxFreq = Math.max(...freq.values());
      const scored = Array.from(freq.entries()).map(([w, c]) => {
        const freqScore = c / maxFreq;
        const posScore = 1 - firstPos.get(w) / Math.max(1, tokens.length);
        const titleBonus = firstLine.includes(w) ? 0.25 : 0;
        const lenBonus = w.length >= 4 ? 0.08 : 0;
        const weight = freqScore * 0.65 + posScore * 0.2 + titleBonus + lenBonus;
        return { w, c, weight };
      }).sort((a, b) => b.weight - a.weight || b.c - a.c)
        .slice(0, Number(topSel.value));
      const maxW = scored.length ? scored[0].weight : 1;
      copyText = scored.map((s) => s.w).join('、');
      wrap.appendChild(T.h('div', { class: 'row wrap', style: 'margin-bottom:12px' },
        scored.slice(0, 8).map((s) => T.h('span', { class: 'chip', text: s.w }))));
      scored.forEach((s, i) => {
        wrap.appendChild(barRow(T, (i + 1) + '. ' + s.w,
          '权重 ' + s.weight.toFixed(2) + ' · ' + s.c + ' 次', s.weight / maxW));
      });
    }
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.field('数量', topSel),
        T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = SAMPLE_ARTICLE; run(); }),
        T.copyBtn(() => copyText, '复制关键词'),
      ]),
    ]));
    root.appendChild(T.h('div', { class: 'stack' }, [inp, wrap]));
    T.onInput([inp, topSel], run);
    inp.value = SAMPLE_ARTICLE;
    run();
  });

  /* ================= summary 文本摘要 ================= */
  R('summary', function (root, T) {
    const inp = T.textarea('粘贴长文，自动抽取要点句…', 12);
    const countInput = T.input('number', '句数', 3);
    countInput.min = 1; countInput.max = 10; countInput.style.width = '90px';
    const out = T.resultBox('摘要会出现在这里');
    const meta = T.h('span', { class: 'hint' });
    let summaryText = '';

    function run() {
      const sentences = splitSentences(inp.value);
      if (!sentences.length) {
        out.clear(); summaryText = ''; meta.textContent = '';
        return;
      }
      const want = Math.max(1, Math.min(10, Number(countInput.value) || 3));
      const tokens = tokenize(inp.value, 'bi').filter((t) => !isStop(t));
      const freq = new Map();
      tokens.forEach((t) => freq.set(t, (freq.get(t) || 0) + 1));
      const scored = sentences.map((s, idx) => {
        const st = tokenize(s, 'bi').filter((t) => !isStop(t));
        const kwScore = st.length
          ? st.reduce((a, t) => a + (freq.get(t) || 0), 0) / Math.sqrt(st.length) : 0;
        const posBonus = idx === 0 ? 1.6 : idx === sentences.length - 1 ? 1.2
          : idx < 3 ? 1.15 : 1;
        const lenChars = s.replace(/\s/g, '').length;
        const lenFactor = lenChars < 8 ? 0.4 : lenChars > 120 ? 0.7 : 1;
        return { s, idx, score: kwScore * posBonus * lenFactor };
      });
      const picked = scored.slice().sort((a, b) => b.score - a.score)
        .slice(0, Math.min(want, sentences.length))
        .sort((a, b) => a.idx - b.idx);
      summaryText = picked.map((p) => p.s).join('');
      out.set(summaryText);
      meta.textContent = '原文 ' + sentences.length + ' 句 → 摘要 ' + picked.length +
        ' 句，压缩率 ' + pct(summaryText.length, inp.value.replace(/\s/g, '').length);
    }
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.field('摘要句数', countInput),
        T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = SAMPLE_ARTICLE; run(); }),
        T.copyBtn(() => summaryText, '复制摘要'),
      ]),
      meta,
    ]));
    root.appendChild(T.h('div', { class: 'stack' }, [
      inp,
      T.h('div', { class: 'pane-label', text: '抽取式摘要（按原文顺序）' }),
      out.el,
      T.h('p', { class: 'hint', text: '按关键词频次、句子位置与长度加权选句，不改写原文；长文效果更好。' }),
    ]));
    T.onInput([inp, countInput], run);
    inp.value = SAMPLE_ARTICLE;
    run();
  });
  /* ================= outline Markdown 大纲提取 ================= */
  R('outline', function (root, T) {
    const SAMPLE = '# 产品发布计划\n\n## 背景与目标\n### 市场现状\n### 用户需求\n\n## 方案设计\n### 核心功能\n#### 功能细节\n### 技术选型\n\n```markdown\n# 代码块里的标题会被忽略\n```\n\n## 上线安排\n### 灰度策略\n### 风险预案\n\n## 附录';
    const inp = T.textarea('粘贴 Markdown 文本…', 14);
    const outlineOut = T.textarea('缩进大纲…', 14);
    outlineOut.readOnly = true;
    const tocOut = T.textarea('目录清单（带锚点链接）…', 14);
    tocOut.readOnly = true;
    const stats = T.h('div');

    function slugifyTitle(s) {
      return s.toLowerCase().trim()
        .replace(/[^\w\u4e00-\u9fff -]/g, '')
        .replace(/\s+/g, '-');
    }
    function run() {
      const lines = String(inp.value || '').split('\n');
      const heads = [];
      let inFence = false;
      lines.forEach((line) => {
        if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; return; }
        if (inFence) return;
        const m = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
        if (m) heads.push({ level: m[1].length, title: m[2].replace(/[*_`]/g, '').trim() });
      });
      if (!heads.length) {
        outlineOut.value = '';
        tocOut.value = '';
        stats.innerHTML = '';
        stats.appendChild(T.h('p', { class: 'hint', text: '未找到标题（# 开头的行）。粘贴带标题层级的 Markdown 试试。' }));
        return;
      }
      const minLevel = Math.min(...heads.map((h) => h.level));
      outlineOut.value = heads.map((h) =>
        '  '.repeat(h.level - minLevel) + '- ' + h.title).join('\n');
      const seen = {};
      tocOut.value = heads.map((h) => {
        let slug = slugifyTitle(h.title);
        if (seen[slug] != null) { seen[slug]++; slug = slug + '-' + seen[slug]; }
        else seen[slug] = 0;
        return '  '.repeat(h.level - minLevel) + '- [' + h.title + '](#' + slug + ')';
      }).join('\n');
      const byLevel = {};
      heads.forEach((h) => { byLevel[h.level] = (byLevel[h.level] || 0) + 1; });
      stats.innerHTML = '';
      stats.appendChild(T.statGrid(
        [[heads.length, '标题总数']].concat(
          Object.keys(byLevel).sort().map((l) => [byLevel[l], 'H' + l + ' 标题']))));
    }
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = SAMPLE; run(); }),
        T.copyBtn(() => outlineOut.value, '复制大纲'),
        T.copyBtn(() => tocOut.value, '复制目录'),
        T.btn('下载大纲 .md', 'btn-ghost btn-sm', () => {
          if (outlineOut.value) T.download('outline.md', outlineOut.value, 'text/markdown;charset=utf-8');
          else T.toast('没有可下载的大纲');
        }),
      ]),
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: 'Markdown 输入' }), inp]),
      T.h('div', { class: 'pane stack' }, [
        T.h('div', {}, [T.h('div', { class: 'pane-label', text: '缩进大纲' }), outlineOut]),
        T.h('div', {}, [T.h('div', { class: 'pane-label', text: '目录清单' }), tocOut]),
      ]),
    ]));
    root.appendChild(T.h('div', { style: 'margin-top:16px' }, stats));
    T.onInput([inp], run);
    inp.value = SAMPLE;
    run();
  });

  /* ================= redact 文本隐私脱敏 ================= */
  R('redact', function (root, T) {
    const SAMPLE = '联系人：张三，手机 13812345678，备用电话 139-8765-4321。\n' +
      '邮箱 zhang.san@example.com，公司邮箱 hr@company.cn。\n' +
      '身份证号 110101199003078888，银行卡 6222 0202 0012 3456 789。\n' +
      '服务器 IP 是 192.168.1.100，公网地址 203.0.113.45。';
    const opts = {
      phone: T.checkbox('手机号', true),
      email: T.checkbox('邮箱', true),
      idcard: T.checkbox('身份证', true),
      ip: T.checkbox('IP 地址', true),
      bank: T.checkbox('银行卡', true),
    };
    const meta = T.h('span', { class: 'hint' });
    const maskMid = (s, head, tail) =>
      s.length <= head + tail ? s[0] + '***'
        : s.slice(0, head) + '*'.repeat(Math.min(8, s.length - head - tail)) + s.slice(-tail);

    function transform(text) {
      let count = 0;
      const tally = {};
      const sub = (name, re, fn) => {
        text = text.replace(re, (...args) => {
          count++; tally[name] = (tally[name] || 0) + 1;
          return fn(...args);
        });
      };
      if (opts.idcard.box.checked) {
        // 18 位（末位可为 X）与 15 位身份证
        sub('身份证', /\b\d{17}[\dXx]\b/g, (m) => maskMid(m, 4, 4));
        sub('身份证', /\b\d{15}\b/g, (m) => maskMid(m, 4, 4));
      }
      if (opts.bank.box.checked) {
        // 13–19 位卡号，允许空格/连字符分组（身份证已先处理）
        sub('银行卡', /\b(?:\d[ -]?){12,18}\d\b/g, (m) => {
          const digits = m.replace(/\D/g, '');
          if (digits.length < 13 || digits.length > 19) return m;
          return maskMid(digits, 4, 4);
        });
      }
      if (opts.phone.box.checked) {
        sub('手机号', /(?<!\d)1[3-9]\d(?:[ -]?\d){8}(?!\d)/g, (m) => {
          const d = m.replace(/\D/g, '');
          return d.length === 11 ? maskMid(d, 3, 4) : m;
        });
      }
      if (opts.email.box.checked) {
        sub('邮箱', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, (m) => {
          const at = m.indexOf('@');
          const name = m.slice(0, at), domain = m.slice(at);
          return (name.length <= 2 ? name[0] + '*' : name.slice(0, 2) + '***') + domain;
        });
      }
      if (opts.ip.box.checked) {
        sub('IP', /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
          (m) => m.split('.').slice(0, 2).join('.') + '.*.*');
      }
      meta.textContent = count
        ? '共脱敏 ' + count + ' 处（' +
          Object.entries(tally).map(([k, v]) => k + ' ' + v).join('、') + '）'
        : '未发现需要脱敏的内容';
      return text;
    }
    const io = T.ioTool(root, {
      placeholder: '粘贴包含手机号、邮箱、身份证等信息的文本…',
      outPlaceholder: '脱敏后的文本…',
      inLabel: '原文', outLabel: '脱敏结果',
      example: SAMPLE, prefillExample: true,
      watch: Object.values(opts),
      transform,
    });
    // move option checkboxes + meta into the toolbar area (prepend row)
    const bar = T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, Object.values(opts)),
      meta,
    ]);
    root.insertBefore(bar, root.firstChild);
    io.run();
  });
})();
