import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import { request } from 'node:http';
import { once } from 'node:events';
import { createDesk } from '../server.mjs';
import { gemini } from '../gemini.mjs';
import { DEFAULT_MODEL as model } from '../common.mjs';

const fake = () => 'TEST_' + randomBytes(20).toString('hex');
const ok = (obj) =>
  Response.json({
    candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] }, finishReason: 'STOP' }],
  });
const text = 'המקרן בכיתה 307 אינו מציג תמונה.';
const route = {
  routeId: 'it',
  reason: 'זוהתה תקלת מקרן.',
  quotes: [text],
  facts: [{ label: 'כיתה', value: '307', quote: text }],
  alternatives: [],
  missing: [],
  followUp: '',
  urgent: false,
  ambiguous: false,
};
const sample = {
  title: 'טיפול בתקלות בכיתת מחשבים',
  version: '1.0',
  body: 'על תקלה בכיתת מחשבים מדווחים לצוות המחשוב בצירוף מספר החדר.',
};
const question = 'איך מדווחים על תקלה בכיתת מחשבים?';

async function desk(t) {
  const dir = mkdtempSync(join(tmpdir(), 'makor-test-'));
  const adminPassword = fake(),
    staffPassword = fake(),
    key = fake();
  const secrets = [adminPassword, staffPassword, key];
  const calls = [];
  let server, port;
  // The only real HTTP requests in this suite go to the ephemeral local listener.
  const factory = (config) =>
    gemini(config, {
      sleep: async () => {},
      fetcher: async (url, init) => {
        const received = init.headers['x-goog-api-key'];
        calls.push({ url, body: JSON.parse(init.body), rightKey: received === key });
        return f.response();
      },
    });
  async function stop() {
    if (server?.listening) {
      const closed = once(server, 'close');
      server.close();
      await closed;
    }
  }
  async function start() {
    server = createDesk({ dir, makeAI: factory });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    port = server.address().port;
  }
  function client() {
    let cookie = '',
      csrf = '';
    async function send(action, body, status = 200, extra = {}) {
      const origin = 'http://127.0.0.1:' + port;
      const headers = {
        origin,
        'content-type': 'application/json',
        cookie,
        'x-makor-token': csrf,
        ...extra,
      };
      const result = await new Promise((resolve, reject) => {
        const req = request(
          {
            hostname: '127.0.0.1',
            port,
            path: '/api/' + action,
            method: body === undefined ? 'GET' : 'POST',
            headers,
            agent: false,
          },
          (res) => {
            let payload = '';
            res.setEncoding('utf8');
            res.on('error', reject).on('data', (part) => {
              payload += part;
            });
            res.on('end', () => resolve({ headers: res.headers, status: res.statusCode, payload }));
          },
        );
        req.on('error', reject);
        req.end(body === undefined ? undefined : JSON.stringify(body));
      });
      for (const secret of secrets) {
        assert.equal(result.payload.includes(secret), false, 'a secret appeared in a response');
      }
      assert.equal(result.status, status, action + ' status');
      assert.equal(result.headers['cache-control'], 'no-store');
      const value = JSON.parse(result.payload);
      if (status >= 400) assert.equal(typeof value.error, 'string');
      const set = result.headers['set-cookie']?.[0];
      if (set) {
        assert.match(set, /HttpOnly/i);
        assert.match(set, /SameSite=Strict/i);
        cookie = set.split(';')[0];
        csrf = '';
      }
      if (value.csrf) csrf = value.csrf;
      return value;
    }
    return send;
  }
  const f = {
    client,
    dir,
    adminPassword,
    staffPassword,
    key,
    secrets,
    calls,
    restart: async () => {
      await stop();
      await start();
    },
    response: () => ok({ status: 'OK' }),
    admin: client(),
  };
  f.setup = async (samples = false) => f.admin('setup', { password: adminPassword, samples });
  f.configure = async (cloud = true) => f.admin('key', { model, key, cloud });
  f.staff = async () => {
    await f.admin('staff', { current: adminPassword, password: staffPassword });
    const staff = client();
    await staff('login', { role: 'staff', password: staffPassword });
    return staff;
  };
  t.after(async () => {
    await stop();
    rmSync(dir, { recursive: true, force: true });
  });
  await start();
  return f;
}

test('first use, origin, CSRF, content type and session boundaries', async (t) => {
  const f = await desk(t),
    a = f.admin;
  assert.deepEqual(await a('state'), { setup: true });
  await a('setup', { password: 'short' }, 400);
  await a('setup', { password: f.adminPassword }, 403, { origin: 'https://example.invalid' });
  const start = await f.setup(true);
  assert.equal(start.state.role, 'admin');
  assert.ok(start.state.docs.length && start.state.cases.length && start.csrf);
  assert.equal(start.state.hasKey, false);
  await a('setup', { password: f.adminPassword }, 409);
  const anon = f.client();
  assert.deepEqual(await anon('state'), { login: true });
  await anon('new', { text }, 401);
  await a('new', { text }, 403, { 'x-makor-token': '' });
  await a('new', { text }, 403, { origin: 'null' });
  await a('new', { text }, 403, { 'content-type': 'text/plain' });
  await a('state', undefined, 403, { 'sec-fetch-site': 'cross-site' });
  await a('state', undefined, 403, { host: 'example.invalid' });
  const cleared = await a('clearSamples', {});
  assert.deepEqual(cleared.state.cases, []);
  assert.deepEqual(cleared.state.docs, []);
  await a('logout', {});
  assert.deepEqual(await a('state'), { login: true });
  await a('login', { role: 'admin', password: fake() }, 401);
  const login = await a('login', { role: 'admin', password: f.adminPassword });
  assert.notEqual(login.csrf, start.csrf);
});

test('staff can review cases but cannot change secrets, routes, documents or audit data', async (t) => {
  const f = await desk(t),
    a = f.admin;
  await f.setup();
  await a('addDoc', sample);
  const staff = await f.staff();
  const { state } = await staff('state');
  assert.equal(state.role, 'staff');
  for (const name of ['logs', 'queries', 'docs']) assert.deepEqual(state[name], []);
  for (const action of [
    'addDoc',
    'docStatus',
    'key',
    'test',
    'removeKey',
    'password',
    'staff',
    'route',
    'clearSamples',
  ]) {
    await staff(action, {}, 403);
  }
  const {
    data: { id },
  } = await staff('new', { text });
  await staff('deleteCase', { id, rev: 1 }, 403);
  await a('staff', { current: f.adminPassword, disable: true });
  await staff('new', { text }, 401);
  const login = f.client();
  await login('login', { role: 'staff', password: f.staffPassword }, 401);
  const next = fake();
  f.secrets.push(next);
  await a('password', { current: f.adminPassword, password: next });
  await login('login', { role: 'admin', password: f.adminPassword }, 401);
  assert.equal((await login('login', { role: 'admin', password: next })).state.role, 'admin');
});

test('secret is never echoed, test does not store it, encrypted persistence survives restart', async (t) => {
  const f = await desk(t),
    a = f.admin;
  await f.setup();
  await a('key', { model, cloud: true }, 400);
  await a('key', { model: 'incorrect', key: f.key, cloud: true }, 400);
  const trial = await a('test', { key: f.key, model });
  assert.ok(trial.data.ok && !trial.state.hasKey && !trial.state.cloud);
  const { state } = await f.configure(false);
  assert.ok(state.hasKey && !state.cloud);
  assert.equal('apiKey' in state, false);
  await a('new', { text, engine: 'gemini', confirm: true }, 403);
  await a('key', { model, cloud: true });
  await a('new', { text, engine: 'gemini' }, 400);
  assert.equal(f.calls.length, 1);
  const marker = fake();
  const {
    data: { id },
  } = await a('new', { text: marker + ' ' + text });
  const disk = readFileSync(join(f.dir, 'desk.sqlite'));
  assert.ok(disk.length > 0);
  for (const value of [...f.secrets, marker, text])
    assert.equal(disk.includes(Buffer.from(value)), false);
  await f.restart();
  assert.deepEqual(await a('state'), { login: true });
  const saved = await a('login', { role: 'admin', password: f.adminPassword });
  assert.ok(saved.state.cloud && saved.state.hasKey);
  assert.equal(saved.state.cases.find((c) => c.id === id).text, marker + ' ' + text);
  await a('test', { model });
  assert.equal(f.calls.length, 2);
  assert.ok(f.calls.every((call) => call.rightKey));
  const removed = await a('removeKey', {});
  assert.ok(!removed.state.hasKey && !removed.state.cloud);
  await a('test', { model }, 400);
});

test('human review, duplicate suppression, revision checks, override reasons and reopening', async (t) => {
  const f = await desk(t),
    a = f.admin;
  await f.setup();
  const created = await a('new', { text });
  const { id } = created.data;
  assert.equal(created.state.cases[0].analysis.routeId, 'it');
  const dup = await a('new', { text: text.replace(' ', '   ') });
  assert.deepEqual(dup.data, { duplicate: true, id });
  assert.equal(dup.state.cases.length, 1);
  const again = await a('reanalyze', { id, rev: 1, engine: 'local' });
  assert.equal(again.state.cases[0].rev, 2);
  const review = { id, rev: 2, status: 'approved', routeId: 'facilities' };
  await a('decision', review, 400);
  await a('decision', { ...review, reviewed: true }, 400);
  await a('decision', { ...review, routeId: 'it', reviewed: true, rev: 1 }, 409);
  const approved = await a('decision', {
    ...review,
    reviewed: true,
    note: 'התקלה קשורה לחיבור בקיר',
  });
  const saved = approved.state.cases[0];
  assert.equal(saved.decision.proposed, 'it');
  assert.equal(saved.decision.routeId, 'facilities');
  assert.equal(saved.status, 'approved');
  await a('reanalyze', { id, rev: 3 }, 400);
  const reopened = await a('reopen', { id, rev: 3 });
  const current = reopened.state.cases[0];
  assert.equal(current.status, 'open');
  assert.equal(current.rev, 4);
  assert.deepEqual(current.history, [saved.decision]);
  assert.equal(current.decision, undefined);
  const waiting = { ...review, rev: 4, reviewed: true, routeId: 'it', status: 'waiting' };
  await a('decision', waiting, 400);
  assert.equal(
    (await a('decision', { ...waiting, note: 'יש להשלים שעה' })).state.cases[0].status,
    'waiting',
  );
  assert.deepEqual((await a('deleteCase', { id, rev: 5 })).state.cases, []);
});

test('approved versions only, reapproval, feedback, and archive-before-delete', async (t) => {
  const f = await desk(t),
    a = f.admin;
  await f.setup();
  const staff = await f.staff();
  const d = await a('addDoc', sample),
    id = d.data.id;
  assert.equal(d.state.docs[0].status, 'draft');
  await a('addDoc', sample, 400);
  assert.deepEqual((await staff('ask', { question })).data.sources, []);
  await a('docStatus', { id, status: 'approved' }, 400);
  const approve = (docId) => a('docStatus', { id: docId, status: 'approved', reviewed: true });
  await approve(id);
  await a('docStatus', { id, status: 'delete' }, 400);
  const { data: q } = await staff('ask', { question });
  assert.equal(q.sources[0].docId, id);
  assert.equal(q.evidence[0].quote, sample.body);
  await staff('feedback', { id: q.id, feedback: 'yes', seconds: -1 }, 400);
  await staff('feedback', { id: q.id, feedback: 'yes', seconds: 8, baseline: 21 });
  await staff('feedback', { id: q.id, feedback: 'partial' }, 400);
  const saved = (await a('state')).state.queries.find((x) => x.id === q.id);
  assert.equal(saved.feedback, 'yes');
  assert.equal(saved.seconds, 8);
  assert.equal(saved.baseline, 21);
  assert.equal('question' in saved, false);
  const v2 = await a('addDoc', {
    ...sample,
    version: '2.0',
    body: sample.body.replace('מספר החדר', 'שעת התחלה'),
  });
  assert.deepEqual(
    (await staff('state')).state.docs.map((doc) => doc.id),
    [id],
  );
  const changed = await approve(v2.data.id);
  assert.equal(changed.state.docs.find((x) => x.id === id).status, 'archived');
  assert.deepEqual(
    (await staff('ask', { question })).data.sources.map((x) => x.docId),
    [v2.data.id],
  );
  await approve(id);
  assert.deepEqual(
    (await staff('state')).state.docs.map((doc) => doc.id),
    [id],
  );
  await a('docStatus', { id, status: 'archived' });
  await a('docStatus', { id, status: 'delete' });
  assert.deepEqual((await staff('ask', { question })).data.sources, []);
});

test('new inquiry falls back locally on missing evidence, reanalysis rejects invalid routes and quotes', async (t) => {
  const f = await desk(t),
    a = f.admin;
  await f.setup();
  await f.configure();
  const cloud = { engine: 'gemini', confirm: true };
  f.response = () => ok({ ...route, quotes: [] });
  const fresh = await a('new', { text, ...cloud }),
    id = fresh.data.id;
  const current = fresh.state.cases[0];
  assert.equal(current.analysis.engine, 'local');
  assert.ok(current.analysis.warning);
  for (const bad of [{ routeId: 'unknown' }, { quotes: ['הקלט לא כלל משפט זה.'] }]) {
    f.response = () => ok({ ...route, ...bad });
    await a('reanalyze', { id, rev: 1, ...cloud }, 422);
    assert.deepEqual((await a('state')).state.cases[0], current);
  }
  f.response = () =>
    ok({
      ...route,
      quotes: [text, text, 'מידע שגוי'],
      facts: [...route.facts, { label: 'חדר', value: '888', quote: text }],
    });
  const clean = (await a('reanalyze', { id, rev: 1, ...cloud })).state.cases[0];
  assert.equal(clean.analysis.engine, 'gemini');
  assert.deepEqual(clean.analysis.facts, route.facts);
  assert.deepEqual(clean.analysis.quotes, [text]);
  assert.equal(clean.rev, 2);
  const hazard = 'בגן רקפת יש חוט חשמל חשוף ליד שער הכניסה.';
  f.response = () => ok({ ...route, quotes: [hazard], facts: [] });
  const held = (await a('new', { text: hazard, ...cloud })).state.cases[0].analysis;
  assert.ok(held.urgent && held.ambiguous);
  assert.equal(held.routeId, 'safety');
});

test('Gemini questions require consent, validate citations and use a marked fallback on failure', async (t) => {
  const f = await desk(t),
    a = f.admin;
  await f.setup();
  await f.configure();
  const q = { question, engine: 'gemini', confirm: true };
  const empty = await a('ask', q);
  assert.deepEqual(empty.data.evidence, []);
  assert.equal(f.calls.length, 0);
  const doc = await a('addDoc', sample);
  await a('docStatus', { id: doc.data.id, status: 'approved', reviewed: true });
  await a('ask', { ...q, confirm: false }, 400);
  assert.equal(f.calls.length, 0);
  const evidence = [{ source: 1, quote: sample.body }];
  f.response = () => ok({ evidence: [...evidence, { source: 9, quote: sample.body }] });
  assert.deepEqual((await a('ask', q)).data.evidence, evidence);
  f.response = () => ok({ evidence: [{ source: 1, quote: 'יש להעביר את הטופס עד השעה שתיים.' }] });
  const bad = await a('ask', q);
  assert.ok(bad.data.warning);
  assert.deepEqual(bad.data.evidence, []);
  f.response = () => ok({ evidence: [] });
  assert.deepEqual((await a('ask', q)).data.evidence, []);
  f.response = () => new Response(f.key, { status: 403 });
  const fallback = await a('ask', q);
  assert.equal(fallback.data.engine, 'local');
  assert.ok(fallback.data.warning);
  assert.deepEqual(fallback.data.evidence, evidence);
});

test('a delayed analysis cannot overwrite a newer human decision', async (t) => {
  const f = await desk(t),
    a = f.admin;
  await f.setup();
  await f.configure();
  const {
    data: { id },
  } = await a('new', { text });
  const started = Promise.withResolvers(),
    reply = Promise.withResolvers();
  f.response = () => {
    started.resolve();
    return reply.promise;
  };
  const pending = a('reanalyze', { id, rev: 1, engine: 'gemini', confirm: true }, 409);
  try {
    await Promise.race([pending, started.promise]);
    await a('decision', { id, rev: 1, status: 'approved', routeId: 'it', reviewed: true });
  } finally {
    reply.resolve(ok(route));
  }
  await pending;
  const saved = (await a('state')).state.cases[0];
  assert.equal(saved.status, 'approved');
  assert.equal(saved.analysis.engine, 'local');
});

test('additional text preserves the original and old decision and starts a new review', async (t) => {
  const f = await desk(t);
  await f.setup();
  const a = f.admin;
  const {
    data: { id },
  } = await a('new', { text });
  await a('decision', {
    id,
    rev: 1,
    routeId: 'it',
    reviewed: true,
    status: 'waiting',
    note: 'מה שם בית הספר?',
  });
  const added = 'בית הספר נרקיסים.';
  const r = await a('append', { id, rev: 2, text: added });
  const c = r.state.cases[0];
  assert.equal(c.original, text);
  assert.equal(c.text, text + '\n\n' + added);
  assert.equal(c.history[0].status, 'waiting');
  assert.equal(c.status, 'open');
  assert.equal(c.analysis.engine, 'local');
  await a('append', { id, rev: 2, text: added }, 409);
  assert.equal(f.calls.length, 0);
});
test('admin-only live diagnostics use the two synthetic tasks and verify exact evidence; never save test key', async (t) => {
  const f = await desk(t);
  const a = f.admin;
  await f.setup(true);
  const staff = await f.staff();
  const payload = { model, key: f.key, confirm: true };
  await staff('diagnose', payload, 403);
  await a('diagnose', { ...payload, confirm: false }, 400);
  f.response = () => {
    const input = JSON.parse(f.calls.at(-1).body.contents[0].parts[0].text);
    return ok(
      input.sources
        ? { evidence: [{ source: 1, quote: input.sources[0].text }] }
        : { ...route, quotes: [input.inquiry] },
    );
  };
  const res = await a('diagnose', payload);
  assert.deepEqual(res.data, { route: true, source: true, errors: [] });
  assert.equal(res.state.hasKey, false);
  assert.equal(f.calls.length, 2);
  f.response = () =>
    ok({ routeId: 'it', quotes: ['fabricated'], evidence: [{ source: 1, quote: 'fabricated' }] });
  const failed = await a('diagnose', payload);
  assert.equal(failed.data.route, false);
  assert.equal(failed.data.source, false);
});
