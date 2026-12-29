# readers

Whoever shows a file, on the whole screen and as a cover on the map. Each one implements `ports/viewer.ts`; the page around it is `ui/viewer.ts`. The choices are in [docs/files.md](../../docs/files.md).

- `media.ts`, `drawing.ts` (SVG), `text.ts`: what the browser reads by itself, with no library.
- `pdf.ts`, `photo.ts` (HEIC), `document.ts` (Word), `sheet.ts` (Excel, LibreOffice, CSV), `markdown.ts`, `archive.ts` (zip: only what is inside, by name): with a library each.
- `libraries.ts`: where those libraries are, and how they get to the room. `plain.ts`: makes them something the room can run.
- `unpack.ts`: opens what is zipped (Word and Excel are) within limits. `paint.ts`: a page already laid out, as a picture.
- `room.ts`: the closed room where a file is opened. `inside.ts`: the first thing that runs in there.
- `index.ts`: `show` a file, or make its `cover`.

**Nothing plays by itself.** Sounds and videos stay still and silent until somebody presses play, also when a file is opened again. No `play()`, no `autoplay`, not even without sound; the frames do not ask for that permission; a cover is one still picture. The play button is ours, because in Safari the one of the browser is a few pixels wide. The owner's rule.

## The closed room

**A file may come from somebody else, and a library that reads it may have a flaw.** So every file is opened as if its reader were already hostile: in a place where winning gives nothing.

- **An origin of its own** (`sandbox` without `allow-same-origin`): no saved data, no cookies, no page of the app.
- **No address at all** (the policy in `room.ts`): only what is already inside.
- **Two frames, one in the other.** A page can always leave for another address and take along what it has read, and its own policy does not stop it. The policy of the page around it does: that is all the outer frame is for.
- **One script starts by itself, ours**, recognised by its hash. A script, or an `onerror`, written in a file never runs. The reader is started by ours.
- **No WebRTC.** The policy does not cover it in any browser, so `inside.ts` removes it before anything else. A new frame would have it again, but no script starts in there.
- **Only pixels come out.** A cover is an `ImageBitmap`, and the picture that is saved is made outside.

`tests/e2e/files.e2e.mjs` puts a hostile reader in the real app and lets it try everything. Every line above was removed once, to see that test fail.

**What the room does not do.**
- **In Safari a hostile reader can still open a bare connection to an address** (`<link rel=preconnect>`): nothing is sent, but the name of the site is asked for. Chromium does not do it. Tried in WebKit 27.2.
- **It does not stop who never finishes.** A reader in an endless loop, or an SVG made to be enormous when drawn, stops nothing in Chrome on a computer, where the room is another process. In WebKit it stops the app until the page is reloaded; what is saved is safe, and nothing opens again by itself.

## The libraries

**Why any at all.** A format is decided by others and has a thousand odd cases: reading PDF alone is about 3 MB of source. They are the only thing in the app written by others, apart from the fonts.

| Library | Version | Licence | For | Received, compressed |
| --- | --- | --- | --- | --- |
| `pdfjs-dist` | 6.5.438 | Apache 2.0 | PDF | 693 KB |
| `libheif-js` | 1.23.7 | LGPL 3.0, like the `libheif` and `libde265` inside it | HEIC, only where the browser does not read it | 511 KB |
| `@e965/xlsx` | 0.20.3 | Apache 2.0 | Excel, LibreOffice, CSV | 157 KB |
| `docx-preview`, `jszip` | 0.4.1, 3.10.2 | Apache 2.0, MIT | Word | 48 KB |
| `marked`, `dompurify` | 18.4.4, 3.5.2 | MIT, Apache 2.0 | Markdown | 34 KB |
| `fflate` | 0.8.4 | MIT | Zip, and unpacking Word and Excel within limits | 13 KB |

- **Only when needed, only from our site.** `libraries.ts` is read when a file of that kind is opened or added. Built, they are in `libraries/`, out of the list of what is saved at the first opening; `public/sw.js` saves each at its first use.
- **Untouched.** They are copied as they are, each its own file: it can be compared with the published one, and replaced (the LGPL asks for it). Their licences are added to `licenses.txt` from the packages at every build, and are in the settings. What a package does not say, the pieces it has inside and where the source of the LGPL ones is, is written by hand in `public/licenses.txt`: `tests/unit/licences.test.ts` stops an update that leaves it behind.
- **`@e965/xlsx` and not `xlsx`.** SheetJS left npm: what is there, 0.18.5, has two serious known holes. This is their 0.20.3, published again by others, with a signed trace of where it was built.
- **pdf.js in its "legacy" build**, for phones a few years old. It is only made as a module, and a worker that is a module hangs in this room in Chromium: `plain.ts` turns it into a script.
- **Exact versions, and `npm audit` at every push.** If it stops the publishing: update that library alone, run `npm run deliver`, and look at a real file of that kind. If there is no fixed version yet, take its line out of `composition.ts`: those files can still be downloaded.

**Files from others, and libraries that trust them.**
- **What is long is done in a worker**, stopped after 30 seconds: `room.work`. The app answers in the meantime, also where the room is not another process.
- **Limits are checked before unpacking**, and again while doing it, because a zip can lie: 5,000 pieces, 120 MB in all, 30 MB of text. A document that defines its own abbreviations (`<!DOCTYPE`, one line can become gigabytes) is refused. Of a PDF only the pages near the screen exist, 3,000 at most, up to 12 megapixels each; of a sheet 20,000 rows and 200 columns; a photo is at most 60 megapixels.
- **Links do nothing**, except those to another point of the same file. **Pictures from outside** are not asked for: in Markdown there is their description. **Macros and embedded files** are thrown away before the library sees them; formulas show the last result saved, and are never calculated.
- **What cannot be read says so**, and can be downloaded. A library that did not arrive is said differently (`Away`): it is not the file's fault.

**What they do not do.** A PDF with a password does not open. One in Chinese or Japanese without its fonts inside may show blanks. In a PDF the text cannot be selected or searched. In Excel there are no colours, charts or pictures, and month names are in English. Old `.doc` and `.ppt` are not read.

## Adding a reader

1. Its endings in `core/kinds.ts`, its line in `composition.ts`.
2. `skill` is sent to the room **as text**: it cannot use anything written outside of it, imports included. Whatever it needs goes in `libraries` and is handed over by the app, so it works offline: `room.load` runs one in the page, `room.work` runs a job with some of them in a worker, and the job too is sent as text.
3. `show` ends when there is something to look at, and fails when there is not: then the file can be downloaded. `cover` draws at most `side` pixels, from as little of the file as possible.

**Why text, and not a file loaded by the room.** The room has no network, and the saved copy of the app does not serve it: whoever is in there can only be handed things.
