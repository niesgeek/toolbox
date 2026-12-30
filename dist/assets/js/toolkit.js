/* Toolkit: shared primitives for tool pages. Own implementation. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function h(tag, attrs, children) {
    const el = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'dataset') for (const d in v) el.dataset[d] = v[d];
      else el.setAttribute(k, v === true ? '' : v);
    }
    if (children != null) {
      (Array.isArray(children) ? children : [children]).forEach((c) => {
        if (c == null) return;
        el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
      });
    }
    return el;
  }

  const btn = (label, cls, onclick) =>
    h('button', { class: 'btn ' + (cls || 'btn-ghost'), type: 'button', onclick }, label);

  function field(label, control, hint) {
    return h('label', { class: 'field' }, [
      h('span', { class: 'field-label', text: label }),
      control,
      hint ? h('span', { class: 'hint', text: hint }) : null,
    ]);
  }

  const input = (type, placeholder, value) => {
    const el = h('input', { class: 'input', type: type || 'text', placeholder: placeholder || '' });
    if (value != null) el.value = value;
    return el;
  };

  const textarea = (placeholder, rows) =>
    h('textarea', { class: 'textarea', placeholder: placeholder || '', rows: rows || 10, spellcheck: 'false' });

  function select(options, value) {
    const el = h('select', { class: 'input select' });
    options.forEach((o) => {
      const [v, label] = Array.isArray(o) ? o : [o, o];
      const opt = h('option', { value: v, text: label });
      if (String(v) === String(value)) opt.selected = true;
      el.appendChild(opt);
    });
    return el;
  }

  function checkbox(label, checked) {
    const box = h('input', { type: 'checkbox', class: 'check' });
    box.checked = !!checked;
    const wrap = h('label', { class: 'check-wrap' }, [box, h('span', { text: label })]);
    wrap.box = box;
    return wrap;
  }

  function seg(options, value, onChange) {
    const wrap = h('div', { class: 'seg', role: 'tablist' });
    let cur = value;
    const paint = () => wrap.querySelectorAll('button').forEach((b) =>
      b.classList.toggle('on', b.dataset.v === String(cur)));
    options.forEach((o) => {
      const [v, label] = Array.isArray(o) ? o : [o, o];
      wrap.appendChild(h('button', {
        type: 'button', dataset: { v: String(v) },
        onclick: () => { cur = v; paint(); if (onChange) onChange(v); },
      }, label));
    });
    paint();
    wrap.get = () => cur;
    wrap.set = (v) => { cur = v; paint(); };
    return wrap;
  }

  function toast(msg) {
    let t = document.getElementById('toast');
    if (!t) { t = h('div', { id: 'toast', class: 'toast' }); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); toast('已复制'); return true; }
    catch (e) {
      const ta = h('textarea', {}); ta.value = text;
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (_) {}
      ta.remove();
      toast(ok ? '已复制' : '复制失败，请手动复制');
      return ok;
    }
  }

  const copyBtn = (getText, label) => btn(label || '复制结果', 'btn-ghost btn-sm', () => {
    const v = typeof getText === 'function' ? getText() : getText;
    if (v) copyText(v); else toast('没有可复制的内容');
  });

  function download(name, content, mime) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }

  function resultBox(placeholder) {
    const el = h('div', { class: 'result' }, h('span', { class: 'result-empty', text: placeholder || '结果会显示在这里' }));
    return {
      el,
      set(text) { el.textContent = text; el.classList.toggle('is-empty', !text); },
      setHTML(html) { el.innerHTML = html; },
      clear() { this.set(''); el.innerHTML = '<span class="result-empty">结果会显示在这里</span>'; },
    };
  }

  function errorBox() {
    const el = h('div', { class: 'error', hidden: true });
    return {
      el,
      show(msg) { el.textContent = msg; el.hidden = !msg; },
      clear() { el.hidden = true; el.textContent = ''; },
    };
  }

  function kvTable(rows) {
    const tb = h('tbody');
    rows.forEach(([k, v]) => tb.appendChild(h('tr', {}, [
      h('th', { text: k }), h('td', {}, typeof v === 'object' && v ? v : String(v == null ? '' : v)),
    ])));
    return h('table', { class: 'kv' }, tb);
  }

  function statGrid(items) {
    return h('div', { class: 'stat-grid' }, items.map(([num, label]) =>
      h('div', { class: 'stat-card' }, [
        h('div', { class: 'stat-num', text: String(num) }),
        h('div', { class: 'stat-label', text: label }),
      ])));
  }

  function fileDrop(accept, multiple, onFiles, label) {
    const file = h('input', { type: 'file', accept: accept || '', hidden: true });
    if (multiple) file.multiple = true;
    const zone = h('div', { class: 'dropzone', tabindex: '0', role: 'button' }, [
      h('div', { class: 'dropzone-icon', text: '▣' }),
      h('div', { class: 'dropzone-text', text: label || '点击选择文件，或把文件拖到这里' }),
      h('div', { class: 'hint', text: '文件只在本机浏览器处理，不上传' }),
      file,
    ]);
    const emit = (list) => { const arr = Array.from(list || []); if (arr.length) onFiles(arr); };
    zone.addEventListener('click', () => file.click());
    zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
    file.addEventListener('change', () => { emit(file.files); file.value = ''; });
    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('drag'); }));
    zone.addEventListener('drop', (e) => emit(e.dataTransfer.files));
    return zone;
  }

  const debounce = (fn, ms) => {
    let t; return function (...args) { clearTimeout(t); t = setTimeout(() => fn.apply(this, args), ms || 180); };
  };

  function onInput(els, fn) {
    const run = debounce(fn, 120);
    (Array.isArray(els) ? els : [els]).forEach((el) => {
      if (!el) return;
      el.addEventListener('input', run);
      el.addEventListener('change', run);
      if (el.box) el.box.addEventListener('change', run);
    });
    return fn;
  }

  function fmtBytes(n) {
    if (!isFinite(n)) return '-';
    const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
    let i = 0; while (Math.abs(n) >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    return (i === 0 ? String(Math.round(n)) : n.toFixed(2).replace(/\.?0+$/, '')) + ' ' + u[i];
  }

  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); }
      catch (e) { return fallback; }
    },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} },
    remove(key) { try { localStorage.removeItem(key); } catch (e) {} },
  };

  /* Standard two-pane text tool: input left, output right, actions on top. */
  function ioTool(root, opts) {
    const inp = textarea(opts.placeholder || '在这里输入…', opts.rows || 12);
    const out = textarea(opts.outPlaceholder || '结果…', opts.rows || 12);
    out.readOnly = true;
    const err = errorBox();
    const meta = h('span', { class: 'hint' });
    const actions = h('div', { class: 'row wrap' });
    (opts.actions || []).forEach((a) => actions.appendChild(a));
    actions.appendChild(copyBtn(() => out.value));
    if (opts.downloadName) actions.appendChild(btn('下载', 'btn-ghost btn-sm',
      () => out.value ? download(opts.downloadName, out.value) : toast('没有可下载的内容')));
    if (opts.example != null) actions.appendChild(btn('填入示例', 'btn-ghost btn-sm',
      () => { inp.value = opts.example; run(); }));
    actions.appendChild(btn('清空', 'btn-ghost btn-sm', () => { inp.value = ''; out.value = ''; err.clear(); meta.textContent = ''; inp.focus(); }));
    const run = () => {
      err.clear();
      try {
        const v = opts.transform(inp.value);
        out.value = v == null ? '' : String(v);
        meta.textContent = opts.meta ? opts.meta(inp.value, out.value) : '';
      } catch (e) { out.value = ''; err.show(e && e.message ? e.message : String(e)); }
    };
    if (opts.live !== false) onInput([inp].concat(opts.watch || []), run);
    root.appendChild(h('div', { class: 'tool-toolbar' }, [actions, meta]));
    root.appendChild(h('div', { class: 'tool-grid' }, [
      h('div', { class: 'pane' }, [h('div', { class: 'pane-label', text: opts.inLabel || '输入' }), inp]),
      h('div', { class: 'pane' }, [h('div', { class: 'pane-label', text: opts.outLabel || '输出' }), out]),
    ]));
    root.appendChild(err.el);
    if (opts.example != null && opts.prefillExample) { inp.value = opts.example; run(); }
    return { inp, out, run, err };
  }

  window.T = {
    esc, h, btn, field, input, textarea, select, checkbox, seg, toast,
    copyText, copyBtn, download, resultBox, errorBox, kvTable, statGrid,
    fileDrop, debounce, onInput, fmtBytes, store, ioTool,
  };
})();
