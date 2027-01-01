import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import {
  randomBytes,
  timingSafeEqual,
  scrypt,
  createCipheriv,
  createDecipheriv,
} from 'node:crypto';
import { promisify } from 'node:util';
import {
  check,
  field,
  record,
  initial,
  published,
  perform,
  cleanEvidence,
  samples,
  questions,
} from './common.mjs';
import { gemini } from './gemini.mjs';
import { retrieve, verifyEvidence } from './policy.mjs';
const root = dirname(fileURLToPath(import.meta.url));
const random = () => randomBytes(32).toString('hex');
async function hash(p, salt = random()) {
  check(typeof p === 'string' && p.length <= 200 && p.length >= 1, 'יש להזין סיסמה');
  const digest = await promisify(scrypt)(p, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });
  return { salt, digest: digest.toString('hex') };
}
async function password(p) {
  check(
    typeof p === 'string' && p.trim().length >= 12 && p.length <= 200,
    'נדרשת סיסמה בת 12 תווים לפחות',
  );
  return hash(p);
}
async function authenticate(credentials, p) {
  const out = await hash(p, credentials?.salt);
  check(
    credentials &&
      timingSafeEqual(Buffer.from(out.digest, 'hex'), Buffer.from(credentials.digest, 'hex')),
    'סיסמה או סוג חשבון שגויים',
    401,
  );
}
function vault(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, 'local.key'),
    dbfile = join(dir, 'desk.sqlite');
  if (!existsSync(file)) {
    if (existsSync(dbfile)) throw Error('Missing local.key. Restore the matching key from backup.');
    writeFileSync(file, randomBytes(32), { mode: 0o600, flag: 'wx' });
  }
  const secret = readFileSync(file);
  if (secret.length !== 32) throw Error('Invalid local.key');
  const db = new DatabaseSync(dbfile);
  db.exec(
    'PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS store(id INTEGER PRIMARY KEY,rev INTEGER, value BLOB)',
  );
  function read() {
    const row = db.prepare('SELECT rev,value FROM store WHERE id=1').get();
    if (!row) return { s: null, rev: 0 };
    const v = row.value,
      dec = createDecipheriv('aes-256-gcm', secret, v.slice(0, 12));
    dec.setAuthTag(v.slice(12, 28));
    return {
      s: JSON.parse(Buffer.concat([dec.update(v.slice(28)), dec.final()]).toString()),
      rev: row.rev,
    };
  }
  function save(s, rev) {
    const nonce = randomBytes(12),
      enc = createCipheriv('aes-256-gcm', secret, nonce);
    const body = Buffer.concat([enc.update(JSON.stringify(s), 'utf8'), enc.final()]);
    const v = Buffer.concat([nonce, enc.getAuthTag(), body]);
    const r = rev
      ? db.prepare('UPDATE store SET value=?,rev=rev+1 WHERE id=1 AND rev=?').run(v, rev)
      : db.prepare('INSERT OR IGNORE INTO store VALUES(1,1,?)').run(v);
    check(r.changes === 1, 'הנתונים עודכנו בזמן העבודה. יש לרענן את המסך ולנסות שוב.', 409);
  }
  read();
  return { read, save, close: () => db.close() };
}
const assets = {
  '/policy.mjs': ['../policy.mjs', 'text/javascript'],
  '/': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'],
  '/mark.svg': ['mark.svg', 'image/svg+xml'],
};
async function readBody(req) {
  check(
    req.method === 'POST' && req.headers['content-type']?.split(';')[0] === 'application/json',
    'בקשה חסומה',
    403,
  );
  let n = 0,
    parts = [];
  for await (const buf of req) {
    n += buf.length;
    check(n < 300000, 'קובץ גדול מדי', 413);
    parts.push(buf);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(parts).toString());
  } catch {}
  check(body && typeof body === 'object' && !Array.isArray(body));
  return body;
}
function connection(s, b) {
  const model = field(b.model, 87);
  check(/^gemini-[a-z0-9.-]{1,80}$/.test(model), 'מזהה המודל אינו תקין');
  const apiKey = field(b.key || s.apiKey || '', 300, 16);
  check(/^[a-zA-Z0-9_.-]+$/.test(apiKey), 'מבנה המפתח אינו תקין');
  return { apiKey, model };
}
export function createDesk({
  dir = process.env.MAKOR_DATA || join(root, 'data'),
  makeAI = gemini,
} = {}) {
  const storage = vault(dir),
    sessions = new Map(),
    attempts = new Map();
  const cookieName = 'makor_session';
  function limit(key, max) {
    const now = Date.now(),
      rows = (attempts.get(key) || []).filter((t) => now - t < 60000);
    check(rows.length < max, 'יותר מדי ניסיונות. יש להמתין דקה ולנסות שוב.', 429);
    rows.push(now);
    attempts.set(key, rows);
  }
  function sign(role, res) {
    const token = random();
    sessions.set(token, { role, expires: Date.now() + 30 * 60 * 1000, csrf: random() });
    res.setHeader('Set-Cookie', cookieName + '=' + token + '; HttpOnly; SameSite=Strict; Path=/');
    return sessions.get(token);
  }
  const server = http.createServer(async (req, res) => {
    const json = (o, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(o));
    };
    try {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      );
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      const host = req.headers.host;
      check(
        ['localhost:', '127.0.0.1:'].some((h) => host === h + server.address().port),
        'כתובת לא מורשית',
        403,
      );
      if (Object.hasOwn(assets, req.url) && req.method === 'GET') {
        const [file, type] = assets[req.url];
        res.setHeader('Content-Type', type + '; charset=utf-8');
        res.end(readFileSync(join(root, 'public', file)));
        return;
      }
      check(/^\/api\/[A-Za-z]+$/.test(req.url), 'לא נמצא', 404);
      check(
        !req.headers['sec-fetch-site'] ||
          ['same-origin', 'none'].includes(req.headers['sec-fetch-site']),
        'מקור אסור',
        403,
      );
      const act = req.url.slice(5),
        token = (req.headers.cookie || '').match(/(?:^|;\s*)makor_session=([a-f0-9]{64})/)?.[1];
      for (const [key, value] of sessions) if (Date.now() >= value.expires) sessions.delete(key);
      let sess = sessions.get(token);
      const wrap = (state, data = {}) => ({
        state: published(state, sess.role),
        csrf: sess.csrf,
        data,
      });
      if (act === 'state' && req.method === 'GET') {
        const { s } = storage.read();
        json(!s ? { setup: true } : !sess ? { login: true } : wrap(s));
        return;
      }
      check(req.headers.origin === 'http://' + host, 'מקור אסור', 403);
      const b = await readBody(req);
      const { s, rev } = storage.read();
      if (act === 'setup') {
        check(!s, 'המערכת כבר אותחלה', 409);
        limit('setup', 5);
        const fresh = initial(b.samples !== false);
        fresh.admin = await password(b.password);
        record(fresh, 'admin', 'הגדרה ראשונית');
        storage.save(fresh, rev);
        sess = sign('admin', res);
        json(wrap(fresh));
        return;
      }
      check(s, 'נדרשת הגדרה ראשונית', 409);
      if (act === 'login') {
        limit('login', 8);
        const role = b.role === 'staff' ? 'staff' : 'admin';
        await authenticate(s[role], b.password);
        record(s, role, 'כניסה למערכת');
        storage.save(s, rev);
        attempts.delete('login');
        sessions.delete(token);
        sess = sign(role, res);
        json(wrap(s));
        return;
      }
      check(sess, 'תוקף הכניסה פג. יש להיכנס מחדש.', 401);
      check(req.headers['x-makor-token'] === sess.csrf, 'יש לרענן את הדף', 403);
      sess.expires = Date.now() + 30 * 60 * 1000;
      if (act === 'logout') {
        sessions.delete(token);
        res.setHeader('Set-Cookie', cookieName + '=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict');
        json({ login: true });
        return;
      }
      let data = {};
      const role = sess.role,
        admin = () => check(role === 'admin', 'למנהלים בלבד', 403);
      if (['test', 'diagnose', 'key', 'removeKey', 'password', 'staff'].includes(act)) {
        admin();
        if (['key', 'test', 'diagnose'].includes(act)) {
          const cfg = connection(s, b);
          if (act === 'diagnose') {
            check(b.confirm === true, 'נדרש אישור לבדיקת הדגמה');
            limit('ai', 15);
            limit('ai', 15);
            const ai = makeAI(cfg),
              sample = initial(),
              text = samples[0][1];
            const sources = retrieve(questions[0], sample.docs);
            const [a, d] = await Promise.allSettled([
              ai.route(text, sample.routes),
              ai.ask(questions[0], sources),
            ]);
            data = { route: false, source: false };
            if (a.status === 'fulfilled') {
              try {
                const result = cleanEvidence(
                  a.value,
                  text,
                  sample.cases[0].analysis,
                  sample.routes,
                );
                data.route = result.routeId === 'it' && result.quotes.length > 0;
              } catch {}
            }
            if (d.status === 'fulfilled')
              data.source = verifyEvidence(d.value?.evidence, sources).some(
                (item) => item.source === 1,
              );
            data.errors = [a, d]
              .filter((x) => x.status === 'rejected')
              .map((x) => (x.reason?.status === 502 ? x.reason.message : 'בדיקת הרכיב לא הושלמה'));
            record(s, role, 'בדיקת תרחישים סינתטיים');
          } else if (act === 'test') {
            limit('ai', 15);
            await makeAI(cfg).test();
            data.ok = true;
            record(s, role, 'בדיקת חיבור מוצלחת');
          } else {
            Object.assign(s, cfg, { cloud: b.cloud === true });
            record(s, role, 'עדכון הגדרות Gemini');
          }
        } else if (act === 'removeKey') {
          delete s.apiKey;
          s.cloud = false;
          record(s, role, 'הסרת מפתח');
        } else {
          limit('password', 6);
          await authenticate(s.admin, b.current);
          const target = act === 'staff' ? 'staff' : 'admin';
          if (target === 'staff' && b.disable) delete s.staff;
          else s[target] = await password(b.password);
          for (const [k, v] of sessions) if (k !== token && v.role === target) sessions.delete(k);
          record(s, role, 'עדכון גישה · ' + target);
        }
      } else {
        if (b.engine === 'gemini') limit('ai', 15);
        data = await perform(s, act, b, role, s.cloud && s.apiKey ? makeAI(s) : null);
      }
      check(sessions.has(token), 'תוקף הכניסה פג', 401);
      storage.save(s, rev);
      json(wrap(s, data));
    } catch (e) {
      const known = Number.isInteger(e.status) && e.status >= 400 && e.status <= 599;
      if (!res.headersSent)
        json(
          { error: known ? e.message : 'תקלה פנימית. בדקו גישה לתיקיית הנתונים.' },
          known ? e.status : 500,
        );
      else res.end();
    }
  });
  server.once('close', () => {
    storage.close();
    sessions.clear();
  });
  return server;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.umask(0o077);
  const server = createDesk();
  server.on('error', (e) => {
    console.error(
      e.code === 'EADDRINUSE'
        ? 'Port in use. Close other Makor windows or change PORT.'
        : 'Unable to start server.',
    );
    process.exitCode = 1;
  });
  server.listen(Number(process.env.PORT || 4783), '127.0.0.1', () => {
    const url = 'http://127.0.0.1:' + server.address().port;
    console.log('Makor  |  ' + url + '  |  Ctrl+C to stop');
    if (process.argv.includes('--open')) {
      const [app, args] =
        process.platform === 'win32'
          ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]]
          : process.platform === 'darwin'
            ? ['open', [url]]
            : ['xdg-open', [url]];
      const child = spawn(app, args, { detached: true, stdio: 'ignore' });
      child.on('error', () => console.log('Open ' + url));
      child.unref();
    }
  });
}
