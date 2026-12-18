import './style.css';
import { ShurikenFlight } from './ShurikenFlight.js';
import { startCamera } from './ar/camera.js';
import { createDetector, detectSheet, sheetPose, measureRed } from './ar/marker.js';

/* Same flow as crane-flock-ar: find the sheet -> wait for a red origami in the blank square (held for 0.5 s) -> play -> wait until it is taken away.
   URL options: ?debug (show numbers)  ?red=0.05 (red-area threshold, default 0.07)
                ?preview (no camera: play at once; add &t=11 to start at 11 s; keys: Space pause, R restart, Left/Right +-1 s) */
const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const ON = Number(q.get('red')) || 0.07, OFF = 0.03, HOLD = 500, DEBUG = q.has('debug'), PREVIEW = q.has('preview');
const video = $('cam'), det = $('det'), dctx = det.getContext('2d', { willReadFrequently: true });
const hint = $('hint'), dbg = $('debug'), replayBtn = $('replay'), pauseBtn = $('pause');
const MSG = { searching: '台紙の四隅の黒い四角をカメラに映してください', waiting: '台紙の中央に、赤い折り紙を置いてください', checking: '赤い折り紙を確認しています…' };

let state = 'searching', seenAt = 0, redSince = 0, clearSince = 0, hasCamera = false, ms = 0;
const setHint = (m) => { hint.textContent = m; };

const anim = new ShurikenFlight($('stage'), {
  skyEl: $('sky'), sakuraEl: $('sakura'), flashEl: $('flash'), speedEl: $('speed'),
  onEnd: () => { state = 'done'; clearSince = 0; pauseBtn.disabled = true; replayBtn.classList.add('ready'); },
});

function play() {
  state = 'playing'; setHint(''); anim.begin();
  pauseBtn.disabled = false; pauseBtn.textContent = 'Pause'; replayBtn.classList.remove('ready');
}
function reset(to) { anim.abort(); state = to; redSince = clearSince = 0; setHint(MSG[to] || ''); pauseBtn.disabled = true; replayBtn.classList.remove('ready'); }

replayBtn.addEventListener('click', play);
pauseBtn.addEventListener('click', () => { pauseBtn.textContent = anim.toggle() ? 'Resume' : 'Pause'; });

// camera pixels (the video is shown with object-fit: cover) -> screen position and size of the blank square
function toScreen(p, dw, dh) {
  const W = innerWidth, H = innerHeight, s = Math.max(W / dw, H / dh), x = p.cx * s + (W - dw * s) / 2, y = p.cy * s + (H - dh * s) / 2;
  return { nx: (x / W) * 2 - 1, ny: -((y / H) * 2 - 1), size: (p.widthPx * s) / W };
}

const detector = createDetector();
function tick(now) {
  if (video.readyState < 2 || !video.videoWidth) return;
  const dw = 640, dh = Math.round((640 * video.videoHeight) / video.videoWidth);
  if (det.width !== dw || det.height !== dh) { det.width = dw; det.height = dh; }
  dctx.drawImage(video, 0, 0, dw, dh);
  const img = dctx.getImageData(0, 0, dw, dh), t0 = performance.now();
  const res = detectSheet(detector, img);
  let red = 0;
  if (res) { seenAt = now; red = measureRed(res.H, img).red; anim.setAnchor(toScreen(sheetPose(res.H), dw, dh)); }
  ms = performance.now() - t0;
  const lost = now - seenAt > 800;

  if (state === 'searching') { if (res) { state = 'waiting'; setHint(MSG.waiting); } }
  else if (state === 'waiting') {
    if (lost) reset('searching');
    else if (res && red > ON) { redSince ||= now; setHint(MSG.checking); if (now - redSince >= HOLD) play(); }
    else { redSince = 0; setHint(MSG.waiting); }
  } else if (state === 'playing') {
    if (lost && now - seenAt > 2500 && anim.t < 1.8) reset('searching');   // sheet lost before the launch
  } else if (state === 'done') {
    if (lost || (res && red < OFF)) { clearSince ||= now; if (now - clearSince > 1000) reset(lost ? 'searching' : 'waiting'); }
    else clearSince = 0;
  }
  if (DEBUG) dbg.textContent = `state ${state}\nsheet ${res ? res.markers + ' markers, err ' + res.err.toFixed(1) : '-'}\nred ${red.toFixed(3)} (on ${ON})\ndetect ${ms.toFixed(0)} ms`;
}

function preview() {                                       // tuning mode: no camera, sheet or red origami needed
  document.body.classList.add('preview');
  setHint('プレビュー: Space=一時停止 / R=最初から / ←→=1秒移動 / URLに &t=11 で11秒地点から');
  anim.setAnchor({ nx: 0, ny: -0.25, size: 0.4 });
  if (DEBUG) {
    let frames = 0, since = performance.now();
    const loop = (now) => {
      requestAnimationFrame(loop); frames++;
      if (now - since < 500) return;
      const fps = (frames * 1000) / (now - since); frames = 0; since = now;
      dbg.textContent = `time ${anim.t.toFixed(1)} / 15 s${anim.paused ? '  (paused)' : ''}\nfps ${fps.toFixed(0)}`;
    };
    requestAnimationFrame(loop);
  }
  const t0 = Number(q.get('t')) || 0;
  if (t0 > 0) { anim.seek(t0); pauseBtn.disabled = false; } else play();
  addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); pauseBtn.click(); }
    else if (e.key === 'r' || e.key === 'R') play();
    else if (e.key === 'ArrowRight') anim.seek(anim.t + 1);
    else if (e.key === 'ArrowLeft') anim.seek(anim.t - 1);
  });
}

(async () => {
  if (PREVIEW) return preview();
  try { await startCamera(video); hasCamera = true; setHint(MSG.searching); }
  catch { setHint('カメラを使えません(HTTPSとカメラの許可を確認)。?preview で演出だけ確認できます'); }
  if (hasCamera) { let last = 0; const loop = (now) => { requestAnimationFrame(loop); if (now - last > 90) { last = now; tick(now); } }; requestAnimationFrame(loop); }
})();
window.anim = anim;
