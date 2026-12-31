// Builds the demo as a folder of files ready to be published as a Claude artifact: npm run artifact [folder of the source]
// The artifact is only a window on the app: invented map, nothing saved, no Google.
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'

const root = resolve(process.argv[2] ?? '.'), outDir = resolve('.deliveries/artifact')
for (const k of ['VITE_GOOGLE_CLIENT_ID', 'VITE_GOOGLE_API_KEY', 'VITE_GOOGLE_APP_ID']) process.env[k] = ''
await build({ root, configFile: `${root}/vite.config.ts`, logLevel: 'warn', build: { outDir, emptyOutDir: true } })
const page = `${outDir}/index.html`, html = readFileSync(page, 'utf8')
const about = 'Full-screen zoomable map of personal and shared spaces, coloured in light pastel crayon on white paper. Pan, pinch or scroll to enter a space, write, draw, drop photos, play small turn-based games and mark days on a calendar, all in place with no dialogs. A playful spatial canvas, like a game overworld for moodboards. This is a demo with invented content.'
writeFileSync(page, html.replace(/<html lang="(\w+)"/, '<html lang="$1" data-demo').replace('</title>', `</title>\n<meta name="claude:search" content="${about}">`).replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>\n/g, '').replace(',viewport-fit=cover', ''))
const ALONE = ['licenses.txt', 'icon-small.svg', 'privacy.html', 'terms.html']
for (const f of readdirSync(outDir)) if (!['index.html', 'assets', 'libraries', ...ALONE].includes(f)) rmSync(`${outDir}/${f}`, { recursive: true })
console.log([page, ...readdirSync(`${outDir}/assets`).map((f) => `${outDir}/assets/${f}`), ...readdirSync(`${outDir}/libraries`).map((f) => `${outDir}/libraries/${f}`), ...ALONE.map((f) => `${outDir}/${f}`)].join('\n'))
