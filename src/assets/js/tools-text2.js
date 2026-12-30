/* Text box batch 2: reverse/lorem/unicode/binary/hextext/rot13/zw/fullhalf/
trimlines/linenum/stringescape/tts/zhconvert/pinyin/mars/kana/fancytext/
emailnorm/asciiart/caption. Own implementation. */
(function () {
'use strict';
window.BOX_TOOLS = window.BOX_TOOLS || {};
const B = window.BOX_TOOLS;

/* ---------- shared helpers ---------- */
function graphemes(s) {
if (typeof Intl!== 'undefined' && Intl.Segmenter) {
try {
const seg = new Intl.Segmenter('zh', { granularity: 'grapheme'});
return Array.from(seg.segment(s), (x) => x.segment);
} catch (e) { /* fall through */}
}
return Array.from(s);
}
const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true});
function segTool(root, T, opts) {
// opts: {modes:[[v,label]..], mode, extra:[els], transform(text,mode), example, meta, inLabel,outLabel,placeholder}
let tool = null;
const modeSeg = T.seg(opts.modes, opts.mode || opts.modes[0][0], () => { if (tool) tool.run();});
const actions = [modeSeg].concat(opts.extra || []);
tool = T.ioTool(root, {
placeholder: opts.placeholder, inLabel: opts.inLabel, outLabel: opts.outLabel,
example: opts.example, prefillExample: opts.prefillExample!== false,
downloadName: opts.downloadName,
actions, watch: opts.watch || [],
transform: (text) => opts.transform(text, modeSeg.get()),
meta: opts.meta? (i, o) => opts.meta(i, o, modeSeg.get()): undefined,
});
tool.modeSeg = modeSeg;
return tool;
}

/* ================= reverse 文本反转 ================= */
B['reverse'] = function (root, T) {
const keepPunct = T.checkbox('保留标点位置', false);
const PUNCT = /[\s，。！？、；：·…—「」『』（）《》〈〉""''.,!?;:'"()\[\]{}<>\/\\|@#$%^&*+=~`_-]/;
function revChars(s) {
const g = graphemes(s);
if (!keepPunct.box.checked) return g.reverse().join('');
const movable = g.filter((c) =>!PUNCT.test(c)).reverse();
let i = 0;
return g.map((c) => (PUNCT.test(c)? c: movable[i++])).join('');
}
segTool(root, T, {
modes: [['chars', '整段字符'], ['eachline', '逐行字符'], ['words', '逐词词序'], ['lines', '行序']],
extra: [keepPunct], watch: [keepPunct],
example: 'Hello 世界 👋🏽\n第二行 text here',
transform(text, mode) {
if (!text) return '';
if (mode === 'chars') return revChars(text);
if (mode === 'eachline') return text.split('\n').map(revChars).join('\n');
if (mode === 'lines') return text.split('\n').reverse().join('\n');
// words: reverse word order per line, keep separators structure simple
return text.split('\n').map((line) => {
const parts = line.split(/(\s+)/);
const words = parts.filter((p) => p &&!/^\s+$/.test(p)).reverse();
let i = 0;
return parts.map((p) => (!p || /^\s+$/.test(p)? p: words[i++])).join('');
}).join('\n');
},
meta: (i, o) => i? '共 ' + graphemes(i).length + ' 个字素簇（emoji 按整体处理）': '',
});
root.appendChild(T.h('p', { class: 'hint', text: '字符反转按字素簇处理，组合 emoji（如 👋🏽、国旗、家庭 emoji）不会被拆散。「保留标点位置」只对字符模式生效。'}));
};

/* ================= lorem Lorem Ipsum ================= */
B['lorem'] = function (root, T) {
const EN = ('lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum perspiciatis unde omnis iste natus error voluptatem accusantium doloremque laudantium totam rem aperiam eaque ipsa quae ab illo inventore veritatis quasi architecto beatae vitae dicta explicabo nemo enim ipsam voluptatem quia voluptas aspernatur odit aut fugit consequuntur magni dolores eos qui ratione sequi nesciunt neque porro quisquam dolorem numquam eius modi tempora incidunt magnam quaerat').split(' ');
const ZH_SUBJ = ['清晨的微光', '城市的街道', '远处的山峦', '桌上的茶杯', '窗外的雨声', '旧时的信件', '安静的图书馆', '夏日的晚风', '码头的渔船', '山间的溪流', '巷口的桂花', '夜空的星辰'];
const ZH_VERB = ['静静地停留在', '缓缓地流淌过', '轻轻地落在', '悄悄地漫过', '稳稳地停靠在', '慢慢地消失在', '清晰地映照着', '温柔地包裹着'];
const ZH_OBJ = ['岁月的褶皱里', '时光的缝隙中', '记忆的深处', '梦境的边缘', '故事的开头', '生活的日常里', '心灵的角落', '远方的地平线'];
const ZH_TAIL = ['让人忍不住驻足凝望', '仿佛一切都慢了下来', '带着淡淡的回甘', '诉说着不为人知的往事', '等待着有心人去发现', '在平凡中透着微光', '如同初见时的模样', '留下一段安静的时光'];
const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];
function enSentence() {
const n = 6 + rnd(10), w = [];
for (let i = 0; i < n; i++) w.push(pick(EN));
const s = w.join(' ');
return s.charAt(0).toUpperCase() + s.slice(1) + '.';
}
function zhSentence() {
return pick(ZH_SUBJ) + pick(ZH_VERB) + pick(ZH_OBJ) + '，' + pick(ZH_TAIL) + '。';
}
const langSeg = T.seg([['zh', '中文假文'], ['en', '英文 Lorem']], 'zh', () => gen());
const paras = T.input('number', '段落数', 3); paras.min = 1; paras.max = 50; paras.style.width = '90px';
const sents = T.input('number', '每段句数', 4); sents.min = 1; sents.max = 30; sents.style.width = '90px';
const asHtml = T.checkbox('输出 HTML <p> 标签', false);
const out = T.textarea('生成结果…', 14); out.readOnly = true;
const meta = T.h('span', { class: 'hint'});
function gen() {
const p = Math.max(1, Math.min(50, +paras.value || 3));
const s = Math.max(1, Math.min(30, +sents.value || 4));
const list = [];
for (let i = 0; i < p; i++) {
const ss = [];
for (let j = 0; j < s; j++) ss.push(langSeg.get() === 'zh'? zhSentence(): enSentence());
list.push(langSeg.get() === 'zh'? ss.join(''): ss.join(' '));
}
out.value = asHtml.box.checked? list.map((x) => '<p>' + x + '</p>').join('\n'): list.join('\n\n');
meta.textContent = '共 ' + p + ' 段 · ' + out.value.replace(/\s/g, '').length + ' 字';
}
root.appendChild(T.h('div', { class: 'tool-toolbar'}, [
T.h('div', { class: 'row wrap'}, [
langSeg,
T.field('段落数', paras), T.field('每段句数', sents), asHtml,
T.btn('重新生成', 'btn-primary btn-sm', gen),
T.copyBtn(() => out.value),
T.btn('下载 TXT', 'btn-ghost btn-sm', () => T.download('lorem.txt', out.value)),
]), meta,
]));
root.appendChild(T.h('div', { class: 'pane'}, [T.h('div', { class: 'pane-label', text: '占位文本'}), out]));
T.onInput([paras, sents, asHtml], gen);
gen();
};

/* ================= unicode Unicode 转义 ================= */
B['unicode'] = function (root, T) {
const fmt = T.select([
['u', '\\uXXXX（代理对）'], ['ubrace', '\\u{XXXXX}'], ['entity', 'HTML 实体 &#xXXXX;'],
['entity10', 'HTML 实体 &#十进制;'], ['utf8', 'UTF-8 字节（十六进制）'],
], 'u');
const onlyNonAscii = T.checkbox('仅转义非 ASCII', true);
function encode(text) {
const f = fmt.value;
if (f === 'utf8') return Array.from(enc.encode(text), (b) => b.toString(16).padStart(2, '0')).join(' ');
let out = '';
for (const ch of text) {
const cp = ch.codePointAt(0);
if (onlyNonAscii.box.checked && cp < 128 && f!== 'entity' && f!== 'entity10') { out += ch; continue;}
if (f === 'u') {
if (cp <= 0xFFFF) out += '\\u' + cp.toString(16).padStart(4, '0');
else { const v = cp - 0x10000; out += '\\u' + (0xD800 + (v >> 10)).toString(16) + '\\u' + (0xDC00 + (v & 0x3FF)).toString(16);}
} else if (f === 'ubrace') out += '\\u{' + cp.toString(16) + '}';
else if (f === 'entity') out += (cp < 128 && onlyNonAscii.box.checked)? ch: '&#x' + cp.toString(16) + ';';
else out += (cp < 128 && onlyNonAscii.box.checked)? ch: '&#' + cp + ';';
}
return out;
}
function decode(text) {
const f = fmt.value;
if (f === 'utf8') {
const hex = text.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '');
if (!hex) return '';
if (hex.length % 2) throw new Error('十六进制字节长度为奇数，请检查输入');
const bytes = new Uint8Array(hex.length / 2);
for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
try { return dec.decode(bytes);} catch (e) { throw new Error('不是合法的 UTF-8 字节序列');}
}
return text
.replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
.replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d));
}
segTool(root, T, {
modes: [['enc', '文本 → 转义'], ['dec', '转义 → 文本']],
extra: [fmt, onlyNonAscii], watch: [fmt, onlyNonAscii],
example: '中文 test 😀',
transform: (text, mode) => (mode === 'enc'? encode(text): decode(text)),
});
};

/* ================= binary 文本 ↔ 二进制 ================= */
B['binary'] = function (root, T) {
const radixSegHolder = {};
const sep = T.select([[' ', '空格分隔'], ['', '无分隔'], [',', '逗号分隔']], ' ');
function convert(text, mode) {
const radix = +radixSegHolder.seg.get();
const width = radix === 2? 8: radix === 8? 3: 2;
if (mode === 'enc') {
return Array.from(enc.encode(text), (b) => b.toString(radix).padStart(width, '0')).join(sep.value);
}
const clean = text.trim();
if (!clean) return '';
let parts;
if (/[\s,]/.test(clean)) parts = clean.split(/[\s,]+/).filter(Boolean);
else {
if (clean.length % width) throw new Error('无分隔输入长度应为 ' + width + ' 的倍数');
parts = clean.match(new RegExp('.{' + width + '}', 'g')) || [];
}
const bytes = new Uint8Array(parts.length);
parts.forEach((p, i) => {
const v = parseInt(p, radix);
if (isNaN(v) || v > 255 ||!new RegExp('^[0-9a-fA-F]+$').test(p)) throw new Error('第 ' + (i + 1) + ' 段「' + p + '」不是合法的 ' + radix + ' 进制字节');
bytes[i] = v;
});
try { return dec.decode(bytes);} catch (e) { throw new Error('字节序列不是合法 UTF-8');}
}
let tool = null;
const radixSeg = T.seg([['2', '二进制'], ['8', '八进制'], ['16', '十六进制']], '2', () => { if (tool) tool.run();});
radixSegHolder.seg = radixSeg;
tool = segTool(root, T, {
modes: [['enc', '文本 → 字节串'], ['dec', '字节串 → 文本']],
extra: [radixSeg, sep], watch: [sep],
example: 'Hi 中文',
transform: convert,
meta: (i, o, mode) => mode === 'enc' && i? 'UTF-8 共 ' + enc.encode(i).length + ' 字节': '',
});
};

/* ================= hextext 文本 ↔ 十六进制 ================= */
B['hextext'] = function (root, T) {
const spaced = T.checkbox('空格分隔', true);
const prefix = T.checkbox('0x 前缀', false);
const upper = T.checkbox('大写', false);
function convert(text, mode) {
if (mode === 'enc') {
const parts = Array.from(enc.encode(text), (b) => {
let h = b.toString(16).padStart(2, '0');
if (upper.box.checked) h = h.toUpperCase();
return (prefix.box.checked? '0x': '') + h;
});
return parts.join(spaced.box.checked? ' ': '');
}
const hex = text.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '');
if (!hex) return '';
if (hex.length % 2) throw new Error('十六进制长度为奇数，少了半个字节');
const bytes = new Uint8Array(hex.length / 2);
for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
try { return dec.decode(bytes);} catch (e) { throw new Error('不是合法的 UTF-8 字节序列');}
}
segTool(root, T, {
modes: [['enc', '文本 → Hex'], ['dec', 'Hex → 文本']],
extra: [spaced, prefix, upper], watch: [spaced, prefix, upper],
example: 'Hello 世界',
transform: convert,
meta: (i, o, mode) => mode === 'enc' && i? 'UTF-8 共 ' + enc.encode(i).length + ' 字节': '',
});
};

/* ================= rot13 ROT13 / 凯撒 ================= */
B['rot13'] = function (root, T) {
const shift = T.input('number', '位移', 3); shift.min = -25; shift.max = 25; shift.style.width = '80px';
const decrypt = T.checkbox('解密（反向位移）', false);
function caesar(text, n) {
return text.replace(/[a-zA-Z]/g, (c) => {
const base = c <= 'Z'? 65: 97;
return String.fromCharCode(base + ((c.charCodeAt(0) - base + n) % 26 + 26) % 26);
});
}
function rot47(text) {
return text.replace(/[!-~]/g, (c) => String.fromCharCode(33 + ((c.charCodeAt(0) - 33 + 47) % 94)));
}
segTool(root, T, {
modes: [['rot13', 'ROT13'], ['caesar', '凯撒位移'], ['rot47', 'ROT47']],
extra: [T.field('位移量', shift), decrypt], watch: [shift, decrypt],
example: 'Hello, World! 这是测试 123',
transform(text, mode) {
if (mode === 'rot13') return caesar(text, 13);
if (mode === 'rot47') return rot47(text);
const n = (+shift.value || 0) * (decrypt.box.checked? -1: 1);
return caesar(text, n);
},
meta: (i, o, mode) => mode === 'rot13'? 'ROT13 自逆：再转一次即还原': mode === 'rot47'? 'ROT47 覆盖全部可打印 ASCII，自逆': '凯撒仅移动英文字母，中文与数字不变',
});
};

  /* ================= zw 零宽字符 ================= */
  B['zw'] = function (root, T) {
    const ZW = [
      ['\u200B', 'U+200B 零宽空格'], ['\u200C', 'U+200C 零宽非连接符'], ['\u200D', 'U+200D 零宽连接符'],
      ['\uFEFF', 'U+FEFF 字节序标记'], ['\u2060', 'U+2060 词连接符'], ['\u180E', 'U+180E 蒙古元音分隔符'],
    ];
    const ZWRE = /[\u200B\u200C\u200D\uFEFF\u2060\u180E]/g;
    const inp = T.textarea('粘贴要检测 / 承载水印的文本…', 8);
    const hidden = T.input('text', '要隐藏的水印文字（插入模式）', 'box-wz');
    const out = T.textarea('结果…', 8); out.readOnly = true;
    const stats = T.h('div', { class: 'stack' });
    const err = T.errorBox();
    let mode = 'detect';
    const modeSeg = T.seg([['detect', '检测并清理'], ['insert', '插入水印'], ['extract', '提取隐藏内容']], 'detect',
      (v) => { mode = v; hiddenWrap.style.display = v === 'insert' ? '' : 'none'; run(); });
    const hiddenWrap = T.field('隐藏文字', hidden);
    hiddenWrap.style.display = 'none';
    function encodeHidden(s) {
      let bits = '';
      enc.encode(s).forEach((b) => { bits += b.toString(2).padStart(8, '0'); });
      return '\uFEFF' + bits.split('').map((b) => (b === '1' ? '\u200C' : '\u200B')).join('') + '\u200D';
    }
    function decodeHidden(s) {
      const m = s.match(/\uFEFF([\u200B\u200C]+)\u200D/);
      let bits;
      if (m) bits = m[1].split('').map((c) => (c === '\u200C' ? '1' : '0')).join('');
      else {
        const seq = s.match(/[\u200B\u200C]{8,}/g);
        if (!seq) return null;
        bits = seq.join('').split('').map((c) => (c === '\u200C' ? '1' : '0')).join('');
      }
      bits = bits.slice(0, Math.floor(bits.length / 8) * 8);
      const bytes = new Uint8Array(bits.length / 8);
      for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(bits.substr(i * 8, 8), 2);
      try { return dec.decode(bytes); } catch (e) { return null; }
    }
    function run() {
      err.clear(); stats.innerHTML = '';
      const text = inp.value;
      if (mode === 'detect') {
        const counts = ZW.map(([c, name]) => [name, (text.split(c).length - 1)]);
        const total = counts.reduce((a, [, n]) => a + n, 0);
        out.value = text.replace(ZWRE, '');
        const found = decodeHidden(text);
        stats.appendChild(T.statGrid([[total, '零宽字符总数'], [graphemes(text).length, '原文字符'], [graphemes(out.value).length, '清理后字符']]));
        const rows = counts.filter(([, n]) => n > 0).map(([name, n]) => [name, n + ' 个']);
        if (rows.length) stats.appendChild(T.kvTable(rows));
        else if (text) stats.appendChild(T.h('p', { class: 'hint', text: '未检测到零宽字符，文本是干净的。' }));
        if (found) stats.appendChild(T.h('p', { class: 'hint', text: '检测到隐藏水印内容：' + found }));
      } else if (mode === 'insert') {
        if (!text) { out.value = ''; return; }
        if (!hidden.value) { err.show('请填写要隐藏的文字'); out.value = ''; return; }
        const g = graphemes(text);
        out.value = g[0] + encodeHidden(hidden.value) + g.slice(1).join('');
        stats.appendChild(T.h('p', { class: 'hint', text: '已把「' + hidden.value + '」编码为零宽字符插入首字之后，外观不变，复制发送后可用本工具「提取隐藏内容」读出。注意：部分平台会过滤零宽字符。' }));
      } else {
        const found = decodeHidden(text);
        out.value = found == null ? '' : found;
        if (text && found == null) err.show('未找到可解码的零宽水印（需要 U+200B/U+200C 序列）');
        else if (found) stats.appendChild(T.h('p', { class: 'hint', text: '已提取隐藏内容，共 ' + graphemes(found).length + ' 字。' }));
      }
    }
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [modeSeg, T.copyBtn(() => out.value),
        T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = '这段文字\u200B里藏了\u200C零宽\uFEFF字符，复制时容易带上。'; run(); }),
        T.btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; out.value = ''; stats.innerHTML = ''; })]),
    ]));
    root.appendChild(hiddenWrap);
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '输入' }), inp]),
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '输出' }), out]),
    ]));
    root.appendChild(err.el);
    root.appendChild(stats);
    T.onInput([inp, hidden], run);
    inp.value = '这段文字\u200B里藏了\u200C零宽\uFEFF字符，复制时容易带上。';
    run();
  };

  /* ================= fullhalf 全角半角 ================= */
  B['fullhalf'] = function (root, T) {
    const cAlnum = T.checkbox('字母数字', true);
    const cPunct = T.checkbox('标点符号', true);
    const cSpace = T.checkbox('空格', true);
    const isAlnum = (c) => /[0-9A-Za-z]/.test(c);
    function convert(text, mode) {
      let changed = 0;
      const out = Array.from(text).map((ch) => {
        const cp = ch.codePointAt(0);
        let r = ch;
        if (mode === 'toHalf') {
          if (cp === 0x3000 && cSpace.box.checked) r = ' ';
          else if (cp >= 0xFF01 && cp <= 0xFF5E) {
            const half = String.fromCharCode(cp - 0xFEE0);
            if (isAlnum(half) ? cAlnum.box.checked : cPunct.box.checked) r = half;
          }
        } else {
          if (cp === 0x20 && cSpace.box.checked) r = '\u3000';
          else if (cp >= 0x21 && cp <= 0x7E) {
            if (isAlnum(ch) ? cAlnum.box.checked : cPunct.box.checked) r = String.fromCharCode(cp + 0xFEE0);
          }
        }
        if (r !== ch) changed++;
        return r;
      }).join('');
      convert._changed = changed;
      return out;
    }
    segTool(root, T, {
      modes: [['toHalf', '全角 → 半角'], ['toFull', '半角 → 全角']],
      extra: [cAlnum, cPunct, cSpace], watch: [cAlnum, cPunct, cSpace],
      example: 'Ｈｅｌｌｏ　Ｗｏｒｌｄ！１２３，这是全角文本。',
      transform: convert,
      meta: () => '转换了 ' + (convert._changed || 0) + ' 个字符',
    });
  };

  /* ================= trimlines 批量去空格空行 ================= */
  B['trimlines'] = function (root, T) {
    const trimStart = T.checkbox('去行首空格', true);
    const trimEnd = T.checkbox('去行尾空格', true);
    const collapse = T.checkbox('合并连续空白', false);
    const dropEmpty = T.checkbox('删除空行', true);
    const dedupe = T.checkbox('删除重复行', false);
    const prefix = T.input('text', '每行前缀（可选）', ''); prefix.style.width = '140px';
    const suffix = T.input('text', '每行后缀（可选）', ''); suffix.style.width = '140px';
    let stat = '';
    segTool(root, T, {
      modes: [['go', '整理']],
      extra: [trimStart, trimEnd, collapse, dropEmpty, dedupe,
        T.field('前缀', prefix), T.field('后缀', suffix)],
      watch: [trimStart, trimEnd, collapse, dropEmpty, dedupe, prefix, suffix],
      example: '  第一行  \n\n\t第二行\t有制表符  \n   \n第三行  ',
      transform(text) {
        const before = text ? text.split('\n').length : 0;
        let lines = text.split('\n').map((l) => {
          let s = l;
          if (trimStart.box.checked) s = s.replace(/^\s+/, '');
          if (trimEnd.box.checked) s = s.replace(/\s+$/, '');
          if (collapse.box.checked) s = s.replace(/[ \t\u3000]+/g, ' ');
          return s;
        });
        if (dropEmpty.box.checked) lines = lines.filter((l) => l.trim() !== '');
        if (dedupe.box.checked) lines = Array.from(new Set(lines));
        lines = lines.map((l) => prefix.value + l + suffix.value);
        stat = before + ' 行 → ' + lines.length + ' 行';
        return lines.join('\n');
      },
      meta: () => stat,
    });
  };

  /* ================= linenum 行号添加与清除 ================= */
  B['linenum'] = function (root, T) {
    const start = T.input('number', '起始号', 1); start.style.width = '80px';
    const sep = T.input('text', '分隔符', '. '); sep.style.width = '90px';
    const pad = T.checkbox('补零对齐', true);
    const skipEmpty = T.checkbox('空行不编号', false);
    segTool(root, T, {
      modes: [['add', '添加行号'], ['remove', '清除行号']],
      extra: [T.field('起始号', start), T.field('分隔符', sep), pad, skipEmpty],
      watch: [start, sep, pad, skipEmpty],
      example: '第一项\n第二项\n\n第四项',
      transform(text, mode) {
        const lines = text.split('\n');
        if (mode === 'remove') {
          return lines.map((l) => l.replace(/^\s*(?:\[\d+\]|\(\d+\)|第\s*\d+\s*[行条项]?|\d+)\s*[.、:：)）\-]?\s?/, '')).join('\n');
        }
        const s0 = parseInt(start.value, 10) || 1;
        const total = skipEmpty.box.checked ? lines.filter((l) => l.trim()).length : lines.length;
        const width = pad.box.checked ? String(s0 + total - 1).length : 0;
        let n = s0;
        return lines.map((l) => {
          if (skipEmpty.box.checked && !l.trim()) return l;
          const num = width ? String(n).padStart(width, '0') : String(n);
          n++;
          return num + sep.value + l;
        }).join('\n');
      },
    });
  };

  /* ================= stringescape 字符串转义 ================= */
  B['stringescape'] = function (root, T) {
    const lang = T.select([
      ['json', 'JSON'], ['js', 'JavaScript'], ['java', 'Java'], ['python', 'Python'],
      ['sql', 'SQL'], ['html', 'HTML'], ['url', 'URL 编码'],
    ], 'json');
    const quotes = T.checkbox('带引号', true);
    const nonAscii = T.checkbox('非 ASCII 转 \\u', false);
    function escC(s, opts) {
      let out = '';
      for (const ch of s) {
        const cp = ch.codePointAt(0);
        if (ch === '\\') out += '\\\\';
        else if (ch === '"') out += opts.single ? '"' : '\\"';
        else if (ch === "'") out += opts.single ? "\\'" : "'";
        else if (ch === '\n') out += '\\n';
        else if (ch === '\r') out += '\\r';
        else if (ch === '\t') out += '\\t';
        else if (ch === '\b') out += '\\b';
        else if (ch === '\f') out += '\\f';
        else if (cp < 0x20) out += '\\u' + cp.toString(16).padStart(4, '0');
        else if (nonAscii.box.checked && cp > 127) {
          if (cp <= 0xFFFF) out += '\\u' + cp.toString(16).padStart(4, '0');
          else { const v = cp - 0x10000; out += '\\u' + (0xD800 + (v >> 10)).toString(16) + '\\u' + (0xDC00 + (v & 0x3FF)).toString(16); }
        } else out += ch;
      }
      return out;
    }
    function unescC(s) {
      let t = s.trim();
      if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) t = t.slice(1, -1);
      return t.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)/g, (m, g) => {
        if (g[0] === 'u' && g[1] === '{') return String.fromCodePoint(parseInt(g.slice(2, -1), 16));
        if (g[0] === 'u') return String.fromCharCode(parseInt(g.slice(1), 16));
        if (g[0] === 'x') return String.fromCharCode(parseInt(g.slice(1), 16));
        return { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', '0': '\0' }[g] != null
          ? { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', '0': '\0' }[g] : g;
      });
    }
    const HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    function convert(text, mode) {
      const L = lang.value;
      if (mode === 'esc') {
        if (L === 'html') return text.replace(/[&<>"']/g, (c) => HTML_ESC[c]);
        if (L === 'sql') { const v = text.replace(/'/g, "''"); return quotes.box.checked ? "'" + v + "'" : v; }
        if (L === 'url') return encodeURIComponent(text);
        const v = escC(text, { single: L === 'python' });
        if (!quotes.box.checked) return v;
        return (L === 'python' ? "'" : '"') + v + (L === 'python' ? "'" : '"');
      }
      if (L === 'html') {
        const ta = document.createElement('textarea');
        ta.innerHTML = text.replace(/</g, '&lt;');
        return ta.value;
      }
      if (L === 'sql') {
        let t = text.trim();
        if (t.startsWith("'") && t.endsWith("'")) t = t.slice(1, -1);
        return t.replace(/''/g, "'").replace(/\\'/g, "'").replace(/\\\\/g, '\\');
      }
      if (L === 'url') {
        try { return decodeURIComponent(text.trim()); }
        catch (e) { throw new Error('URL 编码不合法，检查 % 后是否为两位十六进制'); }
      }
      return unescC(text);
    }
    segTool(root, T, {
      modes: [['esc', '转义'], ['unesc', '反转义']],
      extra: [lang, quotes, nonAscii], watch: [lang, quotes, nonAscii],
      example: '他说："你好"\n第二行\t制表符 C:\\path',
      transform: convert,
    });
  };

  /* ================= tts 文本转语音 ================= */
  B['tts'] = function (root, T) {
    const inp = T.textarea('输入要朗读的文字…', 10);
    inp.value = '你好，欢迎使用文本转语音工具。把任意文字粘贴进来，选好音色和语速，就可以开始朗读了。';
    const voiceSel = T.select([['', '默认声音']], '');
    const rate = T.input('range'); rate.min = 0.5; rate.max = 2; rate.step = 0.1; rate.value = 1;
    const pitch = T.input('range'); pitch.min = 0; pitch.max = 2; pitch.step = 0.1; pitch.value = 1;
    const rateVal = T.h('span', { class: 'hint', text: '1.0x' });
    const pitchVal = T.h('span', { class: 'hint', text: '1.0' });
    const status = T.h('span', { class: 'hint' });
    const err = T.errorBox();
    const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
    let voices = [];
    function loadVoices() {
      if (!supported) return;
      voices = window.speechSynthesis.getVoices();
      const cur = voiceSel.value;
      voiceSel.innerHTML = '';
      voiceSel.appendChild(T.h('option', { value: '', text: '默认声音' }));
      voices.forEach((v, i) => voiceSel.appendChild(T.h('option', {
        value: String(i), text: v.name + '（' + v.lang + '）' + (v.default ? ' · 默认' : ''),
      })));
      const zh = voices.findIndex((v) => /^zh/i.test(v.lang));
      voiceSel.value = cur || (zh >= 0 ? String(zh) : '');
    }
    function speak() {
      err.clear();
      if (!supported) { err.show('当前浏览器不支持语音合成（speechSynthesis），请换 Chrome / Edge 试试'); return; }
      const text = inp.value.trim();
      if (!text) { err.show('请先输入要朗读的文字'); return; }
      window.speechSynthesis.cancel();
      // chunk by sentence to avoid long-utterance cutoff in some browsers
      const chunks = text.match(/[^。！？.!?\n]+[。！？.!?\n]*/g) || [text];
      let done = 0;
      status.textContent = '朗读中…（共 ' + chunks.length + ' 句）';
      chunks.forEach((c) => {
        const u = new SpeechSynthesisUtterance(c.trim());
        if (voiceSel.value !== '' && voices[+voiceSel.value]) {
          u.voice = voices[+voiceSel.value];
          u.lang = u.voice.lang;
        } else u.lang = 'zh-CN';
        u.rate = +rate.value; u.pitch = +pitch.value;
        u.onend = () => { done++; if (done >= chunks.length) status.textContent = '朗读完成'; };
        u.onerror = (e) => { if (e.error !== 'canceled' && e.error !== 'interrupted') status.textContent = '朗读出错：' + e.error; };
        window.speechSynthesis.speak(u);
      });
    }
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('▶ 朗读', 'btn-primary btn-sm', speak),
        T.btn('暂停', 'btn-ghost btn-sm', () => { if (supported) { window.speechSynthesis.pause(); status.textContent = '已暂停'; } }),
        T.btn('继续', 'btn-ghost btn-sm', () => { if (supported) { window.speechSynthesis.resume(); status.textContent = '朗读中…'; } }),
        T.btn('停止', 'btn-ghost btn-sm', () => { if (supported) { window.speechSynthesis.cancel(); status.textContent = '已停止'; } }),
        T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = '春眠不觉晓，处处闻啼鸟。夜来风雨声，花落知多少。'; }),
      ]), status,
    ]));
    root.appendChild(T.h('div', { class: 'row wrap' }, [
      T.field('声音', voiceSel),
      T.field('语速', T.h('span', { class: 'row' }, [rate, rateVal])),
      T.field('音调', T.h('span', { class: 'row' }, [pitch, pitchVal])),
    ]));
    root.appendChild(T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '朗读文本' }), inp]));
    root.appendChild(err.el);
    root.appendChild(T.h('p', { class: 'hint', text: supported
      ? '声音列表来自你的浏览器与操作系统，中文音色可用性因设备而异；长文本会按句分段朗读。'
      : '当前浏览器不支持语音合成。' }));
    rate.addEventListener('input', () => { rateVal.textContent = (+rate.value).toFixed(1) + 'x'; });
    pitch.addEventListener('input', () => { pitchVal.textContent = (+pitch.value).toFixed(1); });
    if (supported) {
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  };

  /* ================= zhconvert 简繁转换 ================= */
  // 逐字对照表（2319 对高频字）+ 台湾地区常用词组表
  const S_CHARS = '皑蔼碍爱肮袄奥坝罢摆败颁办绊帮绑镑谤剥饱宝报鲍辈贝钡狈备惫绷笔毕毙币痹闭辟边编贬变辩辫标鳖别瘪濒滨宾摈饼并拨钵铂驳补财采参蚕残惭惨灿苍舱仓沧厕侧册测层诧搀掺蝉馋谗缠铲产阐颤场尝长偿肠厂畅钞车彻尘陈衬撑称惩诚骋迟驰耻齿炽冲虫宠畴踌筹绸丑橱厨锄雏础储触处传疮闯创锤纯绰辞词赐聪葱囱从丛凑蹿窜错达带贷担单郸掸胆惮诞弹当挡党荡档捣岛祷导盗灯邓敌涤递缔颠点垫电淀钓调谍叠钉顶锭订丢东动栋冻斗犊独读赌镀锻断缎兑队对吨顿钝夺堕鹅额讹恶饿儿尔饵贰发罚阀珐矾钒烦范贩饭访纺飞诽废费纷坟奋愤粪丰枫锋风疯冯缝讽凤肤辐抚辅赋复负讣妇缚该钙盖干赶秆赣冈刚钢纲岗杠镐搁鸽阁铬个给龚宫巩贡钩沟构购够蛊顾雇剐挂关观馆惯贯广规硅归龟闺轨诡柜贵刽辊滚锅国过骇韩汉号阂鹤贺横恒轰鸿红后壶护沪户哗华画划话怀坏欢环还缓换唤痪焕涣黄谎挥辉毁贿秽会烩汇讳诲绘荤浑伙获货祸击机积饥迹讥鸡绩缉极辑级挤几蓟剂济计记际继纪夹荚颊贾钾价驾歼监坚笺间艰缄茧检碱硷拣捡简俭减荐槛鉴践贱见键舰剑饯渐溅涧将浆蒋桨奖讲酱胶浇骄娇搅铰矫侥脚饺缴绞轿较阶节杰洁结诫届紧锦仅谨进晋烬尽劲荆茎鲸惊经颈静镜径痉竞净纠厩旧驹举据锯惧剧鹃绢觉决诀绝钧军骏开凯颗壳课垦恳抠库裤夸块侩宽矿旷况亏岿窥馈溃扩阔蜡腊莱来赖蓝栏拦篮阑兰澜谰揽览懒缆烂滥捞劳涝乐镭垒类泪棱厘篱离里鲤礼栗丽厉励砾历沥隶俩联莲连镰怜涟帘敛脸链恋炼练粮凉两辆谅疗辽镣猎临邻鳞凛赁龄铃灵岭领馏刘龙聋咙笼垄拢陇楼娄搂篓芦卢颅庐炉掳卤虏鲁赂禄录陆驴吕铝侣屡缕虑滤绿峦挛孪滦乱抡轮伦仑沦纶论萝罗逻锣箩骡骆络妈玛码蚂马骂吗买麦卖迈脉瞒馒蛮满谩猫锚铆贸么霉没镁门闷们锰梦谜弥觅幂绵缅庙灭悯闽鸣铭谬谋亩呐钠纳难挠脑恼闹馁内拟腻撵酿鸟聂啮镊镍柠狞宁拧泞钮纽脓浓农疟诺欧鸥殴呕沤盘庞抛赔喷鹏骗飘频贫苹凭评泼颇扑铺仆朴谱栖凄脐齐骑岂启气弃讫牵钎铅迁签谦钱钳潜浅谴堑枪呛墙蔷强抢锹桥乔侨翘窍窃钦亲寝轻氢倾顷请庆琼穷趋区躯驱龋颧权劝却鹊确让饶扰绕热韧认纫荣绒软锐闰润洒萨鳃赛叁伞丧骚扫涩杀刹纱筛晒删闪陕赡缮伤赏烧绍赊摄慑设绅审婶肾渗声绳胜圣师狮湿诗尸虱时蚀实识驶势适释饰视试寿兽枢输书赎属术树竖数帅双谁税顺说硕烁丝饲耸怂颂讼诵擞苏诉肃虽随绥岁孙损笋缩琐锁獭挞台态摊贪瘫滩坛谭谈叹汤烫涛绦讨腾誊锑题体屉条贴铁厅听烃铜统头秃图涂团颓蜕托脱鸵驮驼椭洼袜弯湾顽万网韦违围为潍维苇伟伪纬喂谓卫温闻纹稳问瓮挝蜗涡窝卧呜钨乌污诬无芜吴坞雾务误锡牺袭习铣戏细虾辖峡侠狭厦吓锨鲜纤咸贤衔闲显险现献县馅羡宪线厢镶乡详响项萧嚣销晓啸蝎协挟携胁谐写泄泻谢锌衅兴凶汹锈绣虚嘘须许叙绪续轩悬选癣绚学勋熏询寻驯训讯逊压鸦鸭哑亚讶阉烟盐严岩颜阎艳厌砚彦谚验鸯杨扬疡阳痒养样瑶摇尧遥窑谣药爷页业叶医铱颐遗仪蚁艺亿忆义诣议谊译异绎荫阴银饮隐樱婴鹰应缨莹萤营荧蝇赢颖哟拥佣痈踊咏涌优忧邮铀犹游诱于舆余鱼渔娱与屿语郁吁狱誉预驭鸳渊辕园员圆缘远愿约跃钥岳粤悦阅云郧匀陨运蕴酝晕韵杂灾载攒暂赞赃脏凿枣责择则泽贼赠轧铡闸栅诈斋债毡盏斩辗崭栈占战绽张涨帐账胀赵蛰辙锗这贞针侦诊镇阵挣睁征狰争帧郑证织职执纸挚掷帜质滞钟终种肿众诌轴皱昼骤猪诸诛烛瞩嘱贮铸筑驻专砖转赚桩庄装妆壮状锥赘坠缀谆准着浊兹咨资渍踪综总纵邹诅组钻亘睾鼗芈啬厍厣厮靥赝匦匮赜刭刿剀伛伥伧伫侪侬俦俨俪俣偾偬偻傥傧傩佥籴黉冁凫兖衮亵脔禀讠讦讧讪讴讵讷诂诃诋诏诎诒诓诔诖诘诙诜诟诠诤诨诩诮诰诳诶诹诼诿谀谂谄谇谌谏谑谒谔谕谖谙谛谘谝谟谠谡谥谧谪谫谮谯谲谳谵谶卺陉陧邝邬邺郏郐郓郦刍奂劢巯垩圹坜垅垆垭垲垴埘埚埙芗苈苋苌苁苎茏茑茔茕荛荜荞荟荠荦荥荨荩荬荪荭荮莳莴莅莶莸莺莼萦蒇蒉蒌蓦蓠蓥蓣蔹蔺蕲薮藓蘖奁尴扪抟挢掴掼揿摅撄撷撸撺弑叽呒呓呖呗呙吣咛咝哒哓哔哕哙哜咤哝唛唠唢啧啭喽喾嗫嗳辔嘤噜囵帏帱帻帼岖岘岚岽峄峤峥崂崃嵘嵝巅徕犷犸狯狲猃猡猕猬饣饧饨饩饪饫饬饴饷饽馀馄馇馊馍馐馑馓馔馕庑赓廪忏怃怄忾怅怆怿恸恹恻恺恽悭惬愠愦懔闩闫闱闳闵闶闼闾阃阄阆阈阊阋阌阍阏阒阕阖阗阙阚沣沩泷泸泺泾浃浈浍浏浒浔涞涠渎渑渖渌溆滟滠滢滗潆潇漤潋潴濑灏骞迩迳逦屦弪妩妪妫姗娅娆娈姹娲娴婵媪嫒嫔嫱嬷驵驷驸驺驿驽骀骁骅骈骊骐骒骓骖骘骛骜骝骟骠骢骣骥骧纟纡纣纥纨纩纭纰纾绀绁绂绉绋绌绐绔绗绛绠绡绨绫绮绯绱绲缍绶绺绻绾缁缂缃缇缈缋缌缏缑缒缗缙缜缛缟缡缢缣缤缥缦缧缪缫缬缭缯缰缱缲缳缵幺玑玮珑顼玺珲琏瑷璎瓒韪韫韬杩枥枧枨枞枭栉栊栌栀栎柽桠桡桢桤桦桧栾棂椟椠椤椁榄榇榈榉槟槠樯橥橹橼檐檩殁殇殒殓殚殡轫轭轱轲轳轵轶轸轷轹轺轼轾辁辂辄辇辋辍辎辏辘辚戋戗戬瓯昙昵晔晖暧贲贳贶贻贽赀赅赆赈赉赇赍赕赙觇觊觋觌觎觏觐觑牦毵氇氩氲牍肴胧胨胪胫脍脶腌腼腽腭膑膻欤飑飒飓飕飙飚毂齑斓炀炜炖炝烨焖焘祢祯禅怼悫懑戆泶矶砀砗砜砺砻硖硗碛碜龛眍眦睐睑罴羁钅钆钇钋钊钌钍钏钐钔钗钕钚钛钜钣钤钫钪钭钬钯钰钲钴钶钷钸钹钺钼钽钿铄铈铉铊铋铌铍铎铐铑铒铕铖铗铙铘铛铞铟铠铢铤铥铧铨铪铩铫铮铯铳铴铵铷铹铼铽铿锃锂锆锇锉锊锍锎锏锒锓锔锕锖锘锛锝锞锟锢锪锫锩锬锱锲锴锶锷锸锼锾锿镂锵镄镅镆镉镌镎镏镒镓镔镖镗镘镙镛镞镟镝镡镢镤镥镦镧镨镩镪镫镬镯镱镲镳锺稆穑鸠鸢鸨鸩鸪鸫鸬鸲鸱鸶鸸鸷鸹鸺鸾鹁鹂鹄鹆鹇鹈鹉鹋鹌鹎鹑鹕鹗鹚鹛鹜鹞鹣鹦鹧鹨鹩鹪鹫鹬鹱鹭鹳疖疠疬疴疱痖痨痫瘅瘗瘘瘿瘾癞癫窦窭裆裢裣裥褛褴皲耢耧聍聩顸颀颃颉颌颍颏颔颚颛颞颟颡颢颥颦虬虮虿蚬蚝蛎蛏蛱蛲蛳蛴蝈蝾蝼螨罂笃笕笾筚筝箦箧箨箪箫篑簖籁舣舻袅羟籼粝粜糁糇糍絷麸趱酰酽酾鹾趸跄跖跞跷跸跹跻踬踯蹑蹒蹰躏躜觞觯靓雳霁霭龀龃龅龆龇龈龉龊龌黾鼋鼍隽雠銮錾鱿鲂鲅鲆鲇鲈稣鲋鲎鲐鲑鲒鲔鲕鲚鲛鲞鲟鲠鲡鲢鲣鲥鲦鲧鲨鲩鲫鲭鲮鲰鲱鲲鲳鲴鲵鲶鲷鲺鲻鲼鲽鳄鳅鳆鳇鳊鳋鳌鳍鳎鳏鳐鳓鳔鳕鳗鳘鳙鳜鳝鳟鳢鞑鞒鞯鞲鹘髅髋髌魇魉飨餍鬓麽黩黪鼹';
  const T_CHARS = '皚藹礙愛骯襖奧壩罷擺敗頒辦絆幫綁鎊謗剝飽寶報鮑輩貝鋇狽備憊繃筆畢斃幣痺閉闢邊編貶變辯辮標鱉別癟瀕濱賓擯餅並撥缽鉑駁補財採參蠶殘慚慘燦蒼艙倉滄廁側冊測層詫攙摻蟬饞讒纏鏟產闡顫場嘗長償腸廠暢鈔車徹塵陳襯撐稱懲誠騁遲馳恥齒熾衝蟲寵疇躊籌綢醜櫥廚鋤雛礎儲觸處傳瘡闖創錘純綽辭詞賜聰蔥囪從叢湊躥竄錯達帶貸擔單鄲撣膽憚誕彈當擋黨蕩檔搗島禱導盜燈鄧敵滌遞締顛點墊電澱釣調諜疊釘頂錠訂丟東動棟凍鬥犢獨讀賭鍍鍛斷緞兌隊對噸頓鈍奪墮鵝額訛惡餓兒爾餌貳發罰閥琺礬釩煩範販飯訪紡飛誹廢費紛墳奮憤糞豐楓鋒風瘋馮縫諷鳳膚輻撫輔賦復負訃婦縛該鈣蓋幹趕稈贛岡剛鋼綱崗槓鎬擱鴿閣鉻個給龔宮鞏貢鉤溝構購夠蠱顧僱剮掛關觀館慣貫廣規矽歸龜閨軌詭櫃貴劊輥滾鍋國過駭韓漢號閡鶴賀橫恆轟鴻紅後壺護滬戶譁華畫劃話懷壞歡環還緩換喚瘓煥渙黃謊揮輝毀賄穢會燴匯諱誨繪葷渾夥獲貨禍擊機積飢跡譏雞績緝極輯級擠幾薊劑濟計記際繼紀夾莢頰賈鉀價駕殲監堅箋間艱緘繭檢鹼礆揀撿簡儉減薦檻鑑踐賤見鍵艦劍餞漸濺澗將漿蔣槳獎講醬膠澆驕嬌攪鉸矯僥腳餃繳絞轎較階節傑潔結誡屆緊錦僅謹進晉燼盡勁荊莖鯨驚經頸靜鏡徑痙競淨糾廄舊駒舉據鋸懼劇鵑絹覺決訣絕鈞軍駿開凱顆殼課墾懇摳庫褲誇塊儈寬礦曠況虧巋窺饋潰擴闊蠟臘萊來賴藍欄攔籃闌蘭瀾讕攬覽懶纜爛濫撈勞澇樂鐳壘類淚稜釐籬離裡鯉禮慄麗厲勵礫歷瀝隸倆聯蓮連鐮憐漣簾斂臉鏈戀煉練糧涼兩輛諒療遼鐐獵臨鄰鱗凜賃齡鈴靈嶺領餾劉龍聾嚨籠壟攏隴樓婁摟簍蘆盧顱廬爐擄滷虜魯賂祿錄陸驢呂鋁侶屢縷慮濾綠巒攣孿灤亂掄輪倫侖淪綸論蘿羅邏鑼籮騾駱絡媽瑪碼螞馬罵嗎買麥賣邁脈瞞饅蠻滿謾貓錨鉚貿麼黴沒鎂門悶們錳夢謎彌覓冪綿緬廟滅憫閩鳴銘謬謀畝吶鈉納難撓腦惱鬧餒內擬膩攆釀鳥聶齧鑷鎳檸獰寧擰濘鈕紐膿濃農瘧諾歐鷗毆嘔漚盤龐拋賠噴鵬騙飄頻貧蘋憑評潑頗撲鋪僕樸譜棲悽臍齊騎豈啟氣棄訖牽釺鉛遷籤謙錢鉗潛淺譴塹槍嗆牆薔強搶鍬橋喬僑翹竅竊欽親寢輕氫傾頃請慶瓊窮趨區軀驅齲顴權勸卻鵲確讓饒擾繞熱韌認紉榮絨軟銳閏潤灑薩鰓賽叄傘喪騷掃澀殺剎紗篩曬刪閃陝贍繕傷賞燒紹賒攝懾設紳審嬸腎滲聲繩勝聖師獅溼詩屍蝨時蝕實識駛勢適釋飾視試壽獸樞輸書贖屬術樹豎數帥雙誰稅順說碩爍絲飼聳慫頌訟誦擻蘇訴肅雖隨綏歲孫損筍縮瑣鎖獺撻臺態攤貪癱灘壇譚談嘆湯燙濤絛討騰謄銻題體屜條貼鐵廳聽烴銅統頭禿圖塗團頹蛻託脫鴕馱駝橢窪襪彎灣頑萬網韋違圍為濰維葦偉偽緯餵謂衛溫聞紋穩問甕撾蝸渦窩臥嗚鎢烏汙誣無蕪吳塢霧務誤錫犧襲習銑戲細蝦轄峽俠狹廈嚇鍁鮮纖鹹賢銜閒顯險現獻縣餡羨憲線廂鑲鄉詳響項蕭囂銷曉嘯蠍協挾攜脅諧寫洩瀉謝鋅釁興兇洶鏽繡虛噓須許敘緒續軒懸選癬絢學勳燻詢尋馴訓訊遜壓鴉鴨啞亞訝閹煙鹽嚴巖顏閻豔厭硯彥諺驗鴦楊揚瘍陽癢養樣瑤搖堯遙窯謠藥爺頁業葉醫銥頤遺儀蟻藝億憶義詣議誼譯異繹蔭陰銀飲隱櫻嬰鷹應纓瑩螢營熒蠅贏穎喲擁傭癰踴詠湧優憂郵鈾猶遊誘於輿餘魚漁娛與嶼語鬱籲獄譽預馭鴛淵轅園員圓緣遠願約躍鑰嶽粵悅閱雲鄖勻隕運蘊醞暈韻雜災載攢暫贊贓髒鑿棗責擇則澤賊贈軋鍘閘柵詐齋債氈盞斬輾嶄棧佔戰綻張漲帳帳脹趙蟄轍鍺這貞針偵診鎮陣掙睜徵猙爭幀鄭證織職執紙摯擲幟質滯鍾終種腫眾謅軸皺晝驟豬諸誅燭矚囑貯鑄築駐專磚轉賺樁莊裝妝壯狀錐贅墜綴諄準著濁茲諮資漬蹤綜總縱鄒詛組鑽亙睪鞀羋嗇厙厴廝靨贗匭匱賾剄劌剴傴倀傖佇儕儂儔儼儷俁僨傯僂儻儐儺僉糴黌囅鳧兗袞褻臠稟訁訐訌訕謳詎訥詁訶詆詔詘詒誆誄詿詰詼詵詬詮諍諢詡誚誥誑誒諏諑諉諛諗諂誶諶諫謔謁諤諭諼諳諦諮諞謨讜謖諡謐謫譾譖譙譎讞譫讖巹陘隉鄺鄔鄴郟鄶鄆酈芻奐勱巰堊壙壢壠壚埡塏堖塒堝壎薌藶莧萇蓯薴蘢蔦塋煢蕘蓽蕎薈薺犖滎蕁藎蕒蓀葒葤蒔萵蒞薟蕕鶯蓴縈蕆蕢蔞驀蘺鎣蕷蘞藺蘄藪蘚櫱奩尷捫摶撟摑摜撳攄攖擷擼攛弒嘰嘸囈嚦唄咼唚嚀噝噠嘵嗶噦噲嚌吒噥嘜嘮嗩嘖囀嘍嚳囁噯轡嚶嚕圇幃幬幘幗嶇峴嵐崬嶧嶠崢嶗崍嶸嶁巔徠獷獁獪猻獫玀獼蝟飠餳飩餼飪飫飭飴餉餑餘餛餷餿饃饈饉饊饌饢廡賡廩懺憮慪愾悵愴懌慟懨惻愷惲慳愜慍憒懍閂閆闈閎閔閌闥閭閫鬮閬閾閶鬩閿閽閼闃闋闔闐闕闞灃溈瀧瀘濼涇浹湞澮瀏滸潯淶潿瀆澠瀋淥漵灩灄瀅潷瀠瀟灠瀲瀦瀨灝騫邇逕邐屨弳嫵嫗媯姍婭嬈孌奼媧嫻嬋媼嬡嬪嬙嬤駔駟駙騶驛駑駘驍驊駢驪騏騍騅驂騭騖驁騮騸驃驄驏驥驤糹紆紂紇紈纊紜紕紓紺紲紱縐紼絀紿絝絎絳綆綃綈綾綺緋鞝緄綞綬綹綣綰緇緙緗緹緲繢緦緶緱縋緡縉縝縟縞縭縊縑繽縹縵縲繆繅纈繚繒韁繾繰繯纘么璣瑋瓏頊璽琿璉璦瓔瓚韙韞韜榪櫪梘棖樅梟櫛櫳櫨梔櫟檉椏橈楨榿樺檜欒欞櫝槧欏槨欖櫬櫚櫸檳櫧檣櫫櫓櫞簷檁歿殤殞殮殫殯軔軛軲軻轤軹軼軫軤轢軺軾輊輇輅輒輦輞輟輜輳轆轔戔戧戩甌曇暱曄暉曖賁貰貺貽贄貲賅贐賑賚賕齎賧賻覘覬覡覿覦覯覲覷犛毿氌氬氳牘餚朧腖臚脛膾腡醃靦膃顎臏羶歟颮颯颶颼飆飈轂齏斕煬煒燉熗燁燜燾禰禎禪懟愨懣戇澩磯碭硨碸礪礱硤磽磧磣龕瞘眥睞瞼羆羈釒釓釔釙釗釕釷釧釤鍆釵釹鈽鈦鉅鈑鈐鍅鈧鈄鈥鈀鈺鉦鈷鈳鉕鈽鈸鉞鉬鉭鈿鑠鈰鉉鉈鉍鈮鈹鐸銬銠鉺銪鋮鋏鐃鋣鐺銱銦鎧銖鋌銩鏵銓鉿鎩銚錚銫銃鐋銨銣鐒錸鋱鏗鋥鋰鋯鋨銼鋝鋶鉲鐧鋃鋟鋦錒錆鍩錛鎝錁錕錮鍃鉳錈錟錙鍥鍇鍶鍔鍤鎪鍰鑀鏤鏘鐨鋂鏌鎘鐫錼鎦鎰鎵鑌鏢鏜鏝鏍鏞鏃鏇鏑鐔钁鏷鑥鐓鑭鐠鑹鏹鐙鑊鐲鐿鑔鑣鍾穭穡鳩鳶鴇鴆鴣鶇鸕鴝鴟鷥鴯鷙鴰鵂鸞鵓鸝鵠鵒鷳鵜鵡鶓鵪鵯鶉鶘鶚鷀鶥鶩鷂鶼鸚鷓鷚鷯鷦鷲鷸鸌鷺鸛癤癘癧痾皰瘂癆癇癉瘞瘻癭癮癩癲竇窶襠褳襝襉褸襤皸耮耬聹聵頇頎頏頡頜潁頦頷顎顓顳顢顙顥顬顰虯蟣蠆蜆蠔蠣蟶蛺蟯螄蠐蟈蠑螻蟎罌篤筧籩篳箏簀篋籜簞簫簣籪籟艤艫嫋羥秈糲糶糝餱餈縶麩趲醯釅釃鹺躉蹌蹠躒蹺蹕躚躋躓躑躡蹣躕躪躦觴觶靚靂霽靄齔齟齙齠齜齦齬齪齷黽黿鼉雋讎鑾鏨魷魴鮁鮃鯰鱸穌鮒鱟鮐鮭鮚鮪鮞鱭鮫鯗鱘鯁鱺鰱鰹鰣鰷鯀鯊鯇鯽鯖鯪鯫鯡鯤鯧鯝鯢鯰鯛鯴鯔鱝鰈鱷鰍鰒鰉鯿鰠鰲鰭鰨鰥鰩鰳鰾鱈鰻鰵鱅鱖鱔鱒鱧韃鞽韉韝鶻髏髖髕魘魎饗饜鬢麼黷黲鼴';
  const PHRASES_S2T = [
    ['软件', '軟體'], ['网络', '網路'], ['视频', '影片'], ['文件', '檔案'], ['内存', '記憶體'],
    ['硬盘', '硬碟'], ['鼠标', '滑鼠'], ['屏幕', '螢幕'], ['打印机', '印表機'], ['服务器', '伺服器'],
    ['数据库', '資料庫'], ['程序', '程式'], ['代码', '程式碼'], ['信息', '資訊'], ['数据', '資料'],
    ['质量', '品質'], ['默认', '預設'], ['设置', '設定'], ['保存', '儲存'], ['删除', '刪除'],
    ['复制', '複製'], ['粘贴', '貼上'], ['剪切', '剪下'], ['搜索', '搜尋'], ['登录', '登入'],
    ['注册', '註冊'], ['用户', '使用者'], ['账号', '帳號'], ['密码', '密碼'], ['链接', '連結'],
    ['点击', '點選'], ['手机', '手機'], ['电脑', '電腦'], ['公交车', '公車'], ['出租车', '計程車'],
    ['地铁', '捷運'], ['方便面', '泡麵'], ['土豆', '馬鈴薯'], ['西红柿', '番茄'], ['菠萝', '鳳梨'],
    ['质量', '品質'], ['水平', '水準'], ['通过', '透過'], ['里面', '裡面'], ['外面', '外面'],
  ];
  let s2tMap = null, t2sMap = null;
  function zhMaps() {
    if (!s2tMap) {
      s2tMap = new Map(); t2sMap = new Map();
      const s = Array.from(S_CHARS), t = Array.from(T_CHARS);
      s.forEach((c, i) => { s2tMap.set(c, t[i]); if (!t2sMap.has(t[i])) t2sMap.set(t[i], c); });
    }
    return [s2tMap, t2sMap];
  }
  B['zhconvert'] = function (root, T) {
    const phrase = T.checkbox('台湾地区词组习惯（软件→軟體等）', true);
    let changed = 0;
    segTool(root, T, {
      modes: [['s2t', '简体 → 繁体'], ['t2s', '繁体 → 简体']],
      extra: [phrase], watch: [phrase],
      example: '简体中文转换测试：学习汉语，开发软件，连接网络看视频。',
      transform(text, mode) {
        const [s2t, t2s] = zhMaps();
        const map = mode === 's2t' ? s2t : t2s;
        let t = text;
        changed = 0;
        if (phrase.box.checked) {
          const pairs = mode === 's2t' ? PHRASES_S2T : PHRASES_S2T.map(([a, b]) => [b, a]);
          // longest first to avoid partial overlap
          pairs.slice().sort((a, b) => b[0].length - a[0].length).forEach(([a, b]) => {
            if (a !== b && t.includes(a)) { changed += t.split(a).length - 1; t = t.split(a).join(b); }
          });
        }
        return Array.from(t).map((c) => {
          const r = map.get(c);
          if (r && r !== c) { changed++; return r; }
          return c;
        }).join('');
      },
      meta: () => '转换了 ' + changed + ' 处 · 内置 2319 对高频字逐字对照',
    });
    root.appendChild(T.h('p', { class: 'hint', text: '逐字转换 + 常用词组表。一简对多繁（如「发」→ 發/髮、「干」→ 乾/幹）按最常用字取舍，正式出版请再人工校对。' }));
  };

  /* ================= pinyin 汉字转拼音 ================= */
  const PY_CHARS = '啊阿埃挨哎唉哀皑癌蔼矮艾碍爱隘鞍氨安俺按暗岸胺案肮昂盎凹敖熬翱袄傲奥懊澳芭捌扒叭吧笆八疤巴拔跋靶把耙坝霸罢爸白柏百摆佰败拜稗斑班搬扳般颁板版扮拌伴瓣半办绊邦帮梆榜膀绑棒磅蚌镑傍谤苞胞包褒剥薄雹保堡饱宝抱报暴豹鲍爆杯碑悲卑北辈背贝钡倍狈备惫焙被奔苯本笨崩绷甭泵蹦迸逼鼻比鄙笔彼碧蓖蔽毕毙毖币庇痹闭敝弊必辟壁臂避陛鞭边编贬扁便变卞辨辩辫遍标彪膘表鳖憋别瘪彬斌濒滨宾摈兵冰柄丙秉饼炳病并玻菠播拨钵波博勃搏铂箔伯帛舶脖膊渤泊驳捕卜哺补埠不布步簿部怖擦猜裁材才财睬踩采彩菜蔡餐参蚕残惭惨灿苍舱仓沧藏操糙槽曹草厕策侧册测层蹭插叉茬茶查碴搽察岔差诧拆柴豺搀掺蝉馋谗缠铲产阐颤昌猖场尝常长偿肠厂敞畅唱倡超抄钞朝嘲潮巢吵炒车扯撤掣彻澈郴臣辰尘晨忱沉陈趁衬撑称城橙成呈乘程惩澄诚承逞骋秤吃痴持匙池迟弛驰耻齿侈尺赤翅斥炽充冲虫崇宠抽酬畴踌稠愁筹仇绸瞅丑臭初出橱厨躇锄雏滁除楚础储矗搐触处揣川穿椽传船喘串疮窗幢床闯创吹炊捶锤垂春椿醇唇淳纯蠢戳绰疵茨磁雌辞慈瓷词此刺赐次聪葱囱匆从丛凑粗醋簇促蹿篡窜摧崔催脆瘁粹淬翠村存寸磋撮搓措挫错搭达答瘩打大呆歹傣戴带殆代贷袋待逮怠耽担丹单郸掸胆旦氮但惮淡诞弹蛋当挡党荡档刀捣蹈倒岛祷导到稻悼道盗德得的蹬灯登等瞪凳邓堤低滴迪敌笛狄涤翟嫡抵底地蒂第帝弟递缔颠掂滇碘点典靛垫电佃甸店惦奠淀殿碉叼雕凋刁掉吊钓调跌爹碟蝶迭谍叠丁盯叮钉顶鼎锭定订丢东冬董懂动栋侗恫冻洞兜抖斗陡豆逗痘都督毒犊独读堵睹赌杜镀肚度渡妒端短锻段断缎堆兑队对墩吨蹲敦顿囤钝盾遁掇哆多夺垛躲朵跺舵剁惰堕蛾峨鹅俄额讹娥恶厄扼遏鄂饿恩而儿耳尔饵洱二贰发罚筏伐乏阀法珐藩帆番翻樊矾钒繁凡烦反返范贩犯饭泛坊芳方肪房防妨仿访纺放菲非啡飞肥匪诽吠肺废沸费芬酚吩氛分纷坟焚汾粉奋份忿愤粪丰封枫蜂峰锋风疯烽逢冯缝讽奉凤佛否夫敷肤孵扶拂辐幅氟符伏俘服浮涪福袱弗甫抚辅俯釜斧脯腑府腐赴副覆赋复傅付阜父腹负富讣附妇缚咐噶嘎该改概钙盖溉干甘杆柑竿肝赶感秆敢赣冈刚钢缸肛纲岗港杠篙皋高膏羔糕搞镐稿告哥歌搁戈鸽胳疙割革葛格蛤阁隔铬个各给根跟耕更庚羹埂耿梗工攻功恭龚供躬公宫弓巩汞拱贡共钩勾沟苟狗垢构购够辜菇咕箍估沽孤姑鼓古蛊骨谷股故顾固雇刮瓜剐寡挂褂乖拐怪棺关官冠观管馆罐惯灌贯光广逛瑰规圭硅归龟闺轨鬼诡癸桂柜跪贵刽辊滚棍锅郭国果裹过哈骸孩海氦亥害骇酣憨邯韩含涵寒函喊罕翰撼捍旱憾悍焊汗汉夯杭航壕嚎豪毫郝好耗号浩呵喝荷菏核禾和何合盒貉阂河涸赫褐鹤贺嘿黑痕很狠恨哼亨横衡恒轰哄烘虹鸿洪宏弘红喉侯猴吼厚候后呼乎忽瑚壶葫胡蝴狐糊湖弧虎唬护互沪户花哗华猾滑画划化话槐徊怀淮坏欢环桓还缓换患唤痪豢焕涣宦幻荒慌黄磺蝗簧皇凰惶煌晃幌恍谎灰挥辉徽恢蛔回毁悔慧卉惠晦贿秽会烩汇讳诲绘荤昏婚魂浑混豁活伙火获或惑霍货祸击圾基机畸稽积箕肌饥迹激讥鸡姬绩缉吉极棘辑籍集及急疾汲即嫉级挤几脊己蓟技冀季伎祭剂悸济寄寂计记既忌际妓继纪嘉枷夹佳家加荚颊贾甲钾假稼价架驾嫁歼监坚尖笺间煎兼肩艰奸缄茧检柬碱硷拣捡简俭剪减荐槛鉴践贱见键箭件健舰剑饯渐溅涧建僵姜将浆江疆蒋桨奖讲匠酱降蕉椒礁焦胶交郊浇骄娇嚼搅铰矫侥脚狡角饺缴绞剿教酵轿较叫窖揭接皆秸街阶截劫节桔杰捷睫竭洁结解姐戒藉芥界借介疥诫届巾筋斤金今津襟紧锦仅谨进靳晋禁近烬浸尽劲荆兢茎睛晶鲸京惊精粳经井警景颈静境敬镜径痉靖竟竞净炯窘揪究纠玖韭久灸九酒厩救旧臼舅咎就疚鞠拘狙疽居驹菊局咀矩举沮聚拒据巨具距踞锯俱句惧炬剧捐鹃娟倦眷卷绢撅攫抉掘倔爵觉决诀绝均菌钧军君峻俊竣浚郡骏喀咖卡咯开揩楷凯慨刊堪勘坎砍看康慷糠扛抗亢炕考拷烤靠坷苛柯棵磕颗科壳咳可渴克刻客课肯啃垦恳坑吭空恐孔控抠口扣寇枯哭窟苦酷库裤夸垮挎跨胯块筷侩快宽款匡筐狂框矿眶旷况亏盔岿窥葵奎魁傀馈愧溃坤昆捆困括扩廓阔垃拉喇蜡腊辣啦莱来赖蓝婪栏拦篮阑兰澜谰揽览懒缆烂滥琅榔狼廊郎朗浪捞劳牢老佬姥酪烙涝勒乐雷镭蕾磊累儡垒擂肋类泪棱楞冷厘梨犁黎篱狸离漓理李里鲤礼莉荔吏栗丽厉励砾历利傈例俐痢立粒沥隶力璃哩俩联莲连镰廉怜涟帘敛脸链恋炼练粮凉梁粱良两辆量晾亮谅撩聊僚疗燎寥辽潦了撂镣廖料列裂烈劣猎琳林磷霖临邻鳞淋凛赁吝拎玲菱零龄铃伶羚凌灵陵岭领另令溜琉榴硫馏留刘瘤流柳六龙聋咙笼窿隆垄拢陇楼娄搂篓漏陋芦卢颅庐炉掳卤虏鲁麓碌露路赂鹿潞禄录陆戮驴吕铝侣旅履屡缕虑氯律率滤绿峦挛孪滦卵乱掠略抡轮伦仑沦纶论萝螺罗逻锣箩骡裸落洛骆络妈麻玛码蚂马骂嘛吗埋买麦卖迈脉瞒馒蛮满蔓曼慢漫谩芒茫盲氓忙莽猫茅锚毛矛铆卯茂冒帽貌贸么玫枚梅酶霉煤没眉媒镁每美昧寐妹媚门闷们萌蒙檬盟锰猛梦孟眯醚靡糜迷谜弥米秘觅泌蜜密幂棉眠绵冕免勉娩缅面苗描瞄藐秒渺庙妙蔑灭民抿皿敏悯闽明螟鸣铭名命谬摸摹蘑模膜磨摩魔抹末莫墨默沫漠寞陌谋牟某拇牡亩姆母墓暮幕募慕木目睦牧穆拿哪呐钠那娜纳氖乃奶耐奈南男难囊挠脑恼闹淖呢馁内嫩能妮霓倪泥尼拟你匿腻逆溺蔫拈年碾撵捻念娘酿鸟尿捏聂孽啮镊镍涅您柠狞凝宁拧泞牛扭钮纽脓浓农弄奴努怒女暖虐疟挪懦糯诺哦欧鸥殴藕呕偶沤啪趴爬帕怕琶拍排牌徘湃派攀潘盘磐盼畔判叛乓庞旁耪胖抛咆刨炮袍跑泡呸胚培裴赔陪配佩沛喷盆砰抨烹澎彭蓬棚硼篷膨朋鹏捧碰坯砒霹批披劈琵毗啤脾疲皮匹痞僻屁譬篇偏片骗飘漂瓢票撇瞥拼频贫品聘乒坪苹萍平凭瓶评屏坡泼颇婆破魄迫粕剖扑铺仆莆葡菩蒲埔朴圃普浦谱曝瀑期欺栖戚妻七凄漆柒沏其棋奇歧畦崎脐齐旗祈祁骑起岂乞企启契砌器气迄弃汽泣讫掐恰洽牵扦钎铅千迁签仟谦乾黔钱钳前潜遣浅谴堑嵌欠歉枪呛腔羌墙蔷强抢橇锹敲悄桥瞧乔侨巧鞘撬翘峭俏窍切茄且怯窃钦侵亲秦琴勤芹擒禽寝沁青轻氢倾卿清擎晴氰情顷请庆琼穷秋丘邱球求囚酋泅趋区蛆曲躯屈驱渠取娶龋趣去圈颧权醛泉全痊拳犬券劝缺炔瘸却鹊榷确雀裙群然燃冉染瓤壤攘嚷让饶扰绕惹热壬仁人忍韧任认刃妊纫扔仍日戎茸蓉荣融熔溶容绒冗揉柔肉茹蠕儒孺如辱乳汝入褥软阮蕊瑞锐闰润若弱撒洒萨腮鳃塞赛三叁伞散桑嗓丧搔骚扫嫂瑟色涩森僧莎砂杀刹沙纱傻啥煞筛晒珊苫杉山删煽衫闪陕擅赡膳善汕扇缮墒伤商赏晌上尚裳梢捎稍烧芍勺韶少哨邵绍奢赊蛇舌舍赦摄射慑涉社设砷申呻伸身深娠绅神沈审婶甚肾慎渗声生甥牲升绳省盛剩胜圣师失狮施湿诗尸虱十石拾时什食蚀实识史矢使屎驶始式示士世柿事拭誓逝势是嗜噬适仕侍释饰氏市恃室视试收手首守寿授售受瘦兽蔬枢梳殊抒输叔舒淑疏书赎孰熟薯暑曙署蜀黍鼠属术述树束戍竖墅庶数漱恕刷耍摔衰甩帅栓拴霜双爽谁水睡税吮瞬顺舜说硕朔烁斯撕嘶思私司丝死肆寺嗣四伺似饲巳松耸怂颂送宋讼诵搜艘擞嗽苏酥俗素速粟僳塑溯宿诉肃酸蒜算虽隋随绥髓碎岁穗遂隧祟孙损笋蓑梭唆缩琐索锁所塌他它她塔獭挞蹋踏胎苔抬台泰酞太态汰坍摊贪瘫滩坛檀痰潭谭谈坦毯袒碳探叹炭汤塘搪堂棠膛唐糖倘躺淌趟烫掏涛滔绦萄桃逃淘陶讨套特藤腾疼誊梯剔踢锑提题蹄啼体替嚏惕涕剃屉天添填田甜恬舔腆挑条迢眺跳贴铁帖厅听烃汀廷停亭庭挺艇通桐酮瞳同铜彤童桶捅筒统痛偷投头透凸秃突图徒途涂屠土吐兔湍团推颓腿蜕褪退吞屯臀拖托脱鸵陀驮驼椭妥拓唾挖哇蛙洼娃瓦袜歪外豌弯湾玩顽丸烷完碗挽晚皖惋宛婉万腕汪王亡枉网往旺望忘妄威巍微危韦违桅围唯惟为潍维苇萎委伟伪尾纬未蔚味畏胃喂魏位渭谓尉慰卫瘟温蚊文闻纹吻稳紊问嗡翁瓮挝蜗涡窝我斡卧握沃巫呜钨乌污诬屋无芜梧吾吴毋武五捂午舞伍侮坞戊雾晤物勿务悟误昔熙析西硒矽晰嘻吸锡牺稀息希悉膝夕惜熄烯溪汐犀檄袭席习媳喜铣洗系隙戏细瞎虾匣霞辖暇峡侠狭下厦夏吓掀锨先仙鲜纤咸贤衔舷闲涎弦嫌显险现献县腺馅羡宪陷限线相厢镶香箱襄湘乡翔祥详想响享项巷橡像向象萧硝霄削哮嚣销消宵淆晓小孝校肖啸笑效楔些歇蝎鞋协挟携邪斜胁谐写械卸蟹懈泄泻谢屑薪芯锌欣辛新忻心信衅星腥猩惺兴刑型形邢行醒幸杏性姓兄凶胸匈汹雄熊休修羞朽嗅锈秀袖绣墟戌需虚嘘须徐许蓄酗叙旭序畜恤絮婿绪续轩喧宣悬旋玄选癣眩绚靴薛学穴雪血勋熏循旬询寻驯巡殉汛训讯逊迅压押鸦鸭呀丫芽牙蚜崖衙涯雅哑亚讶焉咽阉烟淹盐严研蜒岩延言颜阎炎沿奄掩眼衍演艳堰燕厌砚雁唁彦焰宴谚验殃央鸯秧杨扬佯疡羊洋阳氧仰痒养样漾邀腰妖瑶摇尧遥窑谣姚咬舀药要耀椰噎耶爷野冶也页掖业叶曳腋夜液一壹医揖铱依伊衣颐夷遗移仪胰疑沂宜姨彝椅蚁倚已乙矣以艺抑易邑屹亿役臆逸肄疫亦裔意毅忆义益溢诣议谊译异翼翌绎茵荫因殷音阴姻吟银淫寅饮尹引隐印英樱婴鹰应缨莹萤营荧蝇迎赢盈影颖硬映哟拥佣臃痈庸雍踊蛹咏泳涌永恿勇用幽优悠忧尤由邮铀犹油游酉有友右佑釉诱又幼迂淤于盂榆虞愚舆余俞逾鱼愉渝渔隅予娱雨与屿禹宇语羽玉域芋郁吁遇喻峪御愈欲狱育誉浴寓裕预豫驭鸳渊冤元垣袁原援辕园员圆猿源缘远苑愿怨院曰约越跃钥岳粤月悦阅耘云郧匀陨允运蕴酝晕韵孕匝砸杂栽哉灾宰载再在咱攒暂赞赃脏葬遭糟凿藻枣早澡蚤躁噪造皂灶燥责择则泽贼怎增憎曾赠扎喳渣札轧铡闸眨栅榨咋乍炸诈摘斋宅窄债寨瞻毡詹粘沾盏斩辗崭展蘸栈占战站湛绽樟章彰漳张掌涨杖丈帐账仗胀瘴障招昭找沼赵照罩兆肇召遮折哲蛰辙者锗蔗这浙珍斟真甄砧臻贞针侦枕疹诊震振镇阵蒸挣睁征狰争怔整拯正政帧症郑证芝枝支吱蜘知肢脂汁之织职直植殖执值侄址指止趾只旨纸志挚掷至致置帜峙制智秩稚质炙痔滞治窒中盅忠钟衷终种肿重仲众舟周州洲诌粥轴肘帚咒皱宙昼骤珠株蛛朱猪诸诛逐竹烛煮拄瞩嘱主著柱助蛀贮铸筑住注祝驻抓爪拽专砖转撰赚篆桩庄装妆撞壮状椎锥追赘坠缀谆准捉拙卓桌琢茁酌啄着灼浊兹咨资姿滋淄孜紫仔籽滓子自渍字鬃棕踪宗综总纵邹走奏揍租足卒族祖诅阻组钻纂嘴醉最罪尊遵昨左佐柞做作坐座亍丌兀丐廿卅丕亘丞鬲孬噩丨禺丿匕乇夭爻卮氐囟胤馗毓睾鼗丶亟鼐乜乩亓芈孛啬嘏仄厍厝厣厥厮靥赝匚叵匦匮匾赜卦卣刂刈刎刭刳刿剀剌剞剡剜蒯剽劂劁劐劓冂罔亻仃仉仂仨仡仫仞伛仳伢佤仵伥伧伉伫佞佧攸佚佝佟佗伲伽佶佴侑侉侃侏佾佻侪佼侬侔俦俨俪俅俚俣俜俑俟俸倩偌俳倬倏倮倭俾倜倌倥倨偾偃偕偈偎偬偻傥傧傩傺僖儆僭僬僦僮儇儋仝氽佘佥俎龠汆籴兮巽黉馘冁夔勹匍訇匐凫夙兕亠兖亳衮袤亵脔裒禀嬴蠃羸冫冱冽冼凇冖冢冥讠讦讧讪讴讵讷诂诃诋诏诎诒诓诔诖诘诙诜诟诠诤诨诩诮诰诳诶诹诼诿谀谂谄谇谌谏谑谒谔谕谖谙谛谘谝谟谠谡谥谧谪谫谮谯谲谳谵谶卩卺阝阢阡阱阪阽阼陂陉陔陟陧陬陲陴隈隍隗隰邗邛邝邙邬邡邴邳邶邺邸邰郏郅邾郐郄郇郓郦郢郜郗郛郫郯郾鄄鄢鄞鄣鄱鄯鄹酃酆刍奂劢劬劭劾哿勐勖勰叟燮矍廴凵凼鬯厶弁畚巯坌垩垡塾墼壅壑圩圬圪圳圹圮圯坜圻坂坩垅坫垆坼坻坨坭坶坳垭垤垌垲埏垧垴垓垠埕埘埚埙埒垸埴埯埸埤埝堋堍埽埭堀堞堙塄堠塥塬墁墉墚墀馨鼙懿艹艽艿芏芊芨芄芎芑芗芙芫芸芾芰苈苊苣芘芷芮苋苌苁芩芴芡芪芟苄苎芤苡茉苷苤茏茇苜苴苒苘茌苻苓茑茚茆茔茕苠苕茜荑荛荜茈莒茼茴茱莛荞茯荏荇荃荟荀茗荠茭茺茳荦荥荨茛荩荬荪荭荮莰荸莳莴莠莪莓莜莅荼莶莩荽莸荻莘莞莨莺莼菁萁菥菘堇萘萋菝菽菖萜萸萑萆菔菟萏萃菸菹菪菅菀萦菰菡葜葑葚葙葳蒇蒈葺蒉葸萼葆葩葶蒌蒎萱葭蓁蓍蓐蓦蒽蓓蓊蒿蒺蓠蒡蒹蒴蒗蓥蓣蔌甍蔸蓰蔹蔟蔺蕖蔻蓿蓼蕙蕈蕨蕤蕞蕺瞢蕃蕲蕻薤薨薇薏蕹薮薜薅薹薷薰藓藁藜藿蘧蘅蘩蘖蘼廾弈夼奁耷奕奚奘匏尢尥尬尴扌扪抟抻拊拚拗拮挢拶挹捋捃掭揶捱捺掎掴捭掬掊捩掮掼揲揸揠揿揄揞揎摒揆掾摅摁搋搛搠搌搦搡摞撄摭撖摺撷撸撙撺擀擐擗擤擢攉攥攮弋忒甙弑卟叱叽叩叨叻吒吖吆呋呒呓呔呖呃吡呗呙吣吲咂咔呷呱呤咚咛咄呶呦咝哐咭哂咴哒咧咦哓哔呲咣哕咻咿哌哙哚哜咩咪咤哝哏哞唛哧唠哽唔哳唢唣唏唑唧唪啧喏喵啉啭啁啕唿啐唼唷啖啵啶啷唳唰啜喋嗒喃喱喹喈喁喟啾嗖喑啻嗟喽喾喔喙嗪嗷嗉嘟嗑嗫嗬嗔嗦嗝嗄嗯嗥嗲嗳嗌嗍嗨嗵嗤辔嘞嘈嘌嘁嘤嘣嗾嘀嘧嘭噘嘹噗嘬噍噢噙噜噌噔嚆噤噱噫噻噼嚅嚓嚯囔囗囝囡囵囫囹囿圄圊圉圜帏帙帔帑帱帻帼帷幄幔幛幞幡岌屺岍岐岖岈岘岙岑岚岜岵岢岽岬岫岱岣峁岷峄峒峤峋峥崂崃崧崦崮崤崞崆崛嵘崾崴崽嵬嵛嵯嵝嵫嵋嵊嵩嵴嶂嶙嶝豳嶷巅彳彷徂徇徉後徕徙徜徨徭徵徼衢彡犭犰犴犷犸狃狁狎狍狒狨狯狩狲狴狷猁狳猃狺狻猗猓猡猊猞猝猕猢猹猥猬猸猱獐獍獗獠獬獯獾舛夥飧夤夂饣饧饨饩饪饫饬饴饷饽馀馄馇馊馍馐馑馓馔馕庀庑庋庖庥庠庹庵庾庳赓廒廑廛廨廪膺忄忉忖忏怃忮怄忡忤忾怅怆忪忭忸怙怵怦怛怏怍怩怫怊怿怡恸恹恻恺恂恪恽悖悚悭悝悃悒悌悛惬悻悱惝惘惆惚悴愠愦愕愣惴愀愎愫慊慵憬憔憧憷懔懵忝隳闩闫闱闳闵闶闼闾阃阄阆阈阊阋阌阍阏阒阕阖阗阙阚丬爿戕氵汔汜汊沣沅沐沔沌汨汩汴汶沆沩泐泔沭泷泸泱泗沲泠泖泺泫泮沱泓泯泾洹洧洌浃浈洇洄洙洎洫浍洮洵洚浏浒浔洳涑浯涞涠浞涓涔浜浠浼浣渚淇淅淞渎涿淠渑淦淝淙渖涫渌涮渫湮湎湫溲湟溆湓湔渲渥湄滟溱溘滠漭滢溥溧溽溻溷滗溴滏溏滂溟潢潆潇漤漕滹漯漶潋潴漪漉漩澉澍澌潸潲潼潺濑濉澧澹澶濂濡濮濞濠濯瀚瀣瀛瀹瀵灏灞宀宄宕宓宥宸甯骞搴寤寮褰寰蹇謇辶迓迕迥迮迤迩迦迳迨逅逄逋逦逑逍逖逡逵逶逭逯遄遑遒遐遨遘遢遛暹遴遽邂邈邃邋彐彗彖彘尻咫屐屙孱屣屦羼弪弩弭艴弼鬻屮妁妃妍妩妪妣妗姊妫妞妤姒妲妯姗妾娅娆姝娈姣姘姹娌娉娲娴娑娣娓婀婧婊婕娼婢婵胬媪媛婷婺媾嫫媲嫒嫔媸嫠嫣嫱嫖嫦嫘嫜嬉嬗嬖嬲嬷孀尕尜孚孥孳孑孓孢驵驷驸驺驿驽骀骁骅骈骊骐骒骓骖骘骛骜骝骟骠骢骣骥骧纟纡纣纥纨纩纭纰纾绀绁绂绉绋绌绐绔绗绛绠绡绨绫绮绯绱绲缍绶绺绻绾缁缂缃缇缈缋缌缏缑缒缗缙缜缛缟缡缢缣缤缥缦缧缪缫缬缭缯缰缱缲缳缵幺畿巛甾邕玎玑玮玢玟珏珂珑玷玳珀珉珈珥珙顼琊珩珧珞玺珲琏琪瑛琦琥琨琰琮琬琛琚瑁瑜瑗瑕瑙瑷瑭瑾璜璎璀璁璇璋璞璨璩璐璧瓒璺韪韫韬杌杓杞杈杩枥枇杪杳枘枧杵枨枞枭枋杷杼柰栉柘栊柩枰栌柙枵柚枳柝栀柃枸柢栎柁柽栲栳桠桡桎桢桄桤梃栝桕桦桁桧桀栾桊桉栩梵梏桴桷梓桫棂楮棼椟椠棹椤棰椋椁楗棣椐楱椹楠楂楝榄楫榀榘楸椴槌榇榈槎榉楦楣楹榛榧榻榫榭槔榱槁槊槟榕槠榍槿樯槭樗樘橥槲橄樾檠橐橛樵檎橹樽樨橘橼檑檐檩檗檫猷獒殁殂殇殄殒殓殍殚殛殡殪轫轭轱轲轳轵轶轸轷轹轺轼轾辁辂辄辇辋辍辎辏辘辚軎戋戗戛戟戢戡戥戤戬臧瓯瓴瓿甏甑甓攴旮旯旰昊昙杲昃昕昀炅曷昝昴昱昶昵耆晟晔晁晏晖晡晗晷暄暌暧暝暾曛曜曦曩贲贳贶贻贽赀赅赆赈赉赇赍赕赙觇觊觋觌觎觏觐觑牮犟牝牦牯牾牿犄犋犍犏犒挈挲掰搿擘耄毪毳毽毵毹氅氇氆氍氕氘氙氚氡氩氤氪氲攵敕敫牍牒牖爰虢刖肟肜肓肼朊肽肱肫肭肴肷胧胨胩胪胛胂胄胙胍胗朐胝胫胱胴胭脍脎胲胼朕脒豚脶脞脬脘脲腈腌腓腴腙腚腱腠腩腼腽腭腧塍媵膈膂膑滕膣膪臌朦臊膻臁膦欤欷欹歃歆歙飑飒飓飕飙飚殳彀毂觳斐齑斓於旆旄旃旌旎旒旖炀炜炖炝炻烀炷炫炱烨烊焐焓焖焯焱煳煜煨煅煲煊煸煺熘熳熵熨熠燠燔燧燹爝爨灬焘煦熹戾戽扃扈扉礻祀祆祉祛祜祓祚祢祗祠祯祧祺禅禊禚禧禳忑忐怼恝恚恧恁恙恣悫愆愍慝憩憝懋懑戆肀聿沓泶淼矶矸砀砉砗砘砑斫砭砜砝砹砺砻砟砼砥砬砣砩硎硭硖硗砦硐硇硌硪碛碓碚碇碜碡碣碲碹碥磔磙磉磬磲礅磴礓礤礞礴龛黹黻黼盱眄眍盹眇眈眚眢眙眭眦眵眸睐睑睇睃睚睨睢睥睿瞍睽瞀瞌瞑瞟瞠瞰瞵瞽町畀畎畋畈畛畲畹疃罘罡罟詈罨罴罱罹羁罾盍盥蠲钅钆钇钋钊钌钍钏钐钔钗钕钚钛钜钣钤钫钪钭钬钯钰钲钴钶钷钸钹钺钼钽钿铄铈铉铊铋铌铍铎铐铑铒铕铖铗铙铘铛铞铟铠铢铤铥铧铨铪铩铫铮铯铳铴铵铷铹铼铽铿锃锂锆锇锉锊锍锎锏锒锓锔锕锖锘锛锝锞锟锢锪锫锩锬锱锲锴锶锷锸锼锾锿镂锵镄镅镆镉镌镎镏镒镓镔镖镗镘镙镛镞镟镝镡镢镤镥镦镧镨镩镪镫镬镯镱镲镳锺矧矬雉秕秭秣秫稆嵇稃稂稞稔稹稷穑黏馥穰皈皎皓皙皤瓞瓠甬鸠鸢鸨鸩鸪鸫鸬鸲鸱鸶鸸鸷鸹鸺鸾鹁鹂鹄鹆鹇鹈鹉鹋鹌鹎鹑鹕鹗鹚鹛鹜鹞鹣鹦鹧鹨鹩鹪鹫鹬鹱鹭鹳疒疔疖疠疝疬疣疳疴疸痄疱疰痃痂痖痍痣痨痦痤痫痧瘃痱痼痿瘐瘀瘅瘌瘗瘊瘥瘘瘕瘙瘛瘼瘢瘠癀瘭瘰瘿瘵癃瘾瘳癍癞癔癜癖癫癯翊竦穸穹窀窆窈窕窦窠窬窨窭窳衤衩衲衽衿袂袢裆袷袼裉裢裎裣裥裱褚裼裨裾裰褡褙褓褛褊褴褫褶襁襦襻疋胥皲皴矜耒耔耖耜耠耢耥耦耧耩耨耱耋耵聃聆聍聒聩聱覃顸颀颃颉颌颍颏颔颚颛颞颟颡颢颥颦虍虔虬虮虿虺虼虻蚨蚍蚋蚬蚝蚧蚣蚪蚓蚩蚶蛄蚵蛎蚰蚺蚱蚯蛉蛏蚴蛩蛱蛲蛭蛳蛐蜓蛞蛴蛟蛘蛑蜃蜇蛸蜈蜊蜍蜉蜣蜻蜞蜥蜮蜚蜾蝈蜴蜱蜩蜷蜿螂蜢蝽蝾蝻蝠蝰蝌蝮螋蝓蝣蝼蝤蝙蝥螓螯螨蟒蟆螈螅螭螗螃螫蟥螬螵螳蟋蟓螽蟑蟀蟊蟛蟪蟠蟮蠖蠓蟾蠊蠛蠡蠹蠼缶罂罄罅舐竺竽笈笃笄笕笊笫笏筇笸笪笙笮笱笠笥笤笳笾笞筘筚筅筵筌筝筠筮筻筢筲筱箐箦箧箸箬箝箨箅箪箜箢箫箴篑篁篌篝篚篥篦篪簌篾篼簏簖簋簟簪簦簸籁籀臾舁舂舄臬衄舡舢舣舭舯舨舫舸舻舳舴舾艄艉艋艏艚艟艨衾袅袈裘裟襞羝羟羧羯羰羲籼敉粑粝粜粞粢粲粼粽糁糇糌糍糈糅糗糨艮暨羿翎翕翥翡翦翩翮翳糸絷綦綮繇纛麸麴赳趄趔趑趱赧赭豇豉酊酐酎酏酤酢酡酰酩酯酽酾酲酴酹醌醅醐醍醑醢醣醪醭醮醯醵醴醺豕鹾趸跫踅蹙蹩趵趿趼趺跄跖跗跚跞跎跏跛跆跬跷跸跣跹跻跤踉跽踔踝踟踬踮踣踯踺蹀踹踵踽踱蹉蹁蹂蹑蹒蹊蹰蹶蹼蹯蹴躅躏躔躐躜躞豸貂貊貅貘貔斛觖觞觚觜觥觫觯訾謦靓雩雳雯霆霁霈霏霎霪霭霰霾龀龃龅龆龇龈龉龊龌黾鼋鼍隹隼隽雎雒瞿雠銎銮鋈錾鍪鏊鎏鐾鑫鱿鲂鲅鲆鲇鲈稣鲋鲎鲐鲑鲒鲔鲕鲚鲛鲞鲟鲠鲡鲢鲣鲥鲦鲧鲨鲩鲫鲭鲮鲰鲱鲲鲳鲴鲵鲶鲷鲺鲻鲼鲽鳄鳅鳆鳇鳊鳋鳌鳍鳎鳏鳐鳓鳔鳕鳗鳘鳙鳜鳝鳟鳢靼鞅鞑鞒鞔鞯鞫鞣鞲鞴骱骰骷鹘骶骺骼髁髀髅髂髋髌髑魅魃魇魉魈魍魑飨餍餮饕饔髟髡髦髯髫髻髭髹鬈鬏鬓鬟鬣麽麾縻麂麇麈麋麒鏖麝麟黛黜黝黠黟黢黩黧黥黪黯鼢鼬鼯鼹鼷鼽鼾齄';
  const PY_VALS = 'a a1 ai1 ai1 ai1 ai1 ai1 ai2 ai2 ai3 ai3 ai4 ai4 ai4 ai4 an1 an1 an1 an3 an4 an4 an4 an4 an4 ang1 ang2 ang4 ao1 ao2 ao2 ao2 ao3 ao4 ao4 ao4 ao4 ba1 ba1 ba1 ba1 ba ba1 ba1 ba1 ba1 ba2 ba2 ba3 ba3 ba4 ba4 ba4 ba4 ba4 bai2 bai3 bai3 bai3 bai3 bai4 bai4 bai4 ban1 ban1 ban1 ban1 ban1 ban1 ban3 ban3 ban4 ban4 ban4 ban4 ban4 ban4 ban4 bang1 bang1 bang1 bang3 bang3 bang3 bang4 bang4 bang4 bang4 bang4 bang4 bao1 bao1 bao1 bao1 bo1 bao2 bao2 bao3 bao3 bao3 bao3 bao4 bao4 bao4 bao4 bao4 bao4 bei1 bei1 bei1 bei1 bei3 bei4 bei4 bei4 bei4 bei4 bei4 bei4 bei4 bei4 bei4 ben1 ben3 ben3 ben4 beng1 beng1 beng2 beng4 beng4 beng4 bi1 bi2 bi3 bi3 bi3 bi3 bi4 bi4 bi4 bi4 bi4 bi4 bi4 bi4 bi4 bi4 bi4 bi4 bi4 pi4 bi4 bi4 bi4 bi4 bian1 bian1 bian1 bian3 bian3 bian4 bian4 bian4 bian4 bian4 bian4 bian4 biao1 biao1 biao1 biao3 bie1 bie1 bie2 bie3 bin1 bin1 bin1 bin1 bin1 bin4 bing1 bing1 bing3 bing3 bing3 bing3 bing3 bing4 bing4 bo1 bo1 bo1 bo1 bo1 bo1 bo2 bo2 bo2 bo2 bo2 bo2 bo2 bo2 bo2 bo2 bo2 po1 bo2 bu3 bo bu3 bu3 bu4 bu4 bu4 bu4 bu4 bu4 bu4 ca1 cai1 cai2 cai2 cai2 cai2 cai3 cai3 cai3 cai3 cai4 cai4 can1 can1 can2 can2 can2 can3 can4 cang1 cang1 cang1 cang1 cang2 cao1 cao1 cao2 cao2 cao3 ce4 ce4 ce4 ce4 ce4 ceng2 ceng4 cha1 cha1 cha2 cha2 cha2 cha2 cha2 cha2 cha4 cha4 cha4 chai1 chai2 chai2 chan1 can4 chan2 chan2 chan2 chan2 chan3 chan3 chan3 chan4 chang1 chang1 chang3 chang2 chang2 zhang3 chang2 chang2 chang3 chang3 chang4 chang4 chang4 chao1 chao1 chao1 chao2 chao2 chao2 chao2 chao3 chao3 che1 che3 che4 che4 che4 che4 chen1 chen2 chen2 chen2 chen2 chen2 chen2 chen2 chen4 chen4 cheng1 cheng1 cheng2 cheng2 cheng2 cheng2 cheng2 cheng2 cheng2 cheng2 cheng2 cheng2 cheng3 cheng3 cheng4 chi1 chi1 chi2 shi chi2 chi2 chi2 chi2 chi3 chi3 chi3 chi3 chi4 chi4 chi4 chi4 chong1 chong1 chong2 chong2 chong3 chou1 chou2 chou2 chou2 chou2 chou2 chou2 chou2 chou2 chou3 chou3 chou4 chu1 chu1 chu2 chu2 chu2 chu2 chu2 chu2 chu2 chu3 chu3 chu3 chu4 chu4 chu4 chu4 chuai1 chuan1 chuan1 chuan2 chuan2 chuan2 chuan3 chuan4 chuang1 chuang1 chuang2 chuang2 chuang3 chuang4 chui1 chui1 chui2 chui2 chui2 chun1 chun1 chun2 chun2 chun2 chun2 chun3 chuo1 chuo4 ci1 ci2 ci2 ci2 ci2 ci2 ci2 ci2 ci3 ci4 ci4 ci4 cong1 cong1 cong1 cong1 cong2 cong2 cou4 cu1 cu4 cu4 cu4 cuan1 cuan4 cuan4 cui1 cui1 cui1 cui4 cui4 cui4 cui4 cui4 cun1 cun2 cun4 cuo1 cuo1 cuo1 cuo4 cuo4 cuo4 da1 da2 da2 da1 da3 da4 dai1 dai3 dai3 dai4 dai4 dai4 dai4 dai4 dai4 dai4 dai3 dai4 dan1 dan1 dan1 dan1 dan1 dan3 dan3 dan4 dan4 dan4 dan4 dan4 dan4 dan4 dan4 dang1 dang3 dang3 dang4 dang4 dao1 dao3 dao3 dao4 dao3 dao3 dao3 dao4 dao4 dao4 dao4 dao4 de2 de2 de deng1 deng1 deng1 deng3 deng4 deng4 deng4 di1 di1 di1 di2 di2 di2 di2 di2 di2 di2 di3 di3 di4 di4 di4 di4 di4 di4 di4 dian1 dian1 dian1 dian3 dian3 dian3 dian4 dian4 dian4 dian4 dian1 dian4 dian4 dian4 dian4 dian4 diao1 diao1 diao1 diao1 diao1 diao4 diao4 diao4 diao4 die1 die1 die2 die2 die2 die2 die2 ding1 ding1 ding1 ding1 ding3 ding3 ding4 ding4 ding4 diu1 dong1 dong1 dong3 dong3 dong4 dong4 dong4 dong4 dong4 dong4 dou1 dou3 dou4 dou3 dou4 dou4 dou4 dou1 du1 du2 du2 du2 du2 du3 du3 du3 du4 du4 du4 du4 du4 du4 duan1 duan3 duan4 duan4 duan4 duan4 dui1 dui4 dui4 dui4 dun1 dun1 dun1 dun1 dun4 dun4 dun4 dun4 dun4 duo1 duo1 duo1 duo2 duo3 duo3 duo3 duo4 duo4 duo4 duo4 duo4 e2 e2 e2 e2 e2 e2 e2 e4 e4 e4 e4 e4 e4 en1 er2 er2 er3 er3 er3 er3 er4 er4 fa1 fa2 fa2 fa2 fa2 fa2 fa3 fa4 fan1 fan1 fan1 fan1 fan2 fan2 fan2 fan2 fan2 fan2 fan3 fan3 fan4 fan4 fan4 fan4 fan4 fang1 fang1 fang1 fang2 fang2 fang2 fang2 fang3 fang3 fang3 fang4 fei1 fei1 fei1 fei1 fei2 fei3 fei3 fei4 fei4 fei4 fei4 fei4 fen1 fen1 fen1 fen1 fen1 fen1 fen2 fen2 fen2 fen3 fen4 fen4 fen4 fen4 fen4 feng1 feng1 feng1 feng1 feng1 feng1 feng1 feng1 feng1 feng2 feng2 feng4 feng3 feng4 feng4 fu2 fou3 fu1 fu1 fu1 fu1 fu2 fu2 fu2 fu2 fu2 fu2 fu2 fu2 fu2 fu2 fu2 fu2 fu2 fu2 fu3 fu3 fu3 fu3 fu3 fu3 pu2 fu3 fu3 fu3 fu4 fu4 fu4 fu4 fu4 fu4 fu4 fu4 fu4 fu4 fu4 fu4 fu4 fu4 fu4 fu4 fu4 ga2 ga1 gai1 gai3 gai4 gai4 gai4 gai4 gan4 gan1 gan1 gan1 gan1 gan1 gan3 gan3 gan3 gan3 gan4 gang1 gang1 gang1 gang1 gang1 gang1 gang3 gang3 gang1 gao1 gao1 gao1 gao1 gao1 gao1 gao3 gao3 gao3 gao4 ge1 ge1 ge1 ge1 ge1 ge1 ge1 ge1 ge2 ge2 ge2 ha2 ge2 ge2 ge4 ge4 ge4 gei3 gen1 gen1 geng1 geng4 geng1 geng1 geng3 geng3 geng3 gong1 gong1 gong1 gong1 gong1 gong1 gong1 gong1 gong1 gong1 gong3 gong3 gong3 gong4 gong4 gou1 gou1 gou1 gou3 gou3 gou4 gou4 gou4 gou4 gu1 gu1 gu1 gu1 gu1 gu1 gu1 gu1 gu3 gu3 gu3 gu3 gu3 gu3 gu4 gu4 gu4 gu4 gua1 gua1 gua3 gua3 gua4 gua4 guai1 guai3 guai4 guan1 guan1 guan1 guan1 guan1 guan3 guan3 guan4 guan4 guan4 guan4 guang1 guang3 guang4 gui1 gui1 gui1 gui1 gui1 gui1 gui1 gui3 gui3 gui3 gui3 gui4 gui4 gui4 gui4 gui4 gun3 gun3 gun4 guo1 guo1 guo2 guo3 guo3 guo4 ha1 hai2 hai2 hai3 hai4 hai4 hai4 hai4 han1 han1 han2 han2 han2 han2 han2 han2 han3 han3 han4 han4 han4 han4 han4 han4 han4 han4 han4 hang1 hang2 hang2 hao2 hao2 hao2 hao2 hao3 hao3 hao4 hao4 hao4 he1 he1 he2 he2 he2 he2 he2 he2 he2 he2 hao2 he2 he2 he2 he4 he4 he4 he4 hei1 hei1 hen2 hen3 hen3 hen4 heng1 heng1 heng2 heng2 heng2 hong1 hong3 hong1 hong2 hong2 hong2 hong2 hong2 hong2 hou2 hou2 hou2 hou3 hou4 hou4 hou4 hu1 hu1 hu1 hu2 hu2 hu2 hu2 hu2 hu2 hu2 hu2 hu2 hu3 hu3 hu4 hu4 hu4 hu4 hua1 hua1 hua2 hua2 hua2 hua4 hua4 hua4 hua4 huai2 huai2 huai2 huai2 huai4 huan1 huan2 huan2 hai2 huan3 huan4 huan4 huan4 huan4 huan4 huan4 huan4 huan4 huan4 huang1 huang1 huang2 huang2 huang2 huang2 huang2 huang2 huang2 huang2 huang3 huang3 huang3 huang3 hui1 hui1 hui1 hui1 hui1 hui2 hui2 hui3 hui3 hui4 hui4 hui4 hui4 hui4 hui4 hui4 hui4 hui4 hui4 hui4 hui4 hun1 hun1 hun1 hun2 hun2 hun4 huo1 huo2 huo3 huo3 huo4 huo4 huo4 huo4 huo4 huo4 ji1 ji1 ji1 ji1 ji1 ji1 ji1 ji1 ji1 ji1 ji4 ji1 ji1 ji1 ji1 ji4 ji1 ji2 ji2 ji2 ji2 ji2 ji2 ji2 ji2 ji2 ji2 ji2 ji2 ji2 ji3 ji3 ji2 ji3 ji4 ji4 ji4 ji4 ji4 ji4 ji4 ji4 ji4 ji4 ji4 ji4 ji4 ji4 ji4 ji4 ji4 ji4 ji4 jia1 jia1 jia1 jia1 jia1 jia1 jia2 jia2 jia3 jia3 jia3 jia3 jia4 jia4 jia4 jia4 jia4 jian1 jian1 jian1 jian1 jian1 jian1 jian1 jian1 jian1 jian1 jian1 jian1 jian3 jian3 jian3 jian3 jian3 jian3 jian3 jian3 jian3 jian3 jian3 jian4 kan3 jian4 jian4 jian4 jian4 jian4 jian4 jian4 jian4 jian4 jian4 jian4 jian4 jian4 jian4 jian4 jiang1 jiang1 jiang1 jiang1 jiang1 jiang1 jiang3 jiang3 jiang3 jiang3 jiang4 jiang4 jiang4 jiao1 jiao1 jiao1 jiao1 jiao1 jiao1 jiao1 jiao1 jiao1 jiao1 jue2 jiao3 jiao3 jiao3 jiao3 jiao3 jiao3 jiao3 jiao3 jiao3 jiao3 jiao3 jiao4 jiao4 jiao4 jiao4 jiao4 jiao4 jie1 jie1 jie1 jie1 jie1 jie1 jie2 jie2 jie2 ju2 jie2 jie2 jie2 jie2 jie2 jie2 jie3 jie3 jie4 ji2 jie4 jie4 jie4 jie4 jie4 jie4 jie4 jin1 jin1 jin1 jin1 jin1 jin1 jin1 jin3 jin3 jin3 jin3 jin4 jin4 jin4 jin4 jin4 jin4 jin4 jin3 jin4 jing1 jing1 jing1 jing1 jing1 jing1 jing1 jing1 jing1 jing1 jing1 jing3 jing3 jing3 jing3 jing4 jing4 jing4 jing4 jing4 jing4 jing4 jing4 jing4 jing4 jiong3 jiong3 jiu1 jiu1 jiu1 jiu3 jiu3 jiu3 jiu3 jiu3 jiu3 jiu4 jiu4 jiu4 jiu4 jiu4 jiu4 jiu4 jiu4 ju1 ju1 ju1 ju1 ju1 ju1 ju2 ju2 ju3 ju3 ju3 ju3 ju4 ju4 ju4 ju4 ju4 ju4 ju4 ju4 ju4 ju4 ju4 ju4 ju4 juan1 juan1 juan1 juan4 juan4 juan3 juan4 jue1 jue2 jue2 jue2 jue2 jue2 jue2 jue2 jue2 jue2 jun1 jun1 jun1 jun1 jun1 jun4 jun4 jun4 jun4 jun4 jun4 ka1 ka1 ka3 ge1 kai1 kai1 kai3 kai3 kai3 kan1 kan1 kan1 kan3 kan3 kan4 kang1 kang1 kang1 kang2 kang4 kang4 kang4 kao3 kao3 kao3 kao4 ke3 ke1 ke1 ke1 ke1 ke1 ke1 ke2 ke2 ke3 ke3 ke4 ke4 ke4 ke4 ken3 ken3 ken3 ken3 keng1 keng1 kong1 kong3 kong3 kong4 kou1 kou3 kou4 kou4 ku1 ku1 ku1 ku3 ku4 ku4 ku4 kua1 kua3 kua4 kua4 kua4 kuai4 kuai4 kuai4 kuai4 kuan1 kuan3 kuang1 kuang1 kuang2 kuang1 kuang4 kuang4 kuang4 kuang4 kui1 kui1 kui1 kui1 kui2 kui2 kui2 gui1 kui4 kui4 kui4 kun1 kun1 kun3 kun4 kuo4 kuo4 kuo4 kuo4 la1 la1 la3 la4 la4 la4 la lai2 lai2 lai4 lan2 lan2 lan2 lan2 lan2 lan2 lan2 lan2 lan2 lan3 lan3 lan3 lan3 lan4 lan4 lang2 lang2 lang2 lang2 lang2 lang3 lang4 lao1 lao2 lao2 lao3 lao3 lao3 lao4 lao4 lao4 lei1 le4 lei2 lei2 lei3 lei3 lei4 lei3 lei3 lei2 le1 lei4 lei4 leng2 leng2 leng3 li2 li2 li2 li2 li2 li2 li2 li2 li3 li3 li3 li3 li3 li4 li4 li4 li4 li4 li4 li4 li4 li4 li4 li4 li4 li4 li4 li4 li4 li4 li4 li4 li2 li1 lia3 lian2 lian2 lian2 lian2 lian2 lian2 lian2 lian2 lian3 lian3 lian4 lian4 lian4 lian4 liang2 liang2 liang2 liang2 liang2 liang3 liang4 liang4 liang4 liang4 liang4 liao1 liao2 liao2 liao2 liao2 liao2 liao2 lao3 le liao4 liao4 liao4 liao4 lie4 lie4 lie4 lie4 lie4 lin2 lin2 lin2 lin2 lin2 lin2 lin2 lin2 lin3 lin4 lin4 lin1 ling2 ling2 ling2 ling2 ling2 ling2 ling2 ling2 ling2 ling2 ling3 ling3 ling4 ling4 liu1 liu2 liu2 liu2 liu2 liu2 liu2 liu2 liu2 liu3 liu4 long2 long2 long2 long2 long2 long2 long3 long3 long3 lou2 lou2 lou3 lou3 lou4 lou4 lu2 lu2 lu2 lu2 lu2 lu3 lu3 lu3 lu3 lu4 lu4 lu4 lu4 lu4 lu4 lu4 lu4 lu4 lu4 lu4 lv2 lv3 lv3 lv3 lv3 lv3 lv3 lv3 lv4 lv4 lv4 lv4 lv4 lv4 luan2 luan2 luan2 luan2 luan3 luan4 lve4 lve4 lun1 lun2 lun2 lun2 lun2 lun2 lun4 luo2 luo2 luo2 luo2 luo2 luo2 luo2 luo3 luo4 luo4 luo4 luo4 ma1 ma2 ma3 ma3 ma3 ma3 ma4 ma ma mai2 mai3 mai4 mai4 mai4 mai4 man2 man2 man2 man3 man4 man4 man4 man4 man2 mang2 mang2 mang2 mang2 mang2 mang3 mao1 mao2 mao2 mao2 mao2 mao3 mao3 mao4 mao4 mao4 mao4 mao4 me mei2 mei2 mei2 mei2 mei2 mei2 mei2 mei2 mei2 mei3 mei3 mei3 mei4 mei4 mei4 mei4 men2 men4 men meng2 meng2 meng2 meng2 meng3 meng3 meng4 meng4 mi1 mi2 mi2 mi2 mi2 mi2 mi2 mi3 mi4 mi4 mi4 mi4 mi4 mi4 mian2 mian2 mian2 mian3 mian3 mian3 mian3 mian3 mian4 miao2 miao2 miao2 miao3 miao3 miao3 miao4 miao4 mie4 mie4 min2 min3 min3 min3 min3 min3 ming2 ming2 ming2 ming2 ming2 ming4 miu4 mo1 mo2 mo2 mo2 mo2 mo2 mo2 mo2 mo3 mo4 mo4 mo4 mo4 mo4 mo4 mo4 mo4 mou2 mou2 mou3 mu3 mu3 mu3 mu3 mu3 mu4 mu4 mu4 mu4 mu4 mu4 mu4 mu4 mu4 mu4 na2 na3 na4 na4 na4 na4 na4 nai3 nai3 nai3 nai4 nai4 nan2 nan2 nan2 nang2 nao2 nao3 nao3 nao4 nao4 ne nei3 nei4 nen4 neng2 ni1 ni2 ni2 ni2 ni2 ni3 ni3 ni4 ni4 ni4 ni4 nian1 nian1 nian2 nian3 nian3 nian3 nian4 niang2 niang4 niao3 niao4 nie1 nie4 nie4 nie4 nie4 nie4 nie4 nin2 ning2 ning2 ning2 ning2 ning2 ning4 niu2 niu3 niu3 niu3 nong2 nong2 nong2 nong4 nu2 nu3 nu4 nv3 nuan3 nve4 nve4 nuo2 nuo4 nuo4 nuo4 o2 ou1 ou1 ou1 ou3 ou3 ou3 ou1 pa1 pa1 pa2 pa4 pa4 pa2 pai1 pai2 pai2 pai2 pai4 pai4 pan1 pan1 pan2 pan2 pan4 pan4 pan4 pan4 pang1 pang2 pang2 pang3 pang4 pao1 pao2 pao2 pao4 pao2 pao3 pao4 pei1 pei1 pei2 pei2 pei2 pei2 pei4 pei4 pei4 pen1 pen2 peng1 peng1 peng1 peng1 peng2 peng2 peng2 peng2 peng2 peng2 peng2 peng2 peng3 peng4 pi1 pi1 pi1 pi1 pi1 pi1 pi2 pi2 pi2 pi2 pi2 pi2 pi3 pi3 pi4 pi4 pi4 pian1 pian1 pian4 pian4 piao1 piao1 piao2 piao4 pie1 pie1 pin1 pin2 pin2 pin3 pin4 ping1 ping2 ping2 ping2 ping2 ping2 ping2 ping2 ping2 po1 po1 po3 po2 po4 po4 po4 po4 pou1 pu1 pu4 pu1 pu2 pu2 pu2 pu2 pu3 pu3 pu3 pu3 pu3 pu3 pu4 pu4 qi1 qi1 qi1 qi1 qi1 qi1 qi1 qi1 qi1 qi1 qi2 qi2 qi2 qi2 qi2 qi2 qi2 qi2 qi2 qi2 qi2 qi2 qi3 qi3 qi3 qi3 qi3 qi4 qi4 qi4 qi4 qi4 qi4 qi4 qi4 qi4 qia1 qia4 qia4 qian1 qian1 qian1 qian1 qian1 qian1 qian1 qian1 qian1 qian2 qian2 qian2 qian2 qian2 qian2 qian3 qian3 qian3 qian4 qian4 qian4 qian4 qiang1 qiang1 qiang1 qiang1 qiang2 qiang2 qiang2 qiang3 qiao1 qiao1 qiao1 qiao1 qiao2 qiao2 qiao2 qiao2 qiao3 qiao4 qiao4 qiao4 qiao4 qiao4 qiao4 qie4 jia1 qie3 qie4 qie4 qin1 qin1 qin1 qin2 qin2 qin2 qin2 qin2 qin2 qin3 qin4 qing1 qing1 qing1 qing1 qing1 qing1 qing2 qing2 qing2 qing2 qing3 qing3 qing4 qiong2 qiong2 qiu1 qiu1 qiu1 qiu2 qiu2 qiu2 qiu2 qiu2 qu1 qu1 qu1 qu1 qu1 qu1 qu1 qu2 qu3 qu3 qu3 qu4 qu4 quan1 quan2 quan2 quan2 quan2 quan2 quan2 quan2 quan3 quan4 quan4 que1 que1 que2 que4 que4 que4 que4 que4 qun2 qun2 ran2 ran2 ran3 ran3 rang2 rang3 rang3 rang3 rang4 rao2 rao3 rao4 re3 re4 ren2 ren2 ren2 ren3 ren4 ren4 ren4 ren4 ren4 ren4 reng1 reng2 ri4 rong2 rong1 rong2 rong2 rong2 rong2 rong2 rong2 rong2 rong3 rou2 rou2 rou4 ru2 ru2 ru2 ru2 ru2 ru3 ru3 ru3 ru4 ru4 ruan3 ruan3 rui3 rui4 rui4 run4 run4 ruo4 ruo4 sa1 sa3 sa4 sai1 sai1 sai1 sai4 san1 san1 san3 san4 sang1 sang3 sang4 sao1 sao1 sao3 sao3 se4 se4 se4 sen1 seng1 sha1 sha1 sha1 sha1 sha1 sha1 sha3 sha2 sha1 shai1 shai4 shan1 shan1 shan1 shan1 shan1 shan1 shan1 shan3 shan3 shan4 shan4 shan4 shan4 shan4 shan4 shan4 shang1 shang1 shang1 shang3 shang3 shang4 shang4 shang shao1 shao1 shao1 shao1 shao2 shao2 shao2 shao3 shao4 shao4 shao4 she1 she1 she2 she2 she3 she4 she4 she4 she4 she4 she4 she4 shen1 shen1 shen1 shen1 shen1 shen1 shen1 shen1 shen2 shen3 shen3 shen3 shen4 shen4 shen4 shen4 sheng1 sheng1 sheng1 sheng1 sheng1 sheng2 sheng3 sheng4 sheng4 sheng4 sheng4 shi1 shi1 shi1 shi1 shi1 shi1 shi1 shi1 shi2 shi2 shi2 shi2 shen2 shi2 shi2 shi2 shi2 shi3 shi3 shi3 shi3 shi3 shi3 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shi4 shou1 shou3 shou3 shou3 shou4 shou4 shou4 shou4 shou4 shou4 shu1 shu1 shu1 shu1 shu1 shu1 shu1 shu1 shu1 shu1 shu1 shu2 shu2 shu2 shu3 shu3 shu3 shu3 shu3 shu3 shu3 shu3 shu4 shu4 shu4 shu4 shu4 shu4 shu4 shu4 shu4 shu4 shu4 shua1 shua3 shuai1 shuai1 shuai3 shuai4 shuan1 shuan1 shuang1 shuang1 shuang3 shui2 shui3 shui4 shui4 shun3 shun4 shun4 shun4 shuo1 shuo4 shuo4 shuo4 si1 si1 si1 si1 si1 si1 si1 si3 si4 si4 si4 si4 ci4 shi4 si4 si4 song1 song3 song3 song4 song4 song4 song4 song4 sou1 sou1 sou3 sou4 su1 su1 su2 su4 su4 su4 su4 su4 su4 su4 su4 su4 suan1 suan4 suan4 sui1 sui2 sui2 sui2 sui3 sui4 sui4 sui4 sui4 sui4 sui4 sun1 sun3 sun3 suo1 suo1 suo1 suo1 suo3 suo3 suo3 suo3 ta1 ta1 ta1 ta1 ta3 ta3 ta4 ta4 ta4 tai1 tai2 tai2 tai2 tai4 tai4 tai4 tai4 tai4 tan1 tan1 tan1 tan1 tan1 tan2 tan2 tan2 tan2 tan2 tan2 tan3 tan3 tan3 tan4 tan4 tan4 tan4 tang1 tang2 tang2 tang2 tang2 tang2 tang2 tang2 tang3 tang3 tang3 tang4 tang4 tao1 tao1 tao1 tao1 tao2 tao2 tao2 tao2 tao2 tao3 tao4 te4 teng2 teng2 teng2 teng2 ti1 ti1 ti1 ti1 ti2 ti2 ti2 ti2 ti3 ti4 ti4 ti4 ti4 ti4 ti4 tian1 tian1 tian2 tian2 tian2 tian2 tian3 tian3 tiao1 tiao2 tiao2 tiao4 tiao4 tie1 tie3 tie1 ting1 ting1 ting1 ting1 ting2 ting2 ting2 ting2 ting3 ting3 tong1 tong2 tong2 tong2 tong2 tong2 tong2 tong2 tong3 tong3 tong3 tong3 tong4 tou1 tou2 tou2 tou4 tu1 tu1 tu1 tu2 tu2 tu2 tu2 tu2 tu3 tu3 tu4 tuan1 tuan2 tui1 tui2 tui3 tui4 tui4 tui4 tun1 tun2 tun2 tuo1 tuo1 tuo1 tuo2 tuo2 tuo2 tuo2 tuo3 tuo3 tuo4 tuo4 wa1 wa wa1 wa1 wa2 wa3 wa4 wai1 wai4 wan1 wan1 wan1 wan2 wan2 wan2 wan2 wan2 wan3 wan3 wan3 wan3 wan3 wan3 wan3 wan4 wan4 wang1 wang2 wang2 wang3 wang3 wang3 wang4 wang4 wang4 wang4 wei1 wei1 wei1 wei1 wei2 wei2 wei2 wei2 wei2 wei2 wei4 wei2 wei2 wei3 wei1 wei3 wei3 wei3 wei3 wei3 wei4 wei4 wei4 wei4 wei4 wei4 wei4 wei4 wei4 wei4 wei4 wei4 wei4 wen1 wen1 wen2 wen2 wen2 wen2 wen3 wen3 wen3 wen4 weng1 weng1 weng4 wo1 wo1 wo1 wo1 wo3 wo4 wo4 wo4 wo4 wu1 wu1 wu1 wu1 wu1 wu1 wu1 wu2 wu2 wu2 wu2 wu2 wu2 wu3 wu3 wu3 wu3 wu3 wu3 wu3 wu4 wu4 wu4 wu4 wu4 wu4 wu4 wu4 wu4 xi1 xi1 xi1 xi1 xi1 xi4 xi1 xi1 xi1 xi1 xi1 xi1 xi1 xi1 xi1 xi1 xi1 xi1 xi1 xi1 xi1 xi1 xi1 xi2 xi2 xi2 xi2 xi2 xi3 xi3 xi3 xi4 xi4 xi4 xi4 xia1 xia1 xia2 xia2 xia2 xia2 xia2 xia2 xia2 xia4 sha4 xia4 xia4 xian1 xian1 xian1 xian1 xian1 xian1 xian2 xian2 xian2 xian2 xian2 xian2 xian2 xian2 xian3 xian3 xian4 xian4 xian4 xian4 xian4 xian4 xian4 xian4 xian4 xian4 xiang1 xiang1 xiang1 xiang1 xiang1 xiang1 xiang1 xiang1 xiang2 xiang2 xiang2 xiang3 xiang3 xiang3 xiang4 xiang4 xiang4 xiang4 xiang4 xiang4 xiao1 xiao1 xiao1 xue1 xiao1 xiao1 xiao1 xiao1 xiao1 xiao2 xiao3 xiao3 xiao4 xiao4 xiao4 xiao4 xiao4 xiao4 xie1 xie1 xie1 xie1 xie2 xie2 xie2 xie2 xie2 xie2 xie2 xie2 xie3 xie4 xie4 xie4 xie4 xie4 xie4 xie4 xie4 xin1 xin1 xin1 xin1 xin1 xin1 xin1 xin1 xin4 xin4 xing1 xing1 xing1 xing1 xing1 xing2 xing2 xing2 xing2 xing2 xing3 xing4 xing4 xing4 xing4 xiong1 xiong1 xiong1 xiong1 xiong1 xiong2 xiong2 xiu1 xiu1 xiu1 xiu3 xiu4 xiu4 xiu4 xiu4 xiu4 xu1 xu1 xu1 xu1 xu1 xu1 xu2 xu3 xu4 xu4 xu4 xu4 xu4 chu4 xu4 xu4 xu4 xu4 xu4 xuan1 xuan1 xuan1 xuan2 xuan2 xuan2 xuan3 xuan3 xuan4 xuan4 xue1 xue1 xue2 xue2 xue3 xue4 xun1 xun1 xun2 xun2 xun2 xun2 xun4 xun2 xun4 xun4 xun4 xun4 xun4 xun4 ya1 ya1 ya1 ya1 ya ya1 ya2 ya2 ya2 ya2 ya2 ya2 ya3 ya3 ya4 ya4 yan1 yan4 yan1 yan1 yan1 yan2 yan2 yan2 yan2 yan2 yan2 yan2 yan2 yan2 yan2 yan2 yan3 yan3 yan3 yan3 yan3 yan4 yan4 yan4 yan4 yan4 yan4 yan4 yan4 yan4 yan4 yan4 yan4 yang1 yang1 yang1 yang1 yang2 yang2 yang2 yang2 yang2 yang2 yang2 yang3 yang3 yang3 yang3 yang4 yang4 yao1 yao1 yao1 yao2 yao2 yao2 yao2 yao2 yao2 yao2 yao3 yao3 yao4 yao4 yao4 ye1 ye1 ye2 ye2 ye3 ye3 ye3 ye4 ye1 ye4 ye4 ye4 ye4 ye4 ye4 yi1 yi1 yi1 yi1 yi1 yi1 yi1 yi1 yi2 yi2 yi2 yi2 yi2 yi2 yi2 yi2 yi2 yi2 yi2 yi3 yi3 yi3 yi3 yi3 yi3 yi3 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yi4 yin1 yin1 yin1 yin1 yin1 yin1 yin1 yin2 yin2 yin2 yin2 yin3 yin3 yin3 yin3 yin4 ying1 ying1 ying1 ying1 ying1 ying1 ying2 ying2 ying2 ying2 ying2 ying2 ying2 ying2 ying3 ying3 ying4 ying4 yo1 yong1 yong1 yong1 yong1 yong1 yong1 yong3 yong3 yong3 yong3 yong3 yong3 yong3 yong3 yong4 you1 you1 you1 you1 you2 you2 you2 you2 you2 you2 you2 you3 you3 you3 you4 you4 you4 you4 you4 you4 yu1 yu1 yu2 yu2 yu2 yu2 yu2 yu2 yu2 yu2 yu2 yu2 yu2 yu2 yu2 yu2 yu3 yu2 yu3 yu3 yu3 yu3 yu3 yu3 yu3 yu4 yu4 yu4 yu4 xu1 yu4 yu4 yu4 yu4 yu4 yu4 yu4 yu4 yu4 yu4 yu4 yu4 yu4 yu4 yu4 yuan1 yuan1 yuan1 yuan2 yuan2 yuan2 yuan2 yuan2 yuan2 yuan2 yuan2 yuan2 yuan2 yuan2 yuan2 yuan3 yuan4 yuan4 yuan4 yuan4 yue1 yue1 yue4 yue4 yao4 yue4 yue4 yue4 yue4 yue4 yun2 yun2 yun2 yun2 yun3 yun3 yun4 yun4 yun4 yun1 yun4 yun4 za1 za2 za2 zai1 zai1 zai1 zai3 zai4 zai4 zai4 zan2 zan3 zan4 zan4 zang1 zang4 zang4 zao1 zao1 zao2 zao3 zao3 zao3 zao3 zao3 zao4 zao4 zao4 zao4 zao4 zao4 ze2 ze2 ze2 ze2 zei2 zen3 zeng1 zeng1 ceng2 zeng4 zha1 zha1 zha1 zha2 ya4 zha2 zha2 zha3 zha4 zha4 za3 zha4 zha4 zha4 zhai1 zhai1 zhai2 zhai3 zhai4 zhai4 zhan1 zhan1 zhan1 zhan1 zhan1 zhan3 zhan3 nian3 zhan3 zhan3 zhan4 zhan4 zhan4 zhan4 zhan4 zhan4 zhan4 zhang1 zhang1 zhang1 zhang1 zhang1 zhang3 zhang3 zhang4 zhang4 zhang4 zhang4 zhang4 zhang4 zhang4 zhang4 zhao1 zhao1 zhao3 zhao3 zhao4 zhao4 zhao4 zhao4 zhao4 zhao4 zhe1 zhe2 zhe2 zhe2 zhe2 zhe3 zhe3 zhe4 zhe4 zhe4 zhen1 zhen1 zhen1 zhen1 zhen1 zhen1 zhen1 zhen1 zhen1 zhen3 zhen3 zhen3 zhen4 zhen4 zhen4 zhen4 zheng1 zheng1 zheng1 zheng1 zheng1 zheng1 zheng1 zheng3 zheng3 zheng4 zheng4 zhen1 zheng4 zheng4 zheng4 zhi1 zhi1 zhi1 zhi1 zhi1 zhi1 zhi1 zhi1 zhi1 zhi1 zhi1 zhi2 zhi2 zhi2 zhi2 zhi2 zhi2 zhi2 zhi3 zhi3 zhi3 zhi3 zhi3 zhi3 zhi3 zhi4 zhi4 zhi4 zhi4 zhi4 zhi4 zhi4 zhi4 zhi4 zhi4 zhi4 zhi4 zhi4 zhi4 zhi4 zhi4 zhi4 zhi4 zhong1 zhong1 zhong1 zhong1 zhong1 zhong1 zhong3 zhong3 zhong4 zhong4 zhong4 zhou1 zhou1 zhou1 zhou1 zhou1 zhou1 zhou2 zhou3 zhou3 zhou4 zhou4 zhou4 zhou4 zhou4 zhu1 zhu1 zhu1 zhu1 zhu1 zhu1 zhu1 zhu2 zhu2 zhu2 zhu3 zhu3 zhu3 zhu3 zhu3 zhu4 zhu4 zhu4 zhu4 zhu4 zhu4 zhu4 zhu4 zhu4 zhu4 zhu4 zhua1 zhao3 zhuai1 zhuan1 zhuan1 zhuan3 zhuan4 zhuan4 zhuan4 zhuang1 zhuang1 zhuang1 zhuang1 zhuang4 zhuang4 zhuang4 chui2 zhui1 zhui1 zhui4 zhui4 zhui4 zhun1 zhun3 zhuo1 zhuo1 zhuo2 zhuo1 zuo2 zhuo2 zhuo2 zhuo2 zhe zhuo2 zhuo2 zi1 zi1 zi1 zi1 zi1 zi1 zi1 zi3 zai3 zi3 zi3 zi zi4 zi4 zi4 zong1 zong1 zong1 zong1 zong1 zong3 zong4 zou1 zou3 zou4 zou4 zu1 zu2 zu2 zu2 zu3 zu3 zu3 zu3 zuan1 zuan3 zui3 zui4 zui4 zui4 zun1 zun1 zuo2 zuo3 zuo3 zha4 zuo4 zuo4 zuo4 zuo4 chu4 ji1 wu4 gai4 nian4 sa4 pi1 gen4 cheng2 ge2 nao1 e4 gun3 yu2 pie3 bi3 tuo1 yao1 yao2 zhi1 di1 xin4 yin4 kui2 yu4 gao1 tao2 zhu3 ji2 nai4 mie1 ji1 qi2 mi3 bei4 se4 gu3 ze4 she4 cuo4 yan3 jue2 si1 ye4 yan4 fang1 po3 gui3 kui4 bian3 ze2 gua4 you3 dao1 yi4 wen3 jing3 ku1 gui4 kai3 la2 ji1 shan4 wan1 kuai3 piao1 jue2 qiao1 huo1 yi4 jiong1 wang3 ren2 ding1 zhang3 le4 sa1 ge1 mu4 ren4 yu3 pi3 ya2 wa3 wu3 chang1 cang1 kang4 zhu4 ning4 ka3 you1 yi4 gou1 tong2 tuo2 ni4 ga1 ji2 er4 you4 kua3 kan3 zhu1 yi4 tiao1 chai2 jiao3 nong2 mou2 chou2 yan3 li4 qiu2 li3 yu3 ping1 yong3 qi2 feng4 qian4 ruo4 pai2 zhuo1 shu1 luo3 wo1 bi3 ti4 guan1 kong1 ju4 fen4 yan3 xie2 ji4 wei1 zong3 lou2 tang3 bin1 nuo2 chi4 xi1 jing3 jian4 jiao1 jiu4 tong2 xuan1 dan1 tong2 tun3 she2 qian1 zu3 yue4 cuan1 di2 xi1 xun4 hong2 guo2 chan3 kui2 bao1 pu2 hong1 fu2 fu2 su4 si4 tou2 yan3 bo2 gun3 mao4 xie4 luan2 pou2 bing3 ying2 luo3 lei2 bing1 hu4 lie4 xian3 song1 mi4 zhong3 ming2 yan2 jie2 hong4 shan4 ou1 ju4 ne4 gu3 he1 di3 zhao4 qu1 yi2 kuang1 lei3 gua4 ji2 hui1 shen1 gou4 quan2 zheng4 hun4 xu3 qiao4 gao4 kuang2 ei2 zou1 zhuo2 wei3 yu2 shen3 chan3 sui4 chen2 jian4 xue4 ye4 e4 yu4 xuan1 an1 di4 zi1 pian2 mo2 dang3 su4 shi4 mi4 zhe2 jian3 zen4 qiao2 jue2 yan4 zhan1 chen4 jie2 jin3 fu4 wu4 qian1 jing3 ban3 dian4 zuo4 bei1 xing2 gai1 zhi4 nie4 zou1 chui2 pi2 wei1 huang2 kui2 xi2 han2 qiong2 kuang4 mang2 wu1 fang1 bing3 pi1 bei4 ye4 di3 tai2 jia2 zhi4 zhu1 kuai4 qie4 huan2 yun4 li4 ying3 gao4 xi1 fu2 pi2 tan2 yan3 juan4 yan1 yin2 zhang1 po2 shan4 zou1 ling2 feng1 chu2 huan4 mai4 qu2 shao4 he2 ge3 meng3 xu4 xie2 sou3 xie4 jue2 yin3 qian3 dang4 chang4 si1 bian4 ben3 qiu2 ben4 e4 fa2 shu2 ji1 yong1 he4 wei2 wu1 ge1 zhen4 kuang4 pi3 yi2 li4 qi2 ban3 gan1 long3 dian4 lu2 che4 chi2 tuo2 ni2 mu3 ao4 ya1 die2 dong4 kai3 shan1 shang3 nao3 gai1 yin2 cheng2 shi2 guo1 xun1 lie4 yuan4 zhi2 an3 yi4 pi2 nian4 peng2 tu4 sao4 dai4 ku1 die2 yin1 leng2 hou4 ge2 yuan2 man4 yong1 liang2 chi2 xin1 pi2 yi4 cao3 jiao1 nai3 du4 qian1 ji1 wan2 qiong1 qi3 xiang1 fu2 yan2 yun2 fei4 ji4 li4 e4 ju4 pi2 zhi3 rui4 xian4 chang2 cong1 qin2 wu4 qian4 qi2 shan1 bian4 zhu4 kou1 yi3 mo4 gan1 pie3 long2 ba2 mu4 ju1 ran3 qing3 chi2 fu2 ling2 niao3 yin4 mao2 ying2 qiong2 min2 shao2 qian4 ti2 rao2 bi4 ci2 ju3 tong2 hui2 zhu1 ting2 qiao2 fu2 ren3 xing4 quan2 hui4 xun2 ming2 ji4 jiao1 chong1 jiang1 luo4 xing2 xun2 gen4 jin4 mai3 sun1 hong2 zhou4 kan3 bi2 shi2 wo1 you3 e2 mei2 you2 li4 tu2 xian1 fu2 sui1 you2 di2 shen1 guan3 lang4 ying1 chun2 jing1 qi2 xi1 song1 jin3 nai4 qi1 ba2 shu1 chang1 tie1 yu2 huan2 bi4 fu2 tu2 dan4 cui4 yan1 ju1 dang4 jian1 wan3 ying2 gu1 han4 qia1 feng1 ren4 xiang1 wei1 chan3 kai3 qi4 kui4 xi3 e4 bao3 pa1 ting2 lou2 pai4 xuan1 jia1 zhen1 shi1 ru4 mo4 en1 bei4 weng3 hao1 ji2 li2 bang4 jian1 shuo4 lang4 ying2 yu4 su4 meng2 dou1 xi3 lian3 cu4 lin4 qu2 kou4 xu liao3 hui4 xun4 jue2 rui2 zui4 ji2 meng2 fan1 qi2 hong2 xie4 hong1 wei1 yi4 weng4 sou3 bi4 hao1 tai2 ru2 xun1 xian3 gao3 li2 huo4 qu2 heng2 fan2 nie4 mi2 gong3 yi4 kuang3 lian2 da1 yi4 xi1 zang4 pao2 you2 liao4 ga4 gan1 shou3 men2 tuan2 chen1 fu3 pan4 ao3 jie2 jiao3 za1 yi4 lv3 jun4 tian4 ye2 ai2 na4 ji3 guai1 bai3 ju1 pou2 lie4 qian2 guan4 die2 zha1 ya4 qin4 yu2 an3 xuan1 bing3 kui2 yuan4 shu1 en4 chuai1 jian1 shuo4 zhan3 nuo4 sang3 luo4 ying1 zhi2 han4 zhe2 xie2 lu1 zun3 cuan1 gan3 huan4 pi3 xing3 zhuo2 huo1 zuan4 nang3 yi4 te4 dai4 shi4 bu3 chi4 ji1 kou4 dao1 le4 zha1 ya1 yao1 fu1 wu3 yi4 dai1 li4 e4 bi3 bei guo1 qin4 yin3 za1 ka1 ga1 gu1 ling4 dong1 ning2 duo1 nao2 you1 si1 kuang1 ji1 shen3 hui1 da2 lie3 yi2 xiao1 bi4 ci1 guang1 hui4 xiu1 yi1 pai4 kuai4 duo3 ji4 mie1 mi1 zha4 nong2 gen2 mou1 ma4 chi1 lao2 geng3 wu2 zha1 suo3 zao4 xi1 zuo4 ji1 feng3 ze2 nuo4 miao1 lin2 zhuan4 zhao1 tao2 hu1 cui4 sha4 yo1 dan4 bo1 ding4 lang1 li4 shua1 chuai4 die2 da1 nan2 li2 kui2 jie1 yong2 kui4 jiu1 sou1 yin1 chi4 jie1 lou2 ku4 o1 hui4 qin2 ao2 su4 du1 ke1 nie4 he1 chen1 suo ge2 a2 n2 hao2 die1 ai1 ai4 suo1 hai1 tong1 chi1 pei4 lei cao2 piao4 qi1 ying1 beng1 sou3 di2 mi4 peng1 jue1 liao2 pu1 chuai4 jiao4 o1 qin2 lu1 ceng1 deng1 hao1 jin4 jue2 yi1 sai1 pi1 ru2 ca1 huo4 nang1 wei2 jian3 nan1 lun2 hu2 ling2 you4 yu3 qing1 yu3 huan2 wei2 zhi4 pei4 tang3 chou2 ze2 guo2 wei2 wo4 man4 zhang4 fu2 fan1 ji2 qi3 qian1 qi2 qu1 ya2 xian4 ao4 cen2 lan2 ba1 hu4 ke3 dong1 jia3 xiu4 dai4 gou3 mao3 min2 yi4 dong4 jiao4 xun2 zheng1 lao2 lai2 song1 yan1 gu4 xiao2 guo1 kong1 jue2 rong2 yao3 wai3 zai3 wei2 yu2 cuo2 lou3 zi1 mei2 sheng4 song1 ji3 zhang4 lin2 deng4 bin1 yi2 dian1 chi4 pang2 cu2 xun4 yang2 hou4 lai2 xi3 chang2 huang2 yao2 zheng1 jiao3 qu2 shan1 quan3 qiu2 an4 guang3 ma4 niu3 yun3 xia2 pao2 fei4 rong2 kuai4 shou4 sun1 bi4 juan4 li4 yu2 xian3 yin2 suan1 yi1 guo3 luo2 ni2 she1 cu4 mi2 hu2 cha2 wei3 wei4 mei2 nao2 zhang1 jing4 jue2 liao2 xie4 xun1 huan1 chuan3 huo3 sun1 yin2 zhi3 shi2 tang2 tun2 xi4 ren4 yu4 chi4 yi2 xiang3 bo1 yu2 hun2 cha1 sou1 mo2 xiu1 jin3 san3 zhuan4 nang2 pi3 wu3 gui3 pao2 xiu1 xiang2 tuo3 an1 yu3 bi4 geng1 ao2 jin3 chan2 xie4 lin3 ying1 xin1 dao1 cun3 chan4 wu3 zhi4 ou4 chong1 wu3 kai4 chang4 chuang4 song1 bian4 niu3 hu4 chu4 peng1 da2 yang4 zuo4 ni2 fu2 chao1 yi4 yi2 tong4 yan1 ce4 kai3 xun2 ke4 yun4 bei4 song3 qian1 kui1 kun3 yi4 ti4 quan1 qie4 xing4 fei3 chang3 wang3 chou2 hu1 cui4 yun4 kui4 e4 leng4 zhui4 qiao3 bi4 su4 qian4 yong1 jing3 qiao2 chong1 chu4 lin3 meng3 tian3 hui1 shuan1 yan2 wei2 hong2 min3 kang1 ta4 lv2 kun3 jiu1 lang2 yu4 chang1 xi4 wen2 hun1 e4 qu4 que4 he2 tian2 que1 han3 qiang2 pan2 qiang1 shui3 qi4 si4 cha4 feng1 yuan2 mu4 mian3 dun4 mi4 gu3 bian4 wen4 hang4 wei2 le4 gan1 shu4 long2 lu2 yang1 si4 tuo2 ling2 mao3 luo4 xuan4 pan4 tuo2 hong2 min3 jing1 huan2 wei3 lie4 jia1 zhen1 yin1 hui2 zhu1 ji4 xu4 hui4 tao2 xun2 jiang4 liu2 hu3 xun2 ru4 su4 wu2 lai2 wei2 zhuo2 juan1 cen2 bang1 xi1 mei3 huan4 zhu3 qi2 xi1 song1 du2 zhuo1 pi4 mian3 gan4 fei2 cong2 shen3 guan4 lu4 shuan4 xie4 yan1 mian3 jiao3 sou1 huang2 xu4 pen2 jian1 xuan4 wo4 mei2 yan4 qin2 ke4 she4 mang3 ying2 pu3 li4 ru4 ta1 hun4 bi4 xiu4 fu3 tang2 pang1 ming2 huang2 ying2 xiao1 lan3 cao2 hu1 luo4 huan4 lian4 zhu1 yi1 lu4 xuan2 gan3 shu4 si1 shan1 shao4 tong2 chan2 lai4 sui1 li3 dan4 chan2 lian2 ru2 pu2 bi4 hao2 zhuo2 han4 xie4 ying2 yue4 fen4 hao4 ba4 mian2 gui3 dang4 mi4 you4 chen2 ning2 qian1 qian1 wu4 liao2 qian1 huan2 jian3 jian3 chuo4 ya4 wu4 jiong3 ze2 yi2 er3 jia1 jing4 dai4 hou4 pang2 bu1 li3 qiu2 xiao1 ti4 qun1 kui2 wei1 huan4 lu4 chuan2 huang2 qiu2 xia2 ao2 gou4 ta4 liu2 xian1 lin2 ju4 xie4 miao3 sui4 la1 ji4 hui4 tuan4 zhi4 kao1 zhi3 ji1 e1 can4 xi3 ju4 chan4 jing4 nu3 mi3 fu2 bi4 yu4 che4 shuo4 fei1 yan2 wu3 yu4 bi3 jin4 zi3 gui1 niu1 yu2 si4 da2 zhou2 shan1 qie4 ya4 rao2 shu1 luan2 jiao1 pin1 cha4 li3 ping1 wa1 xian2 suo1 di4 wei3 e1 jing4 biao3 jie2 chang1 bi4 chan2 nu3 ao3 yuan4 ting2 wu4 gou4 mo2 pi4 ai4 pin2 chi1 li2 yan1 qiang2 piao2 chang2 lei2 zhang1 xi1 shan4 bi4 niao3 ma1 shuang1 ga3 ga2 fu2 nu2 zi1 jie2 jue2 bao1 zang3 si4 fu4 zou1 yi4 nu2 dai4 xiao1 hua2 pian2 li2 qi2 ke4 zhui1 can1 zhi4 wu4 ao4 liu2 shan4 biao1 cong1 chan3 ji4 xiang1 si1 yu1 zhou4 ge1 wan2 kuang4 yun2 pi1 shu1 gan4 xie4 fu2 zhou4 fu2 chu4 dai4 ku4 hang2 jiang4 geng3 xiao1 ti2 ling2 qi3 fei1 shang4 gun3 duo3 shou4 liu3 quan3 wan3 zi1 ke4 xiang1 ti2 miao3 hui4 si1 bian4 gou1 zhui4 min2 jin4 zhen3 ru4 gao3 li2 yi4 jian1 bin1 piao1 man4 lei2 mou2 sao1 xie2 liao2 zeng1 jiang1 qian3 qiao1 huan2 zuan3 yao1 ji1 chuan1 zai1 yong1 ding1 ji1 wei3 bin1 wen2 jue2 ke1 long2 dian4 dai4 po4 min2 jia1 er3 gong3 xu1 ya2 hang2 yao2 luo4 xi3 hui1 lian3 qi2 ying1 qi2 hu3 kun1 yan3 cong2 wan3 chen1 ju1 mao4 yu2 yuan4 xia2 nao3 ai4 tang2 jin3 huang2 ying1 cui3 cong1 xuan2 zhang1 pu2 can4 qu2 lu4 bi4 zan4 wen4 wei3 yun4 tao1 wu4 biao1 qi3 cha1 ma4 li4 pi2 miao3 yao3 rui4 jian3 chu3 cheng2 cong1 xiao1 fang1 pa2 zhu4 nai4 zhi4 zhe4 long2 jiu4 ping2 lu2 xia2 xiao1 you4 zhi3 tuo4 zhi1 ling2 gou3 di3 li4 duo4 cheng1 kao3 lao3 ya1 rao2 zhi4 zhen1 guang1 qi1 ting3 gua1 jiu4 hua4 heng2 gui4 jie2 luan2 juan4 an1 xu3 fan4 gu4 fu2 jue2 zi3 suo1 ling2 chu3 fen2 du2 qian4 zhao4 luo2 chui2 liang2 guo3 jian4 di4 ju1 zou4 shen4 nan2 zha1 lian4 lan3 ji2 pin3 ju3 qiu1 duan4 chui2 chen4 lv2 cha2 ju3 xuan4 mei2 ying2 zhen1 fei3 ta4 sun3 xie4 gao1 cui1 gao3 shuo4 bin1 rong2 zhu1 xie4 jin3 qiang2 qi1 chu1 tang2 zhu1 hu2 gan3 yue4 qing2 tuo2 jue2 qiao2 qin2 lu3 zun1 xi1 ju2 yuan2 lei2 yan2 lin3 bo4 cha2 you2 ao2 mo4 cu2 shang1 tian3 yun3 lian4 piao3 dan1 ji2 bin4 yi4 ren4 e4 gu1 ke1 lu2 zhi3 yi4 zhen3 hu1 li4 yao2 shi4 zhi4 quan2 lu4 zhe2 nian3 wang3 chuo4 zi1 cou4 lu4 lin2 wei4 jian1 qiang1 jia2 ji3 ji2 kan1 deng3 gai4 jian3 zang1 ou1 ling2 bu4 beng4 zeng4 pi4 pu1 ga1 la2 gan4 hao4 tan2 gao3 ze4 xin1 yun2 jiong3 he2 zan3 mao3 yu4 chang3 ni4 qi2 cheng2 ye4 chao2 yan4 hui1 bu1 han2 gui3 xuan1 kui2 ai4 ming2 tun1 xun1 yao4 xi1 nang3 ben1 shi4 kuang4 yi2 zhi4 zi1 gai1 jin4 zhen4 lai4 qiu2 ji1 dan3 fu4 chan1 ji4 xi2 di2 yu2 gou4 jin4 qu4 jian4 jiang4 pin4 mao2 gu3 wu3 gu4 ji1 ju4 jian1 pian1 kao4 qie4 sa1 bai1 ge2 bai1 mao4 mu2 cui4 jian4 san1 shu1 chang3 lu pu3 qu2 pie1 dao1 xian1 chuan1 dong1 ya4 yin1 ke4 yun1 pu1 chi4 jiao3 du2 die2 you3 yuan2 guo2 yue4 wo4 rong2 huang1 jing3 ruan3 tai4 gong1 zhun1 na4 yao2 qian3 long2 dong4 ka3 lu2 jia3 shen4 zhou4 zuo4 gua1 zhen1 qu2 zhi1 jing4 guang1 dong4 yan1 kuai4 sa4 hai3 pian2 zhen4 mi3 tun2 luo2 cuo3 pao1 wan3 niao4 jing1 yan1 fei2 yu2 zong1 ding4 jian4 cou4 nan3 mian3 wa4 e4 shu4 cheng2 ying4 ge2 lv3 bin4 teng2 zhi4 chuai4 gu3 meng2 sao1 shan1 lian2 lin4 yu2 xi1 yi1 sha4 xin1 she4 biao1 sa4 ju4 sou1 biao1 biao1 shu1 gou4 gu3 hu2 fei3 ji1 lan2 yu2 pei4 mao2 zhan1 jing1 ni3 liu2 yi3 yang2 wei3 dun4 qiang4 shi2 hu1 zhu4 xuan4 tai2 ye4 yang2 wu4 han2 men4 chao1 yan4 hu2 yu4 wei1 duan4 bao1 xuan1 bian1 tui4 liu1 man4 shang1 yun4 yi4 yu4 fan2 sui4 xian3 jue2 cuan4 biao1 dao4 xu4 xi1 li4 hu4 jiong1 hu4 fei1 shi4 si4 xian1 zhi3 qu1 hu4 fu2 zuo4 mi2 zhi1 ci2 zhen1 tiao1 qi2 chan2 xi4 zhuo2 xi3 rang2 te4 tan3 dui4 jia2 hui4 nv4 nen4 yang4 zi4 que4 qian1 min3 te4 qi4 dui4 mao4 men4 gang4 yu4 yu4 da2 xue2 miao3 ji1 gan1 dang4 huo4 che1 dun4 ya4 zhuo2 bian1 feng1 fa2 ai4 li4 long2 zha3 tong2 di3 la2 tuo2 fu2 xing2 mang2 xia2 qiao1 zhai4 dong4 nao2 ge4 wo4 qi4 dui4 bei4 ding4 chen3 du2 jie2 di4 xuan4 bian3 zhe2 gun3 sang3 qing4 qu2 dun1 deng4 jiang1 ca3 meng2 bo2 kan1 zhi3 fu2 fu3 xu1 mian3 kou1 dun3 miao3 dan1 sheng3 yuan1 yi2 sui1 zi4 chi1 mou2 lai4 jian3 di4 suo1 ya2 ni4 sui1 pi4 rui4 sou3 kui2 mao4 ke1 ming2 piao3 cheng1 kan4 lin2 gu3 ting1 bi4 quan3 tian2 fan4 zhen3 she1 wan3 tuan3 fu2 gang1 gu3 li4 yan3 pi2 lan3 li2 ji1 zeng1 he2 guan4 juan1 jin1 ga2 yi3 po1 zhao1 liao3 tu3 chuan4 shan1 men2 chai1 nv3 bu4 tai4 ju4 ban3 qian2 fang1 kang4 tou3 huo3 ba3 yu4 zheng1 gu3 ke1 po3 bu1 bo2 yue4 mu4 tan3 dian4 shuo4 shi4 xuan4 ta1 bi4 ni2 pi1 duo2 kao4 lao3 er3 you3 cheng2 jia2 nao2 ye2 dang1 diao4 yin1 kai3 zhu1 ding4 diu1 hua2 quan2 ha1 sha1 diao4 zheng1 se4 chong4 tang1 an3 ru2 lao2 lai2 te4 keng1 zeng4 li3 gao4 e2 cuo4 lve4 liu3 kai1 jian3 lang2 qin3 ju1 a1 qiang1 nuo4 ben1 de2 ke4 kun1 gu4 huo1 pei2 juan3 tan2 zi1 qie4 kai3 si1 e4 cha1 sou1 huan2 ai1 lou4 qiang1 fei4 mei2 mo4 ge2 juan1 na2 liu2 yi4 jia1 bin1 biao1 tang1 man4 luo2 yong1 zu2 xuan4 di1 chan2 jue2 pu2 lu3 dui4 lan2 pu3 cuan1 qiang1 deng4 huo4 zhuo2 yi4 cha3 biao1 zhong1 shen3 cuo2 zhi4 bi3 zi3 mo4 shu2 lv3 ji1 fu1 lang2 ke1 ren3 zhen3 ji4 se4 nian2 fu4 rang2 gui1 jiao3 hao4 xi1 po2 die2 hu4 yong3 jiu1 yuan1 bao3 zhen4 gu1 dong1 lu2 qu2 chi1 si1 er2 zhi4 gua1 xiu1 luan2 bo2 li2 gu3 yu4 xian2 ti2 wu3 miao2 an1 bei1 chun2 hu2 e4 ci2 mei2 wu4 yao4 jian1 ying1 zhe4 liu4 liao2 jiao1 jiu4 yu4 hu4 lu4 guan4 ne4 ding1 jie1 li4 shan4 li4 you2 gan1 ke1 dan3 zha4 pao4 zhu4 xuan2 jia1 ya3 yi2 zhi4 lao2 wu4 cuo2 xian2 sha1 zhu2 fei4 gu4 wei3 yu3 yu1 dan1 la4 yi4 hou2 chai4 lou4 jia3 sao4 chi4 mo4 ban1 ji2 huang2 biao1 luo3 ying3 zhai4 long2 yin3 chou1 ban1 lai4 yi4 dian4 pi3 dian1 qu2 yi4 song3 xi1 qiong2 zhun1 bian3 yao3 tiao3 dou4 ke1 yu2 xun1 ju4 yu3 yi1 cha3 na4 ren4 jin1 mei4 pan4 dang1 jia2 ge1 ken4 lian2 cheng2 lian3 jian3 biao3 chu3 ti4 bi4 ju1 duo1 da1 bei4 bao3 lv3 bian3 lan2 chi3 zhe3 qiang3 ru2 pan4 pi3 xu1 jun1 cun1 jin1 lei3 zi3 chao4 si4 huo1 lao4 tang1 ou3 lou2 jiang3 nou4 mo4 die2 ding1 dan1 ling2 ning2 gua1 kui4 ao2 tan2 han1 qi2 hang2 jie2 he2 ying3 ke1 han4 e4 zhuan1 nie4 man1 sang3 hao4 ru2 pin2 hu1 qian2 qiu2 ji3 chai4 hui1 ge4 meng2 fu2 pi2 rui4 xian3 hao2 jie4 gong1 dou3 yin3 chi1 han1 gu1 he2 li4 you2 ran2 zha4 qiu1 ling2 cheng1 you4 qiong2 jia2 nao2 zhi4 si1 qu1 ting2 kuo4 qi2 jiao1 yang2 mou2 shen4 zhe1 shao1 wu2 li2 chu2 fu2 qiang1 qing1 qi2 xi1 yu4 fei1 guo3 guo1 yi4 pi2 tiao2 quan2 wan1 lang2 meng3 chun1 rong2 nan3 fu2 kui2 ke1 fu4 sou1 yu2 you2 lou2 qiu2 bian1 mao2 qin2 ao2 man3 mang3 ma2 yuan2 xi1 chi1 tang2 pang2 shi4 huang2 cao2 piao1 tang2 xi1 xiang4 zhong1 zhang1 shuai4 mao2 peng2 hui4 pan2 shan4 huo4 meng3 chan2 lian2 mie4 li2 du4 qu2 fou3 ying1 qing4 xia4 shi4 zhu2 yu2 ji2 du3 ji1 jian3 zhao4 zi3 hu4 qiong2 po3 da2 sheng1 ze2 gou3 li4 si4 tiao2 jia1 bian1 chi1 kou4 bi4 xian3 yan2 quan2 zheng1 yun2 shi4 gang4 pa2 shao1 xiao3 qing4 ze2 qie4 zhu4 ruo4 qian2 tuo4 bi4 dan1 kong1 yuan1 xiao1 zhen1 kui4 huang2 hou2 gou1 fei3 li4 bi4 chi2 su4 mie4 dou1 lu4 duan4 gui3 dian4 zan1 deng1 bo3 lai4 zhou4 yu2 yu2 chong1 xi4 nie4 nv4 chuan2 shan1 yi3 bi3 zhong1 ban3 fang3 ge3 lu2 zhu2 ze2 xi1 shao1 wei3 meng3 shou3 cao2 chong1 meng2 qin1 niao3 jia1 qiu2 sha1 bi4 di1 qiang3 suo1 jie2 tang1 xi1 xian1 mi3 ba1 li4 tiao4 xi1 zi1 can4 lin2 zong4 san3 hou2 zan1 ci2 xu3 rou2 qiu3 jiang4 gen3 ji4 yi4 ling2 xi1 zhu4 fei3 jian3 pian1 he2 yi4 mi4 zhi2 qi2 qi3 yao2 dao4 fu1 qu1 jiu1 ju1 lie4 zi1 zan3 nan3 zhe3 jiang1 shi4 ding1 gan1 zhou4 yi3 gu1 cu4 tuo2 xian1 ming3 zhi3 yan4 shai1 cheng2 tu2 lei4 kun1 pei1 hu2 ti2 xu3 hai3 tang2 lao2 bu2 jiao4 xi1 ju4 li3 xun1 shi3 cuo2 dun3 qiong2 xue2 cu4 bie2 bao4 ta1 jian3 fu1 qiang1 zhi2 fu1 shan1 li4 tuo2 jia1 bo3 tai2 kui3 qiao1 bi4 xian3 xian1 ji1 jiao1 liang2 ji4 chuo1 huai2 chi2 zhi4 dian3 bo2 zhi2 jian4 die2 chuai4 zhong3 ju3 duo2 cuo1 pian2 rou2 nie4 pan2 qi1 chu2 jue2 pu3 fan2 cu4 zhu2 lin4 chan2 lie4 zuan1 xie4 zhi4 diao1 mo4 xiu1 mo4 pi2 hu2 jue2 shang1 gu1 zi1 gong1 su4 zhi4 zi1 qing3 jing4 yu2 li4 wen2 ting2 ji4 pei4 fei1 sha4 yin2 ai3 xian4 mai2 chen4 ju3 bao1 tiao2 zi1 ken3 yu3 chuo4 wo4 min3 yuan2 tuo2 zhui1 sun3 juan4 ju1 luo4 qu2 chou2 qiong2 luan2 wu4 zan4 mou2 ao4 liu2 bei4 xin1 you2 fang2 ba4 ping2 nian2 lu2 su1 fu4 hou4 tai2 gui1 jie2 wei3 er2 ji4 jiao1 xiang3 xun2 geng3 li2 lian2 jian1 shi2 tiao2 gun3 sha1 huan4 ji4 qing1 ling2 zou1 fei1 kun1 chang1 gu4 ni2 nian2 diao1 shi1 zi1 fen4 die2 e4 qiu1 fu4 huang2 bian1 sao1 ao2 qi2 ta3 guan1 yao2 le4 biao4 xue3 man2 min3 yong1 gui4 shan4 zun1 li3 da2 yang1 da2 qiao2 man2 jian1 ju1 rou2 gou1 bei4 jie4 tou2 ku1 gu3 di3 hou2 ge2 ke1 bi4 lou2 qia4 kuan1 bin4 du2 mei4 ba2 yan3 liang3 xiao1 wang3 chi1 xiang3 yan4 tie4 tao1 yong1 biao1 kun1 mao2 ran2 tiao2 ji4 zi1 xiu1 quan2 jiu1 bin4 huan2 lie4 mo2 hui1 mi2 ji3 jun1 zhu3 mi2 qi2 ao2 she4 lin2 dai4 chu4 you3 xia2 yi1 qu1 du2 li2 qing2 can3 an4 fen2 you4 wu2 yan3 xi1 qiu2 han1 zha1';
  let pyMap = null;
  function pinyinMap() {
    if (!pyMap) {
      pyMap = new Map();
      const chars = Array.from(PY_CHARS), vals = PY_VALS.split(' ');
      chars.forEach((c, i) => pyMap.set(c, vals[i]));
    }
    return pyMap;
  }
  const TONE_MARKS = {
    a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', 'ü': 'ǖǘǚǜ',
  };
  function toneMark(py) {
    const m = py.match(/^([a-züv]+)([1-5])?$/i);
    if (!m) return py;
    let body = m[1].replace(/v/g, 'ü').replace(/u:/g, 'ü');
    const tone = +(m[2] || 5);
    if (tone === 5) return body;
    // mark placement: a/e first, then ou, else last vowel
    let idx = -1;
    if (body.includes('a')) idx = body.indexOf('a');
    else if (body.includes('e')) idx = body.indexOf('e');
    else if (body.includes('ou')) idx = body.indexOf('o');
    else { for (let i = body.length - 1; i >= 0; i--) if ('aeiouü'.includes(body[i])) { idx = i; break; } }
    if (idx < 0) return body;
    const marked = TONE_MARKS[body[idx]][tone - 1];
    return body.slice(0, idx) + marked + body.slice(idx + 1);
  }
  B['pinyin'] = function (root, T) {
    const sep = T.select([[' ', '空格分隔'], ['', '无分隔'], ['-', '连字符'], ["'", '隔音符号']], ' ');
    const keepOther = T.checkbox('保留非汉字', true);
    const upperFirst = T.checkbox('首字母大写', false);
    let unknown = 0, total = 0;
    segTool(root, T, {
      modes: [['tone', '带声调'], ['plain', '不带声调'], ['initial', '首字母']],
      extra: [sep, keepOther, upperFirst], watch: [sep, keepOther, upperFirst],
      example: '中文拼音转换测试，重庆银行行长。',
      transform(text, mode) {
        const map = pinyinMap();
        unknown = 0; total = 0;
        const tokens = [];
        for (const ch of text) {
          if (/[\u4E00-\u9FFF]/.test(ch)) {
            total++;
            const py = map.get(ch);
            if (!py) { unknown++; tokens.push(ch); continue; }
            let v;
            if (mode === 'tone') v = toneMark(py);
            else if (mode === 'plain') v = py.replace(/[1-5]$/, '').replace(/v/g, 'ü');
            else v = py.charAt(0);
            if (upperFirst.box.checked && mode !== 'initial') v = v.charAt(0).toUpperCase() + v.slice(1);
            tokens.push(v);
          } else if (keepOther.box.checked) tokens.push(ch);
        }
        // join: separator only between pinyin tokens, keep punctuation attached
        let out = '';
        tokens.forEach((tk, i) => {
          if (i > 0 && /^[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+$/.test(tk) && /[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]$/.test(out)) out += sep.value;
          out += tk;
        });
        return out;
      },
      meta: () => total ? '汉字 ' + total + ' 个' + (unknown ? '，未收录 ' + unknown + ' 个已原样保留' : '，全部收录') + ' · 字表 6763 字' : '',
    });
    root.appendChild(T.h('p', { class: 'hint', text: '逐字注音，多音字取最常用读音（如「重」读 zhòng、「行」读 xíng），人名地名请核对。' }));
  };

  /* ================= mars 火星文 ================= */
  const MARS = {
    '你': '伱', '我': '莪', '他': '牠', '她': '牠', '好': '恏', '爱': '嬡', '心': '訫', '想': '緗',
    '的': 'の', '了': 'ㄋ', '是': '湜', '不': '吥', '在': '茬', '有': '洧', '和': '龢', '人': '亾',
    '这': '這', '那': '哪', '个': '個', '们': '們', '来': '萊', '去': '厾', '说': '説', '话': '話',
    '看': '看', '听': '聴', '笑': '咲', '哭': '哭', '泪': '涙', '梦': '夢', '夜': '夜', '天': '兲',
    '地': '哋', '日': 'ㄖ', '月': '玥', '星': '暒', '风': '凨', '雨': '雤', '雪': '雪', '花': '婲',
    '草': '艸', '木': '朩', '山': '屾', '水': '氺', '火': '灬', '金': '釒', '土': '圡', '王': '玊',
    '大': '夶', '小': '尐', '多': '哆', '少': '尐', '上': '丄', '下': '丅', '中': '丱', '国': '囯',
    '家': '傢', '学': '學', '生': '甡', '老': '佬', '师': '師', '友': '伖', '朋': '倗', '男': '侽',
    '女': '奻', '子': '孑', '儿': '兒', '父': '斧', '母': '毋', '兄': '兇', '弟': '苐', '姐': '姊',
    '妹': '妺', '哥': '謌', '时': '時', '间': '間', '年': '秊', '今': '玿', '明': '朙', '昨': '怍',
    '早': '皁', '晚': '輓', '午': '仵', '春': '旾', '夏': '夓', '秋': '秌', '冬': '氡', '东': '東',
    '西': '覀', '南': '喃', '北': '邶', '左': '佐', '右': '祐', '前': '媊', '后': '逅', '里': '裏',
    '外': '迯', '边': '邊', '还': '還', '就': '僦', '都': '嘟', '也': '乜', '很': '狠', '真': '眞',
    '假': '徦', '新': '訢', '旧': '舊', '快': '筷', '慢': '嫚', '高': '髙', '低': '氐', '长': '長',
    '短': '短', '远': '遠', '近': '菦', '美': '羙', '丑': '醜', '帅': '帥', '酷': '嚳', '萌': '萠',
    '呆': '獃', '傻': '傻', '笨': '苯', '聪': '聰', '明': '朙', '知': '倁', '道': '噵', '得': '嘚',
    '到': '菿', '过': '過', '为': '為', '以': '苡', '所': '葰', '能': '態', '会': '會', '要': '葽',
    '想': '緗', '让': '讓', '给': '給', '把': '靶', '被': '被', '对': '對', '从': '從', '向': '嚮',
    '往': '徃', '走': '赱', '跑': '咆', '飞': '飛', '唱': '倡', '跳': '祧', '玩': '頑', '吃': '喫',
    '喝': '暍', '睡': '埵', '醒': '惺', '忘': '妾', '记': '記', '等': '嶝', '找': '找', '问': '問',
    '答': '畣', '谢': '謝', '请': '請', '别': '別', '再': '洅', '见': '見', '面': '靣', '手': '掱',
    '眼': '眼', '耳': '聏', '口': '凵', '头': '頭', '发': '髮', '身': '躬', '体': '體', '力': '劦',
    '气': '氣', '灵': '靈', '魂': '魂', '光': '灮', '影': '景', '声': '聲', '音': '喑', '乐': '樂',
    '歌': '謌', '舞': '儛', '书': '書', '字': '芓', '文': '攵', '语': '語', '言': '訁', '诗': '詩',
    '词': '詞', '画': '畫', '图': '圖', '像': '潒', '片': '爿', '网': '網', '络': '絡', '电': '電',
    '脑': '腦', '机': '機', '车': '車', '路': '輅', '桥': '橋', '门': '門', '窗': '窓', '房': '牥',
    '屋': '剭', '城': '堿', '市': '巿', '村': '邨', '店': '坫', '钱': '錢', '买': '買', '卖': '賣',
    '贵': '貴', '便': '諚', '宜': '宐', '难': '難', '易': '昜', '简': '簡', '单': '單', '复': '復',
    '杂': '雜', '乱': '亂', '静': '靜', '动': '動', '安': '侒', '全': '佺', '平': '玶', '幸': '莘',
    '福': '祼', '喜': '憙', '欢': '歡', '悲': '悲', '伤': '傷', '痛': '痌', '苦': '楛', '甜': '甛',
    '酸': '痠', '辣': '辢', '香': '薌', '臭': '殠', '冷': '泠', '热': '熱', '暖': '煖', '凉': '涼',
  };
  B['mars'] = function (root, T) {
    const rev = {};
    Object.keys(MARS).forEach((k) => { if (!(MARS[k] in rev)) rev[MARS[k]] = k; });
    let changed = 0;
    segTool(root, T, {
      modes: [['toMars', '转火星文'], ['toNormal', '还原普通文']],
      example: '我爱你，想和你一起看星星，听风的声音。',
      transform(text, mode) {
        const map = mode === 'toMars' ? MARS : rev;
        changed = 0;
        return Array.from(text).map((c) => {
          if (map[c] && map[c] !== c) { changed++; return map[c]; }
          return c;
        }).join('');
      },
      meta: () => '替换了 ' + changed + ' 个字 · 对照表 ' + Object.keys(MARS).length + ' 字',
    });
    root.appendChild(T.h('p', { class: 'hint', text: '火星文用异体字/繁体字替换常用字，趣味用途。还原为近似逆向：多个原字可能对应同一异体字，还原结果请人工核对。' }));
  };

  /* ================= kana 日文假名 ================= */
  const KANA_ROWS = [
    // [平假名, 片假名, 罗马音]
    ['あ', 'ア', 'a'], ['い', 'イ', 'i'], ['う', 'ウ', 'u'], ['え', 'エ', 'e'], ['お', 'オ', 'o'],
    ['か', 'カ', 'ka'], ['き', 'キ', 'ki'], ['く', 'ク', 'ku'], ['け', 'ケ', 'ke'], ['こ', 'コ', 'ko'],
    ['さ', 'サ', 'sa'], ['し', 'シ', 'shi'], ['す', 'ス', 'su'], ['せ', 'セ', 'se'], ['そ', 'ソ', 'so'],
    ['た', 'タ', 'ta'], ['ち', 'チ', 'chi'], ['つ', 'ツ', 'tsu'], ['て', 'テ', 'te'], ['と', 'ト', 'to'],
    ['な', 'ナ', 'na'], ['に', 'ニ', 'ni'], ['ぬ', 'ヌ', 'nu'], ['ね', 'ネ', 'ne'], ['の', 'ノ', 'no'],
    ['は', 'ハ', 'ha'], ['ひ', 'ヒ', 'hi'], ['ふ', 'フ', 'fu'], ['へ', 'ヘ', 'he'], ['ほ', 'ホ', 'ho'],
    ['ま', 'マ', 'ma'], ['み', 'ミ', 'mi'], ['む', 'ム', 'mu'], ['め', 'メ', 'me'], ['も', 'モ', 'mo'],
    ['や', 'ヤ', 'ya'], ['ゆ', 'ユ', 'yu'], ['よ', 'ヨ', 'yo'],
    ['ら', 'ラ', 'ra'], ['り', 'リ', 'ri'], ['る', 'ル', 'ru'], ['れ', 'レ', 're'], ['ろ', 'ロ', 'ro'],
    ['わ', 'ワ', 'wa'], ['を', 'ヲ', 'wo'], ['ん', 'ン', 'n'],
    ['が', 'ガ', 'ga'], ['ぎ', 'ギ', 'gi'], ['ぐ', 'グ', 'gu'], ['げ', 'ゲ', 'ge'], ['ご', 'ゴ', 'go'],
    ['ざ', 'ザ', 'za'], ['じ', 'ジ', 'ji'], ['ず', 'ズ', 'zu'], ['ぜ', 'ゼ', 'ze'], ['ぞ', 'ゾ', 'zo'],
    ['だ', 'ダ', 'da'], ['ぢ', 'ヂ', 'ji'], ['づ', 'ヅ', 'zu'], ['で', 'デ', 'de'], ['ど', 'ド', 'do'],
    ['ば', 'バ', 'ba'], ['び', 'ビ', 'bi'], ['ぶ', 'ブ', 'bu'], ['べ', 'ベ', 'be'], ['ぼ', 'ボ', 'bo'],
    ['ぱ', 'パ', 'pa'], ['ぴ', 'ピ', 'pi'], ['ぷ', 'プ', 'pu'], ['ぺ', 'ペ', 'pe'], ['ぽ', 'ポ', 'po'],
    ['きゃ', 'キャ', 'kya'], ['きゅ', 'キュ', 'kyu'], ['きょ', 'キョ', 'kyo'],
    ['しゃ', 'シャ', 'sha'], ['しゅ', 'シュ', 'shu'], ['しょ', 'ショ', 'sho'],
    ['ちゃ', 'チャ', 'cha'], ['ちゅ', 'チュ', 'chu'], ['ちょ', 'チョ', 'cho'],
    ['にゃ', 'ニャ', 'nya'], ['にゅ', 'ニュ', 'nyu'], ['にょ', 'ニョ', 'nyo'],
    ['ひゃ', 'ヒャ', 'hya'], ['ひゅ', 'ヒュ', 'hyu'], ['ひょ', 'ヒョ', 'hyo'],
    ['みゃ', 'ミャ', 'mya'], ['みゅ', 'ミュ', 'myu'], ['みょ', 'ミョ', 'myo'],
    ['りゃ', 'リャ', 'rya'], ['りゅ', 'リュ', 'ryu'], ['りょ', 'リョ', 'ryo'],
    ['ぎゃ', 'ギャ', 'gya'], ['ぎゅ', 'ギュ', 'gyu'], ['ぎょ', 'ギョ', 'gyo'],
    ['じゃ', 'ジャ', 'ja'], ['じゅ', 'ジュ', 'ju'], ['じょ', 'ジョ', 'jo'],
    ['びゃ', 'ビャ', 'bya'], ['びゅ', 'ビュ', 'byu'], ['びょ', 'ビョ', 'byo'],
    ['ぴゃ', 'ピャ', 'pya'], ['ぴゅ', 'ピュ', 'pyu'], ['ぴょ', 'ピョ', 'pyo'],
    ['ふぁ', 'ファ', 'fa'], ['ふぃ', 'フィ', 'fi'], ['ふぇ', 'フェ', 'fe'], ['ふぉ', 'フォ', 'fo'],
    ['うぃ', 'ウィ', 'wi'], ['うぇ', 'ウェ', 'we'], ['うぉ', 'ウォ', 'wo'],
    ['ゔぁ', 'ヴァ', 'va'], ['ゔぃ', 'ヴィ', 'vi'], ['ゔ', 'ヴ', 'vu'], ['ゔぇ', 'ヴェ', 've'], ['ゔぉ', 'ヴォ', 'vo'],
    ['てぃ', 'ティ', 'ti'], ['でぃ', 'ディ', 'di'], ['とぅ', 'トゥ', 'tu'], ['どぅ', 'ドゥ', 'du'],
    ['つぁ', 'ツァ', 'tsa'], ['ちぇ', 'チェ', 'che'], ['しぇ', 'シェ', 'she'], ['じぇ', 'ジェ', 'je'],
  ];
  B['kana'] = function (root, T) {
    const hira2kata = {}, kata2hira = {}, kana2roma = {}, roma2hira = {}, roma2kata = {};
    KANA_ROWS.forEach(([h, k, r]) => {
      hira2kata[h] = k; kata2hira[k] = h;
      kana2roma[h] = r; kana2roma[k] = r;
      if (!roma2hira[r]) { roma2hira[r] = h; roma2kata[r] = k; }
    });
    // common romaji aliases
    Object.assign(roma2hira, { si: 'し', ti: 'ち', tu: 'つ', hu: 'ふ', zi: 'じ', sya: 'しゃ', tya: 'ちゃ', jya: 'じゃ', cya: 'ちゃ', nn: 'ん', wo: 'を', o: 'お', e: 'え', zu: 'ず', di: 'ぢ', du: 'づ' });
    Object.assign(roma2kata, { si: 'シ', ti: 'チ', tu: 'ツ', hu: 'フ', zi: 'ジ', sya: 'シャ', tya: 'チャ', jya: 'ジャ', cya: 'チャ', nn: 'ン', wo: 'ヲ' });
    function shiftKana(text, toKata) {
      return Array.from(text).map((c) => {
        const cp = c.codePointAt(0);
        if (toKata && cp >= 0x3041 && cp <= 0x3096) return String.fromCodePoint(cp + 0x60);
        if (!toKata && cp >= 0x30A1 && cp <= 0x30F6) return String.fromCodePoint(cp - 0x60);
        return c;
      }).join('');
    }
    function kanaToRoma(text) {
      const chars = Array.from(text);
      let out = '';
      for (let i = 0; i < chars.length; i++) {
        const two = chars[i] + (chars[i + 1] || '');
        if (chars[i] === 'っ' || chars[i] === 'ッ') {
          // sokuon: double next consonant (tchi -> tchi)
          const next = kana2roma[chars[i + 1] + (chars[i + 2] || '')] || kana2roma[chars[i + 1]] || '';
          if (next) out += next.startsWith('ch') ? 't' : next[0];
          continue;
        }
        if (chars[i] === 'ー') {
          const m = out.match(/[aiueo](?=[^aiueo]*$)/);
          if (m) out += m[0];
          continue;
        }
        if (kana2roma[two]) { out += kana2roma[two]; i++; continue; }
        if (kana2roma[chars[i]]) {
          let r = kana2roma[chars[i]];
          if (chars[i] === 'は' && i > 0) r = 'wa'; // particle approx: non-initial は
          if (chars[i] === 'へ' && i > 0) r = 'e';
          out += r; continue;
        }
        out += chars[i] === ' ' || chars[i] === '　' ? ' ' : chars[i];
      }
      return out;
    }
    function romaToKana(text, toKata) {
      const map = toKata ? roma2kata : roma2hira;
      const sokuon = toKata ? 'ッ' : 'っ';
      const choon = 'ー';
      let s = text.toLowerCase();
      let out = '';
      let i = 0;
      while (i < s.length) {
        const c = s[i];
        if (!/[a-z]/.test(c)) { out += c === '-' ? choon : c; i++; continue; }
        // sokuon: doubled consonant (except n) or tch
        if (c !== 'n' && s[i + 1] === c && /[bcdfghjklmpqrstvwxyz]/.test(c)) { out += sokuon; i++; continue; }
        if (s.startsWith('tch', i)) { out += sokuon; i++; continue; }
        let matched = false;
        for (let len = 3; len >= 1; len--) {
          const sub = s.substr(i, len);
          if (map[sub]) { out += map[sub]; i += len; matched = true; break; }
        }
        if (matched) continue;
        if (c === 'n') { out += toKata ? 'ン' : 'ん'; i++; continue; }
        out += c; i++;
      }
      return out;
    }
    segTool(root, T, {
      modes: [['h2k', '平假名→片假名'], ['k2h', '片假名→平假名'], ['k2r', '假名→罗马音'], ['r2h', '罗马音→平假名'], ['r2k', '罗马音→片假名']],
      example: 'ありがとう、がっこうのせんせい。カタカナとひらがな。',
      transform(text, mode) {
        if (mode === 'h2k') return shiftKana(text, true);
        if (mode === 'k2h') return shiftKana(text, false);
        if (mode === 'k2r') return kanaToRoma(text);
        if (mode === 'r2h') return romaToKana(text, false);
        return romaToKana(text, true);
      },
      meta: (i, o, mode) => mode.startsWith('r2') ? '罗马音输入支持 shi/chi/tsu、双写辅音促音（gakkou）、- 表长音' : '促音・长音・拗音均已处理；助词は/へ按 wa/e 读（近似）',
    });
  };

  /* ================= fancytext 花体英文 ================= */
  B['fancytext'] = function (root, T) {
    function mathMap(A, a, zero, exc) {
      return (s) => Array.from(s).map((c) => {
        if (exc && exc[c]) return exc[c];
        if (c >= 'A' && c <= 'Z') return String.fromCodePoint(A + c.charCodeAt(0) - 65);
        if (c >= 'a' && c <= 'z') return String.fromCodePoint(a + c.charCodeAt(0) - 97);
        if (zero && c >= '0' && c <= '9') return String.fromCodePoint(zero + c.charCodeAt(0) - 48);
        return c;
      }).join('');
    }
    const SMALLCAPS = { a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ' };
    const SUPER = { a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ', n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', q: 'q', r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾' };
    const SUB = { a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ', '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎' };
    const FLIP = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z', A: '∀', B: 'ᙠ', C: 'Ɔ', D: 'ᗡ', E: 'Ǝ', F: 'Ⅎ', G: 'פ', H: 'H', I: 'I', J: 'ſ', K: 'ʞ', L: '˥', M: 'W', N: 'N', O: 'O', P: 'Ԁ', Q: 'Ό', R: 'ᴚ', S: 'S', T: '⊥', U: '∩', V: 'Λ', W: 'M', X: 'X', Y: '⅄', Z: 'Z', '0': '0', '1': 'Ɩ', '2': 'ᄅ', '3': 'Ɛ', '4': 'ᔭ', '5': 'ϛ', '6': '9', '7': 'ㄥ', '8': '8', '9': '6', '.': '˙', ',': "'", '?': '¿', '!': '¡', "'": ',', '"': '„', '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '&': '⅋', '_': '‾' };
    const mapWith = (table, lower) => (s) => Array.from(s).map((c) => table[lower ? c.toLowerCase() : c] || c).join('');
    const combining = (marks, n) => (s) => Array.from(s).map((c) => {
      if (c === ' ' || c === '\n') return c;
      let r = c;
      for (let i = 0; i < n; i++) r += marks[Math.floor(Math.random() * marks.length)];
      return r;
    }).join('');
    const STYLES = [
      ['粗体', mathMap(0x1D400, 0x1D41A, 0x1D7CE)],
      ['斜体', mathMap(0x1D434, 0x1D44E, 0, { h: 'ℎ' })],
      ['粗斜体', mathMap(0x1D468, 0x1D482, 0)],
      ['花体 Script', mathMap(0x1D49C, 0x1D4B6, 0, { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' })],
      ['粗花体', mathMap(0x1D4D0, 0x1D4EA, 0)],
      ['哥特 Fraktur', mathMap(0x1D504, 0x1D51E, 0, { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' })],
      ['粗哥特', mathMap(0x1D56C, 0x1D586, 0)],
      ['双线 Double', mathMap(0x1D538, 0x1D552, 0x1D7D8, { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' })],
      ['无衬线', mathMap(0x1D5A0, 0x1D5BA, 0x1D7E2)],
      ['无衬线粗体', mathMap(0x1D5D4, 0x1D5EE, 0x1D7EC)],
      ['无衬线斜体', mathMap(0x1D608, 0x1D622, 0)],
      ['无衬线粗斜', mathMap(0x1D63C, 0x1D656, 0)],
      ['等宽 Mono', mathMap(0x1D670, 0x1D68A, 0x1D7F6)],
      ['圈字', (s) => Array.from(s).map((c) => {
        if (c >= 'A' && c <= 'Z') return String.fromCodePoint(0x24B6 + c.charCodeAt(0) - 65);
        if (c >= 'a' && c <= 'z') return String.fromCodePoint(0x24D0 + c.charCodeAt(0) - 97);
        if (c === '0') return '⓪';
        if (c >= '1' && c <= '9') return String.fromCodePoint(0x2460 + c.charCodeAt(0) - 49);
        return c;
      }).join('')],
      ['黑圈字', (s) => Array.from(s.toUpperCase()).map((c) =>
        (c >= 'A' && c <= 'Z') ? String.fromCodePoint(0x1F150 + c.charCodeAt(0) - 65) : c).join('')],
      ['方框字', (s) => Array.from(s.toUpperCase()).map((c) =>
        (c >= 'A' && c <= 'Z') ? String.fromCodePoint(0x1F130 + c.charCodeAt(0) - 65) : c).join('')],
      ['括号字', (s) => Array.from(s.toLowerCase()).map((c) => {
        if (c >= 'a' && c <= 'z') return String.fromCodePoint(0x249C + c.charCodeAt(0) - 97);
        if (c >= '1' && c <= '9') return String.fromCodePoint(0x2474 + c.charCodeAt(0) - 49);
        return c;
      }).join('')],
      ['全角', (s) => Array.from(s).map((c) => {
        const cp = c.codePointAt(0);
        if (cp === 0x20) return '　';
        if (cp >= 0x21 && cp <= 0x7E) return String.fromCodePoint(cp + 0xFEE0);
        return c;
      }).join('')],
      ['小型大写', mapWith(SMALLCAPS, true)],
      ['上标', mapWith(SUPER, true)],
      ['下标', mapWith(SUB, true)],
      ['倒置', (s) => Array.from(s).reverse().map((c) => FLIP[c] || c).join('')],
      ['删除线', combining(['\u0336'], 1)],
      ['下划线', combining(['\u0332'], 1)],
      ['故障风 Zalgo', combining(['\u0300', '\u0301', '\u0302', '\u0303', '\u0304', '\u0308', '\u030A', '\u0334', '\u0335', '\u0336', '\u0327', '\u0328'], 3)],
      ['宽距 Aesthetic', (s) => Array.from(s).map((c) => {
        const cp = c.codePointAt(0);
        const fw = cp >= 0x21 && cp <= 0x7E ? String.fromCodePoint(cp + 0xFEE0) : c;
        return fw;
      }).join(' ')],
    ];
    const inp = T.textarea('输入英文 / 数字…', 3);
    inp.value = 'Hello World 2026';
    const list = T.h('div', { class: 'stack' });
    function render() {
      list.innerHTML = '';
      const text = inp.value || 'Hello';
      STYLES.forEach(([name, fn]) => {
        const val = text.split('\n').map(fn).join('\n');
        const row = T.h('div', { class: 'row wrap' }, [
          T.h('span', { class: 'chip', text: name }),
          T.h('span', { text: val }),
          T.copyBtn(() => val, '复制'),
        ]);
        list.appendChild(row);
      });
    }
    root.appendChild(T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '输入（英文效果最佳，中文原样保留）' }), inp]));
    root.appendChild(T.h('p', { class: 'hint', text: '共 ' + STYLES.length + ' 种风格，点任意一行右侧「复制」即可粘贴到社交平台。故障风每次输入都会重新随机。' }));
    root.appendChild(list);
    T.onInput(inp, render);
    render();
  };

  /* ================= emailnorm 邮箱清洗 ================= */
  B['emailnorm'] = function (root, T) {
    const gmailNorm = T.checkbox('Gmail 点号/+标签归一化', true);
    const dedupe = T.checkbox('去重', true);
    const sortIt = T.checkbox('按字母排序', false);
    const stats = T.h('div', { class: 'stack' });
    const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;
    let statText = '';
    const tool = segTool(root, T, {
      modes: [['go', '清洗']],
      extra: [gmailNorm, dedupe, sortIt], watch: [gmailNorm, dedupe, sortIt],
      example: ' John.Doe+news@Gmail.com \njohndoe@gmail.com\nbad-email@\nAlice@Example.COM; bob@test.org\nALICE@example.com',
      transform(text) {
        const raw = text.split(/[\s,;，；]+/).map((s) => s.trim()).filter(Boolean);
        const valid = [], invalid = [];
        raw.forEach((item) => {
          const e = item.replace(/^<|>$/g, '').toLowerCase();
          if (!EMAIL_RE.test(e)) { invalid.push(item); return; }
          let [local, domain] = e.split('@');
          if (gmailNorm.box.checked && (domain === 'gmail.com' || domain === 'googlemail.com')) {
            local = local.split('+')[0].replace(/\./g, '');
            domain = 'gmail.com';
          }
          valid.push(local + '@' + domain);
        });
        let result = dedupe.box.checked ? Array.from(new Set(valid)) : valid;
        if (sortIt.box.checked) result = result.slice().sort();
        statText = '输入 ' + raw.length + ' 个 · 有效 ' + valid.length + ' · 去重后 ' + result.length + ' · 无效 ' + invalid.length;
        stats.innerHTML = '';
        if (invalid.length) {
          stats.appendChild(T.h('p', { class: 'hint', text: '无效地址（已剔除）：' + invalid.join('、') }));
        }
        const domains = {};
        result.forEach((e) => { const d = e.split('@')[1]; domains[d] = (domains[d] || 0) + 1; });
        const top = Object.entries(domains).sort((a, b) => b[1] - a[1]).slice(0, 8);
        if (top.length) stats.appendChild(T.kvTable(top.map(([d, n]) => [d, n + ' 个'])));
        return result.join('\n');
      },
      meta: () => statText,
      downloadName: 'emails.txt',
    });
    root.appendChild(stats);
    return tool;
  };

  /* ================= asciiart ASCII 艺术字 ================= */
  const GLYPHS = {
    A: ' ### /#   #/#####/#   #/#   #', B: '#### /#   #/#### /#   #/#### ',
    C: ' ####/#    /#    /#    / ####', D: '#### /#   #/#   #/#   #/#### ',
    E: '#####/#    /#### /#    /#####', F: '#####/#    /#### /#    /#    ',
    G: ' ####/#    /#  ##/#   #/ ####', H: '#   #/#   #/#####/#   #/#   #',
    I: '#####/  #  /  #  /  #  /#####', J: '#####/    #/    #/#   #/ ### ',
    K: '#   #/#  # /###  /#  # /#   #', L: '#    /#    /#    /#    /#####',
    M: '#   #/## ##/# # #/#   #/#   #', N: '#   #/##  #/# # #/#  ##/#   #',
    O: ' ### /#   #/#   #/#   #/ ### ', P: '#### /#   #/#### /#    /#    ',
    Q: ' ### /#   #/#   #/#  # / ## #', R: '#### /#   #/#### /#  # /#   #',
    S: ' ####/#    / ### /    #/#### ', T: '#####/  #  /  #  /  #  /  #  ',
    U: '#   #/#   #/#   #/#   #/ ### ', V: '#   #/#   #/#   #/ # # /  #  ',
    W: '#   #/#   #/# # #/## ##/#   #', X: '#   #/ # # /  #  / # # /#   #',
    Y: '#   #/ # # /  #  /  #  /  #  ', Z: '#####/   # /  #  / #   /#####',
    '0': ' ### /#  ##/# # #/##  #/ ### ', '1': '  #  / ##  /  #  /  #  /#####',
    '2': ' ### /#   #/   # /  #  /#####', '3': '#### /    #/ ### /    #/#### ',
    '4': '   # /  ## / # # /#####/   # ', '5': '#####/#    /#### /    #/#### ',
    '6': ' ### /#    /#### /#   #/ ### ', '7': '#####/    #/   # /  #  /  #  ',
    '8': ' ### /#   #/ ### /#   #/ ### ', '9': ' ### /#   #/ ####/    #/ ### ',
    ' ': '     /     /     /     /     ', '.': '     /     /     /     /  #  ',
    '!': '  #  /  #  /  #  /     /  #  ', '?': ' ### /#   #/   # /     /  #  ',
    '-': '     /     /#####/     /     ', '_': '     /     /     /     /#####',
    '+': '     /  #  /#####/  #  /     ', '*': '     /# # #/ ### /# # #/     ',
    '/': '    #/   # /  #  / #   /#    ', "'": '  #  /  #  /     /     /     ',
    ':': '     /  #  /     /  #  /     ', '=': '     /#####/     /#####/     ',
  };
  B['asciiart'] = function (root, T) {
    const style = T.select([
      ['solid', '实心 #'], ['block', '方块 █'], ['dot', '点阵 ●'],
      ['outline', '轮廓 ○'], ['slant', '斜体'], ['shadow', '3D 阴影'],
    ], 'block');
    const prefix = T.select([['', '无注释前缀'], ['# ', '# 注释'], ['// ', '// 注释'], [' * ', ' * 块注释']], '');
    const gap = T.input('number', '字距', 1); gap.min = 0; gap.max = 4; gap.style.width = '70px';
    function renderLine(text) {
      const rows = ['', '', '', '', ''];
      Array.from(text.toUpperCase()).forEach((c) => {
        const g = (GLYPHS[c] || GLYPHS['?']).split('/');
        for (let r = 0; r < 5; r++) rows[r] += g[r] + ' '.repeat(Math.max(0, Math.min(4, +gap.value || 0)));
      });
      return rows.map((r) => r.replace(/\s+$/, ''));
    }
    function stylize(rows) {
      const st = style.value;
      if (st === 'solid') return rows;
      if (st === 'slant') return rows.map((r, i) => ' '.repeat(4 - i) + r);
      if (st === 'shadow') {
        const base = rows.map((r) => r.replace(/#/g, '█'));
        const out = base.slice();
        rows.forEach((r, i) => {
          const sh = (' ' + r).replace(/#/g, '░').replace(/ /g, ' ');
          const target = out[i + 1] != null ? i + 1 : i;
          const merged = Array.from(out[target] || '');
          Array.from(sh).forEach((c, j) => { if (c === '░' && (merged[j] === ' ' || merged[j] == null)) merged[j] = '░'; });
          out[target] = merged.join('');
        });
        out.push(' ' + rows[4].replace(/#/g, '░'));
        return out.map((r) => r.replace(/\s+$/, ''));
      }
      const ch = { block: '█', dot: '●', outline: '○' }[st] || '#';
      return rows.map((r) => r.replace(/#/g, ch));
    }
    segTool(root, T, {
      modes: [['go', '生成']],
      extra: [style, prefix, T.field('字距', gap)], watch: [style, prefix, gap],
      example: 'HELLO 2026',
      inLabel: '输入（英文/数字，每行一段）', outLabel: '字符画',
      downloadName: 'ascii-art.txt',
      transform(text) {
        const lines = text.split('\n').filter((l) => l.trim());
        if (!lines.length) return '';
        const blocks = lines.map((l) => stylize(renderLine(l.trim())));
        return blocks.map((rows) => rows.map((r) => prefix.value + r).join('\n')).join('\n\n');
      },
      meta: (i) => i.trim() ? '支持 A-Z 0-9 与 . ! ? - _ + * / 等符号，小写自动转大写' : '',
    });
  };

  /* ================= caption 社媒文案计数 / 字幕断行 ================= */
  B['caption'] = function (root, T) {
    const PLATFORMS = [
      ['X (Twitter)', 280], ['小红书', 1000], ['微博', 2000],
      ['Instagram', 2200], ['LinkedIn', 3000], ['抖音简介', 80],
    ];
    const maxChars = T.input('number', '每行字数', 16); maxChars.min = 4; maxChars.max = 40; maxChars.style.width = '80px';
    const perSec = T.input('number', '语速 字/秒', 4); perSec.min = 1; perSec.max = 12; perSec.step = 0.5; perSec.style.width = '80px';
    const fmt = T.select([['srt', 'SRT 字幕'], ['num', '编号纯文本'], ['plain', '纯断行']], 'srt');
    const stats = T.h('div', { class: 'stack' });
    function breakLines(text, max) {
      const clean = text.replace(/\s+/g, ' ').trim();
      const sentences = clean.match(/[^。！？.!?；;]+[。！？.!?；;]?/g) || [];
      const lines = [];
      sentences.forEach((s) => {
        let rest = s.trim();
        while (graphemes(rest).length > max) {
          const g = graphemes(rest);
          let cut = max;
          // prefer breaking at punctuation/space near the limit
          for (let i = max; i >= Math.max(1, max - 6); i--) {
            if (/[，、：,:\s]/.test(g[i - 1])) { cut = i; break; }
          }
          lines.push(g.slice(0, cut).join('').trim());
          rest = g.slice(cut).join('').trim();
        }
        if (rest) lines.push(rest);
      });
      return lines.filter(Boolean);
    }
    function timecode(sec) {
      const ms = Math.round((sec % 1) * 1000);
      const s = Math.floor(sec) % 60, m = Math.floor(sec / 60) % 60, h = Math.floor(sec / 3600);
      const p = (n, w) => String(n).padStart(w || 2, '0');
      return p(h) + ':' + p(m) + ':' + p(s) + ',' + p(ms, 3);
    }
    const tool = segTool(root, T, {
      modes: [['count', '文案计数'], ['subtitle', '字幕断行']],
      extra: [T.field('每行字数', maxChars), T.field('语速', perSec), fmt],
      watch: [maxChars, perSec, fmt],
      example: '今天分享一个超好用的工具箱，里面有三百多件小工具，全部在浏览器本地运行，不用注册不用下载。#工具 #效率 #干货分享 @朋友 一起来看看 https://example.com',
      transform(text, mode) {
        stats.innerHTML = '';
        const chars = graphemes(text).length;
        const han = (text.match(/[\u4E00-\u9FFF]/g) || []).length;
        const tags = text.match(/#[^\s#]+/g) || [];
        const mentions = text.match(/@[^\s@]+/g) || [];
        const links = text.match(/https?:\/\/[^\s]+/g) || [];
        const words = (text.match(/[A-Za-z]+/g) || []).length;
        if (mode === 'count') {
          stats.appendChild(T.statGrid([
            [chars, '总字符'], [han, '汉字'], [words, '英文词'],
            [tags.length, '话题标签'], [mentions.length, '@提及'], [links.length, '链接'],
          ]));
          stats.appendChild(T.kvTable(PLATFORMS.map(([name, limit]) => [
            name, chars + ' / ' + limit + (chars <= limit ? ' ✓ 未超限' : ' ✗ 超出 ' + (chars - limit) + ' 字'),
          ])));
          // cleaned version: tidy blank lines/spaces, move hashtags to end deduped
          const body = text.replace(/#[^\s#]+/g, '').replace(/[ \t]+/g, ' ')
            .replace(/\n{3,}/g, '\n\n').trim();
          const uniqTags = Array.from(new Set(tags));
          return body + (uniqTags.length ? '\n\n' + uniqTags.join(' ') : '');
        }
        const max = Math.max(4, Math.min(40, +maxChars.value || 16));
        const speed = Math.max(1, +perSec.value || 4);
        const lines = breakLines(text, max);
        let t = 0;
        const blocks = lines.map((line, i) => {
          const dur = Math.max(1, graphemes(line).length / speed);
          const start = t; t += dur;
          if (fmt.value === 'srt') return (i + 1) + '\n' + timecode(start) + ' --> ' + timecode(t) + '\n' + line;
          if (fmt.value === 'num') return (i + 1) + '. ' + line;
          return line;
        });
        stats.appendChild(T.h('p', { class: 'hint', text: '共 ' + lines.length + ' 条字幕 · 估算总时长 ' + t.toFixed(1) + ' 秒（按 ' + speed + ' 字/秒）· 每行最多 ' + max + ' 字' }));
        return blocks.join(fmt.value === 'plain' ? '\n' : '\n\n');
      },
      meta: (i, o, mode) => mode === 'count' ? '输出为整理版：话题标签去重并移到文末' : '时间码为按语速估算，导入剪辑软件后可再微调',
      downloadName: 'caption.txt',
    });
    root.appendChild(stats);
    return tool;
  };
})();
