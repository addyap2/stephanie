// SR Bien-être — « Le Souffle »
(function () {
  "use strict";

  /* ---------- Mobile nav ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var menu = document.getElementById("nav-menu");
  if (toggle && menu) {
    toggle.addEventListener("click", function () {
      var open = menu.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
    });
    menu.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        menu.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---------- Footer year ---------- */
  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();

  /* ---------- Opening ritual : one calm breath ---------- */
  var intro = document.getElementById("souffle-intro");
  if (!intro) return;

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = false;
  try { seen = sessionStorage.getItem("souffleSeen") === "1"; } catch (e) {}

  var membraneSvg = document.querySelector(".membrane-svg");

  // Skip the ritual for return visits (this session) or reduced-motion users.
  if (reduce || seen) {
    intro.parentNode && intro.parentNode.removeChild(intro);
    if (reduce && membraneSvg && membraneSvg.pauseAnimations) {
      try { membraneSvg.pauseAnimations(); } catch (e) {}
    }
    return;
  }

  try { sessionStorage.setItem("souffleSeen", "1"); } catch (e) {}

  var wordA = intro.querySelector(".intro-word--a");
  var wordB = intro.querySelector(".intro-word--b");
  var skipBtn = intro.querySelector(".intro-skip");
  var timers = [];
  var done = false;

  function at(ms, fn) { timers.push(setTimeout(fn, ms)); }

  function finish() {
    if (done) return;
    done = true;
    timers.forEach(clearTimeout);
    intro.classList.add("is-leaving");
    document.body.classList.remove("intro-lock");
    setTimeout(function () {
      intro.parentNode && intro.parentNode.removeChild(intro);
    }, 1000);
    window.removeEventListener("wheel", finish);
    window.removeEventListener("touchmove", finish);
    window.removeEventListener("keydown", onKey);
  }
  function onKey(e) { if (e.key !== "Tab") finish(); }

  // Run
  document.body.classList.add("intro-lock");
  requestAnimationFrame(function () {
    intro.classList.add("is-active");        // line draws (inhale), skip fades in
    at(450, function () { wordA.classList.add("show"); });   // « Respirez. »
    at(1750, function () {                    // exhale → the promise
      wordA.classList.remove("show");
      wordB.classList.add("show");
    });
    at(3300, finish);                         // reveal the site
  });

  skipBtn && skipBtn.addEventListener("click", finish);
  window.addEventListener("wheel", finish, { passive: true });
  window.addEventListener("touchmove", finish, { passive: true });
  window.addEventListener("keydown", onKey);
})();

/* ---------- La Source : capability-gated WebGL scroll world ---------- */
(function () {
  "use strict";
  var hero = document.querySelector(".hero");
  if (!hero) return;

  function hasWebGL() {
    try {
      var c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
    } catch (e) { return false; }
  }

  // Decide the fidelity tier. Phones / low-power / save-data keep the SVG fallback.
  // NB: hardwareConcurrency & deviceMemory are unreliable — privacy browsers
  // (e.g. Brave) spoof them low — so we gate on pointer type + width, not cores.
  function pickTier() {
    var w = window.innerWidth;
    var mem = navigator.deviceMemory;                // undefined on many browsers
    var save = navigator.connection && navigator.connection.saveData;
    var coarse = window.matchMedia("(pointer: coarse)").matches;
    if (!hasWebGL() || save) return null;
    if (mem && mem <= 2) return null;                    // genuinely low RAM
    if (coarse) return w >= 1024 ? "B" : null;           // phones -> fallback; big tablets -> B
    if (w < 900) return null;                            // tiny desktop window -> fallback
    if (w < 1280 || (mem && mem <= 4)) return "B";       // mid desktop / laptop
    return "A";                                          // roomy desktop -> full scene
  }

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var force = new URLSearchParams(location.search).get("src3d"); // debug: ?src3d=A|B|off
  var tier = force === "off" ? null : (force === "A" || force === "B") ? force : pickTier();
  if (!tier) return; // keep the SVG membrane

  var started = false;
  function boot() {
    if (started) return; started = true;
    var canvas = document.createElement("canvas");
    canvas.className = "source-world";
    canvas.setAttribute("aria-hidden", "true");
    // A page-wide background world: mount behind everything, not inside the hero.
    document.body.insertBefore(canvas, document.body.firstChild);

    import("./assets/js/hero3d.js?v=7").then(function (mod) {
      var app;
      try {
        app = mod.createSource({ canvas: canvas, tier: tier, reducedMotion: reduce });
      } catch (e) { canvas.remove(); return; }

      // reveal the world; sections keep their own grounds so text stays legible
      document.documentElement.classList.add("source-on");
      // setTimeout (not rAF) so the fade-in still fires if the tab is hidden
      setTimeout(function () { canvas.classList.add("is-ready"); }, 60);

      // whole-page scroll drives the journey (hero -> cairn -> horizon lift)
      var ticking = false;
      function progress() {
        var el = document.documentElement;
        var max = (el.scrollHeight - el.clientHeight) || 1;
        return Math.min(1, Math.max(0, (window.scrollY || el.scrollTop || 0) / max));
      }
      function onScroll() {
        if (ticking) return; ticking = true;
        requestAnimationFrame(function () { app.setScroll(progress()); ticking = false; });
      }
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll, { passive: true });
      app.setScroll(progress());

      // run while the tab is visible; the world spans the page, so no viewport gating
      document.addEventListener("visibilitychange", function () {
        if (reduce) return;
        if (document.hidden) app.stop(); else app.start();
      });
    }).catch(function () { canvas.remove(); });
  }

  // Boot after first paint (never blocks LCP); wait for the intro to bow out if present.
  if (document.getElementById("souffle-intro") && !reduce) {
    setTimeout(boot, 1200);
  } else if (window.requestIdleCallback) {
    window.requestIdleCallback(boot, { timeout: 800 });
  } else {
    setTimeout(boot, 400);
  }
})();

/* ---------- Scroll reveal : text & sections rise gently into view ---------- */
(function () {
  "use strict";
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!("IntersectionObserver" in window)) return;

  var targets = [];

  // Standalone blocks fade up as one.
  [".section-head", ".svc-hero", ".prose", ".reserve-copy", ".reserve-actions",
   ".booking-hint", ".about-media", ".about-copy", ".hero-values"].forEach(function (sel) {
    document.querySelectorAll(sel).forEach(function (el) { targets.push(el); });
  });

  // Groups: children rise with a small stagger.
  [".cards", ".gallery", ".related-grid", ".trust-inner", ".svc-pricing", ".faq"].forEach(function (sel) {
    document.querySelectorAll(sel).forEach(function (group) {
      Array.prototype.slice.call(group.children).forEach(function (child, i) {
        if (i < 4) child.classList.add("reveal-d" + (i + 1));
        targets.push(child);
      });
    });
  });

  if (!targets.length) return;

  // Only now do we allow the hidden state (CSS is gated on .js-motion), so a
  // JS failure or an observer that never fires can never leave content invisible.
  document.documentElement.classList.add("js-motion");
  targets.forEach(function (el) { el.classList.add("reveal"); });

  function show(el) { el.classList.add("is-visible"); }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

  targets.forEach(function (el) { io.observe(el); });

  // Safety net: if anything is still hidden after a few seconds (e.g. the tab
  // was never composited), reveal it so nothing stays stuck invisible.
  setTimeout(function () {
    targets.forEach(function (el) {
      if (!el.classList.contains("is-visible")) { io.unobserve(el); show(el); }
    });
  }, 2600);
})();
