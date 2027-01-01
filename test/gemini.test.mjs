import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { gemini, mask, parseResponse } from '../gemini.mjs';
import { DEFAULT_MODEL } from '../common.mjs';

// Fake transport only. Never consult the environment or send a network request.
const key = () => 'SYNTHETIC_' + randomBytes(22).toString('hex');
const wrap = (text, finishReason = 'STOP') => ({
  candidates: [{ finishReason, content: { parts: [{ text }] } }],
});
const response = (obj) => Response.json(wrap(JSON.stringify(obj)));
const mock = (responder, options = {}) => {
  const config = { apiKey: key(), model: DEFAULT_MODEL, ...options };
  const calls = [],
    delays = [];
  const ai = gemini(config, {
    fetcher: async (url, init) => {
      calls.push({ url, init });
      return responder(calls.length, config.apiKey);
    },
    sleep: async (ms) => {
      delays.push(ms);
    },
  });
  return { ai, calls, delays, config };
};

test('key in header only, structured JSON and separate system/user turns', async () => {
  const { ai, calls, config } = mock(() => response({ status: 'OK' }));
  await ai.test();
  assert.equal(calls.length, 1);
  const { url, init } = calls[0];
  assert.equal(
    url,
    'https://generativelanguage.googleapis.com/v1beta/models/' + DEFAULT_MODEL + ':generateContent',
  );
  assert.equal(init.method, 'POST');
  assert.equal(init.redirect, 'error');
  assert.ok(init.signal instanceof AbortSignal);
  assert.equal(init.headers['Content-Type'], 'application/json');
  assert.equal(init.headers['x-goog-api-key'], config.apiKey);
  assert.equal(init.body.includes(config.apiKey), false);
  const json = JSON.parse(init.body);
  assert.deepEqual(JSON.parse(json.contents[0].parts[0].text), { test: 'OK' });
  assert.equal(json.contents[0].role, 'user');
  assert.ok(json.systemInstruction.parts[0].text.length > 0);
  assert.equal(json.generationConfig.responseMimeType, 'application/json');
  assert.deepEqual(json.generationConfig.responseSchema.required, ['status']);
});

test('mask common Israeli phone, long-number and email patterns while retaining room and time', () => {
  const raw =
    'פנייה 105 בשעה 08:10. נייד +972-54-000-1234, טלפון 08-000-5678, זיהוי 000000000, דוא״ל sample+case@example.invalid.';
  const cleaned = mask(raw);
  for (const fragment of ['1234', '5678', '000000000', 'sample+case', 'example.invalid']) {
    assert.equal(cleaned.includes(fragment), false);
  }
  assert.equal(cleaned.split('[טלפון מוסתר]').length - 1, 2);
  assert.ok(cleaned.includes('[מספר מוסתר]') && cleaned.includes('[דוא״ל מוסתר]'));
  assert.ok(cleaned.includes('105') && cleaned.includes('08:10'));
});

test('mask all transmitted text fields, omit unrelated data and number policy sources from one', async () => {
  const route = { routeId: 'it', quotes: ['המחשב בחדר 4 מושבת.'] };
  const { ai, calls } = mock((n) => response(n === 1 ? route : { evidence: [] }));
  const marker = key();
  const email = 'test@example.invalid',
    phone = '055-000-0000',
    number = '000000000';
  const raw = 'המחשב בחדר 4 מושבת. ' + email + ' ' + phone + ' ' + number;
  assert.deepEqual(
    await ai.route(raw, [
      { id: 'it', name: 'מחשוב ' + phone, description: raw, keywords: [marker] },
    ]),
    route,
  );
  const docs = [
    { title: 'נוהל ' + email, text: raw, docId: marker },
    { title: 'שני', text: 'קטע נוסף', private: marker },
  ];
  assert.deepEqual(await ai.ask(raw, docs), { evidence: [] });
  for (const { init } of calls) {
    for (const item of [email, phone, number, marker])
      assert.equal(init.body.includes(item), false);
  }
  const payload = calls.map((c) => JSON.parse(c.init.body));
  const [r, q] = payload.map((p) => JSON.parse(p.contents[0].parts[0].text));
  assert.equal(r.inquiry, mask(raw));
  assert.deepEqual(r.routes, [{ id: 'it', name: mask('מחשוב ' + phone), description: mask(raw) }]);
  assert.equal(q.question, mask(raw));
  assert.deepEqual(
    q.sources,
    docs.map(({ title, text }, i) => ({ source: i + 1, title: mask(title), text: mask(text) })),
  );
  const [routing, policy] = payload.map((p) => p.generationConfig.responseSchema);
  for (const name of ['routeId', 'quotes', 'facts', 'urgent', 'ambiguous'])
    assert.ok(routing.required.includes(name));
  assert.equal(policy.properties.evidence.items.properties.source.type, 'INTEGER');
});

test('retry transient HTTP and transport errors with bounded exponential backoff', async () => {
  const { ai, calls, delays } = mock((n) => {
    if (n === 1) return new Response('', { status: 429 });
    if (n === 2) throw new Error('mock network failure');
    if (n === 3) return new Response('', { status: 503 });
    if (n === 4) return new Response('', { status: 500 });
    return response({ status: 'OK' });
  });
  await ai.test();
  assert.equal(calls.length, 5);
  assert.deepEqual(delays, [1000, 2000, 4000, 8000]);
});

test('transient failures stop after five attempts, suppressing transport details', async () => {
  for (const failure of ['network', 'throttle']) {
    const { ai, calls, delays, config } = mock((n, secret) => {
      if (failure === 'network') throw new Error('opaque upstream detail ' + secret);
      return new Response('opaque upstream detail ' + secret, { status: 429 });
    });
    await assert.rejects(
      ai.test(),
      (e) =>
        e.status === 502 &&
        !e.message.includes(config.apiKey) &&
        !e.message.includes('opaque upstream detail'),
    );
    assert.equal(calls.length, 5);
    assert.equal(delays.length, 4);
  }
});

test('permanent errors are not retried and never reveal upstream content or key', async () => {
  for (const status of [400, 401, 403, 404]) {
    const { ai, calls, delays, config } = mock(
      (n, secret) => new Response('upstream payload ' + secret, { status }),
    );
    await assert.rejects(
      ai.test(),
      (e) =>
        e.status === 502 &&
        e.message.includes(String(status)) &&
        !e.message.includes('upstream payload') &&
        !e.message.includes(config.apiKey),
    );
    assert.equal(calls.length, 1);
    assert.deepEqual(delays, []);
  }
  for (const invalid of [{ apiKey: '' }, { model: 'invalid' }, { model: 'gemini-model/extra' }]) {
    const { ai, calls } = mock(() => response({ status: 'OK' }), invalid);
    await assert.rejects(ai.test(), { status: 400 });
    assert.equal(calls.length, 0);
  }
});

test('first candidate ignores thought parts, accepts fenced JSON and rejects incomplete answers', async () => {
  const ok = wrap('~~~json\n{"status":"OK"}\n~~~');
  ok.candidates[0].content.parts.unshift({ thought: true, text: '{"status":"IGNORE"}' });
  ok.candidates.push(...wrap('{"status":"OTHER"}').candidates);
  assert.deepEqual(parseResponse(ok), { status: 'OK' });
  for (const input of [
    {},
    wrap(''),
    wrap('broken {'),
    wrap('{"status":"OK"}', 'MAX_TOKENS'),
    wrap('{"status":"OK"}', 'SAFETY'),
    { candidates: [{ content: { parts: [{ thought: true, text: 'private' }] } }] },
  ]) {
    assert.throws(() => parseResponse(input), { status: 502 });
  }
  const { ai } = mock(() => response({ status: 'NOT_OK' }));
  await assert.rejects(ai.test(), { status: 502 });
});
