/* Ref Box tools: searchable cheat sheets. Own implementation, data compiled
   from general public knowledge. */
(function () {
  'use strict';
  window.BOX_TOOLS = window.BOX_TOOLS || {};

  var MONO = 'font-family:var(--font-mono);font-size:13px;word-break:break-all';
  var TD = 'padding:9px 12px 9px 0;border-bottom:1px solid var(--line-soft);vertical-align:top;line-height:1.55';
  var TH = 'padding:9px 12px 9px 0;border-bottom:2px solid var(--line);text-align:left;color:var(--muted);font-size:13px;white-space:nowrap';

  /* Generic searchable reference table.
     opts: {placeholder, heads:[], rows:[{g,c:[],copy}], groups, mono:[colIdx], hint}
     Clicking a row (or its copy button) copies row.copy || first cell. */
  function refTable(root, T, opts) {
    var search = T.input('text', opts.placeholder || '搜索…');
    var count = T.h('span', { class: 'hint' });
    var group = '全部';
    var toolbar = T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap', style: 'flex:1;min-width:220px' }, [search]),
      count,
    ]);
    search.style.flex = '1';
    root.appendChild(toolbar);
    if (opts.groups) {
      var names = ['全部'];
      opts.rows.forEach(function (r) { if (r.g && names.indexOf(r.g) < 0) names.push(r.g); });
      var chips = T.h('div', { class: 'row wrap', style: 'margin-bottom:14px' });
      names.forEach(function (name) {
        var chip = T.h('button', {
          type: 'button', class: 'chip',
          onclick: function () {
            group = name;
            Array.prototype.forEach.call(chips.children, function (c) {
              var on = c.textContent === name;
              c.style.background = on ? 'var(--ink)' : '';
              c.style.color = on ? 'var(--bg)' : '';
            });
            render();
          },
        }, name);
        chip.style.cssText = 'cursor:pointer' +
          (name === group ? ';background:var(--ink);color:var(--bg)' : '');
        chips.appendChild(chip);
      });
      root.appendChild(chips);
    }
    var wrap = T.h('div', { style: 'overflow-x:auto' });
    root.appendChild(wrap);
    if (opts.hint) root.appendChild(T.h('p', { class: 'hint', style: 'margin-top:12px', text: opts.hint }));

    function render() {
      var q = search.value.trim().toLowerCase();
      var tokens = q ? q.split(/\s+/) : [];
      var rows = opts.rows.filter(function (r) {
        if (opts.groups && group !== '全部' && r.g !== group) return false;
        if (!tokens.length) return true;
        var hay = ((r.g || '') + ' ' + r.c.join(' ') + ' ' + (r.kw || '')).toLowerCase();
        return tokens.every(function (t) { return hay.indexOf(t) >= 0; });
      });
      count.textContent = rows.length + ' / ' + opts.rows.length + ' 条 · 点击行复制';
      var table = T.h('table', { style: 'width:100%;border-collapse:collapse;font-size:14.5px' });
      var thead = T.h('thead');
      var htr = T.h('tr');
      opts.heads.forEach(function (hd) { htr.appendChild(T.h('th', { style: TH, text: hd })); });
      htr.appendChild(T.h('th', { style: TH, text: '' }));
      thead.appendChild(htr);
      table.appendChild(thead);
      var tb = T.h('tbody');
      rows.slice(0, 400).forEach(function (r) {
        var copyVal = r.copy != null ? r.copy : String(r.c[0]);
        var tr = T.h('tr', { style: 'cursor:pointer', title: '点击复制' });
        r.c.forEach(function (cell, i) {
          var mono = opts.mono && opts.mono.indexOf(i) >= 0;
          tr.appendChild(T.h('td', { style: TD + (mono ? ';' + MONO : ''), text: String(cell) }));
        });
        var btnCell = T.h('td', { style: TD + ';white-space:nowrap;text-align:right' });
        btnCell.appendChild(T.copyBtn(function () { return copyVal; }, '复制'));
        tr.appendChild(btnCell);
        tr.addEventListener('click', function (e) {
          if (e.target.closest('button')) return;
          T.copyText(copyVal);
        });
        tr.addEventListener('mouseenter', function () { tr.style.background = 'var(--acid-wash)'; });
        tr.addEventListener('mouseleave', function () { tr.style.background = ''; });
        tb.appendChild(tr);
      });
      table.appendChild(tb);
      wrap.innerHTML = '';
      if (!rows.length) {
        wrap.appendChild(T.h('div', { class: 'result' },
          T.h('span', { class: 'result-empty', text: '没有匹配的条目，换个关键词试试' })));
      } else {
        wrap.appendChild(table);
      }
    }
    T.onInput(search, render);
    render();
    return { search: search, render: render };
  }

  function rowsFrom(groups) {
    var out = [];
    groups.forEach(function (pair) {
      pair[1].forEach(function (c) { out.push({ g: pair[0], c: c }); });
    });
    return out;
  }

  /* ================= git ================= */
  window.BOX_TOOLS.git = function (root, T) {
    var data = [
      ['初始化与配置', [
        ['git init', '在当前目录初始化仓库'],
        ['git clone <url>', '克隆远程仓库'],
        ['git clone --depth 1 <url>', '浅克隆，只拉最近一次提交'],
        ['git config --global user.name "名字"', '设置全局提交者姓名'],
        ['git config --global user.email "邮箱"', '设置全局提交者邮箱'],
        ['git config --list', '查看全部配置'],
        ['git remote -v', '查看远程仓库地址'],
        ['git remote add origin <url>', '添加名为 origin 的远程'],
        ['git remote set-url origin <url>', '修改远程地址'],
      ]],
      ['暂存与提交', [
        ['git status', '查看工作区状态'],
        ['git status -s', '简洁状态输出'],
        ['git add <文件>', '暂存指定文件'],
        ['git add .', '暂存全部改动'],
        ['git add -p', '交互式逐块暂存'],
        ['git commit -m "说明"', '提交已暂存改动'],
        ['git commit -am "说明"', '暂存已跟踪文件并提交'],
        ['git commit --amend', '修改最近一次提交'],
        ['git commit --amend --no-edit', '把暂存改动并入上次提交，不改说明'],
        ['git rm --cached <文件>', '取消跟踪但保留本地文件'],
        ['git mv <旧> <新>', '重命名并暂存'],
      ]],
      ['查看历史与差异', [
        ['git log --oneline -20', '最近 20 条提交（一行一条）'],
        ['git log --graph --oneline --all', '图形化查看分支历史'],
        ['git log -p <文件>', '查看文件的提交差异'],
        ['git log --since="2 weeks ago"', '按时间筛选提交'],
        ['git log --author="名字"', '按作者筛选'],
        ['git show <提交>', '查看某次提交详情'],
        ['git diff', '工作区与暂存区的差异'],
        ['git diff --staged', '暂存区与上次提交的差异'],
        ['git diff <分支A>..<分支B>', '两分支间差异'],
        ['git blame <文件>', '逐行查看最后修改者'],
        ['git reflog', '查看 HEAD 移动记录（救命用）'],
      ]],
      ['分支与合并', [
        ['git branch', '列出本地分支'],
        ['git branch -a', '列出本地+远程分支'],
        ['git switch -c <分支>', '新建并切换分支'],
        ['git switch <分支>', '切换分支'],
        ['git switch -', '切回上一个分支'],
        ['git merge <分支>', '把分支合并进当前分支'],
        ['git rebase <分支>', '把当前分支变基到目标分支'],
        ['git rebase -i HEAD~3', '交互式整理最近 3 次提交'],
        ['git branch -d <分支>', '删除已合并分支'],
        ['git branch -D <分支>', '强制删除分支'],
        ['git branch -m <新名>', '重命名当前分支'],
      ]],
      ['远程同步', [
        ['git fetch', '拉取远程更新（不合并）'],
        ['git fetch --prune', '拉取并清理已删远程分支'],
        ['git pull', '拉取并合并'],
        ['git pull --rebase', '拉取并变基'],
        ['git push', '推送当前分支'],
        ['git push -u origin <分支>', '首次推送并建立跟踪'],
        ['git push --force-with-lease', '安全强推（远程有新提交时拒绝）'],
        ['git push origin --delete <分支>', '删除远程分支'],
      ]],
      ['撤销与回退', [
        ['git restore <文件>', '丢弃工作区改动'],
        ['git restore --staged <文件>', '取消暂存'],
        ['git reset --soft HEAD~1', '撤销提交，改动留在暂存区'],
        ['git reset HEAD~1', '撤销提交，改动留在工作区'],
        ['git reset --hard HEAD~1', '彻底回退，丢弃改动（慎用）'],
        ['git revert <提交>', '用新提交反做某次提交（安全）'],
        ['git checkout <提交> -- <文件>', '把文件恢复到某次提交的版本'],
        ['git clean -fd', '删除未跟踪文件与目录（慎用）'],
        ['git stash', '暂存现场'],
        ['git stash pop', '恢复并删除最近暂存'],
        ['git stash list', '查看暂存列表'],
      ]],
      ['标签与发布', [
        ['git tag v1.0.0', '打轻量标签'],
        ['git tag -a v1.0.0 -m "说明"', '打附注标签'],
        ['git tag', '列出标签'],
        ['git push origin v1.0.0', '推送单个标签'],
        ['git push origin --tags', '推送全部标签'],
        ['git describe --tags', '描述当前提交与最近标签的距离'],
      ]],
      ['高级与排查', [
        ['git cherry-pick <提交>', '把某次提交摘到当前分支'],
        ['git bisect start', '二分查找引入 bug 的提交'],
        ['git worktree add <目录> <分支>', '为分支开独立工作目录'],
        ['git submodule update --init --recursive', '初始化并更新子模块'],
        ['git archive -o out.zip HEAD', '把当前版本打包成 zip'],
        ['git shortlog -sn', '按提交数统计作者'],
        ['git grep "关键词"', '在已跟踪文件中搜索'],
        ['git fsck', '检查仓库完整性'],
      ]],
    ];
    refTable(root, T, {
      placeholder: '搜索 Git 命令或场景，如 push / 撤销 / 分支…',
      heads: ['命令', '说明'], mono: [0], groups: true,
      rows: rowsFrom(data),
      hint: '尖括号 <…> 为需要替换的参数。强推与 hard reset 前先确认远程/本地没有要保留的改动。',
    });
  };

  /* ================= regexref ================= */
  window.BOX_TOOLS.regexref = function (root, T) {
    var data = [
      ['元字符', [
        ['.', '任意单个字符（不含换行）'], ['\\d', '数字 0-9'], ['\\D', '非数字'],
        ['\\w', '字母/数字/下划线'], ['\\W', '非 \\w'], ['\\s', '空白字符'], ['\\S', '非空白'],
        ['\\b', '单词边界'], ['\\B', '非单词边界'], ['^', '行首（m 模式）或串首'],
        ['$', '行尾（m 模式）或串尾'], ['[abc]', '字符集：a/b/c 之一'], ['[^abc]', '取反字符集'],
        ['[a-z]', '范围'], ['\\.', '字面点号'], ['\\\\', '字面反斜杠'],
        ['\\n / \\t / \\r', '换行 / 制表 / 回车'], ['\\u4e00-\\u9fa5', '常用汉字范围'],
      ]],
      ['量词', [
        ['*', '0 次或多次'], ['+', '1 次或多次'], ['?', '0 次或 1 次'],
        ['{n}', '恰好 n 次'], ['{n,}', '至少 n 次'], ['{n,m}', 'n 到 m 次'],
        ['*?', '懒惰匹配（尽量少）'], ['+?', '懒惰的 1 次以上'], ['??', '懒惰的 0/1 次'],
      ]],
      ['分组与引用', [
        ['(abc)', '捕获组'], ['(?:abc)', '非捕获组'], ['(?<name>abc)', '命名捕获组'],
        ['a|b', '或'], ['\\1', '反向引用第 1 组'], ['(?<name>...) 后用 \\k<name>', '命名组反向引用'],
        ['$1 / $& / $$', '替换串中引用组 / 整个匹配 / 字面 $'],
      ]],
      ['断言', [
        ['(?=abc)', '正向先行：后面是 abc'], ['(?!abc)', '负向先行：后面不是 abc'],
        ['(?<=abc)', '正向后行：前面是 abc'], ['(?<!abc)', '负向后行：前面不是 abc'],
      ]],
      ['标志 flags', [
        ['g', '全局匹配'], ['i', '忽略大小写'], ['m', '多行 ^ $'], ['s', '. 匹配换行'],
        ['u', 'Unicode 模式'], ['y', '粘性匹配（从 lastIndex 开始）'],
      ]],
      ['常用模式', [
        ['^[\\w.+-]+@[\\w-]+\\.[\\w.]+$', '邮箱（简版）'],
        ['^1[3-9]\\d{9}$', '中国大陆手机号'],
        ['https?://[^\\s]+', 'URL'],
        ['\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b', 'IPv4（未校验每段 ≤255）'],
        ['^\\d{4}-\\d{2}-\\d{2}$', '日期 YYYY-MM-DD'],
        ['^\\d{2}:\\d{2}(:\\d{2})?$', '时间 HH:MM(:SS)'],
        ['^[0-9a-fA-F]{6}$', '6 位十六进制颜色（不带 #）'],
        ['^-?\\d+(\\.\\d+)?$', '整数或小数'],
        ['[\\u4e00-\\u9fa5]+', '连续汉字'],
        ['<[^>]+>', 'HTML 标签（粗略）'],
        ['^\\s+|\\s+$', '首尾空白（配合 g 替换为空）'],
        ['(\\w)\\1+', '连续重复字符'],
        ['^(?=.*[A-Za-z])(?=.*\\d).{8,}$', '密码至少 8 位含字母与数字'],
        ['\\b\\w+\\b', '英文单词'],
      ]],
    ];
    refTable(root, T, {
      placeholder: '搜索正则语法或场景，如 邮箱 / 量词 / 断言…',
      heads: ['语法 / 模式', '说明'], mono: [0], groups: true,
      rows: rowsFrom(data),
      hint: '在 JS 字符串里写正则字面量 /…/ 时反斜杠不用双写；用 new RegExp("…") 时需要双写。',
    });
  };

  /* ================= dnsref ================= */
  window.BOX_TOOLS.dnsref = function (root, T) {
    var rows = [
      ['A', '域名 → IPv4 地址', 'example.com.  A  93.184.216.34'],
      ['AAAA', '域名 → IPv6 地址', 'example.com.  AAAA  2606:2800:220:1:248:1893:25c8:1946'],
      ['CNAME', '别名指向另一个域名（不能与其它记录共存于同一名）', 'www.example.com.  CNAME  example.com.'],
      ['MX', '邮件服务器，数字为优先级（越小越优先）', 'example.com.  MX  10 mail.example.com.'],
      ['TXT', '任意文本，常用于 SPF/DKIM/域名验证', 'example.com.  TXT  "v=spf1 -all"'],
      ['NS', '该域名的权威 DNS 服务器', 'example.com.  NS  ns1.example.net.'],
      ['SOA', '区域起始：主 NS、管理员邮箱、序列号与刷新参数', 'example.com.  SOA  ns1.example.net. hostmaster.example.com. 2026010101 …'],
      ['CAA', '限定哪些 CA 可为该域名签发证书', 'example.com.  CAA  0 issue "letsencrypt.org"'],
      ['SRV', '服务定位：优先级 权重 端口 目标主机', '_sip._tcp.example.com.  SRV  10 60 5060 sip.example.com.'],
      ['PTR', '反向解析：IP → 域名（in-addr.arpa / ip6.arpa）', '34.216.184.93.in-addr.arpa.  PTR  example.com.'],
      ['DNSKEY', 'DNSSEC 公钥', 'example.com.  DNSKEY  256 3 13 …'],
      ['DS', '父区保存的子区 DNSKEY 摘要（DNSSEC 信任链）', 'example.com.  DS  12345 13 2 ABCDEF…'],
      ['TLSA', 'DANE：把证书与域名绑定（需 DNSSEC）', '_443._tcp.example.com.  TLSA  3 1 1 ABCDEF…'],
      ['SSHFP', 'SSH 主机公钥指纹', 'example.com.  SSHFP  1 1 123456789abcdef…'],
      ['NAPTR', '命名权威指针，常用于 SIP/ENUM 重写规则', 'example.com.  NAPTR  100 50 "s" "SIP+D2U" "" _sip._udp.example.com.'],
      ['SVCB / HTTPS', '服务绑定：提示协议、端口与参数（HTTP/3 等）', 'example.com.  HTTPS  1 . alpn="h2,h3"'],
      ['ALIAS / ANAME', '非标准：根域名做类 CNAME 解析（部分 DNS 商支持）', 'example.com.  ALIAS  target.example.net.'],
      ['SPF（TXT）', '发信服务器白名单，写在 TXT 里', 'example.com.  TXT  "v=spf1 include:_spf.google.com ~all"'],
      ['DKIM（TXT）', '邮件签名公钥，位于 selector._domainkey', 's1._domainkey.example.com.  TXT  "v=DKIM1; k=rsa; p=…"'],
      ['DMARC（TXT）', '邮件认证策略，位于 _dmarc', '_dmarc.example.com.  TXT  "v=DMARC1; p=reject; rua=mailto:…"'],
    ].map(function (c) { return { c: c, copy: c[0] }; });
    refTable(root, T, {
      placeholder: '搜索记录类型，如 MX / 邮件 / 证书…',
      heads: ['类型', '用途', '示例'], mono: [0, 2], rows: rows,
      hint: 'TTL 表示记录可被缓存的秒数；改解析前先调小 TTL，传播会更快。点击行复制类型名。',
    });
  };


  /* ================= htmltags ================= */
  window.BOX_TOOLS.htmltags = function (root, T) {
    var data = [
      ['文档结构', [
        ['<!DOCTYPE html>', '文档类型声明', '<!DOCTYPE html>'],
        ['<html lang="zh-CN">', '根元素，声明语言', '<html lang="zh-CN">…</html>'],
        ['<head>', '元数据容器', '<head>…</head>'],
        ['<meta charset="utf-8">', '字符编码', '<meta charset="utf-8">'],
        ['<meta name="viewport">', '移动端视口', '<meta name="viewport" content="width=device-width, initial-scale=1">'],
        ['<title>', '页面标题（标签页/搜索结果）', '<title>标题</title>'],
        ['<link rel="stylesheet">', '引入外部 CSS', '<link rel="stylesheet" href="style.css">'],
        ['<style>', '内嵌 CSS', '<style>p{color:red}</style>'],
        ['<script>', '脚本（defer 延后执行）', '<script src="app.js" defer></script>'],
        ['<body>', '页面主体', '<body>…</body>'],
      ]],
      ['语义区块', [
        ['<header>', '页眉/区块头部', '<header>…</header>'],
        ['<nav>', '导航链接组', '<nav><a href="/">首页</a></nav>'],
        ['<main>', '页面主要内容（每页一个）', '<main>…</main>'],
        ['<section>', '主题区块', '<section><h2>…</h2></section>'],
        ['<article>', '独立成篇内容', '<article>…</article>'],
        ['<aside>', '侧边/附注内容', '<aside>…</aside>'],
        ['<footer>', '页脚/区块尾部', '<footer>…</footer>'],
        ['<h1>–<h6>', '六级标题', '<h1>主标题</h1>'],
        ['<address>', '联系信息', '<address>邮箱…</address>'],
        ['<div> / <span>', '无语义块级/行内容器', '<div class="box">…</div>'],
      ]],
      ['文本', [
        ['<p>', '段落', '<p>正文</p>'],
        ['<a href>', '超链接', '<a href="https://example.com">链接</a>'],
        ['<strong> / <em>', '重要 / 强调', '<strong>重点</strong>'],
        ['<code>', '行内代码', '<code>npm install</code>'],
        ['<pre>', '预格式化文本', '<pre>保留  空格\n与换行</pre>'],
        ['<blockquote>', '块引用', '<blockquote>引文</blockquote>'],
        ['<br>', '换行', '第一行<br>第二行'],
        ['<hr>', '主题分隔线', '<hr>'],
        ['<small>', '小字附注', '<small>© 2026</small>'],
        ['<mark>', '高亮标记', '<mark>关键词</mark>'],
        ['<time datetime>', '机器可读时间', '<time datetime="2026-12-30">12月30日</time>'],
        ['<abbr title>', '缩写及全称', '<abbr title="World Wide Web">WWW</abbr>'],
      ]],
      ['列表与表格', [
        ['<ul> / <li>', '无序列表', '<ul><li>一项</li></ul>'],
        ['<ol> / <li>', '有序列表', '<ol start="3"><li>第三</li></ol>'],
        ['<dl> / <dt> / <dd>', '定义列表', '<dl><dt>词</dt><dd>释义</dd></dl>'],
        ['<table>', '表格', '<table>…</table>'],
        ['<thead> / <tbody> / <tfoot>', '表头/表体/表尾', '<thead><tr><th>列</th></tr></thead>'],
        ['<tr> / <th> / <td>', '行 / 表头格 / 单元格', '<tr><td colspan="2">跨两列</td></tr>'],
        ['<caption>', '表格标题', '<caption>价格表</caption>'],
      ]],
      ['表单', [
        ['<form>', '表单', '<form action="/submit" method="post">…</form>'],
        ['<label for>', '字段标签（点击聚焦）', '<label for="email">邮箱</label>'],
        ['<input>', '输入框（type 决定形态）', '<input type="email" required>'],
        ['<textarea>', '多行文本', '<textarea rows="4"></textarea>'],
        ['<select> / <option>', '下拉选择', '<select><option value="a">A</option></select>'],
        ['<button>', '按钮', '<button type="submit">提交</button>'],
        ['<fieldset> / <legend>', '字段分组与组名', '<fieldset><legend>地址</legend>…</fieldset>'],
        ['<datalist>', '输入建议列表', '<input list="cities"><datalist id="cities">…</datalist>'],
        ['<output>', '计算结果输出', '<output>42</output>'],
        ['<progress> / <meter>', '进度条 / 仪表值', '<progress value="70" max="100"></progress>'],
      ]],
      ['媒体与嵌入', [
        ['<img>', '图片（alt 必填）', '<img src="a.png" alt="说明" loading="lazy">'],
        ['<picture> / <source>', '响应式图片源', '<picture><source srcset="a.webp"><img src="a.png" alt=""></picture>'],
        ['<figure> / <figcaption>', '图与图注', '<figure><img alt=""><figcaption>图注</figcaption></figure>'],
        ['<video> / <audio>', '视频 / 音频', '<video controls src="v.mp4"></video>'],
        ['<canvas>', '画布（JS 绘制）', '<canvas width="300" height="150"></canvas>'],
        ['<svg>', '矢量图形', '<svg viewBox="0 0 24 24">…</svg>'],
        ['<iframe>', '内嵌页面', '<iframe src="page.html" loading="lazy"></iframe>'],
        ['<details> / <summary>', '折叠展开', '<details><summary>标题</summary>内容</details>'],
        ['<dialog>', '对话框', '<dialog id="d">…</dialog>'],
        ['<template>', '模板（默认不渲染）', '<template><li></li></template>'],
      ]],
    ];
    var rows = rowsFrom(data);
    rows.forEach(function (r) { r.copy = r.c[2]; });
    refTable(root, T, {
      placeholder: '搜索标签或用途，如 表格 / 表单 / img…',
      heads: ['标签', '用途', '示例'], mono: [0, 2], groups: true, rows: rows,
      hint: '点击行复制示例代码。语义化标签对 SEO 与无障碍都更友好，div 只在没有合适语义时使用。',
    });
  };

  /* ================= cssprops ================= */
  window.BOX_TOOLS.cssprops = function (root, T) {
    var data = [
      ['布局', [
        ['display', 'block / flex / grid / none / inline-block', 'display: flex;'],
        ['position', 'static / relative / absolute / fixed / sticky', 'position: sticky; top: 0;'],
        ['top / right / bottom / left', '定位偏移（配合 position）', 'inset: 0;'],
        ['z-index', '层叠顺序（需定位）', 'z-index: 100;'],
        ['width / height', '宽高；min-/max- 前缀限幅', 'max-width: 1240px;'],
        ['margin', '外边距；auto 可水平居中', 'margin: 0 auto;'],
        ['padding', '内边距', 'padding: 16px 24px;'],
        ['box-sizing', 'border-box 让宽高含边框内边距', 'box-sizing: border-box;'],
        ['overflow', 'visible / hidden / auto / scroll', 'overflow-x: auto;'],
        ['float / clear', '浮动与清除（现代布局少用）', 'clear: both;'],
        ['aspect-ratio', '宽高比', 'aspect-ratio: 16 / 9;'],
        ['object-fit', 'cover / contain（图片填充）', 'object-fit: cover;'],
      ]],
      ['Flex', [
        ['flex-direction', 'row / column / row-reverse', 'flex-direction: column;'],
        ['justify-content', '主轴对齐：center / space-between…', 'justify-content: space-between;'],
        ['align-items', '交叉轴对齐：center / stretch…', 'align-items: center;'],
        ['gap', '行列间距（flex/grid 通用）', 'gap: 16px;'],
        ['flex-wrap', 'wrap 允许换行', 'flex-wrap: wrap;'],
        ['flex', 'flex: 1 等分剩余空间', 'flex: 1;'],
        ['flex-shrink / flex-grow', '收缩/放大比例', 'flex-shrink: 0;'],
        ['order', '排列顺序', 'order: -1;'],
        ['align-self', '单个子项交叉轴对齐', 'align-self: flex-end;'],
      ]],
      ['Grid', [
        ['grid-template-columns', '列定义，fr 为比例单位', 'grid-template-columns: repeat(3, 1fr);'],
        ['grid-template-rows', '行定义', 'grid-template-rows: auto 1fr auto;'],
        ['grid-column / grid-row', '跨列/跨行', 'grid-column: span 2;'],
        ['grid-template-areas', '命名区域布局', 'grid-template-areas: "head" "main";'],
        ['place-items', 'align+justify 简写', 'place-items: center;'],
        ['repeat(auto-fit, minmax())', '响应式列数', 'grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));'],
      ]],
      ['文字', [
        ['font-family', '字体栈', 'font-family: Inter, "PingFang SC", sans-serif;'],
        ['font-size', '字号；rem 相对根字号', 'font-size: 1rem;'],
        ['font-weight', '100–900 字重', 'font-weight: 700;'],
        ['line-height', '行高（无单位为倍数）', 'line-height: 1.7;'],
        ['color', '文字颜色', 'color: #111;'],
        ['text-align', 'left / center / right / justify', 'text-align: center;'],
        ['text-decoration', 'underline / none / line-through', 'text-decoration: none;'],
        ['letter-spacing', '字距', 'letter-spacing: .1em;'],
        ['white-space', 'nowrap 不换行 / pre 保留空白', 'white-space: nowrap;'],
        ['text-overflow', 'ellipsis 省略号（需 overflow hidden）', 'text-overflow: ellipsis;'],
        ['word-break', 'break-all 任意断行', 'word-break: break-all;'],
        ['vertical-align', '行内垂直对齐', 'vertical-align: middle;'],
      ]],
      ['背景与边框', [
        ['background', '背景简写（色/图/位置）', 'background: #f4f5f3;'],
        ['background-image', '图片或渐变', 'background-image: linear-gradient(90deg, #d4ff33, #fff);'],
        ['background-size', 'cover / contain / 尺寸', 'background-size: cover;'],
        ['border', '边框简写', 'border: 1px solid #d4d4d4;'],
        ['border-radius', '圆角；999px 为胶囊形', 'border-radius: 14px;'],
        ['box-shadow', '阴影：x y 模糊 颜色', 'box-shadow: 0 8px 30px rgba(0,0,0,.12);'],
        ['outline', '轮廓（不占布局）', 'outline: 2px solid #d4ff33;'],
        ['opacity', '透明度 0–1', 'opacity: .6;'],
      ]],
      ['动画与变换', [
        ['transition', '过渡：属性 时长 缓动', 'transition: all .2s ease;'],
        ['transform', 'translate/scale/rotate', 'transform: translateY(-2px);'],
        ['animation', '关键帧动画', 'animation: spin 1s linear infinite;'],
        ['@keyframes', '定义关键帧', '@keyframes spin { to { transform: rotate(360deg); } }'],
        ['cursor', 'pointer / not-allowed / grab', 'cursor: pointer;'],
        ['pointer-events', 'none 穿透点击', 'pointer-events: none;'],
        ['user-select', 'none 禁止选中文本', 'user-select: none;'],
        ['scroll-behavior', 'smooth 平滑滚动', 'scroll-behavior: smooth;'],
      ]],
      ['现代特性', [
        ['var(--x)', 'CSS 变量', 'color: var(--ink);'],
        ['calc()', '计算表达式', 'width: calc(100% - 32px);'],
        ['clamp()', '流体尺寸：最小 理想 最大', 'font-size: clamp(28px, 5vw, 52px);'],
        ['min() / max()', '取小/取大', 'width: min(90vw, 640px);'],
        ['@media', '媒体查询', '@media (max-width: 760px) { … }'],
        ['@supports', '特性检测', '@supports (display: grid) { … }'],
        [':hover / :focus-visible', '悬停/键盘焦点伪类', 'a:focus-visible { outline: 2px solid; }'],
        [':nth-child()', '第 n 个子元素', 'li:nth-child(odd) { … }'],
        ['::before / ::after', '伪元素（需 content）', '.x::after { content: "→"; }'],
        ['backdrop-filter', '背景模糊（毛玻璃）', 'backdrop-filter: blur(10px);'],
        ['accent-color', '表单控件主题色', 'accent-color: #111;'],
        ['color-scheme', '声明支持深色（滚动条等）', 'color-scheme: light dark;'],
      ]],
    ];
    var rows = rowsFrom(data);
    rows.forEach(function (r) { r.copy = r.c[2]; });
    refTable(root, T, {
      placeholder: '搜索 CSS 属性或用途，如 居中 / flex / 圆角…',
      heads: ['属性', '常用取值 / 说明', '示例'], mono: [0, 2], groups: true, rows: rows,
      hint: '点击行复制示例声明。居中三件套：flex + justify-content/align-items，或 grid + place-items。',
    });
  };

  /* ================= country ================= */
  window.BOX_TOOLS.country = function (root, T) {
    var raw = [
      ['中国', 'China', 'CN', 'CHN', '156', '+86', 'CNY'], ['中国香港', 'Hong Kong', 'HK', 'HKG', '344', '+852', 'HKD'],
      ['中国澳门', 'Macao', 'MO', 'MAC', '446', '+853', 'MOP'], ['中国台湾', 'Taiwan', 'TW', 'TWN', '158', '+886', 'TWD'],
      ['美国', 'United States', 'US', 'USA', '840', '+1', 'USD'], ['加拿大', 'Canada', 'CA', 'CAN', '124', '+1', 'CAD'],
      ['墨西哥', 'Mexico', 'MX', 'MEX', '484', '+52', 'MXN'], ['巴西', 'Brazil', 'BR', 'BRA', '076', '+55', 'BRL'],
      ['阿根廷', 'Argentina', 'AR', 'ARG', '032', '+54', 'ARS'], ['智利', 'Chile', 'CL', 'CHL', '152', '+56', 'CLP'],
      ['秘鲁', 'Peru', 'PE', 'PER', '604', '+51', 'PEN'], ['哥伦比亚', 'Colombia', 'CO', 'COL', '170', '+57', 'COP'],
      ['英国', 'United Kingdom', 'GB', 'GBR', '826', '+44', 'GBP'], ['爱尔兰', 'Ireland', 'IE', 'IRL', '372', '+353', 'EUR'],
      ['法国', 'France', 'FR', 'FRA', '250', '+33', 'EUR'], ['德国', 'Germany', 'DE', 'DEU', '276', '+49', 'EUR'],
      ['意大利', 'Italy', 'IT', 'ITA', '380', '+39', 'EUR'], ['西班牙', 'Spain', 'ES', 'ESP', '724', '+34', 'EUR'],
      ['葡萄牙', 'Portugal', 'PT', 'PRT', '620', '+351', 'EUR'], ['荷兰', 'Netherlands', 'NL', 'NLD', '528', '+31', 'EUR'],
      ['比利时', 'Belgium', 'BE', 'BEL', '056', '+32', 'EUR'], ['瑞士', 'Switzerland', 'CH', 'CHE', '756', '+41', 'CHF'],
      ['奥地利', 'Austria', 'AT', 'AUT', '040', '+43', 'EUR'], ['瑞典', 'Sweden', 'SE', 'SWE', '752', '+46', 'SEK'],
      ['挪威', 'Norway', 'NO', 'NOR', '578', '+47', 'NOK'], ['丹麦', 'Denmark', 'DK', 'DNK', '208', '+45', 'DKK'],
      ['芬兰', 'Finland', 'FI', 'FIN', '246', '+358', 'EUR'], ['冰岛', 'Iceland', 'IS', 'ISL', '352', '+354', 'ISK'],
      ['波兰', 'Poland', 'PL', 'POL', '616', '+48', 'PLN'], ['捷克', 'Czechia', 'CZ', 'CZE', '203', '+420', 'CZK'],
      ['匈牙利', 'Hungary', 'HU', 'HUN', '348', '+36', 'HUF'], ['希腊', 'Greece', 'GR', 'GRC', '300', '+30', 'EUR'],
      ['俄罗斯', 'Russia', 'RU', 'RUS', '643', '+7', 'RUB'], ['乌克兰', 'Ukraine', 'UA', 'UKR', '804', '+380', 'UAH'],
      ['土耳其', 'Türkiye', 'TR', 'TUR', '792', '+90', 'TRY'], ['日本', 'Japan', 'JP', 'JPN', '392', '+81', 'JPY'],
      ['韩国', 'South Korea', 'KR', 'KOR', '410', '+82', 'KRW'], ['朝鲜', 'North Korea', 'KP', 'PRK', '408', '+850', 'KPW'],
      ['蒙古', 'Mongolia', 'MN', 'MNG', '496', '+976', 'MNT'], ['印度', 'India', 'IN', 'IND', '356', '+91', 'INR'],
      ['巴基斯坦', 'Pakistan', 'PK', 'PAK', '586', '+92', 'PKR'], ['孟加拉国', 'Bangladesh', 'BD', 'BGD', '050', '+880', 'BDT'],
      ['斯里兰卡', 'Sri Lanka', 'LK', 'LKA', '144', '+94', 'LKR'], ['尼泊尔', 'Nepal', 'NP', 'NPL', '524', '+977', 'NPR'],
      ['泰国', 'Thailand', 'TH', 'THA', '764', '+66', 'THB'], ['越南', 'Vietnam', 'VN', 'VNM', '704', '+84', 'VND'],
      ['马来西亚', 'Malaysia', 'MY', 'MYS', '458', '+60', 'MYR'], ['新加坡', 'Singapore', 'SG', 'SGP', '702', '+65', 'SGD'],
      ['印度尼西亚', 'Indonesia', 'ID', 'IDN', '360', '+62', 'IDR'], ['菲律宾', 'Philippines', 'PH', 'PHL', '608', '+63', 'PHP'],
      ['缅甸', 'Myanmar', 'MM', 'MMR', '104', '+95', 'MMK'], ['柬埔寨', 'Cambodia', 'KH', 'KHM', '116', '+855', 'KHR'],
      ['老挝', 'Laos', 'LA', 'LAO', '418', '+856', 'LAK'], ['文莱', 'Brunei', 'BN', 'BRN', '096', '+673', 'BND'],
      ['哈萨克斯坦', 'Kazakhstan', 'KZ', 'KAZ', '398', '+7', 'KZT'], ['乌兹别克斯坦', 'Uzbekistan', 'UZ', 'UZB', '860', '+998', 'UZS'],
      ['伊朗', 'Iran', 'IR', 'IRN', '364', '+98', 'IRR'], ['伊拉克', 'Iraq', 'IQ', 'IRQ', '368', '+964', 'IQD'],
      ['沙特阿拉伯', 'Saudi Arabia', 'SA', 'SAU', '682', '+966', 'SAR'], ['阿联酋', 'UAE', 'AE', 'ARE', '784', '+971', 'AED'],
      ['卡塔尔', 'Qatar', 'QA', 'QAT', '634', '+974', 'QAR'], ['科威特', 'Kuwait', 'KW', 'KWT', '414', '+965', 'KWD'],
      ['以色列', 'Israel', 'IL', 'ISR', '376', '+972', 'ILS'], ['埃及', 'Egypt', 'EG', 'EGY', '818', '+20', 'EGP'],
      ['南非', 'South Africa', 'ZA', 'ZAF', '710', '+27', 'ZAR'], ['尼日利亚', 'Nigeria', 'NG', 'NGA', '566', '+234', 'NGN'],
      ['肯尼亚', 'Kenya', 'KE', 'KEN', '404', '+254', 'KES'], ['埃塞俄比亚', 'Ethiopia', 'ET', 'ETH', '231', '+251', 'ETB'],
      ['摩洛哥', 'Morocco', 'MA', 'MAR', '504', '+212', 'MAD'], ['阿尔及利亚', 'Algeria', 'DZ', 'DZA', '012', '+213', 'DZD'],
      ['澳大利亚', 'Australia', 'AU', 'AUS', '036', '+61', 'AUD'], ['新西兰', 'New Zealand', 'NZ', 'NZL', '554', '+64', 'NZD'],
      ['斐济', 'Fiji', 'FJ', 'FJI', '242', '+679', 'FJD'], ['巴布亚新几内亚', 'Papua New Guinea', 'PG', 'PNG', '598', '+675', 'PGK'],
      ['卢森堡', 'Luxembourg', 'LU', 'LUX', '442', '+352', 'EUR'], ['摩纳哥', 'Monaco', 'MC', 'MCO', '492', '+377', 'EUR'],
      ['列支敦士登', 'Liechtenstein', 'LI', 'LIE', '438', '+423', 'CHF'], ['爱沙尼亚', 'Estonia', 'EE', 'EST', '233', '+372', 'EUR'],
      ['拉脱维亚', 'Latvia', 'LV', 'LVA', '428', '+371', 'EUR'], ['立陶宛', 'Lithuania', 'LT', 'LTU', '440', '+370', 'EUR'],
      ['罗马尼亚', 'Romania', 'RO', 'ROU', '642', '+40', 'RON'], ['保加利亚', 'Bulgaria', 'BG', 'BGR', '100', '+359', 'BGN'],
      ['克罗地亚', 'Croatia', 'HR', 'HRV', '191', '+385', 'EUR'], ['塞尔维亚', 'Serbia', 'RS', 'SRB', '688', '+381', 'RSD'],
      ['斯洛伐克', 'Slovakia', 'SK', 'SVK', '703', '+421', 'EUR'], ['斯洛文尼亚', 'Slovenia', 'SI', 'SVN', '705', '+386', 'EUR'],
      ['白俄罗斯', 'Belarus', 'BY', 'BLR', '112', '+375', 'BYN'], ['格鲁吉亚', 'Georgia', 'GE', 'GEO', '268', '+995', 'GEL'],
      ['亚美尼亚', 'Armenia', 'AM', 'ARM', '051', '+374', 'AMD'], ['阿塞拜疆', 'Azerbaijan', 'AZ', 'AZE', '031', '+994', 'AZN'],
      ['阿富汗', 'Afghanistan', 'AF', 'AFG', '004', '+93', 'AFN'], ['也门', 'Yemen', 'YE', 'YEM', '887', '+967', 'YER'],
      ['约旦', 'Jordan', 'JO', 'JOR', '400', '+962', 'JOD'], ['黎巴嫩', 'Lebanon', 'LB', 'LBN', '422', '+961', 'LBP'],
      ['巴林', 'Bahrain', 'BH', 'BHR', '048', '+973', 'BHD'], ['阿曼', 'Oman', 'OM', 'OMN', '512', '+968', 'OMR'],
      ['古巴', 'Cuba', 'CU', 'CUB', '192', '+53', 'CUP'], ['巴拿马', 'Panama', 'PA', 'PAN', '591', '+507', 'PAB'],
      ['哥斯达黎加', 'Costa Rica', 'CR', 'CRI', '188', '+506', 'CRC'], ['乌拉圭', 'Uruguay', 'UY', 'URY', '858', '+598', 'UYU'],
      ['委内瑞拉', 'Venezuela', 'VE', 'VEN', '862', '+58', 'VES'], ['厄瓜多尔', 'Ecuador', 'EC', 'ECU', '218', '+593', 'USD'],
      ['玻利维亚', 'Bolivia', 'BO', 'BOL', '068', '+591', 'BOB'], ['加纳', 'Ghana', 'GH', 'GHA', '288', '+233', 'GHS'],
      ['坦桑尼亚', 'Tanzania', 'TZ', 'TZA', '834', '+255', 'TZS'], ['安哥拉', 'Angola', 'AO', 'AGO', '024', '+244', 'AOA'],
      ['突尼斯', 'Tunisia', 'TN', 'TUN', '788', '+216', 'TND'], ['塞浦路斯', 'Cyprus', 'CY', 'CYP', '196', '+357', 'EUR'],
      ['马耳他', 'Malta', 'MT', 'MLT', '470', '+356', 'EUR'], ['不丹', 'Bhutan', 'BT', 'BTN', '064', '+975', 'BTN'],
      ['马尔代夫', 'Maldives', 'MV', 'MDV', '462', '+960', 'MVR'], ['吉尔吉斯斯坦', 'Kyrgyzstan', 'KG', 'KGZ', '417', '+996', 'KGS'],
      ['塔吉克斯坦', 'Tajikistan', 'TJ', 'TJK', '762', '+992', 'TJS'], ['土库曼斯坦', 'Turkmenistan', 'TM', 'TKM', '795', '+993', 'TMT'],
    ];
    var rows = raw.map(function (c) { return { c: c, copy: c[2] }; });
    refTable(root, T, {
      placeholder: '搜索国家/地区、代码或区号，如 日本 / JP / +81…',
      heads: ['国家 / 地区', 'English', 'ISO2', 'ISO3', '数字码', '电话区号', '货币'],
      mono: [2, 3, 4, 5, 6], rows: rows,
      hint: 'ISO 3166-1 代码；点击行复制 ISO2 两字母代码。域名 ccTLD 多数与 ISO2 小写一致（如 .jp、.de），英国域名常用 .uk 而非 .gb。',
    });
  };

  /* ================= httphead ================= */
  window.BOX_TOOLS.httphead = function (root, T) {
    var data = [
      ['请求头', [
        ['Host', '目标主机名（HTTP/1.1 必填）', 'Host: example.com'],
        ['User-Agent', '客户端标识', 'User-Agent: Mozilla/5.0 …'],
        ['Accept', '可接受的响应媒体类型', 'Accept: text/html, application/json'],
        ['Accept-Language', '偏好语言', 'Accept-Language: zh-CN,zh;q=0.9'],
        ['Accept-Encoding', '可接受的压缩方式', 'Accept-Encoding: gzip, br'],
        ['Authorization', '认证凭据', 'Authorization: Bearer <token>'],
        ['Cookie', '携带 Cookie', 'Cookie: session=abc; theme=dark'],
        ['Content-Type', '请求体媒体类型', 'Content-Type: application/json'],
        ['Content-Length', '请求体字节数', 'Content-Length: 128'],
        ['Referer', '来源页面 URL', 'Referer: https://example.com/'],
        ['Origin', '跨域请求来源（CORS）', 'Origin: https://app.example.com'],
        ['If-None-Match', '条件请求：ETag 比对', 'If-None-Match: "abc123"'],
        ['If-Modified-Since', '条件请求：修改时间比对', 'If-Modified-Since: Wed, 21 Oct 2015 07:28:00 GMT'],
        ['Range', '分段下载范围', 'Range: bytes=0-1023'],
        ['X-Forwarded-For', '代理链中的原始 IP（非标准）', 'X-Forwarded-For: 203.0.113.1'],
        ['X-Request-Id', '请求追踪 ID（非标准）', 'X-Request-Id: 550e8400-…'],
      ]],
      ['响应头', [
        ['Content-Type', '响应体媒体类型与字符集', 'Content-Type: text/html; charset=utf-8'],
        ['Content-Length', '响应体字节数', 'Content-Length: 2048'],
        ['Content-Encoding', '响应压缩方式', 'Content-Encoding: gzip'],
        ['Cache-Control', '缓存策略', 'Cache-Control: public, max-age=3600'],
        ['ETag', '资源版本标识', 'ETag: "abc123"'],
        ['Last-Modified', '资源最后修改时间', 'Last-Modified: Wed, 21 Oct 2015 07:28:00 GMT'],
        ['Expires', '过期时间（旧式缓存）', 'Expires: Thu, 01 Dec 2026 16:00:00 GMT'],
        ['Location', '重定向目标', 'Location: https://example.com/new'],
        ['Set-Cookie', '下发 Cookie', 'Set-Cookie: session=abc; HttpOnly; Secure; Path=/'],
        ['Vary', '缓存需区分的请求头', 'Vary: Accept-Encoding'],
        ['Server', '服务器软件标识', 'Server: nginx'],
        ['Retry-After', '限流/维护时建议重试间隔', 'Retry-After: 120'],
        ['WWW-Authenticate', '认证方式挑战', 'WWW-Authenticate: Bearer'],
        ['Accept-Ranges', '是否支持分段下载', 'Accept-Ranges: bytes'],
        ['Content-Disposition', '下载文件名', 'Content-Disposition: attachment; filename="a.pdf"'],
        ['Access-Control-Allow-Origin', 'CORS 允许来源', 'Access-Control-Allow-Origin: *'],
        ['Access-Control-Allow-Methods', 'CORS 允许方法', 'Access-Control-Allow-Methods: GET, POST'],
        ['Access-Control-Allow-Headers', 'CORS 允许请求头', 'Access-Control-Allow-Headers: Content-Type, Authorization'],
      ]],
      ['安全头', [
        ['Strict-Transport-Security', 'HSTS：强制 HTTPS', 'Strict-Transport-Security: max-age=31536000; includeSubDomains'],
        ['Content-Security-Policy', 'CSP：限制资源加载来源', "Content-Security-Policy: default-src 'self'"],
        ['X-Content-Type-Options', '禁止 MIME 嗅探', 'X-Content-Type-Options: nosniff'],
        ['X-Frame-Options', '禁止被 iframe 嵌入', 'X-Frame-Options: DENY'],
        ['Referrer-Policy', '控制 Referer 发送范围', 'Referrer-Policy: strict-origin-when-cross-origin'],
        ['Permissions-Policy', '禁用/限制浏览器功能', 'Permissions-Policy: camera=(), microphone=()'],
        ['Cross-Origin-Opener-Policy', '跨源窗口隔离', 'Cross-Origin-Opener-Policy: same-origin'],
        ['Cross-Origin-Resource-Policy', '跨源资源加载限制', 'Cross-Origin-Resource-Policy: same-site'],
      ]],
      ['状态码', [
        ['200 OK', '成功', 'HTTP/1.1 200 OK'],
        ['201 Created', '已创建资源', 'HTTP/1.1 201 Created'],
        ['204 No Content', '成功无响应体', 'HTTP/1.1 204 No Content'],
        ['301 / 308', '永久重定向（308 保持方法）', 'HTTP/1.1 301 Moved Permanently'],
        ['302 / 307', '临时重定向（307 保持方法）', 'HTTP/1.1 302 Found'],
        ['304 Not Modified', '缓存未过期', 'HTTP/1.1 304 Not Modified'],
        ['400 Bad Request', '请求格式错误', 'HTTP/1.1 400 Bad Request'],
        ['401 Unauthorized', '未认证', 'HTTP/1.1 401 Unauthorized'],
        ['403 Forbidden', '无权限', 'HTTP/1.1 403 Forbidden'],
        ['404 Not Found', '资源不存在', 'HTTP/1.1 404 Not Found'],
        ['405 Method Not Allowed', '方法不允许', 'HTTP/1.1 405 Method Not Allowed'],
        ['409 Conflict', '状态冲突', 'HTTP/1.1 409 Conflict'],
        ['413 Payload Too Large', '请求体过大', 'HTTP/1.1 413 Payload Too Large'],
        ['429 Too Many Requests', '请求过多（限流）', 'HTTP/1.1 429 Too Many Requests'],
        ['500 Internal Server Error', '服务器内部错误', 'HTTP/1.1 500 Internal Server Error'],
        ['502 Bad Gateway', '网关收到无效上游响应', 'HTTP/1.1 502 Bad Gateway'],
        ['503 Service Unavailable', '服务暂不可用', 'HTTP/1.1 503 Service Unavailable'],
        ['504 Gateway Timeout', '网关等待上游超时', 'HTTP/1.1 504 Gateway Timeout'],
      ]],
    ];
    var rows = rowsFrom(data);
    rows.forEach(function (r) { r.copy = r.c[2]; });
    refTable(root, T, {
      placeholder: '搜索头字段或状态码，如 cache / 跨域 / 502…',
      heads: ['字段 / 状态码', '含义', '示例'], mono: [0, 2], groups: true, rows: rows,
      hint: '点击行复制示例。自定义头过去常用 X- 前缀，现行规范建议直接用有意义的名字。',
    });
  };

  /* ================= csscolor ================= */
  window.BOX_TOOLS.csscolor = function (root, T) {
    var COLORS = [
      ['aliceblue','#F0F8FF'], ['antiquewhite','#FAEBD7'], ['aqua','#00FFFF'], ['aquamarine','#7FFFD4'],
      ['azure','#F0FFFF'], ['beige','#F5F5DC'], ['bisque','#FFE4C4'], ['black','#000000'],
      ['blanchedalmond','#FFEBCD'], ['blue','#0000FF'], ['blueviolet','#8A2BE2'], ['brown','#A52A2A'],
      ['burlywood','#DEB887'], ['cadetblue','#5F9EA0'], ['chartreuse','#7FFF00'], ['chocolate','#D2691E'],
      ['coral','#FF7F50'], ['cornflowerblue','#6495ED'], ['cornsilk','#FFF8DC'], ['crimson','#DC143C'],
      ['cyan','#00FFFF'], ['darkblue','#00008B'], ['darkcyan','#008B8B'], ['darkgoldenrod','#B8860B'],
      ['darkgray','#A9A9A9'], ['darkgreen','#006400'], ['darkgrey','#A9A9A9'], ['darkkhaki','#BDB76B'],
      ['darkmagenta','#8B008B'], ['darkolivegreen','#556B2F'], ['darkorange','#FF8C00'], ['darkorchid','#9932CC'],
      ['darkred','#8B0000'], ['darksalmon','#E9967A'], ['darkseagreen','#8FBC8F'], ['darkslateblue','#483D8B'],
      ['darkslategray','#2F4F4F'], ['darkslategrey','#2F4F4F'], ['darkturquoise','#00CED1'], ['darkviolet','#9400D3'],
      ['deeppink','#FF1493'], ['deepskyblue','#00BFFF'], ['dimgray','#696969'], ['dimgrey','#696969'],
      ['dodgerblue','#1E90FF'], ['firebrick','#B22222'], ['floralwhite','#FFFAF0'], ['forestgreen','#228B22'],
      ['fuchsia','#FF00FF'], ['gainsboro','#DCDCDC'], ['ghostwhite','#F8F8FF'], ['gold','#FFD700'],
      ['goldenrod','#DAA520'], ['gray','#808080'], ['green','#008000'], ['greenyellow','#ADFF2F'],
      ['grey','#808080'], ['honeydew','#F0FFF0'], ['hotpink','#FF69B4'], ['indianred','#CD5C5C'],
      ['indigo','#4B0082'], ['ivory','#FFFFF0'], ['khaki','#F0E68C'], ['lavender','#E6E6FA'],
      ['lavenderblush','#FFF0F5'], ['lawngreen','#7CFC00'], ['lemonchiffon','#FFFACD'], ['lightblue','#ADD8E6'],
      ['lightcoral','#F08080'], ['lightcyan','#E0FFFF'], ['lightgoldenrodyellow','#FAFAD2'], ['lightgray','#D3D3D3'],
      ['lightgreen','#90EE90'], ['lightgrey','#D3D3D3'], ['lightpink','#FFB6C1'], ['lightsalmon','#FFA07A'],
      ['lightseagreen','#20B2AA'], ['lightskyblue','#87CEFA'], ['lightslategray','#778899'], ['lightslategrey','#778899'],
      ['lightsteelblue','#B0C4DE'], ['lightyellow','#FFFFE0'], ['lime','#00FF00'], ['limegreen','#32CD32'],
      ['linen','#FAF0E6'], ['magenta','#FF00FF'], ['maroon','#800000'], ['mediumaquamarine','#66CDAA'],
      ['mediumblue','#0000CD'], ['mediumorchid','#BA55D3'], ['mediumpurple','#9370DB'], ['mediumseagreen','#3CB371'],
      ['mediumslateblue','#7B68EE'], ['mediumspringgreen','#00FA9A'], ['mediumturquoise','#48D1CC'], ['mediumvioletred','#C71585'],
      ['midnightblue','#191970'], ['mintcream','#F5FFFA'], ['mistyrose','#FFE4E1'], ['moccasin','#FFE4B5'],
      ['navajowhite','#FFDEAD'], ['navy','#000080'], ['oldlace','#FDF5E6'], ['olive','#808000'],
      ['olivedrab','#6B8E23'], ['orange','#FFA500'], ['orangered','#FF4500'], ['orchid','#DA70D6'],
      ['palegoldenrod','#EEE8AA'], ['palegreen','#98FB98'], ['paleturquoise','#AFEEEE'], ['palevioletred','#DB7093'],
      ['papayawhip','#FFEFD5'], ['peachpuff','#FFDAB9'], ['peru','#CD853F'], ['pink','#FFC0CB'],
      ['plum','#DDA0DD'], ['powderblue','#B0E0E6'], ['purple','#800080'], ['rebeccapurple','#663399'],
      ['red','#FF0000'], ['rosybrown','#BC8F8F'], ['royalblue','#4169E1'], ['saddlebrown','#8B4513'],
      ['salmon','#FA8072'], ['sandybrown','#F4A460'], ['seagreen','#2E8B57'], ['seashell','#FFF5EE'],
      ['sienna','#A0522D'], ['silver','#C0C0C0'], ['skyblue','#87CEEB'], ['slateblue','#6A5ACD'],
      ['slategray','#708090'], ['slategrey','#708090'], ['snow','#FFFAFA'], ['springgreen','#00FF7F'],
      ['steelblue','#4682B4'], ['tan','#D2B48C'], ['teal','#008080'], ['thistle','#D8BFD8'],
      ['tomato','#FF6347'], ['turquoise','#40E0D0'], ['violet','#EE82EE'], ['wheat','#F5DEB3'],
      ['white','#FFFFFF'], ['whitesmoke','#F5F5F5'], ['yellow','#FFFF00'], ['yellowgreen','#9ACD32'],
    ];

    var search = T.input('text', '搜索颜色名或 HEX，如 tomato / #ff…');
    search.style.flex = '1';
    var count = T.h('span', { class: 'hint' });
    var mode = 'name';
    var seg = T.seg([['name', '复制名称'], ['hex', '复制 HEX'], ['rgb', '复制 RGB']], 'name',
      function (v) { mode = v; });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap', style: 'flex:1;min-width:220px' }, [search]), seg, count,
    ]));
    var grid = T.h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px' });
    root.appendChild(grid);
    root.appendChild(T.h('p', { class: 'hint', style: 'margin-top:12px',
      text: 'CSS 命名颜色全表（含 grey/gray 等同色异名，transparent 为透明色不在表中）。点击色卡按上方模式复制。' }));
    function rgbOf(hex) {
      var n = parseInt(hex.slice(1), 16);
      return 'rgb(' + (n >> 16 & 255) + ', ' + (n >> 8 & 255) + ', ' + (n & 255) + ')';
    }
    function lum(hex) {
      var n = parseInt(hex.slice(1), 16);
      return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
    }
    function render() {
      var q = search.value.trim().toLowerCase();
      var list = COLORS.filter(function (c) {
        return !q || c[0].indexOf(q) >= 0 || c[1].indexOf(q) >= 0;
      });
      count.textContent = list.length + ' / ' + COLORS.length + ' 色';
      grid.innerHTML = '';
      list.forEach(function (c) {
        var dark = lum(c[1]) < 0.55;
        var card = T.h('button', {
          type: 'button', title: '点击复制',
          style: 'text-align:left;border:1px solid var(--line);border-radius:12px;overflow:hidden;padding:0;background:var(--paper);cursor:pointer',
          onclick: function () {
            T.copyText(mode === 'name' ? c[0] : mode === 'hex' ? c[1] : rgbOf(c[1]));
          },
        }, [
          T.h('span', { style: 'display:block;height:52px;background:' + c[1] }),
          T.h('span', { style: 'display:block;padding:8px 10px' }, [
            T.h('span', { style: 'display:block;font-weight:700;font-size:13.5px', text: c[0] }),
            T.h('span', { class: 'hint', text: c[1] + ' · ' + rgbOf(c[1]) }),
          ]),
        ]);
        grid.appendChild(card);
      });
      if (!list.length) {
        grid.appendChild(T.h('div', { class: 'result' },
          T.h('span', { class: 'result-empty', text: '没有匹配的颜色' })));
      }
    }
    T.onInput(search, render);
    render();
  };


  /* ================= tld ================= */
  window.BOX_TOOLS.tld = function (root, T) {
    var data = [
      ['通用 gTLD', [
        ['.com', '商业（最通用）', '企业/品牌首选'],
        ['.net', '网络服务', '技术/基础设施'],
        ['.org', '组织/非营利', '社区、开源项目'],
        ['.info', '信息类', '资讯站'],
        ['.biz', '商业（.com 替代）', '中小企业'],
        ['.name', '个人姓名', '个人主页'],
        ['.pro', '专业人士', '职业站点'],
        ['.mobi', '移动端（已少用）', '移动站'],
        ['.tel', '联系方式', '电话/名片'],
        ['.asia', '亚太地区', '亚洲业务'],
      ]],
      ['新通用域名', [
        ['.io', '原英属印度洋领地，科技圈借用', '开发者/创业公司'],
        ['.ai', '原安圭拉，AI 行业借用', 'AI 产品'],
        ['.app', '应用（强制 HTTPS）', 'Web 应用'],
        ['.dev', '开发者（强制 HTTPS）', '开发工具/文档'],
        ['.xyz', '通用新后缀', '创意品牌'],
        ['.top', '顶级/高端', '通用'],
        ['.site / .website', '网站', '通用建站'],
        ['.online', '在线服务', '通用'],
        ['.tech', '科技', '科技公司'],
        ['.store / .shop', '商店', '电商'],
        ['.blog', '博客', '内容创作'],
        ['.cloud', '云服务', 'SaaS'],
        ['.design', '设计', '设计师/工作室'],
        ['.studio', '工作室', '创意团队'],
        ['.games / .game', '游戏', '游戏产品'],
        ['.music', '音乐', '音乐人/平台'],
        ['.video', '视频', '视频服务'],
        ['.live', '直播', '直播/活动'],
        ['.news', '新闻', '媒体'],
        ['.finance / .money', '金融', '金融服务'],
        ['.health', '健康', '医疗健康'],
        ['.education / .school', '教育', '学校/课程'],
        ['.agency', '代理机构', '服务商'],
        ['.company', '公司', '企业'],
        ['.email', '邮件服务', '邮箱产品'],
        ['.link', '链接', '短链/跳转'],
        ['.click', '点击/营销', '推广落地页'],
        ['.vip', '会员/高端', '会员服务'],
        ['.club', '俱乐部/社群', '社群'],
        ['.fun', '趣味', '娱乐'],
        ['.space', '空间', '创意/社区'],
        ['.world', '全球', '国际业务'],
        ['.today', '今日/资讯', '媒体'],
        ['.one', '通用短后缀', '品牌'],
        ['.co', '原哥伦比亚，公司借用', '创业公司'],
        ['.me', '原黑山，个人借用', '个人站'],
        ['.tv', '原图瓦卢，视频借用', '视频/直播'],
        ['.cc', '原科科斯群岛，简短借用', '通用短域名'],
        ['.gg', '原根西岛，游戏借用（GG）', '游戏社区'],
        ['.sh', '原圣赫勒拿，Shell 借用', '开发工具'],
        ['.rs', '原塞尔维亚，Rust 借用', 'Rust 生态'],
        ['.to', '原汤加，借用为「去」', '短链/跳转'],
      ]],
      ['国家/地区 ccTLD', [
        ['.cn', '中国', '国内业务（需实名）'],
        ['.hk / .tw / .mo', '香港 / 台湾 / 澳门', '港台澳业务'],
        ['.jp / .kr', '日本 / 韩国', '日韩市场'],
        ['.us', '美国', '美国市场'],
        ['.uk', '英国', '英国市场'],
        ['.de / .fr / .it / .es / .nl', '德国 / 法国 / 意大利 / 西班牙 / 荷兰', '欧洲市场'],
        ['.ru', '俄罗斯', '俄罗斯市场'],
        ['.in', '印度', '印度市场'],
        ['.sg / .my / .th / .vn / .id / .ph', '新加坡 / 马来西亚 / 泰国 / 越南 / 印尼 / 菲律宾', '东南亚市场'],
        ['.au / .nz', '澳大利亚 / 新西兰', '澳新市场'],
        ['.ca / .mx / .br', '加拿大 / 墨西哥 / 巴西', '美洲市场'],
        ['.eu', '欧盟', '欧洲通用'],
        ['.su', '前苏联（历史遗留）', '存量域名'],
      ]],
      ['中文域名', [
        ['.中国', '中文国家域名', '中文品牌'],
        ['.公司 / .网络', '中文通用域名', '企业中文名'],
        ['.在线 / .中文网', '中文新后缀', '中文站点'],
        ['.商店 / .集团', '中文行业后缀', '电商/集团'],
      ]],
      ['特殊用途', [
        ['.local', '局域网 mDNS（不可注册）', '内网设备'],
        ['.internal', '内部网络保留名', '内网服务'],
        ['.test / .example / .invalid', '保留给测试与文档', '示例/测试'],
        ['.onion', 'Tor 隐藏服务', '匿名网络'],
        ['.arpa', '基础设施（反向解析等）', 'DNS 基础'],
        ['.gov / .edu / .mil', '政府 / 教育 / 军事（受限注册）', '机构专属'],
      ]],
    ];
    refTable(root, T, {
      placeholder: '搜索后缀或场景，如 ai / 商店 / 日本…',
      heads: ['后缀', '含义', '常见场景'], mono: [0], groups: true,
      rows: rowsFrom(data),
      hint: '借用型 ccTLD（.io/.ai/.co 等）注册规则按所属地区注册局执行，价格与续费通常高于 .com，注册前看清续费价。',
    });
  };

  /* ================= unixcmd ================= */
  window.BOX_TOOLS.unixcmd = function (root, T) {
    var data = [
      ['文件与目录', [
        ['ls -lah', '列目录（长格式+隐藏+人类可读大小）'],
        ['cd -', '回到上一个目录'],
        ['pwd', '当前目录路径'],
        ['mkdir -p a/b/c', '递归建目录'],
        ['cp -r src dst', '递归复制'],
        ['mv old new', '移动/重命名'],
        ['rm -rf dir', '递归强制删除（慎用）'],
        ['touch file', '建空文件/更新时间戳'],
        ['cat file', '输出文件内容'],
        ['less file', '分页查看（q 退出）'],
        ['head -n 50 file / tail -n 50 file', '看头/尾 50 行'],
        ['tail -f app.log', '实时追踪日志'],
        ['ln -s target link', '创建软链接'],
        ['find . -name "*.log" -mtime +7', '找 7 天前的日志'],
        ['find . -type f -size +100M', '找大于 100MB 的文件'],
        ['du -sh * | sort -h', '各目录占用排序'],
        ['df -h', '磁盘空间'],
        ['tree -L 2', '目录树（2 层）'],
        ['file archive.zip', '识别文件类型'],
        ['stat file', '文件详细元信息'],
      ]],
      ['文本处理', [
        ['grep -rn "关键词" .', '递归搜索并显示行号'],
        ['grep -i pattern file', '忽略大小写搜索'],
        ['grep -v pattern file', '反选不匹配行'],
        ['sed -i "s/旧/新/g" file', '原地替换'],
        ['awk "{print $1}" file', '打印第一列'],
        ['awk -F: "{print $1}" /etc/passwd', '指定分隔符取列'],
        ['sort file | uniq -c | sort -nr', '统计行频次排序'],
        ['wc -l file', '统计行数'],
        ['cut -d, -f2 file.csv', '取 CSV 第二列'],
        ['tr "a-z" "A-Z" < file', '大小写转换'],
        ['diff -u a.txt b.txt', '统一格式差异'],
        ['jq ".name" data.json', '解析 JSON'],
        ['xargs', '把输入转成命令参数'],
        ['tee out.log', '同时输出到屏幕与文件'],
      ]],
      ['权限与用户', [
        ['chmod +x script.sh', '加可执行权限'],
        ['chmod 755 file / 644 file', '数字权限（目录 755，文件 644）'],
        ['chown user:group file', '改属主属组'],
        ['sudo command', '以 root 执行'],
        ['whoami / id', '当前用户/身份信息'],
        ['useradd -m name', '新建用户并建家目录'],
        ['passwd name', '改密码'],
        ['umask 022', '新建文件默认权限掩码'],
      ]],
      ['进程与系统', [
        ['ps aux | grep nginx', '查进程'],
        ['top / htop', '实时资源占用'],
        ['kill <pid> / kill -9 <pid>', '结束/强制结束进程'],
        ['pkill -f pattern', '按命令模式杀进程'],
        ['jobs / fg / bg', '后台任务管理'],
        ['nohup cmd > out.log 2>&1 &', '后台常驻运行'],
        ['systemctl status nginx', '服务状态'],
        ['systemctl restart nginx', '重启服务'],
        ['systemctl enable --now nginx', '开机自启并立即启动'],
        ['journalctl -u nginx -f', '追踪服务日志'],
        ['free -h', '内存使用'],
        ['uptime', '运行时长与负载'],
        ['uname -a', '内核与系统信息'],
        ['dmesg | tail', '内核日志'],
        ['crontab -e', '编辑定时任务'],
        ['watch -n 2 "cmd"', '每 2 秒重复执行'],
      ]],
      ['网络', [
        ['curl -I https://example.com', '只看响应头'],
        ['curl -o file.zip <url>', '下载文件'],
        ['curl -X POST -H "Content-Type: application/json" -d "{}" <url>', '发 JSON 请求'],
        ['wget <url>', '下载文件'],
        ['ping -c 4 example.com', '连通性测试'],
        ['ss -tlnp', '监听中的 TCP 端口与进程'],
        ['ip addr / ip route', '网卡地址/路由表'],
        ['dig example.com +short', 'DNS 查询简洁输出'],
        ['nslookup example.com', 'DNS 查询'],
        ['traceroute example.com', '路由追踪'],
        ['ssh user@host -p 22', 'SSH 登录'],
        ['scp file user@host:/path/', 'SSH 拷贝文件'],
        ['rsync -avz src/ user@host:/dst/', '增量同步'],
        ['nc -vz host 443', '测端口连通'],
        ['openssl s_client -connect host:443', '查 TLS 证书链'],
      ]],
      ['压缩与归档', [
        ['tar -czf out.tar.gz dir/', '打包压缩'],
        ['tar -xzf out.tar.gz', '解压 tar.gz'],
        ['tar -tf out.tar.gz', '列出包内容'],
        ['zip -r out.zip dir/', 'zip 压缩'],
        ['unzip out.zip -d dir/', '解压 zip'],
        ['gzip file / gunzip file.gz', '单文件压缩/解压'],
      ]],
      ['环境与 Shell', [
        ['echo $PATH', '查看环境变量'],
        ['export KEY=value', '设置环境变量'],
        ['source ~/.bashrc', '重载配置'],
        ['alias ll="ls -lah"', '命令别名'],
        ['history | grep ssh', '搜历史命令'],
        ['!! / !$', '上一条命令 / 上一条最后一个参数'],
        ['cmd1 && cmd2', '成功才执行下一条'],
        ['cmd1 || cmd2', '失败才执行下一条'],
        ['cmd > out.txt 2>&1', '输出与错误都重定向'],
        ['cmd < input.txt', '输入重定向'],
        ['which python3', '命令所在路径'],
        ['man tar', '查看手册'],
        ['date +"%Y-%m-%d %H:%M:%S"', '格式化当前时间'],
        ['seq 1 10', '输出 1 到 10'],
      ]],
    ];
    refTable(root, T, {
      placeholder: '搜索命令或用途，如 端口 / 日志 / 解压…',
      heads: ['命令', '说明'], mono: [0], groups: true,
      rows: rowsFrom(data),
      hint: 'rm -rf、kill -9、chmod 777 这类命令执行前多看一眼路径与对象。',
    });
  };

  /* ================= periodic ================= */
  window.BOX_TOOLS.periodic = function (root, T) {
    var SYM = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
    var ZH = '氢 氦 锂 铍 硼 碳 氮 氧 氟 氖 钠 镁 铝 硅 磷 硫 氯 氩 钾 钙 钪 钛 钒 铬 锰 铁 钴 镍 铜 锌 镓 锗 砷 硒 溴 氪 铷 锶 钇 锆 铌 钼 锝 钌 铑 钯 银 镉 铟 锡 锑 碲 碘 氙 铯 钡 镧 铈 镨 钕 钷 钐 铕 钆 铽 镝 钬 铒 铥 镱 镥 铪 钽 钨 铼 锇 铱 铂 金 汞 铊 铅 铋 钋 砹 氡 钫 镭 锕 钍 镤 铀 镎 钚 镅 锔 锫 锎 锿 镄 钔 锘 铹 𬬻 𬭊 𬭳 𬭛 𬭶 鿔 𫟼 𬬭 𬭰 𬭵 𬭷 𬭻 𬭼 鿬 𫟷'.split(' ');
    var EN = 'Hydrogen Helium Lithium Beryllium Boron Carbon Nitrogen Oxygen Fluorine Neon Sodium Magnesium Aluminium Silicon Phosphorus Sulfur Chlorine Argon Potassium Calcium Scandium Titanium Vanadium Chromium Manganese Iron Cobalt Nickel Copper Zinc Gallium Germanium Arsenic Selenium Bromine Krypton Rubidium Strontium Yttrium Zirconium Niobium Molybdenum Technetium Ruthenium Rhodium Palladium Silver Cadmium Indium Tin Antimony Tellurium Iodine Xenon Caesium Barium Lanthanum Cerium Praseodymium Neodymium Promethium Samarium Europium Gadolinium Terbium Dysprosium Holmium Erbium Thulium Ytterbium Lutetium Hafnium Tantalum Tungsten Rhenium Osmium Iridium Platinum Gold Mercury Thallium Lead Bismuth Polonium Astatine Radon Francium Radium Actinium Thorium Protactinium Uranium Neptunium Plutonium Americium Curium Berkelium Californium Einsteinium Fermium Mendelevium Nobelium Lawrencium Rutherfordium Dubnium Seaborgium Bohrium Hassium Meitnerium Darmstadtium Roentgenium Copernicium Nihonium Flerovium Moscovium Livermorium Tennessine Oganesson'.split(' ');
    var W = ('1.008 4.003 6.94 9.012 10.81 12.011 14.007 15.999 18.998 20.180 22.990 24.305 26.982 28.085 30.974 32.06 35.45 39.948 ' +
      '39.098 40.078 44.956 47.867 50.942 51.996 54.938 55.845 58.933 58.693 63.546 65.38 69.723 72.630 74.922 78.971 79.904 83.798 ' +
      '85.468 87.62 88.906 91.224 92.906 95.95 [98] 101.07 102.91 106.42 107.87 112.41 114.82 118.71 121.76 127.60 126.90 131.29 ' +
      '132.91 137.33 138.91 140.12 140.91 144.24 [145] 150.36 151.96 157.25 158.93 162.50 164.93 167.26 168.93 173.05 174.97 ' +
      '178.49 180.95 183.84 186.21 190.23 192.22 195.08 196.97 200.59 204.38 207.2 208.98 [209] [210] [222] ' +
      '[223] [226] [227] 232.04 231.04 238.03 [237] [244] [243] [247] [247] [251] [252] [257] [258] [259] [266] ' +
      '[267] [268] [269] [270] [277] [278] [281] [281] [285] [286] [289] [290] [293] [294] [294]').split(' ');
    var CATS = {
      alkali: ['碱金属', '#FCA5A5'], alkaline: ['碱土金属', '#FDBA74'],
      transition: ['过渡金属', '#FCD34D'], post: ['主族金属', '#A7F3D0'],
      metalloid: ['类金属', '#6EE7B7'], nonmetal: ['非金属', '#93C5FD'],
      halogen: ['卤素', '#C4B5FD'], noble: ['稀有气体', '#F9A8D4'],
      lanthanide: ['镧系', '#FDE68A'], actinide: ['锕系', '#FDA4AF'],
      unknown: ['性质未知', '#D4D4D4'],
    };
    function cat(z) {
      if ([3, 11, 19, 37, 55, 87].indexOf(z) >= 0) return 'alkali';
      if ([4, 12, 20, 38, 56, 88].indexOf(z) >= 0) return 'alkaline';
      if (z >= 57 && z <= 71) return 'lanthanide';
      if (z >= 89 && z <= 103) return 'actinide';
      if ((z >= 21 && z <= 30) || (z >= 39 && z <= 48) || (z >= 72 && z <= 80) || (z >= 104 && z <= 112)) return 'transition';
      if ([13, 31, 49, 50, 81, 82, 83, 84].indexOf(z) >= 0) return 'post';
      if ([5, 14, 32, 33, 51, 52].indexOf(z) >= 0) return 'metalloid';
      if ([9, 17, 35, 53, 85].indexOf(z) >= 0) return 'halogen';
      if ([2, 10, 18, 36, 54, 86].indexOf(z) >= 0) return 'noble';
      if (z >= 113) return 'unknown';
      return 'nonmetal';
    }
    function pos(z) {
      if (z === 1) return [1, 1];
      if (z === 2) return [18, 1];
      if (z <= 4) return [z - 2, 2];
      if (z <= 10) return [z + 8, 2];
      if (z <= 12) return [z - 10, 3];
      if (z <= 18) return [z, 3];
      if (z <= 36) return [z - 18, 4];
      if (z <= 54) return [z - 36, 5];
      if (z <= 56) return [z - 54, 6];
      if (z <= 71) return [z - 54, 8];
      if (z <= 86) return [z - 68, 6];
      if (z <= 88) return [z - 86, 7];
      if (z <= 103) return [z - 86, 9];
      return [z - 100, 7];
    }
    var search = T.input('text', '搜索元素：符号 / 中文名 / 英文名 / 原子序数，如 Fe / 铁 / 26…');
    search.style.flex = '1';
    var detail = T.h('div', { style: 'margin:14px 0' });
    root.appendChild(T.h('div', { class: 'tool-toolbar' }, [
      T.h('div', { class: 'row wrap', style: 'flex:1;min-width:220px' }, [search]),
      T.h('span', { class: 'hint', text: '118 种元素 · 点击查看详情' }),
    ]));
    var legend = T.h('div', { class: 'row wrap', style: 'margin-bottom:12px' });
    Object.keys(CATS).forEach(function (k) {
      legend.appendChild(T.h('span', { class: 'chip' }, [
        T.h('span', { style: 'display:inline-block;width:12px;height:12px;border-radius:3px;border:1px solid var(--line-strong);background:' + CATS[k][1] }),
        CATS[k][0],
      ]));
    });
    root.appendChild(legend);
    root.appendChild(detail);
    var scroller = T.h('div', { style: 'overflow-x:auto' });
    var grid = T.h('div', {
      style: 'display:grid;grid-template-columns:repeat(18,minmax(46px,1fr));gap:4px;min-width:920px',
    });
    scroller.appendChild(grid);
    root.appendChild(scroller);
    var cells = [];
    function showDetail(z) {
      var c = cat(z);
      detail.innerHTML = '';
      detail.appendChild(T.h('div', { class: 'result', style: 'font-family:var(--font-sans)' }, [
        T.h('div', { style: 'display:flex;gap:16px;align-items:center;flex-wrap:wrap' }, [
          T.h('span', {
            style: 'display:inline-grid;place-items:center;width:72px;height:72px;border-radius:14px;border:1.5px solid var(--ink);background:' + CATS[c][1] + ';color:#111;font-family:var(--font-display);font-weight:700;font-size:28px',
            text: SYM[z - 1],
          }),
          T.h('span', {}, [
            T.h('b', { style: 'font-size:20px', text: ZH[z - 1] + ' · ' + EN[z - 1] }),
            T.h('span', { class: 'hint', style: 'display:block',
              text: '原子序数 ' + z + ' · 原子量 ' + W[z - 1] + ' · ' + CATS[c][0] +
                ' · 第 ' + Math.min(pos(z)[1], 7) + ' 周期' }),
          ]),
          T.copyBtn(function () { return SYM[z - 1]; }, '复制符号'),
          T.copyBtn(function () { return ZH[z - 1] + '（' + SYM[z - 1] + '）'; }, '复制名称'),
        ]),
      ]));
      cells.forEach(function (cell) {
        cell.style.outline = Number(cell.dataset.z) === z ? '2.5px solid var(--ink)' : '';
      });
    }
    for (var z = 1; z <= 118; z++) {
      (function (z) {
        var p = pos(z), c = cat(z);
        var cell = T.h('button', {
          type: 'button', dataset: { z: String(z) },
          title: ZH[z - 1] + ' ' + EN[z - 1],
          onclick: function () { showDetail(z); },
        }, [
          T.h('span', { style: 'font-size:9.5px;align-self:flex-start;padding-left:3px', text: String(z) }),
          T.h('span', { style: 'font-family:var(--font-display);font-weight:700;font-size:16px', text: SYM[z - 1] }),
          T.h('span', { style: 'font-size:11px', text: ZH[z - 1] }),
        ]);
        cell.style.cssText = 'grid-column:' + p[0] + ';grid-row:' + p[1] +
          ';border:1px solid var(--line-strong);border-radius:8px;background:' + CATS[c][1] +
          ';color:#111;padding:4px 2px;cursor:pointer;display:flex;flex-direction:column;' +
          'align-items:center;line-height:1.25';
        cells.push(cell);
        grid.appendChild(cell);
      })(z);
    }
    [['57–71', 3, 6, 'lanthanide'], ['89–103', 3, 7, 'actinide']].forEach(function (ph) {
      grid.appendChild(T.h('div', {
        style: 'grid-column:' + ph[1] + ';grid-row:' + ph[2] + ';border:1px dashed var(--line-strong);' +
          'border-radius:8px;background:' + CATS[ph[3]][1] + ';color:#111;display:grid;place-items:center;' +
          'font-size:11px;padding:4px 2px;text-align:center',
        text: ph[0],
      }));
    });
    function render() {
      var q = search.value.trim().toLowerCase();
      var firstHit = 0;
      cells.forEach(function (cell) {
        var z = Number(cell.dataset.z);
        var hit = !q || SYM[z - 1].toLowerCase() === q || ZH[z - 1] === q ||
          EN[z - 1].toLowerCase().indexOf(q) >= 0 || String(z) === q;
        cell.style.opacity = hit ? '1' : '0.18';
        if (hit && q && !firstHit) firstHit = z;
      });
      if (firstHit) showDetail(firstHit);
    }
    T.onInput(search, render);
    showDetail(26);
    root.appendChild(T.h('p', { class: 'hint', style: 'margin-top:12px',
      text: '原子量为标准原子量约值，方括号内为最稳定同位素的质量数。镧系/锕系单独成行排在下方。' }));
  };

  /* ================= zitie ================= */
  window.BOX_TOOLS.zitie = function (root, T) {
    var text = T.textarea('输入要练习的汉字，如：永和九年岁在癸丑', 3);
    text.value = '永和九年岁在癸丑暮春之初会于会稽山阴之兰亭';
    var gridType = 'mi';
    var seg = T.seg([['tian', '田字格'], ['mi', '米字格'], ['blank', '空白格']], 'mi',
      function (v) { gridType = v; draw(); });
    var colsSel = T.select([[6, '每行 6 格'], [8, '每行 8 格'], [10, '每行 10 格'], [12, '每行 12 格']], 8);
    var repeatSel = T.select([[1, '每字 1 格'], [2, '每字 2 格'], [4, '每字 4 格'], [6, '每字 6 格'], [8, '每字 8 格']], 4);
    var traceChk = T.checkbox('描红（首格深、其余浅）', true);
    var canvas = T.h('canvas', { class: 'tool-canvas', style: 'width:100%' });
    var meta = T.h('span', { class: 'hint' });

    function draw() {
      var chars = Array.from(text.value.replace(/\s+/g, ''));
      if (!chars.length) chars = ['永'];
      var cols = Number(colsSel.value), repeat = Number(repeatSel.value);
      var cells = [];
      chars.forEach(function (ch) { for (var i = 0; i < repeat; i++) cells.push({ ch: ch, first: i === 0 }); });
      var rows = Math.ceil(cells.length / cols);
      var W = 1240, pad = 40;
      var cell = Math.floor((W - pad * 2) / cols);
      var H = pad * 2 + rows * cell;
      canvas.width = W; canvas.height = H;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      cells.forEach(function (item, idx) {
        var x = pad + (idx % cols) * cell, y = pad + Math.floor(idx / cols) * cell;
        ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 2;
        ctx.strokeRect(x, y, cell, cell);
        if (gridType !== 'blank') {
          ctx.save();
          ctx.strokeStyle = 'rgba(192,57,43,.45)'; ctx.lineWidth = 1;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(x + cell / 2, y); ctx.lineTo(x + cell / 2, y + cell);
          ctx.moveTo(x, y + cell / 2); ctx.lineTo(x + cell, y + cell / 2);
          if (gridType === 'mi') {
            ctx.moveTo(x, y); ctx.lineTo(x + cell, y + cell);
            ctx.moveTo(x + cell, y); ctx.lineTo(x, y + cell);
          }
          ctx.stroke();
          ctx.restore();
        }
        var dark = !traceChk.box.checked || item.first;
        ctx.fillStyle = dark ? '#1a1a1a' : 'rgba(26,26,26,.22)';
        ctx.font = Math.floor(cell * 0.72) + 'px "KaiTi","STKaiti","楷体",serif';
        ctx.fillText(item.ch, x + cell / 2, y + cell / 2 + cell * 0.03);
      });
      meta.textContent = chars.length + ' 字 · ' + cells.length + ' 格 · ' + rows + ' 行';
    }
    var downloadBtn = T.btn('下载 PNG', 'btn-primary btn-sm', function () {
      canvas.toBlob(function (blob) {
        if (blob) T.download('zitie.png', blob);
        else T.toast('生成图片失败');
      }, 'image/png');
    });
    var printBtn = T.btn('打印字帖', 'btn-ghost btn-sm', function () {
      var w = window.open('', '_blank');
      if (!w) { T.toast('浏览器拦截了弹窗，请先下载 PNG 再打印'); return; }
      w.document.write('<title>字帖</title><style>body{margin:0}img{width:100%}</style>' +
        '<img src="' + canvas.toDataURL('image/png') + '" onload="window.print()">');
      w.document.close();
    });
    root.appendChild(T.h('div', { class: 'stack' }, [
      T.field('练习文字', text, '空格与换行会被忽略；建议用楷体字体显示，系统无楷体时自动回退衬线体'),
      T.h('div', { class: 'tool-toolbar' }, [
        T.h('div', { class: 'row wrap' }, [seg, colsSel, repeatSel, traceChk]),
        T.h('div', { class: 'row wrap' }, [meta, downloadBtn, printBtn]),
      ]),
      canvas,
    ]));
    T.onInput([text, colsSel, repeatSel, traceChk], draw);
    draw();
  };

  /* ================= cidrref ================= */
  window.BOX_TOOLS.cidrref = function (root, T) {
    function maskOf(n) {
      if (n === 0) return '0.0.0.0';
      var v = (0xffffffff << (32 - n)) >>> 0;
      return [24, 16, 8, 0].map(function (s) { return (v >>> s) & 255; }).join('.');
    }
    function wildOf(n) {
      var v = n === 32 ? 0 : (0xffffffff >>> n);
      return [24, 16, 8, 0].map(function (s) { return (v >>> s) & 255; }).join('.');
    }
    var fmt = function (n) { return n.toLocaleString('en-US'); };
    var common = { 8: 'A 类网段', 16: 'B 类网段', 24: '最常用局域网', 25: '半个 /24', 26: '四分之一 /24', 27: '', 28: '', 29: '', 30: '点对点链路', 31: '点对点（RFC 3021）', 32: '单机/主机路由' };
    var rows = [];
    for (var n = 0; n <= 32; n++) {
      var total = Math.pow(2, 32 - n);
      var usable = n === 32 ? 1 : n === 31 ? 2 : total - 2;
      rows.push({
        g: n <= 15 ? '/0–/15' : n <= 23 ? '/16–/23' : '/24–/32',
        c: ['/' + n, maskOf(n), wildOf(n), fmt(total), fmt(usable),
          (common[n] ? '★ ' + common[n] : '')],
        copy: '/' + n + ' ' + maskOf(n),
        kw: common[n] || '',
      });
    }
    var v6 = [
      ['/32', 'ISP 分配段', '2^96 个地址'],
      ['/48', '站点/企业常用分配', '65,536 个 /64 子网'],
      ['/56', '家庭宽带常见分配', '256 个 /64 子网'],
      ['/64', '标准局域网子网（SLAAC）', '2^64 个地址'],
      ['/96', '过渡/映射场景', '2^32 个地址'],
      ['/127', '点对点链路', '2 个地址'],
      ['/128', '单机/主机路由', '1 个地址'],
    ].map(function (c) { return { g: 'IPv6 常用前缀', c: [c[0], '—', '—', c[2], '—', c[1]], copy: c[0], kw: c[1] }; });
    refTable(root, T, {
      placeholder: '搜索前缀或用途，如 /24 / 局域网 / 点对点…',
      heads: ['前缀', '子网掩码', '通配符掩码', '地址总数', '可用主机', '备注'],
      mono: [0, 1, 2, 3, 4], groups: true, rows: rows.concat(v6),
      hint: '可用主机 = 总数 − 2（去掉网络地址与广播地址）；/31 按 RFC 3021 两端都可用，/32 为单主机。★ 为常用段。',
    });
  };
})();
