/* ==========================================================================
   cfi.ccwu.cc — v2.9 Safe Box addition
   hashx · 扩展哈希工具（SHA-224 / SHA-384 / SHA-512 / SHA3 / Keccak / RIPEMD-160 / BLAKE2b / xxHash）
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;
  const enc = new TextEncoder();
  const M32 = 0xffffffff;
  function rotl32(x, n) { return ((x << n) | (x >>> (32 - n))) >>> 0; }
  function rotr32(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }
  function hexBytes(bytes) { return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join(''); }

  /* ---------- SHA-224 ---------- */
  const K256 = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  function sha256core(bytes, iv, outLen) {
    const ml = bytes.length;
    let len = ml + 1; while (len % 64 !== 56) len++; len += 8;
    const buf = new Uint8Array(len); buf.set(bytes); buf[ml] = 0x80;
    const bitLen = BigInt(ml) * 8n;
    for (let i = 0; i < 8; i++) buf[len - 1 - i] = Number((bitLen >> BigInt(i * 8)) & 0xffn);
    const h = iv.slice();
    const w = new Uint32Array(64);
    for (let off = 0; off < len; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = ((buf[off + 4 * i] << 24) | (buf[off + 4 * i + 1] << 16) | (buf[off + 4 * i + 2] << 8) | buf[off + 4 * i + 3]) >>> 0;
      for (let i = 16; i < 64; i++) {
        const s0 = rotr32(w[i - 15], 7) ^ rotr32(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr32(w[i - 2], 17) ^ rotr32(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (let i = 0; i < 64; i++) {
        const S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + K256[i] + w[i]) >>> 0;
        const S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
      h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
    }
    const words = h.slice(0, outLen / 4);
    const out = new Uint8Array(outLen);
    words.forEach((x, i) => { out[4 * i] = (x >>> 24) & 255; out[4 * i + 1] = (x >>> 16) & 255; out[4 * i + 2] = (x >>> 8) & 255; out[4 * i + 3] = x & 255; });
    return out;
  }
  function sha224Hex(bytes) {
    return hexBytes(sha256core(bytes, [0xc1059ed8, 0x367cd507, 0x3070dd17, 0xf70e5939, 0xffc00b31, 0x68581511, 0x64f98fa7, 0xbefa4fa4], 28));
  }

  /* ---------- RIPEMD-160 ---------- */
  const RMD_RL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 7, 4, 13, 1, 10, 6, 15, 3, 12, 0, 9, 5, 2, 14, 11, 8, 3, 10, 14, 4, 9, 15, 8, 1, 2, 7, 0, 6, 13, 11, 5, 12, 1, 9, 11, 10, 0, 8, 12, 4, 13, 3, 7, 15, 14, 5, 6, 2, 4, 0, 5, 9, 7, 12, 2, 10, 14, 1, 3, 8, 11, 6, 15, 13];
  const RMD_RR = [5, 14, 7, 0, 9, 2, 11, 4, 13, 6, 15, 8, 1, 10, 3, 12, 6, 11, 3, 7, 0, 13, 5, 10, 14, 15, 8, 12, 4, 9, 1, 2, 15, 5, 1, 3, 7, 14, 6, 9, 11, 8, 12, 2, 10, 0, 4, 13, 8, 6, 4, 1, 3, 11, 15, 0, 5, 12, 2, 13, 9, 7, 10, 14, 12, 15, 10, 4, 1, 5, 8, 7, 6, 2, 13, 14, 0, 3, 9, 11];
  const RMD_SL = [11, 14, 15, 12, 5, 8, 7, 9, 11, 13, 14, 15, 6, 7, 9, 8, 7, 6, 8, 13, 11, 9, 7, 15, 7, 12, 15, 9, 11, 7, 13, 12, 11, 13, 6, 7, 14, 9, 13, 15, 14, 8, 13, 6, 5, 12, 7, 5, 11, 12, 14, 15, 14, 15, 9, 8, 9, 14, 5, 6, 8, 6, 5, 12, 9, 15, 5, 11, 6, 8, 13, 12, 5, 12, 13, 14, 11, 8, 5, 6];
  const RMD_SR = [8, 9, 9, 11, 13, 15, 15, 5, 7, 7, 8, 11, 14, 14, 12, 6, 9, 13, 15, 7, 12, 8, 9, 11, 7, 7, 12, 7, 6, 15, 13, 11, 9, 7, 15, 11, 8, 6, 6, 14, 12, 13, 5, 14, 13, 13, 7, 5, 15, 5, 8, 11, 14, 14, 6, 14, 6, 9, 12, 9, 12, 5, 15, 8, 8, 5, 12, 9, 12, 5, 14, 6, 8, 13, 6, 5, 15, 13, 11, 11];
  function rmdF(j, x, y, z) {
    if (j < 16) return (x ^ y ^ z) | 0;
    if (j < 32) return ((x & y) | (~x & z)) | 0;
    if (j < 48) return ((x | ~y) ^ z) | 0;
    if (j < 64) return ((x & z) | (y & ~z)) | 0;
    return (x ^ (y | ~z)) | 0;
  }
  const RMD_KL = [0x00000000, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xa953fd4e];
  const RMD_KR = [0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0x7a6d76e9, 0x00000000];
  function ripemd160Bytes(msg) {
    const ml = msg.length;
    let len = ml + 1; while (len % 64 !== 56) len++; len += 8;
    const buf = new Uint8Array(len); buf.set(msg); buf[ml] = 0x80;
    const bitLen = BigInt(ml) * 8n;
    for (let i = 0; i < 8; i++) buf[len - 8 + i] = Number((bitLen >> BigInt(i * 8)) & 0xffn);
    let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
    const X = new Int32Array(16);
    for (let off = 0; off < len; off += 64) {
      for (let i = 0; i < 16; i++) X[i] = (buf[off + 4 * i] | (buf[off + 4 * i + 1] << 8) | (buf[off + 4 * i + 2] << 16) | (buf[off + 4 * i + 3] << 24)) | 0;
      let al = h0, bl = h1, cl = h2, dl = h3, el = h4;
      let ar = h0, br = h1, cr = h2, dr = h3, er = h4;
      for (let j = 0; j < 80; j++) {
        let t = (al + rmdF(j, bl, cl, dl) + X[RMD_RL[j]] + RMD_KL[(j / 16) | 0]) | 0;
        t = (rotl32(t, RMD_SL[j]) + el) | 0;
        al = el; el = dl; dl = rotl32(cl, 10); cl = bl; bl = t;
        let t2 = (ar + rmdF(79 - j, br, cr, dr) + X[RMD_RR[j]] + RMD_KR[(j / 16) | 0]) | 0;
        t2 = (rotl32(t2, RMD_SR[j]) + er) | 0;
        ar = er; er = dr; dr = rotl32(cr, 10); cr = br; br = t2;
      }
      const t = (h1 + cl + dr) | 0;
      h1 = (h2 + dl + er) | 0;
      h2 = (h3 + el + ar) | 0;
      h3 = (h4 + al + br) | 0;
      h4 = (h0 + bl + cr) | 0;
      h0 = t;
    }
    const out = new Uint8Array(20);
    [h0, h1, h2, h3, h4].forEach((x, i) => { out[4 * i] = x & 255; out[4 * i + 1] = (x >>> 8) & 255; out[4 * i + 2] = (x >>> 16) & 255; out[4 * i + 3] = (x >>> 24) & 255; });
    return out;
  }

  /* ---------- Keccak-f[1600] / Keccak-256 / SHA3 ---------- */
  const MASK64 = 0xffffffffffffffffn;
  const KECCAK_RC = [0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n, 0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n, 0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an, 0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an, 0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n];
  const KECCAK_ROT = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14];
  function rotl64(x, n) { if (n === 0) return x; const b = BigInt(n); return ((x << b) | (x >> (64n - b))) & MASK64; }
  function keccakF(A) {
    for (let round = 0; round < 24; round++) {
      const C = new Array(5);
      for (let x = 0; x < 5; x++) C[x] = A[x] ^ A[x + 5] ^ A[x + 10] ^ A[x + 15] ^ A[x + 20];
      for (let x = 0; x < 5; x++) {
        const D = C[(x + 4) % 5] ^ rotl64(C[(x + 1) % 5], 1);
        for (let y = 0; y < 25; y += 5) A[x + y] ^= D;
      }
      const B = new Array(25);
      for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[y + 5 * ((2 * x + 3 * y) % 5)] = rotl64(A[x + 5 * y], KECCAK_ROT[x + 5 * y]);
      for (let x = 0; x < 5; x++) for (let y = 0; y < 25; y += 5) A[x + y] = B[x + y] ^ ((~B[((x + 1) % 5) + y] & MASK64) & B[((x + 2) % 5) + y]);
      A[0] ^= KECCAK_RC[round];
    }
  }
  function spongeHex(bytes, rate, outLen, pad) {
    const A = new Array(25).fill(0n);
    // 填充：pad 字节 + 零 + 末字节 |= 0x80
    const padLen = rate - (bytes.length % rate);
    const msg = new Uint8Array(bytes.length + (padLen === 1 ? 1 : padLen > 1 ? padLen : rate));
    // 简化：总长度 = 向上取整到 rate 后至少再加 1 个 pad 字节；标准 padding 在最后一块末尾
    const total = Math.ceil((bytes.length + 1) / rate) * rate;
    const buf = new Uint8Array(total); buf.set(bytes);
    buf[bytes.length] |= pad;
    buf[total - 1] |= 0x80;
    for (let off = 0; off < total; off += rate) {
      for (let j = 0; j < rate / 8; j++) {
        let lane = 0n;
        for (let b = 0; b < 8; b++) lane |= BigInt(buf[off + j * 8 + b]) << BigInt(8 * b);
        A[j] ^= lane;
      }
      keccakF(A);
    }
    const out = new Uint8Array(outLen);
    let idx = 0;
    while (idx < outLen) {
      for (let j = 0; j < rate / 8 && idx < outLen; j++) {
        for (let b = 0; b < 8 && idx < outLen; b++) { out[idx++] = Number((A[j] >> BigInt(8 * b)) & 0xffn); }
      }
      if (idx < outLen) keccakF(A);
    }
    return hexBytes(out);
  }
  function keccak256Hex(bytes) { return spongeHex(bytes, 136, 32, 0x01); }
  function sha3Hex(bytes, bits) { return bits === 512 ? spongeHex(bytes, 72, 64, 0x06) : spongeHex(bytes, 136, 32, 0x06); }

  /* ---------- BLAKE2b ---------- */
  const B2_IV = [0x6a09e667f3bcc908n, 0xbb67ae8584caa73bn, 0x3c6ef372fe94f82bn, 0xa54ff53a5f1d36f1n, 0x510e527fade682d1n, 0x9b05688c2b3e6c1fn, 0x1f83d9abfb41bd6bn, 0x5be0cd19137e2179n];
  const B2_SIGMA = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    [14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3],
    [11, 8, 12, 0, 5, 2, 15, 13, 10, 14, 3, 6, 7, 1, 9, 4],
    [7, 9, 3, 1, 13, 12, 11, 14, 2, 6, 5, 10, 4, 0, 15, 8],
    [9, 0, 5, 7, 2, 4, 10, 15, 14, 1, 11, 12, 6, 8, 3, 13],
    [2, 12, 6, 10, 0, 11, 8, 3, 4, 13, 7, 5, 15, 14, 1, 9],
    [12, 5, 1, 15, 14, 13, 4, 10, 0, 7, 6, 3, 9, 2, 8, 11],
    [13, 11, 7, 14, 12, 1, 3, 9, 5, 0, 15, 4, 8, 6, 2, 10],
    [6, 15, 14, 9, 11, 3, 0, 8, 12, 2, 13, 7, 1, 4, 10, 5],
    [10, 2, 8, 4, 7, 6, 1, 5, 15, 11, 9, 14, 3, 12, 13, 0],
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    [14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3],
  ];
  function rotr64(x, n) { const b = BigInt(n); return ((x >> b) | (x << (64n - b))) & MASK64; }
  function b2G(v, a, b, c, d, x, y) {
    v[a] = (v[a] + v[b] + x) & MASK64;
    v[d] = rotr64(v[d] ^ v[a], 32);
    v[c] = (v[c] + v[d]) & MASK64;
    v[b] = rotr64(v[b] ^ v[c], 24);
    v[a] = (v[a] + v[b] + y) & MASK64;
    v[d] = rotr64(v[d] ^ v[a], 16);
    v[c] = (v[c] + v[d]) & MASK64;
    v[b] = rotr64(v[b] ^ v[c], 63);
  }
  function blake2bBytes(bytes, outLen) {
    const h = B2_IV.slice();
    h[0] ^= 0x01010000n ^ BigInt(outLen);
    function compress(block, t, last) {
      const m = new Array(16);
      for (let i = 0; i < 16; i++) {
        let lane = 0n;
        for (let b = 0; b < 8; b++) lane |= BigInt(block[i * 8 + b]) << BigInt(8 * b);
        m[i] = lane;
      }
      const v = h.concat(B2_IV);
      v[12] ^= t & MASK64;
      v[13] ^= (t >> 64n) & MASK64;
      if (last) v[14] ^= MASK64;
      for (let r = 0; r < 12; r++) {
        const s = B2_SIGMA[r];
        b2G(v, 0, 4, 8, 12, m[s[0]], m[s[1]]);
        b2G(v, 1, 5, 9, 13, m[s[2]], m[s[3]]);
        b2G(v, 2, 6, 10, 14, m[s[4]], m[s[5]]);
        b2G(v, 3, 7, 11, 15, m[s[6]], m[s[7]]);
        b2G(v, 0, 5, 10, 15, m[s[8]], m[s[9]]);
        b2G(v, 1, 6, 11, 12, m[s[10]], m[s[11]]);
        b2G(v, 2, 7, 8, 13, m[s[12]], m[s[13]]);
        b2G(v, 3, 4, 9, 14, m[s[14]], m[s[15]]);
      }
      for (let i = 0; i < 8; i++) h[i] ^= v[i] ^ v[i + 8];
    }
    if (!bytes.length) { compress(new Uint8Array(128), 0n, true); }
    else {
      let off = 0;
      while (off < bytes.length) {
        const block = new Uint8Array(128);
        const take = Math.min(128, bytes.length - off);
        block.set(bytes.subarray(off, off + take));
        off += take;
        compress(block, BigInt(off), off >= bytes.length);
      }
    }
    const out = new Uint8Array(outLen);
    for (let i = 0; i < 8; i++) {
      const lane = h[i];
      for (let b = 0; b < 8; b++) { const p = i * 8 + b; if (p < outLen) out[p] = Number((lane >> BigInt(8 * b)) & 0xffn); }
    }
    return out;
  }
  function blake2bHex(bytes, bits) { return hexBytes(blake2bBytes(bytes, bits === 512 ? 64 : 32)); }

  /* ---------- xxHash32 / xxHash64 ---------- */
  const XX32_P1 = 0x9e3779b1, XX32_P2 = 0x85ebca77, XX32_P3 = 0xc2b2ae3d, XX32_P4 = 0x27d4eb2f, XX32_P5 = 0x165667b1;
  function xxh32Hex(bytes, seed) {
    const len = bytes.length;
    let h, off = 0;
    const round = (v, input) => Math.imul(rotl32((v + Math.imul(input, XX32_P2)) | 0, 13), XX32_P1) >>> 0;
    const read32 = (p) => (bytes[p] | (bytes[p + 1] << 8) | (bytes[p + 2] << 16) | (bytes[p + 3] << 24)) >>> 0;
    if (len >= 16) {
      let v1 = (seed + XX32_P1 + XX32_P2) >>> 0, v2 = (seed + XX32_P2) >>> 0, v3 = seed >>> 0, v4 = (seed - XX32_P1) >>> 0;
      const limit = len - 16;
      while (off <= limit) {
        v1 = round(v1, read32(off)); v2 = round(v2, read32(off + 4)); v3 = round(v3, read32(off + 8)); v4 = round(v4, read32(off + 12));
        off += 16;
      }
      h = (rotl32(v1, 1) + rotl32(v2, 7) + rotl32(v3, 12) + rotl32(v4, 18)) >>> 0;
    } else h = (seed + XX32_P5) >>> 0;
    h = (h + len) >>> 0;
    while (off + 4 <= len) { h = (h + Math.imul(read32(off), XX32_P3)) >>> 0; h = Math.imul(rotl32(h, 17), XX32_P4) >>> 0; off += 4; }
    while (off < len) { h = (h + Math.imul(bytes[off], XX32_P5)) >>> 0; h = Math.imul(rotl32(h, 11), XX32_P1) >>> 0; off++; }
    h ^= h >>> 15; h = Math.imul(h, XX32_P2) >>> 0; h ^= h >>> 13; h = Math.imul(h, XX32_P3) >>> 0; h ^= h >>> 16;
    return (h >>> 0).toString(16).padStart(8, '0');
  }
  const XX64_P1 = 11400714785074694791n, XX64_P2 = 14029467366897019727n, XX64_P3 = 1609587929392839161n, XX64_P4 = 9650029242287828579n, XX64_P5 = 2870177450012600261n;
  function xxh64Hex(bytes, seedIn) {
    const seed = BigInt(seedIn || 0) & MASK64;
    const len = bytes.length;
    const read64 = (p) => { let v = 0n; for (let i = 0; i < 8; i++) v |= BigInt(bytes[p + i]) << BigInt(8 * i); return v; };
    const read32 = (p) => BigInt((bytes[p] | (bytes[p + 1] << 8) | (bytes[p + 2] << 16) | (bytes[p + 3] << 24)) >>> 0);
    const rnd = (acc, input) => (rotl64((acc + input * XX64_P2) & MASK64, 31) * XX64_P1) & MASK64;
    const merge = (acc, val) => { let a = acc ^ rnd(0n, val); a = (a * XX64_P1 + XX64_P4) & MASK64; return a; };
    let h, off = 0;
    if (len >= 32) {
      let v1 = (seed + XX64_P1 + XX64_P2) & MASK64, v2 = (seed + XX64_P2) & MASK64, v3 = seed, v4 = (seed - XX64_P1) & MASK64;
      const limit = len - 32;
      while (off <= limit) {
        v1 = rnd(v1, read64(off)); v2 = rnd(v2, read64(off + 8)); v3 = rnd(v3, read64(off + 16)); v4 = rnd(v4, read64(off + 24));
        off += 32;
      }
      h = (rotl64(v1, 1) + rotl64(v2, 7) + rotl64(v3, 12) + rotl64(v4, 18)) & MASK64;
      h = merge(h, v1); h = merge(h, v2); h = merge(h, v3); h = merge(h, v4);
    } else h = (seed + XX64_P5) & MASK64;
    h = (h + BigInt(len)) & MASK64;
    while (off + 8 <= len) { const k1 = rnd(0n, read64(off)); h ^= k1; h = (rotl64(h, 27) * XX64_P1 + XX64_P4) & MASK64; off += 8; }
    if (off + 4 <= len) { h ^= (read32(off) * XX64_P1) & MASK64; h = (rotl64(h, 23) * XX64_P2 + XX64_P3) & MASK64; off += 4; }
    while (off < len) { h ^= (BigInt(bytes[off]) * XX64_P5) & MASK64; h = (rotl64(h, 11) * XX64_P1) & MASK64; off++; }
    h ^= h >> 33n; h = (h * XX64_P2) & MASK64; h ^= h >> 29n; h = (h * XX64_P3) & MASK64; h ^= h >> 32n;
    return h.toString(16).padStart(16, '0');
  }

  /* ---------- CRC32 ---------- */
  const CRC32_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; }
    return t;
  })();
  function crc32Hex(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
  }

  async function subtleHex(algo, bytes) {
    if (!(window.crypto && window.crypto.subtle)) throw new Error('当前环境不支持 WebCrypto');
    const buf = await window.crypto.subtle.digest(algo, bytes);
    return hexBytes(new Uint8Array(buf));
  }

  BT._hashx = { sha224Hex, ripemd160Hex: (bytes) => hexBytes(ripemd160Bytes(bytes)), keccak256Hex, sha3Hex, blake2bHex, xxh32Hex, xxh64Hex, crc32Hex, subtleHex };
  BT.hashx = function (root, ctx) {
    const SAMPLE = 'cfi.ccwu.cc — 打开百宝箱，顺手解决小麻烦。abc';
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">补齐常用哈希之外的算法：SHA-224、SHA-384、SHA-512、SHA3-256/512、Keccak-256（以太坊）、RIPEMD-160、BLAKE2b-256/512、xxHash32/64 与 CRC32。纯本地计算，文本不会离开浏览器。</div>
        <div class="io-2col">
          <div class="field"><label class="field-label" for="hxIn">输入文本 <span id="hxMeta"></span></label><textarea class="textarea textarea-mono textarea-lg" id="hxIn" spellcheck="false">${esc(SAMPLE)}</textarea></div>
          <div class="field"><label class="field-label" for="hxOut">全部哈希摘要 <span id="hxOutMeta"></span></label><textarea class="textarea textarea-mono textarea-lg" id="hxOut" readonly spellcheck="false"></textarea></div>
        </div>
        <div class="opt-bar">
          <label class="switch" for="hxUpper"><input type="checkbox" id="hxUpper"><span class="switch-track" aria-hidden="true"></span><span>十六进制大写</span></label>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="hxRun">重新计算</button>
          <button class="btn btn-ghost btn-sm" type="button" id="hxCopyAll">复制全部</button>
          <button class="btn btn-ghost btn-sm" type="button" id="hxSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="hxClear">清空</button>
        </div>
        <div class="alert alert-error" id="hxError" hidden></div>
        <div class="stat-tiles stat-tiles-wide" id="hxStats" hidden></div>
        <div id="hxList" class="v29-hash-list"></div>
      </div>`;
    const input = $('#hxIn', root), out = $('#hxOut', root), upper = $('#hxUpper', root), list = $('#hxList', root);
    const err = $('#hxError', root), stats = $('#hxStats', root), meta = $('#hxMeta', root), outMeta = $('#hxOutMeta', root);
    let lastResults = [];
    let token = 0;
    async function run() {
      const my = ++token;
      err.hidden = true;
      const text = input.value;
      const bytes = enc.encode(text);
      meta.textContent = `${text.length} 字符 · ${bytes.length} 字节`;
      if (!text.length) {
        lastResults = [];
        out.value = ''; list.innerHTML = ''; outMeta.textContent = ''; stats.hidden = true;
        return;
      }
      try {
        const tasks = [
          ['SHA-224', () => sha224Hex(bytes), '224 bit · 28 字节'],
          ['SHA-384', () => subtleHex('SHA-384', bytes), '384 bit · 48 字节'],
          ['SHA-512', () => subtleHex('SHA-512', bytes), '512 bit · 64 字节'],
          ['SHA3-256', () => sha3Hex(bytes, 256), 'NIST FIPS 202 · 64 位十六进制'],
          ['SHA3-512', () => sha3Hex(bytes, 512), 'NIST FIPS 202 · 128 位十六进制'],
          ['Keccak-256', () => keccak256Hex(bytes), '以太坊 / 原始 Keccak 填充'],
          ['RIPEMD-160', () => hexBytes(ripemd160Bytes(bytes)), '160 bit · 20 字节'],
          ['BLAKE2b-256', () => blake2bHex(bytes, 256), '256 bit · 无密钥'],
          ['BLAKE2b-512', () => blake2bHex(bytes, 512), '512 bit · 无密钥'],
          ['xxHash32', () => xxh32Hex(bytes, 0), '32 bit 快速非加密哈希'],
          ['xxHash64', () => xxh64Hex(bytes, 0), '64 bit 快速非加密哈希'],
          ['CRC32', () => crc32Hex(bytes), '32 bit 校验和'],
        ];
        const results = [];
        for (const [name, fn, note] of tasks) {
          try { const hex = await fn(); results.push({ name, hex, note }); }
          catch (e) { results.push({ name, hex: '不可用：' + (e && e.message ? e.message : String(e)), note, failed: true }); }
        }
        if (my !== token) return;
        lastResults = results;
        const fmt = (s) => upper.checked && /^[0-9a-f]+$/.test(s) ? s.toUpperCase() : s;
        out.value = results.map((r) => `${r.name}: ${fmt(r.hex)}`).join('\n');
        list.innerHTML = results.map((r) => `<div class="v29-hash-row"><div class="v29-hash-head"><strong>${esc(r.name)}</strong><span>${esc(r.note)}</span><button class="btn btn-ghost btn-sm" type="button" data-hx-copy="${esc(fmt(r.hex))}"${r.failed ? ' disabled' : ''}>复制</button></div><code class="v29-hash-val${r.failed ? ' is-failed' : ''}">${esc(fmt(r.hex))}</code></div>`).join('');
        outMeta.textContent = `${results.filter((r) => !r.failed).length}/${results.length} 种算法`;
        const bits = results.filter((r) => !r.failed).length * 8;
        stats.innerHTML = K.statTiles([
          ['输入字节', bytes.length],
          ['可用算法', results.filter((r) => !r.failed).length + ' 种'],
          ['输出总位数', bits + ' bit'],
          ['编码', 'UTF-8'],
        ], 0);
        stats.hidden = false;
      } catch (e) {
        err.textContent = '计算失败：' + (e && e.message ? e.message : String(e)); err.hidden = false;
      }
    }
    const sched = K.debounce(run, 180);
    input.addEventListener('input', sched);
    upper.addEventListener('change', () => {
      if (!lastResults.length) return;
      const fmt = (s) => upper.checked && /^[0-9a-f]+$/.test(s) ? s.toUpperCase() : s;
      out.value = lastResults.map((r) => `${r.name}: ${fmt(r.hex)}`).join('\n');
      $$('[data-hx-copy]', list).forEach((b) => { const v = b.getAttribute('data-hx-copy') || ''; b.setAttribute('data-hx-copy', /^[0-9a-fA-F]+$/.test(v) ? (upper.checked ? v.toUpperCase() : v.toLowerCase()) : v); });
      $$('.v29-hash-val', list).forEach((c) => { if (/^[0-9a-fA-F]+$/.test(c.textContent)) c.textContent = upper.checked ? c.textContent.toUpperCase() : c.textContent.toLowerCase(); });
    });
    list.addEventListener('click', (e) => { const b = e.target instanceof Element ? e.target.closest('[data-hx-copy]') : null; if (!b || b.disabled) return; ctx.copy(b.getAttribute('data-hx-copy') || '', '已复制'); });
    $('#hxRun', root).addEventListener('click', run);
    $('#hxCopyAll', root).addEventListener('click', () => { if (!out.value) return ctx.toast('还没有可复制的结果'); ctx.copy(out.value, '全部哈希已复制'); });
    $('#hxSample', root).addEventListener('click', () => { input.value = SAMPLE; run(); });
    $('#hxClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    run();
  };
})();