// Replay server: stores replays where the repo runs (./data/replays.json).
// Admin list protected by ADMIN_TOKEN env. Run: ADMIN_TOKEN=... node server/replay-server.js
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
const FILE = new URL('../data/replays.json', import.meta.url);
mkdirSync(new URL('../data/', import.meta.url), { recursive: true });
const load = () => existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : [];
const save = (r) => writeFileSync(FILE, JSON.stringify(r));
createServer((req, res) => {
  const send = (code, body) => { res.writeHead(code, {'content-type':'application/json'}); res.end(JSON.stringify(body)); };
  if (req.method === 'POST' && req.url === '/api/replays') {
    let body=''; req.on('data',c=>body+=c); req.on('end',()=>{
      try { const replay=JSON.parse(body); const all=load(); all.push(replay); save(all); send(201,{stored:all.length}); }
      catch { send(400,{error:'invalid replay'}); }
    }); return;
  }
  if (req.method === 'GET' && req.url === '/api/replays') {
    if (!process.env.ADMIN_TOKEN || req.headers.authorization !== 'Bearer '+process.env.ADMIN_TOKEN) return send(401,{error:'login required'});
    return send(200, load());
  }
  send(404,{error:'not found'});
}).listen(process.env.PORT || 8787, () => console.log('replay server on', process.env.PORT || 8787));
