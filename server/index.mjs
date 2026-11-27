import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import Database from 'better-sqlite3';
import { createAsk } from './ask.mjs';
import { createOpenF1Proxy } from './openf1.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const app = express();
const port = Number(process.env.PORT || 3001);
const isProduction = process.env.NODE_ENV === 'production';
const appOrigin = process.env.APP_ORIGIN || `http://127.0.0.1:${process.env.VITE_PORT || 5173}`;
const sqlitePath = process.env.SQLITE_PATH || path.join(root, 'data', 'apex.sqlite');
fs.mkdirSync(path.dirname(sqlitePath), { recursive: true });
const db = new Database(sqlitePath);
db.pragma('journal_mode = WAL');

app.set('trust proxy', isProduction ? 1 : false);
app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));

function requireSameOrigin(req, res, next) {
  if (req.get('origin') !== appOrigin) return res.status(403).json({ error: 'forbidden' });
  next();
}
// Tiny in-process burst limiter on top of the per-visitor and daily limits in ask.mjs.
const bursts = new Map();
function burstLimited(req, res, next) {
  const now = Date.now();
  const key = req.get('cf-connecting-ip') || req.ip || req.socket.remoteAddress || 'unknown';
  const recent = (bursts.get(key) || []).filter(ts => now - ts < 60_000);
  if (recent.length >= 12) return res.status(429).json({ error: 'burst_limit' });
  recent.push(now);
  bursts.set(key, recent);
  next();
}
setInterval(() => {
  const cutoff = Date.now() - 60_000;
  for (const [key, stamps] of bursts) if (!stamps.some(ts => ts > cutoff)) bursts.delete(key);
}, 5 * 60_000).unref();

app.get('/api/health', (_req, res) => res.json({ ok: true }));
const openf1 = createOpenF1Proxy(db);
app.get('/api/f1/:endpoint', openf1.handler);
if (isProduction || process.env.OPENF1_PREWARM === '1') openf1.startPrewarm();

const ask = createAsk(db);
app.get('/api/ask/status', ask.status);
app.post('/api/ask', requireSameOrigin, burstLimited, ask.ask);

if (isProduction) {
  app.use(express.static(path.join(root, 'dist'), { index: false, maxAge: '1h' }));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(root, 'dist', 'index.html')));
}

app.listen(port, process.env.HOST || (isProduction ? '0.0.0.0' : '127.0.0.1'), () => {
  console.log(`Apex API listening on ${process.env.HOST || (isProduction ? '0.0.0.0' : '127.0.0.1')}:${port}`);
  if (!ask.available) console.log('Ask Apex is off: set ANTHROPIC_API_KEY and IP_SALT to enable it.');
});
