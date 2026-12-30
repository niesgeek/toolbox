/* Convert Box (part 1): own implementation. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  /* ---------- shared helpers ---------- */
  function parseCSV(text, delim) {
    const rows = []; let row = [], cur = '', inQ = false;
    const s = String(text).replace(/\r\n?/g, '\n');
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (inQ) {
        if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
        else cur += c;
      } else if (c === '"' && cur === '') inQ = true;
      else if (c === delim) { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); cur = ''; rows.push(row); row = []; }
      else cur += c;
    }
    if (inQ) throw new Error('CSV 引号未闭合，请检查带引号的字段');
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((r) => !(r.length === 1 && r[0] === ''));
  }
  function csvCell(v, delim) {
    const s = v == null ? '' : String(v);
    return (s.includes(delim) || /["\n]/.test(s)) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  const toCSV = (rows, delim) => rows.map((r) => r.map((c) => csvCell(c, delim)).join(delim)).join('\n');
  function detectDelim(text) {
    const first = String(text).split(/\r?\n/).find((l) => l.trim()) || '';
    let best = ',', bestN = -1;
    [',', '\t', ';', '|'].forEach((d) => {
      const n = first.split(d).length - 1;
      if (n > bestN) { bestN = n; best = d; }
    });
    return best;
  }
  function inferValue(s) {
    if (s === '') return '';
    if (/^-?(0|[1-9]\d*)$/.test(s) && Math.abs(Number(s)) < 1e15) return Number(s);
    if (/^-?\d+\.\d+([eE][+-]?\d+)?$/.test(s) || /^-?\d+[eE][+-]?\d+$/.test(s)) return Number(s);
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (s === 'null') return null;
    return s;
  }
  function flattenObj(obj, prefix, out) {
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      const keys = Object.keys(obj);
      if (!keys.length && prefix) out[prefix] = '';
      keys.forEach((k) => flattenObj(obj[k], prefix ? prefix + '.' + k : k, out));
    } else if (Array.isArray(obj)) {
      if (!obj.length && prefix) out[prefix] = '';
      obj.forEach((v, i) => flattenObj(v, prefix + '.' + i, out));
    } else out[prefix] = obj;
    return out;
  }
  function unflattenObj(flat) {
    const root = {};
    Object.keys(flat).forEach((key) => {
      const parts = key.split('.');
      let cur = root;
      parts.forEach((p, i) => {
        if (i === parts.length - 1) { cur[p] = flat[key]; return; }
        const nextIsIdx = /^\d+$/.test(parts[i + 1]);
        if (cur[p] == null || typeof cur[p] !== 'object') cur[p] = nextIsIdx ? [] : {};
        cur = cur[p];
      });
    });
    return root;
  }
  const gcdBig = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { const t = a % b; a = b; b = t; } return a || 1n; };

  /* ---------- cnnums 中文数字 ---------- */
  const CN_SMALL = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const CN_BIG = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
  function numSectionToCN(n, digits, units) { // n: 0..9999
    let s = '', started = false, zeroPending = false;
    const divs = [1000, 100, 10, 1];
    for (let i = 0; i < 4; i++) {
      const d = Math.floor(n / divs[i]) % 10;
      if (d === 0) { if (started) zeroPending = true; }
      else {
        if (zeroPending) { s += digits[0]; zeroPending = false; }
        s += digits[d] + units[i];
        started = true;
      }
    }
    return s;
  }
  function numberToCN(numStr, style) {
    const m = String(numStr).trim().replace(/,/g, '').match(/^(-?)(\d+)(?:\.(\d+))?$/);
    if (!m) throw new Error('请输入阿拉伯数字，如 12345.67');
    const neg = m[1] === '-';
    const intPart = m[2].replace(/^0+(?=\d)/, '');
    if (intPart.length > 24) throw new Error('数字过大（最多支持到垓级，24 位整数）');
    const digits = style === 'big' ? CN_BIG : CN_SMALL;
    const units = style === 'big' ? ['仟', '佰', '拾', ''] : ['千', '百', '十', ''];
    const sectionUnits = style === 'big'
      ? ['', '万', '亿', '兆', '京', '垓'] : ['', '万', '亿', '兆', '京', '垓'];
    let result = '';
    if (intPart === '0') result = digits[0];
    else {
      const sections = [];
      for (let i = intPart.length; i > 0; i -= 4) sections.unshift(intPart.slice(Math.max(0, i - 4), i));
      let zeroSection = false;
      sections.forEach((sec, idx) => {
        const val = parseInt(sec, 10);
        const unit = sectionUnits[sections.length - 1 - idx];
        if (val === 0) { zeroSection = true; return; }
        if (result && (zeroSection || sec.length < 4 || sec[0] === '0')) result += digits[0];
        result += numSectionToCN(val, digits, units) + unit;
        zeroSection = false;
      });
      result = result.replace(/零+$/, '');
    }
    if (style !== 'big') result = result.replace(/^一十/, '十');
    if (style === 'oral') {
      result = result
        .replace(/二(?=[百千万亿兆京垓])/g, '两')
        .replace(/二十/g, '廿').replace(/三十/g, '卅')
        .replace(/一(?=百)/g, '');
    }
    if (m[3] != null) {
      result += '点' + m[3].split('').map((d) => digits[Number(d)]).join('');
    }
    return (neg ? '负' : '') + result;
  }
  const CN_DIGIT_VAL = {
    零: 0, 〇: 0, 一: 1, 壹: 1, 二: 2, 两: 2, 贰: 2, 三: 3, 叁: 3, 四: 4, 肆: 4,
    五: 5, 伍: 5, 六: 6, 陆: 6, 七: 7, 柒: 7, 八: 8, 捌: 8, 九: 9, 玖: 9,
  };
  const CN_UNIT_VAL = { 十: 10, 拾: 10, 百: 100, 佰: 100, 千: 1000, 仟: 1000 };
  const CN_SECTION_VAL = { 万: 10000n, 萬: 10000n, 亿: 100000000n, 億: 100000000n, 兆: 1000000000000n, 京: 10000000000000000n, 垓: 100000000000000000000n };
  function cnToNumber(str) {
    let s = String(str).trim().replace(/[\s,，元整圆]/g, '');
    if (!s) throw new Error('请输入中文数字，如 一万二千三百四十五');
    let neg = false;
    if (s.startsWith('负')) { neg = true; s = s.slice(1); }
    s = s.replace(/廿/g, '二十').replace(/卅/g, '三十').replace(/念/g, '二十');
    const dotIdx = s.indexOf('点');
    const intStr = dotIdx >= 0 ? s.slice(0, dotIdx) : s;
    const fracStr = dotIdx >= 0 ? s.slice(dotIdx + 1) : '';
    let total = 0n, section = 0n, lastDigit = null, seen = false;
    for (const ch of intStr) {
      if (ch in CN_DIGIT_VAL) {
        if (lastDigit !== null && lastDigit !== 0) throw new Error('中文数字格式有误：「' + ch + '」前缺少单位');
        lastDigit = CN_DIGIT_VAL[ch]; seen = true;
      } else if (ch in CN_UNIT_VAL) {
        const unit = BigInt(CN_UNIT_VAL[ch]);
        section += BigInt(lastDigit == null ? 1 : lastDigit) * unit;
        lastDigit = null; seen = true;
      } else if (ch in CN_SECTION_VAL) {
        section += BigInt(lastDigit || 0);
        if (section === 0n) section = 1n;
        total += section * CN_SECTION_VAL[ch];
        section = 0n; lastDigit = null; seen = true;
      } else throw new Error('无法识别的字符：「' + ch + '」');
    }
    if (!seen) throw new Error('请输入中文数字，如 一万二千三百四十五');
    total += section + BigInt(lastDigit || 0);
    let out = total.toString();
    if (fracStr) {
      let frac = '';
      for (const ch of fracStr) {
        if (!(ch in CN_DIGIT_VAL)) throw new Error('小数部分无法识别：「' + ch + '」');
        frac += CN_DIGIT_VAL[ch];
      }
      out += '.' + frac;
    }
    return (neg ? '-' : '') + out;
  }
  window.BOX_TOOLS.cnnums = function (root, T) {
    const dir = T.seg([['n2c', '数字 → 中文'], ['c2n', '中文 → 数字']], 'n2c', () => ui.run());
    const money = T.checkbox('财务金额（大写 + 元整）', false);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [dir, money]));
    const ui = T.ioTool(root, {
      placeholder: '输入阿拉伯数字，如 123456789.5', example: '123456789.5', prefillExample: true,
      inLabel: '输入', outLabel: '转换结果', rows: 6, watch: [money],
      transform(v) {
        const s = v.trim();
        if (!s) return '';
        if (dir.get() === 'c2n') {
          const num = cnToNumber(s);
          return ['阿拉伯数字：' + num, '小写：' + numberToCN(num, 'small'),
            '大写：' + numberToCN(num, 'big'), '口语：' + numberToCN(num, 'oral')].join('\n');
        }
        const lines = ['小写：' + numberToCN(s, 'small'), '大写：' + numberToCN(s, 'big'),
          '口语：' + numberToCN(s, 'oral')];
        if (money.box.checked) {
          const m = s.replace(/,/g, '').match(/^(-?)(\d+)(?:\.(\d+))?$/);
          let amt = numberToCN(s.split('.')[0], 'big') + '元';
          const frac = (m[3] || '').padEnd(2, '0').slice(0, 2);
          if (!m[3] || /^0+$/.test(m[3])) amt += '整';
          else {
            if (frac[0] !== '0') amt += CN_BIG[Number(frac[0])] + '角';
            if (frac[1] !== '0') amt += CN_BIG[Number(frac[1])] + '分';
            if (frac[1] === '0') amt += '整';
          }
          lines.push('财务金额：' + amt);
        }
        return lines.join('\n');
      },
    });
    root.appendChild(T.h('p', { class: 'hint', text: '支持万 / 亿 / 兆 / 京 / 垓级与小数；中文转数字支持大小写混写、两、廿、卅。' }));
  };

  /* ---------- htmlent HTML 实体 ---------- */
  const NAMED_ENTITIES = {
    '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot', "'": 'apos', '\u00A0': 'nbsp',
    '©': 'copy', '®': 'reg', '™': 'trade', '€': 'euro', '£': 'pound', '¥': 'yen', '¢': 'cent',
    '§': 'sect', '¶': 'para', '·': 'middot', '•': 'bull', '…': 'hellip', '—': 'mdash', '–': 'ndash',
    '«': 'laquo', '»': 'raquo', '‹': 'lsaquo', '›': 'rsaquo', '“': 'ldquo', '”': 'rdquo',
    '‘': 'lsquo', '’': 'rsquo', '«': 'laquo', '×': 'times', '÷': 'divide', '±': 'plusmn',
    '¼': 'frac14', '½': 'frac12', '¾': 'frac34', '°': 'deg', 'µ': 'micro', 'α': 'alpha',
    'β': 'beta', 'γ': 'gamma', 'π': 'pi', 'Ω': 'Omega', '∞': 'infin', '≠': 'ne', '≤': 'le',
    '≥': 'ge', '←': 'larr', '→': 'rarr', '↑': 'uarr', '↓': 'darr', '↔': 'harr', '✓': 'check',
    '✗': 'cross', '★': 'star', '♥': 'hearts', '♠': 'spades', '♣': 'clubs', '♦': 'diams',
    'à': 'agrave', 'á': 'aacute', 'â': 'acirc', 'ã': 'atilde', 'ä': 'auml', 'å': 'aring',
    'æ': 'aelig', 'ç': 'ccedil', 'è': 'egrave', 'é': 'eacute', 'ê': 'ecirc', 'ë': 'euml',
    'ì': 'igrave', 'í': 'iacute', 'î': 'icirc', 'ï': 'iuml', 'ñ': 'ntilde', 'ò': 'ograve',
    'ó': 'oacute', 'ô': 'ocirc', 'õ': 'otilde', 'ö': 'ouml', 'ø': 'oslash', 'ù': 'ugrave',
    'ú': 'uacute', 'û': 'ucirc', 'ü': 'uuml', 'ý': 'yacute', 'ÿ': 'yuml', 'ß': 'szlig',
    'À': 'Agrave', 'Á': 'Aacute', 'Ä': 'Auml', 'Ç': 'Ccedil', 'È': 'Egrave', 'É': 'Eacute',
    'Ë': 'Euml', 'Ï': 'Iuml', 'Ñ': 'Ntilde', 'Ö': 'Ouml', 'Ü': 'Uuml', 'Œ': 'OElig', 'œ': 'oelig',
    'Š': 'Scaron', 'š': 'scaron', 'Ÿ': 'Yuml', 'ƒ': 'fnof', 'ˆ': 'circ', '˜': 'tilde',
    '–': 'ndash', '—': 'mdash', '‚': 'sbquo', '„': 'bdquo', '†': 'dagger', '‡': 'Dagger',
    '‰': 'permil', '‹': 'lsaquo', '›': 'rsaquo', '←': 'larr', '⇒': 'rArr', '∀': 'forall',
    '∃': 'exist', '∅': 'empty', '∇': 'nabla', '∈': 'isin', '∉': 'notin', '∏': 'prod',
    '∑': 'sum', '−': 'minus', '∗': 'lowast', '√': 'radic', '∝': 'prop', '∠': 'ang',
    '∧': 'and', '∨': 'or', '∩': 'cap', '∪': 'cup', '∫': 'int', '∴': 'there4', '∼': 'sim',
    '≅': 'cong', '≈': 'asymp', '≡': 'equiv', '⊂': 'sub', '⊃': 'sup', '⊆': 'sube', '⊇': 'supe',
    '⊕': 'oplus', '⊗': 'otimes', '⊥': 'perp', '⋅': 'sdot', '⌈': 'lceil', '⌉': 'rceil',
    '⌊': 'lfloor', '⌋': 'rfloor', '〈': 'lang', '〉': 'rang', '◊': 'loz', '♣': 'clubs',
  };
  const ENTITY_BY_NAME = {};
  Object.keys(NAMED_ENTITIES).forEach((ch) => { ENTITY_BY_NAME[NAMED_ENTITIES[ch]] = ch; });
  window.BOX_TOOLS.htmlent = function (root, T) {
    const dir = T.seg([['enc', '编码（转义）'], ['dec', '解码（还原）']], 'enc', () => ui.run());
    const mode = T.select([
      ['basic', '仅常用 < > & " \''], ['named', '命名实体优先'],
      ['dec', '数字实体（十进制）'], ['hex', '数字实体（十六进制）'],
      ['nonascii', '全部非 ASCII 转数字实体'],
    ], 'named');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [dir, T.field('编码方式', mode)]));
    const ui = T.ioTool(root, {
      placeholder: '输入要转义的文本，如 <a href="x?a=1&b=2">© 2026</a>',
      example: '<p title="Tom & Jerry">© 2026 · 价格 ¥100 → 完成 ✓</p>', prefillExample: true,
      rows: 8, watch: [mode],
      transform(v) {
        if (!v) return '';
        if (dir.get() === 'dec') {
          return v.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]+);/g, (whole, body) => {
            if (body[0] === '#') {
              const cp = body[1] === 'x' || body[1] === 'X'
                ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
              if (!isFinite(cp) || cp < 0 || cp > 0x10FFFF) return whole;
              try { return String.fromCodePoint(cp); } catch (e) { return whole; }
            }
            return body in ENTITY_BY_NAME ? ENTITY_BY_NAME[body] : whole;
          }).replace(/&(amp|lt|gt|quot|apos|nbsp)(?![a-zA-Z0-9;])/g,
            (w, name) => ENTITY_BY_NAME[name] || w);
        }
        const m = mode.value;
        let out = '';
        for (const ch of v) {
          const cp = ch.codePointAt(0);
          if (m === 'basic') {
            out += { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch;
          } else if (m === 'named') {
            if (NAMED_ENTITIES[ch]) out += '&' + NAMED_ENTITIES[ch] + ';';
            else if (cp > 127) out += '&#' + cp + ';';
            else out += ch;
          } else if (m === 'dec') {
            out += (cp > 127 || '&<>"\''.includes(ch)) ? '&#' + cp + ';' : ch;
          } else if (m === 'hex') {
            out += (cp > 127 || '&<>"\''.includes(ch)) ? '&#x' + cp.toString(16).toUpperCase() + ';' : ch;
          } else {
            out += cp > 127 ? '&#' + cp + ';'
              : ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch);
          }
        }
        return out;
      },
      meta: (i, o) => i ? '输入 ' + [...i].length + ' 字符 → 输出 ' + o.length + ' 字符' : '',
    });
    const chips = ['&amp;', '&lt;', '&gt;', '&quot;', '&nbsp;', '&copy;', '&reg;', '&trade;',
      '&hellip;', '&mdash;', '&larr;', '&rarr;', '&check;', '&times;', '&divide;', '&deg;']
      .map((e) => T.btn(e, 'btn-ghost btn-sm', () => T.copyText(e)));
    root.appendChild(T.h('div', { class: 'pane' }, [
      T.h('div', { class: 'pane-label', text: '常用实体（点击复制）' }),
      T.h('div', { class: 'row wrap' }, chips),
    ]));
  };

  /* ---------- jsoncsv JSON ↔ CSV ---------- */
  window.BOX_TOOLS.jsoncsv = function (root, T) {
    const dir = T.seg([['j2c', 'JSON → CSV'], ['c2j', 'CSV → JSON']], 'j2c', () => ui.run());
    const delim = T.select([[',', '逗号 ,'], [';', '分号 ;'], ['\t', 'Tab'], ['|', '竖线 |']], ',');
    const flat = T.checkbox('嵌套对象拍平（a.b.c）', true);
    const header = T.checkbox('首行是表头', true);
    const infer = T.checkbox('CSV 转 JSON 时推断类型', true);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      dir, T.field('分隔符', delim), flat, header, infer,
    ]));
    const ui = T.ioTool(root, {
      placeholder: '粘贴 JSON 对象数组…',
      example: '[{"name":"张三","age":28,"addr":{"city":"北京","zip":"100000"},"tags":["vip","new"]},\n {"name":"李四","age":35,"addr":{"city":"上海","zip":"200000"},"tags":[]}]',
      prefillExample: true, rows: 12, watch: [delim, flat, header, infer],
      downloadName: 'output.csv',
      transform(v) {
        const s = v.trim();
        if (!s) return '';
        const d = delim.value;
        if (dir.get() === 'j2c') {
          let data;
          try { data = JSON.parse(s); } catch (e) { throw new Error('JSON 解析失败：' + e.message); }
          if (!Array.isArray(data)) data = [data];
          if (!data.length) return '';
          if (data.every((r) => Array.isArray(r))) {
            return toCSV(data.map((r) => r.map((c) =>
              c && typeof c === 'object' ? JSON.stringify(c) : c)), d);
          }
          const rows = data.map((item) => {
            if (!item || typeof item !== 'object') return { value: item };
            if (flat.box.checked) return flattenObj(item, '', {});
            const o = {};
            Object.keys(item).forEach((k) => {
              o[k] = item[k] && typeof item[k] === 'object' ? JSON.stringify(item[k]) : item[k];
            });
            return o;
          });
          const cols = [];
          rows.forEach((r) => Object.keys(r).forEach((k) => { if (!cols.includes(k)) cols.push(k); }));
          const out = rows.map((r) => cols.map((c) => r[c] == null ? '' : r[c]));
          if (header.box.checked) out.unshift(cols);
          return toCSV(out, d);
        }
        const rows = parseCSV(s, d);
        if (!rows.length) return '[]';
        let heads, body;
        if (header.box.checked) { heads = rows[0]; body = rows.slice(1); }
        else { heads = rows[0].map((_, i) => 'col' + (i + 1)); body = rows; }
        const objs = body.map((r) => {
          const o = {};
          heads.forEach((h, i) => { o[h] = infer.box.checked ? inferValue(r[i] == null ? '' : r[i]) : (r[i] || ''); });
          return flat.box.checked ? unflattenObj(o) : o;
        });
        return JSON.stringify(objs, null, 2);
      },
      meta: (i, o) => o ? '输出 ' + o.split('\n').length + ' 行' : '',
    });
  };

  /* ---------- queryjson Query ↔ JSON ---------- */
  function parseQueryKey(key) {
    const parts = [];
    const m = key.match(/^([^\[]*)((?:\[[^\]]*\])*)$/);
    if (!m) return [key];
    if (m[1]) parts.push(m[1]);
    const re = /\[([^\]]*)\]/g; let mm;
    while ((mm = re.exec(m[2]))) parts.push(mm[1]);
    return parts.length ? parts : [key];
  }
  function assignNested(rootObj, parts, value) {
    let cur = rootObj;
    parts.forEach((p, i) => {
      const last = i === parts.length - 1;
      if (last) {
        if (p === '') { if (Array.isArray(cur)) cur.push(value); }
        else if (cur[p] === undefined) cur[p] = value;
        else if (Array.isArray(cur[p])) cur[p].push(value);
        else cur[p] = [cur[p], value];
        return;
      }
      const next = parts[i + 1];
      const wantArray = next === '' || /^\d+$/.test(next);
      if (p === '') {
        const child = wantArray ? [] : {};
        if (Array.isArray(cur)) cur.push(child);
        cur = child;
      } else {
        if (cur[p] == null || typeof cur[p] !== 'object') cur[p] = wantArray ? [] : {};
        cur = cur[p];
      }
    });
  }
  function buildQuery(obj, prefix, pairs, arrayStyle) {
    if (obj == null || typeof obj !== 'object') {
      pairs.push([prefix, obj == null ? '' : String(obj)]);
      return;
    }
    if (Array.isArray(obj)) {
      if (!obj.length) { pairs.push([prefix, '']); return; }
      obj.forEach((v, i) => {
        const key = arrayStyle === 'index' ? prefix + '[' + i + ']'
          : arrayStyle === 'repeat' ? prefix : prefix + '[]';
        buildQuery(v, key, pairs, arrayStyle);
      });
      return;
    }
    const keys = Object.keys(obj);
    if (!keys.length) { if (prefix) pairs.push([prefix, '']); return; }
    keys.forEach((k) => buildQuery(obj[k], prefix ? prefix + '[' + k + ']' : k, pairs, arrayStyle));
  }
  window.BOX_TOOLS.queryjson = function (root, T) {
    const dir = T.seg([['q2j', 'Query → JSON'], ['j2q', 'JSON → Query']], 'q2j', () => ui.run());
    const nested = T.checkbox('解析嵌套 a[b]=1', true);
    const infer = T.checkbox('推断数字/布尔类型', true);
    const arrayStyle = T.select([['bracket', '数组 a[]=1&a[]=2'], ['index', '数组 a[0]=1'], ['repeat', '数组 a=1&a=2']], 'bracket');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [dir, nested, infer, T.field('数组格式', arrayStyle)]));
    const ui = T.ioTool(root, {
      placeholder: '粘贴查询串或完整 URL，如 https://example.com/?a=1&b[x]=2',
      example: 'https://example.com/search?q=hello+world&page=2&filter[cat]=book&filter[tags][]=new&filter[tags][]=hot&debug=true',
      prefillExample: true, rows: 10, watch: [nested, infer, arrayStyle],
      transform(v) {
        let s = v.trim();
        if (!s) return '';
        if (dir.get() === 'j2q') {
          let data;
          try { data = JSON.parse(s); } catch (e) { throw new Error('JSON 解析失败：' + e.message); }
          if (!data || typeof data !== 'object') throw new Error('JSON 顶层需要是对象或数组');
          const pairs = [];
          buildQuery(data, '', pairs, arrayStyle.value);
          return pairs.map(([k, val]) =>
            encodeURIComponent(k).replace(/%5B/g, '[').replace(/%5D/g, ']') + '=' + encodeURIComponent(val)).join('&');
        }
        const qIdx = s.indexOf('?');
        if (qIdx >= 0) s = s.slice(qIdx + 1);
        s = s.split('#')[0];
        const result = {};
        s.split('&').filter(Boolean).forEach((pair) => {
          const eq = pair.indexOf('=');
          const rawK = eq >= 0 ? pair.slice(0, eq) : pair;
          const rawV = eq >= 0 ? pair.slice(eq + 1) : '';
          let k, val;
          try {
            k = decodeURIComponent(rawK.replace(/\+/g, ' '));
            val = decodeURIComponent(rawV.replace(/\+/g, ' '));
          } catch (e) { k = rawK; val = rawV; }
          const value = infer.box.checked ? inferValue(val) : val;
          if (nested.box.checked) assignNested(result, parseQueryKey(k), value);
          else if (result[k] === undefined) result[k] = value;
          else if (Array.isArray(result[k])) result[k].push(value);
          else result[k] = [result[k], value];
        });
        return JSON.stringify(result, null, 2);
      },
    });
  };

  /* ---------- json2go JSON 转 Go Struct ---------- */
  const GO_ACRONYMS = { id: 'ID', url: 'URL', api: 'API', json: 'JSON', http: 'HTTP', https: 'HTTPS', ip: 'IP', uuid: 'UUID', sql: 'SQL', html: 'HTML', xml: 'XML', css: 'CSS', ui: 'UI', os: 'OS', cpu: 'CPU', ram: 'RAM' };
  function goFieldName(key) {
    const parts = String(key).split(/[^a-zA-Z0-9]+/).filter(Boolean);
    if (!parts.length) return 'Field';
    let name = parts.map((p) => {
      const low = p.toLowerCase();
      if (GO_ACRONYMS[low]) return GO_ACRONYMS[low];
      // camelCase 拆分后逐段大写
      return p.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(' ')
        .map((w) => GO_ACRONYMS[w.toLowerCase()] || w[0].toUpperCase() + w.slice(1)).join('');
    }).join('');
    if (/^\d/.test(name)) name = 'F' + name;
    return name;
  }
  function mergeSamples(samples) {
    // 返回合并后的样本值（对象合并键，数组合并元素）
    const nonNull = samples.filter((s) => s !== null && s !== undefined);
    if (!nonNull.length) return null;
    if (nonNull.every((s) => s && typeof s === 'object' && !Array.isArray(s))) {
      const merged = {};
      nonNull.forEach((o) => Object.keys(o).forEach((k) => {
        merged[k] = k in merged ? mergeSamples([merged[k], o[k]]) : o[k];
      }));
      return merged;
    }
    if (nonNull.every((s) => Array.isArray(s))) {
      const elems = [];
      nonNull.forEach((a) => a.forEach((e) => elems.push(e)));
      return [mergeSamples(elems.length ? elems : [null])];
    }
    const types = new Set(nonNull.map((s) => typeof s));
    if (types.size === 1) {
      if (types.has('number')) return nonNull.some((n) => !Number.isInteger(n)) ? 1.5 : 1;
      return nonNull[0];
    }
    if ([...types].every((t) => t === 'number')) return 1.5;
    return '__any__';
  }
  window.BOX_TOOLS.json2go = function (root, T) {
    const rootName = T.input('text', 'Root', 'Root');
    const omitempty = T.checkbox('omitempty', true);
    const inline = T.checkbox('嵌套用匿名 struct', false);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.field('根结构体名', rootName), omitempty, inline,
    ]));
    const ui = T.ioTool(root, {
      placeholder: '粘贴 JSON…',
      example: '{"user_id":1024,"name":"张三","score":98.5,"vip":true,"tags":["a","b"],"address":{"city":"北京","zip":"100000"},"orders":[{"order_id":"A1","amount":99.9,"paid":true},{"order_id":"A2","amount":10,"extra":"x"}]}',
      prefillExample: true, rows: 14, watch: [rootName, omitempty, inline], downloadName: 'model.go',
      transform(v) {
        const s = v.trim();
        if (!s) return '';
        let data;
        try { data = JSON.parse(s); } catch (e) { throw new Error('JSON 解析失败：' + e.message); }
        const types = [];
        const usedNames = new Set();
        function uniqueName(base) {
          let name = base, i = 2;
          while (usedNames.has(name)) name = base + (i++);
          usedNames.add(name);
          return name;
        }
        function goType(value, hintName, indent) {
          if (value === null || value === '__any__') return 'interface{}';
          if (typeof value === 'string') {
            if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) return 'time.Time';
            return 'string';
          }
          if (typeof value === 'boolean') return 'bool';
          if (typeof value === 'number') return Number.isInteger(value) ? 'int64' : 'float64';
          if (Array.isArray(value)) {
            if (!value.length) return '[]interface{}';
            return '[]' + goType(mergeSamples(value), hintName, indent);
          }
          // object
          if (inline.box.checked && indent > 0) return structBody(value, indent);
          const name = uniqueName(goFieldName(hintName || 'Item'));
          types.push({ name, body: structBody(value, 0) });
          return name;
        }
        function structBody(obj, indent) {
          const pad = '\t'.repeat(indent + 1);
          const keys = Object.keys(obj);
          if (!keys.length) return 'struct{}';
          const seen = {};
          const lines = keys.map((k) => {
            let fname = goFieldName(k);
            if (seen[fname]) fname += ++seen[fname]; else seen[fname] = 1;
            const tag = '`json:"' + k + (omitempty.box.checked ? ',omitempty' : '') + '"`';
            return pad + fname + ' ' + goType(obj[k], k, indent + 1) + ' ' + tag;
          });
          return 'struct {\n' + lines.join('\n') + '\n' + '\t'.repeat(indent) + '}';
        }
        const rootTypeName = uniqueName(goFieldName(rootName.value || 'Root'));
        let rootDecl;
        if (Array.isArray(data)) {
          const elem = mergeSamples(data);
          rootDecl = 'type ' + rootTypeName + ' []' + goType(elem, rootTypeName + 'Item', 0);
        } else if (data && typeof data === 'object') {
          rootDecl = 'type ' + rootTypeName + ' ' + structBody(data, 0);
        } else {
          rootDecl = 'type ' + rootTypeName + ' ' + goType(data, rootTypeName, 0);
        }
        const decls = [rootDecl].concat(types.map((t) => 'type ' + t.name + ' ' + t.body));
        let out = decls.join('\n\n');
        if (out.includes('time.Time')) out = '// 需要 import "time"\n\n' + out;
        return out;
      },
    });
  };

  /* ---------- fraction 分数 ---------- */
  function makeFrac(n, d) {
    if (d === 0n) throw new Error('分母不能为 0');
    if (d < 0n) { n = -n; d = -d; }
    const g = gcdBig(n, d);
    return [n / g, d / g];
  }
  function decimalToFrac(str) {
    const s = String(str).trim();
    const rep = s.match(/^(-?)(\d*)\.(\d*)\((\d+)\)$/);
    if (rep) {
      const sign = rep[1] === '-' ? -1n : 1n;
      const intPart = BigInt(rep[2] || '0');
      const nonRep = rep[3], repPart = rep[4];
      const a = BigInt((nonRep + repPart) || '0');
      const b = BigInt(nonRep || '0');
      const denom = BigInt('9'.repeat(repPart.length) + '0'.repeat(nonRep.length));
      const frac = makeFrac(a - b, denom);
      return makeFrac(sign * (intPart * frac[1] + frac[0]), frac[1]);
    }
    const m = s.match(/^(-?)(\d+)(?:\.(\d+))?$/);
    if (!m) throw new Error('请输入小数，如 0.75 或循环小数 0.(3)、0.1(6)');
    const sign = m[1] === '-' ? -1n : 1n;
    const fracDigits = m[3] || '';
    const num = BigInt(m[2] + fracDigits);
    const den = 10n ** BigInt(fracDigits.length);
    return makeFrac(sign * num, den);
  }
  function approxFrac(x, maxDen) {
    // 连分数逼近
    let [h1, h2, k1, k2] = [1n, 0n, 0n, 1n];
    let v = x;
    for (let i = 0; i < 64; i++) {
      const a = BigInt(Math.floor(v));
      [h1, h2] = [a * h1 + h2, h1];
      [k1, k2] = [a * k1 + k2, k1];
      if (k1 > BigInt(maxDen)) { return makeFrac(h2, k2); }
      const frac = v - Math.floor(v);
      if (frac < 1e-12) break;
      v = 1 / frac;
    }
    return makeFrac(h1, k1);
  }
  function parseFracToken(tok) {
    const mixed = tok.match(/^(-?\d+)_(\d+)\/(\d+)$/);
    if (mixed) {
      const whole = BigInt(mixed[1]);
      const sign = whole < 0n ? -1n : 1n;
      return makeFrac(whole * BigInt(mixed[3]) + sign * BigInt(mixed[2]), BigInt(mixed[3]));
    }
    const f = tok.match(/^(-?\d+)\/(-?\d+)$/);
    if (f) return makeFrac(BigInt(f[1]), BigInt(f[2]));
    return decimalToFrac(tok);
  }
  function evalFracExpr(expr) {
    const tokens = String(expr).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-')
      .match(/-?\d+_\d+\/\d+|-?\d+\/\d+|-?\d+\.\d+(?:\(\d+\))?|-?\.\d+|-?\d+|[+\-*/()]/g);
    if (!tokens || !tokens.length) throw new Error('请输入算式，如 1/2 + 1/3 * 2');
    let pos = 0;
    const peek = () => tokens[pos];
    function parseExpr() {
      let left = parseTerm();
      while (peek() === '+' || peek() === '-') {
        const op = tokens[pos++];
        const right = parseTerm();
        left = op === '+'
          ? makeFrac(left[0] * right[1] + right[0] * left[1], left[1] * right[1])
          : makeFrac(left[0] * right[1] - right[0] * left[1], left[1] * right[1]);
      }
      return left;
    }
    function parseTerm() {
      let left = parseFactor();
      while (peek() === '*' || peek() === '/') {
        const op = tokens[pos++];
        const right = parseFactor();
        if (op === '*') left = makeFrac(left[0] * right[0], left[1] * right[1]);
        else {
          if (right[0] === 0n) throw new Error('不能除以 0');
          left = makeFrac(left[0] * right[1], left[1] * right[0]);
        }
      }
      return left;
    }
    function parseFactor() {
      const t = tokens[pos++];
      if (t === '(') { const v = parseExpr(); if (tokens[pos++] !== ')') throw new Error('括号不匹配'); return v; }
      if (t === '-') { const v = parseFactor(); return [-v[0], v[1]]; }
      if (t === '+') return parseFactor();
      if (t == null) throw new Error('算式不完整');
      return parseFracToken(t);
    }
    const result = parseExpr();
    if (pos < tokens.length) throw new Error('算式有无法识别的部分：' + tokens.slice(pos).join(' '));
    return result;
  }
  function fracDescribe([n, d]) {
    const lines = ['最简分数：' + (d === 1n ? n.toString() : n + '/' + d)];
    const absN = n < 0n ? -n : n;
    if (d !== 1n && absN > d) {
      const whole = n / d, rem = absN % d;
      if (rem !== 0n) lines.push('带分数：' + whole + ' 又 ' + rem + '/' + d);
    }
    const dec = Number(n) / Number(d);
    lines.push('小数：' + (isFinite(dec) ? String(Math.round(dec * 1e12) / 1e12) : '超出显示范围'));
    lines.push('百分数：' + (Math.round(dec * 1e10) / 1e8) + '%');
    return lines.join('\n');
  }
  window.BOX_TOOLS.fraction = function (root, T) {
    const mode = T.seg([['d2f', '小数 → 分数'], ['f2d', '分数 → 小数'], ['calc', '分数四则运算']], 'd2f', () => ui.run());
    const approx = T.checkbox('近似（分母 ≤ 1000）', false);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [mode, approx]));
    const ui = T.ioTool(root, {
      placeholder: '输入小数，如 0.75；循环小数写 0.(3) 或 0.1(6)',
      example: '0.1(6)', prefillExample: true, rows: 6, watch: [approx],
      transform(v) {
        const s = v.trim();
        if (!s) return '';
        if (mode.get() === 'calc') return fracDescribe(evalFracExpr(s));
        if (mode.get() === 'f2d') {
          const f = s.includes('/') || s.includes('_') ? parseFracToken(s.replace(/\s+/g, '_').replace(/又/g, '_'))
            : decimalToFrac(s);
          return fracDescribe(f);
        }
        if (approx.box.checked && !s.includes('(')) {
          const x = Number(s);
          if (!isFinite(x)) throw new Error('请输入小数，如 0.75');
          const f = approxFrac(x, 1000);
          return fracDescribe(f) + '\n（近似值，误差约 ' +
            Math.abs(x - Number(f[0]) / Number(f[1])).toExponential(2) + '）';
        }
        return fracDescribe(decimalToFrac(s));
      },
    });
    root.appendChild(T.h('p', { class: 'hint', text: '四则运算支持括号与带分数（写作 1_1/2），如 (1/2 + 1/3) * 2。' }));
  };

  /* ---------- temperature 温度换算 ---------- */
  const TEMP_SCALES = [
    ['c', '摄氏度 °C', (v) => v, (c) => c],
    ['f', '华氏度 °F', (v) => (v - 32) * 5 / 9, (c) => c * 9 / 5 + 32],
    ['k', '开尔文 K', (v) => v - 273.15, (c) => c + 273.15],
    ['r', '兰氏度 °R', (v) => v * 5 / 9 - 273.15, (c) => (c + 273.15) * 9 / 5],
    ['re', '列氏度 °Ré', (v) => v * 5 / 4, (c) => c * 4 / 5],
  ];
  window.BOX_TOOLS.temperature = function (root, T) {
    const value = T.input('number', '输入温度', '37');
    const from = T.seg(TEMP_SCALES.map(([k, label]) => [k, label]), 'c', () => run());
    const err = T.errorBox();
    const out = T.h('div', { class: 'stack' });
    const fmt = (n) => String(Math.round(n * 10000) / 10000);
    function run() {
      err.clear();
      const v = Number(value.value);
      if (value.value === '' || !isFinite(v)) { out.replaceChildren(); return; }
      const scale = TEMP_SCALES.find(([k]) => k === from.get());
      const celsius = scale[2](v);
      if (celsius < -273.150001) {
        err.show('低于绝对零度（-273.15°C），物理上不存在');
        out.replaceChildren();
        return;
      }
      const rows = TEMP_SCALES.map(([k, label, , fromC]) => [label, fmt(fromC(celsius))]);
      const refs = [
        ['绝对零度', -273.15], ['水结冰', 0], ['冰箱冷藏', 4], ['室温', 25],
        ['人体体温', 37], ['洗澡水', 40], ['水沸腾（1 标准大气压）', 100],
        ['食用油烟点（约）', 200], ['太阳表面（约）', 5505],
      ];
      out.replaceChildren(
        T.kvTable(rows),
        T.h('div', { class: 'pane' }, [
          T.h('div', { class: 'pane-label', text: '常用温度参考（点击填入）' }),
          T.h('div', { class: 'row wrap' }, refs.map(([label, c]) =>
            T.btn(label + ' ' + c + '°C', 'btn-ghost btn-sm', () => {
              from.set('c'); value.value = c; run();
            }))),
        ]));
    }
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [T.field('温度值', value)]));
    root.appendChild(from);
    root.appendChild(err.el);
    root.appendChild(out);
    T.onInput([value], run);
    run();
  };

  /* ---------- csvmd CSV ↔ Markdown 表格 ---------- */
  window.BOX_TOOLS.csvmd = function (root, T) {
    const dir = T.seg([['c2m', 'CSV → Markdown'], ['m2c', 'Markdown → CSV']], 'c2m', () => ui.run());
    const delim = T.select([['auto', '分隔符：自动'], [',', '逗号'], ['\t', 'Tab (TSV)'], [';', '分号'], ['|', '竖线']], 'auto');
    const align = T.select([['left', '左对齐 :---'], ['center', '居中 :---:'], ['right', '右对齐 ---:'], ['none', '不对齐 ---']], 'left');
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [dir, delim, T.field('对齐', align)]));
    const ui = T.ioTool(root, {
      placeholder: '粘贴 CSV 数据…',
      example: '姓名,年龄,城市\n张三,28,北京\n李四,35,上海', prefillExample: true,
      rows: 12, watch: [delim, align], downloadName: 'table.md',
      transform(v) {
        const s = v.trim();
        if (!s) return '';
        if (dir.get() === 'm2c') {
          const rows = s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
            .filter((l) => !/^\|?[\s:|-]+\|?$/.test(l) || !l.includes('-'))
            .map((l) => {
              let line = l;
              if (line.startsWith('|')) line = line.slice(1);
              if (line.endsWith('|') && !line.endsWith('\\|')) line = line.slice(0, -1);
              return line.split(/(?<!\\)\|/).map((c) =>
                c.trim().replace(/\\\|/g, '|').replace(/<br\s*\/?>/gi, '\n'));
            });
          if (!rows.length) throw new Error('没有解析到 Markdown 表格行');
          const d = delim.value === 'auto' ? ',' : delim.value;
          return toCSV(rows, d);
        }
        const d = delim.value === 'auto' ? detectDelim(s) : delim.value;
        const rows = parseCSV(s, d);
        if (!rows.length) return '';
        const cols = Math.max(...rows.map((r) => r.length));
        const escCell = (c) => String(c == null ? '' : c).replace(/\|/g, '\\|').replace(/\n/g, '<br>');
        const line = (r) => '| ' + Array.from({ length: cols }, (_, i) => escCell(r[i])).join(' | ') + ' |';
        const sep = { left: ':---', center: ':---:', right: '---:', none: '---' }[align.value];
        return [line(rows[0]), '| ' + Array(cols).fill(sep).join(' | ') + ' |']
          .concat(rows.slice(1).map(line)).join('\n');
      },
      meta: (i, o) => o ? '输出 ' + o.split('\n').length + ' 行' : '',
    });
  };

  /* ---------- nato 北约音标拼读 ---------- */
  const NATO = {
    A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf',
    H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike', N: 'November',
    O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform',
    V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu',
    0: 'Zero', 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five',
    6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine',
    '.': 'Decimal', '-': 'Dash', '_': 'Underscore', '@': 'At', '#': 'Hash',
    '/': 'Slash', '\\': 'Backslash', ':': 'Colon', ';': 'Semicolon', ',': 'Comma',
    '!': 'Exclamation', '?': 'Question', '*': 'Asterisk', '+': 'Plus', '=': 'Equals',
    '(': 'Open paren', ')': 'Close paren', '[': 'Open bracket', ']': 'Close bracket',
    "'": 'Apostrophe', '"': 'Quote', '&': 'Ampersand', '%': 'Percent', '$': 'Dollar',
  };
  window.BOX_TOOLS.nato = function (root, T) {
    const dir = T.seg([['spell', '拼读'], ['unspell', '还原（音标词 → 原文）']], 'spell', () => ui.run());
    const upper = T.checkbox('大写显示', false);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [dir, upper]));
    const reverseMap = {};
    Object.keys(NATO).forEach((k) => { reverseMap[NATO[k].toLowerCase()] = k; });
    reverseMap.alpha = 'A'; reverseMap.juliet = 'J'; reverseMap.xray = 'X';
    const ui = T.ioTool(root, {
      placeholder: '输入要拼读的文本，如 Flight MU5101', example: 'Flight MU5101', prefillExample: true,
      rows: 6, watch: [upper],
      transform(v) {
        if (!v.trim()) return '';
        if (dir.get() === 'unspell') {
          return v.split(/\r?\n/).map((line) => line.split(/[\s,，]+/).filter(Boolean)
            .map((w) => {
              const key = w.toLowerCase().replace(/[^a-z-]/g, '');
              return reverseMap[key] != null ? reverseMap[key] : '(' + w + '?)';
            }).join('')).join('\n');
        }
        return v.split(/\r?\n/).map((line) => line.split(' ').map((word) =>
          [...word].map((ch) => {
            const up = ch.toUpperCase();
            if (NATO[up]) {
              const isLower = ch >= 'a' && ch <= 'z';
              return NATO[up] + (isLower ? '（小写）' : '');
            }
            return ch;
          }).join(' - ')).join('  /  ')).join('\n')
          .replace(/^/, upper.box.checked ? '' : '')
          .split('\n').map((l) => upper.box.checked ? l.toUpperCase() : l).join('\n');
      },
    });
    const grid = T.h('div', { class: 'row wrap' },
      Object.keys(NATO).slice(0, 36).map((k) =>
        T.btn(k + ' ' + NATO[k], 'btn-ghost btn-sm', () => T.copyText(NATO[k]))));
    root.appendChild(T.h('div', { class: 'pane' }, [
      T.h('div', { class: 'pane-label', text: '字母与数字对照（点击复制）' }), grid,
    ]));
  };

  /* ---------- base58 ---------- */
  const B58_ALPHABETS = {
    bitcoin: '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz',
    flickr: '123456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ',
  };
  function base58Encode(bytes, alphabet) {
    if (!bytes.length) return '';
    let zeros = 0;
    while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
    const digits = [0];
    for (let i = zeros; i < bytes.length; i++) {
      let carry = bytes[i];
      for (let j = 0; j < digits.length; j++) {
        carry += digits[j] << 8;
        digits[j] = carry % 58;
        carry = Math.floor(carry / 58);
      }
      while (carry) { digits.push(carry % 58); carry = Math.floor(carry / 58); }
    }
    let out = alphabet[0].repeat(zeros);
    for (let i = digits.length - 1; i >= 0; i--) out += alphabet[digits[i]];
    return zeros === bytes.length ? alphabet[0].repeat(zeros) : out;
  }
  function base58Decode(str, alphabet) {
    const map = {};
    [...alphabet].forEach((c, i) => { map[c] = i; });
    let zeros = 0;
    while (zeros < str.length && str[zeros] === alphabet[0]) zeros++;
    const bytes = [0];
    for (let i = zeros; i < str.length; i++) {
      const val = map[str[i]];
      if (val === undefined) throw new Error('包含 Base58 字母表之外的字符：「' + str[i] + '」');
      let carry = val;
      for (let j = 0; j < bytes.length; j++) {
        carry += bytes[j] * 58;
        bytes[j] = carry & 0xff;
        carry >>= 8;
      }
      while (carry) { bytes.push(carry & 0xff); carry >>= 8; }
    }
    const body = zeros === str.length ? [] : bytes.reverse();
    return new Uint8Array(zeros + body.length).map((_, i) => i < zeros ? 0 : body[i - zeros]);
  }
  window.BOX_TOOLS.base58 = function (root, T) {
    const dir = T.seg([['enc', '编码'], ['dec', '解码']], 'enc', () => ui.run());
    const alphabet = T.seg([['bitcoin', 'Bitcoin 字母表'], ['flickr', 'Flickr 字母表']], 'bitcoin', () => ui.run());
    const inputType = T.seg([['text', '文本输入'], ['hex', 'Hex 输入']], 'text', () => ui.run());
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [dir, alphabet, inputType]));
    const ui = T.ioTool(root, {
      placeholder: '输入要编码的文本，如 Hello World', example: 'Hello World', prefillExample: true,
      rows: 6,
      transform(v) {
        const s = v.trim();
        if (!s) return '';
        const alpha = B58_ALPHABETS[alphabet.get()];
        if (dir.get() === 'enc') {
          let bytes;
          if (inputType.get() === 'hex') {
            const hex = s.replace(/[\s:]/g, '').replace(/^0x/i, '');
            if (!/^[0-9a-fA-F]*$/.test(hex) || hex.length % 2) throw new Error('Hex 格式有误（需偶数位十六进制）');
            bytes = new Uint8Array(hex.length / 2);
            for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
          } else bytes = new TextEncoder().encode(v);
          return base58Encode(bytes, alpha);
        }
        const bytes = base58Decode(s.replace(/\s+/g, ''), alpha);
        const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
        let text;
        try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
        catch (e) { text = '（非 UTF-8 文本）'; }
        return '文本：' + text + '\nHex：' + hex + '\n字节数：' + bytes.length;
      },
    });
    root.appendChild(T.h('p', { class: 'hint', text: 'Base58 不含易混淆字符 0、O、I、l，常用于比特币地址。' }));
  };

  /* ---------- unzip ZIP 解压 ---------- */
  const TEXT_EXT = /\.(txt|md|json|xml|csv|html?|css|js|ts|py|java|c|cpp|h|go|rs|sh|yml|yaml|toml|ini|cfg|log|svg)$/i;
  const IMG_EXT = /\.(png|jpe?g|gif|webp|bmp|svg)$/i;
  window.BOX_TOOLS.unzip = function (root, T) {
    const err = T.errorBox();
    const out = T.h('div', { class: 'stack' });
    let currentZip = null;
    async function open(file) {
      err.clear();
      out.replaceChildren(T.h('p', { class: 'hint', text: '正在读取 ' + file.name + ' …' }));
      if (typeof JSZip === 'undefined') { err.show('JSZip 组件未加载，请刷新页面重试'); return; }
      try {
        currentZip = await JSZip.loadAsync(file);
      } catch (e) {
        err.show('无法打开该 ZIP 文件：' + (e.message || e) + '。加密压缩包不受支持，请先在本地解密。');
        out.replaceChildren();
        return;
      }
      const entries = Object.values(currentZip.files)
        .sort((a, b) => a.name.localeCompare(b.name));
      const files = entries.filter((e) => !e.dir);
      const totalSize = files.reduce((sum, e) => sum + (e._data && e._data.uncompressedSize || 0), 0);
      const preview = T.h('div', { class: 'stack' });
      const rows = entries.map((entry) => {
        const size = entry._data && entry._data.uncompressedSize;
        const actions = T.h('span', { class: 'row' });
        if (!entry.dir) {
          actions.appendChild(T.btn('下载', 'btn-ghost btn-sm', async () => {
            const blob = await entry.async('blob');
            T.download(entry.name.split('/').pop(), blob);
          }));
          if (TEXT_EXT.test(entry.name) || IMG_EXT.test(entry.name)) {
            actions.appendChild(T.btn('预览', 'btn-ghost btn-sm', async () => {
              preview.replaceChildren(T.h('p', { class: 'hint', text: '加载预览…' }));
              try {
                if (IMG_EXT.test(entry.name) && !/\.svg$/i.test(entry.name)) {
                  const blob = await entry.async('blob');
                  const img = T.h('img', { alt: entry.name });
                  img.src = URL.createObjectURL(blob);
                  img.style.maxWidth = '100%';
                  preview.replaceChildren(
                    T.h('div', { class: 'pane-label', text: entry.name }), img);
                } else {
                  if (size > 512 * 1024) throw new Error('文件较大（' + T.fmtBytes(size) + '），请下载后查看');
                  const text = await entry.async('string');
                  const ta = T.textarea('', 16);
                  ta.value = text; ta.readOnly = true;
                  preview.replaceChildren(
                    T.h('div', { class: 'row' }, [
                      T.h('span', { class: 'pane-label', text: entry.name }),
                      T.copyBtn(() => text, '复制内容'),
                    ]), ta);
                }
              } catch (e2) {
                preview.replaceChildren(T.h('p', { class: 'error', text: '预览失败：' + (e2.message || e2) }));
              }
            }));
          }
        }
        return T.h('tr', {}, [
          T.h('td', { text: (entry.dir ? '📁 ' : '📄 ') + entry.name }),
          T.h('td', { text: entry.dir ? '—' : T.fmtBytes(size || 0) }),
          T.h('td', { text: entry.date ? entry.date.toLocaleString('zh-CN') : '—' }),
          T.h('td', {}, actions),
        ]);
      });
      const table = T.h('table', { class: 'kv' }, [
        T.h('thead', {}, T.h('tr', {}, [
          T.h('th', { text: '文件名' }), T.h('th', { text: '大小' }),
          T.h('th', { text: '修改时间' }), T.h('th', { text: '操作' }),
        ])),
        T.h('tbody', {}, rows),
      ]);
      out.replaceChildren(
        T.statGrid([[files.length, '文件数'], [entries.length - files.length, '文件夹'],
          [T.fmtBytes(totalSize), '解压后总大小'], [T.fmtBytes(file.size), '压缩包大小']]),
        table, preview);
    }
    root.appendChild(T.fileDrop('.zip,application/zip', false,
      (files) => open(files[0]), '点击选择 .zip 文件，或把压缩包拖到这里'));
    root.appendChild(err.el);
    root.appendChild(out);
    root.appendChild(T.h('p', { class: 'hint', text: '全程在浏览器本地解压，不上传；加密 ZIP 不受支持。' }));
  };

  /* ---------- zipmake 打包 ZIP ---------- */
  window.BOX_TOOLS.zipmake = function (root, T) {
    const err = T.errorBox();
    const items = []; // {name, data: Blob|string, size}
    const listEl = T.h('div', { class: 'stack' });
    const zipName = T.input('text', '压缩包文件名', 'archive.zip');
    const folder = T.input('text', '包内文件夹（可选）', '');
    const level = T.select([
      ['0', '0 不压缩（仅打包）'], ['1', '1 最快'], ['6', '6 均衡（推荐）'], ['9', '9 最高压缩'],
    ], '6');
    const textName = T.input('text', '文本文件名，如 readme.txt', '');
    const textContent = T.textarea('文本文件内容…', 4);
    const progress = T.h('div', { class: 'progress', hidden: true },
      T.h('div', { class: 'progress-bar' }));
    function uniqueName(name) {
      const names = new Set(items.map((i) => i.name));
      if (!names.has(name)) return name;
      const dot = name.lastIndexOf('.');
      const base = dot > 0 ? name.slice(0, dot) : name;
      const ext = dot > 0 ? name.slice(dot) : '';
      let i = 2;
      while (names.has(base + ' (' + i + ')' + ext)) i++;
      return base + ' (' + i + ')' + ext;
    }
    function renderList() {
      if (!items.length) {
        listEl.replaceChildren(T.h('p', { class: 'hint', text: '尚未添加文件' }));
        return;
      }
      const total = items.reduce((s, i) => s + i.size, 0);
      const rows = items.map((item, idx) => T.h('tr', {}, [
        T.h('td', { text: item.name }),
        T.h('td', { text: T.fmtBytes(item.size) }),
        T.h('td', {}, T.btn('移除', 'btn-ghost btn-sm', () => { items.splice(idx, 1); renderList(); })),
      ]));
      listEl.replaceChildren(
        T.h('table', { class: 'kv' }, T.h('tbody', {}, rows)),
        T.h('p', { class: 'hint', text: '共 ' + items.length + ' 个文件，合计 ' + T.fmtBytes(total) }));
    }
    async function generate() {
      err.clear();
      if (!items.length) { err.show('请先添加至少一个文件'); return; }
      if (typeof JSZip === 'undefined') { err.show('JSZip 组件未加载，请刷新页面重试'); return; }
      const zip = new JSZip();
      const prefix = folder.value.trim().replace(/^\/+|\/+$/g, '');
      items.forEach((item) => zip.file((prefix ? prefix + '/' : '') + item.name, item.data));
      const lvl = Number(level.value);
      progress.hidden = false;
      try {
        const blob = await zip.generateAsync({
          type: 'blob',
          compression: lvl === 0 ? 'STORE' : 'DEFLATE',
          compressionOptions: { level: lvl },
        }, (meta) => {
          progress.firstChild.style.width = meta.percent.toFixed(0) + '%';
        });
        let name = zipName.value.trim() || 'archive.zip';
        if (!/\.zip$/i.test(name)) name += '.zip';
        T.download(name, blob);
        T.toast('已生成 ' + name + '（' + T.fmtBytes(blob.size) + '）');
      } catch (e) {
        err.show('打包失败：' + (e.message || e));
      } finally {
        progress.hidden = true;
        progress.firstChild.style.width = '0%';
      }
    }
    root.appendChild(T.fileDrop('', true, (files) => {
      files.forEach((f) => items.push({ name: uniqueName(f.name), data: f, size: f.size }));
      renderList();
    }, '点击选择多个文件，或把文件拖到这里'));
    root.appendChild(T.h('div', { class: 'pane' }, [
      T.h('div', { class: 'pane-label', text: '添加文本文件' }),
      T.field('文件名', textName), textContent,
      T.btn('添加文本文件', 'btn-ghost btn-sm', () => {
        const name = textName.value.trim();
        if (!name) { err.show('请填写文本文件名'); return; }
        err.clear();
        items.push({ name: uniqueName(name), data: textContent.value, size: new Blob([textContent.value]).size });
        textName.value = ''; textContent.value = '';
        renderList();
      }),
    ]));
    root.appendChild(listEl);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.field('压缩包名', zipName), T.field('包内文件夹', folder),
      T.field('压缩级别', level),
      T.btn('生成并下载 ZIP', 'btn-primary', generate),
      T.btn('清空列表', 'btn-ghost btn-sm', () => { items.length = 0; renderList(); }),
    ]));
    root.appendChild(progress);
    root.appendChild(err.el);
    renderList();
  };
})();
