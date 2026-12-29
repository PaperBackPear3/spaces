# storage

Where data lives. Each provider implements `ports/storage.ts`.

- `local.ts`: IndexedDB, on the device. Always in use.
- `memory.ts`: forgets everything. For tests.
- `demo.ts`: an invented map on top of `memory`, opened with `?demo`.
- `pretend.ts`: a far storage that is not there, so that the example map can show how connecting, syncing and room used look.
- `drive/`: Google Drive, optional. `viewer.ts` reads spaces open to whoever has the link: it uses the key of the site, not an account, so opening such a link asks Google for those files even when Drive is not connected. It happens only on a device that has opened one.

**Why this way.** The app always works on the near storage and never waits for the far one, so it opens instantly and works offline whatever the provider is.

**Adding one** (our own server, OneDrive…): implement the interface, make it pass `tests/unit/storage-contract.ts`, add one line in `composition.ts`. The contract tests are what "drop-in" means here: if they pass, the app does not notice the difference.
