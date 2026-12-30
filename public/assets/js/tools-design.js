/* ==========================================================================
   cfi.ccwu.cc — Design Box v2 additions (color, palette, contrast, pxrem,
   aspect, image2base64, imgresize, favicon, shadow, fontpair)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  /* ---------- color helpers ---------- */
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  function rgbToHex(r, g, b, a) {
    const h = '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
    if (a != null && a < 1) return h + clamp(Math.round(a * 255), 0, 255).toString(16).padStart(2, '0');
    return h;
  }
  function hexToRgb(hex) {
    let h = hex.replace('#', '').trim();
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    if (h.length === 6) h += 'ff';
    if (h.length !== 8 || /[^0-9a-f]/i.test(h)) return null;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: parseInt(h.slice(6, 8), 16) / 255 };
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b); let h = 0, s = 0; const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0); else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
  }
  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255; const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min; let h = 0;
    if (d) { if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h = Math.round(h * 60); if (h < 0) h += 360; }
    return { h, s: Math.round((max ? d / max : 0) * 100), v: Math.round(max * 100) };
  }
  function rgbToCmyk(r, g, b) {
    r /= 255; g /= 255; b /= 255; const k = 1 - Math.max(r, g, b);
    if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
    return { c: Math.round((1 - r - k) / (1 - k) * 100), m: Math.round((1 - g - k) / (1 - k) * 100), y: Math.round((1 - b - k) / (1 - k) * 100), k: Math.round(k * 100) };
  }
  function parseColor(str) {
    if (!str) return null;
    const s = String(str).trim();
    if (/^#?[0-9a-fA-F]{3,8}$/.test(s) && s.replace('#', '').length !== 5 && s.replace('#', '').length !== 7) {
      if (s[0] !== '#' && /^[0-9a-fA-F]+$/.test(s)) return hexToRgb('#' + s);
      if (s[0] === '#') return hexToRgb(s);
    }
    let m = s.match(/^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i);
    if (m) {
      let a = 1;
      if (m[4] != null) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      return { r: clamp(Math.round(Number(m[1])), 0, 255), g: clamp(Math.round(Number(m[2])), 0, 255), b: clamp(Math.round(Number(m[3])), 0, 255), a: clamp(a, 0, 1) };
    }
    m = s.match(/^hsla?\(\s*(-?[\d.]+)(?:deg)?\s*[, ]\s*([\d.]+)%\s*[, ]\s*([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i);
    if (m) {
      const rgb = hslToRgb(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
      let a = 1; if (m[4] != null) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      return { r: rgb.r, g: rgb.g, b: rgb.b, a: clamp(a, 0, 1) };
    }
    return null;
  }
  function relLum(r, g, b) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function contrastRatio(c1, c2) { const l1 = relLum(c1.r, c1.g, c1.b), l2 = relLum(c2.r, c2.g, c2.b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
  function colorText(c) { return '#' + [c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase(); }

  /* ---------- 颜色转换器 ---------- */
  BT.color = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="clIn">输入颜色 <span>支持 HEX、RGB(A)、HSL(A)</span></label><input class="input input-mono input-lg" id="clIn" type="text" value="#D4FF33" spellcheck="false" autocomplete="off"></div>
          <div class="field field-narrow"><label class="field-label" for="clPicker">取色器</label><input class="color-picker" id="clPicker" type="color" value="#d4ff33" aria-label="选择颜色"></div>
        </div>
        <div class="chip-row"><span class="micro-label">示例</span><button class="chip" type="button" data-cl="#D4FF33">#D4FF33</button><button class="chip" type="button" data-cl="#111111">#111111</button><button class="chip" type="button" data-cl="#F4F5F3">#F4F5F3</button><button class="chip" type="button" data-cl="rgb(212 255 51)">rgb(212 255 51)</button><button class="chip" type="button" data-cl="hsl(72 100% 60%)">hsl(72 100% 60%)</button><button class="chip" type="button" data-cl="#6366f1">#6366F1</button></div>
        <div class="alert alert-error" id="clError" hidden></div>
        <div class="color-hero">
          <div class="color-swatch" id="clSwatch"></div>
          <div class="color-hero-info"><strong id="clName">#D4FF33</strong><span id="clSub">—</span><div class="chip-row" id="clQuick"></div></div>
        </div>
        <div class="stat-tiles" id="clStats"></div>
        <div class="result-box"><div class="result-head"><span class="result-title">全格式转换</span><span class="hint">点击复制</span></div><div id="clTable"></div></div>
        <div class="result-box"><div class="result-head"><span class="result-title">明暗阶梯（混合黑色 / 白色）</span><span class="hint">点击色块复制 HEX</span></div><div class="tint-row" id="clTints"></div></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">与黑 / 白对比度</span></div><div class="kv-grid kv-grid-2" id="clContrast"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">CSS 变量片段</span><button class="btn btn-xs btn-ghost" type="button" id="clCopyCss">复制</button></div><pre class="result-pre" id="clCss"></pre></div>
        </div>
      </div>`;
    const input = $('#clIn', root), picker = $('#clPicker', root), swatch = $('#clSwatch', root), nameEl = $('#clName', root), subEl = $('#clSub', root), quick = $('#clQuick', root), err = $('#clError', root), stats = $('#clStats', root), table = $('#clTable', root), tints = $('#clTints', root), contrast = $('#clContrast', root), cssEl = $('#clCss', root);
    let css = '';
    function run(skipSync) {
      err.hidden = true;
      const c = parseColor(input.value);
      if (!c) {
        err.textContent = '无法识别颜色格式。请输入如 #D4FF33、#f00、rgb(212,255,51)、rgba(17,17,17,0.8) 或 hsl(72,100%,60%)。';
        err.hidden = false; swatch.style.background = 'transparent'; nameEl.textContent = '—'; subEl.textContent = '—'; stats.innerHTML = ''; table.innerHTML = ''; tints.innerHTML = ''; contrast.innerHTML = ''; cssEl.textContent = ''; return;
      }
      const hex = rgbToHex(c.r, c.g, c.b, c.a).toUpperCase();
      const hex6 = rgbToHex(c.r, c.g, c.b).toUpperCase();
      const hsl = rgbToHsl(c.r, c.g, c.b), hsv = rgbToHsv(c.r, c.g, c.b), cmyk = rgbToCmyk(c.r, c.g, c.b);
      const a = Number(c.a.toFixed(3));
      const rgbStr = a < 1 ? `rgba(${c.r}, ${c.g}, ${c.b}, ${a})` : `rgb(${c.r}, ${c.g}, ${c.b})`;
      const hslStr = a < 1 ? `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${a})` : `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
      const cmykStr = `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`;
      swatch.style.background = a < 1 ? `rgba(${c.r},${c.g},${c.b},${a})` : hex6;
      swatch.classList.toggle('is-light', relLum(c.r, c.g, c.b) > 0.55);
      nameEl.textContent = hex;
      subEl.textContent = `${rgbStr} · ${hslStr}${a < 1 ? ' · 含透明度 ' + Math.round(a * 100) + '%' : ''}`;
      if (!skipSync) picker.value = hex6.toLowerCase();
      quick.innerHTML = `<button class="btn btn-xs btn-primary" type="button" data-copy="${esc(hex)}" data-copy-msg="HEX 已复制">复制 HEX</button><button class="btn btn-xs btn-ghost" type="button" data-copy="${esc(rgbStr)}" data-copy-msg="RGB 已复制">复制 RGB</button><button class="btn btn-xs btn-ghost" type="button" data-copy="${esc(hslStr)}" data-copy-msg="HSL 已复制">复制 HSL</button>`;
      stats.innerHTML = K.statTiles([
        ['HEX', hex6, a < 1 ? '带透明度 ' + hex.slice(7) : '6 位标准写法'],
        ['RGB', rgbStr, `R ${c.r} · G ${c.g} · B ${c.b}`],
        ['HSL', hslStr, `H ${hsl.h}° · S ${hsl.s}% · L ${hsl.l}%`],
        ['CMYK', `${cmyk.c} / ${cmyk.m} / ${cmyk.y} / ${cmyk.k}`, '印刷近似值'],
      ], 0);
      const rows = [
        ['HEX', hex6, '十六进制（网页标准）'],
        ['HEX 带透明度', hex, '8 位：#RRGGBBAA'],
        ['RGB', `rgb(${c.r}, ${c.g}, ${c.b})`, '0–255 十进制'],
        ['RGBA', `rgba(${c.r}, ${c.g}, ${c.b}, ${a})`, '含 alpha 通道'],
        ['HSL', `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`, '色相 / 饱和度 / 亮度'],
        ['HSV / HSB', `hsv(${hsv.h}, ${hsv.s}%, ${hsv.v}%)`, '常用于设计软件'],
        ['CMYK', `${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%`, '印刷四色（近似）'],
        ['CSS 变量', `--box-color: ${hex6};`, '可直接粘贴到样式表'],
      ];
      table.innerHTML = K.table(['格式', '值', '说明', ''], rows.map(([n, v, d]) => `<tr><td><strong>${n}</strong></td><td class="mono">${esc(v)}</td><td>${d}</td><td><button class="btn btn-xs btn-ghost" type="button" data-copy="${esc(v)}" data-copy-msg="${n} 已复制">复制</button></td></tr>`).join(''));
      const steps = [];
      for (let i = 4; i >= 1; i--) {
        const t = i / 5; // mix from white 0.8 to 0.2
        const mix = { r: Math.round(c.r + (255 - c.r) * t), g: Math.round(c.g + (255 - c.g) * t), b: Math.round(c.b + (255 - c.b) * t) };
        steps.push({ label: '白 ' + Math.round(t * 100) + '%', hex: rgbToHex(mix.r, mix.g, mix.b), dark: false });
      }
      steps.push({ label: '原色', hex: hex6, dark: relLum(c.r, c.g, c.b) < 0.4 });
      for (let i = 1; i <= 5; i++) {
        const t = i / 6;
        const mix = { r: Math.round(c.r * (1 - t)), g: Math.round(c.g * (1 - t)), b: Math.round(c.b * (1 - t)) };
        steps.push({ label: '黑 ' + Math.round(t * 100) + '%', hex: rgbToHex(mix.r, mix.g, mix.b), dark: true });
      }
      tints.innerHTML = steps.map((s) => `<button class="tint-chip${s.dark ? ' is-dark' : ''}" type="button" style="background:${s.hex}" data-copy="${s.hex}" data-copy-msg="${s.hex} 已复制" title="${s.label} ${s.hex}"><span>${s.label}</span><code>${s.hex}</code></button>`).join('');
      const cw = contrastRatio(c, { r: 255, g: 255, b: 255 }), cb = contrastRatio(c, { r: 17, g: 17, b: 17 });
      contrast.innerHTML = K.kv([
        ['白色文字 #FFFFFF', cw.toFixed(2) + ' : 1 · ' + (cw >= 4.5 ? 'AA 通过' : 'AA 不通过')],
        ['黑色文字 #111111', cb.toFixed(2) + ' : 1 · ' + (cb >= 4.5 ? 'AA 通过' : 'AA 不通过')],
        ['相对亮度', relLum(c.r, c.g, c.b).toFixed(4)],
        ['推荐前景色', cw >= cb ? '#FFFFFF' : '#111111'],
        ['颜色类型倾向', hsl.l > 75 ? '浅色 / 粉彩' : hsl.l < 25 ? '深色 / 暗调' : hsl.s > 70 ? '高饱和' : '中性柔和'],
        ['色相区间', hsl.h < 30 || hsl.h >= 330 ? '红 / 橙' : hsl.h < 60 ? '黄' : hsl.h < 150 ? '绿' : hsl.h < 200 ? '青' : hsl.h < 260 ? '蓝' : hsl.h < 330 ? '紫 / 粉' : '—'],
      ], true);
      css = `:root {\n  --color: ${hex6};\n  --color-rgb: ${c.r} ${c.g} ${c.b};\n  --color-hsl: ${hsl.h} ${hsl.s}% ${hsl.l}%;\n  --color-ink: ${cw >= cb ? '#111111' : '#FFFFFF'};\n}\n\n.box-tag {\n  color: var(--color-ink);\n  background: rgb(var(--color-rgb) / 1);\n}`;
      cssEl.textContent = css;
    }
    root.addEventListener('click', (e) => { const chip = e.target instanceof Element ? e.target.closest('[data-cl]') : null; if (chip) { input.value = chip.dataset.cl; run(); } });
    input.addEventListener('input', K.debounce(() => run(), 90));
    picker.addEventListener('input', () => { input.value = picker.value.toUpperCase(); run(true); });
    $('#clCopyCss', root).addEventListener('click', () => ctx.copy(css, 'CSS 变量已复制'));
    K.bindCopy(root, ctx);
    run();
  };

  /* ---------- 配色方案生成器 ---------- */
  BT.palette = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="plBase">主色 <span>HEX，例如 #D4FF33</span></label><input class="input input-mono" id="plBase" type="text" value="#D4FF33" spellcheck="false" autocomplete="off"></div>
          <div class="field field-narrow"><label class="field-label" for="plPick">取色器</label><input class="color-picker" id="plPick" type="color" value="#d4ff33"></div>
          <div class="field"><label class="field-label" for="plMode">配色规则</label><select class="select" id="plMode"><option value="analogous" selected>邻近色 Analogous</option><option value="complementary">互补色 Complementary</option><option value="split">分裂互补 Split-Complementary</option><option value="triadic">三角配色 Triadic</option><option value="tetradic">矩形四色 Tetradic</option><option value="mono">单色渐变 Monochrome</option><option value="shades">明暗阶梯</option></select></div>
          <button class="btn btn-outline" type="button" id="plRandom">随机主色</button>
        </div>
        <div class="alert alert-error" id="plError" hidden></div>
        <div class="palette-strip" id="plStrip"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">CSS 变量</span><button class="btn btn-xs btn-primary" type="button" id="plCopyCss">复制 CSS</button></div><pre class="result-pre" id="plCss"></pre></div>
          <div class="result-box"><div class="result-head"><span class="result-title">JSON 色板</span><button class="btn btn-xs btn-ghost" type="button" id="plCopyJson">复制 JSON</button></div><pre class="result-pre" id="plJson"></pre></div>
        </div>
        <div class="result-box"><div class="result-head"><span class="result-title">对比度速览</span><span class="hint">每个色块对 #111111 深色文字与 #FFFFFF 白色文字的 WCAG 对比度</span></div><div id="plTable"></div></div>
        <p class="hint">配色基于 HSL 色相环旋转生成：邻近色 ±30°，互补色 180°，分裂互补 150° / 210°，三角 120° / 240°，矩形四色 60° / 180° / 240°。点击任意色块可复制 HEX，实际项目请再用对比度工具校验正文可读性。</p>
      </div>`;
    const baseEl = $('#plBase', root), pick = $('#plPick', root), modeEl = $('#plMode', root), err = $('#plError', root), strip = $('#plStrip', root), cssEl = $('#plCss', root), jsonEl = $('#plJson', root), table = $('#plTable', root);
    let palette = [], css = '', json = '';
    function build(base, mode) {
      const hsl = base.hsl;
      const items = [];
      const add = (h, s, l, name) => { const rgb = hslToRgb(h, s, l); items.push({ name, rgb, hex: rgbToHex(rgb.r, rgb.g, rgb.b).toUpperCase() }); };
      if (mode === 'analogous') { add(hsl.h - 30, hsl.s, hsl.l, '邻近 -30°'); add(hsl.h - 15, hsl.s, hsl.l, '邻近 -15°'); add(hsl.h, hsl.s, hsl.l, '主色'); add(hsl.h + 15, hsl.s, hsl.l, '邻近 +15°'); add(hsl.h + 30, hsl.s, hsl.l, '邻近 +30°'); }
      else if (mode === 'complementary') { add(hsl.h, hsl.s, hsl.l, '主色'); add(hsl.h + 180, hsl.s, hsl.l, '互补色'); add(hsl.h, hsl.s, Math.max(12, hsl.l - 25), '主色暗部'); add(hsl.h + 180, hsl.s, Math.min(92, hsl.l + 25), '互补亮部'); add(hsl.h, Math.max(8, hsl.s - 30), Math.min(94, hsl.l + 30), '柔和中性'); }
      else if (mode === 'split') { add(hsl.h, hsl.s, hsl.l, '主色'); add(hsl.h + 150, hsl.s, hsl.l, '分裂 +150°'); add(hsl.h + 210, hsl.s, hsl.l, '分裂 +210°'); add(hsl.h, hsl.s, Math.max(14, hsl.l - 22), '主色暗部'); add(hsl.h + 180, Math.max(10, hsl.s - 25), Math.min(92, hsl.l + 20), '低饱和点缀'); }
      else if (mode === 'triadic') { add(hsl.h, hsl.s, hsl.l, '主色'); add(hsl.h + 120, hsl.s, hsl.l, '三角 +120°'); add(hsl.h + 240, hsl.s, hsl.l, '三角 +240°'); add(hsl.h, hsl.s, Math.max(14, hsl.l - 22), '主色暗部'); add(hsl.h + 120, Math.max(20, hsl.s - 20), Math.min(90, hsl.l + 22), '亮部辅助'); }
      else if (mode === 'tetradic') { add(hsl.h, hsl.s, hsl.l, '主色'); add(hsl.h + 60, hsl.s, hsl.l, '矩形 +60°'); add(hsl.h + 180, hsl.s, hsl.l, '互补 +180°'); add(hsl.h + 240, hsl.s, hsl.l, '矩形 +240°'); add(hsl.h, Math.max(10, hsl.s - 35), Math.min(94, hsl.l + 28), '中性背景'); }
      else if (mode === 'mono') { [88, 74, 60, 46, 32, 18].forEach((l, i) => add(hsl.h, hsl.s, l, '亮度 ' + l + '%')); }
      else { [-4, -3, -2, -1, 0, 1, 2, 3].forEach((k) => { const l = hsl.l + k * 9; if (l >= 6 && l <= 96) add(hsl.h, hsl.s, l, k === 0 ? '主色' : (k < 0 ? '暗 ' + Math.abs(k) : '亮 ' + k)); }); }
      return items;
    }
    function run(skipSync) {
      err.hidden = true;
      const c = parseColor(baseEl.value);
      if (!c) { err.textContent = '请输入有效的 HEX 颜色，例如 #D4FF33。'; err.hidden = false; strip.innerHTML = ''; cssEl.textContent = ''; jsonEl.textContent = ''; table.innerHTML = ''; palette = []; return; }
      const hex = rgbToHex(c.r, c.g, c.b);
      if (!skipSync) pick.value = hex;
      palette = build({ rgb: c, hsl: rgbToHsl(c.r, c.g, c.b) }, modeEl.value);
      strip.innerHTML = palette.map((p, i) => {
        const light = relLum(p.rgb.r, p.rgb.g, p.rgb.b) > 0.5;
        return `<button class="palette-col${light ? ' is-light' : ''}" type="button" style="background:${p.hex}" data-copy="${p.hex}" data-copy-msg="${p.hex} 已复制" title="点击复制 ${p.hex}"><span class="palette-name">${p.name}</span><code>${p.hex}</code><small>rgb(${p.rgb.r}, ${p.rgb.g}, ${p.rgb.b})</small></button>`;
      }).join('');
      css = ':root {\n' + palette.map((p, i) => `  --palette-${i + 1}: ${p.hex}; /* ${p.name} */`).join('\n') + '\n}';
      json = JSON.stringify(palette.map((p, i) => ({ step: i + 1, name: p.name, hex: p.hex, rgb: [p.rgb.r, p.rgb.g, p.rgb.b] })), null, 2);
      cssEl.textContent = css; jsonEl.textContent = json;
      table.innerHTML = K.table(['色块', '名称', 'HEX', 'RGB', '对 #111 对比度', '对 #FFF 对比度'], palette.map((p) => {
        const cd = contrastRatio(p.rgb, { r: 17, g: 17, b: 17 }), cw = contrastRatio(p.rgb, { r: 255, g: 255, b: 255 });
        const badge = (v) => `<span class="badge${v >= 4.5 ? ' badge-acid' : ''}">${v.toFixed(2)}${v >= 7 ? ' AAA' : v >= 4.5 ? ' AA' : v >= 3 ? ' 大字' : ' 不通过'}</span>`;
        return `<tr><td><i class="mini-swatch" style="background:${p.hex}"></i></td><td>${p.name}</td><td class="mono">${p.hex}</td><td class="mono">${p.rgb.r}, ${p.rgb.g}, ${p.rgb.b}</td><td>${badge(cd)}</td><td>${badge(cw)}</td></tr>`;
      }).join(''));
    }
    baseEl.addEventListener('input', K.debounce(() => run(), 90));
    pick.addEventListener('input', () => { baseEl.value = pick.value.toUpperCase(); run(true); });
    modeEl.addEventListener('change', () => run());
    $('#plRandom', root).addEventListener('click', () => { const buf = new Uint8Array(3); crypto.getRandomValues(buf); baseEl.value = rgbToHex(buf[0], buf[1], buf[2]).toUpperCase(); run(); });
    $('#plCopyCss', root).addEventListener('click', () => ctx.copy(css, 'CSS 变量已复制'));
    $('#plCopyJson', root).addEventListener('click', () => ctx.copy(json, 'JSON 色板已复制'));
    K.bindCopy(root, ctx);
    run();
  };

  /* ---------- 对比度检查器 ---------- */
  BT.contrast = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="ctFg">文字颜色</label><input class="input input-mono" id="ctFg" type="text" value="#767D74" spellcheck="false"></div>
          <div class="field field-narrow"><label class="field-label" for="ctFgPick">取色</label><input class="color-picker" id="ctFgPick" type="color" value="#767d74"></div>
          <div class="field grow"><label class="field-label" for="ctBg">背景颜色</label><input class="input input-mono" id="ctBg" type="text" value="#F4F5F3" spellcheck="false"></div>
          <div class="field field-narrow"><label class="field-label" for="ctBgPick">取色</label><input class="color-picker" id="ctBgPick" type="color" value="#f4f5f3"></div>
          <button class="btn btn-outline" type="button" id="ctSwap">交换前景 / 背景</button>
        </div>
        <div class="chip-row"><span class="micro-label">快速示例</span><button class="chip" type="button" data-ct="111111,F4F5F3">深炭黑 / 浅灰白（通过）</button><button class="chip" type="button" data-ct="767D74,F4F5F3">中灰 / 浅灰白（不通过）</button><button class="chip" type="button" data-ct="111111,D4FF33">黑 / 荧光黄绿</button><button class="chip" type="button" data-ct="FFFFFF,6366F1">白 / 靛蓝</button><button class="chip" type="button" data-ct="D4FF33,111111">荧光黄绿 / 深炭黑</button></div>
        <div class="alert alert-error" id="ctError" hidden></div>
        <div class="contrast-stage" id="ctStage">
          <div class="contrast-sample"><div class="cs-small" id="ctSmall">正常文字示例：打开百宝箱，顺手解决小麻烦。The quick brown fox jumps over the lazy dog.</div><div class="cs-large" id="ctLarge">大号标题 Heading 24px</div><div class="cs-ui"><span id="ctUi" class="cs-btn">按钮 / 图标组件</span></div></div>
        </div>
        <div class="contrast-hero">
          <div><strong id="ctRatio">4.50 : 1</strong><span id="ctLevel">—</span></div>
          <span class="hint" id="ctFormula"></span>
        </div>
        <div id="ctChecks" class="contrast-checks"></div>
        <div class="result-box"><div class="result-head"><span class="result-title">自动建议</span><span class="hint">保持背景不变，调整文字颜色到刚好通过 AA</span></div><div id="ctSuggest"></div></div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="ctCopy">复制检测报告</button></div>
        <p class="hint">WCAG 2.1 标准：普通正文至少 4.5:1（AA），大号文字（≥ 24px 或 ≥ 18.66px 粗体）至少 3:1（AA），AAA 要求 7:1；图标、按钮边框等 UI 组件至少 3:1。对比度公式为 (L1 + 0.05) / (L2 + 0.05)，其中 L 为相对亮度。</p>
      </div>`;
    const fgEl = $('#ctFg', root), bgEl = $('#ctBg', root), fgPick = $('#ctFgPick', root), bgPick = $('#ctBgPick', root), err = $('#ctError', root), stage = $('#ctStage', root), ratioEl = $('#ctRatio', root), levelEl = $('#ctLevel', root), formulaEl = $('#ctFormula', root), checksEl = $('#ctChecks', root), suggestEl = $('#ctSuggest', root);
    let report = '';
    function suggestTextColor(fg, bg, target) {
      // binary search mixing fg toward black or white whichever direction increases contrast
      const bgLum = relLum(bg.r, bg.g, bg.b);
      const targetRgb = bgLum > 0.35 ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 };
      let lo = 0, hi = 1, best = targetRgb;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        const c = { r: Math.round(fg.r + (targetRgb.r - fg.r) * mid), g: Math.round(fg.g + (targetRgb.g - fg.g) * mid), b: Math.round(fg.b + (targetRgb.b - fg.b) * mid) };
        if (contrastRatio(c, bg) >= target) { best = c; hi = mid; } else lo = mid;
      }
      return best;
    }
    function run() {
      err.hidden = true;
      const fg = parseColor(fgEl.value), bg = parseColor(bgEl.value);
      if (!fg || !bg) { err.textContent = '无法识别颜色，请输入 HEX（如 #111111）或 rgb() 格式。'; err.hidden = false; return; }
      fgPick.value = rgbToHex(fg.r, fg.g, fg.b); bgPick.value = rgbToHex(bg.r, bg.g, bg.b);
      const ratio = contrastRatio(fg, bg);
      const fgCss = rgbToHex(fg.r, fg.g, fg.b), bgCss = rgbToHex(bg.r, bg.g, bg.b);
      stage.style.background = bgCss;
      $('#ctSmall', root).style.color = fgCss; $('#ctLarge', root).style.color = fgCss;
      $('#ctUi', root).style.color = fgCss; $('#ctUi', root).style.borderColor = fgCss; $('#ctUi', root).style.background = fgCss === bgCss ? 'transparent' : 'rgba(255,255,255,0.08)';
      ratioEl.textContent = ratio.toFixed(2) + ' : 1';
      const passAA = ratio >= 4.5, passAAA = ratio >= 7, passLargeAA = ratio >= 3, passUI = ratio >= 3;
      let lvl = '不通过', cls = 'is-bad';
      if (passAAA) { lvl = 'AAA 通过'; cls = 'is-ok'; } else if (passAA) { lvl = 'AA 通过'; cls = 'is-ok'; } else if (passLargeAA) { lvl = '仅大号文字 AA 通过'; cls = 'is-mid'; }
      levelEl.textContent = lvl; levelEl.className = 'contrast-level ' + cls;
      formulaEl.textContent = `前景 #${fgCss.slice(1).toUpperCase()}（亮度 ${relLum(fg.r, fg.g, fg.b).toFixed(3)}） × 背景 #${bgCss.slice(1).toUpperCase()}（亮度 ${relLum(bg.r, bg.g, bg.b).toFixed(3)}）`;
      const defs = [
        ['普通正文 AA（≥ 4.5:1）', passAA, ratio.toFixed(2) + ':1'],
        ['普通正文 AAA（≥ 7:1）', passAAA, ratio.toFixed(2) + ':1'],
        ['大号文字 AA（≥ 3:1）', passLargeAA, ratio.toFixed(2) + ':1'],
        ['大号文字 AAA（≥ 4.5:1）', passAA, ratio.toFixed(2) + ':1'],
        ['UI 组件 / 图形（≥ 3:1）', passUI, ratio.toFixed(2) + ':1'],
      ];
      checksEl.innerHTML = defs.map(([name, ok, val]) => `<div class="contrast-check ${ok ? 'is-ok' : 'is-bad'}"><span>${ok ? '✓' : '✕'}</span><div><strong>${name}</strong><small>${val}</small></div><em>${ok ? '通过' : '未通过'}</em></div>`).join('');
      const cand = suggestTextColor(fg, bg, 4.5);
      const candHex = rgbToHex(cand.r, cand.g, cand.b);
      const cWhite = contrastRatio({ r: 255, g: 255, b: 255 }, bg), cBlack = contrastRatio({ r: 17, g: 17, b: 17 }, bg);
      suggestEl.innerHTML = `<div class="suggest-row"><div class="suggest-item"><i class="mini-swatch" style="background:${candHex}"></i><div><strong>${passAA ? '当前已通过 AA' : '调整后文字色 ' + candHex}</strong><span>对当前背景对比度 ${contrastRatio(cand, bg).toFixed(2)} : 1 · 尽量保留原有色相方向</span></div><button class="btn btn-xs btn-ghost" type="button" data-copy="${candHex}" data-copy-msg="建议色已复制">复制</button></div>
        <div class="suggest-row"><div class="suggest-item"><i class="mini-swatch" style="background:#111111"></i><div><strong>深色文字 #111111</strong><span>对比度 ${cBlack.toFixed(2)} : 1 · ${cBlack >= 4.5 ? 'AA 通过' : '不通过'}</span></div><button class="btn btn-xs btn-ghost" type="button" data-copy="#111111" data-copy-msg="颜色已复制">复制</button></div>
        <div class="suggest-row"><div class="suggest-item"><i class="mini-swatch" style="background:#FFFFFF;border-color:#d4d4d4"></i><div><strong>浅色文字 #FFFFFF</strong><span>对比度 ${cWhite.toFixed(2)} : 1 · ${cWhite >= 4.5 ? 'AA 通过' : '不通过'}</span></div><button class="btn btn-xs btn-ghost" type="button" data-copy="#FFFFFF" data-copy-msg="颜色已复制">复制</button></div>`;
      report = `对比度：${ratio.toFixed(2)} : 1（${lvl}）\n前景：#${fgCss.slice(1).toUpperCase()} · 背景：#${bgCss.slice(1).toUpperCase()}\n普通正文 AA：${passAA ? '通过' : '未通过'} · AAA：${passAAA ? '通过' : '未通过'}\n大号文字 AA：${passLargeAA ? '通过' : '未通过'} · UI 组件：${passUI ? '通过' : '未通过'}\n建议文字色：#${candHex.slice(1).toUpperCase()}（${contrastRatio(cand, bg).toFixed(2)} : 1）`;
    }
    [fgEl, bgEl].forEach((x) => x.addEventListener('input', K.debounce(run, 90)));
    fgPick.addEventListener('input', () => { fgEl.value = fgPick.value.toUpperCase(); run(); });
    bgPick.addEventListener('input', () => { bgEl.value = bgPick.value.toUpperCase(); run(); });
    $('#ctSwap', root).addEventListener('click', () => { const t = fgEl.value; fgEl.value = bgEl.value; bgEl.value = t; run(); });
    root.addEventListener('click', (e) => { const chip = e.target instanceof Element ? e.target.closest('[data-ct]') : null; if (chip) { const [a, b] = chip.dataset.ct.split(','); fgEl.value = '#' + a; bgEl.value = '#' + b; run(); } });
    $('#ctCopy', root).addEventListener('click', () => ctx.copy(report, '检测报告已复制'));
    K.bindCopy(root, ctx);
    run();
  };

  /* ---------- px / rem 换算 ---------- */
  BT.pxrem = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="pxRoot">根字号 html font-size（px）</label><input class="input input-mono" id="pxRoot" type="number" min="1" step="0.5" value="16"></div>
          <div class="field grow"><label class="field-label" for="pxVal">像素 px <span>→ 换算为 rem</span></label><input class="input input-mono" id="pxVal" type="number" step="0.1" value="24"></div>
          <div class="field grow"><label class="field-label" for="pxRem">rem <span>→ 换算为 px</span></label><input class="input input-mono" id="pxRem" type="number" step="0.01" value="1.5"></div>
          <button class="btn btn-primary" type="button" id="pxCopy">复制换算结果</button>
        </div>
        <div class="stat-tiles" id="pxStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">px → rem 对照表</span><span class="hint">按当前根字号</span></div><div id="pxTable"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">rem → px 对照表</span></div><div id="pxTable2"></div></div>
        </div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">字号阶梯预览</span><span class="hint">常用 1.25 比例</span></div>
          <div class="type-scale" id="pxPreview"></div>
        </div>
        <p class="hint">rem 是相对于根元素 <code>&lt;html&gt;</code> 字号（默认 16px）的单位，适合做可访问的响应式排版；移动端若用户调大系统字体，rem 会随根字号一起缩放，而 px 不会。转换公式：rem = px ÷ 根字号。</p>
      </div>`;
    const rootEl = $('#pxRoot', root), pxEl = $('#pxVal', root), remEl = $('#pxRem', root), stats = $('#pxStats', root), table = $('#pxTable', root), table2 = $('#pxTable2', root), preview = $('#pxPreview', root);
    const PRESETS = [12, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64, 72, 96];
    const REMS = [0.25, 0.5, 0.625, 0.75, 0.875, 1, 1.125, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 6, 8];
    let summary = '';
    function run() {
      const base = Math.max(1, Number(rootEl.value) || 16);
      const px = Math.max(0, Number(pxEl.value) || 0), rem = Math.max(0, Number(remEl.value) || 0);
      const toRem = px / base, toPx = rem * base;
      stats.innerHTML = K.statTiles([
        [`${px}px → rem`, toRem.toFixed(4).replace(/0+$/, '').replace(/\.$/, '') + ' rem', `÷ ${base}`],
        [`${rem}rem → px`, toPx.toFixed(2).replace(/\.?0+$/, '') + ' px', `× ${base}`],
        ['根字号', base + ' px', '1rem = ' + base + 'px'],
        ['常用 1rem', base + ' px', '浏览器默认 16px'],
      ], 0);
      table.innerHTML = K.table(['px', 'rem', '说明'], PRESETS.map((p) => `<tr><td class="mono">${p}px</td><td class="mono">${(p / base).toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}rem</td><td>${p === 16 ? '浏览器默认正文' : p === 12 ? '辅助说明文字' : p === 24 ? 'h3 / 大号正文' : p === 48 ? '页面大标题' : p === 64 ? 'Hero 标题' : '常用字号'}</td></tr>`).join(''));
      table2.innerHTML = K.table(['rem', 'px'], REMS.map((r) => `<tr><td class="mono">${r}rem</td><td class="mono">${(r * base).toFixed(2).replace(/\.?0+$/, '')}px</td></tr>`).join(''));
      preview.innerHTML = [['Caption', 0.75], ['Small', 0.875], ['Body', 1], ['Lead', 1.125], ['H4', 1.25], ['H3', 1.563], ['H2', 1.953], ['H1', 2.441]].map(([name, r]) => `<div class="type-row"><span class="hint mono">${r}rem / ${(r * base).toFixed(1)}px</span><span style="font-size:${Math.min(64, r * base)}px;line-height:1.15">${name} 打开百宝箱</span></div>`).join('');
      summary = `根字号 ${base}px\n${px}px = ${toRem.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}rem\n${rem}rem = ${toPx.toFixed(2).replace(/\.?0+$/, '')}px`;
    }
    [rootEl, pxEl, remEl].forEach((x) => x.addEventListener('input', K.debounce(run, 80)));
    $('#pxCopy', root).addEventListener('click', () => ctx.copy(summary, '换算结果已复制'));
    run();
  };

  /* ---------- 宽高比计算器 ---------- */
  BT.aspect = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="chip-row"><span class="micro-label">常用比例</span><button class="chip" type="button" data-as="1920,1080">16:9</button><button class="chip" type="button" data-as="1600,1200">4:3</button><button class="chip" type="button" data-as="1080,1080">1:1</button><button class="chip" type="button" data-as="1500,1000">3:2</button><button class="chip" type="button" data-as="1080,1920">9:16</button><button class="chip" type="button" data-as="2560,1080">21:9</button><button class="chip" type="button" data-as="1920,804">2.35:1</button><button class="chip" type="button" data-as="1200,630">1.91:1 OG</button></div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="asW">宽度（px）</label><input class="input input-mono input-lg" id="asW" type="number" min="1" step="1" value="1920"></div>
          <div class="field grow"><label class="field-label" for="asH">高度（px）</label><input class="input input-mono input-lg" id="asH" type="number" min="1" step="1" value="1080"></div>
          <button class="btn btn-outline" type="button" id="asSwap">交换宽高</button>
        </div>
        <div class="alert alert-error" id="asError" hidden></div>
        <div class="aspect-stage"><div class="aspect-box" id="asBox"><span id="asBoxLabel">16 : 9</span></div></div>
        <div class="stat-tiles" id="asStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">按比例缩放</span></div>
            <div class="form-row"><div class="field grow"><label class="field-label" for="asNewW">新宽度（px）</label><input class="input input-mono" id="asNewW" type="number" min="1" value="1280"></div><div class="field grow"><label class="field-label" for="asNewH">新高度（px）</label><input class="input input-mono" id="asNewH" type="number" min="1" value="720"></div></div>
            <p class="hint">修改任意一侧会自动按原比例计算另一侧，并显示相对原尺寸的缩放百分比。</p>
          </div>
          <div class="result-box"><div class="result-head"><span class="result-title">常见用途</span></div><ul class="plain-list" id="asUses"></ul></div>
        </div>
        <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="asCopy">复制结果</button></div>
      </div>`;
    const wEl = $('#asW', root), hEl = $('#asH', root), err = $('#asError', root), box = $('#asBox', root), boxLabel = $('#asBoxLabel', root), stats = $('#asStats', root), newW = $('#asNewW', root), newH = $('#asNewH', root), uses = $('#asUses', root);
    const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a || 1; };
    let summary = '', lastW = 0, lastH = 0;
    function run(changed) {
      err.hidden = true;
      const w = Number(wEl.value), h = Number(hEl.value);
      if (!(w > 0) || !(h > 0)) { err.textContent = '宽度与高度必须是大于 0 的数字。'; err.hidden = false; stats.innerHTML = ''; box.style.width = '0'; return; }
      lastW = w; lastH = h;
      const g = gcd(Math.round(w), Math.round(h));
      const rw = Math.round(w / g), rh = Math.round(h / g);
      const dec = w / h;
      const orient = w > h ? '横向（Landscape）' : w < h ? '竖向（Portrait）' : '正方形（Square）';
      boxLabel.textContent = `${rw} : ${rh}`;
      const maxW = 360, maxH = 200;
      let bw = maxW, bh = bw / dec; if (bh > maxH) { bh = maxH; bw = bh * dec; }
      box.style.width = Math.max(20, bw) + 'px'; box.style.height = Math.max(20, bh) + 'px';
      const megapixels = (w * h) / 1e6;
      stats.innerHTML = K.statTiles([
        ['最简比例', `${rw} : ${rh}`, `最大公约数 ${g}`],
        ['宽高比（小数）', dec.toFixed(4), '宽 ÷ 高'],
        ['方向', orient, '宽度相对高度'],
        ['像素面积', megapixels.toFixed(2) + ' MP', (w * h).toLocaleString('en-US') + ' 像素'],
      ], 0);
      // scaling sync
      if (changed !== 'newW') newH.value = Math.max(1, Math.round(Number(newW.value) * h / w));
      if (changed !== 'newH') newW.value = Math.max(1, Math.round(Number(newH.value) * w / h));
      const pct = ((Number(newW.value) / w) * 100).toFixed(1);
      $('#asUses', root).innerHTML = [
        '缩放后尺寸：' + newW.value + ' × ' + newH.value + ' px（原尺寸的 ' + pct + '%）',
        '常见匹配：' + (Math.abs(dec - 16 / 9) < 0.01 ? '视频 / 演示文稿 16:9' : Math.abs(dec - 4 / 3) < 0.01 ? '相机 / 平板 4:3' : Math.abs(dec - 1) < 0.01 ? '头像 / 电商主图 1:1' : Math.abs(dec - 1.91) < 0.03 ? '社交分享图（Open Graph）1.91:1' : Math.abs(dec - 21 / 9) < 0.05 ? '带鱼屏 / 电影画幅 21:9' : Math.abs(dec - 9 / 16) < 0.01 ? '竖屏短视频 9:16' : '自定义比例'),
        '若宽度固定为 1200px，则高度约为 ' + Math.round(1200 / dec) + 'px',
        '若高度固定为 1080px，则宽度约为 ' + Math.round(1080 * dec) + 'px',
        'CSS 写法：aspect-ratio: ' + rw + ' / ' + rh + ';',
      ].map((t) => `<li>${t}</li>`).join('');
      summary = `原始尺寸：${w} × ${h} px\n最简比例：${rw}:${rh}（约 ${dec.toFixed(4)} : 1）\n方向：${orient} · 面积 ${megapixels.toFixed(2)} MP\n缩放后：${newW.value} × ${newH.value} px（${pct}%）\nCSS：aspect-ratio: ${rw} / ${rh};`;
    }
    [wEl, hEl].forEach((x) => x.addEventListener('input', K.debounce(() => run(), 100)));
    newW.addEventListener('input', K.debounce(() => { if (Number(newW.value) > 0) run('newW'); }, 120));
    newH.addEventListener('input', K.debounce(() => { if (Number(newH.value) > 0) run('newH'); }, 120));
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-as]') : null;
      if (b) { const [w, h] = b.dataset.as.split(','); wEl.value = w; hEl.value = h; run(); }
    });
    $('#asSwap', root).addEventListener('click', () => { const t = wEl.value; wEl.value = hEl.value; hEl.value = t; run(); });
    $('#asCopy', root).addEventListener('click', () => ctx.copy(summary || '', summary ? '比例结果已复制' : '还没有可复制的结果'));
    run();
  };

  /* ---------- 图片转 Base64 ---------- */
  BT.image2base64 = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="ibZone"><input type="file" id="ibFile" accept="image/*" hidden><div class="drop-icon" aria-hidden="true">▣</div><strong>拖拽图片到这里，或点击选择图片</strong><span>支持 PNG、JPG、WebP、GIF、SVG 等，图片只在本机读取</span><button class="btn btn-primary btn-sm" type="button" id="ibPick">选择图片</button></div>
        <div class="alert alert-error" id="ibError" hidden></div>
        <div class="ib-layout" id="ibLayout" hidden>
          <div class="result-box"><div class="result-head"><span class="result-title">图片预览</span><span class="hint" id="ibMeta"></span></div><div class="ib-preview"><img id="ibPreview" alt="上传图片预览"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">引用代码</span></div>
            <div class="opt-bar"><div class="seg" id="ibModes"><button class="is-active" type="button" data-ib="html">HTML &lt;img&gt;</button><button type="button" data-ib="css">CSS background</button><button type="button" data-ib="uri">纯 Data URL</button><button type="button" data-ib="raw">纯 Base64</button></div></div>
            <textarea class="textarea textarea-mono" id="ibOut" readonly style="min-height:170px" spellcheck="false"></textarea>
            <div class="panel-actions"><button class="btn btn-primary btn-sm" type="button" id="ibCopy">复制代码</button><button class="btn btn-ghost btn-sm" type="button" id="ibClear">更换图片</button></div>
          </div>
        </div>
        <div class="stat-tiles" id="ibStats"></div>
        <p class="hint">Data URL 适合小图标、简单插画与需要减少 HTTP 请求的少量图片；Base64 会让体积膨胀约 33%，大图建议仍使用独立文件并配合 CDN 缓存。SVG 若本身是文本，按原文件直接转 Base64 仍可正常显示，但无法享受 gzip 之外的压缩收益。</p>
      </div>`;
    const zone = $('#ibZone', root), fileInput = $('#ibFile', root), err = $('#ibError', root), layout = $('#ibLayout', root), preview = $('#ibPreview', root), meta = $('#ibMeta', root), out = $('#ibOut', root), stats = $('#ibStats', root);
    let dataUrl = '', raw = '', mime = '', name = '', size = 0, dimW = 0, dimH = 0, mode = 'html';
    function renderCode() {
      if (mode === 'html') out.value = `<img src="${dataUrl}" alt="${esc(name.replace(/"/g, ''))}"${dimW ? ` width="${dimW}" height="${dimH}"` : ''} loading="lazy">`;
      else if (mode === 'css') out.value = `.bg-image {\n  background-image: url("${dataUrl}");\n  background-size: cover;\n  background-position: center;\n}`;
      else if (mode === 'uri') out.value = dataUrl;
      else out.value = raw;
    }
    function process(file) {
      err.hidden = true;
      if (!file) return;
      if (!/^image\//.test(file.type) && !/\.(svg|png|jpe?g|gif|webp|avif|bmp|ico)$/i.test(file.name)) { err.textContent = '请选择图片文件（PNG、JPG、WebP、GIF、SVG 等）。'; err.hidden = false; return; }
      if (file.size > 15 * 1024 * 1024) { err.textContent = '图片超过 15MB，转换为 Data URL 后体积会过大，建议改用图片压缩或独立文件。'; err.hidden = false; return; }
      const reader = new FileReader();
      reader.onload = () => {
        dataUrl = String(reader.result || ''); raw = dataUrl.slice(dataUrl.indexOf(',') + 1); mime = file.type || (dataUrl.match(/^data:([^;]+)/) || [])[1] || 'image/png'; name = file.name; size = file.size;
        preview.src = dataUrl; preview.onload = () => { dimW = preview.naturalWidth; dimH = preview.naturalHeight; meta.textContent = `${file.name} · ${dimW} × ${dimH} · ${K.fmtBytes(file.size)}`; updateStats(); };
        meta.textContent = `${file.name} · ${K.fmtBytes(file.size)}`;
        layout.hidden = false; renderCode(); updateStats();
      };
      reader.onerror = () => { err.textContent = '读取文件失败，请重试。'; err.hidden = false; };
      reader.readAsDataURL(file);
    }
    function updateStats() {
      const b64Len = raw.length;
      const bytes = Math.round(b64Len * 0.75) - (raw.endsWith('==') ? 2 : raw.endsWith('=') ? 1 : 0);
      stats.innerHTML = K.statTiles([
        ['原始大小', K.fmtBytes(size), size.toLocaleString('en-US') + ' 字节'],
        ['Base64 大小', K.fmtBytes(b64Len), b64Len.toLocaleString('en-US') + ' 字符'],
        ['体积变化', '+' + (size ? ((b64Len - size) / size * 100).toFixed(1) : '0') + '%', '约为原始的 4/3'],
        ['图片尺寸', dimW ? dimW + ' × ' + dimH : '读取中…', mime || '—'],
      ], 0);
    }
    $('#ibPick', root).addEventListener('click', () => fileInput.click());
    zone.addEventListener('click', (e) => { if (e.target === zone || (e.target instanceof Element && e.target.closest('.drop-icon, strong, span'))) fileInput.click(); });
    fileInput.addEventListener('change', () => { if (fileInput.files && fileInput.files[0]) process(fileInput.files[0]); });
    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('is-drag'); }));
    ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('is-drag'); }));
    zone.addEventListener('drop', (e) => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) process(f); });
    $('#ibModes', root).addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-ib]') : null;
      if (!b) return;
      mode = b.dataset.ib; $$('[data-ib]', root).forEach((x) => x.classList.toggle('is-active', x === b)); renderCode();
    });
    $('#ibCopy', root).addEventListener('click', () => ctx.copy(out.value, out.value ? '代码已复制' : '还没有可复制的内容'));
    $('#ibClear', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    stats.innerHTML = K.statTiles([['状态', '等待选择图片', '仅本地读取'], ['输出格式', 'Data URL', 'data:image/…;base64'], ['体积变化', '约 +33%', 'Base64 编码膨胀'], ['支持格式', 'PNG / JPG / WebP / SVG', '单文件建议 ≤ 200KB']], 0);
  };

  /* ---------- 图片尺寸调整 ---------- */
  BT.imgresize = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="irZone"><input type="file" id="irFile" accept="image/*" hidden><div class="drop-icon" aria-hidden="true">⇱</div><strong>选择或拖入需要调整尺寸的图片</strong><span>支持 PNG、JPG、WebP；全部在浏览器本地用 Canvas 处理</span><button class="btn btn-primary btn-sm" type="button" id="irPick">选择图片</button></div>
        <div class="alert alert-error" id="irError" hidden></div>
        <div id="irWorkspace" hidden>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="irW">目标宽度（px）</label><input class="input input-sm input-mono" id="irW" type="number" min="1" max="10000" value="800"></div>
            <div class="field opt-field"><label class="field-label" for="irH">目标高度（px）</label><input class="input input-sm input-mono" id="irH" type="number" min="1" max="10000" value="600"></div>
            <label class="switch" for="irLock"><input type="checkbox" id="irLock" checked><span class="switch-track" aria-hidden="true"></span><span>锁定宽高比</span></label>
            <div class="field opt-field"><label class="field-label" for="irFmt">输出格式</label><select class="select select-sm" id="irFmt"><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></div>
            <div class="field opt-field"><label class="field-label" for="irQ">质量 <span id="irQVal">0.9</span></label><input id="irQ" type="range" min="0.1" max="1" step="0.05" value="0.9" style="width:120px"></div>
            <div class="field opt-field"><label class="field-label" for="irTarget">目标大小（KB） <span>可选 · 自动压质量</span></label><input class="input input-sm input-mono" id="irTarget" type="number" min="5" step="5" placeholder="如 200" style="width:110px"></div>
          </div>
          <div class="chip-row"><span class="micro-label">快捷宽度</span><button class="chip" type="button" data-ir-w="1920">1920</button><button class="chip" type="button" data-ir-w="1280">1280</button><button class="chip" type="button" data-ir-w="800">800</button><button class="chip" type="button" data-ir-w="400">400</button><button class="chip" type="button" data-ir-w="200">200</button><button class="chip" type="button" id="irResetSize">恢复原尺寸</button></div>
          <div class="grid-2">
            <div class="result-box"><div class="result-head"><span class="result-title">原图</span><span class="hint" id="irOrigMeta">—</span></div><div class="ir-preview"><img id="irOrigImg" alt="原图"></div></div>
            <div class="result-box"><div class="result-head"><span class="result-title">调整后</span><span class="hint" id="irNewMeta">—</span></div><div class="ir-preview"><img id="irNewImg" alt="调整后预览"></div></div>
          </div>
          <div class="stat-tiles" id="irStats"></div>
          <div class="panel-actions">
            <button class="btn btn-primary" type="button" id="irDownload">下载调整后的图片</button>
            <button class="btn btn-ghost btn-sm" type="button" id="irCopyData">复制 Data URL</button>
            <button class="btn btn-ghost btn-sm" type="button" id="irChange">更换图片</button>
          </div>
        </div>
        <div class="alert alert-info">图片通过 Canvas <code>drawImage</code> 缩放：缩小时使用高质量平滑插值，放大时不会凭空增加细节。导出 JPEG 时透明区域会填充白色背景；质量参数仅对 JPEG / WebP 生效。</div>
      </div>`;
    const fileInput = $('#irFile', root), zone = $('#irZone', root), err = $('#irError', root), ws = $('#irWorkspace', root), wEl = $('#irW', root), hEl = $('#irH', root), lockEl = $('#irLock', root), fmtEl = $('#irFmt', root), qEl = $('#irQ', root), targetEl = $('#irTarget', root), origImg = $('#irOrigImg', root), newImg = $('#irNewImg', root), origMeta = $('#irOrigMeta', root), newMeta = $('#irNewMeta', root), stats = $('#irStats', root);
    let image = null, origName = 'image', origSize = 0, origType = '', lastData = '', lastExt = 'png', origW = 0, origH = 0, busy = false;
    function pickFile() { fileInput.value = ''; fileInput.click(); }
    function loadFile(file) {
      err.hidden = true;
      if (!file) return;
      if (!/^image\//.test(file.type)) { err.textContent = '请选择图片文件。'; err.hidden = false; return; }
      if (file.size > 30 * 1024 * 1024) { err.textContent = '图片超过 30MB，浏览器处理可能很慢，请先压缩后再试。'; err.hidden = false; return; }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        image = img; origName = file.name.replace(/\.[^.]+$/, '') || 'image'; origSize = file.size; origType = file.type; origW = img.naturalWidth; origH = img.naturalHeight;
        origImg.src = url;
        origMeta.textContent = `${origW} × ${origH} · ${K.fmtBytes(file.size)} · ${file.type || 'image'}`;
        wEl.value = origW; hEl.value = origH;
        if (file.type === 'image/png') fmtEl.value = 'image/png';
        else if (file.type === 'image/webp') fmtEl.value = 'image/webp';
        else fmtEl.value = 'image/jpeg';
        ws.hidden = false;
        render();
      };
      img.onerror = () => { URL.revokeObjectURL(url); err.textContent = '图片加载失败，文件可能已损坏或格式不受浏览器支持。'; err.hidden = false; };
      img.src = url;
    }
    function render() {
      if (!image || busy) return;
      err.hidden = true;
      const w = Math.max(1, Math.min(10000, Math.round(Number(wEl.value) || origW)));
      const h = Math.max(1, Math.min(10000, Math.round(Number(hEl.value) || origH)));
      const fmt = fmtEl.value, q = Number(qEl.value);
      $('#irQVal', root).textContent = q.toFixed(2).replace(/0$/, '');
      qEl.disabled = fmt === 'image/png';
      busy = true;
      const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
      const c = canvas.getContext('2d');
      if (fmt === 'image/jpeg') { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); }
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      c.drawImage(image, 0, 0, w, h);
      let effQ = q;
      const targetKb = Number(targetEl.value) || 0;
      const byteLen = (d) => { const b = d.slice(d.indexOf(',') + 1); return Math.round(b.length * 0.75) - (b.endsWith('==') ? 2 : b.endsWith('=') ? 1 : 0); };
      if (fmt !== 'image/png' && targetKb > 0) {
        let best = '', tq = 0.95;
        while (tq >= 0.06) {
          const d = canvas.toDataURL(fmt, tq);
          if (byteLen(d) <= targetKb * 1024) { best = d; effQ = tq; break; }
          tq -= 0.04;
        }
        if (!best) { effQ = 0.06; best = canvas.toDataURL(fmt, 0.06); }
        lastData = best;
      } else {
        lastData = canvas.toDataURL(fmt, fmt === 'image/png' ? undefined : q);
      }
      lastExt = fmt === 'image/png' ? 'png' : fmt === 'image/webp' ? 'webp' : 'jpg';
      const outBytes = byteLen(lastData);
      newImg.src = lastData;
      newMeta.textContent = `${w} × ${h} · 约 ${K.fmtBytes(outBytes)} · ${fmt.split('/')[1].toUpperCase()}${fmt !== 'image/png' && targetKb > 0 ? ' · 自动质量 ' + effQ.toFixed(2) : ''}`;
      const areaChange = (w * h / (origW * origH) - 1) * 100;
      stats.innerHTML = K.statTiles([
        ['原图尺寸', origW + ' × ' + origH, K.fmtBytes(origSize)],
        ['新尺寸', w + ' × ' + h, '面积 ' + (areaChange >= 0 ? '+' : '') + areaChange.toFixed(1) + '%'],
        ['预估文件大小', K.fmtBytes(outBytes), '较原图 ' + (outBytes <= origSize ? '−' : '+') + Math.abs((outBytes - origSize) / Math.max(1, origSize) * 100).toFixed(1) + '%'],
        ['输出格式', fmt.split('/')[1].toUpperCase(), fmt === 'image/png' ? '无损 · 保留透明' : (targetKb > 0 ? '目标 ' + targetKb + ' KB · 质量 ' + effQ.toFixed(2) : '有损 · 质量 ' + q.toFixed(2))],
      ], 0);
      busy = false;
    }
    function setDim(which, val, trigger) {
      if (!image) return;
      let w = Math.max(1, Number(wEl.value) || origW), h = Math.max(1, Number(hEl.value) || origH);
      if (lockEl.checked) {
        if (which === 'w') h = Math.max(1, Math.round(val * origH / origW));
        else w = Math.max(1, Math.round(val * origW / origH));
      }
      if (which === 'w') wEl.value = w;
      if (which === 'h') hEl.value = h;
      if (lockEl.checked) { wEl.value = w; hEl.value = h; }
      if (trigger !== 'w') wEl.dispatchEvent(new Event('input', { bubbles: true }));
      render();
    }
    // Override input listeners to respect lock; use direct debounce wrappers
    let timer = 0;
    wEl.addEventListener('input', () => { if (!image) return; window.clearTimeout(timer); timer = window.setTimeout(() => { let w = Math.max(1, Math.min(10000, Math.round(Number(wEl.value) || origW))); if (lockEl.checked) { hEl.value = Math.max(1, Math.round(w * origH / origW)); } render(); let w2 = null; void w2; }, 160); });
    hEl.addEventListener('input', () => { if (!image) return; window.clearTimeout(timer); timer = window.setTimeout(() => { let h = Math.max(1, Math.min(10000, Math.round(Number(hEl.value) || origH))); if (lockEl.checked) { wEl.value = Math.max(1, Math.round(h * origW / origH)); } render(); }, 160); });
    [fmtEl].forEach((x) => x.addEventListener('change', render));
    qEl.addEventListener('input', K.debounce(render, 140));
    targetEl.addEventListener('input', K.debounce(render, 180));
    lockEl.addEventListener('change', () => { if (lockEl.checked && image) { const h = Math.max(1, Math.round(Number(wEl.value) * origH / origW)); hEl.value = h; render(); } });
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-ir-w]') : null;
      if (b && image) { wEl.value = b.dataset.irW; hEl.value = lockEl.checked ? Math.max(1, Math.round(Number(b.dataset.irW) * origH / origW)) : hEl.value; render(); }
    });
    $('#irPick', root).addEventListener('click', pickFile);
    $('#irChange', root).addEventListener('click', pickFile);
    zone.addEventListener('click', (e) => { if (e.target === zone || (e.target instanceof Element && e.target.closest('.drop-icon, strong, span'))) pickFile(); });
    fileInput.addEventListener('change', () => { if (fileInput.files && fileInput.files[0]) loadFile(fileInput.files[0]); });
    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('is-drag'); }));
    ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('is-drag'); }));
    zone.addEventListener('drop', (e) => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) loadFile(f); });
    $('#irResetSize', root).addEventListener('click', () => { if (!image) return; wEl.value = origW; hEl.value = origH; render(); });
    $('#irDownload', root).addEventListener('click', () => {
      if (!lastData) { ctx.toast('请先选择图片'); return; }
      const a = document.createElement('a'); a.href = lastData; a.download = `${origName}-${wEl.value}x${hEl.value}.${lastExt}`; document.body.appendChild(a); a.click(); a.remove();
      ctx.toast('图片已开始下载');
    });
    $('#irCopyData', root).addEventListener('click', () => ctx.copy(lastData || '', lastData ? 'Data URL 已复制' : '请先选择图片'));
  };

  /* ---------- Favicon 生成器 ---------- */
  BT.favicon = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="fvText">图标文字 / Emoji <span>建议 1–2 个字符</span></label><input class="input input-lg" id="fvText" type="text" value="B" maxlength="4"></div>
          <div class="field field-narrow"><label class="field-label" for="fvBg">背景色</label><input class="color-picker" id="fvBg" type="color" value="#111111" aria-label="背景色"></div>
          <div class="field field-narrow"><label class="field-label" for="fvFg">文字色</label><input class="color-picker" id="fvFg" type="color" value="#d4ff33" aria-label="文字色"></div>
          <div class="field"><label class="field-label" for="fvFont">字体</label><select class="select" id="fvFont"><option value="mono">JetBrains Mono</option><option value="grotesk" selected>Space Grotesk</option><option value="pixel">Silkscreen（像素）</option><option value="sans">系统无衬线</option></select></div>
          <div class="field field-narrow"><label class="field-label" for="fvRadius">圆角 <span id="fvRadiusVal">24%</span></label><input id="fvRadius" type="range" min="0" max="50" step="1" value="24" style="width:130px"></div>
        </div>
        <div class="chip-row"><span class="micro-label">快捷样式</span><button class="chip" type="button" data-fv="B,#111111,#D4FF33,24">品牌黄绿</button><button class="chip" type="button" data-fv="盒,#D4FF33,#111111,24">荧光底黑字</button><button class="chip" type="button" data-fv="⚡,#111111,#D4FF33,50">闪电圆形</button><button class="chip" type="button" data-fv="WZ,#1A1A1A,#FFFFFF,16">WZ 字母</button><button class="chip" type="button" data-fv="›_ ,#D4FF33,#111111,0">终端方块</button></div>
        <div class="fv-layout">
          <div class="fv-main"><canvas id="fvMain" width="180" height="180"></canvas><span class="hint">180 × 180 · apple-touch-icon 预览</span></div>
          <div class="fv-grid" id="fvGrid"></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="fvDownloadAll">依次下载全部尺寸（6 个）</button>
          <button class="btn btn-ghost btn-sm" type="button" id="fvCopyHead">复制 &lt;head&gt; 代码</button>
          <button class="btn btn-ghost btn-sm" type="button" id="fvCopySvg">复制 SVG 代码</button>
        </div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">推荐 &lt;head&gt; 引入</span></div><pre class="result-pre" id="fvHead"></pre></div>
          <div class="result-box"><div class="result-head"><span class="result-title">使用说明</span></div>
            <ul class="plain-list">
              <li>16 / 32 用于浏览器标签页，48 用于 Windows 快捷方式，180 为 iOS 主屏图标，192 / 512 用于 PWA manifest。</li>
              <li>浏览器会把小尺寸图标缩得很小，建议文字尽量大而粗；1 个字符比 2 个字符清晰得多。</li>
              <li>SVG Favicon 可无限缩放、体积极小，现代浏览器均支持；可以把 SVG 内容保存为 favicon.svg 放在站点根目录。</li>
              <li>下载 PNG 后重命名为 favicon-32x32.png、apple-touch-icon.png 等，并放到网站根目录。</li>
            </ul>
          </div>
        </div>
      </div>`;
    const textEl = $('#fvText', root), bgEl = $('#fvBg', root), fgEl = $('#fvFg', root), fontEl = $('#fvFont', root), radiusEl = $('#fvRadius', root), main = $('#fvMain', root), grid = $('#fvGrid', root), headEl = $('#fvHead', root);
    const SIZES = [16, 32, 48, 180, 192, 512];
    const FONTS = { mono: '700 %SPX% "JetBrains Mono", ui-monospace, monospace', grotesk: '700 %SPX% "Space Grotesk", system-ui, sans-serif', pixel: '700 %SPX% "Silkscreen", "JetBrains Mono", monospace', sans: '800 %SPX% system-ui, -apple-system, "Segoe UI", sans-serif' };
    let svgCode = '', dataUrls = {};
    function drawTo(canvas, size) {
      const c = canvas.getContext('2d');
      c.clearRect(0, 0, size, size);
      const r = size * (Number(radiusEl.value) / 100);
      const bg = bgEl.value, fg = fgEl.value;
      c.fillStyle = bg;
      if (r > 0) {
        c.beginPath();
        const rr = Math.min(r, size / 2);
        c.moveTo(rr, 0); c.lineTo(size - rr, 0); c.quadraticCurveTo(size, 0, size, rr); c.lineTo(size, size - rr); c.quadraticCurveTo(size, size, size - rr, size); c.lineTo(rr, size); c.quadraticCurveTo(0, size, 0, size - rr); c.lineTo(0, rr); c.quadraticCurveTo(0, 0, rr, 0); c.closePath(); c.fill();
      } else c.fillRect(0, 0, size, size);
      let text = textEl.value.trim() || 'B';
      // scale font to fit
      let fs = size * (Array.from(text).length > 1 ? 0.46 : 0.58);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fg;
      const fontTpl = FONTS[fontEl.value] || FONTS.grotesk;
      c.font = fontTpl.replace('%SPX%', fs.toFixed(1));
      let mw = c.measureText(text).width;
      if (mw > size * 0.82) { fs *= (size * 0.82) / mw; c.font = fontTpl.replace('%SPX%', fs.toFixed(1)); }
      const yOff = fontEl.value === 'pixel' ? size * 0.02 : size * 0.03;
      c.fillText(text, size / 2, size / 2 + yOff);
    }
    function run() {
      $('#fvRadiusVal', root).textContent = radiusEl.value + '%';
      drawTo(main, 180);
      dataUrls = {};
      grid.innerHTML = SIZES.map((s) => {
        const cv = document.createElement('canvas'); cv.width = s; cv.height = s; drawTo(cv, s);
        dataUrls[s] = cv.toDataURL('image/png');
        return `<div class="fv-item"><div class="fv-canvas-wrap"><canvas width="${s}" height="${s}" data-fv-size="${s}" style="width:${Math.min(72, Math.max(16, s))}px;height:${Math.min(72, Math.max(16, s))}px"></canvas></div><strong>${s} × ${s}</strong><span class="hint">${K.fmtBytes(Math.round(dataUrls[s].length * 0.75))}</span><button class="btn btn-xs btn-ghost" type="button" data-fv-dl="${s}">下载 PNG</button></div>`;
      }).join('');
      $$('canvas[data-fv-size]', root).forEach((cv) => { const s = Number(cv.dataset.fvSize); drawTo(cv, s); });
      headEl.textContent = `<link rel="icon" type="image/svg+xml" href="/favicon.svg">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">\n<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">`;
      const bg = bgEl.value.toUpperCase(), fg = fgEl.value.toUpperCase();
      const text = textEl.value.trim() || 'B';
      svgCode = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">\n  <rect width="64" height="64" rx="${(64 * Number(radiusEl.value) / 100).toFixed(1)}" fill="${bg}"/>\n  <text x="32" y="${fontEl.value === 'pixel' ? 43 : 44}" text-anchor="middle" font-family="${fontEl.value === 'mono' ? 'JetBrains Mono, monospace' : fontEl.value === 'pixel' ? 'Silkscreen, monospace' : 'Space Grotesk, system-ui, sans-serif'}" font-weight="700" font-size="${Array.from(text).length > 1 ? 30 : 38}" fill="${fg}">${esc(text)}</text>\n</svg>`;
    }
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-fv]') : null;
      if (chip) {
        const [t, bg, fg, rad] = chip.dataset.fv.split(',');
        textEl.value = t; bgEl.value = bg; fgEl.value = fg; radiusEl.value = rad; run(); return;
      }
      const dl = e.target instanceof Element ? e.target.closest('[data-fv-dl]') : null;
      if (dl) {
        const s = dl.dataset.fvDl;
        const a = document.createElement('a'); a.href = dataUrls[s]; a.download = s === '180' ? 'apple-touch-icon.png' : `favicon-${s}x${s}.png`; document.body.appendChild(a); a.click(); a.remove();
        ctx.toast(s + '×' + s + ' 图标已下载');
      }
    });
    [textEl].forEach((x) => x.addEventListener('input', K.debounce(run, 100)));
    [bgEl, fgEl, fontEl, radiusEl].forEach((x) => x.addEventListener('input', K.debounce(run, 80)));
    $('#fvDownloadAll', root).addEventListener('click', () => {
      SIZES.forEach((s, i) => setTimeout(() => {
        const a = document.createElement('a'); a.href = dataUrls[s]; a.download = s === '180' ? 'apple-touch-icon.png' : `favicon-${s}x${s}.png`; document.body.appendChild(a); a.click(); a.remove();
      }, i * 220));
      ctx.toast('将依次下载 ' + SIZES.length + ' 个 PNG，如浏览器拦截多文件下载请允许');
    });
    $('#fvCopyHead', root).addEventListener('click', () => ctx.copy(headEl.textContent, '<head> 代码已复制'));
    $('#fvCopySvg', root).addEventListener('click', () => ctx.copy(svgCode, 'SVG 代码已复制'));
    run();
  };

  /* ---------- CSS 阴影生成器 ---------- */
  BT.shadow = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="chip-row"><span class="micro-label">预设</span><button class="chip" type="button" data-sh="flat">扁平描边</button><button class="chip" type="button" data-sh="card">悬浮卡片</button><button class="chip" type="button" data-sh="pixel">像素硬阴影</button><button class="chip" type="button" data-sh="focus">聚焦光环</button><button class="chip" type="button" data-sh="inset">内阴影</button><button class="chip" type="button" data-sh="glow">荧光发光</button></div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="shX">水平偏移 X（px）</label><input class="input input-mono" id="shX" type="number" min="-100" max="100" value="6"></div>
          <div class="field grow"><label class="field-label" for="shY">垂直偏移 Y（px）</label><input class="input input-mono" id="shY" type="number" min="-100" max="100" value="6"></div>
          <div class="field grow"><label class="field-label" for="shBlur">模糊半径（px）</label><input class="input input-mono" id="shBlur" type="number" min="0" max="200" value="0"></div>
          <div class="field grow"><label class="field-label" for="shSpread">扩散半径（px）</label><input class="input input-mono" id="shSpread" type="number" min="-100" max="100" value="0"></div>
        </div>
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="shColor">阴影颜色 <span>含透明度</span></label><input class="input input-mono" id="shColor" type="text" value="#111111" spellcheck="false"></div>
          <div class="field grow"><label class="field-label" for="shAlpha">不透明度 <span id="shAlphaVal">100%</span></label><input id="shAlpha" type="range" min="0" max="1" step="0.01" value="1"></div>
          <label class="switch" for="shInset"><input type="checkbox" id="shInset"><span class="switch-track" aria-hidden="true"></span><span>内阴影 inset</span></label>
          <label class="switch" for="shMulti"><input type="checkbox" id="shMulti"><span class="switch-track" aria-hidden="true"></span><span>叠加第二层柔和阴影</span></label>
        </div>
        <div class="grid-2">
          <div class="shadow-stage"><div class="shadow-preview" id="shPreview"><span>BOX</span><small>预览卡片</small></div></div>
          <div>
            <div class="result-box"><div class="result-head"><span class="result-title">CSS 代码</span><button class="btn btn-xs btn-primary" type="button" id="shCopy">复制 CSS</button></div><pre class="result-pre" id="shCode"></pre></div>
            <div class="result-box" style="margin-top:12px"><div class="result-head"><span class="result-title">Tailwind 任意值写法</span><button class="btn btn-xs btn-ghost" type="button" id="shCopyTw">复制</button></div><pre class="result-pre" id="shTw"></pre></div>
          </div>
        </div>
        <div class="alert alert-info">cfi.ccwu.cc 自身页面坚持「无渐变、无厚重阴影、1px 极细边框」；这个生成器适合你在其他项目里需要阴影时使用。若追求极简，推荐「扁平描边」：<code>0 0 0 1px #111111</code>，比模糊阴影更干净。</div>
      </div>`;
    const xEl = $('#shX', root), yEl = $('#shY', root), blurEl = $('#shBlur', root), spEl = $('#shSpread', root), colEl = $('#shColor', root), alphaEl = $('#shAlpha', root), insetEl = $('#shInset', root), multiEl = $('#shMulti', root), preview = $('#shPreview', root), codeEl = $('#shCode', root), twEl = $('#shTw', root);
    const clampN = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));
    let css = '';
    function run() {
      const x = Math.round(clampN(xEl.value, -100, 100)), y = Math.round(clampN(yEl.value, -100, 100)), blur = Math.round(clampN(blurEl.value, 0, 200)), spread = Math.round(clampN(spEl.value, -100, 100));
      const alpha = clampN(alphaEl.value, 0, 1);
      $('#shAlphaVal', root).textContent = Math.round(alpha * 100) + '%';
      let c = parseColor(colEl.value) || { r: 17, g: 17, b: 17 };
      const rgba = `rgba(${c.r}, ${c.g}, ${c.b}, ${Number(alpha.toFixed(2))})`;
      const layer1 = `${insetEl.checked ? 'inset ' : ''}${x}px ${y}px ${blur}px ${spread}px ${rgba}`;
      const layers = [layer1];
      if (multiEl.checked) layers.push(`${insetEl.checked ? 'inset ' : ''}${Math.round(x * 0.5)}px ${Math.round(y + 10)}px ${Math.round(blur + 30)}px ${Math.round(spread - 6)}px rgba(${c.r}, ${c.g}, ${c.b}, ${Number((alpha * 0.35).toFixed(2))})`);
      css = `box-shadow: ${layers.join(', ')};`;
      preview.style.boxShadow = layers.join(', ');
      codeEl.textContent = `.box {\n  background: #F4F5F3;\n  border-radius: 16px;\n  ${css}\n}\n\n/* 仅阴影值 */\n${layers.join(', ')}`;
      const twLayers = layers.map((l) => '[' + l.replace(/\s+/g, '_') + ']').join(',');
      twEl.textContent = `shadow-${twLayers}`;
    }
    const PRESETS = {
      flat: [0, 0, 0, 1, '#111111', 1, false, false],
      card: [0, 12, 28, -10, '#111111', 0.18, false, false],
      pixel: [6, 6, 0, 0, '#111111', 1, false, false],
      focus: [0, 0, 0, 4, '#D4FF33', 1, false, false],
      inset: [0, 4, 12, 0, '#111111', 0.2, true, false],
      glow: [0, 0, 24, 4, '#D4FF33', 0.85, false, false],
    };
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-sh]') : null;
      if (!chip) return;
      const p = PRESETS[chip.dataset.sh];
      xEl.value = p[0]; yEl.value = p[1]; blurEl.value = p[2]; spEl.value = p[3]; colEl.value = p[4]; alphaEl.value = p[5]; insetEl.checked = p[6]; multiEl.checked = p[7]; run();
    });
    [xEl, yEl, blurEl, spEl, colEl, alphaEl].forEach((x) => x.addEventListener('input', K.debounce(run, 80)));
    [insetEl, multiEl].forEach((x) => x.addEventListener('change', run));
    $('#shCopy', root).addEventListener('click', () => ctx.copy(codeEl.textContent, 'CSS 代码已复制'));
    $('#shCopyTw', root).addEventListener('click', () => ctx.copy(twEl.textContent, 'Tailwind 写法已复制'));
    run();
  };

  /* ---------- 字体搭配工具 ---------- */
  BT.fontpair = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow"><label class="field-label" for="fpHeading">标题字体</label><select class="select" id="fpHeading"><option value="grotesk" selected>Space Grotesk（站内自托管）</option><option value="inter">Inter / 系统无衬线</option><option value="pixel">Silkscreen（8-bit 像素）</option><option value="mono">JetBrains Mono（等宽）</option><option value="serif">系统衬线 Georgia / Songti</option></select></div>
          <div class="field grow"><label class="field-label" for="fpBody">正文字体</label><select class="select" id="fpBody"><option value="inter" selected>Inter / 系统无衬线</option><option value="grotesk">Space Grotesk（站内自托管）</option><option value="mono">JetBrains Mono（等宽）</option><option value="serif">系统衬线 Georgia / Songti</option></select></div>
          <div class="field field-narrow"><label class="field-label" for="fpScale">字号比例</label><select class="select" id="fpScale"><option value="1.2">1.200 小调</option><option value="1.25" selected>1.250 大三度</option><option value="1.333">1.333 纯四度</option><option value="1.414">1.414 增四度</option><option value="1.618">1.618 黄金比</option></select></div>
          <div class="field field-narrow"><label class="field-label" for="fpBase">基准字号（px）</label><input class="input input-mono" id="fpBase" type="number" min="12" max="24" value="16"></div>
        </div>
        <div class="field"><label class="field-label" for="fpText">预览文案</label><input class="input" id="fpText" type="text" value="打开百宝箱，顺手解决小麻烦。Open the box, get the tools."></div>
        <div class="font-specimen" id="fpSpecimen">
          <div class="fp-row"><span class="fp-tag">H1 · <em id="fpS1">—</em></span><div class="fp-h1" id="fpH1">打开百宝箱</div></div>
          <div class="fp-row"><span class="fp-tag">H2 · <em id="fpS2">—</em></span><div class="fp-h2" id="fpH2">14 只小盒子，332 件工具</div></div>
          <div class="fp-row"><span class="fp-tag">H3 · <em id="fpS3">—</em></span><div class="fp-h3" id="fpH3">轻量、免登录、即开即用</div></div>
          <div class="fp-row"><span class="fp-tag">Body · <em id="fpS4">—</em></span><div class="fp-body" id="fpBody2"></div></div>
          <div class="fp-row"><span class="fp-tag">Small</span><div class="fp-small" id="fpSmall"></div></div>
          <div class="fp-row"><span class="fp-tag">Code</span><div class="fp-code">const box = { name: "cfi.ccwu.cc", tools: 332 };</div></div>
        </div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">CSS 变量与字号阶梯</span><button class="btn btn-xs btn-primary" type="button" id="fpCopy">复制 CSS</button></div><pre class="result-pre" id="fpCss"></pre></div>
          <div class="result-box"><div class="result-head"><span class="result-title">搭配建议</span></div><div class="plain-list" id="fpTips"></div></div>
        </div>
        <p class="hint">字体均来自本页已加载的自托管字体或系统字体，因此预览效果与最终页面一致。中文会回退到系统中文字体（PingFang SC / Microsoft YaHei / Noto Sans CJK）；做正式项目时建议将中文 Web 字体做子集化并自托管，避免依赖第三方 CDN。</p>
      </div>`;
    const hEl = $('#fpHeading', root), bEl = $('#fpBody', root), scaleEl = $('#fpScale', root), baseEl = $('#fpBase', root), textEl = $('#fpText', root), cssEl = $('#fpCss', root), tipsEl = $('#fpTips', root);
    const F = {
      grotesk: { name: 'Space Grotesk', stack: '"Space Grotesk", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif', note: '几何感现代无衬线，适合标题与品牌数字；与中性正文搭配最清爽。' },
      inter: { name: 'Inter', stack: 'Inter, "PingFang SC", "Microsoft YaHei", system-ui, -apple-system, "Segoe UI", sans-serif', note: '高可读性 UI 字体，字形中性，适合长正文、表单与后台界面。' },
      pixel: { name: 'Silkscreen', stack: 'Silkscreen, "Press Start 2P", monospace', note: '8-bit 点阵字体，只适合短标题、标签与 Logo 点缀，不要用于长段正文。' },
      mono: { name: 'JetBrains Mono', stack: '"JetBrains Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace', note: '等宽字体适合代码、编号与数据；标题用等宽可营造极客感。' },
      serif: { name: 'System Serif', stack: 'Georgia, "Times New Roman", "Songti SC", "SimSun", serif', note: '衬线字体适合长文阅读与编辑类内容，与无衬线正文形成对比。' },
    };
    let css = '';
    function run() {
      const h = F[hEl.value], b = F[bEl.value], ratio = Number(scaleEl.value), base = Math.max(12, Math.min(24, Number(baseEl.value) || 16));
      const sizes = { h1: base * ratio * ratio * ratio, h2: base * ratio * ratio, h3: base * ratio, body: base, small: base * 0.875 };
      const fix = (n) => Number(n.toFixed(1));
      const text = textEl.value || '打开百宝箱';
      $('#fpSpecimen', root).style.setProperty('--fp-heading', h.stack);
      $('#fpSpecimen', root).style.setProperty('--fp-body', b.stack);
      $('#fpH1', root).textContent = text; $('#fpH1', root).style.fontFamily = h.stack; $('#fpH1', root).style.fontSize = Math.min(56, fix(sizes.h1)) + 'px';
      $('#fpH2', root).style.fontFamily = h.stack; $('#fpH2', root).style.fontSize = fix(sizes.h2) + 'px';
      $('#fpH3', root).style.fontFamily = h.stack; $('#fpH3', root).style.fontSize = fix(sizes.h3) + 'px';
      $('#fpBody2', root).textContent = '打开百宝箱，顺手解决小麻烦。cfi.ccwu.cc 是一个轻量、免登录、即开即用的在线工具集合，包含网络、开发、文本、计算、安全等 332 件小工具。The quick brown fox jumps over the lazy dog. 0123456789';
      $('#fpBody2', root).style.fontFamily = b.stack; $('#fpBody2', root).style.fontSize = fix(sizes.body) + 'px';
      $('#fpSmall', root).textContent = '辅助说明文字：本地处理 · 无需登录 · 打开即用'; $('#fpSmall', root).style.fontFamily = b.stack; $('#fpSmall', root).style.fontSize = fix(sizes.small) + 'px';
      $('#fpS1', root).textContent = fix(sizes.h1) + 'px'; $('#fpS2', root).textContent = fix(sizes.h2) + 'px'; $('#fpS3', root).textContent = fix(sizes.h3) + 'px'; $('#fpS4', root).textContent = fix(sizes.body) + 'px';
      css = `:root {\n  --font-heading: ${h.stack};\n  --font-body: ${b.stack};\n  --text-h1: ${fix(sizes.h1)}px;\n  --text-h2: ${fix(sizes.h2)}px;\n  --text-h3: ${fix(sizes.h3)}px;\n  --text-body: ${fix(sizes.body)}px;\n  --text-small: ${fix(sizes.small)}px;\n  --leading-tight: 1.05;\n  --leading-body: 1.7;\n}\n\nh1, h2, h3 {\n  font-family: var(--font-heading);\n  line-height: var(--leading-tight);\n  letter-spacing: -0.03em;\n}\nh1 { font-size: var(--text-h1); }\nh2 { font-size: var(--text-h2); }\nh3 { font-size: var(--text-h3); }\nbody {\n  font-family: var(--font-body);\n  font-size: var(--text-body);\n  line-height: var(--leading-body);\n}`;
      cssEl.textContent = css;
      const tips = [];
      tips.push(`<strong>${h.name} + ${b.name}</strong>：${h.note}`);
      if (h.name === b.name) tips.push('<strong>同字体搭配：</strong>统一感强，但需要通过字重（700/500/400）与字号拉开层级；标题用 700，正文用 400，辅助文字用 500 并降低对比度。');
      else tips.push('<strong>对比原则：</strong>标题与正文字体在「骨架（几何 / 人文 / 等宽 / 衬线）」上要有明显差异，但保持相近的 x-height，看起来才协调。');
      if (h.name === 'Silkscreen') tips.push('<strong>像素字体提醒：</strong>Silkscreen 只适合短标题和标签，正文请务必使用无衬线字体，并保持足够行距（1.7 以上）。');
      if (b.name === 'JetBrains Mono') tips.push('<strong>等宽正文提醒：</strong>等宽字体行宽较宽，中文长文会增加阅读负担，建议只用在代码、编号与短文本中。');
      tips.push(`<strong>字号阶梯：</strong>当前比例 ${ratio}，以 ${base}px 为正文基准，H1 约 ${fix(sizes.h1)}px、H2 ${fix(sizes.h2)}px、H3 ${fix(sizes.h3)}px；移动端可将 H1 下调一档（如 clamp(${fix(sizes.h2)}px, 7vw, ${fix(sizes.h1)}px)）。`);
      tips.push('<strong>排版细节：</strong>标题行高 1.0–1.1、字距略收紧（-0.02em 到 -0.05em）；正文行高 1.6–1.8、每行 35–45 个汉字为宜；中英文混排时给拉丁文字加 0.02em 左右间距更耐看。');
      tipsEl.innerHTML = tips.map((t) => `<div class="unit-line"><span style="display:block">${t}</span></div>`).join('');
    }
    [hEl, bEl, scaleEl].forEach((x) => x.addEventListener('change', run));
    [baseEl, textEl].forEach((x) => x.addEventListener('input', K.debounce(run, 100)));
    $('#fpCopy', root).addEventListener('click', () => ctx.copy(css, 'CSS 已复制'));
    run();
  };
})();
/* ==========================================================================
   cfi.ccwu.cc — v2.1 Design Box additions (radius, cssfilter, pattern, clamp)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  /* ---------- Border radius generator ---------- */
  BT.radius = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <label class="switch" for="rdlLink"><input type="checkbox" id="rdlLink" checked><span class="switch-track" aria-hidden="true"></span><span>四角联动</span></label>
          <div class="field opt-field"><label class="field-label" for="rdlUnit">单位</label><select class="select select-sm" id="rdlUnit"><option value="px" selected>px</option><option value="rem">rem</option><option value="%">%</option></select></div>
        </div>
        <div class="form-row radius-grid">
          <div class="field"><label class="field-label" for="rdlTl">左上 / 上左</label><input class="input input-mono" id="rdlTl" type="number" min="0" value="24"></div>
          <div class="field"><label class="field-label" for="rdlTr">右上 / 上右</label><input class="input input-mono" id="rdlTr" type="number" min="0" value="24"></div>
          <div class="field"><label class="field-label" for="rdlBr">右下 / 下右</label><input class="input input-mono" id="rdlBr" type="number" min="0" value="24"></div>
          <div class="field"><label class="field-label" for="rdlBl">左下 / 下左</label><input class="input input-mono" id="rdlBl" type="number" min="0" value="24"></div>
        </div>
        <div class="chip-row"><span class="micro-label">常用预设</span><button class="chip" type="button" data-rdl="0,0,0,0,px">直角 0</button><button class="chip" type="button" data-rdl="8,8,8,8,px">小圆角 8</button><button class="chip" type="button" data-rdl="16,16,16,16,px">卡片 16</button><button class="chip" type="button" data-rdl="24,24,24,24,px">大圆角 24</button><button class="chip" type="button" data-rdl="999,999,999,999,px">胶囊 999</button><button class="chip" type="button" data-rdl="50,50,50,50,%">正圆 50%</button><button class="chip" type="button" data-rdl="32,8,32,8,px">叶片 32·8</button></div>
        <div class="alert alert-error" id="rdlError" hidden></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">实时预览</span><span class="hint" id="rdlHint">拖动数值观察四角变化</span></div>
            <div class="placeholder-stage radius-stage"><div class="radius-preview" id="rdlPreview"><span>BOX</span></div></div>
          </div>
          <div class="result-box"><div class="result-head"><span class="result-title">CSS 代码</span><button class="btn btn-ghost btn-xs" type="button" id="rdlCopy">复制 CSS</button></div>
            <pre class="result-pre" id="rdlOut">—</pre>
            <div class="stat-tiles" id="rdlStats"></div>
          </div>
        </div>
        <div class="result-box"><div class="result-head"><span class="result-title">border-radius 速查</span></div>
          <ul class="plain-list">
            <li>单值 <code>border-radius: 16px</code> 表示四角相同；双值 <code>16px 8px</code> 是「左上右下 / 右上左下」。</li>
            <li>三值 <code>16px 8px 24px</code> 依次是左上、右上左下、右下；四值从左上角开始顺时针排列。</li>
            <li>使用 <code>%</code> 时，水平和垂直半径都按元素尺寸的百分比计算；<code>50%</code> 在正方形上得到正圆，在矩形上得到椭圆。</li>
            <li>用斜杠可以分别设置水平半径与垂直半径，例如 <code>border-radius: 50% / 30%</code>，形成椭圆角。</li>
          </ul>
        </div>
      </div>`;
    const linkEl = $('#rdlLink', root), unitEl = $('#rdlUnit', root), err = $('#rdlError', root), preview = $('#rdlPreview', root), outEl = $('#rdlOut', root), statsEl = $('#rdlStats', root), hintEl = $('#rdlHint', root);
    const corners = ['rdlTl', 'rdlTr', 'rdlBr', 'rdlBl'].map((id) => $('#' + id, root));
    let cssText = '';
    function render(syncFrom) {
      err.hidden = true;
      const unit = unitEl.value;
      const vals = corners.map((el) => {
        let v = K.num(el.value, NaN);
        if (!Number.isFinite(v)) v = 0;
        v = Math.max(0, v);
        if (unit === '%' && v > 100) v = 100;
        if (unit !== '%') v = Math.min(v, 2000);
        return v;
      });
      if (linkEl.checked && syncFrom != null) corners.forEach((el) => { if (el !== corners[syncFrom]) el.value = String(vals[syncFrom]); });
      const v = corners.map((el) => Math.max(0, K.num(el.value, 0) || 0));
      if (unit === '%') v.forEach((n, i) => { if (n > 100) v[i] = 100; });
      const valStr = v.map((n) => n + unit).join(' ');
      const allSame = v.every((n) => n === v[0]);
      const cssVal = allSame ? v[0] + unit : valStr;
      cssText = `.box {\n  border-radius: ${cssVal};\n}`;
      outEl.textContent = cssText;
      preview.style.borderRadius = valStr;
      hintEl.textContent = allSame ? `四角一致：${v[0]}${unit}` : '四角分别设置';
      const maxV = Math.max(...v), minV = Math.min(...v);
      statsEl.innerHTML = K.statTiles([
        ['简写值', cssVal, allSame ? '可进一步简写为单值' : '顺时针：左上 右上 右下 左下'],
        ['最大 / 最小', maxV + unit + ' / ' + minV + unit, '差值 ' + (maxV - minV) + unit],
        ['形态', allSame && unit === 'px' && v[0] >= 999 ? '胶囊 / 药丸' : unit === '%' && v.every((n) => n === 50) ? '正圆 / 椭圆' : '圆角矩形', '按当前数值判断'],
        ['单位', unit, unit === 'rem' ? '相对根字号（默认 16px）' : unit === '%' ? '相对元素宽高' : '绝对像素'],
      ], 0);
      if (unit === 'rem') { const hint = document.createElement('span'); }
      if (v.some((n) => n > 500 && unit === 'px') && !(allSame && v[0] >= 999)) { err.textContent = '单角超过 500px 时浏览器会把半径限制在元素尺寸的一半，实际效果可能小于设置值。'; err.hidden = false; }
    }
    corners.forEach((el, i) => el.addEventListener('input', () => render(i)));
    linkEl.addEventListener('change', () => { if (linkEl.checked) render(0); });
    unitEl.addEventListener('change', () => { if (unitEl.value === '%') corners.forEach((el) => { if (K.num(el.value, 0) > 100) el.value = '50'; }); render(); });
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-rdl]') : null;
      if (!b) return;
      const [a, b2, c, d, u] = b.dataset.rdl.split(',');
      unitEl.value = u; corners[0].value = a; corners[1].value = b2; corners[2].value = c; corners[3].value = d;
      linkEl.checked = a === b2 && b2 === c && c === d;
      render();
    });
    $('#rdlCopy', root).addEventListener('click', () => ctx.copy(cssText, 'CSS 代码已复制'));
    render();
  };

  /* ---------- CSS filter generator ---------- */
  BT.cssfilter = function (root, ctx) {
    const FILTERS = [
      ['brightness', '亮度 brightness', 100, 0, 200, 1, '%'],
      ['contrast', '对比度 contrast', 100, 0, 200, 1, '%'],
      ['saturate', '饱和度 saturate', 100, 0, 300, 1, '%'],
      ['blur', '模糊 blur', 0, 0, 12, 0.1, 'px'],
      ['grayscale', '灰度 grayscale', 0, 0, 100, 1, '%'],
      ['sepia', '怀旧 sepia', 0, 0, 100, 1, '%'],
      ['hue-rotate', '色相旋转 hue-rotate', 0, 0, 360, 1, 'deg'],
      ['invert', '反色 invert', 0, 0, 100, 1, '%'],
      ['opacity', '透明度 opacity', 100, 0, 100, 1, '%'],
    ];
    root.innerHTML = `
      <div class="panel">
        <div class="filter-layout">
          <div class="filter-controls">
            ${FILTERS.map(([id, label, def, min, max, step, unit]) => `<div class="filter-row"><label class="filter-name" for="flt_${id}">${label}</label><input class="range" id="flt_${id}" type="range" min="${min}" max="${max}" step="${step}" value="${def}"><output class="filter-val mono" id="fltVal_${id}" for="flt_${id}">${def}${unit}</output></div>`).join('')}
            <div class="panel-actions"><button class="btn btn-outline btn-sm" type="button" id="fltReset">重置全部</button></div>
          </div>
          <div class="filter-side">
            <div class="filter-stage"><div class="filter-demo" id="fltDemo">
              <svg viewBox="0 0 24 20" width="168" height="140" shape-rendering="crispEdges" role="img" aria-label="像素百宝箱示意图">
                <rect x="3" y="2" width="18" height="3" fill="#1A1A1A"/><rect x="5" y="5" width="14" height="2" fill="#F8F9F8" stroke="#1A1A1A" stroke-width="1"/>
                <rect x="2" y="8" width="20" height="10" fill="#1A1A1A"/><rect x="4" y="10" width="16" height="6" fill="#F8F9F8"/>
                <rect x="4" y="10" width="16" height="2" fill="#D4FF33"/><rect x="10" y="12" width="4" height="3" fill="#1A1A1A"/>
                <rect x="9" y="0" width="2" height="2" fill="#D4FF33"/><rect x="14" y="1" width="2" height="2" fill="#D4FF33"/><rect x="19" y="0" width="2" height="2" fill="#D4FF33"/>
              </svg>
              <span>像素百宝箱</span>
            </div></div>
            <div class="result-box"><div class="result-head"><span class="result-title">CSS 代码</span><button class="btn btn-ghost btn-xs" type="button" id="fltCopy">复制</button></div><pre class="result-pre" id="fltOut">—</pre></div>
            <div class="stat-tiles" id="fltStats"></div>
          </div>
        </div>
        <div class="result-box"><div class="result-head"><span class="result-title">使用提示</span></div>
          <ul class="plain-list">
            <li>多个滤镜函数按从左到右的顺序依次作用，调整顺序可能得到不同结果（例如先 <code>blur</code> 再 <code>contrast</code> 与反过来不同）。</li>
            <li><code>filter</code> 会创建新的层叠上下文，并影响其内部所有子元素（包括文字与按钮）；只希望对背景或图片处理时，请把滤镜加在对应的子元素上。</li>
            <li>模糊滤镜同时会在元素边界外产生模糊扩散，必要时给父容器加上 <code>overflow: hidden</code>。</li>
            <li>给滤镜加过渡动画时，尽量只在 <code>hover</code> 等交互状态修改单个函数，避免频繁重绘大面积元素。</li>
          </ul>
        </div>
      </div>`;
    const demo = $('#fltDemo', root), outEl = $('#fltOut', root), statsEl = $('#fltStats', root);
    let cssText = '';
    function render() {
      const parts = [], active = [];
      FILTERS.forEach(([id, label, def, min, max, step, unit]) => {
        const el = $('#flt_' + id, root), valEl = $('#fltVal_' + id, root);
        let v = K.num(el.value, def); if (!Number.isFinite(v)) v = def;
        valEl.textContent = String(v) + unit;
        const neutral = (id === 'brightness' || id === 'contrast' || id === 'saturate' || id === 'opacity') ? 100 : 0;
        if (v !== neutral) active.push(id);
        parts.push(`${id}(${v}${unit})`);
      });
      const filterVal = parts.join(' ');
      cssText = `.box {\n  filter: ${filterVal};\n}`;
      outEl.textContent = cssText;
      demo.style.filter = filterVal;
      statsEl.innerHTML = K.statTiles([
        ['已启用滤镜', active.length + ' / 9', active.length ? active.join('、') : '全部为默认值'],
        ['代码长度', cssText.length + ' 字符', '单行 filter 声明'],
        ['常用组合', '复古 / 黑白', 'sepia + contrast 或 grayscale'],
      ], 0);
    }
    FILTERS.forEach(([id]) => { const el = $('#flt_' + id, root); el.addEventListener('input', render); el.addEventListener('change', render); });
    $('#fltReset', root).addEventListener('click', () => { FILTERS.forEach(([id, , def]) => { $('#flt_' + id, root).value = String(def); }); render(); });
    $('#fltCopy', root).addEventListener('click', () => ctx.copy(cssText, 'CSS 代码已复制'));
    render();
  };

  /* ---------- CSS pattern generator ---------- */
  BT.pattern = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field field-narrow"><label class="field-label" for="patType">纹理类型</label><select class="select" id="patType"><option value="dots" selected>圆点 Dots</option><option value="grid">网格 Grid</option><option value="stripes">斜纹 Stripes</option><option value="checker">棋盘格 Checker</option><option value="crosshatch">交叉斜线 Crosshatch</option></select></div>
          <div class="field field-narrow"><label class="field-label" for="patSize">重复单元（px）</label><input class="input input-mono" id="patSize" type="number" min="4" max="80" value="20"></div>
          <div class="field field-narrow"><label class="field-label" for="patThick">线条 / 圆点粗细</label><input class="input input-mono" id="patThick" type="number" min="1" max="8" value="1.5" step="0.5"></div>
          <div class="field field-narrow"><label class="field-label" for="patColor">图案颜色</label><div class="color-field"><input class="color-native" id="patColor" type="color" value="#1a1a1a"><input class="input input-mono input-sm" id="patColorHex" type="text" value="#1A1A1A" spellcheck="false"></div></div>
          <div class="field field-narrow"><label class="field-label" for="patBg">背景颜色</label><div class="color-field"><input class="color-native" id="patBg" type="color" value="#f8f9f8"><input class="input input-mono input-sm" id="patBgHex" type="text" value="#F8F9F8" spellcheck="false"></div></div>
          <div class="field field-narrow"><label class="field-label" for="patOpacity">图案不透明度</label><input class="input input-mono" id="patOpacity" type="number" min="0" max="100" value="100"></div>
        </div>
        <div class="chip-row"><span class="micro-label">预设</span><button class="chip" type="button" data-pat="dots,20,1.5,#1A1A1A,#F8F9F8,100">工程点阵</button><button class="chip" type="button" data-pat="grid,24,1,#1A1A1A,#F8F9F8,100">蓝图网格</button><button class="chip" type="button" data-pat="stripes,12,4,#D4FF33,#1A1A1A,100">荧光警示条</button><button class="chip" type="button" data-pat="checker,16,8,#1A1A1A,#F8F9F8,100">棋盘格</button><button class="chip" type="button" data-pat="crosshatch,24,1,#1A1A1A,#F8F9F8,100">交叉斜线</button></div>
        <div class="alert alert-error" id="patError" hidden></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">实时预览</span><span class="hint" id="patHint">—</span></div><div class="pattern-stage" id="patPreview"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">CSS 代码</span><button class="btn btn-ghost btn-xs" type="button" id="patCopy">复制 CSS</button></div><pre class="result-pre" id="patOut">—</pre><div class="stat-tiles" id="patStats"></div></div>
        </div>
        <div class="result-box"><div class="result-head"><span class="result-title">实现说明</span></div>
          <ul class="plain-list">
            <li>所有纹理都使用纯 CSS 的 <code>radial-gradient</code>、<code>linear-gradient</code> 或 <code>repeating-linear-gradient</code>，不需要图片资源，体积小且可随主题换色。</li>
            <li><code>background-size</code> 控制平铺周期；点阵与网格在透明背景上可以直接叠加到任意底色，本工具会同时输出底色以便直接使用。</li>
            <li>斜纹和交叉斜线通过 <code>repeating-linear-gradient</code> 平铺，角度为 45° 时与周期性无关，适合做警示条、扫描线或纹理底图。</li>
            <li>生成代码里使用渐变的唯一场景就是绘制这些几何纹理；本站页面本身没有装饰性渐变。</li>
          </ul>
        </div>
      </div>`;
    const typeEl = $('#patType', root), sizeEl = $('#patSize', root), thickEl = $('#patThick', root), colorEl = $('#patColor', root), colorHex = $('#patColorHex', root), bgEl = $('#patBg', root), bgHex = $('#patBgHex', root), opacityEl = $('#patOpacity', root), err = $('#patError', root), preview = $('#patPreview', root), outEl = $('#patOut', root), statsEl = $('#patStats', root), hintEl = $('#patHint', root);
    const normHex = (s) => {
      let h = String(s || '').trim();
      if (!h.startsWith('#')) h = '#' + h;
      if (/^#[0-9a-fA-F]{3}$/.test(h)) h = '#' + h.slice(1).split('').map((c) => c + c).join('');
      return /^#[0-9a-fA-F]{6}$/.test(h) ? h.toUpperCase() : null;
    };
    let cssText = '';
    function render(src) {
      err.hidden = true;
      const type = typeEl.value;
      let size = Math.round(K.num(sizeEl.value, 20)); if (!(size >= 4)) size = 4; if (size > 80) size = 80;
      let thick = K.num(thickEl.value, 1.5); if (!(thick > 0)) thick = 1; thick = Math.min(thick, Math.max(1, size / 2));
      let color = normHex(colorHex.value) || (src === 'color' ? colorEl.value.toUpperCase() : '#1A1A1A');
      let bg = normHex(bgHex.value) || (src === 'bg' ? bgEl.value.toUpperCase() : '#F8F9F8');
      if (src === 'color') colorHex.value = color;
      if (src === 'bg') bgHex.value = bg;
      if (src !== 'color' && normHex(colorHex.value)) colorEl.value = normHex(colorHex.value);
      if (src !== 'bg' && normHex(bgHex.value)) bgEl.value = normHex(bgHex.value);
      let opacity = K.num(opacityEl.value, 100); if (!Number.isFinite(opacity)) opacity = 100; opacity = Math.min(100, Math.max(0, opacity)) / 100;
      const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.round(a * 100) / 100})`; };
      const dot = rgba(color, opacity);
      let image = '', sizeCss = `${size}px ${size}px`, label = '';
      if (type === 'dots') {
        label = '圆点 Dots';
        const r = Math.max(0.5, thick);
        image = `radial-gradient(circle, ${dot} ${r}px, transparent ${r + 0.5}px)`;
      } else if (type === 'grid') {
        label = '网格 Grid';
        image = `linear-gradient(to right, ${dot} ${thick}px, transparent ${thick}px), linear-gradient(to bottom, ${dot} ${thick}px, transparent ${thick}px)`;
      } else if (type === 'stripes') {
        label = '斜纹 Stripes';
        const band = Math.max(thick, Math.round(size / 2));
        image = `repeating-linear-gradient(45deg, ${dot} 0, ${dot} ${band}px, transparent ${band}px, transparent ${size}px)`;
        sizeCss = '';
      } else if (type === 'checker') {
        label = '棋盘格 Checker';
        const half = size / 2;
        image = `linear-gradient(45deg, ${dot} 25%, transparent 25%, transparent 75%, ${dot} 75%), linear-gradient(45deg, ${dot} 25%, transparent 25%, transparent 75%, ${dot} 75%)`;
        sizeCss = `${size}px ${size}px`;
      } else {
        label = '交叉斜线 Crosshatch';
        image = `repeating-linear-gradient(45deg, ${dot} 0, ${dot} ${thick}px, transparent ${thick}px, transparent ${size}px), repeating-linear-gradient(-45deg, ${dot} 0, ${dot} ${thick}px, transparent ${thick}px, transparent ${size}px)`;
        sizeCss = '';
      }
      const lines = ['background-color: ' + bg + ';', 'background-image: ' + image + ';'];
      if (type === 'checker') { lines.push('background-size: ' + sizeCss + ';'); lines.push('background-position: 0 0, ' + (size / 2) + 'px ' + (size / 2) + 'px;'); }
      else if (sizeCss) lines.push('background-size: ' + sizeCss + ';');
      cssText = `.pattern {\n  ${lines.join('\n  ')}\n}`;
      outEl.textContent = cssText;
      preview.style.backgroundColor = bg;
      preview.style.backgroundImage = image;
      preview.style.backgroundSize = type === 'checker' ? sizeCss : (sizeCss || 'auto');
      preview.style.backgroundPosition = type === 'checker' ? `0 0, ${size / 2}px ${size / 2}px` : '0 0';
      hintEl.textContent = `${label} · 周期 ${size}px · 粗细 ${thick}px`;
      statsEl.innerHTML = K.statTiles([
        ['纹理', label, type === 'stripes' || type === 'crosshatch' ? 'repeating-linear-gradient' : type === 'dots' ? 'radial-gradient' : 'linear-gradient'],
        ['周期', size + 'px', 'background-size / 平铺间距'],
        ['图案色', color, '不透明度 ' + Math.round(opacity * 100) + '%'],
        ['代码长度', cssText.length + ' 字符', '纯 CSS，无图片依赖'],
      ], 0);
    }
    [typeEl, sizeEl, thickEl, opacityEl].forEach((el) => { el.addEventListener('input', K.debounce(() => render(), 80)); el.addEventListener('change', () => render()); });
    colorEl.addEventListener('input', () => { colorHex.value = colorEl.value.toUpperCase(); render('color'); });
    bgEl.addEventListener('input', () => { bgHex.value = bgEl.value.toUpperCase(); render('bg'); });
    [colorHex, bgHex].forEach((el) => el.addEventListener('input', () => render()));
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-pat]') : null;
      if (!b) return;
      const [t, s, th, c, bg, op] = b.dataset.pat.split(',');
      typeEl.value = t; sizeEl.value = s; thickEl.value = th; colorHex.value = c; bgHex.value = bg; opacityEl.value = op;
      colorEl.value = c.toLowerCase(); bgEl.value = bg.toLowerCase();
      render();
    });
    $('#patCopy', root).addEventListener('click', () => ctx.copy(cssText, 'CSS 代码已复制'));
    render();
  };

  /* ---------- Fluid clamp() generator ---------- */
  BT.clamp = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row clamp-grid">
          <div class="field"><label class="field-label" for="clMin">最小字号（px）</label><input class="input input-mono" id="clMin" type="number" min="1" max="200" value="16"></div>
          <div class="field"><label class="field-label" for="clMax">最大字号（px）</label><input class="input input-mono" id="clMax" type="number" min="1" max="300" value="48"></div>
          <div class="field"><label class="field-label" for="clMinVw">起始视口（px）</label><input class="input input-mono" id="clMinVw" type="number" min="200" max="2400" value="375"></div>
          <div class="field"><label class="field-label" for="clMaxVw">最大视口（px）</label><input class="input input-mono" id="clMaxVw" type="number" min="320" max="3840" value="1440"></div>
        </div>
        <div class="chip-row"><span class="micro-label">场景预设</span><button class="chip" type="button" data-cl="16,48,375,1440">主标题</button><button class="chip" type="button" data-cl="20,64,375,1440">Hero 大标题</button><button class="chip" type="button" data-cl="14,18,360,1280">正文段落</button><button class="chip" type="button" data-cl="12,14,360,1280">辅助说明</button></div>
        <div class="alert alert-error" id="clError" hidden></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">CSS 代码</span><button class="btn btn-ghost btn-xs" type="button" id="clCopy">复制</button></div><pre class="result-pre" id="clOut">—</pre><div class="stat-tiles" id="clStats"></div></div>
          <div class="result-box"><div class="result-head"><span class="result-title">视口模拟</span><span class="hint" id="clVwLabel">—</span></div>
            <div class="clamp-stage" id="clStage"><div class="clamp-title" id="clTitle">打开百宝箱</div></div>
            <div class="filter-row"><label class="filter-name" for="clSim">模拟视口宽度</label><input class="range" id="clSim" type="range" min="320" max="1920" step="1" value="1024"><output class="filter-val mono" id="clSimVal" for="clSim">1024px</output></div>
          </div>
        </div>
        <div class="result-box"><div class="result-head"><span class="result-title">不同视口下的实际字号</span></div><div id="clTable"></div></div>
        <div class="result-box"><div class="result-head"><span class="result-title">clamp() 原理</span></div>
          <ul class="plain-list">
            <li><code>clamp(最小值, 首选值, 最大值)</code> 等价于 <code>max(最小值, min(首选值, 最大值))</code>，浏览器会在边界内平滑插值。</li>
            <li>首选值通常写成 <code>calc(基准px + 斜率vw)</code>：斜率 = (最大字号 − 最小字号) ÷ (最大视口 − 起始视口)，基准px = 最小字号 − 斜率 × 起始视口。</li>
            <li>纯 vw 字号会让用户无法用浏览器缩放，因此用 clamp 限定上下界，既保持流式缩放，又保证可读性。</li>
            <li>如果项目需要兼容非常旧的浏览器，可在 <code>font-size: clamp(...)</code> 之前写一行 <code>font-size: 最小字号</code> 作为回退。</li>
          </ul>
        </div>
      </div>`;
    const minEl = $('#clMin', root), maxEl = $('#clMax', root), minVwEl = $('#clMinVw', root), maxVwEl = $('#clMaxVw', root), err = $('#clError', root), outEl = $('#clOut', root), statsEl = $('#clStats', root), tableEl = $('#clTable', root), titleEl = $('#clTitle', root), stageEl = $('#clStage', root), vwLabel = $('#clVwLabel', root), simEl = $('#clSim', root), simVal = $('#clSimVal', root);
    let cssText = '', model = null;
    function render() {
      err.hidden = true;
      const min = K.num(minEl.value, NaN), max = K.num(maxEl.value, NaN), minVw = K.num(minVwEl.value, NaN), maxVw = K.num(maxVwEl.value, NaN);
      if (![min, max, minVw, maxVw].every(Number.isFinite) || min <= 0 || max <= 0 || minVw <= 0 || maxVw <= 0) { err.textContent = '四个参数都需要是大于 0 的数字。'; err.hidden = false; outEl.textContent = '—'; statsEl.innerHTML = ''; tableEl.innerHTML = ''; cssText = ''; model = null; return; }
      if (max < min) { err.textContent = '最大字号不能小于最小字号。'; err.hidden = false; outEl.textContent = '—'; statsEl.innerHTML = ''; tableEl.innerHTML = ''; cssText = ''; model = null; return; }
      if (maxVw <= minVw) { err.textContent = '最大视口宽度需要大于起始视口宽度。'; err.hidden = false; outEl.textContent = '—'; statsEl.innerHTML = ''; tableEl.innerHTML = ''; cssText = ''; model = null; return; }
      const slope = (max - min) / (maxVw - minVw);
      const base = min - slope * minVw;
      const prefVw = +(slope * 100).toFixed(4);
      const basePx = +base.toFixed(4);
      const pref = `calc(${basePx}px + ${prefVw}vw)`;
      cssText = `.fluid-title {\n  /* ${minVw}px → ${maxVw}px 视口：${min}px → ${max}px */\n  font-size: ${min}px; /* 旧浏览器回退 */\n  font-size: clamp(${min}px, ${pref}, ${max}px);\n}`;
      outEl.textContent = cssText;
      model = { min, max, minVw, maxVw, slope, base, calcAt(vw) { return Math.min(max, Math.max(min, base + slope * vw)); } };
      simEl.value = String(Math.min(1920, Math.max(320, Number(simEl.value) || 1024)));
      const sim = Number(simEl.value);
      simVal.textContent = sim + 'px';
      const sizeAtSim = model.calcAt(sim);
      titleEl.style.fontSize = sizeAtSim.toFixed(2) + 'px';
      vwLabel.textContent = `模拟 ${sim}px 视口 · 实际约 ${sizeAtSim.toFixed(1)}px`;
      stageEl.style.maxWidth = Math.max(240, Math.min(760, sim * 0.72)) + 'px';
      statsEl.innerHTML = K.statTiles([
        ['斜率', prefVw + 'vw', `每宽 100vw 变化 ${prefVw}px`],
        ['基准值', basePx + 'px', '视口为 0 时的截距'],
        ['字号范围', min + 'px → ' + max + 'px', `视口 ${minVw}px → ${maxVw}px`],
        ['最大值出现于', '≥ ' + maxVw + 'px', '之后锁定在最大值'],
      ], 0);
      const widths = Array.from(new Set([minVw, 480, 640, 768, 1024, 1280, maxVw, 1920].filter((w) => w >= minVw && w <= Math.max(1920, maxVw)))).sort((a, b) => a - b);
      tableEl.innerHTML = K.table(['视口宽度', '计算字号', '状态'], widths.map((w) => {
        const s = model.calcAt(w);
        let state = w <= minVw ? '锁定最小值' : w >= maxVw ? '锁定最大值' : '线性插值';
        if (w === minVw) state = '下边界';
        if (w === maxVw) state = '上边界';
        return `<tr><td class="mono">${w}px</td><td class="mono">${s.toFixed(2)}px</td><td>${state}</td></tr>`;
      }).join(''), '');
    }
    [minEl, maxEl, minVwEl, maxVwEl].forEach((el) => el.addEventListener('input', K.debounce(render, 90)));
    simEl.addEventListener('input', () => { if (model) { simVal.textContent = simEl.value + 'px'; const s = model.calcAt(Number(simEl.value)); titleEl.style.fontSize = s.toFixed(2) + 'px'; vwLabel.textContent = `模拟 ${simEl.value}px 视口 · 实际约 ${s.toFixed(1)}px`; stageEl.style.maxWidth = Math.max(240, Math.min(760, Number(simEl.value) * 0.72)) + 'px'; } });
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-cl]') : null;
      if (!b) return;
      const [a, m, c, d] = b.dataset.cl.split(',');
      minEl.value = a; maxEl.value = m; minVwEl.value = c; maxVwEl.value = d; render();
    });
    $('#clCopy', root).addEventListener('click', () => { if (cssText) ctx.copy(cssText, 'CSS 代码已复制'); else ctx.toast('请先修正参数'); });
    render();
  };

/* ======================================================================
     v2.7 Design Box additions — image conversion, crop, grid split, ASCII,
     pixelate, QR styling/scanning/card, GIF split/make, meme generator
     ====================================================================== */
  const d27Clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const d27HexOk = (s) => /^#[0-9a-fA-F]{6}$/.test(String(s || ''));
  function d27QrMatrix(text, ecc) {
    if (typeof window.qrcode !== 'function') throw new Error('二维码组件尚未加载，请刷新页面重试。');
    window.qrcode.stringToBytes = function (s) { return Array.from(new TextEncoder().encode(s)); };
    const qr = window.qrcode(0, ecc || 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    return { n: n, isDark: (r, c) => qr.isDark(r, c) };
  }
  function d27BindDrop(zone, input, onFiles, multiple) {
    const open = () => { input.value = ''; input.click(); };
    zone.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('button, a, input, label, select')) return;
      open();
    });
    zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('is-drag', 'v27-drop-active'); }));
    ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('is-drag', 'v27-drop-active'); }));
    zone.addEventListener('drop', (e) => {
      const files = e.dataTransfer && e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
      if (files.length) onFiles(multiple ? files : files.slice(0, 1));
    });
    input.addEventListener('change', () => {
      const files = input.files ? Array.from(input.files) : [];
      if (files.length) onFiles(multiple ? files : files.slice(0, 1));
    });
  }
  function d27Err(el, msg) { el.textContent = msg || ''; el.hidden = !msg; }
  function d27Download(ctx, name, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  function d27CanvasBlob(canvas, fmt, q) { return K.canvasToBlob(canvas, fmt, fmt === 'image/png' ? undefined : q); }

  /* ---------- 图片格式转换 ---------- */
  BT.imgconvert = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="icZone" tabindex="0" role="button" aria-label="选择或拖入图片">
          <input type="file" id="icFile" accept="image/*" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入图片，在 JPG / PNG / WebP 之间转换</strong>
          <span>支持拖拽上传，浏览器本地 Canvas 转换，不上传服务器</span>
          <button class="btn btn-primary btn-sm" type="button" id="icPick">选择图片</button>
        </div>
        <div class="alert alert-error" id="icError" hidden></div>
        <div id="icWork" hidden class="v27-stack">
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="icFmt">目标格式</label><select class="select select-sm" id="icFmt"><option value="image/png">PNG（无损 · 支持透明）</option><option value="image/jpeg">JPEG（体积小 · 不支持透明）</option><option value="image/webp">WebP（高压缩 · 现代格式）</option></select></div>
            <div class="field opt-field"><label class="field-label" for="icQ">质量 <span id="icQVal">0.9</span></label><input id="icQ" type="range" min="0.3" max="1" step="0.02" value="0.9" style="width:140px"></div>
            <div class="field opt-field"><label class="field-label" for="icBg">JPEG 透明填充</label><input class="color-picker" id="icBg" type="color" value="#ffffff" aria-label="透明填充色"></div>
            <label class="switch" for="icKeep"><input type="checkbox" id="icKeep" checked><span class="switch-track" aria-hidden="true"></span><span>保留原尺寸</span></label>
          </div>
          <div class="grid-2">
            <div class="result-box"><div class="result-head"><span class="result-title">原图</span><span class="hint" id="icOrigMeta">—</span></div><div class="v27-preview-stage"><img id="icOrig" alt="原图预览"></div></div>
            <div class="result-box"><div class="result-head"><span class="result-title">转换后</span><span class="hint" id="icNewMeta">—</span></div><div class="v27-preview-stage"><img id="icNew" alt="转换后预览"></div></div>
          </div>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="icRun">下载转换后的图片</button>
            <button class="btn btn-ghost btn-sm" type="button" id="icChange">更换图片</button>
            <span class="v27-note">转换只是重新编码，不会提升原图画质；需要缩小体积时优先选 WebP 或降低 JPEG 质量。</span>
          </div>
        </div>
      </div>`;
    const err = $('#icError', root), work = $('#icWork', root), fileInput = $('#icFile', root), zone = $('#icZone', root);
    let img = null, fileName = 'image', origSize = 0, origType = '', outBlob = null, outName = '', busy = false, timer = 0;
    async function convert() {
      if (!img || busy) return;
      busy = true;
      try {
        const fmt = $('#icFmt', root).value;
        const q = Number($('#icQ', root).value) || 0.9;
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const g = c.getContext('2d');
        if (fmt === 'image/jpeg') { g.fillStyle = $('#icBg', root).value; g.fillRect(0, 0, c.width, c.height); }
        g.drawImage(img, 0, 0);
        outBlob = await d27CanvasBlob(c, fmt, q);
        const ext = fmt === 'image/png' ? 'png' : fmt === 'image/webp' ? 'webp' : 'jpg';
        outName = fileName.replace(/\.[^.]+$/, '') + '.' + ext;
        $('#icNew', root).src = URL.createObjectURL(outBlob);
        $('#icNewMeta', root).textContent = c.width + ' × ' + c.height + ' · ' + K.fmtBytes(outBlob.size);
        $('#icQ', root).disabled = fmt === 'image/png';
        $('#icQVal', root).textContent = Number(q).toFixed(2).replace(/0$/, '');
      } catch (e) { d27Err(err, e.message || '转换失败。'); }
      busy = false;
    }
    async function loadFile(f) {
      d27Err(err, '');
      try {
        img = await K.loadImageFile(f);
        fileName = f.name || 'image.png'; origSize = f.size; origType = f.type || 'image/*';
        $('#icOrig', root).src = img.src;
        $('#icOrigMeta', root).textContent = img.naturalWidth + ' × ' + img.naturalHeight + ' · ' + K.fmtBytes(origSize) + ' · ' + origType;
        $('#icWork', root).hidden = false;
        const preferred = origType === 'image/png' ? 'image/jpeg' : 'image/png';
        $('#icFmt', root).value = preferred;
        await convert();
      } catch (e) { d27Err(err, e.message); }
    }
    d27BindDrop(zone, fileInput, (fs) => loadFile(fs[0]), false);
    $('#icPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#icChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#icFmt', root).addEventListener('change', convert);
    $('#icBg', root).addEventListener('input', K.debounce(convert, 100));
    $('#icQ', root).addEventListener('input', () => { $('#icQVal', root).textContent = Number($('#icQ', root).value).toFixed(2).replace(/0$/, ''); window.clearTimeout(timer); timer = window.setTimeout(convert, 160); });
    $('#icRun', root).addEventListener('click', () => {
      if (!outBlob) { ctx.toast('请先选择图片'); return; }
      ctx.download(outName, outBlob);
      ctx.toast('图片已开始下载');
    });
  };

  /* ---------- 图片裁剪旋转 ---------- */
  BT.imgcrop = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="ipcZone" tabindex="0" role="button" aria-label="选择或拖入图片">
          <input type="file" id="ipcFile" accept="image/*" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入图片，拖拽选区完成裁剪</strong>
          <span>支持旋转、水平 / 垂直翻转、比例预设，本地处理</span>
          <button class="btn btn-primary btn-sm" type="button" id="ipcPick">选择图片</button>
        </div>
        <div class="alert alert-error" id="ipcError" hidden></div>
        <div id="ipcWork" hidden class="v27-stack">
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="ipcRatio">裁剪比例</label><select class="select select-sm" id="ipcRatio"><option value="free" selected>自由比例</option><option value="1">1 : 1 正方形</option><option value="4/3">4 : 3</option><option value="3/4">3 : 4</option><option value="16/9">16 : 9</option><option value="9/16">9 : 16 竖屏</option><option value="2.39">2.39 : 1 电影</option></select></div>
            <div class="field opt-field"><label class="field-label" for="ipcFmt">输出格式</label><select class="select select-sm" id="ipcFmt"><option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option></select></div>
            <div class="field opt-field"><label class="field-label" for="ipcQ">质量 <span id="ipcQVal">0.92</span></label><input id="ipcQ" type="range" min="0.3" max="1" step="0.02" value="0.92" style="width:120px"></div>
            <div class="v27-row">
              <button class="btn btn-ghost btn-sm" type="button" id="ipcRotL" title="逆时针旋转 90°">↺ 左转</button>
              <button class="btn btn-ghost btn-sm" type="button" id="ipcRotR" title="顺时针旋转 90°">↻ 右转</button>
              <button class="btn btn-ghost btn-sm" type="button" id="ipcFlipH">⇄ 水平翻转</button>
              <button class="btn btn-ghost btn-sm" type="button" id="ipcFlipV">⇅ 垂直翻转</button>
            </div>
          </div>
          <div class="v27-preview-stage" id="ipcStageWrap" style="padding:12px;align-items:flex-start">
            <canvas id="ipcCanvas" style="touch-action:none;cursor:crosshair;max-width:100%;height:auto"></canvas>
          </div>
          <div class="panel-row">
            <div class="v27-stat-inline" id="ipcInfo">在图片上按住拖动选择裁剪区域</div>
            <div class="v27-row">
              <button class="btn btn-ghost btn-sm" type="button" id="ipcFull">选择整张图</button>
              <button class="btn btn-ghost btn-sm" type="button" id="ipcReset">重置</button>
              <button class="btn btn-primary" type="button" id="ipcRun">裁剪并下载</button>
            </div>
          </div>
          <div class="alert alert-info">在图片上按住拖动可以新建选区；拖动选区内部可移动选区。选区蓝黄虚线框内即导出范围。</div>
        </div>
      </div>`;
    const err = $('#ipcError', root), work = $('#ipcWork', root), fileInput = $('#ipcFile', root), zone = $('#ipcZone', root);
    const canvas = $('#ipcCanvas', root), g = canvas.getContext('2d');
    let img = null, fileName = 'image', baseCanvas = null;
    let rotation = 0, flipH = false, flipV = false;
    let sel = null, drag = null;
    function buildBase() {
      const sw = img.naturalWidth, sh = img.naturalHeight;
      const rot = rotation % 360;
      const rw = rot === 90 || rot === 270 ? sh : sw;
      const rh = rot === 90 || rot === 270 ? sw : sh;
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(rw, rh));
      const w = Math.max(1, Math.round(rw * scale)), h = Math.max(1, Math.round(rh * scale));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d');
      x.save();
      x.translate(w / 2, h / 2);
      x.rotate(rotation * Math.PI / 180);
      x.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      const dw = sw * scale, dh = sh * scale;
      if (rot === 90 || rot === 270) x.drawImage(img, -dh / 2, -dw / 2, dw, dh);
      else x.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      x.restore();
      baseCanvas = c;
      canvas.width = w; canvas.height = h;
      sel = { x: Math.round(w * 0.08), y: Math.round(h * 0.08), w: Math.round(w * 0.84), h: Math.round(h * 0.84) };
      applyRatio();
      draw();
    }
    function applyRatio() {
      if (!sel || !baseCanvas) return;
      const rv = $('#ipcRatio', root).value;
      const maxW = canvas.width, maxH = canvas.height;
      if (rv === 'free') {
        sel.w = d27Clamp(sel.w, 8, maxW); sel.h = d27Clamp(sel.h, 8, maxH);
      } else {
        const r = Number(rv);
        let w = Math.min(maxW * 0.9, maxH * 0.9 * r), h = w / r;
        if (w > maxW) { w = maxW; h = w / r; }
        if (h > maxH) { h = maxH; w = h * r; }
        const cx = sel.x + sel.w / 2, cy = sel.y + sel.h / 2;
        sel.w = Math.max(8, Math.round(w)); sel.h = Math.max(8, Math.round(h));
        sel.x = Math.round(d27Clamp(cx - sel.w / 2, 0, maxW - sel.w));
        sel.y = Math.round(d27Clamp(cy - sel.h / 2, 0, maxH - sel.h));
      }
      sel.x = Math.round(d27Clamp(sel.x, 0, maxW - sel.w));
      sel.y = Math.round(d27Clamp(sel.y, 0, maxH - sel.h));
      updateInfo();
    }
    function updateInfo() {
      if (!sel) return;
      $('#ipcInfo', root).innerHTML = '<span>原图 <b>' + img.naturalWidth + ' × ' + img.naturalHeight + '</b></span><span>选区 <b>' + Math.round(sel.w) + ' × ' + Math.round(sel.h) + '</b> px</span><span>位置 <b>' + Math.round(sel.x) + ', ' + Math.round(sel.y) + '</b></span>';
    }
    function draw() {
      if (!baseCanvas) return;
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.drawImage(baseCanvas, 0, 0);
      if (sel) {
        g.fillStyle = 'rgba(17,17,17,0.5)';
        g.fillRect(0, 0, canvas.width, sel.y);
        g.fillRect(0, sel.y + sel.h, canvas.width, canvas.height - sel.y - sel.h);
        g.fillRect(0, sel.y, sel.x, sel.h);
        g.fillRect(sel.x + sel.w, sel.y, canvas.width - sel.x - sel.w, sel.h);
        g.strokeStyle = '#111111'; g.lineWidth = 4; g.strokeRect(sel.x - 1, sel.y - 1, sel.w + 2, sel.h + 2);
        g.strokeStyle = '#D4FF33'; g.lineWidth = 2; g.strokeRect(sel.x, sel.y, sel.w, sel.h);
      }
    }
    function pos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: d27Clamp((e.clientX - r.left) * canvas.width / r.width, 0, canvas.width), y: d27Clamp((e.clientY - r.top) * canvas.height / r.height, 0, canvas.height) };
    }
    async function loadFile(f) {
      d27Err(err, '');
      try {
        img = await K.loadImageFile(f);
        fileName = f.name || 'image.png';
        rotation = 0; flipH = false; flipV = false;
        work.hidden = false;
        buildBase();
      } catch (e) { d27Err(err, e.message); }
    }
    d27BindDrop(zone, fileInput, (fs) => loadFile(fs[0]), false);
    $('#ipcPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#ipcFmt', root).addEventListener('change', () => { $('#ipcQ', root).disabled = $('#ipcFmt', root).value === 'image/png'; });
    $('#ipcQ', root).addEventListener('input', () => { $('#ipcQVal', root).textContent = Number($('#ipcQ', root).value).toFixed(2).replace(/0$/, ''); });
    $('#ipcRatio', root).addEventListener('change', () => { applyRatio(); draw(); });
    $('#ipcRotL', root).addEventListener('click', () => { if (!img) return; rotation = (rotation + 270) % 360; buildBase(); });
    $('#ipcRotR', root).addEventListener('click', () => { if (!img) return; rotation = (rotation + 90) % 360; buildBase(); });
    $('#ipcFlipH', root).addEventListener('click', () => { if (!img) return; flipH = !flipH; buildBase(); });
    $('#ipcFlipV', root).addEventListener('click', () => { if (!img) return; flipV = !flipV; buildBase(); });
    $('#ipcFull', root).addEventListener('click', () => { if (!baseCanvas) return; sel = { x: 0, y: 0, w: canvas.width, h: canvas.height }; applyRatio(); draw(); });
    $('#ipcReset', root).addEventListener('click', () => { if (!img) return; rotation = 0; flipH = false; flipV = false; buildBase(); });
    canvas.addEventListener('pointerdown', (e) => {
      if (!baseCanvas) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      const p = pos(e);
      const inside = sel && p.x >= sel.x && p.x <= sel.x + sel.w && p.y >= sel.y && p.y <= sel.y + sel.h;
      if (inside && $('#ipcRatio', root).value === 'free') {
        drag = { mode: 'move', ox: p.x - sel.x, oy: p.y - sel.y };
      } else {
        drag = { mode: 'new', sx: p.x, sy: p.y };
        sel = { x: p.x, y: p.y, w: 1, h: 1 };
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag || !baseCanvas) return;
      const p = pos(e);
      if (drag.mode === 'move') {
        sel.x = d27Clamp(p.x - drag.ox, 0, canvas.width - sel.w);
        sel.y = d27Clamp(p.y - drag.oy, 0, canvas.height - sel.h);
      } else {
        let x = Math.min(drag.sx, p.x), y = Math.min(drag.sy, p.y);
        let w = Math.abs(p.x - drag.sx), h = Math.abs(p.y - drag.sy);
        const rv = $('#ipcRatio', root).value;
        if (rv !== 'free') {
          const r = Number(rv);
          if (w / Math.max(1, h) > r) w = h * r; else h = w / r;
          if (drag.sx > p.x) x = drag.sx - w;
          if (drag.sy > p.y) y = drag.sy - h;
        }
        w = Math.max(4, w); h = Math.max(4, h);
        x = d27Clamp(x, 0, canvas.width - w); y = d27Clamp(y, 0, canvas.height - h);
        w = Math.min(w, canvas.width - x); h = Math.min(h, canvas.height - y);
        sel = { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
      }
      draw(); updateInfo();
    });
    const endDrag = () => {
      if (!drag) return;
      drag = null;
      if (sel && (sel.w < 6 || sel.h < 6)) { sel = { x: 0, y: 0, w: canvas.width, h: canvas.height }; }
      if ($('#ipcRatio', root).value !== 'free') applyRatio();
      draw(); updateInfo();
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    $('#ipcRun', root).addEventListener('click', async () => {
      if (!baseCanvas || !sel) { ctx.toast('请先选择图片'); return; }
      d27Err(err, '');
      try {
        const w = Math.max(1, Math.round(sel.w)), h = Math.max(1, Math.round(sel.h));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d');
        const fmt = $('#ipcFmt', root).value;
        if (fmt === 'image/jpeg') { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); }
        x.drawImage(baseCanvas, Math.round(sel.x), Math.round(sel.y), w, h, 0, 0, w, h);
        const blob = await d27CanvasBlob(c, fmt, Number($('#ipcQ', root).value) || 0.92);
        const ext = fmt === 'image/png' ? 'png' : fmt === 'image/webp' ? 'webp' : 'jpg';
        ctx.download(fileName.replace(/\.[^.]+$/, '') + '-crop-' + w + 'x' + h + '.' + ext, blob);
        ctx.toast('已裁剪 ' + w + ' × ' + h + ' 并开始下载');
      } catch (e) { d27Err(err, e.message || '裁剪失败。'); }
    });
    $('#ipcFmt', root).dispatchEvent(new Event('change'));
  };

  /* ---------- 九宫格切图 ---------- */
  BT.grid9 = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="g9Zone" tabindex="0" role="button" aria-label="选择或拖入图片">
          <input type="file" id="g9File" accept="image/*" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入图片，切成九宫格 / 自定义网格</strong>
          <span>支持 3×3 朋友圈九宫格、2×2、4×4 与自定义行列，导出 ZIP</span>
          <button class="btn btn-primary btn-sm" type="button" id="g9Pick">选择图片</button>
        </div>
        <div class="alert alert-error" id="g9Error" hidden></div>
        <div id="g9Work" hidden class="v27-stack">
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="g9Preset">网格</label><select class="select select-sm" id="g9Preset"><option value="3" selected>3 × 3 九宫格</option><option value="2">2 × 2 四宫格</option><option value="4">4 × 4 十六宫格</option><option value="custom">自定义行列</option></select></div>
            <div class="field opt-field" id="g9ColsWrap" hidden><label class="field-label" for="g9Cols">列数</label><input class="input input-sm input-mono" id="g9Cols" type="number" min="1" max="8" value="3" style="width:80px"></div>
            <div class="field opt-field" id="g9RowsWrap" hidden><label class="field-label" for="g9Rows">行数</label><input class="input input-sm input-mono" id="g9Rows" type="number" min="1" max="8" value="3" style="width:80px"></div>
            <div class="field opt-field"><label class="field-label" for="g9Gap">格子间距（px）</label><input class="input input-sm input-mono" id="g9Gap" type="number" min="0" max="20" value="0" style="width:90px"></div>
            <div class="field opt-field"><label class="field-label" for="g9Bg">间距留白颜色</label><input class="color-picker" id="g9Bg" type="color" value="#ffffff" aria-label="留白颜色"></div>
          </div>
          <div class="grid-2">
            <div class="result-box"><div class="result-head"><span class="result-title">网格预览</span><span class="hint" id="g9Meta">—</span></div><div class="v27-preview-stage"><canvas id="g9Preview" style="max-height:360px"></canvas></div></div>
            <div class="result-box"><div class="result-head"><span class="result-title">切图说明</span></div>
              <ul class="plain-list">
                <li>九宫格用于朋友圈、小红书等场景，发布时按从左到右、从上到下顺序选择图片。</li>
                <li>格子间距会在每张切片边缘留出对应像素的纯色边距，方便排版。</li>
                <li>输出为 PNG 无损切片，尺寸自动按原图切分并取整。</li>
              </ul>
              <div class="v27-stat-inline" id="g9Stats"></div>
            </div>
          </div>
          <div class="v27-row"><button class="btn btn-primary" type="button" id="g9Run">生成切片并下载 ZIP</button><button class="btn btn-ghost btn-sm" type="button" id="g9Change">更换图片</button><span class="v27-note">生成结果也会显示在下方，可单张下载。</span></div>
          <div class="v27-thumb-grid" id="g9Thumbs"></div>
        </div>
      </div>`;
    const err = $('#g9Error', root), work = $('#g9Work', root), fileInput = $('#g9File', root), zone = $('#g9Zone', root);
    let img = null, fileName = 'image', slices = [];
    function dims() {
      const p = $('#g9Preset', root).value;
      if (p === 'custom') return { cols: d27Clamp(Math.round(Number($('#g9Cols', root).value) || 3), 1, 8), rows: d27Clamp(Math.round(Number($('#g9Rows', root).value) || 3), 1, 8) };
      const n = Number(p) || 3; return { cols: n, rows: n };
    }
    function syncPreset() {
      const custom = $('#g9Preset', root).value === 'custom';
      $('#g9ColsWrap', root).hidden = !custom; $('#g9RowsWrap', root).hidden = !custom;
    }
    function renderPreview() {
      if (!img) return;
      const { cols, rows } = dims();
      const gap = d27Clamp(Math.round(Number($('#g9Gap', root).value) || 0), 0, 20) * 2;
      const maxW = 720, scale = Math.min(1, maxW / img.naturalWidth);
      const c = $('#g9Preview', root);
      c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
      const g = c.getContext('2d');
      g.fillStyle = $('#g9Bg', root).value; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      const cw = c.width / cols, ch = c.height / rows;
      g.strokeStyle = '#111111'; g.lineWidth = 2;
      for (let i = 1; i < cols; i++) { g.beginPath(); g.moveTo(i * cw, 0); g.lineTo(i * cw, c.height); g.stroke(); }
      for (let j = 1; j < rows; j++) { g.beginPath(); g.moveTo(0, j * ch); g.lineTo(c.width, j * ch); g.stroke(); }
      $('#g9Meta', root).textContent = img.naturalWidth + ' × ' + img.naturalHeight + ' · ' + cols + ' × ' + rows + ' = ' + (cols * rows) + ' 张';
      const sw = Math.floor(img.naturalWidth / cols), sh = Math.floor(img.naturalHeight / rows);
      $('#g9Stats', root).innerHTML = '<span>单张约 <b>' + (sw - gap) + ' × ' + (sh - gap) + '</b> px</span><span>共 <b>' + (cols * rows) + '</b> 张</span>';
    }
    async function loadFile(f) {
      d27Err(err, '');
      try {
        img = await K.loadImageFile(f); fileName = f.name || 'image.png';
        work.hidden = false;
        slices.forEach((s) => URL.revokeObjectURL(s.url)); slices = [];
        $('#g9Thumbs', root).innerHTML = '';
        renderPreview();
      } catch (e) { d27Err(err, e.message); }
    }
    d27BindDrop(zone, fileInput, (fs) => loadFile(fs[0]), false);
    $('#g9Pick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#g9Change', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#g9Preset', root).addEventListener('change', () => { syncPreset(); renderPreview(); });
    ['g9Cols', 'g9Rows', 'g9Gap'].forEach((id) => $('#' + id, root).addEventListener('input', K.debounce(renderPreview, 100)));
    $('#g9Bg', root).addEventListener('input', K.debounce(renderPreview, 100));
    $('#g9Run', root).addEventListener('click', async () => {
      if (!img) { ctx.toast('请先选择图片'); return; }
      d27Err(err, '');
      const btn = $('#g9Run', root);
      btn.disabled = true; btn.innerHTML = '<span class="v27-spinner"></span> 切分中…';
      try {
        if (typeof window.JSZip !== 'function') throw new Error('ZIP 组件未加载，请刷新页面重试。');
        const { cols, rows } = dims();
        const gap = d27Clamp(Math.round(Number($('#g9Gap', root).value) || 0), 0, 20);
        const bg = $('#g9Bg', root).value;
        const sw = Math.floor(img.naturalWidth / cols), sh = Math.floor(img.naturalHeight / rows);
        if (sw < 10 || sh < 10) throw new Error('网格太多，单张切片尺寸过小。');
        slices.forEach((s) => URL.revokeObjectURL(s.url)); slices = [];
        const zip = new window.JSZip();
        const base = fileName.replace(/\.[^.]+$/, '');
        const cvs = document.createElement('canvas'); cvs.width = sw; cvs.height = sh;
        const g = cvs.getContext('2d');
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            g.fillStyle = bg; g.fillRect(0, 0, sw, sh);
            if (gap > 0 && sw - gap * 2 > 4 && sh - gap * 2 > 4) {
              g.drawImage(img, c * sw, r * sh, sw, sh, gap, gap, sw - gap * 2, sh - gap * 2);
            } else {
              g.drawImage(img, c * sw, r * sh, sw, sh, 0, 0, sw, sh);
            }
            const blob = await K.canvasToBlob(cvs, 'image/png');
            const name = base + '-r' + (r + 1) + 'c' + (c + 1) + '.png';
            zip.file(name, blob);
            slices.push({ name, blob, url: URL.createObjectURL(blob), w: sw, h: sh, r: r + 1, c: c + 1 });
          }
        }
        if (slices.length > 1) {
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          ctx.download(base + '-' + cols + 'x' + rows + '.zip', zipBlob);
        } else {
          ctx.download(slices[0].name, slices[0].blob);
        }
        $('#g9Thumbs', root).innerHTML = slices.map((s, i) => `
          <div class="v27-thumb"><img src="${s.url}" alt="${esc(s.name)}" style="object-fit:cover">
            <div class="v27-thumb-meta"><span>第 ${s.r} 行 · 第 ${s.c} 列</span><span>${s.w}×${s.h}</span></div>
            <button class="btn btn-ghost btn-sm" type="button" data-g9dl="${i}">下载</button>
          </div>`).join('');
        ctx.toast('已生成 ' + slices.length + ' 张切片并开始下载');
      } catch (e) { d27Err(err, e.message || '切图失败。'); }
      btn.disabled = false; btn.textContent = '生成切片并下载 ZIP';
    });
    $('#g9Thumbs', root).addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-g9dl]') : null;
      if (!b) return;
      const s = slices[Number(b.dataset.g9dl)];
      if (s) ctx.download(s.name, s.blob);
    });
    syncPreset();
  };

  /* ---------- 图片转字符画 ---------- */
  BT.img2ascii = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="iaZone" tabindex="0" role="button" aria-label="选择或拖入图片">
          <input type="file" id="iaFile" accept="image/*" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入图片，转成 ASCII / 方块字符画</strong>
          <span>可调宽度、字符集、反色与对比度，复制或下载 TXT</span>
          <button class="btn btn-primary btn-sm" type="button" id="iaPick">选择图片</button>
        </div>
        <div class="alert alert-error" id="iaError" hidden></div>
        <div id="iaWork" hidden class="v27-stack">
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="iaMode">字符风格</label><select class="select select-sm" id="iaMode">
              <option value="ascii" selected>ASCII 经典（. :-=+*#%@）</option>
              <option value="dense">ASCII 细腻（.,:;i1tfLCG08@）</option>
              <option value="blocks">方块字符（░▒▓█）</option>
              <option value="braille">盲文点阵（⣿ 风格）</option>
            </select></div>
            <div class="field opt-field"><label class="field-label" for="iaCols">宽度（字符数） <span id="iaColsVal">100</span></label><input id="iaCols" type="range" min="40" max="200" step="4" value="100" style="width:140px"></div>
            <div class="field opt-field"><label class="field-label" for="iaContrast">对比度 <span id="iaContrastVal">1.0</span></label><input id="iaContrast" type="range" min="0.5" max="2" step="0.1" value="1" style="width:120px"></div>
            <label class="switch" for="iaInvert"><input type="checkbox" id="iaInvert"><span class="switch-track" aria-hidden="true"></span><span>深色背景适配（反色）</span></label>
          </div>
          <div class="v27-row">
            <button class="btn btn-primary" type="button" id="iaCopy">复制字符画</button>
            <button class="btn btn-secondary" type="button" id="iaDownload">下载 .txt</button>
            <button class="btn btn-ghost btn-sm" type="button" id="iaChange">更换图片</button>
            <span class="v27-note" id="iaStats"></span>
          </div>
          <pre class="v27-pre" id="iaOut" style="font-size:7px;line-height:1;letter-spacing:0;max-height:520px;white-space:pre;overflow:auto">选择图片后在这里生成字符画</pre>
          <div class="alert alert-info">提示：把字符画粘贴到深色背景的终端 / 聊天框效果更好，可勾选“反色”适配。</div>
        </div>
      </div>`;
    const err = $('#iaError', root), work = $('#iaWork', root), fileInput = $('#iaFile', root), zone = $('#iaZone', root);
    let img = null, fileName = 'image', ascii = '', busy = false, timer = 0;
    const RAMPS = { ascii: ' .:-=+*#%@', dense: ' .,:;i1tfLCG08@', blocks: ' ░▒▓█', braille: ' ⠁⠃⠇⠏⠟⠿⡿⣿' };
    function setLabels() {
      $('#iaColsVal', root).textContent = $('#iaCols', root).value;
      $('#iaContrastVal', root).textContent = Number($('#iaContrast', root).value).toFixed(1);
    }
    function generate() {
      if (!img || busy) return;
      busy = true;
      try {
        const cols = Math.max(20, Math.round(Number($('#iaCols', root).value) || 100));
        const scale = cols / img.naturalWidth;
        const rows = Math.max(1, Math.round(img.naturalHeight * scale * 0.5));
        const c = document.createElement('canvas'); c.width = cols; c.height = rows;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, cols, rows);
        const data = g.getImageData(0, 0, cols, rows).data;
        const ramp = RAMPS[$('#iaMode', root).value] || RAMPS.ascii;
        const contrast = Number($('#iaContrast', root).value) || 1;
        const invert = $('#iaInvert', root).checked;
        let lines = [];
        for (let y = 0; y < rows; y++) {
          let line = '';
          for (let x = 0; x < cols; x++) {
            const i = (y * cols + x) * 4;
            const r = data[i], gg = data[i + 1], b = data[i + 2], a = data[i + 3] / 255;
            let lum = (0.299 * r + 0.587 * gg + 0.114 * b) / 255;
            lum = lum * a + (1 - a);
            lum = d27Clamp((lum - 0.5) * contrast + 0.5, 0, 1);
            if (invert) lum = 1 - lum;
            const idx = Math.min(ramp.length - 1, Math.floor((1 - lum) * ramp.length));
            line += ramp[Math.max(0, idx)];
          }
          lines.push(line);
        }
        ascii = lines.join('\n');
        const out = $('#iaOut', root);
        out.textContent = ascii;
        out.style.fontSize = $('#iaMode', root).value === 'blocks' || $('#iaMode', root).value === 'braille' ? '10px' : '7px';
        out.style.lineHeight = '1';
        $('#iaStats', root).textContent = cols + ' × ' + rows + ' 字符 · ' + ascii.length + ' 字节';
        d27Err(err, '');
      } catch (e) { d27Err(err, e.message || '生成失败。'); }
      busy = false;
    }
    async function loadFile(f) {
      d27Err(err, '');
      try {
        img = await K.loadImageFile(f); fileName = f.name || 'image.png';
        work.hidden = false;
        $('#iaOut', root).textContent = '正在生成字符画…';
        generate();
      } catch (e) { d27Err(err, e.message); }
    }
    d27BindDrop(zone, fileInput, (fs) => loadFile(fs[0]), false);
    $('#iaPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#iaChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#iaMode', root).addEventListener('change', generate);
    $('#iaInvert', root).addEventListener('change', generate);
    $('#iaCols', root).addEventListener('input', () => { setLabels(); window.clearTimeout(timer); timer = window.setTimeout(generate, 160); });
    $('#iaContrast', root).addEventListener('input', () => { setLabels(); window.clearTimeout(timer); timer = window.setTimeout(generate, 160); });
    $('#iaCopy', root).addEventListener('click', () => ctx.copy(ascii || '', ascii ? '字符画已复制' : '请先选择图片'));
    $('#iaDownload', root).addEventListener('click', () => { if (!ascii) { ctx.toast('请先选择图片'); return; } ctx.download(fileName.replace(/\.[^.]+$/, '') + '-ascii.txt', ascii, 'text/plain;charset=utf-8'); });
    setLabels();
  };

  /* ---------- 图片像素化 ---------- */
  BT.pixelate = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="pxZone" tabindex="0" role="button" aria-label="选择或拖入图片">
          <input type="file" id="pxFile" accept="image/*" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入图片，一键变成复古像素风</strong>
          <span>块大小、色阶与复古调色板可调，导出 PNG 保持像素锐利</span>
          <button class="btn btn-primary btn-sm" type="button" id="pxPick">选择图片</button>
        </div>
        <div class="alert alert-error" id="pxError" hidden></div>
        <div id="pxWork" hidden class="v27-stack">
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="pxBlock">像素块大小 <span id="pxBlockVal">10</span></label><input id="pxBlock" type="range" min="2" max="40" step="1" value="10" style="width:150px"></div>
            <div class="field opt-field"><label class="field-label" for="pxLevels">色阶数量 <span id="pxLevelsVal">6</span></label><input id="pxLevels" type="range" min="2" max="16" step="1" value="6" style="width:150px"></div>
            <label class="switch" for="pxPalette"><input type="checkbox" id="pxPalette"><span class="switch-track" aria-hidden="true"></span><span>品牌复古调色板</span></label>
            <label class="switch" for="pxUpscale"><input type="checkbox" id="pxUpscale" checked><span class="switch-track" aria-hidden="true"></span><span>放大回原尺寸</span></label>
          </div>
          <div class="grid-2">
            <div class="result-box"><div class="result-head"><span class="result-title">原图</span><span class="hint" id="pxOrigMeta">—</span></div><div class="v27-preview-stage"><img id="pxOrig" alt="原图"></div></div>
            <div class="result-box"><div class="result-head"><span class="result-title">像素化预览</span><span class="hint" id="pxMeta">—</span></div><div class="v27-preview-stage"><canvas id="pxOut" style="max-height:360px;image-rendering:pixelated"></canvas></div></div>
          </div>
          <div class="v27-row"><button class="btn btn-primary" type="button" id="pxRun">下载像素风 PNG</button><button class="btn btn-ghost btn-sm" type="button" id="pxChange">更换图片</button><span class="v27-note" id="pxGridMeta"></span></div>
        </div>
      </div>`;
    const err = $('#pxError', root), work = $('#pxWork', root), fileInput = $('#pxFile', root), zone = $('#pxZone', root);
    let img = null, fileName = 'image', outCanvas = null, busy = false, timer = 0;
    const PALETTE = [[17, 17, 17], [248, 249, 248], [212, 255, 51], [124, 138, 106], [58, 58, 58], [184, 189, 170]];
    function nearestPalette(r, g, b) {
      let best = PALETTE[0], bd = Infinity;
      for (const p of PALETTE) {
        const d = (p[0] - r) * (p[0] - r) + (p[1] - g) * (p[1] - g) + (p[2] - b) * (p[2] - b);
        if (d < bd) { bd = d; best = p; }
      }
      return best;
    }
    function render() {
      if (!img || busy) return;
      busy = true;
      try {
        const block = Math.max(2, Math.round(Number($('#pxBlock', root).value) || 10));
        const levels = Math.max(2, Math.round(Number($('#pxLevels', root).value) || 6));
        const usePal = $('#pxPalette', root).checked;
        const upscale = $('#pxUpscale', root).checked;
        const sw = Math.max(1, Math.ceil(img.naturalWidth / block));
        const sh = Math.max(1, Math.ceil(img.naturalHeight / block));
        const small = document.createElement('canvas'); small.width = sw; small.height = sh;
        const sg = small.getContext('2d');
        sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = 'high';
        sg.drawImage(img, 0, 0, sw, sh);
        const sd = sg.getImageData(0, 0, sw, sh);
        const d = sd.data;
        const step = 255 / (levels - 1);
        for (let i = 0; i < d.length; i += 4) {
          let r = d[i], g = d[i + 1], b = d[i + 2];
          if (usePal) {
            const p = nearestPalette(r, g, b); r = p[0]; g = p[1]; b = p[2];
          } else {
            r = Math.round(Math.round(r / step) * step);
            g = Math.round(Math.round(g / step) * step);
            b = Math.round(Math.round(b / step) * step);
          }
          d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
        }
        sg.putImageData(sd, 0, 0);
        const out = document.createElement('canvas');
        if (upscale) { out.width = img.naturalWidth; out.height = img.naturalHeight; }
        else { out.width = sw; out.height = sh; }
        const og = out.getContext('2d');
        og.imageSmoothingEnabled = false;
        og.drawImage(small, 0, 0, sw, sh, 0, 0, out.width, out.height);
        outCanvas = out;
        const prev = $('#pxOut', root);
        prev.width = out.width; prev.height = out.height;
        prev.getContext('2d').drawImage(out, 0, 0);
        $('#pxMeta', root).textContent = out.width + ' × ' + out.height + ' px';
        $('#pxGridMeta', root).textContent = '原始像素网格：' + sw + ' × ' + sh + ' 格（每格 ' + block + ' px）' + (upscale ? ' · 最近邻放大回原尺寸' : ' · 输出小尺寸像素图');
      } catch (e) { d27Err(err, e.message || '像素化失败。'); }
      busy = false;
    }
    async function loadFile(f) {
      d27Err(err, '');
      try {
        img = await K.loadImageFile(f); fileName = f.name || 'image.png';
        work.hidden = false;
        $('#pxOrig', root).src = img.src;
        $('#pxOrigMeta', root).textContent = img.naturalWidth + ' × ' + img.naturalHeight + ' px';
        render();
      } catch (e) { d27Err(err, e.message); }
    }
    d27BindDrop(zone, fileInput, (fs) => loadFile(fs[0]), false);
    $('#pxPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#pxChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    ['pxBlock', 'pxLevels'].forEach((id) => {
      $('#' + id, root).addEventListener('input', () => {
        $('#' + id + 'Val', root).textContent = $('#' + id, root).value;
        window.clearTimeout(timer); timer = window.setTimeout(render, 120);
      });
    });
    $('#pxPalette', root).addEventListener('change', render);
    $('#pxUpscale', root).addEventListener('change', render);
    $('#pxRun', root).addEventListener('click', async () => {
      if (!outCanvas) { ctx.toast('请先选择图片'); return; }
      const blob = await K.canvasToBlob(outCanvas, 'image/png');
      ctx.download(fileName.replace(/\.[^.]+$/, '') + '-pixel.png', blob);
      ctx.toast('像素风图片已开始下载');
    });
  };

  /* ---------- 二维码美化 ---------- */
  BT.qrstyle = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="qr-layout">
          <div class="qr-form">
            <div class="field"><label class="field-label" for="qsText">二维码内容 <span>网址、文本或 Wi-Fi 配置</span></label><textarea class="textarea" id="qsText" maxlength="1200" spellcheck="false" placeholder="例如 https://cfi.ccwu.cc">https://cfi.ccwu.cc</textarea></div>
            <div class="opt-bar">
              <div class="field opt-field"><label class="field-label" for="qsDot">码点样式</label><select class="select select-sm" id="qsDot"><option value="square" selected>经典方块</option><option value="rounded">圆角方块</option><option value="dots">圆形点阵</option></select></div>
              <div class="field opt-field"><label class="field-label" for="qsEcc">纠错等级</label><select class="select select-sm" id="qsEcc"><option value="L">L · 7%</option><option value="M">M · 15%</option><option value="Q">Q · 25%</option><option value="H" selected>H · 30%</option></select></div>
              <div class="field opt-field"><label class="field-label" for="qsSize">导出尺寸</label><select class="select select-sm" id="qsSize"><option value="512" selected>512 px</option><option value="1024">1024 px</option><option value="2048">2048 px</option></select></div>
              <div class="field opt-field"><label class="field-label" for="qsFg">前景色</label><input class="color-picker" id="qsFg" type="color" value="#111111" aria-label="前景色"></div>
              <div class="field opt-field"><label class="field-label" for="qsBg">背景色</label><input class="color-picker" id="qsBg" type="color" value="#ffffff" aria-label="背景色"></div>
              <label class="switch" for="qsTrans"><input type="checkbox" id="qsTrans"><span class="switch-track" aria-hidden="true"></span><span>透明背景</span></label>
            </div>
            <div class="opt-bar">
              <div class="field opt-field" style="flex:1;min-width:160px"><label class="field-label" for="qsLabel">中心文字 / 短标签 <span>最多 6 字，建议 H 级纠错</span></label><input class="input input-sm" id="qsLabel" type="text" maxlength="6" placeholder="例如 BOX"></div>
              <div class="field opt-field"><label class="field-label" for="qsLabelBg">标签底色</label><input class="color-picker" id="qsLabelBg" type="color" value="#D4FF33" aria-label="标签底色"></div>
              <div class="field opt-field"><label class="field-label" for="qsLabelColor">标签文字色</label><input class="color-picker" id="qsLabelColor" type="color" value="#111111" aria-label="标签文字色"></div>
              <div class="field opt-field"><label class="field-label" for="qsQuiet">静区边距</label><select class="select select-sm" id="qsQuiet"><option value="2">2 模块</option><option value="4" selected>4 模块（推荐）</option><option value="6">6 模块</option></select></div>
            </div>
            <div class="panel-actions"><button class="btn btn-primary" type="button" id="qsRun">下载美化二维码 PNG</button><button class="btn btn-ghost btn-sm" type="button" id="qsPreset">套用品牌配色</button><span class="hint" id="qsMeta"></span></div>
          </div>
          <div class="qr-preview">
            <div class="v27-preview-stage" id="qsStage" style="min-height:280px;background:#fff"><canvas id="qsCanvas" style="max-height:280px"></canvas></div>
            <div class="alert alert-error" id="qsError" hidden style="margin-top:10px"></div>
            <div class="alert alert-info" style="margin-top:10px">中心标签会遮挡少量码点，请保持 H 级纠错并实测扫码；前景与背景对比度越高越易识别。</div>
          </div>
        </div>
      </div>`;
    const err = $('#qsError', root), canvas = $('#qsCanvas', root);
    let stageCanvas = null, current = null, timer = 0;
    function render() {
      d27Err(err, '');
      const text = $('#qsText', root).value.trim();
      if (!text) { $('#qsMeta', root).textContent = ''; $('#qsStage', root).innerHTML = '<span class="v27-note">输入内容后实时预览</span>'; return; }
      try {
        const ecc = $('#qsEcc', root).value;
        const m = d27QrMatrix(text, ecc);
        const dotStyle = $('#qsDot', root).value;
        const quiet = Math.max(0, Number($('#qsQuiet', root).value) || 4);
        const n = m.n, view = n + quiet * 2;
        const fg = $('#qsFg', root).value, bg = $('#qsBg', root).value, trans = $('#qsTrans', root).checked;
        const label = $('#qsLabel', root).value.trim();
        const labelBg = $('#qsLabelBg', root).value, labelFg = $('#qsLabelColor', root).value;
        // preview canvas: fit ~1000px
        const px = 1000;
        const cell = Math.floor(px / view);
        const size = view * cell;
        const c = document.createElement('canvas'); c.width = size; c.height = size;
        const g = c.getContext('2d');
        if (!trans) { g.fillStyle = bg; g.fillRect(0, 0, size, size); }
        g.fillStyle = fg;
        for (let r = 0; r < n; r++) {
          for (let col = 0; col < n; col++) {
            if (!m.isDark(r, col)) continue;
            const x = (col + quiet) * cell, y = (r + quiet) * cell;
            if (dotStyle === 'dots') {
              g.beginPath(); g.arc(x + cell / 2, y + cell / 2, cell * 0.43, 0, Math.PI * 2); g.fill();
            } else if (dotStyle === 'rounded') {
              const rad = cell * 0.28;
              g.beginPath();
              g.moveTo(x + rad, y); g.lineTo(x + cell - rad, y); g.quadraticCurveTo(x + cell, y, x + cell, y + rad);
              g.lineTo(x + cell, y + cell - rad); g.quadraticCurveTo(x + cell, y + cell, x + cell - rad, y + cell);
              g.lineTo(x + rad, y + cell); g.quadraticCurveTo(x, y + cell, x, y + cell - rad);
              g.lineTo(x, y + rad); g.quadraticCurveTo(x, y, x + rad, y); g.closePath(); g.fill();
            } else {
              g.fillRect(x, y, cell + 0.3, cell + 0.3);
            }
          }
        }
        if (label) {
          const lw = m.n * 0.5 * cell;
          const fontPx = Math.max(14, Math.round(lw * 0.42));
          g.font = '800 ' + fontPx + 'px "Space Grotesk", "Microsoft YaHei", sans-serif';
          const tw = g.measureText(label).width;
          const boxW = Math.min(m.n * cell * 0.72, Math.max(lw, tw + cell * 1.4));
          const boxH = Math.max(cell * 1.6, fontPx * 1.5);
          const bx = (size - boxW) / 2, by = (size - boxH) / 2;
          const rad = Math.min(boxH / 2, cell * 0.7);
          g.fillStyle = labelBg;
          g.beginPath();
          g.moveTo(bx + rad, by); g.lineTo(bx + boxW - rad, by); g.quadraticCurveTo(bx + boxW, by, bx + boxW, by + rad);
          g.lineTo(bx + boxW, by + boxH - rad); g.quadraticCurveTo(bx + boxW, by + boxH, bx + boxW - rad, by + boxH);
          g.lineTo(bx + rad, by + boxH); g.quadraticCurveTo(bx, by + boxH, bx, by + boxH - rad);
          g.lineTo(bx, by + rad); g.quadraticCurveTo(bx, by, bx + rad, by); g.closePath(); g.fill();
          g.strokeStyle = '#111111'; g.lineWidth = Math.max(1, cell * 0.12); g.stroke();
          g.fillStyle = labelFg; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(label, size / 2, size / 2 + fontPx * 0.04);
        }
        stageCanvas = c;
        canvas.width = size; canvas.height = size;
        const pg = canvas.getContext('2d'); pg.clearRect(0, 0, size, size); pg.drawImage(c, 0, 0);
        current = { n: n, m: m, ecc: ecc, cell: cell, label: label };
        $('#qsMeta', root).textContent = n + ' × ' + n + ' 模块 · ' + n + ' 版本编码 · 当前 ' + size + ' px';
      } catch (e) {
        stageCanvas = null;
        d27Err(err, '生成失败：内容可能过长，请缩短内容或把纠错降到 L。');
      }
    }
    function exportCanvas() {
      if (!current) throw new Error('请先输入二维码内容。');
      const target = Number($('#qsSize', root).value) || 512;
      const m = current.m, ecc = current.ecc, dotStyle = $('#qsDot', root).value;
      const quiet = Math.max(0, Number($('#qsQuiet', root).value) || 4);
      const view = m.n + quiet * 2;
      const cell = Math.max(2, Math.floor(target / view));
      const size = view * cell;
      const c = document.createElement('canvas'); c.width = size; c.height = size;
      const g = c.getContext('2d');
      const fg = $('#qsFg', root).value, bg = $('#qsBg', root).value, trans = $('#qsTrans', root).checked;
      if (!trans) { g.fillStyle = bg; g.fillRect(0, 0, size, size); }
      g.fillStyle = fg;
      for (let r = 0; r < m.n; r++) {
        for (let col = 0; col < m.n; col++) {
          if (!m.isDark(r, col)) continue;
          const x = (col + quiet) * cell, y = (r + quiet) * cell;
          if (dotStyle === 'dots') { g.beginPath(); g.arc(x + cell / 2, y + cell / 2, cell * 0.43, 0, Math.PI * 2); g.fill(); }
          else if (dotStyle === 'rounded') {
            const rad = cell * 0.28;
            g.beginPath(); g.moveTo(x + rad, y); g.lineTo(x + cell - rad, y); g.quadraticCurveTo(x + cell, y, x + cell, y + rad);
            g.lineTo(x + cell, y + cell - rad); g.quadraticCurveTo(x + cell, y + cell, x + cell - rad, y + cell);
            g.lineTo(x + rad, y + cell); g.quadraticCurveTo(x, y + cell, x, y + cell - rad);
            g.lineTo(x, y + rad); g.quadraticCurveTo(x, y, x + rad, y); g.closePath(); g.fill();
          } else { g.fillRect(x, y, cell + 0.3, cell + 0.3); }
        }
      }
      if (current.label) {
        const label = current.label;
        const lw = m.n * 0.5 * cell;
        const fontPx = Math.max(14, Math.round(lw * 0.42));
        g.font = '800 ' + fontPx + 'px "Space Grotesk", "Microsoft YaHei", sans-serif';
        const tw = g.measureText(label).width;
        const boxW = Math.min(m.n * cell * 0.72, Math.max(lw, tw + cell * 1.4));
        const boxH = Math.max(cell * 1.6, fontPx * 1.5);
        const bx = (size - boxW) / 2, by = (size - boxH) / 2;
        const rad = Math.min(boxH / 2, cell * 0.7);
        g.fillStyle = $('#qsLabelBg', root).value;
        g.beginPath(); g.moveTo(bx + rad, by); g.lineTo(bx + boxW - rad, by); g.quadraticCurveTo(bx + boxW, by, bx + boxW, by + rad);
        g.lineTo(bx + boxW, by + boxH - rad); g.quadraticCurveTo(bx + boxW, by + boxH, bx + boxW - rad, by + boxH);
        g.lineTo(bx + rad, by + boxH); g.quadraticCurveTo(bx, by + boxH, bx, by + boxH - rad);
        g.lineTo(bx, by + rad); g.quadraticCurveTo(bx, by, bx + rad, by); g.closePath(); g.fill();
        g.strokeStyle = '#111111'; g.lineWidth = Math.max(1, cell * 0.12); g.stroke();
        g.fillStyle = $('#qsLabelColor', root).value; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(label, size / 2, size / 2 + fontPx * 0.04);
      }
      return c;
    }
    ['qsText', 'qsLabel'].forEach((id) => $('#' + id, root).addEventListener('input', () => { window.clearTimeout(timer); timer = window.setTimeout(render, 180); }));
    ['qsDot', 'qsEcc', 'qsSize', 'qsFg', 'qsBg', 'qsTrans', 'qsQuiet', 'qsLabelBg', 'qsLabelColor'].forEach((id) => $('#' + id, root).addEventListener('change', render));
    $('#qsPreset', root).addEventListener('click', () => { $('#qsFg', root).value = '#111111'; $('#qsBg', root).value = '#D4FF33'; $('#qsDot', root).value = 'rounded'; $('#qsTrans', root).checked = false; render(); });
    $('#qsRun', root).addEventListener('click', async () => {
      try {
        const c = exportCanvas();
        const blob = await K.canvasToBlob(c, 'image/png');
        ctx.download('qr-styled-' + c.width + '.png', blob);
        ctx.toast('二维码已开始下载（' + c.width + ' × ' + c.height + '）');
      } catch (e) { d27Err(err, e.message); }
    });
    render();
  };

  /* ---------- 二维码扫描 ---------- */
  BT.qrscan = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="qrscZone" tabindex="0" role="button" aria-label="选择或拖入二维码图片">
          <input type="file" id="qrscFile" accept="image/*" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择、拖入或粘贴二维码图片，在本地识别内容</strong>
          <span>使用 jsQR 识别，图片不上传；支持常见网址、文本、Wi-Fi、名片二维码</span>
          <div class="v27-row" style="justify-content:center"><button class="btn btn-primary btn-sm" type="button" id="qrscPick">选择图片</button><button class="btn btn-ghost btn-sm" type="button" id="qrscPaste">从剪贴板读取</button></div>
        </div>
        <div class="alert alert-error" id="qrscError" hidden></div>
        <div id="qrscWork" hidden class="v27-stack">
          <div class="grid-2">
            <div class="result-box"><div class="result-head"><span class="result-title">图片预览</span><span class="hint" id="qrscImgMeta">—</span></div><div class="v27-preview-stage"><canvas id="qrscCanvas" style="max-height:300px"></canvas></div></div>
            <div class="result-box"><div class="result-head"><span class="result-title">识别结果</span><span class="hint" id="qrscType"></span></div>
              <div class="v27-stack">
                <pre class="v27-pre" id="qrscResult" style="max-height:170px;white-space:pre-wrap">—</pre>
                <div class="v27-row">
                  <button class="btn btn-primary btn-sm" type="button" id="qrscCopy">复制内容</button>
                  <a class="btn btn-secondary btn-sm" id="qrscOpen" target="_blank" rel="noopener noreferrer" hidden>在新标签打开链接</a>
                  <button class="btn btn-ghost btn-sm" type="button" id="qrscChange">换一张</button>
                </div>
                <div class="v27-note" id="qrscDetail"></div>
              </div>
            </div>
          </div>
          <div class="alert alert-info">若识别失败：确保二维码完整、清晰、对比度足够；可以把图片裁剪放大后重试。摄像头扫码未启用，本工具只读取图片。</div>
        </div>
      </div>`;
    const err = $('#qrscError', root), work = $('#qrscWork', root), fileInput = $('#qrscFile', root), zone = $('#qrscZone', root), canvas = $('#qrscCanvas', root);
    let lastText = '';
    function classify(text) {
      const s = String(text || '');
      if (/^https?:\/\//i.test(s)) return { type: '网址链接', detail: '可以直接在新标签页打开；请确认来源可信。', open: s };
      if (/^WIFI:/i.test(s)) {
        const get = (k) => { const m = s.match(new RegExp('(?:^|;)' + k + ':((?:\\\\.|[^;])*)', 'i')); return m ? m[1].replace(/\\(.)/g, '$1') : ''; };
        return { type: 'Wi-Fi 配置', detail: '网络名（SSID）：' + (get('S') || '—') + ' · 加密：' + (get('T') || '—') + ' · 密码：' + (get('P') || '（无）'), open: '' };
      }
      if (/^BEGIN:VCARD/i.test(s)) return { type: '联系人名片 vCard', detail: '包含姓名、电话、邮箱等联系人信息。', open: '' };
      if (/^mailto:/i.test(s)) return { type: '邮件地址', detail: s.replace(/^mailto:/i, ''), open: '' };
      if (/^tel:/i.test(s)) return { type: '电话号码', detail: s.replace(/^tel:/i, ''), open: '' };
      if (/^SMSTO:/i.test(s)) return { type: '短信', detail: s.slice(6), open: '' };
      return { type: '纯文本', detail: '共 ' + s.length + ' 个字符。', open: '' };
    }
    async function decodeFile(file) {
      d27Err(err, '');
      if (!/^image\//.test(file.type || '')) { d27Err(err, '请选择图片文件。'); return; }
      try {
        if (typeof window.jsQR !== 'function') throw new Error('二维码识别组件尚未加载，请刷新页面重试。');
        const img = await K.loadImageFile(file);
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
        canvas.width = w; canvas.height = h;
        const g = canvas.getContext('2d', { willReadFrequently: true });
        g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
        g.drawImage(img, 0, 0, w, h);
        const imageData = g.getImageData(0, 0, w, h);
        let code = window.jsQR(imageData.data, w, h, { inversionAttempts: 'attemptBoth' });
        if (!code) {
          // try 2x upscale for small QR images
          const big = document.createElement('canvas'); big.width = w * 2; big.height = h * 2;
          const bg = big.getContext('2d', { willReadFrequently: true });
          bg.imageSmoothingEnabled = false; bg.fillStyle = '#fff'; bg.fillRect(0, 0, big.width, big.height);
          bg.drawImage(img, 0, 0, big.width, big.height);
          const d2 = bg.getImageData(0, 0, big.width, big.height);
          const code2 = window.jsQR(d2.data, big.width, big.height, { inversionAttempts: 'attemptBoth' });
          if (code2) { code = code2; }
        }
        work.hidden = false;
        $('#qrscImgMeta', root).textContent = img.naturalWidth + ' × ' + img.naturalHeight + ' · ' + K.fmtBytes(file.size);
        if (!code) {
          lastText = '';
          $('#qrscResult', root).textContent = '未识别到二维码';
          $('#qrscType', root).textContent = '';
          $('#qrscDetail', root).textContent = '请尝试更换更清晰、完整的图片，或裁剪到二维码区域后再试。';
          $('#qrscOpen', root).hidden = true;
          d27Err(err, '没有在这个图片里识别到二维码。');
          return;
        }
        // draw location outline on preview canvas
        const loc = code.location;
        g.strokeStyle = '#111111'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(loc.topLeftCorner.x, loc.topLeftCorner.y); g.lineTo(loc.topRightCorner.x, loc.topRightCorner.y); g.lineTo(loc.bottomRightCorner.x, loc.bottomRightCorner.y); g.lineTo(loc.bottomLeftCorner.x, loc.bottomLeftCorner.y); g.closePath(); g.stroke();
        g.strokeStyle = '#D4FF33'; g.lineWidth = 2; g.stroke();
        lastText = code.data;
        const info = classify(code.data);
        $('#qrscType', root).textContent = info.type;
        $('#qrscResult', root).textContent = code.data;
        $('#qrscDetail', root).textContent = info.detail + ' · 纠错版本：' + (code.version || '—');
        const openBtn = $('#qrscOpen', root);
        if (info.open) { openBtn.href = info.open; openBtn.hidden = false; } else { openBtn.hidden = true; openBtn.removeAttribute('href'); }
      } catch (e) { d27Err(err, e.message || '识别失败。'); }
    }
    async function readClipboard() {
      d27Err(err, '');
      try {
        if (!navigator.clipboard || !navigator.clipboard.read) throw new Error('当前浏览器不支持读取剪贴板图片，请直接选择或拖入图片。');
        const items = await navigator.clipboard.read();
        for (const it of items) {
          const type = it.types.find((t) => t.startsWith('image/'));
          if (type) { const blob = await it.getType(type); await decodeFile(new File([blob], 'clipboard.' + type.split('/')[1], { type })); return; }
        }
        throw new Error('剪贴板里没有图片，请先复制一张二维码图片。');
      } catch (e) { d27Err(err, e.message || '读取剪贴板失败。'); }
    }
    d27BindDrop(zone, fileInput, (fs) => decodeFile(fs[0]), false);
    $('#qrscPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#qrscChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#qrscPaste', root).addEventListener('click', readClipboard);
    $('#qrscCopy', root).addEventListener('click', () => ctx.copy(lastText || '', lastText ? '识别内容已复制' : '暂无内容可复制'));
  };

  /* ---------- 二维码名片 ---------- */
  BT.qrcard = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="qr-layout">
          <div class="qr-form">
            <div class="v27-grid-2">
              <div class="field"><label class="field-label" for="qcName">姓名 <span>必填</span></label><input class="input" id="qcName" type="text" value="张三" maxlength="40"></div>
              <div class="field"><label class="field-label" for="qcOrg">公司 / 组织</label><input class="input" id="qcOrg" type="text" placeholder="例如 cfi.ccwu.cc" maxlength="60"></div>
              <div class="field"><label class="field-label" for="qcTitle">职位</label><input class="input" id="qcTitle" type="text" placeholder="例如 全栈工程师" maxlength="40"></div>
              <div class="field"><label class="field-label" for="qcPhone">手机 / 电话</label><input class="input" id="qcPhone" type="tel" placeholder="13800138000" maxlength="40"></div>
              <div class="field"><label class="field-label" for="qcEmail">邮箱</label><input class="input" id="qcEmail" type="email" placeholder="hello@example.com" maxlength="80"></div>
              <div class="field"><label class="field-label" for="qcUrl">网址</label><input class="input" id="qcUrl" type="url" placeholder="https://cfi.ccwu.cc" maxlength="120"></div>
              <div class="field" style="grid-column:1/-1"><label class="field-label" for="qcAddr">地址</label><input class="input" id="qcAddr" type="text" placeholder="城市 / 街道" maxlength="100"></div>
              <div class="field" style="grid-column:1/-1"><label class="field-label" for="qcNote">备注</label><input class="input" id="qcNote" type="text" placeholder="一句话介绍或备注" maxlength="100"></div>
            </div>
            <div class="opt-bar">
              <div class="field opt-field"><label class="field-label" for="qcSize">二维码尺寸</label><select class="select select-sm" id="qcSize"><option value="512" selected>512 px</option><option value="1024">1024 px</option></select></div>
              <div class="field opt-field"><label class="field-label" for="qcFg">前景色</label><input class="color-picker" id="qcFg" type="color" value="#111111" aria-label="前景色"></div>
              <div class="field opt-field"><label class="field-label" for="qcBg">背景色</label><input class="color-picker" id="qcBg" type="color" value="#ffffff" aria-label="背景色"></div>
            </div>
            <div class="panel-actions">
              <button class="btn btn-primary" type="button" id="qcGen">生成二维码名片</button>
              <button class="btn btn-secondary btn-sm" type="button" id="qcPng" disabled>下载 PNG</button>
              <button class="btn btn-ghost btn-sm" type="button" id="qcVcf" disabled>下载 .vcf</button>
            </div>
            <div class="alert alert-error" id="qcError" hidden></div>
          </div>
          <div class="qr-preview">
            <div class="v27-preview-stage" id="qcStage" style="min-height:280px"><span class="v27-note">填写信息后生成二维码名片</span></div>
            <div class="result-box" style="margin-top:10px"><div class="result-head"><span class="result-title">vCard 内容预览</span><span class="hint" id="qcMeta"></span></div><pre class="v27-pre" id="qcOut" style="max-height:210px">—</pre></div>
          </div>
        </div>
      </div>`;
    const err = $('#qcError', root);
    let lastCanvas = null, lastVcard = '', lastText = '';
    function escV(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;'); }
    function buildVcard() {
      const name = $('#qcName', root).value.trim();
      if (!name) throw new Error('请至少填写姓名。');
      const org = $('#qcOrg', root).value.trim(), title = $('#qcTitle', root).value.trim(), phone = $('#qcPhone', root).value.trim();
      const email = $('#qcEmail', root).value.trim(), url = $('#qcUrl', root).value.trim(), addr = $('#qcAddr', root).value.trim(), note = $('#qcNote', root).value.trim();
      const lines = ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + escV(name) + ';;;;', 'FN:' + escV(name)];
      if (org) lines.push('ORG:' + escV(org));
      if (title) lines.push('TITLE:' + escV(title));
      if (phone) lines.push('TEL;TYPE=CELL:' + escV(phone));
      if (email) lines.push('EMAIL;TYPE=INTERNET:' + escV(email));
      if (url) lines.push('URL:' + escV(url));
      if (addr) lines.push('ADR;TYPE=WORK:;;' + escV(addr) + ';;;;');
      if (note) lines.push('NOTE:' + escV(note));
      lines.push('END:VCARD');
      return lines.join('\r\n');
    }
    function generate() {
      d27Err(err, '');
      try {
        const vcard = buildVcard();
        const m = d27QrMatrix(vcard, 'M');
        const quiet = 4, view = m.n + quiet * 2;
        const size = 1024, cell = Math.floor(size / view), px = view * cell;
        const c = document.createElement('canvas'); c.width = px; c.height = px;
        const g = c.getContext('2d');
        g.fillStyle = $('#qcBg', root).value; g.fillRect(0, 0, px, px);
        g.fillStyle = $('#qcFg', root).value;
        for (let r = 0; r < m.n; r++) for (let col = 0; col < m.n; col++) if (m.isDark(r, col)) g.fillRect((col + quiet) * cell, (r + quiet) * cell, cell + 0.3, cell + 0.3);
        lastCanvas = c; lastVcard = vcard; lastText = vcard;
        const stage = $('#qcStage', root); stage.innerHTML = ''; stage.appendChild(c);
        c.style.maxHeight = '280px'; c.style.width = 'auto';
        $('#qcOut', root).textContent = vcard;
        $('#qcMeta', root).textContent = m.n + ' × ' + m.n + ' 模块 · 纠错 M';
        $('#qcPng', root).disabled = false; $('#qcVcf', root).disabled = false;
      } catch (e) {
        lastCanvas = null;
        d27Err(err, e.message || '生成失败，内容可能过长。');
      }
    }
    ['qcName', 'qcOrg', 'qcTitle', 'qcPhone', 'qcEmail', 'qcUrl', 'qcAddr', 'qcNote', 'qcFg', 'qcBg'].forEach((id) => $('#' + id, root).addEventListener('input', K.debounce(generate, 220)));
    $('#qcGen', root).addEventListener('click', generate);
    $('#qcPng', root).addEventListener('click', async () => {
      if (!lastCanvas) return;
      try {
        const target = Number($('#qcSize', root).value) || 512;
        const out = document.createElement('canvas'); out.width = target; out.height = target;
        const g = out.getContext('2d'); g.imageSmoothingEnabled = false;
        g.drawImage(lastCanvas, 0, 0, target, target);
        const blob = await K.canvasToBlob(out, 'image/png');
        const base = ($('#qcName', root).value.trim() || 'contact').replace(/[\\/:*?"<>|]+/g, '_');
        ctx.download(base + '-vcard-qr.png', blob);
        ctx.toast('二维码名片已开始下载');
      } catch (e) { d27Err(err, e.message); }
    });
    $('#qcVcf', root).addEventListener('click', () => {
      if (!lastVcard) return;
      const base = ($('#qcName', root).value.trim() || 'contact').replace(/[\\/:*?"<>|]+/g, '_');
      ctx.download(base + '.vcf', lastVcard, 'text/vcard;charset=utf-8');
      ctx.toast('.vcf 联系人文件已开始下载');
    });
    generate();
  };

  /* ---------- GIF 分解 ---------- */
  BT.gifsplit = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="gsZone" tabindex="0" role="button" aria-label="选择或拖入 GIF 动图">
          <input type="file" id="gsFile" accept="image/gif,.gif" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入 GIF 动图，拆成逐帧 PNG</strong>
          <span>使用 omggif 逐帧解码，支持预览、单帧下载与 ZIP 打包</span>
          <button class="btn btn-primary btn-sm" type="button" id="gsPick">选择 GIF</button>
        </div>
        <div class="alert alert-error" id="gsError" hidden></div>
        <div id="gsWork" hidden class="v27-stack">
          <div class="v27-row-between">
            <div class="v27-row"><span class="v27-tag v27-tag-acid" id="gsMeta">—</span><span class="v27-note" id="gsInfo"></span></div>
            <div class="v27-row">
              <button class="btn btn-primary btn-sm" type="button" id="gsZip">打包下载全部 PNG (ZIP)</button>
              <button class="btn btn-ghost btn-sm" type="button" id="gsChange">更换 GIF</button>
            </div>
          </div>
          <div class="v27-thumb-grid" id="gsGrid"></div>
          <div class="v27-note" id="gsHint"></div>
        </div>
      </div>`;
    const err = $('#gsError', root), work = $('#gsWork', root), fileInput = $('#gsFile', root), zone = $('#gsZone', root), grid = $('#gsGrid', root);
    let frames = [], zipBlob = null, base = 'gif', busy = false;
    async function loadFile(file) {
      d27Err(err, '');
      if (!/gif/i.test(file.name) && file.type !== 'image/gif') { d27Err(err, '请选择 GIF 文件。'); return; }
      busy = true;
      frames.forEach((f) => URL.revokeObjectURL(f.url)); frames = []; zipBlob = null;
      work.hidden = false;
      $('#gsGrid', root).innerHTML = '<div class="v27-note"><span class="v27-spinner"></span> 正在解析 GIF…</div>';
      try {
        if (typeof window.GifReader !== 'function') throw new Error('GIF 组件尚未加载，请刷新页面重试。');
        const buf = await K.readAsArrayBuffer(file);
        const bytes = new Uint8Array(buf);
        const reader = new window.GifReader(bytes);
        const w = reader.width, h = reader.height, count = reader.numFrames();
        if (!count) throw new Error('GIF 中没有可解码的帧。');
        base = (file.name || 'animation.gif').replace(/\.[^.]+$/, '') || 'animation';
        const limit = Math.min(count, 80);
        const pixels = new Uint8ClampedArray(w * h * 4);
        let totalDelay = 0;
        for (let i = 0; i < Math.min(count, 500); i++) {
          try { totalDelay += reader.frameInfo(i).delay || 0; } catch (e) { /* ignore */ }
        }
        for (let i = 0; i < limit; i++) {
          reader.decodeAndBlitFrameRGBA(i, pixels);
          const c = document.createElement('canvas'); c.width = w; c.height = h;
          const g = c.getContext('2d');
          const id = new ImageData(new Uint8ClampedArray(pixels), w, h);
          g.putImageData(id, 0, 0);
          const blob = await K.canvasToBlob(c, 'image/png');
          const info = reader.frameInfo(i);
          const f = { i: i + 1, name: base + '-frame-' + String(i + 1).padStart(3, '0') + '.png', blob, url: URL.createObjectURL(blob), delay: info.delay || 0, w: w, h: h };
          frames.push(f);
        }
        $('#gsMeta', root).textContent = file.name + ' · ' + w + ' × ' + h + ' px · 共 ' + count + ' 帧';
        $('#gsInfo', root).textContent = 'GIF 编码循环：' + (reader.loopCount() === 0 ? '无限循环' : reader.loopCount()) + ' · 平均帧延迟约 ' + (count ? Math.round(totalDelay / count * 10) : 0) + ' ms · 已解码 ' + limit + ' 帧';
        grid.innerHTML = frames.map((f, idx) => `
          <div class="v27-thumb">
            <img src="${f.url}" alt="第 ${f.i} 帧" style="object-fit:contain">
            <div class="v27-thumb-meta"><span>#${String(f.i).padStart(2, '0')} · ${f.delay * 10} ms</span><span>${f.w}×${f.h}</span></div>
            <button class="btn btn-ghost btn-sm" type="button" data-gsdl="${idx}">下载 PNG</button>
          </div>`).join('');
        $('#gsHint', root).textContent = count > limit ? '注意：为保持浏览器流畅，只解码并展示前 ' + limit + ' 帧（共 ' + count + ' 帧）；ZIP 也只包含前 ' + limit + ' 帧。' : '每一帧均已转换为 PNG，可单张下载或打包 ZIP。';
      } catch (e) {
        frames = [];
        d27Err(err, e.message || 'GIF 解析失败，文件可能已损坏。');
        grid.innerHTML = '';
      }
      busy = false;
    }
    d27BindDrop(zone, fileInput, (fs) => loadFile(fs[0]), false);
    $('#gsPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#gsChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    grid.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-gsdl]') : null;
      if (!b) return;
      const f = frames[Number(b.dataset.gsdl)];
      if (f) ctx.download(f.name, f.blob);
    });
    $('#gsZip', root).addEventListener('click', async () => {
      if (!frames.length || busy) { ctx.toast('请先选择 GIF'); return; }
      d27Err(err, '');
      const btn = $('#gsZip', root);
      btn.innerHTML = '<span class="v27-spinner"></span> 打包中…';
      try {
        if (typeof window.JSZip !== 'function') throw new Error('ZIP 组件未加载，请刷新页面重试。');
        if (!zipBlob) {
          const zip = new window.JSZip();
          frames.forEach((f) => zip.file(f.name, f.blob));
          zipBlob = await zip.generateAsync({ type: 'blob' });
        }
        ctx.download(base + '-frames.zip', zipBlob);
        ctx.toast('已开始下载 ZIP（' + frames.length + ' 帧）');
      } catch (e) { d27Err(err, e.message || '打包失败。'); }
      btn.textContent = '打包下载全部 PNG (ZIP)';
    });
  };

  /* ---------- GIF 合成 ---------- */
  BT.gifmake = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="gmZone" tabindex="0" role="button" aria-label="选择或拖入多张图片">
          <input type="file" id="gmFile" accept="image/*" multiple hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入多张图片，按顺序合成为 GIF 动图</strong>
          <span>支持 JPG / PNG / WebP 等，统一尺寸与帧间隔，纯本地编码</span>
          <button class="btn btn-primary btn-sm" type="button" id="gmPick">选择图片</button>
        </div>
        <div class="alert alert-error" id="gmError" hidden></div>
        <div id="gmWork" hidden class="v27-stack">
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="gmDelay">帧间隔（ms） <span id="gmDelayVal">300</span></label><input id="gmDelay" type="range" min="50" max="2000" step="50" value="300" style="width:150px"></div>
            <div class="field opt-field"><label class="field-label" for="gmWidth">最大宽度</label><select class="select select-sm" id="gmWidth"><option value="240">240 px</option><option value="320" selected>320 px</option><option value="480">480 px</option><option value="640">640 px</option><option value="0">保持原尺寸（最大 800）</option></select></div>
            <div class="field opt-field"><label class="field-label" for="gmLoop">循环次数</label><select class="select select-sm" id="gmLoop"><option value="0" selected>无限循环</option><option value="1">播放 1 次</option><option value="3">播放 3 次</option><option value="5">播放 5 次</option></select></div>
            <div class="field opt-field"><label class="field-label" for="gmFit">画面适配</label><select class="select select-sm" id="gmFit"><option value="contain" selected>完整显示（补白）</option><option value="cover">居中裁剪铺满</option></select></div>
            <div class="field opt-field"><label class="field-label" for="gmBg">补白背景</label><input class="color-picker" id="gmBg" type="color" value="#ffffff" aria-label="背景色"></div>
          </div>
          <div class="panel-row">
            <div class="v27-row"><span class="v27-tag v27-tag-acid" id="gmCount">0 张图片</span><span class="v27-note" id="gmMeta"></span></div>
            <div class="v27-row"><button class="btn btn-ghost btn-sm" type="button" id="gmAdd">继续添加</button><button class="btn btn-ghost btn-sm" type="button" id="gmClear">清空</button></div>
          </div>
          <ul class="v27-list" id="gmList"></ul>
          <div class="v27-row"><button class="btn btn-primary" type="button" id="gmRun">合成 GIF 并下载</button><span class="v27-note">所有帧使用统一画布尺寸；建议一次不超过 40 帧、单边不超过 640px。</span></div>
          <div class="result-box" id="gmResult" hidden>
            <div class="result-head"><span class="result-title">GIF 已生成</span><span class="hint" id="gmResultMeta"></span></div>
            <div class="v27-preview-stage" style="margin-bottom:10px"><img id="gmPreview" alt="GIF 预览"></div>
            <div class="panel-actions"><button class="btn btn-secondary btn-sm" type="button" id="gmAgain">再次下载</button></div>
          </div>
        </div>
      </div>`;
    const err = $('#gmError', root), work = $('#gmWork', root), fileInput = $('#gmFile', root), zone = $('#gmZone', root), listEl = $('#gmList', root);
    let items = [], busy = false, lastBlob = null, previewUrl = '';
    const PALETTE = (() => {
      const p = [];
      const lv = [0, 51, 102, 153, 204, 255];
      for (let r = 0; r < 6; r++) for (let g = 0; g < 6; g++) for (let b = 0; b < 6; b++) p.push((255 << 24) | (r * 51 << 16) | (g * 51 << 8) | (b * 51));
      while (p.length < 256) p.push(0xff000000);
      return p;
    })();
    function render() {
      $('#gmCount', root).textContent = items.length + ' 张图片';
      $('#gmMeta', root).textContent = items.length ? items.slice(0, 4).map((it) => it.name).join('、') + (items.length > 4 ? ' 等' : '') : '';
      listEl.innerHTML = items.map((it, i) => `
        <li class="v27-item">
          <span class="v27-tag">${i + 1}</span>
          <div class="v27-item-main"><span class="v27-item-title">${esc(it.name)}</span><span class="v27-item-sub">${it.w} × ${it.h} px · ${K.fmtBytes(it.file.size)}</span></div>
          <div class="v27-item-actions">
            <button class="v27-icon-btn" type="button" data-act="up" data-i="${i}" ${i === 0 ? 'disabled' : ''}>↑</button>
            <button class="v27-icon-btn" type="button" data-act="down" data-i="${i}" ${i === items.length - 1 ? 'disabled' : ''}>↓</button>
            <button class="v27-icon-btn" type="button" data-act="del" data-i="${i}">✕</button>
          </div>
        </li>`).join('');
      $('#gmRun', root).disabled = items.length < 2 || busy;
      if (!items.length) work.hidden = true;
    }
    async function addFiles(files) {
      d27Err(err, '');
      for (const f of files) {
        if (!/^image\//.test(f.type || '')) { ctx.toast('已跳过非图片文件：' + f.name); continue; }
        if (items.length >= 40) { d27Err(err, '最多建议 40 帧，已忽略多余文件。'); break; }
        try { const img = await K.loadImageFile(f); items.push({ file: f, name: f.name, img, w: img.naturalWidth, h: img.naturalHeight }); }
        catch (e) { d27Err(err, f.name + '：' + e.message); }
      }
      if (items.length) work.hidden = false;
      render();
    }
    function encodeGif(canvases, w, h, delayCs, loop) {
      if (typeof window.GifWriter !== 'function') throw new Error('GIF 组件尚未加载，请刷新页面重试。');
      const indexed = new Uint8Array(w * h);
      const factors = [1.1, 2, 3.5, 6];
      let lastErr = null;
      for (const factor of factors) {
        try {
          const buf = new Uint8Array(Math.ceil(2048 + canvases.length * w * h * factor));
          const writer = new window.GifWriter(buf, w, h, { loop: loop, palette: PALETTE });
          for (const c of canvases) {
            const d = c.getContext('2d').getImageData(0, 0, w, h).data;
            for (let i = 0, p = 0; i < d.length; i += 4, p++) {
              const ri = Math.round(d[i] / 51), gi = Math.round(d[i + 1] / 51), bi = Math.round(d[i + 2] / 51);
              indexed[p] = ri * 36 + gi * 6 + bi;
            }
            writer.addFrame(0, 0, w, h, indexed, { delay: delayCs });
          }
          const end = writer.end();
          return buf.slice(0, end);
        } catch (e) { lastErr = e; }
      }
      throw new Error('GIF 编码失败：' + (lastErr && lastErr.message ? lastErr.message : '内存不足'));
    }
    d27BindDrop(zone, fileInput, addFiles, true);
    $('#gmPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#gmAdd', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#gmClear', root).addEventListener('click', () => { items = []; lastBlob = null; work.hidden = true; render(); });
    listEl.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-act]') : null;
      if (!b) return;
      const i = Number(b.dataset.i), act = b.dataset.act;
      if (act === 'del') items.splice(i, 1);
      if (act === 'up' && i > 0) { const t = items[i - 1]; items[i - 1] = items[i]; items[i] = t; }
      if (act === 'down' && i < items.length - 1) { const t = items[i + 1]; items[i + 1] = items[i]; items[i] = t; }
      if (!items.length) work.hidden = true;
      render();
    });
    $('#gmDelay', root).addEventListener('input', () => { $('#gmDelayVal', root).textContent = $('#gmDelay', root).value; });
    $('#gmRun', root).addEventListener('click', async () => {
      if (items.length < 2 || busy) return;
      busy = true;
      d27Err(err, '');
      const btn = $('#gmRun', root);
      btn.innerHTML = '<span class="v27-spinner"></span> 编码中…';
      try {
        const maxW = Number($('#gmWidth', root).value) || 0;
        const first = items[0];
        let baseW = maxW || Math.min(800, Math.max(first.w, ...items.map((x) => x.w)));
        let scale = baseW / Math.max(...items.map((x) => x.w));
        const w = Math.max(2, Math.round(Math.max(...items.map((x) => x.w)) * scale));
        // use first image aspect for canvas, others fit
        const h = Math.max(2, Math.round(Math.max(...items.map((x) => x.h)) * scale));
        if (w > 800 || h > 800) throw new Error('尺寸过大，请降低最大宽度或减少高分辨率图片。');
        const fit = $('#gmFit', root).value, bg = $('#gmBg', root).value;
        const canvases = items.map((it) => {
          const c = document.createElement('canvas'); c.width = w; c.height = h;
          const g = c.getContext('2d');
          g.fillStyle = bg; g.fillRect(0, 0, w, h);
          const s = fit === 'cover' ? Math.max(w / it.w, h / it.h) : Math.min(w / it.w, h / it.h);
          const dw = it.w * s, dh = it.h * s;
          g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
          g.drawImage(it.img, (w - dw) / 2, (h - dh) / 2, dw, dh);
          return c;
        });
        const delayMs = Math.max(50, Math.round(Number($('#gmDelay', root).value) || 300));
        const delayCs = Math.max(2, Math.round(delayMs / 10));
        const loop = Math.max(0, Math.round(Number($('#gmLoop', root).value) || 0));
        const bytes = encodeGif(canvases, w, h, delayCs, loop);
        lastBlob = new Blob([bytes], { type: 'image/gif' });
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = URL.createObjectURL(lastBlob);
        const imgEl = $('#gmPreview', root); imgEl.src = previewUrl;
        $('#gmResultMeta', root).textContent = w + ' × ' + h + ' · ' + items.length + ' 帧 · ' + delayMs + ' ms/帧 · ' + K.fmtBytes(lastBlob.size);
        $('#gmResult', root).hidden = false;
        ctx.download('animation-' + w + 'x' + h + '.gif', lastBlob);
        ctx.toast('GIF 已合成并开始下载');
      } catch (e) { d27Err(err, e.message || '合成失败。'); }
      busy = false;
      btn.textContent = '合成 GIF 并下载';
      render();
    });
    $('#gmAgain', root).addEventListener('click', () => { if (lastBlob) ctx.download('animation.gif', lastBlob); });
  };

  /* ---------- 表情包制作 ---------- */
  BT.meme = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="drop-zone" id="mmZone" tabindex="0" role="button" aria-label="选择或拖入图片">
          <input type="file" id="mmFile" accept="image/*" hidden>
          <div class="drop-icon" aria-hidden="true">⇱</div>
          <strong>选择或拖入图片，添加经典上下文字做表情包</strong>
          <span>字号、颜色、描边宽度可调，实时预览并导出 PNG / JPG</span>
          <button class="btn btn-primary btn-sm" type="button" id="mmPick">选择图片</button>
        </div>
        <div class="alert alert-error" id="mmError" hidden></div>
        <div id="mmWork" hidden class="v27-stack">
          <div class="v27-grid-2">
            <div class="field"><label class="field-label" for="mmTop">顶部文字 <span>留空不显示</span></label><input class="input" id="mmTop" type="text" maxlength="60" placeholder="当我打开这个工具箱"></div>
            <div class="field"><label class="field-label" for="mmBottom">底部文字 <span>留空不显示</span></label><input class="input" id="mmBottom" type="text" maxlength="60" placeholder="发现它居然免费又免登录"></div>
          </div>
          <div class="opt-bar">
            <div class="field opt-field"><label class="field-label" for="mmSize">字号（占图宽 %） <span id="mmSizeVal">8</span></label><input id="mmSize" type="range" min="4" max="16" step="0.5" value="8" style="width:140px"></div>
            <div class="field opt-field"><label class="field-label" for="mmColor">文字颜色</label><input class="color-picker" id="mmColor" type="color" value="#ffffff" aria-label="文字颜色"></div>
            <div class="field opt-field"><label class="field-label" for="mmStroke">描边颜色</label><input class="color-picker" id="mmStroke" type="color" value="#111111" aria-label="描边颜色"></div>
            <div class="field opt-field"><label class="field-label" for="mmStrokeW">描边粗细 <span id="mmStrokeWVal">6</span></label><input id="mmStrokeW" type="range" min="0" max="18" step="1" value="6" style="width:120px"></div>
            <div class="field opt-field"><label class="field-label" for="mmFmt">导出格式</label><select class="select select-sm" id="mmFmt"><option value="image/png" selected>PNG</option><option value="image/jpeg">JPEG</option></select></div>
          </div>
          <div class="v27-row">
            <span class="micro-label">快速模板</span>
            <button class="chip" type="button" data-meme="我真的会谢|竟然这么好用">我真的会谢</button>
            <button class="chip" type="button" data-meme="打工人|摸鱼也要讲效率">摸鱼效率</button>
            <button class="chip" type="button" data-meme="老板：|这个需求很简单">老板需求</button>
            <button class="chip" type="button" data-meme="看完之后|我直接好家伙">好家伙</button>
          </div>
          <div class="v27-preview-stage" style="background:#F4F5F3"><canvas id="mmCanvas" style="max-height:420px"></canvas></div>
          <div class="v27-row"><button class="btn btn-primary" type="button" id="mmRun">下载表情包</button><button class="btn btn-ghost btn-sm" type="button" id="mmChange">更换图片</button><span class="v27-note" id="mmMeta"></span></div>
        </div>
      </div>`;
    const err = $('#mmError', root), work = $('#mmWork', root), fileInput = $('#mmFile', root), zone = $('#mmZone', root), canvas = $('#mmCanvas', root);
    let img = null, fileName = 'meme', outCanvas = null, timer = 0;
    function wrapLines(g, text, maxW) {
      const out = [];
      const words = text.split(/(\s+|(?=[\u4e00-\u9fff]))/).filter((x) => x !== '');
      let line = '';
      for (const w of words) {
        const test = line + w;
        if (g.measureText(test).width > maxW && line.trim()) {
          out.push(line.trim()); line = w.trim() ? w.trim() : '';
        } else line = test;
      }
      if (line.trim()) out.push(line.trim());
      return out.length ? out : [''];
    }
    function render() {
      if (!img) return;
      try {
        const maxDim = 1400;
        const sc = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * sc)), h = Math.max(1, Math.round(img.naturalHeight * sc));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0, w, h);
        const pct = Number($('#mmSize', root).value) || 8;
        const fontPx = Math.max(14, Math.round(w * pct / 100));
        const color = $('#mmColor', root).value, stroke = $('#mmStroke', root).value;
        const strokeW = Math.max(0, Number($('#mmStrokeW', root).value) || 0) * fontPx / 64;
        g.font = '900 ' + fontPx + 'px Impact, "Arial Black", "Microsoft YaHei", "PingFang SC", sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'top';
        g.lineJoin = 'round';
        const drawBlock = (text, top) => {
          if (!text.trim()) return 0;
          const lines = wrapLines(g, text.trim(), w * 0.94);
          const lineH = fontPx * 1.12;
          let y = top ? fontPx * 0.5 : h - fontPx * 0.5 - lines.length * lineH;
          lines.forEach((ln) => {
            if (strokeW > 0) { g.lineWidth = strokeW * 2; g.strokeStyle = stroke; g.strokeText(ln, w / 2, y); }
            g.fillStyle = color; g.fillText(ln, w / 2, y);
            y += lineH;
          });
          return lines.length * lineH;
        };
        drawBlock($('#mmTop', root).value, true);
        drawBlock($('#mmBottom', root).value, false);
        outCanvas = c;
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(c, 0, 0);
        $('#mmMeta', root).textContent = w + ' × ' + h + ' px';
        d27Err(err, '');
      } catch (e) { d27Err(err, e.message || '生成失败。'); }
    }
    async function loadFile(f) {
      d27Err(err, '');
      try {
        img = await K.loadImageFile(f); fileName = (f.name || 'meme').replace(/\.[^.]+$/, '');
        work.hidden = false;
        render();
      } catch (e) { d27Err(err, e.message); }
    }
    d27BindDrop(zone, fileInput, (fs) => loadFile(fs[0]), false);
    $('#mmPick', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    $('#mmChange', root).addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
    ['mmTop', 'mmBottom'].forEach((id) => $('#' + id, root).addEventListener('input', () => { window.clearTimeout(timer); timer = window.setTimeout(render, 120); }));
    ['mmColor', 'mmStroke', 'mmFmt'].forEach((id) => $('#' + id, root).addEventListener('change', render));
    ['mmSize', 'mmStrokeW'].forEach((id) => $('#' + id, root).addEventListener('input', () => {
      $('#' + id + 'Val', root).textContent = $('#' + id, root).value;
      window.clearTimeout(timer); timer = window.setTimeout(render, 100);
    }));
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-meme]') : null;
      if (!b) return;
      const parts = (b.dataset.meme || '').split('|');
      $('#mmTop', root).value = parts[0] || '';
      $('#mmBottom', root).value = parts[1] || '';
      render();
    });
    $('#mmRun', root).addEventListener('click', async () => {
      if (!outCanvas) { ctx.toast('请先选择图片'); return; }
      const fmt = $('#mmFmt', root).value;
      const blob = await K.canvasToBlob(outCanvas, fmt, fmt === 'image/jpeg' ? 0.92 : undefined);
      ctx.download(fileName + '-meme.' + (fmt === 'image/jpeg' ? 'jpg' : 'png'), blob);
      ctx.toast('表情包已开始下载');
    });
  };

})();