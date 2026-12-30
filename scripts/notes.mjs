// Prints the notes of the current version, for the release on GitHub. With `all`, those of every version: that is CHANGELOG.md.
import { releases } from '../src/releases.ts'

const list = (l) => l.map((n) => `- ${n}`).join('\n')
const every = (lang) => releases.map((r) => `## ${r.version} · ${r.date}\n\n${list(r.notes[lang])}`).join('\n\n')

const { it, en } = releases[0].notes
console.log(process.argv[2] === 'all'
  ? `<!-- Written by \`npm run changelog\` from src/releases.ts: change that, not this. -->\n\n# Novità\n\n[In English](#whats-new) · [apri l'app](https://paperbackpear3.github.io/spaces/)\n\n${every('it')}\n\n---\n\n# What's new\n\n${every('en')}`
  : `${list(it)}\n\n---\n\n${list(en)}`)
