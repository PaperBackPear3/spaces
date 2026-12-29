import type { Reader, Room } from '../ports/viewer.ts'
import { ours } from './plain.ts'
import { paint as painter } from './paint.ts'
import { unpack } from './unpack.ts'

/** Word, page by page as it was written. */
export default {
  draws: true,
  libraries: async () => ({ ...(await (await import('./libraries.ts')).take('fflate', 'jszip', 'docx')), unpack: ours('unpack', unpack), paint: ours('paint', painter) }),
  skill: () => {
    const open = async (file: Blob, room: Room): Promise<HTMLElement[]> => {
      const clean = await room.work(['fflate', 'unpack'], (b: ArrayBuffer) => (globalThis as unknown as { unpack: typeof unpack }).unpack(b), await file.arrayBuffer())
      await room.load('jszip', 'docx')
      const { docx } = globalThis as unknown as { docx: { renderAsync(b: Uint8Array, into: HTMLElement, styles: HTMLElement, o: object): Promise<unknown> } }, box = document.createElement('div'), style = document.createElement('style')
      // the fonts of Office are on few phones, and without them a browser takes one that looks nothing like them
      // a page keeps its measures, and gets smaller or bigger all together
      style.textContent = `main{container-type:inline-size;background:#f1eef3}main>div{width:max-content;min-width:100%;padding:12px 0 60px}.docx-wrapper{padding:0!important;background:none!important}
.docx-wrapper>section.docx{zoom:var(--fit,1);margin:0 auto 12px!important;box-shadow:0 1px 6px #443f5c33!important;overflow:hidden}a{color:inherit}
${['Calibri', 'Aptos', 'Segoe UI', 'Arial', 'Tahoma', 'Verdana'].map((f) => `@font-face{font-family:'${f}';src:local('${f}'),local('Carlito'),local('Helvetica Neue'),local('Arial'),local('Roboto'),local('Liberation Sans')}`).join('')}`
      room.page.append(style, box)
      await docx.renderAsync(clean, box, box, { renderAltChunks: false, renderComments: false, renderChanges: false, experimental: false, useBase64URL: false, ignoreLastRenderedPageBreak: false })
      const pages = [...box.querySelectorAll<HTMLElement>('section.docx')]
      if (!pages.length) throw new Error('nothing to see')
      await Promise.all([...box.querySelectorAll('img')].slice(0, 200).map((i) => i.decode().catch(() => {})))
      return pages
    }
    return {
      async show(file, room) {
        const pages = await open(file, room), wide = Math.max(...pages.map((p) => p.offsetWidth)), { page } = room
        const fit = () => page.style.setProperty('--fit', `calc(var(--k,1)*${Math.min(1.25, (page.clientWidth - 24) / wide)})`)
        fit(); new ResizeObserver(fit).observe(page); room.zoom()
      },
      cover: async (file, side, room) => { const [first] = await open(file, room); await room.load('paint'); return (globalThis as unknown as { paint: typeof painter }).paint(first!, side) },
    }
  },
} satisfies Reader as Reader
