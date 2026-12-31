# tests/e2e

Playwright on Chromium. Every test runs on phone (touch) and computer (mouse). Those tagged `@layout` run on flip, fold and tablet too: a test that looks at where things are on the screen, or whether they fit, takes the tag.

- `hands.mjs`: the hands. Real touches, pinch included, and it **counts them**: `hands.within(2)` fails if an action starts to cost one tap more. It also fails on any error, browser dialog or request to other sites.
- `first-open`, `map`, `spaces`, `things`, `around`, `same`, `color`, `games`, `days`, `settings`, `language`: what a person can do.
- `learn`: how it works, by doing: the map to practise on, every thing to do done with real gestures where the finger shows it, the little joy when it is done, and the ways out.
- `agents`: Claude, or another agent, in one's spaces through our server: the address, the page where one says yes, and what it adds that appears by itself.
- `arriving`: something a link brings: it waits, one tap puts it there, and whoever wrote the link can do nothing else.
- `agenda`: what to do from every space, and the way to each thing.
- `files`: covers, files on the whole screen, and what a hostile reader tries to do in its room. `listener.mjs` is the site it tries to reach, `samples.mjs` makes the files.
- `speed`: what makes the map light while it moves, counted and not timed, because a busy computer has no fair clock; and that once still it is the same as ever.
- `keyboard`: writing and pasting on a computer, with no button.
- `postcards`: pasted links, with the sites played by the test. `company`: the other person in the example map.
- `independent`: spaces are read only when needed, and what breaks stops nothing else.
- `shared`: two people in two browsers on the same fake Drive.
- `server`, `hands` (`.e2e`): the same, with our real server started for each test and an invented Google (`served.mjs`). They open a second build of the app, made with the address of a server. They need `npm --prefix server ci` once.

**Why this way.** Few taps and no useless keyboard are promises of the product, so they are tested like any other. Tests start from `?demo`, or from the empty app. They read the map through `window.spaces.state()`, because a canvas has nothing to look for.

**Why not everything on five screens.** They are sizes of the same browser, not devices: a gesture that breaks with a finger breaks on the phone too. The time goes where a size can really make a difference.

**What they cannot say.** This is not a real phone, and not Safari: the system's back gesture, the keyboard, the paste confirmation and smoothness have to be tried by hand.
