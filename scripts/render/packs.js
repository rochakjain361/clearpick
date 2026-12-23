// Draws the five sunscreen packs in 3D. Run once by render.cjs, which saves transparent images; the app never loads three.js.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
const W = 720, H = 1100;
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1); renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.8;
document.body.append(renderer.domElement);
const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;

function label(draw, w = 2048, h = 1024) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
  draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
const mat = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, ...o });
const lathe = (pts, m, seg = 128) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), m);
/** Cylinder with softly rounded edges. */
const can = (r, h, m, b = 0.06) => { const p = [[0, 0]]; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push([r - b + Math.sin(a) * b, b - Math.cos(a) * b]); } for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push([r - b + Math.cos(a) * b, h - b + Math.sin(a) * b]); } p.push([0, h]); return lathe(p, m); };
const wrap = (r, h, tex, extra = {}) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 128, 1, true, -Math.PI, Math.PI * 2), mat({ map: tex, transparent: true, ...extra })); return m; };
const F = 'Inter, "Helvetica Neue", Arial, sans-serif';
const spf = (g, x, y, ink, s = 1) => { g.fillStyle = ink; g.textAlign = 'center'; g.font = `600 ${64 * s}px ${F}`; g.fillText('SPF', x, y); g.font = `700 ${230 * s}px ${F}`; g.fillText('50', x, y + 205 * s); };

/** Squeeze tube: round at the cap, flat at the crimp. */
function tube({ body, cap, art, r = 0.95, h = 3.5 }) {
  const g = new THREE.Group(), n = 128, k = 60, pos = [], uv = [], ix = [];
  for (let j = 0; j <= k; j++) { const t = j / k, e = t ** 2.2; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2 - Math.PI; const rx = r * (1 + 0.2 * e), rz = r * (1 - e * 0.965); pos.push(Math.sin(a) * rx, t * h, Math.cos(a) * rz); uv.push(i / n, t); } }
  for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals();
  const tubeMesh = new THREE.Mesh(geo, mat({ map: label(art), side: THREE.DoubleSide, roughness: 0.38 })); tubeMesh.position.y = 0.95; g.add(tubeMesh);
  const crimp = new THREE.Mesh(new RoundedBoxGeometry(r * 2.4, 0.3, 0.07, 4, 0.03), mat({ color: body })); crimp.position.y = 0.95 + h + 0.1; g.add(crimp);
  const c = can(r * 0.93, 0.92, mat({ color: cap, roughness: 0.22 })); g.add(c); return g;
}
const packs = {
  P1() { return tube({ body: '#1f6b4f', cap: '#f3efe4', art(g, w, h) {
    const l = g.createLinearGradient(0, h, 0, 0); l.addColorStop(0, '#2a8a65'); l.addColorStop(1, '#175540'); g.fillStyle = l; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h * 0.27); g.fillStyle = '#d9f27e'; g.beginPath(); g.moveTo(0, -92); g.bezierCurveTo(78, -20, 66, 78, 0, 84); g.bezierCurveTo(-66, 78, -78, -20, 0, -92); g.fill(); g.strokeStyle = '#1b5e46'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 82); g.quadraticCurveTo(-8, 20, 6, -40); g.stroke(); g.restore();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `700 112px ${F}`; g.fillText('Dewleaf', w / 2, h * 0.52); g.font = `500 44px ${F}`; g.fillText('Daily Sunscreen', w / 2, h * 0.59); g.font = `700 74px ${F}`; g.fillStyle = '#d9f27e'; g.fillText('SPF 50', w / 2, h * 0.76); } }); },
  P2() { const g = new THREE.Group(); g.add(can(0.98, 3.3, mat({ color: '#f39a2d', roughness: 0.5, clearcoat: 0.2 }), 0.16));
    const t = wrap(0.985, 2.7, label((c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#fff3df'; c.beginPath(); c.arc(w / 2, h * 0.5, 260, 0, 7); c.fill(); spf(c, w / 2, h * 0.41, '#a24e05', 0.95); }, 2048, 893)); t.position.y = 1.65; g.add(t);
    const n = can(0.42, 0.3, mat({ color: '#fff3df' })); n.position.y = 3.28; g.add(n); const top = can(0.6, 0.95, mat({ color: '#fff3df', roughness: 0.25 }), 0.1); top.position.y = 3.5; g.add(top); return g; },
  P3() { const g = new THREE.Group(); g.add(can(1.0, 3.0, mat({ color: '#4fc3e8', transmission: 0.35, thickness: 1.2, roughness: 0.12, ior: 1.35 }), 0.3));
    const t = wrap(1.008, 2.1, label((c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 16; for (let i = 0; i < 3; i++) { c.beginPath(); for (let x = -260; x <= 260; x += 6) c.lineTo(w / 2 + x, h * (0.80 + i * 0.06) + Math.sin(x / 42) * 16); c.stroke(); } spf(c, w / 2, h * 0.28, '#ffffff', 1.05); }, 2048, 680)); t.position.y = 1.5; g.add(t);
    const n = can(0.36, 0.35, mat({ color: '#fff' })); n.position.y = 2.95; g.add(n); const stem = can(0.13, 0.55, mat({ color: '#fff' }), 0.03); stem.position.y = 3.25; g.add(stem);
    const head = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.3, 0.62, 6, 0.12), mat({ color: '#fff' })); head.position.y = 3.9; g.add(head); const sp = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.62, 8, 24), mat({ color: '#fff' })); sp.rotation.z = Math.PI / 2 - 0.12; sp.position.set(-0.5, 3.87, 0.1); g.add(sp); return g; },
  P4() { return tube({ body: '#ece4dc', cap: '#c98f7a', r: 0.9, h: 3.2, art(g, w, h) { g.fillStyle = '#efe7df'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9a28e'; g.fillRect(0, h * 0.86, w, h * 0.14); g.fillStyle = '#7b4a3b'; g.textAlign = 'center'; g.font = `600 64px ${F}`; g.fillText('SPF', w / 2, h * 0.4); g.font = `700 230px ${F}`; g.fillText('40', w / 2, h * 0.61); } }); },
  P5() { const g = new THREE.Group(); const b = new THREE.Mesh(new RoundedBoxGeometry(2.05, 3.0, 0.95, 10, 0.38), mat({ color: '#e5484d', roughness: 0.4 })); b.position.y = 1.5; g.add(b);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.1), new THREE.MeshPhysicalMaterial({ transparent: true, roughness: 0.4, map: label((c, w, h) => { c.clearRect(0, 0, w, h); spf(c, w / 2, h * 0.36, '#fff', 1.15); c.fillStyle = '#ffd7d2'; for (let i = 0; i < 3; i++) c.fillRect(w / 2 - 210 + i * 40, h * 0.78 + i * 48, 420 - i * 80, 20); }, 1000, 1236) })); f.position.set(0, 1.5, 0.485); g.add(f);
    const c = can(0.62, 0.95, mat({ color: '#2b2f3a', roughness: 0.3 }), 0.12); c.position.y = 2.96; g.add(c); return g; },
};
window.draw = id => {
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.62;
  const key = new THREE.DirectionalLight('#fff', 2.6); key.position.set(-4, 7, 6); scene.add(key); const rim = new THREE.DirectionalLight('#cfe0ff', 2.2); rim.position.set(5, 4, -4); scene.add(rim);
  const g = packs[id](); g.rotation.y = id === 'P5' ? -0.22 : -0.1; scene.add(g);
  const cam = new THREE.PerspectiveCamera(18, W / H, 0.1, 100); cam.position.set(0, 3.1, 18.2); cam.lookAt(0, 2.52, 0);
  renderer.setClearColor(0, 0); renderer.render(scene, cam); return true;
};
window.ready = true;

// ---------- The store: five lit niches, a glossy floor, and an area light built from many jittered shadow passes ----------
const X = [-6.4, -3.2, 0, 3.2, 6.4], IDS = ['P1', 'P2', 'P3', 'P4', 'P5'], GLOW = { P1: '#e4ff7a', P2: '#ffc46b', P3: '#8be4ff', P4: '#ffe3d0', P5: '#ff9d98' };
function store(lit) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0a1f66'); scene.environment = env; scene.environmentIntensity = 0.28; scene.fog = new THREE.Fog('#081849', 34, 62);
  const wallM = new THREE.MeshStandardMaterial({ color: '#1c49d6', roughness: 0.75 }), inM = new THREE.MeshStandardMaterial({ color: '#3f72f5', roughness: 0.8, side: THREE.DoubleSide });
  const shape = new THREE.Shape(); shape.moveTo(-60, 0); shape.lineTo(60, 0); shape.lineTo(60, 26); shape.lineTo(-60, 26); shape.closePath();
  const arch = (x, r = 1.32, h = 4.3) => { const p = new THREE.Path(); p.moveTo(x - r, 0.9); p.lineTo(x - r, h); p.absarc(x, h, r, Math.PI, 0, true); p.lineTo(x + r, 0.9); p.closePath(); return p; };
  X.forEach(x => shape.holes.push(arch(x)));
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 1.9, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 48 }), wallM); wall.position.z = -1.9; wall.castShadow = wall.receiveShadow = true; scene.add(wall);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(120, 26), inM); back.position.set(0, 13, -1.85); back.receiveShadow = true; scene.add(back);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 50), new THREE.MeshStandardMaterial({ color: '#123096', roughness: 0.42, metalness: 0.1 })); floor.rotation.x = -Math.PI / 2; floor.position.z = 22; floor.receiveShadow = true; scene.add(floor);
  const step = new THREE.Mesh(new RoundedBoxGeometry(120, 0.5, 2.2, 4, 0.1), new THREE.MeshStandardMaterial({ color: '#2a5cf0', roughness: 0.55 })); step.position.set(0, 0.2, 0.7); step.castShadow = step.receiveShadow = true; scene.add(step);
  IDS.forEach((id, i) => { const on = lit === id;
    const g = packs[id](); g.scale.setScalar(0.74); g.position.set(X[i], 1.0, -0.62); g.rotation.y = -X[i] * 0.03 - 0.08; g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); scene.add(g);
    const glow = new THREE.PointLight(on ? GLOW[id] : '#9dbbff', on ? 17 : 7, 9, 1.8); glow.position.set(X[i], 4.9, on ? -0.9 : 0.1); scene.add(glow);
    if (on) { const s = new THREE.SpotLight(GLOW[id], 760, 26, 0.23, 0.7, 1.7); s.position.set(X[i], 12.5, 9); s.target.position.set(X[i], 0.6, 3.6); scene.add(s, s.target); } });
  scene.add(new THREE.HemisphereLight('#c9d8ff', '#0b1f5c', 0.75));
  return scene;
}
const VIEWS = { panel: { w: 1500, h: 930, x: 0, fov: 22.4 }, hero: { w: 2560, h: 1080, x: -6.3, fov: 24.5 } };
const camera = v => { const c = new THREE.PerspectiveCamera(v.fov, v.w / v.h, 0.1, 200); c.position.set(v.x * 0.92, 7.6, 27.5); c.lookAt(v.x, 2.3, 0); c.updateMatrixWorld(); return c; };
window.scene = (view, lit, passes) => {
  const v = VIEWS[view], s = store(lit), cam = camera(v); renderer.setSize(v.w, v.h); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const key = new THREE.DirectionalLight('#fff4e2', 2.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -22, right: 14, top: 14, bottom: -10, far: 60 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; s.add(key);
  const acc = new Float32Array(v.w * v.h * 4), px = new Uint8Array(v.w * v.h * 4), gl = renderer.getContext();
  for (let i = 0; i < passes; i++) { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / passes) * 3.2; key.position.set(-9 + Math.cos(a) * r, 16 + Math.sin(a) * r, 15 + Math.cos(a * 1.7) * r * 0.5); cam.setViewOffset(v.w, v.h, (i * 0.618) % 1 - 0.5, (i * 0.382) % 1 - 0.5, v.w, v.h); renderer.render(s, cam); gl.readPixels(0, 0, v.w, v.h, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let k = 0; k < px.length; k++) acc[k] += px[k]; }
  const c = Object.assign(document.createElement('canvas'), { width: v.w, height: v.h }), g = c.getContext('2d'), im = g.createImageData(v.w, v.h);
  for (let y = 0; y < v.h; y++) for (let x = 0; x < v.w * 4; x++) im.data[(v.h - 1 - y) * v.w * 4 + x] = acc[y * v.w * 4 + x] / passes;
  g.putImageData(im, 0, 0); return c.toDataURL('image/png');
};
/** Where shoppers stand, as percentages of the image, taken from the same camera. h is a figure's height. */
window.spots = view => { const v = VIEWS[view], c = camera(v), at = (x, z) => { const p = new THREE.Vector3(x, 0, z).project(c), q = new THREE.Vector3(x, 1.75, z).project(c); const r = n => Math.round(n * 1000) / 10; return { x: r((p.x + 1) / 2), y: r((1 - p.y) / 2), h: r((q.y - p.y) / 2) }; };
  const crowd = [[0, 3.1], [-0.85, 3.4], [0.85, 3.4], [-0.42, 4.3], [0.46, 4.4], [-1.2, 4.7], [1.2, 4.8], [0.02, 5.5], [-0.82, 5.8], [0.84, 5.9]];
  return { niches: Object.fromEntries(IDS.map((id, i) => [id, crowd.map(([dx, z]) => at(X[i] + dx, z))])), wait: Array.from({ length: 10 }, (_, i) => at(-6.3 + i * 1.4, 8.4 + (i % 2) * 0.35)), labels: Object.fromEntries(IDS.map((id, i) => [id, (() => { const p = new THREE.Vector3(X[i], 5.95, 0).project(c); return { x: Math.round((p.x + 1) * 500) / 10, y: Math.round((1 - p.y) * 500) / 10 }; })()])) }; };

const SKIN = ['#5b3420', '#8a5434', '#6f4029', '#a8683f', '#4a2a1a', '#93603f', '#7a4a2e', '#b9794c', '#643a24', '#85502f'], CLOTH = ['#ff7a59', '#ffd166', '#f4f1ea', '#e85d9e', '#38c6a5', '#ff9f43', '#b8c7ff', '#e5484d', '#9be15d', '#c9a2ff'], PANTS = ['#1d2748', '#33406e', '#5b2e3d', '#22303a', '#3b2b57'];
window.person = i => {
  const s = new THREE.Scene(); s.environment = env; s.environmentIntensity = 0.55; const k = new THREE.DirectionalLight('#fff4e2', 3); k.position.set(-4, 7, 6); const r = new THREE.DirectionalLight('#a9c1ff', 2.4); r.position.set(5, 3, -3); s.add(k, r);
  const m = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.55, clearcoat: 0.25 }), g = new THREE.Group(), add = (geo, c, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m(c)); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); return o; };
  const skin = SKIN[i], cloth = CLOTH[i], pants = PANTS[i % 5], skirt = i % 3 === 1;
  add(new THREE.CapsuleGeometry(0.1, 0.42, 8, 20), pants, -0.13, 0.33, 0); add(new THREE.CapsuleGeometry(0.1, 0.42, 8, 20), pants, 0.13, 0.33, 0); add(new RoundedBoxGeometry(0.2, 0.11, 0.32, 5, 0.05), '#f7f7f2', -0.13, 0.06, -0.04); add(new RoundedBoxGeometry(0.2, 0.11, 0.32, 5, 0.05), '#f7f7f2', 0.13, 0.06, -0.04);
  const torso = skirt ? [[0, 0.42], [0.37, 0.42], [0.39, 0.46], [0.27, 0.95], [0.25, 1.12], [0.15, 1.24], [0, 1.26]] : [[0, 0.55], [0.26, 0.55], [0.3, 0.6], [0.29, 1.0], [0.25, 1.15], [0.14, 1.25], [0, 1.27]];
  g.add(lathe(new THREE.SplineCurve(torso.map(p => new THREE.Vector2(...p))).getPoints(40).map(p => [Math.max(0, p.x), p.y]), m(cloth), 48));
  add(new THREE.CapsuleGeometry(0.075, 0.42, 8, 20), cloth, -0.33, 0.93, 0, 0, -0.22); add(new THREE.CapsuleGeometry(0.075, 0.42, 8, 20), cloth, 0.33, 0.93, 0, 0, 0.22); add(new THREE.SphereGeometry(0.085, 24, 16), skin, -0.4, 0.66, 0); add(new THREE.SphereGeometry(0.085, 24, 16), skin, 0.4, 0.66, 0);
  add(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 24), skin, 0, 1.3, 0); add(new THREE.SphereGeometry(0.23, 40, 32), skin, 0, 1.53, 0);
  const hair = i % 4 === 2 ? '#3a2418' : '#15100e'; const h = new THREE.Mesh(new THREE.SphereGeometry(0.25, 40, 32, 0, Math.PI * 2, 0, Math.PI * 0.62), m(hair)); h.position.set(0, 1.55, 0.02); h.rotation.x = 0.45; g.add(h);
  if (i % 3 === 1) add(new THREE.CapsuleGeometry(0.15, 0.34, 8, 24), hair, 0, 1.33, 0.17); if (i % 3 === 2) add(new THREE.SphereGeometry(0.12, 24, 20), hair, 0, 1.75, 0.16);
  if (i % 2 === 0) { add(new RoundedBoxGeometry(0.3, 0.32, 0.12, 4, 0.03), '#fff3df', 0.44, 0.46, 0.02); const t = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 8, 24, Math.PI), m('#fff3df')); t.position.set(0.44, 0.62, 0.02); g.add(t); }
  g.rotation.y = 0.35 - (i % 5) * 0.17; s.add(g); renderer.shadowMap.enabled = false; renderer.setSize(260, 420);
  const c = new THREE.PerspectiveCamera(15, 260 / 420, 0.1, 50); c.position.set(0, 2.3, 7.6); c.lookAt(0, 0.9, 0); renderer.setClearColor(0, 0); renderer.render(s, c); return renderer.domElement.toDataURL('image/png');
};
