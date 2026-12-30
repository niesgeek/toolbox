/* cfi.ccwu.cc — domain lookup data layer
 * Ported from domain.fs.kg (assets/api.js), namespaced under /api/domain/*.
 * Exposes window.BTD_API; rendering lives in domain-page.js.
 */
(function (root) {
  'use strict';

  const LIB = root.DFSK_LIB;
  const TLD_RDAP = root.RDAP_TLD || {};
  const TLD_EXTRA = root.RDAP_EXTRA || {};
  const SUFFIX_RDAP = root.RDAP_SUFFIX || {};
  const SUFFIX_WHOIS = root.WHOIS_SUFFIX || {};
  const WHOIS_TLD = root.RDAP_WHOIS || {};
  const KNOWN_TLDS = root.RDAP_KNOWN || [];

  function endpointFor(tld) { return SUFFIX_RDAP[tld] || TLD_RDAP[tld] || TLD_EXTRA[tld] || null; }

  /* ── RDAP: browser direct first, Worker proxy as fallback ── */

  async function fetchDirect(endpoint, domain) {
    const url = endpoint.replace(/\/+$/, '') + '/domain/' + encodeURIComponent(domain);
    const t0 = performance.now();
    const res = await fetch(url, {
      headers: { accept: 'application/rdap+json' },
      signal: AbortSignal.timeout ? AbortSignal.timeout(9000) : undefined
    });
    const elapsed = Math.round(performance.now() - t0);
    const text = await res.text();
    return { res, text, elapsed, via: 'direct', url };
  }

  async function fetchProxy(domain) {
    const t0 = performance.now();
    const res = await fetch('/api/domain/rdap?domain=' + encodeURIComponent(domain), {
      headers: { accept: 'application/rdap+json' },
      cache: 'no-store'
    });
    const text = await res.text();
    return { res, text, elapsed: Math.round(performance.now() - t0), via: 'proxy', url: '/api/domain/rdap' };
  }

  /* ── whois: raw TCP/43 can only be reached through the Worker proxy ── */

  async function fetchWhois(domain, extra) {
    const t0 = performance.now();
    const res = await fetch('/api/domain/whois?domain=' + encodeURIComponent(domain) + (extra || ''), {
      headers: { accept: 'application/json' }, cache: 'no-store'
    });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch (e) { data = null; }
    return { res, text, data, elapsed: Math.round(performance.now() - t0), via: 'proxy' };
  }

  /* ── platform namespaces (FurryBox fixed table / SEUS dynamic directory) ── */

  const SEUS_INFO = { name: 'SEUS', url: 'https://s.eus/zh/domains/register', server: 's.eus' };
  let seusLoading = null;

  function loadSeusPlatforms() {
    if (seusLoading) return seusLoading;
    seusLoading = fetch('/api/domain/platforms', { headers: { accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok && Array.isArray(j.seus)) LIB.setSeusSuffixes(j.seus);
        return j;
      })
      .catch(function () { LIB.setSeusSuffixes([]); return null; });
    return seusLoading;
  }

  function seusOf(domain) { return LIB.seusSuffixOf ? LIB.seusSuffixOf(domain) : null; }

  /* Platform direct fallback when the shared Cloudflare egress IP is rate-limited. */
  async function fetchPlatformDirect(domain, suffix) {
    const api = root.PLATFORM_WHOIS_API;
    if (!api || !api.api) return null;
    const t0 = performance.now();
    let res;
    try {
      res = await fetch(api.api, {
        method: 'POST',
        headers: { apikey: api.key, 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'lookup', q: domain }),
        signal: AbortSignal.timeout(15000)
      });
    } catch (e) { return null; }
    let j = null;
    try { j = await res.json(); } catch (e) { return null; }
    if (!j || j.ok !== true || !j.result) return null;
    const info = { name: 'FurryBox', url: 'https://www.furry.box/whois/' };
    const elapsed = Math.round(performance.now() - t0);
    if (!j.result.found) {
      return {
        res, text: JSON.stringify(j), via: 'direct', elapsed,
        data: {
          ok: false, code: 'PLATFORM_NOT_FOUND', provider: info.name, providerUrl: info.url,
          suffix: suffix, reason: j.result.reason || 'NOT_REGISTERED', dns: null
        }
      };
    }
    return {
      res, text: JSON.stringify(j), via: 'direct', elapsed,
      data: {
        ok: true, kind: 'platform', provider: info.name, providerUrl: info.url,
        server: 'whois.furry.box', suffix: suffix,
        elapsed: elapsed, raw: LIB.platformText(domain, j.result, info), data: j.result
      }
    };
  }

  /* ── reference prices (via Worker proxy to nazhumi) ── */

  async function fetchPrice(tld) {
    const res = await fetch('/api/domain/price?tld=' + encodeURIComponent(tld), {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout ? AbortSignal.timeout(9000) : undefined
    });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch (e) { data = null; }
    return { res, data };
  }

  /* ── pure helpers ── */

  function docFromWhois(name, wf, server) {
    const f = wf.fields;
    const events = [];
    if (f.created) events.push({ eventAction: 'registration', eventDate: f.created.toISOString() });
    if (f.changed) events.push({ eventAction: 'last changed', eventDate: f.changed.toISOString() });
    if (f.expires) events.push({ eventAction: 'expiration', eventDate: f.expires.toISOString() });

    const doc = {
      ldhName: name,
      events: events,
      status: f.statuses.slice(),
      nameservers: f.ns.map(function (h) { return { ldhName: h }; }),
      port43: server,
      handle: f.handle || null
    };
    if (f.dnssec !== null) doc.secureDNS = { delegationSigned: f.dnssec };
    if (f.registrar) {
      const vc = [['fn', {}, 'text', f.registrar]];
      if (f.registrarUrl) vc.push(['url', {}, 'text', f.registrarUrl]);
      doc.entities = [{ roles: ['registrar'], vcardArray: ['vcard', vc] }];
    }
    return doc;
  }

  function looksLikeRDAP(text) {
    const t = String(text || '').trim();
    return t.charAt(0) === '{' && (t.indexOf('"ldhName"') > -1 || t.indexOf('"objectClassName"') > -1 || t.indexOf('"errorCode"') > -1);
  }

  root.BTD_API = {
    endpointFor: endpointFor,
    fetchDirect: fetchDirect,
    fetchProxy: fetchProxy,
    fetchWhois: fetchWhois,
    fetchPrice: fetchPrice,
    fetchPlatformDirect: fetchPlatformDirect,
    loadSeusPlatforms: loadSeusPlatforms,
    seusOf: seusOf,
    SEUS_INFO: SEUS_INFO,
    docFromWhois: docFromWhois,
    looksLikeRDAP: looksLikeRDAP,
    TLD_RDAP: TLD_RDAP, TLD_EXTRA: TLD_EXTRA,
    SUFFIX_RDAP: SUFFIX_RDAP, SUFFIX_WHOIS: SUFFIX_WHOIS,
    WHOIS_TLD: WHOIS_TLD, KNOWN_TLDS: KNOWN_TLDS
  };
})(typeof window !== 'undefined' ? window : globalThis);