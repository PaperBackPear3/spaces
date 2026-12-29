import type { Reader, Room } from '../ports/viewer.ts'

/** The few things used of pdf.js. */
interface View { readonly width: number; readonly height: number }
interface Page { getViewport(o: { scale: number }): View; render(o: { canvas: HTMLCanvasElement; viewport: View; intent: string }): { readonly promise: Promise<void>; cancel(): void }; cleanup(): void }
interface Pdf { readonly numPages: number; getPage(n: number): Promise<Page> }
interface PdfJs { readonly GlobalWorkerOptions: { workerPort: Worker }; getDocument(o: object): { readonly promise: Promise<Pdf> } }

/** One page under the other. Only those near the screen are drawn, and those far away give back the memory they took. */
export default {
  draws: true,
  libraries: async () => (await import('./libraries.ts')).take('pdf', 'pdf.worker', 'jbig2.wasm', 'openjpeg.wasm', 'FoxitDingbats.pfb', 'FoxitSymbol.pfb'),
  skill: () => {
    const open = async (file: Blob, room: Room): Promise<Pdf> => {
      await room.load('pdf')
      const { pdfjs } = globalThis as unknown as { pdfjs: PdfJs }
      pdfjs.GlobalWorkerOptions.workerPort = new Worker(URL.createObjectURL(new Blob([room.library('pdf.worker')], { type: 'text/javascript' })))
      // it asks for its own pieces by name, and here they are in hand. Those it does not have it does without: a font missing on this device too becomes the usual one
      class Pieces { async fetch({ filename }: { filename: string }) { return new Uint8Array(await room.library(filename).arrayBuffer()) } }
      return pdfjs.getDocument({
        data: new Uint8Array(await file.arrayBuffer()), BinaryDataFactory: Pieces, useWorkerFetch: false, wasmUrl: '/', standardFontDataUrl: 'data:,/', cMapUrl: '/', cMapPacked: true,
        // a picture larger than this is left out, instead of filling the memory
        maxImageSize: 40e6, canvasMaxAreaInBytes: 160e6, disableWorkerRendering: true, enableXfa: false, verbosity: 0,
      }).promise
    }
    /** `print`: without waiting for the screen to be redrawn, which in a corner that nobody sees may never happen. */
    const paint = (p: Page, width: number, most: number, intent = 'display') => {
      const one = p.getViewport({ scale: 1 }), c = document.createElement('canvas'), 
        // neither too many pixels nor too long a side: a phone would show nothing
        viewport = p.getViewport({ scale: Math.min(width / one.width, Math.sqrt(most / (one.width * one.height)), 16000 / one.height) })
      c.width = Math.max(1, Math.floor(viewport.width)); c.height = Math.max(1, Math.floor(viewport.height))
      return { c, job: p.render({ canvas: c, viewport, intent }) }
    }
    return {
      async show(file, room) {
        const pdf = await open(file, room), { page } = room, MOST = 3000, all = Math.min(pdf.numPages, MOST), style = document.createElement('style'), box = document.createElement('div'), count = document.createElement('output')
        // a page drawn again takes the place of the one before: fingers resting on that one would be lost, so they never do
        style.textContent = `main{container-type:inline-size;background:#f1eef3}main>div{width:max-content;min-width:100%;padding:12px 0 72px}
section{width:calc(var(--k,1)*min(100cqw - 24px,900px));aspect-ratio:var(--r);margin:0 auto 12px;background:#fff;box-shadow:0 1px 6px #443f5c33;overflow:hidden}canvas{display:block;width:100%;height:100%;pointer-events:none}
output{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);padding:6px 14px;border-radius:99px;background:#fffefcf2;box-shadow:0 1px 6px #443f5c40;font-variant-numeric:tabular-nums;pointer-events:none}`
        const first = await pdf.getPage(1), shape = (v: View) => `${Math.max(1, v.width)}/${Math.max(1, v.height)}`, near = new Set<HTMLElement>(), drawn = new Map<HTMLElement, number>(), ratio = shape(first.getViewport({ scale: 1 }))
        box.style.setProperty('--r', ratio)
        const sheets = Array.from({ length: all }, (_, i) => { const s = document.createElement('section'); s.setAttribute('aria-label', String(i + 1)); return s })
        box.append(...sheets); page.append(style, box, count)
        let busy: { s: HTMLElement; job: { cancel(): void } } | null = null, working = false
        const wide = (s: HTMLElement) => Math.round(s.clientWidth * Math.min(devicePixelRatio, 2))
        const draw = async (s: HTMLElement) => {
          const p = await pdf.getPage(sheets.indexOf(s) + 1), w = wide(s)
          s.style.setProperty('--r', shape(p.getViewport({ scale: 1 })))
          const { c, job } = paint(p, w, 12e6)
          busy = { s, job }; drawn.set(s, w)
          try { await job.promise; if (near.has(s)) s.replaceChildren(c); else drawn.delete(s) } catch { if (!near.has(s)) drawn.delete(s) } finally { busy = null; p.cleanup() }
        }
        /** One at a time, from the one being looked at. */
        const go = async () => {
          if (working) return
          working = true
          for (;;) {
            const middle = page.scrollTop + page.clientHeight / 2, far = (s: HTMLElement) => Math.abs(s.offsetTop + s.offsetHeight / 2 - middle)
            const next = [...near].filter((s) => drawn.get(s) !== wide(s)).sort((a, b) => far(a) - far(b))[0]
            if (!next) break
            await draw(next).catch(() => drawn.set(next, wide(next))) // a broken page stays white, the others are there
          }
          working = false
        }
        const reach = new IntersectionObserver((l) => {
          for (const { target, isIntersecting } of l) {
            const s = target as HTMLElement
            if (isIntersecting) near.add(s)
            else { near.delete(s); if (busy?.s === s) busy.job.cancel(); const c = s.querySelector('canvas'); if (c) { c.width = c.height = 0; c.remove() } drawn.delete(s) }
          }
          void go()
        }, { root: page, rootMargin: '100% 0%' })
        const watch = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) count.value = `${sheets.indexOf(e.target as HTMLElement) + 1} / ${pdf.numPages}` }, { root: page, rootMargin: '-50% 0% -50% 0%' })
        // bigger: the same page again, with more detail, when the fingers have stopped
        let late = 0
        new ResizeObserver(() => { clearTimeout(late); late = window.setTimeout(() => void go(), 180) }).observe(sheets[0]!)
        near.add(sheets[0]!); await draw(sheets[0]!)
        if (!sheets[0]!.firstChild) throw new Error('nothing to see')
        for (const s of sheets) { reach.observe(s); watch.observe(s) }
        room.zoom()
      },
      async cover(file, side, room) {
        const p = await (await open(file, room)).getPage(1), v = p.getViewport({ scale: 1 }), { c, job } = paint(p, v.height > v.width ? side / Math.min(1.2, v.height / v.width) : side, 4 * side * side, 'print')
        await job.promise
        // the card is less tall than a page: the top is what tells one from another
        const top = document.createElement('canvas')
        top.width = c.width; top.height = Math.min(c.height, Math.floor(c.width * 1.2)); top.getContext('2d')!.drawImage(c, 0, 0)
        return top
      },
    }
  },
} satisfies Reader as Reader
