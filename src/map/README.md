# map

The infinite map.

- `scene.ts`: from documents to a tree of spaces and things.
- `camera.ts`: where one is looking, and movement.
- `view.ts`: one look at the map, the whole screen or a pane of it, with a camera, a tree of spaces and tiles of its own.
- `painter.ts`: draws, and says what is under the finger.
- `gestures.ts`: from pointers to tap, hold, drag, pan, pinch. It knows nothing about the map.
- `tiles.ts`: where the spaces are when they fit one against the other: their order, how they move, which edge is under the finger. `pack.ts` is the arithmetic of it, from sizes to rectangles.
- `glimpse.ts`: what of a closed space shows from outside: which things, where, and the short summary kept for when it has not been read.
- `outside.ts`: what is to be done in every space, for the agenda: asked to each thing that is on the map, checked because others write it too, put in order of day, and kept aside for the spaces that have not been read.
- `pins.ts`: the spaces one keeps at hand: which ones, in what order, and where one was in each.
- `opening.ts`: a space that opens like a round window over the place one was in.
- `throw.ts`: whether what was in the hand has been put down or thrown away.
- `outline.ts`: the shape of a space, in one place: what is drawn around it, what is touched and what it hides start from the same edge, which the theme gives.
- `arrange.ts`: where several things go when they arrive together: as they were to each other when they come from one place, in rows otherwise.
- `big.ts`: which document each of my big files is with, written on my map, where nobody else writes. A card may come from anybody, so by itself it moves nothing of mine.
- `room.ts`: the nearest place with nothing under it, for a new card or a new space. Only numbers, because our server uses it too, where there is no screen.
- `ties.ts`: which far file is which space, written on my map for the same reason. It goes with me on every device; a restored copy does not bring it, because it may come from somebody else.
- `transplant.ts`: copies a space with everything inside to another document, when it is dragged in or out of another one, or when mine has to be told apart from that of somebody else. It refuses when the pictures of either side have not been asked for yet: they would be lost on the way.
- `stills.ts`: pictures of names, cards and crayon, shown in their place only while the view moves, within a memory budget.
- `images.ts`: pictures as big as they are seen, within a memory budget, each one of its document: the same reference elsewhere is another picture; and making them lighter before they travel.

**Why this way.** Existing canvas libraries are made for flat whiteboards, while here spaces live inside spaces and open while zooming; they also weigh from 100 to 700 KB, and some need a licence. What we need is a few hundred lines of Canvas 2D, supported everywhere.

It redraws only when something changed, so a still map costs no battery. What is off screen is skipped, whole spaces at a time, and so is what is hidden behind the space one is in.

**Only what is needed.** A closed space shows its name, its colour and, in the looks that let one see inside, its few biggest things: that is all the map knows at the start (`Head`, kept in `localStorage`). What is inside is read when the space is about to open. While flying somewhere, what to read and which pictures to prepare is decided from where the camera will stop (`camera.aim`), not from what passes by. A change rebuilds the objects of its own document only.

**The view belongs to the space one is in.** If that space is moved or changes size, by somebody else or by going back, the view goes with it (`camera.follow`): otherwise one would be left looking at the empty map.

**Tiles: never a hole, few of them move.** The rectangle is cut in bands and the bands in piles, and each tile gets exactly the share its size asks for: there is nothing left over to fill. Among all the ways of cutting, `pack.ts` takes the one with the best proportions, and pays for every tile that would leave the group it was in; that is why changing one leaves the others where they were. The groups are remembered on the device only (`localStorage`), because another screen cuts in another way: what is shared is the order and the size.

**Tiles do not touch where things are.** Order and size are two fields of their own, next to the place and the radius of the free map, so going from one look to the other and back moves nothing. Who never had them gets them from the place on the free map. Notes, pictures and games keep their places too: beside tiles they are seen together, smaller, in a tile of their own (`Space.table`).

**In tiles the camera stops on a whole one**, and only the one it is in opens: the ones beside it are neither read nor drawn inside, though part of them may pass on the screen.

**Seen from outside.** Of a closed space a few things show, the biggest ones, with at least one space and one thing when there are both: making something bigger is how one chooses it. They stay on the same side of each other as they are inside, only closer, and while the space opens each goes to its real place. The name comes first: one so long that it would be too small to read over the things stays alone. The summary has long texts cut and drawings with fewer points, so it stays small whatever is inside; it is written on the device only while it is shown, and goes away with the space. A space without one yet is read once, quietly, one after the other. From outside nothing is asked of any storage: a picture that is not on the device stays a blank sheet until one goes in (`far` in `images.ts`).

**Long names.** A name goes on more lines at its spaces, and shrinks if it has to. Only a word longer than 16 letters, when it would become too small to read, is broken in even pieces.

**Each space has its own way of being laid out,** because each may have its own look: tiles in a free map, or a free map in a tile. Tiles need the whole screen, and a cloud does not cover its corners: so a free space with tiles inside grows a bit more while it opens (`bloom`), only when it is in front of us, and until it is open its tiles stay inside its edge.

**Pins.** Each is an object of one's own map (`pin_` and the id of the space), so it follows a person on their devices, two devices never write over each other's, and nobody else sees it. It names the document of the space too: a space inside another can be pinned, and it is read only when one goes there. A pin taken off keeps its place with no order, so undo is one change. Five show; two devices that were offline may make more, and the others wait instead of being thrown away. Where one was in each space is kept on the device only: it changes at every movement, and it is of no use on another screen.

**The jump.** What is on the screen is copied once and stays still, and only the space one goes to is drawn at each frame, inside the window. So it costs less than flying over the map, and what is on the way does not have to be read. One is in the new space from the first instant: a touch finds it already there.

**Panes.** Several looks at the map on one canvas, one for each `View`. The code of the gestures works on one of them at a time and does not know which, so inside a pane everything is what it is on the map, not a second version of it. Each has its own tree, because tiles are cut for the shape they are in. One canvas and one painter, because pictures and names are kept once, and a second context on a phone costs memory.

**A pane does not leave its space.** `Camera.whole` is the view from which all of it is seen: from there one can only get nearer, and past the edges it follows the finger less and less. Whoever is looking at all of it goes on doing so when what is there changes, or the pane does (`resting`). The colour of its space fills the pane to the corners, but what is put in a corner still lands inside the space.

**Nothing moves under a finger.** The pane one works in grows only when the gesture is over, and there is nothing open; two taps are still two.

**Each on its own.** What fails while being drawn becomes a small "broken" card that can still be moved or deleted, and it is not tried again until it changes. A space that cannot be read stays closed on the map. `scene.ts` checks sizes and colours, because other people's documents may hold anything.

**Kept: how each name fits.** Measuring every name at every frame was half of our time on a crowded map. It is forgotten when a font arrives. While zooming it is measured once and multiplied, because the size changes at every frame.

**Stills: only while moving.** The browser makes letters again for every size it has not seen, and while zooming every name has a new size at every frame, with its halo too. It does so after our code, so our own time looked short while the whole frame was not: with a processor five times slower, 11 ms on eight spaces and 18 on forty, where a 120 Hz screen gives 8.3. So while the view moves, names, cards and the crayon of the free spaces are drawn from a picture made once, and made again only when it is shown much bigger or smaller, a few milliseconds a frame. As soon as it stops everything is drawn as it is: what one looks at is never a picture. They are got ready in the quiet moments, they are let go when the page is hidden, and they take 24 MB at most. Photos have none, because they are pictures already; tiles have none for their paper, because they are as big as the screen and drawing them costs less.

**A flight that goes nowhere is not a flight.** Letting go of a tile that is already in its place starts none: names would stay soft for as long as it lasts.

`npm run measure` gives the time per frame, ours and whole. If the whole stays under 8 ms and a real phone is still late, what is left is its graphics card: the next step is WebGL (PixiJS), and only `painter.ts` and the themes would change. `?speed` in the address says the same on the phone itself.
