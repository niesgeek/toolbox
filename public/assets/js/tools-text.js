/* ==========================================================================
   cfi.ccwu.cc — Text Box v2 additions (sort, dedupe, replace, extract, reverse,
   slugify, lorem, unicode, binary, hextext, rot13, zw)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  /* ---------- 行排序 ---------- */
  BT.sort = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'srt',
      inputLabel: '待排序文本',
      outputLabel: '排序结果',
      placeholder: '每行一条，例如：\nitem-10\nitem-2\nitem-1',
      defaultInput: 'item-10\nitem-2\nitem-1\nApple\nbanana\n橙子\n苹果\n\nitem-20',
      options: [
        { id: 'srtBy', type: 'select', label: '排序方式', def: 'natural', choices: [['default', '字典序（Unicode）'], ['locale', '拼音 / 语言环境'], ['length', '按字符长度'], ['natural', '自然排序（数字感知）'], ['number', '按数值大小']] },
        { id: 'srtOrder', type: 'select', label: '方向', def: 'asc', choices: [['asc', '升序 A → Z'], ['desc', '降序 Z → A']] },
        { id: 'srtCase', type: 'check', label: '忽略大小写', def: true },
        { id: 'srtTrim', type: 'check', label: '去除首尾空白', def: true },
        { id: 'srtEmpty', type: 'check', label: '移除空行', def: true },
      ],
      run(input, o) {
        let lines = input.split(/\r?\n/);
        if (o.srtTrim) lines = lines.map((l) => l.trim());
        if (o.srtEmpty) lines = lines.filter((l) => l.length > 0);
        const before = lines.length;
        const cmp = (a, b) => {
          const x = o.srtCase ? a.toLowerCase() : a, y = o.srtCase ? b.toLowerCase() : b;
          if (o.srtBy === 'length') return Array.from(x).length - Array.from(y).length || x.localeCompare(y);
          if (o.srtBy === 'number') { const nx = parseFloat(a.replace(/[^\d.eE+-]/g, '')), ny = parseFloat(b.replace(/[^\d.eE+-]/g, '')); if (Number.isFinite(nx) && Number.isFinite(ny) && nx !== ny) return nx - ny; return x.localeCompare(y); }
          if (o.srtBy === 'locale') return a.localeCompare(b, 'zh-CN', { numeric: false });
          if (o.srtBy === 'natural') return a.localeCompare(b, 'zh-CN', { numeric: true, sensitivity: o.srtCase ? 'base' : 'variant' });
          return x < y ? -1 : x > y ? 1 : 0;
        };
        lines.sort(o.srtOrder === 'desc' ? (a, b) => -cmp(a, b) : cmp);
        return {
          out: lines.join('\n'),
          inMeta: before + ' 行',
          outMeta: lines.length + ' 行',
          stats: [
            ['输入行数', String(before), '过滤空行后'],
            ['输出行数', String(lines.length), o.srtOrder === 'desc' ? '降序' : '升序'],
            ['排序方式', { default: '字典序', locale: '语言环境', length: '字符长度', natural: '自然排序', number: '数值大小' }[o.srtBy], o.srtBy === 'number' ? '非数字按字典序回退' : '稳定排序'],
            ['首行内容', lines[0] ? lines[0].slice(0, 24) : '—', lines[lines.length - 1] ? '末行：' + lines[lines.length - 1].slice(0, 20) : '无内容'],
          ],
          notice: !lines.length ? '没有可排序的有效行。' : '自然排序适合 item-2 / item-10 这类带数字的编号；数值排序会提取每行中的第一个数字。',
        };
      },
    });
  };

  /* ---------- 去重 ---------- */
  BT.dedupe = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'ddp',
      inputLabel: '原始文本',
      outputLabel: '去重结果',
      placeholder: '每行一条，重复行会被移除',
      defaultInput: 'apple\nbanana\nApple\norange\nbanana\n  apple  \npear\norange\nApple\nkiwi',
      options: [
        { id: 'ddpCase', type: 'check', label: '忽略大小写', def: true },
        { id: 'ddpTrim', type: 'check', label: '忽略首尾空白', def: true },
        { id: 'ddpEmpty', type: 'check', label: '移除空行', def: true },
        { id: 'ddpKeep', type: 'select', label: '保留位置', def: 'first', choices: [['first', '保留首次出现'], ['last', '保留最后一次出现']] },
      ],
      run(input, o) {
        let lines = input.split(/\r?\n/);
        if (o.ddpTrim) lines = lines.map((l) => l.trim());
        if (o.ddpEmpty) lines = lines.filter((l) => l.length > 0);
        const seen = new Map();
        lines.forEach((l, i) => {
          const key = o.ddpCase ? l.toLowerCase() : l;
          if (!seen.has(key)) seen.set(key, []);
          seen.get(key).push({ line: l, i });
        });
        let kept;
        if (o.ddpKeep === 'last') kept = Array.from(seen.values()).map((arr) => arr[arr.length - 1]);
        else kept = Array.from(seen.values()).map((arr) => arr[0]);
        kept.sort((a, b) => a.i - b.i);
        const removed = lines.length - kept.length;
        const pct = lines.length ? ((removed / lines.length) * 100).toFixed(1) : '0.0';
        return {
          out: kept.map((k) => k.line).join('\n'),
          inMeta: lines.length + ' 行',
          outMeta: kept.length + ' 行',
          stats: [
            ['原始行数', String(lines.length), '参与去重'],
            ['保留行数', String(kept.length), '唯一行'],
            ['移除重复', String(removed), '占比 ' + pct + '%'],
            ['匹配规则', o.ddpCase ? '忽略大小写' : '区分大小写', o.ddpTrim ? '已忽略首尾空白' : '不忽略空白'],
          ],
          notice: '重复行只移除多余的副本，' + (o.ddpKeep === 'last' ? '保留最后一次出现的位置。' : '保留首次出现的位置。') + ' 空行过滤与空白处理可在上方开关。',
        };
      },
    });
  };

  /* ---------- 查找替换 ---------- */
  BT.replace = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'rpl',
      inputLabel: '原始文本',
      outputLabel: '替换结果',
      defaultInput: 'cfi.ccwu.cc 是一个打开即用的工具盒。\n打开 cfi.ccwu.cc，找到 IP 查询、JSON 格式化等 332 件工具。\n域名统一写作大写 cfi.ccwu.cc，识别时忽略大小写。',
      options: [
        { id: 'rplFind', type: 'text', label: '查找内容', def: 'box', placeholder: '要查找的文字或正则' },
        { id: 'rplWith', type: 'text', label: '替换为', def: 'BOX', placeholder: '留空表示删除' },
        { id: 'rplRegex', type: 'check', label: '正则模式', def: false },
        { id: 'rplCase', type: 'check', label: '忽略大小写', def: true },
      ],
      run(input, o) {
        const find = o.rplFind;
        if (!find) return { out: input, error: '请在「查找内容」中输入要查找的文字。', stats: [] };
        let re;
        try {
          re = o.rplRegex ? new RegExp(find, 'g' + (o.rplCase ? 'i' : '')) : new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g' + (o.rplCase ? 'i' : ''));
        } catch (e) { return { out: '', error: '正则表达式无效：' + e.message, stats: [] }; }
        let count = 0;
        const out = input.replace(re, function () { count++; return o.rplWith; });
        return {
          out,
          inMeta: input.length + ' 字符',
          outMeta: out.length + ' 字符',
          stats: [
            ['替换次数', String(count), count ? '全部匹配替换' : '没有找到匹配'],
            ['查找内容', find.length > 22 ? find.slice(0, 22) + '…' : find, o.rplRegex ? '正则模式' : '字面量匹配'],
            ['忽略大小写', o.rplCase ? '是' : '否', '仅影响英文字母'],
            ['长度变化', (out.length - input.length >= 0 ? '+' : '') + (out.length - input.length) + ' 字符', input.length + ' → ' + out.length],
          ],
          notice: o.rplRegex ? '正则模式支持 $1、$2 等捕获组引用；如需输入字面量 $ 请写 $$。' : '字面量模式会转义所有正则特殊字符，按原文精确查找。',
        };
      },
    });
  };

  /* ---------- 信息提取 ---------- */
  BT.extract = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'ext',
      inputLabel: '待提取文本',
      outputLabel: '提取结果（每行一条）',
      defaultInput: '联系邮箱：hello@cfi.ccwu.cc 或 support@example.com。\n官网：https://cfi.ccwu.cc/ip 与 http://203.0.113.7:8080/json\n备用 IP：203.0.113.7、198.51.100.24；电话 13800138000。\n日期：2026-12-23 与 2027/01/01；颜色 #D4FF33、#111111。',
      options: [
        { id: 'extType', type: 'select', label: '提取类型', def: 'email', choices: [['email', '邮箱地址'], ['url', '网址 URL'], ['ipv4', 'IPv4 地址'], ['phone', '中国大陆手机号'], ['number', '数字（含小数）'], ['date', '日期'], ['hexcolor', '十六进制颜色'], ['domain', '域名']] },
        { id: 'extUnique', type: 'check', label: '结果去重', def: true },
        { id: 'extSort', type: 'check', label: '按字典序排序', def: false },
      ],
      run(input, o) {
        const RULES = {
          email: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
          url: /https?:\/\/[^\s<>"'）)】]+/gi,
          ipv4: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
          phone: /(?<!\d)(?:\+?86[-\s]?)?1[3-9]\d{9}(?!\d)/g,
          number: /-?\d+(?:\.\d+)?/g,
          date: /\d{4}([-\/年])\d{1,2}\1\d{1,2}日?/g,
          hexcolor: /#[0-9a-fA-F]{3,8}\b/g,
          domain: /\b(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+(?:com|org|net|cn|dev|io|app|xyz|edu|gov|co|me|top|site|info|ai)\b/gi,
        };
        const re = RULES[o.extType] || RULES.email;
        const found = input.match(re) || [];
        let list = found.slice();
        if (o.extUnique) list = Array.from(new Set(list));
        if (o.extSort) list.sort((a, b) => a.localeCompare(b));
        const NAMES = { email: '邮箱', url: '网址', ipv4: 'IPv4', phone: '手机号', number: '数字', date: '日期', hexcolor: '颜色', domain: '域名' };
        return {
          out: list.join('\n'),
          inMeta: input.length + ' 字符',
          outMeta: list.length + ' 条',
          stats: [
            ['命中数量', String(list.length), o.extUnique ? '去重后' : '含重复'],
            ['原始匹配', String(found.length), '未去重'],
            ['提取类型', NAMES[o.extType] || o.extType, '正则匹配'],
            ['首条结果', list[0] || '—', '最多预览'],
          ],
          notice: list.length ? '共匹配 ' + found.length + ' 项' + (o.extUnique && found.length !== list.length ? '，去重后保留 ' + list.length + ' 项。' : '。') : '没有匹配到该类型的内容，可以换一种类型再试。',
        };
      },
    });
  };

  /* ---------- 文本倒序 ---------- */
  BT.reverse = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'rev',
      inputLabel: '原始文本',
      outputLabel: '倒序结果',
      defaultInput: '打开百宝箱，顺手解决小麻烦。\ncfi.ccwu.cc is a lightweight toolbox.\nOpen the box, get the tools.',
      options: [
        { id: 'revMode', type: 'select', label: '倒序方式', def: 'chars', choices: [['chars', '整体字符倒序'], ['lines', '行顺序倒序'], ['wordOrder', '英文单词顺序倒序'], ['eachWord', '英文单词内部倒序']] },
        { id: 'revKeepLines', type: 'check', label: '保留换行结构', def: true },
      ],
      run(input, o) {
        if (!input) return { out: '', stats: [] };
        let out = '';
        if (o.revMode === 'chars') {
          out = o.revKeepLines ? input.split('\n').map((l) => Array.from(l).reverse().join('')).join('\n') : Array.from(input).reverse().join('');
        } else if (o.revMode === 'lines') {
          out = input.split(/\r?\n/).reverse().join('\n');
        } else if (o.revMode === 'wordOrder') {
          out = o.revKeepLines ? input.split('\n').map((l) => l.trim() ? l.trim().split(/\s+/).reverse().join(' ') : l).join('\n') : input.trim().split(/\s+/).reverse().join(' ');
        } else {
          out = input.replace(/[A-Za-z]+/g, (w) => w.split('').reverse().join(''));
        }
        return {
          out,
          inMeta: input.length + ' 字符',
          outMeta: out.length + ' 字符',
          stats: [
            ['倒序方式', { chars: '整体字符', lines: '行顺序', wordOrder: '单词顺序', eachWord: '单词内部' }[o.revMode], o.revKeepLines ? '保留换行' : '不保留换行'],
            ['输入长度', input.length + ' 字符', input.split('\n').length + ' 行'],
            ['输出长度', out.length + ' 字符', out.split('\n').length + ' 行'],
            ['字符一致', input.replace(/\s/g, '').length === out.replace(/\s/g, '').length ? '是' : '否', o.revMode === 'chars' ? '倒序不增减字符' : '重排后保持一致'],
          ],
          notice: '整体字符倒序会正确处理 Emoji 等代理对（按 Unicode 码点拆分）；保留换行结构时每一行分别倒序。',
        };
      },
    });
  };

  /* ---------- URL 别名生成 ---------- */
  BT.slugify = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'slg',
      inputLabel: '原始标题',
      outputLabel: 'Slug 结果',
      inputMode: 'input',
      defaultInput: 'Hello World！打开 cfi.ccwu.cc 的工具盒 ✨ 2026',
      placeholder: '输入标题，例如：轻量、免登录的工具集',
      options: [
        { id: 'slgSep', type: 'select', label: '分隔符', def: '-', choices: [['-', '短横线 -'], ['_', '下划线 _'], ['', '无分隔符']] },
        { id: 'slgLower', type: 'check', label: '转为小写', def: true },
        { id: 'slgCJK', type: 'check', label: '保留中文', def: true },
        { id: 'slgMax', type: 'number', label: '最大长度（0 不限）', def: 60, min: 0, max: 200 },
      ],
      run(input, o) {
        let s = input.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
        if (o.slgLower) s = s.toLowerCase();
        if (o.slgCJK) s = s.replace(/[^\p{L}\p{N}]+/gu, o.slgSep);
        else s = s.replace(/[^A-Za-z0-9]+/g, o.slgSep);
        if (o.slgSep) s = s.split(o.slgSep).filter(Boolean).join(o.slgSep);
        else s = s.replace(/[^\p{L}\p{N}]+/gu, '');
        const max = Number.isFinite(o.slgMax) ? Math.max(0, o.slgMax) : 0;
        if (max && s.length > max) s = s.slice(0, max).replace(new RegExp(o.slgSep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '+$'), '');
        return {
          out: s,
          inMeta: Array.from(input).length + ' 字符',
          outMeta: s.length + ' 字符 · ' + (s ? '可用作 URL 别名' : '空结果'),
          stats: [
            ['Slug 长度', String(s.length), '字符数'],
            ['路径片段', s.split(o.slgSep || '').filter(Boolean).length, '按分隔符拆分'],
            ['保留中文', o.slgCJK ? '是' : '否', o.slgCJK ? '中文会原样保留' : '仅保留拉丁字母与数字'],
            ['预估 URL', s ? 'https://cfi.ccwu.cc/' + s : '—', '仅作示意'],
          ],
          notice: '会先做 Unicode 兼容分解并移除拉丁变音符号（如 café → cafe），再统一分隔符；保留中文时得到的 slug 可直接用于 URL 路径。',
        };
      },
    });
  };

  /* ---------- 占位文本生成 ---------- */
  BT.lorem = function (root, ctx) {
    const LATIN = ['lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit', 'sed', 'do', 'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'dolore', 'magna', 'aliqua', 'enim', 'ad', 'minim', 'veniam', 'quis', 'nostrud', 'exercitation', 'ullamco', 'laboris', 'nisi', 'aliquip', 'ex', 'ea', 'commodo', 'consequat', 'duis', 'aute', 'irure', 'dolor', 'in', 'reprehenderit', 'voluptate', 'velit', 'esse', 'cillum', 'dolore', 'eu', 'fugiat', 'nulla', 'pariatur', 'excepteur', 'sint', 'occaecat', 'cupidatat', 'non', 'proident', 'sunt', 'in', 'culpa', 'qui', 'officia', 'deserunt', 'mollit', 'anim', 'id', 'est', 'laborum'];
    const ZH = ['轻量级的工具应当打开即用，不需要注册，也不需要安装。', '把常用的小工具收进一个盒子里，需要时随手打开。', '极简的界面让注意力回到内容本身，而不是复杂的按钮。', '本地处理优先，输入的内容只停留在当前浏览器中。', '好的设计是克制的：清楚的层级、足够的留白、明确的反馈。', '无论是网络诊断、文本处理还是日常小计算，都能快速找到合适的工具。', '像素风格的点缀让工具多了一点趣味，但不会打扰阅读。', '打开百宝箱，顺手解决一个小麻烦，然后继续手头的事情。'];
    const pick = () => LATIN[K.randomInt(LATIN.length)];
    function sentenceLatin() {
      const len = 6 + K.randomInt(9);
      const arr = [pick()];
      for (let i = 1; i < len; i++) arr.push(Math.random() < 0.12 ? pick() + ',' : pick());
      const s = arr.join(' ');
      return s.charAt(0).toUpperCase() + s.slice(1) + '.';
    }
    function run(input, o) {
      const count = Math.max(1, Math.min(50, Number(o.lorCount) || 3));
      const kind = o.lorKind, lang = o.lorLang, classic = o.lorClassic, wrap = o.lorWrap;
      let out = '', parts = [];
      if (lang === 'zh') {
        const getSent = () => ZH[K.randomInt(ZH.length)];
        if (kind === 'words') { const ws = ZH.join('').replace(/[，。]/g, ' ').split(/\s+/); parts = Array.from({ length: count }, () => ws[K.randomInt(ws.length)]); out = parts.join(' '); }
        else if (kind === 'sentences') { parts = Array.from({ length: count }, getSent); out = parts.join(''); }
        else { parts = Array.from({ length: count }, () => Array.from({ length: 3 + K.randomInt(3) }, getSent).join('')); out = parts.join('\n\n'); }
      } else {
        if (kind === 'words') {
          parts = Array.from({ length: count }, (_, i) => i === 0 && classic ? 'lorem' : pick());
          if (classic && count > 1) { parts[1] = 'ipsum'; parts[2] = parts[2] || 'dolor'; }
          out = parts.join(' ');
        } else if (kind === 'sentences') {
          parts = Array.from({ length: count }, (_, i) => i === 0 && classic ? 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.' : sentenceLatin());
          out = parts.join(' ');
        } else {
          parts = Array.from({ length: count }, (_, i) => {
            const n = 4 + K.randomInt(4);
            return Array.from({ length: n }, (_, j) => (i === 0 && j === 0 && classic) ? 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.' : sentenceLatin()).join(' ');
          });
          out = parts.join('\n\n');
        }
      }
      if (wrap) out = (kind === 'paragraphs' ? out.split('\n\n') : [out]).map((p) => '<p>' + esc(p) + '</p>').join('\n');
      return {
        out,
        inMeta: '',
        outMeta: out.split(/\s+/).filter(Boolean).length + ' 词',
        stats: [
          ['生成类型', { paragraphs: '段落', sentences: '句子', words: '单词' }[kind], lang === 'zh' ? '中文占位' : 'Latin 占位'],
          ['数量', String(count), kind === 'words' ? '个单词' : kind === 'sentences' ? '个句子' : '个段落'],
          ['字符数', String(out.length), K.fmtBytes(K.bytes(out).length)],
          ['HTML 包裹', wrap ? '是' : '否', wrap ? '每个段落 <p>…</p>' : '纯文本'],
        ],
        notice: '每次点击「载入示例」或切换上方选项都会重新随机生成；经典模式会让拉丁文本以 Lorem ipsum 开头。',
      };
    }
    // trigger re-generation on option change by binding after init
    K.textTransform(root, ctx, {
      prefix: 'lor',
      inputLabel: '控制指令（可写备注，不参与生成）',
      outputLabel: '生成的占位文本',
      inputMono: false,
      outputMono: false,
      defaultInput: '',
      placeholder: '可选：写下备注，例如「首页 hero 文案占位」',
      options: [
        { id: 'lorKind', type: 'select', label: '生成类型', def: 'paragraphs', choices: [['paragraphs', '段落'], ['sentences', '句子'], ['words', '单词']] },
        { id: 'lorCount', type: 'number', label: '数量', def: 3, min: 1, max: 50 },
        { id: 'lorLang', type: 'select', label: '语言', def: 'latin', choices: [['latin', 'Latin 占位符'], ['zh', '中文占位句']] },
        { id: 'lorClassic', type: 'check', label: 'Lorem ipsum 开头', def: true },
        { id: 'lorWrap', type: 'check', label: 'HTML <p> 包裹', def: false },
      ],
      run,
      sample: '',
      downloadName: 'lorem.txt',
    });
  };

  /* ---------- Unicode 转换 ---------- */
  BT.unicode = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'uni',
      inputLabel: '输入内容',
      outputLabel: '转换结果',
      defaultInput: '你好，cfi.ccwu.cc！✨',
      placeholder: '输入文字，或粘贴 \\uXXXX 转义序列',
      options: [
        { id: 'uniMode', type: 'select', label: '转换模式', def: 'escape', choices: [['escape', '文本 → \\uXXXX 转义'], ['nonascii', '仅转义非 ASCII 字符'], ['unescape', '\\uXXXX → 文本'], ['codepoint', '逐字符显示码点'], ['html', '文本 → HTML 数字实体']] },
        { id: 'uniUpper', type: 'check', label: '十六进制大写', def: true },
        { id: 'uniBrace', type: 'check', label: '使用 \\u{…} 表示非 BMP 字符', def: false },
      ],
      run(input, o) {
        const hx = (cp, width) => { let s = cp.toString(16); if (width) s = s.padStart(width, '0'); return o.uniUpper ? s.toUpperCase() : s; };
        let out = '', nonAscii = 0;
        if (o.uniMode === 'escape' || o.uniMode === 'nonascii') {
          for (const ch of Array.from(input)) {
            const cp = ch.codePointAt(0);
            if (cp > 127) nonAscii++;
            if (o.uniMode === 'nonascii' && cp <= 127) { out += ch; continue; }
            if (cp > 0xffff) {
              if (o.uniBrace) out += '\\u{' + hx(cp) + '}';
              else for (let i = 0; i < ch.length; i++) out += '\\u' + hx(ch.charCodeAt(i), 4);
            } else if (cp > 127 || o.uniMode === 'escape') out += '\\u' + hx(cp, 4);
            else out += ch;
          }
        } else if (o.uniMode === 'unescape') {
          out = input.replace(/\\u\{([0-9a-fA-F]{1,6})\}|\\u([0-9a-fA-F]{4})|\\x([0-9a-fA-F]{2})/g, (m, a, b, c) => {
            const cp = parseInt(a || b || c, 16);
            try { return String.fromCodePoint(cp); } catch (e) { return m; }
          });
        } else if (o.uniMode === 'codepoint') {
          out = Array.from(input).map((ch, i) => {
            const cp = ch.codePointAt(0);
            const name = ch === '\n' ? '\\n' : ch === ' ' ? 'SPACE' : ch;
            return `${String(i + 1).padStart(3, '0')}  ${name}  U+${hx(cp, cp > 0xffff ? 5 : 4)}  ${cp}`;
          }).join('\n');
        } else if (o.uniMode === 'html') {
          out = Array.from(input).map((ch) => { const cp = ch.codePointAt(0); return cp > 127 ? '&#x' + hx(cp) + ';' : (ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch); }).join('');
        }
        const chars = Array.from(input).length;
        return {
          out,
          inMeta: chars + ' 字符',
          outMeta: Array.from(out).length + ' 字符',
          stats: [
            ['模式', { escape: '全部转义', nonascii: '仅非 ASCII', unescape: '反转义', codepoint: '码点表', html: 'HTML 实体' }[o.uniMode], 'Unicode 安全'],
            ['字符数量', String(chars), '按码点计数'],
            ['非 ASCII', String(nonAscii || Array.from(input).filter((c) => c.codePointAt(0) > 127).length), '码点 > 127'],
            ['UTF-8 字节', String(K.bytes(input).length), K.fmtBytes(K.bytes(input).length)],
          ],
          notice: '转义模式会把 Emoji 等超过 U+FFFF 的字符拆成 UTF-16 代理对（如 \\uD83C\\uDF1F），也可勾选 \\u{…} 形式；反转义同时支持 \\xNN。',
        };
      },
    });
  };

  /* ---------- 二进制转换 ---------- */
  BT.binary = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'bin',
      inputLabel: '输入内容',
      outputLabel: '转换结果',
      defaultInput: 'BOX 百宝箱',
      placeholder: '文本或二进制（如 01000010 01001111 01011000）',
      options: [
        { id: 'binMode', type: 'select', label: '转换方向', def: 'encode', choices: [['encode', '文本 → 二进制'], ['decode', '二进制 → 文本']] },
        { id: 'binSep', type: 'select', label: '字节分隔', def: 'space', choices: [['space', '空格分隔'], ['none', '连续不分隔'], ['newline8', '每 8 字节一行']] },
      ],
      run(input, o) {
        if (o.binMode === 'encode') {
          const bytes = K.bytes(input);
          let bits = Array.from(bytes).map((b) => b.toString(2).padStart(8, '0'));
          let out;
          if (o.binSep === 'none') out = bits.join('');
          else if (o.binSep === 'newline8') { const rows = []; for (let i = 0; i < bits.length; i += 8) rows.push(bits.slice(i, i + 8).join(' ')); out = rows.join('\n'); }
          else out = bits.join(' ');
          return {
            out,
            inMeta: Array.from(input).length + ' 字符',
            outMeta: bytes.length ? bytes.length + ' 字节 · ' + bytes.length * 8 + ' 位' : '0 字节',
            stats: [
              ['UTF-8 字节', String(bytes.length), '每个字符 1–4 字节'],
              ['二进制位', String(bytes.length * 8), o.binSep === 'none' ? '连续输出' : o.binSep === 'newline8' ? '每行 8 字节' : '按字节分组'],
              ['字符数量', String(Array.from(input).length), '按码点计数'],
              ['输出长度', String(out.length), '二进制字符'],
            ],
            notice: '文本会先按 UTF-8 编码为字节，再转换为 8 位二进制；一个汉字通常占 3 个字节（24 位），Emoji 占 4 个字节。',
          };
        }
        const compact = input.replace(/[\s,，;；|_-]+/g, '');
        if (!compact) return { out: '', error: '请输入二进制内容（只包含 0 和 1）。', stats: [] };
        if (/[^01]/.test(compact)) return { out: '', error: '二进制只能包含 0 和 1，请检查是否混入了其他字符。', stats: [] };
        if (compact.length % 8 !== 0) return { out: '', error: '二进制长度必须是 8 的倍数（当前 ' + compact.length + ' 位，多出 ' + (compact.length % 8) + ' 位）。', stats: [] };
        const bytes = new Uint8Array(compact.length / 8);
        for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(compact.slice(i * 8, i * 8 + 8), 2);
        let out, bad = false;
        try { out = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { out = new TextDecoder('utf-8').decode(bytes); bad = true; }
        return {
          out,
          inMeta: compact.length + ' 位',
          outMeta: Array.from(out).length + ' 字符',
          stats: [
            ['字节数量', String(bytes.length), '每 8 位一个字节'],
            ['二进制位', String(compact.length), compact.length % 8 === 0 ? '长度合法' : '长度不足'],
            ['解码状态', bad ? '含无效字节' : 'UTF-8 合法', bad ? '无效部分以  替换' : '完整解码'],
            ['输出字符', String(Array.from(out).length), K.fmtBytes(K.bytes(out).length)],
          ],
          error: bad ? '部分字节不是有效的 UTF-8 序列，已用替换字符  显示。' : '',
          notice: '解码时会自动忽略空格、换行、逗号等分隔符；输入格式示例：01000010 01001111 01011000。',
        };
      },
    });
  };

  /* ---------- 十六进制文本转换 ---------- */
  BT.hextext = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'hxt',
      inputLabel: '输入内容',
      outputLabel: '转换结果',
      defaultInput: 'BOX 百宝箱',
      placeholder: '文本，或十六进制字符串（如 42 4f 58）',
      options: [
        { id: 'hxtMode', type: 'select', label: '转换方向', def: 'encode', choices: [['encode', '文本 → 十六进制'], ['decode', '十六进制 → 文本']] },
        { id: 'hxtSep', type: 'select', label: '字节分隔', def: 'space', choices: [['space', '空格分隔'], ['none', '无分隔'], ['0x', '0x 前缀'], ['colon', '冒号分隔'], ['newline', '每 16 字节一行']] },
        { id: 'hxtUpper', type: 'check', label: '大写字母', def: true },
      ],
      run(input, o) {
        if (o.hxtMode === 'encode') {
          const bytes = K.bytes(input);
          const hexes = Array.from(bytes).map((b) => { let s = b.toString(16).padStart(2, '0'); return o.hxtUpper ? s.toUpperCase() : s; });
          let out;
          if (!hexes.length) out = '';
          else if (o.hxtSep === 'none') out = hexes.join('');
          else if (o.hxtSep === '0x') out = hexes.map((h) => '0x' + h).join(' ');
          else if (o.hxtSep === 'colon') out = hexes.join(':');
          else if (o.hxtSep === 'newline') { const rows = []; for (let i = 0; i < hexes.length; i += 16) rows.push(hexes.slice(i, i + 16).join(' ')); out = rows.join('\n'); }
          else out = hexes.join(' ');
          return {
            out,
            inMeta: Array.from(input).length + ' 字符',
            outMeta: bytes.length + ' 字节',
            stats: [
              ['字节数量', String(bytes.length), 'UTF-8 编码'],
              ['输出长度', String(out.length), '十六进制字符'],
              ['分隔方式', { space: '空格', none: '无分隔', '0x': '0x 前缀', colon: '冒号', newline: '每行 16 字节' }[o.hxtSep], o.hxtUpper ? '大写' : '小写'],
              ['首字节', hexes[0] || '—', hexes[0] ? '0x' + hexes[0] : '无内容'],
            ],
            notice: '文本按 UTF-8 转成字节后再输出十六进制；例如「BOX」会得到 ' + Array.from(K.bytes('BOX')).map((b) => (o.hxtUpper ? b.toString(16).padStart(2, '0').toUpperCase() : b.toString(16).padStart(2, '0'))).join(' ') + '。',
          };
        }
        let cleaned = input.replace(/0x/gi, '').replace(/[\s,，;；:：\-_]+/g, '');
        if (!cleaned) return { out: '', error: '请输入十六进制内容，例如 42 4F 58。', stats: [] };
        if (/[^0-9a-fA-F]/.test(cleaned)) return { out: '', error: '输入包含非十六进制字符（只允许 0-9、a-f、A-F 及分隔符）。', stats: [] };
        if (cleaned.length % 2 !== 0) return { out: '', error: '十六进制字符数必须是偶数（当前 ' + cleaned.length + ' 个字符）。', stats: [] };
        const bytes = new Uint8Array(cleaned.length / 2);
        for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
        let out, bad = false;
        try { out = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { out = new TextDecoder('utf-8').decode(bytes); bad = true; }
        return {
          out,
          inMeta: cleaned.length / 2 + ' 字节',
          outMeta: Array.from(out).length + ' 字符',
          stats: [
            ['字节数量', String(bytes.length), '每 2 位一个字节'],
            ['输入长度', String(cleaned.length), '有效十六进制字符'],
            ['解码状态', bad ? '含无效字节' : 'UTF-8 合法', bad ? '无效部分以  替换' : '完整解码'],
            ['输出大小', K.fmtBytes(K.bytes(out).length), Array.from(out).length + ' 字符'],
          ],
          error: bad ? '部分字节不是有效的 UTF-8 序列，已用替换字符  显示。' : '',
          notice: '解码时会自动忽略空格、换行、冒号、连字符与 0x 前缀，大小写均可。',
        };
      },
    });
  };

  /* ---------- ROT13 系列编码 ---------- */
  BT.rot13 = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'rot',
      inputLabel: '原始文本',
      outputLabel: '编码结果',
      defaultInput: 'Hello, Box! 打开百宝箱 2026.\nROT13 is its own inverse — encode twice to get back.',
      placeholder: '输入英文、数字或符号',
      options: [
        { id: 'rotMode', type: 'select', label: '编码方式', def: 'rot13', choices: [['rot13', 'ROT13（字母移位 13）'], ['rot5', 'ROT5（数字移位 5）'], ['rot18', 'ROT18（字母 + 数字）'], ['rot47', 'ROT47（ASCII 33–126）'], ['atbash', 'Atbash（字母镜像）'], ['caesar', '凯撒密码（自定义位移）']] },
        { id: 'rotShift', type: 'number', label: '凯撒位移', def: 3, min: -25, max: 25 },
      ],
      run(input, o) {
        let letters = 0, digits = 0, changed = 0;
        const shiftCh = (ch, delta) => {
          const c = ch.charCodeAt(0);
          if (c >= 65 && c <= 90) return String.fromCharCode(65 + ((c - 65 + delta) % 26 + 26) % 26);
          if (c >= 97 && c <= 122) return String.fromCharCode(97 + ((c - 97 + delta) % 26 + 26) % 26);
          return ch;
        };
        const out = Array.from(input).map((ch) => {
          let r = ch;
          const isUpper = /[A-Z]/.test(ch), isLower = /[a-z]/.test(ch), isDigit = /[0-9]/.test(ch);
          if (isUpper || isLower) letters++; else if (isDigit) digits++;
          if (o.rotMode === 'rot13') r = shiftCh(ch, 13);
          else if (o.rotMode === 'rot5') r = isDigit ? String.fromCharCode(48 + ((ch.charCodeAt(0) - 48 + 5) % 10)) : ch;
          else if (o.rotMode === 'rot18') r = isDigit ? String.fromCharCode(48 + ((ch.charCodeAt(0) - 48 + 5) % 10)) : shiftCh(ch, 13);
          else if (o.rotMode === 'rot47') { const c = ch.charCodeAt(0); r = (c >= 33 && c <= 126) ? String.fromCharCode(33 + ((c - 33 + 47) % 94)) : ch; }
          else if (o.rotMode === 'atbash') r = isUpper ? String.fromCharCode(90 - (ch.charCodeAt(0) - 65)) : isLower ? String.fromCharCode(122 - (ch.charCodeAt(0) - 97)) : ch;
          else if (o.rotMode === 'caesar') r = shiftCh(ch, Number.isFinite(o.rotShift) ? Math.trunc(o.rotShift) : 3);
          if (r !== ch) changed++;
          return r;
        }).join('');
        return {
          out,
          inMeta: Array.from(input).length + ' 字符',
          outMeta: Array.from(out).length + ' 字符',
          stats: [
            ['编码方式', { rot13: 'ROT13', rot5: 'ROT5', rot18: 'ROT18', rot47: 'ROT47', atbash: 'Atbash', caesar: '凯撒' }[o.rotMode], o.rotMode === 'caesar' ? '位移 ' + (Number.isFinite(o.rotShift) ? Math.trunc(o.rotShift) : 3) : '自反编码'],
            ['英文字母', String(letters), '会被移位 / 镜像'],
            ['数字', String(digits), o.rotMode === 'rot5' || o.rotMode === 'rot18' ? '数字移位 5' : '保持原样'],
            ['发生改变', String(changed), '字符数'],
          ],
          notice: o.rotMode === 'caesar' ? '凯撒密码不是自反编码：加密用正位移，解密用相反位移（例如 +3 对应 -3）。' : 'ROT13 / ROT5 / ROT18 / ROT47 / Atbash 都是自反的：对结果再编码一次即可还原原文。中文与 Emoji 不受影响。',
        };
      },
    });
  };

  /* ---------- 零宽字符检测 ---------- */
  BT.zw = function (root, ctx) {
    const MAP = {
      '\u200B': 'ZWSP 零宽空格', '\u200C': 'ZWNJ 零宽非连接符', '\u200D': 'ZWJ 零宽连接符', '\u200E': 'LRM 左至右标记', '\u200F': 'RLM 右至左标记',
      '\u202A': 'LRE 嵌入开始', '\u202B': 'RLE 嵌入开始', '\u202C': 'PDF 嵌入结束', '\u202D': 'LRO 覆盖开始', '\u202E': 'RLO 覆盖开始',
      '\u2060': 'WJ 词连接符', '\u2061': '功能应用', '\u2062': '不可见乘号', '\u2063': '不可见分隔符', '\u2064': '不可见加号',
      '\uFEFF': 'BOM 零宽无断行空格', '\u00AD': 'SHY 软连字符', '\u180E': '蒙古文元音分隔符', '\u034F': '组合字形连接符',
    };
    const isZW = (ch) => Object.prototype.hasOwnProperty.call(MAP, ch);
    K.textTransform(root, ctx, {
      prefix: 'zwc',
      inputLabel: '输入文本',
      outputLabel: '检测 / 清理结果',
      inputMono: true,
      outputMono: true,
      defaultInput: '打开百\u200B宝箱\u200B，顺手解决小\u200D麻烦。\uFEFFcfi.ccwu.cc\u2060',
      placeholder: '粘贴从网页、PDF 或聊天工具复制的文本…',
      options: [
        { id: 'zwcMode', type: 'select', label: '处理方式', def: 'inspect', choices: [['inspect', '检测并标注零宽字符'], ['remove', '移除所有不可见字符'], ['highlight', '仅统计与定位']] },
      ],
      run(input, o) {
        const found = [];
        let out = '';
        Array.from(input).forEach((ch, i) => {
          if (isZW(ch)) {
            found.push({ ch, i, name: MAP[ch] });
            if (o.zwcMode === 'remove') return;
            if (o.zwcMode === 'inspect') out += '⟦' + MAP[ch].split(' ')[0] + ' U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0') + '⟧';
            else out += ch;
          } else out += ch;
        });
        const counts = {};
        found.forEach((f) => { counts[f.name] = (counts[f.name] || 0) + 1; });
        const kinds = Object.keys(counts);
        const firstPos = found.length ? found[0].i + 1 : '—';
        const stats = [
          ['零宽字符', String(found.length), found.length ? '发现不可见字符' : '文本干净'],
          ['种类数量', String(kinds.length), kinds.length ? kinds.join('、') : '无'],
          ['首次位置', String(firstPos), '按字符计（从 1 开始）'],
          ['清理后长度', String(Array.from(input).filter((c) => !isZW(c)).length), Array.from(input).length + ' → ' + Array.from(input).filter((c) => !isZW(c)).length],
        ];
        if (o.zwcMode === 'inspect' && !found.length) out = '✓ 没有发现零宽字符或不可见控制字符。\n\n原文：\n' + input;
        if (o.zwcMode === 'remove' && !found.length) out = input;
        return {
          out,
          inMeta: Array.from(input).length + ' 字符',
          outMeta: found.length + ' 处不可见字符',
          stats,
          notice: found.length ? '共发现 ' + found.length + ' 个零宽 / 不可见字符：' + kinds.map((k) => k + ' × ' + counts[k]).join('，') + '。切换到「移除所有不可见字符」即可得到干净文本。' : '没有发现常见的零宽空格、BOM、方向控制符或软连字符，文本看起来是干净的。',
        };
      },
    });
  };
})();
/* ==========================================================================
   cfi.ccwu.cc — v2.1 Text Box additions (fullhalf, trimlines, linenum, stringescape)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;

  BT.fullhalf = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'fhw',
      inputLabel: '原始文本',
      outputLabel: '转换结果',
      defaultInput: 'ＡＢＣ １２３，全角与半角转换！\nＨｅｌｌｏ，ＢＯＸ．ＷＺ．ＯＲＧ。\n全角空格：　｜半角空格： ',
      placeholder: '粘贴需要转换的全角或半角文本…',
      liveWait: 120,
      options: [
        { id: 'fhwMode', type: 'select', label: '转换方向', def: 'half', choices: [['half', '全角 → 半角'], ['full', '半角 → 全角']] },
      ],
      run(input, o) {
        const f2hMap = { '。': '.', '、': ',', '“': '"', '”': '"', '‘': "'", '’': "'", '【': '[', '】': ']', '《': '<', '》': '>', '「': '[', '」': ']', '『': '[', '』': ']', '—': '-', '…': '...', '￥': '¥', '　': ' ' };
        let out = '', changed = 0;
        for (const ch of input) {
          let n = ch;
          const code = ch.codePointAt(0);
          if (o.fhwMode === 'half') {
            if (code === 0x3000) n = ' ';
            else if (code >= 0xFF01 && code <= 0xFF5E) n = String.fromCharCode(code - 0xFEE0);
            else if (f2hMap[ch] != null) n = f2hMap[ch];
          } else {
            if (code === 0x20) n = '　';
            else if (code >= 0x21 && code <= 0x7E) n = String.fromCharCode(code + 0xFEE0);
          }
          if (n !== ch) changed++;
          out += n;
        }
        const total = Array.from(input).length;
        return {
          out,
          inMeta: total + ' 字符',
          outMeta: Array.from(out).length + ' 字符',
          stats: [
            ['转换方向', o.fhwMode === 'half' ? '全角 → 半角' : '半角 → 全角', '逐字符映射'],
            ['转换字符', String(changed), '发生变化的字符数'],
            ['总字符数', String(total), '含空格与换行'],
            ['未变化', String(Math.max(0, total - changed)), '保持原样'],
          ],
          mainStat: 1,
          notice: '转换规则：ASCII 可见字符（0x21–0x7E）与全角形式（U+FF01–U+FF5E）相差 0xFEE0；全角空格 U+3000 对应半角空格。中文汉字本身没有全角/半角之分，会原样保留。',
        };
      },
    });
  };

  BT.trimlines = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'trl',
      inputLabel: '待清理文本',
      outputLabel: '清理结果',
      defaultInput: '  第一行前面有空格，行尾也有空格   \n\n\n第二行    中间有    多个空格\n\t 第三行以制表符开头\n\n   \n第四行，一切正常。  ',
      placeholder: '粘贴需要清理空格的文本…',
      liveWait: 120,
      options: [
        { id: 'trlLead', type: 'check', label: '去行首行尾空白', def: true },
        { id: 'trlSpace', type: 'check', label: '合并连续空白', def: true },
        { id: 'trlBlank', type: 'check', label: '移除空行', def: true },
      ],
      run(input, o) {
        const beforeLines = input.split(/\r?\n/);
        let removedBlank = 0, removedChars = 0;
        const outLines = [];
        beforeLines.forEach((line) => {
          let l = line;
          const orig = l;
          if (o.trlLead) l = l.replace(/^[\t \u3000]+|[\t \u3000]+$/g, '');
          if (o.trlSpace) l = l.replace(/[\t \u3000]{2,}| {2,}/g, ' ').replace(/\t+/g, ' ');
          if (o.trlBlank && !l.trim()) { removedBlank++; return; }
          removedChars += Math.max(0, orig.length - l.length);
          outLines.push(l);
        });
        const out = outLines.join('\n');
        return {
          out,
          inMeta: beforeLines.length + ' 行',
          outMeta: outLines.length + ' 行',
          stats: [
            ['原始行数', String(beforeLines.length), '按换行拆分'],
            ['输出行数', String(outLines.length), '清理后的行数'],
            ['移除空行', String(removedBlank), o.trlBlank ? '空行已过滤' : '保留空行'],
            ['移除空白字符', String(removedChars), '行首、行尾与连续空白'],
          ],
          mainStat: 1,
          notice: '三个开关可以自由组合：只想去掉行尾空格时，关闭「合并连续空白」；想保留段落间距时，关闭「移除空行」。清理完成后可直接复制到编辑器或表格。',
        };
      },
    });
  };

  BT.linenum = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'lnm',
      inputLabel: '原始文本',
      outputLabel: '处理结果',
      defaultInput: '打开百宝箱\n顺手解决小麻烦\n写完代码检查一遍\n复制结果去使用',
      placeholder: '粘贴多行文本…',
      liveWait: 120,
      options: [
        { id: 'lnmMode', type: 'select', label: '操作', def: 'add', choices: [['add', '添加行号'], ['remove', '清除行号']] },
        { id: 'lnmSep', type: 'text', label: '行号分隔符', def: '. ', placeholder: '如 ". " 或 "、"' },
        { id: 'lnmPad', type: 'number', label: '补零位数', def: 2, min: 1, max: 6 },
        { id: 'lnmStart', type: 'number', label: '起始行号', def: 1, min: 0, max: 99999 },
      ],
      run(input, o) {
        const lines = input.split(/\r?\n/);
        const sep = o.lnmSep == null ? '. ' : String(o.lnmSep);
        if (o.lnmMode === 'add') {
          const pad = Math.max(1, Math.min(6, Math.round(o.lnmPad) || 2));
          const start = Math.max(0, Math.round(o.lnmStart) || 0);
          const out = lines.map((l, i) => String(start + i).padStart(pad, '0') + sep + l).join('\n');
          return {
            out,
            inMeta: lines.length + ' 行',
            outMeta: lines.length + ' 行',
            stats: [
              ['操作', '添加行号', '从 ' + start + ' 开始'],
              ['行数', String(lines.length), '每行一个编号'],
              ['补零位数', String(pad), '不足位数前面补 0'],
              ['分隔符', JSON.stringify(sep), '位于行号与正文之间'],
            ],
            mainStat: 1,
            notice: '添加的行号形如「编号 + 分隔符 + 正文」；清除时会识别形如「1. 」「02) 」「3、」「4: 」「5- 」的行首编号。若正文本身以数字开头，请谨慎使用清除功能，先预览结果再复制。',
          };
        }
        const re = /^\s*\d+[.)\]、:：\-]\s?|^\s*\d+[ \t]+/;
        let removed = 0;
        const out = lines.map((l) => {
          if (re.test(l)) { removed++; return l.replace(re, ''); }
          return l;
        }).join('\n');
        return {
          out,
          inMeta: lines.length + ' 行',
          outMeta: lines.length + ' 行',
          stats: [
            ['操作', '清除行号', '识别常见行首编号'],
            ['总行数', String(lines.length), '原样保留文本行'],
            ['已清除', String(removed), '带行号的行'],
            ['未匹配', String(lines.length - removed), '保持原样'],
          ],
          mainStat: 1,
          notice: '可识别的行号格式：数字后跟英文句点、右括号、方括号、顿号、冒号、连字符或空白（例如「1. 」「02) 」「3、」「4: 」「5 - 」「6\t」）。清除后会保留正文内容。',
        };
      },
    });
  };

  BT.stringescape = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'ses',
      inputLabel: '输入文本',
      outputLabel: '转换结果',
      defaultInput: '第一行\n第二行\t带制表符\n他说："你好，cfi.ccwu.cc"',
      placeholder: '输入普通文本或转义后的字符串…',
      liveWait: 120,
      options: [
        { id: 'sesMode', type: 'select', label: '模式', def: 'escape', choices: [['escape', '转义（普通文本 → 字符串）'], ['unescape', '还原（字符串 → 普通文本）']] },
        { id: 'sesStyle', type: 'select', label: '风格', def: 'json', choices: [['json', 'JSON / JavaScript'], ['unicode', 'Unicode 转义'], ['html', 'HTML 实体']] },
      ],
      run(input, o) {
        let out = '', changed = 0;
        if (o.sesMode === 'escape') {
          if (o.sesStyle === 'html') {
            out = input.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
          } else {
            const raw = JSON.stringify(input).slice(1, -1);
            if (o.sesStyle === 'unicode') out = raw.replace(/[\u0080-\uFFFF]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
            else out = raw;
          }
          for (let i = 0; i < input.length; i++) if (input[i] !== out[i]) { changed++; if (changed > input.length) break; }
          return {
            out,
            inMeta: input.length + ' 字符',
            outMeta: out.length + ' 字符',
            stats: [
              ['操作', '转义', o.sesStyle === 'html' ? 'HTML 实体' : o.sesStyle === 'unicode' ? 'Unicode 转义' : 'JSON / JavaScript'],
              ['原长度', String(input.length), 'UTF-16 码元'],
              ['结果长度', String(out.length), '转义后的长度'],
              ['换行 / 制表符', String((input.match(/[\n\r\t]/g) || []).length) + ' 处', '会被转成 \\n / \\r / \\t'],
            ],
            mainStat: 2,
            notice: 'JSON / JavaScript 模式会转义双引号、反斜杠、换行、回车、制表符等控制字符；Unicode 模式会额外把非 ASCII 字符转成 \\uXXXX；HTML 模式则处理 & < > " \' 五个字符。',
          };
        }
        // unescape
        if (o.sesStyle === 'html') {
          const ta = document.createElement('textarea');
          ta.innerHTML = input;
          out = ta.value;
          changed = input.length - out.length;
          return {
            out,
            inMeta: input.length + ' 字符',
            outMeta: out.length + ' 字符',
            stats: [
              ['操作', '还原', 'HTML 实体'],
              ['原长度', String(input.length), '含实体写法'],
              ['结果长度', String(out.length), '还原后的字符数'],
              ['变化字符', String(Math.max(0, changed)), '实体被解码'],
            ],
            mainStat: 0,
          };
        }
        let invalid = '';
        out = input.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[nrtbfv0'"\\])/g, (m, g) => {
          if (g[0] === 'u' || g[0] === 'x') {
            const hex = g[0] === 'u' && g[1] === '{' ? g.slice(2, -1) : g.slice(1);
            const cp = parseInt(hex, 16);
            if (!Number.isFinite(cp) || cp > 0x10FFFF) return m;
            return String.fromCodePoint(cp);
          }
          return { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', '0': '\0', '"': '"', "'": "'", '\\': '\\' }[g];
        });
        changed = input.length - out.length;
        return {
          out,
          inMeta: input.length + ' 字符',
          outMeta: out.length + ' 字符',
          stats: [
            ['操作', '还原', 'JSON / JavaScript 转义'],
            ['原长度', String(input.length), '含反斜杠写法'],
            ['结果长度', String(out.length), '还原后的字符数'],
            ['变化字符', String(Math.max(0, changed)), '转义序列被解码'],
          ],
          mainStat: 0,
          notice: '支持还原 \\n、\\r、\\t、\\b、\\f、\\v、\\0、\\"、\\\'、\\\\、\\xXX、\\uXXXX 与 \\u{XXXXX} 转义序列；未识别的反斜杠写法会原样保留。',
        };
      },
    });
  };

/* ======================================================================
     v2.7 Text Box additions — tts, zhconvert, pinyin, mars + zero-width stego
     ====================================================================== */
  const t27esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const t27el = (id, root) => root.querySelector('#' + id);

  /* ---------- 文本转语音 ---------- */
  BT.tts = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-error" id="ttsError" hidden></div>
        <div class="field"><label class="field-label" for="ttsText">要朗读的文本 <span id="ttsCount">0 字</span></label><textarea class="textarea" id="ttsText" rows="7" placeholder="输入或粘贴要朗读的文字…">打开百宝箱，顺手解决小麻烦。欢迎来到 cfi.ccwu.cc 极客工具盒。</textarea></div>
        <div class="chip-row"><span class="micro-label">示例</span><button class="chip" type="button" data-tts="你好，欢迎使用 cfi.ccwu.cc 文本转语音工具。所有朗读都在你的浏览器本地完成。">中文示例</button><button class="chip" type="button" data-tts="Open the box, get the tools. Welcome to cfi.ccwu.cc.">English</button><button class="chip" type="button" data-tts="第一段。第二段。第三段。每段都会依次朗读。">多句分段</button></div>
        <div class="opt-bar">
          <div class="field opt-field" style="flex:1;min-width:220px"><label class="field-label" for="ttsVoice">音色 <span id="ttsVoiceMeta">读取系统语音…</span></label><select class="select select-sm" id="ttsVoice"><option value="">使用浏览器默认语音</option></select></div>
          <div class="field opt-field"><label class="field-label" for="ttsRate">语速 <span id="ttsRateVal">1.0×</span></label><input id="ttsRate" type="range" min="0.5" max="2" step="0.1" value="1" style="width:130px"></div>
          <div class="field opt-field"><label class="field-label" for="ttsPitch">音调 <span id="ttsPitchVal">1.0</span></label><input id="ttsPitch" type="range" min="0" max="2" step="0.1" value="1" style="width:120px"></div>
          <div class="field opt-field"><label class="field-label" for="ttsVol">音量 <span id="ttsVolVal">100%</span></label><input id="ttsVol" type="range" min="0" max="1" step="0.05" value="1" style="width:110px"></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="ttsSpeak">开始朗读</button>
          <button class="btn btn-secondary" type="button" id="ttsPause" disabled>暂停</button>
          <button class="btn btn-ghost" type="button" id="ttsStop" disabled>停止</button>
          <span class="v27-tag" id="ttsState">待机</span>
          <span class="v27-note" id="ttsProgress"></span>
        </div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">分段预览</span><span class="hint">按句号 / 换行拆分为短段，避免长文被浏览器截断</span></div>
          <div class="v27-stack" id="ttsChunks"></div>
        </div>
        <div class="alert alert-info">使用浏览器内置的 Web Speech API 朗读，不会上传文本。可用音色取决于系统与浏览器已安装的语音包；某些浏览器需要先点击页面后才能发声。长文本会自动拆成多段依次朗读。</div>
      </div>`;
    const err = t27el('ttsError', root), textEl = t27el('ttsText', root), voiceSel = t27el('ttsVoice', root);
    const synth = window.speechSynthesis;
    const supported = !!(synth && typeof window.SpeechSynthesisUtterance !== 'undefined');
    let voices = [], chunks = [], idx = -1, speaking = false, paused = false, state = 'idle';
    function showErr(msg) { err.textContent = msg || ''; err.hidden = !msg; }
    function splitChunks(text) {
      const clean = String(text || '').replace(/\r\n?/g, '\n').trim();
      if (!clean) return [];
      const parts = clean.match(/[^。！？!?.\n]+[。！？!?.\n]*/g) || [clean];
      const out = []; let buf = '';
      parts.forEach((p) => {
        const s = p.replace(/\n/g, ' ').trim();
        if (!s) return;
        if ((buf + s).length > 160 && buf) { out.push(buf.trim()); buf = s; }
        else buf += (buf ? ' ' : '') + s;
        while (buf.length > 220) { out.push(buf.slice(0, 200)); buf = buf.slice(200); }
      });
      if (buf.trim()) out.push(buf.trim());
      return out;
    }
    function paintChunks() {
      const active = idx;
      t27el('ttsChunks', root).innerHTML = chunks.length ? chunks.map((c, i) => `<div class="v27-bubble ${i === active ? 'is-user' : ''}" style="align-self:stretch;max-width:100%"><span class="v27-tag" style="margin-right:6px">${i + 1}</span>${t27esc(c)}</div>`).join('') : '<span class="v27-note">还没有可朗读的文本。</span>';
    }
    function paintState() {
      const labels = { idle: '待机', speaking: '朗读中', paused: '已暂停', done: '朗读完成' };
      t27el('ttsState', root).textContent = labels[state] || state;
      t27el('ttsSpeak', root).disabled = !supported || speaking;
      t27el('ttsPause', root).disabled = !speaking;
      t27el('ttsPause', root).textContent = paused ? '继续' : '暂停';
      t27el('ttsStop', root).disabled = !speaking && state !== 'paused';
      t27el('ttsProgress', root).textContent = speaking || state === 'paused' ? '第 ' + Math.max(1, idx + 1) + ' / ' + chunks.length + ' 段' : (chunks.length ? '共 ' + chunks.length + ' 段' : '');
      paintChunks();
    }
    function loadVoices() {
      if (!supported) return;
      voices = synth.getVoices() || [];
      const zh = voices.filter((v) => /^zh/i.test(v.lang));
      const other = voices.filter((v) => !/^zh/i.test(v.lang));
      const cur = voiceSel.value;
      voiceSel.innerHTML = '<option value="">使用浏览器默认语音</option>' + zh.map((v, i) => `<option value="${t27esc(v.name)}">${t27esc(v.name)}（${t27esc(v.lang)}）</option>`).join('') + other.map((v, i) => `<option value="${t27esc(v.name)}">${t27esc(v.name)}（${t27esc(v.lang)}）</option>`).join('');
      if (cur) voiceSel.value = cur;
      t27el('ttsVoiceMeta', root).textContent = voices.length ? '共 ' + voices.length + ' 个语音，其中中文 ' + zh.length + ' 个' : '系统尚未加载语音包';
    }
    function speakFrom(i) {
      if (!supported) return;
      if (i >= chunks.length) { speaking = false; paused = false; state = 'done'; idx = -1; paintState(); return; }
      idx = i;
      const u = new SpeechSynthesisUtterance(chunks[i]);
      const v = voices.find((x) => x.name === voiceSel.value);
      if (v) u.voice = v;
      u.lang = v ? v.lang : 'zh-CN';
      u.rate = Number(t27el('ttsRate', root).value) || 1;
      u.pitch = Number(t27el('ttsPitch', root).value) || 1;
      u.volume = Number(t27el('ttsVol', root).value) || 1;
      u.onstart = () => { speaking = true; paused = false; state = 'speaking'; paintState(); };
      u.onend = () => { if (speaking && !paused) speakFrom(i + 1); };
      u.onerror = (e) => {
        if (e && (e.error === 'interrupted' || e.error === 'canceled')) return;
        speaking = false; paused = false; state = 'idle';
        showErr('朗读失败：' + (e && e.error ? e.error : '未知错误'));
        paintState();
      };
      synth.speak(u);
      paintState();
    }
    function start() {
      showErr('');
      if (!supported) { showErr('当前浏览器不支持 Web Speech 语音合成，请使用最新版 Chrome / Edge / Safari。'); return; }
      synth.cancel();
      chunks = splitChunks(textEl.value);
      if (!chunks.length) { showErr('请先输入要朗读的文字。'); return; }
      speaking = true; paused = false; state = 'speaking';
      speakFrom(0);
    }
    function stop() {
      if (!supported) return;
      synth.cancel();
      speaking = false; paused = false; idx = -1; state = 'idle'; paintState();
    }
    function togglePause() {
      if (!supported || !speaking) return;
      if (!paused) { synth.pause(); paused = true; state = 'paused'; }
      else { synth.resume(); paused = false; state = 'speaking'; }
      paintState();
    }
    function updateCount() {
      const n = textEl.value.length;
      t27el('ttsCount', root).textContent = n + ' 字';
      if (!speaking) { chunks = splitChunks(textEl.value); if (state !== 'done') paintState(); }
    }
    if (!supported) { showErr('当前浏览器不支持 Web Speech 语音合成，请使用最新版桌面浏览器。'); }
    loadVoices();
    if (supported && typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', loadVoices);
    t27el('ttsText', root).addEventListener('input', K.debounce(updateCount, 160));
    ['ttsRate', 'ttsPitch', 'ttsVol'].forEach((id) => t27el(id, root).addEventListener('input', () => {
      if (id === 'ttsRate') t27el('ttsRateVal', root).textContent = Number(t27el(id, root).value).toFixed(1) + '×';
      if (id === 'ttsPitch') t27el('ttsPitchVal', root).textContent = Number(t27el(id, root).value).toFixed(1);
      if (id === 'ttsVol') t27el('ttsVolVal', root).textContent = Math.round(Number(t27el(id, root).value) * 100) + '%';
    }));
    t27el('ttsSpeak', root).addEventListener('click', start);
    t27el('ttsPause', root).addEventListener('click', togglePause);
    t27el('ttsStop', root).addEventListener('click', stop);
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-tts]') : null;
      if (!b) return;
      stop(); textEl.value = b.dataset.tts; updateCount();
    });
    updateCount();
    return function cleanup() { if (supported) synth.cancel(); };
  };

  /* ---------- 简体繁体转换 ---------- */
  BT.zhconvert = function (root, ctx) {
    const PAIRS = ('爱愛 碍礙 袄襖 坝壩 罢罷 摆擺 败敗 办辦 帮幫 宝寶 报報 币幣 毕畢 边邊 变變 标標 宾賓 补補 财財 参參 惨慘 灿燦 苍蒼 层層 搀攙 谗讒 馋饞 缠纏 忏懺 偿償 厂廠 车車 彻徹 尘塵 衬襯 称稱 惩懲 迟遲 冲衝 虫蟲 宠寵 筹籌 丑醜 处處 触觸 传傳 疮瘡 闯闖 创創 锤錘 纯純 词詞 辞辭 聪聰 从從 丛叢 凑湊 窜竄 错錯 达達 带帶 贷貸 担擔 单單 胆膽 弹彈 档檔 导導 岛島 灯燈 邓鄧 敌敵 递遞 缔締 点點 电電 垫墊 钓釣 调調 谍諜 叠疊 顶頂 订訂 东東 动動 冻凍 栋棟 斗鬥 独獨 读讀 赌賭 镀鍍 断斷 缎緞 对對 队隊 吨噸 顿頓 夺奪 堕墮 鹅鵝 额額 恶惡 饿餓 儿兒 尔爾 饵餌 贰貳 发發 矾礬 烦煩 范範 贩販 饭飯 访訪 纺紡 飞飛 废廢 费費 纷紛 坟墳 奋奮 愤憤 粪糞 丰豐 风風 枫楓 疯瘋 锋鋒 冯馮 缝縫 讽諷 凤鳳 肤膚 妇婦 复復 该該 盖蓋 钙鈣 赶趕 冈岡 刚剛 钢鋼 岗崗 纲綱 镐鎬 阁閣 个個 给給 巩鞏 贡貢 沟溝 构構 购購 够夠 蛊蠱 顾顧 关關 观觀 馆館 惯慣 广廣 归歸 龟龜 规規 国國 过過 汉漢 号號 轰轟 红紅 护護 沪滬 户戶 华華 画畫 话話 怀懷 坏壞 欢歡 环環 还還 换換 唤喚 焕煥 黄黃 挥揮 辉輝 汇匯 会會 贿賄 秽穢 浑渾 货貨 获獲 祸禍 击擊 机機 积積 饥飢 迹跡 绩績 济濟 际際 剂劑 计計 记記 纪紀 继繼 夹夾 颊頰 荚莢 价價 驾駕 歼殲 坚堅 监監 艰艱 拣揀 俭儉 检檢 减減 荐薦 鉴鑒 见見 舰艦 剑劍 键鍵 渐漸 溅濺 践踐 贱賤 讲講 奖獎 桨槳 酱醬 胶膠 阶階 节節 洁潔 结結 届屆 紧緊 谨謹 进進 尽盡 劲勁 径徑 经經 惊驚 竞競 净淨 旧舊 驹駒 举舉 惧懼 剧劇 据據 锯鋸 觉覺 绝絕 军軍 骏駿 开開 凯凱 壳殼 课課 垦墾 恳懇 库庫 夸誇 块塊 宽寬 矿礦 亏虧 扩擴 阔闊 蜡蠟 来來 兰蘭 拦攔 栏欄 烂爛 劳勞 涝澇 乐樂 垒壘 类類 泪淚 篱籬 离離 礼禮 丽麗 厉厲 励勵 历歷 联聯 连連 莲蓮 怜憐 炼煉 练練 粮糧 两兩 辆輛 疗療 辽遼 猎獵 临臨 邻鄰 灵靈 岭嶺 领領 刘劉 龙龍 楼樓 卢盧 虏虜 鲁魯 陆陸 录錄 虑慮 乱亂 轮輪 罗羅 萝蘿 络絡 妈媽 马馬 码碼 骂罵 吗嗎 买買 卖賣 迈邁 脉脈 蛮蠻 满滿 猫貓 贸貿 么麼 门門 闷悶 们們 梦夢 弥彌 谜謎 觅覓 绵綿 庙廟 灭滅 悯憫 鸣鳴 铭銘 谬謬 谋謀 亩畝 脑腦 恼惱 闹鬧 内內 拟擬 腻膩 酿釀 鸟鳥 宁寧 农農 浓濃 欧歐 盘盤 赔賠 喷噴 鹏鵬 骗騙 飘飄 贫貧 频頻 凭憑 评評 苹蘋 泼潑 铺鋪 朴樸 谱譜 齐齊 骑騎 岂豈 启啟 气氣 弃棄 迁遷 签簽 钱錢 谦謙 潜潛 浅淺 枪槍 强強 墙牆 抢搶 桥橋 侨僑 亲親 轻輕 倾傾 庆慶 穷窮 琼瓊 区區 驱驅 权權 劝勸 却卻 确確 让讓 扰擾 热熱 认認 荣榮 软軟 锐銳 洒灑 伞傘 丧喪 扫掃 涩澀 杀殺 纱紗 晒曬 删刪 闪閃 陕陝 赡贍 伤傷 赏賞 烧燒 绍紹 设設 绅紳 审審 婶嬸 肾腎 渗滲 声聲 绳繩 胜勝 圣聖 师師 狮獅 湿濕 诗詩 时時 实實 蚀蝕 识識 势勢 适適 释釋 饰飾 视視 试試 寿壽 书書 术術 树樹 帅帥 双雙 谁誰 税稅 顺順 说說 丝絲 饲飼 苏蘇 诉訴 虽雖 随隨 岁歲 孙孫 损損 缩縮 琐瑣 锁鎖 台臺 态態 摊攤 贪貪 谈談 坛壇 叹嘆 汤湯 涛濤 讨討 腾騰 题題 体體 条條 铁鐵 听聽 厅廳 头頭 图圖 涂塗 团團 椭橢 洼窪 袜襪 弯彎 湾灣 顽頑 万萬 网網 韦韋 违違 围圍 为為 维維 伟偉 纬緯 卫衛 温溫 闻聞 稳穩 问問 窝窩 乌烏 无無 芜蕪 吴吳 坞塢 雾霧 务務 牺犧 习習 铣銑 戏戲 细細 虾蝦 吓嚇 鲜鮮 纤纖 咸鹹 贤賢 现現 献獻 县縣 线線 宪憲 乡鄉 详詳 响響 项項 萧蕭 销銷 晓曉 啸嘯 协協 挟挾 携攜 胁脅 写寫 泻瀉 谢謝 锌鋅 兴興 汹洶 锈鏽 绣繡 虚虛 嘘噓 须須 许許 绪緒 续續 轩軒 悬懸 选選 癣癬 寻尋 训訓 讯訊 逊遜 压壓 鸦鴉 鸭鴨 哑啞 亚亞 讶訝 烟煙 盐鹽 严嚴 颜顏 阎閻 艳艷 厌厭 砚硯 谚諺 验驗 鸯鴦 杨楊 扬揚 疡瘍 阳陽 痒癢 养養 样樣 钥鑰 药藥 爷爺 页頁 业業 叶葉 医醫 仪儀 遗遺 亿億 忆憶 义義 议議 谊誼 译譯 异異 荫蔭 银銀 饮飲 隐隱 樱櫻 婴嬰 鹰鷹 应應 营營 蝇蠅 赢贏 颖穎 哟喲 拥擁 佣傭 踊踴 优優 忧憂 邮郵 犹猶 游遊 与與 屿嶼 语語 誉譽 预預 狱獄 鸳鴛 渊淵 园園 员員 圆圓 缘緣 远遠 愿願 约約 跃躍 岳嶽 云雲 郧鄖 运運 蕴蘊 韵韻 杂雜 灾災 载載 攒攢 暂暫 赞讚 脏髒 凿鑿 枣棗 责責 择擇 则則 泽澤 贼賊 赠贈 扎紮 闸閘 诈詐 斋齋 债債 毡氈 盏盞 斩斬 辗輾 战戰 张張 涨漲 帐帳 账賬 赵趙 这這 贞貞 针針 侦偵 诊診 阵陣 挣掙 睁睜 争爭 帧幀 郑鄭 证證 织織 职職 执執 纸紙 挚摯 掷擲 帜幟 质質 钟鐘 终終 种種 众眾 皱皺 昼晝 骤驟 猪豬 诸諸 烛燭 嘱囑 筑築 铸鑄 驻駐 专專 转轉 赚賺 桩樁 装裝 妆妝 壮壯 状狀 锥錐 坠墜 缀綴 准準 浊濁 兹茲 资資 渍漬 踪蹤 总總 纵縱 邹鄒 组組 钻鑽 标標').trim().split(/\s+/).filter(Boolean);
    const S2T = {}, T2S = {};
    PAIRS.forEach((p) => { if (p.length === 2) { S2T[p[0]] = p[1]; T2S[p[1]] = p[0]; } });
    Object.assign(T2S, { '裡': '里', '麵': '面', '颱': '台', '幹': '干', '乾': '干', '製': '制', '複': '复', '髮': '发', '臺': '台', '隻': '只', '衹': '只', '穀': '谷', '鬆': '松', '係': '系', '繫': '系', '曆': '历', '夥': '伙', '瞭': '了', '錶': '表', '鬥': '斗' });
    const S2T_POST = { '頭發': '頭髮', '理發': '理髮', '發型': '髮型', '長發': '長髮', '短發': '短髮', '白發': '白髮', '金發': '金髮', '黑發': '黑髮', '秀發': '秀髮', '發絲': '髮絲', '復制': '複製', '復數': '複數', '復雜': '複雜', '重復': '重複', '復習': '複習', '復印': '複印', '復姓': '複姓', '答復': '答覆', '臺風': '颱風', '臺階': '臺階' };
    const T2S_POST = { '答覆': '答复', '複製': '复制', '複雜': '复杂', '重複': '重复', '複習': '复习', '複印': '复印', '頭髮': '头发', '理髮': '理发', '髮型': '发型' };
    const TW = [['軟件', '軟體'], ['網絡', '網路'], ['服務器', '伺服器'], ['信息', '資訊'], ['打印', '列印'], ['鼠標', '滑鼠'], ['視頻', '影片'], ['文件', '檔案'], ['保存', '儲存'], ['加載', '載入'], ['默認', '預設'], ['設置', '設定'], ['支持', '支援'], ['博客', '部落格'], ['短信', '簡訊'], ['出租車', '計程車'], ['土豆', '馬鈴薯'], ['酸奶', '優格'], ['盒飯', '便當'], ['方便麵', '泡麵'], ['屏幕', '螢幕']];
    const SAMPLE = '打开百宝箱，顺手解决小麻烦。\n软件与网络让生活更方便，头发也要好好打理。\n这里可以转换简体与繁体中文，支持台湾用语习惯。';
    root.innerHTML = `
      <div class="panel">
        <div class="seg" id="zcDir">
          <button type="button" class="is-active" data-dir="s2t">简体 → 繁体</button>
          <button type="button" data-dir="t2s">繁体 → 简体</button>
        </div>
        <div class="v27-grid-2">
          <div class="field"><label class="field-label" for="zcIn">原文 <span id="zcInMeta">0 字</span></label><textarea class="textarea textarea-mono" id="zcIn" spellcheck="false"></textarea></div>
          <div class="field"><label class="field-label" for="zcOut">转换结果 <span id="zcOutMeta">0 字</span></label><textarea class="textarea textarea-mono" id="zcOut" spellcheck="false" readonly></textarea></div>
        </div>
        <div class="opt-bar">
          <label class="switch" for="zcTw"><input type="checkbox" id="zcTw"><span class="switch-track" aria-hidden="true"></span><span>启用台湾用语习惯（双向生效：软件 ⇄ 軟體）</span></label>
          <div class="panel-actions">
            <button class="btn btn-primary btn-sm" type="button" id="zcCopy">复制结果</button>
            <button class="btn btn-ghost btn-sm" type="button" id="zcDownload">下载 TXT</button>
            <button class="btn btn-ghost btn-sm" type="button" id="zcSample">载入示例</button>
            <button class="btn btn-ghost btn-sm" type="button" id="zcClear">清空</button>
          </div>
        </div>
        <div class="stat-tiles" id="zcStats"></div>
        <div class="alert alert-info">使用内置常用简繁对照表（逐字转换 + 常见多义 / 地域词修正），覆盖日常 95% 以上用字；不做整句翻译。开启「台湾用语习惯」后，简体转繁体时把“软件 → 軟體、网络 → 網路、信息 → 資訊”等替换为台湾常用说法；繁体转简体时反向还原为大陆常用词。专有名词与多音字可能需要人工校对。</div>
      </div>`;
    let dir = 's2t';
    const inEl = t27el('zcIn', root), outEl = t27el('zcOut', root);
    function convert(text) {
      const post = dir === 's2t' ? S2T_POST : T2S_POST;
      const map = dir === 's2t' ? S2T : T2S;
      let s = String(text || '');
      let changed = 0;
      let out = '';
      for (const ch of s) {
        const n = map[ch];
        if (n && n !== ch) { out += n; changed++; } else out += ch;
      }
      Object.keys(post).forEach((k) => { if (out.indexOf(k) >= 0) { out = out.split(k).join(post[k]); } });
      if (t27el('zcTw', root).checked) { if (dir === 's2t') { TW.forEach(([a, b]) => { if (out.indexOf(a) >= 0) out = out.split(a).join(b); }); } else { TW.forEach(([a, b]) => { const bSimp = [...b].map((ch) => T2S[ch] || ch).join(''); const aSimp = [...a].map((ch) => T2S[ch] || ch).join(''); if (out.indexOf(bSimp) >= 0) out = out.split(bSimp).join(aSimp); }); } }
      return { out, changed };
    }
    function render() {
      const src = inEl.value;
      const r = convert(src);
      outEl.value = r.out;
      t27el('zcInMeta', root).textContent = src.length + ' 字';
      t27el('zcOutMeta', root).textContent = r.out.length + ' 字';
      t27el('zcStats', root).innerHTML = K.statTiles([
        ['原文长度', src.length + ' 字', '按字符计'],
        ['转换字符', r.changed + ' 字', '已替换的汉字'],
        ['输出长度', r.out.length + ' 字', dir === 's2t' ? '简体 → 繁体' : '繁体 → 简体'],
        ['台湾用语', t27el('zcTw', root).checked ? '已启用' : '未启用', dir === 's2t' ? '软件 → 軟體' : '軟體 → 软件'],
      ], 0);
    }
    root.querySelectorAll('#zcDir button').forEach((b) => b.addEventListener('click', () => {
      dir = b.dataset.dir;
      root.querySelectorAll('#zcDir button').forEach((x) => x.classList.toggle('is-active', x === b));
      render();
    }));
    inEl.addEventListener('input', K.debounce(render, 120));
    t27el('zcTw', root).addEventListener('change', render);
    t27el('zcCopy', root).addEventListener('click', () => ctx.copy(outEl.value, '转换结果已复制'));
    t27el('zcDownload', root).addEventListener('click', () => ctx.download(dir === 's2t' ? 'zh-converted-traditional.txt' : 'zh-converted-simplified.txt', outEl.value, 'text/plain;charset=utf-8'));
    t27el('zcSample', root).addEventListener('click', () => { inEl.value = SAMPLE; render(); });
    t27el('zcClear', root).addEventListener('click', () => { inEl.value = ''; render(); inEl.focus(); });
    inEl.value = SAMPLE;
    render();
  };

  /* ---------- 文字转拼音 ---------- */
  BT.pinyin = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-error" id="pyError" hidden></div>
        <div class="v27-grid-2">
          <div class="field"><label class="field-label" for="pyIn">中文文本 <span id="pyInMeta">0 字</span></label><textarea class="textarea textarea-mono" id="pyIn" rows="7" spellcheck="false">打开百宝箱，顺手解决小麻烦。\ncfi.ccwu.cc 极客工具盒，2026 年也要高效。</textarea></div>
          <div class="field"><label class="field-label" for="pyOut">拼音结果 <span id="pyOutMeta">—</span></label><textarea class="textarea textarea-mono" id="pyOut" rows="7" spellcheck="false" readonly></textarea></div>
        </div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="pyStyle">拼音样式</label><select class="select select-sm" id="pyStyle"><option value="tone" selected>带声调（nǐ hǎo）</option><option value="num">数字声调（ni3 hao3）</option><option value="none">不带声调（ni hao）</option><option value="initial">仅首字母（n h）</option></select></div>
          <div class="field opt-field"><label class="field-label" for="pySep">音节分隔</label><select class="select select-sm" id="pySep"><option value=" " selected>空格</option><option value="-">短横线 -</option><option value="">不分隔</option><option value="'">撇号 '</option></select></div>
          <label class="switch" for="pyCap"><input type="checkbox" id="pyCap"><span class="switch-track" aria-hidden="true"></span><span>每词首字母大写</span></label>
          <label class="switch" for="pyKeep"><input type="checkbox" id="pyKeep" checked><span class="switch-track" aria-hidden="true"></span><span>保留英文 / 数字 / 标点</span></label>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="pyCopy">复制拼音</button>
          <button class="btn btn-ghost btn-sm" type="button" id="pyDownload">下载 TXT</button>
          <button class="btn btn-ghost btn-sm" type="button" id="pyClear">清空</button>
          <span class="v27-note">多音字默认取最常用读音，可在结果中手动调整。</span>
        </div>
        <div class="stat-tiles" id="pyStats"></div>
        <div class="alert alert-info">拼音字典来自内置离线常用字表（约 2 万汉字），完全在浏览器本地转换，不会把文本发送到网络。带声调样式使用标准拼音声调符号；数字声调把 1–4 声标在音节末尾，轻声不标数字。</div>
      </div>`;
    const TONE_MAP = { 'ā': ['a', '1'], 'á': ['a', '2'], 'ǎ': ['a', '3'], 'à': ['a', '4'], 'ē': ['e', '1'], 'é': ['e', '2'], 'ě': ['e', '3'], 'è': ['e', '4'], 'ī': ['i', '1'], 'í': ['i', '2'], 'ǐ': ['i', '3'], 'ì': ['i', '4'], 'ō': ['o', '1'], 'ó': ['o', '2'], 'ǒ': ['o', '3'], 'ò': ['o', '4'], 'ū': ['u', '1'], 'ú': ['u', '2'], 'ǔ': ['u', '3'], 'ù': ['u', '4'], 'ǖ': ['ü', '1'], 'ǘ': ['ü', '2'], 'ǚ': ['ü', '3'], 'ǜ': ['ü', '4'] };
    function toNumber(py) {
      let tone = '';
      let out = '';
      for (const ch of py) { if (TONE_MAP[ch]) { out += TONE_MAP[ch][0]; tone = TONE_MAP[ch][1]; } else out += ch; }
      return out + (tone || '');
    }
    function toPlain(py) { let out = ''; for (const ch of py) out += TONE_MAP[ch] ? TONE_MAP[ch][0] : ch; return out; }
    const inEl = t27el('pyIn', root), outEl = t27el('pyOut', root);
    function render() {
      const dict = window.BOX_PINYIN;
      const err = t27el('pyError', root);
      if (!dict) { err.textContent = '拼音字典尚未加载，请刷新页面重试。'; err.hidden = false; return; }
      err.hidden = true;
      const style = t27el('pyStyle', root).value;
      const sep = t27el('pySep', root).value;
      const cap = t27el('pyCap', root).checked;
      const keep = t27el('pyKeep', root).checked;
      const src = inEl.value;
      const out = [];
      let buf = [], han = 0, totalPy = 0, missing = 0;
      const fmt = (py) => {
        let s = py;
        if (style === 'num') s = toNumber(py);
        else if (style === 'none') s = toPlain(py);
        else if (style === 'initial') s = toPlain(py).charAt(0);
        if (cap) s = s.charAt(0).toUpperCase() + s.slice(1);
        return s;
      };
      const flush = () => { if (buf.length) { out.push(buf.join(sep)); buf = []; } };
      for (const ch of src) {
        if (dict[ch]) {
          han++; totalPy++;
          buf.push(fmt(dict[ch]));
        } else if (/[\u3400-\u4DBF]/.test(ch) || /[\u4E00-\u9FFF]/.test(ch)) {
          han++; missing++;
          if (keep) { flush(); out.push(ch); } else { buf.push('?'); }
        } else {
          flush();
          if (keep) out.push(ch);
          else if (/\s/.test(ch)) out.push(' ');
        }
      }
      flush();
      const text = out.join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
      outEl.value = text;
      t27el('pyInMeta', root).textContent = src.length + ' 字符';
      t27el('pyOutMeta', root).textContent = text.length + ' 字符';
      const coverage = han ? ((han - missing) / han * 100) : 100;
      t27el('pyStats', root).innerHTML = K.statTiles([
        ['汉字数量', han + ' 字', 'CJK 汉字统计'],
        ['拼音音节', totalPy + ' 个', '样式：' + ({ tone: '带声调', num: '数字声调', none: '不带声调', initial: '首字母' }[style])],
        ['字库覆盖', coverage.toFixed(1) + '%', missing ? missing + ' 字未收录' : '全部命中内置字库'],
        ['输出长度', text.length + ' 字符', '分隔符：' + (sep === '' ? '无' : sep === ' ' ? '空格' : sep)],
      ], 0);
    }
    ['pyStyle', 'pySep', 'pyCap', 'pyKeep'].forEach((id) => t27el(id, root).addEventListener('change', render));
    inEl.addEventListener('input', K.debounce(render, 120));
    t27el('pyCopy', root).addEventListener('click', () => ctx.copy(outEl.value, '拼音已复制'));
    t27el('pyDownload', root).addEventListener('click', () => ctx.download('pinyin.txt', outEl.value, 'text/plain;charset=utf-8'));
    t27el('pyClear', root).addEventListener('click', () => { inEl.value = ''; render(); inEl.focus(); });
    render();
  };

  /* ---------- 火星文翻译 ---------- */
  BT.mars = function (root, ctx) {
    const PAIRS = '我莪 你伱 他怹 的の 是湜 在茬 有洧 不卟 了嘞 很佷 就僦 这適 个個 人亼 心鈊 爱噯 想缃 会噲 说説 话話 天兲 气氣 时溡 间間 到菿 么嚒 吗嗎 啊锕 哈蛤 一① 二② 三③ 四④ 五⑤ 六⑥ 七⑦ 八⑧ 九⑨ 十⑩ 百佰 千仟 万萬 为爲 因因 所所 以苡 但但 还還 喜喜 欢懽 没没 可岢 知倁 道道 自自 己己 期期 待待 女女 孩孩 子子 男男 生氵 死迉 泪淚 笑筄 哭哭 美羙 丑醜 帅帥 哥滒 姐妲 弟弚 妹魅 爱噯 情情 梦瞢 星暒 月玥 日囸 云雲 雨雨 风風 雪雪 花埖 草艹 树樹 水水 火火 山山 石石 海嗨 天兲 地地 世丗 界堺 中ф 国囯 家傢 学學 校校 老姥 师師 同同 学學 朋朋友友 快筷 乐樂 开開 关關 门閂 窗窓 车車 路ル 走辶 跑跑 飞飛 跳跳 睡睡 醒醒 吃喫 喝喝水水 玩完 游游 戏戱 音音 乐乐 电電 脑腦 网網 络絡 手手 机機 屏屏 幕幙 世丗'.split(/\s+/).filter(Boolean);
    const C2M = {}, M2C = {};
    PAIRS.forEach((p) => { if (p.length === 2) { C2M[p[0]] = p[1]; if (!M2C[p[1]]) M2C[p[1]] = p[0]; } });
    const PHRASES = [['我们', '莪們'], ['你们', '伱們'], ['他们', '怹們'], ['什么', '什嚒'], ['为什么', '为什嚒'], ['喜欢', '喜懽'], ['没有', '没洧'], ['可以', '岢以'], ['知道', '倁道'], ['因为', '因爲'], ['所以', '所苡'], ['但是', '但湜'], ['还是', '还湜'], ['就是', '僦湜'], ['不是', '卟湜'], ['一个', '①個'], ['好的', '好の'], ['朋友', '朋友'], ['同学', '哃學'], ['老师', '姥師'], ['爱你', '噯伱'], ['想你', '缃伱'], ['晚安', '晚安'], ['加油', '加油'], ['快乐', '筷樂'], ['开心', '開鈊'], ['世界', '丗堺'], ['中国', 'ф囯'], ['手机', '手機'], ['电脑', '電腦'], ['网络', '網絡'], ['游戏', '游戱']];
    const M_PHRASES = [['莪們', '我们'], ['伱們', '你们'], ['怹們', '他们'], ['什嚒', '什么'], ['为什嚒', '为什么'], ['喜懽', '喜欢'], ['没洧', '没有'], ['岢以', '可以'], ['倁道', '知道'], ['但湜', '但是'], ['还湜', '还是'], ['僦湜', '就是'], ['卟湜', '不是'], ['①個', '一个'], ['好の', '好的'], ['哃學', '同学'], ['姥師', '老师'], ['噯伱', '爱你'], ['缃伱', '想你'], ['筷樂', '快乐'], ['開鈊', '开心'], ['丗堺', '世界'], ['ф囯', '中国'], ['手機', '手机'], ['電腦', '电脑'], ['網絡', '网络'], ['游戱', '游戏']];
    const SAMPLE = '我想你了，今晚的月亮很好看。\n我们一起去吃好吃的，然后再去看一场电影吧！\n快乐其实很简单，因为有你。';
    root.innerHTML = `
      <div class="panel">
        <div class="seg" id="mrDir">
          <button type="button" class="is-active" data-dir="toMars">普通文本 → 火星文</button>
          <button type="button" data-dir="fromMars">火星文 → 普通文本</button>
        </div>
        <div class="v27-grid-2">
          <div class="field"><label class="field-label" for="mrIn">原文 <span id="mrInMeta">0 字</span></label><textarea class="textarea textarea-mono" id="mrIn" rows="6" spellcheck="false"></textarea></div>
          <div class="field"><label class="field-label" for="mrOut">转换结果 <span id="mrOutMeta">0 字</span></label><textarea class="textarea textarea-mono" id="mrOut" rows="6" spellcheck="false" readonly></textarea></div>
        </div>
        <div class="opt-bar">
          <label class="switch" for="mrDeco"><input type="checkbox" id="mrDeco" checked><span class="switch-track" aria-hidden="true"></span><span>句尾添加装饰符（゛）</span></label>
          <div class="panel-actions">
            <button class="btn btn-primary btn-sm" type="button" id="mrCopy">复制结果</button>
            <button class="btn btn-ghost btn-sm" type="button" id="mrDownload">下载 TXT</button>
            <button class="btn btn-ghost btn-sm" type="button" id="mrSample">载入示例</button>
            <button class="btn btn-ghost btn-sm" type="button" id="mrClear">清空</button>
          </div>
        </div>
        <div class="stat-tiles" id="mrStats"></div>
        <div class="alert alert-info">火星文转换基于本地符号 / 同音 / 形近字映射表，属于趣味文字效果，不是加密，也不适合正式场合；反向转换可能有个别字符无法唯一还原。装饰符会在每段句尾追加“゛”，可随时关闭。</div>
      </div>`;
    let dir = 'toMars';
    const inEl = t27el('mrIn', root), outEl = t27el('mrOut', root);
    function convert(text) {
      let s = String(text || '');
      if (dir === 'toMars') {
        PHRASES.forEach(([a, b]) => { if (s.indexOf(a) >= 0) s = s.split(a).join(b); });
        // phrase replacements may inject mars chars; avoid double-mapping those by mapping remaining chars only
        let out = '';
        for (const ch of s) {
          if (C2M[ch] && '莪伱怹の湜茬洧卟嘞佷僦適個亼鈊噯缃噲説話兲氣溡間菿嚒嗎锕蛤①②③④⑤⑥⑦⑧⑨⑩'.indexOf(ch) < 0) out += C2M[ch];
          else out += ch;
        }
        PHRASES.forEach(([a, b]) => { if (out.indexOf(a) >= 0) out = out.split(a).join(b); });
        if (t27el('mrDeco', root).checked) {
          out = out.split(/\r?\n/).map((line) => {
            const t = line.replace(/\s+$/, '');
            if (!t || /[゛ゞ]$/.test(t)) return line;
            return t.replace(/[。.!！?？~～]+$/, '') + '゛';
          }).join('\n');
        }
        return out;
      }
      let out = s.replace(/゛|ゞ/g, '');
      M_PHRASES.forEach(([a, b]) => { if (out.indexOf(a) >= 0) out = out.split(a).join(b); });
      let res = '';
      for (const ch of out) res += (M2C[ch] || ch);
      M_PHRASES.forEach(([a, b]) => { if (res.indexOf(a) >= 0) res = res.split(a).join(b); });
      return res;
    }
    function render() {
      const r = convert(inEl.value);
      outEl.value = r;
      t27el('mrInMeta', root).textContent = inEl.value.length + ' 字';
      t27el('mrOutMeta', root).textContent = r.length + ' 字';
      t27el('mrStats', root).innerHTML = K.statTiles([
        ['原文长度', inEl.value.length + ' 字', '按字符计'],
        ['输出长度', r.length + ' 字', dir === 'toMars' ? '普通 → 火星文' : '火星文 → 普通'],
        ['装饰符', dir === 'toMars' && t27el('mrDeco', root).checked ? '已开启' : '未开启', '句尾 ゛ / ゞ'],
        ['转换方向', dir === 'toMars' ? '加密趣味模式' : '还原模式', '仅供娱乐'],
      ], 0);
    }
    root.querySelectorAll('#mrDir button').forEach((b) => b.addEventListener('click', () => {
      dir = b.dataset.dir;
      root.querySelectorAll('#mrDir button').forEach((x) => x.classList.toggle('is-active', x === b));
      t27el('mrDeco', root).disabled = dir !== 'toMars';
      render();
    }));
    inEl.addEventListener('input', K.debounce(render, 120));
    t27el('mrDeco', root).addEventListener('change', render);
    t27el('mrCopy', root).addEventListener('click', () => ctx.copy(outEl.value, '转换结果已复制'));
    t27el('mrDownload', root).addEventListener('click', () => ctx.download(dir === 'toMars' ? 'mars-text.txt' : 'normal-text.txt', outEl.value, 'text/plain;charset=utf-8'));
    t27el('mrSample', root).addEventListener('click', () => { inEl.value = dir === 'toMars' ? SAMPLE : '莪想伱嘞，今晚の玥亮很好看゛'; render(); });
    t27el('mrClear', root).addEventListener('click', () => { inEl.value = ''; render(); inEl.focus(); });
    inEl.value = SAMPLE;
    render();
  };

  /* ---------- 零宽隐写（增强 zw 工具） ---------- */
  (function enhanceZw() {
    const orig = BT.zw;
    if (typeof orig !== 'function') return;
    const ZERO = '\u200B', ONE = '\u200C';
    const START = [ZERO, ONE, ZERO, ONE, ZERO, ONE, ZERO, ONE];
    const END = [ONE, ZERO, ONE, ZERO, ONE, ZERO, ONE, ZERO];
    function bytesToBits(bytes) { const bits = []; for (let i = 0; i < bytes.length; i++) for (let b = 7; b >= 0; b--) bits.push((bytes[i] >> b) & 1); return bits; }
    function encodeZeroWidth(secret) {
      const bytes = new TextEncoder().encode(String(secret || ''));
      if (bytes.length > 8000) throw new Error('隐藏内容过长（最大约 8KB 文本），请缩短后再试。');
      const bits = [];
      const len = bytes.length;
      for (let b = 15; b >= 0; b--) bits.push((len >> b) & 1);
      bytesToBits(bytes).forEach((b) => bits.push(b));
      const prefix = START.join('');
      let payload = '';
      bits.forEach((b) => { payload += b ? ONE : ZERO; });
      return prefix + payload + END.join('');
    }
    function decodeZeroWidth(text) {
      const s = String(text || '');
      const startStr = START.join(''), endStr = END.join('');
      const start = s.indexOf(startStr);
      if (start < 0) throw new Error('没有找到隐藏内容标记（仅支持由本工具「零宽隐写」生成的文本）。');
      const bodyStart = start + startStr.length;
      const body = s.slice(bodyStart).replace(/[^\u200B\u200C]/g, '');
      if (body.length < 16) throw new Error('隐藏内容为空或长度不足。');
      const bits = [];
      for (let i = 0; i < body.length; i++) bits.push(body[i] === ONE ? 1 : 0);
      let len = 0;
      for (let i = 0; i < 16; i++) len = (len << 1) | bits[i];
      if (len <= 0 || len > 8000) throw new Error('隐藏内容长度字段异常，可能不是本工具的格式。');
      const need = 16 + len * 8;
      if (bits.length < need) throw new Error('隐藏内容不完整，文本可能在复制时丢失了不可见字符。');
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        let v = 0;
        for (let b = 0; b < 8; b++) v = (v << 1) | bits[16 + i * 8 + b];
        bytes[i] = v;
      }
      try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
      catch (e) { throw new Error('隐藏内容解码失败，可能被修改或损坏。'); }
    }
    BT.zw = function (root, ctx) {
      orig.call(BT, root, ctx);
      const wrap = document.createElement('div');
      wrap.className = 'panel';
      wrap.style.marginTop = '20px';
      wrap.innerHTML = `
        <div class="panel-row"><div><span class="v27-tag v27-tag-acid">新增 · 零宽隐写</span> <strong>把一段文字藏进零宽字符里</strong></div><span class="v27-note">基于 ZWSP / ZWNJ 的明文隐写，非加密</span></div>
        <div class="v27-grid-2">
          <div class="v27-stack">
            <div class="field"><label class="field-label" for="zwsCover">表面文本 <span>正常显示给别人看的内容</span></label><textarea class="textarea textarea-mono" id="zwsCover" rows="4" spellcheck="false">这是一段看起来很普通的文本，打开百宝箱，顺手解决小麻烦。</textarea></div>
            <div class="field"><label class="field-label" for="zwsSecret">要隐藏的秘密内容 <span id="zwsSecretMeta">0 字 · 0 字节</span></label><textarea class="textarea textarea-mono" id="zwsSecret" rows="4" spellcheck="false" placeholder="输入只想让特定的人看到的内容…">cfi.ccwu.cc — 打开就能用的极客工具盒</textarea></div>
            <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="zwsEnc">生成隐写文本</button><button class="btn btn-ghost btn-sm" type="button" id="zwsClear">清空</button></div>
            <div class="field"><label class="field-label" for="zwsOut">隐写后的文本 <span>复制它并发送</span></label><textarea class="textarea textarea-mono" id="zwsOut" rows="5" spellcheck="false" readonly></textarea></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="zwsCopy">复制隐写文本</button></div>
          </div>
          <div class="v27-stack">
            <div class="field"><label class="field-label" for="zwsIn">粘贴收到的隐写文本 <span>看起来和普通文字一样</span></label><textarea class="textarea textarea-mono" id="zwsIn" rows="5" spellcheck="false" placeholder="把带有零宽字符的文本粘贴到这里…"></textarea></div>
            <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="zwsDec">提取隐藏内容</button><button class="btn btn-ghost btn-sm" type="button" id="zwsFill">用左侧结果测试</button></div>
            <div class="field"><label class="field-label" for="zwsRes">提取结果</label><textarea class="textarea textarea-mono" id="zwsRes" rows="5" spellcheck="false" readonly placeholder="隐藏内容会显示在这里"></textarea></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="zwsCopyRes">复制隐藏内容</button></div>
          </div>
        </div>
        <div class="alert alert-error" id="zwsErr" hidden></div>
        <div class="alert alert-info">原理：把 UTF-8 字节转成二进制，用零宽空格 U+200B 表示 0、零宽非连接符 U+200C 表示 1，并加上起始 / 结束标记与长度字段。它只是“看不见的明文”，不是加密，不能用来传输密码等敏感信息；某些聊天软件会自动清理零宽字符，导致提取失败。</div>`;
      root.appendChild(wrap);
      const err = wrap.querySelector('#zwsErr');
      const secretEl = wrap.querySelector('#zwsSecret'), outEl = wrap.querySelector('#zwsOut'), inEl = wrap.querySelector('#zwsIn'), resEl = wrap.querySelector('#zwsRes');
      const show = (m) => { err.textContent = m || ''; err.hidden = !m; };
      function syncMeta() { wrap.querySelector('#zwsSecretMeta').textContent = secretEl.value.length + ' 字 · ' + new TextEncoder().encode(secretEl.value).length + ' 字节'; }
      secretEl.addEventListener('input', syncMeta);
      wrap.querySelector('#zwsEnc').addEventListener('click', () => {
        show('');
        try {
          const cover = wrap.querySelector('#zwsCover').value;
          const code = encodeZeroWidth(secretEl.value);
          outEl.value = cover + code;
          ctx.toast('隐写文本已生成，复制后发送即可');
        } catch (e) { show(e.message); }
      });
      wrap.querySelector('#zwsClear').addEventListener('click', () => { wrap.querySelector('#zwsCover').value = ''; secretEl.value = ''; outEl.value = ''; show(''); syncMeta(); });
      wrap.querySelector('#zwsCopy').addEventListener('click', () => ctx.copy(outEl.value, outEl.value ? '隐写文本已复制（请确保完整复制）' : '请先生成隐写文本'));
      wrap.querySelector('#zwsDec').addEventListener('click', () => {
        show('');
        try { resEl.value = decodeZeroWidth(inEl.value); ctx.toast('已提取隐藏内容'); }
        catch (e) { resEl.value = ''; show(e.message); }
      });
      wrap.querySelector('#zwsFill').addEventListener('click', () => { if (!outEl.value) { show('请先生成隐写文本。'); return; } inEl.value = outEl.value; show(''); });
      wrap.querySelector('#zwsCopyRes').addEventListener('click', () => ctx.copy(resEl.value, resEl.value ? '隐藏内容已复制' : '暂无可复制内容'));
      syncMeta();
    };
  })();

})();