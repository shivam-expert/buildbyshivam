"use client";

import { useEffect, useRef, useState } from "react";
import "./halves.css";

// Start downloading the Three.js chunk as soon as this module runs in the browser.
const sceneModule = typeof window !== "undefined" ? import("./scene") : null;

const STATES = 8; // keep in sync with STATES in ./scene
const HEADLINE = "A drink of two halves.";
const PRICE = 36;

/* Blurred palm-leaf shadow over the studio backdrop. */
function palmPaths() {
  let h = "";
  const frond = (x0, y0, x1, y1, n, len, w) => {
    for (let i = 0; i < n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * 3) * 30;
      for (const s of [-1, 1]) {
        const a = Math.atan2(y1 - y0, x1 - x0) + s * (0.9 - t * 0.3);
        const ex = x + Math.cos(a) * len * (1 - t * 0.5), ey = y + Math.sin(a) * len * (1 - t * 0.5);
        h += `<path d="M${x},${y} Q${(x + ex) / 2 + s * w},${(y + ey) / 2 - w} ${ex},${ey} Q${(x + ex) / 2 - s * w * 0.3},${(y + ey) / 2 + w * 0.4} ${x},${y}Z"/>`;
      }
    }
  };
  frond(-40, 60, 700, 260, 16, 170, 14);
  frond(1260, 20, 560, 330, 15, 150, 12);
  frond(300, -40, 900, 120, 12, 120, 10);
  return h;
}

export default function Halves({ className = "" }) {
  const [qty, setQty] = useState(1);
  const [bag, setBag] = useState(0);
  const [toast, setToast] = useState("");

  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const bgRef = useRef(null);
  const palmRef = useRef(null);
  const frondRef = useRef(null);
  const floorRef = useRef(null);
  const trackRef = useRef(null);
  const kcalRef = useRef(null);
  const ruleRef = useRef(null);

  const go = (state) => (e) => {
    e.preventDefault();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollTo({ top: state * innerHeight, behavior: reduce ? "auto" : "smooth" });
  };

  useEffect(() => {
    const root = rootRef.current;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cancelled = false, scene = null;

    frondRef.current.innerHTML = palmPaths();

    // The film is pinned; this empty track is what you scroll through (one viewport per state).
    const sizeTrack = () => { trackRef.current.style.height = `${STATES * innerHeight}px`; };
    sizeTrack();
    addEventListener("resize", sizeTrack);

    (sceneModule ?? import("./scene")).then(({ createHalvesScene }) => {
      if (cancelled) return;
      const family = getComputedStyle(root).getPropertyValue("--font-archivo").trim() || "Archivo";
      scene = createHalvesScene({
        root,
        reduce,
        family,
        els: {
          stage: stageRef.current, bg: bgRef.current, palm: palmRef.current, floor: floorRef.current,
          layers: Object.fromEntries([...root.querySelectorAll(".layer")].map((el) => [el.id, el])),
          callouts: [...root.querySelectorAll(".co")], kcal: kcalRef.current, rule: ruleRef.current,
        },
      });
      // No WebGL: scene is null and the hero copy simply stays visible (see halves.css).
    });

    return () => {
      cancelled = true;
      removeEventListener("resize", sizeTrack);
      scene?.dispose();
    };
  }, []);

  const addToBag = () => {
    setBag((b) => b + qty);
    setToast(`Added ${qty} case${qty > 1 ? "s" : ""} · $${qty * PRICE}`);
  };

  return (
    <main ref={rootRef} className={`halves ${className}`}>
      <div className="hv-bg" ref={bgRef}>
        <svg className="hv-palm" ref={palmRef} viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true">
          <g ref={frondRef} fill="#5b6b67" fillOpacity=".16" />
        </svg>
        <div className="hv-floor" ref={floorRef} />
      </div>
      <div className="hv-stage" ref={stageRef} />

      <header className="hv-nav">
        <a className="logo" href="#" onClick={go(0)}><i />HALVES</a>
        <nav aria-label="Halves">
          <a className="hide" href="#" onClick={go(1)}>Inside</a>
          <a href="#" onClick={go(5)}>Nutrition</a>
          <a href="#" onClick={go(7)}>Shop</a>
          <a className="bag" href="#" onClick={go(7)} aria-label={`Bag, ${bag} case${bag === 1 ? "" : "s"}`}>
            Bag<b><span>{bag}</span></b>
          </a>
        </nav>
      </header>

      <div className="hv-ui">
        <section className="layer" id="L0">
          <div className="foot">
            <div className="ey">Sparkling watermelon &amp; lime · 330 ml</div>
            <h1 className="x typed" aria-label={HEADLINE}>
              {[...HEADLINE].map((c, i) => (
                <span key={i} aria-hidden="true" style={{ animationDelay: `${900 + i * 45}ms` }}>{c === " " ? " " : c}</span>
              ))}
            </h1>
          </div>
        </section>

        <section className="layer" id="L1">
          <div className="ey">Inside the can</div>
          <h2 className="x">Three<br />ingredients.<br />Nothing<br />added.</h2>
          <div className="co"><i /><b>46<sup>%</sup></b><strong>Watermelon juice</strong><small>Pressed from whole fruit</small></div>
          <div className="co"><i /><b>46<sup>%</sup></b><strong>Spring water</strong><small>Carbonated at bottling</small></div>
          <div className="co"><i /><b>8<sup>%</sup></b><strong>Lime juice &amp; zest</strong><small>For a clean, sharp finish</small></div>
        </section>

        <section className="layer" id="L2">
          <h2 className="x">Lightly sparkling.</h2>
          <p>Fine, soft bubbles. Less carbonated than a cola, so the fruit stays in front.</p>
        </section>

        <section className="layer" id="L4">
          <div className="foot">
            <div className="ey">Not from concentrate</div>
            <p>About 300 g of pressed watermelon and a quarter of a lime in every can.</p>
          </div>
        </section>

        <section className="layer" id="L5">
          <div className="nut">
            <div className="rule" ref={ruleRef} />
            <div className="kc"><span ref={kcalRef}>68</span><small>kcal</small></div>
          </div>
        </section>

        <section className="layer" id="L6">
          <div className="nut">
            <table>
              <tbody>
                <tr><td>Sugars<small>all of it from the fruit</small></td><td>15 g</td></tr>
                <tr><td>Added sugar</td><td>0 g</td></tr>
                <tr><td>Sweeteners</td><td>None</td></tr>
                <tr><td>Vitamin C</td><td>24 mg</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="layer" id="L7">
          <div className="foot">
            <div className="ey">Case of 12 × 330 ml</div>
            <h2 className="x" style={{ marginTop: 8 }}>Order a case</h2>
            <p>${PRICE} · Free delivery on two cases or more.</p>
            <div className="btns">
              <div className="qty">
                <button type="button" aria-label="Fewer cases" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
                <output>{qty}</output>
                <button type="button" aria-label="More cases" onClick={() => setQty((q) => Math.min(20, q + 1))}>+</button>
              </div>
              <button type="button" className="add" onClick={addToBag}>Add to bag</button>
            </div>
            <div className="toast" aria-live="polite">{toast}</div>
          </div>
          <footer><span>© Halves Drinks Co.</span><span>Keep cold. Best at 4°C.</span></footer>
        </section>
      </div>

      <div className="hv-track" ref={trackRef} />
    </main>
  );
}
