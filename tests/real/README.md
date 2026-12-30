# real

`drive.html` + `drive.ts`: whether Google Drive really behaves as `src/storage/drive` believes. The pretend Drive of the other tests proves our side of the story, this one Google's.

With `npm run dev` running, open `http://localhost:5173/tests/real/drive.html` and tap. A person has to choose the account, one of the testers of the development project; the rest goes by itself. The second button tries sharing, and needs two taps: one for each account. The third asks whether a link can be enough by itself: it opens an invented space to whoever has the link, reads it without signing in, and closes it again. For this the key of the project must be allowed to use the Google Drive API, not only the Picker. The fourth (`times.ts`) measures: how long asking, writing and reading take, and whether Google says the sum of what is inside, which `documents.ts` relies on to read faster. One account, about a minute.

**It touches only what it makes.** Every document has a new id, the others are only counted, and at the end its files go to the bin of Drive. The results are written in `.deliveries/real-drive.json`, without addresses nor tokens.

**Why not automatic.** Google's sign-in is for people: no password is ever given to a test.
