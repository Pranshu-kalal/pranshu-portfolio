import * as THREE from "three";

/* ============ CONFIG: edit these ============ */
const CONFIG = {
  // weaker devices (few CPU cores / low memory) get fewer particles and no glow
  count: (matchMedia("(max-width: 800px)").matches || (navigator.hardwareConcurrency || 8) <= 4) ? 4500 : 9000,
  bloom: !matchMedia("(max-width: 800px)").matches && (navigator.hardwareConcurrency || 8) > 4 && (navigator.deviceMemory || 8) >= 4,
  bg: 0x05060a,
  // one entry per section, in page order: home, about, work, skills, contact
  sections: ["home", "about", "lab", "work", "skills", "contact"],
  look: [
    { x: 2.7,  y: 0,   s: 1.0,  o: 1.0,  c: 0x7c5cff },
    { x: -2.8, y: 0,   s: 0.95, o: 0.7,  c: 0x36e2ff },
    { x: 2.8,  y: -0.2, s: 1.0, o: 0.55, c: 0xff5cc8 },
    { x: 0,    y: 0,   s: 1.1,  o: 0.45, c: 0xff5cc8 },
    { x: 2.8,  y: 0,   s: 0.95, o: 0.6,  c: 0x36e2ff },
    { x: 0,    y: 0.3, s: 1.2,  o: 1.0,  c: 0x7c5cff }
  ]
};
/* ============================================ */

const canvas = document.getElementById("scene");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const mobile = matchMedia("(max-width: 800px)").matches;

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !CONFIG.bloom, powerPreference: "high-performance" }); }
catch (e) { renderer = null; }

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.setClearColor(CONFIG.bg, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(0, 0, 9);

  const N = CONFIG.count;
  const rnd = (a = 1) => (Math.random() - 0.5) * a;
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  const make = (fn) => { const a = new Float32Array(N * 3); for (let i = 0; i < N; i++) a.set(fn(i), i * 3); return a; };

  /* ---- shapes: one per section ---- */
  const shapes = [
    // sphere
    make((i) => { const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = i * 2.399963, R = 2.1 + rnd(0.05); return [Math.cos(t) * r * R, y * R, Math.sin(t) * r * R]; }),
    // torus knot
    make((i) => { const t = (i / N) * Math.PI * 4, rr = 1.2 + 0.4 * Math.cos(3 * t); return [(rr * Math.cos(2 * t)) * 1.4 + rnd(0.3), (rr * Math.sin(2 * t)) * 1.4 + rnd(0.3), 0.9 * Math.sin(3 * t) * 1.4 + rnd(0.3)]; }),
    // wavy terrain sheet (under the laptop)
    make(() => { const x = rnd(11), z = rnd(8); return [x, Math.sin(x * 1.1) * 0.4 + Math.cos(z * 1.3) * 0.4 - 1.7, z]; }),
    // spiral galaxy
    make((i) => { const arm = i % 3, rad = Math.pow(Math.random(), 0.7) * 3.8, ang = rad * 1.1 + (arm / 3) * Math.PI * 2 + rnd(0.5) * (1 - rad / 4.2); return [Math.cos(ang) * rad, gauss() * 0.25 * (1 - rad / 5), Math.sin(ang) * rad]; }),
    // double helix with rungs
    make((i) => { const t = (i / N) * Math.PI * 7 - Math.PI * 3.5, s = i % 2 ? 0 : Math.PI, rung = Math.random() < 0.18; return [(rung ? rnd(2) : Math.cos(t + s)) * 1.1, t * 0.5, (rung ? 0 : Math.sin(t + s)) * 1.1]; }),
    // orb + halo ring
    make((i) => { if (i % 5 === 0) { const a = Math.random() * Math.PI * 2, r = 2.8 + rnd(0.15); return [Math.cos(a) * r, rnd(0.08), Math.sin(a) * r]; } const y = rnd(2), r = Math.sqrt(1 - y * y), t = Math.random() * Math.PI * 2, R = 1.3 + rnd(0.08); return [Math.cos(t) * r * R, y * R, Math.sin(t) * r * R]; })
  ];
  const attrs = shapes.map((s) => new THREE.BufferAttribute(s, 3));
  const seeds = new Float32Array(N); for (let i = 0; i < N; i++) seeds[i] = Math.random() * 100;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", attrs[0]);
  geo.setAttribute("aFrom", attrs[0]);
  geo.setAttribute("aTo", attrs[1]);
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uMix: { value: 0 }, uTime: { value: 0 }, uVel: { value: 0 },
      uMouse: { value: new THREE.Vector3(99, 99, 0) }, uMouseOn: { value: 0 }, uPulse: { value: -1 }, uStyle: { value: 0 }, uPulseC: { value: new THREE.Vector3() },
      uSize: { value: (mobile ? 2.8 : 3.4) * renderer.getPixelRatio() },
      uColor: { value: new THREE.Color(CONFIG.look[0].c) }, uOpacity: { value: 1 }
    },
    vertexShader: `
      attribute vec3 aFrom; attribute vec3 aTo; attribute float aSeed;
      uniform float uMix, uTime, uVel, uSize, uMouseOn, uPulse, uStyle; uniform vec3 uMouse, uPulseC; varying float vD;
      void main(){
        vec3 p = mix(aFrom, aTo, uMix);
        float m = sin(uMix * 3.14159);
        /* a different transition for every section change */
        if (uStyle < 0.5) {            /* 0: twist */
          float a = m * 2.6 * (p.y * 0.35 + 0.5); float cs = cos(a), sn = sin(a);
          p.xz = mat2(cs, -sn, sn, cs) * p.xz;
        } else if (uStyle < 1.5) {     /* 1: ripple wave */
          p.y += sin(length(p.xz) * 2.2 - uMix * 12.0) * m * 1.0;
        } else if (uStyle < 2.5) {     /* 2: explode and regather */
          p *= 1.0 + m * 1.7 * fract(aSeed * 3.7);
        } else if (uStyle < 3.5) {     /* 3: vortex pulled to the centre */
          float a = m * 6.0; float cs = cos(a), sn = sin(a);
          p *= 1.0 - m * 0.88; p.xz = mat2(cs, -sn, sn, cs) * p.xz;
        } else {                       /* 4: spiral rise */
          float a = -m * 3.2; float cs = cos(a), sn = sin(a);
          p.xz = mat2(cs, -sn, sn, cs) * p.xz; p.y += m * 2.4 * fract(aSeed);
        }
        float burst = sin(uMix * 3.14159) * 0.9 + uVel * 0.9;
        vec3 w = vec3(sin(aSeed*1.7+uTime*.6), cos(aSeed*2.3+uTime*.5), sin(aSeed*3.1+uTime*.4));
        p += w * (0.04 + burst * 0.5);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vec3 df = wp.xyz - uMouse;
        float rep = smoothstep(2.4, 0.0, length(df.xy)) * uMouseOn;
        wp.xyz += normalize(vec3(df.xy, 0.5)) * rep * 1.1;
        if (uPulse >= 0.0) {
          vec3 pd = wp.xyz - uPulseC;
          float dd = length(pd);
          float wave = exp(-pow((dd - uPulse * 9.0) * 1.1, 2.0)) * (1.0 - uPulse / 1.6);
          wp.xyz += normalize(pd + vec3(0.0001)) * wave * 1.6;
        }
        vec4 mv = viewMatrix * wp;
        vD = clamp(1.0 - (-mv.z - 5.0) / 10.0, 0.15, 1.0);
        gl_PointSize = uSize * (14.0 / -mv.z) * (0.6 + 0.8 * fract(aSeed));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; varying float vD;
      void main(){
        float d = length(gl_PointCoord - .5); if (d > .5) discard;
        gl_FragColor = vec4(uColor, smoothstep(.5, 0., d) * uOpacity * vD);
      }`
  });

  const group = new THREE.Group(); scene.add(group);
  group.add(new THREE.Points(geo, mat));

  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 1), new THREE.MeshBasicMaterial({ color: 0x36e2ff, wireframe: true, transparent: true, opacity: 0.2 }));
  group.add(core);

  const dustPos = new Float32Array(1500 * 3); for (let i = 0; i < 1500; i++) dustPos.set([rnd(28), rnd(18), rnd(14) - 3], i * 3);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x9aa4ff, size: 0.016, transparent: true, opacity: 0.55 }));
  scene.add(dust);

  /* ---- orbit rings around the main shape ---- */
  const rings = [];
  [[3.1, 0.2, 0.0, 0x36e2ff], [3.7, -0.5, 0.9, 0x7c5cff], [4.3, 0.9, -0.6, 0xff5cc8]].forEach(([r, rx, rz, col]) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 160), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5 }));
    m.rotation.set(Math.PI / 2 + rx, 0, rz); group.add(m); rings.push(m);
  });

  /* ---- floating 3D wireframe shapes ---- */
  const geos = [new THREE.OctahedronGeometry(0.55), new THREE.TorusGeometry(0.45, 0.16, 12, 32), new THREE.IcosahedronGeometry(0.55, 0), new THREE.TetrahedronGeometry(0.6), new THREE.TorusKnotGeometry(0.38, 0.1, 64, 8), new THREE.BoxGeometry(0.7, 0.7, 0.7)];
  const cols = [0x36e2ff, 0x7c5cff, 0xff5cc8, 0xc8ff4d, 0xffb86b];
  const floaters = [];
  for (let n = 0; n < (mobile ? 6 : 12); n++) {
    const m = new THREE.Mesh(geos[n % geos.length], new THREE.MeshBasicMaterial({ color: cols[n % cols.length], wireframe: true, transparent: true, opacity: 0.55 }));
    const side = n % 2 ? 1 : -1;
    m.position.set(side * (3.2 + Math.random() * 4.5) * (mobile ? 0.6 : 1), rnd(9), -1 - Math.random() * 4);
    m.userData = { by: m.position.y, sp: 0.2 + Math.random() * 0.5, par: 0.5 + Math.random() * 2.2, ph: Math.random() * 6 };
    scene.add(m); floaters.push(m);
  }

  /* ---- flowing shader nebula backdrop ---- */
  const bgMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScroll: { value: 0 }, uA: { value: new THREE.Color(0x7c5cff) }, uB: { value: new THREE.Color(0x1a1450) } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uTime, uScroll; uniform vec3 uA, uB; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1.,0.)), f.x), mix(h(i+vec2(0.,1.)), h(i+vec2(1.,1.)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int i = 0; i < 4; i++){ v += a * n(p); p *= 2.02; a *= 0.5; } return v; }
      void main(){
        vec2 p = vUv * vec2(4.5, 2.6); float t = uTime * 0.05;
        vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
        float f = fbm(p + 3.0 * q + vec2(uScroll * 1.6, t));
        vec3 col = mix(uB, uA, smoothstep(0.25, 0.9, f)) * smoothstep(0.2, 0.9, f) * 0.42 + 0.015;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(110, 62), bgMat); bg.position.z = -32; scene.add(bg);

  /* ---- 3D laptop with a live typing screen (lab section) ---- */
  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const dl = new THREE.DirectionalLight(0xffffff, 1.4); dl.position.set(3, 5, 6); scene.add(dl);
  const pl = new THREE.PointLight(0x36e2ff, 18, 14); pl.position.set(-3, 1, 3); scene.add(pl);

  const sc = document.createElement("canvas"); sc.width = 640; sc.height = 400;
  const sx = sc.getContext("2d");
  const tex = new THREE.CanvasTexture(sc); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const CODE = [
    ["from sklearn import tree", "#c678ff"],
    ["import numpy as np", "#c678ff"],
    ["", "#fff"],
    ["class Pranshu:", "#7cc4ff"],
    ["  skills = ['Python', 'AI/ML']", "#9be28a"],
    ["  skills += ['Web', 'Apps']", "#9be28a"],
    ["", "#fff"],
    ["  def build(self, idea):", "#7cc4ff"],
    ["    model.fit(data)", "#e6e8ee"],
    ["    return ship(idea)", "#ffb86b"],
    ["", "#fff"],
    [">>> Pranshu().build('3D')", "#36e2ff"],
    ["Deployed. Hello, world.", "#c8ff4d"]
  ];
  const totalChars = CODE.reduce((a, l) => a + l[0].length + 1, 0);
  let typed = 0, lastDraw = 0;
  function drawScreen(now) {
    sx.fillStyle = "#0b0d16"; sx.fillRect(0, 0, 640, 400);
    sx.fillStyle = "#14172a"; sx.fillRect(0, 0, 640, 34);
    ["#ff5f57", "#febc2e", "#28c840"].forEach((c, k) => { sx.fillStyle = c; sx.beginPath(); sx.arc(22 + k * 22, 17, 6, 0, 7); sx.fill(); });
    sx.fillStyle = "#8b90a0"; sx.font = "14px monospace"; sx.fillText("pranshu.py", 270, 22);
    sx.font = "18px monospace";
    let left = Math.floor(typed), y = 66;
    for (let l = 0; l < CODE.length; l++) {
      const [txt, col] = CODE[l], n = Math.min(txt.length, Math.max(0, left));
      sx.fillStyle = "#4b5068"; sx.fillText(String(l + 1).padStart(2, " "), 14, y);
      sx.fillStyle = col; sx.fillText(txt.slice(0, n), 52, y);
      if (left >= 0 && left <= txt.length && Math.floor(now / 400) % 2 === 0) { sx.fillStyle = "#fff"; sx.fillRect(52 + n * 10.8, y - 15, 2, 20); }
      left -= txt.length + 1; y += 25;
    }
    tex.needsUpdate = true;
  }

  const lap = new THREE.Group(); lap.visible = false; scene.add(lap);
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9bdcc, metalness: 0.55, roughness: 0.38 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.1, 2.1), metal); lap.add(base);
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.95), new THREE.MeshStandardMaterial({ color: 0x15171f, roughness: 0.8 }));
  keys.rotation.x = -Math.PI / 2; keys.position.set(0, 0.052, -0.35); lap.add(keys);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshStandardMaterial({ color: 0x9aa0b4, roughness: 0.5 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.052, 0.65); lap.add(pad);
  const hinge = new THREE.Group(); hinge.position.set(0, 0.06, -1.05); lap.add(hinge);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.07, 2.1), metal); lid.position.set(0, 0, 1.05); hinge.add(lid);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.88, 1.8), new THREE.MeshBasicMaterial({ map: tex }));
  screen.rotation.x = Math.PI / 2; screen.position.set(0, -0.037, 1.05); hinge.add(screen);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3), new THREE.MeshBasicMaterial({ color: 0x36e2ff, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.set(0, 0.9, -0.2); lap.add(glow);

  /* ---- speed streaks (appear when you scroll fast) ---- */
  const SN = mobile ? 120 : 260;
  const sPos = new Float32Array(SN * 6), sData = [];
  for (let n = 0; n < SN; n++) { sData.push({ x: rnd(26), y: rnd(16), z: -28 + Math.random() * 36 }); }
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  const streaks = new THREE.LineSegments(sGeo, new THREE.LineBasicMaterial({ color: 0x9aa4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  streaks.frustumCulled = false; scene.add(streaks);

  /* ---- mouse repel + click shockwave ---- */
  const ndc = { x: 0, y: 0 }; let mouseOn = 0, mouseTarget = 0, pulseT = -1;
  const setMouse = (e) => { ndc.x = (e.clientX / innerWidth) * 2 - 1; ndc.y = -((e.clientY / innerHeight) * 2 - 1); mouseTarget = 1; };
  addEventListener("pointermove", setMouse, { passive: true });
  addEventListener("pointerdown", (e) => { setMouse(e); pulseT = 0; mat.uniforms.uPulseC.value.set(mat.uniforms.uMouse.value.x, mat.uniforms.uMouse.value.y, 0); });
  addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") mouseTarget = 0; });
  addEventListener("shockwave", () => { pulseT = 0; mat.uniforms.uPulseC.value.set(0, 0, 0); });
  document.addEventListener("pointerleave", () => { mouseTarget = 0; });

  /* ---- optional bloom (loaded lazily, safe to fail) ---- */
  let composer = null, fx = null;
  if (CONFIG.bloom) {
    try {
      const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }] = await Promise.all([
        import("three/addons/postprocessing/EffectComposer.js"),
        import("three/addons/postprocessing/RenderPass.js"),
        import("three/addons/postprocessing/UnrealBloomPass.js"),
        import("three/addons/postprocessing/ShaderPass.js")
      ]);
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.9, 0.7, 0.2));
      fx = new ShaderPass({
        uniforms: { tDiffuse: { value: null }, uAmt: { value: 0.001 }, uTime: { value: 0 } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `uniform sampler2D tDiffuse; uniform float uAmt, uTime; varying vec2 vUv;
          void main(){
            vec2 d = vUv - 0.5; float r = length(d); vec2 o = d * uAmt * (1.0 + r * 3.0);
            vec3 c = vec3(texture2D(tDiffuse, vUv + o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - o).b);
            c *= smoothstep(0.95, 0.25, r);
            c += (fract(sin(dot(vUv * (uTime + 1.0), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.03;
            gl_FragColor = vec4(c, 1.0);
          }`
      });
      composer.addPass(fx);
    } catch (e) { composer = null; }
  }

  /* ---- scroll -> section mapping ---- */
  const els = CONFIG.sections.map((id) => document.getElementById(id));
  const looks = CONFIG.look.map((l) => ({ ...l, c: new THREE.Color(l.c) }));
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const centerOf = (el) => { const t = el.parentElement && el.parentElement.classList.contains("pin-spacer") ? el.parentElement : el; const r = t.getBoundingClientRect(); return r.top + scrollY + r.height / 2; };

  function readScroll() {
    const mid = scrollY + innerHeight / 2, c = els.map(centerOf);
    if (mid <= c[0]) return { i: 0, f: 0 };
    let i = 0; while (i < c.length - 1 && mid >= c[i + 1]) i++;
    if (i >= c.length - 1) return { i: c.length - 2, f: 1 };
    return { i, f: smooth(0.2, 0.8, (mid - c[i]) / (c[i + 1] - c[i])) };
  }

  let mX = 0, mY = 0, tX = 0, tY = 0, lastY = scrollY, vel = 0, curIdx = -1, introK = reduce ? 1 : 0;
  addEventListener("pointermove", (e) => { tX = (e.clientX / innerWidth - 0.5) * 0.5; tY = (e.clientY / innerHeight - 0.5) * 0.35; }, { passive: true });
  let warp = 0, boost = 0;
  addEventListener("intro-start", () => { introK = 0.0001; warp = 1.4; });
  if (window.__introT && performance.now() - window.__introT < 3000) warp = 1.4;

  const cur = { x: 0, y: 0, s: 1, o: 1 }, tmp = new THREE.Color(), clock = new THREE.Clock();
  if (!reduce) introK = 0;

  const now2 = () => performance.now();
  drawScreen(0);
  const k2 = (i, f) => (i === 4 ? f : 1);
  function frame() {
    requestAnimationFrame(frame);
    const t = reduce ? 0 : clock.getElapsedTime();
    const { i, f } = readScroll();
    if (i !== curIdx) { if (curIdx !== -1) boost = 1; mat.uniforms.uStyle.value = i; geo.setAttribute("aFrom", attrs[i]); geo.setAttribute("aTo", attrs[i + 1]); curIdx = i; }

    mat.uniforms.uMix.value += (f - mat.uniforms.uMix.value) * 0.12;
    const k = mat.uniforms.uMix.value;

    vel += ((Math.min(Math.abs(scrollY - lastY), 90) / 90) - vel) * 0.12; lastY = scrollY;
    const ev = Math.min(1.4, Math.max(vel, warp)); warp *= 0.975; boost *= 0.9;
    mat.uniforms.uVel.value = ev; mat.uniforms.uTime.value = t;

    const a = looks[i], b = looks[i + 1];
    const tx = mobile ? 0 : a.x + (b.x - a.x) * k, ty = (mobile ? 1.5 : 0) + a.y + (b.y - a.y) * k;
    const ts = (a.s + (b.s - a.s) * k) * (mobile ? 0.62 : 1), to = (a.o + (b.o - a.o) * k) * (mobile ? 0.8 : 1);
    cur.x += (tx - cur.x) * 0.08; cur.y += (ty - cur.y) * 0.08; cur.s += (ts - cur.s) * 0.08; cur.o += (to - cur.o) * 0.08;

    introK += (1 - introK) * 0.035;
    tmp.copy(a.c).lerp(b.c, k); mat.uniforms.uColor.value.copy(tmp);
    mat.uniforms.uOpacity.value = cur.o * introK;

    mX += (tX - mX) * 0.05; mY += (tY - mY) * 0.05;
    const sp = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);

    group.position.set(cur.x, cur.y, 0);
    group.scale.setScalar(cur.s * (0.6 + 0.4 * introK));
    group.rotation.y = t * 0.12 + sp * Math.PI * 4 + mX;
    group.rotation.x = Math.sin(t * 0.18) * 0.1 + mY + Math.sin(sp * Math.PI * 2) * 0.25;
    camera.position.z = 9 - ev * 1.4;
    camera.position.x = Math.sin(sp * Math.PI * 2) * 1.1; camera.position.y = Math.cos(sp * Math.PI * 3) * 0.45;
    camera.position.x += (Math.random() - 0.5) * boost * 0.35; camera.position.y += (Math.random() - 0.5) * boost * 0.35;
    camera.lookAt(0, 0, 0);

    /* nebula follows the section colour */
    bgMat.uniforms.uTime.value = t; bgMat.uniforms.uScroll.value = sp; bgMat.uniforms.uA.value.copy(tmp);

    /* laptop opens in the lab section */
    const lw = i === 1 ? f : i === 2 ? 1 - f : 0;
    lap.visible = lw > 0.01;
    if (lap.visible) {
      const e = lw * lw * (3 - 2 * lw);
      lap.position.set(mobile ? 0 : 2.8, mobile ? 1.1 : -0.9, 0);
      lap.scale.setScalar(e * (mobile ? 0.5 : 0.95) + 0.001);
      lap.rotation.set(0.28, -0.55 + Math.sin(t * 0.5) * 0.18 + (1 - e) * 1.6 + mX * 0.6, 0);
      hinge.rotation.x = -e * 1.85;
      glow.material.opacity = e * 0.1;
      if (now2() - lastDraw > 70) { lastDraw = now2(); typed += 1.6; if (typed > totalChars + 25) typed = -8; drawScreen(lastDraw); }
    }
    if (fx) { fx.uniforms.uAmt.value = 0.0008 + ev * 0.012 + boost * 0.02; fx.uniforms.uTime.value = t; }
    camera.fov = 42 + ev * 16; camera.updateProjectionMatrix();

    /* mouse -> world plane z=0 */
    const halfH = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
    mat.uniforms.uMouse.value.set(ndc.x * halfH * camera.aspect, ndc.y * halfH, 0);
    mouseOn += (mouseTarget - mouseOn) * 0.1; mat.uniforms.uMouseOn.value = mouseOn;
    if (pulseT >= 0) { pulseT += 0.016; mat.uniforms.uPulse.value = pulseT; if (pulseT > 1.6) { pulseT = -1; mat.uniforms.uPulse.value = -1; } }

    /* streaks */
    streaks.visible = ev > 0.03; streaks.material.opacity = Math.min(0.85, ev * 1.1);
    if (streaks.visible) {
      const len = 0.4 + ev * 5, sp = 0.05 + ev * 1.4, arr = sGeo.attributes.position.array;
      for (let n = 0; n < SN; n++) {
        const d = sData[n]; d.z += sp; if (d.z > 8) d.z = -28;
        arr[n * 6] = d.x; arr[n * 6 + 1] = d.y; arr[n * 6 + 2] = d.z;
        arr[n * 6 + 3] = d.x; arr[n * 6 + 4] = d.y; arr[n * 6 + 5] = d.z - len;
      }
      sGeo.attributes.position.needsUpdate = true;
    }

    const heroLeft = 1 - smooth(0, 0.6, i === 0 ? k : 1);
    core.scale.setScalar(0.2 + heroLeft * 0.8); core.material.opacity = 0.2 * heroLeft;
    core.rotation.y = -t * 0.2; core.rotation.z = t * 0.1;
    rings.forEach((r, k) => { r.rotation.z += 0.0035 * (k % 2 ? -1 : 1); r.rotation.x += 0.0012 * (k + 1); r.material.opacity = 0.5 * Math.max(heroLeft, i >= 4 ? k2(i, f) : 0); });
    floaters.forEach((m) => {
      const d = m.userData;
      m.rotation.x += 0.004 + d.sp * 0.01; m.rotation.y += 0.006 + d.sp * 0.008;
      m.position.y = d.by + Math.sin(t * d.sp + d.ph) * 0.5 + sp * 6 * d.par - 3 * d.par * sp;
      m.position.x += Math.sin(t * 0.3 + d.ph) * 0.0015 + mX * 0.004 * d.par;
    });
    dust.rotation.y = t * 0.01 + sp * 0.6; dust.position.y = sp * 1.5;

    composer ? composer.render() : renderer.render(scene, camera);
  }
  frame();

  addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight); if (composer) composer.setSize(innerWidth, innerHeight);
  });
}
