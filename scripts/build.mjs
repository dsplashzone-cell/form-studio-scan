// Builds dist/form-studio-scan.global.js: the same code as src/scan.js for a plain <script> tag.
// It defines window.FormStudioScan = { Scan, MEAS, MEAS_BY, curveThrough }. Run: npm run build
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const src = await readFile(new URL('src/scan.js', root), 'utf8');
const marker = '\nexport { Scan, MEAS, MEAS_BY, curveThrough };';
const cut = src.indexOf(marker);
if (cut < 0) throw new Error('The export line in src/scan.js has changed; update scripts/build.mjs to match.');
const body = src.slice(0, cut);
const out = `${body}
;(function (root) {
  root.FormStudioScan = { Scan, MEAS, MEAS_BY, curveThrough };
})(typeof window !== 'undefined' ? window : globalThis);
`;
const wrapped = `(function () {\n'use strict';\n${out}})();\n`;
await mkdir(new URL('dist/', root), { recursive: true });
await writeFile(new URL('dist/form-studio-scan.global.js', root), wrapped);
console.log('dist/form-studio-scan.global.js', wrapped.length, 'characters');
