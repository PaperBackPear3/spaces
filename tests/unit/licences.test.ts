import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const ROOT = new URL('../../', import.meta.url), read = (p: string, as: BufferEncoding = 'utf8') => readFileSync(new URL(p, ROOT), as)
const notices = read('public/licenses.txt'), libraries = read('src/readers/libraries.ts')
const inside = (p: string) => read(`node_modules/${p}`)

test('the HEIC reader: the notices say which versions are inside it, and where their source is', () => {
  const wasm = read('node_modules/libheif-js/libheif-wasm/libheif.wasm', 'latin1'), { version } = JSON.parse(inside('libheif-js/package.json')) as { version: string }
  assert.ok(notices.includes(`the package libheif-js ${version}.`))
  for (const [name, at] of [['libheif', 'strukturag/libheif'], ['libde265', 'strukturag/libde265']] as const) {
    const v = new RegExp(`^${name} (\\d+\\.\\d+\\.\\d+),`, 'm').exec(notices)?.[1]
    assert.ok(v && wasm.includes(`\0${v}\0`), `${name} ${v} is not what the file has inside`); assert.ok(notices.includes(`https://github.com/${at}/tree/v${v}`))
  }
})

test('pdf.js and jszip: the pieces they carry inside are named', () => {
  for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs']) { const v = /zloirock\/core-js\/blob\/v([\d.]+)\/LICENSE/.exec(inside(`pdfjs-dist/legacy/build/${f}`))?.[1]; assert.ok(v && notices.includes(`core-js ${v}, `), `${f}: core-js ${v}`) }
  const { dependencies } = JSON.parse(inside('jszip/package.json')) as { dependencies: Record<string, string> }
  // the built file leaves readable-stream out: a browser has no use for it
  assert.deepEqual(Object.keys(dependencies).filter((n) => n !== 'readable-stream' && !notices.includes(`  ${n}, https://`)), []); assert.match(inside('jszip/dist/jszip.min.js'), /exports=\w\("stream"\)/)
})

test('of pdf.js the app carries only the pieces whose licence is in the page', () => {
  const used = [...libraries.matchAll(/pdfjs-dist\/(wasm|standard_fonts)\/([^?']+)/g)].map((m) => m[2]!)
  assert.deepEqual(used.sort(), ['FoxitDingbats.pfb', 'FoxitSymbol.pfb', 'jbig2.wasm', 'openjpeg.wasm'])
  const out = new RegExp(/NOT_HERE = \/(.+)\/$/m.exec(read('vite.config.ts'))![1]!), kept = ['wasm', 'standard_fonts'].flatMap((d) => readdirSync(new URL(`node_modules/pdfjs-dist/${d}/`, ROOT))).filter((f) => f.startsWith('LICENSE') && !out.test(f))
  assert.deepEqual(kept.sort(), ['LICENSE_FOXIT', 'LICENSE_JBIG2', 'LICENSE_OPENJPEG', 'LICENSE_PDFJS_JBIG2', 'LICENSE_PDFJS_OPENJPEG'])
})
