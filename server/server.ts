import { randomBytes } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { DatabaseSync } from 'node:sqlite';

const PORT = Number(process.env.PORT ?? 3000);
const DATA_DIR = process.env.DATA_DIR ?? '/app/data';
const SECURE = process.env.COOKIE_SECURE === 'true'; // set to true when served over HTTPS
const MAX_BYTES = 64 * 1024;

const db = new DatabaseSync(`${DATA_DIR}/calculator.db`);
db.exec(`CREATE TABLE IF NOT EXISTS states (
  user_id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`);
const read = db.prepare('SELECT data FROM states WHERE user_id = ?');
const write = db.prepare(`INSERT INTO states (user_id, data) VALUES (?, ?)
  ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = CURRENT_TIMESTAMP`);

db.exec(`CREATE TABLE IF NOT EXISTS history (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  data TEXT NOT NULL,
  saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`);
const addHistory = db.prepare('INSERT INTO history (user_id, data) VALUES (?, ?)');
// Keeps the newest 100 entries per user so the database cannot grow without limit
const trimHistory = db.prepare(`DELETE FROM history WHERE user_id = ? AND id NOT IN
  (SELECT id FROM history WHERE user_id = ? ORDER BY id DESC LIMIT 100)`);

const NUMBERS = [
  'daysPerMonth', 'gridSharePercent', 'tariffPerKwh', 'vatPercent', 'fuelPricePerLitre',
  'litresPerHour', 'generatorHoursPerDay', 'generatorLoadKw', 'generatorKva', 'maintenancePerMonth',
];

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Never trust the browser: keep only the expected fields, with the expected types. */
function clean(body: any): object | null {
  if (!body || !Array.isArray(body.appliances) || body.appliances.length > 200) return null;
  if (!NUMBERS.every((key) => isNumber(body[key]))) return null;
  const valid = body.appliances.every(
    (a: any) => a && typeof a.name === 'string' && a.name.length <= 100 &&
      isNumber(a.watts) && isNumber(a.quantity) && isNumber(a.hoursPerDay),
  );
  if (!valid) return null;
  return {
    ...Object.fromEntries(NUMBERS.map((key) => [key, body[key]])),
    appliances: body.appliances.map((a: any) => ({
      name: a.name, watts: a.watts, quantity: a.quantity, hoursPerDay: a.hoursPerDay,
    })),
  };
}

/** Each browser gets a long random ID in a cookie that page scripts cannot read. */
function userId(req: IncomingMessage, res: ServerResponse): string {
  const found = /(?:^|;\s*)uid=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
  const id = found ?? randomBytes(32).toString('hex');
  res.setHeader('Set-Cookie',
    `uid=${id}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=34560000${SECURE ? '; Secure' : ''}`);
  return id;
}

function send(res: ServerResponse, status: number, body = ''): void {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(body);
}

async function readBody(req: IncomingMessage): Promise<string | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

const server = createServer(async (req, res) => {
  try {
    if (req.url === '/api/health') return send(res, 200, '{"status":"ok"}');
    if (req.url !== '/api/state') return send(res, 404);

    if (req.method === 'GET') {
      const row = read.get(userId(req, res)) as { data: string } | undefined;
      return row ? send(res, 200, row.data) : send(res, 204);
    }
    if (req.method === 'PUT') {
      if (!req.headers['content-type']?.startsWith('application/json')) return send(res, 415);
      const raw = await readBody(req);
      if (raw === null) return send(res, 413);
      let data: object | null = null;
      try { data = clean(JSON.parse(raw)); } catch { /* invalid JSON */ }
      if (!data) return send(res, 400);
      const id = userId(req, res);
      const json = JSON.stringify(data);
      write.run(id, json);
      addHistory.run(id, json);
      trimHistory.run(id, id);
      return send(res, 204);
    }
    return send(res, 405);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) send(res, 500);
  }
});

server.listen(PORT, () => console.log(`API listening on ${PORT}`));
process.on('SIGTERM', () => server.close(() => { db.close(); process.exit(0); }));
