// Everything GitHub will do, here and before it: `npm run before`. The browser tests run many at once, so that they fight for the processor: GitHub's computers
// are slow, and a test that is in a hurry fails only there. It writes only what failed. With words after it, only the tests that match: `npm run before -- leaving`.
import { spawn } from 'node:child_process'
import { availableParallelism } from 'node:os'

const workers = Math.max(2, availableParallelism() - 2)
/** The words of a command only if it fails: when all is well there is nothing to read. */
const run = (name, command, cwd = '.') => new Promise((ok) => {
  const from = Date.now(), p = spawn(command[0], command.slice(1), { cwd }), said = []
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => said.push(d))
  p.on('error', (e) => { said.push(String(e)); ok(false) })
  p.on('close', (code) => {
    const text = said.join('').replace(/\x1b\[[0-9;]*m/g, ''), sum = text.match(/^\s+\d+ (passed|failed|skipped|did not run).*$|^. (pass|fail) \d+$/gm) ?? []
    console.log(`${code ? 'FAILED' : 'ok'}  ${name}, ${Math.round((Date.now() - from) / 1000)} s  ${sum.map((l) => l.trim()).join(', ')}`)
    if (code) console.log(text.split('\n').filter((l) => !/^\s+[✓-]\s/.test(l)).join('\n'))
    ok(!code)
  })
})

const quick = await Promise.all([run('types', ['npx', 'tsc']), run('unit', ['npm', 'test']), run('server', ['npm', 'test'], 'server')])
if (quick.includes(false)) process.exit(1)
process.exit(await run('browser', ['npx', 'playwright', 'test', `--workers=${workers}`, ...process.argv.slice(2)]) ? 0 : 1)
