/* ==========================================================================
   cfi.ccwu.cc — IP Workbench (/ip)
   Address intelligence: geo + ASN + dot map + purity/risk + DNS/mail + batch
   + WebRTC check + export. Browser-first, multi-source failover, same-origin Worker fallback when public endpoints are blocked.
   ========================================================================== */
(function () {
  'use strict';

  const BT = window.BoxTools = window.BoxTools || {};

  /* ---------- tiny helpers ---------- */
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad2 = (n) => String(n).padStart(2, '0');
  const numOrNull = (v) => { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? n : null; };
  let regionNames = null;
  try { regionNames = new Intl.DisplayNames(['zh-CN'], { type: 'region' }); } catch (e) { regionNames = null; }

  function zhCountry(cc, fallback) {
    const c = String(cc || '').toUpperCase();
    if (/^[A-Z]{2}$/.test(c) && regionNames) {
      try { const n = regionNames.of(c); if (n && n !== c) return n; } catch (e) {}
    }
    return fallback || c || '—';
  }
  function fmtOffset(sec) {
    if (sec == null || !Number.isFinite(Number(sec))) return '';
    const s = Number(sec);
    const sign = s >= 0 ? '+' : '-';
    const m = Math.round(Math.abs(s) / 60);
    const h = Math.floor(m / 60), mm = m % 60;
    return 'UTC' + sign + h + (mm ? ':' + pad2(mm) : '');
  }
  function browserTz() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; }
  }
  function tzOffsetNow(tzId) {
    if (!tzId) return null;
    try {
      const d = new Date();
      const dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: tzId, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
      const p = {};
      dtf.formatToParts(d).forEach((x) => { if (x.type !== 'literal') p[x.type] = x.value; });
      const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
      return Math.round((asUTC - (d.getTime() - d.getMilliseconds())) / 1000);
    } catch (e) { return null; }
  }
  function timeInZone(d, tz) {
    try {
      return new Intl.DateTimeFormat('zh-CN', { timeZone: tz || 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(d);
    } catch (e) { return '--:--:--'; }
  }
  function dateInZone(d, tz) {
    try {
      return new Intl.DateTimeFormat('zh-CN', { timeZone: tz || 'UTC', month: '2-digit', day: '2-digit', weekday: 'short' }).format(d);
    } catch (e) { return ''; }
  }
  function flagHtml(cc) {
    const c = String(cc || '').toLowerCase();
    if (!/^[a-z]{2}$/.test(c)) return '';
    return '<span class="ipw-flag-wrap"><img class="ipw-flag" src="/assets/flags/' + c + '.svg" width="26" height="18" alt="" loading="lazy"><span class="ipw-flag-fb" aria-hidden="true">' + c.toUpperCase() + '</span></span>';
  }
  function countryLabel(rec) {
    if (!rec || !rec.cc) return rec && rec.country ? esc(rec.country) : '—';
    const zh = zhCountry(rec.cc, rec.country);
    return flagHtml(rec.cc) + esc(zh) + ' <small>' + esc(rec.cc) + (rec.country && rec.country !== zh ? ' · ' + esc(rec.country) : '') + '</small>';
  }

  /* ---------- fetch helpers ---------- */
  async function fetchText(url, ms, headers, extra) {
    const ctl = new AbortController();
    const timer = window.setTimeout(() => ctl.abort(), ms || 7000);
    try {
      const init = { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers: headers || { Accept: '*/*' }, signal: ctl.signal };
      if (extra) Object.assign(init, extra);
      const r = await fetch(url, init);
      const text = await r.text();
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return text;
    } finally { window.clearTimeout(timer); }
  }
  async function fetchJSON(url, ms, headers, extra) {
    const text = await fetchText(url, ms, headers || { Accept: 'application/json' }, extra);
    try { return JSON.parse(text); } catch (e) { throw new Error('BAD_JSON'); }
  }

  /* ---------- IP address utilities ---------- */
  function v4Parts(s) {
    if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(String(s || ''))) return null;
    const p = String(s).split('.').map(Number);
    return p.every((n) => n >= 0 && n <= 255) ? p : null;
  }
  function v6Groups(raw) {
    let s = String(raw == null ? '' : raw).trim().toLowerCase();
    if (s.indexOf(':') < 0) return null;
    if (s.indexOf('%') >= 0) s = s.split('%')[0];
    if (s.indexOf(':::') >= 0) return null;
    const lastColon = s.lastIndexOf(':');
    const tail = s.slice(lastColon + 1);
    if (tail.indexOf('.') >= 0) {
      const p = v4Parts(tail);
      if (!p) return null;
      const hi = ((p[0] << 8) | p[1]).toString(16);
      const lo = ((p[2] << 8) | p[3]).toString(16);
      s = s.slice(0, lastColon + 1) + hi + ':' + lo;
    }
    const dbl = s.split('::');
    if (dbl.length > 2) return null;
    const headS = dbl[0], restS = dbl.length === 2 ? dbl[1] : '';
    const head = headS ? headS.split(':') : [];
    const rest = restS ? restS.split(':') : [];
    const all = dbl.length === 2 ? head.concat(rest) : head;
    if (all.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
    const nums = all.map((g) => parseInt(g, 16));
    if (dbl.length === 2) {
      if (nums.length >= 8) return null;
      const zeros = new Array(8 - nums.length).fill(0);
      return head.map((g) => parseInt(g, 16)).concat(zeros, rest.map((g) => parseInt(g, 16)));
    }
    return nums.length === 8 ? nums : null;
  }
  function canonicalV6(g) {
    let bestStart = -1, bestLen = 0, i = 0;
    while (i < 8) {
      if (g[i] === 0) {
        let j = i;
        while (j < 8 && g[j] === 0) j++;
        if (j - i > bestLen) { bestLen = j - i; bestStart = i; }
        i = j;
      } else i++;
    }
    if (bestLen < 2) return g.map((x) => x.toString(16)).join(':');
    const left = g.slice(0, bestStart).map((x) => x.toString(16)).join(':');
    const right = g.slice(bestStart + bestLen).map((x) => x.toString(16)).join(':');
    return left + '::' + right;
  }
  function normalizeIpText(ip) {
    const s = String(ip == null ? '' : ip).trim().replace(/^\[|\]$/g, '');
    const g = v6Groups(s);
    if (g) return canonicalV6(g);
    const p = v4Parts(s);
    return p ? p.join('.') : '';
  }
  function v4ToLong(p) { return p[0] * 16777216 + p[1] * 65536 + p[2] * 256 + p[3]; }
  function longToV4(n) {
    return [Math.floor(n / 16777216) % 256, Math.floor(n / 65536) % 256, Math.floor(n / 256) % 256, Math.floor(n) % 256].join('.');
  }
  function v6ToBig(g) { return g.reduce((a, x) => (a << BigInt(16)) | BigInt(x), BigInt(0)); }
  function reversePtrName(ip) {
    const p = v4Parts(ip);
    if (p) return p.slice().reverse().join('.') + '.in-addr.arpa';
    const g = v6Groups(ip);
    if (!g) return '';
    const hex = g.map((x) => x.toString(16).padStart(4, '0')).join('');
    return hex.split('').reverse().join('.') + '.ip6.arpa';
  }
  function classifyAddress(ip) {
    const p = v4Parts(ip);
    if (p) {
      const [a, b] = p;
      const c = p.join('.');
      if (a === 0) return { family: 4, kind: '本网络 / 未指定地址', queryable: false };
      if (a === 10) return { family: 4, kind: '私有地址（RFC 1918）', queryable: false };
      if (a === 100 && b >= 64 && b <= 127) return { family: 4, kind: '运营商级 NAT（CGNAT）', queryable: false };
      if (a === 127) return { family: 4, kind: '环回地址', queryable: false };
      if (a === 169 && b === 254) return { family: 4, kind: '链路本地地址', queryable: false };
      if (a === 172 && b >= 16 && b <= 31) return { family: 4, kind: '私有地址（RFC 1918）', queryable: false };
      if (a === 192 && b === 0 && p[2] === 0) return { family: 4, kind: 'IETF 协议保留地址', queryable: false };
      if (a === 192 && b === 0 && p[2] === 2) return { family: 4, kind: '文档示例地址（TEST-NET-1）', queryable: false };
      if (a === 192 && b === 168) return { family: 4, kind: '私有地址（RFC 1918）', queryable: false };
      if (a === 198 && (b === 18 || b === 19)) return { family: 4, kind: '网络基准测试保留地址', queryable: false };
      if (a === 198 && b === 51 && p[2] === 100) return { family: 4, kind: '文档示例地址（TEST-NET-2）', queryable: false };
      if (a === 203 && b === 0 && p[2] === 113) return { family: 4, kind: '文档示例地址（TEST-NET-3）', queryable: false };
      if (a >= 224 && a <= 239) return { family: 4, kind: '组播地址', queryable: false };
      if (a >= 240) return { family: 4, kind: c === '255.255.255.255' ? '受限广播地址' : '保留地址', queryable: false };
      return { family: 4, kind: '公网地址', queryable: true };
    }
    const g = v6Groups(ip);
    if (g) {
      if (g.every((x) => x === 0)) return { family: 6, kind: '未指定地址', queryable: false };
      if (g.slice(0, 7).every((x) => x === 0) && g[7] === 1) return { family: 6, kind: '环回地址', queryable: false };
      if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) return { family: 6, kind: 'IPv4 映射地址', queryable: false };
      const w0 = g[0], w1 = g[1];
      if ((w0 & 0xffc0) === 0xfe80) return { family: 6, kind: '链路本地地址', queryable: false };
      if ((w0 & 0xfe00) === 0xfc00) return { family: 6, kind: '唯一本地地址（ULA）', queryable: false };
      if ((w0 & 0xff00) === 0xff00) return { family: 6, kind: '组播地址', queryable: false };
      if (w0 === 0x2001 && w1 === 0x0db8) return { family: 6, kind: '文档示例地址', queryable: false };
      if (w0 === 0x2002) return { family: 6, kind: '6to4 隧道地址（公网）', queryable: true };
      if (w0 === 0x2001 && w1 === 0x0000) return { family: 6, kind: 'Teredo 隧道地址（公网）', queryable: true };
      if ((w0 & 0xe000) === 0x2000) return { family: 6, kind: '公网单播地址', queryable: true };
      return { family: 6, kind: '非全局单播 / 保留地址', queryable: false };
    }
    return { family: 0, kind: '未知地址', queryable: false };
  }
  function normalizeTarget(raw) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return { kind: 'empty' };
    let v = s;
    if (v.startsWith('[') && v.endsWith(']')) v = v.slice(1, -1);
    const pv = v4Parts(v);
    if (pv) return { kind: 'ip', ip: pv.join('.'), version: 4, shown: pv.join('.') };
    const gv = v6Groups(v);
    if (gv) { const ip = canonicalV6(gv); return { kind: 'ip', ip, version: 6, shown: ip }; }
    let h = s;
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(h)) {
      try { h = new URL(s).hostname; } catch (e) { return { kind: 'invalid' }; }
    } else {
      h = h.replace(/^\/\//, '').split(/[\/?#]/)[0];
    }
    if (h.indexOf('@') >= 0) h = h.split('@').pop();
    if (h.startsWith('[')) {
      const end = h.indexOf(']');
      if (end > 0) {
        const inner = h.slice(1, end);
        const gi = v6Groups(inner);
        if (gi) { const ip = canonicalV6(gi); return { kind: 'ip', ip, version: 6, shown: ip }; }
        h = h.slice(end + 1);
      }
    }
    if (/:\d{1,5}$/.test(h) && h.indexOf(':') === h.lastIndexOf(':')) h = h.replace(/:\d+$/, '');
    h = h.replace(/\.$/, '').toLowerCase();
    if (!h) return { kind: 'invalid' };
    const p2 = v4Parts(h);
    if (p2) return { kind: 'ip', ip: p2.join('.'), version: 4, shown: p2.join('.') };
    const g2 = v6Groups(h);
    if (g2) { const ip = canonicalV6(g2); return { kind: 'ip', ip, version: 6, shown: ip }; }
    let ascii = h;
    try { ascii = new URL('http://' + h).hostname; } catch (e) { return { kind: 'invalid' }; }
    ascii = ascii.replace(/\.$/, '').toLowerCase();
    if (ascii.length > 253) return { kind: 'invalid' };
    const labels = ascii.split('.');
    if (labels.length < 2) return { kind: 'invalid' };
    if (!labels.every((l) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(l))) return { kind: 'invalid' };
    const tld = labels[labels.length - 1];
    if (!(/^[a-z]{2,63}$/.test(tld) || tld.startsWith('xn--'))) return { kind: 'invalid' };
    return { kind: 'host', host: ascii, shown: h };
  }

  /* ---------- providers ---------- */
  function parseAsn(v) {
    if (v == null || v === '') return '';
    const m = String(v).match(/\d+/);
    return m ? 'AS' + m[0] : '';
  }
  function parseUtcOffsetText(s) {
    if (s == null) return null;
    if (typeof s === 'number') return s;
    const m = String(s).trim().match(/^([+-])(\d{2}):?(\d{2})$/);
    if (!m) return null;
    return (m[1] === '-' ? -1 : 1) * (parseInt(m[2], 10) * 3600 + parseInt(m[3], 10) * 60);
  }
  function finalizeRecord(raw, requested) {
    const base = {
      ip: '', version: 0, cc: '', country: '', continent: '', continentCode: '', region: '', regionCode: '',
      city: '', postal: '', calling: '', lat: null, lon: null, asn: '', isp: '', org: '', domain: '',
      connType: '', tzId: '', tzOff: null, source: '', private: false, lookupFailed: false, reservedKind: ''
    };
    const rec = Object.assign(base, raw || {});
    const norm = normalizeIpText(rec.ip || requested || '');
    rec.ip = norm || String(rec.ip || requested || '');
    rec.version = v6Groups(rec.ip) ? 6 : (v4Parts(rec.ip) ? 4 : 0);
    ['cc', 'country', 'continent', 'continentCode', 'region', 'regionCode', 'city', 'postal', 'calling', 'asn', 'isp', 'org', 'domain', 'connType', 'tzId', 'source', 'reservedKind'].forEach((k) => { rec[k] = rec[k] == null ? '' : String(rec[k]); });
    rec.cc = rec.cc.toUpperCase();
    rec.calling = rec.calling.replace(/^\++/, '');
    rec.asn = parseAsn(rec.asn);
    rec.lat = numOrNull(rec.lat);
    rec.lon = numOrNull(rec.lon);
    rec.tzOff = numOrNull(rec.tzOff);
    if (rec.tzOff == null && rec.tzId) rec.tzOff = tzOffsetNow(rec.tzId);
    return rec;
  }
  const PROVIDERS = [
    {
      id: 'ipwho.is',
      url: (ip) => ip ? ('https://ipwho.is/' + encodeURIComponent(ip)) : ('https://ipwho.is/?_=' + Date.now()),
      parse: (d, reqIp) => {
        if (!d || d.success === false) throw new Error((d && d.message) || 'ipwho failed');
        const c = d.connection || {}, tz = d.timezone || {};
        return {
          ip: d.ip || reqIp || '', cc: d.country_code || '', country: d.country || '',
          continent: d.continent || '', continentCode: d.continent_code || '',
          region: d.region || '', regionCode: d.region_code || '', city: d.city || '',
          postal: d.postal || '', calling: d.calling_code || '', lat: d.latitude, lon: d.longitude,
          asn: c.asn, isp: c.isp || c.org || '', org: c.org || c.isp || '', domain: c.domain || '',
          connType: String(c.type || '').toLowerCase(), tzId: tz.id || '',
          tzOff: typeof tz.offset === 'number' ? tz.offset : null, source: 'ipwho.is'
        };
      }
    },
    {
      id: 'GeoJS',
      url: (ip) => ip ? ('https://get.geojs.io/v1/ip/geo/' + encodeURIComponent(ip) + '.json') : ('https://get.geojs.io/v1/ip/geo.json?t=' + Date.now()),
      parse: (d, reqIp) => {
        if (!d || !d.ip) throw new Error('geojs failed');
        const org = d.organization_name || d.organization || '';
        return {
          ip: d.ip || reqIp || '', cc: d.country_code || '', country: d.country || '',
          continent: '', continentCode: d.continent_code || '', region: d.region || '', city: d.city || '',
          lat: d.latitude, lon: d.longitude, asn: d.asn, isp: org, org, domain: '',
          connType: '', tzId: d.timezone || '', tzOff: null, source: 'GeoJS'
        };
      }
    },
    {
      id: 'ipapi.co',
      fetchOpts: { referrerPolicy: 'strict-origin-when-cross-origin' },
      url: (ip) => ip ? ('https://ipapi.co/' + encodeURIComponent(ip) + '/json/') : ('https://ipapi.co/json/?t=' + Date.now()),
      parse: (d, reqIp) => {
        if (!d || d.error) throw new Error((d && d.reason) || 'ipapi failed');
        return {
          ip: d.ip || reqIp || '', cc: d.country_code || '', country: d.country_name || '',
          continent: '', continentCode: d.continent_code || '', region: d.region || '', city: d.city || '',
          postal: d.postal || '', calling: d.country_calling_code || '', lat: d.latitude, lon: d.longitude,
          asn: d.asn, isp: d.org || '', org: d.org || '', domain: '', connType: '',
          tzId: d.timezone || '', tzOff: parseUtcOffsetText(d.utc_offset), source: 'ipapi.co'
        };
      }
    },
    {
      id: 'ip.sb',
      url: (ip) => ip ? ('https://api.ip.sb/geoip/' + encodeURIComponent(ip)) : 'https://api.ip.sb/geoip',
      parse: (d, reqIp) => {
        if (!d || !d.ip) throw new Error('ip.sb failed');
        return {
          ip: d.ip || reqIp || '', cc: d.country_code || '', country: d.country || '',
          continent: '', continentCode: d.continent_code || '', region: d.region || '', city: d.city || '',
          lat: d.latitude, lon: d.longitude, asn: d.asn, isp: d.isp || d.asn_organization || '',
          org: d.asn_organization || d.organization || d.isp || '', domain: '', connType: '',
          tzId: d.timezone || '', tzOff: parseUtcOffsetText(d.offset), source: 'ip.sb'
        };
      }
    }
  ];
  const providerCooldown = {};
  const inflightLookups = {};
  // 当所有公开归属地接口直连都失败、而本站 Worker 同源兜底成功时，120s 内优先走同源，
  // 避免每次查询都在被拦截的网络上白等一轮超时。
  let geoProxyPreferredUntil = 0;
  async function lookupIp(ip) {
    const reqIp = ip || null;
    const inflightKey = reqIp || '__self__';
    if (inflightLookups[inflightKey]) return inflightLookups[inflightKey];
    const runLookup = (async () => {
    const withTimeout = (p, ms) => {
      let t = 0;
      return Promise.race([
        p,
        new Promise((_, rej) => { t = window.setTimeout(() => rej(new Error('PROVIDER_TIMEOUT')), ms); })
      ]).finally(() => window.clearTimeout(t));
    };
    const proxyLookup = async () => {
      const url = '/api/domain/ipgeo' + (reqIp ? ('?ip=' + encodeURIComponent(reqIp)) : '');
      const d = await fetchJSON(url, 5500, { Accept: 'application/json' });
      const rec = PROVIDERS[0].parse(d, reqIp);
      if (!rec || !rec.ip) throw new Error('empty');
      rec.source = (d._proxy_source || 'ipwho.is') + ' · Worker 兜底';
      return finalizeRecord(rec, reqIp);
    };
    if (Date.now() < geoProxyPreferredUntil) {
      try { return await withTimeout(proxyLookup(), 6000); } catch (e) { geoProxyPreferredUntil = 0; }
    }
    const tryOne = async (p) => {
      if (providerCooldown[p.id] && providerCooldown[p.id] > Date.now()) throw new Error('PROVIDER_COOLDOWN');
      try {
        const d = await fetchJSON(p.url(reqIp), 7000, { Accept: 'application/json' }, p.fetchOpts || null);
        const rec = p.parse(d, reqIp);
        if (!rec || (!rec.ip && !reqIp)) throw new Error('empty');
        return finalizeRecord(rec, reqIp);
      } catch (e) {
        const msg = String(e && e.message || e);
        if (msg === 'HTTP 429' || msg === 'HTTP 403') providerCooldown[p.id] = Date.now() + 180000;
        throw e;
      }
    };
    // Quality-first order: ipwho.is -> ipapi.co -> ip.sb -> GeoJS.
    // GeoJS is the fastest but only country-level, so it is used last.
    // Total direct failover budget is capped at ~5.2s so a blocked network cannot hang the page;
    // then the same-origin Worker fallback gets its own ~6s budget.
    const deadline = Date.now() + 5200;
    const attempt = async (fn, ms) => {
      const left = deadline - Date.now();
      if (left <= 80) return null;
      try { return await withTimeout(fn(), Math.min(ms, left)); } catch (e) { return null; }
    };
    let r = null;
    r = await attempt(() => tryOne(PROVIDERS[0]), 3500); if (r) return r;
    r = await attempt(() => tryOne(PROVIDERS[2]), 3000); if (r) return r;
    r = await attempt(() => tryOne(PROVIDERS[3]), 3000); if (r) return r;
    r = await attempt(() => tryOne(PROVIDERS[1]), 2600); if (r) return r;
    try {
      r = await withTimeout(proxyLookup(), 6000);
      geoProxyPreferredUntil = Date.now() + 120000;
      return r;
    } catch (e) { /* fall through */ }
    throw new Error('ALL_PROVIDERS_FAILED');
    })();
    inflightLookups[inflightKey] = runLookup;
    try { return await runLookup; } finally { delete inflightLookups[inflightKey]; }
  }

  /* ---------- DNS over HTTPS ---------- */
  const DOH = [
    { name: 'AliDNS', url: (n, t) => 'https://dns.alidns.com/resolve?name=' + encodeURIComponent(n) + '&type=' + encodeURIComponent(t) },
    { name: 'Google', url: (n, t) => 'https://dns.google/resolve?name=' + encodeURIComponent(n) + '&type=' + encodeURIComponent(t) },
    { name: 'Cloudflare', url: (n, t) => 'https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(n) + '&type=' + encodeURIComponent(t) + '&ct=application/dns-json' }
  ];
  const DOH_PROXY = {
    name: 'BOX DoH',
    url: (n, t) => '/api/domain/doh?name=' + encodeURIComponent(n) + '&type=' + encodeURIComponent(t)
  };
  const dohCache = new Map();
  async function dohOne(ep, name, type, ms) {
    const d = await fetchJSON(ep.url(name, type), ms || 5000, { Accept: 'application/json' });
    const hasStatus = typeof d.Status === 'number';
    const status = hasStatus ? d.Status : 0;
    const answers = Array.isArray(d.Answer) ? d.Answer.filter((a) => a && typeof a.data === 'string').map((a) => ({
      name: String(a.name || name).replace(/\.$/, ''), type: Number(a.type), TTL: Number(a.TTL) || 0, data: String(a.data)
    })) : [];
    return { ok: hasStatus && (status === 0 || status === 3), status, answers, ep: ep.name };
  }
  function normDnsData(data) { return String(data || '').trim().replace(/\.$/, '').toLowerCase(); }
  function buildDohResult(settled, okRes) {
    let primary = okRes[0];
    if (okRes.length > 1 && primary.answers.length === 0 && okRes[1].answers.length > 0) primary = okRes[1];
    let mismatch = false;
    if (okRes.length > 1) {
      const sig = (r) => r.answers.map((a) => a.type + ':' + normDnsData(a.data)).sort().join('|');
      mismatch = sig(okRes[0]) !== sig(okRes[1]);
    }
    return { ok: true, status: primary.status, answers: primary.answers, ep: primary.ep, resolvers: okRes.map((r) => r.ep), mismatch, results: settled };
  }
  function dohQuery(name, type) {
    const key = name.toLowerCase() + '|' + type;
    if (dohCache.has(key)) return dohCache.get(key);
    const p = (async () => {
      const settled = await Promise.all([DOH[0], DOH[1]].map((ep) => dohOne(ep, name, type, 3200).catch((e) => ({ ok: false, error: String(e && e.message || e), ep: ep.name }))));
      const okRes = settled.filter((r) => r.ok);
      if (okRes.length) return buildDohResult(settled, okRes);
      // 公共 DoH 直连失败（例如网络拦截 DoH / 非浏览器 CORS）：Cloudflare 直连与本站同源 Worker 兜底并行
      const [cf, px] = await Promise.all([
        dohOne(DOH[2], name, type, 4200).catch((e) => ({ ok: false, error: String(e && e.message || e), ep: DOH[2].name })),
        dohOne(DOH_PROXY, name, type, 5200).catch((e) => ({ ok: false, error: String(e && e.message || e), ep: DOH_PROXY.name }))
      ]);
      if (cf.ok) return buildDohResult(settled.concat([cf]), [cf]);
      if (px.ok) return buildDohResult(settled.concat([cf, px]), [px]);
      return { ok: false, error: (settled[0] && settled[0].error) || 'DoH failed', answers: [], resolvers: [], mismatch: false, results: settled.concat([cf, px]) };
    })();
    dohCache.set(key, p);
    p.then((r) => { if (!r.ok) dohCache.delete(key); }).catch(() => dohCache.delete(key));
    return p;
  }
  function decodeTxt(raw) {
    const s = String(raw || '');
    const parts = [];
    const re = /"((?:\\.|[^"\\])*)"/g;
    let m;
    while ((m = re.exec(s))) parts.push(m[1].replace(/\\(.)/g, '$1'));
    return parts.length ? parts.join('') : s.replace(/^"|"$/g, '');
  }
  function answersOf(res, type) { return res && res.ok ? res.answers.filter((a) => a.type === type) : []; }
  function collectIps(dns) {
    const out = [], seen = new Set();
    ['A', 'AAAA'].forEach((t) => {
      (dns.ipsByType[t] || []).forEach((it) => {
        const key = it.ip;
        if (!seen.has(key)) { seen.add(key); out.push(it); }
      });
    });
    return out;
  }
  async function resolveDomain(host) {
    const types = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA'];
    const [main, dmarc] = await Promise.all([
      Promise.all(types.map(async (t) => [t, await dohQuery(host, t)])),
      dohQuery('_dmarc.' + host, 'TXT')
    ]);
    const recs = {}, resolvers = new Set(), mismatches = [], statuses = {};
    let anyOk = false;
    for (const [t, r] of main) {
      if (r.ok) {
        anyOk = true; r.resolvers.forEach((x) => resolvers.add(x));
        if (r.mismatch) mismatches.push(t);
        statuses[t] = r.status;
      }
    }
    if (dmarc.ok) {
      anyOk = true; dmarc.resolvers.forEach((x) => resolvers.add(x));
      if (dmarc.mismatch) mismatches.push('DMARC');
    }
    if (!anyOk) {
      return { host, ok: false, error: '所有公共 DoH 解析器与本站兜底均无法连接，请稍后重试。', records: {}, ipsByType: { A: [], AAAA: [] }, txtList: [], dmarcTxt: [], resolvers: [], mismatches: [], statuses: {}, nxdomain: false };
    }
    recs.A = answersOf(main.find((x) => x[0] === 'A')[1], 1).map((a) => ({ data: normalizeIpText(a.data) || a.data, TTL: a.TTL })).filter((a) => a.data);
    recs.AAAA = answersOf(main.find((x) => x[0] === 'AAAA')[1], 28).map((a) => ({ data: normalizeIpText(a.data) || a.data, TTL: a.TTL })).filter((a) => a.data);
    const cset = new Set();
    ['A', 'AAAA'].forEach((t) => {
      const res = main.find((x) => x[0] === t)[1];
      res.answers.filter((a) => a.type === 5).forEach((a) => cset.add(String(a.data).replace(/\.$/, '')));
    });
    recs.CNAME = Array.from(cset).map((d) => ({ data: d, TTL: 0 }));
    recs.MX = answersOf(main.find((x) => x[0] === 'MX')[1], 15).map((a) => {
      const m = a.data.trim().match(/^(\d+)\s+(\S+?)\.?$/);
      return m ? { prio: parseInt(m[1], 10), host: m[2].replace(/\.$/, ''), raw: m[1] + ' ' + m[2].replace(/\.$/, ''), TTL: a.TTL } : { prio: 0, host: a.data.replace(/\.$/, ''), raw: a.data, TTL: a.TTL };
    }).sort((x, y) => x.prio - y.prio);
    const txtSeen = new Set();
    const txtList = answersOf(main.find((x) => x[0] === 'TXT')[1], 16).map((a) => ({ data: decodeTxt(a.data), TTL: a.TTL })).filter((x) => { const k = x.data.toLowerCase(); if (!x.data || txtSeen.has(k)) return false; txtSeen.add(k); return true; });
    recs.TXT = txtList;
    recs.NS = answersOf(main.find((x) => x[0] === 'NS')[1], 2).map((a) => ({ data: a.data.replace(/\.$/, ''), TTL: a.TTL }));
    recs.SOA = answersOf(main.find((x) => x[0] === 'SOA')[1], 6).map((a) => ({ data: a.data.replace(/\.$/, ''), TTL: a.TTL }));
    recs.CAA = answersOf(main.find((x) => x[0] === 'CAA')[1], 257).map((a) => ({ data: a.data, TTL: a.TTL }));
    const dmarcTxt = answersOf(dmarc, 16).map((a) => ({ data: decodeTxt(a.data), TTL: a.TTL }));
    const ipsByType = {
      A: recs.A.map((x) => ({ ip: x.data, type: 'A', version: 4, ttl: x.TTL })),
      AAAA: recs.AAAA.map((x) => ({ ip: x.data, type: 'AAAA', version: 6, ttl: x.TTL }))
    };
    const nxdomain = Object.keys(statuses).some((t) => statuses[t] === 3);
    return {
      host, ok: true, records: recs, ipsByType, txtList, dmarcTxt,
      resolvers: Array.from(resolvers), mismatches, statuses, nxdomain,
      ttl: recs.A.concat(recs.AAAA).reduce((m, x) => m == null || x.TTL < m ? x.TTL : m, null)
    };
  }
  function evaluateMail(dns) {
    const txt = (dns.txtList || []).map((x) => x.data);
    const spfRaw = txt.find((t) => /^v=spf1(?:\s|$)/i.test(t)) || '';
    let spf = { state: 'bad', label: '未配置', main: '没有找到 SPF 记录', note: '收件方无法确认哪些服务器获准代发邮件。', raw: '' };
    if (spfRaw) {
      const m = spfRaw.match(/(?:^|\s)([+\-~?]?)all(?:\s|$)/i);
      const sym = m ? (m[1] || '+') : null;
      const lookups = (spfRaw.match(/\b(include|a|mx|ptr|exists|redirect)\b/gi) || []).length;
      let state = 'warn', label = '需留意', main = '', note = '';
      if (sym === '-') { state = 'ok'; label = '通过'; main = 'SPF -all · 严格策略'; note = '未授权服务器应被拒收；仍建议定期检查 include 是否有效。'; }
      else if (sym === '~') { state = 'warn'; label = '软拒绝'; main = 'SPF ~all · 软拒绝'; note = '未授权邮件通常被标记或送进垃圾箱，而不是直接拒收。'; }
      else if (sym === '+') { state = 'bad'; label = '风险'; main = 'SPF +all · 允许所有服务器'; note = '任何人都可以声称代表该域名发信，建议改为 -all 或 ~all。'; }
      else if (sym === '?') { state = 'warn'; label = '中性'; main = 'SPF ?all · 中性策略'; note = '收件方不会据此拒绝未授权邮件。'; }
      else { state = 'warn'; label = '不完整'; main = 'SPF 未指定 all 机制'; note = '缺少 all 兜底机制，策略可能不完整。'; }
      if (lookups > 10) {
        if (state === 'ok') { state = 'warn'; label = '需留意'; }
        note += ' 检测到 ' + lookups + ' 处会触发 DNS 查询的机制，可能超过 SPF 的 10 次查询上限。';
      }
      spf = { state, label, main, note, raw: spfRaw };
    }
    const dmarcRaw = (dns.dmarcTxt || []).map((x) => x.data).find((t) => /^v=DMARC1(?:\s|;|$)/i.test(t)) || '';
    let dmarc = { state: 'warn', label: '未配置', main: '没有找到 DMARC 记录', note: '收件方无法按你的策略处理未通过 SPF / DKIM 的邮件。', raw: '' };
    if (dmarcRaw) {
      const p = ((dmarcRaw.match(/\bp\s*=\s*([a-z]+)/i) || [])[1] || '').toLowerCase();
      const pct = parseInt((dmarcRaw.match(/\bpct\s*=\s*(\d+)/i) || [])[1] || '100', 10);
      let state = 'warn', label = '监控模式', main = 'DMARC p=none · 只监控', note = '尚未启用隔离或拒收；确认报告无误后可升级到 p=quarantine / p=reject。';
      if (p === 'quarantine') { state = 'ok'; label = '通过'; main = 'DMARC p=quarantine · 隔离'; note = '未通过 SPF / DKIM 的邮件会被隔离到垃圾箱。'; }
      else if (p === 'reject') { state = 'ok'; label = '通过'; main = 'DMARC p=reject · 拒收'; note = '未通过验证的邮件将被拒收，是更严格的策略。'; }
      else if (!p) { state = 'warn'; label = '不完整'; main = 'DMARC 缺少 p= 策略'; note = '记录未声明处理策略，可能被收件方忽略。'; }
      if (pct < 100) note += ' 当前 pct=' + pct + '%，仅对部分邮件生效。';
      dmarc = { state, label, main, note, raw: dmarcRaw };
    }
    const mxList = (dns.records && dns.records.MX) || [];
    const mx = mxList.length
      ? { state: 'ok', label: '通过', main: '发现 ' + mxList.length + ' 台收信服务器', note: '按优先级从小到大依次尝试投递。', raw: '' }
      : { state: 'muted', label: '无记录', main: '未配置 MX 记录', note: '该域名通常不收邮件；如果不需要收信可以忽略。', raw: '' };
    return { spf, dmarc, mx };
  }
  const ptrCache = new Map();
  async function fetchPtr(ip) {
    if (ptrCache.has(ip)) return ptrCache.get(ip);
    const cls = classifyAddress(ip);
    if (!cls.queryable) return { pending: false, host: '', skipped: true, error: false };
    const p = (async () => {
      try {
        const r = await dohQuery(reversePtrName(ip), 'PTR');
        if (!r.ok) return { pending: false, host: '', skipped: false, error: true };
        const ans = r.answers.find((a) => a.type === 12);
        return { pending: false, host: ans ? String(ans.data).replace(/\.$/, '') : '', skipped: false, error: false, resolver: r.ep };
      } catch (e) { return { pending: false, host: '', skipped: false, error: true }; }
    })();
    ptrCache.set(ip, p);
    p.then((x) => { if (x.error) ptrCache.delete(ip); });
    return p;
  }

  /* ---------- local analysis: profile, risk, tech ---------- */
  const K_RISK = ['proxy', 'vpn', 'tor ', 'torserver', 'exit node', 'anonymous', 'bulletproof', 'abuse', 'nordvpn', 'expressvpn', 'surfshark', 'hide.me', 'hidemyass', 'ipvanish', 'private internet access', 'protonvpn', 'mullvad', 'windscribe'];
  const K_DC = ['google', 'amazon', 'aws', 'microsoft', 'azure', 'cloudflare', 'digitalocean', 'ovh', 'hetzner', 'linode', 'akamai', 'vultr', 'oracle', 'tencent', 'alibaba', 'aliyun', 'huawei cloud', 'ucloud', 'equinix', 'leaseweb', 'contabo', 'hostinger', 'choopa', 'fastly', 'm247', 'zenlayer', 'incapsula', 'gcore', 'cloud', 'hosting', 'server', 'datacenter', 'data center', 'idc', 'colo', 'vps', 'dedicated', 'internap', 'psychz', 'quadranet', 'byteplus', 'volcengine', 'qcloud', '阿里云', '腾讯云', '华为云', '金山云', '机房', '云服务'];
  const K_MOB = ['mobile', 'cellular', 'wireless', 'gsm', 'lte', '5g ', '4g ', 'vodafone', 't-mobile', 'cmcc', 'china mobile', '中国移动', '广电'];
  const K_ISP = ['telecom', 'broadband', 'cable', 'fiber', 'fios', 'comcast', 'charter', 'spectrum', 'verizon', 'centurylink', 'chinanet', 'unicom', 'china net', '电信', '联通', '宽带', 'shaw', 'rogers', 'telstra', 'kddi', 'ntt', 'orange', 'virgin', 'talktalk', 'frontier', 'windstream', 'bt ', 'att '];
  const K_BIZ = ['bank', 'university', 'college', 'school', 'government', 'gov', 'enterprise', 'corporate', 'business', 'hospital', 'insurance', 'airline', 'energy', 'holding', 'industrial'];
  const DC_ASN = { '13335': 'Cloudflare', '15169': 'Google', '16509': 'Amazon', '14618': 'Amazon', '8075': 'Microsoft', '24940': 'Hetzner', '16276': 'OVH', '14061': 'DigitalOcean', '63949': 'Akamai / Linode', '20473': 'Vultr', '31898': 'Oracle Cloud', '45090': 'Tencent Cloud', '37963': 'Alibaba Cloud', '132203': 'Tencent Cloud', '45102': 'Alibaba Cloud' };
  const PROF = {
    dc: { en: 'Datacenter', zh: '数据中心', human: 21, type: 22, route: 42 },
    mob: { en: 'Mobile', zh: '移动网络', human: 88, type: 78, route: 80 },
    isp: { en: 'Residential', zh: '住宅宽带', human: 93, type: 90, route: 92 },
    biz: { en: 'Enterprise', zh: '企业网络', human: 74, type: 68, route: 88 },
    unk: { en: 'Unknown', zh: '未判定', human: 60, type: 55, route: 60 }
  };
  function hasKw(s, arr) {
    for (let i = 0; i < arr.length; i++) {
      const kw = arr[i];
      if (/^[a-z0-9]{2,4}$/.test(kw)) {
        if (new RegExp('(^|[^a-z0-9])' + kw + '([^a-z0-9]|$)').test(s)) return kw;
      } else if (s.indexOf(kw) > -1) return kw;
    }
    return '';
  }
  function gradeOf(n) {
    if (n >= 88) return { g: 'S', zh: '风险极低' };
    if (n >= 75) return { g: 'A', zh: '风险较低' };
    if (n >= 60) return { g: 'B', zh: '风险一般' };
    if (n >= 40) return { g: 'C', zh: '风险偏高' };
    return { g: 'D', zh: '风险极高' };
  }
  function profileOf(rec) {
    if (rec.private) {
      return { private: true, unavailable: false, score: null, grade: '—', gradeZh: '不适用', key: 'private', zh: '私有 / 保留地址', en: 'Reserved', human: null, bot: null, typeScore: 0, anonScore: 0, routeScore: 0, basis: '非公网地址，不参与线路画像', risk: false, riskReason: '' };
    }
    if (rec.lookupFailed) {
      return { private: false, unavailable: true, score: null, grade: '—', gradeZh: '资料不足', key: 'unk', zh: '未知（接口不可用）', en: 'Unknown', human: null, bot: null, typeScore: 0, anonScore: 0, routeScore: 0, basis: '未取得运营商 / ASN 数据，暂不做线路画像', risk: false, riskReason: '' };
    }
    const hay = ((rec.org || '') + ' ' + (rec.isp || '') + ' ' + (rec.domain || '')).toLowerCase();
    const ct = String(rec.connType || '').toLowerCase();
    let key = 'unk', basis = '无匹配特征，按默认值';
    let risk = false, riskReason = '';
    const kwRisk = hasKw(hay, K_RISK);
    if (ct && /proxy|vpn|tor/.test(ct)) { risk = true; riskReason = '上游标记 ' + ct; }
    if (kwRisk) { risk = true; riskReason = riskReason || ('命中匿名 / 代理特征：' + kwRisk); }
    const kwDC = hasKw(hay, K_DC), kwMob = hasKw(hay, K_MOB), kwISP = hasKw(hay, K_ISP), kwBiz = hasKw(hay, K_BIZ);
    const asnNum = String(rec.asn || '').replace(/\D/g, '');
    if (risk) { key = 'dc'; basis = riskReason; }
    else if (ct && /hosting|datacenter|datacentre|cloud/.test(ct)) { key = 'dc'; basis = '上游标记 ' + ct; }
    else if (ct && /mobile|cellular/.test(ct)) { key = 'mob'; basis = '上游标记 ' + ct; }
    else if (ct && /^(isp|residential|broadband)$/.test(ct)) { key = 'isp'; basis = '上游标记 ' + ct; }
    else if (ct && /^(business|education|government)$/.test(ct)) { key = 'biz'; basis = '上游标记 ' + ct; }
    else if (kwDC) { key = 'dc'; basis = '命中机房特征：' + kwDC; }
    else if (kwMob) { key = 'mob'; basis = '命中移动网络特征：' + kwMob; }
    else if (kwISP) { key = 'isp'; basis = '命中宽带运营商：' + kwISP; }
    else if (kwBiz) { key = 'biz'; basis = '命中企业 / 机构特征：' + kwBiz; }
    else if (DC_ASN[asnNum]) { key = 'dc'; basis = 'AS' + asnNum + ' 属于已知云 / 托管网络（' + DC_ASN[asnNum] + '）'; }
    else if (ct) { basis = '上游网络类型：' + ct; }
    if (risk && basis.indexOf('扣') < 0) basis += '，扣 32';
    const p = PROF[key];
    let score = Math.round(0.40 * p.type + 0.35 * p.human + 0.25 * p.route);
    if (risk) score -= 32;
    score = Math.max(4, Math.min(97, score));
    const g = gradeOf(score);
    return {
      private: false, unavailable: false, key, en: p.en, zh: p.zh, human: p.human, bot: 100 - p.human,
      score, grade: g.g, gradeZh: g.zh, typeScore: p.type, anonScore: p.human, routeScore: p.route,
      basis, risk, riskReason
    };
  }
  function riskOf(rec, prof) {
    if (rec.private) return { score: null, label: '不适用', tone: 'muted', signals: [{ t: '私有 / 保留地址，不参与公网线路画像', ok: true }] };
    if (rec.lookupFailed) return { score: null, label: '资料不足', tone: 'muted', signals: [{ t: '未取得公开网络数据，暂不评估风险信号', ok: true }] };
    let score = 0;
    const signals = [];
    const add = (pts, text, ok) => { score += pts; signals.push({ t: text, ok: !!ok }); };
    if (prof.risk) add(45, '命中匿名 / 代理特征：' + (prof.riskReason || '上游标记'), false);
    else if (prof.key === 'dc') add(22, '机房 / 云主机特征：' + prof.basis, false);
    else if (prof.key === 'isp') add(0, '住宅 / 宽带线路特征，未命中匿名关键词', true);
    else if (prof.key === 'mob') add(4, '移动网络线路，通常风险较低', true);
    else if (prof.key === 'biz') add(8, '企业 / 机构网络特征', true);
    else add(12, '未命中已知网络特征，按未知线路处理', false);
    if (prof.risk && prof.key === 'dc' && /hosting|datacenter|cloud/.test(String(rec.connType || ''))) add(8, '上游同时标记为托管网络（' + rec.connType + '）', false);
    if (rec.connType && /proxy|vpn|tor/.test(rec.connType) && !prof.riskReason) add(30, '上游标记 ' + rec.connType, false);
    if (!signals.length) add(10, '暂未发现更多风险信号', true);
    score = Math.min(100, score);
    const label = score >= 70 ? '高概率代理 / 匿名' : score >= 40 ? '风险信号偏高' : score >= 20 ? '存在少量风险信号' : '风险信号较低';
    const tone = score >= 40 ? 'bad' : score >= 20 ? 'warn' : 'ok';
    return { score, label, tone, signals };
  }
  function techInfo(ip) {
    const cls = classifyAddress(ip);
    const info = { family: cls.family, kind: cls.kind, queryable: cls.queryable, decimal: '', network: '', shown: '', shownLabel: '', ptrName: reversePtrName(ip) };
    if (cls.family === 4) {
      const p = v4Parts(ip);
      const n = v4ToLong(p);
      info.decimal = String(n);
      info.network = longToV4(Math.floor(n / 256) * 256) + '/24';
      info.shown = p.map((x) => x.toString(2).padStart(8, '0')).join(' ');
      info.shownLabel = '二进制写法';
    } else if (cls.family === 6) {
      const g = v6Groups(ip);
      info.decimal = v6ToBig(g).toString();
      info.network = canonicalV6([g[0], g[1], g[2], g[3], 0, 0, 0, 0]) + '/64';
      info.shown = g.map((x) => x.toString(16).padStart(4, '0')).join(':');
      info.shownLabel = '完整展开';
    }
    return info;
  }
  function tzDiffText(rec) {
    const youTz = browserTz();
    const youOff = tzOffsetNow(youTz);
    const targetOff = rec.tzOff != null ? rec.tzOff : tzOffsetNow(rec.tzId);
    if (youOff == null || targetOff == null) return '无法计算与目标时区的差值。';
    const d = targetOff - youOff;
    if (d === 0) return '目标时区与你的浏览器时区相同（' + fmtOffset(targetOff) + '），没有时差。';
    const h = Math.abs(d) / 3600;
    const hh = Number.isInteger(h) ? String(h) : h.toFixed(1);
    return '目标时间比你所在的浏览器时区' + (d > 0 ? '快 ' : '慢 ') + hh + ' 小时（' + fmtOffset(targetOff) + ' vs ' + fmtOffset(youOff) + '）。';
  }
  function haversine(a, b) {
    const R = 6371.0088, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
    const s1 = Math.sin(dLat / 2), s2 = Math.sin(dLon / 2);
    const h = s1 * s1 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * s2 * s2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  /* ---------- dot-matrix map ---------- */
  function createMap(canvas, shell, tagEl, readEl, opts) {
    const GEO = window.GEO_WORLD;
    const ctx2dBase = canvas ? canvas.getContext('2d') : null;
    let ctx = null, base = null, cssW = 0, cssH = 0, dpr = 1, box = { x: 0, y: 0, w: 0, h: 0 };
    let target = null, me = null, hover = null, raf = 0, lastFrame = 0, visible = true, destroyed = false;
    let ro = null, io = null;
    let latMin = -56, latMax = 84;
    if (GEO) { latMin = GEO.latMin; latMax = GEO.latMin + GEO.rows * GEO.dLat; }
    const VSTRETCH = 1.34;
    const reduced = !!(window.BOX && window.BOX.prefersReducedMotion && window.BOX.prefersReducedMotion());

    function project(lon, lat) {
      return { x: box.x + (lon + 180) / 360 * box.w, y: box.y + (latMax - lat) / (latMax - latMin) * box.h };
    }
    function unproject(x, y) {
      return { lon: (x - box.x) / box.w * 360 - 180, lat: latMax - (y - box.y) / box.h * (latMax - latMin) };
    }
    function buildBase() {
      if (!GEO || !canvas) return false;
      const w = Math.round(shell.clientWidth || 0);
      if (w < 40) return false;
      const ratio = (GEO.cols * GEO.dLon) / (GEO.rows * GEO.dLat);
      const h = Math.max(150, Math.min(360, Math.round(w / ratio * VSTRETCH)));
      if (w === cssW && Math.abs(h - cssH) < 2 && base) return true;
      cssW = w; cssH = h;
      dpr = Math.min(2.25, window.devicePixelRatio || 1);
      canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
      canvas.style.height = Math.round(cssH) + 'px';
      ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pad = Math.max(4, cssW * 0.014);
      box = { x: pad, y: pad, w: cssW - pad * 2, h: cssH - pad * 2 };
      base = document.createElement('canvas');
      base.width = canvas.width; base.height = canvas.height;
      const b = base.getContext('2d');
      b.setTransform(dpr, 0, 0, dpr, 0, 0);
      b.fillStyle = '#FBFCFA'; b.fillRect(0, 0, cssW, cssH);
      b.strokeStyle = 'rgba(17,17,17,.08)'; b.lineWidth = 1; b.setLineDash([3, 5]);
      for (let lon = -150; lon <= 150; lon += 30) { const p = project(lon, 0); b.beginPath(); b.moveTo(p.x, box.y); b.lineTo(p.x, box.y + box.h); b.stroke(); }
      for (let lat = -40; lat <= 80; lat += 20) { const q = project(0, lat); b.beginPath(); b.moveTo(box.x, q.y); b.lineTo(box.x + box.w, q.y); b.stroke(); }
      b.setLineDash([]);
      const cw = box.w / GEO.cols, ch = box.h / GEO.rows;
      const rad = Math.max(0.85, Math.min(cw, ch) * 0.34);
      for (let r = 0; r < GEO.rows; r++) {
        const row = GEO.mask[r] || '';
        const y = box.y + (GEO.rows - 1 - r + 0.5) * ch;
        for (let c = 0; c < GEO.cols; c++) {
          const x = box.x + (c + 0.5) * cw;
          if (row.charCodeAt(c) === 49) {
            b.fillStyle = 'rgba(17,17,17,.84)';
            b.beginPath(); b.arc(x, y, rad, 0, Math.PI * 2); b.fill();
          } else {
            b.fillStyle = 'rgba(17,17,17,.07)';
            b.fillRect(x - 0.55, y - 0.55, 1.1, 1.1);
          }
        }
      }
      return true;
    }
    function markerDot(pt, isTarget, ts) {
      if (isTarget) {
        if (!reduced) {
          const phase = (ts % 1600) / 1600;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, 9 + phase * 11, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(17,17,17,' + (0.32 * (1 - phase)).toFixed(3) + ')'; ctx.lineWidth = 1.5; ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2); ctx.fillStyle = '#D4FF33'; ctx.fill();
        ctx.strokeStyle = '#111111'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#111111'; ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
      } else {
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 5.8, 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill();
        ctx.strokeStyle = '#111111'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#111111'; ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
      }
    }
    function draw(ts) {
      if (!ctx || !base || destroyed) return;
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.drawImage(base, 0, 0, cssW, cssH);
      if (hover) {
        ctx.strokeStyle = 'rgba(17,17,17,.22)'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
        ctx.beginPath(); ctx.moveTo(box.x, hover.y); ctx.lineTo(box.x + box.w, hover.y);
        ctx.moveTo(hover.x, box.y); ctx.lineTo(hover.x, box.y + box.h); ctx.stroke(); ctx.setLineDash([]);
      }
      const same = target && me && Math.abs(target.lat - me.lat) < 0.02 && Math.abs(target.lon - me.lon) < 0.02;
      if (me && !same) markerDot(project(me.lon, me.lat), false, ts);
      if (target && me && !same) {
        const a = project(me.lon, me.lat), b = project(target.lon, target.lat);
        ctx.strokeStyle = 'rgba(17,17,17,.26)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 5]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
      }
      if (target) markerDot(project(target.lon, target.lat), true, ts);
      if (tagEl) {
        if (!target) { tagEl.hidden = true; }
        else {
          const p = project(target.lon, target.lat);
          tagEl.hidden = false;
          tagEl.textContent = target.label || '目标';
          tagEl.style.left = Math.min(Math.max(p.x, 44), cssW - 44) + 'px';
          tagEl.style.top = Math.max(p.y - 9, 26) + 'px';
        }
      }
    }
    function shouldAnimate() { return !!(target && !reduced && visible && !destroyed); }
    function frame(ts) {
      raf = 0;
      if (destroyed || !visible) return;
      if (ts - lastFrame < 46 && shouldAnimate()) { requestDraw(); return; }
      lastFrame = ts;
      draw(ts);
      if (shouldAnimate()) requestDraw();
    }
    function requestDraw() { if (!raf && !destroyed && visible) raf = requestAnimationFrame(frame); }
    function resize() {
      if (buildBase()) { draw(performance.now()); if (shouldAnimate()) requestDraw(); }
    }
    function setData(t, m) {
      target = t && Number.isFinite(t.lat) && Number.isFinite(t.lon) ? t : null;
      me = m && Number.isFinite(m.lat) && Number.isFinite(m.lon) ? m : null;
      if (cssW === 0 || (shell.clientWidth && Math.abs(shell.clientWidth - cssW) > 2)) buildBase();
      if (ctx && base) { draw(performance.now()); if (shouldAnimate()) requestDraw(); }
    }
    function setMe(m) {
      me = m && Number.isFinite(m.lat) && Number.isFinite(m.lon) ? m : null;
      if (ctx && base) { draw(performance.now()); if (shouldAnimate()) requestDraw(); }
    }
    function onMove(e) {
      if (!cssW) return;
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * (cssW / r.width);
      const y = (e.clientY - r.top) * (cssH / r.height);
      if (x < box.x || x > box.x + box.w || y < box.y || y > box.y + box.h) { onLeave(); return; }
      hover = { x, y };
      const ll = unproject(x, y);
      if (readEl) readEl.textContent = '经度 ' + ll.lon.toFixed(2) + '° · 纬度 ' + ll.lat.toFixed(2) + '°';
      requestDraw();
    }
    function onLeave() {
      hover = null;
      if (readEl) readEl.textContent = '移动指针读取经纬度';
      requestDraw();
    }
    function onClick(e) {
      if (!cssW) return;
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * (cssW / r.width);
      const y = (e.clientY - r.top) * (cssH / r.height);
      if (x < box.x || x > box.x + box.w || y < box.y || y > box.y + box.h) return;
      const ll = unproject(x, y);
      if (opts && typeof opts.onCopy === 'function') opts.onCopy(ll.lat.toFixed(4) + ', ' + ll.lon.toFixed(4));
    }
    if (canvas) {
      canvas.addEventListener('mousemove', onMove);
      canvas.addEventListener('mouseleave', onLeave);
      canvas.addEventListener('click', onClick);
    }
    if (shell && window.ResizeObserver) {
      ro = new ResizeObserver(() => { resize(); });
      ro.observe(shell);
    }
    if (shell && window.IntersectionObserver) {
      io = new IntersectionObserver((entries) => {
        visible = !!(entries[0] && entries[0].isIntersecting);
        if (visible) requestDraw();
      }, { threshold: 0.02 });
      io.observe(shell);
    }
    return {
      resize, setData, setMe, requestDraw,
      destroy() {
        destroyed = true;
        if (raf) cancelAnimationFrame(raf);
        if (ro) ro.disconnect();
        if (io) io.disconnect();
        if (canvas) {
          canvas.removeEventListener('mousemove', onMove);
          canvas.removeEventListener('mouseleave', onLeave);
          canvas.removeEventListener('click', onClick);
        }
      }
    };
  }

  /* ---------- WebRTC helpers ---------- */
  function parseCandidate(c) {
    const s = String(c || '');
    const m = s.match(/^candidate:\S+\s+\d+\s+\S+\s+\d+\s+(\S+)\s+\d+\s+typ\s+(\S+)/i);
    if (!m) return { raw: s, ip: '', typ: '', mdns: false };
    const ip = m[1].replace(/^\[|\]$/g, '').replace(/%.*$/, '');
    return { raw: s, ip, typ: (m[2] || '').toLowerCase(), mdns: !normalizeIpText(ip) };
  }
  function myAddressSet() {
    const set = new Set();
    if (state.me && state.me.ip) set.add(state.me.ip);
    if (state.stack) {
      if (state.stack.v4 && state.stack.v4.ip) set.add(state.stack.v4.ip);
      if (state.stack.v6 && state.stack.v6.ip) set.add(state.stack.v6.ip);
    }
    return set;
  }

  /* ---------- module-level state ---------- */
  const state = {
    seq: 0, meSeq: 0, mePromise: null, me: null, stack: null,
    current: null, currentHost: null, currentDns: null, domainIps: [], inputShown: '',
    ptr: null, map: null, recent: [], cache: new Map(),
    stats: { queries: 0, ips: 0, v6: 0, ms: [] },
    batchRows: [], batchRunning: false, batchSeq: 0,
    rtcPc: null, destroyed: false, userActed: false, clockTimer: 0
  };
  const RECENT_KEY = 'boxwz.ipw.recent.v1';

  function loadRecent() {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) state.recent = arr.filter((x) => x && typeof x.q === 'string' && x.q).slice(0, 8);
    } catch (e) { state.recent = []; }
  }
  function saveRecent() { try { localStorage.setItem(RECENT_KEY, JSON.stringify(state.recent.slice(0, 8))); } catch (e) {} }

  /* ---------- template ---------- */
  function template() {
    return `
<div class="ipw" id="ipwApp">
  <section class="ipw-panel ipw-query-panel" aria-label="查询地址">
    <div class="ipw-panel-head">
      <div>
        <div class="ipw-kicker">ADDRESS RESOLVER / 01</div>
        <h2 class="ipw-h2">查一个 IP，或者一个域名</h2>
      </div>
      <button class="btn btn-sm btn-ghost" type="button" id="ipwLocateBtn">定位我的 IP</button>
    </div>
    <form class="ipw-form" id="ipwForm" novalidate>
      <div class="ipw-input-row">
        <span class="ipw-input-glyph" aria-hidden="true">&gt;_</span>
        <input class="ipw-input" id="ipwInput" name="q" type="text" placeholder="输入 IPv4 / IPv6 / 域名，如 8.8.8.8 或 cloudflare.com" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="输入 IPv4、IPv6 或域名">
        <button class="btn btn-primary ipw-submit" type="submit" id="ipwSubmit">查询</button>
      </div>
    </form>
    <div class="ipw-quick" aria-label="快速示例">
      <span class="ipw-quick-label">试试</span>
      <button type="button" class="ipw-chip" data-ipw-q="8.8.8.8">8.8.8.8</button>
      <button type="button" class="ipw-chip" data-ipw-q="1.1.1.1">1.1.1.1</button>
      <button type="button" class="ipw-chip" data-ipw-q="114.114.114.114">114.114.114.114</button>
      <button type="button" class="ipw-chip" data-ipw-q="2001:4860:4860::8888">IPv6 示例</button>
      <button type="button" class="ipw-chip" data-ipw-q="cloudflare.com">cloudflare.com</button>
    </div>
    <div class="ipw-history-row" id="ipwHistoryRow" hidden>
      <span class="ipw-quick-label">最近</span>
      <div class="ipw-history" id="ipwHistory"></div>
      <button type="button" class="ipw-textbtn" id="ipwHistoryClear">清空</button>
    </div>
    <div class="ipw-error" id="ipwError" hidden role="alert"></div>
    <div class="ipw-loading" id="ipwLoading" hidden><span class="loading-px" aria-hidden="true"><i></i><i></i><i></i></span><span id="ipwLoadingText">正在解析…</span></div>
  </section>

  <section class="ipw-result" id="ipwResult" hidden aria-label="查询结果">
    <div class="ipw-panel ipw-hero-panel">
      <div class="ipw-hero-main">
        <div class="ipw-hero-kicker">
          <span class="ipw-kicker" id="ipwResultKicker">RESULT / 目标地址</span>
          <span class="ipw-pill ipw-pill-acid" id="ipwSelfPill" hidden>当前出口</span>
          <span class="ipw-pill ipw-pill-ghost" id="ipwDomainPill" hidden></span>
        </div>
        <div class="ipw-ip-line"><span id="ipwHeroFlag"></span><div class="ipw-ip" id="ipwIp">—</div></div>
        <div class="ipw-badges" id="ipwBadges"></div>
        <div class="ipw-domain-ips" id="ipwDomainIps" hidden></div>
        <div class="ipw-hero-meta" id="ipwHeroMeta"></div>
      </div>
      <div class="ipw-hero-actions">
        <button type="button" class="ipw-act" id="ipwCopyIp">复制 IP</button>
        <button type="button" class="ipw-act" id="ipwCopySummary">复制摘要</button>
        <button type="button" class="ipw-act" id="ipwCopyLink">复制链接</button>
      </div>
    </div>

    <div class="ipw-panel ipw-res-only">
      <div class="ipw-sec-head"><span class="ipw-sec-no">01</span><h3 class="ipw-h3">基础归属与网络</h3><span class="ipw-sec-note" id="ipwInfoSource"></span></div>
      <div class="ipw-kv" id="ipwInfoGrid"></div>
    </div>

    <div class="ipw-grid-2 ipw-res-only">
      <div class="ipw-panel ipw-map-panel">
        <div class="ipw-sec-head"><span class="ipw-sec-no">02</span><h3 class="ipw-h3">地理落点</h3><span class="ipw-sec-note" id="ipwMapRead">移动指针读取经纬度</span></div>
        <div class="ipw-map-shell" id="ipwMapShell">
          <canvas id="ipwMap" aria-label="IP 地理落点示意地图"></canvas>
          <span class="ipw-map-tag" id="ipwMapTag" hidden></span>
          <div class="ipw-map-empty" id="ipwMapEmpty" hidden>该地址没有可用的地理坐标</div>
        </div>
        <div class="ipw-map-legend">
          <span><i class="ipw-dot ipw-dot-target"></i>查询目标</span>
          <span><i class="ipw-dot ipw-dot-me"></i>我的位置</span>
          <span id="ipwMapHint">点阵底图由本地国界数据绘制，点击地图可复制坐标</span>
        </div>
        <div class="ipw-map-stats" id="ipwMapStats"></div>
      </div>

      <div class="ipw-panel ipw-profile-panel">
        <div class="ipw-sec-head"><span class="ipw-sec-no">03</span><h3 class="ipw-h3">线路画像</h3><span class="ipw-sec-note">规则估算 · 非实测</span></div>
        <div class="ipw-purity">
          <div class="ipw-purity-score">
            <div><span class="ipw-purity-num" id="ipwPurityScore">—</span><span class="ipw-purity-den" id="ipwPurityDen">/ 100</span></div>
            <div class="ipw-purity-grade" id="ipwPurityGrade">—</div>
          </div>
          <div class="ipw-purity-main">
            <div class="ipw-purity-type"><span class="ipw-pill outline-dark" id="ipwNetType">未判定</span><span class="ipw-purity-basis" id="ipwNetBasis"></span></div>
            <div class="ipw-bars">
              <div class="ipw-bar-row"><span>Type</span><div class="ipw-bar"><i id="ipwBarType"></i></div><b id="ipwBarTypeN">—</b></div>
              <div class="ipw-bar-row"><span>Anon</span><div class="ipw-bar"><i id="ipwBarAnon"></i></div><b id="ipwBarAnonN">—</b></div>
              <div class="ipw-bar-row"><span>Route</span><div class="ipw-bar"><i id="ipwBarRoute"></i></div><b id="ipwBarRouteN">—</b></div>
            </div>
            <div class="ipw-humanbot"><span>人机流量比（估算）</span><div class="ipw-hb-track"><i id="ipwHbHuman"></i></div><b id="ipwHbText">—</b></div>
          </div>
        </div>
        <div class="ipw-risk" id="ipwRisk">
          <div class="ipw-risk-head"><span class="ipw-kicker">RISK SIGNAL</span><b id="ipwRiskScore">—</b><span class="ipw-pill" id="ipwRiskBand">—</span></div>
          <ul class="ipw-signals" id="ipwSignals"></ul>
        </div>
        <p class="ipw-fine">纯净度 = round(0.40×Type + 0.35×Anon + 0.25×Route)，命中匿名 / 代理特征 −32，夹在 4–97；风险信号为 0–100 启发式评分。<strong>仅为规则估算，不是实测流量或风控结论。</strong></p>
      </div>
    </div>

    <div class="ipw-grid-2 ipw-res-only">
      <div class="ipw-panel">
        <div class="ipw-sec-head"><span class="ipw-sec-no">04</span><h3 class="ipw-h3">地址技术信息</h3><span class="ipw-sec-note">本地换算 · 不联网</span></div>
        <div class="ipw-tech" id="ipwTech"></div>
      </div>
      <div class="ipw-panel">
        <div class="ipw-sec-head"><span class="ipw-sec-no">05</span><h3 class="ipw-h3">时区对照</h3><span class="ipw-sec-note" id="ipwTzNote"></span></div>
        <div class="ipw-clocks">
          <div class="ipw-clock"><span>你的当地</span><b id="ipwClockYou">--:--:--</b><small id="ipwClockYouZone"></small></div>
          <div class="ipw-clock ipw-clock-target"><span>目标当地</span><b id="ipwClockTarget">--:--:--</b><small id="ipwClockTargetZone"></small></div>
          <div class="ipw-clock"><span>UTC</span><b id="ipwClockUtc">--:--:--</b><small id="ipwClockUtcDate"></small></div>
        </div>
        <p class="ipw-fine" id="ipwTimeDiff"></p>
      </div>
    </div>

    <div class="ipw-panel" id="ipwDnsPanel">
      <div class="ipw-sec-head"><span class="ipw-sec-no">06</span><h3 class="ipw-h3">域名解析与邮件配置</h3><span class="ipw-sec-note" id="ipwDnsNote"></span></div>
      <div id="ipwDnsBody"></div>
    </div>

    <div class="ipw-panel" id="ipwAsnPanel" hidden>
      <div class="ipw-sec-head"><span class="ipw-sec-no">07</span><h3 class="ipw-h3">ASN 档案</h3><span class="ipw-sec-note" id="ipwAsnNote">RIPEstat · 公开数据</span></div>
      <div class="ipw-asn-body" id="ipwAsnBody"></div>
    </div>
  </section>

  <section class="ipw-panel" id="ipwBatchPanel" aria-labelledby="ipwBatchTitle">
    <div class="ipw-panel-head">
      <div><div class="ipw-kicker">BULK LOOKUP / 08</div><h2 class="ipw-h2 ipw-h2-sm" id="ipwBatchTitle">批量查询</h2></div>
      <span class="ipw-count" id="ipwBatchCount">0 / 20</span>
    </div>
    <textarea class="ipw-textarea" id="ipwBatchInput" rows="4" aria-label="批量输入 IP 或域名" placeholder="粘贴多个 IP 或域名，换行 / 逗号 / 空格分隔，最多 20 个&#10;例如：8.8.8.8, 1.1.1.1, cloudflare.com"></textarea>
    <div class="ipw-btn-row">
      <button type="button" class="btn btn-primary" id="ipwBatchRun">解析并查询</button>
      <button type="button" class="btn btn-ghost" id="ipwBatchCsv" disabled>导出 CSV</button>
      <button type="button" class="btn btn-ghost" id="ipwBatchClear">清空</button>
      <span class="ipw-batch-status" id="ipwBatchStatus">最多 20 个 · 两路并发 · 逐个解析域名</span>
    </div>
    <div class="ipw-table-wrap" id="ipwBatchTableWrap" hidden>
      <table class="ipw-table">
        <thead><tr><th>#</th><th>目标</th><th>解析 IP</th><th>位置</th><th>ASN / 运营商</th><th>类型</th><th>状态</th></tr></thead>
        <tbody id="ipwBatchBody"></tbody>
      </table>
    </div>
  </section>

  <div class="ipw-grid-2">
    <section class="ipw-panel" aria-labelledby="ipwRtcTitle">
      <div class="ipw-sec-head"><span class="ipw-sec-no">09</span><h3 class="ipw-h3" id="ipwRtcTitle">WebRTC 出口自查</h3><span class="ipw-sec-note">按需运行 · 本地探测</span></div>
      <p class="ipw-p">挂代理或 VPN 时，WebRTC 有时会绕过代理暴露真实出口。只有点击按钮后才会向 Cloudflare 公开 STUN 发一次探测，结果只在本机展示、不回传本站。</p>
      <div class="ipw-btn-row"><button type="button" class="btn btn-ghost" id="ipwRtcRun">开始检测</button><span class="ipw-batch-status" id="ipwRtcStatus">未运行</span></div>
      <div class="ipw-rtc-result" id="ipwRtcResult" hidden></div>
    </section>

    <section class="ipw-panel" aria-labelledby="ipwSessionTitle">
      <div class="ipw-sec-head"><span class="ipw-sec-no">10</span><h3 class="ipw-h3" id="ipwSessionTitle">本次会话与导出</h3><span class="ipw-sec-note">仅存本机 · 刷新清零</span></div>
      <div class="ipw-stats">
        <div class="ipw-stat"><span>QUERIES</span><b id="ipwStatQ">0</b></div>
        <div class="ipw-stat"><span>IP 解析</span><b id="ipwStatIps">0</b></div>
        <div class="ipw-stat"><span>IPv6 命中</span><b id="ipwStatV6">0</b></div>
        <div class="ipw-stat"><span>平均耗时</span><b id="ipwStatMs">—</b></div>
      </div>
      <div class="ipw-btn-row">
        <button type="button" class="btn btn-ghost btn-sm" id="ipwExportJson">复制 JSON</button>
        <button type="button" class="btn btn-ghost btn-sm" id="ipwDownloadJson">下载 JSON</button>
        <button type="button" class="btn btn-ghost btn-sm" id="ipwExportMd">复制 Markdown</button>
      </div>
      <p class="ipw-fine">最近查询只写入当前浏览器的 localStorage，可随时清空；页面不落库、不追踪。分享链接格式：<code>cfi.ccwu.cc/ip?q=目标</code>。</p>
    </section>
  </div>

  <p class="ipw-footnote">数据来源：归属地多源兜底（ipwho.is → ipapi.co → ip.sb → GeoJS）；域名 / PTR 走公共 DoH（AliDNS → Google，失败时 Cloudflare）；ASN 档案来自 RIPEstat。城市级定位、纯净度与风险信号均为近似或规则估算，不代表精确位置、安全结论或实际流量。</p>
</div>`;
  }

  /* ---------- render: history, stats ---------- */
  function renderHistory(root) {
    const row = root.querySelector('#ipwHistoryRow');
    const box = root.querySelector('#ipwHistory');
    if (!row || !box) return;
    if (!state.recent.length) { row.hidden = true; box.innerHTML = ''; return; }
    row.hidden = false;
    box.innerHTML = state.recent.map((r) => '<button type="button" class="ipw-chip" data-ipw-q="' + esc(r.q) + '">' + esc(r.q) + '</button>').join('');
  }
  function recordRecent(q, rec) {
    const s = String(q || '').trim();
    if (!s) return;
    const k = s.toLowerCase();
    state.recent = state.recent.filter((x) => x.q.toLowerCase() !== k);
    state.recent.unshift({ q: s, ip: rec && rec.ip ? rec.ip : '', cc: rec && rec.cc ? rec.cc : '' });
    state.recent = state.recent.slice(0, 8);
    saveRecent();
    return state.recent;
  }
  function addStats(rec, ms) {
    state.stats.queries++;
    if (rec) {
      state.stats.ips++;
      if (rec.version === 6) state.stats.v6++;
    }
    if (Number.isFinite(ms) && ms > 0) state.stats.ms.push(ms);
  }
  function renderStats(root) {
    const s = state.stats;
    const q = root.querySelector('#ipwStatQ'); if (q) q.textContent = String(s.queries);
    const ips = root.querySelector('#ipwStatIps'); if (ips) ips.textContent = String(s.ips);
    const v6 = root.querySelector('#ipwStatV6'); if (v6) v6.textContent = String(s.v6);
    const ms = root.querySelector('#ipwStatMs');
    if (ms) {
      if (!s.ms.length) ms.textContent = '—';
      else {
        const avg = Math.round(s.ms.reduce((a, b) => a + b, 0) / s.ms.length);
        ms.textContent = avg + ' ms';
      }
    }
  }

  /* ---------- render: result sections ---------- */
  function renderHero(root, rec) {
    const self = !!(state.me && state.me.ip === rec.ip);
    const prof = profileOf(rec);
    const res = root.querySelector('#ipwResult');
    res.hidden = false;
    res.classList.remove('is-domain-only');
    root.querySelector('#ipwResultKicker').textContent = self ? 'RESULT / 当前出口' : 'RESULT / 目标地址';
    root.querySelector('#ipwSelfPill').hidden = !self;
    const dp = root.querySelector('#ipwDomainPill');
    if (state.currentHost) { dp.hidden = false; dp.textContent = '域名 · ' + state.currentHost; } else { dp.hidden = true; dp.textContent = ''; }
    root.querySelector('#ipwHeroFlag').innerHTML = rec.cc ? flagHtml(rec.cc) : '';
    root.querySelector('#ipwIp').textContent = rec.ip;
    const badges = [];
    badges.push('<span class="ipw-pill acid">' + (rec.version === 6 ? 'IPv6' : 'IPv4') + '</span>');
    if (rec.private) {
      badges.push('<span class="ipw-pill">' + esc(rec.reservedKind || '私有 / 保留') + '</span>');
      badges.push('<span class="ipw-pill">仅本地分析</span>');
    } else if (rec.lookupFailed) {
      badges.push('<span class="ipw-pill">地理接口暂不可用</span>');
    } else {
      if (rec.cc) badges.push('<span class="ipw-pill">' + esc(rec.cc) + '</span>');
      badges.push('<span class="ipw-pill">' + esc(prof.zh) + '</span>');
      if (rec.connType) badges.push('<span class="ipw-pill">上游标记 ' + esc(rec.connType) + '</span>');
    }
    root.querySelector('#ipwBadges').innerHTML = badges.join('');
    const domBox = root.querySelector('#ipwDomainIps');
    if (state.currentHost && state.domainIps.length) {
      domBox.hidden = false;
      domBox.innerHTML = '<span>解析到 ' + state.domainIps.length + ' 个地址 · 点击切换：</span>' + state.domainIps.map((it) =>
        '<button type="button" class="ipw-ipchip' + (it.ip === rec.ip ? ' is-active' : '') + '" data-ipw-ip="' + esc(it.ip) + '">' + esc(it.ip) + ' <em>' + (it.version === 6 ? 'AAAA' : 'A') + '</em></button>'
      ).join('');
    } else {
      domBox.hidden = true; domBox.innerHTML = '';
    }
    let meta = '';
    if (rec.private) meta = (rec.reservedKind || '私有 / 保留地址') + ' · 不会发送到地理接口';
    else if (rec.lookupFailed) meta = '未能连接地理接口，已保留本地地址分析，稍后可重新查询。';
    else meta = [zhCountry(rec.cc, rec.country), rec.region, rec.city].filter(Boolean).join(' · ') + (rec.asn ? ' · ' + rec.asn : '') + ((rec.org || rec.isp) ? ' · ' + (rec.org || rec.isp) : '');
    root.querySelector('#ipwHeroMeta').textContent = meta || '—';
    const cp = root.querySelector('#ipwCopyIp');
    cp.hidden = false; cp.disabled = false; cp.textContent = '复制 IP';
    root.querySelector('#ipwCopySummary').disabled = false;
  }
  function renderInfo(root, rec) {
    const grid = root.querySelector('#ipwInfoGrid');
    const src = root.querySelector('#ipwInfoSource');
    if (rec.private) {
      const tech = techInfo(rec.ip);
      src.textContent = '本地判定 · 非公网地址';
      grid.innerHTML =
        kv('地址性质', esc(rec.reservedKind || tech.kind)) +
        kv('地址版本', 'IPv' + tech.family) +
        kv('所在网段', esc(tech.network)) +
        kv('查询策略', '仅本地计算，不请求公开地理接口');
      return;
    }
    src.textContent = rec.lookupFailed ? '地理接口不可用' : ((rec.source || '公开接口') + ' · 实时');
    let notice = '';
    if (rec.lookupFailed) notice = '<div class="ipw-empty-note"><strong>地理接口暂时不可用</strong>公开数据源均未返回结果，已保留本地可计算的地址信息与技术参数；稍后重新查询即可获取归属地、地图与线路画像。</div>';
    const items = [
      ['国家 / 地区', rec.country || rec.cc ? countryLabel(rec) : '—'],
      ['省 / 州', esc(rec.region || '—')],
      ['城市', esc(rec.city || '—')],
      ['大洲', esc([rec.continent, rec.continentCode].filter(Boolean).join(' · ') || '—')],
      ['运营商（ISP）', esc(rec.isp || '—')],
      ['组织（Org）', esc(rec.org || '—')],
      ['ASN', rec.asn ? '<button type="button" class="ipw-asn-btn" id="ipwAsnBtn" data-ipw-asn="' + esc(rec.asn) + '">' + esc(rec.asn) + ' · 查看档案 ↗</button>' : '<span class="ipw-note-flag">—</span>'],
      ['时区', rec.tzId ? esc(rec.tzId) + ' <small>' + esc(fmtOffset(rec.tzOff)) + '</small>' : '—'],
      ['连接域名', esc(rec.domain || '—')],
      ['邮编 / 区号', esc([rec.postal, rec.calling ? '+' + rec.calling : ''].filter(Boolean).join(' · ') || '—')],
      ['经纬度', (rec.lat != null && rec.lon != null) ? rec.lat.toFixed(4) + ', ' + rec.lon.toFixed(4) + ' <button type="button" class="ipw-copy-mini" data-ipw-copy="' + esc(rec.lat.toFixed(4) + ', ' + rec.lon.toFixed(4)) + '">复制</button>' : '—'],
      ['数据来源', esc(rec.source || '—')]
    ];
    grid.innerHTML = notice + items.map((x) => kv(x[0], x[1])).join('');
  }
  function kv(label, html) {
    return '<div class="ipw-kv-item"><span>' + esc(label) + '</span><div class="ipw-kv-v">' + html + '</div></div>';
  }
  function renderTech(root, rec) {
    const tech = techInfo(rec.ip);
    state.tech = tech;
    state.ptr = { pending: !!tech.queryable, host: '', skipped: !tech.queryable, error: false };
    const box = root.querySelector('#ipwTech');
    const ptrPending = tech.queryable ? '<span class="ipw-skel"></span> 正在查询 PTR…' : '不查询（非公网地址）';
    const copyBtn = (v) => ' <button type="button" class="ipw-copy-mini" data-ipw-copy="' + esc(v) + '">复制</button>';
    box.innerHTML =
      '<div class="ipw-tech-item"><span>地址性质</span><div>IPv' + tech.family + ' · ' + esc(tech.kind) + '</div></div>' +
      '<div class="ipw-tech-item"><span>所在网段</span><div>' + esc(tech.network || '—') + (tech.network ? copyBtn(tech.network) : '') + '</div></div>' +
      '<div class="ipw-tech-item"><span>十进制整数</span><div>' + esc(tech.decimal || '—') + (tech.decimal ? copyBtn(tech.decimal) : '') + '</div></div>' +
      '<div class="ipw-tech-item"><span>' + esc(tech.shownLabel) + '</span><div>' + esc(tech.shown || '—') + (tech.shown ? copyBtn(tech.shown) : '') + '</div></div>' +
      '<div class="ipw-tech-item wide"><span>反向 PTR 查询名</span><div>' + esc(tech.ptrName || '—') + (tech.ptrName ? copyBtn(tech.ptrName) : '') + '</div></div>' +
      '<div class="ipw-tech-item wide"><span>PTR 主机名（实时 DoH）</span><div id="ipwTechPtr">' + ptrPending + '</div></div>';
    if (tech.queryable) {
      const ip = rec.ip;
      fetchPtr(ip).then((res) => {
        if (state.destroyed || !state.current || state.current.ip !== ip) return;
        state.ptr = res;
        const el = root.querySelector('#ipwTechPtr');
        if (!el) return;
        if (res.host) el.innerHTML = esc(res.host) + ' <small>· ' + esc(res.resolver || 'DoH') + '</small> ' + '<button type="button" class="ipw-copy-mini" data-ipw-copy="' + esc(res.host) + '">复制</button>';
        else if (res.error) el.textContent = 'PTR 查询失败（DoH 暂不可用）';
        else el.textContent = '未配置 PTR 反向记录';
      });
    }
  }
  function renderProfile(root, rec) {
    const prof = profileOf(rec);
    const risk = riskOf(rec, prof);
    const set = (id, text) => { const el = root.querySelector(id); if (el) el.textContent = text; };
    const width = (id, pct) => { const el = root.querySelector(id); if (el) el.style.width = Math.max(0, Math.min(100, pct)) + '%'; };
    if (prof.private || prof.unavailable) {
      set('#ipwPurityScore', '—'); set('#ipwPurityDen', ''); set('#ipwPurityGrade', prof.gradeZh || '不适用');
      set('#ipwNetType', prof.zh); set('#ipwNetBasis', prof.basis);
      set('#ipwBarTypeN', '—'); set('#ipwBarAnonN', '—'); set('#ipwBarRouteN', '—'); set('#ipwHbText', '—');
      width('#ipwBarType', 0); width('#ipwBarAnon', 0); width('#ipwBarRoute', 0); width('#ipwHbHuman', 0);
      set('#ipwRiskScore', '—'); const band = root.querySelector('#ipwRiskBand'); if (band) { band.textContent = risk.label; band.className = 'ipw-pill'; }
      root.querySelector('#ipwSignals').innerHTML = risk.signals.map((s) => '<li class="' + (s.ok ? 'ok' : '') + '">' + esc(s.t) + '</li>').join('');
      return;
    }
    set('#ipwPurityScore', String(prof.score)); set('#ipwPurityDen', '/ 100');
    set('#ipwPurityGrade', prof.grade + ' 级 · ' + prof.gradeZh);
    set('#ipwNetType', prof.zh + ' · ' + prof.en); set('#ipwNetBasis', prof.basis);
    set('#ipwBarTypeN', String(prof.typeScore)); set('#ipwBarAnonN', String(prof.anonScore)); set('#ipwBarRouteN', String(prof.routeScore));
    width('#ipwBarType', prof.typeScore); width('#ipwBarAnon', prof.anonScore); width('#ipwBarRoute', prof.routeScore);
    width('#ipwHbHuman', prof.human); set('#ipwHbText', '人类 ' + prof.human + '% · 机器人 ' + prof.bot + '%');
    set('#ipwRiskScore', String(risk.score));
    const band = root.querySelector('#ipwRiskBand');
    if (band) { band.textContent = risk.label; band.className = 'ipw-pill' + (risk.tone === 'ok' ? ' ipw-pill-acid' : risk.tone === 'bad' ? ' ipw-pill-dark' : ''); }
    root.querySelector('#ipwSignals').innerHTML = risk.signals.map((s) => '<li class="' + (s.ok ? 'ok' : '') + '">' + esc(s.t) + '</li>').join('');
  }
  function mePoint() {
    if (!state.me) return null;
    if (state.me.lat == null || state.me.lon == null) return null;
    return { lat: state.me.lat, lon: state.me.lon };
  }
  function renderMapData(root, rec) {
    const mapEmpty = root.querySelector('#ipwMapEmpty');
    const target = (!rec.private && rec.lat != null && rec.lon != null) ? { lat: rec.lat, lon: rec.lon, label: '目标 · ' + (zhCountry(rec.cc, rec.country) || rec.ip) } : null;
    if (mapEmpty) mapEmpty.hidden = !!target;
    if (state.map) state.map.setData(target, mePoint());
    renderMapStats(root, rec);
  }
  function renderMapStats(root, rec) {
    const box = root.querySelector('#ipwMapStats');
    if (!box) return;
    const recT = (!rec.private && rec.lat != null && rec.lon != null) ? { lat: rec.lat, lon: rec.lon } : null;
    if (!recT) { box.innerHTML = '<span class="ipw-map-stat">该地址没有可用的地理坐标</span>'; return; }
    const stats = [];
    const meP = mePoint();
    if (meP) {
      const dist = haversine(meP, recT);
      stats.push('<span class="ipw-map-stat">距你<b>' + (dist >= 100 ? Math.round(dist).toLocaleString('en-US') : dist.toFixed(1)) + ' km</b></span>');
    }
    stats.push('<span class="ipw-map-stat">半球<b>' + (recT.lat >= 0 ? '北半球' : '南半球') + ' · ' + (recT.lon >= 0 ? '东半球' : '西半球') + '</b></span>');
    stats.push('<span class="ipw-map-stat">坐标<b>' + recT.lat.toFixed(3) + ', ' + recT.lon.toFixed(3) + '</b></span>');
    if (rec.tzId && meP) stats.push('<span class="ipw-map-stat">时差<b>' + (() => {
      const youOff = tzOffsetNow(browserTz()), targetOff = rec.tzOff != null ? rec.tzOff : tzOffsetNow(rec.tzId);
      if (youOff == null || targetOff == null) return '—';
      const d = (targetOff - youOff) / 3600;
      return (d === 0 ? '0' : (d > 0 ? '+' : '') + (Number.isInteger(d) ? d : d.toFixed(1))) + ' 小时';
    })() + '</b></span>');
    box.innerHTML = stats.join('');
  }
  function renderClocks(root, rec) {
    const youTz = browserTz();
    const youOff = tzOffsetNow(youTz);
    const tzNote = root.querySelector('#ipwTzNote');
    if (tzNote) tzNote.textContent = rec && rec.tzId ? '目标出口时区' : '仅本机时间';
    const yz = root.querySelector('#ipwClockYouZone');
    if (yz) yz.textContent = youTz + (youOff != null ? ' · ' + fmtOffset(youOff) : '');
    const tz = rec && rec.tzId ? rec.tzId : '';
    const tzt = root.querySelector('#ipwClockTargetZone');
    if (tzt) tzt.textContent = tz ? (tz + (rec.tzOff != null ? ' · ' + fmtOffset(rec.tzOff) : '')) : '未知时区';
    const td = root.querySelector('#ipwTimeDiff');
    if (td) td.textContent = tz ? tzDiffText(rec) : '未知目标时区，仅显示你的当地时间与 UTC。';
    tickClocks(root);
  }
  function tickClocks(root) {
    if (state.destroyed) return;
    const now = new Date();
    const set = (id, text) => { const el = root.querySelector(id); if (el) el.textContent = text; };
    set('#ipwClockYou', timeInZone(now, browserTz()));
    set('#ipwClockUtc', timeInZone(now, 'UTC'));
    set('#ipwClockUtcDate', dateInZone(now, 'UTC') + ' · UTC');
    const rec = state.current;
    set('#ipwClockTarget', rec && rec.tzId ? timeInZone(now, rec.tzId) : '—');
  }

  /* ---------- render: DNS ---------- */
  function recList(items, render) {
    if (!items || !items.length) return '';
    return '<ul class="ipw-rec-list">' + items.map((it) => '<li><span>' + render(it) + '</span><small>TTL ' + esc(it.TTL != null ? it.TTL + 's' : '—') + '</small></li>').join('') + '</ul>';
  }
  function verdictCard(title, v, raw) {
    return '<div class="ipw-verdict ' + esc(v.state || '') + '">' +
      '<div class="ipw-verdict-head"><b>' + esc(title) + '</b><span class="ipw-verdict-tag">' + esc(v.label) + '</span></div>' +
      '<p class="ipw-verdict-main">' + esc(v.main) + '</p>' +
      '<p class="ipw-verdict-note">' + esc(v.note) + '</p>' +
      (raw ? '<code>' + esc(raw) + '</code>' : '') +
      '</div>';
  }
  function renderDns(root) {
    const body = root.querySelector('#ipwDnsBody');
    const note = root.querySelector('#ipwDnsNote');
    if (!body) return;
    if (!state.currentHost || !state.currentDns) {
      note.textContent = '输入域名时展开';
      body.innerHTML = '<div class="ipw-empty-note"><strong>当前目标是 IP 地址</strong>在上方输入域名（例如 cloudflare.com），这里会展开 A / AAAA / CNAME / MX / TXT / NS / SOA / CAA，以及 SPF / DMARC / MX 邮件配置体检；域名解析出的多个 IP 也可以一键切换查看。</div>';
      return;
    }
    const dns = state.currentDns;
    if (!dns.ok) {
      note.textContent = 'DoH 解析失败';
      body.innerHTML = '<div class="ipw-empty-note"><strong>域名解析失败</strong>' + esc(dns.error || '所有公共 DoH 解析器都无法连接，请稍后重试。') + '</div>';
      return;
    }
    const resolvers = dns.resolvers || [];
    const multiResolver = resolvers.length > 1;
    note.textContent = 'DoH · ' + (resolvers.join(' + ') || '公共解析器') + (dns.mismatches && dns.mismatches.length ? ' · 交叉结果不一致' : (multiResolver ? ' · 双解析器一致' : ' · 本站 Worker 兜底解析'));
    const mask = evaluateMail(dns);
    const rec = dns.records || {};
    const ips = dns.ipsByType || { A: [], AAAA: [] };
    const flips = state.current && ips.AAAA.concat(ips.A).find((x) => x.ip === state.current.ip);
    const header = '<div class="ipw-dns-meta">' +
      '<span class="ipw-pill ipw-pill-acid">' + esc(state.currentHost) + '</span>' +
      (dns.nxdomain ? '<span class="ipw-pill ipw-pill-dark">NXDOMAIN · 域名不存在</span>' : '') +
      (dns.mismatches && dns.mismatches.length ? '<span class="ipw-pill warn">不一致：' + esc(dns.mismatches.join(' / ')) + '</span>' : (multiResolver ? '<span class="ipw-pill">双解析器交叉核对</span>' : '<span class="ipw-pill">本站 Worker 同源兜底</span>')) +
      '</div>';
    const summary = '<div class="ipw-dns-summary">' +
      '<div class="ipw-dns-stat"><span>A / AAAA</span><b>' + (rec.A ? rec.A.length : 0) + ' / ' + (rec.AAAA ? rec.AAAA.length : 0) + '</b></div>' +
      '<div class="ipw-dns-stat"><span>MX</span><b>' + (rec.MX ? rec.MX.length : 0) + '</b></div>' +
      '<div class="ipw-dns-stat"><span>TXT / DMARC</span><b>' + (dns.txtList ? dns.txtList.length : 0) + ' / ' + (dns.dmarcTxt ? dns.dmarcTxt.length : 0) + '</b></div>' +
      '<div class="ipw-dns-stat"><span>NS / CAA</span><b>' + (rec.NS ? rec.NS.length : 0) + ' / ' + (rec.CAA ? rec.CAA.length : 0) + '</b></div>' +
      '</div>';
    let addr = '';
    const allIps = ips.A.concat(ips.AAAA);
    if (allIps.length) {
      addr += '<div class="ipw-dns-group"><h4>ADDRESS · 解析地址（点击切换上方分析目标）</h4><div class="ipw-dns-chips">' + allIps.map((it) =>
        '<button type="button" class="ipw-dns-chip' + (state.current && it.ip === state.current.ip ? ' is-active' : '') + '" data-ipw-ip="' + esc(it.ip) + '"><b>' + esc(it.type) + '</b> ' + esc(it.ip) + ' <small>TTL ' + esc(it.ttl != null ? it.ttl + 's' : '—') + '</small></button>'
      ).join('') + '</div></div>';
    } else {
      addr += '<div class="ipw-dns-group"><h4>ADDRESS · 解析地址</h4><div class="ipw-rec-empty">没有 A / AAAA 地址记录，无法继续做 IP 归属与地理分析；其它记录仍列在下方。</div></div>';
    }
    if (rec.CNAME && rec.CNAME.length) addr += '<p class="ipw-cname">CNAME 链：' + rec.CNAME.map((x) => esc(x.data)).join(' → ') + '</p>';
    if (flips && dns.ttl != null) addr += '<p class="ipw-cname">当前最小地址 TTL：' + esc(dns.ttl) + ' 秒（“双解析器交叉”按答案集合比对，不含 TTL）。</p>';
    const cols = '<div class="ipw-dns-cols">' +
      '<div><div class="ipw-dns-group"><h4>MX · 收信服务器</h4>' + (rec.MX && rec.MX.length ? recList(rec.MX, (x) => esc(x.prio + '  ' + x.host)) : '<div class="ipw-rec-empty">未查到 MX 记录</div>') + '</div>' +
      '<div class="ipw-dns-group"><h4>NS · 授权服务器</h4>' + (rec.NS && rec.NS.length ? recList(rec.NS, (x) => esc(x.data)) : '<div class="ipw-rec-empty">未查到 NS 记录</div>') + '</div></div>' +
      '<div><div class="ipw-dns-group"><h4>TXT · 文本记录</h4>' + (dns.txtList && dns.txtList.length ? recList(dns.txtList.slice(0, 20), (x) => esc(x.data)) : '<div class="ipw-rec-empty">未查到 TXT 记录</div>') + (dns.txtList && dns.txtList.length > 20 ? '<div class="ipw-rec-empty">另有 ' + (dns.txtList.length - 20) + ' 条 TXT 未展开显示。</div>' : '') + '</div>' +
      '<div class="ipw-dns-group"><h4>CAA · 证书颁发授权</h4>' + (rec.CAA && rec.CAA.length ? recList(rec.CAA, (x) => esc(x.data)) : '<div class="ipw-rec-empty">未查到 CAA 记录</div>') + '</div></div>' +
      '</div>';
    let soa = '';
    if (rec.SOA && rec.SOA.length) soa = '<div class="ipw-dns-group"><h4>SOA · 区域起始授权</h4>' + recList(rec.SOA, (x) => esc(x.data)) + '</div>';
    const mail = '<div class="ipw-dns-group"><h4>MAIL HEALTH · 发信配置体检</h4><div class="ipw-mail-grid">' +
      verdictCard('SPF', mask.spf, mask.spf.raw) +
      verdictCard('DMARC', mask.dmarc, mask.dmarc.raw) +
      verdictCard('MX', mask.mx, '') +
      '</div></div>';
    body.innerHTML = header + summary + addr + cols + soa + mail +
      '<p class="ipw-fine">DNS 记录由公共 DoH 返回；A / AAAA 同时向 AliDNS 与 Google 查询并交叉比对，其它记录自动取先成功的解析器；SPF / DMARC 仅做基础语法与策略判断，不验证 DKIM 签名或实际投递结果。</p>';
  }

  /* ---------- ASN ---------- */
  function hideAsn(root) {
    const p = root.querySelector('#ipwAsnPanel');
    const b = root.querySelector('#ipwAsnBody');
    const n = root.querySelector('#ipwAsnNote');
    if (p) p.hidden = true;
    if (b) b.innerHTML = '';
    if (n) n.textContent = 'RIPEstat · 公开数据';
  }
  async function loadAsn(root, asn) {
    const num = String(asn || '').replace(/\D/g, '');
    if (!num) return;
    const panel = root.querySelector('#ipwAsnPanel');
    const body = root.querySelector('#ipwAsnBody');
    const note = root.querySelector('#ipwAsnNote');
    panel.hidden = false;
    note.textContent = 'RIPEstat · 加载中…';
    body.innerHTML = '<div class="ipw-empty-note">正在读取 AS' + esc(num) + ' 的注册信息与宣告前缀…</div>';
    try { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
    try {
      const [ov, pf] = await Promise.all([
        fetchJSON('https://stat.ripe.net/data/as-overview/data.json?resource=AS' + num, 8000),
        fetchJSON('https://stat.ripe.net/data/announced-prefixes/data.json?resource=AS' + num, 8000)
      ]);
      if (state.destroyed) return;
      const d = ov && ov.data ? ov.data : {};
      const prefixes = ((pf && pf.data && pf.data.prefixes) || []).map((x) => x.prefix).filter(Boolean);
      const v4 = prefixes.filter((p) => v4Parts(p.split('/')[0]));
      const v6 = prefixes.filter((p) => !v4Parts(p.split('/')[0]));
      body.innerHTML =
        '<div class="ipw-asn-grid">' +
        kv('AS 号', 'AS' + esc(num)) +
        kv('注册持有者', esc(d.holder || '无公开数据')) +
        kv('注册区块', esc([d.block && d.block.desc, d.block && d.block.resource].filter(Boolean).join(' · ') || '无公开数据')) +
        kv('宣告状态', d.announced === true ? '已宣告' : d.announced === false ? '未宣告' : esc(String(d.announced || '无公开数据'))) +
        '</div>' +
        '<div class="ipw-dns-summary" style="margin-top:8px">' +
        '<div class="ipw-dns-stat"><span>ANNOUNCED v4</span><b>' + v4.length + ' 条</b></div>' +
        '<div class="ipw-dns-stat"><span>ANNOUNCED v6</span><b>' + v6.length + ' 条</b></div>' +
        '<div class="ipw-dns-stat"><span>PREFIX TOTAL</span><b>' + prefixes.length + ' 条</b></div>' +
        '<div class="ipw-dns-stat"><span>SOURCE</span><b>RIPEstat</b></div>' +
        '</div>' +
        (prefixes.length
          ? '<div class="ipw-dns-group"><h4>PREFIXES · 宣告前缀示例（前 12 条）</h4><div class="ipw-asn-prefixes">' + prefixes.slice(0, 12).map((p) => '<span class="ipw-prefix">' + esc(p) + '</span>').join('') + '</div>' + (prefixes.length > 12 ? '<p class="ipw-fine">共 ' + prefixes.length + ' 条宣告前缀，页面仅展示前 12 条。</p>' : '') + '</div>'
          : '<div class="ipw-rec-empty" style="margin-top:10px">RIPEstat 暂未返回该 AS 的宣告前缀。</div>') +
        '<a class="ipw-asn-link" href="https://stat.ripe.net/AS' + esc(num) + '" target="_blank" rel="noopener noreferrer">在 RIPEstat 查看 AS' + esc(num) + ' 完整档案 ↗</a>' +
        '<p class="ipw-fine">注册与宣告前缀来自 RIPEstat 公开数据，仅表示当前可见的路由宣告，不代表全部地址空间或网络质量评价。</p>';
      note.textContent = 'RIPEstat · 公开数据';
    } catch (e) {
      note.textContent = '加载失败';
      body.innerHTML = '<div class="ipw-empty-note"><strong>暂时读不到 ASN 档案</strong>RIPEstat 公共接口不可用或网络受限，请稍后重试；其它查询结果不受影响。</div>';
    }
  }

  /* ---------- export / copy ---------- */
  function buildExport() {
    const rec = state.current;
    const host = state.currentHost;
    if (!rec && !host) return null;
    const out = { tool: 'cfi.ccwu.cc /ip', target: host || (rec && rec.ip) || '', queried_at: new Date().toISOString() };
    if (rec) {
      const prof = profileOf(rec), risk = riskOf(rec, prof), tech = techInfo(rec.ip);
      Object.assign(out, {
        ip: rec.ip, version: rec.version === 6 ? 6 : 4, country: rec.country || '', country_code: rec.cc || '',
        region: rec.region || '', city: rec.city || '', continent: rec.continent || '',
        latitude: rec.lat, longitude: rec.lon, timezone: rec.tzId || '',
        utc_offset_seconds: rec.tzOff, asn: rec.asn || '', isp: rec.isp || '', org: rec.org || '',
        domain: host || rec.domain || '', connection_type: rec.connType || '',
        address_type: tech.kind, network: tech.network, decimal: tech.decimal,
        ptr_query: tech.ptrName, ptr: state.ptr && state.ptr.host ? state.ptr.host : null,
        purity_score: prof.score, purity_grade: prof.grade, network_profile: prof.zh,
        human_pct: prof.human, bot_pct: prof.bot, risk_score: risk.score, risk_band: risk.label,
        risk_signals: risk.signals.map((x) => x.t), private: !!rec.private, geo_source: rec.source || ''
      });
    }
    if (state.currentDns && state.currentDns.ok) {
      const dns = state.currentDns, mail = evaluateMail(dns);
      out.dns = {
        resolvers: dns.resolvers, mismatches: dns.mismatches, nxdomain: !!dns.nxdomain,
        A: (dns.records.A || []).map((x) => x.data), AAAA: (dns.records.AAAA || []).map((x) => x.data),
        CNAME: (dns.records.CNAME || []).map((x) => x.data), MX: (dns.records.MX || []).map((x) => x.raw),
        NS: (dns.records.NS || []).map((x) => x.data), TXT: (dns.txtList || []).map((x) => x.data),
        SOA: (dns.records.SOA || []).map((x) => x.data), CAA: (dns.records.CAA || []).map((x) => x.data),
        spf: mail.spf.raw || null, dmarc: mail.dmarc.raw || null
      };
    }
    return out;
  }
  function buildSummary() {
    const rec = state.current;
    if (!rec) {
      if (state.currentHost) return state.currentHost + ' · 域名没有 A / AAAA 地址记录';
      return '';
    }
    if (rec.private) return rec.ip + ' · ' + (rec.reservedKind || '私有 / 保留地址') + '（未请求地理接口）';
    const prof = profileOf(rec), risk = riskOf(rec, prof);
    const parts = [];
    parts.push(rec.ip + ' · ' + [zhCountry(rec.cc, rec.country), rec.region, rec.city].filter(Boolean).join(' / '));
    if (!rec.lookupFailed) {
      parts.push([rec.asn, rec.org || rec.isp, rec.tzId, (rec.lat != null && rec.lon != null) ? rec.lat.toFixed(4) + ', ' + rec.lon.toFixed(4) : ''].filter(Boolean).join(' · '));
      parts.push('纯净度 ' + prof.score + '/100 (' + prof.grade + ' ' + prof.gradeZh + ') · ' + prof.zh + ' · 风险 ' + risk.score + '/100 · 来源 ' + (rec.source || '—'));
    } else parts.push('地理接口暂不可用 · 仅本地信息');
    return parts.join('\n');
  }
  function buildMarkdown() {
    const rec = state.current;
    const host = state.currentHost;
    if (!rec && !host) return '';
    const lines = ['# cfi.ccwu.cc IP 查询' + (host ? ' · ' + host : ''), ''];
    if (rec) {
      const prof = profileOf(rec), risk = riskOf(rec, prof), tech = techInfo(rec.ip);
      lines.push('- **IP**：`' + rec.ip + '`（IPv' + rec.version + '）');
      if (rec.private) lines.push('- **地址性质**：' + (rec.reservedKind || tech.kind));
      else if (!rec.lookupFailed) {
        lines.push('- **位置**：' + [zhCountry(rec.cc, rec.country), rec.region, rec.city].filter(Boolean).join(' / ') + '（' + rec.cc + '）');
        lines.push('- **网络**：' + [rec.asn, rec.org || rec.isp].filter(Boolean).join(' · '));
        lines.push('- **时区 / 坐标**：' + [rec.tzId, (rec.lat != null && rec.lon != null) ? rec.lat.toFixed(4) + ', ' + rec.lon.toFixed(4) : ''].filter(Boolean).join(' · '));
        lines.push('- **线路画像**：' + prof.zh + ' · 纯净度 ' + prof.score + '/100（' + prof.grade + ' 级 · ' + prof.gradeZh + '）· 风险 ' + risk.score + '/100');
      } else lines.push('- **归属地**：地理接口暂不可用');
      lines.push('- **网段**：`' + tech.network + '` · **类型**：' + tech.kind);
      if (state.ptr && state.ptr.host) lines.push('- **PTR**：`' + state.ptr.host + '`');
      lines.push('- **来源**：' + (rec.source || '—'));
    }
    if (state.currentDns && state.currentDns.ok) {
      const dns = state.currentDns, mail = evaluateMail(dns);
      lines.push('', '## 域名解析与邮件配置', '', '- **A / AAAA**：' + ((dns.records.A || []).map((x) => x.data).join(', ') || '—') + ' / ' + ((dns.records.AAAA || []).map((x) => x.data).join(', ') || '—'));
      lines.push('- **MX**：' + ((dns.records.MX || []).map((x) => x.raw).join('; ') || '—'));
      lines.push('- **NS**：' + ((dns.records.NS || []).map((x) => x.data).join(', ') || '—'));
      lines.push('- **SPF**：' + mail.spf.main + (mail.spf.raw ? ' — `' + mail.spf.raw + '`' : ''));
      lines.push('- **DMARC**：' + mail.dmarc.main + (mail.dmarc.raw ? ' — `' + mail.dmarc.raw + '`' : ''));
      lines.push('- **DoH**：' + (dns.resolvers || []).join(' + '));
    }
    lines.push('', '_由 cfi.ccwu.cc/ip 生成 · 规则估算仅供参考_');
    return lines.join('\n');
  }
  function setExportButtons(root) {
    const has = !!(state.current || state.currentHost);
    ['#ipwExportJson', '#ipwDownloadJson', '#ipwExportMd'].forEach((id) => { const el = root.querySelector(id); if (el) el.disabled = !has; });
  }
  function updateUrl(q) {
    try {
      const url = new URL(location.href);
      if (q) url.searchParams.set('q', q); else url.searchParams.delete('q');
      history.replaceState(null, '', url.pathname + (url.search || ''));
    } catch (e) {}
  }
  function clearError(root) { const el = root.querySelector('#ipwError'); if (el) { el.hidden = true; el.innerHTML = ''; } }
  function setError(root, html) {
    const el = root.querySelector('#ipwError');
    if (!el) return;
    el.hidden = false;
    el.innerHTML = '<strong>!</strong>' + html;
  }
  function setLoading(root, on, text) {
    const el = root.querySelector('#ipwLoading');
    const tx = root.querySelector('#ipwLoadingText');
    const btn = root.querySelector('#ipwSubmit');
    if (el) el.hidden = !on;
    if (tx && text) tx.textContent = text;
    if (btn) { btn.disabled = !!on; btn.textContent = on ? '查询中…' : '查询'; }
    if (root) root.setAttribute('aria-busy', on ? 'true' : 'false');
  }

  /* ---------- query flow ---------- */
  async function getRecord(ip) {
    const norm = normalizeIpText(ip) || String(ip || '');
    const cls = classifyAddress(norm);
    if (!cls.queryable) {
      return finalizeRecord({ ip: norm, version: cls.family, source: '本地地址判定', private: true, reservedKind: cls.kind }, norm);
    }
    const cached = state.cache.get(norm);
    if (cached && Date.now() - cached.ts < 5 * 60 * 1000) return Object.assign({}, cached.rec);
    let rec;
    try { rec = await lookupIp(norm); }
    catch (e) {
      rec = finalizeRecord({ ip: norm, version: cls.family, source: '', lookupFailed: true }, norm);
      state.cache.set(norm, { rec, ts: Date.now() - (5 * 60 * 1000 - 25000) });
      return Object.assign({}, rec);
    }
    state.cache.set(norm, { rec, ts: Date.now() });
    return Object.assign({}, rec);
  }
  function presentRecord(root, rec, opts) {
    opts = opts || {};
    state.current = rec;
    state.currentHost = opts.host || null;
    state.currentDns = opts.dns || null;
    state.domainIps = opts.ips || [];
    if (opts.urlQ !== undefined) updateUrl(opts.urlQ);
    const res = root.querySelector('#ipwResult');
    res.hidden = false;
    res.classList.remove('is-domain-only');
    root.querySelector('#ipwCopyIp').hidden = false;
    root.querySelector('#ipwCopyIp').disabled = false;
    root.querySelector('#ipwCopyIp').textContent = '复制 IP';
    root.querySelector('#ipwCopySummary').disabled = false;
    renderHero(root, rec);
    renderInfo(root, rec);
    renderTech(root, rec);
    renderProfile(root, rec);
    renderMapData(root, rec);
    renderClocks(root, rec);
    renderDns(root);
    hideAsn(root);
    setExportButtons(root);
    if (opts.countStat !== false) addStats(rec, opts.ms);
    renderStats(root);
    state.map && state.map.resize();
  }
  function renderDomainOnly(root, host, dns) {
    state.current = null; state.currentHost = host; state.currentDns = dns; state.domainIps = [];
    const res = root.querySelector('#ipwResult');
    res.hidden = false; res.classList.add('is-domain-only');
    root.querySelector('#ipwResultKicker').textContent = 'RESULT / 域名解析';
    root.querySelector('#ipwSelfPill').hidden = true;
    const dp = root.querySelector('#ipwDomainPill');
    dp.hidden = false; dp.textContent = '域名 · ' + host;
    root.querySelector('#ipwHeroFlag').innerHTML = '';
    root.querySelector('#ipwIp').textContent = host;
    const badges = ['<span class="ipw-pill warn">没有 A / AAAA 地址</span>'];
    if (dns && dns.ok && dns.resolvers && dns.resolvers.length) badges.push('<span class="ipw-pill">' + esc(dns.resolvers.join(' + ')) + '</span>');
    root.querySelector('#ipwBadges').innerHTML = badges.join('');
    root.querySelector('#ipwDomainIps').hidden = true;
    root.querySelector('#ipwHeroMeta').textContent = (dns && dns.ok) ? '已读取域名的其它 DNS 记录；由于没有 A / AAAA 记录，无法继续做 IP 归属与地理分析。' : 'DNS 解析失败，暂时无法获取域名记录。';
    const cp = root.querySelector('#ipwCopyIp'); cp.hidden = true; cp.disabled = true;
    root.querySelector('#ipwCopySummary').disabled = false;
    if (state.map) state.map.setData(null, mePoint());
    renderDns(root);
    hideAsn(root);
    setExportButtons(root);
    renderStats(root);
  }
  async function runQuery(root, raw, opts) {
    opts = opts || {};
    const target = normalizeTarget(raw);
    if (!target || target.kind === 'empty') { setError(root, '请输入一个 IPv4、IPv6 或域名。'); return; }
    if (target.kind === 'invalid') { setError(root, '格式看起来不对：请输入有效的 IPv4 / IPv6 地址，或带后缀的完整域名（例如 8.8.8.8、cloudflare.com）。'); return; }
    state.userActed = true;
    const seq = ++state.seq;
    clearError(root);
    const t0 = performance.now();
    setLoading(root, true, target.kind === 'host' ? '正在查询 DNS 与解析地址…' : '正在查询 IP 归属与线路画像…');
    try {
      if (target.kind === 'host') {
        const host = target.host;
        const dns = await resolveDomain(host);
        if (seq !== state.seq || state.destroyed) return;
        if (!dns.ok) {
          state.current = null; state.currentHost = null; state.currentDns = null; state.domainIps = [];
          root.querySelector('#ipwResult').hidden = true;
          setError(root, esc(dns.error || '域名解析失败，请稍后重试。'));
          return;
        }
        const ips = collectIps(dns);
        if (!ips.length) {
          state.inputShown = target.shown || host;
          root.querySelector('#ipwInput').value = state.inputShown;
          renderDomainOnly(root, host, dns);
          const ms = Math.round(performance.now() - t0);
          state.stats.queries++; state.stats.ms.push(ms); renderStats(root);
          recordRecent(host, null);
          renderHistory(root);
          updateUrl(host);
          return;
        }
        setLoading(root, true, '正在查询 IP 归属、地图与线路画像…');
        const ip = ips[0].ip;
        const rec = await getRecord(ip);
        if (seq !== state.seq || state.destroyed) return;
        state.inputShown = target.shown || host;
        root.querySelector('#ipwInput').value = state.inputShown;
        presentRecord(root, rec, { host, dns, ips, urlQ: host, ms: Math.round(performance.now() - t0) });
        recordRecent(host, rec);
        renderHistory(root);
      } else {
        const rec = await getRecord(target.ip);
        if (seq !== state.seq || state.destroyed) return;
        state.inputShown = rec.ip;
        root.querySelector('#ipwInput').value = rec.ip;
        presentRecord(root, rec, { host: null, dns: null, ips: [], urlQ: rec.ip, ms: Math.round(performance.now() - t0) });
        recordRecent(rec.ip, rec);
        renderHistory(root);
      }
    } catch (e) {
      if (seq === state.seq) setError(root, '查询没有完成：可能是网络或公开接口暂时不可用，请稍后重试。');
    } finally {
      if (seq === state.seq) setLoading(root, false);
    }
  }
  async function switchDomainIp(root, ip) {
    if (!state.currentHost || !state.currentDns) return;
    const seq = ++state.seq;
    clearError(root);
    setLoading(root, true, '正在切换解析 IP…');
    const t0 = performance.now();
    try {
      const rec = await getRecord(ip);
      if (seq !== state.seq || state.destroyed) return;
      const ms = Math.round(performance.now() - t0);
      presentRecord(root, rec, { host: state.currentHost, dns: state.currentDns, ips: state.domainIps, urlQ: state.currentHost, countStat: false });
      root.querySelector('#ipwInput').value = state.inputShown || state.currentHost;
      state.stats.ips++;
      if (rec.version === 6) state.stats.v6++;
      if (ms > 0) state.stats.ms.push(ms);
      renderStats(root);
    } catch (e) {
      if (seq === state.seq) setError(root, '切换解析 IP 失败，请稍后重试。');
    } finally {
      if (seq === state.seq) setLoading(root, false);
    }
  }

  /* ---------- my connection ---------- */
  async function probeV4() {
    const tasks = [
      fetchJSON('https://api.ipify.org?format=json', 4500).then((d) => d && d.ip),
      fetchText('https://ipv4.icanhazip.com', 4500).then((t) => t.trim())
    ].map((p) => p.then((ip) => { const n = normalizeIpText(ip); if (!n || v6Groups(n)) throw new Error('no v4'); return n; }));
    try { return await Promise.any(tasks); } catch (e) { return null; }
  }
  async function probeV6() {
    const tasks = [
      fetchJSON('https://api6.ipify.org?format=json', 4500).then((d) => d && d.ip),
      fetchText('https://ipv6.icanhazip.com', 4500).then((t) => t.trim())
    ].map((p) => p.then((ip) => { const n = normalizeIpText(ip); if (!n || !v6Groups(n)) throw new Error('no v6'); return n; }));
    try { return await Promise.any(tasks); } catch (e) { return null; }
  }
  async function detectStack() {
    const [v4, v6] = await Promise.all([probeV4(), probeV6()]);
    return { loading: false, v4: v4 ? { ip: v4 } : null, v6: v6 ? { ip: v6 } : null };
  }
  async function loadMe(root, force) {
    if (state.mePromise && !force) return state.mePromise;
    const seq = ++state.meSeq;
    state.stack = { loading: true };
    const p = (async () => {
      const stackPromise = detectStack().catch(() => ({ loading: false, v4: null, v6: null }));
      let rec = null;
      try { rec = await lookupIp(null); } catch (e) { rec = null; }
      if (seq !== state.meSeq || state.destroyed) return null;
      state.me = rec;
      if (state.current) renderHero(root, state.current);
      if (!rec) {
        state.stack = { loading: false };
        return null;
      }
      let stack = await stackPromise;
      if (seq !== state.meSeq || state.destroyed) return null;
      state.stack = stack || { loading: false, v4: null, v6: null };
      if (state.map) state.map.setMe(mePoint());
      if (state.current) renderMapStats(root, state.current);
      tickClocks(root);
      return state.me;
    })();
    state.mePromise = p;
    return p;
  }
  function showInitialSelf(root) {
    return loadMe(root).then((me) => {
      if (!me) {
        if (!state.destroyed && !state.userActed && !state.current && !state.currentHost) {
          setError(root, '暂时无法读取当前出口 IP（公开接口不可用或网络受限）。你可以直接输入 IP / 域名查询，或点击「定位我的 IP」重试。');
        }
        return null;
      }
      if (state.destroyed || state.userActed || state.current || state.currentHost) return null;
      root.querySelector('#ipwInput').value = me.ip;
      state.inputShown = me.ip;
      presentRecord(root, me, { host: null, dns: null, ips: [], urlQ: '', countStat: true, ms: null });
      return me;
    });
  }
  async function showSelf(root, scroll) {
    state.userActed = true;
    const seq = ++state.seq;
    clearError(root);
    setLoading(root, true, '正在读取当前出口…');
    const me = state.me || await loadMe(root);
    if (seq !== state.seq || state.destroyed) return;
    setLoading(root, false);
    if (!me) { setError(root, '暂时无法读取当前出口 IP，请检查网络或稍后重试。'); return; }
    root.querySelector('#ipwInput').value = me.ip;
    state.inputShown = me.ip;
    presentRecord(root, me, { host: null, dns: null, ips: [], urlQ: '', countStat: true, ms: null });
    if (scroll) { try { root.querySelector('#ipwResult').scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }
  }
  
  /* ---------- batch ---------- */
  function batchTokens(text) {
    return String(text || '').split(/[\s,，;；]+/).map((s) => s.trim()).filter(Boolean);
  }
  function uniqueBatchTokens(text) {
    const raw = batchTokens(text), out = [], seen = new Set();
    raw.forEach((tk) => {
      const t = normalizeTarget(tk);
      const key = t.kind === 'host' ? t.host : t.kind === 'ip' ? t.ip : ('raw:' + tk);
      if (!seen.has(key)) { seen.add(key); out.push(tk); }
    });
    return { rawCount: raw.length, tokens: out.slice(0, 20) };
  }
  function batchRowHtml(row) {
    let ipCell = '<span class="is-pending">—</span>';
    if (row.ip) ipCell = esc(row.ip) + (row.host ? '<small>' + esc(row.host) + '</small>' : '');
    else if (row.status === 'noip') ipCell = '无 A / AAAA';
    const rec = row.rec;
    const loc = rec ? esc([zhCountry(rec.cc, rec.country), rec.region, rec.city].filter(Boolean).join(' / ') || '—') : '—';
    const net = rec ? (esc([rec.asn, rec.isp || rec.org].filter(Boolean).join(' · ') || '—')) : '—';
    const type = rec ? esc(rec.private ? (rec.reservedKind || '私有 / 保留') : profShort(rec)) : '—';
    let stateCell;
    if (row.status === 'pending') stateCell = '<span class="is-pending">排队中…</span>';
    else if (row.status === 'loading') stateCell = '<span class="is-pending">查询中…</span>';
    else if (row.status === 'noip') stateCell = '<span class="is-err">没有 A / AAAA 记录</span>';
    else if (row.status === 'err') stateCell = '<span class="is-err">' + esc(row.error || '查询失败') + '</span>';
    else stateCell = esc(rec && rec.source ? rec.source : '完成') + (row.error ? '<small>' + esc(row.error) + '</small>' : '') + ' <button type="button" class="ipw-copy-mini" data-ipw-batch-jump="' + row.idx + '">查看</button>';
    return '<tr id="ipwBatchRow-' + row.idx + '"><td>' + row.idx + '</td><td>' + esc(row.token) + '</td><td>' + ipCell + '</td><td>' + loc + '</td><td>' + net + '</td><td>' + type + '</td><td>' + stateCell + '</td></tr>';
  }
  function profShort(rec) {
    if (rec.lookupFailed) return '未知';
    return profileOf(rec).zh;
  }
  function renderBatchTable(root) {
    const body = root.querySelector('#ipwBatchBody');
    if (body) body.innerHTML = state.batchRows.map(batchRowHtml).join('');
  }
  function renderBatchCount(root) {
    const parsed = uniqueBatchTokens(root.querySelector('#ipwBatchInput').value);
    const el = root.querySelector('#ipwBatchCount');
    if (!el) return;
    el.textContent = parsed.tokens.length + ' / 20' + (parsed.rawCount > parsed.tokens.length ? ' · 已去重' + (parsed.rawCount > 20 ? '并截取前 20 个' : '') : '');
  }
  async function runBatch(root) {
    if (state.batchRunning) return;
    const parsed = uniqueBatchTokens(root.querySelector('#ipwBatchInput').value);
    if (!parsed.tokens.length) {
      const st = root.querySelector('#ipwBatchStatus');
      st.textContent = '请先输入至少一个 IP 或域名';
      return;
    }
    const seq = ++state.batchSeq;
    state.batchRunning = true;
    const runBtn = root.querySelector('#ipwBatchRun');
    const csvBtn = root.querySelector('#ipwBatchCsv');
    const statusEl = root.querySelector('#ipwBatchStatus');
    runBtn.disabled = true; runBtn.textContent = '查询中…';
    csvBtn.disabled = true;
    root.querySelector('#ipwBatchTableWrap').hidden = false;
    state.batchRows = parsed.tokens.map((token, i) => ({
      idx: i + 1, token, target: normalizeTarget(token), status: 'pending', rec: null, ip: '', host: '', dns: null, error: '', ms: 0
    }));
    renderBatchTable(root);
    statusEl.textContent = '准备查询 ' + state.batchRows.length + ' 个' + (parsed.rawCount > 20 ? '（已截取前 20 个）' : '') + '…';
    let cursor = 0, done = 0;
    const rows = state.batchRows;
    const worker = async () => {
      while (cursor < rows.length) {
        if (seq !== state.batchSeq || state.destroyed) return;
        const row = rows[cursor++];
        if (row.status !== 'pending') continue;
        row.status = 'loading';
        renderBatchTable(root);
        const t0 = performance.now();
        try {
          const t = row.target;
          if (!t || t.kind === 'invalid' || t.kind === 'empty') throw new Error('INVALID');
          let ip = '';
          if (t.kind === 'host') {
            row.host = t.host;
            const dns = await resolveDomain(t.host);
            if (seq !== state.batchSeq) return;
            row.dns = dns;
            if (!dns.ok) throw new Error('DNS_FAIL');
            const ips = collectIps(dns);
            if (!ips.length) {
              row.status = 'noip'; row.error = '没有 A / AAAA 记录';
              done++; renderBatchTable(root); updateBatchProgress(root, statusEl, done, rows.length);
              state.stats.queries++; renderStats(root);
              continue;
            }
            ip = ips[0].ip;
          } else ip = t.ip;
          const rec = await getRecord(ip);
          if (seq !== state.batchSeq) return;
          row.rec = rec; row.ip = ip;
          row.status = rec.lookupFailed ? 'warn' : 'ok';
          if (rec.lookupFailed) row.error = '地理接口暂不可用';
          row.ms = Math.round(performance.now() - t0);
          state.stats.queries++;
          state.stats.ips++;
          if (rec.version === 6) state.stats.v6++;
          state.stats.ms.push(row.ms);
          renderStats(root);
        } catch (e) {
          if (seq !== state.batchSeq) return;
          row.status = 'err';
          row.error = e && e.message === 'INVALID' ? '格式无效' : (e && e.message === 'DNS_FAIL' ? 'DNS 解析失败' : '查询失败');
        }
        done++;
        renderBatchTable(root);
        updateBatchProgress(root, statusEl, done, rows.length);
      }
    };
    await Promise.all([worker(), worker()]);
    if (seq !== state.batchSeq) return;
    state.batchRunning = false;
    runBtn.disabled = false; runBtn.textContent = '解析并查询';
    const recCount = rows.filter((r) => !!r.rec).length;
    csvBtn.disabled = recCount === 0;
    const errCount = rows.filter((r) => r.status === 'err' || r.status === 'noip').length;
    statusEl.textContent = '完成 ' + rows.length + ' 个 · 可用结果 ' + recCount + ' 个' + (errCount ? ' · 失败 / 无地址 ' + errCount + ' 个' : '');
  }
  function updateBatchProgress(root, statusEl, done, total) {
    if (statusEl) statusEl.textContent = '查询中 ' + done + ' / ' + total + '…';
  }
  function csvCell(v) {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function exportBatchCsv(root) {
    const rows = state.batchRows.filter((r) => r.rec || r.ip);
    if (!rows.length) return;
    const head = ['目标', '解析IP', '国家/地区', '省/州', '城市', 'ASN', '运营商', '组织', '网络类型', '纯净度', '风险信号', '数据源', '状态'];
    const lines = [head.map(csvCell).join(',')];
    rows.forEach((r) => {
      const rec = r.rec;
      let prof = null, risk = null;
      if (rec && !rec.private && !rec.lookupFailed) { prof = profileOf(rec); risk = riskOf(rec, prof); }
      lines.push([
        r.token, r.ip, rec ? rec.country : '', rec ? rec.region : '', rec ? rec.city : '',
        rec ? rec.asn : '', rec ? (rec.isp || rec.org) : '', rec ? rec.org : '',
        rec ? (rec.private ? (rec.reservedKind || '私有 / 保留') : (prof ? prof.zh : '未知')) : '',
        prof ? prof.score : '', risk ? risk.score : '', rec ? rec.source : '',
        r.status === 'ok' ? '成功' : (r.status === 'warn' ? (r.error || '部分可用') : r.error || r.status)
      ].map(csvCell).join(','));
    });
    ctxRef.download('box-ip-batch.csv', '\uFEFF' + lines.join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
    ctxRef.toast('已导出 ' + rows.length + ' 行 CSV');
  }
  function clearBatch(root) {
    state.batchSeq++; state.batchRunning = false;
    state.batchRows = [];
    const inp = root.querySelector('#ipwBatchInput'); if (inp) inp.value = '';
    const wrap = root.querySelector('#ipwBatchTableWrap'); if (wrap) wrap.hidden = true;
    const body = root.querySelector('#ipwBatchBody'); if (body) body.innerHTML = '';
    const csv = root.querySelector('#ipwBatchCsv'); if (csv) csv.disabled = true;
    const rb = root.querySelector('#ipwBatchRun'); if (rb) { rb.disabled = false; rb.textContent = '解析并查询'; }
    const st = root.querySelector('#ipwBatchStatus'); if (st) st.textContent = '最多 20 个 · 两路并发 · 逐个解析域名';
    renderBatchCount(root);
  }

  /* ---------- WebRTC ---------- */
  function renderRtcResult(root, cands, finished) {
    const box = root.querySelector('#ipwRtcResult');
    const status = root.querySelector('#ipwRtcStatus');
    box.hidden = false;
    if (!cands.length) {
      box.innerHTML = '<div class="ipw-rtc-row"><b>候选</b><span>没有收到任何 ICE 候选。可能是浏览器禁用 WebRTC、网络阻止了 STUN，或页面处于受限环境；这不等于一定安全。</span></div>';
      status.textContent = finished ? '完成 · 无候选' : '检测中…';
      return;
    }
    const mdns = [], priv = [], pubs = [], all = [];
    const seen = new Set();
    cands.forEach((raw) => {
      const p = parseCandidate(raw);
      all.push(raw);
      if (p.mdns) { mdns.push(p.raw); return; }
      const ip = normalizeIpText(p.ip);
      if (!ip) return;
      if (p.typ === 'host') {
        const cls = classifyAddress(ip);
        if (cls.queryable) pubs.push(ip); else priv.push(ip);
      } else pubs.push(ip);
    });
    const uniq = (arr) => Array.from(new Set(arr));
    const privU = uniq(priv), pubsU = uniq(pubs);
    const rows = [];
    if (privU.length) rows.push('<div class="ipw-rtc-row warn"><b>内网候选</b><span>发现内网 / 链路本地地址：<code>' + esc(privU.join(', ')) + '</code> — WebRTC host 候选正在暴露内网地址。</span></div>');
    else if (mdns.length) rows.push('<div class="ipw-rtc-row ok"><b>内网候选</b><span>未暴露内网 IP：浏览器使用 mDNS 混淆（<code>*.local</code>）隐藏了 host 地址。</span></div>');
    else rows.push('<div class="ipw-rtc-row"><b>内网候选</b><span>未收集到 host 类型候选。</span></div>');
    if (pubsU.length) rows.push('<div class="ipw-rtc-row ' + (privU.length ? 'warn' : '') + '"><b>公网反射</b><span>STUN / ICE 返回：<code>' + esc(pubsU.join(', ')) + '</code></span></div>');
    else rows.push('<div class="ipw-rtc-row"><b>公网反射</b><span>没有收到 srflx / relay 候选（STUN 不可达或被策略阻止）。</span></div>');
    const mine = myAddressSet();
    if (!pubsU.length) rows.push('<div class="ipw-rtc-row"><b>出口对比</b><span>没有公网候选，无法与当前出口比对。</span></div>');
    else if (!mine.size) rows.push('<div class="ipw-rtc-row"><b>出口对比</b><span>当前出口 IP 尚未读取成功，无法比对。</span></div>');
    else {
      const extra = pubsU.filter((ip) => !mine.has(ip));
      if (!extra.length) rows.push('<div class="ipw-rtc-row ok"><b>出口对比</b><span>WebRTC 公网候选与当前出口地址一致。</span></div>');
      else rows.push('<div class="ipw-rtc-row warn"><b>出口对比</b><span>发现与当前出口不一致的公网地址：<code>' + esc(extra.join(', ')) + '</code>。可能开启代理 / VPN、双栈出口，或 WebRTC 绕过了代理。</span></div>');
    }
    rows.push('<details class="ipw-rtc-raw"><summary>候选明细（' + all.length + ' 条）</summary><pre>' + esc(all.join('\n')) + '</pre></details>');
    box.innerHTML = rows.join('');
    status.textContent = finished ? ('完成 · ' + all.length + ' 条候选') : '检测中…';
  }
  async function runRtc(root) {
    const btn = root.querySelector('#ipwRtcRun');
    const box = root.querySelector('#ipwRtcResult');
    const status = root.querySelector('#ipwRtcStatus');
    if (state.rtcPc) { try { state.rtcPc.close(); } catch (e) {} state.rtcPc = null; }
    box.hidden = true; box.innerHTML = '';
    const RTC = window.RTCPeerConnection;
    if (!RTC) { status.textContent = '当前浏览器不支持 WebRTC'; return; }
    btn.disabled = true; status.textContent = '检测中 · 等待 STUN 候选…';
    const cands = [];
    let pc = null, finished = false, timer = 0, seq = 1;
    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      if (state.rtcPc === pc) state.rtcPc = null;
      try { if (pc) pc.close(); } catch (e) {}
      if (state.destroyed) return;
      btn.disabled = false;
      renderRtcResult(root, cands, true);
    };
    try {
      pc = new RTC({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] });
      state.rtcPc = pc;
      pc.onicecandidate = (e) => {
        if (finished) return;
        if (e && e.candidate && e.candidate.candidate) cands.push(e.candidate.candidate);
        else finish();
      };
      pc.createDataChannel('ipw-probe');
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      timer = window.setTimeout(finish, 6500);
    } catch (e) {
      status.textContent = '检测失败：浏览器拒绝了 WebRTC 探测';
      btn.disabled = false;
      try { if (pc) pc.close(); } catch (err) {}
      state.rtcPc = null;
    }
  }

  /* ---------- binding ---------- */
  let ctxRef = null;
  BT.ip = function (root, ctx) {
    ctxRef = ctx;
    state.seq = 0; state.meSeq = 0; state.mePromise = null; state.me = null; state.stack = null;
    state.current = null; state.currentHost = null; state.currentDns = null; state.domainIps = [];
    state.inputShown = ''; state.ptr = null; state.map = null; state.cache = new Map();
    state.stats = { queries: 0, ips: 0, v6: 0, ms: [] };
    state.batchRows = []; state.batchRunning = false; state.batchSeq = 0;
    state.rtcPc = null; state.destroyed = false; state.userActed = false;
    state.tech = null; state.ptr = null;
    loadRecent();
    root.innerHTML = template();

    const input = root.querySelector('#ipwInput');
    const form = root.querySelector('#ipwForm');
    const resultEl = root.querySelector('#ipwResult');

    root.addEventListener('error', (e) => {
      const t = e.target;
      if (t && t.classList && t.classList.contains('ipw-flag')) {
        const w = t.closest('.ipw-flag-wrap');
        if (w) w.classList.add('is-broken');
      }
    }, true);

    state.map = createMap(
      root.querySelector('#ipwMap'), root.querySelector('#ipwMapShell'), root.querySelector('#ipwMapTag'), root.querySelector('#ipwMapRead'),
      { onCopy: (text) => ctx.copy(text, '坐标已复制') }
    );

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      runQuery(root, input.value);
    });
    root.querySelector('#ipwLocateBtn').addEventListener('click', () => { showSelf(root, true); });
    root.querySelector('#ipwHistoryClear').addEventListener('click', () => {
      state.recent = []; saveRecent(); renderHistory(root); ctx.toast('已清空最近查询');
    });

    root.addEventListener('click', (e) => {
      const t = e.target;
      const copyEl = t.closest('[data-ipw-copy]');
      if (copyEl) { e.preventDefault(); ctx.copy(copyEl.dataset.ipwCopy, '已复制'); return; }
      const qEl = t.closest('[data-ipw-q]');
      if (qEl) { e.preventDefault(); input.value = qEl.dataset.ipwQ; runQuery(root, qEl.dataset.ipwQ); return; }
      const ipEl = t.closest('[data-ipw-ip]');
      if (ipEl) { e.preventDefault(); switchDomainIp(root, ipEl.dataset.ipwIp); return; }
      const asnEl = t.closest('[data-ipw-asn]');
      if (asnEl) { e.preventDefault(); loadAsn(root, asnEl.dataset.ipwAsn); return; }
      const jumpEl = t.closest('[data-ipw-batch-jump]');
      if (jumpEl) {
        const idx = Number(jumpEl.dataset.ipwBatchJump);
        const row = state.batchRows.find((r) => r.idx === idx);
        if (row) {
          const q = row.host || row.ip || row.token;
          input.value = q;
          runQuery(root, q).then(() => { try { resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) {} });
        }
        return;
      }
      if (t.closest('#ipwCopyIp')) {
        if (state.current) ctx.copy(state.current.ip, 'IP 已复制');
        else if (state.currentHost) ctx.copy(state.currentHost, '域名已复制');
        return;
      }
      if (t.closest('#ipwCopySummary')) {
        const s = buildSummary();
        if (s) ctx.copy(s, '摘要已复制'); else ctx.toast('还没有可复制的结果');
        return;
      }
      if (t.closest('#ipwCopyLink')) {
        const q = state.currentHost || (state.current && state.current.ip) || '';
        const url = location.origin + '/ip' + (q ? '?q=' + encodeURIComponent(q) : '');
        ctx.copy(url, '分享链接已复制');
        return;
      }
      if (t.closest('#ipwExportJson')) {
        const o = buildExport(); if (!o) return ctx.toast('还没有可导出的结果');
        ctx.copy(JSON.stringify(o, null, 2), 'JSON 已复制');
        return;
      }
      if (t.closest('#ipwDownloadJson')) {
        const o = buildExport(); if (!o) return ctx.toast('还没有可导出的结果');
        ctx.download('box-ip-' + ((o.ip || o.target || 'report').replace(/[^a-z0-9._-]+/gi, '_')) + '.json', JSON.stringify(o, null, 2), 'application/json;charset=utf-8');
        ctx.toast('JSON 已下载');
        return;
      }
      if (t.closest('#ipwExportMd')) {
        const md = buildMarkdown(); if (!md) return ctx.toast('还没有可导出的结果');
        ctx.copy(md, 'Markdown 已复制');
        return;
      }
    });

    // batch bindings
    const batchInput = root.querySelector('#ipwBatchInput');
    batchInput.addEventListener('input', () => renderBatchCount(root));
    root.querySelector('#ipwBatchRun').addEventListener('click', () => runBatch(root));
    root.querySelector('#ipwBatchCsv').addEventListener('click', () => exportBatchCsv(root));
    root.querySelector('#ipwBatchClear').addEventListener('click', () => clearBatch(root));
    root.querySelector('#ipwRtcRun').addEventListener('click', () => runRtc(root));

    state.clockTimer = window.setInterval(() => tickClocks(root), 1000);

    // initial load
    const qParam = (() => { try { return new URLSearchParams(location.search).get('q'); } catch (e) { return null; } })();
    const target = qParam ? normalizeTarget(qParam) : null;
    if (target && target.kind !== 'invalid' && target.kind !== 'empty') {
      loadMe(root);
      runQuery(root, qParam, { fromInit: true });
    } else {
      if (qParam) setError(root, 'URL 中的 <code>q</code> 参数不是有效的 IP 或域名，已改为显示当前出口。');
      showInitialSelf(root);
    }

    return function cleanup() {
      state.destroyed = true;
      state.seq++;
      state.meSeq++;
      state.batchSeq++;
      if (state.clockTimer) window.clearInterval(state.clockTimer);
      if (state.rtcPc) { try { state.rtcPc.close(); } catch (e) {} state.rtcPc = null; }
      if (state.map) { state.map.destroy(); state.map = null; }
    };
  };

  BT.ipWorkbench = true;
})();