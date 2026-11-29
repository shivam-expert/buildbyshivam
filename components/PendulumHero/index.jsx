"use client";

import { useEffect, useRef, useState } from "react";
import "./pendulum.css";

/* One flat colour field per industry: q = the question side, a = the answer the tag wipes in. */
const THEMES = [
  { id: "Agency", dot: "#e4582f", brand: ["kite", "studio"], cta: "Say hello", cbg: "#1f1311", cink: "#f6ece4", wd: 112, m: "#e4582f", icon: "eye",
    q: { bg: "#e3582f", ink: "#1e1210", t: "Stuck on a site?", s: "Brand, build and launch — one small team." },
    a: { bg: "#e3582f", ink: "#f4e8dd", t: "Leave it to us.", s: "Live in four weeks, not four months." } },
  { id: "Coffee", dot: "#ddd0c6", brand: ["dune", "roasters"], cta: "Shop beans", cbg: "#b8835f", cink: "#1d120c", wd: 72, m: "#c99470",
    q: { bg: "#d6c8b8", ink: "#a8673f", t: "Running on empty?", s: "Small-batch beans, roasted every Tuesday." },
    a: { bg: "#cdbdab", ink: "#1b1311", t: "Refilled.", s: "Fresh bags at your door by Friday." } },
  { id: "Fashion", dot: "#121212", brand: ["seam", "& co"], cta: "Shop the drop", cbg: "#efebe6", cink: "#121212", wd: 84, m: "#efebe6",
    q: { bg: "#ece8e2", ink: "#141414", t: "Nothing to wear?", s: "Twelve pieces. Endless outfits." },
    a: { bg: "#151515", ink: "#f1ede7", t: "Now there is.", s: "The autumn capsule is here." } },
  { id: "Gifts", dot: "#db4a8b", brand: ["bow", "& box"], cta: "Pick a gift", cbg: "#2b0f1d", cink: "#fbe7f0", wd: 100, m: "#f06aa6",
    q: { bg: "#dc4b8b", ink: "#2a0e1c", t: "Last-minute gift?", s: "Curated boxes for every kind of person." },
    a: { bg: "#dc4b8b", ink: "#f5e7ee", t: "Wrapped.", s: "Same-day delivery across the city." } },
  { id: "Fitness", dot: "#d6e44a", brand: ["pulse", "club"], cta: "Join free", cbg: "#d6e44a", cink: "#181a12", wd: 70, m: "#d6e44a",
    q: { bg: "#1a1c14", ink: "#d6e44a", t: "Skipped Monday?", s: "Thirty-minute classes, all day long." },
    a: { bg: "#d6e44a", ink: "#181a12", t: "Tuesday’s fine.", s: "First week on us. No contract." } },
  { id: "Bakery", dot: "#f0c9a3", brand: ["proof", "bakery"], cta: "Order now", cbg: "#3a1e0e", cink: "#f8e6cf", wd: 92, m: "#f0b67d",
    q: { bg: "#f3ddc1", ink: "#8a4a22", t: "Craving crust?", s: "Sourdough, laminated, baked before dawn." },
    a: { bg: "#e9b68a", ink: "#3a1e0e", t: "Oven’s warm.", s: "Pick up from 7am, every day." } },
  { id: "Software", dot: "#2f4bdc", brand: ["tallyhub", ""], cta: "Start free", cbg: "#14205e", cink: "#eef0fb", wd: 112, m: "#5b74ff",
    q: { bg: "#f1b53b", ink: "#2e4bdc", t: "Too many meetings?", s: "Async updates your team will actually read." },
    a: { bg: "#2f4bdc", ink: "#eceff9", t: "Try Tallyhub.", s: "Free for teams up to ten." } },
  { id: "Pets", dot: "#f0b84a", brand: ["fetch", "& co"], cta: "Shop toys", cbg: "#3b2a12", cink: "#f8e3b0", wd: 104, m: "#f2c14e",
    q: { bg: "#f2c14e", ink: "#3b2a12", t: "Bored pup?", s: "Tough toys, tested by very good dogs." },
    a: { bg: "#3b2a12", ink: "#f2c14e", t: "Playtime.", s: "Monthly box from $19." } },
];

const EyeIcon = () => (
  <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden="true">
    <path d="M3 20c5-8 11-12 17-12s12 4 17 12c-5 8-11 12-17 12S8 28 3 20z" />
    <circle cx="20" cy="20" r="5" fill="currentColor" stroke="none" />
  </svg>
);

/* The headline is the only text that animates, so it is set imperatively to fade out → swap → fade in. */
function Headline({ text }) {
  const ref = useRef(null);
  const shown = useRef(null);
  useEffect(() => {
    const h = ref.current;
    if (shown.current === null) { h.textContent = text; shown.current = text; return; }
    if (shown.current === text) return;
    shown.current = text;
    const out = h.animate(
      [{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(12px)" }],
      { duration: 160, easing: "ease-in", fill: "forwards" },
    );
    out.onfinish = () => {
      h.textContent = text;
      out.cancel();
      h.animate(
        [{ opacity: 0, transform: "translateY(-12px)" }, { opacity: 1, transform: "none" }],
        { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    };
  }, [text]);
  return <h1 ref={ref} />;
}

function Layer({ theme, side, className = "", layerRef, hidden }) {
  const s = theme[side];
  return (
    <div
      ref={layerRef}
      className={`layer ${className}`}
      aria-hidden={hidden || undefined}
      style={{ "--bg": s.bg, "--ink": s.ink, "--cbg": theme.cbg, "--cink": theme.cink, "--wd": `${theme.wd}%`, "--wdn": theme.wd }}
    >
      <div className="grain" />
      <div className="vig" />
      <header className="p-header">
        <div className="brand"><i /><b>{theme.brand[0]}</b><span>{theme.brand[1]}</span></div>
        <button type="button" className="cta" tabIndex={hidden ? -1 : undefined}>{theme.cta}</button>
      </header>
      <div className="hero"><Headline text={s.t} /></div>
      <div className="foot"><span className="sub">{s.s}</span><span className="hint">Grab the tag. Throw it.</span></div>
    </div>
  );
}

export default function PendulumHero({ className = "" }) {
  const [cur, setCur] = useState(0);
  const theme = THEMES[cur];

  const rootRef = useRef(null);
  const topRef = useRef(null);
  const tagRef = useRef(null);
  const lineRef = useRef(null);
  const navRef = useRef(null);

  // Keep the active industry pill in view on narrow screens.
  useEffect(() => {
    navRef.current?.querySelector(`[data-i="${cur}"]`)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [cur]);

  /* ---- pendulum: a damped swing with an energy pump so it keeps sweeping on its own ---- */
  useEffect(() => {
    const root = rootRef.current, A = topRef.current, tag = tagRef.current, ln = lineRef.current;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";

    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const PERIOD = 3.6, K = (2 * Math.PI / PERIOD) ** 2;
    let W, H, Ax, Ay, L, amp, w = 0, drag = false, thrown = -1e9, hist = [];

    const geo = () => {
      W = root.clientWidth; H = root.clientHeight; Ax = W / 2; Ay = -H * 0.9;
      const restY = W < 760 ? H * 0.8 : H * 0.79;
      L = restY - Ay;
      amp = Math.asin(Math.min(0.95, (W * (W < 760 ? 0.40 : 0.415)) / L));
    };
    geo();
    let th = -amp;

    const step = (dt) => {
      if (drag) return;
      const now = performance.now();
      let acc = -K * Math.sin(th) - 0.1 * w;
      if (!reduce && now - thrown > 700) {
        const E = 0.5 * w * w + K * (1 - Math.cos(th)), Et = K * (1 - Math.cos(amp));
        acc += 1.1 * (1 - E / Et) * w;
        if (E < Et * 0.03 && Math.abs(w) < 0.02) w += 0.06 * (th <= 0 ? 1 : -1);
      }
      w += acc * dt; th += w * dt;
      if (Math.abs(th) > 1.25) { th = Math.sign(th) * 1.25; w *= -0.4; }
    };

    const render = () => {
      const sx = Ax + L * Math.sin(th), sy = Ay + L * Math.cos(th);
      const tan = Math.tan(th), xt = Ax + (0 - Ay) * tan, xb = Ax + (H - Ay) * tan;
      // The rope's line extended to the screen edges is the wipe boundary between the two layers.
      A.style.clipPath = `polygon(-2px -2px, ${xt}px -2px, ${xb}px ${H + 2}px, -2px ${H + 2}px)`;
      const s = tag.offsetWidth, ringOff = 9;
      ln.setAttribute("x1", Ax); ln.setAttribute("y1", Ay);
      ln.setAttribute("x2", sx); ln.setAttribute("y2", sy);
      const rot = ((-th - w * 0.06) * 180) / Math.PI;
      tag.style.transform = `translate(${sx - s / 2}px,${sy + ringOff - 2}px) rotate(${rot}deg)`;
      tag.style.transformOrigin = `50% ${-(ringOff - 2)}px`;
    };

    let raf, last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      for (let i = 0; i < 4; i++) step(dt / 4);
      render();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    /* grab & throw */
    const angleAt = (x, y) => {
      const r = root.getBoundingClientRect();
      return Math.max(-1.2, Math.min(1.2, Math.atan2(x - r.left - Ax, y - r.top - Ay)));
    };
    const down = (e) => {
      drag = true; tag.classList.add("drag"); tag.setPointerCapture(e.pointerId);
      hist = [{ t: performance.now(), a: th }]; w = 0;
    };
    const move = (e) => {
      if (!drag) return;
      th = angleAt(e.clientX, e.clientY);
      const t = performance.now();
      hist.push({ t, a: th });
      while (hist.length > 2 && t - hist[0].t > 90) hist.shift();
    };
    const release = () => {
      if (!drag) return;
      drag = false; tag.classList.remove("drag");
      const a = hist[0], b = hist[hist.length - 1], dt = (b.t - a.t) / 1000;
      w = dt > 0 ? Math.max(-3.2, Math.min(3.2, (b.a - a.a) / dt)) : 0;
      thrown = performance.now();
    };
    const key = (e) => {
      if (e.key === "ArrowRight") { w += 0.5; thrown = performance.now(); }
      if (e.key === "ArrowLeft") { w -= 0.5; thrown = performance.now(); }
    };

    tag.addEventListener("pointerdown", down);
    tag.addEventListener("pointermove", move);
    tag.addEventListener("pointerup", release);
    tag.addEventListener("pointercancel", release);
    window.addEventListener("keydown", key);
    window.addEventListener("resize", geo);

    return () => {
      cancelAnimationFrame(raf);
      tag.removeEventListener("pointerdown", down);
      tag.removeEventListener("pointermove", move);
      tag.removeEventListener("pointerup", release);
      tag.removeEventListener("pointercancel", release);
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", geo);
      document.documentElement.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <main ref={rootRef} className={`pendulum ${className}`}>
      <Layer theme={theme} side="q" />
      <Layer theme={theme} side="a" className="top" layerRef={topRef} hidden />

      <nav ref={navRef} className="p-nav" aria-label="Try it for an industry">
        <span className="lbl">Try it for</span>
        {THEMES.map((t, i) => (
          <button key={t.id} type="button" data-i={i} aria-pressed={i === cur} style={{ "--d": t.dot }} onClick={() => setCur(i)}>
            <i />{t.id}
          </button>
        ))}
      </nav>

      <a className="credit" href="https://www.instagram.com/buildbyshivam/" target="_blank" rel="noopener noreferrer">
        <i>S</i>Built by <b>Shivam</b>
      </a>

      <svg className="rope" aria-hidden="true">
        <line ref={lineRef} stroke="#121015" strokeWidth="2.2" strokeLinecap="round" />
      </svg>

      <div
        ref={tagRef}
        className="tag"
        role="button"
        tabIndex={0}
        aria-label="Swinging tag — drag and throw it, or press the arrow keys to push it"
        style={{ "--m": theme.m }}
      >
        <div className="ring" />
        <div className="body">
          <div className="mark">{theme.icon === "eye" ? <EyeIcon /> : theme.brand[0][0].toUpperCase()}</div>
        </div>
      </div>
    </main>
  );
}
