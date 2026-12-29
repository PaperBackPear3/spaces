import { readFileSync } from 'node:fs'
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

// relative paths: the same build works at the root of a domain and under /spaces/ on GitHub Pages
export default defineConfig({ base: './', build: { target: 'es2023', assetsInlineLimit: 0 }, define: { __VERSION__: JSON.stringify(version) }, plugins: [fileList, freshVersion] })
