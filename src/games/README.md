# games

Small turn-based games: `tictactoe`, `connect4`, `dots`. Each implements `ports/game.ts`.

**Why this way.** A game is a function: moves in, board out. That makes it playable days apart, impossible to leave in a broken state (invalid moves are skipped, two people can write one at the same moment), and testable by the thousand in a few milliseconds. It draws on the same canvas as the map, so it zooms and pans with everything else, and weighs under 1 KB, downloaded the first time one is seen. Game engines would weigh more than the whole app.

**Adding one:** write `play`, `turn`, `result`, `hit`, `draw`; add its name to `languages/`, the game to `composition.ts` and to the list in `tests/unit/games.test.ts`, which already checks the rules that hold for every game. The card, the turns between people and "play again" come for free from `content/game-card.ts`.

Real-time games do not fit this port. If one comes, it deserves its own.
