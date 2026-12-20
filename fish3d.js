/* Young Fishoo in 3D: a glossy robot at his desk in a small study.
   States: idle (breathes, blinks, looks at your finger), think, talk (mouth moves while he speaks),
   happy (bounce + wave), listen (bigger eyes while you record). The window follows Cairo's time of day. */
import * as THREE from 'three';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';
import { RoundedBoxGeometry } from './vendor/three/RoundedBoxGeometry.js';

const PORTRAIT = location.search.includes('fishportrait');
let renderer, scene, camera, clock, F = {}, state = 'idle', stateT = 0, running = false, built = false, host;
const look = new THREE.Vector2(0, 0), lookT = new THREE.Vector2(0, 0);
let blinkAt = 2, waveT = -1, mouthLvl = 0;

function cairoHour() { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':'); return +p[0] + +p[1] / 60; }
const std = (c, r = .5, m = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...extra });
const glossy = (c, extra = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .28, metalness: 0, clearcoat: 1, clearcoatRoughness: .08, ...extra });
const glow = (c, i = 2.2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: .4 });
function mesh(g, m, x = 0, y = 0, z = 0, parent) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (parent || scene).add(o); return o; }
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/* ---------- textures ---------- */
const woodTex = (base, dark, planks) => canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const ph = h / planks;
  for (let i = 0; i < planks; i++) {
    g.fillStyle = `rgba(0,0,0,${.03 + Math.random() * .06})`; g.fillRect(0, i * ph, w, ph);
    for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(${dark},${.05 + Math.random() * .12})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = i * ph + Math.random() * ph; g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / 90 + k) * 3); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, i * ph, w, 2);
    if (planks > 2) { const off = Math.random() * w; g.fillRect(off, i * ph, 2, ph); }
  }
});
function skyTex(hr) {
  const day = hr > 6.5 && hr < 17, dusk = (hr >= 17 && hr < 18.5) || (hr > 5.3 && hr <= 6.5);
  const top = day ? '#5fb4f0' : dusk ? '#4a4a8f' : '#0b1433', bot = day ? '#cfe9fb' : dusk ? '#f2a25c' : '#22305e';
  return canvasTex(512, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (!day && !dusk) { for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .8})`; g.fillRect(Math.random() * w, Math.random() * h * .7, 2, 2); } g.fillStyle = '#f6f1d5'; g.beginPath(); g.arc(w * .72, h * .25, 34, 0, 7); g.fill(); g.fillStyle = top; g.beginPath(); g.arc(w * .69, h * .22, 30, 0, 7); g.fill(); }
    else { g.fillStyle = day ? '#fff7d6' : '#ffd08a'; g.shadowColor = '#fff3b0'; g.shadowBlur = 60; g.beginPath(); g.arc(w * .7, day ? h * .25 : h * .62, 36, 0, 7); g.fill(); g.shadowBlur = 0; }
    // Cairo skyline
    g.fillStyle = day ? 'rgba(160,140,110,.9)' : 'rgba(20,20,40,.95)';
    g.beginPath(); g.moveTo(0, h); let x = 0; while (x < w) { const bw = 20 + Math.random() * 50, bh = 60 + Math.random() * 120; g.lineTo(x, h - bh); g.lineTo(x + bw, h - bh); x += bw; } g.lineTo(w, h); g.fill();
    g.fillRect(w * .3, h - 230, 10, 120); g.beginPath(); g.arc(w * .3 + 5, h - 232, 9, 0, 7); g.fill(); // minaret
    g.beginPath(); g.ellipse(w * .45, h - 150, 46, 40, 0, Math.PI, 0); g.fill(); // dome
    // pyramid on the horizon
    g.fillStyle = day ? 'rgba(214,180,120,.85)' : 'rgba(40,40,70,.9)'; g.beginPath(); g.moveTo(w * .78, h - 150); g.lineTo(w * .95, h - 40); g.lineTo(w * .61, h - 40); g.fill();
    if (!day) { g.fillStyle = 'rgba(255,214,120,.9)'; for (let i = 0; i < 45; i++) g.fillRect(Math.random() * w, h - Math.random() * 120, 3, 4); }
  });
}
const basmala = () => canvasTex(1024, 300, (g, w, h) => {
  g.fillStyle = '#f7f0dd'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#b8913a'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 3; g.strokeRect(34, 34, w - 68, h - 68);
  g.fillStyle = '#1d3b2f'; g.font = '700 92px Amiri, "Amiri Quran", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('بسم الله الرحمن الرحيم', w / 2, h / 2 + 8);
});
const screenTex = () => canvasTex(512, 320, (g, w, h) => {
  g.fillStyle = '#10142c'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#7c5cff'; g.font = '700 30px Inter, sans-serif'; g.fillText('Young Fishoo', 24, 48);
  const cols = ['#f5a524', '#1f9d55', '#2f7ff0', '#e5484d', '#7c5cff'];
  for (let i = 0; i < 6; i++) { g.fillStyle = cols[i % 5]; g.globalAlpha = .9; g.fillRect(24, 80 + i * 36, 120 + Math.random() * 300, 14); }
  g.globalAlpha = 1;
});

/* ---------- the room ---------- */
function buildRoom() {
  const hr = cairoHour(), night = hr < 5.3 || hr > 18.5;
  scene.background = new THREE.Color(night ? '#1a1d2e' : '#e9e2d6');
  const floorT = woodTex('#9a6b43', '60,30,10', 8); floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(2, 2);
  mesh(new THREE.PlaneGeometry(8, 6), std('#ffffff', .6, 0, { map: floorT }), 0, 0, 0).rotation.x = -Math.PI / 2;
  const wallM = std(night ? '#cfc6b8' : '#efe7da', .95);
  mesh(new THREE.PlaneGeometry(8, 4), wallM, 0, 2, -1.45);
  const side = mesh(new THREE.PlaneGeometry(6, 4), wallM, -2.2, 2, 1.5); side.rotation.y = Math.PI / 2;
  mesh(new THREE.BoxGeometry(8, .12, .03), std('#d9cfbf', .8), 0, .06, -1.43); // skirting
  // rug
  const rug = mesh(new THREE.CircleGeometry(1.1, 64), std('#2f5a4a', .95, 0, { map: canvasTex(512, 512, (g, w) => { g.fillStyle = '#2f5a4a'; g.fillRect(0, 0, w, w); g.strokeStyle = '#c9a227'; for (let r = 60; r < 250; r += 40) { g.lineWidth = 6; g.beginPath(); g.arc(w / 2, w / 2, r, 0, 7); g.stroke(); } }) }), 0, .005, -.2); rug.rotation.x = -Math.PI / 2; rug.scale.set(1.5, 1, 1);
  // window with Cairo view
  const win = new THREE.Group(); win.position.set(.95, 1.75, -1.44); scene.add(win);
  const sky = mesh(new THREE.PlaneGeometry(1.1, .9), new THREE.MeshBasicMaterial({ map: skyTex(hr) }), 0, 0, 0, win); sky.castShadow = false;
  const frameM = std('#fbfaf7', .5);
  for (const [w, h, x, y] of [[1.22, .07, 0, .48], [1.22, .07, 0, -.48], [.07, 1.02, -.58, 0], [.07, 1.02, .58, 0], [.04, .9, 0, 0], [1.1, .04, 0, .1]]) mesh(new THREE.BoxGeometry(w, h, .06), frameM, x, y, .03, win);
  mesh(new THREE.BoxGeometry(1.32, .05, .16), frameM, 0, -.52, .07, win);
  // curtain
  const cur = std('#c7b49a', .95); for (const x of [-.72, .72]) { const c = mesh(new THREE.CylinderGeometry(.09, .12, 1.25, 12, 1, true), cur, x, -.05, .12, win); c.scale.z = .45; }
  // basmala frame
  const bf = new THREE.Group(); bf.position.set(-.66, 2.14, -1.43); scene.add(bf);
  mesh(new THREE.BoxGeometry(.95, .32, .03), std('#7a5a2a', .4, .3), 0, 0, 0, bf);
  F.basmala = mesh(new THREE.PlaneGeometry(.88, .26), std('#ffffff', .8, 0, { map: basmala() }), 0, 0, .017, bf);
  // clock showing Cairo time
  const ck = new THREE.Group(); ck.position.set(-1.5, 1.98, -1.42); scene.add(ck);
  mesh(new THREE.CylinderGeometry(.16, .16, .04, 48), std('#2b2f3a', .3, .6), 0, 0, 0, ck).rotation.x = Math.PI / 2;
  mesh(new THREE.CircleGeometry(.14, 48), std('#fbfaf6', .7), 0, 0, .022, ck);
  for (let i = 0; i < 12; i++) { const t = mesh(new THREE.BoxGeometry(.008, .025, .005), std('#222', .5), Math.sin(i / 12 * 6.283) * .115, Math.cos(i / 12 * 6.283) * .115, .025, ck); t.rotation.z = -i / 12 * 6.283; }
  F.hourH = new THREE.Group(); F.minH = new THREE.Group(); ck.add(F.hourH, F.minH); F.hourH.position.z = F.minH.position.z = .028;
  mesh(new THREE.BoxGeometry(.012, .07, .004), std('#111'), 0, .035, 0, F.hourH); mesh(new THREE.BoxGeometry(.008, .1, .004), std('#111'), 0, .05, .002, F.minH);
  // shelf with books and a mushaf
  const sh = new THREE.Group(); sh.position.set(-1.25, 1.45, -1.32); scene.add(sh);
  mesh(new THREE.BoxGeometry(.9, .03, .22), std('#7a5a3a', .6), 0, 0, 0, sh);
  const bookC = ['#2f5a4a', '#8a2e2e', '#2f4a7a', '#c9a227', '#5a3a6a', '#d9cfbf', '#245a5a'];
  let bx = -.4; for (let i = 0; i < 9; i++) { const bw = .035 + Math.random() * .03, bh = .17 + Math.random() * .08; const b = mesh(new THREE.BoxGeometry(bw, bh, .16), std(bookC[i % 7], .7), bx + bw / 2, bh / 2 + .015, 0, sh); if (i === 8) b.rotation.z = .25; bx += bw + .004; }
  const mus = new THREE.Group(); mus.position.set(.27, .1, 0); sh.add(mus); // mushaf on a stand
  mesh(new THREE.BoxGeometry(.2, .14, .03), std('#0f3a2b', .45, 0, { emissive: '#000' }), 0, .02, 0, mus).rotation.x = -.35;
  mesh(new THREE.BoxGeometry(.12, .07, .032), std('#c9a227', .3, .8), 0, .025, .003, mus).rotation.x = -.35;
  // plant
  const pl = new THREE.Group(); pl.position.set(1.55, 0, -1.05); scene.add(pl);
  mesh(new THREE.CylinderGeometry(.2, .15, .42, 32), std('#d07a4a', .7), 0, .21, 0, pl);
  const leafM = std('#2f8f4e', .6, 0, { side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) { const l = mesh(new THREE.SphereGeometry(.13, 12, 8), leafM, 0, .55 + Math.random() * .5, 0, pl); l.scale.set(.35, 1.2, .12); const a = i / 14 * 6.283; l.position.x = Math.cos(a) * .12; l.position.z = Math.sin(a) * .12; l.rotation.z = Math.cos(a) * .6; l.rotation.x = Math.sin(a) * .6; }
  // chair back behind Fishoo
  mesh(new RoundedBoxGeometry(.62, .7, .08, 4, .04), std('#2b2f3a', .55), 0, 1.0, -.78).rotation.x = -.08;
  // desk
  const deskT = woodTex('#8a5a32', '50,25,8', 3);
  mesh(new RoundedBoxGeometry(1.7, .05, .78, 4, .012), std('#ffffff', .45, 0, { map: deskT }), 0, .75, -.15);
  const legM = std('#2b2f3a', .35, .7);
  for (const x of [-.8, .8]) for (const z of [-.48, .18]) mesh(new THREE.BoxGeometry(.04, .73, .04), legM, x, .365, z);
  mesh(new THREE.BoxGeometry(1.56, .12, .02), std('#6e4826', .6), 0, .66, -.53); // modesty panel
  // laptop
  const lp = new THREE.Group(); lp.position.set(.48, .775, -.12); lp.rotation.y = -.55; scene.add(lp);
  const alu = std('#c9ccd3', .28, .85);
  mesh(new RoundedBoxGeometry(.36, .016, .25, 3, .006), alu, 0, .008, 0, lp);
  const lid = new THREE.Group(); lid.position.set(0, .016, -.125); lid.rotation.x = .28; lp.add(lid);
  mesh(new RoundedBoxGeometry(.36, .24, .012, 3, .005), alu, 0, .12, 0, lid);
  F.screen = mesh(new THREE.PlaneGeometry(.33, .21), new THREE.MeshBasicMaterial({ map: screenTex() }), 0, .12, -.007, lid); F.screen.rotation.y = Math.PI;
  mesh(new THREE.CircleGeometry(.025, 32), glow('#7c5cff', 1.2), 0, .13, .0065, lid);
  // mug with steam
  const mg = new THREE.Group(); mg.position.set(-.42, .775, .02); scene.add(mg);
  mesh(new THREE.CylinderGeometry(.045, .04, .1, 32), glossy('#f5a524'), 0, .05, 0, mg);
  mesh(new THREE.CylinderGeometry(.04, .04, .005, 32), std('#3b2314', .2), 0, .095, 0, mg);
  mesh(new THREE.TorusGeometry(.028, .009, 12, 24), glossy('#f5a524'), .05, .05, 0, mg).rotation.y = 0;
  F.steam = []; const stM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .25, depthWrite: false });
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.018, 10, 8), stM.clone()); s.position.set(0, .12, 0); s.userData.p = i / 6; mg.add(s); F.steam.push(s); }
  // notebook + pen
  const nb = mesh(new RoundedBoxGeometry(.22, .012, .3, 2, .004), std('#2f4a7a', .7), -.12, .78, .06); nb.rotation.y = .25;
  mesh(new THREE.BoxGeometry(.2, .004, .28), std('#fbf8ef', .9), -.12, .787, .06).rotation.y = .25;
  const pen = mesh(new THREE.CylinderGeometry(.005, .005, .15, 12), glossy('#1a1a1a'), -.03, .795, .07); pen.rotation.z = Math.PI / 2; pen.rotation.y = .9;
  // desk lamp
  const lm = new THREE.Group(); lm.position.set(-.7, .775, -.35); scene.add(lm);
  const lampM = glossy('#2b2f3a', { metalness: .4 });
  mesh(new THREE.CylinderGeometry(.08, .09, .025, 32), lampM, 0, .012, 0, lm);
  const a1 = mesh(new THREE.CylinderGeometry(.01, .01, .38, 12), lampM, .05, .19, 0, lm); a1.rotation.z = -.28;
  const a2 = mesh(new THREE.CylinderGeometry(.01, .01, .28, 12), lampM, .19, .4, 0, lm); a2.rotation.z = -1.25;
  const shade = mesh(new THREE.ConeGeometry(.08, .12, 32, 1, true), std('#2b2f3a', .4, .5, { side: THREE.DoubleSide }), .32, .38, 0, lm); shade.rotation.z = .55;
  F.bulb = mesh(new THREE.SphereGeometry(.025, 16, 12), glow('#ffe3a3', 3), .31, .35, 0, lm);
  const spot = new THREE.SpotLight('#ffd9a0', night ? 9 : 4, 2.5, .75, .6, 1.6); spot.position.set(-.38, 1.12, -.35); spot.target.position.set(-.2, .75, -.1); spot.castShadow = true; spot.shadow.mapSize.set(512, 512); scene.add(spot, spot.target);
  // lights
  scene.add(new THREE.HemisphereLight(night ? '#8090c0' : '#fff6e8', night ? '#1a1410' : '#8a6a50', night ? .45 : .9));
  const sun = new THREE.DirectionalLight(night ? '#9fb3ff' : hr > 15.5 ? '#ffc890' : '#fff3df', night ? .55 : 2.2);
  sun.position.set(1.6, 2.8, 1.8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -2; sun.shadow.camera.right = 2; sun.shadow.camera.top = 2.5; sun.shadow.camera.bottom = -1; sun.shadow.bias = -.0004; sun.shadow.radius = 4; scene.add(sun);
  const fill = new THREE.PointLight('#9fb6ff', night ? 1.2 : .6, 4); fill.position.set(-1.2, 1.8, 1.2); scene.add(fill);
}

/* ---------- Young Fishoo ---------- */
function buildFishoo() {
  const W = glossy('#f4f6fb'), accent = glossy('#7c5cff', { roughness: .2 }), dark = std('#1f2433', .4, .6);
  const root = new THREE.Group(); root.position.set(0, 0, -.52); scene.add(root); F.root = root;
  const body = new THREE.Group(); root.add(body); F.body = body;
  const torso = mesh(new THREE.CapsuleGeometry(.2, .2, 8, 32), W, 0, 1.0, 0, body); torso.scale.set(1.12, 1, .82);
  // chest panel with a pulsing ring
  const chest = mesh(new RoundedBoxGeometry(.15, .1, .02, 4, .01), std('#101425', .15, .3), 0, 1.04, .165, body);
  F.heart = mesh(new THREE.TorusGeometry(.026, .006, 12, 40), glow('#8e74ff', 2.5), 0, 1.04, .177, body);
  mesh(new THREE.CircleGeometry(.012, 24), glow('#36e2ff', 1.8), 0, 1.04, .177, body);
  // collar / neck
  mesh(new THREE.TorusGeometry(.12, .025, 12, 40), accent, 0, 1.21, 0, body).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(.06, .07, .08, 24), dark, 0, 1.25, 0, body);
  // head
  const head = new THREE.Group(); head.position.set(0, 1.45, 0); body.add(head); F.head = head;
  const shell = mesh(new THREE.SphereGeometry(.2, 64, 48), W, 0, 0, 0, head); shell.scale.set(1.25, 1.02, 1.05);
  const visor = mesh(new THREE.SphereGeometry(.2, 64, 48, Math.PI / 2 - 1.08, 2.16, Math.PI / 2 - .72, 1.42),
    new THREE.MeshPhysicalMaterial({ color: '#070a18', roughness: .06, metalness: .2, clearcoat: 1, clearcoatRoughness: .03 }), 0, -.008, .014, head);
  visor.scale.set(1.2, .9, 1.06); visor.castShadow = false;
  const eyeM = glow('#5ef0ff', 3.2);
  F.eyes = [-.075, .075].map(x => { const e = mesh(new THREE.CapsuleGeometry(.024, .03, 6, 20), eyeM, x, .025, .214, head); e.scale.z = .35; e.castShadow = false; return e; });
  F.shine = [-.062, .088].map(x => { const s = mesh(new THREE.CircleGeometry(.007, 16), new THREE.MeshBasicMaterial({ color: '#ffffff' }), x, .045, .225, head); return s; });
  F.cheeks = [-.135, .135].map(x => { const c = mesh(new THREE.CircleGeometry(.02, 24), new THREE.MeshBasicMaterial({ color: '#ff7aa8', transparent: true, opacity: .45, depthWrite: false }), x, -.035, .197, head); c.rotation.y = x > 0 ? .55 : -.55; return c; });
  F.smile = mesh(new THREE.TorusGeometry(.04, .007, 8, 32, Math.PI), glow('#5ef0ff', 2.6), 0, -.035, .214, head); F.smile.rotation.z = Math.PI; F.smile.castShadow = false;
  F.bars = []; for (let i = 0; i < 5; i++) { const b = mesh(new THREE.BoxGeometry(.011, .03, .004), glow('#5ef0ff', 2.6), (i - 2) * .02, -.05, .212, head); b.visible = false; b.castShadow = false; F.bars.push(b); }
  // ears
  for (const s of [-1, 1]) { const ear = mesh(new THREE.CylinderGeometry(.055, .055, .05, 32), W, s * .255, 0, 0, head); ear.rotation.z = Math.PI / 2; const ring = mesh(new THREE.TorusGeometry(.04, .008, 10, 32), glow('#8e74ff', 2), s * .282, 0, 0, head); ring.rotation.y = Math.PI / 2; (F.earRings ||= []).push(ring); }
  // antenna
  mesh(new THREE.CylinderGeometry(.006, .008, .11, 12), dark, 0, .24, 0, head);
  F.tip = mesh(new THREE.SphereGeometry(.022, 20, 16), glow('#8e74ff', 3), 0, .305, 0, head);
  // arms (shoulder pivot) resting on the desk
  F.arms = [-1, 1].map(s => {
    const sh = new THREE.Group(); sh.position.set(s * .25, 1.13, 0); body.add(sh);
    mesh(new THREE.SphereGeometry(.055, 24, 16), accent, 0, 0, 0, sh);
    const up = new THREE.Group(); sh.add(up); up.rotation.set(-.55, 0, s * .32);
    mesh(new THREE.CapsuleGeometry(.04, .17, 6, 16), W, 0, -.12, 0, up);
    const el = new THREE.Group(); el.position.y = -.24; up.add(el); el.rotation.x = -1.05;
    mesh(new THREE.SphereGeometry(.042, 16, 12), dark, 0, 0, 0, el);
    mesh(new THREE.CapsuleGeometry(.036, .14, 6, 16), W, 0, -.1, 0, el);
    const hand = mesh(new THREE.SphereGeometry(.05, 24, 16), glossy('#e9ecf4'), 0, -.2, 0, el); hand.scale.set(1, .85, 1.1);
    return { sh, up, el, s };
  });
  // thinking dots
  F.dots = [0, 1, 2].map(i => { const d = mesh(new THREE.SphereGeometry(.018, 16, 12), glow('#8e74ff', 2.4), 0, 0, 0, head); d.visible = false; return d; });
}

/* ---------- animation ---------- */
function setState(s) { state = s; stateT = 0; if (s === 'happy') waveT = 0; }
function frame() {
  if (!running) return;
  requestAnimationFrame(frame);
  const dt = Math.min(.05, clock.getDelta()), t = clock.elapsedTime; stateT += dt;
  if (state === 'happy' && stateT > 2.6) state = 'idle';
  look.lerp(lookT, .06);
  // breathing + body sway
  F.body.position.y = Math.sin(t * 1.6) * .006 + (state === 'happy' ? Math.abs(Math.sin(stateT * 7)) * .03 * Math.max(0, 1 - stateT / 1.4) : 0);
  F.body.rotation.y = look.x * .12;
  const h = F.head;
  let tx = -look.y * .28, ty = look.x * .45, tz = 0;
  if (state === 'think') { tx = -.18 + Math.sin(t * 1.3) * .04; ty = .25 + Math.sin(t * .9) * .08; tz = .16; }
  if (state === 'listen') { tx = .05; tz = -.08; }
  if (state === 'talk') { tx += Math.sin(t * 3.1) * .04; tz = Math.sin(t * 2.3) * .05; }
  h.rotation.x += (tx - h.rotation.x) * .1; h.rotation.y += (ty - h.rotation.y) * .1; h.rotation.z += (tz - h.rotation.z) * .1;
  // eyes: blink, look, mood
  blinkAt -= dt; let open = 1;
  if (blinkAt < 0) { const k = -blinkAt / .14; open = k < .5 ? 1 - k * 2 : (k - .5) * 2; if (k >= 1) blinkAt = 2.5 + Math.random() * 3.5; }
  const big = state === 'listen' ? 1.25 : state === 'happy' ? .55 : 1;
  F.eyes.forEach((e, i) => { e.scale.y = Math.max(.08, open) * big; e.position.x = (i ? .075 : -.075) + look.x * .02; e.position.y = .025 + look.y * .015 + (state === 'think' ? .018 : 0); });
  F.shine.forEach((s, i) => { s.visible = open > .5 && state !== 'happy'; s.position.x = (i ? .088 : -.062) + look.x * .02; });
  // mouth
  const talking = state === 'talk';
  F.smile.visible = !talking; F.bars.forEach((b, i) => { b.visible = talking; mouthLvl += ((talking ? .4 + Math.random() * .9 : 0) - mouthLvl) * .3; b.scale.y = talking ? .4 + Math.abs(Math.sin(t * 14 + i * 1.7)) * (.6 + Math.random() * 1.2) : 1; });
  F.smile.scale.set(state === 'happy' ? 1.25 : 1, state === 'happy' ? 1.3 : 1, 1);
  F.cheeks.forEach(c => c.material.opacity = state === 'happy' ? .75 : .4);
  // antenna, ears, chest
  const busy = state === 'think' ? 4 : 1.2;
  F.tip.material.emissiveIntensity = 2 + Math.sin(t * busy * 2) * 1.2;
  F.earRings.forEach(r => r.material.emissiveIntensity = 1.4 + Math.sin(t * busy * 2 + 1) * .8);
  F.heart.material.emissiveIntensity = 2 + Math.sin(t * 2.4) * 1; F.heart.rotation.z = t * (state === 'think' ? 3 : .6);
  F.dots.forEach((d, i) => { d.visible = state === 'think'; const a = t * 3 + i * 2.1; d.position.set(.24 + Math.cos(a) * .05, .26 + i * .06 + Math.sin(a) * .02, .05); d.scale.setScalar(.7 + Math.sin(t * 5 + i) * .3); });
  // arms: rest on desk; right arm waves when happy
  F.arms.forEach(({ sh, up, el, s }) => {
    let ux = -.55 + Math.sin(t * 1.6 + s) * .015, uz = s * .32, ex = -1.05;
    if (state === 'think' && s > 0) { ux = -1.55; uz = .45; ex = -1.9; } // hand on chin
    if (waveT >= 0 && s > 0) { const w = waveT; ux = -.2; uz = 2.5; ex = -.5 + Math.sin(w * 12) * .55; }
    up.rotation.x += (ux - up.rotation.x) * .12; up.rotation.z += (uz - up.rotation.z) * .12; el.rotation.x += (ex - el.rotation.x) * .15;
  });
  if (waveT >= 0) { waveT += dt; if (waveT > 2.2) waveT = -1; }
  // steam, clock, camera parallax
  if (F.steam) F.steam.forEach(s => { s.userData.p = (s.userData.p + dt * .25) % 1; const p = s.userData.p; s.position.set(Math.sin(p * 9 + t) * .012, .12 + p * .22, 0); s.scale.setScalar(.6 + p * 1.6); s.material.opacity = .22 * (1 - p); });
  const hr = cairoHour(); if (F.hourH) { F.hourH.rotation.z = -(hr % 12) / 12 * 6.283; F.minH.rotation.z = -(hr % 1) * 6.283; }
  if (!PORTRAIT) { camera.position.x = look.x * .12; camera.position.y = 1.4 + look.y * .06; camera.lookAt(0, 1.2, -.45); }
  renderer.render(scene, camera);
}

/* ---------- setup ---------- */
function init() {
  host = document.getElementById('fish3d'); if (!host || built) return;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: PORTRAIT, powerPreference: 'high-performance', preserveDrawingBuffer: PORTRAIT }); } catch (e) { return; }
  built = true;
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement); host.classList.add('on');
  scene = new THREE.Scene(); clock = new THREE.Clock();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(renderer), .04).texture; scene.environmentIntensity = .55;
  camera = new THREE.PerspectiveCamera(PORTRAIT ? 22 : 37, 1, .05, 30);
  if (PORTRAIT) { camera.position.set(.25, 1.5, 1.75); camera.lookAt(0, 1.43, -.52); } else camera.position.set(0, 1.4, 2.25);
  if (PORTRAIT) { scene.add(new THREE.HemisphereLight('#ffffff', '#b9b0e8', 1.3)); const k = new THREE.DirectionalLight('#fff4e6', 2.4); k.position.set(1, 2.5, 2.5); scene.add(k); const r = new THREE.DirectionalLight('#a58cff', 1.6); r.position.set(-2, 1.5, -1); scene.add(r); }
  else buildRoom();
  buildFishoo();
  const fit = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  new ResizeObserver(fit).observe(host); fit();
  host.addEventListener('pointermove', e => { const r = host.getBoundingClientRect(); lookT.set(((e.clientX - r.left) / r.width - .5) * 2, -((e.clientY - r.top) / r.height - .5) * 2); });
  host.addEventListener('pointerleave', () => lookT.set(0, 0));
  host.addEventListener('click', () => { setState('happy'); const s = document.getElementById('fish-state'); if (s) s.textContent = 'Hi Ibrahim! 👋'; setTimeout(() => { if (s && state !== 'think') s.textContent = 'At his desk'; }, 2600); });
  document.fonts && document.fonts.ready.then(() => { if (F.basmala) { F.basmala.material.map = basmala(); F.basmala.material.needsUpdate = true; } });
  setState('happy');
}
function visible() { return PORTRAIT || (location.hash === '#office' && !document.hidden); }
function sync() { if (visible()) { init(); if (built && !running) { running = true; clock.getDelta(); frame(); } } else running = false; }
addEventListener('hashchange', sync); document.addEventListener('visibilitychange', sync);
addEventListener('fishoo', e => { const s = e.detail; if (s === 'idle' && state === 'happy') return; setState(s); });
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', sync); else sync();
window.FISH3D = { set: setState, get state() { return state; } };
