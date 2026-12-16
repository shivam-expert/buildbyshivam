"use client";

import { useEffect, useRef } from "react";
import MARKUP from "./markup";
import initTendril from "./script";
import "./tendril.css";

// The page is the original design's HTML, server-rendered as-is, with its script run on mount.
export default function Tendril({ className = "" }) {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const cleanup = initTendril(root);
    return () => {
      cleanup();
      // Fresh nodes drop every listener the script attached (matters for Strict Mode's double run).
      root.innerHTML = MARKUP;
    };
  }, []);

  return <div ref={rootRef} id="top" className={`tendril ${className}`} dangerouslySetInnerHTML={{ __html: MARKUP }} />;
}
