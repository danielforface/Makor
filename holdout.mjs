import { readFileSync } from 'node:fs';
import { analyzeLocal, DEFAULT_ROUTES } from './engine.mjs';
const rows = JSON.parse(readFileSync(new URL('./fixtures/holdout.json', import.meta.url)));
const baseline = structuredClone(DEFAULT_ROUTES);
for (const r of baseline)
  r.keywords = r.keywords.filter(
    (k) => !['לשבץ', 'משובץ', 'משובצת', 'לשיבוץ', 'תריס', 'תריסים', 'חלונות', 'דלתות'].includes(k),
  );
for (const [title, routes] of [
  ['לפני הרחבת אוצר המילים', baseline],
  ['אחרי ההרחבה · בדיקת רגרסיה', DEFAULT_ROUTES],
]) {
  let ok = 0,
    errors = [];
  for (const { id, expected, text } of rows) {
    const r = analyzeLocal(text, routes);
    const predicted = r.ambiguous && r.alternatives.length > 1 ? 'mixed' : r.routeId;
    if (predicted === expected) ok++;
    else errors.push({ id, expected, predicted });
  }
  console.log(title + ' · ' + ok + '/' + rows.length);
  if (errors.length) console.table(errors);
  if (routes === DEFAULT_ROUTES && process.argv.includes('--strict') && errors.length)
    process.exitCode = 1;
}
