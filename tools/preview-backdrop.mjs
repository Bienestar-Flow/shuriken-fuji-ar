/* Renders the backdrop to PNG files so you can look at it without a browser.   node tools/preview-backdrop.mjs  ->  tools/out/backdrop-*.png */
import fs from 'node:fs';
import sharp from 'sharp';
import { createCanvas } from '@napi-rs/canvas';
import { paintSky, paintSakura } from '../src/backdrop.js';

fs.mkdirSync('tools/out', { recursive: true });
for (const [name, W, H] of [['portrait', 540, 960], ['landscape', 960, 540]]) {
  const sw = Math.round(W * 0.6), sh = Math.round(H * 0.6), kw = Math.round(W * 0.5), kh = Math.round(H * 0.5);   // same low resolutions as the app
  const sky = createCanvas(sw, sh); paintSky(sky.getContext('2d'), sw, sh);
  const sak = createCanvas(kw, kh); paintSakura(sak.getContext('2d'), kw, kh);
  const skyBuf = await sharp(sky.toBuffer('image/png')).resize(W, H, { kernel: 'cubic' }).png().toBuffer();
  const sakBuf = await sharp(sak.toBuffer('image/png')).resize(W, H, { kernel: 'cubic' }).blur(2.2).png().toBuffer();   // CSS blur(3px) in the app
  await sharp(skyBuf).composite([{ input: sakBuf }]).png().toFile(`tools/out/backdrop-${name}.png`);
}
console.log('done');
