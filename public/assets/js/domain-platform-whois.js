/* 浏览器侧：window.PLATFORM_WHOIS —— 平台自己切命名空间、又对外开放查询接口的那类后缀。
 * 只放展示用的 name / url / server；接口与 key 默认只在 Worker 里（见 functions/_platform-whois.js）。
 *
 * PLATFORM_WHOIS_API 是**兜底直连**用：平台的限流按出口 IP 算，Cloudflare 边缘 IP 是共享的，
 * 被别人的流量打满时 Worker 会收到 429。这时退一步让访客的浏览器直连平台（它 CORS 是 `*`），
 * 用访客自己的 IP 换额度。这里的 key 是 Supabase 的 publishable（前端公开）key，
 * 本来就明文写在 furry.box 自己的 whois 页面里，不是秘密。 */
window.PLATFORM_WHOIS_API = {
  "api": "https://pwfcgdrorwpdzatxavdt.supabase.co/functions/v1/whois/lookup",
  "key": "sb_publishable_KWmBOppH3DRoJf4-g9UCwQ_qLUZojRR"
};

window.PLATFORM_WHOIS = {
  /* Yunamo：根后缀 loc.cc。接口形状与 FurryBox 不同（GET 公开接口，无 CORS 头），
     所以标 noDirect —— 浏览器直连会被 CORS 拦掉，别白等一次超时。 */
  "loc.cc": { "name": "Yunamo", "url": "https://yunamo.com/", "server": "yunamo.com", "noDirect": true },
  "paw.fm": { "name": "FurryBox", "url": "https://www.furry.box/whois/", "server": "whois.furry.box" },
  "end.ac": { "name": "FurryBox", "url": "https://www.furry.box/whois/", "server": "whois.furry.box" },
  "qwq.name": { "name": "FurryBox", "url": "https://www.furry.box/whois/", "server": "whois.furry.box" },
  "owo.name": { "name": "FurryBox", "url": "https://www.furry.box/whois/", "server": "whois.furry.box" },
  "site.tv": { "name": "FurryBox", "url": "https://www.furry.box/whois/", "server": "whois.furry.box" },
  "xwx.me": { "name": "FurryBox", "url": "https://www.furry.box/whois/", "server": "whois.furry.box" },
  "furry.box": { "name": "FurryBox", "url": "https://www.furry.box/whois/", "server": "whois.furry.box" },
  "net.fly": { "name": "FurryBox", "url": "https://www.furry.box/whois/", "server": "whois.furry.box" }
};
