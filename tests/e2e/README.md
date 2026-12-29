# tests/e2e

Playwright on Chromium, on phone, flip, fold, tablet (touch) and computer (mouse).

- `hands.mjs`: the hands. Real touches, pinch included, and it **counts them**: `hands.within(2)` fails if an action starts to cost one tap more. It also fails on any error, browser dialog or request to other sites.
- `first-open`, `map`, `spaces`, `things`, `around`, `same`, `color`, `games`, `settings`, `language`: what a person can do.
- `keyboard`: writing and pasting on a computer, with no button.
- `postcards`: pasted links, with the sites played by the test. `company`: the other person in the example map.
- `independent`: spaces are read only when needed, and what breaks stops nothing else.
- `shared`: two people in two browsers on the same fake Drive.

**Why this way.** Few taps and no useless keyboard are promises of the product, so they are tested like any other. Tests start from `?demo`, or from the empty app. They read the map through `window.spaces.state()`, because a canvas has nothing to look for.

**What they cannot say.** This is not a real phone, and not Safari: the system's back gesture, the keyboard, the paste confirmation and smoothness have to be tried by hand.
