(function () {
'use strict';
/*!
 * form-studio-scan: body measurements from a front and a side picture, worked out on the device.
 * Nothing is uploaded. No picture is kept unless the caller asks for a preview.
 * Part of FORM / STUDIO. MIT licence, see LICENSE.
 */

/* ---------- measurement definitions and a small curve helper ---------- */
// Catmull-Rom through [x, y] knots, evaluated at x.
function curveThrough(pts) {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  return (x) => {
    x = clamp(x, pts[0][0], pts[pts.length - 1][0]);
    let i = 0;
    while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
    const p1 = pts[i], p2 = pts[i + 1], p0 = pts[i - 1] || p1, p3 = pts[i + 2] || p2;
    const t = (x - p1[0]) / ((p2[0] - p1[0]) || 1);
    const a = p0[1], b = p1[1], c = p2[1], d = p3[1];
    return .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  };
}
const MEAS = [
  { k: 'height', label: 'Height', how: 'Stand against a wall without shoes. Measure from the floor to the top of your head.', min: 130, max: 215 },
  { k: 'bust', label: 'Bust / chest', how: 'Around the fullest part of the chest, with the tape level across the back.', min: 60, max: 170 },
  { k: 'underbust', label: 'Underbust', how: 'Directly under the bust, tape snug and level.', min: 55, max: 160 },
  { k: 'waist', label: 'Waist', how: 'Around the narrowest part of the torso, usually just above the navel. Breathe out normally.', min: 48, max: 170 },
  { k: 'hips', label: 'Hips', how: 'Around the fullest part of the hips and seat, feet together.', min: 65, max: 180 },
  { k: 'shoulder', label: 'Shoulder width', how: 'Across the back, from one shoulder point to the other.', min: 28, max: 62 },
  { k: 'backLength', label: 'Back length', how: 'From the bone at the base of the neck down to the waistline.', min: 28, max: 58 },
  { k: 'arm', label: 'Arm length', how: 'From the shoulder point to the wrist bone, with the arm slightly bent.', min: 42, max: 85 },
  { k: 'inseam', label: 'Inseam', how: 'From the crotch to the floor along the inside of the leg.', min: 52, max: 105 },
];
const MEAS_BY = Object.fromEntries(MEAS.map((m) => [m.k, m]));

/* ---------- the scan engine ---------- */
const Scan = (() => {
  const WORK_H = 720, LIVE_H = 240, G_TOP = .07, G_H = .86;
  const curve = curveThrough;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  // Ramanujan's approximation for the perimeter of an ellipse with half-axes a and b.
  const ell = (a, b) => Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
  const med = (arr) => { if (!arr.length) return 0; const s = Array.from(arr).sort((x, y) => x - y); return s[s.length >> 1]; };
  const frontal = (view) => view === 'front' || view === 'back';

  /* ---------- a drawn figure in a given pose: the outline to match ---------- */
  function figure(view, V) {
    const v = Object.assign({ height: 168, bust: 92, underbust: 80, waist: 74, hips: 101, shoulder: 38, backLength: 41, inseam: 79, arm: 60, armAngle: .5 }, V || {});
    const Hh = v.height, RHO = { bust: .8, under: .76, waist: .78, hip: .8 };
    const half = (c, rho) => c / Hh / ell(1, rho);
    const aB = half(v.bust, RHO.bust), aU = half(v.underbust, RHO.under), aW = half(v.waist, RHO.waist), aH = half(v.hips, RHO.hip);
    const sh = v.shoulder / 2 / Hh, crotch = 1 - v.inseam / Hh, neck = .135;
    const waistY = Math.min(crotch - .1, neck + .012 + v.backLength / Hh), bustY = neck + (waistY - neck) * .55, underY = bustY + .04, hipY = crotch - .035;
    const a = curve([[.1, .03], [.14, .033], [.165, sh], [.215, Math.max(sh * .9, aB * 1.03)], [bustY, aB], [underY, aU], [waistY, aW], [hipY, aH], [crotch, aH * .97]]);
    const b = curve([[.1, .03], [.14, .034], [.165, .052], [bustY, aB * RHO.bust], [underY, aU * RHO.under], [waistY, aW * RHO.waist], [hipY, aH * RHO.hip], [crotch, aH * RHO.hip * .9]]);
    const lean = curve([[.1, .004], [.165, -.004], [bustY, .012], [waistY, .004], [hipY, -.012], [crotch, -.008]]);
    const legF = curve([[0, aH * .5], [.42, .034], [.6, .037], [.93, .022], [1, .022]]);
    const legS = curve([[0, aH * RHO.hip * .82], [.42, .036], [.6, .04], [.93, .024], [1, .024]]);
    const legLean = curve([[0, -.008], [.42, .004], [.6, -.008], [1, -.004]]);
    const tan = Math.tan(v.armAngle), cos = Math.cos(v.armAngle), armTop = .168, armEnd = armTop + (v.arm / Hh + .1) * cos;
    const merge = (list) => { list.sort((p, q) => p[0] - q[0]); const out = []; for (const r of list) { const last = out[out.length - 1]; if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else out.push([r[0], r[1]]); } return out; };
    const runs = (t) => {
      const out = [];
      if (t < 0 || t > 1) return out;
      if (t < .125) { const k = 1 - Math.pow((t - .0625) / .0625, 2); if (k > 0) { const r = (view === 'front' ? .046 : .056) * Math.sqrt(k), c = view === 'front' ? 0 : .008; out.push([c - r, c + r]); } }
      if (view === 'front') {
        if (t >= .1 && t <= crotch) out.push([-a(t), a(t)]);
        if (t >= armTop && t <= armEnd) { const u = (t - armTop) / (armEnd - armTop), r = (.03 - .009 * u) / cos, c = sh - .012 + (t - armTop) * tan; out.push([c - r, c + r], [-c - r, -c + r]); }
        if (t > crotch) { const u = (t - crotch) / (1 - crotch), c = aH * .52 + (.085 - aH * .52) * u, r = legF(u); if (t < .958) out.push([c - r, c + r], [-c - r, -c + r]); else out.push([c - .03, c + .034], [-c - .034, -c + .03]); }
      } else {
        if (t >= .1 && t <= crotch) out.push([lean(t) - b(t), lean(t) + b(t)]);
        if (t > crotch) { const u = (t - crotch) / (1 - crotch); if (t < .962) out.push([legLean(u) - legS(u), legLean(u) + legS(u)]); else out.push([-.04, .115]); }
      }
      return merge(out);
    };
    return { runs, a, b, levels: { neck, bustY, underY, waistY, hipY, crotch }, height: Hh };
  }
  const guides = new Map();
  function guideMask(view, W, H, flip) {
    const key = [view, W, H, flip ? 1 : 0].join('|');
    if (guides.has(key)) return guides.get(key);
    const fig = figure(frontal(view) ? 'front' : 'side'), top = H * G_TOP, bodyH = H * G_H, cx = W / 2, mask = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (const r of fig.runs((y - top) / bodyH)) {
      let x0 = Math.round(cx + r[0] * bodyH), x1 = Math.round(cx + r[1] * bodyH);
      if (flip) { const t0 = Math.round(2 * cx) - x1; x1 = Math.round(2 * cx) - x0; x0 = t0; }
      for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) mask[y * W + x] = 1;
    }
    if (guides.size > 12) guides.clear();
    guides.set(key, mask); return mask;
  }
  // Paints the pose outline. ok: green ("hold that pose"). clear: transparent background, for laying over live video.
  function paintGuide(cv, view, o) {
    o = o || {};
    const W = o.W || 300, H = o.H || 400, ctx = cv.getContext('2d');
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    const mask = guideMask(view, W, H, !!o.flip), img = ctx.createImageData(W, H), d = img.data, k = Math.max(2, Math.round(H / 170));
    const edge = o.ok ? [70, 214, 124] : o.clear ? [244, 241, 232] : [220, 242, 79];
    const fill = o.clear ? [edge[0], edge[1], edge[2], o.ok ? 70 : 34] : o.ok ? [26, 62, 40, 255] : [50, 54, 34, 255], bg = o.clear ? [0, 0, 0, 0] : [20, 20, 22, 255];
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const j = i * 4;
      let c = bg;
      if (mask[i]) c = (x < k || x >= W - k || !mask[i - k] || !mask[i + k] || !mask[i - k * W] || !mask[i + k * W]) ? [edge[0], edge[1], edge[2], 255] : fill;
      d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = c[3];
    }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = o.ok ? 'rgba(70,214,124,.9)' : 'rgba(244,241,232,.6)'; ctx.setLineDash([H / 60, H / 60]); ctx.lineWidth = Math.max(1, H / 400);
    for (const y of [H * G_TOP - H * .018, H * (G_TOP + G_H) + H * .018]) { ctx.beginPath(); ctx.moveTo(W * .12, y); ctx.lineTo(W * .88, y); ctx.stroke(); }
    ctx.setLineDash([]);
  }

  /* ---------- photo or video frame -> working canvas ---------- */
  function fromSource(src, w, h, targetH, reuse) {
    const H = targetH, W = Math.max(16, Math.round(w * H / h));
    const cv = reuse || document.createElement('canvas');
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(src, 0, 0, W, H);
    return { cv, ctx, W, H };
  }
  async function toCanvas(file) {
    if (!file || !/^image\//.test(file.type || '')) throw { userMessage: 'Choose a photo, such as a JPEG or PNG.' };
    let src = null, w = 0, h = 0, url = null;
    try {
      url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
      src = img; w = img.naturalWidth; h = img.naturalHeight;
    } catch (e) {
      try { src = await createImageBitmap(file); w = src.width; h = src.height; } catch (e2) { src = null; }
    }
    if (!src || !w || !h) { if (url) URL.revokeObjectURL(url); throw { userMessage: 'That photo could not be opened. Try a JPEG.' }; }
    const c = fromSource(src, w, h, WORK_H);
    if (url) URL.revokeObjectURL(url);
    if (src.close) src.close();
    c.landscape = w > h * 1.05;
    return c;
  }

  /* ---------- silhouette ---------- */
  function blur(src, W, H) {
    const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
    for (let y = 0; y < H; y++) for (let x = 0, i = y * W; x < W; x++, i++) tmp[i] = (src[x > 0 ? i - 1 : i] + src[i] + src[x < W - 1 ? i + 1 : i]) / 3;
    for (let y = 0; y < H; y++) for (let x = 0, i = y * W; x < W; x++, i++) out[i] = (tmp[y > 0 ? i - W : i] + tmp[i] + tmp[y < H - 1 ? i + W : i]) / 3;
    return out;
  }
  function segment(ctx, W, H) {
    const px = ctx.getImageData(0, 0, W, H).data, N = W * H;
    let L = new Float32Array(N), A = new Float32Array(N), B = new Float32Array(N);
    for (let i = 0, j = 0; i < N; i++, j += 4) { const r = px[j], g = px[j + 1], b = px[j + 2]; L[i] = .299 * r + .587 * g + .114 * b; A[i] = r - g; B[i] = .5 * (r + g) - b; }
    L = blur(L, W, H); A = blur(A, W, H); B = blur(B, W, H);
    // Background colour per row, read from the two side margins, so wall shading and the floor are followed.
    const m = Math.max(4, Math.round(W * .06)), chans = [L, A, B], bg = [];
    for (const ch of chans) for (const x0 of [0, W - m]) {
      const raw = new Float32Array(H), sm = new Float32Array(H), buf = new Float32Array(m);
      for (let y = 0; y < H; y++) { for (let k = 0; k < m; k++) buf[k] = ch[y * W + x0 + k]; raw[y] = med(buf); }
      for (let y = 0; y < H; y++) { let s = 0, n = 0; for (let k = Math.max(0, y - 5); k <= Math.min(H - 1, y + 5); k++) { s += raw[k]; n++; } sm[y] = s / n; }
      bg.push(sm);
    }
    const dist = new Float32Array(N), marg = [], hist = new Float64Array(256);
    for (let y = 0; y < H; y++) for (let x = 0, i = y * W; x < W; x++, i++) {
      const t = x / (W - 1);
      const dL = L[i] - (bg[0][y] + (bg[1][y] - bg[0][y]) * t), dA = A[i] - (bg[2][y] + (bg[3][y] - bg[2][y]) * t), dB = B[i] - (bg[4][y] + (bg[5][y] - bg[4][y]) * t);
      // Darker-than-wall counts for less, so soft shadows are not mistaken for the body.
      const d = Math.sqrt((dL < 0 ? .4 : .7) * dL * dL + dA * dA + dB * dB);
      dist[i] = d;
      if (x < m || x >= W - m) marg.push(d); else hist[Math.min(255, d | 0)]++;
    }
    marg.sort((p, q) => p - q);
    const sigma = marg[marg.length >> 1] * 1.48 + .5;
    let total = 0, sum = 0; for (let k = 0; k < 256; k++) { total += hist[k]; sum += k * hist[k]; }
    let wB = 0, sB = 0, best = -1, thr = 40;
    for (let k = 0; k < 256; k++) { wB += hist[k]; if (!wB) continue; const wF = total - wB; if (!wF) break; sB += k * hist[k]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > best) { best = v; thr = k; } }
    const hi = clamp(thr, 3.5 * sigma + 12, 110), lo = Math.max(2.5 * sigma + 7, hi * .45);
    const mask = new Uint8Array(N), stack = new Int32Array(N);
    let sp = 0;
    const grow = (src, test) => {
      while (sp) {
        const i = stack[--sp], x = i % W;
        if (x > 0 && test(i - 1)) { src[i - 1] = 1; stack[sp++] = i - 1; }
        if (x < W - 1 && test(i + 1)) { src[i + 1] = 1; stack[sp++] = i + 1; }
        if (i >= W && test(i - W)) { src[i - W] = 1; stack[sp++] = i - W; }
        if (i < N - W && test(i + W)) { src[i + W] = 1; stack[sp++] = i + W; }
      }
    };
    for (let i = 0; i < N; i++) if (dist[i] > hi) { mask[i] = 1; stack[sp++] = i; }
    grow(mask, (j) => !mask[j] && dist[j] > lo);
    // Open with a cross kernel to drop specks, then keep the largest piece.
    const er = new Uint8Array(N), op = new Uint8Array(N);
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) er[i] = mask[i] & mask[i - 1] & mask[i + 1] & mask[i - W] & mask[i + W];
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) op[i] = er[i] | er[i - 1] | er[i + 1] | er[i - W] | er[i + W];
    const lab = new Int32Array(N);
    let cur = 0, bestLab = 0, area = 0;
    for (let s = 0; s < N; s++) {
      if (!op[s] || lab[s]) continue;
      cur++; let n = 0; sp = 0; stack[sp++] = s; lab[s] = cur;
      while (sp) {
        const i = stack[--sp], x = i % W; n++;
        if (x > 0 && op[i - 1] && !lab[i - 1]) { lab[i - 1] = cur; stack[sp++] = i - 1; }
        if (x < W - 1 && op[i + 1] && !lab[i + 1]) { lab[i + 1] = cur; stack[sp++] = i + 1; }
        if (i >= W && op[i - W] && !lab[i - W]) { lab[i - W] = cur; stack[sp++] = i - W; }
        if (i < N - W && op[i + W] && !lab[i + W]) { lab[i + W] = cur; stack[sp++] = i + W; }
      }
      if (n > area) { area = n; bestLab = cur; }
    }
    const body = new Uint8Array(N);
    let strong = 0;
    for (let i = 0; i < N; i++) { if (lab[i] === bestLab && bestLab) body[i] = 1; else if (op[i]) strong++; }
    // Fill small holes inside the body (low-contrast patches), leaving the arm and leg gaps open.
    const seen = new Uint8Array(N);
    sp = 0;
    const seed = (i) => { if (!body[i] && !seen[i]) { seen[i] = 1; stack[sp++] = i; } };
    for (let x = 0; x < W; x++) { seed(x); seed(N - W + x); }
    for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
    grow(seen, (j) => !body[j] && !seen[j]);
    const hole = [];
    for (let s = 0; s < N; s++) {
      if (body[s] || seen[s]) continue;
      hole.length = 0; sp = 0; stack[sp++] = s; seen[s] = 1;
      while (sp) {
        const i = stack[--sp], x = i % W; hole.push(i);
        if (x > 0 && !body[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; stack[sp++] = i - 1; }
        if (x < W - 1 && !body[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; stack[sp++] = i + 1; }
        if (i >= W && !body[i - W] && !seen[i - W]) { seen[i - W] = 1; stack[sp++] = i - W; }
        if (i < N - W && !body[i + W] && !seen[i + W]) { seen[i + W] = 1; stack[sp++] = i + W; }
      }
      if (hole.length < area * .02) for (const i of hole) body[i] = 1;
    }
    return { mask: body, dist, area, sigma, stray: strong / N, margin: m };
  }

  /* ---------- rows, axis, landmark levels ---------- */
  function profile(mask, W, H, dist) {
    // The mask edge sits about a pixel outside the true edge. Place each end where contrast crosses half its inside level.
    const refine = (y, x0, x1) => {
      const row = y * W, k = Math.min(5, (x1 - x0 + 1) >> 1);
      let xl = x0 - .5, xr = x1 + .5;
      const tl = dist[row + x0 + k] * .5, tr = dist[row + x1 - k] * .5;
      for (let x = Math.max(1, x0 - 3); x <= x0 + k; x++) if (dist[row + x] >= tl) { const d0 = dist[row + x - 1], d1 = dist[row + x]; xl = x - 1 + clamp((tl - d0) / Math.max(1e-3, d1 - d0), 0, 1); break; }
      for (let x = Math.min(W - 2, x1 + 3); x >= x1 - k; x--) if (dist[row + x] >= tr) { const d0 = dist[row + x + 1], d1 = dist[row + x]; xr = x + 1 - clamp((tr - d0) / Math.max(1e-3, d1 - d0), 0, 1); break; }
      return xr - xl;
    };
    const rows = new Array(H), fine = new Array(H);
    let y0 = -1, y1 = -1, xmin = W, xmax = -1;
    for (let y = 0; y < H; y++) {
      const runs = []; let start = -1;
      for (let x = 0, i = y * W; x <= W; x++, i++) {
        const on = x < W && mask[i];
        if (on && start < 0) start = x;
        else if (!on && start >= 0) { if (x - start >= 2) runs.push([start, x - 1]); start = -1; }
      }
      rows[y] = runs; fine[y] = runs.map((r) => (r[1] - r[0] >= 6 ? refine(y, r[0], r[1]) : r[1] - r[0] + 1));
      if (runs.length) { if (y0 < 0) y0 = y; y1 = y; xmin = Math.min(xmin, runs[0][0]); xmax = Math.max(xmax, runs[runs.length - 1][1]); }
    }
    if (y0 < 0) return null;
    const Hpx = y1 - y0 + 1, Y = (t) => clamp(Math.round(y0 + t * Hpx), y0, y1), T = (y) => (y - y0) / Hpx, xs = [];
    for (let y = Y(.2); y <= Y(.5); y++) { let s = 0, n = 0; for (const r of rows[y]) { const len = r[1] - r[0] + 1; s += len * (r[0] + r[1]) / 2; n += len; } if (n) xs.push(s / n); }
    const cx = med(xs);
    const centralIdx = (y) => { let best = -1, bd = 1e9; (rows[y] || []).forEach((r, k) => { const dd = cx < r[0] ? r[0] - cx : cx > r[1] ? cx - r[1] : 0; if (dd < bd) { bd = dd; best = k; } }); return best; };
    const cw = new Float32Array(H), ww = new Float32Array(H);
    for (let y = y0; y <= y1; y++) { const c = centralIdx(y); cw[y] = c >= 0 ? fine[y][c] : 0; let mx = 0; for (const v of fine[y]) mx = Math.max(mx, v); ww[y] = mx; }
    const smooth = (arr) => { const out = new Float32Array(H), buf = []; for (let y = y0; y <= y1; y++) { buf.length = 0; for (let k = Math.max(y0, y - 2); k <= Math.min(y1, y + 2); k++) buf.push(arr[k]); out[y] = med(buf); } return out; };
    return { rows, y0, y1, xmin, xmax, Hpx, cx, Y, T, central: smooth(cw), widest: smooth(ww), W, H };
  }
  function frontLevels(p) {
    const { rows, Y, T, central, cx, Hpx } = p, lv = { armsOk: false, legsApart: false };
    // Arms clear of the torso: most rows between chest and hips show three separate pieces.
    let three = 0, n = 0, lastArm = Y(.3);
    for (let y = Y(.3); y <= Y(.48); y++) { n++; if (rows[y].length >= 3) three++; }
    for (let y = Y(.25); y <= Y(.62); y++) if (rows[y].length >= 3) lastArm = y;
    lv.armsOk = n > 0 && three / n >= .6;
    // Crotch: the first row where a gap between the legs sits on the body axis and stays open.
    const tol = .025 * Hpx, minLeg = .03 * Hpx;
    const split = (y) => { const rs = rows[y]; for (let k = 0; k + 1 < rs.length; k++) { const g0 = rs[k][1] + 1, g1 = rs[k + 1][0] - 1; if (g1 >= cx - tol && g0 <= cx + tol && rs[k][1] - rs[k][0] >= minLeg && rs[k + 1][1] - rs[k + 1][0] >= minLeg) return true; } return false; };
    for (let y = Y(.42); y <= Y(.64); y++) { if (!split(y)) continue; let ok = 0; for (let k = 1; k <= 5; k++) if (y + k <= p.y1 && split(y + k)) ok++; if (ok >= 4) { lv.crotchY = y; lv.legsApart = true; break; } }
    const crotchT = lv.crotchY ? T(lv.crotchY) : .53;
    const usable = (y) => central[y] > 0 && (rows[y].length >= 3 || (rows[y].length === 1 && y > lastArm));
    let best = -1;
    for (let y = Y(crotchT - .11); y <= Y(crotchT - .005); y++) if (usable(y) && central[y] > best) { best = central[y]; lv.hipY = y; }
    if (lv.hipY) {
      const hipT = T(lv.hipY), ya = Y(Math.max(.32, hipT - .17)); best = 1e9;
      for (let y = ya; y <= Y(hipT - .05); y++) if (rows[y].length >= 3 && central[y] > 0 && central[y] < best) { best = central[y]; lv.waistY = y; }
      // No narrowing between ribs and hips: the narrowest row is just the top of the search. Use the usual waist height instead.
      if (lv.waistY && lv.waistY <= ya + 3) { const y = Y(hipT - .115); if (rows[y].length >= 3 && central[y] > 0) { lv.waistY = y; lv.waistByProportion = true; } }
    }
    // Neck base and shoulder tip: going down from the neck, the outline swings out along the shoulder, then turns down the arm.
    best = 1e9; let neckMin = 0;
    for (let y = Y(.1); y <= Y(.17); y++) if (central[y] > 0 && central[y] <= best) { best = central[y]; neckMin = y; }
    const slope = (y) => (central[y + 3] - central[y - 3]) / 12;
    if (neckMin) {
      let peak = 0;
      for (let y = neckMin + 1; y <= Y(.27); y++) {
        const sl = slope(y);
        if (!lv.neckY && sl > .6) lv.neckY = y;
        if (lv.neckY) { peak = Math.max(peak, sl); if (y > lv.neckY + 3 && peak > 1 && sl < Math.min(1, peak * .5)) { lv.shoulderY = y; break; } }
      }
    }
    return lv;
  }
  function sideLevels(p) {
    let best = -1, bustY = 0;
    for (let y = p.Y(.22); y <= p.Y(.31); y++) if (p.widest[y] > best) { best = p.widest[y]; bustY = y; }
    return { bustY };
  }

  /* ---------- read one view: silhouette, checks, annotated preview ---------- */
  function annotate(c, mask, p, lines) {
    const { W, H } = c, img = c.ctx.getImageData(0, 0, W, H), d = img.data;
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
      if (!mask[i]) continue;
      if (mask[i - 1] && mask[i + 1] && mask[i - W] && mask[i + W] && mask[i - W - 1] && mask[i + W + 1]) continue;
      const j = i * 4; d[j] = 220; d[j + 1] = 242; d[j + 2] = 79;
    }
    c.ctx.putImageData(img, 0, 0);
    c.ctx.font = '600 11px sans-serif'; c.ctx.lineWidth = 1;
    for (const [y, label] of lines) {
      if (!y) continue;
      c.ctx.strokeStyle = 'rgba(220,242,79,.9)'; c.ctx.setLineDash([5, 4]);
      c.ctx.beginPath(); c.ctx.moveTo(p ? Math.max(0, p.xmin - 10) : 0, y + .5); c.ctx.lineTo(p ? Math.min(W, p.xmax + 10) : W, y + .5); c.ctx.stroke();
      c.ctx.setLineDash([]); c.ctx.fillStyle = 'rgba(20,20,22,.8)'; const tw = c.ctx.measureText(label).width + 8; c.ctx.fillRect(4, y - 8, tw, 15);
      c.ctx.fillStyle = '#dcf24f'; c.ctx.fillText(label, 8, y + 3);
    }
    return c.cv;
  }
  function analyse(c, view, keepPreview) {
    const issues = [], stamp = Math.random().toString(36).slice(2);
    const block = (text) => issues.push({ level: 'block', text }), warn = (text) => issues.push({ level: 'warn', text });
    const seg = segment(c.ctx, c.W, c.H), p = seg.area > c.W * c.H * .03 ? profile(seg.mask, c.W, c.H, seg.dist) : null;
    if (!p) { block('No person could be found against the background. Use a blank wall and fitted clothing that contrasts with it.'); return { view, ok: false, issues, preview: keepPreview ? c.cv : null, stamp }; }
    if (p.y0 <= 2) block('Your head touches the top of the picture. Leave a little space above your head.');
    if (p.y1 >= c.H - 3) block('Your feet are cut off. Leave a little floor visible below your feet.');
    if (p.xmin <= seg.margin / 2 || p.xmax >= c.W - 1 - seg.margin / 2) block('Part of you is outside the frame. Stand in the middle with space on both sides.');
    if (p.Hpx < c.H * .5) block('You are too small in the frame. Move closer so your body fills most of the picture.');
    if (seg.stray > .012) warn('The background is not plain, so the outline may be rough. Check the lime line carefully, or retake against a blank wall.');
    const res = { view, issues, stamp, p: null, lv: null }, lines = [];
    if (frontal(view)) {
      const lv = frontLevels(p); res.lv = lv;
      if (!lv.armsOk) block('Your arms are touching your body, so your waist and hips cannot be measured. Hold your arms straight, a little away from your sides.');
      if (!lv.legsApart) warn('Your legs are together, so the inside leg cannot be measured. Stand with your feet shoulder-width apart.');
      lines.push([lv.shoulderY, 'Shoulders'], [lv.waistY, 'Waist'], [lv.hipY, 'Hips'], [lv.crotchY, 'Inside leg']);
    } else {
      const lv = sideLevels(p); res.lv = lv;
      if ((p.xmax - p.xmin) / p.Hpx > .36) warn('This looks wide for a side view. Turn a full quarter turn and keep your arms down at your sides.');
      lines.push([lv.bustY, 'Chest']);
    }
    res.ok = !issues.some((i) => i.level === 'block');
    res.preview = keepPreview ? annotate(c, seg.mask, p, lines) : null;
    // Keep only the row outline needed for measuring; no picture is kept unless a preview was asked for.
    res.p = { rows: p.rows, y0: p.y0, y1: p.y1, Hpx: p.Hpx, cx: p.cx, central: p.central, widest: p.widest, Y: p.Y, T: p.T };
    return res;
  }
  async function read(file, view) {
    const c = await toCanvas(file);
    if (c.landscape) return { view, ok: false, issues: [{ level: 'block', text: 'The photo is sideways. Hold the phone upright so your whole body fits top to bottom.' }], preview: c.cv, stamp: Math.random().toString(36).slice(2) };
    return analyse(c, view, true);
  }
  // A full-resolution reading of a live video frame. The frame is measured and dropped; no picture is kept.
  function readFrame(src, w, h, view) {
    const c = fromSource(src, w, h, WORK_H), res = analyse(c, view, false);
    c.cv.width = 1; c.cv.height = 1;
    return res;
  }
  // A fast, low-resolution look at a live frame: where the body sits and whether the pose matches.
  let liveCv = null;
  function quick(src, w, h, view) {
    const c = fromSource(src, w, h, LIVE_H, liveCv || (liveCv = document.createElement('canvas')));
    const seg = segment(c.ctx, c.W, c.H), p = seg.area > c.W * c.H * .03 ? profile(seg.mask, c.W, c.H, seg.dist) : null;
    if (!p) return { found: false };
    const q = { found: true, top: p.y0 / c.H, bottom: (p.y1 + 1) / c.H, cx: p.cx / c.W, ratio: (p.xmax - p.xmin) / p.Hpx, edge: p.xmin <= 2 || p.xmax >= c.W - 3 };
    if (frontal(view)) { const lv = frontLevels(p); q.armsOk = lv.armsOk; q.legsApart = lv.legsApart; }
    return q;
  }

  /* ---------- readings + height -> measurements in cm ---------- */
  // views: { front, side } at least; back and side2 complete the turn and are averaged in.
  function measure(views, heightCm) {
    const good = (v) => v && v.ok && v.p && v.lv;
    if (!good(views.front) || !good(views.side)) throw new Error('A front and a side reading are needed.');
    const F = [views.front, views.back].filter(good), Sd = [views.side, views.side2].filter(good);
    const f = views.front.p, lv = views.front.lv, values = { height: heightCm }, notes = [];
    const cm = (v) => heightCm / v.p.Hpx;
    const avg = (arr, y, k) => { let t = 0, n = 0; for (let i = y - k; i <= y + k; i++) if (arr[i] > 0) { t += arr[i]; n++; } return n ? t / n : 0; };
    const maxIn = (arr, ya, yb) => { let m = 0; for (let y = ya; y <= yb; y++) m = Math.max(m, arr[y] || 0); return m; };
    const mean = (list) => (list.length ? list.reduce((s, x) => s + x, 0) / list.length : 0);
    // Width across the body at level t, from the front and, where its arms are clear too, the back.
    const width = (t, clear) => {
      const base = avg(f.central, f.Y(t), 1) * cm(views.front), list = [base];
      for (const v of F.slice(1)) { const y = v.p.Y(t), n = v.p.rows[y].length, w = avg(v.p.central, y, 1) * cm(v); if (w > 0 && (clear ? n >= 3 : n !== 2) && Math.abs(w - base) < base * .08) list.push(w); }
      return mean(list);
    };
    const depth = (t, k) => mean(Sd.map((v) => avg(v.p.widest, v.p.Y(t), k) * cm(v)).filter((x) => x > 0));
    const depthMax = (t0, t1) => mean(Sd.map((v) => maxIn(v.p.widest, v.p.Y(t0), v.p.Y(t1)) * cm(v)).filter((x) => x > 0));
    const put = (k, v) => { const r = Math.round(v * 2) / 2, d = MEAS_BY[k]; if (isFinite(r) && r >= d.min && r <= d.max) values[k] = r; else notes.push(d.label + ' could not be read reliably. Add it with a tape.'); };
    const girth = (w, d) => ell(w / 2, d / 2);
    if (lv.waistY) { const t = f.T(lv.waistY); put('waist', girth(width(t, true), depth(t, 3))); }
    if (lv.hipY) { const t = f.T(lv.hipY); put('hips', girth(width(t, false), depthMax(t - .03, t + .03))); }
    // Chest level comes from the side views; its width from the first front rows where the arms are clear.
    const bustT = mean(Sd.map((v) => v.p.T(v.lv.bustY)));
    const clearRow = (t) => { for (let y = f.Y(t); y <= f.Y(t + .045); y++) if (f.rows[y].length >= 3 && f.central[y] > 0) return y; return 0; };
    const by = clearRow(bustT), uy = clearRow(bustT + .04);
    if (by) put('bust', girth(width(f.T(by), true), depthMax(bustT - .012, bustT + .012))); else notes.push('Bust / chest could not be read. Hold your arms further from your body, or add it with a tape.');
    if (uy && (!lv.waistY || uy < lv.waistY - 4)) put('underbust', girth(width(f.T(uy), true), depth(f.T(uy), 2)));
    // The shoulder-tip row spans the outer arms; the seam-to-seam width across the back is narrower.
    const sh = F.filter((v) => v.lv.shoulderY).map((v) => avg(v.p.central, v.lv.shoulderY, 1) * cm(v) * .86);
    if (sh.length) put('shoulder', mean(sh)); else notes.push('Shoulder width could not be read. Add it with a tape.');
    const back = F.filter((v) => v.lv.neckY && v.lv.waistY && !v.lv.waistByProportion).map((v) => (v.p.T(v.lv.waistY) - v.p.T(v.lv.neckY)) * heightCm);
    if (back.length) put('backLength', mean(back)); else if (lv.neckY && lv.waistY) put('backLength', (f.T(lv.waistY) - f.T(lv.neckY)) * heightCm);
    if (lv.waistByProportion) notes.push('Your outline has no clear narrowest point, so the waist was taken at the usual waist height. Check it with a tape.');
    const legs = F.filter((v) => v.lv.crotchY).map((v) => (1 - v.p.T(v.lv.crotchY)) * heightCm);
    if (legs.length) put('inseam', mean(legs)); else notes.push('Inside leg was not measured because your legs were together.');
    notes.push('Arm length cannot be read from a standing scan. Add it with a tape if a piece needs it.');
    return { values, notes, views: F.length + Sd.length };
  }
  function dispose(scan) {
    for (const k of ['front', 'side', 'back', 'side2']) { const r = scan && scan[k]; if (r && r.preview) { r.preview.width = 1; r.preview.height = 1; } if (scan) delete scan[k]; }
  }

  /* ---------- a soft chime ---------- */
  let actx = null;
  function unlockAudio() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { actx = null; } }
  function chime(kind) {
    if (!actx) return false;
    try {
      const t = actx.currentTime + .01;
      for (const [freq, dt] of (kind === 'done' ? [[659, 0], [988, .17]] : [[784, 0]])) {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.setValueAtTime(.0001, t + dt); g.gain.exponentialRampToValueAtTime(.16, t + dt + .04); g.gain.exponentialRampToValueAtTime(.0001, t + dt + .8);
        o.connect(g); g.connect(actx.destination); o.start(t + dt); o.stop(t + dt + .85);
      }
      return true;
    } catch (e) { return false; }
  }

  /* ---------- scan code: carries the numbers from the live scanner into a fit profile ---------- */
  const CODE_KEYS = ['height', 'bust', 'underbust', 'waist', 'hips', 'shoulder', 'backLength', 'inseam'];
  const checksum = (body) => { let s = 0; for (let i = 0; i < body.length; i++) s = (s * 31 + body.charCodeAt(i)) % 1296; return s.toString(36).padStart(2, '0'); };
  function encode(values) {
    let body = '';
    for (const k of CODE_KEYS) { const n = Math.round((Number(values[k]) || 0) * 2); body += (n > 0 && n < 1296 ? n : 0).toString(36).padStart(2, '0'); }
    return 'FS1-' + (body + checksum(body)).toUpperCase().match(/.{1,6}/g).join('-');
  }
  function decode(code) {
    const raw = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (raw.slice(0, 3) !== 'FS1' || raw.length !== 21) return null;
    const body = raw.slice(3, 19).toLowerCase();
    if (checksum(body) !== raw.slice(19).toLowerCase()) return null;
    const values = {};
    CODE_KEYS.forEach((k, i) => { const n = parseInt(body.slice(i * 2, i * 2 + 2), 36) / 2, d = MEAS_BY[k]; if (n >= d.min && n <= d.max) values[k] = n; });
    return values.height ? values : null;
  }
  // Convert centimetre readings to the measurement names used by pattern tools.
  // FreeSewing examples use millimetres; Seamly2D .vit files use centimetres.
  function toPatternExport(values, target) {
    const source = values || {};
    const numeric = (key) => Number.isFinite(Number(source[key])) && Number(source[key]) > 0 ? Number(source[key]) : undefined;
    const rows = target === 'freesewing'
      ? [
          ['bust', 'chest', 'Bust / chest circumference'],
          ['underbust', 'underbust', 'Underbust circumference'],
          ['waist', 'waist', 'Waist circumference'],
          ['hips', 'hips', 'Hips circumference'],
          ['shoulder', 'shoulderToShoulder', 'Shoulder tip to shoulder tip'],
          ['inseam', 'inseam', 'Crotch to floor along the inside leg'],
        ]
      : target === 'seamly2d'
        ? [
            ['height', 'height', 'Standing height'],
            ['bust', 'bust_circ', 'Bust circumference'],
            ['underbust', 'lowbust_circ', 'Low-bust circumference'],
            ['waist', 'waist_circ', 'Waist circumference'],
            ['hips', 'hip_circ', 'Hip circumference'],
            ['shoulder', 'width_shoulder', 'Shoulder tip to shoulder tip'],
            ['backLength', 'neck_back_to_waist_b', 'Neck back to waist back'],
            ['inseam', 'leg_crotch_to_floor', 'Crotch to floor along the inside leg'],
          ]
        : null;
    if (!rows) throw new Error("Choose 'freesewing' or 'seamly2d'.");
    const measurements = {};
    const included = [];
    for (const [from, to, label] of rows) {
      const value = numeric(from);
      if (value === undefined) continue;
      measurements[to] = target === 'freesewing' ? Math.round(value * 10) : Math.round(value * 2) / 2;
      included.push(label);
    }
    const limitations = target === 'freesewing'
      ? ['FORM / STUDIO back length is measured from the base of the neck; FreeSewing HPS-to-waist measurements start at a different landmark, so back length is omitted.', 'Height is not a standard FreeSewing pattern measurement and is omitted.', 'Chest and hip level conventions can differ by pattern; review the destination pattern requirements before drafting.']
      : ['Only measurements that were read are included. Confirm the values with a tape before cutting fabric.'];
    if (target === 'freesewing') return { format: 'FreeSewing measurement values', units: 'mm', measurements, included, limitations };
    const entries = Object.entries(measurements).map(([key, value]) => `    <m name="${key}" value="${value}"/>`).join('\n');
    const vit = `<?xml version="1.0" encoding="UTF-8"?>\n<vit>\n  <version>0.5.2</version>\n  <read-only>false</read-only>\n  <notes>Generated from a FORM / STUDIO scan. Confirm each value with a tape before cutting.</notes>\n  <unit>cm</unit>\n  <pm_system>998</pm_system>\n  <body-measurements>\n${entries}\n  </body-measurements>\n</vit>\n`;
    return { format: 'Seamly2D measurement file', units: 'cm', measurements, included, limitations, vit };
  }
  // A reading from raw RGBA pixels (a Uint8ClampedArray of W * H * 4 values), for tests and for runtimes without a canvas.
  // Pictures are expected upright and about WORK_H pixels tall. Nothing is kept but the row outline.
  function readPixels(pixels, W, H, view) {
    return analyse({ cv: null, ctx: { getImageData: () => ({ data: pixels }) }, W, H }, view, false);
  }
  return { figure, paintGuide, read, readFrame, readPixels, quick, measure, dispose, unlockAudio, chime, encode, decode, toPatternExport, ell, G_TOP, G_H, WORK_H };
})();

;(function (root) {
  root.FormStudioScan = { Scan, MEAS, MEAS_BY, curveThrough };
})(typeof window !== 'undefined' ? window : globalThis);
})();
