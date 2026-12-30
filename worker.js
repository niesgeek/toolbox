// server.js 的 Cloudflare Workers 版：Workers 没有常驻进程、不能 server.listen，
// 等价写法是 fetch 处理器 + Static Assets（public/ 由 CF 托管，/api/* 走这里转发）。
const ALLOWED = new Set(["speed", "rdap", "whois", "platforms", "price", "doh", "ipgeo"]);

async function forwardQuery(request, env, url) {
  const name = url.pathname.slice("/api/domain/".length);
  const upload = name === "speed" && request.method === "POST";
  if (!ALLOWED.has(name) || (request.method !== "GET" && !upload)) {
    return new Response(null, { status: 404 });
  }
  const origin = env.TOOLBOX_API_ORIGIN || "https://box.wz.org";
  const upstream = new URL(url.pathname + url.search, origin);
  if (request.headers.get("x-toolbox-forwarded") || upstream.host === url.host) {
    return Response.json({ error: "在线查询服务需要独立的接口地址" }, { status: 503 });
  }
  const headers = {
    accept: request.headers.get("accept") || "*/*",
    "x-toolbox-forwarded": "1",
  };
  let body;
  if (upload) {
    const size = Number(request.headers.get("content-length"));
    if (!Number.isInteger(size) || size > 2000000) {
      return new Response(null, { status: 413 });
    }
    headers["content-type"] = "application/octet-stream";
    body = request.body;
  }
  try {
    const response = await fetch(upstream, { method: request.method, headers, body });
    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json({ error: "暂时无法连接在线查询服务" }, { status: 502 });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/domain/")) {
      return forwardQuery(request, env, url);
    }
    return env.ASSETS.fetch(request);
  },
};
