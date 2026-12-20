/* أذكار الصباح والمساء – text and audio from Hisn al-Muslim (hisnmuslim.com).
   Tap a card to count it down; when every dhikr is done (or you tap Done) it is ticked for today. */
{
const SRC = 'https://www.hisnmuslim.com/api/ar/27.json';
const $ = i => document.getElementById(i);
const L = () => window.LIFE;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const arNum = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const AR = 'https://archive.org/download/makkah-live.-net-athkar-01/MakkahLive.Net_athkar_';
const RECS = { afasy: ['Mishary Alafasy', '03', '04'], abbad: ['Fares Abbad', '05', '06'], jibril: ['Muhammad Jibril', '07', '08'], hisn: ['Hisn al-Muslim (one by one)'] };
let rec = localStorage.getItem('adk-rec') || 'afasy';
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
      <div class="adk-f"><button type="button" class="adk-play" data-p="${i}" aria-label="Listen">▶</button><span class="mute">${x.n > 1 ? `Repeat ${x.n} times` : 'Once'}</span><b class="adk-c">${done ? '✓' : arNum(left)}</b></div></div>`;
  }).join('');
  const all = items.length && finished === items.length, d = isDone();
  $('adk-prog').textContent = items.length ? `${finished} of ${items.length}` : '';
  $('adk-bar').style.width = items.length ? (finished / items.length * 100) + '%' : '0';
  $('adk-done').textContent = d ? '✓ Done for today' : 'Mark as done';
  $('adk-done').classList.toggle('on', d);
  if (all && !d) setDone(true);
  hl();
}
function hl() { const p = window.PLAYER; document.querySelectorAll('.adk').forEach(e => e.classList.toggle('playing', p.owner === 'adhkar' && !(p.track && p.track.full) && +e.dataset.i === p.index)); }
function play(from) {
  const name = mode === 's' ? 'أذكار الصباح' : 'أذكار المساء';
  window.PLAYER.play({ owner: 'adhkar', index: from, tracks: items.map((x, i) => ({ src: x.a, title: `${name} · ${i + 1}/${items.length}`, artist: 'حصن المسلم', album: name })), onTrack: () => { hl(); const e = document.querySelector('.adk.playing'); if (e && !document.hidden && location.hash.startsWith('#adhkar')) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, onStop: hl, go: () => { location.hash = '#adhkar'; } });
}
function playAll() {
  if (rec === 'hisn') return play(0);
  const r = RECS[rec], name = mode === 's' ? 'أذكار الصباح' : 'أذكار المساء';
  window.PLAYER.play({ owner: 'adhkar', index: 0, tracks: [{ src: AR + (mode === 's' ? r[1] : r[2]) + '.mp3', title: name, artist: r[0], album: name, full: true }], onTrack: hl, onStop: hl, go: () => { location.hash = '#adhkar'; } });
}
function fromHash() { const h = location.hash; if (h === '#adhkar-s') mode = 's'; if (h === '#adhkar-m') mode = 'm'; if (h.startsWith('#adhkar')) load().then(render); }
addEventListener('hashchange', fromHash);
addEventListener('DOMContentLoaded', () => {
  $('adk-list').addEventListener('click', e => {
    const pb = e.target.closest('.adk-play'); if (pb) { play(+pb.dataset.p); return; }
    const card = e.target.closest('.adk'); if (!card) return; const x = items[+card.dataset.i]; const c = counts();
    c[x.id] = Math.min(x.n, (c[x.id] || 0) + 1); localStorage.setItem(key(), JSON.stringify(c));
    if (navigator.vibrate) navigator.vibrate(c[x.id] >= x.n ? 30 : 8); render();
  });
  $('adk-mode').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { mode = b.dataset.m; render(); } });
  $('adk-all').onclick = () => playAll();
  $('adk-rec').innerHTML = Object.entries(RECS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join(''); $('adk-rec').value = rec;
  $('adk-rec').onchange = () => { rec = $('adk-rec').value; localStorage.setItem('adk-rec', rec); if (window.PLAYER.owner === 'adhkar') playAll(); };
  $('adk-done').onclick = () => setDone(!isDone());
  $('adk-reset').onclick = () => { localStorage.removeItem(key()); render(); };
  fromHash();
});
window.ADHKAR = { render: () => { if (items.length) render(); } };
}
