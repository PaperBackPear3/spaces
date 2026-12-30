# content

What can be put in a space. Each type implements `ports/content.ts`: how tall it is, how it is drawn, what a tap does, what can be done with it (`choices`).

- `basic.ts`: note, link, photo, file, drawing. Built in, so the first frame is complete.
- `calendar.ts`: everybody marks their own days. Loaded when needed.
- `game-card.ts`: the card around any game.
- `paper.ts`: the one card shape and text wrapping, shared by all.

A file keeps two references: `ref` is the file, `cover` its picture, made by who adds it (`src/readers`). Without a cover there is a sheet with the end of its name.

**Why this way.** The map does not know what it is drawing, so a new type touches nothing else. A type this version does not know is shown as such and never thrown away: somebody with a newer app may have put it there. A type may also say how it looks when it is seen small through a closed space (`glimpse`: a note shows fewer words, bigger) and what is enough to keep of it for that (`brief`: a drawing with fewer points); without them it is drawn as usual, only smaller. Text is wrapped once and remembered, because measuring text is the slowest thing a canvas does. Where to break a word is looked for from its start, and only as far as the lines one can see: a pasted key or a very long address must not stop the app.
