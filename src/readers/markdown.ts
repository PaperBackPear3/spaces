import type { Reader, Room } from '../ports/viewer.ts'
import { ours } from './plain.ts'
import { paint as painter } from './paint.ts'

/** Markdown as a page. What it has of HTML is cleaned; its pictures are on other sites, where nobody goes: their description is there instead. */
export default {
  draws: true,
  libraries: async () => ({ ...(await (await import('./libraries.ts')).take('marked', 'purify')), paint: ours('paint', painter) }),
  skill: () => {
    const open = async (file: Blob, room: Room, most: number): Promise<HTMLElement> => {
      const bytes = new Uint8Array(await file.slice(0, most).arrayBuffer())
      if (bytes.subarray(0, 4000).includes(0)) throw new Error('these are not words')
      let text: string
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes, { stream: true }) } catch { text = new TextDecoder('windows-1252').decode(bytes) }
      const html = await room.work(['marked'], (t: string) => (globalThis as unknown as { marked: { parse(t: string, o: object): string } }).marked.parse(t, { async: false, gfm: true }), text)
      await room.load('purify')
      const { DOMPurify } = globalThis as unknown as { DOMPurify: { sanitize(h: string, o: object): DocumentFragment } }, box = document.createElement('article'), style = document.createElement('style')
      const clean = DOMPurify.sanitize(html, { RETURN_DOM_FRAGMENT: true, USE_PROFILES: { html: true }, FORBID_TAGS: ['style', 'form', 'button', 'select', 'textarea', 'video', 'audio', 'picture', 'source'], FORBID_ATTR: ['style', 'class', 'srcset', 'background', 'autofocus', 'tabindex', 'popover'] })
      for (const i of clean.querySelectorAll('img')) if (!/^data:image\/(png|jpeg|gif|webp);/i.test(i.src)) i.replaceWith(i.alt)
      // the headings can be reached from the index at the top, as on the sites where these are read
      for (const h of clean.querySelectorAll('h1,h2,h3,h4,h5,h6')) h.id ||= h.textContent!.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-')
      style.textContent = `article{padding:20px max(18px,50% - 380px) 60px;font-size:calc(var(--k,1)*17px);line-height:1.55;overflow-wrap:anywhere;-webkit-user-select:text;user-select:text}article>:first-child{margin-top:0}h1,h2,h3,h4{line-height:1.2;margin:1.4em 0 .5em}h1{font-size:1.8em}h2{font-size:1.4em}h3{font-size:1.15em}
pre,code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.88em;background:#f1eef3;border-radius:6px}code{padding:.1em .35em}pre{padding:.8em 1em;overflow-x:auto}pre code{padding:0;font-size:1em}blockquote{margin:1em 0;padding:0 1em;border-left:4px solid #ffc4b8;color:#6b6580}table{border-collapse:collapse;display:block;overflow-x:auto}td,th{border:1px solid #e3dfe8;padding:.35em .7em}img{max-width:100%}hr{border:0;border-top:2px solid #e3dfe8;margin:2em 0}a{color:inherit}`
      box.append(clean); room.page.append(style, box)
      return box
    }
    return {
      async show(file, room) { await open(file, room, 3e6); room.zoom() },
      async cover(file, side, room) {
        const box = await open(file, room, 12_000)
        box.style.cssText = 'width:520px;padding:26px 30px'; await room.load('paint')
        return (globalThis as unknown as { paint: typeof painter }).paint(box, side)
      },
    }
  },
} satisfies Reader as Reader
