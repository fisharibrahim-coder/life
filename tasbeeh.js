/* Tasbeeh: a glass flask that fills with gold beads, one bead per dhikr. Tap anywhere on the page to count. */
(() => {
  const DHIKR = [
    { id: 'subhan', ar: 'سُبْحَانَ اللهِ', tr: 'SubḥānAllāh', en: 'Glory be to Allah', n: 33 },
    { id: 'hamd', ar: 'الْحَمْدُ لِلَّهِ', tr: 'Alḥamdulillāh', en: 'All praise is for Allah', n: 33 },
    { id: 'akbar', ar: 'اللهُ أَكْبَرُ', tr: 'Allāhu Akbar', en: 'Allah is the Greatest', n: 34 },
    { id: 'bihamdih', ar: 'سُبْحَانَ اللهِ وَبِحَمْدِهِ', tr: 'SubḥānAllāhi wa biḥamdih', en: 'Glory be to Allah, and praise be to Him', n: 100 },
    { id: 'tahlil', ar: 'لَا إِلَٰهَ إِلَّا اللهُ', tr: 'Lā ilāha illā Allāh', en: 'There is no god but Allah', n: 100 },
    { id: 'istighfar', ar: 'أَسْتَغْفِرُ اللهَ', tr: 'Astaghfirullāh', en: 'I seek forgiveness from Allah', n: 100 },
    { id: 'salat', ar: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ', tr: 'Allāhumma ṣalli ʿalā Muḥammad', en: 'O Allah, send blessings upon Muhammad', n: 100 },
    { id: 'hawqala', ar: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللهِ', tr: 'Lā ḥawla wa lā quwwata illā billāh', en: 'There is no power nor strength except through Allah', n: 100 },
    { id: 'azim', ar: 'سُبْحَانَ اللهِ وَبِحَمْدِهِ، سُبْحَانَ اللهِ الْعَظِيمِ', tr: 'SubḥānAllāhi wa biḥamdih, SubḥānAllāhil-ʿAẓīm', en: 'Glory be to Allah and His is the praise; glory be to Allah, the Almighty', n: 100 },
  ];
  const SALAH = ['subhan', 'hamd', 'akbar'];
  const $ = id => document.getElementById(id);
  const root = $('tsb'); if (!root) return;
  const L = () => window.LIFE;
  const day = () => (L() ? L().today() : new Date().toISOString().slice(0, 10));
  let st = { i: 3, mode: 'one', counts: {}, targets: {}, sound: true, style: 'flask' };
  let custom = null; // a dhikr sent from the adhkar page (e.g. a 100-times dhikr)
  try { st = { ...st, ...JSON.parse(localStorage.getItem('tsb-state') || '{}') }; } catch (e) { }
  if (st.day !== day()) { st.counts = {}; st.day = day(); }
  const saveLocal = () => { try { localStorage.setItem('tsb-state', JSON.stringify(st)); } catch (e) { } };
  const cur = () => (st.i === -1 && custom) ? custom : (DHIKR[st.i] || DHIKR[0]);
  const AN = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const target = () => st.mode === 'salah' || cur().id === 'custom' ? cur().n : (st.targets[cur().id] || cur().n);
  const count = () => st.counts[cur().id] || 0;

  /* ---------- canvas & flask geometry (logical units) ---------- */
  const cv = $('tsb-c'), ctx = cv.getContext('2d');
  const W = 360, H = 420, cx = 180, cy = 262, R = 122, NW = 29, CAPY = 64, r = 8.2;
  const joinY = cy - Math.sqrt(R * R - NW * NW);
  let scale = 1;
  function fit() {
    const w = Math.min(cv.parentElement.clientWidth, 460), dpr = Math.min(3, devicePixelRatio || 1);
    scale = w / W; cv.style.width = w + 'px'; cv.style.height = (H * scale) + 'px';
    cv.width = Math.round(w * dpr); cv.height = Math.round(H * scale * dpr);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0); drawStatic();
  }
  // static layer (arch, glass, cap, stand) drawn once per resize
  const stc = document.createElement('canvas'), sctx = stc.getContext('2d');
  function drawStatic() {
    const dpr = cv.width / (W * scale) || 1; stc.width = cv.width; stc.height = cv.height; sctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    const g = sctx;
    // arch
    g.strokeStyle = 'rgba(214,190,120,.28)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(26, H - 10); g.lineTo(26, 168); g.arc(cx, 168, cx - 26, Math.PI, 0); g.lineTo(W - 26, H - 10); g.stroke();
    // hanging cords from the counter to the cap
    g.strokeStyle = 'rgba(214,190,120,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, 0); g.lineTo(cx - 30, CAPY - 2); g.moveTo(cx, 0); g.lineTo(cx + 30, CAPY - 2); g.stroke();
    // glass body
    const glass = new Path2D(); const a0 = Math.asin(NW / R);
    glass.moveTo(cx - NW, CAPY + 10); glass.lineTo(cx - NW, joinY); glass.arc(cx, cy, R, -Math.PI / 2 - a0, -Math.PI / 2 + a0, true); glass.lineTo(cx + NW, CAPY + 10); glass.closePath();
    const fill = g.createRadialGradient(cx - 30, cy - 40, 10, cx, cy, R + 10); fill.addColorStop(0, 'rgba(190,230,205,.16)'); fill.addColorStop(.7, 'rgba(120,180,150,.08)'); fill.addColorStop(1, 'rgba(200,240,215,.20)');
    g.fillStyle = fill; g.fill(glass); g.strokeStyle = 'rgba(205,235,215,.42)'; g.lineWidth = 1.6; g.stroke(glass);
    // inner rim highlight
    g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, R - 10, Math.PI * 1.08, Math.PI * 1.42); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - NW + 6, CAPY + 18); g.lineTo(cx - NW + 6, joinY - 4); g.stroke();
    // dotted gold equator
    g.fillStyle = 'rgba(224,196,120,.55)'; for (let x = cx - R + 3; x <= cx + R - 3; x += 9) { const yy = cy + 6 + Math.pow((x - cx) / R, 2) * 6; g.beginPath(); g.arc(x, yy, .9, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(224,196,120,.25)'; g.lineWidth = .8; g.beginPath(); for (let x = cx - R + 1; x <= cx + R - 1; x += 2) { const yy = cy + 6 + Math.pow((x - cx) / R, 2) * 6; x === cx - R + 1 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke();
    // cap
    const gold = g.createLinearGradient(0, CAPY - 6, 0, CAPY + 12); gold.addColorStop(0, '#f6dc8f'); gold.addColorStop(.5, '#d4a94c'); gold.addColorStop(1, '#8f6a25');
    g.fillStyle = gold; g.beginPath(); g.moveTo(cx - 24, CAPY); g.quadraticCurveTo(cx, CAPY - 12, cx + 24, CAPY); g.lineTo(cx + 34, CAPY + 6); g.lineTo(cx - 34, CAPY + 6); g.closePath(); g.fill();
    g.fillRect(cx - 34, CAPY + 6, 68, 5); g.fillStyle = '#7a5a1f'; g.fillRect(cx - 32, CAPY + 11, 64, 1.5);
    g.fillStyle = gold; g.beginPath(); g.arc(cx, CAPY - 7, 3.2, 0, 7); g.fill();
    // stand
    const sg = g.createLinearGradient(0, cy + R - 2, 0, cy + R + 16); sg.addColorStop(0, '#f2d27f'); sg.addColorStop(1, '#8c6624');
    g.fillStyle = sg; g.beginPath(); g.moveTo(cx - 30, cy + R - 3); g.lineTo(cx + 30, cy + R - 3); g.lineTo(cx + 46, cy + R + 14); g.lineTo(cx - 46, cy + R + 14); g.closePath(); g.fill();
  }
  // bead sprite
  const spr = document.createElement('canvas'), SP = 64; spr.width = spr.height = SP;
  (() => { const g = spr.getContext('2d'), c = SP / 2, rr = SP / 2 - 4;
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(c + 2, c + 4, rr, rr * .92, 0, 0, 7); g.fill();
    const gr = g.createRadialGradient(c - rr * .35, c - rr * .4, rr * .08, c, c, rr); gr.addColorStop(0, '#fff6d2'); gr.addColorStop(.25, '#f3d68a'); gr.addColorStop(.7, '#c9993e'); gr.addColorStop(1, '#7d5a1c');
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, rr, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.65)'; g.beginPath(); g.ellipse(c - rr * .38, c - rr * .42, rr * .22, rr * .14, -.6, 0, 7); g.fill(); })();

  /* ---------- physics: verlet beads inside the flask ---------- */
  let beads = [];
  function spawn(settled) {
    if (settled) { // place at the bottom immediately (used when restoring a count)
      const k = beads.length, row = Math.floor(Math.sqrt(k * 1.6)), x = cx + ((k * 37) % 13 - 6) * 3.1, y = cy + R - r - 2 - row * 3;
      beads.push({ x, y, px: x, py: y, a: 1, glow: 0 }); return;
    }
    const x = cx + (Math.random() - .5) * 2; beads.push({ x, y: CAPY + 14, px: x, py: CAPY + 13, a: 1, glow: 1, landed: false });
  }
  function step(dt) {
    const g = 1500 * dt * dt;
    for (const b of beads) { const vx = (b.x - b.px) * .996, vy = (b.y - b.py) * .996; b.px = b.x; b.py = b.y; b.x += vx; b.y += vy + g; if (b.glow > 0) b.glow = Math.max(0, b.glow - dt * 2.2); }
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < beads.length; i++) {
        const a = beads[i];
        for (let j = i + 1; j < beads.length; j++) {
          const b = beads[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, m = 2 * r;
          if (d2 < m * m && d2 > 1e-6) { const d = Math.sqrt(d2), o = (m - d) / 2 / d; a.x -= dx * o; a.y -= dy * o; b.x += dx * o; b.y += dy * o; if (!b.landed && b.y > a.y) land(b); if (!a.landed && a.y > b.y) land(a); }
        }
        // container
        if (a.y < CAPY + 14) a.y = CAPY + 14;
        if (a.y < joinY) { if (a.x < cx - NW + r) a.x = cx - NW + r; if (a.x > cx + NW - r) a.x = cx + NW - r; }
        else { const dx = a.x - cx, dy = a.y - cy, d = Math.hypot(dx, dy), lim = R - r - 1.5;
          if (d > lim) { const k = lim / d; a.x = cx + dx * k; a.y = cy + dy * k; a.px = a.x - (a.x - a.px) * .3; a.py = a.y - (a.y - a.py) * .3; if (!a.landed && dy > 0) land(a); } }
      }
    }
  }
  function land(b) { b.landed = true; const v = Math.hypot(b.x - b.px, b.y - b.py); if (v > 1.2) clack(Math.min(1, v / 6)); }

  /* ---------- sound & haptics ---------- */
  let ac = null;
  const audio = () => { if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } if (ac && ac.state === 'suspended') ac.resume(); return ac; };
  function tone(f, t0, dur, vol, type = 'sine') { const a = audio(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, a.currentTime + t0); g.gain.linearRampToValueAtTime(vol, a.currentTime + t0 + .004); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + t0 + dur); o.connect(g).connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + dur + .02); }
  const tink = () => { if (!st.sound) return; tone(2349, 0, .22, .07); tone(3520, 0, .14, .03); };
  let lastClack = 0;
  const clack = v => { if (!st.sound) return; const n = performance.now(); if (n - lastClack < 45) return; lastClack = n; tone(1150 + Math.random() * 300, 0, .06, .03 * v, 'triangle'); };
  const chime = () => { if (!st.sound) return; [1568, 1976, 2349, 3136].forEach((f, k) => tone(f, k * .09, .9, .05)); };
  const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } };

  /* ---------- UI ---------- */
  const ring = $('tsb-ring-p'), RC = 2 * Math.PI * 28;
  function ui(bump) {
    const d = cur(), n = count(), t = target();
    $('tsb-ar').textContent = d.ar; $('tsb-tr').textContent = ''; $('tsb-en').textContent = d.custom ? 'من أذكار ' + (d.from || 'اليوم') : '';
    $('tsb-n').textContent = AN(n); $('tsb-of').textContent = 'من ' + AN(t);
    document.querySelectorAll('#tsb-sty button').forEach(b => b.classList.toggle('on', b.dataset.s === st.style));
    root.classList.remove('th-jars', 'th-scale', 'th-moon'); if (['jars', 'scale', 'moon'].includes(st.style)) root.classList.add('th-' + st.style);
    const pill = $('tsb-pill');
    if (pill) { if (st.style === 'jars') { const sal = st.mode === 'salah', k = sal ? SALAH.indexOf(d.id) + 1 : 1, tot = sal ? SALAH.reduce((a, id) => a + Math.min(st.counts[id] || 0, DHIKR.find(q => q.id === id).n), 0) : n, all = sal ? 100 : t; pill.innerHTML = sal ? `الذكر ${AN(k)} من ٣ <i></i> ${AN(tot)} / ${AN(all)}` : `${AN(n)} / ${AN(t)}`; }
      else if (st.style === 'scale') pill.textContent = `قُلها معي · ${AN(t)} مرة`;
      else if (st.style === 'moon') pill.textContent = t === 1 ? 'تُقال مرة واحدة' : `تُقال ${AN(t)} ${t <= 10 ? 'مرات' : 'مرة'}`;
      else pill.textContent = ''; }
    ring.style.strokeDasharray = RC; ring.style.strokeDashoffset = RC * (1 - Math.min(1, n / t));
    $('tsb-ringw').classList.toggle('full', n >= t);
    if (bump) { const el = $('tsb-n'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    document.querySelectorAll('#tsb-tg button').forEach(b => b.classList.toggle('on', +b.dataset.t === t && st.mode === 'one'));
    $('tsb-mode').classList.toggle('on', st.mode === 'salah');
    $('tsb-snd').textContent = st.sound ? '🔊' : '🔇';
    $('tsb-tg').classList.toggle('hide', st.mode === 'salah');
    $('tsb-steps').innerHTML = st.mode === 'salah' ? SALAH.map(id => { const x = DHIKR.find(q => q.id === id), c = st.counts[id] || 0; return `<span class="${cur().id === id ? 'on' : ''} ${c >= x.n ? 'ok' : ''}">${x.ar.replace(/[\u064B-\u065F\u0670]/g, '')} ${AN(Math.min(c, x.n))}/${AN(x.n)}</span>`; }).join('') : '';
    const msg = $('tsb-done'); if (n >= t) { msg.textContent = st.mode === 'salah' && cur().id !== 'akbar' ? 'تم ✓ … اضغط للتالي' : cur().id === 'custom' ? 'تم بحمد الله ✨ نرجع للأذكار…' : 'تم بحمد الله ✨ اضغط لجولة جديدة'; msg.classList.add('on'); } else msg.classList.remove('on');
    if (W3D[st.style] && window.TSB3D) window.TSB3D.step(n, t, false);
    stats();
  }
  function stats() {
    const S = L() && L().S; if (!S || !S.tasbeeh) return;
    const td = day(), T = S.tasbeeh, tot = (T[td] || {}).total || 0, goal = +((T.settings || {}).goal || 100);
    let wk = 0, streak = 0; const d0 = new Date(td + 'T12:00');
    for (let k = 0; k < 7; k++) { const d = new Date(d0 - k * 864e5).toISOString().slice(0, 10); wk += (T[d] || {}).total || 0; }
    for (let k = (tot ? 0 : 1); k < 400; k++) { const d = new Date(d0 - k * 864e5).toISOString().slice(0, 10); if (((T[d] || {}).total || 0) > 0) streak++; else break; }
    $('tsb-stats').innerHTML = `اليوم <b>${AN(tot)}</b> من ${AN(goal)} · هذا الأسبوع <b>${AN(wk)}</b>${streak > 1 ? ` · 🔥 ${AN(streak)} يوم متتالي` : ''} · <button type="button" id="tsb-goal">هدف اليوم</button>`;
  }
  // log to the day's record (debounced so the server isn't hit on every tap)
  let pend = 0, tmr = null;
  function log(id) {
    pend++; clearTimeout(tmr);
    tmr = setTimeout(flushLog, 1500);
    pendBy[id] = (pendBy[id] || 0) + 1;
  }
  const pendBy = {};
  function flushLog() {
    if (!pend || !L()) return; const S = L().S, td = day(); const rec = { ...((S.tasbeeh || {})[td] || { total: 0, by: {} }) }; rec.by = { ...(rec.by || {}) };
    rec.total = (rec.total || 0) + pend; for (const k in pendBy) { rec.by[k] = (rec.by[k] || 0) + pendBy[k]; delete pendBy[k]; } pend = 0; rec.at = new Date().toISOString();
    L().put('tasbeeh', td, rec);
  }
  addEventListener('pagehide', flushLog); document.addEventListener('visibilitychange', () => { if (document.hidden) flushLog(); });

  function tap() {
    if (st.day !== day()) { st.counts = {}; st.day = day(); }
    const d = cur(), t = target(); let n = count();
    if (n >= t) { // finished: next dhikr (after-salah mode) or start a new round
      if (st.mode === 'salah') { const k = SALAH.indexOf(d.id); if (k < 2) { st.i = DHIKR.findIndex(q => q.id === SALAH[k + 1]); clearBeads(); saveLocal(); ui(); return; } SALAH.forEach(id => st.counts[id] = 0); st.i = DHIKR.findIndex(q => q.id === SALAH[0]); }
      else st.counts[d.id] = 0;
      clearBeads(); saveLocal(); ui(); return;
    }
    n = st.counts[d.id] = n + 1; log(d.id);
    const per = Math.min(t, 100);
    if (beads.filter(b => !b.out).length >= per) clearBeads();
    spawn(false); tink(); buzz(8);
    fx.t = performance.now(); fx.from = n - 1; if (W3D[st.style] && window.TSB3D) window.TSB3D.step(n, t);
    if (n >= t) { setTimeout(() => { chime(); buzz([20, 60, 20]); }, 380); window.dispatchEvent(new CustomEvent('fishoo', { detail: 'happy' }));
      if (d.custom) { const cb = d.onDone, back = d.back; setTimeout(() => { flushLog(); try { cb && cb(); } catch (e) { } custom = null; st.i = 3; saveLocal(); rebuild(); ui(); if (back) location.hash = back; }, 1600); } }
    saveLocal(); ui(true);
  }
  function clearBeads() { beads.forEach(b => b.out = true); }
  function undo() { const d = cur(); if (!count()) return; st.counts[d.id]--; const live = beads.filter(b => !b.out); const b = live[live.length - 1]; if (b) b.out = true; if (pend > 0) { pend--; pendBy[d.id] = Math.max(0, (pendBy[d.id] || 0) - 1); } else if (L()) { const S = L().S, td = day(), rec = (S.tasbeeh || {})[td]; if (rec && rec.total) L().put('tasbeeh', td, { ...rec, total: rec.total - 1, by: { ...rec.by, [d.id]: Math.max(0, ((rec.by || {})[d.id] || 1) - 1) } }); } saveLocal(); ui(); }
  function rebuild() { try { world3d(); } catch (e) { } beads = []; const per = Math.min(target(), 100), n = count(), show = n >= target() ? Math.min(n, per) : n % per; for (let k = 0; k < show; k++) spawn(true); for (let k = 0; k < 120; k++) step(1 / 120); }
  function pick(i) { flushLog(); if (st.i === -1) { custom = null; } st.i = (i + DHIKR.length) % DHIKR.length; if (st.mode === 'salah' && !SALAH.includes(cur().id)) st.mode = 'one'; saveLocal(); rebuild(); ui(); }

  root.addEventListener('pointerdown', e => {
    if (e.target.closest('button,a,input,select,.tsb-bar,.tsb-stats')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault(); tap();
  });
  let sx = null; root.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  root.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 70 && st.mode === 'one') pick(st.i + (dx < 0 ? 1 : -1)); }, { passive: true });
  addEventListener('keydown', e => { if (!$('v-tasbeeh') || $('v-tasbeeh').classList.contains('hide')) return; if (e.code === 'Space' || e.code === 'Enter') { if (e.target.closest && e.target.closest('input,textarea,button')) return; e.preventDefault(); tap(); } if (e.key === 'ArrowRight') pick(st.i + 1); if (e.key === 'ArrowLeft') pick(st.i - 1); if (e.key === 'Backspace') undo(); });
  $('tsb-sty').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; st.style = b.dataset.s; saveLocal(); rebuild(); ui(); tink(); });
  $('tsb-prev').onclick = () => pick(st.i - 1);
  $('tsb-next').onclick = () => pick(st.i + 1);
  $('tsb-undo').onclick = undo;
  $('tsb-reset').onclick = e => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'متأكد؟'; setTimeout(() => { delete b.dataset.sure; b.textContent = '↺'; }, 2500); return; } delete b.dataset.sure; b.textContent = '↺'; if (st.mode === 'salah') SALAH.forEach(id => st.counts[id] = 0); else st.counts[cur().id] = 0; clearBeads(); saveLocal(); ui(); };
  $('tsb-snd').onclick = () => { st.sound = !st.sound; saveLocal(); ui(); if (st.sound) tink(); };
  $('tsb-mode').onclick = () => { flushLog(); st.mode = st.mode === 'salah' ? 'one' : 'salah'; if (st.mode === 'salah') { const k = SALAH.findIndex(id => (st.counts[id] || 0) < DHIKR.find(q => q.id === id).n); st.i = DHIKR.findIndex(q => q.id === SALAH[k < 0 ? 0 : k]); if (k < 0) SALAH.forEach(id => st.counts[id] = 0); } saveLocal(); rebuild(); ui(); };
  $('tsb-tg').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (!b) return; st.targets[cur().id] = +b.dataset.t; saveLocal(); rebuild(); ui(); });
  root.addEventListener('click', e => { if (e.target.id !== 'tsb-goal' || !L()) return; const S = L().S, cur = +(((S.tasbeeh || {}).settings || {}).goal || 100); const v = prompt('هدف التسبيح اليومي (يانج فيشو هيفكرك لحد ما توصله):', cur); if (v && +v > 0) L().put('tasbeeh', 'settings', { ...((S.tasbeeh || {}).settings || {}), goal: Math.round(+v) }); });


  /* ---------- other tasbeeh styles (ideas from Ibrahim's video) ---------- */
  const fx = { t: -1e9, from: 0 };
  const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const lerp = (a, b, k) => a + (b - a) * k;
  const mix = (c1, c2, k) => { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); const a = p(c1), b = p(c2); return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], k))).join(',')})`; };
  const tint = (col, rr) => { const g = ctx.createRadialGradient(-rr * .35, -rr * .4, rr * .1, 0, 0, rr); g.addColorStop(0, '#fff'); g.addColorStop(.3, col[0]); g.addColorStop(1, col[1]); return g; };
  function bead(x, y, rr, col, glow) {
    ctx.save(); ctx.translate(x, y);
    if (glow) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rr * 3.2); g.addColorStop(0, `rgba(255,224,140,${.5 * glow})`); g.addColorStop(1, 'rgba(255,224,140,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rr * 3.2, 0, 7); ctx.fill(); }
    ctx.fillStyle = tint(col, rr); ctx.beginPath(); ctx.arc(0, 0, rr, 0, 7); ctx.fill(); ctx.restore();
  }
  const GOLD = ['#f3d68a', '#8a6420'], PEARL = ['#f4efe4', '#a79f8e'], ROSE = ['#e8a58a', '#7c3a26'], JADE = ['#9be0bf', '#1f6b4c'];
  function text(t, x, y, size, col, font = 'Amiri, serif') { ctx.fillStyle = col; ctx.font = `${size}px ${font}`; ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillText(t, x, y); }
  const prog = () => Math.min(1, count() / target());
  const STY = {};
  /* 3D worlds (tsb3d.js): lake of lily pads, fire bridge to the garden, moonlit road */
  const W3D = { lake: 1, lava: 1, night: 1 };
  let w3dLoading = null;
  function world3d() {
    const on = !!W3D[st.style] && !$('v-tasbeeh').classList.contains('hide');
    cv.style.display = W3D[st.style] ? 'none' : '';
    if (!on) { window.TSB3D && window.TSB3D.unmount(); return; }
    const go = () => window.TSB3D.mount(cv.parentElement, st.style, count(), target());
    if (window.TSB3D) go(); else { w3dLoading = w3dLoading || import('./tsb3d.js?v=4').catch(() => null); w3dLoading.then(() => window.TSB3D && W3D[st.style] && go()); }
  }

  /* ---------- the three styles from the recording, drawn to match it ---------- */
  const SAL = () => SALAH.map(id => DHIKR.find(q => q.id === id));
  const NM = { subhan: 'سبحان الله', hamd: 'الحمد لله', akbar: 'الله أكبر' };
  const JC = { subhan: { a: '#fbfaf5', b: '#cfc8b8', c: '#bdb6a6', tint: 'rgba(255,255,255,0)', lab: '#3a2f22' }, hamd: { a: '#f2c9bd', b: '#a9584a', c: '#8e4537', tint: 'rgba(214,140,125,.22)', lab: '#9b3a2c' }, akbar: { a: '#f7e29a', b: '#b8892c', c: '#9b7420', tint: 'rgba(232,196,110,.28)', lab: '#9a7418' } };
  function pearl(x, y, rr, c, glow) {
    if (glow) { const g = ctx.createRadialGradient(x, y, 0, x, y, rr * 3); g.addColorStop(0, `rgba(255,240,200,${.6 * glow})`); g.addColorStop(1, 'rgba(255,240,200,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr * 3, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(60,40,20,.18)'; ctx.beginPath(); ctx.ellipse(x + rr * .15, y + rr * .35, rr, rr * .9, 0, 0, 7); ctx.fill();
    const g = ctx.createRadialGradient(x - rr * .4, y - rr * .45, rr * .1, x, y, rr); g.addColorStop(0, '#fff'); g.addColorStop(.35, c.a); g.addColorStop(1, c.b); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill();
    ctx.strokeStyle = c.c; ctx.globalAlpha *= .35; ctx.lineWidth = .7; ctx.stroke(); ctx.globalAlpha = 1;
  }
  function jarShape(x, top, w, h) { // a mason jar: rim, short neck, round shoulders, flat bottom
    const p = new Path2D(), nw = w * .74, r = 14;
    p.moveTo(x - nw / 2, top); p.lineTo(x - nw / 2, top + 12); p.quadraticCurveTo(x - w / 2, top + 16, x - w / 2, top + 34);
    p.lineTo(x - w / 2, top + h - r); p.quadraticCurveTo(x - w / 2, top + h, x - w / 2 + r, top + h); p.lineTo(x + w / 2 - r, top + h); p.quadraticCurveTo(x + w / 2, top + h, x + w / 2, top + h - r);
    p.lineTo(x + w / 2, top + 34); p.quadraticCurveTo(x + w / 2, top + 16, x + nw / 2, top + 12); p.lineTo(x + nw / 2, top); p.closePath(); return p;
  }
  STY.jars = now => {
    const sal = st.mode === 'salah', n = count(), t = target(), age = Math.min(1, (now - fx.t) / 520);
    const segs = sal ? SAL().map(d => ({ id: d.id, c: Math.min(st.counts[d.id] || 0, d.n), cap: d.n, name: NM[d.id] }))
      : [0, 1, 2].map(k => { const seg = Math.ceil(t / 3), cap = Math.max(0, Math.min(seg, t - k * seg)); return { id: ['subhan', 'hamd', 'akbar'][k], c: Math.min(Math.max(n - k * seg, 0), cap), cap, name: `${AN(k * seg + 1)}–${AN(k * seg + cap)}` }; });
    const act = Math.max(0, segs.findIndex(s => s.c < s.cap)), A = segs[act], col = JC[A.id];
    // sand dunes at the bottom
    ctx.fillStyle = 'rgba(214,190,150,.35)'; ctx.beginPath(); ctx.moveTo(0, 330); ctx.quadraticCurveTo(110, 300, 210, 326); ctx.quadraticCurveTo(300, 344, 360, 318); ctx.lineTo(360, 420); ctx.lineTo(0, 420); ctx.fill();
    ctx.fillStyle = 'rgba(200,170,125,.25)'; ctx.beginPath(); ctx.moveTo(0, 360); ctx.quadraticCurveTo(160, 336, 360, 366); ctx.lineTo(360, 420); ctx.lineTo(0, 420); ctx.fill();
    // the misbaha string coming in from the left, in the colour of the current dhikr
    const left = Math.max(0, Math.min(16, A.cap - A.c)), sx0 = -6, sy0 = 28, ex = 182, ey = 56, curve = u => [sx0 + (ex - sx0) * u, sy0 + (ey - sy0) * u + Math.sin(u * Math.PI) * 6];
    ctx.strokeStyle = 'rgba(150,120,70,.55)'; ctx.lineWidth = 1; ctx.beginPath(); for (let u = 0; u <= 1.001; u += .05) { const [x, y] = curve(u); u ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
    for (let k = 0; k < 16; k++) { const u = 1 - k / 15.5, [x, y] = curve(u); if (k < left) pearl(x - (age < 1 ? (1 - age) * 0 : 0), y, 7.2, col, 0); }
    ctx.fillStyle = '#c9a24a'; ctx.beginPath(); ctx.arc(ex + 6, ey + 1, 3, 0, 7); ctx.fill();
    // the wooden rod over the active jar, and the bead rolling down it
    const jx = 60 + act * 120, rx1 = jx - 26, ry1 = 118, rx2 = jx + 36, ry2 = 96;
    ctx.strokeStyle = '#7a4a24'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(rx1, ry1); ctx.lineTo(rx2, ry2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,170,.4)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(rx1 + 2, ry1 - 2); ctx.lineTo(rx2 - 2, ry2 - 2); ctx.stroke();
    const kn = ctx.createRadialGradient(jx + 4, 105, 1, jx + 5, 107, 7); kn.addColorStop(0, '#d9a066'); kn.addColorStop(1, '#5a3418'); ctx.fillStyle = kn; ctx.beginPath(); ctx.arc(jx + 5, 107, 6.5, 0, 7); ctx.fill();
    // the three jars
    segs.forEach((sg, k) => {
      const x = 60 + k * 120, top = 168, w = 96, h = 150, c = JC[sg.id], on = k === act, path = jarShape(x, top, w, h);
      ctx.save(); ctx.fillStyle = on ? c.tint : 'rgba(255,255,255,.18)'; ctx.fill(path);
      const shine = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0); shine.addColorStop(0, 'rgba(255,255,255,.35)'); shine.addColorStop(.18, 'rgba(255,255,255,.08)'); shine.addColorStop(.8, 'rgba(255,255,255,.02)'); shine.addColorStop(1, 'rgba(255,255,255,.25)'); ctx.fillStyle = shine; ctx.fill(path);
      // beads inside, stacked in rows of six
      ctx.clip(path);
      const show = Math.round(sg.c / Math.max(1, sg.cap) * Math.min(sg.cap, 42)), rr = 7.1;
      for (let b = 0; b < show; b++) { const row = Math.floor(b / 6), col6 = b % 6, bx = x - 36 + col6 * 14.4 + (row % 2 ? 3.6 : 0), by = top + h - 9 - row * 12.4; const fall = b === show - 1 && on && age < 1 && fx.from + 1 === n;
        pearl(fall ? lerp(rx2 - 6, bx, ease(age)) : bx, fall ? lerp(top - 60, by, ease(age) * ease(age)) : by, rr, c, fall ? 1 - age : 0); }
      ctx.restore();
      ctx.strokeStyle = on ? 'rgba(120,95,60,.6)' : 'rgba(140,125,100,.45)'; ctx.lineWidth = 1.4; ctx.stroke(path);
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - w / 2 + 9, top + 40); ctx.lineTo(x - w / 2 + 9, top + h - 20); ctx.stroke();
      // rim and twine
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.strokeStyle = 'rgba(140,125,100,.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(x, top, w * .37 + 3, 4, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#a27a46'; ctx.lineWidth = 1.6; [9, 13].forEach(dy => { ctx.beginPath(); ctx.moveTo(x - w * .37, top + dy); ctx.quadraticCurveTo(x, top + dy + 3, x + w * .37, top + dy); ctx.stroke(); });
      // label and count under the jar
      const done = sg.c >= sg.cap; ctx.textAlign = 'center'; ctx.direction = 'rtl';
      ctx.font = `${on ? 700 : 600} 15px Amiri, serif`; ctx.fillStyle = on ? c.lab : done ? '#5a4a36' : 'rgba(90,75,55,.45)'; ctx.fillText(sg.name, x, top + h + 24);
      ctx.font = '600 12.5px system-ui, sans-serif'; ctx.direction = 'ltr'; ctx.fillStyle = on ? c.lab : done ? '#5a4a36' : 'rgba(90,75,55,.4)'; ctx.fillText(`${AN(sg.c)} / ${AN(sg.cap)}${done ? ' ✓' : ''}`, x, top + h + 42);
      if (on) { ctx.fillStyle = c.b; ctx.beginPath(); ctx.arc(x, top + h + 52, 2.2, 0, 7); ctx.fill(); }
    });
  };

  // the scale: «كلمتان خفيفتان على اللسان، ثقيلتان في الميزان»
  const LUMPS = Array.from({ length: 11 }, (_, k) => [((k * 37) % 9 - 4) * 6.5, -Math.floor(k / 5) * 6 - ((k * 13) % 3), 5.5 + (k % 3)]);
  STY.scale = now => {
    const n = count(), t = target(), p = Math.min(1, n / t), age = (now - fx.t) / 700, wob = age < 1 ? Math.sin(age * 12) * (1 - age) * .025 : 0;
    // big gold number
    ctx.textAlign = 'center'; ctx.direction = 'ltr'; ctx.fillStyle = '#e9cf8a'; ctx.font = '400 50px Fraunces, Georgia, serif'; ctx.fillText(AN(n), 180, 48);
    ctx.font = '600 9px system-ui, sans-serif'; ctx.fillStyle = 'rgba(233,207,138,.7)'; ctx.fillText('من ' + AN(t), 180, 64);
    const cx0 = 180, py = 128, L0 = 128, ang = lerp(.24, -.24, ease(p)) + wob;
    const gold = ctx.createLinearGradient(0, 100, 0, 410); gold.addColorStop(0, '#f6dc8f'); gold.addColorStop(.5, '#c99a3e'); gold.addColorStop(1, '#8a6422');
    // pole, finial and base
    ctx.fillStyle = gold; ctx.fillRect(cx0 - 2.5, py, 5, 232); ctx.beginPath(); ctx.moveTo(cx0, py - 26); ctx.lineTo(cx0 + 4, py - 8); ctx.lineTo(cx0 - 4, py - 8); ctx.fill(); ctx.beginPath(); ctx.arc(cx0, py - 4, 6, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx0 - 22, 358); ctx.lineTo(cx0 + 22, 358); ctx.lineTo(cx0 + 36, 368); ctx.lineTo(cx0 - 36, 368); ctx.closePath(); ctx.fill(); ctx.fillRect(cx0 - 48, 368, 96, 5);
    // beam
    ctx.save(); ctx.translate(cx0, py); ctx.rotate(ang); ctx.fillStyle = gold; ctx.beginPath(); ctx.moveTo(-L0, -2); ctx.lineTo(L0, -2); ctx.lineTo(L0, 2); ctx.lineTo(-L0, 2); ctx.fill(); [-L0, L0].forEach(xx => { ctx.beginPath(); ctx.arc(xx, 0, 4, 0, 7); ctx.fill(); }); ctx.restore();
    ctx.fillStyle = '#fff3c8'; ctx.beginPath(); ctx.arc(cx0, py, 3.5, 0, 7); ctx.fill();
    [-1, 1].forEach(sd => {
      const ex = cx0 + Math.cos(ang) * L0 * sd, ey = py + Math.sin(ang) * L0 * sd, panY = ey + 112, pw = 46;
      ctx.strokeStyle = 'rgba(240,215,150,.75)'; ctx.lineWidth = .9; ctx.beginPath(); [-pw, -pw * .35, pw * .35, pw].forEach(dx => { ctx.moveTo(ex, ey); ctx.lineTo(ex + dx, panY); }); ctx.stroke();
      if (sd < 0) LUMPS.forEach(([dx, dy, rr]) => { const g = ctx.createRadialGradient(ex + dx - 2, panY - 6 + dy - 2, 1, ex + dx, panY - 6 + dy, rr); g.addColorStop(0, '#4a4038'); g.addColorStop(1, '#0d0a08'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex + dx, panY - 6 + dy, rr, 0, 7); ctx.fill(); });
      else {
        const m = Math.round(p * 46);
        if (m) { const g = ctx.createRadialGradient(ex, panY - 10, 2, ex, panY - 10, 70); g.addColorStop(0, `rgba(255,214,120,${.25 + .35 * p})`); g.addColorStop(1, 'rgba(255,214,120,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, panY - 10, 70, 0, 7); ctx.fill(); }
        for (let b = 0; b < m; b++) { const row = Math.floor(Math.sqrt(b * 1.9)), w = Math.max(1, 8 - row), idx = b % w, xx = ex + (idx - (w - 1) / 2) * 8.2, yy = panY - 5 - row * 6.4; pearl(xx, yy, 4.4, JC.akbar, b === m - 1 && age < 1 ? 1 - age : 0); }
      }
      const pg = ctx.createLinearGradient(0, panY - 4, 0, panY + 12); pg.addColorStop(0, '#f6dc8f'); pg.addColorStop(1, '#8a6422'); ctx.fillStyle = pg; ctx.beginPath(); ctx.moveTo(ex - pw - 4, panY); ctx.quadraticCurveTo(ex, panY + 24, ex + pw + 4, panY); ctx.closePath(); ctx.fill();
      ctx.font = '700 8.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(120,80,20,.9)'; ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillText(sd < 0 ? 'الذنوب' : 'التسبيح', ex, panY + 9);
    });
    ctx.direction = 'rtl'; ctx.font = 'italic 17px Amiri, serif'; ctx.fillStyle = 'rgba(244,228,186,.9)'; ctx.fillText('خفيفة على اللسان… شوف ثقلها في الميزان', 180, 403);
  };

  // the night arch: a silver ball travels around the arch, one step for each dhikr
  const STARS = Array.from({ length: 90 }, (_, k) => [(k * 97 + 13) % 360, (k * 53 + 7) % 420, (k % 4) * .25 + .35, k]);
  const ARCH = (() => { const pts = [], L = 78, Rr = 282, base = 372, side = 178, top = 58;
    for (let y = base; y >= side; y -= 4) pts.push([Rr, y]);
    for (let u = 0; u <= 1; u += .02) { const x = lerp(Rr, 180, u), y = lerp(side, top, Math.pow(u, 1.6)) - Math.sin(u * Math.PI) * 0; pts.push([Rr - (Rr - 180) * u, side - (side - top) * (1 - Math.pow(1 - u, 1.9))]); }
    for (let u = 0; u <= 1; u += .02) pts.push([180 - (180 - L) * u, top + (side - top) * Math.pow(u, 1.9)]);
    for (let y = side; y <= base; y += 4) pts.push([L, y]);
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, cum, len: cum[cum.length - 1], at(f) { const d = f * this.len; let i = this.cum.findIndex(c => c >= d); if (i <= 0) return pts[0]; const k = (d - this.cum[i - 1]) / (this.cum[i] - this.cum[i - 1]); return [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)]; } }; })();
  function wrapAr(text, maxW) { const words = text.split(' '), lines = []; let line = ''; for (const w of words) { const tt = line ? line + ' ' + w : w; if (ctx.measureText(tt).width > maxW && line) { lines.push(line); line = w; } else line = tt; } if (line) lines.push(line); return lines; }
  STY.moon = now => {
    const n = count(), t = target(), d = cur(), age = ease((now - fx.t) / 600), f = Math.min(1, n / t), f0 = Math.min(1, Math.max(0, n - 1) / t), pos = n ? lerp(f0, f, age) : 0;
    for (const [x, y, rr, k] of STARS) { ctx.globalAlpha = .25 + .3 * Math.sin(now / 900 + k * 1.7); ctx.fillStyle = '#e8e4d8'; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    // arch outline, then the lit part the ball has travelled
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(201,170,104,.75)'; ctx.beginPath(); ARCH.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,232,170,.95)'; ctx.lineWidth = 2; ctx.shadowColor = '#ffd98a'; ctx.shadowBlur = 8; ctx.beginPath(); const lim = pos * ARCH.len; ARCH.pts.forEach(([x, y], i) => { if (ARCH.cum[i] <= lim) i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(201,170,104,.75)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(60, 372); ctx.lineTo(300, 372); ctx.stroke();
    // crescent
    ctx.save(); ctx.fillStyle = '#e9cf8a'; ctx.shadowColor = '#e9cf8a'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(180, 104, 11, 0, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(186, 99, 10, 0, 7); ctx.fill(); ctx.restore();
    // the dhikr inside the arch
    ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.font = '25px "Amiri Quran", Amiri, serif'; ctx.fillStyle = '#ece3cc';
    const lines = wrapAr(d.ar, 170); lines.slice(0, 3).forEach((ln, i) => ctx.fillText(ln, 180, 160 + i * 36 - (lines.length - 1) * 8));
    // the count
    ctx.direction = 'ltr'; ctx.font = '300 50px Fraunces, Georgia, serif'; ctx.fillStyle = 'rgba(236,227,204,.92)'; ctx.fillText(AN(n), 180, 296);
    ctx.font = '12px Amiri, serif'; ctx.fillStyle = 'rgba(236,227,204,.6)'; ctx.direction = 'rtl'; ctx.fillText('من ' + AN(t), 180, 316);
    // the silver ball
    const [bx, by] = ARCH.at(pos), g = ctx.createRadialGradient(bx - 3, by - 3, 1, bx, by, 8); g.addColorStop(0, '#ffffff'); g.addColorStop(.5, '#d8dbe0'); g.addColorStop(1, '#7d828c');
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.arc(bx, by, 16, 0, 7); ctx.fill(); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, 8, 0, 7); ctx.fill();
    ctx.font = '12.5px Amiri, serif'; ctx.fillStyle = 'rgba(236,227,204,.55)'; ctx.fillText('﴿أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴾', 180, 398); ctx.font = '10.5px Amiri, serif'; ctx.fillStyle = 'rgba(236,227,204,.4)'; ctx.fillText('الرعد ٢٨', 180, 414);
  };

  // 4) the journey: from the dark of sins to the green garden; every dhikr is one more step
  STY.journey = now => {
    const p = prog(), age = (now - fx.t) / 420, run = (fx.from + Math.min(1, Math.max(0, age))) * 26;
    const sky = ctx.createLinearGradient(0, 0, 0, 200); sky.addColorStop(0, mix('#1a0304', '#0b2a3a', p)); sky.addColorStop(1, mix('#8a2a0a', '#9fe0b4', p));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 200);
    const ground = ctx.createLinearGradient(0, 170, 0, H); ground.addColorStop(0, mix('#3a0a06', '#1f5a3a', p)); ground.addColorStop(1, mix('#120204', '#0d2e1f', p)); ctx.fillStyle = ground; ctx.fillRect(0, 170, W, H - 170);
    // the gate on the horizon grows and glows as you get closer
    const gs = lerp(.35, 1.25, p), gy = 170; ctx.save(); ctx.translate(180, gy); ctx.scale(gs, gs);
    const gl = ctx.createRadialGradient(0, -30, 4, 0, -30, 90); gl.addColorStop(0, `rgba(190,255,210,${.15 + .6 * p})`); gl.addColorStop(1, 'rgba(190,255,210,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, -30, 90, 0, 7); ctx.fill();
    ctx.fillStyle = mix('#2b1410', '#e9f7d8', p); ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-26, -40); ctx.quadraticCurveTo(0, -78, 26, -40); ctx.lineTo(26, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = mix('#120505', '#7be0a8', p); ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(-15, -34); ctx.quadraticCurveTo(0, -58, 15, -34); ctx.lineTo(15, 0); ctx.closePath(); ctx.fill(); ctx.restore();
    // road
    ctx.fillStyle = mix('#4a2018', '#c9b98e', p); ctx.beginPath(); ctx.moveTo(166, 170); ctx.lineTo(194, 170); ctx.lineTo(330, H); ctx.lineTo(30, H); ctx.closePath(); ctx.fill();
    for (let k = 0; k < 9; k++) { const z = ((k * 60 + run) % 540) / 540, y = 170 + Math.pow(z, 2.2) * (H - 170), w = lerp(1, 9, z), hh = lerp(2, 26, z); ctx.fillStyle = `rgba(255,240,200,${.15 + .45 * z})`; ctx.fillRect(180 - w / 2, y, w, hh); }
    // lanterns along the road
    for (let k = 0; k < 6; k++) { const z = ((k * 90 + run * 1.3) % 540) / 540, y = 170 + Math.pow(z, 2) * (H - 170), sp = lerp(16, 170, Math.pow(z, 1.3)); [-1, 1].forEach(sd => { const x = 180 + sd * sp, hh = lerp(6, 70, z); ctx.fillStyle = 'rgba(30,20,15,.8)'; ctx.fillRect(x - 1, y - hh, 2, hh); const lg = ctx.createRadialGradient(x, y - hh, 0, x, y - hh, 6 + 16 * z); lg.addColorStop(0, p > .6 ? 'rgba(200,255,220,.95)' : 'rgba(255,190,90,.95)'); lg.addColorStop(1, 'rgba(255,190,90,0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(x, y - hh, 6 + 16 * z, 0, 7); ctx.fill(); }); }
    // embers turn into fireflies
    for (let k = 0; k < 26; k++) { const x = (k * 71 + now / (p > .6 ? 60 : 25)) % 360, y = 380 - ((k * 37 + now / (p > .6 ? 30 : 12)) % 360); ctx.fillStyle = p > .6 ? `rgba(200,255,200,${.5 + .4 * Math.sin(now / 200 + k)})` : `rgba(255,${120 + (k % 5) * 20},40,.8)`; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill(); }
    // the traveller's lantern
    const bob = age < 1 ? -Math.sin(age * Math.PI) * 14 : Math.sin(now / 400) * 2;
    bead(180, 372 + bob, 11, p > .6 ? JADE : GOLD, .9);
    text(count() >= target() ? 'وصلت… غفر الله لك 🤍' : p < .5 ? 'كل ذكر خطوة نحو النور' : 'اقتربت… استمر', 180, 34, 17, 'rgba(255,240,210,.9)');
  };

  /* ---------- loop (runs only while the page is visible) ---------- */
  let last = 0, acc = 0, raf = 0;
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; acc += dt;
    while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120; }
    beads = beads.filter(b => !b.out || (b.a -= .04) > 0);
    if (beads.some(b => b.out)) beads.forEach(b => { if (b.out) b.y -= .2; });
    ctx.clearRect(0, 0, W, H);
    if (W3D[st.style]) return; // drawn by the 3D world
    if (st.style !== 'flask' && STY[st.style]) { STY[st.style](t); return; }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(stc, 0, 0); ctx.restore();
    const s = r * 2 * SP / (SP - 8);
    for (const b of beads) {
      ctx.globalAlpha = Math.max(0, b.a);
      if (b.glow > 0) { const gg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 26); gg.addColorStop(0, `rgba(255,224,140,${.55 * b.glow})`); gg.addColorStop(1, 'rgba(255,224,140,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(b.x, b.y, 26, 0, 7); ctx.fill(); }
      ctx.drawImage(spr, b.x - s / 2, b.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }
  const visible = () => !$('v-tasbeeh').classList.contains('hide') && !document.hidden;
  function sync() { try { world3d(); } catch (e) { } if (visible()) { if (!raf) { fit(); last = performance.now(); raf = requestAnimationFrame(frame); } } else if (raf) { cancelAnimationFrame(raf); raf = 0; flushLog(); } }
  new MutationObserver(sync).observe($('v-tasbeeh'), { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', sync); addEventListener('resize', () => { if (raf) fit(); });
  rebuild(); ui(); sync();
  window.TASBEEH = { refresh: stats, tap, go: (id, n) => {
    if (id && typeof id === 'object') { // a dhikr sent from the adhkar page
      flushLog(); custom = { id: 'custom', custom: true, ar: id.ar, n: Math.max(1, id.n || 100), back: id.back, onDone: id.onDone, from: /adhkar-?m/.test(id.back || '') ? 'المساء' : 'الصباح' };
      st.counts.custom = 0; st.mode = 'one'; st.i = -1; location.hash = '#tasbeeh'; saveLocal(); rebuild(); ui(); return; }
    location.hash = '#tasbeeh'; const i = DHIKR.findIndex(d => d.id === id); if (i < 0) return; st.mode = 'one'; if (n) st.targets[id] = n; pick(i); } };
})();
