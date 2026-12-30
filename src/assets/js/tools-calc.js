/* Calc / convert tools: base, roman, rmb, urlcodec, bytes, textcase,
   percent, loan, bmi, datecalc, compound. Own implementation. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  /* ---------------- shared helpers ---------------- */
  const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

  function parseNum(el, label) {
    const v = Number(String(el.value).trim());
    if (el.value === '' || !isFinite(v)) throw new Error(label + '请输入有效数字');
    return v;
  }
  function trimNum(n, digits) {
    if (!isFinite(n)) return '-';
    if (n === 0) return '0';
    let s = Number(n.toPrecision(digits || 12)).toString();
    return s;
  }
  const fmtMoney = (n) => '¥' + Number(n).toLocaleString('zh-CN', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
  const fmtInt = (n) => Number(n).toLocaleString('zh-CN');

  /* ---------------- 1. base ---------------- */
  function parseBigIntBase(str, base) {
    let s = String(str).trim().toLowerCase().replace(/[\s_]/g, '');
    if (!s) return null;
    let neg = false;
    if (s[0] === '-' || s[0] === '+') { neg = s[0] === '-'; s = s.slice(1); }
    if (base === 16 && s.startsWith('0x')) s = s.slice(2);
    if (base === 2 && s.startsWith('0b')) s = s.slice(2);
    if (base === 8 && s.startsWith('0o')) s = s.slice(2);
    if (!s) throw new Error('请输入数字');
    let val = 0n;
    const B = BigInt(base);
    for (const ch of s) {
      const d = DIGITS.indexOf(ch);
      if (d < 0 || d >= base) {
        throw new Error('字符「' + ch + '」不是 ' + base + ' 进制的有效数字');
      }
      val = val * B + BigInt(d);
    }
    return neg ? -val : val;
  }
  const bigToBase = (val, base) => val.toString(base).toUpperCase();

  window.BOX_TOOLS.base = function (root, T) {
    const err = T.errorBox();
    const fields = [
      ['十进制 (10)', 10], ['二进制 (2)', 2], ['八进制 (8)', 8], ['十六进制 (16)', 16],
    ].map(([label, base]) => ({ label, base, el: T.input('text', '输入' + label, '') }));
    fields[0].el.value = '255';

    function syncFrom(src) {
      err.clear();
      try {
        const val = parseBigIntBase(src.el.value, src.base);
        fields.forEach((f) => { if (f !== src) f.el.value = val == null ? '' : bigToBase(val, f.base); });
      } catch (e) { err.show(e.message); }
    }
    fields.forEach((f) => T.onInput([f.el], () => syncFrom(f)));

    // arbitrary base
    const anyIn = T.input('text', '任意进制数字，如 zz', 'zz');
    const fromBase = T.input('number', '2–36', '36');
    const toBase = T.input('number', '2–36', '10');
    [fromBase, toBase].forEach((el) => { el.min = 2; el.max = 36; el.step = 1; });
    const anyOut = T.resultBox('转换结果');
    const anyErr = T.errorBox();
    function runAny() {
      anyErr.clear();
      try {
        const fb = parseNum(fromBase, '源进制');
        const tb = parseNum(toBase, '目标进制');
        if (!Number.isInteger(fb) || fb < 2 || fb > 36) throw new Error('源进制须为 2–36 的整数');
        if (!Number.isInteger(tb) || tb < 2 || tb > 36) throw new Error('目标进制须为 2–36 的整数');
        const val = parseBigIntBase(anyIn.value, fb);
        anyOut.set(val == null ? '' : bigToBase(val, tb));
      } catch (e) { anyOut.set(''); anyErr.show(e.message); }
    }
    T.onInput([anyIn, fromBase, toBase], runAny);

    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: '常用进制 · 四框联动（支持大整数）' }),
        T.field(fields[0].label, fields[0].el),
        T.field(fields[1].label, fields[1].el),
      ]),
      T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: '改任意一框，其余自动更新' }),
        T.field(fields[2].label, fields[2].el),
        T.field(fields[3].label, fields[3].el),
      ]),
    ]));
    root.appendChild(err.el);
    root.appendChild(T.h('div', { class: 'pane', style: 'margin-top:16px' }, [
      T.h('div', { class: 'pane-label', text: '任意进制转换（2–36）' }),
      T.h('div', { class: 'row wrap' }, [
        T.field('输入数字', anyIn),
        T.field('源进制', fromBase),
        T.field('目标进制', toBase),
      ]),
      anyOut.el,
      T.h('div', { class: 'row', style: 'margin-top:10px' }, [
        T.copyBtn(() => anyOut.el.textContent),
      ]),
      anyErr.el,
      T.h('p', { class: 'hint', text: '字母不区分大小写；支持负数与 0x / 0b / 0o 前缀；内部用 BigInt 计算，超长整数也不会丢精度。' }),
    ]));
    syncFrom(fields[0]);
    runAny();
  };

  /* ---------------- 2. roman ---------------- */
  const ROMAN_TABLE = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  function toRoman(n) {
    if (!Number.isInteger(n) || n < 1 || n > 3999) throw new Error('阿拉伯数字须为 1–3999 的整数');
    let out = '';
    for (const [v, s] of ROMAN_TABLE) while (n >= v) { out += s; n -= v; }
    return out;
  }
  function fromRoman(str) {
    const s = String(str).trim().toUpperCase();
    if (!s) return null;
    if (!/^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(s)) {
      throw new Error('「' + s + '」不是合法的罗马数字（注意 IV=4、IX=9、XL=40、XC=90、CD=400、CM=900）');
    }
    const val = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    let total = 0;
    for (let i = 0; i < s.length; i++) {
      const cur = val[s[i]], next = val[s[i + 1]] || 0;
      total += cur < next ? -cur : cur;
    }
    return total;
  }

  window.BOX_TOOLS.roman = function (root, T) {
    const err = T.errorBox();
    const numIn = T.input('number', '1–3999', '2026');
    const romIn = T.input('text', '如 MMXXVI', '');
    const result = T.resultBox('转换结果');

    function fromNum() {
      err.clear();
      try {
        if (numIn.value === '') { romIn.value = ''; result.set(''); return; }
        const r = toRoman(parseNum(numIn, '阿拉伯数字'));
        romIn.value = r;
        result.set(numIn.value + ' = ' + r);
      } catch (e) { result.set(''); err.show(e.message); }
    }
    function fromRom() {
      err.clear();
      try {
        const n = fromRoman(romIn.value);
        if (n == null) { numIn.value = ''; result.set(''); return; }
        numIn.value = n;
        result.set(romIn.value.trim().toUpperCase() + ' = ' + n);
      } catch (e) { result.set(''); err.show(e.message); }
    }
    T.onInput([numIn], fromNum);
    T.onInput([romIn], fromRom);

    const years = [1900, 1949, 1978, 2000, 2008, 2020, 2024, 2025, 2026, 2030, 2050, 2100];
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: '双向转换 · 改任意一框' }),
        T.field('阿拉伯数字（1–3999）', numIn),
        T.field('罗马数字', romIn),
        result.el,
        T.h('div', { class: 'row', style: 'margin-top:10px' }, [
          T.copyBtn(() => romIn.value, '复制罗马数字'),
        ]),
        err.el,
      ]),
      T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: '常见年份速查' }),
        T.kvTable(years.map((y) => [String(y) + ' 年', toRoman(y)])),
        T.h('p', { class: 'hint', text: '符号：I=1、V=5、X=10、L=50、C=100、D=500、M=1000；小数字在大数字左边表示相减。' }),
      ]),
    ]));
    fromNum();
  };

  /* ---------------- 3. rmb ---------------- */
  function rmbUpper(input) {
    const s = String(input).trim().replace(/[,¥￥\s]/g, '');
    if (!/^[+-]?(\d+)(\.\d*)?$/.test(s) && !/^[+-]?\.\d+$/.test(s)) {
      throw new Error('请输入有效金额，如 1234567.89');
    }
    const neg = s.startsWith('-');
    const body = s.replace(/^[+-]/, '');
    const [intPartRaw, fracRaw = ''] = body.split('.');
    const intPart = intPartRaw.replace(/^0+(?=\d)/, '') || '0';
    if (intPart.length > 24) throw new Error('金额过大，超出可转换范围');
    // round to 分 with BigInt cents
    let cents = BigInt(intPart) * 100n + BigInt((fracRaw + '00').slice(0, 2) || '0');
    if (fracRaw.length > 2 && fracRaw[2] >= '5') cents += 1n;
    if (cents === 0n) return '零元整';
    const yuan = cents / 100n;
    const jiao = Number((cents / 10n) % 10n);
    const fen = Number(cents % 10n);

    const DIG = '零壹贰叁肆伍陆柒捌玖';
    const SMALL = ['', '拾', '佰', '仟'];
    const BIG = ['', '万', '亿', '兆', '京', '垓', '秭'];
    function yuanText(y) {
      if (y === 0n) return '零';
      const groups = [];
      let rest = y;
      while (rest > 0n) { groups.push(Number(rest % 10000n)); rest /= 10000n; }
      let out = '', zeroPending = false;
      for (let i = groups.length - 1; i >= 0; i--) {
        const g = groups[i];
        if (g === 0) { if (out) zeroPending = true; continue; }
        if (out && (zeroPending || g < 1000)) out += '零';
        zeroPending = false;
        const ds = [Math.floor(g / 1000), Math.floor(g / 100) % 10, Math.floor(g / 10) % 10, g % 10];
        let started = false, zeroFlag = false;
        ds.forEach((d, idx) => {
          if (d === 0) { if (started) zeroFlag = true; return; }
          if (zeroFlag) { out += '零'; zeroFlag = false; }
          out += DIG[d] + SMALL[3 - idx];
          started = true;
        });
        out += BIG[i];
      }
      return out;
    }

    let out = yuanText(yuan) + '元';
    if (jiao === 0 && fen === 0) out += '整';
    else {
      if (jiao > 0) out += DIG[jiao] + '角';
      if (fen > 0) {
        if (jiao === 0 && yuan > 0n) out += '零';
        out += DIG[fen] + '分';
      } else if (jiao > 0) out += '整';
    }
    return (neg ? '负' : '') + out;
  }

  window.BOX_TOOLS.rmb = function (root, T) {
    const err = T.errorBox();
    const amount = T.input('text', '如 1234567.89', '1234567.89');
    const result = T.resultBox('大写金额');
    function run() {
      err.clear();
      try { result.set(amount.value.trim() === '' ? '' : rmbUpper(amount.value)); }
      catch (e) { result.set(''); err.show(e.message); }
    }
    T.onInput([amount], run);
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.field('数字金额（元，可带负号，自动四舍五入到分）', amount),
      result.el,
      T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => result.el.textContent, '复制大写金额'),
        ...['100', '1000.5', '10000.05', '100000000', '0.05'].map((v) =>
          T.btn('试 ' + v, 'btn-ghost btn-sm', () => { amount.value = v; run(); })),
      ]),
      err.el,
      T.h('p', { class: 'hint', text: '按支票/合同规范转换：含角分、无分时以「整」结尾，支持万 / 亿 / 兆等大额与负数，内部用 BigInt 按分计算不丢精度。' }),
    ]));
    run();
  };

  /* ---------------- 4. urlcodec ---------------- */
  window.BOX_TOOLS.urlcodec = function (root, T) {
    let io = null;
    const modeSeg = T.seg(
      [['component', 'encodeURIComponent（参数值）'], ['uri', 'encodeURI（整条 URL）']],
      'component', () => io && io.run());
    const dirSeg = T.seg([['encode', '编码'], ['decode', '解码']], 'encode',
      () => io && io.run());
    root.appendChild(T.h('div', { class: 'row wrap', style: 'margin-bottom:12px' }, [modeSeg, dirSeg]));
    io = T.ioTool(root, {
      inLabel: '输入文本 / URL',
      outLabel: '结果',
      placeholder: '在这里输入要编码或解码的内容…',
      example: 'https://example.com/搜索?q=中文 关键词&page=1',
      prefillExample: true,
      downloadName: 'urlcodec.txt',
      meta: (inp, out) => '输入 ' + inp.length + ' 字符 · 输出 ' + out.length + ' 字符',
      transform(text) {
        if (!text) return '';
        const enc = modeSeg.get() === 'uri' ? encodeURI : encodeURIComponent;
        const dec = modeSeg.get() === 'uri' ? decodeURI : decodeURIComponent;
        if (dirSeg.get() === 'encode') return enc(text);
        const bad = text.match(/%(?![0-9A-Fa-f]{2})/);
        if (bad) throw new Error('发现非法的 % 序列：「%' + text.slice(bad.index + 1, bad.index + 3) + '」，% 后须跟两位十六进制数');
        try { return dec(text); }
        catch (e) { throw new Error('解码失败：% 编码序列不完整或不是合法的 UTF-8 编码'); }
      },
    });
    root.appendChild(T.h('p', { class: 'hint', text: 'encodeURIComponent 会编码 / ? & = 等保留字符，适合单个参数值；encodeURI 保留 URL 结构字符，适合整条网址。' }));
  };

  /* ---------------- 5. bytes ---------------- */
  window.BOX_TOOLS.bytes = function (root, T) {
    const err = T.errorBox();
    let base = 1024;
    const units = ['bit', 'B', 'KB', 'MB', 'GB', 'TB', 'PB'];
    const fields = units.map((u) => ({ unit: u, el: T.input('text', u, '') }));
    fields[3].el.value = '1'; // 1 MB
    const refBox = T.h('div');
    const note = T.h('p', { class: 'hint' });

    const factor = (unit) => unit === 'bit' ? 1 / 8
      : Math.pow(base, units.indexOf(unit) - 1);
    function syncFrom(src) {
      err.clear();
      try {
        if (src.el.value.trim() === '') {
          fields.forEach((f) => { if (f !== src) f.el.value = ''; });
          return;
        }
        const v = parseNum(src.el, src.unit + ' ');
        if (v < 0) throw new Error('大小不能为负数');
        const bytes = v * factor(src.unit);
        fields.forEach((f) => { if (f !== src) f.el.value = trimNum(bytes / factor(f.unit)); });
      } catch (e) { err.show(e.message); }
    }
    fields.forEach((f) => T.onInput([f.el], () => syncFrom(f)));

    function paintRef() {
      note.textContent = base === 1024
        ? '当前按 1024 进制（1 KB = 1024 B，严格写法为 KiB / MiB / GiB，操作系统与内存常用）；1 B = 8 bit。'
        : '当前按 1000 进制（1 KB = 1000 B，硬盘厂商与网络带宽常用）；1 B = 8 bit。';
      refBox.innerHTML = '';
      refBox.appendChild(T.kvTable([
        ['1 KB', fmtInt(base) + ' B'],
        ['1 MB', fmtInt(base * base) + ' B'],
        ['1 GB', fmtInt(Math.pow(base, 3)) + ' B'],
        ['一张手机照片', '约 2–5 MB'],
        ['一首 MP3 歌曲', '约 3–10 MB'],
        ['一部 1080p 电影', '约 1.5–4 GB'],
        ['100 Mbps 宽带理论下载', '约 12.5 MB/s（注意 Mbps 是 bit）'],
      ]));
    }
    const baseSeg = T.seg([['1024', '1024 进制'], ['1000', '1000 进制']], '1024', (v) => {
      base = Number(v);
      paintRef();
      const src = fields.find((f) => f.el.value.trim() !== '') || fields[3];
      syncFrom(src);
    });

    root.appendChild(T.h('div', { class: 'row wrap', style: 'margin-bottom:12px' }, [baseSeg]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: '双向换算 · 改任意一框' }),
        ...fields.slice(0, 4).map((f) => T.field(f.unit, f.el)),
      ]),
      T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: '大单位' }),
        ...fields.slice(4).map((f) => T.field(f.unit, f.el)),
        note,
      ]),
    ]));
    root.appendChild(err.el);
    root.appendChild(T.h('div', { class: 'pane', style: 'margin-top:16px' }, [
      T.h('div', { class: 'pane-label', text: '参考' }), refBox,
    ]));
    paintRef();
    syncFrom(fields[3]);
  };

  /* ---------------- 6. textcase ---------------- */
  function splitWords(line) {
    return line
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .match(/[A-Za-z0-9]+|[\u4e00-\u9fff]+/g) || [];
  }
  const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  const CASES = [
    ['全大写 UPPERCASE', (s) => s.toUpperCase()],
    ['全小写 lowercase', (s) => s.toLowerCase()],
    ['首字母大写 Title Case', (s) => s.toLowerCase().replace(/(^|[^A-Za-z\u4e00-\u9fff])([a-z])/g,
      (m, p, c) => p + c.toUpperCase())],
    ['句首大写 Sentence case', (s) => s.toLowerCase().replace(/(^\s*[a-z]|[.!?。！？]\s*[a-z])/g,
      (m) => m.toUpperCase())],
    ['小驼峰 camelCase', (s) => splitWords(s).map((w, i) => i === 0 ? w.toLowerCase() : cap(w)).join('')],
    ['大驼峰 PascalCase', (s) => splitWords(s).map(cap).join('')],
    ['蛇形 snake_case', (s) => splitWords(s).map((w) => w.toLowerCase()).join('_')],
    ['短横线 kebab-case', (s) => splitWords(s).map((w) => w.toLowerCase()).join('-')],
    ['常量 CONSTANT_CASE', (s) => splitWords(s).map((w) => w.toUpperCase()).join('_')],
  ];

  window.BOX_TOOLS.textcase = function (root, T) {
    const inp = T.textarea('输入文本，一行一条，逐行转换…', 6);
    inp.value = 'hello world example\nuser_name profile-page\nXMLHttpRequest handler';
    const outWrap = T.h('div', { class: 'stack' });
    function run() {
      const lines = inp.value.split('\n');
      outWrap.innerHTML = '';
      CASES.forEach(([label, fn]) => {
        const text = lines.map(fn).join('\n');
        outWrap.appendChild(T.h('div', { class: 'pane' }, [
          T.h('div', { class: 'row wrap', style: 'justify-content:space-between;align-items:center' }, [
            T.h('span', { class: 'pane-label', text: label }),
            T.copyBtn(() => text, '复制'),
          ]),
          T.h('div', { class: 'result', style: 'white-space:pre-wrap;word-break:break-all', text }),
        ]));
      });
    }
    T.onInput([inp], run);
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.field('输入文本（逐行转换，命名格式会自动拆词）', inp),
      outWrap,
    ]));
    run();
  };

  /* ---------------- 7. percent ---------------- */
  window.BOX_TOOLS.percent = function (root, T) {
    function card(title, labels, defaults, calc) {
      const els = labels.map((l, i) => T.input('number', l, defaults[i]));
      const out = T.resultBox('结果');
      function run() {
        try {
          const vals = els.map((el, i) => parseNum(el, labels[i]));
          out.set(calc(...vals));
        } catch (e) { out.set(e.message); }
      }
      T.onInput(els, run);
      const el = T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: title }),
        ...labels.map((l, i) => T.field(l, els[i])),
        out.el,
      ]);
      run();
      return el;
    }
    const pct = (n) => trimNum(n, 10) + '%';
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      card('① A 是 B 的百分之几', ['A', 'B'], ['30', '200'], (a, b) => {
        if (b === 0) throw new Error('B 不能为 0');
        return a + ' 是 ' + b + ' 的 ' + pct(a / b * 100);
      }),
      card('② A 的百分之几是多少', ['A', '百分比 %'], ['200', '15'], (a, p) =>
        a + ' 的 ' + p + '% 是 ' + trimNum(a * p / 100, 12)),
    ]));
    root.appendChild(T.h('div', { style: 'margin-top:16px' }, [
      card('③ 从 A 到 B 增减百分之几', ['起始值 A', '结束值 B'], ['100', '125'], (a, b) => {
        if (a === 0) throw new Error('起始值 A 不能为 0');
        const d = (b - a) / Math.abs(a) * 100;
        const word = d > 0 ? '增加了 ' : d < 0 ? '减少了 ' : '没有变化，变化 ';
        return '从 ' + a + ' 到 ' + b + '，' + word + pct(Math.abs(d)) +
          '（差值 ' + (b - a > 0 ? '+' : '') + trimNum(b - a, 12) + '）';
      }),
    ]));
  };

  /* ---------------- 8. loan ---------------- */
  function loanCalc(principal, annualRatePct, months) {
    const r = annualRatePct / 100 / 12;
    // 等额本息
    const payPI = r === 0 ? principal / months
      : principal * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
    const schedPI = [];
    let bal = principal;
    for (let i = 1; i <= months; i++) {
      const interest = bal * r;
      let princ = payPI - interest;
      if (i === months) princ = bal;
      bal = Math.max(0, bal - princ);
      schedPI.push({ i, pay: princ + interest, princ, interest, bal });
    }
    // 等额本金
    const princEP = principal / months;
    const schedEP = [];
    bal = principal;
    for (let i = 1; i <= months; i++) {
      const interest = bal * r;
      bal = Math.max(0, bal - princEP);
      schedEP.push({ i, pay: princEP + interest, princ: princEP, interest, bal });
    }
    const sum = (rows, k) => rows.reduce((a, x) => a + x[k], 0);
    return {
      pi: { monthly: payPI, interest: sum(schedPI, 'interest'), total: sum(schedPI, 'pay'), sched: schedPI },
      ep: {
        first: schedEP[0].pay, last: schedEP[months - 1].pay,
        interest: sum(schedEP, 'interest'), total: sum(schedEP, 'pay'), sched: schedEP,
      },
    };
  }

  window.BOX_TOOLS.loan = function (root, T) {
    const err = T.errorBox();
    const amount = T.input('number', '贷款金额（元）', '1000000');
    const rate = T.input('number', '年利率 %', '3.6');
    const years = T.input('number', '年限（年）', '30');
    [amount, rate, years].forEach((el) => { el.min = 0; el.step = 'any'; });
    let schedType = 'pi';
    let showAll = false;
    const summary = T.h('div');
    const schedBox = T.h('div');
    const toggleBtn = T.btn('展开全部还款计划', 'btn-ghost btn-sm', () => {
      showAll = !showAll;
      toggleBtn.textContent = showAll ? '只看前 12 期 + 末期' : '展开全部还款计划';
      run();
    });
    const typeSeg = T.seg([['pi', '等额本息计划'], ['ep', '等额本金计划']], 'pi', (v) => {
      schedType = v; run();
    });

    function schedTable(rows) {
      const shown = showAll || rows.length <= 14
        ? rows : rows.slice(0, 12).concat([null, rows[rows.length - 1]]);
      const tb = T.h('tbody');
      shown.forEach((x) => {
        if (!x) {
          tb.appendChild(T.h('tr', {}, [T.h('td', { colspan: '5', text: '…… 中间期次已省略，点「展开全部还款计划」查看 ……', class: 'hint' })]));
          return;
        }
        tb.appendChild(T.h('tr', {}, [
          T.h('td', { text: '第 ' + x.i + ' 期' }),
          T.h('td', { text: fmtMoney(x.pay) }),
          T.h('td', { text: fmtMoney(x.princ) }),
          T.h('td', { text: fmtMoney(x.interest) }),
          T.h('td', { text: fmtMoney(x.bal) }),
        ]));
      });
      return T.h('table', { class: 'kv' }, [
        T.h('thead', {}, T.h('tr', {}, ['期次', '月供', '本金', '利息', '剩余本金']
          .map((t) => T.h('th', { text: t })))),
        tb,
      ]);
    }

    function run() {
      err.clear();
      try {
        const p = parseNum(amount, '贷款金额');
        const r = parseNum(rate, '年利率');
        const y = parseNum(years, '年限');
        if (p <= 0) throw new Error('贷款金额须大于 0');
        if (r < 0 || r > 100) throw new Error('年利率须在 0–100% 之间');
        const months = Math.round(y * 12);
        if (months < 1 || months > 600) throw new Error('年限须折合 1–600 个月');
        const res = loanCalc(p, r, months);
        summary.innerHTML = '';
        summary.appendChild(T.statGrid([
          [fmtMoney(res.pi.monthly), '等额本息 · 每月月供'],
          [fmtMoney(res.pi.interest), '等额本息 · 总利息'],
          [fmtMoney(res.ep.first) + ' → ' + fmtMoney(res.ep.last), '等额本金 · 首月 → 末月'],
          [fmtMoney(res.ep.interest), '等额本金 · 总利息'],
        ]));
        summary.appendChild(T.kvTable([
          ['贷款本金', fmtMoney(p) + ' · ' + months + ' 期 · 年利率 ' + r + '%'],
          ['等额本息总还款', fmtMoney(res.pi.total)],
          ['等额本金总还款', fmtMoney(res.ep.total)],
          ['等额本金少付利息', fmtMoney(res.pi.interest - res.ep.interest) + '（但前期月供更高）'],
        ]));
        schedBox.innerHTML = '';
        schedBox.appendChild(schedTable(res[schedType].sched));
      } catch (e) {
        summary.innerHTML = ''; schedBox.innerHTML = '';
        err.show(e.message);
      }
    }
    T.onInput([amount, rate, years], run);
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'row wrap' }, [
        T.field('贷款金额（元）', amount),
        T.field('年利率（%）', rate),
        T.field('年限（年）', years),
      ]),
      err.el,
      summary,
      T.h('div', { class: 'row wrap' }, [typeSeg, toggleBtn]),
      schedBox,
      T.h('p', { class: 'hint', text: '按月计息、每月等额还款估算，未计手续费、提前还款与利率浮动；默认只展示前 12 期与末期。' }),
    ]));
    run();
  };

  /* ---------------- 9. bmi ---------------- */
  window.BOX_TOOLS.bmi = function (root, T) {
    const err = T.errorBox();
    const height = T.input('number', '身高 cm', '170');
    const weight = T.input('number', '体重 kg', '65');
    [height, weight].forEach((el) => { el.min = 0; el.step = 'any'; });
    const summary = T.h('div');
    const pointer = T.h('div', {
      style: 'position:absolute;top:-4px;width:4px;height:22px;border-radius:2px;' +
        'background:#111;transform:translateX(-50%);transition:left .2s',
    });
    // scale 14–40; stops at 18.5 / 24 / 28
    const pctOf = (bmi) => Math.min(100, Math.max(0, (bmi - 14) / (40 - 14) * 100));
    const bar = T.h('div', {
      style: 'position:relative;height:14px;border-radius:7px;margin:14px 0 6px;' +
        'background:linear-gradient(to right,#7db3e8 0%,#7db3e8 ' + pctOf(18.5) + '%,' +
        '#8fd14f ' + pctOf(18.5) + '%,#8fd14f ' + pctOf(24) + '%,' +
        '#f5c542 ' + pctOf(24) + '%,#f5c542 ' + pctOf(28) + '%,' +
        '#e86a5e ' + pctOf(28) + '%,#e86a5e 100%)',
    }, [pointer]);
    const scaleLabels = T.h('div', {
      class: 'hint',
      style: 'display:flex;justify-content:space-between',
    }, ['14 偏瘦', '18.5 正常', '24 超重', '28 肥胖', '40'].map((t) => T.h('span', { text: t })));

    function run() {
      err.clear();
      try {
        const hCm = parseNum(height, '身高');
        const w = parseNum(weight, '体重');
        if (hCm < 50 || hCm > 260) throw new Error('身高请输入 50–260 cm');
        if (w <= 0 || w > 500) throw new Error('体重请输入 0–500 kg');
        const m = hCm / 100;
        const bmi = w / (m * m);
        const cat = bmi < 18.5 ? '偏瘦' : bmi < 24 ? '正常' : bmi < 28 ? '超重' : '肥胖';
        const lo = 18.5 * m * m, hi = 24 * m * m;
        pointer.style.left = pctOf(bmi) + '%';
        summary.innerHTML = '';
        summary.appendChild(T.statGrid([
          [bmi.toFixed(1), 'BMI 指数'],
          [cat, '体型区间（中国标准）'],
          [lo.toFixed(1) + ' – ' + hi.toFixed(1) + ' kg', '健康体重范围'],
          [(w < lo ? '距健康下限还差 ' + (lo - w).toFixed(1) + ' kg'
            : w >= hi ? '超出健康上限 ' + (w - hi).toFixed(1) + ' kg' : '在健康范围内'), '与健康范围对比'],
        ]));
      } catch (e) { summary.innerHTML = ''; err.show(e.message); }
    }
    T.onInput([height, weight], run);
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'row wrap' }, [
        T.field('身高（cm）', height),
        T.field('体重（kg）', weight),
      ]),
      err.el,
      summary,
      bar,
      scaleLabels,
      T.h('p', { class: 'hint', text: 'BMI = 体重(kg) ÷ 身高(m)²；中国成人标准：<18.5 偏瘦、18.5–23.9 正常、24–27.9 超重、≥28 肥胖。仅作粗略参考，不构成医疗建议。' }),
    ]));
    run();
  };

  /* ---------------- 10. datecalc ---------------- */
  const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  function parseDate(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || ''));
    if (!m) throw new Error('请选择有效日期');
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) {
      throw new Error('日期不存在，请检查年月日');
    }
    return d;
  }
  const fmtDate = (d) => d.getUTCFullYear() + '-' +
    String(d.getUTCMonth() + 1).padStart(2, '0') + '-' +
    String(d.getUTCDate()).padStart(2, '0');
  function addMonthsClamped(d, months) {
    const day = d.getUTCDate();
    const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
    const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    target.setUTCDate(Math.min(day, lastDay));
    return target;
  }
  function workdaysBetween(a, b) {
    // count Mon–Fri in (a, b]; negative when b < a
    if (a.getTime() === b.getTime()) return 0;
    const sign = b > a ? 1 : -1;
    let count = 0;
    const cur = new Date(Math.min(a, b));
    const end = new Date(Math.max(a, b));
    while (cur < end) {
      cur.setUTCDate(cur.getUTCDate() + 1);
      const w = cur.getUTCDay();
      if (w >= 1 && w <= 5) count++;
    }
    return sign * count;
  }

  window.BOX_TOOLS.datecalc = function (root, T) {
    const err = T.errorBox();
    const today = new Date();
    const localISO = (d) => d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const start = T.input('date', '', localISO(today));
    const end = T.input('date', '', localISO(new Date(today.getTime() + 30 * 864e5)));
    const diffBox = T.h('div');

    const base = T.input('date', '', localISO(today));
    const amount = T.input('number', '数量', '30');
    amount.step = 1;
    let unit = 'day';
    let dir = 1;
    const unitSeg = T.seg([['day', '天'], ['week', '周'], ['month', '月'], ['year', '年']],
      'day', (v) => { unit = v; runAdd(); });
    const dirSeg = T.seg([['1', '往后加'], ['-1', '往前减']], '1',
      (v) => { dir = Number(v); runAdd(); });
    const addOut = T.resultBox('推算结果');

    function runDiff() {
      err.clear();
      try {
        const a = parseDate(start.value), b = parseDate(end.value);
        const days = Math.round((b - a) / 864e5);
        const abs = Math.abs(days);
        diffBox.innerHTML = '';
        diffBox.appendChild(T.statGrid([
          [(days > 0 ? '+' : '') + fmtInt(days) + ' 天', '相差天数（结束 − 开始）'],
          [Math.floor(abs / 7) + ' 周 ' + (abs % 7) + ' 天', '折合周数'],
          ['约 ' + (abs / 30.44).toFixed(1) + ' 个月', '折合月数（按平均月长）'],
          [fmtInt(workdaysBetween(a, b)) + ' 天', '工作日（周一至周五，不含开始日）'],
        ]));
        diffBox.appendChild(T.kvTable([
          ['开始日期', fmtDate(a) + '（' + WEEK[a.getUTCDay()] + '）'],
          ['结束日期', fmtDate(b) + '（' + WEEK[b.getUTCDay()] + '）'],
        ]));
      } catch (e) { diffBox.innerHTML = ''; err.show(e.message); }
    }
    function runAdd() {
      try {
        const d = parseDate(base.value);
        const n = parseNum(amount, '数量');
        if (!Number.isInteger(n) || Math.abs(n) > 100000) throw new Error('数量须为整数');
        const k = dir * n;
        let out;
        if (unit === 'day') out = new Date(d.getTime() + k * 864e5);
        else if (unit === 'week') out = new Date(d.getTime() + k * 7 * 864e5);
        else if (unit === 'month') out = addMonthsClamped(d, k);
        else out = addMonthsClamped(d, k * 12);
        addOut.set(fmtDate(d) + (k >= 0 ? ' 往后 ' : ' 往前 ') + Math.abs(n) +
          { day: ' 天', week: ' 周', month: ' 个月', year: ' 年' }[unit] +
          ' → ' + fmtDate(out) + '（' + WEEK[out.getUTCDay()] + '）');
      } catch (e) { addOut.set(e.message); }
    }
    T.onInput([start, end], runDiff);
    T.onInput([base, amount], runAdd);
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: '两个日期相差多少' }),
        T.h('div', { class: 'row wrap' }, [
          T.field('开始日期', start),
          T.field('结束日期', end),
        ]),
        diffBox,
      ]),
      T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: '从某天加减一段时间' }),
        T.h('div', { class: 'row wrap' }, [
          T.field('基准日期', base),
          T.field('数量', amount),
          unitSeg,
          dirSeg,
        ]),
        addOut.el,
        T.h('div', { class: 'row', style: 'margin-top:10px' }, [
          T.copyBtn(() => addOut.el.textContent),
        ]),
        T.h('p', { class: 'hint', text: '按月/年推算时自动钳制月末日期（如 1 月 31 日加 1 个月为 2 月 28/29 日）；工作日不含法定节假日。' }),
      ]),
      err.el,
    ]));
    runDiff();
    runAdd();
  };

  /* ---------------- 11. compound ---------------- */
  function compoundCalc(principal, annualRatePct, years, contribution, perYear, atStart) {
    const periodsPerYear = perYear; // 1 = yearly, 12 = monthly
    const r = annualRatePct / 100 / periodsPerYear;
    let balance = principal;
    let invested = principal;
    const rows = [];
    for (let y = 1; y <= years; y++) {
      for (let p = 0; p < periodsPerYear; p++) {
        if (atStart) { balance += contribution; invested += contribution; }
        balance *= (1 + r);
        if (!atStart) { balance += contribution; invested += contribution; }
      }
      rows.push({ year: y, invested, interest: balance - invested, total: balance });
    }
    return { rows, final: balance, invested, interest: balance - invested };
  }

  window.BOX_TOOLS.compound = function (root, T) {
    const err = T.errorBox();
    const principal = T.input('number', '初始本金（元）', '100000');
    const rate = T.input('number', '年化收益率 %', '5');
    const years = T.input('number', '年数', '20');
    const contrib = T.input('number', '每期定投（元）', '12000');
    [principal, rate, years, contrib].forEach((el) => { el.step = 'any'; });
    let perYear = 1;
    let atStart = false;
    const freqSeg = T.seg([['1', '每年定投'], ['12', '每月定投']], '1',
      (v) => { perYear = Number(v); run(); });
    const timingSeg = T.seg([['end', '期末投入'], ['start', '期初投入']], 'end',
      (v) => { atStart = v === 'start'; run(); });
    const summary = T.h('div');
    const tableBox = T.h('div');

    function run() {
      err.clear();
      try {
        const p = parseNum(principal, '初始本金');
        const r = parseNum(rate, '年化收益率');
        const y = parseNum(years, '年数');
        const c = parseNum(contrib, '每期定投');
        if (p < 0 || c < 0) throw new Error('本金与定投不能为负数');
        if (p === 0 && c === 0) throw new Error('本金与定投不能同时为 0');
        if (r <= -100 || r > 200) throw new Error('年化收益率须在 -100% 到 200% 之间');
        if (!Number.isInteger(y) || y < 1 || y > 100) throw new Error('年数须为 1–100 的整数');
        const res = compoundCalc(p, r, y, c, perYear, atStart);
        summary.innerHTML = '';
        summary.appendChild(T.statGrid([
          [fmtMoney(res.final), y + ' 年后总资产'],
          [fmtMoney(res.invested), '累计投入本金'],
          [fmtMoney(res.interest), '累计收益'],
          [(res.invested > 0 ? (res.final / res.invested).toFixed(2) : '-') + ' 倍', '资产 / 投入'],
        ]));
        const tb = T.h('tbody');
        res.rows.forEach((x) => tb.appendChild(T.h('tr', {}, [
          T.h('td', { text: '第 ' + x.year + ' 年' }),
          T.h('td', { text: fmtMoney(x.invested) }),
          T.h('td', { text: fmtMoney(x.interest) }),
          T.h('td', { text: fmtMoney(x.total) }),
        ])));
        tableBox.innerHTML = '';
        tableBox.appendChild(T.h('table', { class: 'kv' }, [
          T.h('thead', {}, T.h('tr', {}, ['年份', '累计投入', '累计收益', '总资产']
            .map((t) => T.h('th', { text: t })))),
          tb,
        ]));
      } catch (e) {
        summary.innerHTML = ''; tableBox.innerHTML = '';
        err.show(e.message);
      }
    }
    T.onInput([principal, rate, years, contrib], run);
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'row wrap' }, [
        T.field('初始本金（元）', principal),
        T.field('年化收益率（%）', rate),
        T.field('年数', years),
        T.field('每期定投（元）', contrib),
      ]),
      T.h('div', { class: 'row wrap' }, [freqSeg, timingSeg]),
      err.el,
      summary,
      tableBox,
      T.h('p', { class: 'hint', text: '按固定年化收益率复利估算（每月定投时月收益率为年化 ÷ 12），未计税费与波动，实际投资收益不保证。' }),
    ]));
    run();
  };

  /* exposed for node-based self tests; harmless in browser */
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      parseBigIntBase, bigToBase, toRoman, fromRoman, rmbUpper,
      loanCalc, compoundCalc, splitWords, CASES,
      parseDate, addMonthsClamped, workdaysBetween,
    };
  }
})();
