import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

// docs/behaviour.md is what we check the app against: it must not claim a test that is no longer there
test('behaviour: every test named in the list exists', () => {
  const at = (p: string) => new URL(`../../${p}`, import.meta.url)
  const code = readdirSync(at('tests/e2e')).filter((f) => f.endsWith('.mjs')).map((f) => readFileSync(at(`tests/e2e/${f}`), 'utf8')).join('\n')
  const named = [...readFileSync(at('docs/behaviour.md'), 'utf8').matchAll(/\[([a-z ]+: [^\]]+)\]/g)].map((m) => m[1]!)
  assert.ok(named.length > 20)
  assert.deepEqual(named.filter((n) => !code.includes(`test('${n}'`)), [])
})
