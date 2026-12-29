# ui

The few buttons and panels that float over the map: helpers (`dom.ts`), profile and settings (`settings.ts`), styles. The page itself is `index.html`, without words: it says which ones go where, and `fillPage` puts them in.

`around.ts` puts what can be done with a thing around the thing itself, `undo.ts` keeps what was deleted within reach for thirty seconds: that is what makes throwing something off the screen a fair way to delete it.

**Why this way.** There are about a dozen buttons, and most of the interface is the map. Plain HTML keeps the download small and gives keyboard and screen readers for free. If panels multiply, Preact can come in here without touching the rest.

**Rules.** No popup asks before acting: do it, then offer to undo it. The keyboard opens only when there is something to write. Every button is at least 44 pixels. The profile is always in the same corner, at any depth. The tests in `tests/e2e` check all four.
