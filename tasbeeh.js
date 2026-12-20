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
  let st = { i: 3, mode: 'one', counts: {}, targets: {}, sound: true };
  try { st = { ...st, ...JSON.parse(localStorage.getItem('tsb-state') || '{}') }; } catch (e) { }
  if (st.day !== day()) { st.counts = {}; st.day = day(); }
  const saveLocal = () => { try { localStorage.setItem('tsb-state', JSON.stringify(st)); } catch (e) { } };
  const cur = () => DHIKR[st.i] || DHIKR[0];
  const target = () => st.mode === 'salah' ? cur().n : (st.targets[cur().id] || cur().n);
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
    $('tsb-ar').textContent = d.ar; $('tsb-tr').textContent = d.tr; $('tsb-en').textContent = d.en;
    $('tsb-n').textContent = n; $('tsb-of').textContent = 'of ' + t;
    ring.style.strokeDasharray = RC; ring.style.strokeDashoffset = RC * (1 - Math.min(1, n / t));
    $('tsb-ringw').classList.toggle('full', n >= t);
    if (bump) { const el = $('tsb-n'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    document.querySelectorAll('#tsb-tg button').forEach(b => b.classList.toggle('on', +b.dataset.t === t && st.mode === 'one'));
    $('tsb-mode').classList.toggle('on', st.mode === 'salah');
    $('tsb-snd').textContent = st.sound ? '🔊' : '🔇';
    $('tsb-tg').classList.toggle('hide', st.mode === 'salah');
    $('tsb-steps').innerHTML = st.mode === 'salah' ? SALAH.map(id => { const x = DHIKR.find(q => q.id === id), c = st.counts[id] || 0; return `<span class="${cur().id === id ? 'on' : ''} ${c >= x.n ? 'ok' : ''}">${x.ar.replace(/[\u064B-\u065F\u0670]/g, '')} ${Math.min(c, x.n)}/${x.n}</span>`; }).join('') : '';
    const msg = $('tsb-done'); if (n >= t) { msg.textContent = st.mode === 'salah' && cur().id !== 'akbar' ? 'تم ✓ … next' : 'تم بحمد الله ✨ tap to go again'; msg.classList.add('on'); } else msg.classList.remove('on');
    stats();
  }
  function stats() {
    const S = L() && L().S; if (!S || !S.tasbeeh) return;
    const td = day(), T = S.tasbeeh, tot = (T[td] || {}).total || 0, goal = +((T.settings || {}).goal || 100);
    let wk = 0, streak = 0; const d0 = new Date(td + 'T12:00');
    for (let k = 0; k < 7; k++) { const d = new Date(d0 - k * 864e5).toISOString().slice(0, 10); wk += (T[d] || {}).total || 0; }
    for (let k = (tot ? 0 : 1); k < 400; k++) { const d = new Date(d0 - k * 864e5).toISOString().slice(0, 10); if (((T[d] || {}).total || 0) > 0) streak++; else break; }
    $('tsb-stats').innerHTML = `Today <b>${tot}</b> / ${goal} · This week <b>${wk}</b>${streak > 1 ? ` · 🔥 ${streak} days` : ''} · <button type="button" id="tsb-goal">Daily goal</button>`;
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
    if (n >= t) { setTimeout(() => { chime(); buzz([20, 60, 20]); }, 380); window.dispatchEvent(new CustomEvent('fishoo', { detail: 'happy' })); }
    saveLocal(); ui(true);
  }
  function clearBeads() { beads.forEach(b => b.out = true); }
  function undo() { const d = cur(); if (!count()) return; st.counts[d.id]--; const live = beads.filter(b => !b.out); const b = live[live.length - 1]; if (b) b.out = true; if (pend > 0) { pend--; pendBy[d.id] = Math.max(0, (pendBy[d.id] || 0) - 1); } else if (L()) { const S = L().S, td = day(), rec = (S.tasbeeh || {})[td]; if (rec && rec.total) L().put('tasbeeh', td, { ...rec, total: rec.total - 1, by: { ...rec.by, [d.id]: Math.max(0, ((rec.by || {})[d.id] || 1) - 1) } }); } saveLocal(); ui(); }
  function rebuild() { beads = []; const per = Math.min(target(), 100), n = count(), show = n >= target() ? Math.min(n, per) : n % per; for (let k = 0; k < show; k++) spawn(true); for (let k = 0; k < 120; k++) step(1 / 120); }
  function pick(i) { flushLog(); st.i = (i + DHIKR.length) % DHIKR.length; if (st.mode === 'salah' && !SALAH.includes(cur().id)) st.mode = 'one'; saveLocal(); rebuild(); ui(); }

  root.addEventListener('pointerdown', e => {
    if (e.target.closest('button,a,input,select,.tsb-bar,.tsb-stats')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault(); tap();
  });
  let sx = null; root.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  root.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 70 && st.mode === 'one') pick(st.i + (dx < 0 ? 1 : -1)); }, { passive: true });
  addEventListener('keydown', e => { if (!$('v-tasbeeh') || $('v-tasbeeh').classList.contains('hide')) return; if (e.code === 'Space' || e.code === 'Enter') { if (e.target.closest && e.target.closest('input,textarea,button')) return; e.preventDefault(); tap(); } if (e.key === 'ArrowRight') pick(st.i + 1); if (e.key === 'ArrowLeft') pick(st.i - 1); if (e.key === 'Backspace') undo(); });
  $('tsb-prev').onclick = () => pick(st.i - 1);
  $('tsb-next').onclick = () => pick(st.i + 1);
  $('tsb-undo').onclick = undo;
  $('tsb-reset').onclick = e => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Reset?'; setTimeout(() => { delete b.dataset.sure; b.textContent = '↺'; }, 2500); return; } delete b.dataset.sure; b.textContent = '↺'; if (st.mode === 'salah') SALAH.forEach(id => st.counts[id] = 0); else st.counts[cur().id] = 0; clearBeads(); saveLocal(); ui(); };
  $('tsb-snd').onclick = () => { st.sound = !st.sound; saveLocal(); ui(); if (st.sound) tink(); };
  $('tsb-mode').onclick = () => { flushLog(); st.mode = st.mode === 'salah' ? 'one' : 'salah'; if (st.mode === 'salah') { const k = SALAH.findIndex(id => (st.counts[id] || 0) < DHIKR.find(q => q.id === id).n); st.i = DHIKR.findIndex(q => q.id === SALAH[k < 0 ? 0 : k]); if (k < 0) SALAH.forEach(id => st.counts[id] = 0); } saveLocal(); rebuild(); ui(); };
  $('tsb-tg').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (!b) return; st.targets[cur().id] = +b.dataset.t; saveLocal(); rebuild(); ui(); });
  root.addEventListener('click', e => { if (e.target.id !== 'tsb-goal' || !L()) return; const S = L().S, cur = +(((S.tasbeeh || {}).settings || {}).goal || 100); const v = prompt('Daily tasbeeh goal (Young Fishoo reminds you until you reach it):', cur); if (v && +v > 0) L().put('tasbeeh', 'settings', { ...((S.tasbeeh || {}).settings || {}), goal: Math.round(+v) }); });

  /* ---------- loop (runs only while the page is visible) ---------- */
  let last = 0, acc = 0, raf = 0;
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; acc += dt;
    while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120; }
    beads = beads.filter(b => !b.out || (b.a -= .04) > 0);
    if (beads.some(b => b.out)) beads.forEach(b => { if (b.out) b.y -= .2; });
    ctx.clearRect(0, 0, W, H); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(stc, 0, 0); ctx.restore();
    const s = r * 2 * SP / (SP - 8);
    for (const b of beads) {
      ctx.globalAlpha = Math.max(0, b.a);
      if (b.glow > 0) { const gg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 26); gg.addColorStop(0, `rgba(255,224,140,${.55 * b.glow})`); gg.addColorStop(1, 'rgba(255,224,140,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(b.x, b.y, 26, 0, 7); ctx.fill(); }
      ctx.drawImage(spr, b.x - s / 2, b.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }
  const visible = () => !$('v-tasbeeh').classList.contains('hide') && !document.hidden;
  function sync() { if (visible()) { if (!raf) { fit(); last = performance.now(); raf = requestAnimationFrame(frame); } } else if (raf) { cancelAnimationFrame(raf); raf = 0; flushLog(); } }
  new MutationObserver(sync).observe($('v-tasbeeh'), { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', sync); addEventListener('resize', () => { if (raf) fit(); });
  rebuild(); ui(); sync();
  window.TASBEEH = { refresh: stats, tap, go: (id, n) => { location.hash = '#tasbeeh'; const i = DHIKR.findIndex(d => d.id === id); if (i < 0) return; st.mode = 'one'; if (n) st.targets[id] = n; pick(i); } };
})();
