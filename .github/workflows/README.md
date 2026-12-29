# .github/workflows

One workflow, `publish.yml`. At every push it checks types, logic and gestures. On `main`, when the version in `package.json` has no tag yet and everything is green, it also publishes the site on GitHub Pages, tags the commit and writes the release from `src/releases.ts`.

It stops when something that reaches people (`dependencies`, not `devDependencies`) has a serious known hole: what to do then is in [src/readers](../../src/readers/README.md).

**Why this way.** One workflow and not two, so that what is published is exactly what was tested. The version number is the only switch: nobody has to remember a second step, and an ordinary push never changes the site. How to make a release is in [docs/releases.md](../../docs/releases.md).
