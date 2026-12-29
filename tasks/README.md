# tasks

One file per piece of work: why it is done, and the criteria that say when it is finished. It plays the part of a ticket, without a ticket system: two people do not need one, and here it is versioned together with the code.

Each criterion points to the exact name of a test in `tests/e2e`, or says `by hand` when only a person can judge. `npm run deliver -- 002` reads them and writes a report. Start from [_template.md](_template.md) and write the criteria **before** the code, otherwise they end up describing what was done instead of what was needed.

The text is in Italian because it is about people using the app; code and test names are in English.
