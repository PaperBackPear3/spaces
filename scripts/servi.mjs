// Serve il prototipo. RIF=<commit> lo legge da git invece che dal disco: serve per il confronto con la base.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { extname, normalize } from 'node:path'

const porta = Number(process.env.PORTA ?? 8000)
const rif = process.env.RIF
const tipi = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' }

createServer(async (req, res) => {
  const via = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html'
  try {
    if (via.startsWith('..')) throw new Error('fuori dalla cartella')
    const file = `prototype/${via}`
    const corpo = rif
      ? execFileSync('git', ['show', `${rif}:${file}`], { maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })
      : await readFile(file)
    res.writeHead(200, { 'content-type': tipi[extname(via)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(corpo)
  } catch {
    res.writeHead(404).end('non trovato')
  }
}).listen(porta, '127.0.0.1', () => console.log(`http://127.0.0.1:${porta}`))
