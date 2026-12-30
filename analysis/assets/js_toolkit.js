
```
/* ==========================================================================
   BOX.WZ.ORG — shared toolkit for v2 tool modules
   Exposes window.BoxKit with DOM, option, transform and reference helpers.
   ========================================================================== */
(function () {
  'use strict';

  const K = (window.BoxKit = window.BoxKit || {});
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  K.$ = $;
  K.$$ = $$;
  K.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  K.pad2 = (n) => String(n).padStart(2, '0');
  K.pad = (n, len) => String(n).padStart(len || 2, '0');

  K.debounce = function (fn, wait) {
    let timer = 0;
    return function () {
      const args = arguments;
      const self = this;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fn.apply(self, args), wait || 120);
    };
  };

  K.fmtBytes = function (bytes, digits) {
    const n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    const units = ['KB', 'MB', 'GB', 'TB', 'PB'];
    let v = n;
    let i = -1;
    do { v /= 1024; i++; } while (v >= 1024 && i < units.length - 1);
    return v.toFixed(digits == null ? (v < 10 ? 2 : 1) : digits) + ' ' + units[i];
  };

  K.num = function (v, fallback) {
    const n = Number(String(v == null ? '' : v).replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : (fallback == null ? NaN : fallback);
  };

  K.toast = function (ctx, msg) { if (ctx && ctx.toast) ctx.toast(msg); };
  K.copy = function (ctx, text, msg) { if (ctx && ctx.copy) ctx.copy(text, msg); };
  K.bytes = function (text) { return new TextEncoder().encode(String(text)); };
  K.fromBytes = function (bytes) { return new TextDecoder('utf-8').decode(new Uint8Array(bytes)); };
  K.hex = function (buf) {
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  };
  K.b64 = function (buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  };
  K.unb64 = function (str) {
    const bin = atob(String(str).replace(/\s+/g, ''));
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  };
  K.randomInt = function (max) {
    if (max <= 1) return 0;
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    let v;
    do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= limit);
    return v % max;
  };
  K.pick = function (arr) { return arr[K.randomInt(arr.length)]; };

  K.copyAttrs = function (text, msg, label) {
    return `data-copy="${K.esc(text)}" data-copy-msg="${K.esc(msg || '已复制')}" title="点击复制"` + (label != null ? ` aria-label="${K.esc(label)}"` : '');
  };

  /* Delegated copy for [data-copy] elements */
  K.bindCopy = function (root, ctx) {
    root.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target.closest('[data-copy]') : null;
      if (!target || !root.contains(target)) return;
      const text = target.getAttribute('data-copy') || '';
      if (!text) return;
      ctx.copy(text, target.getAttribute('data-copy-msg') || '已复制');
    });
  };

  K.statTiles = function (items, mainIndex) {
    return items.map((it, i) => {
      const [label, value, sub] = Array.isArray(it) ? it : [it.label, it.value, it.sub];
      return `<div class="stat-tile${i === mainIndex ? ' is-main' : ''}"><small>${K.esc(label)}</small><strong>${K.esc(value)}</strong>${sub ? `<span>${K.esc(sub)}</span>` : ''}</div>`;
    }).join('');
  };

  K.kv = function (items, twoCol) {
    return `<div class="kv-grid${twoCol ? ' kv-grid-2' : ''}">${items.map(([label, value]) => `<div class="kv-card"><span>${K.esc(label)}</span><strong>${K.esc(value)}</strong></div>`).join('')}</div>`;
  };

  K.table = function (heads, rowsHtml, cls) {
    return `<div class="table-wrap"><table class="data-table ${cls || ''}"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody></table></div>`;
  };

  /* ---------- Options bar ---------- */
  K.optionControl = function (o) {
    const id = o.id;
    if (o.type === 'check') {
      return `<label class="switch" for="${id}"><input type="checkbox" id="${id}"${o.def ? ' checked' : ''}><span class="switch-track" aria-hidden="true"></span><span>${K.esc(o.label)}</span></label>`;
    }
    if (o.type === 'select') {
      const choices = o.choices || [];
      return `<div class="field opt-field"><label class="field-label" for="${id}">${K.esc(o.label)}</label><select class="select select-sm" id="${id}">${choices.map(([v, l]) => `<option value="${K.esc(v)}"${String(v) === String(o.def) ? ' selected' : ''}>${K.esc(l)}</option>`).join('')}</select></div>`;
    }
    if (o.type === 'number') {
      return `<div class="field opt-field"><label class="field-label" for="${id}">${K.esc(o.label)}</label><input class="input input-sm input-num" id="${id}" type="number" value="${K.esc(o.def)}"${o.min != null ? ` min="${o.min}"` : ''}${o.max != null ? ` max="${o.max}"` : ''}${o.step != null ? ` step="${o.step}"` : ''}></div>`;
    }
    return `<div class="field opt-field"><label class="field-label" for="${id}">${K.esc(o.label)}</label><input class="input input-sm${o.mono ? ' input-mono' : ''}" id="${id}" type="text" value="${K.esc(o.def || '')}" placeholder="${K.esc(o.placeholder || '')}" spellcheck="false" autocomplete="off"></div>`;
  };

  K.optionsBar = function (options) {
    if (!options || !options.length) return '';
    return `<div class="opt-bar">${options.map(K.optionControl).join('')}</div>`;
  };

  K.readOptions = function (root, options) {
    const out = {};
    (options || []).forEach((o) => {
      const el = document.getElementById(o.id) || $('#' + o.id, root);
      if (!el) { out[o.id] = o.def; return; }
      if (o.type === 'check') out[o.id] = el.checked;
      else if (o.type === 'number') out[o.id] = el.value === '' ? NaN : Number(el.value);
      else out[o.id] = el.value;
    });
    return out;
  };

  /* ---------- Generic single-input text transformer ---------- */
  K.textTransform = function (root, ctx, cfg) {
    const p = cfg.prefix;
    const inputTag = cfg.inputMode === 'input'
      ? `<input class="input input-mono" id="${p}In" type="text" placeholder="${K.esc(cfg.placeholder || '')}" spellcheck="false" autocomplete="off" value="${K.esc(cfg.defaultInput || '')}">`
      : `<textarea class="textarea${cfg.inputMono === false ? '' : ' textarea-mono'}${cfg.tall ? ' textarea-lg' : ''}" id="${p}In" placeholder="${K.esc(cfg.placeholder || '')}" spellcheck="false">${K.esc(cfg.defaultInput || '')}</textarea>`;
    const optHtml = K.optionsBar(cfg.options);
    root.innerHTML = `
      <div class="panel">
        ${cfg.intro ? `<div class="alert alert-info">${cfg.intro}</div>` : ''}
        ${optHtml}
        <div class="io-2col">
          <div class="field">
            <label class="field-label" for="${p}In">${K.esc(cfg.inputLabel || '输入')}<span id="${p}InMeta"></span></label>
            ${inputTag}
          </div>
          <div class="field">
            <label class="field-label" for="${p}Out">${K.esc(cfg.outputLabel || '结果')}<span id="${p}OutMeta"></span></label>
            <textarea class="textarea${cfg.outputMono === false ? '' : ' textarea-mono'}${cfg.outTall ? ' textarea-lg' : ''}" id="${p}Out" readonly placeholder="${K.esc(cfg.outputPlaceholder || '结果会显示在这里')}"></textarea>
          </div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="${p}Copy">复制结果</button>
          ${cfg.sample != null ? `<button class="btn btn-ghost btn-sm" type="button" id="${p}Sample">载入示例</button>` : ''}
          ${cfg.downloadName ? `<button class="btn btn-ghost btn-sm" type="button" id="${p}Download">下载结果</button>` : ''}
          <button class="btn btn-ghost btn-sm" type="button" id="${p}Clear">清空</button>
          ${cfg.extraActions || ''}
        </div>
        <div class="alert alert-error" id="${p}Error" hidden></div>
        <div class="stat-tiles stat-tiles-wide" id="${p}Stats" hidden></div>
        <div class="alert alert-info" id="${p}Notice" hidden></div>
      </div>`;

    const input = $('#' + p + 'In', root);
    const out = $('#' + p + 'Out', root);
    const error = $('#' + p + 'Error', root);
    const stats = $('#' + p + 'Stats', root);
    const notice = $('#' + p + 'Notice', root);
    const inMeta = $('#' + p + 'InMeta', root);
    const outMeta = $('#' + p + 'OutMeta', root);

    function run() {
      error.hidden = true;
      notice.hidden = true;
      try {
        const res = cfg.run(input.value, K.readOptions(root, cfg.options), input);
        const data = typeof res === 'string' ? { out: res } : (res || { out: '' });
        out.value = data.out == null ? '' : String(data.out);
        if (inMeta) inMeta.textContent = data.inMeta || '';
        if (outMeta) outMeta.textContent = data.outMeta || '';
        if (data.error) {
          error.textContent = data.error;
          error.hidden = false;
        }
        if (data.stats && data.stats.length) {
          stats.innerHTML = K.statTiles(data.stats, data.mainStat == null ? 0 : data.mainStat);
          stats.hidden = false;
        } else {
          stats.hidden = true;
        }
        if (data.notice) {
          notice.innerHTML = data.notice;
          notice.hidden = false;
        }
      } catch (err) {
        out.value = '';
        error.textContent = '处理失败：' + (err && err.message ? err.message : String(err));
        error.hidden = false;
      }
    }

    const schedule = K.debounce(run, cfg.liveWait || 100);
    input.addEventListener('input', schedule);
    root.addEventListener('input', (e) => { if (e.target instanceof Element && e.target.closest('.opt-bar') && e.target.matches('input')) schedule(); });
    root.addEventListener('change', (e) => { if (e.target instanceof Element && e.target.closest('.opt-bar')) run(); });
    $('#' + p + 'Copy', root).addEventListener('click', () => ctx.copy(out.value, cfg.copyMsg || '结果已复制'));
    $('#' + p + 'Clear', root).addEventListener('click', () => {
      input.value = '';
      run();
      input.focus();
    });
    if (cfg.sample != null) {
      $('#' + p + 'Sample', root).addEventListener('click', () => {
        input.value = typeof cfg.sample === 'function' ? cfg.sample() : cfg.sample;
        run();
      });
    }
    if (cfg.downloadName) {
      $('#' + p + 'Download', root).addEventListener('click', () => {
        if (!out.value) { ctx.toast('还没有可下载的结果'); return; }
        ctx.download(cfg.downloadName, out.value, cfg.downloadMime || 'text/plain;charset=utf-8');
      });
    }
    if (typeof cfg.onInit === 'function') cfg.onInit(root, run);
    run();
    return run;
  };

  /* ---------- Reference table with instant search ---------- */
  K.reference = function (root, ctx, cfg) {
    const p = cfg.prefix || 'ref';
    root.innerHTML = `
      <div class="panel">
        <div class="panel-row">
          <div class="field grow">
            <label class="field-label" for="${p}Search">搜索${cfg.searchHint ? ` <span>${K.esc(cfg.searchHint)}</span>` : ''}</label>
            <input class="input" id="${p}Search" type="search" placeholder="${K.esc(cfg.placeholder || '输入关键词筛选…')}" autocomplete="off" spellcheck="false">
          </div>
          <div class="chip-row" id="${p}Cats"></div>
          <span class="badge badge-acid" id="${p}Count"></span>
        </div>
        <div id="${p}Table"></div>
        ${cfg.footnote ? `<p class="hint">${cfg.footnote}</p>` : ''}
      </div>`;
    const search = $('#' + p + 'Search', root);
    const tableWrap = $('#' + p + 'Table', root);
    const countEl = $('#' + p + 'Count', root);
    const catsEl = $('#' + p + 'Cats', root);
    let activeCat = 'all';
    const cats = [];
    (cfg.rows || []).forEach((r) => { if (r.cat && cats.indexOf(r.cat) < 0) cats.push(r.cat); });

    function renderCats() {
      if (!cats.length) return;
      catsEl.innerHTML = `<button class="chip is-active" type="button" data-cat="all">全部</button>` + cats.map((c) => `<button class="chip" type="button" data-cat="${K.esc(c)}">${K.esc(c)}</button>`).join('');
      catsEl.addEventListener('click', (e) => {
        const btn = e.target instanceof Element ? e.target.closest('[data-cat]') : null;
        if (!btn) return;
        activeCat = btn.dataset.cat;
        $$('[data-cat]', catsEl).forEach((b) => b.classList.toggle('is-active', b === btn));
        render();
      });
    }

    function render() {
      const q = search.value.trim().toLowerCase();
      const list = (cfg.rows || []).filter((r) => {
        if (activeCat !== 'all' && r.cat !== activeCat) return false;
        if (!q) return true;
        const hay = [r.title, r.sub, r.cat, r.desc].concat(r.search || []).join(' ').toLowerCase();
        return q.split(/\s+/).every((term) => hay.indexOf(term) >= 0);
      });
      countEl.textContent = `${list.length} / ${(cfg.rows || []).length}`;
      if (!list.length) {
        tableWrap.innerHTML = `<div class="empty-state"><span class="empty-px"><i></i><i></i><i></i></span><strong>没有匹配的条目</strong><span>换个更短的关键词试试。</span></div>`;
        return;
      }
      const heads = cfg.heads.map((h) => `<th>${K.esc(h)}</th>`).join('');
      const rows = list.map((r) => cfg.row(r)).join('');
      tableWrap.innerHTML = `<div class="table-wrap"><table class="data-table"><thead><tr>${heads}</tr></thead><tbody>${rows}</tbody></table></div>`;
    }

    search.addEventListener('input', K.debounce(render, 80));
    renderCats();
    render();
  };

  /* ---------- Copy-to-clipboard on table row click ---------- */
  K.rowCopy = function (text, inner, msg) {
    return `<tr class="is-copyable" ${K.copyAttrs(text, msg || '已复制')}>${inner}</tr>`;
  };
  /* ---------- v2.7 shared file / canvas helpers ---------- */
  K.readAsDataURL = function (file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = () => reject(new Error('读取文件失败'));
      r.readAsDataURL(file);
    });
  };
  K.readAsArrayBuffer = function (file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error('读取文件失败'));
      r.readAsArrayBuffer(file);
    });
  };
  K.readAsText = function (file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = () => reject(new Error('读取文件失败'));
      r.readAsText(file);
    });
  };
  K.loadImageFile = function (file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type || '')) { reject(new Error('请选择图片文件')); return; }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('图片解码失败，请更换文件'));
        img.src = String(reader.result || '');
      };
      reader.onerror = () => reject(new Error('读取图片失败'));
      reader.readAsDataURL(file);
    });
  };
  K.canvasToBlob = function (canvas, type, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((b) => { if (b) resolve(b); else reject(new Error('图片导出失败')); }, type || 'image/png', quality);
    });
  };
  K.downloadBlob = function (name, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name || 'download'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };
  K.humanSize = function (n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  };
  K.wait = function (ms) { return new Promise((r) => setTimeout(r, ms)); };

})();
```
