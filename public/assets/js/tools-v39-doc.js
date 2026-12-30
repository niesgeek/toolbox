/* cfi.ccwu.cc — v3.9.0 Doc Box additions
   pdfform : fill AcroForm PDFs (text / checkbox / dropdown / radio / option list) and export or flatten
   longimg : Markdown / HTML long-image renderer with preview, slicing and batch ZIP export */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  /* ======================================================================
     pdfform — AcroForm PDF 填写与导出
     ====================================================================== */
  function pfLib() {
    const P = window.PDFLib || window.pdfLib;
    if (!P || !P.PDFDocument) throw new Error('pdf-lib 还未加载，请刷新页面后重试。');
    return P;
  }
  async function pfMakeSampleBytes() {
    const P = pfLib();
    const doc = await P.PDFDocument.create();
    const page = doc.addPage([595.28, 841.89]);
    const font = await doc.embedFont(P.StandardFonts.Helvetica);
    const bold = await doc.embedFont(P.StandardFonts.HelveticaBold);
    const ink = P.rgb(0.08, 0.08, 0.08), muted = P.rgb(0.42, 0.44, 0.4), line = P.rgb(0.68, 0.7, 0.66), fill = P.rgb(0.98, 0.99, 0.97);
    page.drawRectangle({ x: 36, y: 36, width: 523.28, height: 769.89, borderWidth: 1, borderColor: line });
    page.drawText('cfi.ccwu.cc / PDF FORM DEMO', { x: 50, y: 778, size: 17, font: bold, color: ink });
    page.drawText('Fill the fields below, then export. Everything happens locally in your browser.', { x: 50, y: 760, size: 9, font: font, color: muted });
    const form = doc.getForm();
    const label = (text, y) => page.drawText(text, { x: 50, y: y + 13, size: 9.5, font: bold, color: ink });
    const box = { borderWidth: 1, borderColor: line, backgroundColor: fill, textColor: ink };

    label('Full name', 704);
    const fName = form.createTextField('full_name');
    fName.addToPage(page, Object.assign({ x: 50, y: 676, width: 320, height: 24 }, box));

    label('Email', 642);
    const fEmail = form.createTextField('email');
    fEmail.addToPage(page, Object.assign({ x: 50, y: 614, width: 320, height: 24 }, box));

    label('Notes (multiline)', 578);
    const fNotes = form.createTextField('notes');
    fNotes.enableMultiline();
    fNotes.addToPage(page, Object.assign({ x: 50, y: 508, width: 480, height: 64 }, box));

    label('Plan (dropdown)', 474);
    const fPlan = form.createDropdown('plan');
    fPlan.addOptions(['Free', 'Pro', 'Team']);
    fPlan.select('Pro');
    fPlan.addToPage(page, Object.assign({ x: 50, y: 446, width: 200, height: 24 }, box));

    label('Preferred contact (radio)', 412);
    const fContact = form.createRadioGroup('contact');
    fContact.addOptionToPage('Email', page, { x: 50, y: 392, width: 13, height: 13, borderWidth: 1, borderColor: ink });
    page.drawText('Email', { x: 70, y: 394, size: 9.5, font: font, color: ink });
    fContact.addOptionToPage('Phone', page, { x: 150, y: 392, width: 13, height: 13, borderWidth: 1, borderColor: ink });
    page.drawText('Phone', { x: 170, y: 394, size: 9.5, font: font, color: ink });
    fContact.select('Email');

    label('Subscribe to updates (checkbox)', 354);
    const fSub = form.createCheckBox('subscribe');
    fSub.addToPage(page, { x: 50, y: 334, width: 14, height: 14, borderWidth: 1, borderColor: ink, backgroundColor: fill });
    page.drawText('Yes, send me occasional updates', { x: 72, y: 336, size: 9.5, font: font, color: ink });

    label('Tags (multi-select list)', 304);
    const fTags = form.createOptionList('tags');
    fTags.addOptions(['Tools', 'Network', 'Media', 'Design']);
    fTags.select(['Tools', 'Media']);
    fTags.addToPage(page, Object.assign({ x: 50, y: 222, width: 200, height: 66 }, box));

    page.drawText('Demo form generated locally with pdf-lib. No upload, no server.', { x: 50, y: 70, size: 8.5, font: font, color: muted });
    return await doc.save({ updateFieldAppearances: true });
  }

  BT.pdfform = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="panel-actions" style="margin-top:0">
          <label class="btn btn-primary btn-sm v39-filebtn" for="pfFile">选择 PDF 表单（.pdf）</label><input id="pfFile" type="file" accept="application/pdf,.pdf" hidden>
          <button class="btn btn-secondary btn-sm" type="button" id="pfSample">生成示例表单</button>
          <span class="hint" id="pfHint">支持带 AcroForm 可填写字段的 PDF；扫描件 / XFA 表单不支持。</span>
        </div>
        <div class="alert alert-error" id="pfError" hidden></div>
        <div class="stat-tiles" id="pfStats" hidden></div>
        <div id="pfFieldsWrap" hidden>
          <div class="panel-row"><span class="micro-label">可填写字段</span><button class="btn btn-ghost btn-xs" type="button" id="pfReset">重置为原始值</button></div>
          <div id="pfForm" class="v39-form-grid"></div>
          <div class="panel-actions">
            <button class="btn btn-primary" type="button" id="pfFill">填充并下载 PDF</button>
            <button class="btn btn-secondary btn-sm" type="button" id="pfFlatten">填充、扁平化并下载</button>
            <span class="hint">扁平化后字段变为静态内容，不可再编辑，适合最终定稿。</span>
          </div>
        </div>
        <div id="pfEmpty" class="result-box" hidden><p class="hint">当前 PDF 没有检测到可填写的 AcroForm 字段。扫描件、Word 导出的图片型 PDF、XFA 动态表单无法用本工具填写。</p></div>
        <div id="pfResult"></div>
        <p class="panel-note"><strong>怎么用：</strong>选择 PDF（或点「生成示例表单」体验）→ 填写字段 → 点「填充并下载」。输入框里的值会写入 PDF 表单字段并保留可编辑性；勾选「扁平化」则把填写结果压成静态页面。所有处理都在浏览器本机通过 pdf-lib 完成，文件不会上传。受 pdf-lib 字体限制，文本字段暂不支持输入中文等非 Latin-1 字符（标准字体无法编码），可填写英文、数字与常见符号；字段只读时会在卡片上标注。</p>
      </div>`;
    const errEl = $('#pfError', root), statsEl = $('#pfStats', root), formEl = $('#pfForm', root), wrapEl = $('#pfFieldsWrap', root), resultEl = $('#pfResult', root), emptyEl = $('#pfEmpty', root), hintEl = $('#pfHint', root);
    let state = { bytes: null, name: '', pageCount: 0, fields: [], lastBlob: null, lastName: '', lastInfo: null };
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    const TYPE_LABEL = { text: '文本', checkbox: '复选框', dropdown: '下拉选择', radio: '单选', optionlist: '多选列表', button: '按钮', unknown: '未知' };
    function fieldKind(P, f) {
      if (f instanceof P.PDFTextField) return 'text';
      if (f instanceof P.PDFCheckBox) return 'checkbox';
      if (f instanceof P.PDFDropdown) return 'dropdown';
      if (f instanceof P.PDFRadioGroup) return 'radio';
      if (f instanceof P.PDFOptionList) return 'optionlist';
      if (f instanceof P.PDFButton) return 'button';
      return 'unknown';
    }
    function describeField(P, f) {
      const kind = fieldKind(P, f);
      const d = { name: f.getName(), kind: kind, readOnly: typeof f.isReadOnly === 'function' ? !!f.isReadOnly() : false, text: '', multi: false, value: '', options: [] };
      try {
        if (kind === 'text') { d.value = f.getText() || ''; d.multi = typeof f.isMultiline === 'function' && f.isMultiline(); d.rawText = d.value; }
        else if (kind === 'checkbox') d.value = f.isChecked();
        else if (kind === 'dropdown') { d.options = f.getOptions() || []; d.value = (f.getSelected() || [])[0] || ''; }
        else if (kind === 'radio') { d.options = f.getOptions() || []; const selected = f.getSelected(); d.value = Array.isArray(selected) ? (selected[0] || '') : (selected || ''); }
        else if (kind === 'optionlist') { d.options = f.getOptions() || []; d.value = f.getSelected() || []; }
      } catch (e) { /* ignore malformed field */ }
      return d;
    }
    function statsFor(fields) {
      const counts = {};
      fields.forEach((f) => { counts[f.kind] = (counts[f.kind] || 0) + 1; });
      const typeText = Object.keys(counts).map((k) => (TYPE_LABEL[k] || k) + ' ' + counts[k]).join(' · ') || '—';
      return K.statTiles([
        ['文件名', state.name.length > 22 ? state.name.slice(0, 20) + '…' : (state.name || '—'), (state.pageCount || 0) + ' 页'],
        ['可填写字段', String(fields.filter((f) => !f.readOnly && !['button', 'unknown'].includes(f.kind)).length), '共 ' + fields.length + ' 个字段'],
        ['字段类型', typeText.slice(0, 34), '按控件种类统计'],
        ['源文件大小', state.bytes ? K.fmtBytes(state.bytes.length) : '—', '本地读取'],
      ], 0);
    }
    function fieldHtml(f, idx) {
      const dis = f.readOnly ? ' disabled' : '';
      const nameAttr = `data-pf-field="${esc(f.name)}" data-pf-kind="${esc(f.kind)}"`;
      const ro = f.readOnly ? ' <span class="v39-badge is-muted">只读</span>' : '';
      let control = '';
      if (f.kind === 'text') {
        if (f.multi) control = `<textarea class="textarea textarea-mono" rows="3" ${nameAttr}${dis} spellcheck="false">${esc(f.value)}</textarea>`;
        else control = `<input class="input input-mono" type="text" ${nameAttr}${dis} value="${esc(f.value)}" spellcheck="false" autocomplete="off">`;
      } else if (f.kind === 'checkbox') {
        control = `<label class="switch v39-pf-check"><input type="checkbox" ${nameAttr}${f.value ? ' checked' : ''}${dis}><span class="switch-track" aria-hidden="true"></span><span>${f.value ? '已勾选' : '未勾选'}（点击切换）</span></label>`;
      } else if (f.kind === 'dropdown') {
        control = `<select class="select" ${nameAttr}${dis}>${f.value ? '' : '<option value="">（不选择）</option>'}${f.options.map((o) => `<option value="${esc(o)}"${o === f.value ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
      } else if (f.kind === 'radio') {
        control = `<div class="v39-pf-radios"><label class="v39-radio"><input type="radio" name="pf_radio_${idx}" value="" ${nameAttr}${!f.value ? ' checked' : ''}${dis}><span>（不选择）</span></label>${f.options.map((o) => `<label class="v39-radio"><input type="radio" name="pf_radio_${idx}" value="${esc(o)}" ${nameAttr}${o === f.value ? ' checked' : ''}${dis}><span>${esc(o)}</span></label>`).join('')}</div>`;
      } else if (f.kind === 'optionlist') {
        const vals = Array.isArray(f.value) ? f.value : [];
        control = `<select class="select v39-pf-multi" ${nameAttr} multiple size="${Math.min(6, Math.max(2, f.options.length))}"${dis}>${f.options.map((o) => `<option value="${esc(o)}"${vals.includes(o) ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select><span class="hint">按住 Ctrl / ⌘ 可多选</span>`;
      } else {
        control = `<input class="input" type="text" value="（${esc(TYPE_LABEL[f.kind] || f.kind)}字段，暂不支持填写）" disabled>`;
      }
      return `<div class="v39-pf-field" data-pf-card="${idx}"><div class="v39-pf-label"><strong>${esc(f.name)}</strong><span class="v39-badge is-muted">${esc(TYPE_LABEL[f.kind] || f.kind)}</span>${ro}</div>${control}</div>`;
    }
    function renderFields() {
      if (!state.fields.length) { wrapEl.hidden = true; emptyEl.hidden = false; return; }
      emptyEl.hidden = true; wrapEl.hidden = false;
      formEl.innerHTML = state.fields.map(fieldHtml).join('');
    }
    async function loadBytes(bytes, name) {
      showErr(''); resultEl.innerHTML = ''; state.lastBlob = null; state.lastName = ''; state.lastInfo = null;
      const P = pfLib();
      let doc;
      try { doc = await P.PDFDocument.load(bytes, { ignoreEncryption: true }); }
      catch (e) { throw new Error('无法读取 PDF：' + (e.message || '文件可能损坏或被加密。')); }
      const form = doc.getForm();
      const rawFields = form.getFields();
      state.bytes = new Uint8Array(bytes);
      state.name = name || 'form.pdf';
      state.pageCount = doc.getPageCount();
      state.fields = rawFields.map((f) => describeField(P, f));
      statsEl.hidden = false; statsEl.innerHTML = statsFor(state.fields);
      hintEl.textContent = state.fields.length ? '已读取 ' + state.fields.length + ' 个字段，可直接填写并导出。' : '未检测到可填写字段。';
      renderFields();
    }
    async function loadSample() {
      try {
        const bytes = await pfMakeSampleBytes();
        await loadBytes(bytes, 'box-demo-form.pdf');
        ctx.toast('已生成示例表单，可直接填写体验');
      } catch (e) { showErr('生成示例失败：' + (e.message || '未知错误')); }
    }
    function collectValues() {
      const vals = {};
      formEl.querySelectorAll('[data-pf-field]').forEach((el) => {
        const name = el.dataset.pfField, kind = el.dataset.pfKind;
        if (kind === 'radio') { if (el.checked) vals[name] = el.value; else if (!(name in vals)) vals[name] = ''; }
        else if (kind === 'optionlist') vals[name] = Array.from(el.selectedOptions || []).map((o) => o.value);
        else if (kind === 'checkbox') vals[name] = !!el.checked;
        else vals[name] = el.value;
      });
      return vals;
    }
    function getSpecificField(form, P, kind, name) {
      try {
        if (kind === 'text') return form.getTextField(name);
        if (kind === 'checkbox') return form.getCheckBox(name);
        if (kind === 'dropdown') return form.getDropdown(name);
        if (kind === 'radio') return form.getRadioGroup(name);
        if (kind === 'optionlist') return form.getOptionList(name);
      } catch (e) { return null; }
      return null;
    }
    async function fillAndExport(flatten) {
      showErr('');
      if (!state.bytes) { showErr('请先选择 PDF 表单或生成示例表单。'); return; }
      if (!state.fields.length) { showErr('当前 PDF 没有可填写字段。'); return; }
      const P = pfLib();
      try {
        const doc = await P.PDFDocument.load(state.bytes.slice(0), { ignoreEncryption: true });
        const form = doc.getForm();
        const vals = collectValues();
        const issues = []; let filled = 0, editable = 0;
        state.fields.forEach((f) => {
          if (f.readOnly || f.kind === 'button' || f.kind === 'unknown') return;
          editable++;
          const field = getSpecificField(form, P, f.kind, f.name);
          if (!field) { issues.push(f.name + '：未找到对应表单字段'); return; }
          const v = vals[f.name];
          try {
            if (f.kind === 'text') {
              const text = String(v == null ? '' : v);
              field.setText(text);
              if (text) filled++;
            } else if (f.kind === 'checkbox') {
              if (v) { field.check(); filled++; } else field.uncheck();
            } else if (f.kind === 'dropdown') {
              if (v) { field.select(v); filled++; } else if (typeof field.clear === 'function') field.clear();
            } else if (f.kind === 'radio') {
              if (v) { field.select(v); filled++; } else if (typeof field.clear === 'function') field.clear();
            } else if (f.kind === 'optionlist') {
              const arr = Array.isArray(v) ? v.filter(Boolean) : [];
              if (arr.length) { field.select(arr); filled++; } else if (typeof field.clear === 'function') field.clear();
            }
          } catch (e) {
            const msg = e && e.message ? e.message : String(e);
            if (/WinAnsi|cannot encode|encode/i.test(msg)) issues.push(f.name + '：包含标准字体不支持的字符（如中文），无法写入。请改用英文 / 数字，或换用内置中文字体的 PDF。');
            else issues.push(f.name + '：' + msg);
          }
        });
        if (flatten) {
          try { form.flatten(); } catch (e) { issues.push('扁平化部分失败：' + (e.message || '字段外观生成受限')); }
        }
        const outBytes = await doc.save({ updateFieldAppearances: true });
        const blob = new Blob([outBytes], { type: 'application/pdf' });
        const base = (state.name || 'form.pdf').replace(/\.pdf$/i, '');
        const fname = base + (flatten ? '-flattened.pdf' : '-filled.pdf');
        state.lastBlob = blob; state.lastName = fname; state.lastInfo = { size: outBytes.length, flatten: flatten, filled: filled, editable: editable, issues: issues };
        renderResult();
        K.downloadBlob(fname, blob);
        ctx.toast(issues.length ? 'PDF 已导出，但有 ' + issues.length + ' 条提示' : 'PDF 已导出并开始下载');
      } catch (e) {
        showErr('导出失败：' + (e.message || 'PDF 处理出错。'));
      }
    }
    function renderResult() {
      const info = state.lastInfo; if (!info || !state.lastBlob) { resultEl.innerHTML = ''; return; }
      resultEl.innerHTML = `<div class="result-box">
        <div class="result-head"><span class="result-title">导出结果 · ${esc(state.lastName)}</span><span class="v39-badge ${info.issues.length ? 'is-warn' : 'is-ok'}">${info.issues.length ? info.issues.length + ' 条提示' : '导出成功'}</span></div>
        <div class="stat-tiles" style="margin-top:8px">${K.statTiles([['输出大小', K.fmtBytes(info.size), 'PDF'], ['已填字段', String(info.filled), '共 ' + info.editable + ' 个可填字段'], ['输出模式', info.flatten ? '已扁平化' : '保留可编辑字段', info.flatten ? '字段变为静态内容' : '可继续修改'], ['提示', String(info.issues.length), info.issues.length ? '请查看下方说明' : '全部写入成功']], 0).replace(/<[^>]+>/g, (m) => m)}</div>
        ${info.issues.length ? `<div class="v39-diag-list" style="margin-top:10px">${info.issues.map((s) => `<div class="v39-finding is-warn"><span>${esc(s)}</span></div>`).join('')}</div>` : ''}
        <div class="panel-actions" style="margin-top:10px"><button class="btn btn-secondary btn-sm" type="button" id="pfDownload">再次下载 ${esc(state.lastName)}</button></div>
      </div>`;
      // K.statTiles returns HTML already; the replace above is a no-op guard for older builds.
      const dl = $('#pfDownload', resultEl);
      if (dl) dl.addEventListener('click', () => { if (state.lastBlob) K.downloadBlob(state.lastName, state.lastBlob); });
    }
    $('#pfFile', root).addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      try { const buf = await K.readAsArrayBuffer(f); await loadBytes(new Uint8Array(buf), f.name); ctx.toast('已读取：' + f.name); }
      catch (err) { showErr(err.message || '读取 PDF 失败'); }
      e.target.value = '';
    });
    $('#pfSample', root).addEventListener('click', loadSample);
    $('#pfReset', root).addEventListener('click', () => { renderFields(); ctx.toast('已重置为原始值'); });
    $('#pfFill', root).addEventListener('click', () => fillAndExport(false));
    $('#pfFlatten', root).addEventListener('click', () => fillAndExport(true));
    $('#pfForm', root).addEventListener('change', (e) => {
      const cb = e.target.closest('input[type=checkbox][data-pf-field]');
      if (cb) { const span = cb.parentElement.querySelector('span:last-child'); if (span) span.textContent = (cb.checked ? '已勾选' : '未勾选') + '（点击切换）'; }
    });
    loadSample();
  };

  /* ======================================================================
     longimg — Markdown / HTML 长图
     ====================================================================== */
  function liEsc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function liSafeUrl(raw, isImg) {
    const u = String(raw || '').trim();
    if (!u) return '';
    if (/^(javascript|vbscript|file):/i.test(u)) return '';
    if (/^data:/i.test(u)) return isImg && /^data:image\//i.test(u) ? u : '';
    if (isImg && /^blob:/i.test(u)) return u;
    return u;
  }
  function liInline(text) {
    const store = [];
    const keep = (html) => '\u0000' + (store.push(html) - 1) + '\u0000';
    let s = String(text);
    s = s.replace(/`([^`]+)`/g, (m, c) => keep('<code>' + liEsc(c) + '</code>'));
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (m, alt, url, title) => {
      const u = liSafeUrl(url, true);
      if (!u) return keep(liEsc(alt || '[image]'));
      return keep('<img src="' + liEsc(u) + '" alt="' + liEsc(alt) + '"' + (title ? ' title="' + liEsc(title) + '"' : '') + '>');
    });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (m, txt, url, title) => {
      const u = liSafeUrl(url, false);
      if (!u) return keep(liEsc(txt));
      return keep('<a href="' + liEsc(u) + '"' + (title ? ' title="' + liEsc(title) + '"' : '') + '>' + liEsc(txt) + '</a>');
    });
    s = liEsc(s);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>').replace(/(^|[\s(])_([^_\n]+)_/g, '$1<em>$2</em>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)\u0000]+)/g, (m, pre, url) => pre + '<a href="' + url + '">' + url + '</a>');
    s = s.replace(/\u0000(\d+)\u0000/g, (m, i) => store[Number(i)]);
    return s;
  }
  function liMdToHtml(md) {
    const lines = String(md).replace(/\r\n?/g, '\n').replace(/\u0000/g, '').split('\n');
    const out = []; let i = 0;
    const splitRow = (r) => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      const fence = line.match(/^\s*```([\w+-]*)\s*$/);
      if (fence) {
        const code = []; let j = i + 1;
        while (j < lines.length && !/^\s*```\s*$/.test(lines[j])) { code.push(lines[j]); j++; }
        out.push('<pre><code>' + liEsc(code.join('\n')) + '</code></pre>'); i = j < lines.length ? j + 1 : j; continue;
      }
      let m = line.match(/^\s{0,3}(#{1,6})\s+(.*)$/);
      if (m) { const lv = m[1].length; out.push('<h' + lv + '>' + liInline(m[2].replace(/\s+#+\s*$/, '')) + '</h' + lv + '>'); i++; continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
      if (/^\s*>\s?/.test(line)) {
        const arr = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) { arr.push(lines[i].replace(/^\s*>\s?/, '')); i++; }
        out.push('<blockquote>' + arr.map(liInline).join('<br>') + '</blockquote>'); continue;
      }
      if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])) {
        const head = splitRow(line);
        const aligns = splitRow(lines[i + 1]).map((c) => (c.startsWith(':') && c.endsWith(':') ? 'center' : (c.endsWith(':') ? 'right' : 'left')));
        i += 2; const rows = [];
        while (i < lines.length && lines[i].trim() && lines[i].includes('|')) { rows.push(splitRow(lines[i])); i++; }
        out.push('<div class="md-table-wrap"><table><thead><tr>' + head.map((h, idx) => '<th style="text-align:' + (aligns[idx] || 'left') + '">' + liInline(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.map((r) => '<tr>' + head.map((_, idx) => '<td style="text-align:' + (aligns[idx] || 'left') + '">' + liInline(r[idx] || '') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>'); continue;
      }
      if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
        const ordered = /^\s*\d+\.\s+/.test(line); const tag = ordered ? 'ol' : 'ul'; const items = []; let start = null;
        if (ordered) { const mm = line.match(/^\s*(\d+)\.\s+/); if (mm) start = Number(mm[1]); }
        while (i < lines.length) {
          const m2 = lines[i].match(/^\s*([-*+]|\d+\.)\s+(.*)$/); if (!m2) break;
          if (/^\s*\d+\.\s+/.test(lines[i]) !== ordered) break;
          let item = m2[2]; i++;
          while (i < lines.length && lines[i].trim() && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*+]|\d+\.)\s+/.test(lines[i])) { item += ' ' + lines[i].trim(); i++; }
          items.push('<li>' + liInline(item) + '</li>');
        }
        out.push('<' + tag + (ordered && start && start !== 1 ? ' start="' + start + '"' : '') + '>' + items.join('') + '</' + tag + '>'); continue;
      }
      const para = [];
      while (i < lines.length && lines[i].trim() && !/^\s*(```|#{1,6}\s|>\s?|[-*+]\s+|\d+\.\s+)/.test(lines[i]) && !/^\s*([-*_])(\s*\1){2,}\s*$/.test(lines[i])) { para.push(lines[i].trim()); i++; }
      if (!para.length) { para.push(line.trim()); i++; }
      out.push('<p>' + para.map(liInline).join('<br>') + '</p>');
    }
    return out.join('\n');
  }
  function liSanitizeHtml(raw) {
    const doc = new DOMParser().parseFromString('<div id="li-sanitize-root">' + String(raw) + '</div>', 'text/html');
    const root = doc.getElementById('li-sanitize-root');
    root.querySelectorAll('script,style,link,iframe,object,embed,form,input,button,textarea,select,meta,base,noscript').forEach((n) => n.remove());
    root.querySelectorAll('*').forEach((el) => {
      Array.from(el.attributes).forEach((attr) => {
        const name = attr.name.toLowerCase();
        if (name.startsWith('on') || name === 'srcdoc' || name === 'formaction' || name === 'xlink:href') el.removeAttribute(attr.name);
        else if ((name === 'href' || name === 'src') && /^\s*(javascript|vbscript|data:text\/html)/i.test(attr.value)) el.removeAttribute(attr.name);
      });
    });
    return root.innerHTML;
  }
  const LI_SAMPLE = [
    '# cfi.ccwu.cc 长图示例',
    '',
    '把 **Markdown** 或 **HTML** 变成一张适合分享的长图。所有渲染都在本机完成，不上传内容。',
    '',
    '## 支持的 Markdown 语法',
    '',
    '- 标题、段落、**加粗**、*斜体*、~~删除线~~ 与 `行内代码`',
    '- 有序 / 无序列表、引用块、分隔线',
    '- 表格、代码块、链接与图片',
    '',
    '> 外链图片受浏览器 CSP 与跨域限制，建议使用 `data:image/...` 内嵌图片或本地截图。',
    '',
    '| 功能 | 说明 |',
    '| --- | --- |',
    '| 宽度 | 640 / 750 / 900 / 1080 px |',
    '| 倍数 | 1× / 1.5× / 2× 高清导出 |',
    '| 超长内容 | 超过单张画布上限会自动切片打包 |',
    '',
    '```json',
    '{ "site": "cfi.ccwu.cc", "localFirst": true }',
    '```',
    '',
    '—— 由 cfi.ccwu.cc 文档盒生成',
  ].join('\n');
  const LI_THEMES = { paper: { bg: '#FBFCFA', name: '纸张浅灰' }, white: { bg: '#FFFFFF', name: '纯白' }, dark: { bg: '#151713', name: '深色' } };

  BT.longimg = function (root, ctx) {
    root.innerHTML = `
      <div class="panel v39">
        <div class="field">
          <div class="panel-row"><label class="field-label" for="liIn">Markdown / HTML 内容 <span>不选文件时导出这里的内容</span></label><div class="seg v39-seg-sm" id="liMode" role="group" aria-label="内容类型"><button type="button" class="is-active" data-mode="md">Markdown</button><button type="button" data-mode="html">HTML</button></div></div>
          <textarea class="textarea textarea-mono textarea-lg" id="liIn" spellcheck="false">${esc(LI_SAMPLE)}</textarea>
        </div>
        <div class="v39-toolbar">
          <label class="btn btn-ghost btn-sm v39-filebtn" for="liFile">添加 .md / .html 文件（可多选）</label><input id="liFile" type="file" multiple accept=".md,.markdown,.html,.htm,.txt,text/markdown,text/html,text/plain" hidden>
          <div class="field v39-mini-field"><label class="field-label" for="liWidth">宽度</label><select class="select select-sm" id="liWidth"><option value="640">640 px</option><option value="750" selected>750 px</option><option value="900">900 px</option><option value="1080">1080 px</option></select></div>
          <div class="field v39-mini-field"><label class="field-label" for="liScale">清晰度</label><select class="select select-sm" id="liScale"><option value="1">1×</option><option value="1.5">1.5×</option><option value="2" selected>2× 高清</option></select></div>
          <div class="field v39-mini-field"><label class="field-label" for="liTheme">背景</label><select class="select select-sm" id="liTheme"><option value="paper" selected>纸张浅灰</option><option value="white">纯白</option><option value="dark">深色</option></select></div>
          <button class="btn btn-ghost btn-sm" type="button" id="liSample">载入示例</button>
        </div>
        <div id="liFilesBox" class="result-box" hidden><div class="result-head"><span class="result-title">待批量导出的文件</span><span class="v39-badge is-muted" id="liFilesCount">0 个</span></div><div id="liFileList" class="v39-file-list"></div></div>
        <div class="panel-actions">
          <button class="btn btn-primary" type="button" id="liRun">生成当前内容长图</button>
          <button class="btn btn-secondary btn-sm" type="button" id="liBatch" disabled>批量生成 ZIP</button>
          <span class="hint" id="liStatus">实时预览如下；导出时会按所选宽度重新渲染</span>
        </div>
        <div class="alert alert-error" id="liError" hidden></div>
        <div class="v39-longimg-preview"><div id="liHost" class="li-doc"></div></div>
        <div class="stat-tiles" id="liStats" hidden></div>
        <div id="liResult"></div>
        <p class="panel-note"><strong>使用说明：</strong>在线预览与导出都在浏览器本机完成。选择文件后会按扩展名自动识别 Markdown / HTML，批量导出统一打包为 ZIP；单张内容过长时（超过 12000 设备像素）会自动切成多张并打包。HTML 模式会移除 <code>&lt;script&gt;</code>、<code>&lt;style&gt;</code>、<code>&lt;iframe&gt;</code> 与内联事件属性以保证安全；外链图片受 CSP / 跨域限制可能无法绘制，建议使用 data URL 图片。导出图为 PNG，不包含文字图层。</p>
      </div>`;
    const inEl = $('#liIn', root), errEl = $('#liError', root), host = $('#liHost', root), statsEl = $('#liStats', root), resultEl = $('#liResult', root), statusEl = $('#liStatus', root), filesBox = $('#liFilesBox', root), fileListEl = $('#liFileList', root), filesCountEl = $('#liFilesCount', root), batchBtn = $('#liBatch', root);
    let mode = 'md';
    const files = [];
    let lastBlob = null, lastName = '', busy = false;
    function showErr(msg) { if (!msg) { errEl.hidden = true; errEl.textContent = ''; return; } errEl.textContent = msg; errEl.hidden = false; }
    function curWidth() { return Number($('#liWidth', root).value) || 750; }
    function curScale() { return Number($('#liScale', root).value) || 2; }
    function curTheme() { return $('#liTheme', root).value || 'paper'; }
    function bodyHtmlFor(content, kind) { return kind === 'html' ? liSanitizeHtml(content) : liMdToHtml(content); }
    function applyHostStyle(el, width, theme) {
      el.style.width = width + 'px';
      const th = LI_THEMES[theme] || LI_THEMES.paper;
      el.style.background = th.bg;
      el.classList.toggle('li-dark', theme === 'dark');
    }
    function updatePreview() {
      const width = curWidth(), theme = curTheme();
      applyHostStyle(host, width, theme);
      const body = bodyHtmlFor(inEl.value, mode);
      host.innerHTML = body || '<p style="color:#8a8f85">（空内容）</p>';
      requestAnimationFrame(() => {
        const h = host.scrollHeight || Math.round(width * 1.4);
        statusEl.textContent = '预览：' + width + ' px 宽 · 约 ' + h + ' px 高 · 导出 ' + width + '×' + Math.round(h * curScale()) + ' px 位图';
      });
    }
    function updateFilesUI() {
      filesBox.hidden = !files.length;
      filesCountEl.textContent = files.length + ' 个';
      batchBtn.disabled = !files.length || busy;
      fileListEl.innerHTML = files.map((f, idx) => `<div class="v39-file-row"><span class="v39-badge is-muted">${f.kind === 'md' ? 'Markdown' : 'HTML'}</span><strong>${esc(f.name)}</strong><span class="hint">${K.fmtBytes(f.size)}</span><button class="btn btn-ghost btn-xs li-file-remove" type="button" data-idx="${idx}">移除</button></div>`).join('');
      fileListEl.querySelectorAll('.li-file-remove').forEach((b) => b.addEventListener('click', () => { files.splice(Number(b.dataset.idx), 1); updateFilesUI(); }));
    }
    async function waitImages(node) {
      const imgs = Array.from(node.querySelectorAll('img'));
      await Promise.all(imgs.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((resolve) => {
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 1800);
        });
      }));
      if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) { /* ignore */ } }
    }
    function sliceCanvas(canvas) {
      const maxSlice = 12000;
      const parts = [];
      if (canvas.height <= maxSlice) return [canvas];
      for (let y = 0; y < canvas.height; y += maxSlice) {
        const sh = Math.min(maxSlice, canvas.height - y);
        const c = document.createElement('canvas'); c.width = canvas.width; c.height = sh;
        c.getContext('2d').drawImage(canvas, 0, y, canvas.width, sh, 0, 0, canvas.width, sh);
        parts.push(c);
      }
      return parts;
    }
    async function captureOne(bodyHtml, opts) {
      if (!window.html2canvas) throw new Error('html2canvas 还未加载，请刷新页面后重试。');
      const width = opts.width, scale = opts.scale, theme = opts.theme;
      const th = LI_THEMES[theme] || LI_THEMES.paper;
      const wrap = document.createElement('div');
      wrap.className = 'v39-longimg-export';
      wrap.style.cssText = 'position:absolute;left:-100000px;top:0;z-index:-1;';
      const node = document.createElement('div');
      node.className = 'li-doc' + (theme === 'dark' ? ' li-dark' : '');
      applyHostStyle(node, width, theme);
      node.innerHTML = bodyHtml || '<p>（空内容）</p>';
      wrap.appendChild(node);
      document.body.appendChild(wrap);
      try {
        await waitImages(node);
        const h = Math.max(node.scrollHeight, node.offsetHeight, 1);
        const maxCssH = Math.floor(30000 / scale);
        if (h > maxCssH) throw new Error('内容约 ' + h + ' px 高，超过当前清晰度下的单张上限（' + maxCssH + ' px）。请降低清晰度到 1×、增大宽度，或拆分为多个文件。');
        const canvas = await window.html2canvas(node, { backgroundColor: th.bg, scale: scale, logging: false, useCORS: false, width: width, height: h, windowWidth: width, windowHeight: Math.max(h, 100), scrollX: 0, scrollY: 0 });
        if (!canvas || !canvas.width || !canvas.height) throw new Error('画布渲染为空，请重试或减少内容。');
        const parts = sliceCanvas(canvas);
        const blobs = [];
        for (const c of parts) blobs.push(await K.canvasToBlob(c, 'image/png'));
        // 释放大画布内存
        try { canvas.width = 1; canvas.height = 1; parts.forEach((c) => { if (c !== canvas) { c.width = 1; c.height = 1; } }); } catch (e) { /* ignore */ }
        return { blobs: blobs, widthPx: opts.width * opts.scale, heightPx: Math.round(h * opts.scale), pages: blobs.length };
      } finally { wrap.remove(); }
    }
    function safeBase(name) { return String(name || 'long-image').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 60) || 'image'; }
    function setBusy(b) {
      busy = b;
      $('#liRun', root).disabled = b; $('#liBatch', root).disabled = b || !files.length;
      ['liWidth', 'liScale', 'liTheme', 'liSample', 'liFile', 'liIn'].forEach((id) => { const el = $('#' + id, root); if (el) el.disabled = b; });
      root.querySelectorAll('#liMode button').forEach((x) => { x.disabled = b; });
    }
    function showResult(title, meta, blob, fname) {
      lastBlob = blob; lastName = fname;
      statsEl.hidden = false;
      statsEl.innerHTML = K.statTiles(meta, 0);
      resultEl.innerHTML = `<div class="result-box"><div class="result-head"><span class="result-title">${esc(title)}</span><span class="v39-badge is-ok">生成成功</span></div><div class="panel-actions" style="margin-top:8px"><button class="btn btn-secondary btn-sm" type="button" id="liDownload">再次下载 ${esc(fname)}</button></div></div>`;
      const dl = $('#liDownload', resultEl);
      if (dl) dl.addEventListener('click', () => { if (lastBlob) K.downloadBlob(lastName, lastBlob); });
    }
    async function runSingle() {
      if (busy) return;
      showErr('');
      if (!inEl.value.trim()) { showErr('请先输入 Markdown / HTML 内容。'); return; }
      setBusy(true); statusEl.textContent = '正在渲染长图…'; resultEl.innerHTML = ''; statsEl.hidden = true;
      try {
        const html = bodyHtmlFor(inEl.value, mode);
        const res = await captureOne(html, { width: curWidth(), scale: curScale(), theme: curTheme() });
        let blob, fname, title;
        if (res.pages === 1) { blob = res.blobs[0]; fname = safeBase(mode === 'md' ? 'markdown-long' : 'html-long') + '.png'; title = '长图已生成 · ' + fname; }
        else {
          const JSZip = window.JSZip; if (!JSZip) throw new Error('ZIP 库还未加载，无法打包切片结果。');
          const zip = new JSZip(); res.blobs.forEach((b, i) => zip.file(safeBase(mode === 'md' ? 'markdown-long' : 'html-long') + '-p' + (i + 1) + '.png', b));
          blob = await zip.generateAsync({ type: 'blob' }); fname = (mode === 'md' ? 'markdown-long' : 'html-long') + '-png.zip'; title = '长图较长，已切成 ' + res.pages + ' 张并打包为 ZIP';
        }
        showResult(title, [['输出宽度', res.widthPx + ' px', curWidth() + ' px × ' + curScale() + '×'], ['输出高度', res.heightPx + ' px', res.pages > 1 ? '已切为 ' + res.pages + ' 张' : '单张 PNG'], ['文件大小', K.fmtBytes(blob.size), fname], ['背景', LI_THEMES[curTheme()].name, mode === 'md' ? 'Markdown 渲染' : 'HTML 渲染']], blob, fname);
        K.downloadBlob(fname, blob);
        statusEl.textContent = '生成完成：' + fname;
        ctx.toast('长图已生成并开始下载');
      } catch (e) {
        showErr(e.message || '生成长图失败，请减少内容后重试。');
        statusEl.textContent = '生成失败';
      } finally { setBusy(false); }
    }
    async function runBatch() {
      if (busy || !files.length) return;
      showErr('');
      const JSZip = window.JSZip;
      if (!JSZip) { showErr('ZIP 库还未加载，无法打包批量结果。'); return; }
      setBusy(true); resultEl.innerHTML = ''; statsEl.hidden = true;
      const zip = new JSZip(); const errors = []; let totalPng = 0, totalBytes = 0;
      try {
        for (let fi = 0; fi < files.length; fi++) {
          const f = files[fi];
          statusEl.textContent = '正在渲染 ' + (fi + 1) + ' / ' + files.length + '：' + f.name;
          await new Promise((r) => setTimeout(r, 30));
          try {
            const html = bodyHtmlFor(f.content, f.kind);
            const res = await captureOne(html, { width: curWidth(), scale: curScale(), theme: curTheme() });
            res.blobs.forEach((b, i) => {
              const nm = safeBase(f.name) + (res.pages > 1 ? '-p' + (i + 1) : '') + '.png';
              zip.file(nm, b); totalPng++; totalBytes += b.size;
            });
          } catch (e) { errors.push(f.name + '：' + (e.message || '渲染失败')); }
        }
        if (!totalPng) throw new Error('所有文件都渲染失败。' + (errors.length ? ' ' + errors.join('；') : ''));
        const blob = await zip.generateAsync({ type: 'blob' });
        const fname = 'box-long-images-' + files.length + '-files.zip';
        showResult('批量长图已生成' + (errors.length ? '（' + errors.length + ' 个文件失败）' : ''), [['文件数量', files.length + ' 个', errors.length ? errors.length + ' 个失败' : '全部成功'], ['PNG 张数', totalPng + ' 张', '超长文件已自动切片'], ['ZIP 大小', K.fmtBytes(blob.size), fname], ['尺寸', curWidth() * curScale() + ' px 宽', curScale() + '× · ' + LI_THEMES[curTheme()].name]], blob, fname);
        K.downloadBlob(fname, blob);
        if (errors.length) showErr('部分文件失败：' + errors.join('；'));
        statusEl.textContent = '批量导出完成：' + totalPng + ' 张 PNG';
        ctx.toast('批量长图 ZIP 已生成');
      } catch (e) {
        showErr(e.message || '批量生成失败。');
        statusEl.textContent = '批量生成失败';
      } finally { setBusy(false); }
    }
    root.querySelector('#liMode').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-mode]'); if (!b || b.dataset.mode === mode) return;
      mode = b.dataset.mode;
      root.querySelectorAll('#liMode button').forEach((x) => x.classList.toggle('is-active', x === b));
      updatePreview();
    });
    inEl.addEventListener('input', K.debounce(updatePreview, 260));
    ['liWidth', 'liTheme'].forEach((id) => $('#' + id, root).addEventListener('change', updatePreview));
    $('#liScale', root).addEventListener('change', () => { if (!busy) { updatePreview(); } });
    $('#liSample', root).addEventListener('click', () => { mode = 'md'; root.querySelectorAll('#liMode button').forEach((x) => x.classList.toggle('is-active', x.dataset.mode === 'md')); inEl.value = LI_SAMPLE; updatePreview(); ctx.toast('已载入示例'); });
    $('#liRun', root).addEventListener('click', runSingle);
    batchBtn.addEventListener('click', runBatch);
    $('#liFile', root).addEventListener('change', async (e) => {
      const picked = Array.from(e.target.files || []); e.target.value = '';
      if (!picked.length) return;
      for (const f of picked) {
        try {
          const content = await K.readAsText(f);
          const kind = /\.(html?|htm)$/i.test(f.name) ? 'html' : 'md';
          files.push({ name: f.name, size: f.size || content.length, kind: kind, content: content });
        } catch (err) { showErr('读取 ' + f.name + ' 失败'); }
      }
      updateFilesUI(); statusEl.textContent = files.length ? '已添加 ' + files.length + ' 个文件，可点击「批量生成 ZIP」' : '未添加文件';
      ctx.toast('已添加 ' + picked.length + ' 个文件');
    });
    updatePreview(); updateFilesUI();
  };
})();