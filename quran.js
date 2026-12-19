/* Quran reader: 3D book, page turning, word-by-word study, recitation, hifz marking.
   Text, word meanings and audio come from the quran.com API (api.quran.com, verses.quran.com). */
{
const API = 'https://api.quran.com/api/v4';
const AUDIO = 'https://verses.quran.com/';
const L = () => window.LIFE;
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const strip = s => String(s || '').replace(/<sup[^>]*>.*?<\/sup>/g, '').replace(/<[^>]+>/g, '');
const arNum = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

let chapters = [], page = +(localStorage.getItem('q-page') || 1), cache = {}, opened = false, busy = false;
async function getJSON(url) { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return r.json(); }
async function loadChapters() {
  if (chapters.length) return chapters;
  try { const c = JSON.parse(localStorage.getItem('q-ch') || 'null'); if (c && c.length === 114) return (chapters = c); } catch (e) { }
  const j = await getJSON(API + '/chapters?language=en');
  chapters = j.chapters.map(c => ({ id: c.id, ar: c.name_arabic, en: c.name_simple, tr: c.translated_name?.name, pages: c.pages, verses: c.verses_count }));
  try { localStorage.setItem('q-ch', JSON.stringify(chapters)); } catch (e) { }
  return chapters;
}
async function loadPage(p) {
  if (cache[p]) return cache[p];
  const j = await getJSON(`${API}/verses/by_page/${p}?words=true&word_fields=text_uthmani,line_number&fields=text_uthmani,chapter_id&translations=20&per_page=50&word_translation_language=en`);
  return (cache[p] = j.verses);
}
const juzOfPage = p => p <= 21 ? 1 : Math.min(30, Math.floor((p - 22) / 20) + 2);

/* ---------- memorised pages (shared with Hifz tab) ---------- */
function hz() { const s = L().S.hifz.settings || {}; return s; }
function memSet() { return new Set(hz().pages || []); }
function toggleMem(p) {
  const s = { ...(hz()) }; const set = new Set(s.pages || []);
  set.has(p) ? set.delete(p) : set.add(p);
  s.pages = [...set].sort((a, b) => a - b); s.pagesDone = s.pages.length; s.currentPage = p;
  L().put('hifz', 'settings', s);
}

/* ---------- page rendering ---------- */
function pageHTML(p, verses) {
  const lines = {}; const heads = {};
  for (const v of verses) {
    const [ch, vn] = v.verse_key.split(':').map(Number);
    for (const w of v.words) {
      (lines[w.line_number] ||= []).push({ w, v });
      if (vn === 1 && !heads[w.line_number] && w.position === 1) heads[w.line_number] = ch;
    }
  }
  const mem = memSet().has(p);
  let html = '';
  for (const ln of Object.keys(lines).map(Number).sort((a, b) => a - b)) {
    const ch = heads[ln];
    if (ch) { const c = chapters[ch - 1] || {}; html += `<div class="q-sura"><span>سُورَةُ ${esc(c.ar || '')}</span></div>${ch !== 1 && ch !== 9 ? '<div class="q-bas">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' : ''}`; }
    html += `<div class="q-line">${lines[ln].map(({ w, v }) => w.char_type_name === 'end' ? `<span class="q-end" data-vk="${v.verse_key}">${esc(w.text_uthmani)}</span>` : `<span class="q-w" data-vk="${v.verse_key}" data-pos="${w.position}">${esc(w.text_uthmani)}</span>`).join('')}</div>`;
  }
  const first = verses[0] ? chapters[+verses[0].verse_key.split(':')[0] - 1] : null;
  return `<div class="q-ph"><span>${esc(first ? first.ar : '')}</span><span>الجزء ${arNum(juzOfPage(p))}</span></div><div class="q-body">${html}</div><div class="q-pf">${mem ? '<b class="q-memb">✓ محفوظة</b>' : ''}<span>${arNum(p)}</span></div>`;
}
async function show(p, dir) {
  if (busy) return; p = Math.max(1, Math.min(604, p));
  busy = true; $('q-status').textContent = 'Loading page ' + p + '…';
  try {
    await loadChapters();
    const verses = await loadPage(p);
    const stage = $('q-stage'), cur = stage.querySelector('.q-page.cur');
    const nw = document.createElement('div'); nw.className = 'q-page'; nw.innerHTML = pageHTML(p, verses);
    if (cur && dir && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // 3D page turn: next page flips toward the right (Arabic books open right-to-left)
      nw.classList.add('under'); stage.appendChild(nw);
      cur.classList.add(dir > 0 ? 'turn-next' : 'turn-prev');
      await new Promise(r => setTimeout(r, 620));
      cur.remove(); nw.classList.remove('under');
    } else { stage.innerHTML = ''; stage.appendChild(nw); }
    nw.classList.add('cur');
    page = p; localStorage.setItem('q-page', p);
    $('q-pnum').value = p; $('q-status').textContent = '';
    const s = hz(); if (s.currentPage !== p && L().S.hifz.settings) { /* keep hifz pointer quiet */ }
    $('q-mem').textContent = memSet().has(p) ? '✓ Memorised' : 'Mark page memorised';
    $('q-mem').classList.toggle('on', memSet().has(p));
    const ch = verses[0] ? +verses[0].verse_key.split(':')[0] : 1; $('q-sur').value = ch;
    loadPage(p + 1).catch(() => { }); // prefetch
  } catch (e) { $('q-status').textContent = 'Could not load this page. Check your internet (pages you opened before work offline).'; }
  busy = false;
}

/* ---------- 3D book opening ---------- */
async function openBook() {
  if (opened) return; opened = true;
  $('q-book').classList.add('open');
  await new Promise(r => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100));
  $('q-cover-wrap').classList.add('hide'); $('q-reader').classList.remove('hide');
  await loadChapters(); fillSurahs(); show(page, 0);
}
function fillSurahs() {
  if ($('q-sur').options.length > 2) return;
  $('q-sur').innerHTML = chapters.map(c => `<option value="${c.id}">${c.id}. ${esc(c.en)} · ${esc(c.ar)}</option>`).join('');
  $('q-juz').innerHTML = Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}">Juz ${i + 1}</option>`).join('');
}

/* ---------- word-by-word study (night view) ---------- */
let study = null, raf = 0, audio = new Audio(), rep = 0;
function verseOf(vk) { for (const vs of Object.values(cache)) { const v = vs.find(x => x.verse_key === vk); if (v) return v; } return null; }
function openStudy(vk, pos) {
  const v = verseOf(vk); if (!v) return;
  const words = v.words.filter(w => w.char_type_name === 'word');
  study = { v, words, i: Math.max(0, words.findIndex(w => w.position === +pos)) };
  const [c, n] = vk.split(':'); const ch = chapters[c - 1] || {};
  $('qs-ref').textContent = `${ch.en || ''} ${c}:${n}`;
  $('qs-ayah').innerHTML = words.map((w, i) => `<span class="qs-w" data-i="${i}">${esc(w.text_uthmani)}<small>${i + 1}</small></span>`).join(' ') + ` <span class="qs-end">${arNum(n)}</span>`;
  $('qs-trans').textContent = strip(v.translations?.[0]?.text);
  $('q-study').classList.remove('hide'); document.body.style.overflow = 'hidden';
  pick(study.i);
}
function pick(i) {
  if (!study) return; study.i = (i + study.words.length) % study.words.length;
  const w = study.words[study.i];
  document.querySelectorAll('.qs-w').forEach((e, k) => e.classList.toggle('on', k === study.i));
  $('qs-count').textContent = `Word ${study.i + 1} of ${study.words.length}`;
  $('qs-mean').textContent = strip(w.translation?.text);
  $('qs-tl').textContent = w.transliteration?.text || '';
  $('qs-big').textContent = w.text_uthmani;
  startArt(study.i, strip(w.translation?.text));
}
function closeStudy() { $('q-study').classList.add('hide'); document.body.style.overflow = ''; cancelAnimationFrame(raf); audio.pause(); study = null; }
function playAyah(times) {
  if (!study) return; rep = times; const [c, n] = study.v.verse_key.split(':');
  getJSON(`${API}/recitations/7/by_ayah/${c}:${n}`).then(j => { const u = j.audio_files?.[0]?.url; if (!u) return; audio.src = /^https?:/.test(u) ? u : AUDIO + u; audio.play().catch(() => { }); $('qs-play').textContent = '■ Stop'; }).catch(() => { $('qs-play').textContent = 'Offline'; });
}
audio.onended = () => { if (--rep > 0) { audio.currentTime = 0; audio.play().catch(() => { }); } else $('qs-play').textContent = '▶ Listen'; };

/* generative art behind the word: a different calm scene for each word */
function startArt(seed, label) {
  cancelAnimationFrame(raf);
  const cv = $('qs-art'), ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  const W = cv.clientWidth, H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const kind = seed % 4, hue = [330, 35, 175, 220][kind], t0 = performance.now();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pts = Array.from({ length: 160 }, (_, k) => ({ a: Math.random() * 6.283, r: 30 + Math.random() * Math.min(W, H) * .45, s: .2 + Math.random() * .8, k }));
  function frame(now) {
    const t = (now - t0) / 1000; ctx.clearRect(0, 0, W, H);
    if (kind === 0) { // waves of praise
      for (let j = 0; j < 26; j++) { ctx.beginPath(); for (let x = 0; x <= W; x += 6) { const y = H * .62 + Math.sin(x * .012 + t * 1.2 + j * .25) * (18 + j * 1.6) * Math.sin(x / W * 3.14) - j * 4; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = `hsla(${hue - j * 3},85%,${60 - j}%,${.55 - j * .015})`; ctx.lineWidth = 1; ctx.stroke(); }
      glow(W * .25, H * .3, 10 + Math.sin(t * 2) * 2, 330); glow(W * .78, H * .36, 9 + Math.cos(t * 2) * 2, 205);
    } else if (kind === 1) { // light gathering to a centre
      for (const p of pts) { const r = (p.r - t * 25 * p.s) % (Math.min(W, H) * .5); const rr = r < 0 ? r + Math.min(W, H) * .5 : r; const x = W * .62 + Math.cos(p.a) * rr * 1.4, y = H * .55 + Math.sin(p.a) * rr * .8; ctx.fillStyle = `hsla(${hue + p.k % 20},95%,62%,${.25 + .6 * (1 - rr / (Math.min(W, H) * .5))})`; ctx.fillRect(x, y, 2.2, 2.2); }
      glow(W * .62, H * .55, 14, 40);
    } else if (kind === 2) { // rings, like a tree that keeps growing
      for (let j = 1; j < 30; j++) { ctx.beginPath(); const r = j * 11 + Math.sin(t + j) * 2; for (let a = 0; a <= 6.3; a += .08) { const rr = r + Math.sin(a * 5 + j + t * .6) * 3; const x = W * .7 + Math.cos(a) * rr, y = H * 1.02 + Math.sin(a) * rr; a ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = `hsla(${hue},70%,${70 - j}%,${.7 - j * .02})`; ctx.lineWidth = 1; ctx.stroke(); }
    } else { // worlds in orbit
      for (let j = 1; j < 6; j++) { ctx.beginPath(); ctx.ellipse(W * .55, H * .62, j * 52, j * 17, 0, 0, 6.283); ctx.strokeStyle = `hsla(${hue},80%,75%,${.5 - j * .06})`; ctx.stroke(); const a = t * (.9 / j) + j; ctx.fillStyle = `hsla(${hue},90%,85%,.9)`; ctx.beginPath(); ctx.arc(W * .55 + Math.cos(a) * j * 52, H * .62 + Math.sin(a) * j * 17, 2.5, 0, 6.283); ctx.fill(); }
      glow(W * .55, H * .62, 16 + Math.sin(t * 1.5) * 2, 210);
    }
    if (!still) raf = requestAnimationFrame(frame);
  }
  function glow(x, y, r, h) { const g = ctx.createRadialGradient(x, y, 0, x, y, r * 5); g.addColorStop(0, `hsla(${h},100%,92%,1)`); g.addColorStop(.2, `hsla(${h},100%,65%,.6)`); g.addColorStop(1, `hsla(${h},100%,50%,0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 5, 0, 6.283); ctx.fill(); }
  raf = requestAnimationFrame(frame);
}

/* ---------- events ---------- */
$('q-cover-wrap').addEventListener('click', openBook);
$('q-next').onclick = () => show(page + 1, 1);
$('q-prev').onclick = () => show(page - 1, -1);
$('q-pnum').addEventListener('change', e => show(+e.target.value, +e.target.value > page ? 1 : -1));
$('q-sur').addEventListener('change', e => { const c = chapters[e.target.value - 1]; if (c) show(c.pages[0], c.pages[0] > page ? 1 : -1); });
$('q-juz').addEventListener('change', e => { const j = +e.target.value, p = j === 1 ? 1 : 22 + (j - 2) * 20; show(p, p > page ? 1 : -1); });
$('q-mem').onclick = () => { toggleMem(page); const v = cache[page]; if (v) { const cur = $('q-stage').querySelector('.q-page.cur'); if (cur) cur.innerHTML = pageHTML(page, v); } $('q-mem').textContent = memSet().has(page) ? '✓ Memorised' : 'Mark page memorised'; $('q-mem').classList.toggle('on', memSet().has(page)); };
$('q-stage').addEventListener('click', e => { const w = e.target.closest('.q-w,.q-end'); if (w) openStudy(w.dataset.vk, w.dataset.pos || 1); });
let sx = null; $('q-stage').addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
$('q-stage').addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) dx > 0 ? show(page + 1, 1) : show(page - 1, -1); });
document.addEventListener('keydown', e => { if (location.hash !== '#quran' || !opened) return; if (study) { if (e.key === 'Escape') closeStudy(); if (e.key === 'ArrowLeft') pick(study.i + 1); if (e.key === 'ArrowRight') pick(study.i - 1); return; } if (e.key === 'ArrowLeft') show(page + 1, 1); if (e.key === 'ArrowRight') show(page - 1, -1); });
$('qs-ayah').addEventListener('click', e => { const w = e.target.closest('.qs-w'); if (w) pick(+w.dataset.i); });
$('qs-next').onclick = () => pick(study.i + 1);
$('qs-prev').onclick = () => pick(study.i - 1);
$('qs-close').onclick = closeStudy;
$('qs-play').onclick = () => { if (!audio.paused) { audio.pause(); rep = 0; $('qs-play').textContent = '▶ Listen'; } else playAyah(1); };
$('qs-rep').onclick = () => playAyah(5);
window.QURAN = { open: p => { location.hash = '#quran'; setTimeout(() => { if (!opened) { page = p || page; openBook(); } else show(p || page, 1); }, 50); }, memSet };
}
