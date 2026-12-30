/* Daily / doc / media tools: pdfmerge, pdfsplit, timer, notes, units,
   time, countdown, todo, aud2wav. Own implementation, all local. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  /* ---------- shared helpers ---------- */
  const pad2 = (n) => String(n).padStart(2, '0');
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function progressBar() {
    const fill = document.createElement('i');
    const wrap = document.createElement('div');
    wrap.className = 'progress';
    wrap.appendChild(fill);
    return {
      el: wrap,
      set(frac) { fill.style.width = Math.max(0, Math.min(1, frac || 0)) * 100 + '%'; },
    };
  }

  /* Run fn on an interval; auto-stop once the tool root leaves the page. */
  function ticker(root, ms, fn) {
    fn();
    const id = setInterval(() => {
      if (!document.body.contains(root)) { clearInterval(id); return; }
      fn();
    }, ms);
    return id;
  }

  let audioCtx = null;
  function beep(times) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const t0 = audioCtx.currentTime + 0.02;
      for (let i = 0; i < (times || 3); i++) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 880;
        const start = t0 + i * 0.28;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(start);
        osc.stop(start + 0.25);
      }
    } catch (e) { /* sound is best-effort */ }
  }

  function fmtDateTime(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }
  function fmtUTC(d) {
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate()) +
      ' ' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ':' + pad2(d.getUTCSeconds()) + ' UTC';
  }
  function relTime(ms) {
    const diff = ms - Date.now();
    const abs = Math.abs(diff);
    const units = [[31557600000, '年'], [2592000000, '个月'], [604800000, '周'],
      [86400000, '天'], [3600000, '小时'], [60000, '分钟'], [1000, '秒']];
    if (abs < 5000) return '刚刚';
    for (const [size, label] of units) {
      if (abs >= size) {
        const v = Math.floor(abs / size);
        return v + ' ' + label + (diff > 0 ? '后' : '前');
      }
    }
    return '刚刚';
  }
  /* value string for <input type="datetime-local"> in local time */
  function dtLocalValue(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  const isPdfFile = (f) => /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name);
  async function loadPdf(file) {
    if (!window.PDFLib) throw new Error('PDF 组件未加载，请刷新页面后重试');
    const bytes = await file.arrayBuffer();
    const doc = await window.PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true });
    return { file, bytes, pages: doc.getPageCount() };
  }
  const pdfErr = (name) => '无法读取「' + name + '」，文件可能已损坏或受密码保护';

  /* ================= 1. pdfmerge ================= */
  window.BOX_TOOLS.pdfmerge = function (root, T) {
    const err = T.errorBox();
    const listEl = T.h('div', { class: 'stack' });
    const summary = T.h('span', { class: 'hint', text: '尚未添加文件' });
    let items = []; // {file, bytes, pages}
    let busy = false;

    const mergeBtn = T.btn('合并并下载 merged.pdf', 'btn-primary', merge);
    const clearBtn = T.btn('清空列表', 'btn-ghost btn-sm', () => { items = []; err.clear(); render(); });

    function render() {
      listEl.innerHTML = '';
      if (!items.length) {
        listEl.appendChild(T.h('div', { class: 'hint', text: '添加至少一个 PDF 后即可合并，顺序可上下调整。' }));
      }
      items.forEach((it, i) => {
        const up = T.btn('↑ 上移', 'btn-ghost btn-sm', () => { swap(i, i - 1); });
        const down = T.btn('↓ 下移', 'btn-ghost btn-sm', () => { swap(i, i + 1); });
        up.disabled = i === 0 || busy;
        down.disabled = i === items.length - 1 || busy;
        const del = T.btn('删除', 'btn-ghost btn-sm', () => { items.splice(i, 1); render(); });
        del.disabled = busy;
        const name = T.h('div', {}, [
          T.h('strong', { text: (i + 1) + '. ' + it.file.name }),
          T.h('div', { class: 'hint', text: it.pages + ' 页 · ' + T.fmtBytes(it.file.size) }),
        ]);
        name.style.flex = '1';
        name.style.minWidth = '0';
        name.style.wordBreak = 'break-all';
        listEl.appendChild(T.h('div', { class: 'row wrap' }, [name, up, down, del]));
      });
      const totalPages = items.reduce((s, it) => s + it.pages, 0);
      const totalSize = items.reduce((s, it) => s + it.file.size, 0);
      summary.textContent = items.length
        ? '共 ' + items.length + ' 个文件 · ' + totalPages + ' 页 · ' + T.fmtBytes(totalSize)
        : '尚未添加文件';
      mergeBtn.disabled = busy || !items.length;
      clearBtn.disabled = busy || !items.length;
    }
    function swap(a, b) {
      if (b < 0 || b >= items.length) return;
      const t = items[a]; items[a] = items[b]; items[b] = t;
      render();
    }

    async function addFiles(files) {
      err.clear();
      const pdfs = files.filter(isPdfFile);
      if (pdfs.length < files.length) err.show('已忽略非 PDF 文件，只接受 .pdf');
      for (const f of pdfs) {
        try { items.push(await loadPdf(f)); }
        catch (e) { err.show(pdfErr(f.name)); }
        render();
      }
    }

    async function merge() {
      if (!items.length || busy) return;
      busy = true; render(); err.clear();
      try {
        const { PDFDocument } = window.PDFLib;
        const out = await PDFDocument.create();
        for (const it of items) {
          const src = await PDFDocument.load(it.bytes, { ignoreEncryption: true });
          const copied = await out.copyPages(src, src.getPageIndices());
          copied.forEach((p) => out.addPage(p));
        }
        const bytes = await out.save();
        T.download('merged.pdf', new Blob([bytes], { type: 'application/pdf' }));
        T.toast('合并完成，共 ' + out.getPageCount() + ' 页');
      } catch (e) {
        err.show('合并失败：' + (e && e.message ? e.message : '未知错误'));
      } finally { busy = false; render(); }
    }

    root.appendChild(T.fileDrop('application/pdf,.pdf', true, addFiles, '点击选择多个 PDF，或把文件拖到这里'));
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [mergeBtn, clearBtn]), summary,
    ]));
    root.appendChild(listEl);
    root.appendChild(err.el);
    root.appendChild(T.h('p', { class: 'hint', text: '文件只在本机浏览器内合并，不上传服务器。' }));
    render();
  };

  /* ================= 2. pdfsplit ================= */
  window.BOX_TOOLS.pdfsplit = function (root, T) {
    const err = T.errorBox();
    const info = T.h('div', { class: 'hint', text: '尚未选择文件' });
    const rangeInput = T.input('text', '例如 1-3,5,8-（留空表示全部页）');
    let current = null; // {file, bytes, pages}
    let busy = false;

    const extractBtn = T.btn('提取所选页并下载', 'btn-primary', extract);
    const eachBtn = T.btn('每页拆成独立 PDF', 'btn-ghost', splitEach);
    extractBtn.disabled = true;
    eachBtn.disabled = true;

    function baseName() {
      return current ? current.file.name.replace(/\.pdf$/i, '') : 'document';
    }
    function parseRange(text, total) {
      const s = String(text || '').trim();
      if (!s) return Array.from({ length: total }, (_, i) => i);
      const pages = [];
      const seen = new Set();
      for (const rawPart of s.split(/[,，、\s]+/).filter(Boolean)) {
        const part = rawPart.replace(/[~～—–]/g, '-');
        let start, end;
        if (/^\d+$/.test(part)) {
          start = end = parseInt(part, 10);
        } else {
          const m = part.match(/^(\d*)-(\d*)$/);
          if (!m || (m[1] === '' && m[2] === '')) throw new Error('页码格式不对：「' + rawPart + '」，请用 1-3,5,8- 这样的写法');
          start = m[1] === '' ? 1 : parseInt(m[1], 10);
          end = m[2] === '' ? total : parseInt(m[2], 10);
        }
        if (start < 1 || end > total) throw new Error('页码超出范围：该文件共 ' + total + ' 页，「' + rawPart + '」不在 1-' + total + ' 内');
        if (start > end) throw new Error('范围起始页大于结束页：「' + rawPart + '」');
        for (let p = start; p <= end; p++) {
          if (!seen.has(p)) { seen.add(p); pages.push(p); }
        }
      }
      if (!pages.length) throw new Error('没有选中任何页');
      return pages.map((p) => p - 1); // to 0-based indices
    }

    async function buildPdf(indices) {
      const { PDFDocument } = window.PDFLib;
      const src = await PDFDocument.load(current.bytes, { ignoreEncryption: true });
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, indices);
      copied.forEach((p) => out.addPage(p));
      return out.save();
    }

    async function extract() {
      if (!current || busy) return;
      err.clear();
      let indices;
      try { indices = parseRange(rangeInput.value, current.pages); }
      catch (e) { err.show(e.message); return; }
      busy = true; syncBtns();
      try {
        const bytes = await buildPdf(indices);
        T.download(baseName() + '-提取' + indices.length + '页.pdf',
          new Blob([bytes], { type: 'application/pdf' }));
        T.toast('已提取 ' + indices.length + ' 页');
      } catch (e) { err.show('提取失败：' + (e && e.message ? e.message : '未知错误')); }
      finally { busy = false; syncBtns(); }
    }

    async function splitEach() {
      if (!current || busy) return;
      err.clear();
      busy = true; syncBtns();
      try {
        for (let i = 0; i < current.pages; i++) {
          const bytes = await buildPdf([i]);
          T.download(baseName() + '-第' + (i + 1) + '页.pdf',
            new Blob([bytes], { type: 'application/pdf' }));
          info.textContent = '正在拆分：第 ' + (i + 1) + ' / ' + current.pages + ' 页…';
          await sleep(350); // stagger downloads so the browser keeps them all
        }
        info.textContent = current.file.name + ' · 共 ' + current.pages + ' 页 · ' + T.fmtBytes(current.file.size);
        T.toast('已拆分为 ' + current.pages + ' 个 PDF');
      } catch (e) { err.show('拆分失败：' + (e && e.message ? e.message : '未知错误')); }
      finally { busy = false; syncBtns(); }
    }

    function syncBtns() {
      extractBtn.disabled = busy || !current;
      eachBtn.disabled = busy || !current;
    }

    async function pick(files) {
      err.clear();
      const f = files[0];
      if (!f) return;
      if (!isPdfFile(f)) { err.show('请选择 PDF 文件'); return; }
      try {
        current = await loadPdf(f);
        info.textContent = f.name + ' · 共 ' + current.pages + ' 页 · ' + T.fmtBytes(f.size);
        T.toast('已读取，共 ' + current.pages + ' 页');
      } catch (e) {
        current = null;
        info.textContent = '尚未选择文件';
        err.show(pdfErr(f.name));
      }
      syncBtns();
    }

    root.appendChild(T.fileDrop('application/pdf,.pdf', false, pick, '点击选择一个 PDF，或把文件拖到这里'));
    root.appendChild(T.h('div', { class: 'stack' }, [
      info,
      T.field('要提取的页码范围', rangeInput, '支持 1-3、5、8-（到末页）、-3（从首页）组合，逗号分隔；留空提取全部'),
      T.h('div', { class: 'row wrap' }, [extractBtn, eachBtn]),
      T.h('p', { class: 'hint', text: '每页拆分会依次触发多个下载，浏览器若询问是否允许多文件下载请选择允许。文件不上传。' }),
    ]));
    root.appendChild(err.el);
  };

  /* ================= 3. timer ================= */
  window.BOX_TOOLS.timer = function (root, T) {
    const focusInput = T.input('number', '25', 25);
    focusInput.min = '1'; focusInput.max = '180';
    const breakInput = T.input('number', '5', 5);
    breakInput.min = '1'; breakInput.max = '60';
    const phaseChip = T.h('span', { class: 'chip', text: '专注阶段' });
    const roundsChip = T.h('span', { class: 'chip', text: '已完成 0 轮专注' });
    const display = T.h('div', { class: 'big-display', text: '25:00' });
    const bar = progressBar();
    const err = T.errorBox();

    let phase = 'focus';           // 'focus' | 'break'
    let running = false;
    let endAt = 0;                 // timestamp when current phase ends
    let remainingMs = 25 * 60000;  // authoritative while paused
    let rounds = 0;

    const startBtn = T.btn('开始专注', 'btn-primary', toggle);
    const resetBtn = T.btn('重置', 'btn-ghost', reset);

    function phaseMinutes(p) {
      const v = parseFloat(p === 'focus' ? focusInput.value : breakInput.value);
      return v;
    }
    function phaseTotalMs() { return Math.round(phaseMinutes(phase) * 60000); }

    function paint() {
      const left = running ? Math.max(0, endAt - Date.now()) : remainingMs;
      const totalSec = Math.ceil(left / 1000);
      const mm = Math.floor(totalSec / 60);
      const ss = totalSec % 60;
      display.textContent = pad2(mm) + ':' + pad2(ss);
      const total = phaseTotalMs();
      bar.set(total > 0 ? 1 - left / total : 0);
      phaseChip.textContent = phase === 'focus' ? '专注阶段' : '休息阶段';
      roundsChip.textContent = '已完成 ' + rounds + ' 轮专注';
      startBtn.textContent = running ? '暂停' : (left < total ? '继续' : (phase === 'focus' ? '开始专注' : '开始休息'));
    }

    function switchPhase() {
      beep(3);
      if (phase === 'focus') {
        rounds += 1;
        phase = 'break';
        T.toast('专注完成，休息一下');
      } else {
        phase = 'focus';
        T.toast('休息结束，开始专注');
      }
      remainingMs = phaseTotalMs();
      endAt = Date.now() + remainingMs; // auto-continue into next phase
      running = true;
    }

    function tick() {
      if (running && Date.now() >= endAt) switchPhase();
      paint();
    }

    function validDurations() {
      const f = phaseMinutes('focus');
      const b = phaseMinutes('break');
      if (!(f > 0 && f <= 180)) { err.show('专注时长需在 1-180 分钟之间'); return false; }
      if (!(b > 0 && b <= 60)) { err.show('休息时长需在 1-60 分钟之间'); return false; }
      err.clear();
      return true;
    }

    function toggle() {
      if (!validDurations()) return;
      if (running) {
        remainingMs = Math.max(0, endAt - Date.now());
        running = false;
      } else {
        if (remainingMs <= 0) remainingMs = phaseTotalMs();
        endAt = Date.now() + remainingMs;
        running = true;
      }
      paint();
    }

    function reset() {
      running = false;
      phase = 'focus';
      if (validDurations()) remainingMs = phaseTotalMs();
      paint();
    }

    [focusInput, breakInput].forEach((el) => el.addEventListener('change', () => {
      if (!running && validDurations()) { remainingMs = phaseTotalMs(); paint(); }
    }));

    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'row wrap' }, [phaseChip, roundsChip]),
      display,
      bar.el,
      T.h('div', { class: 'tool-grid' }, [
        T.field('专注分钟', focusInput),
        T.field('休息分钟', breakInput),
      ]),
      T.h('div', { class: 'row wrap' }, [startBtn, resetBtn]),
      T.h('p', { class: 'hint', text: '阶段结束会自动切换并蜂鸣提示；切到其他标签页计时也不会漂移。' }),
    ]));
    root.appendChild(err.el);
    ticker(root, 200, tick);
  };

  /* ================= 4. notes ================= */
  window.BOX_TOOLS.notes = function (root, T) {
    const KEY = 'box_notes_v1';
    let notes = T.store.get(KEY, []);
    if (!Array.isArray(notes)) notes = [];
    let activeId = notes.length ? notes[0].id : null;

    const listEl = T.h('div', { class: 'stack' });
    const titleInput = T.input('text', '笔记标题');
    const bodyInput = T.textarea('在这里写点什么，自动保存到浏览器…', 16);
    const meta = T.h('span', { class: 'hint' });
    const err = T.errorBox();

    function active() { return notes.find((n) => n.id === activeId) || null; }
    function save() { T.store.set(KEY, notes); }

    function renderList() {
      listEl.innerHTML = '';
      if (!notes.length) {
        listEl.appendChild(T.h('div', { class: 'hint', text: '还没有笔记，点「新建笔记」开始。' }));
        return;
      }
      notes.forEach((n) => {
        const preview = (n.body || '').replace(/\s+/g, ' ').slice(0, 40);
        const item = T.btn('', n.id === activeId ? 'btn-primary' : 'btn-ghost', () => {
          activeId = n.id; renderList(); renderEditor();
        });
        item.style.width = '100%';
        item.style.textAlign = 'left';
        item.style.whiteSpace = 'normal';
        item.appendChild(T.h('div', {}, [
          T.h('strong', { text: n.title || '未命名笔记' }),
          T.h('div', { class: 'hint', text: preview || '（空）' }),
          T.h('div', { class: 'hint', text: fmtDateTime(new Date(n.updated || Date.now())) }),
        ]));
        listEl.appendChild(item);
      });
    }

    function renderEditor() {
      const n = active();
      titleInput.disabled = !n;
      bodyInput.disabled = !n;
      titleInput.value = n ? (n.title || '') : '';
      bodyInput.value = n ? (n.body || '') : '';
      paintMeta();
    }
    function paintMeta() {
      const n = active();
      if (!n) { meta.textContent = ''; return; }
      const body = bodyInput.value;
      const chars = body.replace(/\s/g, '').length;
      const lines = body ? body.split('\n').length : 0;
      meta.textContent = '共 ' + notes.length + ' 条 · 本条 ' + chars + ' 字 · ' + lines +
        ' 行 · 保存于 ' + fmtDateTime(new Date(n.updated || Date.now()));
    }

    const persist = T.debounce(() => {
      const n = active();
      if (!n) return;
      n.title = titleInput.value;
      n.body = bodyInput.value;
      n.updated = Date.now();
      save();
      renderList();
      paintMeta();
    }, 300);
    titleInput.addEventListener('input', persist);
    bodyInput.addEventListener('input', () => { paintMeta(); persist(); });

    function newNote() {
      const n = { id: uid(), title: '', body: '', updated: Date.now() };
      notes.unshift(n);
      activeId = n.id;
      save(); renderList(); renderEditor();
      titleInput.focus();
    }
    function deleteNote() {
      const n = active();
      if (!n) { T.toast('没有可删除的笔记'); return; }
      if (!window.confirm('删除笔记「' + (n.title || '未命名笔记') + '」？此操作不可恢复。')) return;
      notes = notes.filter((x) => x.id !== n.id);
      activeId = notes.length ? notes[0].id : null;
      save(); renderList(); renderEditor();
      T.toast('已删除');
    }
    function exportAll(kind) {
      if (!notes.length) { T.toast('还没有笔记可导出'); return; }
      const text = kind === 'md'
        ? notes.map((n) => '# ' + (n.title || '未命名笔记') + '\n\n' + (n.body || '')).join('\n\n---\n\n') + '\n'
        : notes.map((n) => (n.title || '未命名笔记') + '\n' + (n.body || '')).join('\n\n----------------\n\n') + '\n';
      T.download('随手笔记.' + kind, text, kind === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8');
    }

    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap' }, [
        T.btn('＋ 新建笔记', 'btn-primary btn-sm', newNote),
        T.btn('删除本条', 'btn-ghost btn-sm', deleteNote),
        T.btn('导出 .md', 'btn-ghost btn-sm', () => exportAll('md')),
        T.btn('导出 .txt', 'btn-ghost btn-sm', () => exportAll('txt')),
      ]),
      meta,
    ]));
    root.appendChild(T.h('div', { class: 'tool-grid' }, [
      T.h('div', { class: 'pane' }, [T.h('div', { class: 'pane-label', text: '笔记列表' }), listEl]),
      T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: '编辑（自动保存）' }),
        T.h('div', { class: 'stack' }, [titleInput, bodyInput]),
      ]),
    ]));
    root.appendChild(err.el);
    root.appendChild(T.h('p', { class: 'hint', text: '笔记只存在本机浏览器 localStorage，清除站点数据会丢失，重要内容请导出备份。' }));

    if (!notes.length) {
      const n = { id: uid(), title: '第一条笔记', body: '', updated: Date.now() };
      notes = [n]; activeId = n.id; save();
    }
    renderList();
    renderEditor();
  };

  /* ================= 5. units ================= */
  window.BOX_TOOLS.units = function (root, T) {
    /* factor = how many base units one of this unit equals */
    const CATS = {
      length: { label: '长度', units: [
        ['mm', '毫米 mm', 0.001], ['cm', '厘米 cm', 0.01], ['m', '米 m', 1],
        ['km', '千米 km', 1000], ['in', '英寸 in', 0.0254], ['ft', '英尺 ft', 0.3048],
        ['yd', '码 yd', 0.9144], ['mi', '英里 mi', 1609.344], ['li', '里', 500],
        ['nmi', '海里', 1852],
      ] },
      weight: { label: '重量', units: [
        ['mg', '毫克 mg', 0.001], ['g', '克 g', 1], ['kg', '千克 kg', 1000],
        ['t', '吨 t', 1e6], ['oz', '盎司 oz', 28.349523125], ['lb', '磅 lb', 453.59237],
        ['jin', '斤', 500], ['liang', '两', 50],
      ] },
      temp: { label: '温度', units: [
        ['c', '摄氏度 °C', 1], ['f', '华氏度 °F', 1], ['k', '开尔文 K', 1],
      ] },
      storage: { label: '存储', units: [
        ['bit', '比特 bit', 0.125], ['B', '字节 B', 1], ['KB', 'KB（1000）', 1e3],
        ['MB', 'MB（1000²）', 1e6], ['GB', 'GB（1000³）', 1e9], ['TB', 'TB（1000⁴）', 1e12],
        ['KiB', 'KiB（1024）', 1024], ['MiB', 'MiB（1024²）', 1048576],
        ['GiB', 'GiB（1024³）', 1073741824], ['TiB', 'TiB（1024⁴）', 1099511627776],
      ] },
      time: { label: '时间', units: [
        ['ms', '毫秒 ms', 0.001], ['s', '秒 s', 1], ['min', '分钟 min', 60],
        ['h', '小时 h', 3600], ['d', '天 d', 86400], ['wk', '周', 604800],
        ['yr', '年（365 天）', 31536000],
      ] },
      area: { label: '面积', units: [
        ['cm2', '平方厘米 cm²', 0.0001], ['m2', '平方米 m²', 1], ['km2', '平方千米 km²', 1e6],
        ['ha', '公顷 ha', 10000], ['mu', '亩', 2000 / 3], ['acre', '英亩 acre', 4046.8564224],
        ['ft2', '平方英尺 ft²', 0.09290304],
      ] },
      speed: { label: '速度', units: [
        ['ms', '米/秒 m/s', 1], ['kmh', '千米/时 km/h', 1000 / 3600],
        ['mph', '英里/时 mph', 0.44704], ['kn', '节 kn', 1852 / 3600],
        ['fts', '英尺/秒 ft/s', 0.3048],
      ] },
    };
    const DEFAULTS = { // [leftUnit, rightUnit, sampleValue]
      length: ['m', 'ft', 1], weight: ['kg', 'jin', 1], temp: ['c', 'f', 25],
      storage: ['GB', 'GiB', 1], time: ['h', 'min', 1], area: ['m2', 'mu', 100],
      speed: ['kmh', 'ms', 60],
    };

    let cat = 'length';
    let lastSide = 'left';
    const leftVal = T.input('number', '输入数值');
    const rightVal = T.input('number', '输入数值');
    let leftUnit = T.select([], '');
    let rightUnit = T.select([], '');
    const tableWrap = T.h('div');
    const err = T.errorBox();

    function unitOf(key) { return CATS[cat].units.find((u) => u[0] === key); }
    function toBase(v, key) {
      if (cat === 'temp') {
        if (key === 'c') return v;
        if (key === 'f') return (v - 32) * 5 / 9;
        return v - 273.15; // K -> °C
      }
      return v * unitOf(key)[2];
    }
    function fromBase(v, key) {
      if (cat === 'temp') {
        if (key === 'c') return v;
        if (key === 'f') return v * 9 / 5 + 32;
        return v + 273.15;
      }
      return v / unitOf(key)[2];
    }
    function convert(v, from, to) { return fromBase(toBase(v, from), to); }
    function fmtNum(v) {
      if (!isFinite(v)) return '';
      if (v === 0) return '0';
      const abs = Math.abs(v);
      if (abs >= 1e15 || abs < 1e-9) return v.toExponential(6).replace(/\.?0+e/, 'e');
      return String(parseFloat(v.toPrecision(12)));
    }

    function rebuildUnits() {
      const opts = CATS[cat].units.map((u) => [u[0], u[1]]);
      const [dl, dr, sample] = DEFAULTS[cat];
      const newLeft = T.select(opts, dl);
      const newRight = T.select(opts, dr);
      leftUnit.replaceWith(newLeft); leftUnit = newLeft;
      rightUnit.replaceWith(newRight); rightUnit = newRight;
      leftUnit.addEventListener('change', () => { lastSide = 'left'; sync(); });
      rightUnit.addEventListener('change', () => { lastSide = 'left'; sync(); });
      leftVal.value = sample;
      lastSide = 'left';
      sync();
    }

    function sync() {
      err.clear();
      const src = lastSide === 'left' ? leftVal : rightVal;
      const dst = lastSide === 'left' ? rightVal : leftVal;
      const srcUnit = lastSide === 'left' ? leftUnit.value : rightUnit.value;
      const dstUnit = lastSide === 'left' ? rightUnit.value : leftUnit.value;
      if (src.value.trim() === '') { dst.value = ''; paintTable(); return; }
      const v = parseFloat(src.value);
      if (!isFinite(v)) { err.show('请输入有效数字'); dst.value = ''; return; }
      dst.value = fmtNum(convert(v, srcUnit, dstUnit));
      paintTable();
    }

    function paintTable() {
      const fromKey = leftUnit.value;
      const fromLabel = unitOf(fromKey)[1];
      const rows = CATS[cat].units
        .filter((u) => u[0] !== fromKey)
        .map((u) => ['1 ' + fromLabel, fmtNum(convert(1, fromKey, u[0])) + ' ' + u[1]]);
      tableWrap.innerHTML = '';
      tableWrap.appendChild(T.h('div', { class: 'pane-label', text: '常用对照（以左侧单位为基准）' }));
      tableWrap.appendChild(T.kvTable(rows));
    }

    leftVal.addEventListener('input', () => { lastSide = 'left'; sync(); });
    rightVal.addEventListener('input', () => { lastSide = 'right'; sync(); });

    const seg = T.seg(Object.keys(CATS).map((k) => [k, CATS[k].label]), cat, (v) => {
      cat = v; rebuildUnits();
    });
    const swapBtn = T.btn('⇄ 交换单位', 'btn-ghost btn-sm', () => {
      const t = leftUnit.value;
      leftUnit.value = rightUnit.value;
      rightUnit.value = t;
      lastSide = 'left';
      sync();
    });

    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'row wrap' }, [seg, swapBtn]),
      T.h('div', { class: 'tool-grid' }, [
        T.h('div', { class: 'pane' }, [
          T.h('div', { class: 'pane-label', text: '从' }),
          T.h('div', { class: 'stack' }, [leftVal, leftUnit]),
        ]),
        T.h('div', { class: 'pane' }, [
          T.h('div', { class: 'pane-label', text: '换算为' }),
          T.h('div', { class: 'stack' }, [rightVal, rightUnit]),
        ]),
      ]),
      tableWrap,
    ]));
    root.appendChild(err.el);
    rebuildUnits();
  };

  /* ================= 6. time ================= */
  window.BOX_TOOLS.time = function (root, T) {
    const nowSec = T.h('strong', { text: '-' });
    const nowMs = T.h('strong', { text: '-' });
    const nowLocal = T.h('span', { class: 'hint' });

    const tsInput = T.input('text', '例如 1735689600 或 1735689600000');
    const tsErr = T.errorBox();
    const tsOut = T.h('div');
    let tsUnit = 'auto';
    const unitSeg = T.seg([['auto', '自动识别'], ['s', '秒'], ['ms', '毫秒']], 'auto', (v) => {
      tsUnit = v; convertTs();
    });

    const dtInput = T.input('datetime-local');
    const dtOut = T.h('div');
    const dtErr = T.errorBox();

    function describe(d) {
      const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '本地时区';
      return [
        ['本地时间', fmtDateTime(d) + '（' + week + '，' + tz + '）'],
        ['UTC 时间', fmtUTC(d)],
        ['ISO 8601', d.toISOString()],
        ['相对时间', relTime(d.getTime())],
        ['时间戳（秒）', String(Math.floor(d.getTime() / 1000))],
        ['时间戳（毫秒）', String(d.getTime())],
      ];
    }

    function convertTs() {
      tsErr.clear();
      tsOut.innerHTML = '';
      const raw = tsInput.value.trim();
      if (!raw) return;
      const v = Number(raw);
      if (!isFinite(v)) { tsErr.show('请输入纯数字时间戳'); return; }
      let ms;
      if (tsUnit === 's') ms = v * 1000;
      else if (tsUnit === 'ms') ms = v;
      else ms = Math.abs(v) < 1e11 ? v * 1000 : v; // ~5138 年前按秒计
      const d = new Date(ms);
      if (isNaN(d.getTime())) { tsErr.show('该时间戳超出可表示的日期范围'); return; }
      tsOut.appendChild(T.kvTable(describe(d)));
    }

    function convertDt() {
      dtErr.clear();
      dtOut.innerHTML = '';
      if (!dtInput.value) return;
      const d = new Date(dtInput.value); // datetime-local 按本地时区解析
      if (isNaN(d.getTime())) { dtErr.show('日期时间格式不对，请重新选择'); return; }
      dtOut.appendChild(T.kvTable(describe(d)));
      dtOut.appendChild(T.h('div', { class: 'row wrap' }, [
        T.copyBtn(() => String(Math.floor(d.getTime() / 1000)), '复制秒级时间戳'),
        T.copyBtn(() => String(d.getTime()), '复制毫秒时间戳'),
      ]));
    }

    tsInput.addEventListener('input', convertTs);
    dtInput.addEventListener('input', convertDt);
    dtInput.addEventListener('change', convertDt);

    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'pane' }, [
        T.h('div', { class: 'pane-label', text: '当前时间戳（实时）' }),
        T.h('div', { class: 'row wrap' }, [
          T.h('span', { class: 'chip' }, ['秒 ', nowSec]),
          T.copyBtn(() => nowSec.textContent, '复制秒'),
          T.h('span', { class: 'chip' }, ['毫秒 ', nowMs]),
          T.copyBtn(() => nowMs.textContent, '复制毫秒'),
          nowLocal,
        ]),
      ]),
      T.h('div', { class: 'tool-grid' }, [
        T.h('div', { class: 'pane' }, [
          T.h('div', { class: 'pane-label', text: '时间戳 → 日期' }),
          T.h('div', { class: 'stack' }, [
            T.h('div', { class: 'row wrap' }, [unitSeg]),
            tsInput,
            T.h('div', { class: 'row wrap' }, [
              T.btn('填入当前时间戳', 'btn-ghost btn-sm', () => {
                tsInput.value = String(Math.floor(Date.now() / 1000)); convertTs();
              }),
            ]),
            tsOut,
          ]),
        ]),
        T.h('div', { class: 'pane' }, [
          T.h('div', { class: 'pane-label', text: '日期 → 时间戳' }),
          T.h('div', { class: 'stack' }, [
            dtInput,
            T.h('div', { class: 'row wrap' }, [
              T.btn('设为现在', 'btn-ghost btn-sm', () => {
                dtInput.value = dtLocalValue(new Date()); convertDt();
              }),
            ]),
            dtOut,
          ]),
        ]),
      ]),
    ]));
    root.appendChild(tsErr.el);
    root.appendChild(dtErr.el);

    dtInput.value = dtLocalValue(new Date());
    convertDt();
    ticker(root, 200, () => {
      const now = Date.now();
      nowSec.textContent = String(Math.floor(now / 1000));
      nowMs.textContent = String(now);
      nowLocal.textContent = fmtDateTime(new Date(now));
    });
  };

  /* ================= 7. countdown ================= */
  window.BOX_TOOLS.countdown = function (root, T) {
    const KEY = 'box_countdowns_v1';
    let items = T.store.get(KEY, []);
    if (!Array.isArray(items)) items = [];

    const nameInput = T.input('text', '例如：产品上线 / 生日 / 考试');
    const dtInput = T.input('datetime-local');
    const listEl = T.h('div', { class: 'stack' });
    const err = T.errorBox();
    let painters = []; // functions updating each card's remaining text

    function save() { T.store.set(KEY, items); }

    function remainText(target) {
      const diff = target - Date.now();
      const abs = Math.abs(diff);
      const d = Math.floor(abs / 86400000);
      const h = Math.floor(abs % 86400000 / 3600000);
      const m = Math.floor(abs % 3600000 / 60000);
      const s = Math.floor(abs % 60000 / 1000);
      return {
        main: d + ' 天 ' + pad2(h) + ':' + pad2(m) + ':' + pad2(s),
        past: diff < 0,
      };
    }

    function render() {
      listEl.innerHTML = '';
      painters = [];
      if (!items.length) {
        listEl.appendChild(T.h('div', { class: 'hint', text: '还没有倒计时，在上方填名称和目标时间后添加。' }));
        return;
      }
      const sorted = items.slice().sort((a, b) => a.target - b.target);
      sorted.forEach((it) => {
        const big = T.h('div', { class: 'big-display', text: '-' });
        big.style.fontSize = 'clamp(30px,5vw,48px)';
        const status = T.h('span', { class: 'chip', text: '剩余' });
        const paint = () => {
          const r = remainText(it.target);
          big.textContent = r.main;
          status.textContent = r.past ? '已过去' : '还剩';
        };
        paint();
        painters.push(paint);
        const del = T.btn('删除', 'btn-ghost btn-sm', () => {
          items = items.filter((x) => x.id !== it.id);
          save(); render();
          T.toast('已删除倒计时');
        });
        listEl.appendChild(T.h('div', { class: 'pane' }, [
          T.h('div', { class: 'pane-label' }, [
            T.h('span', { text: it.name }),
            T.h('span', { class: 'hint', text: '目标 ' + fmtDateTime(new Date(it.target)) }),
          ]),
          big,
          T.h('div', { class: 'row wrap' }, [status, del]),
        ]));
      });
    }

    function add() {
      err.clear();
      if (!dtInput.value) { err.show('请选择目标日期时间'); return; }
      const target = new Date(dtInput.value).getTime();
      if (!isFinite(target)) { err.show('目标时间格式不对，请重新选择'); return; }
      items.push({ id: uid(), name: nameInput.value.trim() || '未命名倒计时', target });
      save(); render();
      nameInput.value = '';
      T.toast('倒计时已添加');
    }

    function quick(label, date) {
      const chip = T.btn(label, 'btn-ghost btn-sm', () => {
        dtInput.value = dtLocalValue(date());
        if (!nameInput.value.trim()) nameInput.value = label.replace(/（.*）$/, '');
      });
      return chip;
    }
    const now = () => new Date();
    const plusDays = (n) => () => { const d = now(); d.setDate(d.getDate() + n); return d; };
    const nextNewYear = () => new Date(now().getFullYear() + 1, 0, 1, 0, 0);

    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'tool-grid' }, [
        T.field('倒计时名称', nameInput),
        T.field('目标日期时间', dtInput),
      ]),
      T.h('div', { class: 'row wrap' }, [
        T.btn('添加倒计时', 'btn-primary', add),
        quick('明天', plusDays(1)),
        quick('一周后', plusDays(7)),
        quick('30 天后', plusDays(30)),
        quick('元旦', nextNewYear),
      ]),
      listEl,
      T.h('p', { class: 'hint', text: '倒计时保存在本机浏览器，刷新后仍在；已过期的会显示已过去多久。' }),
    ]));
    root.appendChild(err.el);
    nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    render();
    ticker(root, 500, () => painters.forEach((p) => p()));
  };

  /* ================= 8. todo ================= */
  window.BOX_TOOLS.todo = function (root, T) {
    const KEY = 'box_todo_v1';
    let todos = T.store.get(KEY, []);
    if (!Array.isArray(todos)) todos = [];
    let filter = 'all';

    const input = T.input('text', '输入待办事项，按 Enter 添加');
    const priSelect = T.select([['high', '高优先级'], ['mid', '中优先级'], ['low', '低优先级']], 'mid');
    const listEl = T.h('div', { class: 'stack' });
    const bar = progressBar();
    const stats = T.h('span', { class: 'hint' });
    const PRI = {
      high: { label: '高', bg: '#f6d5d5' },
      mid: { label: '中', bg: '#f7e8bd' },
      low: { label: '低', bg: '#d9ecd2' },
    };
    const PRI_ORDER = { high: 0, mid: 1, low: 2 };

    function save() { T.store.set(KEY, todos); }

    function render() {
      listEl.innerHTML = '';
      const visible = todos
        .filter((t) => filter === 'all' || (filter === 'done' ? t.done : !t.done))
        .sort((a, b) => (a.done - b.done) ||
          (PRI_ORDER[a.pri] - PRI_ORDER[b.pri]) || (a.created - b.created));
      if (!visible.length) {
        listEl.appendChild(T.h('div', {
          class: 'hint',
          text: todos.length ? '当前筛选下没有事项。' : '还没有待办，在上方输入后按 Enter 添加。',
        }));
      }
      visible.forEach((t) => {
        const check = T.h('input', { type: 'checkbox', class: 'check' });
        check.checked = !!t.done;
        check.addEventListener('change', () => { t.done = check.checked; save(); render(); });
        const text = T.h('span', { text: t.text });
        text.style.flex = '1';
        text.style.minWidth = '0';
        text.style.wordBreak = 'break-word';
        if (t.done) { text.style.textDecoration = 'line-through'; text.style.opacity = '0.55'; }
        const chip = T.h('span', { class: 'chip', text: PRI[t.pri] ? PRI[t.pri].label : '中' });
        if (PRI[t.pri]) chip.style.background = PRI[t.pri].bg;
        const del = T.btn('删除', 'btn-ghost btn-sm', () => {
          todos = todos.filter((x) => x.id !== t.id);
          save(); render();
        });
        listEl.appendChild(T.h('div', { class: 'row' }, [check, text, chip, del]));
      });
      const doneCount = todos.filter((t) => t.done).length;
      bar.set(todos.length ? doneCount / todos.length : 0);
      stats.textContent = todos.length
        ? '已完成 ' + doneCount + ' / ' + todos.length + '（' +
          Math.round(doneCount / todos.length * 100) + '%）'
        : '暂无事项';
    }

    function add() {
      const text = input.value.trim();
      if (!text) { T.toast('先输入待办内容'); input.focus(); return; }
      todos.push({ id: uid(), text, done: false, pri: priSelect.value, created: Date.now() });
      input.value = '';
      save(); render();
      input.focus();
    }

    const filterSeg = T.seg(
      [['all', '全部'], ['todo', '未完成'], ['done', '已完成']], 'all',
      (v) => { filter = v; render(); });

    root.appendChild(T.h('div', { class: 'stack' }, [
      T.h('div', { class: 'row wrap' }, [input, priSelect, T.btn('添加', 'btn-primary', add)]),
      T.h('div', { class: 'row wrap' }, [
        filterSeg,
        T.btn('清空已完成', 'btn-ghost btn-sm', () => {
          const before = todos.length;
          todos = todos.filter((t) => !t.done);
          save(); render();
          T.toast(before === todos.length ? '没有已完成的事项' : '已清空已完成事项');
        }),
        stats,
      ]),
      bar.el,
      listEl,
      T.h('p', { class: 'hint', text: '待办只存在本机浏览器，刷新后仍在。' }),
    ]));
    input.style.flex = '1';
    input.style.minWidth = '200px';
    priSelect.style.width = 'auto';
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    render();
  };

  /* ================= 9. aud2wav ================= */
  window.BOX_TOOLS.aud2wav = function (root, T) {
    const err = T.errorBox();
    const infoWrap = T.h('div');
    const rateSelect = T.select([
      ['0', '采样率：保持原样'], ['44100', '采样率：44100 Hz'],
      ['22050', '采样率：22050 Hz'], ['16000', '采样率：16000 Hz'],
    ], '0');
    const monoWrap = T.checkbox('转为单声道', false);
    const convertBtn = T.btn('转换并下载 WAV', 'btn-primary', convert);
    convertBtn.disabled = true;
    let decoded = null;   // AudioBuffer
    let sourceFile = null;
    let busy = false;
    let previewUrl = null;

    function fmtDuration(sec) {
      const m = Math.floor(sec / 60);
      const s = sec - m * 60;
      return m > 0 ? m + ' 分 ' + s.toFixed(1) + ' 秒' : s.toFixed(2) + ' 秒';
    }

    async function pick(files) {
      err.clear();
      const f = files[0];
      if (!f) return;
      sourceFile = f;
      decoded = null;
      convertBtn.disabled = true;
      infoWrap.innerHTML = '';
      infoWrap.appendChild(T.h('div', { class: 'hint', text: '正在解码「' + f.name + '」…' }));
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) throw new Error('当前浏览器不支持 WebAudio，无法解码音频');
        if (!audioCtx) audioCtx = new AC();
        const buf = await f.arrayBuffer();
        decoded = await audioCtx.decodeAudioData(buf.slice(0));
      } catch (e) {
        infoWrap.innerHTML = '';
        err.show('解码失败：「' + f.name + '」可能不是浏览器支持的音频格式（常见支持 MP3 / M4A / OGG / WAV / FLAC）');
        return;
      }
      infoWrap.innerHTML = '';
      infoWrap.appendChild(T.kvTable([
        ['文件名', f.name],
        ['时长', fmtDuration(decoded.duration)],
        ['采样率', decoded.sampleRate + ' Hz'],
        ['声道数', String(decoded.numberOfChannels)],
        ['源文件大小', T.fmtBytes(f.size)],
      ]));
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = URL.createObjectURL(f);
      const audio = T.h('audio', { controls: true, src: previewUrl });
      audio.style.width = '100%';
      audio.style.marginTop = '10px';
      infoWrap.appendChild(audio);
      convertBtn.disabled = false;
      T.toast('解码成功，可以转换');
    }

    async function renderBuffer() {
      const targetRate = parseInt(rateSelect.value, 10) || decoded.sampleRate;
      const mono = monoWrap.box.checked;
      const channels = mono ? 1 : decoded.numberOfChannels;
      if (targetRate === decoded.sampleRate && channels === decoded.numberOfChannels) {
        return decoded;
      }
      const frames = Math.max(1, Math.ceil(decoded.duration * targetRate));
      const offline = new OfflineAudioContext(channels, frames, targetRate);
      const src = offline.createBufferSource();
      src.buffer = decoded;
      src.connect(offline.destination);
      src.start();
      return offline.startRendering();
    }

    function encodeWav(buffer) {
      const channels = buffer.numberOfChannels;
      const rate = buffer.sampleRate;
      const frames = buffer.length;
      const bytesPerSample = 2;
      const blockAlign = channels * bytesPerSample;
      const dataSize = frames * blockAlign;
      const ab = new ArrayBuffer(44 + dataSize);
      const view = new DataView(ab);
      const writeStr = (off, s) => {
        for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
      };
      writeStr(0, 'RIFF');
      view.setUint32(4, 36 + dataSize, true);
      writeStr(8, 'WAVE');
      writeStr(12, 'fmt ');
      view.setUint32(16, 16, true);          // fmt chunk size
      view.setUint16(20, 1, true);           // PCM
      view.setUint16(22, channels, true);
      view.setUint32(24, rate, true);
      view.setUint32(28, rate * blockAlign, true);
      view.setUint16(32, blockAlign, true);
      view.setUint16(34, 16, true);          // bits per sample
      writeStr(36, 'data');
      view.setUint32(40, dataSize, true);
      const channelData = [];
      for (let c = 0; c < channels; c++) channelData.push(buffer.getChannelData(c));
      let off = 44;
      for (let i = 0; i < frames; i++) {
        for (let c = 0; c < channels; c++) {
          let v = channelData[c][i];
          v = Math.max(-1, Math.min(1, v));
          view.setInt16(off, v < 0 ? v * 0x8000 : v * 0x7fff, true);
          off += 2;
        }
      }
      return new Blob([ab], { type: 'audio/wav' });
    }

    async function convert() {
      if (!decoded || busy) return;
      err.clear();
      busy = true;
      convertBtn.disabled = true;
      convertBtn.textContent = '转换中…';
      try {
        const buffer = await renderBuffer();
        const blob = encodeWav(buffer);
        const name = (sourceFile ? sourceFile.name.replace(/\.[^.]+$/, '') : 'audio') + '.wav';
        T.download(name, blob);
        T.toast('转换完成：' + buffer.sampleRate + ' Hz · ' +
          buffer.numberOfChannels + ' 声道 · ' + T.fmtBytes(blob.size));
      } catch (e) {
        err.show('转换失败：' + (e && e.message ? e.message : '未知错误'));
      } finally {
        busy = false;
        convertBtn.disabled = !decoded;
        convertBtn.textContent = '转换并下载 WAV';
      }
    }

    root.appendChild(T.fileDrop('audio/*', false, pick, '点击选择音频文件（MP3 / M4A / OGG 等），或拖到这里'));
    root.appendChild(T.h('div', { class: 'stack' }, [
      infoWrap,
      T.h('div', { class: 'row wrap' }, [rateSelect, monoWrap, convertBtn]),
      T.h('p', { class: 'hint', text: '解码与编码全在本机完成，输出 16-bit PCM WAV；文件不上传。' }),
    ]));
    rateSelect.style.width = 'auto';
    root.appendChild(err.el);
  };
})();
