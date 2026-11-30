// Does the engine read back the measurements of bodies it was shown?
// These are drawn outlines, so the test checks the engine against its own body model.
// It says nothing about accuracy on real people: see "How accurate is it?" in the readme.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Scan, MEAS_BY } from '../src/scan.js';
import { BODIES, scanDrawn } from './helpers.mjs';

// Largest difference allowed, in cm, between what was drawn and what was read.
const TOLERANCE = { bust: 2.5, underbust: 3, waist: 4.5, hips: 3, shoulder: 3, inseam: 2 };
const BACK_LENGTH_TOLERANCE = 5;
const WAIST_NOTE = /no clear narrowest point/;

for (const noise of [0, 0.5]) {
  for (const body of BODIES) {
    test(`${body.name} body, ${noise ? 'grainy' : 'plain'} wall: girths and lengths are read back`, () => {
      const { front, side, result } = scanDrawn(body, { noise });
      assert.equal(front.ok, true, 'front view accepted');
      assert.equal(side.ok, true, 'side view accepted');
      assert.equal(result.values.height, body.height);
      for (const [key, tol] of Object.entries(TOLERANCE)) {
        const got = result.values[key];
        assert.notEqual(got, undefined, `${key} was read`);
        assert.ok(Math.abs(got - body[key]) <= tol, `${key}: drew ${body[key]} cm, read ${got} cm (allowed ±${tol})`);
        assert.equal(got * 2, Math.round(got * 2), `${key} is rounded to half a centimetre`);
        assert.ok(got >= MEAS_BY[key].min && got <= MEAS_BY[key].max, `${key} is inside its accepted range`);
      }
    });

    test(`${body.name} body, ${noise ? 'grainy' : 'plain'} wall: back length is close, or flagged for a tape check`, () => {
      const { result } = scanDrawn(body, { noise });
      const flagged = result.notes.some((n) => WAIST_NOTE.test(n));
      const got = result.values.backLength;
      const off = Math.abs(got - body.backLength);
      assert.ok(off <= BACK_LENGTH_TOLERANCE || flagged, `back length: drew ${body.backLength} cm, read ${got} cm, and no tape-check note was given`);
    });
  }
}

test('arm length is never claimed from a standing scan', () => {
  const { result } = scanDrawn(BODIES[0]);
  assert.equal(result.values.arm, undefined);
  assert.ok(result.notes.some((n) => /Arm length cannot be read/.test(n)));
});

test('a front and a side reading are both required', () => {
  const { front } = scanDrawn(BODIES[0]);
  assert.throws(() => Scan.measure({ front }, 168), /front and a side reading/);
});

test('a second pair of views is averaged in without changing the answer much', () => {
  const body = BODIES[0], { front, side, result } = scanDrawn(body);
  const four = Scan.measure({ front, side, back: front, side2: side }, body.height);
  assert.equal(four.views, 4);
  for (const key of Object.keys(TOLERANCE)) assert.ok(Math.abs(four.values[key] - result.values[key]) <= 0.5, key);
});
