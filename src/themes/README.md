# themes

What the map looks like. A look is a **recipe**: a few words, each the name of an ingredient; whoever uses the app can make their own. `pastel` is crayon on white paper, `cutouts` is coloured paper cut with scissors, `mosaic` is tiles of grit that fill the screen, `notebook` is labels on squared paper. One engine draws them all.

- `pastel.ts`, `mosaic.ts`, `cutouts.ts`, `notebook.ts`: the recipes one can choose.
- `ingredients.ts`: palettes, letters, ways of filling and of ending a space.
- `shapes.ts`: the shape of a space, from its seed. `hand.ts`: a shape drawn with a finger.
- `crayons.ts`: the ten colours as they are saved, without anything that draws: our server reads them too.
- `photo.ts`: ten crayons out of a picture.
- `color.ts`: lighter, heavier, and whether words can be read on it.
- `grain.ts`: how crayon, tempera and the other papers cover a space.
- `engine.ts`: from a recipe to something that implements `ports/theme.ts`, the dice, and the small pictures of the menu.

**Why this way.** A look is data and not code, so it can be saved on the map, travel with it, be given to one space only, be made by a person and taken by another. What arrives may come from a newer version or be broken: a value that is not known becomes the one of pastel, and the others still count.

**Colours are saved as they are in pastel, whatever the look.** The ten crayons and the sheets are like numbers, and `tint` gives each look's own version. So changing look changes nothing of what people have written, going back loses nothing, and who has an older version sees the usual colours. A colour that is not one of those stays as it is.

**The place gives the shape, the space gives what it is made of.** A space may have a look of its own (`theme` on the space itself, so everybody in it sees it; `by` says who gave it). Then its paper, its colours and its letters are those, but its edge is still the one of the look around it, or a round space would leave holes among tiles. So `space` is told both: whose colours, and `as` whose shape. What is inside follows, until something in there has its own. `wear` in `map/scene.ts` works this out once, after every change. Whoever wants another one only for oneself has it written on one's own map (`mine_<id>`, `theme`; `'around'` when for me it has none), and `plain` next to it hides the looks that others have given to what is in there. Older versions wrote only `plain`, and never `theme`: they still open as they were, and an older version that finds `theme` does not look at it.

**A card may have one too**, saved in the same way (`theme` and `by` on the card). Of a recipe a card shows its colours, its letters and how it ends; the rest is saved all the same, so it is one kind of data and not two. Without one it follows the space it is in, and goes on following it.

**The shape says three things at once:** where the line goes, what is touched, where the handle sits. They all ask `edge`, through `map/outline.ts`, so they cannot disagree. It comes from the identifier of the space: everybody sees the same one and nobody has to store it.

**Any ingredient goes with any other, and words can always be read.** Whoever composes a look must not have to think about it. So the engine makes the strokes of a colour lighter when words on them would have a contrast under 4.5 (`depth`), and the colours of a photo are made lighter until they can be read. The dice is stricter: it only throws edges that suit the paper.

**How the spaces are laid out is part of the look** (`layout`): free, one against the other, or with some air between. The look only says how wide the gap is (`tiles`); where each goes is up to `map/tiles.ts`. A recipe without it, saved before tiles existed, is free. The dice puts only squares in tiles: a cloud in a tile leaves holes at the corners.

**Whether one sees into a closed space is part of the look too** (`closed`): `inside` or `name`. A recipe without it shows only the name, as the map always did, and so does `pastel`. It could once be chosen for a single space apart from its look (`mine_<id>`, `closed`): it still counts where it is written, and choosing a look for that space takes its place.

**What a person draws or photographs becomes numbers.** The line drawn with a finger is kept as 72 distances from its middle, with the area of a circle: spaces keep their size, and touching, handle and outline work as with any shape. Of the photo only ten colours, the ink and the sheet are kept; the picture itself is not saved and goes nowhere. Both stay in the recipe while something else is in use, so that trying another shape does not lose them.

**What does not change with the look:** buttons, panels and boards of the games. Only the paper and the letters of the cards do, through `card`, `titleFont` and `textFont`.

The grain is one generated tile for each way of filling, tinted once per colour: no pictures to download. While zooming, two sizes of the grain fade into each other, otherwise the texture would jump. The letters are those that come with the app, or those the device already has: a look downloads nothing.

Light only, by choice: the paper is white, or nearly.

**Adding a look:** a recipe, a line in `composition.ts`, its name in every language. `tests/unit/looks.test.ts` and `tests/e2e/looks.e2e.mjs` try them one by one: add it to both lists. Words must have a contrast of at least 4.5 on every colour.

**Adding an ingredient:** its name in `ports/theme.ts`, what it is in `ingredients.ts` or `shapes.ts`, its name in every language. The menu shows it by itself.
