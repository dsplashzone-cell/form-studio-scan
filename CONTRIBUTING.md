# Contributing

Thank you for looking. This is a small project and every careful change helps.

## Get it running

You need Node 18 or newer. There is nothing to install.

```
npm test        # run the checks
npm run demo    # open the demo at http://127.0.0.1:8080/demo/
npm run build   # rebuild dist/ after changing src/scan.js
```

## Three rules

1. **No photographs of people, anywhere.** Not in the repository, not in issues, not in pull requests, not in tests. Tests use drawn outlines. If you compare the engine with real measurements, share the numbers and never the pictures.
2. **Nothing leaves the device.** The engine makes no network requests. A change that uploads a picture, or adds a dependency that could, will not be accepted.
3. **Plain words for the person being measured.** Every message the engine shows should tell someone what went wrong and what to do next.

## Sending a change

- Open an issue first for anything larger than a small fix, so nobody does work twice.
- Keep each pull request to one change.
- Add or update a check in `test/` when you change how the engine reads or measures.
- Run `npm test` and `npm run build` before you send it, and commit the rebuilt `dist/` file.

## Reporting how accurate it is

Accuracy reports are the most useful thing you can send. For each person, with their consent, share:

- height, and the tape measurements you took,
- the measurements the engine gave,
- anything about the setting that might matter: clothing, wall, distance from the camera.

Leave out names, pictures and anything else that could identify the person.

## Where to start

`docs/starter-tasks.md` lists tasks of different sizes.
