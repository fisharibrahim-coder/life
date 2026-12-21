/* Tasbeeh worlds in 3D (from Ibrahim's screen recordings): every dhikr is one step forward.
   lake  – jump from lily pad to lily pad across a calm lake (one jump per dhikr)
   lava  – ride over a stone bridge above the fire; as you finish, the fire turns into a green garden
   night – ride down a moonlit road between domes and lanterns
   Exposed as window.TSB3D = { mount(parent, world), unmount(), step(count, target, animate) } */
import * as THREE from 'three';

let R = null, scene, cam, host, raf = 0, world = '', cur = 0, goal = 100, t0 = 0;
let fromZ = 0, toZ = 0, fromX = 0, toX = 0, anim = 1, objs = [], upd = [], endMesh = null, mix = 0;
const STEP = { lake: 3.1, lava: 2.4, night: 2.6 };
const pathX = k => world === 'lake' ? Math.sin(k * 1.27) * 1.1 + Math.sin(k * .41) * .6 : Math.sin(k * .18) * .9;

function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function skyTex(top, bot, extra) { return tex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, w, h); extra && extra(g, w, h); }); }
const add = (m, ...u) => { scene.add(m); objs.push(m); u.forEach(f => upd.push(f)); return m; };

/* ---------- the lake ---------- */
const padTex = () => tex(256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, '#9fcf63'); gr.addColorStop(.7, '#5f9e3a'); gr.addColorStop(1, '#3f7a2a'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(220,245,170,.35)'; g.lineWidth = 2; for (let a = 0; a < 26; a++) { const t = a / 26 * Math.PI * 2; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(t) * 128, 128 + Math.sin(t) * 128); g.stroke(); }
});
function buildLake() {
  scene.background = skyTex('#7fb3d9', '#e7f1ea'); scene.fog = new THREE.Fog(0xcfe4e2, 30, 150);
  add(new THREE.HemisphereLight(0xffffff, 0x2a6b6f, 1.6)); const sun = new THREE.DirectionalLight(0xfff1d6, 1.6); sun.position.set(4, 10, 3); add(sun);
  const wm = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, fogColor: { value: new THREE.Color(0xcfe4e2) } }, fog: false,
    vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); vD=-p.z; gl_Position=projectionMatrix*p; }',
    fragmentShader: 'uniform float t; uniform vec3 fogColor; varying vec2 vUv; varying float vD; void main(){ vec2 q=vUv*180.; float w=sin(q.x*1.3+t*1.1)*sin(q.y*1.7-t*.9)+sin((q.x+q.y)*.8+t*1.4)*.6; vec3 c=mix(vec3(.05,.32,.38),vec3(.12,.52,.56),.5+.25*w); c+=vec3(.9,1.,1.)*pow(max(0.,w-1.2),3.)*.35; float f=smoothstep(30.,150.,vD); gl_FragColor=vec4(mix(c,fogColor,f),1.); }' });
  const water = add(new THREE.Mesh(new THREE.PlaneGeometry(400, 400), wm), dt => wm.uniforms.t.value += dt); water.rotation.x = -Math.PI / 2; water.position.z = -150;
  // far shore: hills and trees
  const hill = new THREE.MeshLambertMaterial({ color: 0x4f8a55 }), tree = new THREE.MeshLambertMaterial({ color: 0x2f6b3a });
  for (let k = 0; k < 16; k++) { const s = add(new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), hill)); s.scale.set(18 + (k % 4) * 6, 5 + (k % 3) * 3, 10); s.position.set(-120 + k * 16, -1, -90 - (k % 3) * 8); }
  for (let k = 0; k < 40; k++) { const c = add(new THREE.Mesh(new THREE.ConeGeometry(1.4, 5, 7), tree)); c.position.set(-60 + k * 3.1 + Math.sin(k) * 2, 2, -78 + Math.cos(k * 3) * 4); }
  const pm = new THREE.MeshStandardMaterial({ map: padTex(), roughness: .7, side: THREE.DoubleSide }), lotus = new THREE.MeshStandardMaterial({ color: 0xf6b6c8, roughness: .5 });
  for (let k = 0; k <= goal + 6; k++) {
    const r = k === 0 ? 1.4 : .95 + ((k * 37) % 7) / 18, pad = add(new THREE.Mesh(new THREE.CircleGeometry(r, 40, .25, Math.PI * 2 - .5), pm));
    pad.rotation.x = -Math.PI / 2; pad.rotation.z = k * 1.9; pad.position.set(pathX(k), .02, -k * STEP.lake); const ph = k * .7;
    upd.push(() => { pad.position.y = .02 + Math.sin(performance.now() / 900 + ph) * .025; });
    if (k % 3 === 1) { const l = add(new THREE.Mesh(new THREE.ConeGeometry(.22, .3, 8, 1, true), lotus)); l.position.set(pathX(k) + (k % 2 ? 1.8 : -1.9), .15, -k * STEP.lake - .8); }
  }
  // the island at the end
  endMesh = add(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, .6, 32), new THREE.MeshLambertMaterial({ color: 0x5da54a }))); endMesh.position.set(pathX(goal + 1), .1, -(goal + 1.6) * STEP.lake);
  const big = add(new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 12), tree)); big.position.set(endMesh.position.x, 3.2, endMesh.position.z); const trunk = add(new THREE.Mesh(new THREE.CylinderGeometry(.18, .25, 2.2), new THREE.MeshLambertMaterial({ color: 0x6b4a2a }))); trunk.position.set(endMesh.position.x, 1.3, endMesh.position.z);
}

/* ---------- the fire bridge that turns into a garden ---------- */
function buildLava() {
  scene.background = skyTex('#1a0303', '#8a2a0a'); scene.fog = new THREE.Fog(0x3a0a04, 10, 60);
  add(new THREE.HemisphereLight(0xffb070, 0x300000, 1.1));
  const lm = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, g: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float t; uniform float g; varying vec2 vUv; void main(){ vec2 q=vUv*90.; float n=sin(q.x*.9+t*.7)*sin(q.y*1.1-t*.5)+sin((q.x-q.y)*.6+t)*.7; vec3 lava=mix(vec3(.35,.03,0.),vec3(1.,.45,.05),.5+.35*n); lava+=vec3(1.,.8,.3)*pow(max(0.,n-1.1),2.); vec3 grass=mix(vec3(.13,.36,.16),vec3(.25,.55,.25),.5+.3*n); gl_FragColor=vec4(mix(lava,grass,g),1.); }' });
  const ground = add(new THREE.Mesh(new THREE.PlaneGeometry(300, 400), lm), dt => { lm.uniforms.t.value += dt; lm.uniforms.g.value = mix; }); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -1.2, -150);
  const stone = new THREE.MeshStandardMaterial({ color: 0x6b6270, roughness: .9 }), torch = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  for (let k = -2; k <= goal + 8; k++) {
    const z = -k * STEP.lava, x = pathX(k), tile = add(new THREE.Mesh(new THREE.BoxGeometry(2.6, .5, STEP.lava * .96), stone)); tile.position.set(x, -.25, z); tile.rotation.y = (pathX(k + 1) - x) * -.3;
    if (k % 3 === 0) [-1, 1].forEach(sd => { const p = add(new THREE.Mesh(new THREE.BoxGeometry(.25, 1.6, .25), stone)); p.position.set(x + sd * 1.45, .55, z); const f = add(new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 6), torch)); f.position.set(x + sd * 1.45, 1.45, z); const ph = k + sd; upd.push(() => { f.scale.setScalar(1 + Math.sin(performance.now() / 90 + ph) * .2); }); });
  }
  // canyon walls and lava falls on both sides, like the recording
  const rock = new THREE.MeshStandardMaterial({ color: 0x2a1c22, roughness: 1, flatShading: true }), fall = new THREE.MeshBasicMaterial({ color: 0xff7a1a });
  for (let k = 0; k <= goal + 12; k += 2) [-1, 1].forEach(sd => { const hgt = 7 + ((k * 13 + sd * 5) % 7), w = add(new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 0), rock)); w.scale.set(1.2, hgt / 3, 1.4); w.position.set(pathX(k) + sd * (9 + (k % 3)), hgt / 2 - 2, -k * STEP.lava); w.rotation.y = k;
    if (k % 6 === 0) { const f = add(new THREE.Mesh(new THREE.PlaneGeometry(.9, hgt), fall)); f.position.set(pathX(k) + sd * 6.6, hgt / 2 - 1.5, -k * STEP.lava); f.rotation.y = -sd * Math.PI / 2.4; } });
  upd.push(() => { rock.color.setHex(0x2a1c22).lerp(new THREE.Color(0x3d6b45), mix); fall.color.setHex(0xff7a1a).lerp(new THREE.Color(0x8fd8ff), mix); });
  const glow = new THREE.PointLight(0xff6a20, 3, 18); upd.push(() => { glow.position.set(cam.position.x, 1, cam.position.z - 5); glow.color.setHex(0xff6a20).lerp(new THREE.Color(0xfff2c8), mix); }); add(glow);
  // embers rising (later: fireflies)
  const n = 400, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - .5) * 40; pos[i * 3 + 1] = Math.random() * 12; pos[i * 3 + 2] = -Math.random() * 60; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const pmat = new THREE.PointsMaterial({ color: 0xff8a3a, size: .12 });
  const pts = add(new THREE.Points(pg, pmat), dt => { const a = pg.attributes.position.array; for (let i = 0; i < n; i++) { a[i * 3 + 1] += dt * (mix > .6 ? .3 : 1.6); if (a[i * 3 + 1] > 12) a[i * 3 + 1] = 0; } pg.attributes.position.needsUpdate = true; pts.position.z = cam.position.z; pmat.color.setRGB(1 - mix * .4, .54 + mix * .4, .23 + mix * .3); });
  // the gate of the garden at the end
  endMesh = add(new THREE.Mesh(new THREE.TorusGeometry(2.2, .35, 12, 32, Math.PI), new THREE.MeshBasicMaterial({ color: 0xbff7d0 }))); endMesh.position.set(pathX(goal + 2), 0, -(goal + 2) * STEP.lava);
  upd.push(() => { const s = new THREE.Color(0x1a0303).lerp(new THREE.Color(0x7fc8e0), mix), b = new THREE.Color(0x8a2a0a).lerp(new THREE.Color(0xd8f3dc), mix); scene.background = null; R.setClearColor(s.clone().lerp(b, .5)); scene.fog.color.copy(new THREE.Color(0x3a0a04).lerp(new THREE.Color(0xbfe3cf), mix)); });
}

/* ---------- the moonlit road ---------- */
function buildNight() {
  scene.background = skyTex('#070b2a', '#27306b'); scene.fog = new THREE.Fog(0x1a2050, 12, 70);
  add(new THREE.HemisphereLight(0x8aa0ff, 0x101030, 1.2));
  const sp = new Float32Array(1500); for (let i = 0; i < 500; i++) { sp[i * 3] = (Math.random() - .5) * 300; sp[i * 3 + 1] = 15 + Math.random() * 80; sp[i * 3 + 2] = -60 - Math.random() * 120; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); const stars = add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: .5, fog: false })), () => { stars.position.z = cam.position.z; });
  const moon = add(new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff0c0, fog: false })), () => { moon.position.z = cam.position.z - 140; }); moon.position.set(-20, 38, -140);
  const road = new THREE.MeshStandardMaterial({ color: 0x3b4470, roughness: .8 }), line = new THREE.MeshBasicMaterial({ color: 0xe8e2c8 }), wall = new THREE.MeshLambertMaterial({ color: 0x5a6aa8 }), dome = new THREE.MeshStandardMaterial({ color: 0xd9b25c, metalness: .5, roughness: .4 }), lamp = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  for (let k = -2; k <= goal + 8; k++) {
    const z = -k * STEP.night, x = pathX(k); const r = add(new THREE.Mesh(new THREE.BoxGeometry(3.4, .2, STEP.night), road)); r.position.set(x, -.1, z);
    if (k % 2 === 0) { const l = add(new THREE.Mesh(new THREE.BoxGeometry(.12, .02, 1), line)); l.position.set(x, .01, z); }
    if (k % 4 === 0) [-1, 1].forEach(sd => { const h = 3 + ((k * 7 + sd) % 3), b = add(new THREE.Mesh(new THREE.BoxGeometry(3, h, 3), wall)); b.position.set(x + sd * 6, h / 2 - .2, z); const d = add(new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), dome)); d.position.set(x + sd * 6, h - .2, z); });
    if (k % 3 === 1) [-1, 1].forEach(sd => { const p = add(new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2), wall)); p.position.set(x + sd * 2.1, .9, z); const f = add(new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), lamp)); f.position.set(x + sd * 2.1, 1.95, z); });
  }
  const trunkM = new THREE.MeshLambertMaterial({ color: 0x3a2f4a }), leafM = new THREE.MeshLambertMaterial({ color: 0x1f4a4a, side: THREE.DoubleSide });
  for (let k = 2; k <= goal + 8; k += 5) [-1, 1].forEach(sd => { const x = pathX(k) + sd * 3.4, z = -k * STEP.night; const t = add(new THREE.Mesh(new THREE.CylinderGeometry(.08, .14, 4), trunkM)); t.position.set(x, 2, z); for (let i = 0; i < 6; i++) { const lf = add(new THREE.Mesh(new THREE.PlaneGeometry(.35, 1.8), leafM)); lf.position.set(x, 4, z); lf.rotation.set(1.1, i * Math.PI / 3, 0, 'YXZ'); lf.translateY(.8); } });
  endMesh = add(new THREE.Mesh(new THREE.SphereGeometry(4, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe08a }))); endMesh.position.set(pathX(goal + 4), 0, -(goal + 4) * STEP.night);
}

/* ---------- camera and loop ---------- */
function place(k) { return { z: -k * STEP[world] + (world === 'lake' ? 0 : 1.2), x: pathX(k) }; }
function frame() {
  raf = requestAnimationFrame(frame);
  const now = performance.now(), dt = Math.min(.05, (now - t0) / 1000); t0 = now;
  anim = Math.min(1, anim + dt / (world === 'lake' ? .45 : .75)); const e = 1 - Math.pow(1 - anim, 3);
  const z = fromZ + (toZ - fromZ) * e, x = fromX + (toX - fromX) * e;
  let y = world === 'lake' ? 1.55 + Math.sin(anim * Math.PI) * .75 : 1.7 + (anim < 1 ? Math.abs(Math.sin(anim * Math.PI * 3)) * .12 : Math.sin(now / 500) * .02);
  if (world === 'lake') { cam.position.set(x, y, z); cam.lookAt(x + (pathX(cur + 2) - x) * .3, .1, z - 8); }
  else { cam.position.set(x, 3.3, z + 1.6); cam.lookAt(x + (pathX(cur + 2) - x) * .3, 1.3, z - 9); moveHorse(x, z, anim < 1 ? 1 : 0, now); }
  const p = Math.min(1, cur / goal), want = p <= .55 ? 0 : p >= 1 ? 1 : (p - .55) / .45; mix += (want - mix) * Math.min(1, dt * 2.5); // the fire slowly turns green near the end
  upd.forEach(f => f(dt));
  R.render(scene, cam);
}
let rider = null;
function buildRider() {
  if (rider) { cam.remove(rider); rider = null; }
  rider = new THREE.Group();
  if (world === 'lake') { // your two white shoes at the bottom of the view, like in the video
    const shoe = new THREE.MeshLambertMaterial({ color: 0xf4f4f0 }), leg = new THREE.MeshLambertMaterial({ color: 0x2a2f3a });
    [-.15, .15].forEach(x => { const s = new THREE.Mesh(new THREE.CapsuleGeometry(.055, .16, 4, 10), shoe); s.rotation.x = Math.PI / 2; s.position.set(x, -.52, -1.05); rider.add(s); });
  }
  cam.add(rider);
  if (world !== 'lake') buildHorse();
}
/* a real 3D horse seen from behind, like the screen recordings: it gallops one stride for every dhikr */
let horse = null, legs = [], headG = null, tailG = null;
function buildHorse() {
  if (horse) scene.remove(horse);
  const white = world === 'night';
  const coat = new THREE.MeshStandardMaterial({ color: white ? 0xf3f0ea : 0x8a5a3a, roughness: .55, metalness: .05 });
  const dark = new THREE.MeshStandardMaterial({ color: white ? 0xd8d2c6 : 0x2a1a12, roughness: .8 });
  const hoof = new THREE.MeshStandardMaterial({ color: 0x1c1714, roughness: .6 });
  const cloth = new THREE.MeshStandardMaterial({ map: tex(128, 64, (g, w, h) => { g.fillStyle = white ? '#1f8aa6' : '#7a1f2b'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c14e'; for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 8, h - 14); g.lineTo(x + 16, h); g.fill(); } g.fillStyle = '#fff3d6'; for (let x = 4; x < w; x += 16) g.fillRect(x, 10, 8, 8); }), roughness: .7 });
  horse = new THREE.Group(); legs = [];
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.42, 1.25, 8, 16), coat); body.rotation.x = Math.PI / 2; body.position.y = 1.35; horse.add(body);
  const rump = new THREE.Mesh(new THREE.SphereGeometry(.47, 16, 12), coat); rump.position.set(0, 1.4, .62); horse.add(rump);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(.45, 16, 12), coat); chest.position.set(0, 1.38, -.62); horse.add(chest);
  const saddle = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .9, 20, 1, true, -Math.PI * .62, Math.PI * 1.24), cloth); saddle.rotation.x = Math.PI / 2; saddle.rotation.z = Math.PI; saddle.position.set(0, 1.4, 0); horse.add(saddle);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(.5, .12, .55), new THREE.MeshStandardMaterial({ color: 0x5a3a1c, roughness: .5 })); seat.position.set(0, 1.86, .05); horse.add(seat);
  headG = new THREE.Group(); headG.position.set(0, 1.55, -.85); horse.add(headG);
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(.2, .75, 6, 12), coat); neck.rotation.x = .55; neck.position.set(0, .42, -.25); headG.add(neck);
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(.17, .5, 6, 12), coat); head.rotation.x = 1.25; head.position.set(0, .82, -.62); headG.add(head);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(.15, 12, 10), dark); muzzle.position.set(0, .7, -.92); headG.add(muzzle);
  [-.09, .09].forEach(x => { const e = new THREE.Mesh(new THREE.ConeGeometry(.055, .2, 8), coat); e.position.set(x, 1.12, -.48); e.rotation.x = -.2; headG.add(e); });
  const mane = new THREE.Mesh(new THREE.BoxGeometry(.08, .22, .95), dark); mane.rotation.x = .55; mane.position.set(0, .62, -.12); headG.add(mane);
  [-.11, .11].forEach(x => { const r = new THREE.Mesh(new THREE.TorusGeometry(.55, .012, 6, 24, Math.PI * .7), new THREE.MeshStandardMaterial({ color: white ? 0x3fb7c9 : 0xc9a24a })); r.rotation.y = Math.PI / 2; r.rotation.z = .4; r.position.set(x, .55, -.2); headG.add(r); });
  tailG = new THREE.Group(); tailG.position.set(0, 1.55, 1.05); horse.add(tailG);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.13, .9, 10), dark); tail.position.set(0, -.4, .18); tail.rotation.x = -.35; tailG.add(tail);
  [[-.24, -.7], [.24, -.7], [-.24, .7], [.24, .7]].forEach(([x, z], i) => {
    const hip = new THREE.Group(); hip.position.set(x, 1.15, z); horse.add(hip);
    const up = new THREE.Mesh(new THREE.CapsuleGeometry(.1, .45, 4, 10), coat); up.position.y = -.3; hip.add(up);
    const knee = new THREE.Group(); knee.position.y = -.62; hip.add(knee);
    const low = new THREE.Mesh(new THREE.CapsuleGeometry(.07, .38, 4, 10), coat); low.position.y = -.22; knee.add(low);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(.08, .09, .1, 10), hoof); h.position.y = -.46; knee.add(h);
    legs.push({ hip, knee, ph: [0, .5, .25, .75][i] });
  });
  const key = new THREE.DirectionalLight(white ? 0xfff2dc : 0xffe0b8, white ? 1.3 : 2.2); key.position.set(1.5, 6, 6); key.target = horse; horse.add(key);
  const rimL = new THREE.PointLight(white ? 0x9fb8ff : 0xff9a50, 2, 6); rimL.position.set(0, 3, -2.5); horse.add(rimL);
  scene.add(horse);
}
function moveHorse(x, z, run, now) {
  if (!horse) return;
  horse.position.set(x, 0, z - 3.2); horse.rotation.y = (pathX(cur + 1) - x) * -.15;
  const g = run > 0 ? now / 95 : now / 900, amp = run > 0 ? .65 : .05;
  legs.forEach(l => { const a = Math.sin(g * 2 * Math.PI / 6 + l.ph * Math.PI * 2); l.hip.rotation.x = a * amp; l.knee.rotation.x = Math.max(0, -a) * amp * 1.2; });
  horse.position.y = run > 0 ? Math.abs(Math.sin(g * Math.PI / 6 * 2)) * .14 : 0;
  headG.rotation.x = Math.sin(g * Math.PI / 3) * (run > 0 ? .08 : .02); tailG.rotation.x = .3 + Math.sin(now / 300) * .15;
}
function clear() { objs.forEach(o => { scene.remove(o); o.geometry && o.geometry.dispose(); }); objs = []; upd = []; mix = 0; if (horse) { scene.remove(horse); horse = null; } }
function build() { clear(); ({ lake: buildLake, lava: buildLava, night: buildNight })[world](); const p = place(cur); fromZ = toZ = p.z; fromX = toX = p.x; anim = 1; buildRider(); }

function mount(parent, w, count, target) {
  if (!R) { R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' }); R.outputColorSpace = THREE.SRGBColorSpace; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(62, 1, .05, 400); scene.add(cam); R.domElement.className = 'tsb-3d'; }
  host = parent; if (R.domElement.parentNode !== parent) parent.appendChild(R.domElement);
  const wd = Math.min(parent.clientWidth || 360, 460), ht = Math.round(wd * 1.25); R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.setSize(wd, ht); cam.aspect = wd / ht; cam.updateProjectionMatrix();
  const g = Math.max(1, Math.min(target || 100, 1000)), c = Math.min(count || 0, g);
  if (w !== world || g !== goal) { world = w; goal = g; cur = c; build(); } else step(c, g, false);
  R.setClearColor(0x000000); if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(frame); }
}
function unmount() { if (raf) cancelAnimationFrame(raf); raf = 0; if (R && R.domElement.parentNode) R.domElement.remove(); }
function step(count, target, animate = true) {
  if (target && Math.min(target, 1000) !== goal) { goal = Math.min(target, 1000); cur = Math.min(count, goal); build(); return; }
  const k = Math.min(count, goal), p = place(k);
  if (k === cur) return;
  if (!animate || k < cur) { cur = k; fromZ = toZ = p.z; fromX = toX = p.x; anim = 1; if (count === 0) mix = 0; return; }
  const q = place(cur); fromZ = q.z; fromX = q.x; toZ = p.z; toX = p.x; cur = k; anim = 0;
}
window.TSB3D = { mount, unmount, step };
