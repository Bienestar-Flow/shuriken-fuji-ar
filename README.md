# Shuriken AR - Mt. Fuji and cherry blossoms (Three.js + Vite)

Show a **red origami** on the printed sheet and a red-and-black origami shuriken appears, flies through the whole screen in front of
Mt. Fuji and cherry blossoms, and finally rushes at the viewer. It works like `crane-flock-ar` (same marker sheet, same red-origami check).

    npm install
    npm run dev        # open https://<PC-IP>:5173 on the phone (accept the self-signed certificate warning)
    npm run build
    npm test           # marker detection test on synthetic images

## How to use
1. Print `public/marker/crane-sheet-A4.pdf` at 100% (A4, "actual size", matte paper).
2. Point the phone camera at the sheet (all four black squares visible; one may be covered).
3. Put a red origami in the blank square. After about 0.5 s the animation starts; take the origami away to be ready for the next play.

## The 15-second flow
| Time | What happens |
|---|---|
| 0 - 1.8 s | The backdrop (twilight sky, Fuji, blossoms) fades in over the camera; the shuriken appears above the red origami |
| 1.8 - 10.2 s | It flies through the whole screen, spinning and tumbling in depth (near and far passes, blossom petals swirl around it) |
| 10.2 - 11.1 s | It retreats into the distance and charges (red glow, rings) |
| 11.1 - 12.6 s | It rushes at the viewer, speed lines, camera shake |
| 12.6 - 15 s | Flash, the backdrop fades away and the camera view returns |

## Preview without camera (for tuning)
`?preview` plays at once (no camera, sheet or red origami needed); `&t=11` starts at 11 s; Space = pause, R = restart, Left/Right = +-1 s; `&debug` shows time and fps.
`?debug` (normal mode) shows the detection numbers; `?red=0.05` changes the red-area threshold (default 0.07).

## Where to change things
| What | Where |
|---|---|
| Time until it starts after the red origami is shown | `HOLD` in `src/main.js` |
| Flight route (screen x, y and distance of each point) | `WAYPOINTS` in `src/ShurikenFlight.js` |
| Timing of the phases, shuriken size | `LAUNCH`, `FLY_END`, `CHARGE0`, `HIT`, `S0` in `src/ShurikenFlight.js` |
| Spin speed / tumbling | `const w = ...` and `this._e.set(...)` in `_frame` |
| Shuriken shape and colours | `src/shuriken.js` (`h` = blade width, colours `0xc8161c` red / `0x15151a` black) |
| Mt. Fuji, sky, blossoms | `src/backdrop.js` (`paintSky`, `paintSakura`) |
| Backdrop strength / softness | `setBackdrop()` and `#sakura { filter: blur(3px) }` in `src/style.css` |

## Looking at the pictures without a browser
`node tools/preview-backdrop.mjs` and `node tools/preview-shuriken.mjs` write PNGs to `tools/out/`.

## Own sheet design
`npm run template` writes the markers-only template (see `crane-flock-ar`); the sheet in `public/marker/` can be replaced with any design that keeps the markers.

## Publishing on GitHub Pages
Create a public repository named `shuriken-fuji-ar`, push the folder to `main`, then Settings > Pages > Source: **GitHub Actions**
(`.github/workflows/deploy.yml` builds with `BASE_PATH=/<repository-name>/`).

## Third-party
three.js (MIT), js-aruco2 (MIT, license in `src/ar/vendor/`).
