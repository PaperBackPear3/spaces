# For whoever writes code here, person or not

- Read the README of the folder you touch: it says why it is made that way. If your change makes it false, change it too.
- Code, comments, names, files and commits in English. `docs/` and `tasks/` in Italian. Text shown in the app is never written in the code: it is in `src/languages`, in every language.
- Replaceable parts go behind `src/ports` and are named only in `src/composition.ts`.
- The minimum number of taps, no popups, keyboard only for writing, light look only.
- No new dependency at runtime without a reason written in a README. Nothing is sent to other sites, except Google when a person connects Drive, and the site of a link that a person pastes when it is one of those in `src/previews`: once, without cookies, only from who pastes it. People's devices never connect to each other, because that would tell their internet address: who is in a shared space is written on that space, on Drive (`src/live`).
- Work is delivered as `tests/README.md` says: criteria first, `npm run deliver`, never loosen a test.
- Public repository: no secrets, no real people's data.
