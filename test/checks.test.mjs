// The engine should refuse pictures it cannot measure from, and say why in plain words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Scan } from '../src/scan.js';
import { BODIES, W, H, drawFigure } from './helpers.mjs';

const body = BODIES[0];
const blocks = (reading) => reading.issues.filter((i) => i.level === 'block').map((i) => i.text);
const read = (view, V, opts) => Scan.readPixels(drawFigure(view, V, opts), W, H, view);

test('a good front view is accepted with no blocking problem', () => {
  const r = read('front', body);
  assert.equal(r.ok, true);
  assert.deepEqual(blocks(r), []);
  assert.equal(r.lv.armsOk, true);
  assert.equal(r.lv.legsApart, true);
});

test('an empty wall is refused', () => {
  const px = new Uint8ClampedArray(W * H * 4).fill(220);
  const r = Scan.readPixels(px, W, H, 'front');
  assert.equal(r.ok, false);
  assert.match(blocks(r)[0], /No person could be found/);
});

test('arms held against the body are refused', () => {
  const r = read('front', { ...body, armAngle: 0.02 });
  assert.equal(r.ok, false);
  assert.ok(blocks(r).some((t) => /arms are touching your body/.test(t)));
});

test('a head touching the top of the picture is refused', () => {
  const r = read('front', body, { top: 0 });
  assert.ok(blocks(r).some((t) => /head touches the top/.test(t)));
});

test('feet cut off at the bottom are refused', () => {
  const r = read('front', body, { top: 0.2 });
  assert.ok(blocks(r).some((t) => /feet are cut off/.test(t)));
});

test('a person too small in the frame is refused', () => {
  const r = read('front', body, { top: 0.3, scale: 0.4 });
  assert.ok(blocks(r).some((t) => /too small in the frame/.test(t)));
});

test('no picture is kept by a pixel reading', () => {
  const r = read('side', body);
  assert.equal(r.preview, null);
  assert.deepEqual(Object.keys(r.p).sort(), ['Hpx', 'T', 'Y', 'central', 'cx', 'rows', 'widest', 'y0', 'y1']);
});
