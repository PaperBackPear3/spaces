# games

Small turn-based games: `tictactoe`, `connect4`, `dots`. Each implements `ports/game.ts`.

**Why this way.** A game is a function: moves in, board out. That makes it playable days apart, impossible to leave in a broken state (invalid moves are skipped, two people can write one at the same moment), and testable by the thousand in a few milliseconds. It draws on the same canvas as the map, so it zooms and pans with everything else, and weighs under 1 KB, downloaded the first time one is seen. Game engines would weigh more than the whole app.

**Adding one:** write `play`, `turn`, `result`, `hit`, `draw`; add its name to `languages/`, the game to `composition.ts` and to the list in `tests/unit/games.test.ts`, which already checks the rules that hold for every game. The card, the turns between people and "play again" come for free from `content/game-card.ts`.

**Whose seat it is** is written with what the storage calls that person (`mine` in `ports/content.ts`), never with an identifier made by the app: that one lives in the map, and a map can be copied. While it is not known who is here (just opened, no network), a taken seat stays taken.

## More than two players, and cards

Not supported yet: `Player` is `0 | 1`, and `content/game-card.ts` gives out two seats. A space can already have any number of people, and saved matches do not stand in the way: moves are numbered and each seat is a field of its own (`s<match>_<seat>`), so a third seat is one more field. A card game such as UNO needs:

- **a number of seats** decided by the game or when the match starts, and a colour and a mark for each;
- **a seed** saved with the match, so that everybody rebuilds the same shuffled deck from the same moves;
- **who is looking**, passed to `draw` and `hit`, to show only one's own hand.

A hand would be hidden on the screen, not in the data: everybody in the space can read the document. Fine among friends; a real secret needs encryption or a server.

An activity that is not a match (a poll, a shared list) is a `Content`, like the calendar, which already works for any number of people.

Real-time games do not fit this port. If one comes, it deserves its own.
