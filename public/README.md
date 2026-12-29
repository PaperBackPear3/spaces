# public

Files copied as they are to the root of the site: icons, the manifest that makes the app installable, `card.jpg`, the picture chats show for a link to the app (made by `npm run card`), `licenses.txt`, the licences that must travel with the app, and `sw.js`, which opens it without a network.

**Why this way.** The worker is 30 lines written by hand instead of a library (Workbox) because there is a single rule: built files never change, so keep them all; the page may change, so ask the network first. The list of files comes from the build (`files.json`, see `vite.config.ts`), so even a game never opened before works offline.
