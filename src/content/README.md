# content

What can be put in a space. Each type implements `ports/content.ts`: how tall it is, how it is drawn, what a tap does, what can be done with it (`choices`).

- `basic.ts`: note, link, photo, file, drawing. Built in, so the first frame is complete.
- `calendar.ts`: what is on each day, and who is free. Loaded when needed.
- `todo.ts`: a list of things to do. Loaded when needed.
- `arriving.ts`: what a link brings after the `#`, as a note or a list. Text of anybody, within limits.
- `lines.ts`: what is written on a day or in a list, with no screen in it: how a line is kept, its day, whether it is late, who is on it. Whoever shows lines reads them from here.
- `game-card.ts`: the card around any game.
- `paper.ts`: the one card shape and text wrapping, shared by all.

A file keeps two references: `ref` is the file, `cover` its picture, made by who adds it (`src/readers`). Without a cover there is a sheet with the end of its name. Some storages open the pictures of a space to a person only when asked: until then a type says which picture it shows and how far down it goes (`picture`), draws a button there (`Env.asks`), and the app takes the tap.

**Why this way.** The map does not know what it is drawing, so a new type touches nothing else. A type this version does not know is shown as such and never thrown away: somebody with a newer app may have put it there. A type may also say how it looks when it is seen small through a closed space (`glimpse`: a note shows fewer words, bigger) and what is enough to keep of it for that (`brief`: a drawing with fewer points); without them it is drawn as usual, only smaller. Text is wrapped once and remembered, because measuring text is the slowest thing a canvas does. Where to break a word is looked for from its start, and only as far as the lines one can see: a pasted key or a very long address must not stop the app.

**Lines.** A line is not a thing of its own on the map: it is some fields of the card it was written on, one for its words, one for its tick, one for its day, one for its place, one for each person on it. So two people who change different parts of it both have their way, and a version of the app that knows nothing of lines moves, copies and deletes them with their card. A calendar shows the lines with a day of every card beside it (`Env.beside`) and writes a tick where the line is: there is one of each, never a copy. What is read may have been written by anybody, so lengths, days and numbers are checked in `linesOf`, once until the card changes.

**What is told outside the card.** A type may have things worth knowing from everywhere: what is to be done, what is on a day, a match that waits for me. It says them with `outside`, ticks them with `settle`, and with `reveal` shows them when one gets there: a calendar turns to the month and opens the day. The agenda (`src/ui/agenda.ts`) knows no type by name: a new one that says something is in it without touching anything else. They say only what still has to be done or to come, because what is over is on the card for whoever wants it.
