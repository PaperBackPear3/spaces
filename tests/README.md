# tests

- `unit/`: the logic, without a browser. Under a second: `npm test`.
- `e2e/`: the real app in a browser, on a phone and a computer, and what depends on the size on five screens: `npm run e2e`.

Before a push, `npm run before` runs everything, many at once so that they fight for the processor: GitHub's computers are slow, and a test in a hurry fails only there. A test never looks at once at what comes from the device or the network: it waits for it (`expect.poll`).
- `../server/tests/`: our server, on Cloudflare's own runtime and with an invented Google: `npm --prefix server ci` once, then `npm --prefix server test`. The browser tests of the server and of the hands start it as well, so they need the first command too.
- `real/`: a page that checks the real Google Drive. A person has to tap: see its README.

**Why two.** Rules and merging have thousands of cases and need speed; gestures exist only in a browser. Each thing is tested in the cheapest place where it can really break.

## How a piece of work is delivered

1. Write a file in `tasks/` with the criteria, before the code. Each one names a test, or says `by hand`.
2. Write the tests and the code. Every bug found gets a test that fails without the fix.
3. Commit, then `npm run deliver -- <number>`. It runs everything on that commit and on the version before, and writes `.deliveries/<number>/report.md` with a picture for each criterion.

| Verdict          | Meaning                                                              |
| ---------------- | -------------------------------------------------------------------- |
| `REGRESSION`     | something that worked before does not work now: fix it first         |
| `FAILED`         | a criterion is not met, or has no test                               |
| `TO COMMIT`      | all green, but on files not in a commit: it proves nothing yet       |
| `NEEDS A PERSON` | the machine is done, the `by hand` criteria are left                 |
| `READY`          | everything is met                                                    |

**What never bends.** A test is not loosened, skipped or repeated to make it pass. After three red rounds in a row, stop and ask a person. A `by hand` criterion is ticked only by the person who tried it. Publishing is a decision of a person, not of a verdict.
