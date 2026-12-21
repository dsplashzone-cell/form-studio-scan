# form-studio-scan

Body measurements from a front and a side picture, worked out on the person's own device.

- **Two pictures and a height in, eight measurements out**, in centimetres: bust or chest, underbust, waist, hips, shoulder width, back length and inseam, plus the height you gave.
- **Nothing is uploaded.** The pictures are read in the browser. The engine makes no network requests and keeps no picture.
- **No dependencies.** One JavaScript file, about 32 KB before compression.

> **Early software.** The engine has been checked on drawn outlines only. Nobody has yet compared it with tape measurements of real people. Treat every number as a starting point and confirm with a tape before anything is cut. It is not a medical device.

## Try it

Live demo: https://dsplashzone-cell.github.io/form-studio-scan/demo/

Live camera guide: https://dsplashzone-cell.github.io/form-studio-scan/demo/live.html

Open `demo/index.html` in a browser, or run a local server:

```
npm run demo
```

then go to `http://127.0.0.1:8080/demo/`. The **Try it with a drawn figure** button runs the whole engine without a photograph of anyone.

The [live camera guide](demo/live.html) checks framing and pose stability before enabling each capture. Camera frames stay in the browser and are not saved. The guide cannot establish measurement accuracy; confirm results with a tape.

## Use it

In a page, with a plain script tag:

```html
<script src="dist/form-studio-scan.global.js"></script>
<script>
  const { Scan } = window.FormStudioScan;
  async function measure(frontFile, sideFile, heightCm) {
    const front = await Scan.read(frontFile, 'front');
    const side = await Scan.read(sideFile, 'side');
    if (!front.ok || !side.ok) return { problems: [...front.issues, ...side.issues] };
    return Scan.measure({ front, side }, heightCm); // { values, notes, views }
  }
</script>
```

As a module:

```js
import { Scan, MEAS } from './src/scan.js';
```

### The main calls

| Call | What it does |
| --- | --- |
| `Scan.read(file, view)` | Reads a picture file. `view` is `'front'`, `'side'`, `'back'` or `'side2'`. Returns a reading with `ok`, a list of `issues` in plain words, and a `preview` canvas with the outline drawn on it. |
| `Scan.readFrame(source, width, height, view)` | The same for a video frame or image element. No preview is kept. |
| `Scan.readPixels(pixels, width, height, view)` | The same for raw RGBA pixels, for tests and for runtimes without a canvas. |
| `Scan.quick(source, width, height, view)` | A fast, low-resolution look at a live frame: is a body there, and does the pose match? |
| `Scan.measure(readings, heightCm)` | Turns a front and a side reading into measurements. A back and a second side reading are averaged in when given. |
| `Scan.paintGuide(canvas, view, options)` | Draws the pose outline for a person to match. |
| `Scan.encode(values)` / `Scan.decode(code)` | A short checksum-protected code that carries the numbers, and only the numbers, to another page. |
| `Scan.toPatternExport(values, 'freesewing')` | Maps available values to FreeSewing measurement names and millimetres. |
| `Scan.toPatternExport(values, 'seamly2d')` | Maps available values to Seamly2D names and returns a `.vit` file string in centimetres. |
| `Scan.dispose(readings)` | Clears previews from memory. |
| `MEAS` | The nine measurements FORM / STUDIO uses, with labels, how-to text and accepted ranges. |

## Taking the pictures

1. Stand in front of a plain wall, in fitted clothing that contrasts with it.
2. Keep the phone upright, at about waist height, far enough back to show the whole body with space above and below.
3. Front view: arms straight and a little away from the sides, feet shoulder-width apart.
4. Side view: a full quarter turn, arms down at the sides.

The engine refuses pictures it cannot measure from, and says why: no person found, head or feet cut off, arms touching the body, person too small, phone held sideways.

## How it works

1. **Outline.** The wall's colour is read from the two side margins, row by row, and the body is whatever differs from it. Small specks are dropped and small holes filled.
2. **Levels.** From the front outline the engine finds the neck, shoulder tips, waist, hips and crotch. From the side outline it finds the chest level.
3. **Widths and depths.** Width comes from the front view and depth from the side view, at each level.
4. **Girths.** Each girth is the perimeter of an ellipse with that width and depth. Pixels become centimetres through the height you gave.

## How accurate is it?

The honest answer is that nobody knows yet.

The tests draw eight bodies of different builds, on a plain wall and on a grainy one, and ask the engine to read them back. The largest differences seen were:

| Measurement | Largest difference on drawn bodies |
| --- | --- |
| Bust or chest | 1.5 cm |
| Underbust | 2 cm |
| Waist | 3.5 cm |
| Hips | 2 cm |
| Shoulder width | 2 cm |
| Inseam | 1 cm |
| Back length | 6 cm |

Read these figures with care:

- They compare the engine with outlines drawn from its own body model, so they show that the parts agree with each other, not that the result is right for a person.
- Real photographs add clothing, posture, lens distortion and uneven light. Expect larger differences.
- **Back length is the weakest measurement.** It depends on finding the waist, and on a body with no clear narrowest point the engine falls back to a usual waist height and adds a note asking for a tape check.
- **Arm length is not measured** from a standing scan.

Comparing the engine with tape measurements of real, consenting people is the most useful help this project can get. See `docs/starter-tasks.md` and the consent-first protocol in `docs/real-measurement-validation.md`. No real-person accuracy results are claimed yet.

## Pattern-tool exports

The demo downloads FreeSewing-ready measurement values in millimetres and a Seamly2D `.vit` file in centimetres. These are name mappings, not a direct connection to either account. Some pattern measurements use different landmarks, so review the warnings and destination pattern requirements before drafting. See `docs/pattern-tool-mapping.md`.

## Privacy

- The engine runs where it is loaded and makes no network requests. The demo page loads nothing from the internet.
- A reading keeps the row-by-row outline it needs to measure, and no picture. A preview canvas exists only when `Scan.read` is used, and `Scan.dispose` clears it.
- A scan code holds eight numbers and a checksum. It holds no picture and no name.

If you build on this, please keep that promise. Changes that send pictures off the device will not be accepted here.

## Known limits

- One standing person, upright phone, plain wall, fitted clothing.
- No correction for camera distance or lens distortion.
- Loose clothing, long hair over the shoulders and patterned walls all roughen the outline.
- The pose and the body model assume a standing adult. Seated poses and other body shapes are not supported yet.

## Develop

Node 18 or newer. There is nothing to install.

```
npm test        # 48 automated checks on drawn outlines
npm run build   # rebuilds dist/form-studio-scan.global.js from src/scan.js
npm run demo    # serves the demo on this computer
```

The camera page needs HTTPS or localhost and your permission to use the camera. The picture upload page and drawn figure do not need a camera.

See `CONTRIBUTING.md` before you send a change.

## Where this comes from

This engine was taken out of the pilot of [FORM / STUDIO](https://claude.ai/artifact/S4ogyqKLNXeYNmExMgJkTq), a marketplace for independent fashion made to measure, a project by Déja John. The marketplace itself is not part of this repository.

The code was written with the help of an AI assistant (Claude) and has not yet been reviewed by an independent engineer. Review is welcome.

## Licence

MIT. See `LICENSE`.

