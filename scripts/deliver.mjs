// npm run deliver -- 001 [--base <commit>]
// Tries a task: criteria, comparison with the base, evidence. It gives a verdict, it does not decide: a person does.
import { execFileSync, spawn } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { relative, resolve } from 'node:path'

const [id, ...rest] = process.argv.slice(2)
const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return '' } }
const quit = (m, c = 3) => { console.error(m); process.exit(c) }

const file = id && readdirSync('tasks').find((f) => f.startsWith(`${id}-`) && f.endsWith('.md'))
if (!file) quit('Usage: npm run deliver -- <task number>, for example 001')

// --- criteria: "- [ ] text → `test name`" or "- [ ] text → by hand: where" ---
const criteria = (readFileSync(`tasks/${file}`, 'utf8').split(/^## Criteri\s*$/m)[1] ?? '').split(/^## /m)[0].split('\n').filter((r) => r.startsWith('- [')).map((r) => {
  const [what, how = ''] = r.slice(6).split('→').map((s) => s.trim())
  return { what, done: r[3] === 'x', byHand: how.startsWith('by hand') ? how : null, tests: [...how.matchAll(/`([^`]+)`/g)].map((m) => m[1]) }
})
if (!criteria.length) quit(`tasks/${file}: no criteria. They are written before the code.`)

// --- what is tried, and against what ---
const head = git('rev-parse', 'HEAD'), dirty = !head || git('status', '--porcelain') !== ''
const i = rest.indexOf('--base'), fork = head && git('merge-base', 'main', 'HEAD')
let base = i >= 0 ? git('rev-parse', '--verify', `${rest[i + 1]}^{commit}`) : fork === head ? (dirty ? head : git('rev-parse', 'HEAD~1')) : fork
if (i >= 0 && !base) quit(`unknown base: ${rest[i + 1]}`)
if (base && !git('ls-tree', base, 'vite.config.ts')) base = '' // older than the app itself

const folder = `.deliveries/${id}`, rounds = `${folder}/rounds.jsonl`
mkdirSync(folder, { recursive: true })
const freePort = () => new Promise((ok) => { const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)) }) })

try { execFileSync('npm', ['test'], { stdio: 'pipe' }) } catch (e) { console.error(String(e.stdout).slice(-3000)); quit('The logic tests fail: fix those first.', 1) }

async function round(name, ref) {
  const output = `${folder}/${name}`, results = resolve(`${folder}/${name}.json`), port = await freePort()
  rmSync(output, { recursive: true, force: true }); rmSync(results, { force: true })
  await new Promise((ok) => spawn('npx', ['playwright', 'test'], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, PORT: String(port), REF: ref, OUTPUT: output, RESULTS: results } }).on('close', ok))
  for (const d of ['.build', '.source']) for (const p of [port, port + 1]) rmSync(`.deliveries/${d}-${p}`, { recursive: true, force: true })
  if (!existsSync(results)) quit(`the tests (${name}) did not start`)
  const cases = new Map(), dig = (s) => { s.suites?.forEach(dig); s.specs?.forEach((c) => c.tests.forEach((t) => {
    if (t.expectedStatus === 'skipped') return // not made for this screen, as the mouse on a phone: it says nothing, good or bad
    const r = t.results.at(-1)
    cases.set(`${c.title}|${t.projectName}`, { test: c.title, screen: t.projectName, ok: r?.status === 'passed', error: (r?.error?.message ?? '').replace(/\u001b\[\d+m/g, '').split('\n')[0], shot: r?.attachments.find((a) => a.contentType === 'image/png')?.path })
  })) }
  const data = JSON.parse(readFileSync(results, 'utf8')); data.suites.forEach(dig)
  if (data.errors?.length) quit(`the tests (${name}) have an error: ${data.errors[0].message}`)
  if (!cases.size) quit(`no tests found (${name})`)
  return cases
}

console.log(`Task ${id}: trying ${dirty ? 'the files on disk (not in a commit yet)' : head.slice(0, 8)}, base ${base ? base.slice(0, 8) : 'none'}`)
// One after the other: together they would steal the processor from each other and gestures would lose their timing.
const now = await round('now', ''), before = base ? await round('before', base) : null

// --- judgement ---
const rows = [...now.entries()].map(([k, r]) => {
  const b = before?.get(k)
  return { ...r, before: b, kind: !b ? '–' : b.ok && r.ok ? 'same' : b.ok ? 'REGRESSION' : r.ok ? 'new or fixed' : 'already broken' }
})
const judged = criteria.map((c) => {
  if (c.byHand) return { ...c, state: c.done ? 'ok, tried by a person' : 'to try by hand' }
  const missing = c.tests.filter((t) => !rows.some((r) => r.test === t)), broken = rows.filter((r) => c.tests.includes(r.test) && !r.ok)
  return { ...c, state: !c.tests.length ? 'NO TEST' : missing.length ? `NO SUCH TEST: ${missing.join(', ')}` : broken.length ? `FAILED on ${[...new Set(broken.map((r) => r.screen))].join(', ')}` : 'ok' }
})
const broken = rows.filter((r) => !r.ok), regressions = rows.filter((r) => r.kind === 'REGRESSION')
const verdict = regressions.length ? 'REGRESSION' : broken.length || judged.some((c) => /^(NO |FAILED)/.test(c.state)) ? 'FAILED' : dirty ? 'TO COMMIT' : judged.some((c) => c.state === 'to try by hand') ? 'NEEDS A PERSON' : 'READY'
const red = ['REGRESSION', 'FAILED'].includes(verdict)

// --- three red rounds in a row: stop and ask ---
appendFileSync(rounds, JSON.stringify({ at: new Date().toISOString(), commit: head || null, dirty, verdict }) + '\n')
const history = readFileSync(rounds, 'utf8').trim().split('\n').map((r) => JSON.parse(r)).reverse()
const n = history.findIndex((g) => !['REGRESSION', 'FAILED'].includes(g.verdict)), reds = n < 0 ? history.length : n

const shot = (r) => (r?.shot ? `[picture](${encodeURI(relative(folder, r.shot))})` : '')
const clean = (s) => s.replaceAll('|', '\\|')
writeFileSync(`${folder}/report.md`, `# Delivery ${id}: ${verdict}

- Task: \`tasks/${file}\`
- Tried: ${dirty ? '**files not in a commit yet** (a delivery counts only on a commit)' : `\`${head}\``}
- Base: ${base ? `\`${base}\`` : 'none, this is the first round'}
- Tests: ${rows.length - broken.length} of ${rows.length} passed, on ${new Set(rows.map((r) => r.screen)).size} screens
${reds ? `- Red rounds in a row: ${reds} of 3\n` : ''}
## Criteria

| Criterion | Outcome | Evidence |
| --- | --- | --- |
${judged.map((c) => `| ${clean(c.what)} | ${c.state} | ${c.byHand ?? rows.filter((r) => c.tests.includes(r.test)).map((r) => `${r.screen} ${shot(r)}`).join(', ')} |`).join('\n')}

## What changed from the base

${!before ? 'No base to compare with.' : rows.every((r) => r.kind === 'same') ? 'Every test gives the same outcome.' : `| Test | Screen | Outcome | Before | Now |\n| --- | --- | --- | --- | --- |\n${rows.filter((r) => r.kind !== 'same').map((r) => `| ${r.test} | ${r.screen} | ${r.kind} | ${shot(r.before)} | ${shot(r)} |`).join('\n')}`}
${broken.length ? `\n## Failed tests\n\n${broken.map((r) => `- ${r.test} (${r.screen}): ${r.error} ${shot(r)}`).join('\n')}\n` : ''}`)

console.log(`\n${verdict}: ${rows.length - broken.length}/${rows.length} tests passed`)
judged.filter((c) => !c.state.startsWith('ok')).forEach((c) => console.log(`  - ${c.what}: ${c.state}`))
if (reds >= 3) console.log('\nThree red rounds in a row: stop and ask a person.')
console.log(`\nReport: ${folder}/report.md`)
process.exit(red ? 1 : verdict === 'READY' ? 0 : 2)
