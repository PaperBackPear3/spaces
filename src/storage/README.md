# storage

Where data lives. Each provider implements `ports/storage.ts`.

- `local.ts`: IndexedDB, on the device. Always in use.
- `memory.ts`: forgets everything. For tests.
- `demo.ts`: an invented map on top of `memory`, opened with `?demo`.
- `practice.ts`: the map one practises on to learn how the app works (`?learn`), on top of `memory`: as each step of `ui/tutorial.ts` finds it.
- `pretend.ts`: a far storage that is not there, so that the example map can show how connecting, syncing and room used look.
- `drive/`: Google Drive, optional. `viewer.ts` reads spaces open to whoever has the link: it uses the key of the site, not an account, so opening such a link asks Google for those files even when Drive is not connected. It happens only on a device that has opened one.

**Why this way.** The app always works on the near storage and never waits for the far one, so it opens instantly and works offline whatever the provider is.

**The app does not know which one it is** (rule of the owner, 2026-12-29). Drive is the first, not the only one: a person must be able to attach their own. Whatever is special about a storage it says itself, in the port:

| Optional part | What it says | Without it |
| --- | --- | --- |
| `pace` | how often it likes to be saved to and looked at | a calm pace, the same for all |
| `version` | the version of one document, for little | every look asks for the whole list, and every save reads first |
| `large` | it keeps files too big for a device, and has a page to see them | those are refused, and the app says the limit |
| `ties` | a document is found by what is written on a file, which others may change | the storage itself knows which file is which |
| `photos` | the photos and files of a document are opened to a person apart from it: whether they are still to be asked for, and asking for them | they are simply there, and the button does not exist |
| `sharing`, `board` | that people can be let in, and see who is there | the buttons are not shown |
| `signOut` | it can forget whose it is on this device | the app only stops using it, and empties the device all the same |
| `door` | it has accounts: it tells an opaque id of who comes in, and asks nothing for them until the app says yes | there is only one account, always the same. **A storage with accounts must have it**, or what is of one ends up with another |
| `account`, `sizes`, `used` | whose it is, how much room is taken | the settings do not say it |

**Emptying is only for the device.** `empty` takes everything away at once, and only `local.ts` and `memory.ts` have it: a far storage must not, so that no mistake in the app can ever empty one. How the app makes sure that everything is over there first is in `core/store.ts` (`onlyHere`).

**Whose it is, on the device** (`label`). One text, in the same database as the documents, so it goes away with them. It lies among the files, under a name no file can have: a place of its own would need a new version of the database, and an app of before, still open or put back, could not open it any more. Every read and write also looks, in the same transaction, at how many times everything went away: a tab that knew the things of before gets an error instead of those of somebody else.

**Adding one** (S3, our own server, OneDrive…): implement the interface, make it pass `tests/unit/storage-contract.ts`, add one line in `composition.ts`. The contract tests are what "drop-in" means here: if they pass, the app does not notice the difference.
