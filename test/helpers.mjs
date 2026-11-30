// Drawn bodies for the tests. No photograph of a person is used anywhere in this project's tests.
import { Scan } from '../src/scan.js';

export const W = 540, H = 720;

// Paints the engine's own figure for a set of measurements into RGBA pixels, standing in the guide position.
// opts: bg and fg colours, top and scale to move or resize the body, noise (0..1) for a grainy wall.
export function drawFigure(view, V, opts = {}) {
  const { bg = [226, 224, 218], fg = [38, 40, 48], top = Scan.G_TOP, scale = Scan.G_H, noise = 0, seed = 7 } = opts;
  const fig = Scan.figure(view === 'front' || view === 'back' ? 'front' : 'side', V);
  const px = new Uint8ClampedArray(W * H * 4), y0 = H * top, bodyH = H * scale, cx = W / 2;
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 - 0.5) * 2;
  for (let y = 0; y < H; y++) {
    const runs = fig.runs((y - y0) / bodyH);
    for (let x = 0; x < W; x++) {
      let on = false;
      for (const r of runs) if (x >= Math.round(cx + r[0] * bodyH) && x <= Math.round(cx + r[1] * bodyH)) { on = true; break; }
      const c = on ? fg : bg, j = (y * W + x) * 4, n = noise ? rnd() * noise * 40 : 0;
      px[j] = c[0] + n; px[j + 1] = c[1] + n; px[j + 2] = c[2] + n; px[j + 3] = 255;
    }
  }
  return px;
}

// Front and side readings of a drawn body, then its measurements.
export function scanDrawn(V, opts) {
  const front = Scan.readPixels(drawFigure('front', V, opts), W, H, 'front');
  const side = Scan.readPixels(drawFigure('side', V, opts), W, H, 'side');
  return { front, side, result: front.ok && side.ok ? Scan.measure({ front, side }, V.height) : null };
}

// A spread of bodies inside the ranges the engine accepts.
export const BODIES = [
  { name: 'reference', height: 168, bust: 92, underbust: 80, waist: 74, hips: 101, shoulder: 38, backLength: 41, inseam: 79, arm: 60 },
  { name: 'petite', height: 154, bust: 82, underbust: 71, waist: 64, hips: 90, shoulder: 35, backLength: 37, inseam: 70, arm: 54 },
  { name: 'tall', height: 186, bust: 102, underbust: 90, waist: 86, hips: 104, shoulder: 45, backLength: 46, inseam: 88, arm: 66 },
  { name: 'fuller', height: 165, bust: 112, underbust: 98, waist: 98, hips: 120, shoulder: 40, backLength: 41, inseam: 76, arm: 59 },
  { name: 'straight', height: 176, bust: 96, underbust: 88, waist: 84, hips: 96, shoulder: 44, backLength: 44, inseam: 82, arm: 63 },
  { name: 'curved', height: 162, bust: 98, underbust: 80, waist: 68, hips: 108, shoulder: 37, backLength: 39, inseam: 75, arm: 57 },
  { name: 'slim', height: 172, bust: 80, underbust: 72, waist: 62, hips: 88, shoulder: 37, backLength: 42, inseam: 82, arm: 62 },
  { name: 'broad', height: 180, bust: 116, underbust: 104, waist: 102, hips: 110, shoulder: 48, backLength: 45, inseam: 82, arm: 65 },
];
