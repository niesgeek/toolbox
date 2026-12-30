/* ==========================================================================
   cfi.ccwu.cc — DNS Workbench (/dns) v3.1.0
   Records ledger + 3-resolver propagation + CNAME chain + NS/SOA + DNSSEC
   + SPF/DMARC/DKIM/MX & delivery-security checks + export. Browser-only DoH.
   ========================================================================== */
(function () {
  'use strict';

  const BT = window.BoxTools = window.BoxTools || {};
  const VERSION = '3.1.0';
  const STORE_RECENT = 'boxwz.dnsw.recent.v1';
  const STORE_DKIM = 'boxwz.dnsw.dkimsel.v1';
  const CORE_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA'];
  const EXTRA_TYPES = ['SRV', 'PTR', 'HTTPS', 'SVCB', 'TLSA', 'SSHFP', 'DS', 'DNSKEY'];
  const TYPES = ['ALL'].concat(CORE_TYPES, EXTRA_TYPES);
  const PROP_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA', 'SRV', 'PTR', 'HTTPS', 'SVCB', 'TLSA', 'SSHFP', 'DS', 'DNSKEY'];
  const TYPE_DESC = {
    ALL: '8 类常用记录一次铺开', A: 'IPv4 地址', AAAA: 'IPv6 地址', CNAME: '别名指向', MX: '谁在收信 · 优先级',
    TXT: 'SPF / 验证 / 任意文本', NS: '权威服务器委派', SOA: '区域原点与刷新参数', CAA: '谁能签发证书',
    SRV: '服务位置记录', PTR: '反向解析', HTTPS: 'HTTPS / SVCB 服务绑定', SVCB: '服务绑定记录',
    TLSA: 'DANE 证书绑定', SSHFP: 'SSH 主机指纹', DS: 'DNSSEC 委托签名', DNSKEY: 'DNSSEC 公钥'
  };
  const TYPE_NUM = {
    1: 'A', 2: 'NS', 5: 'CNAME', 6: 'SOA', 12: 'PTR', 15: 'MX', 16: 'TXT', 28: 'AAAA', 33: 'SRV',
    43: 'DS', 44: 'SSHFP', 46: 'RRSIG', 48: 'DNSKEY', 52: 'TLSA', 64: 'SVCB', 65: 'HTTPS', 257: 'CAA'
  };
  const STATUS = { 0: 'NOERROR', 1: 'FORMERR', 2: 'SERVFAIL', 3: 'NXDOMAIN', 4: 'NOTIMP', 5: 'REFUSED' };
  const COMMON_DKIM = ['default', 'google', 'selector1', 'selector2', 's1', 's2', 'k1', 'dkim', 'mail', '20230601'];
  const PIX = '<span class="dnsw-px" aria-hidden="true"><i></i><i></i><i></i></span>';

  const RESOLVERS = [
    {
      id: 'alidns', name: '阿里 AliDNS', short: 'ALI', ip: '223.5.5.5', region: '中国',
      url: (n, t, o) => 'https://dns.alidns.com/resolve?name=' + encodeURIComponent(n) + '&type=' + encodeURIComponent(t) + (o && o.do ? '&do=1' : '')
    },
    {
      id: 'google', name: 'Google DNS', short: 'GOOG', ip: '8.8.8.8', region: '全球',
      url: (n, t, o) => 'https://dns.google/resolve?name=' + encodeURIComponent(n) + '&type=' + encodeURIComponent(t) + (o && o.do ? '&do=1' : '') + (o && o.cd ? '&cd=1' : '')
    },
    {
      id: 'cloudflare', name: 'Cloudflare', short: 'CF', ip: '1.1.1.1', region: '全球',
      url: (n, t, o) => 'https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(n) + '&type=' + encodeURIComponent(t) + '&ct=application/dns-json' + (o && o.do ? '&do=1' : '')
    },
    {
      id: 'quad9', name: 'Quad9', short: 'Q9', ip: '9.9.9.9', region: '隐私 · 全球', opt: true,
      url: (n, t) => 'https://dns.quad9.net:5053/dns-query?name=' + encodeURIComponent(n) + '&type=' + encodeURIComponent(t)
    },
    {
      id: 'adguard', name: 'AdGuard DNS', short: 'AG', ip: '94.140.14.14', region: '隐私 · 全球', opt: true,
      url: (n, t) => 'https://dns.adguard-dns.com/resolve?name=' + encodeURIComponent(n) + '&type=' + encodeURIComponent(t)
    }
  ];
  function coreResolvers() { return RESOLVERS.filter((x) => !x.opt); }
  function activeResolvers() { return state.propExt ? RESOLVERS : coreResolvers(); }

  /* ---------- tiny helpers ---------- */
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cleanName = (n) => String(n || '').trim().replace(/\.+$/, '').toLowerCase();
  const prettyTarget = (t) => (String(t || '').toLowerCase() === 'cfi.ccwu.cc' ? 'cfi.ccwu.cc' : String(t || ''));
  const uniq = (arr) => Array.from(new Set(arr));
  const sleep = (ms) => new Promise((r) => window.setTimeout(r, ms));

  function statusName(code) {
    if (code === -1) return 'UNREACHABLE';
    return STATUS[code] || ('STATUS ' + code);
  }
  function ttlHuman(sec) {
    const n = Number(sec);
    if (!Number.isFinite(n) || n <= 0) return '';
    if (n < 60) return n + 's';
    if (n < 3600) return Math.round(n / 60) + 'm';
    if (n < 86400) { const h = Math.floor(n / 3600), m = Math.round((n % 3600) / 60); return h + 'h' + (m ? ' ' + m + 'm' : ''); }
    const d = Math.floor(n / 86400), h = Math.round((n % 86400) / 3600);
    return d + 'd' + (h ? ' ' + h + 'h' : '');
  }
  function fakeErr(msg) { return { status: -1, statusName: 'UNREACHABLE', ok: false, error: msg, answers: [], authority: [], rrsigs: [], raw: null, ms: 0, ad: false, tc: false, cd: false }; }
  function friendlyNetErr(e) {
    const m = String((e && e.message) || e || '');
    if (e && e.name === 'AbortError') return '请求超时';
    if (/HTTP 429/.test(m)) return '接口限流';
    if (/HTTP /.test(m)) return 'HTTP 错误';
    if (/BAD_JSON/.test(m)) return '响应格式异常';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return '网络无法连接';
    return '解析器不可用';
  }

  /* ---------- IP / domain validation ---------- */
  function parseIPv4(s) {
    if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(s)) return null;
    const p = s.split('.').map(Number);
    if (p.some((n) => n < 0 || n > 255)) return null;
    return p.join('.');
  }
  function parseIPv6(s) {
    if (!s || !s.includes(':') || !/^[0-9a-fA-F:.]+$/.test(s)) return null;
    try {
      const h = new URL('http://[' + s + ']').hostname;
      const ip = h.replace(/^\[|\]$/g, '').toLowerCase();
      if (!ip.includes(':')) return null;
      return ip;
    } catch (e) { return null; }
  }
  function expandIPv6(ip) {
    if (ip.includes('::')) {
      const parts = ip.split('::');
      const a = parts[0] ? parts[0].split(':') : [];
      const b = parts[1] ? parts[1].split(':') : [];
      const fill = Math.max(0, 8 - a.length - b.length);
      return a.concat(Array(fill).fill('0'), b).map((x) => x.padStart(4, '0')).join(':');
    }
    return ip.split(':').map((x) => x.padStart(4, '0')).join(':');
  }
  function reverseIPv4(ip) { return ip.split('.').reverse().join('.') + '.in-addr.arpa'; }
  function reverseIPv6(ip) {
    const groups = expandIPv6(ip).split(':');
    const nib = [];
    groups.forEach((g) => { const s = g.padStart(4, '0'); nib.push(s[3], s[2], s[1], s[0]); });
    return nib.reverse().join('.') + '.ip6.arpa';
  }
  function normalizeInput(raw) {
    let s = String(raw == null ? '' : raw).trim();
    if (!s) return { kind: 'empty' };
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) { try { s = new URL(s).hostname; } catch (e) { return { kind: 'invalid' }; } }
    s = s.replace(/^[^@]*@/, '');
    if (s.startsWith('[')) s = s.replace(/^\[|\](:\d+)?$/g, '');
    else if (/:\d+$/.test(s) && (s.match(/:/g) || []).length === 1) s = s.replace(/:\d+$/, '');
    const v4 = parseIPv4(s);
    if (v4) return { kind: 'ip', ip: v4, ptr: reverseIPv4(v4), display: v4 };
    const v6 = parseIPv6(s);
    if (v6) return { kind: 'ip', ip: v6, ptr: reverseIPv6(v6), display: v6 };
    s = s.split(/[\/?#]/)[0].replace(/\.+$/, '').toLowerCase();
    if (/[^\x00-\x7f]/.test(s)) { try { s = new URL('http://' + s).hostname.replace(/\.+$/, '').toLowerCase(); } catch (e) { return { kind: 'invalid' }; } }
    if (!s || s.length > 253 || !s.includes('.')) return { kind: 'invalid' };
    const labels = s.split('.');
    if (labels.some((l) => !l || l.length > 63 || !/^[a-z0-9_](?:[a-z0-9_-]*[a-z0-9_])?$/.test(l))) return { kind: 'invalid' };
    return { kind: 'domain', domain: s, display: s };
  }
  function normalizeSelector(v) {
    const s = String(v || '').trim().toLowerCase();
    if (!s || !/^[a-z0-9](?:[a-z0-9_-]{0,61}[a-z0-9])?$/.test(s)) return '';
    return s;
  }

  /* ---------- DNS record helpers ---------- */
  function decodeTxt(data) {
    const s = String(data == null ? '' : data).trim();
    if (!s.startsWith('"')) return s;
    const out = []; const re = /"((?:[^"\\]|\\.)*)"/g; let m;
    while ((m = re.exec(s))) out.push(m[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\'));
    return out.length ? out.join('') : s;
  }
  function normalizeAnswers(list, fallbackName) {
    return (Array.isArray(list) ? list : []).filter((a) => a && typeof a.data === 'string').map((a) => {
      const tn = TYPE_NUM[Number(a.type)] || ('TYPE' + (a.type == null ? '?' : a.type));
      return { name: cleanName(a.name || fallbackName), type: Number(a.type) || 0, typeName: tn, ttl: Number(a.TTL != null ? a.TTL : (a.ttl != null ? a.ttl : 0)) || 0, data: String(a.data) };
    });
  }
  function answersOf(res, type) {
    if (!res || !res.answers) return [];
    return res.answers.filter((a) => a.typeName === type);
  }
  function parseTags(record) {
    const tags = {};
    String(record || '').split(';').forEach((part) => {
      const i = part.indexOf('=');
      if (i > 0) tags[part.slice(0, i).trim().toLowerCase()] = part.slice(i + 1).trim();
    });
    return tags;
  }
  function parseMX(data) {
    const p = String(data || '').trim().split(/\s+/);
    const pref = parseInt(p.shift(), 10);
    let host = cleanName(p.join(' '));
    if (host === '.' || host === '') host = '.';
    return { pref: Number.isFinite(pref) ? pref : 0, host, raw: String(data) };
  }
  function parseSOA(data) {
    const p = String(data || '').trim().split(/\s+/);
    if (p.length < 7) return { raw: String(data), mname: '', rname: '', serial: '', refresh: 0, retry: 0, expire: 0, minimum: 0 };
    return {
      raw: String(data), mname: cleanName(p[0]), rname: cleanName(p[1]), serial: p[2],
      refresh: Number(p[3]) || 0, retry: Number(p[4]) || 0, expire: Number(p[5]) || 0, minimum: Number(p[6]) || 0
    };
  }
  function rnameEmail(r) {
    const s = cleanName(r); const i = s.indexOf('.');
    return i > 0 ? s.slice(0, i) + '@' + s.slice(i + 1) : s;
  }
  function serialHint(serial) {
    const s = String(serial || '');
    if (!/^\d{10}$/.test(s)) return '';
    const y = +s.slice(0, 4), m = +s.slice(4, 6), d = +s.slice(6, 8), n = +s.slice(8, 10);
    if (y < 2000 || y > 2099 || m < 1 || m > 12 || d < 1 || d > 31) return '';
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d) return '';
    return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0') + ' · 序号 ' + String(n).padStart(2, '0');
  }
  function parseCAA(data) {
    const p = String(data || '').trim().split(/\s+/);
    const flags = p.shift() || '0'; const tag = p.shift() || '';
    let value = p.join(' ').replace(/^"|"$/g, '').replace(/\\"/g, '"');
    return { flags: Number(flags) || 0, tag, value, raw: String(data) };
  }
  function parseSRV(data) {
    const p = String(data || '').trim().split(/\s+/);
    return { priority: p[0] || '', weight: p[1] || '', port: p[2] || '', target: cleanName(p.slice(3).join(' ')), raw: String(data) };
  }
  function parseDS(data) {
    const p = String(data || '').trim().split(/\s+/);
    return { keyTag: parseInt(p[0], 10) || 0, alg: parseInt(p[1], 10) || 0, digestType: parseInt(p[2], 10) || 0, digest: p.slice(3).join(''), raw: String(data) };
  }
  function b64ToBytes(b64) {
    try {
      const bin = atob(String(b64 || '').replace(/\s+/g, ''));
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return arr;
    } catch (e) { return null; }
  }
  function computeKeyTag(flags, proto, alg, keyB64) {
    const key = b64ToBytes(keyB64);
    if (!key) return null;
    const bytes = [(flags >> 8) & 255, flags & 255, proto & 255, alg & 255];
    for (let i = 0; i < key.length; i++) bytes.push(key[i]);
    let ac = 0;
    for (let i = 0; i < bytes.length; i++) ac += (i & 1) ? bytes[i] : (bytes[i] << 8);
    ac += (ac >> 16) & 0xffff;
    return ac & 0xffff;
  }
  function parseDnskey(data) {
    const p = String(data || '').trim().split(/\s+/);
    const flags = parseInt(p[0], 10) || 0, proto = parseInt(p[1], 10) || 3, alg = parseInt(p[2], 10) || 0;
    const key = p.slice(3).join('');
    const keyTag = computeKeyTag(flags, proto, alg, key);
    return { flags, proto, alg, key, keyTag, role: (flags & 0x0100) !== 0 ? 'KSK' : 'ZSK', raw: String(data) };
  }
  function derRead(buf, pos) {
    if (pos == null || pos >= buf.length) return null;
    pos = pos + 1; // skip tag
    if (pos >= buf.length) return null;
    let len = buf[pos++];
    if (len & 0x80) {
      const n = len & 0x7f;
      if (n === 0 || n > 4) return null;
      len = 0;
      for (let i = 0; i < n; i++) { if (pos >= buf.length) return null; len = (len << 8) | buf[pos++]; }
    }
    const start = pos, end = pos + len;
    if (end > buf.length) return null;
    return { start, end };
  }
  function rsaBitsFromSpki(bytes) {
    if (!bytes || bytes.length < 24) return 0;
    const seq = derRead(bytes, 0); if (!seq) return 0;
    const alg = derRead(bytes, seq.start); if (!alg) return 0;
    const bit = derRead(bytes, alg.end); if (!bit || bit.start >= bit.end) return 0;
    const rsa = derRead(bytes, bit.start + 1); if (!rsa) return 0;
    const mod = derRead(bytes, rsa.start); if (!mod) return 0;
    let bits = (mod.end - mod.start) * 8;
    let first = bytes[mod.start];
    if (first === 0) bits -= 8;
    else { let lead = 0; while (lead < 8 && (first & 0x80) === 0) { first = (first << 1) & 0xff; lead++; } bits -= lead; }
    return bits > 0 ? bits : 0;
  }
  function parseDkimRecord(rec) {
    const tags = parseTags(rec);
    const k = String(tags.k || 'rsa').toLowerCase();
    const hasP = Object.prototype.hasOwnProperty.call(tags, 'p');
    const p = hasP ? String(tags.p || '').replace(/\s+/g, '') : '';
    let valid = false, revoked = false, keyType = '', bits = 0;
    if (hasP && !p) revoked = true;
    else if (p) {
      valid = true;
      if (k === 'ed25519') { keyType = 'Ed25519'; bits = 256; }
      else { keyType = 'RSA'; bits = rsaBitsFromSpki(b64ToBytes(p)); }
    }
    return { tags, k, p, hasP, valid, revoked, keyType, bits };
  }
  function dkimKeyLabel(x) {
    if (x.keyType === 'Ed25519') return 'Ed25519';
    if (x.bits) return x.keyType + ' ' + x.bits + ' 位';
    return x.keyType || '公钥';
  }
  function classifyTxt(text) {
    const low = String(text || '').trim().toLowerCase();
    if (/^v=spf1(?:\s|$)/.test(low)) return 'SPF';
    if (/^v=dmarc1(?:\s*;|\s|$)/.test(low)) return 'DMARC';
    if (/^v=dkim1(?:\s*;|\s|$)/.test(low)) return 'DKIM';
    if (/^v=stsv1(?:\s*;|\s|$)/.test(low)) return 'MTA-STS';
    if (/^v=tlsrptv1(?:\s*;|\s|$)/.test(low)) return 'TLS-RPT';
    if (/^v=bimi1(?:\s*;|\s|$)/.test(low)) return 'BIMI';
    if (/site-verification|domain-verification|_domainkey|verification|^ms=|facebook-domain|apple-domain|atlassian-domain|docker-verification|cisco-ci|databank-domain|canva-site|^asv=|zoom-verification|^google-site/.test(low)) return '验证';
    return '';
  }
  const MX_PROVIDERS = [
    [/\.google\.com$|\.googlemail\.com$|google\.com$/, 'Google Workspace'],
    [/protection\.outlook\.com$|protection\.microsoft\.com$|outlook\.com$/, 'Microsoft 365'],
    [/\.mx\.cloudflare\.net$|\.inbound\.cf-emailsecurity\.net$|cloudflare\.net$/, 'Cloudflare Email Routing'],
    [/\.zoho\.(?:com|eu|in|com\.au|jp)$/, 'Zoho Mail'],
    [/\.mxhichina\.com$|\.aliyun\.com$|\.mx\.aliyun\.com$|qiye\.aliyun\.com$/, '阿里企业邮箱'],
    [/\.exmail\.qq\.com$|\.qq\.com$|\.tencent\.com$|bizmx\.qq\.com$/, '腾讯企业邮箱'],
    [/\.qiye\.163\.com$|\.163\.com$|\.126\.com$|\.yeah\.net$/, '网易企业邮箱'],
    [/messagingengine\.com$|fastmail\.com$/, 'Fastmail'],
    [/protonmail\.ch$|proton\.me$|protonmail\.com$/, 'Proton Mail'],
    [/amazonses\.com$|awsapps\.com$|amazon\.com$/, 'Amazon SES / WorkMail'],
    [/yandex\.net$|yandex\.ru$/, 'Yandex Mail'],
    [/privateemail\.com$/, 'Namecheap Private Email'],
    [/\.ovh\.net$|ovh\.com$/, 'OVH Mail'],
    [/gandi\.net$/, 'Gandi Mail']
  ];
  function guessMxProvider(host) {
    const h = cleanName(host);
    if (!h || h === '.') return '';
    for (let i = 0; i < MX_PROVIDERS.length; i++) if (MX_PROVIDERS[i][0].test(h)) return MX_PROVIDERS[i][1];
    return '';
  }
  const NS_PROVIDERS = [
    [/\.ns\.cloudflare\.com$|\.cloudflare\.com$/, 'Cloudflare DNS'],
    [/\.dnspod\.net$|dnspod\.com$/, 'DNSPod / 腾讯云 DNS'],
    [/\.hichina\.com$|\.alidns\.com$|\.aliyun\.com$/, '阿里云 DNS'],
    [/\.awsdns-\d+\.(?:com|net|org|co\.uk)$|awsdns/, 'AWS Route 53'],
    [/\.googledomains\.com$|\.google\.com$/, 'Google Cloud DNS'],
    [/\.azure-dns\.(?:com|net|org)$/, 'Azure DNS'],
    [/\.domaincontrol\.com$|\.registrar-servers\.com$/, 'GoDaddy / Namecheap DNS'],
    [/\.gandi\.net$/, 'Gandi DNS'],
    [/\.digitalocean\.com$/, 'DigitalOcean DNS'],
    [/\.linode\.com$/, 'Linode DNS'],
    [/\.he\.net$|\.hurricane\.he\.net$/, 'Hurricane Electric'],
    [/\.cloudns\.net$/, 'ClouDN'],
    [/\.name\.com$/, 'Name.com DNS'],
    [/\.dnsimple\.com$/, 'DNSimple']
  ];
  function guessNsProvider(list) {
    const names = list.join(' ').toLowerCase();
    const out = [];
    for (let i = 0; i < NS_PROVIDERS.length; i++) if (NS_PROVIDERS[i][0].test(names)) out.push(NS_PROVIDERS[i][1]);
    return uniq(out).join(' / ');
  }

  /* ---------- DoH client ---------- */
  const DOH_PROXY = '/api/domain/doh';
  let directCooldownUntil = 0;
  const activeControllers = new Set();
  async function fetchJSON(url, ms, headers) {
    const ctl = new AbortController();
    activeControllers.add(ctl);
    const timer = window.setTimeout(() => { try { ctl.abort(); } catch (e) {} }, ms || 6000);
    try {
      const r = await fetch(url, {
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctl.signal,
        headers: headers || { Accept: 'application/dns-json' }
      });
      const text = await r.text();
      if (!r.ok) throw new Error('HTTP ' + r.status);
      try { return JSON.parse(text); } catch (e) { throw new Error('BAD_JSON'); }
    } finally {
      window.clearTimeout(timer);
      activeControllers.delete(ctl);
    }
  }
  function makeClient() {
    const cache = new Map();
    const stats = { http: 0 };
    function shapeResult(ep, raw, name, started, via, viaProxy) {
      const status = typeof raw.Status === 'number' ? raw.Status : -1;
      const all = normalizeAnswers(raw.Answer, name);
      const rrsigs = all.filter((a) => a.typeName === 'RRSIG');
      const answers = all.filter((a) => a.typeName !== 'RRSIG');
      const authority = normalizeAnswers(raw.Authority, name);
      return {
        res: ep, ok: status === 0 || status === 3, status, statusName: statusName(status),
        answers, rrsigs, authority, raw,
        ms: Math.max(1, Math.round(performance.now() - started)),
        ad: raw.AD === true, tc: raw.TC === true, cd: raw.CD === true,
        error: status === -1 ? '响应格式异常' : null, via, viaProxy: !!viaProxy
      };
    }
    function unreachable(ep, started, error) {
      return {
        res: ep, ok: false, status: -1, statusName: 'UNREACHABLE', answers: [], rrsigs: [], authority: [], raw: null,
        ms: Math.max(1, Math.round(performance.now() - started)), ad: false, tc: false, cd: false,
        error, via: ep.name, viaProxy: false
      };
    }
    async function queryResolver(epId, name, type, opts) {
      opts = opts || {};
      const ep = RESOLVERS.find((x) => x.id === epId) || RESOLVERS[0];
      const started = performance.now();
      stats.http++;
      const budget = opts.timeout || 7000;
      let directErr = null;
      if (Date.now() >= directCooldownUntil) {
        try {
          const raw = await fetchJSON(ep.url(name, type, opts), Math.min(1800, budget));
          if (raw && typeof raw.Status === 'number') return shapeResult(ep, raw, name, started, ep.name, false);
          directErr = new Error('BAD_JSON');
        } catch (e) { directErr = e; }
      }
      let proxyErr = null;
      try {
        const left = Math.max(1600, budget - Math.round(performance.now() - started));
        const proxyUrl = DOH_PROXY + '?name=' + encodeURIComponent(name) + '&type=' + encodeURIComponent(type) +
          '&resolver=' + encodeURIComponent(ep.id) + (opts.do ? '&do=1' : '') + (opts.cd ? '&cd=1' : '');
        const raw = await fetchJSON(proxyUrl, Math.min(left, 9000), { Accept: 'application/json' });
        if (raw && typeof raw.Status === 'number') {
          /* 直连失败但同源兜底可用：本页后续查询先跳过直连，减少无谓等待与失败请求 */
          if (directErr) directCooldownUntil = Date.now() + 120000;
          return shapeResult(ep, raw, name, started, ep.name + ' · Worker 兜底', true);
        }
        proxyErr = new Error('BAD_JSON');
      } catch (e) { proxyErr = e; }
      return unreachable(ep, started, directErr ? (friendlyNetErr(directErr) + ' · 同源兜底不可用') : friendlyNetErr(proxyErr));
    }
    function dohQuery(name, type, opts) {
      opts = opts || {};
      const key = String(name).toLowerCase() + '|' + String(type).toUpperCase() + (opts.do ? '|do' : '') + (opts.cd ? '|cd' : '');
      if (cache.has(key)) return cache.get(key);
      const run = (async () => {
        const deadline = Date.now() + (opts.deadline || 12000);
        let last = null;
        const fallback = coreResolvers();
        for (let i = 0; i < fallback.length; i++) {
          const left = deadline - Date.now();
          if (left < 220) break;
          const ep = fallback[i];
          const r = await queryResolver(ep.id, name, type, Object.assign({}, opts, { timeout: Math.min(opts.timeout || 5000, left) }));
          last = r;
          if (r.ok) return r;
        }
        if (last) return last;
        return Object.assign(fakeErr('所有解析器不可用'), { res: fallback[0], via: fallback[0].name });
      })();
      cache.set(key, run);
      return run;
    }
    return { queryResolver, dohQuery, stats };
  }
  function isUnavailable(res) {
    return !res || res.status === -1 || (!!res.error && (!res.answers || !res.answers.length));
  }

  /* ---------- storage ---------- */
  function loadRecent() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORE_RECENT) || '[]');
      return Array.isArray(arr) ? arr.filter((x) => x && typeof x.q === 'string').slice(0, 8) : [];
    } catch (e) { return []; }
  }
  function saveRecent() { try { localStorage.setItem(STORE_RECENT, JSON.stringify(state.recent.slice(0, 8))); } catch (e) {} }
  function loadCustomSelectors() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORE_DKIM) || '[]');
      return Array.isArray(arr) ? arr.map(normalizeSelector).filter(Boolean).slice(0, 5) : [];
    } catch (e) { return []; }
  }
  function saveCustomSelectors() { try { localStorage.setItem(STORE_DKIM, JSON.stringify(state.customSelectors.slice(0, 5))); } catch (e) {} }

  /* ---------- state ---------- */
  const state = {
    destroyed: true, seq: 0, propSeq: 0, client: null, type: 'ALL', activeType: 'ALL', propType: 'A', propExt: false,
    recent: [], customSelectors: [], last: null, stats: { queries: 0, records: 0, probes: 0, ms: [] },
    lastDkimInput: '', dkimMsg: ''
  };

  /* ---------- template ---------- */
  function templateHtml() {
    const typeBtns = TYPES.map((t) => `<button class="dnsw-type-chip${t === 'ALL' ? ' is-active' : ''}" type="button" data-dnsw-type="${t}" aria-pressed="${t === 'ALL' ? 'true' : 'false'}" title="${esc(TYPE_DESC[t] || '')}">${t === 'ALL' ? '全部' : t}</button>`).join('');
    const samples = [
      ['example.com', 'example.com'], ['cloudflare.com', 'cloudflare.com'], ['github.com', 'github.com'],
      ['google.com', 'google.com'], ['cfi.ccwu.cc', 'cfi.ccwu.cc'], ['8.8.8.8', '8.8.8.8']
    ].map(([v, label]) => `<button class="dnsw-chip" type="button" data-dnsw-sample="${esc(v)}">${esc(label)}</button>`).join('');
    const propOpts = PROP_TYPES.map((t) => `<option value="${t}">${t}</option>`).join('');
    return `
<div class="dnsw">
  <section class="dnsw-panel dnsw-query-panel" aria-labelledby="dnswQueryTitle">
    <div class="dnsw-panel-head dnsw-panel-head-tight">
      <div class="dnsw-head-left">
        <div class="dnsw-kicker">cfi.ccwu.cc / DNS WORKBENCH / 3 SOURCES</div>
        <h2 class="dnsw-h2" id="dnswQueryTitle">查一个域名，或者一个 IP</h2>
      </div>
      <span class="dnsw-panel-tag">只读 · 直连优先 · 受阻同源兜底</span>
    </div>
    <form class="dnsw-form" id="dnswForm" novalidate>
      <div class="dnsw-input-row">
        <span class="dnsw-input-glyph" aria-hidden="true">DNS://</span>
        <label class="dnsw-sr" for="dnswInput">域名或 IP 地址</label>
        <input class="dnsw-input" id="dnswInput" type="text" placeholder="example.com / 8.8.8.8" spellcheck="false" autocomplete="off" autocapitalize="off" inputmode="url">
        <button class="btn btn-primary dnsw-submit" id="dnswSubmit" type="submit">解析</button>
      </div>
    </form>
    <div class="dnsw-type-row" id="dnswTypes" role="group" aria-label="记录类型">${typeBtns}</div>
    <div class="dnsw-quick"><span class="dnsw-quick-label">试试</span>${samples}</div>
    <div class="dnsw-history-row">
      <span class="dnsw-quick-label">最近</span>
      <div class="dnsw-history" id="dnswHistory"></div>
      <button class="dnsw-textbtn" id="dnswHistoryClear" type="button" hidden>清空</button>
    </div>
    <div class="dnsw-error" id="dnswError" role="alert" hidden></div>
    <div class="dnsw-loading" id="dnswLoading" role="status" hidden>${PIX}<span id="dnswLoadingText">正在查询公共 DNS…</span></div>
  </section>

  <div class="dnsw-result" id="dnswResult" hidden>
    <section class="dnsw-hero-panel" id="dnswHero" aria-live="polite"></section>

    <section class="dnsw-panel dnsw-state-panel" id="dnswStatePanel" hidden></section>

    <section class="dnsw-panel" id="dnswLedgerPanel">
      <div class="dnsw-sec-head">
        <span class="dnsw-sec-no">03</span><h3 class="dnsw-h3">记录总览</h3>
        <span class="dnsw-sec-note" id="dnswLedgerMeta">—</span>
      </div>
      <div id="dnswLedgerBody"></div>
    </section>

    <section class="dnsw-panel" id="dnswPropPanel" hidden>
      <div class="dnsw-sec-head">
        <span class="dnsw-sec-no">04</span><h3 class="dnsw-h3">解析传播比对</h3>
        <span class="dnsw-sec-note" id="dnswPropScope">3 家公共递归 · TTL 不参与比对</span>
      </div>
      <div class="dnsw-prop-controls">
        <label class="dnsw-prop-label" for="dnswPropType">比对类型</label>
        <select class="dnsw-select" id="dnswPropType">${propOpts}</select>
        <button class="dnsw-btn-mini" type="button" id="dnswPropRun">重新比对</button>
        <label class="dnsw-ext-toggle" title="额外对比 Quad9 与 AdGuard DNS；直连受阻时同样经本站 Worker 同源兜底，部分环境可能显示不可用"><input type="checkbox" id="dnswPropExt"> 扩展对比 +2 家隐私解析器（实验）</label>
        <span class="dnsw-prop-tip">阿里 / Google / Cloudflare 同一时刻观测到的答案</span>
      </div>
      <div id="dnswPropVerdict"></div>
      <div id="dnswPropGrid" class="dnsw-prop-grid"></div>
      <p class="dnsw-fine">公共递归解析器会受缓存 TTL、线路调度与本地拦截影响；CDN / 负载均衡域名返回不同边缘 IP 属正常现象。答案集合（去 TTL 排序）一致只说明当前观测一致，不代表权威区配置一定正确。请求优先由你的浏览器直连各 DoH 接口；直连受阻时回退到本站 Worker（<code>/api/domain/doh</code>）代为查询同一家解析器，边缘最多缓存 5 分钟。</p>
    </section>

    <section class="dnsw-panel dnsw-domain-only" id="dnswChainPanel" hidden>
      <div class="dnsw-sec-head">
        <span class="dnsw-sec-no">05</span><h3 class="dnsw-h3">解析链与 CNAME</h3>
        <span class="dnsw-sec-note">别名逐跳展开 · 最终 A / AAAA</span>
      </div>
      <div id="dnswChainBody" data-dnsw-body></div>
    </section>

    <section class="dnsw-panel dnsw-domain-only" id="dnswNsPanel" hidden>
      <div class="dnsw-sec-head">
        <span class="dnsw-sec-no">06</span><h3 class="dnsw-h3">NS 委派与 SOA 参数</h3>
        <span class="dnsw-sec-note">委派路径 · 权威服务器地址 · 区域刷新参数</span>
      </div>
      <div id="dnswNsBody" data-dnsw-body></div>
    </section>

    <section class="dnsw-panel dnsw-domain-only" id="dnswDnssecPanel" hidden>
      <div class="dnsw-sec-head">
        <span class="dnsw-sec-no">07</span><h3 class="dnsw-h3">DNSSEC 链检查</h3>
        <span class="dnsw-sec-note">DS / DNSKEY / RRSIG / AD 位</span>
      </div>
      <div id="dnswDnssecBody" data-dnsw-body></div>
      <p class="dnsw-fine">只检查 DS / DNSKEY / RRSIG 的存在性、keyTag 匹配与解析器 AD 位，不做密码学验签；「链看起来完整」不等于签名一定有效，完整验证请用 <code>dig +dnssec</code> 或在线 DNSSEC 验证器复核。</p>
    </section>

    <section class="dnsw-panel dnsw-domain-only" id="dnswMailPanel" hidden>
      <div class="dnsw-sec-head">
        <span class="dnsw-sec-no">08</span><h3 class="dnsw-h3">邮件与安全体检</h3>
        <span class="dnsw-sec-note">SPF · DMARC · DKIM · MX · MTA-STS / TLS-RPT / BIMI / CAA</span>
      </div>
      <div id="dnswMailBody" data-dnsw-body></div>
    </section>

    <section class="dnsw-panel" id="dnswExportPanel">
      <div class="dnsw-sec-head">
        <span class="dnsw-sec-no">09</span><h3 class="dnsw-h3">导出、统计与原始回答</h3>
        <span class="dnsw-sec-note">仅存当前浏览器 · 纯本地生成</span>
      </div>
      <div class="dnsw-stats">
        <div class="dnsw-stat"><span>查询次数</span><b id="dnswStatQ">0</b></div>
        <div class="dnsw-stat"><span>当前记录</span><b id="dnswStatRecords">0</b></div>
        <div class="dnsw-stat"><span>DoH 请求</span><b id="dnswStatProbes">0</b></div>
        <div class="dnsw-stat"><span>平均耗时</span><b id="dnswStatMs">0 ms</b></div>
      </div>
      <div class="dnsw-btn-row">
        <button class="btn btn-primary" type="button" id="dnswExportJson">复制 JSON</button>
        <button class="btn btn-ghost" type="button" id="dnswDownloadJson">下载 JSON</button>
        <button class="btn btn-ghost" type="button" id="dnswExportMd">复制 Markdown</button>
        <button class="btn btn-ghost" type="button" id="dnswCopyDig" data-dnsw-copy-dig="1">复制 dig 文本</button>
        <button class="btn btn-ghost" type="button" id="dnswCopyLink">复制分享链接</button>
      </div>
      <div class="dnsw-dig">
        <div class="dnsw-dig-head"><span>DIG STYLE OUTPUT</span><button class="dnsw-copy-mini" type="button" data-dnsw-copy-dig="1">复制</button></div>
        <pre id="dnswDigText">等待查询…</pre>
      </div>
      <details class="dnsw-raw" id="dnswRawBox">
        <summary>原始 DoH 回答（JSON）</summary>
        <div id="dnswRawList"></div>
      </details>
      <p class="dnsw-fine" id="dnswFootnote">本站不保存查询内容；最近查询与自定义 DKIM 选择器仅写入本机 <code>localStorage</code>，可随时清空。公共 DoH 直连受阻时经本站 Worker 同源兜底（最多缓存 5 分钟）。</p>
    </section>
  </div>
</div>`;
  }

  /* ---------- UI helpers ---------- */
  function showQueryError(root, msg) {
    const el = root.querySelector('#dnswError');
    if (!el) return;
    el.innerHTML = '<strong>ERROR</strong>' + esc(msg);
    el.hidden = false;
  }
  function hideQueryError(root) {
    const el = root.querySelector('#dnswError');
    if (el) { el.hidden = true; el.innerHTML = ''; }
  }
  function panelLoading(panelSel, text) {
    const panel = rootRef.querySelector(panelSel); if (!panel) return;
    panel.hidden = false;
    const body = panel.querySelector('[data-dnsw-body]');
    if (body) body.innerHTML = '<div class="dnsw-panel-loading" role="status">' + PIX + esc(text) + '</div>';
  }
  let rootRef = null;
  function panelNote(panelSel, html) {
    const panel = rootRef.querySelector(panelSel); if (!panel) return;
    panel.hidden = false;
    const body = panel.querySelector('[data-dnsw-body]');
    if (body) body.innerHTML = '<div class="dnsw-empty-note">' + html + '</div>';
  }
  function renderHistory(root) {
    const box = root.querySelector('#dnswHistory');
    const clear = root.querySelector('#dnswHistoryClear');
    if (!box) return;
    if (!state.recent.length) {
      box.innerHTML = '<span class="dnsw-muted">暂无记录 · 查过的域名会留在这里</span>';
      if (clear) clear.hidden = true;
      return;
    }
    box.innerHTML = state.recent.map((x, i) => `<button class="dnsw-chip" type="button" data-dnsw-history="${i}" title="再次查询 ${esc(x.q)}">${esc(prettyTarget(x.q))}<em>${esc(x.type || 'ALL')}</em></button>`).join('');
    if (clear) clear.hidden = false;
  }
  function addRecent(target, type, isIp) {
    const key = target + '|' + type;
    state.recent = [{ q: target, type: isIp ? 'PTR' : type, at: Date.now() }].concat(state.recent.filter((x) => (x.q + '|' + (x.type || 'ALL')) !== key)).slice(0, 8);
    saveRecent();
  }
  function updateTypeChips(root) {
    const input = root.querySelector('#dnswInput');
    const isIp = input && normalizeInput(input.value).kind === 'ip';
    const active = isIp ? 'PTR' : (state.activeType || state.type || 'ALL');
    Array.from(root.querySelectorAll('[data-dnsw-type]')).forEach((b) => {
      const t = b.dataset.dnswType;
      const disabled = isIp && t !== 'PTR';
      const on = t === active || (isIp && t === 'PTR');
      b.classList.toggle('is-disabled', disabled);
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-disabled', disabled ? 'true' : 'false');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function syncUrl(target, type, isIp) {
    try {
      const url = new URL(location.href);
      url.searchParams.set('q', target);
      if (isIp) url.searchParams.set('type', 'PTR');
      else if (type === 'ALL') url.searchParams.delete('type');
      else url.searchParams.set('type', type);
      history.replaceState(null, '', url.pathname + (url.search ? url.search : ''));
    } catch (e) {}
  }

  /* ---------- ledger helpers ---------- */
  function collectLedger() {
    const L = state.last;
    const out = { groups: [], total: 0, hit: 0, minTtl: null, missing: [], failed: [] };
    if (!L) return out;
    L.primary.forEach((item) => {
      const ans = answersOf(item.res, item.type);
      if (ans.length) {
        out.groups.push({ type: item.type, answers: ans, status: item.res.status, ms: item.res.ms, resolver: item.res.resolver });
        out.total += ans.length; out.hit++;
        ans.forEach((a) => { if (a.ttl > 0) out.minTtl = out.minTtl == null ? a.ttl : Math.min(out.minTtl, a.ttl); });
      } else if (item.res.status === -1) out.failed.push(item.type);
      else out.missing.push(item.type);
    });
    return out;
  }
  function fmtRecordValue(a) {
    switch (a.typeName) {
      case 'MX': { const p = parseMX(a.data); if (p.host === '.') return { copy: p.pref + ' ' + p.host, html: '<span class="dnsw-badge-mini dnsw-badge-warn">Null MX</span> <span class="dnsw-rec-val">不接收邮件（0 .）</span>' }; return { copy: p.pref + ' ' + p.host, html: `<span class="dnsw-badge-mini">优先 ${esc(p.pref)}</span> <span class="dnsw-rec-val">${esc(p.host)}</span>${p.host !== '.' && guessMxProvider(p.host) ? ` <small class="dnsw-inline-note">${esc(guessMxProvider(p.host))}</small>` : ''}` }; }
      case 'TXT': { const t = decodeTxt(a.data); const tag = classifyTxt(t); return { copy: t, html: (tag ? `<span class="dnsw-badge-mini dnsw-badge-acid">${esc(tag)}</span> ` : '') + `<span class="dnsw-rec-val dnsw-break">${esc(t)}</span>` }; }
      case 'SOA': { const p = parseSOA(a.data); return { copy: a.data, html: `<span class="dnsw-rec-val">${esc(p.mname)} · ${esc(p.rname)} · serial ${esc(p.serial)}</span>` }; }
      case 'CAA': { const p = parseCAA(a.data); return { copy: a.data, html: `<span class="dnsw-badge-mini">${esc(p.tag)}</span> <span class="dnsw-rec-val">${esc(p.value)}</span>` }; }
      case 'SRV': { const p = parseSRV(a.data); return { copy: a.data, html: `<span class="dnsw-badge-mini">${esc(p.priority)} ${esc(p.weight)} ${esc(p.port)}</span> <span class="dnsw-rec-val">${esc(p.target)}</span>` }; }
      case 'DS': { const p = parseDS(a.data); return { copy: a.data, html: `<span class="dnsw-badge-mini">keyTag ${esc(p.keyTag)}</span> <span class="dnsw-badge-mini">alg ${esc(p.alg)}</span> <span class="dnsw-badge-mini">digest ${esc(p.digestType)}</span> <span class="dnsw-rec-val dnsw-break">${esc(p.digest)}</span>` }; }
      case 'DNSKEY': { const p = parseDnskey(a.data); return { copy: a.data, html: `<span class="dnsw-badge-mini dnsw-badge-acid">${esc(p.role)}</span> <span class="dnsw-badge-mini">alg ${esc(p.alg)}</span> <span class="dnsw-badge-mini">keyTag ${esc(p.keyTag == null ? '?' : p.keyTag)}</span> <span class="dnsw-rec-val dnsw-break">${esc(p.key.slice(0, 28))}${p.key.length > 28 ? '…' : ''}</span>` }; }
      case 'A':
      case 'AAAA': return { copy: a.data, html: `<a class="dnsw-ip-link" href="/ip?q=${encodeURIComponent(a.data)}" title="在 IP 情报工作台查看">${esc(a.data)}</a>` };
      default: return { copy: a.data, html: `<span class="dnsw-rec-val dnsw-break">${esc(a.data)}</span>` };
    }
  }
  function recordRowHtml(a, queryName) {
    const f = fmtRecordValue(a);
    const nameShown = cleanName(a.name) && cleanName(a.name) !== cleanName(queryName);
    return `<li class="dnsw-rec">
      <div class="dnsw-rec-main"><span class="dnsw-type-badge">${esc(a.typeName)}</span><div class="dnsw-rec-text">${f.html}</div></div>
      <div class="dnsw-rec-side">${nameShown ? `<span class="dnsw-rec-name">${esc(cleanName(a.name))}</span>` : ''}<span class="dnsw-rec-ttl">TTL ${esc(a.ttl)}s${ttlHuman(a.ttl) ? ' · ' + esc(ttlHuman(a.ttl)) : ''}</span><button class="dnsw-copy-mini" type="button" data-dnsw-copy="${esc(f.copy)}">复制</button></div>
    </li>`;
  }

  /* ---------- render: hero / state / ledger ---------- */
  function renderHero(root) {
    const L = state.last; const hero = root.querySelector('#dnswHero');
    const st = collectLedger();
    const status = L.status;
    const statusCls = status === 0 ? 'dnsw-pill-acid' : 'dnsw-pill-warn';
    let badges = `<span class="dnsw-pill ${statusCls}">${esc(statusName(status))}</span>`;
    badges += `<span class="dnsw-pill dnsw-pill-ghost">${L.isIp ? 'PTR 反查' : (L.type === 'ALL' ? 'ALL · 8 类' : esc(L.type))}</span>`;
    const viaName = (L.primaryRes && L.primaryRes.res && (L.primaryRes.res.via || (L.primaryRes.res.res && L.primaryRes.res.res.name))) || 'DoH';
    badges += `<span class="dnsw-pill dnsw-pill-ghost">${esc(viaName)} · ${L.primaryRes.res.ms} ms</span>`;
    if (!L.isIp && L.type === 'ALL') badges += `<span class="dnsw-pill dnsw-pill-ghost">${st.hit} / ${CORE_TYPES.length} 类命中</span>`;
    badges += `<span class="dnsw-pill dnsw-pill-ghost">${st.total} 条记录</span>`;
    if (st.minTtl != null) badges += `<span class="dnsw-pill dnsw-pill-ghost">最小 TTL ${st.minTtl}s</span>`;
    let meta;
    if (L.isIp) meta = `IP 反查 · <code>${esc(L.queryName)}</code> · PTR 记录由 DoH 返回`;
    else if (L.status !== 0) meta = `主解析器返回 ${esc(statusName(L.status))} · 总耗时 ${L.ms} ms · 已保留多解析器比对与原始回答`;
    else if (L.type === 'ALL') meta = `一次铺开 ${CORE_TYPES.length} 类常用记录 · 主解析器 ${esc(viaName)} · 总耗时 ${L.ms} ms`;
    else meta = `${esc(L.type)} 记录 · 主解析器 ${esc(viaName)} · 总耗时 ${L.ms} ms`;
    hero.innerHTML = `
      <div class="dnsw-hero-main">
        <div class="dnsw-hero-kicker"><span class="dnsw-pill dnsw-pill-acid">${L.isIp ? 'PTR · REVERSE' : 'DNS · ' + esc(L.type)}</span><span class="dnsw-hero-kicker-txt">${L.isIp ? 'IP → PTR' : 'DOMAIN → RECORDS'} / cfi.ccwu.cc</span></div>
        <div class="dnsw-hero-domain-line"><h2 class="dnsw-hero-domain" id="dnswHeroTarget">${esc(L.isIp ? L.target : prettyTarget(L.target))}</h2></div>
        <div class="dnsw-badges" id="dnswHeroBadges">${badges}</div>
        <div class="dnsw-hero-meta" id="dnswHeroMeta">${meta}</div>
      </div>
      <div class="dnsw-hero-actions">
        <button class="dnsw-act" type="button" id="dnswCopyTarget">复制目标</button>
        <button class="dnsw-act" type="button" id="dnswCopySummary">复制摘要</button>
        <button class="dnsw-act" type="button" id="dnswCopyHeroLink">分享链接</button>
      </div>`;
  }
  function renderStatePanel(root) {
    const L = state.last; const el = root.querySelector('#dnswStatePanel');
    if (!L || L.status === 0) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    if (L.status === 3) {
      const soa = (L.primaryRes.res.authority || []).find((a) => a.typeName === 'SOA');
      el.innerHTML = `<div class="dnsw-state-head"><span class="dnsw-badge-mini dnsw-badge-warn">NXDOMAIN</span><h3 class="dnsw-h3">域名不存在或尚未生效</h3></div>
        <p class="dnsw-p">公共解析器返回 NXDOMAIN：这个域名可能拼写有误、未注册，或刚过期。下方仍保留多解析器比对与原始回答，方便排除单家缓存问题。</p>
        ${soa ? `<code class="dnsw-state-soa">Authority SOA · ${esc(soa.name)} · ${esc(soa.data)}</code>` : ''}`;
    } else {
      el.innerHTML = `<div class="dnsw-state-head"><span class="dnsw-badge-mini dnsw-badge-warn">${esc(statusName(L.status))}</span><h3 class="dnsw-h3">解析器返回 ${esc(statusName(L.status))}</h3></div>
        <p class="dnsw-p">主解析器没有正常返回答案。可以查看下方各解析器的比对结果与原始回答，或稍后重试。</p>`;
    }
  }
  function renderLedger(root) {
    const L = state.last; const body = root.querySelector('#dnswLedgerBody'); const meta = root.querySelector('#dnswLedgerMeta');
    const st = collectLedger();
    meta.textContent = `${st.hit} 类命中 · ${st.total} 条记录${st.minTtl != null ? ' · 最小 TTL ' + st.minTtl + 's' : ''}`;
    if (!st.groups.length) {
      const item = L.primary[0];
      const other = item ? item.res.answers.filter((a) => a.typeName !== item.type) : [];
      const otherNote = other.length ? `<br>同一次响应里返回了 ${other.map((a) => a.typeName).filter((v, i, arr) => arr.indexOf(v) === i).map((t) => `<code>${esc(t)}</code>`).join(' / ')}，可以切换记录类型或查看「解析链与 CNAME」。` : '';
      body.innerHTML = `<div class="dnsw-empty-note"><strong>NOERROR · 没有查到 ${esc(L.type === 'ALL' ? CORE_TYPES.join(' / ') : L.type)} 记录</strong>域名存在，但没有配置这类解析记录；可以切换上方类型再试。${otherNote}</div>`;
      return;
    }
    let html = st.groups.map((g) => `<section class="dnsw-type-block" data-type="${esc(g.type)}">
      <div class="dnsw-type-head">
        <div class="dnsw-type-title"><span class="dnsw-type-badge dnsw-type-badge-lg">${esc(g.type)}</span><span class="dnsw-type-desc">${esc(TYPE_DESC[g.type] || '')}</span><span class="dnsw-type-count">${g.answers.length} 条</span></div>
        <button class="dnsw-btn-mini" type="button" data-dnsw-copy-block="${esc(g.type)}">复制本组</button>
      </div>
      <ul class="dnsw-rec-list">${g.answers.map((a) => recordRowHtml(a, L.queryName)).join('')}</ul>
    </section>`).join('');
    if (L.type === 'ALL' && (st.missing.length || st.failed.length)) {
      html += `<div class="dnsw-missing"><span class="dnsw-missing-k">未命中</span>${st.missing.map((t) => `<code>${esc(t)}</code>`).join('')}${st.failed.map((t) => `<code class="is-fail">${esc(t)} · 查询失败</code>`).join('')}</div>`;
    }
    body.innerHTML = html;
  }
  function renderExportStats(root) {
    const st = state.last ? collectLedger() : null;
    const qEl = root.querySelector('#dnswStatQ'); if (!qEl) return;
    qEl.textContent = String(state.stats.queries);
    root.querySelector('#dnswStatRecords').textContent = String(st ? st.total : 0);
    root.querySelector('#dnswStatProbes').textContent = String(state.client ? state.client.stats.http : 0);
    const avg = state.stats.ms.length ? Math.round(state.stats.ms.reduce((a, b) => a + b, 0) / state.stats.ms.length) : 0;
    root.querySelector('#dnswStatMs').textContent = avg + ' ms';
  }
  function buildDig() {
    const L = state.last; if (!L) return '';
    const lines = [];
    lines.push(';; cfi.ccwu.cc DNS Workbench v' + VERSION);
    lines.push(';; target: ' + L.target + (L.isIp ? ' (PTR ' + L.queryName + ')' : '') + '  type: ' + L.type);
    lines.push(';; time: ' + new Date().toISOString());
    lines.push('');
    L.primary.forEach(({ type, res }) => {
      const ep = res.res || {};
      lines.push(';; ' + type + ' via ' + (res.via || ep.name || 'DoH') + ' (' + (ep.ip || '') + ')  status ' + res.statusName + '  ' + res.ms + 'ms');
      const ans = answersOf(res, type);
      if (!ans.length) lines.push('; no ' + type + ' answers');
      else ans.forEach((a) => lines.push((a.name ? a.name + '.' : L.queryName + '.') + '\t' + a.ttl + '\tIN\t' + a.typeName + '\t' + (a.typeName === 'TXT' ? JSON.stringify(decodeTxt(a.data)) : a.data)));
      lines.push('');
    });
    return lines.join('\n');
  }
  function renderRaw(root) {
    const L = state.last; if (!L) return;
    const dig = buildDig();
    const pre = root.querySelector('#dnswDigText'); if (pre) pre.textContent = dig;
    const list = root.querySelector('#dnswRawList');
    list.innerHTML = L.primary.map(({ type, res }) => `<details class="dnsw-raw-item">
      <summary><span class="dnsw-type-badge">${esc(type)}</span> ${esc(res.via || (res.res && res.res.name) || 'DoH')} · ${esc(res.statusName)} · ${res.ms} ms · ${res.answers.length} 条</summary>
      <div class="dnsw-raw-body"><button class="dnsw-btn-mini" type="button" data-dnsw-copy-raw="${esc(type)}">复制 JSON</button><pre>${esc(JSON.stringify(res.raw || { error: res.error || 'no response', status: res.status }, null, 2))}</pre></div>
    </details>`).join('');
  }

  /* ---------- propagation ---------- */
  function normalizeCompareData(type, data) {
    if (type === 'TXT') return decodeTxt(data).trim().toLowerCase();
    if (type === 'MX') { const p = parseMX(data); return (p.pref + ' ' + p.host).toLowerCase(); }
    return cleanName(data);
  }
  function summarizePropagation(type, results) {
    const items = results.map((r) => {
      const responded = !r.error && r.status >= 0;
      const recs = r.answers.filter((a) => a.typeName === type);
      let sig = null;
      if (responded) {
        if (r.status === 3) sig = 'NXDOMAIN';
        else if (r.status !== 0) sig = 'STATUS:' + r.status;
        else sig = JSON.stringify(recs.map((a) => normalizeCompareData(type, a.data)).sort());
      }
      return Object.assign({}, r, { responded, recs, sig });
    });
    const resp = items.filter((x) => x.responded);
    const counts = {};
    resp.forEach((x) => { counts[x.sig] = (counts[x.sig] || 0) + 1; });
    const keys = Object.keys(counts);
    const maxCount = keys.length ? Math.max.apply(null, keys.map((k) => counts[k])) : 0;
    const consistent = resp.length > 1 && keys.length === 1;
    let cls = 'warn', summary = '';
    if (!resp.length) { cls = 'bad'; summary = '全部解析器不可用'; }
    else if (resp.length === 1) { cls = 'warn'; summary = '仅 ' + resp[0].res.name + ' 可用，无法横向比对'; }
    else if (consistent) { cls = 'ok'; summary = resp.length + ' / ' + items.length + ' 家可用 · 答案一致'; }
    else { cls = 'warn'; summary = resp.length + ' / ' + items.length + ' 家可用 · 答案不一致（' + keys.length + ' 种）'; }
    const avgMs = resp.length ? Math.round(resp.reduce((n, x) => n + x.ms, 0) / resp.length) : 0;
    let minTtl = null;
    resp.forEach((x) => x.recs.forEach((a) => { if (a.ttl > 0) minTtl = minTtl == null ? a.ttl : Math.min(minTtl, a.ttl); }));
    items.forEach((x) => { x.isDiff = x.responded && keys.length > 1 && counts[x.sig] < maxCount; });
    return { type, items, responded: resp.length, total: items.length, consistent, cls, summary, avgMs, minTtl };
  }
  function renderPropagation(root, info) {
    state.last.matrix = info;
    const verdict = root.querySelector('#dnswPropVerdict');
    const grid = root.querySelector('#dnswPropGrid');
    const metaChips = [`平均 ${info.avgMs} ms`, `${info.responded} / ${info.total} 家可用`];
    if (info.minTtl != null) metaChips.push('最小 TTL ' + info.minTtl + 's');
    verdict.innerHTML = `<div class="dnsw-prop-banner ${info.cls}">
      <div class="dnsw-prop-banner-main"><span class="dnsw-prop-k">PROPAGATION · ${esc(info.type)}</span><b id="dnswPropSummary">${esc(info.summary)}</b></div>
      <div class="dnsw-prop-banner-chips">${metaChips.map((x) => `<span>${esc(x)}</span>`).join('')}</div>
    </div>`;
    grid.innerHTML = info.items.map((r) => {
      const down = !r.responded;
      const stCls = down ? 'is-down' : (r.status === 0 ? 'is-ok' : (r.status === 3 ? 'is-warn' : 'is-bad'));
      let ansHtml;
      if (!r.responded) ansHtml = `<span class="dnsw-muted">${esc(r.error || '无法连接')} · 未取得答案</span>`;
      else if (r.status !== 0) ansHtml = `<span class="dnsw-muted">${esc(r.statusName)}${r.status === 3 ? ' · 域名不存在' : ' · 未返回 ' + esc(info.type) + ' 答案'}</span>`;
      else if (!r.recs.length) ansHtml = `<span class="dnsw-muted">NOERROR · 没有 ${esc(info.type)} 记录</span>`;
      else {
        const shown = r.recs.slice(0, 6).map((a) => `<code>${esc(info.type === 'TXT' ? decodeTxt(a.data) : a.data)}</code>`).join('');
        ansHtml = shown + (r.recs.length > 6 ? `<span class="dnsw-muted">另有 ${r.recs.length - 6} 条（已纳入一致性比对）</span>` : '');
      }
      const rawJson = r.raw || { error: r.error || 'no response', status: r.status };
      return `<div class="dnsw-prop-card${r.isDiff ? ' is-diff' : ''}${down ? ' is-unavailable' : ''}" data-resolver="${esc(r.res.id)}">
        <div class="dnsw-prop-head">
          <div class="dnsw-prop-name"><b>${esc(r.res.name)}</b><small>${esc(r.res.ip)} · ${esc(r.res.region)}</small></div>
          <span class="dnsw-prop-status ${stCls}">${esc(down ? '不可用' : r.statusName)}</span>
        </div>
        <div class="dnsw-prop-meta"><span>${r.ms} ms</span><span>${r.responded ? r.recs.length + ' 条' : '无答案'}</span>${r.viaProxy ? '<span>Worker 兜底</span>' : ''}${r.recs.length ? `<span>TTL ${Math.min.apply(null, r.recs.map((a) => a.ttl || 0))}s</span>` : ''}${r.isDiff ? '<em>与多数不同</em>' : ''}</div>
        <div class="dnsw-prop-answers">${ansHtml}</div>
        <details class="dnsw-prop-raw"><summary>原始 JSON</summary><pre>${esc(JSON.stringify(rawJson, null, 2))}</pre></details>
      </div>`;
    }).join('');
    renderExportStats(root);
  }
  async function runPropagation(root, last, type) {
    if (!state.client || !last) return;
    const myProp = ++state.propSeq;
    const mySeq = state.seq;
    const panel = root.querySelector('#dnswPropPanel'); panel.hidden = false;
    const sel = root.querySelector('#dnswPropType');
    if (sel) { sel.value = type; sel.disabled = !!last.isIp; }
    const verdict = root.querySelector('#dnswPropVerdict');
    const grid = root.querySelector('#dnswPropGrid');
    verdict.innerHTML = '';
    const list = activeResolvers();
    const scopeEl = root.querySelector('#dnswPropScope');
    if (scopeEl) scopeEl.textContent = list.length + ' 家公共递归 · TTL 不参与比对';
    grid.innerHTML = `<div class="dnsw-panel-loading dnsw-span-all" role="status">${PIX}正在向 ${list.length} 家公共解析器查询 ${esc(type)} 记录…</div>`;
    const results = await Promise.all(list.map((ep) => state.client.queryResolver(ep.id, last.queryName, type, { timeout: 6000 })));
    if (mySeq !== state.seq || myProp !== state.propSeq || state.destroyed) return;
    const info = summarizePropagation(type, results);
    renderPropagation(root, info);
  }

  /* ---------- CNAME chain ---------- */
  function renderChain(root) {
    const panel = root.querySelector('#dnswChainPanel'); panel.hidden = false;
    const body = root.querySelector('#dnswChainBody');
    const c = state.last.chain; if (!c) return;
    if (c.error && !c.edges.length && !c.finalA.length && !c.finalAAAA.length) {
      body.innerHTML = `<div class="dnsw-empty-note">${esc(c.error)}</div>`; return;
    }
    const steps = [`<span class="dnsw-chain-node is-start">${esc(c.start)}</span>`];
    c.edges.forEach((e) => { steps.push('<span class="dnsw-chain-arrow" aria-hidden="true">→</span>'); steps.push(`<span class="dnsw-chain-node">${esc(e.to)}</span>`); });
    const ips = c.finalA.concat(c.finalAAAA);
    if (ips.length) {
      steps.push('<span class="dnsw-chain-arrow" aria-hidden="true">→</span>');
      steps.push(ips.map((ip) => `<a class="dnsw-chain-ip" href="/ip?q=${encodeURIComponent(ip)}">${esc(ip)}</a>`).join(''));
    }
    let note = '';
    if (c.loop) note = '检测到 CNAME 循环或重复指向，已停止继续展开。';
    else if (c.edges.length) note = `${c.edges.length} 跳 CNAME · 最终主机 ${c.finalHost} · 最终地址 ${ips.length} 个`;
    else if (ips.length) note = `没有 CNAME 别名，直接解析到 ${ips.length} 个地址`;
    else note = '没有发现 CNAME 链或 A / AAAA 地址（可以切换其他记录类型查看）';
    body.innerHTML = `<div class="dnsw-chain-flow">${steps.join('')}</div>
      <div class="dnsw-chain-meta"><span>${esc(note)}</span><button class="dnsw-copy-mini" type="button" data-dnsw-copy="${esc(c.edges.map((e) => e.from + ' -> ' + e.to).concat(ips.map((ip) => c.finalHost + ' -> ' + ip)).join('\n') || c.start)}">复制解析链</button></div>
      ${c.loop ? '<div class="dnsw-chain-warn">循环指向会让解析失败或超时，请检查 CNAME 配置。</div>' : ''}`;
  }
  async function loadChain(root, seq, host) {
    const c = { start: host, edges: [], finalHost: host, finalA: [], finalAAAA: [], loop: false, error: null };
    try {
      let cur = host; const seen = new Set([cur]);
      for (let i = 0; i < 8; i++) {
        const r = await state.client.dohQuery(cur, 'CNAME');
        if (isUnavailable(r)) { c.error = 'CNAME 查询暂时失败：' + (r.error || '解析器不可用'); break; }
        const cn = answersOf(r, 'CNAME');
        if (!cn.length) break;
        const to = cleanName(cn[0].data);
        c.edges.push({ from: cur, to });
        if (!to || seen.has(to)) { c.loop = true; cur = to || cur; break; }
        seen.add(to); cur = to;
      }
      c.finalHost = cur;
      const [a4, a6] = await Promise.all([state.client.dohQuery(cur, 'A'), state.client.dohQuery(cur, 'AAAA')]);
      if (!isUnavailable(a4)) c.finalA = answersOf(a4, 'A').map((a) => a.data);
      if (!isUnavailable(a6)) c.finalAAAA = answersOf(a6, 'AAAA').map((a) => a.data);
    } catch (e) { c.error = '解析链检查失败：' + friendlyNetErr(e); }
    if (seq !== state.seq || state.destroyed) return;
    state.last.chain = c;
    renderChain(root);
  }

  /* ---------- NS / SOA ---------- */
  function renderNsSoa(root) {
    const panel = root.querySelector('#dnswNsPanel'); panel.hidden = false;
    const body = root.querySelector('#dnswNsBody');
    const ns = state.last.ns; const soa = state.last.soa;
    if (!ns && !soa) { body.innerHTML = '<div class="dnsw-empty-note">NS / SOA 查询暂时不可用。</div>'; return; }
    const del = ns ? `<div class="dnsw-delegation" id="dnswDelegation">
      <div class="dnsw-del-step"><span class="dnsw-del-k">根</span><b>.</b><small>根区委派</small></div>
      <span class="dnsw-chain-arrow" aria-hidden="true">→</span>
      <div class="dnsw-del-step"><span class="dnsw-del-k">TLD</span><b>.${esc(ns.tld)}</b><small>${ns.tldNs.length} 台 NS${ns.tldNs[0] ? ' · ' + esc(ns.tldNs.slice(0, 2).join(' / ')) : ''}</small></div>
      <span class="dnsw-chain-arrow" aria-hidden="true">→</span>
      <div class="dnsw-del-step is-accent"><span class="dnsw-del-k">ZONE</span><b>${esc(ns.zone)}</b><small>${ns.ns.length} 台 NS${ns.provider ? ' · ' + esc(ns.provider) : ''}</small></div>
    </div>` : '';
    const nsHtml = ns ? `<div class="dnsw-ns-list" id="dnswNsList">
      ${ns.resolved.map((x) => {
        const ips = x.a.concat(x.aaaa);
        return `<div class="dnsw-ns-item"><div class="dnsw-ns-head"><span class="dnsw-ns-name">${esc(x.host)}</span><button class="dnsw-copy-mini" type="button" data-dnsw-copy="${esc(x.host)}">复制</button></div>
          <div class="dnsw-ns-ips">${ips.length ? ips.map((ip) => `<span class="dnsw-ip-chip">${esc(ip)}</span>`).join('') : `<span class="dnsw-muted">${x.unavailable ? 'A / AAAA 查询失败' : 'A / AAAA 未解析'}</span>`}</div></div>`;
      }).join('')}
      ${ns.ns.length > ns.resolved.length ? `<div class="dnsw-muted">另有 ${ns.ns.length - ns.resolved.length} 台 NS 未展开地址。</div>` : ''}
    </div>` : '';
    let soaHtml = '<div class="dnsw-empty-note">没有查到 SOA 记录。</div>';
    if (soa) {
      const hint = serialHint(soa.serial);
      soaHtml = `<div class="dnsw-kv" id="dnswSoaGrid">
        <div class="dnsw-kv-item"><span>主 NS · MNAME</span><div class="dnsw-kv-v">${esc(soa.mname || '—')}</div></div>
        <div class="dnsw-kv-item"><span>管理员 · RNAME</span><div class="dnsw-kv-v">${esc(rnameEmail(soa.rname))}</div></div>
        <div class="dnsw-kv-item"><span>SERIAL</span><div class="dnsw-kv-v">${esc(soa.serial)}${hint ? `<small>${esc(hint)}</small>` : ''}</div></div>
        <div class="dnsw-kv-item"><span>REFRESH · 刷新</span><div class="dnsw-kv-v">${esc(soa.refresh)}s <small>${esc(ttlHuman(soa.refresh))}</small></div></div>
        <div class="dnsw-kv-item"><span>RETRY · 重试</span><div class="dnsw-kv-v">${esc(soa.retry)}s <small>${esc(ttlHuman(soa.retry))}</small></div></div>
        <div class="dnsw-kv-item"><span>EXPIRE · 过期</span><div class="dnsw-kv-v">${esc(soa.expire)}s <small>${esc(ttlHuman(soa.expire))}</small></div></div>
        <div class="dnsw-kv-item wide"><span>MINIMUM · 负缓存 TTL</span><div class="dnsw-kv-v">${esc(soa.minimum)}s <small>${esc(ttlHuman(soa.minimum))}</small></div></div>
      </div>
      <details class="dnsw-soa-raw"><summary>SOA 原文</summary><code>${esc(soa.raw)}</code></details>`;
    }
    body.innerHTML = `${del}
      <div class="dnsw-grid-2 dnsw-ns-grid">
        <div><h4 class="dnsw-sub-h">NS · 权威服务器与地址</h4>${nsHtml || '<div class="dnsw-empty-note">没有查到 NS 记录。</div>'}</div>
        <div><h4 class="dnsw-sub-h">SOA · 区域参数</h4>${soaHtml}</div>
      </div>`;
  }
  async function loadNsSoa(root, seq, domain) {
    try {
      let start = domain;
      const seen = {};
      for (let i = 0; i < 8; i++) {
        if (seen[start]) break;
        seen[start] = true;
        const cr = await state.client.dohQuery(start, 'CNAME');
        if (isUnavailable(cr)) break;
        const cn = answersOf(cr, 'CNAME').map((a) => cleanName(a.data)).filter(Boolean);
        if (!cn.length || cn[0] === start) break;
        start = cn[0];
      }
      let zone = start; let ns = []; let nsVia = '';
      for (let i = 0; i < 6; i++) {
        const r = await state.client.dohQuery(zone, 'NS');
        if (isUnavailable(r)) break;
        const list = uniq(answersOf(r, 'NS').map((a) => cleanName(a.data)).filter(Boolean));
        if (list.length) { ns = list; nsVia = r.via || (r.res && r.res.name) || 'DoH'; break; }
        const parts = zone.split('.');
        if (parts.length <= 1) break;
        zone = parts.slice(1).join('.');
      }
      zone = zone || domain;
      const [soaRes, tldRes] = await Promise.all([state.client.dohQuery(zone, 'SOA'), state.client.dohQuery(zone.split('.').pop(), 'NS')]);
      const soaAns = answersOf(soaRes, 'SOA')[0];
      const soa = soaAns ? Object.assign(parseSOA(soaAns.data), { ttl: soaAns.ttl, zone }) : null;
      const tldNs = isUnavailable(tldRes) ? [] : uniq(answersOf(tldRes, 'NS').map((a) => cleanName(a.data)).filter(Boolean));
      const hosts = ns.slice(0, 6);
      const resolved = await Promise.all(hosts.map(async (h) => {
        const [a4, a6] = await Promise.all([state.client.dohQuery(h, 'A'), state.client.dohQuery(h, 'AAAA')]);
        const a = isUnavailable(a4) ? [] : answersOf(a4, 'A').map((x) => x.data);
        const aaaa = isUnavailable(a6) ? [] : answersOf(a6, 'AAAA').map((x) => x.data);
        return { host: h, a, aaaa, unavailable: isUnavailable(a4) && isUnavailable(a6) };
      }));
      if (seq !== state.seq || state.destroyed) return;
      state.last.ns = { zone, ns, via: nsVia, provider: guessNsProvider(ns), resolved, tld: zone.split('.').pop(), tldNs };
      state.last.soa = soa;
      renderNsSoa(root);
    } catch (e) {
      if (seq !== state.seq || state.destroyed) return;
      state.last.ns = null; state.last.soa = null;
      panelNote('#dnswNsPanel', 'NS / SOA 检查失败：' + esc(friendlyNetErr(e)));
    }
  }

  /* ---------- DNSSEC ---------- */
  async function findZoneApex(domain) {
    const r = await state.client.dohQuery(domain, 'SOA');
    if (!isUnavailable(r)) {
      const a = answersOf(r, 'SOA')[0];
      if (a && a.name && domain.endsWith(a.name)) return cleanName(a.name);
      const auth = (r.authority || []).find((x) => x.typeName === 'SOA');
      if (auth && auth.name && domain.endsWith(cleanName(auth.name))) return cleanName(auth.name);
    }
    const parts = domain.split('.');
    for (let i = 0; i < parts.length - 1 && i < 5; i++) {
      const cur = parts.slice(i).join('.');
      const rr = await state.client.dohQuery(cur, 'SOA');
      if (isUnavailable(rr)) continue;
      const s = answersOf(rr, 'SOA')[0];
      if (s) return cleanName(s.name || cur) || cur;
    }
    return domain;
  }
  function buildDnssecResult(apex, dsRes, dkRes, probes) {
    const dsUnavail = isUnavailable(dsRes), dkUnavail = isUnavailable(dkRes);
    const ds = dsUnavail ? [] : answersOf(dsRes, 'DS').map((a) => parseDS(a.data));
    const dnskey = dkUnavail ? [] : answersOf(dkRes, 'DNSKEY').map((a) => parseDnskey(a.data));
    const dkTags = dnskey.map((k) => k.keyTag).filter((x) => x != null);
    const matched = uniq(ds.map((d) => d.keyTag).filter((tag) => dkTags.indexOf(tag) >= 0));
    const adRead = probes.some((p) => p.responded);
    const adTrue = probes.some((p) => p.responded && p.ad);
    const rrsigCount = probes.reduce((n, p) => n + (p.rrsigCount || 0), 0) + ((dkRes && dkRes.rrsigs) ? dkRes.rrsigs.length : 0);
    const ksk = dnskey.filter((k) => k.role === 'KSK');
    const zsk = dnskey.filter((k) => k.role === 'ZSK');
    let cls = 'muted', tag = '未启用', main = '未发现 DNSSEC 记录', note = '父区没有 DS，区域内也没有 DNSKEY；通常表示未启用 DNSSEC（或解析器未能返回相关记录）。';
    if (dsUnavail && dkUnavail) {
      cls = 'unchecked'; tag = '未检查'; main = 'DNSSEC 状态未能检查'; note = '公共解析器暂时无法返回 DS / DNSKEY，不能据此判断是否启用。';
    } else if (ds.length && dnskey.length && matched.length) {
      if (adTrue) { cls = 'ok'; tag = '链完整'; main = 'DNSSEC 已启用 · DS 与 DNSKEY 匹配'; note = '匹配 keyTag ' + matched.join(' / ') + ' · 验证型解析器 AD=true' + (rrsigCount ? ' · 已见 RRSIG 签名' : ''); }
      else if (adRead) { cls = 'warn'; tag = '记录完整'; main = 'DNSSEC 记录存在 · AD 未置位'; note = 'DS 与 DNSKEY 的 keyTag 匹配（' + matched.join(' / ') + '），但验证型解析器没有返回 AD=true；不做验签结论。'; }
      else { cls = 'warn'; tag = '记录完整'; main = 'DNSSEC 记录存在 · 未能读取 AD 位'; note = 'DS 与 DNSKEY 的 keyTag 匹配（' + matched.join(' / ') + '），但 Google / Cloudflare 验证型解析器在当前网络不可用；AD 验证位未取得。'; }
    } else if (ds.length && !dnskey.length) {
      cls = 'warn'; tag = '配置不完整'; main = '父区有 DS，但未查到 DNSKEY'; note = 'DS 指向 keyTag ' + ds.map((d) => d.keyTag).join(' / ') + '，区域却未返回 DNSKEY；可能导致验证失败。';
    } else if (!ds.length && dnskey.length) {
      cls = 'warn'; tag = '缺少 DS'; main = '区域有 DNSKEY，但父区未发现 DS'; note = '区域已放公钥，但父区没有建立 DS 信任锚，验证型解析器不会验证该域。';
    } else if (ds.length && dnskey.length) {
      cls = 'warn'; tag = '不匹配'; main = 'DS 与 DNSKEY 的 keyTag 不匹配'; note = 'DS keyTag ' + ds.map((d) => d.keyTag).join(' / ') + '；DNSKEY keyTag ' + dkTags.slice(0, 4).join(' / ') + '；请核对密钥轮换或配置。';
    } else if (dsUnavail && !dnskey.length) {
      cls = 'unchecked'; tag = '部分未检查'; main = '父区 DS 查询失败'; note = '无法确认父区是否建立 DS 委托；DNSKEY 也未查到。';
    }
    return {
      apex, ds, dnskey, matched, ksk, zsk, adRead, adTrue, rrsigCount,
      dsUnavail, dkUnavail, probes,
      verdict: { cls, tag, main, note }
    };
  }
  function renderDnssec(root) {
    const panel = root.querySelector('#dnswDnssecPanel'); panel.hidden = false;
    const body = root.querySelector('#dnswDnssecBody');
    const d = state.last.dnssec; if (!d) return;
    const v = d.verdict;
    const dsText = d.ds.length ? d.ds.length + ' 条 · keyTag ' + d.ds.map((x) => x.keyTag).join(' / ') : (d.dsUnavail ? '查询失败' : '未找到');
    const dkText = d.dnskey.length ? d.dnskey.length + ' 把 · KSK ' + d.ksk.length + ' / ZSK ' + d.zsk.length : (d.dkUnavail ? '查询失败' : '未找到');
    const rrsigText = d.rrsigCount > 0 ? '已见 ' + d.rrsigCount + ' 条 RRSIG' : (d.adRead ? '验证型解析器未返回 RRSIG' : '未能读取（AliDNS 不返回 RRSIG）');
    const adText = d.adTrue ? 'AD=true' : (d.adRead ? 'AD=false' : '验证型解析器不可用');
    const probesText = d.probes.map((p) => p.responded ? (p.res.short + ' AD=' + (p.ad ? 'true' : 'false')) : (p.res.short + ' 不可用')).join(' · ');
    const step = (title, val, sub, cls) => `<div class="dnsw-secure-step ${cls}"><span class="dnsw-secure-k">${esc(title)}</span><b>${esc(val)}</b><small>${esc(sub)}</small></div>`;
    const rawRows = d.ds.map((x) => `<div class="dnsw-mini-row"><code>DS</code><span class="dnsw-break">${esc(x.raw)}</span></div>`)
      .concat(d.dnskey.map((x) => `<div class="dnsw-mini-row"><code>DNSKEY · ${esc(x.role)} · tag ${esc(x.keyTag == null ? '?' : x.keyTag)}</code><span class="dnsw-break">${esc(x.raw)}</span></div>`)).join('');
    body.innerHTML = `
      <div id="dnswDnssecVerdict" class="dnsw-verdict ${v.cls}">
        <div class="dnsw-verdict-head"><b>DNSSEC · 信任链检查</b><span class="dnsw-verdict-tag">${esc(v.tag)}</span></div>
        <p class="dnsw-verdict-main">${esc(v.main)}</p>
        <p class="dnsw-verdict-note">${esc(v.note)} · 区域 ${esc(d.apex)}</p>
      </div>
      <div id="dnswDnssecChain" class="dnsw-secure-chain">
        ${step('父区 DS', dsText, d.ds.length ? '委托签名存在' : (d.dsUnavail ? '解析器未返回' : '父区未建立信任锚'), d.ds.length ? 'is-ok' : (d.dsUnavail ? 'is-unknown' : 'is-no'))}
        ${step('区域 DNSKEY', dkText, d.dnskey.length ? '公钥记录存在' : (d.dkUnavail ? '解析器未返回' : '区域未发布公钥'), d.dnskey.length ? 'is-ok' : (d.dkUnavail ? 'is-unknown' : 'is-no'))}
        ${step('RRSIG 签名', rrsigText, probesText || '验证型解析器未返回', d.rrsigCount > 0 ? 'is-ok' : 'is-unknown')}
        ${step('AD 验证位', adText, d.adRead ? probesText : 'Google / Cloudflare 未取得响应', d.adTrue ? 'is-ok' : (d.adRead ? 'is-no' : 'is-unknown'))}
      </div>
      ${(d.ds.length || d.dnskey.length) ? `<details class="dnsw-raw dnsw-secure-details" id="dnswDnssecDetails"><summary>DS / DNSKEY 原始记录（${d.ds.length + d.dnskey.length} 条）</summary><div class="dnsw-mini-list">${rawRows}</div></details>` : ''}`;
  }
  async function loadDnssec(root, seq, domain) {
    try {
      const apex = await findZoneApex(domain);
      const [dsRes, dkRes, gRes, cRes] = await Promise.all([
        state.client.dohQuery(apex, 'DS', { do: true }),
        state.client.dohQuery(apex, 'DNSKEY', { do: true }),
        state.client.queryResolver('google', apex, 'DNSKEY', { do: true, timeout: 5500 }),
        state.client.queryResolver('cloudflare', apex, 'DNSKEY', { do: true, timeout: 5500 })
      ]);
      if (seq !== state.seq || state.destroyed) return;
      const probes = [gRes, cRes].map((r) => ({
        res: r.res, responded: !r.error && r.status >= 0, status: r.status, ad: !!r.ad,
        rrsigCount: (r.rrsigs || []).length, answers: r.answers || []
      }));
      state.last.dnssec = buildDnssecResult(apex, dsRes, dkRes, probes);
      renderDnssec(root);
    } catch (e) {
      if (seq !== state.seq || state.destroyed) return;
      state.last.dnssec = null;
      panelNote('#dnswDnssecPanel', 'DNSSEC 检查失败：' + esc(friendlyNetErr(e)));
    }
  }

  /* ---------- mail & security ---------- */
  function parseSpfMechanisms(record) {
    const tokens = String(record || '').trim().split(/\s+/).slice(1);
    const includes = [], redirects = [], mechanisms = [];
    let all = null, lookupCount = 0;
    tokens.forEach((tok) => {
      if (!tok) return;
      if (/^[+\-~?]?all$/i.test(tok)) { all = tok; mechanisms.push({ kind: 'all', raw: tok }); return; }
      const m = /^([+\-~?]?)(include|a|mx|ptr|exists|ip4|ip6|redirect|exp)(?::(.*))?$/i.exec(tok);
      if (!m) { mechanisms.push({ kind: 'other', raw: tok }); return; }
      const kind = m[2].toLowerCase(), val = m[3] || '';
      mechanisms.push({ kind, qual: m[1] || '+', value: val, raw: tok });
      if (kind === 'include') { if (val) includes.push(cleanName(val)); lookupCount++; }
      else if (kind === 'redirect') { if (val) redirects.push(cleanName(val)); lookupCount++; }
      else if (kind === 'a' || kind === 'mx' || kind === 'ptr' || kind === 'exists') lookupCount++;
    });
    return { mechanisms, includes: uniq(includes), redirects: uniq(redirects), lookupCount, all };
  }
  async function analyzeSpf(domain, txtRes) {
    if (isUnavailable(txtRes)) return { cls: 'unchecked', tag: '未检查', main: 'SPF 查询失败', note: '公共解析器暂不可用，稍后重试。', record: '', includes: [], lookups: 0, count: 0, partial: false, extra: '' };
    const txts = answersOf(txtRes, 'TXT').map((a) => decodeTxt(a.data));
    const records = txts.filter((t) => /^v=spf1(?:\s|$)/i.test(t.trim()));
    if (!records.length) return { cls: 'warn', tag: '未配置', main: '未发现 SPF 记录', note: '域名没有声明允许发信的服务器；若该域名用于发信，建议配置 SPF。', record: '', includes: [], lookups: 0, count: 0, partial: false, extra: '' };
    const rec = records[0].trim();
    const includes = [];
    let partial = false;
    async function walk(r, depth) {
      const p = parseSpfMechanisms(r);
      let n = p.lookupCount;
      const targets = p.includes.map((d) => ({ domain: d, kind: 'include' })).concat(p.redirects.map((d) => ({ domain: d, kind: 'redirect' })));
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        if (!t.domain) continue;
        if (depth >= 3) { partial = true; continue; }
        if (includes.length >= 8) { partial = true; continue; }
        const rr = await state.client.dohQuery(t.domain, 'TXT', { timeout: 5000, deadline: 7000 });
        if (isUnavailable(rr)) { partial = true; includes.push({ domain: t.domain, status: '查询失败', lookups: 0, record: '' }); continue; }
        const txs = answersOf(rr, 'TXT').map((a) => decodeTxt(a.data));
        const sub = txs.find((x) => /^v=spf1(?:\s|$)/i.test(x.trim()));
        if (!sub) { includes.push({ domain: t.domain, status: '未发现 SPF', lookups: 0, record: '' }); continue; }
        const subN = await walk(sub.trim(), depth + 1);
        includes.push({ domain: t.domain, status: '已展开', lookups: subN, record: sub.trim() });
        n += subN;
      }
      return n;
    }
    const lookups = await walk(rec, 0);
    const parsed = parseSpfMechanisms(rec);
    const allQual = parsed.all ? (/^[+\-~?]/.test(parsed.all) ? parsed.all[0] : '+') : null;
    const includeNote = includes.length ? ' · 展开 ' + includes.length + ' 个 include/redirect' : '';
    let cls = 'warn', tag = '缺少 all', main = 'SPF 缺少 all 机制', note = '建议在记录末尾显式写 -all 或 ~all。约 ' + lookups + ' 次 DNS 查询。';
    if (records.length > 1) { cls = 'bad'; tag = '多条记录'; main = '发现 ' + records.length + ' 条 SPF 记录'; note = 'RFC 7208 只允许每个域名发布一条 SPF；多条会导致收件方判定 PermError。'; }
    else if (allQual === '+') { cls = 'bad'; tag = '+all 风险'; main = 'SPF +all · 允许所有发信来源'; note = '任何服务器都可以声称代表该域名发信，SPF 保护基本失效。约 ' + lookups + ' 次 DNS 查询。'; }
    else if (lookups > 10) { cls = 'bad'; tag = '超过 10 次'; main = 'SPF 查询次数超过 RFC 上限'; note = '约 ' + lookups + ' 次 DNS 查询（上限 10 次），部分收件方会返回 PermError；请精简 include。' + includeNote; }
    else if (allQual === '-') { cls = 'ok'; tag = '-all 硬拒绝'; main = 'SPF -all · 硬拒绝未授权来源'; note = '约 ' + lookups + ' / 10 次 DNS 查询' + includeNote + (partial ? ' · 部分 include 未展开，实际次数可能更高' : '') + '。'; }
    else if (allQual === '~') { cls = 'warn'; tag = '~all 软拒绝'; main = 'SPF ~all · 软拒绝'; note = '未授权来源通常被标记而非直接拒收；可逐步收紧到 -all。约 ' + lookups + ' / 10 次 DNS 查询' + includeNote + '。'; }
    else if (allQual === '?') { cls = 'warn'; tag = '?all 中性'; main = 'SPF ?all · 不约束'; note = 'SPF 对未授权来源不做明确处理，保护偏弱。约 ' + lookups + ' / 10 次 DNS 查询。'; }
    else if (allQual === null) { cls = 'warn'; tag = '缺少 all'; main = 'SPF 缺少 all 机制'; note = '建议在记录末尾显式写 -all 或 ~all。约 ' + lookups + ' 次 DNS 查询。'; }
    let extra = '';
    if (includes.length) {
      extra = '<details class="dnsw-verdict-more"><summary>展开 include / redirect 链（' + includes.length + '）</summary><div class="dnsw-mini-list">' +
        includes.map((x) => `<div class="dnsw-mini-row"><code>${esc(x.domain)}</code><span>${esc(x.status)}${x.lookups ? ' · 约 ' + x.lookups + ' 次查询' : ''}${x.record ? ' · ' + esc(x.record) : ''}</span></div>`).join('') + '</div></details>';
    }
    return { cls, tag, main, note, record: rec, includes, lookups, count: records.length, partial, extra };
  }
  function analyzeDmarc(res) {
    if (isUnavailable(res)) return { cls: 'unchecked', tag: '未检查', main: 'DMARC 查询失败', note: '公共解析器暂不可用，稍后重试。', record: '', tags: {}, count: 0 };
    const txts = answersOf(res, 'TXT').map((a) => decodeTxt(a.data));
    const recs = txts.filter((t) => /^v=DMARC1(?:\s*;|\s|$)/i.test(t.trim()));
    if (!recs.length) return { cls: 'warn', tag: '未配置', main: '未发现 DMARC 记录', note: '收件方无法按策略处理伪造邮件；建议发布 _dmarc 记录，从 p=none 或 p=quarantine 起步。', record: '', tags: {}, count: 0 };
    const rec = recs[0].trim();
    const tags = parseTags(rec);
    const p = String(tags.p || '').toLowerCase();
    let cls = 'warn', tag = 'p=none', main = 'DMARC p=none · 仅监控', note = '未通过对齐的邮件只会被报告，不会被隔离或拒收；可逐步升级到 quarantine / reject。';
    if (p === 'reject') { cls = 'ok'; tag = 'p=reject'; main = 'DMARC p=reject · 拒收'; note = '未通过对齐的邮件会被拒收，是较严格的策略。'; }
    else if (p === 'quarantine') { cls = 'ok'; tag = 'p=quarantine'; main = 'DMARC p=quarantine · 隔离'; note = '未通过对齐的邮件会被隔离或标记为垃圾邮件。'; }
    else if (!p) { cls = 'warn'; tag = '缺少 p'; main = 'DMARC 缺少 p 策略'; note = 'DMARC 记录必须包含 p= 策略，建议补充。'; }
    if (recs.length > 1) { cls = 'bad'; tag = '多条记录'; main = '发现 ' + recs.length + ' 条 DMARC 记录'; note = 'RFC 7489 只允许一条 _dmarc 记录，多条会导致 DMARC 被忽略。'; }
    const align = 'DKIM ' + ((tags.adkim || 'r').toLowerCase() === 's' ? '严格' : '宽松') + ' · SPF ' + ((tags.aspf || 'r').toLowerCase() === 's' ? '严格' : '宽松');
    const pct = tags.pct || '100';
    const rua = (tags.rua || '').split(',')[0].trim();
    note += ' ' + align + ' · pct ' + pct + '%' + (rua ? ' · 报告至 ' + rua : '');
    return { cls, tag, main, note, record: rec, tags, count: recs.length };
  }
  async function probeDkimSelector(domain, sel) {
    const name = sel + '._domainkey.' + domain;
    const r = await state.client.dohQuery(name, 'TXT', { timeout: 5000, deadline: 7000 });
    if (isUnavailable(r)) return { selector: sel, name, status: 'unavailable', records: [], valid: false, revoked: false, keyType: '', bits: 0 };
    const txts = answersOf(r, 'TXT').map((a) => decodeTxt(a.data));
    const rec = txts.find((t) => /^v=DKIM1(?:\s*;|\s|$)/i.test(t.trim())) || txts.find((t) => /(^|;)\s*p\s*=/i.test(t)) || txts[0] || '';
    if (!rec) return { selector: sel, name, status: 'none', records: txts, valid: false, revoked: false, keyType: '', bits: 0 };
    const parsed = parseDkimRecord(rec);
    const status = parsed.valid ? 'found' : (parsed.revoked ? 'revoked' : 'invalid');
    return { selector: sel, name, status, records: txts, raw: rec, valid: parsed.valid, revoked: parsed.revoked, keyType: parsed.keyType, bits: parsed.bits };
  }
  async function loadDkim(domain, selectors) {
    const results = await Promise.all(selectors.map((sel) => probeDkimSelector(domain, sel)));
    return { results, probedSelectors: selectors.slice() };
  }
  function summarizeDkim(dk) {
    const results = dk.results || [];
    const probed = dk.probedSelectors || [];
    const valid = results.filter((x) => x.valid);
    const revoked = results.filter((x) => x.revoked && !x.valid);
    const unavailable = results.filter((x) => x.status === 'unavailable');
    let cls = 'muted', tag = '未找到', main = '未在 ' + probed.length + ' 个选择器中发现 DKIM 公钥', note = '选择器由发信方自定，不代表一定未配置；可在下方输入自定义选择器再查。';
    if (valid.length) {
      const weak = valid.some((x) => x.keyType === 'RSA' && x.bits > 0 && x.bits < 2048);
      cls = weak ? 'warn' : 'ok';
      tag = '发现 ' + valid.length + ' 个公钥';
      main = (weak ? '发现 ' + valid.length + ' 个 DKIM 公钥（含偏弱密钥）' : '发现 ' + valid.length + ' 个可用 DKIM 公钥');
      note = '选择器：' + valid.map((x) => x.selector + '（' + dkimKeyLabel(x) + '）').join('、') + ' · 已探测 ' + probed.length + ' 个选择器';
    } else if (revoked.length) {
      cls = 'warn'; tag = '空公钥'; main = '发现 ' + revoked.length + ' 个空公钥（已吊销）';
      note = '选择器 ' + revoked.map((x) => x.selector).join('、') + ' 返回 p=（空公钥），未发现可用 DKIM 公钥。';
    } else if (results.length && unavailable.length === results.length) {
      cls = 'unchecked'; tag = '未检查'; main = 'DKIM 选择器扫描失败'; note = '公共解析器暂不可用，稍后重试。';
    } else if (unavailable.length) {
      note = '已探测 ' + probed.length + ' 个选择器（其中 ' + unavailable.length + ' 个查询失败），未发现可用公钥；可试自定义选择器。';
    }
    const interesting = results.filter((x) => x.status === 'found' || x.status === 'revoked' || x.status === 'invalid');
    let extra = '';
    if (interesting.length) {
      extra = '<details class="dnsw-verdict-more"><summary>选择器明细（探测 ' + probed.length + ' 个）</summary><div class="dnsw-mini-list">' +
        interesting.map((x) => `<div class="dnsw-mini-row"><code>${esc(x.selector)}</code><span>${esc(x.valid ? dkimKeyLabel(x) : (x.revoked ? '空公钥 p=' : '无效记录'))}</span></div>`).join('') + '</div></details>';
    }
    return { cls, tag, main, note, extra, results, probedSelectors: probed };
  }
  async function buildMxInfo(mxRes) {
    if (isUnavailable(mxRes)) return { cls: 'unchecked', tag: '未检查', main: 'MX 查询失败', note: '公共解析器暂不可用，稍后重试。', records: [], extra: '', record: '' };
    const raw = answersOf(mxRes, 'MX');
    if (!raw.length) return { cls: 'warn', tag: '未配置', main: '未发现 MX 记录', note: '该域名没有声明收信服务器；若需要收信，请配置 MX 记录。', records: [], extra: '', record: '' };
    const parsed = raw.map((a) => Object.assign(parseMX(a.data), { ttl: a.ttl })).sort((a, b) => a.pref - b.pref || a.host.localeCompare(b.host));
    const nullMx = parsed.length === 1 && (parsed[0].host === '.' || parsed[0].host === '');
    if (nullMx) return { cls: 'muted', tag: 'Null MX', main: 'Null MX · 声明不接收邮件', note: '0 . 表示该域名明确不接收邮件（RFC 7505）。', records: parsed, extra: '', record: raw[0].data };
    const uniqueHosts = uniq(parsed.map((x) => x.host.toLowerCase()).filter((h) => h && h !== '.')).slice(0, 8);
    const resolved = await Promise.all(uniqueHosts.map(async (host) => {
      const [a4, a6] = await Promise.all([state.client.dohQuery(host, 'A', { timeout: 5000, deadline: 7000 }), state.client.dohQuery(host, 'AAAA', { timeout: 5000, deadline: 7000 })]);
      const a = isUnavailable(a4) ? [] : answersOf(a4, 'A').map((x) => x.data);
      const aaaa = isUnavailable(a6) ? [] : answersOf(a6, 'AAAA').map((x) => x.data);
      return { host, a, aaaa, unavailable: isUnavailable(a4) && isUnavailable(a6) };
    }));
    const map = {};
    resolved.forEach((x) => { map[x.host] = x; });
    const records = parsed.map((x) => {
      const m = map[x.host.toLowerCase()] || { a: [], aaaa: [], unavailable: false };
      return Object.assign({}, x, { provider: guessMxProvider(x.host), a: m.a, aaaa: m.aaaa, resolved: (m.a.length + m.aaaa.length) > 0, unavailable: m.unavailable });
    });
    const known = records.filter((x) => !x.unavailable);
    const unresolved = known.filter((x) => !x.resolved);
    const providers = uniq(records.map((x) => x.provider).filter(Boolean));
    let cls = 'ok', tag = 'MX 可用';
    let note = (providers.length ? providers.join(' / ') + ' · ' : '') + '按优先级从小到大尝试投递';
    if (unresolved.length) { cls = 'warn'; tag = '部分异常'; note += ' · ' + unresolved.length + ' 台主机无法解析'; }
    if (known.length && unresolved.length === known.length && known.length === records.length) { cls = 'bad'; tag = '解析异常'; }
    if (!known.length && records.some((x) => x.unavailable)) { cls = 'unchecked'; tag = '部分未检查'; note += ' · MX 主机查询失败，无法确认全部地址'; }
    const extra = '<details class="dnsw-verdict-more"><summary>收信服务器明细（' + records.length + ' 台）</summary><div class="dnsw-mini-list">' +
      records.map((x) => {
        const ips = x.a.concat(x.aaaa);
        const st = x.unavailable ? '查询失败' : (!x.resolved ? '无法解析' : ips.join(', '));
        return `<div class="dnsw-mini-row"><code>${x.pref} ${esc(x.host)}</code><span>${esc((x.provider ? x.provider + ' · ' : '') + st)}</span></div>`;
      }).join('') + '</div></details>';
    return { cls, tag, main: '发现 ' + parsed.length + ' 台收信服务器', note, records, extra, record: '' };
  }
  function buildMtaSts(domain, txtRes, aRes) {
    if (isUnavailable(txtRes) && isUnavailable(aRes)) return { cls: 'unchecked', tag: '未检查', main: 'MTA-STS 查询失败', note: '公共解析器暂不可用。', record: '', link: '' };
    const txs = isUnavailable(txtRes) ? [] : answersOf(txtRes, 'TXT').map((a) => decodeTxt(a.data));
    const rec = txs.find((t) => /^v=STSv1(?:\s*;|\s|$)/i.test(t.trim())) || '';
    const aIps = isUnavailable(aRes) ? [] : answersOf(aRes, 'A').map((a) => a.data);
    const link = 'https://mta-sts.' + domain + '/.well-known/mta-sts.txt';
    if (!rec) {
      if (isUnavailable(txtRes)) return { cls: 'unchecked', tag: '未检查', main: 'MTA-STS TXT 查询失败', note: '公共解析器暂不可用。', record: '', link };
      return { cls: 'muted', tag: '未发现', main: '未发现 MTA-STS TXT', note: '未发布 _mta-sts 策略标识；部分服务商会自动尝试 TLS 升级。', record: '', link: '' };
    }
    const tags = parseTags(rec);
    let cls = 'ok', tag = '已配置';
    let note = 'id=' + (tags.id || '—') + (aIps.length ? ' · mta-sts 主机已解析（' + aIps.join(', ') + '）' : ' · mta-sts 主机无 A 记录');
    if (isUnavailable(aRes)) { cls = 'warn'; tag = '部分未检查'; note = 'id=' + (tags.id || '—') + ' · mta-sts 主机查询失败，未能确认策略文件可达'; }
    else if (!aIps.length) { cls = 'warn'; tag = '主机未解析'; note = '已发布 TXT（id=' + (tags.id || '—') + '），但 mta-sts.' + domain + ' 没有 A 记录，客户端无法下载策略文件'; }
    return { cls, tag, main: 'MTA-STS 策略标识已发布', note, record: rec, link };
  }
  function buildTlsRpt(res) {
    if (isUnavailable(res)) return { cls: 'unchecked', tag: '未检查', main: 'TLS-RPT 查询失败', note: '公共解析器暂不可用。', record: '' };
    const txs = answersOf(res, 'TXT').map((a) => decodeTxt(a.data));
    const rec = txs.find((t) => /^v=TLSRPTv1(?:\s*;|\s|$)/i.test(t.trim())) || '';
    if (!rec) return { cls: 'muted', tag: '未发现', main: '未发现 TLS-RPT 记录', note: '没有发布 _smtp._tls TXT；TLS 失败报告不会发送到指定邮箱。', record: '' };
    const tags = parseTags(rec);
    return { cls: 'ok', tag: '已配置', main: 'TLS-RPT 报告地址已发布', note: 'rua=' + (tags.rua || '—'), record: rec };
  }
  function buildBimi(res) {
    if (isUnavailable(res)) return { cls: 'unchecked', tag: '未检查', main: 'BIMI 查询失败', note: '公共解析器暂不可用。', record: '' };
    const txs = answersOf(res, 'TXT').map((a) => decodeTxt(a.data));
    const rec = txs.find((t) => /^v=BIMI1(?:\s*;|\s|$)/i.test(t.trim())) || '';
    if (!rec) return { cls: 'muted', tag: '未发现', main: '未发现 BIMI 记录', note: '没有发布 default._bimi TXT；部分邮箱不会显示品牌头像。', record: '' };
    const tags = parseTags(rec);
    return { cls: 'ok', tag: '已配置', main: 'BIMI 品牌标识已发布', note: 'logo=' + (tags.l || '—') + ' · authority=' + (tags.a || '未提供'), record: rec };
  }
  function buildCaa(caaRes) {
    if (isUnavailable(caaRes)) return { cls: 'unchecked', tag: '未检查', main: 'CAA 查询失败', note: '公共解析器暂不可用。', record: '', records: [] };
    const records = answersOf(caaRes, 'CAA').map((a) => parseCAA(a.data));
    if (!records.length) return { cls: 'muted', tag: '未配置', main: '未配置 CAA 记录', note: '任何公共 CA 都可以为该域名签发证书（仍受域名验证约束）。', record: '', records: [] };
    const groups = uniq(records.map((r) => r.tag + ': ' + r.value));
    const note = groups.slice(0, 4).join(' · ') + (groups.length > 4 ? ' · 等 ' + groups.length + ' 项' : '');
    const lines = records.slice(0, 4).map((r) => r.raw);
    if (records.length > 4) lines.push('… 其余 ' + (records.length - 4) + ' 条见「复制本组」或 JSON 导出');
    return { cls: 'ok', tag: '已配置', main: '已配置 ' + records.length + ' 条 CAA 记录', note, record: lines.join('\n'), records };
  }
  function verdictCard(kind, title, v) {
    return `<article class="dnsw-verdict ${v.cls}" data-check="${kind}">
      <div class="dnsw-verdict-head"><b>${esc(title)}</b><span class="dnsw-verdict-tag">${esc(v.tag)}</span></div>
      <p class="dnsw-verdict-main">${esc(v.main)}</p>
      <p class="dnsw-verdict-note">${esc(v.note)}</p>
      ${v.record ? `<code>${esc(v.record)}</code>` : ''}
      ${v.extra || ''}
    </article>`;
  }
  function extCard(key, title, x) {
    return `<div class="dnsw-ext ${x.cls}" data-check="${key}">
      <div class="dnsw-ext-head"><span class="dnsw-ext-k">${esc(title)}</span><span class="dnsw-ext-tag">${esc(x.tag)}</span></div>
      <b class="dnsw-ext-main">${esc(x.main)}</b>
      <p class="dnsw-ext-note">${esc(x.note)}</p>
      ${x.record ? `<code class="dnsw-ext-rec">${esc(x.record)}</code>` : ''}
      ${x.link ? `<a class="dnsw-ext-link" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">打开策略文件 ↗</a>` : ''}
    </div>`;
  }
  function renderMailBody(root) {
    const panel = root.querySelector('#dnswMailPanel'); panel.hidden = false;
    const body = root.querySelector('#dnswMailBody');
    const m = state.last.mail; if (!m) return;
    const cards = [
      verdictCard('spf', 'SPF · 发信授权', m.spf),
      verdictCard('dmarc', 'DMARC · 伪造处理', m.dmarc),
      verdictCard('dkim', 'DKIM · 公钥选择器', m.dkim),
      verdictCard('mx', 'MX · 收信服务器', m.mx)
    ];
    const exts = [extCard('mta-sts', 'MTA-STS', m.mtaSts), extCard('tlsrpt', 'TLS-RPT', m.tlsRpt), extCard('bimi', 'BIMI', m.bimi), extCard('caa', 'CAA', m.caa)];
    body.innerHTML = `<div id="dnswMailGrid" class="dnsw-mail-grid">${cards.join('')}</div>
      <form id="dnswDkimForm" class="dnsw-dkim-form" novalidate>
        <label class="dnsw-dkim-label" for="dnswDkimInput">自定义 DKIM 选择器</label>
        <input id="dnswDkimInput" class="dnsw-dkim-input" type="text" placeholder="例如 20230601" value="${esc(state.lastDkimInput || '')}" spellcheck="false" autocomplete="off" autocapitalize="off">
        <button class="dnsw-btn-mini" type="submit">查这个选择器</button>
        <span class="dnsw-dkim-msg" id="dnswDkimMsg">${esc(state.dkimMsg || '')}</span>
      </form>
      <h4 class="dnsw-sub-h dnsw-ext-h">扩展检测 · 传输安全与证书授权</h4>
      <div id="dnswExtGrid" class="dnsw-ext-grid">${exts.join('')}</div>
      <p class="dnsw-fine">规则判定基于公共 DNS 记录原文：不验证 DKIM 签名有效性、不测试真实投递与黑名单；每张卡片只回答「记录看起来是否齐全」，不能替代真实发信测试。</p>`;
  }
  async function loadMail(root, seq, domain) {
    try {
      const c = state.client;
      const selectors = uniq(COMMON_DKIM.concat(state.customSelectors)).slice(0, 15);
      const txtP = c.dohQuery(domain, 'TXT');
      const dmarcP = c.dohQuery('_dmarc.' + domain, 'TXT');
      const mxP = c.dohQuery(domain, 'MX');
      const mtaTxtP = c.dohQuery('_mta-sts.' + domain, 'TXT');
      const mtaAP = c.dohQuery('mta-sts.' + domain, 'A');
      const tlsP = c.dohQuery('_smtp._tls.' + domain, 'TXT');
      const bimiP = c.dohQuery('default._bimi.' + domain, 'TXT');
      const caaP = c.dohQuery(domain, 'CAA');
      const dkimP = loadDkim(domain, selectors);
      const [txtR, dmarcR, mxR, mtaTxtR, mtaAR, tlsR, bimiR, caaR, dkimRaw] = await Promise.all([txtP, dmarcP, mxP, mtaTxtP, mtaAP, tlsP, bimiP, caaP, dkimP]);
      const [spf, dmarc, mx, mtaSts, tlsRpt, bimi, caa] = await Promise.all([
        analyzeSpf(domain, txtR), Promise.resolve(analyzeDmarc(dmarcR)), buildMxInfo(mxR),
        Promise.resolve(buildMtaSts(domain, mtaTxtR, mtaAR)), Promise.resolve(buildTlsRpt(tlsR)),
        Promise.resolve(buildBimi(bimiR)), Promise.resolve(buildCaa(caaR))
      ]);
      if (seq !== state.seq || state.destroyed) return;
      state.last.mail = { spf, dmarc, mx, mtaSts, tlsRpt, bimi, caa, dkim: summarizeDkim(dkimRaw) };
      renderMailBody(root);
    } catch (e) {
      if (seq !== state.seq || state.destroyed) return;
      state.last.mail = null;
      panelNote('#dnswMailPanel', '邮件与安全体检失败：' + esc(friendlyNetErr(e)));
    }
  }
  async function handleCustomDkim(root, raw) {
    if (!state.last || state.last.isIp || !state.last.mail) return;
    const sel = normalizeSelector(raw);
    const msg = root.querySelector('#dnswDkimMsg');
    if (!sel) { if (msg) msg.textContent = '选择器只能包含字母、数字、- 和 _（1-63 位）'; return; }
    state.lastDkimInput = sel;
    if (state.customSelectors.indexOf(sel) < 0) { state.customSelectors.push(sel); state.customSelectors = state.customSelectors.slice(-5); saveCustomSelectors(); }
    if (msg) msg.textContent = '正在查询 ' + sel + '._domainkey…';
    const seq = state.seq;
    const domain = state.last.queryName;
    const r = await probeDkimSelector(domain, sel);
    if (seq !== state.seq || state.destroyed || !state.last.mail) return;
    const prev = state.last.mail.dkim;
    const results = prev.results.filter((x) => x.selector !== sel).concat([r]);
    const probed = uniq(prev.probedSelectors.concat([sel]));
    state.last.mail.dkim = summarizeDkim({ results, probedSelectors: probed });
    state.dkimMsg = r.valid ? (sel + ' 找到公钥：' + dkimKeyLabel(r)) : (r.revoked ? sel + ' 是空公钥（已吊销）' : (r.status === 'unavailable' ? sel + ' 查询失败' : '未在 ' + sel + ' 找到 TXT 公钥'));
    renderMailBody(root);
    const msg2 = root.querySelector('#dnswDkimMsg'); if (msg2) msg2.textContent = state.dkimMsg;
  }

  /* ---------- export ---------- */
  function buildExport() {
    const L = state.last; if (!L) return null;
    const ledger = collectLedger();
    const cleanRes = (res) => ({
      resolver: res.via || (res.res && res.res.name) || 'DoH', endpoint: (res.res && res.res.ip) || '', status: res.statusName, ms: res.ms, ad: !!res.ad,
      answers: res.answers.map((a) => ({ name: a.name, type: a.typeName, ttl: a.ttl, data: a.typeName === 'TXT' ? decodeTxt(a.data) : a.data }))
    });
    return {
      tool: 'cfi.ccwu.cc DNS Workbench', version: VERSION, generatedAt: new Date().toISOString(),
      target: L.target, type: L.type, isIp: !!L.isIp, ptrName: L.isIp ? L.queryName : undefined,
      status: statusName(L.status), elapsedMs: L.ms,
      primary: L.primary.map((x) => Object.assign({ type: x.type }, cleanRes(x.res))),
      records: ledger.groups.map((g) => ({ type: g.type, answers: g.answers.map((a) => ({ name: a.name, ttl: a.ttl, data: a.typeName === 'TXT' ? decodeTxt(a.data) : a.data })) })),
      propagation: L.matrix ? {
        type: L.matrix.type, summary: L.matrix.summary, consistent: L.matrix.consistent,
        resolvers: L.matrix.items.map((x) => ({ resolver: x.res.name, status: x.statusName, ms: x.ms, available: !!x.responded, answers: x.recs.map((a) => x.type === 'TXT' ? decodeTxt(a.data) : a.data), error: x.error || null }))
      } : null,
      chain: L.chain ? { edges: L.chain.edges, finalHost: L.chain.finalHost, finalA: L.chain.finalA, finalAAAA: L.chain.finalAAAA, loop: L.chain.loop } : null,
      nameservers: L.ns ? { zone: L.ns.zone, ns: L.ns.ns, provider: L.ns.provider, resolved: L.ns.resolved.map((x) => ({ host: x.host, a: x.a, aaaa: x.aaaa })), tld: L.ns.tld, tldNs: L.ns.tldNs } : null,
      soa: L.soa ? { zone: L.soa.zone, mname: L.soa.mname, rname: L.soa.rname, serial: L.soa.serial, refresh: L.soa.refresh, retry: L.soa.retry, expire: L.soa.expire, minimum: L.soa.minimum } : null,
      dnssec: L.dnssec ? {
        zone: L.dnssec.apex, verdict: L.dnssec.verdict, ds: L.dnssec.ds, dnskey: L.dnssec.dnskey.map((k) => ({ flags: k.flags, alg: k.alg, keyTag: k.keyTag, role: k.role })),
        matchedKeyTags: L.dnssec.matched, rrsigSeen: L.dnssec.rrsigCount > 0, adTrue: L.dnssec.adTrue
      } : null,
      mail: L.mail ? {
        spf: { tag: L.mail.spf.tag, main: L.mail.spf.main, record: L.mail.spf.record, lookups: L.mail.spf.lookups, includes: L.mail.spf.includes },
        dmarc: { tag: L.mail.dmarc.tag, main: L.mail.dmarc.main, record: L.mail.dmarc.record, tags: L.mail.dmarc.tags },
        dkim: { tag: L.mail.dkim.tag, main: L.mail.dkim.main, valid: L.mail.dkim.results.filter((x) => x.valid).map((x) => ({ selector: x.selector, keyType: x.keyType, bits: x.bits })), probedSelectors: L.mail.dkim.probedSelectors },
        mx: { tag: L.mail.mx.tag, main: L.mail.mx.main, records: L.mail.mx.records },
        mtaSts: { tag: L.mail.mtaSts.tag, main: L.mail.mtaSts.main, record: L.mail.mtaSts.record },
        tlsRpt: { tag: L.mail.tlsRpt.tag, main: L.mail.tlsRpt.main, record: L.mail.tlsRpt.record },
        bimi: { tag: L.mail.bimi.tag, main: L.mail.bimi.main, record: L.mail.bimi.record },
        caa: { tag: L.mail.caa.tag, main: L.mail.caa.main, record: L.mail.caa.record }
      } : null
    };
  }
  function buildSummary() {
    const L = state.last; if (!L) return '';
    const st = collectLedger();
    let s = 'cfi.ccwu.cc DNS · ' + prettyTarget(L.target) + ' · ' + (L.isIp ? 'PTR' : L.type) + ' · ' + statusName(L.status);
    s += '\n记录：' + st.hit + ' 类命中 / ' + st.total + ' 条' + (st.minTtl != null ? ' · 最小 TTL ' + st.minTtl + 's' : '');
    if (L.matrix) s += '\n传播比对（' + L.matrix.type + '）：' + L.matrix.summary;
    if (L.chain && L.chain.edges.length) s += '\n解析链：' + L.chain.edges.map((e) => e.from + ' → ' + e.to).join(' → ');
    if (L.dnssec) s += '\nDNSSEC：' + L.dnssec.verdict.tag + ' · ' + L.dnssec.verdict.main;
    if (L.mail) s += '\nSPF：' + L.mail.spf.tag + ' · DMARC：' + L.mail.dmarc.tag + ' · DKIM：' + L.mail.dkim.tag + ' · MX：' + L.mail.mx.tag;
    return s;
  }
  function mdEsc(v) { return String(v == null ? '' : v).replace(/\|/g, '\\|').replace(/\r?\n/g, ' '); }
  function buildMarkdown() {
    const L = state.last; const exp = buildExport(); if (!L || !exp) return '';
    const lines = [];
    lines.push('# cfi.ccwu.cc DNS 检测结果');
    lines.push('');
    lines.push('- 目标：`' + exp.target + '`' + (exp.isIp ? '（PTR：`' + exp.ptrName + '`）' : ''));
    lines.push('- 类型：`' + exp.type + '`');
    lines.push('- 状态：`' + exp.primary[0].status + '` · 主解析器 `' + exp.primary[0].resolver + '` · ' + exp.elapsedMs + ' ms');
    lines.push('');
    lines.push('## 记录');
    if (!exp.records.length) lines.push('', '没有查到 ' + exp.type + ' 记录。');
    exp.records.forEach((g) => {
      lines.push('', '### ' + g.type + '（' + g.answers.length + ' 条）', '', '| 名称 | TTL | 值 |', '| --- | --- | --- |');
      g.answers.forEach((a) => lines.push('| `' + mdEsc(a.name) + '` | ' + a.ttl + 's | `' + mdEsc(a.data) + '` |'));
    });
    if (exp.propagation) {
      lines.push('', '## 传播比对（' + exp.propagation.type + '）', '', '- ' + exp.propagation.summary, '', '| 解析器 | 状态 | 耗时 | 答案 |', '| --- | --- | --- | --- |');
      exp.propagation.resolvers.forEach((r) => lines.push('| ' + r.resolver + ' | ' + r.status + ' | ' + r.ms + ' ms | ' + mdEsc(r.available ? (r.answers.join(' / ') || '无答案') : '不可用') + ' |'));
    }
    if (exp.chain) {
      lines.push('', '## 解析链', '');
      if (exp.chain.edges.length) lines.push('- CNAME：' + exp.chain.edges.map((e) => '`' + e.from + ' → ' + e.to + '`').join(' → '));
      lines.push('- 最终主机：`' + exp.chain.finalHost + '`');
      lines.push('- 最终地址：' + (exp.chain.finalA.concat(exp.chain.finalAAAA).map((ip) => '`' + ip + '`').join(' · ') || '无'));
    }
    if (exp.nameservers) {
      lines.push('', '## NS 与 SOA', '', '- 区域：`' + exp.nameservers.zone + '`' + (exp.nameservers.provider ? ' · ' + exp.nameservers.provider : ''));
      exp.nameservers.resolved.forEach((n) => lines.push('- NS `' + n.host + '`：' + (n.a.concat(n.aaaa).map((ip) => '`' + ip + '`').join(' ') || '地址未解析')));
      if (exp.soa) lines.push('- SOA：`' + exp.soa.mname + '` · `' + rnameEmail(exp.soa.rname) + '` · serial `' + exp.soa.serial + '` · refresh ' + exp.soa.refresh + 's · retry ' + exp.soa.retry + 's · expire ' + exp.soa.expire + 's · minimum ' + exp.soa.minimum + 's');
    }
    if (exp.dnssec) {
      lines.push('', '## DNSSEC', '', '- 区域：`' + exp.dnssec.zone + '`');
      lines.push('- 结论：**' + exp.dnssec.verdict.tag + '** · ' + exp.dnssec.verdict.main);
      lines.push('- DS：' + (exp.dnssec.ds.length ? exp.dnssec.ds.map((x) => 'keyTag ' + x.keyTag).join(' / ') : '未找到'));
      lines.push('- DNSKEY：' + (exp.dnssec.dnskey.length ? exp.dnssec.dnskey.map((x) => x.role + ' ' + x.keyTag).join(' / ') : '未找到'));
      lines.push('- 匹配 keyTag：' + (exp.dnssec.matchedKeyTags.join(' / ') || '无') + ' · AD=' + exp.dnssec.adTrue);
    }
    if (exp.mail) {
      lines.push('', '## 邮件与安全', '', '| 检查 | 结果 | 说明 |', '| --- | --- | --- |');
      [['SPF', exp.mail.spf], ['DMARC', exp.mail.dmarc], ['DKIM', exp.mail.dkim], ['MX', exp.mail.mx], ['MTA-STS', exp.mail.mtaSts], ['TLS-RPT', exp.mail.tlsRpt], ['BIMI', exp.mail.bimi], ['CAA', exp.mail.caa]].forEach(([k, v]) => {
        lines.push('| ' + k + ' | ' + mdEsc(v.tag) + ' | ' + mdEsc(v.main) + ' |');
      });
    }
    lines.push('', '---', 'Generated by cfi.ccwu.cc DNS Workbench v' + VERSION);
    return lines.join('\n');
  }
  function renderExport(root) {
    renderExportStats(root);
    renderRaw(root);
  }

  /* ---------- panels visibility ---------- */
  function setDomainPanels(root, show) {
    ['#dnswChainPanel', '#dnswNsPanel', '#dnswDnssecPanel', '#dnswMailPanel'].forEach((id) => { root.querySelector(id).hidden = !show; });
  }
  function pickPrimary(results) {
    return results.find((x) => x.res.status === 0) || results.find((x) => x.res.status === 3) || results[0];
  }
  function errorResult(type, e) {
    const base = fakeErr(friendlyNetErr(e));
    return Object.assign({}, base, { resolver: RESOLVERS[0], res: RESOLVERS[0], requestType: type });
  }

  /* ---------- main query ---------- */
  async function runQuery(root, rawInput, opts) {
    opts = opts || {};
    if (state.destroyed) return;
    const norm = normalizeInput(rawInput);
    const input = root.querySelector('#dnswInput');
    if (norm.kind === 'empty' || norm.kind === 'invalid') {
      showQueryError(root, '请输入有效的域名或 IP，例如 example.com、cfi.ccwu.cc 或 8.8.8.8（不需要带 https:// 或路径）。');
      try { input.focus(); } catch (e) {}
      return;
    }
    const seq = ++state.seq;
    state.propSeq++;
    hideQueryError(root);
    let queryName, target, isIp = false, ip = '';
    if (norm.kind === 'ip') { isIp = true; ip = norm.ip; target = norm.ip; queryName = norm.ptr; }
    else { target = norm.domain; queryName = norm.domain; }
    const activeType = isIp ? 'PTR' : (TYPES.indexOf(state.type) >= 0 ? state.type : 'ALL');
    state.current = { target, queryName, isIp, ip, type: activeType };
    state.activeType = activeType;
    input.value = norm.kind === 'ip' ? norm.ip : prettyTarget(norm.domain);
    updateTypeChips(root);
    syncUrl(target, activeType, isIp);

    const loading = root.querySelector('#dnswLoading');
    const loadingText = root.querySelector('#dnswLoadingText');
    loading.hidden = false;
    loadingText.textContent = '正在向公共 DoH 查询 ' + (activeType === 'ALL' ? '8 类常用记录' : activeType + ' 记录') + '…';
    const submit = root.querySelector('#dnswSubmit');
    submit.disabled = true; submit.textContent = '解析中…';
    const resultEl = root.querySelector('#dnswResult');
    resultEl.hidden = true;

    addRecent(target, activeType, isIp);
    renderHistory(root);
    state.stats.queries++;
    state.lastDkimInput = ''; state.dkimMsg = '';
    const started = performance.now();
    const types = activeType === 'ALL' ? CORE_TYPES.slice() : [activeType];
    let results;
    try {
      results = await Promise.all(types.map(async (t) => ({ type: t, res: await state.client.dohQuery(queryName, t, { do: false }) })));
    } catch (e) {
      results = types.map((t) => ({ type: t, res: errorResult(t, e) }));
    }
    if (seq !== state.seq || state.destroyed) return;
    const elapsed = Math.max(1, Math.round(performance.now() - started));
    loading.hidden = true;
    submit.disabled = false; submit.textContent = '解析';

    const allUnreachable = results.every((x) => !x.res || x.res.status === -1);
    if (allUnreachable) {
      resultEl.hidden = true;
      showQueryError(root, '公共 DNS 解析器暂时不可用（网络无法连接）。请检查网络后重试，或稍后再试。');
      return;
    }
    const primaryRes = pickPrimary(results);
    const mainStatus = primaryRes.res.status;
    const st = { groups: [], total: 0, hit: 0, minTtl: null, missing: [], failed: [] };
    results.forEach((item) => { const ans = answersOf(item.res, item.type); if (ans.length) st.total += ans.length; });
    state.stats.records += st.total;
    state.stats.ms.push(elapsed);
    const propType = isIp ? 'PTR' : (activeType !== 'ALL' ? activeType : (PROP_TYPES.indexOf(state.propType) >= 0 ? state.propType : 'A'));
    state.propType = propType;
    state.last = {
      target, queryName, isIp, ip, type: activeType, at: new Date().toISOString(),
      primary: results, primaryRes, ms: elapsed, status: mainStatus,
      matrix: null, chain: null, ns: null, soa: null, dnssec: null, mail: null, propType
    };
    resultEl.hidden = false;
    renderHero(root);
    renderStatePanel(root);
    const ledgerPanel = root.querySelector('#dnswLedgerPanel');
    ledgerPanel.hidden = mainStatus !== 0 && !results.some((x) => x.res.status === 0);
    renderLedger(root);
    renderExport(root);
    const domainData = !isIp && mainStatus === 0;
    setDomainPanels(root, domainData);
    const propPanel = root.querySelector('#dnswPropPanel');
    propPanel.hidden = false;
    const propSel = root.querySelector('#dnswPropType');
    if (propSel) { propSel.value = propType; propSel.disabled = isIp; }
    runPropagation(root, state.last, propType);
    if (domainData) {
      panelLoading('#dnswChainPanel', '正在展开 CNAME 解析链…');
      panelLoading('#dnswNsPanel', '正在查询 NS 委派与 SOA 参数…');
      panelLoading('#dnswDnssecPanel', '正在检查 DS / DNSKEY 与 AD 位…');
      panelLoading('#dnswMailPanel', '正在体检 SPF / DMARC / DKIM / MX 与传输安全…');
      loadChain(root, seq, queryName);
      loadNsSoa(root, seq, queryName);
      loadDnssec(root, seq, queryName);
      loadMail(root, seq, queryName);
    }
    if (opts.fromUser) { try { resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }
  }

  /* ---------- bindings ---------- */
  function bind(root, ctx) {
    const input = root.querySelector('#dnswInput');
    root.addEventListener('submit', (e) => {
      const form = e.target;
      if (!form || !form.id) return;
      if (form.id === 'dnswForm') { e.preventDefault(); runQuery(root, input.value, { fromUser: true }); }
      else if (form.id === 'dnswDkimForm') { e.preventDefault(); const ds = root.querySelector('#dnswDkimInput'); handleCustomDkim(root, ds ? ds.value : ''); }
    });
    input.addEventListener('input', () => { hideQueryError(root); updateTypeChips(root); });
    root.addEventListener('change', (e) => {
      const t = e.target;
      if (t && t.id === 'dnswPropType' && state.last) {
        state.propType = t.value; state.last.propType = t.value;
        runPropagation(root, state.last, t.value);
      }
      if (t && t.id === 'dnswPropExt' && state.last) {
        state.propExt = !!t.checked;
        const sel = root.querySelector('#dnswPropType');
        const pt = sel ? sel.value : (state.last.propType || state.propType);
        runPropagation(root, state.last, pt);
      }
    });
    root.addEventListener('click', (e) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      const typeBtn = t.closest('[data-dnsw-type]');
      if (typeBtn) {
        e.preventDefault();
        const n = normalizeInput(input.value);
        const type = typeBtn.dataset.dnswType;
        if (n.kind === 'ip' && type !== 'PTR') { ctx.toast('IP 地址支持 PTR 反向解析'); return; }
        if (n.kind !== 'ip') state.type = type;
        state.activeType = n.kind === 'ip' ? 'PTR' : type;
        updateTypeChips(root);
        runQuery(root, input.value || 'example.com', { fromUser: true });
        return;
      }
      const sample = t.closest('[data-dnsw-sample]');
      if (sample) {
        e.preventDefault();
        input.value = sample.dataset.dnswSample;
        updateTypeChips(root);
        runQuery(root, input.value, { fromUser: true });
        return;
      }
      const hist = t.closest('[data-dnsw-history]');
      if (hist) {
        e.preventDefault();
        const item = state.recent[Number(hist.dataset.dnswHistory)];
        if (!item) return;
        input.value = prettyTarget(item.q);
        const n = normalizeInput(item.q);
        if (n.kind === 'domain') state.type = (item.type && TYPES.indexOf(item.type) >= 0) ? item.type : 'ALL';
        updateTypeChips(root);
        runQuery(root, input.value, { fromUser: true });
        return;
      }
      if (t.closest('#dnswHistoryClear')) {
        e.preventDefault(); state.recent = []; saveRecent(); renderHistory(root); ctx.toast('已清空最近查询'); return;
      }
      const copyEl = t.closest('[data-dnsw-copy]');
      if (copyEl) { e.preventDefault(); ctx.copy(copyEl.dataset.dnswCopy, '已复制'); return; }
      const blockBtn = t.closest('[data-dnsw-copy-block]');
      if (blockBtn) {
        e.preventDefault();
        if (!state.last) return;
        const type = blockBtn.dataset.dnswCopyBlock;
        const item = state.last.primary.find((x) => x.type === type);
        if (!item) return;
        const lines = answersOf(item.res, type).map((a) => (a.name || state.last.queryName) + '\t' + a.ttl + '\t' + a.typeName + '\t' + (a.typeName === 'TXT' ? decodeTxt(a.data) : a.data));
        ctx.copy(lines.join('\n'), '本组记录已复制');
        return;
      }
      const rawBtn = t.closest('[data-dnsw-copy-raw]');
      if (rawBtn) {
        e.preventDefault();
        if (!state.last) return;
        const item = state.last.primary.find((x) => x.type === rawBtn.dataset.dnswCopyRaw);
        if (item) ctx.copy(JSON.stringify(item.res.raw || { error: item.res.error || 'no response' }, null, 2), '原始 JSON 已复制');
        return;
      }
      if (t.closest('[data-dnsw-copy-dig]')) {
        e.preventDefault(); const d = buildDig(); if (d) ctx.copy(d, 'dig 文本已复制'); return;
      }
      if (t.closest('#dnswCopyTarget')) {
        e.preventDefault(); if (state.last) ctx.copy(state.last.target, '目标已复制'); return;
      }
      if (t.closest('#dnswCopySummary')) {
        e.preventDefault(); const s = buildSummary(); if (s) ctx.copy(s, '摘要已复制'); else ctx.toast('还没有可复制的结果'); return;
      }
      if (t.closest('#dnswCopyHeroLink') || t.closest('#dnswCopyLink')) {
        e.preventDefault();
        if (!state.last) return ctx.toast('还没有可复制的链接');
        const L = state.last;
        const url = location.origin + '/dns?q=' + encodeURIComponent(L.target) + (L.isIp ? '&type=PTR' : (L.type === 'ALL' ? '' : '&type=' + encodeURIComponent(L.type)));
        ctx.copy(url, '分享链接已复制');
        return;
      }
      if (t.closest('#dnswExportJson')) {
        e.preventDefault(); const o = buildExport(); if (!o) return ctx.toast('还没有可导出的结果');
        ctx.copy(JSON.stringify(o, null, 2), 'JSON 已复制'); return;
      }
      if (t.closest('#dnswDownloadJson')) {
        e.preventDefault(); const o = buildExport(); if (!o) return ctx.toast('还没有可导出的结果');
        ctx.download('box-dns-' + String(o.target || 'report').replace(/[^a-z0-9._-]+/gi, '_') + '.json', JSON.stringify(o, null, 2), 'application/json;charset=utf-8');
        ctx.toast('JSON 已下载'); return;
      }
      if (t.closest('#dnswExportMd')) {
        e.preventDefault(); const md = buildMarkdown(); if (!md) return ctx.toast('还没有可导出的结果');
        ctx.copy(md, 'Markdown 已复制'); return;
      }
      if (t.closest('#dnswPropRun')) {
        e.preventDefault();
        if (state.last) { const sel = root.querySelector('#dnswPropType'); const pt = sel ? sel.value : state.last.propType; state.propType = pt; state.last.propType = pt; runPropagation(root, state.last, pt); }
        return;
      }
    });
  }

  BT.dns = function (root, ctx) {
    rootRef = root;
    state.destroyed = false;
    state.seq = 0; state.propSeq = 0;
    state.client = makeClient();
    state.type = 'ALL'; state.activeType = 'ALL'; state.propType = 'A'; state.propExt = false;
    state.recent = loadRecent();
    state.customSelectors = loadCustomSelectors();
    state.last = null; state.current = null;
    state.stats = { queries: 0, records: 0, probes: 0, ms: [] };
    state.lastDkimInput = ''; state.dkimMsg = '';
    let tParam = '';
    try { tParam = (new URLSearchParams(location.search).get('type') || '').toUpperCase(); } catch (e) {}
    if (TYPES.indexOf(tParam) >= 0) state.type = tParam;
    root.innerHTML = templateHtml();
    renderHistory(root);
    updateTypeChips(root);
    bind(root, ctx);
    const input = root.querySelector('#dnswInput');
    let qParam = '';
    try { qParam = (new URLSearchParams(location.search).get('q') || '').trim(); } catch (e) {}
    if (qParam) {
      const n = normalizeInput(qParam);
      if (n.kind === 'empty' || n.kind === 'invalid') {
        input.value = 'example.com';
        runQuery(root, 'example.com', { fromInit: true });
        showQueryError(root, 'URL 中的 q 参数不是有效的域名或 IP，已改为显示 example.com。');
      } else {
        input.value = qParam;
        runQuery(root, qParam, { fromInit: true });
      }
    } else {
      input.value = 'example.com';
      runQuery(root, 'example.com', { fromInit: true });
    }
    return function cleanup() {
      state.destroyed = true;
      state.seq++;
      state.propSeq++;
      activeControllers.forEach((c) => { try { c.abort(); } catch (e) {} });
      activeControllers.clear();
      state.client = null;
      state.last = null;
    };
  };

  BT.dnsWorkbench = true;
})();