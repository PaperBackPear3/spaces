// How long the real Drive takes for what happens when somebody writes in a shared space. Only numbers come out.
import { Clock, newDoc, write, type Doc } from '../../src/core/document.ts'
import type { documents } from '../../src/storage/drive/documents.ts'
import type { http } from '../../src/storage/drive/http.ts'

const hex = async (b: Blob) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].map((x) => x.toString(16).padStart(2, '0')).join('')
const median = (l: readonly number[]) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]!
const s = (ms: number) => (ms / 1000).toFixed(2)
const told = (l: readonly number[]) => `${s(median(l))} s (da ${s(Math.min(...l))} a ${s(Math.max(...l))})`

/** A space as people have them: some notes, a few thousand letters. */
export function space(id: string): Doc {
  const d = newDoc(id), c = new Clock('test'); write(d, c, id, { type: 'space', name: 'Prova di spaces' })
  for (let i = 0; i < 40; i++) write(d, c, `n${i}`, { type: 'note', text: `nota di prova numero ${i}`, x: i, y: i })
  return d
}

export function times(h: ReturnType<typeof http>, d: ReturnType<typeof documents>, doc: Doc, now: () => number = () => performance.now()) {
  const c = new Clock('test'), file = async () => (await d.lookup(doc.id))!.doc!.id
  const text = async (b: Blob) => (JSON.parse(await b.text()) as Doc).objects['n0']!['text']![0]
  const one = async <T>(f: () => Promise<T>): Promise<[number, T]> => { const from = now(), r = await f(); return [now() - from, r] }
  return {
    /** Reading what is inside while asking which version it is needs this: without it, the reading goes in a row. */
    async sum(): Promise<string> {
      const g = await h.get(await file(), 'id,sha256Checksum'), sum = (g as { sha256Checksum?: string }).sha256Checksum
      if (!sum) throw new Error('Google non la manda')
      if (sum.toLowerCase() !== await hex(await h.download(g.id))) throw new Error('non è quella del contenuto')
      return 'arriva ed è giusta'
    },
    async rounds(n: number, step: (i: number) => void = () => {}): Promise<string[]> {
      const id = await file(), ask: number[] = [], save: number[] = [], row: number[] = [], both: number[] = []
      let late = 0, first = 0, apart = 0
      // the first round pays for what the browser asks only once: it is told by itself
      for (let i = 0; i <= n; i++) {
        step(i)
        const [a] = await one(() => d.lookup(doc.id)), word = `giro ${i}`; write(doc, c, 'n0', { text: word })
        const [w] = await one(() => d.write(doc))
        // written out here, and not `d.read`, which may already do them together
        const inRow = async () => { const [t, b] = await one(async () => h.download((await d.lookup(doc.id))!.doc!.id)); if (await text(b) !== word) late++; return t }
        const atOnce = async () => {
          const [t, r] = await one(async () => {
            const [b, g] = await Promise.all([h.download(id), Promise.all([h.get(id, 'id,sha256Checksum'), d.lookup(doc.id)])])
            return { b, same: (g[0] as { sha256Checksum?: string }).sha256Checksum?.toLowerCase() === await hex(b) }
          })
          if (!r.same) apart++
          if (await text(r.b) !== word) late++
          return t
        }
        // each goes first half of the times: what has just been written may take longer to read
        let x: number, y: number
        if (i % 2) { x = await inRow(); y = await atOnce() } else { y = await atOnce(); x = await inRow() }
        if (!i) { first = a + w + y; continue }
        ask.push(a); save.push(w); row.push(x); both.push(y)
      }
      const before = 600 + median(ask) + median(save) + median(row), after = 200 + Math.max(250, median(ask)) + median(save) + median(both)
      return [
        `Chiedere se qualcuno ha scritto: ${told(ask)}`, `Scrivere: ${told(save)}`, `Leggere, una cosa dopo l'altra: ${told(row)}`, `Leggere, insieme: ${told(both)}`,
        `Primo giro, appena aperto: ${s(first)} s`, `Letture ancora vecchie subito dopo aver scritto: ${late} su ${2 * (n + 1)}; impronta diversa: ${apart} su ${n + 1}`,
        `Stima di una nota, attesa compresa e senza il passaggio dal nostro server: prima ${s(before)} s, dopo ${s(after)} s`,
      ]
    },
  }
}
