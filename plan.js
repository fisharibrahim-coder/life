/* Colourful weekly plan (Today) and learning hub (Learning). app.js passes in its data and helpers. */
window.PLAN = X => {
const { $, esc, today, addDays, parse, fmt, t12, uAll, uHolOn, bsOpen, bsShow } = X;
let plWeek = 0, plDay = null;
const PL_DAY = ['#2f7cf6', '#7c5cff', '#0f9d8f', '#e0457b', '#c98a00', '#1f9d55', '#ef6c1a']; // Sunday … Saturday
const PL_PAL = ['#0e8fb5', '#d6336c', '#0f9d8f', '#8a5a00', '#4f46e5', '#b4481e'];
const CL_TRACK = { everyday: ['Everyday Claude', '#c2572f'], code: ['Claude Code', '#6d4aff'], api: ['API and MCP', '#0b7fab'], teach: ['Teaching others', '#c22f6b'] };
function clTrack(t) { return /Code|Skills|Subagents|Builders/i.test(t) ? 'code' : /API|Protocol|Platform|Google Cloud|Bedrock/i.test(t) ? 'api' : /Teaching|Educators/i.test(t) ? 'teach' : 'everyday'; }
function plUrl(u) { return /^https:\/\//.test(u || '') ? u : ''; }
function plHost(u) { return /coursera\.org/.test(u) ? 'Coursera' : /skilljar\.com/.test(u) ? 'Anthropic Academy' : /youtu/.test(u) ? 'YouTube' : 'the source'; }
function plStudy() { return Object.entries(X.S.study || {}).filter(([, s]) => s.plan && (s.plan.steps || []).length).sort((a, b) => a[0].localeCompare(b[0])).map(([id, s], i) => ({ id, ...s, col: PL_PAL[i % PL_PAL.length] })); }
/* one colour, label and link for every task, used in the week, the day and the task list */
function taskMeta(t) {
  const p = X.S.projects[t.project]; if (p) return { col: p.color, lab: p.name, link: plUrl(t.link) };
  if (t.from === 'Claude courses') { const k = CL_TRACK[clTrack(t.title)]; return { col: k[1], lab: 'Claude course', link: plUrl(t.link) }; }
  if (t.from) { const s = plStudy().find(x => x.title === t.from); return { col: s ? s.col : '#7c5cff', lab: t.from.replace(/ Specialization$/, ''), link: plUrl(t.link || (s && s.link)) }; }
  if (/[\u0600-\u06FF]/.test(t.title)) return { col: '#1f9d55', lab: 'عبادة', link: '' };
  return { col: '#64748b', lab: 'Task', link: plUrl(t.link) };
}
function plItems(d) {
  const L = Object.entries(X.S.tasks).filter(([, t]) => t.date === d).map(([id, t]) => { const m = taskMeta(t); return { time: t.time || '', title: t.title, done: t.done, id, ...m }; });
  for (const e of Object.values(X.S.events)) if (e.date === d && !e.done) L.push({ time: e.time || '', title: e.title, col: '#d9412b', lab: ['Meeting', e.place].filter(Boolean).join(' · ') });
  for (const m of uAll('meet')) if (m.date === d && !m.done) L.push({ time: m.time || '', title: m.title, col: '#d6336c', lab: ['University meeting', m.place].filter(Boolean).join(' · ') });
  for (const x of uAll('study')) if (x.due === d && !x.done) L.push({ time: x.time || '', title: [x.module, x.topic].filter(Boolean).join(': '), col: '#d6336c', lab: x.type || 'University' });
  if (!uHolOn(d)) for (const c of uAll('class')) if (+c.day === parse(d).getDay()) L.push({ time: c.start || '', title: c.module, col: '#d6336c', lab: [c.type, c.room].filter(Boolean).join(' · ') });
  return L.sort((a, b) => (!!a.done - !!b.done) || (a.time || '99').localeCompare(b.time || '99'));
}
function plItem(x) {
  return `<div class="wk-i ${x.done ? 'done' : ''}" style="--c:${esc(x.col)}">${x.id ? `<input type="checkbox" data-tk="${esc(x.id)}" ${x.done ? 'checked' : ''} aria-label="Done: ${esc(x.title)}">` : '<span class="wk-dot"></span>'}<div class="tt"><b dir="auto">${esc(x.title)}</b><small><span dir="auto">${x.time ? esc(t12(x.time)) + ' · ' : ''}${esc(x.lab)}</span>${x.link ? ` <a href="${esc(x.link)}" target="_blank" rel="noopener">Open ↗</a>` : ''}</small></div></div>`;
}
function renderWeek() {
  const el = $('wk'); if (!el) return;
  const td = today(), start = addDays(td, plWeek * 7), D = Array.from({ length: 7 }, (_, i) => addDays(start, i)).map(d => ({ d, w: parse(d).getDay(), L: plItems(d) }));
  if (!D.some(x => x.d === plDay)) plDay = start;
  const all = D.flatMap(x => x.L), tasks = all.filter(x => x.id), ok = tasks.filter(x => x.done).length;
  const wd = (d, o) => parse(d).toLocaleDateString('en-GB', { weekday: o });
  el.innerHTML = `<div class="wk-h"><div><h2>Weekly plan</h2><span class="mute">${fmt(start)} to ${fmt(addDays(start, 6))} · ${all.length} item${all.length === 1 ? '' : 's'}${tasks.length ? ` · ${ok}/${tasks.length} tasks done` : ''}</span></div><div class="row" style="flex-wrap:nowrap;gap:6px;flex:none"><button type="button" data-wk="-1" aria-label="Previous week">‹</button>${plWeek ? '<button type="button" data-wk="0">This week</button>' : ''}<button type="button" data-wk="1" aria-label="Next week">›</button></div></div>
  <div class="wk-s">${D.map(x => `<button type="button" data-wd="${x.d}" class="${x.d === plDay ? 'on' : ''}" style="--d:${PL_DAY[x.w]}" aria-label="${esc(wd(x.d, 'long') + ' ' + fmt(x.d))}, ${x.L.length} items"><span>${wd(x.d, 'short')}</span><b>${parse(x.d).getDate()}</b><i>${x.L.slice(0, 4).map(k => `<u style="background:${esc(k.col)}"></u>`).join('')}</i></button>`).join('')}</div>
  <div class="wk-g">${D.map(x => `<div class="wk-d ${x.d === plDay ? 'on' : ''}" style="--d:${PL_DAY[x.w]}"><div class="wk-t"><b>${x.d === td ? 'Today' : x.d === addDays(td, 1) ? 'Tomorrow' : wd(x.d, 'long')}</b><span>${fmt(x.d)}${x.L.length ? ' · ' + x.L.length : ''}</span></div><div class="wk-l">${x.L.map(plItem).join('') || '<p class="mute">Free day</p>'}</div></div>`).join('')}</div>`;
}
function renderLearnHub() {
  if (!$('lh-plans')) return;
  const C = Object.values(X.S.courses), P = plStudy(), K = Object.entries(X.S.tasks).filter(([, t]) => t.from === 'Claude courses').sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })), kd = K.filter(([, t]) => t.done).length;
  const stepTask = (s, st) => Object.entries(X.S.tasks).find(([, t]) => t.from === s.title && t.title === st.title);
  $('lh-kpi').innerHTML = [['#2f7cf6', C.length, 'courses in progress'], ['#1f9d55', C.reduce((n, c) => n + (+c.hoursDone || 0), 0) + ' h', 'studied'], ['#7c5cff', P.length, 'plans by Fishoo'], ['#c2572f', kd + '/' + K.length, 'Claude courses done']].map(([c, n, l]) => `<div style="--c:${c}"><b>${n}</b><span>${l}</span></div>`).join('');
  $('lh-plans').innerHTML = P.map(s => {
    const T = s.plan.steps.map(st => [st, stepTask(s, st)]), n = T.filter(([, t]) => t && t[1].done).length, link = plUrl(s.link), mins = s.plan.steps.reduce((a, b) => a + (+b.mins || 0), 0);
    return `<div class="lh" style="--c:${s.col}"><div class="lh-t"><span>${esc(s.kind === 'course' ? 'Course' : s.kind === 'paper' ? 'Research paper' : 'Study')} · ${T.length} step${T.length === 1 ? '' : 's'} · ${Math.round(mins / 6) / 10} h</span><h3>${esc(s.title)}</h3><div class="lh-b"><i style="width:${Math.round(n / T.length * 100)}%"></i></div></div><div class="lh-c">${s.plan.goal ? `<p>${esc(s.plan.goal)}</p>` : ''}
    ${T.map(([st, t], i) => `<label class="lh-s ${t && t[1].done ? 'done' : ''}">${t ? `<input type="checkbox" data-tk="${esc(t[0])}" ${t[1].done ? 'checked' : ''}>` : `<em>${i + 1}</em>`}<span class="tt"><b>${esc(st.title)}</b><small>${st.date ? fmt((t && t[1].date) || st.date) + ' · ' : ''}${+st.mins || 0} min</small></span></label>`).join('')}
    <div class="row">${link ? `<a class="lh-go" href="${esc(link)}" target="_blank" rel="noopener">${s.kind === 'paper' ? 'Open the paper' : 'Open on ' + esc(plHost(link))} ↗</a>` : ''}<button type="button" data-lhp="${esc(s.id)}">${s.planAdded ? 'See plan and quiz' : 'Add to my tasks'}</button></div></div></div>`;
  }).join('') || '<p class="mute">No plans yet. Open any course or paper in Fishoo\'s daily brief and tap Plan.</p>';
  $('lh-cn').textContent = K.length ? `${kd} of ${K.length} done` : '';
  $('lh-key').innerHTML = K.length ? Object.values(CL_TRACK).map(([l, c]) => `<span style="--c:${c}">${l}</span>`).join('') : '';
  $('lh-claude').innerHTML = K.map(([id, t], i) => {
    const link = plUrl(t.link), k = CL_TRACK[clTrack(t.title)], nm = t.title.replace(/^Claude \d+\/\d+: /, ''), cs = /coursera\.org/.test(link);
    return `<div class="cc ${t.done ? 'done' : ''}" style="--c:${k[1]}"><div class="cc-n">${i + 1}</div><div class="tt"><b>${esc(nm)}</b><small>${k[0]} · ${fmt(t.date)}</small><div class="cc-l">${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${cs ? 'Coursera' : 'Anthropic Academy'} ↗</a>` : ''}${cs ? '<a class="alt" href="https://anthropic.skilljar.com/" target="_blank" rel="noopener">Free certificate ↗</a>' : ''}</div></div><input type="checkbox" data-tk="${esc(id)}" ${t.done ? 'checked' : ''} aria-label="Done: ${esc(nm)}"></div>`;
  }).join('') || '<p class="mute">No Claude courses in your tasks.</p>';
}
document.addEventListener('click', e => {
  const w = e.target.closest('[data-wk]'); if (w) { const n = +w.dataset.wk; plWeek = n ? plWeek + n : 0; plDay = null; renderWeek(); return; }
  const d = e.target.closest('[data-wd]'); if (d) { plDay = d.dataset.wd; renderWeek(); return; }
  const p = e.target.closest('[data-lhp]'); if (p) { const s = X.S.study[p.dataset.lhp]; if (s) { bsOpen({ id: p.dataset.lhp, kind: s.kind, title: s.title, link: plUrl(s.link), why: '', extra: '', cost: '' }); bsShow('plan'); } }
});
return { taskMeta, plUrl, plHost, renderWeek, renderLearnHub };
};
