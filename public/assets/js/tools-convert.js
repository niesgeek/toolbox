/* ==========================================================================
   cfi.ccwu.cc — Convert Box v2 additions (base, roman, rmb, cnnums, urlcodec,
   htmlent, jsoncsv, queryjson, json2go, bytes, fraction, textcase)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  /* ---------- 进制转换 ---------- */
  BT.base = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="bsIn">输入数值 <span>支持负数与超大整数（BigInt 精度）</span></label><input class="input input-mono input-lg" id="bsIn" type="text" value="2026" spellcheck="false" autocomplete="off"></div>
          <div class="field field-narrow"><label class="field-label" for="bsFrom">输入进制</label><select class="select" id="bsFrom"><option value="10" selected>十进制 (Base 10)</option><option value="2">二进制 (Base 2)</option><option value="8">八进制 (Base 8)</option><option value="16">十六进制 (Base 16)</option><option value="36">三十六进制 (Base 36)</option></select></div>
        </div>
        <div class="chip-row">
          <span class="micro-label">示例</span>
          <button class="chip" type="button" data-bs="255" data-bs-from="10">255 十进制</button>
          <button class="chip" type="button" data-bs="11111111" data-bs-from="2">11111111 二进制</button>
          <button class="chip" type="button" data-bs="FF" data-bs-from="16">FF 十六进制</button>
          <button class="chip" type="button" data-bs="755" data-bs-from="8">755 八进制</button>
          <button class="chip" type="button" data-bs="9223372036854775807" data-bs-from="10">64 位最大整数</button>
        </div>
        <div class="alert alert-error" id="bsError" hidden></div>
        <div class="stat-tiles" id="bsStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">常用进制结果</span><span class="hint">点击任意一行复制</span></div>
          <div id="bsTable"></div>
        </div>
        <div class="grid-2">
          <div class="result-box">
            <div class="result-head"><span class="result-title">自定义进制（2–36）</span></div>
            <div class="panel-row" style="margin-bottom:8px"><input class="input input-sm input-mono" id="bsCustomBase" type="number" min="2" max="36" value="7" style="max-width:110px"><span class="hint">输入 2–36 之间的进制</span></div>
            <pre class="result-pre" id="bsCustomOut">—</pre>
          </div>
          <div class="result-box">
            <div class="result-head"><span class="result-title">十六进制字节（大端序）</span></div>
            <div class="hex-bytes" id="bsBytes"></div>
          </div>
        </div>
        <p class="hint">支持 0x / 0b / 0o 前缀（与所选进制一致时生效）、下划线分隔符（如 1_000）以及超出 JavaScript 安全整数范围的 BigInt 计算。</p>
      </div>`;
    const input = $('#bsIn', root), fromEl = $('#bsFrom', root), customBase = $('#bsCustomBase', root), err = $('#bsError', root), stats = $('#bsStats', root), table = $('#bsTable', root), customOut = $('#bsCustomOut', root), bytesEl = $('#bsBytes', root);
    const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';
    function parseBig(raw, base) {
      let s = raw.trim().replace(/[_\s]/g, '');
      if (!s) return { error: '请输入要转换的数值。' };
      let neg = false;
      if (s[0] === '-') { neg = true; s = s.slice(1); } else if (s[0] === '+') s = s.slice(1);
      if (base === 16 && /^0x/i.test(s)) s = s.slice(2);
      if (base === 2 && /^0b/i.test(s)) s = s.slice(2);
      if (base === 8 && /^0o/i.test(s)) s = s.slice(2);
      if (!s) return { error: '没有有效的数字部分。' };
      s = s.toLowerCase();
      let v = 0n;
      const B = BigInt(base);
      for (const ch of s) {
        const d = DIGITS.indexOf(ch);
        if (d < 0 || d >= base) return { error: `字符「${ch}」不是合法的 ${base} 进制数字（允许：${DIGITS.slice(0, Math.min(base, 36))}）。` };
        v = v * B + BigInt(d);
      }
      if (neg) v = -v;
      return { value: v };
    }
    function toBase(v, base) {
      const neg = v < 0n; let n = neg ? -v : v; const B = BigInt(base);
      if (n === 0n) return '0';
      let out = '';
      while (n > 0n) { out = DIGITS[Number(n % B)] + out; n /= B; }
      return (neg ? '-' : '') + out;
    }
    function run() {
      err.hidden = true;
      const base = Number(fromEl.value);
      const parsed = parseBig(input.value, base);
      if (parsed.error) {
        err.textContent = parsed.error; err.hidden = false; stats.innerHTML = ''; table.innerHTML = ''; customOut.textContent = '—'; bytesEl.innerHTML = ''; return;
      }
      const v = parsed.value;
      const abs = v < 0n ? -v : v;
      const dec = v.toString();
      const hex = (v < 0n ? '-' : '') + abs.toString(16).toUpperCase();
      const bin = v.toString(2);
      const oct = v.toString(8);
      const b36 = toBase(v, 36).toUpperCase();
      const bits = abs === 0n ? 1 : abs.toString(2).length;
      const bytesNeeded = Math.ceil(bits / 8) || 1;
      stats.innerHTML = K.statTiles([
        ['十进制', dec.length > 16 ? dec.slice(0, 16) + '…' : dec, dec.length + ' 位数字'],
        ['十六进制', hex.length > 14 ? hex.slice(0, 14) + '…' : hex, '0x' + hex],
        ['二进制长度', bits + ' 位', bytesNeeded + ' 字节可容纳'],
        ['三十六进制', b36, '0–9 A–Z'],
      ], 0);
      const rows = [
        ['2', '二进制', bin, 'bin'],
        ['8', '八进制', oct, 'oct'],
        ['10', '十进制', dec, 'dec'],
        ['16', '十六进制', hex, 'hex'],
        ['32', '三十二进制', toBase(v, 32).toUpperCase(), 'base32num'],
        ['36', '三十六进制', b36, 'base36'],
      ].map(([b, name, val, key]) => `<tr><td class="mono">${b}</td><td>${name}</td><td class="mono" style="word-break:break-all">${esc(val)}</td><td><button class="btn btn-xs btn-ghost" type="button" data-copy="${esc(val)}" data-copy-msg="${name}已复制">复制</button></td></tr>`).join('');
      table.innerHTML = K.table(['进制', '名称', '结果', '操作'], rows);
      const cb = Math.max(2, Math.min(36, parseInt(customBase.value, 10) || 7));
      customOut.textContent = 'Base ' + cb + '：' + toBase(v, cb).toUpperCase();
      let hb = abs.toString(16);
      if (hb.length % 2) hb = '0' + hb;
      const byteList = [];
      for (let i = 0; i < hb.length; i += 2) byteList.push(hb.slice(i, i + 2).toUpperCase());
      bytesEl.innerHTML = (v < 0n ? '<span class="hex-byte is-sign">负</span>' : '') + byteList.slice(0, 64).map((b) => `<span class="hex-byte">${b}</span>`).join('') + (byteList.length > 64 ? `<span class="hint">… 共 ${byteList.length} 字节</span>` : '');
    }
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-bs]') : null;
      if (chip) { input.value = chip.dataset.bs; fromEl.value = chip.dataset.bsFrom; run(); }
    });
    [input, fromEl, customBase].forEach((el) => el.addEventListener('input', K.debounce(run, 100)));
    K.bindCopy(root, ctx);
    run();
  };

  /* ---------- 罗马数字转换 ---------- */
  BT.roman = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="rmIn">输入阿拉伯数字或罗马数字 <span>自动识别方向</span></label><input class="input input-mono input-lg" id="rmIn" type="text" value="2026" spellcheck="false" autocomplete="off"></div>
          <button class="btn btn-primary" type="button" id="rmCopy">复制结果</button>
        </div>
        <div class="chip-row">
          <span class="micro-label">示例</span>
          <button class="chip" type="button" data-rm="2026">2026</button>
          <button class="chip" type="button" data-rm="1999">1999</button>
          <button class="chip" type="button" data-rm="MCMXCIV">MCMXCIV</button>
          <button class="chip" type="button" data-rm="4">4</button>
          <button class="chip" type="button" data-rm="3888">3888</button>
          <button class="chip" type="button" data-rm="3999">3999</button>
        </div>
        <div class="alert alert-error" id="rmError" hidden></div>
        <div class="stat-tiles" id="rmStats"></div>
        <div class="grid-2">
          <div class="result-box">
            <div class="result-head"><span class="result-title">转换结果</span><span class="hint">范围 1 – 3999</span></div>
            <div class="roman-out" id="rmOut">—</div>
            <div class="kv-grid" id="rmGrid"></div>
          </div>
          <div class="result-box">
            <div class="result-head"><span class="result-title">符号拆解</span></div>
            <div id="rmBreak"></div>
          </div>
        </div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">罗马数字对照表</span></div>
          <div class="chip-row" id="rmTable"></div>
        </div>
      </div>`;
    const input = $('#rmIn', root), err = $('#rmError', root), stats = $('#rmStats', root), outEl = $('#rmOut', root), grid = $('#rmGrid', root), brk = $('#rmBreak', root);
    const TABLE = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    const VAL = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    let last = '';
    function toRoman(n) {
      let s = '';
      TABLE.forEach(([v, sym]) => { while (n >= v) { s += sym; n -= v; } });
      return s;
    }
    function fromRoman(str) {
      const s = str.toUpperCase();
      if (!/^[IVXLCDM]+$/.test(s)) return { error: '包含非罗马数字字符（只允许 I、V、X、L、C、D、M）。' };
      let total = 0;
      const parts = [];
      for (let i = 0; i < s.length; i++) {
        const cur = VAL[s[i]], next = VAL[s[i + 1]] || 0;
        if (cur < next) { total -= cur; parts.push({ ch: s[i] + s[i + 1], val: next - cur, subtract: true }); i++; }
        else { total += cur; parts.push({ ch: s[i], val: cur }); }
      }
      const canonical = toRoman(total);
      if (total < 1 || total > 3999) return { error: '结果超出 1 – 3999 的标准范围。' };
      return { value: total, parts, canonical, valid: canonical === s };
    }
    function run() {
      err.hidden = true;
      const raw = input.value.trim();
      if (!raw) { err.textContent = '请输入数字或罗马数字。'; err.hidden = false; outEl.textContent = '—'; stats.innerHTML = ''; grid.innerHTML = ''; brk.innerHTML = ''; return; }
      let num, roman, parts, note = '';
      if (/^[IVXLCDMivxlcdm]+$/.test(raw)) {
        const r = fromRoman(raw);
        if (r.error) { err.textContent = r.error; err.hidden = false; outEl.textContent = '—'; stats.innerHTML = ''; grid.innerHTML = ''; brk.innerHTML = ''; return; }
        num = r.value; roman = r.canonical; parts = r.parts;
        if (!r.valid) note = '输入「' + raw.toUpperCase() + '」不是标准写法，标准形式为 ' + roman + '。';
      } else if (/^-?\d+$/.test(raw)) {
        num = parseInt(raw, 10);
        if (num < 1 || num > 3999) { err.textContent = '数字需要在 1 到 3999 之间，经典罗马数字没有 0 和负数。'; err.hidden = false; outEl.textContent = '—'; stats.innerHTML = ''; grid.innerHTML = ''; brk.innerHTML = ''; return; }
        roman = toRoman(num);
        // breakdown via greedy
        parts = []; let rem = num;
        TABLE.forEach(([v, sym]) => { while (rem >= v) { parts.push({ ch: sym, val: v, subtract: sym.length === 2 }); rem -= v; } });
      } else {
        err.textContent = '既不是整数，也不是有效的罗马数字。请输入 1–3999 的整数，或 I / V / X / L / C / D / M 组成的字符串。'; err.hidden = false; outEl.textContent = '—'; stats.innerHTML = ''; grid.innerHTML = ''; brk.innerHTML = ''; return;
      }
      outEl.textContent = roman; last = roman;
      const len = roman.length;
      stats.innerHTML = K.statTiles([
        ['阿拉伯数字', String(num), '整数值'],
        ['罗马数字', roman, len + ' 个符号'],
        ['符号数量', String(len), '越短通常越接近整千'],
        ['书写规范', /^[IVXLCDM]+$/.test(raw) && note ? '非标准' : '标准', note || '符合减法规则'],
      ], 1);
      grid.innerHTML = K.kv([
        ['小写形式', roman.toLowerCase()],
        ['字符反转', roman.split('').reverse().join('')],
        ['年份表示', 'Anno ' + roman],
        ['校验', 'toRoman(' + num + ') = ' + toRoman(num)],
      ]);
      brk.innerHTML = K.table(['符号', '数值', '类型'], parts.map((p) => `<tr><td class="mono"><strong>${p.ch}</strong></td><td class="mono">${p.val}</td><td>${p.subtract ? '<span class="badge badge-acid">减法组合</span>' : '<span class="badge">加法</span>'}</td></tr>`).join(''));
      $('#rmTable', root).innerHTML = TABLE.slice().reverse().map(([v, s]) => `<button class="chip" type="button" data-rm="${v}" title="点击转换 ${v}">${s} = ${v}</button>`).join('');
      if (note) { err.textContent = note; err.hidden = false; }
    }
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-rm]') : null;
      if (b) { input.value = b.dataset.rm; run(); }
    });
    input.addEventListener('input', K.debounce(run, 100));
    $('#rmCopy', root).addEventListener('click', () => ctx.copy(last || '', last ? '罗马数字已复制' : '还没有可复制的结果'));
    run();
  };

  /* ---------- 人民币大写 ---------- */
  BT.rmb = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="rmbIn">金额（元） <span>最多两位小数，上限 9999 亿</span></label><input class="input input-mono input-lg" id="rmbIn" type="text" value="1234.56" spellcheck="false" autocomplete="off"></div>
          <button class="btn btn-primary" type="button" id="rmbCopy">复制大写</button>
        </div>
        <div class="chip-row">
          <span class="micro-label">示例</span>
          <button class="chip" type="button" data-rmb="1234.56">1234.56</button>
          <button class="chip" type="button" data-rmb="10010.05">10010.05</button>
          <button class="chip" type="button" data-rmb="0.6">0.6</button>
          <button class="chip" type="button" data-rmb="100000000">1 亿</button>
          <button class="chip" type="button" data-rmb="2026.12">2026.12</button>
          <button class="chip" type="button" data-rmb="108.03">108.03</button>
        </div>
        <div class="alert alert-error" id="rmbError" hidden></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">人民币大写</span><span class="badge badge-acid" id="rmbBadge">财务规范</span></div>
          <div class="rmb-out" id="rmbOut">—</div>
          <div class="rmb-sub" id="rmbSub">—</div>
        </div>
        <div class="stat-tiles" id="rmbStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">金额拆解</span></div><div class="kv-grid" id="rmbGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">书写规则</span></div>
            <ul class="plain-list">
              <li>中文大写金额数字应用正楷或行书填写：壹、贰、叁、肆、伍、陆、柒、捌、玖、拾、佰、仟、万、亿、元、角、分、零、整。</li>
              <li>金额到「元」为止的，在「元」之后应写「整」；有角分时可不写「整」。</li>
              <li>阿拉伯数字中间有「0」时，中文大写要写「零」；连续几个「0」只写一个「零」。</li>
              <li>本工具按财务规范自动处理中间的零与末尾的整，结果仅供参考，正式票据请人工复核。</li>
            </ul>
          </div>
        </div>
      </div>`;
    const input = $('#rmbIn', root), err = $('#rmbError', root), outEl = $('#rmbOut', root), subEl = $('#rmbSub', root), stats = $('#rmbStats', root), grid = $('#rmbGrid', root);
    const DIG = '零壹贰叁肆伍陆柒捌玖';
    const UNITS = ['仟', '佰', '拾', ''];
    const BIG = ['', '万', '亿', '兆'];
    let last = '';
    function group4(g) {
      const body = String(g).padStart(4, '0');
      let s = '', zero = false;
      for (let i = 0; i < 4; i++) {
        const d = Number(body[i]);
        if (d === 0) { if (s) zero = true; }
        else { if (zero) { s += '零'; zero = false; } s += DIG[d] + UNITS[i]; }
      }
      return s;
    }
    function intToCn(numStr) {
      numStr = numStr.replace(/^0+/, '') || '0';
      if (numStr === '0') return '零';
      const groups = [];
      for (let i = numStr.length; i > 0; i -= 4) groups.unshift(numStr.slice(Math.max(0, i - 4), i));
      if (groups.length > BIG.length) return null;
      let res = '', needZero = false;
      for (let gi = 0; gi < groups.length; gi++) {
        const g = Number(groups[gi]);
        const unit = BIG[groups.length - 1 - gi];
        if (g === 0) { if (res) needZero = true; continue; }
        if (res && (needZero || g < 1000) && !res.endsWith('零')) res += '零';
        res += group4(g) + unit;
        needZero = false;
      }
      return res;
    }
    function run() {
      err.hidden = true;
      let raw = input.value.trim().replace(/[,，\s¥￥元]/g, '');
      if (!raw) { err.textContent = '请输入金额，例如 1234.56。'; err.hidden = false; outEl.textContent = '—'; subEl.textContent = '—'; stats.innerHTML = ''; grid.innerHTML = ''; return; }
      let neg = false;
      if (raw[0] === '-') { neg = true; raw = raw.slice(1); }
      if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
        err.textContent = '金额格式不正确：请输入非负数字，最多保留两位小数（例如 1234.56）。';
        err.hidden = false; outEl.textContent = '—'; subEl.textContent = '—'; stats.innerHTML = ''; grid.innerHTML = ''; return;
      }
      const parts = raw.split('.');
      const intStr = parts[0].replace(/^0+(?=\d)/, '');
      if (intStr.length > 12) { err.textContent = '金额过大，最多支持 12 位整数（约 9999 亿）。'; err.hidden = false; outEl.textContent = '—'; subEl.textContent = '—'; stats.innerHTML = ''; grid.innerHTML = ''; return; }
      const cents = Number(((parts[1] || '').padEnd(2, '0'))) || 0;
      const jiao = Math.floor(cents / 10), fen = cents % 10;
      const intCn = intToCn(intStr);
      let cn = '';
      if (intStr !== '0') cn += intCn + '元';
      if (jiao || fen) {
        if (intStr !== '0' && !jiao) cn += '零';
        if (jiao) cn += DIG[jiao] + '角';
        if (fen) cn += DIG[fen] + '分';
      } else cn += '整';
      if (intStr === '0' && !jiao && !fen) cn = '零元整';
      if (neg) cn = '负' + cn;
      const numVal = Number(raw) * (neg ? -1 : 1);
      const norm = (neg ? '-' : '') + '¥' + numVal.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      outEl.textContent = cn; subEl.textContent = norm + '  →  ' + cn;
      last = cn;
      stats.innerHTML = K.statTiles([
        ['大写字数', String(Array.from(cn).length), '含单位与整'],
        ['整数部分', intStr + ' 元', intCn + '元'],
        ['角位', jiao ? DIG[jiao] + '角' : '0 角', '十分位'],
        ['分位', fen ? DIG[fen] + '分' : '0 分', '百分位'],
      ], 0);
      grid.innerHTML = K.kv([
        ['标准数字', norm],
        ['整数大写', intStr === '0' ? '零' : intCn + '元'],
        ['小数部分', (jiao ? DIG[jiao] + '角' : '') + (fen ? DIG[fen] + '分' : '') || '无（写整）'],
        ['分组', intStr.replace(/\B(?=(\d{4})+(?!\d))/g, ',')],
        ['大写小写', cn.toLowerCase()],
        ['是否含零', /零/.test(cn) ? '是' : '否'],
      ], true);
    }
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-rmb]') : null;
      if (chip) { input.value = chip.dataset.rmb; run(); }
    });
    input.addEventListener('input', K.debounce(run, 100));
    $('#rmbCopy', root).addEventListener('click', () => ctx.copy(last || '', last ? '人民币大写已复制' : '还没有可复制的结果'));
    run();
  };

  /* ---------- 中文数字转换 ---------- */
  BT.cnnums = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="cnnIn">输入阿拉伯数字或中文数字 <span>自动识别方向，范围 0 – 9999,9999,9999</span></label><input class="input input-mono input-lg" id="cnnIn" type="text" value="10086" spellcheck="false" autocomplete="off"></div>
          <button class="btn btn-primary" type="button" id="cnnCopy">复制结果</button>
        </div>
        <div class="chip-row">
          <span class="micro-label">示例</span>
          <button class="chip" type="button" data-cnn="10086">10086</button>
          <button class="chip" type="button" data-cnn="一千零一">一千零一</button>
          <button class="chip" type="button" data-cnn="20000000">20000000</button>
          <button class="chip" type="button" data-cnn="十万零三">十万零三</button>
          <button class="chip" type="button" data-cnn="2026">2026</button>
          <button class="chip" type="button" data-cnn="999999999">999999999</button>
        </div>
        <div class="alert alert-error" id="cnnError" hidden></div>
        <div class="stat-tiles" id="cnnStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">转换结果</span></div><div class="roman-out" id="cnnOut">—</div><div class="kv-grid" id="cnnGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">读数拆解</span></div><div id="cnnBreak"></div></div>
        </div>
        <p class="hint">支持简体与繁体常用数字字（壹贰叁…、貳參…、兩、〇），同时支持口语读法与逐位读法识别；输出采用「十」而非「一十」的简洁写法（如 10 → 十、11 → 十一、110 → 一百一十）。</p>
      </div>`;
    const input = $('#cnnIn', root), err = $('#cnnError', root), outEl = $('#cnnOut', root), stats = $('#cnnStats', root), grid = $('#cnnGrid', root), brk = $('#cnnBreak', root);
    const CN_DIG = '零一二三四五六七八九';
    const CN_WAN_UNIT = ['', '十', '百', '千'];
    const VARIANTS = { '〇': '零', '○': '零', '兩': '二', '俩': '二', '壹': '一', '貳': '二', '贰': '二', '參': '三', '叁': '三', '肆': '四', '伍': '五', '陸': '六', '陆': '六', '柒': '七', '捌': '八', '玖': '九' };
    const UNIT_MAP = { '十': 10, '百': 100, '千': 1000 };
    const BIG_MAP = { '万': 10000, '萬': 10000, '亿': 100000000, '億': 100000000 };
    let last = '';
    function sectionToCn(n) {
      let s = '', zero = false;
      const str = String(n);
      for (let i = 0; i < str.length; i++) {
        const d = Number(str[i]), pos = str.length - 1 - i;
        if (d === 0) { if (s) zero = true; }
        else { if (zero) { s += '零'; zero = false; } s += CN_DIG[d] + CN_WAN_UNIT[pos]; }
      }
      return s;
    }
    function toCn(n) {
      if (n === 0) return '零';
      const yi = Math.floor(n / 1e8), wan = Math.floor((n % 1e8) / 1e4), ge = n % 1e4;
      let s = '';
      if (yi) s += sectionToCn(yi) + '亿';
      if (wan) { if (yi && wan < 1000) s += '零'; s += sectionToCn(wan) + '万'; }
      if (ge) { if ((yi || wan) && ge < 1000) s += '零'; s += sectionToCn(ge); }
      return s.replace(/^一十/, '十');
    }
    function cnToNum(raw) {
      let s = raw.trim();
      for (const k of Object.keys(VARIANTS)) s = s.split(k).join(VARIANTS[k]);
      if (!s) return { error: '请输入内容。' };
      let total = 0, section = 0, number = 0, any = false;
      let lastUnit = 0;
      for (const ch of Array.from(s)) {
        const d = CN_DIG.indexOf(ch);
        if (d >= 0) { number = d; any = true; continue; }
        if (UNIT_MAP[ch]) {
          const u = UNIT_MAP[ch];
          if (number === 0 && (ch === '十')) number = 1;
          if (number === 0) return { error: '单位「' + ch + '」前缺少数字。' };
          section += number * u; number = 0; lastUnit = u; any = true; continue;
        }
        if (BIG_MAP[ch]) {
          const u = BIG_MAP[ch];
          section += number;
          if (section === 0) return { error: '「' + ch + '」前缺少有效数字段。' };
          if (u === 10000) { total += section * 10000; section = 0; }
          else { total = (total + section) * 100000000; section = 0; }
          number = 0; lastUnit = u; any = true; continue;
        }
        if (/\s/.test(ch)) continue;
        return { error: '无法识别的字符「' + ch + '」，仅支持中文数字与单位（零一二三四五六七八九十百千万亿）。' };
      }
      if (!any) return { error: '没有可识别的中文数字。' };
      const val = total + section + number;
      if (!Number.isSafeInteger(val) || val > 9999999999999) return { error: '数值超出支持范围（最大 9999999999999）。' };
      return { value: val };
    }
    function run() {
      err.hidden = true;
      const raw = input.value.trim().replace(/[,，_\s]/g, '');
      if (!raw) { err.textContent = '请输入数字。'; err.hidden = false; outEl.textContent = '—'; stats.innerHTML = ''; grid.innerHTML = ''; brk.innerHTML = ''; return; }
      let num, cn, dir;
      if (/^-?\d+$/.test(raw)) {
        num = parseInt(raw, 10); dir = 'toCn';
        if (num < 0 || num > 9999999999999) { err.textContent = '请输入 0 到 9999999999999 之间的整数。'; err.hidden = false; outEl.textContent = '—'; stats.innerHTML = ''; grid.innerHTML = ''; brk.innerHTML = ''; return; }
        cn = toCn(num);
        // 逐位读法
        const digitsRead = Array.from(String(num)).map((c) => CN_DIG[Number(c)]).join('').replace(/^零+/, '') || '零';
        last = cn;
        outEl.textContent = cn;
        stats.innerHTML = K.statTiles([
          ['阿拉伯数字', String(num), num.toLocaleString('zh-CN') + '（千分位）'],
          ['中文读法', cn, Array.from(cn).length + ' 个字'],
          ['逐位读法', digitsRead, '适合编号 / 年份'],
          ['数位长度', String(String(num).length) + ' 位', '最高位 ' + (CN_WAN_UNIT[String(num).length - 1] || '')],
        ], 1);
        const yi = Math.floor(num / 1e8), wan = Math.floor((num % 1e8) / 1e4), ge = num % 1e4;
        grid.innerHTML = K.kv([
          ['亿级', yi ? sectionToCn(yi) + '亿' : '0'],
          ['万级', wan ? sectionToCn(wan) + '万' : '0'],
          ['个级', ge ? sectionToCn(ge) : '0'],
          ['千分位', num.toLocaleString('zh-CN')],
          ['大写（财务）', Array.from(String(num)).map((c) => '零壹贰叁肆伍陆柒捌玖'[Number(c)]).join('')],
          ['是否为整十', num % 10 === 0 ? '是' : '否'],
        ], true);
        brk.innerHTML = K.table(['数级', '数值', '读法'], [['亿级', String(yi), yi ? sectionToCn(yi) + '亿' : '—'], ['万级', String(wan), wan ? sectionToCn(wan) + '万' : '—'], ['个级', String(ge), ge ? sectionToCn(ge) : '—']].map((r) => `<tr><td>${r[0]}</td><td class="mono">${r[1]}</td><td>${esc(r[2])}</td></tr>`).join(''));
      } else {
        const r = cnToNum(raw);
        if (r.error) { err.textContent = r.error; err.hidden = false; outEl.textContent = '—'; stats.innerHTML = ''; grid.innerHTML = ''; brk.innerHTML = ''; return; }
        num = r.value; cn = toCn(num); dir = 'toNum'; last = String(num);
        outEl.textContent = String(num);
        stats.innerHTML = K.statTiles([
          ['中文原文', raw, raw.length + ' 个字符'],
          ['阿拉伯数字', String(num), num.toLocaleString('zh-CN') + '（千分位）'],
          ['规范读法', cn, Array.from(cn).length + ' 个字'],
          ['千分位', num.toLocaleString('zh-CN'), '国际写法'],
        ], 1);
        let yi = Math.floor(num / 1e8), wan = Math.floor((num % 1e8) / 1e4), ge = num % 1e4;
        grid.innerHTML = K.kv([
          ['亿级', String(yi)], ['万级', String(wan)], ['个级', String(ge)],
          ['数位', String(String(num).length) + ' 位'], ['是否含零', /零/.test(cn) ? '是' : '否'], ['十六进制', num.toString(16).toUpperCase()],
        ], true);
        brk.innerHTML = K.table(['数级', '数值', '读法'], [['亿级', String(yi), yi ? sectionToCn(yi) + '亿' : '—'], ['万级', String(wan), wan ? sectionToCn(wan) + '万' : '—'], ['个级', String(ge), ge ? sectionToCn(ge) : '—']].map((r) => `<tr><td>${r[0]}</td><td class="mono">${r[1]}</td><td>${esc(r[2])}</td></tr>`).join(''));
      }
    }
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-cnn]') : null;
      if (chip) { input.value = chip.dataset.cnn; run(); }
    });
    input.addEventListener('input', K.debounce(run, 100));
    $('#cnnCopy', root).addEventListener('click', () => ctx.copy(last || '', last ? '转换结果已复制' : '还没有可复制的结果'));
    run();
  };

  /* ---------- URL 编码解码 ---------- */
  BT.urlcodec = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'ucd',
      inputLabel: '原始文本 / 编码结果',
      outputLabel: '输出结果',
      inputMono: false, outputMono: false,
      tall: true,
      defaultInput: '打开百宝箱：https://cfi.ccwu.cc/search?q=IP 查询&lang=zh-CN#tools',
      placeholder: '输入 URL 或文本，例如：https://cfi.ccwu.cc/?q=工具 或 %E5%B7%A5%E5%85%B7',
      options: [
        { id: 'ucdMode', type: 'select', label: '处理方式', def: 'encodeURIComponent', choices: [['encodeURIComponent', 'encodeURIComponent（编码参数值）'], ['encodeURI', 'encodeURI（编码完整 URL）'], ['decodeURIComponent', 'decodeURIComponent（解码参数值）'], ['decodeURI', 'decodeURI（解码完整 URL）']] },
      ],
      run(input, o) {
        try {
          const out = encodeURIComponent === window[o.ucdMode] ? window[o.ucdMode](input) : window[o.ucdMode](input);
          const pct = (out.match(/%[0-9A-F]{2}/gi) || []).length;
          const modeLabel = { encodeURIComponent: '编码参数值', encodeURI: '编码完整 URL', decodeURIComponent: '解码参数值', decodeURI: '解码完整 URL' }[o.ucdMode];
          return {
            out,
            inMeta: input.length + ' 字符',
            outMeta: out.length + ' 字符',
            stats: [
              ['处理方式', modeLabel, o.ucdMode],
              ['百分号序列', String(pct), '输出中 %XX 数量'],
              ['输入长度', String(input.length), K.fmtBytes(K.bytes(input).length)],
              ['输出长度', String(out.length), (out.length - input.length >= 0 ? '+' : '') + (out.length - input.length) + ' 字符'],
            ],
            notice: 'encodeURIComponent 会编码 & = ? / # 等分隔符，适合拼接单个查询参数值；encodeURI 保留 URL 结构符号，适合编码整条链接中的中文与空格。',
          };
        } catch (e) {
          return { out: '', error: '编码/解码失败：URI 格式不完整（可能存在单独的 % 或非法 UTF-8 序列）。' + (e && e.message ? ' ' + e.message : ''), stats: [] };
        }
      },
    });
  };

  /* ---------- HTML 实体编解码 ---------- */
  BT.htmlent = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'hme',
      inputLabel: '原始内容',
      outputLabel: '转换结果',
      defaultInput: '<div class="box">打开百宝箱 & 解决小麻烦 — "cfi.ccwu.cc"</div>\n© 2026 百宝箱',
      placeholder: '输入 HTML 片段或包含实体的文本，例如 &lt;p&gt;你好&lt;/p&gt;',
      options: [
        { id: 'hmeMode', type: 'select', label: '转换方向', def: 'encode', choices: [['encode', '编码：特殊字符 → 实体'], ['decode', '解码：实体 → 原始字符']] },
        { id: 'hmeAll', type: 'check', label: '编码时同时转义非 ASCII 字符', def: false },
        { id: 'hmeNbsp', type: 'check', label: '将连续空格编码为 &amp;nbsp;', def: false },
      ],
      run(input, o) {
        if (o.hmeMode === 'encode') {
          let out = '', count = 0;
          const CHARS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
          const arr = Array.from(input);
          arr.forEach((ch, i) => {
            if (CHARS[ch]) { out += CHARS[ch]; count++; }
            else if (o.hmeAll && ch.codePointAt(0) > 127) { out += '&#x' + ch.codePointAt(0).toString(16).toUpperCase() + ';'; count++; }
            else if (o.hmeNbsp && ch === ' ' && arr[i - 1] === ' ') { out += '&nbsp;'; count++; }
            else out += ch;
          });
          return {
            out, inMeta: arr.length + ' 字符', outMeta: out.length + ' 字符',
            stats: [['转换方向', '编码', '特殊字符 → 实体'], ['替换数量', String(count), '共生成实体'], ['输出长度', String(out.length), (out.length - input.length >= 0 ? '+' : '') + (out.length - input.length) + ' 字符'], ['转义范围', o.hmeAll ? '5 个特殊字符 + 非 ASCII' : '5 个特殊字符', '& < > " \'']],
            notice: '默认只转义 & < > " \' 五个字符，足以安全插入 HTML 文本与属性；勾选「非 ASCII」后中文与 Emoji 也会转为十六进制数字实体。',
          };
        }
        let count = 0;
        const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00A0', copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–', laquo: '«', raquo: '»', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', times: '×', divide: '÷', deg: '°', yen: '¥', euro: '€', pound: '£', cent: '¢', sect: '§', para: '¶', middot: '·', bull: '•' };
        const out = input.replace(/&(#[xX][0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);/g, (m, body) => {
          let r = m;
          if (body[0] === '#') {
            const cp = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
            if (Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff) { r = String.fromCodePoint(cp); count++; }
          } else if (Object.prototype.hasOwnProperty.call(NAMED, body.toLowerCase())) { r = NAMED[body.toLowerCase()]; count++; }
          return r;
        });
        return {
          out, inMeta: input.length + ' 字符', outMeta: out.length + ' 字符',
          stats: [['转换方向', '解码', '实体 → 原始字符'], ['成功替换', String(count), '支持的命名与数字实体'], ['输出长度', String(out.length), (out.length - input.length >= 0 ? '+' : '') + (out.length - input.length) + ' 字符'], ['剩余实体', String((out.match(/&[a-zA-Z#][a-zA-Z0-9]*;/g) || []).length), '未识别的实体会原样保留']],
          notice: '支持十进制 &#123;、十六进制 &#x1F600; 数字实体与常见命名实体（amp、lt、gt、quot、apos、nbsp、copy、mdash、hellip 等）；不认识的实体会保持原样。',
        };
      },
    });
  };

  /* ---------- JSON ↔ CSV ---------- */
  BT.jsoncsv = function (root, ctx) {
    const SAMPLE_JSON = JSON.stringify([{ id: 1, name: 'IP 查询', box: 'net', path: '/ip', tags: '网络, IP' }, { id: 2, name: 'JSON 格式化', box: 'dev', path: '/json', tags: '开发, 格式化' }, { id: 3, name: '密码生成器', box: 'safe', path: '/password', tags: '安全' }], null, 2);
    const SAMPLE_CSV = 'id,name,box,path,tags\n1,IP 查询,net,/ip,"网络, IP"\n2,JSON 格式化,dev,/json,"开发, 格式化"\n3,密码生成器,safe,/password,安全';
    root.innerHTML = `
      <div class="panel">
        <div class="panel-row">
          <div class="seg" id="jcModes"><button class="is-active" type="button" data-jc="j2c">JSON → CSV</button><button type="button" data-jc="c2j">CSV → JSON</button></div>
          <div class="panel-actions">
            <button class="btn btn-primary btn-sm" type="button" id="jcCopy">复制结果</button>
            <button class="btn btn-ghost btn-sm" type="button" id="jcSwap">反转输入 / 输出</button>
            <button class="btn btn-ghost btn-sm" type="button" id="jcSample">载入示例</button>
            <button class="btn btn-ghost btn-sm" type="button" id="jcClear">清空</button>
          </div>
        </div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="jcSep">CSV 分隔符</label><select class="select select-sm" id="jcSep"><option value=",">逗号 ,</option><option value=";">分号 ;</option><option value="&#9;">制表符 Tab</option><option value="|">竖线 |</option></select></div>
          <label class="switch" for="jcFlatten"><input type="checkbox" id="jcFlatten" checked><span class="switch-track" aria-hidden="true"></span><span>嵌套对象用点号展开（JSON → CSV）</span></label>
          <label class="switch" for="jcInfer"><input type="checkbox" id="jcInfer" checked><span class="switch-track" aria-hidden="true"></span><span>自动推断数字 / 布尔 / null（CSV → JSON）</span></label>
          <label class="switch" for="jcheader"><input type="checkbox" id="jcheader" checked><span class="switch-track" aria-hidden="true"></span><span>首行作为字段名</span></label>
        </div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="jcIn" id="jcInLabel">JSON 输入</label><textarea class="textarea textarea-mono" id="jcIn" style="min-height:200px" spellcheck="false"></textarea></div>
          <div class="field"><label class="field-label" for="jcOut">CSV 输出</label><textarea class="textarea textarea-mono" id="jcOut" readonly style="min-height:200px" spellcheck="false"></textarea></div>
        </div>
        <div class="alert alert-error" id="jcError" hidden></div>
        <div class="stat-tiles" id="jcStats"></div>
        <p class="hint">CSV 导出遵循 RFC 4180：包含分隔符、双引号或换行的单元格会用双引号包裹，内部双引号写两次；嵌套对象在 JSON 输入时默认用 <code>a.b.c</code> 展开，数组会转成 JSON 字符串。</p>
      </div>`;
    const input = $('#jcIn', root), out = $('#jcOut', root), err = $('#jcError', root), stats = $('#jcStats', root), inLabel = $('#jcInLabel', root);
    let mode = 'j2c', last = '';
    function flatten(obj, prefix, target) {
      Object.keys(obj).forEach((k) => {
        const v = obj[k], key = prefix ? prefix + '.' + k : k;
        if (v && typeof v === 'object' && !Array.isArray(v) && $('#jcFlatten', root).checked) flatten(v, key, target);
        else target[key] = v;
      });
    }
    function escCell(v, sep) {
      if (v === null || v === undefined) return '';
      let s = typeof v === 'object' ? JSON.stringify(v) : String(v);
      if (s.indexOf('"') >= 0 || s.indexOf('\n') >= 0 || s.indexOf('\r') >= 0 || s.indexOf(sep) >= 0) s = '"' + s.replace(/"/g, '""') + '"';
      return s;
    }
    function parseCsv(text, sep) {
      const rows = []; let row = [], cell = '', inQ = false, i = 0;
      while (i < text.length) {
        const c = text[i];
        if (inQ) {
          if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i += 2; continue; } inQ = false; i++; continue; }
          cell += c; i++; continue;
        }
        if (c === '"') { inQ = true; i++; continue; }
        if (c === sep) { row.push(cell); cell = ''; i++; continue; }
        if (c === '\r') { i++; continue; }
        if (c === '\n') { row.push(cell); cell = ''; if (row.some((x) => x !== '')) rows.push(row); row = []; i++; continue; }
        cell += c; i++;
      }
      if (cell !== '' || row.length) { row.push(cell); if (row.some((x) => x !== '')) rows.push(row); }
      return rows;
    }
    function inferVal(s) {
      if (!/^jcInfer$/.test('jcInfer') || !$('#jcInfer', root).checked) return s;
      const t = s.trim();
      if (t === '') return '';
      if (t === 'null') return null;
      if (t === 'true') return true;
      if (t === 'false') return false;
      if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(t)) { const n = Number(t); if (Number.isSafeInteger(n) || !Number.isInteger(n)) return n; }
      return s;
    }
    function run() {
      err.hidden = true;
      const sep = $('#jcSep', root).value;
      const src = input.value.trim();
      if (!src) { out.value = ''; stats.innerHTML = ''; last = ''; return; }
      try {
        if (mode === 'j2c') {
          let data;
          try { data = JSON.parse(src); } catch (e) { throw new Error('JSON 解析失败：' + e.message); }
          let rows;
          if (Array.isArray(data)) rows = data.map((r) => (r && typeof r === 'object' && !Array.isArray(r)) ? (() => { const t = {}; flatten(r, '', t); return t; })() : { value: r });
          else if (data && typeof data === 'object') { const t = {}; flatten(data, '', t); rows = [t]; }
          else rows = [{ value: data }];
          if (!rows.length) { out.value = ''; stats.innerHTML = ''; return; }
          const headers = [];
          rows.forEach((r) => Object.keys(r).forEach((k) => { if (headers.indexOf(k) < 0) headers.push(k); }));
          const lines = [headers.map((h) => escCell(h, sep)).join(sep)];
          rows.forEach((r) => lines.push(headers.map((h) => escCell(r[h], sep)).join(sep)));
          out.value = lines.join('\n'); last = out.value;
          stats.innerHTML = K.statTiles([
            ['模式', 'JSON → CSV', 'RFC 4180 转义'],
            ['数据行数', String(rows.length), '不含表头'],
            ['字段数', String(headers.length), '所有行键的并集'],
            ['输出大小', K.fmtBytes(K.bytes(out.value).length), out.value.split('\n').length + ' 行'],
          ], 0);
        } else {
          const rows = parseCsv(src, sep);
          if (!rows.length) throw new Error('没有解析到任何 CSV 数据行。');
          const hasHeader = $('#jcheader', root).checked;
          const headers = hasHeader ? rows[0].map((h, i) => h.trim() || 'col' + (i + 1)) : rows[0].map((_, i) => 'col' + (i + 1));
          const body = hasHeader ? rows.slice(1) : rows;
          const list = body.map((r) => { const o = {}; headers.forEach((h, i) => { o[h] = inferVal(r[i] == null ? '' : r[i]); }); return o; });
          out.value = JSON.stringify(list, null, 2); last = out.value;
          stats.innerHTML = K.statTiles([
            ['模式', 'CSV → JSON', '输出对象数组'],
            ['数据行数', String(list.length), '不含表头'],
            ['字段数', String(headers.length), hasHeader ? '来自首行表头' : '自动编号 col1…'],
            ['类型推断', $('#jcInfer', root).checked ? '已开启' : '全部字符串', $('#jcInfer', root).checked ? '数字 / 布尔 / null' : '保持原文'],
          ], 0);
        }
      } catch (e) {
        out.value = ''; last = ''; err.textContent = e.message || '转换失败'; err.hidden = false; stats.innerHTML = '';
      }
    }
    $('#jcModes', root).addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-jc]') : null;
      if (!b) return;
      mode = b.dataset.jc;
      $$('[data-jc]', root).forEach((x) => x.classList.toggle('is-active', x === b));
      inLabel.textContent = mode === 'j2c' ? 'JSON 输入' : 'CSV 输入';
      $('#jcOut', root).previousElementSibling.querySelector('.field-label') && (out.previousElementSibling.textContent = mode === 'j2c' ? 'CSV 输出' : 'JSON 输出');
      input.value = mode === 'j2c' ? SAMPLE_JSON : SAMPLE_CSV;
      run();
    });
    input.addEventListener('input', K.debounce(run, 180));
    root.addEventListener('change', (e) => { if (e.target instanceof Element && (e.target.closest('.opt-bar'))) run(); });
    $('#jcSwap', root).addEventListener('click', () => {
      const prev = out.value;
      mode = mode === 'j2c' ? 'c2j' : 'j2c';
      $$('[data-jc]', root).forEach((x) => x.classList.toggle('is-active', x.dataset.jc === mode));
      inLabel.textContent = mode === 'j2c' ? 'JSON 输入' : 'CSV 输入';
      out.previousElementSibling.textContent = mode === 'j2c' ? 'CSV 输出' : 'JSON 输出';
      input.value = prev || (mode === 'j2c' ? SAMPLE_JSON : SAMPLE_CSV);
      run();
    });
    $('#jcCopy', root).addEventListener('click', () => ctx.copy(last || '', last ? '转换结果已复制' : '还没有可复制的结果'));
    $('#jcSample', root).addEventListener('click', () => { input.value = mode === 'j2c' ? SAMPLE_JSON : SAMPLE_CSV; run(); });
    $('#jcClear', root).addEventListener('click', () => { input.value = ''; out.value = ''; stats.innerHTML = ''; err.hidden = true; last = ''; input.focus(); });
    input.value = SAMPLE_JSON;
    run();
  };

  /* ---------- URL 参数 ↔ JSON ---------- */
  BT.queryjson = function (root, ctx) {
    const SAMPLE_Q = 'https://cfi.ccwu.cc/search?q=IP%20%E6%9F%A5%E8%AF%A2&page=2&sort=desc&tag=tools&tag=network&filter[box]=net&filter[free]=true';
    const SAMPLE_J = JSON.stringify({ q: 'IP 查询', page: 2, sort: 'desc', tag: ['tools', 'network'], filter: { box: 'net', free: true } }, null, 2);
    root.innerHTML = `
      <div class="panel">
        <div class="panel-row">
          <div class="seg" id="qjModes"><button class="is-active" type="button" data-qj="q2j">Query → JSON</button><button type="button" data-qj="j2q">JSON → Query</button></div>
          <div class="panel-actions">
            <button class="btn btn-primary btn-sm" type="button" id="qjCopy">复制结果</button>
            <button class="btn btn-ghost btn-sm" type="button" id="qjSample">载入示例</button>
            <button class="btn btn-ghost btn-sm" type="button" id="qjClear">清空</button>
          </div>
        </div>
        <div class="opt-bar">
          <label class="switch" for="qjBracket"><input type="checkbox" id="qjBracket" checked><span class="switch-track" aria-hidden="true"></span><span>解析 / 生成方括号嵌套（a[b]=c）</span></label>
          <label class="switch" for="qjEncode"><input type="checkbox" id="qjEncode" checked><span class="switch-track" aria-hidden="true"></span><span>输出时进行 URL 编码</span></label>
          <label class="switch" for="qjArrayBracket"><input type="checkbox" id="qjArrayBracket"><span class="switch-track" aria-hidden="true"></span><span>数组使用 a[]= 形式</span></label>
        </div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="qjIn" id="qjInLabel">URL 或查询字符串</label><textarea class="textarea textarea-mono" id="qjIn" style="min-height:180px" spellcheck="false"></textarea></div>
          <div class="field"><label class="field-label" for="qjOut">JSON 输出</label><textarea class="textarea textarea-mono" id="qjOut" readonly style="min-height:180px" spellcheck="false"></textarea></div>
        </div>
        <div class="alert alert-error" id="qjError" hidden></div>
        <div class="stat-tiles" id="qjStats"></div>
        <p class="hint">支持完整 URL、带 <code>?</code> 的查询串和纯 <code>a=1&amp;b=2</code> 文本；同名参数自动合并为数组，<code>a[b]=c</code> 会生成嵌套对象，<code>a[]=1</code> 强制为数组。</p>
      </div>`;
    const input = $('#qjIn', root), out = $('#qjOut', root), err = $('#qjError', root), stats = $('#qjStats', root), inLabel = $('#qjInLabel', root), outLabel = out.previousElementSibling;
    let mode = 'q2j', last = '';
    function parseQuery(qs) {
      const useBracket = $('#qjBracket', root).checked;
      const result = {};
      new URLSearchParams(qs).forEach((value, rawKey) => {
        if (!useBracket || rawKey.indexOf('[') < 0) {
          if (Object.prototype.hasOwnProperty.call(result, rawKey)) {
            if (Array.isArray(result[rawKey])) result[rawKey].push(value);
            else result[rawKey] = [result[rawKey], value];
          } else result[rawKey] = value;
          return;
        }
        const m = rawKey.match(/^([^\[\]]+)((?:\[[^\[\]]*\])+)$/);
        if (!m) { result[rawKey] = value; return; }
        const parts = m[2].slice(1, -1).split('][');
        let cur = result; const rootKey = m[1];
        if (!cur[rootKey] || typeof cur[rootKey] !== 'object') cur[rootKey] = /^\d+$/.test(parts[0]) || parts[0] === '' ? [] : {};
        cur = cur[rootKey];
        for (let i = 0; i < parts.length; i++) {
          const key = parts[i], lastPart = i === parts.length - 1;
          if (lastPart) {
            if (key === '') cur.push(value);
            else if (cur[key] === undefined) cur[key] = value;
            else if (Array.isArray(cur[key])) cur[key].push(value);
            else cur[key] = [cur[key], value];
          } else {
            const nextKey = parts[i + 1];
            const wantArr = nextKey === '' || /^\d+$/.test(nextKey);
            if (cur[key] == null || typeof cur[key] !== 'object') cur[key] = wantArr ? [] : {};
            cur = cur[key];
          }
        }
      });
      return result;
    }
    function buildQuery(obj) {
      const encode = $('#qjEncode', root).checked, useBracket = $('#qjBracket', root).checked, arrBracket = $('#qjArrayBracket', root).checked;
      const enc = (s) => encode ? encodeURIComponent(s) : s;
      const pairs = [];
      const walk = (val, key) => {
        if (val === null || val === undefined) { pairs.push([key, '']); return; }
        if (Array.isArray(val)) { val.forEach((v) => { if (v !== null && typeof v === 'object') walk(v, key + '[]'); else pairs.push([arrBracket ? key + '[]' : key, String(v)]); }); return; }
        if (typeof val === 'object') { Object.keys(val).forEach((k) => { const nk = useBracket ? key + '[' + k + ']' : (key ? key + '.' + k : k); walk(val[k], nk); }); return; }
        pairs.push([key, String(val)]);
      };
      Object.keys(obj).forEach((k) => walk(obj[k], k));
      return pairs.map(([k, v]) => enc(k) + '=' + enc(v)).join('&');
    }
    function run() {
      err.hidden = true;
      const src = input.value.trim();
      if (!src) { out.value = ''; stats.innerHTML = ''; last = ''; return; }
      try {
        if (mode === 'q2j') {
          const qIdx = src.indexOf('?');
          let qs = qIdx >= 0 ? src.slice(qIdx + 1) : src;
          const hIdx = qs.indexOf('#'); if (hIdx >= 0) qs = qs.slice(0, hIdx);
          const obj = parseQuery(qs);
          out.value = JSON.stringify(obj, null, 2); last = out.value;
          const keys = Object.keys(obj), flat = Object.values(obj).filter((v) => !Array.isArray(v));
          stats.innerHTML = K.statTiles([
            ['顶层字段', String(keys.length), '合并同名参数后'],
            ['参数总数', String(Array.from(new URLSearchParams(qs)).length), '原始键值对'],
            ['数组字段', String(Object.values(obj).filter((v) => Array.isArray(v)).length), '同名参数或 [] 语法'],
            ['JSON 大小', K.fmtBytes(K.bytes(out.value).length), out.value.split('\n').length + ' 行'],
          ], 0);
        } else {
          let obj;
          try { obj = JSON.parse(src); } catch (e) { throw new Error('JSON 解析失败：' + e.message); }
          if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('JSON 顶层需要是对象，例如 {"q":"工具","page":1}。');
          const qs = buildQuery(obj);
          out.value = qs; last = qs;
          stats.innerHTML = K.statTiles([
            ['参数总数', String(qs ? qs.split('&').length : 0), '编码为 key=value'],
            ['字符长度', String(qs.length), K.fmtBytes(K.bytes(qs).length)],
            ['URL 编码', $('#qjEncode', root).checked ? '开启' : '关闭', $('#qjEncode', root).checked ? 'encodeURIComponent' : '保留原文'],
            ['完整 URL 示例', 'https://cfi.ccwu.cc/?' + (qs.length > 30 ? qs.slice(0, 30) + '…' : qs), '可直接复制拼接'],
          ], 1);
        }
      } catch (e) { out.value = ''; last = ''; err.textContent = e.message || '转换失败'; err.hidden = false; stats.innerHTML = ''; }
    }
    $('#qjModes', root).addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-qj]') : null;
      if (!b) return;
      mode = b.dataset.qj;
      $$('[data-qj]', root).forEach((x) => x.classList.toggle('is-active', x === b));
      inLabel.textContent = mode === 'q2j' ? 'URL 或查询字符串' : 'JSON 对象';
      outLabel.textContent = mode === 'q2j' ? 'JSON 输出' : '查询字符串输出';
      input.value = mode === 'q2j' ? SAMPLE_Q : SAMPLE_J;
      run();
    });
    input.addEventListener('input', K.debounce(run, 160));
    root.addEventListener('change', (e) => { if (e.target instanceof Element && e.target.closest('.opt-bar')) run(); });
    $('#qjCopy', root).addEventListener('click', () => ctx.copy(last || '', last ? '结果已复制' : '还没有可复制的结果'));
    $('#qjSample', root).addEventListener('click', () => { input.value = mode === 'q2j' ? SAMPLE_Q : SAMPLE_J; run(); });
    $('#qjClear', root).addEventListener('click', () => { input.value = ''; out.value = ''; stats.innerHTML = ''; err.hidden = true; last = ''; input.focus(); });
    input.value = SAMPLE_Q;
    run();
  };

  /* ---------- JSON 转 Go Struct ---------- */
  BT.json2go = function (root, ctx) {
    const SAMPLE = JSON.stringify({ id: 1024, name: 'cfi.ccwu.cc', active: true, score: 98.5, meta: { tools: 332, boxes: 14, tags: ['tools', 'pixel'] }, owner: { name: 'WZ', email: 'hi@cfi.ccwu.cc' }, note: null, items: [{ sku: 'A-1', price: 19.9, stock: 3 }] }, null, 2);
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="jgRoot">根结构体名</label><input class="input input-sm input-mono" id="jgRoot" type="text" value="Root" spellcheck="false"></div>
          <div class="field opt-field"><label class="field-label" for="jgPkg">package 名</label><input class="input input-sm input-mono" id="jgPkg" type="text" value="model" spellcheck="false"></div>
          <label class="switch" for="jgTags"><input type="checkbox" id="jgTags" checked><span class="switch-track" aria-hidden="true"></span><span>生成 json tag</span></label>
          <label class="switch" for="jgOmit"><input type="checkbox" id="jgOmit"><span class="switch-track" aria-hidden="true"></span><span>添加 omitempty</span></label>
          <label class="switch" for="jgPtr"><input type="checkbox" id="jgPtr" checked><span class="switch-track" aria-hidden="true"></span><span>可空字段使用指针</span></label>
        </div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="jgIn">JSON 输入</label><textarea class="textarea textarea-mono" id="jgIn" style="min-height:220px" spellcheck="false"></textarea></div>
          <div class="field"><label class="field-label" for="jgOut">Go 代码输出</label><textarea class="textarea textarea-mono" id="jgOut" readonly style="min-height:220px" spellcheck="false"></textarea></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="jgCopy">复制 Go 代码</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jgDownload">下载 .go</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jgSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jgClear">清空</button>
        </div>
        <div class="alert alert-error" id="jgError" hidden></div>
        <div class="stat-tiles" id="jgStats"></div>
        <p class="hint">数组元素会合并类型：同构对象合并字段、数字统一为 float64 或 int64，混合类型回退为 <code>any</code>；字段名自动转为大驼峰导出名，原始 JSON key 写入 <code>json:"…"</code> 标签。</p>
      </div>`;
    const input = $('#jgIn', root), out = $('#jgOut', root), err = $('#jgError', root), stats = $('#jgStats', root);
    function goName(s) { return String(s || '').replace(/[^A-Za-z0-9]+/g, ' ').trim().split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('') || 'Field'; }
    function singular(s) { const w = goName(s); if (/ies$/.test(w)) return w.slice(0, -3) + 'Y'; if (/(ses|xes|ches|shes)$/.test(w)) return w.slice(0, -2); if (/s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1); return w; }
    function run() {
      err.hidden = true;
      let data;
      try { data = JSON.parse(input.value); } catch (e) { err.textContent = 'JSON 解析失败：' + e.message; err.hidden = false; out.value = ''; stats.innerHTML = ''; return; }
      const rootName = goName($('#jgRoot', root).value || 'Root');
      const pkg = ($('#jgPkg', root).value || 'model').replace(/[^A-Za-z0-9_]/g, '') || 'model';
      const wantTags = $('#jgTags', root).checked, wantOmit = $('#jgOmit', root).checked, wantPtr = $('#jgPtr', root).checked;
      const decls = [], usedNames = new Set();
      let structCount = 0, fieldCount = 0, nullableCount = 0;
      function uniqueName(base) { let n = base || 'Item', i = 2; while (usedNames.has(n)) n = base + i++; usedNames.add(n); return n; }
      function kindOf(v) {
        if (v === null) return { t: 'null' };
        if (Array.isArray(v)) return { t: 'array', v };
        if (typeof v === 'object') return { t: 'object', v };
        if (typeof v === 'string') return { t: 'string' };
        if (typeof v === 'boolean') return { t: 'bool' };
        if (typeof v === 'number') return Number.isInteger(v) ? { t: 'int' } : { t: 'float' };
        return { t: 'any' };
      }
      function mergeKinds(kinds) {
        const types = kinds.map((k) => k.t);
        const uniq = Array.from(new Set(types));
        if (uniq.length === 1) return kinds[0];
        if (uniq.every((t) => ['int', 'float'].indexOf(t) >= 0)) return { t: 'float' };
        if (uniq.every((t) => ['object'].indexOf(t) >= 0)) return { t: 'object', v: Object.assign({}, ...kinds.map((k) => k.v)) };
        return { t: 'any' };
      }
      function exprOf(value, hint) {
        const k = kindOf(value);
        if (k.t === 'null') { nullableCount++; return wantPtr ? '*any' : 'any'; }
        if (k.t === 'string') return 'string';
        if (k.t === 'bool') return 'bool';
        if (k.t === 'int') return 'int64';
        if (k.t === 'float') return 'float64';
        if (k.t === 'array') {
          if (!k.v.length) return '[]any';
          const merged = mergeKinds(k.v.map(kindOf));
          const elemName = uniqueName(singular(hint));
          return '[]' + typeForMerged(merged, elemName);
        }
        if (k.t === 'object') {
          const name = uniqueName(goName(hint));
          buildStruct(name, value);
          const allNull = Object.values(value).every((v) => v === null);
          if (allNull && wantPtr) return '*' + name;
          return name;
        }
        return 'any';
      }
      function typeForMerged(merged, hintName) {
        if (merged.t === 'object') {
          // merge keys from all array elements
          const acc = {};
          Object.keys(merged.v).forEach((k) => { acc[k] = merged.v[k]; });
          buildStruct(hintName, acc);
          return hintName;
        }
        if (merged.t === 'array') return '[]any';
        if (merged.t === 'null') { nullableCount++; return 'any'; }
        if (merged.t === 'int') return 'int64';
        if (merged.t === 'float') return 'float64';
        if (merged.t === 'string') return 'string';
        if (merged.t === 'bool') return 'bool';
        return 'any';
      }
      function buildStruct(name, obj) {
        const lines = [];
        Object.keys(obj).forEach((k) => {
          const v = obj[k];
          const fname = goName(k);
          let gtype = exprOf(v, singular(k));
          const tagParts = [k];
          if (wantOmit && (v === null || v === undefined)) tagParts.push('omitempty');
          let line = `\t${fname} ${gtype}`;
          if (wantTags) line += ' `json:"' + tagParts.join(',') + '"`';
          lines.push(line);
          fieldCount++;
        });
        decls.push(`type ${name} struct {\n${lines.join('\n')}\n}`);
        structCount++;
      }
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        buildStruct(rootName, data);
      } else if (Array.isArray(data)) {
        const elemType = exprOf(data, rootName);
        decls.push(`type ${rootName} = ${elemType}`);
      } else {
        decls.push(`type ${rootName} = ${exprOf(data, rootName)}`);
      }
      out.value = `package ${pkg}\n\n` + decls.join('\n\n') + '\n';
      stats.innerHTML = K.statTiles([
        ['结构体数量', String(structCount), '嵌套对象自动拆分'],
        ['字段总数', String(fieldCount), '所有结构体合计'],
        ['可空字段', String(nullableCount), wantPtr ? '使用指针类型' : '使用 any'],
        ['输出行数', String(out.value.split('\n').length), K.fmtBytes(K.bytes(out.value).length)],
      ], 0);
    }
    input.addEventListener('input', K.debounce(run, 220));
    ['#jgRoot', '#jgPkg', '#jgTags', '#jgOmit', '#jgPtr'].forEach((sel) => $(sel, root).addEventListener(sel === '#jgRoot' || sel === '#jgPkg' ? 'input' : 'change', K.debounce(run, 100)));
    $('#jgCopy', root).addEventListener('click', () => ctx.copy(out.value, 'Go 代码已复制'));
    $('#jgDownload', root).addEventListener('click', () => { if (!out.value) { ctx.toast('还没有可下载的代码'); return; } ctx.download('box_types.go', out.value, 'text/plain;charset=utf-8'); });
    $('#jgSample', root).addEventListener('click', () => { input.value = SAMPLE; run(); });
    $('#jgClear', root).addEventListener('click', () => { input.value = ''; out.value = ''; stats.innerHTML = ''; err.hidden = true; input.focus(); });
    input.value = SAMPLE;
    run();
  };

  /* ---------- 字节单位换算 ---------- */
  BT.bytes = function (root, ctx) {
    const UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="byIn">数值</label><input class="input input-mono input-lg" id="byIn" type="number" value="1048576" min="0" step="any"></div>
          <div class="field field-narrow"><label class="field-label" for="byUnit">单位</label><select class="select" id="byUnit"><option>B</option><option>KB</option><option selected>MB</option><option>GB</option><option>TB</option><option>PB</option></select></div>
        </div>
        <div class="opt-bar">
          <div class="seg" id="byStd"><button class="is-active" type="button" data-by="1024">二进制 1024（KiB / MiB）</button><button type="button" data-by="1000">十进制 1000（KB / MB）</button></div>
        </div>
        <div class="chip-row">
          <span class="micro-label">快捷数值</span>
          <button class="chip" type="button" data-by-val="1024" data-by-unit="B">1 KiB</button>
          <button class="chip" type="button" data-by-val="1048576" data-by-unit="B">1 MiB</button>
          <button class="chip" type="button" data-by-val="1073741824" data-by-unit="B">1 GiB</button>
          <button class="chip" type="button" data-by-val="1" data-by-unit="GB">1 GB</button>
          <button class="chip" type="button" data-by-val="1" data-by-unit="TB">1 TB</button>
          <button class="chip" type="button" data-by-val="512" data-by-unit="KB">512 KB</button>
          <button class="chip" type="button" data-by-val="734003200" data-by-unit="B">700 MiB（CD）</button>
        </div>
        <div class="stat-tiles" id="byStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">全单位换算表</span><span class="hint">点击数值即可复制</span></div>
          <div id="byTable"></div>
        </div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">二进制 vs 十进制对照</span><span class="hint">为什么 1 TB 硬盘在系统里只有 931 GB？</span></div>
          <div id="byCompare"></div>
        </div>
        <p class="hint">二进制标准（IEC）：1 KiB = 1024 B，1 MiB = 1024 KiB；十进制标准（SI）：1 kB = 1000 B，1 MB = 1000 kB。硬盘厂商通常使用十进制，操作系统通常显示二进制，所以容量数字会有约 9.8% 的差距。</p>
      </div>`;
    const input = $('#byIn', root), unitEl = $('#byUnit', root), stats = $('#byStats', root), table = $('#byTable', root), compare = $('#byCompare', root);
    let std = 1024;
    function fmtNum(n) {
      if (!Number.isFinite(n)) return '—';
      if (n === 0) return '0';
      if (n >= 1e12 || n < 0.001) return n.toExponential(6);
      return n.toLocaleString('en-US', { maximumFractionDigits: 6 });
    }
    function run() {
      const val = Number(input.value);
      const unit = unitEl.value;
      if (!Number.isFinite(val) || val < 0) {
        stats.innerHTML = ''; table.innerHTML = '<div class="empty-state"><strong>请输入非负数字</strong><span>数值会同时转换为各个单位。</span></div>'; compare.innerHTML = ''; return;
      }
      const idx = UNITS.indexOf(unit);
      const totalBytes = val * Math.pow(std, idx);
      const binBytes = totalBytes;
      const statItems = UNITS.map((u, i) => [u, fmtNum(totalBytes / Math.pow(std, i)), i === 0 ? totalBytes.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' 字节' : '换算值']);
      stats.innerHTML = K.statTiles(statItems.slice(0, 4), 0);
      const rows = UNITS.map((u, i) => {
        const v = totalBytes / Math.pow(std, i);
        const name = std === 1024 ? ['字节 Bytes', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'][i] : ['字节 Bytes', 'kB', 'MB', 'GB', 'TB', 'PB'][i];
        return `<tr><td><strong>${name}</strong></td><td class="mono">${fmtNum(v)}</td><td class="mono">${Number.isInteger(v) && Math.abs(v) < 1e15 ? v.toExponential(4) : '—'}</td><td><button class="btn btn-xs btn-ghost" type="button" data-copy="${K.esc(String(v))}" data-copy-msg="${name} 数值已复制">复制</button></td></tr>`;
      }).join('');
      table.innerHTML = K.table(['单位', '数值', '科学计数', '操作'], rows);
      const comp = UNITS.slice(1).map((u, i) => {
        const bin = Math.pow(1024, i + 1), dec = Math.pow(1000, i + 1);
        return `<tr><td><strong>${u}</strong></td><td class="mono">${bin.toLocaleString('en-US')} B</td><td class="mono">${dec.toLocaleString('en-US')} B</td><td class="mono">${((bin / dec - 1) * 100).toFixed(1)}%</td></tr>`;
      }).join('');
      compare.innerHTML = K.table(['单位', '二进制含义（1024 进制）', '十进制含义（1000 进制）', '差值'], comp);
    }
    root.addEventListener('click', (e) => {
      const stdBtn = e.target instanceof Element ? e.target.closest('[data-by]') : null;
      if (stdBtn) { std = Number(stdBtn.dataset.by); $$('[data-by]', root).forEach((x) => x.classList.toggle('is-active', x === stdBtn)); run(); return; }
      const chip = e.target instanceof Element ? e.target.closest('[data-by-val]') : null;
      if (chip) { input.value = chip.dataset.byVal; unitEl.value = chip.dataset.byUnit; run(); }
    });
    [input, unitEl].forEach((el) => el.addEventListener('input', K.debounce(run, 100)));
    K.bindCopy(root, ctx);
    run();
  };

  /* ---------- 分数小数互转 ---------- */
  BT.fraction = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="frIn">小数或分数 <span>自动识别：0.75 或 3/8</span></label><input class="input input-mono input-lg" id="frIn" type="text" value="0.75" spellcheck="false" autocomplete="off"></div>
          <div class="field field-narrow"><label class="field-label" for="frMax">最大分母</label><input class="input input-num" id="frMax" type="number" min="1" max="1000000" value="10000"></div>
        </div>
        <div class="chip-row">
          <span class="micro-label">示例</span>
          <button class="chip" type="button" data-fr="0.75">0.75</button>
          <button class="chip" type="button" data-fr="0.3333333">0.3333333</button>
          <button class="chip" type="button" data-fr="3/8">3/8</button>
          <button class="chip" type="button" data-fr="1.41421356">√2 近似</button>
          <button class="chip" type="button" data-fr="-2.4">-2.4</button>
          <button class="chip" type="button" data-fr="2.6666667">2.6666667</button>
        </div>
        <div class="alert alert-error" id="frError" hidden></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">转换结果</span><span class="badge badge-acid" id="frBadge">—</span></div>
          <div class="roman-out" id="frOut">—</div>
          <div class="rmb-sub" id="frSub">—</div>
        </div>
        <div class="stat-tiles" id="frStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">小数 / 分数 / 百分数</span></div><div class="kv-grid" id="frGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">连分数逼近过程</span><span class="hint">每一步收敛分数</span></div><div id="frSteps"></div></div>
        </div>
        <p class="hint">小数转分数采用连分数逼近，并限制分母不超过设定值：有限小数会得到精确分数（如 0.75 = 3/4），无限循环小数会得到最佳近似（如 0.3333333 ≈ 1/3）。</p>
      </div>`;
    const input = $('#frIn', root), maxEl = $('#frMax', root), err = $('#frError', root), outEl = $('#frOut', root), subEl = $('#frSub', root), badge = $('#frBadge', root), stats = $('#frStats', root), grid = $('#frGrid', root), stepsEl = $('#frSteps', root);
    let last = '';
    function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const t = b; b = a % b; a = t; } return a || 1; }
    function run() {
      err.hidden = true;
      const raw = input.value.trim().replace(/\s+/g, '').replace(/，/g, ',');
      const maxDen = Math.max(1, Math.min(1000000, parseInt(maxEl.value, 10) || 10000));
      if (!raw) { err.textContent = '请输入小数或分数。'; err.hidden = false; outEl.textContent = '—'; subEl.textContent = '—'; badge.textContent = '—'; stats.innerHTML = ''; grid.innerHTML = ''; stepsEl.innerHTML = ''; return; }
      if (raw.indexOf('/') >= 0) {
        const m = raw.match(/^(-?\d+)\/(\d+)$/);
        if (!m) { err.textContent = '分数格式应为「整数/整数」，例如 3/8 或 -7/4。'; err.hidden = false; return; }
        let num = parseInt(m[1], 10), den = parseInt(m[2], 10);
        if (den === 0) { err.textContent = '分母不能为 0。'; err.hidden = false; return; }
        if (Math.abs(num) > 1e12 || Math.abs(den) > 1e12) { err.textContent = '分子或分母过大（上限 1 万亿）。'; err.hidden = false; return; }
        const g = gcd(num, den); const sn = num / g, sd = den / g;
        // normalize sign to numerator
        const norm = sd < 0 ? { n: -sn, d: -sd } : { n: sn, d: sd };
        const val = norm.n / norm.d;
        const sign = norm.n < 0 ? '-' : ''; const an = Math.abs(norm.n);
        const whole = Math.floor(an / norm.d), rem = an % norm.d;
        outEl.textContent = `${sign}${an}/${norm.d}` + (whole && rem ? ` = ${sign}${whole} ${rem}/${norm.d}` : whole && !rem ? ` = ${sign}${whole}` : '');
        subEl.textContent = '小数：' + (Number.isInteger(val) ? String(val) : val.toFixed(10).replace(/0+$/, '').replace(/\.$/, '')) + '  ·  百分数：' + (val * 100).toFixed(4).replace(/\.?0+$/, '') + '%';
        badge.textContent = '分数 → 小数';
        last = `${norm.n}/${norm.d}`;
        stats.innerHTML = K.statTiles([
          ['最简分数', `${norm.n}/${norm.d}`, g > 1 ? '已约分，公约数 ' + g : '原本已最简'],
          ['小数', String(Number(val.toFixed(10)).toString()), '十进制'],
          ['带分数', whole ? `${sign}${whole}${rem ? ' ' + rem + '/' + norm.d : ''}` : '无（真分数）', whole ? '整数 + 真分数' : '绝对值小于 1'],
          ['百分数', (val * 100).toFixed(4).replace(/\.?0+$/, '') + '%', '乘以 100'],
        ], 0);
        grid.innerHTML = K.kv([['原分数', raw], ['约分后', `${norm.n}/${norm.d}`], ['小数', String(val)], ['百分数', (val * 100).toFixed(4).replace(/\.?0+$/, '') + '%'], ['倒数', norm.n === 0 ? '不存在' : `${norm.d}/${norm.n}`], ['是否整数', norm.d === 1 ? '是' : '否']], true);
        stepsEl.innerHTML = K.table(['步骤', '近似分数', '小数误差'], [['原分数', `${norm.n}/${norm.d}`, '0']].map((r) => `<tr><td>${r[0]}</td><td class="mono">${r[1]}</td><td class="mono">${r[2]}</td></tr>`).join(''));
        return;
      }
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw)) { err.textContent = '格式不正确：请输入小数（如 0.75）或分数（如 3/8）。'; err.hidden = false; return; }
      const val = Number(raw);
      if (!Number.isFinite(val)) { err.textContent = '数值无效。'; err.hidden = false; return; }
      const x = Math.abs(val), sign = val < 0 ? -1 : 1;
      let n = Math.floor(x), frac = x - n;
      let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = frac;
      const steps = [];
      let exact = frac === 0;
      let iter = 0;
      while (b > 1e-12 && iter < 40) {
        const a = Math.floor(1 / b);
        const h2 = a * h1 + h0, k2 = a * k1 + k0;
        if (k2 > maxDen) break;
        h0 = h1; h1 = h2; k0 = k1; k1 = k2;
        steps.push({ n: sign * (n * k1 + h1), d: k1 });
        const nb = 1 / b - a;
        if (nb < 1e-12) { exact = true; break; }
        b = nb; iter++;
      }
      let num, den;
      if (frac === 0) { num = val; den = 1; }
      else if (k1 === 0) { num = sign * n; den = 1; }
      else { num = sign * (n * k1 + h1); den = k1; }
      const g = gcd(num, den); num /= g; den /= g;
      const an = Math.abs(num), whole = Math.floor(an / den), rem = an % den, sgn = num < 0 ? '-' : '';
      outEl.textContent = `${num}/${den}` + (whole && rem ? ` = ${sgn}${whole} ${rem}/${den}` : whole && !rem ? ` = ${sgn}${whole}` : '');
      const decStr = String(Number(val.toFixed(10)));
      subEl.textContent = '百分数：' + (val * 100).toFixed(6).replace(/\.?0+$/, '') + '%  ·  保留 6 位小数：' + val.toFixed(6);
      badge.textContent = exact || den === 1 ? (den === 1 ? '整数' : '精确转换') : '近似分数';
      last = `${num}/${den}`;
      stats.innerHTML = K.statTiles([
        ['最简分数', `${num}/${den}`, exact ? '精确相等' : '最佳逼近'],
        ['带分数', whole && rem ? `${sgn}${whole} ${rem}/${den}` : (whole ? `${sgn}${whole}` : '真分数'), whole ? '含整数部分' : '|值| < 1'],
        ['小数', decStr, '十进制'],
        ['误差', exact ? '0' : Math.abs(val - num / den).toExponential(3), exact ? '有限小数' : '分母上限 ' + maxDen],
      ], 0);
      grid.innerHTML = K.kv([
        ['原始输入', raw],
        ['小数', String(val)],
        ['最简分数', `${num}/${den}`],
        ['带分数', whole && rem ? `${sgn}${whole} ${rem}/${den}` : (whole ? `${sgn}${whole}` : '无')],
        ['百分数', (val * 100).toFixed(6).replace(/\.?0+$/, '') + '%'],
        ['倒数', num === 0 ? '不存在' : `${den}/${num}`],
      ], true);
      stepsEl.innerHTML = steps.length ? K.table(['收敛步', '分数', '小数', '与输入误差'], steps.map((s, i) => `<tr><td class="mono">${i + 1}</td><td class="mono">${s.n}/${s.d}</td><td class="mono">${(s.n / s.d).toFixed(8)}</td><td class="mono">${Math.abs(val - s.n / s.d).toExponential(2)}</td></tr>`).join('')) : '<p class="hint">输入是整数，不需要连分数逼近。</p>';
    }
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-fr]') : null;
      if (chip) { input.value = chip.dataset.fr; run(); }
    });
    [input, maxEl].forEach((el) => el.addEventListener('input', K.debounce(run, 120)));
    run();
  };

  /* ---------- 命名风格转换 ---------- */
  BT.textcase = function (root, ctx) {
    const SAMPLE = 'Hello world, cfi.ccwu.cc toolbox! 打开百宝箱';
    root.innerHTML = `
      <div class="panel">
        <div class="field"><label class="field-label" for="tcIn">输入文本或标识符 <span>自动按空格、标点、下划线与驼峰边界拆词</span></label><input class="input input-lg" id="tcIn" type="text" value="${esc(SAMPLE)}" spellcheck="false" autocomplete="off"></div>
        <div class="chip-row">
          <span class="micro-label">示例</span>
          <button class="chip" type="button" data-tc="Hello world, cfi.ccwu.cc toolbox!">Hello world</button>
          <button class="chip" type="button" data-tc="getUserProfileByID">getUserProfileByID</button>
          <button class="chip" type="button" data-tc="json_to_yaml_converter">json_to_yaml_converter</button>
          <button class="chip" type="button" data-tc="简单 工具 盒 2026">中文词语</button>
        </div>
        <div class="stat-tiles" id="tcStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">命名风格一览</span><span class="hint">点击右侧按钮复制</span></div>
          <div id="tcList"></div>
        </div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">变量命名建议</span></div><div id="tcCode"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">拆词结果</span></div><div class="chip-row" id="tcWords"></div><p class="hint" style="margin-top:8px">驼峰边界、下划线、连字符、点号与空白都会被当作分隔符；连续大写缩写（如 ID、URL）会被识别为一个词。</p></div>
        </div>
      </div>`;
    const input = $('#tcIn', root), stats = $('#tcStats', root), list = $('#tcList', root), code = $('#tcCode', root), wordsEl = $('#tcWords', root);
    function splitWords(s) {
      let str = String(s || '').trim();
      if (!str) return [];
      str = str.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
      return str.split(/[\s_\-./,;:!?()[\]{}"'`~@#$%^&*+=<>\\|，。！？、；：（）【】《》]+/).filter(Boolean);
    }
    const cap = (w) => w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : '';
    function render() {
      const words = splitWords(input.value);
      const lower = words.map((w) => w.toLowerCase());
      const upper = words.map((w) => w.toUpperCase());
      const out = {
        camelCase: lower.map((w, i) => i === 0 ? w : cap(w)).join(''),
        PascalCase: words.map(cap).join(''),
        snake_case: lower.join('_'),
        CONSTANT_CASE: upper.join('_'),
        'kebab-case': lower.join('-'),
        'dot.case': lower.join('.'),
        'path/case': lower.join('/'),
        'Train-Case': words.map(cap).join('-'),
        'Title Case': words.map(cap).join(' '),
        'Sentence case': words.length ? cap(words.join(' ').toLowerCase()) : '',
        lowercase: lower.join(' '),
        UPPERCASE: upper.join(' '),
      };
      stats.innerHTML = K.statTiles([
        ['拆出词数', String(words.length), '按分隔符与驼峰拆分'],
        ['原始字符', String(Array.from(input.value).length), '含空格与标点'],
        ['拆分模式', words.length > 1 ? '多词' : '单词', words.slice(0, 4).join(' · ') + (words.length > 4 ? '…' : '')],
        ['camelCase', out.camelCase || '—', 'JavaScript 变量'],
      ], 0);
      list.innerHTML = K.table(['风格', '示例', '常见场景', '操作'], Object.keys(out).map((k) => `<tr><td><strong>${k}</strong></td><td class="mono" style="word-break:break-all">${esc(out[k]) || '—'}</td><td>${{ camelCase: 'JS / Java 变量与方法', PascalCase: '类名 / 组件名 / 类型', snake_case: 'Python / Rust / SQL 字段', CONSTANT_CASE: '常量 / 环境变量', 'kebab-case': 'URL / CSS 类名 / 文件名', 'dot.case': '配置键 / 包名', 'path/case': '路由 / 文件路径', 'Train-Case': 'HTTP Header / 标题', 'Title Case': '文章标题 / 菜单', 'Sentence case': '句子 / 描述文本', lowercase: '普通小写', UPPERCASE: '强调 / 代码常量' }[k]}</td><td><button class="btn btn-xs btn-ghost" type="button" data-copy="${esc(out[k])}" data-copy-msg="${k} 已复制">复制</button></td></tr>`).join(''));
      code.innerHTML = `<pre class="result-pre">const ${out.camelCase || 'value'} = 1;            // JS 变量
class ${out.PascalCase || 'Value'} {}            // 类 / 组件
const ${out.CONSTANT_CASE || 'VALUE'} = 1;        // 常量
function ${out.camelCase || 'value'}() {}         // 函数
# ${out['Title Case'] || 'Value'}               // 注释标题</pre>`;
      wordsEl.innerHTML = words.length ? words.map((w, i) => `<span class="badge${i === 0 ? ' badge-acid' : ''}">${esc(w)}</span>`).join('') : '<span class="hint">输入内容后显示拆词结果</span>';
    }
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-tc]') : null;
      if (chip) { input.value = chip.dataset.tc; render(); }
    });
    input.addEventListener('input', K.debounce(render, 90));
    K.bindCopy(root, ctx);
    render();
  };
})();
/* ==========================================================================
   cfi.ccwu.cc — v2.1 Convert Box additions (temperature, csvmd, nato, base58)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  /* ---------- Temperature converter ---------- */
  BT.temperature = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="tmpIn">温度数值 <span>支持小数与负数</span></label><input class="input input-mono input-lg" id="tmpIn" type="text" value="25" inputmode="decimal" spellcheck="false" autocomplete="off"></div>
          <div class="field field-narrow"><label class="field-label" for="tmpUnit">输入单位</label><select class="select" id="tmpUnit"><option value="c" selected>摄氏度 °C</option><option value="f">华氏度 °F</option><option value="k">开尔文 K</option><option value="r">列氏度 °Ré</option></select></div>
          <button class="btn btn-primary" type="button" id="tmpCopy">复制全部结果</button>
        </div>
        <div class="chip-row"><span class="micro-label">快捷温度</span><button class="chip" type="button" data-tmp="-40">-40°C</button><button class="chip" type="button" data-tmp="0">0°C 冰点</button><button class="chip" type="button" data-tmp="20">20°C 室温</button><button class="chip" type="button" data-tmp="37">37°C 体温</button><button class="chip" type="button" data-tmp="100">100°C 沸点</button></div>
        <div class="alert alert-error" id="tmpError" hidden></div>
        <div class="calc-grid" id="tmpGrid"></div>
        <div class="result-box"><div class="result-head"><span class="result-title">四温标换算公式</span><span class="hint">点击公式可复制</span></div><div id="tmpFormula"></div></div>
        <div class="result-box"><div class="result-head"><span class="result-title">常用温度对照</span><span class="hint">摄氏 / 华氏 / 开尔文</span></div><div id="tmpTable"></div></div>
      </div>`;
    const input = $('#tmpIn', root), unit = $('#tmpUnit', root), err = $('#tmpError', root), grid = $('#tmpGrid', root), formula = $('#tmpFormula', root), table = $('#tmpTable', root);
    let current = null;
    function calc() {
      err.hidden = true;
      const v = K.num(input.value, NaN);
      if (!Number.isFinite(v)) { err.textContent = '请输入有效的数字，例如 25、-40 或 98.6。'; err.hidden = false; grid.innerHTML = ''; current = null; return; }
      const u = unit.value;
      let c;
      if (u === 'c') c = v;
      else if (u === 'f') c = (v - 32) * 5 / 9;
      else if (u === 'k') c = v - 273.15;
      else c = v * 1.25;
      if (c < -273.15) { err.textContent = '这个温度低于绝对零度（-273.15 °C），请检查输入。'; err.hidden = false; grid.innerHTML = ''; current = null; return; }
      const f = c * 9 / 5 + 32, k = c + 273.15, r = c * 0.8;
      current = { c, f, k, r };
      const cards = [
        ['摄氏度', c.toFixed(2).replace(/\.00$/, '') + ' °C', '符号 °C · SI 导出单位', 'c'],
        ['华氏度', f.toFixed(2).replace(/\.00$/, '') + ' °F', '°F = °C × 9/5 + 32', 'f'],
        ['开尔文', k.toFixed(2) + ' K', 'K = °C + 273.15', 'k'],
        ['列氏度', r.toFixed(2).replace(/\.00$/, '') + ' °Ré', '°Ré = °C × 4/5', 'r'],
      ];
      grid.innerHTML = cards.map(([name, val, sub], i) => `<div class="calc-card"><div class="calc-card-head"><strong>${name}</strong>${u === cards[i][3] ? '<span class="badge badge-acid">输入</span>' : ''}</div><div class="calc-result"><strong>${esc(val)}</strong><span>${esc(sub)}</span></div></div>`).join('');
    }
    const formulas = [
      ['°F = °C × 9/5 + 32', '摄氏转华氏'], ['°C = (°F − 32) × 5/9', '华氏转摄氏'],
      ['K = °C + 273.15', '摄氏转开尔文'], ['°Ré = °C × 4/5', '摄氏转列氏'],
    ];
    formula.innerHTML = formulas.map(([f, t]) => `<div class="unit-line" ${K.copyAttrs(f, '已复制公式')}><span>${esc(t)}</span><strong class="mono" style="cursor:pointer">${esc(f)}</strong></div>`).join('');
    const refs = [-40, -20, 0, 4, 20, 25, 37, 60, 100, 233];
    table.innerHTML = K.table(['场景', '摄氏度 °C', '华氏度 °F', '开尔文 K'], refs.map((c, i) => {
      const names = ['极寒参考', '冰箱冷冻', '水结冰点', '冷藏保鲜', '舒适室温', '标准室温', '人体体温', '热水参考', '水沸点（标准大气压）', '烤箱高温'];
      return `<tr><td>${names[i]}</td><td class="mono">${c}</td><td class="mono">${(c * 9 / 5 + 32).toFixed(1)}</td><td class="mono">${(c + 273.15).toFixed(2)}</td></tr>`;
    }).join(''), '');
    input.addEventListener('input', K.debounce(calc, 100));
    unit.addEventListener('change', calc);
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-tmp]') : null;
      if (!b) return;
      input.value = b.dataset.tmp; unit.value = 'c'; calc();
    });
    $('#tmpCopy', root).addEventListener('click', () => {
      if (!current) { ctx.toast('请先输入有效温度'); return; }
      ctx.copy(`摄氏度：${current.c.toFixed(2)} °C\n华氏度：${current.f.toFixed(2)} °F\n开尔文：${current.k.toFixed(2)} K\n列氏度：${current.r.toFixed(2)} °Ré`, '温度换算结果已复制');
    });
    K.bindCopy(root, ctx);
    calc();
  };

  /* ---------- CSV <-> Markdown table ---------- */
  function parseDelimited(text, delim) {
    const rows = [];
    let row = [], cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; }
          else quoted = false;
        } else cell += ch;
      } else if (ch === '"' && cell === '') quoted = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (ch === '\r') { /* skip */ }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => c.trim() !== ''));
  }
  function csvEscape(v, delim) {
    const s = String(v == null ? '' : v);
    return (s.includes(delim) || s.includes('"') || s.includes('\n')) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  BT.csvmd = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'cmd',
      inputLabel: '输入内容',
      outputLabel: '转换结果',
      defaultInput: '工具,分类,类型,地址\nIP 查询,网络盒,联网,/ip\nJSON 格式化,开发盒,纯本地,/json\n颜色转换,设计盒,纯本地,/color',
      placeholder: 'CSV：用逗号/制表符分隔；Markdown：粘贴 | 表格 |',
      liveWait: 140,
      options: [
        { id: 'cmdDir', type: 'select', label: '转换方向', def: 'csv2md', choices: [['csv2md', 'CSV → Markdown 表格'], ['md2csv', 'Markdown 表格 → CSV']] },
        { id: 'cmdDelim', type: 'select', label: 'CSV 分隔符', def: ',', choices: [[',', '逗号 ,'], ['\t', '制表符 Tab'], [';', '分号 ;']] },
        { id: 'cmdAlign', type: 'select', label: '对齐方式', def: '---', choices: [['---', '默认左对齐'], [':---', '左对齐'], [':---:', '居中'], ['---:', '右对齐']] },
      ],
      run(input, o) {
        const delim = o.cmdDelim || ',';
        if (o.cmdDir === 'csv2md') {
          const rows = parseDelimited(input, delim);
          if (!rows.length) return { out: '', error: '没有可转换的 CSV 数据。', stats: [] };
          const cols = Math.max.apply(null, rows.map((r) => r.length));
          if (cols < 1) return { out: '', error: 'CSV 中没有有效列。', stats: [] };
          const norm = rows.map((r) => { const x = r.slice(); while (x.length < cols) x.push(''); return x; });
          const escCell = (c) => String(c).replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>').trim();
          const lines = [];
          lines.push('| ' + norm[0].map(escCell).join(' | ') + ' |');
          lines.push('| ' + Array(cols).fill(o.cmdAlign || '---').join(' | ') + ' |');
          for (let i = 1; i < norm.length; i++) lines.push('| ' + norm[i].map(escCell).join(' | ') + ' |');
          const out = lines.join('\n');
          return {
            out,
            inMeta: norm.length + ' 行',
            outMeta: lines.length + ' 行',
            stats: [
              ['输入行数', String(norm.length), '含表头'], ['列数', String(cols), '自动补齐短行'],
              ['输出行数', String(lines.length), '表头 + 分隔线 + 数据'], ['对齐方式', o.cmdAlign, '第二行控制列对齐'],
            ],
            mainStat: 1,
            notice: 'CSV 支持双引号包裹的字段与 "" 转义；Markdown 表格会自动把 | 转义为 \\|，把单元格里的换行转成 <br>，并按最长行补齐列数。',
          };
        }
        const lines = input.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.includes('|'));
        if (lines.length < 2) return { out: '', error: '没有找到 Markdown 表格，请粘贴包含 | 的表格行。', stats: [] };
        const splitRow = (line) => line.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|').replace(/<br\s*\/?>/gi, '\n'));
        const dataRows = [];
        lines.forEach((line, idx) => {
          const cells = splitRow(line);
          if (idx === 1 && cells.every((c) => /^:?-{2,}:?$/.test(c))) return;
          dataRows.push(cells);
        });
        if (!dataRows.length) return { out: '', error: '没有找到有效的表格数据行。', stats: [] };
        const out = dataRows.map((r) => r.map((c) => csvEscape(c, delim)).join(delim)).join('\n');
        return {
          out,
          inMeta: lines.length + ' 行',
          outMeta: dataRows.length + ' 行',
          stats: [
            ['表格行数', String(dataRows.length), '不含分隔线'], ['列数', String(dataRows[0].length), '按首行统计'],
            ['输出格式', delim === '\t' ? 'TSV' : 'CSV', '分隔符 ' + (delim === '\t' ? 'Tab' : delim)],
            ['转义字段', String(out.split('"').length > 1 ? '已处理' : '无'), '包含分隔符或引号时加双引号'],
          ],
          mainStat: 0,
          notice: 'Markdown 表格的分隔线行（如 | --- | :---: |）会被自动跳过，\\| 与 <br> 会被还原成普通字符与换行；导出的 CSV 可直接粘贴进 Excel 或导入数据库。',
        };
      },
    });
  };

  /* ---------- NATO phonetic alphabet ---------- */
  BT.nato = function (root, ctx) {
    const MAP = { A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike', N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu', '0': 'Zero', '1': 'One', '2': 'Two', '3': 'Three', '4': 'Four', '5': 'Five', '6': 'Six', '7': 'Seven', '8': 'Eight', '9': 'Nine' };
    K.textTransform(root, ctx, {
      prefix: 'nto',
      inputLabel: '输入字母 / 数字',
      outputLabel: 'NATO 音标拼读',
      inputMode: 'input',
      defaultInput: 'BOX 168',
      placeholder: '例如 cfi.ccwu.cc 或呼号',
      liveWait: 120,
      options: [
        { id: 'ntoDigits', type: 'check', label: '包含数字', def: true },
        { id: 'ntoSep', type: 'select', label: '间隔符', def: 'space', choices: [['space', '空格'], ['dash', ' - '], ['slash', ' / '], ['line', '每个一行']] },
      ],
      run(input, o) {
        const sepMap = { space: ' ', dash: ' - ', slash: ' / ', line: '\n' };
        const sep = sepMap[o.ntoSep] || ' ';
        const words = [];
        let letters = 0, digits = 0, unknown = 0;
        for (const ch of input) {
          if (/\s/.test(ch)) continue;
          const up = ch.toUpperCase();
          if (MAP[up] && (/[A-Z]/.test(up) || (o.ntoDigits && /[0-9]/.test(up)))) {
            words.push(MAP[up]);
            if (/[0-9]/.test(up)) digits++; else letters++;
          } else if (MAP[up] && /[0-9]/.test(up) && !o.ntoDigits) {
            words.push(up); unknown++;
          } else {
            words.push(ch); unknown++;
          }
        }
        if (!input.trim()) return { out: '', error: '请输入需要拼读的字母或数字。', stats: [] };
        const out = words.join(sep);
        return {
          out,
          inMeta: Array.from(input.replace(/\s/g, '')).length + ' 个字符',
          outMeta: words.length + ' 个音节',
          stats: [
            ['字母', String(letters), '按 NATO 音标表'],
            ['数字', String(digits), o.ntoDigits ? '已转成英文数字' : '保持原样'],
            ['未转换符号', String(unknown), '标点与符号原样保留'],
            ['间隔符', o.ntoSep === 'line' ? '换行' : sep.trim() || '空格', '音节之间'],
          ],
          mainStat: 0,
          notice: 'NATO 音标字母表（ICAO）用于电话、无线电与航空通话中避免字母听混，例如 B 读 Bravo、M 读 Mike、X 读 X-ray。注意 J 的标准拼写为 Juliett，Alfa 与 Whiskey 也采用这种非标准拼写以减少误读。',
        };
      },
    });
  };

  /* ---------- Base58 ---------- */
  BT.base58 = function (root, ctx) {
    const ALPHAS = {
      bitcoin: '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz',
      flickr: '123456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ',
      ripple: 'rpshnaf39wBUDNEGHJKLM4PQRST7VWXYZ2bcdeCg65jkm8oFqi1tuvAxyz',
    };
    function encode58(bytes, alpha) {
      let zeros = 0;
      while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
      let num = 0n;
      for (let i = 0; i < bytes.length; i++) num = num * 256n + BigInt(bytes[i]);
      let out = '';
      while (num > 0n) { out = alpha[Number(num % BigInt(alpha.length))] + out; num = BigInt(num / BigInt(alpha.length)); }
      return alpha[0].repeat(zeros) + out;
    }
    function decode58(str, alpha) {
      let zeros = 0;
      while (zeros < str.length && str[zeros] === alpha[0]) zeros++;
      let num = 0n;
      for (const ch of str) {
        const idx = alpha.indexOf(ch);
        if (idx < 0) throw new Error('字符「' + ch + '」不在当前 Base58 字母表中。');
        num = num * BigInt(alpha.length) + BigInt(idx);
      }
      const bytes = [];
      while (num > 0n) { bytes.push(Number(num % 256n)); num = BigInt(num / 256n); }
      bytes.reverse();
      const outBytes = new Uint8Array(zeros + bytes.length);
      outBytes.set(bytes, zeros);
      return outBytes;
    }
    K.textTransform(root, ctx, {
      prefix: 'b58',
      inputLabel: '输入内容',
      outputLabel: 'Base58 结果',
      defaultInput: 'Hello cfi.ccwu.cc',
      placeholder: '编码：输入文本；解码：粘贴 Base58 字符串',
      liveWait: 140,
      options: [
        { id: 'b58Mode', type: 'select', label: '模式', def: 'encode', choices: [['encode', '编码（文本 → Base58）'], ['decode', '解码（Base58 → 文本）']] },
        { id: 'b58Alpha', type: 'select', label: '字母表', def: 'bitcoin', choices: [['bitcoin', 'Bitcoin（排除 0 O I l）'], ['flickr', 'Flickr'], ['ripple', 'Ripple']] },
      ],
      run(input, o) {
        const alpha = ALPHAS[o.b58Alpha] || ALPHAS.bitcoin;
        if (o.b58Mode === 'encode') {
          const bytes = K.bytes(input);
          const out = encode58(bytes, alpha);
          return {
            out,
            inMeta: bytes.length + ' 字节',
            outMeta: out.length + ' 字符',
            stats: [
              ['模式', '编码', 'UTF-8 字节 → Base58'], ['字母表', o.b58Alpha, '长度 ' + alpha.length],
              ['输入字节', String(bytes.length), 'UTF-8 编码'], ['输出长度', String(out.length), '每个字符约 5.86 bit'],
            ],
            mainStat: 3,
            notice: 'Base58 去掉了容易混淆的 0、O、I、l 等字符，常用于比特币地址与分布式哈希表键值。本工具直接对 UTF-8 字节做进制转换（不含校验和）；前导零字节会保留为对应字母表首字符（Bitcoin 为 1）。',
          };
        }
        const s = input.trim();
        if (!s) return { out: '', error: '请输入要解码的 Base58 字符串。', stats: [] };
        let bytes;
        try { bytes = decode58(s, alpha); } catch (e) { return { out: '', error: e.message, stats: [] }; }
        const out = K.fromBytes(bytes);
        return {
          out,
          inMeta: s.length + ' 字符',
          outMeta: bytes.length + ' 字节',
          stats: [
            ['模式', '解码', 'Base58 → UTF-8'], ['字母表', o.b58Alpha, '长度 ' + alpha.length],
            ['解码字节', String(bytes.length), '含前导零'], ['输出字符', String(out.length), 'UTF-8 文本'],
          ],
          mainStat: 2,
          notice: '解码结果按 UTF-8 文本显示；Base58 本身也可以编码任意二进制数据（如哈希、IPFS CID、比特币地址）。若输出包含乱码或不可见字符，说明原始数据不是 UTF-8 文本。',
        };
      },
    });
  };
})();