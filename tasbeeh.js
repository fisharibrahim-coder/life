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
  const esc = x => String(x).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const AN = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const target = () => st.mode === 'salah' || cur().id === 'custom' ? cur().n : (st.targets[cur().id] || cur().n);
  const count = () => st.counts[cur().id] || 0;

  /* ---------- canvas & flask geometry (logical units) ---------- */
  const cv = $('tsb-c'), ctx = cv.getContext('2d');
  const W = 360, cx = 180, cy = 262, R = 122, NW = 29, CAPY = 64, r = 8.2;
  let H = 420; const THEMED = { jars: 1, scale: 1, moon: 1 };
  const joinY = cy - Math.sqrt(R * R - NW * NW);
  let scale = 1;
  function fit() {
    H = st.style === 'jars' ? 450 : THEMED[st.style] ? 600 : 420;
    let w = Math.min(cv.parentElement.clientWidth, 460); const dpr = Math.min(3, devicePixelRatio || 1);
    if (THEMED[st.style]) { // full screen: fit the drawing into the space left under the title, no scrolling
      const top = cv.parentElement.getBoundingClientRect().top - root.getBoundingClientRect().top, avail = root.clientHeight - top - 8;
      w = Math.min(root.clientWidth, Math.max(240, avail * W / H)); }
    scale = w / W; cv.style.width = w + 'px'; cv.style.height = (H * scale) + 'px';
    cv.width = Math.round(w * dpr); cv.height = Math.round(H * scale * dpr);
    if (THEMED[st.style]) { const ct = cv.getBoundingClientRect().top - root.getBoundingClientRect().top; root.style.setProperty('--floor', Math.round(ct + (st.style === 'jars' ? 258 : 452) * scale) + 'px'); root.style.setProperty('--dune', Math.round(ct + (st.style === 'jars' ? 205 : 372) * scale) + 'px'); }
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
    root.classList.remove('th-jars', 'th-scale', 'th-moon', 'th-3d'); if (['jars', 'scale', 'moon'].includes(st.style)) root.classList.add('th-' + st.style); if (W3D[st.style]) root.classList.add('th-3d');
    const MEAN = { subhan: 'تنزيه الله عن كل نقص', hamd: 'كل الثناء والشكر لله', akbar: 'الله أعظم من كل شيء', bihamdih: 'تنزيهٌ لله مع حمده', tahlil: 'لا معبود بحق إلا الله', istighfar: 'أطلب من الله المغفرة', salat: 'الصلاة على النبي ﷺ', hawqala: 'لا قوة إلا بالله', azim: 'خفيفتان على اللسان، ثقيلتان في الميزان' };
    if (st.style === 'jars' || W3D[st.style]) { const nm = { subhan: 'سبحان الله', hamd: 'الحمد لله', akbar: 'الله أكبر', istighfar: 'أستغفر الله', tahlil: 'لا إله إلا الله', bihamdih: 'سبحان الله وبحمده', salat: 'الصلاة على النبي', hawqala: 'لا حول ولا قوة إلا بالله' }[d.id]; $('tsb-en').innerHTML = (st.style === 'jars' && nm ? `<b>${nm}</b>` : '') + esc(MEAN[d.id] || ''); $('tsb-en').style.color = W3D[st.style] ? '#f6eedb' : d.id === 'hamd' ? '#a2473a' : d.id === 'akbar' ? '#9a7418' : '#6b5a44'; }
    const pill = $('tsb-pill');
    if (pill) { if (st.style === 'jars') { const sal = st.mode === 'salah', k = sal ? SALAH.indexOf(d.id) + 1 : 1, tot = sal ? SALAH.reduce((a, id) => a + Math.min(st.counts[id] || 0, DHIKR.find(q => q.id === id).n), 0) : n, all = sal ? 100 : t; pill.innerHTML = sal ? `الذكر ${AN(k)} من ٣ <i></i> ${AN(tot)} / ${AN(all)}` : `${AN(n)} / ${AN(t)}`; }
      else if (st.style === 'scale') pill.textContent = `قُلها معي · ${AN(t)} مرة`;
      else if (st.style === 'moon') pill.textContent = t === 1 ? 'تُقال مرة واحدة' : `تُقال ${AN(t)} ${t <= 10 ? 'مرات' : 'مرة'}`;
      else if (W3D[st.style]) { const cap = { lava: 'مع كل قفزة قُلها مرة', night: 'مع كل خطوة قُلها مرة', lake: 'مع كل قفزة قُلها مرة' }[st.style]; pill.innerHTML = `<small>${cap}</small><b>${AN(n)}</b><span class="tsb-pb"><i style="width:${Math.min(100, n / t * 100)}%"></i></span>`; }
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
    if (e.target.closest('button,a,input,select,.tsb-bar,.tsb-stats,.tsb-sheet')) return; if (root.classList.contains('ctl')) { root.classList.remove('ctl'); return; }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault(); tap();
  });
  let sx = null, sy = 0, st0 = 0; root.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; st0 = performance.now(); }, { passive: true });
  root.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(dx) > 110 && Math.abs(dy) < Math.abs(dx) * .35 && performance.now() - st0 < 600 && st.mode === 'one' && root.classList.contains('ctl') === false) pick(st.i + (dx < 0 ? 1 : -1)); }, { passive: true });
  addEventListener('keydown', e => { if (!$('v-tasbeeh') || $('v-tasbeeh').classList.contains('hide')) return; if (e.code === 'Space' || e.code === 'Enter') { if (e.target.closest && e.target.closest('input,textarea,button')) return; e.preventDefault(); tap(); } if (e.key === 'ArrowRight') pick(st.i + 1); if (e.key === 'ArrowLeft') pick(st.i - 1); if (e.key === 'Backspace') undo(); });
  $('tsb-sty').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; st.style = b.dataset.s; if (st.style === 'lava') { const ix = DHIKR.findIndex(q => q.id === 'istighfar'); if (ix >= 0 && st.i !== ix) { st.mode = 'one'; st.i = ix; } } saveLocal(); ui(); requestAnimationFrame(() => { fit(); rebuild(); ui(); }); tink(); });
  $('tsb-ctl').onclick = () => { root.classList.toggle('ctl'); };
  $('tsb-x').onclick = () => { root.classList.remove('ctl'); st.style = 'flask'; saveLocal(); ui(); requestAnimationFrame(() => { fit(); rebuild(); ui(); }); };
  addEventListener('resize', () => { if (THEMED[st.style]) fit(); if (W3D[st.style]) world3d(); });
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
  let w3dLoading = null; addEventListener('tsb3d-error', e => { try { world3dFail(e.detail); } catch (x) { } });
  function world3dFail(e) { // show the reason on screen and save it, so it can be fixed
    const msg = String(e && (e.stack || e.message) || e).slice(0, 600);
    let box = $('tsb-3derr'); if (!box) { box = document.createElement('div'); box.id = 'tsb-3derr'; box.style.cssText = 'margin:14px;padding:14px;border-radius:14px;background:rgba(0,0,0,.35);color:#f1e2b8;font:13px/1.5 system-ui;direction:ltr;text-align:left;white-space:pre-wrap;word-break:break-word'; cv.parentElement.appendChild(box); }
    box.textContent = '3D could not start on this phone:\n' + msg + '\n\n' + navigator.userAgent;
    try { window.LIFE && window.LIFE.put('tasbeeh', 'err3d', { at: new Date().toISOString(), style: st.style, msg, ua: navigator.userAgent, webgl2: !!document.createElement('canvas').getContext('webgl2') }); } catch (x) { }
  }
  function world3d() {
    const on = !!W3D[st.style] && !$('v-tasbeeh').classList.contains('hide');
    cv.style.display = W3D[st.style] ? 'none' : '';
    if (!on) { window.TSB3D && window.TSB3D.unmount(); return; }
    const go = () => { try { const bx = $('tsb-3derr'); bx && bx.remove(); window.TSB3D.mount(cv.parentElement, st.style, count(), target()); } catch (e) { world3dFail(e); } };
    if (window.TSB3D) go(); else { w3dLoading = w3dLoading || import('./tsb3d.js?v=7').catch(e => { w3dLoading = null; world3dFail(e); return null; }); w3dLoading.then(m => m !== null && window.TSB3D && W3D[st.style] && go()); }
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
  /* jars, from the reel: each bead slides off the string, falls onto the rod, bounces in an arc into the jar and settles on the pile */
  const JX = [77, 179, 282], JT = 116, JH = 140, G = 1500;
  const slotXY = (k, i) => { const row = Math.floor(i / 5), cl = i % 5; return [JX[k] - 31 + cl * 15.4 + (row % 2 ? 3.8 : 0), JT + JH - 10 - row * 13.4]; };
  const ROD = [-.42, -.2, .3]; // rod tilt towards the jar that is filling
  let jarDrops = [], jarLastN = -1, jarLastKey = '', rodHit = -1e9;
  function dropAt(d, now) { // where a falling bead is, from physics
    const P = [199 + Math.sin(ROD[d.jar]) * 4, 80], s = (now - d.t0) / 1000;
    const tA = Math.sqrt(2 * (P[1] - 44) / G); // falling off the string onto the rod
    if (s < tA) return { x: lerp(192, P[0], s / tA), y: 44 + .5 * G * s * s, ph: 0 };
    const [sx, sy] = slotXY(d.jar, d.slot), T = .42 + Math.abs(sx - P[0]) / 900, u = s - tA; // bounce in an arc into the jar
    if (u < T) { const vx = (sx - P[0]) / T, vy = (sy - P[1] - .5 * G * T * T) / T; return { x: P[0] + vx * u, y: P[1] + vy * u + .5 * G * u * u, ph: 1, hit: true }; }
    const w = u - T, bounce = Math.abs(Math.sin(w * 22)) * 7 * Math.exp(-w * 9); // small bounces on the pile
    return w < .45 ? { x: sx, y: sy - bounce, ph: 2 } : null;
  }
  STY.jars = now => {
    const sal = st.mode === 'salah', n = count(), t = target();
    const segs = sal ? SAL().map(d => ({ id: d.id, c: Math.min(st.counts[d.id] || 0, d.n), cap: d.n, name: NM[d.id] }))
      : [0, 1, 2].map(k => { const seg = Math.ceil(t / 3), cap = Math.max(0, Math.min(seg, t - k * seg)); return { id: ['subhan', 'hamd', 'akbar'][k], c: Math.min(Math.max(n - k * seg, 0), cap), cap, name: `${AN(k * seg + 1)}–${AN(k * seg + cap)}` }; });
    const act = Math.max(0, segs.findIndex(s => s.c < s.cap)), A = segs[act], col = JC[A.id];
    // start a physics drop for every new bead (and clear them on undo, reset or a new dhikr)
    const key = sal ? 'salah' : 'one|' + cur().id;
    const nT = sal ? segs.reduce((a, s) => a + s.c, 0) : n; // beads dropped so far across the three jars
    if (key !== jarLastKey || nT < jarLastN) { jarDrops = []; jarLastN = nT; jarLastKey = key; }
    if (nT > jarLastN) { for (let q = jarLastN + 1; q <= nT; q++) { let jar, slot;
        if (sal) { jar = q <= segs[0].cap ? 0 : q <= segs[0].cap + segs[1].cap ? 1 : 2; slot = q - 1 - (jar > 0 ? segs[0].cap : 0) - (jar > 1 ? segs[1].cap : 0); }
        else { const seg = Math.ceil(t / 3); jar = Math.min(2, Math.floor((q - 1) / seg)); slot = (q - 1) - jar * seg; }
        if (slot >= 0) jarDrops.push({ t0: now + (q - jarLastN - 1) * 90, jar, slot: Math.min(slot, 39), col: JC[segs[jar].id] }); } jarLastN = nT; }
    jarDrops = jarDrops.filter(d => now - d.t0 < 1600);
    const inflight = [0, 0, 0]; jarDrops.forEach(d => { if (dropAt(d, now)) inflight[d.jar]++; });
    // dunes and minarets far behind
    ctx.fillStyle = 'rgba(205,180,135,.28)'; ctx.beginPath(); ctx.moveTo(0, 230); ctx.quadraticCurveTo(90, 196, 190, 222); ctx.quadraticCurveTo(280, 244, 360, 214); ctx.lineTo(360, 258); ctx.lineTo(0, 258); ctx.fill();
    [129, 232].forEach(mx => { ctx.fillStyle = 'rgba(190,160,115,.35)'; ctx.fillRect(mx - 2.5, 150, 5, 108); ctx.beginPath(); ctx.moveTo(mx - 4, 152); ctx.lineTo(mx, 136); ctx.lineTo(mx + 4, 152); ctx.fill(); ctx.fillRect(mx - 4.5, 175, 9, 2); });
    // the string: the remaining beads slide forward after one falls
    const left = Math.max(0, Math.min(14, A.cap - A.c)), slide = jarDrops.length ? Math.max(0, 1 - (now - jarDrops[jarDrops.length - 1].t0) / 260) : 0, crv = u => [-8 + 198 * u, 6 + 33 * u + Math.sin(u * Math.PI) * 5];
    ctx.strokeStyle = 'rgba(150,120,70,.5)'; ctx.lineWidth = 1; ctx.beginPath(); for (let u = 0; u <= 1.001; u += .04) { const [x, y] = crv(u); u ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
    for (let k = 13; k >= 0; k--) { if (k >= left) continue; const [x, y] = crv(1 - (k + ease(slide)) / 13.4); pearl(x, y, 8.1, col, 0); }
    ctx.fillStyle = '#d0a84c'; ctx.beginPath(); ctx.arc(194, 42, 2.8, 0, 7); ctx.fill();
    // the rod pivots on its knob towards the jar that is filling, and shakes a little when a bead hits it
    if (jarDrops.some(d => { const p = dropAt(d, now); return p && p.ph === 1 && now - d.t0 < 420; })) rodHit = now;
    const shake = Math.sin((now - rodHit) / 28) * Math.exp(-(now - rodHit) / 160) * .06, ra = ROD[act] + shake, L = 38;
    const r1 = [199 - Math.cos(ra) * L, 87 - Math.sin(ra) * L], r2 = [199 + Math.cos(ra) * L, 87 + Math.sin(ra) * L];
    ctx.lineCap = 'round'; ctx.strokeStyle = '#7a4a26'; ctx.lineWidth = 5.5; ctx.beginPath(); ctx.moveTo(...r1); ctx.lineTo(...r2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,215,160,.45)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(r1[0], r1[1] - 2.2); ctx.lineTo(r2[0], r2[1] - 2.2); ctx.stroke();
    const kn = ctx.createRadialGradient(197, 85, 1, 199, 87, 7); kn.addColorStop(0, '#d89a5c'); kn.addColorStop(1, '#5a3418'); ctx.fillStyle = kn; ctx.beginPath(); ctx.arc(199, 87, 6.2, 0, 7); ctx.fill();
    // jars with the beads that have landed
    const paths = [];
    segs.forEach((sg, k) => {
      const x = JX[k], w = 90, c = JC[sg.id], on = k === act, path = jarShape(x, JT, w, JH); paths[k] = path;
      ctx.save(); ctx.fillStyle = 'rgba(120,90,50,.10)'; ctx.beginPath(); ctx.ellipse(x, JT + JH + 1, w * .5, 4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = on && sg.id !== 'subhan' ? c.tint : 'rgba(255,255,255,.25)'; ctx.fill(path);
      ctx.clip(path);
      const landed = Math.min(40, Math.max(0, sg.c - inflight[k])), jig = jarDrops.some(d => d.jar === k && dropAt(d, now) && dropAt(d, now).ph === 2) ? 1 : 0;
      for (let b = 0; b < landed; b++) { const [bx, by] = slotXY(k, b); pearl(bx + (jig ? Math.sin(now / 30 + b) * .4 : 0), by, 7.3, c, 0); }
      ctx.restore();
    });
    // beads in flight: above the jars, and behind the glass once they are inside
    jarDrops.forEach(d => { const p = dropAt(d, now); if (!p || p.ph === 2 && false) return; const inside = p.y > JT + 6; if (inside) { ctx.save(); ctx.clip(paths[d.jar]); } pearl(p.x, p.y, 7.3, d.col, p.ph === 0 ? .35 : 0); if (inside) ctx.restore(); });
    // glass, rim and twine on top
    segs.forEach((sg, k) => {
      const x = JX[k], w = 90, c = JC[sg.id], on = k === act, path = paths[k];
      const shine = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0); shine.addColorStop(0, 'rgba(255,255,255,.45)'); shine.addColorStop(.14, 'rgba(255,255,255,.10)'); shine.addColorStop(.85, 'rgba(255,255,255,.04)'); shine.addColorStop(1, 'rgba(255,255,255,.30)'); ctx.fillStyle = shine; ctx.fill(path);
      ctx.strokeStyle = 'rgba(150,130,100,.55)'; ctx.lineWidth = 1.3; ctx.stroke(path);
      ctx.strokeStyle = 'rgba(120,95,65,.45)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x - w / 2 + 12, JT + JH - .5); ctx.lineTo(x + w / 2 - 12, JT + JH - .5); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - w / 2 + 8, JT + 38); ctx.lineTo(x - w / 2 + 8, JT + JH - 18); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.strokeStyle = 'rgba(150,130,100,.6)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(x, JT, w * .37 + 3, 4, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#a27a46'; ctx.lineWidth = 1.5; [8, 12].forEach(dy => { ctx.beginPath(); ctx.moveTo(x - w * .37 - 1, JT + dy); ctx.quadraticCurveTo(x, JT + dy + 3, x + w * .37 + 1, JT + dy); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(x - 2, JT + 12); ctx.lineTo(x - 5, JT + 20); ctx.moveTo(x + 2, JT + 12); ctx.lineTo(x + 5, JT + 19); ctx.stroke();
      const done = sg.c >= sg.cap; ctx.textAlign = 'center'; ctx.direction = 'rtl';
      ctx.font = `700 15px Amiri, serif`; ctx.fillStyle = on ? c.lab : done ? '#6b5a44' : 'rgba(120,105,85,.4)'; ctx.fillText(sg.name, x, 279);
      ctx.font = '600 11.5px system-ui, sans-serif'; ctx.direction = 'ltr'; ctx.fillStyle = on ? c.lab : done ? '#6b5a44' : 'rgba(120,105,85,.4)'; ctx.fillText(`${AN(sg.c)} / ${AN(sg.cap)}${done ? ' ✓' : ''}`, x, 296);
      if (on) { ctx.fillStyle = 'rgba(190,170,140,.8)'; ctx.beginPath(); ctx.arc(x, 309, 2.2, 0, 7); ctx.fill(); }
    });
  };

  // the scale, full screen: «كلمتان خفيفتان على اللسان، ثقيلتان في الميزان»
  const LUMPS = Array.from({ length: 13 }, (_, k) => { const row = k < 6 ? 0 : k < 10 ? 1 : k < 12 ? 2 : 3, inRow = [6, 4, 2, 1][row], idx = k - [0, 6, 10, 12][row]; return [(idx - (inRow - 1) / 2) * 12, -row * 9, 8 + (k % 3)]; });
  STY.scale = now => {
    const n = count(), t = target(), p = Math.min(1, n / t), age = (now - fx.t) / 700, wob = age < 1 ? Math.sin(age * 12) * (1 - age) * .025 : 0;
    ctx.textAlign = 'center'; ctx.direction = 'ltr'; ctx.fillStyle = '#e9cf8a'; ctx.font = '400 58px Fraunces, Georgia, serif'; ctx.fillText(AN(n), 180, 62);
    ctx.font = '700 9.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(233,207,138,.7)'; ctx.fillText('من ' + AN(t), 180, 80);
    const cx0 = 180, py = 196, L0 = 126, ang = lerp(.26, -.26, ease(p)) + wob;
    const gold = ctx.createLinearGradient(0, 160, 0, 560); gold.addColorStop(0, '#f8e3a0'); gold.addColorStop(.45, '#d1a64c'); gold.addColorStop(1, '#8a6422');
    ctx.fillStyle = gold; ctx.fillRect(cx0 - 3.5, py, 7, 330);
    ctx.beginPath(); ctx.moveTo(cx0, py - 38); ctx.lineTo(cx0 + 5, py - 12); ctx.lineTo(cx0 - 5, py - 12); ctx.fill(); ctx.beginPath(); ctx.arc(cx0, py - 6, 8, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx0 - 14, 516); ctx.lineTo(cx0 + 14, 516); ctx.lineTo(cx0 + 52, 540); ctx.lineTo(cx0 - 52, 540); ctx.closePath(); ctx.fill(); ctx.fillRect(cx0 - 70, 540, 140, 7);
    ctx.save(); ctx.translate(cx0, py); ctx.rotate(ang); ctx.fillStyle = gold; ctx.fillRect(-L0, -3, L0 * 2, 6); [-L0, L0].forEach(xx => { ctx.beginPath(); ctx.arc(xx, 0, 5.5, 0, 7); ctx.fill(); }); ctx.restore();
    ctx.fillStyle = '#2a1d08'; ctx.beginPath(); ctx.arc(cx0, py, 4.5, 0, 7); ctx.fill(); ctx.fillStyle = '#fff1c4'; ctx.beginPath(); ctx.arc(cx0, py, 2.4, 0, 7); ctx.fill();
    [-1, 1].forEach(sd => {
      const ex = cx0 + Math.cos(ang) * L0 * sd, ey = py + Math.sin(ang) * L0 * sd, panY = ey + 150, pw = 50;
      ctx.strokeStyle = 'rgba(240,215,150,.8)'; ctx.lineWidth = 1; ctx.beginPath(); [-pw, 0, pw].forEach(dx => { ctx.moveTo(ex, ey); ctx.lineTo(ex + dx, panY); }); ctx.stroke();
      if (sd < 0) LUMPS.forEach(([dx, dy, rr]) => { const g = ctx.createRadialGradient(ex + dx - 3, panY - 8 + dy - 3, 1, ex + dx, panY - 8 + dy, rr); g.addColorStop(0, '#4c433b'); g.addColorStop(1, '#0b0907'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex + dx, panY - 8 + dy, rr, 0, 7); ctx.fill(); });
      else { const m = Math.round(p * 25);
        if (m) { const g = ctx.createRadialGradient(ex, panY - 14, 2, ex, panY - 14, 95); g.addColorStop(0, `rgba(255,214,120,${.25 + .4 * p})`); g.addColorStop(1, 'rgba(255,214,120,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, panY - 14, 95, 0, 7); ctx.fill(); }
        let b = 0; for (let row = 0; b < m; row++) { const w = Math.max(1, 9 - row * 2); for (let i = 0; i < w && b < m; i++, b++) pearl(ex + (i - (w - 1) / 2) * 10.4, panY - 6 - row * 8.6, 5.4, JC.akbar, b === m - 1 && age < 1 ? 1 - age : 0); } }
      const pg = ctx.createLinearGradient(0, panY - 4, 0, panY + 16); pg.addColorStop(0, '#f8e3a0'); pg.addColorStop(1, '#8a6422'); ctx.fillStyle = pg; ctx.beginPath(); ctx.moveTo(ex - pw - 6, panY); ctx.quadraticCurveTo(ex, panY + 30, ex + pw + 6, panY); ctx.closePath(); ctx.fill();
      ctx.font = '700 9px system-ui, sans-serif'; ctx.fillStyle = 'rgba(110,72,18,.95)'; ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillText(sd < 0 ? 'الذنوب' : 'التسبيح', ex, panY + 11);
    });
    ctx.direction = 'rtl'; ctx.font = 'italic 19px Amiri, serif'; ctx.fillStyle = 'rgba(244,228,186,.92)'; ctx.fillText('خفيفة على اللسان', 180, 574); ctx.font = 'italic 15px Amiri, serif'; ctx.fillStyle = 'rgba(233,207,138,.75)'; ctx.fillText('شوف ثقلها في الميزان', 180, 594);
  };

  // the night arch, full screen: a silver ball travels round the arch, one step per dhikr
  const STARS = Array.from({ length: 120 }, (_, k) => [(k * 97 + 13) % 360, (k * 53 + 7) % 600, (k % 4) * .25 + .35, k]);
  const ARCH = (() => { const pts = [], L = 54, Rr = 306, base = 520, side = 272, top = 116;
    for (let y = base; y >= side; y -= 4) pts.push([Rr, y]);
    for (let i = 0; i <= 50; i++) { const u = i / 50; pts.push([Rr - (Rr - 180) * u, side - (side - top) * (1 - Math.pow(1 - u, 2.1))]); }
    for (let i = 0; i <= 50; i++) { const u = i / 50; pts.push([180 - (180 - L) * u, top + (side - top) * Math.pow(u, 2.1)]); }
    for (let y = side; y <= base; y += 4) pts.push([L, y]);
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, cum, len: cum[cum.length - 1], at(f) { const d = f * this.len; let i = this.cum.findIndex(c => c >= d); if (i <= 0) return pts[0]; const k = (d - this.cum[i - 1]) / (this.cum[i] - this.cum[i - 1]); return [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)]; } }; })();
  function wrapAr(text, maxW) { const words = text.split(' '), lines = []; let line = ''; for (const w of words) { const tt = line ? line + ' ' + w : w; if (ctx.measureText(tt).width > maxW && line) { lines.push(line); line = w; } else line = tt; } if (line) lines.push(line); return lines; }
  STY.moon = now => {
    const n = count(), t = target(), d = cur(), age = ease((now - fx.t) / 600), f = Math.min(1, n / t), f0 = Math.min(1, Math.max(0, n - 1) / t), pos = n ? lerp(f0, f, age) : 0;
    for (const [x, y, rr, k] of STARS) { ctx.globalAlpha = .2 + .3 * Math.sin(now / 900 + k * 1.7); ctx.fillStyle = '#e8e4d8'; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    // page dots, title and subtitle above the arch
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i === 5 ? 'rgba(236,227,204,.9)' : 'rgba(236,227,204,.28)'; ctx.beginPath(); ctx.arc(155 + i * 10, 14, i === 5 ? 2.6 : 2, 0, 7); ctx.fill(); }
    ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.font = '700 32px Amiri, serif'; ctx.fillStyle = '#efe6cf'; ctx.fillText('ذِكرُ الطُّمأنينة', 180, 56);
    ctx.font = '15px Amiri, serif'; ctx.fillStyle = 'rgba(236,227,204,.55)'; ctx.fillText(t === 1 ? 'تُقال مرة واحدة' : `تُقال ${AN(t)} ${t <= 10 ? 'مرات' : 'مرة'}`, 180, 82);
    ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(201,170,104,.8)'; ctx.beginPath(); ARCH.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,232,170,.95)'; ctx.lineWidth = 2.2; ctx.shadowColor = '#ffd98a'; ctx.shadowBlur = 9; ctx.beginPath(); const lim = pos * ARCH.len; let started = false; ARCH.pts.forEach(([x, y], i) => { if (ARCH.cum[i] <= lim) { started ? ctx.lineTo(x, y) : ctx.moveTo(x, y); started = true; } }); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(201,170,104,.8)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(34, 520); ctx.lineTo(326, 520); ctx.stroke();
    ctx.save(); ctx.fillStyle = '#e9cf8a'; ctx.shadowColor = '#e9cf8a'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(180, 176, 15, 0, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(188, 169, 13.5, 0, 7); ctx.fill(); ctx.restore();
    ctx.font = '34px "Amiri Quran", Amiri, serif'; ctx.fillStyle = '#efe6cf'; ctx.direction = 'rtl';
    const lines = wrapAr(d.ar, 210); lines.slice(0, 3).forEach((ln, i) => ctx.fillText(ln, 180, 262 + i * 50 - (lines.length - 1) * 14));
    ctx.direction = 'ltr'; ctx.font = '200 70px Fraunces, Georgia, serif'; ctx.fillStyle = 'rgba(236,227,204,.95)'; ctx.fillText(AN(n), 180, 420);
    ctx.font = '15px Amiri, serif'; ctx.fillStyle = 'rgba(236,227,204,.6)'; ctx.direction = 'rtl'; ctx.fillText('من ' + AN(t), 180, 446);
    const [bx, by] = ARCH.at(pos), g = ctx.createRadialGradient(bx - 4, by - 4, 1, bx, by, 11); g.addColorStop(0, '#ffffff'); g.addColorStop(.5, '#d8dbe0'); g.addColorStop(1, '#727782');
    ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.beginPath(); ctx.arc(bx, by, 22, 0, 7); ctx.fill(); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, 11, 0, 7); ctx.fill();
    ctx.font = '15px Amiri, serif'; ctx.fillStyle = 'rgba(236,227,204,.65)'; ctx.fillText('﴿أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴾', 180, 556); ctx.font = '12px Amiri, serif'; ctx.fillStyle = 'rgba(236,227,204,.4)'; ctx.fillText('سورة الرعد · ٢٨', 180, 578);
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
  rebuild(); ui(); sync(); requestAnimationFrame(() => { if (THEMED[st.style]) fit(); if (W3D[st.style]) world3d(); });
  window.TASBEEH = { refresh: stats, tap, go: (id, n) => {
    if (id && typeof id === 'object') { // a dhikr sent from the adhkar page
      flushLog(); custom = { id: 'custom', custom: true, ar: id.ar, n: Math.max(1, id.n || 100), back: id.back, onDone: id.onDone, from: /adhkar-?m/.test(id.back || '') ? 'المساء' : 'الصباح' };
      st.counts.custom = 0; st.mode = 'one'; st.i = -1; location.hash = '#tasbeeh'; saveLocal(); rebuild(); ui(); return; }
    location.hash = '#tasbeeh'; const i = DHIKR.findIndex(d => d.id === id); if (i < 0) return; st.mode = 'one'; if (n) st.targets[id] = n; pick(i); } };
})();
