// Builds and serves the app as people get it. REF=<commit> takes the code from git instead of the disk: used to compare with the base.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, symlinkSync } from 'node:fs'
import { resolve } from 'node:path'
import { build, preview } from 'vite'

const port = Number(process.env.PORT ?? 4173), ref = process.env.REF
let root = process.cwd()
if (ref) {
  root = resolve(`.deliveries/.source-${port}`)
  rmSync(root, { recursive: true, force: true }); mkdirSync(root, { recursive: true })
  execFileSync('tar', ['-x', '-C', root], { input: execFileSync('git', ['archive', ref], { maxBuffer: 1 << 28 }) })
  if (!existsSync(`${root}/node_modules`)) symlinkSync(resolve('node_modules'), `${root}/node_modules`)
}
const outDir = resolve(`.deliveries/.build-${port}`)
await build({ root, configFile: `${root}/vite.config.ts`, logLevel: 'warn', build: { outDir, emptyOutDir: true } })
await preview({ root, configFile: false, base: './', build: { outDir }, preview: { port, host: '127.0.0.1', strictPort: true } })
console.log(`http://127.0.0.1:${port}`)
