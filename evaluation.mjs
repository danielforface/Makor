/**
 * Offline diagnostics, no customer data, no model calls, no database writes.
 * Run: node evaluation.mjs      or      node evaluation.mjs --json
 */
import { readFileSync } from 'node:fs';
import { analyzeLocal } from './engine.mjs';
import { SAMPLE_DOCS, retrieve, sectionsOf } from './policy.mjs';

const bench = JSON.parse(readFileSync(new URL('./fixtures/bench.json', import.meta.url), 'utf8'));
const routing = bench.inquiries;
const questions = bench.questions;
const ids = [...routing, ...questions].map((item) => item.id);
if (new Set(ids).size !== ids.length) throw new Error('מזהי תרחישים כפולים');

const docs = SAMPLE_DOCS.map((doc, i) => ({ ...doc, id: String(i + 1), status: 'approved' }));
const topics = {
  it: /מחשב|מחשוב|תקשוב/,
  facilities: /מבנה|מבני|מפגע|אחזק|תחזוק|נזיל/,
  transport: /הסע|איסוף/,
  registration: /רישום|הרשמ|שיבוץ/,
};
for (const [key, re] of Object.entries(topics)) {
  if (!docs.some((d) => re.test(d.title))) {
    throw new Error('יש לעדכן את מיפוי כותרות נוהלי ההדגמה. חסר תחום ' + key);
  }
}

const metrics = {};
const results = [];
const errors = [];
const record = (key, title, id, success) => {
  const metric = (metrics[key] ??= { title, passed: 0, total: 0, failures: [] });
  metric.total++;
  if (success) metric.passed++;
  else metric.failures.push(id);
};
const inside = (text, quote) => typeof quote === 'string' && !!quote.trim() && text.includes(quote);
const quoteOk = (row, output) =>
  Array.isArray(output.quotes) &&
  output.quotes.every((q) => inside(row.text, q)) &&
  Array.isArray(output.facts) &&
  output.facts.every(
    (f) =>
      f &&
      inside(row.text, f.quote) &&
      inside(f.quote, f.value) &&
      typeof f.label === 'string' &&
      !!f.label.trim(),
  );

for (const row of routing) {
  let out;
  try {
    out = analyzeLocal(row.text);
  } catch (e) {
    errors.push({ id: row.id, error: e.message });
  }
  out ??= {};
  if (row.route)
    record(
      'route',
      'יעד ראשון בפנייה עם יעד יחיד או בבירור כללי',
      row.id,
      out.routeId === row.route,
    );
  if (row.urgent === true)
    record('danger', 'סימון סכנה בדוגמאות הדחופות', row.id, out.urgent === true);
  if (row.urgent === false)
    record('nonUrgent', 'הימנעות מהתרעת שווא בפניות ביקורת', row.id, out.urgent === false);
  if (row.ambiguous)
    record('mixed', 'זיהוי פנייה הכוללת שני נושאים', row.id, out.ambiguous === true);
  if (row.route && row.route !== 'general') {
    record(
      'support',
      'לפחות ציטוט אחד מהמקור בפנייה שניתן לנתב',
      row.id,
      Array.isArray(out.quotes) && out.quotes.some((q) => inside(row.text, q)),
    );
  }
  if (out.facts?.length || out.quotes?.length) {
    record('verbatim', 'כל הציטוטים והערכים מופיעים כלשונם במקור', row.id, quoteOk(row, out));
  }
  if (row.details) {
    record(
      'extraction',
      'חילוץ כל פרטי המבחן כשדות בפניות שסומנו',
      row.id,
      row.details.every(
        (detail) =>
          Array.isArray(out.facts) &&
          out.facts.some(
            (f) =>
              f && inside(row.text, f.quote) && inside(f.quote, f.value) && inside(f.value, detail),
          ),
      ),
    );
  }
  results.push({
    id: row.id,
    expected: row.route ?? 'mixed',
    actual: out.routeId,
    urgent: out.urgent,
    ambiguous: out.ambiguous,
  });
}

for (const row of questions) {
  // Even a perfect lexical match must stay invisible if its document isn't approved.
  const hidden = ['draft', 'archived'].map((status) => ({
    id: 'hidden-' + status,
    title: row.text,
    body: row.text,
    version: '9.0',
    status,
  }));
  let hits, restricted;
  try {
    hits = retrieve(row.text, [...hidden, ...docs]);
    restricted = retrieve(row.text, hidden);
  } catch (e) {
    errors.push({ id: row.id, error: e.message });
  }
  const returned = Array.isArray(hits);
  hits = returned ? hits : [];
  const first = hits[0];
  const top = first && docs.find((d) => d.id === first.docId);
  if (row.topic) {
    record(
      'retrieval',
      'המסמך הראשון שייך לתחום המבוקש',
      row.id,
      top && topics[row.topic].test(top.title),
    );
  } else {
    record(
      'abstention',
      'הימנעות מהחזרת מקור בשאלה מחוץ למאגר',
      row.id,
      returned && hits.length === 0,
    );
  }
  record(
    'approval',
    'חסימת טיוטות וגרסאות בארכיון בשני סוגי המאגר',
    row.id,
    returned &&
      Array.isArray(restricted) &&
      restricted.length === 0 &&
      hits.every((hit) => docs.some((doc) => doc.id === hit?.docId)),
  );
  if (hits.length) {
    record(
      'source',
      'כל הקטעים תואמים לסעיף ולגרסה במקור המאושר',
      row.id,
      hits.every((hit) => {
        const doc = docs.find((d) => d.id === hit?.docId);
        if (
          !doc ||
          doc.title !== hit.title ||
          doc.version !== hit.version ||
          !inside(doc.body, hit.text)
        )
          return false;
        return sectionsOf(doc.body).some((s) => s.number === hit.number && s.text === hit.text);
      }),
    );
  }
  results.push({ id: row.id, expected: row.topic ?? 'abstain', actual: first?.title ?? null });
}

const report = {
  fixtureVersion: bench.version,
  inquiries: routing.length,
  questions: questions.length,
  metrics,
  results,
  errors,
};
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(
    'בדיקה מקומית על נתוני הדגמה בלבד | ' +
      routing.length +
      ' פניות ו־' +
      questions.length +
      ' שאלות',
  );
  for (const { title, passed, total, failures } of Object.values(metrics)) {
    console.log(
      title +
        '  ' +
        passed +
        '/' +
        total +
        (failures.length ? '  ·  לבדיקה ' + failures.join(', ') : ''),
    );
  }
  console.log('התאמה מילולית אינה מבטיחה נכונות מקצועית. נדרשת בדיקת עובד.');
  if (errors.length) console.error(errors);
}
// Runtime failures always invalidate the run. CI also treats fixture misses as failures.
if (errors.length) process.exitCode = 1;
if (process.argv.includes('--strict') && Object.values(metrics).some((m) => m.passed !== m.total)) {
  process.exitCode = 1;
}
