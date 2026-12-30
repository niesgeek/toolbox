/* 纯函数层：域名归一、RDAP 日期解析、vCard 提取、状态码归一。
 * 单独拆出来是为了能在 Node 里离线回归（tools/smoke.mjs），不依赖 DOM。
 * 挂到 window.DFSK_LIB，app.js 直接取用。 */
(function (root) {
  'use strict';

  /* 后缀识别：多数域名取最后一节就够，但 co.lu、wz.org 这类是注册局在 .lu/.org 下面
     另开的二级命名空间，只看最后一节会把端点指错。表来自 window.RDAP_SUFFIX（有 RDAP 的）
     与 window.WHOIS_SUFFIX（只有 whois 的，比如 pp.ua），
     按「标签数多的优先、同长再按字面长的优先」做最长匹配。 */
  let suffixList = null;
  let suffixSrc = null;
  function suffixTable() {
    const a = root && root.RDAP_SUFFIX;
    const b = root && root.WHOIS_SUFFIX;
    if (!a && !b) return null;
    if (suffixSrc && suffixSrc.a === a && suffixSrc.b === b) return suffixList;
    suffixSrc = { a: a, b: b };
    const keys = {};
    [a, b].forEach(function (t) {
      if (!t) return;
      Object.keys(t).forEach(function (k) { if (k.indexOf('.') > -1) keys[k] = 1; });
    });
    suffixList = Object.keys(keys).sort(function (x, y) {
      const d = y.split('.').length - x.split('.').length;
      return d || (y.length - x.length);
    });
    return suffixList;
  }

  function suffixOf(domain, labels) {
    const list = suffixTable();
    if (list) {
      for (let i = 0; i < list.length; i++) {
        const suf = list[i];
        if (domain.length > suf.length + 1 && domain.slice(-(suf.length + 1)) === '.' + suf) return suf;
      }
    }
    const arr = labels || domain.split('.');
    return arr[arr.length - 1];
  }

  /* 域名归一：去协议/路径/端口、转小写、中文域名转 punycode */
  function normalize(raw) {
    let s = String(raw == null ? '' : raw).trim().toLowerCase();
    if (!s) return { error: 'empty' };
    if (s.indexOf('://') > -1) {
      try { s = new URL(s).hostname; } catch (e) { return { error: 'bad' }; }
    }
    s = s.replace(/^\.+|\.+$/g, '').replace(/\/.*$/, '');
    if (!s) return { error: 'bad' };
    if (/\s/.test(s) || s.indexOf('@') > -1) return { error: 'bad' };
    // IPv6 要在 URL 解析之前挡掉：new URL('https://::1') 只会抛出一个没头没尾的 TypeError
    const colons = (s.match(/:/g) || []).length;
    if (colons >= 2 || s.charAt(0) === '[') return { error: 'ip' };
    try {
      // 中文域名 / 大写 / 末尾点 统一交给 URL 处理成 punycode
      s = new URL('https://' + s).hostname;
    } catch (e) {
      return { error: 'bad' };
    }
    s = s.replace(/\.$/, '');
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(s)) return { error: 'ip' };
    if (s.indexOf(':') > -1) return { error: 'ip' };
    const labels = s.split('.');
    if (labels.length < 2) return { error: 'short' };
    for (const l of labels) {
      if (!l || l.length > 63) return { error: 'bad' };
    }
    return { domain: s, tld: suffixOf(s, labels) };
  }

  /* RDAP 的 eventDate 有两种写法：ISO 8601，以及 Verisign 那套 MM/DD/YYYY HH:mm:ss */
  function parseDate(s) {
    if (!s) return null;
    if (s instanceof Date) return isNaN(s.getTime()) ? null : s;
    const str = String(s).trim();
    const us = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (us) {
      return new Date(Date.UTC(+us[3], +us[1] - 1, +us[2], +(us[4] || 0), +(us[5] || 0), +(us[6] || 0)));
    }
    const d = new Date(str);
    return isNaN(d.getTime()) ? null : d;
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  function fmtDate(d) {
    if (!d) return '—';
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }

  function fmtDateTime(d) {
    if (!d) return '—';
    return fmtDate(d) + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ' UTC';
  }

  /* 相对时间：zh 用「3 年前」，en 用「3 yr ago」 */
  function humanSpan(ms, future, lang) {
    const DAY = 86400000;
    const zh = lang !== 'en';
    const abs = Math.abs(ms);
    if (abs < DAY) return zh ? '刚刚' : 'just now';

    const days = Math.round(abs / DAY);
    let txt;
    if (days < 31) txt = days + (zh ? ' 天' : (days === 1 ? ' day' : ' days'));
    else if (days < 365) txt = Math.round(days / 30) + (zh ? ' 个月' : ' mo');
    else {
      let y = Math.floor(days / 365);
      let m = Math.round((days - y * 365) / 30);
      if (m >= 12) { y += 1; m = 0; }   // 699 天不能写成「1 年 12 个月」
      txt = y + (zh ? ' 年' : ' yr') + (m ? (zh ? ' ' + m + ' 个月' : ' ' + m + ' mo') : '');
    }
    return zh ? txt + (future ? '后' : '前') : txt + (future ? ' from now' : ' ago');
  }

  function eventMap(doc) {
    const m = {};
    (doc && doc.events || []).forEach(function (e) {
      if (!e || !e.eventAction) return;
      m[String(e.eventAction).toLowerCase()] = parseDate(e.eventDate);
    });
    return m;
  }

  /* vcardArray = ["vcard", [["fn", {}, "text", "Name"], ["email", {}, "text", "a@b"], …]] */
  function vcard(entity) {
    const out = {};
    const arr = entity && entity.vcardArray && entity.vcardArray[1];
    if (!Array.isArray(arr)) return out;
    arr.forEach(function (row) {
      if (!Array.isArray(row) || row.length < 4) return;
      const name = String(row[0] || '').toLowerCase();
      const val = row[3];
      if (name === 'fn' && val) out.fn = String(val).trim();
      else if (name === 'email' && val && !out.email) out.email = String(val).trim();
      else if (name === 'tel' && val) {
        const v = String(val).replace(/^tel:/i, '').trim();
        if (v && !out.tel) out.tel = v;
      } else if (name === 'adr' && Array.isArray(val)) {
        const parts = val.slice(1).filter(Boolean).map(String);
        if (parts.length && !out.adr) out.adr = parts.join(', ');
      } else if (name === 'url' && val && !out.url) out.url = String(val).trim();
    });
    return out;
  }

  function entitiesByRole(doc) {
    const out = {};
    (doc && doc.entities || []).forEach(function (ent) {
      if (!ent) return;
      const v = vcard(ent);
      const roles = Array.isArray(ent.roles) ? ent.roles : [];
      roles.forEach(function (r) {
        const key = String(r).toLowerCase();
        if (!out[key]) out[key] = Object.assign({ handle: ent.handle, roles: roles }, v);
      });
    });
    return out;
  }

  /* status 可能是字符串数组，也可能是 {description, state} 对象数组 */
  function statusList(doc) {
    const raw = doc && (Array.isArray(doc.status) ? doc.status : (doc.status ? [doc.status] : []));
    return (raw || []).map(function (s) {
      if (typeof s === 'string') return s.trim();
      if (s && typeof s === 'object') return String(s.description || s.state || '').trim();
      return '';
    }).filter(Boolean);
  }

  function tldOf(doc, fallback) {
    const name = String((doc && (doc.ldhName || doc.unicodeName)) || '');
    if (name.indexOf('.') > -1) return name.split('.').pop();
    return fallback || '';
  }

  /* ── WHOIS 文本（43 端口）────────────────────────────────────────
   * 各注册局的格式都不一样，但都能收敛成「键: 值」的行。
   * 这里按别名表取值，取不到的字段留空，前端显示「—」，绝不编。 */

  const WHOIS_ALIAS = {
    registrar: ['registrar', 'sponsoring registrar', 'registrar name', 'registrar-company',
      '注册商', '注册服务机构', '注册者机构'],
    registrarUrl: ['registrar url', 'registrar website', 'registrar home page', '注册商网址'],
    created: ['creation date', 'created', 'created on', 'creation time', 'registration date',
      'registered on', 'registration time', 'domain registration date', 'domain create date',
      '注册时间', '注册日期', '注册日期时间', '创建时间'],
    expires: ['registry expiry date', 'expiry date', 'expiration date', 'expiration time',
      'expires', 'expiry', 'expire date', 'registrar registration expiration date',
      'domain expiration date', '到期时间', '到期日期', '域名到期时间', '过期时间'],
    changed: ['updated date', 'last updated', 'last updated on', 'last modified', 'last modified on', 'modified',
      'changed', 'last changed', 'change date', 'update date', 'last update',
      '最后更新时间', '更新时间', '更新日期', '修改时间', '变更时间'],
    status: ['domain status', 'status', 'state', 'domain state', '域名状态', '状态'],
    ns: ['name server', 'name servers', 'nameserver', 'nameservers', 'nserver', 'dns server',
      '域名服务器', 'dns服务器', '名称服务器'],
    dnssec: ['dnssec'],
    handle: ['domain id', 'roid', 'domain handle', '域名 id', '域名标识']
  };

  const KEY_OF = {};
  Object.keys(WHOIS_ALIAS).forEach(function (field) {
    WHOIS_ALIAS[field].forEach(function (k) { KEY_OF[k] = field; });
  });

  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

  function whoisDate(v) {
    if (!v) return null;
    let s = String(v).trim();
    s = s.replace(/(\d{4})年(\d{1,2})月(\d{1,2})日/, '$1-$2-$3')
      .replace(/(\d{4})\.(\d{1,2})\.(\d{1,2})/, '$1-$2-$3')
      .replace(/(\d{4})\/(\d{1,2})\/(\d{1,2})/, '$1-$2-$3')
      .replace(/\s*\(.*?\)\s*$/, '')
      .replace(/\s+(UTC|GMT|CET|JST|KST)\s*$/i, '');
    // pp.ua（whois.pp.ua）这类写的是 "24-Jul-2027 14:01:14"，不是 ISO 也不是 MM/DD/YYYY。
    // 直接丢给 new Date() 会按本地时区解释，跨时区能把日期挪一天，所以先派生标准化。
    s = s.replace(/^(\d{1,2})\s*[- ]\s*([A-Za-z]{3})[a-z]*\s*[- ]\s*(\d{4})/,
      function (m, d, mon, y) {
        const mm = MONTHS[String(mon).toLowerCase()];
        return mm ? y + '-' + ('0' + mm).slice(-2) + '-' + ('0' + d).slice(-2) : m;
      });
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (iso) {
      return new Date(Date.UTC(+iso[1], +iso[2] - 1, +iso[3],
        +(iso[4] || 0), +(iso[5] || 0), +(iso[6] || 0)));
    }
    const d = parseDate(s);
    return d;
  }

  function cleanStatus(v) {
    let s = String(v || '').trim();
    s = s.replace(/\s+(https?:\/\/\S+|\S+epp#\S+)$/i, '').trim();
    // DENIC 之类会写一行「Status: connect」，那是连接状态，不是 EPP 域名状态码 ——
    // 混进状态卡会让每条 .de 域名都凭空多出一行无法解释的「connect」。
    if (/^(connect|connection|ok to query|query ok)$/i.test(s)) return '';
    return s;
  }

  function hostnameToken(v) {
    const parts = String(v || '').trim().split(/[\s,;]+/);
    for (const p of parts) {
      if (/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i.test(p)) return p.toLowerCase();
    }
    return '';
  }

  const NOT_FOUND_RE = /(no match|no entries found|no such domain|domain not found|not registered|no data found|no object found|not been registered|no record found|queried domain name is not|未注册|没有找到|查询的域名不存在|域名不存在)/i;

  function parseWhois(text) {
    const raw = String(text == null ? '' : text);
    const fields = {
      registrar: '', registrarUrl: '', created: null, expires: null, changed: null,
      handle: '', statuses: [], ns: [], dnssec: null, counts: {}
    };
    const seen = {};
    const lines = raw.split(/\r?\n/);
    let matched = 0;

    lines.forEach(function (line) {
      const s = line.trim();
      if (!s) return;
      if (/^(%|#|>>>|<-)/.test(s)) return;               // 注释 / 免责声明
      const m = s.match(/^([^:：]{1,48})[:：]\s*(.+)$/);
      if (!m) return;
      const key = m[1].toLowerCase().replace(/\s+/g, ' ').replace(/\s*\*\s*$/, '').trim();
      const val = m[2].trim();
      const field = KEY_OF[key];
      if (!field) return;
      matched++;
      if (field === 'registrar' && !fields.registrar) fields.registrar = val;
      else if (field === 'registrarUrl' && !fields.registrarUrl) fields.registrarUrl = val;
      else if (field === 'created' && !fields.created) fields.created = whoisDate(val);
      else if (field === 'expires' && !fields.expires) fields.expires = whoisDate(val);
      else if (field === 'changed' && !fields.changed) fields.changed = whoisDate(val);
      else if (field === 'handle' && !fields.handle) fields.handle = val;
      else if (field === 'status') {
        const c = cleanStatus(val);
        if (c && fields.statuses.indexOf(c) === -1) fields.statuses.push(c);
      } else if (field === 'ns') {
        const h = hostnameToken(val);
        if (h && fields.ns.indexOf(h) === -1) fields.ns.push(h);
      } else if (field === 'dnssec') {
        const low = val.toLowerCase();
        if (/unsigned|no |none|false|disabled|未签名/.test(low)) fields.dnssec = false;
        else if (/signed|yes|true|已签名/.test(low)) fields.dnssec = true;
      }
    });

    return {
      raw: raw,
      fields: fields,
      matched: matched,
      notFound: NOT_FOUND_RE.test(raw) && matched < 2,
      empty: raw.trim().length === 0
    };
  }

  /* 状态码释义查表：whois 写 clientTransferProhibited，RDAP 写
     client transfer prohibited，两边都要能对上同一句解释 */
  function statusKey(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  /* 第三方平台自己切的命名空间（DNSHE 的 cc.cd / us.ci / de5.net …）：
     注册局只登记到父域那层，三级名任何 whois/RDAP 都查不到，命中时要单独提示。 */
  let tpList = null;
  let tpSrc = null;
  function thirdPartyOf(domain) {
    const t = root && root.THIRD_PARTY;
    if (!t) return null;
    if (tpSrc !== t || !tpList) {
      tpSrc = t;
      tpList = Object.keys(t).sort(function (x, y) {
        const d = y.split('.').length - x.split('.').length;
        return d || (y.length - x.length);
      });
    }
    const s = String(domain || '').toLowerCase();
    for (const suf of tpList) {
      if (s.length > suf.length + 1 && s.endsWith('.' + suf)) return { suffix: suf, info: t[suf] };
    }
    return null;
  }

  /* 平台自己切命名空间、又开放查询接口的（FurryBox 的 owo.name / site.tv / xwx.me）：
     这类能拿到平台权威记录，命中时走平台 API，而不是注册局。 */
  let pfList = null;
  let pfSrc = null;
  function platformOf(domain) {
    const t = root && root.PLATFORM_WHOIS;
    if (!t) return null;
    if (pfSrc !== t || !pfList) {
      pfSrc = t;
      pfList = Object.keys(t).sort(function (x, y) {
        const d = y.split('.').length - x.split('.').length;
        return d || (y.length - x.length);
      });
    }
    const s = String(domain || '').toLowerCase();
    for (const suf of pfList) {
      if (s.length > suf.length + 1 && s.endsWith('.' + suf)) return { suffix: suf, info: t[suf] };
    }
    return null;
  }

  /* SEUS 的 BYOS 后缀是用户自带域名接入的，随时会变，所以清单从 /api/platforms 现拉，
     拉到后放进 window.SEUS_SUFFIXES，这里只做最长匹配。清单为空就返回 null（不猜）。 */
  let seusList = null;
  function setSeusSuffixes(list) {
    seusList = Array.isArray(list) ? list.map(function (x) { return String(x || '').toLowerCase(); })
      .filter(function (x) { return x.indexOf('.') > 0; })
      .sort(function (a, b) { return (b.split('.').length - a.split('.').length) || (b.length - a.length); }) : [];
    root.SEUS_SUFFIXES = seusList;
  }
  function seusSuffixOf(domain) {
    const list = seusList || root.SEUS_SUFFIXES || [];
    const s = String(domain || '').toLowerCase();
    for (const suf of list) {
      if (s.length > suf.length + 1 && s.endsWith('.' + suf)) return suf;
    }
    return null;
  }

  /* 平台记录 → whois 文本（与 Worker 侧 platformText 同一格式，浏览器兜底直连时用）。 */
  function platformText(domain, r, info) {
    const d = (r && r.domain) || {};
    const lines = [
      '% ' + info.name + ' 平台自有记录（经平台 API 取得，非注册局 whois 原文）',
      '% 只覆盖在 ' + info.name + ' 注册的名字；注册局不登记这一层。',
      'Domain Name:' + (d.fqdn || domain)
    ];
    if (d.state) lines.push('Domain Status:' + d.state);
    if (d.created_at) lines.push('Created On:' + d.created_at);
    if (d.expires_at) lines.push('Expiration Date:' + d.expires_at);
    else if (d.is_permanent) lines.push('Expiration Date:none (permanent)');
    lines.push('Registrar:' + info.name);
    lines.push('Registrar URL:' + info.url);
    if (typeof d.record_count === 'number') lines.push('DNS Records:' + d.record_count);
    (r && r.nameservers ? r.nameservers : []).forEach(function (ns) { lines.push('Name Server:' + ns); });
    return lines.join('\n') + '\n';
  }

  /* 域名健康度评分：纯前端计算，满分 100。
   * 五个维度：状态码(40) / DNSSEC(20) / 到期剩余(25) / NS 数量(10) / 注册商(5)。
   * 缺字段不扣分（注册局不提供 ≠ 不健康），但危险状态（hold/inactive/赎回）直接拉低。
   * 返回 { score, level: 'good'|'warn'|'bad', tips: [{key, ...}] }，tips 供渲染层查文案。 */
  function healthScore(doc) {
    const DAY = 86400000;
    let score = 100;
    const tips = [];

    // ── 状态码（40 分） ──
    const statuses = statusList(doc);
    const sKeys = statuses.map(function (s) { return statusKey(s); });
    const dangerous = sKeys.some(function (k) {
      return /hold|inactive|redemption|pendingdelete|reserved/.test(k);
    });
    const active = sKeys.some(function (k) { return k === 'active' || k === 'ok'; });
    if (dangerous) {
      score -= 40;
      tips.push({ key: 'statusDanger', statuses: statuses.filter(function (s) {
        return /hold|inactive|redemption|pending delete|reserved/i.test(s);
      }) });
    } else if (active) {
      // active/ok 满分
    }
    // 只有 prohibited 锁或无状态码：不扣分也不出 tip（锁是正常保护，不是问题）

    // ── DNSSEC（20 分） ──
    const sd = doc && doc.secureDNS;
    if (sd && typeof sd.delegationSigned === 'boolean') {
      if (!sd.delegationSigned) {
        score -= 10;
        tips.push({ key: 'dnssecOff' });
      }
    }

    // ── 到期剩余（25 分） ──
    const ev = eventMap(doc);
    const expires = ev['expiration'] || null;
    if (expires) {
      const left = Math.ceil((expires - Date.now()) / DAY);
      if (left < 0) {
        score -= 25;
        tips.push({ key: 'expired' });
      } else if (left < 30) {
        score -= 20;
        tips.push({ key: 'dueSoon', days: left });
      } else if (left < 90) {
        score -= 10;
        tips.push({ key: 'dueQuarter', days: left });
      } else if (left < 365) {
        score -= 3;
      }
    }

    // ── NS 数量（10 分）── 字段未提供（undefined）不扣分，提供了但为空才扣 ──
    if (doc.nameservers !== undefined) {
      const nsCount = (doc.nameservers || []).filter(function (n) {
        return n && (n.ldhName || n.unicodeName);
      }).length;
      if (nsCount === 0) {
        score -= 10;
        tips.push({ key: 'noNs' });
      } else if (nsCount === 1) {
        score -= 4;
        tips.push({ key: 'oneNs' });
      }
    }

    // ── 注册商（5 分）── 字段未提供不扣分 ──
    if (doc.entities !== undefined) {
      const ents = entitiesByRole(doc);
      if (!ents.registrar || !ents.registrar.fn) {
        score -= 5;
        tips.push({ key: 'noRegistrar' });
      }
    }

    score = Math.max(0, Math.min(100, Math.round(score)));
    const level = score >= 80 ? 'good' : score >= 50 ? 'warn' : 'bad';
    return { score: score, level: level, tips: tips };
  }

  root.DFSK_LIB = {
    normalize: normalize,
    suffixOf: suffixOf,
    thirdPartyOf: thirdPartyOf,
    platformOf: platformOf,
    setSeusSuffixes: setSeusSuffixes,
    seusSuffixOf: seusSuffixOf,
    platformText: platformText,
    parseDate: parseDate,
    fmtDate: fmtDate,
    fmtDateTime: fmtDateTime,
    humanSpan: humanSpan,
    eventMap: eventMap,
    vcard: vcard,
    entitiesByRole: entitiesByRole,
    statusList: statusList,
    tldOf: tldOf,
    parseWhois: parseWhois,
    statusKey: statusKey,
    healthScore: healthScore
  };
})(typeof window !== 'undefined' ? window : globalThis);
