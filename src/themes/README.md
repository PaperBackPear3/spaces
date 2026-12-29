# themes

What the app looks like. One for now, `pastel`: crayon on white paper. A theme gives colours, fonts, the shape of a space and how it is filled; it implements `ports/theme.ts`.

**Why this way.** The rest of the app never writes a colour by hand, so another look is another file. The crayon grain is one generated tile, tinted once per colour: no pictures to download. While zooming, two sizes of the grain fade into each other, otherwise the texture would jump. The edge of a space comes from its identifier, so everybody sees the same shape and nobody has to store it.

Light only, by choice: the paper is white.
