/* Rough software render of the shuriken geometry (flat shading, painter's algorithm) to check its shape and colours.   node tools/preview-shuriken.mjs */
import fs from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { shurikenGeometry } from '../src/shuriken.js';

const g = shurikenGeometry(), pos = g.attributes.position.array, groups = g.groups, S = 300, cv = createCanvas(S * 3, S * 1.2), c = cv.getContext('2d');
c.fillStyle = '#4a4580'; c.fillRect(0, 0, cv.width, cv.height);
const rot = (p, ax, ay) => { let [x, y, z] = p; let c1 = Math.cos(ax), s1 = Math.sin(ax); [y, z] = [y * c1 - z * s1, y * s1 + z * c1]; c1 = Math.cos(ay); s1 = Math.sin(ay); [x, z] = [x * c1 + z * s1, -x * s1 + z * c1]; return [x, y, z]; };
[[0.0, 0.0], [-0.9, 0.5], [-1.25, -0.8]].forEach(([ax, ay], v) => {
  const tris = [];
  for (let i = 0; i < pos.length; i += 9) {
    const p = [0, 1, 2].map((k) => rot([pos[i + k * 3], pos[i + k * 3 + 1], pos[i + k * 3 + 2]], ax, ay));
    const e1 = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], e2 = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1; n = n.map((x) => Math.abs(x / l));
    const mat = groups.find((q) => i / 3 >= q.start && i / 3 < q.start + q.count).materialIndex;
    tris.push({ p, z: (p[0][2] + p[1][2] + p[2][2]) / 3, light: 0.35 + 0.65 * Math.max(n[2] * 0.7 + n[0] * 0.25 + n[1] * 0.35, 0), mat });
  }
  tris.sort((a, b) => a.z - b.z);
  for (const t of tris) {
    const base = t.mat === 1 ? [190, 14, 14] : [22, 22, 28], k = Math.min(1.3, t.light + (t.mat === 1 ? 0.15 : 0.35));
    c.fillStyle = `rgb(${base.map((x) => Math.min(255, x * k) | 0).join(',')})`; c.strokeStyle = c.fillStyle; c.lineWidth = 0.6;
    c.beginPath(); t.p.forEach((q, i) => (i ? c.lineTo : c.moveTo).call(c, S * (v + 0.5) + q[0] * S * 0.42, S * 0.6 - q[1] * S * 0.42)); c.closePath(); c.fill(); c.stroke();
  }
});
fs.mkdirSync('tools/out', { recursive: true }); fs.writeFileSync('tools/out/shuriken.png', cv.toBuffer('image/png')); console.log('ok');
