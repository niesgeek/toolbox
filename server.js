const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');

const root = path.join(__dirname, 'public');
const queryOrigin = new URL(process.env.TOOLBOX_API_ORIGIN || 'https://cfi.ccwu.cc');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

function resolveFile(requestPath) {
  const route = requestPath.split('?')[0].replace(/\/+$/, '') || '/index';
  if (!/^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(route)) return;
  const file = path.extname(route) ? route : route + '.html';
  if (Object.hasOwn(types, path.extname(file))) return path.join(root, file);
}

function forwardQuery(req, res) {
  const url = new URL(req.url, queryOrigin);
  const upload = url.pathname === '/api/domain/speed' && req.method === 'POST';
  if (!/^\/api\/domain\/(?:speed|rdap|whois|platforms|price|doh|ipgeo)$/.test(url.pathname) ||
      (req.method !== 'GET' && !upload)) {
    res.writeHead(404).end();
    return;
  }
  if (req.headers['x-toolbox-forwarded'] || req.headers.host?.toLowerCase() === url.host) {
    res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: '在线查询服务需要独立的接口地址' }));
    return;
  }
  const headers = { accept: req.headers.accept || '*/*', 'x-toolbox-forwarded': '1' };
  if (upload) {
    const size = Number(req.headers['content-length']);
    if (!Number.isInteger(size) || size > 2000000) {
      res.writeHead(413).end();
      return;
    }
    headers['content-length'] = size;
    headers['content-type'] = 'application/octet-stream';
  }
  const upstream = https.request(url, { method: req.method, headers }, response => {
    res.writeHead(response.statusCode, {
      'Content-Type': response.headers['content-type'] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    });
    response.on('error', () => res.destroy());
    response.pipe(res);
  });
  upstream.setTimeout(60000, () => upstream.destroy());
  upstream.on('error', () => {
    if (res.headersSent) return res.destroy();
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: '暂时无法连接在线查询服务' }));
  });
  res.on('close', () => upstream.destroy());
  if (upload) req.pipe(upstream);
  else upstream.end();
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/api/domain/')) return forwardQuery(req, res);
  const file = resolveFile(req.url);
  if (!file || !['HEAD', 'GET'].includes(req.method)) {
    res.writeHead(404).end('Not found');
    return;
  }
  fs.readFile(file, (error, data) => {
    if (error) {
      res.writeHead(error.code === 'ENOENT' ? 404 : 500).end('Page unavailable');
      return;
    }
    res.writeHead(200, {
      'Content-Type': types[path.extname(file)],
      'Content-Length': data.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(data);
  });
});

const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';
server.listen(port, host, () => {
  console.log('CFI 百宝箱  http://' + host + ':' + server.address().port + '/');
});
