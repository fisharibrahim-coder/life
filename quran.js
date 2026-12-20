/* Quran mushaf: a 3D book that opens on its spine, pages that bend as they turn (and follow your finger),
   two-page spreads on wide screens, حفظ seals on memorised pages and surahs,
   continuous recitation with ayah highlighting and automatic page turning, and word-by-word study.
   Text, word meanings, translation, audio and ayah timings come from quran.com / quranicaudio.com. */
{
const API = 'https://api.quran.com/api/v4';
const QDC = 'https://api.quran.com/api/qdc';
const AUDIO = 'https://verses.quran.com/';
const L = () => window.LIFE;
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const strip = s => String(s || '').replace(/<sup[^>]*>.*?<\/sup>/g, '').replace(/<[^>]+>/g, '');
const arNum = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
const RECITERS = [[7, 'Mishary Alafasy'], [6, 'Mahmoud Al-Husary'], [12, 'Al-Husary · teaching (muallim)'], [9, 'Al-Minshawi'], [2, 'AbdulBaset · murattal'], [1, 'AbdulBaset · mujawwad'], [3, 'As-Sudais'], [4, 'Abu Bakr al-Shatri'], [97, 'Yasser Ad-Dossary'], [10, 'Saud Ash-Shuraim'], [5, 'Hani Ar-Rifai']];

let page = +(localStorage.getItem('q-page') || 1), cache = {}, opened = false, busy = false, dbl = false, W = 0, H = 0;
async function getJSON(url) { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return r.json(); }
async function loadPage(p) {
  if (p < 1 || p > 604) return [];
  if (cache[p]) return cache[p];
  const j = await getJSON(`${API}/verses/by_page/${p}?words=true&word_fields=text_uthmani,line_number&fields=text_uthmani,chapter_id&translations=20&per_page=50&word_translation_language=en`);
  return (cache[p] = j.verses);
}
const juzOfPage = p => { const J = L().JUZ_S; let j = 1; for (let i = 0; i < 30; i++) if (J[i] <= p) j = i + 1; return j; };
const mem = () => L().memInfo();

/* ---------- one page of the mushaf ---------- */
function pageHTML(p, side) {
  const gut = side === 'L' ? 'gR' : 'gL'; // gutter shading is on the spine side
  if (p < 1 || p > 604) return `<div class="q-page ${gut} blank" style="width:${W}px;height:${H}px"></div>`;
  const verses = cache[p]; if (!verses) return `<div class="q-page ${gut}" style="width:${W}px;height:${H}px"><div class="q-load">${arNum(p)}</div></div>`;
  const M = mem(), lines = {}, heads = {};
  for (const v of verses) {
    const [ch, vn] = v.verse_key.split(':').map(Number);
    for (const w of v.words) { (lines[w.line_number] ||= []).push({ w, v }); if (vn === 1 && !heads[w.line_number] && w.position === 1) heads[w.line_number] = ch; }
  }
  let html = '';
  for (const ln of Object.keys(lines).map(Number).sort((a, b) => a - b)) {
    const ch = heads[ln];
    if (ch) html += `<div class="q-sura"><span>سُورَةُ ${L().SUR_N[ch - 1]}</span>${M.surahs.has(ch) ? '<i class="q-stag">حفظ</i>' : ''}</div>${ch !== 1 && ch !== 9 ? '<div class="q-bas">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' : ''}`;
    html += `<div class="q-line">${lines[ln].map(({ w, v }) => w.char_type_name === 'end' ? `<span class="q-end" data-vk="${v.verse_key}">${esc(w.text_uthmani)}</span>` : `<span class="q-w" data-vk="${v.verse_key}" data-pos="${w.position}">${esc(w.text_uthmani)}</span>`).join('')}</div>`;
  }
  const first = verses[0] ? +verses[0].verse_key.split(':')[0] : 1;
  const isMem = M.pages.has(p);
  return `<div class="q-page ${gut}${isMem ? ' mem' : ''}" data-p="${p}" style="width:${W}px;height:${H}px"><div class="q-frame">
    <div class="q-ph"><span>${L().SUR_N[first - 1]}</span><span>الجزء ${arNum(juzOfPage(p))}</span></div>
    <div class="q-body${p <= 2 ? ' opening' : ''}">${html}</div>
    <div class="q-pf"><span>${arNum(p)}</span></div></div>
    ${isMem ? '<div class="q-seal"><b>حفظ</b><small>محفوظة</small></div>' : ''}</div>`;
}
const BACK = (front) => `<div class="q-page paperback" style="width:${W}px;height:${H}px">${front ? `<div class="q-thru">${front}</div>` : ''}</div>`;

/* ---------- book layout ---------- */
const right = () => dbl ? (page % 2 ? page : page - 1) : page; // in a spread the odd page is on the right
function size() {
  const st = $('q-stage'), avail = st.clientWidth;
  dbl = avail >= 860;
  const top = st.getBoundingClientRect().top + scrollY, maxH = Math.max(380, innerHeight - top - (innerWidth < 700 ? 74 : 96));
  W = Math.floor(Math.min(dbl ? avail / 2 - 14 : Math.min(avail - 18, 560), maxH * .62)); H = Math.round(W / .62);
  const b = $('q-b2'); b.classList.toggle('dbl', dbl);
  b.style.width = (dbl ? W * 2 : W) + 'px'; b.style.height = H + 'px';
  const rem = (604 - page) / 604, read = page / 604; // page-edge stacks: read pages on the right, the rest on the left
  b.style.setProperty('--el', (2 + rem * 12).toFixed(1) + 'px'); b.style.setProperty('--er', (2 + read * 12).toFixed(1) + 'px');
}
function paint() {
  if (!$('q-stage').clientWidth) return;
  size();
  const r = right();
  $('q-sR').innerHTML = pageHTML(r, 'R');
  $('q-sL').innerHTML = dbl ? pageHTML(r + 1, 'L') : '';
  hilite();
}
async function ensure(ps) { await Promise.all(ps.filter(p => p >= 1 && p <= 604).map(p => loadPage(p).catch(() => null))); }
function shown() { const r = right(); return dbl ? [r, r + 1] : [r]; }
function after() {
  localStorage.setItem('q-page', page);
  $('q-pnum').value = page;
  const M = mem(), r = right();
  const pm = M.pages.has(r) || (dbl && M.pages.has(r + 1));
  $('q-mem').textContent = pm ? '✓ Page حفظ' : 'Page حفظ';
  $('q-mem').classList.toggle('on', pm);
  const ch = cache[r]?.[0] ? +cache[r][0].verse_key.split(':')[0] : 1;
  $('q-sur').value = ch; $('q-juz').value = juzOfPage(r);
  $('q-msur').textContent = (M.surahs.has(ch) ? '✓ ' : '') + L().SUR_EN[ch - 1] + ' حفظ'; $('q-msur').classList.toggle('on', M.surahs.has(ch));
  const s = dbl ? 2 : 1; ensure([r - s, r - s + 1, r + s, r + s + 1, r + 2 * s, r + 2 * s + 1]); // prefetch around
}
async function show(p) {
  p = Math.max(1, Math.min(604, p)); $('q-status').textContent = 'Loading…';
  try { page = p; size(); const r = right(); await ensure(dbl ? [r, r + 1] : [r]); paint(); after(); $('q-status').textContent = ''; }
  catch (e) { $('q-status').textContent = 'Could not load this page. Check your internet (pages you opened before work offline).'; }
}

/* ---------- a leaf that bends while it turns ---------- */
const N = 14;
let tiltY = 0; // where the page is held (-1 top … 1 bottom) – tilts the turn like pulling a corner
function makeLeaf(slot, hinge, front, back) {
  // hinge 'R': the leaf lies left of the spine and turns over to the right (forward in an Arabic mushaf)
  // hinge 'L': the leaf lies right of the spine and turns over to the left (backward)
  const s = W / N, root = document.createElement('div'); root.className = 'q-leaf';
  root.style.cssText = `left:${slot.offsetLeft}px;top:0;width:${W}px;height:${H}px;transform-origin:${hinge === 'R' ? 'right' : 'left'} center`;
  let parent = root; const strips = [];
  for (let k = 0; k < N; k++) {
    const st = document.createElement('div'); st.className = 'q-strip';
    st.style.cssText = `width:${s + .6}px;height:${H}px;${hinge === 'R' ? (k ? 'right:calc(100% - .6px)' : 'right:0') : (k ? 'left:calc(100% - .6px)' : 'left:0')};transform-origin:${hinge === 'R' ? 'right' : 'left'} center`;
    const fo = hinge === 'R' ? -(W - (k + 1) * s) : -(k * s), bo = hinge === 'R' ? -(k * s) : -(W - (k + 1) * s);
    st.innerHTML = `<div class="q-face f"><div style="position:absolute;top:0;left:${fo}px">${front}</div><i></i><b></b></div><div class="q-face b"><div style="position:absolute;top:0;left:${bo}px">${back}</div><i></i><b></b></div>`;
    parent.appendChild(st); strips.push(st); parent = st;
  }
  $('q-b2').appendChild(root);
  const sign = hinge === 'R' ? 1 : -1, b2 = $('q-b2');
  b2.style.setProperty('--hs', hinge === 'R' ? 'left' : 'right');
  return {
    root, set(t) { // t: 0 = flat where it started, 1 = fully turned over
      const th = 180 * t, wave = Math.sin(Math.PI * t), curl = 78 * wave;
      root.style.transform = `translateZ(${(wave * W * .07).toFixed(1)}px) rotateZ(${(sign * tiltY * 5 * wave).toFixed(2)}deg) rotateX(${(-tiltY * 6 * wave).toFixed(2)}deg)`;
      let acc = th;
      strips.forEach((st, k) => {
        const rel = k ? curl * 2 * k / (N * (N - 1)) : th; if (k) acc += rel;
        st.style.transform = `rotateY(${(sign * rel).toFixed(2)}deg)`;
        const a = acc * Math.PI / 180, c = Math.cos(a), sh = Math.pow(Math.abs(Math.sin(2 * a)), 3) * .32 * wave;
        st.children[0].style.setProperty('--d', ((1 - c) / 2 * .6).toFixed(3)); st.children[0].style.setProperty('--g', sh.toFixed(3));
        st.children[1].style.setProperty('--d', ((1 + c) / 2 * .6).toFixed(3)); st.children[1].style.setProperty('--g', sh.toFixed(3));
      });
      b2.style.setProperty('--cast', (wave * .55).toFixed(3));
      b2.style.setProperty('--edge', (Math.max(0, Math.cos(th * Math.PI / 180)) * 100).toFixed(1) + '%');
    }
  };
}
/* soft paper sound */
let actx = null;
function rustle() {
  if (localStorage.getItem('q-snd') === '0') return;
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    const len = .42, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) { const x = i / d.length; d[i] = (Math.random() * 2 - 1) * Math.pow(Math.sin(Math.PI * Math.min(1, x * 1.6)), 2) * (1 - x) * (.6 + .4 * Math.random()); }
    const src = actx.createBufferSource(); src.buffer = buf;
    const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = .7;
    const hp = actx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const g = actx.createGain(); g.gain.value = .28;
    src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(actx.destination); src.start();
  } catch (e) { }
}
function anim(leaf, a, b, ms) {
  return new Promise(res => {
    if (still()) { leaf.set(b); return res(); }
    const t0 = performance.now(), ease = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    (function f(now) { const x = Math.min(1, (now - t0) / ms); leaf.set(a + (b - a) * ease(x)); x < 1 ? requestAnimationFrame(f) : res(); })(t0);
  });
}
/* prepare a turn: returns a controller with set(progress), done(), undo() */
async function prepare(dir) {
  const r = right();
  if (dir > 0 ? (dbl ? r + 2 > 604 : r >= 604) : r <= 1) return null;
  const sR = $('q-sR'), sL = $('q-sL');
  if (!dbl) {
    if (dir > 0) {
      await ensure([r, r + 1]); const old = sR.innerHTML;
      sR.innerHTML = pageHTML(r + 1, 'R'); const fr = pageHTML(r, 'R'), lf = makeLeaf(sR, 'R', fr, BACK(fr)); lf.set(0);
      return { lf, from: 0, to: 1, done() { page = r + 1; lf.root.remove(); paint(); after(); }, undo() { sR.innerHTML = old; lf.root.remove(); hilite(); } };
    }
    await ensure([r - 1]); const fr = pageHTML(r - 1, 'R'), lf = makeLeaf(sR, 'R', fr, BACK(fr)); lf.set(1);
    return { lf, from: 1, to: 0, done() { page = r - 1; lf.root.remove(); paint(); after(); }, undo() { lf.root.remove(); } };
  }
  if (dir > 0) {
    await ensure([r + 1, r + 2, r + 3]); const oldL = sL.innerHTML;
    sL.innerHTML = pageHTML(r + 3, 'L'); const lf = makeLeaf(sL, 'R', pageHTML(r + 1, 'L'), pageHTML(r + 2, 'R')); lf.set(0);
    return { lf, from: 0, to: 1, done() { page = r + 2; lf.root.remove(); paint(); after(); }, undo() { sL.innerHTML = oldL; lf.root.remove(); hilite(); } };
  }
  await ensure([r - 1, r - 2]); const oldR = sR.innerHTML;
  sR.innerHTML = pageHTML(r - 2, 'R'); const lf = makeLeaf(sR, 'L', pageHTML(r, 'R'), pageHTML(r - 1, 'L')); lf.set(0);
  return { lf, from: 0, to: 1, done() { page = r - 2; lf.root.remove(); paint(); after(); }, undo() { sR.innerHTML = oldR; lf.root.remove(); hilite(); } };
}
async function turn(dir) {
  if (busy) return; busy = true;
  tiltY = .35;
  try { const c = await prepare(dir); if (c) { rustle(); await anim(c.lf, c.from, c.to, 1000); c.done(); } } catch (e) { $('q-status').textContent = 'Could not load the next page. Check your internet.'; }
  $('q-b2').style.setProperty('--cast', 0); busy = false;
}

/* finger / mouse: drag the page edge and it follows */
let drag = null, suppress = 0;
$('q-b2').addEventListener('pointerdown', e => { if (busy || e.button) return; drag = { x: e.clientX, y: e.clientY, t: performance.now(), c: null, dir: 0, moved: false, p: 0 }; });
addEventListener('pointermove', e => {
  const d = drag; if (!d) return; const dx = e.clientX - d.x;
  if (!d.dir) { if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return; d.dir = dx > 0 ? 1 : -1; d.moved = true; busy = true; { const r = $('q-b2').getBoundingClientRect(); tiltY = Math.max(-1, Math.min(1, ((d.y - r.top) / r.height - .5) * 2)); } rustle(); d.ready = prepare(d.dir).then(c => { d.c = c; if (c) c.lf.set(c.from + (c.to - c.from) * d.p); }).catch(() => { d.c = null; }); return; }
  d.p = Math.max(0, Math.min(1, Math.abs(dx) / (W * (dbl ? 1.6 : 1.15))));
  if (d.c) d.c.lf.set(d.c.from + (d.c.to - d.c.from) * d.p);
});
addEventListener('pointerup', async e => {
  const d = drag; drag = null; if (!d) return;
  if (d.moved) suppress = performance.now();
  if (!d.dir) return;
  await d.ready;
  if (!d.c) { busy = false; return; }
  const p = d.p, fast = Math.abs(e.clientX - d.x) / (performance.now() - d.t) > .5;
  const go = p > .33 || (fast && p > .08), cur = d.c.from + (d.c.to - d.c.from) * p;
  await anim(d.c.lf, cur, go ? d.c.to : d.c.from, 420 * (go ? 1 - p : p) + 120);
  go ? d.c.done() : d.c.undo(); $('q-b2').style.setProperty('--cast', 0); busy = false;
});
addEventListener('pointercancel', () => { const d = drag; drag = null; if (d && d.dir) d.ready.then(() => { if (d.c) d.c.undo(); busy = false; }); });


/* ---------- opening the closed book ---------- */
async function openBook() {
  if (opened) return; opened = true;
  $('q-book').classList.add('open');
  await wait(still() ? 0 : 1500);
  $('q-cover-wrap').classList.add('hide'); $('q-reader').classList.remove('hide'); $('q-reader').classList.add('fadein');
  fill(); show(page);
}
function fill() {
  if ($('q-sur').options.length > 2) return;
  $('q-sur').innerHTML = L().SUR_EN.map((n, i) => `<option value="${i + 1}">${i + 1}. ${esc(n)} · ${L().SUR_N[i]}</option>`).join('');
  $('q-juz').innerHTML = Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}">Juz ${i + 1}</option>`).join('');
  $('q-rec').innerHTML = RECITERS.map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join('');
  $('q-rec').value = localStorage.getItem('q-rec') || '7';
}

/* ---------- listening: whole Quran, ayah highlighted, pages turn by themselves ---------- */
let playingVk = '', repeatSurah = false;
const rec = () => +($('q-rec').value || 7), recName = () => (RECITERS.find(r => r[0] === rec()) || [0, ''])[1];
function surahTrack(ch) {
  return { resolve: async () => {
    const j = await getJSON(`${QDC}/audio/reciters/${rec()}/audio_files?chapter=${ch}&segments=true`), f = j.audio_files[0];
    return { src: f.audio_url, timings: (f.verse_timings || []).map(t => [t.verse_key, t.timestamp_from, t.timestamp_to]), ch, title: `${L().SUR_EN[ch - 1]} · ${L().SUR_N[ch - 1]}`, artist: recName(), album: 'القرآن الكريم' };
  } };
}
async function listen() {
  if (window.PLAYER.owner === 'quran' && !window.PLAYER.paused) { window.PLAYER.toggle(); return; }
  if (window.PLAYER.owner === 'quran' && window.PLAYER.paused) { window.PLAYER.toggle(); return; }
  const r = right(); await ensure([r]); const vk = cache[r]?.[0]?.verse_key || '1:1'; const [ch, vn] = vk.split(':').map(Number);
  const tracks = []; for (let c = ch; c <= 114; c++) tracks.push(surahTrack(c));
  let startMs = 0;
  if (vn > 1) { try { const t = await tracks[0].resolve(); tracks[0] = t; const hit = t.timings.find(x => x[0] === vk); startMs = hit ? hit[1] : 0; } catch (e) { } }
  window.PLAYER.play({ owner: 'quran', tracks, startMs, onTime, repeat: () => repeatSurah, onTrack: () => btns(), onStop: () => { playingVk = ''; hilite(); btns(); }, go: () => { location.hash = '#quran'; }, onError: () => { $('q-status').textContent = 'Could not play – check your internet.'; } });
  btns();
}
function onTime(ms, tr) {
  if (!tr || !tr.timings) return;
  let vk = ''; for (const t of tr.timings) { if (ms >= t[1]) vk = t[0]; else break; }
  if (!vk || vk === playingVk) return; playingVk = vk; hilite();
  if (document.hidden || !opened || busy || location.hash !== '#quran') return;
  const on = shown().some(p => cache[p]?.some(v => v.verse_key === vk));
  if (on) return;
  const r = right(), nxt = dbl ? [r + 2, r + 3] : [r + 1];
  if (nxt.some(p => cache[p]?.some(v => v.verse_key === vk))) turn(1); else jumpTo(vk);
}
async function jumpTo(vk) { try { const j = await getJSON(`${API}/verses/by_key/${vk}?fields=page_number`); const p = j.verse?.page_number; if (p && !shown().includes(p)) show(p); } catch (e) { } }
function hilite() {
  document.querySelectorAll('#q-b2 .q-on').forEach(x => x.classList.remove('q-on'));
  if (playingVk && window.PLAYER.owner === 'quran') document.querySelectorAll(`#q-b2 [data-vk="${playingVk}"]`).forEach(x => x.classList.add('q-on'));
}
function btns() {
  const mine = window.PLAYER.owner === 'quran';
  $('q-play').textContent = mine && !window.PLAYER.paused ? '❚❚ Pause' : mine ? '▶ Resume' : '▶ Listen from this page';
  $('q-repeat').classList.toggle('on', repeatSurah);
}
window.PLAYER && ['play', 'pause'].forEach(ev => window.PLAYER.el.addEventListener(ev, btns));
document.addEventListener('visibilitychange', () => { if (!document.hidden && opened && playingVk && window.PLAYER.owner === 'quran' && !shown().some(p => cache[p]?.some(v => v.verse_key === playingVk))) jumpTo(playingVk); });

/* ---------- word-by-word study (night view) ---------- */
let study = null, raf = 0, audio = new Audio(), rep = 0;
function verseOf(vk) { for (const vs of Object.values(cache)) { const v = vs.find(x => x.verse_key === vk); if (v) return v; } return null; }
function openStudy(vk, pos) {
  const v = verseOf(vk); if (!v) return;
  const words = v.words.filter(w => w.char_type_name === 'word');
  study = { v, words, i: Math.max(0, words.findIndex(w => w.position === +pos)) };
  const [c, n] = vk.split(':');
  $('qs-ref').textContent = `${L().SUR_EN[c - 1] || ''} ${c}:${n}`;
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
  startArt(study.i);
}
function closeStudy() { $('q-study').classList.add('hide'); document.body.style.overflow = ''; cancelAnimationFrame(raf); audio.pause(); study = null; }
function playAyah(times) {
  if (!study) return; rep = times; const [c, n] = study.v.verse_key.split(':');
  if (window.PLAYER.owner && !window.PLAYER.paused) window.PLAYER.toggle();
  getJSON(`${API}/recitations/${rec()}/by_ayah/${c}:${n}`).catch(() => getJSON(`${API}/recitations/7/by_ayah/${c}:${n}`)).then(j => { const u = j.audio_files?.[0]?.url; if (!u) return; audio.src = /^https?:/.test(u) ? u : AUDIO + u; audio.play().catch(() => { }); $('qs-play').textContent = '■ Stop'; }).catch(() => { $('qs-play').textContent = 'Offline'; });
}
audio.onended = () => { if (--rep > 0) { audio.currentTime = 0; audio.play().catch(() => { }); } else $('qs-play').textContent = '▶ Listen'; };
function startArt(seed) {
  cancelAnimationFrame(raf);
  const cv = $('qs-art'), ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  const Wc = cv.clientWidth, Hc = cv.clientHeight; cv.width = Wc * dpr; cv.height = Hc * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const kind = seed % 4, hue = [330, 35, 175, 220][kind], t0 = performance.now();
  const pts = Array.from({ length: 160 }, (_, k) => ({ a: Math.random() * 6.283, r: 30 + Math.random() * Math.min(Wc, Hc) * .45, s: .2 + Math.random() * .8, k }));
  function glow(x, y, r, h) { const g = ctx.createRadialGradient(x, y, 0, x, y, r * 5); g.addColorStop(0, `hsla(${h},100%,92%,1)`); g.addColorStop(.2, `hsla(${h},100%,65%,.6)`); g.addColorStop(1, `hsla(${h},100%,50%,0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 5, 0, 6.283); ctx.fill(); }
  function frame(now) {
    const t = (now - t0) / 1000; ctx.clearRect(0, 0, Wc, Hc);
    if (kind === 0) { for (let j = 0; j < 26; j++) { ctx.beginPath(); for (let x = 0; x <= Wc; x += 6) { const y = Hc * .62 + Math.sin(x * .012 + t * 1.2 + j * .25) * (18 + j * 1.6) * Math.sin(x / Wc * 3.14) - j * 4; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = `hsla(${hue - j * 3},85%,${60 - j}%,${.55 - j * .015})`; ctx.lineWidth = 1; ctx.stroke(); } glow(Wc * .25, Hc * .3, 10 + Math.sin(t * 2) * 2, 330); glow(Wc * .78, Hc * .36, 9 + Math.cos(t * 2) * 2, 205); }
    else if (kind === 1) { const R = Math.min(Wc, Hc) * .5; for (const p of pts) { let r = (p.r - t * 25 * p.s) % R; if (r < 0) r += R; const x = Wc * .62 + Math.cos(p.a) * r * 1.4, y = Hc * .55 + Math.sin(p.a) * r * .8; ctx.fillStyle = `hsla(${hue + p.k % 20},95%,62%,${.25 + .6 * (1 - r / R)})`; ctx.fillRect(x, y, 2.2, 2.2); } glow(Wc * .62, Hc * .55, 14, 40); }
    else if (kind === 2) { for (let j = 1; j < 30; j++) { ctx.beginPath(); const r = j * 11 + Math.sin(t + j) * 2; for (let a = 0; a <= 6.3; a += .08) { const rr = r + Math.sin(a * 5 + j + t * .6) * 3; const x = Wc * .7 + Math.cos(a) * rr, y = Hc * 1.02 + Math.sin(a) * rr; a ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = `hsla(${hue},70%,${70 - j}%,${.7 - j * .02})`; ctx.lineWidth = 1; ctx.stroke(); } }
    else { for (let j = 1; j < 6; j++) { ctx.beginPath(); ctx.ellipse(Wc * .55, Hc * .62, j * 52, j * 17, 0, 0, 6.283); ctx.strokeStyle = `hsla(${hue},80%,75%,${.5 - j * .06})`; ctx.stroke(); const a = t * (.9 / j) + j; ctx.fillStyle = `hsla(${hue},90%,85%,.9)`; ctx.beginPath(); ctx.arc(Wc * .55 + Math.cos(a) * j * 52, Hc * .62 + Math.sin(a) * j * 17, 2.5, 0, 6.283); ctx.fill(); } glow(Wc * .55, Hc * .62, 16 + Math.sin(t * 1.5) * 2, 210); }
    if (!still()) raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
}

/* ---------- events ---------- */
$('q-cover-wrap').addEventListener('click', openBook);
$('q-next').onclick = () => turn(1);
$('q-prev').onclick = () => turn(-1);
$('q-pnum').addEventListener('change', e => show(+e.target.value));
$('q-sur').addEventListener('change', e => show(L().SUR_S[e.target.value - 1]));
$('q-juz').addEventListener('change', e => show(L().JUZ_S[e.target.value - 1]));
$('q-mem').onclick = () => { const M = mem(), ps = shown().filter(p => p <= 604), on = !ps.every(p => M.pages.has(p)); if (dbl && ps.length > 1) { for (const p of ps) L().memTogglePage(p, on); } else L().memTogglePage(right(), on); };
$('q-msur').onclick = () => { const r = right(), ch = cache[r]?.[0] ? +cache[r][0].verse_key.split(':')[0] : 1; L().memToggleSurah(ch); };
$('q-play').onclick = listen;
{ const sb = $('q-snd'), sync = () => { const on = localStorage.getItem('q-snd') !== '0'; sb.textContent = on ? '🔈 Page sound' : '🔇 Page sound'; sb.classList.toggle('on', on); }; sb.onclick = () => { localStorage.setItem('q-snd', localStorage.getItem('q-snd') === '0' ? '1' : '0'); sync(); if (localStorage.getItem('q-snd') !== '0') rustle(); }; sync(); }
$('q-kh').onclick = () => { const p = dbl ? Math.min(604, right() + 1) : right(); if (!L().khStats()) { alert('Start this month\'s khatm first (the card above the mushaf).'); return; } L().khUpTo(p); };
$('q-repeat').onclick = () => { repeatSurah = !repeatSurah; btns(); };
$('q-rec').onchange = () => { localStorage.setItem('q-rec', $('q-rec').value); if (window.PLAYER.owner === 'quran') { window.PLAYER.stop(); listen(); } };
$('q-b2').addEventListener('click', e => { if (performance.now() - suppress < 400) return; const w = e.target.closest('.q-w,.q-end'); if (w && !e.target.closest('.q-leaf')) openStudy(w.dataset.vk, w.dataset.pos || 1); });
document.addEventListener('keydown', e => { if (location.hash !== '#quran' || !opened || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return; if (study) { if (e.key === 'Escape') closeStudy(); if (e.key === 'ArrowLeft') pick(study.i + 1); if (e.key === 'ArrowRight') pick(study.i - 1); return; } if (e.key === 'ArrowLeft') turn(1); if (e.key === 'ArrowRight') turn(-1); });
addEventListener('hashchange', () => { if (location.hash === '#quran' && opened) setTimeout(() => { if (!busy) { paint(); after(); } }, 30); });
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (opened && !busy) paint(); }, 200); });
$('qs-ayah').addEventListener('click', e => { const w = e.target.closest('.qs-w'); if (w) pick(+w.dataset.i); });
$('qs-next').onclick = () => pick(study.i + 1);
$('qs-prev').onclick = () => pick(study.i - 1);
$('qs-close').onclick = closeStudy;
$('qs-play').onclick = () => { if (!audio.paused) { audio.pause(); rep = 0; $('qs-play').textContent = '▶ Listen'; } else playAyah(1); };
$('qs-rep').onclick = () => playAyah(5);
window.QURAN = {
  open: p => { location.hash = '#quran'; setTimeout(() => { if (p) page = p; if (!opened) openBook(); else show(page); }, 60); },
  refresh: () => { if (opened && !busy && $('q-b2').isConnected && W) { paint(); after(); } }
};
}
