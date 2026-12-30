# languages

Everything the app says: `it.ts` and `en.ts`. Each implements `ports/language.ts`. `example.it.ts` and `example.en.ts` hold what is written in the example map, loaded only by who opens it, or the map one practises on (`storage/practice.ts`), which takes a name and a note from there.

**Why this way.** No text for people is written in the code. Whoever has to say something reads `words.something` from `core/words.ts` at the moment of showing it, so the language changes at once, without a reload. A text that changes with a number or a name is a function: each language puts it where its grammar wants. `ports/language.ts` lists every text, so the compiler says which ones are missing: a translation library would only find out while running. Both languages are built in, about 3 KB each once compressed, because changing language must work offline.

The app opens in the browser's language, or in English when it has none of ours. The choice made in the settings stays on the device.

**Adding a text:** a line in `ports/language.ts`, then one in each language. In `index.html` it is asked for by name: `data-text`, `data-label` (screen readers), `data-title`, `data-hint` (empty fields).

**Adding a language:** copy `en.ts` and `example.en.ts`, translate, add it to `languages` in `composition.ts` and to the list in `tests/unit/languages.test.ts`.

**What stays as it was written.** What people write, the example map until it is opened again, and the names of files already on Drive. The description in `index.html` is in Italian: search engines read it before any language is chosen.
