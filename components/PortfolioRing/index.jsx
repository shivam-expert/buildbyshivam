"use client";

import { useEffect, useRef, useState } from "react";
import "./ring.css";

/* Contact links in the top-right nav. Fill these in before shipping. */
const INSTAGRAM_URL = "https://instagram.com/buildbyshivam";
const X_URL = ""; // e.g. "https://x.com/<handle>" — the X button hides while this is empty
const EMAIL = ""; // e.g. "hello@example.com" — "Let’s talk" falls back to Instagram while this is empty

const PROJ = [
  { t: "Terra", h: "Ceramics,\nslow made.", tag: "Shopify · Horizon theme", bg: "#efe6da", fg: "#2a1d14", ac: "#b5582f", v: "arch", serif: true },
  { t: "Ornate", h: "Jewelry,\nquietly bold.", tag: "Shopify sections", bg: "#120f0c", fg: "#f3e7cf", ac: "#c9a45c", v: "chrome", serif: true },
  { t: "Fintech", h: "Money,\nmade legible.", tag: "Next.js · Tailwind", bg: "#0a1233", fg: "#ffffff", ac: "#4f7cff", v: "orb" },
  { t: "Healthcare", h: "Care that\nfeels close.", tag: "React · Accessibility", bg: "#0c2a33", fg: "#e3f6fa", ac: "#1f9bb0", v: "wave" },
  { t: "Exhibitions", h: "Booths that\npull a crowd.", tag: "WordPress", bg: "#e2401f", fg: "#ffffff", ac: "#ffd2b8", v: "arch" },
  { t: "Motion", h: "Scroll,\nand it moves.", tag: "GSAP · ScrollTrigger", bg: "#07110d", fg: "#c8ffd9", ac: "#34e08a", v: "wave" },
  { t: "Events", h: "Save\nthe date.", tag: "Wix Studio", bg: "#5b22c9", fg: "#ffffff", ac: "#ff8ad8", v: "chrome" },
  { t: "Portfolio", h: "Agentic\nportfolio.", tag: "Next.js · AI", bg: "#111111", fg: "#ffffff", ac: "#ff6a2b", v: "ring" },
  { t: "Launch", h: "Live in\na week.", tag: "Landing page · Tailwind", bg: "#16110d", fg: "#f4f1ea", ac: "#ff6a2b", v: "orb", serif: true },
  { t: "Dashboard", h: "Numbers at\na glance.", tag: "React · Charts", bg: "#0d1b2a", fg: "#dbe9ff", ac: "#59c3ff", v: "ring" },
  { t: "Clinic", h: "Book in\ntwo taps.", tag: "Next.js · Booking flow", bg: "#ffffff", fg: "#12324a", ac: "#3b82f6", v: "wave" },
  { t: "Expo 3D", h: "Step inside\nthe stand.", tag: "GSAP · WebGL", bg: "#1a0d07", fg: "#ffd9c2", ac: "#ff7a3d", v: "chrome" },
];

/* The small accent shape on each card, as a React style object. */
const MASK = "radial-gradient(circle, transparent 38%, #000 40%, #000 68%, transparent 70%)";
const VIS = (p) => ({
  orb: { right: -30, bottom: -50, width: 200, height: 200, borderRadius: "50%", background: `radial-gradient(circle at 40% 40%, #ffffffaa 0, ${p.ac} 28%, transparent 70%)` },
  ring: { right: 24, top: 40, width: 120, height: 120, borderRadius: "50%", border: `2px solid ${p.ac}`, boxShadow: `0 0 34px ${p.ac}99, inset 0 0 26px ${p.ac}77` },
  wave: { left: "-20%", right: "-20%", bottom: -36, height: 96, borderRadius: "50%", background: p.ac, filter: "blur(16px)", opacity: 0.8 },
  arch: { right: 24, bottom: 0, width: 100, height: 138, borderRadius: "50px 50px 0 0", background: p.ac },
  chrome: { right: -10, top: 30, width: 170, height: 170, borderRadius: "50%", background: `conic-gradient(from 40deg, ${p.ac}, #ffffff, ${p.bg}, ${p.ac}, #ffd36b, ${p.ac})`, WebkitMask: MASK, mask: MASK, filter: "blur(1px)" },
})[p.v];

const R = 900, N = 15, ROWY = [-230, 0, 230], MTOP = 277, SPD = [5, -3.5, 7];
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (t) => t * t * (3 - 2 * t);
const cl = (t) => Math.max(0, Math.min(1, t));

/* Camera path: p 0→0.5 descends into the ring from above, 0.5→1 tilts level and pulls back to the wall. */
function camAt(p) {
  if (p < 0.5) {
    const t = ss(p / 0.5);
    return { phi: -90, y: lerp(-1150, -120, t), z: 0, P: lerp(340, 520, t) };
  }
  const t = ss((p - 0.5) / 0.5);
  return { phi: lerp(-90, -2, t), y: lerp(-120, 140, t), z: lerp(0, 600, t), P: lerp(520, 1350, t) };
}

/* Stacked rock discs that form the plinth the figure stands on. */
const DOME = Array.from({ length: 15 }, (_, k) => {
  const h = (k / 15) * 109, r = Math.max(22, 230 * Math.sqrt(1 - h / 112)), sh = 150 + k * 5;
  return {
    style: {
      left: -r, top: -r, width: 2 * r, height: 2 * r,
      transform: `translateY(${379 - h}px) rotateX(90deg)`,
      backgroundColor: `rgb(${sh + 60},${sh - 22},${sh - 85})`,
      filter: `brightness(${(0.92 + k * 0.03).toFixed(2)})`,
    },
  };
});

/* Three rows of fifteen cards on a cylinder of radius R. */
const ROWS = ROWY.map((y, ri) =>
  Array.from({ length: N }, (_, i) => {
    const p = PROJ[(i * 5 + ri * 3) % PROJ.length];
    const idx = ri * N + i;
    return {
      key: `${ri}-${i}`,
      p,
      num: `${String(idx + 1).padStart(2, "0")} / ${N * 3}`,
      style: {
        background: p.bg,
        color: p.fg,
        transform: `rotateY(${(i * 360) / N + (ri === 1 ? 12 : 0)}deg) translateZ(-${R}px) translateY(${y}px)`,
        animationDelay: `${(0.15 + ri * 0.25 + i * 0.045).toFixed(2)}s`,
      },
      vis: VIS(p),
    };
  })
);

const VIEWS = ["view-front", "view-quarter", "view-side", "view-back"];

export default function PortfolioRing() {
  const [wall, setWall] = useState(false);
  const [tip, setTip] = useState(null);

  const rootRef = useRef(null);
  const glowRef = useRef(null);
  const orgRef = useRef(null);
  const stageRef = useRef(null);
  const worldRef = useRef(null);
  const rowRefs = useRef([]);
  const domeRefs = useRef([]);
  const topRef = useRef(null);
  const figRef = useRef(null);
  const standRef = useRef(null);
  const flipRef = useRef(null);
  const viewRefs = useRef([]);
  const sideLRef = useRef(null);
  const sideRRef = useRef(null);

  // Animation state lives outside React so the 60fps loop never re-renders.
  const sim = useRef({ p: 0, tp: 0, yaw: 0, ty: 0, vy: 0, spins: [0, 0, 0], view: 0, lastLit: -1, wall: false, drag: null });
  const floorDimRef = useRef(null);

  useEffect(() => {
    const s = sim.current;
    const root = rootRef.current;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const apply = () => {
      const c = camAt(s.p), p = s.p;
      stageRef.current.style.perspective = c.P + "px";
      worldRef.current.style.transform = `translateZ(${c.P}px) rotateX(${c.phi}deg) translate3d(0,${-c.y}px,${-c.z}px) rotateY(${s.yaw}deg)`;
      rowRefs.current.forEach((r, i) => { if (r) r.style.transform = `rotateY(${s.spins[i]}deg)`; });

      figRef.current.style.transform = `translate3d(0,${MTOP}px,0) rotateY(${-s.yaw}deg) rotateX(${-c.phi}deg)`;
      const stand = cl((c.phi + 75) / 25);
      standRef.current.style.opacity = stand;
      topRef.current.style.transform = `translate3d(0,${MTOP - 90}px,0) rotateX(90deg)`;
      topRef.current.style.opacity = 1 - stand;

      // Pick the figure photo that matches the viewing angle; mirror it for the other side.
      const a = ((-s.yaw % 360) + 540) % 360 - 180, aa = Math.abs(a);
      const v = aa < 25 ? 0 : aa < 70 ? 1 : aa < 115 ? 2 : 3;
      if (v !== s.view) {
        viewRefs.current.forEach((im, i) => { if (im) im.style.opacity = i === v ? 1 : 0; });
        s.view = v;
      }
      flipRef.current.style.transform = a < 0 ? "scaleX(-1)" : "none";

      const lit = cl(p / 0.2);
      if (lit !== s.lastLit) {
        s.lastLit = lit;
        const dim = String(1 - lerp(0.18, 1, lit));
        floorDimRef.current.style.opacity = dim;
        domeRefs.current.forEach((d) => { if (d) d.style.opacity = dim; });
      }
      orgRef.current.style.opacity = cl((p - 0.1) / 0.3);
      glowRef.current.style.opacity = 1 - cl((p - 0.05) / 0.3);
      const fade = String(1 - cl(p / 0.12));
      sideLRef.current.style.opacity = fade;
      sideRRef.current.style.opacity = fade;
    };

    let last = performance.now(), raf = 0;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const ease = (k) => (reduce ? 1 : 1 - Math.exp(-k * dt));
      s.p += (s.tp - s.p) * ease(2.4);
      if (Math.abs(s.tp - s.p) < 0.0002) s.p = s.tp;
      // After a drag is released the wall keeps gliding and slows down.
      if (!s.drag && Math.abs(s.vy) > 0.01) {
        s.ty += s.vy * dt;
        s.vy *= Math.exp(-3.2 * dt);
      }
      s.yaw += (s.ty - s.yaw) * ease(7);
      const still = reduce ? 0 : 1 - cl(s.p * 2.2);
      for (let i = 0; i < 3; i++) s.spins[i] += SPD[i] * dt * still;
      apply();
      const w = s.p > 0.5;
      if (w !== s.wall) { s.wall = w; setWall(w); setTip(null); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const onWheel = (e) => {
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      const dy = Math.max(-120, Math.min(120, e.deltaY * unit));
      s.tp = cl(s.tp + dy / 1800);
    };
    const onDown = (e) => {
      if (e.target.closest("a, .hint, .all")) return;
      s.drag = { x: e.clientX, y: e.clientY, yaw: s.ty, tp: s.tp, touch: e.pointerType !== "mouse", lx: e.clientX, lt: performance.now() };
      s.vy = 0;
    };
    const onMove = (e) => {
      const d = s.drag;
      if (!d) return;
      s.ty = d.yaw + (e.clientX - d.x) * 0.12;
      const now = performance.now(), dtm = Math.max(1, now - d.lt);
      s.vy = lerp(s.vy, ((e.clientX - d.lx) * 0.12 * 1000) / dtm, 0.35); // deg per second
      d.lx = e.clientX; d.lt = now;
      if (d.touch) s.tp = cl(d.tp - (e.clientY - d.y) / 700);
    };
    const onUp = () => {
      // A pause before letting go means no fling.
      if (s.drag && performance.now() - s.drag.lt > 80) s.vy = 0;
      s.drag = null;
    };
    const onKey = (e) => {
      if (e.target.closest?.("input, textarea, [contenteditable]")) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") s.tp = cl(s.tp + 0.25);
      else if (e.key === "ArrowUp" || e.key === "PageUp") s.tp = cl(s.tp - 0.25);
      else if (e.key === "ArrowLeft") s.ty -= 20;
      else if (e.key === "ArrowRight") s.ty += 20;
    };

    root.addEventListener("wheel", onWheel, { passive: true });
    root.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const toggle = () => { const s = sim.current; s.tp = s.tp > 0.5 ? 0 : 1; };
  const showTip = (c) => () => { if (sim.current.p > 0.6) setTip({ num: c.num, t: c.p.t, tag: c.p.tag }); };
  const hideTip = () => setTip(null);

  const talkHref = EMAIL ? `mailto:${EMAIL}` : INSTAGRAM_URL;

  return (
    <main ref={rootRef} className="pring">
      <div className="glow-wrap" aria-hidden="true">
        <div ref={glowRef} className="glow" />
      </div>
      <div ref={orgRef} className="orange" aria-hidden="true" />

      <div ref={stageRef} className="stage">
        <div ref={worldRef} className="world">
          <div className="floor" aria-hidden="true">
            <div ref={floorDimRef} className="dim" />
          </div>
          {DOME.map((d, k) => (
            <div key={k} className="rock" aria-hidden="true" style={d.style}>
              <div ref={(n) => { domeRefs.current[k] = n; }} className="dim" />
            </div>
          ))}

          {ROWS.map((row, ri) => (
            <div key={ri} ref={(n) => { rowRefs.current[ri] = n; }} className="row">
              {row.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  className="card"
                  aria-label={`${c.p.t} — ${c.p.tag}`}
                  onMouseEnter={showTip(c)}
                  onMouseLeave={hideTip}
                  onFocus={showTip(c)}
                  onBlur={hideTip}
                  style={c.style}
                >
                  <span className="card-vis" aria-hidden="true" style={c.vis} />
                  <span className="card-top" aria-hidden="true">
                    <span>{c.p.t}</span>
                    <span className="card-nav"><span>Work</span><span>About</span><span>Contact</span></span>
                    <span className="card-pill" style={{ background: c.p.ac, color: c.p.bg }}>Get started</span>
                  </span>
                  <span className="card-body" aria-hidden="true">
                    <span className={`card-h${c.p.serif ? " serif" : ""}`}>{c.p.h}</span>
                    <span className="card-tag">{c.p.tag}</span>
                  </span>
                </button>
              ))}
            </div>
          ))}

          <div ref={topRef} className="top-view" aria-hidden="true">
            <div className="hat" />
            <div className="head" />
          </div>

          <div ref={figRef} className="fig">
            <div ref={standRef} className="stand">
              <div ref={flipRef} className="flip">
                {VIEWS.map((v, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={v}
                    ref={(n) => { viewRefs.current[i] = n; }}
                    className="fv"
                    src={`/portfolio-ring/${v}.webp`}
                    alt={i === 0 ? "Shivam" : ""}
                    draggable={false}
                    style={{ opacity: i === 0 ? 1 : 0 }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="vignette" aria-hidden="true" />
      <h1 className="sr-only">Shivam — frontend developer</h1>
      <p ref={sideLRef} className="side l">Freelance frontend developer building in React, Next.js, Shopify, WordPress and GSAP.</p>
      <p ref={sideRRef} className="side r">From the first sketch to a fully functional website. One developer, no handoffs.</p>

      {tip && (
        <div className="tip" role="status">
          <span className="tip-num">{tip.num}</span>
          <span className="tip-t">{tip.t}</span>
          <span className="tip-tag">{tip.tag}</span>
        </div>
      )}

      <nav className="topnav" aria-label="Contact">
        <a className="pill-link" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
          <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
          </svg>
          Instagram
        </a>
        {X_URL && (
          <a className="pill-link" href={X_URL} target="_blank" rel="noopener noreferrer" aria-label="X" style={{ width: 44, justifyContent: "center", padding: 0 }}>
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M4 4l16 16M20 4L4 20" />
            </svg>
          </a>
        )}
        <a className="pill-link cta" href={talkHref} {...(EMAIL ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
          Let’s talk
        </a>
      </nav>

      <button type="button" className="hint" onClick={toggle}>
        {wall ? "Drag to spin the wall · hover a work to see the case" : "Scroll to step into my work"}
      </button>
      <button type="button" className="all" onClick={toggle}>
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
        {wall ? "Back to intro" : "All work"}
      </button>
    </main>
  );
}
