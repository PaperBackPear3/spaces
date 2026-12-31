import { mkdirSync, readdirSync, readFileSync, appendFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

/** Tells the offline worker which files the build produced. Not the libraries of the readers: those are saved the first time they are used. */
const fileList: Plugin = {
  name: 'file-list',
  generateBundle(_o, bundle) { this.emitFile({ type: 'asset', fileName: 'files.json', source: JSON.stringify(['manifest.webmanifest', 'icon.svg', 'icon-small.svg', ...Object.keys(bundle).filter((f) => f.startsWith('assets/'))]) }) },
}
/** Scripts, and what they need, taken as they are from a package: only `src/readers/libraries.ts` does it. The fonts of the page are not. */
const LIBRARY = /node_modules\/.*\.(js|mjs|wasm|pfb)$/
/** `sw.js` keeps one for each name, so no two can be called `index`: that one takes the name of its package. */
const libraryName = (f: string) => (/\/index\.\w+$/.test(f) ? /node_modules\/(?:@[^/]+\/)?([^/]+)/.exec(f)![1]! : '[name]')
const packageFile = fileURLToPath(new URL('package.json', import.meta.url))
const { version } = JSON.parse(readFileSync(packageFile, 'utf8')) as { version: string }
/** Pieces of pdfjs-dist that the app does not carry: their licences would speak of something that is not there. */
const NOT_HERE = /LIBERATION|QCMS|QUICKJS/
/** `public/licenses.txt` has the licences of the fonts, and what the packages do not say of the pieces inside them: here come those of the libraries, read from the packages. One without a licence stops the build. */
const licences: Plugin = {
  name: 'licences', apply: 'build',
  generateBundle() {
    const { dependencies } = JSON.parse(readFileSync(packageFile, 'utf8')) as { dependencies: Record<string, string> }
    const texts = Object.keys(dependencies).map((n) => {
      const folder = fileURLToPath(new URL(`node_modules/${n}/`, import.meta.url)), p = JSON.parse(readFileSync(`${folder}package.json`, 'utf8')) as { version: string; license: string }
      const files = ['', 'wasm/', 'standard_fonts/', 'libheif-wasm/'].flatMap((d) => { try { return readdirSync(folder + d).filter((f) => /^licen[cs]e/i.test(f) && !NOT_HERE.test(f)).map((f) => d + f) } catch { return [] } })
      if (!files.length) throw new Error(`${n} has no licence`)
      return `${'='.repeat(80)}\n${n} ${p.version} - ${p.license}\nhttps://www.npmjs.com/package/${n}/v/${p.version}\n\n${files.map((f) => readFileSync(folder + f, 'utf8').trim()).join('\n\n')}\n`
    })
    const fonts = readFileSync(fileURLToPath(new URL('public/licenses.txt', import.meta.url)), 'utf8').trim()
    this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: `${fonts}\n\n\nLibraries that read files. Each is a file of its own in the folder "libraries", unchanged, and can be replaced with another version.\n\n${texts.join('\n')}` })
  },
}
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
    // the times of `src/ui/trail.ts`: every window adds its own to the same file
    s.middlewares.use('/__trail', (q, a) => {
      let body = ''
      if (q.method !== 'POST' || !/^http:\/\/localhost:\d+$/.test(q.headers.origin ?? '')) { a.statusCode = 403; a.end(); return }
      q.on('data', (d: Buffer) => { body += d; if (body.length > 2_000_000) q.destroy() })
      q.on('end', () => { mkdirSync('.deliveries', { recursive: true }); appendFileSync('.deliveries/trail.jsonl', `${body}\n`); a.end() })
    })
  },
}

// relative paths: the same build works at the root of a domain and under /spaces/ on GitHub Pages
// a page changed in these folders would reload every open one, in the middle of what a person is doing
export default defineConfig({ base: './', server: { watch: { ignored: ['**/.deliveries/**', '**/agents results/**', '**/.playwright-mcp/**'] } }, build: { target: 'es2023', assetsInlineLimit: 0, rolldownOptions: { output: { assetFileNames: (a) => { const f = a.originalFileNames.find((n) => LIBRARY.test(n)); return f ? `libraries/${libraryName(f)}-[hash][extname]` : 'assets/[name]-[hash][extname]' } } } }, define: { __VERSION__: JSON.stringify(version) }, plugins: [fileList, licences, freshVersion, realReport] })
