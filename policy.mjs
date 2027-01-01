// The examples are fictional. No municipality or school issued these documents.
export const SAMPLE_DOCS = [
  {
    title: 'טיפול בתקלות בכיתת מחשבים (הדגמה בלבד)',
    version: '1.0',
    body: `בדיווח לצוות התמיכה על תקלה בכיתת מחשבים מציינים את שם בית הספר, מספר החדר, מספרי העמדות שנפגעו, שעת תחילת התקלה ותיאור קצר של הבעיה. אם המחשבים אינם עובדים במהלך שיעור, מציינים גם אם השיעור הופסק. אם מצרפים צילום מסך, מסתירים בו שמות תלמידים ופרטי כניסה.

אם אין חיבור לרשת בכמה עמדות בכיתת המחשבים, פותחים פנייה אחת לצוות המחשוב ומציינים כמה עמדות מושבתות. מציינים גם אם יש חיבור לרשת בעמדת המורה.

לאיפוס סיסמה פונים לצוות המחשוב דרך טופס התמיכה. אין לצרף סיסמאות לפנייה או לשלוח אותן בדואר אלקטרוני.`,
  },
  {
    title: 'שינוי תחנה ודיווח על איחור בהסעות תלמידים (הדגמה בלבד)',
    version: '1.0',
    body: `בקשה לשינוי תחנת האיסוף של ההסעה מגישים לרכזת ההסעות בבית הספר בטופס שינוי תחנה. מציינים בטופס את קו ההסעה, התחנה הנוכחית, התחנה המבוקשת ותאריך תחילת השינוי.

אין לעבור לתחנת איסוף אחרת בלי אישור בכתב מרכזת ההסעות. עד לקבלת האישור יש לעלות להסעה בתחנה הקיימת.

אם ההסעה מאחרת, מדווחים לרכזת ההסעות על האיחור ומציינים את מספר הקו, תחנת האיסוף ושעת ההגעה המתוכננת.`,
  },
  {
    title: 'דיווח על מפגע במבנה בית הספר (הדגמה בלבד)',
    version: '1.0',
    body: `בדיווח על מפגע במבנה בית הספר מציינים את שם המבנה, הקומה והמיקום המדויק ומתארים את המפגע. על נזילת מים במסדרון מדווחים לאב הבית ולמזכירות בית הספר.

בדיווח על חלון שבור מציינים את מספר החדר ואת מיקום החלון ומעבירים את הפנייה לאב הבית. אם הכיתה תפוסה, מעדכנים גם את המורה האחראי.

לבדיקת מצב הטיפול במפגע פונים למזכירות עם מספר הפנייה המקורית. המזכירות מעדכנת את המדווח עם סיום התיקון.`,
  },
  {
    title: 'מעקב אחר בקשת רישום לבית ספר (הדגמה בלבד)',
    version: '1.0',
    body: `לבדיקת מצב בקשת הרישום לבית ספר מזינים את מספר האסמכתה במסך ״מעקב אחר בקשות״ במערכת הרישום. אישור קבלת הבקשה אינו אישור שיבוץ.

אם חסר מסמך בבקשת הרישום, פותחים את הבקשה המקורית ובוחרים באפשרות ״השלמת מסמכים״. אין להגיש בקשת רישום נוספת עבור אותו תלמיד.

הודעת שיבוץ מופיעה באזור האישי במערכת הרישום לאחר השלמת בדיקת המסמכים. לקבלת עותק של הודעת השיבוץ בוחרים באפשרות ״הורדת אישור״.`,
  },
];

// Index normalized forms, but return untouched contiguous text with stable numbering.
const MAX_SECTION = 1200;
export function sectionsOf(body) {
  if (typeof body !== 'string') return [];
  const sections = [];
  for (let paragraph of body.split(/\r?\n(?:[ \t]*\r?\n)+/u)) {
    paragraph = paragraph.trim();
    while (paragraph) {
      let end = paragraph.length;
      if (end > MAX_SECTION) {
        const head = paragraph.slice(0, MAX_SECTION + 1);
        const sentence = [...head.matchAll(/[.!?…]\s|\n/g)].at(-1);
        const space = [...head.matchAll(/\s/gu)].at(-1);
        end = sentence && sentence.index >= 300 ? sentence.index + 1 : space?.index || MAX_SECTION;
        end = Math.min(end, MAX_SECTION);
        if (/[\ud800-\udbff]/.test(head[end - 1])) end--;
      }
      sections.push({ number: sections.length + 1, text: paragraph.slice(0, end).trimEnd() });
      paragraph = paragraph.slice(end).trimStart();
    }
  }
  return sections;
}

// Explicit equivalences first. Do not apply a stemmer to display text or citations.
const groups = [
  'מחשב מחשבים מחשוב מיחשוב',
  'כיתה כיתת כיתות',
  'עמדה עמדת עמדות',
  'חדר חדרים',
  'תקלה תקלת תקלות בעיה בעיית בעית בעיות',
  'רשת אינטרנט wifi וייפיי',
  'סיסמה סיסמא סיסמאות סיסמות',
  'איפוס לאפס מאפסים',
  'חיבור להתחבר מתחבר מתחברת מתחברים',
  'צילום צילומי',
  'הסעה הסעות הסעת',
  'תחנה תחנת תחנות',
  'הגעה הגעת',
  'קו קווים',
  'איחור איחורים מאחר מאחרת מאחרות איחרה מתעכבת',
  'שינוי לשנות משנים שינויים החלפה להחליף מחליפים',
  'מעבר לעבור עוברים להעביר מעבירים',
  'אישור אישורים',
  'מפגע מפגעים',
  'מבנה מבנים בניין בנין בניינים',
  'נזילה נזילת נזילות דליפה דליפת דולף דולפים נוזלים נוזל',
  'מסדרון מסדרונות',
  'חלון חלונות',
  'שבור שבורה נשבר שבר',
  'רישום הרשמה להירשם נרשמים לרשום רושמים',
  'שיבוץ שיבוצים',
  'מסמך מסמכים',
  'חסר חסרה חסרים חסרות',
  'השלמה השלמת להשלים משלימים',
  'מצב סטטוס מעקב לעקוב',
  'בדיקה בדיקת לבדוק בודקים',
  'תלמיד תלמידה תלמידים תלמידות',
  'פנייה פניות פניה לפנות פונים',
  'דיווח לדווח מדווחים מדווחת מדווח דיווחים מעדכנים לעדכן ליידע מודיעים להודיע',
  'בקשה בקשת בקשות לבקש מבקשים',
  'טופס טפסים',
  'הגשה הגשת להגיש מגישים',
  'צירוף לצרף מצרפים',
  'שליחה לשלוח שולחים למסור מוסרים',
  'פרטים פרטי לציין מציינים לפרט לכלול מידע לתעד תיעוד',
  'מספר מספרי',
  'הודעה הודעת הודעות',
  'תיקון לתקן מתקנים',
  'שעה שעת שעות',
  'מורה מורים מורות',
  'מנהל מנהלת',
  'כתובת כתובות',
  'טלפון טלפונים',
  'טיפול טופל טופלה מטופל מטופלת',
  'שיעור שיעורים',
  'תמיכה תמיכת',
  'מחיר עלות עולה',
  'לעלות עולים',
  'יום ימים ימי',
  'דקה דקות',
  'שבוע שבועות',
  'קבלה קבלת לקבל מקבלים',
  'עותק העתק',
];
const aliases = new Map();
for (const list of groups) {
  const words = list.split(' ');
  for (const w of words) aliases.set(w, words[0]);
}
const stop = new Set(
  'מה למי מי מהם מהן מהו מהי מאיזה מאיזו מתי ממתי איך כיצד למה כמה איזה אילו אלו איזו היכן איפה לאן האם מדוע על אל לידי אצל ידי עם בשביל תוך כל את של כי יש אם זאת זו זה הוא היא הם הן אני אנחנו לי שלי שלנו לנו אותו אותה כאן גם או רק עד אחרי לפני כאשר צריך צריכים צריכה נדרש נדרשים ניתן מותר אפשר דרך כדי לעשות עושים רוצה אשמח תודה שלום בבקשה לגבי לפי במקרה נוהל נהלים אומר נא חשוב קורה גיליתי גילינו זיהיתי ראיתי כבר עדיין the a what how do is in to of'.split(
    ' ',
  ),
);
const negative = new Set('לא אין אינו אינה אינם אינן בלי ללא אסור אסורה אסורים למעט'.split(' '));
const weak = new Set(
  'בית ספר עירייה עיריה תלמיד צוות עובד עובדים מורה פנייה דיווח פרטים הגשה בקשה טופס בדיקה אישור מצב הודעה מספר צירוף שליחה טיפול שעה'.split(
    ' ',
  ),
);
const known = (word) => aliases.has(word) || stop.has(word) || negative.has(word) || weak.has(word);
function term(word) {
  if (known(word)) return aliases.get(word) || word;
  if (/^[א-ת]+$/u.test(word)) {
    // Handle e.g. ובהסעות, לרישום, כשהמחשב, without stripping a known noun.
    for (let i = 1; i <= Math.min(4, word.length - 2); i++) {
      if (!/^ו?(?:כש|ש)?[בכלמ]?ה?$/u.test(word.slice(0, i))) break;
      const bare = word.slice(i);
      if (known(bare)) return aliases.get(bare) || bare;
    }
  }
  return word;
}
function tokenize(text) {
  const clean = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u0591-\u05bd\u05bf\u05c1-\u05c7\u200e\u200f]/gu, '')
    .replace(/(?<=[א-ת])['"׳״](?=[א-ת])/gu, '');
  const tokens = clean.match(/\p{N}+(?:[./:]\p{N}+)*|\p{L}{2,}/gu) || [];
  return [...new Set(tokens.map(term).filter((t) => !stop.has(t)))];
}
function variants(token) {
  if (known(token) || !/^[א-ת]{4,}$/u.test(token)) return [];
  const forms = [];
  for (let i = 1; i <= Math.min(token.length - 3, 3); i++) {
    if (!/^ו?ש?[בכלמ]?ה?$/u.test(token.slice(0, i))) break;
    forms.push(token.slice(i));
  }
  return forms;
}
function index(tokens) {
  const exact = new Set(tokens);
  const folded = new Set(tokens.flatMap(variants));
  return {
    has(t) {
      return exact.has(t);
    },
    match(t, forms) {
      if (exact.has(t)) return 1;
      if (folded.has(t) || forms.some((v) => exact.has(v))) return 0.87;
      return forms.some((v) => folded.has(v)) ? 0.73 : 0;
    },
  };
}
function numberLabels(text) {
  const labels = new Set();
  for (const m of text.matchAll(
    /(?:^|[^\p{L}])[ובלהמש]*(טופס|קו|חדר|סעיף|עמדה|כיתה)(?:\s+מס(?:פר|['׳]))?[\s־-]*(\d+(?:[./:]\d+)*)/gu,
  )) {
    labels.add(m[1] + '/' + m[2]);
  }
  return labels;
}
function hasNegativeAnchor(text, terms) {
  return text.split(/(?<=[.!?…])\s+/u).some((sentence) => {
    const words = tokenize(sentence);
    if (!words.some((t) => negative.has(t))) return false;
    const part = index(words);
    return terms.some((x) => x.weight === 1 && !x.number && part.match(x.t, x.forms));
  });
}

/** A relevance ranking, NOT an estimated probability or an answer. */
export function retrieve(question, docs, limit = 6) {
  if (typeof question !== 'string' || !Array.isArray(docs) || !Number.isInteger(limit) || limit < 1)
    return [];
  const q = tokenize(question);
  const neg = q.some((t) => negative.has(t));
  const labels = [...numberLabels(question)];
  const formNumber = labels.some((key) => key.startsWith('טופס/'));
  const terms = q
    .filter((t) => !negative.has(t))
    .map((t) => ({
      t,
      forms: variants(t),
      weight: weak.has(t) && !(formNumber && t === 'טופס') ? 0.29 : 1,
      number: /^\p{N}/u.test(t),
    }));
  if (
    !terms.length ||
    !terms.some((term) => term.weight === 1 && !term.number) ||
    terms.length > 60
  )
    return [];
  const weight = terms.reduce((a, e) => a + e.weight, 0);
  const needsDeadline = /(?:^|[^\p{L}])(?:תוך כמה|כמה זמן|מ?מתי|תאריך אחרון)(?:$|[^\p{L}])/u.test(
    question,
  );
  const ranked = [];
  for (const doc of docs) {
    if (doc?.status !== 'approved' || typeof doc.title !== 'string' || !doc.id) continue;
    const title = index(tokenize(doc.title.replace('(הדגמה בלבד)', '')));
    for (const { number, text } of sectionsOf(doc.body)) {
      const words = tokenize(text);
      const hasNeg = words.some((t) => negative.has(t));
      if (neg && (!hasNeg || !hasNegativeAnchor(text, terms))) continue;
      if (labels.length) {
        const inText = numberLabels(text);
        if (labels.some((key) => !inText.has(key))) continue;
      }
      if (
        needsDeadline &&
        !words.some((t) => ['יום', 'דקה', 'שבוע', 'חודש'].includes(t)) &&
        !/(?:לאחר |לפני |שעות|שעה |\d{1,2}[.:/]\d{1,2})/u.test(text)
      )
        continue;
      const body = index(words);
      if (
        terms.some((x) => (x.number || ['מחיר', 'טלפון', 'כתובת'].includes(x.t)) && !body.has(x.t))
      )
        continue;
      let support = 0,
        coverage = 0,
        anchors = 0;
      for (const { t, forms, weight, number } of terms) {
        const hit = body.match(t, forms);
        const heading = title.match(t, forms);
        if (hit && weight === 1 && !number) anchors++;
        support += weight * hit;
        coverage += weight * Math.max(hit, 0.54 * heading);
      }
      // Heading matches alone never qualify a paragraph. Two weak matches do not
      // outweigh a missing subject, and negations and numbers cannot be invented.
      if (!anchors || support / weight < 0.52 || coverage / weight < 0.7) continue;
      const score = 0.78 * (support / weight) + 0.22 * (coverage / weight);
      ranked.push({
        docId: doc.id,
        title: doc.title,
        version: doc.version,
        number,
        text,
        score: Math.round(score * 1000) / 1000,
      });
    }
  }
  ranked.sort((a, b) => b.score - a.score);
  return ranked.filter((r) => r.score >= ranked[0].score * 0.78).slice(0, limit);
}

// Require a sentence boundary on both sides: "לשלוח סיסמה" could otherwise
// appear to be supported by a strictly verbatim excerpt of "אין לשלוח סיסמה".
function completeExcerpt(text, quote) {
  if (quote.length < 10 || (quote.match(/[\p{L}\p{N}]+/gu) || []).length < 3) return false;
  for (let i = text.indexOf(quote); i >= 0; i = text.indexOf(quote, i + 1)) {
    const end = i + quote.length;
    const starts = i === 0 || /[.!?…][״"'”’)]*\s+$/u.test(text.slice(0, i));
    const ends =
      end === text.length ||
      /^[.!?…][״"'”’)]*(?:\s|$)/u.test(text.slice(end)) ||
      (/[.!?…][״"'”’)]*$/u.test(quote) && /\s/u.test(text[end]));
    if (starts && ends) return true;
  }
  return false;
}
export function verifyEvidence(answer, sources) {
  if (!Array.isArray(answer) || !Array.isArray(sources)) return [];
  const seen = new Set(),
    accepted = [];
  for (const item of answer) {
    if (
      !Number.isInteger(item?.source) ||
      item.source < 1 ||
      item.source > sources.length ||
      typeof item.quote !== 'string'
    )
      continue;
    const source = sources[item.source - 1];
    if (typeof source?.text !== 'string' || ('status' in source && source.status !== 'approved'))
      continue;
    const quote = item.quote.trim(),
      key = item.source + '/' + quote;
    if (seen.has(key) || !completeExcerpt(source.text, quote)) continue;
    seen.add(key);
    accepted.push({ source: item.source, quote });
  }
  return accepted;
}
