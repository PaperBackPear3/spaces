# previews

Title and picture of a pasted link, so its card looks like a postcard. Each site implements `ports/preview.ts`.

- `youtube.ts`, `spotify.ts`, `wikipedia.ts`, `github.ts`, `vimeo.ts`, `soundcloud.ts`: one per site.
- `index.ts`: from an address to `{ title, picture? }`. It never fails: without an answer the card stays as it is.
- `ask.ts`: the only door to the network.
- `clipboard.ts`: the link, and its title, in what was copied. It asks nobody.
- `words.ts`: cleans the words that come from outside.

## Who is asked

**Only the site of the link that was pasted, only if it is registered here, once, by the person who pastes.** Whoever looks at the space receives the picture from the space, like a photo. A link to any other site asks nobody.

The site learns the IP address, the browser, and that this page was pasted in this app: browsers always say where a request comes from. It gets no cookies, so it is not told whose account it is. It gets only the id of the page: who shared the link, from which second, inside which list, stays here. A link with a private code in it is not asked at all.

The picture may come from another host of the same site, so each one lists its hosts, for the answers and for the pictures. `ask.ts` refuses any other, and refuses redirects: an answer cannot send us somewhere else. It also stops after 8 seconds, 64 KB of answer, 2 MB of picture, and takes no SVG.

**Why this way.** A page cannot read other sites, except those that allow it. A service that reads them for us would receive every link people paste, private ones included; a server of ours would have to be defended and paid attention to. These sites answer by themselves, with no key. Tried on 29 December 2026.

## Adding a site

1. It must answer a page of another site (`Access-Control-Allow-Origin`), for the answer **and** for the picture, with no key. Try it in a browser: many answer only `curl`.
2. Write `preview`: `null` for what is not a public page, and an address made from the id only. List its hosts.
3. Add one line in `composition.ts` for each domain, and its cases to `tests/unit/previews.test.ts`, with an answer copied from the real one.

What it cannot do: say that a picture is missing from GitHub (for a private or missing repository it draws its own logo), or follow short links (`spotify.link`, `on.soundcloud.com`), because only opening them tells where they go.
