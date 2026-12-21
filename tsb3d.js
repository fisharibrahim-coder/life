/* Tasbeeh worlds in 3D, modelled on Ibrahim's screen recordings. Every dhikr is one step forward.
   lake  – first person: jump from lily pad to lily pad across a real reflective lake under a real sky
   lava  – a galloping horse (animated three.js horse model) on a stone bridge over flowing lava;
           near the end the fire turns into a green meadow and a glowing gate
   night – a white horse on a moonlit road between domes, palms and lanterns
   window.TSB3D = { mount(parent, world, count, target), unmount(), step(count, target, animate) } */
import * as THREE from 'three';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';

const A = 'tsb/';
const TL = new THREE.TextureLoader();
const load = (f, rep) => { const t = TL.load(A + f); if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); } t.colorSpace = THREE.SRGBColorSpace; return t; };
let horseGltf = null; const horseReady = new GLTFLoader().loadAsync(A + 'horse.glb').then(g => (horseGltf = g)).catch(e => { window.dispatchEvent(new CustomEvent('tsb3d-error', { detail: e })); return null; });

let R = null, scene, cam, raf = 0, world = '', cur = 0, goal = 100, clock = new THREE.Clock(), landT = 0;
let fromZ = 0, toZ = 0, fromX = 0, toX = 0, anim = 1, objs = [], upd = [], mix = 0, horse = null, mixer = null, rider = null;
const STEP = { lake: 3.2, lava: 3.0, night: 3.0 };
const pathX = k => world === 'lake' ? Math.sin(k * 1.27) * 1.1 + Math.sin(k * .41) * .6 : Math.sin(k * .09) * 2.2;
const add = (m, ...u) => { scene.add(m); objs.push(m); u.forEach(f => upd.push(f)); return m; };
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/* ---------- textures drawn once ---------- */
let PAD = null, STONE = null;
function padTex() { // a real-looking lily pad: radial veins, darker rim, speckles
  return PAD || (PAD = tex(512, 512, (g) => {
    const gr = g.createRadialGradient(256, 256, 8, 256, 256, 256); gr.addColorStop(0, '#b5d86a'); gr.addColorStop(.55, '#72a83d'); gr.addColorStop(.9, '#4e8a2c'); gr.addColorStop(1, '#3b6d22'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    for (let a = 0; a < 34; a++) { const t = a / 34 * Math.PI * 2; g.strokeStyle = `rgba(225,245,170,${.25 + .15 * (a % 2)})`; g.lineWidth = 3; g.beginPath(); g.moveTo(256, 256); for (let r = 0; r <= 256; r += 16) g.lineTo(256 + Math.cos(t + Math.sin(r / 40) * .03) * r, 256 + Math.sin(t + Math.sin(r / 40) * .03) * r); g.stroke(); }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '30,70,20' : '200,235,150'},${Math.random() * .18})`; g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, Math.random() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(40,80,25,.9)'; g.lineWidth = 10; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.stroke();
  }));
}
function stoneTex() { // worn stone slabs
  return STONE || (STONE = tex(256, 256, (g) => {
    g.fillStyle = '#6d6470'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2500; i++) { const v = 80 + Math.random() * 60 | 0; g.fillStyle = `rgba(${v},${v - 8},${v + 4},.35)`; g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 2 + Math.random() * 3); }
    g.strokeStyle = 'rgba(25,18,22,.85)'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 252); g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.stroke();
  }));
}

/* ---------- the lake (video 022251) ---------- */
function buildLake() {
  scene.fog = new THREE.FogExp2(0xcfe3e6, .006);
  scene.background = tex(8, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3f86c4'); gr.addColorStop(.45, '#8dbfe0'); gr.addColorStop(.62, '#dcecef'); gr.addColorStop(1, '#dcecef'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }); const sky = { material: { uniforms: { turbidity: {}, rayleigh: {}, mieCoefficient: {}, mieDirectionalG: {}, sunPosition: { value: new THREE.Vector3() } } } }; const sun = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(60), THREE.MathUtils.degToRad(160));
  const su = sky.material.uniforms; su.turbidity.value = 2.5; su.rayleigh.value = 2.8; su.mieCoefficient.value = .004; su.mieDirectionalG.value = .8; su.sunPosition.value.copy(sun);
  add(new THREE.HemisphereLight(0xdfefff, 0x3a6d5a, 1.4)); const dl = new THREE.DirectionalLight(0xfff2dd, 2.2); dl.position.copy(sun).multiplyScalar(50); add(dl);
  const nrm = load('waternormals.jpg'); nrm.wrapS = nrm.wrapT = THREE.RepeatWrapping; nrm.colorSpace = THREE.NoColorSpace;
  const WU = { t: { value: 0 }, nrm: { value: nrm }, fogColor: { value: new THREE.Color(0xcfe3e6) }, sun: { value: sun.clone().normalize() } };
  const wm = new THREE.ShaderMaterial({ uniforms: WU,
    vertexShader: 'varying vec3 vW; varying float vD; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 p=viewMatrix*w; vD=-p.z; gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform float t; uniform sampler2D nrm; uniform vec3 fogColor; uniform vec3 sun; varying vec3 vW; varying float vD;
      void main(){ vec2 uv=vW.xz*.06; vec3 n1=texture2D(nrm,uv+vec2(t*.012,t*.008)).rgb*2.-1.; vec3 n2=texture2D(nrm,uv*1.9-vec2(t*.009,-t*.011)).rgb*2.-1.; vec3 n=normalize(vec3(n1.x+n2.x,6.,n1.y+n2.y));
        vec3 v=normalize(cameraPosition-vW); float fres=pow(1.-max(dot(n,v),0.),3.); vec3 deep=vec3(.03,.30,.34), shallow=vec3(.10,.50,.52), skyc=vec3(.62,.80,.86);
        vec3 c=mix(mix(deep,shallow,.5+.5*n.x),skyc,fres*.8); vec3 h=normalize(sun+v); c+=vec3(1.)*pow(max(dot(n,h),0.),180.)*.9;
        float f=1.-exp(-pow(vD*.006,2.)); gl_FragColor=vec4(mix(c,fogColor,f),1.); }` });
  const water = add(new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), wm), dt => { WU.t.value += dt; });
  water.rotation.x = -Math.PI / 2;
  // far shore: green hills and pine trees
  const grass = load('grass.jpg', 6), hill = new THREE.MeshLambertMaterial({ map: grass, color: 0x5f9a5e }), pine = new THREE.MeshLambertMaterial({ color: 0x2e5e3a });
  const shore = add(new THREE.Group(), () => { shore.position.set(cam.position.x * .5, 0, cam.position.z); });
  for (let k = 0; k < 18; k++) { const h = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), hill); h.scale.set(26 + (k % 4) * 8, 8 + (k % 3) * 4, 12); h.position.set(-170 + k * 20, -2, -125 - (k % 3) * 6); shore.add(h); }
  for (let k = 0; k < 80; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.5, 5.5 + (k % 3) * 2, 8), pine); c.position.set(-100 + k * 2.5 + Math.sin(k) * 2, 2.5, -108 + Math.cos(k * 3) * 5); shore.add(c); }
  for (const side of [-1, 1]) for (let k = 0; k < goal + 10; k += 4) { const t = add(new THREE.Mesh(new THREE.ConeGeometry(1.3, 5, 8), pine)); t.position.set(side * (26 + (k % 5) * 3), 2.2, -k * STEP.lake); }
  // lily pads with the little notch, gently bobbing
  const pm = new THREE.MeshStandardMaterial({ map: padTex(), roughness: .55, metalness: 0, side: THREE.DoubleSide });
  const petal = new THREE.MeshStandardMaterial({ color: 0xf7c3d3, roughness: .5 }), heart = new THREE.MeshStandardMaterial({ color: 0xffd65a, roughness: .5 });
  for (let k = 0; k <= goal + 6; k++) {
    const r = k === 0 ? 1.5 : 1.05 + ((k * 37) % 7) / 16, pad = add(new THREE.Mesh(new THREE.CircleGeometry(r, 48, .22, Math.PI * 2 - .44), pm));
    pad.rotation.x = -Math.PI / 2; pad.rotation.z = k * 1.9; pad.position.set(pathX(k), .06, -k * STEP.lake); const ph = k * .7;
    upd.push(() => { pad.position.y = .06 + Math.sin(performance.now() / 1100 + ph) * .03; });
    for (let j = 0; j < 2; j++) if ((k + j) % 3 === 1) { const sp = add(new THREE.Mesh(new THREE.CircleGeometry(.4 + j * .15, 24, .3, Math.PI * 2 - .6), pm)); sp.rotation.x = -Math.PI / 2; sp.rotation.z = k + j; sp.position.set(pathX(k) + (j ? 2.6 : -2.4), .05, -k * STEP.lake - 1.1); }
    if (k % 4 === 2) { // a lotus flower
      const fl = add(new THREE.Group()); fl.position.set(pathX(k) + (k % 8 ? 2.2 : -2.3), .1, -k * STEP.lake + .8);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, p = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), petal); p.scale.set(.6, 1.6, .35); p.position.set(Math.cos(a) * .1, .14, Math.sin(a) * .1); p.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); fl.add(p); }
      const h = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), heart); h.position.y = .12; fl.add(h);
    }
  }
  // splash ring where you land
  const ring = add(new THREE.Mesh(new THREE.RingGeometry(.9, 1.05, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide })), () => { const a = (performance.now() - landT) / 900; ring.material.opacity = anim >= 1 && a < 1 ? (1 - a) * .55 : 0; ring.scale.setScalar(1 + a * 1.4); ring.position.set(toX, .09, toZ); });
  ring.rotation.x = -Math.PI / 2;
  // the island with a tree at the end
  const isl = add(new THREE.Mesh(new THREE.CylinderGeometry(4, 4.6, .8, 40), new THREE.MeshLambertMaterial({ map: grass }))); isl.position.set(pathX(goal + 1.5), 0, -(goal + 1.7) * STEP.lake);
  const crown = add(new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), new THREE.MeshLambertMaterial({ color: 0x3f8a46, flatShading: true }))); crown.position.set(isl.position.x, 4, isl.position.z);
  const trunk = add(new THREE.Mesh(new THREE.CylinderGeometry(.22, .32, 3), new THREE.MeshLambertMaterial({ color: 0x6b4a2a }))); trunk.position.set(isl.position.x, 1.8, isl.position.z);
}

/* ---------- the fire bridge (video 021657) ---------- */
function buildLava() {
  scene.fog = new THREE.FogExp2(0x2a0805, .022);
  const U = { time: { value: 0 }, green: { value: 0 }, texture1: { value: load('cloud.png') }, texture2: { value: load('lavatile.jpg') }, texture3: { value: load('grass.jpg') }, uvScale: { value: new THREE.Vector2(14, 40) }, fogColor: { value: new THREE.Color(0x2a0805) } };
  [U.texture1, U.texture2, U.texture3].forEach(u => { u.value.wrapS = u.value.wrapT = THREE.RepeatWrapping; });
  const lm = new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: 'uniform vec2 uvScale; varying vec2 vUv; varying float vD; void main(){ vUv=uvScale*uv; vec4 p=modelViewMatrix*vec4(position,1.); vD=-p.z; gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform float time; uniform float green; uniform sampler2D texture1; uniform sampler2D texture2; uniform sampler2D texture3; uniform vec3 fogColor; varying vec2 vUv; varying float vD;
      void main(){ vec4 noise=texture2D(texture1,vUv); vec2 T1=vUv+vec2(1.5,-1.5)*time*.02; vec2 T2=vUv+vec2(-.5,2.)*time*.01; T1.x+=noise.x*2.; T1.y+=noise.y*2.; T2.x-=noise.y*.2; T2.y+=noise.z*.2;
        float p=texture2D(texture1,T1*2.).a; vec4 color=texture2D(texture2,T2*2.); vec4 temp=color*(vec4(p)*2.)+(color*color-.1);
        if(temp.r>1.){temp.bg+=clamp(temp.r-2.,0.,100.);} if(temp.g>1.){temp.rb+=temp.g-1.;} if(temp.b>1.){temp.rg+=temp.b-1.;}
        vec3 grass=texture2D(texture3,vUv*.5).rgb*vec3(.8,1.,.8); vec3 c=mix(temp.rgb,grass,green);
        float f=1.-exp(-pow(vD*.022,2.)); gl_FragColor=vec4(mix(c,fogColor,f),1.); }` });
  const ground = add(new THREE.Mesh(new THREE.PlaneGeometry(120, goal * STEP.lava + 200), lm), dt => { U.time.value += dt * 1.6; U.green.value = mix; U.fogColor.value.copy(scene.fog.color); });
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -1.4, -(goal * STEP.lava) / 2);
  add(new THREE.HemisphereLight(0xffb27a, 0x3a0800, 1.2));
  const glow = new THREE.PointLight(0xff5a10, 60, 30, 1.6); add(glow, () => { glow.position.set(cam.position.x, -.6, cam.position.z - 8); glow.color.setHex(0xff5a10).lerp(new THREE.Color(0xfff6e0), mix); glow.intensity = 60 - mix * 30; });
  const st = new THREE.MeshStandardMaterial({ map: stoneTex(), roughness: .95 }), torchM = new THREE.MeshBasicMaterial({ color: 0xffc061 }), glowTex = load('glow.png');
  for (let k = -3; k <= goal + 10; k++) {
    const z = -k * STEP.lava, x = pathX(k), slab = add(new THREE.Mesh(new THREE.BoxGeometry(3.2, .6, STEP.lava * .97), st)); slab.position.set(x, -.3, z); slab.rotation.y = (pathX(k + 1) - x) * -.33;
    [-1, 1].forEach(sd => { const w = add(new THREE.Mesh(new THREE.BoxGeometry(.3, .45, STEP.lava * .97), st)); w.position.set(x + sd * 1.75, .15, z); w.rotation.y = slab.rotation.y; });
    if (k % 4 === 0) [-1, 1].forEach(sd => { const p = add(new THREE.Mesh(new THREE.CylinderGeometry(.12, .16, 1.8, 8), st)); p.position.set(x + sd * 1.75, 1, z); const f = add(new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), torchM)); f.position.set(x + sd * 1.75, 2.0, z); const s = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff9a3a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); s.position.copy(f.position); const ph = k * 3 + sd; upd.push(() => { s.scale.setScalar(1.5 + Math.sin(performance.now() / 70 + ph) * .2); s.material.color.setHex(0xff9a3a).lerp(new THREE.Color(0xfff3c0), mix); }); });
  }
  const rock = new THREE.MeshStandardMaterial({ color: 0x24171c, roughness: 1, flatShading: true }), fallM = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: .9 });
  for (let k = -2; k <= goal + 14; k += 2) [-1, 1].forEach(sd => { const h = 10 + ((k * 13 + sd * 5 + 90) % 9), w = add(new THREE.Mesh(new THREE.DodecahedronGeometry(4, 1), rock)); w.scale.set(1.3, h / 4, 1.6); w.position.set(pathX(k) + sd * (13 + ((k + 40) % 4)), h / 2 - 3, -k * STEP.lava); w.rotation.set(k * .3, k, 0);
    if (k % 8 === 0) { const f = add(new THREE.Mesh(new THREE.PlaneGeometry(1.2, h + 2), fallM)); f.position.set(pathX(k) + sd * 9.2, h / 2 - 2, -k * STEP.lava); f.rotation.y = -sd * Math.PI / 2.3; } });
  upd.push(() => { rock.color.setHex(0x24171c).lerp(new THREE.Color(0x3f7048), mix); fallM.color.setHex(0xff7a1a).lerp(new THREE.Color(0x9fdcff), mix); scene.fog.color.setHex(0x2a0805).lerp(new THREE.Color(0xcfe9d8), mix); R.setClearColor(scene.fog.color); });
  const n = 500, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - .5) * 30; pos[i * 3 + 1] = Math.random() * 10; pos[i * 3 + 2] = -Math.random() * 50; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const pmat = new THREE.PointsMaterial({ color: 0xffa24a, size: .09, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const pts = add(new THREE.Points(pg, pmat), dt => { const a = pg.attributes.position.array; for (let i = 0; i < n; i++) { a[i * 3 + 1] += dt * (mix > .6 ? .25 : 1.4); if (a[i * 3 + 1] > 10) a[i * 3 + 1] = 0; } pg.attributes.position.needsUpdate = true; pts.position.set(cam.position.x, -1, cam.position.z); pmat.color.setHex(0xffa24a).lerp(new THREE.Color(0xd8ffb0), mix); });
  const gate = add(new THREE.Mesh(new THREE.TorusGeometry(2.6, .4, 16, 48, Math.PI), new THREE.MeshStandardMaterial({ color: 0xf3ead2, emissive: 0x9fe8b8, emissiveIntensity: .6 }))); gate.position.set(pathX(goal + 3), 0, -(goal + 3) * STEP.lava);
}

/* ---------- the moonlit road ---------- */
function buildNight() {
  scene.fog = new THREE.FogExp2(0x141a44, .018);
  add(new THREE.HemisphereLight(0x9fb0ff, 0x10122a, 1.1)); const moonL = new THREE.DirectionalLight(0xdfe6ff, 1.6); moonL.position.set(-20, 40, -30); add(moonL);
  const sp = new Float32Array(2400); for (let i = 0; i < 800; i++) { const a = Math.random() * Math.PI, r = 250; sp[i * 3] = Math.cos(a) * r; sp[i * 3 + 1] = 20 + Math.random() * 140; sp[i * 3 + 2] = -Math.sin(a) * r; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); const stars = add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, fog: false, sizeAttenuation: false })), () => { stars.position.set(cam.position.x, 0, cam.position.z); });
  const glowTex = load('glow.png');
  const halo = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe9b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))); halo.scale.setScalar(70);
  const moon = add(new THREE.Mesh(new THREE.SphereGeometry(6, 32, 20), new THREE.MeshBasicMaterial({ color: 0xfff2c8, fog: false })), () => { moon.position.set(cam.position.x - 30, 45, cam.position.z - 160); halo.position.copy(moon.position); });
  const road = new THREE.MeshStandardMaterial({ map: stoneTex(), color: 0x7a84b8, roughness: .9 }), line = new THREE.MeshBasicMaterial({ color: 0xeee6cc }), wall = new THREE.MeshStandardMaterial({ color: 0x4b5aa0, roughness: .9 }), dome = new THREE.MeshStandardMaterial({ color: 0xe0b860, metalness: .7, roughness: .3, emissive: 0x3a2a08 }), win = new THREE.MeshBasicMaterial({ color: 0xffcf6a });
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x3a3048 }), leafM = new THREE.MeshStandardMaterial({ color: 0x24504a, side: THREE.DoubleSide });
  for (let k = -3; k <= goal + 10; k++) {
    const z = -k * STEP.night, x = pathX(k); const r = add(new THREE.Mesh(new THREE.BoxGeometry(4, .2, STEP.night), road)); r.position.set(x, -.1, z); r.rotation.y = (pathX(k + 1) - x) * -.33;
    if (k % 2 === 0) { const l = add(new THREE.Mesh(new THREE.BoxGeometry(.12, .02, 1.1), line)); l.position.set(x, .01, z); }
    if (k % 4 === 0) [-1, 1].forEach(sd => { const h = 3.5 + ((k * 7 + sd + 30) % 3), b = add(new THREE.Mesh(new THREE.BoxGeometry(3.4, h, 3.4), wall)); b.position.set(x + sd * 7, h / 2 - .2, z); const d = add(new THREE.Mesh(new THREE.SphereGeometry(1.6, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), dome)); d.position.set(x + sd * 7, h - .2, z);
      const wd = add(new THREE.Mesh(new THREE.PlaneGeometry(.5, .8), win)); wd.position.set(x + sd * 5.28, h * .45, z); wd.rotation.y = -sd * Math.PI / 2; });
    if ((k + 30) % 6 === 3) [-1, 1].forEach(sd => { const px = x + sd * 3.6; const t = add(new THREE.Mesh(new THREE.CylinderGeometry(.09, .16, 4.5, 8), trunkM)); t.position.set(px, 2.2, z); for (let i = 0; i < 7; i++) { const lf = add(new THREE.Mesh(new THREE.PlaneGeometry(.4, 2.1), leafM)); lf.position.set(px, 4.4, z); lf.rotation.set(1.05, i * Math.PI * 2 / 7, 0, 'YXZ'); lf.translateY(.95); } });
    if ((k + 30) % 3 === 1) [-1, 1].forEach(sd => { const p = add(new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.2), trunkM)); p.position.set(x + sd * 2.4, 1, z); const s = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc66a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); s.scale.setScalar(1.2); s.position.set(x + sd * 2.4, 2.15, z); });
  }
}

/* ---------- the horse (animated three.js horse model) ---------- */
function placeHorse() {
  if (!horseGltf || world === 'lake' || horse) return;
  const model = horseGltf.scene.clone(true);
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), s = 2.2 / size.y; model.scale.setScalar(s);
  model.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (world === 'night') { o.material.vertexColors = false; o.material.color = new THREE.Color(0xf4f1ea); } else o.material.color = new THREE.Color(0xc89a78); o.material.roughness = .6; o.material.metalness = 0; o.material.needsUpdate = true; } });
  model.rotation.y = HORSE_YAW;
  horse = new THREE.Group(); horse.add(model); scene.add(horse);
  mixer = new THREE.AnimationMixer(model); const act = mixer.clipAction(horseGltf.animations[0]); act.play(); mixer.timeScale = 0; mixer.update(.01);
  const key = new THREE.DirectionalLight(world === 'night' ? 0xfff2dc : 0xffd9b0, world === 'night' ? 1.6 : 2.4); key.position.set(2, 6, 7); key.target = horse; horse.add(key);
}
let HORSE_YAW = 0; // which way the model faces; set by the test below
window.__tsbYaw = v => { HORSE_YAW = v; if (horse) horse.children[0].rotation.y = v; };

/* ---------- first-person shoes on the lake ---------- */
function buildShoes() {
  if (rider) { cam.remove(rider); rider = null; } if (world !== 'lake') return;
  rider = new THREE.Group(); const sole = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: .8 }), up = new THREE.MeshStandardMaterial({ color: 0xf7f7f2, roughness: .6 }), lace = new THREE.MeshStandardMaterial({ color: 0xcfd6e0 }), jean = new THREE.MeshStandardMaterial({ color: 0x2b3140 });
  [-.13, .13].forEach(x => { const s = new THREE.Group(); const b = new THREE.Mesh(new THREE.CapsuleGeometry(.055, .17, 6, 12), up); b.rotation.x = Math.PI / 2; s.add(b); const so = new THREE.Mesh(new THREE.BoxGeometry(.12, .025, .29), sole); so.position.y = -.05; s.add(so); const l = new THREE.Mesh(new THREE.BoxGeometry(.05, .01, .1), lace); l.position.set(0, .05, -.02); s.add(l); s.position.set(x, -.5, -1.0); s.rotation.x = .2; rider.add(s); });
  cam.add(rider);
}

/* ---------- camera, loop and API ---------- */
function place(k) { return { z: -k * STEP[world], x: pathX(k) }; }
function frame() {
  raf = requestAnimationFrame(frame);
  try { frameInner(); } catch (e) { cancelAnimationFrame(raf); raf = 0; window.dispatchEvent(new CustomEvent('tsb3d-error', { detail: e })); }
}
function frameInner() {
  const now = performance.now(), dt = Math.min(.05, clock.getDelta());
  const prev = anim; anim = Math.min(1, anim + dt / (world === 'lake' ? .5 : .8)); if (world === 'lake' && prev < 1 && anim >= 1) landT = now;
  const e = world === 'lake' ? anim : 1 - Math.pow(1 - anim, 2), z = fromZ + (toZ - fromZ) * e, x = fromX + (toX - fromX) * e;
  const p = Math.min(1, cur / goal), want = p <= .6 ? 0 : p >= 1 ? 1 : (p - .6) / .4; mix += (want - mix) * Math.min(1, dt * 2);
  if (world === 'lake') { const y = 1.6 + Math.sin(anim * Math.PI) * .85; cam.position.set(x, y, z + .3); cam.lookAt(x + (pathX(cur + 1) - x) * .4, .2, z - 7); if (rider) rider.position.y = anim < 1 ? Math.sin(anim * Math.PI) * -.08 : 0; }
  else {
    cam.position.set(x + .6, 2.9, z + 3.7); cam.lookAt(x + .1, 1.3, z - 6);
    if (horse) { horse.position.set(x, 0, z); horse.rotation.y = Math.atan2(-(pathX(cur + 1) - x), STEP[world]) * .6; }
    if (mixer) { mixer.timeScale += ((anim < 1 ? 1.25 : 0) - mixer.timeScale) * Math.min(1, dt * 6); mixer.update(dt); }
  }
  upd.forEach(f => f(dt));
  R.render(scene, cam);
}
function clear() { objs.forEach(o => { scene.remove(o); o.geometry && o.geometry.dispose(); }); objs = []; upd = []; mix = 0; if (horse) { scene.remove(horse); horse = null; mixer = null; } }
function build() {
  clear(); scene.background = null; R.setClearColor(world === 'night' ? 0x0b1033 : 0x000000); R.toneMappingExposure = world === 'lake' ? .8 : .9; ({ lake: buildLake, lava: buildLava, night: buildNight })[world]();
  const p = place(cur); fromZ = toZ = p.z; fromX = toX = p.x; anim = 1; buildShoes();
  if (world !== 'lake') { if (horseGltf) placeHorse(); else horseReady.then(() => { if (world !== 'lake') placeHorse(); }); }
}
function mount(parent, w, count, target) {
  if (!R) { R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .9; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(60, 1, .05, 5000); scene.add(cam); R.domElement.className = 'tsb-3d'; }
  if (R.domElement.parentNode !== parent) parent.appendChild(R.domElement);
  const wd = Math.min(parent.clientWidth || 360, 460), ht = Math.round(wd * 1.3); R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.setSize(wd, ht); cam.aspect = wd / ht; cam.updateProjectionMatrix();
  const g = Math.max(1, Math.min(target || 100, 1000)), c = Math.min(count || 0, g);
  if (w !== world || g !== goal) { world = w; goal = g; cur = c; build(); } else step(c, g, false);
  if (!raf) { clock.getDelta(); raf = requestAnimationFrame(frame); }
}
function unmount() { if (raf) cancelAnimationFrame(raf); raf = 0; if (R && R.domElement.parentNode) R.domElement.remove(); }
function step(count, target, animate = true) {
  if (target && Math.min(target, 1000) !== goal) { goal = Math.min(target, 1000); cur = Math.min(count, goal); build(); return; }
  const k = Math.min(count, goal), p = place(k); if (k === cur) return;
  if (!animate || k < cur) { cur = k; fromZ = toZ = p.z; fromX = toX = p.x; anim = 1; return; }
  const q = place(cur); fromZ = q.z; fromX = q.x; toZ = p.z; toX = p.x; cur = k; anim = 0;
}
window.TSB3D = { mount, unmount, step };
