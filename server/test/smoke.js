// Smoke: app boots and /health + / answer, without DB/Redis.
// VERCEL=1 stops index.js from auto-starting the standalone server+tick.
process.env.VERCEL = '1';
delete process.env.REDIS_URL;
const { createApp } = await import('../src/index.js');
const http = (await import('node:http')).createServer(createApp());
await new Promise((r) => http.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${http.address().port}`;
try {
  const health = await (await fetch(`${base}/health`)).json();
  if (health.ok !== true) throw new Error(`health: ${JSON.stringify(health)}`);
  const root = await (await fetch(`${base}/`)).json();
  if (root.name !== 'stranded-horizons-server') throw new Error(`root: ${JSON.stringify(root)}`);
  console.log('smoke ok', health, root);
} finally {
  http.close();
}
