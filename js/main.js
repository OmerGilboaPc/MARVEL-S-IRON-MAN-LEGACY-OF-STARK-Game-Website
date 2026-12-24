(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const root = document.documentElement, body = document.body, C = window.SITE;
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props || {}); n.append(...kids); return n; };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const query = new URLSearchParams(location.search);

  /* ---------- content from config.js ---------- */
  C.facts.forEach(([k, v]) => $(".facts").append(el("div", {}, el("dt", { textContent: k }), el("dd", { textContent: v }))));
  C.links.slice().reverse().forEach(([t, href]) => $("[data-links]").prepend(el("a", { className: "btn", href, textContent: t, rel: "noopener" })));
  $("#legal").textContent = C.legal;

  const viewer = $("#viewer"), box = $(".viewer-in");
  const openViewer = node => { box.replaceChildren(node); viewer.showModal(); };
  $("#viewer-close").onclick = () => viewer.close();
  viewer.addEventListener("click", e => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener("close", () => box.replaceChildren());
  if (C.trailerYouTubeId) $("[data-acts]").append(el("button", { type: "button", className: "btn", textContent: "Watch trailer", onclick() {
    openViewer(el("iframe", { src: "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(C.trailerYouTubeId) + "?autoplay=1", allow: "autoplay; fullscreen; encrypted-media", title: "Trailer" }));
  } }));
  if (C.screenshots.length) {
    $("#shots").hidden = false;
    C.screenshots.forEach(s => {
      const b = el("button", { type: "button", onclick() { openViewer(el("img", { src: s.src, alt: s.alt || "" })); } }, el("img", { src: s.src, alt: s.alt || "", loading: "lazy" }));
      const f = el("figure", {}, b); if (s.caption) f.append(el("figcaption", { textContent: s.caption })); $(".shots-row").append(f);
    });
  }

  /* ---------- where on the descent are we ---------- */
  const poses = $$("[data-pose]"); let anchors = [];
  function measure() {
    const vh = innerHeight, max = root.scrollHeight - vh;
    anchors = poses.map((s, i) => { const r = s.getBoundingClientRect(), top = r.top + scrollY;
      return i === 0 ? 0 : i === poses.length - 1 ? max : top + r.height / 2 - vh / 2; });
  }
  function progress() {
    const y = scrollY; let i = 0; while (i < anchors.length - 2 && y > anchors[i + 1]) i++;
    return Math.min(anchors.length - 1, i + Math.max(0, (y - anchors[i]) / Math.max(1, anchors[i + 1] - anchors[i])));
  }

  /* ---------- backdrop ---------- */
  let world = null, shownFeet = "", flying = false;
  const nf = new Intl.NumberFormat("en-US");
  function onFrame(f) {
    const feet = nf.format(Math.round(f.metres * 3.281));
    if (f.flying) { $("#g-alt").textContent = feet; $("#g-spd").textContent = Math.round(f.speed * 2.237); }
    else if (feet !== shownFeet) $("#feet").textContent = shownFeet = feet;
    if (!flying) {
      root.style.setProperty("--white", Math.max(0, (f.white - .72) / .28).toFixed(3));
      root.style.setProperty("--shade", Math.min(1, Math.max(0, (f.p - 1.55) * 2.6)).toFixed(3));
      body.classList.toggle("is-cloud", f.white > .55);
    }
    audio.update(f);
  }
  function onScroll() {
    const p = progress();
    root.style.setProperty("--drop", (p / (poses.length - 1)).toFixed(4));
    body.classList.toggle("past-hero", scrollY > innerHeight * .6);
    if (world) world.setProgress(p);
  }
  function alignTitle() {
    if (!world) return; const b = world.titleBox();
    root.style.setProperty("--title-top", (b.top * 100).toFixed(2) + "lvh"); root.style.setProperty("--title-bottom", (b.bottom * 100).toFixed(2) + "lvh");
  }
  async function boot() {
    measure(); onScroll();
    try { await Promise.all([document.fonts.load('900 100px "Saira"', "IRON MAN"), document.fonts.ready]); } catch (e) { /* system font is fine */ }
    try {
      world = window.World.create($("#world"), { onFrame, still: reduced.matches, titleBase: 374, quality: parseFloat(query.get("quality")) || 0, startTime: 4 });
    } catch (e) { console.error(e); }
    if (!world) { root.classList.add("no-gl"); $$("[data-fly],#motion,#sound").forEach(b => b.hidden = true); return; }
    window.addEventListener("pointermove", e => { if (!flying && e.pointerType === "mouse") world.setPointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }, { passive: true });
    alignTitle(); measure(); world.setProgress(progress(), true); root.classList.add("gl-on");
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { alignTitle(); measure(); onScroll(); });
  addEventListener("load", () => { measure(); onScroll(); });

  /* ---------- wind ---------- */
  const audio = { ctx: null, on: false,
    start() {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      const x = this.ctx = new A(), len = x.sampleRate * 4, b = x.createBuffer(2, len, x.sampleRate);
      for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let v = 0; for (let i = 0; i < len; i++) { v = v * .985 + (Math.random() * 2 - 1) * .12; d[i] = v; }
        const n = 9000; for (let i = 0; i < n; i++) d[i] = d[i] * (i / n) + d[len - n + i] * (1 - i / n); }
      const s = x.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = (len - 9000) / x.sampleRate;
      this.lp = x.createBiquadFilter(); this.lp.type = "lowpass"; this.lp.frequency.value = 400;
      this.g = x.createGain(); this.g.gain.value = 0; s.connect(this.lp).connect(this.g).connect(x.destination); s.start();
    },
    update(f) { if (!this.ctx) return; const t = this.ctx.currentTime, k = Math.min(1, f.speed / 150);
      this.g.gain.setTargetAtTime(this.on ? .12 + k * .55 : 0, t, .25); this.lp.frequency.setTargetAtTime(260 + k * 2300 + f.metres * .5, t, .25); } };
  $("#sound").onclick = e => { if (!audio.ctx) audio.start(); if (!audio.ctx) return; audio.ctx.resume(); audio.on = !audio.on;
    e.currentTarget.textContent = audio.on ? "Sound on" : "Sound off"; e.currentTarget.setAttribute("aria-pressed", audio.on); };
  document.addEventListener("visibilitychange", () => { if (audio.ctx) document.hidden ? audio.ctx.suspend() : audio.ctx.resume(); });

  const motion = $("#motion"); let paused = false;
  if (reduced.matches) motion.hidden = true;
  motion.onclick = () => { paused = !paused; world.setPaused(paused); motion.textContent = paused ? "Play motion" : "Pause motion"; motion.setAttribute("aria-pressed", paused); };

  /* ---------- free flight ---------- */
  const pit = $("#cockpit"), keysOn = new Set(), coarse = matchMedia("(pointer: coarse)").matches;
  let stick = null, opener = null, hint = 0;
  const input = fn => { if (world && world.state.fly) fn(world.state.fly); };
  const aim = (x, y) => { pit.style.setProperty("--ax", x + "px"); pit.style.setProperty("--ay", y + "px"); };
  const curve = v => { v = Math.max(-1, Math.min(1, v)); const a = Math.max(0, Math.abs(v) - .05) / .95; return Math.sign(v) * Math.pow(a, 1.4); };
  function takeOff(e) {
    if (!world || flying) return; opener = e.currentTarget; flying = true; stick = null; keysOn.clear(); aim(0, 0);
    world.setPaused(false); world.takeOff();
    setTimeout(() => {
      body.classList.add("flying"); body.classList.remove("is-cloud"); pit.hidden = false; $("#exit").focus({ focusVisible: false });
      const k = $("#keys"); k.classList.remove("done");
      k.textContent = coarse ? "Drag anywhere to steer. Hold Boost for speed." : "Steer with the mouse or arrow keys. Hold Shift or click for speed. Space slows you down.";
      clearTimeout(hint); hint = setTimeout(() => k.classList.add("done"), 6500);
    }, 400);
  }
  function land() {
    if (!flying || pit.hidden) return; pit.hidden = true; keysOn.clear();
    world.land(() => { flying = false; body.classList.remove("flying"); world.setPaused(paused); world.setProgress(progress(), true); if (opener) opener.focus({ preventScroll: true }); });
  }
  $$("[data-fly]").forEach(b => b.addEventListener("click", takeOff));
  $("#exit").onclick = land;
  pit.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") {
      const x = e.clientX - innerWidth / 2, y = e.clientY - innerHeight / 2, r = Math.min(innerWidth, innerHeight) * .45;
      aim(x, y); input(f => { f.ix = curve(x / r); f.iy = curve(-y / r); });
    } else if (stick && e.pointerId === stick.id) {
      const x = e.clientX - stick.x, y = e.clientY - stick.y; aim(Math.max(-90, Math.min(90, x)), Math.max(-90, Math.min(90, y)));
      input(f => { f.ix = curve(x / 90); f.iy = curve(-y / 90); });
    }
  });
  pit.addEventListener("pointerdown", e => {
    if (e.target.closest("button")) return;
    if (e.pointerType === "mouse") input(f => { f.boost = true; }); else if (!stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; pit.setPointerCapture(e.pointerId); }
  });
  const up = e => { if (e.pointerType === "mouse") input(f => { f.boost = keysOn.has("Shift"); }); else if (stick && e.pointerId === stick.id) { stick = null; aim(0, 0); input(f => { f.ix = f.iy = 0; }); } };
  pit.addEventListener("pointerup", up); pit.addEventListener("pointercancel", up);
  const boost = $("#boost");
  boost.addEventListener("pointerdown", e => { e.stopPropagation(); boost.setPointerCapture(e.pointerId); input(f => { f.boost = true; }); });
  ["pointerup", "pointercancel"].forEach(n => boost.addEventListener(n, e => { e.stopPropagation(); input(f => { f.boost = false; }); }));
  boost.addEventListener("contextmenu", e => e.preventDefault());
  function keys(e, down) {
    if (!flying) return;
    if (e.key === "Escape" && down) return land();
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const steer = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "a", "d", "w", "s"].includes(k);
    if (!steer && k !== "Shift" && k !== " ") return;
    e.preventDefault(); down ? keysOn.add(k) : keysOn.delete(k);
    const h = (...n) => n.some(x => keysOn.has(x)) ? 1 : 0;
    input(f => {
      if (steer) { f.ix = (h("ArrowRight", "d") - h("ArrowLeft", "a")) * .8; f.iy = (h("ArrowUp", "w") - h("ArrowDown", "s")) * .7; }
      f.boost = !!h("Shift"); f.brake = !!h(" ");
    });
  }
  addEventListener("keydown", e => keys(e, true)); addEventListener("keyup", e => keys(e, false));
  addEventListener("blur", () => { keysOn.clear(); input(f => { f.ix = f.iy = 0; f.boost = f.brake = false; }); });

  boot();
})();
