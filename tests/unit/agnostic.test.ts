import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const SRC = new URL('../../src/', import.meta.url)
/** Where a storage may be named: its own folder, the file that chooses, what is told to people. */
const MAY = /^(storage\/|composition\.ts$|languages\/|ports\/language\.ts$|releases\.ts$|env\.d\.ts$)/
/** Still to be moved behind the port: the button that opens the storage's own page of who is in. Nothing is ever added here. */
const LEFT = ["$('inviteDrive')", 'words.inviteOnDrive']

test('no storage is named outside its own folder: the app works with any', () => {
  const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.ts') && !MAY.test(f))
  assert.ok(files.length > 20)
  const found = files.flatMap((f) => readFileSync(new URL(f, SRC), 'utf8').split('\n').flatMap((line, i) => {
    const rest = LEFT.reduce((l, x) => l.replaceAll(x, ''), line)
    return /drive|google|\bs3\b|dropbox|onedrive|icloud/i.test(rest) || /from '.*\/storage\/(?!README)/.test(rest) ? [`${f}:${i + 1}: ${line.trim().slice(0, 120)}`] : []
  }))
  assert.deepEqual(found, [])
})
