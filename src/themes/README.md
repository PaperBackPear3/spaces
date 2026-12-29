# themes

What the map looks like. A look is a **recipe**: five words, each the name of an ingredient. `pastel` is crayon on white paper, `cutouts` is coloured paper cut with scissors. One engine draws them all.

- `pastel.ts`, `cutouts.ts`: the recipes one can choose.
- `ingredients.ts`: palettes, letters, ways of filling and of ending a space.
- `shapes.ts`: the shape of a space, from its seed.
- `grain.ts`: how crayon and tempera cover the paper.
- `engine.ts`: from a recipe to something that implements `ports/theme.ts`.

**Why this way.** A look is data and not code, so it can be saved on the map, travel with it, and one day be made by a person and lent to another. What arrives may come from a newer version or be broken: a value that is not known becomes the one of pastel, and the others still count.

**Colours are saved as they are in pastel, whatever the look.** The ten crayons and the sheets are like numbers, and `tint` gives each look's own version. So changing look changes nothing of what people have written, going back loses nothing, and who has an older version sees the usual colours. A colour that is not one of those stays as it is.

**The shape says three things at once:** where the line goes, what is touched, where the handle sits. They all ask `edge`, through `map/outline.ts`, so they cannot disagree. It comes from the identifier of the space: everybody sees the same one and nobody has to store it.

**What does not change with the look:** buttons, panels and boards of the games. Only the paper and the letters of the cards do, through `card`, `titleFont` and `textFont`.

The grain is one generated tile for each way of filling, tinted once per colour: no pictures to download. While zooming, two sizes of the grain fade into each other, otherwise the texture would jump. The letters are those that come with the app, or those the device already has: a look downloads nothing.

Light only, by choice: the paper is white, or nearly.

**Adding a look:** a recipe, a line in `composition.ts`, its name in every language. `tests/unit/looks.test.ts` and `tests/e2e/looks.e2e.mjs` try them one by one: add it to both lists. Words must have a contrast of at least 4.5 on every colour.
