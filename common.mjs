import { analyzeLocal, DEFAULT_ROUTES } from './engine.mjs';
import { retrieve, verifyEvidence, SAMPLE_DOCS, sectionsOf } from './policy.mjs';

export const DEFAULT_MODEL = 'gemini-3-flash-preview';
export const samples = [
  [
    'המקרן בכיתה לא מציג תמונה',
    'בבית הספר שקד, בחדר 204, המקרן לא מציג תמונה מאז הבוקר. ניסינו לחבר כבל אחר ללא הצלחה. השיעור הבא מתחיל בשעה 10:30.',
  ],
  [
    'חוט חשמל חשוף בכניסה לגן',
    'בגן רקפת יש חוט חשמל חשוף ליד שער הכניסה. הילדים מגיעים בעוד עשר דקות.',
  ],
  [
    'ההסעה לא הגיעה לתחנה',
    'ההסעה של קו 17 לבית הספר נרקיסים לא הגיעה היום לתחנה ברחוב הדקל 8. שעת האיסוף הייתה 07:15.',
  ],
  [
    'חסרות שעות בתלוש השכר',
    'בתלוש השכר של חודש נובמבר חסרות לי שש שעות נוספות. למי אפשר להעביר את דוח הנוכחות?',
  ],
  ['שתי תקלות בכיתה אחת', 'בבית הספר שקד המזגן בכיתה 12 מטפטף. גם המחשב של המורה לא נדלק.'],
  [
    'בקשת העברה לבית ספר אחר',
    'הגשנו בקשת העברה לבית ספר אחר לפני שלושה שבועות. איך נוכל לבדוק את מצב הבקשה?',
  ],
];
export const questions = [
  'אילו פרטים צריך לצרף לדיווח על תקלה בכיתת מחשבים?',
  'איך מבקשים שינוי בתחנת האיסוף של ההסעה?',
  'למי מדווחים על נזילת מים במסדרון?',
  'איך בודקים את מצב בקשת הרישום לבית ספר?',
];
export function check(ok, msg = 'פרטי הבקשה אינם תקינים', status = 400) {
  if (!ok) throw Object.assign(new Error(msg), { status });
}
export function field(v, max, min = 1) {
  check(
    typeof v === 'string' && v.trim().length >= min && v.trim().length <= max,
    'יש לבדוק את אורך הטקסט ואת מילוי שדות החובה',
  );
  return v.trim();
}
const now = () => new Date().toISOString();
export const uid = () => crypto.randomUUID();
function localCase(text, routes) {
  return { ...analyzeLocal(text, routes), engine: 'local', time: now() };
}
export function initial(seed = true) {
  const routes = structuredClone(DEFAULT_ROUTES);
  return {
    routes,
    seq: 1000 + (seed ? samples.length : 0),
    cases: seed
      ? samples.map(([title, text], i) => ({
          id: String(1000 + samples.length - i),
          title,
          text,
          sample: true,
          created: new Date(Date.now() - (3 + i * 17) * 60000).toISOString(),
          status: 'open',
          rev: 1,
          analysis: localCase(text, routes),
          history: [],
        }))
      : [],
    docs: seed
      ? SAMPLE_DOCS.map((doc) => ({
          ...doc,
          id: uid(),
          status: 'approved',
          sample: true,
          created: now(),
        }))
      : [],
    logs: [],
    queries: [],
    model: DEFAULT_MODEL,
    cloud: false,
  };
}
export function record(s, role, action, ref = '') {
  s.logs.unshift({ time: now(), role, action, ref });
  s.logs.length = Math.min(s.logs.length, 500);
}
export function published(s, role) {
  const { routes, docs, cases, model, cloud, queries, logs } = s;
  return {
    role,
    routes,
    cases,
    model,
    cloud: !!(s.apiKey && cloud),
    hasKey: !!s.apiKey,
    hasStaff: !!s.staff,
    docs: role === 'admin' ? docs : docs.filter((d) => d.status === 'approved'),
    logs: role === 'admin' ? logs : [],
    queries: role === 'admin' ? queries : [],
  };
}
function lookup(rows, id) {
  const x = rows.find((o) => o.id === id);
  check(x, 'הרשומה אינה זמינה. יש לרענן את המסך.', 404);
  return x;
}
function validateCloud(s, b, ai) {
  check(ai && s.cloud && s.apiKey, 'החיבור לענן אינו פעיל. יש לבדוק את ההגדרות בניהול.', 403);
  check(b.confirm === true, 'נדרש אישור לפני העברת תוכן לשירות החיצוני');
}
export function cleanEvidence(raw, text, local, routes) {
  const validRoute = (id) => routes.some((r) => r.id === id);
  const included = (str, min, max) =>
    typeof str === 'string' && str.trim().length >= min && str.length <= max && text.includes(str);
  const quotes = Array.isArray(raw?.quotes)
    ? [...new Set(raw.quotes.filter((q) => included(q, 5, 600)))].slice(0, 4)
    : [];
  check(
    validRoute(raw?.routeId) && quotes.length,
    'המודל לא החזיר יעד עם ציטוט שנמצא בפנייה. הניתוח הקודם נשמר.',
    422,
  );
  const facts = (Array.isArray(raw.facts) ? raw.facts : [])
    .filter(
      (f) =>
        included(f?.quote, 4, 600) &&
        included(f.value, 1, 140) &&
        f.quote.includes(f.value) &&
        typeof f.label === 'string' &&
        f.label.length > 0 &&
        f.label.length <= 42,
    )
    .slice(0, 10);
  const str = (x, n = 250) => (typeof x === 'string' ? x.trim().slice(0, n) : '');
  const conflict = local.routeId !== 'general' && local.routeId !== raw.routeId;
  const hold = local.urgent || (local.ambiguous && local.alternatives.length > 0);
  const routeId = hold ? local.routeId : raw.routeId;
  const alternatives = [
    ...new Set([
      local.routeId,
      raw.routeId,
      ...local.alternatives,
      ...(Array.isArray(raw.alternatives) ? raw.alternatives : []),
    ]),
  ]
    .filter((id) => validRoute(id) && id !== routeId && id !== 'general')
    .slice(0, 4);
  const missing = Array.isArray(raw.missing)
    ? raw.missing
        .map((m) => str(m, 70))
        .filter(Boolean)
        .slice(0, 5)
    : [];
  return {
    engine: 'gemini',
    time: now(),
    routeId,
    alternatives,
    urgent: local.urgent || raw.urgent === true,
    ambiguous: !!(conflict || local.ambiguous || raw.ambiguous === true),
    reason: hold ? local.reason : str(raw.reason) || 'יש לבדוק את ההצעה מול הציטוטים בפנייה.',
    quotes: [...new Set([...(hold ? local.quotes : []), ...quotes])],
    facts: facts.length ? facts : local.facts,
    missing: hold ? local.missing : missing,
    followUp: hold ? local.followUp : str(raw.followUp, 400),
    conflict,
  };
}

export async function perform(s, action, b, role, ai) {
  const admin = role === 'admin',
    log = (msg, ref) => record(s, role, msg, ref);
  if (action === 'new') {
    check(s.cases.length < 500, 'מגבלת הפיילוט היא 500 פניות. ניתן למחוק פניות אחרי גיבוי.');
    const text = field(b.text, 6000, 6),
      title =
        field(b.title ?? '', 100, 0) ||
        text
          .split(/[.?!\n]/u)
          .filter(Boolean)[0]
          ?.trim()
          .slice(0, 65) ||
        'פנייה חדשה';
    const dup = s.cases.find((x) => x.text.replace(/\s+/g, ' ') === text.replace(/\s+/g, ' '));
    if (dup) return { id: dup.id, duplicate: true };
    const analysis = localCase(text, s.routes);
    if (b.engine === 'gemini') {
      validateCloud(s, b, ai); // save the input even if the remote call cannot be verified
      try {
        Object.assign(
          analysis,
          cleanEvidence(await ai.route(text, s.routes), text, analysis, s.routes),
        );
      } catch (e) {
        analysis.warning = e.status ? e.message : 'החיבור נכשל. מוצג ניתוח מקומי.';
      }
    }
    const id = String(++s.seq);
    s.cases.unshift({
      id,
      title,
      text,
      created: now(),
      status: 'open',
      rev: 1,
      history: [],
      analysis,
    });
    log('פתיחת פנייה · ' + analysis.engine, id);
    return { id };
  }
  if (['reanalyze', 'decision', 'reopen', 'deleteCase', 'append'].includes(action)) {
    const c = lookup(s.cases, b.id);
    check(c.rev === b.rev, 'הפנייה השתנתה. יש לרענן את המסך ולבדוק שוב.', 409);
    if (action === 'deleteCase') {
      check(admin, 'למנהלים בלבד', 403);
      s.cases = s.cases.filter((x) => x.id !== c.id);
      log('מחיקת פנייה', c.id);
      return {};
    }
    if (action === 'append') {
      check(c.status !== 'approved', 'יש לפתוח מחדש פנייה שאושרה לפני הוספת פרטים');
      const addition = field(b.text, 2000, 3);
      check(
        c.text.length + addition.length + 2 <= 6000,
        'הפנייה המלאה ארוכה מדי. אפשר להוסיף עד ' + Math.max(0, 5998 - c.text.length) + ' תווים.',
      );
      c.original ??= c.text;
      c.updates ??= [];
      c.updates.push({ time: now(), text: addition, role });
      c.text = c.original + '\n\n' + c.updates.map((item) => item.text).join('\n\n');
      if (c.decision) c.history.push({ ...c.decision });
      delete c.decision;
      c.status = 'open';
      c.analysis = localCase(c.text, s.routes);
      log('הוספת מידע ובדיקה מחודשת', c.id);
    } else if (action === 'reopen') {
      check(c.status !== 'open');
      c.status = 'open';
      c.history.push({ ...c.decision });
      delete c.decision;
      log('פתיחה מחדש', c.id);
    } else {
      check(c.status === 'open', 'כדי לעדכן יש לפתוח את הפנייה מחדש');
      if (action === 'reanalyze') {
        const local = localCase(c.text, s.routes);
        if (b.engine === 'gemini') {
          validateCloud(s, b, ai);
          c.analysis = cleanEvidence(await ai.route(c.text, s.routes), c.text, local, s.routes);
        } else c.analysis = local;
        log('ניתוח מחודש · ' + c.analysis.engine, c.id);
      } else {
        const route = lookup(s.routes, b.routeId);
        check(b.reviewed === true, 'יש לאשר את בדיקת הפנייה');
        check(['approved', 'waiting'].includes(b.status));
        const note = field(
          b.note || '',
          700,
          b.status === 'waiting' || b.routeId !== c.analysis.routeId || c.analysis.ambiguous
            ? 3
            : 0,
        );
        c.decision = {
          status: b.status,
          routeId: route.id,
          routeName: route.name,
          note,
          time: now(),
          role,
          proposed: c.analysis.routeId,
        };
        c.status = b.status;
        log(b.status === 'waiting' ? 'בקשת השלמה' : 'אישור ניתוב', c.id);
      }
    }
    c.rev++;
    return { id: c.id };
  }
  if (action === 'ask') {
    const question = field(b.question, 600, 3),
      start = Date.now(),
      sources = retrieve(question, s.docs, 6);
    let engine = 'local',
      evidence = [],
      warning = '';
    if (b.engine === 'gemini' && sources.length) {
      validateCloud(s, b, ai);
      try {
        const res = await ai.ask(question, sources);
        check(Array.isArray(res?.evidence), 'מבנה תשובה לא תקין', 422);
        engine = 'gemini';
        evidence = verifyEvidence(res.evidence, sources).slice(0, 3);
        if (res.evidence.length && !evidence.length)
          warning = 'הציטוטים לא אומתו. מוצגים רק סעיפים אפשריים לעיון ידני.';
      } catch (e) {
        warning = e.status ? e.message : 'שירות הענן אינו זמין. מוצגות התאמות מקומיות.';
      }
    }
    if (engine === 'local' && sources.length) evidence = [{ source: 1, quote: sources[0].text }];
    const id = uid(),
      ms = Date.now() - start;
    s.queries.unshift({ id, time: now(), engine, found: evidence.length > 0, ms, role });
    s.queries.length = Math.min(s.queries.length, 1000);
    log('חיפוש בנוהל · ' + engine);
    return { id, sources, evidence, engine, ms, warning, question };
  }
  if (action === 'feedback') {
    const q = lookup(s.queries, b.id);
    check(q.feedback === undefined, 'כבר נרשם משוב');
    check(['yes', 'no', 'partial'].includes(b.feedback));
    q.feedback = b.feedback;
    if (b.seconds !== undefined) {
      check(Number.isFinite(b.seconds) && b.seconds >= 0 && b.seconds <= 86400);
      q.seconds = b.seconds;
    }
    if (b.baseline) {
      check(Number.isFinite(b.baseline) && b.baseline > 0 && b.baseline <= 86400);
      q.baseline = b.baseline;
    }
    return {};
  }
  check(admin, 'למנהלים בלבד', 403);
  if (action === 'addDoc') {
    check(s.docs.length < 80, 'מגבלת הפיילוט היא 80 מסמכים');
    const title = field(b.title, 110, 2),
      version = field(b.version, 40),
      body = field(b.body, 60000, 10);
    check(
      !s.docs.some((d) => d.title === title && d.version === version),
      'גרסה זו כבר קיימת. יש לבחור מספר גרסה חדש.',
    );
    check(sectionsOf(body).length > 0, 'יש להוסיף תוכן לנוהל');
    const id = uid();
    s.docs.unshift({ title, version, body, status: 'draft', id, created: now() });
    log('הוספת טיוטה', id);
    return { id };
  }
  if (action === 'docStatus') {
    const d = lookup(s.docs, b.id);
    check(['approved', 'archived', 'delete'].includes(b.status));
    if (b.status === 'delete') {
      check(d.status !== 'approved', 'יש להעביר נוהל מאושר לארכיון לפני מחיקה');
      s.docs = s.docs.filter((x) => x.id !== d.id);
      log('מחיקת מסמך', d.id);
    } else {
      if (b.status === 'approved') {
        check(b.reviewed === true, 'נדרש אישור תוכן הנוהל');
        for (const x of s.docs)
          if (x.id !== d.id && x.title === d.title && x.status === 'approved')
            x.status = 'archived';
      }
      d.status = b.status;
      d.updated = now();
      log(d.status === 'approved' ? 'אישור נוהל' : 'ארכוב נוהל', d.id);
    }
    return {};
  }
  if (action === 'route') {
    const r = b.id ? lookup(s.routes, b.id) : { id: uid() };
    const name = field(b.name, 60, 2),
      description = field(b.description, 220, 3);
    check(!s.routes.some((x) => x.name === name && x.id !== r.id), 'כבר קיים יעד בשם הזה');
    const keywords = [
      ...new Set(
        field(b.keywords, 1800, r.id === 'general' ? 0 : 1)
          .split(/[,\n]/)
          .map((k) => k.trim())
          .filter(Boolean),
      ),
    ];
    check(r.id === 'general' || keywords.length, 'חסרות מילות זיהוי');
    Object.assign(r, { name, description, keywords });
    if (!b.id) {
      check(s.routes.length < 35);
      s.routes.push(r);
    }
    log('עדכון יעד ניתוב', r.id);
    return {};
  }
  if (action === 'clearSamples') {
    s.cases = s.cases.filter((x) => !x.sample);
    s.docs = s.docs.filter((x) => !x.sample);
    log('הסרת דוגמאות');
    return {};
  }
  check(false, 'הפעולה אינה קיימת', 404);
}
