import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

/** Tells the offline worker which files the build produced. */
const fileList: Plugin = {
  name: 'file-list',
  generateBundle(_o, bundle) { this.emitFile({ type: 'asset', fileName: 'files.json', source: JSON.stringify(['manifest.webmanifest', 'icon.svg', ...Object.keys(bundle).filter((f) => f.startsWith('assets/'))]) }) },
}
const packageFile = fileURLToPath(new URL('package.json', import.meta.url))
const { version } = JSON.parse(readFileSync(packageFile, 'utf8')) as { version: string }
/** While developing, a new version number is seen at once: otherwise the server keeps the one it started with. */
const freshVersion: Plugin = { name: 'fresh-version', configResolved(c) { c.configFileDependencies.push(packageFile.replaceAll('\\', '/')) } }

/** The checks with the real Drive (tests/real) run in a person's browser: this is how their results get here. Only while developing. */
const realReport: Plugin = {
  name: 'real-report', apply: 'serve',
  configureServer(s) {
    s.middlewares.use('/__report', (q, a) => {
      let body = ''
      if (q.method !== 'POST' || !/^http:\/\/localhost:\d+$/.test(q.headers.origin ?? '')) { a.statusCode = 403; a.end(); return }
      q.on('data', (d: Buffer) => { body += d; if (body.length > 200_000) q.destroy() })
      q.on('end', () => { mkdirSync('.deliveries', { recursive: true }); writeFileSync('.deliveries/real-drive.json', body); a.end() })
    })
  },
}

// relative paths: the same build works at the root of a domain and under /spaces/ on GitHub Pages
// a page changed in these folders would reload every open one, in the middle of what a person is doing
export default defineConfig({ base: './', server: { watch: { ignored: ['**/.deliveries/**', '**/agents results/**', '**/.playwright-mcp/**'] } }, build: { target: 'es2023', assetsInlineLimit: 0 }, define: { __VERSION__: JSON.stringify(version) }, plugins: [fileList, freshVersion, realReport] })
