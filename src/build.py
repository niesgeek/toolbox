#!/usr/bin/env python3
"""Static site generator for the CFI Toolbox site.

Reads catalog.json, prerenders every page (home / tools index / box pages /
332 tool pages / prose pages) into ../dist, copies assets, and emits
sitemap.xml, robots.txt, site.webmanifest and a service worker.
Pure stdlib:  python3 build.py
"""
import hashlib
import html
import json
import shutil
from pathlib import Path

SRC = Path(__file__).resolve().parent
DIST = SRC.parent / "dist"
VERSION = "1.3.2"
SITE_NAME = "CFI 百宝箱"
SITE_DOMAIN = "CFI.CCWU.CC"
SITE_URL = "https://cfi.ccwu.cc"

BOXES = json.loads((SRC / "catalog.json").read_text(encoding="utf-8"))
ALL_TOOLS = [(b, t) for b in BOXES for t in b["tools"]]
TOTAL = len(ALL_TOOLS)
DONE = sum(1 for _, t in ALL_TOOLS if t["done"])

# which JS bundle implements each slug (only for the 60 finished tools)
BUNDLES = {}
for name, slugs in {
    "tools-net": "ip dns speed ua cidr urlparse port",
    "tools-text": "chat clean tokens wordcount markdown sort dedupe replace extract slugify",
    "tools-dev": "json base64 qr hash regex jwt cron yamljson html2md",
    "tools-daily": "pdfmerge pdfsplit timer notes units time countdown todo aud2wav",
    "tools-calc": "base roman rmb urlcodec bytes textcase percent loan bmi datecalc compound",
    "tools-misc": "robots meta utm password uuid random aes totp color palette contrast ascii keycodes wheel",
    "tools-net2": "ipv6 hdr rdap ipv4 subnet cidrmerge dnslookup ptr randomip transfer range2cidr harview hdrcmp",
    "tools-ai2": "prompt promptlib diff freq read keywords summary outline redact",
    "tools-web2": "sitemapgen opengraph placeholder htaccess htmlmin cssmin httpstatus mime chmod spf redirects securitytxt embed csp redirtest manifestcheck",
    "tools-safe2": "passstrength serial hmac base32 md5 cipher filehash crc32 xor luhn pem hashall basicauth htpasswd rsakey hashx bcrypt bip39 idcard sri edkey",
    "tools-ref": "git regexref dnsref htmltags cssprops country httphead csscolor tld unixcmd periodic zitie cidrref",
    "tools-media": "mediainfo vidframe vid2gif audioedit audioconv subconv vidtransform",
    "tools-dev2": "xmljson sqlfmt jsonpath mock json2ts htmlfmt cssfmt jsondiff envparse hello jsfmt jsonschema metachecker",
    "tools-dev3": "feedcheck deviceinfo jsonld phpunserialize xmlfmt loc ulid jwtsign htmlpreview dockercompose curl2code openapi sqldialect",
    "tools-doc": "pdfpages pdf2img img2pdf pdfwatermark pdfpagenum pdfmeta pdfcrop pdfsign pdftext pdfcompress pdfnup pdfview html2pdf pdfredact pdfform longimg",
    "tools-daily2": "stopwatch worldclock coin picker sleep pomodoro calendar breath habit recorder shelflife calories",
    "tools-daily3": "bloodtype kinship names meeting lunar weeknum duration moonphase suncalc tzlist alarm groupgen",
    "tools-text2": "reverse lorem unicode binary hextext rot13 zw fullhalf trimlines linenum stringescape tts zhconvert pinyin mars kana fancytext emailnorm asciiart caption",
    "tools-convert2": "cnnums htmlent jsoncsv queryjson json2go fraction temperature csvmd nato base58 unzip zipmake",
    "tools-convert3": "untar tarpack tomljson jsonl ini basex properties tablex gzip bbcode csvxlsx csvsplit",
    "tools-calc2": "bmr age discount tip vat salary fuel stats roi power inflation calc insurance bizdays fee iban currency eta tax prepay autocost",
    "tools-design2": "pxrem aspect image2base64 imgresize favicon shadow fontpair radius cssfilter pattern clamp imgconvert imgcrop",
    "tools-design3": "grid9 img2ascii pixelate qrstyle qrscan qrcard gifsplit gifmake meme svg2png barcode chromakey",
    "tools-design4": "imgblur exif imgpalette chart imgwatermark imgcompare avatar imgcollage imgfilter imgborder socialcover",
    "tools-fun2": "answers dice bobing muyu almanac pixelpad life reaction typing lifebar telegraph nonsense clickbait",
    "tools-fun3": "blindbox rps memory snake game2048 kaomoji praise whack led emoji piano tierlist colorcard",
}.items():
    for s in slugs.split():
        BUNDLES[s] = name
VENDOR = {"qr": ["qrcode.js"], "pdfmerge": ["pdf-lib.min.js"], "pdfsplit": ["pdf-lib.min.js"],
          "audioconv": ["lame.min.js"], "audioedit": ["lame.min.js"], "vid2gif": ["omggif.js"],
          **{s: ["pdf-lib.min.js", "pdf.min.js", "jszip.min.js"] for s in
             "pdfpages pdf2img img2pdf pdfwatermark pdfpagenum pdfmeta pdfcrop pdfsign pdftext pdfcompress pdfnup pdfview html2pdf pdfredact pdfform".split()},
          "longimg": ["html2canvas.min.js", "jszip.min.js"],
          "unzip": ["jszip.min.js"], "zipmake": ["jszip.min.js"],
          "csvxlsx": ["xlsx.mini.min.js"],
          "qrstyle": ["qrcode.js"], "qrcard": ["qrcode.js"], "qrscan": ["jsQR.js"],
          "barcode": ["JsBarcode.all.min.js"],
          "gifsplit": ["omggif.js", "jszip.min.js"], "gifmake": ["omggif.js"],
          "grid9": ["jszip.min.js"], "imgcollage": ["jszip.min.js"]}

esc = html.escape

ONLINE_SLUGS = set("ip dns speed rdap dnslookup chat metachecker feedcheck".split())


def box_stats(box):
    online = sum(1 for t in box["tools"] if t["slug"] in ONLINE_SLUGS)
    return len(box["tools"]) - online, online


def pixel(slug):
    return f'<span data-pixel="{esc(slug)}"></span>'


def tool_row(box, tool, idx=0):
    return f"""<div class="tool-row" data-tool="{tool['slug']}" data-box="{box['id']}">
<a class="tool-open" href="/{tool['slug']}/">
<span class="tool-idx">{idx + 1:02d}</span>
<span class="tool-info"><span class="tool-name">{esc(tool['name'])}</span>
<span class="tool-desc">{esc(tool['desc'])}</span></span>
<span class="tool-arrow">↗</span></a>
<button class="tool-star" data-star="{tool['slug']}" aria-label="收藏 {esc(tool['name'])}">☆</button>
</div>"""


def header():
    return f"""<a class="skip-link" href="#main">跳到主要内容</a>
<header class="site-header"><div class="header-inner">
<a class="brand" href="/" aria-label="{SITE_DOMAIN} 首页">
<span class="logo-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg></span>
<span class="brand-text"><span class="brand-name"><span class="brand-box">CFI</span>.CCWU.CC</span>
<span class="brand-sub">CFI TOOLBOX</span></span></a>
<nav class="main-nav">
<a href="/#boxes">工具盒子</a><a href="/tools/">全部工具</a><a href="/#why">为什么是盒子</a>
<a href="/about/">关于盒子</a><a href="/contact/">联系我们</a>
</nav>
<div class="header-actions">
<button class="cmd-trigger" id="cmdTrigger" type="button">⌕ <span class="cmd-trigger-text">搜索工具</span> <kbd>Ctrl K</kbd></button>
<button class="theme-toggle" id="themeToggle" type="button" aria-label="切换主题">◐ <span class="theme-toggle-label">AUTO</span></button>
<span class="header-status"><span class="status-dot"></span>{TOTAL} TOOLS ONLINE</span>
<a class="btn btn-primary btn-sm header-cta" href="/#boxes">打开百宝箱 ↓</a>
</div></div></header>"""


def footer():
    half = (len(BOXES) + 1) // 2
    box_links = ('<div class="footer-boxes"><div>' + "\n".join(
        f'<a href="/box/{b["id"]}/">{b["en"]} · {b["zh"]}</a>' for b in BOXES[:half]) +
        '</div><div>' + "\n".join(
        f'<a href="/box/{b["id"]}/">{b["en"]} · {b["zh"]}</a>' for b in BOXES[half:]) + '</div></div>')
    return f"""<footer class="site-footer"><div class="container">
<div class="footer-grid">
<div class="footer-brand">
<a class="brand" href="/"><span class="logo-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg></span>
<span class="brand-text"><span class="brand-name"><span class="brand-box">CFI</span>.CCWU.CC</span>
<span class="brand-sub">CFI TOOLBOX</span></span></a>
<p>一只装着小工具的盒子。轻量、克制、打开即用。</p>
<p>绝大多数工具在浏览器本地处理；联网查询由浏览器直连公开接口。</p>
</div>
<div class="footer-col"><h4>EXPLORE</h4>
<a href="/#boxes">按盒子浏览</a><a href="/tools/">全部工具索引（{TOTAL}）</a>
<a href="/#why">为什么是盒子</a><a href="/about/">关于我们</a>
<a href="/contact/">联系我们 / 反馈</a><a href="/support/">赞赏 <span class="heart">♥</span> · Buy Me a Coffee</a></div>
<div class="footer-col"><h4>THE BOXES</h4>{box_links}</div>
<div class="footer-col"><h4>THE BOX</h4>
<div class="footer-meta">v{VERSION} / 2026<br>{TOTAL} 件工具 · {len(BOXES)} 只盒子<br>免登录 · 本地优先</div>
<a href="/backup/">本地数据备份 / 迁移</a>
<a href="mailto:hello@cfi.ccwu.cc">联系 · hello@cfi.ccwu.cc</a></div>
</div>
<div class="footer-bottom">
<span>© 2026 {SITE_DOMAIN} · {SITE_NAME}</span>
<span class="links"><a href="/about/">关于我们</a><a href="/privacy/">隐私政策</a>
<a href="/terms/">服务条款</a><a href="/contact/">联系我们</a><a href="/support/">赞赏 <span class="heart">♥</span></a></span>
<span class="footer-slogan">OPEN. PICK. DONE.</span>
<a class="btn btn-ghost btn-sm" href="#top">回到顶部 ↑</a>
</div></div></footer>
<div class="cmdk" id="cmdk" hidden>
<div class="cmdk-backdrop" data-cmdk-close></div>
<div class="cmdk-dialog" role="dialog" aria-modal="true" aria-label="搜索工具">
<div class="cmdk-search"><span aria-hidden="true">⌕</span>
<input id="cmdkInput" type="text" placeholder="搜索工具…支持拼音 / 首字母 / 别名" autocomplete="off">
<kbd>ESC</kbd></div>
<div class="cmdk-list" id="cmdkList"></div>
<div class="cmdk-foot"><span>↑↓ 选择 · Enter 打开 · Esc 关闭</span><span id="cmdkCount"></span></div>
</div></div>
<div class="toast" id="toast" role="status"></div>"""


def page(title, desc, body, path="/", extra_scripts="", jsonld=""):
    return f"""<!DOCTYPE html>
<html lang="zh-CN" data-theme="light" data-theme-pref="auto">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{SITE_URL}{path}">
<meta name="theme-color" content="#F4F5F3">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{SITE_DOMAIN}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{SITE_URL}{path}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="manifest" href="/site.webmanifest">
<script src="/assets/js/theme-init.js?v={VERSION}"></script>
<link rel="stylesheet" href="/assets/css/styles.css?v={VERSION}">
{jsonld}
</head>
<body id="top">
{header()}
<main id="main">
{body}
</main>
{footer()}
<script src="/assets/js/catalog.js?v={VERSION}" defer></script>
<script src="/assets/js/toolkit.js?v={VERSION}" defer></script>
{extra_scripts}
<script src="/assets/js/app.js?v={VERSION}" defer></script>
</body>
</html>
"""


FAQ_HOME = [
    ("CFI.CCWU.CC 是什么？",
     f"一只装着 <strong>{TOTAL} 件小工具</strong>的在线百宝箱，分成 Net Box、AI Box、Dev Box、Daily Box 等 <strong>{len(BOXES)} 只小盒子</strong>。所有工具免登录、即开即用，覆盖网络诊断、开发调试、PDF 文档、文本处理、格式转换、计算、设计、安全、影音处理与趣味解压。"),
    ("使用需要注册或付费吗？",
     "不需要。没有注册墙、没有次数限制；<strong>星标收藏与最近使用只保存在你自己的浏览器里</strong>（localStorage），清除站点数据即可清空。"),
    ("我输入的内容会被上传到服务器吗？",
     "绝大多数工具在浏览器里<strong>本地完成</strong>，文本、密码、密钥与文件不会上传。只有 IP 查询、DNS 检测、网络测速等在线查询会由浏览器直接请求公开接口。"),
    ("手机上可以使用吗？",
     "可以。全站响应式布局，390px 宽的手机屏幕也能正常使用；表格、代码与长文本类工具建议横屏或使用桌面端。"),
    ("怎么最快找到想要的工具？",
     "在搜索框输入工具名、<strong>拼音全拼、首字母或别名</strong>即可，例如 <code>erweima</code>、<code>qr</code>、<code>jiami</code>、<code>时间戳</code>；也可以按 <code>/</code>、<code>Ctrl K</code> 打开全局命令面板。"),
    ("为什么叫 CFI.CCWU.CC？",
     "CFI 是这只百宝箱的名字，box 是工具盒。把常用小工具分门别类装进盒子，打开一只、用完即走，就是它存在的全部理由。"),
]


def faq_html(items):
    rows = "\n".join(
        f'<details class="faq-item"><summary>{esc(q)}</summary><div class="faq-a">{a}</div></details>'
        for q, a in items)
    return f'<div class="faq-list">{rows}</div>'


def hero_svg():
    # pixel treasure box drawn as rects (own artwork)
    cells = []
    lid = [(2,1),(3,1),(4,1),(5,1),(6,1),(7,1),(1,2),(2,2),(3,2),(4,2),(5,2),(6,2),(7,2),(8,2)]
    body = [(1,4),(8,4),(1,5),(8,5),(1,6),(8,6),(1,7),(2,7),(3,7),(4,7),(5,7),(6,7),(7,7),(8,7)]
    for x, y in lid:
        cells.append(f'<rect x="{x*10}" y="{y*10}" width="10" height="10" fill="#111"/>')
    for x, y in body:
        cells.append(f'<rect x="{x*10}" y="{y*10}" width="10" height="10" fill="#111"/>')
    cells.append('<rect x="20" y="40" width="60" height="30" fill="#D4FF33"/>')
    cells.append('<rect x="45" y="30" width="10" height="20" fill="#111"/>')
    cells.append('<rect x="47" y="36" width="6" height="6" fill="#D4FF33"/>')
    spark = [(0,0),(9,0),(0,3),(9,5),(2,8),(7,8)]
    for x, y in spark:
        cells.append(f'<rect x="{x*10+3}" y="{y*10+3}" width="4" height="4" fill="#111"/>')
    return ('<svg class="hero-svg" viewBox="0 0 100 90" role="img" aria-label="像素百宝箱">'
            + "".join(cells) + "</svg>")


def home_body():
    rail = "\n".join(
        f'<a class="box-rail-pill" href="#box-{b["id"]}">{pixel(b["id"])}'
        f'<span class="box-rail-name">{b["en"]}</span><span class="box-rail-zh">{b["zh"]}</span>'
        f'<span class="box-rail-count">{len(b["tools"])}</span></a>' for b in BOXES)
    cards = []
    for b in BOXES:
        preview = "\n".join(tool_row(b, t, i) for i, t in enumerate(b["tools"][:4]))
        rest = "\n".join(tool_row(b, t, i + 4) for i, t in enumerate(b["tools"][4:]))
        n_rest = len(b["tools"]) - 4
        cards.append(f"""<article class="box-card box-{b['id']}" id="box-{b['id']}">
<div class="box-head"><span class="box-icon">{pixel(b['id'] + '-box')}</span>
<div class="box-heading"><div class="box-code">{b['code']} / {b['en'].upper()}</div>
<h3>{b['en']} <span class="box-zh">{b['zh']}</span></h3></div>
<span class="box-count">{len(b['tools'])}</span></div>
<p class="box-desc">{esc(b['desc'])} <a class="box-desc-link" href="/box/{b['id']}/">盒子主页 →</a></p>
<div class="tool-list tool-list-preview">{preview}</div>
<div class="tool-list tool-list-more" hidden>{rest}</div>
<button class="box-more-toggle" type="button" aria-expanded="false" data-rest="{n_rest}">
<span class="box-more-label"><span class="box-more-glyph">▣</span>
<span class="more-closed">展开其余 {n_rest} 件</span>
<span class="more-open" hidden>收起其余 {n_rest} 件</span></span>
<span class="box-more-meta">MORE {n_rest} <span class="box-more-plus">+</span></span></button>
</article>""")
    jsonld = """<script type="application/ld+json">
{"@context":"https://schema.org","@type":"WebSite","name":"CFI.CCWU.CC — CFI 百宝箱",
"url":"%s/","inLanguage":"zh-CN",
"potentialAction":{"@type":"SearchAction","target":"%s/?q={search_term_string}",
"query-input":"required name=search_term_string"}}
</script>""" % (SITE_URL, SITE_URL)
    body = f"""
<section class="hero"><div class="container hero-grid">
<div class="hero-copy">
<div class="hero-eyebrow"><span class="pill pill-dark">CFI TOOLBOX</span>
<span class="pill">{TOTAL} 件小工具 · {len(BOXES)} 只小盒子 · 0 次登录</span></div>
<h1 class="hero-title">Open the box,<br>get the <span class="hl">tools</span>.</h1>
<p class="hero-cn">打开百宝箱，解决小麻烦。</p>
<p class="hero-sub"><strong>{SITE_DOMAIN}</strong> — 轻量、免登录、即开即用的个人效率与网络工具集。</p>
<div class="hero-search"><span aria-hidden="true">⌕</span>
<input id="heroSearch" type="text" placeholder="搜索工具" autocomplete="off">
<kbd>/</kbd></div>
<p class="hero-note">支持拼音 / 首字母 / 别名匹配 · 按 <kbd>/</kbd> 或 <kbd>Ctrl K</kbd> 打开全局命令面板</p>
<div class="pin-box" id="pinnedBox">
<div class="pin-head"><div class="pin-tabs" role="tablist">
<button class="pin-tab on" type="button" data-pin-tab="fav">★ 我的常用 <span class="pin-tab-en">PINNED</span></button>
<button class="pin-tab" type="button" data-pin-tab="recent">最近使用 <span class="pin-tab-en">RECENT</span></button></div>
<button class="pin-clear" id="pinnedClear" type="button">清空</button></div>
<div id="pinnedList"></div>
</div>
<div class="hero-random"><span class="hero-random-label">随机：</span>
<span class="quick-pills" id="randomPills"></span></div>
<div class="hero-trust"><span class="trust-check">✓</span><span>无需注册 · 本地优先处理 · 免费直接用</span></div>
</div>
<div>
<div class="hero-art">
<div class="hero-art-head"><span>FIG.01 / TREASURE BOX</span><span>{TOTAL} TOOLS INSIDE</span></div>
{hero_svg()}
<button class="hero-art-open" id="randomOpen" type="button">点一下 · 随机开箱</button>
<div class="hero-art-grid">GRID 40 / CFI-BOX REV.01</div>
<div class="hero-art-foot"><span>OPEN. PICK. DONE.</span><span class="acid">NO LOGIN REQUIRED</span></div>
</div>
</div>
</div>
<div class="container">
<div class="stats">
<div class="stat"><div class="stat-num">{TOTAL}</div><div class="stat-copy"><b>件顺手工具</b><span>HANDY TOOLS</span></div></div>
<div class="stat"><div class="stat-num">{len(BOXES)}</div><div class="stat-copy"><b>只功能盒子</b><span>MINI BOXES</span></div></div>
<div class="stat"><div class="stat-num">00</div><div class="stat-copy"><b>登录与注册</b><span>ZERO LOGIN</span></div></div>
<div class="stat"><div class="stat-num">LOCAL</div><div class="stat-copy"><b>本地优先处理</b><span>DATA FIRST</span></div></div>
</div>
<div class="box-rail">
<div class="box-rail-head"><h2><span class="rail-glyph">■</span> BOX RAIL / QUICK JUMP</h2><span>{len(BOXES)} 只盒子 · 点一下直达，展开看完整一盒</span></div>
<div class="box-rail-list"><a class="box-rail-pill is-all" href="#boxes"><span class="box-rail-name">全部盒子</span><span class="box-rail-count">{TOTAL}</span></a>
{rail}</div>
</div>
</div></section>

<section class="section" id="boxes"><div class="container">
<div class="section-kicker"><span class="kicker-num">01</span><span class="kicker-en">THE BOXES</span></div>
<div class="section-head">
<h2 class="section-title">Pick a box.<br><span class="title-muted">挑个顺手的。</span></h2>
<p class="section-lead">十四只小盒子，{TOTAL} 件趁手工具。每只盒子先展示 4 件常用工具，点「展开其余」原地看完；点盒子直达条快速切盒，或去 <a href="/tools/">全部工具</a> 按英文首字母筛选。没有注册墙，没有废话，点开就能用。</p>
</div>
<div class="boxes-grid">{''.join(cards)}</div>
</div></section>

<section class="section" id="why"><div class="container">
<div class="section-kicker"><span class="kicker-num">02</span><span class="kicker-en">WHY THIS BOX</span></div>
<h2 class="section-title">Small box.<br><span class="title-muted">Sharp tools.</span></h2>
<p class="section-lead">十四只小盒子，{TOTAL} 件趁手工具，原则很简单：只装高频、顺手、够用的小工具——打开、用完、关上，不打扰。</p>
<div class="why-grid">
<div class="why-card"><div class="why-top"><span class="why-num">01</span><span class="why-glyph">▣</span></div>
<h3>打开就能用</h3><p>免登录、免安装、免教程。搜索或点开一只盒子，输入内容，结果立刻出现。</p>
<span class="why-tag">ZERO FRICTION</span></div>
<div class="why-card dark"><div class="why-top"><span class="why-num">02</span><span class="why-glyph">⬢</span></div>
<h3>本地优先</h3><p>文本、转换、计算、安全、设计等绝大多数工具都在浏览器里完成；内容不上传服务器。需要联网的查询，也会明确告诉你数据去了哪里。</p>
<span class="why-tag">BROWSER FIRST</span></div>
<div class="why-card"><div class="why-top"><span class="why-num">03</span><span class="why-glyph">◐</span></div>
<h3>克制，所以好用</h3><p>没有弹窗、没有追踪脚本、没有花哨动效。像素只是点缀，工具本身永远排在第一位。</p>
<span class="why-tag">LESS, BUT BETTER</span></div>
</div></div></section>

<section class="section" id="faq"><div class="container">
<div class="faq-grid">
<div class="faq-intro">
<div class="section-kicker"><span class="kicker-num">03</span><span class="kicker-en">QUESTIONS &amp; ANSWERS</span></div>
<h2 class="section-title">A few things,<br><span class="title-muted">answered.</span></h2>
<p class="section-lead">关于这只盒子，你可能想先知道的几件小事。没有账号体系，没有隐藏收费，也没有云端存档。</p>
<div class="faq-actions"><a class="btn btn-ghost btn-sm" href="/tools/">浏览全部 {TOTAL} 件工具 →</a>
<button class="faq-try" id="faqTrySearch" type="button">试试搜索 IP 查询</button></div>
</div>
<div class="faq-card">{faq_html(FAQ_HOME)}</div>
</div>
<div class="cta">
<span class="cta-pixels" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
<div class="cta-copy">
<div class="cta-eyebrow"><span class="cta-glyph">■</span> READY WHEN YOU ARE</div>
<h2>Need a quick fix?<br><span class="cta-hl">Open the box.</span></h2>
</div>
<div class="cta-side">
<p>把这只盒子放进书签栏。下次遇到小麻烦，不用再翻十个网站。</p>
<div class="row"><a class="btn btn-primary" href="#boxes">挑一只盒子 ↑</a>
<button class="btn btn-cta-ghost" id="ctaSearch" type="button">搜一件工具</button></div>
</div>
</div>
</div></section>
"""
    return page(f"{SITE_NAME} · 打开就能用的极客工具盒 — {SITE_DOMAIN}",
                f"{SITE_DOMAIN} 是一只装着 {TOTAL} 件小工具的百宝箱，共 {len(BOXES)} 只小盒子。免登录、即开即用。",
                body, "/", jsonld=jsonld)


def tools_index_body():
    chips = [f'<button class="filter-chip on" data-filter-box="all" type="button">全部<span class="n">{TOTAL}</span></button>']
    for b in BOXES:
        chips.append(f'<button class="filter-chip" data-filter-box="{b["id"]}" type="button">'
                     f'{b["en"]}<span class="n">{len(b["tools"])}</span></button>')
    letters = ['<button class="filter-chip on" data-filter-letter="all" type="button">全部</button>']
    for ch in "#ABCDEFGHIJKLMNOPQRSTUVWXYZ":
        letters.append(f'<button class="filter-chip" data-filter-letter="{ch}" type="button">{ch}</button>')
    sections = []
    for b in BOXES:
        rows = "\n".join(tool_row(b, t, i) for i, t in enumerate(b["tools"]))
        sections.append(f"""<section class="dir-box" id="dir-box-{b['id']}">
<div class="dir-box-head"><span class="box-code">{b['code']} / {b['en'].upper()}</span>
<h2><a href="/box/{b['id']}/">{b['en']} {b['zh']}</a></h2>
<span class="count">{len(b['tools'])} TOOLS</span></div>
<p class="dir-box-desc">{esc(b['desc'])}</p>
<div class="dir-list">{rows}</div></section>""")
    rail = "\n".join(
        f'<a class="box-rail-pill" href="#dir-box-{b["id"]}">{pixel(b["id"])}'
        f'<span class="box-rail-name">{b["en"]}</span><span class="box-rail-zh">{b["zh"]}</span>'
        f'<span class="box-rail-count">{len(b["tools"])}</span></a>' for b in BOXES)
    body = f"""
<section class="page-hero"><div class="container">
<nav class="crumbs"><a href="/">首页</a><span class="crumb-sep">/</span><span>全部工具</span></nav>
<div class="section-kicker"><span class="kicker-num">{TOTAL}</span><span class="kicker-en">ALL TOOLS / FULL INDEX</span></div>
<h1>All tools.<br>One box.</h1>
<p class="lead">全部 <strong>{TOTAL} 件</strong>小工具，分成 <strong>{len(BOXES)} 只</strong>小盒子。免登录、即开即用；可以按盒子从头浏览，也可以直接搜索工具名、拼音、首字母或别名。</p>
<div class="index-search-row">
<button class="index-search" id="indexSearch" type="button"><span aria-hidden="true">⌕</span><span class="index-search-text">搜一件工具</span><kbd>/</kbd></button>
<a class="btn btn-ghost" href="/">回到首页百宝箱</a></div>
<p class="hero-note">按 <kbd>/</kbd> 或 <kbd>Ctrl K</kbd> 随时打开全局命令面板，输入拼音首字母也能直达</p>
<div class="box-rail">
<div class="box-rail-head"><h2><span class="rail-glyph">■</span> THE BOXES</h2><span>{len(BOXES)} BOXES / {TOTAL} TOOLS</span></div>
<div class="box-rail-list">{rail}</div>
</div>
<div class="filter-bar" id="allToolsDir">
<div class="filter-row"><span class="filter-label">BOX</span>{''.join(chips)}</div>
<div class="filter-row"><span class="filter-label">A–Z</span>{''.join(letters)}</div>
<div class="dir-count" id="dirCount"></div>
{''.join(sections)}
</div>
</div></section>
"""
    return page(f"全部工具（{TOTAL}）— {SITE_DOMAIN}",
                f"{TOTAL} 件工具完整索引，分成 {len(BOXES)} 只盒子，支持按盒子与英文名首字母筛选。",
                body, "/tools/")


def box_body(box):
    rows = "\n".join(tool_row(box, t, i) for i, t in enumerate(box["tools"]))
    n_local, n_online = box_stats(box)
    box_no = BOXES.index(box) + 1
    others = "\n".join(
        f'<a class="other-box-card" href="/box/{b["id"]}/">'
        f'<span class="other-box-num">{BOXES.index(b) + 1:02d}</span>'
        f'<span class="other-box-copy"><b>{b["en"]}</b> <span class="box-zh">{b["zh"]}</span>'
        f'<span class="other-box-desc">{esc(b["desc"])} · {len(b["tools"])} 件</span></span>'
        f'<span class="tool-arrow">↗</span></a>'
        for b in BOXES if b["id"] != box["id"])
    first_names = "、".join(t["name"] for t in box["tools"][:6])
    faq_items = [
        (f"{box['en']} · {box['zh']}里有哪些工具？",
         f"这只盒子共有 {len(box['tools'])} 件工具，包括{first_names}等。完整清单就在本页上方的工具目录里，每件工具都拥有独立页面与极简网址。"),
        ("这些工具需要登录、注册或付费吗？",
         f"都不需要。{box['en']} · {box['zh']}里的 {len(box['tools'])} 件工具全部免登录、无注册墙、无使用次数限制，打开独立页面即可使用。"),
        ("工具是在本地运行还是会上传数据？",
         f"按处理方式分为两类：{n_local} 件在浏览器本地运行，输入内容不会离开你的设备；{n_online} 件需要联网查询公开数据，由浏览器直接请求对应公开接口，不经过本站服务器。以每件工具页面的标注为准。"),
        ("怎样快速找到这只盒子里的某个工具？",
         "在首页搜索框输入工具名、拼音首字母或别名，或按 /、Ctrl K 打开全局命令面板；也可以打开全部工具索引，按盒子和英文名首字母筛选。"),
        (f"{box['en']} · {box['zh']}和其他盒子有什么不同？",
         f"全站共有 {len(BOXES)} 只盒子、{TOTAL} 件工具，每只盒子聚焦一类任务。{box['en']} · {box['zh']}主要覆盖：{esc(box['desc'])}。你可以从本页底部的其他盒子继续浏览。"),
    ]
    body = f"""
<section class="page-hero"><div class="container">
<nav class="crumbs"><a href="/">首页</a><span class="crumb-sep">/</span>
<a href="/tools/">全部工具</a><span class="crumb-sep">/</span><span>{box['en']} · {box['zh']}</span></nav>
<div class="page-hero-grid">
<div>
<div class="section-kicker"><span class="kicker-num">{box_no:02d}</span><span class="kicker-en">{box['code']} / {box['en'].upper()} / BOX HUB</span></div>
<h1>{box['en']}<br><span class="title-muted">{box['zh']}</span></h1>
<p class="lead">{esc(box['desc'])}</p>
<div class="meta-pills"><span class="meta-pill">{SITE_DOMAIN}/box/{box['id']}</span>
<span class="meta-pill">{len(box['tools'])} 件工具</span><span class="meta-pill">免登录</span>
<span class="meta-pill">即开即用</span><span class="meta-pill">第 {box_no:02d} / {len(BOXES)} 只盒子</span></div>
<div class="row wrap" style="margin-top:22px">
<a class="btn btn-ghost" href="/#box-{box['id']}">在首页展开这只盒子</a>
<a class="btn btn-ghost" href="/tools/">全部 {TOTAL} 件工具索引</a></div>
</div>
<div class="fig-card">
<div class="hero-art-head"><span>FIG.02 / BOX PAGE</span><span>NO. {box_no:02d} / {len(BOXES)}</span></div>
<div class="fig-card-icon">{pixel(box['id'] + '-box')}</div>
<div class="fig-card-code">{box_no:02d} · {box['code']} / {box['en'].upper()}</div>
<div class="hero-art-foot"><span>OPEN. PICK. DONE.</span><span class="acid">{len(box['tools'])} TOOLS</span></div>
</div>
</div>
<div class="dir-head">
<div class="section-kicker"><span class="kicker-num">▣</span><span class="kicker-en">{box['en'].upper()} / BOX DIRECTORY</span></div>
<p class="dir-head-note">{len(box['tools'])} 件工具 · 全部免登录 · 点击直达独立页面</p>
</div>
<div class="stats stats-3">
<div class="stat"><div class="stat-copy"><b>TOOLS</b></div><div class="stat-num">{len(box['tools'])}</div><div class="stat-copy">件免登录工具</div></div>
<div class="stat"><div class="stat-copy"><b>LOCAL</b></div><div class="stat-num">{n_local:02d}</div><div class="stat-copy">件浏览器本地处理</div></div>
<div class="stat"><div class="stat-copy"><b>ONLINE</b></div><div class="stat-num">{n_online:02d}</div><div class="stat-copy">件直连公开接口</div></div>
</div>
<div class="dir-list" style="margin-top:26px">{rows}</div>
<div class="guide-grid">
<div class="panel"><div class="section-kicker"><span class="kicker-num">?</span><span class="kicker-en">HOW TO USE</span></div>
<h2 class="guide-title">这只盒子怎么用</h2>
<div class="guide-step"><span class="guide-step-no">01</span><span>把要处理的内容粘贴进来，或选择文件。</span></div>
<div class="guide-step"><span class="guide-step-no">02</span><span>选择查询类型或调整参数。</span></div>
<div class="guide-step"><span class="guide-step-no">03</span><span>复制结果或导出数据，用完即走。</span></div>
<p class="hint">本盒子说明：{esc(box['desc'])}</p>
</div>
<div class="panel"><div class="section-kicker"><span class="kicker-num">i</span><span class="kicker-en">ABOUT THIS BOX</span></div>
<h2 class="guide-title">关于「{box['en']} · {box['zh']}」</h2>
<p>{esc(box['desc'])}</p>
<p>{box['en']} · {box['zh']}是本站的第 {box_no} 只盒子（{box['code']}），共收录 {len(box['tools'])} 件工具，其中 {n_local} 件在浏览器本地处理、{n_online} 件浏览器直连公开接口。</p>
<p>每件工具都有独立页面与极简网址，例如 <span class="meta-pill">{SITE_DOMAIN}/{box['tools'][0]['slug']}</span>。在首页按 / 或 Ctrl+K 可以搜索工具名、拼音首字母或别名。</p>
</div>
</div>
<div class="faq-block">
<div class="section-kicker"><span class="kicker-num">FAQ</span><span class="kicker-en">COMMON QUESTIONS</span></div>
<h2 class="faq-block-title">常见问题</h2>
{faq_html(faq_items)}
</div>
<div class="related">
<div class="related-head"><div>
<div class="section-kicker"><span class="kicker-num">↳</span><span class="kicker-en">MORE BOXES / {len(BOXES) - 1}</span></div>
<h2>其他 {len(BOXES) - 1} 只盒子</h2></div>
<div class="row"><a class="btn btn-ghost btn-sm" href="/tools/">全部 {TOTAL} 件工具索引</a>
<a class="btn btn-ghost btn-sm" href="/">回到百宝箱</a></div></div>
<div class="other-boxes-grid">{others}</div>
</div>
</div></section>
"""
    return page(f"{box['en']} · {box['zh']}（{len(box['tools'])} 件工具）— {SITE_DOMAIN}",
                box["desc"], body, f"/box/{box['id']}/")


def tool_body(box, tool, idx):
    slug = tool["slug"]
    siblings = box["tools"]
    prev_t = siblings[idx - 1]
    next_t = siblings[(idx + 1) % len(siblings)]
    rel_idx = [j for j in range(len(siblings)) if j != idx]
    rel_pick = rel_idx[:3] + [j for j in rel_idx[-3:] if j not in rel_idx[:3]]
    related_html = "\n".join(
        f'<a class="related-card" href="/{siblings[j]["slug"]}/"><span class="tool-idx">{j + 1:02d}</span>'
        f'<span class="related-copy"><b>{esc(siblings[j]["name"])}</b><span>{esc(siblings[j]["desc"])}</span></span>'
        f'<span class="tool-arrow">↗</span></a>' for j in rel_pick)
    pager = ""
    if prev_t or next_t:
        left = (f'<a class="pager-link" href="/{prev_t["slug"]}/"><span class="pager-kicker">← PREV / 上一件</span>'
                f'<b>{esc(prev_t["name"])}</b></a>')
        right = (f'<a class="pager-link next" href="/{next_t["slug"]}/"><span class="pager-kicker">NEXT / 下一件 →</span>'
                 f'<b>{esc(next_t["name"])}</b></a>')
        pager = f'<div class="pager">{left}{right}</div>'
    if tool["done"]:
        root_html = '<div id="toolRoot"></div>'
        status = ("TOOL READY · 联网查询 · 浏览器直连公开接口" if slug in ONLINE_SLUGS
                  else "TOOL READY · 纯本地处理 · 内容不上传")
    else:
        root_html = f"""<div class="placeholder"><div class="big">▣</div>
<h2>这件工具还在盒子里组装</h2>
<p>「{esc(tool['name'])}」已列入目录，正在组装中。现在可以先用同盒的其他工具。</p>
<div class="row" style="justify-content:center">
<a class="btn btn-primary" href="/box/{box['id']}/">看看 {box['zh']} 里能用的</a>
<a class="btn btn-ghost" href="/tools/">浏览全部工具</a>
</div></div>"""
        status = "COMING SOON · 排队组装中"
    scripts = ""
    for v in VENDOR.get(slug, []):
        scripts += f'<script src="/assets/vendor/{v}?v={VERSION}" defer></script>\n'
    if slug in BUNDLES:
        scripts += f'<script src="/assets/js/{BUNDLES[slug]}.js?v={VERSION}" defer></script>\n'
    body = f"""
<section class="tool-page" id="toolPage" data-slug="{slug}"><div class="container">
<nav class="crumbs"><a href="/">首页</a><span class="crumb-sep">/</span>
<a href="/box/{box['id']}/">{box['en']} · {box['zh']}</a><span class="crumb-sep">/</span>
<span>{esc(tool['name'])}</span></nav>
<div class="tool-hero">
<div class="tool-meta-line">{box['code']} / {box['en'].upper()} / {slug.upper()}</div>
<div class="tool-hero-grid">
<div><div class="tool-hero-icon">{pixel(slug)}</div>
<h1>{esc(tool['name'])}</h1><p class="sub">{esc(tool['desc'])}</p>
<div class="meta-pills"><span class="meta-pill">{SITE_DOMAIN}/{slug}</span>
<span class="meta-pill">免登录</span><span class="meta-pill">即开即用</span>
<span class="meta-pill">{box['en'].upper()} · {idx + 1:02d}/{len(siblings)}</span></div></div>
<div class="tool-actions" style="margin-top:20px">
<button class="btn btn-ghost btn-sm" id="toolPinToggle" data-slug="{slug}" type="button">☆ <span>收藏</span></button>
<button class="btn btn-ghost btn-sm" id="toolShareBtn" type="button">分享</button>
</div></div>
<div class="fig-card">
<div class="hero-art-head"><span>FIG.02 / TOOL PAGE</span><span>NO. {idx + 1:02d} / {len(siblings)}</span></div>
<div class="fig-card-icon">{pixel(slug)}</div>
<div class="fig-card-code">{idx + 1:02d} · {box['code']} / {box['en'].upper()}</div>
<div class="hero-art-foot"><span>OPEN. USE. DONE.</span><span class="acid">{slug.upper()}</span></div>
</div>
</div></div>
<div class="tool-card">
<div class="tool-status"><span class="dot"></span>{status}</div>
{root_html}
</div>
<div class="tool-guide">
<div class="guide-grid">
<div class="panel"><div class="section-kicker"><span class="kicker-num">?</span><span class="kicker-en">HOW TO USE</span></div>
<h2 class="guide-title">三步用顺手</h2>
<div class="guide-step"><span class="guide-step-no">01</span><span>把要处理的内容粘贴进来，或选择文件。</span></div>
<div class="guide-step"><span class="guide-step-no">02</span><span>调整选项、参数或测试文本，结果实时出现。</span></div>
<div class="guide-step"><span class="guide-step-no">03</span><span>复制结果、下载文件或直接预览，用完即走。</span></div>
<p class="hint">本工具说明：{'联网查询，浏览器直连公开接口。' if slug in ONLINE_SLUGS else '纯本地处理 · 内容不上传。'}</p>
</div>
<div class="panel"><div class="section-kicker"><span class="kicker-num">i</span><span class="kicker-en">ABOUT THIS TOOL</span></div>
<h2 class="guide-title">关于「{esc(tool['name'])}」</h2>
<p>{esc(tool['desc'])}。</p>
<p>「{esc(tool['name'])}」属于本站的 {box['en']} · {box['zh']}，处理方式为「{'联网查询' if slug in ONLINE_SLUGS else '本地处理'}」。免登录、即开即用。</p>
<p><strong>使用提示</strong></p>
<ul>
<li>{'查询由浏览器直接请求公开接口，不经过本站服务器' if slug in ONLINE_SLUGS else '全部本地处理，内容不会离开浏览器'}</li>
<li>每个工具都有独立 URL，方便收藏和分享</li>
<li>当前页面地址为 <span class="meta-pill">{SITE_DOMAIN}/{slug}</span>，可以收藏、复制链接或直接分享给同事</li>
</ul>
<p>想逛完整只盒子？打开 <a href="/box/{box['id']}/">{box['en']} · {box['zh']} 盒子主页</a>。</p>
</div>
</div>
<div class="faq-block">
<div class="section-kicker"><span class="kicker-num">FAQ</span><span class="kicker-en">COMMON QUESTIONS</span></div>
<h2 class="faq-block-title">常见问题</h2>
{faq_html([
    (f"使用「{tool['name']}」需要登录、注册或付费吗？",
     f"不需要。全站免登录、无注册墙、无使用次数限制，「{tool['name']}」打开即用；它属于 {box['en']}（{box['zh']}），是站内 {TOTAL} 件小工具中的一件。"),
    ("我输入的数据会被上传或保存吗？",
     ("查询由浏览器直接请求公开接口，输入内容不经过本站服务器，也不会被本站保存。" if slug in ONLINE_SLUGS
      else "不会离开浏览器。纯本地处理 · 内容不上传。所有计算都在你的设备上完成，本站不会收到你输入的内容。")),
    (f"「{tool['name']}」需要联网才能使用吗？",
     ("需要联网查询公开数据；页面本身加载完成后，输入与结果处理都在浏览器里完成。" if slug in ONLINE_SLUGS
      else f"不需要。「{tool['name']}」属于本地优先工具，页面加载完成后即可在浏览器中离线完成处理，输入内容不会上传。")),
    (f"可以在手机上使用「{tool['name']}」吗？",
     "可以。页面采用响应式布局，在手机、平板与桌面浏览器中都能正常使用；涉及大段文本或表格的工具，建议横屏或使用桌面端获得更宽的视野。"),
    (f"{box['en']} 里还有哪些相关工具？",
     f"同一只盒子里还有{'、'.join(t['name'] for t in siblings[:4] if t['slug'] != slug)}等，共 {len(siblings)} 件工具。可以打开 {box['en']} · {box['zh']}盒子主页查看全部工具，或前往全部工具索引浏览站内全部 {TOTAL} 件工具。"),
])}
</div>
</div>
<div class="related">
<div class="related-head"><div>
<div class="section-kicker"><span class="kicker-num">↳</span><span class="kicker-en">MORE IN {box['en'].upper()}</span></div>
<h2>同一只盒子里的其他工具</h2></div>
<div class="row"><a class="btn btn-ghost btn-sm" href="/box/{box['id']}/">进入 {box['en']} 盒子主页（{len(siblings)} 件）</a>
<a class="btn btn-ghost btn-sm" href="/tools/">全部 {TOTAL} 件工具索引</a></div></div>
<div class="related-grid">{related_html}</div>
{pager}
</div>
</div></section>
"""
    return page(f"{tool['name']} — {SITE_DOMAIN}", tool["desc"], body, f"/{slug}/",
                extra_scripts=scripts)


PROSE = {
    "about": ("关于盒子", "站点定位、原则与数据说明。", """
<h1>关于这只盒子</h1>
<p class="lead">一只装着小工具的盒子：轻量、克制、打开即用。</p>
<h2>定位</h2><p>把日常高频的小麻烦——查 IP、格式化 JSON、转个时间戳、算笔贷款——收进一只盒子，分门别类，免登录打开就能用。</p>
<h2>原则</h2>
<ul><li><strong>本地优先</strong>：绝大多数工具在浏览器里完成，内容不上传。</li>
<li><strong>零摩擦</strong>：没有注册墙、没有弹窗、没有次数限制。</li>
<li><strong>克制</strong>：只装顺手够用的工具，不堆功能。</li></ul>
<h2>数据说明</h2><p>收藏、最近使用、笔记、待办等数据只保存在你自己的浏览器 localStorage 里。联网工具（IP 查询、DNS、测速、AI 对话）由浏览器直连公开接口或你自填的接口。</p>
<p class="hint">本站界面与功能均以自写代码实现，工具在浏览器本地运行。</p>"""),
    "contact": ("联系我们", "联系邮箱与反馈方式。", """
<h1>联系我们</h1>
<p class="lead">工具不好用、想要新工具、发现 bug，都可以写信来。</p>
<h2>邮箱</h2><p><a href="mailto:hello@cfi.ccwu.cc">hello@cfi.ccwu.cc</a></p>
<h2>反馈时请带上</h2><ul><li>工具名称或网址</li><li>你输入了什么（敏感内容请打码）</li><li>期望结果与实际结果</li><li>浏览器与设备</li></ul>"""),
    "support": ("赞赏", "自愿赞赏，不解锁额外功能。", """
<h1>赞赏</h1>
<p class="lead">这只盒子免费使用。如果它帮你省了时间，可以请作者喝杯咖啡——完全自愿，不解锁任何额外功能。</p>
<p>赞赏渠道请在部署时替换为你自己的收款方式。</p>"""),
    "privacy": ("隐私政策", "本地处理、在线工具与第三方接口说明。", """
<h1>隐私政策</h1>
<h2>本地处理</h2><p>绝大多数工具在你的浏览器本地运行，输入的文本、密码、密钥与文件不会上传到本站服务器。</p>
<h2>本地存储</h2><p>收藏、最近使用、主题偏好、笔记、待办、AI 接口配置等保存在浏览器 localStorage，清除站点数据即可删除。</p>
<h2>联网工具</h2><p>IP 查询、DNS 检测、网络测速等工具会由浏览器直接请求公开接口；AI 对话会请求你自填的接口地址并携带你填写的密钥。这些请求不经过本站服务器。</p>
<h2>统计</h2><p>本站不内置追踪脚本。</p>"""),
    "terms": ("服务条款", "使用范围与免责声明。", """
<h1>服务条款</h1>
<h2>使用范围</h2><p>本站工具供个人学习与日常使用，请勿用于违法用途。</p>
<h2>免责声明</h2><p>工具结果仅供参考；涉及财务、健康、安全等重要决策时，请以专业意见为准。因使用本站工具造成的损失，本站不承担责任。</p>
<h2>知识产权</h2><p>本站内容与代码为自有实现；转载或再分发前请先取得许可。</p>"""),
    "backup": ("本地数据备份 / 迁移", "导出与恢复浏览器本地数据。", """
<h1>本地数据备份 / 迁移</h1>
<p class="lead">把收藏、最近使用、笔记、待办、倒计时与 AI 配置打包带走，或从备份恢复。</p>
<div class="tool-card"><div class="tool-status"><span class="dot"></span>LOCAL DATA · 只在本机处理</div>
<div id="backupRoot"></div></div>
<script>
document.addEventListener('DOMContentLoaded',function(){
  var root=document.getElementById('backupRoot'); if(!root||!window.T) return;
  var KEYS=['box_favorites_v1','box_recent_v1','boxwz_theme','box_notes_v1','box_todo_v1','box_countdowns_v1','box_chat_cfg'];
  var out=T.textarea('备份 JSON 会显示在这里，也可以把备份粘贴进来恢复',10);
  function collect(){var d={};KEYS.forEach(function(k){var v=localStorage.getItem(k);if(v!=null)d[k]=v;});return d;}
  var row=T.h('div',{class:'row wrap'},[
    T.btn('导出备份','btn-primary btn-sm',function(){out.value=JSON.stringify({app:'cfi-toolbox-backup',version:1,data:collect()},null,2);T.toast('已生成备份');}),
    T.btn('下载 .json','btn-ghost btn-sm',function(){if(out.value)T.download('cfi-toolbox-backup.json',out.value,'application/json');}),
    T.copyBtn(function(){return out.value;},'复制备份'),
    T.btn('从上方文本恢复','btn-ghost btn-sm',function(){
      try{var d=JSON.parse(out.value).data;Object.keys(d).forEach(function(k){if(KEYS.indexOf(k)>=0)localStorage.setItem(k,d[k]);});T.toast('恢复完成，刷新页面生效');}
      catch(e){T.toast('备份格式不正确');}
    }),
    T.btn('清空本地数据','btn-ghost btn-sm',function(){KEYS.forEach(function(k){localStorage.removeItem(k);});T.toast('已清空，刷新页面生效');})
  ]);
  root.appendChild(T.h('div',{class:'stack'},[row,out]));
});
</script>"""),
}


def prose_body(slug):
    title, desc, inner = PROSE[slug]
    body = f'<section class="page-hero"><div class="container prose">{inner}</div></section>'
    return page(f"{title} — {SITE_DOMAIN}", desc, body, f"/{slug}/")


def not_found_body():
    popular = [t for _, t in ALL_TOOLS if t["slug"] in ("ip", "json", "qr", "base64", "time", "password")]
    rows = "\n".join(
        f'<a class="related-card" href="/{t["slug"]}/"><span class="tool-idx">{pixel(t["slug"])}</span>'
        f'<span class="related-copy"><b>{esc(t["name"])}</b><span>{esc(t["desc"])}</span></span></a>'
        for t in popular)
    body = f"""
<section class="page-hero"><div class="container">
<div class="section-kicker"><span class="kicker-num">404</span><span class="kicker-en">EMPTY BOX / PAGE NOT FOUND</span></div>
<h1>This box<br>is empty.</h1>
<p class="lead">这只盒子里暂时没有东西。页面可能已经搬走、改名，或者链接多打了一个字符。回到百宝箱，{TOTAL} 件工具还在原来的格子里。</p>
<div class="row" style="margin:26px 0 44px"><a class="btn btn-primary" href="/">打开百宝箱 →</a>
<a class="btn btn-ghost" href="/tools/">浏览全部 {TOTAL} 件工具</a></div>
<h2 style="font-size:24px">先拿几件顺手的</h2>
<div class="related-grid">{rows}</div>
</div></section>
"""
    return page(f"404 · 空盒子 — {SITE_DOMAIN}", "页面不存在，回到百宝箱继续找工具。", body, "/404.html")


def write(path, content):
    p = DIST / path
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(content, encoding="utf-8")
    return "/" + path.replace("index.html", "")


def main():
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir(parents=True)
    urls = []
    urls.append(write("index.html", home_body()))
    urls.append(write("tools/index.html", tools_index_body()))
    for b in BOXES:
        urls.append(write(f"box/{b['id']}/index.html", box_body(b)))
    for b, t in ALL_TOOLS:
        idx = b["tools"].index(t)
        urls.append(write(f"{t['slug']}/index.html", tool_body(b, t, idx)))
    for slug in PROSE:
        urls.append(write(f"{slug}/index.html", prose_body(slug)))
    write("404.html", not_found_body())

    # assets
    shutil.copytree(SRC / "assets", DIST / "assets")
    for js in (DIST / "assets/js").glob("*.js"):
        txt = js.read_text(encoding="utf-8")
        for old, new in (("box.wz.org", "cfi.ccwu.cc"), ("BOX.WZ.ORG", "CFI.CCWU.CC"),
                         ("WZ 百宝箱", "CFI 百宝箱"), ("WZ Toolbox", "CFI Toolbox")):
            txt = txt.replace(old, new)
        js.write_text(txt, encoding="utf-8")
    # catalog.js generated from catalog.json
    catalog_js = ("/* Tool catalog: generated by build.py from catalog.json. */\n"
                  "window.BOX_CATALOG = " +
                  json.dumps(BOXES, ensure_ascii=False, separators=(",", ":")) + ";\n")
    (DIST / "assets/js/catalog.js").write_text(catalog_js, encoding="utf-8")

    # favicon / manifest / robots / sitemap / sw
    (DIST / "favicon.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<rect x="2" y="2" width="60" height="60" rx="14" fill="#D4FF33" stroke="#111" stroke-width="3"/>'
        '<path d="M14 26l18-10 18 10v20L32 56 14 46z" fill="none" stroke="#111" stroke-width="4"/>'
        '<path d="M14 26l18 10 18-10M32 36v20" fill="none" stroke="#111" stroke-width="4"/></svg>',
        encoding="utf-8")
    manifest = {
        "id": "/", "name": f"{SITE_DOMAIN} — {SITE_NAME}", "short_name": SITE_DOMAIN,
        "description": f"轻量、免登录、即开即用的在线工具集。{TOTAL} 件小工具，装进 {len(BOXES)} 只小盒子。",
        "lang": "zh-CN", "start_url": "/", "scope": "/", "display": "standalone",
        "background_color": "#F4F5F3", "theme_color": "#F4F5F3",
        "icons": [{"src": "/favicon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "any"}],
        "shortcuts": [
            {"name": "IP 查询", "url": "/ip/"}, {"name": "JSON 格式化", "url": "/json/"},
            {"name": "二维码生成", "url": "/qr/"}, {"name": "专注计时器", "url": "/timer/"},
        ],
    }
    (DIST / "site.webmanifest").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    (DIST / "robots.txt").write_text(
        f"User-agent: *\nAllow: /\n\nSitemap: {SITE_URL}/sitemap.xml\n", encoding="utf-8")
    sm = ['<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u in urls:
        sm.append(f"<url><loc>{SITE_URL}{u}</loc></url>")
    sm.append("</urlset>")
    (DIST / "sitemap.xml").write_text("\n".join(sm), encoding="utf-8")
    (DIST / "_headers").write_text(
        "/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n"
        "/sw.js\n  Cache-Control: no-cache\n", encoding="utf-8")
    (DIST / "vercel.json").write_text(json.dumps({"headers": [
        {"source": "/assets/(.*)", "headers": [
            {"key": "Cache-Control", "value": "public, max-age=31536000, immutable"}]},
        {"source": "/sw.js", "headers": [
            {"key": "Cache-Control", "value": "no-cache"}]}]}, indent=1), encoding="utf-8")

    precache = sorted(set(urls + [
        "/assets/css/styles.css", "/assets/js/theme-init.js", "/assets/js/catalog.js",
        "/assets/js/toolkit.js", "/assets/js/app.js", "/favicon.svg", "/site.webmanifest",
    ] + [f"/assets/js/{n}.js" for n in sorted(set(BUNDLES.values()))]))
    digest = hashlib.sha256(("|".join(precache) + VERSION).encode()).hexdigest()[:12]
    sw = f"""/* Service worker: precache shell + pages for offline use. Generated by build.py. */
'use strict';
const CACHE = 'cfi-toolbox-{digest}';
const PRECACHE = {json.dumps(precache)};
self.addEventListener('install', (e) => {{
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
}});
self.addEventListener('activate', (e) => {{
  e.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
}});
self.addEventListener('fetch', (e) => {{
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, {{ ignoreSearch: true }}).then((hit) =>
    hit || fetch(e.request).then((res) => {{
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }}).catch(() => caches.match('/404.html'))));
}});
"""
    (DIST / "sw.js").write_text(sw, encoding="utf-8")
    print(f"built {len(urls)} pages, {TOTAL} tools ({DONE} implemented), "
          f"{len(precache)} precache entries -> {DIST}")


if __name__ == "__main__":
    main()
