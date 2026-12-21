// The demo page: pick a front and a side picture, give a height, read the measurements.
// Pictures are read by the scan engine in this browser tab and are never sent anywhere.
(function () {
  'use strict';
  const { Scan, MEAS, MEAS_BY } = window.FormStudioScan;
  const VIEWS = [
    { k: 'front', label: 'Front', needed: true },
    { k: 'side', label: 'Side', needed: true },
    { k: 'back', label: 'Back (optional)', needed: false },
    { k: 'side2', label: 'Other side (optional)', needed: false },
  ];
  const readings = {};
  const $ = (id) => document.getElementById(id);
  const el = (tag, props, ...kids) => {
    const node = Object.assign(document.createElement(tag), props || {});
    for (const kid of kids) node.append(kid);
    return node;
  };
  const cards = {};

  function buildCards() {
    for (const view of VIEWS) {
      const guide = el('canvas', { width: 300, height: 400 });
      guide.setAttribute('aria-label', view.label + ' pose guide');
      Scan.paintGuide(guide, view.k, { W: 300, H: 400 });
      const stage = el('div', null, guide);
      const input = el('input', { type: 'file', accept: 'image/*', id: 'file-' + view.k });
      const issues = el('ul', { className: 'issues' });
      const card = el('section', { className: 'view' }, el('h3', { textContent: view.label }), stage,
        el('label', { className: 'dim', htmlFor: input.id, textContent: 'Choose a picture' }), input, issues);
      input.addEventListener('change', () => { if (input.files[0]) take(view.k, input.files[0]); });
      cards[view.k] = { stage, guide, input, issues };
      $('views').append(card);
    }
  }

  function showIssues(k, reading) {
    const list = cards[k].issues;
    list.textContent = '';
    for (const issue of reading.issues) list.append(el('li', { className: issue.level, textContent: issue.text }));
    if (reading.ok && !reading.issues.length) list.append(el('li', { className: 'good', textContent: 'Outline found. Check that the lime line follows your body.' }));
  }

  async function take(k, file) {
    $('error').textContent = '';
    try {
      const reading = await Scan.read(file, k);
      if (readings[k] && readings[k].preview) { readings[k].preview.width = 1; readings[k].preview.height = 1; }
      readings[k] = reading;
      cards[k].stage.textContent = '';
      cards[k].stage.append(reading.preview || cards[k].guide);
      showIssues(k, reading);
    } catch (e) {
      $('error').textContent = (e && e.userMessage) || 'That picture could not be read.';
    }
  }

  function measure() {
    $('error').textContent = '';
    const height = Number($('height').value), range = MEAS_BY.height;
    if (!(height >= range.min && height <= range.max)) { $('error').textContent = `Enter your height in centimetres, between ${range.min} and ${range.max}.`; return; }
    for (const view of VIEWS) if (view.needed && !(readings[view.k] && readings[view.k].ok)) { $('error').textContent = `Add a ${view.label.toLowerCase()} picture that passes its checks first.`; return; }
    let out;
    try { out = Scan.measure(readings, height); } catch (e) { $('error').textContent = e.message; return; }
    const box = $('results');
    box.textContent = '';
    const table = el('table', null, el('thead', null, el('tr', null, el('th', { textContent: 'Measurement' }), el('th', { textContent: 'Centimetres' }))));
    const body = el('tbody');
    for (const m of MEAS) {
      const v = out.values[m.k];
      body.append(el('tr', null, el('td', { textContent: m.label }), el('td', { className: 'num', textContent: v === undefined ? 'not read' : v.toFixed(1) })));
    }
    table.append(body);
    box.append(table);
    box.append(el('p', { className: 'dim', textContent: `Read from ${out.views} view${out.views === 1 ? '' : 's'}.` }));
    if (out.notes.length) {
      const notes = el('ul', { className: 'issues' });
      for (const text of out.notes) notes.append(el('li', { className: 'warn', textContent: text }));
      box.append(notes);
    }
    box.append(el('p', { textContent: 'Scan code, to carry these numbers into a FORM / STUDIO fit profile:' }));
    box.append(el('code', { className: 'scan', id: 'code', textContent: Scan.encode(out.values) }));
    const exports = el('div', { className: 'row' });
    const download = (name, content, type) => {
      const url = URL.createObjectURL(new Blob([content], { type }));
      const a = el('a', { href: url, download: name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    const fs = Scan.toPatternExport(out.values, 'freesewing');
    const seamly = Scan.toPatternExport(out.values, 'seamly2d');
    const fsButton = el('button', { type: 'button', textContent: 'Download FreeSewing values (JSON)' });
    fsButton.addEventListener('click', () => download('form-studio-freesewing-measurements.json', JSON.stringify({ units: 'metric', measurements: fs.measurements }, null, 2), 'application/json'));
    const seamlyButton = el('button', { type: 'button', textContent: 'Download Seamly2D measurements (.vit)' });
    seamlyButton.addEventListener('click', () => download('form-studio-seamly-measurements.vit', seamly.vit, 'application/xml'));
    exports.append(fsButton, seamlyButton);
    box.append(exports, el('p', { className: 'dim', textContent: 'FreeSewing values are in millimetres; Seamly2D values are in centimetres. Review pattern-specific measurement requirements and confirm with a tape before cutting.' }));
  }

  // A drawn body in the guide pose, so anyone can try the engine without a photograph of a person.
  function drawnFile(view, V) {
    const W = 540, H = 720, cv = el('canvas', { width: W, height: H }), ctx = cv.getContext('2d');
    const fig = Scan.figure(view === 'front' ? 'front' : 'side', V), top = H * Scan.G_TOP, bodyH = H * Scan.G_H, cx = W / 2;
    ctx.fillStyle = '#e2e0da'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#262830';
    for (let y = 0; y < H; y++) for (const r of fig.runs((y - top) / bodyH)) {
      const x0 = Math.round(cx + r[0] * bodyH), x1 = Math.round(cx + r[1] * bodyH);
      ctx.fillRect(x0, y, x1 - x0 + 1, 1);
    }
    return new Promise((resolve) => cv.toBlob((blob) => resolve(new File([blob], `drawn-${view}.png`, { type: 'image/png' })), 'image/png'));
  }
  async function tryDrawn() {
    const V = { height: 168, bust: 92, underbust: 80, waist: 74, hips: 101, shoulder: 38, backLength: 41, inseam: 79, arm: 60 };
    clear();
    for (const view of ['front', 'side']) await take(view, await drawnFile(view, V));
    $('height').value = V.height;
    measure();
  }

  function clear() {
    Scan.dispose(readings);
    for (const view of VIEWS) {
      const card = cards[view.k];
      card.stage.textContent = '';
      card.stage.append(card.guide);
      card.issues.textContent = '';
      card.input.value = '';
    }
    $('height').value = '';
    $('error').textContent = '';
    $('results').textContent = '';
    $('results').append(el('p', { className: 'dim', textContent: 'Nothing measured yet.' }));
  }

  buildCards();
  $('measure').addEventListener('click', measure);
  $('drawn').addEventListener('click', tryDrawn);
  $('clear').addEventListener('click', clear);
})();
