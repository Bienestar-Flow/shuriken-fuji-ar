import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createShuriken } from './shuriken.js';
import { paintSky, paintSakura } from './backdrop.js';

/* "Shuriken flight" (15 s).  Usage: new ShurikenFlight(container, { skyEl, sakuraEl, flashEl, speedEl, onEnd });
   begin() / abort() / setAnchor({ nx, ny, size }) / toggle() / seek(sec) / replay() / dispose().
   0-1.8 s  the shuriken appears above the red origami      1.8-10.2 s  it flies through the whole screen, spinning and tumbling in depth
   10.2-11.1 retreats to the far distance and charges        11.1-12.6 s  it rushes at the viewer         12.6-15 s  flash, the backdrop fades away */
const DURATION = 15, LAUNCH = 1.8, FLY_END = 10.2, CHARGE0 = 11.1, HIT = 12.6, S0 = 0.55, D0 = 5;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (x) => x * x * (3 - 2 * x);
const eOut = (x) => 1 - Math.pow(1 - x, 3);
const eBack = (x) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const seg = (t, a, b) => clamp01((t - a) / (b - a));
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function canvasTex(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

// where the shuriken flies, as (screen x, screen y, distance in front of the camera); the first point is replaced by the real crane's position
const WAYPOINTS = [null, [-0.75, 0.55, 6], [0.8, 0.35, 3.2], [0.25, -0.6, 8], [-0.85, -0.25, 3.5], [0.6, 0.75, 10], [-0.3, 0.1, 2.4], [0.9, -0.5, 6.5], [-0.6, 0.7, 12], [0.05, 0, 16]];

export class ShurikenFlight {
  constructor(container, opts = {}) {
    this.o = { seed: 11, autoStart: false, ...opts };
    this.el = container; this.mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.mobile ? 1.5 : 2)); this.renderer.setClearColor(0, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.1;
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
    this.t = 0; this.tw = 0; this.paused = false; this.ended = false; this.active = !!this.o.autoStart; this.disposed = false;
    this._anchor = { nx: 0, ny: -0.2, size: 0.35 }; this._aCur = new THREE.Vector3(0, 0, -D0); this._aSnap = true;
    this._tmp = [0, 1, 2, 3].map(() => new THREE.Vector3()); this._e = new THREE.Euler(); this._q1 = new THREE.Quaternion(); this._q2 = new THREE.Quaternion();
    this._build();
    this._onResize = () => { this.resize(); clearTimeout(this._rt); this._rt = setTimeout(() => this._paintBackdrop(), 200); };
    addEventListener('resize', this._onResize); this.resize(); this._paintBackdrop();
    this.clock = new THREE.Clock(); this.reset(); this.setBackdrop(0);
    this._loopFn = () => this._loop(); this._raf = requestAnimationFrame(this._loopFn);
  }

  /* ---------- public API ---------- */
  begin() { this.reset(); this.paused = false; this.active = true; this._aSnap = true; this._buildPath(); this._frame(0, 0); }
  replay() { this.begin(); }
  abort() { this.active = false; this.paused = false; this._hide(); }
  pause() { this.paused = true; }
  resume() { this.paused = false; }
  toggle() { if (!this.ended) this.paused = !this.paused; return this.paused; }
  get isPaused() { return this.paused; }
  setAnchor(a) { Object.assign(this._anchor, a); }
  seek(sec) {                                              // jump to `sec` seconds (replays the simulation in fixed steps, no drawing)
    const keep = this.paused, target = Math.min(DURATION, Math.max(0, sec)), step = 1 / 60;
    this.begin(); let t = 0;
    while (t < target) { t = Math.min(target, t + step); this.t = t; this.tw += step; this._frame(t, step); }
    this.ended = target >= DURATION; this.paused = keep;
  }
  dispose() {
    this.disposed = true; cancelAnimationFrame(this._raf); removeEventListener('resize', this._onResize); clearTimeout(this._rt);
    this.scene.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => { x.map?.dispose?.(); x.dispose(); }); });
    this.renderer.dispose(); this.renderer.domElement.remove();
  }

  /* ---------- construction ---------- */
  _build() {
    const S = this.scene, rng = mulberry32(this.o.seed);
    const pm = new THREE.PMREMGenerator(this.renderer); this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    S.add(new THREE.HemisphereLight(0xffc6d6, 0x2a2060, 0.9));
    const key = new THREE.DirectionalLight(0xfff0e6, 2.6); key.position.set(-2, 3, 4); S.add(key);
    const rim = new THREE.DirectionalLight(0xff9a70, 2.2); rim.position.set(3, 1, -4); S.add(rim);     // the warm light of the sunset behind

    this.sh = createShuriken(this.env); S.add(this.sh);
    const glowT = canvasTex(128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,120,90,0.6)'); r.addColorStop(0.6, 'rgba(255,40,30,0.18)'); r.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
    const ringT = canvasTex(256, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,80,60,0)'); r.addColorStop(0.8, 'rgba(255,80,60,0)'); r.addColorStop(0.9, 'rgba(255,120,90,0.9)'); r.addColorStop(1, 'rgba(255,60,40,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
    const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 };
    const spr = (map, color) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, ...add })); s.visible = false; S.add(s); return s; };
    this.halo = spr(glowT, 0xff3020); this.rings = [spr(ringT, 0xff5a40), spr(ringT, 0xff5a40)];
    this.trail = Array.from({ length: 56 }, () => ({ s: spr(glowT, 0xff5a30), age: 99 })); this.trailIdx = 0; this.trailAcc = 0;

    const petalT = canvasTex(64, (g, s) => { g.translate(s / 2, s / 2); g.beginPath(); g.moveTo(0, -26); g.bezierCurveTo(22, -22, 24, 12, 0, 26); g.bezierCurveTo(-24, 12, -22, -22, 0, -26); g.closePath(); const r = g.createLinearGradient(0, -26, 0, 26); r.addColorStop(0, '#ffe0ea'); r.addColorStop(1, '#f59cba'); g.fillStyle = r; g.fill(); });
    this.P = this.mobile ? 30 : 50;
    this.petalMat = new THREE.MeshBasicMaterial({ map: petalT, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 });
    this.petals = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.petalMat, this.P); this.petals.frustumCulled = false; S.add(this.petals);
    this.pd = Array.from({ length: this.P }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), size: 0, ph: 0, rs: 0 })); this._dummy = new THREE.Object3D();
    this._rngSeed = this.o.seed + 100; this._rng = rng;
  }

  _view(d) { const hh = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * d; return [hh * this.camera.aspect, hh]; }
  _wp(u, v, d, out) { const [hw, hh] = this._view(d); return out.set(u * hw * 0.9, v * hh * 0.85, -d); }
  _anchorWorld(out) {
    const [hw, hh] = this._view(D0), a = this._anchor, sizeW = a.size * 2 * hw;
    return out.set(a.nx * hw, a.ny * hh + 0.12 * sizeW, -D0);
  }
  _buildPath() {
    const pts = WAYPOINTS.map((w, i) => (i === 0 ? this._anchorWorld(new THREE.Vector3()) : this._wp(w[0], w[1], w[2], new THREE.Vector3())));
    this.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); this._p0 = pts[0].clone(); this._off = null;
  }
  resize() {
    const w = this.el.clientWidth || innerWidth, h = this.el.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.active && this.curve) this._buildPath();
  }
  _paintBackdrop() {
    const { skyEl, sakuraEl } = this.o, f = (el, k, fn) => { if (!el) return; el.width = Math.max(64, Math.round(innerWidth * k)); el.height = Math.max(64, Math.round(innerHeight * k)); fn(el.getContext('2d'), el.width, el.height); };
    f(skyEl, 0.6, paintSky); f(sakuraEl, 0.5, paintSakura);          // drawn small and soft on purpose
  }
  setBackdrop(a, sx = 0, sy = 0) {
    const { skyEl, sakuraEl } = this.o;
    if (skyEl) { skyEl.style.opacity = (0.95 * a).toFixed(3); skyEl.style.transform = `translate(${(-sx * 8).toFixed(1)}px,${(sy * 5).toFixed(1)}px) scale(1.04)`; }
    if (sakuraEl) { sakuraEl.style.opacity = (0.92 * a).toFixed(3); sakuraEl.style.transform = `translate(${(-sx * 26).toFixed(1)}px,${(sy * 16).toFixed(1)}px) scale(1.12)`; }
    this.petalMat.opacity = 0.9 * a;
  }
  _hide() {
    this.sh.visible = false; this.halo.visible = false; this.rings.forEach((r) => (r.visible = false)); this.trail.forEach((q) => (q.s.visible = false)); this.petals.visible = false;
    this.setBackdrop(0); const { flashEl, speedEl } = this.o; if (flashEl) flashEl.style.opacity = 0; if (speedEl) speedEl.style.opacity = 0;
  }

  /* ---------- state ---------- */
  reset() {
    this.t = 0; this.ended = false; this.spin = 0; this._off = null; this._burst = false; this.trailAcc = 0; this.trail.forEach((q) => (q.age = 99));
    const r = mulberry32(this._rngSeed);
    this.pd.forEach((q) => { const d = 2 + r() * 12, [hw, hh] = this._view(d); q.p.set((r() * 2 - 1) * hw, (r() * 2 - 1) * hh, -d); q.v.set(0, 0, 0); q.size = 0.16 + r() * 0.16; q.ph = r() * 6.28; q.rs = 0.8 + r() * 1.6; });
    this._prev = new THREE.Vector3(); this._hasPrev = false; this._shake = 0;
  }

  _loop() {
    if (this.disposed) return;
    this._raf = requestAnimationFrame(this._loopFn);
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.active && !this.paused && !this.ended) {
      this.tw += dt; this.t += dt;
      if (this.t >= DURATION) { this.t = DURATION; this.ended = true; }
      this._frame(this.t, dt);
      if (this.ended) { this.active = false; this._hide(); this.o.onEnd?.(); }
    }
    this.o.onFrame?.(dt);
    this.renderer.render(this.scene, this.camera);
  }

  _frame(t, dt) {
    const k = (a, b) => seg(t, a, b), [v1, v2, v3, v4] = this._tmp, sh = this.sh;
    if (!this.curve) this._buildPath();

    // anchor: follows the real crane until the launch
    if (t < LAUNCH) { const a = this._aSnap ? 1 : 1 - Math.exp(-dt * 10); this._aCur.lerp(this._anchorWorld(v1), a); this._aSnap = false; }

    // ---- position ----
    const pos = v2, hover = k(0, 1);
    if (t < LAUNCH) { pos.copy(this._aCur); pos.y += 0.06 * Math.sin(t * 2.6) * hover; }
    else if (t < FLY_END) {
      if (!this._off) this._off = this._aCur.clone().sub(this._p0);
      const u = (t - LAUNCH) / (FLY_END - LAUNCH), bu = 0.35 * smooth(u) + 0.65 * u + 0.025 * Math.sin(Math.PI * u) * Math.sin(6 * Math.PI * u);
      pos.copy(this.curve.getPointAt(Math.min(1, bu))).addScaledVector(this._off, 1 - smooth(clamp01(u / 0.12)));
    } else if (t < CHARGE0) {
      this.curve.getPointAt(1, pos); pos.x += 0.12 * Math.sin(t * 3); pos.y += 0.12 * Math.cos(t * 2.3);
    } else {
      // distance shrinks by a constant ratio per second, so the apparent size keeps growing smoothly until it fills the screen
      const far = this.curve.getPointAt(1, v3), c = Math.pow(k(CHARGE0, HIT), 1.15), d = -far.z * Math.pow(0.45 / -far.z, c);
      pos.set(lerp(far.x, 0, smooth(k(CHARGE0, HIT))) + 0.1 * Math.sin(t * 9) * (1 - c), lerp(far.y, 0, smooth(k(CHARGE0, HIT))), -d);
    }

    // ---- scale, spin, tumble ----
    const [hw5, hh5] = this._view(D0), sizeW = this._anchor.size * 2 * hw5, sInit = THREE.MathUtils.clamp(0.425 * sizeW, 0.08, 1.2);
    const s = lerp(sInit, S0, smooth(k(LAUNCH, 3.4))) * eBack(k(0.1, 1.1));
    const w = t < LAUNCH ? lerp(4, 16, k(0, LAUNCH)) : t < FLY_END ? 20 + 6 * Math.sin(t * 1.7) : t < CHARGE0 ? lerp(20, 30, k(FLY_END, CHARGE0)) : lerp(30, 36, k(CHARGE0, HIT));
    this.spin += w * dt;
    const A = t < LAUNCH ? 0.25 : t < 2.6 ? lerp(0.25, 1, k(LAUNCH, 2.6)) : t < FLY_END ? 1 : 1 - smooth(k(FLY_END, CHARGE0)), base = 1 - smooth(k(10, 11));
    this._e.set(0.35 * base + A * (0.9 * Math.sin(0.9 * t + 0.3) + 0.6 * Math.sin(2.1 * t)), -0.2 * base + A * (1.2 * Math.sin(0.7 * t + 1.1) + 0.5 * Math.sin(1.9 * t + 2)), A * 0.6 * Math.sin(1.3 * t));
    this._q1.setFromEuler(this._e); this._q2.setFromAxisAngle(v3.set(0, 0, 1), this.spin); sh.quaternion.copy(this._q1).multiply(this._q2);
    sh.position.copy(pos); sh.scale.setScalar(Math.max(1e-3, s)); sh.visible = t < HIT + 0.05 && s > 0.002;
    sh.userData.materials.red.emissiveIntensity = 0.5 * k(FLY_END, HIT); sh.userData.materials.black.emissiveIntensity = 0.5 * k(FLY_END, HIT);   // glows faintly while it charges

    // ---- glow, trail, rings ----
    const bg = smooth(k(0, 1.4)) * (1 - smooth(k(13.1, 14.7)));
    const charge = k(FLY_END, HIT);
    this.halo.visible = sh.visible; this.halo.position.copy(pos); this.halo.position.z -= 0.05 * s;
    this.halo.scale.setScalar(Math.min(s * (3.2 + 2.5 * charge) * (1 + 0.1 * Math.sin(t * 11)), 2.6));
    this.halo.material.opacity = (0.22 + 0.35 * charge) * smooth(k(0.2, 1)) * (1 - smooth(k(HIT - 0.15, HIT + 0.05)));
    const rw = smooth(k(FLY_END, FLY_END + 0.3)) * (1 - smooth(k(HIT - 0.2, HIT)));
    this.rings.forEach((r, i) => {
      const a = (((t - FLY_END - 0.45 * i) % 0.9) + 0.9) % 0.9 / 0.9;
      r.visible = rw > 0.01; r.position.copy(pos); r.scale.setScalar(Math.min(s * (1.6 + 4.5 * eOut(a)), 3)); r.material.opacity = 0.7 * rw * Math.pow(1 - a, 1.4);
    });
    if (t >= LAUNCH + 0.1 && t < HIT) {
      if (this._hasPrev) {
        this.trailAcc += dt; const n = Math.min(8, Math.floor(this.trailAcc / 0.012)); this.trailAcc -= n * 0.012;
        for (let i = 1; i <= n; i++) { const q = this.trail[this.trailIdx++ % this.trail.length]; q.s.position.lerpVectors(this._prev, pos, i / n); q.age = 0; q.sz = s; }
      }
      this._prev.copy(pos); this._hasPrev = true;
    }
    this.trail.forEach((q) => { q.age += dt; const a = q.age / 0.5; q.s.visible = a < 1; if (a < 1) { q.s.material.opacity = 0.5 * Math.pow(1 - a, 1.6); q.s.scale.setScalar((q.sz || S0) * 1.7 * (1 - 0.6 * a)); } });

    // ---- petals: drift on the wind, get swirled by the shuriken, burst at the impact ----
    if (t >= HIT && !this._burst) { this._burst = true; this._shake = 1; this.pd.forEach((q) => { v4.copy(q.p).sub(v1.set(0, 0, -2)).normalize(); q.v.addScaledVector(v4, 5 + 4 * this._rng()); }); }
    this.petals.visible = true;
    this.pd.forEach((q, i) => {
      const d = -q.p.z, [hw, hh] = this._view(Math.max(0.5, d));
      q.v.x += (-0.5 - q.v.x) * 0.6 * dt + Math.sin(t * 0.9 + q.ph) * 0.25 * dt; q.v.y += (-0.28 - q.v.y) * 0.6 * dt + Math.cos(t * 1.3 + q.ph) * 0.2 * dt; q.v.z += (0 - q.v.z) * 0.8 * dt;
      if (sh.visible) {
        v4.copy(q.p).sub(pos); const dist = v4.length(), r = 1.3 * s + 0.5;
        if (dist < r && dist > 1e-3) { const f = ((r - dist) / r) * 7 * dt; v4.multiplyScalar(1 / dist); q.v.addScaledVector(v4, f * 2); q.v.x += -v4.y * f * 2; q.v.y += v4.x * f * 2; }
      }
      q.p.addScaledVector(q.v, dt);
      if (q.p.x < -hw * 1.25 || q.p.y < -hh * 1.25 || q.p.x > hw * 1.6 || q.p.y > hh * 1.5) {
        const dd = 2 + this._rng() * 12, [w2, h2] = this._view(dd); q.p.set(w2 * (0.9 + this._rng() * 0.5), (this._rng() * 2 - 1) * h2 * 1.2, -dd); q.v.set(-0.6, -0.2, 0);
      }
      const d2 = this._dummy; d2.position.copy(q.p); d2.rotation.set(this.tw * q.rs + q.ph, this.tw * q.rs * 0.7, this.tw * q.rs * 0.5); d2.scale.setScalar(q.size); d2.updateMatrix(); this.petals.setMatrixAt(i, d2.matrix);
    });
    this.petals.instanceMatrix.needsUpdate = true;

    // ---- camera shake, backdrop parallax, screen effects ----
    this._shake *= Math.exp(-dt * 5);
    const sk = 0.012 * smooth(k(11.6, HIT)) + 0.05 * this._shake;
    this.camera.position.set((Math.sin(t * 61) + Math.sin(t * 37)) * 0.5 * sk, (Math.cos(t * 53) + Math.sin(t * 29)) * 0.5 * sk, 0);
    v3.copy(pos).project(this.camera); this.setBackdrop(bg, THREE.MathUtils.clamp(v3.x, -1, 1), THREE.MathUtils.clamp(v3.y, -1, 1));
    const { flashEl, speedEl } = this.o;
    if (flashEl) flashEl.style.opacity = (smooth(k(HIT - 0.12, HIT + 0.04)) * (1 - smooth(k(HIT + 0.04, HIT + 1.0)))).toFixed(3);
    if (speedEl) { speedEl.style.opacity = (0.85 * smooth(k(CHARGE0 + 0.1, HIT - 0.3)) * (1 - smooth(k(HIT - 0.12, HIT)))).toFixed(3); speedEl.style.transform = `rotate(${(t * 12).toFixed(1)}deg) scale(${(1 + 0.6 * charge).toFixed(2)})`; }
  }
}
