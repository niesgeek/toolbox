
```
# BOX.WZ.ORG — WZ 百宝箱

> 轻量、免登录、即开即用的在线工具集：332 件小工具，14 只盒子。 绝大多数工具在浏览器本地运行，需要联网的查询大多由浏览器直连公开接口；域名 WHOIS 与注册参考价经本站 Cloudflare Worker 代理转发，不写入数据库。

## 核心页面

- [首页](https://box.wz.org/): 搜索框、随机推荐、收藏与最近使用、按盒子浏览全部工具
- [全部工具](https://box.wz.org/tools): 332 件工具完整索引，支持按盒子与英文名首字母筛选
- [关于我们](https://box.wz.org/about): 站点定位、原则与数据说明
- [联系我们](https://box.wz.org/contact): 联系邮箱 hello@box.wz.org、反馈表单（Cloudflare Turnstile 人机验证）与常见问题
- [赞赏❤](https://box.wz.org/support): 微信赞赏码与 Buy Me a Coffee 支持说明，完全自愿、不解锁额外功能
- [本地数据备份](https://box.wz.org/backup): 把笔记、待办、收藏夹、AI 配置等本地数据导出为 JSON 或口令加密文本，并可恢复
- [隐私政策](https://box.wz.org/privacy): 本地处理、在线工具与第三方接口说明
- [服务条款](https://box.wz.org/terms): 使用范围、免责声明与知识产权

## 工具盒子

### Net Box · 网络盒（20 件）

盒子主页: https://box.wz.org/box/net

查 IP、看 DNS、测网速、算子网。网络上的小问题，先在这里照一照。。

- [IP 查询](https://box.wz.org/ip): IP 情报工作台：归属地、ASN、点阵地图、线路画像与 DNS 批量查询。
- [DNS 检测](https://box.wz.org/dns): DNS 工作台：记录总览、3 家公共解析器传播比对、CNAME 解析链、NS / SOA、DNSSEC 与 SPF / DMARC / DKIM / MX 邮件体检。
- [网络测速](https://box.wz.org/speed): 测一测当前线路的延迟、下载与上传速度。
- [UA 解析](https://box.wz.org/ua): 一眼看懂当前浏览器、系统与设备。
- [CIDR 子网计算](https://box.wz.org/cidr): 输入 IP/CIDR，算出网段、掩码、广播地址与可用主机范围。
- [IPv6 格式化](https://box.wz.org/ipv6): 压缩、展开、校验 IPv6 地址，并识别地址类型。
- [URL 解析器](https://box.wz.org/urlparse): 拆解协议、主机、端口、路径与查询参数，并高亮编码字符。
- [HTTP 头解析](https://box.wz.org/hdr): 粘贴原始请求头或响应头，转成清晰表格并解释常见字段。
- [端口速查](https://box.wz.org/port): 常见 TCP / UDP 端口用途速查，支持搜索与复制。
- [域名查询工作台](https://box.wz.org/rdap): 域名注册信息工作台：RDAP / WHOIS 双通道查询、平台命名空间识别、注册 / 续费 / 转入参考价与批量对比 CSV。
- [IPv4 地址工具](https://box.wz.org/ipv4): 把 IPv4 地址与整数、十六进制、二进制、PTR 域名互转，并判断类别与保留段。
- [子网划分计算](https://box.wz.org/subnet): 按指定数量把一个 IPv4 网段等分为多个子网，列出网络地址、可用范围与广播地址。
- [CIDR 合并汇总](https://box.wz.org/cidrmerge): 把多行 IPv4 CIDR 或地址范围合并成最小 CIDR 列表，并统计覆盖地址数。
- [批量 DNS 查询](https://box.wz.org/dnslookup): 一次查询多个域名的 A / AAAA / MX / TXT 等记录，结果汇总成表格。
- [IP 反向解析 PTR](https://box.wz.org/ptr): 在 IPv4 / IPv6 地址与 in-addr.arpa / ip6.arpa 反向域名之间互转，并可选查 PTR 记录。
- [随机 IP / MAC 生成](https://box.wz.org/randomip): 按网段或前缀批量生成随机 IPv4、IPv6、ULA、MAC 地址与端口号。
- [传输时间计算器](https://box.wz.org/transfer): 输入文件大小与带宽，估算下载 / 上传所需时间，附常见带宽参考表。
- [IP 范围转 CIDR](https://box.wz.org/range2cidr): 把 IPv4 起止地址范围合并为最简 CIDR 列表，也支持 CIDR 反查网络地址、广播地址、掩码与主机数。
- [HAR 性能分析](https://box.wz.org/harview): 导入浏览器导出的 .har 文件，查看请求耗时瀑布图、状态码、响应头与慢请求排行。
- [HTTP 响应头对比](https://box.wz.org/hdrcmp): 粘贴两组 HTTP 响应头，逐项高亮新增、缺失与值变化的字段，快速定位缓存与安全头差异。

### AI Box · 智能盒（14 件）

盒子主页: https://box.wz.org/box/ai

接上模型、拼好提示词、洗干净文本、看懂输出。让 AI 干活的准备与检查工作都在这里。。

- [AI 对话](https://box.wz.org/chat): 接入 OpenAI 兼容接口，用自己的密钥对话。
- [提示词工坊](https://box.wz.org/prompt): 把模糊想法拼成结构清晰的 AI 提示词。
- [文本清洗](https://box.wz.org/clean): 去空格、空行、重复行，整理粘贴的脏文本。
- [Token 估算](https://box.wz.org/tokens): 估算中英文内容的大模型 Token 与成本。
- [提示词模板库](https://box.wz.org/promptlib): 精选多场景提示词模板，支持搜索、变量填槽与一键复制。
- [字数统计](https://box.wz.org/wordcount): 统计字符、汉字、单词、行数、段落与预计阅读时间。
- [文本对比](https://box.wz.org/diff): 逐行对比两段文本，高亮新增、删除与修改内容。
- [Markdown 预览](https://box.wz.org/markdown): 边写边渲染 Markdown，支持导出干净 HTML。
- [词频统计](https://box.wz.org/freq): 统计高频词与关键词密度，支持中英文分词与停用词过滤。
- [可读性分析](https://box.wz.org/read): 评估文章易读性、句长分布与英文 Flesch 阅读难度。
- [关键词提取](https://box.wz.org/keywords): 从中英文文本里提取高频关键词与权重，帮助快速抓住主题。
- [文本摘要](https://box.wz.org/summary): 按句子权重自动抽取要点，生成一段可复制的简洁摘要。
- [Markdown 大纲提取](https://box.wz.org/outline): 从 Markdown 文本中提取标题层级，生成缩进大纲与目录清单。
- [文本隐私脱敏](https://box.wz.org/redact): 一键把文本中的手机号、邮箱、身份证、IP 与银行卡号打码。

### Dev Box · 开发盒（35 件）

盒子主页: https://box.wz.org/box/dev

JSON、Base64、二维码、哈希、正则、SQL、JWT、Cron、Docker Compose。开发者每天要用的小零件，不绕路。。

- [JSON 格式化](https://box.wz.org/json): 格式化、压缩、校验与排序 JSON 数据。
- [Base64 编解码](https://box.wz.org/base64): UTF-8 文本与 Base64 双向转换，支持 URL 安全。
- [二维码生成](https://box.wz.org/qr): 把网址或文字做成可下载的二维码。
- [SHA 哈希](https://box.wz.org/hash): 本地计算 SHA-1 / SHA-256 / SHA-512 摘要。
- [正则测试器](https://box.wz.org/regex): 实时测试正则表达式，高亮匹配、列出分组与替换结果，内置 12 个常用模板并可生成 6 种语言代码片段。
- [XML ↔ JSON](https://box.wz.org/xmljson): XML 与 JSON 双向转换，保留属性与文本节点。
- [SQL 格式化](https://box.wz.org/sqlfmt): 格式化或压缩 SQL 语句，关键字自动大写。
- [JSON 路径提取](https://box.wz.org/jsonpath): 用 JSONPath 或 JMESPath 查询 JSON：支持通配、切片、过滤表达式与递归下降，结果可一键复制。
- [Mock 数据生成](https://box.wz.org/mock): 批量生成姓名、邮箱、手机号、地址、公司与时间等测试数据。
- [JSON 转 TypeScript](https://box.wz.org/json2ts): 根据 JSON 数据自动推导并生成 TypeScript 接口定义。
- [JWT 解码器](https://box.wz.org/jwt): 解码 JWT 的 Header 与 Payload，并用 HMAC / PEM 公钥 / JWKS 验证签名与过期时间。
- [HTML 美化压缩](https://box.wz.org/htmlfmt): 整理缩进 HTML 结构，或一键压缩为精简代码。
- [CSS 美化压缩](https://box.wz.org/cssfmt): 格式化 CSS 规则与声明，或压缩成一行。
- [Cron 表达式解析](https://box.wz.org/cron): 解析 5 段 Cron 表达式，说明含义并预测接下来 6 次执行时间。
- [JSON 差异对比](https://box.wz.org/jsondiff): 逐个字段比较两份 JSON，按路径列出新增、删除与修改的内容。
- [YAML ↔ JSON 转换](https://box.wz.org/yamljson): 在 YAML 与 JSON 之间双向转换，支持嵌套映射、列表与常用标量。
- [.env 解析与生成](https://box.wz.org/envparse): 解析 .env 配置为表格与 JSON，也能反向导出环境变量格式。
- [HTML 转 Markdown](https://box.wz.org/html2md): 把 HTML 片段转换成干净的 Markdown，保留标题、列表、链接、代码与表格。
- [Hello World 代码库](https://box.wz.org/hello): 一次查看 50 门编程语言的 Hello World 示例代码。
- [JS 格式化 / 压缩](https://box.wz.org/jsfmt): 格式化或压缩 JavaScript 代码，自动缩进并做语法检查。
- [JSON Schema 校验](https://box.wz.org/jsonschema): 用 JSON Schema 校验数据，逐条列出错误路径与原因，支持 draft-07 常用关键字。
- [HTML Meta 体检](https://box.wz.org/metachecker): 粘贴 HTML 或输入网址，检查标题、描述、canonical、OG、Twitter Card 与 robots 并给出评分。
- [RSS / Atom 校验](https://box.wz.org/feedcheck): 校验 RSS 2.0 与 Atom 1.0 订阅源格式，并预览条目列表与更新时间。
- [设备信息探测](https://box.wz.org/deviceinfo): 查看当前设备屏幕、时区、CPU 线程、内存、网络、存储、WebGL 与电池信息。
- [JSON-LD 生成器](https://box.wz.org/jsonld): 可视化生成 Schema.org 结构化数据，支持 Article、FAQ、面包屑、产品、组织等 10 种类型。
- [PHP 反序列化](https://box.wz.org/phpunserialize): 解析 PHP serialize() 字符串，支持数组、对象、引用与 UTF-8 中文，预览为 JSON 或树形结构。
- [XML 格式化 / 校验](https://box.wz.org/xmlfmt): 格式化、压缩并校验 XML，检查标签是否闭合匹配。
- [代码行数统计](https://box.wz.org/loc): 统计空白行、注释行、代码行与字符数，支持粘贴或上传源码文件。
- [ULID 生成器](https://box.wz.org/ulid): 生成按时间字典序排序的 26 位 ULID，支持批量生成与解析时间戳。
- [JWT 签名生成器](https://box.wz.org/jwtsign): 用 HS / RS / PS / ES / EdDSA 算法签发 JWT，可现场生成演示密钥对并复制公钥。
- [HTML 实时预览](https://box.wz.org/htmlpreview): 粘贴 HTML / CSS / JS 代码，在沙箱 iframe 中实时预览并切换宽度。
- [Docker Run 转 Compose](https://box.wz.org/dockercompose): 把 docker run 命令解析成 docker-compose.yml：端口、卷、环境变量、网络、资源限制与健康检查，支持多行续行与引号。
- [cURL 转代码](https://box.wz.org/curl2code): 粘贴一条 cURL 命令，解析方法、请求头、查询参数与请求体，生成 Python requests、JavaScript fetch、Node axios、Go、PHP、Java 11 代码。
- [OpenAPI / Swagger 预览](https://box.wz.org/openapi): 粘贴 OpenAPI 3.x 或 Swagger 2.0 的 JSON / YAML，按分组浏览接口、参数、示例并生成 cURL。
- [SQL 方言转换](https://box.wz.org/sqldialect): 在 MySQL / PostgreSQL / SQLite 之间转换常见 SQL 写法，并列出仍需人工确认的方言差异。

### Doc Box · 文档盒（18 件）

盒子主页: https://box.wz.org/box/doc

合并、拆分、转图片、加水印、签名与元数据。PDF 在浏览器里拆开重组，文件不离开本机。。

- [PDF 合并](https://box.wz.org/pdfmerge): 把多个 PDF 按自定义顺序合并成一个文件。
- [PDF 拆分 / 提取页面](https://box.wz.org/pdfsplit): 提取指定页码范围，或把每一页拆成独立 PDF。
- [PDF 页面管理](https://box.wz.org/pdfpages): 可视化调整页面顺序，支持旋转、删除与批量恢复。
- [PDF 转图片](https://box.wz.org/pdf2img): 把 PDF 页面渲染为 PNG / JPEG / WebP 图片，支持 ZIP 打包。
- [图片转 PDF](https://box.wz.org/img2pdf): 把多张图片合成 PDF，支持纸张尺寸、方向与边距。
- [PDF 加水印](https://box.wz.org/pdfwatermark): 给 PDF 每一页添加文字水印，支持中文、透明度与角度。
- [PDF 加页码](https://box.wz.org/pdfpagenum): 给 PDF 添加页码，支持页码格式、位置与起始数字。
- [PDF 元数据修改](https://box.wz.org/pdfmeta): 查看并修改 PDF 的标题、作者、主题、关键词等信息。
- [PDF 页面尺寸与裁剪](https://box.wz.org/pdfcrop): 调整 PDF 页面为 A4 / A3 / Letter，或按边距裁剪页面。
- [PDF 签名](https://box.wz.org/pdfsign): 上传 PDF 后手写或输入签名，并放到指定页面与位置。
- [PDF 转文本](https://box.wz.org/pdftext): 逐页提取 PDF 中的文字内容，合并或分页导出为 TXT。
- [PDF 压缩](https://box.wz.org/pdfcompress): 把 PDF 每页重新渲染成 JPEG 重建文档，可选质量、倍率与灰度，或仅清理元数据。
- [PDF 拼版 N-up](https://box.wz.org/pdfnup): 把多页 PDF 按 2 / 4 / 6 / 9 合 1 拼到一页纸上，支持 A4 横竖与间距。
- [PDF 查看器](https://box.wz.org/pdfview): 直接在浏览器中打开并阅读 PDF，支持翻页、缩放、旋转与下载。
- [HTML 转 PDF](https://box.wz.org/html2pdf): 把 HTML、Markdown 或纯文本排版成可打印页面，一键打印或另存为 PDF，支持 A4 / Letter 与页边距。
- [PDF 涂黑脱敏](https://box.wz.org/pdfredact): 在 PDF 页面上拖拽画黑框遮住敏感信息，逐页涂黑后导出纯图片 PDF，移除文字层、链接、表单与元数据。
- [PDF 表单填写](https://box.wz.org/pdfform): 读取可交互 PDF 表单，填写文本、下拉、单选与复选框后导出填写版或扁平化 PDF。
- [Markdown / HTML 转长图](https://box.wz.org/longimg): 把 Markdown 或 HTML 渲染成排版长图，支持宽度、倍率与深浅主题，可批量导出 PNG 或 ZIP。

### Daily Box · 日常盒（30 件）

盒子主页: https://box.wz.org/box/daily

计时、笔记、换算、待办、睡眠。日常里那些零碎的小事，顺手就办了。。

- [专注计时器](https://box.wz.org/timer): 25 分钟专注、5 分钟休息，给注意力上锁。
- [随手笔记](https://box.wz.org/notes): 存在浏览器里的轻笔记，自动保存、随时导出。
- [单位换算](https://box.wz.org/units): 长度、重量、温度、存储与时间即时换算。
- [时间戳转换](https://box.wz.org/time): Unix 时间戳与日期时间双向换算。
- [倒计时 / 纪念日](https://box.wz.org/countdown): 为目标日期实时倒数，支持多个常用快捷目标。
- [秒表](https://box.wz.org/stopwatch): 毫秒级计时，支持分段计次与重置。
- [待办清单](https://box.wz.org/todo): 轻量待办事项，支持添加、勾选、筛选与清除。
- [世界时钟](https://box.wz.org/worldclock): 同时查看全球 20 个城市的当地时间与昼夜状态。
- [抛硬币](https://box.wz.org/coin): 单次抛硬币或批量模拟 100 / 1000 次，统计正反面分布。
- [随机抽签](https://box.wz.org/picker): 从带权重的多行候选中随机抽取一名或多名，支持不重复抽取与导出 TXT / CSV。
- [睡眠周期计算](https://box.wz.org/sleep): 按 90 分钟睡眠周期，倒推最佳入睡或起床时间。
- [番茄钟](https://box.wz.org/pomodoro): 可调节专注与休息时长的番茄钟，自动切换阶段并记录完成轮数。
- [月历查看](https://box.wz.org/calendar): 浏览任意月份的日历，查看周数、当年进度并快速跳转到指定日期。
- [呼吸节拍训练](https://box.wz.org/breath): 4-7-8、盒式呼吸与放松呼吸三种节拍，用动画引导吸气、屏息与呼气。
- [每日打卡](https://box.wz.org/habit): 添加想坚持的小习惯，用最近 7 天格子记录并自动计算连续打卡天数。
- [在线录屏](https://box.wz.org/recorder): 录制当前标签页、窗口或整个屏幕，支持暂停与本地下载。
- [保质期计算](https://box.wz.org/shelflife): 输入生产日期与保质期，算出到期日、剩余天数与进度。
- [食物热量查询](https://box.wz.org/calories): 查询常见食物每 100g 的热量与三大营养素，支持搜索。
- [血型遗传规律](https://box.wz.org/bloodtype): 根据父母 ABO 与 Rh 血型，推算孩子可能的血型与概率。
- [亲戚关系计算](https://box.wz.org/kinship): 输入“爸爸的姐姐”这类关系链，换算成日常称呼。
- [随机名字生成](https://box.wz.org/names): 随机生成英文名、网名与古诗词灵感名字，可指定风格。
- [跨时区会议规划](https://box.wz.org/meeting): 选择多个城市时区与会议长度，一眼找出大家都在工作时间的重合时段。
- [农历万年历](https://box.wz.org/lunar): 公历与农历 1900–2099 互查，显示天干地支、生肖、节气、传统节日与宜忌参考。
- [周数 / 年进度](https://box.wz.org/weeknum): 查询日期是年内第几天、第几周、第几季度，并用进度条展示今年、本月与本周已过比例。
- [时长换算计算器](https://box.wz.org/duration): 在纳秒到年等 12 种时长单位间换算，支持两段时长加减与比较，并输出可读时长。
- [月相查询](https://box.wz.org/moonphase): 按日期计算月相、月龄与照亮比例，用像素风 Canvas 画出当晚月亮。
- [日出日落计算](https://box.wz.org/suncalc): 计算任意日期与城市的日出、日落、正午、昼长、晨昏蒙影与黄金时刻。
- [时区列表](https://box.wz.org/tzlist): 搜索 IANA 时区，查看当前时间、UTC 偏移、中文别名与夏令时状态。
- [在线闹钟](https://box.wz.org/alarm): 设置每日闹钟，到点响铃并弹出全屏提示，支持稍后 5 分钟与本地保存。
- [随机分组器](https://box.wz.org/groupgen): 把带权重的名单随机分成若干组，支持指定组数或每组人数、均衡权重，导出 TXT / CSV / JSON。

### Text Box · 文本盒（25 件）

盒子主页: https://box.wz.org/box/text

排序、去重、替换、提取、编码、花体、邮箱清洗、ASCII 艺术字。把杂乱文字整理成可以直接用的样子。。

- [行排序](https://box.wz.org/sort): 按字母、数字、长度或自然顺序重排文本行。
- [行去重](https://box.wz.org/dedupe): 删除重复行，可选忽略大小写、去空白或保留最后一条。
- [查找替换](https://box.wz.org/replace): 批量查找替换文本，支持正则、捕获组与 flags。
- [信息提取](https://box.wz.org/extract): 从文本中一键提取邮箱、URL、IP、数字、手机号与日期。
- [文本反转](https://box.wz.org/reverse): 按字符、单词或行反转文本，支持保留标点选项。
- [Slug 生成器](https://box.wz.org/slugify): 把标题转换为干净、可读的 URL Slug。
- [Lorem Ipsum](https://box.wz.org/lorem): 生成指定段落数的标准占位文本，可选输出 HTML。
- [Unicode 转义](https://box.wz.org/unicode): 文本与 \uXXXX 转义序列双向转换，支持代理对。
- [文本 ↔ 二进制](https://box.wz.org/binary): UTF-8 文本与 8 位二进制双向转换，支持分隔符。
- [文本 ↔ 十六进制](https://box.wz.org/hextext): UTF-8 文本与十六进制字节双向转换。
- [ROT13 / 凯撒密码](https://box.wz.org/rot13): 字母位移加密与解密，支持 ROT13 与自定义位移。
- [零宽字符工具](https://box.wz.org/zw): 检测、移除或插入不可见零宽字符，清理复制来的隐形文本。
- [全角半角转换](https://box.wz.org/fullhalf): 在全角与半角字符之间批量转换，支持数字、字母、标点与空格。
- [批量去空格空行](https://box.wz.org/trimlines): 批量清除行首行尾空格、合并连续空白并移除空行，整理杂乱文本。
- [行号添加与清除](https://box.wz.org/linenum): 给多行文本添加规整行号，或一键清除已有行号，可自定义分隔符与补零。
- [字符串转义还原](https://box.wz.org/stringescape): 在普通文本与转义字符串之间转换，支持换行、制表符、引号与 Unicode 转义。
- [文本转语音](https://box.wz.org/tts): 把文字朗读出来，可选音色、语速、音调与段落试听。
- [简体繁体转换](https://box.wz.org/zhconvert): 简体中文与繁体中文双向转换，支持常用地区用字习惯。
- [文字转拼音](https://box.wz.org/pinyin): 把中文转换为带声调或不带声调的拼音，可保留非中文字符。
- [火星文翻译](https://box.wz.org/mars): 普通文本与火星文互转，给聊天和签名加点年代感。
- [日文假名转换](https://box.wz.org/kana): 在平假名、片假名与罗马音之间互转，支持促音、长音与多种输入模式。
- [花体英文转换](https://box.wz.org/fancytext): 把普通英文和数字变成 25 种特殊字体：花体、哥特、双线、圆圈、上标、倒置与故障风，点一下即可复制。
- [邮箱地址清洗](https://box.wz.org/emailnorm): 批量规范化邮箱地址：去空格、转小写、清理 Gmail 点号与 + 标签，自动去重并标出无效地址。
- [ASCII 艺术字](https://box.wz.org/asciiart): 把英文与数字渲染成 ASCII 字符画横幅，内置实心、方块、轮廓、点阵、斜体与 3D 阴影等风格，可加注释前缀并下载 TXT。
- [社媒文案计数器](https://box.wz.org/caption): 统计文案字符、汉字与话题标签数量，对照 X、小红书、微博、Instagram、LinkedIn 平台参考限制，一键清理排版与整理话题标签。

### Convert Box · 转换盒（30 件）

盒子主页: https://box.wz.org/box/convert

进制、罗马数字、人民币大写、URL 编码、JSON/CSV、CSV ↔ Excel、CSV 拆分、Query 字符串。格式之间的桥，都在这一盒。。

- [进制转换](https://box.wz.org/base): 二 / 八 / 十 / 十六及 2–36 任意进制实时互转。
- [罗马数字转换](https://box.wz.org/roman): 阿拉伯数字与罗马数字双向转换，附常见年份速查。
- [人民币大写](https://box.wz.org/rmb): 把数字金额转换为规范的中文大写金额。
- [中文数字转换](https://box.wz.org/cnnums): 阿拉伯数字与中文数字（万 / 亿）双向转换。
- [URL 编解码](https://box.wz.org/urlcodec): 对 URL 或参数进行 encodeURIComponent / decode 转换。
- [HTML 实体编解码](https://box.wz.org/htmlent): 转义与还原 HTML 特殊字符与数字实体。
- [JSON ↔ CSV](https://box.wz.org/jsoncsv): JSON 对象数组与 CSV 表格双向转换，支持自定义分隔符。
- [Query ↔ JSON](https://box.wz.org/queryjson): URL 查询字符串与 JSON 对象双向转换。
- [JSON 转 Go Struct](https://box.wz.org/json2go): 根据 JSON 自动生成带 json tag 的 Go 结构体。
- [存储单位换算](https://box.wz.org/bytes): B / KB / MB / GB / TB 与 bit 之间换算，区分 1000 与 1024。
- [小数 ↔ 分数](https://box.wz.org/fraction): 小数与分数互转，自动约分并支持循环小数近似。
- [大小写 / 命名转换](https://box.wz.org/textcase): 大写、小写、标题、驼峰、蛇形、短横线等 9 种格式转换。
- [温度换算](https://box.wz.org/temperature): 在摄氏度、华氏度、开尔文与列氏度之间实时换算，并附常用温度参考。
- [CSV ↔ Markdown 表格](https://box.wz.org/csvmd): 把 CSV / TSV 数据转成 Markdown 表格，也能把 Markdown 表格还原为 CSV。
- [字母拼读转换](https://box.wz.org/nato): 把字母、数字与常用符号转成 NATO 音标拼读，适合电话与无线电沟通。
- [Base58 编解码](https://box.wz.org/base58): 使用 Bitcoin 或 Flickr 字母表对文本做 Base58 编码与解码。
- [ZIP 解压](https://box.wz.org/unzip): 在浏览器本地解压 ZIP，浏览内部文件列表、预览文本并单独下载。
- [ZIP 压缩](https://box.wz.org/zipmake): 选择或拖入多个文件，打包成 ZIP 并选择压缩级别。
- [TAR / TAR.GZ 解压](https://box.wz.org/untar): 解压 .tar、.tar.gz、.tgz 归档，查看文件列表并下载单个文件。
- [TAR / TAR.GZ 打包](https://box.wz.org/tarpack): 把多个文件打成 .tar 或 .tar.gz 归档，保留文件名与时间信息。
- [TOML ↔ JSON](https://box.wz.org/tomljson): 在 TOML 配置与 JSON 之间双向转换，支持嵌套表与 [[数组表]]。
- [JSON Lines 转换](https://box.wz.org/jsonl): 把 JSON Lines（NDJSON）与 JSON 数组、CSV 表格互转，处理日志数据。
- [INI ↔ JSON](https://box.wz.org/ini): 解析 INI / conf / properties 配置为 JSON，也能反向导出 INI 文本。
- [Base 全家桶](https://box.wz.org/basex): Base62 / Base45 / Ascii85 / Base85 / Z85 / Base91 六种编码解码合集。
- [.properties 转换](https://box.wz.org/properties): 在 Java .properties 与 JSON 之间双向转换，支持注释、续行、\uXXXX 转义与嵌套键。
- [表格格式互转](https://box.wz.org/tablex): CSV、TSV、Markdown 表格、HTML 表格与 JSON 五种格式自由互转，支持分隔符设置。
- [Gzip 压缩 / 解压](https://box.wz.org/gzip): 把文本或文件在本地做 Gzip 压缩与解压，支持 Base64 文本与 .gz 文件下载。
- [BBCode 转换](https://box.wz.org/bbcode): BBCode、HTML 与 Markdown 互转，支持标签工具栏与沙箱预览。
- [CSV ↔ Excel](https://box.wz.org/csvxlsx): CSV 与 XLSX 双向转换：CSV 自动识别数字与文本并生成标准 Excel 工作簿，XLSX 读取首个工作表导出 CSV。
- [CSV 拆分](https://box.wz.org/csvsplit): 按固定行数或指定列的唯一值把 CSV 拆成多个文件，每个分表保留表头，并打包成 ZIP 下载。

### Calc Box · 计算盒（26 件）

盒子主页: https://box.wz.org/box/calc

百分比、贷款、BMI、日期、复利、完成时间估算。能算清楚的事，先算清楚。。

- [百分比计算器](https://box.wz.org/percent): 计算百分比、占比与增减幅度，三种常见问法一次搞定。
- [贷款计算器](https://box.wz.org/loan): 计算等额本息 / 等额本金月供、总利息与还款计划。
- [BMI 计算器](https://box.wz.org/bmi): 计算身体质量指数、体型区间与健康体重范围。
- [基础代谢计算](https://box.wz.org/bmr): 估算基础代谢 BMR、每日消耗 TDEE 与三大营养素建议。
- [年龄计算器](https://box.wz.org/age): 精确计算周岁、月数、天数，并倒数下一个生日。
- [日期计算器](https://box.wz.org/datecalc): 计算两个日期相差天数，或从某天加减天数 / 周 / 月。
- [折扣计算器](https://box.wz.org/discount): 计算折扣价、节省金额，支持叠加第二件折扣。
- [小费 / AA 分账](https://box.wz.org/tip): 按账单金额、小费比例与人数计算人均应付。
- [增值税计算](https://box.wz.org/vat): 含税与不含税价格互转，支持 13% / 9% / 6% / 3% 税率。
- [工资 / 时薪换算](https://box.wz.org/salary): 月薪与日薪、时薪、年薪、分钟收入互相换算。
- [油耗 / 油费计算](https://box.wz.org/fuel): 按里程、油耗与油价计算油费、百公里成本与碳排放。
- [复利 / 定投计算](https://box.wz.org/compound): 计算一次性本金与每月定投在复利下的终值、收益与逐年明细。
- [统计摘要计算](https://box.wz.org/stats): 输入一组数字，计算平均值、中位数、四分位数、方差、标准差与极值。
- [投资回报与回本](https://box.wz.org/roi): 计算投资回报率、年化收益率、净收益与回本周期。
- [电费计算](https://box.wz.org/power): 按电器功率、每日使用时长与电价估算每日、每月和每年电费。
- [通胀与购买力](https://box.wz.org/inflation): 计算未来物价、货币购买力变化与累计通胀，查看逐年变化趋势。
- [科学计算器](https://box.wz.org/calc): 支持括号、幂运算、三角函数、对数与历史记录的科学计算器。
- [五险一金计算](https://box.wz.org/insurance): 按税前工资估算五险一金个人与公司缴纳金额及到手工资。
- [工作日计算器](https://box.wz.org/bizdays): 计算两个日期间的工作日天数，或从某天起加减 N 个工作日，支持自定义节假日。
- [手续费 / 到账计算器](https://box.wz.org/fee): 按费率与固定费计算实际到账金额或反推应扣金额，内置 PayPal / Stripe 等预设。
- [IBAN 校验与格式化](https://box.wz.org/iban): 校验国际银行账号 IBAN 是否正确，并按国家分组格式化，内置约 80 国长度表。
- [汇率换算](https://box.wz.org/currency): 按实时汇率换算全球主要货币，支持离线缓存与手动调整汇率。
- [完成时间估算](https://box.wz.org/eta): 输入总量、已完成量、速度与开始时间，估算剩余耗时、预计完成时刻和进度，适合下载、打印与批量任务。
- [个税计算器](https://box.wz.org/tax): 按累计预扣法计算工资薪金每月个税与到手收入，展示全年逐月明细，并对比年终奖单独计税与并入综合所得。
- [房贷提前还款对比](https://box.wz.org/prepay): 对比等额本息 / 等额本金提前还款的两种方案：缩短期限或减少月供，算清节省利息。
- [油电用车成本对比](https://box.wz.org/autocost): 按购车价、油价、电价与年里程对比燃油、混动、纯电的总拥有成本与回本线。

### Web Box · 站长盒（19 件）

盒子主页: https://box.wz.org/box/web

robots.txt、Meta、UTM、Sitemap、OG 预览、占位图、压缩与 HTTP 速查。做站点时顺手能用的零件。。

- [robots.txt 生成](https://box.wz.org/robots): 可视化配置爬虫规则、Sitemap 与抓取延迟，生成 robots.txt。
- [Meta / SEO 标签生成](https://box.wz.org/meta): 生成 title、description、robots、canonical、OG 与 Twitter 标签。
- [UTM 链接生成](https://box.wz.org/utm): 为推广链接添加 source / medium / campaign 等 UTM 参数。
- [Sitemap 生成](https://box.wz.org/sitemapgen): 把网址列表转成标准 sitemap.xml，支持优先级与更新频率。
- [OG 卡片预览](https://box.wz.org/opengraph): 填写标题、描述、图片与站点名，实时预览社交分享卡片。
- [SVG 占位图生成](https://box.wz.org/placeholder): 自定义宽高、颜色、文字与圆角，生成轻量 SVG 占位图。
- [Apache 重定向规则](https://box.wz.org/htaccess): 生成 301 / 302 重定向、强制 HTTPS 与统一 www 的 .htaccess 规则。
- [HTML 压缩](https://box.wz.org/htmlmin): 移除注释与多余空白，压缩 HTML 并对比体积。
- [CSS 压缩](https://box.wz.org/cssmin): 压缩 CSS 注释与空白，显示压缩前后体积与比例。
- [HTTP 状态码速查](https://box.wz.org/httpstatus): 按类别搜索 1xx–5xx 常见状态码含义与使用场景。
- [MIME 类型速查](https://box.wz.org/mime): 按扩展名或名称搜索常见文件的 Content-Type。
- [Linux 权限计算器](https://box.wz.org/chmod): 勾选读写执行权限，换算八进制与 chmod 命令。
- [SPF / DMARC 生成](https://box.wz.org/spf): 按域名与发信服务生成 SPF TXT 记录与 DMARC 策略记录。
- [重定向规则生成](https://box.wz.org/redirects): 输入旧路径与目标地址，生成 .htaccess、_redirects、Nginx 与 Vercel 规则。
- [security.txt 生成](https://box.wz.org/securitytxt): 生成符合 RFC 9116 的 security.txt 安全联系信息文件。
- [嵌入代码生成](https://box.wz.org/embed): 为 iframe、视频、地图或自定义内容生成响应式嵌入代码。
- [CSP 策略生成器与解析](https://box.wz.org/csp): 可视化拼装 Content-Security-Policy，解析已有策略并标出 unsafe-inline、通配符等风险指令。
- [重定向规则测试器](https://box.wz.org/redirtest): 粘贴 _redirects 或 Nginx rewrite / return 规则，输入样例路径逐条测试命中的目标地址。
- [PWA Manifest 检查器](https://box.wz.org/manifestcheck): 校验 manifest.json 的必填字段、图标尺寸、主题色、显示模式与 start_url，并预览安装卡片。

### Safe Box · 安全盒（26 件）

盒子主页: https://box.wz.org/box/safe

密码、UUID、HMAC、AES、TOTP、bcrypt、BIP39、文件哈希。敏感操作尽量留在本机完成。。

- [密码生成器](https://box.wz.org/password): 使用安全随机源生成高强度密码，可调长度与字符集。
- [密码强度检测](https://box.wz.org/passstrength): 评估密码熵值、预估破解时间并给出改进建议。
- [UUID 生成器](https://box.wz.org/uuid): 批量生成 UUID v4，支持大小写、去横线与花括号格式。
- [随机数与随机串](https://box.wz.org/random): 生成安全随机整数、随机字符串或十六进制密钥。
- [序列号生成器](https://box.wz.org/serial): 按分组与字符集批量生成兑换码、邀请码或许可证密钥。
- [HMAC 计算](https://box.wz.org/hmac): 使用密钥计算 HMAC-SHA1 / 256 / 384 / 512 签名。
- [AES 加解密](https://box.wz.org/aes): 基于口令的 AES-GCM 文本加密与解密，密文自带盐与 IV。
- [TOTP 动态口令](https://box.wz.org/totp): 输入 Base32 密钥生成 6 / 8 位动态验证码与倒计时。
- [Base32 编解码](https://box.wz.org/base32): RFC 4648 Base32 文本编解码，可选保留填充符。
- [MD5 计算](https://box.wz.org/md5): 本地计算文本的 MD5 摘要，支持大小写输出。
- [古典密码](https://box.wz.org/cipher): 凯撒、ROT13、Atbash 与维吉尼亚密码的加密和解密。
- [文件哈希校验](https://box.wz.org/filehash): 选择本地文件计算 SHA-1 / 256 / 512 摘要并对比校验值，同时做文件头体检：识别真实类型、判断扩展名是否一致并提供十六进制预览。
- [CRC32 校验工具](https://box.wz.org/crc32): 计算文本的 CRC32、Adler32 与 Fletcher-16 校验值。
- [XOR 加解密](https://box.wz.org/xor): 使用自定义密钥对文本做 XOR 运算，输出十六进制、Base64 或文本。
- [Luhn 卡号校验](https://box.wz.org/luhn): 用 Luhn 算法校验银行卡号，识别常见卡组织并计算校验位。
- [PEM 证书解析](https://box.wz.org/pem): 解析 X.509 PEM 证书的版本、序列号、颁发者、主体、有效期、SAN 与扩展，可导出到期日历 .ics。
- [多哈希计算器](https://box.wz.org/hashall): 一次算出文本或文件的 MD5、SHA-1、SHA-256、SHA-384、SHA-512、SHA3-256、SHA3-512、CRC32、Adler-32。
- [Basic Auth 生成器](https://box.wz.org/basicauth): 生成或解析 HTTP Basic Authorization Header，支持 UTF-8 中文用户名密码。
- [htpasswd 生成器](https://box.wz.org/htpasswd): 生成 Apache htpasswd 条目，支持 $apr1$（MD5-crypt）与 {SHA} 算法。
- [RSA 密钥对生成](https://box.wz.org/rsakey): 使用 Web Crypto 在本地生成 2048 / 3072 / 4096 位 RSA 密钥对，导出 PKCS#8 / SPKI PEM。
- [扩展哈希计算器](https://box.wz.org/hashx): 一次计算 SHA-224/384/512、SHA3、Keccak-256、RIPEMD-160、BLAKE2b、xxHash 与 CRC32。
- [Bcrypt 哈希与校验](https://box.wz.org/bcrypt): 生成 bcrypt 密码哈希（可调 cost）并校验明文与哈希是否匹配，适合验证账号系统与密码存储。
- [BIP39 助记词](https://box.wz.org/bip39): 生成 12 / 15 / 18 / 21 / 24 词 BIP39 助记词，支持英文与简体中文词库、熵互转、助记词校验与种子派生。
- [身份证号码校验](https://box.wz.org/idcard): 校验 18 位中国大陆居民身份证号码：地区代码、出生日期、性别与校验位，支持旧版 15 位升 18 位。
- [SRI 哈希生成器](https://box.wz.org/sri): 为外部 JS / CSS 生成 SHA-256 / SHA-384 / SHA-512 的 Subresource Integrity 哈希与完整标签。
- [Ed25519 / X25519 密钥对](https://box.wz.org/edkey): 在浏览器本地生成 Ed25519 或 X25519 密钥对，导出 OpenSSH 公钥、PEM 与 JWK 格式。

### Design Box · 设计盒（39 件）

盒子主页: https://box.wz.org/box/design

颜色、配色、对比度、图表、图片压缩、头像裁剪、拼贴、滤镜、边框、水印与对比、Favicon、阴影与字体搭配。界面与数据展示的小工具。。

- [颜色转换器](https://box.wz.org/color): HEX、RGB、HSL、HSV 互转，附带取色器与色块预览。
- [配色方案生成](https://box.wz.org/palette): 从一个主色生成互补、类似、三角色与明暗色阶。
- [对比度检测](https://box.wz.org/contrast): 计算前景色与背景色的对比度，检查 WCAG AA / AAA 达标情况。
- [PX / REM 换算](https://box.wz.org/pxrem): 在 px 与 rem 之间互相换算，并列出常用字号对照表。
- [宽高比计算](https://box.wz.org/aspect): 化简宽高比，按比例推算尺寸并速查常见分辨率。
- [图片转 Base64](https://box.wz.org/image2base64): 把图片转成 Data URL，并生成 img 标签或 CSS 背景代码。
- [图片压缩缩放](https://box.wz.org/imgresize): 在浏览器里缩放、压缩并转换图片格式，前后体积对比。
- [Favicon 生成](https://box.wz.org/favicon): 从一张图片生成 16–512px 多种尺寸的 PNG 图标。
- [CSS 阴影生成](https://box.wz.org/shadow): 可视化调节偏移、模糊、扩散与颜色，生成 box-shadow 代码。
- [字体搭配速查](https://box.wz.org/fontpair): 精选中文 / 英文标题与正文字体组合，预览并复制 CSS。
- [CSS 圆角生成器](https://box.wz.org/radius): 可视化调节四个角的圆角大小，实时预览并复制 border-radius 代码。
- [CSS 滤镜生成器](https://box.wz.org/cssfilter): 滑动调节亮度、对比度、饱和度、模糊与色相等滤镜，实时预览并生成 CSS。
- [CSS 背景纹理](https://box.wz.org/pattern): 生成点阵、网格、条纹、棋盘格等纯 CSS 背景纹理与对应代码。
- [响应式字号计算](https://box.wz.org/clamp): 根据最小/最大字号与视口范围，生成线性缩放的 CSS clamp() 代码。
- [图片格式转换](https://box.wz.org/imgconvert): 在 JPG、PNG、WebP 之间转换，支持保留尺寸与质量调节。
- [图片裁剪旋转](https://box.wz.org/imgcrop): 拖拽选区裁剪图片，支持旋转、翻转与比例预设。
- [九宫格切图](https://box.wz.org/grid9): 把图片切成 3×3 九宫格或自定义网格，支持 ZIP 下载。
- [图片转字符画](https://box.wz.org/img2ascii): 把图片转换为 ASCII 或方块字符画，可复制或下载文本。
- [图片像素化](https://box.wz.org/pixelate): 把图片变成复古像素风，块大小与色阶可调，导出 PNG。
- [二维码美化](https://box.wz.org/qrstyle): 自定义二维码颜色、圆点风格与中心文字，导出高清 PNG。
- [二维码扫描](https://box.wz.org/qrscan): 上传或拖入二维码图片，在本地识别内容并判断类型。
- [二维码名片](https://box.wz.org/qrcard): 填写姓名、电话、邮箱与公司，生成可扫码保存的联系人名片。
- [GIF 分解](https://box.wz.org/gifsplit): 把 GIF 拆成逐帧 PNG，支持预览并打包下载全部帧。
- [GIF 合成](https://box.wz.org/gifmake): 把多张图片合成为 GIF 动图，支持帧间隔、循环与尺寸设置。
- [表情包制作](https://box.wz.org/meme): 上传图片添加上下文字，支持字号、描边与颜色调节。
- [SVG 转 PNG](https://box.wz.org/svg2png): 粘贴或上传 SVG 源码，按倍率或指定宽高栅格化为 PNG，可选透明或纯色背景。
- [条形码生成](https://box.wz.org/barcode): 生成 EAN-13、EAN-8 与 UPC-A 商品条形码，自动补校验位并导出 PNG。
- [纯色背景抠图](https://box.wz.org/chromakey): 点击吸取或指定背景色，按容差与边缘过渡抠成透明 PNG，或替换成新背景色。
- [图片局部打码](https://box.wz.org/imgblur): 上传图片并拖动框选区域，做像素马赛克或高斯模糊，支持连续打码、撤销与导出。
- [EXIF 元数据查看](https://box.wz.org/exif): 读取 JPEG 的相机、镜头、曝光、拍摄时间与 GPS 信息，并可重编码清除元数据下载。
- [图片主色板提取](https://box.wz.org/imgpalette): 上传图片自动提取主色调色板，显示 HEX / RGB 与占比，可复制 CSS 或导出 JSON。
- [图表生成器](https://box.wz.org/chart): 粘贴 CSV / 表格数据，生成柱状图、条形图、折线图、面积图、饼图、环形图、散点图、雷达图与漏斗图，可导出 SVG / PNG。
- [图片加水印](https://box.wz.org/imgwatermark): 给图片添加文字水印：字号、颜色、透明度、旋转、九宫格定位或平铺密度，支持导出 PNG / JPG。
- [图片对比](https://box.wz.org/imgcompare): 用滑块、并排或叠加方式对比两张图片，查看尺寸与体积，一键交换并导出对比图。
- [圆形头像制作](https://box.wz.org/avatar): 上传照片裁剪成圆形、圆角或方形头像，拖动缩放取景，可加描边与底色，导出 256 / 512 / 1024 PNG。
- [图片拼贴](https://box.wz.org/imgcollage): 把多张图片拼成网格、横向等高或纵向等宽拼贴画，设置列数、间距、圆角与背景色，导出 PNG / JPG。
- [图片滤镜工作台](https://box.wz.org/imgfilter): 用 8 组预设与亮度、对比度、饱和度、色相、模糊、锐化滑杆给照片加滤镜，实时预览并导出 PNG / JPG。
- [图片加边框](https://box.wz.org/imgborder): 给照片添加纯色边框、圆角边框、拍立得白边（可写说明文字）或双线相框，调整边宽与颜色，导出 PNG / JPG。
- [社媒封面生成](https://box.wz.org/socialcover): 按 OG、微信公众号、小红书、微博、Story、YouTube 等尺寸制作封面图，支持上传背景图、标题副标题、字体、配色与 PNG / JPEG 导出。

### Ref Box · 速查盒（15 件）

盒子主页: https://box.wz.org/box/ref

ASCII、键码、Git、正则、DNS、HTML、CSS、国家代码。不用死记，需要时搜一下。。

- [ASCII 码表](https://box.wz.org/ascii): 完整 0–127 ASCII 字符表，支持搜索、进制换算与点击复制。
- [键盘键码速查](https://box.wz.org/keycodes): 按下任意键查看 event.key / code / keyCode，并附常用键位表。
- [Git 命令速查](https://box.wz.org/git): 按场景整理常用 Git 命令，支持搜索与单条复制。
- [正则表达式速查](https://box.wz.org/regexref): 常用正则元字符、量词与实战模式速查，语法可复制。
- [DNS 记录类型](https://box.wz.org/dnsref): A、AAAA、CNAME、MX、TXT 等常见 DNS 记录类型说明。
- [HTML 标签速查](https://box.wz.org/htmltags): 按功能搜索常用 HTML 标签、语义说明与代码示例。
- [CSS 属性速查](https://box.wz.org/cssprops): 常用 CSS 属性、取值与示例速查。
- [国家地区代码速查](https://box.wz.org/country): 搜索国家 / 地区的 ISO2、ISO3、电话区号与货币代码。
- [HTTP 头字段速查](https://box.wz.org/httphead): 常用 HTTP 请求头、响应头与安全头的含义、示例与分类速查。
- [CSS 命名颜色速查](https://box.wz.org/csscolor): 完整 CSS 颜色名、十六进制与 RGB 值速查，带色块预览与点击复制。
- [常见顶级域名速查](https://box.wz.org/tld): 常见通用、国家与新兴顶级域名（TLD）的含义与使用场景速查。
- [Linux 命令速查](https://box.wz.org/unixcmd): 按文件、权限、网络、磁盘、进程等分类整理常用 Linux 命令。
- [元素周期表](https://box.wz.org/periodic): 可交互的 118 种化学元素周期表，支持搜索与元素详情。
- [字帖生成](https://box.wz.org/zitie): 输入汉字生成田字格 / 米字格练字帖，可下载 PNG 或打印。
- [CIDR 速查表](https://box.wz.org/cidrref): IPv4 /0–/32 与 IPv6 常用前缀的掩码、可用主机数、网段大小速查表。

### Fun Box · 趣味盒（27 件）

盒子主页: https://box.wz.org/box/fun

答案之书、决定转盘、虚拟钢琴、赛博木鱼、像素画板、生命游戏，还有一堆无用但快乐的小玩具。摸鱼时打开，顺手也能玩出点灵感。。

- [答案之书](https://box.wz.org/answers): 精装书本造型：默念问题翻开封面，在扉页写下此刻的问题，再翻一页得到带编号的中英双语短答。
- [决定转盘](https://box.wz.org/wheel): 把纠结的选项交给转盘：支持自定义候选、保存常用清单、减速动画与合成咔哒音效。
- [骰子模拟器](https://box.wz.org/dice): 3D 骰子支持 D4–D100 多面骰与多颗骰子，带合成掷骰音效，自动汇总点数与历史。
- [博饼模拟器](https://box.wz.org/bobing): 闽南中秋博饼：六颗 3D 骰子落入瓷碗轮流开博，带合成掷骰音效与中奖提示音，63 份会饼自动计分，支持多人互动与一键博完。
- [赛博木鱼](https://box.wz.org/muyu): 敲一下功德 +1，带连击计数、漂浮像素动画与可静音合成木鱼声。
- [程序员黄历](https://box.wz.org/almanac): 按当天日期生成宜忌、幸运色、幸运端口与今日签文，同一天刷新结果一致。
- [像素画板](https://box.wz.org/pixelpad): 在 8×8、16×16、32×32 点阵上画像素画，支持撤销、示例与导出 PNG / SVG。
- [生命游戏](https://box.wz.org/life): 康威细胞自动机：选一个经典图案，看像素方块自己繁衍、迁徙与湮灭。
- [反应速度测试](https://box.wz.org/reaction): 等屏幕从红变绿的一瞬间点击，测出毫秒级反应速度与最佳记录。
- [打字速度测试](https://box.wz.org/typing): 随机英文单词、代码片段或中文句子，实时计算 WPM、准确率与键盘手感。
- [人生进度条](https://box.wz.org/lifebar): 输入出生年月，用像素方格画出一生进度、今年已过与距离退休的时间。
- [摩尔斯发报机](https://box.wz.org/telegraph): 把文字转成摩尔斯电码，用蜂鸣器与闪光灯模拟嘀-哒发报，也能手动按电键。
- [废话生成器](https://box.wz.org/nonsense): 用互联网黑话、职场周报、学术装腔与废话文学模板，一键生成像模像样的段落。
- [标题党改写器](https://box.wz.org/clickbait): 输入主题，自动改写出震惊体、公众号、小红书、学术装腔与朋友圈标题。
- [随机盲盒](https://box.wz.org/blindbox): 打开一只像素盲盒，从 120 个本地任务里抽到今日份的小挑战、脑洞、放松许可或社交任务，开盒带合成音效。
- [像素猜拳](https://box.wz.org/rps): 重绘的拟真手势猜拳：石头、剪刀、布，支持人机对战和双人本地轮流出拳，记录连胜、胜率与历史对局。
- [像素翻牌配对](https://box.wz.org/memory): 翻开 4×4（8 对）或 6×6（18 对）像素卡牌，记住位置，用最少步数配对全部图案。
- [像素贪吃蛇](https://box.wz.org/snake): 方向键、WASD 或屏幕方向键操控像素蛇，吃到果实变长，别撞墙。
- [2048 像素版](https://box.wz.org/game2048): 滑动合并相同数字，从 2 一路合成 2048，支持键盘、屏幕方向键与滑动。
- [颜文字表情库](https://box.wz.org/kaomoji): 按情绪分类的 80 条颜文字，支持搜索、分类筛选、一键复制与随机抽取。
- [夸夸生成器](https://box.wz.org/praise): 输入名字和想夸的点，生成不重样的真诚轻夸或彩虹屁。
- [像素打地鼠](https://box.wz.org/whack): 限时打地鼠：看准冒出头的像素地鼠，点中得分并累积连击。
- [手持弹幕 LED](https://box.wz.org/led): 输入文字生成全屏滚动 LED 弹幕，支持颜色、速度与字号。
- [Emoji 表情选择器](https://box.wz.org/emoji): 按分类与中文关键词搜索 Emoji，点击复制并拼成组合，记录最近使用。
- [虚拟钢琴](https://box.wz.org/piano): 两八度可弹奏的 Web Audio 合成钢琴：支持电脑键盘与触屏、4 种音色、延音、八度切换和三首示范曲。
- [分级榜制作](https://box.wz.org/tierlist): 用 S / A / B / C / D 分级行给文字或图片条目排名，支持自定义分级、拖拽或点选移动、导出 PNG 榜单与工程 JSON。
- [像素色卡与找不同](https://box.wz.org/colorcard): 生成复古像素风五色色卡并导出 PNG，或玩 5×5 色块找不同小游戏刷新最高分。

### Media Box · 影音盒（8 件）

盒子主页: https://box.wz.org/box/media

音频剪辑合并、格式互转、字幕转换、视频静音 / 旋转 / 变速，以及截帧与 GIF。影音处理都放在本机完成，文件不上传。。

- [音频转 WAV](https://box.wz.org/aud2wav): 把 MP3 / M4A / OGG 等音频解码并重新导出为 16-bit PCM WAV，支持裁剪区间、采样率与单声道。
- [音视频信息查看](https://box.wz.org/mediainfo): 读取音视频文件的时长、分辨率、宽高比、帧率与码率，音频可绘制波形图并查看解码采样率与声道数，可导出 JSON。
- [视频截帧](https://box.wz.org/vidframe): 在时间轴上挑选画面，把视频指定时刻的帧导出为 PNG 或 JPEG 图片。
- [视频转 GIF](https://box.wz.org/vid2gif): 截取视频的一小段（最多 10 秒），设置帧率、宽度与循环，在本地编码为 GIF 动图。
- [音频剪辑与合并](https://box.wz.org/audioedit): 裁剪音频片段、合并多段音频、调整音量与整体淡入淡出，可导出 WAV 或 MP3。
- [音频格式转换](https://box.wz.org/audioconv): 在 WAV / MP3 / OGG / AAC 等常见音频格式之间互转，可调码率与采样率，浏览器本地编码。
- [字幕格式转换](https://box.wz.org/subconv): SRT / WebVTT / ASS / SSA 字幕互相转换，保留时间轴与样式，可预览与下载。
- [视频静音旋转变速](https://box.wz.org/vidtransform): 快速给视频静音、旋转画面或调整播放速度，浏览器本地重录并导出 WebM。

## 使用约定

- 全站免登录、无注册墙、无使用次数限制。
- 每件工具都是独立页面与极简网址，可直接收藏或分享。
- 本地工具不会上传输入内容；联网工具由浏览器直接请求公开接口。
- 首页支持工具名、拼音首字母与别名搜索，按 / 或 Ctrl+K 打开全局命令面板。
```
