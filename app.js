import { api, local, start, setToken, signedIn, needsAdmin, addAdmin } from './api.js';
import { icon, colour, person, initials } from './art.js';

/* ───────── small helpers ───────── */
const $ = s => document.querySelector(s), app = $('#app');
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = v => v instanceof Safe ? v.s : Array.isArray(v) ? v.map(esc).join('') : v == null || v === false ? '' :
  String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const html = (p, ...v) => new Safe(p.reduce((a, s, i) => a + esc(v[i - 1]) + s)); // everything inserted is escaped
const day = (d, o = { day: 'numeric', month: 'short' }) => { if (!d) return ''; const [y, m, n] = d.slice(0, 10).split('-'); return new Date(y, m - 1, n).toLocaleDateString('en-GB', o); };
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const KIND = { quiz: 'Quiz', srq: 'SRQ' }, pic = n => new Safe(icon(n));
const ava = n => html`<span class="ava ${person(n)}" aria-hidden="true">${initials(n)}</span>`;
// shown only when two people share a name
const also = q => q.username === q.name.toLowerCase() ? '' : `Signs in as ${q.username}`;
const tellName = u => dialog(html`<form><h2>Remember this name</h2><p>Someone else has the same name, so the name for signing in is:</p><h2>${u.replace(/(^|\s)\S/g, c => c.toUpperCase())}</h2><p>Write it with the number every time.</p><div><button class="main">I have saved it</button></div></form>`);
const phone = p => p ? '+' + p : '';
const wall = ['Physics', 'Mathematics', 'English', 'Pakistan Studies', 'Chemistry', 'Tarjuma-tul-Quran', 'Computer Science', 'Biology', 'Urdu', 'Statistics', 'Islamiat', 'Economics'];
const months = () => { const end = Math.max(2027, +S.me.today.slice(0, 4)), L = []; for (let y = 2026, m = 12; y <= end; m === 12 ? (y++, m = 1) : m++) L.push({ v: `${y}-${String(m).padStart(2, '0')}`, t: new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) }); return L; };
const FIRST = '2026-12';                                  // the calendar opens in December 2026
const monthPick = v => html`<label>Month<select data-ch="month">${months().map(m => html`<option value="${m.v}" ${m.v === v ? 'selected' : ''}>${m.t}</option>`)}</select></label>`;

let S = { me: null, info: null, tab: 0, view: null, month: '' }, toastT, draw = 0;
function toast(t) { $('#toast').textContent = t; clearTimeout(toastT); toastT = setTimeout(() => $('#toast').textContent = '', 3800); }
function dialog(body) {                                   // resolves with the form's values, or null
  const d = $('#ask'); d.innerHTML = esc(body);
  return new Promise(ok => {
    d.onclose = () => ok(null);
    d.querySelector('form').onsubmit = e => { e.preventDefault(); const v = values(e.target); d.onclose = null; d.close(); ok(v); };
    const no = d.querySelector('[data-no]'); if (no) no.onclick = () => d.close();
    d.showModal();
  });
}
const confirmBox = (title, text, yes, bad) => dialog(html`<form><h2>${title}</h2><p>${text}</p><div class="row"><button class="main ${bad ? 'bad' : ''}">${yes}</button><button type="button" data-no>Cancel</button></div></form>`);
const values = f => { const o = Object.fromEntries(new FormData(f)); if (f.querySelector('[name=subjects]')) o.subjects = [...f.querySelectorAll('[name=subjects]:checked')].map(x => +x.value); return o; };
async function copy(t, msg) { try { await navigator.clipboard.writeText(t); toast(msg); } catch { toast('Copying was blocked by the browser.'); } }
function csv(name, rows) {
  const cell = v => { v = String(v ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
  const t = rows.map(r => r.map(cell).join(',')).join('\r\n');
  if (window.claude) return copy(rows.map(r => r.join('\t')).join('\n'), 'Copied. Paste it into a spreadsheet.');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' })); a.download = name; a.click();
}

/* ───────── sign in and register ───────── */
function door(mode = S.first ? 'first' : 'in') {
  $('#toast').textContent = ''; S.me = null; const I = S.info;
  app.innerHTML = esc(html`<main class="door"><div class="wall" aria-hidden="true">${wall.map(n => html`<div class="${colour(n)}">${pic(n)}</div>`)}</div>
  <div class="in">${mode === 'first' ? html`
    <div><h1>Create the admin account</h1><p class="soft">The portal is empty. The admin adds mentors, and students register themselves.</p></div>
    <form data-go="first"><label>Your full name<input id="a-name" name="name" autocomplete="username" required><small>You sign in with this name</small></label><label>Password<input id="a-pass" name="password" type="password" autocomplete="new-password" minlength="12" required><small>At least 12 characters</small></label><p class="err" role="alert"></p><button class="main">Create admin account</button></form>` : mode === 'in' ? html`
    <div><h1>${I.institute}</h1><p class="soft">Your weekly quizzes, SRQs and marks in one place.</p></div>
    <form data-go="login"><label>Full name<input id="u" name="name" autocomplete="username" autocapitalize="words" required></label>
      <label>Password<input id="p" name="password" type="password" autocomplete="current-password" required></label><p class="err" role="alert"></p>
      <button class="main">Sign in</button><button type="button" data-do="door" data-v="new">I am a new student</button></form>
    <small>Forgot your password? Ask the admin to set a new one.</small>` : html`
    <h1>Create your account</h1>
    <form data-go="register">
      <div class="two"><label>Full name<input id="r-name" name="name" autocomplete="username" autocapitalize="words" required><small>You sign in with this name</small></label>
      <label>Class<select id="r-class" name="class" data-ch="regclass" required><option value="">Choose</option>${[...new Set(I.subjects.map(s => s.class))].map(c => html`<option>${c}</option>`)}</select></label></div>
      <fieldset id="picks"><small>Choose your class to see its subjects.</small></fieldset>
      <div class="two">      <label>Password<input id="r-pass" name="password" type="password" autocomplete="new-password" minlength="8" required><small>At least 8 characters</small></label></div>
      <label>Phone number<input id="r-phone" name="phone" type="tel" autocomplete="tel" placeholder="0300 1234567" required></label>
      ${I.needs_code && html`<label>Joining code<input id="r-code" name="code" required><small>Your mentor shares this in the class group</small></label>`}
      <p class="err" role="alert"></p><button class="main">Create account</button><button type="button" data-do="door" data-v="in">I already have an account</button></form>`}</div></main>`);
}
const picks = (cls, on = []) => html`<legend>Tap the subjects you study with us</legend><div class="picks">${S.info.subjects.filter(s => s.class == cls).map(s => html`<label class="${colour(s.name)}"><input type="checkbox" name="subjects" value="${s.id}" ${on.includes(s.id) ? 'checked' : ''}><span>${pic(s.name)}</span>${s.name}</label>`)}</div>`;

/* ───────── frame ───────── */
const tabs = () => S.me.role === 'admin' ? [['classes', 'Classes'], ['staff', 'Mentors'], ['students', 'Students and reports'], ['settings', 'Settings']]
  : S.me.role === 'student' ? [['todo', 'My tests'], ['cal', 'Calendar'], ['report', 'My monthly report'], ['profile', 'My subjects']]
  : S.me.work.map(w => ['work', `Class ${w.class} ${w.subject}`, w]);
async function home() { S = { me: await api('my_home'), info: S.info, tab: 0, view: null }; S.month = months().some(m => m.v === S.me.today.slice(0, 7)) ? S.me.today.slice(0, 7) : FIRST; await show(); }
async function show(top = true) {
  if (S.me.must_change) return choose();
  const n = ++draw, T = tabs(), t = T[S.tab], P = PAGES[S.view?.page || t?.[0] || 'nowork'];
  let body; try { body = await P(S.view || {}, t?.[2]); } catch (e) { if (/sign in again/.test(e.message)) { setToken(null); return door(); } body = html`<div class="empty">${pic('pencil')}<h2>That did not load</h2><p>${e.message}</p></div>`; }
  if (n !== draw) return;                                 // a newer page was opened meanwhile
  app.innerHTML = esc(html`${local && html`<div class="demo">Test mode. Saved in this browser only, so mentors and students cannot see it yet.</div>`}
  <header class="top"><div class="logo"><span class="yellow">${pic('pencil')}</span>${S.me.institute}</div><div class="row">${ava(S.me.name)}<b class="nm">${S.me.name}</b><button data-do="password">Password</button><button data-do="logout">Sign out</button></div></header>
  ${T.length > 1 && html`<nav class="nav">${T.map((x, i) => html`<button data-do="tab" data-v="${i}" ${i === S.tab ? new Safe('aria-current="page"') : ''}>${x[1]}${x[2]?.fresh ? html` <span class="pill g">${x[2].fresh} new</span>` : ''}</button>`)}</nav>`}
  <main class="page">${body}</main>`);
  if (top) scrollTo(0, 0);
}
// the first password came from the admin, so its owner replaces it before anything else opens
function choose() {
  app.innerHTML = esc(html`<main class="door"><div class="wall" aria-hidden="true">${wall.map(n => html`<div class="${colour(n)}">${pic(n)}</div>`)}</div><div class="in"><div><h1>Choose your own password</h1><p class="soft">Hello ${S.me.name}. The admin gave you a first password. Replace it so that only you know it.</p></div>
  <form data-go="choose"><label>Password from the admin<input id="c-old" name="old" type="password" autocomplete="current-password" required></label><label>Your new password<input id="c-new" name="new" type="password" autocomplete="new-password" minlength="${S.me.role === 'admin' ? 12 : 8}" required><small>At least ${S.me.role === 'admin' ? 12 : 8} characters</small></label><p class="err" role="alert"></p><button class="main">Save my password</button><button type="button" data-do="logout">Sign out</button></form></div></main>`);
}
const hero = (c, art, title, text, extra) => html`<div class="hero ${c}"><div><h1>${title}</h1><p>${text}</p>${extra && html`<div class="row" style="margin-top:18px">${extra}</div>`}</div>${pic(art)}</div>`;

const isLeft = t => t.open && !t.status && !t.said;
const links = t => t.split(/(https:\/\/[^\s<>"]+)/).map((x, i) => i % 2 ? html`<a href="${x}" target="_blank" rel="noopener">${x}</a>` : x);
const note = (m, sub, extra = '') => html`<article class="note ${colour(sub)}">${pic(sub)}<div><small>${sub}${m.from ? `, ${m.from}` : ''}, ${day(m.date)}</small> ${m.fresh ? html`<span class="pill g">New</span>` : ''}<p>${links(m.body)}</p>${extra}</div></article>`;
function calendar(all) {                                  // a month of tests, December 2026 onwards
  const M = months(), i = M.findIndex(m => m.v === S.month), [y, m] = S.month.split('-').map(Number), T = all.filter(t => t.date.startsWith(S.month)).sort((a, b) => a.date.localeCompare(b.date)), lead = (new Date(y, m - 1, 1).getDay() + 6) % 7, n = new Date(y, m, 0).getDate(), stu = S.me.role === 'student';
  return html`<section><div class="row between" style="align-items:end"><div>${monthPick(S.month)}</div><div class="row"><button data-do="mon" data-v="-1" ${i < 1 ? 'disabled' : ''}>Previous</button><button data-do="mon" data-v="1" ${i === M.length - 1 ? 'disabled' : ''}>Next</button></div></div>
  <div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => html`<b>${d}</b>`)}${[...Array(lead)].map(() => html`<i></i>`)}${[...Array(n)].map((_, k) => { const d = `${S.month}-${String(k + 1).padStart(2, '0')}`; return html`<div class="${d === S.me.today ? 'now' : ''}"><span>${k + 1}</span>${T.filter(t => t.date === d).map(t => html`<em class="${colour(t.subject)}" title="${t.subject}: ${t.title}">${stu ? t.subject : t.title}</em>`)}</div>`; })}</div>
  ${T.length ? html`<div class="list">${T.map(t => html`<div class="item"><div class="who"><span class="ava ${colour(t.subject)}">${t.date.slice(8).replace(/^0/, '')}</span><div><h3>${t.title}</h3><small>${t.subject}, ${KIND[t.kind]}, ${t.due ? 'last date' : 'posted'} ${day(t.date)}</small></div></div>${stu ? html`<button data-do="subj" data-v="${t.subject_id}">Open</button>` : html`<button data-do="marks" data-v="${t.id}">Enter marks</button>`}</div>`)}</div>` : html`<p class="soft">No tests this month.</p>`}</section>`;
}

/* ───────── pages ───────── */
const PAGES = {
  nowork: () => hero('yellow', 'pencil', 'No class assigned yet', 'The admin has to give you a class and subject. Then it appears here.'),

  /* mentor */
  async work(_, w) {
    const d = S.d = await api('staff_subject', { subject_id: w.subject_id }), sec = S.sec || 'list', c = colour(w.subject), fresh = d.students.filter(s => s.fresh).length; S.w = w;
    const head = html`${hero(c, w.subject, `Class ${w.class} ${w.subject}`, `${many(d.students.length, 'student')}${fresh ? `, ${fresh} joined in the last 3 days` : ''}`, html`<button class="main" data-do="testform">Add a Google Form</button><button data-do="message">Message students</button>`)}
      <div class="seg ${c}">${[['list', 'Tests'], ['messages', 'Messages'], ['cal', 'Calendar'], ['students', 'Students'], ['month', 'Monthly summary']].map(([k, n]) => html`<button aria-pressed="${k === sec}" data-do="sec" data-v="${k}">${n}</button>`)}</div>`;
    if (sec === 'students') return html`${head}${d.students.length ? html`<div class="cards">${d.students.map(s => html`<div class="item"><div class="who">${ava(s.name)}<div><h3>${s.name}</h3><small>Joined ${day(s.joined)}</small></div></div>${s.fresh ? html`<span class="pill g">New</span>` : ''}</div>`)}</div>` : html`<div class="empty">${pic('pencil')}<h3>No students yet</h3><p>When a student picks this subject, they appear here by themselves.</p></div>`}`;
    if (sec === 'messages') return html`${head}${d.messages.length ? html`<div class="v">${d.messages.map(m => note(m, w.subject, html`<button class="link bad" data-do="msgdel" data-v="${m.id}">Delete</button>`))}</div>` : html`<div class="empty">${pic('pencil')}<h3>No messages yet</h3><p>Press "Message students". Everyone enrolled in this subject sees it on their dashboard.</p></div>`}`;
    if (sec === 'cal') return html`${head}${calendar(d.tests.map(t => ({ ...t, subject: w.subject, date: t.due || t.posted, due: !!t.due })))}`;
    if (sec === 'month') {
      const r = S.sum = await api('staff_month', { subject_id: w.subject_id, month: S.month });
      return html`${head}<section><div class="row between"><div>${monthPick(S.month)}</div><button data-do="csv">${window.claude ? 'Copy table' : 'Download for Excel'}</button></div>
        <table class="stack"><thead><tr>${['Student', 'Quizzes', 'SRQs', 'Absent', 'Average'].map(x => html`<th>${x}</th>`)}</tr></thead><tbody>${r.rows.map(x => html`<tr><td data-l="Student"><div class="who">${ava(x.name)}<b>${x.name}</b></div></td><td data-l="Quizzes">${x.quiz} of ${r.quizzes}</td><td data-l="SRQs">${x.srq} of ${r.srqs}</td><td data-l="Absent">${x.absent ? html`<span class="pill r">${x.absent}</span>` : '0'}</td><td data-l="Average">${x.pct == null ? html`<span class="soft">No marks</span>` : html`<span class="pill c ${c}">${x.pct}%</span>`}</td></tr>`)}</tbody></table></section>`;
    }
    return html`${head}${d.tests.length ? html`<div class="cards">${d.tests.map(t => { const p = t.of ? Math.round(100 * t.marked / t.of) : 0; return html`<article class="card ${c}"><header><div><h3>${t.title}</h3><small>${KIND[t.kind]}, ${t.total} marks</small></div><div class="ring" style="--p:${p}" data-t="${p}%" role="img" aria-label="${t.marked} of ${t.of} students marked"></div></header>
      <div><p>${t.marked} of ${t.of} students marked</p><div class="row">${t.waiting ? html`<span class="pill g">${t.waiting} submitted</span>` : ''}${t.due ? html`<span class="pill">Due ${day(t.due)}</span>` : ''}${t.open ? '' : html`<span class="pill r">Closed</span>`}</div>
      <div class="row"><button class="main" data-do="marks" data-v="${t.id}">Enter marks</button><button data-do="testform" data-v="${t.id}">Edit</button><button data-do="open" data-v="${t.id}">${t.open ? 'Close' : 'Reopen'}</button>${t.marked ? '' : html`<button class="bad link" data-do="testdel" data-v="${t.id}">Delete</button>`}</div></div></article>`; })}</div>`
      : html`<div class="empty">${pic('pencil')}<h3>No tests yet</h3><p>Paste this week's quiz or SRQ link. Your students see it straight away.</p></div>`}`;
  },
  async marks(v) {
    const d = S.d = await api('staff_marks', { id: v.id }), c = colour(S.w.subject);
    return html`<div><button class="link" data-do="back">Back to tests</button></div>${hero(c, S.w.subject, d.title, `${KIND[d.kind]}, out of ${d.total}. Type the marks and press Enter. Everything saves by itself.`, html`<a class="btn" href="${d.link}" target="_blank" rel="noopener">Open the form</a>`)}
    ${d.rows.length ? html`<div class="list">${d.rows.map(r => html`<div class="item mk" id="s${r.id}"><div class="who">${ava(r.name)}<div><h3>${r.name}</h3>${r.said && !r.status ? html`<span class="pill g">Submitted</span>` : html`<small>${also(r)}</small>`}</div></div>
      <div class="row"><input type="text" inputmode="decimal" id="k${r.id}" data-ch="mk" data-v="${r.id}" value="${r.marks ?? ''}" placeholder="/ ${d.total}" aria-label="Marks for ${r.name}"><button class="pick" data-do="set" data-v="${r.id}" data-s="done" aria-pressed="${r.status === 'done'}">Done</button><button class="pick no" data-do="set" data-v="${r.id}" data-s="absent" aria-pressed="${r.status === 'absent'}">Absent</button></div></div>`)}</div>${foot()}` : html`<div class="empty">${pic('pencil')}<p>No students are in this subject yet.</p></div>`}`;
  },

  /* student */
  async todo() {
    const { subjects } = await api('student_home'), first = S.me.name.split(' ')[0], left = subjects.map(s => [s, s.tests.filter(isLeft).length]).sort((a, b) => b[1] - a[1]), n = left.reduce((a, x) => a + x[1], 0);
    const news = subjects.flatMap(s => s.messages.map(m => ({ ...m, sub: s.name }))).sort((a, b) => b.id - a.id).slice(0, 3);
    return html`${hero(n ? 'yellow' : 'mint', n ? 'pencil' : 'Biology', n ? `Hi ${first}, ${many(n, 'test')} left` : `All done, ${first}`, n ? 'Open a subject to see its tests.' : 'New quizzes and SRQs show up here when your mentor posts them.')}
    ${news.length > 0 && html`<section><h2>Messages from mentors</h2>${news.map(m => note(m, m.sub))}</section>`}
    <section><h2>My subjects</h2><div class="cards">${left.map(([s, k]) => html`<button class="tile ${colour(s.name)}" data-do="subj" data-v="${s.id}">${pic(s.name)}<span><b>${s.name}</b><small>${s.mentor ? `Mentor: ${s.mentor}` : 'Mentor not assigned yet'}</small></span><strong>${k ? `${many(k, 'test')} left` : 'All done'}</strong></button>`)}</div></section>`;
  },
  async subj(v) {
    const s = (await api('student_home')).subjects.find(x => x.id === v.id); if (!s) { S.view = null; return PAGES.todo(); }
    const todo = s.tests.filter(isLeft).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')), done = s.tests.filter(t => !isLeft(t)).reverse(), c = colour(s.name);
    return html`<div><button class="link" data-do="back">Back</button></div>${hero(c, s.name, s.name, `${todo.length ? `${many(todo.length, 'test')} left` : 'All done'}${s.mentor ? `. Mentor: ${s.mentor}` : ''}`)}
    ${todo.length > 0 && html`<section><div><h2>Tests to do</h2><p class="soft">Fill the Google Form, then come back and press "I submitted it".</p></div><div class="cards">${todo.map(t => html`<article class="card ${c}"><header><h3>${t.title}</h3><span class="pill">${KIND[t.kind]}</span></header><div><div class="row"><span class="pill">${t.total} marks</span>${t.due ? html`<span class="pill ${t.due < S.me.today ? 'r' : ''}">${t.due < S.me.today ? 'Was due' : 'Due'} ${day(t.due)}</span>` : ''}</div><div class="row"><a class="btn main" href="${t.link}" target="_blank" rel="noopener">Open form</a><button data-do="said" data-v="${t.id}" data-on="1">I submitted it</button></div></div></article>`)}</div></section>`}
    ${s.messages.length > 0 && html`<section><h2>Messages</h2>${s.messages.map(m => note(m, s.name))}</section>`}
    <section><h2>My marks</h2>${done.length ? html`<div class="panel ${c}"><div class="chart" style="margin:0">${done.map(t => col(t, !t.status && t.said ? 'Waiting for marks' : 'Closed', !t.status && t.said && t.open))}</div></div>` : html`<p class="soft">No marks yet.</p>`}</section>`;
  },
  report: async () => html`<div>${monthPick(S.month)}</div>${report(await api('student_report', { month: S.month }))}`,
  cal: async () => html`<h1>Calendar</h1>${calendar(await api('student_calendar', { month: S.month }))}`,
  async profile() {
    const { subjects } = await api('student_home');
    return html`<div><h1>My subjects</h1><p class="soft">Old marks stay safe if you remove a subject.</p></div><form data-go="profile"><fieldset>${picks(S.me.class, subjects.map(s => s.id))}</fieldset>
    <p class="err" role="alert"></p><div><button class="main">Save changes</button></div><small>To change your class or phone number, ask the admin.</small></form>`;
  },

  /* admin */
  async classes() {
    const o = S.o = await api('admin_overview'), cs = [...new Set(o.subjects.map(s => s.class))], c = S.cls ||= cs.includes(10) ? 10 : cs[0], L = o.subjects.filter(s => s.class === c), on = L.filter(s => s.active), off = L.filter(s => !s.active);
    return html`<div class="figs"><div class="yellow"><b>${o.students}</b>students</div><div class="violet"><b>${o.mentors}</b>mentors</div><div class="mint"><b>${o.week_new}</b>students joined this week</div><div class="coral"><b>${o.tests}</b>posted this week</div></div>
    <section><div class="row between"><h1>Class ${c}</h1><div class="seg yellow">${cs.map(x => html`<button aria-pressed="${x === c}" data-do="cls" data-v="${x}">Class ${x}</button>`)}</div></div>
    <div class="cards">${on.map(s => html`<article class="card ${colour(s.name)}"><header><div><h3>${s.name}</h3><small>${many(s.students, 'student')}</small></div>${pic(s.name)}</header><div><div class="who">${s.mentors.length ? html`${s.mentors.map(ava)}<b>${s.mentors.join(', ')}</b>` : html`<span class="pill r">No mentor yet</span>`}</div>
      <div class="wk"><span class="pill ${s.week_quiz ? 'g' : ''}">${s.week_quiz ? 'Quiz posted' : 'No quiz this week'}</span><span class="pill ${s.week_srq ? 'g' : ''}">${s.week_srq ? 'SRQ posted' : 'No SRQ this week'}</span></div><div class="row"><button class="link" data-do="subject" data-v="${s.id}">Switch off</button></div></div></article>`)}</div></section>
    <section><h2>More Federal Board subjects</h2><p class="soft">Tap one to open it for class ${c}.</p><div class="row">${off.map(s => html`<button data-do="subject" data-v="${s.id}" data-on="1">+ ${s.name}</button>`)}<button class="main" data-do="newsubject">Add another subject or class</button></div></section>`;
  },
  async staff() {
    const [L, o] = await Promise.all([api('admin_staff'), api('admin_overview')]); S.o = o;
    return html`<h1>Mentors</h1><section class="panel"><h2>Add a mentor</h2><form data-go="staffadd"><div class="two"><label>Full name<input id="s-name" name="name" required></label><label>Class and subject${pickSub()}</label><label>First password<input id="s-pass" name="password" minlength="8" autocomplete="new-password" required></label></div><p class="err" role="alert"></p><div><button class="main">Add mentor</button></div></form></section>
    <div class="list">${L.map(q => html`<div class="item"><div class="who">${ava(q.name)}<div><h3>${q.name}</h3><small>${also(q)}</small> ${q.role === 'admin' ? html`<span class="pill">Admin</span>` : ''} ${q.active ? '' : html`<span class="pill r">Switched off</span>`}<div class="row" style="gap:6px;margin-top:6px">${q.work.map(w => html`<span class="pill c ${colour(w.subject)}">Class ${w.class} ${w.subject}</span><button class="link" data-do="unassign" data-v="${w.id}" aria-label="Remove class ${w.class} ${w.subject}">Remove</button>`)}</div></div></div>
      <div class="row">${q.role === 'staff' ? html`<button data-do="assign" data-v="${q.id}">Give a class</button>` : ''}<button data-do="setpass" data-v="${q.id}" data-n="${q.name}">New password</button>${q.id === S.me.id ? '' : html`<button data-do="active" data-v="${q.id}" data-on="${q.active ? '' : 1}">${q.active ? 'Switch off' : 'Switch on'}</button>`}</div></div>`)}</div>`;
  },
  async students() {
    const f = S.f ||= { q: '', class: '', skip: 0 }, r = S.stu = await api('admin_students', f), cs = [...new Set(S.info.subjects.map(s => s.class))];
    return html`<div><h1>${many(r.total, 'student')}</h1><p class="soft">Open a report, send it on WhatsApp, then press Next student.</p></div><form class="panel" data-go="find"><div class="two" style="align-items:end"><label>Name<input id="q" name="q" value="${f.q}"></label><label>Class<select id="qc" name="class"><option value="">All classes</option>${cs.map(c => html`<option ${f.class == c ? 'selected' : ''}>${c}</option>`)}</select></label><button class="main">Show students</button></div></form>
    <div class="list">${r.rows.map(q => html`<div class="item"><div class="who">${ava(q.name)}<div><h3>${q.name}</h3><small>${also(q) ? also(q) + ', ' : ''}${phone(q.phone) || 'no phone number'}<br>${q.subjects || 'No subjects'}</small></div></div><div class="row"><span class="pill">Class ${q.class}</span>${q.active ? '' : html`<span class="pill r">Off</span>`}<button class="main" data-do="rep" data-v="${q.id}">Report</button><button data-do="editstu" data-v="${q.id}">Edit</button><button data-do="setpass" data-v="${q.id}" data-n="${q.name}">New password</button></div></div>`)}</div>
    <div class="row">${f.skip > 0 ? html`<button data-do="skip" data-v="-40">Previous</button>` : ''}${f.skip + 40 < r.total ? html`<button data-do="skip" data-v="40">Next</button>` : ''}</div>`;
  },
  rep: async v => { S.rep = await api('admin_report', { id: v.id, month: S.month }); const i = S.stu.rows.findIndex(x => x.id === v.id), more = S.f.skip + i + 1 < S.stu.total; return html`<div class="row between noprint"><button class="link" data-do="back">Back to students</button>${more ? html`<button data-do="next">Next student</button>` : ''}</div><div class="row between noprint"><div>${monthPick(S.month)}</div>${repButtons()}</div>${report(S.rep)}`; },
  async settings() {
    const s = await api('admin_settings');
    return html`<h1>Settings</h1><form class="panel" data-go="settings"><div class="two"><label>Institute name<input id="x-inst" name="institute" value="${s.institute}" required></label><label>Joining code<input id="x-code" name="signup_code" value="${s.signup_code}"><small>New students must type this to register. Leave it empty to let anyone register.</small></label></div><p class="err" role="alert"></p><div><button class="main">Save settings</button></div></form>`;
  }
};
const pickSub = () => html`<select name="subject_id" required><option value="">Choose</option>${S.o.subjects.filter(s => s.active).map(s => html`<option value="${s.id}">Class ${s.class} ${s.name}</option>`)}</select>`;

/* ───────── marking ───────── */
const foot = () => { const n = S.d.rows.filter(r => r.status).length, a = S.d.rows.length; return html`<div class="foot ${colour(S.w.subject)}" id="foot"><div style="flex:1 1 200px"><b>${n} of ${a} marked</b><div class="bar"><i style="width:${100 * n / a}%"></i></div></div>${n < a ? html`<button class="main bad" data-do="rest">Mark everyone else absent (${a - n})</button>` : html`<b>All students marked</b>`}</div>`; };
const saving = new Map(); // one save at a time per student, latest wins
async function setRow(id, status, marks) {
  const d = S.d, r = d.rows.find(x => x.id === id), old = { status: r.status, marks: r.marks };
  r.status = status; r.marks = status === 'done' ? marks : null;
  const paint = () => { if (S.d !== d) return; const el = document.getElementById('s' + id), k = document.getElementById('k' + id); el?.querySelectorAll('.pick').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === r.status)); if (k && document.activeElement !== k) k.value = r.marks ?? ''; const f = $('#foot'); if (f) f.outerHTML = esc(foot()); };
  paint();
  const job = (saving.get(id) || Promise.resolve()).then(() => api('staff_marks_save', { id: d.id, rows: [{ student: id, status, marks: r.marks }] }))
    .catch(e => { Object.assign(r, old); paint(); toast(e.message); });
  saving.set(id, job); await job;
}

/* ───────── the report ───────── */
const repButtons = () => html`<div class="row">${S.rep.student.phone ? html`<a class="btn wa" href="https://wa.me/${S.rep.student.phone}?text=${encodeURIComponent(whats(S.rep))}" target="_blank" rel="noopener">Send on WhatsApp</a>` : ''}<button data-do="whats">Copy text</button>${window.claude ? '' : html`<button data-do="print">Print or save PDF</button>`}</div>`;
const count = (s, k) => { const L = s.tests.filter(t => !k || t.kind === k), done = L.filter(t => t.status === 'done'), m = done.filter(t => t.marks != null); return { L, n: L.length, done: done.length, avg: m.length ? Math.round(100 * m.reduce((a, t) => a + +t.marks, 0) / m.reduce((a, t) => a + +t.total, 0)) : null }; };
const col = (t, none = 'Not marked yet', undo) => { const got = t.status === 'done'; return html`<div class="col"><div class="t ${got ? 'on' : t.status ? 'x' : 'n'}">${got && t.marks != null ? html`<i style="height:${Math.max(4, 100 * t.marks / t.total)}%"></i>` : ''}<b><span>${got ? (t.marks == null ? 'Done' : `${t.marks}/${t.total}`) : t.status ? 'Absent' : none}</span></b></div>${t.title}${undo ? html`<button class="link" data-do="said" data-v="${t.id}">Undo</button>` : ''}</div>`; };
const report = r => html`${hero('yellow', 'pencil', r.student.name, `Class ${r.student.class}, ${r.month_name} report`, html`<b>${r.institute}</b>`)}
  ${r.subjects.length ? r.subjects.map(s => { const a = count(s); return html`<section class="sub ${colour(s.name)}"><header>${pic(s.name)}<div><h2>${s.name}</h2>${s.mentor && html`<small>Mentor: ${s.mentor}</small>`}</div>${a.avg != null && html`<div class="ring" style="--p:${a.avg}" data-t="${a.avg}%" role="img" aria-label="Average ${a.avg}%"></div>`}</header>
    <div>${['quiz', 'srq'].map(k => { const c = count(s, k); return html`<div><h3>${k === 'quiz' ? 'Quizzes' : 'SRQs'}</h3><small>${c.n} assigned, ${c.done} attempted</small>${c.n ? html`<div class="chart">${c.L.map(t => col(t))}</div>` : ''}</div>`; })}</div></section>`; }) : html`<div class="empty">${pic('pencil')}<p>Nothing to report for this month.</p></div>`}`;
const whats = r => `*${r.institute}*\n${r.month_name} report\n*${r.student.name}*, Class ${r.student.class}\n` + r.subjects.map(s => `\n*${s.name}*\n` + ['quiz', 'srq'].map(k => { const c = count(s, k); return `${k === 'quiz' ? 'Quizzes' : 'SRQs'}: ${c.n} assigned, ${c.done} attempted\n` + c.L.map(t => `- ${t.title}: ${t.status === 'done' ? (t.marks == null ? 'attempted' : `${t.marks}/${t.total}`) : t.status === 'absent' ? 'absent' : 'not marked yet'}\n`).join(''); }).join('')).join('');

/* ───────── what buttons do ───────── */
const DO = {
  door: v => door(v),
  tab: v => { $('#toast').textContent = ''; S.tab = +v; S.view = null; S.sec = 'list'; return show(); },
  sec: v => { S.sec = v; return show(); }, back: async () => { await Promise.all(saving.values()); S.view = null; return show(); },
  logout: async () => { await api('my_logout').catch(() => {}); setToken(null); door(); },
  async password() { const v = await dialog(html`<form><h2>Change your password</h2><label>Current password<input type="password" name="old" autocomplete="current-password" required></label><label>New password<input type="password" name="new" minlength="8" autocomplete="new-password" required></label><div class="row"><button class="main">Change password</button><button type="button" data-no>Cancel</button></div></form>`); if (v) { await api('my_password', v); toast('Password changed.'); } },
  marks: v => { S.view = { page: 'marks', id: +v }; return show(); }, rep: v => { S.view = { page: 'rep', id: v }; return show(); },
  async testform(id) {
    const t = S.d.tests.find(x => x.id == id) || { kind: 'quiz', total: 20 };
    const v = await dialog(html`<form><h2>${id ? 'Edit test' : 'Add a Google Form'}</h2><div class="two"><label>Type<select name="kind"><option value="quiz">Quiz</option><option value="srq" ${t.kind === 'srq' ? 'selected' : ''}>SRQ</option></select></label><label>Total marks<input name="total" type="number" min="1" max="1000" step="any" value="${t.total}" required></label></div><label>Title<input name="title" value="${t.title}" placeholder="Chapter 3 quiz" maxlength="120" required></label><label>Google Form link<input name="link" type="url" value="${t.link}" placeholder="https://forms.gle/..." required><small>In Google Forms press Send, then copy the link</small></label><label>Last date (optional)<input name="due" type="date" value="${t.due}"></label><div class="row"><button class="main">${id ? 'Save changes' : 'Post to students'}</button><button type="button" data-no>Cancel</button></div></form>`);
    if (!v) return; await api('staff_test_save', { ...v, subject_id: S.w.subject_id, ...(id && { id: +id }) }); toast(id ? 'Saved.' : 'Posted. Enrolled students can see it now.'); return show(false);
  },
  async message() {
    const v = await dialog(html`<form><h2>Message students</h2><p>Everyone enrolled in Class ${S.w.class} ${S.w.subject} will see it.</p><label>Message<textarea name="body" rows="5" maxlength="1000" required></textarea></label><div class="row"><button class="main">Send message</button><button type="button" data-no>Cancel</button></div></form>`);
    if (v) { await api('staff_message', { ...v, subject_id: S.w.subject_id }); S.sec = 'messages'; toast('Sent. Students see it on their dashboard.'); return show(false); }
  },
  async msgdel(id) { if (await confirmBox('Delete this message?', 'Students will no longer see it. This cannot be undone.', 'Delete message', 1)) { await api('staff_message_delete', { id: +id }); return show(false); } },
  subj: v => { S.view = { page: 'subj', id: +v }; return show(); },
  mon: v => { const M = months(), i = M.findIndex(m => m.v === S.month) + +v; if (M[i]) { S.month = M[i].v; return show(false); } },
  async open(id) { const t = S.d.tests.find(x => x.id == id); await api('staff_test_open', { id: +id, open: !t.open }); return show(false); },
  async testdel(id) { if (await confirmBox('Delete this test?', 'Students will no longer see it. This cannot be undone.', 'Delete test', 1)) { await api('staff_test_delete', { id: +id }); return show(false); } },
  set(id, b) { const r = S.d.rows.find(x => x.id === id), k = document.getElementById('k' + id); if (b.dataset.s === 'done') { const n = readMark(k); if (n === false) return; return setRow(id, 'done', n); } if (k) k.value = ''; return r.status === b.dataset.s ? 0 : setRow(id, b.dataset.s, null); },
  async rest() {
    const left = S.d.rows.filter(r => !r.status).length;
    if (!await confirmBox(`Mark ${many(left, 'student')} absent?`, 'Everyone you have not marked becomes absent for this test. You can still change any student later.', 'Mark absent', 1)) return;
    await Promise.all(saving.values()); const r = await api('staff_marks_save', { id: S.d.id, rest_absent: true }); toast(`${many(r.absent, 'student')} marked absent.`); return show(false);
  },
  said: async (id, b) => { await api('student_said_done', { id: +id, done: !!b.dataset.on }); if (b.dataset.on) toast('Your mentor can see that you submitted.'); return show(false); },
  csv() { const r = S.sum; csv(`class-${S.w.class}-${S.w.subject.replace(/\W+/g, '-')}-${r.month}.csv`, [['Student', 'Signs in as', 'Quizzes done', 'Quizzes given', 'SRQs done', 'SRQs given', 'Absent', 'Average %'], ...r.rows.map(x => [x.name, x.username, x.quiz, r.quizzes, x.srq, r.srqs, x.absent, x.pct])]); },
  async next() { let i = S.stu.rows.findIndex(x => x.id === S.view.id) + 1; if (i >= S.stu.rows.length) { S.f.skip += 40; S.stu = await api('admin_students', S.f); i = 0; } S.view = { page: 'rep', id: S.stu.rows[i].id }; return show(); },
  print: () => print(), whats: () => copy(whats(S.rep), 'Report copied.'),
  cls: v => { S.cls = +v; return show(false); },
  async subject(id, b) { await api('admin_subject', { id: +id, active: !!b.dataset.on }); S.info = await api('pub_info'); return show(false); },
  async newsubject() { const v = await dialog(html`<form><h2>Add a subject</h2><p>Write a new class number, such as 8, to open that class.</p><div class="two"><label>Class<input name="class" type="number" min="1" max="14" value="${S.cls}" required></label><label>Subject<input name="name" maxlength="60" required></label></div><div class="row"><button class="main">Add subject</button><button type="button" data-no>Cancel</button></div></form>`); if (v) { await api('admin_subject', v); S.cls = +v.class; S.info = await api('pub_info'); return show(false); } },
  async assign(id) { const v = await dialog(html`<form><h2>Give a class</h2><label>Class and subject${pickSub()}</label><div class="row"><button class="main">Assign</button><button type="button" data-no>Cancel</button></div></form>`); if (v) { await api('admin_assign', { ...v, person_id: id }); return show(false); } },
  async unassign(id) { if (await confirmBox('Remove this class?', 'They can no longer open it. Tests and marks stay saved.', 'Remove', 1)) { await api('admin_unassign', { id: +id }); return show(false); } },
  async setpass(id, b) { const v = await dialog(html`<form><h2>New password for ${b.dataset.n}</h2><label>Password<input name="password" minlength="8" autocomplete="off" required><small>Tell them this password. They are signed out everywhere else.</small></label><div class="row"><button class="main">Set password</button><button type="button" data-no>Cancel</button></div></form>`); if (v) { await api('admin_person', { id, ...v }); toast('New password set.'); } },
  async active(id, b) { await api('admin_person', { id, active: !!b.dataset.on }); return show(false); },
  async editstu(id) {
    const q = S.stu.rows.find(x => x.id === id), cs = [...new Set(S.info.subjects.map(s => s.class))];
    const v = await dialog(html`<form><h2>Edit student</h2><label>Full name<input name="name" value="${q.name}" required></label><label>Phone number<input name="phone" type="tel" value="${phone(q.phone)}"><small>Monthly reports are sent here on WhatsApp</small></label><div class="two"><label>Class<select name="class">${cs.map(c => html`<option ${c === q.class ? 'selected' : ''}>${c}</option>`)}</select><small>Matching subjects move with them</small></label><label>Account<select name="active"><option value="true">On</option><option value="false" ${q.active ? '' : 'selected'}>Switched off</option></select></label></div><div class="row"><button class="main">Save student</button><button type="button" data-no>Cancel</button></div></form>`);
    if (v) { await api('admin_person', { id, ...v }); return show(false); }
  },
  skip: v => { S.f.skip += +v; return show(); }
};
async function sign(v) { const r = await api('pub_login', v); if (r.error) throw new Error(r.error); setToken(r.token); await home(); }
const GO = {
  first: async v => { await addAdmin(v); S.first = false; S.info = await api('pub_info'); await sign(v); },
  login: sign,
  choose: async v => { await api('my_password', v); await home(); toast('Password saved.'); },
  register: async v => { const r = await api('pub_register', v); setToken(r.token); await home(); if (/ \d+$/.test(r.signin)) await tellName(r.signin); toast('Account created. Your mentors can see you now.'); },
  profile: async v => { await api('student_profile', v); S.me = await api('my_home'); toast('Saved.'); await show(false); },
  staffadd: async v => { const r = await api('admin_staff_add', v); if (/ \d+$/.test(r.signin)) await tellName(r.signin); toast(`${v.name} can sign in now.`); await show(false); },
  find: async v => { S.f = { ...v, skip: 0 }; await show(false); },
  settings: async v => { await api('admin_settings', v); S.me.institute = v.institute; S.info = await api('pub_info'); toast('Settings saved.'); await show(false); },
};
function readMark(k) { const t = k.value.trim(); if (!t) return null; const n = +t; if (!(n >= 0 && n <= +S.d.total)) { toast(`Marks must be between 0 and ${S.d.total}.`); k.focus(); k.select(); return false; } return n; }

const run = async (el, f) => { if (el?.dataset?.busy) return; if (el) el.dataset.busy = 1; try { await f(); } catch (e) { if (/sign in again/.test(e.message)) { setToken(null); door(); } const x = el?.closest?.('form')?.querySelector('.err'); x ? x.textContent = e.message : toast(e.message); } finally { if (el) delete el.dataset.busy; } };
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) run(b, () => DO[b.dataset.do](b.dataset.v, b)); });
app.addEventListener('submit', e => { e.preventDefault(); const f = e.target, x = f.querySelector('.err'); if (x) x.textContent = ''; run(f, () => GO[f.dataset.go](values(f))); });
app.addEventListener('change', e => { const c = e.target.dataset.ch, v = e.target.value;
  if (c === 'month') { S.month = v; run(null, () => show(false)); }
  if (c === 'regclass') $('#picks').innerHTML = esc(v ? picks(v) : html`<small>Choose your class to see its subjects.</small>`);
  if (c === 'mk') { const n = readMark(e.target), id = e.target.dataset.v, r = S.d.rows.find(x => x.id === id); if (n === false || (n === null && r.status !== 'done')) return; setRow(id, 'done', n); } });
app.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.ch === 'mk') { e.preventDefault(); const all = [...document.querySelectorAll('[data-ch=mk]')]; (all[all.indexOf(e.target) + 1] || e.target).focus(); if (document.activeElement === e.target) e.target.blur(); } });

try {
  await start(t => { const w = $('#wait'); if (w) w.textContent = t; });
  S.info = await api('pub_info'); S.first = await needsAdmin();
  signedIn() ? await home().catch(() => { setToken(null); door(); }) : door();
} catch (e) { console.error(e); $('#wait').textContent = e.message; }
