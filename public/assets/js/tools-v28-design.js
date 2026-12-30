/* ==========================================================================
   cfi.ccwu.cc — Design Box v2.8 additions
   svg2png · barcode · chromakey · imgblur
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  function gErr(el, msg) { el.textContent = msg || ''; el.hidden = !msg; }
  function bindDrop(zone, input, onFiles, multiple) {
    const open = () => { input.value = ''; input.click(); };
    zone.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('button, a, input, label, select')) return; open(); });
    zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('is-drag', 'v27-drop-active'); }));
    ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('is-drag', 'v27-drop-active'); }));
    zone.addEventListener('drop', (e) => { const files = e.dataTransfer && e.dataTransfer.files ? Array.from(e.dataTransfer.files) : []; if (files.length) onFiles(multiple ? files : files.slice(0, 1)); });
    input.addEventListener('change', () => { const files = input.files ? Array.from(input.files) : []; if (files.length) onFiles(multiple ? files : files.slice(0, 1)); });
  }
  function baseNoExt(name) { return String(name || 'image').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_') || 'image'; }

  /* ======================================================================
     1. SVG 转 PNG
     ====================================================================== */
  BT.svg2png = function (root, ctx) {
    const SAMPLE = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300">\n  <rect width="480" height="300" fill="#F4F5F3"/>\n  <rect x="26" y="26" width="428" height="248" fill="none" stroke="#111111" stroke-width="3"/>\n  <rect x="60" y="64" width="150" height="150" fill="#D4FF33" stroke="#111111" stroke-width="4"/>\n  <rect x="84" y="88" width="102" height="102" fill="#111111"/>\n  <rect x="108" y="112" width="54" height="54" fill="#D4FF33"/>\n  <text x="240" y="132" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="38" font-weight="800" fill="#111111">cfi.ccwu.cc</text>\n  <text x="240" y="170" font-family="system-ui, sans-serif" font-size="18" fill="#555555">SVG → PNG · 纯本地渲染</text>\n  <circle cx="412" cy="238" r="18" fill="#D4FF33" stroke="#111111" stroke-width="4"/>\n</svg>`;
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="s2pZone" tabindex="0" role="button" aria-label="选择或拖入 SVG 文件">
          <input type="file" id="s2pFile" accept=".svg,image/svg+xml" hidden>
          <div class="drop-icon" aria-hidden="true">▧</div>
          <strong>选择或拖入 SVG 文件，或直接粘贴 SVG 源码</strong>
          <span>可指定输出尺寸、倍率与背景色 · 纯本地栅格化，不上传文件</span>
          <button class="btn btn-primary btn-sm" type="button" id="s2pPick">选择 SVG</button>
        </div>
        <div class="io-2col" style="margin-top:14px">
          <div class="field">
            <label class="field-label" for="s2pIn">SVG 源码 <span id="s2pMeta"></span></label>
            <textarea class="textarea textarea-mono textarea-lg" id="s2pIn" spellcheck="false">${esc(SAMPLE)}</textarea>
          </div>
          <div class="field">
            <label class="field-label" for="s2pPreview">预览</label>
            <div class="v27-preview-stage ck-grid" id="s2pPreview" style="min-height:220px"><span class="hint">点击“渲染预览”生成 PNG</span></div>
          </div>
        </div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="s2pW">输出宽度 px <span>留空按倍率</span></label><input class="input input-sm input-num" id="s2pW" type="number" min="1" max="8192" placeholder="自动" style="width:96px"></div>
          <div class="field opt-field"><label class="field-label" for="s2pH">输出高度 px <span>留空按比例</span></label><input class="input input-sm input-num" id="s2pH" type="number" min="1" max="8192" placeholder="自动" style="width:96px"></div>
          <div class="field opt-field"><label class="field-label" for="s2pScale">倍率 <span>宽高都留空时生效</span></label><select class="select select-sm" id="s2pScale"><option value="1">1×</option><option value="2" selected>2×</option><option value="3">3×</option><option value="4">4×</option></select></div>
          <div class="field opt-field"><label class="field-label" for="s2pBg">背景</label><select class="select select-sm" id="s2pBg"><option value="transparent" selected>透明</option><option value="white">白色</option><option value="lime">荧光黄绿 #D4FF33</option><option value="custom">自定义颜色</option></select></div>
          <div class="field opt-field"><label class="field-label" for="s2pColor">自定义背景色</label><input class="color-picker" id="s2pColor" type="color" value="#F4F5F3" aria-label="自定义背景色"></div>
        </div>
        <div class="v27-row">
          <button class="btn btn-primary" type="button" id="s2pRun">渲染为 PNG</button>
          <button class="btn btn-secondary btn-sm" type="button" id="s2pDownload" disabled>下载 PNG</button>
          <button class="btn btn-ghost btn-sm" type="button" id="s2pSample">载入示例</button>
          <span class="v27-note" id="s2pInfo">SVG 中的外部图片 / 字体可能因跨域或沙箱限制无法加载，建议使用内联形状与系统字体。</span>
        </div>
        <div class="alert alert-error" id="s2pError" hidden></div>
      </div>`;
    const err = $('#s2pError', root), input = $('#s2pIn', root), preview = $('#s2pPreview', root), dlBtn = $('#s2pDownload', root);
    let lastBlob = null, lastName = 'box-svg.png';
    function meta() { $('#s2pMeta', root).textContent = `${K.fmtBytes(K.bytes(input.value).length)} · ${input.value.split('\n').length} 行`; }
    async function render() {
      gErr(err, ''); lastBlob = null; dlBtn.disabled = true;
      const code = input.value.trim();
      if (!code) { gErr(err, '请输入 SVG 源码或上传 .svg 文件。'); return; }
      try {
        const doc = new DOMParser().parseFromString(code, 'image/svg+xml');
        const pe = doc.getElementsByTagName('parsererror')[0];
        if (pe) throw new Error('SVG 解析失败：' + (pe.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160));
        const svg = doc.documentElement;
        if (!svg || svg.tagName.toLowerCase() !== 'svg') throw new Error('内容不是有效的 <svg> 文件。');
        const vbAttr = svg.getAttribute('viewBox');
        const vb = vbAttr ? vbAttr.trim().split(/[\s,]+/).map(Number) : [];
        const parseDim = (v) => { const n = parseFloat(v); return (isFinite(n) && n > 0 && !/%$/.test(String(v || ''))) ? n : 0; };
        const baseW = parseDim(svg.getAttribute('width')) || (vb.length === 4 && vb[2] > 0 ? vb[2] : 512);
        const baseH = parseDim(svg.getAttribute('height')) || (vb.length === 4 && vb[3] > 0 ? vb[3] : baseW * 9 / 16);
        const scale = Number($('#s2pScale', root).value) || 1;
        let w = Number($('#s2pW', root).value) || 0, h = Number($('#s2pH', root).value) || 0;
        if (w && !h) h = Math.round(baseH * w / baseW);
        else if (h && !w) w = Math.round(baseW * h / baseH);
        else if (!w && !h) { w = Math.round(baseW * scale); h = Math.round(baseH * scale); }
        if (w < 1 || h < 1 || w > 8192 || h > 8192) throw new Error('输出尺寸需在 1–8192 px 之间。');
        svg.setAttribute('width', String(w)); svg.setAttribute('height', String(h));
        if (!svg.getAttribute('xmlns')) svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        const svgStr = new XMLSerializer().serializeToString(doc);
        const url = URL.createObjectURL(new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }));
        try {
          const img = new Image();
          await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = () => reject(new Error('SVG 渲染失败，请检查语法或是否使用了不支持的资源。'));
            img.src = url;
          });
          const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
          const g = canvas.getContext('2d');
          const bgSel = $('#s2pBg', root).value;
          if (bgSel !== 'transparent') { g.fillStyle = bgSel === 'white' ? '#FFFFFF' : bgSel === 'lime' ? '#D4FF33' : $('#s2pColor', root).value; g.fillRect(0, 0, w, h); }
          g.drawImage(img, 0, 0, w, h);
          lastBlob = await K.canvasToBlob(canvas, 'image/png');
          lastName = 'box-svg-' + w + 'x' + h + '.png';
          preview.innerHTML = `<img src="${URL.createObjectURL(lastBlob)}" alt="SVG 转 PNG 预览" style="max-height:260px">`;
          dlBtn.disabled = false;
          $('#s2pInfo', root).textContent = `输出 ${w} × ${h} px · ${K.fmtBytes(lastBlob.size)} · ` + (bgSel === 'transparent' ? '透明背景' : '纯色背景');
        } finally { URL.revokeObjectURL(url); }
      } catch (e) { gErr(err, e.message || 'SVG 渲染失败'); preview.innerHTML = '<span class="hint">渲染失败</span>'; }
    }
    bindDrop($('#s2pZone', root), $('#s2pFile', root), async (files) => {
      const f = files[0]; gErr(err, '');
      if (!/\.svg$/i.test(f.name || '') && !/svg/i.test(f.type || '')) { gErr(err, '请选择 .svg 文件。'); return; }
      try { input.value = await K.readAsText(f); meta(); await render(); ctx.toast('已读取 SVG：' + f.name); }
      catch (e) { gErr(err, e.message || '读取失败'); }
    }, false);
    $('#s2pPick', root).addEventListener('click', () => { $('#s2pFile', root).value = ''; $('#s2pFile', root).click(); });
    $('#s2pRun', root).addEventListener('click', render);
    $('#s2pDownload', root).addEventListener('click', () => { if (lastBlob) ctx.download(lastName, lastBlob); });
    $('#s2pSample', root).addEventListener('click', () => { input.value = SAMPLE; meta(); render(); });
    input.addEventListener('input', K.debounce(meta, 100));
    meta(); render();
  };

  /* ======================================================================
     2. 条形码生成（EAN-13 / EAN-8 / UPC-A）
     ====================================================================== */
  const EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const EAN_G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
  const EAN_R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
  const EAN13_PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  function digitsOnly(s) { return String(s || '').replace(/[\s-]/g, ''); }
  function eanCheck(body) {
    let sum = 0;
    const rev = body.split('').reverse();
    rev.forEach((d, i) => { sum += Number(d) * (i % 2 === 0 ? 3 : 1); });
    return (10 - sum % 10) % 10;
  }
  function buildBarcode(kind, raw) {
    let digits = digitsOnly(raw);
    if (!/^\d+$/.test(digits)) throw new Error('请输入纯数字（可含空格或连字符）。');
    if (kind === 'ean13') {
      if (digits.length === 12) digits += eanCheck(digits);
      if (digits.length !== 13) throw new Error('EAN-13 需要 12 位数字（自动补校验位）或完整 13 位数字。');
      const check = eanCheck(digits.slice(0, 12));
      if (Number(digits[12]) !== check) throw new Error(`校验位不正确：前 12 位对应的校验位应为 ${check}，当前为 ${digits[12]}。`);
      const parity = EAN13_PARITY[Number(digits[0])];
      let bits = '101';
      for (let i = 1; i <= 6; i++) bits += (parity[i - 1] === 'L' ? EAN_L : EAN_G)[Number(digits[i])];
      bits += '01010';
      for (let i = 7; i <= 12; i++) bits += EAN_R[Number(digits[i])];
      bits += '101';
      return { bits, text: digits, kind: 'EAN-13', note: '95 模块 · 13 位（含校验位）' };
    }
    if (kind === 'ean8') {
      if (digits.length === 7) digits += eanCheck(digits);
      if (digits.length !== 8) throw new Error('EAN-8 需要 7 位数字（自动补校验位）或完整 8 位数字。');
      const check = eanCheck(digits.slice(0, 7));
      if (Number(digits[7]) !== check) throw new Error(`校验位不正确：前 7 位对应的校验位应为 ${check}，当前为 ${digits[7]}。`);
      let bits = '101';
      for (let i = 0; i < 4; i++) bits += EAN_L[Number(digits[i])];
      bits += '01010';
      for (let i = 4; i < 8; i++) bits += EAN_R[Number(digits[i])];
      bits += '101';
      return { bits, text: digits, kind: 'EAN-8', note: '67 模块 · 8 位（含校验位）' };
    }
    // UPC-A
    if (digits.length === 11) digits += eanCheck(digits);
    if (digits.length !== 12) throw new Error('UPC-A 需要 11 位数字（自动补校验位）或完整 12 位数字。');
    const check = eanCheck(digits.slice(0, 11));
    if (Number(digits[11]) !== check) throw new Error(`校验位不正确：前 11 位对应的校验位应为 ${check}，当前为 ${digits[11]}。`);
    let bits = '101';
    for (let i = 0; i < 6; i++) bits += EAN_L[Number(digits[i])];
    bits += '01010';
    for (let i = 6; i < 12; i++) bits += EAN_R[Number(digits[i])];
    bits += '101';
    return { bits, text: digits, kind: 'UPC-A', note: '95 模块 · 12 位（含校验位）' };
  }
  BT.barcode = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="bcKind">条码类型</label><select class="select select-sm" id="bcKind"><option value="ean13" selected>EAN-13（商品条码）</option><option value="ean8">EAN-8（短商品码）</option><option value="upca">UPC-A（北美商品码）</option></select></div>
          <div class="field opt-field"><label class="field-label" for="bcData">数字内容 <span id="bcHint">12 或 13 位数字</span></label><input class="input input-sm input-mono" id="bcData" type="text" value="4006381333931" style="width:190px" spellcheck="false" autocomplete="off"></div>
          <div class="field opt-field"><label class="field-label" for="bcScale">模块宽度</label><select class="select select-sm" id="bcScale"><option value="1">1 px</option><option value="2" selected>2 px</option><option value="3">3 px</option><option value="4">4 px</option></select></div>
          <div class="field opt-field"><label class="field-label" for="bcHeight">条码高度 px</label><input class="input input-sm input-num" id="bcHeight" type="number" min="30" max="240" value="90" style="width:82px"></div>
          <label class="switch" for="bcQuiet"><input type="checkbox" id="bcQuiet" checked><span class="switch-track" aria-hidden="true"></span><span>左右留静区（10 模块）</span></label>
        </div>
        <div class="v27-row">
          <button class="btn btn-primary" type="button" id="bcRun">生成条形码</button>
          <button class="btn btn-secondary btn-sm" type="button" id="bcDownload" disabled>下载 PNG</button>
          <button class="btn btn-ghost btn-sm" type="button" id="bcSample1">EAN-13 示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="bcSample2">EAN-8 示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="bcSample3">UPC-A 示例</button>
        </div>
        <div class="alert alert-error" id="bcError" hidden></div>
        <div class="v27-preview-stage" style="background:#fff"><canvas id="bcCanvas" style="max-height:280px"></canvas></div>
        <div id="bcInfo" class="v27-note"></div>
        <div class="alert alert-info">支持 EAN-13、EAN-8 与 UPC-A：输入 12/7/11 位会自动补校验位，输入完整长度会校验末位；不支持 Code128 / 二维码（二维码请用站内“二维码生成”工具）。条码仅供学习与测试，正式商用请使用 GS1 分配的合法厂商前缀。</div>
      </div>`;
    const err = $('#bcError', root), canvas = $('#bcCanvas', root), dlBtn = $('#bcDownload', root);
    let lastBlob = null;
    function run() {
      gErr(err, ''); dlBtn.disabled = true; lastBlob = null;
      const kind = $('#bcKind', root).value;
      const hints = { ean13: '12 或 13 位数字', ean8: '7 或 8 位数字', upca: '11 或 12 位数字' };
      $('#bcHint', root).textContent = hints[kind];
      try {
        const info = buildBarcode(kind, $('#bcData', root).value);
        const scale = Number($('#bcScale', root).value) || 2;
        const barH = Math.max(30, Math.min(240, Number($('#bcHeight', root).value) || 90));
        const quiet = $('#bcQuiet', root).checked ? 10 : 0;
        const totalModules = info.bits.length + quiet * 2;
        const pad = 14, textH = 26;
        const w = totalModules * scale + pad * 2, h = barH + textH + pad * 2;
        canvas.width = w; canvas.height = h;
        canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
        const g = canvas.getContext('2d');
        g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#111111';
        for (let i = 0; i < info.bits.length; i++) {
          if (info.bits[i] === '1') g.fillRect(pad + (quiet + i) * scale, pad, scale, barH);
        }
        g.font = '700 ' + Math.max(13, Math.min(20, barH * 0.24)) + 'px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(info.text, w / 2, pad + barH + textH / 2 + 2);
        $('#bcInfo', root).textContent = `${info.kind} · ${info.text} · ${info.note} · 输出 ${w} × ${h} px`;
        K.canvasToBlob(canvas, 'image/png').then((b) => { lastBlob = b; dlBtn.disabled = false; });
      } catch (e) { gErr(err, e.message || '条码生成失败'); const g = canvas.getContext('2d'); g.clearRect(0, 0, canvas.width, canvas.height); $('#bcInfo', root).textContent = ''; }
    }
    $('#bcKind', root).addEventListener('change', () => {
      const kind = $('#bcKind', root).value;
      $('#bcData', root).value = kind === 'ean13' ? '4006381333931' : kind === 'ean8' ? '96385074' : '036000291452';
      run();
    });
    $('#bcData', root).addEventListener('input', K.debounce(run, 150));
    ['bcScale', 'bcHeight', 'bcQuiet'].forEach((id) => { $('#' + id, root).addEventListener('change', run); $('#' + id, root).addEventListener('input', K.debounce(run, 100)); });
    $('#bcRun', root).addEventListener('click', run);
    $('#bcDownload', root).addEventListener('click', () => { if (lastBlob) ctx.download('barcode-' + $('#bcKind', root).value + '.png', lastBlob); });
    $('#bcSample1', root).addEventListener('click', () => { $('#bcKind', root).value = 'ean13'; $('#bcData', root).value = '4006381333931'; run(); });
    $('#bcSample2', root).addEventListener('click', () => { $('#bcKind', root).value = 'ean8'; $('#bcData', root).value = '96385074'; run(); });
    $('#bcSample3', root).addEventListener('click', () => { $('#bcKind', root).value = 'upca'; $('#bcData', root).value = '036000291452'; run(); });
    run();
  };

  /* ======================================================================
     3. 纯色背景抠图 / 颜色替换
     ====================================================================== */
  BT.chromakey = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="ckZone" tabindex="0" role="button" aria-label="选择或拖入图片">
          <input type="file" id="ckFile" accept="image/*" hidden>
          <div class="drop-icon" aria-hidden="true">◐</div>
          <strong>选择或拖入图片，把纯色背景抠成透明（或替换颜色）</strong>
          <span>适合 Logo、白底商品图、绿幕素材 · 点击左侧原图可吸取背景色 · 纯本地 Canvas 处理</span>
          <button class="btn btn-primary btn-sm" type="button" id="ckPick">选择图片</button>
        </div>
        <div class="alert alert-error" id="ckError" hidden></div>
        <div id="ckWork" hidden class="v27-stack">
          <div class="v27-grid-2">
            <div class="field"><label class="field-label">原图 <span>点击画面可取色</span></label><div class="v27-preview-stage ck-grid"><canvas id="ckSrc" style="max-height:360px;cursor:crosshair"></canvas></div></div>
            <div class="field"><label class="field-label">处理结果 <span id="ckMeta"></span></label><div class="v27-preview-stage ck-grid"><canvas id="ckOut" style="max-height:360px"></canvas></div></div>
          </div>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="ckColor">要抠掉的颜色</label><input class="color-picker" id="ckColor" type="color" value="#ffffff" aria-label="背景颜色"></div>
            <div class="field opt-field"><label class="field-label" for="ckTol">容差 <span id="ckTolVal">48</span></label><input class="range" id="ckTol" type="range" min="0" max="160" step="1" value="48" style="width:150px"></div>
            <div class="field opt-field"><label class="field-label" for="ckSoft">边缘过渡 <span id="ckSoftVal">18</span></label><input class="range" id="ckSoft" type="range" min="0" max="80" step="1" value="18" style="width:150px"></div>
            <div class="field opt-field"><label class="field-label" for="ckMode">输出方式</label><select class="select select-sm" id="ckMode"><option value="transparent" selected>透明背景 PNG</option><option value="replace">替换为指定颜色</option></select></div>
            <div class="field opt-field"><label class="field-label" for="ckFill">替换颜色</label><input class="color-picker" id="ckFill" type="color" value="#D4FF33" aria-label="替换颜色"></div>
          </div>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="ckRun">应用并下载 PNG</button>
            <button class="btn btn-ghost btn-sm" type="button" id="ckPickColor">从图片取色</button>
            <button class="btn btn-ghost btn-sm" type="button" id="ckChange">更换图片</button>
            <select class="select select-sm" id="ckMax" aria-label="处理最大边长"><option value="1200" selected>处理尺寸：最大边 1200 px</option><option value="2000">最大边 2000 px</option><option value="800">最大边 800 px（更快）</option></select>
            <span class="v27-note" id="ckPicked">默认抠掉白色背景；如果背景不均匀，可适当提高容差或边缘过渡。</span>
          </div>
          <div class="result-box" id="ckResult" hidden><div class="result-head"><span class="result-title">处理完成</span><span class="hint" id="ckResultMeta"></span></div><div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="ckAgain">再次下载 PNG</button></div></div>
        </div>
      </div>`;
    const err = $('#ckError', root), work = $('#ckWork', root), zone = $('#ckZone', root), fileInput = $('#ckFile', root);
    const srcCanvas = $('#ckSrc', root), outCanvas = $('#ckOut', root);
    let img = null, fileName = 'image', srcData = null, lastBlob = null, pickMode = false, timer = 0;
    function hexToRgb(hex) { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || ''); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [255, 255, 255]; }
    function rgbToHex(r, g, b) { return '#' + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join(''); }
    function drawSource() {
      const maxSide = Number($('#ckMax', root).value) || 1200;
      const sc = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * sc)), h = Math.max(1, Math.round(img.naturalHeight * sc));
      srcCanvas.width = w; srcCanvas.height = h;
      const g = srcCanvas.getContext('2d', { willReadFrequently: true });
      g.clearRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
      srcData = g.getImageData(0, 0, w, h);
      outCanvas.width = w; outCanvas.height = h;
    }
    function process() {
      if (!srcData) return;
      const [tr, tg, tb] = hexToRgb($('#ckColor', root).value);
      const tol = Number($('#ckTol', root).value) || 0, soft = Number($('#ckSoft', root).value) || 0;
      const mode = $('#ckMode', root).value;
      const [fr, fg, fb] = hexToRgb($('#ckFill', root).value);
      const src = srcData.data, w = srcData.width, h = srcData.height;
      const outCtx = outCanvas.getContext('2d');
      const outData = outCtx.createImageData(w, h);
      const dst = outData.data;
      const softRange = Math.max(1, soft);
      const maxDist = Math.sqrt(3 * 255 * 255);
      const tolNorm = tol / 100;
      const softNorm = soft / 100;
      for (let i = 0; i < src.length; i += 4) {
        const dr = src[i] - tr, dg = src[i + 1] - tg, db = src[i + 2] - tb;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db) / maxDist;
        let weight;
        if (dist <= tolNorm) weight = 0;
        else if (dist >= tolNorm + softNorm) weight = 1;
        else weight = (dist - tolNorm) / Math.max(0.0001, softNorm);
        if (mode === 'transparent') {
          dst[i] = src[i]; dst[i + 1] = src[i + 1]; dst[i + 2] = src[i + 2];
          dst[i + 3] = Math.round(src[i + 3] * weight);
        } else {
          dst[i] = Math.round(src[i] * weight + fr * (1 - weight));
          dst[i + 1] = Math.round(src[i + 1] * weight + fg * (1 - weight));
          dst[i + 2] = Math.round(src[i + 2] * weight + fb * (1 - weight));
          dst[i + 3] = src[i + 3];
        }
      }
      outCtx.putImageData(outData, 0, 0);
      $('#ckMeta', root).textContent = `${w} × ${h} px`;
    }
    function schedule() { window.clearTimeout(timer); timer = window.setTimeout(process, 90); }
    bindDrop(zone, fileInput, async (files) => {
      const f = files[0]; gErr(err, '');
      if (!/^image\//.test(f.type || '')) { gErr(err, '请选择图片文件。'); return; }
      try {
        img = await K.loadImageFile(f); fileName = baseNoExt(f.name);
        work.hidden = false; lastBlob = null; $('#ckResult', root).hidden = true;
        drawSource(); process();
      } catch (e) { gErr(err, e.message || '图片读取失败'); }
    }, false);
    $('#ckPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#ckChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#ckMax', root).addEventListener('change', () => { if (img) { drawSource(); process(); } });
    ['ckColor', 'ckTol', 'ckSoft', 'ckMode', 'ckFill'].forEach((id) => {
      const el = $('#' + id, root);
      el.addEventListener('input', () => {
        if (id === 'ckTol') $('#ckTolVal', root).textContent = el.value;
        if (id === 'ckSoft') $('#ckSoftVal', root).textContent = el.value;
        schedule();
      });
      el.addEventListener('change', () => { if (id === 'ckTol') $('#ckTolVal', root).textContent = el.value; if (id === 'ckSoft') $('#ckSoftVal', root).textContent = el.value; process(); });
    });
    srcCanvas.addEventListener('click', (e) => {
      if (!srcData) return;
      const r = srcCanvas.getBoundingClientRect();
      const x = Math.min(srcData.width - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * srcData.width)));
      const y = Math.min(srcData.height - 1, Math.max(0, Math.floor((e.clientY - r.top) / r.height * srcData.height)));
      const p = (y * srcData.width + x) * 4, d = srcData.data;
      const hex = rgbToHex(d[p], d[p + 1], d[p + 2]);
      $('#ckColor', root).value = hex;
      $('#ckPicked', root).textContent = `已吸取颜色：${hex}（RGB ${d[p]}, ${d[p + 1]}, ${d[p + 2]}）`;
      process();
      if (pickMode) pickMode = false;
    });
    $('#ckPickColor', root).addEventListener('click', () => { pickMode = true; ctx.toast('请点击左侧原图上的背景颜色'); });
    $('#ckRun', root).addEventListener('click', async () => {
      if (!srcData) { gErr(err, '请先选择一张图片。'); return; }
      gErr(err, '');
      try {
        process();
        lastBlob = await K.canvasToBlob(outCanvas, 'image/png');
        $('#ckResultMeta', root).textContent = `${outCanvas.width} × ${outCanvas.height} px · PNG · ${K.fmtBytes(lastBlob.size)} · ` + ($('#ckMode', root).value === 'transparent' ? '透明背景' : '替换颜色 ' + $('#ckFill', root).value);
        $('#ckResult', root).hidden = false;
        $('#ckAgain', root).dataset.name = fileName + '-keyed.png';
        ctx.download(fileName + '-keyed.png', lastBlob);
        ctx.toast('已抠图并开始下载 PNG');
      } catch (e) { gErr(err, e.message || '导出失败'); }
    });
    $('#ckAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download($('#ckAgain', root).dataset.name || 'image-keyed.png', lastBlob); });
  };

  /* ======================================================================
     4. 图片局部打码 / 模糊
     ====================================================================== */
  BT.imgblur = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="ibZone" tabindex="0" role="button" aria-label="选择或拖入图片">
          <input type="file" id="ibFile" accept="image/*" hidden>
          <div class="drop-icon" aria-hidden="true">▨</div>
          <strong>选择或拖入图片，拖动框选区域做马赛克 / 模糊</strong>
          <span>适合遮挡人脸、昵称、订单号、地址 · 可连续打码多个区域并撤销 · 纯本地处理</span>
          <button class="btn btn-primary btn-sm" type="button" id="ibPick">选择图片</button>
        </div>
        <div class="alert alert-error" id="ibError" hidden></div>
        <div id="ibWork" hidden class="v27-stack">
          <div class="v28-canvas-wrap ck-grid" id="ibWrap">
            <canvas id="ibBase"></canvas>
            <canvas id="ibOverlay" aria-label="拖动选择打码区域"></canvas>
          </div>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="ibMode">打码方式</label><select class="select select-sm" id="ibMode"><option value="mosaic" selected>像素马赛克</option><option value="blur">高斯模糊</option></select></div>
            <div class="field opt-field"><label class="field-label" for="ibStrength">强度 <span id="ibStrengthVal">16</span></label><input class="range" id="ibStrength" type="range" min="4" max="48" step="1" value="16" style="width:150px"></div>
            <div class="field opt-field"><label class="field-label" for="ibFmt">导出格式</label><select class="select select-sm" id="ibFmt"><option value="image/png" selected>PNG（无损）</option><option value="image/jpeg">JPEG（质量 92%）</option></select></div>
          </div>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="ibApply">应用打码到选区</button>
            <button class="btn btn-ghost btn-sm" type="button" id="ibUndo">撤销上一步</button>
            <button class="btn btn-ghost btn-sm" type="button" id="ibReset">恢复原图</button>
            <button class="btn btn-secondary btn-sm" type="button" id="ibDownload">导出图片</button>
            <button class="btn btn-ghost btn-sm" type="button" id="ibChange">更换图片</button>
            <span class="v27-note" id="ibMeta">在原图上按住并拖动，框选需要打码的区域。</span>
          </div>
        </div>
      </div>`;
    const err = $('#ibError', root), work = $('#ibWork', root), zone = $('#ibZone', root), fileInput = $('#ibFile', root);
    const base = $('#ibBase', root), overlay = $('#ibOverlay', root), wrap = $('#ibWrap', root);
    let img = null, fileName = 'image', history = [], selection = null, dragging = false, dragStart = null, scaleX = 1, scaleY = 1;
    function drawOriginal() {
      const maxW = 1600;
      const sc = Math.min(1, maxW / img.naturalWidth);
      base.width = Math.max(1, Math.round(img.naturalWidth * sc));
      base.height = Math.max(1, Math.round(img.naturalHeight * sc));
      overlay.width = base.width; overlay.height = base.height;
      base.getContext('2d').drawImage(img, 0, 0, base.width, base.height);
    }
    function resizeOverlay() {
      overlay.width = base.width; overlay.height = base.height;
      overlay.style.width = base.style.width; overlay.style.height = base.style.height;
      const r = base.getBoundingClientRect();
      scaleX = base.width / Math.max(1, r.width);
      scaleY = base.height / Math.max(1, r.height);
    }
    function clearOverlay() {
      const g = overlay.getContext('2d');
      g.clearRect(0, 0, overlay.width, overlay.height);
      if (selection) {
        g.fillStyle = 'rgba(212,255,51,.32)'; g.fillRect(selection.x, selection.y, selection.w, selection.h);
        g.strokeStyle = '#111111'; g.lineWidth = Math.max(2, overlay.width / 400); g.setLineDash([8, 5]); g.strokeRect(selection.x, selection.y, selection.w, selection.h);
      }
    }
    function evtPos(e) {
      const r = overlay.getBoundingClientRect();
      const x = Math.max(0, Math.min(overlay.width, (e.clientX - r.left) * overlay.width / Math.max(1, r.width)));
      const y = Math.max(0, Math.min(overlay.height, (e.clientY - r.top) * overlay.height / Math.max(1, r.height)));
      return { x, y };
    }
    function updateSel(a, b) {
      selection = { x: Math.round(Math.min(a.x, b.x)), y: Math.round(Math.min(a.y, b.y)), w: Math.round(Math.abs(a.x - b.x)), h: Math.round(Math.abs(a.y - b.y)) };
      $('#ibMeta', root).textContent = selection.w > 2 && selection.h > 2 ? `选区：X ${selection.x}, Y ${selection.y}, ${selection.w} × ${selection.h} px` : '在原图上按住并拖动，框选需要打码的区域。';
      clearOverlay();
    }
    overlay.addEventListener('pointerdown', (e) => {
      if (!img) return;
      e.preventDefault(); overlay.setPointerCapture(e.pointerId);
      dragging = true; dragStart = evtPos(e); selection = null; clearOverlay();
    });
    overlay.addEventListener('pointermove', (e) => { if (dragging && dragStart) updateSel(dragStart, evtPos(e)); });
    const endDrag = (e) => { if (!dragging) return; dragging = false; if (dragStart) updateSel(dragStart, evtPos(e)); };
    overlay.addEventListener('pointerup', endDrag);
    overlay.addEventListener('pointercancel', () => { dragging = false; });
    function applyRegion() {
      if (!img) return;
      if (!selection || selection.w < 4 || selection.h < 4) { gErr(err, '请先在图片上拖动框选一个区域。'); return; }
      gErr(err, '');
      const { x, y, w, h } = selection;
      if (history.length >= 6) history.shift();
      history.push({ data: base.getContext('2d').getImageData(0, 0, base.width, base.height), w: base.width, h: base.height });
      const g = base.getContext('2d');
      const mode = $('#ibMode', root).value, strength = Math.max(4, Number($('#ibStrength', root).value) || 16);
      if (mode === 'mosaic') {
        const smallW = Math.max(1, Math.round(w / strength)), smallH = Math.max(1, Math.round(h / strength));
        const tmp = document.createElement('canvas'); tmp.width = smallW; tmp.height = smallH;
        const tg = tmp.getContext('2d'); tg.imageSmoothingEnabled = true; tg.drawImage(base, x, y, w, h, 0, 0, smallW, smallH);
        g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(tmp, 0, 0, smallW, smallH, x, y, w, h); g.restore();
      } else {
        const pad = Math.ceil(strength * 2);
        const sx = Math.max(0, x - pad), sy = Math.max(0, y - pad);
        const sw = Math.min(base.width - sx, w + (x - sx) + pad), sh = Math.min(base.height - sy, h + (y - sy) + pad);
        const tmp = document.createElement('canvas'); tmp.width = sw; tmp.height = sh;
        const tg = tmp.getContext('2d');
        if ('filter' in tg) { tg.filter = 'blur(' + strength + 'px)'; tg.drawImage(base, sx, sy, sw, sh, 0, 0, sw, sh); }
        else {
          const smallW = Math.max(1, Math.round(sw / strength)), smallH = Math.max(1, Math.round(sh / strength));
          tg.drawImage(base, sx, sy, sw, sh, 0, 0, smallW, smallH);
          g.imageSmoothingEnabled = true;
          g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(tmp, 0, 0, smallW, smallH, sx, sy, sw, sh); g.restore();
        }
        if ('filter' in tg) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(tmp, sx, sy); g.restore(); }
      }
      selection = null; clearOverlay();
      $('#ibMeta', root).textContent = `已应用${mode === 'mosaic' ? '马赛克' : '模糊'}（强度 ${strength}）· 可继续框选其他区域，或点击“导出图片”。`;
      ctx.toast('打码已应用');
    }
    function resetAll() {
      history = []; selection = null; clearOverlay();
      if (img) { base.getContext('2d').clearRect(0, 0, base.width, base.height); base.getContext('2d').drawImage(img, 0, 0, base.width, base.height); }
      $('#ibMeta', root).textContent = '在原图上按住并拖动，框选需要打码的区域。';
    }
    bindDrop(zone, fileInput, async (files) => {
      const f = files[0]; gErr(err, '');
      if (!/^image\//.test(f.type || '')) { gErr(err, '请选择图片文件。'); return; }
      try {
        img = await K.loadImageFile(f); fileName = baseNoExt(f.name);
        history = []; selection = null; work.hidden = false;
        drawOriginal(); clearOverlay();
        requestAnimationFrame(resizeOverlay);
        $('#ibMeta', root).textContent = `原图 ${img.naturalWidth} × ${img.naturalHeight} px · 已缩放到 ${base.width} × ${base.height} px 处理。`;
      } catch (e) { gErr(err, e.message || '图片读取失败'); }
    }, false);
    $('#ibPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#ibChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#ibStrength', root).addEventListener('input', () => { $('#ibStrengthVal', root).textContent = $('#ibStrength', root).value; });
    $('#ibApply', root).addEventListener('click', applyRegion);
    $('#ibUndo', root).addEventListener('click', () => {
      if (!history.length) { ctx.toast('没有可撤销的操作'); return; }
      const snap = history.pop();
      base.getContext('2d').putImageData(snap.data, 0, 0);
      selection = null; clearOverlay();
      $('#ibMeta', root).textContent = '已撤销上一步。';
    });
    $('#ibReset', root).addEventListener('click', () => { if (img) { resetAll(); ctx.toast('已恢复原图'); } });
    $('#ibDownload', root).addEventListener('click', async () => {
      if (!img) { gErr(err, '请先选择一张图片。'); return; }
      try {
        const fmt = $('#ibFmt', root).value;
        let srcCanvas = base;
        if (fmt === 'image/jpeg') {
          const c = document.createElement('canvas'); c.width = base.width; c.height = base.height;
          const g = c.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height); g.drawImage(base, 0, 0);
          srcCanvas = c;
        }
        const blob = await K.canvasToBlob(srcCanvas, fmt, fmt === 'image/jpeg' ? 0.92 : undefined);
        ctx.download(fileName + '-redacted.' + (fmt === 'image/jpeg' ? 'jpg' : 'png'), blob);
        ctx.toast('图片已导出');
      } catch (e) { gErr(err, e.message || '导出失败'); }
    });
    window.addEventListener('resize', K.debounce(() => { if (img && !work.hidden) resizeOverlay(); }, 150));
  };
})();