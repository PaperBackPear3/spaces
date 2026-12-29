# core

The part with no screen and no network.

- `document.ts`: objects made of fields; for each field the last write wins. Merging is the same in any order and any number of times.
- `store.ts`: documents in memory, saved on the device at once, aligned with a far storage when there is one.
- `watch.ts`: spaces of others seen through a link. The copy here follows theirs; the store refuses to change it (`sealed`) and never sends it to the far storage.
- `registry.ts`: a list of providers loaded on demand.
- `backup.ts`: everything in one file, and back.
- `words.ts`: the language in use, and what it says.

**Why this way.** Two people write at the same time, offline, on a storage (Drive) that cannot refuse an outdated write. Since a merge can be repeated without harm, a lost write simply comes back at the next round, and any dumb storage is enough. Libraries for shared editing (CRDT, such as Yjs or Automerge) also solve two people typing in the same sentence; here a note belongs to whoever wrote it last, and 20 lines do the job.

**Only what is needed, each on its own.** `open` reads the map and learns which other documents exist; each is read once, when somebody calls `load`. A document that cannot be read or sent is reported and skipped; three refusals in a row mean the network is down, and the round ends there. Saving on the device and sending to the far storage are two separate queues, so a slow network never delays a save. What is already aligned is remembered in `notes` (`localStorage`), so opening the app does not download everything again; the note is dropped *before* saving a change, so a page closed halfway only costs one more check.

**Things to know.** Deleting is a field too (`_deleted`), so it can be undone and it travels like any change. Old deletions are never purged yet: documents only grow. What two people can both add (moves, calendar marks) gets one field each, so nobody overwrites anybody.
