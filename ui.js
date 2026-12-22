/* UI + GSAP animations. Every hidden start state is set by GSAP itself,
   so if GSAP fails to load the page still shows normally. */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var hasGsap = !!(window.gsap && window.ScrollTrigger);
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  var loader = $("#loader");
  var hideLoader = function () { if (loader) loader.remove(); };

  /* mobile menu */
  var nav = $("#nav"), burger = $("#burger");
  if (burger) burger.addEventListener("click", function () { nav.classList.toggle("open"); });
  $$("#nav a").forEach(function (a) { a.addEventListener("click", function () { nav.classList.remove("open"); }); });

  /* copy email */
  var copyBtn = $("#copyMail");
  if (copyBtn) copyBtn.addEventListener("click", function () {
    var email = "pranshukalal123@gmail.com", done = function () { copyBtn.textContent = "COPIED ✓"; setTimeout(function () { copyBtn.textContent = "COPY EMAIL"; }, 1800); };
    var fallback = function () {
      var t = document.createElement("textarea"); t.value = email; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); done(); } catch (e) { copyBtn.textContent = email; } document.body.removeChild(t);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(email).then(done, fallback); else fallback();
  });

  /* scroll progress */
  var bar = $("#progress");
  var onScroll = function () {
    var max = document.documentElement.scrollHeight - innerHeight;
    bar.style.width = (max > 0 ? (scrollY / max) * 100 : 0) + "%";
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  if (!hasGsap || reduce) {
    hideLoader();
    $$("[data-count]").forEach(function (el) { el.textContent = el.dataset.count; });
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  /* split text helpers */
  function splitChars(el) {
    var text = el.textContent; el.textContent = "";
    el.setAttribute("aria-label", text);
    text.split("").forEach(function (ch) {
      var o = document.createElement("span"); o.className = "ch"; o.setAttribute("aria-hidden", "true");
      var i = document.createElement("span"); i.textContent = ch === " " ? "\u00a0" : ch;
      o.appendChild(i); el.appendChild(o);
    });
  }
  function splitWords(el) {
    var words = el.textContent.trim().split(/\s+/); el.textContent = "";
    words.forEach(function (w) {
      var s = document.createElement("span"); s.className = "w"; s.textContent = w; el.appendChild(s);
    });
  }
  $$("[data-split]").forEach(splitChars);
  splitWords($("#aboutText"));

  /* custom cursor */
  if (fine) {
    document.body.classList.add("has-cursor");
    var dot = $("#cDot"), ring = $("#cRing");
    var mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    addEventListener("pointermove", function (e) { mx = e.clientX; my = e.clientY; dot.style.transform = "translate(" + mx + "px," + my + "px)"; }, { passive: true });
    gsap.ticker.add(function () {
      rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16;
      ring.style.transform = "translate(" + rx + "px," + ry + "px)";
    });
    $$("a,button,.card,.tile,.magnetic").forEach(function (el) {
      el.addEventListener("pointerenter", function () { ring.classList.add("hot"); });
      el.addEventListener("pointerleave", function () { ring.classList.remove("hot"); });
    });
  }

  /* magnetic buttons */
  if (fine) $$(".magnetic").forEach(function (el) {
    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect();
      gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.3, y: (e.clientY - r.top - r.height / 2) * 0.4, duration: 0.4, ease: "power3.out" });
    });
    el.addEventListener("pointerleave", function () { gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1,.4)" }); });
  });

  /* hero avatar: pointer-driven 3D tilt */
  var wrap = $("#tiltWrap"), heroEl = $(".hero");
  if (wrap) {
    gsap.set(wrap, { transformPerspective: 1100 });
    if (fine) {
      heroEl.addEventListener("pointermove", function (e) {
        var r = heroEl.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        gsap.to(wrap, { rotateY: px * 26, rotateX: -py * 18, duration: 0.7, ease: "power3.out" });
      });
      heroEl.addEventListener("pointerleave", function () { gsap.to(wrap, { rotateX: 0, rotateY: 0, duration: 1.2, ease: "elastic.out(1,.5)" }); });
    }
  }

  /* photo glare follows the pointer */
  var pc = $(".photo-card");
  if (pc && fine) heroEl.addEventListener("pointermove", function (e) {
    var r = pc.getBoundingClientRect();
    pc.style.setProperty("--gx", ((e.clientX - r.left) / r.width * 100) + "%");
    pc.style.setProperty("--gy", ((e.clientY - r.top) / r.height * 100) + "%");
  });

  /* 3D tilt cards + spotlight tiles */
  if (fine) {
    $$("[data-tilt]").forEach(function (c) {
      c.addEventListener("pointermove", function (e) {
        var r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        gsap.to(c, { rotateY: px * 14, rotateX: -py * 14, transformPerspective: 900, duration: 0.4, ease: "power2.out" });
      });
      c.addEventListener("pointerleave", function () { gsap.to(c, { rotateX: 0, rotateY: 0, duration: 0.8, ease: "power3.out" }); });
    });
  }
  $$(".tile").forEach(function (t) {
    t.addEventListener("pointermove", function (e) {
      var r = t.getBoundingClientRect();
      t.style.setProperty("--mx", (e.clientX - r.left) + "px"); t.style.setProperty("--my", (e.clientY - r.top) + "px");
    });
  });

  /* intro sequence after loading */
  function intro() {
    var tl = gsap.timeline({ defaults: { ease: "power4.out" } });
    tl.to(loader, { yPercent: -100, duration: 1, ease: "power4.inOut", onComplete: hideLoader })
      .from(".hero .ch>span", { yPercent: 115, duration: 1.2, stagger: 0.03 }, "-=0.35")
      .from(".hero [data-reveal]", { y: 30, opacity: 0, duration: 1, stagger: 0.12 }, "-=0.9")
      .from(".header", { y: -40, opacity: 0, duration: 0.9 }, "-=0.9")
      .from("#tiltWrap", { scale: 0.7, opacity: 0, rotateY: -50, duration: 1.5, ease: "expo.out" }, "-=1.1")
      .from(".chip,.sticker,.badge", { scale: 0, opacity: 0, duration: 0.9, stagger: 0.1, ease: "back.out(2)" }, "-=0.8");
    window.__introT = performance.now();
    window.dispatchEvent(new Event("intro-start"));
  }
  var cnt = { v: 0 }, num = $("#loaderNum"), lbar = $("#loaderBar");
  gsap.to(cnt, {
    v: 100, duration: 1.6, ease: "power2.inOut",
    onUpdate: function () { var n = Math.round(cnt.v); num.textContent = n; lbar.style.width = n + "%"; },
    onComplete: intro
  });

  /* contact title chars */
  gsap.from(".contact .ch>span", { yPercent: -260, opacity: 0, rotation: function (i) { return (i % 2 ? 1 : -1) * 25; }, duration: 1.5, stagger: 0.05, ease: "bounce.out", scrollTrigger: { trigger: ".mega", start: "top 80%", once: true } });

  /* text scramble (labels on enter, nav on hover) */
  var GL = "!<>-_/[]{}=+*^?#01";
  function scramble(el) {
    var orig = el.dataset.orig || (el.dataset.orig = el.textContent), o = { p: 0 };
    gsap.to(o, { p: 1, duration: Math.min(1.2, 0.4 + orig.length * 0.03), ease: "none", overwrite: true,
      onUpdate: function () {
        var n = Math.floor(o.p * orig.length), out = "";
        for (var k = 0; k < orig.length; k++) out += (k < n || orig[k] === " ") ? orig[k] : GL[Math.floor(Math.random() * GL.length)];
        el.textContent = out;
      }, onComplete: function () { el.textContent = orig; } });
  }
  $$(".label").forEach(function (l) { ScrollTrigger.create({ trigger: l, start: "top 92%", once: true, onEnter: function () { scramble(l); } }); });
  if (fine) $$(".nav a,.mail,.socials a").forEach(function (a) {
    if (a.children.length) return;
    a.addEventListener("pointerenter", function () { scramble(a); });
  });

  /* HUD readout */
  var hud = $("#hud"), secIds = ["home", "about", "lab", "work", "skills", "contact"], hx = 0, hy = 0;
  function updHud() {
    var cur = 0;
    secIds.forEach(function (id, n) { var r = document.getElementById(id).getBoundingClientRect(); if (r.top <= innerHeight / 2) cur = n; });
    var max = document.documentElement.scrollHeight - innerHeight, pct = Math.round((max > 0 ? scrollY / max : 0) * 100);
    hud.textContent = "SEC 0" + (cur + 1) + "/06 · " + secIds[cur].toUpperCase() + " · " + String(pct).padStart(3, "0") + "% · X" + hx + " Y" + hy;
  }
  addEventListener("scroll", updHud, { passive: true });
  addEventListener("pointermove", function (e) { hx = Math.round(e.clientX); hy = Math.round(e.clientY); updHud(); }, { passive: true });
  updHud();

  /* contact: letters react to the pointer like a wave, email click fires a 3D shockwave */
  var mega = $(".mega");
  if (mega && fine) {
    var chs = $$(".mega .ch>span");
    mega.addEventListener("pointermove", function (e) {
      chs.forEach(function (c) {
        var r = c.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        var s = Math.max(0, 1 - Math.hypot(dx, dy) / 220);
        gsap.to(c, { y: -s * 34, rotation: -dx / 220 * 10 * s, scale: 1 + s * 0.12, duration: 0.35, overwrite: "auto" });
      });
    });
    mega.addEventListener("pointerleave", function () { gsap.to(chs, { y: 0, rotation: 0, scale: 1, duration: 0.9, ease: "elastic.out(1,.5)", overwrite: "auto" }); });
  }
  var mailEl = $(".mail");
  if (mailEl) mailEl.addEventListener("click", function () { window.dispatchEvent(new Event("shockwave")); });

  /* reveal on scroll */
  $$("[data-reveal]").forEach(function (el) {
    if (el.closest(".hero") || el.classList.contains("tile") || el.closest(".lab")) return;
    gsap.from(el, { y: 50, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%", once: true } });
  });

  /* skills tiles: 3D flip-up with stagger */
  /* skills: tiles fly in from different directions and snap together (scrubbed) */
  var fromPos = [[-420, -260, -35], [380, -320, 28], [-360, 300, 22], [420, 260, -30]];
  $$(".tile").forEach(function (t, k) {
    var p = fromPos[k % 4];
    gsap.fromTo(t, { x: p[0], y: p[1], rotation: p[2], scale: 0.55, opacity: 0 },
      { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, ease: "power3.out",
        scrollTrigger: { trigger: ".tiles", start: "top 95%", end: "top 40%", scrub: 0.8 } });
  });

  /* lab: heading wipes in from the side, chips pop with a bounce */
  gsap.from(".lab .h2", { x: -140, skewX: 18, opacity: 0, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".lab", start: "top 70%", once: true } });
  gsap.from(".lab-copy", { y: 40, opacity: 0, duration: 1, delay: 0.2, ease: "power3.out", scrollTrigger: { trigger: ".lab", start: "top 65%", once: true } });
  gsap.from(".lab-list li", { scale: 0, opacity: 0, duration: 0.7, stagger: 0.12, ease: "back.out(3)", scrollTrigger: { trigger: ".lab-list", start: "top 90%", once: true } });
  gsap.from(".lab .label", { opacity: 0, letterSpacing: "0.8em", duration: 1.2, scrollTrigger: { trigger: ".lab", start: "top 75%", once: true } });

  /* about: word-by-word scrub */
  gsap.fromTo(".about-text .w", { opacity: 0.14, filter: "blur(7px)" }, {
    opacity: 1, filter: "blur(0px)", stagger: 0.12, ease: "none",
    scrollTrigger: { trigger: ".about-text", start: "top 82%", end: "bottom 45%", scrub: true }
  });

  /* counters */
  $$("[data-count]").forEach(function (el) {
    var o = { v: 0 }, end = +el.dataset.count;
    ScrollTrigger.create({ trigger: el, start: "top 90%", once: true, onEnter: function () {
      gsap.to(o, { v: end, duration: 2, ease: "power2.out", onUpdate: function () { el.textContent = Math.round(o.v); } });
    } });
  });

  /* hero parallax fade */
  gsap.to(".hero-inner", { y: -90, opacity: 0.2, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });

  /* work: pinned horizontal scroll on desktop, stacked on mobile */
  var mm = gsap.matchMedia();
  mm.add("(min-width: 801px)", function () {
    var track = $("#track"), fill = $("#workBar"), cards = $$(".card:not(.end)", track);
    var dist = function () { return Math.max(0, track.scrollWidth - innerWidth); };
    gsap.to(track, {
      x: function () { return -dist(); }, ease: "none",
      scrollTrigger: {
        trigger: ".work", pin: true, scrub: 1, end: function () { return "+=" + dist(); },
        invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: function (s) {
          fill.style.width = (s.progress * 100) + "%";
          var mid = innerWidth / 2;
          cards.forEach(function (c) {
            var r = c.getBoundingClientRect(), off = (r.left + r.width / 2 - mid) / innerWidth;
            gsap.set(c.querySelector(".card-visual"), { rotateY: off * -28, transformPerspective: 900 });
          });
        }
      }
    });
  });
  mm.add("(max-width: 800px)", function () {
    $$(".card").forEach(function (c) {
      gsap.from(c, { y: 70, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: c, start: "top 90%", once: true } });
    });
  });

  /* tiles stagger */
  /* (handled by data-reveal) */

  addEventListener("load", function () { ScrollTrigger.refresh(); });
})();
