/* ==========================================================================
   cfi.ccwu.cc — Ref Box v2 additions (ascii, keycodes, git, regexref, dnsref,
   htmltags, cssprops, country)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const $ = K.$, $$ = K.$$, esc = K.esc;

  function mountRef(root, ctx, cfg) {
    K.reference(root, ctx, cfg);
    K.bindCopy(root, ctx);
  }

  /* ---------- ASCII 字符表 ---------- */
  BT.ascii = function (root, ctx) {
    const CTRL = ['NUL 空字符', 'SOH 标题开始', 'STX 正文开始', 'ETX 正文结束', 'EOT 传输结束', 'ENQ 请求', 'ACK 确认', 'BEL 响铃', 'BS 退格', 'TAB 水平制表', 'LF 换行（\\n）', 'VT 垂直制表', 'FF 换页', 'CR 回车（\\r）', 'SO 移出', 'SI 移入', 'DLE 数据链路转义', 'DC1 设备控制 1', 'DC2 设备控制 2', 'DC3 设备控制 3', 'DC4 设备控制 4', 'NAK 否定应答', 'SYN 同步空闲', 'ETB 传输块结束', 'CAN 取消', 'EM 介质结束', 'SUB 替换', 'ESC 转义', 'FS 文件分隔符', 'GS 组分隔符', 'RS 记录分隔符', 'US 单元分隔符'];
    const PUNCT = { 32: '空格 Space', 33: '感叹号 !', 34: '双引号 "', 35: '井号 #', 36: '美元符 $', 37: '百分号 %', 38: '与号 &', 39: '单引号 \'', 40: '左圆括号 (', 41: '右圆括号 )', 42: '星号 *', 43: '加号 +', 44: '逗号 ,', 45: '连字符 -', 46: '句点 .', 47: '斜杠 /', 58: '冒号 :', 59: '分号 ;', 60: '小于号 <', 61: '等号 =', 62: '大于号 >', 63: '问号 ?', 64: 'at 符号 @', 91: '左方括号 [', 92: '反斜杠 \\', 93: '右方括号 ]', 94: '脱字符 ^', 95: '下划线 _', 96: '反引号 `', 123: '左花括号 {', 124: '竖线 |', 125: '右花括号 }', 126: '波浪号 ~' };
    const ENT = { 34: '&quot;', 38: '&amp;', 39: '&#39;', 60: '&lt;', 62: '&gt;' };
    const rows = [];
    for (let i = 0; i <= 127; i++) {
      let cat, name, charCell, entity;
      if (i < 32 || i === 127) {
        cat = '控制字符';
        name = i === 127 ? 'DEL 删除' : CTRL[i];
        charCell = i === 127 ? 'DEL' : '^' + String.fromCharCode(64 + i);
        entity = '—';
      } else if (i === 32 || PUNCT[i] != null) {
        cat = '空格与标点';
        name = PUNCT[i];
        charCell = i === 32 ? '␠' : String.fromCharCode(i);
        entity = ENT[i] || `&#${i};`;
      } else if (i >= 48 && i <= 57) { cat = '数字'; name = '数字 ' + String.fromCharCode(i); charCell = String.fromCharCode(i); entity = `&#${i};`; }
      else if (i >= 65 && i <= 90) { cat = '大写字母'; name = '大写字母 ' + String.fromCharCode(i); charCell = String.fromCharCode(i); entity = `&#${i};`; }
      else { cat = '小写字母'; name = '小写字母 ' + String.fromCharCode(i); charCell = String.fromCharCode(i); entity = `&#${i};`; }
      const hex = i.toString(16).toUpperCase().padStart(2, '0');
      const bin = i.toString(2).padStart(8, '0');
      rows.push({ cat, title: String(i), hex: '0x' + hex + ' / ' + hex, charCell, entity, desc: name, search: [String(i), hex, charCell, name, entity, bin, cat], raw: [i, '0x' + hex, i < 33 || i === 127 ? name.replace(/ .*/, '') : charCell, name, entity].join(' | ') });
    }
    mountRef(root, ctx, {
      prefix: 'asc',
      searchHint: '按十进制、十六进制、字符或名称搜索',
      placeholder: '例如：65、0x41、A、换行、DEL…',
      heads: ['十进制', '十六进制', '字符', 'HTML 实体', '名称与分类（点击行复制）'],
      rows,
      row: (r) => K.rowCopy(r.raw, `<td class="mono"><strong>${r.title}</strong></td><td class="mono">${r.hex}</td><td class="mono"><span class="ascii-char">${esc(r.charCell)}</span></td><td class="mono">${esc(r.entity)}</td><td><span class="badge" style="margin-right:6px">${esc(r.cat)}</span>${esc(r.desc)}</td>`, 'ASCII 信息已复制'),
      footnote: 'ASCII 共 128 个码位（0–127）：0–31 与 127 为控制字符，32–126 为可打印字符。现代网页默认使用 UTF-8 编码，ASCII 是 UTF-8 的子集；HTML 中 <code>&amp;</code>、<code>&lt;</code>、<code>&gt;</code> 等字符需要写成实体以避免被解析为标签。点击任意行可复制该字符信息。',
    });
  };

  /* ---------- 键盘按键码速查 ---------- */
  BT.keycodes = function (root, ctx) {
    const rows = [];
    const add = (cat, key, code, keyCode, desc) => rows.push({ cat, title: key, sub: code, keyCode: String(keyCode), desc, search: [key, code, String(keyCode), desc, cat], raw: [`key=${key}`, `code=${code}`, `keyCode=${keyCode}`, desc].join(' | ') });
    for (let i = 0; i < 26; i++) { const ch = String.fromCharCode(65 + i); add('字母键', ch, 'Key' + ch, 65 + i, `字母 ${ch} 键（event.key 小写为 ${ch.toLowerCase()}）`); }
    for (let i = 0; i <= 9; i++) add('数字键', String(i), 'Digit' + i, 48 + i, `主键盘数字 ${i}`);
    [['F1', 112], ['F2', 113], ['F3', 114], ['F4', 115], ['F5', 116], ['F6', 117], ['F7', 118], ['F8', 119], ['F9', 120], ['F10', 121], ['F11', 122], ['F12', 123]].forEach(([k, c]) => add('功能键', k, k, c, `功能键 ${k}（部分浏览器会被系统或开发者工具占用）`));
    const ctrl = [['Enter', 'Enter', 13, '回车确认键'], ['Escape', 'Escape', 27, '取消 / 关闭弹层'], ['Space', 'Space', 32, '空格键（页面滚动或按钮激活）'], ['Backspace', 'Backspace', 8, '退格删除'], ['Tab', 'Tab', 9, '切换焦点 / 缩进'], ['CapsLock', 'CapsLock', 20, '大写锁定'], ['Shift', 'ShiftLeft / ShiftRight', 16, 'Shift 组合键'], ['Control', 'ControlLeft / ControlRight', 17, 'Ctrl 组合键'], ['Alt', 'AltLeft / AltRight', 18, 'Alt 组合键'], ['Meta', 'MetaLeft / MetaRight', 91, 'Windows 键 / Command 键'], ['ContextMenu', 'ContextMenu', 93, '右键菜单键'], ['Delete', 'Delete', 46, '向前删除'], ['Insert', 'Insert', 45, '插入 / 覆盖切换'], ['Home', 'Home', 36, '行首 / 页首'], ['End', 'End', 35, '行尾 / 页尾'], ['PageUp', 'PageUp', 33, '向上翻页'], ['PageDown', 'PageDown', 34, '向下翻页'], ['ArrowLeft', 'ArrowLeft', 37, '方向键左'], ['ArrowUp', 'ArrowUp', 38, '方向键上'], ['ArrowRight', 'ArrowRight', 39, '方向键右'], ['ArrowDown', 'ArrowDown', 40, '方向键下'], ['PrintScreen', 'PrintScreen', 44, '截屏键'], ['ScrollLock', 'ScrollLock', 145, '滚动锁定'], ['Pause', 'Pause', 19, '暂停键']];
    ctrl.forEach(([k, code, c, d]) => add('控制键', k, code, c, d));
    const sym = [['`', 'Backquote', 192, '反引号 / 波浪号键'], ['-', 'Minus', 189, '减号 / 下划线键'], ['=', 'Equal', 187, '等号 / 加号键'], ['[', 'BracketLeft', 219, '左方括号 / 花括号键'], [']', 'BracketRight', 221, '右方括号 / 花括号键'], ['\\', 'Backslash', 220, '反斜杠 / 竖线键'], [';', 'Semicolon', 186, '分号 / 冒号键'], ["'", 'Quote', 222, '单引号 / 双引号键'], [',', 'Comma', 188, '逗号 / 小于号键'], ['.', 'Period', 190, '句点 / 大于号键'], ['/', 'Slash', 191, '斜杠 / 问号键']];
    sym.forEach(([k, code, c, d]) => add('符号键', k, code, c, d));
    for (let i = 0; i <= 9; i++) add('小键盘', 'Numpad' + i, 'Numpad' + i, 96 + i, `数字小键盘 ${i}`);
    const num = [['*', 'NumpadMultiply', 106, '小键盘乘号'], ['+', 'NumpadAdd', 107, '小键盘加号'], ['-', 'NumpadSubtract', 109, '小键盘减号'], ['.', 'NumpadDecimal', 110, '小键盘小数点'], ['/', 'NumpadDivide', 111, '小键盘除号'], ['NumLock', 'NumLock', 144, '数字锁定键']];
    num.forEach(([k, code, c, d]) => add('小键盘', k, code, c, d));
    mountRef(root, ctx, {
      prefix: 'kc',
      searchHint: '按按键、event.code 或 keyCode 搜索',
      placeholder: '例如：Enter、KeyA、13、方向键…',
      heads: ['按键（event.key）', 'event.code', 'keyCode', '分类', '说明（点击行复制）'],
      rows,
      row: (r) => K.rowCopy(r.raw, `<td class="mono"><strong>${esc(r.title)}</strong></td><td class="mono">${esc(r.sub)}</td><td class="mono">${r.keyCode}</td><td><span class="badge">${esc(r.cat)}</span></td><td>${esc(r.desc)}</td>`, '键位信息已复制'),
      footnote: '现代前端应优先使用 <code>event.code</code>（按物理按键位置，不受键盘布局与 Shift 影响，例如 <code>KeyA</code>）或 <code>event.key</code>（按输入字符，例如 <code>a</code> / <code>A</code>）；<code>keyCode</code> 已废弃，仅用于兼容旧代码或识别部分媒体键。点击任意行可复制键位信息。',
    });
  };

  /* ---------- Git 命令速查 ---------- */
  BT.git = function (root, ctx) {
    const RAW = [
      ['基础操作', 'git init', '在当前目录初始化一个新的 Git 仓库', '会创建 .git 目录；建议随后立即设置 .gitignore。'],
      ['基础操作', 'git clone <url>', '克隆远程仓库到本地', 'git clone git@github.com:user/repo.git my-dir 可指定目录。'],
      ['基础操作', 'git status', '查看工作区与暂存区状态', 'git status -sb 用简洁模式显示分支与文件列表。'],
      ['基础操作', 'git add <file>', '把文件改动加入暂存区', 'git add -A 暂存全部改动；git add -p 逐块选择。'],
      ['基础操作', 'git commit -m "msg"', '提交暂存区为一个新版本', 'git commit --amend 修改最近一次提交（未推送时使用）。'],
      ['基础操作', 'git log --oneline --graph', '以图形化单行方式查看提交历史', 'git log -n 10 --stat 查看最近 10 次改动统计。'],
      ['基础操作', 'git diff', '查看未暂存的改动', 'git diff --staged 查看已暂存的改动；git diff HEAD 查看全部。'],
      ['基础操作', 'git show <commit>', '查看某次提交的详细信息与补丁', 'git show --stat HEAD 只看改动文件列表。'],
      ['分支操作', 'git branch', '列出本地分支', 'git branch -a 包含远程分支；git branch -vv 显示跟踪关系。'],
      ['分支操作', 'git switch -c <branch>', '新建并切换到分支', '旧写法为 git checkout -b <branch>。'],
      ['分支操作', 'git switch <branch>', '切换到已有分支', 'git checkout <branch> 为旧写法。'],
      ['分支操作', 'git merge <branch>', '把指定分支合并进当前分支', 'git merge --no-ff 保留合并提交；冲突后用 git merge --abort 放弃。'],
      ['分支操作', 'git rebase <branch>', '把当前分支变基到目标分支', '只对未推送的本地提交使用；冲突时 git rebase --continue / --abort。'],
      ['分支操作', 'git branch -d <branch>', '删除已合并的本地分支', 'git branch -D 强制删除未合并分支。'],
      ['分支操作', 'git cherry-pick <commit>', '把某个提交复制到当前分支', '适合把热修复摘到发布分支。'],
      ['分支操作', 'git stash', '把未提交的改动临时收起', 'git stash pop 恢复并删除；git stash list 查看列表。'],
      ['远程协作', 'git remote -v', '查看远程仓库地址', 'origin 是默认远程名。'],
      ['远程协作', 'git remote add origin <url>', '添加远程仓库', '随后用 git push -u origin main 首次推送。'],
      ['远程协作', 'git fetch', '拉取远程更新但不合并', 'git fetch --prune 同时清理已删除的远程分支引用。'],
      ['远程协作', 'git pull', '拉取并合并远程更新', 'git pull --rebase 用变基代替合并，保持线性历史。'],
      ['远程协作', 'git push -u origin <branch>', '推送分支并建立上游跟踪', '之后直接 git push 即可。'],
      ['远程协作', 'git push --tags', '推送所有本地标签', 'git push origin --delete <branch> 删除远程分支。'],
      ['撤销与回退', 'git restore <file>', '丢弃工作区的未暂存修改', 'git restore --staged <file> 取消暂存但保留修改。'],
      ['撤销与回退', 'git reset --soft HEAD~1', '撤销最近一次提交但保留改动在暂存区', '--mixed 保留在工作区（默认）；--hard 丢弃全部改动，慎用。'],
      ['撤销与回退', 'git revert <commit>', '新建一个反向提交来撤销某次提交', '适合已推送到共享分支的提交，不改写历史。'],
      ['撤销与回退', 'git clean -fd', '删除未跟踪的文件与目录', '先加 -n 预览；不会删除 .gitignore 中忽略的文件（除非加 -x）。'],
      ['撤销与回退', 'git reflog', '查看 HEAD 的移动记录', '误删分支或 reset 后可用它找回丢失的提交。'],
      ['标签发布', 'git tag v1.0.0', '在当前提交创建轻量标签', 'git tag -a v1.0.0 -m "release" 创建带注释的附注标签。'],
      ['标签发布', 'git tag -l "v1.*"', '按模式列出标签', '配合 git describe --tags 生成版本描述。'],
      ['配置与排查', 'git config --global user.name "Name"', '设置全局提交者姓名', '同理设置 user.email；--local 只作用于当前仓库。'],
      ['配置与排查', 'git config --global alias.st status', '设置命令别名', '之后可用 git st 代替 git status；别名保存在 ~/.gitconfig。'],
      ['配置与排查', 'git blame <file>', '逐行查看最后一次修改的提交与作者', '排查某行代码的来历时使用。'],
      ['配置与排查', 'git bisect start', '二分查找引入 bug 的提交', 'git bisect bad 标记坏提交，git bisect good <commit> 标记好提交。'],
      ['配置与排查', 'git archive --format=zip HEAD -o src.zip', '把当前版本导出为压缩包', '不会包含 .git 目录，适合发布源码。'],
      ['配置与排查', 'git worktree add ../hotfix main', '在另一个目录检出分支同时工作', '适合一边修线上问题一边保留当前开发现场。'],
    ];
    mountRef(root, ctx, {
      prefix: 'git',
      searchHint: '按命令、中文用途或分类搜索',
      placeholder: '例如：回退、rebase、stash、远程分支…',
      heads: ['命令', '分类', '用途与说明（点击行复制）'],
      rows: RAW.map(([cat, cmd, desc, note]) => ({ cat, title: cmd, sub: cat, desc: desc + '。' + note, search: [cmd, desc, note, cat], raw: [cmd, '# ' + desc, note].join('\n') })),
      row: (r) => K.rowCopy(r.raw, `<td class="mono"><strong>${esc(r.title)}</strong></td><td><span class="badge">${esc(r.cat)}</span></td><td>${esc(r.desc)}</td>`, 'Git 命令已复制'),
      footnote: '点击任意行可复制命令与说明。执行 <code>git reset --hard</code>、<code>git clean -fd</code>、<code>git push --force</code> 等破坏性命令前，请确认当前分支与未提交改动；共享分支优先使用 revert 而不是改写历史。',
    });
  };

  /* ---------- 正则表达式速查 ---------- */
  BT.regexref = function (root, ctx) {
    const RAW = [
      ['字符类', '.', '任意字符（默认不匹配换行）', '加 s 标志后匹配换行；如 /a.c/s 匹配 "a\\nc"。'],
      ['字符类', '\\d', '数字 0–9', '等价于 [0-9]。'],
      ['字符类', '\\D', '非数字字符', '等价于 [^0-9]。'],
      ['字符类', '\\w', '单词字符：字母、数字、下划线', '等价于 [A-Za-z0-9_]；中文需用 \\p{L}（加 u 标志）。'],
      ['字符类', '\\W', '非单词字符', '等价于 [^A-Za-z0-9_]。'],
      ['字符类', '\\s', '空白字符：空格、制表、换行等', '等价于 [\\f\\n\\r\\t\\v\\u0020]。'],
      ['字符类', '\\S', '非空白字符', '常用于匹配 token、URL 片段。'],
      ['字符类', '[abc]', '字符集合：匹配 a、b 或 c', '集合内 ^ 表示取反，如 [^abc]。'],
      ['字符类', '[a-z]', '字符范围', '[A-Za-z0-9] 表示字母与数字；- 放末尾表示字面量。'],
      ['字符类', '\\p{L}', 'Unicode 字母（需 u 标志）', '/\\p{L}+/gu 匹配连续中英文单词。'],
      ['量词', '*', '0 次或多次', '贪婪匹配，尽量多；a* 可匹配空串。'],
      ['量词', '+', '1 次或多次', '常用于要求至少一个字符。'],
      ['量词', '?', '0 次或 1 次', '也可放在量词后表示懒惰：+? *? {n,m}?。'],
      ['量词', '{n}', '恰好 n 次', '/^\\d{6}$/ 匹配 6 位数字。'],
      ['量词', '{n,}', '至少 n 次', '/^[a-z]{8,}$/ 至少 8 位小写字母。'],
      ['量词', '{n,m}', 'n 到 m 次', '/^\\w{3,12}$/ 匹配 3–12 位单词字符。'],
      ['量词', '+? / *?', '懒惰匹配：尽可能少', '/<.*?>/ 匹配第一个最短的 HTML 标签。'],
      ['锚点与边界', '^', '字符串或行开头', '多行模式 m 下匹配每一行开头。'],
      ['锚点与边界', '$', '字符串或行结尾', '多行模式 m 下匹配每一行结尾。'],
      ['锚点与边界', '\\b', '单词边界', '/\\bcat\\b/ 不会匹配 "category"。'],
      ['锚点与边界', '\\B', '非单词边界', '与 \\b 相反。'],
      ['分组与引用', '(...)', '捕获分组', '/^(\\d{4})-(\\d{2})$/ 可用 $1、$2 引用。'],
      ['分组与引用', '(?:...)', '非捕获分组', '只分组不保存，性能更好。'],
      ['分组与引用', '(?<name>...)', '命名捕获分组', '匹配结果中通过 match.groups.name 获取。'],
      ['分组与引用', '\\1 / $1', '反向引用 / 替换引用', '/(\\w+)\\s+\\1/ 匹配重复单词；替换中用 $1。'],
      ['分组与引用', '|', '或运算', '/cat|dog/ 匹配 cat 或 dog；注意用分组限定范围。'],
      ['断言', '(?=...)', '正向先行断言：后面必须是…', '/\\d+(?=px)/ 匹配后面紧跟 px 的数字。'],
      ['断言', '(?!...)', '负向先行断言：后面不能是…', '/^(?!admin)[a-z]+$/ 排除 admin。'],
      ['断言', '(?<=...)', '正向后行断言：前面必须是…', '/(?<=\\$)\\d+/ 匹配 $ 后面的数字（现代浏览器支持）。'],
      ['断言', '(?<!...)', '负向后行断言：前面不能是…', '/(?<!un)happy/ 匹配前面不是 un 的 happy。'],
      ['标志', 'g', '全局匹配：查找所有结果', '配合 matchAll、replace 使用；不要与 lastIndex 状态混用出错。'],
      ['标志', 'i', '忽略大小写', '/box/i 同时匹配 BOX、Box、box。'],
      ['标志', 'm', '多行模式：^ 与 $ 按行生效', '处理逐行文本（如日志、配置）。'],
      ['标志', 's', '让 . 匹配换行', 'dotAll 模式，等价于 [\\s\\S]。'],
      ['标志', 'u', 'Unicode 模式', '启用 \\p{...} 并正确处理代理对字符（如 Emoji）。'],
      ['标志', 'y', '粘性匹配：从 lastIndex 处开始', '常用于词法分析器。'],
      ['常用模式', '^[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+$', '电子邮箱（基础校验）', '实际注册建议只做宽松格式校验，再用验证邮件确认。'],
      ['常用模式', '^1[3-9]\\d{9}$', '中国大陆手机号', '11 位数字，以 13–19 开头。'],
      ['常用模式', '^https?:\\/\\/[^\\s]+$', 'HTTP / HTTPS 链接', '更严格的 URL 解析建议使用 new URL()。'],
      ['常用模式', '^((25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)$', 'IPv4 地址', '每段 0–255，不含前导零。'],
      ['常用模式', '^#[0-9a-fA-F]{6}$', '6 位十六进制颜色', '含透明度可用 ^#[0-9a-fA-F]{3,8}$。'],
      ['常用模式', '^\\d{4}-\\d{2}-\\d{2}$', '日期 YYYY-MM-DD', '仅校验格式，闰年与月份天数需额外逻辑。'],
      ['常用模式', '^[\\u4e00-\\u9fff]+$', '纯中文字符', '常用 CJK 统一表意文字区间；扩展字可用 \\p{Script=Han}。'],
      ['常用模式', '^[A-Za-z_$][\\w$]*$', 'JavaScript 标识符', '可用于变量名、对象键名校验。'],
      ['常用模式', '<([a-zA-Z][\\w-]*)(\\s[^>]*)?>.*?<\\/\\1>', '成对 HTML 标签', '仅用于简单处理；解析 HTML 请使用 DOMParser。'],
      ['常用模式', '^.{8,}$', '长度至少 8 位（任意字符）', '密码强度应再叠加字符类型检查与弱口令库。'],
      ['常用模式', '\\b\\d{6}\\b', '6 位邮政编码', '中国邮政编码为 6 位数字。'],
      ['常用模式', '[\\u{1F300}-\\u{1FAFF}]', 'Emoji 表情（需 u 标志）', '/\\p{Extended_Pictographic}/gu 更完整。'],
    ];
    mountRef(root, ctx, {
      prefix: 'rxr',
      searchHint: '按符号、中文名称或用途搜索',
      placeholder: '例如：分组、前瞻、邮箱、数字、懒惰…',
      heads: ['语法 / 模式', '分类', '说明与示例（点击行复制）'],
      rows: RAW.map(([cat, pat, name, note]) => ({ cat, title: pat, sub: name, desc: name + ' — ' + note, search: [pat, name, note, cat], raw: [pat, '# ' + name, note].join('\n') })),
      row: (r) => K.rowCopy(r.raw, `<td class="mono"><strong>${esc(r.title)}</strong></td><td><span class="badge">${esc(r.cat)}</span></td><td>${esc(r.desc)}</td>`, '正则条目已复制'),
      footnote: '点击任意行可复制语法与说明。在 JavaScript 中创建正则可用字面量 <code>/pattern/flags</code> 或 <code>new RegExp("pattern", "flags")</code>；用户输入的内容要拼进正则前，请先转义 <code>. * + ? ^ $ { } ( ) | [ ] \\</code> 等元字符。',
    });
  };

  /* ---------- DNS 记录与公共 DNS 速查 ---------- */
  BT.dnsref = function (root, ctx) {
    const RAW = [
      ['记录类型', 'A', 'IPv4 地址记录', '把域名指向一个 IPv4 地址，如 203.0.113.10；最基础的解析记录。'],
      ['记录类型', 'AAAA', 'IPv6 地址记录', '把域名指向一个 IPv6 地址，如 2001:db8::10。'],
      ['记录类型', 'CNAME', '规范名称（别名）', '把子域名指向另一个域名；根域名（apex）通常不允许 CNAME，Cloudflare 等支持 CNAME Flattening。'],
      ['记录类型', 'MX', '邮件交换记录', '指定接收邮件的服务器，带优先级（数值越小越优先），如 10 mail.example.com。'],
      ['记录类型', 'TXT', '文本记录', '常用于域名所有权验证、SPF、DMARC、DKIM 公钥等。'],
      ['记录类型', 'NS', '权威名称服务器', '指定该域名的权威 DNS 服务器，如 ns1.example.com。'],
      ['记录类型', 'SOA', '起始授权机构记录', '包含主 NS、管理员邮箱、序列号、刷新/重试/过期/最小 TTL 等参数。'],
      ['记录类型', 'PTR', '反向解析记录', '由 IP 反查域名，常用于邮件服务器身份验证（rDNS）。'],
      ['记录类型', 'SRV', '服务记录', '定义某服务的主机、端口、优先级与权重，格式：优先级 权重 端口 目标。'],
      ['记录类型', 'CAA', '证书颁发机构授权', '限制哪些 CA 可以为该域名签发证书，如 0 issue "letsencrypt.org"。'],
      ['记录类型', 'DS', 'DNSSEC 委派签名', '把子区域的 DNSKEY 摘要放入父区域，建立 DNSSEC 信任链。'],
      ['记录类型', 'DNSKEY', 'DNSSEC 公钥', '发布区域的签名公钥，与 DS 记录配合验证 DNS 响应。'],
      ['记录类型', 'NAPTR', '命名权威指针', '用于服务发现与地址转换，常见于 SIP、ENUM。'],
      ['记录类型', 'ALIAS / ANAME', '别名记录（非标准）', '类似 CNAME 但允许在根域名使用，由部分 DNS 服务商（Cloudflare 称 CNAME Flattening）支持。'],
      ['记录类型', 'SPF（TXT）', '发件服务器授权', '示例：v=spf1 include:_spf.example.com ~all；一个域名只应有一条 SPF 记录。'],
      ['记录类型', 'DMARC（TXT）', '邮件认证策略', '示例：v=DMARC1; p=quarantine; rua=mailto:dmarc@example.com。'],
      ['公共 DNS', '1.1.1.1', 'Cloudflare DNS', 'IPv4：1.1.1.1 / 1.0.0.1；IPv6：2606:4700:4700::1111；DoH：https://cloudflare-dns.com/dns-query。'],
      ['公共 DNS', '8.8.8.8', 'Google Public DNS', 'IPv4：8.8.8.8 / 8.8.4.4；IPv6：2001:4860:4860::8888；DoH：https://dns.google/dns-query。'],
      ['公共 DNS', '9.9.9.9', 'Quad9', 'IPv4：9.9.9.9 / 149.112.112.112；带恶意域名拦截，DoH：https://dns.quad9.net/dns-query。'],
      ['公共 DNS', '208.67.222.222', 'OpenDNS', 'IPv4：208.67.222.222 / 208.67.220.220；DoH：https://doh.opendns.com/dns-query。'],
      ['公共 DNS', '223.5.5.5', '阿里公共 DNS', 'IPv4：223.5.5.5 / 223.6.6.6；国内解析速度快，支持 DoH/DoT。'],
      ['公共 DNS', '119.29.29.29', '腾讯 DNSPod', 'IPv4：119.29.29.29 / 182.254.116.116；国内常用公共 DNS。'],
      ['公共 DNS', '114.114.114.114', '114DNS', 'IPv4：114.114.114.114 / 114.114.115.115；国内老牌公共 DNS。'],
      ['公共 DNS', '180.76.76.76', '百度公共 DNS', 'IPv4：180.76.76.76；IPv6：2400:da00::6666。'],
      ['公共 DNS', 'DoH / DoT', '加密 DNS 协议', 'DoH 走 HTTPS（端口 443），DoT 走 TLS（端口 853）；可防止 DNS 被窃听或篡改。'],
      ['概念', 'TTL', '生存时间（秒）', 'DNS 记录在递归缓存中的保存时间；迁移前提前调低 TTL 可加快生效。'],
      ['概念', '递归解析 vs 权威解析', 'DNS 查询的两种角色', '递归解析器（如 1.1.1.1）替客户端逐级查询；权威服务器只负责回答自己管辖的区域。'],
      ['概念', 'DNS 传播', '记录变更生效过程', '各地递归 DNS 缓存过期时间不同，变更后通常几分钟到 48 小时生效。'],
      ['概念', 'DNS 劫持 / 污染', '解析结果被篡改', '表现为返回错误 IP 或广告页；使用 DoH/DoT 与 DNSSEC 可降低风险。'],
      ['概念', 'CNAME 链', '多跳别名', '解析器会沿 CNAME 链继续查询最终 A/AAAA 记录，链路过长会增加延迟。'],
    ];
    mountRef(root, ctx, {
      prefix: 'dnr',
      searchHint: '按记录类型、DNS 服务或概念搜索',
      placeholder: '例如：CNAME、MX、DoH、TTL、Cloudflare…',
      heads: ['名称', '值 / 分类', '说明（点击行复制）'],
      rows: RAW.map(([cat, title, sub, desc]) => ({ cat, title, sub, desc, search: [title, sub, desc, cat], raw: [title, sub, desc].join(' | ') })),
      row: (r) => K.rowCopy(r.raw, `<td class="mono"><strong>${esc(r.title)}</strong></td><td><span class="badge" style="margin-right:6px">${esc(r.cat)}</span><span class="mono">${esc(r.sub)}</span></td><td>${esc(r.desc)}</td>`, 'DNS 条目已复制'),
      footnote: '点击任意行可复制条目内容。修改 DNS 记录后，可以配合本站的 <a href="/dns">DNS 查询</a> 工具检查各公共 DNS 的解析结果是否一致；配置邮件服务时，SPF、DKIM、DMARC 三项缺一不可。',
    });
  };

  /* ---------- HTML 标签速查 ---------- */
  BT.htmltags = function (root, ctx) {
    const RAW = [
      ['文档结构', '<!DOCTYPE html>', '声明文档类型', '必须是 HTML 文档的第一行，触发标准模式。'],
      ['文档结构', '<html>', '根元素', 'lang 属性声明页面语言，如 lang="zh-CN"。'],
      ['文档结构', '<head>', '文档元数据容器', '包含 title、meta、link、style、script 等。'],
      ['文档结构', '<body>', '文档主体内容', '页面所有可见内容都放在这里。'],
      ['文档结构', '<title>', '页面标题', '显示在浏览器标签页与搜索结果标题中，每个页面应唯一。'],
      ['文档结构', '<meta>', '元信息', 'charset、viewport、description、og:* 等；是空元素，不需要闭合标签。'],
      ['文档结构', '<link>', '外部资源链接', 'rel="stylesheet"、rel="icon"、rel="canonical"、rel="preload" 等。'],
      ['文档结构', '<style>', '内嵌样式表', '适合首屏关键 CSS 或小型页面。'],
      ['文档结构', '<script>', '脚本', 'src、defer、async、type="module"；defer 按顺序在解析后执行。'],
      ['文档结构', '<base>', '基础 URL', '设置相对链接的基准地址，一个文档只应有一个。'],
      ['文档结构', '<noscript>', '禁用脚本时的替代内容', '当浏览器关闭 JavaScript 时显示。'],
      ['语义结构', '<header>', '页头 / 区块头部', '可包含 Logo、导航、标题与搜索框。'],
      ['语义结构', '<nav>', '导航链接区域', '主要导航建议配合 aria-label。'],
      ['语义结构', '<main>', '页面主要内容', '每个页面只应有一个 main，且不能嵌套。'],
      ['语义结构', '<section>', '主题分组', '通常配合标题使用，表示文档中的一个独立章节。'],
      ['语义结构', '<article>', '独立完整的内容', '如博客文章、新闻、卡片，可独立分发或复用。'],
      ['语义结构', '<aside>', '侧边栏 / 补充内容', '与主内容相关但非核心的部分。'],
      ['语义结构', '<footer>', '页脚', '可包含版权、备案、友情链接等。'],
      ['语义结构', '<h1>–<h6>', '六级标题', '按层级顺序使用，一个页面通常只有一个 h1。'],
      ['语义结构', '<address>', '联系信息', '适合放在 article 或 footer 内，表示作者或站点联系方式。'],
      ['语义结构', '<hgroup>', '标题分组', '把主标题与副标题组合为一个整体。'],
      ['语义结构', '<search>', '搜索区域', 'HTML 新元素，用于包裹搜索表单。'],
      ['文本内容', '<p>', '段落', '块级元素，不能嵌套块级元素。'],
      ['文本内容', '<br>', '强制换行', '仅用于分行语义（如诗歌、地址），不要用来控制间距。'],
      ['文本内容', '<hr>', '主题分隔线', '表示段落级主题变化，而非纯装饰。'],
      ['文本内容', '<pre>', '预格式化文本', '保留空格与换行，常与 <code> 搭配展示代码。'],
      ['文本内容', '<blockquote>', '块级引用', 'cite 属性填写来源 URL。'],
      ['文本内容', '<q>', '行内短引用', '浏览器会自动添加引号，可用 cite 标注来源。'],
      ['文本内容', '<code>', '行内代码', '表示计算机代码片段。'],
      ['文本内容', '<kbd>', '键盘输入', '如 <kbd>Ctrl</kbd> + <kbd>C</kbd>。'],
      ['文本内容', '<samp>', '程序输出示例', '如命令输出、日志片段。'],
      ['文本内容', '<var>', '变量符号', '如数学变量或编程变量名。'],
      ['文本内容', '<strong>', '重要内容', '表示语义上的重要性，浏览器默认加粗。'],
      ['文本内容', '<em>', '强调内容', '表示语气强调，浏览器默认斜体。'],
      ['文本内容', '<b>', '加粗（无强调语义）', '仅用于视觉加粗，如产品名、关键词。'],
      ['文本内容', '<i>', '斜体（无强调语义）', '常用于外来词、术语、图标。'],
      ['文本内容', '<u>', '下划线', '用于拼写错误提示等非链接下划线。'],
      ['文本内容', '<s>', '不再准确的内容', '如已过期的原价。'],
      ['文本内容', '<mark>', '高亮标记', '表示与上下文相关的重点，如搜索结果关键词。'],
      ['文本内容', '<small>', '小号说明文字', '免责声明、版权、法务信息。'],
      ['文本内容', '<sub> / <sup>', '下标 / 上标', '如 H<sub>2</sub>O、x<sup>2</sup>。'],
      ['文本内容', '<span>', '行内容器', '无语义的行内元素，用于样式或脚本钩子。'],
      ['文本内容', '<a>', '超链接', 'href 目标地址；外部链接可加 rel="noopener noreferrer"。'],
      ['文本内容', '<abbr>', '缩写', 'title 属性给出全称，如 <abbr title="HyperText Markup Language">HTML</abbr>。'],
      ['文本内容', '<cite>', '作品标题', '书名、文章名、电影名等引用。'],
      ['文本内容', '<time>', '日期时间', 'datetime="2026-12-23" 提供机器可读格式。'],
      ['文本内容', '<data>', '机器可读数据', 'value 属性提供数值，文本内容提供人类可读形式。'],
      ['文本内容', '<dfn>', '术语定义', '包裹正在被定义的术语。'],
      ['文本内容', '<del> / <ins>', '删除 / 插入内容', '可配合 datetime 与 cite 表示修订时间与来源。'],
      ['文本内容', '<wbr>', '可选换行点', '长单词或 URL 需要断行时使用。'],
      ['文本内容', '<bdi> / <bdo>', '双向文本隔离 / 覆盖', '处理阿拉伯语等从右到左文本时使用。'],
      ['文本内容', '<ruby> / <rt> / <rp>', '注音标注', '如日语假名注音、中文拼音。'],
      ['列表', '<ul>', '无序列表', '常配合 li；导航菜单也可用 ul。'],
      ['列表', '<ol>', '有序列表', 'start、reversed、type 属性控制编号。'],
      ['列表', '<li>', '列表项', '只能作为 ul、ol、menu 的直接子元素。'],
      ['列表', '<dl> / <dt> / <dd>', '描述列表 / 术语 / 描述', '适合术语表、FAQ、键值对。'],
      ['媒体', '<img>', '图片', 'src、alt、width、height、loading="lazy"、decoding="async"。'],
      ['媒体', '<picture> / <source>', '响应式图片', '按媒体查询或格式支持选择不同图片源。'],
      ['媒体', '<video>', '视频', 'src、controls、poster、muted、playsinline、preload。'],
      ['媒体', '<audio>', '音频', 'src、controls、preload；无 controls 时用户无法播放。'],
      ['媒体', '<track>', '媒体字幕轨道', '配合 video/audio，kind="subtitles"、srclang、label。'],
      ['媒体', '<canvas>', '位图画布', '用 JavaScript 绘制图形、图表、图片处理。'],
      ['媒体', '<svg>', '矢量图形', '内联 SVG 可使用 CSS 与脚本，适合图标与插画。'],
      ['媒体', '<iframe>', '内嵌文档', '可嵌入外部页面，注意 sandbox、loading、性能与 CSP。'],
      ['媒体', '<embed> / <object>', '嵌入外部资源', '用于 PDF、旧式插件等，现代场景较少使用。'],
      ['媒体', '<map> / <area>', '图像热区', '在图片上定义可点击区域。'],
      ['表单', '<form>', '表单容器', 'action、method、novalidate；提交事件需 preventDefault 才能用 JS 处理。'],
      ['表单', '<input>', '输入控件', 'type 决定外观与校验：text、email、password、number、checkbox、radio、file 等。'],
      ['表单', '<textarea>', '多行文本输入', 'rows 控制高度，禁用 resizable 可通过 CSS resize 控制。'],
      ['表单', '<button>', '按钮', 'type 默认是 submit！非提交按钮务必写 type="button"。'],
      ['表单', '<select> / <option> / <optgroup>', '下拉选择', 'multiple 支持多选；optgroup 用于分组。'],
      ['表单', '<label>', '控件标签', 'for 关联控件 id，或包裹控件；提升可点击区域与无障碍。'],
      ['表单', '<fieldset> / <legend>', '表单分组 / 标题', '相关控件成组，legend 提供组标题。'],
      ['表单', '<datalist>', '输入建议列表', '配合 input 的 list 属性给出自动补全建议。'],
      ['表单', '<output>', '计算结果输出', '表示计算或用户操作的结果。'],
      ['表单', '<progress>', '进度条', 'value 与 max 表示任务进度。'],
      ['表单', '<meter>', '度量条', '表示已知范围内的标量值，如内存使用率。'],
      ['表格', '<table>', '表格', '仅用于二维数据，不要用于页面布局。'],
      ['表格', '<caption>', '表格标题', '放在 table 内第一个位置，屏幕阅读器会朗读。'],
      ['表格', '<thead> / <tbody> / <tfoot>', '表格分区', '表头、表体、表尾分组，方便样式与语义。'],
      ['表格', '<tr>', '表格行', '包含 th 或 td。'],
      ['表格', '<th>', '表头单元格', 'scope="col" 或 scope="row" 提升无障碍体验。'],
      ['表格', '<td>', '数据单元格', 'colspan / rowspan 合并单元格。'],
      ['表格', '<colgroup> / <col>', '列分组', '为整列设置样式宽度等。'],
      ['交互', '<details> / <summary>', '可展开的折叠面板', 'details 上的 open 属性控制初始展开。'],
      ['交互', '<dialog>', '对话框', 'showModal() 打开模态框并支持 Esc 关闭与焦点管理。'],
      ['交互', '<template>', '模板片段', '内容不渲染，供 JavaScript 克隆使用。'],
      ['交互', '<slot>', 'Web Components 插槽', '在自定义元素中占位，供外部内容插入。'],
      ['交互', '<menu>', '命令菜单列表', '语义上表示工具按钮或命令列表。'],
    ];
    mountRef(root, ctx, {
      prefix: 'htg',
      searchHint: '按标签名、中文说明或分类搜索',
      placeholder: '例如：dialog、meta、表格、语义、表单…',
      heads: ['标签', '分类', '说明与常用属性（点击行复制）'],
      rows: RAW.map(([cat, title, sub, desc]) => ({ cat, title, sub, desc, search: [title, sub, desc, cat, title.replace(/[<>]/g, '')], raw: [title, '/* ' + sub + ' */', desc].join(' ') })),
      row: (r) => K.rowCopy(r.raw, `<td class="mono"><strong>${esc(r.title)}</strong></td><td><span class="badge">${esc(r.cat)}</span></td><td><strong>${esc(r.sub)}</strong> — ${esc(r.desc)}</td>`, 'HTML 标签信息已复制'),
      footnote: '点击任意行可复制标签与说明。HTML 的语义化不仅利于 SEO，也决定了屏幕阅读器如何朗读页面；能用原生语义元素（button、details、dialog、dialog、label）时，尽量不要用 div 配合点击事件模拟。',
    });
  };

  /* ---------- CSS 属性速查 ---------- */
  BT.cssprops = function (root, ctx) {
    const RAW = [
      ['布局', 'display', '设置元素显示类型', 'block、inline、inline-block、flex、grid、none、contents、flow-root。'],
      ['布局', 'position', '定位方式', 'static、relative、absolute、fixed、sticky；配合 top/right/bottom/left/inset 使用。'],
      ['布局', 'inset', '同时设置上下左右偏移', 'inset: 0 等价于 top/right/bottom/left 都为 0，配合 position 使用。'],
      ['布局', 'z-index', '层叠顺序', '仅对定位元素或 flex/grid 子项生效，数值越大越靠上。'],
      ['布局', 'float / clear', '浮动与清除浮动', '现代布局优先用 flex/grid；float 现多用于文字环绕图片。'],
      ['布局', 'overflow', '内容溢出处理', 'visible、hidden、auto、scroll、clip；overflow-x / overflow-y 可单独设置。'],
      ['布局', 'overscroll-behavior', '滚动到边界时的行为', 'contain 可阻止滚动链传递（如移动端弹层滚动穿透）。'],
      ['布局', 'flex', '弹性盒子简写', 'flex: 1 1 0% 表示可伸缩；常用的还有 flex: none、flex: auto。'],
      ['布局', 'justify-content', '主轴对齐方式', 'flex-start、center、space-between、space-around、space-evenly。'],
      ['布局', 'align-items', '交叉轴对齐方式', 'stretch、center、flex-start、flex-end、baseline。'],
      ['布局', 'gap', '行与列间距', 'row-gap、column-gap；同时适用于 flex 与 grid 容器。'],
      ['布局', 'grid-template-columns', '定义网格列', 'repeat(auto-fit, minmax(240px, 1fr)) 实现自适应卡片网格。'],
      ['布局', 'grid-template-rows', '定义网格行', '常配合 grid-auto-rows 与 minmax() 控制行高。'],
      ['布局', 'grid-column / grid-row', '指定网格项跨越的行列', '如 grid-column: 1 / -1 横跨整行。'],
      ['布局', 'place-items / place-content', '同时设置对齐属性', 'place-items: center 实现居中布局的快捷方式。'],
      ['盒模型', 'width / height', '内容盒宽高', '配合 box-sizing: border-box 时包含内边距与边框。'],
      ['盒模型', 'min-width / max-width', '最小 / 最大宽度', '响应式常用 max-width: 100%；min(100%, 1200px) 可替代。'],
      ['盒模型', 'margin', '外边距', 'margin: 0 auto 水平居中块级元素；相邻垂直外边距会折叠。'],
      ['盒模型', 'padding', '内边距', '按 上 右 下 左 顺序简写；百分比相对于包含块宽度。'],
      ['盒模型', 'border', '边框', '1px solid #1A1A1A；border-radius 控制圆角，9999px 为胶囊形。'],
      ['盒模型', 'box-sizing', '盒模型计算方式', 'border-box 让 width 包含 padding 与 border，是项目重置的常见做法。'],
      ['盒模型', 'aspect-ratio', '元素的宽高比', 'aspect-ratio: 16 / 9；用于图片、视频与占位卡片。'],
      ['盒模型', 'outline', '轮廓线', '不占布局空间，常用于 :focus-visible；不要随意 outline: none 而丢失焦点提示。'],
      ['盒模型', 'box-shadow', '阴影', '可多值叠加；极简设计建议用 0 0 0 1px 描边替代模糊阴影。'],
      ['排版', 'font-family', '字体族', '提供回退栈，如 "Inter", "PingFang SC", system-ui, sans-serif。'],
      ['排版', 'font-size', '字号', 'rem 响应根字号；clamp(1.25rem, 4vw, 3rem) 实现流体字号。'],
      ['排版', 'font-weight', '字重', '100–900；使用可变字体时可取中间值。'],
      ['排版', 'line-height', '行高', '无单位数值（如 1.5）会按当前字号计算，推荐用于正文。'],
      ['排版', 'letter-spacing', '字距', '大标题常用 -0.02em 到 -0.04em 收紧。'],
      ['排版', 'text-align', '文本对齐', 'left、center、right、justify、start、end。'],
      ['排版', 'text-decoration', '文本装饰线', '常用于链接下划线；text-underline-offset 调整下划线距离。'],
      ['排版', 'text-transform', '大小写转换', 'uppercase、lowercase、capitalize，仅改变显示不改变内容。'],
      ['排版', 'text-overflow', '溢出文本省略', '需配合 overflow: hidden、white-space: nowrap 使用。'],
      ['排版', 'white-space', '空白与换行处理', 'nowrap 不换行、pre-wrap 保留换行、normal 合并空白。'],
      ['排版', 'word-break / overflow-wrap', '断词与长词换行', 'overflow-wrap: anywhere 可避免长 URL 撑破容器。'],
      ['排版', 'writing-mode', '书写方向', 'horizontal-tb、vertical-rl 用于竖排文字。'],
      ['排版', 'color', '文字颜色', '继承属性；确保与背景对比度满足 WCAG。'],
      ['视觉', 'background', '背景简写', '颜色、图片、位置、尺寸、重复方式；无渐变极简风只用纯色。'],
      ['视觉', 'background-size / background-position', '背景图尺寸与位置', 'cover 铺满裁切、contain 完整显示；position: center。'],
      ['视觉', 'background-clip: text', '文字裁剪背景', '配合 transparent 文字颜色实现渐变或图片文字。'],
      ['视觉', 'opacity', '整体透明度', '0–1；会影响元素内所有内容，仅背景透明请用 rgba 或 color-mix()。'],
      ['视觉', 'filter', '滤镜效果', 'blur()、brightness()、drop-shadow()、grayscale() 等；注意性能。'],
      ['视觉', 'backdrop-filter', '背景滤镜', '毛玻璃效果：backdrop-filter: blur(12px)，需注意兼容性与可读性。'],
      ['视觉', 'mix-blend-mode', '混合模式', 'multiply、screen、overlay 等，让元素与背景产生混合。'],
      ['视觉', 'clip-path', '裁剪路径', 'circle()、polygon()、inset() 裁剪元素可见区域。'],
      ['视觉', 'mask', '遮罩', '用图片或渐变作为遮罩控制可见区域。'],
      ['视觉', 'object-fit / object-position', '替换元素内容适应方式', 'img/video 使用 cover、contain、fill；配合宽高与圆角。'],
      ['视觉', 'accent-color', '表单控件强调色', '一键修改 checkbox、radio、range、progress 的强调色。'],
      ['视觉', 'cursor', '鼠标指针样式', 'pointer、grab、not-allowed、crosshair。'],
      ['动画', 'transition', '过渡动画', 'transition: transform .2s ease, opacity .2s ease；不要对 width/height 频繁动画。'],
      ['动画', 'transform', '变换', 'translate()、scale()、rotate()、skew()；GPU 加速性能较好。'],
      ['动画', 'transform-origin', '变换原点', '默认 50% 50%，旋转、缩放围绕该点进行。'],
      ['动画', 'animation / @keyframes', '关键帧动画', 'animation: spin 2s linear infinite；配合 prefers-reduced-motion 降级。'],
      ['动画', 'will-change', '提前告知浏览器优化属性', '只对真正会动画的属性短时使用，滥用会消耗内存。'],
      ['动画', 'scroll-behavior', '滚动行为', 'smooth 让锚点跳转平滑滚动；尊重减少动态效果的偏好。'],
      ['动画', 'scroll-snap-type', '滚动吸附', 'x/y mandatory 或 proximity；配合 scroll-snap-align 使用。'],
      ['响应式', '@media', '媒体查询', '@media (max-width: 680px) { … }；移动优先可用 min-width 递增断点。'],
      ['响应式', '@container', '容器查询', '根据父容器宽度设置样式，需先声明 container-type: inline-size。'],
      ['响应式', 'clamp() / min() / max()', '数学函数', 'clamp(1rem, 2.5vw + 0.5rem, 2.5rem) 做流体字号与间距。'],
      ['响应式', 'calc()', '计算表达式', '注意加减号两侧需要空格：calc(100% - 24px)。'],
      ['响应式', ':has()', '父级选择器', '如 .card:has(img) 选择包含图片的卡片（现代浏览器支持）。'],
      ['响应式', ':is() / :where()', '选择器列表简写', ':where() 优先级为 0，适合写基础重置样式。'],
      ['响应式', 'prefers-color-scheme', '深浅色偏好', '媒体查询检测系统主题，实现自动深色模式。'],
      ['响应式', 'prefers-reduced-motion', '减少动态效果偏好', '对眩晕敏感用户关闭或减弱动画。'],
      ['变量与函数', '--custom-prop', 'CSS 自定义属性（变量）', '以 -- 开头，可在任意元素定义并通过 var(--name) 使用。'],
      ['变量与函数', 'var(--x, fallback)', '读取变量并提供回退值', '变量未定义时使用回退值，如 var(--gap, 16px)。'],
      ['变量与函数', '@property', '注册类型化自定义属性', '声明 syntax、inherits、initial-value，可实现变量平滑动画。'],
      ['变量与函数', 'env()', '读取环境变量', 'env(safe-area-inset-bottom) 适配刘海屏安全区域。'],
      ['变量与函数', 'attr()', '读取 HTML 属性值', '实验性增强可把属性值用于 content 或尺寸；经典用法是 content: attr(data-label)。'],
    ];
    mountRef(root, ctx, {
      prefix: 'csp',
      searchHint: '按属性名、中文用途或分类搜索',
      placeholder: '例如：flex、grid、clamp、background、动画…',
      heads: ['属性 / 语法', '分类', '用途与常用值（点击行复制）'],
      rows: RAW.map(([cat, title, sub, desc]) => ({ cat, title, sub, desc, search: [title, sub, desc, cat], raw: [title, '/* ' + sub + ' */', desc].join(' ') })),
      row: (r) => K.rowCopy(r.raw, `<td class="mono"><strong>${esc(r.title)}</strong></td><td><span class="badge">${esc(r.cat)}</span></td><td><strong>${esc(r.sub)}</strong> — ${esc(r.desc)}</td>`, 'CSS 属性信息已复制'),
      footnote: '点击任意行可复制属性与说明。属性兼容性可在 Can I Use 查询；生产项目建议配合 autoprefixer 或 Lightning CSS 处理前缀，并为 :focus-visible、prefers-reduced-motion 等无障碍细节做好兜底。',
    });
  };

  /* ---------- 国家 / 地区代码速查 ---------- */
  BT.country = function (root, ctx) {
    const RAW = [
      ['亚洲', 'CN', 'CHN', '156', '中国', 'China', '+86', 'CNY'],
      ['亚洲', 'HK', 'HKG', '344', '中国香港', 'Hong Kong', '+852', 'HKD'],
      ['亚洲', 'MO', 'MAC', '446', '中国澳门', 'Macao', '+853', 'MOP'],
      ['亚洲', 'TW', 'TWN', '158', '中国台湾', 'Taiwan', '+886', 'TWD'],
      ['亚洲', 'JP', 'JPN', '392', '日本', 'Japan', '+81', 'JPY'],
      ['亚洲', 'KR', 'KOR', '410', '韩国', 'South Korea', '+82', 'KRW'],
      ['亚洲', 'KP', 'PRK', '408', '朝鲜', 'North Korea', '+850', 'KPW'],
      ['亚洲', 'MN', 'MNG', '496', '蒙古', 'Mongolia', '+976', 'MNT'],
      ['亚洲', 'SG', 'SGP', '702', '新加坡', 'Singapore', '+65', 'SGD'],
      ['亚洲', 'MY', 'MYS', '458', '马来西亚', 'Malaysia', '+60', 'MYR'],
      ['亚洲', 'TH', 'THA', '764', '泰国', 'Thailand', '+66', 'THB'],
      ['亚洲', 'VN', 'VNM', '704', '越南', 'Vietnam', '+84', 'VND'],
      ['亚洲', 'PH', 'PHL', '608', '菲律宾', 'Philippines', '+63', 'PHP'],
      ['亚洲', 'ID', 'IDN', '360', '印度尼西亚', 'Indonesia', '+62', 'IDR'],
      ['亚洲', 'IN', 'IND', '356', '印度', 'India', '+91', 'INR'],
      ['亚洲', 'PK', 'PAK', '586', '巴基斯坦', 'Pakistan', '+92', 'PKR'],
      ['亚洲', 'BD', 'BGD', '050', '孟加拉国', 'Bangladesh', '+880', 'BDT'],
      ['亚洲', 'LK', 'LKA', '144', '斯里兰卡', 'Sri Lanka', '+94', 'LKR'],
      ['亚洲', 'NP', 'NPL', '524', '尼泊尔', 'Nepal', '+977', 'NPR'],
      ['亚洲', 'MM', 'MMR', '104', '缅甸', 'Myanmar', '+95', 'MMK'],
      ['亚洲', 'KH', 'KHM', '116', '柬埔寨', 'Cambodia', '+855', 'KHR'],
      ['亚洲', 'LA', 'LAO', '418', '老挝', 'Laos', '+856', 'LAK'],
      ['亚洲', 'BN', 'BRN', '096', '文莱', 'Brunei', '+673', 'BND'],
      ['亚洲', 'AE', 'ARE', '784', '阿联酋', 'United Arab Emirates', '+971', 'AED'],
      ['亚洲', 'SA', 'SAU', '682', '沙特阿拉伯', 'Saudi Arabia', '+966', 'SAR'],
      ['亚洲', 'QA', 'QAT', '634', '卡塔尔', 'Qatar', '+974', 'QAR'],
      ['亚洲', 'KW', 'KWT', '414', '科威特', 'Kuwait', '+965', 'KWD'],
      ['亚洲', 'BH', 'BHR', '048', '巴林', 'Bahrain', '+973', 'BHD'],
      ['亚洲', 'OM', 'OMN', '512', '阿曼', 'Oman', '+968', 'OMR'],
      ['亚洲', 'IL', 'ISR', '376', '以色列', 'Israel', '+972', 'ILS'],
      ['亚洲', 'TR', 'TUR', '792', '土耳其', 'Türkiye', '+90', 'TRY'],
      ['亚洲', 'IR', 'IRN', '364', '伊朗', 'Iran', '+98', 'IRR'],
      ['亚洲', 'IQ', 'IRQ', '368', '伊拉克', 'Iraq', '+964', 'IQD'],
      ['亚洲', 'GE', 'GEO', '268', '格鲁吉亚', 'Georgia', '+995', 'GEL'],
      ['亚洲', 'AM', 'ARM', '051', '亚美尼亚', 'Armenia', '+374', 'AMD'],
      ['亚洲', 'AZ', 'AZE', '031', '阿塞拜疆', 'Azerbaijan', '+994', 'AZN'],
      ['亚洲', 'KZ', 'KAZ', '398', '哈萨克斯坦', 'Kazakhstan', '+7', 'KZT'],
      ['亚洲', 'UZ', 'UZB', '860', '乌兹别克斯坦', 'Uzbekistan', '+998', 'UZS'],
      ['欧洲', 'GB', 'GBR', '826', '英国', 'United Kingdom', '+44', 'GBP'],
      ['欧洲', 'IE', 'IRL', '372', '爱尔兰', 'Ireland', '+353', 'EUR'],
      ['欧洲', 'FR', 'FRA', '250', '法国', 'France', '+33', 'EUR'],
      ['欧洲', 'DE', 'DEU', '276', '德国', 'Germany', '+49', 'EUR'],
      ['欧洲', 'IT', 'ITA', '380', '意大利', 'Italy', '+39', 'EUR'],
      ['欧洲', 'ES', 'ESP', '724', '西班牙', 'Spain', '+34', 'EUR'],
      ['欧洲', 'PT', 'PRT', '620', '葡萄牙', 'Portugal', '+351', 'EUR'],
      ['欧洲', 'NL', 'NLD', '528', '荷兰', 'Netherlands', '+31', 'EUR'],
      ['欧洲', 'BE', 'BEL', '056', '比利时', 'Belgium', '+32', 'EUR'],
      ['欧洲', 'LU', 'LUX', '442', '卢森堡', 'Luxembourg', '+352', 'EUR'],
      ['欧洲', 'CH', 'CHE', '756', '瑞士', 'Switzerland', '+41', 'CHF'],
      ['欧洲', 'AT', 'AUT', '040', '奥地利', 'Austria', '+43', 'EUR'],
      ['欧洲', 'SE', 'SWE', '752', '瑞典', 'Sweden', '+46', 'SEK'],
      ['欧洲', 'NO', 'NOR', '578', '挪威', 'Norway', '+47', 'NOK'],
      ['欧洲', 'DK', 'DNK', '208', '丹麦', 'Denmark', '+45', 'DKK'],
      ['欧洲', 'FI', 'FIN', '246', '芬兰', 'Finland', '+358', 'EUR'],
      ['欧洲', 'IS', 'ISL', '352', '冰岛', 'Iceland', '+354', 'ISK'],
      ['欧洲', 'PL', 'POL', '616', '波兰', 'Poland', '+48', 'PLN'],
      ['欧洲', 'CZ', 'CZE', '203', '捷克', 'Czechia', '+420', 'CZK'],
      ['欧洲', 'SK', 'SVK', '703', '斯洛伐克', 'Slovakia', '+421', 'EUR'],
      ['欧洲', 'HU', 'HUN', '348', '匈牙利', 'Hungary', '+36', 'HUF'],
      ['欧洲', 'RO', 'ROU', '642', '罗马尼亚', 'Romania', '+40', 'RON'],
      ['欧洲', 'BG', 'BGR', '100', '保加利亚', 'Bulgaria', '+359', 'BGN'],
      ['欧洲', 'GR', 'GRC', '300', '希腊', 'Greece', '+30', 'EUR'],
      ['欧洲', 'HR', 'HRV', '191', '克罗地亚', 'Croatia', '+385', 'EUR'],
      ['欧洲', 'RS', 'SRB', '688', '塞尔维亚', 'Serbia', '+381', 'RSD'],
      ['欧洲', 'SI', 'SVN', '705', '斯洛文尼亚', 'Slovenia', '+386', 'EUR'],
      ['欧洲', 'UA', 'UKR', '804', '乌克兰', 'Ukraine', '+380', 'UAH'],
      ['欧洲', 'BY', 'BLR', '112', '白俄罗斯', 'Belarus', '+375', 'BYN'],
      ['欧洲', 'RU', 'RUS', '643', '俄罗斯', 'Russia', '+7', 'RUB'],
      ['欧洲', 'EE', 'EST', '233', '爱沙尼亚', 'Estonia', '+372', 'EUR'],
      ['欧洲', 'LV', 'LVA', '428', '拉脱维亚', 'Latvia', '+371', 'EUR'],
      ['欧洲', 'LT', 'LTU', '440', '立陶宛', 'Lithuania', '+370', 'EUR'],
      ['欧洲', 'MT', 'MLT', '470', '马耳他', 'Malta', '+356', 'EUR'],
      ['欧洲', 'CY', 'CYP', '196', '塞浦路斯', 'Cyprus', '+357', 'EUR'],
      ['欧洲', 'MC', 'MCO', '492', '摩纳哥', 'Monaco', '+377', 'EUR'],
      ['欧洲', 'LI', 'LIE', '438', '列支敦士登', 'Liechtenstein', '+423', 'CHF'],
      ['欧洲', 'AD', 'AND', '020', '安道尔', 'Andorra', '+376', 'EUR'],
      ['欧洲', 'SM', 'SMR', '674', '圣马力诺', 'San Marino', '+378', 'EUR'],
      ['欧洲', 'VA', 'VAT', '336', '梵蒂冈', 'Vatican City', '+379', 'EUR'],
      ['北美洲', 'US', 'USA', '840', '美国', 'United States', '+1', 'USD'],
      ['北美洲', 'CA', 'CAN', '124', '加拿大', 'Canada', '+1', 'CAD'],
      ['北美洲', 'MX', 'MEX', '484', '墨西哥', 'Mexico', '+52', 'MXN'],
      ['北美洲', 'GT', 'GTM', '320', '危地马拉', 'Guatemala', '+502', 'GTQ'],
      ['北美洲', 'CR', 'CRI', '188', '哥斯达黎加', 'Costa Rica', '+506', 'CRC'],
      ['北美洲', 'PA', 'PAN', '591', '巴拿马', 'Panama', '+507', 'PAB'],
      ['北美洲', 'CU', 'CUB', '192', '古巴', 'Cuba', '+53', 'CUP'],
      ['北美洲', 'DO', 'DOM', '214', '多米尼加', 'Dominican Republic', '+1', 'DOP'],
      ['北美洲', 'JM', 'JAM', '388', '牙买加', 'Jamaica', '+1', 'JMD'],
      ['北美洲', 'HT', 'HTI', '332', '海地', 'Haiti', '+509', 'HTG'],
      ['北美洲', 'BS', 'BHS', '044', '巴哈马', 'Bahamas', '+1', 'BSD'],
      ['北美洲', 'TT', 'TTO', '780', '特立尼达和多巴哥', 'Trinidad and Tobago', '+1', 'TTD'],
      ['北美洲', 'BB', 'BRB', '052', '巴巴多斯', 'Barbados', '+1', 'BBD'],
      ['北美洲', 'BZ', 'BLZ', '084', '伯利兹', 'Belize', '+501', 'BZD'],
      ['北美洲', 'SV', 'SLV', '222', '萨尔瓦多', 'El Salvador', '+503', 'USD'],
      ['北美洲', 'HN', 'HND', '340', '洪都拉斯', 'Honduras', '+504', 'HNL'],
      ['北美洲', 'NI', 'NIC', '558', '尼加拉瓜', 'Nicaragua', '+505', 'NIO'],
      ['北美洲', 'PR', 'PRI', '630', '波多黎各', 'Puerto Rico', '+1', 'USD'],
      ['北美洲', 'GL', 'GRL', '304', '格陵兰', 'Greenland', '+299', 'DKK'],
      ['南美洲', 'BR', 'BRA', '076', '巴西', 'Brazil', '+55', 'BRL'],
      ['南美洲', 'AR', 'ARG', '032', '阿根廷', 'Argentina', '+54', 'ARS'],
      ['南美洲', 'CL', 'CHL', '152', '智利', 'Chile', '+56', 'CLP'],
      ['南美洲', 'CO', 'COL', '170', '哥伦比亚', 'Colombia', '+57', 'COP'],
      ['南美洲', 'PE', 'PER', '604', '秘鲁', 'Peru', '+51', 'PEN'],
      ['南美洲', 'VE', 'VEN', '862', '委内瑞拉', 'Venezuela', '+58', 'VES'],
      ['南美洲', 'EC', 'ECU', '218', '厄瓜多尔', 'Ecuador', '+593', 'USD'],
      ['南美洲', 'BO', 'BOL', '068', '玻利维亚', 'Bolivia', '+591', 'BOB'],
      ['南美洲', 'PY', 'PRY', '600', '巴拉圭', 'Paraguay', '+595', 'PYG'],
      ['南美洲', 'UY', 'URY', '858', '乌拉圭', 'Uruguay', '+598', 'UYU'],
      ['南美洲', 'GY', 'GUY', '328', '圭亚那', 'Guyana', '+592', 'GYD'],
      ['南美洲', 'SR', 'SUR', '740', '苏里南', 'Suriname', '+597', 'SRD'],
      ['南美洲', 'GF', 'GUF', '254', '法属圭亚那', 'French Guiana', '+594', 'EUR'],
      ['非洲', 'EG', 'EGY', '818', '埃及', 'Egypt', '+20', 'EGP'],
      ['非洲', 'ZA', 'ZAF', '710', '南非', 'South Africa', '+27', 'ZAR'],
      ['非洲', 'NG', 'NGA', '566', '尼日利亚', 'Nigeria', '+234', 'NGN'],
      ['非洲', 'KE', 'KEN', '404', '肯尼亚', 'Kenya', '+254', 'KES'],
      ['非洲', 'MA', 'MAR', '504', '摩洛哥', 'Morocco', '+212', 'MAD'],
      ['非洲', 'DZ', 'DZA', '012', '阿尔及利亚', 'Algeria', '+213', 'DZD'],
      ['非洲', 'TN', 'TUN', '788', '突尼斯', 'Tunisia', '+216', 'TND'],
      ['非洲', 'LY', 'LBY', '434', '利比亚', 'Libya', '+218', 'LYD'],
      ['非洲', 'ET', 'ETH', '231', '埃塞俄比亚', 'Ethiopia', '+251', 'ETB'],
      ['非洲', 'GH', 'GHA', '288', '加纳', 'Ghana', '+233', 'GHS'],
      ['非洲', 'TZ', 'TZA', '834', '坦桑尼亚', 'Tanzania', '+255', 'TZS'],
      ['非洲', 'UG', 'UGA', '800', '乌干达', 'Uganda', '+256', 'UGX'],
      ['非洲', 'RW', 'RWA', '646', '卢旺达', 'Rwanda', '+250', 'RWF'],
      ['非洲', 'SN', 'SEN', '686', '塞内加尔', 'Senegal', '+221', 'XOF'],
      ['非洲', 'CI', 'CIV', '384', '科特迪瓦', "Côte d'Ivoire", '+225', 'XOF'],
      ['非洲', 'CM', 'CMR', '120', '喀麦隆', 'Cameroon', '+237', 'XAF'],
      ['非洲', 'AO', 'AGO', '024', '安哥拉', 'Angola', '+244', 'AOA'],
      ['非洲', 'ZM', 'ZMB', '894', '赞比亚', 'Zambia', '+260', 'ZMW'],
      ['非洲', 'ZW', 'ZWE', '716', '津巴布韦', 'Zimbabwe', '+263', 'ZWL'],
      ['非洲', 'MZ', 'MOZ', '508', '莫桑比克', 'Mozambique', '+258', 'MZN'],
      ['非洲', 'BW', 'BWA', '072', '博茨瓦纳', 'Botswana', '+267', 'BWP'],
      ['非洲', 'NA', 'NAM', '516', '纳米比亚', 'Namibia', '+264', 'NAD'],
      ['非洲', 'MU', 'MUS', '480', '毛里求斯', 'Mauritius', '+230', 'MUR'],
      ['非洲', 'MG', 'MDG', '450', '马达加斯加', 'Madagascar', '+261', 'MGA'],
      ['非洲', 'SD', 'SDN', '729', '苏丹', 'Sudan', '+249', 'SDG'],
      ['非洲', 'CD', 'COD', '180', '刚果（金）', 'DR Congo', '+243', 'CDF'],
      ['非洲', 'CG', 'COG', '178', '刚果（布）', 'Congo', '+242', 'XAF'],
      ['非洲', 'GA', 'GAB', '266', '加蓬', 'Gabon', '+241', 'XAF'],
      ['非洲', 'ML', 'MLI', '466', '马里', 'Mali', '+223', 'XOF'],
      ['非洲', 'NE', 'NER', '562', '尼日尔', 'Niger', '+227', 'XOF'],
      ['非洲', 'TD', 'TCD', '148', '乍得', 'Chad', '+235', 'XAF'],
      ['非洲', 'SO', 'SOM', '706', '索马里', 'Somalia', '+252', 'SOS'],
      ['大洋洲', 'AU', 'AUS', '036', '澳大利亚', 'Australia', '+61', 'AUD'],
      ['大洋洲', 'NZ', 'NZL', '554', '新西兰', 'New Zealand', '+64', 'NZD'],
      ['大洋洲', 'FJ', 'FJI', '242', '斐济', 'Fiji', '+679', 'FJD'],
      ['大洋洲', 'PG', 'PNG', '598', '巴布亚新几内亚', 'Papua New Guinea', '+675', 'PGK'],
      ['大洋洲', 'SB', 'SLB', '090', '所罗门群岛', 'Solomon Islands', '+677', 'SBD'],
      ['大洋洲', 'VU', 'VUT', '548', '瓦努阿图', 'Vanuatu', '+678', 'VUV'],
      ['大洋洲', 'WS', 'WSM', '882', '萨摩亚', 'Samoa', '+685', 'WST'],
      ['大洋洲', 'TO', 'TON', '776', '汤加', 'Tonga', '+676', 'TOP'],
      ['大洋洲', 'KI', 'KIR', '296', '基里巴斯', 'Kiribati', '+686', 'AUD'],
      ['大洋洲', 'NC', 'NCL', '540', '新喀里多尼亚', 'New Caledonia', '+687', 'XPF'],
      ['大洋洲', 'PF', 'PYF', '258', '法属波利尼西亚', 'French Polynesia', '+689', 'XPF'],
      ['大洋洲', 'GU', 'GUM', '316', '关岛', 'Guam', '+1', 'USD'],
      ['大洋洲', 'FM', 'FSM', '583', '密克罗尼西亚', 'Micronesia', '+691', 'USD'],
      ['大洋洲', 'MH', 'MHL', '584', '马绍尔群岛', 'Marshall Islands', '+692', 'USD'],
      ['大洋洲', 'PW', 'PLW', '585', '帕劳', 'Palau', '+680', 'USD'],
    ];
    mountRef(root, ctx, {
      prefix: 'cty',
      searchHint: '按中文名、英文名、两位 / 三位代码或电话区号搜索',
      placeholder: '例如：CN、日本、United States、+86、EUR…',
      heads: ['代码（2 位）', '代码（3 位）', '数字码', '中文名', '英文名', '电话区号', '常用货币'],
      rows: RAW.map(([cat, a2, a3, num, cn, en, dial, cur]) => ({ cat, title: a2, sub: a3, num, cn, en, dial, cur, desc: cn + ' · ' + en + ' · ' + dial + ' · ' + cur, search: [a2, a3, num, cn, en, dial, cur, cat], raw: [a2, a3, num, cn, en, dial, cur].join('\t') })),
      row: (r) => K.rowCopy(r.raw, `<td class="mono"><strong>${esc(r.title)}</strong></td><td class="mono">${esc(r.sub)}</td><td class="mono">${esc(r.num)}</td><td>${esc(r.cn)}</td><td>${esc(r.en)}</td><td class="mono">${esc(r.dial)}</td><td class="mono">${esc(r.cur)}</td>`, '国家 / 地区信息已复制'),
      footnote: '点击任意行可复制整行（制表符分隔，可直接粘贴到表格）。两位代码为 ISO 3166-1 alpha-2，常用于顶级域名、国旗 Emoji 与地区下拉框；三位代码为 alpha-3；数字码为 ISO 3166-1 numeric；电话区号与货币为常用参考值，具体以当地最新规定为准。',
    });
  };
})();
/* ==========================================================================
   cfi.ccwu.cc — v2.1 Ref Box additions (httphead, csscolor, tld, unixcmd)
   ========================================================================== */
(function () {
  'use strict';
  const BT = (window.BoxTools = window.BoxTools || {});
  const K = window.BoxKit;
  const esc = K.esc;

  function mountRef(root, ctx, cfg) {
    K.reference(root, ctx, cfg);
    K.bindCopy(root, ctx);
  }

  /* ---------- HTTP header reference ---------- */
  BT.httphead = function (root, ctx) {
    const RAW = [
      ['请求头', 'Host', '指定请求的目标域名与端口', 'Host: cfi.ccwu.cc'],
      ['请求头', 'User-Agent', '标识发起请求的客户端软件', 'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)'],
      ['请求头', 'Accept', '声明客户端能处理的响应媒体类型', 'Accept: text/html,application/xhtml+xml,*/*;q=0.8'],
      ['请求头', 'Accept-Language', '声明偏好的自然语言与权重', 'Accept-Language: zh-CN,zh;q=0.9,en;q=0.8'],
      ['请求头', 'Accept-Encoding', '声明支持的压缩算法', 'Accept-Encoding: gzip, deflate, br'],
      ['请求头', 'Referer', '当前请求的来源页面地址', 'Referer: https://cfi.ccwu.cc/'],
      ['请求头', 'Origin', '跨域请求或 POST 的来源（协议+主机+端口）', 'Origin: https://cfi.ccwu.cc'],
      ['请求头', 'Cookie', '浏览器自动携带的 Cookie 键值对', 'Cookie: session=abc123; theme=light'],
      ['请求头', 'Authorization', '携带认证凭据，如 Bearer Token 或 Basic 认证', 'Authorization: Bearer <token>'],
      ['请求头', 'Content-Type', '请求体的媒体类型与字符集', 'Content-Type: application/json; charset=utf-8'],
      ['请求头', 'Content-Length', '请求体的字节长度', 'Content-Length: 128'],
      ['请求头', 'Content-Disposition', '声明表单文件名或附件下载行为', 'Content-Disposition: form-data; name="file"; filename="a.txt"'],
      ['请求头', 'Connection', '控制当前连接是否保持长连接', 'Connection: keep-alive'],
      ['请求头', 'Cache-Control', '请求或响应缓存指令', 'Cache-Control: no-cache'],
      ['请求头', 'Pragma', 'HTTP/1.0 遗留的禁用缓存字段', 'Pragma: no-cache'],
      ['请求头', 'If-None-Match', '条件请求：只有 ETag 变化时才返回内容', 'If-None-Match: "abc123"'],
      ['请求头', 'If-Modified-Since', '条件请求：资源在指定时间后修改才返回', 'If-Modified-Since: Wed, 21 Oct 2025 07:28:00 GMT'],
      ['请求头', 'Range', '请求资源的某个字节区间（断点续传、视频拖动）', 'Range: bytes=0-1023'],
      ['请求头', 'X-Requested-With', '传统 AJAX 标识头', 'X-Requested-With: XMLHttpRequest'],
      ['请求头', 'X-Forwarded-For', '反向代理追加的客户端 IP 链', 'X-Forwarded-For: 203.0.113.10, 10.0.0.2'],
      ['请求头', 'X-Forwarded-Proto', '反向代理告知原始请求使用的协议', 'X-Forwarded-Proto: https'],
      ['请求头', 'X-Real-IP', 'Nginx 等代理传递的真实客户端 IP', 'X-Real-IP: 203.0.113.10'],
      ['请求头', 'Forwarded', '标准化代理信息头（替代 X-Forwarded-*）', 'Forwarded: for=203.0.113.10;proto=https'],
      ['请求头', 'DNT', 'Do Not Track 隐私偏好（已较少使用）', 'DNT: 1'],
      ['请求头', 'Upgrade-Insecure-Requests', '表示客户端希望将 HTTP 资源升级为 HTTPS', 'Upgrade-Insecure-Requests: 1'],
      ['请求头', 'Sec-Fetch-Site', 'Fetch Metadata：请求发起方与目标的关系', 'Sec-Fetch-Site: same-origin'],
      ['请求头', 'Sec-Fetch-Mode', 'Fetch Metadata：请求模式（cors/navigate 等）', 'Sec-Fetch-Mode: navigate'],
      ['请求头', 'Sec-Fetch-Dest', 'Fetch Metadata：请求的目标类型', 'Sec-Fetch-Dest: document'],
      ['请求头', 'Sec-CH-UA', 'Client Hints：浏览器品牌与版本（需服务端请求）', 'Sec-CH-UA: "Chromium";v="124"'],
      ['请求头', 'Upgrade', '请求协议升级（如 WebSocket）', 'Upgrade: websocket'],
      ['响应头', 'Content-Type', '响应体的媒体类型与字符集', 'Content-Type: text/html; charset=utf-8'],
      ['响应头', 'Content-Length', '响应体的字节长度', 'Content-Length: 42056'],
      ['响应头', 'Content-Encoding', '响应体使用的压缩编码', 'Content-Encoding: br'],
      ['响应头', 'Content-Disposition', '让浏览器以附件形式下载并指定文件名', 'Content-Disposition: attachment; filename="report.pdf"'],
      ['响应头', 'Content-Range', '部分响应（206）时标明返回的字节区间', 'Content-Range: bytes 0-1023/50000'],
      ['响应头', 'Cache-Control', 'CDN 与浏览器的缓存策略', 'Cache-Control: public, max-age=86400'],
      ['响应头', 'ETag', '资源版本标识，用于条件请求与缓存校验', 'ETag: "a1b2c3d4"'],
      ['响应头', 'Last-Modified', '资源最后修改时间', 'Last-Modified: Tue, 23 Dec 2026 08:00:00 GMT'],
      ['响应头', 'Expires', 'HTTP/1.0 风格的绝对过期时间', 'Expires: Thu, 01 Jan 2027 00:00:00 GMT'],
      ['响应头', 'Location', '重定向目标地址或新创建资源的地址', 'Location: https://cfi.ccwu.cc/ip'],
      ['响应头', 'Set-Cookie', '向浏览器写入 Cookie', 'Set-Cookie: session=abc; Path=/; HttpOnly; Secure; SameSite=Lax'],
      ['响应头', 'Vary', '告诉缓存该响应随哪些请求头变化', 'Vary: Accept-Encoding'],
      ['响应头', 'Access-Control-Allow-Origin', 'CORS：允许访问该资源的来源', 'Access-Control-Allow-Origin: *'],
      ['响应头', 'Access-Control-Allow-Methods', 'CORS：预检请求允许的方法', 'Access-Control-Allow-Methods: GET, POST, OPTIONS'],
      ['响应头', 'Access-Control-Allow-Headers', 'CORS：预检请求允许的自定义请求头', 'Access-Control-Allow-Headers: Content-Type, Authorization'],
      ['响应头', 'Access-Control-Allow-Credentials', 'CORS：是否允许携带 Cookie 等凭据', 'Access-Control-Allow-Credentials: true'],
      ['响应头', 'Access-Control-Max-Age', 'CORS 预检结果的缓存时间（秒）', 'Access-Control-Max-Age: 86400'],
      ['响应头', 'Strict-Transport-Security', 'HSTS：强制浏览器后续只用 HTTPS 访问', 'Strict-Transport-Security: max-age=31536000; includeSubDomains'],
      ['响应头', 'Content-Security-Policy', 'CSP：限制页面可加载的资源来源，防 XSS', "Content-Security-Policy: default-src 'self'; script-src 'self'"],
      ['响应头', 'X-Frame-Options', '防止页面被其他站点用 iframe 嵌套', 'X-Frame-Options: DENY'],
      ['响应头', 'X-Content-Type-Options', '禁止浏览器对响应做 MIME 类型嗅探', 'X-Content-Type-Options: nosniff'],
      ['响应头', 'Referrer-Policy', '控制跨站请求时携带多少 Referer 信息', 'Referrer-Policy: strict-origin-when-cross-origin'],
      ['响应头', 'Permissions-Policy', '限制摄像头、麦克风、定位等浏览器特性', 'Permissions-Policy: camera=(), microphone=(), geolocation=()'],
      ['响应头', 'Cross-Origin-Opener-Policy', 'COOP：隔离浏览上下文，防跨窗口攻击', 'Cross-Origin-Opener-Policy: same-origin'],
      ['响应头', 'Cross-Origin-Embedder-Policy', 'COEP：要求嵌入的资源显式授权', 'Cross-Origin-Embedder-Policy: require-corp'],
      ['响应头', 'Cross-Origin-Resource-Policy', 'CORP：限制其他站点读取本资源', 'Cross-Origin-Resource-Policy: same-origin'],
      ['响应头', 'Server', '服务器软件名称与版本（生产环境可精简）', 'Server: cloudflare'],
      ['响应头', 'Date', '响应生成的 HTTP 日期时间', 'Date: Wed, 23 Dec 2026 08:00:00 GMT'],
      ['响应头', 'Age', '资源在 CDN / 代理缓存中已存放的秒数', 'Age: 120'],
      ['响应头', 'Transfer-Encoding', '传输层编码方式，如分块传输', 'Transfer-Encoding: chunked'],
      ['响应头', 'WWW-Authenticate', '401 响应中声明需要哪种认证方式', 'WWW-Authenticate: Bearer realm="api"'],
      ['响应头', 'Alt-Svc', '声明服务器的替代服务（如 HTTP/3）', 'Alt-Svc: h3=":443"; ma=86400'],
      ['响应头', 'Retry-After', '429/503 响应中建议客户端等待的秒数或时间', 'Retry-After: 60'],
      ['响应头', 'Server-Timing', '向开发者工具暴露服务端各阶段耗时', 'Server-Timing: db;dur=12, cache;dur=2'],
      ['响应头', 'Timing-Allow-Origin', '允许指定来源读取 Resource Timing 细粒度数据', 'Timing-Allow-Origin: https://cfi.ccwu.cc'],
      ['响应头', 'X-XSS-Protection', '旧版浏览器的 XSS 过滤器开关（已废弃）', 'X-XSS-Protection: 0'],
    ];
    const rows = RAW.map(([cat, name, desc, sample]) => ({ cat, title: name, sub: cat, desc, sample, search: [name, cat, desc, sample], raw: `${name}: ${sample.replace(/^[^:]+:\s*/, '')} — ${desc}` }));
    mountRef(root, ctx, {
      prefix: 'hhd',
      searchHint: '按字段名、分类或中文说明搜索',
      placeholder: '例如：CORS、HSTS、Cookie、缓存、CSP…',
      heads: ['Header 字段', '类型', '说明与示例（点击行复制）'],
      rows,
      row: (r) => K.rowCopy(r.raw, `<td class="mono"><strong>${esc(r.title)}</strong></td><td><span class="badge${r.cat === '响应头' ? ' badge-acid' : ''}">${esc(r.cat)}</span></td><td>${esc(r.desc)}<br><span class="hint mono">${esc(r.sample)}</span></td>`, 'Header 信息已复制'),
      footnote: 'HTTP 头分为请求头（客户端发给服务器）与响应头（服务器返回客户端）。字段名不区分大小写，值中的日期使用 GMT / UTC 格式。安全相关的响应头（HSTS、CSP、X-Frame-Options、nosniff、Referrer-Policy 等）建议按业务需要配置；部分字段如 X-XSS-Protection、Pragma 已过时，新项目不应依赖。点击任意行可复制字段说明与示例。',
    });
  };

  /* ---------- CSS named colors ---------- */
  BT.csscolor = function (root, ctx) {
    const RAW = ('aliceblue F0F8FF|antiquewhite FAEBD7|aqua 00FFFF|aquamarine 7FFFD4|azure F0FFFF|beige F5F5DC|bisque FFE4C4|black 000000|blanchedalmond FFEBCD|blue 0000FF|blueviolet 8A2BE2|brown A52A2A|burlywood DEB887|cadetblue 5F9EA0|chartreuse 7FFF00|chocolate D2691E|coral FF7F50|cornflowerblue 6495ED|cornsilk FFF8DC|crimson DC143C|cyan 00FFFF|darkblue 00008B|darkcyan 008B8B|darkgoldenrod B8860B|darkgray A9A9A9|darkgreen 006400|darkgrey A9A9A9|darkkhaki BDB76B|darkmagenta 8B008B|darkolivegreen 556B2F|darkorange FF8C00|darkorchid 9932CC|darkred 8B0000|darksalmon E9967A|darkseagreen 8FBC8F|darkslateblue 483D8B|darkslategray 2F4F4F|darkslategrey 2F4F4F|darkturquoise 00CED1|darkviolet 9400D3|deeppink FF1493|deepskyblue 00BFFF|dimgray 696969|dimgrey 696969|dodgerblue 1E90FF|firebrick B22222|floralwhite FFFAF0|forestgreen 228B22|fuchsia FF00FF|gainsboro DCDCDC|ghostwhite F8F8FF|gold FFD700|goldenrod DAA520|gray 808080|green 008000|greenyellow ADFF2F|grey 808080|honeydew F0FFF0|hotpink FF69B4|indianred CD5C5C|indigo 4B0082|ivory FFFFF0|khaki F0E68C|lavender E6E6FA|lavenderblush FFF0F5|lawngreen 7CFC00|lemonchiffon FFFACD|lightblue ADD8E6|lightcoral F08080|lightcyan E0FFFF|lightgoldenrodyellow FAFAD2|lightgray D3D3D3|lightgreen 90EE90|lightgrey D3D3D3|lightpink FFB6C1|lightsalmon FFA07A|lightseagreen 20B2AA|lightskyblue 87CEFA|lightslategray 778899|lightslategrey 778899|lightsteelblue B0C4DE|lightyellow FFFFE0|lime 00FF00|limegreen 32CD32|linen FAF0E6|magenta FF00FF|maroon 800000|mediumaquamarine 66CDAA|mediumblue 0000CD|mediumorchid BA55D3|mediumpurple 9370DB|mediumseagreen 3CB371|mediumslateblue 7B68EE|mediumspringgreen 00FA9A|mediumturquoise 48D1CC|mediumvioletred C71585|midnightblue 191970|mintcream F5FFFA|mistyrose FFE4E1|moccasin FFE4B5|navajowhite FFDEAD|navy 000080|oldlace FDF5E6|olive 808000|olivedrab 6B8E23|orange FFA500|orangered FF4500|orchid DA70D6|palegoldenrod EEE8AA|palegreen 98FB98|paleturquoise AFEEEE|palevioletred DB7093|papayawhip FFEFD5|peachpuff FFDAB9|peru CD853F|pink FFC0CB|plum DDA0DD|powderblue B0E0E6|purple 800080|rebeccapurple 663399|red FF0000|rosybrown BC8F8F|royalblue 4169E1|saddlebrown 8B4513|salmon FA8072|sandybrown F4A460|seagreen 2E8B57|seashell FFF5EE|sienna A0522D|silver C0C0C0|skyblue 87CEEB|slateblue 6A5ACD|slategray 708090|slategrey 708090|snow FFFAFA|springgreen 00FF7F|steelblue 4682B4|tan D2B48C|teal 008080|thistle D8BFD8|tomato FF6347|turquoise 40E0D0|violet EE82EE|wheat F5DEB3|white FFFFFF|whitesmoke F5F5F5|yellow FFFF00|yellowgreen 9ACD32').split('|').map((s) => s.split(' '));
    function catOf(r, g, b) {
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      const l = (mx + mn) / 2;
      const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l / 255 - 1));
      if (d === 0 || s < 0.12) return l > 245 ? '白与近白' : l < 30 ? '黑与深灰' : '灰阶';
      let h = 0;
      if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h = (h * 60 + 360) % 360;
      if (h < 15 || h >= 345) return '红色系';
      if (h < 45) return '橙棕系';
      if (h < 70) return '黄色系';
      if (h < 165) return '绿色系';
      if (h < 195) return '青色系';
      if (h < 255) return '蓝色系';
      if (h < 290) return '紫色系';
      return '粉与品红';
    }
    const rows = RAW.map(([name, hex]) => {
      const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
      const rgb = `rgb(${r}, ${g}, ${b})`;
      const cat = catOf(r, g, b);
      const h = '#' + hex;
      return { cat, title: name, sub: h, hex: h, rgb, r, g, b, raw: `${name} | ${h} | ${rgb} | ${cat}`, search: [name, h, hex, rgb, cat, String(r), String(g), String(b)] };
    });
    mountRef(root, ctx, {
      prefix: 'cc',
      searchHint: '按颜色名、HEX、RGB 数值或色系搜索',
      placeholder: '例如：coral、#D4FF33、255, 99、蓝色…',
      heads: ['色块', 'CSS 颜色名', 'HEX', 'RGB', '色系（点击行复制）'],
      rows,
      row: (r) => K.rowCopy(r.raw, `<td><span class="mini-swatch" style="background:${r.hex}"></span></td><td class="mono"><strong>${esc(r.title)}</strong></td><td class="mono">${esc(r.hex)}</td><td class="mono">${esc(r.rgb)}</td><td><span class="badge">${esc(r.cat)}</span></td>`, '颜色值已复制'),
      footnote: 'CSS 共定义 148 个命名颜色（含 gray / grey 等拼写重复项，以及 2014 年新增的 rebeccapurple）。颜色名不区分大小写，<code>transparent</code> 与 <code>currentColor</code> 为特殊关键字而非固定颜色。命名颜色的 sRGB 数值固定，但受显示设备色域与色彩管理影响，实际观感可能略有差异。点击任意行可复制名称、HEX 与 RGB。',
    });
  };

  /* ---------- TLD reference ---------- */
  BT.tld = function (root, ctx) {
    const RAW = [
      ['通用顶级域', 'com', '商业公司（Commercial）', '最通用、认知度最高的顶级域，个人与企业均可注册，优质短域名价格较高。'],
      ['通用顶级域', 'org', '组织 / 非营利机构（Organization）', '最初面向非营利组织，现无注册限制；适合开源项目、社区与协会。'],
      ['通用顶级域', 'net', '网络服务（Network）', '最初面向网络基础设施提供商，现无限制，常作为 com 的替代。'],
      ['通用顶级域', 'edu', '教育机构（Education）', '美国及部分国家教育机构专用，通常需要资质审核；个人无法随意注册。'],
      ['通用顶级域', 'gov', '政府机构（Government）', '美国联邦政府及部分国家地方政府使用，需官方资质审核。'],
      ['通用顶级域', 'mil', '军事机构（Military）', '美国国防部及其关联机构专用。'],
      ['通用顶级域', 'int', '国际组织（International）', '由国际条约设立的组织使用，如 NATO、UN 等。'],
      ['通用顶级域', 'info', '信息（Information）', '开放注册，适合资讯、文档与信息类站点。'],
      ['通用顶级域', 'biz', '商业（Business）', '面向企业的通用顶级域，开放注册。'],
      ['通用顶级域', 'name', '个人姓名（Name）', '面向个人站点，可注册如 first.last.name 形式的姓名域名。'],
      ['通用顶级域', 'pro', '专业人士（Professional）', '面向律师、医生、会计师等专业人士，部分注册商需要资格审核。'],
      ['通用顶级域', 'mobi', '移动设备（Mobile）', '为移动互联网设计的顶级域，现已较少新注册。'],
      ['通用顶级域', 'asia', '亚洲（Asia）', '面向亚洲地区的区域性通用顶级域。'],
      ['通用顶级域', 'travel', '旅游（Travel）', '需旅游行业资质审核的通用顶级域。'],
      ['通用顶级域', 'jobs', '招聘（Jobs）', '面向招聘与求职信息，需相关资质审核。'],
      ['通用顶级域', 'tel', '电话与联系信息（Telephone）', '主打联系方式发布，传统用于通讯录式页面。'],
      ['新通用顶级域', 'xyz', '通用，价格低廉', '开放注册、价格低，被很多科技与 Web3 项目使用。'],
      ['新通用顶级域', 'top', '通用', '开放注册，注册量大，价格较低。'],
      ['新通用顶级域', 'site', '网站', '含义直观，适合建站。'],
      ['新通用顶级域', 'online', '在线', '适合互联网服务与个人主页。'],
      ['新通用顶级域', 'tech', '科技（Technology）', '适合科技公司、技术博客与开发者项目。'],
      ['新通用顶级域', 'store', '商店', '适合独立电商与品牌商店。'],
      ['新通用顶级域', 'shop', '商铺', '适合零售与线上店铺。'],
      ['新通用顶级域', 'app', '应用', 'Google 管理，强制 HTTPS；适合移动应用与 Web App。'],
      ['新通用顶级域', 'dev', '开发者（Developer）', 'Google 管理，强制 HTTPS；开发者与开发工具站点常用。'],
      ['新通用顶级域', 'cloud', '云服务', '适合云产品、SaaS 与云原生项目。'],
      ['新通用顶级域', 'blog', '博客', '适合个人或团队博客。'],
      ['新通用顶级域', 'wiki', '维基 / 知识库', '适合百科、文档与知识整理站点。'],
      ['新通用顶级域', 'live', '直播 / 现场', '适合直播、活动与实时内容。'],
      ['新通用顶级域', 'life', '生活', '适合生活方式与个人分享。'],
      ['新通用顶级域', 'world', '世界', '适合全球化品牌与社区。'],
      ['新通用顶级域', 'space', '空间', '适合创作者空间、社区与个人主页。'],
      ['新通用顶级域', 'fun', '娱乐', '适合娱乐与趣味内容。'],
      ['新通用顶级域', 'club', '俱乐部 / 社群', '适合会员俱乐部与兴趣社群。'],
      ['新通用顶级域', 'design', '设计', '适合设计师、设计工作室与设计资源站。'],
      ['新通用顶级域', 'studio', '工作室', '适合创意工作室、摄影与设计团队。'],
      ['新通用顶级域', 'agency', '代理机构', '适合营销、创意与咨询代理公司。'],
      ['新通用顶级域', 'digital', '数字', '适合数字营销、数字产品与服务机构。'],
      ['新通用顶级域', 'media', '媒体', '适合新闻、内容与媒体品牌。'],
      ['新通用顶级域', 'news', '新闻', '适合新闻资讯站点。'],
      ['新通用顶级域', 'email', '电子邮件', '常被邮箱服务与邮件相关产品使用。'],
      ['新通用顶级域', 'link', '链接', '适合短链、导航与聚合链接。'],
      ['新通用顶级域', 'click', '点击', '常被营销活动与短链使用。'],
      ['新通用顶级域', 'page', '页面', '适合单页产品、个人档案与落地页。'],
      ['新通用顶级域', 'website', '网站', '语义直接，适合各类站点。'],
      ['新通用顶级域', 'host', '主机 / 托管', '适合主机商、托管与网络服务。'],
      ['新通用顶级域', 'icu', '通用（谐音 I see you）', '开放注册，价格较低。'],
      ['新通用顶级域', 'vip', '贵宾（VIP）', '适合会员、高端服务与个人品牌。'],
      ['新通用顶级域', 'ltd', '有限公司（Limited）', '适合有限公司与小型企业。'],
      ['新通用顶级域', 'inc', '公司（Incorporated）', '适合注册公司，强调企业身份。'],
      ['新通用顶级域', 'group', '集团', '适合企业集团与多品牌组织。'],
      ['新通用顶级域', 'solutions', '解决方案', '适合 B2B 服务、咨询与技术方案商。'],
      ['新通用顶级域', 'systems', '系统', '适合 IT、软件与系统集成商。'],
      ['新通用顶级域', 'network', '网络', '适合网络服务、社区与联盟。'],
      ['新通用顶级域', 'software', '软件', '适合软件产品与 SaaS。'],
      ['新通用顶级域', 'codes', '代码', '适合开发者、编程教育与代码托管。'],
      ['新通用顶级域', 'tools', '工具', '适合在线工具站与效率产品。'],
      ['新通用顶级域', 'works', '作品 / 工坊', '适合作品集、创意工坊与工程项目。'],
      ['新通用顶级域', 'zone', '区域 / 地带', '适合社区、分区服务与工具集合。'],
      ['国家与地区', 'cn', '中国（China）', '中国大陆国家顶级域，注册通常需要实名信息。'],
      ['国家与地区', 'hk', '中国香港（Hong Kong）', '香港地区顶级域，开放注册。'],
      ['国家与地区', 'tw', '中国台湾（Taiwan）', '台湾地区顶级域，开放注册。'],
      ['国家与地区', 'mo', '中国澳门（Macao）', '澳门地区顶级域。'],
      ['国家与地区', 'jp', '日本（Japan）', '日本国家顶级域，在当地信任度高。'],
      ['国家与地区', 'kr', '韩国（Korea）', '韩国国家顶级域。'],
      ['国家与地区', 'sg', '新加坡（Singapore）', '新加坡国家顶级域，东南亚业务常用。'],
      ['国家与地区', 'us', '美国（United States）', '美国国家顶级域，注册通常要求美国联系信息。'],
      ['国家与地区', 'uk', '英国（United Kingdom）', '英国国家顶级域，常见如 co.uk。'],
      ['国家与地区', 'de', '德国（Germany）', '德国国家顶级域，欧洲市场常用。'],
      ['国家与地区', 'fr', '法国（France）', '法国国家顶级域。'],
      ['国家与地区', 'eu', '欧盟（European Union）', '欧盟机构与欧洲企业使用，通常要求欧盟联系地址。'],
      ['国家与地区', 'ca', '加拿大（Canada）', '加拿大国家顶级域，通常要求在加联系信息。'],
      ['国家与地区', 'au', '澳大利亚（Australia）', '澳大利亚国家顶级域，常见如 com.au。'],
      ['国家与地区', 'ru', '俄罗斯（Russia）', '俄罗斯国家顶级域。'],
      ['国家与地区', 'in', '印度（India）', '印度国家顶级域。'],
      ['国家与地区', 'br', '巴西（Brazil）', '巴西国家顶级域，常见如 com.br。'],
      ['国家与地区', 'nl', '荷兰（Netherlands）', '荷兰国家顶级域。'],
      ['国家与地区', 'ch', '瑞士（Switzerland）', '瑞士国家顶级域。'],
      ['国家与地区', 'se', '瑞典（Sweden）', '瑞典国家顶级域。'],
      ['国家与地区', 'no', '挪威（Norway）', '挪威国家顶级域。'],
      ['国家与地区', 'it', '意大利（Italy）', '意大利国家顶级域。'],
      ['国家与地区', 'es', '西班牙（Spain）', '西班牙国家顶级域。'],
      ['国家与地区', 'nz', '新西兰（New Zealand）', '新西兰国家顶级域。'],
      ['国家与地区', 'vn', '越南（Vietnam）', '越南国家顶级域。'],
      ['国家与地区', 'th', '泰国（Thailand）', '泰国国家顶级域。'],
      ['国家与地区', 'my', '马来西亚（Malaysia）', '马来西亚国家顶级域。'],
      ['国家与地区', 'id', '印度尼西亚（Indonesia）', '印度尼西亚国家顶级域。'],
      ['国家与地区', 'ph', '菲律宾（Philippines）', '菲律宾国家顶级域。'],
      ['国家与地区', 'io', '英属印度洋领地（British Indian Ocean Territory）', '因拼写像 I/O，被科技公司与开发者社区广泛使用。'],
      ['国家与地区', 'ai', '安圭拉（Anguilla）', '因与 Artificial Intelligence 同缩写，成为 AI 公司与产品热门域名。'],
      ['国家与地区', 'co', '哥伦比亚（Colombia）', '开放注册，常被当作 company 的缩写使用。'],
      ['国家与地区', 'me', '黑山（Montenegro）', '开放注册，常被用作个人主页与简历站点。'],
      ['国家与地区', 'tv', '图瓦卢（Tuvalu）', '常被电视、视频与直播平台使用。'],
      ['国家与地区', 'cc', '科科斯（基林）群岛', '开放注册，含义通用，常用于备用域名与短链。'],
      ['国家与地区', 'gg', '根西岛（Guernsey）', '开放注册，游戏与科技项目常用。'],
      ['国家与地区', 'ly', '利比亚（Libya）', '常被组合成 bit.ly、short.ly 等短链域名。'],
      ['保留与特殊', 'arpa', '基础设施顶级域', '仅用于互联网基础设施反向解析（in-addr.arpa、ip6.arpa）等，不对外开放注册。'],
      ['保留与特殊', 'local', '本地保留名称', 'mDNS 与局域网设备使用，不用于公网 DNS 解析。'],
      ['保留与特殊', 'localhost', '本机保留名称', '固定指向 127.0.0.1 / ::1，浏览器与系统保留。'],
      ['保留与特殊', 'example', '文档示例保留', '用于文档与示例，不用于真实站点。'],
      ['保留与特殊', 'test', '测试保留', '用于测试环境与教学示例。'],
      ['保留与特殊', 'invalid', '无效保留', '明确表示无效域名，用于配置与测试。'],
      ['保留与特殊', 'onion', 'Tor 隐藏服务', '仅可通过 Tor 网络访问的特殊顶级域。'],
      ['保留与特殊', 'internal', '内部保留建议', 'ICANN 建议用于私有内部网络，不进入公共 DNS。'],
    ];
    const rows = RAW.map(([cat, tld, meaning, desc]) => ({ cat, title: tld, sub: '.' + tld, meaning, desc, search: [tld, '.' + tld, cat, meaning, desc], raw: `.${tld} | ${cat} | ${meaning} — ${desc}` }));
    mountRef(root, ctx, {
      prefix: 'tld',
      searchHint: '按后缀、分类或含义搜索',
      placeholder: '例如：ai、dev、国家、保留、科技…',
      heads: ['后缀', '分类', '含义（点击行复制）', '说明与适用场景'],
      rows,
      row: (r) => `<tr class="is-copyable" ${K.copyAttrs(r.raw, 'TLD 信息已复制')}><td class="mono"><strong>.${esc(r.title)}</strong></td><td><span class="badge${r.cat === '新通用顶级域' ? ' badge-acid' : ''}">${esc(r.cat)}</span></td><td><strong>${esc(r.meaning)}</strong></td><td>${esc(r.desc)}</td></tr>`,
      footnote: '顶级域（TLD）位于域名最右侧。<code>.com</code>、<code>.org</code>、<code>.net</code> 等通用顶级域由 ICANN 统一协调；国家与地区顶级域（ccTLD）由各地注册局管理，注册规则与价格差异较大。<code>.ai</code>、<code>.io</code>、<code>.co</code>、<code>.me</code>、<code>.tv</code> 等原本是国家顶级域，因缩写含义被广泛用作通用域名。具体注册资格与政策以注册局最新公告为准。',
    });
  };

  /* ---------- Linux command reference ---------- */
  BT.unixcmd = function (root, ctx) {
    const RAW = [
      ['文件与目录', 'ls', 'ls -lah', '列出目录内容；-l 详情、-a 含隐藏文件、-h 易读大小'],
      ['文件与目录', 'cd', 'cd /var/log', '切换当前工作目录；cd - 返回上一个目录，cd ~ 回到家目录'],
      ['文件与目录', 'pwd', 'pwd', '显示当前工作目录的绝对路径'],
      ['文件与目录', 'cp', 'cp -r src/ dst/', '复制文件或目录；-r 递归复制目录，-i 覆盖前询问'],
      ['文件与目录', 'mv', 'mv old.txt new.txt', '移动或重命名文件与目录'],
      ['文件与目录', 'rm', 'rm -ri ./tmp', '删除文件或目录；-r 递归、-i 逐个确认，慎用 -rf'],
      ['文件与目录', 'mkdir', 'mkdir -p a/b/c', '创建目录；-p 自动创建缺失的父目录'],
      ['文件与目录', 'rmdir', 'rmdir empty-dir', '删除空目录；非空目录需用 rm -r'],
      ['文件与目录', 'touch', 'touch index.html', '创建空文件或更新文件时间戳'],
      ['文件与目录', 'ln', 'ln -s /opt/app current', '创建链接；-s 创建符号链接（软链接）'],
      ['文件与目录', 'find', 'find . -name "*.log" -mtime +7', '按名称、类型、时间、大小等条件递归查找文件'],
      ['文件与目录', 'tree', 'tree -L 2 -a', '以树形结构显示目录；-L 限制深度，部分系统需安装'],
      ['文件与目录', 'stat', 'stat file.txt', '显示文件的大小、权限、inode 与时间戳'],
      ['文件与目录', 'chmod', 'chmod 755 script.sh', '修改文件权限；数字法 755 = rwxr-xr-x，也可 chmod +x'],
      ['文件与目录', 'chown', 'chown -R user:group /data', '修改文件所有者与所属组；-R 递归处理'],
      ['文件与目录', 'du', 'du -sh *', '统计目录或文件的磁盘占用；-s 只显示总计，-h 易读'],
      ['文件与目录', 'df', 'df -h', '查看各文件系统磁盘使用情况'],
      ['文件查看', 'cat', 'cat config.yml', '连接并输出文件内容，适合小文件'],
      ['文件查看', 'less', 'less large.log', '分页查看大文件；/ 搜索、G 末尾、q 退出'],
      ['文件查看', 'head', 'head -n 20 access.log', '显示文件开头若干行，默认 10 行'],
      ['文件查看', 'tail', 'tail -f -n 100 app.log', '显示文件末尾；-f 持续跟踪新增内容'],
      ['文件查看', 'grep', 'grep -rn "TODO" src/', '按正则搜索文本；-r 递归、-n 显示行号、-i 忽略大小写'],
      ['文件查看', 'sed', 'sed -i "s/old/new/g" file.txt', '流式文本编辑；-i 直接修改文件（macOS 用 -i ""）'],
      ['文件查看', 'awk', 'awk -F, \'{print $1, $3}\' data.csv', '按列处理文本；-F 指定分隔符'],
      ['文件查看', 'sort', 'sort -u -n numbers.txt', '排序文本行；-u 去重、-n 按数值、-r 逆序'],
      ['文件查看', 'uniq', 'sort file | uniq -c', '合并相邻重复行；-c 统计次数，通常先排序'],
      ['文件查看', 'wc', 'wc -l file.txt', '统计行数、单词数与字节数']
      ,['文件查看', 'cut', 'cut -d: -f1 /etc/passwd', '按分隔符提取每行的指定字段'],
      ['文件查看', 'tr', 'tr "a-z" "A-Z" < in.txt', '按字符替换或删除；-d 删除字符'],
      ['文件查看', 'diff', 'diff -u old.txt new.txt', '比较两个文件差异；-u 输出统一格式补丁'],
      ['文件查看', 'tee', 'cmd | tee -a out.log', '把标准输入同时写到屏幕与文件；-a 追加'],
      ['文件查看', 'xargs', 'find . -name "*.tmp" | xargs rm', '把标准输入转换成命令行参数传给后续命令'],
      ['归档压缩', 'tar', 'tar -czf backup.tar.gz dir/', '打包目录；-c 创建、-z gzip、-x 解包、-f 指定文件'],
      ['归档压缩', 'gzip', 'gzip -k file.txt', '使用 gzip 压缩文件；-k 保留原文件'],
      ['归档压缩', 'gunzip', 'gunzip file.txt.gz', '解压 .gz 文件（等价于 gzip -d）'],
      ['归档压缩', 'zip', 'zip -r site.zip www/', '创建 zip 压缩包；-r 递归目录'],
      ['归档压缩', 'unzip', 'unzip site.zip -d out/', '解压 zip 文件到指定目录'],
      ['归档压缩', 'xz', 'xz -9 file.tar', '使用 LZMA2 算法压缩，压缩率高但较慢'],
      ['网络工具', 'curl', 'curl -I https://cfi.ccwu.cc', '发送 HTTP 请求；-I 仅看响应头、-L 跟随跳转、-o 保存'],
      ['网络工具', 'wget', 'wget -c https://example.com/file.zip', '下载文件；-c 断点续传、-O 指定保存名'],
      ['网络工具', 'ping', 'ping -c 4 example.com', '发送 ICMP 回显请求测试连通性与延迟'],
      ['网络工具', 'traceroute', 'traceroute example.com', '查看数据包到目标主机经过的路由跳点'],
      ['网络工具', 'dig', 'dig +short example.com A', '查询 DNS 记录；可指定 A / AAAA / MX / TXT / NS'],
      ['网络工具', 'nslookup', 'nslookup example.com 1.1.1.1', '查询域名解析结果，可指定 DNS 服务器'],
      ['网络工具', 'ss', 'ss -tulpn', '查看套接字与监听端口；-t TCP、-u UDP、-l 监听、-p 进程'],
      ['网络工具', 'ip', 'ip addr show', '查看与配置网络接口、地址与路由（替代 ifconfig / route）'],
      ['网络工具', 'nc', 'nc -zv example.com 443', 'Netcat：端口探测、简易收发与调试'],
      ['网络工具', 'ssh', 'ssh -p 22 user@host', '通过 SSH 登录远程主机或执行命令；-L 本地端口转发'],
      ['网络工具', 'scp', 'scp file.txt user@host:/tmp/', '基于 SSH 在主机间复制文件；-r 递归复制目录'],
      ['网络工具', 'rsync', 'rsync -avz --delete src/ host:/dst/', '增量同步文件；-a 归档、-v 详细、-z 压缩传输'],
      ['网络工具', 'netstat', 'netstat -tulnp', '传统网络状态查看命令，新系统建议用 ss'],
      ['进程与系统', 'ps', 'ps aux', '列出当前进程快照；常配合 grep 查找特定进程'],
      ['进程与系统', 'top', 'top -b -n 1', '实时查看 CPU、内存与进程占用；htop 为增强替代'],
      ['进程与系统', 'kill', 'kill -15 1234', '向进程发送信号；默认 TERM（15）优雅退出，-9 强制终止'],
      ['进程与系统', 'pkill', 'pkill -f "node server.js"', '按进程名或完整命令行发送信号'],
      ['进程与系统', 'nohup', 'nohup ./run.sh > run.log 2>&1 &', '忽略挂断信号，使命令在退出登录后继续运行'],
      ['进程与系统', 'systemctl', 'systemctl status nginx', '管理 systemd 服务：start / stop / restart / enable / status'],
      ['进程与系统', 'journalctl', 'journalctl -u nginx -n 100', '查看 systemd 日志；-u 指定服务、-f 实时跟踪'],
      ['进程与系统', 'crontab', 'crontab -e', '编辑当前用户的定时任务；-l 查看列表'],
      ['进程与系统', 'uptime', 'uptime', '显示系统运行时间、登录用户数与平均负载'],
      ['进程与系统', 'free', 'free -h', '查看内存与交换分区使用情况'],
      ['进程与系统', 'uname', 'uname -a', '显示内核版本、主机名与系统架构信息'],
      ['进程与系统', 'whoami', 'whoami', '显示当前有效用户名称'],
      ['进程与系统', 'id', 'id', '显示当前用户的 UID、GID 与所属附加组'],
      ['进程与系统', 'env', 'env', '打印当前环境变量，也可临时设置变量执行命令'],
      ['进程与系统', 'export', 'export PATH="$HOME/bin:$PATH"', '设置或导出环境变量供当前 shell 及子进程使用'],
      ['进程与系统', 'history', 'history | tail -20', '查看当前 shell 的命令历史记录'],
      ['进程与系统', 'which', 'which python3', '显示可执行文件在 PATH 中的路径'],
      ['进程与系统', 'man', 'man tar', '查看命令的官方手册页'],
      ['用户与权限', 'sudo', 'sudo systemctl restart nginx', '以超级用户或其他用户身份执行命令'],
      ['用户与权限', 'su', 'su - deploy', '切换用户身份；- 同时加载目标用户的登录环境'],
      ['用户与权限', 'passwd', 'passwd deploy', '修改用户密码（root 可修改任意用户）'],
      ['用户与权限', 'useradd', 'useradd -m -s /bin/bash deploy', '创建新用户；-m 创建家目录、-s 指定登录 shell'],
      ['用户与权限', 'usermod', 'usermod -aG sudo deploy', '修改用户属性；-aG 追加附加组'],
      ['用户与权限', 'groups', 'groups deploy', '查看用户所属的用户组'],
      ['磁盘与电源', 'mount', 'mount /dev/sdb1 /mnt', '挂载文件系统或查看当前挂载列表'],
      ['磁盘与电源', 'sync', 'sync', '把内存中的文件系统缓存写入磁盘'],
      ['磁盘与电源', 'shutdown', 'shutdown -h now', '关机或定时关机；-r 重启、-c 取消定时'],
      ['磁盘与电源', 'reboot', 'reboot', '立即重启系统（需相应权限）'],
    ];
    const rows = RAW.map(([cat, cmd, syntax, desc]) => ({ cat, title: cmd, sub: syntax, desc, search: [cmd, cat, syntax, desc], raw: `${cmd} — ${syntax} — ${desc}` }));
    mountRef(root, ctx, {
      prefix: 'uc',
      searchHint: '按命令名、分类或用途搜索',
      placeholder: '例如：tar、权限、网络、日志、端口…',
      heads: ['命令', '分类', '常用语法', '说明（点击行复制）'],
      rows,
      row: (r) => `<tr class="is-copyable" ${K.copyAttrs(r.raw, '命令信息已复制')}><td class="mono"><strong>${esc(r.title)}</strong></td><td><span class="badge${r.cat === '网络工具' ? ' badge-acid' : ''}">${esc(r.cat)}</span></td><td class="mono">${esc(r.sub)}</td><td>${esc(r.desc)}</td></tr>`,
      footnote: '本表覆盖 Linux / macOS 上最常用的 70 余条命令。不同发行版与 macOS（BSD 工具）的参数可能略有差异，例如 <code>sed -i</code> 在 macOS 上需要写成 <code>sed -i ""</code>，<code>free</code> 在 macOS 上不可用。执行删除、权限修改、磁盘操作前请先确认路径与权限，生产环境避免直接使用 <code>rm -rf</code>。点击任意行可复制整条命令说明。',
    });
  };

/* ======================================================================
     v2.7 Ref Box additions — periodic (118 elements), zitie (practice grid)
     ====================================================================== */
  const r27esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const r27el = (id, root) => root.querySelector('#' + id);

  /* ---------- 元素周期表 ---------- */
  BT.periodic = function (root, ctx) {
    const RAW = `1|H|氢|1.008|1|1
2|He|氦|4.0026|18|1
3|Li|锂|6.94|1|2
4|Be|铍|9.0122|2|2
5|B|硼|10.81|13|2
6|C|碳|12.011|14|2
7|N|氮|14.007|15|2
8|O|氧|15.999|16|2
9|F|氟|18.998|17|2
10|Ne|氖|20.180|18|2
11|Na|钠|22.990|1|3
12|Mg|镁|24.305|2|3
13|Al|铝|26.982|13|3
14|Si|硅|28.085|14|3
15|P|磷|30.974|15|3
16|S|硫|32.06|16|3
17|Cl|氯|35.45|17|3
18|Ar|氩|39.948|18|3
19|K|钾|39.098|1|4
20|Ca|钙|40.078|2|4
21|Sc|钪|44.956|3|4
22|Ti|钛|47.867|4|4
23|V|钒|50.942|5|4
24|Cr|铬|51.996|6|4
25|Mn|锰|54.938|7|4
26|Fe|铁|55.845|8|4
27|Co|钴|58.933|9|4
28|Ni|镍|58.693|10|4
29|Cu|铜|63.546|11|4
30|Zn|锌|65.38|12|4
31|Ga|镓|69.723|13|4
32|Ge|锗|72.630|14|4
33|As|砷|74.922|15|4
34|Se|硒|78.971|16|4
35|Br|溴|79.904|17|4
36|Kr|氪|83.798|18|4
37|Rb|铷|85.468|1|5
38|Sr|锶|87.62|2|5
39|Y|钇|88.906|3|5
40|Zr|锆|91.224|4|5
41|Nb|铌|92.906|5|5
42|Mo|钼|95.95|6|5
43|Tc|锝|98|7|5
44|Ru|钌|101.07|8|5
45|Rh|铑|102.91|9|5
46|Pd|钯|106.42|10|5
47|Ag|银|107.87|11|5
48|Cd|镉|112.41|12|5
49|In|铟|114.82|13|5
50|Sn|锡|118.71|14|5
51|Sb|锑|121.76|15|5
52|Te|碲|127.60|16|5
53|I|碘|126.90|17|5
54|Xe|氙|131.29|18|5
55|Cs|铯|132.91|1|6
56|Ba|钡|137.33|2|6
57|La|镧|138.91|0|6
58|Ce|铈|140.12|0|6
59|Pr|镨|140.91|0|6
60|Nd|钕|144.24|0|6
61|Pm|钷|145|0|6
62|Sm|钐|150.36|0|6
63|Eu|铕|151.96|0|6
64|Gd|钆|157.25|0|6
65|Tb|铽|158.93|0|6
66|Dy|镝|162.50|0|6
67|Ho|钬|164.93|0|6
68|Er|铒|167.26|0|6
69|Tm|铥|168.93|0|6
70|Yb|镱|173.05|0|6
71|Lu|镥|174.97|0|6
72|Hf|铪|178.49|4|6
73|Ta|钽|180.95|5|6
74|W|钨|183.84|6|6
75|Re|铼|186.21|7|6
76|Os|锇|190.23|8|6
77|Ir|铱|192.22|9|6
78|Pt|铂|195.08|10|6
79|Au|金|196.97|11|6
80|Hg|汞|200.59|12|6
81|Tl|铊|204.38|13|6
82|Pb|铅|207.2|14|6
83|Bi|铋|208.98|15|6
84|Po|钋|209|16|6
85|At|砹|210|17|6
86|Rn|氡|222|18|6
87|Fr|钫|223|1|7
88|Ra|镭|226|2|7
89|Ac|锕|227|0|7
90|Th|钍|232.04|0|7
91|Pa|镤|231.04|0|7
92|U|铀|238.03|0|7
93|Np|镎|237|0|7
94|Pu|钚|244|0|7
95|Am|镅|243|0|7
96|Cm|锔|247|0|7
97|Bk|锫|247|0|7
98|Cf|锎|251|0|7
99|Es|锿|252|0|7
100|Fm|镄|257|0|7
101|Md|钔|258|0|7
102|No|锘|259|0|7
103|Lr|铹|266|0|7
104|Rf|𬬻|267|4|7
105|Db|𬭊|268|5|7
106|Sg|𬭳|269|6|7
107|Bh|𬭛|270|7|7
108|Hs|𬭶|269|8|7
109|Mt|鿏|278|9|7
110|Ds|𫟼|281|10|7
111|Rg|𬬭|281|11|7
112|Cn|鿔|285|12|7
113|Nh|鿭|286|13|7
114|Fl|𫓧|289|14|7
115|Mc|镆|290|15|7
116|Lv|𫟷|293|16|7
117|Ts|鿬|294|17|7
118|Og|鿫|294|18|7`;
    const ELEMENTS = RAW.split('\n').map((line) => {
      const [z, sym, name, mass, group, period] = line.trim().split('|');
      return { z: Number(z), sym, name, mass, group: Number(group), period: Number(period) };
    });
    function category(e) {
      if (e.z >= 57 && e.z <= 71) return '镧系元素';
      if (e.z >= 89 && e.z <= 103) return '锕系元素';
      if (e.group === 18) return '稀有气体';
      if (e.group === 17) return '卤素';
      if (e.z === 1) return '非金属';
      if (e.group === 1) return '碱金属';
      if (e.group === 2) return '碱土金属';
      if (e.group >= 3 && e.group <= 12) return '过渡金属';
      if (['B', 'Si', 'Ge', 'As', 'Sb', 'Te'].indexOf(e.sym) >= 0) return '类金属';
      if (['C', 'N', 'O', 'P', 'S', 'Se'].indexOf(e.sym) >= 0) return '非金属';
      if (e.sym === 'Po' || e.sym === 'At') return '类金属 / 卤素';
      return '主族金属';
    }
    function posStyle(e) {
      if (e.z >= 57 && e.z <= 71) return `grid-column:${e.z - 57 + 3};grid-row:8`;
      if (e.z >= 89 && e.z <= 103) return `grid-column:${e.z - 89 + 3};grid-row:9`;
      return `grid-column:${e.group};grid-row:${e.period}`;
    }
    root.innerHTML = `
      <div class="panel">
        <div class="field"><label class="field-label" for="ptSearch">搜索元素 <span id="ptCount">118 种元素</span></label><input class="input" id="ptSearch" type="search" placeholder="输入中文名、元素符号或原子序数，例如：铁、Fe、26" autocomplete="off"></div>
        <div class="chip-row" id="ptSuggest"></div>
        <div class="v27-el-detail" id="ptDetail"></div>
        <div class="v27-periodic-table" id="ptGrid" aria-label="元素周期表"></div>
        <div class="alert alert-info">点击任意元素查看详细信息；镧系（57–71）与锕系（89–103）单独排列在下方两行，主表中保留族位入口。相对原子质量采用常见参考值，104 号及以上为人造超重元素，部分名称使用生僻字或近似质量数；分类按常见周期表习惯划分，仅供学习参考。</div>
      </div>`;
    const grid = r27el('ptGrid', root), detail = r27el('ptDetail', root), searchEl = r27el('ptSearch', root), suggestEl = r27el('ptSuggest', root);
    let selectedZ = 6, matches = [];
    function cellHtml(e) {
      const style = posStyle(e);
      return `<button class="v27-el" type="button" data-pt="${e.z}" style="${style}" title="${e.z} ${e.name} ${e.sym}"><small>${e.z}</small><b>${e.sym}</b><span>${r27esc(e.name)}</span></button>`;
    }
    function buildGrid() {
      const html = [];
      html.push('<button class="v27-el" type="button" data-pt="57" style="grid-column:3;grid-row:6" title="镧系起点 57 镧"><small>57</small><b>La</b><span>镧</span></button>');
      html.push('<button class="v27-el" type="button" data-pt="89" style="grid-column:3;grid-row:7" title="锕系起点 89 锕"><small>89</small><b>Ac</b><span>锕</span></button>');
      html.push('<div style="grid-column:1 / span 2;grid-row:8;display:flex;align-items:center;font-size:11px;color:#5B6157;font-weight:700">镧系 →</div>');
      html.push('<div style="grid-column:1 / span 2;grid-row:9;display:flex;align-items:center;font-size:11px;color:#5B6157;font-weight:700">锕系 →</div>');
      ELEMENTS.forEach((e) => {
        // La/Ac in main table are placeholders jumping to series; skip duplicate normal cells for 57/89 in series? Keep series cells too for complete table.
        html.push(cellHtml(e));
      });
      grid.innerHTML = html.join('');
      // hide duplicate placeholder La/Ac cells? We keep both; clicking 57 selects and highlights both.
    }
    function select(z, scroll) {
      const e = ELEMENTS.find((x) => x.z === z);
      if (!e) return;
      selectedZ = z;
      detail.innerHTML = `<div class="v27-el-symbol">${e.sym}</div><div style="flex:1;min-width:220px"><div class="v27-row" style="margin-bottom:8px"><h3 style="margin:0;font-size:20px">${r27esc(e.name)} <span style="font-weight:500;color:#5B6157">· ${e.sym}</span></h3><span class="v27-tag v27-tag-acid">${category(e)}</span></div><div class="v27-dict-result"><div class="v27-dict-card"><b>原子序数</b>${e.z}</div><div class="v27-dict-card"><b>相对原子质量</b>${e.mass}</div><div class="v27-dict-card"><b>位置</b>${e.z <= 71 && e.z >= 57 ? '镧系 · 第 6 周期' : e.z >= 89 && e.z <= 103 ? '锕系 · 第 7 周期' : '第 ' + e.period + ' 周期 · 第 ' + e.group + ' 族'}</div><div class="v27-dict-card"><b>元素符号</b>${e.sym}</div></div></div>`;
      grid.querySelectorAll('.v27-el').forEach((b) => {
        b.classList.toggle('is-selected', !!b.dataset.pt && Number(b.dataset.pt) === z);
      });
      if (scroll) {
        const first = grid.querySelector(`[data-pt="${z}"]`);
        if (first && first.scrollIntoView) { try { first.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (err) { /* ignore */ } }
      }
    }
    function doSearch() {
      const q = searchEl.value.trim().toLowerCase();
      if (!q) { matches = []; suggestEl.innerHTML = ''; return; }
      matches = ELEMENTS.filter((e) => e.name.toLowerCase().includes(q) || e.sym.toLowerCase().includes(q) || String(e.z) === q || String(e.z).startsWith(q));
      suggestEl.innerHTML = matches.length ? matches.slice(0, 8).map((e) => `<button class="chip" type="button" data-pt-pick="${e.z}">${e.z} · ${r27esc(e.name)}（${e.sym}）</button>`).join('') + (matches.length > 8 ? `<span class="v27-note">共 ${matches.length} 个匹配，继续输入可缩小范围</span>` : '') : '<span class="v27-note">没有找到匹配的元素，试试中文名、符号或原子序数。</span>';
      if (matches.length) select(matches[0].z, false);
    }
    buildGrid();
    select(6, false);
    grid.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-pt]') : null;
      if (!b) return;
      select(Number(b.dataset.pt), false);
    });
    suggestEl.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-pt-pick]') : null;
      if (b) select(Number(b.dataset.ptPick), true);
    });
    searchEl.addEventListener('input', K.debounce(doSearch, 100));
  };

  /* ---------- 田字格练字帖 ---------- */
  BT.zitie = function (root, ctx) {
    root.innerHTML = `
      <div class="panel">
        <div class="v27-row-between">
          <div class="field" style="flex:1;min-width:220px;margin:0"><label class="field-label" for="ztText">练字内容 <span>最多 24 个字，空格会被忽略</span></label><input class="input" id="ztText" type="text" maxlength="32" value="打开百宝箱" autocomplete="off"></div>
          <div class="panel-actions" style="margin:0"><button class="btn btn-primary btn-sm" type="button" id="ztDownload">下载 PNG</button><button class="btn btn-secondary btn-sm" type="button" id="ztPrint">打印字帖</button></div>
        </div>
        <div class="opt-bar">
          <div class="field opt-field"><label class="field-label" for="ztGridType">格型</label><select class="select select-sm" id="ztGridType"><option value="tian">田字格</option><option value="mi">米字格</option><option value="hui">回宫格</option></select></div>
          <div class="field opt-field"><label class="field-label" for="ztCols">每行字数</label><select class="select select-sm" id="ztCols"><option value="2">2 字</option><option value="3">3 字</option><option value="4" selected>4 字</option><option value="5">5 字</option><option value="6">6 字</option></select></div>
          <div class="field opt-field"><label class="field-label" for="ztCell">格子尺寸</label><select class="select select-sm" id="ztCell"><option value="160">160 px</option><option value="200">200 px</option><option value="240" selected>240 px</option><option value="300">300 px</option></select></div>
          <div class="field opt-field"><label class="field-label" for="ztFont">字体</label><select class="select select-sm" id="ztFont"><option value="kai" selected>楷体</option><option value="song">宋体</option><option value="hei">黑体</option></select></div>
          <label class="switch" for="ztTrace"><input type="checkbox" id="ztTrace"><span class="switch-track" aria-hidden="true"></span><span>浅灰描红</span></label>
          <label class="switch" for="ztPinyin"><input type="checkbox" id="ztPinyin" checked><span class="switch-track" aria-hidden="true"></span><span>顶部拼音</span></label>
        </div>
        <div class="v27-preview-stage"><canvas id="ztCanvas"></canvas></div>
        <div class="stat-tiles" id="ztStats"></div>
        <div class="alert alert-info">字帖全部在浏览器本地用 Canvas 绘制，不会上传文字。田字格帮助把握重心与结构，米字格增加两条对角线辅助定位，回宫格用内框约束字的大小。字体取决于系统是否安装楷体 / 宋体，未安装时会自动回退到默认衬线或黑体；拼音标注使用内置离线字典，多音字取常用读音。</div>
      </div>`;
    const textEl = r27el('ztText', root), canvas = r27el('ztCanvas', root), pinyinAvailable = !!window.BOX_PINYIN;
    function draw() {
      const chars = Array.from(textEl.value).filter((ch) => ch.trim()).slice(0, 24);
      const cols = Math.max(1, Math.min(6, parseInt(r27el('ztCols', root).value, 10) || 4));
      const cell = parseInt(r27el('ztCell', root).value, 10) || 240;
      const gridType = r27el('ztGridType', root).value;
      const fontKey = r27el('ztFont', root).value;
      const trace = r27el('ztTrace', root).checked;
      const showPy = r27el('ztPinyin', root).checked && pinyinAvailable;
      const pyH = showPy ? Math.round(cell * 0.2) : 0;
      const rows = Math.max(1, Math.ceil(chars.length / cols));
      const W = cols * cell, H = rows * (cell + pyH);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      const g = canvas.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H);
      const fontMap = {
        kai: '"KaiTi","STKaiti","Kaiti SC","楷体",serif',
        song: '"SimSun","Songti SC","宋体",serif',
        hei: '"Microsoft YaHei","PingFang SC","Heiti SC","黑体",sans-serif',
      };
      const fontFamily = fontMap[fontKey] || fontMap.kai;
      const charFont = `${Math.round(cell * 0.68)}px ${fontFamily}`;
      const pyFont = `600 ${Math.max(12, Math.round(cell * 0.09))}px "Segoe UI","Microsoft YaHei",sans-serif`;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cell, yTop = r * (cell + pyH), y = yTop + pyH;
          const idx = r * cols + c;
          const ch = chars[idx] || null;
          // outer border
          g.setLineDash([]); g.lineWidth = 2; g.strokeStyle = '#1A1A1A';
          g.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
          // guides
          g.lineWidth = 1; g.strokeStyle = '#C9CEC2'; g.setLineDash([5, 5]);
          g.beginPath(); g.moveTo(x + cell / 2, y + 2); g.lineTo(x + cell / 2, y + cell - 2); g.moveTo(x + 2, y + cell / 2); g.lineTo(x + cell - 2, y + cell / 2); g.stroke();
          if (gridType === 'mi') {
            g.beginPath(); g.moveTo(x + 3, y + 3); g.lineTo(x + cell - 3, y + cell - 3); g.moveTo(x + cell - 3, y + 3); g.lineTo(x + 3, y + cell - 3); g.stroke();
          } else if (gridType === 'hui') {
            const m = Math.round(cell * 0.18);
            g.strokeStyle = '#AEB5A6';
            g.setLineDash([4, 4]);
            g.strokeRect(x + m, y + m, cell - 2 * m, cell - 2 * m);
            g.beginPath(); g.moveTo(x + cell / 2, y + m); g.lineTo(x + cell / 2, y + cell - m); g.moveTo(x + m, y + cell / 2); g.lineTo(x + cell - m, y + cell / 2); g.stroke();
          }
          g.setLineDash([]);
          if (ch) {
            if (showPy) {
              const py = window.BOX_PINYIN[ch];
              if (py) {
                g.fillStyle = '#5B6157'; g.font = pyFont; g.textAlign = 'center'; g.textBaseline = 'middle';
                g.fillText(py, x + cell / 2, yTop + pyH / 2 + 1, cell - 8);
              }
            }
            g.fillStyle = trace ? '#CFD4C8' : '#111111';
            g.font = charFont; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(ch, x + cell / 2, y + cell / 2 + cell * 0.015, cell * 0.84);
          }
        }
      }
      r27el('ztStats', root).innerHTML = K.statTiles([
        ['练字字数', chars.length + ' 字', chars.join('') || '—'],
        ['排版', rows + ' 行 × ' + cols + ' 列', '每格 ' + cell + ' px'],
        ['格型', ({ tian: '田字格', mi: '米字格', hui: '回宫格' }[gridType]), '字体：' + ({ kai: '楷体', song: '宋体', hei: '黑体' }[fontKey])],
        ['导出尺寸', W + ' × ' + H + ' px', showPy ? '已开启拼音标注' : (r27el('ztPinyin', root).checked ? '拼音字典未加载' : '不显示拼音')],
      ], 0);
    }
    ['ztGridType', 'ztCols', 'ztCell', 'ztFont'].forEach((id) => r27el(id, root).addEventListener('change', draw));
    ['ztTrace', 'ztPinyin'].forEach((id) => r27el(id, root).addEventListener('change', draw));
    textEl.addEventListener('input', K.debounce(draw, 120));
    r27el('ztDownload', root).addEventListener('click', () => {
      canvas.toBlob((blob) => {
        if (!blob) { ctx.toast('导出失败，请重试'); return; }
        ctx.download('zitie-' + Array.from(textEl.value).filter((c) => c.trim()).slice(0, 8).join('') + '.png', blob);
      }, 'image/png');
    });
    r27el('ztPrint', root).addEventListener('click', () => {
      const w = window.open('', '_blank', 'width=960,height=720');
      if (!w) { ctx.toast('浏览器拦截了打印窗口，请允许弹窗后重试'); return; }
      const img = canvas.toDataURL('image/png');
      w.document.write('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>田字格练字帖 · cfi.ccwu.cc</title><style>body{margin:0;padding:24px;display:flex;justify-content:center;background:#fff}img{max-width:100%;height:auto}@media print{body{padding:0}}</style></head><body><img src="' + img + '" alt="练字帖"></body></html>');
      w.document.close(); w.focus();
      setTimeout(() => { try { w.print(); } catch (e) { /* ignore */ } }, 300);
    });
    draw();
  };

})();