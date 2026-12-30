# ui

The few buttons and panels that float over the map: helpers (`dom.ts`), profile and settings (`settings.ts`), styles. The page itself is `index.html`, without words: it says which ones go where, and `fillPage` puts them in.

`around.ts` places the round buttons: around what is chosen, or around a point of the map for what can be put there. `look.ts` is what the pencil opens: the looks as small pictures of the map, and what each is made of; it only knows recipes, and `themes` draws them. `pick.ts` lets something be picked up from a page that scrolls (the dump). `undo.ts` keeps every change within reach for thirty seconds: that is what makes throwing something off the screen a fair way to delete it. `sending.ts` tells how far a big file is. `viewer.ts` is the page with a file on it: it builds itself when opened, so nothing of it is loaded before. `icons.ts` has every drawing on the buttons. `hands.ts` puts the others' hands over the map and under the buttons: they are not drawn on it, so when they move the map is not drawn again, and no touch ever lands on them.

`pins.ts` is the row of the spaces kept at hand, and `row.ts` where each circle is, a calculation with no page in it. The circles are little pictures of their own, so the row grows and moves without drawing the map again. It behaves like a dock because people know it: small, and bigger around the pointer, which always stays on the circle it was on. With something in the hand, what a point means does not depend on what is moving: a circle one is aiming at never runs away.

`panes.ts` is the titles of the panes when several spaces are on the screen, and `frames.ts` how they share it, a calculation with no page in it: the one in use takes the most, and nobody changes place when another one grows, or one would have to look for them again. The titles are above the panes, never over what is in them.

`writer.ts` is where one writes on the map. With a mouse it is over the note itself. With a finger it is a sheet on top of the keyboard, because on a phone the keyboard takes half of the screen and a note can be anywhere, small or slanted: writing there is always the same place and the same size, and the map does not have to come to the field. The sheet is of the paper of what is being written, which is outlined on the map. It follows `visualViewport`, counted from the top: at the bottom some browsers count the keyboard and some do not. A keyboard says it is there only once it is up, so the sheet remembers how tall it was and waits for it there.

`speed.ts` is the small reading of how fast the map moves, only with `?speed` in the address and loaded only then. It stays on the screen: nothing is kept and nothing is sent. A tap goes from the way the map is drawn now to the way it was drawn before, so a person can feel the difference on their own phone.

**The same rules for everything on screen.** Hold or right click: what can be done, four at most (five for a space that can be shared), the main one first and Delete last. Two taps: the main one. Drag: move. Throw: delete. Handle: bigger. A new kind of thing only says its own choices; the rest comes by itself.

**Three shapes.** Round is something to do, a pill is words or a place to write them, a rounded square is a sheet or a panel. What is chosen is outlined in coral, on the map and in the dump.

**Why this way.** There are about a dozen buttons, and most of the interface is the map. Plain HTML keeps the download small and gives keyboard and screen readers for free. If panels multiply, Preact can come in here without touching the rest.

**Rules.** No popup asks before acting: do it, then offer to undo it. The keyboard opens only when there is something to write. Every button is at least 44 pixels. The profile is always in the same corner, at any depth. The tests in `tests/e2e` check all four.
