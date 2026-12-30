# WZ 百宝箱复刻站（第一批：外壳 + 332 件工具（全量））

参照 box.wz.org 的界面与功能，以自写代码实现的静态工具站。
目录共 332 件工具 / 14 只盒子，本批 332 件工具（全量）可直接使用，
其余工具页为占位页（后续批次按盒补齐）。

## 目录

- `src/catalog.json` — 全站唯一数据源（14 盒 × 332 工具，含拼音搜索元数据）
- `src/build.py` — 静态生成器（纯 Python 标准库），预渲染全部页面
- `src/assets/css/styles.css` — 设计系统（浅/深主题、响应式）
- `src/assets/js/app.js` — 外壳：命令面板、拼音搜索、收藏、最近、主题
- `src/assets/js/toolkit.js` — 工具页通用件
- `src/assets/js/tools-*.js` — 60 件工具实现（按组分包）
- `src/assets/vendor/` — pdf-lib、qrcode-generator、JSZip（MIT，官方 CDN 下载）
- `dist/` — 构建产物，部署这个目录即可

## 构建

```bash
cd src && python3 build.py
```

改域名/站名：编辑 `src/build.py` 顶部的 `SITE_URL` / `SITE_NAME` 后重新构建
（影响 canonical、sitemap、robots）。

## 部署

纯静态文件，任意静态托管均可。nginx / 1Panel 示例（站点根目录指向 dist）：

```nginx
server {
    listen 443 ssl http2;
    server_name box.example.com;
    root /www/sites/box.example.com/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /404.html;
    }
    location /assets/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
    location = /sw.js {
        add_header Cache-Control "no-cache";
    }
}
```

1Panel：新建静态站点 → 把 `dist/` 内容传到站点目录 → 开 HTTPS 即可。
Service Worker 需要 HTTPS（或 localhost）才会注册离线缓存。

## 本地预览

```bash
cd dist && python3 -m http.server 8080
# 打开 http://127.0.0.1:8080
```

## 说明

- 绝大多数工具在浏览器本地运行；IP/DNS/测速/AI 对话由浏览器直连公开接口
  或用户自填接口，不经过本站服务器，因此不需要后端。
- 收藏、最近、笔记、待办、AI 配置只存浏览器 localStorage，可在
  `/backup/` 页导出/恢复。
- 本站为复刻学习版本：公开部署前建议替换品牌名、文案与联系邮箱，
  避免与原站混淆或侵权。
