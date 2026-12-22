/* Day planner: builds a full, clash-free day around what he has. Plain arithmetic, no AI, so it works offline and never overlaps. */
window.DAYPLAN = X => {
const { $, esc, put, del, today, addDays, parse, fmt, t12, times, cairo, uAll, uHolOn, plUrl } = X;
const M = hm => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + m; }, isT = v => /^\d{2}:\d{2}$/.test(v || '');
const H = m => String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, '0') + ':' + String(((m % 60) + 60) % 60).padStart(2, '0');
const up5 = m => Math.ceil(m / 5) * 5, dur = m => m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 : '');
const COL = { pray: '#1f9d55', event: '#d9412b', travel: '#64748b', task: '#7c5cff', course: '#2f7cf6', meal: '#c98a00', life: '#0f9d8f' };
const AR = { fajr: 'صلاة الفجر', dhuhr: 'صلاة الظهر', asr: 'صلاة العصر', maghrib: 'صلاة المغرب', isha: 'صلاة العشاء' }, EN = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
const pg = n => n === 1 ? 'صفحة واحدة' : n === 2 ? 'صفحتان' : n <= 10 ? n + ' صفحات' : n + ' صفحة';
const S = () => X.S, sets = () => S().dayplan.settings || {};
const keyOf = e => String(e.place || e.title || '').trim().toLowerCase();
const online = e => /online|zoom|teams|google meet|\bcall\b|phone|اونلاين|أونلاين|مكالمة/i.test((e.title || '') + ' ' + (e.place || ''));
const mem = e => (sets().places || {})[keyOf(e)] || {};
const evMins = e => +e.mins || mem(e).mins || 60, evTrav = e => e.travel !== undefined && e.travel !== '' && e.travel !== null ? +e.travel : mem(e).travel !== undefined ? mem(e).travel : online(e) ? 0 : 45;
const sure = e => !!(+e.mins || mem(e).mins) && (online(e) || (e.travel !== undefined && e.travel !== '' && e.travel !== null) || mem(e).travel !== undefined);

function fixedOn(date) {
  const L = Object.entries(S().events).filter(([, e]) => e.date === date && !e.done && isT(e.time)).map(([id, e]) => ({ col: 'events', id, ...e }));
  for (const m of uAll('meet')) if (m.date === date && !m.done && isT(m.time)) L.push({ col: 'uni', ...m });
  for (const x of uAll('study')) if (x.due === date && !x.done && isT(x.time) && /Exam|Quiz|Presentation/.test(x.type)) L.push({ col: 'uni', ...x, title: x.module + ' ' + x.type, place: 'University', mins: +x.mins || 120 });
  if (!uHolOn(date)) for (const c of uAll('class')) if (+c.day === parse(date).getDay() && isT(c.start)) L.push({ col: 'uni', cls: true, id: c.id, title: c.module + ' ' + (c.type || ''), time: c.start, mins: isT(c.end) && M(c.end) > M(c.start) ? M(c.end) - M(c.start) : 90, place: 'University' });
  return L.sort((a, b) => a.time.localeCompare(b.time));
}
function khatm(date) {
  const k = S().khatm[date.slice(0, 7)]; if (!k) return 0; if (+k.wird) return Math.max(0, +k.wird - (date === today() ? +(k.log || {})[date] || 0 : 0));
  const [y, m, d] = date.split('-').map(Number), left = Math.max(1, +k.goal || 1) * 604 - Object.values(k.log || {}).reduce((a, b) => a + (+b || 0), 0) + (date === today() ? +(k.log || {})[date] || 0 : 0);
  return Math.max(0, Math.ceil(left / (new Date(y, m, 0).getDate() - d + 1)) - (date === today() ? +(k.log || {})[date] || 0 : 0));
}
function build(date, from = 0) {
  const T = Object.fromEntries(times(date).map(x => [x.k, M(cairo(x.t).hm)])), wd = parse(date).getDay(), B = [], warn = [], out = [], done = S().prayed[date] || {};
  const rt = (S().routine || {}).settings || {}, items = (rt.items || []).length ? rt.items : [{ t: 'Wake up and wudu', min: 10 }, { t: 'Fajr', min: 15 }, { t: 'أذكار الصباح', min: 10 }, { t: 'Breakfast and get dressed', min: 30 }];
  const free = (a, b) => !B.some(x => a < x.e && x.s < b);
  const add = (s, len, o) => { B.push({ s, e: s + len, ...o }); return s + len; };
  const slot = (len, lo, hi, late) => { lo = up5(Math.max(lo, from)); hi = Math.floor(hi / 5) * 5; if (late) { for (let s = hi - len; s >= lo; s -= 5) if (free(s, s + len)) return s; } else for (let s = lo; s + len <= hi; s += 5) if (free(s, s + len)) return s; return -1; };
  // 1. what cannot move: appointments with their travel, and Jumu'ah
  const F = fixedOn(date); let first = 1440, last = 0;
  F.forEach((e, i) => {
    const s = M(e.time), len = evMins(e), tr = e.cls && i && F[i - 1].place === e.place ? 0 : evTrav(e), lap = B.find(x => x.k === 'event' && s < x.e && x.s < s + len);
    if (lap) warn.push(`${e.title} clashes with ${lap.t} at ${t12(e.time)}. Move one of them.`);
    add(s, len, { t: e.title, sub: [e.place ? '\u2068' + e.place + '\u2069' : '', sure(e) || e.cls ? '' : 'length and travel are my guess'].filter(Boolean).join(' · '), k: 'event', ev: e.cls ? '' : e.id, ec: e.col });
    let go = s; if (tr) { go = s - tr; const p = B.find(x => x.k !== 'travel' && x.t !== e.title && go < x.e && x.s < s); if (p) { if (p.e > s - tr) warn.push(`Only ${dur(Math.max(0, s - p.e))} to get from ${p.t} to ${e.title}.`); go = Math.max(go, p.e); } if (go < s) add(go, s - go, { t: 'Leave for ' + e.title, sub: dur(s - go) + ' on the way', k: 'travel' }); }
    const nx = F[i + 1], gap = nx ? M(nx.time) - s - len : 1440; if (tr && gap >= tr + (nx ? evTrav(nx) : 0)) { const stop = Math.min(1439, s + len + tr); if (stop > s + len) add(s + len, stop - s - len, { t: 'Back from ' + e.title, sub: '', k: 'travel' }); last = Math.max(last, stop); } else last = Math.max(last, s + len);
    first = Math.min(first, go); e.go = go;
  });
  for (const [, t] of Object.entries(S().tasks)) if (t.date === date && isT(t.time) && !t.done) { const s = M(t.time); if (F.some(e => M(e.time) === s)) continue; if (!free(s, s + 30)) warn.push(`${t.title} at ${t12(t.time)} clashes with something else.`); }
  const timed = Object.entries(S().tasks).filter(([, t]) => t.date === date && isT(t.time) && !t.done && !F.some(e => M(e.time) === M(t.time)));
  for (const [id, t] of timed) { const s = M(t.time), l = [60, 45, 30, 15].find(l => free(s, s + l)); if (l) { add(s, l, { t: t.title, sub: 'Set time', k: 'task', tk: id }); first = Math.min(first, s); } }
  if (wd === 5 && free(T.dhuhr - 30, T.dhuhr + 45)) add(T.dhuhr - 30, 75, { t: 'صلاة الجمعة', sub: 'Go early, with ghusl', k: 'pray', pr: 'Dhuhr' });
  // 2. wake up and morning routine, earlier when he has to leave early
  let wake = rt.mode === 'fixed' && isT(rt.wake) ? M(rt.wake) : T.fajr - (rt.before ?? 20); const sum = items.reduce((a, i) => a + (+i.min || 5), 0), usual = wake;
  if (first < 1440 && first - sum - 10 < wake && (first < T.fajr + 20 || wake > T.fajr)) { wake = Math.max(0, Math.min(wake, first - sum - 10)); if (wake < usual) warn.push(`Wake up at ${t12(H(wake))}, earlier than usual, to be ready on time.`); }
  let c = wake, hasF = false, morn = wake, cut = 0;
  if (from <= wake + 30) {
    let g = null; const flush = () => { if (g && c > g.s) B.push({ ...g, e: c }); g = null; };
    for (const i of items) {
      if (/fajr|الفجر/i.test(i.t)) { if (Math.max(c, T.fajr) + (+i.min || 15) > first) continue; flush(); c = Math.max(c, T.fajr); add(c, +i.min || 15, { t: AR.fajr, sub: 'السنة ثم الفرض', k: 'pray', pr: 'Fajr' }); c += +i.min || 15; hasF = true; }
      else { if (c + (+i.min || 5) > first) { cut++; continue; } if (!g) g = { s: c, t: c === wake ? 'Wake up' : 'Morning routine', L: [], k: 'life' }; g.L.push(i.t); g.sub = g.L.join(' · '); c += +i.min || 5; }
    }
    flush(); B.forEach(b => delete b.L); morn = c; if (cut) warn.push('You leave early, so the morning routine is shorter.');
  }
  const next = Object.fromEntries(times(addDays(date, 1)).map(x => [x.k, M(cairo(x.t).hm)])), tw = rt.mode === 'fixed' && isT(rt.wake) ? M(rt.wake) : next.fajr - (rt.before ?? 20);
  const bed = Math.min(1435, Math.max(up5(tw + 1440 - (+rt.sleep || 7) * 60), up5(T.isha + 60), last ? up5(last + 60) : 0));
  if (free(bed - 20, bed)) add(bed - 20, 20, { t: 'Wind down', sub: 'Put out clothes and papers for tomorrow, phone away', k: 'life' });
  const lo = Math.max(morn, from);
  // 3. prayers, each inside its own time, then the khatm portion
  const W = [['fajr', T.sunrise], ['dhuhr', T.asr], ['asr', T.maghrib], ['maghrib', T.isha], ['isha', bed - 20]], pages = khatm(date), per = Math.ceil(pages / 5), rmin = Math.min(40, up5(per * 1.5));
  for (const [k, end] of W) {
    if ((k === 'fajr' && hasF) || (k === 'dhuhr' && wd === 5 && B.some(b => b.pr === 'Dhuhr')) || done[EN[k]] || from >= end) continue;
    let s = slot(20, T[k], end - 5); if (s < 0) s = slot(10, T[k], end);
    if (s < 0) { warn.push(`${EN[k]} falls inside your appointment. Pray it there, before ${t12(H(end))}.`); continue; }
    add(s, free(s, s + 20) ? 20 : 10, { t: AR[k], sub: 'الأذان ' + t12(H(T[k])).replace('AM', 'ص').replace('PM', 'م'), k: 'pray', pr: EN[k] });
  }
  for (const e of F) if (!e.cls && e.go > lo + 20) { const s = slot(20, lo, e.go, true); if (s >= 0) add(s, 20, { t: 'Prepare for ' + e.title, sub: 'Your 3 main points, the numbers and papers you need, keys and phone charged', k: 'event' }); }
  const inRt = hasF && items.some(i => /khatm|quran|قرآن|القران|ورد/i.test(i.t)), wn = +(S().khatm[date.slice(0, 7)] || {}).wird ? 'الورد اليومي' : 'ورد الختمة'; // the Fajr portion is read inside the morning routine
  if (pages) { let n = inRt ? 1 : 0; for (const b of B.filter(b => b.pr && n * per < pages && !(inRt && b.pr === 'Fajr')).sort((a, z) => a.s - z.s)) { if (n * per >= pages) break; const s = slot(rmin, b.e, b.e + 90); if (s >= 0) { add(s, rmin, { t: `${wn}: ${pg(Math.min(per, pages - n * per))}`, sub: '', k: 'pray' }); n++; } } const miss = pages - n * per; if (miss > 0 && !from) { const s = slot(Math.min(60, up5(miss * 1.5)), lo, bed - 20, true); if (s >= 0) add(s, Math.min(60, up5(miss * 1.5)), { t: `${wn}: ${pg(miss)}`, sub: '', k: 'pray' }); } }
  // 4. food, adhkar and hifz
  const fast = wd === 1 || wd === 4;
  if (fast) { const m = B.find(b => b.pr === 'Maghrib'), s = m ? slot(40, m.e, m.e + 90) : -1; if (s >= 0) add(s, 40, { t: 'Iftar', sub: 'If you are fasting. If not, have lunch around 2 PM', k: 'meal' }); }
  else { let s = slot(30, 750, 990); if (s >= 0) add(s, 30, { t: 'Lunch', sub: '', k: 'meal' }); s = slot(30, 1110, bed - 45); if (s >= 0) add(s, 30, { t: 'Dinner', sub: '', k: 'meal' }); }
  { const s = done.AdhkarM ? -1 : slot(10, T.asr, T.isha); if (s >= 0) add(s, 10, { t: 'أذكار المساء', sub: '', k: 'pray' }); }
  const hz = S().hifz.settings || {}, hl = S().hifzlog[date] || {};
  if (!hl.new) { const a = isT(hz.newTime) ? slot(30, M(hz.newTime), M(hz.newTime) + 60) : -1, s = a >= 0 ? a : slot(30, lo, bed - 20); if (s >= 0) add(s, 30, { t: `حفظ جديد: ${hz.newLines || 5} أسطر`, sub: '', k: 'pray' }); }
  if (!hl.rev) { const a = isT(hz.revTime) ? slot(20, M(hz.revTime), M(hz.revTime) + 60) : -1, s = a >= 0 ? a : slot(20, T.maghrib, bed - 20); if (s >= 0) add(s, 20, { t: `مراجعة الحفظ: ${pg(hz.revPages || 5)}`, sub: '', k: 'pray' }); }
  // 5. focused work: today's tasks, then courses in their usual slot, then the project with the nearest deadline
  let focus = 0; const CAP = 390, steps = Object.values(S().study || {}).flatMap(s => ((s.plan || {}).steps || []).map(p => [s.title + '|' + p.title, +p.mins]));
  const work = (o, len, a, b) => { let left = len, any = false; while (left > 0 && focus < CAP) { let l = Math.min(90, left), s = -1; if (any && left < 30) break; for (; l >= Math.min(30, left); l -= 15) { s = slot(l + 10, a, b); if (s >= 0) break; s = slot(l, a, b); if (s >= 0) break; } if (s < 0) break; add(s, l, { ...o }); focus += l; left -= l; any = true; } if (!any) out.push(o.t); else if (left >= 30) out.push(`${o.t} (${dur(left)} left)`); };
  const CR = Object.values(S().courses).filter(c => (!c.start || c.start <= date) && (!c.end || c.end >= date) && +c.hoursDone < +c.hours).sort((x, y) => String(x.end || '9').localeCompare(String(y.end || '9'))).map(c => {
    const sl = String(c.slot || ''), h = parseFloat((sl.match(/([\d.]+)\s*h/) || [])[1]) || 0;
    return { h, off: /weekend/i.test(sl) && wd !== 5 && wd !== 6, own: /morning|evening|night/i.test(sl), a: /evening|night/i.test(sl) ? T.maghrib : lo, b: /morning/i.test(sl) ? T.dhuhr : bed - 20, o: { t: c.name, sub: c.provider || 'Course', k: 'course', url: plUrl(c.link) } };
  }).filter(c => c.h && !c.off);
  for (const c of CR) if (c.own && c.h <= 2) { const len = c.h * 60, s = slot(len, c.a, c.b); if (s >= 0 && focus + len <= CAP) { add(s, len, c.o); focus += len; c.ok = true; } }
  const pend = Object.entries(S().tasks).filter(([, t]) => !t.done && !isT(t.time) && t.date && t.date <= date).sort((a, b) => b[1].date.localeCompare(a[1].date));
  const now = pend.filter(([, t]) => t.date === date), late = pend.filter(([, t]) => t.date < date).slice(0, 2);
  for (const [id, t] of [...now, ...late]) { const st = steps.find(x => x[0] === t.from + '|' + t.title), ar = /[\u0600-\u06FF]/.test(t.title); work({ t: t.title, sub: [t.from, t.date < date ? 'late since ' + fmt(t.date) : ''].filter(Boolean).join(' · '), k: ar ? 'pray' : 'task', tk: id, url: plUrl(t.link) }, st && st[1] || (t.from ? 60 : 45), lo, bed - 20); }
  for (const c of CR) if (!c.ok) { if (slot(30, c.a, c.b) >= 0) work(c.o, c.h * 60, c.a, c.b); else work(c.o, c.h * 60, lo, bed - 20); }
  const P = Object.values(S().projects).filter(p => p.deadline && p.deadline >= date).sort((a, b) => a.deadline.localeCompare(b.deadline))[0];
  if (P && focus < CAP && !now.some(([, t]) => S().projects[t.project] === P)) { const m = (P.milestones || []).find(m => !m.done), n = out.length; work({ t: P.name + ' work session', sub: m ? 'Next: ' + m.t : '', k: 'task', c: P.color }, 90, lo, bed - 20); if (n < out.length) out.length = n; }
  B.push({ s: bed, e: bed, t: 'Sleep', sub: `Up at ${t12(H(tw))} tomorrow`, k: 'life' });
  const R = B.filter(b => b.e > from || b.k === 'event').sort((a, b) => a.s - b.s || a.e - b.e).map(({ s, e, ...o }) => ({ s: H(s), e: H(e), ...o }));
  return { at: new Date().toISOString(), date, blocks: R, warn: [...new Set(warn)], out: [...new Set(out)], wake: H(wake), tick: {}, sig: sig(date) };
}
let day = '';
function make(date, silent) {
  const old = S().dayplan[date], now = date === today() ? M(cairo().hm) : 0, p = build(date, now);
  if (old && date === today()) { const past = (old.blocks || []).filter(b => M(b.e) <= now && b.k !== 'event'); p.blocks = [...past, ...p.blocks.filter(b => !past.some(q => q.s === b.s && q.t === b.t))].sort((a, b) => a.s.localeCompare(b.s)); p.tick = old.tick || {}; } else if (old) p.tick = old.tick || {};
  put('dayplan', date, p); if (!silent) day = date; render(); return p;
}
const name = d => d === today() ? 'Today' : d === addDays(today(), 1) ? 'Tomorrow' : parse(d).toLocaleDateString('en-GB', { weekday: 'long' });
const isDone = (p, b) => b.tk ? !!(S().tasks[b.tk] || {}).done : b.pr ? !!(S().prayed[p.date] || {})[b.pr] : !!(p.tick || {})[b.s + b.t];
function list(date, box) {
  const p = S().dayplan[date]; if (!p) return '';
  const now = date === today() ? cairo().hm : '';
  return `<div class="dp-l">${p.blocks.map((b, i) => {
    const d = isDone(p, b), on = now && b.s <= now && now < b.e, ar = /^[\u0600-\u06FF]/.test(b.t), e = b.ev && (b.ec === 'uni' ? S().uni : S().events)[b.ev];
    return `<div class="dp-i ${d ? 'done' : ''} ${on ? 'on' : ''}" style="--c:${esc(b.c || COL[b.k] || COL.life)}"><time>${esc(t12(b.s))}${b.e !== b.s ? `<small>${dur(M(b.e) - M(b.s))}</small>` : ''}</time><div class="dp-b"><b ${ar ? 'lang="ar"' : ''} dir="auto">${esc(b.t)}</b>${b.sub ? `<small dir="auto">${esc(b.sub)}</small>` : ''}${box && e ? `<span class="dp-o"><label>Lasts <select data-dpe="${esc(b.ev)}|${b.ec}|mins">${[...new Set([30, 60, 90, 120, 180, 240, 360, evMins(e)])].sort((x, y) => x - y).map(n => `<option value="${n}" ${n === evMins(e) ? 'selected' : ''}>${dur(n)}</option>`).join('')}</select></label><label>Travel <select data-dpe="${esc(b.ev)}|${b.ec}|travel">${[...new Set([0, 15, 30, 45, 60, 90, 120, evTrav(e)])].sort((x, y) => x - y).map(n => `<option value="${n}" ${n === evTrav(e) ? 'selected' : ''}>${n ? dur(n) : 'none'}</option>`).join('')}</select></label></span>` : ''}${b.url ? `<a href="${esc(b.url)}" target="_blank" rel="noopener">Open ↗</a>` : ''}</div>${box && b.k !== 'travel' && b.t !== 'Sleep' ? `<input type="checkbox" data-dpt="${date}|${i}" ${d ? 'checked' : ''} aria-label="Done: ${esc(b.t)}">` : ''}</div>`;
  }).join('')}</div>${p.warn.length ? `<div class="dp-w">${p.warn.map(w => `<p>⚠️ ${esc(w)}</p>`).join('')}</div>` : ''}${p.out.length ? `<p class="dp-x"><b>Didn't fit:</b> ${p.out.map(esc).join(' · ')}</p>` : ''}`;
}
function render() {
  const el = $('dp'); if (!el) return; const td = today(), tm = addDays(td, 1);
  if (!day || day < td) day = S().dayplan[tm] && (cairo().hm >= '18:00' || !S().dayplan[td]) ? tm : td;
  const D = [td, tm]; if (!D.includes(day)) D.push(day); const p = S().dayplan[day];
  el.innerHTML = `<div class="sec"><h2>Day plan</h2><div class="row dp-d">${D.map(d => `<button type="button" data-dpd="${d}" class="${d === day ? 'pri' : ''}">${name(d)}</button>`).join('')}</div></div>
  ${p ? list(day, true) : `<p class="mute" style="margin:0 0 10px">No plan for ${name(day).toLowerCase()} yet. Tell Fishoo what you have, or make one from your calendar and tasks.</p>`}
  <button type="button" data-dpm="${day}" style="margin-top:12px">${p ? (day === td ? 'Plan the rest of today again' : 'Plan again') : 'Plan ' + name(day).toLowerCase()}</button>`;
}
document.addEventListener('click', e => { const t = e.target.closest('[data-dpd],[data-dpm]'); if (!t) return; if (t.dataset.dpm) return make(t.dataset.dpm); day = t.dataset.dpd; render(); });
document.addEventListener('change', e => {
  const d = e.target.dataset || {};
  if (d.dpt) { const [dt, i] = d.dpt.split('|'), p = S().dayplan[dt], b = p && p.blocks[+i]; if (!b) return; const v = e.target.checked;
    if (b.tk && S().tasks[b.tk]) put('tasks', b.tk, { ...S().tasks[b.tk], done: v }); else if (b.pr) put('prayed', dt, { ...(S().prayed[dt] || {}), [b.pr]: v }); else put('dayplan', dt, { ...p, tick: { ...(p.tick || {}), [b.s + b.t]: v } }); return X.render(); }
  if (d.dpe) { const [id, col, f] = d.dpe.split('|'), x = S()[col][id]; if (!x) return; const n = { ...x, [f]: +e.target.value }; put(col, id, n); remember(n); make(x.date || x.due); }
});
function remember(e) { const k = keyOf(e); if (!k) return; const s = sets(), o = { ...((s.places || {})[k] || {}) }; if (+e.mins) o.mins = +e.mins; if (e.travel !== undefined && e.travel !== '') o.travel = +e.travel; put('dayplan', 'settings', { ...s, places: { ...(s.places || {}), [k]: o } }); }
/* after Fishoo or the form changes his calendar: join doubles, then plan every day that changed */
const snap = () => Object.fromEntries([['events', S().events], ['uni', S().uni], ['tasks', S().tasks]].flatMap(([c, L]) => Object.entries(L).filter(([, e]) => e && e.date && isT(e.time)).map(([id, e]) => [c + '|' + id, e.date + '|' + (e.done ? '' : e.time) + '|' + (c === 'tasks' ? '' : e.title + '|' + (e.place || ''))])));
function changed(before, o = {}) {
  const A = snap(), days = new Set(), td = today();
  for (const [k, v] of Object.entries(A)) if (before[k] !== v) { days.add(v.split('|')[0]); if (before[k]) days.add(before[k].split('|')[0]); }
  for (const k of Object.keys(A)) { if (before[k] || !/^(events|tasks)/.test(k)) continue; const [c, id] = k.split('|'), n = S()[c][id]; if (!n || n.done) continue;
    const twin = Object.entries(S().events).find(([i, e]) => !(c === 'events' && i === id) && !e.done && e.date === n.date && e.time === n.time); if (!twin) continue;
    if (c === 'events') put('events', twin[0], { ...twin[1], title: n.title || twin[1].title, place: n.place || twin[1].place || '', notes: n.notes || twin[1].notes || '' }); del(c, id); }
  if (o.date) days.add(o.date);
  if (o.date && (o.mins || o.travel !== undefined)) { const L = Object.entries(S().events).filter(([i, e]) => e.date === o.date && !e.done), t = L.find(([, e]) => o.time && e.time === o.time) || L.find(([i]) => !before['events|' + i]) || (L.length === 1 ? L[0] : null); if (t) { const n = { ...t[1], ...(o.mins ? { mins: o.mins } : {}), ...(o.travel !== undefined ? { travel: o.travel } : {}) }; put('events', t[0], n); remember(n); } }
  const L = [...days].filter(d => d >= td && d <= addDays(td, 14)).sort(); L.forEach(d => make(d, true)); if (L.length) { day = o.date && L.includes(o.date) ? o.date : L[0]; render(); } return L;
}
/* understands "I have X tomorrow at 10" in English, Arabic and Franco without any AI, for when Gemini is busy */
function parseMsg(msg) {
  let t = ' ' + String(msg || '').toLowerCase().replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652]/g, '').replace(/\s+/g, ' ') + ' ';
  const has = r => r.test(t);
  if (!has(/\bi have\b|\bi've got\b|\bgot an?\b|meeting|appointment|\bvisit|\bexam\b|\b3and[iy]\b|\bm3a[iy]a?\b|\bme3ad\b|ma3ad|عندي|معاد|موعد|اجتماع|ميتنج|مقابله|\bplan\b|خطه|رايح|\braye7\b/)) return null;
  const D = [[/ba3d bokra|بعد بكره|after tomorr?ow/, 2], [/bokra|bukra|بكره|tomm?orr?ow|\btmrw\b/, 1], [/today|tonight|naharda|النهارده|انهارده|اليوم/, 0]], WD = [/sunday|\b7ad\b|el7ad|الاحد|يوم الحد/, /monday|etneen|itnein|الاتنين|الاثنين/, /tuesday|talat\b|taleta|التلات|الثلاثاء/, /wednesday|arba3|الاربع/, /thursday|khamis|5amis|الخميس/, /friday|gom3a|الجمعه/, /saturday|\bsabt|elsabt|السبت/];
  let n = -1; for (const [r, k] of D) if (has(r)) { n = k; break; }
  if (n < 0) { const w = WD.findIndex(r => r.test(t)), c = parse(today()).getDay(); if (w >= 0) n = (w - c + 7) % 7 || 7; } if (n < 0) return null;
  const date = addDays(today(), n);
  let mins; if (has(/sa3teen|sa3etein|sa3tein|ساعتين|two hours/)) mins = 120; else { const m = t.match(/(\d+(?:\.\d)?) ?(?:hours?|hrs?|h\b|sa3at|ساعات)/); if (m) mins = Math.round(+m[1] * 60); else { const q = t.match(/(\d{2,3}) ?(?:min|d2i2a|di2i2a|دقيقه)/); if (q) mins = +q[1]; else if (has(/an hour|one hour|sa3a wa7da|ساعه واحده/)) mins = 60; } }
  const u = t.replace(/(\d+(?:\.\d)?) ?(?:hours?|hrs?|h\b|sa3at|ساعات|min\w*|d2i2a|di2i2a|دقيقه)/g, ' ');
  const m = u.match(/(?:\bat|\bsa3a|\bel ?sa3a|الساعه|@) ?(\d{1,2})(?:[:.](\d{2}))?/) || u.match(/\b(\d{1,2})(?::(\d{2}))? ?(?=am\b|pm\b|a\.m|p\.m|el sob7|elsob7|sob7|الصبح|صباحا|بالليل|belel|bellel|مساء|ص |م )/) || u.match(/\b(\d{1,2}):(\d{2})\b/);
  let time = ''; if (m && +m[1] < 24) { let h = +m[1], mi = +(m[2] || 0); if (/^\W*(w|we|و) ?(nos|noss|نص)/.test(u.slice(m.index + m[0].length))) mi = 30;
    const am = /\bam\b|a\.m|sob7|الصبح|صباحا|morning|fagr|الفجر/.test(u), pm = /\bpm\b|p\.m|belel|bellel|بالليل|مساء|evening|night|3asr|العصر|maghrib|المغرب|do7r|dohr|الظهر|afternoon/.test(u);
    if (h < 12 && (pm && !am || !am && h >= 1 && h <= 6)) h += 12; if (h === 12 && am && !pm) h = 0; time = H(h * 60 + mi); }
  const meet = has(/meeting|ميتنج|اجتماع|ejtema3|egtema3/), P = [[/masna3|factory|مصنع/, 'Factory', 'مصنع التمساح'], [/dentist|asnan|اسنان/, 'Dentist', 'Dentist'], [/doctor|doktor|دكتور/, 'Doctor', 'Doctor'], [/\bbank|\bnbd|بنك/, 'Bank', 'Bank'], [/university|\buni\b|gam3a|\btkh\b|جامعه|كليه/, 'University', 'University']].find(x => has(x[0])), ex = has(/\bexam\b|emte7an|امتحان/);
  const title = P ? P[1] + (meet ? ' meeting' : ex ? ' exam' : P[1] === 'Dentist' || P[1] === 'Doctor' ? ' appointment' : ' visit') : meet ? 'Meeting' : ex ? 'Exam' : '';
  return { date, time, mins, title, place: P ? P[2] : '' };
}
/* the AI's save is checked against what he really said: right day, nothing missing, never as a task */
function verify(msg, before, reply) {
  const p = parseMsg(msg); if (!p) return {}; const done = [];
  if (p.time) {
    for (const c of ['events', 'tasks', 'uni']) for (const [id, e] of Object.entries(S()[c])) { if (!e || before[c + '|' + id] || e.done || e.time !== p.time || !e.date) continue;
      if (c === 'tasks' && p.title) { del('tasks', id); put('events', id, { title: e.title, date: p.date, time: e.time, place: p.place, notes: '', done: false }); } else if (e.date !== p.date) put(c, id, { ...e, date: p.date }); }
    const there = fixedOn(p.date).some(e => e.time === p.time) || Object.values(S().tasks).some(t => t.date === p.date && t.time === p.time);
    if (!there && !/[?؟]/.test(reply) && !/cancel|delete|remove|الغ|امسح|شيل|\b(el8y|elghy|ems7|sheel)\b/i.test(msg)) { put('events', X.uid(), { title: p.title || 'Appointment', date: p.date, time: p.time, place: p.place, notes: String(msg).slice(0, 300), done: false }); done.push(`Meeting added: ${p.title || 'Appointment'} · ${p.date} ${p.time}`); }
  }
  return { date: p.time || fixedOn(p.date).length || /plan|خطه|خطة|ezabat|ezbot|zabat|ظبط|اظبط|نظم/i.test(msg) ? p.date : undefined, time: p.time, mins: p.mins, done };
}
function offline(msg, before) {
  const p = parseMsg(msg); if (!p) return null; const same = Object.values(S().events).find(e => !e.done && e.date === p.date && (!p.time || e.time === p.time));
  if (!p.time && !same && p.title) return { reply: `What time is it on ${name(p.date).toLowerCase()}? Tell me the day and the time together and I'll plan around it.`, done: [] };
  const o = { date: p.date, time: p.time, mins: p.mins }; let done = [];
  if (p.time && !same) { const id = X.uid(); put('events', id, { title: p.title || 'Appointment', date: p.date, time: p.time, place: p.place, notes: String(msg).slice(0, 300), done: false }); done = [`Meeting added: ${p.title || 'Appointment'} · ${p.date} ${p.time}`]; }
  changed(before, o); return { reply: 'Gemini is busy, so I planned this one myself. Check the title and time.\n' + words(p.date), done, plan: p.date };
}
/* keeps things right on every device: joins doubles that arrive late and replans a day whose appointments changed */
const sig = d => fixedOn(d).map(e => [e.id, e.time, e.title, e.mins, e.travel].join('~')).join('|') + '#' + ((S().khatm[d.slice(0, 7)] || {}).wird || (S().khatm[d.slice(0, 7)] || {}).goal || 0);
function tidy() {
  const seen = {}; for (const [id, e] of Object.entries(S().events).sort((a, b) => a[0].localeCompare(b[0]))) { if (e.done || !isT(e.time) || e.date < today()) continue; const k = e.date + e.time, f = seen[k]; if (!f) { seen[k] = id; continue; } const x = S().events[f]; put('events', f, { ...x, place: x.place || e.place || '', notes: x.notes || e.notes || '' }); del('events', id); }
  for (const [d, p] of Object.entries(S().dayplan)) if (d >= today() && p.blocks && p.sig !== undefined && p.sig !== sig(d)) make(d, true);
}
function brief() { const L = [today(), addDays(today(), 1)].filter(d => S().dayplan[d]).map(d => `${name(d)} ${d}: ` + S().dayplan[d].blocks.filter(b => b.k !== 'travel').map(b => `${b.s} ${b.t}`).join('; ')); return L.join('\n').slice(0, 1300); }
function words(d) { const p = S().dayplan[d]; if (!p) return ''; const ev = p.blocks.filter(b => b.k === 'event' && b.ev), go = p.blocks.find(b => /^Leave for/.test(b.t)); return `${name(d)}, ${fmt(d)}, is planned${ev.length ? ' around ' + ev.map(b => `${b.t} at ${t12(b.s)}`).join(' and ') : ''}.${p.wake && d !== today() ? ` Wake up at ${t12(p.wake)}` + (go ? `, leave at ${t12(go.s)}.` : '.') : ''}`; }
return { renderPlan: render, planList: list, planMake: make, planSnap: snap, planChanged: changed, planBrief: brief, planWords: words, planOffline: offline, planVerify: verify, planTidy: tidy, parseMsg };
};
