// Pages Functions 版 /api/domain/* 代理（对应 server.js 的 forwardQuery）
// Pages 不能跑常驻 Node 进程，server.js 的静态部分由 Pages 托管，
// 接口转发改成这个函数随站一起部署，无需单独服务器。
// 上游地址可用 Pages 环境变量 TOOLBOX_API_ORIGIN 覆盖。
const ALLOWED = new Set(["speed", "rdap", "whois", "platforms", "price", "doh", "ipgeo"]);

export async function onRequest(context) {
  const { request, env, params } = context;
  const name = Array.isArray(params.path) ? params.path.join("/") : params.path;
  const upload = name === "speed" && request.method === "POST";
  if (!ALLOWED.has(name) || (request.method !== "GET" && !upload)) {
    return new Response(null, { status: 404 });
  }
  const origin = env.TOOLBOX_API_ORIGIN || "https://box.wz.org";
  const url = new URL(request.url);
  const upstream = new URL(url.pathname + url.search, origin);
  if (request.headers.get("x-toolbox-forwarded") || upstream.host === url.host) {
    return Response.json(
      { error: "在线查询服务需要独立的接口地址" },
      { status: 503 }
    );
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
    const response = await fetch(upstream, {
      method: request.method,
      headers,
      body,
      // @ts-ignore duplex needed for streaming request body in Workers runtime
      duplex: upload ? "half" : undefined,
    });
    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json(
      { error: "暂时无法连接在线查询服务" },
      { status: 502 }
    );
  }
}
