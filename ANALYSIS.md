# box.wz.org 复刻分析（2026-12-30 实测）

结论：这不是框架站，是**手写原生 HTML/CSS/JS + Python 静态生成器预渲染**的工具站。332 件工具、14 只盒子，绝大多数纯浏览器本地运行，少量联网工具直连公开 API，个别经同源 Cloudflare Worker 代理。复刻可行，但 332 件全功能 1:1 是大工程（自有 JS 约 2.6MB、CSS 约 470KB，抽样资产合计约 4.8MB），应分批交付。

## 1. 技术架构（实测证据）

- 每件工具一个独立预渲染页面，干净 URL（`/json`、`/ip`、`/box/net`、`/tools`），无 SPA 路由、无框架水合标记；首页 HTML 约 545KB（332 件工具行全部预渲染进 DOM，利于 SEO 与首屏）。
- 资产带版本查询串 `?v=4.0.5` 做缓存失效；字体自托管预加载（Space Grotesk / Silkscreen / Inter，另有 JetBrains Mono）。
- `sw.js` 头部注明由 `build_sw.py` 生成 → 站点由 Python 脚本生成全部页面 + Service Worker 预缓存清单（PWA 离线壳），`site.webmanifest` 提供 standalone 安装与快捷方式。
- 结构化数据齐全：JSON-LD（WebSite/Organization/WebApplication/FAQPage）、OG/Twitter 卡、sitemap.xml、robots.txt、llms.txt（给 LLM 的全站索引）。
- 托管在 Cloudflare 后面（页面带 CF Insights beacon）；WHOIS/参考价、DoH 受阻兜底走同源 Worker 代理，不落库（站方自述）。

## 2. 文件分层（每页按需加载）

| 层 | 文件 | 作用 |
|---|---|---|
| 主题 | `theme-init.js`（<1KB，同步加载） | 读 localStorage `boxwz_theme`，在首帧前定浅/深，避免闪烁 |
| 目录 | `catalog.js`（约 162KB） | 全站唯一数据源：14 盒 × 工具（id/中文名/英文名/描述/数据说明/搜索关键词），盒子含 steps/tips；另有拼音/首字母搜索元数据 |
| 外壳 | `app.js`（约 62KB） | 顶栏、全局命令面板、搜索、星标收藏、最近使用、主题切换、Toast、SW 注册、像素图标生成 |
| 工具框架 | `toolkit.js`（约 17KB） | 工具页通用件：输入/输出面板、复制、下载、文件读取、错误提示、防抖、字节格式化等 |
| 工具实现 | `tools.js` + `tools-<盒>.js` + `tools-v3x-*.js` | 按盒分包、按版本增量分包，页面只加载自己那一包；早期工具在 `tools.js`，后期按盒拆分 |
| 样式 | `styles.css`（约 366KB）+ `theme-dark.css` + 少量工具专属 CSS | CSS 变量设计系统 + 深色覆盖层 |
| 第三方 | `vendor/` | pdf-lib、pdf.js、JSZip、html2canvas、qrcode、lamejs（MP3 编码）、omggif（GIF 编码） |

## 3. 全站外壳功能怎么实现

- **搜索/命令面板**：`catalog.js` 关键词 + 拼音全拼/首字母/别名元数据在前端做子串与前缀匹配打分；`/`、`Ctrl/⌘+K` 打开面板，上下键+回车，Esc 关闭；首页搜索框与面板共用同一索引。
- **收藏/最近**：纯 localStorage（`box_favorites_v1`、`box_recent_v1`，最近保留 6 件），无账号；`/backup` 页把笔记/待办/收藏/AI 配置打包导出 JSON 或口令加密文本再恢复。
- **主题**：AUTO→LIGHT→DARK 三态循环，`data-theme` 属性 + CSS 变量换肤，深色只换底/卡/文字，荧光绿强调色不变。
- **首页**：Hero（搜索+随机推荐+收藏/最近）→ 盒子直达条 → 14 盒卡片（每盒预览 4 件、展开其余原地展开）→ Why → FAQ → CTA；全部工具页按盒与英文首字母筛选。
- **工具页骨架**：面包屑+编号元信息+标题+信息胶囊（地址/免登录/盒内序号）+收藏/分享 → 工具主体卡（状态行+操作按钮+输入输出区）→ 三步说明+关于 → FAQ → 同盒相关工具 → 上一件/下一件。

## 4. 各类工具的实现方式

- **纯本地计算类（绝大多数）**：文本/转换/计算/速查/站长生成器都是原生 JS 字符串与数学运算 + 静态数据表（端口、ASCII、Git 命令等），输入即算、防抖渲染、复制/下载用 Clipboard API 与 Blob。
- **开发类**：JSON/XML 用原生解析器，JWT 验签/签发用 WebCrypto（HMAC/RSA/ECDSA/EdDSA），二维码用 vendor 库，Cron 自写解析器逐分钟推演下一次执行，cURL/Docker 命令自写分词解析器。
- **安全类**：随机数/密码/UUID 用 `crypto.getRandomValues`，哈希/HMAC/AES 用 SubtleCrypto，TOTP 是 HMAC+时间步自实现，bcrypt/BIP39 为纯 JS 实现与词表。
- **文档类**：PDF 合并/拆分/页面管理用 pdf-lib 改文档结构，PDF 转图用 pdf.js 渲染到 Canvas，批量打包 JSZip，长图用 html2canvas；文件全程不上传。
- **设计类**：颜色空间互转是数学公式，图片压缩/裁剪/滤镜/拼贴/水印全是 Canvas 像素操作，图表生成 SVG，Favicon 用 Canvas 多尺寸导出。
- **影音类**：WebAudio `decodeAudioData` 解码后重编码 WAV，MP3 用 lamejs，视频截帧用 `<video>`+Canvas，视频转 GIF 用 omggif 逐帧编码，静音/旋转/变速用 Canvas+MediaRecorder 重录 WebM，字幕是 SRT/VTT/ASS 文本解析互转。
- **趣味类**：骰子/博饼是 CSS 3D+物理感动画，转盘/钢琴/木鱼/生命游戏是 Canvas/rAF 游戏循环，音效用 WebAudio 合成（无音频文件）。
- **联网类（少数）**：IP 查询直连 ipify/ipwho.is 等公开接口多源兜底；DNS 直连 AliDNS/Google/Cloudflare 的 DoH JSON 接口做传播比对；AI 对话直连用户自填的 OpenAI 兼容接口（密钥存 localStorage，流式 SSE）；测速用 fetch 计时测延迟/下载/上传；域名 RDAP/WHOIS 与参考价因 CORS/协议限制经本站 Worker 代理。
- **日常类**：计时器/闹钟用 setInterval+WebAudio 提示音，笔记/待办存 localStorage，设备信息读 navigator/screen/WebGL/电池 API。

## 5. 设计系统（复刻要点）

- 配色：底 `#F4F5F3`、卡 `#FBFCFA`、墨 `#111111`、线 `#D4D4D4`、唯一高饱和强调荧光绿 `#D4FF33`；22px 点阵纸纹背景。
- 字体：英文大标题 Space Grotesk、像素标签 Silkscreen、 正文 Inter、代码 JetBrains Mono；中文靠系统黑体加粗。
- 形态：内容宽 1240px、顶栏 76px、圆角 22/14/10px、胶囊按钮、1px 边框分层几乎无投影、像素方块图标（SVG 矩形拼图，由 JS 按像素矩阵生成）。
- 响应式断点以 980/760/680/420px 为主，390px 手机可用；尊重 prefers-reduced-motion。

## 6. 复刻路线（自写代码实现同等界面与功能，不搬运原站代码/文案/素材）

1. **外壳层**：静态生成器（Python）+ catalog 数据文件 → 预渲染首页/全部工具/14 盒主页/332 工具页骨架/关于等页；搜索面板、主题、收藏、最近、PWA。
2. **工具层分批**：先高频约 60 件（JSON/Base64/二维码/哈希/时间戳/密码/颜色/IP/DNS 等），再按盒补齐其余；复杂件（PDF/影音/博饼/AI 对话/域名工作台）单独攻坚。
3. **联网层**：公开 API 直连照做；WHOIS/DoH 兜底需一个同源代理（部署在自有 VPS 时用 nginx 反代或小后端即可，不必上 CF Worker）。
4. **部署**：纯静态文件，丢 1Panel/nginx 或任意静态托管即可；HTTPS 下 SW 离线可用。

工作量判断：外壳+目录+骨架约占 15%，332 件工具本体占 85%；其中约七成是短平快纯函数工具，可用统一框架批量产出，长尾复杂件决定总工期。
