/* Net Box tools: ip / dns / speed / ua / cidr / urlparse / port. Own implementation. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  /* ---------- shared helpers ---------- */
  function fetchTimeout(url, opts, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms || 10000);
    const o = Object.assign({}, opts || {}, { signal: ctrl.signal });
    return fetch(url, o).finally(() => clearTimeout(timer));
  }
  const isIPv4 = (s) => {
    const p = String(s).trim().split('.');
    return p.length === 4 && p.every((x) => /^\d{1,3}$/.test(x) && Number(x) <= 255 && String(Number(x)) === String(Number(x)));
  };
  const isIPv6 = (s) => /^[0-9a-fA-F:]+$/.test(String(s).trim()) && String(s).includes(':') &&
    String(s).split(':').length >= 3;
  const isIP = (s) => isIPv4(s) || isIPv6(s);

  /* ================= 1. IP 查询 ================= */
  window.BOX_TOOLS.ip = function (root, T) {
    const inp = T.input('text', '输入任意 IPv4 / IPv6 地址，如 8.8.8.8（留空查本机）');
    const err = T.errorBox();
    const out = T.h('div', { class: 'stack' });
    const status = T.h('span', { class: 'hint', text: '正在查询本机公网 IP…' });
    let lastText = '';

    async function lookup(ip) {
      err.clear();
      status.textContent = '正在查询 ' + ip + ' …';
      try {
        const r = await fetchTimeout('https://ipwho.is/' + encodeURIComponent(ip), {}, 12000);
        if (!r.ok) throw new Error('接口返回 HTTP ' + r.status);
        const d = await r.json();
        if (!d || d.success === false) {
          throw new Error((d && d.message) || '该地址无归属地数据（可能是内网/保留地址）');
        }
        const conn = d.connection || {};
        const tz = d.timezone || {};
        const loc = [d.country, d.region, d.city].filter(Boolean).join(' · ');
        const rows = [
          ['IP 地址', d.ip || ip],
          ['地址类型', d.type || (isIPv6(ip) ? 'IPv6' : 'IPv4')],
          ['归属地', ((d.flag && d.flag.emoji) ? d.flag.emoji + ' ' : '') + (loc || '未知')],
          ['洲 / 国家代码', [d.continent, d.country_code].filter(Boolean).join(' / ') || '-'],
          ['运营商 ISP', conn.isp || '-'],
          ['组织', conn.org || '-'],
          ['ASN', conn.asn ? 'AS' + conn.asn : '-'],
          ['ASN 域名', conn.domain || '-'],
          ['时区', [tz.id, tz.abbr, tz.utc].filter(Boolean).join(' · ') || '-'],
          ['经纬度', (d.latitude != null && d.longitude != null) ? d.latitude + ', ' + d.longitude : '-'],
          ['邮编 / 首都', [d.postal, d.capital].filter(Boolean).join(' / ') || '-'],
          ['拨号区号', d.calling_code ? '+' + d.calling_code : '-'],
        ];
        lastText = rows.map(([k, v]) => k + '：' + v).join('\n');
        out.innerHTML = '';
        out.appendChild(T.h('div', { class: 'big-display', text: d.ip || ip }));
        out.appendChild(T.kvTable(rows));
        out.appendChild(T.h('div', { class: 'row wrap' }, [
          T.copyBtn(() => lastText, '复制全部结果'),
          T.copyBtn(() => d.ip || ip, '复制 IP'),
          (d.latitude != null) ? T.btn('在地图中查看', 'btn-ghost btn-sm', () =>
            window.open('https://www.openstreetmap.org/?mlat=' + d.latitude + '&mlon=' + d.longitude + '#map=10/' + d.latitude + '/' + d.longitude, '_blank', 'noopener')) : null,
        ]));
        status.textContent = '查询完成 · 数据来自 ipwho.is 公开接口，归属地为注册地口径，仅供参考';
      } catch (e) {
        status.textContent = '';
        err.show('查询失败：' + (e.name === 'AbortError' ? '请求超时，请检查网络后重试' : e.message) +
          '。若你在代理/防火墙后，接口可能被拦截，可换个网络再试。');
      }
    }

    async function lookupSelf() {
      err.clear();
      status.textContent = '正在获取本机公网 IP…';
      const endpoints = ['https://api.ipify.org?format=json', 'https://api64.ipify.org?format=json'];
      let ip = null, lastErr = null;
      for (const u of endpoints) {
        try {
          const r = await fetchTimeout(u, {}, 8000);
          if (!r.ok) throw new Error('HTTP ' + r.status);
          const d = await r.json();
          if (d && d.ip) { ip = d.ip; break; }
        } catch (e) { lastErr = e; }
      }
      if (!ip) {
        status.textContent = '';
        err.show('获取本机公网 IP 失败（' + (lastErr ? lastErr.message : '未知错误') +
          '）。可能是网络或代理拦截了 ipify 接口；你也可以在上方手动输入任意 IP 查询。');
        return;
      }
      inp.value = ip;
      lookup(ip);
    }

    const queryBtn = T.btn('查询', 'btn-primary', () => {
      const v = inp.value.trim();
      if (!v) { lookupSelf(); return; }
      if (!isIP(v)) { err.show('请输入合法的 IPv4 或 IPv6 地址，如 8.8.8.8 或 2001:4860:4860::8888'); return; }
      lookup(v);
    });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') queryBtn.click(); });

    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        queryBtn,
        T.btn('查本机 IP', 'btn-ghost', lookupSelf),
        T.btn('示例 8.8.8.8', 'btn-ghost btn-sm', () => { inp.value = '8.8.8.8'; lookup('8.8.8.8'); }),
        T.btn('示例 1.1.1.1', 'btn-ghost btn-sm', () => { inp.value = '1.1.1.1'; lookup('1.1.1.1'); }),
      ]),
      status,
    ]));
    root.appendChild(T.field('IP 地址', inp, '打开页面会自动查本机公网 IP；也可以输入任意地址回车查询'));
    root.appendChild(err.el);
    root.appendChild(out);
    lookupSelf();
  };

  /* ================= 2. DNS 检测 ================= */
  window.BOX_TOOLS.dns = function (root, T) {
    const TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA', 'PTR', 'SRV'];
    const TYPE_NAME = { 1: 'A', 2: 'NS', 5: 'CNAME', 6: 'SOA', 12: 'PTR', 15: 'MX', 16: 'TXT', 28: 'AAAA', 33: 'SRV', 257: 'CAA' };
    const RCODE = { 0: 'NOERROR（正常）', 1: 'FORMERR（格式错误）', 2: 'SERVFAIL（服务器失败）', 3: 'NXDOMAIN（域名不存在）', 5: 'REFUSED（被拒绝）' };
    const RESOLVERS = [
      { name: 'Cloudflare', url: (n, t) => 'https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(n) + '&type=' + t, headers: { accept: 'application/dns-json' } },
      { name: 'Google', url: (n, t) => 'https://dns.google/resolve?name=' + encodeURIComponent(n) + '&type=' + t },
      { name: 'AliDNS', url: (n, t) => 'https://dns.alidns.com/resolve?name=' + encodeURIComponent(n) + '&type=' + t },
    ];
    const inp = T.input('text', '输入域名，如 example.com', 'example.com');
    const typeSeg = T.seg(TYPES, 'A');
    const err = T.errorBox();
    const out = T.h('div', { class: 'stack' });
    const status = T.h('span', { class: 'hint' });
    let lastText = '';

    async function queryOne(res, name, type) {
      const t0 = performance.now();
      const r = await fetchTimeout(res.url(name, type), res.headers ? { headers: res.headers } : {}, 10000);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      return { res: res.name, ms: Math.round(performance.now() - t0), status: d.Status, answers: d.Answer || [] };
    }

    async function run() {
      let name = inp.value.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
      const type = typeSeg.get();
      err.clear(); out.innerHTML = '';
      if (!name) { err.show('请输入要查询的域名，如 example.com'); return; }
      if (!/^[a-zA-Z0-9_.*-]+$/.test(name)) { err.show('域名格式不正确，请只输入域名本身，不要带路径或空格'); return; }
      inp.value = name;
      status.textContent = '正在并行查询三家解析器…';
      const settled = await Promise.allSettled(RESOLVERS.map((r) => queryOne(r, name, type)));
      status.textContent = '';
      const results = settled.map((s, i) => s.status === 'fulfilled' ? s.value
        : { res: RESOLVERS[i].name, error: s.reason && s.reason.name === 'AbortError' ? '请求超时' : String(s.reason && s.reason.message || s.reason) });

      // consistency: compare sorted record-data sets of successful resolvers
      const sets = results.filter((r) => !r.error).map((r) =>
        r.answers.map((a) => a.data).sort().join('\n'));
      const consistent = sets.length > 1 && sets.every((s) => s === sets[0]);
      const anyAnswer = results.some((r) => !r.error && r.answers.length);
      out.appendChild(T.h('div', { class: 'row wrap' }, [
        T.h('span', { class: 'chip', text: name + ' · ' + type + ' 记录' }),
        T.h('span', { class: 'chip', text: sets.length < 2 ? '⚠ 成功返回的解析器不足两家，无法比对'
          : consistent ? '✓ 三家结果一致，传播已完成' : '⚠ 三家结果不一致，可能正在传播或存在分线路解析' }),
        T.copyBtn(() => lastText, '复制全部结果'),
      ]));
      if (!anyAnswer && results.every((r) => !r.error)) {
        out.appendChild(T.h('p', { class: 'hint', text: '三家解析器均未返回 ' + type + ' 记录：该域名可能没有配置这类记录，或域名不存在（看下方状态码）。' }));
      }
      const lines = [name + ' ' + type + ' 记录（三家 DoH 比对）'];
      results.forEach((r) => {
        const box = T.h('div', { class: 'pane' });
        box.appendChild(T.h('div', { class: 'pane-label' }, [
          T.h('span', { text: r.res }),
          T.h('span', { class: 'hint', text: r.error ? '查询失败' : (RCODE[r.status] || '状态码 ' + r.status) + ' · ' + r.ms + ' ms' }),
        ]));
        if (r.error) {
          box.appendChild(T.h('p', { class: 'hint', text: '失败原因：' + r.error + '（该解析器接口可能被当前网络拦截）' }));
          lines.push('[' + r.res + '] 查询失败：' + r.error);
        } else if (!r.answers.length) {
          box.appendChild(T.h('p', { class: 'hint', text: '无 ' + type + ' 记录返回' }));
          lines.push('[' + r.res + '] 无记录（' + (RCODE[r.status] || r.status) + '）');
        } else {
          box.appendChild(T.kvTable(r.answers.map((a) => [
            (TYPE_NAME[a.type] || a.type) + ' · TTL ' + a.TTL + 's', a.data,
          ])));
          r.answers.forEach((a) => lines.push('[' + r.res + '] ' + (TYPE_NAME[a.type] || a.type) + ' TTL=' + a.TTL + ' ' + a.data));
        }
        out.appendChild(box);
      });
      lastText = lines.join('\n');
    }

    const runBtn = T.btn('开始检测', 'btn-primary', run);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [runBtn,
        T.btn('示例：查 MX', 'btn-ghost btn-sm', () => { inp.value = 'gmail.com'; typeSeg.set('MX'); run(); }),
        T.btn('示例：查 TXT', 'btn-ghost btn-sm', () => { inp.value = 'example.com'; typeSeg.set('TXT'); run(); }),
      ]), status,
    ]));
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.field('域名', inp, '通过 DoH（DNS over HTTPS）直连三家公共解析器，比对传播是否一致'),
      T.field('记录类型', typeSeg),
    ]));
    root.appendChild(err.el);
    root.appendChild(out);
    run();
  };

  /* ================= 3. 网络测速 ================= */
  window.BOX_TOOLS.speed = function (root, T) {
    const err = T.errorBox();
    const statsWrap = T.h('div');
    const bar = T.h('div', { class: 'progress' }, T.h('i'));
    const phase = T.h('p', { class: 'hint', text: '点击「开始测速」依次测延迟、下载、上传。下载约消耗 10MB、上传约 2MB 流量，移动网络请留意。' });
    let running = false, ctrl = null;
    const res = { ping: null, jitter: null, down: null, up: null, note: '' };

    function paint() {
      const f = (v, u) => v == null ? '—' : v + ' ' + u;
      statsWrap.innerHTML = '';
      statsWrap.appendChild(T.statGrid([
        [f(res.ping, 'ms'), '延迟（中位）'],
        [f(res.jitter, 'ms'), '抖动'],
        [f(res.down, 'Mbps'), '下载速度'],
        [f(res.up, 'Mbps'), '上传速度'],
      ]));
    }
    const setBar = (p) => { bar.firstChild.style.width = Math.max(0, Math.min(100, p)) + '%'; };
    const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

    async function pingOnce(url) {
      const t0 = performance.now();
      const r = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
      await r.text();
      return performance.now() - t0;
    }
    async function testPing() {
      phase.textContent = '正在测延迟（Cloudflare 边缘节点）…';
      const times = [];
      try {
        for (let i = 0; i < 5; i++) times.push(await pingOnce('https://www.cloudflare.com/cdn-cgi/trace?_=' + Date.now() + i));
      } catch (e) {
        if (e.name === 'AbortError' && !running) throw e;
        // fallback: same-origin file
        res.note = 'Cloudflare 节点不可达，延迟已降级为同源文件计时，仅供参考';
        times.length = 0;
        for (let i = 0; i < 5; i++) times.push(await pingOnce('/favicon.svg?_=' + Date.now() + i));
      }
      res.ping = Math.round(median(times));
      res.jitter = Math.round(Math.max(...times) - Math.min(...times));
      paint();
    }
    async function testDown() {
      phase.textContent = '正在测下载速度（10MB）…';
      setBar(0);
      const total = 10000000;
      const t0 = performance.now();
      const r = await fetch('https://speed.cloudflare.com/__down?bytes=' + total, { cache: 'no-store', signal: ctrl.signal });
      if (!r.ok || !r.body) throw new Error('下载测速接口返回异常（HTTP ' + r.status + '）');
      const reader = r.body.getReader();
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        got += value.length;
        setBar(got / total * 100);
        const sec = (performance.now() - t0) / 1000;
        if (sec > 0.3) { res.down = (got * 8 / sec / 1e6).toFixed(1); paint(); }
      }
      const sec = (performance.now() - t0) / 1000;
      res.down = (got * 8 / sec / 1e6).toFixed(1);
      setBar(100); paint();
    }
    async function testUp() {
      phase.textContent = '正在测上传速度（2MB）…';
      setBar(0);
      const size = 2000000;
      const buf = new Uint8Array(size);
      for (let i = 0; i < size; i += 65536) crypto.getRandomValues(buf.subarray(i, Math.min(i + 65536, size)));
      const t0 = performance.now();
      const r = await fetch('https://speed.cloudflare.com/__up', {
        method: 'POST', body: new Blob([buf]), cache: 'no-store', signal: ctrl.signal,
      });
      if (!r.ok) throw new Error('上传测速接口返回异常（HTTP ' + r.status + '）');
      await r.text().catch(() => '');
      const sec = (performance.now() - t0) / 1000;
      res.up = (size * 8 / sec / 1e6).toFixed(1);
      setBar(100); paint();
    }

    const startBtn = T.btn('开始测速', 'btn-primary', async () => {
      if (running) return;
      running = true; ctrl = new AbortController();
      err.clear(); res.ping = res.jitter = res.down = res.up = null; res.note = '';
      paint(); setBar(0);
      startBtn.disabled = true; stopBtn.disabled = false;
      try {
        await testPing();
        await testDown();
        await testUp();
        phase.textContent = '测速完成。' + (res.note ? res.note + '。' : '') +
          '结果受当前线路、代理与 Wi-Fi 影响，晚高峰可多测几次取中位。';
      } catch (e) {
        if (!running || e.name === 'AbortError') phase.textContent = '测速已停止，已测得的结果保留在上方。';
        else {
          err.show('测速失败：' + e.message + '。测速接口（speed.cloudflare.com）可能被当前网络或代理拦截，可切换线路后重试。');
          phase.textContent = '测速中断，已测得的结果保留在上方。';
        }
      } finally {
        running = false; startBtn.disabled = false; stopBtn.disabled = true;
      }
    });
    const stopBtn = T.btn('停止', 'btn-ghost', () => {
      if (!running) return;
      running = false;
      if (ctrl) ctrl.abort();
    });
    stopBtn.disabled = true;

    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [startBtn, stopBtn,
        T.copyBtn(() => '延迟 ' + (res.ping ?? '—') + ' ms · 抖动 ' + (res.jitter ?? '—') +
          ' ms · 下载 ' + (res.down ?? '—') + ' Mbps · 上传 ' + (res.up ?? '—') + ' Mbps', '复制结果'),
      ]),
    ]));
    root.appendChild(statsWrap);
    root.appendChild(T.h('div', { class: 'stack' }, [bar, phase]));
    root.appendChild(err.el);
    paint();
  };

  /* ================= 4. UA 解析 ================= */
  window.BOX_TOOLS.ua = function (root, T) {
    function parseUA(ua) {
      const has = (re) => re.test(ua);
      const ver = (re) => { const m = ua.match(re); return m ? m[1].replace(/_/g, '.') : ''; };
      let browser = '未知浏览器', bver = '';
      if (has(/EdgA?\/|Edge\//)) { browser = 'Microsoft Edge'; bver = ver(/EdgA?\/([\d.]+)/) || ver(/Edge\/([\d.]+)/); }
      else if (has(/OPR\/|Opera/)) { browser = 'Opera'; bver = ver(/OPR\/([\d.]+)/) || ver(/Version\/([\d.]+)/); }
      else if (has(/SamsungBrowser\//)) { browser = '三星浏览器'; bver = ver(/SamsungBrowser\/([\d.]+)/); }
      else if (has(/MicroMessenger\//)) { browser = '微信内置浏览器'; bver = ver(/MicroMessenger\/([\d.]+)/); }
      else if (has(/Firefox\/|FxiOS\//)) { browser = 'Firefox'; bver = ver(/Firefox\/([\d.]+)/) || ver(/FxiOS\/([\d.]+)/); }
      else if (has(/CriOS\/|Chrome\//)) { browser = 'Chrome'; bver = ver(/CriOS\/([\d.]+)/) || ver(/Chrome\/([\d.]+)/); }
      else if (has(/Safari\//)) { browser = 'Safari'; bver = ver(/Version\/([\d.]+)/); }
      else if (has(/MSIE |Trident\//)) { browser = 'Internet Explorer'; bver = ver(/MSIE ([\d.]+)/) || ver(/rv:([\d.]+)/); }

      let os = '未知系统', over = '';
      const winMap = { '10.0': '10 / 11', '6.3': '8.1', '6.2': '8', '6.1': '7', '6.0': 'Vista', '5.1': 'XP' };
      if (has(/Windows NT/)) { os = 'Windows'; over = winMap[ver(/Windows NT ([\d.]+)/)] || ver(/Windows NT ([\d.]+)/); }
      else if (has(/Android/)) { os = 'Android'; over = ver(/Android ([\d.]+)/); }
      else if (has(/iPhone|iPad|iPod/)) { os = has(/iPad/) ? 'iPadOS' : 'iOS'; over = ver(/OS ([\d_]+) like/); }
      else if (has(/Mac OS X/)) { os = 'macOS'; over = ver(/Mac OS X ([\d_]+)/); }
      else if (has(/CrOS/)) { os = 'ChromeOS'; }
      else if (has(/Linux/)) { os = 'Linux'; }

      let device = '桌面';
      if (has(/iPad|Tablet|PlayBook/) || (has(/Android/) && !has(/Mobile/))) device = '平板';
      else if (has(/Mobile|iPhone|iPod|Android.*Mobile|Windows Phone/)) device = '手机';

      let engine = '未知';
      if (has(/Trident\//)) engine = 'Trident';
      else if (has(/Gecko\/.*Firefox/)) engine = 'Gecko';
      else if (has(/AppleWebKit\//)) engine = has(/Chrome\/|CriOS\/|Edg/) ? 'Blink' : 'WebKit';

      const arch = has(/Win64|x86_64|amd64/i) ? 'x86_64' : has(/arm64|aarch64/i) ? 'ARM64' : has(/arm/i) ? 'ARM' : '-';
      return [
        ['浏览器', browser + (bver ? ' ' + bver : '')],
        ['操作系统', os + (over ? ' ' + over : '')],
        ['设备类型', device],
        ['渲染引擎', engine],
        ['CPU 架构（UA 推断）', arch],
        ['移动端标识', has(/Mobile/) ? '含 Mobile 标识' : '无 Mobile 标识'],
      ];
    }

    const inp = T.textarea('粘贴任意 User-Agent 字符串，输入即解析', 4);
    inp.value = navigator.userAgent;
    const out = T.h('div', { class: 'stack' });
    let lastText = '';
    function render() {
      const ua = inp.value.trim();
      out.innerHTML = '';
      if (!ua) { out.appendChild(T.h('p', { class: 'hint', text: '在上方粘贴 UA 字符串即可解析。' })); lastText = ''; return; }
      const rows = parseUA(ua);
      lastText = 'UA：' + ua + '\n' + rows.map(([k, v]) => k + '：' + v).join('\n');
      out.appendChild(T.kvTable(rows));
    }
    T.onInput(inp, render);

    const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone) || '-';
    const devRows = [
      ['屏幕分辨率', screen.width + ' × ' + screen.height + '（可用 ' + screen.availWidth + ' × ' + screen.availHeight + '）'],
      ['窗口内尺寸', window.innerWidth + ' × ' + window.innerHeight],
      ['设备像素比 DPR', String(window.devicePixelRatio || 1)],
      ['颜色深度', screen.colorDepth + ' bit'],
      ['浏览器语言', navigator.language + (navigator.languages ? '（' + navigator.languages.join(', ') + '）' : '')],
      ['时区', tz + '（UTC' + (-new Date().getTimezoneOffset() / 60 >= 0 ? '+' : '') + (-new Date().getTimezoneOffset() / 60) + '）'],
      ['CPU 线程数', navigator.hardwareConcurrency ? navigator.hardwareConcurrency + ' 线程' : '未知'],
      ['设备内存', navigator.deviceMemory ? '约 ' + navigator.deviceMemory + ' GB' : '未知（浏览器未提供）'],
      ['触控点数', String(navigator.maxTouchPoints || 0)],
      ['在线状态', navigator.onLine ? '在线' : '离线'],
      ['Cookie 启用', navigator.cookieEnabled ? '是' : '否'],
      ['平台 platform', navigator.platform || '-'],
    ];

    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('用当前浏览器 UA', 'btn-primary btn-sm', () => { inp.value = navigator.userAgent; render(); }),
        T.btn('示例：iPhone Safari', 'btn-ghost btn-sm', () => {
          inp.value = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
          render();
        }),
        T.btn('示例：Android Chrome', 'btn-ghost btn-sm', () => {
          inp.value = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
          render();
        }),
        T.copyBtn(() => lastText, '复制解析结果'),
      ]),
    ]));
    root.appendChild(T.field('User-Agent', inp));
    root.appendChild(out);
    root.appendChild(T.h('div', { class: 'pane' }, [
      T.h('div', { class: 'pane-label', text: '当前设备信息' }),
      T.kvTable(devRows),
    ]));
    render();
  };

  /* ================= 5. CIDR 子网计算 ================= */
  window.BOX_TOOLS.cidr = function (root, T) {
    const inp = T.input('text', '如 192.168.1.0/24，也可只填 IP 默认 /24', '192.168.1.0/24');
    const err = T.errorBox();
    const out = T.h('div', { class: 'stack' });
    let lastText = '';
    const toInt = (ip) => ip.split('.').reduce((a, x) => ((a << 8) + Number(x)) >>> 0, 0);
    const toIP = (n) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');

    function classify(n) {
      const inRange = (base, bits) => {
        const mask = bits === 0 ? 0 : (0xFFFFFFFF << (32 - bits)) >>> 0;
        return (n & mask) === (toInt(base) & mask);
      };
      const tags = [];
      const first = n >>> 24;
      tags.push(first < 128 ? 'A 类' : first < 192 ? 'B 类' : first < 224 ? 'C 类' : first < 240 ? 'D 类（组播）' : 'E 类（保留）');
      if (inRange('10.0.0.0', 8) || inRange('172.16.0.0', 12) || inRange('192.168.0.0', 16)) tags.push('私有地址（RFC1918）');
      else if (inRange('127.0.0.0', 8)) tags.push('回环地址');
      else if (inRange('169.254.0.0', 16)) tags.push('链路本地');
      else if (inRange('100.64.0.0', 10)) tags.push('运营商级 NAT（CGNAT）');
      else if (inRange('192.0.2.0', 24) || inRange('198.51.100.0', 24) || inRange('203.0.113.0', 24)) tags.push('文档示例段');
      else if (first >= 224 && first < 240) tags.push('组播段');
      else tags.push('公网地址');
      return tags.join(' · ');
    }

    function run() {
      err.clear(); out.innerHTML = ''; lastText = '';
      const raw = inp.value.trim();
      if (!raw) return;
      const m = raw.match(/^(\d{1,3}(?:\.\d{1,3}){3})(?:\/(\d{1,2}))?$/);
      if (!m || !isIPv4(m[1])) { err.show('格式不正确：请输入 IPv4/CIDR，如 192.168.1.0/24（每段 0–255，前缀 0–32）'); return; }
      const bits = m[2] == null ? 24 : Number(m[2]);
      if (bits > 32) { err.show('前缀长度不能超过 32'); return; }
      const ip = toInt(m[1]);
      const mask = bits === 0 ? 0 : (0xFFFFFFFF << (32 - bits)) >>> 0;
      const net = (ip & mask) >>> 0;
      const bcast = (net | (~mask >>> 0)) >>> 0;
      const total = Math.pow(2, 32 - bits);
      let usable, firstHost, lastHost;
      if (bits === 32) { usable = 1; firstHost = lastHost = net; }
      else if (bits === 31) { usable = 2; firstHost = net; lastHost = bcast; }
      else { usable = total - 2; firstHost = net + 1; lastHost = bcast - 1; }
      const rows = [
        ['输入', m[1] + ' /' + bits + (m[2] == null ? '（未写前缀，按 /24 计算）' : '')],
        ['网络地址', toIP(net) + '/' + bits],
        ['广播地址', bits >= 31 ? toIP(bcast) + '（/31、/32 无广播概念）' : toIP(bcast)],
        ['子网掩码', toIP(mask)],
        ['通配符掩码', toIP(~mask >>> 0)],
        ['可用主机范围', toIP(firstHost) + ' – ' + toIP(lastHost)],
        ['地址总数', total.toLocaleString('zh-CN') + ' 个'],
        ['可用主机数', usable.toLocaleString('zh-CN') + ' 个' + (bits === 31 ? '（点对点链路，RFC 3021）' : '')],
        ['IP 类别 / 属性', classify(ip)],
        ['二进制掩码', [24, 16, 8, 0].map((s) => ((mask >>> s) & 255).toString(2).padStart(8, '0')).join('.')],
      ];
      lastText = rows.map(([k, v]) => k + '：' + v).join('\n');
      out.appendChild(T.statGrid([
        [toIP(net) + '/' + bits, '网络地址'],
        [toIP(bcast), '广播地址'],
        [usable.toLocaleString('zh-CN'), '可用主机'],
        [toIP(mask), '子网掩码'],
      ]));
      out.appendChild(T.kvTable(rows));
    }
    T.onInput(inp, run);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        ['192.168.1.0/24', '10.0.0.0/8', '172.16.5.4/12', '203.0.113.7/32'].map((ex) =>
          T.btn(ex, 'btn-ghost btn-sm', () => { inp.value = ex; run(); })),
        T.copyBtn(() => lastText, '复制结果'),
      ]),
    ]));
    root.appendChild(T.field('IP / CIDR', inp, '输入即算，支持 /0–/32'));
    root.appendChild(err.el);
    root.appendChild(out);
    run();
  };

  /* ================= 6. URL 解析器 ================= */
  window.BOX_TOOLS.urlparse = function (root, T) {
    const EXAMPLE = 'https://user:pass@www.example.com:8443/path/to/page.html?q=%E4%B8%AD%E6%96%87&page=2&tag=a&tag=b#section-1';
    const inp = T.textarea('粘贴任意 URL，输入即拆解', 3);
    inp.value = EXAMPLE;
    const err = T.errorBox();
    const out = T.h('div', { class: 'stack' });
    let lastText = '';
    const safeDecode = (s) => { try { return decodeURIComponent(s); } catch (e) { return s + '（解码失败：编码不合法）'; } };

    function run() {
      err.clear(); out.innerHTML = ''; lastText = '';
      let raw = inp.value.trim();
      if (!raw) return;
      let note = '';
      if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) { raw = 'https://' + raw; note = '未带协议，已按 https:// 解析'; }
      let u;
      try { u = new URL(raw); }
      catch (e) { err.show('URL 解析失败：' + e.message + '。请检查是否包含空格或非法字符。'); return; }
      const defaultPorts = { 'http:': '80', 'https:': '443', 'ftp:': '21', 'ws:': '80', 'wss:': '443' };
      const rows = [
        ['完整 URL', u.href],
        ['协议 protocol', u.protocol],
        ['主机 host', u.host],
        ['主机名 hostname', u.hostname],
        ['端口 port', u.port || (defaultPorts[u.protocol] ? '（未写，默认 ' + defaultPorts[u.protocol] + '）' : '（未写）')],
        ['用户名 username', u.username ? safeDecode(u.username) : '（无）'],
        ['密码 password', u.password ? safeDecode(u.password) : '（无）'],
        ['路径 pathname（编码）', u.pathname],
        ['路径 pathname（解码）', safeDecode(u.pathname)],
        ['查询串 search', u.search || '（无）'],
        ['锚点 hash', u.hash || '（无）'],
        ['来源 origin', u.origin],
      ];
      lastText = rows.map(([k, v]) => k + '：' + v).join('\n');
      if (note) out.appendChild(T.h('span', { class: 'chip', text: note }));
      out.appendChild(T.kvTable(rows.map(([k, v]) => [k, T.h('span', { class: 'row wrap' }, [
        T.h('span', { text: v }), v.startsWith('（') ? null : T.copyBtn(() => v, '复制'),
      ])])));

      const params = [...u.searchParams.entries()];
      const paneEl = T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label' }, [
          T.h('span', { text: '查询参数（' + params.length + ' 项，已解码）' }),
          params.length ? T.copyBtn(() => JSON.stringify(Object.fromEntries(u.searchParams), null, 2), '复制为 JSON') : null,
        ]),
      ]);
      if (params.length) {
        paneEl.appendChild(T.kvTable(params.map(([k, v]) => [k, T.h('span', { class: 'row wrap' }, [
          T.h('span', { text: v === '' ? '（空值）' : v }),
          v ? T.copyBtn(() => v, '复制') : null,
        ])])));
        lastText += '\n查询参数：\n' + params.map(([k, v]) => '  ' + k + ' = ' + v).join('\n');
      } else {
        paneEl.appendChild(T.h('p', { class: 'hint', text: '该 URL 没有查询参数。' }));
      }
      out.appendChild(paneEl);
      const enc = u.href, dec = safeDecode(u.href);
      if (enc !== dec) {
        out.appendChild(T.h('div', { class: 'pane' }, [
          T.h('div', { class: 'pane-label', text: '编码 / 解码对照' }),
          T.kvTable([['编码形态', enc], ['解码形态', dec]]),
        ]));
      }
    }
    T.onInput(inp, run);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('填入示例', 'btn-ghost btn-sm', () => { inp.value = EXAMPLE; run(); }),
        T.btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; run(); inp.focus(); }),
        T.copyBtn(() => lastText, '复制全部结果'),
      ]),
    ]));
    root.appendChild(T.field('URL', inp));
    root.appendChild(err.el);
    root.appendChild(out);
    run();
  };

  /* ================= 7. 端口速查 ================= */
  window.BOX_TOOLS.port = function (root, T) {
    // [port, proto, service, desc]
    const PORTS = [
      [20, 'TCP', 'FTP-DATA', 'FTP 数据传输'], [21, 'TCP', 'FTP', '文件传输协议控制端口'],
      [22, 'TCP', 'SSH', '安全外壳远程登录'], [23, 'TCP', 'Telnet', '远程终端（明文，不安全）'],
      [25, 'TCP', 'SMTP', '邮件发送'], [53, 'TCP/UDP', 'DNS', '域名解析'],
      [67, 'UDP', 'DHCP', 'DHCP 服务器'], [68, 'UDP', 'DHCP', 'DHCP 客户端'],
      [69, 'UDP', 'TFTP', '简单文件传输'], [80, 'TCP', 'HTTP', '网页服务'],
      [88, 'TCP/UDP', 'Kerberos', '网络认证协议'], [110, 'TCP', 'POP3', '邮件收取'],
      [111, 'TCP/UDP', 'RPCbind', 'RPC 端口映射'], [119, 'TCP', 'NNTP', '网络新闻传输'],
      [123, 'UDP', 'NTP', '网络时间同步'], [135, 'TCP', 'MS RPC', 'Windows 远程过程调用'],
      [137, 'UDP', 'NetBIOS-NS', 'NetBIOS 名称服务'], [138, 'UDP', 'NetBIOS-DGM', 'NetBIOS 数据报'],
      [139, 'TCP', 'NetBIOS-SSN', 'NetBIOS 会话 / SMB 旧版'], [143, 'TCP', 'IMAP', '邮件收取（同步）'],
      [161, 'UDP', 'SNMP', '网络设备管理'], [162, 'UDP', 'SNMP Trap', 'SNMP 告警陷阱'],
      [179, 'TCP', 'BGP', '边界网关协议'], [389, 'TCP/UDP', 'LDAP', '目录访问协议'],
      [443, 'TCP', 'HTTPS', '加密网页服务'], [445, 'TCP', 'SMB', 'Windows 文件共享'],
      [465, 'TCP', 'SMTPS', '加密邮件发送'], [500, 'UDP', 'IKE', 'IPsec 密钥交换'],
      [514, 'UDP', 'Syslog', '系统日志'], [515, 'TCP', 'LPD', '网络打印'],
      [520, 'UDP', 'RIP', '路由信息协议'], [587, 'TCP', 'SMTP Submission', '邮件提交（客户端发信）'],
      [636, 'TCP', 'LDAPS', '加密 LDAP'], [873, 'TCP', 'rsync', '文件同步'],
      [993, 'TCP', 'IMAPS', '加密 IMAP'], [995, 'TCP', 'POP3S', '加密 POP3'],
      [1080, 'TCP', 'SOCKS', 'SOCKS 代理'], [1194, 'UDP', 'OpenVPN', 'OpenVPN 隧道'],
      [1433, 'TCP', 'MSSQL', 'SQL Server 数据库'], [1521, 'TCP', 'Oracle', 'Oracle 数据库'],
      [1723, 'TCP', 'PPTP', 'PPTP VPN'], [1883, 'TCP', 'MQTT', '物联网消息协议'],
      [2049, 'TCP/UDP', 'NFS', '网络文件系统'], [2181, 'TCP', 'ZooKeeper', 'ZooKeeper 协调服务'],
      [2375, 'TCP', 'Docker', 'Docker 守护进程（未加密）'], [2376, 'TCP', 'Docker TLS', 'Docker 守护进程（TLS）'],
      [3128, 'TCP', 'Squid', 'HTTP 代理缓存'], [3306, 'TCP', 'MySQL', 'MySQL / MariaDB 数据库'],
      [3389, 'TCP', 'RDP', 'Windows 远程桌面'], [3478, 'UDP', 'STUN', 'NAT 穿透 / WebRTC'],
      [5060, 'TCP/UDP', 'SIP', 'VoIP 信令'], [5061, 'TCP', 'SIP TLS', '加密 SIP'],
      [5222, 'TCP', 'XMPP', '即时通讯协议'], [5353, 'UDP', 'mDNS', '多播 DNS / Bonjour'],
      [5432, 'TCP', 'PostgreSQL', 'PostgreSQL 数据库'], [5601, 'TCP', 'Kibana', 'Kibana 可视化'],
      [5672, 'TCP', 'AMQP', 'RabbitMQ 消息队列'], [5900, 'TCP', 'VNC', '远程桌面 VNC'],
      [5985, 'TCP', 'WinRM HTTP', 'Windows 远程管理'], [5986, 'TCP', 'WinRM HTTPS', 'Windows 远程管理（加密）'],
      [6379, 'TCP', 'Redis', 'Redis 缓存数据库'], [6443, 'TCP', 'Kubernetes API', 'K8s API Server 常见端口'],
      [6667, 'TCP', 'IRC', 'IRC 聊天'], [7001, 'TCP', 'WebLogic', 'WebLogic 应用服务器'],
      [7199, 'TCP', 'Cassandra JMX', 'Cassandra 管理'], [8080, 'TCP', 'HTTP-Alt', 'Web 服务备用端口 / Tomcat'],
      [8086, 'TCP', 'InfluxDB', 'InfluxDB 时序数据库'], [8443, 'TCP', 'HTTPS-Alt', '加密 Web 备用端口'],
      [8883, 'TCP', 'MQTT TLS', '加密 MQTT'], [9000, 'TCP', 'PHP-FPM / Sonar', 'PHP-FPM、SonarQube 等'],
      [9092, 'TCP', 'Kafka', 'Kafka 消息队列'], [9200, 'TCP', 'Elasticsearch', 'Elasticsearch HTTP'],
      [9300, 'TCP', 'Elasticsearch', 'Elasticsearch 节点通信'], [11211, 'TCP', 'Memcached', 'Memcached 缓存'],
      [15672, 'TCP', 'RabbitMQ UI', 'RabbitMQ 管理界面'], [27017, 'TCP', 'MongoDB', 'MongoDB 数据库'],
      [51820, 'UDP', 'WireGuard', 'WireGuard VPN 默认端口'],
    ];
    const inp = T.input('text', '搜端口号或服务名，如 443、ssh、mysql');
    const protoSeg = T.seg([['ALL', '全部'], ['TCP', 'TCP'], ['UDP', 'UDP']], 'ALL', () => render());
    const out = T.h('div', { class: 'stack' });
    const count = T.h('span', { class: 'hint' });

    function render() {
      const q = inp.value.trim().toLowerCase();
      const proto = protoSeg.get();
      const list = PORTS.filter(([p, pr, name, desc]) => {
        if (proto !== 'ALL' && !pr.includes(proto)) return false;
        if (!q) return true;
        return String(p).includes(q) || name.toLowerCase().includes(q) || desc.toLowerCase().includes(q);
      });
      count.textContent = '共 ' + PORTS.length + ' 个端口，当前显示 ' + list.length + ' 个 · 点击任意一行复制端口号';
      out.innerHTML = '';
      if (!list.length) {
        out.appendChild(T.h('p', { class: 'hint', text: '没有匹配的端口，换个关键词试试（如 80、dns、数据库）。' }));
        return;
      }
      const tb = T.h('tbody');
      list.forEach(([p, pr, name, desc]) => {
        const tr = T.h('tr', { style: 'cursor:pointer', title: '点击复制端口号 ' + p }, [
          T.h('th', { text: String(p) }),
          T.h('td', {}, [T.h('span', { class: 'chip', text: pr }), ' ', T.h('b', { text: name }), ' — ' + desc]),
        ]);
        tr.addEventListener('click', () => T.copyText(String(p)));
        tb.appendChild(tr);
      });
      out.appendChild(T.h('table', { class: 'kv' }, tb));
    }
    T.onInput(inp, render);
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [protoSeg,
        T.btn('清空搜索', 'btn-ghost btn-sm', () => { inp.value = ''; render(); inp.focus(); }),
      ]), count,
    ]));
    root.appendChild(T.field('搜索端口', inp));
    root.appendChild(out);
    render();
  };
})();
