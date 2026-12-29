// Prints the notes of the current version, for the release on GitHub.
import { releases } from '../src/releases.ts'

const { it, en } = releases[0].notes, list = (l) => l.map((n) => `- ${n}`).join('\n')
console.log(`${list(it)}\n\n---\n\n${list(en)}`)
