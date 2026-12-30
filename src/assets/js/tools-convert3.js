/* Convert Box (下半): tar / toml / jsonl / ini / basex / properties / tablex /
   gzip / bbcode / csvxlsx / csvsplit. Own implementation. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  /* ---------- shared helpers ---------- */
  const enc = new TextEncoder();
  const dec = new TextDecoder('utf-8', { fatal: false });

  function bytesToB64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000)
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function b64ToBytes(b64) {
    const clean = String(b64).replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    let bin;
    try { bin = atob(clean); } catch (e) { throw new Error('Base64 内容不合法，请检查是否粘贴完整'); }
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  /* CSV/TSV parser: quotes, escaped quotes, CRLF. Returns array of rows. */
  function parseDelimited(text, delim) {
    const rows = [];
    let row = [], cell = '', inQ = false;
    const s = String(text).replace(/^\uFEFF/, '');
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (inQ) {
        if (c === '"') {
          if (s[i + 1] === '"') { cell += '"'; i++; }
          else inQ = false;
        } else cell += c;
      } else if (c === '"' && cell === '') inQ = true;
      else if (c === delim) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && s[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        rows.push(row); row = [];
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => !(r.length === 1 && r[0] === ''));
  }
  function toDelimited(rows, delim) {
    return rows.map((r) => r.map((c) => {
      const v = c == null ? '' : String(c);
      return (v.includes(delim) || /["\n\r]/.test(v)) ? '"' + v.replace(/"/g, '""') + '"' : v;
    }).join(delim)).join('\n');
  }
  const parseCSV = (t) => parseDelimited(t, ',');
  const toCSV = (rows) => toDelimited(rows, ',');

  async function streamTransform(bytes, transform) {
    const stream = new Blob([bytes]).stream().pipeThrough(transform);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  const gzipBytes = (bytes) => streamTransform(bytes, new CompressionStream('gzip'));
  const gunzipBytes = (bytes) => streamTransform(bytes, new DecompressionStream('gzip'));

  function fmtDate(ms) {
    if (!ms) return '-';
    const d = new Date(ms);
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
      ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  /* ---------- TAR (ustar) ---------- */
  function tarChecksumOk(block) {
    let sum = 0, signed = 0;
    for (let i = 0; i < 512; i++) {
      const b = (i >= 148 && i < 156) ? 0x20 : block[i];
      sum += b; signed += b > 127 ? b - 256 : b;
    }
    const stored = parseInt(dec.decode(block.subarray(148, 156)).replace(/\0.*$/, '').trim(), 8);
    return stored === sum || stored === signed;
  }
  function tarOctal(block, off, len) {
    const raw = block.subarray(off, off + len);
    if (raw[0] & 0x80) { /* GNU base-256 */
      let n = 0n;
      for (let i = 0; i < len; i++) n = (n << 8n) | BigInt(i === 0 ? raw[i] & 0x7f : raw[i]);
      return Number(n);
    }
    const s = dec.decode(raw).replace(/\0.*$/, '').trim();
    return s ? parseInt(s, 8) || 0 : 0;
  }
  function tarStr(block, off, len) {
    const raw = block.subarray(off, off + len);
    const end = raw.indexOf(0);
    return dec.decode(end === -1 ? raw : raw.subarray(0, end));
  }
  function parseTar(bytes) {
    const entries = [];
    let off = 0, longName = null, paxPath = null;
    while (off + 512 <= bytes.length) {
      const block = bytes.subarray(off, off + 512);
      if (block.every((b) => b === 0)) break;
      if (!tarChecksumOk(block)) throw new Error('TAR 头校验失败，文件可能损坏或不是 TAR 归档（偏移 ' + off + '）');
      const size = tarOctal(block, 124, 12);
      const type = String.fromCharCode(block[156] || 48);
      const prefix = tarStr(block, 345, 155);
      let name = tarStr(block, 0, 100);
      if (prefix) name = prefix + '/' + name;
      const dataStart = off + 512;
      const data = bytes.subarray(dataStart, dataStart + size);
      if (type === 'L') longName = dec.decode(data).replace(/\0.*$/, '');
      else if (type === 'x' || type === 'g') {
        const txt = dec.decode(data);
        const m = txt.match(/\d+ path=([^\n]*)\n/);
        if (m) paxPath = m[1];
      } else {
        entries.push({
          name: paxPath || longName || name,
          size, type,
          mtime: tarOctal(block, 136, 12) * 1000,
          mode: tarOctal(block, 100, 8),
          link: tarStr(block, 157, 100),
          data: new Uint8Array(data),
        });
        longName = null; paxPath = null;
      }
      off = dataStart + Math.ceil(size / 512) * 512;
    }
    if (!entries.length) throw new Error('没有解析到任何文件，请确认这是有效的 TAR 归档');
    return entries;
  }
  function buildTar(files) { /* files: [{name, data:Uint8Array, mtime}] */
    const chunks = [];
    const put = (block, off, str, len) => {
      const b = enc.encode(str);
      block.set(b.subarray(0, len), off);
    };
    const putOctal = (block, off, len, val) => {
      const s = val.toString(8).padStart(len - 1, '0');
      put(block, off, s.slice(-(len - 1)) + '\0', len);
    };
    for (const f of files) {
      let name = f.name.replace(/\\/g, '/').replace(/^\.\//, '');
      let prefix = '';
      if (enc.encode(name).length > 100) {
        const idx = name.lastIndexOf('/', 155);
        if (idx > 0 && enc.encode(name.slice(idx + 1)).length <= 100) {
          prefix = name.slice(0, idx); name = name.slice(idx + 1);
        } else throw new Error('文件名过长（超过 ustar 上限）：' + f.name);
      }
      const block = new Uint8Array(512);
      put(block, 0, name, 100);
      putOctal(block, 100, 8, 0o644);
      putOctal(block, 108, 8, 0);
      putOctal(block, 116, 8, 0);
      putOctal(block, 124, 12, f.data.length);
      putOctal(block, 136, 12, Math.floor((f.mtime || Date.now()) / 1000));
      block.fill(0x20, 148, 156);
      block[156] = 48; /* '0' regular file */
      put(block, 257, 'ustar\0', 6);
      put(block, 263, '00', 2);
      if (prefix) put(block, 345, prefix, 155);
      let sum = 0;
      for (let i = 0; i < 512; i++) sum += block[i];
      put(block, 148, sum.toString(8).padStart(6, '0') + '\0 ', 8);
      chunks.push(block, f.data);
      const pad = (512 - (f.data.length % 512)) % 512;
      if (pad) chunks.push(new Uint8Array(pad));
    }
    chunks.push(new Uint8Array(1024));
    const total = chunks.reduce((a, c) => a + c.length, 0);
    const out = new Uint8Array(total);
    let o = 0;
    for (const c of chunks) { out.set(c, o); o += c.length; }
    return out;
  }

  /* ---------- untar ---------- */
  window.BOX_TOOLS['untar'] = function (root, T) {
    const err = T.errorBox();
    const stats = T.h('div');
    const list = T.h('div', { class: 'stack' });
    let entries = [];
    const typeName = (e) => e.type === '5' || e.name.endsWith('/') ? '目录'
      : e.type === '2' ? '符号链接' : e.type === '1' ? '硬链接' : '文件';
    const render = () => {
      list.innerHTML = ''; stats.innerHTML = '';
      if (!entries.length) return;
      const files = entries.filter((e) => typeName(e) === '文件');
      stats.appendChild(T.statGrid([
        [entries.length, '条目总数'], [files.length, '文件数'],
        [T.fmtBytes(files.reduce((a, e) => a + e.size, 0)), '文件总大小'],
      ]));
      const tb = T.h('tbody');
      entries.forEach((e) => {
        const isFile = typeName(e) === '文件';
        const dl = isFile ? T.btn('下载', 'btn-ghost btn-sm', () => {
          const base = e.name.split('/').filter(Boolean).pop() || 'file';
          T.download(base, new Blob([e.data], { type: 'application/octet-stream' }));
        }) : T.h('span', { class: 'hint', text: e.link ? '→ ' + e.link : '' });
        tb.appendChild(T.h('tr', {}, [
          T.h('td', { text: e.name }),
          T.h('td', { text: typeName(e) }),
          T.h('td', { text: isFile ? T.fmtBytes(e.size) : '-' }),
          T.h('td', { text: fmtDate(e.mtime) }),
          T.h('td', {}, dl),
        ]));
      });
      list.appendChild(T.h('table', { class: 'kv' }, [
        T.h('thead', {}, T.h('tr', {}, ['路径', '类型', '大小', '修改时间', '操作'].map((s) => T.h('th', { text: s })))),
        tb,
      ]));
    };
    const drop = T.fileDrop('.tar,.gz,.tgz,application/x-tar,application/gzip', false, async (files) => {
      err.clear(); list.innerHTML = ''; stats.innerHTML = '';
      try {
        let bytes = new Uint8Array(await files[0].arrayBuffer());
        if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
          if (typeof DecompressionStream === 'undefined')
            throw new Error('当前浏览器不支持 DecompressionStream，无法解开 .tar.gz，请换 Chrome/Edge/Firefox 新版');
          bytes = await gunzipBytes(bytes);
        }
        entries = parseTar(bytes);
        T.toast('解包完成：' + files[0].name);
        render();
      } catch (e) { err.show(e.message || String(e)); }
    }, '点击选择 .tar / .tar.gz / .tgz，或拖到这里');
    root.appendChild(T.h('div', { class: 'stack' }, [
      drop, err.el, stats, list,
      T.h('p', { class: 'hint', text: '支持 ustar、GNU 长文件名与 pax 路径扩展；.tar.gz 先在本机用 DecompressionStream 解 gzip 再解析。' }),
    ]));
  };

  /* ---------- tarpack ---------- */
  window.BOX_TOOLS['tarpack'] = function (root, T) {
    const err = T.errorBox();
    let files = []; /* {name, data, mtime, size} */
    const list = T.h('div', { class: 'stack' });
    const nameInp = T.input('text', '归档名', 'archive');
    const gzBox = T.checkbox('gzip 压缩为 .tar.gz', true);
    const render = () => {
      list.innerHTML = '';
      if (!files.length) {
        list.appendChild(T.h('p', { class: 'hint', text: '还没有添加文件' }));
        return;
      }
      const tb = T.h('tbody');
      files.forEach((f, i) => {
        tb.appendChild(T.h('tr', {}, [
          T.h('td', { text: f.name }),
          T.h('td', { text: T.fmtBytes(f.size) }),
          T.h('td', { text: fmtDate(f.mtime) }),
          T.h('td', {}, T.btn('移除', 'btn-ghost btn-sm', () => { files.splice(i, 1); render(); })),
        ]));
      });
      list.appendChild(T.h('table', { class: 'kv' }, tb));
      list.appendChild(T.h('p', { class: 'hint', text: '共 ' + files.length + ' 个文件，合计 ' + T.fmtBytes(files.reduce((a, f) => a + f.size, 0)) }));
    };
    const drop = T.fileDrop('', true, async (picked) => {
      err.clear();
      for (const f of picked) {
        const data = new Uint8Array(await f.arrayBuffer());
        const existing = files.findIndex((x) => x.name === f.name);
        const item = { name: f.name, data, mtime: f.lastModified || Date.now(), size: f.size };
        if (existing >= 0) files[existing] = item; else files.push(item);
      }
      render();
    }, '点击选择多个文件，或拖到这里');
    const packBtn = T.btn('打包下载', 'btn-primary', async () => {
      err.clear();
      if (!files.length) { err.show('请先添加要打包的文件'); return; }
      try {
        let bytes = buildTar(files);
        const base = (nameInp.value.trim() || 'archive').replace(/\.(tar|tgz|gz)$/i, '');
        if (gzBox.box.checked) {
          if (typeof CompressionStream === 'undefined')
            throw new Error('当前浏览器不支持 CompressionStream，已改为下载未压缩 .tar');
          bytes = await gzipBytes(bytes);
          T.download(base + '.tar.gz', new Blob([bytes], { type: 'application/gzip' }));
        } else T.download(base + '.tar', new Blob([bytes], { type: 'application/x-tar' }));
        T.toast('打包完成（' + T.fmtBytes(bytes.length) + '）');
      } catch (e) { err.show(e.message || String(e)); }
    });
    render();
    root.appendChild(T.h('div', { class: 'stack' }, [
      drop, list,
      T.h('div', { class: 'tool-toolbar' }, [
        T.h('div', { class: 'row wrap' }, [T.field('归档名', nameInp), gzBox, packBtn,
          T.btn('清空列表', 'btn-ghost btn-sm', () => { files = []; render(); })]),
      ]),
      err.el,
      T.h('p', { class: 'hint', text: '生成标准 ustar 归档，保留文件名与修改时间；同名文件再次添加会覆盖。' }),
    ]));
  };

  /* ---------- TOML ---------- */
  function parseToml(src) {
    const rootObj = {};
    let cur = rootObj;
    const lines = String(src).split(/\r?\n/);
    const stripComment = (s) => {
      let inS = null;
      for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (inS) { if (c === inS && s[i - 1] !== '\\') inS = null; }
        else if (c === '"' || c === "'") inS = c;
        else if (c === '#') return s.slice(0, i);
      }
      return s;
    };
    const splitTop = (s, sep) => {
      const out = []; let depth = 0, inS = null, curS = '';
      for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (inS) { curS += c; if (c === inS && s[i - 1] !== '\\') inS = null; continue; }
        if (c === '"' || c === "'") { inS = c; curS += c; continue; }
        if ('[{'.includes(c)) depth++;
        if (']}'.includes(c)) depth--;
        if (c === sep && depth === 0) { out.push(curS); curS = ''; continue; }
        curS += c;
      }
      if (curS.trim() !== '') out.push(curS);
      return out;
    };
    const parseKeyPath = (s) => splitTop(s.trim(), '.').map((k) => {
      k = k.trim();
      if (/^".*"$/.test(k)) return JSON.parse(k);
      if (/^'.*'$/.test(k)) return k.slice(1, -1);
      if (!/^[A-Za-z0-9_-]+$/.test(k)) throw new Error('TOML 键名不合法：' + k);
      return k;
    });
    const parseValue = (s) => {
      s = s.trim();
      if (s.startsWith('"""') || s.startsWith("'''")) {
        const q = s.slice(0, 3);
        const end = s.indexOf(q, 3);
        if (end === -1) throw new Error('TOML 多行字符串未闭合');
        let body = s.slice(3, end);
        if (body.startsWith('\n')) body = body.slice(1);
        return q === '"""' ? JSON.parse('"' + body.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"') : body;
      }
      if (s.startsWith('"')) return JSON.parse(s);
      if (s.startsWith("'")) return s.slice(1, -1);
      if (s.startsWith('[')) {
        if (!s.endsWith(']')) throw new Error('TOML 数组未闭合：' + s.slice(0, 40));
        const inner = s.slice(1, -1).trim();
        return inner ? splitTop(inner, ',').map(parseValue) : [];
      }
      if (s.startsWith('{')) {
        if (!s.endsWith('}')) throw new Error('TOML 内联表未闭合');
        const obj = {};
        const inner = s.slice(1, -1).trim();
        if (inner) for (const pair of splitTop(inner, ',')) {
          const eq = pair.indexOf('=');
          if (eq === -1) throw new Error('TOML 内联表缺少 = ：' + pair.trim());
          setPath(obj, parseKeyPath(pair.slice(0, eq)), parseValue(pair.slice(eq + 1)));
        }
        return obj;
      }
      if (s === 'true') return true;
      if (s === 'false') return false;
      const num = s.replace(/_/g, '');
      if (/^[+-]?0x[0-9a-fA-F]+$/.test(num)) return parseInt(num, 16);
      if (/^[+-]?0o[0-7]+$/.test(num)) return parseInt(num.slice(2), 8);
      if (/^[+-]?0b[01]+$/.test(num)) return parseInt(num.slice(2), 2);
      if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(num)) return Number(num);
      if (/^[+-]?(inf|nan)$/.test(num)) return num.includes('nan') ? NaN : (num.startsWith('-') ? -Infinity : Infinity);
      if (/^\d{4}-\d{2}-\d{2}([Tt ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/.test(s)) return s; /* 日期保留字符串 */
      if (/^\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) return s;
      throw new Error('无法解析 TOML 值：' + s.slice(0, 60));
    };
    const setPath = (obj, path, val) => {
      let o = obj;
      for (let i = 0; i < path.length - 1; i++) {
        if (o[path[i]] == null) o[path[i]] = {};
        if (Array.isArray(o[path[i]])) o = o[path[i]][o[path[i]].length - 1];
        else o = o[path[i]];
      }
      o[path[path.length - 1]] = val;
    };
    const getTable = (path, isArray) => {
      let o = rootObj;
      for (let i = 0; i < path.length; i++) {
        const last = i === path.length - 1;
        if (last && isArray) {
          if (!Array.isArray(o[path[i]])) o[path[i]] = [];
          const item = {};
          o[path[i]].push(item);
          return item;
        }
        if (o[path[i]] == null) o[path[i]] = {};
        o = Array.isArray(o[path[i]]) ? o[path[i]][o[path[i]].length - 1] : o[path[i]];
      }
      return o;
    };
    /* join multiline arrays / strings */
    const logical = [];
    let buf = null;
    for (const raw of lines) {
      const line = buf != null ? buf + '\n' + raw : raw;
      const noComment = stripComment(line);
      const opens = (noComment.match(/\[/g) || []).length - (noComment.match(/\]/g) || []).length;
      const inTriple = (line.match(/"""|'''/g) || []).length % 2 === 1;
      const isHeader = /^\s*\[{1,2}[^\]]*\]{1,2}\s*$/.test(noComment.trim());
      if (!isHeader && (opens > 0 || inTriple)) { buf = line; continue; }
      buf = null;
      logical.push(line);
    }
    if (buf != null) logical.push(buf);
    logical.forEach((raw, idx) => {
      const line = stripComment(raw).trim();
      if (!line) return;
      try {
        let m = line.match(/^\[\[(.+)\]\]$/);
        if (m) { cur = getTable(parseKeyPath(m[1]), true); return; }
        m = line.match(/^\[(.+)\]$/);
        if (m) { cur = getTable(parseKeyPath(m[1]), false); return; }
        const eq = (() => {
          let inS = null;
          for (let i = 0; i < line.length; i++) {
            const c = line[i];
            if (inS) { if (c === inS) inS = null; }
            else if (c === '"' || c === "'") inS = c;
            else if (c === '=') return i;
          }
          return -1;
        })();
        if (eq === -1) throw new Error('缺少 = 号');
        setPath(cur, parseKeyPath(line.slice(0, eq)), parseValue(line.slice(eq + 1)));
      } catch (e) { throw new Error('第 ' + (idx + 1) + ' 行附近：' + e.message); }
    });
    return rootObj;
  }
  function toToml(obj) {
    if (obj == null || typeof obj !== 'object' || Array.isArray(obj))
      throw new Error('TOML 顶层必须是对象（表）');
    const key = (k) => /^[A-Za-z0-9_-]+$/.test(k) ? k : JSON.stringify(k);
    const val = (v) => {
      if (v === null) throw new Error('TOML 不支持 null 值');
      if (typeof v === 'string') return JSON.stringify(v);
      if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v);
      if (typeof v === 'boolean') return String(v);
      if (Array.isArray(v)) return '[' + v.map(val).join(', ') + ']';
      if (typeof v === 'object')
        return '{ ' + Object.entries(v).map(([k, x]) => key(k) + ' = ' + val(x)).join(', ') + ' }';
      throw new Error('不支持的值类型：' + typeof v);
    };
    const isTable = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
    const isTableArray = (v) => Array.isArray(v) && v.length > 0 && v.every(isTable);
    const lines = [];
    const emit = (o, path) => {
      for (const [k, v] of Object.entries(o))
        if (!isTable(v) && !isTableArray(v)) lines.push(key(k) + ' = ' + val(v));
      for (const [k, v] of Object.entries(o)) {
        if (isTable(v)) {
          lines.push('', '[' + path.concat(key(k)).join('.') + ']');
          emit(v, path.concat(key(k)));
        } else if (isTableArray(v)) {
          for (const item of v) {
            lines.push('', '[[' + path.concat(key(k)).join('.') + ']]');
            emit(item, path.concat(key(k)));
          }
        }
      }
    };
    emit(obj, []);
    return lines.join('\n').replace(/^\n+/, '') + '\n';
  }

  window.BOX_TOOLS['tomljson'] = function (root, T) {
    const dir = T.seg([['t2j', 'TOML → JSON'], ['j2t', 'JSON → TOML']], 't2j');
    const example = 'title = "示例配置"\nport = 8080\ndebug = true\ntags = ["web", "api"]\n\n[server]\nhost = "127.0.0.1"\n\n[[users]]\nname = "小明"\nadmin = true\n\n[[users]]\nname = "小红"\nadmin = false\n';
    const io = T.ioTool(root, {
      inLabel: '输入', outLabel: '输出', downloadName: 'converted.txt',
      example, prefillExample: true, watch: [],
      actions: [dir],
      transform: (s) => {
        if (!s.trim()) return '';
        return dir.get() === 't2j'
          ? JSON.stringify(parseToml(s), null, 2)
          : toToml(JSON.parse(s));
      },
      meta: (i, o) => o ? '输出 ' + o.length + ' 字符' : '',
    });
    dir.addEventListener('click', () => io.run());
  };

  /* ---------- jsonl ---------- */
  window.BOX_TOOLS['jsonl'] = function (root, T) {
    const mode = T.seg([
      ['l2j', 'JSONL → JSON 数组'], ['j2l', 'JSON 数组 → JSONL'],
      ['l2c', 'JSONL → CSV'], ['c2l', 'CSV → JSONL'],
    ], 'l2j');
    const skipBox = T.checkbox('跳过坏行（默认报错定位）', false);
    const example = '{"name":"小明","age":28,"city":"北京"}\n{"name":"小红","age":25,"city":"上海"}\n{"name":"小刚","age":31,"city":"深圳"}';
    const parseLines = (s) => {
      const out = [], bad = [];
      s.split(/\r?\n/).forEach((line, i) => {
        if (!line.trim()) return;
        try { out.push(JSON.parse(line)); }
        catch (e) { bad.push('第 ' + (i + 1) + ' 行：' + e.message); }
      });
      if (bad.length && !skipBox.box.checked)
        throw new Error('有 ' + bad.length + ' 行不是合法 JSON（勾选“跳过坏行”可忽略）：\n' + bad.slice(0, 5).join('\n'));
      return { out, badCount: bad.length };
    };
    const io = T.ioTool(root, {
      inLabel: '输入', outLabel: '输出', downloadName: 'converted.txt',
      example, prefillExample: true, watch: [skipBox],
      actions: [mode, skipBox],
      transform: (s) => {
        if (!s.trim()) return '';
        const m = mode.get();
        if (m === 'l2j') return JSON.stringify(parseLines(s).out, null, 2);
        if (m === 'j2l') {
          const arr = JSON.parse(s);
          if (!Array.isArray(arr)) throw new Error('输入必须是 JSON 数组');
          return arr.map((x) => JSON.stringify(x)).join('\n');
        }
        if (m === 'l2c') {
          const { out } = parseLines(s);
          const keys = [];
          out.forEach((o) => {
            if (o == null || typeof o !== 'object' || Array.isArray(o))
              throw new Error('转 CSV 要求每行都是 JSON 对象');
            Object.keys(o).forEach((k) => { if (!keys.includes(k)) keys.push(k); });
          });
          const cell = (v) => v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
          return toCSV([keys].concat(out.map((o) => keys.map((k) => cell(o[k])))));
        }
        const rows = parseCSV(s);
        if (rows.length < 1) return '';
        const head = rows[0];
        return rows.slice(1).map((r) => {
          const o = {};
          head.forEach((k, i) => { o[k] = r[i] == null ? '' : r[i]; });
          return JSON.stringify(o);
        }).join('\n');
      },
      meta: (i, o) => o ? '输出 ' + o.split('\n').length + ' 行' : '',
    });
    mode.addEventListener('click', () => io.run());
  };

  /* ---------- ini ---------- */
  function parseIni(src, infer) {
    const rootObj = {};
    let cur = rootObj;
    const coerce = (v) => {
      if (!infer) return v;
      if (/^(true|false)$/i.test(v)) return v.toLowerCase() === 'true';
      if (/^[+-]?\d+$/.test(v)) return parseInt(v, 10);
      if (/^[+-]?(\d+\.\d*|\.\d+)([eE][+-]?\d+)?$/.test(v)) return Number(v);
      return v;
    };
    String(src).split(/\r?\n/).forEach((raw, idx) => {
      const line = raw.trim();
      if (!line || line.startsWith(';') || line.startsWith('#')) return;
      const sec = line.match(/^\[(.+)\]$/);
      if (sec) {
        const name = sec[1].trim();
        if (rootObj[name] == null) rootObj[name] = {};
        cur = rootObj[name];
        return;
      }
      const m = line.match(/^([^=:]+)[=:](.*)$/);
      if (!m) throw new Error('第 ' + (idx + 1) + ' 行无法解析（应为 key = value）：' + line.slice(0, 50));
      const k = m[1].trim();
      let v = m[2].trim();
      if (/^".*"$/.test(v) || /^'.*'$/.test(v)) v = v.slice(1, -1);
      else v = v.replace(/\s+[;#].*$/, '').trim();
      const val = coerce(v);
      if (cur[k] === undefined) cur[k] = val;
      else if (Array.isArray(cur[k])) cur[k].push(val);
      else cur[k] = [cur[k], val];
    });
    return rootObj;
  }
  function toIni(obj) {
    if (obj == null || typeof obj !== 'object' || Array.isArray(obj))
      throw new Error('INI 顶层必须是对象');
    const lines = [];
    const scalar = (v) => Array.isArray(v) ? v.map(scalar) : [String(v)];
    for (const [k, v] of Object.entries(obj))
      if (v == null || typeof v !== 'object' || Array.isArray(v))
        scalar(v).forEach((x) => lines.push(k + ' = ' + x));
    for (const [k, v] of Object.entries(obj)) {
      if (v != null && typeof v === 'object' && !Array.isArray(v)) {
        lines.push('', '[' + k + ']');
        for (const [k2, v2] of Object.entries(v)) {
          if (v2 != null && typeof v2 === 'object' && !Array.isArray(v2))
            throw new Error('INI 只支持一层节嵌套，键 ' + k + '.' + k2 + ' 过深');
          scalar(v2).forEach((x) => lines.push(k2 + ' = ' + x));
        }
      }
    }
    return lines.join('\n').replace(/^\n+/, '') + '\n';
  }
  window.BOX_TOOLS['ini'] = function (root, T) {
    const dir = T.seg([['i2j', 'INI → JSON'], ['j2i', 'JSON → INI']], 'i2j');
    const inferBox = T.checkbox('推断数字/布尔类型', true);
    const example = '; 应用配置\napp_name = 示例应用\nversion = 1.2\n\n[server]\nhost = 127.0.0.1\nport = 8080\ndebug = true\n\n[database]\nname = main\ndsn = postgres://localhost/db\n';
    const io = T.ioTool(root, {
      inLabel: '输入', outLabel: '输出', downloadName: 'converted.txt',
      example, prefillExample: true, watch: [inferBox],
      actions: [dir, inferBox],
      transform: (s) => {
        if (!s.trim()) return '';
        return dir.get() === 'i2j'
          ? JSON.stringify(parseIni(s, inferBox.box.checked), null, 2)
          : toIni(JSON.parse(s));
      },
    });
    dir.addEventListener('click', () => io.run());
  };

  /* ---------- properties ---------- */
  function parseProperties(src, nested) {
    const flat = {};
    const logical = [];
    let buf = null;
    for (const raw of String(src).split(/\r?\n/)) {
      const line = buf != null ? buf + raw.replace(/^\s+/, '') : raw;
      if (/(^|[^\\])(\\\\)*\\$/.test(line) && !/^\s*[#!]/.test(line)) { buf = line.slice(0, -1); continue; }
      buf = null; logical.push(line);
    }
    if (buf != null) logical.push(buf);
    const unescape = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
      .replace(/\\(.)/g, (_, c) => ({ n: '\n', t: '\t', r: '\r', f: '\f' }[c] || c));
    logical.forEach((raw, idx) => {
      const line = raw.trim();
      if (!line || line.startsWith('#') || line.startsWith('!')) return;
      let sep = -1;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '\\') { i++; continue; }
        if (c === '=' || c === ':' || /\s/.test(c)) { sep = i; break; }
      }
      let k, v;
      if (sep === -1) { k = line; v = ''; }
      else {
        k = line.slice(0, sep);
        v = line.slice(sep).replace(/^\s*[=:]\s*/, '').replace(/^\s+/, '');
      }
      if (!k) throw new Error('第 ' + (idx + 1) + ' 行键名为空');
      flat[unescape(k.trim())] = unescape(v);
    });
    if (!nested) return flat;
    const out = {};
    for (const [k, v] of Object.entries(flat)) {
      const parts = k.split('.');
      let o = out;
      for (let i = 0; i < parts.length - 1; i++) {
        if (o[parts[i]] == null || typeof o[parts[i]] !== 'object') o[parts[i]] = {};
        o = o[parts[i]];
      }
      o[parts[parts.length - 1]] = v;
    }
    return out;
  }
  function toProperties(obj, escapeUnicode) {
    if (obj == null || typeof obj !== 'object' || Array.isArray(obj))
      throw new Error('.properties 顶层必须是对象');
    const escVal = (s) => {
      let out = String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\t/g, '\\t').replace(/\r/g, '\\r');
      if (escapeUnicode) out = out.replace(/[^\x20-\x7E]/g, (c) =>
        '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
      return out;
    };
    const lines = [];
    const walk = (o, prefix) => {
      for (const [k, v] of Object.entries(o)) {
        const key = prefix ? prefix + '.' + k : k;
        if (v != null && typeof v === 'object' && !Array.isArray(v)) walk(v, key);
        else if (Array.isArray(v)) v.forEach((x, i) => lines.push(key + '.' + i + '=' + escVal(x)));
        else lines.push(key.replace(/([=: ])/g, '\\$1') + '=' + escVal(v == null ? '' : v));
      }
    };
    walk(obj, '');
    return lines.join('\n') + '\n';
  }
  window.BOX_TOOLS['properties'] = function (root, T) {
    const dir = T.seg([['p2j', '.properties → JSON'], ['j2p', 'JSON → .properties']], 'p2j');
    const nestedBox = T.checkbox('点号键展开为嵌套对象', true);
    const unicodeBox = T.checkbox('导出时非 ASCII 转 \\uXXXX', true);
    const example = '# 应用配置\napp.name=示例应用\napp.version=1.0\nserver.host=127.0.0.1\nserver.port=8080\nwelcome=\\u4f60\\u597d\\uff0c\\u4e16\\u754c\nlong.text=第一行 \\\n    第二行续行\n';
    const io = T.ioTool(root, {
      inLabel: '输入', outLabel: '输出', downloadName: 'converted.txt',
      example, prefillExample: true, watch: [nestedBox, unicodeBox],
      actions: [dir, nestedBox, unicodeBox],
      transform: (s) => {
        if (!s.trim()) return '';
        return dir.get() === 'p2j'
          ? JSON.stringify(parseProperties(s, nestedBox.box.checked), null, 2)
          : toProperties(JSON.parse(s), unicodeBox.box.checked);
      },
    });
    dir.addEventListener('click', () => io.run());
  };

  /* ---------- basex: Base62/45/Ascii85/Base85/Z85/Base91 + 任意进制 ---------- */
  const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const B45 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
  const B85_RFC1924 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;<=>?@^_`{|}~';
  const Z85_ALPHA = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#';
  const B91_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,./:;<=>?@[]^_`{|}~"';

  function b62Encode(bytes) {
    if (!bytes.length) return '';
    let zeros = 0;
    while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
    let n = 0n;
    for (const b of bytes) n = (n << 8n) | BigInt(b);
    let s = '';
    while (n > 0n) { s = B62[Number(n % 62n)] + s; n /= 62n; }
    return '0'.repeat(zeros) + s;
  }
  function b62Decode(str) {
    const s = str.trim();
    if (!/^[0-9A-Za-z]+$/.test(s)) throw new Error('Base62 只能包含 0-9、A-Z、a-z');
    let zeros = 0;
    while (zeros < s.length && s[zeros] === '0') zeros++;
    let n = 0n;
    for (const c of s) n = n * 62n + BigInt(B62.indexOf(c));
    const bytes = [];
    while (n > 0n) { bytes.unshift(Number(n & 0xffn)); n >>= 8n; }
    return new Uint8Array(new Array(zeros).fill(0).concat(bytes));
  }
  function b45Encode(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 2) {
      if (i + 1 < bytes.length) {
        let v = bytes[i] * 256 + bytes[i + 1];
        s += B45[v % 45]; v = Math.floor(v / 45);
        s += B45[v % 45]; s += B45[Math.floor(v / 45)];
      } else {
        const v = bytes[i];
        s += B45[v % 45] + B45[Math.floor(v / 45)];
      }
    }
    return s;
  }
  function b45Decode(str) {
    const s = str.replace(/[\r\n]+/g, '');
    const out = [];
    const idx = (c) => {
      const i = B45.indexOf(c);
      if (i === -1) throw new Error('Base45 含非法字符：' + JSON.stringify(c));
      return i;
    };
    for (let i = 0; i < s.length; i += 3) {
      const chunk = s.slice(i, i + 3);
      if (chunk.length === 3) {
        const v = idx(chunk[0]) + idx(chunk[1]) * 45 + idx(chunk[2]) * 2025;
        if (v > 65535) throw new Error('Base45 数据超出范围');
        out.push(Math.floor(v / 256), v % 256);
      } else if (chunk.length === 2) {
        const v = idx(chunk[0]) + idx(chunk[1]) * 45;
        if (v > 255) throw new Error('Base45 数据超出范围');
        out.push(v);
      } else throw new Error('Base45 长度不合法（不能余 1 个字符）');
    }
    return new Uint8Array(out);
  }
  function a85Encode(bytes, alphabet, adobe) {
    let s = adobe ? '<~' : '';
    for (let i = 0; i < bytes.length; i += 4) {
      const chunk = bytes.subarray(i, i + 4);
      let v = 0;
      for (let j = 0; j < 4; j++) v = v * 256 + (chunk[j] || 0);
      if (adobe && chunk.length === 4 && v === 0) { s += 'z'; continue; }
      const chars = [];
      for (let j = 0; j < 5; j++) { chars.unshift(alphabet[v % 85]); v = Math.floor(v / 85); }
      s += chars.slice(0, chunk.length + 1).join('');
    }
    return s + (adobe ? '~>' : '');
  }
  function a85Decode(str, alphabet, adobe) {
    let s = str.replace(/\s+/g, '');
    if (adobe) s = s.replace(/^<~/, '').replace(/~>$/, '');
    const out = [];
    let group = [];
    const flush = (g, finalLen) => {
      let v = 0;
      for (const c of g) {
        const i = alphabet.indexOf(c);
        if (i === -1) throw new Error('含非法字符：' + JSON.stringify(c));
        v = v * 85 + i;
      }
      for (let j = g.length; j < 5; j++) v = v * 85 + 84;
      if (v > 0xffffffff) throw new Error('85 进制数据超出范围');
      const bytes = [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
      out.push.apply(out, bytes.slice(0, finalLen));
    };
    for (const c of s) {
      if (adobe && c === 'z' && group.length === 0) { out.push(0, 0, 0, 0); continue; }
      group.push(c);
      if (group.length === 5) { flush(group, 4); group = []; }
    }
    if (group.length === 1) throw new Error('85 进制长度不合法（不能余 1 个字符）');
    if (group.length) flush(group, group.length - 1);
    return new Uint8Array(out);
  }
  const ASCII85_ALPHA = Array.from({ length: 85 }, (_, i) => String.fromCharCode(33 + i)).join('');
  function z85Encode(bytes) {
    if (bytes.length % 4 !== 0)
      throw new Error('Z85 要求字节数是 4 的倍数（当前 ' + bytes.length + ' 字节），请补齐或改用其他编码');
    let s = '';
    for (let i = 0; i < bytes.length; i += 4) {
      let v = ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
      const chars = [];
      for (let j = 0; j < 5; j++) { chars.unshift(Z85_ALPHA[v % 85]); v = Math.floor(v / 85); }
      s += chars.join('');
    }
    return s;
  }
  function z85Decode(str) {
    const s = str.replace(/\s+/g, '');
    if (s.length % 5 !== 0) throw new Error('Z85 长度必须是 5 的倍数');
    const out = [];
    for (let i = 0; i < s.length; i += 5) {
      let v = 0;
      for (const c of s.slice(i, i + 5)) {
        const idx = Z85_ALPHA.indexOf(c);
        if (idx === -1) throw new Error('Z85 含非法字符：' + JSON.stringify(c));
        v = v * 85 + idx;
      }
      out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);
    }
    return new Uint8Array(out);
  }
  function b91Encode(bytes) {
    let b = 0, n = 0, s = '';
    for (const byte of bytes) {
      b |= byte << n; n += 8;
      if (n > 13) {
        let v = b & 8191;
        if (v > 88) { b >>= 13; n -= 13; } else { v = b & 16383; b >>= 14; n -= 14; }
        s += B91_ALPHA[v % 91] + B91_ALPHA[Math.floor(v / 91)];
      }
    }
    if (n) {
      s += B91_ALPHA[b % 91];
      if (n > 7 || b > 90) s += B91_ALPHA[Math.floor(b / 91)];
    }
    return s;
  }
  function b91Decode(str) {
    const s = str.replace(/\s+/g, '');
    const out = [];
    let b = 0, n = 0, v = -1;
    for (const c of s) {
      const idx = B91_ALPHA.indexOf(c);
      if (idx === -1) throw new Error('Base91 含非法字符：' + JSON.stringify(c));
      if (v < 0) v = idx;
      else {
        v += idx * 91;
        b |= v << n;
        n += (v & 8191) > 88 ? 13 : 14;
        while (n > 7) { out.push(b & 255); b >>= 8; n -= 8; }
        v = -1;
      }
    }
    if (v >= 0) out.push((b | (v << n)) & 255);
    return new Uint8Array(out);
  }
  function radixConvert(str, fromBase, toBase) {
    const digits = B62;
    const s = str.trim().toLowerCase().replace(/^0x/, '');
    const neg = s.startsWith('-');
    const body = neg ? s.slice(1) : s;
    if (!body) throw new Error('请输入要转换的数字');
    let n = 0n;
    for (const c of body) {
      const d = digits.indexOf(c) >= 0 && /[0-9a-z]/.test(c)
        ? '0123456789abcdefghijklmnopqrstuvwxyz'.indexOf(c) : -1;
      if (d === -1 || d >= fromBase)
        throw new Error('字符 ' + JSON.stringify(c) + ' 在 ' + fromBase + ' 进制下不合法');
      n = n * BigInt(fromBase) + BigInt(d);
    }
    if (n === 0n) return '0';
    let out = '';
    const tb = BigInt(toBase);
    while (n > 0n) { out = '0123456789abcdefghijklmnopqrstuvwxyz'[Number(n % tb)] + out; n /= tb; }
    return (neg ? '-' : '') + out;
  }

  window.BOX_TOOLS['basex'] = function (root, T) {
    const algo = T.select([
      ['base62', 'Base62'], ['base45', 'Base45 (RFC 9285)'],
      ['ascii85', 'Ascii85 (Adobe)'], ['base85', 'Base85 (RFC 1924)'],
      ['z85', 'Z85 (ZeroMQ)'], ['base91', 'Base91 (basE91)'],
      ['radix', '任意进制数字互转 (2–36)'],
    ], 'base62');
    const dir = T.seg([['enc', '编码'], ['dec', '解码']], 'enc');
    const fromInp = T.input('number', '源进制', '16');
    const toInp = T.input('number', '目标进制', '10');
    fromInp.style.width = toInp.style.width = '90px';
    const codecs = {
      base62: [b62Encode, b62Decode],
      base45: [b45Encode, b45Decode],
      ascii85: [(b) => a85Encode(b, ASCII85_ALPHA, true), (s) => a85Decode(s, ASCII85_ALPHA, true)],
      base85: [(b) => a85Encode(b, B85_RFC1924, false), (s) => a85Decode(s, B85_RFC1924, false)],
      z85: [z85Encode, z85Decode],
      base91: [b91Encode, b91Decode],
    };
    const io = T.ioTool(root, {
      inLabel: '输入（编码时为原文，解码时为编码串）', outLabel: '输出',
      example: 'Hello, 世界！', prefillExample: true, watch: [algo, fromInp, toInp],
      actions: [T.field('编码方式', algo), dir,
        T.field('源进制', fromInp), T.field('目标进制', toInp)],
      transform: (s) => {
        if (!s) return '';
        if (algo.value === 'radix') {
          const f = parseInt(fromInp.value, 10), t = parseInt(toInp.value, 10);
          if (!(f >= 2 && f <= 36) || !(t >= 2 && t <= 36))
            throw new Error('进制范围为 2–36');
          return radixConvert(s, f, t);
        }
        const [encode, decode] = codecs[algo.value];
        return dir.get() === 'enc' ? encode(enc.encode(s)) : dec.decode(decode(s));
      },
      meta: (i, o) => o ? '输出 ' + o.length + ' 字符' : '',
    });
    dir.addEventListener('click', () => io.run());
  };

  /* ---------- tablex ---------- */
  window.BOX_TOOLS['tablex'] = function (root, T) {
    const formats = [['csv', 'CSV'], ['tsv', 'TSV'], ['md', 'Markdown 表格'], ['json', 'JSON'], ['html', 'HTML 表格']];
    const fromSel = T.select(formats, 'csv');
    const toSel = T.select(formats, 'md');
    const delimInp = T.input('text', 'CSV 分隔符', ',');
    delimInp.style.width = '70px';
    const headerBox = T.checkbox('首行是表头', true);
    const parseTable = (s, fmt) => {
      if (fmt === 'csv') return parseDelimited(s, (delimInp.value || ',')[0]);
      if (fmt === 'tsv') return parseDelimited(s, '\t');
      if (fmt === 'md') {
        const rows = s.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.includes('|'))
          .map((l) => l.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim().replace(/\\\|/g, '|')));
        return rows.filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c)));
      }
      if (fmt === 'json') {
        const data = JSON.parse(s);
        if (!Array.isArray(data)) throw new Error('JSON 必须是数组（对象数组或二维数组）');
        if (data.length && data.every((x) => Array.isArray(x)))
          return data.map((r) => r.map((c) => c == null ? '' : String(c)));
        const keys = [];
        data.forEach((o) => {
          if (o == null || typeof o !== 'object') throw new Error('JSON 数组元素必须是对象或数组');
          Object.keys(o).forEach((k) => { if (!keys.includes(k)) keys.push(k); });
        });
        return [keys].concat(data.map((o) => keys.map((k) =>
          o[k] == null ? '' : typeof o[k] === 'object' ? JSON.stringify(o[k]) : String(o[k]))));
      }
      if (fmt === 'html') {
        const doc = new DOMParser().parseFromString(s, 'text/html');
        const table = doc.querySelector('table');
        if (!table) throw new Error('没有找到 <table> 表格');
        return Array.from(table.querySelectorAll('tr')).map((tr) =>
          Array.from(tr.querySelectorAll('th,td')).map((td) => td.textContent.trim()));
      }
      throw new Error('未知格式');
    };
    const renderTable = (rows, fmt) => {
      if (!rows.length) return '';
      const width = Math.max.apply(null, rows.map((r) => r.length));
      const norm = rows.map((r) => Array.from({ length: width }, (_, i) => r[i] == null ? '' : String(r[i])));
      const header = headerBox.box.checked;
      if (fmt === 'csv') return toDelimited(norm, (delimInp.value || ',')[0]);
      if (fmt === 'tsv') return toDelimited(norm, '\t');
      if (fmt === 'md') {
        const head = header ? norm[0] : norm[0].map((_, i) => '列' + (i + 1));
        const body = header ? norm.slice(1) : norm;
        const line = (r) => '| ' + r.map((c) => c.replace(/\|/g, '\\|').replace(/\n/g, '<br>')).join(' | ') + ' |';
        return [line(head), '| ' + head.map(() => '---').join(' | ') + ' |']
          .concat(body.map(line)).join('\n');
      }
      if (fmt === 'json') {
        if (!header) return JSON.stringify(norm, null, 2);
        const keys = norm[0];
        return JSON.stringify(norm.slice(1).map((r) => {
          const o = {};
          keys.forEach((k, i) => { o[k || ('列' + (i + 1))] = r[i]; });
          return o;
        }), null, 2);
      }
      if (fmt === 'html') {
        const head = header ? norm[0] : null;
        const body = header ? norm.slice(1) : norm;
        const lines = ['<table>'];
        if (head) lines.push('  <thead><tr>' + head.map((c) => '<th>' + T.esc(c) + '</th>').join('') + '</tr></thead>');
        lines.push('  <tbody>');
        body.forEach((r) => lines.push('    <tr>' + r.map((c) => '<td>' + T.esc(c) + '</td>').join('') + '</tr>'));
        lines.push('  </tbody>', '</table>');
        return lines.join('\n');
      }
      throw new Error('未知格式');
    };
    const example = '姓名,城市,分数\n小明,北京,92\n小红,上海,88\n小刚,深圳,95';
    const io = T.ioTool(root, {
      inLabel: '输入表格', outLabel: '输出表格', downloadName: 'table.txt',
      example, prefillExample: true, watch: [fromSel, toSel, delimInp, headerBox],
      actions: [T.field('从', fromSel), T.field('转到', toSel),
        T.btn('⇄ 交换', 'btn-ghost btn-sm', () => {
          const a = fromSel.value; fromSel.value = toSel.value; toSel.value = a; io.run();
        }),
        T.field('分隔符', delimInp), headerBox],
      transform: (s) => s.trim() ? renderTable(parseTable(s, fromSel.value), toSel.value) : '',
      meta: (i, o) => o ? '输出 ' + o.split('\n').length + ' 行' : '',
    });
  };

  /* ---------- gzip ---------- */
  window.BOX_TOOLS['gzip'] = function (root, T) {
    const err = T.errorBox();
    const stats = T.h('div');
    const mode = T.seg([['zip', '压缩'], ['unzip', '解压']], 'zip');
    const inp = T.textarea('压缩：粘贴原文；解压：粘贴 Base64 的 gzip 数据', 10);
    const out = T.textarea('结果（压缩输出 Base64，可下载 .gz；解压输出原文）', 10);
    out.readOnly = true;
    let lastBytes = null, lastName = 'data.gz';
    const supported = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
    const showStats = (before, after) => {
      stats.innerHTML = '';
      if (before == null) return;
      const ratio = before ? ((1 - after / before) * 100).toFixed(1) + '%' : '-';
      stats.appendChild(T.statGrid([
        [T.fmtBytes(before), '原始大小'], [T.fmtBytes(after), '处理后大小'], [ratio, '压缩率'],
      ]));
    };
    const doText = async () => {
      err.clear();
      if (!supported) { err.show('当前浏览器不支持 CompressionStream，请使用 Chrome/Edge/Firefox 新版'); return; }
      try {
        if (mode.get() === 'zip') {
          const raw = enc.encode(inp.value);
          lastBytes = await gzipBytes(raw);
          lastName = 'data.txt.gz';
          out.value = bytesToB64(lastBytes);
          showStats(raw.length, lastBytes.length);
        } else {
          const raw = b64ToBytes(inp.value);
          lastBytes = await gunzipBytes(raw);
          lastName = 'data.txt';
          out.value = dec.decode(lastBytes);
          showStats(lastBytes.length, raw.length);
        }
      } catch (e) { err.show('处理失败：' + (e.message || e) + '（解压时请确认输入是完整的 gzip Base64）'); }
    };
    const drop = T.fileDrop('', false, async (files) => {
      err.clear();
      if (!supported) { err.show('当前浏览器不支持 CompressionStream，请使用 Chrome/Edge/Firefox 新版'); return; }
      try {
        const f = files[0];
        const raw = new Uint8Array(await f.arrayBuffer());
        if (mode.get() === 'zip') {
          lastBytes = await gzipBytes(raw);
          lastName = f.name + '.gz';
          out.value = bytesToB64(lastBytes);
          showStats(raw.length, lastBytes.length);
        } else {
          lastBytes = await gunzipBytes(raw);
          lastName = f.name.replace(/\.gz$/i, '') || 'data';
          out.value = dec.decode(lastBytes);
          showStats(lastBytes.length, raw.length);
        }
        T.toast('文件处理完成，可点“下载结果文件”');
      } catch (e) { err.show('文件处理失败：' + (e.message || e)); }
    }, '或拖入文件：压缩任意文件 / 解压 .gz 文件');
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'tool-toolbar' }, [
        T.h('div', { class: 'row wrap' }, [
          mode,
          T.btn('执行', 'btn-primary', doText),
          T.copyBtn(() => out.value),
          T.btn('下载结果文件', 'btn-ghost btn-sm', () => {
            if (!lastBytes) { T.toast('还没有结果'); return; }
            T.download(lastName, new Blob([lastBytes], { type: 'application/octet-stream' }));
          }),
          T.btn('填入示例', 'btn-ghost btn-sm', () => {
            mode.set('zip');
            inp.value = '这是一段用于演示 Gzip 压缩的中文文本。重复重复重复，压缩效果更明显。'.repeat(4);
            doText();
          }),
        ]),
      ]),
      T.h('div', { class: 'tool-grid' }, [
        T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '输入' }), inp]),
        T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '输出' }), out]),
      ]),
      drop, stats, err.el,
      T.h('p', { class: 'hint', text: '全部在本机用 CompressionStream 处理；文本压缩结果以 Base64 展示，也可下载为 .gz 文件。' }),
    ]));
    if (!supported) err.show('当前浏览器不支持 CompressionStream / DecompressionStream，请使用 Chrome、Edge 或 Firefox 新版');
  };

  /* ---------- bbcode ---------- */
  function bbcodeToHtml(src, T) {
    const tokens = String(src).split(/(\[\/?[a-zA-Z*]+(?:=[^\]]*)?\])/g);
    const stack = [];
    let html = '';
    const closeTo = (name) => {
      let idx = -1;
      for (let i = stack.length - 1; i >= 0; i--) if (stack[i].name === name) { idx = i; break; }
      if (idx === -1) return false;
      while (stack.length > idx) html += stack.pop().close;
      return true;
    };
    const simple = {
      b: ['<strong>', '</strong>'], i: ['<em>', '</em>'], u: ['<u>', '</u>'],
      s: ['<s>', '</s>'], center: ['<div style="text-align:center">', '</div>'],
      left: ['<div style="text-align:left">', '</div>'],
      right: ['<div style="text-align:right">', '</div>'],
      code: ['<pre><code>', '</code></pre>'], quote: ['<blockquote>', '</blockquote>'],
      list: ['<ul>', '</ul>'], 'list=1': ['<ol>', '</ol>'],
    };
    for (const tok of tokens) {
      const m = tok.match(/^\[(\/?)([a-zA-Z*]+)(?:=([^\]]*))?\]$/);
      if (!m) { html += T.esc(tok).replace(/\n/g, '<br>\n'); continue; }
      const closing = m[1] === '/', name = m[2].toLowerCase(), arg = m[3] || '';
      if (name === '*') { if (!closing) { closeTo('*'); html += '<li>'; stack.push({ name: '*', close: '</li>' }); } continue; }
      if (closing) {
        if (name === 'list') closeTo('*');
        if (!closeTo(name)) html += T.esc(tok);
        continue;
      }
      if (name === 'url' || name === 'email') {
        const href = arg || null;
        html += '<a href="' + T.esc(href ? (name === 'email' ? 'mailto:' + href : href) : '#') + '" rel="noopener noreferrer">';
        stack.push({ name, close: '</a>', needTextHref: !href, email: name === 'email' });
        continue;
      }
      if (name === 'img') { stack.push({ name, close: '', img: true }); continue; }
      if (name === 'color') {
        const c = /^[a-zA-Z]+$|^#[0-9a-fA-F]{3,8}$/.test(arg) ? arg : 'inherit';
        html += '<span style="color:' + c + '">';
        stack.push({ name, close: '</span>' });
        continue;
      }
      if (name === 'size') {
        const n = Math.min(72, Math.max(8, parseInt(arg, 10) || 14));
        html += '<span style="font-size:' + n + 'px">';
        stack.push({ name, close: '</span>' });
        continue;
      }
      const key = name === 'list' && arg === '1' ? 'list=1' : name;
      if (simple[key]) {
        html += simple[key][0];
        stack.push({ name, close: simple[key][1] });
      } else html += T.esc(tok);
    }
    /* fix [url]text[/url] and [img]src[/img] captured as plain text between markers */
    html = html.replace(/<a href="#" rel="noopener noreferrer">([^<]+)<\/a>/g,
      (m, t) => '<a href="' + t.trim() + '" rel="noopener noreferrer">' + t + '</a>');
    while (stack.length) html += stack.pop().close;
    return html;
  }
  function htmlToBbcode(src) {
    const doc = new DOMParser().parseFromString(src, 'text/html');
    const walk = (node) => {
      if (node.nodeType === 3) return node.textContent;
      if (node.nodeType !== 1) return '';
      const tag = node.tagName.toLowerCase();
      const inner = Array.from(node.childNodes).map(walk).join('');
      switch (tag) {
        case 'b': case 'strong': return '[b]' + inner + '[/b]';
        case 'i': case 'em': return '[i]' + inner + '[/i]';
        case 'u': return '[u]' + inner + '[/u]';
        case 's': case 'del': case 'strike': return '[s]' + inner + '[/s]';
        case 'a': return '[url=' + (node.getAttribute('href') || '') + ']' + inner + '[/url]';
        case 'img': return '[img]' + (node.getAttribute('src') || '') + '[/img]';
        case 'blockquote': return '[quote]' + inner.trim() + '[/quote]\n';
        case 'pre': return '[code]' + node.textContent + '[/code]\n';
        case 'code': return '[code]' + inner + '[/code]';
        case 'ul': return '[list]\n' + inner + '[/list]\n';
        case 'ol': return '[list=1]\n' + inner + '[/list]\n';
        case 'li': return '[*]' + inner.trim() + '\n';
        case 'br': return '\n';
        case 'p': case 'div': return inner + '\n';
        case 'span': {
          const color = (node.getAttribute('style') || '').match(/color:\s*([^;]+)/);
          return color ? '[color=' + color[1].trim() + ']' + inner + '[/color]' : inner;
        }
        default: return inner;
      }
    };
    return walk(doc.body).replace(/\n{3,}/g, '\n\n').trim();
  }
  function bbcodeToMarkdown(src) {
    let s = String(src);
    const rules = [
      [/\[b\]([\s\S]*?)\[\/b\]/gi, '**$1**'],
      [/\[i\]([\s\S]*?)\[\/i\]/gi, '*$1*'],
      [/\[s\]([\s\S]*?)\[\/s\]/gi, '~~$1~~'],
      [/\[u\]([\s\S]*?)\[\/u\]/gi, '$1'],
      [/\[url=([^\]]+)\]([\s\S]*?)\[\/url\]/gi, '[$2]($1)'],
      [/\[url\]([\s\S]*?)\[\/url\]/gi, '<$1>'],
      [/\[img\]([\s\S]*?)\[\/img\]/gi, '![]($1)'],
      [/\[code\]([\s\S]*?)\[\/code\]/gi, '```\n$1\n```'],
      [/\[quote\]([\s\S]*?)\[\/quote\]/gi, (m, t) => t.trim().split('\n').map((l) => '> ' + l).join('\n')],
      [/\[color=[^\]]+\]([\s\S]*?)\[\/color\]/gi, '$1'],
      [/\[size=[^\]]+\]([\s\S]*?)\[\/size\]/gi, '$1'],
      [/\[center\]([\s\S]*?)\[\/center\]/gi, '$1'],
      [/\[\*\]/g, '- '],
      [/\[\/?list(?:=1)?\]/gi, ''],
    ];
    for (let pass = 0; pass < 3; pass++) for (const [re, rep] of rules) s = s.replace(re, rep);
    return s.trim();
  }
  window.BOX_TOOLS['bbcode'] = function (root, T) {
    const mode = T.seg([
      ['b2h', 'BBCode → HTML'], ['h2b', 'HTML → BBCode'], ['b2m', 'BBCode → Markdown'],
    ], 'b2h');
    const example = '[b]标题[/b]\n这是 [i]斜体[/i] 和 [color=red]红字[/color]，访问 [url=https://example.com]示例站[/url]。\n[quote]引用一段话[/quote]\n[list]\n[*]第一项\n[*]第二项\n[/list]';
    const preview = T.h('iframe', {
      sandbox: '', title: '预览',
      style: 'width:100%;height:220px;border:1px solid var(--line,#d4d4d4);border-radius:10px;background:#fff',
    });
    const io = T.ioTool(root, {
      inLabel: '输入', outLabel: '输出', downloadName: 'converted.txt',
      example, prefillExample: true,
      actions: [mode],
      transform: (s) => {
        if (!s.trim()) { preview.srcdoc = ''; return ''; }
        let out, html;
        if (mode.get() === 'b2h') {
          /* extract [img] before generic parse */
          const withImg = s.replace(/\[img\]([^\[]+)\[\/img\]/gi,
            (m, u) => '\u0001IMG:' + u.trim() + '\u0002');
          html = bbcodeToHtml(withImg, T)
            .replace(/\u0001IMG:([^\u0002]+)\u0002/g, (m, u) => '<img src="' + T.esc(u) + '" alt="" style="max-width:100%">');
          out = html;
        } else if (mode.get() === 'h2b') {
          out = htmlToBbcode(s);
          html = bbcodeToHtml(out.replace(/\[img\]([^\[]+)\[\/img\]/gi,
            (m, u) => '\u0001IMG:' + u.trim() + '\u0002'), T)
            .replace(/\u0001IMG:([^\u0002]+)\u0002/g, (m, u) => '<img src="' + T.esc(u) + '" alt="" style="max-width:100%">');
        } else {
          out = bbcodeToMarkdown(s);
          html = bbcodeToHtml(s.replace(/\[img\]([^\[]+)\[\/img\]/gi,
            (m, u) => '\u0001IMG:' + u.trim() + '\u0002'), T)
            .replace(/\u0001IMG:([^\u0002]+)\u0002/g, (m, u) => '<img src="' + T.esc(u) + '" alt="" style="max-width:100%">');
        }
        preview.srcdoc = '<meta charset="utf-8"><body style="font-family:sans-serif;line-height:1.6;padding:12px">' + html + '</body>';
        return out;
      },
    });
    /* tag toolbar inserts around selection in input */
    const toolbar = T.h('div', { class: 'row wrap' });
    [['B', '[b]', '[/b]'], ['I', '[i]', '[/i]'], ['U', '[u]', '[/u]'], ['S', '[s]', '[/s]'],
     ['链接', '[url=https://]', '[/url]'], ['图片', '[img]', '[/img]'],
     ['引用', '[quote]', '[/quote]'], ['代码', '[code]', '[/code]'],
     ['红色', '[color=red]', '[/color]'], ['居中', '[center]', '[/center]'],
    ].forEach(([label, open, close]) => {
      toolbar.appendChild(T.btn(label, 'btn-ghost btn-sm', () => {
        const ta = io.inp;
        const a = ta.selectionStart || 0, b = ta.selectionEnd || 0;
        const sel = ta.value.slice(a, b) || '文字';
        ta.value = ta.value.slice(0, a) + open + sel + close + ta.value.slice(b);
        ta.focus();
        io.run();
      }));
    });
    root.insertBefore(T.h('div', { class: 'tool-toolbar' }, [toolbar]), root.children[1] || null);
    root.appendChild(T.h('div', { class: 'pane' }, [
      T.h('div', { class: 'pane-label', text: '沙箱预览（sandbox iframe，不执行脚本）' }), preview,
    ]));
    mode.addEventListener('click', () => io.run());
  };

  /* ---------- csvxlsx ---------- */
  window.BOX_TOOLS['csvxlsx'] = function (root, T) {
    const err = T.errorBox();
    const hasXLSX = typeof XLSX !== 'undefined';
    const csvInp = T.textarea('粘贴 CSV 内容，或从下方选择 .csv 文件', 10);
    csvInp.value = '姓名,城市,分数,及格\n小明,北京,92,true\n小红,上海,88,true\n小刚,深圳,59,false';
    const sheetNameInp = T.input('text', '工作表名', 'Sheet1');
    const typeBox = T.checkbox('自动识别数字/布尔', true);
    const xlsxOut = T.textarea('读取 XLSX 后，这里显示所选工作表的 CSV', 10);
    xlsxOut.readOnly = true;
    const sheetSel = T.select([], '');
    let workbook = null, xlsxBase = 'workbook';
    const coerceCell = (v) => {
      if (!typeBox.box.checked) return v;
      if (/^(true|false)$/i.test(v)) return v.toLowerCase() === 'true';
      if (/^[+-]?\d+$/.test(v) && Math.abs(Number(v)) < 1e15 && !/^0\d/.test(v)) return parseInt(v, 10);
      if (/^[+-]?(\d+\.\d*|\.\d+)([eE][+-]?\d+)?$/.test(v)) return Number(v);
      return v;
    };
    const csvToXlsx = () => {
      err.clear();
      if (!hasXLSX) { err.show('XLSX 库未加载，请刷新页面重试'); return; }
      try {
        const rows = parseCSV(csvInp.value);
        if (!rows.length) throw new Error('CSV 内容为空');
        const aoa = rows.map((r, i) => r.map((c) => i === 0 ? c : coerceCell(c)));
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, (sheetNameInp.value.trim() || 'Sheet1').slice(0, 31));
        const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        T.download('converted.xlsx', new Blob([buf], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }));
        T.toast('已生成 converted.xlsx（' + rows.length + ' 行）');
      } catch (e) { err.show(e.message || String(e)); }
    };
    const showSheet = () => {
      if (!workbook || !sheetSel.value) return;
      const ws = workbook.Sheets[sheetSel.value];
      xlsxOut.value = XLSX.utils.sheet_to_csv(ws);
    };
    sheetSel.addEventListener('change', showSheet);
    const csvDrop = T.fileDrop('.csv,text/csv', false, async (files) => {
      csvInp.value = await files[0].text();
      T.toast('已载入 ' + files[0].name);
    }, '选择 .csv 文件填入左侧');
    const xlsxDrop = T.fileDrop('.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', false, async (files) => {
      err.clear();
      if (!hasXLSX) { err.show('XLSX 库未加载，请刷新页面重试'); return; }
      try {
        const buf = await files[0].arrayBuffer();
        workbook = XLSX.read(buf, { type: 'array' });
        xlsxBase = files[0].name.replace(/\.(xlsx|xls)$/i, '');
        sheetSel.innerHTML = '';
        workbook.SheetNames.forEach((n) => sheetSel.appendChild(T.h('option', { value: n, text: n })));
        sheetSel.value = workbook.SheetNames[0];
        showSheet();
        T.toast('已读取 ' + files[0].name + '，共 ' + workbook.SheetNames.length + ' 个工作表');
      } catch (e) { err.show('读取失败：' + (e.message || e)); }
    }, '选择 .xlsx 文件读取为 CSV');
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'tool-grid' }, [
        T.h('div', { class: 'pane stack' }, [
          T.h('div', { class: 'pane-label', text: 'CSV → XLSX' }), csvInp, csvDrop,
          T.h('div', { class: 'row wrap' }, [
            T.field('工作表名', sheetNameInp), typeBox,
            T.btn('生成并下载 XLSX', 'btn-primary', csvToXlsx),
          ]),
        ]),
        T.h('div', { class: 'pane stack' }, [
          T.h('div', { class: 'pane-label', text: 'XLSX → CSV' }), xlsxDrop,
          T.h('div', { class: 'row wrap' }, [
            T.field('工作表', sheetSel),
            T.copyBtn(() => xlsxOut.value, '复制 CSV'),
            T.btn('下载 CSV', 'btn-ghost btn-sm', () => {
              if (!xlsxOut.value) { T.toast('还没有可下载的 CSV'); return; }
              T.download(xlsxBase + '-' + sheetSel.value + '.csv',
                '\uFEFF' + xlsxOut.value, 'text/csv;charset=utf-8');
            }),
          ]),
          xlsxOut,
        ]),
      ]),
      err.el,
      T.h('p', { class: 'hint', text: '使用 SheetJS 在本机转换；CSV 转 XLSX 时首行按文本表头处理，其余行可自动识别数字与布尔。' }),
    ]));
    if (!hasXLSX) err.show('XLSX 库未加载，请刷新页面重试');
  };

  /* ---------- stored-zip writer (for csvsplit) ---------- */
  const CRC_TABLE = (() => {
    const t = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c;
    }
    return t;
  })();
  function crc32(bytes) {
    let c = -1;
    for (let i = 0; i < bytes.length; i++) c = (c >>> 8) ^ CRC_TABLE[(c ^ bytes[i]) & 0xff];
    return (c ^ -1) >>> 0;
  }
  function buildZip(files) { /* [{name, data:Uint8Array}] stored, no compression */
    const chunks = [], central = [];
    let offset = 0;
    const u16 = (v) => [v & 255, (v >>> 8) & 255];
    const u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    for (const f of files) {
      const nameBytes = enc.encode(f.name);
      const crc = crc32(f.data);
      const local = new Uint8Array([].concat(
        u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21),
        u32(crc), u32(f.data.length), u32(f.data.length),
        u16(nameBytes.length), u16(0)));
      chunks.push(local, nameBytes, f.data);
      central.push(new Uint8Array([].concat(
        u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21),
        u32(crc), u32(f.data.length), u32(f.data.length),
        u16(nameBytes.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset))), nameBytes);
      offset += local.length + nameBytes.length + f.data.length;
    }
    let centralSize = 0;
    central.forEach((c) => { centralSize += c.length; });
    const end = new Uint8Array([].concat(
      u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length),
      u32(centralSize), u32(offset), u16(0)));
    const all = chunks.concat(central, [end]);
    const out = new Uint8Array(all.reduce((a, c) => a + c.length, 0));
    let o = 0;
    for (const c of all) { out.set(c, o); o += c.length; }
    return out;
  }

  /* ---------- csvsplit ---------- */
  window.BOX_TOOLS['csvsplit'] = function (root, T) {
    const err = T.errorBox();
    const inp = T.textarea('粘贴 CSV 内容，或从下方选择 .csv 文件', 10);
    inp.value = '姓名,城市,分数\n小明,北京,92\n小红,上海,88\n小刚,北京,95\n小丽,深圳,77\n小强,上海,83\n小芳,北京,90';
    const mode = T.seg([['rows', '按行数拆分'], ['col', '按列值拆分']], 'rows');
    const rowsInp = T.input('number', '每份行数', '2');
    rowsInp.style.width = '100px';
    const colSel = T.select([], '');
    const headerBox = T.checkbox('每份保留表头', true);
    const baseInp = T.input('text', '文件名前缀', 'part');
    const list = T.h('div', { class: 'stack' });
    let parts = []; /* {name, text, rows} */
    const refreshCols = () => {
      const rows = parseCSV(inp.value);
      const head = rows[0] || [];
      const cur = colSel.value;
      colSel.innerHTML = '';
      head.forEach((h, i) => colSel.appendChild(T.h('option', { value: String(i), text: h || ('列' + (i + 1)) })));
      if (cur && Number(cur) < head.length) colSel.value = cur;
    };
    const renderParts = () => {
      list.innerHTML = '';
      if (!parts.length) return;
      const tb = T.h('tbody');
      parts.forEach((p) => {
        tb.appendChild(T.h('tr', {}, [
          T.h('td', { text: p.name }),
          T.h('td', { text: p.rows + ' 行数据' }),
          T.h('td', { text: T.fmtBytes(enc.encode(p.text).length) }),
          T.h('td', {}, T.btn('下载', 'btn-ghost btn-sm', () =>
            T.download(p.name, '\uFEFF' + p.text, 'text/csv;charset=utf-8'))),
        ]));
      });
      list.appendChild(T.h('table', { class: 'kv' }, tb));
      list.appendChild(T.btn('全部打包 ZIP 下载', 'btn-primary', () => {
        const zip = buildZip(parts.map((p) => ({
          name: p.name, data: enc.encode('\uFEFF' + p.text),
        })));
        T.download((baseInp.value.trim() || 'parts') + '.zip',
          new Blob([zip], { type: 'application/zip' }));
      }));
    };
    const split = () => {
      err.clear(); parts = [];
      try {
        const rows = parseCSV(inp.value);
        if (rows.length < 2) throw new Error('CSV 至少需要表头加一行数据');
        const head = rows[0], body = rows.slice(1);
        const base = (baseInp.value.trim() || 'part').replace(/[\\/:*?"<>|]/g, '_');
        const make = (name, dataRows) => ({
          name, rows: dataRows.length,
          text: toCSV((headerBox.box.checked ? [head] : []).concat(dataRows)),
        });
        if (mode.get() === 'rows') {
          const n = parseInt(rowsInp.value, 10);
          if (!(n >= 1)) throw new Error('每份行数至少为 1');
          for (let i = 0; i < body.length; i += n)
            parts.push(make(base + '-' + (parts.length + 1) + '.csv', body.slice(i, i + n)));
        } else {
          const col = Number(colSel.value || 0);
          const groups = new Map();
          body.forEach((r) => {
            const k = r[col] == null ? '' : r[col];
            if (!groups.has(k)) groups.set(k, []);
            groups.get(k).push(r);
          });
          groups.forEach((dataRows, k) => {
            const safe = String(k || '空值').replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
            parts.push(make(base + '-' + safe + '.csv', dataRows));
          });
        }
        renderParts();
        T.toast('已拆成 ' + parts.length + ' 份');
      } catch (e) { err.show(e.message || String(e)); renderParts(); }
    };
    const drop = T.fileDrop('.csv,text/csv', false, async (files) => {
      inp.value = await files[0].text();
      baseInp.value = files[0].name.replace(/\.csv$/i, '') || 'part';
      refreshCols();
      T.toast('已载入 ' + files[0].name);
    }, '选择 .csv 文件');
    inp.addEventListener('input', T.debounce(refreshCols, 300));
    refreshCols();
    root.appendChild(T.h('div', { class: 'stack' }, [
      inp, drop,
      T.h('div', { class: 'tool-toolbar' }, [
        T.h('div', { class: 'row wrap' }, [
          mode, T.field('每份行数', rowsInp), T.field('拆分列', colSel),
          T.field('文件名前缀', baseInp), headerBox,
          T.btn('拆分', 'btn-primary', split),
        ]),
      ]),
      err.el, list,
      T.h('p', { class: 'hint', text: '按列值拆分时每个唯一值生成一份；下载的 CSV 带 UTF-8 BOM，Excel 打开不乱码；ZIP 为本机生成的存储型压缩包。' }),
    ]));
  };

  /* exposed for smoke tests */
  window.BOX_TOOLS._convert3test = {
    parseTar, buildTar, parseToml, toToml, parseIni, toIni,
    parseProperties, toProperties, b62Encode, b62Decode, b45Encode, b45Decode,
    a85Encode, a85Decode, ASCII85_ALPHA, B85_RFC1924, z85Encode, z85Decode,
    b91Encode, b91Decode, radixConvert, buildZip, crc32, parseCSV, toCSV,
    bbcodeToMarkdown, htmlToBbcode,
  };
})();
