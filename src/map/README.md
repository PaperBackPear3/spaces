# map

The infinite map.

- `scene.ts`: from documents to a tree of spaces and things.
- `camera.ts`: where one is looking, and movement.
- `painter.ts`: draws, and says what is under the finger.
- `gestures.ts`: from pointers to tap, hold, drag, pan, pinch. It knows nothing about the map.
- `images.ts`: pictures in memory, and making them lighter.

**Why this way.** Existing canvas libraries are made for flat whiteboards, while here spaces live inside spaces and open while zooming; they also weigh from 100 to 700 KB, and some need a licence. What we need is a few hundred lines of Canvas 2D, supported everywhere.

It redraws only when something changed, so a still map costs no battery. What is off screen is skipped, whole spaces at a time. `npm run measure` gives the time per frame: if our code stays under 6 ms but frames still take more than 16 on real phones, the next step is WebGL (PixiJS), and only `painter.ts` and the themes would change.
