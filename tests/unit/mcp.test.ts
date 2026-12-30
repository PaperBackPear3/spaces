import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { arriving } from '../../src/content/arriving.ts'
import { linesOf } from '../../src/content/lines.ts'
import type { Obj } from '../../src/core/document.ts'
import './italian.ts'

const FILE = join(import.meta.dirname, '../../mcp/index.mjs')
/** Says those things to it, and gives back what it answers and the links it opens. */
async function talk(...said: readonly object[]) {
  const dir = await mkdtemp(join(tmpdir(), 'mcp-')), log = join(dir, 'opened'), p = spawn(process.execPath, [FILE], { cwd: dir, env: { ...process.env, SPACES_URL: 'http://localhost:1/', SPACES_OPEN: `${process.execPath} -e require("fs").appendFileSync("opened",process.argv[1]+"\\n")` } })
  let out = ''; p.stdout.on('data', (d) => { out += d }); p.stdin.end(said.map((m) => `${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`).join('')); await new Promise((ok) => p.on('close', ok))
  return { answers: out.trim().split('\n').map((l) => JSON.parse(l)), opened: (await readFile(log, 'utf8').catch(() => '')).split('\n').filter(Boolean), files: await readdir(dir) }
}
const call = (id: number, args: object) => ({ id, method: 'tools/call', params: { name: 'add', arguments: args } })

test('mcp: one tool, that only proposes', async () => {
  const { answers: [hello, tools, ...rest] } = await talk({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } }, { method: 'notifications/initialized' }, { id: 2, method: 'tools/list' })
  assert.equal(hello.result.serverInfo.name, 'spaces'); assert.deepEqual(tools.result.tools.map((t: { name: string }) => t.name), ['add']); assert.deepEqual(rest, [])
})
test('mcp: what it opens is what the app reads, and it leaves nothing behind', async () => {
  const lines = ['però: 100% & #due = "tre"', '$(touch danno); `x`'], { answers, opened, files } = await talk(call(1, { title: 'Prove 0.9.1', lines }), call(2, { title: 'una\nnota' }))
  assert.ok(answers.every((a) => !a.result.isError)); assert.equal(opened.length, 2); assert.ok(opened.every((l) => l.startsWith('http://localhost:1/#add='))); assert.deepEqual(files, ['opened'])
  const [a, b] = opened.map((l) => arriving(new URL(l).hash)!); assert.equal(a!['title'], 'Prove 0.9.1'); assert.deepEqual(linesOf({ id: 'l', ...a } as unknown as Obj).map((l) => l.text), lines); assert.deepEqual(b, { type: 'note', text: 'una\nnota' })
})
test('mcp: what is wrong is said, and opens nothing', async () => {
  const { answers, opened } = await talk(call(1, {}), call(2, { title: 'x', lines: 'y' }), call(3, { title: 'x', lines: Array(100).fill('y'.repeat(400)) }), { id: 4, method: 'resources/list' }, { id: 5, method: 'tools/call', params: { name: 'read' } })
  assert.deepEqual(answers.map((a) => a.result?.isError ?? a.error.code), [true, true, true, -32601, -32602]); assert.deepEqual(opened, [])
})
