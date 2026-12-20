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
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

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

/* ---------- his notebook page and paper stack ---------- */
function clearPage() {
  const g = F.pctx; g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, 512, 700);
  g.strokeStyle = 'rgba(80,120,200,.35)'; g.lineWidth = 2; for (let y = 80; y < 690; y += 42) { g.beginPath(); g.moveTo(24, y); g.lineTo(488, y); g.stroke(); }
  g.strokeStyle = 'rgba(220,80,80,.45)'; g.beginPath(); g.moveTo(62, 0); g.lineTo(62, 700); g.stroke();
  g.fillStyle = '#1d3b6e'; g.font = '600 30px Inter, sans-serif'; g.fillText('Plan · ' + new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), 74, 60);
  F.pen = { x: 74, line: 0 }; F.ptex.needsUpdate = true;
}
function scribble() {
  const g = F.pctx, y = 116 + F.pen.line * 42; if (y > 680) return true;
  const w = 14 + Math.random() * 30; g.strokeStyle = '#22325a'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath();
  for (let x = 0; x <= w; x += 3) { const yy = y - 6 + Math.sin((F.pen.x + x) * .45) * 5 + (Math.random() - .5) * 3; x ? g.lineTo(F.pen.x + x, yy) : g.moveTo(F.pen.x + x, yy); }
  g.stroke(); F.pen.x += w + (Math.random() < .25 ? 14 : 4);
  if (F.pen.x > 470 || Math.random() < .03) { F.pen.line++; F.pen.x = 74 + (Math.random() < .3 ? 24 : 0); }
  F.ptex.needsUpdate = true; return false;
}
function addSheet() {
  if (F.sheets >= 12) return;
  const sh = mesh(new THREE.BoxGeometry(.2, .0025, .27), std('#fbf8ef', .9), 0, F.sheets * .0028 + .0013, 0, F.stack); sh.rotation.y = (Math.random() - .5) * .25; F.sheets++;
}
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
  F.chair = mesh(new RoundedBoxGeometry(.62, .7, .08, 4, .04), std('#2b2f3a', .55), 0, 1.0, -.78); F.chair.rotation.x = -.08;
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
  const mg = new THREE.Group(); mg.position.set(-.42, .775, .02); scene.add(mg); F.mug = mg;
  mesh(new THREE.CylinderGeometry(.045, .04, .1, 32), glossy('#f5a524'), 0, .05, 0, mg);
  mesh(new THREE.CylinderGeometry(.04, .04, .005, 32), std('#3b2314', .2), 0, .095, 0, mg);
  mesh(new THREE.TorusGeometry(.028, .009, 12, 24), glossy('#f5a524'), .05, .05, 0, mg).rotation.y = 0;
  F.steam = []; const stM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .25, depthWrite: false });
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.018, 10, 8), stM.clone()); s.position.set(0, .12, 0); s.userData.p = i / 6; mg.add(s); F.steam.push(s); }
  // notebook + pen
  const nbg = new THREE.Group(); nbg.position.set(-.13, .776, -.2); nbg.rotation.y = .15; scene.add(nbg);
  mesh(new RoundedBoxGeometry(.22, .012, .3, 2, .004), std('#2f4a7a', .7), 0, .004, 0, nbg);
  const pc = document.createElement('canvas'); pc.width = 512; pc.height = 700; F.pctx = pc.getContext('2d'); F.ptex = new THREE.CanvasTexture(pc); F.ptex.colorSpace = THREE.SRGBColorSpace;
  F.page = mesh(new THREE.PlaneGeometry(.2, .28), new THREE.MeshStandardMaterial({ map: F.ptex, roughness: .9 }), 0, .0112, 0, nbg); F.page.rotation.x = -Math.PI / 2; F.page.castShadow = false;
  F.pen = { x: 40, line: 0 }; clearPage();
  F.deskPen = mesh(new THREE.CylinderGeometry(.005, .005, .15, 12), glossy('#1a1a1a'), .02, .785, -.12); F.deskPen.rotation.z = Math.PI / 2; F.deskPen.rotation.y = .9;
  F.stack = new THREE.Group(); F.stack.position.set(.2, .776, .1); scene.add(F.stack); F.sheets = 0;
  for (let i = 0; i < 3; i++) addSheet();
  // coffee corner: a small cabinet with a coffee machine
  const cc = new THREE.Group(); cc.position.set(-.9, 0, -1.2); scene.add(cc);
  mesh(new RoundedBoxGeometry(.56, .8, .42, 3, .015), std('#8a5a32', .5, 0, { map: woodTex('#8a5a32', '50,25,8', 2) }), 0, .4, 0, cc);
  mesh(new THREE.BoxGeometry(.5, .01, .01), std('#5a3a1e', .6), 0, .55, .212, cc);
  mesh(new RoundedBoxGeometry(.22, .3, .22, 3, .02), glossy('#1f2229', { metalness: .3 }), .06, .95, -.03, cc);
  mesh(new THREE.BoxGeometry(.12, .03, .1), std('#9aa0a8', .3, .9), .06, .86, .06, cc);
  mesh(new THREE.CylinderGeometry(.012, .012, .04, 12), std('#9aa0a8', .3, .9), .06, 1.0, .07, cc);
  F.cmLight = mesh(new THREE.SphereGeometry(.012, 12, 8), glow('#3dff8f', .2), .14, 1.04, .085, cc);
  mesh(new RoundedBoxGeometry(.1, .1, .06, 2, .01), glossy('#c9ccd3', { metalness: .6 }), -.13, .86, 0, cc); // sugar tin
  F.cmSteam = []; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.016, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false })); m.position.set(.06, .9, .08); m.userData.p = i / 5; cc.add(m); F.cmSteam.push(m); }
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
  sun.position.set(1.6, 2.8, 1.8); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.camera.left = -2; sun.shadow.camera.right = 2; sun.shadow.camera.top = 2.5; sun.shadow.camera.bottom = -1; sun.shadow.bias = -.0004; sun.shadow.radius = 4; scene.add(sun);
  const fill = new THREE.PointLight('#9fb6ff', night ? 1.2 : .6, 4); fill.position.set(-1.2, 1.8, 1.2); scene.add(fill);
}

/* ---------- Young Fishoo: a toy-brick style sheikh ---------- */
function trapezoid(wTop, wBot, h, d) { const g = new THREE.BoxGeometry(wBot, h, d, 1, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * wTop / wBot); g.computeVertexNormals(); return g; }
function buildFishoo() {
  const plastic = (c, extra = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .32, metalness: 0, clearcoat: .7, clearcoatRoughness: .18, ...extra });
  const SKIN = plastic('#f6c419'), ROBE = plastic('#262a33'), WHITE = plastic('#f6f3ec'), RED = plastic('#b3262b'), BEARD = plastic('#2a2522'), INK = new THREE.MeshBasicMaterial({ color: '#141414' }), GOLD = plastic('#d4a531', { metalness: .6, roughness: .25 });
  const root = new THREE.Group(); root.position.set(0, 0, -.5); scene.add(root); F.root = root;
  const body = new THREE.Group(); root.add(body); F.body = body;
  // torso: the classic trapezoid in a charcoal business suit, white shirt, burgundy tie and a name tag
  mesh(trapezoid(.27, .36, .32, .17), ROBE, 0, 1.02, 0, body);
  const shirt = mesh(trapezoid(.075, .02, .16, .004), WHITE, 0, 1.105, .0865, body); shirt.castShadow = false;
  const TIE = plastic('#8f1d2c');
  const knot = mesh(new THREE.BoxGeometry(.026, .02, .008), TIE, 0, 1.165, .089, body); knot.castShadow = false;
  const tie = mesh(trapezoid(.022, .04, .15, .006), TIE, 0, 1.08, .0895, body); tie.rotation.z = Math.PI; tie.castShadow = false;
  for (const sx of [-1, 1]) { // lapels
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(sx * .05, 0); sh.lineTo(sx * .02, -.16); sh.lineTo(0, -.15); sh.closePath();
    const lp = mesh(new THREE.ShapeGeometry(sh), plastic('#1c1f26'), sx * .028, 1.18, .0875, body); lp.castShadow = false;
  }
  for (let i = 0; i < 2; i++) mesh(new THREE.CylinderGeometry(.0065, .0065, .004, 16), plastic('#111'), 0, .955 - i * .04, .0875, body).rotation.x = Math.PI / 2;
  // name tag "Young Fishoo": high-resolution, unlit so it always reads clearly, redrawn once the fonts have loaded
  const tc = document.createElement('canvas'); tc.width = 1024; tc.height = 384;
  const drawTag = () => { const g = tc.getContext('2d'), w = tc.width, h = tc.height; g.clearRect(0, 0, w, h);
    g.fillStyle = '#c9a227'; g.beginPath(); g.roundRect(0, 0, w, h, 44); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(10, 10, w - 20, h - 20, 36); g.fill();
    g.fillStyle = '#6d4cff'; g.beginPath(); g.roundRect(10, 10, w - 20, 104, [36, 36, 0, 0]); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.font = '700 62px Inter, "Helvetica Neue", Arial, sans-serif'; g.fillText('HELLO, I AM', w / 2, 64);
    g.fillStyle = '#14141a'; g.font = '800 132px Inter, "Helvetica Neue", Arial, sans-serif'; g.fillText('Young Fishoo', w / 2, 196, w - 70);
    g.fillStyle = '#6d4cff'; g.font = '700 70px Amiri, "Geeza Pro", serif'; g.fillText('يانج فيشو', w / 2, 312);
    tagTex.needsUpdate = true; };
  const tagTex = new THREE.CanvasTexture(tc); tagTex.colorSpace = THREE.SRGBColorSpace; tagTex.anisotropy = 16; tagTex.generateMipmaps = true; tagTex.minFilter = THREE.LinearMipmapLinearFilter;
  drawTag(); try { document.fonts && document.fonts.ready.then(drawTag); document.fonts && document.fonts.load('800 132px Inter').then(drawTag); document.fonts && document.fonts.load('700 70px Amiri').then(drawTag); } catch (e) { }
  F.tag = mesh(new THREE.PlaneGeometry(.132, .0495), new THREE.MeshBasicMaterial({ map: tagTex, toneMapped: false, transparent: true }), .08, 1.086, .0915, body); F.tag.castShadow = false; F.tag.receiveShadow = false;
  F.tag.rotation.z = -.03;
  mesh(new THREE.BoxGeometry(.38, .06, .18), ROBE, 0, .84, 0, body); // hips (behind the desk)
  F.legs = [-1, 1].map(sx => { const g = new THREE.Group(); g.position.set(sx * .092, .81, 0); body.add(g); mesh(new THREE.BoxGeometry(.175, .56, .17), ROBE, 0, -.28, 0, g); mesh(new RoundedBoxGeometry(.18, .06, .24, 2, .02), plastic('#111318'), 0, -.57, .03, g); g.visible = false; return g; });
  F.heart = mesh(new THREE.BoxGeometry(.03, .004, .004), glow('#ffd36b', .5), 0, 1.07, .093, body); // gold tie clip
  // neck + head
  mesh(new THREE.CylinderGeometry(.045, .045, .03, 24), SKIN, 0, 1.195, 0, body);
  const head = new THREE.Group(); head.position.set(0, 1.31, 0); body.add(head); F.head = head;
  mesh(new THREE.CylinderGeometry(.12, .12, .19, 128), SKIN, 0, 0, 0, head);
  mesh(new THREE.SphereGeometry(.12, 128, 24, 0, Math.PI * 2, 0, Math.PI / 2), SKIN, 0, .095, 0, head).scale.y = .18;
  mesh(new THREE.SphereGeometry(.12, 128, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), SKIN, 0, -.095, 0, head).scale.y = .18;
  // printed face (redrawn when he blinks, talks or changes mood) – crisp like a real printed toy face
  const fc = document.createElement('canvas'); fc.width = 2048; fc.height = 1024; F.fctx = fc.getContext('2d');
  F.ftex = new THREE.CanvasTexture(fc); F.ftex.colorSpace = THREE.SRGBColorSpace; F.ftex.anisotropy = 16;
  const face = mesh(new THREE.CylinderGeometry(.1208, .1208, .17, 128, 1, true, -Math.PI * .45, Math.PI * .9), new THREE.MeshPhysicalMaterial({ map: F.ftex, transparent: true, roughness: .32, clearcoat: .7, clearcoatRoughness: .18 }), 0, 0, 0, head);
  face.castShadow = false; F.faceKey = '';
  F.eyes = []; F.shine = []; F.brows = null; F.cheeks = [];
  F.smile = new THREE.Object3D(); F.bars = [new THREE.Object3D()];
  // moustache (two curved strands) and a sculpted beard that wraps the jaw
  // (moustache is part of the printed face)
  const beard = mesh(new THREE.SphereGeometry(.128, 96, 48, Math.PI / 2 - 1.95, 3.9, Math.PI * .56, Math.PI * .4), BEARD, 0, -.018, .004, head);
  beard.scale.set(1.02, 1.22, 1.03); beard.material = BEARD.clone(); beard.material.side = THREE.DoubleSide;
  const tuft = mesh(new THREE.SphereGeometry(.055, 48, 24), BEARD, 0, -.122, .072, head); tuft.scale.set(1.05, .75, .6);
  // neat slicked-back toy hair
  const HAIR = plastic('#1b1714');
  const top = mesh(new THREE.SphereGeometry(.127, 96, 32, 0, Math.PI * 2, 0, Math.PI / 2), HAIR, 0, .088, -.004, head); top.scale.set(1.02, .62, 1.04);
  const back = mesh(new THREE.CylinderGeometry(.128, .128, .11, 96, 1, true, Math.PI * .6, Math.PI * .8), HAIR, 0, .04, 0, head); back.material = HAIR.clone(); back.material.side = THREE.DoubleSide;
  const quiff = mesh(new THREE.CapsuleGeometry(.03, .14, 8, 24), HAIR, -.005, .118, .07, head); quiff.rotation.z = Math.PI / 2 - .12; quiff.scale.set(1, 1, .8);
  for (const sx of [-1, 1]) { const sb = mesh(new THREE.BoxGeometry(.012, .05, .03), HAIR, sx * .121, .05, .03, head); }
  F.tip = new THREE.Object3D();
  F.earRings = [];
  // arms with C-shaped hands resting on the desk
  F.arms = [-1, 1].map(s => {
    const sh = new THREE.Group(); sh.position.set(s * .165, 1.135, 0); body.add(sh);
    mesh(new THREE.SphereGeometry(.05, 24, 16), ROBE, 0, 0, 0, sh);
    const up = new THREE.Group(); sh.add(up); up.rotation.set(-.55, 0, s * .2);
    mesh(new THREE.CylinderGeometry(.045, .05, .2, 24), ROBE, 0, -.1, 0, up);
    const el = new THREE.Group(); el.position.y = -.2; up.add(el); el.rotation.x = -1.05;
    mesh(new THREE.SphereGeometry(.05, 20, 14), ROBE, 0, 0, 0, el);
    mesh(new THREE.CylinderGeometry(.05, .052, .12, 24), ROBE, 0, -.06, 0, el);
    mesh(new THREE.CylinderGeometry(.053, .053, .025, 24), WHITE, 0, -.125, 0, el); // white cuff
    mesh(new THREE.CylinderGeometry(.018, .018, .04, 16), SKIN, 0, -.15, 0, el);
    const hand = mesh(new THREE.TorusGeometry(.032, .017, 14, 32, Math.PI * 1.55), SKIN, 0, -.195, 0, el); hand.rotation.set(0, Math.PI / 2, Math.PI * 1.22);
    let extra = null;
    if (s < 0) { extra = mesh(new THREE.CylinderGeometry(.006, .004, .13, 12), plastic('#1a1a1a'), 0, -.24, .02, el); extra.rotation.x = .55; extra.visible = false; F.hpen = extra; }
    else { const m = new THREE.Group(); m.position.set(0, -.2, .045); el.add(m); mesh(new THREE.CylinderGeometry(.04, .036, .09, 24), plastic('#f5a524'), 0, 0, 0, m); mesh(new THREE.CylinderGeometry(.035, .035, .004, 24), plastic('#3b2314'), 0, .044, 0, m); m.rotation.x = 1.05; m.visible = false; F.hmug = m; }
    return { sh, up, el, s };
  });
  // prayer beads (misbaha) on the desk
  const mb = new THREE.Group(); mb.position.set(-.22, .78, .14); scene.add(mb);
  const bead = plastic('#6b3f1f', { clearcoat: 1 });
  for (let i = 0; i < 33; i++) { const a = i / 33 * Math.PI * 2; mesh(new THREE.SphereGeometry(.009, 12, 8), bead, Math.cos(a) * .07, .009, Math.sin(a) * .045, mb); }
  mesh(new THREE.CylinderGeometry(.006, .01, .03, 12), GOLD, .085, .012, 0, mb).rotation.z = Math.PI / 2;
  F.dots = [0, 1, 2].map(i => { const d = mesh(new THREE.SphereGeometry(.014, 16, 12), glow('#8e74ff', 2.4), 0, 0, 0, head); d.visible = false; return d; });
}

function drawFace(open, mood, mouth) {
  const key = `${open.toFixed(1)}|${mood}|${mouth}`; if (key === F.faceKey) return; F.faceKey = key;
  const g = F.fctx, W = 2048, H = 1024; g.clearRect(0, 0, W, H);
  const cx = W / 2, ey = H * .33, ink = '#141414';
  g.fillStyle = ink; g.strokeStyle = ink; g.lineCap = 'round'; g.lineJoin = 'round';
  // thick eyebrows
  for (const s of [-1, 1]) {
    const lift = mood === 'think' ? (s > 0 ? -80 : -20) : mood === 'happy' || mood === 'listen' ? -40 : 0;
    g.save(); g.translate(cx + s * 250, ey - 175 + lift); g.rotate(s * (mood === 'think' && s > 0 ? -.22 : .1));
    g.beginPath(); g.ellipse(0, 0, 120, 30, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  // eyes: black ovals with a white glint, or happy arcs
  for (const s of [-1, 1]) {
    const x = cx + s * 240 + (mood === 'think' ? 20 : 0), y = ey + (mood === 'think' ? -20 : 0);
    if (mood === 'happy') { g.lineWidth = 40; g.beginPath(); g.arc(x, y + 45, 72, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); continue; }
    const ry = Math.max(8, 86 * open * (mood === 'listen' ? 1.12 : 1));
    g.beginPath(); g.ellipse(x, y, 64 * (mood === 'listen' ? 1.1 : 1), ry, 0, 0, Math.PI * 2); g.fill();
    if (open > .5) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x + 20, y - 30, 19, 23, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = ink; }
  }
  // moustache: two soft curls
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx, H * .555); g.bezierCurveTo(cx + s * 120, H * .5, cx + s * 260, H * .55, cx + s * 300, H * .64); g.bezierCurveTo(cx + s * 230, H * .615, cx + s * 120, H * .62, cx, H * .6); g.fill(); }
  // mouth just under it, above the beard
  const my = H * .70;
  if (mouth > 0) { g.fillStyle = '#5b1419'; g.beginPath(); g.ellipse(cx, my, 80 + mouth * 10, 16 + mouth * 20, 0, 0, Math.PI * 2); g.fill(); g.lineWidth = 16; g.stroke(); g.fillStyle = '#fff'; g.fillRect(cx - 50, my - 18 - mouth * 12, 100, 13); }
  else { g.lineWidth = 26; g.beginPath(); g.arc(cx, my - 90, mood === 'happy' ? 140 : 115, Math.PI * .27, Math.PI * .73); g.stroke(); }
  F.ftex.needsUpdate = true;
}
/* what he says when you open his office or tap him: Egyptian Arabic, a light joke, and always الحمد لله */
const LINES = [
  'أهلاً يا ابراهيم، أنا يانج فيشو 👋 مديرك التنفيذي وصاحبك. قول الحمد لله ويلا نشتغل',
  'أنا يانج فيشو… البدلة للشغل، والقلب لله. الحمد لله على كل حاجة 🤍',
  'صباح الفل يا باشمهندس! أنا يانج فيشو، والقهوة جاهزة والخطة جاهزة… الحمد لله ☕',
  'في البيزنس بنقول: ركّز على الأهم الأول. وفي الدين بنقول: الحمد لله على اللي جاي واللي راح',
  'أنا يانج فيشو، وأحلى صفقة عملتها النهارده؟ إنك صليت في وقتك. الحمد لله 💼',
  'الرزق بيحب الخفيف اللي بيبدأ بدري… قوم يلا، وقول الحمد لله',
  'الشغل الصح = نية صافية + خطة واضحة + متابعة. وأنا يانج فيشو هتابعك، الحمد لله 😄',
  'متقلقش من الأرقام، أنا معاك فيها… وقبلها قول الحمد لله على اللي في إيدك',
  'يا باشا، الوقت ده رأس مالك. استثمره صح، والحمد لله على نعمة الصحة',
  'أنا يانج فيشو، بحب الشغل المنظم زي ما بحب أسمعك بتقول الحمد لله 🤍',
];
let lineI = Math.floor(Math.random() * LINES.length), bubbleT = 0;
function say(text, ms = 5500) {
  const b = document.getElementById('fish-bubble'); if (!b) return;
  b.textContent = text; b.classList.add('on'); clearTimeout(bubbleT);
  setState('talk'); setTimeout(() => { if (state === 'talk') setState('idle'); }, Math.min(4000, 900 + text.length * 40));
  bubbleT = setTimeout(() => b.classList.remove('on'), ms);
}
function nextLine() { lineI = (lineI + 1) % LINES.length; return LINES[lineI]; }
/* ---------- animation ---------- */
function setState(s) { state = s; stateT = 0; if (s === 'happy') waveT = 0; }
/* ---------- his day at the office: writing plans, coffee trips ---------- */
let act = 'write', actT = 0, nextCoffee = 30 + Math.random() * 25, writeT = 0, scribT = 0, idleFor = 0;
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
const lerp = (a, b, k) => a + (b - a) * k;
function seat() { F.root.position.set(0, 0, -.5); F.root.rotation.y = 0; F.legs.forEach(l => { l.visible = false; l.rotation.x = 0; }); F.chair.position.z = -.78; F.mug.visible = true; F.hmug.visible = false; act = 'write'; actT = 0; }
function coffee(dt, t) {
  actT += dt; const T = actT, r = F.root;
  let legsOn = true, walk = 0, holding = T > .4;
  F.mug.visible = !holding || T > 14.2; F.hmug.visible = holding && T <= 14.2;
  if (T < 1) { const k = ease(T); r.position.set(0, lerp(0, -.12, k), lerp(-.5, -.78, k)); F.chair.position.z = lerp(-.78, -1.02, k); r.rotation.y = 0; }
  else if (T < 1.5) { r.rotation.y = lerp(0, -Math.PI / 2, ease((T - 1) / .5)); }
  else if (T < 3.7) { const k = (T - 1.5) / 2.2; r.position.x = lerp(0, -.8, k); r.position.z = lerp(-.78, -.9, k); walk = 1; }
  else if (T < 4.1) { r.rotation.y = lerp(-Math.PI / 2, -Math.PI, ease((T - 3.7) / .4)); }
  else if (T < 8.1) { F.cmLight.material.emissiveIntensity = 2.4; }
  else if (T < 8.6) { F.cmLight.material.emissiveIntensity = .2; r.rotation.y = lerp(-Math.PI, -Math.PI * 1.5, ease((T - 8.1) / .5)); }
  else if (T < 10.8) { const k = (T - 8.6) / 2.2; r.position.x = lerp(-.8, 0, k); r.position.z = lerp(-.9, -.78, k); walk = 1; }
  else if (T < 11.3) { r.rotation.y = lerp(-Math.PI * 1.5, -Math.PI * 2, ease((T - 10.8) / .5)); }
  else if (T < 12.3) { r.rotation.y = 0; const k = ease(T - 11.3); r.position.set(0, lerp(-.12, 0, k), lerp(-.78, -.5, k)); F.chair.position.z = lerp(-1.02, -.78, k); if (T > 12.1) legsOn = false; }
  else { legsOn = false; if (T > 12.3 && T - dt <= 12.3) say('رجعت بالقهوة ☕ يلا نكمل شغل… والحمد لله على القهوة 😄'); }
  if (T > 15) { seat(); nextCoffee = 50 + Math.random() * 40; return; }
  F.legs.forEach((l, i) => { l.visible = legsOn; l.rotation.x = walk ? Math.sin(t * 9 + i * Math.PI) * .5 : 0; });
  F.body.position.y += walk ? Math.abs(Math.sin(t * 9)) * .012 : 0;
  F.cmSteam.forEach(m => { const on = T > 4.1 && T < 8.4; m.userData.p = (m.userData.p + dt * .5) % 1; const p = m.userData.p; m.position.y = .9 + p * .15; m.material.opacity = on ? .3 * (1 - p) : 0; });
  return { walk, sip: T > 12.3 && T < 14.2, pour: T > 4.1 && T < 8.1 };
}
function frame() {
  if (!running) return;
  requestAnimationFrame(frame);
  const dt = Math.min(.05, clock.getDelta()), t = clock.elapsedTime; stateT += dt;
  if (state === 'happy' && stateT > 2.6) state = 'idle';
  look.lerp(lookT, .06);
  // breathing + body sway
  F.body.position.y = Math.sin(t * 1.6) * .006 + (state === 'happy' ? Math.abs(Math.sin(stateT * 7)) * .03 * Math.max(0, 1 - stateT / 1.4) : 0);
  F.body.rotation.y = look.x * .12;
  let actPose = {};
  if (state !== 'idle' && act === 'coffee') seat();
  if (state === 'idle' && !PORTRAIT && F.chair) {
    idleFor += dt;
    if (act === 'write' && idleFor > nextCoffee) { act = 'coffee'; actT = 0; idleFor = 0; }
    if (act === 'coffee') actPose = coffee(dt, t) || {};
    else { writeT += dt; const cyc = writeT % 14; if (cyc < 10) { actPose = { write: true }; scribT += dt; if (scribT > .14) { scribT = 0; if (scribble()) { addSheet(); clearPage(); } } } }
  } else idleFor = 0;
  if (F.hpen) { F.hpen.visible = !!actPose.write; F.deskPen.visible = !actPose.write; }
  if (actPose.write || act === 'coffee') F.body.rotation.y = 0;
  const h = F.head;
  let tx = -look.y * .28, ty = look.x * .45, tz = 0;
  if (state === 'think') { tx = -.18 + Math.sin(t * 1.3) * .04; ty = .25 + Math.sin(t * .9) * .08; tz = .16; }
  if (state === 'listen') { tx = .05; tz = -.08; }
  if (state === 'talk') { tx += Math.sin(t * 3.1) * .04; tz = Math.sin(t * 2.3) * .05; }
  if (actPose.write) { tx = .38 + Math.sin(t * 1.7) * .03; ty = -.12; tz = .04; }
  h.rotation.x += (tx - h.rotation.x) * .1; h.rotation.y += (ty - h.rotation.y) * .1; h.rotation.z += (tz - h.rotation.z) * .1;
  // eyes: blink, look, mood
  blinkAt -= dt; let open = 1;
  if (blinkAt < 0) { const k = -blinkAt / .14; open = k < .5 ? 1 - k * 2 : (k - .5) * 2; if (k >= 1) blinkAt = 2.5 + Math.random() * 3.5; }
  const big = state === 'listen' ? 1.25 : state === 'happy' ? .55 : 1;
  const talking = state === 'talk';
  drawFace(Math.round(Math.max(.08, open) * 5) / 5, state === 'talk' ? 'idle' : state, talking ? 1 + Math.floor(Math.abs(Math.sin(t * 11)) * 2.99) : 0);
  // antenna, ears, chest
  const busy = state === 'think' ? 4 : 1.2;
  F.heart.material.emissiveIntensity = .6 + Math.sin(t * 2.4) * .3;
  F.dots.forEach((d, i) => { d.visible = state === 'think'; const a = t * 3 + i * 2.1; d.position.set(.19 + Math.cos(a) * .04, .2 + i * .05 + Math.sin(a) * .02, .05); d.scale.setScalar(.7 + Math.sin(t * 5 + i) * .3); });
  // arms: rest on desk; right arm waves when happy
  F.arms.forEach(({ sh, up, el, s }) => {
    let ux = -.55 + Math.sin(t * 1.6 + s) * .015, uz = s * .2, ex = -1.05;
    if (state === 'think' && s > 0) { ux = -1.35 + Math.sin(t * 2.2) * .06; uz = .55; ex = -1.75; } // hand strokes the beard
    if (waveT >= 0 && s > 0) { const w = waveT; ux = -.2; uz = 2.5; ex = -.5 + Math.sin(w * 12) * .55; }
    if (actPose.write && s < 0) { ux = -.3 + Math.sin(t * 6) * .04; uz = -.08 + Math.sin(t * 3.3) * .05; ex = -.95 + Math.sin(t * 8) * .06; }
    if (actPose.walk) { ux = s > 0 ? -.7 : Math.sin(t * 9) * .45; uz = s * .12; ex = s > 0 ? -.9 : -.3; }
    if (act === 'coffee' && s > 0 && !actPose.walk) { ux = actPose.pour ? -1.1 : actPose.sip ? -1.25 + Math.sin(t * 2) * .1 : -.7; uz = actPose.sip ? .5 : .15; ex = actPose.sip ? -1.9 : -.9; }
    up.rotation.x += (ux - up.rotation.x) * .12; up.rotation.z += (uz - up.rotation.z) * .12; el.rotation.x += (ex - el.rotation.x) * .15;
  });
  if (waveT >= 0) { waveT += dt; if (waveT > 2.2) waveT = -1; }
  // steam, clock, camera parallax
  if (F.steam) F.steam.forEach(s => { s.userData.p = (s.userData.p + dt * .25) % 1; const p = s.userData.p; s.position.set(Math.sin(p * 9 + t) * .012, .12 + p * .22, 0); s.scale.setScalar(.6 + p * 1.6); s.material.opacity = .22 * (1 - p); });
  const hr = cairoHour(); if (F.hourH) { F.hourH.rotation.z = -(hr % 12) / 12 * 6.283; F.minH.rotation.z = -(hr % 1) * 6.283; }
  if (!PORTRAIT) { camera.position.x = look.x * .12; camera.position.y = 1.26 + look.y * .05; camera.lookAt(0, 1.13, -.45); }
  renderer.render(scene, camera);
}

/* ---------- setup ---------- */
function init() {
  host = document.getElementById('fish3d'); if (!host || built) return;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: PORTRAIT, powerPreference: 'high-performance', preserveDrawingBuffer: PORTRAIT }); } catch (e) { return; }
  built = true;
  renderer.setPixelRatio(Math.min(PORTRAIT ? 2 : 3, (devicePixelRatio || 1) * (PORTRAIT ? 1 : 1.25)));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement); host.classList.add('on');
  scene = new THREE.Scene(); clock = new THREE.Clock();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(renderer), .04).texture; scene.environmentIntensity = .55;
  camera = new THREE.PerspectiveCamera(PORTRAIT ? 22 : 37, 1, .05, 30);
  if (PORTRAIT) { camera.position.set(.2, 1.36, 1.45); camera.lookAt(0, 1.31, -.5); } else camera.position.set(0, 1.26, 1.5);
  if (PORTRAIT) { scene.add(new THREE.HemisphereLight('#ffffff', '#b9b0e8', 1.3)); const k = new THREE.DirectionalLight('#fff4e6', 2.4); k.position.set(1, 2.5, 2.5); scene.add(k); const r = new THREE.DirectionalLight('#a58cff', 1.6); r.position.set(-2, 1.5, -1); scene.add(r); }
  else buildRoom();
  buildFishoo();
  const fit = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  new ResizeObserver(fit).observe(host); fit();
  host.addEventListener('pointermove', e => { const r = host.getBoundingClientRect(); lookT.set(((e.clientX - r.left) / r.width - .5) * 2, -((e.clientY - r.top) / r.height - .5) * 2); });
  host.addEventListener('pointerleave', () => lookT.set(0, 0));
  host.addEventListener('click', () => { setState('happy'); const l = nextLine(); setTimeout(() => say(l), 700); dispatchEvent(new CustomEvent('fishoo-say', { detail: l })); });
  document.fonts && document.fonts.ready.then(() => { if (F.basmala) { F.basmala.material.map = basmala(); F.basmala.material.needsUpdate = true; } });
  setState('happy');
}
function visible() { return PORTRAIT || (location.hash === '#office' && !document.hidden); }
function sync() { if (visible()) { init(); if (built && !running) { running = true; clock.getDelta(); frame(); if (!PORTRAIT) setTimeout(() => { setState('happy'); setTimeout(() => say(nextLine()), 900); }, 300); } } else running = false; }
addEventListener('hashchange', sync); document.addEventListener('visibilitychange', sync);
addEventListener('fishoo', e => { const s = e.detail; if (s === 'idle' && state === 'happy') return; setState(s); });
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', sync); else sync();
window.FISH3D = { set: setState, say, coffee: () => { idleFor = 1e9; }, get state() { return state; } };
