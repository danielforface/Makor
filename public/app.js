import { sectionsOf as sectionsFor } from '/policy.mjs';
('use strict');
const $ = (s) => document.querySelector(s);
const root = $('#app'),
  modal = $('#modal');
const demo = typeof demoBackend !== 'undefined';
let expireTimer;
let state,
  csrf = '',
  page = 'inbox',
  tab = 'all',
  search = '',
  selected = '',
  result = null,
  docFilter = 'all',
  question = '',
  attachedAt = 0,
  toastTimer,
  loading = false;
const e = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const paths = {
  inbox: 'M3 14l3-10h12l3 10v6H3z M3 14h5l2 3h4l2-3h5',
  book: 'M12 6Q8 3 2 5v14q5-2 10 1 5-3 10-1V5q-6-2-10 1v14',
  files: 'M5 3h10l5 5v13H5z M14 3v6h6 M9 13h7 M9 17h5',
  chart: 'M4 3v17h17M8 15v-5m5 5V5m5 10V8',
  settings:
    'M4 7h8m4 0h4M4 17h3m4 0h9 M16 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M20 12H4l6-6M4 12l6 6',
  back: 'M4 12h16l-6-6m6 6-6 6',
  search: 'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  check: 'M4 12l5 5L20 6',
  close: 'M6 6l12 12M6 18 18 6',
  target: 'M22 12a10 10 0 1 1-10-10m6 10a6 6 0 1 1-6-6m0 6 9-9m-5 5V4l3-3v4h4l-3 3z',
  it: 'M3 4h18v12H3zM12 16v4m-5 0h10',
  safety: 'M12 3 2 21h20zM12 9v5m0 3v.3',
  facilities: 'M3 21V8l9-5 9 5v13zM9 21v-7h6v7M8 10h1m6 0h1',
  transport: 'M5 18V6Q5 3 12 3t7 3v12zM5 12h14M5 7h14M7 18v3m10-3v3M8 15h.3M16 15h.3',
  payroll: 'M4 3h16v18l-4-2-4 2-4-2-4 2zM8 8h8m-8 4h6',
  registration: 'M3 20c0-7 14-7 14 0M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M17 10h5m-2.5-2.5v5',
  general: 'M3 4h18v13H10l-6 4v-4H3zM7 9h10M7 13h6',
  copy: 'M8 8h12v13H8zM4 16V3h12',
  logout: 'M10 4H4v16h6m-1-8h12l-4-4m4 4-4 4',
  ai: 'M12 3c0 6-3 9-9 9 6 0 9 3 9 9 0-6 3-9 9-9-6 0-9-3-9-9zM4 2v5M1.5 4.5h5',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  quote: 'M4 5h6v7l-4 6H4l3-6H4zM14 5h6v7l-4 6h-2l3-6h-3z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3v.2',
  timer: 'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 8v5l3 2M9 2h6',
  filter: 'M3 5h18l-7 8v6l-4 2v-8z',
  refresh: 'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
  eye: 'M2 12Q12-3 22 12 12 27 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
};
const icon = (name, size = 18) =>
  `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${Object.hasOwn(paths, name) ? paths[name] : paths.general}"/></svg>`;
const logo = `<div class="logo"><svg width="41" height="41" viewBox="0 0 44 44" aria-hidden="true"><rect width="44" height="44" rx="13" fill="#23c8a7"/><path d="M10 10v22l12-6 12 6V10l-12 6z" fill="white"/><path d="M22 16v10l12 6V10z" fill="#b8f4e2"/></svg><div>מקור<small>סביבת עבודה לחינוך</small></div></div>`;
const pages = {
  inbox: 'תיבת פניות',
  book: 'שאלות על נהלים',
  files: 'ספריית נהלים',
  chart: 'מדידה ומשוב',
  settings: 'ניהול המערכת',
};
const labels = {
  open: 'לבדיקה',
  waiting: 'בהמתנה למידע',
  approved: 'אושר',
  draft: 'טיוטה',
  archived: 'בארכיון',
  all: 'הכול',
  urgent: 'דחוף',
};
const badge = (name, label) => `<span class="tag ${e(name)}">${e(label || labels[name])}</span>`;
const btn = (a, label, ic = '', style = 'soft', data = '') =>
  `<button class="btn ${style}" type="button" data-act="${a}" ${data}>${ic ? icon(ic) : ''}${e(label)}</button>`;
const key = (id) => 'data-id="' + e(id) + '"';
const nice = (t, date = false) =>
  new Date(t).toLocaleString('he-IL', {
    hour: '2-digit',
    minute: '2-digit',
    ...(date ? { day: '2-digit', month: '2-digit', year: '2-digit' } : {}),
  });
const rd = (id) => state.routes.find((r) => r.id === id)?.name || 'בירור ראשוני';
const ri = (id) => `<span class="routeIcon ${e(id)}">${icon(id, 20)}</span>`;
const active = () => state.cases.find((c) => c.id === selected);
const docBy = (id) => state.docs.find((d) => d.id === id);
const admin = () => state?.role === 'admin';
const cloudNote = 'לשימוש בנתוני תרגול בלבד. אין להזין מידע אישי, חסוי או מזהה.';
const engineName = (x) => (x === 'gemini' ? 'Gemini' : 'ניתוח מקומי');
const opts = (selectedId) =>
  state.routes
    .map(
      (r) =>
        `<option value="${e(r.id)}" ${r.id === selectedId ? 'selected' : ''}>${e(r.name)}</option>`,
    )
    .join('');
const checkRow = (name, label, checked = false, required = false) =>
  `<label class="check"><input type="checkbox" name="${name}" ${checked ? 'checked' : ''} ${required ? 'required' : ''}>${e(label)}</label>`;
const fieldHtml = (label, name, value = '', extra = '') =>
  `<label>${e(label)}<input name="${name}" value="${e(value)}" ${extra}></label>`;
const submit = (label) =>
  `<button type="submit" class="btn primary">${e(label)}${icon('arrow')}</button>`;
const notice = (msg, style = '') =>
  `<div class="notice ${style}">${icon(style === 'warn' ? 'safety' : 'help')}<span>${e(msg)}</span></div>`;
const empty = (msg) => `<div class="empty">${icon('search', 26)}<strong>${e(msg)}</strong></div>`;
function toast(message, bad = false) {
  const t = $('#toast');
  t.textContent = message;
  t.className = bad ? 'show bad' : 'show';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = ''), 4400);
}
function dialog(title, body, wide = false) {
  modal.className = wide ? 'wide' : '';
  modal.innerHTML = `<header><h2 id="modalTitle">${e(title)}</h2>${btn('close', '', 'close', 'ghost', 'aria-label="סגירה"')}</header><section>${body}<div id="dialogError" role="alert"></div></section>`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function failure(err) {
  const message = err?.message || 'הפעולה לא הושלמה';
  if (modal.open && $('#dialogError')) $('#dialogError').textContent = message;
  else toast(message, true);
}
function askConsent(kind) {
  if (
    !window.confirm(
      'האם להעביר ל־Gemini את ' +
        kind +
        '?\nהסתרת פרטים אוטומטית היא חלקית. יש לוודא שאין מידע אישי, סודי או מזהה.',
    )
  )
    return false;
  return true;
}
async function api(action = 'state', body = {}) {
  if (loading) throw new Error('יש להמתין לסיום הפעולה הקודמת');
  loading = true;
  const timer = setTimeout(() => {
    $('#busy').hidden = false;
    modal.classList.add('working');
  }, 250);
  try {
    let r;
    if (demo) r = await demoBackend(action, body);
    else {
      const response = await fetch(
        '/api/' + action,
        action === 'state'
          ? {}
          : {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'X-Makor-Token': csrf },
              body: JSON.stringify(body),
            },
      );
      r = await response.json();
      if (response.status === 401 && state && action !== 'password' && action !== 'staff') {
        modal.close();
        login(false);
      }
      if (!response.ok) throw new Error(r.error || 'לא ניתן להשלים את הפעולה');
    }
    if (r.login || r.setup) {
      login(r.setup);
      return;
    }
    state = r.state;
    csrf = r.csrf || '';
    if (!demo) {
      clearTimeout(expireTimer);
      expireTimer = setTimeout(
        () => {
          if (state) {
            modal.close();
            login(false);
            toast('יש להיכנס מחדש לאחר 30 דקות.');
          }
        },
        30 * 60 * 1000,
      );
    }
    return r.data;
  } finally {
    clearTimeout(timer);
    modal.classList.remove('working');
    loading = false;
    $('#busy').hidden = true;
  }
}
function login(setup) {
  clearTimeout(expireTimer);
  state = null;
  result = null;
  csrf = '';
  selected = '';
  search = '';
  tab = 'all';
  docFilter = 'all';
  page = 'inbox';
  question = '';
  root.innerHTML = `<div class="entry"><main class="entryPanel"><div class="intro">${logo}
 <div><h1>מהפנייה<br>אל המקור.</h1><p>מזהים את הפרטים החשובים, בודקים אותם מול הטקסט המקורי ובוחרים יחד את הכתובת לטיפול.</p></div>
 <div class="demoCard">${icon('quote', 25)}<p>״בחדר 204 המקרן לא מציג תמונה.״</p><div>${icon('it')}תמיכה במחשוב ${icon('arrow')} בדיקת עובד</div></div>
 </div><form id="access"><span class="heroIcon">${icon('lock', 24)}</span><h2>${setup ? 'הגדרת סביבת העבודה' : 'כניסה למערכת'}</h2>
 <p>${setup ? 'בחרו סיסמת מנהל. לאחר הכניסה אפשר להגדיר מפתח Gemini וחשבון לצוות.' : 'הזינו את פרטי הגישה לעמדה המקומית.'}</p>
 ${setup ? '' : '<label>סוג חשבון<select name="role"><option value="admin">מנהל מערכת</option><option value="staff">עובד צוות</option></select></label>'}
 ${fieldHtml(setup ? 'סיסמת מנהל · 12 תווים לפחות' : 'סיסמה', 'password', '', 'required type="password" autocomplete="' + (setup ? 'new' : 'current') + '-password" minlength="12" maxlength="200"')}
 ${setup ? fieldHtml('אימות סיסמה', 'repeat', '', 'type="password" autocomplete="new-password" required') + checkRow('samples', 'טעינת שש פניות וארבעה נהלים להדגמה', true) : ''}
 ${submit(setup ? 'יצירת סביבת עבודה' : 'כניסה')}<div id="accessError" role="alert"></div>
 <small>הנתונים נשמרים במחשב הזה. ${e(cloudNote)}</small></form></main></div>`;
  $('#access').dataset.action = setup ? 'setup' : 'login';
}
function render() {
  if (!state) return;
  if (!admin() && ['chart', 'settings'].includes(page)) page = 'inbox';
  const count = state.cases.filter((x) => x.status === 'open').length;
  root.innerHTML = `<div class="shell"><aside>${logo}<nav aria-label="ניווט ראשי">
 ${Object.entries(pages)
   .filter(([id]) => admin() || !['settings', 'chart'].includes(id))
   .map(
     ([id, n], i) =>
       `${i === 0 ? '<small>סביבת עבודה</small>' : i === 3 ? '<small>ניהול ובקרה</small>' : ''}<button type="button" class="nav ${page === id ? 'chosen' : ''}" data-act="page" ${key(id)} ${page === id ? 'aria-current="page"' : ''}>${icon(id, 20)}<span>${n}</span>${id === 'inbox' ? '<b>' + count + '</b>' : ''}</button>`,
   )
   .join('')}</nav>
 <footer>${btn('help', 'מדריך קצר', 'help', 'sidebarHelp')}<div class="profile"><div class="avatar">${demo ? 'ד' : admin() ? 'מ' : 'צ'}</div><div>${demo ? 'עמדת הדגמה' : admin() ? 'מנהל מערכת' : 'עובד צוות'}<small>${demo ? 'ללא שמירה' : 'עמדה מקומית'}</small></div>${btn(demo ? 'reset' : 'logout', '', demo ? 'refresh' : 'logout', 'ghost', 'aria-label="' + (demo ? 'איפוס הדגמה' : 'יציאה') + '" title="' + (demo ? 'איפוס הדגמה' : 'יציאה') + '"')}</div></footer></aside>
 <div class="workspace">
 <div class="top"><div class="crumb">${icon('facilities', 17)}<span>סביבת החינוך</span><i>‹</i><b>${pages[page]}</b></div>
 <div class="row tight"><span class="status"><i></i>${state.cloud ? 'Gemini זמין לפי בחירה' : 'מצב מקומי'}</span>${demo ? '<span class="demoFlag">הדגמה · ללא שמירה</span>' : btn('refresh', '', 'refresh', 'ghost', 'aria-label="רענון" title="רענון"')}${btn('help', '', 'help', 'ghost', 'aria-label="עזרה"')}</div></div>
 <main class="content" id="main"></main></div></div>`;
  renderMain();
}
function heading(title, sub, action = '') {
  return `<div class="pageTitle"><div><h1>${e(title)}</h1><p>${e(sub)}</p></div>${action}</div>`;
}
function renderMain() {
  $('#main').innerHTML = {
    inbox: inboxView,
    book: bookView,
    files: filesView,
    settings: settingsView,
    chart: chartView,
  }[page]();
}
function rows() {
  return state.cases.filter(
    (c) =>
      (tab === 'all' ||
        (tab === 'urgent' ? c.analysis.urgent && c.status === 'open' : c.status === tab)) &&
      [c.id, c.title, c.text, rd(c.analysis.routeId), c.decision?.routeName]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
}
function inboxView() {
  return (
    heading(
      'תיבת פניות',
      state.cases.filter((x) => x.status === 'open').length +
        ' פניות לבדיקה מתוך ' +
        state.cases.length +
        ' פניות בתיבה',
      btn('new', 'פנייה חדשה', 'plus', 'primary'),
    ) +
    `<div class="desk"><section class="card queue" aria-label="רשימת פניות">
 <div class="tools"><label class="search">${icon('search')}<input id="search" type="search" placeholder="חיפוש לפי תוכן או מספר" aria-label="חיפוש פניות" value="${e(search)}"></label>
 <div class="tabs">${['all', 'open', 'waiting', 'approved', 'urgent'].map((t) => btn('tab', t === 'waiting' ? 'המתנה' : t === 'approved' ? 'אושרו' : labels[t], '', tab === t ? 'on' : '', key(t))).join('')}</div></div>
 <div id="rows">${rowList()}</div></section><section id="detail">${caseView()}</section></div>`
  );
}
function rowList() {
  const list = rows();
  if (!list.some((c) => c.id === selected)) selected = list[0]?.id || '';
  return (
    list
      .map(
        (
          c,
        ) => `<button type="button" class="caseRow ${c.id === selected ? 'current' : ''}" data-act="select" ${key(c.id)} aria-pressed="${c.id === selected}">
 <span class="row spread"><span class="caseNo"><bdi>#${c.id}</bdi> ${c.sample ? '· דוגמה' : ''}</span><time>${nice(c.created)}</time></span>
 <strong>${e(c.title)}</strong><span class="preview">${e(c.text)}</span>
 <span class="row spread"><span class="row type">${icon(c.decision?.routeId || c.analysis.routeId, 15)}${e(c.decision?.routeName || rd(c.analysis.routeId))}</span>
 ${c.analysis.urgent && c.status === 'open' ? badge('urgent', 'דחוף') : badge(c.status)}</span></button>`,
      )
      .join('') || empty('אין פניות מתאימות')
  );
}
// Older records and model output only have the quotation and the value.
// Anchor the match inside that quotation, even if the same words appeared earlier.
function locateFact(text, { value, quote, start, quoteStart }) {
  if (!Number.isInteger(quoteStart) || quoteStart < 0 || !text.startsWith(quote, quoteStart))
    quoteStart = text.indexOf(quote);
  if (
    !Number.isInteger(start) ||
    start < quoteStart ||
    !quote.startsWith(value, start - quoteStart)
  )
    start = quoteStart + quote.indexOf(value);
  return { value, start, quoteStart };
}
function marked(text, spans) {
  const ranges = [];
  for (const { value, start: i } of spans.sort((a, b) => b.value.length - a.value.length)) {
    const j = i + value.length;
    if (i >= 0 && text.startsWith(value, i) && !ranges.some(([a, b]) => i < b && j > a))
      ranges.push([i, j]);
  }
  let start = 0,
    out = '';
  for (const [i, j] of ranges.sort((a, b) => a[0] - b[0])) {
    out += e(text.slice(start, i)) + '<mark>' + e(text.slice(i, j)) + '</mark>';
    start = j;
  }
  return out + e(text.slice(start));
}
function caseView() {
  const c = active();
  if (!c) return '<div class="card">' + empty('בחרו פנייה או הוסיפו פנייה חדשה') + '</div>';
  const a = c.analysis,
    d = c.decision;
  return `<article class="card detail">
 <div class="row spread"><div class="row tight"><span class="caseNo"><bdi>#${c.id}</bdi></span>${badge(c.status)}${c.sample ? badge('sample', 'פניית הדגמה') : ''}</div>
 <div class="row tight">${btn('copy', '', 'copy', 'ghost', 'aria-label="העתקת הפנייה" title="העתקת הפנייה"')}${btn('more', 'פעולות', 'settings', 'outline small')}</div></div>
 <h2 class="caseTitle">${e(c.title)}</h2>
 ${a.urgent ? notice('נדרשת בדיקה מיידית של גורם מוסמך לפי הנוהל המקומי. המערכת אינה מוקד חירום.', 'warn') : ''}
 <div class="original"><span class="row">${icon('quote', 16)}${c.updates?.length ? 'הפנייה והשלמות שהתקבלו' : 'הפנייה המקורית'}</span><p id="originalText">${marked(
   c.text,
   a.facts.map((f) => locateFact(c.text, f)),
 )}</p></div>
 <section class="rec"><div class="row spread"><div class="row"><span class="teal">${icon('target', 21)}</span><h3>המלצת ניתוב</h3></div><span class="engine">${icon(a.engine === 'gemini' ? 'ai' : 'lock', 14)}${engineName(a.engine)}</span></div>
 <div class="row start">${ri(a.routeId)}<div><h3 class="target">${e(rd(a.routeId))}</h3><p>${e(a.reason)}</p>
 ${a.alternatives.length ? '<small>יעדים נוספים לבדיקה · ' + a.alternatives.map((id) => e(rd(id))).join(' / ') + '</small>' : ''}</div></div>
 ${a.conflict ? notice('קיימת אי־הסכמה בין המודל לניתוח המקומי. יש לבדוק את החלופות.', 'warn') : ''}
 ${a.quotes.map((q, i) => `<button class="quote" data-act="quote" ${key(i)} type="button">${icon('quote', 16)}<span>${e(q)}</span>${icon('eye', 16)}</button>`).join('')}</section>
 ${state.cloud && !d && a.engine !== 'gemini' ? btn('reanalyze', 'ניתוח נוסף עם Gemini', 'ai', 'outline full', key('gemini')) : ''}
 ${a.warning ? notice(a.warning + ' מוצג ניתוח מקומי.', 'warn') : ''}
 <div class="row spread factsTop"><h3>פרטים מתוך הפנייה</h3><small>לחיצה על פרט תציג את המקור</small></div>
 <div class="facts">${a.facts.map((f, i) => `<button class="fact" type="button" data-act="fact" ${key(i)}><small>${e(f.label)}</small><bdi>${e(f.value)}</bdi>${icon('quote', 14)}</button>`).join('') || '<small>לא זוהו פרטים ודאיים. יש לבדוק את הנוסח המקורי.</small>'}</div>
 <div id="citation" aria-live="polite"></div>
 ${a.missing.length || a.followUp ? notice((a.missing.length ? 'להשלמה · ' + a.missing.join(', ') + '. ' : '') + a.followUp) : ''}
 ${d ? `<div class="decision"><b>${d.status === 'approved' ? 'יעד שאושר' : 'ממתינים להשלמה'} · ${e(d.routeName)}</b> <small>${nice(d.time, true)}</small><p>${e(d.note)}</p></div>` : ''}
 ${c.updates?.length ? `<details><summary>מידע שנוסף לפנייה (${c.updates.length})</summary>${c.updates.map((u) => `<div class="paragraph"><small>${nice(u.time, true)}</small><p>${e(u.text)}</p></div>`).join('')}</details>` : ''}
 ${c.history.length ? `<details><summary>החלטות קודמות (${c.history.length})</summary>${c.history.map((x) => `<p>${e(x.routeName)} · ${e(labels[x.status])} · ${nice(x.time, true)}<br>${e(x.note)}</p>`).join('')}</details>` : ''}
 <div class="caseActions"><div class="row">${d ? (c.status === 'waiting' ? btn('append', 'הוספת מידע', 'plus', 'primary') : btn('exportCase', 'העתקת סיכום', 'copy', 'primary')) + btn('reopen', 'פתיחה מחדש', 'refresh', 'outline') : btn('decide', 'בדיקה ואישור', 'check', 'primary') + btn('wait', 'בקשת השלמה', '', 'outline')}</div>
 ${btn('related', 'חיפוש נוהל', 'book', 'ghost')}</div>
 </article>`;
}

function cloudChoice() {
  return state.cloud ? checkRow('cloud', 'שימוש ב־Gemini לבקשה זו') : '';
}
function editQuestion(value) {
  question = value;
  result = null;
  $('#results').replaceChildren();
}
function bookView() {
  return (
    heading(
      'שאלות על נהלים',
      'חיפוש רק בגרסאות שאושרו בספרייה',
      btn('page', 'לספריית הנהלים', 'files', 'outline', key('files')),
    ) +
    `<div class="bookGrid"><div><form class="card padded question" id="ask"><div class="row"><span class="heroIcon">${icon('book', 23)}</span><h2>מה תרצו לברר?</h2></div>
 <textarea name="question" aria-label="שאלה על נוהל" placeholder="למשל, איך מגישים בקשה לשינוי תחנת איסוף?" required minlength="3" maxlength="600">${e(question)}</textarea>
 <div class="row spread"><div>${cloudChoice() || '<small>החיפוש מתבצע במחשב הזה</small>'}</div>${submit('חיפוש תשובה')}</div></form>
 <div id="results" aria-live="polite">${result ? resultView() : ''}</div></div>
 <section class="card padded tips"><h3>שאלות לדוגמה</h3>${['אילו פרטים צריך לצרף לדיווח על תקלה בכיתת מחשבים?', 'איך מבקשים שינוי בתחנת האיסוף של ההסעה?', 'למי מדווחים על נזילת מים במסדרון?', 'איך בודקים את מצב בקשת הרישום לבית ספר?'].map((q) => btn('example', q, 'arrow', 'tip')).join('')}
 <small>${state.docs.filter((d) => d.status === 'approved').length} נהלים זמינים לחיפוש. נהלים המסומנים כהדגמה הם בדויים.</small></section></div>`
  );
}
function resultView() {
  const r = result;
  const evidence = r.evidence
    .map((v) => {
      const s = r.sources[v.source - 1];
      return `<div class="evidence"><p>${e(v.quote)}</p>${btn('doc', s.title + ' · סעיף ' + s.number + ' · גרסה ' + s.version, 'files', 'link', key(s.docId) + ' data-section="' + s.number + '"')}</div>`;
    })
    .join('');
  return `<section class="card padded answer"><div class="row spread"><h2>${evidence ? (r.engine === 'local' ? 'הסעיף המתאים ביותר' : 'תשובה מתוך המקור') : 'לא נמצאה תשובה מבוססת'}</h2><small>${engineName(r.engine)} · ${r.ms} מ״ש</small></div>
 ${r.warning ? notice(r.warning, 'warn') : ''}${evidence || '<p>נסו שאלה ממוקדת יותר או העבירו את הנושא לבירור עם הגורם האחראי.</p>'}
 ${r.sources.length ? `<details><summary>כל הסעיפים שעלו בחיפוש (${r.sources.length})</summary>${r.sources.map((s) => `<p>${e(s.text)}</p>${btn('doc', s.title + ' · סעיף ' + s.number, 'book', 'link', key(s.docId) + ' data-section="' + s.number + '"')}`).join('')}</details>` : ''}
 <hr>${r.rated ? '<b class="teal">תודה, המשוב נשמר.</b>' : `<h3>האם מצאתם תשובה מספקת?</h3><div class="row wrap">${btn('rate', 'כן', 'check', 'outline', key('yes'))}${btn('rate', 'חלקית', '', 'outline', key('partial'))}${btn('rate', 'לא', '', 'outline', key('no'))}</div>`}</section>`;
}
function filesView() {
  const filter = admin() ? docFilter : 'approved';
  return (
    heading(
      'ספריית נהלים',
      'כל גרסה חדשה ממתינה לאישור לפני שתופיע בתוצאות',
      admin() ? btn('addDoc', 'הוספת נוהל', 'plus', 'primary') : '',
    ) +
    `<section class="card padded"><div class="row spread wrap"><h2>מסמכים בספרייה</h2><div class="tabs">${(admin() ? ['all', 'approved', 'draft', 'archived'] : ['approved']).map((t) => btn('docFilter', t === 'approved' ? 'מאושרים' : labels[t], '', filter === t ? 'on' : '', key(t))).join('')}</div></div>
 ${
   state.docs
     .filter((d) => filter === 'all' || filter === d.status)
     .map(
       (d) =>
         `<button class="docRow" type="button" data-act="doc" ${key(d.id)}><span class="heroIcon">${icon('files', 22)}</span><span><b>${e(d.title)}</b><small>גרסה ${e(d.version)} · ${nice(d.updated || d.created, true)}</small></span>${badge(d.status, d.status === 'approved' ? 'מאושר' : '')}${icon('arrow')}</button>`,
     )
     .join('') || empty('אין מסמכים בתצוגה זו')
 }</section>`
  );
}
function documentDialog(d, number) {
  if (!d || (number && d.status !== 'approved')) {
    result = null;
    renderMain();
    return toast('הגרסה אינה זמינה. יש לחפש שוב.', true);
  }
  const list = sectionsFor(d.body);
  dialog(
    d.title,
    `<div class="row spread"><b>גרסה ${e(d.version)}</b>${badge(d.status, d.status === 'approved' ? 'מאושר' : '')}</div>
 ${d.sample ? notice('מסמך תרגול בדוי. אין לפעול לפיו במסגרת העבודה.', 'warn') : ''}
 ${list.map((s) => `<div class="paragraph ${s.number === number ? 'hit' : ''}"><small>סעיף ${s.number}</small><p>${e(s.text)}</p></div>`).join('')}
 ${
   admin()
     ? `<div class="row wrap">${d.status === 'approved' ? btn('archiveDoc', 'העברה לארכיון', '', 'outline', key(d.id)) : btn('approveDoc', 'אישור גרסה', 'check', 'primary', key(d.id)) + btn('deleteDoc', 'מחיקה', '', 'danger', key(d.id))}
 ${btn('addDoc', 'גרסה חדשה', 'plus', 'soft', key(d.id))}</div>`
     : ''
 }`,
    true,
  );
  $('.hit')?.scrollIntoView({ block: 'center' });
}
function addDocDialog(d) {
  dialog(
    d ? 'הוספת גרסה חדשה' : 'הוספת נוהל',
    `<form id="addDoc">
 ${fieldHtml('שם הנוהל', 'title', d?.title, 'required minlength="2" maxlength="110"')}
 ${fieldHtml('מספר גרסה או תאריך', 'version', d ? '' : '1.0', 'required maxlength="40"')}
 <label>טעינת קובץ טקסט מקומי · רשות<input type="file" accept=".txt,.md" id="textFile"></label>
 <label>תוכן הנוהל<textarea name="body" required minlength="10" maxlength="60000" rows="8" placeholder="הדביקו נוסח נקי. הפרידו בין סעיפים באמצעות שורה ריקה.">${e(d?.body)}</textarea></label>
 <small>יש לבדוק את חלוקת הסעיפים לפני האישור. אישור גרסה בשם זהה יעביר את הגרסה הקודמת לארכיון.</small>
 ${submit('שמירת טיוטה')}</form>`,
    true,
  );
  $('#textFile').onchange = async (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    if (file.size > 240000 || !/\.(md|txt)$/i.test(file.name))
      return failure(Error('נדרש קובץ טקסט קטן מ־240 ק״ב'));
    const text = await file.text();
    if (text.length > 60000 || text.includes('\u0000'))
      return failure(Error('נדרש קובץ טקסט תקין עד 60,000 תווים.'));
    $('#addDoc textarea').value = text;
    if (!$('#addDoc [name=title]').value)
      $('#addDoc [name=title]').value = file.name.replace(/\.[^.]+$/, '');
  };
}
function chartView() {
  const done = state.cases.filter((x) => x.status === 'approved'),
    same = done.filter((c) => c.decision.routeId === c.analysis.routeId),
    q = state.queries,
    ratings = q.filter((r) => r.feedback),
    pairs = ratings.filter((r) => r.baseline && r.seconds !== undefined);
  const ratio = (a, b) => (b ? a + ' מתוך ' + b : '—'),
    avg = (k) =>
      pairs.length ? (pairs.reduce((v, x) => v + x[k], 0) / pairs.length).toFixed(1) + ' שנ׳' : '—';
  const stat = (title, v, sub) =>
    `<div class="card stat"><small>${title}</small><strong>${v}</strong><span>${sub}</span></div>`;
  return (
    heading(
      'מדידה ומשוב',
      'מדדים שנצברו בעמדה הזאת בלבד',
      btn('csv', 'ייצוא מדדים', 'download', 'outline'),
    ) +
    `<div class="stats">${stat('אישור ללא שינוי יעד', ratio(same.length, done.length), 'מתוך החלטות ניתוב סופיות') + stat('תשובה מספקת', ratio(ratings.filter((x) => x.feedback === 'yes').length, ratings.length), 'לפי משוב העובדים') + stat('חיפושים עם מקור', ratio(q.filter((x) => x.found).length, q.length), 'נמצא לפחות ציטוט אחד')}</div>
 <section class="card padded"><div class="row">${icon('timer', 22)}<h2>זמן חיפוש ממוצע</h2></div>
 <p>לפי ${pairs.length} משובים עם מדידה ידנית מקבילה. משך החיפוש במערכת נמדד מהגשת השאלה עד בחירת המשוב.</p>
 <div class="row wrap"><b>בחיפוש ידני · ${avg('baseline')}</b><b>עם מקור · ${avg('seconds')}</b></div>
 ${notice('הסכמה עם ההמלצה אינה מדד עצמאי לדיוק. המדדים כוללים תרגול ואינם תוצאות של ניסוי עירוני.')}</section>
 <section class="card padded"><h2>יומן פעולות</h2>${
   state.logs
     .slice(0, 80)
     .map(
       (x) =>
         `<div class="log"><time>${nice(x.time, true)}</time><span>${x.role === 'admin' ? 'מנהל' : 'צוות'}</span><b>${e(x.action)}</b><bdi>${x.ref.length < 8 && x.ref ? '#' + e(x.ref) : ''}</bdi></div>`,
     )
     .join('') || '<p>טרם נרשמו פעולות.</p>'
 }</section>`
  );
}
function settingsView() {
  if (demo)
    return (
      heading('ניהול המערכת', 'הדגמה מקומית') +
      `<div class="card padded"><span class="heroIcon">${icon('lock', 24)}</span><h2>ניהול מוגן בסיסמה</h2><p>כדי לשמור מפתח, לאפשר גישה לצוות ולהפעיל את Gemini, יש לפתוח את הגרסה המלאה בחבילת ההתקנה. קובץ ההדגמה אינו שומר מידע או מתחבר לענן.</p></div>`
    );
  return (
    heading('ניהול המערכת', 'הגדרת החיבור, חשבונות הצוות ויעדי הניתוב') +
    `<div class="settingsGrid"><form id="key" class="card padded"><div class="row spread"><div class="row"><span class="heroIcon">${icon('ai', 22)}</span><h2>חיבור ל־Gemini</h2></div>${badge(state.cloud ? 'approved' : 'sample', state.cloud ? 'זמין' : state.hasKey ? 'כבוי' : 'טרם הוגדר')}</div>
 <p>המפתח נשמר מוצפן בשרת המקומי. המערכת לא תציג אותו שוב. בדיקת החיבור שולחת בקשת ניסיון קצרה בלבד ועשויה לצרוך מכסה.</p>
 ${fieldHtml('מפתח API', 'key', '', 'type="password" dir="auto" autocomplete="off" placeholder="' + (state.hasKey ? 'מפתח שמור · להשאיר ריק לשימור' : 'הדביקו כאן מפתח') + '"')}
 <label>מזהה מודל<input name="model" dir="ltr" list="models" value="${e(state.model)}" required><datalist id="models"><option value="gemini-3-flash-preview"><option value="gemini-3.5-flash-lite"><option value="gemini-3.6-flash"></datalist></label>
 ${checkRow('cloud', 'לאפשר לצוות לבחור בניתוח בענן', state.cloud)}
 ${notice('כל שימוש בענן דורש אישור נפרד. אין להזין פרטים מזהים, גם כאשר מופעל סינון אוטומטי.', 'warn')}
 <div class="row wrap">${submit('שמירת הגדרות')}${btn('test', 'בדיקת חיבור', 'refresh', 'outline')}${btn('diagnose', 'בדיקת תרחישים', 'ai', 'soft')}${state.hasKey ? btn('removeKey', 'הסרת מפתח', '', 'danger') : ''}</div><strong id="testMessage" role="status"></strong></form>
 <div><section class="card padded"><div class="row"><span class="heroIcon">${icon('lock', 20)}</span><h2>בקרת גישה</h2></div>
 <p>לצוות יש גישה לכל הפניות ולנהלים המאושרים. מסכי ניהול ומדידה פתוחים למנהל בלבד.</p>
 ${btn('password', 'החלפת סיסמת מנהל', 'lock', 'outline full')}
 ${btn('staff', state.hasStaff ? 'ניהול חשבון הצוות' : 'הגדרת חשבון לצוות', 'registration', 'outline full')}</section>
 <section class="card padded"><h3>נתוני הדגמה</h3><p>הסרת רשומות הדוגמה משאירה את הפניות והנהלים שהוספתם ואת יומן הפעולות.</p>${btn('clearSamples', 'הסרת דוגמאות', '', 'danger')}</section></div></div>
 <section class="card padded"><div class="row spread"><h2>יעדי ניתוב</h2>${btn('route', 'יעד חדש', 'plus', 'outline')}</div><p>אלו שמות תפקודיים לדוגמה. שינוי יעד יחול על הניתוחים הבאים.</p>
 ${state.routes.map((r) => `<button type="button" class="docRow" data-act="route" ${key(r.id)}>${ri(r.id)}<span><b>${e(r.name)}</b><small>${e(r.description)}</small></span>${icon('arrow')}</button>`).join('')}</section>`
  );
}

function newCase() {
  dialog(
    'פנייה חדשה',
    `<form id="new">
 ${fieldHtml('נושא · רשות', 'title', '', 'maxlength="100" placeholder="אם יישאר ריק, יילקח מתחילת הפנייה"')}
 <label>תוכן הפנייה<textarea name="text" required minlength="6" maxlength="6000" rows="7" placeholder="הדביקו כאן את הטקסט המקורי של הפנייה"></textarea></label>
 ${notice(cloudNote)}${cloudChoice()}${submit('ניתוח הפנייה')}</form>`,
  );
}
function openDecision(waiting) {
  const a = active().analysis,
    required = waiting || a.ambiguous;
  if (
    waiting &&
    a.urgent &&
    !confirm('הפנייה סומנה כדחופה. המתנה למידע אינה תחליף לטיפול מיידי. להמשיך בתיעוד?')
  )
    return;
  dialog(
    waiting ? 'בקשת השלמת מידע' : 'בדיקה ואישור ניתוב',
    `<form id="decision" data-status="${waiting ? 'waiting' : 'approved'}">
 <div class="paragraph"><small>המקור לבדיקה</small><p>${e(active().text)}</p></div>
 <label>יעד לטיפול<select name="routeId">${opts(a.routeId)}</select></label>
 <label>${waiting ? 'שאלת הבהרה' : 'הערה או נימוק לשינוי היעד'}<textarea name="note" maxlength="700" rows="3" ${required ? 'required minlength="3"' : ''} placeholder="${required ? 'נדרש פירוט קצר' : 'חובה במקרה של שינוי היעד'}">${waiting && !a.urgent ? e(a.followUp) : ''}</textarea></label>
 ${checkRow('reviewed', 'בדקתי את הפנייה ואת היעד שבחרתי', false, true)}
 <small>ההחלטה נשמרת בעמדה בלבד. לא יישלחו הודעות לגורמים חיצוניים.</small>
 ${submit(waiting ? 'שמירת בקשת השלמה' : 'אישור ושמירת החלטה')}</form>`,
  );
}
function credentials(type) {
  const team = type === 'staff';
  dialog(
    team ? 'חשבון הצוות' : 'שינוי סיסמת מנהל',
    `<form id="${type}">
 ${fieldHtml('סיסמת מנהל נוכחית', 'current', '', 'type="password" required autocomplete="current-password"')}
 ${fieldHtml(team ? 'סיסמת צוות חדשה · 12 תווים לפחות' : 'סיסמת מנהל חדשה · 12 תווים לפחות', 'password', '', 'type="password" required minlength="12" autocomplete="new-password"')}
 ${fieldHtml('אימות סיסמה', 'repeat', '', 'type="password" required minlength="12" autocomplete="new-password"')}
 ${submit('שמירת סיסמה')}${team && state.hasStaff ? btn('disableStaff', 'ביטול חשבון צוות', '', 'danger') : ''}</form>`,
  );
}
function more() {
  const c = active();
  dialog(
    'פעולות בפנייה ' + c.id,
    `<div class="group">
 ${
   c.status === 'open'
     ? btn('reanalyze', 'ניתוח מקומי מחדש', 'refresh', 'outline full', key('local')) +
       (state.cloud
         ? btn('reanalyze', 'ניתוח עם Gemini', 'ai', 'primary full', key('gemini'))
         : notice('אפשר להפעיל ניתוח עם Gemini במסך הניהול בגרסה המלאה.'))
     : ''
 }
 ${c.status !== 'approved' ? btn('append', 'הוספת פרטים לפנייה', 'plus', 'outline full') : ''}
 ${btn('exportCase', 'העתקת סיכום כולל המקור', 'copy', 'outline full')}
 ${btn('related', 'חיפוש נוהל מתאים', 'book', 'outline full')}
 ${admin() ? btn('deleteCase', 'מחיקת הפנייה', '', 'danger full') : ''}</div>`,
  );
}
function showHelp() {
  dialog(
    'מדריך קצר למקור',
    `<div class="guide"><h3>1 &nbsp; פותחים פנייה</h3><p>בחרו דוגמה מהתיבה או הדביקו נוסח חדש. אפשר ללחוץ על כל פרט כדי לראות את המשפט המדויק שבו הופיע.</p>
 <h3>2 &nbsp; בודקים את ההמלצה</h3><p>בדקו את המקור, שנו יעד לפי הצורך או נסחו שאלת הבהרה. ההחלטה נשמרת מקומית בלבד. אפשר להעתיק סיכום להעברה ידנית.</p>
 <h3>3 &nbsp; מחפשים נוהל</h3><p>בחרו שאלה לדוגמה ולחצו על חיפוש. פתחו את המקור כדי לראות את הסעיף בהקשרו. אפשר לתת משוב ולתעד זמן חיפוש ידני להשוואה.</p>
 <h3>4 &nbsp; עובדים עם Gemini</h3><p>בגרסה המלאה המנהל מזין מפתח, בודק חיבור ומאפשר שימוש בענן. בכל פעולה צריך לבחור בענן ולאשר העברה. מצב מקומי מבוסס על כללי ניתוב וחיפוש טקסט.</p>
 ${notice('אב־טיפוס לתרגול. הפניות והנהלים לדוגמה בדויים. אין להזין מידע רגיש. אין להסתמך על המערכת לזיהוי מקרי חירום.', 'warn')}</div>`,
  );
}
function copyText(text) {
  const fallback = () => {
    dialog(
      'העתקה ידנית',
      `<label>בחרו והעתיקו את הטקסט<textarea readonly rows="9">${e(text)}</textarea></label>`,
    );
    $('#modal textarea').select();
  };
  if (!navigator.clipboard?.writeText) return fallback();
  navigator.clipboard
    .writeText(text)
    .then(() => toast('הטקסט הועתק'))
    .catch(fallback);
}
function exportMetrics() {
  const data = [
    ['סוג', 'תאריך', 'שיטה', 'ממצא', 'משוב', 'זמן מערכת בשניות', 'זמן ידני בשניות'],
    ...state.queries.map((q) => [
      'חיפוש',
      q.time,
      q.engine,
      q.found ? 'נמצא מקור' : 'ללא מענה',
      q.feedback,
      q.seconds,
      q.baseline,
    ]),
    ...state.cases
      .filter((c) => c.decision)
      .map((c) => [
        'ניתוב',
        c.decision.time,
        c.analysis.engine,
        c.status,
        c.analysis.routeId === c.decision.routeId ? 'ללא שינוי' : 'שינוי יעד',
        '',
        '',
      ]),
  ];
  const blob = new Blob(
    [
      '\ufeff' +
        data
          .map((row) => row.map((v) => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(','))
          .join('\r\n'),
    ],
    { type: 'text/csv;charset=utf-8;' },
  );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'Makor-metrics.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function showQuote(isFact, i) {
  const c = active(),
    a = c.analysis,
    fact = isFact ? a.facts[i] : null,
    quote = isFact ? fact.quote : a.quotes[i],
    { start, quoteStart } = fact ? locateFact(c.text, fact) : { quoteStart: c.text.indexOf(quote) };
  $('#originalText').innerHTML = marked(c.text, [{ value: quote, start: quoteStart }]);
  $('#citation').innerHTML =
    `<div class="paragraph hit"><div class="row spread"><b>${fact ? e(fact.label) : 'בסיס ההמלצה'} · ציטוט מדויק</b>${btn('clearQuote', '', 'close', 'ghost', 'aria-label="סגירת ציטוט"')}</div><p>${fact ? marked(quote, [{ value: fact.value, start: start - quoteStart }]) : e(quote)}</p></div>`;
  $('#citation').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
async function mutate(action, body, msg) {
  const data = await api(action, body);
  modal.close();
  if (msg) toast(msg);
  return data;
}
function nav(id) {
  modal.close();
  page = id;
  render();
  window.scrollTo(0, 0);
}
const formData = (f) => Object.fromEntries(new FormData(f).entries());
async function click(button) {
  const { act, id, section } = button.dataset,
    c = active(),
    ref = { id: c?.id, rev: c?.rev };
  switch (act) {
    case 'close':
      modal.close();
      return;
    case 'page':
      return nav(id);
    case 'help':
      return showHelp();
    case 'new':
      return newCase();
    case 'logout':
      return api('logout');
    case 'reset':
      if (confirm('לאפס את כל נתוני ההדגמה?')) location.reload();
      return;
    case 'refresh':
      result = null;
      await api();
      return render();
    case 'tab':
      tab = id;
      return renderMain();
    case 'select': {
      selected = id;
      document.querySelectorAll('.caseRow').forEach((el) => {
        el.classList.toggle('current', el.dataset.id === id);
        el.setAttribute('aria-pressed', String(el.dataset.id === id));
      });
      $('#detail').innerHTML = caseView();
      if (innerWidth <= 820) $('#detail').scrollIntoView({ behavior: 'smooth' });
      else if ($('#detail').getBoundingClientRect().top < 0)
        $('#detail').scrollIntoView({ block: 'start' });
      return;
    }
    case 'more':
      return more();
    case 'fact':
    case 'quote':
      return showQuote(act === 'fact', Number(id));
    case 'clearQuote':
      $('#detail').innerHTML = caseView();
      return;
    case 'copy':
      return copyText(c.text);
    case 'exportCase':
      return copyText(
        [
          c.title,
          'פנייה ' + c.id,
          c.text,
          '',
          c.decision
            ? 'החלטה · ' + labels[c.status] + ' · ' + c.decision.routeName
            : 'הצעה שטרם אושרה · ' + rd(c.analysis.routeId),
          c.decision?.note || c.analysis.reason,
          ...c.analysis.facts.map((f) => f.label + ' — ' + f.value + ' | ״' + f.quote + '״'),
        ].join('\n'),
      );
    case 'decide':
    case 'wait':
      return openDecision(act === 'wait');
    case 'append':
      return dialog(
        'השלמת פרטים לפנייה',
        `<form id="append">${c.decision ? notice(c.decision.note) : ''}
 <label>מידע שהתקבל<textarea name="text" rows="5" required minlength="3" maxlength="2000"></textarea></label>
 <small>הטקסט יתווסף לפנייה המקורית וינותח מחדש במצב מקומי. ${cloudNote}</small>${submit('הוספה ובדיקה מחדש')}</form>`,
      );
    case 'reopen':
      await mutate('reopen', ref, 'הפנייה נפתחה מחדש');
      tab = 'all';
      return render();
    case 'deleteCase':
      if (!confirm('למחוק את הפנייה לצמיתות?')) return;
      await mutate(act, ref, 'הפנייה נמחקה');
      return render();
    case 'reanalyze':
      if (id === 'gemini' && !askConsent('טקסט הפנייה ותיאורי היעדים')) return;
      await mutate(act, { ...ref, engine: id, confirm: true }, 'הניתוח עודכן');
      return render();
    case 'related':
      question =
        {
          it: 'אילו פרטים צריך לצרף לדיווח על תקלה בכיתת מחשבים?',
          transport: 'למי מדווחים על איחור בהסעה?',
          registration: 'איך בודקים את מצב בקשת הרישום לבית ספר?',
        }[c.analysis.routeId] || c.title;
      result = null;
      nav('book');
      $('#ask textarea').focus();
      return;
    case 'example':
      editQuestion(button.textContent.trim());
      $('#ask textarea').value = question;
      $('#ask textarea').focus();
      return;
    case 'doc':
      return documentDialog(docBy(id), Number(section));
    case 'addDoc':
      return addDocDialog(docBy(id));
    case 'docFilter':
      docFilter = id;
      return renderMain();
    case 'approveDoc':
    case 'archiveDoc':
    case 'deleteDoc':
      if (
        !confirm(
          act === 'approveDoc'
            ? 'בדקתם את התוכן והחלוקה לסעיפים? אישור יחליף גרסה מאושרת בעלת אותו שם.'
            : act === 'archiveDoc'
              ? 'להוציא את הגרסה מתוצאות החיפוש?'
              : 'למחוק גרסה זו לצמיתות?',
        )
      )
        return;
      await mutate(
        'docStatus',
        {
          id,
          status: act === 'approveDoc' ? 'approved' : act === 'archiveDoc' ? 'archived' : 'delete',
          reviewed: true,
        },
        'ספריית הנהלים עודכנה',
      );
      result = null;
      docFilter = 'all';
      return render();
    case 'rate':
      return dialog(
        'משוב על החיפוש',
        `<form id="feedback" data-rate="${id}" data-seconds="${Math.max(0, (Date.now() - attachedAt) / 1000).toFixed(1)}"><p>אם מדדתם כמה זמן נדרש למציאת התשובה ללא המערכת, אפשר להוסיף את הנתון להשוואה.</p>
 ${fieldHtml('זמן חיפוש ידני בשניות · רשות', 'baseline', '', 'type="number" min="0.1" step="0.1" max="86400"')}${submit('שמירת המשוב')}</form>`,
      );
    case 'csv':
      return exportMetrics();
    case 'diagnose': {
      if (
        !confirm(
          'לבצע שתי בקשות ל־Gemini עם פנייה ונוהל בדויים בלבד? הבדיקה צורכת מכסה ואינה שומרת את המפתח.',
        )
      )
        return;
      const msg = $('#testMessage');
      msg.textContent = 'בודק ניתוב ואימות ציטוטים…';
      try {
        const res = await api('diagnose', { ...formData($('#key')), confirm: true });
        msg.textContent =
          'יעד מחשוב וציטוט בפנייה · ' +
          (res.route ? 'תקין' : 'לא אומת') +
          ' | ציטוט מתוך נוהל · ' +
          (res.source ? 'תקין' : 'לא אומת') +
          '. ' +
          [...new Set(res.errors)].join(' ');
      } catch (err) {
        msg.textContent = err.message;
      }
      return;
    }
    case 'test': {
      const values = formData($('#key')),
        msg = $('#testMessage');
      msg.textContent = 'בודק…';
      try {
        await api('test', values);
        msg.textContent =
          'החיבור הצליח. התקבלה תשובה תקינה מהמודל. שמרו את ההגדרות כדי להשתמש בהן.';
      } catch (err) {
        msg.textContent = err.message;
      }
      return;
    }
    case 'clearSamples':
    case 'removeKey':
      if (
        !confirm(
          act === 'clearSamples'
            ? 'להסיר את כל הפניות והנהלים שסומנו כדוגמאות?'
            : 'להסיר את המפתח ולעבור למצב מקומי?',
        )
      )
        return;
      await mutate(act, {}, 'הנתונים עודכנו');
      result = null;
      return render();
    case 'password':
    case 'staff':
      return credentials(act);
    case 'disableStaff':
      if (confirm('להפסיק את הגישה של חשבון הצוות?')) {
        await mutate(
          'staff',
          { disable: true, current: $('#staff [name=current]').value },
          'חשבון הצוות בוטל',
        );
        render();
      }
      return;
    case 'route': {
      const r = state.routes.find((r) => r.id === id);
      dialog(
        r ? 'עריכת יעד' : 'יעד ניתוב חדש',
        `<form id="route" ${key(id)}>
  ${fieldHtml('שם היחידה', 'name', r?.name, 'required maxlength="60"')}
  <label>תחומי אחריות<textarea name="description" required maxlength="220">${e(r?.description)}</textarea></label>
  <label>מילות זיהוי מופרדות בפסיק<textarea rows="5" name="keywords" maxlength="1800" ${id === 'general' ? 'readonly' : 'required'}>${e(r?.keywords.join(', '))}</textarea></label>${submit('שמירת יעד')}</form>`,
      );
      return;
    }
  }
}
async function onSubmit(f) {
  const b = formData(f),
    act = f.id;
  if ($('#dialogError')) $('#dialogError').textContent = '';
  if (b.repeat !== undefined && b.repeat !== b.password) throw Error('הסיסמאות אינן תואמות');
  delete b.repeat;
  if (act === 'access') {
    await api(f.dataset.action, { ...b, samples: !!b.samples });
    return render();
  }
  if (act === 'new' || act === 'ask') {
    if (
      b.cloud &&
      !askConsent(act === 'new' ? 'טקסט הפנייה ותיאורי היעדים' : 'השאלה וקטעים מתוך הנהלים שנמצאו')
    )
      return;
    b.engine = b.cloud ? 'gemini' : 'local';
    b.confirm = !!b.cloud;
    if (act === 'ask') {
      editQuestion(b.question);
      attachedAt = Date.now();
      const answer = await api(act, b);
      if (question !== b.question) return;
      result = answer;
      renderMain();
      $('#results').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    const data = await mutate(act, b);
    selected = data.id;
    tab = 'all';
    search = '';
    nav('inbox');
    if (innerWidth <= 820) $('#detail').scrollIntoView();
    if (data.duplicate) toast('הפנייה כבר קיימת. פתחנו אותה עבורך.');
    return;
  }
  if (act === 'append') {
    const c = active();
    await mutate(act, { ...b, id: c.id, rev: c.rev }, 'המידע נוסף והניתוח עודכן');
    tab = 'all';
    search = '';
    return render();
  }
  if (act === 'decision') {
    const c = active();
    await mutate(
      act,
      { ...b, reviewed: !!b.reviewed, status: f.dataset.status, id: c.id, rev: c.rev },
      'ההחלטה נשמרה. לא בוצעה שליחה.',
    );
    tab = 'all';
    return render();
  }
  if (act === 'feedback') {
    await mutate(act, {
      id: result.id,
      feedback: f.dataset.rate,
      seconds: Number(f.dataset.seconds),
      baseline: Number(b.baseline),
    });
    result.rated = true;
    return renderMain();
  }
  if (act === 'addDoc') {
    const data = await mutate(act, b, 'הטיוטה נשמרה. בדקו ואשרו את הנוסח.');
    docFilter = 'all';
    render();
    return documentDialog(docBy(data.id));
  }
  if (act === 'key') b.cloud = !!b.cloud;
  if (act === 'route') b.id = f.dataset.id;
  await mutate(act, b, 'השינויים נשמרו');
  render();
}
document.addEventListener('click', (ev) => {
  const button = ev.target.closest('button[data-act]');
  if (button && !loading) click(button).catch(failure);
});
document.addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (loading) return;
  onSubmit(ev.target).catch((err) => {
    if ($('#accessError')) $('#accessError').textContent = err.message;
    else failure(err);
  });
});
document.addEventListener('input', (ev) => {
  if (ev.target.matches('#ask textarea')) editQuestion(ev.target.value);
  if (ev.target.id === 'search') {
    search = ev.target.value;
    $('#rows').innerHTML = rowList();
    $('#detail').innerHTML = caseView();
  }
});
modal.addEventListener('close', () => {
  if (!modal.open) modal.innerHTML = '';
});
api()
  .then(render)
  .catch((err) => {
    root.innerHTML =
      '<div class="empty">לא ניתן לפתוח את סביבת העבודה. בדקו שהשרת המקומי פועל.</div>';
    failure(err);
  });
