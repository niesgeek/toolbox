/* cfi.ccwu.cc — v3.8.0 cURL to Code (toolfk-inspired)
   curl2code: parse a cURL command locally and generate Python / fetch / axios / Go / PHP / Java code. */
(function () {
  'use strict';

  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, esc = K.esc;

  const SAMPLE = "curl 'https://api.example.com/v1/items' \\\n  -H 'Authorization: Bearer demo-token' \\\n  -H 'Content-Type: application/json' \\\n  --data-raw '{\"name\":\"cfi.ccwu.cc\",\"tags\":[\"tools\",\"local\"]}'";

  const LONG_VALUE = new Set(['--request', '--header', '--data', '--data-raw', '--data-binary', '--data-ascii', '--data-urlencode', '--json', '--url', '--user', '--form', '--cookie', '--user-agent', '--referer']);
  const LONG_IGNORE_VALUE = new Set(['--output', '--connect-timeout', '--max-time', '--retry', '--cacert', '--cert', '--key', '--resolve', '--proxy', '--write-out']);
  const LONG_BOOL = new Set(['--compressed', '--location', '--insecure', '--get', '--head', '--silent', '--verbose', '--fail', '--globoff']);
  const SHORT_VALUE = new Set(['-X', '-H', '-d', '-u', '-A', '-b', '-e', '-F', '-o', '-m', '-w']);
  const SHORT_BOOL = new Set(['-G', '-I', '-k', '-L', '-s', '-S', '-v', '-i', '-f', '-g']);
  const SHORT_IGNORE_VALUE = new Set(['-o', '-m', '-w']);

  function jsStr(s) { return JSON.stringify(String(s == null ? '' : s)); }
  function pyStr(s) { return JSON.stringify(String(s == null ? '' : s)); }
  function goStr(s) { return JSON.stringify(String(s == null ? '' : s)); }
  function javaStr(s) { return JSON.stringify(String(s == null ? '' : s)); }
  function phpStr(s) { return JSON.stringify(String(s == null ? '' : s)).replace(/\$/g, '\\$'); }
  function phpSingle(s) { return "'" + String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"; }
  function pyLit(v, indent) {
    const pad = ' '.repeat(indent || 0), inner = ' '.repeat((indent || 0) + 4);
    if (v === null) return 'None';
    if (v === true) return 'True';
    if (v === false) return 'False';
    if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'None';
    if (typeof v === 'string') return pyStr(v);
    if (Array.isArray(v)) {
      if (!v.length) return '[]';
      return '[\n' + v.map((x) => inner + pyLit(x, (indent || 0) + 4)).join(',\n') + '\n' + pad + ']';
    }
    if (typeof v === 'object') {
      const keys = Object.keys(v);
      if (!keys.length) return '{}';
      return '{\n' + keys.map((k) => inner + pyStr(k) + ': ' + pyLit(v[k], (indent || 0) + 4)).join(',\n') + '\n' + pad + '}';
    }
    return pyStr(String(v));
  }

  function tokenize(src) {
    let s = String(src || '').replace(/\r\n/g, '\n').replace(/\\[ \t]*\n/g, ' ').replace(/`[ \t]*\n/g, ' ');
    s = s.trim().replace(/^(?:\$|>|PS\s*[^>]*>)\s+/i, '');
    const tokens = [];
    let i = 0;
    while (i < s.length) {
      while (i < s.length && /\s/.test(s[i])) i++;
      if (i >= s.length) break;
      let tok = '';
      while (i < s.length && !/\s/.test(s[i])) {
        const ch = s[i];
        if (ch === "'") {
          i++;
          while (i < s.length && s[i] !== "'") tok += s[i++];
          if (i < s.length) i++;
        } else if (ch === '"') {
          i++;
          while (i < s.length && s[i] !== '"') {
            if (s[i] === '\\' && i + 1 < s.length && '"\\$`'.indexOf(s[i + 1]) >= 0) { tok += s[i + 1]; i += 2; }
            else if (s[i] === '\\' && i + 1 < s.length && s[i + 1] === 'n') { tok += '\n'; i += 2; }
            else if (s[i] === '\\' && i + 1 < s.length && s[i + 1] === 't') { tok += '\t'; i += 2; }
            else tok += s[i++];
          }
          if (i < s.length) i++;
        } else if (ch === '$' && s[i + 1] === "'") {
          i += 2;
          while (i < s.length && s[i] !== "'") {
            if (s[i] === '\\' && i + 1 < s.length) {
              const c = s[i + 1];
              const map = { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', '0': '\0' };
              if (c in map) { tok += map[c]; i += 2; }
              else if (c === 'x' && /^[0-9a-fA-F]{2}$/.test(s.slice(i + 2, i + 4))) { tok += String.fromCharCode(parseInt(s.slice(i + 2, i + 4), 16)); i += 4; }
              else { tok += c; i += 2; }
            } else tok += s[i++];
          }
          if (i < s.length) i++;
        } else if (ch === '\\' && i + 1 < s.length && /\s/.test(s[i + 1])) {
          i += 2;
        } else {
          tok += s[i++];
        }
      }
      tokens.push(tok);
    }
    return tokens;
  }

  function utf8b64(s) {
    const bytes = new TextEncoder().encode(s);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function parseCurl(src) {
    const tokens = tokenize(src);
    if (!tokens.length) throw new Error('请粘贴一条 cURL 命令。');
    let first = tokens[0].toLowerCase();
    if (first === 'curl' || first === 'curl.exe') tokens.shift();
    else if (!tokens[0].startsWith('-') && !/^https?:\/\//i.test(tokens[0])) {
      throw new Error('请粘贴以 curl 开头的命令（也可以粘贴 curl.exe）。');
    }
    if (!tokens.length) throw new Error('cURL 命令是空的。');

    let url = '', method = '', explicitMethod = false;
    let headers = [];
    const dataParts = [];
    let fields = [];
    let hasJsonFlag = false, getMode = false, insecure = false, follow = false;
    let authRaw = '';

    function addHeader(name, value) {
      headers.push([String(name).trim(), String(value == null ? '' : value).trim()]);
    }
    function setDefaultHeader(name, value) {
      if (!headers.some(([k]) => k.toLowerCase() === name.toLowerCase())) addHeader(name, value);
    }
    function handleValue(opt, val) {
      if (opt === '-X' || opt === '--request') { method = val.trim().toUpperCase(); explicitMethod = true; }
      else if (opt === '-H' || opt === '--header') {
        if (val.startsWith('@')) return;
        const idx = val.indexOf(':');
        if (idx > 0) addHeader(val.slice(0, idx), val.slice(idx + 1));
      } else if (opt === '-d' || opt === '--data' || opt === '--data-ascii' || opt === '--data-binary' || opt === '--data-raw') {
        dataParts.push({ type: 'data', value: val });
      } else if (opt === '--data-urlencode') {
        let enc = val;
        if (!val.startsWith('@')) {
          const eq = val.indexOf('=');
          if (eq >= 0) enc = val.slice(0, eq + 1) + encodeURIComponent(val.slice(eq + 1));
          else enc = encodeURIComponent(val);
        }
        dataParts.push({ type: 'urlencode', value: enc });
      } else if (opt === '--json') {
        hasJsonFlag = true;
        dataParts.push({ type: 'json', value: val });
      } else if (opt === '-u' || opt === '--user') {
        authRaw = val;
      } else if (opt === '-b' || opt === '--cookie') {
        if (val.indexOf('=') >= 0) addHeader('Cookie', val);
      } else if (opt === '-A' || opt === '--user-agent') addHeader('User-Agent', val);
      else if (opt === '-e' || opt === '--referer') addHeader('Referer', val);
      else if (opt === '-F' || opt === '--form') {
        const eq = val.indexOf('=');
        if (eq > 0) {
          const name = val.slice(0, eq), raw = val.slice(eq + 1);
          if (raw.startsWith('@')) fields.push({ name, file: true, value: raw.slice(1).split(';')[0] || 'file' });
          else if (raw.startsWith('<')) fields.push({ name, file: true, value: raw.slice(1).split(';')[0] || 'file' });
          else fields.push({ name, file: false, value: raw });
        }
      } else if (opt === '--url') { url = val; }
    }
    function handleBool(opt) {
      if (opt === '-G' || opt === '--get') getMode = true;
      else if (opt === '-I' || opt === '--head') { method = 'HEAD'; explicitMethod = true; }
      else if (opt === '-k' || opt === '--insecure') insecure = true;
      else if (opt === '-L' || opt === '--location') follow = true;
      else if (opt === '--compressed') setDefaultHeader('Accept-Encoding', 'gzip, deflate, br');
    }

    let i = 0;
    while (i < tokens.length) {
      const tok = tokens[i++];
      if (tok === '--') continue;
      if (tok.startsWith('--')) {
        const eq = tok.indexOf('=');
        const opt = eq > 1 ? tok.slice(0, eq) : tok;
        let val = eq > 1 ? tok.slice(eq + 1) : null;
        if (LONG_VALUE.has(opt)) {
          if (val == null) { if (i >= tokens.length) throw new Error(opt + ' 缺少参数值'); val = tokens[i++]; }
          handleValue(opt, val);
        } else if (LONG_IGNORE_VALUE.has(opt)) {
          if (val == null && i < tokens.length && !tokens[i].startsWith('-')) i++;
        } else if (LONG_BOOL.has(opt)) handleBool(opt);
        continue;
      }
      if (tok.startsWith('-') && tok.length >= 2) {
        const short = tok.slice(0, 2);
        if (SHORT_VALUE.has(short)) {
          let val = tok.slice(2);
          if (val === '') { if (i >= tokens.length) throw new Error(short + ' 缺少参数值'); val = tokens[i++]; }
          if (SHORT_IGNORE_VALUE.has(short)) continue;
          handleValue(short, val);
          continue;
        }
        for (let c = 1; c < tok.length; c++) {
          const f = '-' + tok[c];
          if (SHORT_IGNORE_VALUE.has(f)) { if (c === tok.length - 1 && i < tokens.length) i++; break; }
          if (SHORT_VALUE.has(f)) {
            let val = tok.slice(c + 1);
            if (!val && i < tokens.length) val = tokens[i++];
            handleValue(f, val); break;
          }
          if (SHORT_BOOL.has(f)) handleBool(f);
        }
        continue;
      }
      if (!url) url = tok;
      else if (!dataParts.length && !fields.length) dataParts.push({ type: 'data', value: tok });
    }

    if (!url) throw new Error('没有找到请求 URL，请检查 cURL 命令。');
    url = url.trim();
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = 'https://' + url;
    let parsedUrl;
    try { parsedUrl = new URL(url); } catch (_) { throw new Error('URL 格式无法识别：' + url); }

    if (getMode && dataParts.length) {
      const q = dataParts.map((p) => p.value).join('&');
      url += (url.indexOf('?') >= 0 ? '&' : '?') + q;
      dataParts.length = 0;
    }

    if (hasJsonFlag) {
      setDefaultHeader('Content-Type', 'application/json');
      setDefaultHeader('Accept', 'application/json');
    }
    if (authRaw) setDefaultHeader('Authorization', 'Basic ' + utf8b64(authRaw));

    const allData = dataParts.map((p) => p.value).join('&');
    const contentType = (headers.find(([k]) => k.toLowerCase() === 'content-type') || ['', ''])[1].toLowerCase();
    let body = { kind: 'none', text: '' };
    if (fields.length) {
      body = { kind: 'multipart', fields, text: fields.map((f) => f.name + '=' + (f.file ? '@' + f.value : f.value)).join('& ') };
    } else if (dataParts.length) {
      const rawText = allData;
      const jsonLike = hasJsonFlag || /application\/(?:[\w.+-]+\+)?json/i.test(contentType);
      if (jsonLike) {
        try {
          const value = JSON.parse(rawText);
          body = { kind: 'json', value, text: rawText };
        } catch (_) {
          body = { kind: 'raw', text: rawText, invalidJson: true };
        }
      } else if (/application\/x-www-form-urlencoded/i.test(contentType) || dataParts.some((p) => p.type === 'urlencode')) {
        body = { kind: 'form', text: rawText };
      } else {
        body = { kind: 'raw', text: rawText };
      }
      if (!contentType && !hasJsonFlag) setDefaultHeader('Content-Type', 'application/x-www-form-urlencoded');
    }

    if (!explicitMethod) method = (dataParts.length || fields.length) ? 'POST' : 'GET';
    if (getMode && !explicitMethod) { method = 'GET'; body = { kind: 'none', text: '' }; }

    // Merge duplicate header names (objects in most languages cannot keep duplicates).
    const merged = [];
    headers.forEach(([k, v]) => {
      const found = merged.find(([mk]) => mk.toLowerCase() === k.toLowerCase());
      if (found) found[1] = found[1] ? found[1] + ', ' + v : v;
      else merged.push([k, v]);
    });

    let hostPath = parsedUrl.host + parsedUrl.pathname;
    if (hostPath.length > 30) hostPath = hostPath.slice(0, 29) + '…';
    let bodyLabel = '无请求体';
    if (body.kind === 'json') bodyLabel = 'JSON 对象';
    else if (body.kind === 'form') bodyLabel = '表单编码';
    else if (body.kind === 'multipart') bodyLabel = 'multipart · ' + fields.length + ' 字段';
    else if (body.kind === 'raw') bodyLabel = (body.invalidJson ? '原始文本（JSON 无效）' : '原始文本');

    return { method, url, headers: merged, body, insecure, follow, hostPath, bodyLabel, invalidJson: !!body.invalidJson };
  }

  function headerLines(headers, style) {
    if (!headers.length) return [];
    if (style === 'py') return ['headers = {', ...headers.map(([k, v]) => '    ' + pyStr(k) + ': ' + pyStr(v) + ','), '}', ''];
    if (style === 'js') return ['const headers = {', ...headers.map(([k, v]) => '  ' + jsStr(k) + ': ' + jsStr(v) + ','), '};', ''];
    return [];
  }

  function genPython(p) {
    const out = ['import requests', ''];
    out.push('url = ' + pyStr(p.url), '');
    const hasHeaders = p.headers.length > 0;
    if (hasHeaders) out.push(...headerLines(p.headers, 'py'));
    const kwargs = [];
    if (hasHeaders) kwargs.push('headers=headers');
    if (p.body.kind === 'json') kwargs.push('json=' + pyLit(p.body.value, 0));
    else if (p.body.kind === 'raw' || p.body.kind === 'form') kwargs.push('data=' + pyStr(p.body.text));
    else if (p.body.kind === 'multipart') {
      const texts = p.body.fields.filter((f) => !f.file), files = p.body.fields.filter((f) => f.file);
      if (texts.length) kwargs.push('data=' + pyLit(Object.fromEntries(texts.map((f) => [f.name, f.value])), 0));
      if (files.length) {
        out.push('files = {');
        files.forEach((f) => out.push('    ' + pyStr(f.name) + ': open(' + pyStr(f.value) + ', "rb"),'));
        out.push('}', '');
        kwargs.push('files=files');
      }
    }
    if (p.insecure) kwargs.push('verify=False');
    kwargs.push('timeout=30');
    const low = p.method.toLowerCase();
    const fn = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'].indexOf(low) >= 0 ? 'requests.' + low : 'requests.request';
    const lead = fn === 'requests.request' ? 'requests.request(' + pyStr(p.method) + ', url' : fn + '(url';
    out.push('response = ' + lead + (kwargs.length ? ', ' + kwargs.join(', ') : '') + ')', '');
    out.push('print(response.status_code)', 'print(response.text)');
    if (p.insecure) out.push('# verify=False 仅用于本地调试，生产环境请保持证书校验');
    return out.join('\n');
  }

  function genFetch(p) {
    const lines = [];
    let pre = '';
    let bodyOpt = '';
    if (p.body.kind === 'multipart') {
      pre += 'const form = new FormData();\n';
      p.body.fields.forEach((f) => {
        if (f.file) pre += 'form.append(' + jsStr(f.name) + ', /* TODO: 替换为真实的 File / Blob，例如 fileInput.files[0] */ ' + jsStr(f.value) + ');\n';
        else pre += 'form.append(' + jsStr(f.name) + ', ' + jsStr(f.value) + ');\n';
      });
      pre += '\n';
      bodyOpt = '  body: form,\n';
    } else if (p.body.kind === 'json') {
      bodyOpt = '  body: JSON.stringify(' + JSON.stringify(p.body.value) + '),\n';
    } else if (p.body.kind === 'raw' || p.body.kind === 'form') {
      bodyOpt = '  body: ' + jsStr(p.body.text) + ',\n';
    }
    const hdr = p.headers.length ? '  headers: {\n' + p.headers.map(([k, v]) => '    ' + jsStr(k) + ': ' + jsStr(v) + ',').join('\n') + '\n  },\n' : '';
    lines.push(pre + 'const response = await fetch(' + jsStr(p.url) + ', {', '  method: ' + jsStr(p.method) + ',', hdr + bodyOpt + '});', '');
    lines.push('const text = await response.text();', 'console.log(response.status, text);');
    return lines.join('\n');
  }

  function genAxios(p) {
    const imports = ['import axios from "axios";'];
    let pre = '';
    let dataExpr = '';
    if (p.body.kind === 'multipart') {
      imports.push('import FormData from "form-data";');
      if (p.body.fields.some((f) => f.file)) imports.push('import fs from "fs";');
      pre += 'const form = new FormData();\n';
      p.body.fields.forEach((f) => {
        if (f.file) pre += 'form.append(' + jsStr(f.name) + ', fs.createReadStream(' + jsStr(f.value) + '));\n';
        else pre += 'form.append(' + jsStr(f.name) + ', ' + jsStr(f.value) + ');\n';
      });
      pre += '\n';
      dataExpr = 'form';
    } else if (p.body.kind === 'json') {
      dataExpr = JSON.stringify(p.body.value, null, 2).split('\n').map((l, idx) => idx ? '    ' + l : l).join('\n');
    } else if (p.body.kind === 'raw' || p.body.kind === 'form') {
      dataExpr = jsStr(p.body.text);
    }
    const result = [imports.join('\n'), '', pre + 'const response = await axios.request({', '  method: ' + jsStr(p.method.toLowerCase()) + ',', '  url: ' + jsStr(p.url) + ','];
    if (p.headers.length && p.body.kind !== 'multipart') result.push('  headers: {', ...p.headers.map(([k, v]) => '    ' + jsStr(k) + ': ' + jsStr(v) + ','), '  },');
    if (p.body.kind === 'multipart') {
      result.push('  headers: {', ...p.headers.map(([k, v]) => '    ' + jsStr(k) + ': ' + jsStr(v) + ','), '    ...form.getHeaders(),', '  },');
    }
    if (dataExpr) result.push('  data: ' + dataExpr + ',');
    result.push('});', '', 'console.log(response.status, response.data);');
    return result.join('\n');
  }

  function genGo(p) {
    const imports = new Set(['"fmt"', '"io"', '"net/http"', '"time"']);
    const pre = [];
    let bodyExpr = 'nil';
    if (p.body.kind === 'json' || p.body.kind === 'raw' || p.body.kind === 'form') {
      imports.add('"strings"');
      pre.push('payload := ' + goStr(p.body.text));
      bodyExpr = 'strings.NewReader(payload)';
    } else if (p.body.kind === 'multipart') {
      imports.add('"bytes"'); imports.add('"mime/multipart"');
      if (p.body.fields.some((f) => f.file)) imports.add('"os"');
      pre.push('var buf bytes.Buffer', 'mw := multipart.NewWriter(&buf)');
      p.body.fields.forEach((f) => {
        if (f.file) {
          pre.push('f, err := os.Open(' + goStr(f.value) + ')', 'if err != nil { panic(err) }',
            'fw, err := mw.CreateFormFile(' + goStr(f.name) + ', ' + goStr(f.value.split(/[\\/]/).pop() || 'file') + ')', 'if err != nil { panic(err) }',
            '_, _ = io.Copy(fw, f)', '_ = f.Close()');
        } else {
          pre.push('_ = mw.WriteField(' + goStr(f.name) + ', ' + goStr(f.value) + ')');
        }
      });
      pre.push('_ = mw.Close()');
      bodyExpr = '&buf';
    }
    if (p.insecure) imports.add('"crypto/tls"');
    const lines = ['package main', '', 'import ('];
    Array.from(imports).sort().forEach((im) => lines.push('\t' + im));
    lines.push(')', '', 'func main() {');
    if (pre.length) lines.push('\t' + pre.join('\n\t'));
    lines.push('\treq, err := http.NewRequest(' + goStr(p.method) + ', ' + goStr(p.url) + ', ' + bodyExpr + ')');
    lines.push('\tif err != nil { panic(err) }');
    p.headers.forEach(([k, v]) => {
      if (p.body.kind === 'multipart' && k.toLowerCase() === 'content-type') return;
      lines.push('\treq.Header.Set(' + goStr(k) + ', ' + goStr(v) + ')');
    });
    if (p.body.kind === 'multipart') lines.push('\treq.Header.Set("Content-Type", mw.FormDataContentType())');
    lines.push('\tclient := &http.Client{Timeout: 30 * time.Second}');
    if (p.insecure) lines.push('\tclient.Transport = &http.Transport{TLSClientConfig: &tls.Config{InsecureSkipVerify: true}} // 仅用于调试');
    lines.push('\tresp, err := client.Do(req)', '\tif err != nil { panic(err) }', '\tdefer resp.Body.Close()');
    lines.push('\tdata, _ := io.ReadAll(resp.Body)', '\tfmt.Println(resp.Status)', '\tfmt.Println(string(data))', '}');
    return lines.join('\n');
  }

  function genPhp(p) {
    const lines = ['<?php', '$ch = curl_init();', '', 'curl_setopt_array($ch, ['];
    lines.push('    CURLOPT_URL => ' + phpStr(p.url) + ',');
    lines.push('    CURLOPT_RETURNTRANSFER => true,');
    lines.push('    CURLOPT_CUSTOMREQUEST => ' + phpStr(p.method) + ',');
    if (p.headers.length) {
      lines.push('    CURLOPT_HTTPHEADER => [');
      p.headers.forEach(([k, v]) => lines.push('        ' + phpStr(k + ': ' + v) + ','));
      lines.push('    ],');
    }
    if (p.body.kind === 'json' || p.body.kind === 'raw' || p.body.kind === 'form') {
      lines.push('    CURLOPT_POSTFIELDS => ' + phpStr(p.body.text) + ',');
    } else if (p.body.kind === 'multipart') {
      lines.push('    CURLOPT_POSTFIELDS => [');
      p.body.fields.forEach((f) => {
        if (f.file) lines.push('        ' + phpSingle(f.name) + ' => new CURLFile(' + phpSingle(f.value) + '),');
        else lines.push('        ' + phpSingle(f.name) + ' => ' + phpSingle(f.value) + ',');
      });
      lines.push('    ],');
    }
    lines.push('    CURLOPT_TIMEOUT => 30,');
    if (p.follow) lines.push('    CURLOPT_FOLLOWLOCATION => true,');
    if (p.insecure) {
      lines.push('    CURLOPT_SSL_VERIFYPEER => false,', '    CURLOPT_SSL_VERIFYHOST => 0, // 仅用于调试');
    }
    lines.push(']);', '', '$response = curl_exec($ch);', '$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);', 'curl_close($ch);', '', 'echo $status . "\\n" . $response;');
    return lines.join('\n');
  }

  function genJava(p) {
    const imports = new Set(['java.net.URI', 'java.net.http.HttpClient', 'java.net.http.HttpRequest', 'java.net.http.HttpResponse', 'java.time.Duration']);
    const pre = [];
    let bodyPublisher = 'HttpRequest.BodyPublishers.noBody()';
    if (p.body.kind === 'json' || p.body.kind === 'raw' || p.body.kind === 'form') {
      bodyPublisher = 'HttpRequest.BodyPublishers.ofString(' + javaStr(p.body.text) + ')';
    } else if (p.body.kind === 'multipart') {
      imports.add('java.io.ByteArrayOutputStream'); imports.add('java.nio.charset.StandardCharsets');
      if (p.body.fields.some((f) => f.file)) { imports.add('java.nio.file.Files'); imports.add('java.nio.file.Path'); }
      pre.push('String boundary = "----BoxWzBoundary";', 'ByteArrayOutputStream bodyStream = new ByteArrayOutputStream();');
      p.body.fields.forEach((f) => {
        if (f.file) {
          const safeName = String(f.value).split(/[\\/]/).pop() || 'file';
          pre.push('bodyStream.write(("--" + boundary + "\\r\\nContent-Disposition: form-data; name=\\"" + ' + javaStr(f.name) + ' + "\\"; filename=\\"" + ' + javaStr(safeName) + ' + "\\"\\r\\nContent-Type: application/octet-stream\\r\\n\\r\\n").getBytes(StandardCharsets.UTF_8));');
          pre.push('bodyStream.write(Files.readAllBytes(Path.of(' + javaStr(f.value) + ')));');
          pre.push('bodyStream.write("\\r\\n".getBytes(StandardCharsets.UTF_8));');
        } else {
          pre.push('bodyStream.write(("--" + boundary + "\\r\\nContent-Disposition: form-data; name=\\"" + ' + javaStr(f.name) + ' + "\\"\\r\\n\\r\\n" + ' + javaStr(f.value) + ' + "\\r\\n").getBytes(StandardCharsets.UTF_8));');
        }
      });
      pre.push('bodyStream.write(("--" + boundary + "--\\r\\n").getBytes(StandardCharsets.UTF_8));', 'byte[] bodyBytes = bodyStream.toByteArray();');
      bodyPublisher = 'HttpRequest.BodyPublishers.ofByteArray(bodyBytes)';
    }
    const lines = [];
    Array.from(imports).sort().forEach((im) => lines.push('import ' + im + ';'));
    lines.push('', 'public class Main {', '    public static void main(String[] args) throws Exception {');
    pre.forEach((l) => lines.push('        ' + l));
    lines.push('        HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(30)).build();');
    lines.push('        HttpRequest request = HttpRequest.newBuilder()');
    lines.push('                .uri(URI.create(' + javaStr(p.url) + '))');
    lines.push('                .timeout(Duration.ofSeconds(30))');
    p.headers.forEach(([k, v]) => {
      if (p.body.kind === 'multipart' && k.toLowerCase() === 'content-type') return;
      lines.push('                .header(' + javaStr(k) + ', ' + javaStr(v) + ')');
    });
    if (p.body.kind === 'multipart') lines.push('                .header("Content-Type", "multipart/form-data; boundary=" + boundary)');
    lines.push('                .method(' + javaStr(p.method) + ', ' + bodyPublisher + ')');
    lines.push('                .build();');
    lines.push('        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());');
    lines.push('        System.out.println(response.statusCode());', '        System.out.println(response.body());', '    }', '}');
    if (p.insecure) lines.push('// 提示：Java HttpClient 默认校验证书；自签名证书请显式配置 SSLContext。');
    return lines.join('\n');
  }

  const LANGS = {
    python: { label: 'Python', hint: '使用 requests 库；json= 会自动序列化对象并设置请求头。', gen: genPython },
    fetch: { label: 'JavaScript', hint: '浏览器 / 现代运行时原生 fetch；可直接粘贴进 async 函数或模块。', gen: genFetch },
    axios: { label: 'Node.js', hint: '使用 axios；multipart 片段依赖 npm 包 form-data。', gen: genAxios },
    go: { label: 'Go', hint: '只使用标准库 net/http；生成代码可直接 go run。', gen: genGo },
    php: { label: 'PHP', hint: '使用 PHP cURL 扩展；JSON 原文直接放进 CURLOPT_POSTFIELDS。', gen: genPhp },
    java: { label: 'Java', hint: '使用 Java 11+ 标准库 HttpClient。', gen: genJava }
  };

  BT.curl2code = function (root, ctx) {
    root.innerHTML = `
      <div class="panel cc-panel">
        <div class="field">
          <label class="field-label" for="ccInput">粘贴 cURL 命令 <span>支持 \\ 或反引号换行；可识别 -X / -H / -d / --data-raw / --json / -u / -F / -G / -k 等常用参数</span></label>
          <textarea class="textarea textarea-mono cc-in" id="ccInput" rows="6" spellcheck="false" autocomplete="off">${esc(SAMPLE)}</textarea>
        </div>
        <div class="panel-actions cc-actions">
          <button class="btn btn-primary btn-sm" type="button" id="ccRun">转换代码</button>
          <button class="btn btn-ghost btn-sm" type="button" id="ccSample">载入示例</button>
          <button class="btn btn-ghost btn-sm" type="button" id="ccClear">清空</button>
          <span class="hint">命令只在本机解析，不会真的发起请求</span>
        </div>
        <div class="alert alert-error" id="ccError" hidden></div>
        <div class="stat-tiles" id="ccStats" hidden></div>
        <div class="result-box cc-result">
          <div class="result-head cc-head">
            <span class="result-title">目标语言</span>
            <div class="seg cc-langs" id="ccLangs" role="group" aria-label="目标语言">
              ${Object.keys(LANGS).map((k, i) => `<button type="button" data-cc-lang="${k}"${i === 0 ? ' class="is-active"' : ''}>${esc(LANGS[k].label)}</button>`).join('')}
            </div>
          </div>
          <div class="cc-code-head">
            <span class="hint" id="ccHint"></span>
            <button class="btn btn-xs btn-primary" type="button" id="ccCopy">复制代码</button>
          </div>
          <textarea class="textarea textarea-mono cc-out" id="ccOut" readonly spellcheck="false" aria-label="生成的请求代码"></textarea>
        </div>
        <p class="hint">支持解析常见请求参数；PowerShell 的 Invoke-WebRequest、文件上传中的 Cookie 文件等特殊写法不在转换范围内。复杂命令建议先转换为标准 cURL 参数。</p>
      </div>`;
    const input = $('#ccInput', root), out = $('#ccOut', root), err = $('#ccError', root), stats = $('#ccStats', root), hint = $('#ccHint', root);
    let lang = 'python', parsed = null;

    function showErr(msg) { err.textContent = msg || ''; err.hidden = !msg; }

    function renderCode() {
      if (!parsed) { out.value = ''; hint.textContent = ''; return; }
      const meta = LANGS[lang];
      try {
        out.value = meta.gen(parsed);
        hint.textContent = meta.hint;
      } catch (e) {
        out.value = '';
        hint.textContent = '生成失败：' + (e && e.message ? e.message : String(e));
      }
    }

    function convert() {
      showErr('');
      try {
        parsed = parseCurl(input.value);
        const tiles = [
          ['请求方法', parsed.method, parsed.bodyLabel],
          ['目标地址', parsed.hostPath || parsed.url, parsed.url.length > 60 ? parsed.url.slice(0, 57) + '…' : parsed.url],
          ['请求头', String(parsed.headers.length) + ' 个', parsed.insecure ? '忽略证书校验 (-k)' : (parsed.follow ? '跟随重定向 (-L)' : '默认 TLS 校验')],
          ['请求体', parsed.body.kind === 'none' ? '无' : (parsed.body.kind === 'multipart' ? parsed.body.fields.length + ' 个表单字段' : parsed.body.text.length + ' 字符'), parsed.invalidJson ? 'JSON 解析失败，已按原文输出' : '本地解析完成']
        ];
        stats.innerHTML = K.statTiles(tiles, 0);
        stats.hidden = false;
        renderCode();
      } catch (e) {
        parsed = null;
        stats.hidden = true;
        out.value = ''; hint.textContent = '';
        showErr(e && e.message ? e.message : 'cURL 解析失败');
      }
    }

    root.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('[data-cc-lang]') : null;
      if (btn) {
        lang = btn.dataset.ccLang;
        Array.from(root.querySelectorAll('#ccLangs button')).forEach((b) => b.classList.toggle('is-active', b === btn));
        renderCode();
      }
    });
    $('#ccRun', root).addEventListener('click', convert);
    $('#ccSample', root).addEventListener('click', () => { input.value = SAMPLE; convert(); });
    $('#ccClear', root).addEventListener('click', () => { input.value = ''; convert(); input.focus(); });
    $('#ccCopy', root).addEventListener('click', () => { if (out.value) ctx.copy(out.value, '代码已复制'); else ctx.toast('暂无可复制的代码'); });
    input.addEventListener('input', K.debounce(convert, 220));
    convert();
  };
})();