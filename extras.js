/* Istikhara reminder (Prayer) and course finder (Learning). app.js passes in its data and helpers. */
window.EXTRAS = X => {
const { $, esc, put, del, uid, today, addDays, fmt, t12, times, cairo, bsOpen, hashId, call, flush, pull } = X;

/* ================= salat al-istikhara ================= */
const DUA = 'اللَّهُمَّ إِنِّي أَسْتَخِيرُكَ بِعِلْمِكَ، وَأَسْتَقْدِرُكَ بِقُدْرَتِكَ، وَأَسْأَلُكَ مِنْ فَضْلِكَ الْعَظِيمِ، فَإِنَّكَ تَقْدِرُ وَلَا أَقْدِرُ، وَتَعْلَمُ وَلَا أَعْلَمُ، وَأَنْتَ عَلَّامُ الْغُيُوبِ، اللَّهُمَّ إِنْ كُنْتَ تَعْلَمُ أَنَّ هَذَا الْأَمْرَ {M} خَيْرٌ لِي فِي دِينِي وَمَعَاشِي وَعَاقِبَةِ أَمْرِي فَاقْدُرْهُ لِي وَيَسِّرْهُ لِي ثُمَّ بَارِكْ لِي فِيهِ، وَإِنْ كُنْتَ تَعْلَمُ أَنَّ هَذَا الْأَمْرَ شَرٌّ لِي فِي دِينِي وَمَعَاشِي وَعَاقِبَةِ أَمْرِي فَاصْرِفْهُ عَنِّي وَاصْرِفْنِي عَنْهُ، وَاقْدُرْ لِيَ الْخَيْرَ حَيْثُ كَانَ ثُمَّ أَرْضِنِي بِهِ.';
const mins = hm => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + m; };
const nights = n => Math.min(7, Math.max(1, Math.round(+n) || 1));
const hhmm = v => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || '').trim()); return m && +m[1] < 24 && +m[2] < 60 ? m[1].padStart(2, '0') + ':' + m[2] : ''; };
// voluntary prayer is avoided after Fajr until the sun is up, just before Dhuhr, and after Asr until Maghrib
function badTime(hm) {
  const T = Object.fromEntries(times(today()).map(x => [x.k, mins(cairo(x.t).hm)])), t = mins(hm);
  return t >= T.fajr && t < T.sunrise + 15 ? 'between Fajr and sunrise' : t >= T.dhuhr - 10 && t < T.dhuhr ? 'just before Dhuhr' : t >= T.asr && t < T.maghrib ? 'between Asr and Maghrib' : '';
}
const count = x => Object.keys(x.done || {}).length;
const live = () => Object.entries(X.S.istikhara).filter(([, x]) => x.active).sort((a, b) => a[0].localeCompare(b[0]));
function addIst(o) {
  const id = uid(), time = hhmm(o.time) || '22:00', now = cairo().hm;
  const x = { matter: String(o.matter || '').trim().slice(0, 120), time, nights: nights(o.nights), start: time > now ? today() : addDays(today(), 1), done: {}, active: true, added: today() };
  put('istikhara', id, x); renderIst(); return x;
}
function renderIst() {
  if (!$('ist-list')) return;
  const L = live(); $('ist-n').textContent = L.length ? `${L.length} active` : '';
  $('ist-list').innerHTML = L.map(([id, x]) => {
    const n = count(x), did = !!(x.done || {})[today()], bad = badTime(x.time), wait = x.start > today();
    return `<div class="ist-i"><div class="ist-h"><b dir="auto">${esc(x.matter || 'My decision')}</b><small>${wait ? 'Starts tomorrow' : 'Every day'} at ${esc(t12(x.time))} · ${n} of ${x.nights} prayed</small></div>
    <div class="lh-b"><i style="width:${Math.round(n / x.nights * 100)}%"></i></div>${bad ? `<p class="ist-w">${esc(t12(x.time))} is ${bad}, when voluntary prayer is avoided. Pick another time.</p>` : ''}
    <div class="row"><button type="button" class="pri" data-isd="${esc(id)}" ${did ? 'disabled' : ''}>${did ? '✓ Prayed today' : 'I prayed it'}</button><input type="time" value="${esc(x.time)}" data-ist="${esc(id)}" aria-label="Reminder time"><button type="button" class="ghost" data-isx="${esc(id)}">Stop</button></div></div>`;
  }).join('');
  const m = L.length === 1 && L[0][1].matter;
  $('ist-dua').innerHTML = esc(DUA).replace('{M}', m ? `<mark>(${esc(m)})</mark>` : '<mark>(وتسمّي حاجتك)</mark>');
}
document.addEventListener('submit', e => {
  if (e.target.id === 'ist-f') { e.preventDefault(); addIst({ matter: $('ist-m').value, time: $('ist-t').value, nights: $('ist-d').value }); $('ist-m').value = ''; $('ist-f').classList.add('hide'); }
  if (e.target.id === 'cf') { e.preventDefault(); search($('cf-q').value, $('cf-free').checked); }
});
document.addEventListener('change', e => { const id = e.target.dataset && e.target.dataset.ist, v = hhmm(e.target.value); if (id && v && X.S.istikhara[id]) { put('istikhara', id, { ...X.S.istikhara[id], time: v }); renderIst(); } });

/* ================= course finder ================= */
let res = null, busy = false, msg = '';
const CHIPS = [['Humanoid robot', 'design and control a humanoid robot'], ['Machine design', 'machine design, mechanisms and shafts'], ['Factory job', 'run and improve a plastics factory: lean, quality and maintenance'], ['My CV', 'certificate that makes a mechanical engineer CV stronger'], ['University', 'final year mechanical engineering: FEA, CFD and materials'], ['AI sorting', 'computer vision for a waste sorting conveyor']];
const CERT = { free: ['Free certificate', '#1f9d55'], plus: ['Coursera Plus', '#2f7cf6'], paid: ['Paid certificate', '#c2572f'], unknown: ['Check certificate', '#8a5a00'] };
const okUrl = u => /^https:\/\//.test(u || '') ? u : '';
const have = p => Object.values(X.S.courses).some(c => c.link === p.url || c.name === p.name);
const store = {}; // cards on screen, by key, for their buttons
function cards(picks) {
  return (picks || []).filter(p => okUrl(p.url)).map(p => {
    const c = CERT[p.cert] || CERT.unknown, k = hashId('courses|' + p.name + p.url); store[k] = p;
    return `<div class="cf-c" style="--c:${c[1]}"><div class="cf-t"><span class="cf-b">${c[0]}</span>${p.for ? `<span class="cf-f">${esc(p.for)}</span>` : ''}</div><b>${esc(p.name)}</b><small>${esc([p.provider, p.hours, p.level].filter(Boolean).join(' · '))}</small><p>${esc(p.why)}</p><small class="cf-nt">${esc(p.note)}</small>
    <div class="row"><a class="lh-go" href="${esc(okUrl(p.url))}" target="_blank" rel="noopener">Open ↗</a><button type="button" data-cfa="${k}" ${have(p) ? 'disabled' : ''}>${have(p) ? '✓ In my courses' : 'Add to my courses'}</button><button type="button" data-cfp="${k}">Plan with Fishoo</button></div></div>`;
  }).join('');
}
async function find(q, free) {
  if (!navigator.onLine) return { error: 'offline' };
  try { await flush(); let j = await call('courses', { q, free: !!free });
    if (free && j.error === 'no_match') { j = await call('courses', { q, free: false }); if (j.ok) { j.reply = "I didn't find a completely free certificate that fits this. " + j.reply; } }
    if (j.ok) { res = j; pull(); } return j; } catch (e) { return { error: 'down' }; }
}
const errText = j => ({ offline: 'You are offline. Connect and search again.', no_match: "I didn't find a course that really fits. Try other words.", unauthorized: 'Sign in first.' }[j.error] || "The search isn't answering right now. Try again in a minute.");
async function search(q, free) {
  q = (q || '').trim(); if (!q || busy) return;
  busy = true; msg = ''; renderFind();
  const j = await find(q, free); busy = false; msg = j.ok ? '' : errText(j); renderFind();
}
function renderFind() {
  if (!$('cf-out')) return;
  if (!$('cf-chips').innerHTML) $('cf-chips').innerHTML = CHIPS.map(([l, q]) => `<button type="button" data-cfq="${esc(q)}">${l}</button>`).join('');
  $('cf-go').disabled = busy; $('cf-go').textContent = busy ? 'Searching…' : 'Find';
  const r = res || X.S.finds.last;
  $('cf-out').innerHTML = busy ? '<div class="bs-load"><i></i>Fishoo is searching and checking the links (up to a minute)…</div>' : (msg ? `<p class="mute">${esc(msg)}</p>` : '') + (r && r.picks && !msg ? `<p class="cf-r" dir="auto">${esc(r.reply)}</p><div class="cf-g">${cards(r.picks)}</div>` : '');
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-isd],[data-isx],[data-cfq],[data-cfa],[data-cfp],#ist-btn'); if (!t) return; const d = t.dataset;
  if (t.id === 'ist-btn') return $('ist-f').classList.toggle('hide');
  if (d.isd) { const x = X.S.istikhara[d.isd]; if (!x) return; const done = { ...x.done, [today()]: true }; put('istikhara', d.isd, { ...x, done, active: Object.keys(done).length < x.nights }); return renderIst(); }
  if (d.isx) { const x = X.S.istikhara[d.isx]; if (x) put('istikhara', d.isx, { ...x, active: false }); return renderIst(); }
  if (d.cfq) { $('cf-q').value = d.cfq; return search(d.cfq, $('cf-free').checked); }
  const p = store[d.cfa || d.cfp]; if (!p) return;
  if (d.cfa) { if (!have(p)) put('courses', uid(), { name: p.name, provider: p.provider, start: today(), end: '', hours: parseFloat(p.hours) || 10, hoursDone: 0, slot: '', link: p.url, note: p.note }); t.disabled = true; t.textContent = '✓ In my courses'; X.render(); return; }
  bsOpen({ id: hashId('courses|' + p.name), kind: 'course', title: p.name, link: p.url, why: p.why, extra: [p.provider, p.level, p.note].filter(Boolean).join(', '), cost: '' });
});

/* ================= Fishoo's hidden commands: [[COURSES|free|query]] and [[ISTIKHARA|HH:MM|nights|matter]] ================= */
async function fishCmds(ans, onSearch, before, said) {
  const R = String(ans.reply || ''), re = /\[\[\s*(COURSES|ISTIKHARA|DAYPLAN)\s*\|([^\]]*)\]\]/gi; let m; const cmds = [];
  while ((m = re.exec(R))) cmds.push([m[1].toUpperCase(), m[2].split('|').map(s => s.trim())]);
  const dp = cmds.find(c => c[0] === 'DAYPLAN'), num = v => v !== '' && v !== undefined && Number.isFinite(+v) ? Math.max(0, Math.min(720, Math.round(+v))) : undefined;
  const v = before && said ? X.planVerify(said, before, R) : {}, md = dp && /^\d{4}-\d{2}-\d{2}$/.test(dp[1][0]) ? dp[1][0] : '';
  const o = { date: v.date || md || undefined, time: v.time, mins: v.mins || (dp && num(dp[1][1])) || undefined, travel: dp ? num(dp[1][2]) : undefined };
  const days = before ? X.planChanged(before, o) : [];
  if (!cmds.length && !days.length) return ans;
  let reply = R.replace(re, '').trim(); const done = [...(ans.done || [])]; let picks = null;
  const i = cmds.find(c => c[0] === 'ISTIKHARA'), c = cmds.find(c => c[0] === 'COURSES');
  if (i) { const [time, n, ...w] = i[1], x = addIst({ time, nights: n, matter: w.join(' ') }), bad = badTime(x.time); done.push(`Istikhara reminder: ${x.start === today() ? 'today' : 'tomorrow'} ${t12(x.time)}${x.nights > 1 ? `, ${x.nights} days` : ''}`); if (bad) reply += `\n${t12(x.time)} is ${bad}, when voluntary prayer is avoided. You can change the time on the Prayer page.`; if (!reply) reply = 'تم، هفكرك بصلاة الاستخارة إن شاء الله.'; }
  if (c) { onSearch && onSearch(); const j = await find(c[1].slice(1).join(' ') || c[1][0], /^free$/i.test(c[1][0])); if (j.ok) { picks = j.picks; reply = j.reply || reply; } else reply = errText(j); renderFind(); }
  let plan = ''; if (days.length) { done.push(...(v.done || [])); if (reply.split('\n').filter(l => /^\s*[-•*\d]|block|schedule|الصباح|plan\b/i.test(l)).length > 2) reply = reply.split('\n').filter(l => l.trim())[0]; plan = days.includes(o.date) ? o.date : days[0]; reply = [reply, X.planWords(plan)].filter(Boolean).join('\n'); }
  return { ...ans, reply, done, picks, plan };
}
return { renderIst, renderFind, cards, fishCmds };
};
