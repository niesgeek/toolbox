/* ==========================================================================
   cfi.ccwu.cc — v2.9 Text Box additions
   kana · 日文假名 / 罗马音转换
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  /* ---------- 五十音表 ---------- */
  const ROWS = [
    ['あいうえお', ['a', 'i', 'u', 'e', 'o']],
    ['かきくけこ', ['ka', 'ki', 'ku', 'ke', 'ko']],
    ['さしすせそ', ['sa', 'shi', 'su', 'se', 'so']],
    ['たちつてと', ['ta', 'chi', 'tsu', 'te', 'to']],
    ['なにぬねの', ['na', 'ni', 'nu', 'ne', 'no']],
    ['はひふへほ', ['ha', 'hi', 'fu', 'he', 'ho']],
    ['まみむめも', ['ma', 'mi', 'mu', 'me', 'mo']],
    ['やゆよ', ['ya', 'yu', 'yo']],
    ['らりるれろ', ['ra', 'ri', 'ru', 're', 'ro']],
    ['わをん', ['wa', 'o', 'n']],
    ['がぎぐげご', ['ga', 'gi', 'gu', 'ge', 'go']],
    ['ざじずぜぞ', ['za', 'ji', 'zu', 'ze', 'zo']],
    ['だぢづでど', ['da', 'ji', 'zu', 'de', 'do']],
    ['ばびぶべぼ', ['ba', 'bi', 'bu', 'be', 'bo']],
    ['ぱぴぷぺぽ', ['pa', 'pi', 'pu', 'pe', 'po']],
    ['ぁぃぅぇぉ', ['a', 'i', 'u', 'e', 'o']],
    ['ゃゅょ', ['ya', 'yu', 'yo']],
    ['ゎ', ['wa']],
    ['ゔ', ['vu']],
  ];
  const DIGRAPHS = {
    'きゃ': 'kya', 'きゅ': 'kyu', 'きょ': 'kyo', 'しゃ': 'sha', 'しゅ': 'shu', 'しょ': 'sho',
    'ちゃ': 'cha', 'ちゅ': 'chu', 'ちょ': 'cho', 'にゃ': 'nya', 'にゅ': 'nyu', 'にょ': 'nyo',
    'ひゃ': 'hya', 'ひゅ': 'hyu', 'ひょ': 'hyo', 'みゃ': 'mya', 'みゅ': 'myu', 'みょ': 'myo',
    'りゃ': 'rya', 'りゅ': 'ryu', 'りょ': 'ryo', 'ぎゃ': 'gya', 'ぎゅ': 'gyu', 'ぎょ': 'gyo',
    'じゃ': 'ja', 'じゅ': 'ju', 'じょ': 'jo', 'びゃ': 'bya', 'びゅ': 'byu', 'びょ': 'byo',
    'ぴゃ': 'pya', 'ぴゅ': 'pyu', 'ぴょ': 'pyo', 'ぢゃ': 'ja', 'ぢゅ': 'ju', 'ぢょ': 'jo',
    'ふぁ': 'fa', 'ふぃ': 'fi', 'ふぇ': 'fe', 'ふぉ': 'fo', 'てぃ': 'ti', 'でぃ': 'di',
    'とぅ': 'tu', 'どぅ': 'du', 'うぃ': 'wi', 'うぇ': 'we', 'うぉ': 'wo', 'ゔぁ': 'va',
    'ゔぃ': 'vi', 'ゔぇ': 've', 'ゔぉ': 'vo',
  };
  const KANA2ROM = {};
  ROWS.forEach(([kana, roms]) => {
    for (let i = 0; i < kana.length; i++) KANA2ROM[kana[i]] = roms[i] || '';
  });
  Object.keys(DIGRAPHS).forEach((k) => { KANA2ROM[k] = DIGRAPHS[k]; });
  const ROM2KANA = {};
  // 先放训令/特殊拼写，保证最长匹配优先
  const SPECIAL = {
    'shi': 'し', 'chi': 'ち', 'tsu': 'つ', 'fu': 'ふ', 'ji': 'じ', 'dzu': 'づ', 'dzi': 'ぢ',
    'sha': 'しゃ', 'shu': 'しゅ', 'sho': 'しょ', 'cha': 'ちゃ', 'chu': 'ちゅ', 'cho': 'ちょ',
    'ja': 'じゃ', 'ju': 'じゅ', 'jo': 'じょ', 'fa': 'ふぁ', 'fi': 'ふぃ', 'fe': 'ふぇ', 'fo': 'ふぉ',
    'ti': 'てぃ', 'di': 'でぃ', 'tu': 'とぅ', 'du': 'どぅ', 'wi': 'うぃ', 'we': 'うぇ', 'wo': 'を',
    'va': 'ゔぁ', 'vi': 'ゔぃ', 'vu': 'ゔ', 've': 'ゔぇ', 'vo': 'ゔぉ', 'n': 'ん',
  };
  Object.keys(KANA2ROM).forEach((kana) => {
    const rom = KANA2ROM[kana];
    if (!rom) return;
    // 单音节先到先得（お 用 o，を 不覆盖 o）；多字符（拗音）与 SPECIAL 可覆盖
    if (kana.length > 1 || !ROM2KANA[rom]) ROM2KANA[rom] = kana;
  });
  Object.keys(SPECIAL).forEach((k) => { ROM2KANA[k] = SPECIAL[k]; });
  const ROM_KEYS = Object.keys(ROM2KANA).sort((a, b) => b.length - a.length);

  function kataToHira(s) {
    let out = '';
    for (const ch of String(s)) {
      const c = ch.codePointAt(0);
      if (c >= 0x30A1 && c <= 0x30F6) out += String.fromCodePoint(c - 0x60);
      else out += ch;
    }
    return out;
  }
  function hiraToKata(s) {
    let out = '';
    for (const ch of String(s)) {
      const c = ch.codePointAt(0);
      if (c >= 0x3041 && c <= 0x3096) out += String.fromCodePoint(c + 0x60);
      else out += ch;
    }
    return out;
  }
  function kanaToRomaji(text) {
    const s = kataToHira(text);
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === 'っ') {
        // 促音：双写下一个音的首辅音
        let j = i + 1;
        let next = '';
        if (j < s.length) {
          if (KANA2ROM[s.slice(j, j + 2)] && s[j + 1] && DIGRAPHS[s.slice(j, j + 2)] != null) next = KANA2ROM[s.slice(j, j + 2)];
          else next = KANA2ROM[s[j]] || '';
        }
        if (next) {
          if (next.startsWith('ch')) out += 't';
          else out += next[0];
        }
        continue;
      }
      if (ch === 'ー') {
        const m = out.match(/[aeiou]$/);
        if (m) out += m[0];
        else out += '-';
        continue;
      }
      if (DIGRAPHS[ch + s[i + 1]]) { out += DIGRAPHS[ch + s[i + 1]]; i++; continue; }
      if (KANA2ROM[ch] != null) { out += KANA2ROM[ch]; continue; }
      out += ch;
    }
    return out;
  }
  function romajiToHira(text) {
    const s = String(text);
    const lower = s.toLowerCase();
    let out = '';
    let i = 0;
    while (i < lower.length) {
      const ch = lower[i];
      if (!/[a-z]/.test(ch)) { out += s[i]; i++; continue; }
      if (ch === 'n') {
        const n1 = lower[i + 1], n2 = lower[i + 2];
        if (n1 === "'") { out += 'ん'; i += 2; continue; }
        if (n1 === 'n' && n2 && /[aiueoy]/.test(n2)) { out += 'ん'; i++; continue; }
        if (n1 === 'n' && n2 && !/[aiueoy]/.test(n2)) { out += 'ん'; i += 2; continue; }
        if (n1 && !/[aiueoyn]/.test(n1)) { out += 'ん'; i++; continue; }
      }
      if (i + 1 < lower.length && lower[i] === lower[i + 1] && !/[aiueon]/.test(ch)) {
        out += 'っ'; i++; continue;
      }
      let found = null;
      for (const key of ROM_KEYS) {
        if (key.length <= lower.length - i && lower.slice(i, i + key.length) === key) { found = key; break; }
      }
      if (found) { out += ROM2KANA[found]; i += found.length; continue; }
      out += s[i]; i++;
    }
    return out.replace(/こんにちわ/g, 'こんにちは').replace(/こんばんわ/g, 'こんばんは');
  }

  function convert(text, mode) {
    switch (mode) {
      case 'hira2kata': return hiraToKata(text);
      case 'kata2hira': return kataToHira(text);
      case 'kana2romaji': return kanaToRomaji(text);
      case 'romaji2hira': return romajiToHira(text);
      case 'romaji2kata': return hiraToKata(romajiToHira(text));
      default: return text;
    }
  }

  BT.kana = function (root, ctx) {
    const SAMPLE_HIRA = 'こんにちは、世界！\nがっこうへ行こう。\nカタカナもOKです。';
    const SAMPLE_ROMAJI = 'konnichiwa, sekai!\ngakkou e ikou.\ntoukyou wa hare desu.';
    root.innerHTML = `
      <div class="panel">
        <div class="alert alert-info">平假名、片假名与罗马音互转，整段日文都能处理。罗马音输入支持 <code>shi / chi / tsu / fu</code>、促音（双写辅音）与 <code>n'</code> 分隔；纯本地处理。</div>
        <div class="opt-bar">
          <div class="field opt-field">
            <label class="field-label" for="knMode">转换方式</label>
            <select class="select select-sm" id="knMode">
              <option value="hira2kata" selected>平假名 → 片假名</option>
              <option value="kata2hira">片假名 → 平假名</option>
              <option value="kana2romaji">假名 → 罗马音</option>
              <option value="romaji2hira">罗马音 → 平假名</option>
              <option value="romaji2kata">罗马音 → 片假名</option>
            </select>
          </div>
        </div>
        <div class="io-2col">
          <div class="field">
            <label class="field-label" for="knIn">输入日文或罗马音 <span id="knMeta"></span></label>
            <textarea class="textarea textarea-mono textarea-lg" id="knIn" spellcheck="false">${esc(SAMPLE_HIRA)}</textarea>
          </div>
          <div class="field">
            <label class="field-label" for="knOut">转换结果</label>
            <textarea class="textarea textarea-mono textarea-lg" id="knOut" readonly spellcheck="false"></textarea>
          </div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="knCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="knSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="knClear">清空</button>
        </div>
        <div class="stat-tiles stat-tiles-wide" id="knStats" hidden></div>
        <div class="alert alert-error" id="knError" hidden></div>
      </div>`;
    const input = $('#knIn', root), out = $('#knOut', root), mode = $('#knMode', root);
    const err = $('#knError', root), stats = $('#knStats', root), meta = $('#knMeta', root);
    function isRomajiMode() { return mode.value.indexOf('romaji') >= 0 && mode.value.indexOf('2romaji') < 0; }
    function run() {
      err.hidden = true;
      try {
        const res = convert(input.value, mode.value);
        out.value = res;
        const chars = Array.from(res).length;
        const kanaCount = (res.match(/[\u3040-\u30ff]/g) || []).length;
        const romajiCount = (res.match(/[A-Za-z]/g) || []).length;
        meta.textContent = isRomajiMode() ? '罗马音输入' : '假名 / 日文输入';
        stats.innerHTML = K.statTiles([
          ['输入字符', Array.from(input.value).length],
          ['输出字符', chars],
          ['输出假名', kanaCount],
          ['输出拉丁字母', romajiCount],
        ], 1);
        stats.hidden = false;
      } catch (e) {
        out.value = '';
        err.textContent = '转换失败：' + (e && e.message ? e.message : String(e));
        err.hidden = false;
      }
    }
    const sched = K.debounce(run, 90);
    input.addEventListener('input', sched);
    mode.addEventListener('change', run);
    $('#knCopy', root).addEventListener('click', () => { if (!out.value) return ctx.toast('还没有可复制的结果'); ctx.copy(out.value, '转换结果已复制'); });
    $('#knSample', root).addEventListener('click', () => {
      input.value = isRomajiMode() ? SAMPLE_ROMAJI : SAMPLE_HIRA;
      run();
    });
    $('#knClear', root).addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    run();
  };
})();