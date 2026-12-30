/* ==========================================================================
   cfi.ccwu.cc — Dev Box v2 additions (regex, xmljson, sqlfmt, jsonpath, mock,
   json2ts, jwt, htmlfmt, cssfmt, cron)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  /* ---------- 正则测试器 ---------- */
  BT.regex = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow">
            <label class="field-label" for="rgPattern">正则表达式 <span>不需要写两侧的 /</span></label>
            <input class="input input-mono" id="rgPattern" type="text" value="([\\w.+-]+)@([\\w-]+)\\.([a-z]{2,})" placeholder="例如 \\d+ 或 (\\w+)@(\\w+)\\.com" spellcheck="false" autocomplete="off">
          </div>
          <div class="field field-narrow">
            <label class="field-label" for="rgFlags">Flags</label>
            <input class="input input-mono" id="rgFlags" type="text" value="gi" maxlength="6" spellcheck="false" autocomplete="off">
          </div>
        </div>
        <div class="chip-row">
          <span class="micro-label">常用模板</span>
          <button class="chip" type="button" data-rg="([\\w.+-]+)@([\\w-]+)\\.([a-z]{2,})" data-rg-flags="gi">邮箱</button>
          <button class="chip" type="button" data-rg="https?://[^\\s<>\"']+" data-rg-flags="gi">网址</button>
          <button class="chip" type="button" data-rg="\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b" data-rg-flags="g">IPv4</button>
          <button class="chip" type="button" data-rg="(?<year>\\d{4})-(?<month>\\d{1,2})-(?<day>\\d{1,2})" data-rg-flags="g">日期（命名分组）</button>
          <button class="chip" type="button" data-rg="\\b\\w{6,}\\b" data-rg-flags="gm">长单词</button>
          <button class="chip" type="button" data-rg="[\\u4e00-\\u9fff]+" data-rg-flags="g">中文</button>
          <button class="chip" type="button" data-rg="\\b(?:[01]?\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d)?\\b" data-rg-flags="g">时间</button>
          <button class="chip" type="button" data-rg="\\b[1-9]\\d{5}(?:18|19|20)\\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\\d|3[01])\\d{3}[\\dXx]\\b" data-rg-flags="g">身份证</button>
          <button class="chip" type="button" data-rg="\\b[1-9]\\d*\\b" data-rg-flags="g">正整数</button>
          <button class="chip" type="button" data-rg="-\\d+" data-rg-flags="g">负整数</button>
          <button class="chip" type="button" data-rg="\\b1[3-9]\\d{9}\\b" data-rg-flags="g">手机号</button>
          <button class="chip" type="button" data-rg="[^\\x00-\\xff]" data-rg-flags="g">双字节字符</button>
        </div>
        <div class="field">
          <label class="field-label" for="rgText">测试文本</label>
          <textarea class="textarea textarea-mono" id="rgText" spellcheck="false">请联系 admin@example.com 或 support@cfi.ccwu.cc。
官网：https://cfi.ccwu.cc/ip 和 http://127.0.0.1:8080/json
日期：2026-12-23，备用 IP：203.0.113.7。</textarea>
        </div>
        <div class="field">
          <label class="field-label" for="rgReplace">替换模板 <span>可用 $1、$&、$&lt;name&gt;</span></label>
          <input class="input input-mono" id="rgReplace" type="text" value="[$1 @ $2.$3]" spellcheck="false" autocomplete="off">
        </div>
        <div class="alert alert-error" id="rgError" hidden></div>
        <div class="stat-tiles" id="rgStats"></div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">匹配高亮</span><span class="hint" id="rgMeta"></span></div>
          <div class="regex-highlight" id="rgHighlight"></div>
        </div>
        <div class="grid-2">
          <div class="result-box">
            <div class="result-head"><span class="result-title">匹配明细</span></div>
            <div id="rgMatches" style="max-height:240px;overflow:auto"></div>
          </div>
          <div class="field">
            <label class="field-label" for="rgOut">替换结果 <button class="btn btn-xs btn-ghost" type="button" id="rgCopy">复制替换结果</button></label>
            <textarea class="textarea textarea-mono" id="rgOut" readonly spellcheck="false"></textarea>
          </div>
        </div>
        <div class="result-box rg-code-box">
          <div class="result-head rg-code-head">
            <span class="result-title">代码片段</span>
            <div class="rg-code-tools">
              <select class="select select-sm" id="rgLang" aria-label="代码语言">
                <option value="javascript" selected>JavaScript</option>
                <option value="python">Python</option>
                <option value="go">Go</option>
                <option value="java">Java</option>
                <option value="php">PHP</option>
                <option value="ruby">Ruby</option>
              </select>
              <button class="btn btn-xs btn-primary" type="button" id="rgCodeCopy">复制代码</button>
            </div>
          </div>
          <p class="hint" id="rgCodeHint" style="margin:0 0 8px"></p>
          <textarea class="textarea textarea-mono rg-code-out" id="rgCode" readonly spellcheck="false" aria-label="正则代码片段"></textarea>
        </div>
      </div>`;
    const pat = $('#rgPattern', root), flagsEl = $('#rgFlags', root), text = $('#rgText', root), repl = $('#rgReplace', root), err = $('#rgError', root);
    const stats = $('#rgStats', root), hl = $('#rgHighlight', root), matches = $('#rgMatches', root), out = $('#rgOut', root), meta = $('#rgMeta', root);
    const langSel = $('#rgLang', root), codeOut = $('#rgCode', root), codeHint = $('#rgCodeHint', root);
    let currentFlags = 'g';

    function phpSingle(s) { return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"; }
    function sampleForSnippet() {
      const lines = text.value.replace(/\r\n?/g, '\n').split('\n').slice(0, 3).join('\n');
      return lines.length > 240 ? lines.slice(0, 239) + '…' : lines;
    }
    function makeSnippet(lang, p, flags, sample) {
      const src = JSON.stringify(p);
      const jsFlags = flags.indexOf('g') >= 0 ? flags : flags + 'g';
      if (lang === 'javascript') {
        return [
          'const pattern = new RegExp(' + src + ', ' + JSON.stringify(jsFlags) + ');',
          'const text = ' + JSON.stringify(sample) + ';',
          '',
          'const matches = Array.from(text.matchAll(pattern));',
          'console.log(matches.map((m) => m[0]));'
        ].join('\n');
      }
      if (lang === 'python') {
        const pyPat = p.replace(/\(\?<([A-Za-z_][A-Za-z0-9_]*)>/g, '(?P<$1>').replace(/\\k<([A-Za-z_][A-Za-z0-9_]*)>/g, '(?P=$1)');
        const pf = [];
        if (flags.indexOf('i') >= 0) pf.push('re.I');
        if (flags.indexOf('m') >= 0) pf.push('re.M');
        if (flags.indexOf('s') >= 0) pf.push('re.S');
        return [
          'import re',
          '',
          'pattern = re.compile(' + JSON.stringify(pyPat) + (pf.length ? ', ' + pf.join(' | ') : '') + ')',
          'text = ' + JSON.stringify(sample),
          '',
          'for m in pattern.finditer(text):',
          '    print(m.group(0), m.groups())'
        ].join('\n');
      }
      if (lang === 'go') {
        let goPat = p.replace(/\(\?<([A-Za-z_][A-Za-z0-9_]*)>/g, '(?P<$1>');
        const gf = [];
        if (flags.indexOf('i') >= 0) gf.push('(?i)');
        if (flags.indexOf('m') >= 0) gf.push('(?m)');
        if (flags.indexOf('s') >= 0) gf.push('(?s)');
        goPat = gf.join('') + goPat;
        return [
          'package main',
          '',
          'import (',
          '    "fmt"',
          '    "regexp"',
          ')',
          '',
          'func main() {',
          '    re := regexp.MustCompile(' + JSON.stringify(goPat) + ')',
          '    text := ' + JSON.stringify(sample),
          '    matched := re.FindAllString(text, -1)',
          '    fmt.Println(matched)',
          '}'
        ].join('\n');
      }
      if (lang === 'java') {
        const jf = [];
        if (flags.indexOf('i') >= 0) jf.push('Pattern.CASE_INSENSITIVE');
        if (flags.indexOf('m') >= 0) jf.push('Pattern.MULTILINE');
        if (flags.indexOf('s') >= 0) jf.push('Pattern.DOTALL');
        if (flags.indexOf('u') >= 0) jf.push('Pattern.UNICODE_CASE');
        return [
          'import java.util.regex.*;',
          '',
          'public class Main {',
          '    public static void main(String[] args) {',
          '        Pattern pattern = Pattern.compile(' + src + ', ' + (jf.length ? jf.join(' | ') : '0') + ');',
          '        Matcher matcher = pattern.matcher(' + JSON.stringify(sample) + ');',
          '        while (matcher.find()) {',
          '            System.out.println(matcher.group());',
          '        }',
          '    }',
          '}'
        ].join('\n');
      }
      if (lang === 'php') {
        const phpPat = p.replace(/\//g, '\\/');
        const pFlags = flags.replace(/[^imsux]/g, '');
        return [
          '<?php',
          '$pattern = ' + phpSingle('/' + phpPat + '/' + pFlags) + ';',
          '$text = ' + phpSingle(sample) + ';',
          '',
          'preg_match_all($pattern, $text, $matches);',
          'print_r($matches[0]);'
        ].join('\n');
      }
      const rubyPat = p.replace(/\//g, '\\/');
      const rFlags = flags.replace(/[^imsx]/g, '');
      return [
        'pattern = /' + rubyPat + '/' + rFlags,
        'text = ' + JSON.stringify(sample),
        '',
        'matches = text.scan(pattern)',
        'puts matches.inspect'
      ].join('\n');
    }
    function renderSnippet() {
      const p = pat.value;
      if (!p) { codeOut.value = ''; codeHint.textContent = '输入正则表达式后会自动生成对应语言的代码片段。'; return; }
      const lang = langSel.value;
      let note = '';
      if (lang === 'python' && /\(\?<[A-Za-z_]/.test(p)) note = '已自动把 JavaScript 的 (?<name>) 转成 Python 的 (?P<name>) 写法。';
      else if (lang === 'go') note = 'Go regexp 使用 RE2 语法，不支持环视 (?= / ?!) 与反向引用；已把命名分组转为 (?P<name>)。';
      else if (lang === 'php') note = 'PHP 使用 PCRE 语法；已转义 / 分隔符，preg_match_all 默认全局匹配。';
      else if (lang === 'java') note = 'Java 使用 Pattern / Matcher；Matcher.find() 会逐个匹配，替换可用 matcher.replaceAll()。';
      else if (lang === 'ruby') note = 'Ruby 使用 /pattern/ 字面量，scan 返回所有匹配结果。';
      else note = 'JavaScript 使用 RegExp + matchAll；表达式语法与页面实时匹配保持一致。';
      if (flagsEl.value.indexOf('y') >= 0 && lang !== 'javascript') note += ' 注意：其他语言没有 y（sticky）标志，片段中已忽略。';
      try { codeOut.value = makeSnippet(lang, p, currentFlags, sampleForSnippet()); }
      catch (e) { codeOut.value = ''; note = '生成代码片段失败：' + (e && e.message ? e.message : String(e)); }
      codeHint.textContent = note;
    }
    function run() {
      err.hidden = true;
      const p = pat.value;
      let flags = flagsEl.value.trim().replace(/[^gimsuy]/g, '');
      if (flags.indexOf('g') < 0) flags += 'g';
      let re;
      try { re = new RegExp(p, flags); } catch (e) {
        err.textContent = '正则语法错误：' + e.message; err.hidden = false;
        stats.innerHTML = ''; hl.innerHTML = ''; matches.innerHTML = ''; out.value = ''; meta.textContent = '';
        codeOut.value = ''; codeHint.textContent = '正则语法有误，修正后会自动生成代码片段。';
        return;
      }
      currentFlags = flags;
      renderSnippet();
      const src = text.value;
      const list = [];
      let m, guard = 0;
      while ((m = re.exec(src)) !== null) {
        list.push({ index: m.index, end: m.index + m[0].length, value: m[0], groups: m.slice(1), named: m.groups || null });
        if (m[0] === '') re.lastIndex++;
        if (++guard > 5000) break;
      }
      let replaced = '';
      try { replaced = src.replace(new RegExp(p, flags.replace(/g/g, '')), repl.value); } catch (e2) { replaced = ''; }
      out.value = replaced;
      stats.innerHTML = K.statTiles([
        ['匹配数量', String(list.length), '全局扫描结果'],
        ['首个位置', list.length ? '第 ' + (list[0].index + 1) + ' 字符' : '—', list.length ? '内容：' + list[0].value.slice(0, 18) : '没有匹配'],
        ['捕获分组', p.indexOf('(') >= 0 ? String((p.match(/\((?!\?[:=!<])/g) || []).length) : '0', '不含非捕获组'],
        ['Flags', flags, '含自动添加的 g'],
      ], 0);
      meta.textContent = list.length + ' 处匹配';
      if (!p) { hl.innerHTML = '<span class="hint">输入正则表达式后开始匹配。</span>'; matches.innerHTML = '<p class="hint">暂无匹配。</p>'; return; }
      let html = '', last = 0;
      list.forEach((item, i) => {
        if (item.index < last) return;
        html += esc(src.slice(last, item.index)) + `<mark class="regex-mark" title="匹配 ${i + 1}">${esc(item.value)}</mark>`;
        last = item.end;
      });
      html += esc(src.slice(last));
      hl.innerHTML = html || '<span class="hint">（空文本）</span>';
      if (!list.length) { matches.innerHTML = '<p class="hint">没有找到匹配项。</p>'; return; }
      const rows = list.slice(0, 100).map((it, i) => {
        const gs = it.groups.length ? it.groups.map((g, gi) => `$${gi + 1}=${g == null ? 'undefined' : esc(g)}`).join('<br>') : '—';
        const named = it.named ? Object.keys(it.named).map((k) => `${esc(k)}=${esc(it.named[k] == null ? '' : it.named[k])}`).join('<br>') : '';
        return `<tr><td class="mono">${i + 1}</td><td class="mono">${it.index}</td><td class="mono">${esc(it.value)}</td><td class="mono">${gs}${named ? '<br>' + named : ''}</td></tr>`;
      }).join('');
      matches.innerHTML = K.table(['#', '位置', '匹配', '分组'], rows);
    }
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-rg]') : null;
      if (chip) { pat.value = chip.dataset.rg; flagsEl.value = chip.dataset.rgFlags || 'g'; run(); }
    });
    [pat, flagsEl, text, repl].forEach((el) => el.addEventListener('input', K.debounce(run, 120)));
    langSel.addEventListener('change', renderSnippet);
    $('#rgCopy', root).addEventListener('click', () => ctx.copy(out.value, '替换结果已复制'));
    $('#rgCodeCopy', root).addEventListener('click', () => {
      if (codeOut.value) ctx.copy(codeOut.value, '代码片段已复制');
      else ctx.toast('暂无可复制的代码片段');
    });
    run();
  };

  /* ---------- XML ↔ JSON ---------- */
  BT.xmljson = function (root, ctx) {
    const SAMPLE_XML = '<?xml version="1.0" encoding="UTF-8"?>\n<toolbox name="cfi.ccwu.cc" version="2.0">\n  <box id="net" count="10">\n    <title>Net Box</title>\n    <tool>IP 查询</tool>\n    <tool>DNS 检测</tool>\n  </box>\n  <box id="dev" count="14">\n    <title>Dev Box</title>\n  </box>\n</toolbox>';
    root.innerHTML = `
      <div class="panel">
        <div class="panel-row">
          <div class="seg" id="xjModes"><button type="button" class="is-active" data-xj="x2j">XML → JSON</button><button type="button" data-xj="j2x">JSON → XML</button></div>
          <div class="panel-actions">
            <button class="btn btn-primary btn-sm" type="button" id="xjCopy">复制结果</button>
            <button class="btn btn-ghost btn-sm" type="button" id="xjSample">载入示例</button>
            <button class="btn btn-ghost btn-sm" type="button" id="xjClear">清空</button>
          </div>
        </div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="xjIn" id="xjInLabel">XML 输入</label><textarea class="textarea textarea-mono" id="xjIn" spellcheck="false"></textarea></div>
          <div class="field"><label class="field-label" for="xjOut">转换结果</label><textarea class="textarea textarea-mono" id="xjOut" readonly spellcheck="false"></textarea></div>
        </div>
        <div class="alert alert-error" id="xjError" hidden></div>
        <div class="stat-tiles" id="xjStats"></div>
        <p class="hint">XML 属性会保存为 <code>@属性名</code>，文本节点保存为 <code>#text</code>，同名子元素自动合并为数组；JSON → XML 时按相反规则还原。</p>
      </div>`;
    const input = $('#xjIn', root), out = $('#xjOut', root), err = $('#xjError', root), stats = $('#xjStats', root), inLabel = $('#xjInLabel', root);
    let mode = 'x2j';
    const SAMPLE_JSON = JSON.stringify({ toolbox: { '@name': 'cfi.ccwu.cc', '@version': '2.0', box: [{ '@id': 'net', '@count': '10', title: 'Net Box', tool: ['IP 查询', 'DNS 检测'] }, { '@id': 'dev', '@count': '14', title: 'Dev Box' }] } }, null, 2);
    function xmlNodeToVal(node) {
      const val = {};
      const attrs = Array.from(node.attributes || []);
      attrs.forEach((a) => { val['@' + a.name] = a.value; });
      const children = Array.from(node.children || []);
      const textContent = Array.from(node.childNodes).filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join('').trim();
      if (!children.length) {
        if (!attrs.length) return textContent;
        if (textContent) val['#text'] = textContent;
        return val;
      }
      children.forEach((ch) => {
        const v = xmlNodeToVal(ch);
        if (val[ch.nodeName] == null) val[ch.nodeName] = v;
        else if (Array.isArray(val[ch.nodeName])) val[ch.nodeName].push(v);
        else val[ch.nodeName] = [val[ch.nodeName], v];
      });
      if (textContent) val['#text'] = textContent;
      return val;
    }
    function escXml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function jsonToXml(name, value, depth) {
      const pad = '  '.repeat(depth);
      if (value === null || value === undefined) return `${pad}<${name}/>`;
      if (Array.isArray(value)) return value.map((v) => jsonToXml(name, v, depth)).join('\n');
      if (typeof value !== 'object') return `${pad}<${name}>${escXml(value)}</${name}>`;
      const attrs = [];
      let text = '';
      Object.keys(value).forEach((k) => {
        if (k.startsWith('@')) attrs.push(` ${k.slice(1)}="${escXml(value[k])}"`);
        else if (k === '#text') text = escXml(value[k]);
      });
      const childKeys = Object.keys(value).filter((k) => !k.startsWith('@') && k !== '#text');
      if (!childKeys.length) return `${pad}<${name}${attrs.join('')}>${text}</${name}>`;
      const inner = childKeys.map((k) => jsonToXml(k, value[k], depth + 1)).join('\n');
      return `${pad}<${name}${attrs.join('')}>\n${inner}\n${pad}</${name}>`;
    }
    function run() {
      err.hidden = true;
      const src = input.value.trim();
      if (!src) { out.value = ''; stats.innerHTML = ''; err.textContent = '请输入要转换的内容。'; err.hidden = false; return; }
      const t0 = performance.now();
      try {
        if (mode === 'x2j') {
          const doc = new DOMParser().parseFromString(src, 'application/xml');
          const pe = doc.querySelector('parsererror');
          if (pe) throw new Error('XML 解析失败：' + pe.textContent.replace(/\s+/g, ' ').slice(0, 120));
          const rootEl = doc.documentElement;
          const obj = {};
          obj[rootEl.nodeName] = xmlNodeToVal(rootEl);
          out.value = JSON.stringify(obj, null, 2);
        } else {
          const data = JSON.parse(src);
          let xml;
          if (data && typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length === 1 && !Object.keys(data)[0].startsWith('@')) {
            xml = '<?xml version="1.0" encoding="UTF-8"?>\n' + jsonToXml(Object.keys(data)[0], data[Object.keys(data)[0]], 0);
          } else {
            xml = '<?xml version="1.0" encoding="UTF-8"?>\n' + jsonToXml('root', data, 0);
          }
          out.value = xml;
        }
        const ms = (performance.now() - t0).toFixed(1);
        stats.innerHTML = K.statTiles([
          ['输入大小', input.value.length + ' 字符', K.fmtBytes(K.bytes(input.value).length)],
          ['输出大小', out.value.length + ' 字符', K.fmtBytes(K.bytes(out.value).length)],
          ['当前模式', mode === 'x2j' ? 'XML → JSON' : 'JSON → XML', '双向转换'],
          ['耗时', ms + ' ms', '纯本地解析'],
        ], 0);
      } catch (e) {
        out.value = '';
        err.textContent = e.message || '转换失败';
        err.hidden = false;
        stats.innerHTML = '';
      }
    }
    $('#xjModes', root).addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-xj]') : null;
      if (!b) return;
      mode = b.dataset.xj;
      $$('[data-xj]', root).forEach((x) => x.classList.toggle('is-active', x === b));
      inLabel.textContent = mode === 'x2j' ? 'XML 输入' : 'JSON 输入';
      input.value = mode === 'x2j' ? SAMPLE_XML : SAMPLE_JSON;
      run();
    });
    input.addEventListener('input', K.debounce(run, 200));
    $('#xjCopy', root).addEventListener('click', () => ctx.copy(out.value, '转换结果已复制'));
    $('#xjSample', root).addEventListener('click', () => { input.value = mode === 'x2j' ? SAMPLE_XML : SAMPLE_JSON; run(); });
    $('#xjClear', root).addEventListener('click', () => { input.value = ''; out.value = ''; stats.innerHTML = ''; err.hidden = true; input.focus(); });
    input.value = SAMPLE_XML;
    run();
  };

  /* ---------- SQL 格式化 ---------- */
  BT.sqlfmt = function (root, ctx) {
    const SAMPLE = "select u.id,u.name,u.email,count(o.id) as order_count from users u left join orders o on o.user_id=u.id where u.status='active' and u.created_at>='2026-01-01' group by u.id,u.name,u.email having count(o.id)>0 order by order_count desc limit 20;";
    root.innerHTML = `
      <div class="panel">
        <div class="field">
          <label class="field-label" for="sqIn">SQL 输入 <span>支持 SELECT / INSERT / UPDATE / DELETE 等常见语句</span></label>
          <textarea class="textarea textarea-mono" id="sqIn" spellcheck="false"></textarea>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="sqFmt">格式化</button>
          <button class="btn btn-ghost btn-sm" type="button" id="sqMin">压缩为一行</button>
          <button class="btn btn-ghost btn-sm" type="button" id="sqCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="sqSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="sqClear">清空</button>
        </div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="sqOut">输出结果</label><textarea class="textarea textarea-mono textarea-lg" id="sqOut" readonly spellcheck="false"></textarea></div>
          <div class="result-box" style="display:flex;flex-direction:column;gap:10px">
            <div class="result-title">格式化规则</div>
            <ul class="plain-list">
              <li>主关键字统一大写：SELECT / FROM / WHERE / JOIN…</li>
              <li>每个主要子句自动换行，逗号后断行并缩进</li>
              <li>括号内条件按层级缩进，字符串与注释内容保持不变</li>
              <li>压缩模式移除多余空白和注释，生成单行 SQL</li>
            </ul>
            <div class="panel-note" id="sqInfo"></div>
          </div>
        </div>
        <div class="alert alert-error" id="sqError" hidden></div>
      </div>`;
    const input = $('#sqIn', root), out = $('#sqOut', root), err = $('#sqError', root), info = $('#sqInfo', root);
    const KEYWORDS = ['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'OUTER JOIN', 'FULL JOIN', 'CROSS JOIN', 'JOIN', 'UNION ALL', 'UNION', 'ON', 'AND', 'OR', 'AS', 'ASC', 'DESC', 'BY', 'INTO', 'NOT NULL', 'DEFAULT', 'PRIMARY KEY', 'FOREIGN KEY', 'REFERENCES', 'CREATE TABLE', 'ALTER TABLE', 'DROP TABLE', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'DISTINCT', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'IS NULL', 'IS NOT NULL', 'BETWEEN', 'LIKE', 'IN', 'EXISTS', 'WITH', 'RETURNING', 'CONFLICT', 'DO UPDATE', 'NULL'];
    const MAJOR = ['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'VALUES', 'SET', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'OUTER JOIN', 'FULL JOIN', 'CROSS JOIN', 'JOIN', 'UNION ALL', 'UNION', 'ON', 'INSERT INTO', 'UPDATE', 'DELETE FROM', 'RETURNING'];
    function tokenize(sql) {
      const t = []; let i = 0;
      while (i < sql.length) {
        const c = sql[i];
        if (/\s/.test(c)) { i++; continue; }
        if (c === '-' && sql[i + 1] === '-') { const j = sql.indexOf('\n', i); const end = j < 0 ? sql.length : j; t.push({ k: 'comment', v: sql.slice(i, end) }); i = end; continue; }
        if (c === '/' && sql[i + 1] === '*') { const j = sql.indexOf('*/', i + 2); const end = j < 0 ? sql.length : j + 2; t.push({ k: 'comment', v: sql.slice(i, end) }); i = end; continue; }
        if (c === "'" || c === '"' || c === '`') { let j = i + 1; while (j < sql.length) { if (sql[j] === c) { if (sql[j + 1] === c) { j += 2; continue; } break; } if (sql[j] === '\\' && j + 1 < sql.length) j += 2; else j++; } t.push({ k: 'str', v: sql.slice(i, j + 1) }); i = j + 1; continue; }
        if (/[A-Za-z_]/.test(c)) { let j = i + 1; while (j < sql.length && /[A-Za-z0-9_$]/.test(sql[j])) j++; t.push({ k: 'word', v: sql.slice(i, j) }); i = j; continue; }
        if (/[0-9]/.test(c)) { let j = i + 1; while (j < sql.length && /[0-9.]/.test(sql[j])) j++; t.push({ k: 'num', v: sql.slice(i, j) }); i = j; continue; }
        const two = sql.slice(i, i + 2);
        if (['<=', '>=', '<>', '!=', '||', '::'].indexOf(two) >= 0) { t.push({ k: 'op', v: two }); i += 2; continue; }
        t.push({ k: 'sym', v: c }); i++;
      }
      return t;
    }
    function upperKeywords(tokens) {
      for (let i = 0; i < tokens.length; i++) {
        if (tokens[i].k !== 'word') continue;
        const one = tokens[i].v.toUpperCase();
        const two = (tokens[i + 1] && tokens[i + 1].k === 'word') ? (one + ' ' + tokens[i + 1].v.toUpperCase()) : '';
        if (KEYWORDS.indexOf(two) >= 0 && ['GROUP BY', 'ORDER BY', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'OUTER JOIN', 'FULL JOIN', 'CROSS JOIN', 'UNION ALL', 'INSERT INTO', 'DELETE FROM', 'IS NULL', 'IS NOT NULL', 'NOT NULL', 'PRIMARY KEY', 'FOREIGN KEY', 'CREATE TABLE', 'ALTER TABLE', 'DROP TABLE', 'DO UPDATE'].indexOf(two) >= 0) {
          tokens[i].v = one; tokens[i + 1].v = tokens[i + 1].v.toUpperCase(); tokens[i].kw = true; tokens[i + 1].kw = true; i++; continue;
        }
        if (KEYWORDS.indexOf(one) >= 0) { tokens[i].v = one; tokens[i].kw = true; }
      }
      return tokens;
    }
    function compact(tokens) {
      let s = '';
      tokens.forEach((tk, i) => {
        if (tk.k === 'comment') return;
        if (i > 0) {
          const prev = tokens[i - 1];
          const noSpaceBefore = [',', ')', ';', '.'].indexOf(tk.v) >= 0;
          const noSpaceAfterPrev = ['(', '.'].indexOf(prev.v) >= 0;
          if (!noSpaceBefore && !noSpaceAfterPrev) s += ' ';
        }
        s += tk.v;
      });
      return s.replace(/\s+/g, ' ').trim();
    }
    function run(mode) {
      err.hidden = true;
      const sql = input.value;
      if (!sql.trim()) { out.value = ''; info.textContent = ''; return; }
      const tokens = upperKeywords(tokenize(sql));
      if (mode === 'min') {
        out.value = compact(tokens);
        info.textContent = '压缩：' + K.bytes(sql).length + ' B → ' + K.bytes(out.value).length + ' B';
        return;
      }
      let res = '', indent = 0, lineStart = true;
      const write = (s) => { res += s; lineStart = false; };
      const newline = () => {
        res = res.replace(/[ \t]+$/, '');
        if (!res.endsWith('\n')) res += '\n';
        res += '  '.repeat(Math.max(0, indent));
        lineStart = true;
      };
      let parenDepth = 0;
      for (let i = 0; i < tokens.length; i++) {
        const tk = tokens[i];
        const up = tk.kw ? tk.v : '';
        if (MAJOR.indexOf(up) >= 0 && parenDepth === 0) {
          if (res.trim() && !lineStart) newline();
          if (res.trim() && !res.endsWith('\n')) res += '\n';
          write(tk.v);
          if (['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'VALUES', 'SET', 'ON'].indexOf(up) >= 0) newline();
          continue;
        }
        if (tk.v === '(') {
          if (!lineStart && res.length && !/\s$/.test(res)) res += '';
          write('(');
          parenDepth++;
          if (tokens[i + 1] && tokens[i + 1].k === 'word' && tokens[i + 1].kw) { newline(); indent++; }
          continue;
        }
        if (tk.v === ')') {
          parenDepth = Math.max(0, parenDepth - 1);
          res = res.replace(/[ \t]*$/, '');
          write(')');
          continue;
        }
        if (tk.v === ',') {
          res = res.replace(/[ \t]+$/, '');
          write(',');
          if (parenDepth === 0) newline(); else write(' ');
          continue;
        }
        if (tk.v === ';') {
          res = res.replace(/[ \t]+$/, '');
          write(';');
          if (i < tokens.length - 1) { res += '\n\n'; }
          indent = 0; parenDepth = 0;
          continue;
        }
        if (tk.k === 'comment') {
          if (!lineStart) newline();
          write(tk.v); newline(); continue;
        }
        if (!lineStart && !res.endsWith('\n') && !res.endsWith(' ')) write(' ');
        write(tk.v);
      }
      out.value = res.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
      info.textContent = tokens.length + ' 个词法单元 · ' + sql.split(/\r?\n/).length + ' 行 → ' + out.value.split('\n').length + ' 行';
    }
    $('#sqFmt', root).addEventListener('click', () => run('fmt'));
    $('#sqMin', root).addEventListener('click', () => run('min'));
    input.addEventListener('input', K.debounce(() => run('fmt'), 260));
    $('#sqCopy', root).addEventListener('click', () => ctx.copy(out.value, 'SQL 已复制'));
    $('#sqSample', root).addEventListener('click', () => { input.value = SAMPLE; run('fmt'); });
    $('#sqClear', root).addEventListener('click', () => { input.value = ''; out.value = ''; info.textContent = ''; input.focus(); });
    input.value = SAMPLE;
    run('fmt');
  };

  /* ---------- JSON 路径提取 ---------- */
  BT.jsonpath = function (root, ctx) {
    const SAMPLE = JSON.stringify({ site: 'cfi.ccwu.cc', meta: { toolCount: 332, boxes: 14 }, tools: [{ id: 'ip', name: 'IP 查询', box: 'net' }, { id: 'json', name: 'JSON 格式化', box: 'dev' }, { id: 'qr', name: '二维码生成', box: 'dev' }] }, null, 2);
    root.innerHTML = `
      <div class="panel">
        <div class="field">
          <label class="field-label" for="jpIn">JSON 数据</label>
          <textarea class="textarea textarea-mono" id="jpIn" style="min-height:180px" spellcheck="false"></textarea>
        </div>
        <div class="form-row">
          <div class="field grow">
            <label class="field-label" for="jpPath">路径表达式 <span>例如 meta.toolCount、tools[1].name、tools[*].id</span></label>
            <input class="input input-mono" id="jpPath" type="text" value="tools[*].name" spellcheck="false" autocomplete="off">
          </div>
          <button class="btn btn-primary" type="button" id="jpCopy">复制提取结果</button>
        </div>
        <div class="chip-row">
          <span class="micro-label">示例路径</span>
          <button class="chip" type="button" data-jp="site">site</button>
          <button class="chip" type="button" data-jp="meta.toolCount">meta.toolCount</button>
          <button class="chip" type="button" data-jp="tools[0].name">tools[0].name</button>
          <button class="chip" type="button" data-jp="tools[*].id">tools[*].id</button>
          <button class="chip" type="button" data-jp="meta.*">meta.*</button>
        </div>
        <div class="alert alert-error" id="jpError" hidden></div>
        <div class="stat-tiles" id="jpStats"></div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="jpOut">提取结果（JSON）</label><textarea class="textarea textarea-mono" id="jpOut" readonly spellcheck="false"></textarea></div>
          <div class="result-box"><div class="result-head"><span class="result-title">类型与路径</span></div><div id="jpInfo" class="plain-list"></div></div>
        </div>
      </div>`;
    const input = $('#jpIn', root), pathEl = $('#jpPath', root), out = $('#jpOut', root), err = $('#jpError', root), stats = $('#jpStats', root), info = $('#jpInfo', root);
    let lastText = '';
    function parsePath(expr) {
      const tokens = [];
      const re = /([A-Za-z_$][\w$-]*)|\[(\d+|\*|'[^']*'|"[^"]*")\]|(\*)|\./g;
      let m;
      while ((m = re.exec(expr))) {
        if (m[1]) tokens.push({ t: 'key', v: m[1] });
        else if (m[2]) {
          const inner = m[2];
          if (inner === '*') tokens.push({ t: 'wild' });
          else if (/^\d+$/.test(inner)) tokens.push({ t: 'idx', v: Number(inner) });
          else tokens.push({ t: 'key', v: inner.slice(1, -1) });
        } else if (m[3]) tokens.push({ t: 'wild' });
      }
      return tokens;
    }
    function getPath(data, tokens) {
      let cur = [data];
      tokens.forEach((tk) => {
        const next = [];
        cur.forEach((node) => {
          if (tk.t === 'key') {
            if (node && typeof node === 'object' && !Array.isArray(node) && Object.prototype.hasOwnProperty.call(node, tk.v)) next.push(node[tk.v]);
          } else if (tk.t === 'idx') {
            if (Array.isArray(node) && tk.v >= 0 && tk.v < node.length) next.push(node[tk.v]);
          } else if (tk.t === 'wild') {
            if (Array.isArray(node)) node.forEach((v) => next.push(v));
            else if (node && typeof node === 'object') Object.keys(node).forEach((k) => next.push(node[k]));
          }
        });
        cur = next;
      });
      return cur;
    }
    function typeName(v) {
      if (v === null) return 'null';
      if (Array.isArray(v)) return 'array[' + v.length + ']';
      if (typeof v === 'object') return 'object{' + Object.keys(v).length + '}';
      return typeof v;
    }
    function run() {
      err.hidden = true;
      let data;
      try { data = JSON.parse(input.value); } catch (e) { err.textContent = 'JSON 解析失败：' + e.message; err.hidden = false; stats.innerHTML = ''; out.value = ''; return; }
      const expr = pathEl.value.trim();
      if (!expr) { out.value = JSON.stringify(data, null, 2); lastText = out.value; stats.innerHTML = ''; info.innerHTML = '<span class="hint">未填写路径，默认显示全部 JSON。</span>'; return; }
      const tokens = parsePath(expr);
      const vals = getPath(data, tokens);
      if (!vals.length) {
        err.textContent = '路径没有匹配到任何值。请检查字段名与下标（从 0 开始），数组通配用 [*]。';
        err.hidden = false;
        out.value = ''; lastText = '';
        stats.innerHTML = K.statTiles([['匹配数量', '0', expr], ['类型', '—', '无结果'], ['JSON 单元格', '—', '未找到'], ['表达式', expr, tokens.length + ' 个片段']], 0);
        info.innerHTML = '<span class="hint">路径片段：' + esc(tokens.map((t) => t.t + (t.v != null ? ':' + t.v : '')).join(' → ')) + '</span>';
        return;
      }
      const result = vals.length === 1 ? vals[0] : vals;
      const text = JSON.stringify(result, null, 2);
      out.value = text; lastText = text;
      stats.innerHTML = K.statTiles([
        ['匹配数量', String(vals.length), '结果节点数'],
        ['结果类型', typeName(result), vals.length === 1 ? '单个值' : '自动合并为数组'],
        ['字符长度', text.length.toLocaleString('en-US'), '格式化后 JSON'],
        ['路径片段', String(tokens.length), expr],
      ], 0);
      info.innerHTML = vals.slice(0, 8).map((v, i) => `<div class="unit-line"><span>结果 ${i + 1} · ${typeName(v)}</span><strong>${esc(typeof v === 'object' && v !== null ? JSON.stringify(v).slice(0, 60) : String(v))}</strong></div>`).join('') + `<p class="hint" style="margin-top:8px">路径解析：${esc(tokens.map((t) => t.t + (t.v != null ? ':' + t.v : '')).join(' → '))}</p>`;
    }
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-jp]') : null;
      if (chip) { pathEl.value = chip.dataset.jp; run(); }
    });
    input.addEventListener('input', K.debounce(run, 180));
    pathEl.addEventListener('input', K.debounce(run, 120));
    $('#jpCopy', root).addEventListener('click', () => ctx.copy(lastText, '提取结果已复制'));
    input.value = SAMPLE;
    run();
  };

  /* ---------- Mock 数据生成 ---------- */
  BT.mock = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="mkCount">生成条数</label><input class="input input-num input-sm" id="mkCount" type="number" min="1" max="200" value="8"></div>
          <div class="field opt-field"><label class="field-label" for="mkFormat">输出格式</label><select class="select select-sm" id="mkFormat"><option value="json">JSON</option><option value="csv">CSV</option><option value="sql">SQL INSERT</option></select></div>
          <label class="switch" for="mkName"><input type="checkbox" id="mkName" checked><span class="switch-track" aria-hidden="true"></span><span>姓名</span></label>
          <label class="switch" for="mkEmail"><input type="checkbox" id="mkEmail" checked><span class="switch-track" aria-hidden="true"></span><span>邮箱</span></label>
          <label class="switch" for="mkPhone"><input type="checkbox" id="mkPhone" checked><span class="switch-track" aria-hidden="true"></span><span>手机号</span></label>
          <label class="switch" for="mkCompany"><input type="checkbox" id="mkCompany" checked><span class="switch-track" aria-hidden="true"></span><span>公司</span></label>
          <label class="switch" for="mkCity"><input type="checkbox" id="mkCity" checked><span class="switch-track" aria-hidden="true"></span><span>城市 / 地址</span></label>
          <label class="switch" for="mkDate"><input type="checkbox" id="mkDate" checked><span class="switch-track" aria-hidden="true"></span><span>日期</span></label>
          <label class="switch" for="mkIp"><input type="checkbox" id="mkIp" checked><span class="switch-track" aria-hidden="true"></span><span>IP 地址</span></label>
          <label class="switch" for="mkUuid"><input type="checkbox" id="mkUuid" checked><span class="switch-track" aria-hidden="true"></span><span>UUID</span></label>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="mkRun">重新生成</button>
          <button class="btn btn-ghost btn-sm" type="button" id="mkCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="mkDownload">下载文件</button>
          <button class="btn btn-ghost btn-sm" type="button" id="mkClear">清空</button>
        </div>
        <div class="stat-tiles" id="mkStats"></div>
        <div class="field"><label class="field-label" for="mkOut">生成结果</label><textarea class="textarea textarea-mono textarea-lg" id="mkOut" readonly spellcheck="false"></textarea></div>
        <div class="alert alert-error" id="mkError" hidden></div>
        <p class="hint">所有姓名、邮箱、地址均为随机组合的示例数据，不对应真实个人；生成结果可直接用于开发联调与排版测试。</p>
      </div>`;
    const FIRST = ['子涵', '一诺', '浩然', '思远', '雨桐', '嘉宁', '明哲', '知夏', '书瑶', '景行', '安然', '星河', '若溪', '云舟', '清和', '时安'];
    const LAST = ['林', '陈', '周', '许', '沈', '顾', '陆', '苏', '江', '程', '宋', '唐', '季', '白', '叶', '温'];
    const CITIES = ['厦门', '上海', '杭州', '北京', '深圳', '广州', '成都', '南京', '武汉', '苏州', '西安', '青岛', '宁波', '长沙', '重庆', '天津', '福州', '无锡'];
    const STREETS = ['观日路', '文园路', '中山路', '滨北大道', '思明南路', '科技一路', '软件园二期', '环岛东路', '湖滨北路', '长青路'];
    const CO = ['云盒科技', '星图网络', '青柠工作室', '山屿信息', '方格软件', '远帆数据', '拾光设计', '木棉互动', '潮汐云', '极简实验室', '北纬网络', '像素森林'];
    const SUF = ['有限公司', '科技有限公司', '网络工作室', '信息技术有限公司'];
    const DOMAINS = ['example.com', 'cfi.ccwu.cc', 'demo.dev', 'mail.test', 'sample.cn'];
    let lastFormat = 'json', lastOut = '';
    function uuid() { return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.floor(Math.random() * 16); return (c === 'x' ? r : (r & 3) | 8).toString(16); }); }
    function run() {
      const count = Math.max(1, Math.min(200, parseInt($('#mkCount', root).value, 10) || 8));
      const fields = [];
      if ($('#mkName', root).checked) fields.push('name');
      if ($('#mkEmail', root).checked) fields.push('email');
      if ($('#mkPhone', root).checked) fields.push('phone');
      if ($('#mkCompany', root).checked) fields.push('company');
      if ($('#mkCity', root).checked) fields.push('address');
      if ($('#mkDate', root).checked) fields.push('date');
      if ($('#mkIp', root).checked) fields.push('ip');
      if ($('#mkUuid', root).checked) fields.push('uuid');
      const fmt = $('#mkFormat', root).value;
      const err = $('#mkError', root), out = $('#mkOut', root);
      err.hidden = true;
      if (!fields.length) { err.textContent = '至少勾选一个字段再生成。'; err.hidden = false; out.value = ''; $('#mkStats', root).innerHTML = ''; return; }
      const rows = [];
      for (let i = 1; i <= count; i++) {
        const first = K.pick(FIRST), last = K.pick(LAST), city = K.pick(CITIES), co = K.pick(CO) + K.pick(SUF);
        const o = { id: i };
        if (fields.indexOf('name') >= 0) o.name = last + first;
        if (fields.indexOf('email') >= 0) o.email = (last.toLowerCase() + first + (10 + K.randomInt(90))) + '@' + K.pick(DOMAINS);
        if (fields.indexOf('phone') >= 0) o.phone = '1' + K.pick(['3', '5', '7', '8', '9']) + String(100000000 + K.randomInt(900000000));
        if (fields.indexOf('company') >= 0) o.company = co;
        if (fields.indexOf('address') >= 0) o.address = city + '市' + K.pick(STREETS) + (1 + K.randomInt(199)) + '号';
        if (fields.indexOf('date') >= 0) { const d = new Date(2020 + K.randomInt(7), K.randomInt(12), 1 + K.randomInt(28)); o.date = d.toISOString().slice(0, 10); }
        if (fields.indexOf('ip') >= 0) o.ip = [10 + K.randomInt(190), K.randomInt(256), K.randomInt(256), 1 + K.randomInt(253)].join('.');
        if (fields.indexOf('uuid') >= 0) o.uuid = uuid();
        rows.push(o);
      }
      const keys = Object.keys(rows[0]);
      let text = '';
      if (fmt === 'json') text = JSON.stringify(rows, null, 2);
      else if (fmt === 'csv') {
        const q = (v) => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
        text = keys.join(',') + '\n' + rows.map((r) => keys.map((k) => q(r[k])).join(',')).join('\n');
      } else {
        text = rows.map((r) => `INSERT INTO mock_users (${keys.join(', ')}) VALUES (${keys.map((k) => typeof r[k] === 'number' ? r[k] : "'" + String(r[k]).replace(/'/g, "''") + "'").join(', ')});`).join('\n');
      }
      out.value = text; lastOut = text; lastFormat = fmt;
      $('#mkStats', root).innerHTML = K.statTiles([
        ['记录数', String(rows.length), '每条 ' + keys.length + ' 个字段'],
        ['输出格式', fmt.toUpperCase(), fmt === 'sql' ? 'INSERT 语句' : fmt === 'csv' ? '逗号分隔' : '对象数组'],
        ['字段', String(keys.length), keys.slice(1, 5).join(', ') + (keys.length > 5 ? '…' : '')],
        ['体积', K.fmtBytes(K.bytes(text).length), 'UTF-8'],
      ], 0);
    }
    $('#mkRun', root).addEventListener('click', run);
    root.addEventListener('change', (e) => { if (e.target instanceof Element && (e.target.closest('.opt-bar') || e.target.id === 'mkFormat' || e.target.id === 'mkCount')) run(); });
    $('#mkCopy', root).addEventListener('click', () => ctx.copy(lastOut || '暂无数据', 'Mock 数据已复制'));
    $('#mkDownload', root).addEventListener('click', () => { if (!lastOut) { ctx.toast('先生成数据'); return; } const ext = lastFormat === 'json' ? 'json' : lastFormat === 'csv' ? 'csv' : 'sql'; ctx.download('box-mock.' + ext, lastOut, 'text/plain;charset=utf-8'); });
    $('#mkClear', root).addEventListener('click', () => { lastOut = ''; $('#mkOut', root).value = ''; $('#mkStats', root).innerHTML = ''; });
    run();
  };

  /* ---------- JSON 转 TypeScript ---------- */
  BT.json2ts = function (root, ctx) {
    const SAMPLE = JSON.stringify({ id: 1024, name: 'cfi.ccwu.cc', active: true, meta: { tools: 332, boxes: 14, tags: ['tools', 'pixel', 'fast'] }, owner: { name: 'WZ', email: 'hi@cfi.ccwu.cc' }, scores: [98, 95, 100], note: null }, null, 2);
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="jtsRoot">根接口名</label><input class="input input-sm input-mono" id="jtsRoot" type="text" value="Root" spellcheck="false"></div>
          <label class="switch" for="jtsExport"><input type="checkbox" id="jtsExport" checked><span class="switch-track" aria-hidden="true"></span><span>添加 export</span></label>
          <label class="switch" for="jtsOptional"><input type="checkbox" id="jtsOptional"><span class="switch-track" aria-hidden="true"></span><span>所有字段可选</span></label>
          <label class="switch" for="jtsReadonly"><input type="checkbox" id="jtsReadonly"><span class="switch-track" aria-hidden="true"></span><span>readonly</span></label>
        </div>
        <div class="grid-2">
          <div class="field"><label class="field-label" for="jtsIn">JSON 输入</label><textarea class="textarea textarea-mono" id="jtsIn" style="min-height:200px" spellcheck="false"></textarea></div>
          <div class="field"><label class="field-label" for="jtsOut">TypeScript 输出</label><textarea class="textarea textarea-mono" id="jtsOut" readonly style="min-height:200px" spellcheck="false"></textarea></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="jtsCopy">复制 TypeScript</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jtsDownload">下载 .ts</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jtsSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jtsClear">清空</button>
        </div>
        <div class="alert alert-error" id="jtsError" hidden></div>
        <div class="stat-tiles" id="jtsStats"></div>
        <p class="hint">数组会自动合并元素类型；对象数组的元素会提取为独立接口并以单数命名，字段名含特殊字符时会自动加引号。</p>
      </div>`;
    const input = $('#jtsIn', root), out = $('#jtsOut', root), err = $('#jtsError', root);
    function singular(word) {
      const w = word.replace(/[^A-Za-z0-9_$]/g, '') || 'Item';
      const up = w.charAt(0).toUpperCase() + w.slice(1);
      if (/ies$/i.test(up)) return up.slice(0, -3) + 'y';
      if (/(ses|xes|zes|ches|shes)$/i.test(up)) return up.slice(0, -2);
      if (/s$/i.test(up) && !/ss$/i.test(up)) return up.slice(0, -1);
      return up;
    }
    function pascal(s) { return String(s || '').replace(/[^A-Za-z0-9]+/g, ' ').trim().split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('') || 'Item'; }
    function propKey(k) { return /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k); }
    function run() {
      err.hidden = true;
      let data;
      try { data = JSON.parse(input.value); } catch (e) { err.textContent = 'JSON 解析失败：' + e.message; err.hidden = false; out.value = ''; return; }
      const rootName = pascal($('#jtsRoot', root).value || 'Root');
      const useExport = $('#jtsExport', root).checked;
      const allOptional = $('#jtsOptional', root).checked;
      const readonly = $('#jtsReadonly', root).checked;
      const decls = [];
      let ifaceCount = 0;
      function literalType(v) {
        if (v === null) return 'null';
        const t = typeof v;
        if (t === 'string') return 'string';
        if (t === 'number') return Number.isInteger(v) ? 'number' : 'number';
        if (t === 'boolean') return 'boolean';
        return 'unknown';
      }
      function infer(value, hintName, depth) {
        if (value === null || value === undefined) return 'null';
        if (Array.isArray(value)) {
          if (!value.length) return 'unknown[]';
          const types = Array.from(new Set(value.map((v) => infer(v, hintName, depth))));
          if (types.length === 1) return types[0].includes(' | ') ? '(' + types[0] + ')[]' : types[0] + '[]';
          return '(' + types.join(' | ') + ')[]';
        }
        if (typeof value === 'object') {
          const name = pascal(hintName || 'Nested');
          const props = Object.keys(value).map((k) => {
            const opt = allOptional || value[k] === null ? '?' : '';
            const typ = infer(value[k], singular(k) || 'Item', depth + 1);
            return `  ${readonly ? 'readonly ' : ''}${propKey(k)}${opt}: ${typ};`;
          });
          decls.push(`${useExport ? 'export ' : ''}interface ${name} {\n${props.join('\n')}\n}`);
          ifaceCount++;
          return name;
        }
        return literalType(value);
      }
      const rootType = infer(data, rootName, 0);
      let code = decls.join('\n\n');
      if (rootType !== rootName) code += (code ? '\n\n' : '') + `${useExport ? 'export ' : ''}type ${rootName} = ${rootType};`;
      out.value = code + '\n';
      const lines = code.split('\n').length;
      $('#jtsStats', root).innerHTML = K.statTiles([
        ['接口数量', String(ifaceCount), '自动拆分嵌套对象'],
        ['代码行数', String(lines), '含类型声明'],
        ['根类型', rootName, rootType === rootName ? '对象接口' : '别名'],
        ['输出体积', K.fmtBytes(K.bytes(out.value).length), 'UTF-8'],
      ], 0);
    }
    input.addEventListener('input', K.debounce(run, 200));
    ['#jtsRoot', '#jtsExport', '#jtsOptional', '#jtsReadonly'].forEach((sel) => $(sel, root).addEventListener(sel === '#jtsRoot' ? 'input' : 'change', K.debounce(run, 100)));
    $('#jtsCopy', root).addEventListener('click', () => ctx.copy(out.value, 'TypeScript 已复制'));
    $('#jtsDownload', root).addEventListener('click', () => { if (!out.value) { ctx.toast('还没有可下载的内容'); return; } ctx.download('box-types.ts', out.value, 'text/plain;charset=utf-8'); });
    $('#jtsSample', root).addEventListener('click', () => { input.value = SAMPLE; run(); });
    $('#jtsClear', root).addEventListener('click', () => { input.value = ''; out.value = ''; $('#jtsStats', root).innerHTML = ''; err.hidden = true; input.focus(); });
    input.value = SAMPLE;
    run();
  };

  /* ---------- JWT 解码器 ---------- */
  BT.jwt = function (root, ctx) {
    const b64u = (obj) => btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const now = Math.floor(Date.now() / 1000);
    const SAMPLE = b64u({ alg: 'HS256', typ: 'JWT' }) + '.' + b64u({ sub: '1234567890', name: 'WZ User', role: 'admin', iat: now - 3600, exp: now + 86400 * 7 }) + '.c2lnbmF0dXJlLWRlbW8tbm90LXZlcmlmaWVk';
    root.innerHTML = `
      <div class="panel">
        <div class="field">
          <label class="field-label" for="jwtIn">粘贴 JWT <span>Header.Payload.Signature</span></label>
          <textarea class="textarea textarea-mono" id="jwtIn" style="min-height:120px" spellcheck="false" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."></textarea>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="jwtDecode">解码</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jwtSample">载入示例 Token</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jwtClear">清空</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jwtCopyPayload">复制 Payload</button>
        </div>
        <div class="alert alert-error" id="jwtError" hidden></div>
        <div class="stat-tiles" id="jwtStats"></div>
        <div class="grid-2">
          <div class="result-box"><div class="result-head"><span class="result-title">HEADER</span></div><pre class="result-pre" id="jwtHeader">—</pre></div>
          <div class="result-box"><div class="result-head"><span class="result-title">PAYLOAD</span></div><pre class="result-pre" id="jwtPayload">—</pre></div>
        </div>
        <div class="result-box">
          <div class="result-head"><span class="result-title">CLAIMS 说明</span><span class="badge" id="jwtSigBadge">未校验签名</span></div>
          <div id="jwtClaims"></div>
        </div>
        <div class="alert alert-info">本工具只做 Base64URL 解码，不验证签名真伪，也不会发送 Token 到任何服务器。请勿在不可信页面粘贴生产环境凭证。</div>
      </div>`;
    const input = $('#jwtIn', root), err = $('#jwtError', root), stats = $('#jwtStats', root), headerEl = $('#jwtHeader', root), payloadEl = $('#jwtPayload', root), claimsEl = $('#jwtClaims', root);
    function b64uDecode(str) {
      str = str.replace(/-/g, '+').replace(/_/g, '/');
      while (str.length % 4) str += '=';
      const bin = atob(str);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    }
    const CLAIM_DOC = { iss: '签发者 Issuer', sub: '主题 Subject（通常是用户 ID）', aud: '受众 Audience', exp: '过期时间 Expiration', nbf: '生效时间 Not Before', iat: '签发时间 Issued At', jti: '唯一标识 JWT ID', name: '用户名', role: '角色', scope: '权限范围' };
    const fmtTs = (n) => { if (!Number.isFinite(n)) return '—'; const d = new Date(n * 1000); return d.toLocaleString('zh-CN', { hour12: false }); };
    function run() {
      err.hidden = true;
      const token = input.value.trim().replace(/^Bearer\s+/i, '');
      if (!token) { err.textContent = '请输入 JWT Token。'; err.hidden = false; return; }
      const parts = token.split('.');
      if (parts.length !== 3) { err.textContent = 'JWT 应包含 3 段（Header.Payload.Signature），当前为 ' + parts.length + ' 段。'; err.hidden = false; return; }
      let header, payload;
      try { header = JSON.parse(b64uDecode(parts[0])); } catch (e) { err.textContent = 'Header 解码失败：不是有效的 Base64URL JSON。'; err.hidden = false; return; }
      try { payload = JSON.parse(b64uDecode(parts[1])); } catch (e2) { err.textContent = 'Payload 解码失败：' + e2.message; err.hidden = false; return; }
      headerEl.textContent = JSON.stringify(header, null, 2);
      payloadEl.textContent = JSON.stringify(payload, null, 2);
      const nowSec = Math.floor(Date.now() / 1000);
      let expState = '无 exp';
      if (Number.isFinite(payload.exp)) expState = payload.exp <= nowSec ? '已过期' : '有效期内';
      stats.innerHTML = K.statTiles([
        ['ALG', header.alg || '—', '签名算法'],
        ['STATE', expState, payload.exp ? '到期 ' + fmtTs(payload.exp) : '未设置过期时间'],
        ['ISSUED', payload.iat ? fmtTs(payload.iat) : '—', 'iat 签发时间'],
        ['SIGNATURE', parts[2] ? String(parts[2]).length + ' 字符' : '空', '仅显示，不校验'],
      ], 1);
      const keys = Object.keys(payload);
      claimsEl.innerHTML = keys.length ? K.kv(keys.map((k) => {
        let v = payload[k];
        if ((k === 'exp' || k === 'iat' || k === 'nbf') && Number.isFinite(v)) v = fmtTs(v) + '（' + v + '）';
        else if (typeof v === 'object') v = JSON.stringify(v);
        return [(CLAIM_DOC[k] || k), String(v)];
      }), true) : '<p class="hint">Payload 为空。</p>';
    }
    $('#jwtDecode', root).addEventListener('click', run);
    input.addEventListener('input', K.debounce(run, 240));
    $('#jwtSample', root).addEventListener('click', () => { input.value = SAMPLE; run(); });
    $('#jwtClear', root).addEventListener('click', () => { input.value = ''; err.hidden = true; stats.innerHTML = ''; headerEl.textContent = '—'; payloadEl.textContent = '—'; claimsEl.innerHTML = ''; input.focus(); });
    $('#jwtCopyPayload', root).addEventListener('click', () => ctx.copy(payloadEl.textContent === '—' ? '' : payloadEl.textContent, 'Payload 已复制'));
    input.value = SAMPLE;
    run();
  };

  /* ---------- HTML 美化压缩 ---------- */
  BT.htmlfmt = function (root, ctx) {
    const SAMPLE = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>cfi.ccwu.cc</title><style>body{margin:0;font-family:system-ui}</style></head><body><main class="box"><h1>打开百宝箱</h1><p>轻量、免登录、即开即用的工具集。</p><ul><li><a href="/ip">IP 查询</a></li><li><a href="/json">JSON 格式化</a></li></ul></main></body></html>';
    root.innerHTML = `
      <div class="panel">
        <div class="field"><label class="field-label" for="hfIn">HTML 输入</label><textarea class="textarea textarea-mono" id="hfIn" style="min-height:180px" spellcheck="false"></textarea></div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="hfPretty">美化缩进</button>
          <button class="btn btn-ghost btn-sm" type="button" id="hfMin">压缩 HTML</button>
          <button class="btn btn-ghost btn-sm" type="button" id="hfCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="hfSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="hfClear">清空</button>
        </div>
        <div class="stat-tiles" id="hfStats"></div>
        <div class="field"><label class="field-label" for="hfOut">输出结果</label><textarea class="textarea textarea-mono textarea-lg" id="hfOut" readonly spellcheck="false"></textarea></div>
        <p class="hint">美化模式按标签层级缩进，<code>pre</code> / <code>textarea</code> / <code>script</code> / <code>style</code> 内部内容保持原样；压缩模式会移除注释（保留条件注释）与标签间多余空白。</p>
      </div>`;
    const input = $('#hfIn', root), out = $('#hfOut', root), stats = $('#hfStats', root);
    const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
    const RAW = new Set(['pre', 'textarea', 'script', 'style']);
    function splitTokens(html) {
      const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/?[A-Za-z][^>]*>|[^<]+/gi;
      return html.match(re) || [];
    }
    function pretty(html) {
      const tokens = splitTokens(html);
      let res = '', indent = 0, rawTag = null;
      const pad = () => '  '.repeat(Math.max(0, indent));
      for (let i = 0; i < tokens.length; i++) {
        const tk = tokens[i];
        if (rawTag) {
          res += tk;
          if (new RegExp('</' + rawTag + '\\s*>', 'i').test(tk)) rawTag = null;
          continue;
        }
        if (/^<!--/.test(tk) || /^<!doctype/i.test(tk)) { res += pad() + tk.trim() + '\n'; continue; }
        const mClose = tk.match(/^<\/([A-Za-z0-9-]+)/);
        const mOpen = tk.match(/^<([A-Za-z][A-Za-z0-9-]*)\b[^>]*>$/);
        if (mClose) {
          const name = mClose[1].toLowerCase();
          indent = Math.max(0, indent - 1);
          res = res.replace(/\n+$/, '\n');
          res += pad() + tk.trim() + '\n';
          continue;
        }
        if (mOpen) {
          const name = mOpen[1].toLowerCase();
          const selfClose = /\/>$/.test(tk) || VOID.has(name);
          res += pad() + tk.trim();
          if (selfClose) { res += '\n'; continue; }
          if (RAW.has(name)) { rawTag = name; res += tk.trim(); continue; }
          indent++;
          const next = tokens[i + 1];
          if (next && next.trim() && !/^</.test(next.trim())) {
            res = res.replace(/\n$/, '');
            // inline text stays on the same line
            const text = next.trim();
            res += text;
            i++;
            const after = tokens[i + 1];
            if (after && new RegExp('^</' + name + '\\s*>$', 'i').test(after.trim())) { res += after.trim() + '\n'; i++; indent = Math.max(0, indent - 1); }
            else res += '\n';
          } else res += '\n';
          continue;
        }
        const txt = tk.replace(/\s+/g, ' ').trim();
        if (txt) res += pad() + txt + '\n';
      }
      return res.replace(/\n{3,}/g, '\n\n').trim();
    }
    function minify(html) {
      const tokens = splitTokens(html);
      let res = '', rawTag = null;
      for (const tk of tokens) {
        if (rawTag) { res += tk; if (new RegExp('</' + rawTag + '\\s*>', 'i').test(tk)) rawTag = null; continue; }
        if (/^<!--/.test(tk)) { if (/^<!--\[if|^<!--<!\[endif/i.test(tk)) res += tk; continue; }
        if (/^<!doctype/i.test(tk)) { res += tk.trim(); continue; }
        const mOpen = tk.match(/^<([A-Za-z][A-Za-z0-9-]*)\b/);
        if (mOpen && RAW.has(mOpen[1].toLowerCase()) && !/\/>$/.test(tk)) { rawTag = mOpen[1].toLowerCase(); res += tk; continue; }
        if (/^</.test(tk)) { res += tk.replace(/\s+/g, ' ').trim(); continue; }
        const txt = tk.replace(/\s+/g, ' ').trim();
        if (txt) res += txt;
      }
      return res.trim();
    }
    function run(mode) {
      const src = input.value;
      out.value = mode === 'min' ? minify(src) : pretty(src);
      const a = K.bytes(src).length, b = K.bytes(out.value).length;
      stats.innerHTML = K.statTiles([
        ['模式', mode === 'min' ? '压缩' : '美化', mode === 'min' ? '移除注释与空白' : '2 空格缩进'],
        ['原始大小', K.fmtBytes(a), a.toLocaleString('en-US') + ' B'],
        ['输出大小', K.fmtBytes(b), b.toLocaleString('en-US') + ' B'],
        ['变化', (b <= a ? '-' : '+') + Math.abs(((b - a) / Math.max(1, a)) * 100).toFixed(1) + '%', out.value.split('\n').length + ' 行'],
      ], 2);
    }
    $('#hfPretty', root).addEventListener('click', () => run('pretty'));
    $('#hfMin', root).addEventListener('click', () => run('min'));
    $('#hfCopy', root).addEventListener('click', () => ctx.copy(out.value, 'HTML 已复制'));
    $('#hfSample', root).addEventListener('click', () => { input.value = SAMPLE; run('pretty'); });
    $('#hfClear', root).addEventListener('click', () => { input.value = ''; out.value = ''; stats.innerHTML = ''; input.focus(); });
    input.value = SAMPLE;
    run('pretty');
  };

  /* ---------- CSS 美化压缩 ---------- */
  BT.cssfmt = function (root, ctx) {
    const SAMPLE = '/* cfi.ccwu.cc */.hero{display:flex;gap:24px;padding:64px 0;background:#F4F5F3}.hero-title{font-family:"Space Grotesk",system-ui,sans-serif;font-size:clamp(3rem,7vw,5.4rem);line-height:.98;letter-spacing:-.06em;color:#111}.hl{background:#D4FF33;border-radius:14px;padding:0 .12em}@media (max-width:680px){.hero{padding:34px 0;gap:32px}.hero-title{font-size:2.8rem}}';
    root.innerHTML = `
      <div class="panel">
        <div class="field"><label class="field-label" for="cfIn">CSS 输入</label><textarea class="textarea textarea-mono" id="cfIn" style="min-height:160px" spellcheck="false"></textarea></div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="cfPretty">美化缩进</button>
          <button class="btn btn-ghost btn-sm" type="button" id="cfMin">压缩 CSS</button>
          <button class="btn btn-ghost btn-sm" type="button" id="cfCopy">复制结果</button>
          <button class="btn btn-ghost btn-sm" type="button" id="cfSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="cfClear">清空</button>
        </div>
        <div class="stat-tiles" id="cfStats"></div>
        <div class="field"><label class="field-label" for="cfOut">输出结果</label><textarea class="textarea textarea-mono textarea-lg" id="cfOut" readonly spellcheck="false"></textarea></div>
      </div>`;
    const input = $('#cfIn', root), out = $('#cfOut', root), stats = $('#cfStats', root);
    function stripComments(s) { return s.replace(/\/\*[\s\S]*?\*\//g, ''); }
    function tokenizeCss(css) {
      const tokens = [];
      let i = 0, buf = '';
      const flush = () => { if (buf.trim()) tokens.push({ t: 'txt', v: buf.trim() }); buf = ''; };
      while (i < css.length) {
        const c = css[i];
        if (c === '/' && css[i + 1] === '*') {
          flush();
          const j = css.indexOf('*/', i + 2);
          const end = j < 0 ? css.length : j + 2;
          tokens.push({ t: 'comment', v: css.slice(i, end) });
          i = end; continue;
        }
        if (c === '"' || c === "'") {
          let j = i + 1;
          while (j < css.length && css[j] !== c) { if (css[j] === '\\') j++; j++; }
          buf += css.slice(i, Math.min(css.length, j + 1)); i = j + 1; continue;
        }
        if (c === '{' || c === '}' || c === ';') {
          flush(); tokens.push({ t: c, v: c }); i++; continue;
        }
        buf += c; i++;
      }
      flush();
      return tokens;
    }
    function pretty(css) {
      const tokens = tokenizeCss(css);
      let res = '', indent = 0, inBlock = false;
      const pad = () => '  '.repeat(Math.max(0, indent));
      for (const tk of tokens) {
        if (tk.t === 'comment') { if (res && !res.endsWith('\n')) res += '\n'; res += pad() + tk.v + '\n'; continue; }
        if (tk.t === 'txt') {
          const parts = tk.v.split(';').map((s) => s.trim()).filter(Boolean);
          if (!inBlock) {
            if (parts.length) { res += (res && !res.endsWith('\n') ? '\n' : '') + pad() + parts.join(', ') + ' '; }
          } else {
            if (res && !res.endsWith('\n') && !/\{\s*$/.test(res)) res += '\n';
            parts.forEach((p) => { res += pad() + p + ';\n'; });
          }
          continue;
        }
        if (tk.t === '{') { res = res.replace(/\s+$/, '') + ' {\n'; indent++; inBlock = true; continue; }
        if (tk.t === '}') { indent = Math.max(0, indent - 1); res = res.replace(/\n+$/, '\n'); res += pad() + '}\n'; inBlock = indent > 0; if (!inBlock) res += '\n'; continue; }
        if (tk.t === ';') { res = res.replace(/\s+$/, '') + ';\n'; }
      }
      return res.replace(/\n{3,}/g, '\n\n').trim();
    }
    function minify(css) {
      let s = stripComments(css);
      let out = '', i = 0;
      const tokens = tokenizeCss(s);
      tokens.forEach((tk) => {
        if (tk.t === 'comment') return;
        if (tk.t === 'txt') {
          let t = tk.v.replace(/\s+/g, ' ').trim();
          t = t.replace(/\s*([>+~,:])\s*/g, '$1').replace(/\s*;\s*/g, ';');
          t = t.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
          out += t;
        } else out += tk.v;
      });
      return out.replace(/;}/g, '}').replace(/\s*\{\s*/g, '{').replace(/\s*\}\s*/g, '}').replace(/:\s+/g, ':').trim();
    }
    function run(mode) {
      const src = input.value;
      out.value = mode === 'min' ? minify(src) : pretty(src);
      const a = K.bytes(src).length, b = K.bytes(out.value).length;
      stats.innerHTML = K.statTiles([
        ['模式', mode === 'min' ? '压缩' : '美化', mode === 'min' ? '可直接部署' : '2 空格缩进'],
        ['原始大小', K.fmtBytes(a), a.toLocaleString('en-US') + ' B'],
        ['输出大小', K.fmtBytes(b), b.toLocaleString('en-US') + ' B'],
        ['变化', (b <= a ? '-' : '+') + Math.abs(((b - a) / Math.max(1, a)) * 100).toFixed(1) + '%', out.value.split('\n').length + ' 行'],
      ], 2);
    }
    $('#cfPretty', root).addEventListener('click', () => run('pretty'));
    $('#cfMin', root).addEventListener('click', () => run('min'));
    $('#cfCopy', root).addEventListener('click', () => ctx.copy(out.value, 'CSS 已复制'));
    $('#cfSample', root).addEventListener('click', () => { input.value = SAMPLE; run('pretty'); });
    $('#cfClear', root).addEventListener('click', () => { input.value = ''; out.value = ''; stats.innerHTML = ''; input.focus(); });
    input.value = SAMPLE;
    run('pretty');
  };

  /* ---------- Cron 表达式解析 ---------- */
  BT.cron = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="field grow">
            <label class="field-label" for="crIn">Cron 表达式 <span>5 段：分 时 日 月 周</span></label>
            <input class="input input-mono" id="crIn" type="text" value="*/15 9-18 * * 1-5" spellcheck="false" autocomplete="off">
          </div>
          <button class="btn btn-primary" type="button" id="crCopy">复制解析摘要</button>
        </div>
        <div class="chip-row">
          <span class="micro-label">PRESETS</span>
          <button class="chip" type="button" data-cr="*/5 * * * *">每 5 分钟</button>
          <button class="chip" type="button" data-cr="0 9 * * 1-5">工作日 9 点</button>
          <button class="chip" type="button" data-cr="0 0 * * *">每天零点</button>
          <button class="chip" type="button" data-cr="30 3 * * 0">每周日凌晨</button>
          <button class="chip" type="button" data-cr="0 0 1 * *">每月 1 号</button>
        </div>
        <div class="alert alert-error" id="crError" hidden></div>
        <div class="stat-tiles" id="crStats"></div>
        <div class="grid-2">
          <div class="result-box">
            <div class="result-head"><span class="result-title">字段解析</span></div>
            <div id="crFields"></div>
          </div>
          <div class="result-box">
            <div class="result-head"><span class="result-title">接下来 6 次执行时间</span><span class="hint">本地时区</span></div>
            <div id="crNext"></div>
          </div>
        </div>
        <div class="alert alert-info" id="crDesc"></div>
        <p class="hint">支持 <code>*</code>、<code>*/n</code>、<code>a-b</code>、<code>a,b</code> 及英文月份 / 星期缩写（如 MON-FRI、JAN）。周字段 0 和 7 都表示周日。</p>
      </div>`;
    const input = $('#crIn', root), err = $('#crError', root), stats = $('#crStats', root), fieldsEl = $('#crFields', root), nextEl = $('#crNext', root), descEl = $('#crDesc', root);
    const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const DOWS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const DOW_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    let summary = '';
    function parseField(expr, min, max, names) {
      const vals = new Set();
      const upper = expr.toUpperCase();
      const parts = upper.split(',');
      for (const part of parts) {
        let step = 1, range = part;
        if (part.indexOf('/') >= 0) { const sp = part.split('/'); range = sp[0]; step = Number(sp[1]); if (!Number.isInteger(step) || step < 1) throw new Error('步长无效：' + part); }
        let lo, hi;
        if (range === '*' || range === '?') { lo = min; hi = max; }
        else if (range.indexOf('-') >= 0) {
          const ab = range.split('-'); lo = parseAtom(ab[0], names); hi = parseAtom(ab[1], names);
          if (lo == null || hi == null || lo < min || hi > max || lo > hi) throw new Error('范围无效：' + part);
        } else { lo = parseAtom(range, names); hi = lo; if (lo == null || lo < min || lo > max) throw new Error('取值无效：' + part); }
        if (hi > max) hi = max;
        for (let v = lo; v <= hi; v += step) vals.add(v);
      }
      return Array.from(vals).sort((a, b) => a - b);
    }
    function parseAtom(s, names) {
      if (/^\d+$/.test(s)) return Number(s);
      if (names && names.indexOf(s.toUpperCase()) >= 0) return names.indexOf(s.toUpperCase()) + (names === DOWS ? 0 : 1);
      return null;
    }
    function matchCron(cron, date) {
      return cron.min.indexOf(date.getMinutes()) >= 0 && cron.hour.indexOf(date.getHours()) >= 0 && cron.month.indexOf(date.getMonth() + 1) >= 0 && cron.dow.indexOf(date.getDay()) >= 0;
    }
    function run() {
      err.hidden = true;
      const parts = input.value.trim().split(/\s+/);
      if (parts.length !== 5) { err.textContent = '标准 Cron 需要 5 段（分 时 日 月 周），当前为 ' + parts.length + ' 段。'; err.hidden = false; stats.innerHTML = ''; fieldsEl.innerHTML = ''; nextEl.innerHTML = ''; descEl.textContent = ''; return; }
      let min, hour, dom, month, dow;
      try {
        min = parseField(parts[0], 0, 59, null);
        hour = parseField(parts[1], 0, 23, null);
        dom = parseField(parts[2], 1, 31, null);
        month = parseField(parts[3], 1, 12, MONTHS);
        dow = Array.from(new Set(parseField(parts[4], 0, 7, DOWS).map((d) => d === 7 ? 0 : d))).sort((a, b) => a - b);
      } catch (e) { err.textContent = '表达式解析失败：' + e.message; err.hidden = false; stats.innerHTML = ''; fieldsEl.innerHTML = ''; nextEl.innerHTML = ''; descEl.textContent = ''; return; }
      const cron = { min, hour, dom, month, dow };
      const domWild = parts[2] === '*'; const dowWild = parts[4] === '*';
      const next = [];
      const start = new Date(); start.setSeconds(0, 0); start.setMinutes(start.getMinutes() + 1);
      const cur = new Date(start.getTime());
      const limit = 366 * 24 * 60;
      for (let step = 0; step < limit && next.length < 6; step++) {
        const dayOk = domWild || dowWild ? (dom.indexOf(cur.getDate()) >= 0 && dow.indexOf(cur.getDay()) >= 0) : (dom.indexOf(cur.getDate()) >= 0 || dow.indexOf(cur.getDay()) >= 0);
        if (matchCron(cron, cur) && dayOk) next.push(new Date(cur.getTime()));
        cur.setMinutes(cur.getMinutes() + 1);
      }
      const fmt = (d) => `${d.getFullYear()}-${K.pad2(d.getMonth() + 1)}-${K.pad2(d.getDate())} ${K.pad2(d.getHours())}:${K.pad2(d.getMinutes())} ${DOW_CN[d.getDay()]}`;
      const explain = (arr, max, unit) => arr.length === max ? '每' + unit : arr.length <= 4 ? arr.join('、') : arr.slice(0, 4).join('、') + ' 等 ' + arr.length + ' 个';
      descEl.innerHTML = `<strong>含义：</strong>在 ${explain(min, 60, '分钟')} 分，${explain(hour, 24, '小时')} 时执行；日期为 ${parts[2] === '*' ? '每天' : explain(dom, 31, '天')}；月份为 ${parts[3] === '*' ? '每月' : month.join('、') + ' 月'}；星期为 ${parts[4] === '*' ? '每天' : dow.map((d) => DOW_CN[d]).join('、')}。`;
      stats.innerHTML = K.statTiles([
        ['字段数', '5', '标准 Unix Cron'],
        ['每分钟匹配', (min.length * hour.length) + ' 次 / 天', '粗略估算'],
        ['下次执行', next[0] ? fmt(next[0]).slice(5, 16) : '—', next[0] ? fmt(next[0]).slice(0, 11) : '一年内无匹配'],
        ['未来次数', String(next.length), '最多展示 6 次'],
      ], 2);
      const labels = ['分钟', '小时', '日', '月', '周'];
      const ranges = ['0-59', '0-23', '1-31', '1-12', '0-7'];
      const sets = [min, hour, dom, month, dow];
      fieldsEl.innerHTML = K.table(['字段', '原始值', '范围', '解析结果'], labels.map((l, i) => `<tr><td>${l}</td><td class="mono">${esc(parts[i])}</td><td class="mono">${ranges[i]}</td><td class="mono">${esc(sets[i].length <= 12 ? sets[i].join(', ') : sets[i].length + ' 个值')}</td></tr>`).join(''));
      nextEl.innerHTML = next.length ? next.map((d, i) => `<div class="unit-line"><strong>${fmt(d)}</strong><span>#${i + 1}</span></div>`).join('') : '<div class="empty-state"><strong>未来一年没有匹配时间</strong><span>请检查日期与月份是否冲突（例如 2 月 31 日）。</span></div>';
      summary = `Cron: ${parts.join(' ')}\n含义：${descEl.textContent.replace(/^含义：/, '')}\n接下来执行：\n${next.map(fmt).join('\n')}`;
    }
    input.addEventListener('input', K.debounce(run, 180));
    root.addEventListener('click', (e) => {
      const chip = e.target instanceof Element ? e.target.closest('[data-cr]') : null;
      if (chip) { input.value = chip.dataset.cr; run(); }
    });
    $('#crCopy', root).addEventListener('click', () => ctx.copy(summary || '暂无解析结果', 'Cron 摘要已复制'));
    run();
  };
})();
/* ==========================================================================
   cfi.ccwu.cc — v2.1 Dev Box additions (jsondiff, yamljson, envparse, html2md)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  /* ---------- JSON diff ---------- */
  BT.jsondiff = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="opt-bar">
          <label class="switch" for="jdStrict"><input type="checkbox" id="jdStrict" checked><span class="switch-track" aria-hidden="true"></span><span>区分 1 与 "1" 等类型差异</span></label>
          <label class="switch" for="jdSort"><input type="checkbox" id="jdSort" checked><span class="switch-track" aria-hidden="true"></span><span>对象键按字母排序后比较</span></label>
        </div>
        <div class="io-2col jd-col">
          <div class="field"><label class="field-label" for="jdA">原始 JSON（A）<span>修改前</span></label><textarea class="textarea textarea-mono textarea-lg" id="jdA" spellcheck="false" placeholder="粘贴原始 JSON…"></textarea></div>
          <div class="field"><label class="field-label" for="jdB">目标 JSON（B）<span>修改后</span></label><textarea class="textarea textarea-mono textarea-lg" id="jdB" spellcheck="false" placeholder="粘贴目标 JSON…"></textarea></div>
        </div>
        <div class="panel-actions">
          <button class="btn btn-primary btn-sm" type="button" id="jdCopy">复制差异报告</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jdSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jdSwap">交换 A / B</button>
          <button class="btn btn-ghost btn-sm" type="button" id="jdClear">清空</button>
        </div>
        <div class="alert alert-error" id="jdError" hidden></div>
        <div class="alert alert-info" id="jdSame" hidden>两份 JSON 完全一致，没有发现差异。</div>
        <div class="stat-tiles" id="jdStats" hidden></div>
        <div class="result-box" id="jdBox" hidden><div class="result-head"><span class="result-title">差异明细</span><span class="hint" id="jdHint">路径使用 $ 表示根，数组下标写在 [n] 中</span></div><div id="jdTable"></div></div>
        <div class="alert alert-info">比较会递归遍历对象与数组：数组按相同下标逐项比较，对象按并集键比较。新增项以 <span class="badge badge-acid">新增</span> 标出，删除项以 <span class="badge">删除</span> 标出，值变化以 <span class="badge">修改</span> 标出；类型不同也视为修改。本工具不做 JSON Patch（RFC 6902）输出，只提供按路径排列的可读差异列表，所有计算在本地完成。</div>
      </div>`;
    const aEl = $('#jdA', root), bEl = $('#jdB', root), strictEl = $('#jdStrict', root), sortEl = $('#jdSort', root), err = $('#jdError', root), sameEl = $('#jdSame', root), statsEl = $('#jdStats', root), boxEl = $('#jdBox', root), tableEl = $('#jdTable', root), hintEl = $('#jdHint', root);
    const SAMPLE_A = JSON.stringify({ name: 'cfi.ccwu.cc', version: '2.8.0', tools: 332, boxes: ['net', 'dev', 'daily', 'media'], features: { offline: true, login: false, pwa: true }, owner: { name: 'wz', site: 'https://cfi.ccwu.cc' } }, null, 2);
    const SAMPLE_B = JSON.stringify({ name: 'cfi.ccwu.cc', version: '2.6.0', tools: 225, boxes: ['net', 'dev', 'daily', 'ai'], features: { offline: true, login: false, pwa: true, darkMode: false }, owner: { name: 'wz', site: 'https://cfi.ccwu.cc', email: 'hi@cfi.ccwu.cc' } }, null, 2);
    let report = '';
    function fmt(v) {
      if (v === undefined) return '（不存在）';
      let s;
      try { s = JSON.stringify(v); } catch (e) { s = String(v); }
      if (s === undefined) s = String(v);
      return s.length > 80 ? s.slice(0, 78) + '…' : s;
    }
    function typeOf(v) { if (v === null) return 'null'; if (Array.isArray(v)) return 'array'; return typeof v; }
    function keyPath(parent, key) { return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? `${parent}.${key}` : `${parent}[${JSON.stringify(key)}]`; }
    function diff(a, b, path, changes) {
      const ta = typeOf(a), tb = typeOf(b);
      const bothObj = ta === 'object' && tb === 'object';
      const bothArr = ta === 'array' && tb === 'array';
      if (bothObj) {
        let ka = Object.keys(a), kb = Object.keys(b);
        const union = Array.from(new Set(ka.concat(kb)));
        if (sortEl.checked) union.sort((x, y) => x.localeCompare(y));
        union.forEach((k) => {
          if (!Object.prototype.hasOwnProperty.call(b, k)) changes.push({ type: 'del', path: keyPath(path, k), a: a[k] });
          else if (!Object.prototype.hasOwnProperty.call(a, k)) changes.push({ type: 'add', path: keyPath(path, k), b: b[k] });
          else diff(a[k], b[k], keyPath(path, k), changes);
        });
        return;
      }
      if (bothArr) {
        const len = Math.max(a.length, b.length);
        for (let i = 0; i < len; i++) {
          const p = `${path}[${i}]`;
          if (i >= a.length) changes.push({ type: 'add', path: p, b: b[i] });
          else if (i >= b.length) changes.push({ type: 'del', path: p, a: a[i] });
          else diff(a[i], b[i], p, changes);
        }
        return;
      }
      if (ta !== tb) { changes.push({ type: 'mod', path, a, b }); return; }
      if (ta === 'object' || ta === 'array') return;
      const equal = strictEl.checked ? a === b : String(a) === String(b);
      if (!equal) changes.push({ type: 'mod', path, a, b });
    }
    function render() {
      err.hidden = true; sameEl.hidden = true; boxEl.hidden = true; statsEl.hidden = true; report = '';
      const at = aEl.value.trim(), bt = bEl.value.trim();
      if (!at && !bt) { err.textContent = '请分别在 A、B 两个输入框中粘贴 JSON。'; err.hidden = false; return; }
      if (!at || !bt) { err.textContent = '两份 JSON 都需要填写（空输入不能作为有效 JSON）。'; err.hidden = false; return; }
      let a, b;
      try { a = JSON.parse(at); } catch (e) { err.textContent = '原始 JSON（A）解析失败：' + e.message; err.hidden = false; return; }
      try { b = JSON.parse(bt); } catch (e) { err.textContent = '目标 JSON（B）解析失败：' + e.message; err.hidden = false; return; }
      const changes = [];
      diff(a, b, '$', changes);
      const adds = changes.filter((c) => c.type === 'add'), dels = changes.filter((c) => c.type === 'del'), mods = changes.filter((c) => c.type === 'mod');
      statsEl.hidden = false;
      statsEl.innerHTML = K.statTiles([
        ['差异总数', String(changes.length), '处变化'],
        ['新增', String(adds.length), 'B 中新增的路径'],
        ['删除', String(dels.length), 'B 中移除的路径'],
        ['修改', String(mods.length), '值或类型变化'],
      ], 0);
      if (!changes.length) { sameEl.hidden = false; hintEl.textContent = '无差异'; return; }
      boxEl.hidden = false;
      hintEl.textContent = `共 ${changes.length} 处差异`;
      const badge = (t) => t === 'add' ? '<span class="badge badge-acid">新增</span>' : t === 'del' ? '<span class="badge">删除</span>' : '<span class="badge">修改</span>';
      tableEl.innerHTML = K.table(['类型', '路径', 'A 原值', 'B 新值'], changes.map((c) => `<tr><td>${badge(c.type)}</td><td class="mono" style="word-break:break-all">${esc(c.path)}</td><td class="mono" style="word-break:break-all">${esc(fmt(c.a))}</td><td class="mono" style="word-break:break-all">${esc(fmt(c.b))}</td></tr>`).join(''), '');
      report = changes.map((c) => `[${c.type === 'add' ? '新增' : c.type === 'del' ? '删除' : '修改'}] ${c.path}\n  A: ${fmt(c.a)}\n  B: ${fmt(c.b)}`).join('\n');
    }
    [aEl, bEl].forEach((el) => el.addEventListener('input', K.debounce(render, 160)));
    [strictEl, sortEl].forEach((el) => el.addEventListener('change', render));
    $('#jdSample', root).addEventListener('click', () => { aEl.value = SAMPLE_A; bEl.value = SAMPLE_B; render(); });
    $('#jdSwap', root).addEventListener('click', () => { const t = aEl.value; aEl.value = bEl.value; bEl.value = t; render(); });
    $('#jdClear', root).addEventListener('click', () => { aEl.value = ''; bEl.value = ''; render(); aEl.focus(); });
    $('#jdCopy', root).addEventListener('click', () => { if (report) ctx.copy(report, '差异报告已复制'); else ctx.toast('没有差异可复制'); });
    render();
  };

  /* ---------- YAML <-> JSON ---------- */
  function splitTopLevel(s, sep) {
    const out = []; let cur = '', depth = 0, q = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { cur += c; if (c === '\\' && q === '"' && i + 1 < s.length) { cur += s[++i]; continue; } if (c === q) q = ''; continue; }
      if (c === '"' || c === "'") { q = c; cur += c; continue; }
      if (c === '[' || c === '{') depth++;
      if (c === ']' || c === '}') depth--;
      if (c === sep && depth === 0) { out.push(cur); cur = ''; continue; }
      cur += c;
    }
    out.push(cur);
    return out;
  }
  function findColon(s) {
    let q = '', depth = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { if (c === '\\' && q === '"') { i++; continue; } if (c === q) q = ''; continue; }
      if (c === '"' || c === "'") { q = c; continue; }
      if (c === '[' || c === '{') depth++;
      if (c === ']' || c === '}') depth--;
      if (c === ':' && depth === 0 && (i === s.length - 1 || s[i + 1] === ' ' || s[i + 1] === '\t')) return i;
    }
    return -1;
  }
  function parseScalar(s) {
    s = s.trim();
    if (!s) return null;
    if (s.startsWith('"')) { try { return JSON.parse(s); } catch (e) { return s.slice(1, -1); } }
    if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) return s.slice(1, -1).replace(/''/g, "'");
    if (s.startsWith('[') && s.endsWith(']')) {
      const inner = s.slice(1, -1).trim();
      if (!inner) return [];
      return splitTopLevel(inner, ',').map((x) => parseScalar(x));
    }
    if (s.startsWith('{') && s.endsWith('}')) {
      const inner = s.slice(1, -1).trim();
      if (!inner) return {};
      const obj = {};
      splitTopLevel(inner, ',').forEach((pair) => {
        const idx = findColon(pair);
        if (idx < 0) throw new Error('行内对象缺少冒号：' + pair.trim());
        obj[parseScalar(pair.slice(0, idx).trim())] = parseScalar(pair.slice(idx + 1));
      });
      return obj;
    }
    if (/^(true|false)$/i.test(s)) return s.toLowerCase() === 'true';
    if (/^(null|~)$/i.test(s)) return null;
    if (/^[-+]?(0|[1-9]\d*)(\.\d+)?([eE][-+]?\d+)?$/.test(s)) { const n = Number(s); if (Number.isFinite(n)) return n; }
    return s;
  }
  function parseYaml(text) {
    const raw = text.replace(/\r\n?/g, '\n').split('\n');
    const lines = [];
    raw.forEach((line, i) => {
      if (line.includes('\t')) line = line.replace(/\t/g, '  ');
      let q = '', cut = -1;
      for (let j = 0; j < line.length; j++) {
        const c = line[j];
        if (q) { if (c === '\\' && q === '"') { j++; continue; } if (c === q) q = ''; continue; }
        if (c === '"' || c === "'") { q = c; continue; }
        if (c === '#' && (j === 0 || line[j - 1] === ' ')) { cut = j; break; }
      }
      if (cut >= 0) line = line.slice(0, cut);
      const trimmed = line.trim();
      if (!trimmed || trimmed === '---' || trimmed === '...') return;
      const indent = line.length - line.replace(/^ +/, '').length;
      lines.push({ indent, content: trimmed, no: i + 1 });
    });
    if (!lines.length) return null;
    let pos = 0;
    function parseBlock(indent) {
      if (pos >= lines.length) return null;
      const l = lines[pos];
      if (l.content === '-' || l.content.startsWith('- ')) return parseSeq(indent);
      return parseMap(indent);
    }
    function parseMap(indent) {
      const obj = {};
      while (pos < lines.length) {
        const l = lines[pos];
        if (l.indent < indent) break;
        if (l.indent > indent) throw new Error(`第 ${l.no} 行缩进不一致`);
        if (l.content === '-' || l.content.startsWith('- ')) break;
        const idx = findColon(l.content);
        if (idx < 0) throw new Error(`第 ${l.no} 行缺少冒号：${l.content.slice(0, 24)}`);
        const key = String(parseScalar(l.content.slice(0, idx).trim()));
        const rest = l.content.slice(idx + 1).trim();
        pos++;
        if (rest === '|' || rest === '>' || rest === '|-' || rest === '>-' || rest === '|+' || rest === '>+') {
          const block = [];
          let bi = pos < lines.length ? lines[pos].indent : 0;
          while (pos < lines.length && lines[pos].indent > indent) { block.push(' '.repeat(Math.max(0, lines[pos].indent - bi)) + lines[pos].content); pos++; }
          obj[key] = rest.startsWith('|') ? block.join('\n') : block.join(' ');
        } else if (rest === '') {
          if (pos < lines.length && lines[pos].indent > indent) obj[key] = parseBlock(lines[pos].indent);
          else obj[key] = null;
        } else obj[key] = parseScalar(rest);
      }
      return obj;
    }
    function parseSeq(indent) {
      const arr = [];
      while (pos < lines.length) {
        const l = lines[pos];
        if (l.indent < indent) break;
        if (l.indent > indent) throw new Error(`第 ${l.no} 行缩进不一致`);
        if (!(l.content === '-' || l.content.startsWith('- '))) break;
        const rest = l.content === '-' ? '' : l.content.slice(2).trim();
        pos++;
        if (rest === '') {
          if (pos < lines.length && lines[pos].indent > indent) arr.push(parseBlock(lines[pos].indent));
          else arr.push(null);
        } else {
          const idx = rest.startsWith('"') || rest.startsWith("'") || rest.startsWith('[') || rest.startsWith('{') ? -1 : findColon(rest);
          if (idx > 0) {
            const obj = {};
            const key = String(parseScalar(rest.slice(0, idx).trim()));
            const v = rest.slice(idx + 1).trim();
            if (v === '') {
              if (pos < lines.length && lines[pos].indent > indent + 2) obj[key] = parseBlock(lines[pos].indent);
              else obj[key] = null;
            } else if (v === '|' || v === '>' || v === '|-' || v === '>-') {
              const block = [];
              while (pos < lines.length && lines[pos].indent > indent) { block.push(lines[pos].content); pos++; }
              obj[key] = v.startsWith('|') ? block.join('\n') : block.join(' ');
            } else obj[key] = parseScalar(v);
            if (pos < lines.length && lines[pos].indent > indent) {
              const sibIndent = lines[pos].indent;
              if (lines[pos].content === '-' || lines[pos].content.startsWith('- ')) {
                if (Object.keys(obj).length === 1 && obj[key] === null) { obj[key] = parseSeq(sibIndent); }
              } else {
                const more = parseMap(sibIndent);
                Object.keys(more).forEach((k) => { obj[k] = more[k]; });
              }
            }
            arr.push(obj);
          } else arr.push(parseScalar(rest));
        }
      }
      return arr;
    }
    const result = parseBlock(lines[0].indent);
    if (pos < lines.length) throw new Error(`第 ${lines[pos].no} 行无法解析：${lines[pos].content.slice(0, 28)}`);
    return result;
  }
  function yamlKey(k) {
    return /^[A-Za-z0-9_.-]+$/.test(k) && !/^(true|false|null|yes|no|on|off|~)$/i.test(k) && !/^-?\d+(\.\d+)?$/.test(k) && k !== '' ? k : JSON.stringify(k);
  }
  function yamlScalar(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'null';
    if (typeof v === 'string') {
      const need = v === '' || /^\s|\s$/.test(v) || /[\n\r\t]/.test(v) || /[:#\[\]{},&*!|>'"%@`]/.test(v[0]) || /: | #/.test(v) || /^(true|false|null|yes|no|on|off|~)$/i.test(v) || /^[-+]?(0|[1-9]\d*)(\.\d+)?([eE][-+]?\d+)?$/.test(v) || /^[-?]/.test(v);
      return need ? JSON.stringify(v) : v;
    }
    return JSON.stringify(v);
  }
  function isBlock(v) { return v !== null && typeof v === 'object' && ((Array.isArray(v) && v.length > 0) || (!Array.isArray(v) && Object.keys(v).length > 0)); }
  function toYamlLines(v, indent) {
    const pad = '  '.repeat(indent);
    if (Array.isArray(v)) {
      if (!v.length) return [pad + '[]'];
      const lines = [];
      v.forEach((item) => {
        if (isBlock(item)) {
          const sub = toYamlLines(item, indent + 1);
          lines.push(pad + '- ' + sub[0].trimStart());
          for (let i = 1; i < sub.length; i++) lines.push(sub[i]);
        } else if (Array.isArray(item)) lines.push(pad + '- []');
        else if (item !== null && typeof item === 'object') lines.push(pad + '- {}');
        else lines.push(pad + '- ' + yamlScalar(item));
      });
      return lines;
    }
    if (v !== null && typeof v === 'object') {
      const keys = Object.keys(v);
      if (!keys.length) return [pad + '{}'];
      const lines = [];
      keys.forEach((k) => {
        if (isBlock(v[k])) {
          lines.push(pad + yamlKey(k) + ':');
          toYamlLines(v[k], indent + 1).forEach((x) => lines.push(x));
        } else if (Array.isArray(v[k])) lines.push(pad + yamlKey(k) + ': []');
        else if (v[k] !== null && typeof v[k] === 'object') lines.push(pad + yamlKey(k) + ': {}');
        else lines.push(pad + yamlKey(k) + ': ' + yamlScalar(v[k]));
      });
      return lines;
    }
    return [pad + yamlScalar(v)];
  }
  BT.yamljson = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'yj',
      tall: true, outTall: true,
      inputLabel: '输入内容',
      outputLabel: '转换结果',
      inputMono: true, outputMono: true,
      defaultInput: '# cfi.ccwu.cc 配置示例\nname: cfi.ccwu.cc\nversion: 2.1.0\ntools: 168\nbeta: false\nboxes:\n  - net\n  - dev\n  - daily\nmeta:\n  domain: cfi.ccwu.cc\n  offline: true\n  tags: [static, pages, pixel]\n  author:\n    name: wz\n    role: "工具箱作者"\n',
      placeholder: 'YAML → JSON：粘贴 YAML；JSON → YAML：粘贴 JSON',
      liveWait: 150,
      options: [
        { id: 'yjMode', type: 'select', label: '转换方向', def: 'y2j', choices: [['y2j', 'YAML → JSON'], ['j2y', 'JSON → YAML']] },
      ],
      run(input, o) {
        if (!input.trim()) return { out: '', error: '请输入需要转换的内容。', stats: [] };
        if (o.yjMode === 'y2j') {
          let val;
          try { val = parseYaml(input); } catch (e) { return { out: '', error: 'YAML 解析失败：' + e.message, stats: [] }; }
          if (val === null && input.trim()) return { out: '', error: '没有解析到有效内容，请检查缩进与冒号格式。', stats: [] };
          const out = JSON.stringify(val, null, 2);
          const keys = (function count(v) { if (Array.isArray(v)) return v.reduce((a, x) => a + count(x), 0); if (v && typeof v === 'object') return Object.keys(v).reduce((a, k) => a + 1 + count(v[k]), 0); return 0; })(val);
          return {
            out, inMeta: input.split('\n').length + ' 行', outMeta: out.length + ' 字符',
            stats: [
              ['方向', 'YAML → JSON', '支持映射、序列与行内数组 / 对象'],
              ['键数量', String(keys), '递归统计'],
              ['输出行数', String(out.split('\n').length), out.length + ' 字符'],
              ['输入行数', String(input.split('\n').length), '含注释与空行'],
            ],
            mainStat: 0,
            notice: '本工具支持常用 YAML 子集：缩进映射、列表（- 项）、行内数组 [a, b] 与对象 {a: 1}、单双引号、注释、true/false/null、数字、块标量（| 与 >）以及列表中的键值对。锚点 & / 别名 *、多文档（---）、标签 !!str、复杂折叠缩进等高级特性未完整支持；Tab 会按两个空格展开。生产环境处理复杂 YAML 时建议使用 js-yaml 等成熟解析器。',
          };
        }
        let val;
        try { val = JSON.parse(input); } catch (e) { return { out: '', error: 'JSON 解析失败：' + e.message, stats: [] }; }
        const out = toYamlLines(val, 0).join('\n') + '\n';
        const keys = (function count(v) { if (Array.isArray(v)) return v.reduce((a, x) => a + count(x), 0); if (v && typeof v === 'object') return Object.keys(v).reduce((a, k) => a + 1 + count(v[k]), 0); return 0; })(val);
        return {
          out, inMeta: input.length + ' 字符', outMeta: out.split('\n').length + ' 行',
          stats: [
            ['方向', 'JSON → YAML', '缩进 2 个空格'],
            ['键数量', String(keys), '递归统计'],
            ['输出行数', String(out.split('\n').length), out.length + ' 字符'],
            ['输入类型', Array.isArray(val) ? '数组' : typeof val, '顶层结构'],
          ],
          mainStat: 0,
          notice: '输出采用 2 空格缩进。包含冒号加空格、#、特殊开头字符、布尔或数字样式文本、首尾空白或换行的字符串会自动加双引号，避免被 YAML 误解析；普通字符串保持裸写更易读。空对象输出 {}，空数组输出 []。YAML 1.1 与 1.2 对 yes/no、on/off 的解释不同，本工具只把 true/false 当作布尔值，其他按字符串加引号输出。',
        };
      },
    });
  };

  /* ---------- .env parser ---------- */
  BT.envparse = function (root, ctx) {
    K.textTransform(root, ctx, {
      prefix: 'env',
      tall: true, outTall: true,
      inputLabel: '.env 文件内容',
      outputLabel: '解析结果',
      inputMono: true, outputMono: true,
      defaultInput: '# cfi.ccwu.cc 环境变量示例\nNODE_ENV=production\nexport SITE_NAME="cfi.ccwu.cc"\nPORT=8787\nAPI_BASE=https://api.cfi.ccwu.cc/v2\nEMPTY_VALUE=\nGREETING=\'hello world\'\nMULTILINE="line1\\nline2"\nDEBUG=false # 行尾注释\n',
      placeholder: '粘贴 .env 内容，支持 # 注释、export 前缀与引号…',
      liveWait: 130,
      options: [
        { id: 'envFmt', type: 'select', label: '输出格式', def: 'json', choices: [['json', 'JSON 对象'], ['table', 'Markdown 表格'], ['export', 'shell export 语句'], ['keys', '仅变量名列表']] },
      ],
      run(input, o) {
        if (!input.trim()) return { out: '', error: '请输入 .env 内容。', stats: [] };
        const entries = [], seen = new Map(); let dup = 0, errors = [];
        input.replace(/\r\n?/g, '\n').split('\n').forEach((line, idx) => {
          const no = idx + 1;
          let s = line.trim();
          if (!s || s.startsWith('#')) return;
          if (/^export\s+/.test(s)) s = s.replace(/^export\s+/, '');
          const eq = s.indexOf('=');
          if (eq < 0) { errors.push(`第 ${no} 行缺少 =：${s.slice(0, 20)}`); return; }
          const key = s.slice(0, eq).trim();
          if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) { errors.push(`第 ${no} 行变量名不合法：${key || '（空）'}`); return; }
          let raw = s.slice(eq + 1).trim();
          let quoted = false, val = '';
          if (raw.startsWith('"')) {
            quoted = true;
            let i = 1, closed = false, buf = '';
            for (; i < raw.length; i++) {
              const c = raw[i];
              if (c === '\\' && i + 1 < raw.length) {
                const n = raw[++i];
                buf += n === 'n' ? '\n' : n === 'r' ? '\r' : n === 't' ? '\t' : n === '"' ? '"' : n === '\\' ? '\\' : n === '$' ? '$' : n;
              } else if (c === '"') { closed = true; break; } else buf += c;
            }
            if (!closed) { errors.push(`第 ${no} 行双引号未闭合`); return; }
            const tail = raw.slice(i + 1).trim();
            if (tail && !tail.startsWith('#')) errors.push(`第 ${no} 行双引号后存在多余内容：${tail.slice(0, 12)}`);
            val = buf;
          } else if (raw.startsWith("'")) {
            quoted = true;
            const end = raw.indexOf("'", 1);
            if (end < 0) { errors.push(`第 ${no} 行单引号未闭合`); return; }
            const tail = raw.slice(end + 1).trim();
            if (tail && !tail.startsWith('#')) errors.push(`第 ${no} 行单引号后存在多余内容：${tail.slice(0, 12)}`);
            val = raw.slice(1, end);
          } else {
            const m = raw.match(/\s+#/);
            if (m) raw = raw.slice(0, m.index).trim();
            val = raw;
          }
          if (seen.has(key)) dup++; else seen.set(key, true);
          entries.push({ key, val, quoted, no });
        });
        if (!entries.length) return { out: '', error: errors.length ? errors[0] : '没有解析到任何变量。', stats: [] };
        let out = '';
        if (o.envFmt === 'json') {
          const obj = {};
          entries.forEach((e) => { obj[e.key] = e.val; });
          out = JSON.stringify(obj, null, 2);
        } else if (o.envFmt === 'table') {
          const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, '\\n');
          out = '| 变量名 | 值 |\n| --- | --- |\n' + entries.map((e) => `| \`${e.key}\` | ${cell(e.val) || '（空）'} |`).join('\n');
        } else if (o.envFmt === 'export') {
          out = entries.map((e) => `export ${e.key}=${JSON.stringify(e.val)}`).join('\n');
        } else {
          out = entries.map((e) => e.key).join('\n');
        }
        const empty = entries.filter((e) => e.val === '').length;
        const quotedN = entries.filter((e) => e.quoted).length;
        return {
          out,
          inMeta: input.split('\n').length + ' 行',
          outMeta: entries.length + ' 个变量',
          stats: [
            ['变量数量', String(entries.length), '去重后 ' + seen.size + ' 个'],
            ['空值变量', String(empty), '值为空字符串'],
            ['引号包裹', String(quotedN), '单引号或双引号'],
            ['重复 / 问题', `${dup} / ${errors.length}`, dup ? '重复键以后出现者为准' : errors.length ? '存在格式警告' : '格式正常'],
          ],
          mainStat: 0,
          notice: (errors.length ? '格式提示：' + errors.slice(0, 4).join('；') + '。' : '') + '解析规则：忽略空行与 # 开头注释；支持 export 前缀；未加引号的值会去掉行尾「空格 + # 」注释；双引号内支持 \\n、\\t、\\r、\\"、\\\\ 转义，单引号内按字面量处理；重复的变量名保留最后一个值。本工具只做文本解析，不会执行任何命令，也不会读取或写入服务器环境变量。',
        };
      },
    });
  };

  /* ---------- HTML to Markdown ---------- */
  BT.html2md = function (root, ctx) {
    const SAMPLE = '<h1>cfi.ccwu.cc 百宝箱</h1>\n<p>打开就能用的<strong>极客工具盒</strong>，支持 <a href="https://cfi.ccwu.cc">独立页面</a> 与 <code>快捷搜索</code>。</p>\n<h2>核心特点</h2>\n<ul>\n  <li>免登录、即开即用</li>\n  <li>本地计算，保护隐私</li>\n  <li>14 个盒子，332 件小工具</li>\n</ul>\n<blockquote>像素只是点缀，工具才是主角。</blockquote>\n<pre><code>curl -I https://cfi.ccwu.cc</code></pre>\n<table>\n  <thead><tr><th>盒子</th><th>数量</th></tr></thead>\n  <tbody><tr><td>Net Box</td><td>17</td></tr><tr><td>Dev Box</td><td>25</td></tr></tbody>\n</table>';
    K.textTransform(root, ctx, {
      prefix: 'h2m',
      tall: true, outTall: true,
      inputLabel: 'HTML 源码',
      outputLabel: 'Markdown 结果',
      inputMono: true, outputMono: true,
      defaultInput: SAMPLE,
      placeholder: '粘贴需要转换为 Markdown 的 HTML 片段或完整页面…',
      liveWait: 180,
      options: [
        { id: 'h2mTable', type: 'check', label: '转换表格', def: true },
        { id: 'h2mImg', type: 'check', label: '保留图片', def: true },
        { id: 'h2mLink', type: 'check', label: '保留链接', def: true },
      ],
      run(input, o) {
        if (!input.trim()) return { out: '', error: '请输入 HTML 内容。', stats: [] };
        let doc;
        try { doc = new DOMParser().parseFromString(input, 'text/html'); } catch (e) { return { out: '', error: 'HTML 解析失败：' + e.message, stats: [] }; }
        const stats = { headings: 0, links: 0, images: 0, lists: 0, tables: 0, code: 0, quotes: 0 };
        const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'META', 'LINK', 'TITLE', 'SVG', 'CANVAS', 'IFRAME']);
        function cleanInline(s) { return String(s).replace(/[ \t\r\n]+/g, ' ').replace(/\u00a0/g, ' '); }
        function inline(node) {
          let out = '';
          node.childNodes.forEach((n) => {
            if (n.nodeType === 3) { out += cleanInline(n.nodeValue); return; }
            if (n.nodeType !== 1) return;
            const tag = n.tagName;
            if (SKIP.has(tag)) return;
            if (n.hidden) return;
            if (tag === 'BR') { out += '  \n'; return; }
            if (tag === 'STRONG' || tag === 'B') { const t = inline(n); if (t.trim()) out += '**' + t.trim() + '**'; else out += t; return; }
            if (tag === 'EM' || tag === 'I') { const t = inline(n); if (t.trim()) out += '*' + t.trim() + '*'; else out += t; return; }
            if (tag === 'DEL' || tag === 'S' || tag === 'STRIKE') { const t = inline(n); if (t.trim()) out += '~~' + t.trim() + '~~'; else out += t; return; }
            if (tag === 'CODE') { const t = cleanInline(n.textContent); if (t) { stats.code++; out += '`' + t.replace(/`/g, '\\`') + '`'; } return; }
            if (tag === 'A' && o.h2mLink) { const t = inline(n).trim(); const href = n.getAttribute('href') || ''; if (t) { if (href) { stats.links++; out += `[${t}](${href})`; } else out += t; } return; }
            if (tag === 'IMG' && o.h2mImg) { const src = n.getAttribute('src') || ''; const alt = n.getAttribute('alt') || ''; if (src) { stats.images++; out += `![${alt}](${src})`; } return; }
            if (tag === 'INPUT') { if (n.type === 'checkbox') out += n.checked ? '[x] ' : '[ ] '; return; }
            out += inline(n);
          });
          return out;
        }
        function listBlock(node, depth) {
          const ordered = node.tagName === 'OL';
          let idx = 1;
          const items = Array.from(node.children).filter((c) => c.tagName === 'LI');
          const lines = [];
          items.forEach((li) => {
            const liInlines = [], sub = [];
            li.childNodes.forEach((c) => {
              if (c.nodeType === 1 && (c.tagName === 'UL' || c.tagName === 'OL')) sub.push(c);
              else { const tmp = document.createElement('span'); tmp.appendChild(c.cloneNode(true)); liInlines.push(inline(tmp)); }
            });
            const marker = ordered ? `${idx++}. ` : '- ';
            const pad = '  '.repeat(depth);
            const body = liInlines.join(' ').replace(/\s+/g, ' ').trim();
            lines.push(pad + marker + body);
            sub.forEach((s) => { lines.push(listBlock(s, depth + 1)); });
          });
          stats.lists++;
          return lines.join('\n');
        }
        function tableBlock(tbl) {
          const rows = Array.from(tbl.querySelectorAll('tr')).map((tr) => Array.from(tr.children).filter((c) => c.tagName === 'TH' || c.tagName === 'TD').map((c) => inline(c).replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|')));
          if (!rows.length) return '';
          const cols = Math.max(...rows.map((r) => r.length));
          const norm = rows.map((r) => { const c = r.slice(); while (c.length < cols) c.push(''); return c; });
          const head = norm[0];
          stats.tables++;
          const lines = ['| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |'];
          for (let i = 1; i < norm.length; i++) lines.push('| ' + norm[i].join(' | ') + ' |');
          return lines.join('\n');
        }
        function block(node) {
          let out = '';
          node.childNodes.forEach((n) => {
            if (n.nodeType === 3) { const t = cleanInline(n.nodeValue).trim(); if (t) out += '\n\n' + t + '\n\n'; return; }
            if (n.nodeType !== 1) return;
            const tag = n.tagName;
            if (SKIP.has(tag) || n.hidden) return;
            if (/^H[1-6]$/.test(tag)) {
              const lv = Number(tag[1]);
              const t = inline(n).replace(/\s+/g, ' ').trim();
              if (t) { stats.headings++; out += '\n\n' + '#'.repeat(lv) + ' ' + t + '\n\n'; }
              return;
            }
            if (tag === 'P') { const t = inline(n).replace(/\s+/g, ' ').trim(); if (t) out += '\n\n' + t + '\n\n'; return; }
            if (tag === 'HR') { out += '\n\n---\n\n'; return; }
            if (tag === 'UL' || tag === 'OL') { out += '\n\n' + listBlock(n, 0) + '\n\n'; return; }
            if (tag === 'BLOCKQUOTE') {
              const inner = block(n).replace(/^\n+|\n+$/g, '');
              if (inner) { stats.quotes++; out += '\n\n' + inner.split('\n').map((l) => (l ? '> ' + l : '>')).join('\n') + '\n\n'; }
              return;
            }
            if (tag === 'PRE') {
              const codeEl = n.querySelector('code');
              let text = (codeEl || n).textContent.replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '');
              let lang = '';
              if (codeEl) { const cls = codeEl.getAttribute('class') || ''; const m = cls.match(/(?:language|lang)-([A-Za-z0-9_+-]+)/); if (m) lang = m[1]; }
              stats.code++;
              out += '\n\n```' + lang + '\n' + text + '\n```\n\n';
              return;
            }
            if (tag === 'TABLE' && o.h2mTable) { const t = tableBlock(n); if (t) out += '\n\n' + t + '\n\n'; return; }
            if (tag === 'DIV' || tag === 'SECTION' || tag === 'ARTICLE' || tag === 'MAIN' || tag === 'HEADER' || tag === 'FOOTER' || tag === 'ASIDE' || tag === 'NAV' || tag === 'FIGURE' || tag === 'FIGCAPTION' || tag === 'DETAILS' || tag === 'SUMMARY') {
              const hasBlockChild = Array.from(n.children).some((c) => /^(P|DIV|SECTION|ARTICLE|UL|OL|LI|H[1-6]|BLOCKQUOTE|PRE|TABLE|HR|FIGURE)$/.test(c.tagName));
              if (hasBlockChild) { out += block(n); }
              else { const t = inline(n).replace(/\s+/g, ' ').trim(); if (t) out += '\n\n' + t + '\n\n'; }
              return;
            }
            const t = inline(n).replace(/\s+/g, ' ').trim();
            if (t) out += '\n\n' + t + '\n\n';
          });
          return out;
        }
        const body = input.trim().startsWith('<') && /<html|<body/i.test(input) ? doc.body : doc.body;
        const md = block(body).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
        if (!md) return { out: '', error: '没有从 HTML 中提取到可转换的文本内容。', stats: [] };
        return {
          out: md,
          inMeta: input.length + ' 字符',
          outMeta: md.length + ' 字符',
          stats: [
            ['标题', String(stats.headings), 'H1–H6'], ['链接 / 图片', `${stats.links} / ${stats.images}`, '保留原地址'],
            ['列表 / 表格', `${stats.lists} / ${stats.tables}`, '支持嵌套列表'], ['代码 / 引用', `${stats.code} / ${stats.quotes}`, '行内代码与围栏代码块'],
          ],
          mainStat: 0,
          notice: '转换在浏览器中使用 DOMParser 完成，script、style、noscript、iframe、svg 等标签会被忽略。支持标题、段落、粗体、斜体、删除线、行内代码、链接、图片、有序 / 无序列表（含嵌套）、引用、代码块、表格与分割线；复杂布局（CSS Grid / Flex）只会按文档顺序输出文本。HTML 实体（如 &amp;、&nbsp;）会被解码为对应字符，转换结果建议在 Markdown 预览中检查后再使用。',
        };
      },
    });
  };

/* ======================================================================
     v2.7 Dev Box addition — hello (Hello World in 50 languages)
     ====================================================================== */
  const d27esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  BT.hello = function (root, ctx) {
    const DATA = [
      { n: 'Python', t: '脚本', c: String.raw`print("Hello, World!")` },
      { n: 'JavaScript', t: '前端 / 脚本', c: String.raw`console.log("Hello, World!");` },
      { n: 'TypeScript', t: '前端 / 类型', c: String.raw`const message: string = "Hello, World!";
console.log(message);` },
      { n: 'C', t: '系统', c: String.raw`#include <stdio.h>

int main(void) {
    printf("Hello, World!\n");
    return 0;
}` },
      { n: 'C++', t: '系统', c: String.raw`#include <iostream>

int main() {
    std::cout << "Hello, World!" << std::endl;
    return 0;
}` },
      { n: 'C#', t: '应用 / .NET', c: String.raw`using System;

class Program {
    static void Main() {
        Console.WriteLine("Hello, World!");
    }
}` },
      { n: 'Java', t: '应用 / JVM', c: String.raw`public class Hello {
    public static void main(String[] args) {
        System.out.println("Hello, World!");
    }
}` },
      { n: 'Go', t: '系统 / 云原生', c: String.raw`package main

import "fmt"

func main() {
    fmt.Println("Hello, World!")
}` },
      { n: 'Rust', t: '系统', c: String.raw`fn main() {
    println!("Hello, World!");
}` },
      { n: 'Ruby', t: '脚本', c: String.raw`puts "Hello, World!"` },
      { n: 'PHP', t: 'Web / 脚本', c: String.raw`<?php
echo "Hello, World!\n";` },
      { n: 'Swift', t: 'Apple / 应用', c: String.raw`print("Hello, World!")` },
      { n: 'Kotlin', t: '应用 / JVM', c: String.raw`fun main() {
    println("Hello, World!")
}` },
      { n: 'Dart', t: '应用 / Flutter', c: String.raw`void main() {
  print('Hello, World!');
}` },
      { n: 'Lua', t: '脚本 / 游戏', c: String.raw`print("Hello, World!")` },
      { n: 'Perl', t: '脚本', c: String.raw`print "Hello, World!\n";` },
      { n: 'R', t: '统计 / 数据', c: String.raw`cat("Hello, World!\n")` },
      { n: 'Scala', t: '函数式 / JVM', c: String.raw`object Hello extends App {
  println("Hello, World!")
}` },
      { n: 'Haskell', t: '函数式', c: String.raw`main :: IO ()
main = putStrLn "Hello, World!"` },
      { n: 'Elixir', t: '函数式 / 并发', c: String.raw`IO.puts("Hello, World!")` },
      { n: 'Erlang', t: '函数式 / 并发', c: String.raw`-module(hello).
-export([start/0]).

start() ->
    io:format("Hello, World!~n").` },
      { n: 'Clojure', t: '函数式 / Lisp', c: String.raw`(println "Hello, World!")` },
      { n: 'F#', t: '函数式 / .NET', c: String.raw`printfn "Hello, World!"` },
      { n: 'OCaml', t: '函数式', c: String.raw`print_endline "Hello, World!"` },
      { n: 'Julia', t: '科学计算', c: String.raw`println("Hello, World!")` },
      { n: 'Groovy', t: 'JVM / 脚本', c: String.raw`println "Hello, World!"` },
      { n: 'Bash', t: 'Shell', c: String.raw`#!/usr/bin/env bash
echo "Hello, World!"` },
      { n: 'PowerShell', t: 'Shell', c: String.raw`Write-Host "Hello, World!"` },
      { n: 'Windows Batch', t: 'Shell', c: String.raw`@echo off
echo Hello, World!` },
      { n: 'SQL', t: '数据库', c: String.raw`SELECT 'Hello, World!' AS greeting;` },
      { n: 'HTML', t: '前端', c: String.raw`<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>Hello</title></head>
<body><h1>Hello, World!</h1></body>
</html>` },
      { n: 'CSS', t: '前端', c: String.raw`body::before {
  content: "Hello, World!";
}` },
      { n: 'Assembly (x86 NASM)', t: '底层 / 硬件', c: String.raw`section .data
    msg db 'Hello, World!', 0x0a
    len equ $ - msg

section .text
    global _start
_start:
    mov eax, 4
    mov ebx, 1
    mov ecx, msg
    mov edx, len
    int 0x80
    mov eax, 1
    xor ebx, ebx
    int 0x80` },
      { n: 'Brainfuck', t: '趣味 / 极简', c: String.raw`++++++++[>++++[>++>+++>+++>+<<<<-]>+>+>->>+[<]<-]>>.>---.+++++++..+++.>>.<-.<.+++.------.--------.>>+.>++.` },
      { n: 'COBOL', t: '传统 / 企业', c: String.raw`IDENTIFICATION DIVISION.
PROGRAM-ID. HELLO-WORLD.
PROCEDURE DIVISION.
    DISPLAY "Hello, World!".
    STOP RUN.` },
      { n: 'Fortran', t: '科学计算', c: String.raw`program hello
    print *, 'Hello, World!'
end program hello` },
      { n: 'Pascal', t: '传统', c: String.raw`program Hello;
begin
  writeln('Hello, World!');
end.` },
      { n: 'Visual Basic .NET', t: '.NET', c: String.raw`Module Program
    Sub Main()
        Console.WriteLine("Hello, World!")
    End Sub
End Module` },
      { n: 'Objective-C', t: 'Apple', c: String.raw`#import <Foundation/Foundation.h>

int main() {
    @autoreleasepool {
        NSLog(@"Hello, World!");
    }
    return 0;
}` },
      { n: 'Zig', t: '系统', c: String.raw`const std = @import("std");

pub fn main() !void {
    const stdout = std.io.getStdOut().writer();
    try stdout.print("Hello, World!\n", .{});
}` },
      { n: 'Nim', t: '系统', c: String.raw`echo "Hello, World!"` },
      { n: 'Crystal', t: '系统 / Ruby 风格', c: String.raw`puts "Hello, World!"` },
      { n: 'MATLAB', t: '科学计算', c: String.raw`disp('Hello, World!')` },
      { n: 'Tcl', t: '脚本 / 嵌入式', c: String.raw`puts "Hello, World!"` },
      { n: 'Common Lisp', t: '函数式 / Lisp', c: String.raw`(format t "Hello, World!~%")` },
      { n: 'Prolog', t: '逻辑编程', c: String.raw`:- initialization(main).
main :- write('Hello, World!'), nl.` },
      { n: 'Smalltalk', t: '面向对象', c: String.raw`Transcript show: 'Hello, World!'; cr.` },
      { n: 'Forth', t: '底层 / 栈式', c: String.raw`." Hello, World!" CR` },
      { n: 'Solidity', t: '区块链', c: String.raw`// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract Hello {
    function greet() public pure returns (string memory) {
        return "Hello, World!";
    }
}` },
      { n: 'WebAssembly (WAT)', t: '底层 / Web', c: String.raw`(module
  (import "env" "print" (func $print (param i32 i32)))
  (memory (export "memory") 1)
  (data (i32.const 0) "Hello, World!")
  (func (export "main")
    i32.const 0
    i32.const 13
    call $print))` },
    ];
    root.innerHTML = `
      <div class="panel">
        <div class="v27-row-between">
          <div class="field" style="flex:1;min-width:220px;margin:0"><label class="field-label" for="helloSearch">搜索语言 / 分类 <span id="helloCount">—</span></label><input class="input" id="helloSearch" type="search" placeholder="例如：Python、函数式、Shell、数据库…" autocomplete="off"></div>
          <div class="panel-actions" style="margin:0"><button class="btn btn-secondary btn-sm" type="button" id="helloRand">随机看一门</button><button class="btn btn-ghost btn-sm" type="button" id="helloCopyAll">复制全部</button></div>
        </div>
        <div class="result-box" id="helloRandBox" hidden></div>
        <div class="v27-grid-2" id="helloGrid"></div>
        <div class="alert alert-info">内置 ${DATA.length} 门编程语言的 Hello World 最小示例，覆盖脚本、系统、前端、函数式、科学计算、数据库与趣味语言。示例仅展示最经典的入门写法，方便对照语法；实际工程请按官方工具链与项目规范组织代码。</div>
      </div>`;
    const grid = root.querySelector('#helloGrid'), countEl = root.querySelector('#helloCount'), searchEl = root.querySelector('#helloSearch'), randBox = root.querySelector('#helloRandBox');
    let shown = [];
    function card(item, idx, attr) {
      return `<div class="v27-dict-card"><div class="v27-row-between" style="gap:6px"><div><b style="display:inline">${d27esc(item.n)}</b> <span class="v27-tag" style="margin-left:4px">${d27esc(item.t)}</span></div><button class="btn btn-ghost btn-sm" type="button" ${attr}="${idx}">复制</button></div><pre class="v27-pre" style="margin-top:8px;padding:10px 12px;border-radius:8px;max-height:240px">${d27esc(item.c)}</pre></div>`;
    }
    function render() {
      const q = searchEl.value.trim().toLowerCase();
      shown = DATA.filter((d) => !q || d.n.toLowerCase().includes(q) || d.t.toLowerCase().includes(q) || d.c.toLowerCase().includes(q));
      countEl.textContent = '显示 ' + shown.length + ' / ' + DATA.length + ' 门语言';
      grid.innerHTML = shown.length ? shown.map((d, i) => card(d, i, 'data-hello-copy')).join('') : '<div class="empty-state"><strong>没有匹配的语言</strong><span>换个关键词，例如“脚本”“系统”或语言名试试。</span></div>';
    }
    let randItem = null;
    function showRandom() {
      randItem = DATA[Math.floor(Math.random() * DATA.length)];
      randBox.hidden = false;
      randBox.innerHTML = `<div class="result-head"><span class="result-title">随机语言 · ${d27esc(randItem.n)}</span><button class="btn btn-ghost btn-sm" type="button" id="helloRandCopy">复制代码</button></div><span class="v27-tag">${d27esc(randItem.t)}</span><pre class="v27-pre" style="margin-top:8px">${d27esc(randItem.c)}</pre>`;
      const cb = randBox.querySelector('#helloRandCopy');
      if (cb) cb.onclick = () => ctx.copy(randItem.c, '已复制 ' + randItem.n + ' 示例');
    }
    searchEl.addEventListener('input', K.debounce(render, 100));
    root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-hello-copy]') : null;
      if (!b) return;
      const item = shown[Number(b.dataset.helloCopy)];
      if (item) ctx.copy(item.c, '已复制 ' + item.n + ' 示例');
    });
    root.querySelector('#helloRand').addEventListener('click', showRandom);
    root.querySelector('#helloCopyAll').addEventListener('click', () => {
      const text = DATA.map((d) => '// ===== ' + d.n + ' (' + d.t + ') =====\n' + d.c).join('\n\n');
      ctx.copy(text, '已复制全部 ' + DATA.length + ' 个示例');
    });
    render();
  };

  // v3.9.0: expose the existing YAML parser for OpenAPI preview and other tools
  K.parseYaml = parseYaml;

})();