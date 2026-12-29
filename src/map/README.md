# map

The infinite map.

- `scene.ts`: from documents to a tree of spaces and things.
- `camera.ts`: where one is looking, and movement.
- `painter.ts`: draws, and says what is under the finger.
- `outline.ts`: the shape of a space, for who draws around it, who asks what was touched and who asks what it hides. The theme says where the edge is.
- `gestures.ts`: from pointers to tap, hold, drag, pan, pinch. It knows nothing about the map.
- `throw.ts`: whether what was in the hand has been put down or thrown away.
- `outline.ts`: the shape of a space, in one place: what is drawn around it, what is touched and what it hides start from the same edge, which the theme gives.
- `arrange.ts`: where several things go when they arrive together: as they were to each other when they come from one place, in rows otherwise.
- `transplant.ts`: copies a space with everything inside to another document, when it is dragged in or out of another one.
- `images.ts`: pictures as big as they are seen, within a memory budget; and making them lighter before they travel.

**Why this way.** Existing canvas libraries are made for flat whiteboards, while here spaces live inside spaces and open while zooming; they also weigh from 100 to 700 KB, and some need a licence. What we need is a few hundred lines of Canvas 2D, supported everywhere.

It redraws only when something changed, so a still map costs no battery. What is off screen is skipped, whole spaces at a time, and so is what is hidden behind the space one is in.

**Only what is needed.** A closed space shows a name and a colour, so that is all the map knows at the start (`Head`, kept in `localStorage`). What is inside is read when the space is about to open. While flying somewhere, what to read and which pictures to prepare is decided from where the camera will stop (`camera.aim`), not from what passes by. A change rebuilds the objects of its own document only.

**The view belongs to the space one is in.** If that space is moved or changes size, by somebody else or by going back, the view goes with it (`camera.follow`): otherwise one would be left looking at the empty map.

**Long names.** A name goes on more lines at its spaces, and shrinks if it has to. Only a word longer than 16 letters, when it would become too small to read, is broken in even pieces.

**Each on its own.** What fails while being drawn becomes a small "broken" card that can still be moved or deleted, and it is not tried again until it changes. A space that cannot be read stays closed on the map. `scene.ts` checks sizes and colours, because other people's documents may hold anything.

**Kept: how each name fits.** Measuring every name at every frame was half of our time on a crowded map. It is forgotten when a font arrives.

**Not cached: the look of the spaces.** Keeping them as bitmaps was considered; with a graphics card the frames are already on time without it, and it would cost memory.

`npm run measure` gives the time per frame: if our code stays under 6 ms but frames still take more than 16 on real phones, the next step is WebGL (PixiJS), and only `painter.ts` and the themes would change.
