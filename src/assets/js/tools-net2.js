/* Net Box (batch 2): ipv6 / hdr / rdap / ipv4 / subnet / cidrmerge /
   dnslookup / ptr / randomip / transfer / range2cidr / harview / hdrcmp.
   Own implementation; network tools call public DoH / RDAP endpoints. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};
  const R = (slug, fn) => { window.BOX_TOOLS[slug] = fn; };

  /* ---------- shared IP helpers ---------- */
  function parseIPv4(s) {
    s = String(s || '').trim();
    const m = s.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (!m) return null;
    const p = m.slice(1).map(Number);
    if (p.some((n) => n > 255 || (String(n).length > 1 && false))) return null;
    // reject leading zeros ambiguity like 010.0.0.1
    if (m.slice(1).some((x) => x.length > 1 && x[0] === '0')) return null;
    return p;
  }
  const v4ToInt = (p) => ((p[0] * 256 + p[1]) * 256 + p[2]) * 256 + p[3];
  const intToV4 = (n) => [Math.floor(n / 16777216) % 256, Math.floor(n / 65536) % 256,
    Math.floor(n / 256) % 256, n % 256].join('.');
  function parseCIDR(s) {
    const m = String(s || '').trim().match(/^(.+?)\/(\d{1,2})$/);
    if (!m) return null;
    const ip = parseIPv4(m[1]); const bits = Number(m[2]);
    if (!ip || bits > 32) return null;
    const size = Math.pow(2, 32 - bits);
    const base = Math.floor(v4ToInt(ip) / size) * size;
    return { bits, size, base, end: base + size - 1, input: intToV4(v4ToInt(ip)) };
  }
  function rangeToCIDRs(start, end) {
    const out = [];
    let cur = start;
    while (cur <= end) {
      let maxSize = cur === 0 ? 4294967296 : (cur & -cur) >>> 0;
      if (maxSize === 0) maxSize = 4294967296;
      while (cur + maxSize - 1 > end) maxSize /= 2;
      const bits = 32 - Math.log2(maxSize);
      out.push(intToV4(cur) + '/' + bits);
      cur += maxSize;
    }
    return out;
  }
  function parseIPv6(s) {
    s = String(s || '').trim().toLowerCase();
    if (!s || s.indexOf(':') < 0) return null;
    if (s.indexOf('%') >= 0) s = s.split('%')[0]; // strip zone id
    // embedded IPv4 tail
    if (s.indexOf('.') >= 0) {
      const idx = s.lastIndexOf(':');
      const v4 = parseIPv4(s.slice(idx + 1));
      if (!v4) return null;
      const hi = ((v4[0] << 8) | v4[1]).toString(16);
      const lo = ((v4[2] << 8) | v4[3]).toString(16);
      s = s.slice(0, idx + 1) + hi + ':' + lo;
    }
    const halves = s.split('::');
    if (halves.length > 2) return null;
    const parsePart = (part) => {
      if (part === '') return [];
      const gs = part.split(':');
      const out = [];
      for (const g of gs) {
        if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
        out.push(parseInt(g, 16));
      }
      return out;
    };
    let groups;
    if (halves.length === 2) {
      const left = parsePart(halves[0]); const right = parsePart(halves[1]);
      if (!left || !right || left.length + right.length > 7) return null;
      groups = left.concat(new Array(8 - left.length - right.length).fill(0), right);
    } else {
      groups = parsePart(s);
      if (!groups || groups.length !== 8) return null;
    }
    return groups;
  }
  function compressIPv6(g) {
    // RFC 5952: longest run of >=2 zero groups -> ::
    let bestStart = -1, bestLen = 0, curStart = -1, curLen = 0;
    for (let i = 0; i < 8; i++) {
      if (g[i] === 0) { if (curStart < 0) { curStart = i; curLen = 1; } else curLen++; }
      else { curStart = -1; curLen = 0; }
      if (curLen > bestLen) { bestLen = curLen; bestStart = curStart; }
    }
    const hex = g.map((n) => n.toString(16));
    if (bestLen < 2) return hex.join(':');
    const left = hex.slice(0, bestStart).join(':');
    const right = hex.slice(bestStart + bestLen).join(':');
    return left + '::' + right;
  }
  const expandIPv6 = (g) => g.map((n) => n.toString(16).padStart(4, '0')).join(':');
  function ipv6Type(g) {
    const allZero = g.every((n) => n === 0);
    if (allZero) return '未指定地址（::）';
    if (g.slice(0, 7).every((n) => n === 0) && g[7] === 1) return '回环地址（::1）';
    if (g[0] >= 0xff00) return '组播地址（ff00::/8）';
    if ((g[0] & 0xffc0) === 0xfe80) return '链路本地地址（fe80::/10）';
    if ((g[0] & 0xfe00) === 0xfc00) return '唯一本地地址 ULA（fc00::/7）';
    if (g[0] === 0x2001 && g[1] === 0x0db8) return '文档示例地址（2001:db8::/32）';
    if (g.slice(0, 5).every((n) => n === 0) && g[5] === 0xffff)
      return 'IPv4 映射地址（::ffff:0:0/96）→ ' + intToV4(g[6] * 65536 + g[7]);
    if ((g[0] & 0xe000) === 0x2000) return '全球单播地址（2000::/3）';
    return '保留 / 特殊用途地址';
  }
  function ipv4Class(p) {
    const [a, b] = p;
    const cls = a < 128 ? 'A 类' : a < 192 ? 'B 类' : a < 224 ? 'C 类' : a < 240 ? 'D 类（组播）' : 'E 类（保留）';
    let scope = '公网地址';
    if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) scope = '私有地址（RFC 1918）';
    else if (a === 127) scope = '回环地址（127.0.0.0/8）';
    else if (a === 169 && b === 254) scope = '链路本地（169.254.0.0/16）';
    else if (a === 100 && b >= 64 && b <= 127) scope = '运营商级 NAT / CGNAT（100.64.0.0/10）';
    else if (a === 192 && b === 0 && p[2] === 2 || a === 198 && b === 51 && p[2] === 100 || a === 203 && b === 0 && p[2] === 113) scope = '文档示例地址（TEST-NET）';
    else if (a === 198 && (b === 18 || b === 19)) scope = '基准测试保留（198.18.0.0/15）';
    else if (a === 0) scope = '本网络 / 未指定（0.0.0.0/8）';
    else if (a >= 224 && a < 240) scope = '组播地址（224.0.0.0/4）';
    else if (a >= 240) scope = '保留地址（240.0.0.0/4）';
    return { cls, scope };
  }
  function randBytes(n) {
    const buf = new Uint8Array(n);
    crypto.getRandomValues(buf);
    return buf;
  }
  function table(T, heads, rows) {
    const thead = T.h('thead', {}, T.h('tr', {}, heads.map((x) => T.h('th', { text: x }))));
    const tbody = T.h('tbody');
    rows.forEach((r) => tbody.appendChild(T.h('tr', {},
      r.map((c) => T.h('td', {}, (c && typeof c === 'object') ? c : String(c == null ? '' : c))))));
    const t = T.h('table', { class: 'kv' }, [thead, tbody]);
    return t;
  }
  async function dohQuery(name, type) {
    const providers = [
      'https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(name) + '&type=' + type,
      'https://dns.google/resolve?name=' + encodeURIComponent(name) + '&type=' + type,
      'https://dns.alidns.com/resolve?name=' + encodeURIComponent(name) + '&type=' + type,
    ];
    let lastErr = null;
    for (const url of providers) {
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 8000);
        const res = await fetch(url, { headers: { accept: 'application/dns-json' }, signal: ctl.signal });
        clearTimeout(timer);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return await res.json();
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('DoH 查询失败');
  }
  const DNS_TYPES = { 1: 'A', 2: 'NS', 5: 'CNAME', 6: 'SOA', 12: 'PTR', 15: 'MX', 16: 'TXT', 28: 'AAAA', 33: 'SRV', 257: 'CAA' };

  /* ================= ipv6 ================= */
  R('ipv6', function (root, T) {
    const inp = T.input('text', '例如 2001:0db8:0000:0000:0000:ff00:0042:8329', '2001:0db8:0000:0000:0000:ff00:0042:8329');
    const err = T.errorBox(); const out = T.h('div', { class: 'stack' });
    function run() {
      err.clear(); out.textContent = '';
      const raw = inp.value.trim();
      if (!raw) return;
      const g = parseIPv6(raw);
      if (!g) { err.show('不是合法的 IPv6 地址：应为 8 组十六进制，可用 :: 压缩连续零组，也可带 IPv4 尾缀如 ::ffff:192.0.2.1'); return; }
      const comp = compressIPv6(g), exp = expandIPv6(g);
      const ptr = g.map((n) => n.toString(16).padStart(4, '0')).join('').split('').reverse().join('.') + '.ip6.arpa';
      out.appendChild(T.kvTable([
        ['压缩形式（RFC 5952）', comp],
        ['展开形式', exp],
        ['地址类型', ipv6Type(g)],
        ['前缀（前 64 位）', compressIPv6(g.slice(0, 4).concat([0, 0, 0, 0])) + '/64'],
        ['接口标识（后 64 位）', g.slice(4).map((n) => n.toString(16).padStart(4, '0')).join(':')],
        ['反向域名', ptr],
      ]));
      out.appendChild(T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => comp, '复制压缩形式'), T.copyBtn(() => exp, '复制展开形式'),
      ]));
    }
    T.onInput(inp, run);
    const examples = ['::1', 'fe80::1ff:fe23:4567:890a', '::ffff:192.0.2.1', 'fd00::1', 'ff02::1'];
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.field('IPv6 地址', inp, '支持 :: 压缩、IPv4 尾缀与区域标识（如 fe80::1%eth0）'),
      T.h('div', { class: 'row wrap' }, examples.map((e) =>
        T.btn(e, 'btn-ghost btn-sm', () => { inp.value = e; run(); }))),
      err.el, out,
    ]));
    run();
  });

  /* ================= hdr ================= */
  const HEADER_NOTES = {
    'content-type': '响应体媒体类型与字符集', 'content-length': '响应体字节数',
    'content-encoding': '内容编码（gzip/br 等压缩）', 'cache-control': '缓存策略指令',
    'etag': '资源版本标识，用于条件请求', 'last-modified': '资源最后修改时间',
    'expires': '缓存过期时间（旧式）', 'date': '服务器生成响应的时间',
    'server': '服务器软件标识', 'set-cookie': '下发 Cookie', 'cookie': '请求携带的 Cookie',
    'authorization': '认证凭据（Bearer/Basic 等）', 'user-agent': '客户端标识',
    'host': '目标主机名', 'accept': '客户端可接受的媒体类型',
    'accept-encoding': '客户端支持的压缩编码', 'accept-language': '客户端语言偏好',
    'referer': '来源页面地址', 'origin': '请求来源（CORS）',
    'access-control-allow-origin': 'CORS 允许的来源', 'access-control-allow-methods': 'CORS 允许的方法',
    'access-control-allow-headers': 'CORS 允许的请求头', 'access-control-allow-credentials': 'CORS 是否允许携带凭据',
    'strict-transport-security': 'HSTS：强制 HTTPS', 'content-security-policy': 'CSP 内容安全策略',
    'x-content-type-options': '禁止 MIME 嗅探（nosniff）', 'x-frame-options': '防点击劫持的嵌入控制',
    'referrer-policy': 'Referer 发送策略', 'permissions-policy': '浏览器功能权限策略',
    'location': '重定向目标地址', 'www-authenticate': '认证挑战方式',
    'x-forwarded-for': '代理链中的原始客户端 IP', 'x-real-ip': '反代传递的真实客户端 IP',
    'cf-ray': 'Cloudflare 请求标识', 'cf-cache-status': 'Cloudflare 缓存命中状态',
    'via': '经过的代理节点', 'connection': '连接管理（keep-alive/close）',
    'transfer-encoding': '传输编码（chunked 等）', 'vary': '缓存键需区分的请求头',
    'age': '响应在缓存中存放的秒数', 'retry-after': '建议重试等待时间',
    'content-disposition': '下载文件名与处置方式', 'range': '请求字节范围',
    'if-none-match': '条件请求：ETag 匹配才返回', 'if-modified-since': '条件请求：自该时间后修改才返回',
    'alt-svc': '可替代的协议端点（如 HTTP/3）', 'x-powered-by': '后端框架标识（常建议隐藏）',
  };
  function parseHeaders(text) {
    const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    let startLine = ''; const rows = []; let last = null;
    for (const line of lines) {
      if (!line.trim()) continue;
      if (/^[ \t]/.test(line) && last) { last.value += ' ' + line.trim(); continue; }
      const m = line.match(/^([!#$%&'*+\-.^_`|~0-9A-Za-z]+)\s*:\s*(.*)$/);
      if (m) { last = { name: m[1], value: m[2].trim() }; rows.push(last); }
      else if (!startLine && rows.length === 0) startLine = line.trim();
      else rows.push({ name: '（无法解析）', value: line.trim() });
    }
    return { startLine, rows };
  }
  R('hdr', function (root, T) {
    const example = 'HTTP/2 200\ncontent-type: text/html; charset=utf-8\ncache-control: public, max-age=3600\netag: "686897696a7c876b7e"\nstrict-transport-security: max-age=31536000; includeSubDomains\nx-content-type-options: nosniff\nserver: nginx';
    const inp = T.textarea('粘贴原始请求头或响应头…', 10); inp.value = example;
    const out = T.h('div', { class: 'stack' });
    function run() {
      out.textContent = '';
      const { startLine, rows } = parseHeaders(inp.value);
      if (!rows.length && !startLine) {
        out.appendChild(T.h('p', { class: 'hint', text: '粘贴后自动解析成表格。' }));
        return;
      }
      if (startLine) out.appendChild(T.h('div', { class: 'result', text: startLine }));
      out.appendChild(table(T, ['字段', '值', '说明'], rows.map((r) => [
        r.name, r.value, HEADER_NOTES[r.name.toLowerCase()] || '—',
      ])));
      out.appendChild(T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => JSON.stringify(Object.fromEntries(rows.map((r) => [r.name.toLowerCase(), r.value])), null, 2), '复制为 JSON'),
        T.h('span', { class: 'hint', text: '共 ' + rows.length + ' 个字段' }),
      ]));
    }
    T.onInput(inp, run);
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.field('原始 HTTP 头', inp), out,
    ]));
    run();
  });

  /* ================= rdap ================= */
  const TLD_NOTES = {
    com: 'Verisign 运营，RDAP 数据完整', net: 'Verisign 运营', org: 'PIR 运营',
    cn: 'CNNIC 运营，部分字段可能隐藏', 'com.cn': 'CNNIC 运营', io: 'Identity Digital 运营',
    ai: 'Government of Anguilla / Identity Digital', dev: 'Google Registry，强制 HTTPS',
    app: 'Google Registry，强制 HTTPS', xyz: 'XYZ.COM 运营', top: '江苏邦宁运营',
    cc: 'Verisign 运营', me: 'doMEn 运营', tv: 'Verisign 运营', co: 'Identity Digital 运营',
    app2: '', edu: 'Educause 运营，限教育机构', gov: '美国政府专用',
  };
  R('rdap', function (root, T) {
    const inp = T.input('text', '例如 example.com', 'example.com');
    const err = T.errorBox(); const out = T.h('div', { class: 'stack' });
    const btnGo = T.btn('查询 RDAP', 'btn-primary btn-sm', query);
    function fmtDate(s) {
      if (!s) return '—';
      const d = new Date(s);
      return isNaN(d) ? s : d.toLocaleString('zh-CN', { hour12: false }) + '（' + s + '）';
    }
    async function query() {
      err.clear(); out.textContent = '';
      let domain = inp.value.trim().toLowerCase()
        .replace(/^https?:\/\//, '').split('/')[0].split(':')[0].replace(/\.$/, '');
      if (!/^[a-z0-9\u4e00-\u9fa5-]+(\.[a-z0-9\u4e00-\u9fa5-]+)+$/.test(domain)) {
        err.show('请输入合法域名，如 example.com（不要带路径）'); return;
      }
      inp.value = domain;
      btnGo.disabled = true; btnGo.textContent = '查询中…';
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 15000);
        const res = await fetch('https://rdap.org/domain/' + encodeURIComponent(domain),
          { headers: { accept: 'application/rdap+json' }, signal: ctl.signal });
        clearTimeout(timer);
        if (res.status === 404) throw new Error('RDAP 未找到该域名：可能未注册，或该后缀注册局不提供 RDAP');
        if (!res.ok) throw new Error('RDAP 服务返回 HTTP ' + res.status);
        const d = await res.json();
        const events = {};
        (d.events || []).forEach((e) => { events[e.eventAction] = e.eventDate; });
        let registrar = '—';
        (d.entities || []).forEach((en) => {
          if ((en.roles || []).includes('registrar') && en.vcardArray) {
            const fn = (en.vcardArray[1] || []).find((x) => x[0] === 'fn');
            if (fn) registrar = fn[3];
          }
        });
        const ns = (d.nameservers || []).map((n) => n.ldhName).filter(Boolean);
        const tld = domain.split('.').slice(1).join('.');
        const tldNote = TLD_NOTES[tld] || TLD_NOTES[domain.split('.').pop()] || '以注册局 RDAP 返回为准';
        const expiry = events.expiration ? new Date(events.expiration) : null;
        const daysLeft = expiry ? Math.ceil((expiry - Date.now()) / 86400000) : null;
        out.appendChild(T.statGrid([
          [daysLeft == null ? '—' : daysLeft + ' 天', '距到期'],
          [(d.status || []).length || '—', '状态标记数'],
          [ns.length || '—', 'NS 服务器数'],
        ]));
        out.appendChild(T.kvTable([
          ['域名', d.ldhName || domain],
          ['注册商', registrar],
          ['注册时间', fmtDate(events.registration)],
          ['到期时间', fmtDate(events.expiration)],
          ['最后更新', fmtDate(events['last changed'] || events['last update of RDAP database'])],
          ['域名状态', (d.status || []).join('、') || '—'],
          ['NS 服务器', ns.join('\n') || '—'],
          ['DNSSEC', d.secureDNS ? (d.secureDNS.delegationSigned ? '已签名' : '未签名') : '—'],
          ['后缀说明（.' + domain.split('.').pop() + '）', tldNote],
        ]));
        out.appendChild(T.h('p', { class: 'hint', text: '数据由浏览器直连 rdap.org（自动跳转到对应注册局 RDAP 服务）；部分注册局会隐藏注册人信息，属正常隐私保护。参考价因注册商而异，请以注册商页面为准。' }));
      } catch (e) {
        err.show('查询失败：' + (e.name === 'AbortError' ? '请求超时，请重试' : e.message) +
          '。若该后缀不支持 RDAP，可到注册局 WHOIS 查询。');
      } finally {
        btnGo.disabled = false; btnGo.textContent = '查询 RDAP';
      }
    }
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') query(); });
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'tool-toolbar' }, [
        T.h('div', { class: 'row wrap' }, [btnGo,
          T.btn('示例：google.com', 'btn-ghost btn-sm', () => { inp.value = 'google.com'; query(); }),
          T.btn('示例：example.cn', 'btn-ghost btn-sm', () => { inp.value = 'example.cn'; query(); })]),
      ]),
      T.field('域名', inp), err.el, out,
    ]));
  });

  /* ================= ipv4 ================= */
  R('ipv4', function (root, T) {
    const inp = T.input('text', 'IPv4 地址，或整数 / 0x 十六进制', '192.168.1.1');
    const err = T.errorBox(); const out = T.h('div', { class: 'stack' });
    function run() {
      err.clear(); out.textContent = '';
      const raw = inp.value.trim();
      if (!raw) return;
      let p = parseIPv4(raw); let n = null;
      if (p) n = v4ToInt(p);
      else if (/^\d+$/.test(raw) && Number(raw) <= 4294967295) { n = Number(raw); p = parseIPv4(intToV4(n)); }
      else if (/^0x[0-9a-fA-F]{1,8}$/.test(raw)) { n = parseInt(raw, 16); p = parseIPv4(intToV4(n)); }
      if (!p) { err.show('无法识别：请输入点分十进制 IPv4（如 192.168.1.1）、0–4294967295 的整数，或 0x 开头的十六进制'); return; }
      const ip = p.join('.');
      const { cls, scope } = ipv4Class(p);
      const ptr = p.slice().reverse().join('.') + '.in-addr.arpa';
      out.appendChild(T.kvTable([
        ['点分十进制', ip],
        ['32 位整数', String(n)],
        ['十六进制', '0x' + n.toString(16).toUpperCase().padStart(8, '0')],
        ['二进制', p.map((x) => x.toString(2).padStart(8, '0')).join('.')],
        ['每段十六进制', p.map((x) => x.toString(16).toUpperCase().padStart(2, '0')).join('.')],
        ['PTR 反向域名', ptr],
        ['地址类别', cls],
        ['用途 / 保留段', scope],
      ]));
      out.appendChild(T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => ip, '复制 IP'), T.copyBtn(() => String(n), '复制整数'),
        T.copyBtn(() => ptr, '复制 PTR 域名'),
      ]));
    }
    T.onInput(inp, run);
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.field('IPv4 / 整数 / 十六进制', inp, '三者任一输入，自动互转'), err.el, out,
    ]));
    run();
  });

  /* ================= subnet ================= */
  R('subnet', function (root, T) {
    const inp = T.input('text', '例如 192.168.0.0/24', '192.168.0.0/24');
    const count = T.input('number', '子网数量', '4');
    const err = T.errorBox(); const out = T.h('div', { class: 'stack' });
    function run() {
      err.clear(); out.textContent = '';
      const c = parseCIDR(inp.value);
      const want = Math.floor(Number(count.value));
      if (!c) { err.show('请输入合法网段，如 192.168.0.0/24'); return; }
      if (!want || want < 1) { err.show('子网数量至少为 1'); return; }
      const borrow = Math.ceil(Math.log2(want));
      const newBits = c.bits + borrow;
      if (newBits > 32) { err.show('网段太小：/' + c.bits + ' 最多等分 ' + Math.pow(2, 32 - c.bits) + ' 个子网'); return; }
      const total = Math.pow(2, borrow);
      const subSize = Math.pow(2, 32 - newBits);
      const rows = [];
      const showMax = Math.min(total, 256);
      for (let i = 0; i < showMax; i++) {
        const base = c.base + i * subSize;
        const usable = subSize <= 2 ? '—（点对点/单机）'
          : intToV4(base + 1) + ' – ' + intToV4(base + subSize - 2);
        rows.push([String(i + 1), intToV4(base) + '/' + newBits, usable,
          intToV4(base + subSize - 1), String(Math.max(0, subSize - 2))]);
      }
      out.appendChild(T.statGrid([
        ['/' + newBits, '新前缀'], [total, '实际子网数'],
        [subSize.toLocaleString(), '每子网地址数'],
        [Math.max(0, subSize - 2).toLocaleString(), '每子网可用主机'],
      ]));
      out.appendChild(table(T, ['#', '子网', '可用主机范围', '广播地址', '可用数'], rows));
      if (total > showMax)
        out.appendChild(T.h('p', { class: 'hint', text: '共 ' + total + ' 个子网，仅展示前 ' + showMax + ' 个。' }));
      const text = rows.map((r) => r.join('\t')).join('\n');
      out.appendChild(T.h('div', { class: 'row wrap' }, [T.copyBtn(() => text, '复制子网列表')]));
    }
    T.onInput([inp, count], run);
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'tool-grid' }, [
        T.field('原始网段（CIDR）', inp),
        T.field('等分数量（自动向上取 2 的幂）', count),
      ]),
      err.el, out,
    ]));
    run();
  });

  /* ================= cidrmerge ================= */
  function parseRangeLine(line) {
    line = line.trim();
    if (!line) return null;
    const cidr = parseCIDR(line);
    if (cidr) return { start: cidr.base, end: cidr.end };
    const m = line.match(/^(.+?)\s*[-~]\s*(.+)$/);
    if (m) {
      const a = parseIPv4(m[1]), b = parseIPv4(m[2]);
      if (a && b) {
        const s = v4ToInt(a), e = v4ToInt(b);
        return { start: Math.min(s, e), end: Math.max(s, e) };
      }
      return 'bad';
    }
    const ip = parseIPv4(line);
    if (ip) { const n = v4ToInt(ip); return { start: n, end: n }; }
    return 'bad';
  }
  R('cidrmerge', function (root, T) {
    const inp = T.textarea('每行一个 CIDR、单个 IP 或地址范围…', 9);
    inp.value = '192.168.0.0/25\n192.168.0.128/25\n10.0.0.0/24\n10.0.1.0 - 10.0.1.255\n172.16.0.1';
    const err = T.errorBox(); const out = T.h('div', { class: 'stack' });
    function run() {
      err.clear(); out.textContent = '';
      const ranges = []; const bad = [];
      inp.value.split('\n').forEach((line, i) => {
        const r = parseRangeLine(line);
        if (r === 'bad') bad.push('第 ' + (i + 1) + ' 行：' + line.trim());
        else if (r) ranges.push(r);
      });
      if (bad.length) err.show('以下行无法解析（已跳过）：' + bad.join('；'));
      if (!ranges.length) return;
      ranges.sort((a, b) => a.start - b.start || a.end - b.end);
      const merged = [];
      for (const r of ranges) {
        const last = merged[merged.length - 1];
        if (last && r.start <= last.end + 1) last.end = Math.max(last.end, r.end);
        else merged.push({ start: r.start, end: r.end });
      }
      const cidrs = [];
      let covered = 0;
      merged.forEach((r) => { covered += r.end - r.start + 1; cidrs.push(...rangeToCIDRs(r.start, r.end)); });
      out.appendChild(T.statGrid([
        [ranges.length, '输入条目'], [cidrs.length, '合并后 CIDR 数'],
        [covered.toLocaleString(), '覆盖地址总数'],
      ]));
      const res = T.resultBox(); res.set(cidrs.join('\n'));
      out.appendChild(res.el);
      out.appendChild(T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => cidrs.join('\n'), '复制合并结果'),
        T.btn('下载 .txt', 'btn-ghost btn-sm', () => T.download('cidr-merged.txt', cidrs.join('\n'))),
      ]));
    }
    T.onInput(inp, run);
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.field('CIDR / IP / 范围（每行一条）', inp, '相邻或重叠的网段会自动合并为最小 CIDR 列表'),
      err.el, out,
    ]));
    run();
  });

  /* ================= dnslookup ================= */
  R('dnslookup', function (root, T) {
    const inp = T.textarea('每行一个域名…', 6);
    inp.value = 'example.com\ngoogle.com\ncloudflare.com';
    const typeSel = T.select(['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA'], 'A');
    const err = T.errorBox(); const out = T.h('div', { class: 'stack' });
    let lastRows = [];
    const btnGo = T.btn('批量查询', 'btn-primary btn-sm', query);
    async function query() {
      err.clear(); out.textContent = ''; lastRows = [];
      const domains = inp.value.split('\n').map((s) => s.trim().toLowerCase()
        .replace(/^https?:\/\//, '').split('/')[0]).filter(Boolean).slice(0, 30);
      if (!domains.length) { err.show('请至少输入一个域名'); return; }
      btnGo.disabled = true; btnGo.textContent = '查询中…';
      const type = typeSel.value || 'A';
      const results = await Promise.all(domains.map(async (d) => {
        try {
          const j = await dohQuery(d, type);
          const ans = (j.Answer || []).map((a) => ({
            domain: d, type: DNS_TYPES[a.type] || String(a.type),
            ttl: a.TTL, value: String(a.data).replace(/\.$/, ''),
          }));
          return ans.length ? ans : [{ domain: d, type, ttl: '—', value: '（无 ' + type + ' 记录）' }];
        } catch (e) {
          return [{ domain: d, type, ttl: '—', value: '查询失败：' + e.message }];
        }
      }));
      lastRows = results.flat();
      out.appendChild(table(T, ['域名', '类型', 'TTL', '记录值'],
        lastRows.map((r) => [r.domain, r.type, String(r.ttl), r.value])));
      out.appendChild(T.h('div', { class: 'row wrap' }, [
        T.btn('导出 CSV', 'btn-ghost btn-sm', () => {
          const csv = 'domain,type,ttl,value\n' + lastRows.map((r) =>
            [r.domain, r.type, r.ttl, '"' + String(r.value).replace(/"/g, '""') + '"'].join(',')).join('\n');
          T.download('dns-lookup.csv', '﻿' + csv, 'text/csv;charset=utf-8');
        }),
        T.h('span', { class: 'hint', text: '经公共 DoH（Cloudflare/Google/AliDNS 自动兜底）直连查询，最多 30 个域名' }),
      ]));
      btnGo.disabled = false; btnGo.textContent = '批量查询';
    }
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.field('域名列表（每行一个）', inp),
      T.h('div', { class: 'row wrap' }, [T.field('记录类型', typeSel), btnGo]),
      err.el, out,
    ]));
  });

  /* ================= ptr ================= */
  R('ptr', function (root, T) {
    const inp = T.input('text', 'IP 地址，或反向域名（.in-addr.arpa / .ip6.arpa）', '8.8.8.8');
    const err = T.errorBox(); const out = T.h('div', { class: 'stack' });
    let currentPtr = '';
    function ipToPtr(raw) {
      const v4 = parseIPv4(raw);
      if (v4) return { ptr: v4.slice().reverse().join('.') + '.in-addr.arpa', ip: raw, ver: 4 };
      const v6 = parseIPv6(raw);
      if (v6) {
        const hex = v6.map((n) => n.toString(16).padStart(4, '0')).join('');
        return { ptr: hex.split('').reverse().join('.') + '.ip6.arpa', ip: compressIPv6(v6), ver: 6 };
      }
      return null;
    }
    function ptrToIp(raw) {
      const s = raw.trim().toLowerCase().replace(/\.$/, '');
      if (s.endsWith('.in-addr.arpa')) {
        const parts = s.slice(0, -'.in-addr.arpa'.length).split('.').reverse();
        if (parts.length === 4 && parseIPv4(parts.join('.')))
          return { ip: parts.join('.'), ptr: s, ver: 4 };
      }
      if (s.endsWith('.ip6.arpa')) {
        const nibbles = s.slice(0, -'.ip6.arpa'.length).split('.').reverse();
        if (nibbles.length === 32 && nibbles.every((n) => /^[0-9a-f]$/.test(n))) {
          const hex = nibbles.join('');
          const groups = [];
          for (let i = 0; i < 8; i++) groups.push(parseInt(hex.slice(i * 4, i * 4 + 4), 16));
          return { ip: compressIPv6(groups), ptr: s, ver: 6 };
        }
      }
      return null;
    }
    function run() {
      err.clear(); out.textContent = ''; currentPtr = '';
      const raw = inp.value.trim();
      if (!raw) return;
      const r = ipToPtr(raw) || ptrToIp(raw);
      if (!r) { err.show('无法识别：请输入 IPv4/IPv6 地址，或 in-addr.arpa / ip6.arpa 反向域名'); return; }
      currentPtr = r.ptr;
      out.appendChild(T.kvTable([
        ['IP 地址', r.ip + '（IPv' + r.ver + '）'],
        ['反向域名（PTR 查询名）', r.ptr],
      ]));
      const result = T.resultBox('点「查询 PTR 记录」经 DoH 实时查询');
      out.appendChild(T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => r.ptr, '复制反向域名'),
        T.btn('查询 PTR 记录', 'btn-primary btn-sm', async (e) => {
          const b = e.currentTarget; b.disabled = true; b.textContent = '查询中…';
          try {
            const j = await dohQuery(currentPtr, 'PTR');
            const ans = (j.Answer || []).map((a) => String(a.data).replace(/\.$/, '') + '（TTL ' + a.TTL + '）');
            result.set(ans.length ? ans.join('\n') : '无 PTR 记录（该 IP 未设置反向解析）');
          } catch (e2) { result.set('查询失败：' + e2.message); }
          b.disabled = false; b.textContent = '查询 PTR 记录';
        }),
      ]));
      out.appendChild(result.el);
    }
    T.onInput(inp, run);
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.field('IP 或反向域名', inp, '双向互转；查询走公共 DoH'), err.el, out,
    ]));
    run();
  });

  /* ================= randomip ================= */
  R('randomip', function (root, T) {
    const mode = T.seg([
      ['v4', 'IPv4'], ['v4net', '指定网段 IPv4'], ['v6', 'IPv6'],
      ['ula', 'ULA 私有 IPv6'], ['mac', 'MAC 地址'], ['port', '端口号'],
    ], 'v4', run);
    const net = T.input('text', '网段或前缀，如 192.168.1.0/24 或 2001:db8::/32', '192.168.1.0/24');
    const count = T.input('number', '数量 1–200', '10');
    const upper = T.checkbox('MAC 大写', false);
    const err = T.errorBox(); const out = T.h('div', { class: 'stack' });
    function genOne(kind) {
      const b = randBytes(16);
      if (kind === 'v4') return [b[0], b[1], b[2], b[3]].join('.');
      if (kind === 'v4net') {
        const c = parseCIDR(net.value);
        if (!c) throw new Error('网段格式应为 CIDR，如 192.168.1.0/24');
        const offset = Math.floor((b[0] * 16777216 + b[1] * 65536 + b[2] * 256 + b[3]) / 4294967296 * c.size);
        return intToV4(c.base + offset);
      }
      if (kind === 'v6' || kind === 'ula') {
        const g = [];
        for (let i = 0; i < 8; i++) g.push(b[i * 2] * 256 + b[i * 2 + 1]);
        if (kind === 'ula') { g[0] = 0xfd00 | (b[0] & 0xff); }
        else if ((g[0] & 0xe000) !== 0x2000) g[0] = 0x2000 | (g[0] & 0x1fff);
        // honour a v6 prefix like 2001:db8::/32 when provided in ula/v6 mode
        const m = net.value.trim().match(/^([0-9a-fA-F:]+)\/(\d{1,3})$/);
        if (m && parseIPv6(m[1])) {
          const pre = parseIPv6(m[1]); const bits = Math.min(128, Number(m[2]));
          for (let i = 0; i < 8; i++) {
            const keep = Math.max(0, Math.min(16, bits - i * 16));
            const mask = keep === 0 ? 0 : (0xffff << (16 - keep)) & 0xffff;
            g[i] = (pre[i] & mask) | (g[i] & (~mask & 0xffff));
          }
        }
        return compressIPv6(g);
      }
      if (kind === 'mac') {
        const bytes = [b[0] & 0xfe | 0x02, b[1], b[2], b[3], b[4], b[5]]; // locally administered, unicast
        const s = bytes.map((x) => x.toString(16).padStart(2, '0')).join(':');
        return upper.box.checked ? s.toUpperCase() : s;
      }
      // port: 1024-65535
      return String(1024 + Math.floor((b[0] * 256 + b[1]) / 65536 * (65535 - 1024 + 1)));
    }
    function run() {
      err.clear(); out.textContent = '';
      const n = Math.max(1, Math.min(200, Math.floor(Number(count.value) || 10)));
      try {
        const items = Array.from({ length: n }, () => genOne(mode.get()));
        const res = T.resultBox(); res.set(items.join('\n'));
        out.appendChild(res.el);
        out.appendChild(T.h('div', { class: 'row wrap' }, [
          T.copyBtn(() => items.join('\n'), '复制全部'),
          T.btn('重新生成', 'btn-ghost btn-sm', run),
          T.h('span', { class: 'hint', text: '使用 crypto.getRandomValues 安全随机源；MAC 为本地管理单播地址' }),
        ]));
      } catch (e) { err.show(e.message); }
    }
    T.onInput([net, count, upper], run);
    root.appendChild(T.h('div', { class: 'stack' }, [
      mode,
      T.h('div', { class: 'tool-grid' }, [
        T.field('网段 / 前缀（指定网段与 IPv6 模式生效）', net),
        T.field('生成数量', count),
      ]),
      upper, err.el, out,
    ]));
    run();
  });

  /* ================= transfer ================= */
  R('transfer', function (root, T) {
    const size = T.input('number', '文件大小', '1');
    const sizeUnit = T.select([['B', 'B'], ['KB', 'KB'], ['MB', 'MB'], ['GB', 'GB'], ['TB', 'TB']], 'GB');
    const bw = T.input('number', '带宽', '100');
    const bwUnit = T.select([['Mbps', 'Mbps'], ['Gbps', 'Gbps'], ['MB/s', 'MB/s'], ['Kbps', 'Kbps']], 'Mbps');
    const eff = T.input('number', '实际效率 %（协议开销等）', '90');
    const out = T.h('div', { class: 'stack' });
    const SIZE_MUL = { B: 1, KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776 };
    const BW_MUL = { Kbps: 1000, Mbps: 1e6, Gbps: 1e9, 'MB/s': 8 * 1048576 };
    function fmtTime(sec) {
      if (!isFinite(sec)) return '—';
      if (sec < 1) return sec.toFixed(2) + ' 秒';
      if (sec < 60) return sec.toFixed(1) + ' 秒';
      if (sec < 3600) return Math.floor(sec / 60) + ' 分 ' + Math.round(sec % 60) + ' 秒';
      if (sec < 86400) return Math.floor(sec / 3600) + ' 小时 ' + Math.round(sec % 3600 / 60) + ' 分';
      return (sec / 86400).toFixed(1) + ' 天';
    }
    function run() {
      out.textContent = '';
      const bytes = Number(size.value) * (SIZE_MUL[sizeUnit.value] || SIZE_MUL.GB);
      const bps = Number(bw.value) * (BW_MUL[bwUnit.value] || BW_MUL.Mbps) * (Number(eff.value) || 100) / 100;
      if (!(bytes > 0) || !(bps > 0)) {
        out.appendChild(T.h('p', { class: 'hint', text: '填入文件大小与带宽后自动估算。' }));
        return;
      }
      const sec = bytes * 8 / bps;
      out.appendChild(T.h('div', { class: 'big-display', text: fmtTime(sec) }));
      out.appendChild(T.kvTable([
        ['文件大小', T.fmtBytes(bytes) + '（' + (bytes * 8).toLocaleString() + ' bit）'],
        ['有效带宽', (bps / 1e6).toFixed(2) + ' Mbps ≈ ' + T.fmtBytes(bps / 8) + '/s'],
        ['预计耗时', fmtTime(sec) + '（约 ' + sec.toFixed(1) + ' 秒）'],
      ]));
      const refs = [10, 50, 100, 200, 500, 1000, 2500, 10000];
      out.appendChild(T.h('h3', { text: '常见带宽参考（同一文件）' }));
      out.appendChild(table(T, ['带宽', '理论速度', '预计耗时'], refs.map((m) => [
        m >= 1000 ? (m / 1000) + ' Gbps' : m + ' Mbps',
        T.fmtBytes(m * 1e6 / 8) + '/s',
        fmtTime(bytes * 8 / (m * 1e6)),
      ])));
    }
    T.onInput([size, sizeUnit, bw, bwUnit, eff], run);
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'tool-grid' }, [
        T.h('div', { class: 'row wrap' }, [T.field('文件大小', size), T.field('单位', sizeUnit)]),
        T.h('div', { class: 'row wrap' }, [T.field('带宽', bw), T.field('单位', bwUnit)]),
      ]),
      T.field('实际效率 %', eff, '考虑协议开销与线路波动，家用宽带常按 85–95% 估算'),
      out,
    ]));
    run();
  });

  /* ================= range2cidr ================= */
  R('range2cidr', function (root, T) {
    const start = T.input('text', '起始 IP', '192.168.1.10');
    const end = T.input('text', '结束 IP', '192.168.1.200');
    const cidrInp = T.input('text', '或输入 CIDR 反查，如 192.168.1.0/24', '');
    const err = T.errorBox(); const out = T.h('div', { class: 'stack' });
    function run() {
      err.clear(); out.textContent = '';
      if (cidrInp.value.trim()) {
        const c = parseCIDR(cidrInp.value);
        if (!c) { err.show('CIDR 格式不正确，如 192.168.1.0/24'); return; }
        const mask = c.bits === 0 ? 0 : (4294967296 - c.size);
        out.appendChild(T.kvTable([
          ['网络地址', intToV4(c.base)],
          ['广播地址', intToV4(c.end)],
          ['子网掩码', intToV4(mask) + '（/' + c.bits + '）'],
          ['可用主机范围', c.size <= 2 ? '—（点对点/单机）' : intToV4(c.base + 1) + ' – ' + intToV4(c.end - 1)],
          ['地址总数', c.size.toLocaleString()],
          ['可用主机数', Math.max(0, c.size - 2).toLocaleString()],
        ]));
        return;
      }
      const a = parseIPv4(start.value), b = parseIPv4(end.value);
      if (!a || !b) { err.show('请输入合法的起止 IPv4 地址，或在下方输入 CIDR 反查'); return; }
      const s = Math.min(v4ToInt(a), v4ToInt(b)), e = Math.max(v4ToInt(a), v4ToInt(b));
      const cidrs = rangeToCIDRs(s, e);
      out.appendChild(T.statGrid([
        [(e - s + 1).toLocaleString(), '地址总数'], [cidrs.length, '最简 CIDR 条数'],
      ]));
      const res = T.resultBox(); res.set(cidrs.join('\n'));
      out.appendChild(res.el);
      out.appendChild(T.h('div', { class: 'row wrap' }, [T.copyBtn(() => cidrs.join('\n'), '复制 CIDR 列表')]));
    }
    T.onInput([start, end, cidrInp], run);
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'tool-grid' }, [
        T.field('起始 IP', start), T.field('结束 IP', end),
      ]),
      T.field('CIDR 反查（填写后优先）', cidrInp),
      err.el, out,
    ]));
    run();
  });

  /* ================= harview ================= */
  R('harview', function (root, T) {
    const err = T.errorBox(); const out = T.h('div', { class: 'stack' });
    const filter = T.input('text', '筛选 URL / 方法 / 状态码…', '');
    let entries = [];
    function fmtMs(ms) { return ms >= 1000 ? (ms / 1000).toFixed(2) + ' s' : Math.round(ms) + ' ms'; }
    function render() {
      out.textContent = '';
      if (!entries.length) return;
      const q = filter.value.trim().toLowerCase();
      const list = entries.filter((e) => !q ||
        (e.method + ' ' + e.url + ' ' + e.status).toLowerCase().includes(q));
      const totalMs = entries.reduce((s, e) => s + e.time, 0);
      const totalBytes = entries.reduce((s, e) => s + e.size, 0);
      const errors = entries.filter((e) => e.status >= 400 || e.status === 0).length;
      const t0 = Math.min(...entries.map((e) => e.start));
      const t1 = Math.max(...entries.map((e) => e.start + e.time));
      out.appendChild(T.statGrid([
        [entries.length, '请求总数'], [fmtMs(t1 - t0), '页面总耗时'],
        [T.fmtBytes(totalBytes), '传输总量'], [errors, '错误请求（≥400）'],
      ]));
      const slow = entries.slice().sort((a, b) => b.time - a.time).slice(0, 5);
      out.appendChild(T.h('h3', { text: '慢请求排行（Top 5）' }));
      out.appendChild(table(T, ['耗时', '状态', '方法', 'URL'],
        slow.map((e) => [fmtMs(e.time), String(e.status), e.method, e.url])));
      out.appendChild(T.h('h3', { text: '请求瀑布（' + list.length + ' 条）' }));
      const span = Math.max(1, t1 - t0);
      const rows = list.slice(0, 200).map((e) => {
        const barWrap = T.h('div', {});
        barWrap.style.cssText = 'position:relative;height:14px;background:rgba(127,127,127,.15);border-radius:4px;min-width:160px';
        const bar = T.h('div', {});
        bar.style.cssText = 'position:absolute;top:2px;height:10px;border-radius:3px;background:' +
          (e.status >= 400 ? '#e5484d' : '#8fce00') +
          ';left:' + ((e.start - t0) / span * 100).toFixed(1) + '%;width:' +
          Math.max(0.6, e.time / span * 100).toFixed(1) + '%';
        barWrap.appendChild(bar);
        return [String(e.status), e.method, e.url, fmtMs(e.time), T.fmtBytes(e.size), barWrap];
      });
      out.appendChild(table(T, ['状态', '方法', 'URL', '耗时', '大小', '瀑布'], rows));
      if (list.length > 200)
        out.appendChild(T.h('p', { class: 'hint', text: '仅展示前 200 条，可用上方筛选缩小范围。' }));
    }
    T.onInput(filter, render);
    const drop = T.fileDrop('.har,application/json', false, (files) => {
      err.clear();
      files[0].text().then((text) => {
        let har;
        try { har = JSON.parse(text); } catch (e) { err.show('文件不是合法 JSON，无法解析 HAR'); return; }
        const raw = har && har.log && har.log.entries;
        if (!Array.isArray(raw) || !raw.length) { err.show('HAR 中没有 log.entries 请求记录'); return; }
        entries = raw.map((en) => ({
          start: new Date(en.startedDateTime).getTime() || 0,
          time: Math.max(0, en.time || 0),
          method: (en.request && en.request.method) || 'GET',
          url: (en.request && en.request.url) || '',
          status: (en.response && en.response.status) || 0,
          size: Math.max(0, (en.response && en.response.bodySize) || 0),
        })).sort((a, b) => a.start - b.start);
        render();
        T.toast('已载入 ' + entries.length + ' 条请求');
      }).catch(() => err.show('读取文件失败'));
    }, '点击选择 .har 文件，或把文件拖到这里');
    root.appendChild(T.h('div', { class: 'stack' }, [
      drop,
      T.field('筛选', filter, '按 URL、方法或状态码过滤瀑布列表'),
      err.el, out,
      T.h('p', { class: 'hint', text: 'HAR 可在浏览器开发者工具「网络」面板右键导出。文件只在本机解析，不上传。' }),
    ]));
  });

  /* ================= hdrcmp ================= */
  R('hdrcmp', function (root, T) {
    const a = T.textarea('第一组响应头…', 9);
    a.value = 'HTTP/2 200\ncontent-type: text/html\ncache-control: max-age=3600\nx-frame-options: SAMEORIGIN\nserver: nginx';
    const b = T.textarea('第二组响应头…', 9);
    b.value = 'HTTP/2 200\ncontent-type: text/html; charset=utf-8\ncache-control: no-cache\nstrict-transport-security: max-age=31536000\nserver: nginx';
    const out = T.h('div', { class: 'stack' });
    function toMap(text) {
      const map = new Map();
      parseHeaders(text).rows.forEach((r) => {
        const k = r.name.toLowerCase();
        if (!map.has(k)) map.set(k, { name: r.name, values: [] });
        map.get(k).values.push(r.value);
      });
      return map;
    }
    function run() {
      out.textContent = '';
      const ma = toMap(a.value), mb = toMap(b.value);
      const keys = Array.from(new Set([...ma.keys(), ...mb.keys()])).sort();
      let added = 0, removed = 0, changed = 0, same = 0;
      const rows = keys.map((k) => {
        const va = ma.get(k), vb = mb.get(k);
        const sa = va ? va.values.join(' | ') : null;
        const sb = vb ? vb.values.join(' | ') : null;
        let tag, color;
        if (sa == null) { tag = '新增'; color = '#1c7c2e'; added++; }
        else if (sb == null) { tag = '缺失'; color = '#c92a2a'; removed++; }
        else if (sa !== sb) { tag = '变化'; color = '#b7791f'; changed++; }
        else { tag = '相同'; color = 'inherit'; same++; }
        const tagEl = T.h('span', { text: tag });
        tagEl.style.cssText = 'font-weight:700;color:' + color;
        return [tagEl, (va || vb).name, sa == null ? '—' : sa, sb == null ? '—' : sb,
          HEADER_NOTES[k] || ''];
      });
      out.appendChild(T.statGrid([
        [added, '新增'], [removed, '缺失'], [changed, '变化'], [same, '相同'],
      ]));
      out.appendChild(table(T, ['差异', '字段', '第一组', '第二组', '说明'], rows));
      out.appendChild(T.h('p', { class: 'hint', text: '字段名不区分大小写；同名字段多值合并对比。重点留意 cache-control、ETag 与安全头（CSP/HSTS/X-Frame-Options）的差异。' }));
    }
    T.onInput([a, b], run);
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'tool-grid' }, [
        T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '第一组' }), a]),
        T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '第二组' }), b]),
      ]),
      out,
    ]));
    run();
  });
})();
