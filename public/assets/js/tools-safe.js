/* ==========================================================================
   cfi.ccwu.cc — Safe Box v2 additions (password, passstrength, uuid, random,
   serial, hmac, aes, totp, base32, md5, cipher, filehash)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  /* ---------- MD5 (UTF-8 bytes) ---------- */
  function md5Hex(input) {
    const bytes = typeof input === 'string' ? K.bytes(input) : new Uint8Array(input);
    const S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
    const Kc = new Uint32Array(64);
    for (let i = 0; i < 64; i++) Kc[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
    const origLen = bytes.length, bitLen = origLen * 8;
    const padLen = ((56 - ((origLen + 1) % 64)) + 64) % 64;
    const total = origLen + 1 + padLen + 8;
    const msg = new Uint8Array(total);
    msg.set(bytes); msg[origLen] = 0x80;
    const dv = new DataView(msg.buffer);
    dv.setUint32(total - 8, bitLen >>> 0, true);
    dv.setUint32(total - 4, Math.floor(bitLen / 4294967296), true);
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    for (let chunk = 0; chunk < total; chunk += 64) {
      const M = new Uint32Array(16);
      for (let j = 0; j < 16; j++) M[j] = dv.getUint32(chunk + j * 4, true);
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) {
        let F, g;
        if (i < 16) { F = (B & C) | (~B & D); g = i; }
        else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * i) % 16; }
        const tmp = D; D = C; C = B;
        const x = (A + F + Kc[i] + M[g]) >>> 0;
        B = (B + ((x << S[i]) | (x >>> (32 - S[i])))) >>> 0;
        A = tmp;
      }
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    return [a0, b0, c0, d0].map((n) => { let s = ''; for (let i = 0; i < 4; i++) s += ((n >>> (i * 8)) & 0xff).toString(16).padStart(2, '0'); return s; }).join('');
  }

  const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  function b32encode(bytes) {
    let bits = 0, val = 0, out = '';
    for (let i = 0; i < bytes.length; i++) {
      val = (val << 8) | bytes[i]; bits += 8;
      while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; }
    }
    if (bits > 0) out += B32[(val << (5 - bits)) & 31];
    return out;
  }
  function b32decode(str) {
    const s = String(str).toUpperCase().replace(/\s+/g, '').replace(/=+$/, '');
    if (!s) return new Uint8Array(0);
    let bits = 0, val = 0; const out = [];
    for (const ch of s) {
      const idx = B32.indexOf(ch);
      if (idx < 0) throw new Error('包含非 Base32 字符「' + ch + '」（仅允许 A–Z 与 2–7）');
      val = (val << 5) | idx; bits += 5;
      if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
    }
    return new Uint8Array(out);
  }

  /* ---------- 随机密码生成器 ---------- */
  BT.password = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="pw-stage">
          <div class="pw-value" id="pwOut">—</div>
          <div class="pw-meter"><i id="pwMeterBar" style="width:0%"></i></div>
          <div class="pw-meter-label" id="pwMeterText">—</div>
        </div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="pwLenRange">密码长度 <span id="pwLenVal">20</span></label><input id="pwLenRange" type="range" min="4" max="64" step="1" value="20"></div>
          <div class="field field-narrow"><label class="field-label" for="pwLenNum">长度数值</label><input class="input input-mono" id="pwLenNum" type="number" min="4" max="64" value="20"></div>
        </div>
        <div class="opt-bar">
          <label class="switch" for="pwLower"><input type="checkbox" id="pwLower" checked><span class="switch-track" aria-hidden="true"></span><span>小写 a–z</span></label>
          <label class="switch" for="pwUpper"><input type="checkbox" id="pwUpper" checked><span class="switch-track" aria-hidden="true"></span><span>大写 A–Z</span></label>
          <label class="switch" for="pwDigit"><input type="checkbox" id="pwDigit" checked><span class="switch-track" aria-hidden="true"></span><span>数字 0–9</span></label>
          <label class="switch" for="pwSym"><input type="checkbox" id="pwSym" checked><span class="switch-track" aria-hidden="true"></span><span>符号 !@#$…</span></label>
          <label class="switch" for="pwNoSim"><input type="checkbox" id="pwNoSim" checked><span class="switch-track" aria-hidden="true"></span><span>排除易混淆 0O1lI</span></label>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="pwGen">重新生成</button>
          <button class="btn btn-outline" type="button" id="pwCopy">复制密码</button>
          <button class="btn btn-ghost btn-sm" type="button" id="pwBatch">再生成 5 个备选</button>
        </div>
        <div class="stat-tiles" id="pwStats"></div>
        <div class="result-box" id="pwBatchBox" hidden><div class="result-head"><span class="result-title">备选密码</span><span class="hint">点击即可复制</span></div><div id="pwBatchList"></div></div>
        <div class="alert alert-error" id="pwError" hidden></div>
        <p class="hint">使用 <code>crypto.getRandomValues</code> + 拒绝采样生成，无取模偏差；会保证每个已勾选的字符集至少出现一次，再用安全洗牌打乱顺序。密码只在本地生成，不会发送到网络。建议重要账号长度 16 位以上并搭配密码管理器。</p>
      </div>`;
    const outEl = $('#pwOut', root), meterBar = $('#pwMeterBar', root), meterText = $('#pwMeterText', root), range = $('#pwLenRange', root), num = $('#pwLenNum', root), err = $('#pwError', root), stats = $('#pwStats', root), batchBox = $('#pwBatchBox', root), batchList = $('#pwBatchList', root);
    const SETS = {
      lower: 'abcdefghijklmnopqrstuvwxyz',
      upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      digit: '0123456789',
      sym: '!@#$%^&*()-_=+[]{};:,.?/',
    };
    const SIM = /[0O1lI|`'";]/g;
    let current = '';
    function randInt(max) { return K.randomInt(max); }
    function shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = randInt(i + 1); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
    function length() { return Math.max(4, Math.min(64, parseInt(num.value, 10) || 20)); }
    function pools() {
      let arr = [];
      if ($('#pwLower', root).checked) arr.push(SETS.lower);
      if ($('#pwUpper', root).checked) arr.push(SETS.upper);
      if ($('#pwDigit', root).checked) arr.push(SETS.digit);
      if ($('#pwSym', root).checked) arr.push(SETS.sym);
      if ($('#pwNoSim', root).checked) arr = arr.map((p) => p.replace(SIM, ''));
      return arr.filter(Boolean);
    }
    function generateOne() {
      const ps = pools();
      const len = length();
      if (!ps.length) return { error: '至少勾选一种字符类型。' };
      const all = ps.join('');
      const chars = [];
      ps.forEach((p) => { if (chars.length < len) chars.push(p[randInt(p.length)]); });
      while (chars.length < len) chars.push(all[randInt(all.length)]);
      return { value: shuffle(chars).join(''), pool: all.length };
    }
    function crackTime(entropy) {
      const guessesPerSec = 1e12;
      const seconds = Math.pow(2, entropy) / guessesPerSec / 2;
      if (seconds < 1) return '不到 1 秒';
      const units = [[60, '秒'], [60, '分钟'], [24, '小时'], [365, '天'], [100, '年'], [1e6, '世纪']];
      let v = seconds, i = 0;
      while (i < units.length - 1 && v >= units[i][0]) { v /= units[i][0]; i++; }
      return v.toFixed(v < 10 ? 1 : 0) + ' ' + units[i][1];
    }
    function render(gen) {
      err.hidden = true;
      const len = length();
      const ps = pools();
      if (!ps.length) { err.textContent = '至少勾选一种字符类型才能生成密码。'; err.hidden = false; outEl.textContent = '—'; current = ''; stats.innerHTML = ''; meterText.textContent = '未选择字符集'; meterBar.style.width = '0%'; return; }
      if (gen || !current) {
        const r = generateOne();
        current = r.value;
      }
      outEl.textContent = current;
      const pool = ps.join('').length;
      const entropy = current.length * Math.log2(pool);
      const pct = Math.min(100, Math.max(6, (entropy / 140) * 100));
      let label = '一般'; let cls = 'is-mid';
      if (entropy >= 100) { label = '非常强'; cls = 'is-strong'; }
      else if (entropy >= 70) { label = '强'; cls = 'is-strong'; }
      else if (entropy < 45) { label = '偏弱'; cls = 'is-weak'; }
      meterBar.style.width = pct.toFixed(1) + '%'; meterBar.className = cls;
      meterText.textContent = `强度：${label} · 约 ${entropy.toFixed(1)} bit 熵 · 离线暴力破解约 ${crackTime(entropy)}`;
      meterText.className = 'pw-meter-label ' + cls;
      stats.innerHTML = K.statTiles([
        ['密码长度', current.length + ' 位', '范围 4–64'],
        ['字符集大小', String(pool) + ' 个字符', ps.length + ' 类字符'],
        ['信息熵', entropy.toFixed(1) + ' bit', '随机性估算'],
        ['破解难度', label, '离线 10¹² 次/秒估算：' + crackTime(entropy)],
      ], 2);
    }
    function syncLen(v) { const l = Math.max(4, Math.min(64, v)); range.value = l; num.value = l; $('#pwLenVal', root).textContent = l; }
    $('#pwGen', root).addEventListener('click', () => { syncLen(length()); render(true); });
    range.addEventListener('input', () => { syncLen(parseInt(range.value, 10)); current = ''; render(true); });
    num.addEventListener('input', K.debounce(() => { syncLen(parseInt(num.value, 10) || 20); current = ''; render(true); }, 120));
    root.addEventListener('change', (e) => { if (e.target instanceof Element && e.target.closest('.opt-bar')) { current = ''; render(true); } });
    $('#pwCopy', root).addEventListener('click', () => ctx.copy(current || '', current ? '密码已复制到剪贴板' : '还没有生成密码'));
    $('#pwBatch', root).addEventListener('click', () => {
      if (!pools().length) { ctx.toast('至少勾选一种字符类型'); return; }
      const list = Array.from({ length: 5 }, () => generateOne().value);
      batchBox.hidden = false;
      batchList.innerHTML = list.map((p) => `<div class="unit-line"><strong class="mono" style="word-break:break-all">${esc(p)}</strong><button class="btn btn-xs btn-ghost" type="button" data-copy="${esc(p)}" data-copy-msg="备选密码已复制">复制</button></div>`).join('');
    });
    K.bindCopy(root, ctx);
    syncLen(20);
    render(true);
  };

  /* ---------- 密码强度检测 ---------- */
  BT.passstrength = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="psIn">输入要检测的密码 <span>仅在本地分析，不会上传或保存</span></label><input class="input input-mono input-lg" id="psIn" type="text" value="Box@WZ2026!tool" spellcheck="false" autocomplete="off" placeholder="输入密码查看强度"></div>
          <div class="panel-actions"><button class="btn btn-primary" type="button" id="psCopy">复制分析报告</button><button class="btn btn-ghost" type="button" id="psClear">清空</button></div>
        </div>
        <div class="pw-stage">
          <div class="pw-value" id="psOut" style="font-size:18px;letter-spacing:0">—</div>
          <div class="pw-meter"><i id="psBar" style="width:0%"></i></div>
          <div class="pw-meter-label" id="psLevel">—</div>
        </div>
        <div class="stat-tiles" id="psStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">安全项检查</span></div><div id="psChecks"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">字符构成</span></div><div class="kv-grid kv-grid-2" id="psGrid"></div></div>
        </div>
        <div class="alert alert-info" id="psAdvice">输入密码后给出针对性改进建议。</div>
        <p class="hint">强度评分综合长度、字符多样性、信息熵，并对常见弱口令、连续字符、键盘序列、重复片段进行扣分。即使显示「强」，也建议为每个站点使用不同密码，并启用两步验证。</p>
      </div>`;
    const input = $('#psIn', root), outEl = $('#psOut', root), bar = $('#psBar', root), level = $('#psLevel', root), stats = $('#psStats', root), checks = $('#psChecks', root), grid = $('#psGrid', root), advice = $('#psAdvice', root);
    const COMMON = ['123456', 'password', '12345678', 'qwerty', '123456789', '12345', '1234', '111111', '1234567', 'dragon', '123123', 'baseball', 'abc123', 'football', 'monkey', 'letmein', '696969', 'shadow', 'master', '666666', 'qwertyuiop', '123321', 'mustang', '1234567890', 'michael', '654321', 'pussy', 'superman', '1qaz2wsx', '7777777', 'fuckyou', '121212', '000000', 'qazwsx', '123qwe', 'killer', 'trustno1', 'jordan', 'jennifer', 'zxcvbnm', 'asdfgh', 'hunter', 'buster', 'soccer', 'harley', 'batman', 'andrew', 'tigger', 'sunshine', 'iloveyou', '2000', 'charlie', 'robert', 'thomas', 'hockey', 'ranger', 'daniel', 'starwars', 'klaster', '112233', 'george', 'computer', 'michelle', 'jessica', 'pepper', '1111', 'zxcvbn', '555555', '11111111', '131313', 'freedom', '777777', 'pass', 'maggie', '159753', 'aaaaaa', 'ginger', 'princess', 'joshua', 'cheese', 'amanda', 'summer', 'love', 'ashley', 'nicole', 'chelsea', 'biteme', 'matthew', 'access', 'yankees', '987654321', 'dallas', 'austin', 'thunder', 'taylor', 'matrix', 'admin', 'admin123', 'root', 'welcome', 'login', 'secret', 'passw0rd', 'p@ssw0rd', 'qwerty123', '1q2w3e4r', 'iloveyou1', 'woaini', '5201314', '888888', '666888'];
    const SEQ = ['abcdefghijklmnopqrstuvwxyz', '0123456789', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'qazwsxedc', '1qaz2wsx3edc'];
    let report = '';
    function run() {
      const pw = input.value;
      if (!pw) {
        outEl.textContent = '—'; bar.style.width = '0%'; level.textContent = '等待输入'; level.className = 'pw-meter-label';
        stats.innerHTML = ''; checks.innerHTML = '<p class="hint">输入密码后开始检查。</p>'; grid.innerHTML = ''; advice.textContent = '输入密码后给出针对性改进建议。'; report = ''; return;
      }
      const lower = (pw.match(/[a-z]/g) || []).length, upper = (pw.match(/[A-Z]/g) || []).length, digits = (pw.match(/[0-9]/g) || []).length, symbols = (pw.match(/[^A-Za-z0-9\s]/g) || []).length, spaces = (pw.match(/\s/g) || []).length;
      const len = Array.from(pw).length;
      const pool = (lower ? 26 : 0) + (upper ? 26 : 0) + (digits ? 10 : 0) + (symbols ? 33 : 0) + (spaces ? 1 : 0);
      let entropy = len * Math.log2(Math.max(2, pool));
      const issues = [];
      const pwl = pw.toLowerCase();
      if (COMMON.indexOf(pwl) >= 0) { entropy = Math.min(entropy, 8); issues.push('命中常见弱口令字典，极易被猜中'); }
      if (len < 12) issues.push('长度不足 12 位');
      if (!lower || !upper) issues.push('大小写字母未同时出现');
      if (!digits) issues.push('没有数字');
      if (!symbols) issues.push('没有特殊符号');
      let repeatRuns = 0;
      for (let i = 1; i < pw.length; i++) if (pw[i] === pw[i - 1]) repeatRuns++;
      if (repeatRuns >= 2) { entropy -= Math.min(18, repeatRuns * 3); issues.push('存在连续重复字符'); }
      let seqHits = 0;
      for (const seq of SEQ) {
        for (let i = 0; i + 3 <= pwl.length; i++) {
          const s3 = pwl.slice(i, i + 3);
          if (seq.indexOf(s3) >= 0 || seq.split('').reverse().join('').indexOf(s3) >= 0) seqHits++;
        }
      }
      if (seqHits) { entropy -= Math.min(16, seqHits * 4); issues.push('包含键盘或字母数字连续序列'); }
      if (/^[a-z]+[0-9]{1,4}[!@#$]?$/.test(pw)) { entropy -= 10; issues.push('符合「单词 + 年份 + 符号」的常见模式'); }
      if (/\d{4}/.test(pw) && /(19|20)\d{2}/.test(pw)) { entropy -= 6; issues.push('包含疑似年份的数字'); }
      entropy = Math.max(0, entropy);
      let score = entropy < 28 ? 0 : entropy < 45 ? 1 : entropy < 65 ? 2 : entropy < 90 ? 3 : 4;
      if (issues.length >= 3 && score > 2) score = 2;
      const LABELS = [['极弱', 'is-weak'], ['弱', 'is-weak'], ['一般', 'is-mid'], ['强', 'is-strong'], ['极强', 'is-strong']];
      const pctMap = [12, 30, 55, 78, 100];
      bar.className = LABELS[score][1]; bar.style.width = pctMap[score] + '%';
      level.className = 'pw-meter-label ' + LABELS[score][1];
      level.textContent = `${LABELS[score][0]} · 估算熵 ${entropy.toFixed(1)} bit · ${score + 1} / 5 分`;
      outEl.textContent = '•'.repeat(Math.min(len, 48)) + (len > 48 ? '…（共 ' + len + ' 位）' : '');
      const guesses = Math.pow(2, entropy) / 2;
      const crack = (sec) => {
        if (sec < 1) return '瞬间';
        const u = [[60, '秒'], [60, '分钟'], [24, '小时'], [365, '天'], [100, '年'], [1e6, '世纪']];
        let v = sec, i = 0; while (i < u.length - 1 && v >= u[i][0]) { v /= u[i][0]; i++; }
        return v.toFixed(v < 10 ? 1 : 0) + ' ' + u[i][1];
      };
      stats.innerHTML = K.statTiles([
        ['综合评分', (score + 1) + ' / 5', LABELS[score][0]],
        ['密码长度', len + ' 位', len < 12 ? '建议 ≥ 12 位' : len >= 16 ? '长度充足' : '长度达标'],
        ['估算熵', entropy.toFixed(1) + ' bit', '字符集 ' + pool + ' 种'],
        ['离线破解时间', crack(guesses / 1e10), '按 10¹⁰ 次/秒估算'],
      ], 0);
      const checkDefs = [
        [len >= 12, `长度 ≥ 12 位（当前 ${len} 位）`],
        [len >= 16, '长度 ≥ 16 位（高安全推荐）'],
        [lower > 0 && upper > 0, '同时包含大写与小写字母'],
        [digits >= 2, '包含至少 2 个数字'],
        [symbols >= 2, '包含至少 2 个特殊符号'],
        [COMMON.indexOf(pwl) < 0, '不在常见弱口令列表中'],
        [!(repeatRuns >= 2), '没有明显的连续重复字符'],
        [!seqHits, '没有键盘 / 数字连续序列'],
        [!(/^[a-z]+[0-9]{1,4}[!@#$]?$/.test(pw)), '不符合常见「单词 + 年份」结构'],
      ];
      checks.innerHTML = checkDefs.map(([ok, text]) => `<div class="check-line ${ok ? 'is-ok' : 'is-warn'}"><span class="check-icon">${ok ? '✓' : '!'}</span><span>${text}</span></div>`).join('');
      grid.innerHTML = K.kv([
        ['小写字母', lower + ' 个'], ['大写字母', upper + ' 个'], ['数字', digits + ' 个'], ['特殊符号', symbols + ' 个'],
        ['空白字符', spaces + ' 个'], ['字符集大小', pool + ' 种'], ['字符种类', [lower, upper, digits, symbols].filter((n) => n > 0).length + ' / 4 类'], ['检测结果', LABELS[score][0]],
      ], true);
      advice.innerHTML = issues.length
        ? '<strong>改进建议：</strong>' + issues.map((s) => esc(s)).join('；') + '。可以增加长度、混合更多字符类型，或直接用随机密码生成器创建 16 位以上的密码。'
        : '<strong>表现不错：</strong>长度与字符多样性都达标，没有发现常见模式。仍建议开启双重验证（2FA），并避免在多个网站复用同一密码。';
      report = `密码强度：${LABELS[score][0]}（${score + 1}/5）\n长度：${len} 位\n字符集：${pool} 种（小写 ${lower}、大写 ${upper}、数字 ${digits}、符号 ${symbols}）\n估算熵：${entropy.toFixed(1)} bit\n离线破解估算：${crack(guesses / 1e10)}\n问题：${issues.length ? issues.join('；') : '未发现明显问题'}`;
    }
    input.addEventListener('input', K.debounce(run, 80));
    $('#psClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    $('#psCopy', root).addEventListener('click', () => ctx.copy(report || '暂无分析报告', report ? '分析报告已复制' : '还没有分析结果'));
    run();
  };

  /* ---------- UUID 生成器 ---------- */
  BT.uuid = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="seg" id="uuVer"><button class="is-active" type="button" data-uu="4">UUID v4（随机）</button><button type="button" data-uu="7">UUID v7（时间有序）</button></div>
          <div class="field opt-field"><label class="field-label" for="uuCount">生成数量</label><input class="input input-sm input-num" id="uuCount" type="number" min="1" max="100" value="5"></div>
          <label class="switch" for="uuUpper"><input type="checkbox" id="uuUpper"><span class="switch-track" aria-hidden="true"></span><span>大写字母</span></label>
          <label class="switch" for="uuNoDash"><input type="checkbox" id="uuNoDash"><span class="switch-track" aria-hidden="true"></span><span>去掉连字符</span></label>
          <label class="switch" for="uuBrace"><input type="checkbox" id="uuBrace"><span class="switch-track" aria-hidden="true"></span><span>花括号包裹</span></label>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="uuGen">重新生成</button>
          <button class="btn btn-ghost btn-sm" type="button" id="uuCopy">复制全部</button>
        </div>
        <div class="stat-tiles" id="uuStats"></div>
        <div class="field"><label class="field-label" for="uuOut">生成结果 <span>每行一个 UUID</span></label><textarea class="textarea textarea-mono textarea-lg" id="uuOut" readonly spellcheck="false"></textarea></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">UUID 结构</span></div><div class="kv-grid kv-grid-2" id="uuGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">v4 与 v7 怎么选？</span></div>
            <ul class="plain-list">
              <li><strong>UUID v4</strong>：122 位完全随机，碰撞概率可忽略；适合主键、请求 ID、幂等键，但作为数据库主键时无序写入可能造成索引碎片。</li>
              <li><strong>UUID v7</strong>：前 48 位为 Unix 毫秒时间戳，后接版本与随机位，天然按时间递增，适合需要按创建时间排序的数据库索引。</li>
              <li>格式：8-4-4-4-12 共 32 个十六进制字符（128 位），第 13 位为版本号，第 17 位为变体号（8 / 9 / a / b）。</li>
            </ul>
          </div>
        </div>
        <p class="hint">使用 <code>crypto.getRandomValues</code> 生成安全随机位；同一毫秒内生成多个 v7 UUID 时，会递增内部序列与随机部分，保证同一毫秒内也保持有序。</p>
      </div>`;
    const countEl = $('#uuCount', root), out = $('#uuOut', root), stats = $('#uuStats', root), grid = $('#uuGrid', root);
    let ver = '4', seq = 0, lastMs = 0, lastText = '';
    function randBytes(n) { const b = new Uint8Array(n); crypto.getRandomValues(b); return b; }
    function uuid4() {
      const b = randBytes(16);
      b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
      return b;
    }
    function uuid7() {
      const b = randBytes(16);
      let ms = Date.now();
      if (ms <= lastMs) { seq++; if (seq > 4095) { ms = lastMs + 1; seq = 0; } } else { ms = lastMs = ms; seq = 0; }
      const ts = BigInt(ms);
      b[0] = Number((ts >> 40n) & 0xffn); b[1] = Number((ts >> 32n) & 0xffn); b[2] = Number((ts >> 24n) & 0xffn);
      b[3] = Number((ts >> 16n) & 0xffn); b[4] = Number((ts >> 8n) & 0xffn); b[5] = Number(ts & 0xffn);
      b[6] = (b[6] & 0x0f) | 0x70; b[8] = (b[8] & 0x3f) | 0x80;
      // 12 bits rand_a + 62 bits rand_b, with monotonic sequence OR-ed into low bits of rand_a
      b[6] = (b[6] & 0xf0) | 0x70 | ((seq >> 8) & 0x0f);
      b[7] = seq & 0xff;
      return b;
    }
    function fmt(bytes) {
      let hex = Array.from(bytes).map((x) => x.toString(16).padStart(2, '0')).join('');
      let u = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
      if (ver === '4') { /* version bits are at fixed positions */ }
      if ($('#uuNoDash', root).checked) u = u.replace(/-/g, '');
      if ($('#uuUpper', root).checked) u = u.toUpperCase();
      if ($('#uuBrace', root).checked) u = '{' + u + '}';
      return u;
    }
    function run() {
      const count = Math.max(1, Math.min(100, parseInt(countEl.value, 10) || 5));
      const list = [];
      const raw = [];
      for (let i = 0; i < count; i++) { const b = ver === '4' ? uuid4() : uuid7(); raw.push(b); list.push(fmt(b)); }
      out.value = list.join('\n'); lastText = out.value;
      const first = raw[0];
      const hex = Array.from(first).map((x) => x.toString(16).padStart(2, '0')).join('');
      stats.innerHTML = K.statTiles([
        ['版本', 'UUID v' + ver, ver === '4' ? '122 位密码学随机' : '48 位毫秒时间戳 + 随机'],
        ['生成数量', String(count), '已全部输出'],
        ['总位数', '128 位', '32 个十六进制字符'],
        ['字符数 / 条', String(list[0].length), $('#uuNoDash', root).checked ? '无连字符' : '8-4-4-4-12 标准格式'],
      ], 0);
      grid.innerHTML = K.kv([
        ['版本号（第 13 位）', ver],
        ['变体号（第 17 位）', hex[16].toUpperCase() + '（RFC 4122）'],
        ['时间戳字段', ver === '7' ? String(first[0].toString(16).padStart(2, '0') + first[1].toString(16).padStart(2, '0') + first[2].toString(16).padStart(2, '0') + first[3].toString(16).padStart(2, '0') + first[4].toString(16).padStart(2, '0') + first[5].toString(16).padStart(2, '0')) + ' → ' + new Date(parseInt(hex.slice(0, 12), 16)).toISOString() : '不包含（纯随机）'],
        ['随机位数', ver === '4' ? '122 bit' : '74 bit + 单调序列'],
        ['示例（原始）', hex.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5')],
        ['排序特性', ver === '4' ? '无序' : '按时间递增'],
        ['适用场景', ver === '4' ? '请求 ID / 幂等键 / 通用主键' : '数据库主键 / 事件日志 / 可排序 ID'],
      ], true);
    }
    $('#uuVer', root).addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-uu]') : null;
      if (!b) return;
      ver = b.dataset.uu; lastMs = 0; seq = 0;
      $$('[data-uu]', root).forEach((x) => x.classList.toggle('is-active', x === b));
      run();
    });
    root.addEventListener('change', (e) => { if (e.target instanceof Element && e.target.closest('.opt-bar')) run(); });
    $('#uuGen', root).addEventListener('click', run);
    $('#uuCopy', root).addEventListener('click', () => ctx.copy(lastText, 'UUID 已复制'));
    run();
  };

  /* ---------- 安全随机数生成器 ---------- */
  BT.random = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="rdMin2">最小值</label><input class="input input-mono" id="rdMin2" type="number" value="1" step="1"></div>
          <div class="field grow"><label class="field-label" for="rdMax2">最大值</label><input class="input input-mono" id="rdMax2" type="number" value="100" step="1"></div>
          <div class="field grow"><label class="field-label" for="rdCount">生成数量</label><input class="input input-mono" id="rdCount" type="number" min="1" max="10000" value="6"></div>
          <div class="field field-narrow"><label class="field-label" for="rdKind">类型</label><select class="select" id="rdKind"><option value="int">整数</option><option value="float">小数（2 位）</option></select></div>
        </div>
        <div class="opt-bar">
          <label class="switch" for="rdUnique"><input type="checkbox" id="rdUnique"><span class="switch-track" aria-hidden="true"></span><span>结果不重复（仅整数）</span></label>
          <div class="field opt-field"><label class="field-label" for="rdSort">排序</label><select class="select select-sm" id="rdSort"><option value="none">不排序</option><option value="asc">升序</option><option value="desc">降序</option></select></div>
          <div class="field opt-field"><label class="field-label" for="rdSep">分隔符</label><select class="select select-sm" id="rdSep"><option value=", ">逗号 + 空格</option><option value="\n">换行</option><option value=" ">空格</option><option value="、">顿号</option></select></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="rdGen">生成随机数</button>
          <button class="btn btn-ghost btn-sm" type="button" id="rdCopy2">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="rdLottery">模拟双色球（6+1）</button>
        </div>
        <div class="alert alert-error" id="rdErr" hidden></div>
        <div class="field"><label class="field-label" for="rdOut">生成结果</label><textarea class="textarea textarea-mono" id="rdOut" readonly style="min-height:92px" spellcheck="false"></textarea></div>
        <div class="stat-tiles" id="rdStats2"></div>
        <div class="result-box"><div class="result-head"><span class="result-title">结果分布</span><span class="hint">最多显示前 60 个</span></div><div class="num-chips" id="rdChips"></div></div>
        <p class="hint">整数使用 <code>crypto.getRandomValues</code> + 拒绝采样，保证区间内每个整数概率完全相等（包括负数）；小数模式在区间内生成 0–99 的随机百分位。结果只用于抽奖、抽样、测试数据等场景，不构成彩票预测。</p>
      </div>`;
    const minEl = $('#rdMin2', root), maxEl = $('#rdMax2', root), countEl = $('#rdCount', root), kindEl = $('#rdKind', root), uniqueEl = $('#rdUnique', root), sortEl = $('#rdSort', root), sepEl = $('#rdSep', root), out = $('#rdOut', root), err = $('#rdErr', root), stats = $('#rdStats2', root), chips = $('#rdChips', root);
    let nums = [];
    function randRange(max) { return K.randomInt(max); }
    function run() {
      err.hidden = true;
      let min = Math.ceil(Number(minEl.value)), max = Math.floor(Number(maxEl.value));
      if (!Number.isFinite(min) || !Number.isFinite(max)) { err.textContent = '请输入有效的最小值与最大值。'; err.hidden = false; return; }
      if (min > max) { const t = min; min = max; max = t; }
      const count = Math.max(1, Math.min(10000, parseInt(countEl.value, 10) || 1));
      const kind = kindEl.value, unique = uniqueEl.checked, span = max - min + 1;
      if (span > 4294967296) { err.textContent = '区间跨度过大（最多 4,294,967,296 个整数），请缩小最小值和最大值。'; err.hidden = false; nums = []; out.value = ''; stats.innerHTML = ''; chips.innerHTML = ''; return; }
      if (unique && kind === 'int' && count > span) { err.textContent = `区间 [${min}, ${max}] 只有 ${span} 个整数，无法不重复地生成 ${count} 个。请扩大范围或减少数量。`; err.hidden = false; nums = []; out.value = ''; stats.innerHTML = ''; chips.innerHTML = ''; return; }
      nums = [];
      if (kind === 'int') {
        if (unique) {
          const set = new Set();
          while (set.size < count) set.add(min + randRange(span));
          nums = Array.from(set);
        } else for (let i = 0; i < count; i++) nums.push(min + randRange(span));
      } else {
        const scale = 100, total = Math.round((max - min) * scale);
        for (let i = 0; i < count; i++) nums.push(Math.round((min * scale + randRange(total + 1))) / scale);
      }
      if (sortEl.value === 'asc') nums.sort((a, b) => a - b);
      else if (sortEl.value === 'desc') nums.sort((a, b) => b - a);
      const sep = sepEl.value === '\\n' ? '\n' : sepEl.value;
      out.value = nums.join(sep);
      const sum = nums.reduce((a, b) => a + b, 0);
      const mn = Math.min.apply(null, nums), mx = Math.max.apply(null, nums);
      stats.innerHTML = K.statTiles([
        ['随机数数量', String(nums.length), kind === 'int' ? '整数' : '两位小数'],
        ['最小值', String(mn), '本次结果'],
        ['最大值', String(mx), '本次结果'],
        ['平均值', (sum / nums.length).toFixed(2), '总和 ' + Number(sum.toFixed(2))],
      ], 0);
      chips.innerHTML = nums.slice(0, 60).map((n, i) => `<span class="badge${i === 0 ? ' badge-acid' : ''}">${n}</span>`).join('') + (nums.length > 60 ? `<span class="hint">… 还有 ${nums.length - 60} 个</span>` : '');
    }
    $('#rdGen', root).addEventListener('click', run);
    root.addEventListener('change', (e) => { if (e.target instanceof Element && e.target.closest('.opt-bar')) { if (uniqueEl.checked && kindEl.value !== 'int') { /* still regenerate */ } run(); } });
    $('#rdCopy2', root).addEventListener('click', () => ctx.copy(out.value, out.value ? '随机数已复制' : '还没有生成结果'));
    $('#rdLottery', root).addEventListener('click', () => {
      err.hidden = true; kindEl.value = 'int'; minEl.value = 1; maxEl.value = 33; countEl.value = 6; uniqueEl.checked = true; sortEl.value = 'asc'; sepEl.value = '、';
      const reds = new Set(); while (reds.size < 6) reds.add(1 + K.randomInt(33));
      const red = Array.from(reds).sort((a, b) => a - b); const blue = 1 + K.randomInt(16);
      nums = red.concat([blue]);
      out.value = `红球：${red.map((n) => K.pad2(n)).join(' ')}　蓝球：${K.pad2(blue)}`;
      stats.innerHTML = K.statTiles([['红球', red.map((n) => K.pad2(n)).join(' '), '1–33 选 6 个不重复'], ['蓝球', K.pad2(blue), '1–16 选 1 个'], ['总组合数', '17,721,088', '头奖理论概率 1 / 1772 万'], ['提示', '仅供娱乐', '每期开奖相互独立']], 0);
      chips.innerHTML = red.map((n) => `<span class="badge badge-acid">${K.pad2(n)}</span>`).join('') + `<span class="badge">${K.pad2(blue)}</span>`;
    });
    run();
  };

  /* ---------- 序列号生成器 ---------- */
  BT.serial = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="srPrefix">前缀 <span>例如 BOX、ORDER，可留空</span></label><input class="input input-mono" id="srPrefix" type="text" value="BOX" maxlength="12" spellcheck="false"></div>
          <div class="field field-narrow"><label class="field-label" for="srLen">随机段长度</label><input class="input input-mono" id="srLen" type="number" min="4" max="20" value="8"></div>
          <div class="field field-narrow"><label class="field-label" for="srCount">生成数量</label><input class="input input-mono" id="srCount" type="number" min="1" max="200" value="8"></div>
          <div class="field"><label class="field-label" for="srCharset">字符集</label><select class="select" id="srCharset"><option value="upperNum">大写字母 + 数字（去易混淆）</option><option value="upper">仅大写字母</option><option value="digit">仅数字</option><option value="hex">十六进制（大写）</option><option value="base32">Base32（A–Z 2–7）</option><option value="full">大小写 + 数字 + 符号</option></select></div>
          <div class="field field-narrow"><label class="field-label" for="srSep">分隔符</label><select class="select" id="srSep"><option value="-">短横线 -</option><option value="_">下划线 _</option><option value="">无分隔</option></select></div>
        </div>
        <div class="opt-bar">
          <label class="switch" for="srDate"><input type="checkbox" id="srDate" checked><span class="switch-track" aria-hidden="true"></span><span>包含日期段 YYYYMMDD</span></label>
          <label class="switch" for="srCheck"><input type="checkbox" id="srCheck" checked><span class="switch-track" aria-hidden="true"></span><span>附加 1 位校验字符</span></label>
          <label class="switch" for="srUpper"><input type="checkbox" id="srUpper" checked><span class="switch-track" aria-hidden="true"></span><span>统一大写</span></label>
          <label class="switch" for="srSeq"><input type="checkbox" id="srSeq"><span class="switch-track" aria-hidden="true"></span><span>添加递增序号（3 位）</span></label>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="srGen">重新生成</button>
          <button class="btn btn-ghost btn-sm" type="button" id="srCopy">复制全部</button>
          <button class="btn btn-ghost btn-sm" type="button" id="srDownload">下载 TXT</button>
        </div>
        <div class="stat-tiles" id="srStats"></div>
        <div class="field"><label class="field-label" for="srOut">生成结果 <span>每行一个，示例用于演示</span></label><textarea class="textarea textarea-mono" id="srOut" style="min-height:200px" spellcheck="false"></textarea></div>
        <div class="result-box"><div class="result-head"><span class="result-title">格式说明</span></div><pre class="result-pre" id="srFormat"></pre></div>
        <p class="hint">默认字符集去除了 0 / O / 1 / I 等易混淆字符，方便人工抄写与客服核对；校验字符根据前段内容的简单加权计算，仅用于发现录入错误，不是加密签名。需要更高安全性请改用 HMAC 或随机 Token。</p>
      </div>`;
    const prefixEl = $('#srPrefix', root), lenEl = $('#srLen', root), countEl = $('#srCount', root), charsetEl = $('#srCharset', root), sepEl = $('#srSep', root), out = $('#srOut', root), stats = $('#srStats', root), formatEl = $('#srFormat', root), dateEl = $('#srDate', root), checkEl = $('#srCheck', root), upperEl = $('#srUpper', root), seqEl = $('#srSeq', root);
    const SETS = { upperNum: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ', digit: '0123456789', hex: '0123456789ABCDEF', base32: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', full: 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%' };
    function randStr(set, n) { let s = ''; for (let i = 0; i < n; i++) s += set[K.randomInt(set.length)]; return s; }
    function checkChar(body) { let sum = 0; Array.from(body).forEach((ch, i) => { sum += ch.charCodeAt(0) * (i + 3); }); const set = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ'; return set[sum % set.length]; }
    function run() {
      const prefix = prefixEl.value.trim(), len = Math.max(4, Math.min(20, parseInt(lenEl.value, 10) || 8)), count = Math.max(1, Math.min(200, parseInt(countEl.value, 10) || 8));
      const sep = sepEl.value, set = SETS[charsetEl.value] || SETS.upperNum;
      const useDate = dateEl.checked, useCheck = checkEl.checked, useSeq = seqEl.checked, upper = upperEl.checked;
      const now = new Date(); const dateStr = `${now.getFullYear()}${K.pad2(now.getMonth() + 1)}${K.pad2(now.getDate())}`;
      const list = [];
      for (let i = 0; i < count; i++) {
        const parts = [];
        if (prefix) parts.push(prefix);
        if (useDate) parts.push(dateStr);
        if (useSeq) parts.push(K.pad(i + 1, 3));
        const rnd = randStr(set, len);
        parts.push(rnd);
        let body = parts.join(sep);
        if (useCheck) { const chk = checkChar(body); body += sep + chk; }
        list.push(upper ? body.toUpperCase() : body);
      }
      out.value = list.join('\n');
      const sample = list[0] || '';
      stats.innerHTML = K.statTiles([
        ['生成数量', String(count), '每行一个'],
        ['单号长度', String(sample.length), '字符（含分隔符）'],
        ['随机段熵值', (len * Math.log2(set.length)).toFixed(1) + ' bit', set.length + ' 个候选字符 × ' + len + ' 位'],
        ['理论组合数', Math.pow(set.length, len).toExponential(2), '随机段空间'],
      ], 2);
      formatEl.textContent = `${prefix || '(无前缀)'}${sep}${useDate ? dateStr + sep : ''}${useSeq ? '001' + sep : ''}${randStr(set, Math.min(len, 6)) + (len > 6 ? '…' : '')}${useCheck ? sep + '[校验位]' : ''}\n\n段数：${[prefix, useDate, useSeq, '随机段', useCheck].filter(Boolean).length} 段 · 字符集 ${set.length} 种 · 随机长度 ${len} 位`;
    }
    ['#srPrefix', '#srLen', '#srCount'].forEach((sel) => $(sel, root).addEventListener('input', K.debounce(run, 120)));
    [charsetEl, sepEl].forEach((x) => x.addEventListener('change', run));
    [dateEl, checkEl, upperEl, seqEl].forEach((x) => x.addEventListener('change', run));
    $('#srGen', root).addEventListener('click', run);
    $('#srCopy', root).addEventListener('click', () => ctx.copy(out.value, '序列号已复制'));
    $('#srDownload', root).addEventListener('click', () => ctx.download('box-serials.txt', out.value, 'text/plain;charset=utf-8'));
    run();
  };

  /* ---------- HMAC 计算器 ---------- */
  BT.hmac = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field"><label class="field-label" for="hmKey">密钥 Key <span>UTF-8 文本，请勿在公共设备上输入生产密钥</span></label><input class="input input-mono" id="hmKey" type="text" value="cfi-ccwu-cc-secret" spellcheck="false" autocomplete="off"></div>
        <div class="field"><label class="field-label" for="hmMsg">消息内容 Message</label><textarea class="textarea textarea-mono" id="hmMsg" style="min-height:120px" spellcheck="false">GET\n/tools\n2026-12-23T08:00:00Z</textarea></div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="hmAlg">哈希算法</label><select class="select select-sm" id="hmAlg"><option value="SHA-256">HMAC-SHA256</option><option value="SHA-512">HMAC-SHA512</option><option value="SHA-1">HMAC-SHA1</option><option value="SHA-384">HMAC-SHA384</option></select></div>
          <label class="switch" for="hmUpper"><input type="checkbox" id="hmUpper"><span class="switch-track" aria-hidden="true"></span><span>十六进制大写</span></label>
          <div class="field opt-field"><label class="field-label" for="hmPreset">示例场景</label><select class="select select-sm" id="hmPreset"><option value="">选择填充示例…</option><option value="api">API 请求签名</option><option value="webhook">Webhook 验签</option><option value="empty">空消息测试</option></select></div>
        </div>
        <div class="alert alert-error" id="hmError" hidden></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">HEX 输出</span><button class="btn btn-xs btn-primary" type="button" id="hmCopyHex">复制 HEX</button></div>
          <pre class="result-pre" id="hmHex" style="white-space:pre-wrap;word-break:break-all">—</pre>
        </div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">BASE64 输出</span><button class="btn btn-xs btn-ghost" type="button" id="hmCopyB64">复制 Base64</button></div>
          <pre class="result-pre" id="hmB64" style="white-space:pre-wrap;word-break:break-all">—</pre>
        </div>
        <div class="stat-tiles" id="hmStats"></div>
        <p class="hint">HMAC（Hash-based Message Authentication Code）用密钥与消息共同计算摘要，用于接口签名、Webhook 验签与 JWT HS256 签名。计算由浏览器 WebCrypto 完成，全部在本地进行，不会上传密钥与消息。</p>
      </div>`;
    const keyEl = $('#hmKey', root), msgEl = $('#hmMsg', root), algEl = $('#hmAlg', root), upperEl = $('#hmUpper', root), presetEl = $('#hmPreset', root), err = $('#hmError', root), hexEl = $('#hmHex', root), b64El = $('#hmB64', root), stats = $('#hmStats', root);
    let seq = 0, hex = '', b64 = '';
    async function run() {
      err.hidden = true;
      const my = ++seq;
      try {
        if (!window.crypto || !crypto.subtle) throw new Error('当前环境不支持 WebCrypto，请通过 HTTPS 访问。');
        const key = await crypto.subtle.importKey('raw', K.bytes(keyEl.value), { name: 'HMAC', hash: algEl.value }, false, ['sign']);
        const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, K.bytes(msgEl.value)));
        if (my !== seq) return;
        hex = Array.from(sig).map((b) => b.toString(16).padStart(2, '0')).join('');
        b64 = K.b64(sig.buffer);
        hexEl.textContent = upperEl.checked ? hex.toUpperCase() : hex;
        b64El.textContent = b64;
        stats.innerHTML = K.statTiles([
          ['输出长度', String(sig.length * 8) + ' bit', sig.length + ' 字节'],
          ['算法', 'HMAC-' + algEl.value, 'WebCrypto 标准实现'],
          ['密钥长度', String(K.bytes(keyEl.value).length) + ' 字节', keyEl.value ? 'UTF-8 原始字节' : '空密钥（不推荐）'],
          ['消息长度', String(K.bytes(msgEl.value).length) + ' 字节', msgEl.value.length + ' 字符'],
        ], 0);
      } catch (e) {
        if (my !== seq) return;
        err.textContent = '计算失败：' + (e && e.message ? e.message : String(e)); err.hidden = false; hexEl.textContent = '—'; b64El.textContent = '—'; stats.innerHTML = ''; hex = ''; b64 = '';
      }
    }
    [keyEl, msgEl].forEach((x) => x.addEventListener('input', K.debounce(run, 160)));
    algEl.addEventListener('change', run); upperEl.addEventListener('change', run);
    presetEl.addEventListener('change', () => {
      const v = presetEl.value;
      if (v === 'api') { keyEl.value = 'sk_cfi_ccwu_cc_demo_secret'; msgEl.value = 'POST\n/v1/tools/run\ntimestamp=1766400000\n{"tool":"ip","query":"203.0.113.7"}'; algEl.value = 'SHA-256'; run(); }
      else if (v === 'webhook') { keyEl.value = 'whsec_box_demo_key'; msgEl.value = '{"event":"tool.deployed","id":"evt_20261223","time":1766400000}'; algEl.value = 'SHA-256'; run(); }
      else if (v === 'empty') { keyEl.value = 'key'; msgEl.value = ''; algEl.value = 'SHA-1'; run(); }
      presetEl.value = '';
    });
    $('#hmCopyHex', root).addEventListener('click', () => ctx.copy(hexEl.textContent === '—' ? '' : hexEl.textContent, 'HEX 结果已复制'));
    $('#hmCopyB64', root).addEventListener('click', () => ctx.copy(b64El.textContent === '—' ? '' : b64El.textContent, 'Base64 结果已复制'));
    run();
  };

  /* ---------- AES-GCM 加解密 ---------- */
  BT.aes = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="panel-row">
          <div class="seg" id="aeMode"><button class="is-active" type="button" data-ae="enc">明文 → 加密</button><button type="button" data-ae="dec">密文 → 解密</button></div>
          <span class="badge">AES-256-GCM · PBKDF2-SHA256 · 200,000 次迭代</span>
        </div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="aePass">口令 / 密码 <span>加解密必须一致；请使用高强度口令</span></label><input class="input input-mono" id="aePass" type="text" value="cfi-ccwu-cc-demo-passphrase" spellcheck="false" autocomplete="off"></div>
        </div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="aeIn" id="aeInLabel">明文</label><textarea class="textarea textarea-mono" id="aeIn" style="min-height:180px" spellcheck="false">打开百宝箱，顺手解决小麻烦。cfi.ccwu.cc 本地加密示例。</textarea></div>
          <div class="field"><label class="field-label" for="aeOut">密文（Base64）</label><textarea class="textarea textarea-mono" id="aeOut" readonly style="min-height:180px" spellcheck="false"></textarea></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="aeRun">开始加密</button>
          <button class="btn btn-ghost btn-sm" type="button" id="aeSwap">把输出放回输入并切换模式</button>
          <button class="btn btn-ghost btn-sm" type="button" id="aeCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="aeClear">清空</button>
        </div>
        <div class="alert alert-error" id="aeError" hidden></div>
        <div class="alert alert-ok" id="aeOk" hidden></div>
        <div class="stat-tiles" id="aeStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">密文封装格式</span></div><pre class="result-pre">Base64( salt(16B) + iv(12B) + ciphertext + authTag(16B) )</pre><p class="hint" style="margin-top:8px">每次加密都会重新随机生成 16 字节 salt 与 12 字节 IV，因此相同明文与口令每次得到的密文都不同。</p></div>
          <div class="result-box"><div class="result-head"><span class="result-title">安全说明</span></div>
            <ul class="plain-list">
              <li>使用浏览器原生 WebCrypto，AES-256-GCM 提供机密性与完整性校验。</li>
              <li>口令通过 PBKDF2-SHA256 迭代 200,000 次派生 256 位密钥，抵抗暴力破解。</li>
              <li>GCM 认证标签校验失败时（口令错误或密文被修改）解密会直接报错，不输出残缺明文。</li>
              <li>全部计算在本地完成，不会上传数据；丢失口令后无法恢复密文，请妥善保管。</li>
            </ul>
          </div>
        </div>
      </div>`;
    const passEl = $('#aePass', root), input = $('#aeIn', root), out = $('#aeOut', root), inLabel = $('#aeInLabel', root), modeEl = $('#aeMode', root), runBtn = $('#aeRun', root), err = $('#aeError', root), ok = $('#aeOk', root), stats = $('#aeStats', root);
    let mode = 'enc', lastOut = '', busy = false;
    async function deriveKey(pass, salt, iterations) {
      const base = await crypto.subtle.importKey('raw', K.bytes(pass), 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    }
    async function run() {
      if (busy) return;
      err.hidden = true; ok.hidden = true;
      const pass = passEl.value, text = input.value;
      if (!text.trim() && mode === 'enc') { out.value = ''; stats.innerHTML = ''; return; }
      if (!pass) { err.textContent = '请输入口令后再进行加解密。'; err.hidden = false; return; }
      if (!window.crypto || !crypto.subtle) { err.textContent = '当前环境不支持 WebCrypto，请通过 HTTPS 访问。'; err.hidden = false; return; }
      busy = true; runBtn.disabled = true; runBtn.textContent = '计算中…';
      try {
        if (mode === 'enc') {
          const salt = crypto.getRandomValues(new Uint8Array(16));
          const iv = crypto.getRandomValues(new Uint8Array(12));
          const key = await deriveKey(pass, salt, 200000);
          const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, tagLength: 128 }, key, K.bytes(text)));
          const packed = new Uint8Array(salt.length + iv.length + ct.length);
          packed.set(salt, 0); packed.set(iv, 16); packed.set(ct, 28);
          lastOut = K.b64(packed.buffer);
          out.value = lastOut;
          ok.hidden = false; ok.textContent = '加密成功：已生成随机 salt / IV，并输出 Base64 密文。';
          stats.innerHTML = K.statTiles([
            ['明文长度', String(K.bytes(text).length) + ' 字节', Array.from(text).length + ' 字符'],
            ['密文长度', String(packed.length) + ' 字节', 'salt 16 + iv 12 + 数据 ' + ct.length],
            ['Base64 长度', String(lastOut.length) + ' 字符', K.fmtBytes(K.bytes(lastOut).length)],
            ['算法参数', 'AES-256-GCM', 'PBKDF2 200,000 次 / SHA-256'],
          ], 0);
        } else {
          let packed;
          try { packed = K.unb64(text.trim()); } catch (e) { throw new Error('密文不是有效的 Base64 字符串。'); }
          if (packed.length < 28 + 16) throw new Error('密文长度不足，至少需要 44 字节（salt + iv + 认证标签）。');
          const salt = packed.slice(0, 16), iv = packed.slice(16, 28), ct = packed.slice(28);
          const key = await deriveKey(pass, salt, 200000);
          const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, tagLength: 128 }, key, ct);
          const textOut = new TextDecoder('utf-8', { fatal: false }).decode(plain);
          lastOut = textOut; out.value = textOut;
          ok.hidden = false; ok.textContent = '解密成功：GCM 认证标签校验通过，已还原明文。';
          stats.innerHTML = K.statTiles([
            ['明文长度', String(plain.byteLength) + ' 字节', Array.from(textOut).length + ' 字符'],
            ['密文长度', String(packed.length) + ' 字节', '含 salt / iv / tag'],
            ['校验结果', '认证通过', 'GCM auth tag 有效'],
            ['算法参数', 'AES-256-GCM', 'PBKDF2 200,000 次 / SHA-256'],
          ], 0);
        }
      } catch (e) {
        out.value = ''; lastOut = '';
        err.textContent = mode === 'dec' ? '解密失败：口令错误，或密文被修改 / 不完整。' : '加密失败：' + (e && e.message ? e.message : String(e));
        err.hidden = false; stats.innerHTML = '';
      }
      busy = false; runBtn.disabled = false; runBtn.textContent = mode === 'enc' ? '开始加密' : '开始解密';
    }
    $('#aeMode', root).addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-ae]') : null;
      if (!b || (b.dataset.ae === 'dec') === (mode === 'dec')) return;
      mode = b.dataset.ae;
      $$('[data-ae]', root).forEach((x) => x.classList.toggle('is-active', x === b));
      inLabel.textContent = mode === 'enc' ? '明文' : '密文（Base64）';
      out.previousElementSibling.textContent = mode === 'enc' ? '密文（Base64）' : '明文';
      out.value = ''; err.hidden = true; ok.hidden = true; stats.innerHTML = '';
      runBtn.textContent = mode === 'enc' ? '开始加密' : '开始解密';
      if (mode === 'enc') { input.value = '打开百宝箱，顺手解决小麻烦。cfi.ccwu.cc 本地加密示例。'; run(); }
    });
    runBtn.addEventListener('click', run);
    $('#aeSwap', root).addEventListener('click', () => {
      const prev = out.value; if (!prev) { ctx.toast('还没有输出内容可交换'); return; }
      const next = mode === 'enc' ? 'dec' : 'enc';
      mode = next; $$('[data-ae]', root).forEach((x) => x.classList.toggle('is-active', x.dataset.ae === next));
      inLabel.textContent = mode === 'enc' ? '明文' : '密文（Base64）'; out.previousElementSibling.textContent = mode === 'enc' ? '密文（Base64）' : '明文';
      input.value = prev; out.value = ''; runBtn.textContent = mode === 'enc' ? '开始加密' : '开始解密';
      run();
    });
    $('#aeCopy', root).addEventListener('click', () => ctx.copy(out.value, out.value ? '结果已复制' : '还没有可复制的结果'));
    $('#aeClear', root).addEventListener('click', () => { input.value = ''; out.value = ''; err.hidden = true; ok.hidden = true; stats.innerHTML = ''; input.focus(); });
    run();
  };

  /* ---------- TOTP 动态口令 ---------- */
  BT.totp = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="tpSecret">Base32 密钥 <span>从 2FA 设置中获取，仅在本地使用</span></label><input class="input input-mono" id="tpSecret" type="text" value="JBSWY3DPEHPK3PXP" spellcheck="false" autocomplete="off"></div>
          <div class="field field-narrow"><label class="field-label" for="tpDigits">位数</label><select class="select" id="tpDigits"><option value="6" selected>6 位</option><option value="8">8 位</option></select></div>
          <div class="field field-narrow"><label class="field-label" for="tpPeriod">周期（秒）</label><input class="input input-mono" id="tpPeriod" type="number" min="5" max="300" value="30"></div>
          <div class="field field-narrow"><label class="field-label" for="tpAlg">算法</label><select class="select" id="tpAlg"><option value="SHA-1" selected>SHA-1</option><option value="SHA-256">SHA-256</option><option value="SHA-512">SHA-512</option></select></div>
        </div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="tpTs">指定时间戳（秒，留空用当前时间）</label><input class="input input-sm input-mono" id="tpTs" type="number" placeholder="例如 1766400000" spellcheck="false"></div>
          <div class="field opt-field"><label class="field-label" for="tpSecretFmt">密钥格式</label><select class="select select-sm" id="tpSecretFmt"><option value="b32">Base32</option><option value="hex">十六进制</option><option value="utf8">UTF-8 文本</option></select></div>
        </div>
        <div class="alert alert-error" id="tpError" hidden></div>
        <div class="totp-stage">
          <div class="totp-label">当前动态验证码</div>
          <div class="totp-code" id="tpCode">------</div>
          <div class="totp-bar"><i id="tpBar" style="width:0%"></i></div>
          <div class="totp-sub" id="tpSub">剩余 — 秒</div>
        </div>
        <div class="panel-actions center-actions">
          <button class="btn btn-primary" type="button" id="tpCopy">复制验证码</button>
          <button class="btn btn-outline" type="button" id="tpNext">查看下一个周期</button>
          <button class="btn btn-ghost btn-sm" type="button" id="tpReset">恢复当前时间</button>
        </div>
        <div class="stat-tiles" id="tpStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">当前周期信息</span></div><div class="kv-grid kv-grid-2" id="tpGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">TOTP 的工作原理</span></div>
            <ul class="plain-list">
              <li>TOTP 将「密钥 + 当前时间片」做 HMAC 运算，再动态截断为 6 位数字。</li>
              <li>时间片 counter = floor(Unix 时间 ÷ 周期)，默认周期 30 秒，因此验证码每 30 秒变化一次。</li>
              <li>服务端通常允许前后各 1 个周期的偏差，以容忍时钟不同步。</li>
              <li>大多数网站使用 Base32 密钥 + SHA-1 + 6 位 + 30 秒；若密钥带空格可保留，本工具会自动忽略。</li>
              <li>本工具完全离线计算，不会保存或上传密钥；请勿在公共电脑粘贴重要账号的 2FA 密钥。</li>
            </ul>
          </div>
        </div>
      </div>`;
    const secretEl = $('#tpSecret', root), digitsEl = $('#tpDigits', root), periodEl = $('#tpPeriod', root), algEl = $('#tpAlg', root), tsEl = $('#tpTs', root), fmtEl = $('#tpSecretFmt', root), err = $('#tpError', root), codeEl = $('#tpCode', root), bar = $('#tpBar', root), subEl = $('#tpSub', root), stats = $('#tpStats', root), grid = $('#tpGrid', root);
    let timer = null, offsetPeriods = 0, lastCode = '', lastInfo = null, computing = false;
    function keyBytes() {
      const raw = secretEl.value.trim();
      if (!raw) throw new Error('请输入 Base32 密钥。');
      if (fmtEl.value === 'hex') {
        const s = raw.replace(/\s+/g, '').replace(/0x/gi, '');
        if (!/^[0-9a-fA-F]+$/.test(s) || s.length % 2) throw new Error('十六进制密钥格式不正确（应为偶数位 0-9 a-f）。');
        const out = new Uint8Array(s.length / 2); for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16); return out;
      }
      if (fmtEl.value === 'utf8') return K.bytes(raw);
      return b32decode(raw);
    }
    async function totpFor(secret, counter, digits, alg) {
      const msg = new ArrayBuffer(8); const dv = new DataView(msg);
      dv.setUint32(0, Math.floor(counter / 0x100000000)); dv.setUint32(4, counter >>> 0);
      const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: alg }, false, ['sign']);
      const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg));
      const off = h[h.length - 1] & 0x0f;
      const bin = ((h[off] & 0x7f) << 24) | ((h[off + 1] & 0xff) << 16) | ((h[off + 2] & 0xff) << 8) | (h[off + 3] & 0xff);
      const mod = Math.pow(10, digits);
      return String(bin % mod).padStart(digits, '0');
    }
    async function tick(force) {
      if (computing) return; computing = true;
      try {
        err.hidden = true;
        const kb = keyBytes();
        const digits = Number(digitsEl.value) || 6, period = Math.max(5, Math.min(300, parseInt(periodEl.value, 10) || 30)), alg = algEl.value;
        const fixed = tsEl.value.trim() === '' ? null : Number(tsEl.value);
        const nowMs = fixed != null && Number.isFinite(fixed) ? fixed * 1000 : Date.now();
        const counter = Math.floor(nowMs / 1000 / period) + offsetPeriods;
        const code = await totpFor(kb, counter, digits, alg);
        if (!document.body.contains(root)) { computing = false; return; }
        const remainMs = fixed != null ? 0 : (period - ((Date.now() / 1000) % period)) * 1000;
        const remain = fixed != null ? period : Math.max(0, Math.ceil(remainMs / 1000));
        lastCode = code;
        codeEl.textContent = code.length === 6 ? code.slice(0, 3) + ' ' + code.slice(3) : code.length === 8 ? code.slice(0, 4) + ' ' + code.slice(4) : code;
        bar.style.width = fixed != null ? '100%' : ((1 - remainMs / (period * 1000)) * 100).toFixed(1) + '%';
        bar.classList.toggle('is-low', remain <= 5);
        subEl.textContent = fixed != null ? '使用指定时间戳 · 固定验证码' : `剩余 ${remain} 秒 · 每 ${period} 秒刷新` + (offsetPeriods ? ` · 偏移 ${offsetPeriods > 0 ? '+' : ''}${offsetPeriods} 个周期` : '');
        if (force || !lastInfo || lastInfo.code !== code || lastInfo.remain !== remain) {
          lastInfo = { code, remain, period, counter, alg, digits };
          const dt = new Date(counter * period * 1000);
          stats.innerHTML = K.statTiles([
            ['当前验证码', code.slice(0, 3) + ' ' + code.slice(3), digits + ' 位数字'],
            ['剩余有效时间', remain + ' 秒', '周期 ' + period + ' 秒'],
            ['算法', 'HMAC-' + alg, '动态截断 31 位'],
            ['密钥长度', String(kb.length * 8) + ' bit', kb.length + ' 字节'],
          ], 1);
          grid.innerHTML = K.kv([
            ['Counter', String(counter)],
            ['周期起点', dt.toLocaleString('zh-CN', { hour12: false })],
            ['周期终点', new Date(dt.getTime() + period * 1000).toLocaleString('zh-CN', { hour12: false })],
            ['时间戳（秒）', String(Math.floor(nowMs / 1000))],
            ['位数', digits + ' 位'],
            ['密钥格式', fmtEl.value === 'b32' ? 'Base32' : fmtEl.value === 'hex' ? '十六进制' : 'UTF-8'],
            ['当前码', code],
            ['状态', remain > 0 ? '有效' : '已过期'],
          ], true);
        }
      } catch (e) {
        if (document.body.contains(root)) { err.textContent = e.message || '计算失败'; err.hidden = false; codeEl.textContent = '------'; subEl.textContent = '—'; stats.innerHTML = ''; grid.innerHTML = ''; lastCode = ''; }
      }
      computing = false;
    }
    function restart() { if (timer) clearInterval(timer); offsetPeriods = 0; lastInfo = null; tick(true); timer = setInterval(() => { if (!document.body.contains(root)) { clearInterval(timer); return; } tick(false); }, 250); }
    [secretEl, tsEl].forEach((x) => x.addEventListener('input', K.debounce(restart, 200)));
    [digitsEl, periodEl, algEl, fmtEl].forEach((x) => x.addEventListener('change', restart));
    $('#tpCopy', root).addEventListener('click', () => ctx.copy(lastCode, lastCode ? '动态验证码已复制' : '还没有可用验证码'));
    $('#tpNext', root).addEventListener('click', () => { offsetPeriods++; lastInfo = null; tick(true); ctx.toast('已切换到下一个周期' + (offsetPeriods > 0 ? '（+' + offsetPeriods + '）' : '')); });
    $('#tpReset', root).addEventListener('click', () => { tsEl.value = ''; restart(); ctx.toast('已恢复当前时间'); });
    if (secretEl.value.trim().toUpperCase() === 'JBSWY3DPEHPK3PXP') {
      // RFC 6238 test secret "12345678901234567890" in Base32 is GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ; default demo uses classic example secret
    }
    restart();
  };

  /* ---------- Base32 编解码 ---------- */
  BT.base32 = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'b32',
      inputLabel: '输入内容',
      outputLabel: '输出结果',
      defaultInput: 'cfi.ccwu.cc 百宝箱',
      placeholder: '文本，或 Base32 字符串（A–Z、2–7）',
      options: [
        { id: 'b32Mode', type: 'select', label: '转换方向', def: 'encode', choices: [['encode', '文本 → Base32'], ['decode', 'Base32 → 文本']] },
        { id: 'b32Pad', type: 'check', label: '编码时补 = 到 8 的倍数', def: true },
        { id: 'b32Upper', type: 'check', label: '输出大写', def: true },
      ],
      run(input, o) {
        if (o.b32Mode === 'encode') {
          const bytes = K.bytes(input);
          let out = b32encode(bytes);
          if (o.b32Pad) { while (out.length % 8 !== 0) out += '='; }
          if (!o.b32Upper) out = out.toLowerCase();
          return {
            out, inMeta: Array.from(input).length + ' 字符', outMeta: out.length + ' 字符',
            stats: [
              ['原始字节', String(bytes.length), 'UTF-8 编码'],
              ['Base32 长度', String(out.length), '每 5 位编码 1 个字符'],
              ['填充 = 数量', String((out.match(/=/g) || []).length), '补齐 8 字符分组'],
              ['编码效率', '160%', '比原文多约 60% 体积（Base64 为 133%）'],
            ],
            notice: 'Base32 字母表为 A–Z 与 2–7，不含 0/1/8/9，适合人工抄写、TOTP 密钥与不区分大小写的场景；编码后体积约为原文的 1.6 倍。',
          };
        }
        const clean = input.trim();
        if (!clean) return { out: '', error: '请输入 Base32 字符串。', stats: [] };
        let bytes;
        try { bytes = b32decode(clean); } catch (e) { return { out: '', error: e.message, stats: [] }; }
        let out;
        try { out = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e2) { return { out: '', error: '解码后的字节不是有效的 UTF-8 文本，可能输入的不是文本类型的 Base32 数据。', stats: [] }; }
        return {
          out, inMeta: clean.replace(/=+$/, '').length + ' 个有效字符', outMeta: Array.from(out).length + ' 字符',
          stats: [
            ['解码字节', String(bytes.length), 'Base32 按 5 bit 还原'],
            ['输出字符', String(Array.from(out).length), K.fmtBytes(bytes.length)],
            ['输入填充', /=$/.test(clean) ? '包含 =' : '无填充', '解码时可省略 ='],
            ['合法性', '有效', '字符均在 A–Z / 2–7 范围内'],
          ],
          notice: '解码时会自动忽略空格、换行与末尾的 =，且不区分大小写；如果数据不是 UTF-8 文本，会提示解码失败。',
        };
      },
    });
  };

  /* ---------- MD5 哈希 ---------- */
  BT.md5 = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'md5',
      inputLabel: '输入文本',
      outputLabel: 'MD5 哈希值（32 位十六进制）',
      inputMono: false, outputMono: true,
      defaultInput: 'hello cfi.ccwu.cc',
      placeholder: '输入任意文本，实时计算 MD5',
      options: [
        { id: 'md5Upper', type: 'check', label: '大写输出', def: false },
      ],
      extraActions: '<span class="hint" style="align-self:center">对比哈希：</span><input class="input input-sm input-mono" id="md5Cmp" type="text" placeholder="粘贴 MD5 校验值" style="max-width:280px" spellcheck="false" autocomplete="off"><span class="badge" id="md5CmpBadge" hidden></span>',
      run(input, o) {
        const h = md5Hex(input);
        const out = o.md5Upper ? h.toUpperCase() : h;
        return {
          out,
          inMeta: Array.from(input).length + ' 字符',
          outMeta: '32 个十六进制字符 · 128 bit',
          stats: [
            ['MD5', out, '128 位消息摘要'],
            ['UTF-8 字节', String(K.bytes(input).length), K.fmtBytes(K.bytes(input).length)],
            ['十六进制长度', '32', '每字节 2 个字符'],
            ['输出大小写', o.md5Upper ? '大写' : '小写', '可通过上方开关切换'],
          ],
          notice: 'MD5 已被证明存在碰撞攻击，不能用于密码存储、数字签名或安全校验；它仍适合做文件完整性快速比对、缓存键等非对抗场景。密码请使用 bcrypt / scrypt / Argon2。',
        };
      },
      onInit(r, runFn) {
        const cmp = $('#md5Cmp', r), badge = $('#md5CmpBadge', r);
        function check() {
          const h = md5Hex($('#md5In', r).value);
          const v = cmp.value.trim().toLowerCase();
          if (!v) { badge.hidden = true; cmp.style.borderColor = ''; return; }
          if (!/^[0-9a-f]{32}$/.test(v)) { badge.hidden = false; badge.textContent = '格式不正确'; badge.className = 'badge'; cmp.style.borderColor = ''; return; }
          const ok = v === h;
          badge.hidden = false; badge.textContent = ok ? '✓ 一致' : '✗ 不一致';
          badge.className = 'badge' + (ok ? ' badge-acid' : '');
          cmp.style.borderColor = ok ? '#111' : '#c0392b';
        }
        cmp.addEventListener('input', K.debounce(check, 80));
        $('#md5In', r).addEventListener('input', K.debounce(check, 80));
        $('#md5Upper', r).addEventListener('change', check);
        void runFn;
      },
    });
  };

  /* ---------- 古典密码 ---------- */
  BT.cipher = function (root, ctx) {
    const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', '/': '-..-.', '-': '-....-', '(': '-.--.', ')': '-.--.-', ':': '---...', "'": '.----.', '=': '-...-', '@': '.--.-.' };
    const REV = {}; Object.keys(MORSE).forEach((k) => { REV[MORSE[k]] = k; });
    K.textTransform(root, ctx, {
      prefix: 'cip',
      inputLabel: '输入文本',
      outputLabel: '转换结果',
      inputMono: false, outputMono: false,
      defaultInput: 'Open the box, get the tools! 2026',
      placeholder: '输入英文、数字或摩斯电码（用空格分隔字母，/ 分隔单词）',
      options: [
        { id: 'cipType', type: 'select', label: '密码类型', def: 'caesar', choices: [['caesar', '凯撒密码'], ['vigenere', '维吉尼亚密码'], ['railfence', '栅栏密码'], ['morse', '摩斯电码']] },
        { id: 'cipMode', type: 'select', label: '方向', def: 'enc', choices: [['enc', '加密 / 编码'], ['dec', '解密 / 解码']] },
        { id: 'cipKey', type: 'text', label: '密钥 / 位移 / 栏数', def: '3', placeholder: '凯撒填数字，维吉尼亚填字母，栅栏填栏数' },
        { id: 'cipKeep', type: 'check', label: '保留大小写与非字母字符', def: true },
      ],
      run(input, o) {
        const type = o.cipType, dec = o.cipMode === 'dec', keyRaw = String(o.cipKey || '').trim();
        let out = '', note = '';
        const shiftCh = (ch, delta) => { const c = ch.charCodeAt(0); if (c >= 65 && c <= 90) return String.fromCharCode(65 + (((c - 65 + delta) % 26) + 26) % 26); if (c >= 97 && c <= 122) return String.fromCharCode(97 + (((c - 97 + delta) % 26) + 26) % 26); return ch; };
        if (type === 'caesar') {
          let shift = parseInt(keyRaw, 10); if (!Number.isFinite(shift)) return { out: '', error: '凯撒密码的密钥必须是整数位移，例如 3 或 -3。', stats: [] };
          shift = ((dec ? -shift : shift) % 26 + 26) % 26;
          out = Array.from(input).map((ch) => /[A-Za-z]/.test(ch) ? shiftCh(ch, shift) : ch).join('');
          note = `凯撒密码：每个英文字母向后移动 ${shift} 位（当前方向：${dec ? '解密' : '加密'}）。中文、数字与符号保持不变。`;
        } else if (type === 'vigenere') {
          const key = keyRaw.replace(/[^A-Za-z]/g, '').toUpperCase();
          if (!key) return { out: '', error: '维吉尼亚密码需要一个只包含英文字母的密钥，例如 BOX。', stats: [] };
          let ki = 0;
          out = Array.from(input).map((ch) => {
            if (!/[A-Za-z]/.test(ch)) return ch;
            const base = ch >= 'a' && ch <= 'z' ? 97 : 65;
            const k = key.charCodeAt(ki % key.length) - 65;
            ki++;
            const offset = dec ? -k : k;
            return String.fromCharCode(base + ((ch.charCodeAt(0) - base + offset) % 26 + 26) % 26);
          }).join('');
          note = `维吉尼亚密码：使用密钥「${key}」循环加密英文字母，非字母字符不消耗密钥位。`;
        } else if (type === 'railfence') {
          const rails = parseInt(keyRaw, 10);
          if (!Number.isFinite(rails) || rails < 2) return { out: '', error: '栅栏密码的栏数必须是 ≥ 2 的整数。', stats: [] };
          const chars = Array.from(input);
          if (rails >= chars.length) { out = input; note = '栏数大于等于文本长度，内容保持不变。'; }
          else if (!dec) {
            const rows = Array.from({ length: rails }, () => []);
            let r = 0, dir = 1;
            chars.forEach((ch) => { rows[r].push(ch); if (r === 0) dir = 1; else if (r === rails - 1) dir = -1; r += dir; });
            out = rows.map((row) => row.join('')).join('');
            note = `栅栏密码：把文本按之字形写入 ${rails} 栏，再按行读出。空格与标点也参与排列。`;
          } else {
            const n = chars.length;
            const pattern = []; let r = 0, dir = 1;
            for (let i = 0; i < n; i++) { pattern.push(r); if (r === 0) dir = 1; else if (r === rails - 1) dir = -1; r += dir; }
            const counts = Array(rails).fill(0); pattern.forEach((x) => counts[x]++);
            const rows = []; let pos = 0;
            for (let i = 0; i < rails; i++) { rows.push(chars.slice(pos, pos + counts[i])); pos += counts[i]; }
            const idx = Array(rails).fill(0);
            out = pattern.map((row) => rows[row][idx[row]++]).join('');
            note = `栅栏密码解密：按 ${rails} 栏还原之字形读取顺序。若原文长度不确定，可尝试相邻栏数。`;
          }
        } else {
          if (!dec) {
            const tokens = input.trim().toUpperCase().split(/\s+/).filter(Boolean);
            out = tokens.map((word) => word.split('').map((ch) => MORSE[ch] || '?').join(' ')).join(' / ');
            note = '摩斯电码：字母之间用空格分隔，单词之间用 / 分隔；不支持的字符会显示为 ?。';
          } else {
            const norm = input.trim().replace(/\s*\/\s*/g, ' / ').replace(/\s+/g, ' ');
            const words = norm.split(' / ');
            out = words.map((w) => w.trim().split(' ').filter(Boolean).map((code) => REV[code] || '?').join('')).join(' ');
            note = '摩斯电码解码：空格分隔字母，/ 分隔单词；无法识别的码会显示为 ?。';
          }
        }
        return {
          out,
          inMeta: Array.from(input).length + ' 字符',
          outMeta: Array.from(out).length + ' 字符',
          stats: [
            ['密码类型', { caesar: '凯撒密码', vigenere: '维吉尼亚密码', railfence: '栅栏密码', morse: '摩斯电码' }[type], dec ? '解密 / 解码' : '加密 / 编码'],
            ['密钥', type === 'morse' ? '不使用密钥' : (keyRaw || '未填写'), type === 'caesar' ? '字母位移' : type === 'vigenere' ? '关键词循环移位' : type === 'railfence' ? '之字形栏数' : '点划编码'],
            ['输入长度', String(Array.from(input).length), '字符'],
            ['输出长度', String(Array.from(out).length), '字符'],
          ],
          notice: note + ' 古典密码只适合趣味练习与解谜，不具备现代加密安全性。',
        };
      },
    });
  };

  /* ---------- 文件哈希校验 ---------- */
  BT.filehash = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="fhZone">
          <input type="file" id="fhFile" hidden>
          <div class="drop-icon" aria-hidden="true">⬆</div>
          <strong>拖拽文件到这里，或点击选择文件</strong>
          <span>文件只在浏览器本地读取与计算，不会上传到任何服务器</span>
          <button class="btn btn-primary btn-sm" type="button" id="fhPick">选择文件</button>
        </div>
        <div class="alert alert-error" id="fhError" hidden></div>
        <div class="stat-tiles" id="fhStats"></div>
        <div class="result-box" id="fhInspectBox" hidden>
          <div class="result-head"><span class="result-title">文件头体检</span><span class="hint" id="fhInspectMeta"></span></div>
          <div id="fhInspectTable"></div>
          <pre class="fh-hexdump" id="fhHex" aria-label="文件前 256 字节十六进制预览"></pre>
        </div>
        <div class="result-box" id="fhResultBox" hidden>
          <div class="result-head"><span class="result-title">哈希结果</span><span class="hint" id="fhSizeMeta"></span></div>
          <div id="fhHashes"></div>
        </div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">校验值比对</span></div>
            <div class="field" style="margin-bottom:8px"><label class="field-label" for="fhCompare">粘贴官方提供的哈希值（MD5 / SHA-1 / SHA-256 / SHA-512）</label><input class="input input-mono" id="fhCompare" type="text" placeholder="例如 SHA-256 或 MD5 校验值" spellcheck="false" autocomplete="off"></div>
            <div class="alert alert-info" id="fhCompareOut">选择文件后，在此粘贴发布页提供的校验值即可判断文件是否一致。</div>
          </div>
          <div class="result-box"><div class="result-head"><span class="result-title">哈希算法说明</span></div>
            <ul class="plain-list">
              <li><strong>MD5</strong>：128 位，速度快，已存在碰撞风险，仅建议用于下载完整性快速比对。</li>
              <li><strong>SHA-1</strong>：160 位，同样已被攻破，不用于签名，仅兼容旧系统校验。</li>
              <li><strong>SHA-256</strong>：256 位，目前软件发布校验与区块链的通用标准，推荐优先使用。</li>
              <li><strong>SHA-512</strong>：512 位，安全性更高，适合大文件与高安全场景。</li>
              <li>MD5 / SHA-1 在本地用 JavaScript 计算，SHA-256 / SHA-512 使用浏览器 WebCrypto；超大文件计算可能需要几秒钟。</li>
            </ul>
          </div>
        </div>
        <p class="hint">校验文件时，请从官方网站或可信发布页获取哈希值；如果哈希不一致，说明下载可能中断、文件损坏或被篡改，请勿运行该文件。大文件（超过 200MB）计算 MD5 可能较慢，页面会保持响应直到计算完成。</p>
      </div>`;
    const zone = $('#fhZone', root), fileInput = $('#fhFile', root), err = $('#fhError', root), stats = $('#fhStats', root), resultBox = $('#fhResultBox', root), hashesEl = $('#fhHashes', root), compareEl = $('#fhCompare', root), compareOut = $('#fhCompareOut', root), sizeMeta = $('#fhSizeMeta', root);
    const inspectBox = $('#fhInspectBox', root), inspectMeta = $('#fhInspectMeta', root), inspectTable = $('#fhInspectTable', root), hexEl = $('#fhHex', root);
    let current = null, busy = false;
    function hex(buf) { return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join(''); }
    function sniffMagic(bytes) {
      const b = bytes, n = b.length;
      const starts = (...sig) => n >= sig.length && sig.every((v, i) => b[i] === v);
      const asc = (from, to) => { let s = ''; for (let i = from; i < Math.min(to, n); i++) s += String.fromCharCode(b[i]); return s; };
      if (starts(0x25, 0x50, 0x44, 0x46, 0x2D)) return { name: 'PDF 文档', sig: '%PDF-' };
      if (starts(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)) return { name: 'PNG 图片', sig: '89 50 4E 47 0D 0A 1A 0A' };
      if (starts(0xFF, 0xD8, 0xFF)) return { name: 'JPEG 图片', sig: 'FF D8 FF' };
      if (asc(0, 6) === 'GIF87a' || asc(0, 6) === 'GIF89a') return { name: 'GIF 图片', sig: asc(0, 6) };
      if (asc(0, 4) === 'RIFF' && asc(8, 12) === 'WEBP') return { name: 'WebP 图片', sig: 'RIFF … WEBP' };
      if (asc(0, 4) === 'RIFF' && asc(8, 12) === 'WAVE') return { name: 'WAV 音频', sig: 'RIFF … WAVE' };
      if (asc(0, 4) === 'RIFF' && asc(8, 12) === 'AVI ') return { name: 'AVI 视频', sig: 'RIFF … AVI ' };
      if (starts(0x50, 0x4B, 0x03, 0x04) || starts(0x50, 0x4B, 0x05, 0x06) || starts(0x50, 0x4B, 0x07, 0x08)) return { name: 'ZIP 压缩包（DOCX / XLSX / PPTX 同属 ZIP）', sig: '50 4B 03 04' };
      if (asc(0, 7) === 'Rar!\x1A\x07') return { name: 'RAR 压缩包', sig: '52 61 72 21 1A 07' };
      if (starts(0x37, 0x7A, 0xBC, 0xAF, 0x27, 0x1C)) return { name: '7-Zip 压缩包', sig: '37 7A BC AF 27 1C' };
      if (starts(0x1F, 0x8B)) return { name: 'GZIP 压缩流', sig: '1F 8B' };
      if (starts(0x7F, 0x45, 0x4C, 0x46)) return { name: 'ELF 可执行 / 库文件', sig: '7F 45 4C 46' };
      if (starts(0x4D, 0x5A)) return { name: 'Windows PE / EXE 文件（MZ）', sig: '4D 5A' };
      if (starts(0xCA, 0xFE, 0xBA, 0xBE)) return { name: 'Java class 文件（CAFEBABE）', sig: 'CA FE BA BE' };
      if (starts(0xFE, 0xED, 0xFA, 0xCE) || starts(0xFE, 0xED, 0xFA, 0xCF) || starts(0xCE, 0xFA, 0xED, 0xFE) || starts(0xCF, 0xFA, 0xED, 0xFE)) return { name: 'Mach-O 可执行文件', sig: 'FE ED FA CE / CF FA ED FE' };
      if (asc(0, 15) === 'SQLite format 3') return { name: 'SQLite 数据库', sig: 'SQLite format 3' };
      if (starts(0x00, 0x00, 0x01, 0x00)) return { name: 'ICO 图标', sig: '00 00 01 00' };
      if (starts(0x42, 0x4D)) return { name: 'BMP 图片', sig: '42 4D' };
      if (starts(0x49, 0x49, 0x2A, 0x00) || starts(0x4D, 0x4D, 0x00, 0x2A)) return { name: 'TIFF 图片', sig: 'II* / MM*' };
      if (asc(4, 8) === 'ftyp') return { name: 'MP4 / MOV 等 ISO BMFF 媒体', sig: '… ftyp' };
      if (starts(0x1A, 0x45, 0xDF, 0xA3)) return { name: 'Matroska / WebM 媒体', sig: '1A 45 DF A3' };
      if (asc(0, 4) === 'OggS') return { name: 'Ogg 媒体', sig: 'OggS' };
      if (asc(0, 4) === 'fLaC') return { name: 'FLAC 无损音频', sig: 'fLaC' };
      if (asc(0, 3) === 'ID3' || starts(0xFF, 0xFB) || starts(0xFF, 0xF3) || starts(0xFF, 0xF2)) return { name: 'MP3 音频', sig: 'ID3 / FF FB' };
      const head = new TextDecoder('utf-8', { fatal: false }).decode(b.slice(0, 256)).trim();
      if (/^<\?xml[\s\S]*?<svg[\s>]/i.test(head) || /^<svg[\s>]/i.test(head)) return { name: 'SVG 矢量图', sig: 'XML <svg>' };
      if (/^<!doctype html/i.test(head) || /^<html[\s>]/i.test(head)) return { name: 'HTML 文本', sig: '<!doctype html>' };
      if (/^<\?xml/i.test(head)) return { name: 'XML 文本', sig: '<?xml' };
      if (/^[{[][\s\S]*$/.test(head) && head.length > 1) return { name: 'JSON / 文本', sig: '{ 或 [' };
      let printable = 0; const m = Math.min(n, 256);
      for (let i = 0; i < m; i++) { const v = b[i]; if (v === 9 || v === 10 || v === 13 || (v >= 32 && v < 127)) printable++; }
      if (m && printable / m > 0.92) return { name: '纯文本（UTF-8 / ASCII）', sig: '可打印字符' };
      return { name: '未识别的二进制文件', sig: '' };
    }
    function hexDump(bytes) {
      const lines = [];
      for (let off = 0; off < bytes.length; off += 16) {
        const row = Array.from(bytes.slice(off, off + 16));
        const hx = row.map((x) => x.toString(16).padStart(2, '0')).join(' ').padEnd(47, ' ');
        const asc = row.map((x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : '.')).join('');
        lines.push(off.toString(16).padStart(8, '0') + '  ' + hx + '  |' + asc + '|');
      }
      return lines.join('\n');
    }
    function inspectFile(file, bytes) {
      const head = bytes.slice(0, 256);
      const sniff = sniffMagic(head);
      const ext = ((file.name || '').match(/\.([a-z0-9]+)$/i) || ['', ''])[1].toLowerCase();
      const EXPECT = { pdf: 'PDF', png: 'PNG', jpg: 'JPEG', jpeg: 'JPEG', gif: 'GIF', webp: 'WebP', zip: 'ZIP', rar: 'RAR', '7z': '7-Zip', gz: 'GZIP', exe: 'PE / EXE', dll: 'PE / EXE', mp3: 'MP3', wav: 'WAV', mp4: 'MP4 / MOV', mov: 'MP4 / MOV', webm: 'Matroska / WebM', mkv: 'Matroska / WebM', ogg: 'Ogg', flac: 'FLAC', sqlite: 'SQLite', db: 'SQLite', ico: 'ICO', bmp: 'BMP', tif: 'TIFF', tiff: 'TIFF', docx: 'ZIP', xlsx: 'ZIP', pptx: 'ZIP', svg: 'SVG', html: 'HTML', htm: 'HTML', xml: 'XML', json: 'JSON' };
      const expect = EXPECT[ext] || '';
      let verdict = '未识别扩展名，仅展示文件头', cls = '';
      if (expect) {
        if (sniff.name.indexOf(expect) >= 0) { verdict = '扩展名与文件头一致'; cls = 'ok'; }
        else { verdict = '与扩展名 .' + ext + ' 不一致，请谨慎打开'; cls = 'bad'; }
      }
      inspectBox.hidden = false;
      inspectMeta.textContent = file.name + ' · 预览前 ' + head.length + ' 字节';
      const rows = [
        ['文件头识别', '<strong>' + esc(sniff.name) + '</strong>' + (sniff.sig ? ' <span class="hint">' + esc(sniff.sig) + '</span>' : '')],
        ['一致性判断', '<span class="fh-verdict fh-' + cls + '">' + esc(verdict) + '</span>'],
        ['浏览器 MIME', esc(file.type || '未知（浏览器未提供）')],
        ['文件大小', esc(K.fmtBytes(file.size) + '（' + file.size.toLocaleString('en-US') + ' 字节）')],
        ['前 256 字节', '下方十六进制预览（偏移量 · 16 进制 · ASCII）']
      ];
      inspectTable.innerHTML = K.table(['项目', '检测结果'], rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td></tr>`));
      hexEl.textContent = hexDump(head);
    }
    async function process(file) {
      if (busy) return; busy = true; err.hidden = true;
      try {
        if (file.size > 512 * 1024 * 1024) throw new Error('文件超过 512MB，浏览器内存可能不足，请使用本地命令行工具（如 sha256sum）计算。');
        resultBox.hidden = true; inspectBox.hidden = true; stats.innerHTML = K.statTiles([['文件', file.name, K.fmtBytes(file.size)], ['状态', '计算中…', '正在读取文件'], ['MD5', '…', 'JavaScript 本地计算'], ['SHA-256', '…', 'WebCrypto 计算']], 1);
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const sniff = sniffMagic(bytes.slice(0, 256));
        const t0 = performance.now();
        const md5 = md5Hex(bytes);
        const sha1 = hex(await crypto.subtle.digest('SHA-1', buf));
        const sha256 = hex(await crypto.subtle.digest('SHA-256', buf));
        const sha512 = hex(await crypto.subtle.digest('SHA-512', buf));
        const ms = (performance.now() - t0).toFixed(0);
        current = { name: file.name, size: file.size, type: file.type || '未知类型', lastModified: file.lastModified, md5, sha1, sha256, sha512 };
        stats.innerHTML = K.statTiles([
          ['文件大小', K.fmtBytes(file.size), file.size.toLocaleString('en-US') + ' 字节'],
          ['文件头识别', sniff.name, '浏览器 MIME：' + (file.type || '未知')],
          ['修改时间', new Date(file.lastModified).toLocaleString('zh-CN', { hour12: false }), '本地文件属性'],
          ['计算耗时', ms + ' ms', '四种算法合计'],
        ], 0);
        inspectFile(file, bytes);
        sizeMeta.textContent = file.name + ' · ' + K.fmtBytes(file.size) + ' · ' + ms + ' ms';
        const rows = [['MD5', '128 bit', md5], ['SHA-1', '160 bit', sha1], ['SHA-256', '256 bit', sha256], ['SHA-512', '512 bit', sha512]];
        hashesEl.innerHTML = rows.map(([name, bits, val]) => `<div class="hash-row"><div class="hash-head"><strong>${name}</strong><span class="hint">${bits} · ${val.length} 个十六进制字符</span><button class="btn btn-xs btn-primary" type="button" data-copy="${val}" data-copy-msg="${name} 已复制">复制</button></div><code class="hash-val">${val}</code></div>`).join('');
        resultBox.hidden = false;
        checkCompare();
      } catch (e) {
        err.textContent = '计算失败：' + (e && e.message ? e.message : String(e)); err.hidden = false; stats.innerHTML = ''; resultBox.hidden = true; inspectBox.hidden = true; current = null;
      }
      busy = false;
    }
    function checkCompare() {
      const v = compareEl.value.trim().toLowerCase();
      if (!v) { compareOut.className = 'alert alert-info'; compareOut.textContent = current ? '粘贴官方提供的哈希值进行比对。' : '选择文件后，在此粘贴发布页提供的校验值即可判断文件是否一致。'; return; }
      if (!current) { compareOut.className = 'alert alert-info'; compareOut.textContent = '请先选择要校验的文件。'; return; }
      if (!/^[0-9a-f]+$/.test(v)) { compareOut.className = 'alert alert-error'; compareOut.textContent = '校验值只能包含十六进制字符（0–9、a–f）。'; return; }
      const hit = Object.keys(current).filter((k) => ['md5', 'sha1', 'sha256', 'sha512'].indexOf(k) >= 0 && current[k] === v);
      if (hit.length) { compareOut.className = 'alert alert-ok'; compareOut.textContent = '✓ 校验一致：与 ' + hit[0].toUpperCase() + ' 完全匹配，文件完整可信。'; }
      else {
        const map = { 32: 'MD5', 40: 'SHA-1', 64: 'SHA-256', 128: 'SHA-512' };
        const kind = map[v.length];
        compareOut.className = 'alert alert-error';
        compareOut.textContent = kind ? '✗ 校验不一致：与计算出的 ' + kind + ' 不匹配，请重新下载或确认来源。' : '✗ 校验值长度异常（' + v.length + ' 位），常见长度为 32 / 40 / 64 / 128 位。';
      }
    }
    $('#fhPick', root).addEventListener('click', () => fileInput.click());
    zone.addEventListener('click', (e) => { if (e.target === zone || (e.target instanceof Element && e.target.closest('.drop-icon, strong, span'))) fileInput.click(); });
    fileInput.addEventListener('change', () => { if (fileInput.files && fileInput.files[0]) process(fileInput.files[0]); });
    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('is-drag'); }));
    ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('is-drag'); }));
    zone.addEventListener('drop', (e) => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) process(f); });
    compareEl.addEventListener('input', K.debounce(checkCompare, 100));
    K.bindCopy(root, ctx);
  };
})();
/* ==========================================================================
   cfi.ccwu.cc — v2.1 Safe Box additions (crc32, xor, luhn, pem)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  /* ---------- CRC32 / Adler32 / Fletcher ---------- */
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return [(c ^ 0xFFFFFFFF) >>> 0, ((~c) >>> 0) ? ((c ^ 0xFFFFFFFF) >>> 0) : 0];
  }
  function adler32(bytes) {
    let a = 1, b = 0;
    for (let i = 0; i < bytes.length; i++) { a = (a + bytes[i]) % 65521; b = (b + a) % 65521; }
    return ((b << 16) | a) >>> 0;
  }
  function fletcher16(bytes) {
    let sum1 = 0, sum2 = 0;
    for (let i = 0; i < bytes.length; i++) { sum1 = (sum1 + bytes[i]) % 255; sum2 = (sum2 + sum1) % 255; }
    return ((sum2 << 8) | sum1) & 0xFFFF;
  }
  BT.crc32 = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'crc',
      inputLabel: '输入文本或十六进制字节',
      outputLabel: '校验值',
      inputMono: false, outputMono: true,
      defaultInput: 'Hello cfi.ccwu.cc 百宝箱',
      placeholder: '输入需要计算校验值的文本…',
      liveWait: 120,
      options: [
        { id: 'crcMode', type: 'select', label: '输入方式', def: 'text', choices: [['text', '按 UTF-8 文本处理'], ['hex', '按十六进制字节处理（如 48 65 6C）']] },
      ],
      run(input, o) {
        let bytes;
        if (o.crcMode === 'hex') {
          const clean = input.replace(/0x/gi, '').replace(/[\s,，:;；\-]/g, '');
          if (!clean) return { out: '', error: '请输入十六进制字节，例如 48 65 6C 6C 6F。', stats: [] };
          if (!/^[0-9a-fA-F]+$/.test(clean) || clean.length % 2 !== 0) return { out: '', error: '十六进制字节需要由偶数个 0–9 / a–f 组成。', stats: [] };
          bytes = new Uint8Array(clean.match(/.{2}/g).map((b) => parseInt(b, 16)));
        } else {
          bytes = K.bytes(input);
        }
        if (!bytes.length) return { out: '', error: '输入为空，没有可计算的内容。', stats: [] };
        const c = crc32(bytes);
        const crc = c[0];
        const adler = adler32(bytes);
        const fl = fletcher16(bytes);
        const crcHex = '0x' + crc.toString(16).toUpperCase().padStart(8, '0');
        const out = [
          'CRC32        ' + crcHex + '  (' + crc + ')',
          'Adler32      ' + '0x' + adler.toString(16).toUpperCase().padStart(8, '0') + '  (' + adler + ')',
          'Fletcher-16  ' + '0x' + fl.toString(16).toUpperCase().padStart(4, '0') + '  (' + fl + ')',
        ].join('\n');
        return {
          out,
          inMeta: bytes.length + ' 字节',
          outMeta: '3 个校验值',
          stats: [
            ['CRC32', crcHex, '十进制 ' + crc],
            ['Adler32', '0x' + adler.toString(16).toUpperCase().padStart(8, '0'), '十进制 ' + adler],
            ['Fletcher-16', '0x' + fl.toString(16).toUpperCase().padStart(4, '0'), '十进制 ' + fl],
            ['字节数', String(bytes.length), o.crcMode === 'hex' ? '十六进制输入' : 'UTF-8 文本'],
          ],
          mainStat: 0,
          notice: 'CRC32 使用 IEEE 802.3 多项式 0xEDB88320（反射形式），与 ZIP、PNG、以太网校验一致，输出为无符号 32 位整数；Adler32 是 zlib 使用的快速校验和；Fletcher-16 常用于简单完整性检查。校验和只能发现意外损坏，不能防篡改。',
        };
      },
    });
  };

  /* ---------- XOR cipher ---------- */
  BT.xor = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'xor',
      inputLabel: '输入内容',
      outputLabel: '输出结果',
      inputMono: false, outputMono: true,
      defaultInput: 'cfi.ccwu.cc 百宝箱',
      placeholder: '加密：输入明文；解密：粘贴十六进制或 Base64 密文',
      liveWait: 130,
      options: [
        { id: 'xorDir', type: 'select', label: '模式', def: 'encode', choices: [['encode', '加密（文本 → 编码）'], ['decode', '解密（编码 → 文本）']] },
        { id: 'xorFmt', type: 'select', label: '编码格式', def: 'hex', choices: [['hex', '十六进制（空格分隔）'], ['b64', 'Base64']] },
        { id: 'xorKey', type: 'text', label: '密钥', def: 'cfi.ccwu.cc', placeholder: '任意文本密钥' },
      ],
      run(input, o) {
        const key = K.bytes(o.xorKey || '');
        if (!key.length) return { out: '', error: '请输入非空的密钥。', stats: [] };
        function xorBytes(bytes) {
          const out = new Uint8Array(bytes.length);
          for (let i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ key[i % key.length];
          return out;
        }
        if (o.xorDir === 'encode') {
          const bytes = K.bytes(input);
          const x = xorBytes(bytes);
          const out = o.xorFmt === 'b64' ? K.b64(x) : Array.from(x).map((b) => b.toString(16).padStart(2, '0')).join(' ');
          return {
            out,
            inMeta: bytes.length + ' 字节',
            outMeta: x.length + ' 字节',
            stats: [
              ['模式', '加密', o.xorFmt === 'b64' ? 'Base64 输出' : '十六进制输出'],
              ['输入字节', String(bytes.length), 'UTF-8 明文'], ['输出长度', String(out.length), '编码后字符数'], ['密钥长度', key.length + ' 字节', '循环重复使用'],
            ],
            mainStat: 0,
            notice: 'XOR 加密的强度完全取决于密钥长度与随机性：同一密钥 + 同一明文永远得到相同密文。它只适合学习异或原理、CTF 或临时混淆，绝不能用于保护真实敏感数据。真实场景请使用 AES-GCM（本站「AES 加解密」工具）。',
          };
        }
        const raw = input.trim();
        if (!raw) return { out: '', error: '请输入要解密的十六进制或 Base64 密文。', stats: [] };
        let x;
        if (o.xorFmt === 'b64') {
          try { x = K.unb64(raw); } catch (e) { return { out: '', error: 'Base64 密文格式不正确。', stats: [] }; }
        } else {
          const clean = raw.replace(/0x/gi, '').replace(/[\s,，:;；\-]/g, '');
          if (!clean || !/^[0-9a-fA-F]+$/.test(clean) || clean.length % 2 !== 0) return { out: '', error: '十六进制密文需要由偶数个 0-9 / a-f 字符组成。', stats: [] };
          x = new Uint8Array(clean.match(/.{2}/g).map((b) => parseInt(b, 16)));
        }
        const dec = xorBytes(x);
        const out = K.fromBytes(dec);
        return {
          out,
          inMeta: x.length + ' 字节',
          outMeta: dec.length + ' 字节',
          stats: [
            ['模式', '解密', o.xorFmt === 'b64' ? 'Base64 输入' : '十六进制输入'],
            ['密文字节', String(x.length), '解码后的字节数'], ['输出字符', String(out.length), '按 UTF-8 解码'], ['密钥长度', key.length + ' 字节', '需与加密时一致'],
          ],
          mainStat: 2,
          notice: '解密时请选择与加密时相同的编码格式和密钥。如果密钥或格式不匹配，会得到乱码；如果明文不是合法 UTF-8，也会显示替换字符。',
        };
      },
    });
  };

  /* ---------- Luhn card validator ---------- */
  BT.luhn = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="luIn">银行卡号 <span>仅在本机校验，不会发送或保存</span></label><input class="input input-mono input-lg" id="luIn" type="text" value="4539 1488 0343 6467" inputmode="numeric" spellcheck="false" autocomplete="off"></div>
          <button class="btn btn-primary" type="button" id="luCopy">复制结果</button>
        </div>
        <div class="chip-row"><span class="micro-label">测试卡号</span><button class="chip" type="button" data-lu="4539 1488 0343 6467">Visa 测试号</button><button class="chip" type="button" data-lu="5555 5555 5555 4444">Mastercard 测试号</button><button class="chip" type="button" data-lu="3782 822463 10005">Amex 测试号</button><button class="chip" type="button" data-lu="4539 1488 0343 6468">改错一位</button></div>
        <div class="alert alert-error" id="luError" hidden></div>
        <div class="stat-tiles" id="luStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">校验详情</span></div><div id="luGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">Luhn 算法说明</span></div>
            <ul class="plain-list">
              <li>从最右侧（校验位）开始向左，每隔一位把数字乘以 2；如果乘积大于 9，就把两位数字相加（等价于减 9）。</li>
              <li>把所有处理后的数字与未处理的数字相加，如果总和能被 10 整除，则卡号通过 Luhn 校验。</li>
              <li>Luhn 只能发现单个数字写错或相邻数字颠倒等常见错误，不能判断卡号是否真实存在，也不能验证有效期或 CVV。</li>
              <li>本工具完全离线计算，输入内容不会上传；请勿在公共设备输入真实银行卡号。</li>
            </ul>
          </div>
        </div>
        <div class="result-box"><div class="result-head"><span class="result-title">常见卡组织识别规则</span><span class="hint">仅用于识别 IIN 前缀与长度</span></div><div id="luTable"></div></div>
      </div>`;
    const input = $('#luIn', root), err = $('#luError', root), statsEl = $('#luStats', root), gridEl = $('#luGrid', root), tableEl = $('#luTable', root);
    const NETWORKS = [
      ['Visa', /^4/, [13, 16, 19]], ['Mastercard', /^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/, [16]],
      ['American Express', /^3[47]/, [15]], ['UnionPay 银联', /^62/, [16, 17, 18, 19]],
      ['JCB', /^35(2[89]|[3-8]\d)/, [16, 17, 18, 19]], ['Discover', /^6(011|5|4[4-9])/, [16, 19]],
      ['Diners Club', /^3(0[0-5]|[68])/, [14, 16, 19]], ['Maestro', /^(50|5[6-9]|6\d)/, [12, 13, 14, 15, 16, 17, 18, 19]],
    ];
    let report = '';
    function luhnSumFromRight(str, startDouble) {
      let sum = 0, dbl = startDouble;
      for (let i = str.length - 1; i >= 0; i--) {
        let n = Number(str[i]);
        if (dbl) { n *= 2; if (n > 9) n -= 9; }
        sum += n; dbl = !dbl;
      }
      return sum;
    }
    function render() {
      err.hidden = true;
      const raw = input.value.trim();
      const digits = raw.replace(/[\s-]/g, '');
      if (!digits) { err.textContent = '请输入银行卡号（12–19 位数字）。'; err.hidden = false; statsEl.innerHTML = ''; gridEl.innerHTML = ''; report = ''; return; }
      if (!/^\d+$/.test(digits)) { err.textContent = '卡号只能包含数字、空格或连字符。'; err.hidden = false; statsEl.innerHTML = ''; gridEl.innerHTML = ''; report = ''; return; }
      const len = digits.length;
      const valid = len >= 2 && luhnSumFromRight(digits, false) % 10 === 0;
      let net = '未识别的卡组织', netLen = '';
      for (const [name, re, lens] of NETWORKS) {
        if (re.test(digits)) { net = name; netLen = lens.join(' / ') + ' 位'; if (lens.includes(len)) break; }
      }
      const base = digits.slice(0, -1);
      const computedCheck = (10 - (luhnSumFromRight(base, true) % 10)) % 10;
      const actualCheck = Number(digits[len - 1]);
      const grouped = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
      const sumAll = luhnSumFromRight(digits, false);
      const lenOk = (() => { for (const [, re, lens] of NETWORKS) if (re.test(digits) && lens.includes(len)) return true; return false; })();
      statsEl.innerHTML = K.statTiles([
        ['Luhn 校验', valid ? '通过' : '未通过', valid ? '校验位正确' : '校验位应为 ' + computedCheck],
        ['卡组织', net, lenOk ? '前缀与长度匹配' : '前缀或长度不在常见范围'],
        ['卡号长度', len + ' 位', len >= 12 && len <= 19 ? '常见长度范围内' : '通常为 12–19 位'],
        ['校验位', String(actualCheck), valid ? '与计算值一致' : '应为 ' + computedCheck],
      ], 0);
      gridEl.innerHTML = K.kv([
        ['格式化显示', grouped], ['纯数字', digits], ['长度', len + ' 位'],
        ['计算出的校验位', String(computedCheck)], ['当前末位', String(actualCheck)], ['数字和（含翻倍处理）', String(sumAll)],
        ['前缀', digits.slice(0, 6)], ['是否通过校验', valid ? '是' : '否'],
      ], true);
      tableEl.innerHTML = K.table(['卡组织', '前缀规则（IIN）', '常见长度'], [['Visa', '4 开头', '13 / 16 / 19 位'], ['Mastercard', '51–55 或 2221–2720', '16 位'], ['American Express', '34 / 37', '15 位'], ['UnionPay 银联', '62', '16–19 位'], ['JCB', '3528–3589', '16–19 位'], ['Discover', '6011 / 65 / 644–649', '16 / 19 位'], ['Diners Club', '300–305 / 36 / 38 / 39', '14–19 位'], ['Maestro', '50 / 56–69', '12–19 位']].map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join(''), '');
      report = `卡号：${grouped}\n长度：${len} 位\n卡组织：${net}\nLuhn 校验：${valid ? '通过' : '未通过（校验位应为 ' + computedCheck + '）'}`;
      if (len < 12 || len > 19) { err.textContent = '提示：银行卡号常见长度为 12–19 位，当前为 ' + len + ' 位。'; err.hidden = false; }
    }
    input.addEventListener('input', K.debounce(render, 100));
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-lu]') : null;
      if (!b) return;
      input.value = b.dataset.lu; render();
    });
    $('#luCopy', root).addEventListener('click', () => { if (report) ctx.copy(report, '校验结果已复制'); else ctx.toast('请先输入卡号'); });
    render();
  };

  /* ---------- PEM fingerprint ---------- */
  BT.pem = function (root, ctx) {
    const SAMPLE_B64 = btoa('cfi.ccwu.cc demo PEM payload. Replace with your certificate or public key.');
    const SAMPLE = '-----BEGIN CERTIFICATE-----\n' + SAMPLE_B64 + '\n-----END CERTIFICATE-----';
    root.innerHTML = `
      <div class="panel">
        <div class="field"><label class="field-label" for="pemIn">PEM 文本 <span>支持 CERTIFICATE / PUBLIC KEY / PRIVATE KEY 等块，可粘贴多个</span></label><textarea class="textarea textarea-mono textarea-lg" id="pemIn" spellcheck="false">${esc(SAMPLE)}</textarea></div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="pemCopyAll">复制全部指纹</button>
          <button class="btn btn-ghost btn-sm" type="button" id="pemSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="pemClear">清空</button>
        </div>
        <div class="alert alert-error" id="pemError" hidden></div>
        <div class="stat-tiles" id="pemStats"></div>
        <div class="result-box"><div class="result-head"><span class="result-title">PEM 块与指纹</span><span class="hint">点击指纹可复制</span></div><div id="pemResult"></div></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">PEM 是什么？</span></div>
            <ul class="plain-list">
              <li>PEM 是用 Base64 编码 DER 二进制后，加上 <code>-----BEGIN 类型-----</code> 头尾的文本格式，常用于证书、公钥、私钥与证书请求。</li>
              <li>指纹（Fingerprint）是对 DER 字节计算哈希后的结果；SHA-256 指纹通常写成 32 组冒号分隔的十六进制。</li>
              <li>用 SHA-256 指纹可以快速核对下载的证书或公钥是否与官方公布的一致，比人工核对整段 Base64 更可靠。</li>
              <li>私钥同样可以计算指纹用于核对；请勿把真实私钥粘贴到公共电脑或在线工具。</li>
            </ul>
          </div>
          <div class="result-box"><div class="result-head"><span class="result-title">支持范围</span></div>
            <ul class="plain-list">
              <li>支持任意标准 PEM 块：CERTIFICATE、PUBLIC KEY、RSA PRIVATE KEY、PRIVATE KEY、EC PRIVATE KEY、CERTIFICATE REQUEST 等。</li>
              <li>本工具不做 X.509 字段解析（颁发者、有效期等），只验证 Base64 有效性、统计 DER 字节数并计算 SHA-256 / SHA-1 指纹。</li>
              <li>所有计算通过浏览器 WebCrypto 在本地完成，内容不会上传。</li>
            </ul>
          </div>
        </div>
      </div>`;
    const input = $('#pemIn', root), err = $('#pemError', root), statsEl = $('#pemStats', root), resultEl = $('#pemResult', root);
    let reportAll = '', seq = 0;
    async function digestHex(alg, bytes) {
      const buf = await crypto.subtle.digest(alg, bytes);
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join(':').toUpperCase();
    }
    async function render() {
      const mySeq = ++seq;
      err.hidden = true;
      const text = input.value;
      const blocks = [];
      const re = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g;
      let m;
      while ((m = re.exec(text))) blocks.push({ type: m[1].trim(), body: m[2] });
      if (!blocks.length) { err.textContent = '没有找到完整的 PEM 块，请检查 -----BEGIN ...----- 与 -----END ...----- 是否成对。'; err.hidden = false; statsEl.innerHTML = ''; resultEl.innerHTML = ''; reportAll = ''; return; }
      const rows = [];
      for (const b of blocks) {
        const clean = b.body.replace(/\s+/g, '');
        let bytes;
        try { bytes = K.unb64(clean); }
        catch (e) { err.textContent = '第 ' + (rows.length + 1) + ' 个 PEM 块的 Base64 内容无效，请检查是否复制完整。'; err.hidden = false; statsEl.innerHTML = ''; resultEl.innerHTML = ''; reportAll = ''; return; }
        let sha256 = '', sha1 = '';
        try { sha256 = await digestHex('SHA-256', bytes); sha1 = await digestHex('SHA-1', bytes); }
        catch (e) { err.textContent = '当前浏览器环境不支持 WebCrypto 摘要计算。'; err.hidden = false; return; }
        rows.push({ type: b.type, bytes: bytes.length, b64len: clean.length, sha256, sha1 });
      }
      if (mySeq !== seq) return;
      const totalBytes = rows.reduce((a, r) => a + r.bytes, 0);
      statsEl.innerHTML = K.statTiles([
        ['PEM 块数量', String(rows.length), '识别到的完整块'],
        ['DER 字节数', String(totalBytes), 'Base64 解码后'],
        ['首个块类型', rows[0].type, rows[0].bytes + ' 字节'],
        ['哈希算法', 'SHA-256 / SHA-1', 'WebCrypto 本地计算'],
      ], 0);
      resultEl.innerHTML = rows.map((r, i) => `<div class="hash-row"><div class="hash-head"><strong>#${i + 1} ${esc(r.type)}</strong><span class="badge">${r.bytes} 字节</span><span class="badge">Base64 ${r.b64len} 字符</span></div><div class="unit-line" ${K.copyAttrs(r.sha256, 'SHA-256 指纹已复制')}><span>SHA-256</span><strong class="mono" style="word-break:break-all;cursor:pointer">${esc(r.sha256)}</strong></div><div class="unit-line" ${K.copyAttrs(r.sha1, 'SHA-1 指纹已复制')}><span>SHA-1</span><strong class="mono" style="word-break:break-all;cursor:pointer">${esc(r.sha1)}</strong></div></div>`).join('');
      reportAll = rows.map((r, i) => `#${i + 1} ${r.type}（${r.bytes} 字节）\nSHA-256: ${r.sha256}\nSHA-1: ${r.sha1}`).join('\n\n');
    }
    input.addEventListener('input', K.debounce(render, 220));
    $('#pemSample', root).addEventListener('click', () => { input.value = SAMPLE; render(); });
    $('#pemClear', root).addEventListener('click', () => { input.value = ''; render(); input.focus(); });
    $('#pemCopyAll', root).addEventListener('click', () => { if (reportAll) ctx.copy(reportAll, '全部指纹已复制'); else ctx.toast('还没有可复制的指纹'); });
    K.bindCopy(root, ctx);
    render();
  };
})();