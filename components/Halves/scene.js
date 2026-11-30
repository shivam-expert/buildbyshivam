// Three.js scroll film for HALVES: one can travels through the grey studio, green press room and
// red label room. Every object has a keyframe per scroll state, written in screen space
// [sx, sy, z, rx, ry, rz, heightFraction] and baked into world space on resize.
//
// Ported from a three r128 prototype. To keep the look identical on r180:
//  - colour management is switched off while the scene is mounted (r128 used hex colours as-is),
//  - lights are scaled by PI because r155+ dropped legacy lighting,
//  - Font/TextGeometry come from addons and TextGeometry's `height` is now `depth`.
//
// Performance: every shader is compiled (off the main thread where the browser allows) and every
// texture uploaded before the first frame, so objects that only appear deep in the scroll don't
// stall it. Canvas textures are shared via clone() (one GPU upload each), the pixel ratio adapts
// to the frame rate, and DOM writes happen only when a value changes.

import * as THREE from "three";
import { Font } from "three/addons/loaders/FontLoader.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import FONT from "./font";

export const STATES = 8; // scroll states, one viewport tall each

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const rnd = (a, b) => a + Math.random() * (b - a);
const PI = Math.PI;
const yieldToMain = () => new Promise((r) => setTimeout(r, 0));

function cv(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function tx(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ---------- textures ---------- */
function makeTextures(family) {
  const setFont = (g, w, px, stretch) => { g.font = `${w} ${px}px ${family}`; if ("fontStretch" in g) g.fontStretch = stretch ? "expanded" : "normal"; };

  function logo(g, cx, cy, r) {
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, "#e2392f"); rg.addColorStop(0.85, "#ef4b3d"); rg.addColorStop(1, "#f7c9b8");
    g.fillStyle = rg; g.fillRect(cx - r, cy - r, r, 2 * r);
    g.fillStyle = "#b9e45a"; g.fillRect(cx, cy - r, r, 2 * r);
    g.fillStyle = "#d7f08a";
    for (let i = 0; i < 5; i++) { const a0 = -PI / 2 + (i * PI) / 5 + 0.05, a1 = a0 + PI / 5 - 0.1; g.beginPath(); g.moveTo(cx + 10, cy); g.arc(cx + 4, cy, r * 0.84, a0, a1); g.closePath(); g.fill(); }
    g.fillStyle = "#161210";
    [[-0.55, -0.35], [-0.35, -0.6], [-0.62, 0.05], [-0.4, 0.35], [-0.25, 0.62], [-0.2, -0.15], [-0.18, 0.18]].forEach(([x, y]) => {
      g.save(); g.translate(cx + x * r, cy + y * r); g.rotate(Math.atan2(y, x)); g.beginPath(); g.ellipse(0, 0, r * 0.03, r * 0.065, PI / 2, 0, 7); g.fill(); g.restore();
    });
    g.restore();
    g.fillStyle = "#fff"; g.fillRect(cx - r * 0.035, cy - r, r * 0.07, 2 * r);
    g.strokeStyle = "#fff"; g.lineWidth = r * 0.09; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  }

  function label() {
    const W = 2048, H = 1474, [c, g] = cv(W, H);
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#0b3326"); bg.addColorStop(0.5, "#0f3d2e"); bg.addColorStop(1, "#0b3326");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // top band
    g.strokeStyle = "rgba(214,236,222,.85)"; g.lineWidth = 3;
    for (const y of [92, 152]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = "#d6ecde"; setFont(g, 700, 30, true); g.textBaseline = "middle";
    const band = "330 ML · HALVES · SPARKLING WATERMELON & LIME · ", bw = g.measureText(band).width;
    for (let x = -bw * 0.3; x < W; x += bw) g.fillText(band, x, 123);
    // front
    logo(g, 1024, 560, 210);
    g.textAlign = "center"; g.fillStyle = "#fff"; setFont(g, 900, 150, true); g.fillText("HALVES", 1024, 930);
    g.fillStyle = "#cfe6d8"; setFont(g, 700, 34, true); g.fillText("SPARKLING WATERMELON & LIME", 1024, 1010);
    setFont(g, 600, 30, false); g.fillText("330 ml", 1024, 1330);
    // back blocks (one each side of the seam)
    for (const cx of [330, 1718]) {
      const ox = cx - 230;
      g.textAlign = "left"; g.fillStyle = "#cfe6d8"; setFont(g, 700, 26, true); g.fillText("INGREDIENTS", ox, 330);
      g.fillStyle = "#fff"; setFont(g, 600, 33, false);
      ["Watermelon juice (46%),", "carbonated spring water,", "lime juice (8%), lime zest."].forEach((t, i) => g.fillText(t, ox, 385 + i * 44));
      g.fillStyle = "#c6ef77"; setFont(g, 800, 64, true); g.fillText("Keep cold.", ox, 630); g.fillText("Best at 4°C.", ox, 704);
      g.fillStyle = "#fff"; g.fillRect(ox, 790, 290, 185); g.fillStyle = "#111";
      let bx = ox + 15, k = 0;
      const seed = [3, 2, 5, 2, 3, 7, 2, 3, 2, 5, 3, 2, 6, 2, 3, 3, 2, 5, 2, 3, 2, 7, 3, 2, 5, 2, 3, 2, 4, 3];
      while (bx < ox + 275) { const w = seed[k % seed.length] * 2; g.fillRect(bx, 805, w, 125); bx += w + seed[(k + 3) % seed.length] * 2; k++; }
      setFont(g, 600, 20, false); g.fillText("5 012345 678900", ox + 35, 962);
      g.fillStyle = "#cfe6d8"; setFont(g, 500, 22, false); g.fillText("Halves Drinks Co.", ox, 1040); g.fillText("Recyclable aluminium", ox, 1072);
    }
    // condensation highlights
    for (let i = 0; i < 5200; i++) {
      const r = Math.random() < 0.92 ? rnd(1.5, 4) : rnd(5, 11), x = rnd(0, W), y = rnd(170, H - 40);
      const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
      gr.addColorStop(0, "rgba(255,255,255,.55)"); gr.addColorStop(0.5, "rgba(220,245,235,.14)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 1.15, 0, 0, 7); g.fill();
    }
    return c;
  }

  function dropBump() {
    const [c, g] = cv(1024, 737); g.fillStyle = "#808080"; g.fillRect(0, 0, 1024, 737);
    for (let i = 0; i < 2600; i++) {
      const r = Math.random() < 0.9 ? rnd(1, 2.4) : rnd(3, 6), x = rnd(0, 1024), y = rnd(80, 737);
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "#fff"); gr.addColorStop(1, "rgba(128,128,128,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    return c;
  }

  function peel() {
    const [c, g] = cv(1024, 512); g.fillStyle = "#3e5e12"; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 90; i++) {
      const x = rnd(0, 1024), y = rnd(0, 512), r = rnd(40, 150), col = Math.random() < 0.4 ? "150,150,40" : Math.random() < 0.5 ? "44,78,16" : "96,126,30";
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},.55)`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 26000; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(200,210,90,.22)" : "rgba(30,55,12,.25)"; g.fillRect(rnd(0, 1024), rnd(0, 512), rnd(1, 2.5), rnd(1, 2.5)); }
    // navel spots at poles
    for (const y of [0, 512]) {
      const gr = g.createLinearGradient(0, y, 0, y ? y - 50 : 50); gr.addColorStop(0, "rgba(120,110,30,.7)"); gr.addColorStop(1, "rgba(120,110,30,0)");
      g.fillStyle = gr; g.fillRect(0, y ? y - 50 : 0, 1024, 50);
    }
    return c;
  }

  function peelBump() {
    const [c, g] = cv(1024, 512); g.fillStyle = "#777"; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 30000; i++) { g.fillStyle = Math.random() < 0.5 ? "#999" : "#555"; g.beginPath(); g.arc(rnd(0, 1024), rnd(0, 512), rnd(0.8, 2.2), 0, 7); g.fill(); }
    return c;
  }

  function flesh() {
    const [c, g] = cv(1024, 1024), o = 512;
    const ring = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(o, o, r, 0, 7); g.fill(); };
    ring(512, "#18421c"); ring(496, "#3d7a2e"); ring(486, "#cfe3b4"); ring(474, "#eef3dc");
    const gr = g.createRadialGradient(o, o, 0, o, o, 462);
    gr.addColorStop(0, "#d93a33"); gr.addColorStop(0.7, "#e64a3f"); gr.addColorStop(0.88, "#ee7a68"); gr.addColorStop(0.97, "#f7cdbb"); gr.addColorStop(1, "#f3e7d2");
    g.fillStyle = gr; g.beginPath(); g.arc(o, o, 462, 0, 7); g.fill();
    for (let i = 0; i < 9000; i++) {
      const a = rnd(0, 7), rr = Math.sqrt(Math.random()) * 440, l = rnd(4, 14);
      g.strokeStyle = Math.random() < 0.5 ? "rgba(255,170,160,.18)" : "rgba(180,30,30,.16)"; g.lineWidth = rnd(1, 2.5);
      const x = o + Math.cos(a) * rr, y = o + Math.sin(a) * rr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    for (let i = 0; i < 18; i++) {
      const a = rnd(0, 7), rr = rnd(150, 360);
      g.save(); g.translate(o + Math.cos(a) * rr, o + Math.sin(a) * rr); g.rotate(a + PI / 2);
      g.fillStyle = Math.random() < 0.8 ? "#1a1210" : "#efe2c8"; g.beginPath(); g.ellipse(0, 0, 5, 10, 0, 0, 7); g.fill();
      g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.ellipse(-2, -4, 2, 4, 0, 0, 7); g.fill(); g.restore();
    }
    return c;
  }

  function rind() {
    const [c, g] = cv(1024, 256);
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#2f6a27"); gr.addColorStop(0.5, "#3f7f30"); gr.addColorStop(1, "#2f6a27");
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);
    g.fillStyle = "rgba(18,52,18,.85)";
    for (let i = 0; i < 22; i++) {
      g.beginPath(); const x = i * 46.5; g.moveTo(x, 0);
      for (let y = 0; y <= 256; y += 8) g.lineTo(x + Math.sin(y * 0.05 + i) * 8 + rnd(-3, 3), y);
      for (let y = 256; y >= 0; y -= 8) g.lineTo(x + 18 + Math.sin(y * 0.05 + i) * 8 + rnd(-3, 3), y);
      g.fill();
    }
    for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(140,180,80,.15)" : "rgba(0,30,0,.15)"; g.fillRect(rnd(0, 1024), rnd(0, 256), 2, 2); }
    return c;
  }

  function limeCut() {
    const [c, g] = cv(1024, 1024), o = 512;
    const ring = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(o, o, r, 0, 7); g.fill(); };
    ring(512, "#4f8a1d"); ring(492, "#a9c95a"); ring(478, "#f2f5d4"); ring(452, "#e9efbe");
    for (let i = 0; i < 10; i++) {
      const a0 = (i / 10) * PI * 2 + 0.035, a1 = ((i + 1) / 10) * PI * 2 - 0.035;
      const gr = g.createRadialGradient(o, o, 20, o, o, 430); gr.addColorStop(0, "#e5f09a"); gr.addColorStop(0.6, "#c8e35f"); gr.addColorStop(1, "#a8d040");
      g.fillStyle = gr; g.beginPath(); g.moveTo(o + Math.cos((a0 + a1) / 2) * 40, o + Math.sin((a0 + a1) / 2) * 40); g.arc(o, o, 432, a0, a1); g.closePath(); g.fill();
      for (let k = 0; k < 130; k++) {
        const a = rnd(a0 + 0.02, a1 - 0.02), rr = rnd(60, 420);
        g.fillStyle = Math.random() < 0.6 ? "rgba(250,255,210,.45)" : "rgba(140,190,40,.35)";
        g.beginPath(); g.ellipse(o + Math.cos(a) * rr, o + Math.sin(a) * rr, rnd(2, 4), rnd(8, 18), a, 0, 7); g.fill();
      }
    }
    ring(34, "#f2f5d4");
    return c;
  }

  return { label: label(), dropBump: dropBump(), peel: peel(), peelBump: peelBump(), flesh: flesh(), rind: rind(), limeCut: limeCut() };
}

/* ---------- keyframes, measured from the recording ---------- */
const KEYS = {
  can: [[0.466, 0.649, 0, 0.02, 0, 0, 0.338], [0.357, 0.51, 0, 0.1, 0.42, 0, 0.54], [0.6, 0.385, 1, 0.04, -2.14, 0, 0.665], [0.466, 0.57, 0, 0.05, 1.25, 0, 0.39], [0.557, 0.457, 0, 0.16, 1.2, 0, 0.37], [0.22, 0.753, 4, 0.05, 0.12, 0, 1.51], [0.23, 0.62, 4, 0.05, 2.14, 0, 1.44], [0.36, 0.52, 1, 0.1, 2.0, 0.1, 0.74]],
  word: [[0.43, 0.49, -8, 0, 0, 0, 0.172], [0.436, 0.42, -8, 0, 0, 0, 0], null, null, null, null, null, null],
  wedge: [[0.198, 0.66, 0.4, 0, 0.3, 0, 0.22], [0.0, 0.6, 0.5, 0, 0.95, 0.2, 0.26], [0.015, 0.65, 1, 0, 0.8, 0.15, 0.36], [-0.3, 0.62, 4, 0, 1, 0.3, 0], null, null, null, null],
  half: [[0.708, 0.535, -1.8, 0, -1.05, 0, 0.214], [1.15, 0.45, -1.8, 0, -1, 0, 0.2], null, null, null, null, null, null],
  lT: [[0.327, 0.617, -0.2, 0.3, 1, 0, 0.123], [0.142, 0.552, 0, 0.4, 2, 0.2, 0.18], [0.31, 0.364, 0.5, 0.5, 2.5, 0.1, 0.3], [0.32, 1.4, 1, 1, 3, 0, 0.3], [0.508, 0.078, -2, 0, 2, 0, 0.12], [0.36, 0.03, 2, 0.4, 1, 0, 0.14], [0.62, 0.08, 0, 0, 2, 0, 0], [0.159, 0.15, -1, 0.3, 1, 0, 0.13]],
  lL: [[0.289, 0.725, 0.3, 0, 2, 0.3, 0.12], [0.098, 0.675, 0.2, 0.2, 1, 0, 0.195], [0.227, 0.636, 0.8, 0.3, 1.5, 0.2, 0.34], [0.2, 1.4, 1, 0, 2, 0, 0.34], [0.117, 0.714, 0, 0, 1, 0, 0.14], null, null, [0.356, 0.11, 0, 0, 2, 0, 0.1]],
  lR: [[0.358, 0.734, 0.5, 0.2, 0.5, 0, 0.145], [0.208, 0.688, 0.4, 0.3, 0.6, 0, 0.195], [0.397, 0.61, 1, 0.3, 0.4, 0, 0.27], [0.45, 1.4, 1, 0, 1, 0, 0.27], [0.917, 0.513, -1, 0, 1, 0, 0.115], [0.83, 0.42, 0, 0, 1, 0, 0], [0.8, 0.5, 0, 0, 2, 0, 0], [0.838, 0.37, 0, 0, 1, 0, 0.14]],
  lh: [[0.54, 0.717, 0.3, 0, -0.3, 0, 0.11], [0.6, 0.9, 0.3, 0, -0.3, 0, 0], null, null, null, null, null, null],
  lin: [[0.42, 0.6, -0.6, 0, -0.6, 0, 0], [0.405, 0.461, -0.6, 0, -0.6, 0, 0.143], [0.44, 0.47, -1, 0, -0.4, 0, 0.17], [0.44, 0.47, -1, 0, -0.4, 0, 0], null, null, null, null],
  sl: [[0.567, 0.85, 1.2, 0, 0, 0, 0.149], [0.557, 0.955, 1.5, 1.15, 0, 0, 0.195], [0.936, 0.696, 0.5, 0.1, 0, 0, 0.22], [1.2, 0.8, 0.5, 0.3, 0, 0, 0.22], [0.303, 0.266, -1, 0.5, 0, 0.3, 0.117], null, null, null],
  sl2: [[0.6, 0.9, 1, 0, 0, 0, 0], null, null, null, [0.62, 0.85, 1, 1.1, 0, -0.3, 0.12], null, null, null],
};
// fill gaps: copy the nearest defined state, at size 0
for (const k in KEYS) {
  const a = KEYS[k];
  for (let i = 0; i < STATES; i++) if (!a[i]) {
    let j = i; while (j >= 0 && !a[j]) j--;
    if (j < 0) { j = i; while (!a[j]) j++; }
    a[i] = a[j].slice(0, 6).concat(0);
  }
}
const S = (arr, p) => {
  const i = clamp(Math.floor(p), 0, STATES - 2), t = ease(clamp(p - i, 0, 1));
  return typeof arr[0] === "number" ? lerp(arr[i], arr[i + 1], t) : arr[i].map((v, j) => lerp(v, arr[i + 1][j], t));
};
const split = [0, 1, 0, 0, 0, 0, 0, 0], ringS = [0, 0, 0, 0, 1, 0, 0, 0], gnd = [1, 1, 1, 1, 0, 0, 0, 0];
const palmK = [1, 0.35, 0.1, 0, 0, 0, 0, 0], floorK = [0, 0, 0, 0, 0, 0, 0, 1];
const bgK = [[227, 232, 231], [230, 235, 234], [230, 235, 234], [230, 235, 234], [22, 99, 75], [255, 74, 38], [255, 74, 38], [255, 74, 38]];
const glowK = [[244, 246, 245], [244, 246, 245], [244, 246, 245], [244, 246, 245], [44, 140, 104], [255, 104, 66], [255, 104, 66], [255, 120, 86]];
const camK = [[30, 12], [30, 12], [30, 12], [30, 12], [13, 28], [30, 12], [30, 12], [30, 12]];
// scroll windows [from, to] in which each text layer is fully visible
const WIN = { L0: [-1, 0.22], L1: [0.8, 1.25], L2: [1.8, 2.25], L4: [3.8, 4.3], L5: [4.72, 6.3], L6: [5.62, 6.3], L7: [6.75, 9] };
const vis = (p, [a, b], f = 0.3) => (p < a ? clamp(1 - (a - p) / f, 0, 1) : p > b ? clamp(1 - (p - b) / f, 0, 1) : 1);

/**
 * Mounts the scene. `els` holds DOM nodes the film drives: stage, bg, palm, floor, layers{id:el},
 * callouts[3], kcal, rule. Returns { dispose }. Returns null if WebGL is unavailable.
 */
export function createHalvesScene({ root, els, family, reduce }) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return null; }

  const prevCM = THREE.ColorManagement.enabled;
  THREE.ColorManagement.enabled = false;
  let disposed = false, raf = 0;

  const maxDpr = Math.min(devicePixelRatio, 1.5);
  let dpr = maxDpr;
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  els.stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

  /* studio environment for reflections */
  {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: 0x9aa6a2, side: THREE.BackSide })));
    const panel = (w, h, x, y, z, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    panel(8, 4, -7, 6, 4, 0xffffff); panel(10, 3, 6, 3, 6, 0xf0f0f0); panel(4, 10, 9, 0, -3, 0xdddddd);
    panel(14, 2, 0, 9.5, 0, 0xffffff); panel(1.4, 16, -6, 0, 7, 0xffffff); panel(1, 16, 5, 0, 8, 0xffffff);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    pm.dispose();
  }
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a948f, 0.42 * PI));
  const key = new THREE.DirectionalLight(0xfff8f0, 1.15 * PI);
  key.position.set(-7, 11, 1.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 12, bottom: -12, near: 1, far: 40 });
  // half-res shadow map with half the blur radius: same world-space softness, a quarter of the work
  key.shadow.radius = 7; key.shadow.blurSamples = 8; key.shadow.bias = -0.0006; scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.4 * PI); fill.position.set(6, 3, 8); scene.add(fill);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.16 }));
  ground.rotation.x = -PI / 2; ground.receiveShadow = true; scene.add(ground);

  let onResize = null;

  (async () => {
    // The label is drawn with Archivo, so wait (briefly) for it before painting the canvases.
    try {
      await Promise.race([
        Promise.all([document.fonts.load(`900 100px ${family}`), document.fonts.load(`600 30px ${family}`)]),
        new Promise((r) => setTimeout(r, 2500)),
      ]);
    } catch { /* draw with the fallback */ }
    if (disposed) return;

    const font = new Font(FONT);
    const C = makeTextures(family);
    const dropT = tx(C.dropBump, false); dropT.wrapS = THREE.RepeatWrapping;
    const peelT = tx(C.peel), peelB = tx(C.peelBump, false), rindT = tx(C.rind); rindT.wrapS = THREE.RepeatWrapping;
    const limeT = tx(C.limeCut);
    // Base textures; per-object variants are clone()s, which share the uploaded image.
    const labelT = tx(C.label), fleshT = tx(C.flesh);
    await yieldToMain();
    if (disposed) return;

    /* can: three segments */
    const CR = 0.42, CH = 1.9, cuts = [0, 0.5, 1.06, 1.9];
    const can = new THREE.Group(), parts = [];
    const metal = new THREE.MeshStandardMaterial({ color: 0xd6dcd9, metalness: 1, roughness: 0.22 });
    const limeCap = new THREE.MeshStandardMaterial({ map: limeT, roughness: 0.35 });
    for (let i = 0; i < 3; i++) {
      const h = cuts[i + 1] - cuts[i], t = labelT.clone(); t.wrapS = THREE.RepeatWrapping; t.offset.set(0.5, cuts[i] / CH); t.repeat.set(1, h / CH);
      const b = dropT.clone(); b.needsUpdate = true; b.offset.set(0.5, cuts[i] / CH); b.repeat.set(1, h / CH);
      const seg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(CR, CR, h, 96, 1, true), new THREE.MeshStandardMaterial({ map: t, bumpMap: b, bumpScale: 0.016, roughness: 0.2, metalness: 0.45, envMapIntensity: 1.3 }));
      body.castShadow = true; seg.add(body);
      if (i > 0) { const d = new THREE.Mesh(new THREE.CircleGeometry(CR * 0.98, 64), limeCap); d.rotation.x = PI / 2; d.position.y = -h / 2; seg.add(d); }
      if (i < 2) { const d = new THREE.Mesh(new THREE.CircleGeometry(CR * 0.98, 64), limeCap); d.rotation.x = -PI / 2; d.position.y = h / 2; seg.add(d); }
      if (i === 2) {
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(CR * 0.84, CR, 0.1, 96), metal); sh.position.y = h / 2 + 0.05; sh.castShadow = true; seg.add(sh);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(CR * 0.84, 0.022, 12, 96), metal); rim.rotation.x = PI / 2; rim.position.y = h / 2 + 0.1; seg.add(rim);
        const lid = new THREE.Mesh(new THREE.CircleGeometry(CR * 0.82, 64), new THREE.MeshStandardMaterial({ color: 0xc9cfcc, metalness: 1, roughness: 0.3 })); lid.rotation.x = -PI / 2; lid.position.y = h / 2 + 0.085; seg.add(lid);
        const tabS = new THREE.Shape(); tabS.absarc(0, 0.06, 0.11, 0, PI, false); tabS.lineTo(-0.11, -0.08); tabS.absarc(0, -0.08, 0.11, PI, PI * 2, false);
        const hole = new THREE.Path(); hole.absarc(0, 0.07, 0.05, 0, PI * 2, true); tabS.holes.push(hole);
        const tab = new THREE.Mesh(new THREE.ExtrudeGeometry(tabS, { depth: 0.015, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0xe03a2f, roughness: 0.35, metalness: 0.3 }));
        tab.rotation.x = -PI / 2; tab.position.set(0, h / 2 + 0.09, 0.08); seg.add(tab);
      }
      if (i === 0) { const bt = new THREE.Mesh(new THREE.CylinderGeometry(CR, CR * 0.86, 0.08, 96), metal); bt.position.y = -h / 2 - 0.04; bt.castShadow = true; seg.add(bt); }
      seg.userData.base = (cuts[i] + cuts[i + 1]) / 2 - CH / 2; seg.position.y = seg.userData.base; can.add(seg); parts.push(seg);
    }
    can.userData.nom = 2.0;

    /* fruit builders */
    const fleshMat = (rep) => { const t = fleshT.clone(); if (rep) { t.repeat.set(1 / (2 * rep), 1 / (2 * rep)); t.offset.set(0.5, 0.5); } return new THREE.MeshStandardMaterial({ map: t, roughness: 0.62 }); };
    function wedge(R, A, D, nom) {
      const s = new THREE.Shape(), a0 = -PI / 2 - A / 2, a1 = -PI / 2 + A / 2; s.moveTo(0, 0); s.absarc(0, 0, R, a0, a1, false); s.lineTo(0, 0);
      const g = new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 36 });
      g.translate(0, R * 0.55, -D / 2);
      const m = new THREE.Mesh(g, [fleshMat(R), new THREE.MeshStandardMaterial({ color: 0xe9564a, roughness: 0.7 })]);
      const bg = new THREE.CylinderGeometry(R + 0.014, R + 0.014, D + 0.02, 36, 1, true, -A / 2, A); bg.rotateX(PI / 2); bg.translate(0, R * 0.55, 0);
      const band = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ map: rindT, roughness: 0.45, side: THREE.DoubleSide }));
      m.castShadow = band.castShadow = true;
      const grp = new THREE.Group(), inner = new THREE.Group(); inner.add(m, band); grp.add(inner); grp.userData.nom = nom; return grp;
    }
    function chunk() {
      const A = (PI * 2) / 5 - 0.14, D = 0.4, sh = new THREE.Shape(); sh.moveTo(0, 0); sh.absarc(0, 0, 1, PI / 2 - A / 2, PI / 2 + A / 2, false); sh.lineTo(0, 0);
      const g = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 40 });
      g.rotateX(PI / 2); g.translate(0, D / 2, 0);
      const fm = fleshMat(1); fm.color.set(0xc8c8c8);
      const m = new THREE.Mesh(g, [fm, new THREE.MeshStandardMaterial({ color: 0xb93a30, roughness: 0.7 })]);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1.022, 1.022, D + 0.04, 40, 1, true, -A / 2, A), new THREE.MeshStandardMaterial({ map: rindT, roughness: 0.35, metalness: 0.05, side: THREE.DoubleSide }));
      const pith = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, D + 0.035, 40, 1, true, -A / 2, A), new THREE.MeshStandardMaterial({ color: 0xe8efd2, roughness: 0.6, side: THREE.DoubleSide }));
      pith.scale.setScalar(0.985);
      const grp = new THREE.Group(); m.castShadow = band.castShadow = true; grp.add(m, band, pith); grp.rotation.order = "YXZ"; grp.userData.nom = 1; return grp;
    }
    function halfMelon() {
      const r = 0.75, grp = new THREE.Group(), inner = new THREE.Group();
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 32, 0, PI * 2, 0, PI / 2), new THREE.MeshStandardMaterial({ map: rindT, roughness: 0.4 }));
      const cap = new THREE.Mesh(new THREE.CircleGeometry(r, 96), new THREE.MeshStandardMaterial({ map: fleshT, roughness: 0.6, side: THREE.DoubleSide }));
      cap.rotation.x = PI / 2; dome.castShadow = true; inner.add(dome, cap); inner.rotation.x = -PI / 2; grp.add(inner); grp.userData.nom = 1.5; return grp;
    }
    const peelMat = new THREE.MeshStandardMaterial({ map: peelT, bumpMap: peelB, bumpScale: 0.006, roughness: 0.55 });
    function lime() {
      const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(0.32, 64, 40), peelMat); m.scale.set(1, 1.08, 1); m.castShadow = true;
      const nub = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshStandardMaterial({ color: 0x7b7a2a, roughness: 0.8 })); nub.position.y = 0.345;
      g.add(m, nub); g.rotation.z = rnd(-1, 1); g.userData.nom = 0.66; return g;
    }
    function limeHalf() {
      const g = new THREE.Group(), inner = new THREE.Group();
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 64, 24, 0, PI * 2, 0, PI / 2), peelMat); dome.castShadow = true;
      const cap = new THREE.Mesh(new THREE.CircleGeometry(0.32, 64), new THREE.MeshStandardMaterial({ map: limeT, roughness: 0.3, side: THREE.DoubleSide })); cap.rotation.x = PI / 2;
      inner.add(dome, cap); inner.rotation.x = -PI / 2; g.add(inner); g.userData.nom = 0.64; return g;
    }
    function slice() {
      const face = new THREE.MeshStandardMaterial({ map: limeT, roughness: 0.3 });
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 64), [new THREE.MeshStandardMaterial({ color: 0x5b8f22, roughness: 0.5 }), face, face]);
      m.castShadow = true; const g = new THREE.Group(); g.add(m); g.userData.nom = 0.6; return g;
    }

    /* 3D letters */
    const white = new THREE.MeshStandardMaterial({ color: 0xf2f5f4, roughness: 0.85, metalness: 0 });
    const word = new THREE.Group();
    {
      const g = new TextGeometry("HALVES", { font, size: 1, depth: 0.55, curveSegments: 6, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2 });
      g.computeBoundingBox(); const bb = g.boundingBox; g.translate(-(bb.max.x + bb.min.x) / 2, -(bb.max.y + bb.min.y) / 2, -0.28);
      const m = new THREE.Mesh(g, white); m.castShadow = m.receiveShadow = true; word.add(m); word.userData.nom = 0.69;
    }
    // a ring of words that wraps around the can in the press room
    const ring = new THREE.Group(), ringL = [], RR = 4.3;
    {
      const txt = "COLD-PRESSED WATERMELON · NEVER FROM CONCENTRATE · ";
      let u1 = 0; for (const ch of txt) u1 += (FONT.glyphs[ch] || FONT.glyphs[" "]).ha / 1000 + 0.05;
      const LOOP = 1.4, sz = (LOOP * PI * 2 * RR * 0.9) / u1; ring.userData.loop = LOOP;
      let adv = 0; const gl = [];
      for (const ch of txt) { const gd = FONT.glyphs[ch] || FONT.glyphs[" "]; gl.push([ch, adv, (gd.ha / 1000) * sz]); adv += (gd.ha / 1000) * sz + 0.05 * sz; }
      for (const [ch, a0, w] of gl) {
        if (ch === " ") continue;
        const g = new TextGeometry(ch, { font, size: sz, depth: 0.16, curveSegments: 4, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.01, bevelSegments: 1 });
        g.translate(-w / 2, -sz * 0.35, 0);
        const m = new THREE.Mesh(g, white); m.userData.u = (a0 / adv) * LOOP; ring.add(m); ringL.push(m);
      }
    }
    function placeRing(shift) {
      const LP = ring.userData.loop;
      for (const m of ringL) {
        let u = (m.userData.u + shift) % LP; if (u < 0) u += LP;
        if (u >= 1) { m.visible = false; continue; }
        m.visible = true;
        let a, ry;
        if (u < 0.5) { a = -PI / 2 + u * 2 * PI; ry = a; } else { a = 1.5 * PI - (u - 0.5) * 2 * PI; ry = a + PI; }
        m.position.set(Math.sin(a) * RR, 0, Math.cos(a) * RR); m.rotation.y = ry;
        const e = Math.min(u % 0.5, 0.5 - (u % 0.5)); m.scale.setScalar(clamp((e - 0.015) / 0.06, 0, 1) || 0.0001);
      }
    }

    /* objects */
    const O = {
      can, word, ring, wedge: wedge(0.92, 1.02, 0.3, 0.9), half: halfMelon(), lT: lime(), lL: lime(), lR: lime(), lh: limeHalf(), lin: limeHalf(),
      sl: slice(), sl2: slice(), c1: chunk(), c2: chunk(), c3: chunk(), c4: chunk(), c5: chunk(),
    };
    for (const k in O) scene.add(O[k]);
    O.ring.userData.nom = 1;
    const chunkKeys = ["c1", "c2", "c3", "c4", "c5"];

    /* screen → world */
    const ray = new THREE.Vector3(); let ASP = 1.71;
    function setCam(f, z) { cam.fov = f * (ASP < 1 ? 1.45 : 1); cam.position.set(0, (1.7 * z) / 12, z); cam.lookAt(0, 0.35, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
    function world(spec) {
      const [sx, sy, z] = spec, mob = ASP < 1.2, x = mob ? 0.5 + (sx - 0.5) * 0.92 : sx;
      ray.set(x * 2 - 1, 1 - sy * 2, 0.5).unproject(cam).sub(cam.position).normalize();
      const t = (z - cam.position.z) / ray.z; return [cam.position.x + ray.x * t, cam.position.y + ray.y * t, z];
    }
    function scaleFor(spec, nom) { const d = cam.position.z - spec[2]; return ((spec[6] * 2 * d * Math.tan((cam.fov * PI) / 360)) / nom) * (ASP < 1.2 ? Math.max(0.5, ASP / 1.5) : 1); }
    let W = {};
    function bake() {
      W = {};
      for (const k in KEYS) {
        const nom = O[k].userData.nom || 1;
        W[k] = KEYS[k].map((s, i) => { setCam(...camK[i]); const p = world(s); return [p[0], p[1], p[2], s[3], s[4], s[5], scaleFor(s, nom)]; });
      }
      // chunks fan out around the can in the press room
      const cs = W.can[4], cScale = cs[6];
      chunkKeys.forEach((k, j) => {
        const a = (j / 5) * PI * 2 + 0.2, r = 0.72 * cScale;
        const st = [cs[0] + Math.sin(a) * r, cs[1] - 0.42 * cScale, cs[2] + Math.cos(a) * r, 0.55, a, 0, cScale * 1.8];
        const hidden = st.slice(0, 6).concat(0.0001);
        W[k] = [hidden, hidden, hidden, [cs[0], cs[1], cs[2], 0, a, 0, 0.0001], st, [st[0] * 1.6, st[1] + 2, st[2] + 3, 0.6, a + 1, 0, 0.0001], hidden, hidden];
      });
      setCam(...camK[7]); const o = world([0.46, 0.143, 0, 0, 0, 0, 0]);
      W.c1[7] = [o[0], o[1], 0, 0.7, 0.4, 0.5, scaleFor([0, 0, 0, 0, 0, 0, 0.2], 1)]; W.c1[6] = W.c1[7].slice(0, 6).concat(0.0001);
      // ground under the hero can
      const cb = W.can[0]; ground.position.y = cb[1] - cb[6] * 1.0; setCam(...camK[0]);
    }
    onResize = () => { const w = innerWidth, h = innerHeight; ASP = w / h; renderer.setSize(w, h, false); cam.aspect = ASP; bake(); };
    addEventListener("resize", onResize); onResize();

    // Warm-up: with every object visible (including ones that only appear deep in the scroll),
    // compile all shader programs and upload all textures now, so scrolling never hits a compile.
    scene.traverse((o) => { o.visible = true; });
    await renderer.compileAsync(scene, cam);
    if (disposed) return;
    scene.traverse((o) => {
      for (const mat of [].concat(o.material || [])) for (const v of Object.values(mat)) if (v?.isTexture) renderer.initTexture(v);
    });
    renderer.render(scene, cam); // also builds the shadow-depth programs
    if (disposed) return;
    els.stage.dataset.ready = "1"; // CSS fades the canvas in

    const v3 = new THREE.Vector3();
    const proj = (obj, lx, ly) => { v3.set(lx, ly, 0); obj.localToWorld(v3); v3.project(cam); return [((v3.x + 1) / 2) * innerWidth, ((1 - v3.y) / 2) * innerHeight]; };
    const layerEntries = Object.entries(els.layers);

    // Write a style only when its value changes: avoids needless style recalcs every frame.
    const memo = new Map();
    const put = (el, prop, v) => {
      let c = memo.get(el); if (!c) memo.set(el, (c = {}));
      if (c[prop] !== v) { c[prop] = v; el.style[prop] = v; }
    };
    let kcalShown = -1;

    // Adaptive resolution: if frames stay slow, drop to 1x pixels (never climbs back, so no flicker).
    let slowFrames = 0, sampled = 0;

    let sp = scrollY / innerHeight, last = performance.now();
    const t0 = performance.now(), m = reduce ? 0 : 1;
    function frame(now) {
      const rawDt = (now - last) / 1000;
      const dt = Math.min(0.05, rawDt); last = now; const t = now / 1000;
      if (dpr > 1 && !document.hidden && rawDt < 0.5) {
        sampled++; if (rawDt > 1 / 40) slowFrames++;
        if (sampled >= 90) {
          if (slowFrames > 45) { dpr = 1; renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); }
          sampled = slowFrames = 0;
        }
      }
      const p = clamp(scrollY / innerHeight, 0, STATES - 1);
      sp = reduce ? p : sp + (p - sp) * Math.min(1, dt * 6);
      if (Math.abs(p - sp) < 0.0005) sp = p;
      const intro = reduce ? 0 : clamp(1 - (now - t0 - 300) / 2200, 0, 1), ie = ease(intro) * clamp(1 - sp * 2, 0, 1);
      // background
      const bc = S(bgK, sp), gc = S(glowK, sp);
      put(els.bg, "background", `radial-gradient(85% 75% at 55% 48%,rgb(${gc.map(Math.round)}),rgb(${bc.map(Math.round)}))`);
      put(els.palm, "opacity", S(palmK, sp).toFixed(3)); put(els.floor, "opacity", S(floorK, sp).toFixed(3));
      const dark = sp > 3.5;
      if (dark !== (root.dataset.dark === "1")) root.dataset.dark = dark ? "1" : "0";
      ground.material.opacity = 0.22 * S(gnd, sp); const ck = S(camK, sp); setCam(ck[0], ck[1]);
      // objects
      for (const k in W) {
        if (k === "ring") continue;
        const s = S(W[k], sp), o = O[k], ph = k.length * 1.3 + k.charCodeAt(0);
        let [x, y, z, rx, ry, rz, sc] = s;
        if (ie > 0 && k !== "word") {
          const ex = x - W.can[0][0];
          x += ex * 0.9 * ie; y += (1.5 + Math.sin(ph) * 1.2) * ie; z += Math.cos(ph) * 2 * ie;
          rx += Math.sin(ph * 3) * 2 * ie; ry += Math.cos(ph * 2) * 2 * ie; rz += Math.sin(ph) * 1.5 * ie;
        }
        const float = k === "word" ? 0 : 0.035 * Math.sin(t * 0.9 + ph) * m * (1 - clamp(1 - Math.abs(sp), 0, 1) * 0.6);
        o.position.set(x, y + float, z); o.rotation.set(rx, ry + (k === "can" ? 0 : Math.sin(t * 0.4 + ph) * 0.05 * m), rz);
        o.scale.setScalar(Math.max(sc, 0.0001)); o.visible = sc > 0.002;
      }
      // can splits open on "inside", spins in the press room
      const sv = S(split, sp);
      parts[0].position.y = parts[0].userData.base - sv * 0.2; parts[2].position.y = parts[2].userData.base + sv * 0.22;
      parts[2].rotation.x = sv * 0.18; parts[1].rotation.y = sv * 0.25; parts[0].rotation.x = -sv * 0.06;
      const w4 = clamp(1 - Math.abs(sp - 4), 0, 1); can.rotation.y += Math.sin(t * 0.5) * 0.5 * w4 * m;
      // ring of words follows the can
      const cs = can.scale.x, rs = sp <= 4 ? S(ringS, sp) : clamp(1 - (sp - 4.55) / 0.4, 0, 1), grow = 1 + Math.max(0, sp - 4) * 1.6;
      ring.visible = rs > 0.01; ring.scale.setScalar(Math.max(0.0001, ((rs * grow * W.can[4][6]) / 1.19) * 0.97));
      ring.position.set(can.position.x, can.position.y - 0.12 * cs, can.position.z + Math.max(0, sp - 4) * 3);
      ring.rotation.set(0.3 - Math.max(0, sp - 4) * 0.25, 0, 0); placeRing(t * 0.012 * (m || 0.3));
      // text layers
      for (const [id, el] of layerEntries) {
        const v = vis(sp, WIN[id]);
        put(el, "opacity", v.toFixed(3)); put(el, "transform", `translateY(${((1 - v) * 14).toFixed(1)}px)`); put(el, "visibility", v > 0.01 ? "visible" : "hidden");
      }
      // callouts point at the can segments
      if (sp > 0.4 && sp < 1.6) {
        const edge = parts.map((s) => proj(s, CR, 0)), colX = Math.max(innerWidth * 0.485, edge[2][0] + 90);
        els.callouts.forEach((c, i) => {
          const [x, y] = edge[2 - i];
          put(c, "left", colX.toFixed(1) + "px"); put(c, "top", y.toFixed(1) + "px"); put(c.firstChild, "width", Math.max(20, colX - x - 20).toFixed(1) + "px");
        });
      }
      // calorie counter
      const kv = ease(clamp((sp - 4.45) / 0.5, 0, 1)), kc = Math.round(68 * kv);
      if (kc !== kcalShown) { kcalShown = kc; els.kcal.textContent = kc; }
      put(els.rule, "transform", `scaleX(${kv.toFixed(3)})`);
      renderer.render(scene, cam);
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  })();

  return {
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      if (onResize) removeEventListener("resize", onResize);
      const seen = new Set();
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const mat of [].concat(o.material || [])) {
          if (seen.has(mat)) continue; seen.add(mat);
          for (const v of Object.values(mat)) if (v?.isTexture) v.dispose();
          mat.dispose();
        }
      });
      scene.environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      THREE.ColorManagement.enabled = prevCM;
    },
  };
}
