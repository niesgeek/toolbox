/* cfi.ccwu.cc — v3.9.0 Safe Box upgrades & additions
   pem    : PEM toolkit upgraded with X.509 parsing, expiry countdown and .ics reminder export
   sri    : Subresource Integrity hash generator (SHA-256 / SHA-384 / SHA-512)
   edkey  : Ed25519 signing & X25519 agreement key pair generator (Web Crypto)
   jwt    : JWT decoder upgraded with real signature verification (HMAC / RSA / ECDSA / EdDSA)
   jwtsign: JWT signer upgraded with asymmetric key signing */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  /* ======================================================================
     ASN.1 DER + X.509 helpers
     ====================================================================== */
  function derNode(buf, start, end) {
    let pos = start;
    if (pos >= end) throw new Error('DER 数据意外结束');
    const first = buf[pos++];
    const cls = first >> 6, constructed = !!(first & 0x20);
    let num = first & 0x1f;
    if (num === 0x1f) {
      num = 0; let b;
      do { if (pos >= end) throw new Error('DER 标签不完整'); b = buf[pos++]; num = (num << 7) | (b & 0x7f); } while (b & 0x80);
    }
    if (pos >= end) throw new Error('DER 长度缺失');
    let len = buf[pos++];
    if (len & 0x80) {
      const n = len & 0x7f;
      if (!n || n > 4) throw new Error('不支持的 DER 长度编码');
      len = 0;
      for (let i = 0; i < n; i++) { if (pos >= end) throw new Error('DER 长度不完整'); len = len * 256 + buf[pos++]; }
    }
    const cs = pos, ce = pos + len;
    if (ce > end) throw new Error('DER 长度越界（' + ce + ' > ' + end + '）');
    return { tag: first, cls: cls, constructed: constructed, num: num, buf: buf, contentStart: cs, contentEnd: ce, content: buf.subarray(cs, ce), end: ce };
  }
  function derChildren(node) {
    const out = [];
    let pos = node.contentStart;
    while (pos < node.contentEnd) {
      const c = derNode(node.buf, pos, node.contentEnd);
      out.push(c); pos = c.end;
    }
    return out;
  }
  function derOid(node) {
    if (!node.content.length) return '';
    const b = node.content;
    const parts = [Math.floor(b[0] / 40), b[0] % 40];
    let val = 0;
    for (let i = 1; i < b.length; i++) {
      val = val * 128 + (b[i] & 0x7f);
      if (!(b[i] & 0x80)) { parts.push(val); val = 0; }
    }
    return parts.join('.');
  }
  function derInt(node) {
    if (!node || !node.content.length) return 0;
    let v = 0;
    for (let i = 0; i < node.content.length; i++) v = v * 256 + node.content[i];
    return node.content[0] & 0x80 ? v - Math.pow(256, node.content.length) : v;
  }
  function utf8Decode(bytes) { try { return new TextDecoder('utf-8', { fatal: false }).decode(bytes); } catch (e) { return ''; } }
  function derStr(node) {
    const t = node.tag, c = node.content;
    if (t === 0x1E) { let s = ''; for (let i = 0; i + 1 < c.length; i += 2) s += String.fromCharCode((c[i] << 8) | c[i + 1]); return s; }
    if (t === 0x1C) { let s = ''; for (let i = 0; i + 3 < c.length; i += 4) s += String.fromCodePoint((c[i] << 24) | (c[i + 1] << 16) | (c[i + 2] << 8) | c[i + 3]); return s; }
    if (t === 0x14) { let s = ''; for (let i = 0; i < c.length; i++) s += String.fromCharCode(c[i]); return s; }
    return utf8Decode(c);
  }
  function hexColon(bytes) { return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(':'); }
  function derTime(node) {
    const s = utf8Decode(node.content).trim();
    let m;
    if ((m = s.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(Z|[+-]\d{2,4})?$/))) {
      const yy = Number(m[1]); const year = yy >= 50 ? 1900 + yy : 2000 + yy;
      return makeDate(year, m[2], m[3], m[4], m[5], m[6] || '00', m[7]);
    }
    if ((m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(?:\.(\d+))?(Z|[+-]\d{2,4})?$/))) {
      return makeDate(Number(m[1]), m[2], m[3], m[4], m[5], m[6] || '00', m[8]);
    }
    return null;
  }
  function makeDate(y, mo, d, h, mi, s, tz) {
    let ms = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s));
    if (tz && tz !== 'Z') {
      const sign = tz[0] === '+' ? 1 : -1;
      const t = tz.slice(1);
      const oh = Number(t.slice(0, 2)), om = Number(t.slice(2, 4) || 0);
      ms -= sign * (oh * 60 + om) * 60000;
    }
    const dt = new Date(ms);
    return Number.isFinite(dt.getTime()) ? dt : null;
  }
  const OID_NAMES = {
    '2.5.4.3': 'CN', '2.5.4.6': 'C', '2.5.4.7': 'L', '2.5.4.8': 'ST', '2.5.4.9': 'STREET', '2.5.4.10': 'O', '2.5.4.11': 'OU',
    '2.5.4.5': 'serialNumber', '2.5.4.12': 'title', '2.5.4.13': 'description', '2.5.4.15': 'businessCategory',
    '1.2.840.113549.1.9.1': 'emailAddress', '0.9.2342.19200300.100.1.25': 'DC',
    '1.3.6.1.4.1.311.60.2.1.3': 'jurisdictionC',
  };
  const ALG_NAMES = {
    '1.2.840.113549.1.1.1': 'RSA', '1.2.840.113549.1.1.4': 'MD5 with RSA', '1.2.840.113549.1.1.5': 'SHA-1 with RSA',
    '1.2.840.113549.1.1.10': 'RSASSA-PSS', '1.2.840.113549.1.1.11': 'SHA-256 with RSA', '1.2.840.113549.1.1.12': 'SHA-384 with RSA',
    '1.2.840.113549.1.1.13': 'SHA-512 with RSA', '1.2.840.10045.2.1': 'EC', '1.2.840.10045.4.3.2': 'ECDSA with SHA-256',
    '1.2.840.10045.4.3.3': 'ECDSA with SHA-384', '1.2.840.10045.4.3.4': 'ECDSA with SHA-512', '1.3.101.112': 'Ed25519',
    '1.3.101.110': 'X25519', '1.3.101.113': 'Ed448', '1.3.101.111': 'X448', '1.2.840.113549.1.1.7': 'RSAES-OAEP',
  };
  const CURVE_NAMES = { '1.2.840.10045.3.1.7': 'P-256 / prime256v1', '1.3.132.0.34': 'P-384 / secp384r1', '1.3.132.0.35': 'P-521 / secp521r1', '1.3.132.0.10': 'secp256k1' };
  const EXT_NAMES = {
    '2.5.29.14': 'Subject Key Identifier', '2.5.29.15': 'Key Usage', '2.5.29.17': 'Subject Alternative Name', '2.5.29.19': 'Basic Constraints',
    '2.5.29.31': 'CRL Distribution Points', '2.5.29.32': 'Certificate Policies', '2.5.29.35': 'Authority Key Identifier',
    '2.5.29.37': 'Extended Key Usage', '2.5.29.18': 'Issuer Alternative Name', '2.5.29.46': 'Freshest CRL', '2.5.29.54': 'Inhibit AnyPolicy',
    '1.3.6.1.5.5.7.1.1': 'Authority Information Access', '1.3.6.1.5.5.7.1.11': 'Subject Information Access',
    '1.3.6.1.4.1.11129.2.4.2': 'CT Signed Certificate Timestamps', '2.5.29.9': 'Subject Directory Attributes', '2.5.29.16': 'Private Key Usage Period',
  };
  const EKU_NAMES = {
    '1.3.6.1.5.5.7.3.1': 'TLS Web Server Authentication', '1.3.6.1.5.5.7.3.2': 'TLS Web Client Authentication',
    '1.3.6.1.5.5.7.3.3': 'Code Signing', '1.3.6.1.5.5.7.3.4': 'Email Protection', '1.3.6.1.5.5.7.3.8': 'Time Stamping',
    '1.3.6.1.5.5.7.3.9': 'OCSP Signing', '2.5.29.37.0': 'Any Extended Key Usage', '1.3.6.1.4.1.311.10.3.3': 'Microsoft Server Gated Crypto',
  };
  const KU_NAMES = ['digitalSignature', 'nonRepudiation', 'keyEncipherment', 'dataEncipherment', 'keyAgreement', 'keyCertSign', 'cRLSign', 'encipherOnly', 'decipherOnly'];

  function parseX509Name(node) {
    const pairs = [];
    derChildren(node).forEach((setNode) => {
      if (setNode.tag !== 0x31) return;
      derChildren(setNode).forEach((attr) => {
        const parts = derChildren(attr);
        if (parts.length < 2) return;
        const oid = derOid(parts[0]);
        const val = (parts[1].tag === 0x30 ? parseX509Name(parts[1]).text : derStr(parts[1])).trim();
        pairs.push({ oid: oid, key: OID_NAMES[oid] || oid, value: val });
      });
    });
    return { text: pairs.map((p) => p.key + '=' + p.value).join(', '), pairs: pairs };
  }
  function parseAlgorithmId(node) {
    const parts = derChildren(node);
    const oid = derOid(parts[0]);
    let params = null, curve = '';
    if (parts[1]) {
      if (parts[1].tag === 0x06) { params = derOid(parts[1]); if (CURVE_NAMES[params]) curve = CURVE_NAMES[params]; }
      else if (parts[1].tag === 0x05) params = 'NULL';
    }
    return { oid: oid, name: ALG_NAMES[oid] || oid, params: params, curve: curve };
  }
  function parseGeneralName(node) {
    const n = node.num, c = node.content;
    if (n === 2) return { type: 'DNS', value: utf8Decode(c) };
    if (n === 1) return { type: 'Email', value: utf8Decode(c) };
    if (n === 6) return { type: 'URI', value: utf8Decode(c) };
    if (n === 7) {
      if (c.length === 4) return { type: 'IP', value: Array.from(c).join('.') };
      if (c.length === 16) {
        const seg = []; for (let i = 0; i < 16; i += 2) seg.push(((c[i] << 8) | c[i + 1]).toString(16));
        return { type: 'IP', value: seg.join(':') };
      }
      return { type: 'IP', value: hexColon(c) };
    }
    if (n === 4) { try { const inner = derNode(c, 0, c.length); return { type: 'DirName', value: parseX509Name(inner).text }; } catch (e) { return { type: 'DirName', value: hexColon(c) }; } }
    if (n === 8) return { type: 'RID', value: derOid(innerNodeFromContent(c)) };
    return { type: 'GeneralName[' + n + ']', value: hexColon(c) };
  }
  function innerNodeFromContent(bytes) {
    // wrap content into a fake node object without tag so derOid works
    return { tag: 0x06, content: bytes };
  }
  function collectUris(node, out) {
    if (node.num === 6 && node.cls === 2) { out.push(utf8Decode(node.content)); return; }
    if (node.constructed) {
      try { derChildren(node).forEach((c) => collectUris(c, out)); } catch (e) { /* ignore */ }
    }
  }
  function parseExtValue(oid, inner) {
    const name = EXT_NAMES[oid] || oid;
    let summary = '', detail = null;
    try {
      if (oid === '2.5.29.17' || oid === '2.5.29.18') {
        const names = derChildren(inner).map(parseGeneralName);
        detail = names;
        summary = names.map((g) => g.type + ':' + g.value).join(', ');
      } else if (oid === '2.5.29.19') {
        const parts = derChildren(inner); let ca = false, pathLen = null, idx = 0;
        if (parts[0] && parts[0].tag === 0x01) { ca = parts[0].content[0] !== 0; idx = 1; }
        if (parts[idx] && parts[idx].tag === 0x02) pathLen = derInt(parts[idx]);
        summary = 'CA=' + (ca ? 'TRUE' : 'FALSE') + (pathLen != null ? ', pathLen=' + pathLen : '');
        detail = { ca: ca, pathLen: pathLen };
      } else if (oid === '2.5.29.15') {
        const c = inner.content; const unused = c[0] || 0; const bits = [];
        for (let i = 1; i < c.length; i++) for (let b = 7; b >= 0; b--) { const bit = ((c[i] >> b) & 1) === 1; bits.push(bit); }
        const valid = bits.slice(0, Math.max(0, bits.length - unused));
        const names = []; valid.forEach((v, i) => { if (v && KU_NAMES[i]) names.push(KU_NAMES[i]); });
        summary = names.join(', ') || '（无位）'; detail = names;
      } else if (oid === '2.5.29.37') {
        const oids = derChildren(inner).map(derOid);
        summary = oids.map((o) => EKU_NAMES[o] || o).join(', '); detail = oids;
      } else if (oid === '2.5.29.14') {
        summary = hexColon(inner.content); detail = summary;
      } else if (oid === '2.5.29.35') {
        const parts = derChildren(inner); const kid = parts.find((p) => p.cls === 2 && p.num === 0);
        summary = kid ? hexColon(kid.content) : '（未包含 keyIdentifier）';
      } else if (oid === '1.3.6.1.5.5.7.1.1' || oid === '1.3.6.1.5.5.7.1.11') {
        const entries = derChildren(inner).map((ad) => {
          const p = derChildren(ad); const method = derOid(p[0]); const gn = parseGeneralName(p[1]);
          const mname = method === '1.3.6.1.5.5.7.48.1' ? 'OCSP' : (method === '1.3.6.1.5.5.7.48.2' ? 'CA Issuers' : method);
          return { method: mname, location: gn.value };
        });
        summary = entries.map((e) => e.method + ': ' + e.location).join(' | '); detail = entries;
      } else if (oid === '2.5.29.31' || oid === '2.5.29.46') {
        const uris = []; collectUris(inner, uris); summary = uris.join(' | ') || '（未发现 URI）'; detail = uris;
      } else if (oid === '2.5.29.32') {
        const oids = derChildren(inner).map((pi) => derOid(derChildren(pi)[0]));
        summary = oids.join(', '); detail = oids;
      } else if (oid === '1.3.6.1.4.1.11129.2.4.2') {
        summary = (inner.content.length) + ' 字节（CT 时间戳列表）';
      } else summary = inner.content.length + ' 字节';
    } catch (e) { summary = '解析失败：' + e.message; }
    return { oid: oid, name: name, summary: summary, detail: detail };
  }
  function parseSpki(spkiNode) {
    const parts = derChildren(spkiNode);
    const alg = parseAlgorithmId(parts[0]);
    const bits = parts[1] ? parts[1].content.subarray(1) : new Uint8Array(0);
    let info = { alg: alg.name, oid: alg.oid, curve: alg.curve, bits: bits.length * 8, detail: '' };
    if (alg.oid === '1.2.840.113549.1.1.1' || alg.oid === '1.2.840.113549.1.1.10') {
      try {
        const rsa = derChildren(derNode(bits, 0, bits.length));
        let mod = rsa[0].content; let off = 0; while (off < mod.length - 1 && mod[off] === 0) off++;
        const exp = derInt(rsa[1]);
        info.detail = 'RSA ' + ((mod.length - off) * 8) + ' 位 · e=' + exp;
      } catch (e) { info.detail = 'RSA 公钥'; }
    } else if (alg.oid === '1.2.840.10045.2.1') info.detail = 'EC · ' + (alg.curve || '未知曲线');
    else if (alg.oid === '1.3.101.112') info.detail = 'Ed25519 · 256 位';
    else if (alg.oid === '1.3.101.110') info.detail = 'X25519 · 256 位';
    else if (alg.oid === '1.3.101.113') info.detail = 'Ed448 · 456 位';
    return info;
  }
  function parseX509Certificate(bytes) {
    const root = derNode(bytes, 0, bytes.length);
    if (root.tag !== 0x30) throw new Error('证书顶层不是 SEQUENCE');
    const outer = derChildren(root);
    if (outer.length < 3) throw new Error('证书结构不完整');
    const tbs = outer[0], sigAlg = parseAlgorithmId(outer[1]);
    const t = derChildren(tbs);
    let idx = 0, version = 1;
    if (t[idx] && t[idx].cls === 2 && t[idx].num === 0) {
      const v = derChildren(t[idx])[0]; version = derInt(v) + 1; idx++;
    }
    const serialNode = t[idx++];
    let serialHex = ''; serialNode.content.forEach((b) => { serialHex += b.toString(16).padStart(2, '0').toUpperCase(); });
    serialHex = serialHex.replace(/^0+(?=[0-9A-F]{2})/, '');
    const tbsSigAlg = parseAlgorithmId(t[idx++]);
    const issuer = parseX509Name(t[idx++]);
    const validity = derChildren(t[idx++]);
    const notBefore = derTime(validity[0]), notAfter = derTime(validity[1]);
    const subject = parseX509Name(t[idx++]);
    const spki = parseSpki(t[idx++]);
    let extensions = [];
    for (; idx < t.length; idx++) {
      const n = t[idx];
      if (n.cls === 2 && n.num === 3) {
        const seq = derChildren(n)[0];
        derChildren(seq).forEach((ext) => {
          const ep = derChildren(ext);
          if (!ep.length) return;
          const oid = derOid(ep[0]);
          let critical = false, valNode = ep[1];
          if (ep.length >= 3) { critical = ep[1].tag === 0x01 && ep[1].content[0] !== 0; valNode = ep[2]; }
          else if (ep[1] && ep[1].tag === 0x01) { critical = ep[1].content[0] !== 0; valNode = ep[2]; }
          if (!valNode || valNode.tag !== 0x04) return;
          let inner;
          try { inner = derNode(valNode.content, 0, valNode.content.length); } catch (e) { return; }
          const parsed = parseExtValue(oid, inner);
          parsed.critical = critical;
          extensions.push(parsed);
        });
      }
    }
    const now = Date.now();
    const state = !notAfter ? 'unknown' : (now > notAfter.getTime() ? 'expired' : (notBefore && now < notBefore.getTime() ? 'notyet' : ((notAfter.getTime() - now) <= 30 * 86400000 ? 'soon' : 'valid')));
    const daysLeft = notAfter ? Math.ceil((notAfter.getTime() - now) / 86400000) : null;
    const san = (extensions.find((e) => e.oid === '2.5.29.17') || {}).detail || [];
    const cnPair = subject.pairs.find((p) => p.key === 'CN');
    const issuerCnPair = issuer.pairs.find((p) => p.key === 'CN');
    return {
      version: version, serial: serialHex, issuer: issuer, subject: subject, notBefore: notBefore, notAfter: notAfter,
      state: state, daysLeft: daysLeft, spki: spki, sigAlg: sigAlg, tbsSigAlg: tbsSigAlg, extensions: extensions, san: san,
      subjectText: subject.text, issuerText: issuer.text, cn: cnPair ? cnPair.value : (san[0] ? san[0].value : '（无 CN）'),
      issuerCn: issuerCnPair ? issuerCnPair.value : issuer.text,
    };
  }

  function icsEscape(s) { return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;'); }
  function icsDate(d) {
    return d.getUTCFullYear() + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0') + 'T' + String(d.getUTCHours()).padStart(2, '0') + String(d.getUTCMinutes()).padStart(2, '0') + String(d.getUTCSeconds()).padStart(2, '0') + 'Z';
  }
  function buildIcsForCerts(certs) {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//cfi.ccwu.cc//Certificate Expiry Reminder//ZH', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    const stamp = icsDate(new Date());
    certs.forEach((c) => {
      if (!c.notAfter || !c.fingerprint256) return;
      lines.push('BEGIN:VEVENT');
      lines.push('UID:cert-' + c.fingerprint256.replace(/[^0-9A-F]/g, '').slice(0, 16) + '@cfi.ccwu.cc');
      lines.push('DTSTAMP:' + stamp);
      lines.push('DTSTART:' + icsDate(c.notAfter));
      lines.push('SUMMARY:' + icsEscape('SSL 证书到期：' + c.cn));
      lines.push('DESCRIPTION:' + icsEscape('主体：' + c.subjectText + '\n颁发者：' + c.issuerText + '\n到期时间（UTC）：' + c.notAfter.toISOString() + '\n请提前续期并更换证书。'));
      lines.push('BEGIN:VALARM', 'TRIGGER:-P30D', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEscape('证书将在 30 天后到期：' + c.cn), 'END:VALARM');
      lines.push('BEGIN:VALARM', 'TRIGGER:-P7D', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEscape('证书将在 7 天后到期：' + c.cn), 'END:VALARM');
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  const PEM_SAMPLE = `-----BEGIN CERTIFICATE-----
MIID6zCCAtOgAwIBAgIHS09YMzkwMTANBgkqhkiG9w0BAQsFADA/MRswGQYDVQQD
DBJCT1guV1ouT1JHIERlbW8gQ0ExEzARBgNVBAoMCkJPWC5XWi5PUkcxCzAJBgNV
BAYTAkNOMB4XDTI2MDEwMTAwMDAwMFoXDTI3MDYzMDEyMDAwMFowNzETMBEGA1UE
AwwKYm94Lnd6Lm9yZzETMBEGA1UECgwKQk9YLldaLk9SRzELMAkGA1UEBhMCQ04w
ggEiMA0GCSqGSIb3DQEBAQUAA4IBDwAwggEKAoIBAQCbFQhnbcHEr2qmA6u+P50k
YsahevdIdtHMCr7aZnpcmNwU6Pn2a1F6i2GFEkagyOt5eiSkxNBV83RsE8pzee+e
JQlwmVvap8C0XLLVjOtHSadJORwBD/cLZATTUdqmVZsd5YYTVeEBfjy0EoG36pFF
B06EUEGwxThIFIPAj0GOFVJt3kVRZjVG7rts40FacMDAfe0XMNhl7n+9yKm0vPOZ
AdyL9HVpH8Nhd6oVbMtD4yqaqJlCj/Y2LsN+UupkhIUXLZsz/KB+rd1mCp9fb2fJ
9FWI8X/L2xPrglB2VDo9sl8TJLJn9vobqqb7QvjUAeY7SqcoNDA1tp1nc9jhwMBJ
AgMBAAGjgfMwgfAwMwYDVR0RBCwwKoIKYm94Lnd6Lm9yZ4IOd3d3LmJveC53ei5v
cmeCDCouYm94Lnd6Lm9yZzAMBgNVHRMBAf8EAjAAMA4GA1UdDwEB/wQEAwIFoDAd
BgNVHSUEFjAUBggrBgEFBQcDAQYIKwYBBQUHAwIwHwYDVR0jBBgwFoAUECPp+LGI
yIqjbseUc6s3rExoq50wHQYDVR0OBBYEFBAj6fixiMiKo27HlHOrN6xMaKudMDwG
CCsGAQUFBwEBBDAwLjAsBggrBgEFBQcwAoYgaHR0cDovL2NhLmJveC53ei5vcmcv
ZGVtby1jYS5jcnQwDQYJKoZIhvcNAQELBQADggEBAIULrK9lUKY/1v5I6HLwRVY9
E5gK7RhyKFGsKgiS3fLMrkVKHubgxOtiDvuylhurzD1zzhg69o5UwNsxCUOYxUaM
GRaFElveQk6lIgNayTeZzijPbeNlD6wha8XAkK0CHUYK79zRbolS1/yWiq0QDEq+
bw1S7HFtJKBfYvKP8Tmmh+2J7nyR1+W5/KBDXQlld9bB0MUWGh/vMIpnE7UEpgyr
gBhw02vfJuuZoflD6kVo2BC7tJdhpQ2YCI6H/92Xj3nQ0b8lhxosW8y/9kouqpri
+62zDZJzR9AAiXizLWwl4QkCQrLvm8VjgJeBUqoVbKyAmpDDMwAIlvy0a2yndQA=
-----END CERTIFICATE-----`;

  BT.pem = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="field">
          <div class="panel-row"><label class="field-label" for="pemIn">PEM 文本 <span>支持 CERTIFICATE / PUBLIC KEY / PRIVATE KEY 等块，可一次粘贴多个</span></label><label class="btn btn-ghost btn-xs v39-filebtn" for="pemFile">上传 .pem / .crt</label><input id="pemFile" type="file" accept=".pem,.crt,.cer,.key,.pub,.txt" hidden></div>
          <textarea class="textarea textarea-mono textarea-lg" id="pemIn" spellcheck="false">${esc(PEM_SAMPLE)}</textarea>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="pemRun">解析 PEM</button>
          <button class="btn btn-ghost btn-sm" type="button" id="pemCopyAll">复制全部指纹</button>
          <button class="btn btn-ghost btn-sm" type="button" id="pemIcs" disabled>导出到期提醒 .ics</button>
          <button class="btn btn-ghost btn-sm" type="button" id="pemSample">载入示例证书</button>
          <button class="btn btn-ghost btn-sm" type="button" id="pemClear">清空</button>
        </div>
        <div class="alert alert-error" id="pemError" hidden></div>
        <div class="stat-tiles" id="pemStats" hidden></div>
        <div id="pemResult"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">PEM / X.509 能看什么？</span></div>
            <ul class="plain-list">
              <li>PEM 是把 DER 二进制做 Base64 编码后的文本容器，常用于证书、公钥、私钥与证书请求。</li>
              <li>X.509 证书会解析：版本、序列号、主体/颁发者、有效期与剩余天数、SAN、公钥算法、签名算法、Key Usage / EKU / Basic Constraints、AIA / CRL 与指纹。</li>
              <li>证书解析在本机完成，不上传；私钥只计算指纹，不会提取明文参数；请勿把真实私钥粘贴到公共电脑。</li>
              <li>「导出到期提醒 .ics」可把证书到期日与 30 天 / 7 天前提醒加入系统日历，不需要注册或后端监控。</li>
            </ul>
          </div>
          <div class="result-box"><div class="result-head"><span class="result-title">范围说明</span></div>
            <ul class="plain-list">
              <li>支持标准 X.509 v1–v3 证书与常见扩展；遇到不认识的扩展会显示 OID 与字节数。</li>
              <li>不做在线证书链验证 / OCSP / 域名实时抓取：浏览器无法直接读取任意站点的 TLS 握手证书。</li>
              <li>不解析私钥的 RSA 参数、EC 私钥数值等敏感细节，只做块类型识别与 SHA-256 / SHA-1 指纹。</li>
            </ul>
          </div>
        </div>
      </div>`;
    const inEl = $('#pemIn', root), errEl = $('#pemError', root), resultEl = $('#pemResult', root), statsEl = $('#pemStats', root);
    let reportAll = '', validCerts = [], seq = 0;
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    async function digestHex(alg, bytes) { const b = await crypto.subtle.digest(alg, bytes); return hexColon(new Uint8Array(b)); }
    function fmtDate(d) { return d ? d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC') : '—'; }
    async function render() {
      const mySeq = ++seq;
      showErr('');
      const text = inEl.value;
      const blocks = [];
      const re = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g;
      let m;
      while ((m = re.exec(text))) blocks.push({ type: m[1].trim(), body: m[2] });
      if (!blocks.length) { showErr('没有找到完整的 PEM 块，请检查 -----BEGIN ...----- 与 -----END ...----- 是否成对。'); statsEl.hidden = true; resultEl.innerHTML = ''; $('#pemIcs', root).disabled = true; return; }
      const rows = [];
      for (const b of blocks) {
        const clean = b.body.replace(/\s+/g, '');
        let bytes;
        try { bytes = K.unb64(clean); } catch (e) { showErr('存在无效的 Base64 内容，请检查 PEM 是否完整复制。'); statsEl.hidden = true; resultEl.innerHTML = ''; return; }
        let sha256 = '', sha1 = '';
        try { sha256 = await digestHex('SHA-256', bytes); sha1 = await digestHex('SHA-1', bytes); } catch (e) { showErr('当前环境不支持 WebCrypto 摘要计算。'); return; }
        const row = { type: b.type, bytes: bytes.length, b64len: clean.length, sha256: sha256, sha1: sha1, cert: null, certErr: '' };
        if (b.type === 'CERTIFICATE') {
          try { row.cert = parseX509Certificate(bytes); row.cert.fingerprint256 = sha256; row.cert.fingerprint1 = sha1; }
          catch (e) { row.certErr = e.message || 'X.509 解析失败'; }
        }
        rows.push(row);
      }
      if (mySeq !== seq) return;
      validCerts = rows.filter((r) => r.cert).map((r) => r.cert);
      const totalBytes = rows.reduce((n, r) => n + r.bytes, 0);
      statsEl.hidden = false;
      const certCount = rows.filter((r) => r.cert).length;
      const nearest = validCerts.slice().sort((a, b) => a.notAfter - b.notAfter)[0];
      statsEl.innerHTML = K.statTiles([
        ['PEM 块数量', String(rows.length), '识别到的完整块'],
        ['X.509 证书', String(certCount), certCount ? '已解析字段与扩展' : '未发现 CERTIFICATE 块'],
        ['最近到期', nearest ? fmtDate(nearest.notAfter) : '—', nearest ? (nearest.daysLeft >= 0 ? '剩余 ' + nearest.daysLeft + ' 天' : '已过期 ' + Math.abs(nearest.daysLeft) + ' 天') : '—'],
        ['DER 总字节', String(totalBytes), 'Base64 解码后'],
      ], 0);
      $('#pemIcs', root).disabled = !validCerts.length;
      resultEl.innerHTML = rows.map((r, i) => {
        if (!r.cert) {
          return `<div class="result-box v39-pem-card"><div class="result-head"><span class="result-title">${esc(r.type)}</span><span class="v39-badge is-muted">${r.bytes} 字节</span></div><div class="v39-kv-grid"><div><span>Base64 长度</span><strong>${r.b64len}</strong></div><div><span>SHA-256 指纹</span><strong class="v39-code v39-copyable" data-copy="${esc(r.sha256)}">${esc(r.sha256)}</strong></div></div>${r.certErr ? `<p class="hint">证书解析失败：${esc(r.certErr)}</p>` : ''}</div>`;
        }
        const c = r.cert;
        const stateBadge = c.state === 'expired' ? '<span class="v39-badge is-off">已过期 ' + Math.abs(c.daysLeft) + ' 天</span>' : (c.state === 'soon' ? '<span class="v39-badge is-warn">即将到期 · 剩余 ' + c.daysLeft + ' 天</span>' : (c.state === 'notyet' ? '<span class="v39-badge is-warn">尚未生效</span>' : '<span class="v39-badge is-ok">有效 · 剩余 ' + c.daysLeft + ' 天</span>'));
        const extHtml = c.extensions.map((e) => `<div class="v39-ext-row"><div><strong>${esc(e.name)}</strong> <span class="v39-code">${esc(e.oid)}</span>${e.critical ? ' <span class="v39-badge is-warn">critical</span>' : ''}</div><div>${esc(e.summary || '—')}</div></div>`).join('') || '<p class="hint">证书未包含扩展字段。</p>';
        const sanHtml = c.san.length ? `<div class="v39-pills">${c.san.map((s) => `<span class="v39-pill"><em>${esc(s.type)}</em> ${esc(s.value)}</span>`).join('')}</div>` : '<span class="hint">没有 Subject Alternative Name</span>';
        return `<div class="result-box v39-pem-card">
          <div class="result-head"><span class="result-title">X.509 证书 #${i + 1} · ${esc(c.cn)}</span>${stateBadge}</div>
          <div class="v39-pem-grid">
            <div><span>主体 Subject</span><strong>${esc(c.subjectText)}</strong></div>
            <div><span>颁发者 Issuer</span><strong>${esc(c.issuerText)}</strong></div>
            <div><span>有效期 Not Before</span><strong>${fmtDate(c.notBefore)}</strong></div>
            <div><span>有效期 Not After</span><strong>${fmtDate(c.notAfter)}</strong></div>
            <div><span>序列号 Serial</span><strong class="v39-code">${esc(c.serial)}</strong></div>
            <div><span>版本</span><strong>v${c.version}</strong></div>
            <div><span>公钥算法</span><strong>${esc(c.spki.detail || c.spki.alg)}</strong></div>
            <div><span>签名算法</span><strong>${esc(c.sigAlg.name)}</strong></div>
          </div>
          <h4 class="v39-sub">Subject Alternative Name (${c.san.length})</h4>${sanHtml}
          <h4 class="v39-sub">扩展字段 (${c.extensions.length})</h4><div class="v39-ext-list">${extHtml}</div>
          <h4 class="v39-sub">指纹</h4>
          <div class="v39-kv-grid">
            <div><span>SHA-256（点击复制）</span><strong class="v39-code v39-copyable" data-copy="${esc(r.sha256)}">${esc(r.sha256)}</strong></div>
            <div><span>SHA-1（旧系统兼容）</span><strong class="v39-code v39-copyable" data-copy="${esc(r.sha1)}">${esc(r.sha1)}</strong></div>
          </div>
          <div class="panel-actions" style="margin-top:10px"><button class="btn btn-ghost btn-xs v39-ics-one" type="button" data-idx="${validCerts.indexOf(c)}">仅导出此证书的到期提醒 .ics</button></div>
        </div>`;
      }).join('');
      reportAll = rows.map((r) => `[${r.type}]\nSHA-256: ${r.sha256}\nSHA-1: ${r.sha1}`).join('\n\n');
      resultEl.querySelectorAll('.v39-copyable').forEach((el) => el.addEventListener('click', () => ctx.copy(el.dataset.copy || el.textContent, '已复制指纹')));
      resultEl.querySelectorAll('.v39-ics-one').forEach((el) => el.addEventListener('click', () => {
        const c = validCerts[Number(el.dataset.idx)];
        if (!c) return;
        const ics = buildIcsForCerts([c]);
        K.downloadBlob('cert-expiry-' + (c.cn || 'cert').replace(/[^A-Za-z0-9.-]+/g, '_') + '.ics', new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
        ctx.toast('已导出 .ics，可导入日历');
      }));
    }
    inEl.addEventListener('input', K.debounce(render, 300));
    $('#pemRun', root).addEventListener('click', () => { render(); ctx.toast('PEM 已解析'); });
    $('#pemCopyAll', root).addEventListener('click', () => { if (!reportAll) return ctx.toast('请先解析 PEM'); ctx.copy(reportAll, '全部指纹已复制'); });
    $('#pemIcs', root).addEventListener('click', () => {
      if (!validCerts.length) return ctx.toast('没有可导出提醒的证书');
      const ics = buildIcsForCerts(validCerts);
      K.downloadBlob('cert-expiry-reminders.ics', new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
      ctx.toast('已导出 ' + validCerts.length + ' 条证书到期提醒');
    });
    $('#pemSample', root).addEventListener('click', () => { inEl.value = PEM_SAMPLE; render(); });
    $('#pemClear', root).addEventListener('click', () => { inEl.value = ''; render(); inEl.focus(); });
    $('#pemFile', root).addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      try { inEl.value = await K.readAsText(f); render(); ctx.toast('已读取：' + f.name); } catch (err) { showErr('读取文件失败'); }
      e.target.value = '';
    });
    render();
  };

  /* ======================================================================
     SRI — Subresource Integrity 哈希生成
     ====================================================================== */
  BT.sri = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="field">
          <div class="panel-row"><label class="field-label" for="sriIn">资源内容 <span>粘贴外部 JS / CSS 的完整文本，或上传文件计算</span></label><label class="btn btn-outline btn-sm v39-filebtn" for="sriFile">上传 JS / CSS</label><input id="sriFile" type="file" accept=".js,.mjs,.css,.txt,text/*,application/javascript,text/css" hidden></div>
          <textarea class="textarea textarea-mono textarea-lg" id="sriIn" spellcheck="false">console.log('cfi.ccwu.cc SRI demo');</textarea>
        </div>
        <div class="v39-grid-3">
          <div class="field"><label class="field-label" for="sriSrc">资源 URL <span>用于生成引用标签，可留空</span></label><input class="input input-mono" id="sriSrc" type="text" value="/assets/js/app.js" spellcheck="false" autocomplete="off"></div>
          <div class="field"><label class="field-label" for="sriTag">标签类型</label><select class="select" id="sriTag"><option value="script">JavaScript &lt;script&gt;</option><option value="link">CSS &lt;link&gt;</option><option value="both">两者都生成</option></select></div>
          <div class="field"><label class="field-label">哈希算法</label><div class="chip-row"><label class="switch" for="sri256"><input type="checkbox" id="sri256"><span class="switch-track" aria-hidden="true"></span><span>SHA-256</span></label><label class="switch" for="sri384"><input type="checkbox" id="sri384" checked><span class="switch-track" aria-hidden="true"></span><span>SHA-384 推荐</span></label><label class="switch" for="sri512"><input type="checkbox" id="sri512" checked><span class="switch-track" aria-hidden="true"></span><span>SHA-512</span></label></div></div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary" type="button" id="sriRun">计算 SRI</button><button class="btn btn-ghost btn-sm" type="button" id="sriSample">恢复示例</button><span class="hint" id="sriStatus">输入内容后点击计算</span></div>
        <div class="alert alert-error" id="sriError" hidden></div>
        <div class="stat-tiles" id="sriStats" hidden></div>
        <div id="sriOut"></div>
        <p class="panel-note"><strong>怎么用：</strong>把生成的 <code>integrity</code> 属性与 <code>crossorigin="anonymous"</code> 一起写到引用外部脚本 / 样式表的标签上；浏览器加载资源后会先校验哈希，被篡改则拒绝执行。资源必须允许跨域访问（CDN 返回 <code>Access-Control-Allow-Origin</code>），且后续资源更新时需要同步更新 integrity。计算全部在本机完成。</p>
      </div>`;
    const inEl = $('#sriIn', root), errEl = $('#sriError', root), outEl = $('#sriOut', root), statusEl = $('#sriStatus', root);
    let lastReport = '';
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    async function b64Digest(alg, bytes) {
      const buf = await crypto.subtle.digest(alg, bytes);
      const u8 = new Uint8Array(buf); let bin = '';
      for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
      return btoa(bin);
    }
    async function run() {
      showErr('');
      const text = inEl.value;
      if (!text) { showErr('请粘贴或上传需要计算 SRI 的 JS / CSS 内容。'); outEl.innerHTML = ''; $('#sriStats', root).hidden = true; statusEl.textContent = '内容为空'; return; }
      const algs = [];
      if ($('#sri256', root).checked) algs.push(['SHA-256', 'sha256']);
      if ($('#sri384', root).checked) algs.push(['SHA-384', 'sha384']);
      if ($('#sri512', root).checked) algs.push(['SHA-512', 'sha512']);
      if (!algs.length) { showErr('请至少选择一种哈希算法。'); return; }
      const bytes = new TextEncoder().encode(text);
      const src = $('#sriSrc', root).value.trim() || (($('#sriTag', root).value === 'link') ? '/assets/css/styles.css' : '/assets/js/app.js');
      const rows = [];
      for (const [name, prefix] of algs) rows.push({ name: name, prefix: prefix, b64: await b64Digest(name, bytes) });
      const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
      const tagType = $('#sriTag', root).value;
      const card = rows.map((r) => {
        const integrity = r.prefix + '-' + r.b64;
        const scriptTag = `<script src="${escAttr(src)}" integrity="${integrity}" crossorigin="anonymous"></script>`;
        const linkTag = `<link rel="stylesheet" href="${escAttr(src)}" integrity="${integrity}" crossorigin="anonymous">`;
        let snippets = '';
        if (tagType === 'script' || tagType === 'both') snippets += `<div class="v39-snippet"><div class="v39-snippet-head"><span>&lt;script&gt;</span><button class="btn btn-ghost btn-xs" type="button" data-copy="${esc(scriptTag)}">复制</button></div><code>${esc(scriptTag)}</code></div>`;
        if (tagType === 'link' || tagType === 'both') snippets += `<div class="v39-snippet"><div class="v39-snippet-head"><span>&lt;link&gt;</span><button class="btn btn-ghost btn-xs" type="button" data-copy="${esc(linkTag)}">复制</button></div><code>${esc(linkTag)}</code></div>`;
        return `<div class="result-box v39-sri-card"><div class="result-head"><span class="result-title">${r.name}</span><button class="btn btn-ghost btn-xs" type="button" data-copy="${esc(integrity)}">复制 integrity</button></div><div class="v39-code v39-break v39-sri-hash">${esc(integrity)}</div>${snippets}</div>`;
      }).join('');
      outEl.innerHTML = card;
      outEl.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => ctx.copy(b.dataset.copy, '已复制')));
      const stats = $('#sriStats', root); stats.hidden = false;
      stats.innerHTML = K.statTiles([
        ['内容大小', K.fmtBytes(bytes.length), bytes.length.toLocaleString('en-US') + ' 字节（UTF-8）'],
        ['已生成算法', String(rows.length), rows.map((r) => r.prefix).join(' / ')],
        ['推荐值', rows.find((r) => r.prefix === 'sha384') ? 'sha384' : rows[0].prefix, '现代浏览器都支持 SHA-384 / SHA-512'],
        ['引用资源', src.slice(0, 36), '记得同时写 crossorigin="anonymous"'],
      ], 0);
      statusEl.textContent = '计算完成';
      lastReport = rows.map((r) => `${r.name}: ${r.prefix}-${r.b64}`).join('\n');
      ctx.toast('SRI 已生成');
    }
    $('#sriRun', root).addEventListener('click', run);
    $('#sriSample', root).addEventListener('click', () => { inEl.value = "console.log('cfi.ccwu.cc SRI demo');"; $('#sriSrc', root).value = '/assets/js/app.js'; $('#sriTag', root).value = 'script'; $('#sri256', root).checked = false; $('#sri384', root).checked = true; $('#sri512', root).checked = true; run(); });
    $('#sriFile', root).addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      try { inEl.value = await K.readAsText(f); $('#sriSrc', root).value = f.name; $('#sriTag', root).value = /\.css$/i.test(f.name) ? 'link' : 'script'; run(); } catch (err) { showErr('读取文件失败'); }
      e.target.value = '';
    });
    inEl.addEventListener('input', K.debounce(() => { if (inEl.value) run(); }, 300));
    run();
  };

  /* ======================================================================
     edkey — Ed25519 / X25519 密钥对生成
     ====================================================================== */
  function bytesToPem(label, bytes) {
    const b64 = K.b64(bytes);
    const lines = b64.match(/.{1,64}/g) || [];
    return '-----BEGIN ' + label + '-----\n' + lines.join('\n') + '\n-----END ' + label + '-----';
  }
  function b64uFromBytes(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function uint32BE(n) { return new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]); }
  function ed25519OpenSsh(rawPub) {
    const magic = new TextEncoder().encode('ssh-ed25519');
    const blob = new Uint8Array(4 + magic.length + 4 + rawPub.length);
    blob.set(uint32BE(magic.length), 0); blob.set(magic, 4);
    blob.set(uint32BE(rawPub.length), 4 + magic.length); blob.set(rawPub, 8 + magic.length);
    return 'ssh-ed25519 ' + K.b64(blob) + ' cfi.ccwu.cc';
  }

  BT.edkey = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="v39-toolbar">
          <div class="seg" id="ekType" role="group" aria-label="密钥算法">
            <button class="is-active" type="button" data-type="ed25519">Ed25519 签名密钥</button>
            <button type="button" data-type="x25519">X25519 协商密钥</button>
          </div>
          <button class="btn btn-primary btn-sm" type="button" id="ekGen">生成新密钥对</button>
          <button class="btn btn-ghost btn-sm" type="button" id="ekDownload">下载两份 PEM</button>
        </div>
        <div class="alert alert-error" id="ekError" hidden></div>
        <div class="stat-tiles" id="ekStats" hidden></div>
        <div id="ekOut"></div>
        <p class="panel-note"><strong>说明：</strong>使用浏览器 Web Crypto 在本地生成真随机密钥，私钥不会离开此页面。Ed25519 适合 SSH / 签名验签 / 现代 API 密钥；X25519 用于 ECDH 密钥协商，不能直接当签名密钥。OpenSSH 公钥格式仅对 Ed25519 提供（可直接写入 <code>authorized_keys</code>）；私钥请保存 PEM（PKCS#8），如需 OpenSSH 私钥格式可用 <code>ssh-keygen -i</code> 或自行转换。生成后请立即妥善保存，关闭页面后无法找回。</p>
      </div>`;
    const outEl = $('#ekOut', root), errEl = $('#ekError', root), statsEl = $('#ekStats', root);
    let kind = 'ed25519';
    let current = null;
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    function block(title, text, filename) {
      return `<div class="v39-key-block"><div class="v39-snippet-head"><strong>${esc(title)}</strong><span class="panel-actions"><button class="btn btn-ghost btn-xs" type="button" data-copy="${esc(text)}">复制</button><button class="btn btn-ghost btn-xs ek-dl" type="button" data-name="${esc(filename)}">下载</button></span></div><textarea class="textarea textarea-mono" readonly rows="${Math.min(8, Math.max(3, text.split('\n').length))}" spellcheck="false">${esc(text)}</textarea></div>`;
    }
    function renderOut(data) {
      const isEd = kind === 'ed25519';
      outEl.innerHTML = `
        <div class="result-box"><div class="result-head"><span class="result-title">${isEd ? 'Ed25519' : 'X25519'} 公钥</span><span class="v39-badge is-ok">公开信息</span></div>
          ${isEd ? block('OpenSSH 公钥（authorized_keys）', data.openssh, 'id_ed25519.pub') : ''}
          ${block('SubjectPublicKeyInfo PEM（PUBLIC KEY）', data.pubPem, kind + '-public.pem')}
          ${block('JWK（公钥）', JSON.stringify(data.pubJwk, null, 2), kind + '-public.jwk.json')}
          ${block('Raw 公钥（Base64URL）', data.rawPubB64u, kind + '-public.raw.txt')}
        </div>
        <div class="result-box"><div class="result-head"><span class="result-title">${isEd ? 'Ed25519' : 'X25519'} 私钥</span><span class="v39-badge is-off">请妥善保存，勿泄露</span></div>
          ${block('PKCS#8 PEM（PRIVATE KEY）', data.privPem, kind + '-private.pem')}
          ${block('JWK（私钥）', JSON.stringify(data.privJwk, null, 2), kind + '-private.jwk.json')}
        </div>`;
      outEl.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => ctx.copy(b.dataset.copy, '已复制')));
      outEl.querySelectorAll('.ek-dl').forEach((b) => b.addEventListener('click', () => {
        if (!current) return;
        const map = { 'id_ed25519.pub': current.openssh, [kind + '-public.pem']: current.pubPem, [kind + '-private.pem']: current.privPem };
        const text = map[b.dataset.name]; if (!text) return;
        K.downloadBlob(b.dataset.name, new Blob([text], { type: 'text/plain;charset=utf-8' }));
      }));
    }
    async function generate() {
      showErr('');
      try {
        const subtle = window.crypto && window.crypto.subtle;
        if (!subtle) throw new Error('当前环境不支持 Web Crypto。');
        let keyPair, privPem, pubPem, privJwk, pubJwk, rawPub, openssh = '';
        if (kind === 'ed25519') {
          keyPair = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
          privPem = bytesToPem('PRIVATE KEY', new Uint8Array(await subtle.exportKey('pkcs8', keyPair.privateKey)));
          pubPem = bytesToPem('PUBLIC KEY', new Uint8Array(await subtle.exportKey('spki', keyPair.publicKey)));
          privJwk = await subtle.exportKey('jwk', keyPair.privateKey);
          pubJwk = await subtle.exportKey('jwk', keyPair.publicKey);
          rawPub = new Uint8Array(await subtle.exportKey('raw', keyPair.publicKey));
          openssh = ed25519OpenSsh(rawPub);
        } else {
          keyPair = await subtle.generateKey({ name: 'X25519' }, true, ['deriveKey', 'deriveBits']);
          privPem = bytesToPem('PRIVATE KEY', new Uint8Array(await subtle.exportKey('pkcs8', keyPair.privateKey)));
          pubPem = bytesToPem('PUBLIC KEY', new Uint8Array(await subtle.exportKey('spki', keyPair.publicKey)));
          privJwk = await subtle.exportKey('jwk', keyPair.privateKey);
          pubJwk = await subtle.exportKey('jwk', keyPair.publicKey);
          rawPub = new Uint8Array(await subtle.exportKey('raw', keyPair.publicKey));
        }
        current = { openssh: openssh, pubPem: pubPem, privPem: privPem, rawPubB64u: b64uFromBytes(rawPub) };
        statsEl.hidden = false;
        statsEl.innerHTML = K.statTiles([
          ['算法', kind === 'ed25519' ? 'Ed25519' : 'X25519', kind === 'ed25519' ? 'EdDSA 签名' : 'ECDH 密钥协商'],
          ['公钥长度', rawPub.length * 8 + ' 位', rawPub.length + ' 字节 raw'],
          ['曲线', kind === 'ed25519' ? 'Edwards25519' : 'Curve25519', 'RFC 8032 / RFC 7748'],
          ['导出格式', 'PEM · JWK · Raw' + (kind === 'ed25519' ? ' · OpenSSH' : ''), 'PKCS#8 / SPKI'],
        ], 0);
        renderOut({
          openssh: openssh, pubPem: pubPem, privPem: privPem, pubJwk: Object.assign({ kid: kind + '-demo' }, pubJwk), privJwk: privJwk, rawPubB64u: b64uFromBytes(rawPub),
        });
        ctx.toast(kind === 'ed25519' ? 'Ed25519 密钥对已生成' : 'X25519 密钥对已生成');
      } catch (e) {
        current = null; outEl.innerHTML = ''; statsEl.hidden = true;
        showErr('生成失败：' + (e && e.message ? e.message : '当前浏览器可能不支持 ' + kind + '，请使用较新的 Chrome / Edge。'));
      }
    }
    $('#ekType', root).addEventListener('click', (e) => {
      const b = e.target.closest('button[data-type]'); if (!b) return;
      kind = b.dataset.type;
      $('#ekType', root).querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === b));
      generate();
    });
    $('#ekGen', root).addEventListener('click', generate);
    $('#ekDownload', root).addEventListener('click', () => {
      if (!current) return ctx.toast('请先生成密钥对');
      K.downloadBlob(kind + '-public.pem', new Blob([current.pubPem], { type: 'application/x-pem-file' }));
      setTimeout(() => K.downloadBlob(kind + '-private.pem', new Blob([current.privPem], { type: 'application/x-pem-file' })), 350);
    });
    generate();
  };

  /* ======================================================================
     Shared JWT crypto helpers
     ====================================================================== */
  const JWT_HASH = { 256: 'SHA-256', 384: 'SHA-384', 512: 'SHA-512' };
  const JWT_HASH_BYTES = { 'SHA-256': 32, 'SHA-384': 48, 'SHA-512': 64 };
  function b64uBytes(str) {
    let s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function b64uText(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64uFromBytes(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function jwtAlgInfo(alg) {
    if (!alg) return null;
    if (/^HS(256|384|512)$/.test(alg)) return { family: 'hmac', hash: JWT_HASH[alg.slice(2)], importAlg: { name: 'HMAC', hash: JWT_HASH[alg.slice(2)] }, signAlg: { name: 'HMAC', hash: JWT_HASH[alg.slice(2)] } };
    if (/^(RS|PS)(256|384|512)$/.test(alg)) {
      const bits = alg.slice(2), hash = JWT_HASH[bits];
      if (alg.startsWith('RS')) return { family: 'rsa', hash: hash, importAlg: { name: 'RSASSA-PKCS1-v1_5', hash: hash }, signAlg: { name: 'RSASSA-PKCS1-v1_5' } };
      return { family: 'rsa', hash: hash, importAlg: { name: 'RSA-PSS', hash: hash }, signAlg: { name: 'RSA-PSS', saltLength: JWT_HASH_BYTES[hash] } };
    }
    if (alg === 'ES256') return { family: 'ec', hash: 'SHA-256', namedCurve: 'P-256', importAlg: { name: 'ECDSA', namedCurve: 'P-256' }, signAlg: { name: 'ECDSA', hash: 'SHA-256' } };
    if (alg === 'ES384') return { family: 'ec', hash: 'SHA-384', namedCurve: 'P-384', importAlg: { name: 'ECDSA', namedCurve: 'P-384' }, signAlg: { name: 'ECDSA', hash: 'SHA-384' } };
    if (alg === 'ES512') return { family: 'ec', hash: 'SHA-512', namedCurve: 'P-521', importAlg: { name: 'ECDSA', namedCurve: 'P-521' }, signAlg: { name: 'ECDSA', hash: 'SHA-512' } };
    if (alg === 'EdDSA') return { family: 'okp', crv: 'Ed25519', importAlg: { name: 'Ed25519' }, signAlg: { name: 'Ed25519' } };
    return null;
  }
  function pemBlockDer(pem, label) {
    const m = String(pem || '').match(/-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/);
    if (!m) throw new Error('没有找到完整的 PEM 块（应为 -----BEGIN ' + label + '-----）。');
    if (m[1].trim() !== label) throw new Error('需要 ' + label + ' 格式的 PEM，当前是 ' + m[1].trim() + '。');
    return K.unb64(m[2].replace(/\s+/g, ''));
  }
  function jwtKeyTypeForAlg(alg) { const info = jwtAlgInfo(alg); return info ? info.family : ''; }

  /* ======================================================================
     JWT decoder + signature verification
     ====================================================================== */
  BT.jwt = function (root, ctx) {
    const SAMPLE_HEADER = { alg: 'HS256', typ: 'JWT' };
    const SAMPLE_SECRET = 'box-wz-demo-secret';
    root.innerHTML = `
      <div class="panel v39">
        <div class="field">
          <label class="field-label" for="jwtIn">粘贴 JWT <span>Header.Payload.Signature，也支持开头的 Bearer 前缀</span></label>
          <textarea class="textarea textarea-mono" id="jwtIn" style="min-height:120px" spellcheck="false" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."></textarea>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="jwtDecode">解码</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jwtSample">载入可验证示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jwtClear">清空</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jwtCopyPayload">复制 Payload</button>
        </div>
        <div class="alert alert-error" id="jwtError" hidden></div>
        <div class="stat-tiles" id="jwtStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">HEADER</span></div><pre class="result-pre" id="jwtHeader">—</pre></div>
          <div class="result-box"><div class="result-head"><span class="result-title">PAYLOAD</span></div><pre class="result-pre" id="jwtPayload">—</pre></div>
        </div>
        <div class="result-box v39-verify-box">
          <div class="result-head"><span class="result-title">签名验证</span><span class="badge" id="jwtSigBadge">未校验签名</span></div>
          <div class="v39-grid-3">
            <div class="field"><label class="field-label" for="jwtKeyMode">密钥类型</label><select class="select" id="jwtKeyMode"><option value="hmac">HMAC Secret（HS*）</option><option value="pem">公钥 PEM（RS / PS / ES / EdDSA）</option><option value="jwks">JWKS JSON</option></select></div>
            <div class="field v39-span-2"><label class="field-label" id="jwtKeyLabel" for="jwtKey">HMAC 密钥 <span>仅在本机内存中使用</span></label><textarea class="textarea textarea-mono" id="jwtKey" rows="3" spellcheck="false" autocomplete="off" placeholder="输入签名时使用的 HMAC Secret"></textarea></div>
          </div>
          <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="jwtVerify">验证签名</button><span class="hint" id="jwtVerifyHint">使用浏览器 Web Crypto 在本地校验，Token 与密钥不会上传。</span></div>
          <div id="jwtVerifyResult" class="v39-verify-result"></div>
        </div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">CLAIMS 说明</span></div>
          <div id="jwtClaims"></div>
        </div>
        <p class="panel-note">支持 HS256/384/512；RS256/384/512、PS256/384/512、ES256/384、EdDSA（Ed25519）。PEM 需为 <code>BEGIN PUBLIC KEY</code>（SPKI）或 JWKS 中的 RSA / EC / OKP / oct 公钥；校验 <code>exp</code> / <code>nbf</code> / <code>iat</code> 时间声明。签名验证通过只代表 Token 未被篡改且由对应密钥签发，不代表签发方可信。</p>
      </div>`;
    const input = $('#jwtIn', root), err = $('#jwtError', root), stats = $('#jwtStats', root), headerEl = $('#jwtHeader', root), payloadEl = $('#jwtPayload', root), claimsEl = $('#jwtClaims', root);
    const badge = $('#jwtSigBadge', root), keyMode = $('#jwtKeyMode', root), keyEl = $('#jwtKey', root), keyLabel = $('#jwtKeyLabel', root), verifyResult = $('#jwtVerifyResult', root), verifyHint = $('#jwtVerifyHint', root);
    const CLAIM_DOC = { iss: '签发者 Issuer', sub: '主题 Subject（通常是用户 ID）', aud: '受众 Audience', exp: '过期时间 Expiration', nbf: '生效时间 Not Before', iat: '签发时间 Issued At', jti: '唯一标识 JWT ID', name: '用户名', role: '角色', scope: '权限范围' };
    const fmtTs = (n) => { if (!Number.isFinite(n)) return '—'; return new Date(n * 1000).toLocaleString('zh-CN', { hour12: false }); };
    let state = null;
    function setBadge(text, cls) { badge.textContent = text; badge.className = 'badge' + (cls ? ' ' + cls : ''); }
    function b64uDecode(str) {
      let s = str.replace(/-/g, '+').replace(/_/g, '/');
      while (s.length % 4) s += '=';
      const bin = atob(s); const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    }
    function updateKeyUI() {
      const mode = keyMode.value;
      if (mode === 'hmac') { keyLabel.innerHTML = 'HMAC 密钥 <span>仅在本机内存中使用</span>'; keyEl.placeholder = '输入签名时使用的 HMAC Secret'; keyEl.rows = 3; }
      else if (mode === 'pem') { keyLabel.innerHTML = '公钥 PEM <span>-----BEGIN PUBLIC KEY-----（SPKI）</span>'; keyEl.placeholder = '-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----'; keyEl.rows = 6; }
      else { keyLabel.innerHTML = 'JWKS JSON <span>支持 {"keys":[...]} 或单个 JWK</span>'; keyEl.placeholder = '{"keys":[{"kty":"RSA","kid":"...","n":"...","e":"AQAB"}]}'; keyEl.rows = 6; }
      const info = state && state.header && jwtAlgInfo(state.header.alg);
      if (info) {
        const want = info.family === 'hmac' ? 'hmac' : 'pem';
        if (mode !== 'jwks' && mode !== want) verifyHint.textContent = '当前 Token 的算法是 ' + state.header.alg + '，建议将密钥类型切换为 ' + (want === 'hmac' ? 'HMAC Secret' : '公钥 PEM / JWKS') + '。';
        else verifyHint.textContent = '将使用 Web Crypto 按 ' + state.header.alg + ' 校验签名；Token 与密钥不会上传。';
      } else verifyHint.textContent = '使用浏览器 Web Crypto 在本地校验，Token 与密钥不会上传。';
    }
    function resetVerify() { verifyResult.innerHTML = ''; setBadge('未校验签名', ''); }
    function runDecode() {
      err.hidden = true;
      resetVerify();
      const token = input.value.trim().replace(/^Bearer\s+/i, '');
      state = null;
      if (!token) { err.textContent = '请输入 JWT Token。'; err.hidden = false; return; }
      const parts = token.split('.');
      if (parts.length !== 3) { err.textContent = 'JWT 应包含 3 段（Header.Payload.Signature），当前为 ' + parts.length + ' 段。'; err.hidden = false; return; }
      let header, payload;
      try { header = JSON.parse(b64uDecode(parts[0])); } catch (e) { err.textContent = 'Header 解码失败：不是有效的 Base64URL JSON。'; err.hidden = false; return; }
      try { payload = JSON.parse(b64uDecode(parts[1])); } catch (e2) { err.textContent = 'Payload 解码失败：' + e2.message; err.hidden = false; return; }
      state = { token: token, parts: parts, header: header, payload: payload };
      headerEl.textContent = JSON.stringify(header, null, 2);
      payloadEl.textContent = JSON.stringify(payload, null, 2);
      const nowSec = Math.floor(Date.now() / 1000);
      let expState = '无 exp';
      if (Number.isFinite(payload.exp)) expState = payload.exp <= nowSec ? '已过期' : '有效期内';
      stats.innerHTML = K.statTiles([
        ['ALG', header.alg || '—', '签名算法'],
        ['STATE', expState, payload.exp ? '到期 ' + fmtTs(payload.exp) : '未设置过期时间'],
        ['ISSUED', payload.iat ? fmtTs(payload.iat) : '—', 'iat 签发时间'],
        ['SIGNATURE', parts[2] ? String(parts[2]).length + ' 字符' : '空', '可在下方验证'],
      ], 1);
      const keys = Object.keys(payload);
      claimsEl.innerHTML = keys.length ? K.kv(keys.map((k) => {
        let v = payload[k];
        if ((k === 'exp' || k === 'iat' || k === 'nbf') && Number.isFinite(v)) v = fmtTs(v) + '（' + v + '）';
        else if (typeof v === 'object') v = JSON.stringify(v);
        return [(CLAIM_DOC[k] || k), String(v)];
      }), true) : '<p class="hint">Payload 为空。</p>';
      const info = jwtAlgInfo(header.alg);
      if (info) keyMode.value = info.family === 'hmac' ? 'hmac' : 'pem';
      updateKeyUI();
    }
    async function importVerifyKey(alg, info, mode) {
      const subtle = crypto.subtle;
      if (mode === 'hmac') {
        if (info.family !== 'hmac') throw new Error('算法 ' + alg + ' 需要公钥，请把密钥类型切换为「公钥 PEM」或「JWKS JSON」。');
        const secret = keyEl.value;
        if (!secret) throw new Error('请输入签名时使用的 HMAC 密钥。');
        return subtle.importKey('raw', new TextEncoder().encode(secret), info.importAlg, false, ['verify']);
      }
      if (mode === 'pem') {
        if (info.family === 'hmac') throw new Error('算法 ' + alg + ' 使用 HMAC 共享密钥，请把密钥类型切换为「HMAC Secret」。');
        const der = pemBlockDer(keyEl.value, 'PUBLIC KEY');
        return subtle.importKey('spki', der, info.importAlg, false, ['verify']);
      }
      // JWKS
      let jwks;
      try { jwks = JSON.parse(keyEl.value); } catch (e) { throw new Error('JWKS 不是合法 JSON：' + e.message); }
      let keys = Array.isArray(jwks) ? jwks : (Array.isArray(jwks.keys) ? jwks.keys : [jwks]);
      keys = keys.filter((k) => k && typeof k === 'object' && (!k.use || k.use === 'sig'));
      if (state.header.kid) {
        const byKid = keys.filter((k) => k.kid === state.header.kid);
        if (!byKid.length) throw new Error('JWKS 中没有找到 kid="' + state.header.kid + '" 的签名密钥。');
        keys = byKid;
      }
      const wantKty = info.family === 'hmac' ? 'oct' : (info.family === 'rsa' ? 'RSA' : (info.family === 'ec' ? 'EC' : 'OKP'));
      keys = keys.filter((k) => k.kty === wantKty && (!k.alg || k.alg === alg));
      if (!keys.length) throw new Error('JWKS 中没有与 ' + alg + ' 匹配的 ' + wantKty + ' 密钥。');
      const jwk = keys[0];
      if (info.family === 'hmac') {
        if (!jwk.k) throw new Error('JWKS 的 oct 密钥缺少 k 字段。');
        return subtle.importKey('raw', b64uBytes(jwk.k), info.importAlg, false, ['verify']);
      }
      try { return await subtle.importKey('jwk', jwk, info.importAlg, false, ['verify']); }
      catch (e) { throw new Error('JWK 导入失败：' + (e.message || '格式与算法不匹配')); }
    }
    async function verifyToken() {
      err.hidden = true;
      if (!state) { err.textContent = '请先输入可解码的 JWT Token。'; err.hidden = false; return; }
      const alg = state.header && state.header.alg;
      verifyResult.innerHTML = '';
      if (!alg || String(alg).toLowerCase() === 'none') {
        setBadge('签名无效', 'is-error');
        verifyResult.innerHTML = '<div class="v39-finding is-error"><strong>无法验证：alg 为 none 或缺失</strong><span>未签名的 Token 任何内容都可被任意修改，生产环境必须拒绝 alg=none。</span></div>';
        return;
      }
      const info = jwtAlgInfo(alg);
      if (!info) {
        setBadge('算法不支持', 'is-warn');
        verifyResult.innerHTML = '<div class="v39-finding is-warn"><strong>不支持的签名算法：' + esc(String(alg)) + '</strong><span>当前支持 HS256/384/512、RS256/384/512、PS256/384/512、ES256/384/512、EdDSA。</span></div>';
        return;
      }
      if (!state.parts[2]) {
        setBadge('签名无效', 'is-error');
        verifyResult.innerHTML = '<div class="v39-finding is-error"><strong>签名无效：签名为空</strong><span>Token 第三段为空，无法通过签名校验。</span></div>';
        return;
      }
      try {
        const key = await importVerifyKey(alg, info, keyMode.value);
        const data = new TextEncoder().encode(state.parts[0] + '.' + state.parts[1]);
        let ok = false;
        try { ok = await crypto.subtle.verify(info.signAlg, key, b64uBytes(state.parts[2]), data); }
        catch (e) { ok = false; }
        const findings = [];
        const nowSec = Math.floor(Date.now() / 1000);
        const p = state.payload || {};
        if (!ok) {
          setBadge('签名无效', 'is-error');
          verifyResult.innerHTML = '<div class="v39-finding is-error"><strong>签名无效</strong><span>签名与当前密钥不匹配，或 Header / Payload 被修改过。请确认密钥类型、alg 与签名时一致（RS 与 PS 不能混用，ES 与 RS 不能混用）。</span></div>';
          return;
        }
        setBadge('签名有效', 'is-ok');
        findings.push('<div class="v39-finding is-ok"><strong>签名有效</strong><span>已用 ' + esc(alg) + ' 与当前提供的密钥验证通过（Token 未被篡改）。</span></div>');
        if (Number.isFinite(p.exp)) {
          if (p.exp <= nowSec) findings.push('<div class="v39-finding is-error"><strong>Token 已过期（exp）</strong><span>过期时间：' + esc(fmtTs(p.exp)) + '，已过期 ' + esc(String(Math.floor((nowSec - p.exp) / 3600) || 0)) + ' 小时。签名有效不代表仍然有效。</span></div>');
          else findings.push('<div class="v39-finding is-ok"><strong>在有效期内（exp）</strong><span>将在 ' + esc(fmtTs(p.exp)) + ' 过期（剩余 ' + esc(String(Math.floor((p.exp - nowSec) / 60))) + ' 分钟）。</span></div>');
        } else findings.push('<div class="v39-finding is-warn"><strong>未设置 exp</strong><span>Token 没有过期时间，建议签发时设置 exp 限制有效期。</span></div>');
        if (Number.isFinite(p.nbf)) {
          if (nowSec < p.nbf) findings.push('<div class="v39-finding is-warn"><strong>尚未生效（nbf）</strong><span>生效时间：' + esc(fmtTs(p.nbf)) + '。</span></div>');
          else findings.push('<div class="v39-finding is-ok"><strong>已生效（nbf）</strong><span>生效时间：' + esc(fmtTs(p.nbf)) + '。</span></div>');
        }
        if (Number.isFinite(p.iat) && p.iat > nowSec + 300) findings.push('<div class="v39-finding is-warn"><strong>签发时间异常（iat）</strong><span>iat 比当前时间晚 ' + esc(String(Math.round((p.iat - nowSec) / 60))) + ' 分钟，注意时钟偏差或伪造可能。</span></div>');
        verifyResult.innerHTML = findings.join('');
        ctx.toast('签名验证通过');
      } catch (e) {
        setBadge('校验失败', 'is-error');
        verifyResult.innerHTML = '<div class="v39-finding is-error"><strong>无法完成验签</strong><span>' + esc(e.message || '请检查密钥格式与算法是否匹配。') + '</span></div>';
      }
    }
    async function loadSample() {
      const now = Math.floor(Date.now() / 1000);
      const payload = { sub: '10086', name: 'CFI Box', role: 'admin', iat: now - 60, exp: now + 3600 };
      const data = b64uText(JSON.stringify(SAMPLE_HEADER)) + '.' + b64uText(JSON.stringify(payload));
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(SAMPLE_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
      input.value = data + '.' + b64uFromBytes(new Uint8Array(sig));
      keyMode.value = 'hmac'; keyEl.value = SAMPLE_SECRET;
      runDecode();
      await verifyToken();
    }
    $('#jwtDecode', root).addEventListener('click', runDecode);
    input.addEventListener('input', K.debounce(runDecode, 240));
    keyMode.addEventListener('change', () => { updateKeyUI(); resetVerify(); });
    keyEl.addEventListener('input', resetVerify);
    $('#jwtVerify', root).addEventListener('click', verifyToken);
    $('#jwtSample', root).addEventListener('click', loadSample);
    $('#jwtClear', root).addEventListener('click', () => { input.value = ''; err.hidden = true; stats.innerHTML = ''; headerEl.textContent = '—'; payloadEl.textContent = '—'; claimsEl.innerHTML = ''; state = null; resetVerify(); input.focus(); });
    $('#jwtCopyPayload', root).addEventListener('click', () => ctx.copy(payloadEl.textContent === '—' ? '' : payloadEl.textContent, 'Payload 已复制'));
    (async () => { try { await loadSample(); } catch (e) { input.value = b64uText(JSON.stringify(SAMPLE_HEADER)) + '.' + b64uText(JSON.stringify({ sub: '10086', name: 'CFI Box', role: 'admin' })) + '.ZGVtbw'; runDecode(); } })();
  };

  /* ======================================================================
     jwtsign — HMAC + RSA / ECDSA / Ed25519 JWT signer
     ====================================================================== */
  BT.jwtsign = function (root, ctx) {
    const now = Math.floor(Date.now() / 1000);
    const samplePayload = JSON.stringify({ sub: '10086', name: 'CFI Box', role: 'admin', iat: now, exp: now + 3600 }, null, 2);
    root.innerHTML = `
      <div class="panel v39">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="jwAlg">签名算法</label><select class="select select-sm" id="jwAlg">
            <optgroup label="HMAC 共享密钥"><option value="HS256" selected>HS256（HMAC-SHA256）</option><option value="HS384">HS384（HMAC-SHA384）</option><option value="HS512">HS512（HMAC-SHA512）</option></optgroup>
            <optgroup label="RSA 私钥"><option value="RS256">RS256（RSASSA-PKCS1-v1_5 + SHA-256）</option><option value="RS384">RS384</option><option value="RS512">RS512</option><option value="PS256">PS256（RSA-PSS + SHA-256）</option><option value="PS384">PS384</option><option value="PS512">PS512</option></optgroup>
            <optgroup label="ECDSA 私钥"><option value="ES256">ES256（P-256 + SHA-256）</option><option value="ES384">ES384（P-384 + SHA-384）</option></optgroup>
            <optgroup label="EdDSA 私钥"><option value="EdDSA">EdDSA（Ed25519）</option></optgroup>
          </select></div>
          <label class="switch" for="jwAutoIat"><input type="checkbox" id="jwAutoIat" checked><span class="switch-track" aria-hidden="true"></span><span>自动写入 iat</span></label>
          <div class="field opt-field"><label class="field-label" for="jwExp">有效期（分钟） <span>0 = 不自动写 exp</span></label><input class="input input-sm input-num" id="jwExp" type="number" min="0" step="1" value="60" style="width:96px"></div>
        </div>
        <div class="io-2col">
          <div class="field">
            <label class="field-label" for="jwPayload">Payload（JSON 对象）</label>
            <textarea class="textarea textarea-mono textarea-lg" id="jwPayload" spellcheck="false" placeholder='{"sub":"10086","name":"Box"}'>${esc(samplePayload)}</textarea>
          </div>
          <div class="field">
            <div class="panel-row"><label class="field-label" id="jwKeyLabel" for="jwSecret">签名密钥（Secret） <span>只在当前页面内存中使用</span></label><button class="btn btn-ghost btn-xs" type="button" id="jwGenKey" hidden>生成演示密钥对</button></div>
            <textarea class="textarea textarea-mono" id="jwSecret" rows="4" spellcheck="false" autocomplete="off" placeholder="输入你的 HMAC 密钥">cfi-ccwu-cc-secret</textarea>
            <div id="jwPubWrap" hidden style="margin-top:10px">
              <div class="panel-row"><label class="field-label" for="jwPubOut">演示公钥（可粘贴到 JWT 解码 / 验签工具）</label><button class="btn btn-ghost btn-xs" type="button" id="jwPubCopy">复制公钥</button></div>
              <textarea class="textarea textarea-mono" id="jwPubOut" rows="4" readonly spellcheck="false"></textarea>
            </div>
            <div class="field" style="margin-top:12px">
              <label class="field-label" for="jwOut">生成的 JWT</label>
              <textarea class="textarea textarea-mono" id="jwOut" readonly rows="5" placeholder="签名后的 JWT 会显示在这里"></textarea>
            </div>
          </div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="jwRun">签名并生成 JWT</button>
          <button class="btn btn-secondary btn-sm" type="button" id="jwCopy">复制 JWT</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jwSample">恢复示例</button>
          <span class="hint" id="jwStatus"></span>
        </div>
        <div class="alert alert-error" id="jwError" hidden></div>
        <div class="stat-tiles" id="jwStats" hidden></div>
        <div id="jwDecoded"></div>
        <p class="panel-note"><strong>签名方式：</strong>HS* 使用 HMAC 共享密钥；RS* / PS* / ES* / EdDSA 使用 PKCS#8 私钥 PEM（<code>-----BEGIN PRIVATE KEY-----</code>），可用「生成演示密钥对」现场生成。全部使用浏览器 Web Crypto 在本机完成，密钥和内容不会上传；仅用于开发调试，请勿在公共电脑输入生产私钥。签名后的 Token 可粘贴到 <a href="/jwt">JWT 解码与验签</a> 用对应公钥验证。</p>
      </div>`;
    const err = $('#jwError', root), out = $('#jwOut', root), algSel = $('#jwAlg', root), secretEl = $('#jwSecret', root), keyLabel = $('#jwKeyLabel', root), pubWrap = $('#jwPubWrap', root), pubOut = $('#jwPubOut', root), statusEl = $('#jwStatus', root);
    function showErr(msg) { if (!msg) { err.hidden = true; err.textContent = ''; return; } err.textContent = msg; err.hidden = false; }
    function keyMode() { return String(algSel.value).startsWith('HS') ? 'hmac' : 'asym'; }
    function updateKeyUI(fillDefault) {
      if (keyMode() === 'hmac') {
        keyLabel.innerHTML = '签名密钥（Secret） <span>只在当前页面内存中使用</span>';
        secretEl.rows = 2; secretEl.placeholder = '输入你的 HMAC 密钥';
        $('#jwGenKey', root).hidden = true; pubWrap.hidden = true;
        if (fillDefault) secretEl.value = 'cfi-ccwu-cc-secret';
      } else {
        keyLabel.innerHTML = '私钥（PKCS#8 PEM） <span>-----BEGIN PRIVATE KEY-----，只在当前页面内存中使用</span>';
        secretEl.rows = 7; secretEl.placeholder = '-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----';
        $('#jwGenKey', root).hidden = false;
        if (fillDefault) { secretEl.value = ''; pubWrap.hidden = true; pubOut.value = ''; }
      }
    }
    async function generateDemoKey() {
      const alg = algSel.value, info = jwtAlgInfo(alg);
      if (!info || info.family === 'hmac') return null;
      const subtle = crypto.subtle;
      let genAlg;
      if (info.family === 'rsa') genAlg = { name: info.importAlg.name, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: info.hash };
      else if (info.family === 'ec') genAlg = { name: 'ECDSA', namedCurve: info.namedCurve };
      else genAlg = { name: 'Ed25519' };
      const kp = await subtle.generateKey(genAlg, true, ['sign', 'verify']);
      const privDer = new Uint8Array(await subtle.exportKey('pkcs8', kp.privateKey));
      const pubDer = new Uint8Array(await subtle.exportKey('spki', kp.publicKey));
      const privPem = bytesToPem('PRIVATE KEY', privDer);
      const pubPem = bytesToPem('PUBLIC KEY', pubDer);
      secretEl.value = privPem;
      return { privPem: privPem, pubPem: pubPem };
    }
    function applyKeyPair(kp) {
      if (!kp) return;
      secretEl.value = kp.privPem;
      pubOut.value = kp.pubPem;
      pubWrap.hidden = false;
    }
    async function run() {
      showErr(''); $('#jwDecoded', root).innerHTML = ''; $('#jwStats', root).hidden = true; statusEl.textContent = '';
      try {
        const alg = algSel.value;
        const info = jwtAlgInfo(alg);
        if (!info) throw new Error('不支持的签名算法：' + alg);
        let payload;
        try { payload = JSON.parse($('#jwPayload', root).value); }
        catch (e) { throw new Error('Payload 不是合法 JSON：' + e.message); }
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Payload 必须是 JSON 对象（{ ... }）。');
        const nowSec = Math.floor(Date.now() / 1000);
        if ($('#jwAutoIat', root).checked && payload.iat == null) payload.iat = nowSec;
        const expMin = Number($('#jwExp', root).value);
        if (expMin > 0 && payload.exp == null) payload.exp = (Number(payload.iat) || nowSec) + Math.round(expMin * 60);
        const header = { alg: alg, typ: 'JWT' };
        const h64 = b64uText(JSON.stringify(header));
        const p64 = b64uText(JSON.stringify(payload));
        const data = h64 + '.' + p64;
        const subtle = crypto.subtle;
        let sig;
        if (info.family === 'hmac') {
          const secret = secretEl.value;
          if (!secret) throw new Error('请输入签名密钥（Secret）。');
          const key = await subtle.importKey('raw', new TextEncoder().encode(secret), info.importAlg, false, ['sign']);
          sig = new Uint8Array(await subtle.sign(info.signAlg, key, new TextEncoder().encode(data)));
        } else {
          const privPem = secretEl.value.trim();
          if (!privPem) throw new Error('请粘贴 PKCS#8 私钥 PEM，或点击「生成演示密钥对」。');
          const der = pemBlockDer(privPem, 'PRIVATE KEY');
          let key;
          try { key = await subtle.importKey('pkcs8', der, info.importAlg, false, ['sign']); }
          catch (e) { throw new Error('私钥导入失败：请确认它是 PKCS#8 PEM 且与 ' + alg + ' 算法匹配（' + (e.message || '格式不符') + '）。'); }
          sig = new Uint8Array(await subtle.sign(info.signAlg, key, new TextEncoder().encode(data)));
        }
        const token = data + '.' + b64uFromBytes(sig);
        out.value = token;
        $('#jwStats', root).hidden = false;
        $('#jwStats', root).innerHTML = K.statTiles([
          ['算法', alg, info.family === 'hmac' ? 'HMAC 共享密钥' : '非对称私钥签名'],
          ['Token 长度', token.length + ' 字符', '签名 ' + sig.length + ' 字节'],
          ['签发时间', payload.iat ? new Date(payload.iat * 1000).toLocaleString('zh-CN') : '未设置', 'iat'],
          ['过期时间', payload.exp ? new Date(payload.exp * 1000).toLocaleString('zh-CN') : '未设置', 'exp'],
        ], 0);
        $('#jwDecoded', root).innerHTML = `<div class="v27-grid-2" style="margin-top:12px"><div><div class="micro-label">HEADER</div><pre class="v27-pre">${esc(JSON.stringify(header, null, 2))}</pre></div><div><div class="micro-label">PAYLOAD</div><pre class="v27-pre">${esc(JSON.stringify(payload, null, 2))}</pre></div></div>`;
        statusEl.textContent = info.family === 'hmac' ? '已用 HMAC 本机签名' : '已用非对称私钥本机签名；可复制公钥到 /jwt 验签';
        ctx.toast('JWT 已生成');
      } catch (e) {
        out.value = ''; showErr(e.message || 'JWT 生成失败。');
      }
    }
    let keyGeneration = 0;
    async function switchAlg() {
      const asym = keyMode() === 'asym';
      if (!asym) { updateKeyUI(true); run(); return; }
      updateKeyUI(true);
      const my = ++keyGeneration;
      statusEl.textContent = '正在生成演示密钥对…';
      try {
        const kp = await generateDemoKey();
        if (my !== keyGeneration) return;
        applyKeyPair(kp);
        if (kp) { statusEl.textContent = '已生成演示密钥对，正在签名…'; await run(); }
      } catch (e) {
        if (my !== keyGeneration) return;
        statusEl.textContent = '';
        showErr('生成演示密钥对失败：' + (e && e.message ? e.message : '当前浏览器可能不支持该算法') + '。你仍可粘贴自己的 PKCS#8 私钥。');
      }
    }
    algSel.addEventListener('change', switchAlg);
    secretEl.addEventListener('input', () => { keyGeneration++; pubWrap.hidden = true; pubOut.value = ''; statusEl.textContent = ''; });
    $('#jwGenKey', root).addEventListener('click', async () => {
      showErr(''); statusEl.textContent = '正在生成演示密钥对…';
      const my = ++keyGeneration;
      try {
        const kp = await generateDemoKey();
        if (my !== keyGeneration) return;
        applyKeyPair(kp);
        if (kp) { statusEl.textContent = '已生成演示密钥对'; await run(); }
      }
      catch (e) {
        if (my !== keyGeneration) return;
        statusEl.textContent = ''; showErr('生成演示密钥对失败：' + (e && e.message ? e.message : '当前浏览器不支持该算法'));
      }
    });
    $('#jwPubCopy', root).addEventListener('click', () => { if (!pubOut.value) return ctx.toast('没有可复制的公钥'); ctx.copy(pubOut.value, '公钥已复制'); });
    $('#jwRun', root).addEventListener('click', run);
    $('#jwCopy', root).addEventListener('click', () => { if (!out.value) { ctx.toast('请先生成 JWT'); return; } ctx.copy(out.value, 'JWT 已复制'); });
    $('#jwSample', root).addEventListener('click', async () => {
      const n = Math.floor(Date.now() / 1000);
      $('#jwPayload', root).value = JSON.stringify({ sub: '10086', name: 'CFI Box', role: 'admin', iat: n, exp: n + 3600 }, null, 2);
      algSel.value = 'HS256'; $('#jwExp', root).value = '60';
      updateKeyUI(true);
      await run();
    });
    updateKeyUI(false);
    run();
  };
})();