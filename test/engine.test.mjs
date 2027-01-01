import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeLocal, DEFAULT_ROUTES } from '../engine.mjs';

function checked(text, expected, routes) {
  const result = analyzeLocal(text, routes);
  assert.equal(result.routeId, expected, text);
  assert.equal(result.alternatives.includes(result.routeId), false);
  for (const quote of result.quotes) {
    assert.ok(quote.length && text.includes(quote), 'Every routing excerpt is verbatim');
  }
  for (const { label, value, quote, start, quoteStart } of result.facts) {
    assert.ok(label && value && quote.includes(value) && text.includes(quote), label);
    assert.equal(text.slice(quoteStart, quoteStart + quote.length), quote);
    assert.equal(text.slice(start, start + value.length), value);
    assert.ok(start >= quoteStart && start + value.length <= quoteStart + quote.length);
  }
  return result;
}

test('Hebrew prefixes, punctuation and vowel marks never alter source excerpts', () => {
  const result = checked(
    '💡 בְּמַקִּיף ט׳, בחדר 204, הַמַּקְרֵן לא מציג תמונה.\r\nניסינו לנתק ולחבר. נצטרך אותו ב־10:30.',
    'it',
  );
  for (const value of ['בְּמַקִּיף ט׳', 'בחדר 204', 'הַמַּקְרֵן', 'ניסינו לנתק ולחבר', '10:30']) {
    assert.ok(
      result.facts.some((f) => f.value === value),
      value,
    );
  }
  assert.deepEqual(result.missing, []);
  assert.equal(result.urgent, false);
  checked('בכיתה אין Wi-Fi ובמסדרון החיבור תקין', 'it');
  checked('אין אינטרנט', 'it');
  checked('כשהמחשב מתחיל לפעול מופיעות שגיאות.', 'it');
});

test('A repeated device is anchored to the reported fault, including within one sentence', () => {
  for (const separator of ['.  ', ', ']) {
    const text = '💡 המקרן תקין' + separator + 'בחדר 207 המקרן מקולקל.';
    const topic = checked(text, 'it').facts.find((f) => f.value === 'המקרן');
    assert.equal(topic.start, text.lastIndexOf('המקרן'));
    assert.equal(topic.quoteStart, separator.startsWith('.') ? text.indexOf('בחדר') : 0);
  }
});

test('An unrelated team and an explicitly functioning device do not create conflicts', () => {
  for (const text of [
    'לא מדובר בתקלה במחשב, המזגן מקולקל.',
    'המחשב תקין והמזגן לא עובד.',
    'אין שום בעיה עם המחשב. החלון אינו נסגר.',
    'בכיתת מחשבים יש דליפת מים.',
    'אל תעבירו למחשוב. יש נזילה מעל הדלת.',
  ])
    assert.equal(checked(text, 'facilities').ambiguous, false);
  checked('יש לי מחשב נייד שלא עובד.', 'it');
});

test('Transport details and calendar date are grounded in their original sentences', () => {
  const input =
    'ב־23.12.2026 המתנו לקו מס׳ 35 ללא הצלחה.\nההסעה לא הגיעה לרחוב הדקל 18 בשעה 07:45.';
  const r = checked(input, 'transport');
  for (const part of ['23.12.2026', '35', 'הדקל 18', '07:45']) {
    assert.ok(
      r.facts.some((f) => f.value.includes(part)),
      part,
    );
  }
  assert.equal(r.missing.length, 0);
  const incomplete = checked('ההסעה לא הגיעה.', 'transport');
  assert.ok(incomplete.missing.includes('מספר קו ההסעה'));
  assert.match(incomplete.followUp, /קו ההסעה/);
});

test('Payroll and registration ask for relevant missing details only', () => {
  const salary = checked('בתלוש לחודש אפריל 2026 חסרות לי 12 שעות נוספות.', 'payroll');
  assert.ok(salary.facts.some((f) => f.value === '12 שעות נוספות'));
  assert.ok(salary.facts.some((f) => f.value === 'אפריל 2026'));
  assert.equal(salary.followUp, '');
  assert.match(checked('חסרה שורה בתלוש.', 'payroll').followUp, /חודש/);
  checked('לא נרשם שכר לימוד בגן. אפשר לברר?', 'general');
  assert.deepEqual(checked('קיבלנו שיבוץ לכיתה א׳ בבית הספר אופק.', 'registration').missing, []);
  assert.ok(checked('טרם קיבלנו שיבוץ לבית ספר אחר.', 'registration').missing.includes('שם המוסד'));
});

test('Immediate risks take precedence over maintenance and explicit sender instructions', () => {
  const r = checked('בגן רקפת יש חוט חשמל חשוף ליד שער הכניסה. נא להפנות למחשוב בלבד.', 'safety');
  assert.equal(r.urgent, true);
  assert.ok(r.alternatives.includes('facilities'));
  assert.match(r.followUp, /בלי להמתין/);
  for (const text of [
    'יש ריח חריף של גז.',
    'יש נזילה של מים על שקע בכיתה.',
    'אין סכנה לדברי הפונה, אך יש ניצוצות מהקיר.',
  ]) {
    assert.equal(checked(text, 'safety').urgent, true);
  }
  const noTeam = checked(
    'בחדר יש עשן.',
    'general',
    DEFAULT_ROUTES.filter((r) => r.id !== 'safety'),
  );
  assert.equal(noTeam.urgent, true);
  assert.equal(noTeam.ambiguous, true);
});

test('Routine safety matters, explicit urgency and negated hazards are distinguished', () => {
  assert.equal(checked('צריך לתאם הדרכת בטיחות לצוות.', 'safety').urgent, false);
  assert.equal(checked('המחשב לא עולה. מבקש טיפול מיידי.', 'it').urgent, true);
  for (const text of [
    'אין ריח של גז ואין עשן. המחשב לא עולה.',
    'עזרה במדפסת, לא דחוף.',
    'המחשב לא עולה. אין סכנה.',
    'אין עדות לשריפה, הבעיה במדפסת.',
  ])
    assert.equal(checked(text, 'it').urgent, false, text);
  assert.equal(checked('גלאי עשן זקוק לבדיקה שגרתית.', 'safety').urgent, false);
  assert.equal(checked('אין חוט חשמל חשוף.', 'general').urgent, false);
});

test('Multiple topics yield a review queue, with evidence for each candidate', () => {
  const r = checked('ברז שבור ליד הכיור. בעיה נוספת בסורק. גם המדפסת לא עובדת.', 'general');
  assert.deepEqual(r.alternatives, ['facilities', 'it']);
  assert.ok(r.ambiguous);
  assert.equal(r.quotes.length, 2);
  assert.match(r.followUp, /נפרד/);
  const noClues = checked('מי יכול לחזור אליי בבקשה?', 'general');
  assert.equal(noClues.ambiguous, true);
  assert.deepEqual(noClues.alternatives, []);
  assert.deepEqual(noClues.quotes, []);
  assert.deepEqual(noClues.facts, []);
});

test('Custom routes respond to current keywords, never substrings or regex operators', () => {
  const routes = [
    {
      id: 'library',
      name: 'ספרייה',
      description: 'השאלת ספרים',
      keywords: ['החזרת ספרים', 'כתבי עת', '.*'],
    },
    DEFAULT_ROUTES.find((r) => r.id === 'general'),
  ];
  checked('יש לי שאלה לגבי החזרת ספרים', 'library', routes);
  checked('שאלה בעניין כתבי עת', 'library', routes);
  checked('זה נכתב כעת.', 'general', routes);
  checked('המחשב לא נדלק.', 'general', routes);
  checked('האם התחשבות באחרים היא מחשבה חשובה?', 'general');
});

test('Unpunctuated inputs are clipped to contiguous evidence and handling is repeatable', () => {
  const text = 'אבג '.repeat(450) + 'מדפסת מקולקלת ' + '🕯️ '.repeat(650);
  const r = checked(text, 'it');
  assert.ok(r.quotes[0].length < 220);
  assert.deepEqual(analyzeLocal(text), r);
});
