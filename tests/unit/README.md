# tests/unit

Node's own test runner, straight on the TypeScript files: nothing to install or configure.

- `storage-contract.ts`: what every storage must do. Run on each provider by `storage.test.ts`.
- `fake-drive.ts`: a Google Drive in memory, with people, permissions given file by file, limits and errors. Written from Google's documentation: it proves our logic, not their service.
- `games.test.ts`: rules every game must respect, then those of each one.
- `store.test.ts`: reading on demand, failures that stay where they are, no useless downloads.
- `images.test.ts`: pictures prepared as big as needed, within the memory budget.
- `stills.test.ts`: when a picture of a name is made again, for how long in one frame, and within how much memory.
- `session.test.ts`: signing in with one tap, whenever it comes.
- `around.test.ts`: where the actions go, on thousands of positions, and what counts as a throw.
- `live.test.ts`: people who come, move, go and drop off, on a pretend board and with pretend time (`live-fake.ts`), and on the fake Drive.
- `previews.test.ts`: what each site answers, and that no other host is ever asked.
- `releases.test.ts`: the version, its news and `package.json` agree.
- `calendar.test.ts`
- `lines.test.ts`: what is written on a day or in a list: order, days, people, two who change it at once, and what somebody else may have written.
- `outside.test.ts`: what the agenda knows of every space: which things say something, in what order, what is mine, what is kept aside, and what somebody else may have written.
- `arriving.test.ts`, `mcp.test.ts`: what a link brings, and the program in `mcp/` that writes one: what it answers, and that what it opens is what the app reads.
- `names.test.ts`: the actions are called in `docs/behaviour.md` as they are in the app.
- `languages.test.ts`: what the compiler cannot see in a translation. `italian.ts` chooses the language for the tests that read words.

**Why a fake at the level of requests.** Everything above it is the real code, so the same fake also serves the browser test with two people.
