# Starter tasks

Each of these can be copied into a GitHub issue. They are ordered roughly from small to large.

## Small

1. **Type definitions.** Add a `scan.d.ts` describing the calls in the readme.
2. **Translate the messages.** The problems and notes the engine reports are in English only. Move them into a table that can be translated, and add one language.
3. **More drawn bodies in the tests.** Add builds the current eight do not cover, and report where the engine struggles.

## Medium

4. **Map to pattern-making tools.** Write a small helper that converts the engine's measurement names to the names used by open pattern tools such as FreeSewing and Seamly2D, so a scan can feed a made-to-measure pattern.
5. **A better back length.** Back length is the weakest measurement, off by up to 6 cm on drawn bodies. Find a steadier way to place the waist and the base of the neck.
6. **Patterned and uneven walls.** Make the outline hold up when the wall is not plain, and say clearly when it cannot.

## Large

7. **A live camera page.** The engine already has `Scan.quick`, `Scan.readFrame`, `Scan.paintGuide` and a chime. Build the page that shows the pose outline over the camera, waits until the person matches it, takes the reading and asks for the next view.
8. **Compare with real measurements.** Design a short, consent-first protocol, measure volunteers with a tape and with the engine, and publish the differences. Numbers only, no pictures. This is the most valuable task on the list.
9. **Arm length.** A standing scan cannot read it. Propose a pose or a second step that can.
10. **Camera distance and lens distortion.** Wide phone lenses stretch a body near the edges of the frame. Work out a correction, or guidance that makes it unnecessary.
