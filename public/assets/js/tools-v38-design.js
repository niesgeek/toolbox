/* cfi.ccwu.cc — v3.8.0 Social Cover Maker (toolfk-inspired)
   socialcover: preset canvases, optional photo, headline / subline, typography controls, PNG / JPEG export.
   Everything runs locally in the browser via Canvas. */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  const PRESETS = {
    og: { w: 1200, h: 630, label: 'Open Graph / 公众号分享 · 1200 × 630' },
    wechat: { w: 900, h: 383, label: '公众号头图 · 900 × 383（2.35:1）' },
    xhs: { w: 1080, h: 1440, label: '小红书封面 · 1080 × 1440（3:4）' },
    square: { w: 1080, h: 1080, label: '社交方图 · 1080 × 1080（1:1）' },
    story: { w: 1080, h: 1920, label: '短视频 / Story 封面 · 1080 × 1920（9:16）' },
    youtube: { w: 1280, h: 720, label: '视频封面 · 1280 × 720（16:9）' },
    custom: { w: 1200, h: 630, label: '自定义尺寸（64–2400 px）' }
  };

  const FONTS = {
    sans: { css: 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif', weight: 700 },
    display: { css: 'Impact, "Arial Black", "PingFang SC", "Microsoft YaHei", sans-serif', weight: 900 },
    serif: { css: 'Georgia, "Songti SC", "SimSun", "Noto Serif SC", serif', weight: 700 },
    mono: { css: 'ui-monospace, "SFMono-Regular", Consolas, "Microsoft YaHei", monospace', weight: 700 }
  };

  const DEFAULTS = {
    preset: 'og', title: '把想法装进一只盒子', sub: 'cfi.ccwu.cc · 在线小工具百宝箱',
    font: 'sans', pct: 8, align: 'center', pos: 'bottom', fit: 'cover', bg: '#D4FF33', fg: '#14170F', band: 45, fmt: 'image/png'
  };

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  function tokenize(text) {
    if (window.Intl && Intl.Segmenter) {
      try {
        const seg = new Intl.Segmenter('zh-CN', { granularity: 'word' });
        const out = []; for (const s of seg.segment(text)) out.push(s.segment); return out;
      } catch (_) { /* fall through */ }
    }
    return text.match(/[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]|[^\s\u2E80-\u9FFF]+|\s+/g) || [text];
  }

  function wrapText(g, text, maxW, maxLines) {
    const out = [];
    String(text || '').split(/\r?\n/).forEach((para) => {
      if (!para.trim()) { out.push(''); return; }
      const tokens = tokenize(para);
      let line = '';
      tokens.forEach((tk) => {
        const test = line + tk;
        if (line && g.measureText(test).width > maxW) {
          out.push(line.replace(/\s+$/, ''));
          if (g.measureText(tk).width > maxW) {
            // Break an overlong token character by character.
            let piece = '';
            Array.from(tk).forEach((ch) => {
              if (piece && g.measureText(piece + ch).width > maxW) { out.push(piece); piece = ch; } else piece += ch;
            });
            line = piece;
          } else line = tk.replace(/^\s+/, '');
        } else {
          line = test;
        }
      });
      if (line.trim()) out.push(line.replace(/\s+$/, ''));
    });
    const lines = out.filter((l, i, arr) => !(l === '' && i === 0));
    if (maxLines && lines.length > maxLines) {
      const kept = lines.slice(0, maxLines);
      let last = kept[maxLines - 1];
      while (last.length > 1 && g.measureText(last + '…').width > maxW) last = Array.from(last).slice(0, -1).join('');
      kept[maxLines - 1] = last + '…';
      return kept;
    }
    return lines;
  }

  BT.socialcover = function (root, ctx) {
    root.innerHTML = `
      <div class="panel sc-panel">
        <div class="sc-layout">
          <div class="sc-controls">
            <div class="field">
              <label class="field-label" for="scPreset">画布尺寸预设</label>
              <select class="select" id="scPreset">
                ${Object.keys(PRESETS).map((k) => `<option value="${k}"${k === DEFAULTS.preset ? ' selected' : ''}>${esc(PRESETS[k].label)}</option>`).join('')}
              </select>
            </div>
            <div class="sc-grid2 sc-custom-row" id="scCustomRow" hidden>
              <div class="field"><label class="field-label" for="scW">宽度（px）</label><input class="input input-sm" id="scW" type="number" min="64" max="2400" step="1" value="1200" inputmode="numeric"></div>
              <div class="field"><label class="field-label" for="scH">高度（px）</label><input class="input input-sm" id="scH" type="number" min="64" max="2400" step="1" value="630" inputmode="numeric"></div>
            </div>
            <div class="field">
              <label class="field-label" for="scTitle">标题文字 <span>支持换行，过长会自动缩小字号</span></label>
              <textarea class="textarea" id="scTitle" rows="2" maxlength="140" spellcheck="false">${esc(DEFAULTS.title)}</textarea>
            </div>
            <div class="field">
              <label class="field-label" for="scSub">副标题 / 小字（可选）</label>
              <input class="input" id="scSub" type="text" maxlength="100" value="${esc(DEFAULTS.sub)}" autocomplete="off">
            </div>
            <div class="field">
              <label class="field-label" for="scFile">背景照片（可选）<span>不上传，仅在本机处理</span></label>
              <div class="sc-file-row">
                <input type="file" id="scFile" accept="image/*" hidden>
                <button class="btn btn-ghost btn-sm" type="button" id="scPick">选择图片</button>
                <button class="btn btn-ghost btn-sm" type="button" id="scRemoveImg" hidden>移除照片</button>
                <span class="hint" id="scFileName">未选择照片，使用纯色背景</span>
              </div>
            </div>
            <div class="sc-grid2">
              <div class="field">
                <label class="field-label" for="scFont">标题字体</label>
                <select class="select select-sm" id="scFont">
                  <option value="sans" selected>现代黑体</option>
                  <option value="display">粗黑展示</option>
                  <option value="serif">优雅衬线</option>
                  <option value="mono">等宽极客</option>
                </select>
              </div>
              <div class="field">
                <label class="field-label" for="scPct">字号 <span id="scPctVal">8%（约 50 px）</span></label>
                <input type="range" id="scPct" min="4" max="16" step="0.5" value="${DEFAULTS.pct}">
              </div>
              <div class="field">
                <label class="field-label" for="scFit">照片适配</label>
                <select class="select select-sm" id="scFit">
                  <option value="cover" selected>Cover（铺满裁切）</option>
                  <option value="contain">Contain（完整留边）</option>
                </select>
              </div>
              <div class="field">
                <label class="field-label" for="scPos">文字位置</label>
                <select class="select select-sm" id="scPos">
                  <option value="top">顶部</option>
                  <option value="center">居中</option>
                  <option value="bottom" selected>底部</option>
                </select>
              </div>
            </div>
            <div class="sc-grid2">
              <div class="field">
                <div class="field-label">对齐方式</div>
                <div class="seg sc-seg" id="scAlign" role="group" aria-label="标题对齐方式">
                  <button type="button" data-align="left">左对齐</button>
                  <button type="button" data-align="center" class="is-active">居中</button>
                  <button type="button" data-align="right">右对齐</button>
                </div>
              </div>
              <div class="field">
                <label class="field-label" for="scBand">照片暗带透明度 <span id="scBandVal">45%</span></label>
                <input type="range" id="scBand" min="0" max="90" step="1" value="${DEFAULTS.band}">
              </div>
              <div class="field">
                <label class="field-label" for="scBg">背景色</label>
                <div class="sc-color-row">
                  <input type="color" id="scBg" value="${DEFAULTS.bg}" aria-label="背景色">
                  <button class="sc-swatch" type="button" data-sc-bg="#D4FF33" style="background:#D4FF33" aria-label="酸性绿"></button>
                  <button class="sc-swatch" type="button" data-sc-bg="#14170F" style="background:#14170F" aria-label="墨黑"></button>
                  <button class="sc-swatch" type="button" data-sc-bg="#F4F5F3" style="background:#F4F5F3" aria-label="纸白"></button>
                  <button class="sc-swatch" type="button" data-sc-bg="#FF6B5A" style="background:#FF6B5A" aria-label="珊瑚红"></button>
                  <button class="sc-swatch" type="button" data-sc-bg="#2F6FED" style="background:#2F6FED" aria-label="电光蓝"></button>
                </div>
              </div>
              <div class="field">
                <label class="field-label" for="scFg">文字颜色</label>
                <div class="sc-color-row">
                  <input type="color" id="scFg" value="${DEFAULTS.fg}" aria-label="文字颜色">
                  <button class="sc-swatch" type="button" data-sc-fg="#14170F" style="background:#14170F" aria-label="墨黑"></button>
                  <button class="sc-swatch" type="button" data-sc-fg="#FFFFFF" style="background:#FFFFFF" aria-label="纯白"></button>
                  <button class="sc-swatch" type="button" data-sc-fg="#D4FF33" style="background:#D4FF33" aria-label="酸性绿"></button>
                  <button class="sc-swatch" type="button" data-sc-fg="#FFDD57" style="background:#FFDD57" aria-label="明黄"></button>
                </div>
              </div>
            </div>
            <div class="opt-bar sc-export-bar">
              <div class="field opt-field">
                <label class="field-label" for="scFmt">导出格式</label>
                <select class="select select-sm" id="scFmt">
                  <option value="image/png" selected>PNG（无损）</option>
                  <option value="image/jpeg">JPEG（体积更小）</option>
                </select>
              </div>
              <div class="panel-actions">
                <button class="btn btn-primary" type="button" id="scDownload">下载图片</button>
                <button class="btn btn-ghost btn-sm" type="button" id="scReset">恢复默认</button>
              </div>
            </div>
            <div class="alert alert-error" id="scError" hidden></div>
          </div>
          <div class="sc-preview-wrap">
            <div class="sc-stage-shell">
              <div class="sc-stage-bar"><span>PREVIEW</span><span id="scMeta">1200 × 630 · PNG</span></div>
              <div class="sc-stage"><canvas id="scCanvas" width="1200" height="630" aria-label="封面预览"></canvas></div>
            </div>
            <p class="hint sc-preview-hint">预设只是起点：不同平台可能再次裁切图片或调整上传要求，发布前请以目标应用为准。所有绘制与导出都只在本机浏览器完成。</p>
          </div>
        </div>
      </div>`;

    const canvas = $('#scCanvas', root), g = canvas.getContext('2d'), err = $('#scError', root);
    const presetEl = $('#scPreset', root), customRow = $('#scCustomRow', root), wEl = $('#scW', root), hEl = $('#scH', root);
    const titleEl = $('#scTitle', root), subEl = $('#scSub', root), fontEl = $('#scFont', root), pctEl = $('#scPct', root), pctVal = $('#scPctVal', root);
    const fitEl = $('#scFit', root), posEl = $('#scPos', root), bandEl = $('#scBand', root), bandVal = $('#scBandVal', root);
    const bgEl = $('#scBg', root), fgEl = $('#scFg', root), fmtEl = $('#scFmt', root), fileEl = $('#scFile', root);
    const fileNameEl = $('#scFileName', root), removeImgBtn = $('#scRemoveImg', root), metaEl = $('#scMeta', root);
    let align = DEFAULTS.align;
    let img = null, imgUrl = '', imgName = '';
    let drawScheduled = false;

    function showErr(msg) { err.textContent = msg || ''; err.hidden = !msg; }

    function dims() {
      const key = presetEl.value;
      if (key === 'custom') {
        return { w: clamp(Math.round(Number(wEl.value) || 1200), 64, 2400), h: clamp(Math.round(Number(hEl.value) || 630), 64, 2400) };
      }
      const p = PRESETS[key] || PRESETS.og;
      return { w: p.w, h: p.h };
    }

    function syncCustomRow() {
      const isCustom = presetEl.value === 'custom';
      customRow.hidden = !isCustom;
      if (isCustom) {
        const p = PRESETS.og;
        if (!wEl.value) wEl.value = p.w;
        if (!hEl.value) hEl.value = p.h;
      }
    }

    function wrapMain(text, maxW, maxLines, fontCss, weight, size) {
      g.font = weight + ' ' + size + 'px ' + fontCss;
      return wrapText(g, text, maxW, maxLines);
    }

    function draw() {
      const { w: W, h: H } = dims();
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1; g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
      g.fillStyle = bgEl.value || DEFAULTS.bg;
      g.fillRect(0, 0, W, H);

      const bgColor = bgEl.value || DEFAULTS.bg;
      if (img) {
        const iw = img.naturalWidth || img.width || 1, ih = img.naturalHeight || img.height || 1;
        const fit = fitEl.value;
        const s = fit === 'contain' ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih);
        const dw = iw * s, dh = ih * s;
        g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
        g.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      }

      const fontDef = FONTS[fontEl.value] || FONTS.sans;
      const pct = clamp(Number(pctEl.value) || DEFAULTS.pct, 4, 16);
      const titleText = titleEl.value.trim();
      const subText = subEl.value.trim();
      const isLandscape = W / H >= 1.2;
      const maxTitleLines = isLandscape ? 3 : 4;
      const maxW = W * 0.84;
      let size = Math.max(12, Math.round(Math.min(W, H) * pct / 100));
      let titleLines = [];
      if (titleText) {
        for (let i = 0; i < 14; i++) {
          titleLines = wrapMain(titleText, maxW, 0, fontDef.css, fontDef.weight, size);
          if (titleLines.length <= maxTitleLines || size <= 12) break;
          size = Math.max(12, Math.round(size * 0.9));
        }
        if (titleLines.length > maxTitleLines) {
          titleLines = wrapMain(titleText, maxW, maxTitleLines, fontDef.css, fontDef.weight, size);
        }
      }
      const subSize = Math.max(12, Math.round(size * 0.34));
      g.font = '600 ' + subSize + 'px ' + FONTS.sans.css;
      const subLines = subText ? wrapText(g, subText, maxW, 2) : [];
      const tLineH = Math.round(size * 1.16);
      const sLineH = Math.round(subSize * 1.34);
      const gapSub = subLines.length ? Math.round(size * 0.34) : 0;
      const blockH = titleLines.length * tLineH + gapSub + subLines.length * sLineH;
      const pos = posEl.value;
      const opacity = clamp(Number(bandEl.value) || 0, 0, 90) / 100;

      let top;
      if (img && opacity > 0) {
        const pad = Math.round(size * 0.62);
        const bandH = Math.min(Math.round(H * 0.92), blockH + pad * 2);
        const edge = Math.round(H * 0.065);
        const bandTop = pos === 'top' ? edge : (pos === 'bottom' ? H - edge - bandH : Math.round((H - bandH) / 2));
        g.fillStyle = 'rgba(0,0,0,' + opacity.toFixed(2) + ')';
        g.fillRect(0, bandTop, W, bandH);
        top = bandTop + Math.round((bandH - blockH) / 2);
      } else {
        const edge = Math.round(H * 0.095);
        top = pos === 'top' ? edge : (pos === 'bottom' ? H - edge - blockH : Math.round((H - blockH) / 2));
      }
      top = clamp(top, Math.round(H * 0.04), Math.max(Math.round(H * 0.04), H - blockH - Math.round(H * 0.04)));

      const x = align === 'left' ? Math.round(W * 0.08) : (align === 'right' ? Math.round(W * 0.92) : Math.round(W / 2));
      g.textAlign = align; g.textBaseline = 'top';
      g.fillStyle = fgEl.value || DEFAULTS.fg;
      if (img) {
        g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = Math.max(4, size * 0.14); g.shadowOffsetY = Math.max(1, size * 0.035);
      }
      g.font = fontDef.weight + ' ' + size + 'px ' + fontDef.css;
      titleLines.forEach((line, i) => {
        g.fillText(line, x, top + i * tLineH, maxW + 2);
      });
      g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
      if (subLines.length) {
        g.globalAlpha = 0.88;
        g.font = '600 ' + subSize + 'px ' + FONTS.sans.css;
        const sy = top + titleLines.length * tLineH + gapSub;
        subLines.forEach((line, i) => g.fillText(line, x, sy + i * sLineH, maxW + 2));
        g.globalAlpha = 1;
      }
      pctVal.textContent = pct + '%（约 ' + size + ' px）';
      bandVal.textContent = Math.round(Number(bandEl.value) || 0) + '%';
      metaEl.textContent = W + ' × ' + H + ' · ' + (fmtEl.value === 'image/jpeg' ? 'JPEG' : 'PNG') + ' · 标题 ' + size + ' px';
    }

    function scheduleDraw() {
      if (drawScheduled) return;
      drawScheduled = true;
      window.requestAnimationFrame(() => { drawScheduled = false; draw(); });
    }

    function resetImage() {
      if (imgUrl) { URL.revokeObjectURL(imgUrl); imgUrl = ''; }
      img = null; imgName = ''; fileNameEl.textContent = '未选择照片，使用纯色背景';
      removeImgBtn.hidden = true; fileEl.value = '';
    }

    function loadImage(file) {
      showErr('');
      if (!file) return;
      if (!/^image\//.test(file.type || '')) { showErr('请选择 PNG / JPG / WebP 等图片文件。'); fileEl.value = ''; return; }
      if (file.size > 20 * 1024 * 1024) { showErr('图片超过 20 MB，请压缩后再选择。'); fileEl.value = ''; return; }
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => {
        if (imgUrl) URL.revokeObjectURL(imgUrl);
        imgUrl = url; img = im; imgName = file.name || '图片';
        fileNameEl.textContent = imgName + ' · ' + K.fmtBytes(file.size);
        removeImgBtn.hidden = false;
        scheduleDraw();
      };
      im.onerror = () => { URL.revokeObjectURL(url); showErr('图片解码失败，请换一张图片。'); };
      im.src = url;
    }

    function resetAll() {
      presetEl.value = DEFAULTS.preset; titleEl.value = DEFAULTS.title; subEl.value = DEFAULTS.sub;
      fontEl.value = DEFAULTS.font; pctEl.value = DEFAULTS.pct; fitEl.value = DEFAULTS.fit; posEl.value = DEFAULTS.pos;
      bandEl.value = DEFAULTS.band; bgEl.value = DEFAULTS.bg; fgEl.value = DEFAULTS.fg; fmtEl.value = DEFAULTS.fmt;
      align = DEFAULTS.align;
      Array.from(root.querySelectorAll('#scAlign button')).forEach((b) => b.classList.toggle('is-active', b.dataset.align === align));
      resetImage(); syncCustomRow(); showErr(''); scheduleDraw();
    }

    [presetEl, titleEl, subEl, fontEl, pctEl, fitEl, posEl, bandEl, bgEl, fgEl, fmtEl, wEl, hEl].forEach((el) => {
      el.addEventListener('input', () => { if (el === presetEl) syncCustomRow(); scheduleDraw(); });
      el.addEventListener('change', () => { if (el === presetEl) syncCustomRow(); scheduleDraw(); });
    });
    root.querySelector('#scAlign').addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-align]') : null;
      if (!btn) return;
      align = btn.dataset.align;
      Array.from(root.querySelectorAll('#scAlign button')).forEach((b) => b.classList.toggle('is-active', b === btn));
      scheduleDraw();
    });
    root.addEventListener('click', (e) => {
      const sw = e.target instanceof Element ? e.target.closest('[data-sc-bg], [data-sc-fg]') : null;
      if (!sw) return;
      if (sw.dataset.scBg) bgEl.value = sw.dataset.scBg;
      if (sw.dataset.scFg) fgEl.value = sw.dataset.scFg;
      scheduleDraw();
    });
    $('#scPick', root).addEventListener('click', () => { fileEl.value = ''; fileEl.click(); });
    fileEl.addEventListener('change', () => { if (fileEl.files && fileEl.files[0]) loadImage(fileEl.files[0]); });
    removeImgBtn.addEventListener('click', () => { resetImage(); scheduleDraw(); });
    $('#scReset', root).addEventListener('click', resetAll);
    $('#scDownload', root).addEventListener('click', () => {
      showErr('');
      const { w: W, h: H } = dims();
      const mime = fmtEl.value === 'image/jpeg' ? 'image/jpeg' : 'image/png';
      const ext = mime === 'image/jpeg' ? 'jpg' : 'png';
      draw();
      canvas.toBlob((blob) => {
        if (!blob) { showErr('图片导出失败，请重试。'); return; }
        ctx.download('social-cover-' + W + 'x' + H + '.' + ext, blob);
        ctx.toast('封面已导出为 ' + ext.toUpperCase());
      }, mime, 0.92);
    });

    syncCustomRow();
    draw();
  };
})();