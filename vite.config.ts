import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

/** Tells the offline worker which files the build produced. */
const fileList: Plugin = {
  name: 'file-list',
  generateBundle(_o, bundle) { this.emitFile({ type: 'asset', fileName: 'files.json', source: JSON.stringify(['manifest.webmanifest', 'icon.svg', ...Object.keys(bundle).filter((f) => f.startsWith('assets/'))]) }) },
}
const { version } = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8')) as { version: string }

// relative paths: the same build works at the root of a domain and under /spaces/ on GitHub Pages
export default defineConfig({ base: './', build: { target: 'es2023', assetsInlineLimit: 0 }, define: { __VERSION__: JSON.stringify(version) }, plugins: [fileList] })
