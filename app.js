{
const SB_URL = 'https://pmmfgycssyrlgqkfyqns.supabase.co';
const SB_KEY = 'sb_publishable_zDFO8xuXOSGUo7aJd7KOBw_Rfj-xMdA';
const VAPID = 'BHKJ3-mkA3W3Mf3Ep4uZ15QKc0E0Le4D56PEiN37OVWjR1QC-eRW_aW7iljMtgzu4DcpisZWXxcPoADbuwAhgsA';
const TZ = 'Africa/Cairo';
const COLS = ['projects', 'tasks', 'courses', 'hifz', 'hifzlog', 'prayed', 'events', 'docs', 'spend', 'goals', 'moneyset', 'wallets', 'income', 'subs', 'khatm', 'routine', 'briefs', 'uni', 'study', 'wish', 'tasbeeh', 'iman', 'taharah', 'certs', 'istikhara', 'finds', 'dayplan'];
const VIEWS = { today: ['Today', '--today'], prayer: ['Prayer', '--pray'], hifz: ['Hifz', '--hifz'], projects: ['Projects', '--proj'], learn: ['Learning', '--learn'], office: ["Fishoo's office", '--fish'], files: ['My files', '--files'], certs: ['Certificates', '--cert'], money: ['Money', '--money'], quran: ['Quran', '--quran'], adhkar: ['Adhkar', '--pray'], uni: ['University', '--uni'], tasbeeh: ['Tasbeeh', '--quran'], iman: ['Iman & du\'a', '--pray'], taharah: ['Taharah', '--learn'] };

const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const cairo = (d = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}`, y: +p.year, m: +p.month, d: +p.day };
};
const today = () => cairo().date;
const parse = s => { const [a, b, c] = String(s).split('-').map(Number); return new Date(a, b - 1, c); };
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const daysTo = s => Math.round((parse(s) - parse(today())) / 864e5);
const fmt = s => s ? parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
const hm12 = d => d.toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ================= data: local copy + cloud sync ================= */
let S = {}; COLS.forEach(c => S[c] = {});
let pending = [];
try {
  const c = JSON.parse(localStorage.getItem('life-cache') || 'null'); if (c) COLS.forEach(k => S[k] = c[k] || {});
  pending = JSON.parse(localStorage.getItem('life-pending') || '[]');
} catch (e) { }
const save = () => { try { localStorage.setItem('life-cache', JSON.stringify(S)); localStorage.setItem('life-pending', JSON.stringify(pending)); } catch (e) { } };

let sb = null, user = null;
try { sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true } }); } catch (e) { }

const syncLbl = t => $('sync').textContent = t;
function put(col, id, data) { S[col][id] = data; queue({ col, id, data, deleted: false }); }
function del(col, id) { delete S[col][id]; queue({ col, id, data: {}, deleted: true }); }
function queue(op) {
  pending = pending.filter(p => !(p.col === op.col && p.id === op.id)); pending.push(op);
  save(); render(); flush();
}
let flushing = false;
async function flush() {
  if (!sb || !user || flushing || !pending.length) { status(); return; }
  if (!navigator.onLine) { status(); return; }
  flushing = true;
  try {
    const batch = pending.slice();
    const rows = batch.map(p => ({ col: p.col, id: p.id, data: p.data, deleted: p.deleted, updated_at: new Date().toISOString() }));
    const { error } = await sb.from('items').upsert(rows, { onConflict: 'user_id,col,id' });
    if (!error) { pending = pending.filter(p => !batch.includes(p)); save(); }
  } catch (e) { }
  flushing = false; status();
}
async function pull() {
  if (!sb || !user || !navigator.onLine) { status(); return; }
  try {
    const { data, error } = await sb.from('items').select('col,id,data,deleted');
    if (error) throw error;
    const n = {}; COLS.forEach(c => n[c] = {});
    for (const r of data) if (!r.deleted && n[r.col]) n[r.col][r.id] = r.data;
    for (const p of pending) { if (!n[p.col]) continue; if (p.deleted) delete n[p.col][p.id]; else n[p.col][p.id] = p.data; }
    S = n; save(); render(); try { khTidy(); planTidy(); applyRefills(); applySubs(); if (!S.uni.settings) put('uni', 'settings', { holidays: [{ name: 'Winter holiday', from: '2026-12-18', to: '2027-01-17' }] }); } catch (e) { }
  } catch (e) { }
  status();
}
function status() {
  if (!user) return syncLbl(localStorage.getItem('life-offline') ? 'Offline mode' : 'Not signed in');
  if (!navigator.onLine) return syncLbl('Offline · saved on phone');
  syncLbl(pending.length ? 'Syncing…' : 'Synced ✓');
}

/* ================= auth ================= */
async function initAuth() {
  if (!sb) { status(); return; }
  const { data } = await sb.auth.getSession();
  user = data.session?.user || null;
  sb.auth.onAuthStateChange((_e, s) => { user = s?.user || null; $('acct').textContent = user ? 'Signed in as ' + user.email : 'Not signed in'; if (user) { $('auth').classList.add('hide'); flush().then(pull); } status(); });
  $('acct').textContent = user ? 'Signed in as ' + user.email : 'Not signed in';
  if (!user && !localStorage.getItem('life-offline')) $('auth').classList.remove('hide');
  if (user) { await flush(); await pull(); }
  status();
}
$('auth-form').addEventListener('submit', async e => {
  e.preventDefault(); $('a-msg').textContent = 'Signing in…';
  const { error } = await sb.auth.signInWithPassword({ email: $('a-email').value.trim(), password: $('a-pass').value });
  $('a-msg').textContent = error ? (error.message.includes('confirm') ? 'Open the confirmation email first, then sign in.' : 'Wrong email or password.') : '';
});
$('a-new').onclick = async () => {
  const email = $('a-email').value.trim(), password = $('a-pass').value;
  if (!email || password.length < 8) { $('a-msg').textContent = 'Enter your email and a password of 8+ characters first.'; return; }
  $('a-msg').textContent = 'Creating…';
  const { data, error } = await sb.auth.signUp({ email, password });
  $('a-msg').textContent = error ? error.message : data.session ? '' : 'Account created. Open the confirmation email we sent, then come back and tap Sign in.';
};
$('a-skip').onclick = () => { localStorage.setItem('life-offline', '1'); $('auth').classList.add('hide'); status(); };
$('logout').onclick = async () => { if (sb) await sb.auth.signOut(); localStorage.removeItem('life-offline'); $('auth').classList.remove('hide'); };

/* ================= prayer times (Cairo) ================= */
const NAMES = [['fajr', 'Fajr', 'الفجر'], ['sunrise', 'Sunrise', 'الشروق'], ['dhuhr', 'Dhuhr', 'الظهر'], ['asr', 'Asr', 'العصر'], ['maghrib', 'Maghrib', 'المغرب'], ['isha', 'Isha', 'العشاء']];
function times(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const p = adhan.CalculationMethod.Egyptian(); p.madhab = adhan.Madhab.Shafi;
  const pt = new adhan.PrayerTimes(new adhan.Coordinates(30.0444, 31.2357), new Date(y, m - 1, d, 12), p);
  return NAMES.map(([k, en, ar]) => ({ k, en, ar, t: pt[k] }));
}
function nextPrayer() {
  const now = new Date(), list = times(today()).filter(x => x.k !== 'sunrise');
  let n = list.find(x => x.t > now);
  if (!n) { const t = times(addDays(today(), 1)).find(x => x.k === 'fajr'); n = t; }
  return n;
}
const left = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h}h ${pad(m)}m` : `${m}m ${pad(s % 60)}s`; };

const SUNNAH = { Fajr: [['Fajr_b', '2 before']], Dhuhr: [['Dhuhr_b', '4 before'], ['Dhuhr_a', '2 after']], Maghrib: [['Maghrib_a', '2 after']], Isha: [['Isha_a', '2 after'], ['Witr', 'Witr']] };
const sunChips = (en, done) => (SUNNAH[en] || []).map(([k, lbl]) => `<label class="sun ${done[k] ? 'on' : ''}"><input type="checkbox" data-pr="${k}" ${done[k] ? 'checked' : ''}>${lbl}</label>`).join('');
function renderPrayer() {
  const n = nextPrayer(), now = new Date(), td = today(), list = times(td), done = S.prayed[td] || {};
  $('np-name').textContent = 'Next: ' + n.en + ' ' + hm12(n.t);
  $('np-left').textContent = 'in ' + left(n.t - now);
  $('sp-name').textContent = 'Next · ' + n.en; $('sp-left').textContent = left(n.t - now); $('sp-time').textContent = hm12(n.t) + ' · ' + n.ar;
  $('pr-ar').textContent = n.ar; $('pr-en').textContent = n.en + ' · ' + hm12(n.t); $('pr-cnt').textContent = left(n.t - now);
  try { $('pr-hijri').textContent = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }).format(now); } catch (e) { }
  $('pr-list').innerHTML = list.map(x => `<div class="p ${x.k === n.k && x.t > now ? 'next' : ''}">${x.k === 'sunrise' ? '<span style="width:26px"></span>' : `<input type="checkbox" data-pr="${x.en}" ${done[x.en] ? 'checked' : ''} aria-label="Prayed ${x.en}">`}<b>${x.en}<span class="suns">${x.k === 'sunrise' ? `<label class="sun ${done.Duha ? 'on' : ''}"><input type="checkbox" data-pr="Duha" ${done.Duha ? 'checked' : ''}>Duha</label>` : sunChips(x.en, done)}</span></b><span class="ar">${x.ar}</span><time>${hm12(x.t)}</time></div>`).join('') + `<div class="mute" style="padding:10px 6px 0">Sunnah today: ${['Fajr_b', 'Dhuhr_b', 'Dhuhr_a', 'Maghrib_a', 'Isha_a', 'Witr'].filter(k => done[k]).length}/6 · the 12 rak'ahs of the rawatib + Witr</div>`;
  $('pray-mini').innerHTML = list.filter(x => x.k !== 'sunrise').map(x => `<label class="${x.k === n.k && x.t > now ? 'next' : ''}"><input type="checkbox" data-pr="${x.en}" ${done[x.en] ? 'checked' : ''}>${x.en}<span>${hm12(x.t).replace(/ [AP]M/, '')}</span>${(SUNNAH[x.en] || []).length ? `<em class="sdots">${(SUNNAH[x.en] || []).map(([k]) => `<i class="${done[k] ? 'on' : ''}"></i>`).join('')}</em>` : ''}</label>`).join('');
}

/* ================= adhan audio (stored on this phone) ================= */
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('life', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const idbPut = async (k, v) => { const d = await idb(); return new Promise(r => { const t = d.transaction('files', 'readwrite'); t.objectStore('files').put(v, k); t.oncomplete = r; }); };
const idbGet = async k => { const d = await idb(); return new Promise(r => { const q = d.transaction('files').objectStore('files').get(k); q.onsuccess = () => r(q.result); q.onerror = () => r(null); }); };
const audio = $('adhan-audio');
async function loadAdhan() {
  const v = localStorage.getItem('life-voice') || 'ghalwash';
  $('adhan-voice').value = v; $('adhan-name').textContent = '';
  if (v === 'custom') {
    try { const f = await idbGet('adhan'); if (f) { audio.src = URL.createObjectURL(f.blob); $('adhan-name').textContent = 'Your file: ' + f.name; } else { audio.removeAttribute('src'); $('adhan-name').textContent = 'Choose an audio file.'; } } catch (e) { }
  } else audio.src = 'adhan/' + v + '.mp3';
  $('adhan-auto').checked = localStorage.getItem('life-autoadhan') !== '0';
}
$('adhan-voice').onchange = e => { localStorage.setItem('life-voice', e.target.value); if (e.target.value === 'custom') $('adhan-file').click(); audio.pause(); $('adhan-play').textContent = '▶ Play'; loadAdhan(); };
$('adhan-file').onchange = async e => { const f = e.target.files[0]; if (!f) return; await idbPut('adhan', { name: f.name, blob: f }); loadAdhan(); };
$('adhan-play').onclick = () => { if (!audio.getAttribute('src')) return; if (audio.paused) { audio.currentTime = 0; audio.play().catch(() => { }); $('adhan-play').textContent = '■ Stop'; } else { audio.pause(); $('adhan-play').textContent = '▶ Play'; } };
audio.onended = () => $('adhan-play').textContent = '▶ Play';
$('adhan-auto').onchange = e => localStorage.setItem('life-autoadhan', e.target.checked ? '1' : '0');
let unlocked = false;
document.addEventListener('pointerdown', () => { if (unlocked || !audio.getAttribute('src')) return; unlocked = true; audio.muted = true; audio.play().then(() => { audio.pause(); audio.currentTime = 0; audio.muted = false; }).catch(() => { audio.muted = false; }); }, { once: false });
function autoAdhan() {
  if (!$('adhan-auto').checked || !audio.getAttribute('src')) return;
  const now = cairo(), td = now.date;
  for (const x of times(td)) {
    if (x.k === 'sunrise') continue;
    const key = 'life-played-' + td + '-' + x.k;
    if (cairo(x.t).hm === now.hm && !localStorage.getItem(key)) { localStorage.setItem(key, '1'); audio.currentTime = 0; audio.play().then(() => $('adhan-play').textContent = '■ Stop').catch(() => { }); }
  }
}

/* ================= notifications ================= */
const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); };
const standalone = () => window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
$('notif-on').onclick = async () => {
  const msg = t => $('notif-msg').textContent = t;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !standalone()) return msg('First install the app: in Safari tap Share → Add to Home Screen, then open it from the Home Screen and tap this again.');
  if (!('Notification' in window)) return msg('This browser does not support notifications. Use Chrome or Edge on the laptop.');
  if (!user) return msg('Sign in first so the server knows where to send alerts.');
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return msg('This iPhone needs iOS 16.4 or later for notifications.');
  const p = await Notification.requestPermission();
  if (p !== 'granted') return msg(ios ? 'Notifications are blocked. Turn them on in iPhone Settings → Notifications → Life.' : 'Notifications are blocked. Click the icon left of the address bar → Site settings → Notifications → Allow, then tap Turn on again.');
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID) });
    const j = sub.toJSON();
    const { error } = await sb.from('push_subs').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: 'endpoint' });
    msg(error ? 'Could not save: ' + error.message : 'Notifications are on for this device ✓ Turn them on once on each device (iPhone and laptop).');
  } catch (e) { msg('Could not turn on notifications: ' + e.message); }
};
$('notif-test').onclick = async () => {
  if (!user) { $('notif-msg').textContent = 'Sign in first.'; return; }
  const { data } = await sb.auth.getSession();
  try {
    const r = await fetch(SB_URL + '/functions/v1/notify', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ action: 'test' }) });
    const j = await r.json(); $('notif-msg').textContent = j.sent ? 'Test sent ✓ (lock your phone to see it)' : 'No device registered yet. Tap "Turn on notifications" first.';
  } catch (e) { $('notif-msg').textContent = 'You are offline.'; }
};

/* ================= render ================= */
const projList = () => Object.entries(S.projects).map(([id, p]) => ({ id, ...p })).sort((a, b) => (a.deadline || '9').localeCompare(b.deadline || '9'));
function renderHeader() { $('date-lbl').textContent = new Date().toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }); }
function renderCountdowns() {
  const ps = projList().filter(p => p.deadline && daysTo(p.deadline) >= 0);
  $('countdowns').innerHTML = ps.map(p => `<div class="c" style="--col:${esc(p.color)}"><div class="n">${daysTo(p.deadline)}<small> days</small></div><div class="t">${esc(p.name)}</div><div class="m">${esc(p.milestone || 'Deadline')} · ${fmt(p.deadline)}</div><div class="bar"><b style="width:${+p.progress || 0}%"></b></div></div>`).join('') || '<div class="panel mute">Add a project with a deadline to see countdowns here.</div>';
}
function taskRow([id, t]) {
  const m = taskMeta(t), od = t.date < today() && !t.done;
  return `<div class="task tcol ${t.done ? 'done' : ''}" style="--c:${esc(m.col)}"><input type="checkbox" data-tk="${esc(id)}" ${t.done ? 'checked' : ''} aria-label="Done: ${esc(t.title)}"><div class="tt"><b dir="auto">${esc(t.title)}</b><small><span class="tc-l" dir="auto">${esc(m.lab)}</span> ${t.time ? esc(t12(t.time)) + ' · ' : ''}${od ? '<span class="over">overdue ' + fmt(t.date) + '</span>' : t.date !== today() ? fmt(t.date) : 'today'}${m.link ? ` · <a href="${esc(m.link)}" target="_blank" rel="noopener">Open ↗</a>` : ''}</small></div><button class="ghost" data-tx="${esc(id)}" aria-label="Delete">✕</button></div>`;
}
function renderTasks() {
  const T = Object.entries(S.tasks), td = today();
  const now = T.filter(([, t]) => t.date === td || (t.date < td && !t.done)).sort((a, b) => (a[1].done - b[1].done) || String(a[1].time || '99').localeCompare(String(b[1].time || '99')));
  $('t-list').innerHTML = now.map(taskRow).join('') || '<p class="mute">Nothing due today.</p>';
  $('t-count').textContent = now.filter(([, t]) => t.done).length + ' / ' + now.length + ' done';
  const sel = $('t-proj'), v = sel.value;
  sel.innerHTML = '<option value="">No project</option>' + projList().map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join(''); sel.value = v;
  if (!$('t-date').value) $('t-date').value = td;
}
const hz = () => S.hifz.settings || { pagesDone: 0, newLines: 5, revPages: 5, current: '', newTime: '', revTime: '' };
function streak() { let n = 0, d = today(); const l = S.hifzlog[d]; if (!(l && (l.new || l.rev))) d = addDays(d, -1); while (true) { const x = S.hifzlog[d]; if (x && (x.new || x.rev)) { n++; d = addDays(d, -1); } else break; } return n; }
/* ================= Fishoo's research: AI updates + course picks ================= */
let briefTab = 'all';
const BSEC = [['projects', '🛠️', 'Build with AI', '#0891b2'], ['ai', '🤖', 'AI', '#7c5cff'], ['temsah', '🏭', 'El Temsah', '#f97316'], ['papers', '📄', 'Papers', '#2563eb'], ['videos', '▶️', 'Videos', '#e11d48'], ['courses', '🎓', 'Courses', '#059669']];
function renderBrief() {
  const el = $('brief'); if (!el) return;
  const ids = Object.keys(S.briefs || {}).sort(), b = ids.length ? S.briefs[ids[ids.length - 1]] : null; curBrief = b;
  const head = `<div class="sec"><h2>🔎 Fishoo's research</h2><button class="ghost" id="brief-run">Research now</button></div>`;
  if (!b) { el.innerHTML = head + '<p class="mute">Every morning at 9:05 Young Fishoo reads the newest AI news, papers and videos, picks courses and thinks of ideas for El Temsah. Tap “Research now” for the first one.</p>'; return; }
  const day = b.date === today() ? 'Today' : new Date(b.date + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const item = (sec, x, i) => {
    if (sec === 'projects') { const q = encodeURIComponent(x.prompt || ''); return `<b>${esc(x.title)}</b><span>${esc(x.what)}</span>${(x.steps || []).length ? `<span class="mute" style="font-size:13px">${x.steps.map((t, k) => (k + 1) + '. ' + esc(t)).join(' · ')}</span>` : ''}<em>${esc([x.for, x.time].filter(Boolean).join(' · '))}</em>${x.prompt ? `<div class="bprompt"><button type="button" data-cprompt="${i}">📋 Copy Claude prompt</button><a href="https://claude.ai/new?q=${q}" target="_blank" rel="noopener">Start in Claude ↗</a></div>` : ''}`; }
    if (sec === 'ai') return `<b>${esc(x.title)}</b><span>${esc(x.why)}</span>${x.action ? `<em>Try: ${esc(x.action)}</em>` : ''}`;
    if (sec === 'temsah') return `<b>${esc(x.title)}</b><span>${esc(x.what)}</span>${x.how ? `<span class="mute" style="font-size:13px">How: ${esc(x.how)}</span>` : ''}<em>${esc([x.effort && x.effort + ' effort', x.payoff].filter(Boolean).join(' · '))}</em>`;
    if (sec === 'papers') return `<b>${esc(x.title)}</b><span>${esc(x.why)}</span><em>${esc([x.where, x.year, x.cites ? x.cites + ' citations' : ''].filter(Boolean).join(' · '))} · free to read</em>`;
    if (sec === 'videos') return `<b>${esc(x.title)}</b><span>${esc(x.why)}</span><em>${esc(x.channel)}${x.date ? ' · ' + esc(fmt(x.date)) : ''}</em>`;
    return `<b>${esc(x.name)}</b><span>${esc(x.why || 'Fits your projects and your Coursera Plus.')}</span><em>${esc([x.provider, x.level, x.cost].filter(Boolean).join(' · '))}</em>`;
  };
  const secs = BSEC.filter(([k]) => (b[k] || []).length);
  if (briefTab !== 'all' && !secs.some(([k]) => k === briefTab)) briefTab = 'all';
  const tabs = `<div class="btabs"><button type="button" data-btab="all" class="${briefTab === 'all' ? 'on' : ''}" style="--bc:#334155">✨ All</button>${secs.map(([k, ic, nm, c]) => `<button type="button" data-btab="${k}" class="${briefTab === k ? 'on' : ''}" style="--bc:${c}">${ic} ${nm} <i>${b[k].length}</i></button>`).join('')}</div>`;
  const body = secs.filter(([k]) => briefTab === 'all' || briefTab === k).map(([k, ic, nm, c]) => `<section class="bsec" style="--bc:${c}"><h3 class="bh">${ic} ${nm === 'Build with AI' ? 'Build with AI · start it in Claude' : nm === 'AI' ? 'AI you can use' : nm === 'El Temsah' ? 'Ideas for El Temsah' : nm === 'Papers' ? 'Papers to read' : nm === 'Videos' ? 'Videos to watch' : 'Courses for you'}</h3>${b[k].map((x, i) => `<div class="bitem" data-bi="${k}:${i}" role="button" tabindex="0">${item(k, x, i)}<span class="tap">Tap: explain · plan · quiz</span></div>`).join('')}</section>`).join('');
  el.innerHTML = head + `<p class="mute" style="margin:2px 0 10px">${esc(day)} · ${esc(b.summary)}</p>${tabs}${body}
    ${b.tryThis && (briefTab === 'all' || briefTab === 'ai') ? `<div class="btry"><b>🧪 Try this week</b><span>${esc(b.tryThis)}</span></div>` : ''}
    <div class="mute" style="font-size:11px;margin-top:8px">News from Hacker News · papers from OpenAlex · videos from YouTube · course pages checked live · El Temsah ideas are Fishoo's own suggestions</div>`;
}
document.addEventListener('click', e => { const t = e.target.closest('[data-btab]'); if (t) { briefTab = t.dataset.btab; renderBrief(); } });
document.addEventListener('click', async e => {
  if (e.target.closest('.bprompt a')) { e.stopPropagation(); return; }
  const c = e.target.closest('[data-cprompt]'); if (!c) return; e.stopPropagation();
  const x = ((curBrief || {}).projects || [])[+c.dataset.cprompt]; if (!x) return;
  try { await navigator.clipboard.writeText(x.prompt); c.textContent = '✓ Copied, paste it in Claude'; } catch (err) { prompt('Copy this prompt:', x.prompt); }
}, true);
document.addEventListener('click', async e => {
  if (!e.target.closest('#brief-run')) return;
  const btn = e.target.closest('#brief-run'); if (!user) return; btn.disabled = true; btn.textContent = 'Researching…';
  dispatchEvent(new CustomEvent('fishoo', { detail: 'think' }));
  try { const { data } = await sb.auth.getSession(); const r = await fetch(SB_URL + '/functions/v1/research', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + data.session.access_token }, body: '{}' }); const j = await r.json(); if (j.error) throw new Error(j.error); await pull(); dispatchEvent(new CustomEvent('fishoo', { detail: 'happy' })); }
  catch (err) { btn.textContent = 'Try again later'; dispatchEvent(new CustomEvent('fishoo', { detail: 'idle' })); return; }
  btn.disabled = false; btn.textContent = 'Research now';
});
/* ================= morning routine: wake time + must-do list ================= */
const RT_SUGGEST = [['Wake up · du‘a of waking', 2], ['Wudu, brush teeth & miswak', 8], ['Fajr sunnah + Fajr', 12], ['أذكار الصباح', 10], ['ورد القرآن اليومي', 15], ['Drink 2 glasses of water', 2], ['Make the bed', 3], ['Shower & get dressed', 15], ['Breakfast', 15], ['Plan the day with Fishoo', 5]];
const rtSet = () => (S.routine || {}).settings || null;
function wakeTime(dateStr) {
  const st = rtSet(); if (!st) return null;
  if (st.mode === 'fajr') { const f = times(dateStr).find(x => x.k === 'fajr').t; return new Date(f.getTime() - (+st.before || 20) * 60000); }
  const [y, m, d] = dateStr.split('-').map(Number), [h, mi] = String(st.wake || '05:00').split(':').map(Number); return new Date(y, m - 1, d, h, mi);
}
const hm = d => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
function rtDay() { return (S.routine || {})[today()] || {}; }
function rtPut(day) { put('routine', today(), day); }
function renderRoutine() {
  const el = $('rt-card'), st = rtSet();
  if (!st || !(st.items || []).length) {
    el.innerHTML = `<div class="sec"><h2>Morning routine · must do</h2></div><p class="mute" style="margin:4px 0 10px">Set the time you must wake up and the things you do every morning. I'll wake you, then remind you until the list is done.</p><div class="row" style="gap:8px;flex-wrap:wrap"><button class="pri" data-rt="suggest">Use a suggested routine</button><button data-rt="fishoo">🤖 Plan it with Fishoo</button></div>`;
    return;
  }
  let showD = today(), label = '';
  const totalMin = st.items.reduce((a, i) => a + (+i.min || 5), 0);
  if (st.start && today() < st.start) { showD = st.start; label = st.start === addDays(today(), 1) ? 'Starts tomorrow' : 'Starts ' + st.start; }
  else { const w0 = wakeTime(today()), d0 = rtDay(); if (Date.now() > w0.getTime() + (totalMin + 60) * 60000 && !d0.awake) { showD = addDays(today(), 1); label = 'Tomorrow'; } }
  const future = showD !== today();
  const w = wakeTime(showD), day = future ? {} : rtDay(), items = st.items, doneN = items.filter(i => (day.done || {})[i.id]).length;
  let t = w.getTime(); const rows = items.map((i, k) => { const at = new Date(t); t += (+i.min || 5) * 60000; const ok = (day.done || {})[i.id]; return `<label class="rt-i${ok ? ' ok' : ''}"><input type="checkbox" data-rti="${i.id}" ${ok ? 'checked' : ''} ${future ? 'disabled' : ''}><span class="rt-t">${hm(at)}</span><span class="rt-n">${esc(i.t)}</span><span class="mute">${i.min}m</span></label>`; }).join('');
  const bed = new Date(w.getTime() - ((+st.sleep || 7) * 60 + 30) * 60000);
  el.innerHTML = `<div class="sec"><h2>Morning routine · must do</h2><span class="mute">${label ? `<b class="rt-lbl">${label}</b>` : `${doneN}/${items.length}`}</span></div>
    <div class="rt-wake"><div><b>⏰ ${hm(w)}</b><span class="mute"> wake up${st.mode === 'fajr' ? ` · ${st.before || 20} min before Fajr` : ''}</span><div class="mute" style="font-size:12px">Bed by ${hm(bed)} for ${st.sleep || 7} h sleep · ends ~${hm(new Date(t))}</div></div>
    ${future ? '' : `<button class="${day.awake ? 'on' : 'pri'}" data-rt="awake">${day.awake ? '✓ Up at ' + esc(day.awake) : "I'm up"}</button>`}</div>
    <div class="khbar"><i style="width:${doneN / items.length * 100}%"></i></div>
    <div class="rt-list">${rows}</div>
    <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="ghost" data-rt="edit">Edit routine</button><button class="ghost" data-rt="fishoo">🤖 Improve with Fishoo</button></div>`;
}
function renderRoutineEdit() {
  const st = rtSet() || { mode: 'fajr', before: 20, wake: '05:00', sleep: 7, items: [] };
  $('rt-edit').innerHTML = `<div class="sec"><h2>Edit morning routine</h2><button class="ghost" data-rt="close">Done</button></div>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin:6px 0 12px">
      <select id="rt-mode" style="width:auto"><option value="fajr" ${st.mode === 'fajr' ? 'selected' : ''}>Wake before Fajr</option><option value="fixed" ${st.mode !== 'fajr' ? 'selected' : ''}>Fixed time</option></select>
      <input id="rt-before" type="number" min="0" max="120" value="${st.before || 20}" style="width:80px;${st.mode === 'fajr' ? '' : 'display:none'}" title="minutes before Fajr">
      <input id="rt-wake" type="time" value="${st.wake || '05:00'}" style="width:auto;${st.mode === 'fajr' ? 'display:none' : ''}">
      <label class="mute" style="display:flex;gap:6px;align-items:center">Sleep <input id="rt-sleep" type="number" min="4" max="10" step=".5" value="${st.sleep || 7}" style="width:70px"> h</label>
      <label class="mute" style="display:flex;gap:6px;align-items:center">Start from <input id="rt-start" type="date" value="${st.start || ''}" style="width:auto"></label></div>
    <div class="rt-ed">${(st.items || []).map((i, k) => `<div class="row" style="gap:6px"><input value="${esc(i.t)}" data-rtt="${k}"><input type="number" min="1" max="120" value="${i.min}" data-rtm="${k}" style="width:70px"><button class="ghost" data-rtup="${k}" title="Move up">↑</button><button class="ghost" data-rtdel="${k}" title="Remove">✕</button></div>`).join('')}</div>
    <form id="rt-add" class="row" style="gap:6px;margin-top:8px"><input id="rt-new" placeholder="Add a must-do… e.g. Brush teeth"><input id="rt-newm" type="number" min="1" max="120" value="5" style="width:70px"><button>Add</button></form>`;
}
function rtSave(ch) { const st = { mode: 'fajr', before: 20, wake: '05:00', sleep: 7, items: [], ...(rtSet() || {}), ...ch }; put('routine', 'settings', st); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-rt]'); if (b) {
    const a = b.dataset.rt;
    if (a === 'suggest') rtSave({ start: addDays(today(), 1), items: RT_SUGGEST.map(([t, min]) => ({ id: uid(), t, min })) });
    if (a === 'fishoo') { location.hash = '#office'; setTimeout(() => askFishoo(rtSet() ? 'Look at my morning routine and wake-up time and help me make it better. Ask me what you need, then update it.' : 'Help me build my morning routine: when should I wake up and what must I do every morning (like brushing my teeth)? Ask me a few questions first, then set it up.'), 200); }
    if (a === 'awake') { const d = rtDay(); rtPut({ ...d, awake: d.awake ? '' : new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) }); }
    if (a === 'edit') { $('rt-edit').classList.remove('hide'); renderRoutineEdit(); $('rt-edit').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    if (a === 'close') $('rt-edit').classList.add('hide');
  }
  const up = e.target.closest('[data-rtup]'); if (up) { const k = +up.dataset.rtup, it = [...rtSet().items]; if (k > 0) { [it[k - 1], it[k]] = [it[k], it[k - 1]]; rtSave({ items: it }); renderRoutineEdit(); } }
  const del = e.target.closest('[data-rtdel]'); if (del) { const it = [...rtSet().items]; it.splice(+del.dataset.rtdel, 1); rtSave({ items: it }); renderRoutineEdit(); }
});
document.addEventListener('change', e => {
  const c = e.target.closest('[data-rti]'); if (c) { const d = rtDay(); rtPut({ ...d, awake: d.awake || new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), done: { ...(d.done || {}), [c.dataset.rti]: c.checked } }); }
  const t = e.target.closest('[data-rtt],[data-rtm]'); if (t) { const it = rtSet().items.map(x => ({ ...x })); if (t.dataset.rtt) it[+t.dataset.rtt].t = t.value.trim() || it[+t.dataset.rtt].t; else it[+t.dataset.rtm].min = Math.max(1, +t.value || 5); rtSave({ items: it }); }
  if (e.target.id === 'rt-mode') { rtSave({ mode: e.target.value }); renderRoutineEdit(); }
  if (e.target.id === 'rt-before') rtSave({ before: Math.max(0, +e.target.value || 0) });
  if (e.target.id === 'rt-wake') rtSave({ wake: e.target.value || '05:00' });
  if (e.target.id === 'rt-sleep') rtSave({ sleep: Math.max(4, +e.target.value || 7) });
  if (e.target.id === 'rt-start') rtSave({ start: e.target.value || '' });
});
document.addEventListener('submit', e => { if (e.target.id !== 'rt-add') return; e.preventDefault(); const t = $('rt-new').value.trim(); if (!t) return; rtSave({ items: [...((rtSet() || {}).items || []), { id: uid(), t, min: Math.max(1, +$('rt-newm').value || 5) }] }); renderRoutineEdit(); });
/* ================= ختمة: monthly khatm ================= */
const KH_SLOTS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const khKey = () => today().slice(0, 7);
function khStats() {
  const r = (S.khatm || {})[khKey()]; if (!r) return null;
  const goal = Math.max(1, +r.goal || 1), req = goal * 604, log = r.log || {}, td = today();
  const readToday = Math.max(0, +log[td] || 0), total = Object.values(log).reduce((a, b) => a + Math.max(0, +b || 0), 0), before = total - readToday;
  const [y, m, d] = td.split('-').map(Number), daysLeft = new Date(y, m, 0).getDate() - d + 1;
  const target = Math.max(0, Math.ceil((req - before) / daysLeft)), left = Math.max(0, target - readToday), per = Math.ceil(target / 5);
  return { r, wird: +r.wird || 0, goal, req, total, readToday, target, left, per, daysLeft, pos: +r.pos || 0, done: Math.min(goal, Math.floor(total / 604)) };
}
/* A month is either a khatm (604 pages split over its days) or, with r.wird set, a fixed daily werd that never piles up.
   The reminders on the server only know "pages left / days left", so log.pad fills the difference that makes that equal the werd. */
const khPad = r => { const td = today(), [y, m, d] = td.split('-').map(Number), left = new Date(y, m, 0).getDate() - d + 1, before = Object.entries(r.log || {}).reduce((a, [k, v]) => a + (k === 'pad' || k === td ? 0 : Math.max(0, +v || 0)), 0); return Math.max(0, Math.max(1, +r.goal || 1) * 604 - before - r.wird * left); };
function khTidy() {
  const K = S.khatm || {}, k = khKey(), months = Object.keys(K).filter(x => /^\d{4}-\d{2}$/.test(x)).sort(), prev = months.filter(x => x < k).pop(); let r = K[k];
  if (!r && prev) { r = { goal: K[prev].wird ? 1 : +K[prev].goal || 1, pos: 0, log: {}, started: today(), auto: true }; put('khatm', k, r); }
  if (!r) return;
  if (r.auto) { const { auto, ...o } = r; r = { ...o, pos: prev ? (+K[prev].pos || 0) % 604 : 0 }; put('khatm', k, r); }
  if (+r.wird && +(r.log || {}).pad !== khPad(r)) { r = { ...r, log: { ...(r.log || {}), pad: khPad(r) } }; put('khatm', k, r); }
  const [y, m] = k.split('-').map(Number), nx = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; // next month is always ready, so its reminders start on day 1
  if (!K[nx]) put('khatm', nx, { goal: r.wird ? 1 : +r.goal || 1, pos: 0, log: {}, started: nx + '-01', auto: true });
}
function khRead(n) {
  const st = khStats(); if (!st || !n) return;
  const r = { ...st.r, log: { ...(st.r.log || {}) } }, td = today();
  n = Math.max(-(+r.log[td] || 0), n); if (!n) return;
  r.log[td] = (+r.log[td] || 0) + n;
  let pos = (+r.pos || 0) + n; while (pos > 604) pos -= 604; while (pos < 0) pos += 604; r.pos = pos;
  put('khatm', khKey(), r);
}
function khUpTo(p) {
  const st = khStats(); if (!st) return; let d = p - st.pos;
  if (d === 0) return;
  if (d < 0) { if (!confirm(`Your khatm is at page ${st.pos}. Did you finish the Quran and continue to page ${p} of a new khatm?`)) return; d += 604; }
  khRead(d);
}
function khStart(goal) {
  const prev = Object.keys(S.khatm || {}).filter(k => k < khKey()).sort().pop();
  put('khatm', khKey(), { goal: goal || 1, pos: prev ? (+S.khatm[prev].pos || 0) % 604 : 0, log: {}, started: today() });
}
function khHTML(dark) {
  const st = khStats(), mon = new Date().toLocaleDateString('en-GB', { month: 'long' });
  if (!st) return `<div class="sec"><h2>Monthly khatm · <span class="ar">ختمة</span></h2></div><p class="mute" style="margin:4px 0 10px">Read the whole Quran at least once in ${mon}. I'll split it into pages per day and per prayer and remind you.</p><div class="row" style="gap:8px"><select data-khgoal-new><option value="1">1 khatm</option><option value="2">2 khatms</option><option value="3">3 khatms</option><option value="4">4 khatms</option></select><button class="pri" data-khstart>Start ${mon}'s khatm</button></div>`;
  const slots = KH_SLOTS.map((p, k) => { const need = Math.min(st.target, st.per * (k + 1)), ok = st.readToday >= need; return `<span class="khs${ok ? ' ok' : ''}">${ok ? '✓ ' : ''}${p} <b>${Math.max(0, Math.min(st.per, st.target - st.per * k))}</b></span>`; }).join('');
  const pct = Math.min(100, st.total / st.req * 100);
  const btns = `<div class="row khbtn" style="gap:6px;flex-wrap:wrap"><button data-khr="-1">−1</button><button data-khr="1">+1</button><button data-khr="2">+2</button><button data-khr="5">+5</button><button data-khr="10">+10</button>${dark ? '' : `<button class="pri" data-khopen>📖 Continue at page ${st.pos % 604 + 1}</button>`}</div>`;
  if (st.wird) { const [y, m] = khKey().split('-').map(Number), nx = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), pd = Math.ceil(604 / days);
    return `<div class="sec"><h2>Daily werd · <span class="ar">الورد اليومي</span></h2><span class="mute">${st.readToday}/${st.target} pages</span></div>
    <div class="khbar"><i style="width:${Math.min(100, st.target ? st.readToday / st.target * 100 : 100)}%"></i></div>
    <div class="khbig">${st.left ? `<b>${st.left}</b> page${st.left > 1 ? 's' : ''} left today` : `<b>✓</b> Today's werd is done`}</div>
    <div class="khslots">${slots}</div>${btns}
    <div class="mute" style="font-size:12px;margin-top:8px">Werd <select data-khwird style="width:auto;min-height:28px;padding:0 6px">${[...new Set([2, 5, 10, 15, 20, st.wird])].sort((x, y) => x - y).map(g => `<option ${g === st.wird ? 'selected' : ''}>${g}</option>`).join('')}</select> pages a day · your khatm starts 1 ${nx.toLocaleDateString('en-GB', { month: 'long' })}, with a werd of ${pd} pages a day (${Math.ceil(pd / 5)} after each prayer)</div>`; }
  return `<div class="sec"><h2>Khatm · <span class="ar">ختمة</span> ${mon}</h2><span class="mute">${st.total}/${st.req} pages${st.done ? ` · ${st.done} done ✓` : ''}</span></div>
    <div class="khbar"><i style="width:${pct}%"></i></div>
    <div class="khbig">${st.left ? `<b>${st.left}</b> pages left of today's werd` : `<b>✓</b> Today's werd of ${st.target} pages is done`}<span class="mute"> · read ${st.readToday} of ${st.target}</span></div>
    <div class="khslots">${slots}</div>
    ${btns}
    <div class="mute" style="font-size:12px;margin-top:8px">${st.per} pages after each prayer · ${st.daysLeft} day${st.daysLeft > 1 ? 's' : ''} left · goal <select data-khgoal style="width:auto;min-height:28px;padding:0 6px">${[1, 2, 3, 4].map(g => `<option ${g === st.goal ? 'selected' : ''}>${g}</option>`).join('')}</select> khatm${st.goal > 1 ? 's' : ''} this month</div>`;
}
function renderKhatm() { $('kh-card').innerHTML = khHTML(false); const q = $('kh-q'); if (q) q.innerHTML = khHTML(true); }
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('[data-khstart]')) { const g = t.closest('.panel,#kh-q').querySelector('[data-khgoal-new]'); khStart(+(g && g.value) || 1); }
  const r = t.closest('[data-khr]'); if (r) khRead(+r.dataset.khr);
  if (t.closest('[data-khopen]')) { const st = khStats(); if (st && window.QURAN) window.QURAN.open(st.pos % 604 + 1); }
});
document.addEventListener('change', e => { const w = e.target.closest('[data-khwird]'); if (w) { const st = khStats(); if (st) { const r = { ...st.r, wird: +w.value }; put('khatm', khKey(), { ...r, log: { ...(r.log || {}), pad: khPad(r) } }); } } const g = e.target.closest('[data-khgoal]'); if (g) { const st = khStats(); if (st) put('khatm', khKey(), { ...st.r, goal: +g.value }); } });
function renderHifzCard() {
  const s = hz(), l = S.hifzlog[today()] || {};
  $('hz-card').innerHTML = `<div class="sec"><h2>Hifz today</h2><span class="mute">${streak()} day streak</span></div>
  <label><input type="checkbox" data-hz="new" ${l.new ? 'checked' : ''}> New: ${esc(s.newLines)} lines${s.current ? ' · ' + esc(s.current) : ''}${s.newTime ? ' · ' + esc(s.newTime) : ''}</label>
  <label><input type="checkbox" data-hz="rev" ${l.rev ? 'checked' : ''}> Revision: ${esc(s.revPages)} pages${s.revTime ? ' · ' + esc(s.revTime) : ''}</label>`;
}
function renderStudy() {
  const C = Object.entries(S.courses).filter(([, c]) => !c.end || c.end >= today()).sort((a, b) => String(a[1].start).localeCompare(String(b[1].start)));
  $('study-card').innerHTML = `<div class="sec"><h2>Study</h2><a href="#learn" class="mute">All</a></div>` + (C.map(([id, c]) => `<div class="task"><div class="tt"><b>${esc(c.name)}</b><div class="mute">${esc(c.slot || '')} · ${+c.hoursDone || 0}/${+c.hours || 0} h</div></div><button data-ch="${esc(id)}">+1 h</button></div>`).join('') || '<p class="mute">No active courses.</p>');
}
function renderProjects() {
  $('p-list').innerHTML = projList().map(p => {
    const dl = p.deadline ? daysTo(p.deadline) : null;
    const ms = (p.milestones || []).map((m, i) => `<div class="ms ${m.done ? 'done' : ''}"><input type="checkbox" data-ms="${esc(p.id)}|${i}" ${m.done ? 'checked' : ''} aria-label="Done"><span>${esc(m.t)}</span><em>${fmt(m.d)}</em><button class="ghost" data-mx="${esc(p.id)}|${i}" aria-label="Remove">✕</button></div>`).join('');
    return `<div class="panel proj" style="--col:${esc(p.color)}"><div class="top"><h3>${esc(p.name)}</h3><div class="meta"><span>${esc(p.milestone || 'Deadline')}${p.deadline ? ' · ' + fmt(p.deadline) : ''}</span><span>${dl === null ? '' : dl < 0 ? Math.abs(dl) + ' d late' : dl + ' days left'}</span></div></div>
    <div class="body"><div class="row"><input type="range" min="0" max="100" step="5" value="${+p.progress || 0}" data-pp="${esc(p.id)}" aria-label="Progress" style="flex:1;--c:${esc(p.color)}"><b>${+p.progress || 0}%</b></div>${ms}
    <form class="madd" data-ma="${esc(p.id)}"><input placeholder="Add milestone" name="t" required><input type="date" name="d" aria-label="Date"><button>Add milestone</button></form>
    <div style="text-align:right"><button class="ghost" data-pd="${esc(p.id)}">Delete project</button></div></div></div>`;
  }).join('') || '<p class="mute">No projects yet.</p>';
}
const CCOL = ['#2f7cf6', '#0f9d8f', '#b4481e', '#7c5cff', '#d6336c', '#1f9d55'];
function renderCourses() {
  $('c-list').innerHTML = Object.entries(S.courses).sort((a, b) => String(a[1].start).localeCompare(String(b[1].start))).map(([id, c], ix) => {
    const pct = Math.min(100, Math.round((+c.hoursDone || 0) / (+c.hours || 1) * 100)), dl = c.end ? daysTo(c.end) : null;
    const col = CCOL[ix % CCOL.length], link = plUrl(c.link); return `<div class="lh" style="--c:${col}"><div class="lh-t"><span>${esc(c.provider || 'Course')}${c.slot ? ' · ' + esc(c.slot) : ''}</span><h3>${esc(c.name)}</h3><div class="lh-b"><i style="width:${pct}%"></i></div></div><div class="lh-c"><div class="kpi"><div><b>${pct}%</b><span class="mute">done</span></div><div><b>${+c.hoursDone || 0}</b><span class="mute">of ${+c.hours || 0} h</span></div><div><b>${dl === null ? '—' : Math.max(0, dl)}</b><span class="mute">days left</span></div></div>
    <div class="mute">${fmt(c.start)}${c.end ? ' → ' + fmt(c.end) : ''}${c.note ? ' · ' + esc(c.note) : ''}</div>
    <div class="row" style="margin-top:10px">${link ? `<a class="lh-go" href="${esc(link)}" target="_blank" rel="noopener">Open on ${esc(plHost(link))} ↗</a>` : ''}<button data-ch="${esc(id)}">+1 h</button><button data-cm="${esc(id)}">−1 h</button><button class="ghost" data-cd="${esc(id)}" style="margin-left:auto">Delete</button></div></div></div>`;
  }).join('') || '<p class="mute">No courses yet.</p>';
}
/* ================= حفظ: what is memorised ================= */
const SUR_S = [1,2,50,77,106,128,151,177,187,208,221,235,249,255,262,267,282,293,305,312,322,332,342,350,359,367,377,385,396,404,411,415,418,428,434,440,446,453,458,467,477,483,489,496,499,502,507,511,515,518,520,523,526,528,531,534,537,542,545,549,551,553,554,556,558,560,562,564,566,568,570,572,574,575,577,578,580,582,583,585,586,587,587,589,590,591,591,592,593,594,595,595,596,596,597,597,598,598,599,599,600,600,601,601,601,602,602,602,603,603,603,604,604,604];
const SUR_E = [1,49,76,106,127,150,176,186,207,221,235,248,255,261,267,281,293,304,312,321,331,341,349,359,366,376,385,396,404,410,414,417,427,434,440,445,452,458,467,476,482,489,495,498,502,506,510,515,517,520,523,525,528,531,534,537,541,545,548,551,552,554,555,557,559,561,564,566,568,570,571,573,575,577,578,580,581,583,584,585,586,587,589,589,590,591,592,592,594,594,595,596,596,596,597,597,598,599,599,600,600,600,601,601,601,602,602,602,603,603,603,604,604,604];
const SUR_N = ['الفاتحة','البقرة','آل عمران','النساء','المائدة','الأنعام','الأعراف','الأنفال','التوبة','يونس','هود','يوسف','الرعد','إبراهيم','الحجر','النحل','الإسراء','الكهف','مريم','طه','الأنبياء','الحج','المؤمنون','النور','الفرقان','الشعراء','النمل','القصص','العنكبوت','الروم','لقمان','السجدة','الأحزاب','سبأ','فاطر','يس','الصافات','ص','الزمر','غافر','فصلت','الشورى','الزخرف','الدخان','الجاثية','الأحقاف','محمد','الفتح','الحجرات','ق','الذاريات','الطور','النجم','القمر','الرحمن','الواقعة','الحديد','المجادلة','الحشر','الممتحنة','الصف','الجمعة','المنافقون','التغابن','الطلاق','التحريم','الملك','القلم','الحاقة','المعارج','نوح','الجن','المزمل','المدثر','القيامة','الإنسان','المرسلات','النبأ','النازعات','عبس','التكوير','الانفطار','المطففين','الانشقاق','البروج','الطارق','الأعلى','الغاشية','الفجر','البلد','الشمس','الليل','الضحى','الشرح','التين','العلق','القدر','البينة','الزلزلة','العاديات','القارعة','التكاثر','العصر','الهمزة','الفيل','قريش','الماعون','الكوثر','الكافرون','النصر','المسد','الإخلاص','الفلق','الناس'];
const SUR_EN = ['Al-Fatihah','Al-Baqarah',"Ali 'Imran",'An-Nisa',"Al-Ma'idah","Al-An'am","Al-A'raf",'Al-Anfal','At-Tawbah','Yunus','Hud','Yusuf',"Ar-Ra'd",'Ibrahim','Al-Hijr','An-Nahl','Al-Isra','Al-Kahf','Maryam','Taha','Al-Anbya','Al-Hajj',"Al-Mu'minun",'An-Nur','Al-Furqan',"Ash-Shu'ara",'An-Naml','Al-Qasas',"Al-'Ankabut",'Ar-Rum','Luqman','As-Sajdah','Al-Ahzab','Saba','Fatir','Ya-Sin','As-Saffat','Sad','Az-Zumar','Ghafir','Fussilat','Ash-Shuraa','Az-Zukhruf','Ad-Dukhan','Al-Jathiyah','Al-Ahqaf','Muhammad','Al-Fath','Al-Hujurat','Qaf','Adh-Dhariyat','At-Tur','An-Najm','Al-Qamar','Ar-Rahman',"Al-Waqi'ah",'Al-Hadid','Al-Mujadila','Al-Hashr','Al-Mumtahanah','As-Saf',"Al-Jumu'ah",'Al-Munafiqun','At-Taghabun','At-Talaq','At-Tahrim','Al-Mulk','Al-Qalam','Al-Haqqah',"Al-Ma'arij",'Nuh','Al-Jinn','Al-Muzzammil','Al-Muddaththir','Al-Qiyamah','Al-Insan','Al-Mursalat',"An-Naba","An-Nazi'at",'Abasa','At-Takwir','Al-Infitar','Al-Mutaffifin','Al-Inshiqaq','Al-Buruj','At-Tariq',"Al-A'la",'Al-Ghashiyah','Al-Fajr','Al-Balad','Ash-Shams','Al-Layl','Ad-Duhaa','Ash-Sharh','At-Tin',"Al-'Alaq",'Al-Qadr','Al-Bayyinah','Az-Zalzalah',"Al-'Adiyat","Al-Qari'ah",'At-Takathur',"Al-'Asr",'Al-Humazah','Al-Fil','Quraysh',"Al-Ma'un",'Al-Kawthar','Al-Kafirun','An-Nasr','Al-Masad','Al-Ikhlas','Al-Falaq','An-Nas'];
const JUZ_S = [1,22,42,62,82,102,121,142,162,182,201,222,242,262,282,302,322,342,362,382,402,422,442,462,482,502,522,542,562,582];
const juzRange = j => [JUZ_S[j - 1], j === 30 ? 604 : JUZ_S[j] - 1];
const surahsOnPage = p => { const r = []; for (let i = 0; i < 114; i++) if (SUR_S[i] <= p && SUR_E[i] >= p) r.push(i + 1); return r; };
function memInfo() {
  const s = hz(), pages = new Set(s.pages || []), sur = new Set(s.surahs || []);
  for (let p = 1; p <= 604; p++) if (!pages.has(p)) { const on = surahsOnPage(p); if (on.length && on.every(x => sur.has(x))) pages.add(p); }
  const surahs = new Set(); for (let i = 1; i <= 114; i++) { if (sur.has(i)) { surahs.add(i); continue; } let all = true; for (let p = SUR_S[i - 1]; p <= SUR_E[i - 1]; p++) if (!pages.has(p)) { all = false; break; } if (all) surahs.add(i); }
  return { pages, surahs };
}
function memSave(pages, surahs, note) {
  const s = { ...hz(), pages: [...pages].sort((a, b) => a - b), surahs: [...surahs].sort((a, b) => a - b) };
  s.log = [...(s.log || []), { d: today(), t: note }].slice(-60);
  S.hifz.settings = s; s.pagesDone = memInfo().pages.size; put('hifz', 'settings', s);
}
function memTogglePage(p, on) {
  const s = hz(), pages = new Set(s.pages || []), sur = new Set(s.surahs || []), m = memInfo();
  const want = on ?? !m.pages.has(p);
  if (want) pages.add(p);
  else { pages.delete(p); for (const x of surahsOnPage(p)) if (sur.has(x)) { sur.delete(x); for (let q = SUR_S[x - 1]; q <= SUR_E[x - 1]; q++) if (q !== p) pages.add(q); } }
  memSave(pages, sur, `${want ? 'حفظ' : 'Removed'} page ${p}`);
}
function memToggleSurah(i, on) {
  const s = hz(), pages = new Set(s.pages || []), sur = new Set(s.surahs || []), m = memInfo();
  const want = on ?? !m.surahs.has(i);
  if (want) sur.add(i); else { sur.delete(i); for (let q = SUR_S[i - 1]; q <= SUR_E[i - 1]; q++) pages.delete(q); }
  memSave(pages, sur, `${want ? 'حفظ' : 'Removed'} ${SUR_EN[i - 1]}`);
}
function memRange(a, b, on) {
  const s = hz(), pages = new Set(s.pages || []), sur = new Set(s.surahs || []);
  for (let p = Math.max(1, a); p <= Math.min(604, b); p++) { if (on) pages.add(p); else { pages.delete(p); for (const x of surahsOnPage(p)) sur.delete(x); } }
  memSave(pages, sur, `${on ? 'حفظ' : 'Removed'} pages ${a}–${b}`);
}
function renderMemLog() {
  const m = memInfo(), q = ($('ml-q').value || '').trim().toLowerCase();
  const full = [...m.surahs].sort((a, b) => a - b);
  $('ml-sum').innerHTML = full.length ? full.map(i => `<span class="hfz">${SUR_N[i - 1]}</span>`).join('') : '<span class="mute">Nothing logged yet. Tick the surahs you already know, tap a juz, or add a page range.</span>';
  $('ml-count').textContent = `${m.pages.size} pages · ${full.length} surahs`;
  $('ml-list').innerHTML = SUR_N.map((n, k) => { const i = k + 1; if (q && !(String(i) === q || n.includes(q) || SUR_EN[k].toLowerCase().includes(q))) return ''; const on = m.surahs.has(i); let part = 0; for (let p = SUR_S[k]; p <= SUR_E[k]; p++) if (m.pages.has(p)) part++; const tot = SUR_E[k] - SUR_S[k] + 1;
    return `<label class="ml-row${on ? ' on' : ''}"><input type="checkbox" data-ms="${i}" ${on ? 'checked' : ''}><span class="n">${i}</span><span><b>${esc(SUR_EN[k])}</b> <span class="ar">${n}</span><div class="mute">pages ${SUR_S[k]}${tot > 1 ? '–' + SUR_E[k] : ''}${!on && part ? ` · ${part}/${tot} pages حفظ` : ''}</div></span>${on ? '<span class="hfz">حفظ</span>' : ''}</label>`; }).join('');
  const log = (hz().log || []).slice(-6).reverse();
  $('ml-hist').innerHTML = log.map(l => `<div class="row" style="justify-content:space-between"><span>${esc(l.t)}</span><span class="mute">${esc(l.d)}</span></div>`).join('') || '';
}
function renderAdq() { const l = S.prayed[today()] || {}; $('adq-s').classList.toggle('on', !!l.AdhkarS); $('adq-m').classList.toggle('on', !!l.AdhkarM); $('adq-s').textContent = (l.AdhkarS ? '✓ ' : '☀️ ') + 'Sabah'; $('adq-m').textContent = (l.AdhkarM ? '✓ ' : '🌙 ') + 'Masaa'; }
function renderHifz() {
  const s = hz(), M = memInfo(), pset = M.pages, done = Math.max(0, Math.min(604, pset.size || +s.pagesDone || 0));
  $('hz-pages').textContent = done; $('hz-pct').textContent = Math.round(done / 604 * 100) + '% of the Quran'; $('hz-streak').textContent = streak();
  const perDay = (+s.newLines || 0) / 15, rest = 604 - done;
  $('hz-eta').textContent = rest <= 0 ? 'Done' : perDay > 0 ? (() => { const d = new Date(); d.setDate(d.getDate() + Math.ceil(rest / perDay)); return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }); })() : '—';
  let h = ''; for (let j = 1; j <= 30; j++) { const [a, b] = juzRange(j), size = b - a + 1, f = pset.size ? [...pset].filter(x => x >= a && x <= b).length / size : Math.max(0, Math.min(size, done - (a - 1))) / size; h += `<div data-juz="${j}" class="${f >= 1 ? 'full' : ''}"><i style="height:${f * 100}%"></i><span>${j}</span></div>`; }
  $('juz').innerHTML = h;
  let d = ''; for (let i = 29; i >= 0; i--) { const x = S.hifzlog[addDays(today(), -i)] || {}, n = (x.new ? 1 : 0) + (x.rev ? 1 : 0); d += `<i class="${n === 2 ? 'f' : n === 1 ? 'h' : ''}"></i>`; }
  $('hz-days').innerHTML = d;
  renderMemLog();
  if (!$('hz-form').contains(document.activeElement)) { $('hz-lines').value = s.newLines ?? 5; $('hz-rev').value = s.revPages ?? 5; $('hz-cur').value = s.current || ''; $('hz-newt').value = s.newTime || ''; $('hz-revt').value = s.revTime || ''; }
}
function render() { try { window.QURAN && window.QURAN.refresh && window.QURAN.refresh(); window.ADHKAR && window.ADHKAR.render(); } catch (e) { } renderAdq(); renderRoutine(); renderKhatm(); renderBrief(); renderUni(); renderWish(); renderIman(); renderFriday(); renderFast(); renderTaharah(); try { window.TASBEEH && window.TASBEEH.refresh(); } catch (e) { } renderMoney(); renderEvents(); renderFiles(); try { window.CERTS && window.CERTS.render(); } catch (e) { } renderHeader(); renderCountdowns(); renderTasks(); renderPlan(); renderWeek(); renderLearnHub(); renderIst(); renderFind(); renderPrayer(); renderHifzCard(); renderStudy(); renderProjects(); renderCourses(); renderHifz(); }

/* ================= routing ================= */
function route() {
  let v = (location.hash || '#today').slice(1);
  if (v === 'adhan') { v = 'prayer'; setTimeout(() => { if (audio.getAttribute('src')) { audio.currentTime = 0; audio.play().then(() => $('adhan-play').textContent = '■ Stop').catch(() => { }); } }, 300); }
  if (v.startsWith('adhkar')) v = 'adhkar';
  if (v === 'taharah') { setTimeout(() => { if (thSos && !thSos.end) { thSos = null; renderTaharah(); } }, 0); }
  if (v.startsWith('iman-')) { duaCat = v.slice(5); v = 'iman'; setTimeout(() => { renderIman(); $('dua-list').scrollIntoView({ behavior: 'smooth' }); }, 200); }
  if (!VIEWS[v]) v = 'today';
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('hide', s.id !== 'v-' + v));
  document.querySelectorAll('#tabs a, aside a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
  $('title').textContent = VIEWS[v][0];
  document.documentElement.style.setProperty('--tab', `var(${VIEWS[v][1]})`);
  scrollTo(0, 0);
}
addEventListener('hashchange', route);

/* ================= events ================= */
$('t-add').addEventListener('submit', e => { e.preventDefault(); const t = $('t-title').value.trim(); if (!t) return; put('tasks', uid(), { title: t, project: $('t-proj').value, date: $('t-date').value || today(), time: $('t-time').value, done: false }); $('t-title').value = ''; $('t-time').value = ''; });
$('np-btn').onclick = () => $('np').classList.toggle('hide');
$('np').addEventListener('submit', e => { e.preventDefault(); put('projects', uid(), { name: $('np-name').value.trim(), deadline: $('np-dl').value, milestone: $('np-ms').value.trim(), color: $('np-col').value, progress: 0, milestones: [] }); e.target.reset(); e.target.classList.add('hide'); });
$('nc-btn').onclick = () => $('nc').classList.toggle('hide');
$('nc').addEventListener('submit', e => { e.preventDefault(); put('courses', uid(), { name: $('nc-name').value.trim(), provider: $('nc-prov').value, start: $('nc-start').value, end: $('nc-end').value, hours: +$('nc-hrs').value || 10, hoursDone: 0, slot: $('nc-slot').value, link: $('nc-link').value.trim() }); e.target.reset(); e.target.classList.add('hide'); });
$('juz').addEventListener('click', e => { const d = e.target.closest('[data-juz]'); if (!d) return; const j = +d.dataset.juz, [a, b] = juzRange(j), full = d.classList.contains('full'); if (full ? confirm(`Remove juz ${j} from حفظ?`) : confirm(`Mark the whole of juz ${j} (pages ${a}–${b}) as حفظ?`)) memRange(a, b, !full); });
$('ml-list').addEventListener('change', e => { const c = e.target.closest('[data-ms]'); if (c) memToggleSurah(+c.dataset.ms, c.checked); });
$('ml-q').addEventListener('input', renderMemLog);
$('ml-range').addEventListener('submit', e => { e.preventDefault(); const a = +$('ml-a').value, b = +$('ml-b').value || a; if (!a) return; memRange(Math.min(a, b), Math.max(a, b), true); $('ml-a').value = $('ml-b').value = ''; });
$('hz-form').addEventListener('submit', e => { e.preventDefault(); put('hifz', 'settings', { ...hz(), newLines: +$('hz-lines').value || 5, revPages: +$('hz-rev').value || 0, current: $('hz-cur').value.trim(), newTime: $('hz-newt').value, revTime: $('hz-revt').value }); document.activeElement.blur(); });
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.tk) { const x = S.tasks[d.tk]; if (x) put('tasks', d.tk, { ...x, done: t.checked }); }
  else if (d.hz) { const l = { ...(S.hifzlog[today()] || {}) }; l[d.hz] = t.checked; put('hifzlog', today(), l); }
  else if (d.pr) { const l = { ...(S.prayed[today()] || {}) }; l[d.pr] = t.checked; put('prayed', today(), l); }
  else if (d.ms) { const [pid, i] = d.ms.split('|'), p = S.projects[pid]; if (!p) return; const ms = (p.milestones || []).map(m => ({ ...m })); ms[i].done = t.checked; put('projects', pid, { ...p, milestones: ms, progress: Math.round(ms.filter(m => m.done).length / ms.length * 100) }); }
  else if (d.pp) { const p = S.projects[d.pp]; if (p) put('projects', d.pp, { ...p, progress: +t.value }); }
});
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tx) del('tasks', d.tx);
  else if (d.ch || d.cm) { const id = d.ch || d.cm, c = S.courses[id]; if (c) put('courses', id, { ...c, hoursDone: Math.max(0, (+c.hoursDone || 0) + (d.ch ? 1 : -1)) }); }
  else if (d.mx) { const [pid, i] = d.mx.split('|'), p = S.projects[pid]; if (!p) return; const ms = (p.milestones || []).filter((_, k) => k !== +i); put('projects', pid, { ...p, milestones: ms }); }
  else if (d.cd || d.pd) { if (b.dataset.sure) d.cd ? del('courses', d.cd) : del('projects', d.pd); else { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; } }
});
document.addEventListener('submit', e => { const f = e.target; if (!f.dataset.ma) return; e.preventDefault(); const p = S.projects[f.dataset.ma]; if (!p) return; put('projects', f.dataset.ma, { ...p, milestones: [...(p.milestones || []), { t: f.t.value.trim(), d: f.d.value, done: false }] }); });
addEventListener('online', () => flush().then(pull));
addEventListener('offline', status);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { flush().then(pull); render(); } });


/* ================= Young Fishoo ================= */
let planList = () => '', cards = () => ''; // course cards, set once extras.js is ready
let chat = []; try { chat = JSON.parse(localStorage.getItem('life-chat') || '[]'); } catch (e) { }
const saveChat = () => { chat = chat.slice(-40); try { localStorage.setItem('life-chat', JSON.stringify(chat)); } catch (e) { } };
function renderChat() {
  const log = $('chat-log');
  const hello = chat.length ? '' : `<div class="msg bot">Ahlan Ibrahim 👋 I'm Young Fishoo. I can see your tasks, projects, courses, hifz and today's prayers. Ask me to plan your day, add a task, or tell me what you finished.</div>`;
  log.innerHTML = hello + chat.map(m => `<div class="msg ${m.role === 'me' ? 'me' : 'bot'}" dir="auto">${m.role === 'me' ? '' : '<img class="fava sm" src="icons/fishoo.png" alt="">'}${esc(m.text)}${m.picks ? `<div class="cf-g" dir="ltr">${cards(m.picks)}</div>` : ''}${m.plan ? `<div class="dp-m" dir="ltr">${planList(m.plan)}</div>` : ''}${m.did && m.did.length ? '<div class="did">' + m.did.map(d => `<span>${esc(d)}</span>`).join('') + '</div>' : ''}</div>`).join('');
  log.scrollTop = log.scrollHeight;
}
// sent with every message to Fishoo, never shown in the chat
const FISHOO_RULES = `[STANDING RULES FROM IBRAHIM, they override the general language rule. Do not mention them.
1. PLANS IN ENGLISH: any plan longer than one day, schedule, to-do list, priorities, study plan or list of tasks is written fully in clear English, headings and explanations included, even when he writes in Arabic or Franco and in every style.
2. IMAN AND QURAN IN ARABIC: inside a plan, only the religious items (prayer, Quran, khatm, hifz, adhkar, du'a, fasting, sadaqa) are written in correct Arabic, each on its own line. The closing الحمد لله line stays Arabic.
3. Normal conversation that is not a plan follows his language. He often types Franco (Egyptian Arabic in Latin letters: 2=ء 3=ع 5=خ 7=ح 8=غ 9=ص); understand it as Arabic and answer in Arabic letters.
4. Copy hours, dates and times exactly from DATA, never from memory.
5. If a voice recording is attached, listen to it, answer it, and still fill "heard".
6. COURSES: when he asks you to find, search for or suggest a course or certificate, do not name courses yourself and do not add a task. Reply with one short sentence, then on the last line write exactly [[COURSES|free|what he wants to learn, in English]]. Write any instead of free unless he asked for a free certificate. The app searches and shows the results.
7. ISTIKHARA: when he asks to be reminded of salat al-istikhara (صلاة الاستخارة), do not add a task or event. Reply with one short sentence, then on the last line write exactly [[ISTIKHARA|HH:MM|days|the matter]]. 24-hour time, 22:00 if he gave none; days 1 to 7, 1 if he gave none; leave the matter empty if he did not say it. Never tell him what the result of istikhara is.
Use a [[ ]] line only for those two requests.]
`;
const fishRules2 = () => { const D = Array.from({ length: 8 }, (_, i) => addDays(today(), i)).map((d, i) => (i ? i === 1 ? 'tomorrow ' : '' : 'today ') + parse(d).toLocaleDateString('en-GB', { weekday: 'long' }) + '=' + d).join(', ');
  return `[STANDING RULES, continued. DATES: ${D}. Use exactly these.
8. HE HAS SOMETHING ON A DAY (meeting, visit, appointment, trip, exam, errand with a time): save it ONCE with add_event (uni_meeting for university), never add_task. If upcomingEvents already has it, do not add it again; if he changes it, cancel_event the old one and add_event the new one. If he gave no time, ask only for the time and save nothing. "10" for a work or university meeting means 10:00 in the morning; take "3" as 15:00.
9. DAY PLAN: after rule 8, and whenever he asks for a plan of ONE day, do not write the plan yourself. The app builds it hour by hour around prayers, travel, courses and tasks. Reply with one short sentence, then on the last line write exactly [[DAYPLAN|YYYY-MM-DD|minutes it lasts|travel minutes one way]]. Leave a number empty if he did not say it.]
${(k => k ? `QURAN WERD: today ${k.target} pages, read ${k.readToday}, ${k.left} left, at page ${k.pos}.${k.wird ? ' His khatm starts on the 1st of next month; ignore the khatm totals in DATA until then.' : ''}\n` : '')(khStats())}${planBrief() ? 'PLAN ALREADY MADE (answer from it when he asks what is next):\n' + planBrief().slice(0, 700) : ''}`; };
async function askFishoo(text, audio) {
  text = (text || '').trim(); if (!text && !audio) return null;
  chat.push({ role: 'me', text: text || '🎙 voice message' }); saveChat(); renderChat();
  const think = (on, label) => { $('fish').classList.toggle('think', on); $('fish-state').textContent = label; dispatchEvent(new CustomEvent('fishoo', { detail: on ? 'think' : 'idle' })); };
  let ans = null, before = null;
  if (!user) ans = { reply: 'Sign in first so I can read and update your data.' };
  else if (!navigator.onLine) ans = planOffline(text, planSnap()) || { reply: "You're offline. I need internet to think; your data is still saved on the phone." };
  else {
    think(true, 'Thinking…');
    try {
      before = planSnap(); await flush();
      const { data } = await sb.auth.getSession();
      const r = await fetch(SB_URL + '/functions/v1/fishoo', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ message: text, audio, history: [...chat.slice(-11, -1), { role: 'me', text: FISHOO_RULES }, { role: 'me', text: fishRules2() }], style: fStyle, greet: (() => { try { return localStorage.getItem('life-greet') !== today(); } catch (e) { return true; } })() }), signal: AbortSignal.timeout(audio ? 75000 : 35000) });
      ans = await r.json();
      if (ans.reply) try { localStorage.setItem('life-greet', today()); } catch (e) { } // one greeting a day
      if (ans.heard && !text) { chat[chat.length - 1].text = '🎙 ' + ans.heard; }
      if (ans.done && ans.done.length) await pull();
      ans = await fishCmds(ans, () => think(true, 'Searching courses…'), before, text || ans.heard);
      if (!ans.reply || ans.debug) ans = planOffline(text, before) || ans;
    } catch (e) { ans = planOffline(text, before) || { reply: "Gemini isn't answering right now. Try again in a minute." }; }
    think(false, 'At his desk');
  }
  chat.push({ role: 'bot', text: ans.reply || "I'm not available yet.", did: ans.done || [], ...(ans.picks ? { picks: ans.picks } : {}), ...(ans.plan ? { plan: ans.plan } : {}) }); saveChat(); renderChat();
  if (ans.done && ans.done.length) dispatchEvent(new CustomEvent('fishoo', { detail: 'happy' }));
  if (location.hash === '#office') fishTalk(ans.reply);
  return ans;
}

/* ---------- Ask box on Today: voice + text, spoken answers ---------- */
let askLang = localStorage.getItem('life-asklang') || 'ar-EG', speakOn = localStorage.getItem('life-speak') !== '0';
const syncAskOpts = () => { $('ask-lang').textContent = 'Voice: ' + (askLang === 'ar-EG' ? 'عربي' : 'English'); $('ask-speak').textContent = '🔊 Read answers: ' + (speakOn ? 'on' : 'off'); };
$('ask-lang').onclick = () => { askLang = askLang === 'ar-EG' ? 'en-US' : 'ar-EG'; localStorage.setItem('life-asklang', askLang); syncAskOpts(); };
$('ask-speak').onclick = () => { speakOn = !speakOn; localStorage.setItem('life-speak', speakOn ? '1' : '0'); if (!speakOn) { try { speechSynthesis.cancel(); } catch (e) { } vAudio.pause(); } syncAskOpts(); };
syncAskOpts();
function fishTalk(t) { if (!t) return; dispatchEvent(new CustomEvent('fishoo', { detail: 'talk' })); clearTimeout(fishTalk.t); fishTalk.t = setTimeout(() => dispatchEvent(new CustomEvent('fishoo', { detail: 'idle' })), Math.min(9000, 600 + t.length * 45)); }
/* Fishoo's real voice (Gemini TTS); falls back to the phone's voice if offline */
const voiceName = 'Achird'; // Young Fishoo has one voice, always the same
const vAudio = new Audio(); vAudio.preload = 'auto';
let vUnlocked = false, vCache = new Map(), vSeq = 0, pendingVoice = null;
// iPhone only lets a page play sound after a tap: unlock the player on the first tap, and play anything that was waiting
['pointerdown', 'touchend', 'keydown'].forEach(ev => addEventListener(ev, () => {
  if (pendingVoice) { vAudio.src = pendingVoice; pendingVoice = null; vAudio.play().catch(() => { }); return; }
  if (vUnlocked) return; vUnlocked = true;
  vAudio.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; vAudio.play().then(() => vAudio.pause()).catch(() => { vUnlocked = false; });
}, { capture: true, passive: true }));
vAudio.onplay = () => dispatchEvent(new CustomEvent('fishoo', { detail: 'talk' }));
vAudio.onended = vAudio.onpause = () => { if (!vAudio.src.startsWith('data:')) dispatchEvent(new CustomEvent('fishoo', { detail: 'idle' })); };
function synthSpeak(t) {
  if (!('speechSynthesis' in window)) return fishTalk(t);
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t.replace(/[*_#`]/g, ''));
    u.lang = /[\u0600-\u06FF]/.test(t) ? 'ar-EG' : 'en-US';
    const v = speechSynthesis.getVoices().find(v => v.lang && v.lang.toLowerCase().startsWith(u.lang.slice(0, 2)));
    if (v) u.voice = v;
    u.onstart = () => dispatchEvent(new CustomEvent('fishoo', { detail: 'talk' }));
    u.onend = u.onerror = () => dispatchEvent(new CustomEvent('fishoo', { detail: 'idle' }));
    speechSynthesis.speak(u);
  } catch (e) { }
}
function voiceNote(msg) {
  let n = document.getElementById('voice-note');
  if (!n) { n = document.createElement('div'); n.id = 'voice-note'; n.style.cssText = 'position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:9999;background:#1f2937;color:#fff;padding:10px 16px;border-radius:14px;font-size:14px;max-width:92vw;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.25);transition:opacity .4s'; document.body.appendChild(n); }
  n.textContent = msg; n.style.opacity = '1'; clearTimeout(n._t); n._t = setTimeout(() => { n.style.opacity = '0'; }, 6000);
}
const VOICE_LIMIT = "🔇 Fishoo's free voice is used up for today. It comes back at 10:00 AM Cairo time; until then he answers in text.";
let voiceOutUntil = 0;
async function voiceKey(t) { return 'https://fishoo.local/' + Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(voiceName + '|' + t)))).slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('') + '.wav'; }
async function speak(t, force) {
  if ((!speakOn && !force) || !t) return;
  const my = ++vSeq; try { speechSynthesis.cancel(); } catch (e) { } vAudio.pause();
  if (user && navigator.onLine) {
    try {
      const k = voiceName + '|' + t; let url = vCache.get(k);
      let c = null, ck = null;
      if (!url) { try { c = await caches.open('fishoo-voice-v1'); ck = await voiceKey(t); const hit = await c.match(ck); if (hit) { url = URL.createObjectURL(await hit.blob()); vCache.set(k, url); } } catch (e) { } }
      if (!url) {
        if (Date.now() < voiceOutUntil) { fishTalk(t); return; }
        dispatchEvent(new CustomEvent('fishoo', { detail: 'think' }));
        const { data } = await sb.auth.getSession();
        let j = null;
        for (let a = 0; a < 2 && !(j && j.audio) && !(j && j.quota); a++) { const r = await fetch(SB_URL + '/functions/v1/voice', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ text: t }) }); j = await r.json().catch(() => ({})); }
        if (j && j.quota) { voiceOutUntil = Date.now() + 30 * 60e3; voiceNote(VOICE_LIMIT); throw new Error('quota'); }
        if (!j.audio) throw new Error(j.error || 'no audio');
        const blob = new Blob([Uint8Array.from(atob(j.audio), ch => ch.charCodeAt(0))], { type: 'audio/wav' });
        url = URL.createObjectURL(blob); vCache.set(k, url);
        if (t.length < 400) try { c = c || await caches.open('fishoo-voice-v1'); await c.put(ck || await voiceKey(t), new Response(blob, { headers: { 'Content-Type': 'audio/wav' } })); } catch (e) { } // short lines are saved, so repeated phrases cost nothing
        if (vCache.size > 30) { const f = vCache.keys().next().value; URL.revokeObjectURL(vCache.get(f)); vCache.delete(f); }
      }
      if (my !== vSeq) return;
      vAudio.src = url;
      try { await vAudio.play(); } catch (e) { voiceNote('🔈 Tap anywhere once so Fishoo can talk (your phone blocks sound until you tap).'); pendingVoice = url; fishTalk(t); return; }
      return;
    } catch (e) { if (my !== vSeq) return; }
  }
  fishTalk(t); // no other voice: if his voice can't load, he just shows the text
}
addEventListener('fishoo-say', e => fishTalk(e.detail));
syncVoiceBtn();
let fStyle = localStorage.getItem('life-fstyle') || 'friendly';
function syncStyle() { document.querySelectorAll('[data-fstyle]').forEach(b => { b.textContent = fStyle === 'pro' ? '💼 Professional' : '😄 Friendly'; b.classList.toggle('pro', fStyle === 'pro'); b.title = 'Tap to switch how Fishoo answers'; }); }
document.addEventListener('click', e => { if (!e.target.closest('[data-fstyle]')) return; fStyle = fStyle === 'pro' ? 'friendly' : 'pro'; localStorage.setItem('life-fstyle', fStyle); syncStyle(); });
syncStyle();
function syncVoiceBtn() { document.querySelectorAll('[data-voice]').forEach(b => b.textContent = '🎙 Young Fishoo'); }
document.addEventListener('click', e => { if (!e.target.closest('[data-voice]')) return; speak('أنا يانج فيشو، صوتي ده هيفضل معاك على طول. قول الحمد لله يا باشا 😄', true); });
async function askHome(text, audio) {
  const out = $('ask-out');
  out.innerHTML = '<span class="mute">Fishoo is thinking…</span>';
  const ans = await askFishoo(text, audio);
  if (!ans) { out.textContent = ''; return; }
  const heard = audio && ans.heard ? `<div class="heard">You said: “${esc(ans.heard)}”</div>` : '';
  out.innerHTML = heard + esc(ans.reply || '') + (ans.picks ? `<div class="cf-g" dir="ltr">${cards(ans.picks)}</div>` : '') + (ans.plan ? '<div class="mute" style="margin-top:6px">See it hour by hour below ↓</div>' : '') + (ans.done && ans.done.length ? '<div class="mute" style="margin-top:6px">' + ans.done.map(esc).join(' · ') + '</div>' : '');
}
$('ask-form').addEventListener('submit', e => { e.preventDefault(); const v = $('ask-in').value; $('ask-in').value = ''; if (v.trim()) askHome(v); });

let rec = null, chunks = [], recStream = null, sr = null, recTimer = null;
const setMic = (on, label) => { $('mic').classList.toggle('rec', on); $('mic').textContent = on ? '■' : '🎙'; $('ask-state').textContent = label; };
const b64of = blob => new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.readAsDataURL(blob); });
async function startRec() {
  try { speechSynthesis.cancel(); } catch (e) { }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    try {
      sr = new SR(); sr.lang = askLang; sr.interimResults = true; sr.continuous = false;
      let final = '';
      sr.onresult = e => { let t = ''; for (const r of e.results) t += r[0].transcript; final = t; $('ask-in').value = t; };
      sr.onerror = () => { };
      sr.onend = () => { setMic(false, 'Tap 🎙 and talk, or type'); sr = null; const t = final.trim(); $('ask-in').value = ''; if (t) askHome(t); };
      sr.start(); setMic(true, 'Listening… tap ■ when done'); return;
    } catch (e) { sr = null; }
  }
  if (!navigator.mediaDevices || !window.MediaRecorder) { setMic(false, 'Voice is not supported here; type instead'); return; }
  try {
    recStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    rec = new MediaRecorder(recStream, type ? { mimeType: type } : undefined); chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      recStream.getTracks().forEach(t => t.stop()); clearTimeout(recTimer);
      const blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' }); rec = null;
      setMic(false, 'Tap 🎙 and talk, or type');
      if (blob.size < 2000) return;
      askHome('', { mime: blob.type.split(';')[0], data: await b64of(blob) });
    };
    rec.start(); setMic(true, 'Recording… tap ■ when done');
    recTimer = setTimeout(() => rec && rec.state === 'recording' && rec.stop(), 60000);
  } catch (e) { setMic(false, 'Microphone blocked: allow it for this site, then try again'); }
}
$('mic').onclick = () => { if (sr) { sr.stop(); return; } if (rec && rec.state === 'recording') { rec.stop(); return; } startRec(); };
$('chat-form').addEventListener('submit', e => { e.preventDefault(); const v = $('chat-in').value; $('chat-in').value = ''; askFishoo(v); });
$('chips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) askFishoo(b.textContent); });
$('chat-clear').onclick = () => { chat = []; saveChat(); renderChat(); };
function renderOffice() {
  const h = +cairo().hm.slice(0, 2), night = h < 6 || h >= 18;
  $('win').setAttribute('fill', night ? '#1d2a4a' : '#bfe3f5');
  $('sun').setAttribute('fill', night ? '#f2f0e6' : '#ffd24a');
}
renderChat(); renderOffice(); setInterval(renderOffice, 60000);

/* ================= theme ================= */
const THEMES = ['light', 'dark', 'auto'], TNAME = { light: 'Light', dark: 'Dark', auto: 'Auto' };
function setTheme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem('life-theme', t); } catch (e) { } $('theme-btn').textContent = TNAME[t]; document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body).backgroundColor; }
$('theme-btn').onclick = () => setTheme(THEMES[(THEMES.indexOf(document.documentElement.dataset.theme) + 1) % 3]);
setTheme(document.documentElement.dataset.theme || 'light');


/* ================= meetings ================= */
function renderEvents() {
  const td = today(), now = cairo().hm;
  const E = Object.entries(S.events).filter(([, e]) => !e.done && (e.date > td || (e.date === td && (e.time || '99') >= now))).sort((a, b) => (a[1].date + a[1].time).localeCompare(b[1].date + b[1].time)).slice(0, 8);
  $('ev-list').innerHTML = E.map(([id, e]) => { const d = parse(e.date); const day = e.date === td ? 'Today' : e.date === addDays(td, 1) ? 'Tomorrow' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); return `<div class="ev"><div class="when">${esc(day)}<b>${esc(e.time || '')}</b></div><div class="tt"><b style="font-weight:500">${esc(e.title)}</b>${e.place ? `<div class="mute">${esc(e.place)}</div>` : ''}</div><button class="ghost" data-evx="${esc(id)}" aria-label="Remove">✕</button></div>`; }).join('') || '<p class="mute" style="margin:0">No meetings coming up. Tell Fishoo "I have a meeting with Dr. Sameh Sunday at 11".</p>';
  if (!$('ev-date').value) $('ev-date').value = td;
}
$('ev-add').addEventListener('submit', e => { e.preventDefault(); const t = $('ev-title').value.trim(), d = $('ev-date').value, tm = $('ev-time').value; if (!t || !d || !tm) { $('ev-title').placeholder = 'Title, date and time are needed'; return; } const before = planSnap(); setTimeout(() => planChanged(before)); put('events', uid(), { title: t, date: d, time: tm, place: $('ev-place').value.trim(), notes: '', done: false }); $('ev-title').value = ''; $('ev-time').value = ''; $('ev-place').value = ''; });
document.addEventListener('click', e => { const b = e.target.closest('[data-evx]'); if (b) { const x = S.events[b.dataset.evx]; if (x) put('events', b.dataset.evx, { ...x, done: true }); } });


/* ================= money ================= */
const CATS = ['Food', 'Transport', 'Fuel', 'University', 'Bills', 'Shopping', 'Family', 'Health', 'Sadaqa', 'Fun', 'Other'];
const CATC = { Food: '#f97316', Transport: '#3b82f6', Fuel: '#ef4444', University: '#8b5cf6', Bills: '#0ea5e9', Shopping: '#ec4899', Family: '#10b981', Health: '#14b8a6', Sadaqa: '#22c55e', Fun: '#eab308', Other: '#64748b' };
const CATI = { Food: '🍔', Transport: '🚕', Fuel: '⛽', University: '🎓', Bills: '🧾', Shopping: '🛍️', Family: '👨‍👩‍👧', Health: '💊', Sadaqa: '🤲', Fun: '🎉', Other: '📦' };
const WCOL = ['#0e9f6e', '#2563eb', '#7c3aed', '#ea580c', '#db2777', '#0891b2', '#ca8a04'];
let mCat = 'Food';
const egp = n => (Math.round((+n || 0) * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
function renderMoney() {
  if (!$('m-list')) return;
  renderWallets();
  const td = today(), mk = td.slice(0, 7);
  $('m-cats').innerHTML = CATS.map(c => `<button type="button" data-mc="${c}" class="${c === mCat ? 'on' : ''}" style="--cc:${CATC[c]}">${CATI[c]} ${c}</button>`).join('');
  if (!$('m-date').value) $('m-date').value = td;
  const all = Object.entries(S.spend).map(([id, x]) => ({ id, ...x }));
  const month = all.filter(x => String(x.date).startsWith(mk)).sort((a, b) => (b.date + (b.at || '')).localeCompare(a.date + (a.at || '')));
  const tot = month.reduce((a, x) => a + (+x.amount || 0), 0), tday = month.filter(x => x.date === td).reduce((a, x) => a + (+x.amount || 0), 0);
  const bud = +((S.moneyset.settings || {}).budget || 0);
  $('k-today').textContent = egp(tday); $('k-month').textContent = egp(tot);
  const dim = new Date(+mk.slice(0, 4), +mk.slice(5, 7), 0).getDate(), dleft = dim - +td.slice(8) + 1;
  $('k-monthsub').textContent = 'EGP · ' + month.length + ' payments';
  const B = budInfo();
  if (B) { $('k-left').textContent = egp(B.left); $('k-left').classList.toggle('over', B.left < 0); $('k-leftsub').textContent = B.left >= 0 ? `${egp(Math.floor(B.left / B.dleft))} EGP/day · ${B.dleft} days left` : 'over budget'; }
  else { $('k-left').textContent = '—'; $('k-leftsub').textContent = 'tap Overview → set up'; }
  renderBudget();
  $('m-mname').textContent = parse(td).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  let html = '', last = '';
  for (const x of month.slice(0, 120)) {
    if (x.date !== last) { last = x.date; const dt = month.filter(y => y.date === x.date).reduce((a, y) => a + (+y.amount || 0), 0); html += `<div class="dayh"><span>${x.date === td ? 'Today' : parse(x.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span><span>${egp(dt)} EGP</span></div>`; }
    html += `<div class="sp"><span class="ctag" style="--cc:${CATC[x.cat] || '#64748b'}">${CATI[x.cat] || '📦'} ${esc(x.cat)}</span><div class="tt">${esc(x.note || '')}${x.for && x.for !== 'Me' ? `<span class="ftag">for ${esc(x.for)}</span>` : ''}${x.receipt && S.docs[x.receipt] ? ` <button class="ghost" data-fopen="${esc(x.receipt)}" style="min-height:24px;padding:0 4px" aria-label="Open receipt">📎</button>` : ''}${x.from && x.from.length ? `<div class="mute" style="font-size:12px">from ${x.from.map(f => esc((S.wallets[f.w] || {}).name || '?') + (x.from.length > 1 ? ' ' + egp(f.a) : '')).join(' + ')}</div>` : ''}</div><b class="amt">${egp(x.amount)}</b><button class="ghost" data-mx="${esc(x.id)}" aria-label="Delete">✕</button></div>`;
  }
  $('m-list').innerHTML = html || '<p class="mute" style="margin:0">Nothing spent this month yet.</p>';
  const bc = {}; month.forEach(x => bc[x.cat] = (bc[x.cat] || 0) + (+x.amount || 0));
  const mx = Math.max(1, ...Object.values(bc));
  $('m-cbars').innerHTML = Object.entries(bc).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<div class="cbar"><span>${esc(c)}</span><i style="width:${v / mx * 100}%"></i><span>${egp(v)}</span></div>`).join('') || '<p class="mute" style="margin:0">Categories appear once you add spending.</p>';
  const bf = {}; month.forEach(x => { if (x.for && x.for !== 'Me') bf[x.for] = (bf[x.for] || 0) + (+x.amount || 0); });
  $('m-forbars').innerHTML = Object.keys(bf).length ? '<div class="mute" style="margin-bottom:4px">Paid for others this month</div>' + Object.entries(bf).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<div class="cbar"><span>${esc(c)}</span><i style="width:${v / Math.max(...Object.values(bf)) * 100}%;background:var(--learn)"></i><span>${egp(v)}</span></div>`).join('') : '';
  $('m-for').innerHTML = FORS.map(f => `<button type="button" data-mf="${f}" class="${f === mFor ? 'on' : ''}">${f}</button>`).join('');
  renderSubs();
  const G = Object.entries(S.goals).map(([id, g]) => ({ id, ...g })).filter(g => !g.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  $('k-saved').textContent = egp(G.filter(g => g.kind !== 'pay').reduce((a, g) => a + (+g.saved || 0), 0));
  $('g-list').innerHTML = G.map(g => { const pct = Math.min(100, Math.round((+g.saved || 0) / (+g.target || 1) * 100)); const need = Math.max(0, (+g.target || 0) - (+g.saved || 0)); const dl = g.due ? daysTo(g.due) : null; const perDay = dl && dl > 0 ? need / dl : 0;
    return `<div class="goal"><div class="top"><b style="font-weight:500">${g.kind === 'pay' ? '💳' : '🎯'} ${esc(g.name)}</b><span class="mute">${egp(g.saved)} / ${egp(g.target)} EGP</span></div><div class="tr"><b style="width:${pct}%"></b></div><div class="row" style="justify-content:space-between"><span class="mute">${g.due ? (dl < 0 ? '<span class="over">overdue</span>' : 'by ' + fmt(g.due) + (perDay ? ` · ${egp(Math.ceil(perDay))} EGP/day` : '')) : (need ? egp(need) + ' EGP to go' : 'Ready ✓')}</span><span class="row" style="gap:6px"><button data-gadd="${esc(g.id)}">+ Add money</button><button data-gdone="${esc(g.id)}">${g.kind === 'pay' ? 'Paid ✓' : 'Done ✓'}</button></span></div></div>`; }).join('') || '<p class="mute" style="margin:0">Add something you are saving for or need to pay.</p>';
}
$('m-cats').addEventListener('click', e => { const b = e.target.closest('[data-mc]'); if (b) { mCat = b.dataset.mc; renderMoney(); } });
$('m-add').addEventListener('submit', e => { e.preventDefault(); const a = +$('m-amt').value; if (!(a > 0)) { $('m-amt').focus(); return; } const sp = split(a, $('m-from').value), sid = uid(), note = $('m-note').value.trim(); put('spend', sid, { amount: a, cat: mCat, for: mFor, note, date: $('m-date').value || today(), at: new Date().toISOString(), from: sp.parts }); showSplit(sp); if (pendingRcpt) attachReceipt(sid, pendingRcpt, note); $('m-amt').value = ''; $('m-note').value = ''; });

$('g-add').addEventListener('submit', e => { e.preventDefault(); const n = $('g-name').value.trim(), t = +$('g-target').value; if (!n || !(t > 0)) return; put('goals', uid(), { name: n, kind: $('g-kind').value, target: t, saved: 0, due: $('g-due').value, done: false }); e.target.reset(); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-mx],[data-gadd],[data-gdone]'); if (!b) return;
  if (b.dataset.mx) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '?'; return; } del('spend', b.dataset.mx); }
  else if (b.dataset.gadd) { const g = S.goals[b.dataset.gadd]; if (!g) return; const row = b.closest('.goal'); if (row.querySelector('input')) return; const f = document.createElement('form'); f.className = 'row'; f.style.marginTop = '8px'; f.innerHTML = '<input type="number" min="0" step="0.01" placeholder="EGP" style="flex:1" aria-label="Amount"><button class="pri">Add</button>'; row.appendChild(f); f.querySelector('input').focus(); f.onsubmit = ev => { ev.preventDefault(); const v = +f.querySelector('input').value; if (v) put('goals', b.dataset.gadd, { ...g, saved: (+g.saved || 0) + v }); }; }
  else if (b.dataset.gdone) { const g = S.goals[b.dataset.gdone]; if (!g) return; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Sure?'; return; } put('goals', b.dataset.gdone, { ...g, done: true, doneAt: today() }); if (g.kind === 'pay') { const sp = split(+g.target || 0, 'auto'); put('spend', uid(), { amount: +g.target || 0, cat: 'Bills', note: g.name, date: today(), at: new Date().toISOString(), from: sp.parts }); } }
});


/* ================= budget: from your income, weekly or monthly ================= */
const budSet = () => (S.moneyset.settings || {});
function budRange() {
  const st = budSet(), td = today();
  if (st.period === 'week') { const sd = +(st.startDay ?? 6), d = parse(td); const back = (d.getDay() - sd + 7) % 7; const from = addDays(td, -back); return { from, to: addDays(from, 6) }; }
  const mk = td.slice(0, 7), dim = new Date(+mk.slice(0, 4), +mk.slice(5, 7), 0).getDate(); return { from: mk + '-01', to: mk + '-' + String(dim).padStart(2, '0') };
}
function budInfo() {
  const st = budSet(), bud = +st.budget || 0; if (!bud) return null;
  const { from, to } = budRange(), td = today();
  const spent = Object.values(S.spend).filter(x => x.date >= from && x.date <= to).reduce((a, x) => a + (+x.amount || 0), 0);
  const dleft = Math.max(1, daysTo(to) + 1), days = Math.round((parse(to) - parse(from)) / 864e5) + 1;
  return { bud, spent, left: bud - spent, dleft, days, from, to, period: st.period || 'month', pct: Math.min(100, spent / bud * 100), dayPct: (days - dleft + 1) / days * 100 };
}
let budEdit = false;
function renderBudget() {
  const el = $('m-budcard'); if (!el) return;
  const st = budSet(), B = budInfo();
  const incW = walletList().find(w => w.every && +w.refill > 0 && !/sav/i.test(w.name));
  if (B && !budEdit) {
    const cls = B.left < 0 ? 'over' : B.pct > B.dayPct + 10 ? 'warn' : '';
    el.innerHTML = `<div class="sec"><h2>💚 ${B.period === 'week' ? 'This week' : 'This month'}'s budget</h2><button type="button" class="ghost" id="bud-edit">Edit</button></div>
      <div class="row" style="justify-content:space-between;align-items:baseline"><span class="num" style="${B.left < 0 ? 'color:#dc2626' : ''}">${egp(B.left)} <small style="font-size:14px;color:var(--mute);font-weight:500">EGP left</small></span><span class="mute">${egp(B.spent)} of ${egp(B.bud)} spent</span></div>
      <div class="budbar ${cls}"><i style="width:${B.pct}%"></i></div>
      <div class="mute" style="font-size:12px">${fmt(B.from)} → ${fmt(B.to)}${cls === 'warn' ? ' · you are spending faster than the days are passing' : cls === 'over' ? ' · over budget, slow down 🙏' : ' · on track 👍'}</div>
      <div class="budstats"><div><small>Per day now</small><b>${egp(Math.max(0, Math.floor(B.left / B.dleft)))}</b></div><div><small>Days left</small><b>${B.dleft}</b></div><div><small>${st.savePct ? 'Saved first' : 'Income'}</small><b>${st.savePct ? st.savePct + '%' : egp(st.income || 0)}</b></div></div>`;
    return;
  }
  const inc = st.income || (incW ? +incW.refill : ''), every = st.period || (incW ? incW.every : 'week'), day = st.startDay ?? (incW ? +incW.day : 6);
  el.innerHTML = `<div class="sec"><h2>💚 Set up your budget</h2>${B ? '<button type="button" class="ghost" id="bud-cancel">Cancel</button>' : ''}</div>
    <div class="bsteps">
      <div class="bst"><b>1 · How much money do you get?</b><div class="row"><input id="bud-inc" type="number" min="0" inputmode="decimal" value="${inc}" placeholder="EGP"><select id="bud-per"><option value="week" ${every === 'week' ? 'selected' : ''}>every week</option><option value="month" ${every === 'month' ? 'selected' : ''}>every month</option></select><select id="bud-day"></select></div></div>
      <div class="bst"><b>2 · Save some first? (pay yourself first)</b><div class="row"><select id="bud-save">${[0, 5, 10, 15, 20, 25, 30].map(p => `<option value="${p}" ${+(st.savePct || 10) === p ? 'selected' : ''}>${p ? 'Save ' + p + '% into Savings 🔒' : "Don't save"}</option>`).join('')}</select></div><small class="mute">It moves automatically into your Savings wallet every time your income arrives.</small></div>
      <div class="bst"><b>3 · Your budget to spend</b><div class="row"><input id="bud-amt" type="number" min="0" inputmode="decimal" placeholder="EGP"><span class="mute" id="bud-per2"></span></div><small class="mute">Filled in for you: income minus savings. Change it if you want.</small></div>
      <button type="button" class="pri" id="bud-save-btn" style="min-height:44px">Save my budget</button>
    </div>`;
  const fillDay = () => { const per = $('bud-per').value; $('bud-day').innerHTML = per === 'week' ? WD.map((d, i) => `<option value="${i}" ${+day === i ? 'selected' : ''}>starts ${d}</option>`).join('') : '<option value="1">starts day 1</option>'; $('bud-per2').textContent = per === 'week' ? 'per week' : 'per month'; };
  const calcAmt = () => { const i = +$('bud-inc').value || 0, p = +$('bud-save').value || 0; $('bud-amt').value = i ? Math.round(i * (100 - p) / 100) : ''; };
  fillDay(); if (st.budget && budEdit) $('bud-amt').value = st.budget; else calcAmt();
  $('bud-per').onchange = fillDay; $('bud-inc').oninput = calcAmt; $('bud-save').onchange = calcAmt;
}
document.addEventListener('click', e => {
  if (e.target.id === 'bud-edit') { budEdit = true; renderBudget(); return; }
  if (e.target.id === 'bud-cancel') { budEdit = false; renderBudget(); return; }
  if (e.target.id !== 'bud-save-btn') return;
  const income = +$('bud-inc').value || 0, period = $('bud-per').value, startDay = +$('bud-day').value, savePct = +$('bud-save').value || 0, budget = +$('bud-amt').value || 0;
  if (!(budget > 0)) { $('bud-amt').focus(); return; }
  // income wallet: refills automatically and is spent from first (not locked)
  let incW = walletList().find(w => w.every && +w.refill > 0 && !/sav/i.test(w.name));
  if (income > 0) {
    if (incW) put('wallets', incW.id, { ...S.wallets[incW.id], every: period, refill: income, day: period === 'week' ? startDay : 1, protect: false });
    else { const id = uid(); put('wallets', id, { name: period === 'week' ? 'Weekly money' : 'Monthly money', start: 0, every: period, refill: income, day: period === 'week' ? startDay : 1, protect: false, created: today(), order: 0 }); incW = { id }; }
  }
  let savW = walletList().find(w => /sav/i.test(w.name));
  if (savePct && !savW) { const id = uid(); put('wallets', id, { name: 'Savings', start: 0, protect: true, created: today(), order: 9 }); savW = { id }; }
  put('moneyset', 'settings', { ...budSet(), budget, period, startDay, income, savePct, since: today(), incomeWallet: incW ? incW.id : '', saveWallet: savW ? savW.id : '' });
  budEdit = false; dispatchEvent(new CustomEvent('fishoo', { detail: 'happy' }));
});
// money tabs
let mTab = localStorage.getItem('life-mtab') || 'home';
function showMTab(t) { mTab = t; localStorage.setItem('life-mtab', t); document.querySelectorAll('#mtabs button').forEach(b => b.classList.toggle('on', b.dataset.mtab === t)); document.querySelectorAll('#mgrid>[data-mt]').forEach(p => p.classList.toggle('mt-on', p.dataset.mt === t)); }
$('mtabs').addEventListener('click', e => { const b = e.target.closest('[data-mtab]'); if (b) showMTab(b.dataset.mtab); });
showMTab(mTab);

/* ================= wallets + smart deduction ================= */
const walletList = () => Object.entries(S.wallets).filter(([, w]) => !w.archived).map(([id, w]) => ({ id, ...w })).sort((a, b) => (!!a.protect - !!b.protect) || ((a.order || 0) - (b.order || 0)) || String(a.name).localeCompare(b.name));
function balances() {
  const b = {}; for (const [id, w] of Object.entries(S.wallets)) b[id] = +w.start || 0;
  for (const x of Object.values(S.income)) if (b[x.to] !== undefined) b[x.to] += +x.amount || 0;
  for (const x of Object.values(S.spend)) for (const f of (x.from || [])) if (b[f.w] !== undefined) b[f.w] -= +f.a || 0;
  return b;
}
// smart split: everyday wallets first (fullest first), protected wallets (Savings) only if needed
function split(amount, choice) {
  const W = walletList(), b = balances(); let rem = Math.round(amount * 100) / 100; const parts = []; let short = 0, usedProtected = false;
  if (!W.length) return { parts, short: 0, none: true };
  if (choice && choice !== 'auto' && S.wallets[choice]) { parts.push({ w: choice, a: rem }); short = Math.max(0, rem - Math.max(0, b[choice])); return { parts, short, usedProtected: !!S.wallets[choice].protect }; }
  const free = W.filter(w => !w.protect).sort((x, y) => b[y.id] - b[x.id]), prot = W.filter(w => w.protect);
  for (const group of [free, prot]) for (const w of group) { if (rem <= 0) break; const take = Math.min(rem, Math.max(0, b[w.id])); if (take > 0) { parts.push({ w: w.id, a: Math.round(take * 100) / 100 }); rem = Math.round((rem - take) * 100) / 100; if (w.protect) usedProtected = true; } }
  if (rem > 0) { short = rem; const first = free[0] || W[0]; const ex = parts.find(p => p.w === first.id); if (ex) ex.a = Math.round((ex.a + rem) * 100) / 100; else parts.push({ w: first.id, a: rem }); }
  return { parts, short, usedProtected };
}
function splitHtml(sp, amount) {
  if (sp.none) return '<span class="mute">Add a wallet first (e.g. Weekly money, Savings), so I know where money comes from.</span>';
  const b = balances();
  let h = sp.parts.map(p => { const w = S.wallets[p.w] || {}; return `<div class="ln"><span>${esc(w.name)}${w.protect ? ' 🔒' : ''}</span><span>−${egp(p.a)} → <b>${egp((b[p.w] || 0) - p.a)}</b> left</span></div>`; }).join('');
  if (sp.usedProtected) h += `<div class="warn">This dips into a protected wallet (savings).</div>`;
  if (sp.short > 0) h += `<div class="warn">You're short by ${egp(sp.short)} EGP. The wallet will go negative.</div>`;
  const B = budInfo();
  if (B) h += `<div class="mute" style="margin-top:6px">${B.period === 'week' ? 'This week' : 'This month'}'s budget after this: ${egp(B.left - amount)} EGP left</div>`;
  return h;
}
let lastSplitMsg = null;
function showSplit(sp) { lastSplitMsg = sp.parts.map(p => `${egp(p.a)} from ${(S.wallets[p.w] || {}).name}`).join(' + '); setTimeout(() => lastSplitMsg = null, 6000); }
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function fillDay() { const e = $('w-every').value; $('w-day').innerHTML = e === 'week' ? WD.map((d, i) => `<option value="${i}" ${i === 6 ? 'selected' : ''}>on ${d}</option>`).join('') : e === 'month' ? Array.from({ length: 28 }, (_, i) => `<option value="${i + 1}">on day ${i + 1}</option>`).join('') : '<option value="">—</option>'; }
$('w-every').onchange = fillDay; fillDay();
$('w-toggle').onclick = () => $('w-forms').classList.toggle('hide');
function renderWallets() {
  const W = walletList(), b = balances();
  $('w-list').innerHTML = W.map((w, wi) => `<div class="w ${wSel === w.id ? 'sel' : ''}" data-w="${esc(w.id)}" role="button" tabindex="0" style="--wc:${w.protect ? '#b45309' : WCOL[wi % WCOL.length]}"><small>${esc(w.name)}${w.protect ? ' 🔒' : ''}</small><b class="${b[w.id] < 0 ? 'neg' : ''}">${egp(b[w.id])}</b><small>${w.every ? `+${egp(w.refill)} ${w.every === 'week' ? 'every ' + WD[+w.day || 0] : 'on day ' + (w.day || 1)}` : 'EGP'}</small><button class="ghost x" data-wx="${esc(w.id)}" aria-label="Remove wallet">✕</button></div>`).join('') || '<p class="mute" style="margin:0">No wallets yet. Tap “+ Wallet / income” and add e.g. Weekly money (refills every Saturday) and Savings 🔒.</p>';
  if (W.length) $('w-list').insertAdjacentHTML('beforeend', '');
  renderWalletEdit();
  const opts = W.map(w => `<option value="${esc(w.id)}">${esc(w.name)}${w.protect ? ' 🔒' : ''}</option>`).join('');
  const keep = $('m-from').value; $('m-from').innerHTML = '<option value="auto">Paid from: Auto (smart)</option>' + W.map(w => `<option value="${esc(w.id)}">Paid from: ${esc(w.name)}</option>`).join(''); if ([...$('m-from').options].some(o => o.value === keep)) $('m-from').value = keep;
  const k2 = $('i-to').value; $('i-to').innerHTML = opts; if (k2) $('i-to').value = k2;
  if (lastSplitMsg) $('m-mname').textContent = '✓ ' + lastSplitMsg;
  calc();
}
$('w-add').addEventListener('submit', e => { e.preventDefault(); const n = $('w-name').value.trim(); if (!n) return; const id = uid(); put('wallets', id, { name: n, start: +$('w-start').value || 0, every: $('w-every').value, refill: +$('w-refill').value || 0, day: $('w-day').value, protect: $('w-protect').checked, created: today(), order: Object.keys(S.wallets).length }); e.target.reset(); fillDay(); });
$('i-add').addEventListener('submit', e => { e.preventDefault(); const a = +$('i-amt').value, to = $('i-to').value; if (!(a > 0) || !to) return; put('income', uid(), { amount: a, to, note: $('i-note').value.trim(), date: today() }); e.target.reset(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-wx]'); if (!b) return; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Remove?'; return; } const w = S.wallets[b.dataset.wx]; if (w) put('wallets', b.dataset.wx, { ...w, archived: true }); });


/* ================= iman: Mustafa Hosny & Al-Shaarawy picks, du'as ================= */
const DUA_CATS = [['often', 'ﷺ', 'Said often by the Prophet', '#0f9d8f'], ['salah', '🕌', 'After prayer & sleep', '#0891b2'], ['purity', '🛡️', 'Purity & a strong heart', '#0284c7'], ['exam', '📝', 'Study & exams', '#2563eb'], ['hard', '🌧️', 'Worry & hardship', '#7c5cff'], ['forgive', '🤍', 'Forgiveness', '#e11d48'], ['life', '🌿', 'Rizq, family & life', '#d97706']];
const DUAS = [
  ['often', 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ', 'O Turner of hearts, keep my heart firm on Your religion. (The du‘a he said most often, as Umm Salamah reported.)', 'At-Tirmidhi'],
  ['often', 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ', 'Our Lord, give us good in this world and good in the Hereafter, and protect us from the Fire. (Anas: the du‘a he made most often.)', 'Al-Bukhari & Muslim'],
  ['often', 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ', 'Glory and praise be to Allah; I seek Allah’s forgiveness and turn to Him. (He said it often, as ‘Aishah reported.)', 'Muslim'],
  ['often', 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْبُخْلِ وَالْجُبْنِ، وَضَلَعِ الدَّيْنِ، وَغَلَبَةِ الرِّجَالِ', 'O Allah, I seek refuge in You from worry and grief, weakness and laziness, miserliness and cowardice, the burden of debt and being overpowered by men. (Anas heard him say it often.)', 'Al-Bukhari'],
  ['often', 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى', 'O Allah, I ask You for guidance, piety, chastity and contentment', 'Muslim'],
  ['often', 'اللَّهُمَّ أَصْلِحْ لِي دِينِيَ الَّذِي هُوَ عِصْمَةُ أَمْرِي، وَأَصْلِحْ لِي دُنْيَايَ الَّتِي فِيهَا مَعَاشِي، وَأَصْلِحْ لِي آخِرَتِي الَّتِي فِيهَا مَعَادِي، وَاجْعَلِ الْحَيَاةَ زِيَادَةً لِي فِي كُلِّ خَيْرٍ، وَاجْعَلِ الْمَوْتَ رَاحَةً لِي مِنْ كُلِّ شَرٍّ', 'O Allah, set right my religion which protects my affairs, my world in which I live, and my Hereafter to which I return; make life an increase in every good for me, and death a rest from every evil', 'Muslim'],
  ['often', 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ زَوَالِ نِعْمَتِكَ، وَتَحَوُّلِ عَافِيَتِكَ، وَفُجَاءَةِ نِقْمَتِكَ، وَجَمِيعِ سَخَطِكَ', 'O Allah, I seek refuge in You from the loss of Your blessings, the change of Your protection, Your sudden punishment and all Your anger', 'Muslim'],
  ['often', 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ عِلْمٍ لَا يَنْفَعُ، وَمِنْ قَلْبٍ لَا يَخْشَعُ، وَمِنْ نَفْسٍ لَا تَشْبَعُ، وَمِنْ دَعْوَةٍ لَا يُسْتَجَابُ لَهَا', 'O Allah, I seek refuge in You from knowledge that does not benefit, a heart that is not humble, a soul that is never satisfied and a du‘a that is not answered', 'Muslim'],
  ['often', 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ', 'O Allah, I ask You for well-being in this world and the Hereafter', 'Abu Dawud & Ibn Majah'],
  ['often', 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ', 'O Allah, help me to remember You, thank You and worship You well. (He taught it to Mu‘adh, to say after every prayer.)', 'Abu Dawud'],
  ['often', 'اللَّهُمَّ اهْدِنِي وَسَدِّدْنِي', 'O Allah, guide me and keep me on the right path', 'Muslim'],
  ['exam', 'رَبِّ اشْرَحْ لِي صَدْرِي (٢٥) وَيَسِّرْ لِي أَمْرِي (٢٦) وَاحْلُلْ عُقْدَةً مِّن لِّسَانِي (٢٧) يَفْقَهُوا قَوْلِي (٢٨)', 'My Lord, open my chest, make my task easy, and untie the knot from my tongue so they understand my words', 'Taha 20:25–28'],
  ['exam', 'اللَّهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلًا، وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلًا', 'O Allah, nothing is easy except what You make easy, and You make the difficult easy if You will', 'Ibn Hibban'],
  ['exam', 'اللَّهُمَّ انْفَعْنِي بِمَا عَلَّمْتَنِي، وَعَلِّمْنِي مَا يَنْفَعُنِي، وَزِدْنِي عِلْمًا', 'O Allah, benefit me with what You taught me, teach me what benefits me, and increase me in knowledge', 'At-Tirmidhi & Ibn Majah'],
  ['exam', 'رَبِّ زِدْنِي عِلْمًا', 'My Lord, increase me in knowledge', 'Taha 20:114'],
  ['exam', 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا', 'O Allah, I ask You for beneficial knowledge, good provision and accepted deeds. (He said it after Fajr.)', 'Ibn Majah'],
  ['exam', 'بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', 'In the name of Allah; I trust in Allah; there is no power nor strength except through Allah. (When leaving home.)', 'Abu Dawud & At-Tirmidhi'],
  ['exam', 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ', 'Allah is enough for us, and He is the best Disposer of affairs', 'Al ‘Imran 3:173'],
  ['hard', 'لَا إِلَٰهَ إِلَّا اللَّهُ الْعَظِيمُ الْحَلِيمُ، لَا إِلَٰهَ إِلَّا اللَّهُ رَبُّ الْعَرْشِ الْعَظِيمِ، لَا إِلَٰهَ إِلَّا اللَّهُ رَبُّ السَّمَاوَاتِ وَرَبُّ الْأَرْضِ وَرَبُّ الْعَرْشِ الْكَرِيمِ', 'There is no god but Allah, the Mighty, the Forbearing; no god but Allah, Lord of the Mighty Throne; no god but Allah, Lord of the heavens, the earth and the Noble Throne. (His du‘a in distress.)', 'Al-Bukhari & Muslim'],
  ['hard', 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ', 'O Ever-Living, O Sustainer, by Your mercy I seek help: set right all my affairs and do not leave me to myself for the blink of an eye', 'An-Nasa’i & Al-Hakim'],
  ['hard', 'اللَّهُمَّ رَحْمَتَكَ أَرْجُو فَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ، وَأَصْلِحْ لِي شَأْنِي كُلَّهُ، لَا إِلَٰهَ إِلَّا أَنْتَ', 'O Allah, it is Your mercy I hope for, so do not leave me to myself for the blink of an eye, and set right all my affairs; there is no god but You', 'Abu Dawud'],
  ['hard', 'لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ', 'There is no god but You, glory be to You; I have been of the wrongdoers. (The du‘a of Yunus.)', 'Al-Anbiya 21:87'],
  ['hard', 'حَسْبِيَ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ', 'Allah is enough for me; there is no god but Him; in Him I trust, and He is Lord of the Mighty Throne', 'At-Tawbah 9:129'],
  ['forgive', 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ', 'Sayyid al-Istighfar, the best way to ask forgiveness: say it in the morning and evening', 'Al-Bukhari'],
  ['forgive', 'رَبِّ اغْفِرْ لِي وَتُبْ عَلَيَّ إِنَّكَ أَنْتَ التَّوَّابُ الرَّحِيمُ', 'My Lord, forgive me and accept my repentance; You are the Accepter of repentance, the Merciful. (He was counted saying it 100 times in one sitting.)', 'Abu Dawud & At-Tirmidhi'],
  ['forgive', 'اللَّهُمَّ إِنِّي ظَلَمْتُ نَفْسِي ظُلْمًا كَثِيرًا، وَلَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ، فَاغْفِرْ لِي مَغْفِرَةً مِنْ عِنْدِكَ، وَارْحَمْنِي، إِنَّكَ أَنْتَ الْغَفُورُ الرَّحِيمُ', 'O Allah, I have wronged myself greatly and none forgives sins but You, so forgive me and have mercy on me. (He taught it to Abu Bakr.)', 'Al-Bukhari & Muslim'],
  ['forgive', 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي', 'O Allah, You pardon and love to pardon, so pardon me', 'At-Tirmidhi'],
  ['life', 'اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ، وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ', 'O Allah, let what is halal suffice me over what is haram, and make me rich by Your grace above all others', 'At-Tirmidhi'],
  ['life', 'رَّبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا', 'My Lord, have mercy on my parents as they raised me when I was small', 'Al-Isra 17:24'],
  ['life', 'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا', 'Our Lord, grant us from our spouses and children comfort for our eyes, and make us leaders of the righteous', 'Al-Furqan 25:74'],
  ['life', 'رَبِّ أَوْزِعْنِي أَنْ أَشْكُرَ نِعْمَتَكَ الَّتِي أَنْعَمْتَ عَلَيَّ وَعَلَىٰ وَالِدَيَّ وَأَنْ أَعْمَلَ صَالِحًا تَرْضَاهُ', 'My Lord, inspire me to be grateful for Your favour on me and my parents, and to do good that pleases You', 'An-Naml 27:19'],
  ['life', 'رَبَّنَا تَقَبَّلْ مِنَّا إِنَّكَ أَنْتَ السَّمِيعُ الْعَلِيمُ', 'Our Lord, accept this from us; You are the All-Hearing, the All-Knowing', 'Al-Baqarah 2:127'],
  ['often', 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْعَجْزِ وَالْكَسَلِ، وَالْجُبْنِ وَالْهَرَمِ وَالْبُخْلِ، وَأَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ، وَمِنْ فِتْنَةِ الْمَحْيَا وَالْمَمَاتِ', 'O Allah, I seek refuge in You from weakness and laziness, cowardice, old age and miserliness, and from the punishment of the grave and the trials of life and death', 'Al-Bukhari & Muslim'],
  ['often', 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ شَرِّ مَا عَمِلْتُ، وَمِنْ شَرِّ مَا لَمْ أَعْمَلْ', 'O Allah, I seek refuge in You from the evil of what I have done and the evil of what I have not done', 'Muslim'],
  ['often', 'اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنَ الْخَيْرِ كُلِّهِ عَاجِلِهِ وَآجِلِهِ، مَا عَلِمْتُ مِنْهُ وَمَا لَمْ أَعْلَمْ، وَأَعُوذُ بِكَ مِنَ الشَّرِّ كُلِّهِ عَاجِلِهِ وَآجِلِهِ، مَا عَلِمْتُ مِنْهُ وَمَا لَمْ أَعْلَمْ', 'O Allah, I ask You for all good, now and later, what I know and what I do not know, and seek refuge in You from all evil, now and later, what I know and what I do not know', 'Ibn Majah'],
  ['often', 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْجَنَّةَ، وَأَعُوذُ بِكَ مِنَ النَّارِ', 'O Allah, I ask You for Paradise and seek refuge in You from the Fire', 'Abu Dawud'],
  ['often', 'اللَّهُمَّ آتِ نَفْسِي تَقْوَاهَا، وَزَكِّهَا أَنْتَ خَيْرُ مَنْ زَكَّاهَا، أَنْتَ وَلِيُّهَا وَمَوْلَاهَا', 'O Allah, give my soul its taqwa and purify it, You are the best to purify it; You are its Guardian and Master', 'Muslim'],
  ['often', 'اللَّهُمَّ إِنِّي أَسْأَلُكَ حُبَّكَ، وَحُبَّ مَنْ يُحِبُّكَ، وَالْعَمَلَ الَّذِي يُبَلِّغُنِي حُبَّكَ', 'O Allah, I ask You for Your love, the love of those who love You, and the deeds that bring me to Your love', 'At-Tirmidhi'],
  ['forgive', 'اللَّهُمَّ اغْفِرْ لِي ذَنْبِي كُلَّهُ، دِقَّهُ وَجِلَّهُ، وَأَوَّلَهُ وَآخِرَهُ، وَعَلَانِيَتَهُ وَسِرَّهُ', 'O Allah, forgive me all my sins, small and great, first and last, open and hidden. (He said it in sujood.)', 'Muslim'],
  ['forgive', 'اللَّهُمَّ بَاعِدْ بَيْنِي وَبَيْنَ خَطَايَايَ كَمَا بَاعَدْتَ بَيْنَ الْمَشْرِقِ وَالْمَغْرِبِ', 'O Allah, put distance between me and my sins as You put distance between the East and the West', 'Al-Bukhari & Muslim'],
  ['hard', 'اللَّهُمَّ إِنِّي عَبْدُكَ، ابْنُ عَبْدِكَ، ابْنُ أَمَتِكَ، نَاصِيَتِي بِيَدِكَ، مَاضٍ فِيَّ حُكْمُكَ، عَدْلٌ فِيَّ قَضَاؤُكَ، أَسْأَلُكَ بِكُلِّ اسْمٍ هُوَ لَكَ، سَمَّيْتَ بِهِ نَفْسَكَ، أَوْ أَنْزَلْتَهُ فِي كِتَابِكَ، أَوْ عَلَّمْتَهُ أَحَدًا مِنْ خَلْقِكَ، أَوِ اسْتَأْثَرْتَ بِهِ فِي عِلْمِ الْغَيْبِ عِنْدَكَ، أَنْ تَجْعَلَ الْقُرْآنَ رَبِيعَ قَلْبِي، وَنُورَ صَدْرِي، وَجِلَاءَ حُزْنِي، وَذَهَابَ هَمِّي', 'The du‘a for worry and grief: make the Quran the spring of my heart, the light of my chest, the removal of my sadness and the end of my worry', 'Ahmad'],
  ['hard', 'اللَّهُ اللَّهُ رَبِّي، لَا أُشْرِكُ بِهِ شَيْئًا', 'Allah, Allah is my Lord; I associate nothing with Him. (For hard times.)', 'Abu Dawud'],
  ['hard', 'إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ، اللَّهُمَّ أْجُرْنِي فِي مُصِيبَتِي، وَأَخْلِفْ لِي خَيْرًا مِنْهَا', 'To Allah we belong and to Him we return. O Allah, reward me in my loss and replace it with something better', 'Muslim'],
  ['hard', 'رَبَّنَا أَفْرِغْ عَلَيْنَا صَبْرًا وَثَبِّتْ أَقْدَامَنَا', 'Our Lord, pour patience upon us and make our feet firm', 'Al-Baqarah 2:250'],
  ['hard', 'رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِن لَّدُنكَ رَحْمَةً، إِنَّكَ أَنتَ الْوَهَّابُ', 'Our Lord, do not let our hearts swerve after You have guided us, and grant us mercy from You; You are the Giver', 'Al ‘Imran 3:8'],
  ['life', 'رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِن ذُرِّيَّتِي، رَبَّنَا وَتَقَبَّلْ دُعَاءِ', 'My Lord, make me one who establishes prayer, and my children too. Our Lord, accept my du‘a', 'Ibrahim 14:40'],
  ['life', 'رَبَّنَا اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ', 'Our Lord, forgive me, my parents and the believers on the Day of Reckoning', 'Ibrahim 14:41'],
  ['life', 'رَبِّ إِنِّي لِمَا أَنزَلْتَ إِلَيَّ مِنْ خَيْرٍ فَقِيرٌ', 'My Lord, I am in need of whatever good You send down to me. (The du‘a of Musa.)', 'Al-Qasas 28:24'],
  ['life', 'رَبِّ هَبْ لِي حُكْمًا وَأَلْحِقْنِي بِالصَّالِحِينَ', 'My Lord, grant me wisdom and join me with the righteous', 'Ash-Shu‘ara 26:83'],
  ['salah', 'أَسْتَغْفِرُ اللَّهَ، أَسْتَغْفِرُ اللَّهَ، أَسْتَغْفِرُ اللَّهَ، اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ', 'I seek Allah’s forgiveness (3 times). O Allah, You are Peace and from You is peace; blessed are You, Owner of majesty and honour. (Right after the salam.)', 'Muslim'],
  ['salah', 'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ، اللَّهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ، وَلَا مُعْطِيَ لِمَا مَنَعْتَ، وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ', 'There is no god but Allah alone… O Allah, none can withhold what You give or give what You withhold. (After every prayer.)', 'Al-Bukhari & Muslim'],
  ['salah', 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ', 'O Allah, help me to remember You, thank You and worship You well. (After every prayer.)', 'Abu Dawud'],
  ['salah', 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا', 'In Your name, O Allah, I die and I live. (Before sleeping.)', 'Al-Bukhari'],
  ['salah', 'اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ', 'O Allah, protect me from Your punishment on the Day You resurrect Your servants. (Before sleeping.)', 'Abu Dawud & At-Tirmidhi'],
  ['salah', 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ', 'Praise be to Allah who gave us life after He made us die, and to Him is the return. (When waking up.)', 'Al-Bukhari'],
  ['salah', 'ذَهَبَ الظَّمَأُ، وَابْتَلَّتِ الْعُرُوقُ، وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ', 'The thirst is gone, the veins are moistened and the reward is certain, if Allah wills. (At iftar.)', 'Abu Dawud'],
  ['purity', 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ شَرِّ سَمْعِي، وَمِنْ شَرِّ بَصَرِي، وَمِنْ شَرِّ لِسَانِي، وَمِنْ شَرِّ قَلْبِي، وَمِنْ شَرِّ مَنِيِّي', 'O Allah, I seek refuge in You from the evil of my hearing, my sight, my tongue, my heart and my desire', 'Abu Dawud & At-Tirmidhi'],
  ['purity', 'اللَّهُمَّ اغْفِرْ ذَنْبِي، وَطَهِّرْ قَلْبِي، وَحَصِّنْ فَرْجِي', 'O Allah, forgive my sin, purify my heart and guard my chastity. (From the Prophet’s du‘a for a young man.)', 'Ahmad'],
  ['purity', 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى', 'O Allah, I ask You for guidance, piety, chastity and contentment', 'Muslim'],
  ['purity', 'اللَّهُمَّ مُصَرِّفَ الْقُلُوبِ صَرِّفْ قُلُوبَنَا عَلَى طَاعَتِكَ', 'O Allah, Turner of hearts, turn our hearts to Your obedience', 'Muslim'],
  ['purity', 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ', 'O Turner of hearts, keep my heart firm on Your religion', 'At-Tirmidhi'],
  ['purity', 'أَعُوذُ بِاللَّهِ السَّمِيعِ الْعَلِيمِ مِنَ الشَّيْطَانِ الرَّجِيمِ', 'I seek refuge in Allah, the All-Hearing, the All-Knowing, from the accursed Shaytan', 'Abu Dawud & At-Tirmidhi'],
];
let duaCat = 'often';
const imPlaying = { id: null };
function renderIman() {
  if (!$('v-iman')) return;
  const I = S.iman || {}, W = I.watched || {}, dates = Object.keys(I).filter(k => /^\d{4}-/.test(k)).sort(), rec = dates.length ? I[dates[dates.length - 1]] : null;
  $('im-date').textContent = rec ? (rec.date === today() ? 'Today' : fmt(rec.date)) : '';
  $('im-note').innerHTML = (rec && rec.topic ? `<span class="im-topic">موضوع اليوم: ${esc(rec.topic.ar)} · ${esc(rec.topic.en)}</span>` : '') + esc(rec && rec.note ? rec.note : (rec ? '' : 'Young Fishoo is choosing your first videos…'));
  const V = rec ? rec.videos || [] : [], DV = rec ? rec.duaVideos || [] : [];
  const card = v => `<div class="imv ${W[v.id] ? 'seen' : ''}"><div class="th" data-imp="${esc(v.id)}" style="background-image:url(https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg)"><i>▶</i>${v.len ? `<span>${esc(v.len)}</span>` : ''}</div><div class="bd"><span class="sh">${v.sheikh === 'hosny' ? 'Mustafa Hosny' : 'Sheikh Al-Shaarawy'}${v.other ? '<em class="im-other">Another topic</em>' : ''}</span><b dir="rtl">${esc(v.title)}</b>${v.why ? `<span class="why">${esc(v.why)}</span>` : ''}</div><div class="ft"><button type="button" data-imp="${esc(v.id)}">▶ Watch</button><button type="button" data-imw="${esc(v.id)}">${W[v.id] ? '✓ Watched' : 'Mark watched'}</button><a class="btn" href="https://www.youtube.com/watch?v=${esc(v.id)}" target="_blank" rel="noopener">YouTube ↗</a><button type="button" class="wa" data-imsh="${esc(v.id)}" aria-label="Share on WhatsApp">WhatsApp</button></div></div>`;
  $('im-list').innerHTML = (V.map(card).join('') || '<p class="mute">Tap a button below and Fishoo will pick videos now.</p>') + (DV.length ? `<h3 class="bh" style="grid-column:1/-1;margin-top:10px">🤲 Du'a with Mustafa Hosny & Al-Shaarawy</h3>` + DV.map(card).join('') : '');
  const all = dates.flatMap(d => [...(I[d].videos || []), ...(I[d].duaVideos || [])]), seen = Object.entries(W).sort((a, b) => String(b[1]).localeCompare(String(a[1])));
  $('im-wcount').textContent = seen.length ? seen.length + ' videos' : '';
  $('im-watched').innerHTML = seen.slice(0, 8).map(([id, d]) => { const v = all.find(x => x.id === id) || { title: id }; return `<div class="mydua"><span dir="rtl" style="font-size:15px">${esc(v.title)}</span><small class="mute">${esc(fmt(d))}</small></div>`; }).join('') || '<p class="mute" style="margin:0">Nothing yet. Watch one tonight 🤍</p>';
  const dc = DUA_CATS.find(c => c[0] === duaCat) || DUA_CATS[0];
  $('dua-list').innerHTML = `<div class="btabs">${DUA_CATS.map(([k, ic, nm, c]) => `<button type="button" data-duac="${k}" class="${k === dc[0] ? 'on' : ''}" style="--bc:${c}">${ic} ${nm}</button>`).join('')}</div><div style="--bc:${dc[3]}">` + DUAS.map((d, i) => [d, i]).filter(([d]) => d[0] === dc[0]).map(([d, i]) => `<div class="dua"><p lang="ar" dir="rtl">${d[1]}</p><small><button type="button" class="ghost duap" data-duap="${i}" aria-label="Listen">▶</button> ${esc(d[2])} · <b>${esc(d[3])}</b></small></div>`).join('') + '</div>';
  const my = ((I.duas || {}).list || []);
  $('mydua-list').innerHTML = my.map((t, i) => `<div class="mydua"><span dir="auto">${esc(t)}</span><button class="ghost" data-mydx="${i}" aria-label="Remove">✕</button></div>`).join('') || '<p class="mute" style="margin:0 0 6px">Write what you want to ask Allah for. Fishoo reminds you to say them in the last hour before Maghrib on Friday.</p>';
}
document.addEventListener('click', async e => {
  const p = e.target.closest('[data-imp]'); if (p) { const id = p.dataset.imp; imPlaying.id = id; const pl = $('im-player'); pl.classList.remove('hide'); pl.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="Video"></iframe>`; pl.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  const sh = e.target.closest('[data-imsh]'); if (sh) { // share the video on WhatsApp: title, sheikh and the YouTube link
    const R = S.iman || {}, all = Object.values(R).flatMap(d => [...((d && d.videos) || []), ...((d && d.duaVideos) || [])]), v = all.find(x => x.id === sh.dataset.imsh) || { id: sh.dataset.imsh, title: '' };
    const who = v.sheikh === 'hosny' ? 'د. مصطفى حسني' : v.sheikh === 'shaarawy' ? 'الشيخ الشعراوي' : '';
    const msg = `${v.title}${who ? '\n' + who : ''}\nhttps://www.youtube.com/watch?v=${v.id}`;
    window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank'); return; }
  const w = e.target.closest('[data-imw]'); if (w) { const W = { ...((S.iman || {}).watched || {}) }; if (W[w.dataset.imw]) delete W[w.dataset.imw]; else { W[w.dataset.imw] = today(); dispatchEvent(new CustomEvent('fishoo', { detail: 'happy' })); } put('iman', 'watched', W); return; }
  const dcb = e.target.closest('[data-duac]'); if (dcb) { duaCat = dcb.dataset.duac; renderIman(); return; }
  const x = e.target.closest('[data-mydx]'); if (x) { const L = [...(((S.iman || {}).duas || {}).list || [])]; L.splice(+x.dataset.mydx, 1); put('iman', 'duas', { list: L }); return; }
  const m = e.target.closest('[data-imm]'); if (m) {
    if (!user) return; m.disabled = true; $('im-msg').textContent = 'Fishoo is searching…';
    const callIman = async () => { let { data } = await sb.auth.getSession(); if (!data.session || data.session.expires_at * 1000 < Date.now() + 60e3) ({ data } = await sb.auth.refreshSession()); return fetch(SB_URL + '/functions/v1/iman', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ sheikh: m.dataset.imm }) }); };
    try { let r = await callIman(); if (!r.ok) { await new Promise(z => setTimeout(z, 1500)); r = await callIman(); } if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); if (!j.ok) throw new Error(j.error || 'search failed'); await pull(); const nm = m.dataset.imm === 'hosny' ? 'Mustafa Hosny' : 'Al-Shaarawy'; $('im-msg').textContent = `Added ${j.picks} new video${j.picks > 1 ? 's' : ''} at the top ✓` + (j.other ? (j.other >= j.picks ? ` ${nm} has little new on today's topic, so these are on other topics.` : ` ${j.other} on another topic.`) : ''); }
    catch (err) { const nm = m.dataset.imm === 'hosny' ? 'Mustafa Hosny' : 'Al-Shaarawy', c = err.message || ''; $('im-msg').textContent = !navigator.onLine ? 'You are offline. Connect to the internet and press again.' : c === 'all_seen' ? `You already have every ${nm} video Fishoo found for today. New ones come tomorrow after Fajr.` : c === 'youtube_down' ? 'YouTube is not answering Fishoo right now. Try again later.' : /^HTTP 401/.test(c) ? 'Please sign in again, then press the button.' : `Fishoo could not finish the search (${c || 'no connection'}). Press again.`; }
    m.disabled = false;
  }
});
$('mydua-add').addEventListener('submit', e => { e.preventDefault(); const t = $('mydua-in').value.trim(); if (!t) return; put('iman', 'duas', { list: [...(((S.iman || {}).duas || {}).list || []), t] }); e.target.reset(); });

/* du'a recitation: one calm voice, recorded once and kept forever */
window.DUAURL = t => duaUrl(t);
async function duaUrl(text) {
  // recorded once in one calm voice, then kept on this device forever
  const key = 'https://dua.local/' + Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))).slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('') + '.wav';
  let c = null; try { c = await caches.open('dua-audio-v2'); const hit = await c.match(key); if (hit) return URL.createObjectURL(await hit.blob()); } catch (e) { }
  const { data } = await sb.auth.getSession();
  let j = null;
  for (let a = 0; a < 2 && !(j && j.audio) && !(j && j.quota); a++) { const r = await fetch(SB_URL + '/functions/v1/voice', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ text, mode: 'dua' }) }); j = await r.json().catch(() => ({})); }
  if (j && j.quota) voiceNote("🔇 The free recitation voice is used up for today. Du'as you already played still work; new ones come back at 10:00 AM Cairo time.");
  if (!j || !j.audio) throw new Error((j && j.error) || 'no audio');
  const blob = new Blob([Uint8Array.from(atob(j.audio), ch => ch.charCodeAt(0))], { type: 'audio/wav' });
  try { c && await c.put(key, new Response(blob, { headers: { 'Content-Type': 'audio/wav' } })); } catch (e) { }
  return URL.createObjectURL(blob);
}
function playDuas(list, start) {
  if (!window.PLAYER || !user) return;
  const cat = DUA_CATS.find(c => c[0] === duaCat) || DUA_CATS[0];
  window.PLAYER.play({ owner: 'duas', index: start || 0, tracks: list.map(d => ({ title: d[2].length > 60 ? d[2].slice(0, 58) + '…' : d[2], artist: 'أدعية · ' + cat[2], resolve: async () => ({ src: await duaUrl(d[1]), title: d[2].slice(0, 60), artist: 'أدعية · ' + d[3] }) })), go: () => { location.hash = '#iman'; } });
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-duap]'); if (b) { const list = DUAS.filter(d => d[0] === duaCat), d = DUAS[+b.dataset.duap]; playDuas(list, Math.max(0, list.indexOf(d))); return; }
  if (e.target.id === 'dua-playall') playDuas(DUAS.filter(d => d[0] === duaCat), 0);
});

/* ================= Friday: Jumu'ah, Al-Kahf, salawat, the last hour ================= */
function friDate() {
  const now = new Date(), td = today(), wd = parse(td).getDay();
  if (wd === 5) { const mg = times(td).find(x => x.k === 'maghrib').t; return now < mg ? td : null; }
  if (wd === 4) { const mg = times(td).find(x => x.k === 'maghrib').t; return now >= mg ? addDays(td, 1) : null; }
  return null;
}
const FRI = [['Ghusl', 'غُسل الجمعة والطيب', 'Shower, wear clean clothes and perfume'], ['Early', 'التبكير إلى صلاة الجمعة', ''], ['Kahf', 'قراءة سورة الكهف', 'From Thursday Maghrib until Friday Maghrib'], ['Salawat', 'الإكثار من الصلاة على النبي ﷺ', 'Aim for 100 or more'], ['DuaHour', 'الدعاء في آخر ساعة قبل المغرب', '']];
function renderFriday() {
  const el = $('fri-card'); if (!el) return; const fd = friDate(); el.classList.toggle('hide', !fd); if (!fd) return;
  const T = times(fd), dh = T.find(x => x.k === 'dhuhr').t, mg = T.find(x => x.k === 'maghrib').t, done = (S.prayed[fd] || {}), sal = ((S.tasbeeh || {})[fd] || {}).by || {};
  const sub = { Early: `Jumu'ah ${hm12(dh)} · be at the mosque early`, DuaHour: `From ${hm12(new Date(mg - 36e5))} until Maghrib ${hm12(mg)}` };
  const btn = { Kahf: '<button type="button" data-frk>📖 Read</button>', Salawat: `<button type="button" data-frs>📿 ${sal.salat || 0}</button>`, DuaHour: '<button type="button" data-frd>🤲 Du\'as</button>' };
  el.innerHTML = `<div class="sec"><h2>${fd === today() ? 'جمعة مباركة 🤍' : 'غدًا الجمعة 🕌'}</h2><span class="mute">${FRI.filter(f => done[f[0]]).length}/${FRI.length}</span></div>` + FRI.map(([k, ar, en]) => `<div class="fr"><input type="checkbox" data-frx="${k}" ${done[k] ? 'checked' : ''} aria-label="${esc(ar)}"><div class="tt"><b dir="rtl" style="font-family:Amiri,serif;font-size:17px">${esc(ar).replace('ﷺ', '<span class="saw">ﷺ</span>')}</b><small>${esc(sub[k] || en)}</small></div>${btn[k] || ''}</div>`).join('');
}
document.addEventListener('click', e => {
  const x = e.target.closest('[data-frx]'); if (x) { const fd = friDate(); if (!fd) return; put('prayed', fd, { ...(S.prayed[fd] || {}), [x.dataset.frx]: x.checked }); return; }
  if (e.target.closest('[data-frk]')) { window.QURAN && window.QURAN.open(293); return; }
  if (e.target.closest('[data-frs]')) { window.TASBEEH && window.TASBEEH.go('salat', 100); return; }
  if (e.target.closest('[data-frd]')) { location.hash = '#iman'; setTimeout(() => $('mydua-list').scrollIntoView({ behavior: 'smooth' }), 200); }
});
setInterval(() => { try { renderFriday(); } catch (e) { } }, 60000);

/* ================= Monday & Thursday fasting ================= */
function fastDate() {
  const now = new Date(), td = today(), wd = parse(td).getDay(), T = times(td);
  if ((wd === 1 || wd === 4) && now < T.find(x => x.k === 'maghrib').t) return { d: td, today: true };
  if ((wd === 0 || wd === 3) && now >= T.find(x => x.k === 'isha').t) return { d: addDays(td, 1), today: false };
  return null;
}
function renderFast() {
  const el = $('fast-card'); if (!el) return; const f = fastDate(); el.classList.toggle('hide', !f); if (!f) return;
  const T = times(f.d), fj = T.find(x => x.k === 'fajr').t, mg = T.find(x => x.k === 'maghrib').t, p = S.prayed[f.d] || {};
  const day = parse(f.d).getDay() === 1 ? 'الاثنين' : 'الخميس';
  el.innerHTML = `<div class="sec"><h2>${f.today ? 'صيام ' + day + ' 🌙' : 'غدًا صيام ' + day + ' 🌙'}</h2><span class="mute">Suhoor before ${hm12(fj)} · Iftar ${hm12(mg)}</span></div>
    <div class="fr"><input type="checkbox" data-fastx="Fast" ${p.Fast ? 'checked' : ''} aria-label="Fasting"><div class="tt"><b dir="rtl" style="font-family:Amiri,serif;font-size:17px">${f.today ? 'أنا صائم اليوم' : 'نويت صيام الغد إن شاء الله'}</b><small>The deeds are shown to Allah on Monday and Thursday, and the Prophet ﷺ loved that his deeds were shown while he was fasting (At-Tirmidhi).</small></div></div>
    <div class="fr"><div class="tt"><small>Iftar du‘a</small><b dir="rtl" style="font-family:Amiri,serif;font-size:17px">ذَهَبَ الظَّمَأُ، وَابْتَلَّتِ الْعُرُوقُ، وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ</b></div></div>`;
}
document.addEventListener('click', e => { const x = e.target.closest('[data-fastx]'); if (!x) return; const f = fastDate(); if (!f) return; put('prayed', f.d, { ...(S.prayed[f.d] || {}), Fast: x.checked }); });

/* ================= Taharah: a private streak, with mercy ================= */
const TH_MS = [1, 3, 7, 14, 21, 30, 40, 60, 90, 120, 180, 270, 365];
const thSet = () => (S.taharah || {}).settings || null;
function thStreak() {
  const st = thSet(); if (!st || !st.start) return null;
  const slips = (st.slips || []).slice().sort(), last = slips.length ? slips[slips.length - 1] : null;
  const from = last && last >= st.start ? addDays(last, 1) : st.start;
  const days = Math.max(0, daysTo(today()) - daysTo(from));
  return { days, from, best: Math.max(+st.best || 0, days), slips };
}
let thSos = null;
function renderTaharah() {
  if (!$('v-taharah')) return;
  const st = thSet(), k = thStreak();
  if (!k) {
    $('th-hero').innerHTML = `<h2>🛡️ Taharah</h2><p>A private page to help you stay pure and close to Allah. Only you see it; reminders never show what it is about.</p><div class="th-btns"><button type="button" class="sos" id="th-start">Start my streak today</button></div>`;
  } else {
    const next = TH_MS.find(m => m > k.days) || (Math.ceil((k.days + 1) / 100) * 100), prev = [...TH_MS].reverse().find(m => m <= k.days) || 0;
    const pct = Math.min(100, (k.days - prev) / (next - prev) * 100), R = 2 * Math.PI * 50, ringPct = Math.min(1, k.days / next);
    $('th-hero').innerHTML = `<div class="top"><div class="th-ring"><svg viewBox="0 0 118 118"><circle class="bg" cx="59" cy="59" r="50"/><circle class="fg" cx="59" cy="59" r="50" style="stroke-dasharray:${R};stroke-dashoffset:${R * (1 - ringPct)}"/></svg><b>${k.days}</b><small>${k.days === 1 ? 'day' : 'days'}</small></div><div><h2>${k.days ? 'ما شاء الله، استمر 🤍' : 'Day one. Allah loves those who come back to Him'}</h2><p dir="rtl" style="font-family:Amiri,serif;font-size:18px">إِنَّ اللَّهَ يُحِبُّ التَّوَّابِينَ وَيُحِبُّ الْمُتَطَهِّرِينَ</p><p style="font-size:12px">Al-Baqarah 2:222</p></div></div>
      <div class="th-bar"><i style="width:${pct}%"></i></div><div class="th-ms"><span>${prev} days</span><span>Next: ${next} days · ${next - k.days} to go</span></div>
      <div class="th-btns"><button type="button" class="sos" id="th-sos-btn">🆘 I have an urge right now</button><button type="button" class="slip" id="th-slip">I slipped</button></div>`;
  }
  $('th-best').textContent = k ? `Best: ${k.best} days` : '';
  const days = []; for (let i = 29; i >= 0; i--) { const d = addDays(today(), -i); const c = k && d >= (st.start) ? ((k.slips || []).includes(d) ? 's' : 'c') : ''; days.push(`<i class="${c} ${i === 0 ? 't' : ''}" title="${d}"></i>`); }
  $('th-days').innerHTML = days.join('');
  if (!thSos) $('th-sos').innerHTML = `<div class="sec"><h2>🆘 When an urge comes</h2></div><p style="margin:0 0 8px">Urges rise and then fade, usually within 10–20 minutes. Don't fight it alone in the room: move. Tap the button above and follow the steps until the timer ends.</p>`;
  $('th-q').innerHTML = `<div class="sec"><h2>📖 Remember</h2></div>
    <blockquote><p>قُل لِّلْمُؤْمِنِينَ يَغُضُّوا مِنْ أَبْصَارِهِمْ وَيَحْفَظُوا فُرُوجَهُمْ، ذَٰلِكَ أَزْكَىٰ لَهُمْ</p><small>An-Nur 24:30 · it is purer for them</small></blockquote>
    <blockquote><p>وَمَنْ يَسْتَعْفِفْ يُعِفَّهُ اللَّهُ</p><small>Whoever seeks to be chaste, Allah will make him chaste · Al-Bukhari & Muslim</small></blockquote>
    <blockquote><p>يَا مَعْشَرَ الشَّبَابِ… وَمَنْ لَمْ يَسْتَطِعْ فَعَلَيْهِ بِالصَّوْمِ فَإِنَّهُ لَهُ وِجَاءٌ</p><small>Fasting protects you: that is why Monday and Thursday fasting is on your Today page · Al-Bukhari & Muslim</small></blockquote>
    <blockquote><p>قُلْ يَا عِبَادِيَ الَّذِينَ أَسْرَفُوا عَلَىٰ أَنفُسِهِمْ لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ، إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا</p><small>Az-Zumar 39:53 · never despair, whatever happened</small></blockquote>
    <button type="button" onclick="location.hash='#iman-purity'">🛡️ Du'as for purity</button>`;
  $('th-tips').innerHTML = ['Phone out of the bedroom at night, and in bed only to sleep.', 'Turn on content limits: iPhone Settings → Screen Time → Content & Privacy → App Store/Web Content → Limit Adult Websites.', 'Sleep with wudu and say your sleep adhkar.', 'Never stay alone and idle late at night: that is the danger time.', 'Lower your gaze the first second, before the thought grows.', 'Fast Monday and Thursday, exercise, and keep good company.', 'If you slip: ghusl, wudu, two rak‘ahs, sincere istighfar, and start again the same day. Shaytan wants you to give up, Allah wants you to come back.', 'If it ever feels out of your control, talking to someone you trust or a counsellor really helps. That is strength, not weakness.'].map(t => `<li>${esc(t)}</li>`).join('');
}
function thSosRender() {
  const left = Math.max(0, Math.round((thSos.end - Date.now()) / 1000)), m = Math.floor(left / 60), sec = String(left % 60).padStart(2, '0');
  const steps = ['Leave the room now, go where there are people', 'Make wudu with cold water', 'Pray two rak‘ahs', 'Say أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ and do 100 tasbeeh', 'Call or message a friend, or go for a walk'];
  $('th-sos').innerHTML = `<div class="sec"><h2>🆘 Stay strong, ya Ibrahim</h2><button type="button" class="ghost" id="th-sos-x">Close</button></div><div class="th-timer">${left ? m + ':' + sec : 'You won 🤍'}</div><p class="mute" style="margin:0">${left ? 'Do these until the timer ends. The urge will pass.' : 'الحمد لله. That is one more victory Allah wrote for you.'}</p><div class="th-steps">${steps.map((t, i) => `<label><input type="checkbox" ${thSos.done[i] ? 'checked' : ''} data-thstep="${i}"> ${esc(t)}</label>`).join('')}</div><div class="row"><button type="button" onclick="window.TASBEEH&&TASBEEH.go('istighfar',100)">📿 Istighfar</button><button type="button" onclick="location.hash='#iman-purity'">🛡️ Du'as</button></div>`;
  if (!left) { clearInterval(thSos.t); }
}
document.addEventListener('click', e => {
  const id = e.target.id;
  if (id === 'th-start') { put('taharah', 'settings', { start: today(), slips: [], best: 0 }); return; }
  if (id === 'th-sos-btn') { if (thSos) clearInterval(thSos.t); thSos = { end: Date.now() + 10 * 60000, done: {} }; thSos.t = setInterval(thSosRender, 1000); thSosRender(); $('th-sos').scrollIntoView({ behavior: 'smooth' }); return; }
  if (id === 'th-sos-x') { clearInterval(thSos.t); thSos = null; renderTaharah(); return; }
  const stp = e.target.closest('[data-thstep]'); if (stp && thSos) { thSos.done[stp.dataset.thstep] = stp.checked; return; }
  if (id === 'th-slip') {
    const b = e.target; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to confirm'; return; }
    const st = thSet(), k = thStreak(); put('taharah', 'settings', { ...st, slips: [...(st.slips || []), today()].slice(-200), best: Math.max(+st.best || 0, k ? k.days : 0) });
    $('th-sos').innerHTML = `<div class="sec"><h2>🤍 Come back, Allah is waiting</h2></div><p dir="rtl" style="font-family:Amiri,serif;font-size:19px;margin:4px 0">لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ</p><ol style="margin:6px 0;padding-left:18px;line-height:1.8"><li>Ghusl, then wudu</li><li>Pray two rak‘ahs of tawbah</li><li>Sincere istighfar, with regret and a real intention not to return</li><li>Find what led to it and close that door</li><li>Start again today. Your best streak is kept: ${Math.max(+st.best || 0, k ? k.days : 0)} days</li></ol><button type="button" onclick="window.TASBEEH&&TASBEEH.go('istighfar',100)">📿 Start istighfar</button>`;
    thSos = { end: 0, done: {}, t: 0 };
    return;
  }
});

/* ================= study sheet: explain · plan · quiz any research item ================= */
let curBrief = null, bsItem = null, bsMode = 'explain', bsBusy = {};
const KIND = { projects: 'project idea', ai: 'article', courses: 'course', temsah: 'idea', papers: 'paper', videos: 'video' };
const hashId = t => { let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) | 0; return 'st' + (h >>> 0).toString(36); };
function bsFrom(key) {
  const [sec, i] = key.split(':'), x = ((curBrief || {})[sec] || [])[+i]; if (!x) return null;
  const title = x.title || x.name;
  const extra = sec === 'projects' ? [x.what, (x.steps || []).join('; '), x.for].filter(Boolean).join(' ') : sec === 'temsah' ? [x.what, x.how && 'How: ' + x.how, x.payoff && 'Payoff: ' + x.payoff].filter(Boolean).join(' ') : sec === 'ai' ? (x.action ? 'Suggested action: ' + x.action : '') : sec === 'courses' ? [x.provider, x.level, x.cost].filter(Boolean).join(', ') : sec === 'papers' ? [x.where, x.year].filter(Boolean).join(', ') : x.channel || '';
  return { id: hashId(sec + '|' + title), kind: KIND[sec], sec, title, link: x.link || '', why: x.why || '', extra, cost: x.cost || '' };
}
function bsOpen(it) {
  bsItem = it; $('bs').classList.remove('hide'); document.body.style.overflow = 'hidden';
  $('bs-kind').textContent = { 'project idea': 'Build with AI', article: 'AI news', course: 'Course', idea: 'Idea for El Temsah', paper: 'Research paper', video: 'Video' }[it.kind] || '';
  $('bs-title').textContent = it.title;
  $('bs-open').classList.toggle('hide', !it.link); if (it.link) { $('bs-open').href = it.link; $('bs-open').textContent = it.kind === 'video' ? 'Watch on YouTube ↗' : it.kind === 'course' ? 'Open course ↗' : it.kind === 'paper' ? 'Read the paper ↗' : 'Open original ↗'; }
  $('bs-wish').classList.toggle('hide', it.kind !== 'course');
  const st = S.study[it.id] || {}; bsShow(st.quiz && !st.explain ? 'quiz' : st.plan && !st.explain ? 'plan' : 'explain');
}
function bsClose() { $('bs').classList.add('hide'); document.body.style.overflow = ''; bsItem = null; }
async function bsFetch(mode, fresh) {
  const it = bsItem; if (!it) return;
  const st = S.study[it.id] || {};
  if (st[mode] && !fresh) return bsShow(mode);
  if (bsBusy[it.id + mode]) return; bsBusy[it.id + mode] = 1;
  $('bs-body').innerHTML = `<div class="bs-load"><i></i>${{ explain: 'Fishoo is reading it for you…', plan: 'Fishoo is planning it…', quiz: 'Fishoo is writing your quiz…' }[mode]}${it.link && (it.kind === 'paper' || it.kind === 'video') ? ' (up to a minute)' : ''}</div>`;
  dispatchEvent(new CustomEvent('fishoo', { detail: 'think' }));
  try {
    const { data } = await sb.auth.getSession();
    const r = await fetch(SB_URL + '/functions/v1/study', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ mode, item: { kind: it.kind, title: it.title, link: it.link, why: it.why, extra: it.extra } }) });
    const j = await r.json(); if (!j.ok) throw new Error(j.error || 'failed');
    const cur = S.study[it.id] || { title: it.title, kind: it.kind, link: it.link, added: today() };
    put('study', it.id, { ...cur, [mode]: j, ...(mode === 'quiz' ? { answers: {} } : {}) });
    dispatchEvent(new CustomEvent('fishoo', { detail: 'happy' }));
  } catch (e) { if (bsItem === it && bsMode === mode) $('bs-body').innerHTML = `<p class="mute">Fishoo couldn't do that right now${navigator.onLine ? '' : ' (you are offline)'}. Try again in a minute.</p><button type="button" data-bre="${mode}">Try again</button>`; dispatchEvent(new CustomEvent('fishoo', { detail: 'idle' })); delete bsBusy[it.id + mode]; return; }
  delete bsBusy[it.id + mode];
  if (bsItem === it && bsMode === mode) bsShow(mode);
}
const readTxt = r => r === 'pdf' ? 'Fishoo read the full paper.' : r === 'video' ? 'Fishoo watched the video.' : r === 'page' ? 'Fishoo read the page.' : "Fishoo couldn't open the original, so this is from the summary and his own knowledge.";
function bsShow(mode) {
  bsMode = mode; document.querySelectorAll('#bs-tabs button').forEach(b => b.classList.toggle('on', b.dataset.bm === mode));
  const it = bsItem; if (!it) return; const st = S.study[it.id] || {}, d = st[mode];
  if (!d) return bsFetch(mode);
  let h = '';
  if (mode === 'explain') h = `<p>${esc(d.summary)}</p>${(d.keyPoints || []).length ? `<h4>Key points</h4><ul>${d.keyPoints.map(k => `<li>${esc(k)}</li>`).join('')}</ul>` : ''}${d.forYou ? `<h4>For you</h4><p>${esc(d.forYou)}</p>` : ''}${(d.terms || []).length ? `<h4>Terms</h4><ul>${d.terms.map(t => `<li><b>${esc(t.t)}</b>: ${esc(t.d)}</li>`).join('')}</ul>` : ''}${d.next ? `<h4>Next step</h4><p>${esc(d.next)}</p>` : ''}`;
  if (mode === 'plan') { const added = st.planAdded; h = `${d.goal ? `<p><b>Goal:</b> ${esc(d.goal)}</p>` : ''}${(d.steps || []).map((s, i) => `<div class="bs-step"><span class="mute">${i + 1}</span><div><b>${esc(s.title)}</b><small>${esc(s.how || '')} · ${s.mins} min</small></div><span class="d">${s.date ? esc(fmt(s.date)) : ''}</span></div>`).join('')}${d.done ? `<p class="mute" style="margin-top:8px">Done when: ${esc(d.done)}</p>` : ''}<div class="row" style="margin-top:12px"><button type="button" class="pri" id="bs-addplan" ${added ? 'disabled' : ''}>${added ? '✓ Added to your tasks' : 'Add these to my tasks'}</button><button type="button" class="ghost" data-bre="plan">New plan</button></div>`; }
  if (mode === 'quiz') {
    const A = st.answers || {}, Q = d.questions || [], n = Object.keys(A).length, ok = Q.filter((q, i) => A[i] === +q.answer).length;
    h = Q.map((q, i) => `<div class="qz"><p>${i + 1}. ${esc(q.q)}</p>${q.options.map((o, k) => `<button type="button" data-qa="${i}:${k}" class="${A[i] !== undefined ? (k === +q.answer ? 'ok' : k === A[i] ? 'bad' : '') : ''}" ${A[i] !== undefined ? 'disabled' : ''}>${esc(o)}</button>`).join('')}${A[i] !== undefined ? `<div class="why">${A[i] === +q.answer ? '✅ Correct. ' : '❌ Not quite. '}${esc(q.why || '')}</div>` : ''}</div>`).join('') + (n === Q.length && Q.length ? `<div class="qz-score">Score: ${ok}/${Q.length} ${ok === Q.length ? '🏆 ممتاز يا باشمهندس! الحمد لله' : ok >= Q.length * .7 ? '👏 Very good, الحمد لله' : '📖 Read it again and retry, you got this'}</div>` : `<p class="mute">${n}/${Q.length} answered</p>`) + `<button type="button" class="ghost" data-bre="quiz">New questions</button>`;
  }
  if (d.read) h += `<div class="bs-note">${esc(readTxt(d.read))}${d.note ? ' ' + esc(d.note) : ''}</div>`;
  $('bs-body').innerHTML = h;
}
document.addEventListener('click', e => {
  const bi = e.target.closest('[data-bi]'); if (bi) { const it = bsFrom(bi.dataset.bi); if (it) bsOpen(it); return; }
  if (e.target.id === 'bs' || e.target.closest('#bs-x')) return bsClose();
  if (!bsItem || !e.target.closest('#bs')) return;
  const t = e.target.closest('[data-bm]');
  if (t) { const m = t.dataset.bm;
    if (m === 'wish') { const ex = Object.values(S.wish).some(w => !w.done && w.name === bsItem.title); if (!ex) put('wish', uid(), { name: bsItem.title, link: bsItem.link, cost: bsItem.cost, why: bsItem.why, added: today(), done: false }); t.textContent = '✓ I\'ll remind you every 2 days'; return; }
    if (m === 'ask') { const it = bsItem; bsClose(); location.hash = '#office'; setTimeout(() => { const i = $('chat-in'); i.value = `About “${it.title}”: `; i.focus(); }, 300); return; }
    return bsShow(m); }
  const re = e.target.closest('[data-bre]'); if (re) return bsFetch(re.dataset.bre, true);
  const qa = e.target.closest('[data-qa]'); if (qa) { const [i, k] = qa.dataset.qa.split(':').map(Number); const st = S.study[bsItem.id]; if (!st || (st.answers || {})[i] !== undefined) return; const answers = { ...(st.answers || {}), [i]: k }; const Q = st.quiz.questions; const fin = Object.keys(answers).length === Q.length; put('study', bsItem.id, { ...st, answers, ...(fin ? { score: Q.filter((q, j) => answers[j] === +q.answer).length + '/' + Q.length, quizAt: today() } : {}) }); bsShow('quiz'); return; }
  if (e.target.id === 'bs-addplan') { const st = S.study[bsItem.id]; if (!st || st.planAdded) return; (st.plan.steps || []).forEach((s, i) => put('tasks', uid(), { title: s.title, project: '', date: s.date || addDays(today(), i + 1), time: '', done: false, from: bsItem.title })); put('study', bsItem.id, { ...st, planAdded: today() }); bsShow('plan'); }
});
addEventListener('keydown', e => { if (e.key === 'Escape' && bsItem) bsClose(); if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-bi]')) { e.preventDefault(); e.target.click(); } });

/* ================= "want to subscribe" list (reminder every 2 days) ================= */
function renderWish() {
  const el = $('wish-list'); if (!el) return;
  const L = Object.entries(S.wish).filter(([, w]) => !w.done).map(([id, w]) => ({ id, ...w })).sort((a, b) => String(a.added).localeCompare(String(b.added)));
  el.innerHTML = L.map(w => `<div class="wishi"><div class="tt"><b style="font-weight:500">${w.link ? `<a href="${esc(w.link)}" target="_blank" rel="noopener">${esc(w.name)}</a>` : esc(w.name)}</b><small>${esc([w.cost, 'added ' + fmt(w.added)].filter(Boolean).join(' · '))}</small></div><button type="button" data-wdone="${esc(w.id)}">✓ Subscribed</button><button class="ghost" data-wishx="${esc(w.id)}" aria-label="Remove">✕</button></div>`).join('') || '<p class="mute" style="margin:0 0 6px">Things you want to subscribe to. I remind you every 2 days until you do it or remove it.</p>';
}
$('wish-add').addEventListener('submit', e => { e.preventDefault(); const n = $('wish-name').value.trim(); if (!n) return; put('wish', uid(), { name: n, cost: $('wish-cost').value.trim(), added: today(), done: false }); e.target.reset(); });
document.addEventListener('click', e => {
  const d = e.target.closest('[data-wdone]'); if (d) { const w = S.wish[d.dataset.wdone]; if (w) put('wish', d.dataset.wdone, { ...w, done: true, doneAt: today() }); return; }
  const x = e.target.closest('[data-wishx]'); if (x) { if (!x.dataset.sure) { x.dataset.sure = 1; x.textContent = 'Remove?'; return; } del('wish', x.dataset.wishx); }
});

/* ================= university: timetable, meetings, what to study ================= */
const UDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const UTYPES = { Lecture: '#d6336c', Tutorial: '#7c5cff', Lab: '#0f9d8f', Seminar: '#ef6c1a', Other: '#64748b' };
const t12 = t => { if (!/^\d{2}:\d{2}$/.test(t || '')) return t || ''; let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; };
const uAll = k => Object.entries(S.uni || {}).filter(([id, x]) => id !== 'settings' && x && x.kind === k).map(([id, x]) => ({ id, ...x }));
const uHols = () => ((S.uni || {}).settings || {}).holidays || [];
const uHolOn = d => uHols().find(h => h.from <= d && d <= h.to);
const uMods = () => [...new Set([...uAll('class'), ...uAll('study')].map(x => x.module).filter(Boolean))].sort();
let uKind = 'class';
function uFormHtml(k) {
  const mods = `<datalist id="u-mods">${uMods().map(m => `<option value="${esc(m)}">`).join('')}</datalist>`;
  if (k === 'class') return `<input id="uf-mod" list="u-mods" placeholder="Module (e.g. KH6002ME CFD)" class="full" required>${mods}
    <select id="uf-type">${Object.keys(UTYPES).map(t => `<option>${t}</option>`).join('')}</select>
    <select id="uf-day">${UDAYS.map((d, i) => `<option value="${i}">${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i]}</option>`).join('')}</select>
    <label>Starts<input id="uf-start" type="time" value="09:00" required></label><label>Ends<input id="uf-end" type="time" value="11:00"></label>
    <input id="uf-room" placeholder="Room (e.g. B204)"><input id="uf-who" placeholder="Lecturer / TA">`;
  if (k === 'meet') return `<input id="uf-title" placeholder="What? (e.g. TIKAH meeting with Dr. Sameh)" class="full" required>
    <label>Date<input id="uf-date" type="date" value="${today()}" required></label><label>Time<input id="uf-time" type="time" value="10:00" required></label>
    <input id="uf-place" placeholder="Where? (office, Teams…)"><input id="uf-with" placeholder="With who?">
    <input id="uf-notes" placeholder="What to bring / prepare" class="full">`;
  return `<input id="uf-mod" list="u-mods" placeholder="Module" required>${mods}<input id="uf-topic" placeholder="${k === 'due' ? 'What? (Coursework 2, Final exam…)' : 'Topic (e.g. Week 3: turbulence models)'}" required>
    ${k === 'due' ? `<select id="uf-dtype"><option>Coursework</option><option>Exam</option><option>Quiz</option><option>Presentation</option></select>` : `<input id="uf-mins" type="number" min="5" step="5" placeholder="Minutes needed">`}
    <label>${k === 'due' ? 'Due date' : 'Study by'}<input id="uf-due" type="date"></label>${k === 'due' ? `<label>Exam time (optional)<input id="uf-time" type="time"></label><p class="mute full" style="margin:0;font-size:12px">For exams I send you du'as the night before, the morning of the exam and 30 minutes before it.</p>` : ''}`;
}
function uSetKind(k) { uKind = k; document.querySelectorAll('#u-kind button').forEach(b => b.classList.toggle('on', b.dataset.k === k)); $('u-form').innerHTML = uFormHtml(k); }
$('u-kind').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (b) uSetKind(b.dataset.k); });
uSetKind('class');
$('u-add').addEventListener('submit', e => {
  e.preventDefault(); const v = id => ($(id) || {}).value || '';
  if (uKind === 'class') put('uni', uid(), { kind: 'class', module: v('uf-mod').trim(), type: v('uf-type'), day: +v('uf-day'), start: v('uf-start'), end: v('uf-end'), room: v('uf-room').trim(), who: v('uf-who').trim() });
  else if (uKind === 'meet') put('uni', uid(), { kind: 'meet', title: v('uf-title').trim(), date: v('uf-date'), time: v('uf-time'), place: v('uf-place').trim(), with: v('uf-with').trim(), notes: v('uf-notes').trim(), done: false });
  else put('uni', uid(), { kind: 'study', module: v('uf-mod').trim(), topic: v('uf-topic').trim(), type: uKind === 'due' ? v('uf-dtype') : 'Study', mins: +v('uf-mins') || 0, due: v('uf-due'), time: v('uf-time'), done: false });
  uSetKind(uKind);
});
$('u-hol-t').onclick = () => $('u-holf').classList.toggle('hide');
$('u-holf').addEventListener('submit', e => { e.preventDefault(); const f = $('u-h-from').value, t = $('u-h-to').value; if (!f || !t) return; const st = { ...((S.uni || {}).settings || {}) }; st.holidays = [...(st.holidays || []), { name: $('u-h-name').value.trim() || 'Holiday', from: f, to: t }]; put('uni', 'settings', st); e.target.reset(); });
document.addEventListener('click', e => {
  const x = e.target.closest('[data-ux]'); if (x) { if (!x.dataset.sure) { x.dataset.sure = 1; x.textContent = 'Delete?'; return; } del('uni', x.dataset.ux); return; }
  const d = e.target.closest('[data-ud]'); if (d) { const it = S.uni[d.dataset.ud]; if (it) put('uni', d.dataset.ud, { ...it, done: !it.done, doneAt: !it.done ? today() : '' }); return; }
  const h = e.target.closest('[data-uhx]'); if (h) { const st = { ...((S.uni || {}).settings || {}) }; st.holidays = (st.holidays || []).filter((_, i) => i !== +h.dataset.uhx); put('uni', 'settings', st); }
});
function uNext() {
  const now = new Date(), td = today(), hm = now.toTimeString().slice(0, 5), out = [];
  for (let i = 0; i < 70; i++) {
    const d = addDays(td, i); if (uHolOn(d)) continue; const wd = parse(d).getDay();
    for (const c of uAll('class')) if (+c.day === wd && (i > 0 || (c.end || c.start) > hm)) out.push({ d, t: c.start, ic: '🎓', title: `${c.module} · ${c.type}`, sub: [t12(c.start) + (c.end ? '–' + t12(c.end) : ''), c.room, c.who].filter(Boolean).join(' · ') });
  }
  for (const m of uAll('meet')) if (!m.done && (m.date > td || (m.date === td && m.time >= hm))) out.push({ d: m.date, t: m.time, ic: '🤝', title: m.title, sub: [t12(m.time), m.place, m.with].filter(Boolean).join(' · ') });
  return out.sort((a, b) => (a.d + a.t).localeCompare(b.d + b.t));
}
const uDayTxt = d => { const n = daysTo(d); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : parse(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }); };
function renderUni() {
  if (!$('v-uni')) return;
  const td = today(), hol = uHolOn(td), nx = uNext();
  // next up
  let nh = '';
  if (hol) { const back = addDays(hol.to, 1); nh = `<div class="unext"><span class="ic">🏖️</span><div><b>${esc(hol.name)} until ${esc(fmt(hol.to))}</b><span class="mute">University starts again ${esc(uDayTxt(back))}${(fc => fc ? ` · first class: ${esc(fc.title)}, ${esc(uDayTxt(fc.d))} at ${esc(t12(fc.t))}` : ' · add your new timetable below so I can remind you')(nx.find(x => x.ic === '🎓' && x.d >= back))}${nx[0] && nx[0].ic === '🤝' ? `<br>Before that: ${esc(nx[0].title)} · ${esc(uDayTxt(nx[0].d))} ${esc(t12(nx[0].t))}` : ''}</span></div></div>`; }
  else if (nx[0]) nh = `<div class="unext"><span class="ic">${nx[0].ic}</span><div><span class="mute">Next · ${esc(uDayTxt(nx[0].d))}</span><b>${esc(nx[0].title)}</b><span class="mute">${esc(nx[0].sub)}</span></div></div>`;
  else nh = `<div class="unext"><span class="ic">🎓</span><div><b>Nothing scheduled yet</b><span class="mute">Add your lectures, tutorials and meetings. I'll remind you 15 minutes before each one.</span></div></div>`;
  $('u-next').innerHTML = nh;
  // weekly timetable
  const C = uAll('class'), wd = parse(td).getDay();
  const days = [0, 1, 2, 3, 4, 5, 6].filter(i => i <= 4 || C.some(c => +c.day === i));
  $('u-week').innerHTML = C.length ? `<div class="uweek">${days.map(i => { const L = C.filter(c => +c.day === i).sort((a, b) => a.start.localeCompare(b.start)); return `<div class="uday ${i === wd && !hol ? 'today' : ''}"><b>${UDAYS[i]}</b><div>${L.map(c => `<div class="ucls" style="--uc:${UTYPES[c.type] || UTYPES.Other}"><time>${esc(t12(c.start))}</time><div class="tt"><b>${esc(c.module)}</b><small>${esc([c.type, c.end && 'until ' + t12(c.end), c.room, c.who].filter(Boolean).join(' · '))}</small></div><button class="ghost" data-ux="${esc(c.id)}" aria-label="Delete">✕</button></div>`).join('') || '<span class="mute" style="font-size:13px;line-height:36px">Free</span>'}</div></div>`; }).join('')}</div>` : '<p class="mute" style="margin:0">No classes yet. Add each lecture and tutorial once and it repeats every week.</p>';
  // meetings
  const M = uAll('meet').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), up = M.filter(m => !m.done && m.date >= td), old = M.filter(m => m.done || m.date < td).slice(-3).reverse();
  $('u-meet').innerHTML = (up.map(m => `<div class="ucls" style="--uc:var(--fish)"><time>${esc(t12(m.time))}</time><div class="tt"><b>${esc(m.title)}</b><small>${esc([uDayTxt(m.date), m.place, m.with].filter(Boolean).join(' · '))}</small>${m.notes ? `<small>📝 ${esc(m.notes)}</small>` : ''}</div><button class="ghost" data-ud="${esc(m.id)}" title="Done">✓</button><button class="ghost" data-ux="${esc(m.id)}" aria-label="Delete">✕</button></div>`).join('') || '<p class="mute" style="margin:0 0 6px">No upcoming meetings.</p>') + (old.length ? `<div class="mute" style="font-size:12px;margin-top:6px">Past: ${old.map(m => esc(m.title) + ' (' + esc(fmt(m.date)) + ')').join(' · ')}</div>` : '');
  // study list grouped by module
  const ST = uAll('study'), open = ST.filter(x => !x.done);
  const recent = ST.filter(x => x.done && x.doneAt && daysTo(x.doneAt) >= -7);
  $('u-scount').textContent = open.length ? `${open.length} open` : '';
  const mods = [...new Set([...open, ...recent].map(x => x.module || 'Other'))].sort();
  $('u-study').innerHTML = mods.map(m => `<div class="umod">${esc(m)}</div>` + [...open, ...recent].filter(x => (x.module || 'Other') === m).sort((a, b) => (a.done - b.done) || String(a.due || '9999').localeCompare(String(b.due || '9999'))).map(x => { const n = x.due ? daysTo(x.due) : null; const badge = x.due ? `<span class="ubadge ${!x.done && n < 0 ? 'hot' : !x.done && n <= 3 ? 'hot' : ''}">${n < 0 ? 'overdue' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : fmt(x.due)}${x.time ? ' · ' + t12(x.time) : ''}</span>` : ''; return `<div class="ust ${x.done ? 'done' : ''}"><input type="checkbox" data-ud="${esc(x.id)}" ${x.done ? 'checked' : ''} aria-label="Done"><div class="tt">${esc(x.topic)}${x.mins ? ` <span class="mute" style="font-size:12px">· ${x.mins} min</span>` : ''}</div>${x.type && x.type !== 'Study' ? `<span class="ubadge ex">${esc(x.type)}</span>` : ''}${badge}<button class="ghost" data-ux="${esc(x.id)}" aria-label="Delete">✕</button></div>`; }).join('')).join('') || '<p class="mute" style="margin:0">Add topics you need to study, coursework and exams. Overdue and soon-due items turn red.</p>';
  $('u-hol').innerHTML = uHols().map((h, i) => `<div class="row" style="justify-content:space-between"><span>${esc(h.name)}: ${esc(fmt(h.from))} → ${esc(fmt(h.to))}</span><button class="ghost" data-uhx="${i}" aria-label="Remove">✕</button></div>`).join('') || '<span class="mute">No holidays added.</span>';
  // Today card
  const card = $('uni-card'); if (card) {
    const tdItems = nx.filter(x => x.d === td), dueSoon = open.filter(x => x.due && daysTo(x.due) <= 2).sort((a, b) => a.due.localeCompare(b.due));
    card.classList.toggle('hide', !tdItems.length && !dueSoon.length);
    card.innerHTML = `<div class="sec"><h2>University</h2><a href="#uni" class="mute">All</a></div>` + tdItems.map(x => `<div class="ucls"><time>${esc(t12(x.t))}</time><div class="tt"><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></div></div>`).join('') + dueSoon.map(x => `<div class="ust"><input type="checkbox" data-ud="${esc(x.id)}" aria-label="Done"><div class="tt">${esc(x.module)}: ${esc(x.topic)}</div><span class="ubadge hot">${daysTo(x.due) < 0 ? 'overdue' : daysTo(x.due) === 0 ? 'today' : daysTo(x.due) === 1 ? 'tomorrow' : fmt(x.due)}</span></div>`).join('');
  }
}

/* ================= wallet editor: tap a wallet to change it ================= */
let wSel = null;
document.addEventListener('click', e => {
  if (e.target.closest('[data-wx]')) return;
  const w = e.target.closest('#w-list .w[data-w]'); if (!w) return;
  wSel = wSel === w.dataset.w ? null : w.dataset.w; renderWallets();
});
function renderWalletEdit() {
  const box = $('w-edit'); if (!box) return;
  const w = wSel && S.wallets[wSel]; if (!w || w.archived) { box.classList.add('hide'); wSel = null; return; }
  const b = balances(), others = walletList().filter(x => x.id !== wSel);
  const hist = [...Object.values(S.income).filter(x => x.to === wSel).map(x => ({ d: x.date || '', a: +x.amount || 0, n: x.note || (x.amount < 0 ? 'Taken out' : 'Added') })), ...Object.values(S.spend).flatMap(x => (x.from || []).filter(f => f.w === wSel).map(f => ({ d: x.date || '', a: -(+f.a || 0), n: x.note || x.cat || 'Spending' })))].sort((x, y) => String(y.d).localeCompare(String(x.d))).slice(0, 6);
  box.classList.remove('hide');
  box.innerHTML = `<div class="sec" style="margin:0"><h3>✏️ ${esc(w.name)} · ${egp(b[wSel])} EGP</h3><button type="button" class="ghost" id="we-close">Close</button></div>
    <div class="we-quick">${[50, 100, 200, 500].map(a => `<button type="button" data-wq="${a}">+${a}</button>`).join('')}${[50, 100, 200].map(a => `<button type="button" data-wq="-${a}">−${a}</button>`).join('')}</div>
    <div class="we-row"><input id="we-amt" type="number" inputmode="decimal" min="0" step="0.01" placeholder="Amount EGP"><input id="we-note" placeholder="Note (optional)"><span class="row" style="gap:6px"><button type="button" id="we-plus">+ Add</button><button type="button" id="we-minus">− Take out</button></span></div>
    <div class="we-row"><input id="we-bal" type="number" inputmode="decimal" step="0.01" placeholder="I actually have… EGP"><span class="mute" style="font-size:12px">Fixes the balance to the real amount</span><button type="button" id="we-set">Set balance</button></div>
    ${others.length ? `<div class="we-row"><input id="we-mv" type="number" inputmode="decimal" min="0" step="0.01" placeholder="Move EGP"><select id="we-to">${others.map(o => `<option value="${esc(o.id)}">to ${esc(o.name)}</option>`).join('')}</select><button type="button" id="we-move">Move</button></div>` : ''}
    <details><summary class="mute" style="cursor:pointer">Name, refill & protection</summary>
      <div class="wform" style="margin-top:10px"><input id="we-name" value="${esc(w.name)}" class="full" aria-label="Wallet name">
      <select id="we-every"><option value="">No automatic refill</option><option value="week" ${w.every === 'week' ? 'selected' : ''}>Refills every week</option><option value="month" ${w.every === 'month' ? 'selected' : ''}>Refills every month</option></select>
      <input id="we-refill" type="number" step="0.01" value="${+w.refill || ''}" placeholder="Refill amount EGP">
      <select id="we-day"></select>
      <label class="row full"><input type="checkbox" id="we-protect" ${w.protect ? 'checked' : ''}> <span>Protect it (only used when the others are empty)</span></label>
      <button type="button" class="pri full" id="we-save">Save changes</button></div></details>
    ${hist.length ? `<div class="we-hist"><div class="mute" style="border:0">Last movements</div>${hist.map(h => `<div><span>${esc(fmt(h.d))} · ${esc(h.n)}</span><b class="${h.a >= 0 ? 'p' : 'm'}">${h.a >= 0 ? '+' : '−'}${egp(Math.abs(h.a))}</b></div>`).join('')}</div>` : ''}`;
  const fillWeDay = () => { const e = $('we-every').value; $('we-day').innerHTML = e === 'week' ? WD.map((d, i) => `<option value="${i}" ${String(w.day ?? 6) === String(i) ? 'selected' : ''}>on ${d}</option>`).join('') : e === 'month' ? Array.from({ length: 28 }, (_, i) => `<option value="${i + 1}" ${String(w.day) === String(i + 1) ? 'selected' : ''}>on day ${i + 1}</option>`).join('') : '<option value="">—</option>'; };
  $('we-every').onchange = fillWeDay; fillWeDay();
}
const wMove = (to, a, note) => put('income', uid(), { amount: Math.round(a * 100) / 100, to, note, date: today(), adj: true });
document.addEventListener('click', e => {
  if (!wSel || !e.target.closest('#w-edit')) return;
  const id = e.target.id, q = e.target.closest('[data-wq]'), w = S.wallets[wSel]; if (!w) return;
  const amt = +($('we-amt') || {}).value, note = (($('we-note') || {}).value || '').trim();
  if (id === 'we-close') { wSel = null; renderWallets(); }
  else if (q) { const a = +q.dataset.wq; wMove(wSel, a, a > 0 ? 'Added' : 'Taken out'); }
  else if (id === 'we-plus' && amt > 0) wMove(wSel, amt, note || 'Added');
  else if (id === 'we-minus' && amt > 0) wMove(wSel, -amt, note || 'Taken out');
  else if (id === 'we-set') { const v = ($('we-bal') || {}).value; if (v === '') return; const diff = +v - balances()[wSel]; if (Math.abs(diff) >= 0.01) wMove(wSel, diff, 'Balance corrected'); }
  else if (id === 'we-move') { const a = +$('we-mv').value, to = $('we-to').value; if (!(a > 0) || !S.wallets[to]) return; wMove(wSel, -a, 'Moved to ' + S.wallets[to].name); wMove(to, a, 'Moved from ' + w.name); }
  else if (id === 'we-save') { const n = $('we-name').value.trim() || w.name; put('wallets', wSel, { ...w, name: n, every: $('we-every').value, refill: +$('we-refill').value || 0, day: $('we-day').value, protect: $('we-protect').checked }); }
});
// automatic refills (weekly money, salary): one income per period, same id on every device
function periodsDue(w) {
  if (!w.every || !(+w.refill > 0)) return [];
  const out = [], td = today(); let d = parse(addDays(w.created || td, 1));
  for (let i = 0; i < 400 && ymd(d) <= td; i++) {
    const s = ymd(d);
    if ((w.every === 'week' && d.getDay() === +(w.day || 0)) || (w.every === 'month' && d.getDate() === +(w.day || 1))) out.push(s);
    d.setDate(d.getDate() + 1);
  }
  return out.slice(-8);
}
function applyRefills() {
  const st = budSet();
  for (const [id, w] of Object.entries(S.wallets)) { if (w.archived) continue; for (const day of periodsDue(w)) { const rid = `rec-${id}-${day}`; if (!S.income[rid]) {
    put('income', rid, { amount: +w.refill, to: id, note: 'Automatic refill', date: day, rec: true });
    // pay yourself first: move the saving % straight into Savings
    if (st.savePct && st.incomeWallet === id && st.saveWallet && S.wallets[st.saveWallet] && day >= (st.since || day)) { const a = Math.round(+w.refill * st.savePct / 100); if (a > 0) { put('income', rid + '-s1', { amount: -a, to: id, note: 'Saved first (' + st.savePct + '%)', date: day, adj: true }); put('income', rid + '-s2', { amount: a, to: st.saveWallet, note: 'Saved from ' + w.name, date: day, adj: true }); } }
  } } }
}
// calculator
function calc() {
  const a = +$('c-amt').value;
  if (!(a > 0)) { $('c-res').innerHTML = '<span class="mute">Type a price to see which wallets it would come from and what\'s left.</span>'; $('c-pay').disabled = true; return; }
  const sp = split(a, 'auto'); $('c-res').innerHTML = splitHtml(sp, a); $('c-pay').disabled = !!sp.none;
}
$('c-amt').addEventListener('input', calc);
$('c-form').addEventListener('submit', e => { e.preventDefault(); const a = +$('c-amt').value; if (!(a > 0)) return; const sp = split(a, 'auto'); if (sp.none) return; put('spend', uid(), { amount: a, cat: mCat, note: $('c-what').value.trim(), date: today(), at: new Date().toISOString(), from: sp.parts }); showSplit(sp); $('c-amt').value = ''; $('c-what').value = ''; calc(); });


/* ================= paid-for, receipts, bill scanning, subscriptions ================= */
const FORS = ['Me', 'Dad', 'Mum', 'Work', 'Family'];
let mFor = 'Me', pendingRcpt = null;
$('m-for').addEventListener('click', e => { const b = e.target.closest('[data-mf]'); if (b) { mFor = b.dataset.mf; renderMoney(); } });
async function shrink(file) {
  if (!/^image\//.test(file.type)) return file;
  try {
    const img = await createImageBitmap(file); const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch (e) { return file; }
}
async function attachReceipt(spendId, file, note) {
  if (!user || !navigator.onLine) { $('m-rmsg').textContent = 'Receipt not saved: you need to be signed in and online.'; return; }
  const id = uid(), name = (note ? note.replace(/[^\w\u0600-\u06FF ]+/g, '').slice(0, 40) + ' ' : '') + 'receipt ' + today() + '.' + (file.name.split('.').pop() || 'jpg');
  const path = `${user.id}/${id}-${name.replace(/[^\w.\-\u0600-\u06FF ]+/g, '_')}`;
  const { error } = await sb.storage.from('docs').upload(path, file, { contentType: file.type || 'application/octet-stream' });
  if (error) { $('m-rmsg').textContent = 'Could not save receipt: ' + error.message; return; }
  put('docs', id, { name, folder: 'Receipts', tags: 'receipt', size: file.size, type: file.type, path, uploaded: new Date().toISOString() });
  const sp = S.spend[spendId]; if (sp) put('spend', spendId, { ...sp, receipt: id });
  pendingRcpt = null; $('m-rmsg').textContent = '📎 Receipt saved in My files → Receipts';
}
$('m-rcpt').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; pendingRcpt = await shrink(f); $('m-rmsg').textContent = '📎 ' + f.name + ' will be attached when you tap Add'; };
const b64file = f => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(f); });
$('m-scan').onchange = async e => {
  const f0 = e.target.files[0]; e.target.value = ''; if (!f0) return;
  if (!user || !navigator.onLine) { $('m-rmsg').textContent = 'Scanning needs internet and sign-in.'; return; }
  $('m-rmsg').textContent = 'Reading the bill…';
  const f = await shrink(f0); pendingRcpt = f;
  try {
    const { data } = await sb.auth.getSession();
    const r = await fetch(SB_URL + '/functions/v1/fishoo', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ mode: 'scan', image: { mime: f.type || 'image/jpeg', data: await b64file(f) } }) });
    const j = await r.json(); const x = j.scan || {};
    if (!(+x.amount > 0)) { $('m-rmsg').textContent = 'I could not find a total on it. Type the amount; the picture will still be attached.'; return; }
    $('m-amt').value = +x.amount; $('m-note').value = [x.merchant, x.note].filter(Boolean).join(' · ').slice(0, 80);
    if (/^\d{4}-\d{2}-\d{2}$/.test(x.date || '')) $('m-date').value = x.date;
    if (CATS.includes(x.category)) { mCat = x.category; renderMoney(); }
    $('c-amt').value = +x.amount; $('c-what').value = x.merchant || ''; calc();
    $('m-rmsg').textContent = `Found ${egp(x.amount)} EGP${x.merchant ? ' at ' + x.merchant : ''}. Check it, then tap Add (or see “Can I afford it?”). The picture is attached.`;
  } catch (err) { $('m-rmsg').textContent = 'Could not read the bill right now. Try again.'; }
};
// subscriptions / monthly payments
(() => { $('s-day').innerHTML = Array.from({ length: 28 }, (_, i) => `<option value="${i + 1}">on day ${i + 1}</option>`).join(''); })();
function renderSubs() {
  const L = Object.entries(S.subs).filter(([, x]) => x.active !== false).map(([id, x]) => ({ id, ...x })).sort((a, b) => a.day - b.day);
  const td = today(), d = +td.slice(8);
  $('s-total').textContent = L.length ? egp(L.reduce((a, x) => a + (+x.amount || 0), 0)) + ' EGP / month' : '';
  $('s-list').innerHTML = L.map(x => { const paid = !!S.spend[`sub-${x.id}-${td.slice(0, 7)}`]; return `<div class="sub"><div class="tt"><b style="font-weight:500">${esc(x.name)}</b>${x.for && x.for !== 'Me' ? `<span class="ftag">for ${esc(x.for)}</span>` : ''}<div class="mute">${egp(x.amount)} EGP · day ${x.day}${paid ? ' · ✓ paid this month' : +x.day >= d ? ` · due in ${+x.day - d} days` : ''}</div></div><button class="ghost" data-subx="${esc(x.id)}">✕</button></div>`; }).join('') || '<p class="mute" style="margin:0">Add rent, internet, gym, phone, subscriptions…</p>';
}
$('s-add').addEventListener('submit', e => { e.preventDefault(); const n = $('s-name').value.trim(), a = +$('s-amt').value; if (!n || !(a > 0)) return; put('subs', uid(), { name: n, amount: a, day: +$('s-day').value, for: $('s-for').value, created: today(), active: true }); e.target.reset(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-subx]'); if (!b) return; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Stop?'; return; } const x = S.subs[b.dataset.subx]; if (x) put('subs', b.dataset.subx, { ...x, active: false }); });
function applySubs() {
  const td = today();
  for (const [id, x] of Object.entries(S.subs)) {
    if (x.active === false) continue;
    for (let back = 2; back >= 0; back--) {
      const d = parse(td.slice(0, 8) + '01'); d.setMonth(d.getMonth() - back);
      const due = ymd(new Date(d.getFullYear(), d.getMonth(), Math.min(+x.day || 1, 28)));
      if (due > td || due < (x.created || td)) continue;
      const sid = `sub-${id}-${due.slice(0, 7)}`;
      if (!S.spend[sid]) { const sp = split(+x.amount || 0, 'auto'); put('spend', sid, { amount: +x.amount || 0, cat: 'Bills', for: x.for || 'Me', note: x.name + ' (monthly)', date: due, at: new Date().toISOString(), from: sp.parts, sub: id }); }
    }
  }
}

/* ================= files vault ================= */
const FOLDERS = ['Receipts', 'Identity', 'Passport & travel', 'University', 'Certificates', 'Work & El Temsah', 'Finance', 'Health', 'Car & home', 'Contracts', 'Photos', 'Other'];
const RULES = [
  [/national|\bid\b|id[-_ ]?card|بطاق|رقم.?قومي|هوية|birth|ميلاد/i, 'Identity'],
  [/passport|جواز|visa|تأشير|ticket|boarding|flight|سفر/i, 'Passport & travel'],
  [/transcript|coventry|tkh|universit|student|enrol|module|كلية|جامع|كارنيه|coursework|report/i, 'University'],
  [/certif|شهاد|diploma|coursera|award|ielts|toefl/i, 'Certificates'],
  [/temsah|تمساح|fishar|فيشار|invoice|quotation|عرض.?سعر|factory|مصنع/i, 'Work & El Temsah'],
  [/bank|statement|salary|receipt|ايصال|فاتور|tax|ضريب|insurance|تأمين/i, 'Finance'],
  [/medical|lab|blood|clinic|hospital|prescription|روشت|تحليل|طبي|vaccin/i, 'Health'],
  [/car|license|رخص|driving|lease|ايجار|عقد.?ايجار|electric|كهرب|gas|water/i, 'Car & home'],
  [/contract|agreement|عقد|nda/i, 'Contracts'],
];
const autoFolder = (name, type) => { for (const [re, f] of RULES) if (re.test(name)) return f; return /^image\//.test(type || '') ? 'Photos' : 'Other'; };
let fFilter = 'All';
const ext = n => (String(n).split('.').pop() || '').slice(0, 4).toUpperCase();
const fsize = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
function renderFiles() {
  if (!$('f-list')) return;
  const all = Object.entries(S.docs).map(([id, d]) => ({ id, ...d }));
  const counts = {}; all.forEach(d => counts[d.folder] = (counts[d.folder] || 0) + 1);
  $('f-chips').innerHTML = ['All', ...FOLDERS.filter(f => counts[f])].map(f => `<button type="button" data-ff="${esc(f)}" class="${f === fFilter ? 'on' : ''}">${esc(f)}${f === 'All' ? ' (' + all.length + ')' : ' (' + counts[f] + ')'}</button>`).join('');
  const q = $('f-search').value.trim().toLowerCase();
  const list = all.filter(d => (fFilter === 'All' || d.folder === fFilter) && (!q || [d.name, d.folder, d.tags].join(' ').toLowerCase().includes(q))).sort((a, b) => String(b.uploaded).localeCompare(String(a.uploaded)));
  $('f-list').innerHTML = list.map(d => `<div class="panel file"><div class="ic">${esc(ext(d.name))}</div><div class="tt"><b title="${esc(d.name)}">${esc(d.name)}</b><div class="mute">${fsize(d.size || 0)} · ${esc(String(d.uploaded || '').slice(0, 10))}</div><select data-fmv="${esc(d.id)}" aria-label="Folder">${FOLDERS.map(f => `<option ${f === d.folder ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select></div><div class="stack" style="gap:4px"><button data-fopen="${esc(d.id)}" style="min-height:34px">Open</button><button class="ghost" data-fdel="${esc(d.id)}">Delete</button></div></div>`).join('') || `<p class="mute">${all.length ? 'No file matches your search.' : 'No files yet. Add your national ID, passport, certificates…'}</p>`;
}
async function uploadFiles(files) {
  const msg = t => $('f-msg').textContent = t;
  if (!user) return msg('Sign in first to store files.');
  if (!navigator.onLine) return msg('You are offline. Connect to upload.');
  let ok = 0;
  for (const f of files) {
    if (f.size > 25 * 1048576) { msg(f.name + ' is over 25 MB, skipped.'); continue; }
    msg(`Uploading ${f.name}…`);
    const id = uid(), safe = f.name.replace(/[^\w.\-\u0600-\u06FF ]+/g, '_').slice(-80);
    const path = `${user.id}/${id}-${safe}`;
    const { error } = await sb.storage.from('docs').upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false });
    if (error) { msg('Could not upload ' + f.name + ': ' + error.message); continue; }
    put('docs', id, { name: f.name, folder: autoFolder(f.name, f.type), tags: '', size: f.size, type: f.type, path, uploaded: new Date().toISOString() }); ok++;
  }
  if (ok) msg(`${ok} file${ok > 1 ? 's' : ''} saved and filed ✓`);
}
$('f-input').onchange = e => { uploadFiles([...e.target.files]); e.target.value = ''; };
const drop = $('f-drop');
drop.onclick = () => $('f-input').click();
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); uploadFiles([...e.dataTransfer.files]); });
$('f-search').addEventListener('input', renderFiles);
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-ff],[data-fopen],[data-fdel]'); if (!b) return;
  if (b.dataset.ff) { fFilter = b.dataset.ff; renderFiles(); return; }
  const id = b.dataset.fopen || b.dataset.fdel, d = S.docs[id]; if (!d) return;
  if (b.dataset.fopen) {
    const w = window.open('', '_blank');
    const { data, error } = await sb.storage.from('docs').createSignedUrl(d.path, 600);
    if (error || !data) { if (w) w.close(); $('f-msg').textContent = 'Could not open the file (are you online?).'; return; }
    if (w) w.location = data.signedUrl; else location.href = data.signedUrl;
  } else {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again'; return; }
    await sb.storage.from('docs').remove([d.path]); del('docs', id);
  }
});
document.addEventListener('change', e => { const t = e.target; if (t.dataset.fmv) { const d = S.docs[t.dataset.fmv]; if (d) put('docs', t.dataset.fmv, { ...d, folder: t.value }); } });


/* ================= bridge for quran.js, more menu ================= */
async function addCert(f, info) {
  if (!user) return 'Sign in first to store certificates.';
  if (!navigator.onLine) return 'You are offline. Connect to upload.';
  if (f.size > 25 * 1048576) return 'That file is over 25 MB.';
  const id = uid(), path = `${user.id}/${id}-${f.name.replace(/[^\w.\-\u0600-\u06FF ]+/g, '_').slice(-80)}`;
  const { error } = await sb.storage.from('docs').upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false });
  if (error) return 'Could not upload: ' + error.message;
  put('docs', id, { ...info, name: f.name, folder: 'Certificates', tags: 'certificate', size: f.size, type: f.type, path, uploaded: new Date().toISOString() });
  return '';
}
window.LIFE = { get S() { return S; }, idbGet, idbPut, addCert, put, today, render, memInfo, memTogglePage, memToggleSurah, khStats, khUpTo, SUR_S, SUR_E, SUR_N, SUR_EN, JUZ_S };
$('more-btn').addEventListener('click', e => { e.preventDefault(); $('more').classList.toggle('hide'); });
$('more').addEventListener('click', e => { if (e.target.id === 'more' || e.target.closest('a')) $('more').classList.add('hide'); });
$('hz-open').onclick = () => { const s = hz(), set = new Set(s.pages || []); let p = s.currentPage || 1; if (!s.currentPage) { for (let i = 1; i <= 604; i++) if (!set.has(i)) { p = i; break; } } window.QURAN && window.QURAN.open(p); };

/* ================= start ================= */
const { taskMeta, plUrl, plHost, renderWeek, renderLearnHub } = window.PLAN({ get S() { return S; }, $, esc, today, addDays, parse, fmt, t12, uAll, uHolOn, bsOpen, bsShow });
const call = async (fn, body) => { const { data } = await sb.auth.getSession(); if (!data.session) return { error: 'unauthorized' }; const r = await fetch(SB_URL + '/functions/v1/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify(body), signal: AbortSignal.timeout(100000) }); return r.json(); };
const { renderPlan, planList: dpList, planSnap, planChanged, planBrief, planWords, planOffline, planTidy, planVerify } = window.DAYPLAN({ get S() { return S; }, $, esc, put, del, today, addDays, parse, fmt, t12, times, cairo, uAll, uHolOn, plUrl, render, uid });
planList = dpList;
const { renderIst, renderFind, cards: cfCards, fishCmds } = window.EXTRAS({ planChanged, planWords, planVerify, get S() { return S; }, $, esc, put, del, uid, today, addDays, fmt, t12, times, cairo, bsOpen, hashId, call, flush, pull, render });
cards = cfCards; renderChat();
route(); render(); loadAdhan(); initAuth();
setInterval(() => { renderPrayer(); autoAdhan(); renderHeader(); }, 1000);
setInterval(() => { flush().then(pull); }, 60000);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { });
  navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.go) { location.href = e.data.go; route(); } });
}
}
