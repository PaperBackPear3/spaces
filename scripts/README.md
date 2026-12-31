# scripts

- `serve.mjs`: builds and serves the app as people get it, from the disk or from any commit. Used by the browser tests.
- `deliver.mjs`: tries a task, compares it with the version before, writes a report with pictures.
- `measure.mjs`: time per frame on a small and on a large map, with a slowed-down processor. It counts our code and, from the browser's own trace, the whole frame: letters are made after our code has finished, and looking only at our code once hid what made the map jerky.
- `before.mjs`: everything GitHub will do, done here first, with the browser tests crowded as they are there.
- `bench.mjs`: opening, entering, going out, writing, on a map full of photos, drawings and games. `--chrome` uses the graphics card. `REF=<commit>` measures an older version.
- `artifact.mjs`: the demo as a few files, for the preview on Claude.
- `trail.mjs`: how long what one does takes to be seen by the other, object by object, from what two real windows have written (`src/ui/trail.ts`).
- `card.mjs`: the picture that chats show for a link to the app, made of the tiles of the icon. Run it when the icon changes.
- `notes.mjs`: what is new in the current version, for the release on GitHub. With `all`, every version: `npm run changelog` writes `CHANGELOG.md` with it.

**Why this way.** Tests run on the built app and not on the development server, because that is what people get: the offline part exists only there. Plain Node scripts, so there is no tool to learn.
