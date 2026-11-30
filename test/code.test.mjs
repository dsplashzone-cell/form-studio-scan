// The scan code carries measurements from a scanner page into a FORM / STUDIO fit profile.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Scan, MEAS } from '../src/scan.js';

const values = { height: 168, bust: 92.5, underbust: 80, waist: 74, hips: 101, shoulder: 38, backLength: 41, inseam: 79 };

test('a scan code round-trips every measurement it carries', () => {
  const code = Scan.encode(values);
  assert.match(code, /^FS1-[A-Z0-9-]+$/);
  assert.deepEqual(Scan.decode(code), values);
});

test('a scan code survives lower case and stray spaces', () => {
  const code = Scan.encode(values);
  assert.deepEqual(Scan.decode('  ' + code.toLowerCase().replace(/-/g, ' ') + ' '), values);
});

test('a mistyped scan code is rejected by its checksum', () => {
  const code = Scan.encode(values), i = 6;
  const wrong = code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1);
  assert.equal(Scan.decode(wrong), null);
  assert.equal(Scan.decode('FS1-NOT-A-CODE'), null);
  assert.equal(Scan.decode(''), null);
});

test('a measurement that was not read is left out, not invented', () => {
  const partial = { ...values };
  delete partial.inseam;
  const back = Scan.decode(Scan.encode(partial));
  assert.equal(back.inseam, undefined);
  assert.equal(back.waist, 74);
});

test('every measurement has a label, a how-to and a sensible range', () => {
  assert.equal(MEAS.length, 9);
  for (const m of MEAS) {
    assert.ok(m.label && m.how, m.k);
    assert.ok(m.min < m.max, m.k);
  }
});
