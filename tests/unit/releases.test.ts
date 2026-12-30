import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { releases } from '../../src/releases.ts'

const parts = (v: string) => v.split('.').map(Number)

test('releases: the newest is the version of the app', () => {
  const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }
  assert.equal(releases[0]!.version, version)
})

test('releases: each one is complete, and they go from the newest to the oldest', () => {
  for (const [i, r] of releases.entries()) {
    assert.match(r.version, /^\d+\.\d+\.\d+$/); assert.match(r.date, /^\d{4}-\d{2}-\d{2}$/)
    assert.ok(r.notes.it.length > 0); assert.equal(r.notes.it.length, r.notes.en.length, 'the same news in both languages')
    const next = releases[i + 1]
    if (next) { const [a, b] = [parts(r.version), parts(next.version)]; const d = a.findIndex((n, k) => n !== b[k]); assert.ok(d >= 0 && a[d]! > b[d]!); assert.ok(r.date >= next.date) }
  }
})

test('releases: the changelog says the same as the settings', () => {
  const said = execFileSync(process.execPath, ['scripts/notes.mjs', 'all'], { encoding: 'utf8' })
  assert.equal(readFileSync('CHANGELOG.md', 'utf8'), said, 'npm run changelog')
})
