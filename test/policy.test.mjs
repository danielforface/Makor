import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_DOCS, sectionsOf, retrieve, verifyEvidence } from '../policy.mjs';

const docs = SAMPLE_DOCS.map((d, i) => ({ ...d, id: 'p' + i, status: 'approved' }));
const approved = (body) => ({
  id: 'manual',
  title: 'מדריך לדוגמה',
  version: '2.1',
  status: 'approved',
  body,
});

test('section IDs are stable for blank lines, CRLF, Hebrew marks and repeated paragraphs', () => {
  const text = '  מִשְׂרָד\r\nפרטי קשר\r\n \t\r\nפרט שני\n\n\nפרט שני  ';
  assert.deepEqual(sectionsOf(text), [
    { number: 1, text: 'מִשְׂרָד\r\nפרטי קשר' },
    { number: 2, text: 'פרט שני' },
    { number: 3, text: 'פרט שני' },
  ]);
  assert.deepEqual(sectionsOf(' \r\n \n\t'), []);
  assert.deepEqual(sectionsOf(null), []);
});

test('long sections stay verbatim, bounded and well-formed even without spaces', () => {
  for (const text of ['סעיף ארוך עם נקודה. '.repeat(190), 'א' + '📂'.repeat(1300)]) {
    const parts = sectionsOf(text);
    assert.ok(parts.length > 1);
    assert.ok(
      parts.every((p) => text.includes(p.text) && p.text.length <= 1200 && p.text.isWellFormed()),
    );
    assert.equal(
      parts
        .map((p) => p.text)
        .join('')
        .replace(/\s/g, ''),
      text.replace(/\s/g, ''),
    );
  }
});

test('draft, archived, unknown and missing statuses never return content', () => {
  const body = 'את ציוד הספורט מחזירים למחסן.';
  const hidden = ['draft', 'archived', 'APPROVED', undefined, null].map((status) => ({
    ...approved(body),
    status,
  }));
  assert.deepEqual(retrieve('ציוד ספורט', hidden), []);
  assert.deepEqual(
    retrieve('ציוד ספורט', [...hidden, approved(body)]).map((d) => d.docId),
    ['manual'],
  );
  assert.deepEqual(retrieve('ציוד הספורט', [...hidden, approved(body)]), [
    { docId: 'manual', title: 'מדריך לדוגמה', version: '2.1', number: 1, text: body, score: 1 },
  ]);
});

test('Hebrew spelling, prefixes, negatives and paraphrases rank a specific paragraph first', () => {
  const cases = [
    ['אילו פרטים צריך לצרף לדיווח על תקלה בכיתת מחשבים?', 'p0', 1],
    ['מה עושים אם אין אינטרנט בכמה מחשבים בכיתה?', 'p0', 2],
    ['האם מותר לצרף סיסמא לפנייה?', 'p0', 3],
    ['איך מבקשים שינוי בתחנת האיסוף של ההסעה?', 'p1', 1],
    ['האם מותר לעלות להסעה בתחנה אחרת ללא אישור?', 'p1', 2],
    ['וּבְהַסָּעוֹת כשיש איחור?', 'p1', 3],
    ['למי מדווחים על דליפת מים במסדרון?', 'p2', 1],
    ['מה עושים אם נשבר חלון?', 'p2', 2],
    ['איך בודקים את מצב בקשת הרישום לבית ספר?', 'p3', 1],
    ['מה קורה אם חסר מסמך בהרשמה?', 'p3', 2],
    ['מתי מופיעה הודעת שיבוץ?', 'p3', 3],
  ];
  for (const [q, docId, number] of cases) {
    const [top] = retrieve(q, docs);
    assert.deepEqual([top?.docId, top?.number], [docId, number], q);
    assert.ok(docs.find((d) => d.id === docId).body.includes(top.text));
    assert.ok(top.score > 0 && top.score <= 1);
  }
});

test('unknown questions, weak words, unsupported deadlines, fees and false heading matches abstain', () => {
  for (const q of [
    '',
    null,
    '???',
    'האם ניתן?',
    'עובדי העירייה',
    'איך מגישים בקשה?',
    'מתי ההסעה?',
    'כמה עולה שינוי תחנת הסעה?',
    'מה כתובת רכזת ההסעות?',
    'מה מזג האוויר מחר?',
    'איך מדווחים על תקלה במקרן בכיתה?',
  ]) {
    assert.deepEqual(retrieve(q, docs), [], String(q));
  }
  const doc = { ...approved('פונים למזכירות.'), title: 'מחיר כרטיס נסיעה' };
  assert.deepEqual(retrieve('מחיר כרטיס נסיעה', [doc]), []);
});

test('negation must relate to the topic, not an unrelated sentence', () => {
  const a = approved('מותר להשאיר מפתח. אין להכניס מזון לחדר.');
  const b = { ...approved('אין להשאיר מפתח.'), id: 'negative' };
  assert.deepEqual(
    retrieve('האם אסור להשאיר מפתח?', [a, b]).map((r) => r.docId),
    ['negative'],
  );
});

test('identifier numbers do not leak across terms, larger numbers or decimals', () => {
  const mixed = approved(
    'את טופס 18 מגישים בחדר 17.\n\nאת טופס 170 מגישים בחדר 11.\n\nאת טופס 17.1 מגישים בחדר 3.\n\nאת טופס מספר 17 מגישים בחדר 20.',
  );
  assert.deepEqual(
    retrieve('טופס 17', [mixed]).map((r) => r.number),
    [4],
  );
  assert.deepEqual(retrieve('טופס 1', [mixed]), []);
  assert.deepEqual(
    retrieve('חדר 17', [mixed]).map((r) => r.number),
    [1],
  );
  assert.deepEqual(
    retrieve('טופס 17.1', [mixed]).map((r) => r.number),
    [3],
  );
});

test('a broad query retains ties, respects the limit and returns deterministic ranking', () => {
  const all = retrieve('הסעות', docs);
  assert.ok(all.length >= 2);
  assert.deepEqual(retrieve('הסעות', docs, 1), all.slice(0, 1));
  assert.deepEqual(retrieve('הסעות', docs, 0), []);
  assert.deepEqual(retrieve('הסעות', docs, -1), []);
});

test('quotes must match a complete sentence and the exact 1-based source', () => {
  const text = 'אין לשלוח סיסמה בדואר אלקטרוני. מותר לצרף צילום מסך אם הוסתרו פרטי הזיהוי.';
  const sources = [{ text }, { text: 'נדרש אישור בכתב.' }, { text, status: 'draft' }];
  const answer = [
    { source: 1, quote: 'לשלוח סיסמה בדואר אלקטרוני.' },
    { source: 1, quote: 'מותר לצרף צילום מסך' },
    { source: 1, quote: 'אין לשלוח סיסמה בדוא״ל.' },
    { source: 1, quote: 'נדרש אישור בכתב.' },
    { source: '2', quote: 'נדרש אישור בכתב.' },
    { source: 0, quote: text },
    { source: 3, quote: text },
    { source: 4, quote: text },
    { source: 1, quote: 'אין' },
    { source: 1, quote: '' },
    { source: 1, quote: 12 },
    null,
    { source: 1, quote: 'אין לשלוח סיסמה בדואר אלקטרוני.', extra: 'ignored' },
    { source: 1, quote: 'אין לשלוח סיסמה בדואר אלקטרוני.' },
    { source: 2, quote: 'נדרש אישור בכתב.' },
  ];
  assert.deepEqual(verifyEvidence(answer, sources), [
    { source: 1, quote: 'אין לשלוח סיסמה בדואר אלקטרוני.' },
    { source: 2, quote: 'נדרש אישור בכתב.' },
  ]);
  assert.deepEqual(verifyEvidence([{ source: 1, quote: text }], sources), [
    { source: 1, quote: text },
  ]);
  assert.deepEqual(verifyEvidence(null, sources), []);
  assert.deepEqual(verifyEvidence(answer, null), []);
});

test('a clipped multiline condition and a truncated decimal are rejected', () => {
  const text = 'אין לאשר\nהעברה של מסמכים. הסכום המותר הוא 123.45 שקלים.';
  const quotes = ['העברה של מסמכים.', 'הסכום המותר הוא 123', 'הסכום המותר הוא 123.'];
  assert.deepEqual(
    verifyEvidence(
      quotes.map((quote) => ({ source: 1, quote })),
      [{ text }],
    ),
    [],
  );
});
