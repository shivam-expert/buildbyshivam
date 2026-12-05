// Live 3D arena seat map: a camera flies from the stage, over the rig, into the exact seat you'd buy.
// Full-screen WebGL arena with hazy pink light, LED ribbon boards, a suite ring and stage beams.
//
// Ported from a three r128 prototype (CDN globals) to the project's three r180 modules.
// To keep the look close on r180:
//  - colour management is switched off while the scene is mounted (r128 used hex colours as-is),
//    and the output stays linear like r128's default,
//  - post-processing reproduces r128's tone-mapping order (see the composer setup below),
//  - r155+ dropped legacy lighting: the hemisphere light is scaled by PI, and point/spot lights use
//    decay 0 (the distance cutoff still fades them out) with intensity scaled to roughly match
//    r128's falloff at the distances that matter.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

const BRAND = "BUILDBYSHIVAM", HANDLE = "@buildbyshivam";
const TIERS = {
  floor: { name: "Floor", price: 345, col: 0x3a3640, dot: "#b9adc2" },
  lower: { name: "Lower level", price: 145, col: 0x2c2c34, dot: "#8d93a8" },
  suite: { name: "Suite level", price: 560, col: 0xb5401e, dot: "#ff6a3d" },
  upper: { name: "Upper level", price: 85, col: 0x303038, dot: "#a8a8b6" },
};
const PI = Math.PI;
// r128 → r180 light conversion factors (see header): PI × (legacy falloff ÷ new falloff) at a typical distance.
const K_WASH = PI * 0.6, K_STROBE = PI * 0.68, K_HOUSE = PI * 0.8, K_SPOT = PI * 0.52;

/**
 * Builds the arena inside `root` (the .live3d element from ./index.jsx). Every element it drives is
 * found by its data-l3d attribute. fonts = { disp, sans } are CSS font-family lists for canvas text.
 * Returns { dispose }, or null if WebGL is unavailable.
 */
export function createLiveScene({ root, fonts }) {
  const $ = (id) => root.querySelector(`[data-l3d="${id}"]`);
  const canvas = $("canvas");
  const DISP = fonts.disp, SANS = fonts.sans;

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); } catch { return null; }

  const prevCM = THREE.ColorManagement.enabled;
  THREE.ColorManagement.enabled = false;
  let disposed = false, raf = 0;
  const timers = new Set();
  const later = (f, ms) => { const id = setTimeout(() => { timers.delete(id); f(); }, ms); timers.add(id); return id; };
  const cancel = (id) => { clearTimeout(id); timers.delete(id); };

  const STAGE = new THREE.Vector3(30, 7, 0), PERF = new THREE.Vector3(26.6, 2, 0);
  let filter = null;
  $("chips").innerHTML = Object.entries(TIERS).map(([k, t]) => `<button type="button" class="chip" data-k="${k}" aria-pressed="false"><i style="background:${t.dot}"></i>${t.name} <span>$${t.price}</span></button>`).join("");

  // renderer, scene, bloom
  const DPR = Math.min(devicePixelRatio, 1.6);
  renderer.setPixelRatio(DPR);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const BG_FAR = new THREE.Color(0x020104), BG_NEAR = new THREE.Color(0x0c0512), FOGC = new THREE.Color(0x24102e);
  scene.background = BG_FAR.clone();
  scene.fog = new THREE.FogExp2(FOGC.getHex(), 0.002);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 900);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false; controls.enabled = false;
  // r128 pipeline, reproduced: materials were tone-mapped straight into the composer's 8-bit target,
  // bloom was added on top, and the bloom pass's copy to screen was tone-mapped once more. r180 only
  // tone-maps when drawing to the screen (or an XR target), so the composer's targets carry the XR flag,
  // which here only switches tone mapping on (their texture colour space stays linear).
  let composer = null;
  const toneMapTargets = () => {
    if (!composer) return;
    for (const rt of [composer.renderTarget1, composer.renderTarget2]) { rt.isXRRenderTarget = true; rt.texture.colorSpace = THREE.LinearSRGBColorSpace; }
  };
  try {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType }));
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 1.1, 0.55, 0.55));
    toneMapTargets();
  } catch { composer = null; renderer.outputColorSpace = THREE.SRGBColorSpace; }

  // house lights down: only spill from the stage
  scene.add(new THREE.HemisphereLight(0x8a7aa8, 0x07040a, 0.38 * PI));
  const washA = new THREE.PointLight(0xff2fd0, 3 * K_WASH, 120, 0); washA.position.set(20, 16, -10); scene.add(washA);
  const washB = new THREE.PointLight(0x3b6bff, 3 * K_WASH, 120, 0); washB.position.set(20, 16, 10); scene.add(washB);
  const strobe = new THREE.PointLight(0xffffff, 0, 140, 0); strobe.position.set(26, 22, 0); scene.add(strobe);
  const house = new THREE.PointLight(0xffb98a, 0.5 * K_HOUSE, 200, 0); house.position.set(-30, 36, 0); scene.add(house);

  // stadium shape: superellipse, stage at +x end
  const A0 = 36, B0 = 22, EXP = 2 / 3.2, GAP = 0.62;
  const sg = (v) => (v < 0 ? -1 : 1);
  const se = (d, t, y) => { const c = Math.cos(t), s = Math.sin(t); return new THREE.Vector3((A0 + d) * sg(c) * Math.pow(Math.abs(c), EXP), y, (B0 + d) * sg(s) * Math.pow(Math.abs(s), EXP)); };
  const tang = (d, t) => { const a = se(d, t - 1e-3, 0), b = se(d, t + 1e-3, 0); return b.sub(a).divideScalar(2e-3); };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const inArc = (t) => Math.abs(wrap(t)) > GAP;
  const TA = GAP, TB = 2 * PI - GAP, DS = THREE.DoubleSide;

  /* Strip-mesh builder: bands swept along the superellipse between two (offset, height) edges. */
  class Builder {
    constructor() { this.p = []; this.u = []; this.i = []; }
    band(d0, y0, d1, y1, ta, tb, seg, uLen) {
      const base = this.p.length / 3; let acc = 0, prev = null;
      for (let k = 0; k <= seg; k++) {
        const t = ta + ((tb - ta) * k) / seg; const a = se(d0, t, y0), b = se(d1, t, y1);
        if (prev) acc += a.distanceTo(prev); prev = a; const u = uLen ? acc / uLen : k / seg;
        this.p.push(a.x, a.y, a.z, b.x, b.y, b.z); this.u.push(u, 0, u, 1);
        if (k < seg) { const q = base + k * 2; this.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      }
      return this;
    }
    mesh(mat) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2));
      g.setIndex(this.i); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); scene.add(m); return m;
    }
  }
  const concrete = new THREE.MeshStandardMaterial({ color: 0x2f2830, roughness: 0.95, side: DS });
  const darkWall = new THREE.MeshStandardMaterial({ color: 0x0f0b12, roughness: 0.85, side: DS });

  const LOW = { d: 2, y: 0.9, rows: 16, dep: 0.95, rise: 0.5 }, UP = { d: 24.8, y: 15, rows: 16, dep: 1.05, rise: 0.78 };
  const steps = new Builder();
  [LOW, UP].forEach((T) => { for (let r = 0; r < T.rows; r++) { const d = T.d + r * T.dep - 0.45, y = T.y + r * T.rise; steps.band(d, y, d + T.dep, y, TA, TB, 140).band(d + T.dep, y, d + T.dep, y + T.rise, TA, TB, 140); } });
  steps.band(18, 10, 24, 10, 0, 2 * PI, 220).band(19.6, 10, 19.6, 10.4, TA, TB, 140).band(19.6, 10.4, 24, 10.4, TA, TB, 140);
  steps.mesh(concrete);
  new Builder().band(LOW.d - 0.5, 0, LOW.d - 0.5, LOW.y, 0, 2 * PI, 220).band(42.4, 15, 43, 40, 0, 2 * PI, 220).band(23, 10.4, 23, 13.6, TA, TB, 140).mesh(darkWall);
  const fpts = []; for (let k = 0; k < 160; k++) { const p = se(LOW.d - 0.5, (k / 160) * 2 * PI, 0); fpts.push(new THREE.Vector2(p.x, -p.z)); }
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(fpts)), new THREE.MeshStandardMaterial({ color: 0x2a2430, roughness: 0.9, metalness: 0.1 }));
  floor.rotation.x = -PI / 2; scene.add(floor);
  const glassTex = (() => {
    const c = document.createElement("canvas"); c.width = 512; c.height = 32; const x = c.getContext("2d");
    for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? "#140c12" : "#ff9a66"; x.globalAlpha = i % 2 ? 1 : 0.4; x.fillRect(i * 32 + 2, 4, 28, 24); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
  })();
  new Builder().band(22.9, 10.8, 22.9, 13.2, TA, TB, 140, 30).mesh(new THREE.MeshBasicMaterial({ map: glassTex, side: DS }));

  // LED ribbon boards
  function ribbonTex(segs) {
    const W = 4096, H = 96, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, "#1c0b3c"); g.addColorStop(0.5, "#58186f"); g.addColorStop(1, "#1c0b3c"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = "#ff3fa8"; x.fillRect(0, 0, W, 4); x.fillRect(0, H - 4, W, 4); x.textBaseline = "middle"; let px = 30, i = 0;
    while (px < W) {
      const [lab, price] = segs[i++ % segs.length];
      x.font = `800 44px ${SANS}`; x.fillStyle = "#fff"; x.fillText(lab, px, 50); px += x.measureText(lab).width + 18;
      if (price) { x.font = `800 40px ${SANS}`; x.fillStyle = "#ff6fbf"; x.fillText(price, px, 50); px += x.measureText(price).width + 18; }
      x.fillStyle = "#ff6fbf"; x.fillText("·", px, 48); px += 46;
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  }
  const ribbons = [];
  function ribbon(d, y, h, segs, ta = 0, tb = 2 * PI) {
    const m = new THREE.MeshBasicMaterial({ map: ribbonTex(segs), side: DS, toneMapped: false, color: 0xb0b0b0 });
    m.userData.segs = segs;
    new Builder().band(d, y, d, y + h, ta, tb, 260, h * 42.7).mesh(m); ribbons.push(m);
  }
  const LIVE = [BRAND + "  LIVE"];
  ribbon(LOW.d - 0.55, 0, 0.9, [["FLOOR", "FROM $345"], LIVE], TA, TB);
  ribbon(17.9, 8.4, 1.5, [["LOWER LEVEL", "FROM $145"], LIVE]);
  ribbon(23.9, 13.6, 1.5, [["SUITE LEVEL", "FROM $560"], LIVE]);
  ribbon(42.35, 28.6, 1.6, [["UPPER LEVEL", "FROM $85"], LIVE]);

  // roof: dark steel lattice, house lights out
  const ceil = new THREE.Group(); scene.add(ceil);
  {
    const cp = []; for (let k = 0; k < 160; k++) { const p = se(43, (k / 160) * 2 * PI, 0); cp.push(new THREE.Vector2(p.x, -p.z)); }
    const cm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(cp)), darkWall); cm.rotation.x = -PI / 2; cm.position.y = 41; ceil.add(cm);
    const lp = [], inside = (x, z) => Math.pow(Math.abs(x) / 79, 3.2) + Math.pow(Math.abs(z) / 65, 3.2) < 1;
    for (let x = -78; x <= 78; x += 6) for (let z = -64; z < 64; z += 2) if (inside(x, z) && inside(x, z + 2)) lp.push(x, 39.5, z, x, 39.5, z + 2);
    for (let z = -62; z <= 62; z += 6) for (let x = -78; x < 78; x += 2) if (inside(x, z) && inside(x + 2, z)) lp.push(x, 39.5, z, x + 2, 39.5, z);
    const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3));
    ceil.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x3a3240 })));
  }

  // stage
  const dark = new THREE.MeshStandardMaterial({ color: 0x17131a, roughness: 0.5, metalness: 0.4 });
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xff5fd0, toneMapped: false });
  const box = (w, h, d, x, y, z, m, parent = scene) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };
  box(9, 2, 28, 30, 1, 0, dark); box(0.12, 0.12, 28, 25.5, 2.02, 0, edgeMat); box(5, 0.6, 10, 31, 2.3, 0, dark);
  box(20, 1.3, 3, 15.5, 0.65, 0, dark); box(20, 0.08, 0.1, 15.5, 1.32, 1.5, edgeMat); box(20, 0.08, 0.1, 15.5, 1.32, -1.5, edgeMat);
  const bst = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 1.3, 56), dark); bst.position.set(4, 0.65, 0); scene.add(bst);
  const bsr = new THREE.Mesh(new THREE.TorusGeometry(4, 0.07, 8, 72), edgeMat); bsr.rotation.x = PI / 2; bsr.position.set(4, 1.32, 0); scene.add(bsr);
  box(4, 2.2, 6, -14, 1.1, 0, dark); box(9, 0.1, 0.1, 25.4, 0.3, 0, edgeMat);
  [-1, 1].forEach((s) => { box(2, 1.6, 2, 28, 2.8, s * 9, dark); box(2, 1.6, 2, 28, 2.8, s * 11.5, dark); }); // speaker stacks

  // animated LED screens
  const pal = [new THREE.Color(0xff2fd0), new THREE.Color(0x3b6bff), new THREE.Color(0xffa63b), new THREE.Color(0x22e0ff), new THREE.Color(0x9b3bff)];
  const scrA = document.createElement("canvas"); scrA.width = 1024; scrA.height = 512;
  const scrB = document.createElement("canvas"); scrB.width = 384; scrB.height = 640;
  const ctxA = scrA.getContext("2d"), ctxB = scrB.getContext("2d");
  const texA = new THREE.CanvasTexture(scrA), texB = new THREE.CanvasTexture(scrB);
  const css = (c) => "#" + c.getHexString();
  function drawScreens(t, beat, c1, c2) {
    let x = ctxA, W = 1024, H = 512; const kick = Math.exp(-(beat % 1) * 5);
    let g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, css(c2)); g.addColorStop(1, css(c1)); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(0, 0, W, H);
    x.strokeStyle = `rgba(255,255,255,${0.25 + kick * 0.4})`; x.lineWidth = 6;
    for (let r = 0; r < 7; r++) { const rr = ((t * 60 + r * 70) % 490) + 20; x.beginPath(); x.arc(W / 2, H * 0.5, rr, 0, 7); x.stroke(); }
    x.fillStyle = "#fff";
    for (let i = 0; i < 64; i++) { const v = (Math.sin(t * 7 + i * 0.7) * 0.5 + 0.5) * (Math.sin(t * 2.1 + i * 0.21) * 0.5 + 0.5) * (0.5 + kick * 0.6); const bh = 10 + v * 150; x.globalAlpha = 0.85; x.fillRect(i * 16 + 3, H - bh, 10, bh); }
    x.globalAlpha = 1;
    x.textAlign = "center"; x.textBaseline = "middle"; x.shadowColor = "#fff"; x.shadowBlur = 30 * kick + 8;
    let fs = 150; x.font = `800 ${fs}px ${DISP}`; const w = x.measureText(BRAND).width; if (w > 900) { fs = (fs * 900) / w; x.font = `800 ${fs}px ${DISP}`; }
    x.fillText(BRAND, W / 2, H * 0.42); x.shadowBlur = 0; x.font = `700 36px ${SANS}`; x.fillText("L I V E   I N   C O N C E R T", W / 2, H * 0.62);
    x = ctxB; W = 384; H = 640; g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, css(c1)); g.addColorStop(1, css(c2)); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(0,0,0,.3)"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `800 150px ${DISP}`; x.shadowColor = "#fff"; x.shadowBlur = 20 * kick; x.fillText("LIVE", W / 2, 190); x.shadowBlur = 0;
    x.font = `800 34px ${SANS}`; x.fillText(HANDLE, W / 2, 300);
    for (let i = 0; i < 24; i++) { const v = (Math.sin(t * 6 + i) * 0.5 + 0.5) * (0.4 + kick * 0.6); const bw = 20 + v * 300; x.globalAlpha = 0.8; x.fillRect(W / 2 - bw / 2, 380 + i * 10, bw, 6); }
    x.globalAlpha = 1;
    texA.needsUpdate = texB.needsUpdate = true;
  }
  function screen(w, h, x, y, z, ry, tex) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    s.position.set(x, y, z); s.rotation.y = ry; scene.add(s);
    box(0.5, h + 0.6, w + 0.6, x + 0.3, y, z, dark).rotation.y = ry + PI / 2;
  }
  screen(22, 11, 34.3, 9.2, 0, -PI / 2, texA);
  screen(5.5, 9, 32.5, 9.5, -16.5, -PI / 2 + 0.35, texB); screen(5.5, 9, 32.5, 9.5, 16.5, -PI / 2 - 0.35, texB);
  box(1, 1, 34, 28, 21, 0, dark); box(1, 1, 34, 22.5, 20, 0, dark); box(6.5, 1, 1, 25, 20.5, -16.5, dark); box(6.5, 1, 1, 25, 20.5, 16.5, dark);

  // moving-head beams, two colour groups
  const beamA = new THREE.MeshBasicMaterial({ color: 0xff2fd0, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: DS, fog: false, toneMapped: false });
  const beamB = beamA.clone();
  const beams = [], UPV = new THREE.Vector3(0, 1, 0);
  const beamG = new THREE.CylinderGeometry(1.7, 0.06, 50, 10, 1, true); beamG.translate(0, 25, 0);
  for (let k = 0; k < 26; k++) {
    const front = k % 2 === 0; const b = new THREE.Mesh(beamG, front ? beamA : beamB);
    b.position.set(front ? 22.5 : 28, front ? 20 : 21, -15 + (k >> 1) * 2.5); b.userData = { ph: k * 0.61, front }; scene.add(b); beams.push(b);
  }
  const fixMat = new THREE.MeshBasicMaterial({ color: 0xfff0dd, toneMapped: false }), fixG = new THREE.SphereGeometry(0.3, 8, 8);
  beams.forEach((b) => { const f = new THREE.Mesh(fixG, fixMat); f.position.copy(b.position); scene.add(f); });
  // lasers
  const laserMat = new THREE.MeshBasicMaterial({ color: 0x3dff8a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  const laserG = new THREE.CylinderGeometry(0.03, 0.03, 95, 4, 1, true); laserG.translate(0, 47.5, 0);
  const lasers = [];
  for (let k = 0; k < 12; k++) { const l = new THREE.Mesh(laserG, laserMat); l.position.set(33, 13.5, 0); l.userData.ph = k / 12; scene.add(l); lasers.push(l); }

  // performer + followspot
  const perf = new THREE.Group(), silh = new THREE.MeshStandardMaterial({ color: 0x0a080c, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 1.25, 12), silh); body.position.y = 1.55; perf.add(body);
  const headM = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), silh); headM.position.y = 2.4; perf.add(headM);
  [-1, 1].forEach((s) => box(0.17, 0.95, 0.2, 0, 0.48, s * 0.14, silh, perf));
  const armUp = box(0.12, 0.85, 0.12, 0, 2.35, 0.36, silh, perf); armUp.rotation.x = -0.5;
  box(0.04, 1.6, 0.04, -0.45, 0.8, 0, dark, perf); // mic stand
  perf.position.copy(PERF); perf.rotation.y = PI; scene.add(perf);
  const FS = new THREE.Vector3(-41, 33, 0.01), fsDir = PERF.clone().add(new THREE.Vector3(0, 1.5, 0)).sub(FS); const fsLen = fsDir.length(); fsDir.normalize();
  const fsg = new THREE.ConeGeometry(1.4, fsLen, 24, 1, true); fsg.translate(0, -fsLen / 2, 0);
  const fsCone = new THREE.Mesh(fsg, new THREE.MeshBasicMaterial({ color: 0xfff6ea, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: DS, fog: false, toneMapped: false }));
  fsCone.position.copy(FS); fsCone.quaternion.setFromUnitVectors(UPV, fsDir.clone().negate()); scene.add(fsCone);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32), new THREE.MeshBasicMaterial({ color: 0xfff2e0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  pool.rotation.x = -PI / 2; pool.position.set(PERF.x, 2.03, 0); scene.add(pool);
  const spot = new THREE.SpotLight(0xfff2e6, 4 * K_SPOT, 110, 0.06, 0.5, 0); spot.position.copy(FS); spot.target.position.copy(PERF); scene.add(spot, spot.target);

  // seats
  const seats = [], idx = new Map(), aisle = [];
  const push = (s) => { s.i = seats.length; seats.push(s); idx.set(s.sec + "|" + s.row + "|" + s.num, s.i); };
  const faceIn = (d, t) => { const T = tang(d, t); return Math.atan2(T.z, -T.x); };
  function sections(count, prefix) {
    const out = []; let n = 0;
    for (let s = 0; s < count; s++) { const a = (s / count) * 2 * PI, b = ((s + 1) / count) * 2 * PI; if (!inArc((a + b) / 2)) continue; out.push({ a, b, id: prefix + ++n }); }
    return out;
  }
  function tierRows(T, tier, secs, spacing, row0 = 1) {
    for (let r = 0; r < T.rows; r++) {
      const d = T.d + r * T.dep, y = T.y + r * T.rise;
      secs.forEach((S) => {
        let t = S.a + 0.55 / tang(d, S.a).length(), n = 1; const end = S.b - 0.55 / tang(d, S.b).length();
        if (inArc(S.a)) aisle.push(se(d, S.a, y + 0.06));
        while (t < end) { if (inArc(t)) push({ p: se(d, t, y), yaw: faceIn(d, t), tier, sec: S.id, row: r + row0, num: n++ }); t += spacing / tang(d, t).length(); }
      });
    }
  }
  tierRows(LOW, "lower", sections(26, 100), 0.8);
  tierRows(UP, "upper", sections(30, 300), 0.85);
  tierRows({ d: 18.8, y: 10, rows: 1, dep: 0, rise: 0 }, "suite", sections(30, 200), 1.25);
  tierRows({ d: 20.4, y: 10.4, rows: 1, dep: 0, rise: 0 }, "suite", sections(30, 200), 1.25, 2);
  [[-31, -17, -17, -4], [-31, -17, 4, 17], [-12, 1, -18, -3.5], [-12, 1, 3.5, 18], [3, 22, -19.5, -14.5], [3, 22, 14.5, 19.5]].forEach((b, bi) => {
    let row = 1;
    for (let x = b[1]; x >= b[0]; x -= 0.95) { let n = 1; for (let z = b[2]; z <= b[3] + 1e-6; z += 0.62) push({ p: new THREE.Vector3(x, 0.02, z), yaw: -PI / 2, tier: "floor", sec: "F" + (bi + 1), row, num: n++ }); row++; }
  });
  const N = seats.length;
  const baseG = new THREE.BoxGeometry(0.56, 0.13, 0.5); baseG.translate(0, 0.42, -0.02);
  const backG = new THREE.BoxGeometry(0.56, 0.55, 0.08); backG.rotateX(-0.12); backG.translate(0, 0.72, 0.24);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1 });
  const base = new THREE.InstancedMesh(baseG, mat, N), back = new THREE.InstancedMesh(backG, mat, N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  const sold = new Uint8Array(N), inCart = new Uint8Array(N), selSet = new Set();
  seats.forEach((s, i) => {
    q.setFromAxisAngle(UPV, s.yaw); const k = s.tier === "suite" ? 1.7 : 1; sc.set(k, k, k); m4.compose(s.p, q, sc); base.setMatrixAt(i, m4); back.setMatrixAt(i, m4);
    sold[i] = Math.random() < (s.tier === "floor" ? 0.4 : s.tier === "suite" ? 0.2 : 0.32) ? 1 : 0;
  });
  scene.add(base, back);
  const selGlow = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.6, 0.56).translate(0, 0.62, 0), new THREE.MeshBasicMaterial({ color: 0xffd23f, toneMapped: false, transparent: true, opacity: 0.95 }), 8);
  selGlow.count = 0; selGlow.frustumCulled = false; scene.add(selGlow);
  const hoverGlow = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.68, 0.64).translate(0, 0.62, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0.85, depthWrite: false }));
  hoverGlow.visible = false; scene.add(hoverGlow);
  function paint() {
    for (let i = 0; i < N; i++) {
      const s = seats[i];
      if (inCart[i]) col.set(0x2fd494);
      else if (sold[i]) col.set(0x141217);
      else { col.set(TIERS[s.tier].col); if (filter && filter !== s.tier) col.multiplyScalar(0.3); else if (filter) col.offsetHSL(0, 0.2, 0.22); }
      base.setColorAt(i, col); back.setColorAt(i, col);
    }
    base.instanceColor.needsUpdate = back.instanceColor.needsUpdate = true;
    let k = 0;
    selSet.forEach((i) => { const s = seats[i]; q.setFromAxisAngle(UPV, s.yaw); const z = s.tier === "suite" ? 1.7 : 1; sc.set(z, z, z); m4.compose(s.p, q, sc); selGlow.setMatrixAt(k++, m4); });
    selGlow.count = k; selGlow.instanceMatrix.needsUpdate = true;
  }
  paint();

  // crowd: everyone in a sold seat is standing, plus a packed GA pit by the stage
  const crowd = [];
  seats.forEach((s, i) => { if (sold[i]) crowd.push({ p: s.p.clone(), yaw: s.yaw, pit: false, ph: Math.random() * 6 }); });
  for (let x = 2; x <= 24.8; x += 0.6) for (let z = -13.2; z <= 13.2; z += 0.58) {
    const px = x + (Math.random() - 0.5) * 0.3, pz = z + (Math.random() - 0.5) * 0.3;
    if (Math.abs(pz) < 2.1 && px > 4) continue; if (Math.hypot(px - 4, pz) < 4.7) continue;
    crowd.push({ p: new THREE.Vector3(px, 0, pz), yaw: -PI / 2 + (Math.random() - 0.5) * 0.6, pit: true, ph: Math.random() * 6, arm: Math.random() < 0.32 });
  }
  const CN = crowd.length;
  const torsoG = new THREE.BoxGeometry(0.42, 0.82, 0.26); torsoG.translate(0, 0.98, 0);
  const headG = new THREE.SphereGeometry(0.13, 8, 6); headG.translate(0, 1.55, 0);
  const armG = new THREE.BoxGeometry(0.08, 0.62, 0.08); armG.translate(0.17, 1.7, -0.04);
  const pm = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const torso = new THREE.InstancedMesh(torsoG, pm, CN), heads = new THREE.InstancedMesh(headG, pm, CN);
  const pitIdx = [], armIdx = [];
  crowd.forEach((c, i) => {
    q.setFromAxisAngle(UPV, c.yaw); m4.compose(c.p, q, sc.set(1, 1, 1)); torso.setMatrixAt(i, m4); heads.setMatrixAt(i, m4);
    col.setHSL(0.75 + Math.random() * 0.2, 0.15, 0.05 + Math.random() * 0.08); torso.setColorAt(i, col); col.setHSL(0.06, 0.3, 0.12 + Math.random() * 0.1); heads.setColorAt(i, col);
    if (c.pit) pitIdx.push(i); if (c.arm) armIdx.push(i);
  });
  const arms = new THREE.InstancedMesh(armG, pm, armIdx.length);
  armIdx.forEach((i, k) => { col.setHSL(0.06, 0.3, 0.14); arms.setColorAt(k, col); });
  // the pit bounces every frame; skip culling so a stale bounding sphere never clips it
  torso.frustumCulled = heads.frustumCulled = arms.frustumCulled = false;
  scene.add(torso, heads, arms);
  // phone flashlights
  const phones = [];
  crowd.forEach((c) => { if (Math.random() < 0.22) { const f = new THREE.Vector3(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); phones.push(c.p.x + f.x * 0.25, c.p.y + 1.95, c.p.z + f.z * 0.25); } });
  const PN = phones.length / 3, phCol = new Float32Array(PN * 3).fill(1);
  const phG = new THREE.BufferGeometry(); phG.setAttribute("position", new THREE.Float32BufferAttribute(phones, 3)); phG.setAttribute("color", new THREE.BufferAttribute(phCol, 3));
  // points shrink with distance but would balloon into big squares right in front of a seat: cap them
  const capPoints = (m, px) => { m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <fog_vertex>", `#include <fog_vertex>\n  gl_PointSize = min(gl_PointSize, ${px.toFixed(1)});`); }; return m; };
  scene.add(new THREE.Points(phG, capPoints(new THREE.PointsMaterial({ size: 0.14, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), 5)));
  // aisle step lights
  scene.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(aisle), capPoints(new THREE.PointsMaterial({ size: 0.16, color: 0xffa040, toneMapped: false }), 6)));
  // confetti
  const CF = 700, cfPos = new Float32Array(CF * 3), cfVel = new Float32Array(CF * 3), cfCol = new Float32Array(CF * 3);
  const cfG = new THREE.BufferGeometry(); cfG.setAttribute("position", new THREE.BufferAttribute(cfPos, 3)); cfG.setAttribute("color", new THREE.BufferAttribute(cfCol, 3));
  const confetti = new THREE.Points(cfG, new THREE.PointsMaterial({ size: 0.11, vertexColors: true, toneMapped: false }));
  confetti.visible = false; confetti.frustumCulled = false; scene.add(confetti);
  let cfLife = 0, flash = 0;
  function burst() {
    for (let i = 0; i < CF; i++) {
      cfPos[i * 3] = 25 + Math.random() * 2; cfPos[i * 3 + 1] = 2.5; cfPos[i * 3 + 2] = (Math.random() - 0.5) * 26;
      cfVel[i * 3] = -6 - Math.random() * 10; cfVel[i * 3 + 1] = 14 + Math.random() * 10; cfVel[i * 3 + 2] = (Math.random() - 0.5) * 8;
      const c = pal[i % pal.length].clone().lerp(new THREE.Color(0xffffff), Math.random() * 0.4); cfCol[i * 3] = c.r; cfCol[i * 3 + 1] = c.g; cfCol[i * 3 + 2] = c.b;
    }
    cfG.attributes.color.needsUpdate = true; cfLife = 7; confetti.visible = true; flash = 1;
  }

  // camera motion
  let fly = null, mode = "intro", drift = null, seqT = [];
  const OVER = new THREE.Vector3(-4, 96, 84), OVT = new THREE.Vector3(2, 0, 2);
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  function flyTo(pos, target, dur, lift, done) {
    drift = null;
    fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos.clone(), t1: target.clone(), c: camera.position.clone().lerp(pos, 0.5).add(new THREE.Vector3(0, lift, 0)), s: performance.now(), d: dur * 1000, done };
    controls.enabled = false;
  }
  function overview() {
    mode = "over"; $("skip").style.opacity = 0; $("skip").style.pointerEvents = "none"; controls.enabled = true; controls.enableZoom = true; controls.minDistance = 40; controls.maxDistance = 170; controls.minPolarAngle = 0.15; controls.maxPolarAngle = 1.3;
    controls.autoRotate = true; controls.autoRotateSpeed = 0.35; $("hint").style.opacity = 1; $("ctl").style.display = "flex";
  }
  function seatView(eye, look) {
    mode = "seat"; controls.target.copy(eye).addScaledVector(look.clone().sub(eye).normalize(), 0.6); camera.position.copy(eye);
    controls.enableZoom = false; controls.minDistance = controls.maxDistance = 0.6; controls.minPolarAngle = 0.2; controls.maxPolarAngle = PI - 0.3; controls.autoRotate = false; controls.enabled = true; controls.update();
  }
  const eyeOf = (s) => s.p.clone().add(new THREE.Vector3(0, s.tier === "suite" ? 2.6 : 1.65, 0)); // standing eye height
  const farT = (eye, look) => eye.clone().addScaledVector(look.clone().sub(eye).normalize(), 25);

  // selection
  let sel = -1, qty = 2, tagSeat = -1;
  function block(i, n) {
    const s = seats[i], out = [i]; let lo = s.num, hi = s.num;
    const ok = (num) => { const j = idx.get(s.sec + "|" + s.row + "|" + num); return j != null && !sold[j] && !inCart[j] ? j : -1; };
    while (out.length < n) { let j = ok(hi + 1); if (j >= 0) { hi++; out.push(j); continue; } j = ok(lo - 1); if (j >= 0) { lo--; out.push(j); continue; } break; }
    return out;
  }
  function setSel(i) { sel = i; selSet.clear(); if (i >= 0) block(i, qty).forEach((j) => selSet.add(j)); paint(); if (i >= 0) fillPill(); }
  const secName = (s) => (s.tier === "floor" ? "Floor " + s.sec : (s.tier === "suite" ? "Suite " : "Sec ") + s.sec);
  function fillPill() {
    const s = seats[sel], T = TIERS[s.tier], nums = [...selSet].map((j) => seats[j].num).sort((a, b) => a - b), n = nums.length;
    $("pWhere").textContent = secName(s) + " · Row " + s.row + " · " + (n > 1 ? nums[0] + "–" + nums[n - 1] : "Seat " + nums[0]);
    $("pLvl").textContent = T.name; $("pDot").style.background = T.dot; $("pMeta").textContent = Math.round(s.p.distanceTo(STAGE)) + " m to stage";
    $("qN").textContent = qty; $("selBtn").textContent = n < qty ? `Only ${n} together · $${T.price * n}` : `Select ${n} · $${T.price * n}`; $("selBtn").disabled = false;
  }
  function showTag(i) { const s = seats[i]; $("tagT").textContent = secName(s).replace("Sec ", "Section "); $("tagP").textContent = qty + " seats from $" + TIERS[s.tier].price; tagSeat = i; $("tag").classList.add("on"); }
  const hideTag = () => { tagSeat = -1; $("tag").classList.remove("on"); };
  function goSeat(i) {
    const s = seats[i]; setSel(i); showTag(i); $("pill").classList.add("open"); $("hint").style.opacity = 0;
    const eye = eyeOf(s); flyTo(eye, farT(eye, STAGE), mode === "seat" ? 1.5 : 2.4, mode === "seat" ? 5 : 12, () => { hideTag(); seatView(eye, STAGE); });
  }
  function toArena() { setSel(-1); hideTag(); $("pill").classList.remove("open"); flyTo(OVER, OVT, 2.2, 14, overview); }
  $("backBtn").onclick = toArena;
  $("qMinus").onclick = () => { qty = Math.max(1, qty - 1); if (sel >= 0) setSel(sel); };
  $("qPlus").onclick = () => { qty = Math.min(6, qty + 1); if (sel >= 0) setSel(sel); };
  let cart = 0;
  $("selBtn").onclick = () => {
    if (sel < 0) return; const T = TIERS[seats[sel].tier], n = selSet.size;
    selSet.forEach((j) => (inCart[j] = 1)); cart += n; $("cartN").textContent = cart;
    toast(n + " seat" + (n > 1 ? "s" : "") + " added · $" + T.price * n); $("selBtn").disabled = true; $("selBtn").textContent = "In your cart";
    selSet.clear(); paint(); burst();
  };
  $("cartBtn").onclick = () => toast(cart ? cart + " seats held for 10 min (demo)" : "Tap a seat to start");
  $("chips").onclick = (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    filter = filter === b.dataset.k ? null : b.dataset.k;
    root.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", c.dataset.k === filter)); paint();
  };
  let tt = 0;
  function toast(m) { const t = $("toast"); t.textContent = m; t.classList.add("on"); cancel(tt); tt = later(() => t.classList.remove("on"), 1800); }

  // picking: a pointer on an open seat picks it; on a fan or a sold seat, the nearest open seat
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let down = null;
  const isOpen = (j) => !sold[j] && !inCart[j];
  function pickAt(x, y) {
    const r = canvas.getBoundingClientRect(); ptr.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera);
    const h = ray.intersectObjects([base, back, torso, heads])[0]; if (!h || h.instanceId == null) return null;
    if ((h.object === base || h.object === back) && isOpen(h.instanceId)) return h.instanceId;
    const pt = h.point; let best = -1, bd = 1e9;
    for (let j = 0; j < N; j++) { if (!isOpen(j)) continue; const d = seats[j].p.distanceToSquared(pt); if (d < bd) { bd = d; best = j; } }
    return best >= 0 && bd < 9 ? best : -1;
  }
  const canPick = () => !fly && mode !== "intro";
  const onDown = (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; controls.autoRotate = false; };
  const onUp = (e) => {
    if (!down || !canPick()) return;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.t > 500) return;
    const i = pickAt(e.clientX, e.clientY); if (i == null) return;
    clearHover(); if (i >= 0) goSeat(i); else toast("Sold out here — try another section");
  };

  // hover (mouse only): highlight the seat and preview the view from it inside the tag
  let hoverSeat = -1, hoverAt = null;
  const pcam = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 900);
  const onMove = (e) => { if (e.pointerType === "mouse" && !(e.buttons & 1)) hoverAt = { x: e.clientX, y: e.clientY }; };
  function clearHover() {
    hoverAt = null; if (hoverSeat < 0) return;
    hoverSeat = -1; hoverGlow.visible = false; canvas.style.cursor = ""; $("tag").classList.remove("pv"); hideTag();
  }
  function updateHover() {
    if (!hoverAt) return; const { x, y } = hoverAt; hoverAt = null;
    if (!canPick()) return clearHover();
    const i = pickAt(x, y);
    if (i == null || i < 0) return clearHover();
    canvas.style.cursor = "pointer";
    if (i === hoverSeat) return;
    hoverSeat = i; const s = seats[i], k = s.tier === "suite" ? 1.7 : 1;
    hoverGlow.position.copy(s.p); hoverGlow.rotation.set(0, s.yaw, 0); hoverGlow.scale.setScalar(k); hoverGlow.visible = true;
    $("tagT").textContent = secName(s).replace("Sec ", "Section ") + " · Row " + s.row;
    $("tagP").textContent = TIERS[s.tier].name + " · $" + TIERS[s.tier].price + " · click for this view";
    tagSeat = i; $("tag").classList.add("on", "pv");
    const eye = eyeOf(s); pcam.position.copy(eye); pcam.lookAt(STAGE);
  }
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", clearHover);

  // cinematic tour
  const pick = (tier, fn) => { let best = -1, bd = 1e9; seats.forEach((s, i) => { if (s.tier !== tier || sold[i] || block(i, 2).length < 2) return; const d = fn(s); if (d < bd) { bd = d; best = i; } }); return best; };
  const wait = (ms, f) => seqT.push(later(f, ms));
  function tour() {
    clearHover(); mode = "intro"; $("skip").style.opacity = 1; $("skip").style.pointerEvents = "auto"; $("hint").style.opacity = 0; $("ctl").style.display = "none"; $("pill").classList.remove("open"); hideTag(); setSel(-1);
    const up = pick("upper", (s) => Math.abs(s.p.x + 2) + Math.abs(s.row - 6) * 3 + (s.p.z > 0 ? 999 : 0));
    const su = pick("suite", (s) => Math.abs(s.p.x + 14) + (s.p.z < 0 ? 999 : 0) + (s.row - 1) * 50);
    const lo = pick("lower", (s) => Math.abs(s.p.x - 6) + Math.abs(s.row - 5) * 2 + (s.p.z > 0 ? 999 : 0));
    camera.position.set(-6, 3.2, 1.5); controls.target.set(34, 8, 0); camera.lookAt(controls.target); drift = new THREE.Vector3(3, 0.15, 0);
    wait(2000, () => flyTo(new THREE.Vector3(18, 24, 9), new THREE.Vector3(34, 6, -8), 2.1, 4, () =>
      flyTo(OVER, OVT, 2.6, 16, () => { showTag(up); setSel(up); wait(1300, () => {
        const e1 = eyeOf(seats[up]); $("pill").classList.add("open");
        flyTo(e1, farT(e1, STAGE), 2.6, 10, () => { hideTag(); burst(); wait(1700, () => {
          flyTo(e1, farT(e1, new THREE.Vector3(-20, 10, 30)), 2.2, 0, () => wait(500, () => {
            setSel(su); const e2 = eyeOf(seats[su]);
            flyTo(e2, farT(e2, new THREE.Vector3(40, 9, 26)), 2.6, 6, () => wait(1300, () => {
              setSel(lo); const e3 = eyeOf(seats[lo]);
              flyTo(e3, farT(e3, STAGE), 2.6, 8, () => wait(1800, endTour));
            }));
          }));
        }); });
      }); })));
  }
  function endTour() {
    seqT.forEach(cancel); seqT = []; $("skip").style.opacity = 0; $("skip").style.pointerEvents = "none";
    setSel(-1); hideTag(); $("pill").classList.remove("open"); flyTo(OVER, OVT, 2.4, 14, overview);
  }
  $("skip").onclick = () => { fly = null; endTour(); };
  $("replay").onclick = () => { fly = null; tour(); };

  // resolution adapts to the frame rate: drop it when frames run long, win it back when there's headroom
  let dpr = DPR, ftAvg = 16, ftN = 0;
  function setDpr(v) { dpr = v; renderer.setPixelRatio(dpr); resize(); }
  function adapt(ms) {
    ftAvg += (ms - ftAvg) * 0.05; if (++ftN < 90) return; // let it settle between changes
    if (ftAvg > 24 && dpr > 0.75) { ftN = 0; setDpr(Math.max(0.75, dpr - 0.25)); }
    else if (ftAvg < 13 && dpr < DPR) { ftN = 0; setDpr(Math.min(DPR, dpr + 0.25)); }
  }
  function resize() {
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false);
    if (composer) { composer.setPixelRatio(dpr); composer.setSize(w, h); toneMapTargets(); }
    camera.aspect = w / h; camera.fov = w < h ? 66 : 48; camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize); resize();

  // the show
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tmp = new THREE.Vector3(), c1 = new THREE.Color(), c2 = new THREE.Color();
  const t0 = performance.now(); let last = t0, frame = 0, nextBurst = 9;
  function loop(now) {
    if (disposed) return;
    // rAF's timestamp can be slightly earlier than t0 on the first frame: clamp so time never goes negative
    const ms = Math.max(0, now - last), dt = Math.min(ms / 1000, 0.05), t = Math.max(0, now - t0) / 1000; last = Math.max(last, now); frame++;
    if (frame > 30 && ms < 200) adapt(ms); // ignore start-up frames and tab switches
    if (fly) {
      const k = Math.min(1, (performance.now() - fly.s) / fly.d), e = ease(k);
      const a = fly.p0.clone().lerp(fly.c, e), b = fly.c.clone().lerp(fly.p1, e);
      camera.position.copy(a.lerp(b, e)); controls.target.copy(fly.t0.clone().lerp(fly.t1, e)); camera.lookAt(controls.target);
      if (k >= 1) { const d = fly.done; fly = null; d && d(); }
    } else if (drift) { camera.position.addScaledVector(drift, dt); camera.lookAt(controls.target); }
    else if (controls.enabled) controls.update(dt);
    updateHover();
    const hk = Math.min(1, Math.max(0, (62 - camera.position.y) / 44));
    scene.fog.density = 0.002 + hk * 0.011; scene.background.copy(BG_FAR).lerp(BG_NEAR, hk); ceil.visible = camera.position.y < 40;
    const beat = reduce ? 0 : (t * 124) / 60, kick = reduce ? 0.3 : Math.exp(-(beat % 1) * 5), bar = beat / 8;
    const pi = Math.floor(bar) % pal.length, pf = Math.min(1, (bar % 1) * 4);
    c1.copy(pal[(pi + pal.length - 1) % pal.length]).lerp(pal[pi], pf); c2.copy(pal[(pi + 2) % pal.length]);
    const strobing = !reduce && beat % 32 > 28;
    if (frame % 2 === 0) drawScreens(reduce ? 0 : t, beat, c1, c2);
    if (!reduce) {
      beamA.color.copy(c1); beamB.color.copy(c2); beamA.opacity = 0.07 + kick * 0.09; beamB.opacity = 0.06 + kick * 0.06;
      beams.forEach((b) => {
        const u = b.userData, s = t * 0.55 + u.ph;
        tmp.set(u.front ? -Math.cos(s * 0.7) * 0.9 - 0.35 : -0.25 + Math.sin(s) * 0.45, 1.05 + Math.sin(s * 1.3) * 0.45, Math.sin(s * 0.9) * 0.9).normalize();
        b.quaternion.setFromUnitVectors(UPV, tmp);
      });
      const lon = Math.floor(beat / 16) % 2 === 1;
      lasers.forEach((l) => {
        l.visible = lon;
        if (lon) { const a = (l.userData.ph - 0.5) * 1.6 + Math.sin(t * 1.2) * 0.5; tmp.set(-Math.cos(a), -0.04 + Math.sin(t * 0.8 + l.userData.ph * 6) * 0.05, Math.sin(a)).normalize(); l.quaternion.setFromUnitVectors(UPV, tmp); }
      });
      washA.color.copy(c1); washB.color.copy(c2); washA.intensity = (2 + kick * 3) * K_WASH; washB.intensity = (2 + kick * 2) * K_WASH; edgeMat.color.copy(c1);
      strobe.intensity = (strobing ? ((beat * 4) | 0) % 2 ? 3.5 : 0 : flash * 3) * K_STROBE; flash = Math.max(0, flash - dt * 2);
      // pit bounces on the beat
      pitIdx.forEach((i) => { const c = crowd[i]; const j = Math.abs(Math.sin((beat + c.ph * 0.05) * PI)) * 0.16; tmp.copy(c.p); tmp.y += j; q.setFromAxisAngle(UPV, c.yaw); m4.compose(tmp, q, sc.set(1, 1, 1)); torso.setMatrixAt(i, m4); heads.setMatrixAt(i, m4); });
      armIdx.forEach((i, k) => { const c = crowd[i]; const j = Math.abs(Math.sin((beat + c.ph * 0.05) * PI)) * 0.16; tmp.copy(c.p); tmp.y += j; q.setFromAxisAngle(UPV, c.yaw + Math.sin(beat * PI + c.ph) * 0.25); m4.compose(tmp, q, sc.set(1, 1, 1)); arms.setMatrixAt(k, m4); });
      torso.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = arms.instanceMatrix.needsUpdate = true;
      headM.position.y = 2.4 + kick * 0.04; armUp.rotation.x = -0.5 + Math.sin(beat * PI * 0.5) * 0.3;
      if (frame % 5 === 0) {
        for (let k = 0; k < PN * 0.04; k++) { const j = ((Math.random() * PN) | 0) * 3; const v = Math.random() < 0.85 ? 1 : 0; phCol[j] = phCol[j + 1] = v; phCol[j + 2] = v ? 1 : 0; }
        phG.attributes.color.needsUpdate = true;
      }
      ribbons.forEach((m, k) => { m.map.offset.x = t * (k % 2 ? -0.01 : 0.012); });
      if (t > nextBurst) { burst(); nextBurst = t + 16; }
    } else if (frame === 1) {
      armIdx.forEach((i, k) => { q.setFromAxisAngle(UPV, crowd[i].yaw); m4.compose(crowd[i].p, q, sc.set(1, 1, 1)); arms.setMatrixAt(k, m4); });
      arms.instanceMatrix.needsUpdate = true;
    }
    if (cfLife > 0) {
      cfLife -= dt;
      for (let i = 0; i < CF; i++) {
        const o = i * 3; cfVel[o + 1] -= 9.8 * dt * 0.35; cfVel[o] *= 0.985; cfVel[o + 2] *= 0.985; if (cfVel[o + 1] < -2.5) cfVel[o + 1] = -2.5;
        cfPos[o] += cfVel[o] * dt + Math.sin(t * 5 + i) * 0.01; cfPos[o + 1] = Math.max(0.05, cfPos[o + 1] + cfVel[o + 1] * dt); cfPos[o + 2] += cfVel[o + 2] * dt;
      }
      cfG.attributes.position.needsUpdate = true; if (cfLife <= 0) confetti.visible = false;
    }
    const tg = $("tag");
    if (tagSeat >= 0) {
      tmp.copy(seats[tagSeat].p); tmp.y += 1; tmp.project(camera);
      if (tmp.z < 1) {
        const ty = (-tmp.y * 0.5 + 0.5) * innerHeight;
        tg.style.left = Math.min(innerWidth - 120, Math.max(120, (tmp.x * 0.5 + 0.5) * innerWidth)) + "px"; tg.style.top = ty + "px";
        tg.classList.toggle("below", ty - tg.offsetHeight - 16 < 90); // flip under the seat near the top edge
      }
    }
    if (composer) composer.render(); else renderer.render(scene, camera);
    if (hoverSeat >= 0) {
      // the seat's view, drawn straight onto the canvas under the tag's preview box
      const r = $("tagV").getBoundingClientRect();
      if (r.width > 0) {
        const H = innerHeight, x = r.left, y = H - r.bottom;
        pcam.aspect = r.width / r.height; pcam.updateProjectionMatrix();
        renderer.setScissorTest(true); renderer.setScissor(x, y, r.width, r.height); renderer.setViewport(x, y, r.width, r.height);
        const vis = hoverGlow.visible; hoverGlow.visible = false; ceil.visible = true;
        renderer.render(scene, pcam);
        hoverGlow.visible = vis; renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
      }
    }
    raf = requestAnimationFrame(loop);
  }

  // compile every shader up front (in parallel where the browser allows) so the first frames don't stall
  camera.position.copy(OVER).applyAxisAngle(UPV, -0.7).multiplyScalar(1.45); controls.target.copy(OVT); camera.lookAt(OVT);
  let started = false;
  const start = () => {
    if (started || disposed) return; started = true;
    raf = requestAnimationFrame(loop);
    const load = $("load"); load.style.opacity = 0; load.style.pointerEvents = "none"; later(() => (load.style.display = "none"), 450);
    if (reduce) { camera.position.copy(OVER); overview(); } else flyTo(OVER, OVT, 2.6, 6, overview);
  };
  (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve()).then(start, start);
  later(start, 2500); // never wait on compilation longer than this

  return {
    /* Redraw the LED boards once the webfonts have loaded (the stage screens redraw every frame). */
    redrawText() {
      if (disposed) return;
      ribbons.forEach((m) => { const off = m.map.offset.x; m.map.dispose(); m.map = ribbonTex(m.userData.segs); m.map.offset.x = off; m.needsUpdate = true; });
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout); timers.clear();
      removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", clearHover);
      canvas.style.cursor = "";
      controls.dispose();
      const seen = new Set();
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [].concat(o.material || [])) {
          if (seen.has(m)) continue; seen.add(m);
          for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
          m.dispose();
        }
      });
      composer?.dispose();
      renderer.dispose();
      THREE.ColorManagement.enabled = prevCM;
    },
  };
}
