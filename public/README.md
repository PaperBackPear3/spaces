# public

Files copied as they are to the root of the site: icons (`icon-small.svg` is the middle of the others, for the browser's tab, where the whole pattern cannot be told), the manifest that makes the app installable, `card.jpg`, the picture chats show for a link to the app (made by `npm run card`), `licenses.txt`, the licences that must travel with the app, `privacy.html`, what leaves the device told to who uses the app (Google's sign-in page needs its address, so it opens without the app, and has both languages in it), `terms.html`, the terms, for the same reason, and `sw.js`, which opens it without a network.

**Why this way.** The worker is 40 lines written by hand instead of a library (Workbox) because there is a single rule: built files never change, so keep them all; the page may change, so ask the network first. The list of files comes from the build (`files.json`, see `vite.config.ts`), so even a game never opened before works offline.

**Except what reads PDF, Word and the like** (`libraries/`): over a megabyte that most people never need. Each is saved the first time it is used, in a place of its own that a new version of the app does not empty, and gives way only to a newer one of the same name.
