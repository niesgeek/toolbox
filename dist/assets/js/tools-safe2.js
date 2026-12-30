/* Safe Box batch 2: 21 tools. Own implementation; hash cores written from
   the public algorithm specs (MD5/SHA-2/Keccak/RIPEMD-160/BLAKE2b/xxHash/
   Blowfish-bcrypt/APR1). BIP39 wordlists are the standard BIP-0039 lists. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};
  const enc = new TextEncoder(), dec = new TextDecoder();
  const utf8 = (s) => enc.encode(s);
  const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  function fromHex(s) {
    s = s.replace(/[\s:]/g, '');
    if (!/^[0-9a-fA-F]*$/.test(s) || s.length % 2) throw new Error('十六进制格式不正确');
    const out = new Uint8Array(s.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
    return out;
  }
  const toB64 = (bytes) => {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000)
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  };
  function fromB64(s) {
    const bin = atob(s.replace(/\s/g, ''));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  const randBytes = (n) => crypto.getRandomValues(new Uint8Array(n));
  async function subtleHex(alg, bytes) {
    return toHex(new Uint8Array(await crypto.subtle.digest(alg, bytes)));
  }

  /* ---------------- MD5 ---------------- */
  const MD5_S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,
    5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,
    4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,
    6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  const MD5_K = [];
  for (let i = 0; i < 64; i++) MD5_K.push(Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296));
  function md5Bytes(input) {
    const origLen = input.length;
    const padded = new Uint8Array(((origLen + 9 + 63) >> 6) << 6);
    padded.set(input); padded[origLen] = 0x80;
    const dv = new DataView(padded.buffer);
    dv.setUint32(padded.length - 8, (origLen << 3) >>> 0, true);
    dv.setUint32(padded.length - 4, Math.floor(origLen / 536870912), true);
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    const M = new Uint32Array(16);
    for (let off = 0; off < padded.length; off += 64) {
      for (let i = 0; i < 16; i++) M[i] = dv.getUint32(off + i * 4, true);
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) {
        let F, g;
        if (i < 16) { F = (B & C) | (~B & D); g = i; }
        else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * i) % 16; }
        F = (F + A + MD5_K[i] + M[g]) >>> 0;
        A = D; D = C; C = B;
        B = (B + ((F << MD5_S[i]) | (F >>> (32 - MD5_S[i])))) >>> 0;
      }
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    const out = new Uint8Array(16), odv = new DataView(out.buffer);
    [a0, b0, c0, d0].forEach((v, i) => odv.setUint32(i * 4, v, true));
    return out;
  }
  const md5Hex = (bytes) => toHex(md5Bytes(bytes));

  /* ---------------- SHA-256 / SHA-224 core ---------------- */
  const SHA256_K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  function sha256Core(input, H, outWords) {
    const origLen = input.length;
    const padded = new Uint8Array(((origLen + 9 + 63) >> 6) << 6);
    padded.set(input); padded[origLen] = 0x80;
    const dv = new DataView(padded.buffer);
    dv.setUint32(padded.length - 4, (origLen << 3) >>> 0);
    dv.setUint32(padded.length - 8, Math.floor(origLen / 536870912));
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    const w = new Uint32Array(64);
    const h = H.slice();
    for (let off = 0; off < padded.length; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
      h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
    }
    const out = new Uint8Array(outWords * 4), odv = new DataView(out.buffer);
    for (let i = 0; i < outWords; i++) odv.setUint32(i * 4, h[i]);
    return out;
  }
  const sha224Hex = (b) => toHex(sha256Core(b,
    [0xc1059ed8,0x367cd507,0x3070dd17,0xf70e5939,0xffc00b31,0x68581511,0x64f98fa7,0xbefa4fa4], 7));
  const sha256HexSync = (b) => toHex(sha256Core(b,
    [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19], 8));

  /* ---------------- SHA-512 / SHA-384 core (BigInt) ---------------- */
  const M64 = (1n << 64n) - 1n;
  const SHA512_K = [
    0x428a2f98d728ae22n,0x7137449123ef65cdn,0xb5c0fbcfec4d3b2fn,0xe9b5dba58189dbbcn,0x3956c25bf348b538n,0x59f111f1b605d019n,0x923f82a4af194f9bn,0xab1c5ed5da6d8118n,
    0xd807aa98a3030242n,0x12835b0145706fben,0x243185be4ee4b28cn,0x550c7dc3d5ffb4e2n,0x72be5d74f27b896fn,0x80deb1fe3b1696b1n,0x9bdc06a725c71235n,0xc19bf174cf692694n,
    0xe49b69c19ef14ad2n,0xefbe4786384f25e3n,0x0fc19dc68b8cd5b5n,0x240ca1cc77ac9c65n,0x2de92c6f592b0275n,0x4a7484aa6ea6e483n,0x5cb0a9dcbd41fbd4n,0x76f988da831153b5n,
    0x983e5152ee66dfabn,0xa831c66d2db43210n,0xb00327c898fb213fn,0xbf597fc7beef0ee4n,0xc6e00bf33da88fc2n,0xd5a79147930aa725n,0x06ca6351e003826fn,0x142929670a0e6e70n,
    0x27b70a8546d22ffcn,0x2e1b21385c26c926n,0x4d2c6dfc5ac42aedn,0x53380d139d95b3dfn,0x650a73548baf63den,0x766a0abb3c77b2a8n,0x81c2c92e47edaee6n,0x92722c851482353bn,
    0xa2bfe8a14cf10364n,0xa81a664bbc423001n,0xc24b8b70d0f89791n,0xc76c51a30654be30n,0xd192e819d6ef5218n,0xd69906245565a910n,0xf40e35855771202an,0x106aa07032bbd1b8n,
    0x19a4c116b8d2d0c8n,0x1e376c085141ab53n,0x2748774cdf8eeb99n,0x34b0bcb5e19b48a8n,0x391c0cb3c5c95a63n,0x4ed8aa4ae3418acbn,0x5b9cca4f7763e373n,0x682e6ff3d6b2b8a3n,
    0x748f82ee5defb2fcn,0x78a5636f43172f60n,0x84c87814a1f0ab72n,0x8cc702081a6439ecn,0x90befffa23631e28n,0xa4506cebde82bde9n,0xbef9a3f7b2c67915n,0xc67178f2e372532bn,
    0xca273eceea26619cn,0xd186b8c721c0c207n,0xeada7dd6cde0eb1en,0xf57d4f7fee6ed178n,0x06f067aa72176fban,0x0a637dc5a2c898a6n,0x113f9804bef90daen,0x1b710b35131c471bn,
    0x28db77f523047d84n,0x32caab7b40c72493n,0x3c9ebe0a15c9bebcn,0x431d67c49c100d4cn,0x4cc5d4becb3e42b6n,0x597f299cfc657e2an,0x5fcb6fab3ad6faecn,0x6c44198c4a475817n];
  function sha512Core(input, H, outBytes) {
    const origLen = input.length;
    const padded = new Uint8Array(((origLen + 17 + 127) >> 7) << 7);
    padded.set(input); padded[origLen] = 0x80;
    const dv = new DataView(padded.buffer);
    dv.setBigUint64(padded.length - 8, BigInt(origLen) * 8n);
    const rotr = (x, n) => ((x >> BigInt(n)) | (x << BigInt(64 - n))) & M64;
    const w = new Array(80);
    const h = H.slice();
    for (let off = 0; off < padded.length; off += 128) {
      for (let i = 0; i < 16; i++) w[i] = dv.getBigUint64(off + i * 8);
      for (let i = 16; i < 80; i++) {
        const s0 = rotr(w[i - 15], 1) ^ rotr(w[i - 15], 8) ^ (w[i - 15] >> 7n);
        const s1 = rotr(w[i - 2], 19) ^ rotr(w[i - 2], 61) ^ (w[i - 2] >> 6n);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) & M64;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 80; i++) {
        const S1 = rotr(e, 14) ^ rotr(e, 18) ^ rotr(e, 41);
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + SHA512_K[i] + w[i]) & M64;
        const S0 = rotr(a, 28) ^ rotr(a, 34) ^ rotr(a, 39);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) & M64;
        hh = g; g = f; f = e; e = (d + t1) & M64; d = c; c = b; b = a; a = (t1 + t2) & M64;
      }
      h[0] = (h[0] + a) & M64; h[1] = (h[1] + b) & M64; h[2] = (h[2] + c) & M64; h[3] = (h[3] + d) & M64;
      h[4] = (h[4] + e) & M64; h[5] = (h[5] + f) & M64; h[6] = (h[6] + g) & M64; h[7] = (h[7] + hh) & M64;
    }
    const full = new Uint8Array(64), odv = new DataView(full.buffer);
    h.forEach((v, i) => odv.setBigUint64(i * 8, v));
    return full.subarray(0, outBytes);
  }
  const sha384HexSync = (b) => toHex(sha512Core(b,
    [0xcbbb9d5dc1059ed8n,0x629a292a367cd507n,0x9159015a3070dd17n,0x152fecd8f70e5939n,
     0x67332667ffc00b31n,0x8eb44a8768581511n,0xdb0c2e0d64f98fa7n,0x47b5481dbefa4fa4n], 48));
  const sha512HexSync = (b) => toHex(sha512Core(b,
    [0x6a09e667f3bcc908n,0xbb67ae8584caa73bn,0x3c6ef372fe94f82bn,0xa54ff53a5f1d36f1n,
     0x510e527fade682d1n,0x9b05688c2b3e6c1fn,0x1f83d9abfb41bd6bn,0x5be0cd19137e2179n], 64));

  /* ---------------- Keccak-f1600 (SHA3 / Keccak) ---------------- */
  const KECCAK_RC = [0x0000000000000001n,0x0000000000008082n,0x800000000000808an,0x8000000080008000n,
    0x000000000000808bn,0x0000000080000001n,0x8000000080008081n,0x8000000000008009n,
    0x000000000000008an,0x0000000000000088n,0x0000000080008009n,0x000000008000000an,
    0x000000008000808bn,0x800000000000008bn,0x8000000000008089n,0x8000000000008003n,
    0x8000000000008002n,0x8000000000000080n,0x000000000000800an,0x800000008000000an,
    0x8000000080008081n,0x8000000000008080n,0x0000000080000001n,0x8000000080008008n];
  const KECCAK_RHO = [0,1,62,28,27,36,44,6,55,20,3,10,43,25,39,41,45,15,21,8,18,2,61,56,14];
  function keccakF(st) {
    const rotl = (x, n) => n === 0 ? x : ((x << BigInt(n)) | (x >> BigInt(64 - n))) & M64;
    for (let round = 0; round < 24; round++) {
      const C = [], D = [];
      for (let x = 0; x < 5; x++) C[x] = st[x] ^ st[x + 5] ^ st[x + 10] ^ st[x + 15] ^ st[x + 20];
      for (let x = 0; x < 5; x++) D[x] = C[(x + 4) % 5] ^ rotl(C[(x + 1) % 5], 1);
      for (let i = 0; i < 25; i++) st[i] ^= D[i % 5];
      const B = new Array(25);
      for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++)
        B[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(st[x + 5 * y], KECCAK_RHO[x + 5 * y]);
      for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++)
        st[x + 5 * y] = B[x + 5 * y] ^ ((~B[((x + 1) % 5) + 5 * y]) & B[((x + 2) % 5) + 5 * y]);
      st[0] ^= KECCAK_RC[round];
      for (let i = 0; i < 25; i++) st[i] &= M64;
    }
  }
  function keccak(input, rate, suffix, outLen) {
    const st = new Array(25).fill(0n);
    const padded = new Uint8Array((Math.floor(input.length / rate) + 1) * rate);
    padded.set(input);
    padded[input.length] = suffix;
    padded[padded.length - 1] |= 0x80;
    for (let off = 0; off < padded.length; off += rate) {
      for (let i = 0; i < rate; i++)
        st[(i >> 3)] ^= BigInt(padded[off + i]) << BigInt((i & 7) * 8);
      keccakF(st);
    }
    const out = new Uint8Array(outLen);
    for (let i = 0; i < outLen; i++)
      out[i] = Number((st[i >> 3] >> BigInt((i & 7) * 8)) & 0xffn);
    return out;
  }
  const sha3_256Hex = (b) => toHex(keccak(b, 136, 0x06, 32));
  const sha3_512Hex = (b) => toHex(keccak(b, 72, 0x06, 64));
  const keccak256Hex = (b) => toHex(keccak(b, 136, 0x01, 32));

  /* ---------------- RIPEMD-160 ---------------- */
  function ripemd160Hex(input) {
    const origLen = input.length;
    const padded = new Uint8Array(((origLen + 9 + 63) >> 6) << 6);
    padded.set(input); padded[origLen] = 0x80;
    const dv = new DataView(padded.buffer);
    dv.setUint32(padded.length - 8, (origLen << 3) >>> 0, true);
    dv.setUint32(padded.length - 4, Math.floor(origLen / 536870912), true);
    const r1 = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,7,4,13,1,10,6,15,3,12,0,9,5,2,14,11,8,
      3,10,14,4,9,15,8,1,2,7,0,6,13,11,5,12,1,9,11,10,0,8,12,4,13,3,7,15,14,5,6,2,
      4,0,5,9,7,12,2,10,14,1,3,8,11,6,15,13];
    const r2 = [5,14,7,0,9,2,11,4,13,6,15,8,1,10,3,12,6,11,3,7,0,13,5,10,14,15,8,12,4,9,1,2,
      15,5,1,3,7,14,6,9,11,8,12,2,10,0,4,13,8,6,4,1,3,11,15,0,5,12,2,13,9,7,10,14,
      12,15,10,4,1,5,8,7,6,2,13,14,0,3,9,11];
    const s1 = [11,14,15,12,5,8,7,9,11,13,14,15,6,7,9,8,7,6,8,13,11,9,7,15,7,12,15,9,11,7,13,12,
      11,13,6,7,14,9,13,15,14,8,13,6,5,12,7,5,11,12,14,15,14,15,9,8,9,14,5,6,8,6,5,12,
      9,15,5,11,6,8,13,12,5,12,13,14,11,8,5,6];
    const s2 = [8,9,9,11,13,15,15,5,7,7,8,11,14,14,12,6,9,13,15,7,12,8,9,11,7,7,12,7,6,15,13,11,
      9,7,15,11,8,6,6,14,12,13,5,14,13,13,7,5,15,5,8,11,14,14,6,14,6,9,12,9,12,5,15,8,
      8,5,12,9,12,5,14,6,8,13,6,5,15,13,11,11];
    const K1 = [0x00000000, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xa953fd4e];
    const K2 = [0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0x7a6d76e9, 0x00000000];
    const f = (j, x, y, z) => j < 16 ? x ^ y ^ z
      : j < 32 ? (x & y) | (~x & z)
      : j < 48 ? (x | ~y) ^ z
      : j < 64 ? (x & z) | (y & ~z) : x ^ (y | ~z);
    const rol = (x, n) => (x << n) | (x >>> (32 - n));
    let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
    const X = new Uint32Array(16);
    for (let off = 0; off < padded.length; off += 64) {
      for (let i = 0; i < 16; i++) X[i] = dv.getUint32(off + i * 4, true);
      let [a1, b1, c1, d1, e1] = [h0, h1, h2, h3, h4];
      let [a2, b2, c2, d2, e2] = [h0, h1, h2, h3, h4];
      for (let j = 0; j < 80; j++) {
        let t = (rol((a1 + f(j, b1, c1, d1) + X[r1[j]] + K1[(j / 16) | 0]) >>> 0, s1[j]) + e1) >>> 0;
        a1 = e1; e1 = d1; d1 = rol(c1, 10); c1 = b1; b1 = t;
        t = (rol((a2 + f(79 - j, b2, c2, d2) + X[r2[j]] + K2[(j / 16) | 0]) >>> 0, s2[j]) + e2) >>> 0;
        a2 = e2; e2 = d2; d2 = rol(c2, 10); c2 = b2; b2 = t;
      }
      const t = (h1 + c1 + d2) >>> 0;
      h1 = (h2 + d1 + e2) >>> 0; h2 = (h3 + e1 + a2) >>> 0; h3 = (h4 + a1 + b2) >>> 0;
      h4 = (h0 + b1 + c2) >>> 0; h0 = t;
    }
    const out = new Uint8Array(20), odv = new DataView(out.buffer);
    [h0, h1, h2, h3, h4].forEach((v, i) => odv.setUint32(i * 4, v, true));
    return toHex(out);
  }

  /* ---------------- BLAKE2b ---------------- */
  function blake2bHex(input, outLen) {
    outLen = outLen || 64;
    const IV = [0x6a09e667f3bcc908n,0xbb67ae8584caa73bn,0x3c6ef372fe94f82bn,0xa54ff53a5f1d36f1n,
      0x510e527fade682d1n,0x9b05688c2b3e6c1fn,0x1f83d9abfb41bd6bn,0x5be0cd19137e2179n];
    const SIG = [[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],[14,10,4,8,9,15,13,6,1,12,0,2,11,7,5,3],
      [11,8,12,0,5,2,15,13,10,14,3,6,7,1,9,4],[7,9,3,1,13,12,11,14,2,6,5,10,4,0,15,8],
      [9,0,5,7,2,4,10,15,14,1,11,12,6,8,3,13],[2,12,6,10,0,11,8,3,4,13,7,5,15,14,1,9],
      [12,5,1,15,14,13,4,10,0,7,6,3,9,2,8,11],[13,11,7,14,12,1,3,9,5,0,15,4,8,6,2,10],
      [6,15,14,9,11,3,0,8,12,2,13,7,1,4,10,5],[10,2,8,4,7,6,1,5,15,11,9,14,3,12,13,0]];
    const rotr = (x, n) => ((x >> BigInt(n)) | (x << BigInt(64 - n))) & M64;
    const h = IV.slice();
    h[0] ^= 0x01010000n ^ BigInt(outLen);
    const compress = (block, count, last) => {
      const m = [], dv = new DataView(block.buffer, block.byteOffset, 128);
      for (let i = 0; i < 16; i++) m.push(dv.getBigUint64(i * 8, true));
      const v = h.concat(IV);
      v[12] ^= BigInt(count) & M64; v[13] ^= BigInt(Math.floor(count / 18446744073709551616));
      if (last) v[14] = ~v[14] & M64;
      const G = (a, b, c, d, x, y) => {
        v[a] = (v[a] + v[b] + x) & M64; v[d] = rotr(v[d] ^ v[a], 32);
        v[c] = (v[c] + v[d]) & M64; v[b] = rotr(v[b] ^ v[c], 24);
        v[a] = (v[a] + v[b] + y) & M64; v[d] = rotr(v[d] ^ v[a], 16);
        v[c] = (v[c] + v[d]) & M64; v[b] = rotr(v[b] ^ v[c], 63);
      };
      for (let r = 0; r < 12; r++) {
        const s = SIG[r % 10];
        G(0,4,8,12,m[s[0]],m[s[1]]); G(1,5,9,13,m[s[2]],m[s[3]]);
        G(2,6,10,14,m[s[4]],m[s[5]]); G(3,7,11,15,m[s[6]],m[s[7]]);
        G(0,5,10,15,m[s[8]],m[s[9]]); G(1,6,11,12,m[s[10]],m[s[11]]);
        G(2,7,8,13,m[s[12]],m[s[13]]); G(3,4,9,14,m[s[14]],m[s[15]]);
      }
      for (let i = 0; i < 8; i++) h[i] ^= v[i] ^ v[i + 8];
    };
    let off = 0;
    while (input.length - off > 128) { compress(input.subarray(off, off + 128), off + 128, false); off += 128; }
    const lastBlock = new Uint8Array(128);
    lastBlock.set(input.subarray(off));
    compress(lastBlock, input.length, true);
    const full = new Uint8Array(64), odv = new DataView(full.buffer);
    h.forEach((v, i) => odv.setBigUint64(i * 8, v, true));
    return toHex(full.subarray(0, outLen));
  }

  /* ---------------- CRC32 / Adler32 / Fletcher / xxHash ---------------- */
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function adler32(bytes) {
    let a = 1, b = 0;
    for (let i = 0; i < bytes.length; i++) { a = (a + bytes[i]) % 65521; b = (b + a) % 65521; }
    return ((b << 16) | a) >>> 0;
  }
  function fletcher16(bytes) {
    let a = 0, b = 0;
    for (let i = 0; i < bytes.length; i++) { a = (a + bytes[i]) % 255; b = (b + a) % 255; }
    return (b << 8) | a;
  }
  function xxh32(bytes, seed) {
    const P1 = 2654435761, P2 = 2246822519, P3 = 3266489917, P4 = 668265263, P5 = 374761393;
    const rol = (x, r) => (x << r) | (x >>> (32 - r));
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const len = bytes.length;
    let i = 0, h;
    if (len >= 16) {
      let v1 = (seed + P1 + P2) >>> 0, v2 = (seed + P2) >>> 0, v3 = seed >>> 0, v4 = (seed - P1) >>> 0;
      for (; i + 16 <= len; i += 16) {
        v1 = Math.imul(rol((v1 + Math.imul(dv.getUint32(i, true), P2)) >>> 0, 13), P1);
        v2 = Math.imul(rol((v2 + Math.imul(dv.getUint32(i + 4, true), P2)) >>> 0, 13), P1);
        v3 = Math.imul(rol((v3 + Math.imul(dv.getUint32(i + 8, true), P2)) >>> 0, 13), P1);
        v4 = Math.imul(rol((v4 + Math.imul(dv.getUint32(i + 12, true), P2)) >>> 0, 13), P1);
      }
      h = (rol(v1, 1) + rol(v2, 7) + rol(v3, 12) + rol(v4, 18)) >>> 0;
    } else h = (seed + P5) >>> 0;
    h = (h + len) >>> 0;
    for (; i + 4 <= len; i += 4) h = Math.imul(rol((h + Math.imul(dv.getUint32(i, true), P3)) >>> 0, 17), P4);
    for (; i < len; i++) h = Math.imul(rol((h + bytes[i] * P5) >>> 0, 11), P1);
    h ^= h >>> 15; h = Math.imul(h, P2); h ^= h >>> 13; h = Math.imul(h, P3); h ^= h >>> 16;
    return h >>> 0;
  }
  function xxh64(bytes, seed) {
    const P1 = 11400714785074694791n, P2 = 14029467366897019727n, P3 = 1609587929392839161n,
      P4 = 9650029242287828579n, P5 = 2870177450012600261n;
    const rol = (x, r) => ((x << BigInt(r)) | (x >> BigInt(64 - r))) & M64;
    const round = (acc, val) => (rol((acc + val * P2) & M64, 31) * P1) & M64;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const len = bytes.length;
    let i = 0, h;
    seed = BigInt(seed || 0);
    if (len >= 32) {
      let v1 = (seed + P1 + P2) & M64, v2 = (seed + P2) & M64, v3 = seed, v4 = (seed - P1) & M64;
      for (; i + 32 <= len; i += 32) {
        v1 = round(v1, dv.getBigUint64(i, true)); v2 = round(v2, dv.getBigUint64(i + 8, true));
        v3 = round(v3, dv.getBigUint64(i + 16, true)); v4 = round(v4, dv.getBigUint64(i + 24, true));
      }
      h = (rol(v1, 1) + rol(v2, 7) + rol(v3, 12) + rol(v4, 18)) & M64;
      [v1, v2, v3, v4].forEach((v) => { h ^= round(0n, v); h = (h * P1 + P4) & M64; });
    } else h = (seed + P5) & M64;
    h = (h + BigInt(len)) & M64;
    for (; i + 8 <= len; i += 8) {
      h ^= round(0n, dv.getBigUint64(i, true)); h = (rol(h, 27) * P1 + P4) & M64;
    }
    if (i + 4 <= len) { h ^= (BigInt(dv.getUint32(i, true)) * P1) & M64; h = (rol(h, 23) * P2 + P3) & M64; i += 4; }
    for (; i < len; i++) { h ^= (BigInt(bytes[i]) * P5) & M64; h = rol(h, 11) * P1 & M64; }
    h ^= h >> 33n; h = h * P2 & M64; h ^= h >> 29n; h = h * P3 & M64; h ^= h >> 32n;
    return h & M64;
  }

  /* ---------------- Blowfish / bcrypt ----------------
     P-array and S-boxes are the hex digits of pi (generated, embedded below). */
  const BLOWFISH_WORDS = '243F6A88 85A308D3 13198A2E 03707344 A4093822 299F31D0 082EFA98 EC4E6C89 452821E6 38D01377 BE5466CF 34E90C6C C0AC29B7 C97C50DD 3F84D5B5 B5470917 9216D5D9 8979FB1B D1310BA6 98DFB5AC 2FFD72DB D01ADFB7 B8E1AFED 6A267E96 BA7C9045 F12C7F99 24A19947 B3916CF7 0801F2E2 858EFC16 636920D8 71574E69 A458FEA3 F4933D7E 0D95748F 728EB658 718BCD58 82154AEE 7B54A41D C25A59B5 9C30D539 2AF26013 C5D1B023 286085F0 CA417918 B8DB38EF 8E79DCB0 603A180E 6C9E0E8B B01E8A3E D71577C1 BD314B27 78AF2FDA 55605C60 E65525F3 AA55AB94 57489862 63E81440 55CA396A 2AAB10B6 B4CC5C34 1141E8CE A15486AF 7C72E993 B3EE1411 636FBC2A 2BA9C55D 741831F6 CE5C3E16 9B87931E AFD6BA33 6C24CF5C 7A325381 28958677 3B8F4898 6B4BB9AF C4BFE81B 66282193 61D809CC FB21A991 487CAC60 5DEC8032 EF845D5D E98575B1 DC262302 EB651B88 23893E81 D396ACC5 0F6D6FF3 83F44239 2E0B4482 A4842004 69C8F04A 9E1F9B5E 21C66842 F6E96C9A 670C9C61 ABD388F0 6A51A0D2 D8542F68 960FA728 AB5133A3 6EEF0B6C 137A3BE4 BA3BF050 7EFB2A98 A1F1651D 39AF0176 66CA593E 82430E88 8CEE8619 456F9FB4 7D84A5C3 3B8B5EBE E06F75D8 85C12073 401A449F 56C16AA6 4ED3AA62 363F7706 1BFEDF72 429B023D 37D0D724 D00A1248 DB0FEAD3 49F1C09B 075372C9 80991B7B 25D479D8 F6E8DEF7 E3FE501A B6794C3B 976CE0BD 04C006BA C1A94FB6 409F60C4 5E5C9EC2 196A2463 68FB6FAF 3E6C53B5 1339B2EB 3B52EC6F 6DFC511F 9B30952C CC814544 AF5EBD09 BEE3D004 DE334AFD 660F2807 192E4BB3 C0CBA857 45C8740F D20B5F39 B9D3FBDB 5579C0BD 1A60320A D6A100C6 402C7279 679F25FE FB1FA3CC 8EA5E9F8 DB3222F8 3C7516DF FD616B15 2F501EC8 AD0552AB 323DB5FA FD238760 53317B48 3E00DF82 9E5C57BB CA6F8CA0 1A87562E DF1769DB D542A8F6 287EFFC3 AC6732C6 8C4F5573 695B27B0 BBCA58C8 E1FFA35D B8F011A0 10FA3D98 FD2183B8 4AFCB56C 2DD1D35B 9A53E479 B6F84565 D28E49BC 4BFB9790 E1DDF2DA A4CB7E33 62FB1341 CEE4C6E8 EF20CADA 36774C01 D07E9EFE 2BF11FB4 95DBDA4D AE909198 EAAD8E71 6B93D5A0 D08ED1D0 AFC725E0 8E3C5B2F 8E7594B7 8FF6E2FB F2122B64 8888B812 900DF01C 4FAD5EA0 688FC31C D1CFF191 B3A8C1AD 2F2F2218 BE0E1777 EA752DFE 8B021FA1 E5A0CC0F B56F74E8 18ACF3D6 CE89E299 B4A84FE0 FD13E0B7 7CC43B81 D2ADA8D9 165FA266 80957705 93CC7314 211A1477 E6AD2065 77B5FA86 C75442F5 FB9D35CF EBCDAF0C 7B3E89A0 D6411BD3 AE1E7E49 00250E2D 2071B35E 226800BB 57B8E0AF 2464369B F009B91E 5563911D 59DFA6AA 78C14389 D95A537F 207D5BA2 02E5B9C5 83260376 6295CFA9 11C81968 4E734A41 B3472DCA 7B14A94A 1B510052 9A532915 D60F573F BC9BC6E4 2B60A476 81E67400 08BA6FB5 571BE91F F296EC6B 2A0DD915 B6636521 E7B9F9B6 FF34052E C5855664 53B02D5D A99F8FA1 08BA4799 6E85076A 4B7A70E9 B5B32944 DB75092E C4192623 AD6EA6B0 49A7DF7D 9CEE60B8 8FEDB266 ECAA8C71 699A17FF 5664526C C2B19EE1 193602A5 75094C29 A0591340 E4183A3E 3F54989A 5B429D65 6B8FE4D6 99F73FD6 A1D29C07 EFE830F5 4D2D38E6 F0255DC1 4CDD2086 8470EB26 6382E9C6 021ECC5E 09686B3F 3EBAEFC9 3C971814 6B6A70A1 687F3584 52A0E286 B79C5305 AA500737 3E07841C 7FDEAE5C 8E7D44EC 5716F2B8 B03ADA37 F0500C0D F01C1F04 0200B3FF AE0CF51A 3CB574B2 25837A58 DC0921BD D19113F9 7CA92FF6 94324773 22F54701 3AE5E581 37C2DADC C8B57634 9AF3DDA7 A9446146 0FD0030E ECC8C73E A4751E41 E238CD99 3BEA0E2F 3280BBA1 183EB331 4E548B38 4F6DB908 6F420D03 F60A04BF 2CB81290 24977C79 5679B072 BCAF89AF DE9A771F D9930810 B38BAE12 DCCF3F2E 5512721F 2E6B7124 501ADDE6 9F84CD87 7A584718 7408DA17 BC9F9ABC E94B7D8C EC7AEC3A DB851DFA 63094366 C464C3D2 EF1C1847 3215D908 DD433B37 24C2BA16 12A14D43 2A65C451 50940002 133AE4DD 71DFF89E 10314E55 81AC77D6 5F11199B 043556F1 D7A3C76B 3C11183B 5924A509 F28FE6ED 97F1FBFA 9EBABF2C 1E153C6E 86E34570 EAE96FB1 860E5E0A 5A3E2AB3 771FE71C 4E3D06FA 2965DCB9 99E71D0F 803E89D6 5266C825 2E4CC978 9C10B36A C6150EBA 94E2EA78 A5FC3C53 1E0A2DF4 F2F74EA7 361D2B3D 1939260F 19C27960 5223A708 F71312B6 EBADFE6E EAC31F66 E3BC4595 A67BC883 B17F37D1 018CFF28 C332DDEF BE6C5AA5 65582185 68AB9802 EECEA50F DB2F953B 2AEF7DAD 5B6E2F84 1521B628 29076170 ECDD4775 619F1510 13CCA830 EB61BD96 0334FE1E AA0363CF B5735C90 4C70A239 D59E9E0B CBAADE14 EECC86BC 60622CA7 9CAB5CAB B2F3846E 648B1EAF 19BDF0CA A02369B9 655ABB50 40685A32 3C2AB4B3 319EE9D5 C021B8F7 9B540B19 875FA099 95F7997E 623D7DA8 F837889A 97E32D77 11ED935F 16681281 0E358829 C7E61FD6 96DEDFA1 7858BA99 57F584A5 1B227263 9B83C3FF 1AC24696 CDB30AEB 532E3054 8FD948E4 6DBC3128 58EBF2EF 34C6FFEA FE28ED61 EE7C3C73 5D4A14D9 E864B7E3 42105D14 203E13E0 45EEE2B6 A3AAABEA DB6C4F15 FACB4FD0 C742F442 EF6ABBB5 654F3B1D 41CD2105 D81E799E 86854DC7 E44B476A 3D816250 CF62A1F2 5B8D2646 FC8883A0 C1C7B6A3 7F1524C3 69CB7492 47848A0B 5692B285 095BBF00 AD19489D 1462B174 23820E00 58428D2A 0C55F5EA 1DADF43E 233F7061 3372F092 8D937E41 D65FECF1 6C223BDB 7CDE3759 CBEE7460 4085F2A7 CE77326E A6078084 19F8509E E8EFD855 61D99735 A969A7AA C50C06C2 5A04ABFC 800BCADC 9E447A2E C3453484 FDD56705 0E1E9EC9 DB73DBD3 105588CD 675FDA79 E3674340 C5C43465 713E38D8 3D28F89E F16DFF20 153E21E7 8FB03D4A E6E39F2B DB83ADF7 E93D5A68 948140F7 F64C261C 94692934 411520F7 7602D4F7 BCF46B2E D4A20068 D4082471 3320F46A 43B7D4B7 500061AF 1E39F62E 97244546 14214F74 BF8B8840 4D95FC1D 96B591AF 70F4DDD3 66A02F45 BFBC09EC 03BD9785 7FAC6DD0 31CB8504 96EB27B3 55FD3941 DA2547E6 ABCA0A9A 28507825 530429F4 0A2C86DA E9B66DFB 68DC1462 D7486900 680EC0A4 27A18DEE 4F3FFEA2 E887AD8C B58CE006 7AF4D6B6 AACE1E7C D3375FEC CE78A399 406B2A42 20FE9E35 D9F385B9 EE39D7AB 3B124E8B 1DC9FAF7 4B6D1856 26A36631 EAE397B2 3A6EFA74 DD5B4332 6841E7F7 CA7820FB FB0AF54E D8FEB397 454056AC BA489527 55533A3A 20838D87 FE6BA9B7 D096954B 55A867BC A1159A58 CCA92963 99E1DB33 A62A4A56 3F3125F9 5EF47E1C 9029317C FDF8E802 04272F70 80BB155C 05282CE3 95C11548 E4C66D22 48C1133F C70F86DC 07F9C9EE 41041F0F 404779A4 5D886E17 325F51EB D59BC0D1 F2BCC18F 41113564 257B7834 602A9C60 DFF8E8A3 1F636C1B 0E12B4C2 02E1329E AF664FD1 CAD18115 6B2395E0 333E92E1 3B240B62 EEBEB922 85B2A20E E6BA0D99 DE720C8C 2DA2F728 D0127845 95B794FD 647D0862 E7CCF5F0 5449A36F 877D48FA C39DFD27 F33E8D1E 0A476341 992EFF74 3A6F6EAB F4F8FD37 A812DC60 A1EBDDF8 991BE14C DB6E6B0D C67B5510 6D672C37 2765D43B DCD0E804 F1290DC7 CC00FFA3 B5390F92 690FED0B 667B9FFB CEDB7D9C A091CF0B D9155EA3 BB132F88 515BAD24 7B9479BF 763BD6EB 37392EB3 CC115979 8026E297 F42E312D 6842ADA7 C66A2B3B 12754CCC 782EF11C 6A124237 B79251E7 06A1BBE6 4BFB6350 1A6B1018 11CAEDFA 3D25BDD8 E2E1C3C9 44421659 0A121386 D90CEC6E D5ABEA2A 64AF674E DA86A85F BEBFE988 64E4C3FE 9DBC8057 F0F7C086 60787BF8 6003604D D1FD8346 F6381FB0 7745AE04 D736FCCC 83426B33 F01EAB71 B0804187 3C005E5F 77A057BE BDE8AE24 55464299 BF582E61 4E58F48F F2DDFDA2 F474EF38 8789BDC2 5366F9C3 C8B38E74 B475F255 46FCD9B9 7AEB2661 8B1DDF84 846A0E79 915F95E2 466E598E 20B45770 8CD55591 C902DE4C B90BACE1 BB8205D0 11A86248 7574A99E B77F19B6 E0A9DC09 662D09A1 C4324633 E85A1F02 09F0BE8C 4A99A025 1D6EFE10 1AB93D1D 0BA5A4DF A186F20F 2868F169 DCB7DA83 573906FE A1E2CE9B 4FCD7F52 50115E01 A70683FA A002B5C4 0DE6D027 9AF88C27 773F8641 C3604C06 61A806B5 F0177A28 C0F586E0 006058AA 30DC7D62 11E69ED7 2338EA63 53C2DD94 C2C21634 BBCBEE56 90BCB6DE EBFC7DA1 CE591D76 6F05E409 4B7C0188 39720A3D 7C927C24 86E3725F 724D9DB9 1AC15BB4 D39EB8FC ED545578 08FCA5B5 D83D7CD3 4DAD0FC4 1E50EF5E B161E6F8 A28514D9 6C51133C 6FD5C7E7 56E14EC4 362ABFCE DDC6C837 D79A3234 92638212 670EFA8E 406000E0 3A39CE37 D3FAF5CF ABC27737 5AC52D1B 5CB0679E 4FA33742 D3822740 99BC9BBE D5118E9D BF0F7315 D62D1C7E C700C47B B78C1B6B 21A19045 B26EB1BE 6A366EB4 5748AB2F BC946E79 C6A376D2 6549C2C8 530FF8EE 468DDE7D D5730A1D 4CD04DC6 2939BBDB A9BA4650 AC9526E8 BE5EE304 A1FAD5F0 6A2D519A 63EF8CE2 9A86EE22 C089C2B8 43242EF6 A51E03AA 9CF2D0A4 83C061BA 9BE96A4D 8FE51550 BA645BD6 2826A2F9 A73A3AE1 4BA99586 EF5562E9 C72FEFD3 F752F7DA 3F046F69 77FA0A59 80E4A915 87B08601 9B09E6AD 3B3EE593 E990FD5A 9E34D797 2CF0B7D9 022B8B51 96D5AC3A 017DA67D D1CF3ED6 7C7D2D28 1F9F25CF ADF2B89B 5AD6B472 5A88F54C E029AC71 E019A5E6 47B0ACFD ED93FA9B E8D3C48D 283B57CC F8D56629 79132E28 785F0191 ED756055 F7960E44 E3D35E8C 15056DD4 88F46DBA 03A16125 0564F0BD C3EB9E15 3C9057A2 97271AEC A93A072A 1B3F6D9B 1E6321F5 F59C66FB 26DCF319 7533D928 B155FDF5 03563482 8ABA3CBB 28517711 C20AD9F8 ABCC5167 CCAD925F 4DE81751 3830DC8E 379D5862 9320F991 EA7A90C2 FB3E7BCE 5121CE64 774FBE32 A8B6E37E C3293D46 48DE5369 6413E680 A2AE0810 DD6DB224 69852DFD 09072166 B39A460A 6445C0DD 586CDECF 1C20C8AE 5BBEF7DD 1B588D40 CCD2017F 6BB4E3BB DDA26A7E 3A59FF45 3E350A44 BCB4CDD5 72EACEA8 FA6484BB 8D6612AE BF3C6F47 D29BE463 542F5D9E AEC2771B F64E6370 740E0D8D E75B1357 F8721671 AF537D5D 4040CB08 4EB4E2CC 34D2466A 0115AF84 E1B00428 95983A1D 06B89FB4 CE6EA048 6F3F3B82 3520AB82 011A1D4B 277227F8 611560B1 E7933FDC BB3A792B 344525BD A08839E1 51CE794B 2F32C9B7 A01FBAC9 E01CC87E BCC7D1F6 CF0111C3 A1E8AAC7 1A908749 D44FBD9A D0DADECB D50ADA38 0339C32A C6913667 8DF9317C E0B12B4F F79E59B7 43F5BB3A F2D519FF 27D9459C BF97222C 15E6FC2A 0F91FC71 9B941525 FAE59361 CEB69CEB C2A86459 12BAA8D1 B6C1075E E3056A0C 10D25065 CB03A442 E0EC6E0E 1698DB3B 4C98A0BE 3278E964 9F1F9532 E0D392DF D3A0342B 8971F21E 1B0A7441 4BA3348C C5BE7120 C37632D8 DF359F8D 9B992F2E E60B6F47 0FE3F11D E54CDA54 1EDAD891 CE6279CF CD3E7E6F 1618B166 FD2C1D05 848FD2C5 F6FB2299 F523F357 A6327623 93A83531 56CCCD02 ACF08162 5A75EBB5 6E163697 88D273CC DE966292 81B949D0 4C50901B 71C65614 E6C6C7BD 327A140A 45E1D006 C3F27B9A C9AA53FD 62A80F00 BB25BFE2 35BDD2F6 71126905 B2040222 B6CBCF7C CD769C2B 53113EC0 1640E3D3 38ABBD60 2547ADF0 BA38209C F746CE76 77AFA1C5 20756060 85CBFE4E 8AE88DD8 7AAAF9B0 4CF9AA7E 1948C25C 02FB8A8C 01C36AE4 D6EBE1F9 90D4F869 A65CDEA0 3F09252D C208E69F B74E6132 CE77E25B 578FDFE3 3AC372E6'.split(' ').map((s) => parseInt(s, 16));
  function blowfishInit() {
    return { P: BLOWFISH_WORDS.slice(0, 18), S: BLOWFISH_WORDS.slice(18) };
  }
  function bfEnc(st, lr) {
    const F = (x) => (((st.S[(x >>> 24) & 0xff] + st.S[256 + ((x >>> 16) & 0xff)]) >>> 0) ^
      st.S[512 + ((x >>> 8) & 0xff)]) + st.S[768 + (x & 0xff)] >>> 0;
    let L = lr[0] >>> 0, R = lr[1] >>> 0;
    for (let i = 0; i < 16; i += 2) {
      L ^= st.P[i]; R ^= F(L);
      R ^= st.P[i + 1]; L ^= F(R);
    }
    lr[0] = (R ^ st.P[17]) >>> 0;
    lr[1] = (L ^ st.P[16]) >>> 0;
  }
  function bfExpand(st, data, key) {
    // data: salt bytes or null; key: password bytes (cycled)
    for (let i = 0; i < 18; i++) {
      let w = 0;
      for (let j = 0; j < 4; j++) w = ((w << 8) | key[(i * 4 + j) % key.length]) >>> 0;
      st.P[i] = (st.P[i] ^ w) >>> 0;
    }
    const lr = [0, 0];
    let di = 0;
    const nextWord = () => {
      let w = 0;
      for (let j = 0; j < 4; j++) w = ((w << 8) | data[di++ % data.length]) >>> 0;
      return w;
    };
    for (let i = 0; i < 18; i += 2) {
      if (data) { lr[0] ^= nextWord(); lr[1] ^= nextWord(); }
      bfEnc(st, lr); st.P[i] = lr[0]; st.P[i + 1] = lr[1];
    }
    for (let i = 0; i < 1024; i += 2) {
      if (data) { lr[0] ^= nextWord(); lr[1] ^= nextWord(); }
      bfEnc(st, lr); st.S[i] = lr[0]; st.S[i + 1] = lr[1];
    }
  }
  const BCRYPT_ALPHA = './ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  function bcryptB64(bytes, len) {
    let out = '', i = 0;
    while (i < len) {
      let c1 = bytes[i++];
      out += BCRYPT_ALPHA[(c1 >> 2) & 0x3f];
      c1 = (c1 & 0x03) << 4;
      if (i >= len) { out += BCRYPT_ALPHA[c1 & 0x3f]; break; }
      let c2 = bytes[i++];
      c1 |= (c2 >> 4) & 0x0f;
      out += BCRYPT_ALPHA[c1 & 0x3f];
      c1 = (c2 & 0x0f) << 2;
      if (i >= len) { out += BCRYPT_ALPHA[c1 & 0x3f]; break; }
      c2 = bytes[i++];
      c1 |= (c2 >> 6) & 0x03;
      out += BCRYPT_ALPHA[c1 & 0x3f];
      out += BCRYPT_ALPHA[c2 & 0x3f];
    }
    return out;
  }
  function bcryptUnB64(str, maxLen) {
    const rev = {};
    for (let i = 0; i < 64; i++) rev[BCRYPT_ALPHA[i]] = i;
    const out = [];
    let i = 0;
    while (i < str.length - 1 && out.length < maxLen) {
      const c1 = rev[str[i++]], c2 = rev[str[i++]];
      if (c1 == null || c2 == null) break;
      out.push(((c1 << 2) | ((c2 & 0x30) >> 4)) & 0xff);
      if (out.length >= maxLen || i >= str.length) break;
      const c3 = rev[str[i++]];
      if (c3 == null) break;
      out.push((((c2 & 0x0f) << 4) | ((c3 & 0x3c) >> 2)) & 0xff);
      if (out.length >= maxLen || i >= str.length) break;
      const c4 = rev[str[i++]];
      if (c4 == null) break;
      out.push((((c3 & 0x03) << 6) | c4) & 0xff);
    }
    return new Uint8Array(out);
  }
  async function bcryptHash(password, cost, salt, onProgress) {
    const st = blowfishInit();
    const key = utf8(password + '\0');
    bfExpand(st, salt, key);
    const rounds = Math.pow(2, cost);
    for (let i = 0; i < rounds; i++) {
      bfExpand(st, null, key);
      bfExpand(st, null, salt);
      if (onProgress && i % 8 === 7) {
        onProgress((i + 1) / rounds);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    const ctext = utf8('OrpheanBeholderScryDoubt');
    const words = [];
    for (let i = 0; i < 6; i++)
      words.push(((ctext[i * 4] << 24) | (ctext[i * 4 + 1] << 16) |
        (ctext[i * 4 + 2] << 8) | ctext[i * 4 + 3]) >>> 0);
    for (let n = 0; n < 64; n++)
      for (let i = 0; i < 6; i += 2) {
        const lr = [words[i], words[i + 1]];
        bfEnc(st, lr); words[i] = lr[0]; words[i + 1] = lr[1];
      }
    const out = new Uint8Array(24);
    words.forEach((w, i) => {
      out[i * 4] = w >>> 24; out[i * 4 + 1] = w >>> 16; out[i * 4 + 2] = w >>> 8; out[i * 4 + 3] = w;
    });
    return '$2b$' + String(cost).padStart(2, '0') + '$' +
      bcryptB64(salt, 16) + bcryptB64(out, 23);
  }

  /* ---------------- APR1 (Apache MD5-crypt) ---------------- */
  function apr1(password, salt) {
    const pw = utf8(password), sl = utf8(salt);
    const concat = (...arrs) => {
      const total = arrs.reduce((n, a) => n + a.length, 0);
      const out = new Uint8Array(total);
      let o = 0;
      arrs.forEach((a) => { out.set(a, o); o += a.length; });
      return out;
    };
    let ctx = md5Bytes(concat(pw, utf8('$apr1$'), sl));
    let alt = md5Bytes(concat(pw, sl, pw));
    const parts = [pw, utf8('$apr1$'), sl];
    for (let i = pw.length; i > 0; i -= 16) parts.push(alt.subarray(0, Math.min(16, i)));
    for (let i = pw.length; i > 0; i >>= 1) parts.push(i & 1 ? new Uint8Array([0]) : pw.subarray(0, 1));
    ctx = md5Bytes(concat(...parts));
    for (let i = 0; i < 1000; i++) {
      const p = [];
      p.push(i & 1 ? pw : ctx);
      if (i % 3) p.push(sl);
      if (i % 7) p.push(pw);
      p.push(i & 1 ? ctx : pw);
      ctx = md5Bytes(concat(...p));
    }
    const alpha = './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
    const enc3 = (a, b, c, n) => {
      let v = (a << 16) | (b << 8) | c, s = '';
      for (let i = 0; i < n; i++) { s += alpha[v & 0x3f]; v >>= 6; }
      return s;
    };
    const out = enc3(ctx[0], ctx[6], ctx[12], 4) + enc3(ctx[1], ctx[7], ctx[13], 4) +
      enc3(ctx[2], ctx[8], ctx[14], 4) + enc3(ctx[3], ctx[9], ctx[15], 4) +
      enc3(ctx[4], ctx[10], ctx[5], 4) + enc3(0, 0, ctx[11], 2);
    return '$apr1$' + salt + '$' + out;
  }

  /* ---------------- Base32 (RFC 4648) ---------------- */
  const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  function base32Encode(bytes, padding) {
    let out = '', bits = 0, val = 0;
    for (const b of bytes) {
      val = (val << 8) | b; bits += 8;
      while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; }
    }
    if (bits > 0) out += B32[(val << (5 - bits)) & 31];
    if (padding) while (out.length % 8) out += '=';
    return out;
  }
  function base32Decode(str) {
    const clean = str.toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '');
    const out = [];
    let bits = 0, val = 0;
    for (const ch of clean) {
      const idx = B32.indexOf(ch);
      if (idx < 0) throw new Error('包含非法 Base32 字符：' + ch);
      val = (val << 5) | idx; bits += 5;
      if (bits >= 8) { out.push((val >>> (bits - 8)) & 0xff); bits -= 8; }
    }
    return new Uint8Array(out);
  }

  /* ---------------- minimal ASN.1 DER (for X.509) ---------------- */
  function derParse(bytes, offset) {
    let i = offset || 0;
    const tag = bytes[i++];
    let len = bytes[i++];
    if (len & 0x80) {
      const n = len & 0x7f;
      len = 0;
      for (let j = 0; j < n; j++) len = (len << 8) | bytes[i++];
    }
    const node = { tag, start: offset || 0, headerLen: i - (offset || 0), len, valueStart: i, end: i + len, children: null };
    const constructed = (tag & 0x20) !== 0;
    if (constructed) {
      node.children = [];
      let p = i;
      while (p < node.end) {
        const child = derParse(bytes, p);
        node.children.push(child);
        p = child.end;
      }
    }
    return node;
  }
  function oidStr(bytes, node) {
    const v = bytes.subarray(node.valueStart, node.end);
    const parts = [Math.floor(v[0] / 40), v[0] % 40];
    let cur = 0;
    for (let i = 1; i < v.length; i++) {
      cur = cur * 128 + (v[i] & 0x7f);
      if (!(v[i] & 0x80)) { parts.push(cur); cur = 0; }
    }
    return parts.join('.');
  }
  const OID_NAMES = {
    '2.5.4.3': 'CN', '2.5.4.6': 'C', '2.5.4.7': 'L', '2.5.4.8': 'ST', '2.5.4.10': 'O',
    '2.5.4.11': 'OU', '2.5.4.5': 'serialNumber', '1.2.840.113549.1.9.1': 'emailAddress',
    '1.2.840.113549.1.1.1': 'RSA', '1.2.840.10045.2.1': 'EC', '1.3.101.112': 'Ed25519',
    '1.2.840.113549.1.1.11': 'SHA256withRSA', '1.2.840.113549.1.1.12': 'SHA384withRSA',
    '1.2.840.113549.1.1.13': 'SHA512withRSA', '1.2.840.113549.1.1.5': 'SHA1withRSA',
    '1.2.840.10045.4.3.2': 'ECDSA-SHA256', '1.2.840.10045.4.3.3': 'ECDSA-SHA384',
    '2.5.29.17': 'SAN', '2.5.29.19': 'basicConstraints', '2.5.29.15': 'keyUsage',
    '2.5.29.37': 'extKeyUsage', '2.5.29.14': 'subjectKeyId', '2.5.29.35': 'authorityKeyId',
    '1.3.6.1.5.5.7.1.1': 'authorityInfoAccess', '2.5.29.31': 'CRLDistributionPoints',
    '2.5.29.32': 'certificatePolicies', '1.3.6.1.4.1.11129.2.4.2': 'SCT',
  };
  function derString(bytes, node) {
    const v = bytes.subarray(node.valueStart, node.end);
    if (node.tag === 0x1e) { // BMPString UTF-16BE
      let s = '';
      for (let i = 0; i + 1 < v.length; i += 2) s += String.fromCharCode((v[i] << 8) | v[i + 1]);
      return s;
    }
    return dec.decode(v);
  }
  function derTime(bytes, node) {
    const s = dec.decode(bytes.subarray(node.valueStart, node.end));
    let m;
    if (node.tag === 0x17 && (m = s.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?Z?$/))) {
      const year = Number(m[1]) < 50 ? 2000 + Number(m[1]) : 1900 + Number(m[1]);
      return new Date(Date.UTC(year, m[2] - 1, m[3], m[4], m[5], m[6] || 0));
    }
    if ((m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?Z?$/)))
      return new Date(Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6] || 0));
    return null;
  }
  function parseName(bytes, node) {
    const parts = [];
    (node.children || []).forEach((rdn) => (rdn.children || []).forEach((atv) => {
      if (atv.children && atv.children.length === 2) {
        const oid = oidStr(bytes, atv.children[0]);
        parts.push((OID_NAMES[oid] || oid) + '=' + derString(bytes, atv.children[1]));
      }
    }));
    return parts.join(', ');
  }
  function parseX509(bytes) {
    const root = derParse(bytes, 0);
    if (!root.children || root.children.length < 3) throw new Error('不是有效的 X.509 证书结构');
    const tbs = root.children[0];
    const kids = tbs.children.slice();
    let version = 1;
    if (kids[0].tag === 0xa0) {
      version = bytes[kids[0].children[0].valueStart] + 1;
      kids.shift();
    }
    const serial = toHex(bytes.subarray(kids[0].valueStart, kids[0].end)).replace(/^00/, '');
    const sigAlgNode = kids[1].children[0];
    const sigAlg = OID_NAMES[oidStr(bytes, sigAlgNode)] || oidStr(bytes, sigAlgNode);
    const issuer = parseName(bytes, kids[2]);
    const notBefore = derTime(bytes, kids[3].children[0]);
    const notAfter = derTime(bytes, kids[3].children[1]);
    const subject = parseName(bytes, kids[4]);
    const spkiAlgNode = kids[5].children[0].children[0];
    const spkiAlg = OID_NAMES[oidStr(bytes, spkiAlgNode)] || oidStr(bytes, spkiAlgNode);
    let san = [], extensions = [];
    kids.slice(6).forEach((node) => {
      if (node.tag === 0xa3 && node.children && node.children[0]) {
        (node.children[0].children || []).forEach((ext) => {
          const oid = oidStr(bytes, ext.children[0]);
          extensions.push(OID_NAMES[oid] || oid);
          if (oid === '2.5.29.17') {
            const valNode = ext.children[ext.children.length - 1];
            const seq = derParse(bytes, valNode.valueStart);
            (seq.children || []).forEach((gn) => {
              const v = dec.decode(bytes.subarray(gn.valueStart, gn.end));
              if (gn.tag === 0x82) san.push(v);
              else if (gn.tag === 0x87) san.push(Array.from(bytes.subarray(gn.valueStart, gn.end)).join('.'));
              else if (gn.tag === 0x81) san.push(v);
            });
          }
        });
      }
    });
    return { version, serial, sigAlg, issuer, subject, notBefore, notAfter, spkiAlg, san, extensions };
  }

  /* ---------------- shared UI helpers ---------------- */
  function hashRows(T, rows) {
    const wrap = T.h('div', { class: 'stack' });
    rows.forEach(([name, value]) => {
      const val = T.h('span', { text: value });
      val.style.wordBreak = 'break-all';
      val.style.fontFamily = 'var(--font-mono)';
      val.style.fontSize = '13px';
      wrap.appendChild(T.h('div', { class: 'row wrap' }, [
        T.h('span', { class: 'chip', text: name }), val, T.copyBtn(() => value, '复制'),
      ]));
    });
    return wrap;
  }
  function textOrFile(T, root, onBytes, accept) {
    const ta = T.textarea('输入文本，或在下方选择文件…', 6);
    const fileInfo = T.h('span', { class: 'hint' });
    let fileBytes = null;
    const run = () => onBytes(fileBytes || utf8(ta.value), fileBytes ? 'file' : 'text');
    T.onInput([ta], () => { fileBytes = null; fileInfo.textContent = ''; run(); });
    const drop = T.fileDrop(accept || '', false, async (files) => {
      fileBytes = new Uint8Array(await files[0].arrayBuffer());
      fileInfo.textContent = files[0].name + ' · ' + T.fmtBytes(files[0].size);
      run();
    });
    root.appendChild(T.h('div', { class: 'stack' }, [ta, drop, fileInfo]));
    return { ta, run, getBytes: () => fileBytes || utf8(ta.value) };
  }

  /* ================= passstrength ================= */
  window.BOX_TOOLS.passstrength = function (root, T) {
    const pw = T.input('text', '输入要检测的密码（只在本机计算）', 'correct horse battery staple');
    const show = T.checkbox('显示密码', true);
    const out = T.h('div', { class: 'stack' });
    const COMMON = ['123456','password','12345678','qwerty','abc123','111111','123123','admin','letmein','welcome','monkey','dragon','iloveyou','sunshine','princess','football','baseball','superman','trustno1','123456789','1234567','12345','1234567890','password1','qwerty123','1q2w3e','zxcvbnm','654321','555555','7777777','888888','666666','123321','112233','121212','123qwe','qazwsx','abcd1234','1qaz2wsx','woaini','5201314','a123456','123456a','q123456','11111111','000000','1234','123456789a'];
    function fmtTime(sec) {
      if (!isFinite(sec)) return '宇宙年龄量级';
      if (sec < 1) return '瞬间';
      const units = [[31557600 * 100, '百年'], [31557600, '年'], [86400, '天'], [3600, '小时'], [60, '分钟'], [1, '秒']];
      for (const [u, name] of units) if (sec >= u) {
        const v = sec / u;
        return (v >= 1000 ? v.toExponential(1) : v.toFixed(v < 10 ? 1 : 0)) + ' ' + name;
      }
      return sec.toFixed(2) + ' 秒';
    }
    function run() {
      const s = pw.value;
      pw.type = show.box.checked ? 'text' : 'password';
      out.innerHTML = '';
      if (!s) { out.appendChild(T.h('p', { class: 'hint', text: '输入密码后实时评估。' })); return; }
      let pool = 0;
      const has = {
        lower: /[a-z]/.test(s), upper: /[A-Z]/.test(s), digit: /\d/.test(s),
        symbol: /[^A-Za-z0-9\s]/.test(s), space: /\s/.test(s),
        cjk: /[\u4e00-\u9fff]/.test(s),
      };
      if (has.lower) pool += 26;
      if (has.upper) pool += 26;
      if (has.digit) pool += 10;
      if (has.symbol) pool += 33;
      if (has.space) pool += 1;
      if (has.cjk) pool += 3000;
      let entropy = s.length * Math.log2(Math.max(pool, 2));
      const issues = [], tips = [];
      const lower = s.toLowerCase();
      if (COMMON.includes(lower)) { issues.push('这是最常见弱密码之一，字典攻击秒破'); entropy = Math.min(entropy, 10); }
      if (/(.)\1{2,}/.test(s)) { issues.push('有连续重复字符（如 aaa）'); entropy *= 0.85; }
      if (/(012|123|234|345|456|567|678|789|abc|bcd|cde|qwe|wer|asd|zxc)/i.test(s)) { issues.push('包含键盘/数字顺序片段'); entropy *= 0.85; }
      if (/^(19|20)\d{6}$/.test(s) || /^\d{6,8}$/.test(s) && /(19|20)\d{2}/.test(s)) issues.push('像生日/日期，容易被猜到');
      if (s.length < 8) { issues.push('长度不足 8 位'); tips.push('至少 12 位，长比复杂更重要'); }
      else if (s.length < 12) tips.push('加长到 12–16 位，或用一句口令短语');
      const kinds = Object.values(has).filter(Boolean).length;
      if (kinds <= 1) { issues.push('只用了一种字符'); tips.push('混合大小写、数字与符号'); }
      if (/^[a-z]+$/.test(s) && s.length < 16) tips.push('纯小写短密码熵很低，考虑口令短语');
      if (!issues.length) tips.push('保持这个强度，不同网站不要复用同一密码');
      tips.push('开启双因素认证（2FA）比继续加长更有效');
      const level = entropy < 28 ? ['极弱', '#B3261E'] : entropy < 45 ? ['弱', '#D97706']
        : entropy < 65 ? ['中等', '#936000'] : entropy < 90 ? ['强', '#1C6B30'] : ['极强', '#14532D'];
      const guesses = Math.pow(2, entropy - 1);
      const bar = T.h('div', { class: 'progress' }, T.h('i'));
      bar.firstChild.style.width = Math.min(100, entropy / 1.2) + '%';
      bar.firstChild.style.background = level[1];
      out.appendChild(T.statGrid([
        [level[0], '强度评级'], [entropy.toFixed(1) + ' bit', '估算熵'],
        [s.length + ' 位', '长度'], [pool, '字符池大小'],
      ]));
      out.appendChild(bar);
      out.appendChild(T.kvTable([
        ['在线攻击（100 次/秒）', fmtTime(guesses / 100)],
        ['离线慢哈希（1 万次/秒）', fmtTime(guesses / 1e4)],
        ['离线快哈希 GPU（100 亿次/秒）', fmtTime(guesses / 1e10)],
        ['字符构成', Object.entries(has).filter(([, v]) => v).map(([k]) =>
          ({ lower: '小写', upper: '大写', digit: '数字', symbol: '符号', space: '空格', cjk: '中文' })[k]).join('、') || '无'],
      ]));
      if (issues.length) out.appendChild(T.h('div', { class: 'error', text: '弱点：' + issues.join('；') }));
      out.appendChild(T.h('p', { class: 'hint', text: '改进建议：' + tips.join('；') + '。破解时间为粗略估算，实际取决于攻击方式与哈希算法。' }));
    }
    root.appendChild(T.h('div', { class: 'stack' }, [T.field('密码', pw), show, out]));
    T.onInput([pw, show], run);
    run();
  };

  /* ================= serial ================= */
  window.BOX_TOOLS.serial = function (root, T) {
    const tpl = T.input('text', '模板，X 为随机位', 'XXXX-XXXX-XXXX-XXXX');
    const charset = T.select([
      ['alnum', '大写字母+数字'], ['alnumAll', '大小写字母+数字'], ['upper', '大写字母'],
      ['digits', '纯数字'], ['hex', '十六进制'], ['friendly', '易读（去易混淆）'], ['custom', '自定义字符集'],
    ], 'friendly');
    const custom = T.input('text', '自定义字符集', 'ABCDEFGHJKMNPQRSTUVWXYZ23456789');
    const count = T.input('number', '数量', '10');
    const unique = T.checkbox('不重复', true);
    const out = T.textarea('生成的序列号…', 10);
    out.readOnly = true;
    const err = T.errorBox();
    const SETS = {
      alnum: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
      alnumAll: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
      upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789',
      hex: '0123456789ABCDEF', friendly: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
    };
    function gen() {
      err.clear();
      try {
        const set = charset.value === 'custom' ? custom.value : SETS[charset.value];
        if (!set) throw new Error('字符集为空');
        const n = Math.max(1, Math.min(10000, Number(count.value) || 10));
        const template = tpl.value || 'XXXX-XXXX';
        if (!template.includes('X')) throw new Error('模板里至少要有一个 X 作为随机位');
        const seen = new Set(), lines = [];
        let guard = 0;
        while (lines.length < n && guard++ < n * 100) {
          const rnd = randBytes(template.length);
          let ri = 0;
          const s = template.replace(/X/g, () => {
            // rejection sampling for unbiased pick
            let b = rnd[ri++ % rnd.length];
            const limit = 256 - (256 % set.length);
            while (b >= limit) b = randBytes(1)[0];
            return set[b % set.length];
          });
          if (unique.box.checked && seen.has(s)) continue;
          seen.add(s); lines.push(s);
        }
        out.value = lines.join('\n');
      } catch (e) { err.show(e.message); }
    }
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'tool-grid' }, [
        T.field('格式模板（X = 随机位，其余原样保留）', tpl),
        T.field('字符集', charset),
        T.field('自定义字符集', custom),
        T.field('生成数量（1–10000）', count),
      ]),
      T.h('div', { class: 'row wrap' }, [
        unique,
        T.btn('生成', 'btn-primary btn-sm', gen),
        T.copyBtn(() => out.value, '复制全部'),
        T.btn('下载 .txt', 'btn-ghost btn-sm', () => out.value && T.download('serials.txt', out.value)),
      ]),
      out, err.el,
    ]));
    gen();
  };

  /* ================= hmac ================= */
  window.BOX_TOOLS.hmac = function (root, T) {
    const key = T.input('text', '密钥', 'my-secret-key');
    const keyFmt = T.seg([['text', '文本密钥'], ['hex', 'Hex 密钥'], ['b64', 'Base64 密钥']], 'text', () => run());
    const msg = T.textarea('消息内容…', 5);
    msg.value = 'The quick brown fox jumps over the lazy dog';
    const out = T.h('div', { class: 'stack' });
    const err = T.errorBox();
    async function run() {
      err.clear();
      try {
        let keyBytes;
        if (keyFmt.get() === 'hex') keyBytes = fromHex(key.value);
        else if (keyFmt.get() === 'b64') keyBytes = fromB64(key.value);
        else keyBytes = utf8(key.value);
        const rows = [];
        for (const alg of ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']) {
          const k = await crypto.subtle.importKey('raw', keyBytes,
            { name: 'HMAC', hash: alg }, false, ['sign']);
          const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, utf8(msg.value)));
          rows.push(['HMAC-' + alg, toHex(sig)]);
          rows.push(['HMAC-' + alg + ' (Base64)', toB64(sig)]);
        }
        out.innerHTML = '';
        out.appendChild(hashRows(T, rows));
      } catch (e) { err.show('计算失败：' + e.message); }
    }
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.field('密钥', key), keyFmt, T.field('消息', msg), out, err.el,
    ]));
    T.onInput([key, msg], run);
    run();
  };

  /* ================= base32 ================= */
  window.BOX_TOOLS.base32 = function (root, T) {
    const mode = T.seg([['enc', '编码'], ['dec', '解码']], 'enc', () => io.run());
    const pad = T.checkbox('保留填充符 =', true);
    const io = T.ioTool(root, {
      placeholder: '输入文本…', inLabel: '输入', outLabel: '输出',
      example: 'Hello, Base32!', prefillExample: true, watch: [pad],
      actions: [mode],
      transform: (s) => {
        if (!s) return '';
        return mode.get() === 'enc'
          ? base32Encode(utf8(s), pad.box.checked)
          : dec.decode(base32Decode(s));
      },
    });
    root.insertBefore(pad, root.children[1]);
  };

  /* ================= md5 ================= */
  window.BOX_TOOLS.md5 = function (root, T) {
    const upper = T.checkbox('大写输出', false);
    const out = T.h('div', { class: 'stack' });
    const src = textOrFile(T, root, (bytes) => {
      const hex = md5Hex(bytes);
      out.innerHTML = '';
      out.appendChild(hashRows(T, [['MD5', upper.box.checked ? hex.toUpperCase() : hex]]));
      out.appendChild(T.h('p', { class: 'hint', text: 'MD5 已被攻破，只适合做完整性粗校验，不要用于密码存储或签名。' }));
    });
    src.ta.value = 'hello';
    root.insertBefore(upper, root.children[1]);
    root.appendChild(out);
    T.onInput([upper], src.run);
    src.run();
  };

  /* ================= cipher ================= */
  window.BOX_TOOLS.cipher = function (root, T) {
    const kind = T.select([
      ['caesar', '凯撒密码'], ['rot13', 'ROT13'], ['atbash', 'Atbash'],
      ['vigenere', '维吉尼亚'], ['rail', '栅栏密码'], ['morse', '摩斯电码'],
    ], 'caesar');
    const dir = T.seg([['enc', '加密'], ['dec', '解密']], 'enc', () => io.run());
    const shift = T.input('number', '移位（凯撒）', '3');
    const key = T.input('text', '密钥（维吉尼亚，英文字母）', 'KEY');
    const rails = T.input('number', '栏数（栅栏）', '3');
    const MORSE = { A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',M:'--',N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',Y:'-.--',Z:'--..',1:'.----',2:'..---',3:'...--',4:'....-',5:'.....',6:'-....',7:'--...',8:'---..',9:'----.',0:'-----','.':'.-.-.-',',':'--..--','?':'..--..',"'":'.----.','!':'-.-.--','/':'-..-.','(':'-.--.',')':'-.--.-',':':'---...',';':'-.-.-.','=':'-...-','+':'.-.-.','-':'-....-','"':'.-..-.','@':'.--.-.' };
    const MORSE_REV = {};
    Object.entries(MORSE).forEach(([k, v]) => { MORSE_REV[v] = k; });
    const shiftChar = (ch, n) => {
      if (ch >= 'A' && ch <= 'Z') return String.fromCharCode((ch.charCodeAt(0) - 65 + n % 26 + 26) % 26 + 65);
      if (ch >= 'a' && ch <= 'z') return String.fromCharCode((ch.charCodeAt(0) - 97 + n % 26 + 26) % 26 + 97);
      return ch;
    };
    function transform(s) {
      const d = dir.get() === 'enc' ? 1 : -1;
      switch (kind.value) {
        case 'caesar': return Array.from(s, (c) => shiftChar(c, d * (Number(shift.value) || 0))).join('');
        case 'rot13': return Array.from(s, (c) => shiftChar(c, 13)).join('');
        case 'atbash': return Array.from(s, (c) =>
          c >= 'A' && c <= 'Z' ? String.fromCharCode(155 - c.charCodeAt(0))
          : c >= 'a' && c <= 'z' ? String.fromCharCode(219 - c.charCodeAt(0)) : c).join('');
        case 'vigenere': {
          const k = key.value.toUpperCase().replace(/[^A-Z]/g, '');
          if (!k) throw new Error('维吉尼亚密钥需要英文字母');
          let ki = 0;
          return Array.from(s, (c) => {
            if (!/[A-Za-z]/.test(c)) return c;
            return shiftChar(c, d * (k.charCodeAt(ki++ % k.length) - 65));
          }).join('');
        }
        case 'rail': {
          const n = Math.max(2, Math.min(20, Number(rails.value) || 3));
          const chars = Array.from(s);
          if (dir.get() === 'enc') {
            const rows = Array.from({ length: n }, () => []);
            let r = 0, step = 1;
            chars.forEach((c) => { rows[r].push(c); if (r === 0) step = 1; if (r === n - 1) step = -1; r += step; });
            return rows.map((row) => row.join('')).join('');
          }
          const pattern = [];
          let r = 0, step = 1;
          for (let i = 0; i < chars.length; i++) { pattern.push(r); if (r === 0) step = 1; if (r === n - 1) step = -1; r += step; }
          const counts = new Array(n).fill(0);
          pattern.forEach((p) => counts[p]++);
          const rows = [];
          let pos = 0;
          counts.forEach((c) => { rows.push(chars.slice(pos, pos + c)); pos += c; });
          const idx = new Array(n).fill(0);
          return pattern.map((p) => rows[p][idx[p]++]).join('');
        }
        case 'morse': {
          if (dir.get() === 'enc')
            return s.toUpperCase().split(/\s+/).filter(Boolean)
              .map((word) => Array.from(word, (c) => MORSE[c] || '�').join(' ')).join(' / ');
          return s.trim().split(/\s*\/\s*/).map((word) =>
            word.split(/\s+/).filter(Boolean).map((code) => MORSE_REV[code] || '�').join('')).join(' ');
        }
      }
      return s;
    }
    const io = T.ioTool(root, {
      placeholder: '输入要加密/解密的文本…', example: 'Hello, World!', prefillExample: true,
      watch: [kind, shift, key, rails],
      actions: [kind, dir],
      transform,
    });
    const params = T.h('div', { class: 'tool-grid' }, [
      T.field('凯撒移位', shift), T.field('维吉尼亚密钥', key), T.field('栅栏栏数', rails),
    ]);
    root.insertBefore(params, root.children[1]);
    io.run();
  };

  /* ================= filehash ================= */
  window.BOX_TOOLS.filehash = function (root, T) {
    const expected = T.input('text', '粘贴期望的哈希值自动比对（可选）');
    const out = T.h('div', { class: 'stack' });
    const MAGIC = [
      ['89504e47', 'PNG 图片', ['png']], ['ffd8ffe', 'JPEG 图片', ['jpg', 'jpeg']],
      ['47494638', 'GIF 图片', ['gif']], ['25504446', 'PDF 文档', ['pdf']],
      ['504b0304', 'ZIP 压缩包', ['zip', 'jar', 'apk', 'docx', 'xlsx', 'pptx', 'epub']],
      ['1f8b', 'GZIP 压缩', ['gz', 'gzip', 'tgz']], ['377abcaf271c', '7z 压缩包', ['7z']],
      ['526172211a07', 'RAR 压缩包', ['rar']], ['7f454c46', 'ELF 可执行文件', ['elf', 'so', 'bin']],
      ['4d5a', 'Windows PE 可执行文件', ['exe', 'dll']], ['494433', 'MP3 音频', ['mp3']],
      ['fffb', 'MP3 音频', ['mp3']], ['664c6143', 'FLAC 音频', ['flac']],
      ['52494646', 'RIFF 容器（WAV/WebP/AVI）', ['wav', 'webp', 'avi']],
      ['0000001866747970', 'MP4 视频', ['mp4', 'm4v']], ['0000002066747970', 'MP4 视频', ['mp4', 'm4v']],
      ['1a45dfa3', 'Matroska/WebM 视频', ['mkv', 'webm']],
      ['d0cf11e0', 'OLE 复合文档（旧版 Office）', ['doc', 'xls', 'ppt']],
      ['53514c697465', 'SQLite 数据库', ['db', 'sqlite', 'sqlite3']],
    ];
    let lastHashes = {};
    async function handle(files) {
      const file = files[0];
      const bytes = new Uint8Array(await file.arrayBuffer());
      const [sha1, sha256, sha512] = await Promise.all([
        subtleHex('SHA-1', bytes), subtleHex('SHA-256', bytes), subtleHex('SHA-512', bytes)]);
      lastHashes = { MD5: md5Hex(bytes), 'SHA-1': sha1, 'SHA-256': sha256, 'SHA-512': sha512 };
      const headHex = toHex(bytes.subarray(0, 16));
      const magic = MAGIC.find(([sig]) => headHex.startsWith(sig));
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const extOk = magic ? magic[2].includes(ext) : null;
      const preview = [];
      for (let i = 0; i < Math.min(256, bytes.length); i += 16) {
        const slice = bytes.subarray(i, i + 16);
        preview.push(i.toString(16).padStart(8, '0') + '  ' +
          Array.from(slice, (b) => b.toString(16).padStart(2, '0')).join(' ').padEnd(47) + '  ' +
          Array.from(slice, (b) => b >= 32 && b < 127 ? String.fromCharCode(b) : '.').join(''));
      }
      out.innerHTML = '';
      out.appendChild(T.kvTable([
        ['文件名', file.name], ['大小', T.fmtBytes(file.size) + '（' + file.size + ' 字节）'],
        ['文件头识别', magic ? magic[1] : '未知类型'],
        ['扩展名一致性', extOk === null ? '无法判断' : extOk ? '一致' : '不一致：扩展名 .' + ext + ' 与真实类型不符'],
      ]));
      out.appendChild(hashRows(T, Object.entries(lastHashes)));
      const verdict = T.h('div');
      out.appendChild(verdict);
      const check = () => {
        const want = expected.value.trim().toLowerCase();
        if (!want) { verdict.innerHTML = ''; return; }
        const hit = Object.entries(lastHashes).find(([, v]) => v === want);
        verdict.innerHTML = '';
        verdict.appendChild(T.h('div', {
          class: hit ? 'result' : 'error',
          text: hit ? '✓ 校验通过：与 ' + hit[0] + ' 一致' : '✗ 校验不通过：与所有已算哈希都不一致',
        }));
      };
      expected.oninput = check;
      check();
      const pre = T.h('pre', { class: 'result', text: preview.join('\n') });
      pre.style.overflowX = 'auto';
      out.appendChild(T.h('div', { class: 'stack' }, [
        T.h('span', { class: 'field-label', text: '十六进制预览（前 256 字节）' }), pre,
      ]));
    }
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.fileDrop('', false, handle, '选择文件计算哈希并做文件头体检'),
      T.field('期望哈希值', expected), out,
    ]));
  };

  /* ================= crc32 ================= */
  window.BOX_TOOLS.crc32 = function (root, T) {
    const out = T.h('div', { class: 'stack' });
    const src = textOrFile(T, root, (bytes) => {
      const c = crc32(bytes), a = adler32(bytes), f = fletcher16(bytes);
      out.innerHTML = '';
      out.appendChild(hashRows(T, [
        ['CRC32', c.toString(16).padStart(8, '0')],
        ['CRC32（十进制）', String(c)],
        ['Adler-32', a.toString(16).padStart(8, '0')],
        ['Fletcher-16', f.toString(16).padStart(4, '0')],
      ]));
    });
    src.ta.value = '123456789';
    root.appendChild(out);
    src.run();
  };

  /* ================= xor ================= */
  window.BOX_TOOLS.xor = function (root, T) {
    const key = T.input('text', '密钥', 'key');
    const fmt = T.seg([['hex', 'Hex'], ['b64', 'Base64'], ['text', '文本']], 'hex', () => io.run());
    const dir = T.seg([['enc', '加密'], ['dec', '解密']], 'enc', () => io.run());
    const io = T.ioTool(root, {
      placeholder: '输入文本（解密时按所选格式粘贴密文）…',
      example: 'Hello, XOR!', prefillExample: true, watch: [key],
      actions: [dir, fmt],
      transform: (s) => {
        if (!s) return '';
        const kb = utf8(key.value);
        if (!kb.length) throw new Error('密钥不能为空');
        let data;
        if (dir.get() === 'enc') data = utf8(s);
        else if (fmt.get() === 'hex') data = fromHex(s);
        else if (fmt.get() === 'b64') { try { data = fromB64(s); } catch (e) { throw new Error('Base64 格式不正确'); } }
        else data = utf8(s);
        const outBytes = data.map((b, i) => b ^ kb[i % kb.length]);
        if (dir.get() === 'dec') return dec.decode(outBytes);
        return fmt.get() === 'hex' ? toHex(outBytes)
          : fmt.get() === 'b64' ? toB64(outBytes) : dec.decode(outBytes);
      },
    });
    root.insertBefore(T.field('密钥（循环异或）', key), root.children[1]);
    io.run();
  };

  /* ================= luhn ================= */
  window.BOX_TOOLS.luhn = function (root, T) {
    const num = T.input('text', '输入卡号（可带空格/连字符）', '4242 4242 4242 4242');
    const out = T.h('div', { class: 'stack' });
    const luhnSum = (digits) => {
      let sum = 0;
      for (let i = 0; i < digits.length; i++) {
        let d = Number(digits[digits.length - 1 - i]);
        if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
        sum += d;
      }
      return sum;
    };
    function brand(d) {
      if (/^4/.test(d)) return 'Visa';
      if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard';
      if (/^3[47]/.test(d)) return 'American Express';
      if (/^62/.test(d)) return '银联 UnionPay';
      if (/^6(011|5)/.test(d)) return 'Discover';
      if (/^35/.test(d)) return 'JCB';
      if (/^3(0[0-5]|[68])/.test(d)) return 'Diners Club';
      return '未知';
    }
    function run() {
      const d = num.value.replace(/[\s-]/g, '');
      out.innerHTML = '';
      if (!d) return;
      if (!/^\d+$/.test(d)) {
        out.appendChild(T.h('div', { class: 'error', text: '卡号只能包含数字、空格和连字符' }));
        return;
      }
      const valid = d.length >= 12 && luhnSum(d) % 10 === 0;
      const checkDigit = (10 - (luhnSum(d + '0') % 10)) % 10;
      out.appendChild(T.statGrid([
        [valid ? '✓ 有效' : '✗ 无效', 'Luhn 校验'],
        [brand(d), '卡组织'], [d.length + ' 位', '长度'], [checkDigit, '应补校验位'],
      ]));
      out.appendChild(T.kvTable([
        ['格式化', d.replace(/(\d{4})(?=\d)/g, '$1 ')],
        ['若把它当前缀，完整卡号', d + checkDigit],
        ['说明', 'Luhn 只校验数字自洽，不代表卡真实存在或有余额'],
      ]));
      out.appendChild(T.copyBtn(() => d + checkDigit, '复制带校验位的号码'));
    }
    root.appendChild(T.h('div', { class: 'stack' }, [T.field('银行卡号', num), out]));
    T.onInput([num], run);
    run();
  };

  /* ================= pem ================= */
  window.BOX_TOOLS.pem = function (root, T) {
    const ta = T.textarea('粘贴 PEM（证书 / 公钥 / 私钥）…', 10);
    const out = T.h('div', { class: 'stack' });
    const err = T.errorBox();
    let certInfo = null;
    async function run() {
      err.clear(); out.innerHTML = ''; certInfo = null;
      const s = ta.value.trim();
      if (!s) return;
      const m = s.match(/-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/);
      if (!m) { err.show('没有找到 PEM 块（-----BEGIN ...-----）'); return; }
      const type = m[1].trim();
      let bytes;
      try { bytes = fromB64(m[2].replace(/^[A-Za-z-]+:.*$/gm, '')); }
      catch (e) { err.show('Base64 内容损坏'); return; }
      const fp = await subtleHex('SHA-256', bytes);
      const rows = [
        ['类型', type], ['DER 长度', bytes.length + ' 字节'],
        ['SHA-256 指纹', fp.replace(/(..)(?=.)/g, '$1:').toUpperCase()],
        ['Base64 行数', m[2].trim().split(/\n/).length],
      ];
      if (type === 'CERTIFICATE') {
        try {
          certInfo = parseX509(bytes);
          const fmt = (d) => d ? d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC' : '解析失败';
          const days = certInfo.notAfter ? Math.floor((certInfo.notAfter - Date.now()) / 86400000) : null;
          rows.push(
            ['版本', 'X.509 v' + certInfo.version],
            ['序列号', certInfo.serial.toUpperCase()],
            ['签名算法', certInfo.sigAlg],
            ['主体 Subject', certInfo.subject],
            ['颁发者 Issuer', certInfo.issuer],
            ['生效时间', fmt(certInfo.notBefore)],
            ['到期时间', fmt(certInfo.notAfter) + (days != null
              ? (days >= 0 ? '（还剩 ' + days + ' 天）' : '（已过期 ' + (-days) + ' 天）') : '')],
            ['公钥算法', certInfo.spkiAlg],
            ['SAN 域名', certInfo.san.join(', ') || '无'],
            ['扩展', certInfo.extensions.join(', ') || '无'],
          );
        } catch (e) { rows.push(['X.509 解析', '失败：' + e.message]); }
      } else {
        rows.push(['说明', '非证书 PEM，仅做结构与指纹分析，不做完整 ASN.1 解析']);
      }
      out.appendChild(T.kvTable(rows));
      if (certInfo && certInfo.notAfter) {
        out.appendChild(T.btn('导出到期日历 .ics', 'btn-ghost btn-sm', () => {
          const dt = certInfo.notAfter.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
          const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CFI Toolbox//PEM//CN',
            'BEGIN:VEVENT', 'UID:' + fp + '@wz-toolbox', 'DTSTAMP:' + dt, 'DTSTART:' + dt,
            'SUMMARY:证书到期：' + (certInfo.san[0] || certInfo.subject),
            'DESCRIPTION:' + certInfo.subject, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
          T.download('cert-expiry.ics', ics, 'text/calendar');
        }));
      }
    }
    root.appendChild(T.h('div', { class: 'stack' }, [
      ta,
      T.fileDrop('.pem,.crt,.cer,.key,.txt', false, async (files) => {
        ta.value = await files[0].text(); run();
      }, '或选择 PEM 文件'),
      out, err.el,
    ]));
    T.onInput([ta], run);
  };

  /* ================= hashall ================= */
  window.BOX_TOOLS.hashall = function (root, T) {
    const out = T.h('div', { class: 'stack' });
    const src = textOrFile(T, root, async (bytes) => {
      const [sha1, sha256, sha512] = await Promise.all([
        subtleHex('SHA-1', bytes), subtleHex('SHA-256', bytes), subtleHex('SHA-512', bytes)]);
      out.innerHTML = '';
      out.appendChild(hashRows(T, [
        ['MD5', md5Hex(bytes)], ['SHA-1', sha1], ['SHA-224', sha224Hex(bytes)],
        ['SHA-256', sha256], ['SHA-384', sha384HexSync(bytes)], ['SHA-512', sha512],
        ['SHA3-256', sha3_256Hex(bytes)], ['SHA3-512', sha3_512Hex(bytes)],
        ['CRC32', crc32(bytes).toString(16).padStart(8, '0')],
        ['Adler-32', adler32(bytes).toString(16).padStart(8, '0')],
      ]));
    });
    src.ta.value = 'hello';
    root.appendChild(out);
    src.run();
  };

  /* ================= basicauth ================= */
  window.BOX_TOOLS.basicauth = function (root, T) {
    const user = T.input('text', '用户名', 'admin');
    const pass = T.input('text', '密码', 's3cret!');
    const headerIn = T.textarea('或粘贴 Authorization 头解析…', 3);
    const out = T.h('div', { class: 'stack' });
    const err = T.errorBox();
    function run() {
      err.clear(); out.innerHTML = '';
      const token = toB64(utf8(user.value + ':' + pass.value));
      out.appendChild(hashRows(T, [
        ['Authorization', 'Basic ' + token],
        ['curl 示例', "curl -H 'Authorization: Basic " + token + "' https://example.com/"],
        ['curl -u 示例', "curl -u '" + user.value + ':' + pass.value + "' https://example.com/"],
      ]));
      out.appendChild(T.h('p', { class: 'hint', text: 'Basic Auth 只是 Base64 编码不是加密，务必配合 HTTPS 使用。' }));
    }
    function parse() {
      err.clear();
      const s = headerIn.value.trim().replace(/^Authorization:\s*/i, '').replace(/^Basic\s+/i, '');
      if (!s) return;
      try {
        const plain = dec.decode(fromB64(s));
        const i = plain.indexOf(':');
        if (i < 0) throw new Error('解码后没有冒号分隔');
        user.value = plain.slice(0, i);
        pass.value = plain.slice(i + 1);
        run();
        T.toast('已解析并填入上方');
      } catch (e) { err.show('解析失败：' + e.message); }
    }
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'tool-grid' }, [T.field('用户名', user), T.field('密码', pass)]),
      out, T.field('解析已有 Header', headerIn),
      T.btn('解析', 'btn-ghost btn-sm', parse), err.el,
    ]));
    T.onInput([user, pass], run);
    run();
  };

  /* ================= htpasswd ================= */
  window.BOX_TOOLS.htpasswd = function (root, T) {
    const user = T.input('text', '用户名', 'admin');
    const pass = T.input('text', '密码', 's3cret!');
    const algo = T.select([
      ['apr1', '$apr1$（Apache MD5-crypt）'], ['sha', '{SHA}（SHA-1 Base64）'],
      ['bcrypt', 'bcrypt $2y$（Apache 2.4+）'],
    ], 'apr1');
    const cost = T.input('number', 'bcrypt cost', '10');
    const out = T.resultBox('htpasswd 条目…');
    const err = T.errorBox();
    let busy = false;
    async function run() {
      if (busy) return;
      err.clear();
      if (/[:\s]/.test(user.value)) { err.show('用户名不能包含冒号或空白'); return; }
      try {
        if (algo.value === 'sha') {
          const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', utf8(pass.value)));
          out.set(user.value + ':{SHA}' + toB64(digest));
        } else if (algo.value === 'apr1') {
          const alpha = './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
          const salt = Array.from(randBytes(8), (b) => alpha[b % 64]).join('');
          out.set(user.value + ':' + apr1(pass.value, salt));
        } else {
          busy = true;
          out.set('bcrypt 计算中…');
          const c = Math.max(4, Math.min(14, Number(cost.value) || 10));
          const hash = await bcryptHash(pass.value, c, randBytes(16));
          out.set(user.value + ':' + hash.replace('$2b$', '$2y$'));
          busy = false;
        }
      } catch (e) { busy = false; err.show('生成失败：' + e.message); }
    }
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'tool-grid' }, [
        T.field('用户名', user), T.field('密码', pass),
        T.field('算法', algo), T.field('bcrypt cost（仅 bcrypt）', cost),
      ]),
      T.h('div', { class: 'row wrap' }, [
        T.btn('生成', 'btn-primary btn-sm', run),
        T.copyBtn(() => out.el.textContent, '复制条目'),
      ]),
      out.el, err.el,
      T.h('p', { class: 'hint', text: '把生成的一行追加到 .htpasswd 文件即可。{SHA} 强度低，仅兼容老系统；新部署优先 bcrypt。' }),
    ]));
    run();
  };

  /* ================= rsakey ================= */
  window.BOX_TOOLS.rsakey = function (root, T) {
    const bits = T.select([['2048', '2048 位'], ['3072', '3072 位'], ['4096', '4096 位']], '2048');
    const usage = T.select([
      ['sign', '签名 RSASSA-PKCS1-v1_5 + SHA-256'],
      ['encrypt', '加密 RSA-OAEP + SHA-256'],
    ], 'sign');
    const pub = T.textarea('公钥 PEM（SPKI）…', 8); pub.readOnly = true;
    const priv = T.textarea('私钥 PEM（PKCS#8）…', 8); priv.readOnly = true;
    const status = T.h('span', { class: 'hint' });
    const err = T.errorBox();
    const pemWrap = (label, bytes) =>
      '-----BEGIN ' + label + '-----\n' +
      toB64(bytes).replace(/(.{64})/g, '$1\n').replace(/\n$/, '') +
      '\n-----END ' + label + '-----';
    async function gen() {
      err.clear();
      status.textContent = '生成中（4096 位可能需要数秒）…';
      try {
        const alg = usage.value === 'sign'
          ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
          : { name: 'RSA-OAEP', hash: 'SHA-256' };
        const pair = await crypto.subtle.generateKey(
          { ...alg, modulusLength: Number(bits.value), publicExponent: new Uint8Array([1, 0, 1]) },
          true, usage.value === 'sign' ? ['sign', 'verify'] : ['encrypt', 'decrypt']);
        pub.value = pemWrap('PUBLIC KEY',
          new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey)));
        priv.value = pemWrap('PRIVATE KEY',
          new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey)));
        status.textContent = '已生成 ' + bits.value + ' 位密钥对（仅在本机，未上传）';
      } catch (e) { status.textContent = ''; err.show('生成失败：' + e.message); }
    }
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'row wrap' }, [
        T.field('位数', bits), T.field('用途', usage),
        T.btn('生成密钥对', 'btn-primary btn-sm', gen), status,
      ]),
      T.h('div', { class: 'tool-grid' }, [
        T.h('div', { class: 'pane' }, [
          T.h('div', { class: 'pane-label', text: '公钥 SPKI PEM' }), pub,
          T.h('div', { class: 'row wrap' }, [T.copyBtn(() => pub.value, '复制公钥'),
            T.btn('下载 .pem', 'btn-ghost btn-sm', () => pub.value && T.download('public.pem', pub.value))]),
        ]),
        T.h('div', { class: 'pane' }, [
          T.h('div', { class: 'pane-label', text: '私钥 PKCS#8 PEM' }), priv,
          T.h('div', { class: 'row wrap' }, [T.copyBtn(() => priv.value, '复制私钥'),
            T.btn('下载 .pem', 'btn-ghost btn-sm', () => priv.value && T.download('private.pem', priv.value))]),
        ]),
      ]),
      err.el,
      T.h('p', { class: 'hint', text: '私钥请妥善保管，不要发给任何人。本页生成的是未加密 PKCS#8。' }),
    ]));
  };

  /* ================= hashx ================= */
  window.BOX_TOOLS.hashx = function (root, T) {
    const out = T.h('div', { class: 'stack' });
    const src = textOrFile(T, root, (bytes) => {
      out.innerHTML = '';
      out.appendChild(hashRows(T, [
        ['SHA-224', sha224Hex(bytes)], ['SHA-384', sha384HexSync(bytes)],
        ['SHA-512', sha512HexSync(bytes)],
        ['SHA3-256', sha3_256Hex(bytes)], ['SHA3-512', sha3_512Hex(bytes)],
        ['Keccak-256', keccak256Hex(bytes)], ['RIPEMD-160', ripemd160Hex(bytes)],
        ['BLAKE2b-512', blake2bHex(bytes, 64)], ['BLAKE2b-256', blake2bHex(bytes, 32)],
        ['xxHash32', xxh32(bytes, 0).toString(16).padStart(8, '0')],
        ['xxHash64', xxh64(bytes, 0).toString(16).padStart(16, '0')],
        ['CRC32', crc32(bytes).toString(16).padStart(8, '0')],
      ]));
    });
    src.ta.value = 'hello';
    root.appendChild(out);
    src.run();

    // Proof-of-work demo
    const powData = T.input('text', '数据', 'hello');
    const zeros = T.input('number', '前导 0 个数（十六进制）', '4');
    const powOut = T.resultBox('点击开始，寻找使 SHA-256 以 N 个 0 开头的 nonce…');
    const bar = T.h('div', { class: 'progress' }, T.h('i'));
    let mining = false;
    const startBtn = T.btn('开始挖矿', 'btn-primary btn-sm', async () => {
      if (mining) { mining = false; startBtn.textContent = '开始挖矿'; return; }
      const n = Math.max(1, Math.min(8, Number(zeros.value) || 4));
      const prefix = '0'.repeat(n);
      mining = true;
      startBtn.textContent = '停止';
      const t0 = performance.now();
      let nonce = 0;
      while (mining) {
        for (let i = 0; i < 2000; i++, nonce++) {
          const hash = sha256HexSync(utf8(powData.value + ':' + nonce));
          if (hash.startsWith(prefix)) {
            mining = false;
            startBtn.textContent = '开始挖矿';
            bar.firstChild.style.width = '100%';
            powOut.set('nonce = ' + nonce + '\nSHA-256("' + powData.value + ':' + nonce + '") =\n' + hash +
              '\n尝试 ' + (nonce + 1) + ' 次，耗时 ' + ((performance.now() - t0) / 1000).toFixed(2) + ' 秒');
            return;
          }
        }
        bar.firstChild.style.width = (nonce % 100) + '%';
        powOut.set('尝试中…已试 ' + nonce + ' 次，目标前导 ' + n + ' 个 0（期望约 ' +
          Math.pow(16, n).toLocaleString() + ' 次）');
        await new Promise((r) => setTimeout(r, 0));
      }
      powOut.set('已停止，共尝试 ' + nonce + ' 次');
    });
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('h3', { text: '工作量证明演示（PoW）' }),
      T.h('div', { class: 'tool-grid' }, [T.field('数据', powData), T.field('前导 0 个数', zeros)]),
      T.h('div', { class: 'row wrap' }, [startBtn]),
      bar, powOut.el,
    ]));
  };

  /* ================= bcrypt ================= */
  window.BOX_TOOLS.bcrypt = function (root, T) {
    const pw = T.input('text', '明文密码', 'correct horse battery staple');
    const cost = T.input('number', 'cost（4–14）', '10');
    const hashOut = T.resultBox('生成的 bcrypt 哈希…');
    const bar = T.h('div', { class: 'progress' }, T.h('i'));
    const verifyIn = T.textarea('粘贴已有 bcrypt 哈希校验…', 3);
    const verdict = T.h('div');
    const err = T.errorBox();
    let busy = false;
    async function gen() {
      if (busy) return;
      busy = true; err.clear();
      const c = Math.max(4, Math.min(14, Number(cost.value) || 10));
      hashOut.set('计算中（cost=' + c + '，约 ' + Math.pow(2, c) + ' 轮 EksBlowfish）…');
      const t0 = performance.now();
      try {
        const hash = await bcryptHash(pw.value, c, randBytes(16),
          (p) => { bar.firstChild.style.width = (p * 100) + '%'; });
        hashOut.set(hash);
        verifyIn.value = hash;
        T.toast('生成完成，耗时 ' + ((performance.now() - t0) / 1000).toFixed(2) + ' 秒');
      } catch (e) { err.show('生成失败：' + e.message); }
      busy = false;
    }
    async function verify() {
      if (busy) return;
      err.clear(); verdict.innerHTML = '';
      const m = verifyIn.value.trim().match(/^\$2[aby]\$(\d{2})\$([./A-Za-z0-9]{22})([./A-Za-z0-9]{31})$/);
      if (!m) { err.show('哈希格式不正确，应为 $2b$10$ + 22 位盐 + 31 位哈希'); return; }
      busy = true;
      const t0 = performance.now();
      try {
        const salt = bcryptUnB64(m[2], 16);
        const recomputed = await bcryptHash(pw.value, Number(m[1]), salt,
          (p) => { bar.firstChild.style.width = (p * 100) + '%'; });
        const ok = recomputed.slice(7) === verifyIn.value.trim().slice(7);
        verdict.appendChild(T.h('div', {
          class: ok ? 'result' : 'error',
          text: ok ? '✓ 校验通过：明文与哈希匹配（耗时 ' + ((performance.now() - t0) / 1000).toFixed(2) + ' 秒）'
            : '✗ 校验不通过：明文与哈希不匹配',
        }));
      } catch (e) { err.show('校验失败：' + e.message); }
      busy = false;
    }
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'tool-grid' }, [T.field('明文密码', pw), T.field('cost', cost)]),
      T.h('div', { class: 'row wrap' }, [
        T.btn('生成哈希', 'btn-primary btn-sm', gen),
        T.copyBtn(() => hashOut.el.textContent, '复制哈希'),
      ]),
      bar, hashOut.el,
      T.field('校验已有哈希（用上方明文）', verifyIn),
      T.btn('校验', 'btn-ghost btn-sm', verify),
      verdict, err.el,
      T.h('p', { class: 'hint', text: '纯 JS EksBlowfish 实现，输出标准 $2b$ 格式，可与后端 bcrypt 库互验。cost 每 +1 耗时翻倍，生产建议 10–12。' }),
    ]));
  };

  /* ================= bip39 ================= */
  const BIP39_EN = 'abandon ability able about above absent absorb abstract absurd abuse access accident account accuse achieve acid acoustic acquire across act action actor actress actual adapt add addict address adjust admit adult advance advice aerobic affair afford afraid again age agent agree ahead aim air airport aisle alarm album alcohol alert alien all alley allow almost alone alpha already also alter always amateur amazing among amount amused analyst anchor ancient anger angle angry animal ankle announce annual another answer antenna antique anxiety any apart apology appear apple approve april arch arctic area arena argue arm armed armor army around arrange arrest arrive arrow art artefact artist artwork ask aspect assault asset assist assume asthma athlete atom attack attend attitude attract auction audit august aunt author auto autumn average avocado avoid awake aware away awesome awful awkward axis baby bachelor bacon badge bag balance balcony ball bamboo banana banner bar barely bargain barrel base basic basket battle beach bean beauty because become beef before begin behave behind believe below belt bench benefit best betray better between beyond bicycle bid bike bind biology bird birth bitter black blade blame blanket blast bleak bless blind blood blossom blouse blue blur blush board boat body boil bomb bone bonus book boost border boring borrow boss bottom bounce box boy bracket brain brand brass brave bread breeze brick bridge brief bright bring brisk broccoli broken bronze broom brother brown brush bubble buddy budget buffalo build bulb bulk bullet bundle bunker burden burger burst bus business busy butter buyer buzz cabbage cabin cable cactus cage cake call calm camera camp can canal cancel candy cannon canoe canvas canyon capable capital captain car carbon card cargo carpet carry cart case cash casino castle casual cat catalog catch category cattle caught cause caution cave ceiling celery cement census century cereal certain chair chalk champion change chaos chapter charge chase chat cheap check cheese chef cherry chest chicken chief child chimney choice choose chronic chuckle chunk churn cigar cinnamon circle citizen city civil claim clap clarify claw clay clean clerk clever click client cliff climb clinic clip clock clog close cloth cloud clown club clump cluster clutch coach coast coconut code coffee coil coin collect color column combine come comfort comic common company concert conduct confirm congress connect consider control convince cook cool copper copy coral core corn correct cost cotton couch country couple course cousin cover coyote crack cradle craft cram crane crash crater crawl crazy cream credit creek crew cricket crime crisp critic crop cross crouch crowd crucial cruel cruise crumble crunch crush cry crystal cube culture cup cupboard curious current curtain curve cushion custom cute cycle dad damage damp dance danger daring dash daughter dawn day deal debate debris decade december decide decline decorate decrease deer defense define defy degree delay deliver demand demise denial dentist deny depart depend deposit depth deputy derive describe desert design desk despair destroy detail detect develop device devote diagram dial diamond diary dice diesel diet differ digital dignity dilemma dinner dinosaur direct dirt disagree discover disease dish dismiss disorder display distance divert divide divorce dizzy doctor document dog doll dolphin domain donate donkey donor door dose double dove draft dragon drama drastic draw dream dress drift drill drink drip drive drop drum dry duck dumb dune during dust dutch duty dwarf dynamic eager eagle early earn earth easily east easy echo ecology economy edge edit educate effort egg eight either elbow elder electric elegant element elephant elevator elite else embark embody embrace emerge emotion employ empower empty enable enact end endless endorse enemy energy enforce engage engine enhance enjoy enlist enough enrich enroll ensure enter entire entry envelope episode equal equip era erase erode erosion error erupt escape essay essence estate eternal ethics evidence evil evoke evolve exact example excess exchange excite exclude excuse execute exercise exhaust exhibit exile exist exit exotic expand expect expire explain expose express extend extra eye eyebrow fabric face faculty fade faint faith fall false fame family famous fan fancy fantasy farm fashion fat fatal father fatigue fault favorite feature february federal fee feed feel female fence festival fetch fever few fiber fiction field figure file film filter final find fine finger finish fire firm first fiscal fish fit fitness fix flag flame flash flat flavor flee flight flip float flock floor flower fluid flush fly foam focus fog foil fold follow food foot force forest forget fork fortune forum forward fossil foster found fox fragile frame frequent fresh friend fringe frog front frost frown frozen fruit fuel fun funny furnace fury future gadget gain galaxy gallery game gap garage garbage garden garlic garment gas gasp gate gather gauge gaze general genius genre gentle genuine gesture ghost giant gift giggle ginger giraffe girl give glad glance glare glass glide glimpse globe gloom glory glove glow glue goat goddess gold good goose gorilla gospel gossip govern gown grab grace grain grant grape grass gravity great green grid grief grit grocery group grow grunt guard guess guide guilt guitar gun gym habit hair half hammer hamster hand happy harbor hard harsh harvest hat have hawk hazard head health heart heavy hedgehog height hello helmet help hen hero hidden high hill hint hip hire history hobby hockey hold hole holiday hollow home honey hood hope horn horror horse hospital host hotel hour hover hub huge human humble humor hundred hungry hunt hurdle hurry hurt husband hybrid ice icon idea identify idle ignore ill illegal illness image imitate immense immune impact impose improve impulse inch include income increase index indicate indoor industry infant inflict inform inhale inherit initial inject injury inmate inner innocent input inquiry insane insect inside inspire install intact interest into invest invite involve iron island isolate issue item ivory jacket jaguar jar jazz jealous jeans jelly jewel job join joke journey joy judge juice jump jungle junior junk just kangaroo keen keep ketchup key kick kid kidney kind kingdom kiss kit kitchen kite kitten kiwi knee knife knock know lab label labor ladder lady lake lamp language laptop large later latin laugh laundry lava law lawn lawsuit layer lazy leader leaf learn leave lecture left leg legal legend leisure lemon lend length lens leopard lesson letter level liar liberty library license life lift light like limb limit link lion liquid list little live lizard load loan lobster local lock logic lonely long loop lottery loud lounge love loyal lucky luggage lumber lunar lunch luxury lyrics machine mad magic magnet maid mail main major make mammal man manage mandate mango mansion manual maple marble march margin marine market marriage mask mass master match material math matrix matter maximum maze meadow mean measure meat mechanic medal media melody melt member memory mention menu mercy merge merit merry mesh message metal method middle midnight milk million mimic mind minimum minor minute miracle mirror misery miss mistake mix mixed mixture mobile model modify mom moment monitor monkey monster month moon moral more morning mosquito mother motion motor mountain mouse move movie much muffin mule multiply muscle museum mushroom music must mutual myself mystery myth naive name napkin narrow nasty nation nature near neck need negative neglect neither nephew nerve nest net network neutral never news next nice night noble noise nominee noodle normal north nose notable note nothing notice novel now nuclear number nurse nut oak obey object oblige obscure observe obtain obvious occur ocean october odor off offer office often oil okay old olive olympic omit once one onion online only open opera opinion oppose option orange orbit orchard order ordinary organ orient original orphan ostrich other outdoor outer output outside oval oven over own owner oxygen oyster ozone pact paddle page pair palace palm panda panel panic panther paper parade parent park parrot party pass patch path patient patrol pattern pause pave payment peace peanut pear peasant pelican pen penalty pencil people pepper perfect permit person pet phone photo phrase physical piano picnic picture piece pig pigeon pill pilot pink pioneer pipe pistol pitch pizza place planet plastic plate play please pledge pluck plug plunge poem poet point polar pole police pond pony pool popular portion position possible post potato pottery poverty powder power practice praise predict prefer prepare present pretty prevent price pride primary print priority prison private prize problem process produce profit program project promote proof property prosper protect proud provide public pudding pull pulp pulse pumpkin punch pupil puppy purchase purity purpose purse push put puzzle pyramid quality quantum quarter question quick quit quiz quote rabbit raccoon race rack radar radio rail rain raise rally ramp ranch random range rapid rare rate rather raven raw razor ready real reason rebel rebuild recall receive recipe record recycle reduce reflect reform refuse region regret regular reject relax release relief rely remain remember remind remove render renew rent reopen repair repeat replace report require rescue resemble resist resource response result retire retreat return reunion reveal review reward rhythm rib ribbon rice rich ride ridge rifle right rigid ring riot ripple risk ritual rival river road roast robot robust rocket romance roof rookie room rose rotate rough round route royal rubber rude rug rule run runway rural sad saddle sadness safe sail salad salmon salon salt salute same sample sand satisfy satoshi sauce sausage save say scale scan scare scatter scene scheme school science scissors scorpion scout scrap screen script scrub sea search season seat second secret section security seed seek segment select sell seminar senior sense sentence series service session settle setup seven shadow shaft shallow share shed shell sheriff shield shift shine ship shiver shock shoe shoot shop short shoulder shove shrimp shrug shuffle shy sibling sick side siege sight sign silent silk silly silver similar simple since sing siren sister situate six size skate sketch ski skill skin skirt skull slab slam sleep slender slice slide slight slim slogan slot slow slush small smart smile smoke smooth snack snake snap sniff snow soap soccer social sock soda soft solar soldier solid solution solve someone song soon sorry sort soul sound soup source south space spare spatial spawn speak special speed spell spend sphere spice spider spike spin spirit split spoil sponsor spoon sport spot spray spread spring spy square squeeze squirrel stable stadium staff stage stairs stamp stand start state stay steak steel stem step stereo stick still sting stock stomach stone stool story stove strategy street strike strong struggle student stuff stumble style subject submit subway success such sudden suffer sugar suggest suit summer sun sunny sunset super supply supreme sure surface surge surprise surround survey suspect sustain swallow swamp swap swarm swear sweet swift swim swing switch sword symbol symptom syrup system table tackle tag tail talent talk tank tape target task taste tattoo taxi teach team tell ten tenant tennis tent term test text thank that theme then theory there they thing this thought three thrive throw thumb thunder ticket tide tiger tilt timber time tiny tip tired tissue title toast tobacco today toddler toe together toilet token tomato tomorrow tone tongue tonight tool tooth top topic topple torch tornado tortoise toss total tourist toward tower town toy track trade traffic tragic train transfer trap trash travel tray treat tree trend trial tribe trick trigger trim trip trophy trouble truck true truly trumpet trust truth try tube tuition tumble tuna tunnel turkey turn turtle twelve twenty twice twin twist two type typical ugly umbrella unable unaware uncle uncover under undo unfair unfold unhappy uniform unique unit universe unknown unlock until unusual unveil update upgrade uphold upon upper upset urban urge usage use used useful useless usual utility vacant vacuum vague valid valley valve van vanish vapor various vast vault vehicle velvet vendor venture venue verb verify version very vessel veteran viable vibrant vicious victory video view village vintage violin virtual virus visa visit visual vital vivid vocal voice void volcano volume vote voyage wage wagon wait walk wall walnut want warfare warm warrior wash wasp waste water wave way wealth weapon wear weasel weather web wedding weekend weird welcome west wet whale what wheat wheel when where whip whisper wide width wife wild will win window wine wing wink winner winter wire wisdom wise wish witness wolf woman wonder wood wool word work world worry worth wrap wreck wrestle wrist write wrong yard year yellow you young youth zebra zero zone zoo'.split(' ');
  const BIP39_ZH = '的 一 是 在 不 了 有 和 人 这 中 大 为 上 个 国 我 以 要 他 时 来 用 们 生 到 作 地 于 出 就 分 对 成 会 可 主 发 年 动 同 工 也 能 下 过 子 说 产 种 面 而 方 后 多 定 行 学 法 所 民 得 经 十 三 之 进 着 等 部 度 家 电 力 里 如 水 化 高 自 二 理 起 小 物 现 实 加 量 都 两 体 制 机 当 使 点 从 业 本 去 把 性 好 应 开 它 合 还 因 由 其 些 然 前 外 天 政 四 日 那 社 义 事 平 形 相 全 表 间 样 与 关 各 重 新 线 内 数 正 心 反 你 明 看 原 又 么 利 比 或 但 质 气 第 向 道 命 此 变 条 只 没 结 解 问 意 建 月 公 无 系 军 很 情 者 最 立 代 想 已 通 并 提 直 题 党 程 展 五 果 料 象 员 革 位 入 常 文 总 次 品 式 活 设 及 管 特 件 长 求 老 头 基 资 边 流 路 级 少 图 山 统 接 知 较 将 组 见 计 别 她 手 角 期 根 论 运 农 指 几 九 区 强 放 决 西 被 干 做 必 战 先 回 则 任 取 据 处 队 南 给 色 光 门 即 保 治 北 造 百 规 热 领 七 海 口 东 导 器 压 志 世 金 增 争 济 阶 油 思 术 极 交 受 联 什 认 六 共 权 收 证 改 清 美 再 采 转 更 单 风 切 打 白 教 速 花 带 安 场 身 车 例 真 务 具 万 每 目 至 达 走 积 示 议 声 报 斗 完 类 八 离 华 名 确 才 科 张 信 马 节 话 米 整 空 元 况 今 集 温 传 土 许 步 群 广 石 记 需 段 研 界 拉 林 律 叫 且 究 观 越 织 装 影 算 低 持 音 众 书 布 复 容 儿 须 际 商 非 验 连 断 深 难 近 矿 千 周 委 素 技 备 半 办 青 省 列 习 响 约 支 般 史 感 劳 便 团 往 酸 历 市 克 何 除 消 构 府 称 太 准 精 值 号 率 族 维 划 选 标 写 存 候 毛 亲 快 效 斯 院 查 江 型 眼 王 按 格 养 易 置 派 层 片 始 却 专 状 育 厂 京 识 适 属 圆 包 火 住 调 满 县 局 照 参 红 细 引 听 该 铁 价 严 首 底 液 官 德 随 病 苏 失 尔 死 讲 配 女 黄 推 显 谈 罪 神 艺 呢 席 含 企 望 密 批 营 项 防 举 球 英 氧 势 告 李 台 落 木 帮 轮 破 亚 师 围 注 远 字 材 排 供 河 态 封 另 施 减 树 溶 怎 止 案 言 士 均 武 固 叶 鱼 波 视 仅 费 紧 爱 左 章 早 朝 害 续 轻 服 试 食 充 兵 源 判 护 司 足 某 练 差 致 板 田 降 黑 犯 负 击 范 继 兴 似 余 坚 曲 输 修 故 城 夫 够 送 笔 船 占 右 财 吃 富 春 职 觉 汉 画 功 巴 跟 虽 杂 飞 检 吸 助 升 阳 互 初 创 抗 考 投 坏 策 古 径 换 未 跑 留 钢 曾 端 责 站 简 述 钱 副 尽 帝 射 草 冲 承 独 令 限 阿 宣 环 双 请 超 微 让 控 州 良 轴 找 否 纪 益 依 优 顶 础 载 倒 房 突 坐 粉 敌 略 客 袁 冷 胜 绝 析 块 剂 测 丝 协 诉 念 陈 仍 罗 盐 友 洋 错 苦 夜 刑 移 频 逐 靠 混 母 短 皮 终 聚 汽 村 云 哪 既 距 卫 停 烈 央 察 烧 迅 境 若 印 洲 刻 括 激 孔 搞 甚 室 待 核 校 散 侵 吧 甲 游 久 菜 味 旧 模 湖 货 损 预 阻 毫 普 稳 乙 妈 植 息 扩 银 语 挥 酒 守 拿 序 纸 医 缺 雨 吗 针 刘 啊 急 唱 误 训 愿 审 附 获 茶 鲜 粮 斤 孩 脱 硫 肥 善 龙 演 父 渐 血 欢 械 掌 歌 沙 刚 攻 谓 盾 讨 晚 粒 乱 燃 矛 乎 杀 药 宁 鲁 贵 钟 煤 读 班 伯 香 介 迫 句 丰 培 握 兰 担 弦 蛋 沉 假 穿 执 答 乐 谁 顺 烟 缩 征 脸 喜 松 脚 困 异 免 背 星 福 买 染 井 概 慢 怕 磁 倍 祖 皇 促 静 补 评 翻 肉 践 尼 衣 宽 扬 棉 希 伤 操 垂 秋 宜 氢 套 督 振 架 亮 末 宪 庆 编 牛 触 映 雷 销 诗 座 居 抓 裂 胞 呼 娘 景 威 绿 晶 厚 盟 衡 鸡 孙 延 危 胶 屋 乡 临 陆 顾 掉 呀 灯 岁 措 束 耐 剧 玉 赵 跳 哥 季 课 凯 胡 额 款 绍 卷 齐 伟 蒸 殖 永 宗 苗 川 炉 岩 弱 零 杨 奏 沿 露 杆 探 滑 镇 饭 浓 航 怀 赶 库 夺 伊 灵 税 途 灭 赛 归 召 鼓 播 盘 裁 险 康 唯 录 菌 纯 借 糖 盖 横 符 私 努 堂 域 枪 润 幅 哈 竟 熟 虫 泽 脑 壤 碳 欧 遍 侧 寨 敢 彻 虑 斜 薄 庭 纳 弹 饲 伸 折 麦 湿 暗 荷 瓦 塞 床 筑 恶 户 访 塔 奇 透 梁 刀 旋 迹 卡 氯 遇 份 毒 泥 退 洗 摆 灰 彩 卖 耗 夏 择 忙 铜 献 硬 予 繁 圈 雪 函 亦 抽 篇 阵 阴 丁 尺 追 堆 雄 迎 泛 爸 楼 避 谋 吨 野 猪 旗 累 偏 典 馆 索 秦 脂 潮 爷 豆 忽 托 惊 塑 遗 愈 朱 替 纤 粗 倾 尚 痛 楚 谢 奋 购 磨 君 池 旁 碎 骨 监 捕 弟 暴 割 贯 殊 释 词 亡 壁 顿 宝 午 尘 闻 揭 炮 残 冬 桥 妇 警 综 招 吴 付 浮 遭 徐 您 摇 谷 赞 箱 隔 订 男 吹 园 纷 唐 败 宋 玻 巨 耕 坦 荣 闭 湾 键 凡 驻 锅 救 恩 剥 凝 碱 齿 截 炼 麻 纺 禁 废 盛 版 缓 净 睛 昌 婚 涉 筒 嘴 插 岸 朗 庄 街 藏 姑 贸 腐 奴 啦 惯 乘 伙 恢 匀 纱 扎 辩 耳 彪 臣 亿 璃 抵 脉 秀 萨 俄 网 舞 店 喷 纵 寸 汗 挂 洪 贺 闪 柬 爆 烯 津 稻 墙 软 勇 像 滚 厘 蒙 芳 肯 坡 柱 荡 腿 仪 旅 尾 轧 冰 贡 登 黎 削 钻 勒 逃 障 氨 郭 峰 币 港 伏 轨 亩 毕 擦 莫 刺 浪 秘 援 株 健 售 股 岛 甘 泡 睡 童 铸 汤 阀 休 汇 舍 牧 绕 炸 哲 磷 绩 朋 淡 尖 启 陷 柴 呈 徒 颜 泪 稍 忘 泵 蓝 拖 洞 授 镜 辛 壮 锋 贫 虚 弯 摩 泰 幼 廷 尊 窗 纲 弄 隶 疑 氏 宫 姐 震 瑞 怪 尤 琴 循 描 膜 违 夹 腰 缘 珠 穷 森 枝 竹 沟 催 绳 忆 邦 剩 幸 浆 栏 拥 牙 贮 礼 滤 钠 纹 罢 拍 咱 喊 袖 埃 勤 罚 焦 潜 伍 墨 欲 缝 姓 刊 饱 仿 奖 铝 鬼 丽 跨 默 挖 链 扫 喝 袋 炭 污 幕 诸 弧 励 梅 奶 洁 灾 舟 鉴 苯 讼 抱 毁 懂 寒 智 埔 寄 届 跃 渡 挑 丹 艰 贝 碰 拔 爹 戴 码 梦 芽 熔 赤 渔 哭 敬 颗 奔 铅 仲 虎 稀 妹 乏 珍 申 桌 遵 允 隆 螺 仓 魏 锐 晓 氮 兼 隐 碍 赫 拨 忠 肃 缸 牵 抢 博 巧 壳 兄 杜 讯 诚 碧 祥 柯 页 巡 矩 悲 灌 龄 伦 票 寻 桂 铺 圣 恐 恰 郑 趣 抬 荒 腾 贴 柔 滴 猛 阔 辆 妻 填 撤 储 签 闹 扰 紫 砂 递 戏 吊 陶 伐 喂 疗 瓶 婆 抚 臂 摸 忍 虾 蜡 邻 胸 巩 挤 偶 弃 槽 劲 乳 邓 吉 仁 烂 砖 租 乌 舰 伴 瓜 浅 丙 暂 燥 橡 柳 迷 暖 牌 秧 胆 详 簧 踏 瓷 谱 呆 宾 糊 洛 辉 愤 竞 隙 怒 粘 乃 绪 肩 籍 敏 涂 熙 皆 侦 悬 掘 享 纠 醒 狂 锁 淀 恨 牲 霸 爬 赏 逆 玩 陵 祝 秒 浙 貌 役 彼 悉 鸭 趋 凤 晨 畜 辈 秩 卵 署 梯 炎 滩 棋 驱 筛 峡 冒 啥 寿 译 浸 泉 帽 迟 硅 疆 贷 漏 稿 冠 嫩 胁 芯 牢 叛 蚀 奥 鸣 岭 羊 凭 串 塘 绘 酵 融 盆 锡 庙 筹 冻 辅 摄 袭 筋 拒 僚 旱 钾 鸟 漆 沈 眉 疏 添 棒 穗 硝 韩 逼 扭 侨 凉 挺 碗 栽 炒 杯 患 馏 劝 豪 辽 勃 鸿 旦 吏 拜 狗 埋 辊 掩 饮 搬 骂 辞 勾 扣 估 蒋 绒 雾 丈 朵 姆 拟 宇 辑 陕 雕 偿 蓄 崇 剪 倡 厅 咬 驶 薯 刷 斥 番 赋 奉 佛 浇 漫 曼 扇 钙 桃 扶 仔 返 俗 亏 腔 鞋 棱 覆 框 悄 叔 撞 骗 勘 旺 沸 孤 吐 孟 渠 屈 疾 妙 惜 仰 狠 胀 谐 抛 霉 桑 岗 嘛 衰 盗 渗 脏 赖 涌 甜 曹 阅 肌 哩 厉 烃 纬 毅 昨 伪 症 煮 叹 钉 搭 茎 笼 酷 偷 弓 锥 恒 杰 坑 鼻 翼 纶 叙 狱 逮 罐 络 棚 抑 膨 蔬 寺 骤 穆 冶 枯 册 尸 凸 绅 坯 牺 焰 轰 欣 晋 瘦 御 锭 锦 丧 旬 锻 垄 搜 扑 邀 亭 酯 迈 舒 脆 酶 闲 忧 酚 顽 羽 涨 卸 仗 陪 辟 惩 杭 姚 肚 捉 飘 漂 昆 欺 吾 郎 烷 汁 呵 饰 萧 雅 邮 迁 燕 撒 姻 赴 宴 烦 债 帐 斑 铃 旨 醇 董 饼 雏 姿 拌 傅 腹 妥 揉 贤 拆 歪 葡 胺 丢 浩 徽 昂 垫 挡 览 贪 慰 缴 汪 慌 冯 诺 姜 谊 凶 劣 诬 耀 昏 躺 盈 骑 乔 溪 丛 卢 抹 闷 咨 刮 驾 缆 悟 摘 铒 掷 颇 幻 柄 惠 惨 佳 仇 腊 窝 涤 剑 瞧 堡 泼 葱 罩 霍 捞 胎 苍 滨 俩 捅 湘 砍 霞 邵 萄 疯 淮 遂 熊 粪 烘 宿 档 戈 驳 嫂 裕 徙 箭 捐 肠 撑 晒 辨 殿 莲 摊 搅 酱 屏 疫 哀 蔡 堵 沫 皱 畅 叠 阁 莱 敲 辖 钩 痕 坝 巷 饿 祸 丘 玄 溜 曰 逻 彭 尝 卿 妨 艇 吞 韦 怨 矮 歇'.split(' ');
  window.BOX_TOOLS.bip39 = function (root, T) {
    const lang = T.seg([['en', 'English'], ['zh', '简体中文']], 'en', () => generate());
    const count = T.select([['12', '12 词'], ['15', '15 词'], ['18', '18 词'], ['21', '21 词'], ['24', '24 词']], '12');
    const wordsOut = T.textarea('助记词…', 4);
    const entropyIn = T.input('text', '熵（十六进制，可粘贴互转）');
    const pass = T.input('text', '种子口令 passphrase（可选）');
    const seedOut = T.resultBox('种子（PBKDF2-HMAC-SHA512，2048 轮）…');
    const verdict = T.h('div');
    const err = T.errorBox();
    const wordlist = () => lang.get() === 'en' ? BIP39_EN : BIP39_ZH;
    const joiner = () => lang.get() === 'en' ? ' ' : '　';
    function entropyToWords(entropy) {
      const list = wordlist();
      const csBits = entropy.length * 8 / 32;
      const hash = sha256HexSync(entropy);
      let bits = '';
      entropy.forEach((b) => { bits += b.toString(2).padStart(8, '0'); });
      bits += parseInt(hash.slice(0, 2), 16).toString(2).padStart(8, '0').slice(0, csBits);
      const words = [];
      for (let i = 0; i < bits.length; i += 11)
        words.push(list[parseInt(bits.slice(i, i + 11), 2)]);
      return words;
    }
    function wordsToEntropy(text) {
      const list = wordlist();
      const words = text.trim().split(/[\s　]+/).filter(Boolean);
      if (![12, 15, 18, 21, 24].includes(words.length))
        throw new Error('词数应为 12/15/18/21/24，当前 ' + words.length);
      let bits = '';
      words.forEach((w) => {
        const idx = list.indexOf(w);
        if (idx < 0) throw new Error('词不在' + (lang.get() === 'en' ? '英文' : '中文') + '词表中：' + w);
        bits += idx.toString(2).padStart(11, '0');
      });
      const csBits = bits.length / 33;
      const entBits = bits.slice(0, bits.length - csBits);
      const entropy = new Uint8Array(entBits.length / 8);
      for (let i = 0; i < entropy.length; i++)
        entropy[i] = parseInt(entBits.slice(i * 8, i * 8 + 8), 2);
      const expect = parseInt(sha256HexSync(entropy).slice(0, 2), 16)
        .toString(2).padStart(8, '0').slice(0, csBits);
      if (expect !== bits.slice(bits.length - csBits))
        throw new Error('校验和不匹配：助记词有误或顺序不对');
      return entropy;
    }
    async function deriveSeed() {
      const mnemonic = wordsOut.value.trim().split(/[\s　]+/).join(' ');
      if (!mnemonic) return;
      const key = await crypto.subtle.importKey('raw',
        utf8(mnemonic.normalize('NFKD')), 'PBKDF2', false, ['deriveBits']);
      const seed = await crypto.subtle.deriveBits({
        name: 'PBKDF2', hash: 'SHA-512', iterations: 2048,
        salt: utf8(('mnemonic' + pass.value).normalize('NFKD')),
      }, key, 512);
      seedOut.set(toHex(new Uint8Array(seed)));
    }
    function generate() {
      err.clear(); verdict.innerHTML = '';
      const n = Number(count.value);
      const entropy = randBytes(n * 11 * 32 / 33 / 8);
      entropyIn.value = toHex(entropy);
      wordsOut.value = entropyToWords(entropy).join(joiner());
      deriveSeed();
    }
    function fromEntropy() {
      err.clear();
      try {
        const entropy = fromHex(entropyIn.value.trim());
        if (![16, 20, 24, 28, 32].includes(entropy.length))
          throw new Error('熵长度应为 16/20/24/28/32 字节');
        wordsOut.value = entropyToWords(entropy).join(joiner());
        count.value = String(entropy.length * 8 * 33 / 32 / 11);
        deriveSeed();
      } catch (e) { err.show(e.message); }
    }
    function validate() {
      err.clear(); verdict.innerHTML = '';
      try {
        const entropy = wordsToEntropy(wordsOut.value);
        entropyIn.value = toHex(entropy);
        verdict.appendChild(T.h('div', { class: 'result', text: '✓ 助记词校验通过，熵已回填' }));
        deriveSeed();
      } catch (e) {
        verdict.appendChild(T.h('div', { class: 'error', text: '✗ ' + e.message }));
      }
    }
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'row wrap' }, [
        lang, T.field('词数', count),
        T.btn('随机生成', 'btn-primary btn-sm', generate),
        T.copyBtn(() => wordsOut.value, '复制助记词'),
        T.btn('校验助记词', 'btn-ghost btn-sm', validate),
      ]),
      T.field('助记词', wordsOut),
      T.h('div', { class: 'row wrap' }, [
        T.field('熵（hex）', entropyIn),
        T.btn('由熵生成', 'btn-ghost btn-sm', fromEntropy),
      ]),
      T.field('种子口令', pass),
      seedOut.el, verdict, err.el,
      T.h('p', { class: 'hint', text: '标准 BIP39：熵 + SHA-256 校验和 → 11 位分组查词表；种子为 PBKDF2-HMAC-SHA512（2048 轮，盐 "mnemonic"+口令）。助记词即资产，离线抄写保管，切勿截图或上传。' }),
    ]));
    T.onInput([pass], deriveSeed);
    generate();
  };

  /* ================= idcard ================= */
  window.BOX_TOOLS.idcard = function (root, T) {
    const num = T.input('text', '输入 18 位（或旧版 15 位）身份证号', '11010519491231002X');
    const out = T.h('div', { class: 'stack' });
    const PROVINCE = { 11: '北京', 12: '天津', 13: '河北', 14: '山西', 15: '内蒙古', 21: '辽宁', 22: '吉林', 23: '黑龙江', 31: '上海', 32: '江苏', 33: '浙江', 34: '安徽', 35: '福建', 36: '江西', 37: '山东', 41: '河南', 42: '湖北', 43: '湖南', 44: '广东', 45: '广西', 46: '海南', 50: '重庆', 51: '四川', 52: '贵州', 53: '云南', 54: '西藏', 61: '陕西', 62: '甘肃', 63: '青海', 64: '宁夏', 65: '新疆', 71: '台湾', 81: '香港', 82: '澳门' };
    const WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
    const CHECKS = '10X98765432';
    const checkDigit = (body17) => {
      let sum = 0;
      for (let i = 0; i < 17; i++) sum += Number(body17[i]) * WEIGHTS[i];
      return CHECKS[sum % 11];
    };
    function run() {
      const s = num.value.trim().toUpperCase();
      out.innerHTML = '';
      if (!s) return;
      let id18 = s, upgraded = false;
      if (/^\d{15}$/.test(s)) {
        const body = s.slice(0, 6) + '19' + s.slice(6);
        id18 = body + checkDigit(body);
        upgraded = true;
      }
      if (!/^\d{17}[\dX]$/.test(id18)) {
        out.appendChild(T.h('div', { class: 'error', text: '格式不正确：应为 18 位（末位可为 X）或旧版 15 位数字' }));
        return;
      }
      const province = PROVINCE[id18.slice(0, 2)];
      const birth = id18.slice(6, 10) + '-' + id18.slice(10, 12) + '-' + id18.slice(12, 14);
      const birthDate = new Date(birth + 'T00:00:00');
      const dateOk = !isNaN(birthDate) &&
        birthDate.getFullYear() === Number(id18.slice(6, 10)) &&
        birthDate.getMonth() + 1 === Number(id18.slice(10, 12)) &&
        birthDate.getDate() === Number(id18.slice(12, 14)) &&
        birthDate <= new Date();
      const expect = checkDigit(id18.slice(0, 17));
      const checkOk = expect === id18[17];
      const gender = Number(id18[16]) % 2 ? '男' : '女';
      const age = dateOk ? Math.floor((Date.now() - birthDate) / 31557600000) : null;
      out.appendChild(T.statGrid([
        [checkOk && dateOk && province ? '✓ 校验通过' : '✗ 有问题', '综合校验'],
        [province || '未知地区码', '户籍省份'], [gender, '性别'],
        [age != null ? age + ' 岁' : '-', '年龄'],
      ]));
      out.appendChild(T.kvTable([
        ['地区代码', id18.slice(0, 6) + (province ? '（' + province + '）' : '（省份码不在常用表内）')],
        ['出生日期', birth + (dateOk ? '' : '（日期不合法）')],
        ['顺序码', id18.slice(14, 17)],
        ['校验位', '应为 ' + expect + '，实际 ' + id18[17] + (checkOk ? ' ✓' : ' ✗')],
        ...(upgraded ? [['15 位升 18 位', id18]] : []),
      ]));
      if (upgraded) out.appendChild(T.copyBtn(() => id18, '复制 18 位号码'));
    }
    function genTest() {
      const provs = Object.keys(PROVINCE);
      const prov = provs[randBytes(1)[0] % provs.length];
      const area = prov + String(1000 + (randBytes(2)[0] * 256 + randBytes(1)[0]) % 9000);
      const year = 1960 + randBytes(1)[0] % 50;
      const month = String(1 + randBytes(1)[0] % 12).padStart(2, '0');
      const day = String(1 + randBytes(1)[0] % 28).padStart(2, '0');
      const seq = String(randBytes(2)[0] % 1000).padStart(3, '0');
      const body = area + year + month + day + seq;
      num.value = body + checkDigit(body);
      run();
      T.toast('已生成测试号码（随机地区/日期，仅供开发测试）');
    }
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.field('身份证号码', num),
      T.h('div', { class: 'row wrap' }, [
        T.btn('生成测试号', 'btn-ghost btn-sm', genTest),
        T.h('span', { class: 'hint', text: '测试号为随机拼装+正确校验位，不对应真实个人，仅供开发测试。' }),
      ]),
      out,
    ]));
    T.onInput([num], run);
    run();
  };

  /* ================= sri ================= */
  window.BOX_TOOLS.sri = function (root, T) {
    const url = T.input('text', '资源 URL（生成完整标签用）', 'https://cdn.example.com/lib.min.js');
    const out = T.h('div', { class: 'stack' });
    const src = textOrFile(T, root, async (bytes) => {
      const rows = [];
      for (const alg of ['SHA-256', 'SHA-384', 'SHA-512']) {
        const digest = new Uint8Array(await crypto.subtle.digest(alg, bytes));
        rows.push([alg, alg.toLowerCase().replace('-', '') + '-' + toB64(digest)]);
      }
      out.innerHTML = '';
      out.appendChild(hashRows(T, rows));
      const isCss = /\.css($|\?)/i.test(url.value);
      const tag = isCss
        ? '<link rel="stylesheet" href="' + url.value + '" integrity="' + rows[1][1] + '" crossorigin="anonymous">'
        : '<script src="' + url.value + '" integrity="' + rows[1][1] + '" crossorigin="anonymous"><\/script>';
      out.appendChild(T.h('div', { class: 'stack' }, [
        T.h('span', { class: 'field-label', text: '完整标签（SHA-384）' }),
        T.h('div', { class: 'result', text: tag }),
        T.copyBtn(() => tag, '复制标签'),
      ]));
    });
    src.ta.placeholder = '粘贴 JS/CSS 文件内容，或在下方选择文件…';
    root.insertBefore(T.field('资源 URL', url), root.children[1]);
    root.appendChild(out);
    T.onInput([url], src.run);
    src.run();
  };

  /* ================= edkey ================= */
  window.BOX_TOOLS.edkey = function (root, T) {
    const kind = T.seg([['Ed25519', 'Ed25519 签名'], ['X25519', 'X25519 密钥交换']], 'Ed25519', () => { pair = null; });
    const pub = T.textarea('公钥…', 5); pub.readOnly = true;
    const priv = T.textarea('私钥…', 5); priv.readOnly = true;
    const extra = T.resultBox('OpenSSH 公钥 / JWK / 签名结果…');
    const msg = T.input('text', '待签名消息（Ed25519）', 'hello ed25519');
    const err = T.errorBox();
    let pair = null, lastSig = null;
    const pemWrap = (label, bytes) =>
      '-----BEGIN ' + label + '-----\n' +
      toB64(bytes).replace(/(.{64})/g, '$1\n').replace(/\n$/, '') +
      '\n-----END ' + label + '-----';
    async function gen() {
      err.clear();
      try {
        pair = await crypto.subtle.generateKey({ name: kind.get() }, true,
          kind.get() === 'Ed25519' ? ['sign', 'verify'] : ['deriveBits']);
      } catch (e) {
        err.show('当前浏览器不支持 WebCrypto ' + kind.get() +
          '（需较新版 Chrome/Edge/Firefox/Safari）。可改用 RSA 密钥对工具，或升级浏览器。');
        return;
      }
      const spki = new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey));
      const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
      const jwkPub = await crypto.subtle.exportKey('jwk', pair.publicKey);
      pub.value = pemWrap('PUBLIC KEY', spki);
      priv.value = pemWrap('PRIVATE KEY', pkcs8);
      if (kind.get() === 'Ed25519') {
        const raw = fromB64(jwkPub.x.replace(/-/g, '+').replace(/_/g, '/'));
        const name = utf8('ssh-ed25519');
        const blob = new Uint8Array(4 + name.length + 4 + raw.length);
        const dv = new DataView(blob.buffer);
        dv.setUint32(0, name.length); blob.set(name, 4);
        dv.setUint32(4 + name.length, raw.length); blob.set(raw, 8 + name.length);
        extra.set('OpenSSH 公钥：\nssh-ed25519 ' + toB64(blob) + '\n\nJWK 公钥：\n' + JSON.stringify(jwkPub, null, 2));
      } else {
        extra.set('JWK 公钥：\n' + JSON.stringify(jwkPub, null, 2) +
          '\n\n点「与临时对方协商」可演示 X25519 共享密钥派生。');
      }
    }
    async function signVerify() {
      err.clear();
      if (!pair) { err.show('先生成密钥对'); return; }
      try {
        if (kind.get() === 'Ed25519') {
          lastSig = new Uint8Array(await crypto.subtle.sign('Ed25519', pair.privateKey, utf8(msg.value)));
          const ok = await crypto.subtle.verify('Ed25519', pair.publicKey, lastSig, utf8(msg.value));
          extra.set('签名（Base64）：\n' + toB64(lastSig) + '\n\n验签：' + (ok ? '✓ 通过' : '✗ 失败'));
        } else {
          const peer = await crypto.subtle.generateKey({ name: 'X25519' }, true, ['deriveBits']);
          const mine = new Uint8Array(await crypto.subtle.deriveBits(
            { name: 'X25519', public: peer.publicKey }, pair.privateKey, 256));
          const theirs = new Uint8Array(await crypto.subtle.deriveBits(
            { name: 'X25519', public: pair.publicKey }, peer.privateKey, 256));
          extra.set('我方共享密钥：' + toHex(mine) + '\n对方共享密钥：' + toHex(theirs) +
            '\n\n' + (toHex(mine) === toHex(theirs) ? '✓ 两端一致，协商成功' : '✗ 不一致'));
        }
      } catch (e) { err.show('操作失败：' + e.message); }
    }
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'row wrap' }, [
        kind, T.btn('生成密钥对', 'btn-primary btn-sm', gen),
      ]),
      T.h('div', { class: 'tool-grid' }, [
        T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '公钥 SPKI PEM' }), pub,
          T.copyBtn(() => pub.value, '复制公钥')]),
        T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '私钥 PKCS#8 PEM' }), priv,
          T.copyBtn(() => priv.value, '复制私钥')]),
      ]),
      extra.el,
      T.field('消息', msg),
      T.btn('签名并验签 / 协商演示', 'btn-ghost btn-sm', signVerify),
      err.el,
    ]));
  };
})();
