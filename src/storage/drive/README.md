# storage/drive

Google Drive as a shared storage, with no server of ours: only the page and Google. Setup is in [docs/google-drive.md](../../../docs/google-drive.md).

- `index.ts` entry · `session.ts` sign-in, token kept on the device for the hour it lives · `http.ts` requests and retries · `documents.ts` which file is which document · `pack.ts` many pictures in one file · `large.ts` big files, each by itself · `sharing.ts` invites · `browser.ts` everything that touches the browser or Google's scripts, replaceable in tests · `errors.ts` errors in words.

**Why this way.**

- **Only the `drive.file` permission.** The app sees only its own files. Asking for the whole Drive would scare people and would need a yearly security review.
- **Two files per space, no more.** With that permission every person must pick every file once, and picking a folder does not include what is inside. One file per picture would mean a pick per picture.
- **Big files each by themselves** (`large.ts`), because the pack is sent whole at every addition. They are sent in pieces of 8 MB, and exist only when the last one has arrived. Whoever is in the folder of the space opens them **in Drive's page**: the app sees only what a person has added or picked, so it cannot show the others'.
- **The folder of a shared space is written on its file** (label `folder`): a guest may add to it, but does not see it. Who made the space writes it, also for spaces shared before, at their next change.
- **`hold` puts a big file next to its space** when the space is moved, thrown away or brought back. It works from what the document says, so it also mends what was left halfway. **A card is never enough**, because anybody in a shared space can write one that names any file: `hold` gets only the files that my own map says I have put in that document (`src/map/big.ts`), moves only those labelled `big` and mine, and takes out of the bin only what went there with its space.
- **Drive's own page for sharing.** People already know it, and the app never handles the others' addresses. Mine is shown to me in the settings, and is not saved.
- **Labels on the file for who is here now.** The signs of who is in a space (`src/live`) are in the file's `appProperties`: they change one by one and never touch the document. That one person's labels are visible to the others still has to be seen on a real Drive.
- **Seldom, and little at a time.** Google gives 1,000,000 units a minute to everybody who uses the app *together*, not to each person ([limits](https://developers.google.com/workspace/drive/api/guides/limits), read on 2026-12-29: a list costs 100, a download 200, a change 50, looking at one file 5). So `PACE` in `index.ts` sends five seconds after the last change and at most every fifteen while somebody keeps writing, looks every fifteen seconds only at the space one is in, and asks for the whole list every three minutes. Whoever is in the same space sees a change within about twenty seconds, thirty at worst.
- **No conditional writes.** Drive has none, so two people can overwrite each other: `core/store.ts` merges and puts back what is missing.

**Not proven yet.** It passes its tests against a fake Drive written from the documentation. Real accounts, and above all the full-page picker used on iPhone, still have to be tried. When a person loses access to a space, the app keeps their copy and saves it as a private one.
