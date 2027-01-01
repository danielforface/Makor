// Local, deterministic triage. All findings retain offsets into the ORIGINAL
// UTF-16 string. Normalization is used only to look up words, never for display.
const route = (id, name, description, words) => ({
  id,
  name,
  description,
  keywords: words.split('|'),
});

export const DEFAULT_ROUTES = [
  route(
    'it',
    'תמיכה במחשוב',
    'ציוד מחשוב, תקשורת, תוכנות וגישה למערכות',
    'מחשוב|מחשב|מחשבים|לפטופ|מקרן|מקרנים|מדפסת|מדפסות|הדפסה|התחברות לפורטל|סורק|מסך|כבל HDMI|מקלדת|עכבר|עמדת מחשב|טאבלט|אינטרנט|רשת אלחוטית|רשת תקשורת|רשת המחשוב|חיבור לרשת|רשת המחשבים|נתב|ראוטר|Wi-Fi|wifi|וייפיי|וויפי|שרת|סיסמה|סיסמא|הרשאות|חשבון משתמש|דואר אלקטרוני|תיבת הדואר|תוכנה|כניסה למערכת|להתחבר למערכת|לא מצליח להתחבר|לא מצליחה להתחבר|אופיס|Teams|Zoom',
  ),
  route(
    'facilities',
    'אחזקת מבנים',
    'הכיתות, המבנה, התחזוקה והתשתיות הפיזיות',
    'מזגן|מזגנים|מיזוג|מזגני|נזילת מים|נזילה|נזילות|רטיבות|הצפה|דליפת מים|דליפה מהתקרה|צינור|צנרת|ברז|ביוב|סתימה|אסלה|כיור|חלון|תריס|תריסים|חלונות|דלתות|דלת|מנעול|חשמל|תאורה|תקרה|ריצוף|ריהוט|שקע|תיקון שער|תחזוקה|אחזקה|ניקיון',
  ),
  route(
    'transport',
    'הסעות תלמידים',
    'קווי הסעה, איסוף, תחנות וליווי בהסעות',
    'הסעה|הסעות|הסעת תלמידים|הסעת ילדים|הסעת הבוקר|אוטובוס|מיניבוס|תחנת איסוף|תחנת האיסוף|שעת האיסוף|נהג ההסעה|מלווה בהסעה|מסלול הנסיעה',
  ),
  route(
    'payroll',
    'שכר ונוכחות',
    'תלושי שכר, שעות עבודה, דיווחי נוכחות ותשלומים לעובדים',
    'משכורת|משכורות|שכר|תלוש|תלושים|תלוש שכר|תלוש השכר|ניכוי|ניכויים|שעות נוספות|גמול השתלמות|ימי חופשה|ימי מחלה|דוח נוכחות|דוח הנוכחות|דיווח נוכחות|דיווח שעות|שעון נוכחות|החזר נסיעות|דמי הבראה|טופס 106|טופס 101',
  ),
  route(
    'registration',
    'רישום ושיבוץ',
    'רישום למוסדות חינוך, שיבוץ ומעבר בין מוסדות',
    'רישום|הרשמה|לרשום|להירשם|שיבוץ|לשבץ|משובץ|משובצת|לשיבוץ|שובץ|שובצה|שובצו|שיבצו|בקשת העברה|מעבר בית ספר|מעבר בין בתי ספר|אזור רישום|שיבוצו|שיבוצה|ערעור על השיבוץ',
  ),
  route(
    'safety',
    'בטיחות וביטחון',
    'מפגעים, סיכוני בטיחות ואבטחת מוסדות',
    'בטיחות|מפגע|אבטחה|מאבטח|מאבטחת|מיגון|מרחב מוגן|מקלט|גלאי עשן|מערכת גילוי אש|גדר פרוצה|שער פרוץ|תרגיל חירום',
  ),
  route('general', 'בירור ראשוני', 'בדיקת עובד כאשר חסרים פרטים או נדרשים כמה גורמים', ''),
].map((r) => ({ ...r, keywords: r.keywords.filter(Boolean) }));

// Signals for immediate human review, NOT a severity diagnosis. They remain
// active if an administrator edits or removes a route.
const HAZARDS =
  'סכנה|מסוכן|מסוכנת|סכנת נפילה|סכנת חיים|סכנת התחשמלות|התחשמלות|התחשמל|התחשמלה|התחשמלו|מכת חשמל|קצר חשמלי|חוט חשוף|חוטי חשמל חשופים|חוטים חשופים|חוט חשמל חשוף|כבל חשמל חשוף|כבל חשוף|חשמל חשוף|שקע שבור|שקע חשוף|שקע שרוף|שקע מעלה עשן|ניצוצות|שריפה|שרפה|דליקה|עולה באש|עשן|ריח שרוף|ריח של שריפה|פליטת עשן|מים על שקע|מים לשקע|מים על לוח החשמל|מים ללוח החשמל|דליפת גז|ריח גז|ריח של גז|ריח חריף של גז|ריח חזק של גז|ריח חלש של גז|ריח קל של גז|ריח חריג של גז|מריחים גז|מריח גז|מריחה גז|חשד לדליפת גז|תקרה קורסת|קריסת תקרה|מעקה שבור|זכוכית שבורה|נפצע|נפצעה|נפגעים|אלימות|איום|תקיפה|חפץ חשוד|ילד נעול|ילדה נעולה|ילד לכוד|ילדה לכודה|ילד ננעל|ילדה ננעלה|תלמיד ננעל|תלמידה ננעלה|ילד נשכח|ילדה נשכחה|מצב חירום'.split(
    '|',
  );
const PRIORITY =
  'דחוף|דחופה|דחופים|בדחיפות|מיידי|מיידית|מיידי ביותר|טיפול מיידי|באופן מידי|מקרה חירום'.split('|');
const GENERAL = 'general';

function normalize(word) {
  return word
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\p{M}"׳״’‘']/gu, '');
}

function variants(word) {
  // Only recognized Hebrew proclitics, and only before a word, never inside it.
  const keys = [word];
  if (/^[א-ת]/u.test(word)) {
    for (const length of [1, 2, 3, 4]) {
      if (word.length - length < 2) break;
      if (/^ו?(?:כש|ש)?[בכלמה]?ה?$/u.test(word.slice(0, length))) keys.push(word.slice(length));
    }
  }
  return keys;
}

function tokenize(text) {
  const words = [];
  const pattern = /[\p{L}\p{N}][\p{L}\p{N}\p{M}"׳״’‘']*/gu;
  let previous = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index,
      end = start + match[0].length;
    const key = normalize(match[0]);
    const gap = text.slice(previous, start);
    words.push({
      start,
      end,
      key,
      keys: variants(key),
      boundary: /[^ \t\-־‐‑–—\u00a0\u200e\u200f]/u.test(gap),
    });
    previous = end;
  }
  return words;
}

function phraseIndex(routes) {
  const index = new Map();
  const add = (type, id, phrase) => {
    const terms = tokenize(phrase).map((t) => t.key);
    if (!terms.length) return;
    const group = index.get(terms[0]) || [];
    group.push({ type, id, terms });
    index.set(terms[0], group);
  };
  for (const r of routes) {
    if (r.id !== GENERAL) for (const word of r.keywords) add('topic', r.id, word);
  }
  for (const word of HAZARDS) add('hazard', 'safety', word);
  for (const word of PRIORITY) add('priority', null, word);
  return index;
}

// Avoid redirecting a report to a team merely because the writer ruled it
// out. Absence of a *service* (e.g. אין אינטרנט) is itself a report.
function incidental(words, start, end, type) {
  const preceding = [];
  for (let i = start; i > 0 && !words[i].boundary && preceding.length < 6; i--) {
    if (/^(?:אבל|אלא|אך|ועדיין|לעומת|ויש)$/u.test(words[i - 1].key)) break;
    preceding.unshift(words[i - 1].key);
  }
  const following = [];
  for (let i = end + 1; i < words.length && !words[i].boundary && following.length < 4; i++) {
    following.push(words[i].key);
  }
  const left = preceding.join(' '),
    right = following.join(' ');
  if (
    /(?:^| )ו?לא (?:מדובר|מדברים|התכוונתי) (?:ב?תקלה|ב?בעיה|ב?שאלה|ב?פנייה|ב?נושא)(?: של| על| לגבי| עם)?$/u.test(
      left,
    )
  )
    return true;
  if (
    /(?:^| )(?:ו?לא (?:מדובר|קשור|קשורה|שייך|שייכת|נוגע|נוגעת)(?: ל| ב)?|(?:ו?אין|ללא|לא קיימת) (?:שום )?(?:בעיה|תקלה|קשר|צורך|סימן|חשש)(?: עם| של| ב)?|שללנו|נשלל|נשללה|אל (?:תעבירו|תנתבו|תשלחו)(?: את (?:זה|הפנייה|הפניה))?)$/u.test(
      left,
    )
  )
    return true;
  if (
    /^(?:הוא |היא |כבר )?(?:תקין|תקינה|תקינים|תקינות|בסדר|טופלה|טופל|תוקן|תוקנה|פועל היטב|פועלת היטב|עובד כרגיל|עובדת כרגיל|ללא תקלה|נשללה|נשלל|לא קיים|לא קיימת)(?: |$)/u.test(
      right,
    )
  )
    return true;
  if (
    type !== 'topic' &&
    /(?:^| )(?:ו?אין|ו?לא|ו?ללא|אינו|אינה|אין כאן|ללא כל|אין שום|לא היתה|לא הייתה|לא היה|אין סימני|אין סימנים של|אין חשש(?: ל)?|אין עדות(?: ל)?|לא נצפו|לא נצפה|נשללה האפשרות של|תרגיל|גלאי|גלאים לגילוי|נוהל|מערכת גילוי|הדרכת|תרגול|מניעת|גילוי|כיבוי)$/u.test(
      left,
    )
  )
    return true;
  if (
    type !== 'topic' &&
    /^(?:לא נשקפת|חלפה|הוסרה|נשללה|מזויפת|שווא|כובתה|הסתיימה)(?: |$)/u.test(right)
  )
    return true;
  // In a statement of possession a device can be background context rather
  // than the subject. Indicators of a malfunction retain the candidate.
  if (
    type === 'topic' &&
    /(?:^| )יש (?:לי|לנו|להם|לה|לו)$/u.test(left) &&
    words[start].keys.some((k) => /^(?:מחשב|לפטופ|טאבלט|מדפסת)$/u.test(k)) &&
    /^(?:בבית|בעבודה|משלי|פרטי|אישי|נייד|נייח)(?: |$)/u.test(right) &&
    !/(?:בעיה|תקלה|מקולקל|תקול|שבור|לא |אינו |תקוע)/u.test(right)
  )
    return true;
  if (
    type === 'topic' &&
    words[start].keys.includes('שכר') &&
    /^(?:לימוד|דירה|דירות|דירת|טרחה)(?: |$)/u.test(right)
  )
    return true;
  if (type === 'topic' && words[start].keys.includes('מחשבים') && /(?:חדר|מעבדת|כיתת)$/u.test(left))
    return true;
  return false;
}

function eventsFor(text, words, routes) {
  const index = phraseIndex(routes),
    events = [];
  let excludedUntil = -1;
  for (let i = 0; i < words.length; i++) {
    for (const key of words[i].keys)
      for (const phrase of index.get(key) || []) {
        const j = i + phrase.terms.length - 1;
        if (j >= words.length) continue;
        if (
          !phrase.terms.every(
            (term, n) => n === 0 || (!words[i + n].boundary && words[i + n].keys.includes(term)),
          )
        )
          continue;
        if (j <= excludedUntil) continue;
        if (incidental(words, i, j, phrase.type)) {
          // A denied multi-word hazard may include a shorter trigger.
          if (phrase.type === 'hazard') excludedUntil = Math.max(excludedUntil, j);
          continue;
        }
        const start = words[i].start,
          end = words[j].end;
        events.push({ ...phrase, start, end, value: text.slice(start, end) });
      }
  }
  return events;
}

// Choose a sentence as supporting evidence. For unusually long, unpunctuated
// text return a short *contiguous* excerpt without an inserted ellipsis.
function evidence(text, start, end) {
  const floor = Math.max(0, start - 72),
    ceiling = Math.min(text.length, end + 96);
  let a = start,
    b = end;
  const boundary = (i) =>
    /[!?;\n\r]/u.test(text[i]) ||
    (text[i] === '.' && !(/\d/u.test(text[i - 1]) && /\d/u.test(text[i + 1])));
  while (a > floor && !boundary(a - 1)) a--;
  while (b < ceiling && !boundary(b)) b++;
  if (b < text.length && boundary(b) && !/[\n\r]/u.test(text[b])) b++;
  if (a === floor && a > 0 && !/\s/u.test(text[a - 1])) {
    while (a < start && !/\s/u.test(text[a])) a++;
  }
  if (b === ceiling && b < text.length && !/\s/u.test(text[b])) {
    while (b > end && !/\s/u.test(text[b - 1])) b--;
  }
  const quote = text.slice(a, b).trim();
  return { quote, quoteStart: text.indexOf(quote, a) };
}

const STOP_WORD =
  /^(?:את|אל|של|על|אבל|אצל|יש|ויש|אין|ואין|היה|הייתה|היתה|הם|היא|הוא|עם|גם|כבר|אני|אנחנו|לא|נא|צריך|צריכה|צריכים|מבקש|מבקשת|דיווח|דיווחו|מצאו|נמצא|קיים|קיימת|מול|ליד|לאחר|החל|כל|מאז|עד|היום|אתמול|מחר|עכשיו|הבוקר|הערב|חסרות|חסר|חסרה|לאחרונה|מספר|שבו|שבה|שלנו|הבא|התלמידים|הילדים|ללא|שוב|מדווחים|בשנת|בן|בת|ממתינים|אנו|לומד|לומדת|בבקשה|קרתה|נתקלנו|מתקיים|התקלקל|התקלקלה|הפסיק|הפסיקה|ניתן|דורש|צריך|נדרשת|מושבת|מושבתת|הגיע|הגיעה|מגיע|מגיעה|מתחיל|מתחילה|התחיל|התחילה|נשבר|נשברה|נשפך|מטפטף|נפל|נפלה|נשאר|נשארה|נדלק|נכבה|עובד|עובדת|מופיע|מופיעה|מלא|אבקש)$/u;
const PLACE_STOP =
  /^(?:אחר|אחרת|מרוחק|מרוחקת|חדש|חדשה|לפני|קרוב|קרובה|דחוף|דחופה|מקומי|בשכונה|ילדים|רוצה|רוצים|שמעוניינים|כיתה|כיתות|חדר|מעבדה|קומה|שער|כניסה|רחוב|שדרות|דרך|ביהס|בית|ספר|ביתספר|תיכון|מקיף|גן|מעון|חטיבה|הנהלה|תאריך|שעה|קו|תחנה|בעיה|תקלה|מחשב|מקרן|עמדה|מזגן|מדפסת|אינטרנט|הסעה|רישום|שיבוץ|דליפה|נזילה|סכנה|חוט|דלת|חשמל|שקע|ריח|חצר|שיעור|שירותים|צוות|רשת|מסך|סיסמה|סיסמא)$/u;
const MONTH = /^(?:ינואר|פברואר|מרס|מרץ|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר)$/u;

function extract(text, words, hits, selected, alert, ambiguous) {
  const items = [],
    seen = new Set();
  const add = (key, label, start, end) => {
    if (seen.has(key) || end <= start) return;
    const value = text.slice(start, end),
      { quote, quoteStart } = evidence(text, start, end);
    if (start < quoteStart || end > quoteStart + quote.length) return;
    seen.add(key);
    items.push({ label, value, quote, start, quoteStart });
  };
  const topic = hits.find((h) => h.id === selected) || hits[0];
  if (topic) add('topic', ambiguous ? 'נושא ראשון' : 'נושא הפנייה', topic.start, topic.end);
  if (ambiguous && topic) {
    const other = hits.find((h) => h.id !== topic.id);
    if (other) add('other', 'נושא נוסף', other.start, other.end);
  }
  if (alert && alert !== topic)
    add(
      'priority',
      alert.type === 'hazard' ? 'סימן לסיכון' : 'בקשת דחיפות',
      alert.start,
      alert.end,
    );
  for (let i = 0; i < words.length; i++) {
    const w = words[i],
      next = words[i + 1];
    const has = (key) => w.keys.includes(key);
    const includes = (re) => w.keys.some((v) => re.test(v));
    if (includes(MONTH) && !(w.key === 'מאי' && words[i - 1]?.keys.includes('גן'))) {
      add(
        'month',
        'חודש',
        w.start,
        next && !next.boundary && /^20\d\d$/u.test(next.key) ? next.end : w.end,
      );
    }
    if (includes(/^(?:היום|אתמול|מחר|שלשום|הבוקר|הערב|הצהריים)$/u)) {
      add('relative', 'מועד שצוין', w.start, w.end);
    }
    if (includes(/^(?:מזכירות|מסדרון|ספרייה|ספריה|חצר|מעבדה|מטבח|מדרגות|מקלט|מחסן)$/u)) {
      if (!has('מעבדה') || !next || next.boundary || !/^\d/u.test(next.key))
        add('zone', 'מקום שצוין', w.start, w.end);
    }
    if (selected === 'it' && includes(/^(?:ניסינו|ניסיתי|החלפתי|החלפנו|בדקתי|בדקנו)$/u)) {
      let j = i;
      while (j + 1 < words.length && !words[j + 1].boundary && words[j + 1].end - w.start < 96) j++;
      if (j > i) add('attempt', 'מה כבר נוסה', w.start, words[j].end);
    }
    if (!next || next.boundary) continue;
    if (
      selected === 'payroll' &&
      next.keys.includes('שעות') &&
      /^(?:\d{1,3}|שתי|שלוש|ארבע|חמש|שש|שבע|שמונה|תשע|עשר)$/u.test(w.key)
    ) {
      const overtime = !words[i + 2]?.boundary && words[i + 2]?.keys.includes('נוספות');
      add('hours', 'שעות שצוינו', w.start, overtime ? words[i + 2].end : next.end);
    }
    if (
      includes(/^(?:לפני|במשך|כבר)$/u) &&
      /^(?:שעה|שעות|שעתיים|יום|יומיים|שבוע|שבועיים|חודש|חודשיים)$/u.test(next.key)
    )
      add('duration', 'משך או מועד', w.start, next.end);
    if (
      includes(/^(?:לפני|במשך|כבר)$/u) &&
      words[i + 2] &&
      !words[i + 2].boundary &&
      /^(?:דקות|שעות|ימים|שבועות|חודשים)$/u.test(words[i + 2].key)
    )
      add('duration', 'משך או מועד', w.start, words[i + 2].end);
    const numberAt = i + (['מס', 'מספר'].includes(next.key) ? 2 : 1);
    const number = words[numberAt];
    if (number && !number.boundary) {
      if (has('קו') && /^\d{1,4}[א-תa-z]?$/u.test(number.key))
        add('line', 'קו הסעה', w.start, number.end);
      if (
        includes(/^(?:כיתה|כתה|חדר|מעבדה|קומה|כיתת|מעבדת)$/u) &&
        /^(?:\d{1,4}[א-תa-z]?|[א-ט]|י[אב]?|[א-ט]\d|י[אב]?\d|מורים|מחשבים|מוזיקה|מדעים|ישיבות|קרקע|ראשונה|שנייה|שלישית)$/u.test(
          number.key,
        )
      ) {
        add('room', 'כיתה או חדר', w.start, number.end);
      }
    }
    const school = has('בית') && next.keys.includes('ספר');
    const institution = school || includes(/^(?:ביהס|ביס|תיכון|מקיף|גן|מעון)$/u);
    const street = has('רחוב') || has('שדרות');
    if (institution || street) {
      const from = i + (school ? 2 : 1);
      let last = from - 1;
      while (last + 1 < Math.min(words.length, from + (street ? 4 : 3))) {
        const v = words[last + 1];
        if (
          v.boundary ||
          STOP_WORD.test(v.key) ||
          v.keys.some((k) => PLACE_STOP.test(k)) ||
          !/^(?:[א-תa-z]{1,20}|\d{1,4}[א-ת]?)$/u.test(v.key)
        )
          break;
        last++;
        if (/^\d/u.test(v.key) || (v.key.length === 1 && !street)) break;
      }
      if (last >= from)
        add(street ? 'street' : 'site', street ? 'כתובת' : 'מוסד חינוכי', w.start, words[last].end);
    }
    if (
      includes(/^(?:שער|חצר|תחנת|חדר|כניסה|חניית)$/u) &&
      next.keys.some((k) =>
        /^(?:כניסה|הסעות|איסוף|מורים|ראשי|ראשית|אחורית|גן|רכב|ספורט|מחשבים)$/u.test(k),
      )
    ) {
      if (!seen.has('room') || !has('חדר')) add('zone', 'מקום שצוין', w.start, next.end);
    }
  }
  const clock = /(?<!\d)(?:[01]?\d|2[0-3]):[0-5]\d(?!\d)/u.exec(text);
  if (clock) add('clock', 'שעה', clock.index, clock.index + clock[0].length);
  const date =
    /(?<!\d)(?:0?[1-9]|[12]\d|3[01])[./-](?:0?[1-9]|1[0-2])(?:[./-](?:20)?\d\d)?(?!\d)/u.exec(text);
  if (date) add('date', 'תאריך שצוין', date.index, date.index + date[0].length);
  if (selected === 'payroll' && !seen.has('month')) {
    const month = /(?<!\d)(?:0?[1-9]|1[0-2])[./-]20\d\d(?!\d)/u.exec(text);
    if (month) add('month', 'חודש', month.index, month.index + month[0].length);
  }
  return { facts: items, seen };
}

function nextSteps(routeId, seen, hazard, ambiguous) {
  const details = [];
  const ask = (needed, label, question) => {
    if (needed) details.push([label, question]);
  };
  const place = seen.has('site') || seen.has('street');
  const specific = seen.has('room') || seen.has('zone');
  if (hazard) {
    ask(!place, 'שם המוסד או כתובת', 'באיזה מוסד או באיזו כתובת נמצא המפגע?');
    ask(!specific, 'מיקום המפגע', 'היכן בדיוק נמצא המפגע?');
    return {
      missing: details.map(([label]) => label),
      followUp: 'יש להעביר מיד לבדיקת גורם אחראי לפי נוהל החירום המקומי, בלי להמתין להשלמת פרטים.',
    };
  }
  if (ambiguous) {
    ask(true, 'הפרדה בין הנושאים', 'האם מדובר בתקלה אחת או בשתי פניות שדורשות טיפול נפרד?');
  } else if (routeId === 'general') {
    ask(true, 'מהות הבקשה', 'באיזה עניין נדרש טיפול ומה תרצו שיקרה כעת?');
  } else if (['it', 'facilities', 'safety'].includes(routeId)) {
    ask(!place, 'שם המוסד או כתובת', 'באיזה מוסד או באיזו כתובת נדרש הטיפול?');
    ask(!specific, 'מיקום מדויק', 'באיזה חדר או אזור מדובר?');
  } else if (routeId === 'transport') {
    ask(!seen.has('line'), 'מספר קו ההסעה', 'מה מספר קו ההסעה?');
    ask(!seen.has('street'), 'תחנת האיסוף', 'מה כתובת תחנת האיסוף?');
    ask(!seen.has('clock'), 'שעת האיסוף', 'באיזו שעה נקבע האיסוף?');
  } else if (routeId === 'payroll') {
    ask(!seen.has('month'), 'חודש הדיווח', 'לאיזה חודש מתייחס הבירור?');
  } else if (routeId === 'registration') {
    ask(!seen.has('site'), 'שם המוסד', 'לאיזה מוסד מתייחסת הבקשה?');
    ask(!seen.has('room'), 'שכבת גיל', 'באיזו שכבת גיל מדובר?');
  }
  return { missing: details.map(([label]) => label), followUp: details[0]?.[1] || '' };
}

export function analyzeLocal(text, routes = DEFAULT_ROUTES) {
  if (typeof text !== 'string') throw new TypeError('נדרש טקסט של פנייה');
  const words = tokenize(text);
  const inputs = routes.map((r) => ({ ...r, keywords: r.keywords ?? [] }));
  const byId = new Map(inputs.map((r) => [r.id, r.name]));
  const events = eventsFor(text, words, inputs).sort((a, b) => a.start - b.start || b.end - a.end);
  const hazard = events.find((e) => e.type === 'hazard');
  const alert = hazard || events.find((e) => e.type === 'priority');
  // Repetition never increases priority. Unknown or competing teams require review.
  const hits = [],
    ids = new Set();
  if (hazard && byId.has('safety')) {
    hits.push(hazard);
    ids.add('safety');
  }
  for (const e of events) {
    if (e.type !== 'topic' || ids.has(e.id)) continue;
    ids.add(e.id);
    hits.push(e);
  }
  const ambiguous = hazard ? !byId.has('safety') : hits.length !== 1;
  const routeId = ambiguous ? GENERAL : hits[0].id;
  const alternatives = [...ids].filter((id) => id !== routeId).slice(0, 4);
  const quoteEvents = hits.slice(0, 4);
  if (alert) quoteEvents.unshift(alert);
  const quotes = [...new Set(quoteEvents.map((e) => evidence(text, e.start, e.end).quote))];
  const { facts, seen } = extract(text, words, hits, routeId, alert, hits.length > 1 && !hazard);
  const clues = hits.slice(0, 2).map((h) => '״' + h.value + '״');
  let reason;
  if (hazard) {
    reason = 'הביטוי ״' + hazard.value + '״ מצריך בדיקת בטיחות מיידית של עובד מוסמך.';
  } else if (!hits.length) {
    reason = 'לא נמצא בטקסט ביטוי שמאפשר להציע גורם מטפל בביטחון. נדרש בירור אנושי.';
  } else if (ambiguous) {
    reason =
      'הביטויים ' + clues.join(' ו־') + ' מתאימים ליותר מתחום אחד. כדאי לברר אם נדרש טיפול נפרד.';
  } else {
    reason = 'הביטוי ' + clues[0] + ' מופיע בפנייה ומתאים לתחום ' + byId.get(routeId) + '.';
  }
  const steps = nextSteps(routeId, seen, hazard, !hazard && hits.length > 1);
  return {
    routeId,
    alternatives,
    reason,
    quotes,
    facts,
    ...steps,
    urgent: Boolean(alert),
    ambiguous,
  };
}
