# live

Who else is in the shared space, now, with their name. It implements `ports/live.ts`.

- `index.ts` signs on a board · `demo.ts` a pretend friend for the example map, who sends nothing to anybody.

**Why this way.** Whoever is in the space leaves a sign on it and reads those of the others, every ten seconds. Everything goes through Drive: two devices never talk to each other, so nobody can learn somebody else's internet address (decision of the owner, 2026-12-29).

- **On the labels of the file, not in the document.** Everybody in the space can already read and write that file. Labels (`appProperties`) change one by one, so nobody overwrites anybody, and they can be taken away. In the document each sign would mean sending the whole space again, and a field left there for ever.
- **Clocks may be wrong.** A sign counts as fresh when it changes, by the clock of who reads it. The time written on it is used only the first time it is seen.

**What leaves this device.** To Drive, on the file of the space: the person's id and the time. It is taken away on leaving; if the device disappears without a word, the others stop showing it after two and a half minutes and whoever comes later wipes it.

**What was there before.** The others' hands moving live, straight from browser to browser (WebRTC): it worked, but a connection like that tells each side the internet address of the other. It was never online. The code is in commit `49b45f4`. Now the hands go through a server of ours and live in `src/hands`; the names stay here, so they are there also without the server.

**Limits.** How many signs fit is for the storage to say (`room` of the board): 28 on Drive, and who comes after them sees the others without being seen. Who can only read the file cannot leave a sign. **Not proven yet:** that Google shows the labels written by one person to the others.
