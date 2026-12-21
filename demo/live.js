(function () {
  'use strict';
  const { Scan, MEAS, MEAS_BY } = window.FormStudioScan;
  const $ = (id) => document.getElementById(id);
  const video = $('video'), guide = $('guide'), ctx = guide.getContext('2d');
  const status = $('status'), capture = $('capture');
  let stream = null, view = 'front', raf = 0, lastCheck = 0, samples = [], reading = {};
  const say = (text, tone) => { status.textContent = text; status.className = 'status' + (tone ? ' ' + tone : ''); };
  const textNode = (tag, text) => { const n = document.createElement(tag); n.textContent = text; return n; };
  const resetGuide = () => { samples = []; capture.disabled = true; Scan.paintGuide(guide, view, { W:300, H:400, clear:true }); };
  const switchView = () => {
    view = 'side'; $('view-title').textContent = 'Side view'; capture.textContent = 'Capture side view'; resetGuide();
    say('Turn a quarter turn so one shoulder faces the camera. Keep your arms down, then hold still until the guide says you are ready.');
  };
  function measureFrame() {
    if (!stream) return;
    raf = requestAnimationFrame(measureFrame);
    const now = performance.now();
    if (now - lastCheck < 140 || !video.videoWidth || !video.videoHeight) return;
    lastCheck = now;
    const q = Scan.quick(video, video.videoWidth, video.videoHeight, view);
    if (!q.found) { samples = []; capture.disabled = true; say('I cannot find a clear outline yet. Step in front of a plain wall and move into the guide.'); return; }
    const reasons = [];
    if (q.edge) reasons.push('move to the middle with space on both sides');
    if (q.cx < .38 || q.cx > .62) reasons.push('move to the middle of the frame');
    if (q.top < .025 || q.top > .19) reasons.push('leave some room above your head');
    if (q.bottom < .81 || q.bottom > .99) reasons.push('show your full body and a little floor');
    if (q.ratio > .36 && view === 'side') reasons.push('turn further to the side');
    if (view === 'front' && !q.armsOk) reasons.push('hold your arms a little away from your body');
    if (reasons.length) {
      samples = []; capture.disabled = true; Scan.paintGuide(guide, view, { W:300, H:400, clear:true });
      say('Please ' + reasons.join('; ') + '.'); return;
    }
    samples.push({ t:now, top:q.top, bottom:q.bottom, cx:q.cx, ratio:q.ratio });
    if (samples.length > 10) samples.shift();
    const stable = samples.length >= 8 && now - samples[0].t >= 900 &&
      spread('top') < .025 && spread('bottom') < .025 && spread('cx') < .018 && spread('ratio') < .035;
    capture.disabled = !stable;
    Scan.paintGuide(guide, view, { W:300, H:400, clear:true, ok:stable });
    say(stable ? 'Good. Hold still and capture this view.' : 'The outline fits. Hold the pose steady for a moment.', stable ? 'good' : '');
  }
  function spread(key) { const values=samples.map((s)=>s[key]); return Math.max(...values)-Math.min(...values); }
  async function start() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { say('This browser cannot open a camera here. Try the picture upload page over HTTPS or localhost.', 'bad'); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio:false, video:{ facingMode:'user', width:{ideal:720}, height:{ideal:1280} } });
      video.srcObject = stream; await video.play(); $('start').disabled = true; $('stop').disabled = false;
      resetGuide(); say('Stand in the middle of the front guide, with arms slightly away from your body.');
      raf = requestAnimationFrame(measureFrame);
    } catch (e) {
      stream = null;
      say(e && e.name === 'NotAllowedError' ? 'Camera access was declined. Allow camera access in your browser to use this page, or use picture upload instead.' : 'The camera could not start. Check that it is available and try again.', 'bad');
    }
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf); raf = 0;
    if (stream) for (const track of stream.getTracks()) track.stop();
    stream = null; video.srcObject = null; $('start').disabled = false; $('stop').disabled = true; capture.disabled = true;
    samples = []; say('Camera stopped. No video was saved.');
  }
  function captureView() {
    capture.disabled = true;
    const out = Scan.readFrame(video, video.videoWidth, video.videoHeight, view);
    if (!out.ok) { const detail=out.issues.map((i)=>i.text).join(' '); samples=[]; say(detail || 'The outline did not pass its checks. Adjust your pose and try again.', 'bad'); return; }
    reading[view] = out;
    if (view === 'front') { switchView(); return; }
    stop(); $('height-wrap').hidden = false;
    say('Both views are captured. Add your height to calculate measurements.', 'good');
    $('height').focus();
  }
  function download(name, data, type) {
    const url=URL.createObjectURL(new Blob([data],{type})), a=document.createElement('a'); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function showMeasurements() {
    const height=Number($('height').value);
    if (!(height>=MEAS_BY.height.min && height<=MEAS_BY.height.max)) { say(`Enter your height between ${MEAS_BY.height.min} and ${MEAS_BY.height.max} cm.`, 'bad'); return; }
    let out; try { out=Scan.measure(reading,height); } catch (e) { say(e.message || 'The views could not be measured.', 'bad'); return; }
    const box=$('results'); box.textContent=''; box.append(textNode('h2','Measurements'));
    const table=document.createElement('table'), head=document.createElement('thead'), row=document.createElement('tr');
    row.append(textNode('th','Measurement'),textNode('th','Centimetres')); head.append(row); table.append(head);
    const body=document.createElement('tbody');
    for (const m of MEAS) { const tr=document.createElement('tr'), v=out.values[m.k]; tr.append(textNode('td',m.label)); const td=textNode('td',v===undefined?'not read':v.toFixed(1)); td.className='num'; tr.append(td); body.append(tr); }
    table.append(body); box.append(table);
    if (out.notes.length) { const ul=document.createElement('ul'); for (const note of out.notes) ul.append(textNode('li',note)); box.append(ul); }
    const fs=Scan.toPatternExport(out.values,'freesewing'), seamly=Scan.toPatternExport(out.values,'seamly2d'), buttons=document.createElement('div'); buttons.className='row';
    const f=textNode('button','Download FreeSewing values (JSON)'); f.type='button'; f.addEventListener('click',()=>download('form-studio-freesewing-measurements.json',JSON.stringify({units:'metric',measurements:fs.measurements},null,2),'application/json'));
    const s=textNode('button','Download Seamly2D measurements (.vit)'); s.type='button'; s.addEventListener('click',()=>download('form-studio-seamly-measurements.vit',seamly.vit,'application/xml'));
    buttons.append(f,s); box.append(buttons,textNode('p','Review destination pattern requirements and confirm each measurement with a tape before cutting fabric.'));
  }
  $('start').addEventListener('click',start); $('stop').addEventListener('click',stop); capture.addEventListener('click',captureView); $('measure').addEventListener('click',showMeasurements);
  resetGuide();
  window.addEventListener('pagehide',stop);
})();
