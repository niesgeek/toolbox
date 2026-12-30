/* ==========================================================================
   cfi.ccwu.cc — Local data snapshot / export / encrypted backup / restore
   Everything happens in this browser tab. Nothing is uploaded.
   ========================================================================== */
(function () {
  'use strict';

  const APP = 'cfi.ccwu.cc';
  const KIND = 'local-data-backup';
  const KIND_ENC = 'local-data-backup-encrypted';
  const VERSION = 1;
  const KEY_PREFIXES = ['box_', 'box27_', 'boxwz'];
  const SITE_KEY_RE = /^(?:box_|box27_|boxwz)[A-Za-z0-9_.-]*$/;
  const PBKDF2_ITERATIONS = 250000;

  const KNOWN = {
    box_notes_v1: { label: '随手笔记', mark: 'NOTE' },
    box_todo_v2: { label: '待办清单', mark: 'TODO' },
    box_ai_cfg_v1: { label: 'AI Box 配置（API Key / 自定义 Prompt）', mark: 'AI', sensitive: true },
    box_favorites_v1: { label: '收藏夹（我的常用）', mark: 'FAV' },
    box_recent_v1: { label: '最近使用', mark: 'REC' },
    boxwz_theme: { label: '外观主题偏好', mark: 'UI' },
    box_focus_count_v1: { label: '专注计时记录', mark: 'FOCUS' },
    box_countdown_v2: { label: '倒计时', mark: 'CD' },
    box_habit_v2: { label: '习惯打卡', mark: 'HAB' },
    box27_calories_meal_v1: { label: '饮食热量记录', mark: 'CAL' },
    box27_calc_history_v1: { label: '计算器历史', mark: 'HIST' },
    boxwz_fx_v29: { label: '汇率缓存', mark: 'FX' },
    boxwz_alarm_v29: { label: '每日闹钟', mark: 'ALM' },
    'boxwz.ipw.recent.v1': { label: 'IP 查询最近记录', mark: 'IP' },
    'boxwz.dnsw.recent.v1': { label: 'DNS 查询最近记录', mark: 'DNS' },
    'boxwz.dnsw.dkimsel.v1': { label: 'DKIM 自定义选择器', mark: 'DKIM' },
    box_domain_recent_v1: { label: '域名查询最近记录', mark: 'DOM' },
    boxwz_emoji_recent_v28: { label: 'Emoji 最近使用', mark: 'EMO' },
    box_wz_tierlist_v1: { label: '梯度榜草稿', mark: 'TIER' },
    box_wz_colorcard_best: { label: '颜色挑战最佳成绩', mark: 'CLR' },
    box_2048_v1: { label: '2048 进度', mark: '2048' },
    box_snake_v1: { label: '贪吃蛇最高分', mark: 'SNK' },
    box_memory_v1: { label: '记忆翻牌最佳成绩', mark: 'MEM' },
    box_memory_v1_6: { label: '记忆翻牌最佳成绩（6×6）', mark: 'MEM' },
    box_memory_diff: { label: '记忆翻牌难度', mark: 'MEM' },
    box_blindbox_v1: { label: '随机盲盒记录', mark: 'BOX' },
    box_lifebar_v1: { label: '人生进度条设置', mark: 'LIFE' },
    box_muyu_v1: { label: '赛博木鱼记录', mark: 'MUYU' },
    box_reaction_v1: { label: '反应测试最佳成绩', mark: 'RT' },
    box_rps_mode: { label: '猜拳模式', mark: 'RPS' },
    box_rps_v1: { label: '猜拳战绩', mark: 'RPS' },
    box_rps_2p_v1: { label: '双人猜拳战绩', mark: 'RPS' },
    box_typing_v1: { label: '打字速度测试最佳成绩', mark: 'TYPE' },
    box_whack_v1: { label: '打地鼠最佳成绩', mark: 'WHK' },
    box_wheel_v1: { label: '决定转盘清单', mark: 'WHEEL' },
    boxwz_fun_sfx: { label: '趣味盒音效设置', mark: 'SFX' }
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function isSiteKey(key) {
    return typeof key === 'string' && key.length <= 160 && SITE_KEY_RE.test(key) && KEY_PREFIXES.some((p) => key.indexOf(p) === 0);
  }

  function byteSize(str) {
    try { return new Blob([str]).size; } catch (err) { return unescape(encodeURIComponent(str)).length; }
  }

  function formatBytes(n) {
    if (!Number.isFinite(n) || n < 0) return '0 B';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
    return (n / 1024 / 1024).toFixed(2) + ' MB';
  }

  function describeItem(key, raw) {
    const size = formatBytes(byteSize(raw));
    const info = KNOWN[key] || { label: key, mark: 'DATA' };
    let count = '';
    if (key === 'boxwz_theme') {
      const map = { system: '跟随系统', light: '浅色', dark: '深色' };
      count = map[raw] || '跟随系统';
    } else {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          if (key === 'box_notes_v1') count = parsed.length + ' 条笔记';
          else if (key === 'box_domain_recent_v1') count = parsed.length + ' 个域名';
          else if (key === 'box_todo_v2') {
            const done = parsed.filter((x) => x && x.done).length;
            count = parsed.length + ' 项 · 已完成 ' + done;
          } else if (key === 'box_ai_cfg_v1') count = '已配置';
          else count = parsed.length + ' 项';
        } else if (parsed && typeof parsed === 'object') {
          if (Array.isArray(parsed.notes)) count = parsed.notes.length + ' 条笔记';
          else if (key === 'box_ai_cfg_v1') count = (parsed.apiKey ? '含 API Key' : '未填 Key') + (parsed.system ? ' · 含 Prompt' : '');
          else count = Object.keys(parsed).length + ' 个字段';
        } else if (parsed === null || typeof parsed !== 'object') {
          count = String(parsed).slice(0, 12);
        }
      } catch (err) {
        count = '';
      }
    }
    return { key, label: info.label, mark: info.mark, sensitive: !!info.sensitive, count, size };
  }

  function readSiteItems() {
    const items = {};
    try {
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (!isSiteKey(key)) continue;
        const value = window.localStorage.getItem(key);
        if (typeof value === 'string') items[key] = value;
      }
    } catch (err) { /* storage blocked */ }
    return items;
  }

  function setMsg(el, text, kind) {
    if (!el) return;
    el.textContent = text || '';
    el.classList.remove('is-ok', 'is-err');
    if (kind === 'ok') el.classList.add('is-ok');
    if (kind === 'err') el.classList.add('is-err');
  }

  function toast(message) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-show');
    window.clearTimeout(toast._timer);
    toast._timer = window.setTimeout(() => el.classList.remove('is-show'), 2400);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /* ---------- Snapshot UI ---------- */
  function renderSnapshot() {
    const summaryEl = $('#backupSummary');
    const listEl = $('#backupList');
    if (!summaryEl || !listEl) return;
    const items = readSiteItems();
    const keys = Object.keys(items).sort();
    let totalBytes = 0;
    keys.forEach((k) => { totalBytes += byteSize(items[k]); });
    summaryEl.textContent = '';
    if (!keys.length) {
      summaryEl.append(document.createTextNode('当前浏览器还没有保存本站本地数据。'));
      listEl.textContent = '';
      const empty = el('div', 'backup-empty', '去用几件工具吧：写下一条笔记、加几个收藏，或在 AI Box 里保存配置，再回来打包。');
      listEl.appendChild(empty);
      return;
    }
    summaryEl.append(
      document.createTextNode('已发现 '),
      el('strong', '', String(keys.length)),
      document.createTextNode(' 项本地数据 · 约 '),
      el('strong', '', formatBytes(totalBytes)),
      document.createTextNode(' · 全部只存储在当前浏览器')
    );
    listEl.textContent = '';
    keys.forEach((key) => {
      const info = describeItem(key, items[key]);
      const row = el('div', 'backup-item');
      row.appendChild(el('span', 'backup-item-mark', info.mark));
      const copy = el('span', 'backup-item-copy');
      copy.appendChild(el('strong', '', info.label));
      const code = el('code', '', info.key);
      code.title = info.key;
      copy.appendChild(code);
      row.appendChild(copy);
      const meta = el('span', 'backup-item-meta');
      if (info.sensitive) meta.appendChild(el('span', 'backup-sensitive', 'SENSITIVE'));
      if (info.count) meta.appendChild(el('span', '', info.count));
      meta.appendChild(el('span', '', info.size));
      row.appendChild(meta);
      listEl.appendChild(row);
    });
  }

  /* ---------- Base64 / Crypto ---------- */
  function bytesToB64(bytes) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function b64ToBytes(text) {
    const binary = atob(String(text || ''));
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
    return out;
  }

  function getSubtle() {
    return window.crypto && window.crypto.subtle ? window.crypto.subtle : null;
  }

  async function deriveKey(passphrase, salt, iterations) {
    const subtle = getSubtle();
    const enc = new TextEncoder();
    const baseKey = await subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptPayload(payload, passphrase) {
    const subtle = getSubtle();
    if (!subtle) throw new Error('当前浏览器不支持 Web Crypto 加密，请改用明文 JSON 或更换现代浏览器');
    const enc = new TextEncoder();
    const salt = window.crypto.getRandomValues(new Uint8Array(16));
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(passphrase, salt, PBKDF2_ITERATIONS);
    const cipher = await subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(payload)));
    return {
      app: APP,
      kind: KIND_ENC,
      version: VERSION,
      alg: 'AES-GCM-256',
      kdf: 'PBKDF2-SHA256',
      iterations: PBKDF2_ITERATIONS,
      salt: bytesToB64(salt),
      iv: bytesToB64(iv),
      ciphertext: bytesToB64(new Uint8Array(cipher)),
      exportedAt: payload.exportedAt
    };
  }

  async function decryptEnvelope(envelope, passphrase) {
    const subtle = getSubtle();
    if (!subtle) throw new Error('当前浏览器不支持 Web Crypto 解密，无法打开加密备份');
    if (!passphrase) throw new Error('这是一份加密备份，请输入导出时设置的口令');
    const iterations = Number(envelope.iterations) || PBKDF2_ITERATIONS;
    if (iterations < 10000 || iterations > 2000000) throw new Error('备份文件的加密参数不受支持');
    let salt, iv, cipher;
    try {
      salt = b64ToBytes(envelope.salt);
      iv = b64ToBytes(envelope.iv);
      cipher = b64ToBytes(envelope.ciphertext);
    } catch (err) {
      throw new Error('加密备份文件已损坏（Base64 字段无法读取）');
    }
    if (salt.length < 8 || iv.length < 12 || !cipher.length) throw new Error('加密备份文件已损坏');
    try {
      const key = await deriveKey(passphrase, salt, iterations);
      const plain = await subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
      return JSON.parse(new TextDecoder().decode(plain));
    } catch (err) {
      throw new Error('口令不正确，或备份文件已损坏');
    }
  }

  function buildFileName(encrypted) {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    const stamp = d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
    return 'cfi-ccwu-cc-backup-' + stamp + (encrypted ? '.enc.json' : '.json');
  }

  function downloadText(filename, text) {
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  /* ---------- Export ---------- */
  function initExport() {
    const exportBtn = $('#backupExportBtn');
    const msgEl = $('#backupExportMsg');
    const passWrap = $('#backupPassWrap');
    const passEl = $('#backupPass');
    const pass2El = $('#backupPass2');
    if (!exportBtn) return;

    function currentFormat() {
      const checked = document.querySelector('input[name="backupFormat"]:checked');
      return checked ? checked.value : 'json';
    }

    function syncFormat() {
      const enc = currentFormat() === 'encrypted';
      if (passWrap) passWrap.hidden = !enc;
      setMsg(msgEl, '', '');
    }

    $$('input[name="backupFormat"]').forEach((input) => input.addEventListener('change', syncFormat));
    syncFormat();

    exportBtn.addEventListener('click', async () => {
      const items = readSiteItems();
      const keys = Object.keys(items);
      if (!keys.length) {
        setMsg(msgEl, '当前还没有可导出的本地数据。先去用几件工具，写下笔记或保存收藏后再来。', 'err');
        return;
      }
      const encrypted = currentFormat() === 'encrypted';
      let passphrase = '';
      if (encrypted) {
        passphrase = passEl ? passEl.value : '';
        const confirmPass = pass2El ? pass2El.value : '';
        if (passphrase.length < 8) {
          setMsg(msgEl, '加密口令至少需要 8 位字符。', 'err');
          if (passEl) passEl.focus();
          return;
        }
        if (passphrase !== confirmPass) {
          setMsg(msgEl, '两次输入的口令不一致，请重新确认。', 'err');
          if (pass2El) pass2El.focus();
          return;
        }
      }
      const payload = {
        app: APP,
        kind: KIND,
        version: VERSION,
        exportedAt: new Date().toISOString(),
        source: location.host,
        itemCount: keys.length,
        items
      };
      exportBtn.disabled = true;
      const originalLabel = exportBtn.textContent;
      exportBtn.textContent = encrypted ? '加密中…' : '打包中…';
      try {
        let output;
        if (encrypted) {
          const envelope = await encryptPayload(payload, passphrase);
          output = JSON.stringify(envelope, null, 2);
        } else {
          output = JSON.stringify(payload, null, 2);
        }
        downloadText(buildFileName(encrypted), output);
        setMsg(
          msgEl,
          encrypted
            ? '已导出加密备份，共 ' + keys.length + ' 项数据。请牢记口令；没有口令任何人都无法恢复。'
            : '已导出明文 JSON，共 ' + keys.length + ' 项数据。文件包含 API Key 等敏感内容，请妥善保管，不要公开分享。',
          'ok'
        );
        toast(encrypted ? '加密备份已导出' : '明文备份已导出');
        if (passEl) passEl.value = '';
        if (pass2El) pass2El.value = '';
      } catch (err) {
        console.error('[cfi.ccwu.cc] backup export failed:', err);
        setMsg(msgEl, '导出失败：' + (err && err.message ? err.message : '浏览器无法生成或下载文件'), 'err');
      } finally {
        exportBtn.disabled = false;
        exportBtn.textContent = originalLabel;
      }
    });
  }

  /* ---------- Restore ---------- */
  function initRestore() {
    const dropEl = $('#backupDrop');
    const fileEl = $('#backupFile');
    const pickBtn = $('#backupPickBtn');
    const pasteEl = $('#backupPaste');
    const parseBtn = $('#backupParseBtn');
    const passEl = $('#backupRestorePass');
    const previewEl = $('#backupPreview');
    const clearEl = $('#backupClearFirst');
    const restoreBtn = $('#backupRestoreBtn');
    const msgEl = $('#backupRestoreMsg');
    if (!dropEl || !restoreBtn) return;

    let loadedText = '';
    let loadedName = '';
    let prepared = null;

    function clearPrepared() {
      prepared = null;
      restoreBtn.disabled = true;
      if (previewEl) {
        previewEl.hidden = true;
        previewEl.textContent = '';
      }
    }

    async function readFile(file) {
      if (!file) return;
      if (file.size > 8 * 1024 * 1024) {
        setMsg(msgEl, '备份文件超过 8 MB，无法在页面中读取。', 'err');
        return;
      }
      try {
        loadedText = await file.text();
        loadedName = file.name || '备份文件';
        if (pasteEl) pasteEl.value = '';
        clearPrepared();
        setMsg(msgEl, '已读取文件「' + loadedName + '」，正在解析…', '');
        await parseAndPreview();
      } catch (err) {
        setMsg(msgEl, '读取文件失败，请重试或直接把内容粘贴到文本框。', 'err');
      }
    }

    function describeBackupTime(iso) {
      if (!iso) return '未知时间';
      const d = new Date(iso);
      if (isNaN(d.getTime())) return String(iso);
      const p = (n) => String(n).padStart(2, '0');
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    }

    function renderPreview(payload, items, skipped, encrypted) {
      if (!previewEl) return;
      previewEl.textContent = '';
      const head = el('strong', '', '备份读取成功 · 共 ' + Object.keys(items).length + ' 项可用数据');
      previewEl.appendChild(head);
      const metaLines = [
        '备份时间：' + describeBackupTime(payload.exportedAt),
        '备份来源：' + (payload.source || '未记录') + (encrypted ? ' · 已用口令解密' : ' · 明文 JSON'),
        skipped > 0 ? '已跳过 ' + skipped + ' 个不属于本站或格式无效的键' : '全部键均通过本站格式校验'
      ];
      metaLines.forEach((line) => previewEl.appendChild(el('div', 'hint', line)));
      const tags = el('div', 'backup-preview-tags');
      Object.keys(items).sort().forEach((key) => {
        const info = describeItem(key, items[key]);
        tags.appendChild(el('span', '', info.label + (info.sensitive ? ' · 敏感' : '')));
      });
      previewEl.appendChild(tags);
      previewEl.hidden = false;
    }

    async function parseAndPreview() {
      clearPrepared();
      const raw = loadedText || (pasteEl ? pasteEl.value : '');
      if (!raw || !raw.trim()) {
        setMsg(msgEl, '请选择备份文件，或把备份内容粘贴到文本框。', 'err');
        return;
      }
      let parsed;
      try {
        parsed = JSON.parse(raw.trim());
      } catch (err) {
        setMsg(msgEl, '这不是有效的 JSON 备份文件，请检查是否复制完整。', 'err');
        return;
      }
      if (!parsed || typeof parsed !== 'object') {
        setMsg(msgEl, '备份内容格式不正确。', 'err');
        return;
      }
      let payload = parsed;
      let encrypted = false;
      try {
        if (parsed.kind === KIND_ENC) {
          encrypted = true;
          payload = await decryptEnvelope(parsed, passEl ? passEl.value.trim() : '');
          if (!payload || typeof payload !== 'object') throw new Error('解密后的备份内容无效');
        }
      } catch (err) {
        setMsg(msgEl, err && err.message ? err.message : '解密失败', 'err');
        return;
      }
      // Version 1 archives use the original three-part site identifier.
      const legacy = payload.version === 1 && payload.app === ['BOX', 'WZ', 'ORG'].join('.');
      if ((payload.app !== APP && !legacy) || payload.kind !== KIND) {
        setMsg(msgEl, '这不是 cfi.ccwu.cc 的本地数据备份文件。', 'err');
        return;
      }
      if (typeof payload.version !== 'number' || payload.version > VERSION) {
        setMsg(msgEl, '这份备份来自更新版本的 cfi.ccwu.cc，当前页面暂时无法恢复。', 'err');
        return;
      }
      if (!payload.items || typeof payload.items !== 'object' || Array.isArray(payload.items)) {
        setMsg(msgEl, '备份文件中缺少有效的 items 数据。', 'err');
        return;
      }
      const items = {};
      let skipped = 0;
      Object.keys(payload.items).forEach((key) => {
        const value = payload.items[key];
        if (!isSiteKey(key) || typeof value !== 'string') { skipped += 1; return; }
        items[key] = value;
      });
      if (!Object.keys(items).length) {
        setMsg(msgEl, '备份里没有可恢复的本站数据。', 'err');
        return;
      }
      prepared = { payload, items, encrypted, skipped };
      renderPreview(payload, items, skipped, encrypted);
      restoreBtn.disabled = false;
      setMsg(msgEl, encrypted ? '备份已解密，请确认下方预览和恢复方式，然后点击「恢复备份到本机」。' : '备份已读取，请确认下方预览和恢复方式，然后点击「恢复备份到本机」。', '');
    }

    if (pickBtn && fileEl) pickBtn.addEventListener('click', () => fileEl.click());
    if (dropEl && fileEl) {
      dropEl.addEventListener('click', () => fileEl.click());
      dropEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileEl.click(); }
      });
      ['dragenter', 'dragover'].forEach((evt) => dropEl.addEventListener(evt, (e) => {
        e.preventDefault();
        dropEl.classList.add('is-over');
      }));
      ['dragleave', 'drop'].forEach((evt) => dropEl.addEventListener(evt, (e) => {
        e.preventDefault();
        dropEl.classList.remove('is-over');
      }));
      dropEl.addEventListener('drop', (e) => {
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) readFile(file);
      });
    }
    if (fileEl) {
      fileEl.addEventListener('change', () => {
        const file = fileEl.files && fileEl.files[0];
        if (file) readFile(file);
        fileEl.value = '';
      });
    }
    if (pasteEl) {
      pasteEl.addEventListener('input', () => {
        loadedText = '';
        loadedName = '';
        clearPrepared();
        setMsg(msgEl, '', '');
      });
    }
    if (parseBtn) parseBtn.addEventListener('click', parseAndPreview);

    if (restoreBtn) {
      restoreBtn.addEventListener('click', () => {
        if (!prepared) return;
        const keys = Object.keys(prepared.items);
        const clearFirst = !!(clearEl && clearEl.checked);
        const note = clearFirst
          ? '将先清空当前浏览器里的全部本站本地数据（' + Object.keys(readSiteItems()).length + ' 项），再恢复备份里的 ' + keys.length + ' 项。此操作不可撤销，是否继续？'
          : '将把备份里的 ' + keys.length + ' 项写入当前浏览器；同名的本地数据会被覆盖，其他数据保留。是否继续？';
        if (!window.confirm(note)) return;
        setMsg(msgEl, '', '');
        let written = 0;
        const failed = [];
        try {
          if (clearFirst) {
            const currentKeys = Object.keys(readSiteItems());
            currentKeys.forEach((key) => {
              try { window.localStorage.removeItem(key); } catch (err) { /* ignore */ }
            });
          }
          keys.forEach((key) => {
            try {
              window.localStorage.setItem(key, prepared.items[key]);
              written += 1;
            } catch (err) {
              failed.push(key);
            }
          });
        } catch (err) {
          setMsg(msgEl, '恢复失败：浏览器本地存储不可用（可能处于隐私模式或存储空间已满）。', 'err');
          return;
        }
        window.dispatchEvent(new Event('boxwz:theme-refresh'));
        renderSnapshot();
        if (failed.length) {
          setMsg(msgEl, '已恢复 ' + written + ' 项，但有 ' + failed.length + ' 项写入失败（' + failed.slice(0, 3).join('、') + (failed.length > 3 ? ' 等' : '') + '），可能是存储空间不足。', 'err');
        } else {
          setMsg(msgEl, '已成功恢复 ' + written + ' 项本地数据。主题已即时生效；其他已打开的页面刷新后会读取新数据。', 'ok');
          toast('已恢复 ' + written + ' 项本地数据');
        }
        restoreBtn.disabled = true;
        prepared = null;
      });
    }
    window.addEventListener('storage', () => { renderSnapshot(); });
  }

  function init() {
    if (!$('#backupMain')) return;
    renderSnapshot();
    initExport();
    initRestore();
    const refresh = $('#backupRefresh');
    if (refresh) refresh.addEventListener('click', () => {
      renderSnapshot();
      toast('已刷新本地数据列表');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
