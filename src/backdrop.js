/* Procedurally painted backdrop: twilight sky + Mt. Fuji + distant cherry trees (paintSky) and foreground blossom branches (paintSakura).
   Pure canvas-2D drawing (no DOM), so the same code can be previewed in Node. Both layers are drawn small and soft on purpose:
   they should melt into the background so the shuriken stays the star. */
function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ridge = (ph, f1, f2) => (x) => 0.55 * Math.sin(x * f1 + ph) + 0.3 * Math.sin(x * f2 + ph * 2.3) + 0.15 * Math.sin(x * f2 * 2.7 + ph * 0.7);

export function paintSky(ctx, w, h) {
  const r = rng(5), cx = w * 0.5, hy = h * 0.68, k = Math.min(w, h * 0.62) / 540;
  let g = ctx.createLinearGradient(0, 0, 0, hy);
  [[0, '#121846'], [0.34, '#363479'], [0.6, '#a85c92'], [0.82, '#ee9a8a'], [1, '#f8c9a0']].forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { const y = r() * hy * 0.55; ctx.fillStyle = `rgba(255,240,255,${0.12 + 0.35 * r() * (1 - y / (hy * 0.6))})`; ctx.beginPath(); ctx.arc(r() * w, y, 0.5 + r() * 1.1, 0, 7); ctx.fill(); }
  g = ctx.createRadialGradient(cx * 1.04, hy * 0.9, 0, cx * 1.04, hy * 0.9, h * 0.62);
  g.addColorStop(0, 'rgba(255,226,186,0.85)'); g.addColorStop(0.35, 'rgba(255,170,150,0.35)'); g.addColorStop(1, 'rgba(255,150,170,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

  // far ridges, hazier the further away
  [[0.07, '#6a5a9c', 0.55, 1], [0.045, '#53498c', 0.7, 2]].forEach(([amp, col, alpha, k]) => {
    const f = ridge(k * 1.7, 0.012 / (w / 1000), 0.031 / (w / 1000)); ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 6) ctx.lineTo(x, hy - h * (0.045 + k * 0.012) - amp * h * (0.5 + f(x)));
    ctx.lineTo(w, h); ctx.fill(); ctx.globalAlpha = 1;
  });

  // Mt. Fuji
  const peakH = Math.min(h * 0.38, w * 0.78), bh = peakH * 1.75, py = hy - peakH, th = bh * 0.05, fx = cx;
  const outline = () => {
    ctx.beginPath(); ctx.moveTo(fx - bh, hy + 4);
    ctx.quadraticCurveTo(fx - bh * 0.46, hy - peakH * 0.2, fx - th, py);
    ctx.quadraticCurveTo(fx - th * 0.2, py + peakH * 0.02, fx + th * 0.3, py + peakH * 0.012); ctx.lineTo(fx + th, py);
    ctx.quadraticCurveTo(fx + bh * 0.46, hy - peakH * 0.2, fx + bh, hy + 4); ctx.closePath();
  };
  outline(); g = ctx.createLinearGradient(0, py, 0, hy);
  [[0, '#8f79b8'], [0.35, '#5d4f9a'], [0.75, '#403a82'], [1, '#34306f']].forEach(([o, c]) => g.addColorStop(o, c)); ctx.fillStyle = g; ctx.fill();
  ctx.save(); outline(); ctx.clip();
  g = ctx.createLinearGradient(fx - bh * 0.7, 0, fx + bh * 0.7, 0); g.addColorStop(0, 'rgba(15,15,60,0.38)'); g.addColorStop(0.5, 'rgba(15,15,60,0.05)'); g.addColorStop(1, 'rgba(255,190,160,0.30)');
  ctx.fillStyle = g; ctx.fillRect(0, py, w, hy - py + 6);
  const sy = py + peakH * 0.26; ctx.beginPath(); ctx.moveTo(fx - bh, py - 2); ctx.lineTo(fx + bh, py - 2); ctx.lineTo(fx + bh, sy);   // snow cap with streaks running down the slopes
  for (let x = fx + bh * 0.55; x >= fx - bh * 0.55; x -= bh * 0.035) ctx.lineTo(x, sy + (Math.abs(x - fx) / (bh * 0.55)) * peakH * 0.06 + (r() - 0.35) * peakH * (0.05 + 0.1 * r() * r()));
  ctx.lineTo(fx - bh, sy); ctx.closePath();
  g = ctx.createLinearGradient(fx - bh * 0.3, 0, fx + bh * 0.3, 0); g.addColorStop(0, 'rgba(196,182,228,0.93)'); g.addColorStop(0.6, 'rgba(244,214,228,0.94)'); g.addColorStop(1, 'rgba(250,200,200,0.94)');
  ctx.fillStyle = g; ctx.fill(); ctx.restore();
  for (let i = 0; i < 3; i++) {                                    // soft drifting mist across the slope and at the foot
    const y = hy - peakH * (0.05 + i * 0.2), m = ctx.createRadialGradient(fx + (i - 1) * bh * 0.25, y, 0, fx + (i - 1) * bh * 0.25, y, bh * (0.9 - i * 0.18));
    m.addColorStop(0, `rgba(255,214,214,${0.3 - i * 0.08})`); m.addColorStop(1, 'rgba(255,214,214,0)');
    ctx.save(); ctx.translate(0, y); ctx.scale(1, 0.22); ctx.translate(0, -y); ctx.fillStyle = m; ctx.fillRect(0, 0, w, h * 2); ctx.restore();
  }
  // cherry trees along the foot of the mountain
  for (let i = 0; i < 80; i++) {
    const x = r() * w, rad = (14 + r() * 40) * k, y = hy - rad * (0.15 + r() * 0.5);
    g = ctx.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, `rgba(238,${146 + r() * 30 | 0},${180 + r() * 20 | 0},0.5)`); g.addColorStop(1, 'rgba(240,150,190,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
  }
  g = ctx.createLinearGradient(0, hy, 0, h); g.addColorStop(0, '#4a3a78'); g.addColorStop(0.18, '#2b2459'); g.addColorStop(1, '#14113a'); ctx.fillStyle = g; ctx.fillRect(0, hy, w, h - hy);
  g = ctx.createLinearGradient(0, hy - 6, 0, hy + h * 0.08); g.addColorStop(0, 'rgba(255,190,170,0.55)'); g.addColorStop(1, 'rgba(255,190,170,0)'); ctx.fillStyle = g; ctx.fillRect(0, hy - 6, w, h * 0.08 + 6);
}

function blossom(ctx, x, y, s, r) {
  const rot = r() * 6.28, a = 0.82 + r() * 0.16;
  for (let i = 0; i < 5; i++) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot + (i * 6.2832) / 5); ctx.translate(0, -s * 0.52);
    const g = ctx.createRadialGradient(0, s * 0.3, 0, 0, 0, s * 0.62); g.addColorStop(0, `rgba(240,120,160,${a})`); g.addColorStop(0.5, `rgba(255,190,212,${a})`); g.addColorStop(1, `rgba(255,232,240,${a})`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.36, s * 0.52, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  ctx.fillStyle = 'rgba(190,60,100,0.8)'; ctx.beginPath(); ctx.arc(x, y, s * 0.09, 0, 7); ctx.fill();
}

function branch(ctx, pts, w0, r, blossomSize, density) {
  ctx.lineCap = 'round'; ctx.strokeStyle = '#2a1a2c';
  for (let i = 0; i < pts.length - 1; i++) { ctx.lineWidth = w0 * (1 - i / pts.length) + 2; ctx.beginPath(); ctx.moveTo(...pts[i]); ctx.lineTo(...pts[i + 1]); ctx.stroke(); }
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i], n = Math.round(density * (0.6 + 0.8 * r()));
    for (let k = 0; k < n; k++) blossom(ctx, x + (r() - 0.5) * blossomSize * 3.2, y + (r() - 0.35) * blossomSize * 3.2, blossomSize * (0.6 + 0.7 * r()), r);
    if (r() < 0.75) {                                              // a short side twig
      const a = (r() - 0.5) * 2.4, l = blossomSize * (2 + 3 * r()); ctx.lineWidth = Math.max(2, w0 * 0.12); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.abs(Math.sin(a)) * l); ctx.stroke();
      blossom(ctx, x + Math.cos(a) * l, y + Math.abs(Math.sin(a)) * l, blossomSize * 0.9, r);
    }
  }
}

export function paintSakura(ctx, w, h) {
  const r = rng(9), k = Math.min(w, h * 0.62) / 540;               // everything scales with the smaller screen side
  ctx.clearRect(0, 0, w, h);
  const curve = (x0, y0, x1, y1, bend, n) => Array.from({ length: n }, (_, i) => { const s = i / (n - 1); return [x0 + (x1 - x0) * s + Math.sin(s * 3.1) * bend * 0.3 * k, y0 + (y1 - y0) * s + Math.sin(s * Math.PI) * bend * k]; });
  branch(ctx, curve(-20 * k, h * 0.02, w * 0.46, h * 0.12, 55, 9), 26 * k, r, 38 * k, 4);                 // left branch
  branch(ctx, curve(w * 1.04, h * 0.0, w * 0.62, h * 0.2, -50, 8), 22 * k, r, 34 * k, 4);                 // right branch
  branch(ctx, curve(w * 1.05, h * 0.88, w * 0.74, h * 0.8, -30, 5), 14 * k, r, 26 * k, 3);                // small one at the lower right
  for (let i = 0; i < 26; i++) {                                    // soft out-of-focus blossoms and petals
    const x = r() * w, y = r() * h * 0.8, s = (14 + r() * 46) * k, g = ctx.createRadialGradient(x, y, 0, x, y, s);
    g.addColorStop(0, `rgba(255,214,228,${0.18 + 0.3 * r()})`); g.addColorStop(1, 'rgba(255,190,214,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill();
  }
}
