import * as THREE from 'three';

/* An origami "windmill" shuriken, radius 1 (tip to tip = 2): four pinwheel blades around a raised square centre, made from triangles.
   Every blade is folded along a crease (centre -> tip): the leading half is red on the front and black on the back, the trailing half the other way round.
   The surface is thin and tapers to nothing at the tips. It lies in the XY plane and faces +Z. */
export function shurikenGeometry(R = 1, h = 0.26, ridge = 0.055, centre = 0.08) {
  const black = [], red = [], uv = (p) => [p[0] * 0.5 + 0.5, p[1] * 0.5 + 0.5];
  const rot = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]];
  for (const s of [1, -1]) {                                       // front (+1) and back (-1), colours swapped on the back
    const front = s === 1, lead = front ? red : black, trail = front ? black : red, mid = front ? black : red;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2, B1 = rot([h, -h, 0], a), B2 = rot([h, h, 0], a), T = rot([R, h, 0], a), M = rot([h, 0, ridge * s], a);
      lead.push(B2, T, M);                                         // leading half of the blade (along the straight edge)
      trail.push(M, T, B1);                                        // trailing half
      const Z = [0, 0, centre * s], B1n = B1;                      // centre square: fan from the middle to the raised side midpoints
      mid.push(Z, B2, M, Z, M, B1n);
    }
  }
  const pos = [...black.flat(), ...red.flat()], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([...black, ...red].flatMap(uv), 2));
  g.computeVertexNormals(); g.addGroup(0, black.length, 0); g.addGroup(black.length, red.length, 1);
  return g;
}

function paperTexture() {                                          // fine fibres, used as a bump map for a paper feel
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
  let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 900; i++) { const v = 90 + r() * 80 | 0; g.strokeStyle = `rgba(${v},${v},${v},0.5)`; g.lineWidth = 0.6; g.beginPath(); const x = r() * 128, y = r() * 128, a = r() * 6.28, l = 3 + r() * 9; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); return t;
}

export function createShuriken(envMap) {
  const bump = paperTexture();
  const paper = (color, emissive) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, flatShading: true, side: THREE.DoubleSide, bumpMap: bump, bumpScale: 0.5, envMap, envMapIntensity: 0.55, emissive, emissiveIntensity: 0 });
  const black = paper(0x15151a, 0x200808), red = paper(0xc8161c, 0x401010);
  const g = new THREE.Group(); g.add(new THREE.Mesh(shurikenGeometry(), [black, red]));
  g.userData.materials = { black, red };
  return g;
}
