"use client";

import { useEffect, useRef } from "react";
import "./live.css";

// Start downloading the Three.js chunk as soon as this module runs in the browser.
const sceneModule = typeof window !== "undefined" ? import("./scene") : null;

/* The arena is plain DOM chrome over one WebGL canvas. The scene module owns the canvas and
   drives every control below imperatively (seat picks happen inside the render loop). */
export default function Live3D({ className = "" }) {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    let cancelled = false, scene = null;

    (sceneModule ?? import("./scene")).then(({ createLiveScene }) => {
      if (cancelled) return;
      const css = getComputedStyle(root);
      const disp = css.getPropertyValue("--font-l3d-disp").trim() || '"Big Shoulders"';
      const sans = css.getPropertyValue("--font-l3d-sans").trim() || "Manrope";
      // Start right away; the LED boards are redrawn once the webfonts are in (usually already cached).
      scene = createLiveScene({ root, fonts: { disp, sans } });
      if (!scene) { root.querySelector("[data-l3d=load] p").textContent = "This arena needs WebGL to open."; return; }
      document.fonts?.load(`800 40px ${sans}`).then(() => !cancelled && scene.redrawText(), () => {});
    });

    return () => {
      cancelled = true;
      scene?.dispose();
    };
  }, []);

  return (
    <main ref={rootRef} className={`live3d ${className}`}>
      <canvas data-l3d="canvas" aria-label="3D arena seat map" />
      <div className="corner cl">@BUILDBYSHIVAM</div>
      <div className="corner cr">LIVE · <span>IN CONCERT</span></div>
      <div className="top">
        <nav className="chips" data-l3d="chips" aria-label="Price levels" />
        <button type="button" className="cart" data-l3d="cartBtn"><b data-l3d="cartN">0</b> in cart</button>
      </div>
      <div className="sample">Sample event and prices</div>
      <div className="tag" data-l3d="tag"><div className="tv" data-l3d="tagV" aria-hidden="true" /><b data-l3d="tagT">Section 312</b><span data-l3d="tagP">2 seats from $85</span></div>
      <div className="hint" data-l3d="hint">Drag to orbit · tap any seat for its view</div>
      <div className="ctl" data-l3d="ctl"><button type="button" data-l3d="replay">▶ Take the tour</button></div>
      <button type="button" className="skip" data-l3d="skip">Skip intro</button>

      <section className="pill" data-l3d="pill" aria-live="polite">
        <div className="p1">
          <button type="button" className="back" data-l3d="backBtn" aria-label="Back to arena">‹</button>
          <div className="info">
            <b data-l3d="pWhere">Sec 312 · Row 6 · Seat 9</b>
            <span><i data-l3d="pDot" /><em data-l3d="pLvl">Upper level</em> · <em data-l3d="pMeta">52 m to stage</em></span>
          </div>
        </div>
        <div className="p2">
          <div className="qty">
            <button type="button" data-l3d="qMinus" aria-label="Fewer seats">−</button>
            <output data-l3d="qN">2</output>
            <button type="button" data-l3d="qPlus" aria-label="More seats">+</button>
          </div>
          <button type="button" className="sel" data-l3d="selBtn">Select · $170</button>
        </div>
      </section>
      <div className="toast" data-l3d="toast" />
      <div className="load" data-l3d="load"><p>Lights down…</p></div>
    </main>
  );
}
