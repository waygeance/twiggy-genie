/*
  All-in-one entry for small single-port hosts (Render free tier: one web service, 512 MB, one $PORT).
  Boots commerce and perceptron in THIS process on internal loopback ports, then serves a tiny streaming
  reverse proxy on $PORT. One process means one Mongo connection, one order simulator (started by commerce),
  and one shared `orderEvents` emitter, so perceptron's order-tracking SSE sees the simulator's updates.
  No code in apps/commerce or apps/perceptron changes: their entry files start themselves on import.
*/
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

const repoDir = fileURLToPath(new URL('../../../', import.meta.url));
config({ path: `${repoDir}.env`, quiet: true });

const PORT = Number(process.env.PORT ?? 10000);
const COMMERCE_PORT = Number(process.env.INTERNAL_COMMERCE_PORT ?? 14020);
const PERCEPTRON_PORT = Number(process.env.INTERNAL_PERCEPTRON_PORT ?? 14030);
process.env.COMMERCE_PORT = String(COMMERCE_PORT);
process.env.PERCEPTRON_PORT = String(PERCEPTRON_PORT);

/* Perceptron owns MCP, eval tokens, Genie and voice tokens; everything else under /api is commerce. */
const PERCEPTRON_PREFIXES = ['/mcp', '/api/eval', '/api/genie', '/api/voice', '/.well-known'];
function targetPort(url: string): number {
  return PERCEPTRON_PREFIXES.some((p) => url === p || url.startsWith(`${p}/`) || url.startsWith(`${p}?`))
    ? PERCEPTRON_PORT
    : COMMERCE_PORT;
}

/*
  purpose: Forward one request to the internal app, streaming both ways (keeps SSE and MCP streams live).
*/
function proxy(req: http.IncomingMessage, res: http.ServerResponse) {
  const url = req.url ?? '/';
  if (url === '/health' || url.startsWith('/health?')) {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, uptime: Math.round(process.uptime()) }));
  }
  const upstream = http.request(
    {
      host: '127.0.0.1',
      port: targetPort(url),
      method: req.method,
      path: url,
      headers: { ...req.headers, 'x-forwarded-host': req.headers.host ?? '' },
    },
    (up) => {
      res.writeHead(up.statusCode ?? 502, up.headers);
      res.flushHeaders();
      up.pipe(res);
    },
  );
  upstream.on('error', (error) => {
    console.error(`proxy ${req.method} ${url}:`, error.message);
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'UPSTREAM_UNAVAILABLE', message: 'Service is starting, retry shortly.' }));
  });
  res.on('close', () => upstream.destroy());
  req.pipe(upstream);
}

async function start() {
  // Connect once before the apps import, so both reuse the open connection (connectDB short-circuits).
  const lib = await import('@twiggy/lib');
  await lib.connectDB();
  await import('commerce/dist/index.js' as string);
  await import('perceptron/dist/index.js' as string);
  const server = http.createServer(proxy);
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.requestTimeout = 0; // SSE and MCP streams are long-lived
  server.listen(PORT, () => {
    console.log(`Twiggy all-in-one on :${PORT} (commerce :${COMMERCE_PORT}, perceptron :${PERCEPTRON_PORT})`);
  });
}

start().catch((error) => {
  console.error('All-in-one failed to start', error);
  process.exit(1);
});
