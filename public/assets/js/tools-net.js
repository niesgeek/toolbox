/* ==========================================================================
   cfi.ccwu.cc — Net Box v2 additions (cidr, ipv6, urlparse, hdr, port, rdap)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  /* ---------- CIDR 子网计算 ---------- */
  BT.cidr = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow">
            <label class="field-label" for="cidIn">IP 地址 / CIDR <span>例如 192.168.1.10/24</span></label>
            <input class="input input-mono" id="cidIn" type="text" value="192.168.1.10/24" placeholder="192.168.1.10/24" spellcheck="false" autocomplete="off">
          </div>
          <div class="field field-narrow">
            <label class="field-label" for="cidPrefix">前缀（无 / 时使用）</label>
            <input class="input input-mono" id="cidPrefix" type="number" min="0" max="32" value="24">
          </div>
          <button class="btn btn-primary" type="button" id="cidCopy">复制摘要</button>
        </div>
        <div class="alert alert-error" id="cidError" hidden></div>
        <div id="cidResult">
          <div class="stat-tiles" id="cidStats"></div>
          <div class="kv-grid" id="cidGrid" style="margin-top:12px"></div>
          <div class="result-box" style="margin-top:12px">
            <div class="result-head"><span class="result-title">BINARY VIEW</span><span class="hint" id="cidBinHint"></span></div>
            <pre class="result-pre" id="cidBinary"></pre>
          </div>
          <div style="margin-top:14px">
            <div class="result-head"><span class="result-title">拆分为更小子网</span><span class="hint">按常用前缀列出前 4 个网段</span></div>
            <div id="cidSubnets"></div>
          </div>
        </div>
        <p class="hint">全部在本地用位运算完成。可用主机数已扣除网络地址与广播地址（/31 与 /32 按 RFC 3021 特例处理）。</p>
      </div>`;

    const input = $('#cidIn', root), prefixEl = $('#cidPrefix', root), errorEl = $('#cidError', root);
    const statsEl = $('#cidStats', root), gridEl = $('#cidGrid', root), binEl = $('#cidBinary', root), binHint = $('#cidBinHint', root), subEl = $('#cidSubnets', root);
    let lastSummary = '';

    function parseIp(str) {
      const m = String(str).trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
      if (!m) return null;
      const parts = m.slice(1).map(Number);
      if (parts.some((n) => n < 0 || n > 255)) return null;
      return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
    }
    function u2ip(n) { n = n >>> 0; return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'); }
    function u2bin(n) { return [((n >>> 24) & 255), ((n >>> 16) & 255), ((n >>> 8) & 255), (n & 255)].map((b) => b.toString(2).padStart(8, '0')).join('.'); }
    function maskOf(p) { return p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0; }
    function ipClass(n) {
      const a = (n >>> 24) & 255;
      if (a === 10 || (a === 172 && ((n >>> 16) & 255) >= 16 && ((n >>> 16) & 255) <= 31) || (a === 192 && ((n >>> 16) & 255) === 168)) return '私有地址 (RFC 1918)';
      if (a === 127) return '回环地址 (Loopback)';
      if (a >= 224 && a <= 239) return '组播地址 (Multicast)';
      if (a >= 240) return '保留地址 (Reserved)';
      if (a === 169 && ((n >>> 16) & 255) === 254) return '链路本地 (Link-local)';
      return '公网单播地址';
    }

    function run() {
      errorEl.hidden = true;
      const raw = input.value.trim();
      let ipPart = raw, prefix = null;
      if (raw.indexOf('/') >= 0) {
        const seg = raw.split('/');
        ipPart = seg[0];
        prefix = Number(seg[1]);
      } else {
        prefix = Number(prefixEl.value);
      }
      const ip = parseIp(ipPart);
      if (ip === null) { errorEl.textContent = 'IP 地址格式不正确，请输入类似 192.168.1.10/24 的 IPv4 地址。'; errorEl.hidden = false; return; }
      if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) { errorEl.textContent = '前缀长度应在 0–32 之间。'; errorEl.hidden = false; return; }
      if (raw.indexOf('/') >= 0) prefixEl.value = prefix;

      const mask = maskOf(prefix);
      const wildcard = (~mask) >>> 0;
      const network = (ip & mask) >>> 0;
      const broadcast = (network | wildcard) >>> 0;
      const total = Math.pow(2, 32 - prefix);
      let usable = prefix === 32 ? 1 : prefix === 31 ? 2 : Math.max(0, total - 2);
      const firstHost = prefix >= 31 ? network : (network + 1) >>> 0;
      const lastHost = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0;

      statsEl.innerHTML = K.statTiles([
        ['NETWORK', u2ip(network), '/' + prefix],
        ['NETMASK', u2ip(mask), 'wildcard ' + u2ip(wildcard)],
        ['BROADCAST', u2ip(broadcast), '广播地址'],
        ['USABLE HOSTS', usable.toLocaleString('en-US'), '总地址 ' + total.toLocaleString('en-US')],
      ], 0);
      gridEl.innerHTML = K.kv([
        ['首个可用主机', prefix >= 32 ? '—' : u2ip(firstHost)],
        ['最后可用主机', prefix >= 32 ? '—' : u2ip(lastHost)],
        ['通配符掩码', u2ip(wildcard)],
        ['输入 IP 的类别', ipClass(ip)],
        ['网络地址整数', String(network)],
        ['广播地址整数', String(broadcast)],
      ]);
      binEl.textContent = 'IP        ' + u2bin(ip) + '\nNETMASK   ' + u2bin(mask) + '\nNETWORK   ' + u2bin(network) + '\nBROADCAST ' + u2bin(broadcast);
      binHint.textContent = `${prefix} 位网络前缀 · ${32 - prefix} 位主机位`;

      const targets = [prefix + 1, prefix + 2, prefix + 3, prefix + 4].filter((p) => p <= 30 && p <= prefix + 4 && p > prefix);
      if (!targets.length) {
        subEl.innerHTML = `<div class="empty-state"><strong>已经是最小网段</strong><span>前缀 /${prefix} 无需继续拆分。</span></div>`;
      } else {
        let html = '';
        targets.forEach((p) => {
          const step = Math.pow(2, 32 - p);
          const count = Math.min(4, Math.floor(total / step));
          const rows = [];
          for (let i = 0; i < count; i++) {
            const net = (network + i * step) >>> 0;
            const bc = (net + step - 1) >>> 0;
            rows.push(`<tr><td class="mono">/${p}</td><td class="mono">${u2ip(net)}</td><td class="mono">${u2ip(bc)}</td><td>${(p >= 31 ? step : Math.max(0, step - 2)).toLocaleString('en-US')}</td></tr>`);
          }
          html += `<div class="result-title" style="margin:12px 0 6px">/${p} · 共 ${Math.floor(total / step)} 个子网（显示前 ${count} 个）</div>${K.table(['前缀', '网络地址', '广播地址', '可用主机'], rows.join(''))}`;
        });
        subEl.innerHTML = html;
      }
      lastSummary = `IP: ${u2ip(ip)}\nCIDR: ${u2ip(network)}/${prefix}\nNetmask: ${u2ip(mask)}\nWildcard: ${u2ip(wildcard)}\nNetwork: ${u2ip(network)}\nBroadcast: ${u2ip(broadcast)}\nHost range: ${prefix >= 32 ? '-' : u2ip(firstHost) + ' - ' + u2ip(lastHost)}\nUsable hosts: ${usable}`;
    }
    input.addEventListener('input', K.debounce(run, 90));
    prefixEl.addEventListener('input', K.debounce(run, 90));
    $('#cidCopy', root).addEventListener('click', () => ctx.copy(lastSummary || '暂无结果', '子网摘要已复制'));
    run();
  };

  /* ---------- IPv6 格式化 ---------- */
  BT.ipv6 = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field">
          <label class="field-label" for="v6In">IPv6 地址 <span>每行一个也可，第一个作为主地址</span></label>
          <input class="input input-mono" id="v6In" type="text" value="2001:0db8:0000:0000:0000:ff00:0042:8329" placeholder="2001:db8::1" spellcheck="false" autocomplete="off">
        </div>
        <div class="chip-row">
          <span class="micro-label">示例</span>
          <button class="chip" type="button" data-v6="2001:0db8:0000:0000:0000:ff00:0042:8329">标准地址</button>
          <button class="chip" type="button" data-v6="::1">回环</button>
          <button class="chip" type="button" data-v6="fe80::1ff:fe23:4567:890a">链路本地</button>
          <button class="chip" type="button" data-v6="::ffff:192.0.2.128">IPv4 映射</button>
          <button class="chip" type="button" data-v6="2001:db8:0:0:1:0:0:1">最长零压缩</button>
        </div>
        <div class="alert alert-error" id="v6Error" hidden></div>
        <div class="kv-grid" id="v6Grid"></div>
        <div class="stat-tiles" id="v6Stats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">逐行校验</span><span class="hint" id="v6Count"></span></div>
          <div class="table-wrap" id="v6List"></div>
        </div>
      </div>`;

    function parseV6(str) {
      let s = String(str).trim();
      if (!s || s.indexOf('%') >= 0) s = s.split('%')[0];
      if (!s || s.indexOf(':') < 0) return null;
      let ipv4Tail = null;
      const lastColon = s.lastIndexOf(':');
      const tail = s.slice(lastColon + 1);
      if (tail.indexOf('.') >= 0) {
        const v4 = parseV4(tail);
        if (v4 === null) return null;
        ipv4Tail = [((v4 >>> 16) & 0xFFFF).toString(16), (v4 & 0xFFFF).toString(16)];
        const before = s.slice(0, lastColon);
        s = before.endsWith(':') ? before + ':' : before;
      }
      const dbl = s.split('::');
      if (dbl.length > 2) return null;
      const parseSide = (part) => part ? part.split(':') : [];
      let left = parseSide(dbl[0]);
      let right = dbl.length === 2 ? parseSide(dbl[1]) : [];
      if (ipv4Tail) right = right.concat(ipv4Tail);
      if (left.concat(right).some((g) => !/^[0-9a-fA-F]{1,4}$/.test(g))) return null;
      let groups;
      if (dbl.length === 2) {
        const missing = 8 - left.length - right.length;
        if (missing < 1) return null;
        groups = left.concat(Array(missing).fill('0'), right);
      } else {
        groups = left;
      }
      if (groups.length !== 8) return null;
      return groups.map((g) => g.toLowerCase().padStart(4, '0'));
    }
    function parseV4(str) {
      const m = String(str).match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
      if (!m) return null;
      const p = m.slice(1).map(Number);
      if (p.some((n) => n > 255)) return null;
      return ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0;
    }
    function compress(groups) {
      let bestStart = -1, bestLen = 0, curStart = -1, curLen = 0;
      for (let i = 0; i < 8; i++) {
        if (groups[i] === '0000') {
          if (curStart < 0) { curStart = i; curLen = 1; } else curLen++;
        } else {
          if (curLen > bestLen) { bestStart = curStart; bestLen = curLen; }
          curStart = -1; curLen = 0;
        }
      }
      if (curLen > bestLen) { bestStart = curStart; bestLen = curLen; }
      const trimmed = groups.map((g) => g.replace(/^0+(?=.)/, ''));
      if (bestLen < 2) return trimmed.join(':');
      const head = bestStart === 0 ? '' : trimmed.slice(0, bestStart).join(':');
      const tail = bestStart + bestLen >= 8 ? '' : trimmed.slice(bestStart + bestLen).join(':');
      return head + '::' + tail;
    }
    function classify(g) {
      if (g.every((x) => x === '0000')) return '未指定地址 (::)';
      if (g.slice(0, 7).every((x) => x === '0000') && g[7] === '0001') return '回环地址 (::1)';
      if (g.slice(0, 5).every((x) => x === '0000') && g[5] === 'ffff') return 'IPv4 映射地址';
      if ((parseInt(g[0], 16) & 0xffc0) === 0xfe80) return '链路本地地址 (fe80::/10)';
      if ((parseInt(g[0], 16) & 0xfe00) === 0xfc00) return '唯一本地地址 (fc00::/7)';
      if ((parseInt(g[0], 16) & 0xff00) === 0xff00) return '组播地址 (ff00::/8)';
      if ((parseInt(g[0], 16) & 0xe000) === 0x2000) return '全球单播地址 (2000::/3)';
      return '其他 / 保留地址';
    }

    const input = $('#v6In', root), err = $('#v6Error', root), grid = $('#v6Grid', root), stats = $('#v6Stats', root), list = $('#v6List', root), count = $('#v6Count', root);
    function run() {
      err.hidden = true;
      const lines = input.value.split(/\n/).map((s) => s.trim()).filter(Boolean);
      if (!lines.length) { err.textContent = '请输入 IPv6 地址。'; err.hidden = false; return; }
      const g = parseV6(lines[0]);
      if (!g) {
        err.textContent = 'IPv6 地址格式不正确，请检查冒号分组或是否多写了 ::。';
        err.hidden = false;
        grid.innerHTML = ''; stats.innerHTML = ''; list.innerHTML = ''; count.textContent = '';
        return;
      }
      const expanded = g.join(':');
      const compressed = compress(g);
      grid.innerHTML = K.kv([
        ['压缩形式 (RFC 5952)', compressed],
        ['完整展开', expanded],
        ['完整大写', expanded.toUpperCase()],
        ['地址类型', classify(g)],
        ['唯一本地 / 全球前缀', g[0] + ':' + g[1] + '::/' + (classify(g).indexOf('全球') >= 0 ? '3' : '—')],
        ['分组数量', '8 组 × 16 bit = 128 bit'],
      ], true);
      stats.innerHTML = K.statTiles([
        ['COMPRESSED', compressed, '推荐写法'],
        ['EXPANDED', expanded.slice(0, 18) + '…', '完整 39 字符'],
        ['TYPE', classify(g).split(' ')[0], classify(g).replace(/^[^(]+/, '').replace(/[()]/g, '') || 'IPv6'],
        ['BITS', '128', '8 × 16-bit groups'],
      ], 0);
      if (lines.length > 1) {
        const rows = lines.map((line) => {
          const pg = parseV6(line);
          return `<tr><td class="mono">${esc(line)}</td><td>${pg ? '<span class="badge badge-acid">有效</span>' : '<span class="badge">无效</span>'}</td><td class="mono">${pg ? esc(compress(pg)) : '—'}</td></tr>`;
        }).join('');
        list.innerHTML = K.table(['输入', '校验', '压缩形式'], rows);
        count.textContent = `${lines.filter((l) => parseV6(l)).length} / ${lines.length} 个有效`;
      } else {
        list.innerHTML = K.table(['输入', '校验', '压缩形式'], `<tr><td class="mono">${esc(lines[0])}</td><td><span class="badge badge-acid">有效</span></td><td class="mono">${esc(compressed)}</td></tr>`);
        count.textContent = '1 / 1 个有效';
      }
    }
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-v6]') : null;
      if (chip) { input.value = chip.dataset.v6; run(); }
    });
    input.addEventListener('input', K.debounce(run, 100));
    run();
  };

  /* ---------- URL 解析器 ---------- */
  BT.urlparse = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field">
          <label class="field-label" for="upIn">输入网址 <span>支持 http / https / ftp / ws 等标准 URL</span></label>
          <input class="input input-mono" id="upIn" type="text" value="https://example.com:8443/docs/page?tab=api&lang=zh&tag=a&tag=b#section-2" placeholder="https://example.com/path?key=value#hash" spellcheck="false" autocomplete="off">
        </div>
        <div class="chip-row">
          <span class="micro-label">示例</span>
          <button class="chip" type="button" data-up="https://cfi.ccwu.cc/ip?from=nav&utm_source=test">站内链接</button>
          <button class="chip" type="button" data-up="https://user:pass@example.com/a%20b/c?q=%E4%B8%AD%E6%96%87&x=1#top">带编码的 URL</button>
          <button class="chip" type="button" data-up="http://localhost:3000/api/v1/items?limit=20&sort=desc">本地开发地址</button>
        </div>
        <div class="alert alert-error" id="upError" hidden></div>
        <div id="upResult">
          <div class="stat-tiles" id="upStats"></div>
          <div class="kv-grid" id="upGrid" style="margin-top:12px"></div>
          <div class="result-box" style="margin-top:12px">
            <div class="result-head"><span class="result-title">QUERY PARAMS</span><button class="btn btn-xs btn-ghost" type="button" id="upCopyJson">复制参数 JSON</button></div>
            <div id="upParams"></div>
          </div>
          <div class="result-box" style="margin-top:12px">
            <div class="result-head"><span class="result-title">路径分段</span><span class="hint" id="upSegHint"></span></div>
            <div class="chip-row" id="upSegs"></div>
          </div>
        </div>
      </div>`;
    const input = $('#upIn', root), err = $('#upError', root), result = $('#upResult', root);
    const stats = $('#upStats', root), grid = $('#upGrid', root), params = $('#upParams', root), segs = $('#upSegs', root), segHint = $('#upSegHint', root);
    let paramsObj = {};

    function run() {
      err.hidden = true;
      let u;
      try { u = new URL(input.value.trim()); } catch (e) {
        err.textContent = 'URL 解析失败：请输入包含协议的完整地址，例如 https://example.com/path?a=1。';
        err.hidden = false; result.hidden = true; return;
      }
      result.hidden = false;
      const qCount = Array.from(u.searchParams.keys()).length;
      stats.innerHTML = K.statTiles([
        ['PROTOCOL', u.protocol.replace(':', ''), '协议'],
        ['HOST', u.hostname, u.port ? '端口 ' + u.port : '默认端口'],
        ['PATH', u.pathname || '/', (u.pathname.split('/').filter(Boolean).length) + ' 个分段'],
        ['QUERY ITEMS', String(qCount), u.hash ? '含锚点' : '无锚点'],
      ], 0);
      grid.innerHTML = K.kv([
        ['Origin', u.origin],
        ['Host（含端口）', u.host],
        ['端口', u.port || (u.protocol === 'https:' ? '443（默认）' : u.protocol === 'http:' ? '80（默认）' : '—')],
        ['用户名', u.username || '—'],
        ['密码', u.password ? '••••••' : '—'],
        ['锚点 Hash', u.hash || '—'],
        ['解码后的路径', decodeURIComponent(u.pathname || '/')],
        ['完整解码 URL', decodeURIComponent(u.href)],
        ['.search 查询串', u.search || '—'],
      ], true);
      paramsObj = {};
      const map = new Map();
      u.searchParams.forEach((v, k) => {
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(v);
      });
      const rows = [];
      map.forEach((vals, k) => {
        paramsObj[k] = vals.length > 1 ? vals : vals[0];
        vals.forEach((v, i) => {
          rows.push(`<tr class="is-copyable" ${K.copyAttrs(v, '已复制：' + v)}><td class="mono">${esc(k)}${vals.length > 1 ? ` <span class="badge">${i + 1}</span>` : ''}</td><td class="mono">${esc(v)}</td><td class="hint">${esc(u.searchParams.get(k) === v ? '已解码' : '')}</td></tr>`);
        });
      });
      params.innerHTML = rows.length ? K.table(['参数名', '参数值（已解码）', '说明'], rows.join('')) : `<div class="empty-state"><strong>没有查询参数</strong><span>在 URL 的 ? 后面添加 key=value 再试。</span></div>`;
      const segList = u.pathname.split('/').filter(Boolean);
      segs.innerHTML = segList.length ? segList.map((s) => `<span class="badge" ${K.copyAttrs(decodeURIComponent(s), '已复制分段')} style="cursor:pointer">${esc(decodeURIComponent(s))}</span>`).join('') : '<span class="hint">根路径，没有分段</span>';
      segHint.textContent = segList.length + ' 段';
    }
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-up]') : null;
      if (chip) { input.value = chip.dataset.up; run(); }
    });
    input.addEventListener('input', K.debounce(run, 100));
    $('#upCopyJson', root).addEventListener('click', () => ctx.copy(JSON.stringify(paramsObj, null, 2), '参数 JSON 已复制'));
    K.bindCopy(root, ctx);
    run();
  };

  /* ---------- HTTP 头解析 ---------- */
  BT.hdr = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field">
          <label class="field-label" for="hdrIn">粘贴原始 HTTP 请求 / 响应头 <span>第一行可包含请求行或状态行</span></label>
          <textarea class="textarea textarea-mono" id="hdrIn" spellcheck="false">GET /api/tools?page=2 HTTP/1.1
Host: cfi.ccwu.cc
User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)
Accept: application/json
Accept-Language: zh-CN,zh;q=0.9
Cache-Control: no-cache
Cookie: sid=demo-session
Authorization: Bearer sk-demo-123456</textarea>
        </div>
        <div class="panel-actions">
          <button class="btn btn-ghost btn-sm" type="button" id="hdrSampleReq">示例：请求头</button>
          <button class="btn btn-ghost btn-sm" type="button" id="hdrSampleRes">示例：响应头</button>
          <button class="btn btn-primary btn-sm" type="button" id="hdrCopyJson">复制 JSON</button>
          <button class="btn btn-ghost btn-sm" type="button" id="hdrClear">清空</button>
        </div>
        <div class="alert alert-error" id="hdrError" hidden></div>
        <div class="stat-tiles" id="hdrStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">HEADER FIELDS</span><span class="hint" id="hdrStart"></span></div>
          <div id="hdrTable"></div>
        </div>
        <p class="hint">解析只发生在本机。Authorization、Cookie 等敏感字段会做标记，分享截图前请注意打码。</p>
      </div>`;
    const input = $('#hdrIn', root), err = $('#hdrError', root), stats = $('#hdrStats', root), table = $('#hdrTable', root), startEl = $('#hdrStart', root);
    const EXPLAIN = {
      host: '目标主机名（HTTP/1.1 必填）', 'user-agent': '客户端浏览器或程序标识', accept: '客户端可接受的响应类型', 'accept-language': '期望语言及权重', 'accept-encoding': '可接受的压缩格式',
      'cache-control': '缓存控制策略', cookie: '浏览器携带的 Cookie（可能含会话凭证）', authorization: '认证信息（Bearer / Basic）', 'content-type': '消息体的媒体类型',
      'content-length': '消息体字节长度', connection: '连接管理方式（keep-alive / close）', origin: '跨域请求来源', referer: '发起请求的页面地址',
      'x-forwarded-for': '经代理后的客户端 IP 链', 'x-real-ip': '反向代理传递的真实 IP', server: '服务端软件标识', 'set-cookie': '服务端种下的 Cookie',
      location: '重定向目标地址', etag: '资源版本标识', 'last-modified': '资源最后修改时间', 'strict-transport-security': 'HSTS 强制 HTTPS 策略',
      'content-security-policy': '内容安全策略', 'access-control-allow-origin': 'CORS 允许的来源', vary: '缓存区分请求头的依据', dnt: 'Do Not Track 隐私偏好'
    };
    let parsed = { start: '', headers: {} };
    function run() {
      err.hidden = true;
      const lines = input.value.split(/\r?\n/);
      const first = (lines.shift() || '').trim();
      const rows = [];
      const obj = {};
      lines.forEach((line) => {
        if (!line.trim() || /^\s/.test(line) && rows.length && !line.includes(':')) {
          if (/^\s/.test(line) && rows.length) rows[rows.length - 1].value += ' ' + line.trim();
          return;
        }
        const idx = line.indexOf(':');
        if (idx <= 0) return;
        const name = line.slice(0, idx).trim();
        const value = line.slice(idx + 1).trim();
        if (!/^[A-Za-z0-9-]+$/.test(name)) return;
        rows.push({ name, value });
        const key = name.toLowerCase();
        if (obj[key] == null) obj[key] = value; else obj[key] += ', ' + value;
      });
      parsed = { start: first, headers: obj };
      if (!first && !rows.length) { err.textContent = '没有解析到任何 HTTP 头，请粘贴至少一行形如 Name: value 的内容。'; err.hidden = false; }
      startEl.textContent = first || '（未检测到起始行）';
      const sensitive = rows.some((r) => /^(authorization|cookie|set-cookie|x-api-key)$/i.test(r.name));
      stats.innerHTML = K.statTiles([
        ['FIELDS', String(rows.length), '个头字段'],
        ['START LINE', first ? (first.startsWith('HTTP/') ? '响应' : '请求') : '未知', first ? first.slice(0, 22) : '—'],
        ['SENSITIVE', sensitive ? '发现' : '无', sensitive ? '含凭证，分享请打码' : '未发现敏感头'],
        ['HOST', obj.host || '—', (obj['content-type'] || obj.server || '').slice(0, 24) || '—'],
      ], 1);
      if (!rows.length) {
        table.innerHTML = `<div class="empty-state"><strong>暂无头字段</strong><span>每行一个，例如 Content-Type: application/json</span></div>`;
        return;
      }
      const html = rows.map((r) => {
        const key = r.name.toLowerCase();
        const isSens = /^(authorization|cookie|set-cookie|x-api-key)$/.test(key);
        return `<tr><td class="mono">${esc(r.name)}${isSens ? ' <span class="badge badge-acid">敏感</span>' : ''}</td><td class="mono" style="cursor:pointer" ${K.copyAttrs(r.value, '字段值已复制')}>${esc(r.value)}</td><td class="hint">${esc(EXPLAIN[key] || '—')}</td></tr>`;
      }).join('');
      table.innerHTML = K.table(['字段', '值（点击复制）', '说明'], html);
    }
    input.addEventListener('input', K.debounce(run, 120));
    $('#hdrSampleReq', root).addEventListener('click', () => {
      input.value = 'POST /api/upload HTTP/1.1\nHost: api.example.com\nContent-Type: application/json\nAuthorization: Bearer sk-demo-123456\nOrigin: https://cfi.ccwu.cc\nAccept: application/json\nContent-Length: 42';
      run();
    });
    $('#hdrSampleRes', root).addEventListener('click', () => {
      input.value = 'HTTP/1.1 200 OK\nContent-Type: text/html; charset=utf-8\nCache-Control: public, max-age=0, must-revalidate\nStrict-Transport-Security: max-age=31536000; includeSubDomains\nContent-Security-Policy: default-src \'self\'\nServer: cloudflare\nVary: Accept-Encoding';
      run();
    });
    $('#hdrClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    $('#hdrCopyJson', root).addEventListener('click', () => ctx.copy(JSON.stringify(parsed, null, 2), '已复制解析结果 JSON'));
    K.bindCopy(root, ctx);
    run();
  };

  /* ---------- 端口速查 ---------- */
  BT.port = function (root, ctx) {
    const P = (port, proto, service, cat, desc) => ({ port, proto, service, cat, desc });
    const rows = [
      P(20, 'TCP', 'FTP-DATA', '文件传输', 'FTP 数据传输端口'), P(21, 'TCP', 'FTP', '文件传输', 'FTP 控制连接'), P(22, 'TCP', 'SSH', '远程管理', 'Secure Shell 远程登录与 Git over SSH'),
      P(23, 'TCP', 'Telnet', '远程管理', '明文远程终端，已不推荐'), P(25, 'TCP', 'SMTP', '邮件', '邮件发送与服务器中继'), P(53, 'TCP/UDP', 'DNS', '网络基础', '域名解析，UDP 查询、TCP 区域传输'),
      P(67, 'UDP', 'DHCP Server', '网络基础', 'DHCP 服务端接收请求'), P(68, 'UDP', 'DHCP Client', '网络基础', 'DHCP 客户端接收分配'), P(69, 'UDP', 'TFTP', '文件传输', '简单文件传输协议'),
      P(80, 'TCP', 'HTTP', 'Web', '明文 HTTP 服务默认端口'), P(110, 'TCP', 'POP3', '邮件', '客户端收取邮件'), P(111, 'TCP/UDP', 'RPCbind', '系统服务', 'NFS / RPC 端口映射'),
      P(123, 'UDP', 'NTP', '网络基础', '网络时间同步'), P(135, 'TCP', 'MS RPC', '系统服务', 'Windows RPC 端点映射'), P(137, 'UDP', 'NetBIOS-NS', '系统服务', 'Windows 名称服务'),
      P(139, 'TCP', 'NetBIOS-SSN', '系统服务', 'Windows 文件共享会话'), P(143, 'TCP', 'IMAP', '邮件', 'IMAP 邮件收取'), P(161, 'UDP', 'SNMP', '网络管理', '简单网络管理协议'),
      P(179, 'TCP', 'BGP', '网络基础', '边界网关协议'), P(194, 'TCP', 'IRC', '其他', 'IRC 聊天服务'), P(389, 'TCP/UDP', 'LDAP', '目录服务', '轻量目录访问协议'),
      P(443, 'TCP', 'HTTPS', 'Web', '加密 HTTP 服务默认端口'), P(445, 'TCP', 'SMB', '文件共享', 'Windows 文件与打印共享'), P(465, 'TCP', 'SMTPS', '邮件', 'SSL/TLS 加密 SMTP'),
      P(500, 'UDP', 'IKE', '安全', 'IPsec 密钥交换'), P(514, 'UDP', 'Syslog', '系统服务', '系统日志收集'), P(587, 'TCP', 'SMTP Submission', '邮件', '邮件客户端提交发件'),
      P(636, 'TCP', 'LDAPS', '目录服务', 'LDAP over TLS'), P(873, 'TCP', 'rsync', '文件传输', 'rsync 文件同步'), P(993, 'TCP', 'IMAPS', '邮件', 'IMAP over TLS'),
      P(995, 'TCP', 'POP3S', '邮件', 'POP3 over TLS'), P(1080, 'TCP', 'SOCKS Proxy', '代理', 'SOCKS4/5 代理'), P(1194, 'UDP', 'OpenVPN', '安全', 'OpenVPN 默认端口'),
      P(1433, 'TCP', 'MS SQL Server', '数据库', 'Microsoft SQL Server'), P(1521, 'TCP', 'Oracle DB', '数据库', 'Oracle 数据库监听'), P(1883, 'TCP', 'MQTT', '物联网', 'MQTT 消息队列遥测传输'),
      P(2049, 'TCP', 'NFS', '文件共享', 'Network File System'), P(2375, 'TCP', 'Docker', '容器', 'Docker daemon 明文 API'), P(2376, 'TCP', 'Docker TLS', '容器', 'Docker daemon TLS API'),
      P(3000, 'TCP', 'Dev Server', '开发', 'Node / Next.js 等开发服务常用'), P(3306, 'TCP', 'MySQL', '数据库', 'MySQL / MariaDB 默认端口'), P(3389, 'TCP', 'RDP', '远程管理', 'Windows 远程桌面'),
      P(4000, 'TCP', 'Dev Server', '开发', '常见前端开发 / API 服务'), P(5000, 'TCP', 'Dev / UPnP', '开发', 'Flask、UPnP 等常用端口'), P(5173, 'TCP', 'Vite', '开发', 'Vite 开发服务器默认端口'),
      P(5432, 'TCP', 'PostgreSQL', '数据库', 'PostgreSQL 默认端口'), P(5672, 'TCP', 'AMQP', '消息队列', 'RabbitMQ AMQP'), P(6379, 'TCP', 'Redis', '数据库', 'Redis 默认端口'),
      P(6443, 'TCP', 'Kubernetes API', '容器', 'Kube API Server'), P(7000, 'TCP', 'Dev / Cassandra', '开发', '常见应用与 Cassandra 端口'), P(8000, 'TCP', 'HTTP Alt', 'Web', '常见开发 / 备用 HTTP 服务'),
      P(8080, 'TCP', 'HTTP Proxy', 'Web', 'HTTP 代理与备用 Web 端口'), P(8443, 'TCP', 'HTTPS Alt', 'Web', '备用 HTTPS 端口'), P(8888, 'TCP', 'Jupyter / Proxy', '开发', 'Jupyter Notebook 与常见代理'),
      P(9000, 'TCP', 'Portainer / PHP-FPM', '开发', '应用服务常用端口'), P(9090, 'TCP', 'Prometheus', '监控', 'Prometheus 默认端口'), P(9200, 'TCP', 'Elasticsearch', '数据库', 'Elasticsearch HTTP API'),
      P(11211, 'TCP/UDP', 'Memcached', '数据库', 'Memcached 缓存'), P(27017, 'TCP', 'MongoDB', '数据库', 'MongoDB 默认端口')
    ];
    K.reference(root, ctx, {
      prefix: 'port', placeholder: '搜索端口号或服务名，例如 443、redis、mysql…', searchHint: '端口 / 服务 / 用途',
      heads: ['端口', '协议', '服务', '分类', '说明'],
      rows: rows.map((r) => ({ title: String(r.port), sub: r.service, cat: r.cat, desc: r.desc, search: [r.proto], raw: r })),
      row: (r) => `<tr class="is-copyable" ${K.copyAttrs(r.raw.port + '/' + r.raw.proto.toLowerCase(), '已复制 ' + r.raw.port + '/' + r.raw.proto)}><td class="mono" style="font-weight:700">${r.raw.port}<span class="hint">/${esc(r.raw.proto.toLowerCase())}</span></td><td class="mono">${esc(r.raw.service)}</td><td><span class="badge">${esc(r.raw.proto)}</span></td><td>${esc(r.raw.cat)}</td><td>${esc(r.raw.desc)}</td></tr>`,
      footnote: '点击任意一行可复制「端口/协议」。端口用途可能因服务配置不同而变化，请以实际环境为准。',
    });
    K.bindCopy(root, ctx);
  };

  /* ---------- 域名 / IP WHOIS (RDAP) ---------- */
  BT.rdap = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <form class="form-row" id="rdForm" novalidate>
          <div class="field grow">
            <label class="field-label" for="rdIn">域名或 IP <span>例如 example.com、cloudflare.com、1.1.1.1</span></label>
            <input class="input input-mono" id="rdIn" type="text" value="example.com" placeholder="example.com" spellcheck="false" autocomplete="off">
          </div>
          <button class="btn btn-primary" type="submit" id="rdRun">查询 RDAP</button>
        </form>
        <div class="chip-row">
          <span class="micro-label">QUICK</span>
          <button class="chip" type="button" data-rd="example.com">example.com</button>
          <button class="chip" type="button" data-rd="cloudflare.com">cloudflare.com</button>
          <button class="chip" type="button" data-rd="github.com">github.com</button>
          <button class="chip" type="button" data-rd="1.1.1.1">1.1.1.1</button>
        </div>
        <div class="alert alert-error" id="rdError" hidden></div>
        <div id="rdLoading" hidden><div class="empty-state"><span class="loading-px"><i></i><i></i><i></i></span><strong>正在向 rdap.org 查询公开注册信息…</strong><span>不同注册局的响应速度可能不同</span></div></div>
        <div id="rdResult" hidden>
          <div class="stat-tiles" id="rdStats"></div>
          <div class="kv-grid" id="rdGrid" style="margin-top:12px"></div>
          <div class="result-box" style="margin-top:12px">
            <div class="result-head"><span class="result-title">事件时间线</span><span class="hint" id="rdHandle"></span></div>
            <div id="rdEvents"></div>
          </div>
          <div class="grid-2" style="margin-top:12px">
            <div class="result-box"><div class="result-head"><span class="result-title">名称服务器</span></div><div id="rdNs"></div></div>
            <div class="result-box"><div class="result-head"><span class="result-title">注册商 / 联系人</span></div><div id="rdEntities"></div></div>
          </div>
          <details class="details-box" style="margin-top:12px"><summary>查看原始 RDAP JSON</summary><pre class="result-pre" id="rdRaw" style="margin-top:10px"></pre></details>
        </div>
        <p class="hint">RDAP 是 WHOIS 的标准化替代协议。查询请求由浏览器直接发往 rdap.org，本站不缓存、不记录查询内容。数据以注册局返回为准。</p>
      </div>`;
    const input = $('#rdIn', root), form = $('#rdForm', root), runBtn = $('#rdRun', root);
    const err = $('#rdError', root), loading = $('#rdLoading', root), result = $('#rdResult', root);
    let alive = true, ctrl = null;
    function isIp(s) { return /^(\d{1,3}\.){3}\d{1,3}$/.test(s) || s.indexOf(':') >= 0; }
    function evName(t) {
      const map = { registration: '注册时间', expiration: '到期时间', 'last changed': '最近变更', 'last update of rdap database': 'RDAP 数据库更新', transfer: '转移时间', locked: '锁定时间' };
      return map[String(t).toLowerCase()] || t;
    }
    function fmtDate(v) {
      if (!v) return '—';
      const d = new Date(v);
      if (isNaN(d.getTime())) return v;
      return d.toISOString().slice(0, 10) + ' ' + d.toISOString().slice(11, 16) + ' UTC';
    }
    function entityName(e) {
      const v = e.vcardArray && e.vcardArray[1];
      if (Array.isArray(v)) {
        const fn = v.find((x) => x[0] === 'fn');
        if (fn && fn[3]) return fn[3];
      }
      return e.handle || '未知';
    }
    async function run() {
      if (!alive) return;
      const raw = input.value.trim().replace(/^https?:\/\//, '').split('/')[0];
      if (!raw) { err.textContent = '请输入域名或 IP 地址。'; err.hidden = false; return; }
      err.hidden = true; result.hidden = true; loading.hidden = false; runBtn.disabled = true; runBtn.textContent = '查询中…';
      if (ctrl) ctrl.abort();
      ctrl = new AbortController();
      const url = 'https://rdap.org/' + (isIp(raw) ? 'ip/' : 'domain/') + encodeURIComponent(raw);
      try {
        const res = await ctx.fetchTimeout(url, { signal: ctrl.signal, headers: { Accept: 'application/rdap+json, application/json' } }, 15000);
        if (!res.ok) throw new Error('HTTP ' + res.status + (res.status === 404 ? '（未找到该域名/IP 的 RDAP 记录）' : ''));
        const data = await res.json();
        if (!alive) return;
        const events = Array.isArray(data.events) ? data.events : [];
        const reg = events.find((e) => /registration/i.test(e.eventAction || ''));
        const exp = events.find((e) => /expiration/i.test(e.eventAction || ''));
        const entities = Array.isArray(data.entities) ? data.entities : [];
        const ns = Array.isArray(data.nameservers) ? data.nameservers : [];
        const registrar = entities.find((e) => (e.roles || []).indexOf('registrar') >= 0);
        const status = Array.isArray(data.status) ? data.status : [];
        $('#rdStats', root).innerHTML = K.statTiles([
          ['NAME', data.ldhName || data.handle || raw, (data.objectClassName || (isIp(raw) ? 'ip network' : 'domain')).toUpperCase()],
          ['REGISTERED', reg ? fmtDate(reg.eventDate).slice(0, 10) : '—', '注册日期'],
          ['EXPIRES', exp ? fmtDate(exp.eventDate).slice(0, 10) : '—', exp ? '到期日期' : '无到期数据'],
          ['STATUS', String(status.length), (status[0] || 'active').toLowerCase()],
        ], 0);
        $('#rdGrid', root).innerHTML = K.kv([
          ['Handle', data.handle || '—'],
          ['对象类型', data.objectClassName || '—'],
          ['注册商', registrar ? entityName(registrar) : '—'],
          ['名称服务器', ns.length ? ns.map((n) => n.ldhName).filter(Boolean).join(', ') : '—'],
          ['DNSSEC', data.secureDNS ? (data.secureDNS.delegationSigned ? '已签名' : '未签名') : '—'],
          ['国家 / 区域', data.country || (data.startAddress ? data.startAddress + ' – ' + data.endAddress : '—')],
        ], true);
        $('#rdHandle', root).textContent = data.handle ? 'HANDLE ' + data.handle : '';
        $('#rdEvents', root).innerHTML = events.length
          ? K.table(['事件', '时间 (UTC)'], events.map((e) => `<tr><td>${esc(evName(e.eventAction))}</td><td class="mono">${esc(fmtDate(e.eventDate))}</td></tr>`).join(''))
          : '<p class="hint">该记录未提供事件时间线。</p>';
        $('#rdNs', root).innerHTML = ns.length
          ? ns.map((n) => `<div class="unit-line"><strong>${esc(n.ldhName || '—')}</strong></div>`).join('')
          : '<p class="hint">未提供名称服务器。</p>';
        $('#rdEntities', root).innerHTML = entities.length
          ? entities.slice(0, 8).map((e) => `<div class="unit-line"><strong>${esc(entityName(e))}</strong><span>${esc((e.roles || []).join(', '))}</span></div>`).join('')
          : '<p class="hint">未提供联系人实体。</p>';
        $('#rdRaw', root).textContent = JSON.stringify(data, null, 2);
        result.hidden = false;
      } catch (e2) {
        if (!alive) return;
        err.textContent = 'RDAP 查询失败：' + (e2 && e2.message ? e2.message : '网络错误') + '。可能是网络不可达、注册局未开放跨域，或查询频率受限。';
        err.hidden = false;
      } finally {
        if (alive) { loading.hidden = true; runBtn.disabled = false; runBtn.textContent = '查询 RDAP'; }
      }
    }
    form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-rd]') : null;
      if (chip) { input.value = chip.dataset.rd; run(); }
    });
    run();
    return () => { alive = false; if (ctrl) ctrl.abort(); };
  };
})();
/* ==========================================================================
   cfi.ccwu.cc — v2.1 Net Box additions (ipv4, subnet, cidrmerge, dnslookup)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  function parseIpv4(raw) {
    const s = String(raw || '').trim();
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
    if (!m) return null;
    const p = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
    if (p.some((x, i) => x < 0 || x > 255 || String(x) !== m[i + 1])) return null;
    return ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3];
  }
  function ipToStr(n) {
    n = n >>> 0;
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  }
  function toUint(n) { return Number(n) >>> 0; }
  function parseCidr(raw, defaultPrefix) {
    const s = String(raw || '').trim();
    const m = /^([^/\s]+)(?:\/(\d{1,2}))?$/.exec(s);
    if (!m) return null;
    const ip = parseIpv4(m[1]);
    if (ip === null) return null;
    const prefix = m[2] == null ? (defaultPrefix == null ? 32 : defaultPrefix) : Number(m[2]);
    if (!(prefix >= 0 && prefix <= 32)) return null;
    const mask = prefix === 0 ? 0 : (0xFFFFFFFF << (32 - prefix)) >>> 0;
    const network = toUint(ip & mask);
    const broadcast = toUint(network | (~mask >>> 0));
    return { ip, prefix, mask, network, broadcast };
  }
  function reservedInfo(ip) {
    const ranges = [
      ['0.0.0.0', 8, '「本网络」保留地址'], ['10.0.0.0', 8, 'A 类私有网络（RFC 1918）'],
      ['100.64.0.0', 10, '运营商级 NAT（CGNAT，RFC 6598）'], ['127.0.0.0', 8, '本机回环地址'],
      ['169.254.0.0', 16, '链路本地地址（APIPA）'], ['172.16.0.0', 12, 'B 类私有网络（RFC 1918）'],
      ['192.0.0.0', 24, 'IETF 协议保留'], ['192.0.2.0', 24, '文档示例网段 TEST-NET-1'],
      ['192.88.99.0', 24, '6to4 中继任播（已弃用）'], ['192.168.0.0', 16, 'C 类私有网络（RFC 1918）'],
      ['198.18.0.0', 15, '网络设备基准测试'], ['198.51.100.0', 24, '文档示例网段 TEST-NET-2'],
      ['203.0.113.0', 24, '文档示例网段 TEST-NET-3'], ['224.0.0.0', 4, '组播地址（D 类）'],
      ['240.0.0.0', 4, '保留地址（E 类）'], ['255.255.255.255', 32, '受限广播地址'],
    ];
    for (const [base, p, label] of ranges) {
      const c = parseCidr(base + '/' + p);
      if (c && ip >= c.network && ip <= c.broadcast) return label;
    }
    return '公网单播地址';
  }

  /* ---------- IPv4 address toolkit ---------- */
  BT.ipv4 = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="ivIn">IPv4 地址或 32 位整数 <span>支持点分十进制、整数、0x 十六进制</span></label><input class="input input-mono input-lg" id="ivIn" type="text" value="192.168.1.10" spellcheck="false" autocomplete="off"></div>
          <button class="btn btn-primary" type="button" id="ivCopy">复制 IPv4</button>
        </div>
        <div class="chip-row"><span class="micro-label">示例</span><button class="chip" type="button" data-iv="192.168.1.10">192.168.1.10</button><button class="chip" type="button" data-iv="10.0.0.1">10.0.0.1</button><button class="chip" type="button" data-iv="8.8.8.8">8.8.8.8</button><button class="chip" type="button" data-iv="3232235777">3232235777</button><button class="chip" type="button" data-iv="0x7F000001">0x7F000001</button><button class="chip" type="button" data-iv="203.0.113.7">203.0.113.7</button></div>
        <div class="alert alert-error" id="ivError" hidden></div>
        <div class="stat-tiles" id="ivStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">地址换算</span><span class="hint">点击任意行复制</span></div><div id="ivGrid"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">地址属性</span></div><div id="ivAttr"></div></div>
        </div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">32 位二进制视图</span><span class="hint">按字节分组 · 网络位 / 主机位一眼看懂</span></div>
          <div class="hex-bytes" id="ivBits"></div>
        </div>
        <div class="alert alert-info">IPv4 本质上是一个 32 位无符号整数：点分十进制只是方便人阅读的写法。整数形式常被用于数据库存储、访问控制与 CIDR 计算。</div>
      </div>`;
    const input = $('#ivIn', root), err = $('#ivError', root), stats = $('#ivStats', root), grid = $('#ivGrid', root), attr = $('#ivAttr', root), bits = $('#ivBits', root);

    function parseAny(raw) {
      const s = String(raw || '').trim();
      if (!s) return null;
      let n = parseIpv4(s);
      if (n !== null) return n;
      if (/^0x[0-9a-f]+$/i.test(s)) { n = parseInt(s, 16); return Number.isFinite(n) && n >= 0 && n <= 0xFFFFFFFF ? n >>> 0 : null; }
      if (/^\d+$/.test(s)) { n = Number(s); return Number.isSafeInteger(n) && n >= 0 && n <= 0xFFFFFFFF ? n >>> 0 : null; }
      return null;
    }
    function render() {
      err.hidden = true;
      const n = parseAny(input.value);
      if (n === null) {
        err.textContent = '请输入合法的 IPv4 地址（如 192.168.1.10）或 0 – 4294967295 的整数。';
        err.hidden = false; stats.innerHTML = ''; grid.innerHTML = ''; attr.innerHTML = ''; bits.innerHTML = '';
        return;
      }
      const ip = ipToStr(n);
      const first = (n >>> 24) & 255;
      const cls = first === 0 ? '保留（0/8）' : first === 127 ? '回环（127/8）' : first < 128 ? 'A 类' : first < 192 ? 'B 类' : first < 224 ? 'C 类' : first < 240 ? 'D 类（组播）' : 'E 类（保留）';
      const clsMask = first < 128 ? '/8' : first < 192 ? '/16' : first < 224 ? '/24' : '无分类掩码';
      const reversed = ip.split('.').reverse().join('.') + '.in-addr.arpa';
      const kind = reservedInfo(n);
      const hex = '0x' + n.toString(16).toUpperCase().padStart(8, '0');
      const bin = n.toString(2).padStart(32, '0');
      stats.innerHTML = K.statTiles([
        ['IPv4 地址', ip, '点分十进制'],
        ['32 位整数', String(n), '大端无符号整数'],
        ['地址类别', cls, clsMask],
        ['地址范围', kind, kind.includes('私有') ? '仅限内网使用' : kind.includes('公网') ? '全球可路由' : '特殊用途'],
      ], 0);
      const rows = [
        ['点分十进制', ip], ['32 位无符号整数', String(n)], ['十六进制', hex],
        ['八进制', '0' + n.toString(8)], ['32 位二进制', bin], ['PTR 反向域名', reversed],
        ['IPv6 映射地址', '::ffff:' + ip], ['URL 十进制', 'http://' + n + '/'],
      ];
      grid.innerHTML = rows.map(([k, v]) => `<div class="unit-line" ${K.copyAttrs(v, '已复制 ' + k)}><span>${esc(k)}</span><strong class="mono" style="cursor:pointer">${esc(v)}</strong></div>`).join('');
      attr.innerHTML = K.kv([
        ['类别', cls], ['默认掩码', clsMask], ['用途', kind],
        ['首字节', String(first)], ['是否私有', (kind.includes('私有') || kind.includes('回环') || kind.includes('链路本地')) ? '是' : '否'],
        ['是否组播', first >= 224 && first <= 239 ? '是' : '否'],
      ], true);
      bits.innerHTML = ip.split('.').map((o) => `<span class="hex-byte mono" title="${o} = ${Number(o).toString(2).padStart(8, '0')}">${Number(o).toString(2).padStart(8, '0')}</span>`).join('');
    }
    input.addEventListener('input', K.debounce(render, 90));
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-iv]') : null;
      if (!b) return;
      input.value = b.dataset.iv; render();
    });
    $('#ivCopy', root).addEventListener('click', () => {
      const n = parseAny(input.value);
      if (n === null) { ctx.toast('请先输入合法的 IPv4 地址'); return; }
      ctx.copy(ipToStr(n), 'IPv4 地址已复制');
    });
    K.bindCopy(root, ctx);
    render();
  };

  /* ---------- Subnet splitter ---------- */
  BT.subnet = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="snBase">基础网段（IP / 前缀）<span>例如 192.168.1.0/24</span></label><input class="input input-mono input-lg" id="snBase" type="text" value="192.168.1.0/24" spellcheck="false" autocomplete="off"></div>
          <div class="field field-narrow"><label class="field-label" for="snCount">等分为</label><select class="select" id="snCount"><option value="2">2 个子网</option><option value="4" selected>4 个子网</option><option value="8">8 个子网</option><option value="16">16 个子网</option><option value="32">32 个子网</option><option value="64">64 个子网</option></select></div>
          <button class="btn btn-primary" type="button" id="snCopy">复制子网列表</button>
        </div>
        <div class="chip-row"><span class="micro-label">示例</span><button class="chip" type="button" data-sn="192.168.1.0/24|4">192.168.1.0/24 ×4</button><button class="chip" type="button" data-sn="10.0.0.0/8|16">10.0.0.0/8 ×16</button><button class="chip" type="button" data-sn="172.16.0.0/16|8">172.16.0.0/16 ×8</button><button class="chip" type="button" data-sn="203.0.113.0/24|2">203.0.113.0/24 ×2</button></div>
        <div class="alert alert-error" id="snError" hidden></div>
        <div class="stat-tiles" id="snStats"></div>
        <div class="result-box"><div class="result-head"><span class="result-title">子网列表</span><span class="hint">点击任意行复制 CIDR</span></div><div id="snTable"></div></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">二进制掩码</span></div><div class="kv-grid kv-grid-2" id="snMask"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">使用提示</span></div>
            <ul class="plain-list">
              <li>每等分一次，前缀长度 +1；例如 /24 分成 4 个子网后变成 /26。</li>
              <li>/31 常用于点对点链路，/32 表示单个主机地址，这两种情况不扣除网络地址与广播地址。</li>
              <li>第一个可用地址通常给网关，最后一个可用地址可留给广播或备用。</li>
            </ul>
          </div>
        </div>
      </div>`;
    const baseEl = $('#snBase', root), countEl = $('#snCount', root), err = $('#snError', root), stats = $('#snStats', root), tableEl = $('#snTable', root), maskEl = $('#snMask', root);

    function render() {
      err.hidden = true;
      const c = parseCidr(baseEl.value, 24);
      if (!c) { err.textContent = '请输入合法的 IPv4 网段，例如 192.168.1.0/24。'; err.hidden = false; stats.innerHTML = ''; tableEl.innerHTML = ''; maskEl.innerHTML = ''; return; }
      const count = Number(countEl.value);
      const bits = Math.log2(count);
      const newPrefix = c.prefix + bits;
      if (newPrefix > 32) { err.textContent = `/${c.prefix} 最多只能等分为 ${Math.pow(2, 32 - c.prefix)} 个子网，无法分成 ${count} 个。`; err.hidden = false; stats.innerHTML = ''; tableEl.innerHTML = ''; maskEl.innerHTML = ''; return; }
      const step = Math.pow(2, 32 - newPrefix);
      const totalAddr = Math.pow(2, 32 - c.prefix);
      const usable = newPrefix >= 31 ? step : Math.max(0, step - 2);
      const newMask = newPrefix === 0 ? 0 : (0xFFFFFFFF << (32 - newPrefix)) >>> 0;
      const rows = [];
      let csv = '';
      for (let i = 0; i < count; i++) {
        const net = c.network + i * step;
        const bcast = net + step - 1;
        const firstHost = newPrefix >= 31 ? net : net + 1;
        const lastHost = newPrefix >= 31 ? bcast : bcast - 1;
        const cidr = ipToStr(net) + '/' + newPrefix;
        csv += cidr + '\n';
        const range = usable > 0 ? ipToStr(firstHost) + ' – ' + ipToStr(lastHost) : '无可用主机地址';
        rows.push(`<tr class="is-copyable" ${K.copyAttrs(cidr, '已复制 ' + cidr)}><td class="mono">${i + 1}</td><td class="mono"><strong>${cidr}</strong></td><td class="mono">${ipToStr(net)}</td><td class="mono">${range}</td><td class="mono">${ipToStr(bcast)}</td><td class="mono">${usable}</td></tr>`);
      }
      stats.innerHTML = K.statTiles([
        ['原始网段', ipToStr(c.network) + '/' + c.prefix, `共 ${totalAddr.toLocaleString('en-US')} 个地址`],
        ['新前缀', '/' + newPrefix, '子网掩码 ' + ipToStr(newMask)],
        ['子网数量', String(count), '等分大小'],
        ['每子网可用主机', String(usable), newPrefix >= 31 ? '点对点 / 单主机' : '地址数减 2'],
      ], 1);
      tableEl.innerHTML = K.table(['#', '子网 CIDR', '网络地址', '可用主机范围', '广播地址', '主机数'], rows.join(''), '');
      const binMask = newMask.toString(2).padStart(32, '0').match(/.{8}/g).join('.');
      const wildcard = (~newMask >>> 0);
      maskEl.innerHTML = K.kv([
        ['子网掩码', ipToStr(newMask)], ['反掩码（通配符）', ipToStr(wildcard)],
        ['前缀长度', '/' + newPrefix], ['二进制掩码', binMask],
      ], true);
      $('#snCopy', root).onclick = () => ctx.copy(csv.trim(), '子网列表已复制');
    }
    baseEl.addEventListener('input', K.debounce(render, 100));
    countEl.addEventListener('change', render);
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-sn]') : null;
      if (!b) return;
      const [base, cnt] = b.dataset.sn.split('|');
      baseEl.value = base; countEl.value = cnt; render();
    });
    K.bindCopy(root, ctx);
    render();
  };

  /* ---------- CIDR aggregator ---------- */
  function rangeToCidrs(start, end) {
    const out = [];
    let cur = start;
    let guard = 0;
    while (cur <= end && guard++ < 4096) {
      let best = 32;
      for (let p = 0; p <= 32; p++) {
        const size = Math.pow(2, 32 - p);
        if (cur % size === 0 && cur + size - 1 <= end) { best = p; break; }
      }
      const size = Math.pow(2, 32 - best);
      out.push({ start: cur, end: cur + size - 1, cidr: ipToStr(cur) + '/' + best });
      cur += size;
    }
    return out;
  }
  function parseRangeLine(raw) {
    let s = String(raw || '').trim();
    if (!s || s.startsWith('#')) return null;
    s = s.replace(/\s*-\s*/g, '-');
    const rm = /^([^-\s]+)-([^-\s]+)$/.exec(s);
    if (rm) {
      const a = parseIpv4(rm[1]), b = parseIpv4(rm[2]);
      if (a === null || b === null) throw new Error('无法识别：' + raw);
      if (a > b) throw new Error('范围起点大于终点：' + raw);
      return { start: a, end: b };
    }
    const c = parseCidr(s, 32);
    if (!c) throw new Error('无法识别：' + raw);
    return { start: c.network, end: c.broadcast };
  }
  BT.cidrmerge = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field"><label class="field-label" for="cmgIn">CIDR 或 IP 范围列表 <span>每行一条，支持 a.b.c.d/n 与 a.b.c.d - a.b.c.d</span></label><textarea class="textarea textarea-mono textarea-lg" id="cmgIn" spellcheck="false">192.168.1.0/25
192.168.1.128/25
10.0.0.0/24
10.0.1.0/24
10.0.2.0/24
172.16.5.0 - 172.16.5.255</textarea></div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="cmgCopy">复制合并结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="cmgSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="cmgClear">清空</button>
        </div>
        <div class="alert alert-error" id="cmgError" hidden></div>
        <div class="stat-tiles" id="cmgStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">合并后的 CIDR</span><span class="hint">点击复制单行</span></div><pre class="result-pre" id="cmgOut">—</pre></div>
          <div class="result-box"><div class="result-head"><span class="result-title">合并明细</span></div><div id="cmgTable"></div></div>
        </div>
        <div class="alert alert-info">合并逻辑：先把 CIDR / 范围转换为起止区间，再把重叠或相邻（相差 1）的区间合并，最后重新切分为最简 CIDR 列表。可用于整理防火墙白名单、路由汇总与日志 IP 段。</div>
      </div>`;
    const input = $('#cmgIn', root), err = $('#cmgError', root), stats = $('#cmgStats', root), out = $('#cmgOut', root), table = $('#cmgTable', root);
    const SAMPLE = '192.168.1.0/25\n192.168.1.128/25\n10.0.0.0/24\n10.0.1.0/24\n10.0.2.0/24\n172.16.5.0 - 172.16.5.255';
    let lastText = '';
    function render() {
      err.hidden = true;
      const lines = input.value.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
      if (!lines.length) { err.textContent = '请至少输入一条 CIDR 或 IP 范围。'; err.hidden = false; stats.innerHTML = ''; out.textContent = '—'; table.innerHTML = ''; lastText = ''; return; }
      const ranges = [];
      try {
        lines.forEach((l) => ranges.push(parseRangeLine(l)));
      } catch (e) {
        err.textContent = e.message; err.hidden = false; stats.innerHTML = ''; out.textContent = '—'; table.innerHTML = ''; lastText = ''; return;
      }
      ranges.sort((a, b) => a.start - b.start || a.end - b.end);
      const merged = [];
      ranges.forEach((r) => {
        const last = merged[merged.length - 1];
        if (last && r.start <= last.end + 1) { if (r.end > last.end) last.end = r.end; }
        else merged.push({ start: r.start, end: r.end });
      });
      const cidrs = [];
      merged.forEach((m) => { rangeToCidrs(m.start, m.end).forEach((c) => cidrs.push(c)); });
      let total = 0; cidrs.forEach((c) => { total += c.end - c.start + 1; });
      lastText = cidrs.map((c) => c.cidr).join('\n');
      out.textContent = lastText;
      stats.innerHTML = K.statTiles([
        ['输入条目', String(lines.length), 'CIDR / 范围'],
        ['合并后 CIDR', String(cidrs.length), `原始 ${lines.length} 条`],
        ['合并后区间', String(merged.length), '连续地址段'],
        ['覆盖地址数', total.toLocaleString('en-US'), '去重后的 IP 总数'],
      ], 1);
      table.innerHTML = K.table(['#', 'CIDR', '起始 IP', '结束 IP', '地址数'], cidrs.map((c, i) => `<tr class="is-copyable" ${K.copyAttrs(c.cidr, '已复制 ' + c.cidr)}><td class="mono">${i + 1}</td><td class="mono"><strong>${c.cidr}</strong></td><td class="mono">${ipToStr(c.start)}</td><td class="mono">${ipToStr(c.end)}</td><td class="mono">${c.end - c.start + 1}</td></tr>`).join(''), '');
    }
    input.addEventListener('input', K.debounce(render, 160));
    $('#cmgCopy', root).addEventListener('click', () => { if (lastText) ctx.copy(lastText, '合并结果已复制'); else ctx.toast('还没有可复制的结果'); });
    $('#cmgSample', root).addEventListener('click', () => { input.value = SAMPLE; render(); });
    $('#cmgClear', root).addEventListener('click', () => { input.value = ''; render(); input.focus(); });
    K.bindCopy(root, ctx);
    render();
  };

  /* ---------- Batch DNS lookup ---------- */
  BT.dnslookup = async function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="field"><label class="field-label" for="bdlIn">域名列表 <span>每行一个域名，最多 20 个</span></label><textarea class="textarea textarea-mono textarea-lg" id="bdlIn" spellcheck="false" placeholder="example.com&#10;cloudflare.com&#10;cfi.ccwu.cc">example.com
cloudflare.com
cfi.ccwu.cc</textarea></div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="bdlType">记录类型</label><select class="select select-sm" id="bdlType"><option value="A" selected>A</option><option value="AAAA">AAAA</option><option value="CNAME">CNAME</option><option value="MX">MX</option><option value="TXT">TXT</option><option value="NS">NS</option><option value="CAA">CAA</option></select></div>
          <button class="btn btn-primary" type="button" id="bdlGo">开始批量查询</button>
          <button class="btn btn-ghost btn-sm" type="button" id="bdlSample">恢复示例</button>
        </div>
        <div class="alert alert-error" id="bdlError" hidden></div>
        <div class="stat-tiles" id="bdlStats"></div>
        <div class="result-box"><div class="result-head"><span class="result-title">查询结果</span><span class="hint" id="bdlMeta">尚未查询</span></div><div id="bdlTable"><div class="empty-state"><strong>点击「开始批量查询」</strong><span>查询会优先直连 Cloudflare DoH，直连受阻时自动回退到本站同源 Worker 代查，不长期保存查询内容。</span></div></div></div>
        <div class="alert alert-info">本工具优先通过 Cloudflare DNS-over-HTTPS 批量查询公开 DNS 记录，直连受阻时经本站 Worker（<code>/api/domain/doh</code>）同源代查；浏览器逐行请求，避免触发公共接口的并发限制，域名数量较多时请耐心等待。</div>
      </div>`;
    const input = $('#bdlIn', root), typeEl = $('#bdlType', root), go = $('#bdlGo', root), err = $('#bdlError', root), stats = $('#bdlStats', root), tableWrap = $('#bdlTable', root), meta = $('#bdlMeta', root);
    let running = false, stopped = false;
    const DOH_PROXY = '/api/domain/doh';
    let directCool = 0;
    root.addEventListener('pagehide', () => { stopped = true; });
    async function fetchDohJson(url, ms) {
      const res = await ctx.fetchTimeout(url, { headers: { Accept: 'application/dns-json' }, cache: 'no-store' }, ms);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (!data || typeof data.Status !== 'number') throw new Error('响应格式异常');
      return data;
    }
    async function lookup(domain, type) {
      let directErr = null;
      if (Date.now() >= directCool) {
        try {
          const url = 'https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(domain) + '&type=' + encodeURIComponent(type) + '&ct=application/dns-json';
          return { data: await fetchDohJson(url, 3200), via: 'direct' };
        } catch (e) { directErr = e; }
      }
      try {
        const url = DOH_PROXY + '?name=' + encodeURIComponent(domain) + '&type=' + encodeURIComponent(type) + '&resolver=cloudflare';
        const data = await fetchDohJson(url, 12000);
        if (directErr) directCool = Date.now() + 60000;
        return { data, via: 'proxy' };
      } catch (e) {
        throw new Error(directErr ? '直连与同源兜底均不可用' : (e && e.message ? e.message : '网络错误'));
      }
    }
    async function run() {
      if (running) return;
      err.hidden = true;
      const domains = input.value.split(/[\s,，;；]+/).map((s) => s.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase()).filter(Boolean);
      const uniq = Array.from(new Set(domains));
      if (!uniq.length) { err.textContent = '请至少输入一个域名。'; err.hidden = false; return; }
      if (uniq.length > 20) { err.textContent = '一次最多查询 20 个域名，请精简列表后重试。'; err.hidden = false; return; }
      const type = typeEl.value;
      running = true; stopped = false; go.disabled = true; go.textContent = '查询中…';
      const started = performance.now();
      const rows = []; let okCount = 0, failCount = 0, proxyCount = 0;
      try {
        for (const d of uniq) {
          if (stopped) break;
          try {
            const out = await lookup(d, type);
            const data = out.data;
            const status = data.Status === 0 ? 'NOERROR' : data.Status === 3 ? 'NXDOMAIN' : 'STATUS ' + data.Status;
            const values = (data.Answer || []).map((a) => String(a.data).trim());
            const noAnswer = status === 'NOERROR' && !values.length;
            if (values.length || status === 'NOERROR') okCount++; else failCount++;
            if (out.via === 'proxy') proxyCount++;
            rows.push({ d, status, values: values.length ? values : (noAnswer ? ['（无该类型记录）'] : ['查询失败']), ok: values.length > 0, via: out.via });
          } catch (e) {
            failCount++;
            rows.push({ d, status: 'ERROR', values: ['查询失败：' + (e && e.message ? e.message : '网络错误')], ok: false, via: '' });
          }
          meta.textContent = `已完成 ${rows.length}/${uniq.length}`;
        }
      } finally {
        running = false; go.disabled = false; go.textContent = '开始批量查询';
      }
      const ms = Math.round(performance.now() - started);
      stats.innerHTML = K.statTiles([
        ['查询域名', String(uniq.length), type + ' 记录'],
        ['成功返回', String(rows.filter((r) => r.ok).length), '含解析结果'],
        ['异常 / 无记录', String(rows.length - rows.filter((r) => r.ok).length), '请核对域名或类型'],
        ['耗时', ms + ' ms', '顺序请求'],
      ], 1);
      meta.textContent = `共 ${rows.length} 个域名 · ${type} 记录 · ${ms} ms` + (proxyCount ? ` · 同源兜底 ${proxyCount} 个` : '');
      tableWrap.innerHTML = K.table(['域名', '状态', '记录值（点击复制）', '结果'], rows.map((r) => `<tr><td class="mono"><strong>${esc(r.d)}</strong></td><td><span class="badge${r.status === 'NOERROR' ? ' badge-acid' : ''}">${esc(r.status)}</span></td><td class="mono">${r.values.map((v) => `<div class="is-copyable" ${K.copyAttrs(v, '已复制记录值')} style="cursor:pointer">${esc(v)}</div>`).join('')}</td><td>${r.ok ? '<span class="check-line is-ok"><span class="check-icon">✓</span></span>' : '<span class="check-line is-warn"><span class="check-icon">!</span></span>'}${r.via === 'proxy' ? '<div class="hint">同源兜底</div>' : ''}</td></tr>`).join(''), '');
    }
    go.addEventListener('click', run);
    $('#bdlSample', root).addEventListener('click', () => { input.value = 'example.com\ncloudflare.com\ncfi.ccwu.cc'; });
    K.bindCopy(root, ctx);
    await run();
  };
})();