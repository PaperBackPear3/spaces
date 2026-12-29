import type { Reader, Room } from '../ports/viewer.ts'
import { ours } from './plain.ts'
import { paint as painter } from './paint.ts'
import type { Fflate } from './unpack.ts'

interface List { readonly files: { readonly name: string; readonly size: number }[]; readonly all: number }

/** The names of what is in a zip. Nothing is taken out of it, so however much it holds costs nothing. */
export default {
  draws: true,
  libraries: async () => ({ ...(await (await import('./libraries.ts')).take('fflate')), paint: ours('paint', painter) }),
  skill: () => {
    const open = async (file: Blob, room: Room, most: number): Promise<HTMLElement> => {
      const { files, all } = await room.work(['fflate'], ({ bytes, most }: { bytes: ArrayBuffer; most: number }): List => {
        const files: { name: string; size: number }[] = []
        let all = 0
        ;(globalThis as unknown as { fflate: Fflate }).fflate.unzipSync(new Uint8Array(bytes), { filter(e) {
          // what a Mac adds for itself, and folders, which are already in the names of what they hold
          if (/(^|\/)(__MACOSX\/|\.DS_Store$)|\/$/.test(e.name)) return false
          all++; files.push({ name: e.name.slice(0, 400), size: e.originalSize }); return false
        } })
        const by = new Intl.Collator(undefined, { numeric: true })
        return { files: files.sort((a, b) => by.compare(a.name, b.name)).slice(0, most), all }
      }, { bytes: await file.arrayBuffer(), most })
      const list = document.createElement('ul'), style = document.createElement('style'), units = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const
      const size = (n: number): string => { let i = 0; while (n >= 1000 && i < units.length - 1) { n /= 1000; i++ } return new Intl.NumberFormat(room.language, { style: 'unit', unit: units[i]!, maximumFractionDigits: n < 10 && i ? 1 : 0 }).format(n) }
      style.textContent = `ul{list-style:none;margin:0;padding:12px max(18px,50% - 380px) 60px;font-size:calc(var(--k,1)*16px);-webkit-user-select:text;user-select:text}li{display:flex;gap:1em;padding:.55em 0;border-bottom:1px solid #e3dfe8}li>:first-child{flex:1;overflow-wrap:anywhere;unicode-bidi:isolate}small{color:#6b6580;font-size:1em}li>:last-child{color:#6b6580;white-space:nowrap;font-variant-numeric:tabular-nums}`
      for (const f of files) {
        const li = document.createElement('li'), name = document.createElement('span'), folder = document.createElement('small'), weight = document.createElement('span'), at = f.name.lastIndexOf('/') + 1
        folder.textContent = f.name.slice(0, at); weight.textContent = size(f.size); name.append(...(at ? [folder] : []), f.name.slice(at)); li.append(name, weight); list.append(li)
      }
      if (all > files.length) { const li = document.createElement('li'); li.textContent = `… + ${new Intl.NumberFormat(room.language).format(all - files.length)}`; list.append(li) }
      room.page.append(style, list)
      return list
    }
    return {
      async show(file, room) { await open(file, room, 5000); room.zoom() },
      async cover(file, side, room) {
        const list = await open(file, room, 14)
        list.style.cssText = 'width:420px;padding:10px 22px'; await room.load('paint')
        return (globalThis as unknown as { paint: typeof painter }).paint(list, side)
      },
    }
  },
} satisfies Reader as Reader
