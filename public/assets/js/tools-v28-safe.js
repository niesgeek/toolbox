/* ==========================================================================
   cfi.ccwu.cc — Safe Box v2.8 additions
   hashall · basicauth · htpasswd · rsakey
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  function sErr(el, msg) { el.textContent = msg || ''; el.hidden = !msg; }
  function bindDrop(zone, input, onFile) {
    const open = () => { input.value = ''; input.click(); };
    zone.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('button, a, input, label, select')) return; open(); });
    zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('is-drag', 'v27-drop-active'); }));
    ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('is-drag', 'v27-drop-active'); }));
    zone.addEventListener('drop', (e) => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) onFile(f); });
    input.addEventListener('change', () => { if (input.files && input.files[0]) onFile(input.files[0]); });
  }

  /* ---------- 纯 JS 摘要算法：MD5 / SHA3 / CRC32 / Adler32 ---------- */
  const MD5_K = [0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501, 0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be, 0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821, 0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8, 0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed, 0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a, 0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c, 0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70, 0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665, 0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1, 0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1, 0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391];
  const MD5_S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  function md5Bytes(bytes) {
    const len = bytes.length;
    const padLen = (((len + 8) >> 6) + 1) << 6;
    const buf = new Uint8Array(padLen);
    buf.set(bytes); buf[len] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(padLen - 8, (len * 8) >>> 0, true);
    dv.setUint32(padLen - 4, Math.floor(len / 0x20000000), true);
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    const M = new Uint32Array(16);
    for (let off = 0; off < padLen; off += 64) {
      for (let i = 0; i < 16; i++) M[i] = dv.getUint32(off + i * 4, true);
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) {
        let f, g;
        if (i < 16) { f = (B & C) | (~B & D); g = i; }
        else if (i < 32) { f = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { f = B ^ C ^ D; g = (3 * i + 5) % 16; }
        else { f = C ^ (B | ~D); g = (7 * i) % 16; }
        const s = MD5_S[(i >> 4) * 4 + (i % 4)];
        const tmp = D; D = C; C = B;
        const x = (A + f + MD5_K[i] + M[g]) >>> 0;
        B = (B + ((x << s) | (x >>> (32 - s)))) >>> 0;
        A = tmp;
      }
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    const out = new Uint8Array(16), ov = new DataView(out.buffer);
    ov.setUint32(0, a0, true); ov.setUint32(4, b0, true); ov.setUint32(8, c0, true); ov.setUint32(12, d0, true);
    return out;
  }
  function hexOf(bytes) { let s = ''; for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0'); return s; }
  const KECCAK_RC = (() => {
    const out = [];
    const rcBit = (t) => { if (t % 255 === 0) return 1; let R = 1; for (let i = 1; i <= t % 255; i++) { R = (R << 1) ^ ((R & 0x80) ? 0x71 : 0); R &= 0xFF; } return R & 1; };
    for (let i = 0; i < 24; i++) {
      let v = 0n;
      for (let j = 0; j < 7; j++) if (rcBit(j + 7 * i)) v |= 1n << BigInt((1 << j) - 1);
      out.push(v);
    }
    return out;
  })();
  const KECCAK_ROT = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14];
  const MASK64 = 0xFFFFFFFFFFFFFFFFn;
  function rot64(v, r) { return r === 0 ? v : ((v << BigInt(r)) | (v >> BigInt(64 - r))) & MASK64; }
  function keccakF(A) {
    for (let round = 0; round < 24; round++) {
      const C = new Array(5);
      for (let x = 0; x < 5; x++) C[x] = A[x] ^ A[x + 5] ^ A[x + 10] ^ A[x + 15] ^ A[x + 20];
      for (let x = 0; x < 5; x++) {
        const D = C[(x + 4) % 5] ^ rot64(C[(x + 1) % 5], 1);
        for (let y = 0; y < 5; y++) A[x + 5 * y] ^= D;
      }
      const B = new Array(25);
      for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) {
        const nx = y, ny = (2 * x + 3 * y) % 5;
        B[nx + 5 * ny] = rot64(A[x + 5 * y], KECCAK_ROT[x + 5 * y]);
      }
      for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) {
        A[x + 5 * y] = B[x + 5 * y] ^ ((~B[(x + 1) % 5 + 5 * y] & MASK64) & B[(x + 2) % 5 + 5 * y]);
      }
      A[0] ^= KECCAK_RC[round];
    }
  }
  function sha3Bytes(bytes, bits) {
    const rate = bits === 256 ? 136 : 72;
    const outLen = bits / 8;
    const A = new Array(25).fill(0n);
    const total = Math.floor(bytes.length / rate) * rate + rate;
    const padded = new Uint8Array(total);
    padded.set(bytes); padded[bytes.length] = 0x06; padded[total - 1] ^= 0x80;
    for (let off = 0; off < total; off += rate) {
      for (let j = 0; j < rate / 8; j++) {
        let lane = 0n;
        for (let k = 0; k < 8; k++) lane |= BigInt(padded[off + j * 8 + k]) << BigInt(8 * k);
        A[j] ^= lane;
      }
      keccakF(A);
    }
    const out = new Uint8Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const lane = A[Math.floor(i / 8)];
      out[i] = Number((lane >> BigInt(8 * (i % 8))) & 0xFFn);
    }
    return out;
  }
  const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; } return t; })();
  function crc32Hex(bytes) { let crc = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) crc = (CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8)) >>> 0; return ((crc ^ 0xFFFFFFFF) >>> 0).toString(16).padStart(8, '0'); }
  function adler32Hex(bytes) { let a = 1, b = 0; for (let i = 0; i < bytes.length; i++) { a = (a + bytes[i]) % 65521; b = (b + a) % 65521; } return ((b << 16) | a).toString(16).padStart(8, '0'); }

  /* ======================================================================
     1. 多哈希计算器
     ====================================================================== */
  BT.hashall = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="haZone" tabindex="0" role="button" aria-label="选择或拖入文件计算哈希">
          <input type="file" id="haFile" hidden>
          <div class="drop-icon" aria-hidden="true">#</div>
          <strong>选择或拖入文件，或直接在下方输入文本</strong>
          <span>一次算出 MD5、SHA-1、SHA-256、SHA-384、SHA-512、SHA3-256、SHA3-512、CRC32、Adler-32</span>
          <button class="btn btn-primary btn-sm" type="button" id="haPick">选择文件</button>
        </div>
        <div class="field" style="margin-top:14px">
          <label class="field-label" for="haText">或者输入文本 <span id="haMode">当前：文本</span></label>
          <textarea class="textarea textarea-mono" id="haText" rows="4" placeholder="输入要计算哈希的文本…" spellcheck="false">cfi.ccwu.cc</textarea>
        </div>
        <div class="v27-row">
          <button class="btn btn-primary btn-sm" type="button" id="haRun">计算全部哈希</button>
          <button class="btn btn-ghost btn-sm" type="button" id="haClearFile" hidden>改回文本模式</button>
          <button class="btn btn-ghost btn-sm" type="button" id="haSample">载入示例（abc）</button>
          <span class="v27-note" id="haMeta"></span>
        </div>
        <div class="alert alert-error" id="haError" hidden></div>
        <div class="progress" id="haProgWrap" hidden><i id="haProg"></i></div>
        <div id="haTable"></div>
        <div class="alert alert-info">所有哈希均在浏览器本地计算：SHA-1/256/384/512 使用 Web Crypto，MD5 / SHA3 / CRC32 / Adler-32 使用内置 JS 实现。大文件建议不超过 100 MB；哈希结果不可逆，请妥善核对。</div>
      </div>`;
    const err = $('#haError', root), tableEl = $('#haTable', root), metaEl = $('#haMeta', root), textEl = $('#haText', root);
    let fileMode = null, busy = false, timer = 0;
    async function compute(bytes) {
      const results = [];
      const push = (name, hex, note) => results.push({ name, hex, note: note || '' });
      const NAMES = { 'SHA-1': 'SHA-1', 'SHA-256': 'SHA-256', 'SHA-384': 'SHA-384', 'SHA-512': 'SHA-512' };
      for (const alg of ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']) {
        const buf = await crypto.subtle.digest(alg, bytes);
        push(NAMES[alg], hexOf(new Uint8Array(buf)));
      }
      push('MD5', hexOf(md5Bytes(bytes)), '128 bit');
      push('SHA3-256', hexOf(sha3Bytes(bytes, 256)), 'Keccak 256');
      push('SHA3-512', hexOf(sha3Bytes(bytes, 512)), 'Keccak 512');
      push('CRC32', crc32Hex(bytes), '32 bit 校验');
      push('Adler-32', adler32Hex(bytes), '32 bit 校验');
      return results;
    }
    async function run(forceText) {
      if (busy) return;
      if (forceText) { fileMode = null; $('#haClearFile', root).hidden = true; }
      sErr(err, '');
      const bytes = fileMode ? new Uint8Array(await fileMode.arrayBuffer()) : K.bytes(textEl.value);
      if (fileMode && bytes.length > 100 * 1024 * 1024) { sErr(err, '文件超过 100 MB，浏览器计算 SHA3/MD5 可能较慢，请换小一些的文件。'); return; }
      busy = true;
      const btn = $('#haRun', root); btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 计算中…';
      $('#haProgWrap', root).hidden = false; $('#haProg', root).style.width = '35%';
      metaEl.textContent = fileMode ? `${fileMode.name} · ${K.fmtBytes(fileMode.size)}` : `文本 · ${textEl.value.length} 字符 · ${bytes.length} 字节`;
      try {
        await new Promise((r) => setTimeout(r, 10));
        const results = await compute(bytes);
        $('#haProg', root).style.width = '100%';
        tableEl.innerHTML = K.table(['算法', '摘要（HEX）', '位数', ''], results.map((r) => `<tr><td><strong>${esc(r.name)}</strong><br><span class="hint">${esc(r.note || (r.hex.length * 4 + ' bit'))}</span></td><td class="mono" style="word-break:break-all">${esc(r.hex)}</td><td class="mono">${r.hex.length * 4} bit</td><td><button class="btn btn-ghost btn-sm" type="button" data-copy="${esc(r.hex)}" data-copy-msg="${esc(r.name)} 已复制">复制</button></td></tr>`).join(''));
        K.bindCopy(tableEl, ctx);
        ctx.toast('已计算 ' + results.length + ' 种哈希');
      } catch (e) { sErr(err, e.message || '哈希计算失败'); }
      busy = false; btn.disabled = false; btn.textContent = '计算全部哈希';
      window.setTimeout(() => { $('#haProgWrap', root).hidden = true; $('#haProg', root).style.width = '0%'; }, 400);
    }
    function schedule() { if (fileMode) return; window.clearTimeout(timer); timer = window.setTimeout(() => run(false), 320); }
    bindDrop($('#haZone', root), $('#haFile', root), (f) => {
      fileMode = f; $('#haMode', root).textContent = '当前：文件 ' + f.name; $('#haClearFile', root).hidden = false;
      run(false);
    });
    $('#haPick', root).addEventListener('click', () => { if ($('#haFile', root).files && $('#haFile', root).files.length) { /* allow re-pick */ } $('#haFile', root).value = ''; $('#haFile', root).click(); });
    $('#haClearFile', root).addEventListener('click', () => { fileMode = null; $('#haMode', root).textContent = '当前：文本'; $('#haClearFile', root).hidden = true; run(false); });
    $('#haRun', root).addEventListener('click', () => run(false));
    $('#haSample', root).addEventListener('click', () => { fileMode = null; $('#haClearFile', root).hidden = true; $('#haMode', root).textContent = '当前：文本'; textEl.value = 'abc'; run(false); });
    textEl.addEventListener('input', schedule);
    run(false);
  };

  /* ======================================================================
     2. Basic Auth Header 生成 / 解析
     ====================================================================== */
  function utf8ToBase64(str) { return btoa(Array.from(new TextEncoder().encode(str)).map((b) => String.fromCharCode(b)).join('')); }
  function base64ToUtf8(b64) { const bin = atob(String(b64).replace(/\s+/g, '')); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return new TextDecoder('utf-8', { fatal: false }).decode(bytes); }
  BT.basicauth = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="baMode">模式</label><select class="select select-sm" id="baMode"><option value="gen" selected>生成 Authorization Header</option><option value="parse">解析 Header / Base64</option></select></div>
        </div>
        <div id="baGen" class="v27-stack">
          <div class="v27-grid-2">
            <div class="field"><label class="field-label" for="baUser">用户名 <span>支持中文 / UTF-8</span></label><input class="input input-mono" id="baUser" type="text" value="admin" spellcheck="false" autocomplete="off"></div>
            <div class="field"><label class="field-label" for="baPass">密码</label><input class="input input-mono" id="baPass" type="text" value="cfi.ccwu.cc" spellcheck="false" autocomplete="off"></div>
          </div>
          <div class="field"><label class="field-label" for="baOut">Authorization Header</label><textarea class="textarea textarea-mono" id="baOut" readonly rows="3"></textarea></div>
          <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="baCopy">复制 Header</button><button class="btn btn-ghost btn-sm" type="button" id="baCopyB64">只复制 Base64</button></div>
        </div>
        <div id="baParse" class="v27-stack" hidden>
          <div class="field"><label class="field-label" for="baIn">粘贴 Authorization Header 或 Base64 <span>例如 Basic YWRtaW46Ym94Lnd6Lm9yZw==</span></label><textarea class="textarea textarea-mono" id="baIn" rows="3" spellcheck="false" placeholder="Basic YWRtaW46cGFzcw==">Basic YWRtaW46Ym94Lnd6Lm9yZw==</textarea></div>
          <div class="v27-row"><button class="btn btn-primary btn-sm" type="button" id="baParseRun">解析</button><label class="switch" for="baColon"><input type="checkbox" id="baColon" checked><span class="switch-track" aria-hidden="true"></span><span>按第一个冒号拆分用户名 / 密码</span></label></div>
          <div class="alert alert-error" id="baError" hidden></div>
          <div id="baResult"></div>
        </div>
        <div class="alert alert-info">Basic Auth 的中间内容只是 <code>base64(用户名:密码)</code>，并未加密；请务必配合 HTTPS 使用。生成与解析都在本地完成，内容不会上传。</div>
      </div>`;
    const modeEl = $('#baMode', root), genBox = $('#baGen', root), parseBox = $('#baParse', root), out = $('#baOut', root);
    function gen() {
      const u = $('#baUser', root).value, p = $('#baPass', root).value;
      if (u.includes(':')) { out.value = ''; ctx.toast('用户名里不能包含冒号（:）'); return; }
      const b64 = utf8ToBase64(u + ':' + p);
      out.value = 'Authorization: Basic ' + b64;
      out.dataset.b64 = b64;
    }
    function parse() {
      const err = $('#baError', root); sErr(err, ''); $('#baResult', root).innerHTML = '';
      try {
        let s = $('#baIn', root).value.trim().replace(/\r?\n/g, ' ');
        const m = /^authorization\s*:\s*basic\s+(.+)$/i.exec(s);
        if (m) s = m[1].trim();
        else s = s.replace(/^basic\s+/i, '').trim();
        if (!s) throw new Error('请输入 Authorization Header 或 Base64 内容。');
        if (!/^[A-Za-z0-9+/=_-]+$/.test(s)) throw new Error('内容不是有效的 Base64 字符串。');
        let decoded;
        try { decoded = base64ToUtf8(s); } catch (_) { throw new Error('Base64 解码失败，请检查内容是否完整。'); }
        const split = decoded.indexOf(':');
        let user = decoded, pass = '';
        if ($('#baColon', root).checked) {
          if (split < 0) { user = decoded; pass = ''; }
          else { user = decoded.slice(0, split); pass = decoded.slice(split + 1); }
        }
        $('#baResult', root).innerHTML = `<div class="result-box"><div class="result-head"><span class="result-title">解析结果</span><span class="hint">${split < 0 ? '未发现冒号，可能不是标准的 user:pass 格式' : '按第一个冒号拆分'}</span></div>${K.kv([['用户名', user], ['密码', pass], ['解码原文', decoded], ['Base64', s]], true)}</div>`;
      } catch (e) { sErr(err, e.message || '解析失败'); }
    }
    modeEl.addEventListener('change', () => {
      const isGen = modeEl.value === 'gen';
      genBox.hidden = !isGen; parseBox.hidden = isGen;
      if (!isGen) parse();
    });
    ['baUser', 'baPass'].forEach((id) => $('#' + id, root).addEventListener('input', K.debounce(gen, 80)));
    $('#baCopy', root).addEventListener('click', () => { if (out.value) ctx.copy(out.value, 'Header 已复制'); });
    $('#baCopyB64', root).addEventListener('click', () => { if (out.dataset.b64) ctx.copy(out.dataset.b64, 'Base64 已复制'); });
    $('#baParseRun', root).addEventListener('click', parse);
    $('#baColon', root).addEventListener('change', parse);
    $('#baIn', root).addEventListener('input', K.debounce(parse, 150));
    gen();
  };

  /* ======================================================================
     3. htpasswd 生成器（apr1 / SHA-1）
     ====================================================================== */
  const HTPW_SALT = './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const HTPW_B64 = './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  function to64(v, n) { let s = ''; while (n-- > 0) { s += HTPW_B64[v & 0x3f]; v = Math.floor(v / 64); } return s; }
  function bytesToLatin1(bytes) { let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return s; }
  function latin1ToBytes(s) { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xFF; return b; }
  function md5Concat() {
    let arr = [];
    for (let i = 0; i < arguments.length; i++) { const a = arguments[i]; const b = typeof a === 'string' ? latin1ToBytes(a) : a; arr.push(b); }
    const total = arr.reduce((s, b) => s + b.length, 0);
    const out = new Uint8Array(total); let off = 0; arr.forEach((b) => { out.set(b, off); off += b.length; });
    return md5Bytes(out);
  }
  function apr1Hash(password, salt) {
    const pw = password, magic = '$apr1$';
    const final = Array.from(md5Concat(pw, salt, pw));
    /* 按 Apache APR 的 MD5 流式顺序：初始上下文为 MD5(pw + "$apr1$" + salt)，
       随后继续追加 extra 字节后再摘要（不是对摘要再哈希）：
       1) 重复 final 直到覆盖 pw.length 字节；2) 逐位追加 0x00（APR 历史清零行为）或 pw[0]。 */
    const extra = [];
    for (let pl = pw.length; pl > 0; pl -= 16) {
      const take = Math.min(16, pl);
      for (let i = 0; i < take; i++) extra.push(final[i]);
    }
    const firstByte = pw.length ? (pw.charCodeAt(0) & 0xFF) : 0;
    for (let i = pw.length; i; i >>= 1) extra.push((i & 1) ? 0x00 : firstByte);
    let ctx = Array.from(md5Concat(pw, magic, salt, new Uint8Array(extra)));
    let digest = new Uint8Array(ctx);
    for (let i = 0; i < 1000; i++) {
      const parts = [];
      if (i & 1) parts.push(latin1ToBytes(pw)); else parts.push(digest);
      if (i % 3) parts.push(latin1ToBytes(salt));
      if (i % 7) parts.push(latin1ToBytes(pw));
      if (i & 1) parts.push(digest); else parts.push(latin1ToBytes(pw));
      digest = md5Concat.apply(null, parts);
    }
    const d = Array.from(digest);
    let out = '';
    out += to64((d[0] << 16) | (d[6] << 8) | d[12], 4);
    out += to64((d[1] << 16) | (d[7] << 8) | d[13], 4);
    out += to64((d[2] << 16) | (d[8] << 8) | d[14], 4);
    out += to64((d[3] << 16) | (d[9] << 8) | d[15], 4);
    out += to64((d[4] << 16) | (d[10] << 8) | d[5], 4);
    out += to64(d[11], 2);
    return magic + salt + '$' + out;
  }
  BT.htpasswd = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="htAlg">哈希算法</label><select class="select select-sm" id="htAlg"><option value="apr1" selected>$apr1$（Apache MD5-crypt，推荐）</option><option value="sha1">{SHA}（SHA-1 Base64，兼容旧版）</option></select></div>
          <div class="field opt-field"><label class="field-label" for="htUser">用户名</label><input class="input input-sm input-mono" id="htUser" type="text" value="admin" spellcheck="false" autocomplete="off"></div>
          <div class="field opt-field"><label class="field-label" for="htPass">密码</label><input class="input input-sm input-mono" id="htPass" type="text" value="cfi.ccwu.cc" spellcheck="false" autocomplete="off"></div>
          <div class="field opt-field"><label class="field-label" for="htSalt">盐值（可选） <span>留空随机 8 位</span></label><input class="input input-sm input-mono" id="htSalt" type="text" maxlength="8" placeholder="随机" spellcheck="false" style="width:110px"></div>
        </div>
        <div class="v27-row"><button class="btn btn-primary" type="button" id="htRun">生成 htpasswd 条目</button><button class="btn btn-ghost btn-sm" type="button" id="htCopy">复制条目</button><button class="btn btn-ghost btn-sm" type="button" id="htCopyLine">复制一行格式</button><span class="v27-note" id="htMeta"></span></div>
        <div class="alert alert-error" id="htError" hidden></div>
        <div class="field"><label class="field-label" for="htOut">htpasswd 内容（用户名:哈希）</label><textarea class="textarea textarea-mono" id="htOut" readonly rows="4" placeholder="点击生成"></textarea></div>
        <div id="htDetail"></div>
        <div class="alert alert-info">用于 Apache / Nginx <code>auth_basic_user_file</code>：$apr1$ 是 Apache 的 MD5-crypt 格式；{SHA} 为 <code>base64(SHA1(password))</code>（仅为兼容旧系统，安全性弱于 bcrypt / apr1）。用户名与密码只在本机计算，不会上传。</div>
      </div>`;
    const err = $('#htError', root), out = $('#htOut', root);
    let current = '';
    async function run() {
      sErr(err, ''); $('#htDetail', root).innerHTML = ''; out.value = ''; current = '';
      const user = $('#htUser', root).value.trim(), pass = $('#htPass', root).value, alg = $('#htAlg', root).value;
      if (!user) { sErr(err, '请输入用户名。'); return; }
      if (user.includes(':')) { sErr(err, '用户名不能包含冒号（:）。'); return; }
      if (!pass) { sErr(err, '请输入密码。'); return; }
      try {
        let hash;
        if (alg === 'apr1') {
          let salt = $('#htSalt', root).value.trim();
          if (salt) { if (!/^[./0-9A-Za-z]{1,8}$/.test(salt)) throw new Error('apr1 盐值只能包含 ./0-9A-Za-z，最多 8 位。'); }
          else { const b = new Uint8Array(8); crypto.getRandomValues(b); salt = Array.from(b).map((x) => HTPW_SALT[x % 64]).join(''); }
          hash = apr1Hash(pass, salt);
        } else {
          const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(pass)));
          hash = '{SHA}' + btoa(bytesToLatin1(digest));
        }
        current = user + ':' + hash;
        out.value = current;
        $('#htDetail', root).innerHTML = K.kv([['用户名', user], ['算法', alg === 'apr1' ? '$apr1$ (Apache MD5-crypt)' : '{SHA} (SHA-1)'], ['最终哈希', hash], ['条目长度', current.length + ' 字符']], true);
        $('#htMeta', root).textContent = alg === 'apr1' ? '已生成 $apr1$ 哈希' : '已生成 {SHA} 哈希';
      } catch (e) { sErr(err, e.message || '生成失败'); }
    }
    $('#htRun', root).addEventListener('click', run);
    $('#htCopy', root).addEventListener('click', () => { if (current) ctx.copy(current, 'htpasswd 条目已复制'); });
    $('#htCopyLine', root).addEventListener('click', () => { if (current) ctx.copy(out.value + '\n', '已复制（带换行）'); });
    ['htUser', 'htPass', 'htSalt'].forEach((id) => $('#' + id, root).addEventListener('input', K.debounce(run, 200)));
    $('#htAlg', root).addEventListener('change', run);
    run();
  };

  /* ======================================================================
     4. RSA 密钥对生成器
     ====================================================================== */
  function pemWrap(label, bytes) {
    const b64 = btoa(bytesToLatin1(bytes));
    const lines = []; for (let i = 0; i < b64.length; i += 64) lines.push(b64.slice(i, i + 64));
    return '-----BEGIN ' + label + '-----\n' + lines.join('\n') + '\n-----END ' + label + '-----';
  }
  BT.rsakey = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="rkUse">用途</label><select class="select select-sm" id="rkUse"><option value="RSASSA-PKCS1-v1_5" selected>RSASSA-PKCS1-v1_5（签名 / 验签）</option><option value="RSA-OAEP">RSA-OAEP（加密 / 解密）</option></select></div>
          <div class="field opt-field"><label class="field-label" for="rkBits">密钥长度</label><select class="select select-sm" id="rkBits"><option value="2048" selected>2048 bit（通用）</option><option value="3072">3072 bit（更安全）</option><option value="4096">4096 bit（较慢）</option></select></div>
          <div class="field opt-field"><label class="field-label" for="rkHash">摘要算法</label><select class="select select-sm" id="rkHash"><option value="SHA-256" selected>SHA-256</option><option value="SHA-384">SHA-384</option><option value="SHA-512">SHA-512</option></select></div>
        </div>
        <div class="v27-row"><button class="btn btn-primary" type="button" id="rkRun">生成 RSA 密钥对</button><span class="v27-note" id="rkMeta">使用浏览器 Web Crypto 在本机生成，私钥不会上传，也不会被本站保存；刷新页面即丢失，请及时下载。</span></div>
        <div class="alert alert-error" id="rkError" hidden></div>
        <div class="progress" id="rkProgWrap" hidden><i id="rkProg"></i></div>
        <div id="rkResult" hidden class="v27-stack">
          <div class="stat-tiles" id="rkStats"></div>
          <div class="v27-grid-2">
            <div class="field"><label class="field-label" for="rkPriv">私钥（PKCS#8 PEM） <span>妥善保管</span></label><textarea class="textarea textarea-mono" id="rkPriv" readonly rows="9"></textarea><div class="panel-actions"><button class="btn btn-ghost btn-sm" type="button" id="rkCopyPriv">复制私钥</button><button class="btn btn-secondary btn-sm" type="button" id="rkDownloadPriv">下载 private.pem</button></div></div>
            <div class="field"><label class="field-label" for="rkPub">公钥（SPKI PEM） <span>可公开分发</span></label><textarea class="textarea textarea-mono" id="rkPub" readonly rows="9"></textarea><div class="panel-actions"><button class="btn btn-ghost btn-sm" type="button" id="rkCopyPub">复制公钥</button><button class="btn btn-secondary btn-sm" type="button" id="rkDownloadPub">下载 public.pem</button></div></div>
          </div>
        </div>
        <div class="alert alert-info">导出格式为标准的 PKCS#8 私钥与 SPKI 公钥 PEM，可直接用于 OpenSSL、Node.js、Nginx、SSH 相关生态或 JWT 签名。浏览器 Web Crypto 不支持导出带口令加密的私钥，请自行用 <code>openssl pkcs8 -topk8 -v2 aes-256-cbc</code> 等方式加密保存。</div>
      </div>`;
    const err = $('#rkError', root);
    $('#rkRun', root).addEventListener('click', async () => {
      sErr(err, ''); $('#rkResult', root).hidden = true;
      const btn = $('#rkRun', root), progWrap = $('#rkProgWrap', root), prog = $('#rkProg', root);
      btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 生成中…';
      progWrap.hidden = false; prog.style.width = '40%';
      try {
        if (!crypto.subtle) throw new Error('当前环境不支持 Web Crypto，无法生成 RSA 密钥。');
        const alg = $('#rkUse', root).value, bits = Number($('#rkBits', root).value) || 2048, hash = $('#rkHash', root).value;
        if (alg === 'RSA-OAEP') progWrap.querySelector('i').style.width = '40%';
        const t0 = performance.now();
        const kp = await crypto.subtle.generateKey({ name: alg, modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]), hash: hash }, true, alg === 'RSA-OAEP' ? ['encrypt', 'decrypt'] : ['sign', 'verify']);
        prog.style.width = '85%';
        const [spki, pkcs8] = await Promise.all([crypto.subtle.exportKey('spki', kp.publicKey), crypto.subtle.exportKey('pkcs8', kp.privateKey)]);
        const priv = pemWrap('PRIVATE KEY', new Uint8Array(pkcs8)), pub = pemWrap('PUBLIC KEY', new Uint8Array(spki));
        $('#rkPriv', root).value = priv; $('#rkPub', root).value = pub;
        prog.style.width = '100%';
        $('#rkStats', root).innerHTML = K.statTiles([
          ['算法', alg, hash],
          ['密钥长度', bits + ' bit', ''],
          ['生成耗时', Math.round(performance.now() - t0) + ' ms', ''],
          ['导出格式', 'PKCS#8 / SPKI', 'PEM'],
        ], 1);
        $('#rkResult', root).hidden = false;
        ctx.toast('RSA 密钥对已生成，请及时下载保存');
      } catch (e) { sErr(err, e.message || 'RSA 密钥生成失败，请尝试降低密钥长度。'); }
      btn.disabled = false; btn.textContent = '生成 RSA 密钥对';
      window.setTimeout(() => { progWrap.hidden = true; prog.style.width = '0%'; }, 500);
    });
    $('#rkCopyPriv', root).addEventListener('click', () => ctx.copy($('#rkPriv', root).value, '私钥已复制'));
    $('#rkCopyPub', root).addEventListener('click', () => ctx.copy($('#rkPub', root).value, '公钥已复制'));
    $('#rkDownloadPriv', root).addEventListener('click', () => { const v = $('#rkPriv', root).value; if (v) ctx.download('private.pem', v + '\n', 'application/x-pem-file'); });
    $('#rkDownloadPub', root).addEventListener('click', () => { const v = $('#rkPub', root).value; if (v) ctx.download('public.pem', v + '\n', 'application/x-pem-file'); });
  };
})();