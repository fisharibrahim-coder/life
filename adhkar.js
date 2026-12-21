/* أذكار الصباح والمساء – text and audio from Hisn al-Muslim (hisnmuslim.com).
   Tap a card to count it down; when every dhikr is done (or you tap Done) it is ticked for today. */
{
const SRC = 'https://www.hisnmuslim.com/api/ar/27.json';
const $ = i => document.getElementById(i);
const L = () => window.LIFE;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const arNum = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const AR = 'https://archive.org/download/makkah-live.-net-athkar-01/MakkahLive.Net_athkar_';
const RECS = { rep: ['🔁 ذكرًا ذكرًا بعدد مراته'], afasy: ['تلاوة كاملة · مشاري العفاسي', '03', '04'], abbad: ['تلاوة كاملة · فارس عباد', '05', '06'], jibril: ['تلاوة كاملة · محمد جبريل', '07', '08'] };
let rec = localStorage.getItem('adk-rec2') || 'rep';
let big = localStorage.getItem('adk-big') || 'listen'; // a 100-times dhikr: listen to all of it, or count it in the tasbeeh
const TIMES = { 2: 'مَرَّتَيْنِ', 3: 'ثَلَاثَ مَرَّاتٍ', 4: 'أَرْبَعَ مَرَّاتٍ', 5: 'خَمْسَ مَرَّاتٍ', 6: 'سِتَّ مَرَّاتٍ', 7: 'سَبْعَ مَرَّاتٍ', 8: 'ثَمَانِيَ مَرَّاتٍ', 9: 'تِسْعَ مَرَّاتٍ', 10: 'عَشْرَ مَرَّاتٍ', 33: 'ثَلَاثًا وَثَلَاثِينَ مَرَّةً', 100: 'مِائَةَ مَرَّةٍ' };
const timesAr = n => TIMES[n] ? 'يُقَالُ ' + TIMES[n] : `يُقَالُ ${arNum(n)} مَرَّة`;
const timesTxt = n => n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتان' : n <= 10 ? `${arNum(n)} مرات` : `${arNum(n)} مرة`;
const toTasbeeh = x => x.n >= 33 && big === 'tasbeeh';
let items = [], mode = (h => h >= 3 && h < 14 ? 's' : 'm')(new Date().getHours());
const aDate = () => { if (mode === 'm' && new Date().getHours() < 3) return new Date(Date.now() - 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }); return L().today(); };
const key = () => `adk-${aDate()}-${mode}`;
const counts = () => { try { return JSON.parse(localStorage.getItem(key()) || '{}'); } catch (e) { return {}; } };
const flag = () => mode === 's' ? 'AdhkarS' : 'AdhkarM';
const isDone = () => !!((L().S.prayed || {})[aDate()] || {})[flag()];
function setDone(v) { const d = aDate(), l = { ...((L().S.prayed || {})[d] || {}) }; l[flag()] = v; L().put('prayed', d, l); }

async function load() {
  if (items.length) return;
  try { const c = JSON.parse(localStorage.getItem('adk-items') || 'null'); if (c && c.length) items = c; } catch (e) { }
  try {
    const j = await fetch(SRC).then(r => r.json()); const list = Object.values(j)[0];
    items = list.map(x => ({ id: x.ID, t: String(x.ARABIC_TEXT || '').trim(), n: Math.max(1, +x.REPEAT || 1), a: String(x.AUDIO || '').replace(/^http:/, 'https:') }));
    localStorage.setItem('adk-items', JSON.stringify(items));
  } catch (e) { if (!items.length) $('adk-list').innerHTML = '<p class="mute">Could not load the adhkar. Open this once with internet and they will be saved for offline.</p>'; }
}
function render() {
  if (!$('adk-list')) return;
  document.querySelectorAll('#adk-mode button').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
  const c = counts(); let finished = 0;
  $('adk-list').innerHTML = items.map((x, i) => {
    const done = (c[x.id] || 0) >= x.n; if (done) finished++;
    const left = Math.max(0, x.n - (c[x.id] || 0));
    return `<div class="adk${done ? ' done' : ''}" data-i="${i}"><div class="adk-t">${esc(x.t)}</div>
      <div class="adk-f"><button type="button" class="adk-play" data-p="${i}" aria-label="استمع">▶</button><span class="mute">${timesTxt(x.n)}</span>${x.n >= 33 && !done ? `<button type="button" class="adk-tsb" data-ts="${i}">📿 في المسبحة</button>` : ''}<b class="adk-c">${done ? '✓' : arNum(left)}</b></div></div>`;
  }).join('');
  const all = items.length && finished === items.length, d = isDone();
  $('adk-prog').textContent = items.length ? `${arNum(finished)} من ${arNum(items.length)}` : '';
  $('adk-bar').style.width = items.length ? (finished / items.length * 100) + '%' : '0';
  $('adk-done').textContent = d ? '✓ تمت اليوم' : 'تمت ✓';
  $('adk-done').classList.toggle('on', d);
  if (all && !d) setDone(true);
  hl();
}
function hl() { const p = window.PLAYER, t = p.track; document.querySelectorAll('.adk').forEach(e => e.classList.toggle('playing', p.owner === 'adhkar' && !!t && !t.full && t.i === +e.dataset.i)); }
function bump(i, by = 1) { const x = items[i]; if (!x) return; const c = counts(); c[x.id] = Math.min(x.n, (c[x.id] || 0) + by); localStorage.setItem(key(), JSON.stringify(c)); render(); }
/* hands-free: every dhikr in order, each said as many times as the Sunnah says, with its count announced first */
function play(from, only) {
  const name = mode === 's' ? 'أذكار الصباح' : 'أذكار المساء', c = counts(), tracks = [];
  const list = only ? [from] : items.map((_, i) => i).filter(i => i >= from && (c[items[i].id] || 0) < items[i].n);
  if (!list.length) list.push(from);
  for (const i of list) {
    const x = items[i], left = Math.max(1, x.n - (c[x.id] || 0)), tsb = toTasbeeh(x);
    if (x.n > 1 && window.DUAURL) tracks.push({ i, ann: true, title: `${name} · ${timesAr(x.n)}`, artist: 'حصن المسلم', album: name, resolve: async () => ({ src: await window.DUAURL(timesAr(x.n)), i, ann: true, title: timesAr(x.n), artist: name, album: name }) });
    tracks.push({ i, src: x.a, reps: tsb ? 1 : left, tsb, title: `${name} · ${i + 1}/${items.length}${x.n > 1 ? ' · ' + timesTxt(x.n) : ''}`, artist: tsb ? '📿 أكملها في المسبحة' : 'حصن المسلم', album: name });
  }
  let rep = 0;
  window.PLAYER.play({ owner: 'adhkar', index: 0, tracks,
    onTrack: (k, t) => { rep = 0; hl(); const e = document.querySelector('.adk.playing'); if (e && !document.hidden && location.hash.startsWith('#adhkar')) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); },
    repeat: () => { const t = window.PLAYER.track; if (!t || t.ann) return false; rep++; if (!t.tsb) bump(t.i); return rep < (t.reps || 1); },
    onError: () => setTimeout(() => window.PLAYER.next(), 300), // a count announcement that can't load is simply skipped
    onStop: hl, go: () => { location.hash = '#adhkar'; } });
  // prepare the count announcements in the background so they play without a gap
  if (window.DUAURL) [...new Set(list.map(i => items[i].n).filter(n => n > 1))].forEach(n => window.DUAURL(timesAr(n)).catch(() => { }));
}
function playAll() {
  if (rec === 'rep' || !RECS[rec]) return play(0);
  const r = RECS[rec], name = mode === 's' ? 'أذكار الصباح' : 'أذكار المساء';
  window.PLAYER.play({ owner: 'adhkar', index: 0, tracks: [{ src: AR + (mode === 's' ? r[1] : r[2]) + '.mp3', title: name, artist: r[0], album: name, full: true }], onTrack: hl, onStop: hl, go: () => { location.hash = '#adhkar'; } });
}
function fromHash() { const h = location.hash; if (h === '#adhkar-s') mode = 's'; if (h === '#adhkar-m') mode = 'm'; if (h.startsWith('#adhkar')) load().then(render); }
addEventListener('hashchange', fromHash);
addEventListener('DOMContentLoaded', () => {
  $('adk-list').addEventListener('click', e => {
    const pb = e.target.closest('.adk-play'); if (pb) { play(+pb.dataset.p, true); return; }
    const tb = e.target.closest('.adk-tsb'); if (tb) { const x = items[+tb.dataset.ts], left = x.n - (counts()[x.id] || 0); window.TASBEEH && window.TASBEEH.go({ ar: x.t.split('\n')[0].slice(0, 160), n: left, back: location.hash, onDone: () => bump(+tb.dataset.ts, x.n) }); return; }
    const card = e.target.closest('.adk'); if (!card) return; const x = items[+card.dataset.i]; const c = counts();
    c[x.id] = Math.min(x.n, (c[x.id] || 0) + 1); localStorage.setItem(key(), JSON.stringify(c));
    if (navigator.vibrate) navigator.vibrate(c[x.id] >= x.n ? 30 : 8); render();
  });
  $('adk-mode').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { mode = b.dataset.m; render(); } });
  $('adk-all').onclick = () => playAll();
  $('adk-rec').innerHTML = Object.entries(RECS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join(''); $('adk-rec').value = rec;
  $('adk-rec').onchange = () => { rec = $('adk-rec').value; localStorage.setItem('adk-rec2', rec); if (window.PLAYER.owner === 'adhkar') playAll(); };
  $('adk-big').value = big; $('adk-big').onchange = () => { big = $('adk-big').value; localStorage.setItem('adk-big', big); render(); };
  $('adk-done').onclick = () => setDone(!isDone());
  $('adk-reset').onclick = () => { localStorage.removeItem(key()); render(); };
  fromHash();
});
window.ADHKAR = { render: () => { if (items.length) render(); } };
}
