// Behaviour of the Tendril page, ported from the original design's inline script.
// Scoped to `root`; returns a cleanup that stops the loop and every observer.

export default function initTendril(root) {
  const cleanups = [];
  const $ = (id) => root.querySelector("#" + id);
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const lerp = (a, b, t) => a + (b - a) * t;
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mix = (c, d, t) => {
    const a = hex(c), b = hex(d);
    return "#" + a.map((v, i) => Math.round(lerp(v, b[i], t)).toString(16).padStart(2, "0")).join("");
  };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Stems. To use a real photo for a stem, add img:{src:'data:image/png;base64,...',w,h}
     — a transparent PNG with the stem upright and its cut end at the bottom centre. */
  const S = [
    { n: "Eucalyptus", k: "euc", c: "#8fae9a", a: -38, l: 470, note: "Silver dollar, for scent and structure" },
    { n: "Ruscus", k: "euc", c: "#6f9473", a: 34, l: 520, note: "Glossy, lasts longer than anything else here" },
    { n: "Garden rose", k: "rose", c: "#f08a6b", a: -6, l: 480, note: "Opens fully over four days" },
    { n: "Iceland poppy", k: "poppy", c: "#f6c343", a: 22, l: 440, note: "Cut in bud, cracks open overnight" },
    { n: "Ranunculus", k: "ranun", c: "#e9667a", a: -22, l: 420, note: "Thirty paper-thin layers" },
    { n: "Anemone", k: "anem", c: "#f7f4ee", a: 9, l: 510, note: "Follows the light, closes at night" },
    { n: "Spray rose", k: "spray", c: "#f4a990", a: -32, l: 430, note: "Five small roses on one stem" },
    { n: "Parrot tulip", k: "tulip", c: "#e2563f", a: -14, l: 540, note: "Keeps growing in the vase" },
    { n: "Sweet pea", k: "spray", c: "#b79ad6", a: 28, l: 470, note: "The one you smell first" },
  ];

  /* lifelike heads: every petal gets its own radial shading via a per-colour gradient */
  const grads = new WeakMap();
  function grad(defs, c) {
    const id = "p" + c.slice(1);
    if (!grads.has(defs)) grads.set(defs, new Set());
    const set = grads.get(defs);
    if (!set.has(id)) {
      set.add(id);
      defs.insertAdjacentHTML(
        "beforeend",
        `<radialGradient id="${id}" cx=".5" cy=".85" r=".9"><stop offset="0" stop-color="${mix(c, "#3a1a10", 0.35)}"/><stop offset=".35" stop-color="${c}"/><stop offset=".85" stop-color="${mix(c, "#ffffff", 0.35)}"/><stop offset="1" stop-color="${mix(c, "#ffffff", 0.55)}"/></radialGradient><radialGradient id="${id}c"><stop offset="0" stop-color="${mix(c, "#ffffff", 0.25)}"/><stop offset="1" stop-color="${mix(c, "#000000", 0.3)}"/></radialGradient>`
      );
    }
    return id;
  }
  const ring = (n, off, rx, ry, g, rot = 0, c) =>
    Array.from(
      { length: n },
      (_, i) =>
        `<path d="M0 0C${-rx} ${-off * 0.4} ${-rx * 1.05} ${-off - ry * 0.9} 0 ${-off - ry}C${rx * 1.05} ${-off - ry * 0.9} ${rx} ${-off * 0.4} 0 0Z" fill="url(#${g})" stroke="${mix(c, "#000000", 0.18)}" stroke-width=".8" stroke-opacity=".5" transform="rotate(${rot + (i * 360) / n})"/>`
    ).join("");
  const head = {
    rose: (c, g) =>
      ring(7, 4, 22, 32, g, 0, c) +
      ring(6, 2, 17, 24, g, 25, c) +
      ring(5, 0, 12, 16, g, 50, c) +
      `<circle r="9" fill="url(#${g}c)"/><path d="M-7 1C-7-7 6-8 6 0C6 5-2 6-2 1" stroke="${mix(c, "#000000", 0.35)}" stroke-width="1.6" fill="none"/>`,
    poppy: (c, g) =>
      ring(4, 0, 30, 42, g, 45, c) +
      ring(4, 0, 24, 34, g, 0, c) +
      `<circle r="10" fill="#6b7a2a"/>` +
      Array.from(
        { length: 22 },
        (_, i) =>
          `<line x2="${Math.cos(i * 0.29) * 17}" y2="${Math.sin(i * 0.29) * 17}" stroke="#2d3313" stroke-width="1.2"/><circle r="1.8" fill="#e9d36a" cx="${Math.cos(i * 0.29) * 17}" cy="${Math.sin(i * 0.29) * 17}"/>`
      ).join("") +
      `<circle r="6" fill="#4b5a1a"/>`,
    ranun: (c, g) =>
      ring(10, 0, 18, 36, g, 0, c) +
      ring(9, 0, 15, 27, g, 18, c) +
      ring(8, 0, 12, 19, g, 8, c) +
      ring(6, 0, 8, 11, g, 30, c) +
      `<circle r="5" fill="${mix(c, "#3a5a2a", 0.65)}"/>`,
    anem: (c, g) =>
      ring(6, 0, 22, 38, g, 0, c) +
      `<circle r="13" fill="#1d1d2b"/>` +
      Array.from({ length: 16 }, (_, i) => `<circle r="2.4" fill="#2a2440" cx="${Math.cos(i * 0.39) * 18}" cy="${Math.sin(i * 0.39) * 18}"/>`).join("") +
      `<circle r="5" fill="#3d3d5c"/>`,
    tulip: (c, g) =>
      `<path d="M-26 8C-34-22-26-46-12-56C-6-40 6-40 12-56C26-46 34-22 26 8C14 20-14 20-26 8Z" fill="url(#${g})" stroke="${mix(c, "#000000", 0.2)}" stroke-width="1"/><path d="M-12 12C-18-16-10-38 0-48C10-38 18-16 12 12Z" fill="${mix(c, "#ffd27a", 0.35)}" opacity=".85"/><path d="M-20-40C-28-48-30-56-22-58M20-40C28-48 30-56 22-58" stroke="${mix(c, "#5a8a3a", 0.5)}" stroke-width="3" fill="none"/>`,
    spray: (c, g) =>
      [
        [-26, 34, 0.55],
        [24, 48, 0.5],
        [6, 70, 0.38],
        [0, 0, 0.7],
      ]
        .map(
          ([x, y, s]) =>
            `<path d="M0 ${y + 80}Q${x / 2} ${y + 36} ${x} ${y}" stroke="url(#stemg)" stroke-width="3" fill="none"/><g transform="translate(${x} ${y}) scale(${s})">${ring(6, 2, 17, 24, g, 0, c) + ring(5, 0, 12, 16, g, 30, c)}<circle r="7" fill="url(#${g}c)"/></g>`
        )
        .join(""),
    euc: () => "",
  };
  function stemSVG(s, defs, color) {
    const c = color || s.c;
    if (s.img && !color)
      return `<image href="${s.img.src}" x="${(-s.l * s.img.w) / s.img.h / 2}" y="${-s.l}" height="${s.l + 170}" preserveAspectRatio="xMidYMax meet"/>`;
    const g = grad(defs, c);
    let out = `<path d="M0 170Q${s.a > 0 ? -10 : 10} ${-s.l / 2} 0 ${-s.l}" stroke="url(#stemg)" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    if (s.k === "euc") {
      for (let i = 0; i < 10; i++) {
        const y = -s.l + i * 34, side = i % 2 ? 1 : -1, r = 17 - i * 0.6;
        out += `<g transform="translate(${side * 15} ${y}) rotate(${side * 20})"><ellipse rx="${r}" ry="${r * 0.82}" fill="url(#${g}c)"/><path d="M${-side * r} 0L${side * r * 0.6} 0" stroke="${mix(c, "#ffffff", 0.35)}" stroke-width="1" opacity=".7"/></g>`;
      }
    } else {
      const leaf = (x, y, r, len) =>
        `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0C${len * 0.3} ${-len * 0.22} ${len * 0.75} ${-len * 0.2} ${len} 0C${len * 0.75} ${len * 0.2} ${len * 0.3} ${len * 0.22} 0 0Z" fill="url(#leafg)"/><path d="M2 0L${len * 0.9} 0" stroke="#a7c79a" stroke-width="1" opacity=".6"/></g>`;
      out += leaf(2, -s.l * 0.42, -28, 62) + leaf(-2, -s.l * 0.28, 208, 54) + `<g transform="translate(0 ${-s.l})" filter="url(#sh)">${head[s.k](c, g)}</g>`;
    }
    return out;
  }

  /* ---------- scroll story ---------- */
  const defs = $("defs");
  const st = S.map((s, i) => {
    const r = i % 2 ? 68 : -68, sc = 0.52, bx = 500 + (i % 2 ? -34 : 34), by = 140 + i * 88;
    return { A: { x: 500, y: 640, r: s.a, s: 1 }, B: { x: bx, y: by, r, s: sc }, C: { x: 500, y: 600, r: s.a * 0.8, s: 0.78 } };
  });
  $("stems").innerHTML = S.map((s, i) => `<g id="s${i}" data-i="${i}" style="cursor:pointer">${stemSVG(s, defs)}</g>`).join("");
  const G = S.map((_, i) => $("s" + i));
  $("labels").innerHTML = S.map((s, i) => {
    const b = st[i].B, rad = (b.r * Math.PI) / 180, hx = b.x + Math.sin(rad) * s.l * b.s, hy = b.y - Math.cos(rad) * s.l * b.s, right = b.r > 0;
    const lx = hx + (right ? 48 : -48), anc = right ? "start" : "end", ex = lx + (right ? -8 : 8);
    return `<g id="l${i}" style="transition:opacity .25s"><line x1="${hx + (right ? 26 : -26)}" y1="${hy}" x2="${ex}" y2="${hy}" stroke="var(--soft)" stroke-width="1.5"/><text class="lab" x="${lx}" y="${hy + 4}" text-anchor="${anc}">${s.n}</text><text class="sub" x="${lx}" y="${hy + 26}" text-anchor="${anc}" id="ln${i}">No. ${i + 1}</text></g>`;
  }).join("");

  let hover = -1, mx = 0, spread = 0;
  G.forEach((g, i) => {
    g.addEventListener("pointerenter", () => {
      hover = i;
      $("ln" + i).textContent = S[i].note;
      S.forEach((_, j) => ($("l" + j).style.opacity = j === i || spread < 0.5 ? 1 : 0.35));
    });
    g.addEventListener("pointerleave", () => {
      hover = -1;
      $("ln" + i).textContent = "No. " + (i + 1);
      S.forEach((_, j) => ($("l" + j).style.opacity = 1));
    });
  });
  $("stage").addEventListener("pointermove", (e) => {
    mx = (e.clientX / innerWidth - 0.5) * 2;
  });

  const story = $("story"), stage = $("stage"), nav = $("nav"), t1 = $("t1"), t2 = $("t2"), t3 = $("t3"), word = $("word"), vase = $("vase"), rib = $("ribbon"), labs = $("labels"), prog = [...$("prog").children];
  const probe = document.createElement("i");
  probe.style.cssText = "position:absolute;width:0;height:0;color:var(--paper)";
  root.appendChild(probe);
  const rgb = (s) => (s.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
  let paper = [243, 245, 242];
  const cob = [33, 64, 201];
  const readPaper = () => {
    paper = rgb(getComputedStyle(probe).color);
  };
  readPaper();
  const themeObs = new MutationObserver(readPaper);
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const darkMq = matchMedia("(prefers-color-scheme: dark)");
  darkMq.addEventListener("change", readPaper);
  cleanups.push(() => {
    themeObs.disconnect();
    darkMq.removeEventListener("change", readPaper);
  });

  const hs = S.map(() => 0);
  function tick(now) {
    const r = story.getBoundingClientRect(), p = clamp(-r.top / (r.height - innerHeight)), tm = (now || 0) / 1000;
    const bg = ease(seg(p, 0.08, 0.3));
    stage.style.background = `rgb(${cob.map((v, i) => Math.round(lerp(v, paper[i], bg))).join(",")})`;
    stage.style.color = bg > 0.5 ? "var(--ink)" : "#fff";
    nav.classList.toggle("ink", bg > 0.5 || r.bottom < 80);
    word.setAttribute("opacity", 1 - seg(p, 0.04, 0.18));
    spread = seg(p, 0.38, 0.46) * (1 - seg(p, 0.56, 0.62));
    S.forEach((s, i) => {
      const a = ease(seg(p, 0.1 + i * 0.012, 0.4 + i * 0.012)), b = ease(seg(p, 0.6 + i * 0.01, 0.84 + i * 0.01)), q = st[i];
      const k = (f) => lerp(lerp(q.A[f], q.B[f], a), q.C[f], b);
      const settled = 1 - a + b * 0.6;
      const sway = reduce ? 0 : (Math.sin(tm * 1.1 + i * 1.7) * 1.6 + mx * 4 * (1 - a)) * settled;
      const swirl = Math.sin(a * Math.PI) * (i % 2 ? 40 : -40) + Math.sin(b * Math.PI) * (i % 2 ? -30 : 30);
      hs[i] += ((hover === i ? 1 : 0) - hs[i]) * 0.15;
      G[i].setAttribute(
        "transform",
        `translate(${k("x").toFixed(1)} ${k("y").toFixed(1)}) rotate(${(k("r") + swirl + sway).toFixed(2)}) scale(${(k("s") * (1 + hs[i] * 0.08)).toFixed(3)})`
      );
    });
    labs.setAttribute("opacity", spread);
    const tv = ease(seg(p, 0.62, 0.86));
    vase.setAttribute("opacity", tv);
    vase.setAttribute("transform", `translate(0 ${((1 - tv) * 420).toFixed(1)})`);
    if (p < 0.5) {
      const tr = ease(seg(p, 0.08, 0.24));
      rib.setAttribute("transform", `translate(500 ${640 + tr * 260}) rotate(${tr * 40})`);
      rib.setAttribute("opacity", 1 - tr);
    } else {
      const tr = ease(seg(p, 0.84, 0.94));
      rib.setAttribute("transform", "translate(500 616) scale(.7)");
      rib.setAttribute("opacity", tr);
    }
    const show = (el, o) => {
      el.style.opacity = o;
      el.style.visibility = o < 0.02 ? "hidden" : "visible";
      el.style.pointerEvents = o > 0.5 ? "auto" : "none";
      el.style.translate = `0 ${((1 - o) * 16).toFixed(1)}px`;
    };
    const o1 = 1 - seg(p, 0.06, 0.16), o2 = seg(p, 0.36, 0.44) * (1 - seg(p, 0.56, 0.62)), o3 = seg(p, 0.84, 0.92);
    show(t1, o1);
    show(t2, o2);
    show(t3, o3);
    const cur = p < 0.3 ? 0 : p < 0.7 ? 1 : 2;
    prog.forEach((s, i) => s.classList.toggle("on", i === cur));
  }
  let vis = true, raf = 0;
  const storyObs = new IntersectionObserver((e) => {
    vis = e[0].isIntersecting;
  });
  storyObs.observe(story);
  (function loop(t) {
    if (vis) tick(t);
    raf = requestAnimationFrame(loop);
  })();
  cleanups.push(() => {
    cancelAnimationFrame(raf);
    storyObs.disconnect();
  });

  /* ---------- marquee ---------- */
  const mq = S.map((s) => `<span><i style="background:${s.c}"></i>${s.n}</span>`).join("");
  $("marq").innerHTML = mq + mq;

  /* ---------- micro-interactions: petals, magnetic buttons, toast ---------- */
  const petalCols = ["#f08a6b", "#f6c343", "#e9667a", "#b79ad6", "#f4a990"];
  function burst(x, y) {
    if (reduce) return;
    for (let i = 0; i < 14; i++) {
      const d = document.createElement("i");
      d.className = "petal";
      d.style.background = petalCols[i % 5];
      d.style.left = x + "px";
      d.style.top = y + "px";
      root.appendChild(d);
      const ang = Math.random() * Math.PI * 2, dist = 60 + Math.random() * 90;
      d.animate(
        [
          { transform: "translate(-50%,-50%) rotate(0) scale(1)", opacity: 1 },
          { transform: `translate(${Math.cos(ang) * dist}px,${Math.sin(ang) * dist + 60}px) rotate(${Math.random() * 540}deg) scale(.6)`, opacity: 0 },
        ],
        { duration: 900 + Math.random() * 400, easing: "cubic-bezier(.2,.7,.3,1)" }
      ).onfinish = () => d.remove();
    }
  }
  root.querySelectorAll(".mag").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      if (reduce || e.pointerType !== "mouse") return;
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px,${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
    });
    b.addEventListener("pointerleave", () => {
      b.style.transform = "";
    });
  });
  let tt;
  const toast = (m) => {
    const t = $("toast");
    t.textContent = m;
    t.classList.add("show");
    clearTimeout(tt);
    tt = setTimeout(() => t.classList.remove("show"), 2600);
  };
  cleanups.push(() => clearTimeout(tt));

  /* ---------- builder ---------- */
  const PAL = [
    { n: "Blush", c: ["#f4a990", "#e9667a", "#f7f4ee", "#f08a6b", "#d98ca3"] },
    { n: "Sunlit", c: ["#f6c343", "#f08a3b", "#fff1bf", "#e2563f", "#f7d77a"] },
    { n: "Dusk", c: ["#7c3a5e", "#b79ad6", "#5b3f7a", "#c2446a", "#e3c7e8"] },
  ];
  const SZ = [
    { n: "Posy", p: 48, k: 5, d: "12–15 stems" },
    { n: "Armful", p: 85, k: 7, d: "25 stems" },
    { n: "Statement", p: 145, k: 9, d: "40+ stems" },
  ];
  const fmtD = (d) => d.toLocaleDateString(undefined, { weekday: "short", day: "numeric" });
  const DAYS = Array.from({ length: 5 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + 1 + i);
    return d;
  });
  const state = { pal: 0, size: 1, day: 0 };
  function radios(el, items, key, label) {
    el.innerHTML = items
      .map((it, i) => `<button type="button" class="chip" role="radio" data-i="${i}" aria-checked="${state[key] === i}">${label(it)}</button>`)
      .join("");
    el.addEventListener("click", (e) => {
      const b = e.target.closest(".chip");
      if (!b) return;
      state[key] = +b.dataset.i;
      el.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-checked", c === b));
      render(key !== "day");
    });
    el.addEventListener("keydown", (e) => {
      if (!["ArrowRight", "ArrowLeft"].includes(e.key)) return;
      e.preventDefault();
      const n = items.length;
      state[key] = (state[key] + (e.key === "ArrowRight" ? 1 : n - 1)) % n;
      el.querySelectorAll(".chip").forEach((c, i) => {
        c.setAttribute("aria-checked", i === state[key]);
        if (i === state[key]) c.focus();
      });
      render(key !== "day");
    });
  }
  radios($("pals"), PAL, "pal", (p) => `<span class="sw">${p.c.slice(0, 4).map((c) => `<i style="background:${c}"></i>`).join("")}</span>${p.n}`);
  radios($("sizes"), SZ, "size", (s) => `${s.n} <small>$${s.p}</small>`);
  radios($("days"), DAYS, "day", (d) => fmtD(d));

  const mini = $("mini");
  mini.innerHTML = `<defs id="mdefs"><linearGradient id="stemg" x1="0" x2="1"><stop offset="0" stop-color="#3c6a3a"/><stop offset=".5" stop-color="#6c9a5e"/><stop offset="1" stop-color="#3c6a3a"/></linearGradient><radialGradient id="leafg" cx=".35" cy=".35"><stop offset="0" stop-color="#86b277"/><stop offset="1" stop-color="#3f6e3c"/></radialGradient><filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-opacity=".25"/></filter><linearGradient id="vg" x1="0" x2="1"><stop offset="0" stop-color="#1f4a3d"/><stop offset=".45" stop-color="#3f7a63"/><stop offset="1" stop-color="#173a30"/></linearGradient></defs><g id="mstems"></g><g id="mvase"></g>`;
  const mdefs = $("mdefs");
  const order = [7, 2, 3, 4, 5, 6, 8, 0, 1];
  let shown = 0;
  function render(redraw) {
    const pal = PAL[state.pal].c, sz = SZ[state.size], vaseOn = $("vaseOn").checked, sub = $("subOn").checked;
    if (redraw !== false) {
      const pick = order.slice(0, sz.k).sort((a, b) => S[a].a - S[b].a);
      const by = vaseOn ? 600 : 640, sc = vaseOn ? 0.82 : 0.9;
      $("mstems").innerHTML =
        pick
          .map((i, j) => {
            const s = S[i], col = s.k === "euc" ? null : pal[j % pal.length];
            return `<g transform="translate(500 ${by}) rotate(${s.a * 1.1}) scale(${sc})"><g class="pop" style="animation-delay:${j * 40}ms;transform-origin:0 ${-s.l}px">${stemSVG(s, mdefs, col)}</g></g>`;
          })
          .join("") +
        (vaseOn
          ? ""
          : `<g transform="translate(500 ${by}) scale(.9)"><path d="M0 0C-40-34-96-30-92 6C-88 34-40 22 0 0C40 22 88 34 92 6C96-30 40-34 0 0Z" fill="#d8452f"/><rect x="-16" y="-14" width="32" height="28" rx="8" fill="#b5341f"/></g>`);
      $("mvase").innerHTML = vaseOn
        ? `<g class="pop" style="transform-origin:500px 900px"><path d="M438 590C430 645 380 685 382 765C384 865 430 920 500 920C570 920 616 865 618 765C620 685 570 645 562 590Z" fill="url(#vg)"/><path d="M415 700C402 740 404 820 432 870" stroke="#fff" stroke-opacity=".28" stroke-width="10" fill="none" stroke-linecap="round"/><ellipse cx="500" cy="590" rx="62" ry="10" fill="#163a2f"/></g>`
        : "";
    }
    const total = Math.round((sz.p + (vaseOn ? 32 : 0)) * (sub ? 0.9 : 1));
    countTo(total);
    $("sumNote").textContent = `${sz.n}${vaseOn ? " + vase" : ""}, ${sub ? "every week from" : "arriving"} ${DAYS[state.day].toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}`;
  }
  let countRaf = 0;
  function countTo(v) {
    const from = shown, t0 = performance.now();
    cancelAnimationFrame(countRaf);
    const step = (t) => {
      const k = reduce ? 1 : clamp((t - t0) / 450), val = Math.round(lerp(from, v, 1 - Math.pow(1 - k, 3)));
      $("sum").textContent = "$" + val;
      if (k < 1) countRaf = requestAnimationFrame(step);
      else shown = v;
    };
    countRaf = requestAnimationFrame(step);
  }
  cleanups.push(() => cancelAnimationFrame(countRaf));
  $("vaseOn").addEventListener("change", () => render());
  $("subOn").addEventListener("change", () => render(false));
  const msg = $("msg");
  const syncMsg = () => {
    const n = msg.value.length;
    $("cnt").textContent = `${n} / 160`;
    $("cnt").classList.toggle("warn", n > 140);
    $("giftTxt").textContent = msg.value.trim() || "No message, just flowers.";
  };
  msg.addEventListener("input", syncMsg);
  syncMsg();
  let bag = 0;
  $("form").addEventListener("submit", (e) => {
    e.preventDefault();
    const r = $("add").getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2);
    bag++;
    const b = root.querySelector(".bag");
    $("bagN").textContent = bag;
    b.classList.remove("bump");
    void b.offsetWidth;
    b.classList.add("bump");
    toast(`${PAL[state.pal].n} ${SZ[state.size].n} added for ${fmtD(DAYS[state.day])}.`);
  });
  render();

  /* ---------- journey ---------- */
  $("steps").innerHTML = [
    ["5:00", "At the market", "We buy what looks best that morning, not from a fixed list."],
    ["9:00", "Into deep water", "Stems are stripped, cut and rested in cold water for a full day."],
    ["8:00", "Tied by hand", "Each stem is added at an angle until the spiral holds by itself."],
    ["12:00", "At your door", "Wrapped in paper, wet-packed at the tie, by noon the next day."],
  ]
    .map(([t, b, s], i) => `<li style="transition-delay:${i * 0.12}s"><time>${t}</time><b>${b}</b><span>${s}</span></li>`)
    .join("");
  const stepsObs = new IntersectionObserver(
    (e, o) => {
      if (e[0].isIntersecting) {
        $("steps").classList.add("in");
        o.disconnect();
      }
    },
    { threshold: 0.3 }
  );
  stepsObs.observe($("steps"));
  cleanups.push(() => stepsObs.disconnect());

  /* ---------- care week ---------- */
  const CARE = [
    { d: 1, h: "Trim and drop in.", p: "Cut 2–3 cm off each stem at an angle, strip any leaves below the waterline, and fill the vase two-thirds with cool water.", f: 100, w: 0.66 },
    { d: 2, h: "Leave it be.", p: "Keep it out of direct sun and away from the fruit bowl: ripening fruit gives off a gas that ages flowers fast.", f: 96, w: 0.6 },
    { d: 3, h: "Fresh water.", p: "Tip out the old water, rinse the vase and refill. Trim another centimetre while you're there.", f: 92, w: 0.66 },
    { d: 4, h: "The roses open.", p: "This is the best day. Garden roses and ranunculus are at their fullest; poppies may start to drop petals, which is normal.", f: 84, w: 0.55 },
    { d: 5, h: "Pull the first ones.", p: "Take out anything that has gone soft. The rest of the spiral will hold if you loosen the tie a little.", f: 72, w: 0.66 },
    { d: 7, h: "Make a small one.", p: "Cut the strongest stems short and put them in a glass. Eucalyptus and ruscus can easily go another week.", f: 55, w: 0.5 },
  ];
  let cd = 0;
  $("careDays").innerHTML = CARE.map((c, i) => `<button type="button" aria-pressed="${i === 0}" data-i="${i}" aria-label="Day ${c.d}">D${c.d}</button>`).join("");
  $("careDays").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    cd = +b.dataset.i;
    drawCare();
  });
  function drawCare() {
    const c = CARE[cd];
    $("careDays").querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", i === cd));
    const tip = $("tip");
    tip.classList.remove("swap");
    void tip.offsetWidth;
    tip.classList.add("swap");
    tip.innerHTML = `<h3>Day ${c.d}. ${c.h}</h3><p>${c.p}</p>`;
    $("fresh").style.width = c.f + "%";
    $("freshL").textContent = `Freshness about ${c.f}%`;
    const wy = 380 - 280 * c.w, droop = (100 - c.f) * 0.5;
    const heads = [
      [-40, "#f08a6b", "rose"],
      [0, "#f6c343", "poppy"],
      [40, "#e9667a", "ranun"],
      [-18, "#f7f4ee", "anem"],
      [22, "#f4a990", "rose"],
    ];
    const cdefs =
      '<defs id="cdefs"><linearGradient id="stemg" x1="0" x2="1"><stop offset="0" stop-color="#3c6a3a"/><stop offset="1" stop-color="#6c9a5e"/></linearGradient><radialGradient id="leafg"><stop offset="0" stop-color="#86b277"/><stop offset="1" stop-color="#3f6e3c"/></radialGradient><filter id="sh"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-opacity=".2"/></filter></defs>';
    const svg = $("careArt");
    svg.innerHTML = cdefs;
    const cdf = svg.querySelector("#cdefs");
    const stems = heads
      .map(([a, col, k], i) => {
        const g = grad(cdf, col);
        const ang = a * 0.9 + (a >= 0 ? 1 : -1) * droop * (i % 2 ? 0.8 : 0.5);
        return `<g transform="translate(200 250) rotate(${ang})"><path d="M0 120Q4 0 0 -150" stroke="#4c7a48" stroke-width="4" fill="none"/><g transform="translate(0 -150) scale(${0.75 - (100 - c.f) * 0.002})" filter="url(#sh)">${head[k](col, g)}</g></g>`;
      })
      .join("");
    svg.insertAdjacentHTML(
      "beforeend",
      `${stems}<path d="M140 210C130 260 110 300 112 330C116 370 150 386 200 386C250 386 284 370 288 330C290 300 270 260 260 210Z" fill="#9ec8e8" fill-opacity=".22" stroke="var(--soft)" stroke-width="2"/><clipPath id="vc"><path d="M140 210C130 260 110 300 112 330C116 370 150 386 200 386C250 386 284 370 288 330C290 300 270 260 260 210Z"/></clipPath><rect clip-path="url(#vc)" x="100" y="${wy}" width="200" height="200" fill="#5aa0d8" fill-opacity=".35" style="transition:y .6s"/><path d="M150 240C142 280 136 320 150 350" stroke="#fff" stroke-opacity=".5" stroke-width="5" fill="none" stroke-linecap="round"/>`
    );
  }
  drawCare();

  /* ---------- FAQ ---------- */
  const FAQ = [
    ["Can I choose exactly which flowers go in?", "You choose the palette and size; we choose the stems. That way we only use what is at its best that week, and you never get a substitute."],
    ["What if I am not home?", "The bouquet is wet-packed at the tie, so it is happy in its box for most of a day. Add a safe-place note at checkout."],
    ["Can I pause or skip a weekly delivery?", "Yes, any time before 8pm the day before. Skipping does not cancel the 10% weekly price."],
    ["Do you do weddings and events?", "We do a small number each season. Write to us with your date and we will tell you honestly whether we can do it well."],
    ["Is the packaging recyclable?", "The paper, ribbon tag and box are all paper-based. The water pouch at the tie is compostable."],
  ];
  $("faqs").innerHTML = FAQ.map(([q, a]) => `<details><summary>${q}<i aria-hidden="true"></i></summary><div class="ans"><div><p>${a}</p></div></div></details>`).join("");
  const dets = [...root.querySelectorAll("#faqs details")];
  dets.forEach((d) =>
    d.addEventListener("toggle", () => {
      if (d.open) dets.forEach((o) => { if (o !== d) o.open = false; });
    })
  );

  /* ---------- newsletter ---------- */
  $("subF").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = $("subF"), v = $("em").value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      f.classList.remove("err");
      void f.offsetWidth;
      f.classList.add("err");
      $("newsMsg").textContent = "That email doesn't look right yet.";
      return;
    }
    f.classList.remove("err");
    const r = f.querySelector(".btn").getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2);
    $("newsMsg").textContent = `You're on the list. First one lands Monday. (Demo: nothing was sent.)`;
    $("em").value = "";
  });

  /* ---------- footer letters ---------- */
  const fm = $("fmark");
  fm.innerHTML = [...fm.textContent].map((ch) => `<span>${ch}</span>`).join("");

  return () => cleanups.forEach((fn) => fn());
}
