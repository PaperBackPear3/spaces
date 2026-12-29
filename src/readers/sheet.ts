import type { Reader, Room } from '../ports/viewer.ts'
import { ours } from './plain.ts'
import { paint as painter } from './paint.ts'
import { unpack } from './unpack.ts'

type Cell = { readonly t: string; readonly w?: string; readonly v?: unknown; readonly z?: string } | undefined
interface Sheet { readonly '!data'?: Cell[][]; readonly '!fullref'?: string; readonly '!ref'?: string; readonly '!cols'?: { wpx?: number; hidden?: boolean }[] }
interface Xlsx { SSF: { is_date(z: string): boolean }; read(b: Uint8Array | string, o: object): { SheetNames: string[]; Sheets: Record<string, Sheet>; Workbook?: { Sheets?: { Hidden?: number }[] } }; utils: { decode_range(s: string): { e: { r: number; c: number } } } }
/** Only what is written in it: words, and for each column whether they are numbers. */
interface Table { readonly name: string; readonly rows: string[][]; readonly numbers: boolean[][]; readonly columns: number; readonly more: boolean }

/** Excel, and what looks like it: a table for each sheet, with what is written in the cells as Excel would write it. Formulas are never worked out: the file has the last result. */
export default {
  draws: true,
  libraries: async () => ({ ...(await (await import('./libraries.ts')).take('fflate', 'xlsx')), unpack: ours('unpack', unpack), paint: ours('paint', painter) }),
  skill: () => {
    const open = async (file: Blob, { name, work, language }: Room, rows: number): Promise<Table[]> => work(['fflate', 'unpack', 'xlsx'], ({ bytes, plain, rows, comma }: { bytes: ArrayBuffer; plain: boolean; rows: number; comma: boolean }) => {
      const { XLSX, unpack: open } = globalThis as unknown as { XLSX: Xlsx; unpack: typeof unpack }, a = new Uint8Array(bytes), COLUMNS = 200, SHEETS = 60
      const words = (): string => {
        if (a[0] === 0xff && a[1] === 0xfe) return new TextDecoder('utf-16le').decode(a)
        try { return new TextDecoder('utf-8', { fatal: true }).decode(a) } catch { return new TextDecoder('windows-1252').decode(a) }
      }
      const zipped = a[0] === 0x50 && a[1] === 0x4b, old = a[0] === 0xd0 && a[1] === 0xcf
      // the library makes a table of anything. Without the signs of Excel it is a list, or a page called `.xls`, as many programs make: words in any case
      if (!zipped && !old && a.subarray(0, 4000).includes(0) && a[0] !== 0xff) throw new Error('these are not words')
      const how = { dense: true, sheetRows: rows + 1, cellFormula: false, cellHTML: false, cellText: true, cellNF: true, bookVBA: false, ...(comma && { dateNF: 'dd/mm/yyyy' }) }
      // a list of words is a list of words: `007` and `1/2` are not a number and a day
      const inside = zipped ? open(bytes) : a
      const book = plain ? XLSX.read(words(), { ...how, type: 'string', raw: true }) : zipped || old ? XLSX.read(inside, { ...how, type: 'array' }) : XLSX.read(words(), { ...how, type: 'string' })
      // LibreOffice also saves what its author was reading: that stays as it is. Excel does not, and the library writes numbers as in America
      const libre = zipped && new TextDecoder('latin1').decode(inside.subarray(0, 100)).includes('opendocument')
      const local = (x: Cell, w: string) => (comma && x?.t === 'n' && !(libre && w !== String(x.v)) && !(x.z && XLSX.SSF.is_date(x.z)) ? w.replace(/[.,]/g, (p) => (p === '.' ? ',' : '.')) : w)
      return book.SheetNames.filter((_, i) => !book.Workbook?.Sheets?.[i]?.Hidden).slice(0, SHEETS).map((name): Table => {
        const s = book.Sheets[name] ?? {}, data = s['!data'] ?? [], full = s['!fullref'] ?? s['!ref'], last = full ? XLSX.utils.decode_range(full).e : { r: 0, c: 0 }
        let columns = 0
        for (const r of data.slice(0, rows)) if (r) for (let c = Math.min(r.length, COLUMNS) - 1; c >= columns; c--) { const x = r[c]; if (x && x.t !== 'z' && (x.w ?? x.v) !== undefined && (x.w ?? x.v) !== '') { columns = c + 1; break } }
        const take = <T>(f: (x: Cell) => T) => Array.from({ length: Math.min(rows, data.length) }, (_, r) => Array.from({ length: columns }, (_, c) => f(data[r]?.[c])))
        return { name: name.slice(0, 80), columns, more: last.r + 1 > rows || last.c + 1 > COLUMNS, rows: take((x) => local(x, String(x?.w ?? x?.v ?? '').slice(0, 1000))), numbers: take((x) => x?.t === 'n') }
      })
    }, { bytes: await file.arrayBuffer(), plain: /\.(csv|tsv)$/i.test(name), rows, comma: new Intl.NumberFormat(language).format(1.5).includes(',') })
    const LOOK = `table{width:max-content;border-collapse:separate;border-spacing:0;font-size:calc(var(--k,1)*14px);line-height:1.35;font-variant-numeric:tabular-nums}td,th{padding:.35em .6em;border:0 solid #e3dfe8;border-width:0 1px 1px 0;white-space:pre-wrap;overflow-wrap:anywhere;max-width:22em;min-width:2.6em;vertical-align:top;text-align:left;background:#fff}
th{position:sticky;background:#f1eef3;font-weight:500;color:#6b6580;text-align:center}thead th{top:0;z-index:1}tbody th{left:0}thead th:first-child{left:0;z-index:2}.n{text-align:right;white-space:nowrap}`
    const letter = (n: number): string => (n > 25 ? letter(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + (n % 26))
    const cell = (tag: 'td' | 'th', text: string): HTMLElement => { const e = document.createElement(tag); e.textContent = text; return e }
    const row = (t: Table, r: number): HTMLElement => { const e = document.createElement('tr'); e.append(cell('th', String(r + 1)), ...t.rows[r]!.map((w, c) => { const d = cell('td', w); if (t.numbers[r]![c]) d.className = 'n'; return d })); return e }
    const table = (t: Table, rows: number) => {
      const e = document.createElement('table'), head = document.createElement('thead'), top = document.createElement('tr'), body = document.createElement('tbody')
      top.append(cell('th', ''), ...Array.from({ length: t.columns }, (_, c) => cell('th', letter(c)))); head.append(top)
      for (let r = 0; r < Math.min(rows, t.rows.length); r++) body.append(row(t, r))
      e.append(head, body)
      return { e, body }
    }
    return {
      async show(file, room) {
        const tables = await open(file, room, 20_000), { page } = room, style = document.createElement('style'), box = document.createElement('div'), tabs = document.createElement('nav')
        if (!tables.length) throw new Error('nothing to see')
        style.textContent = `body{display:flex;flex-direction:column}main{flex:1;height:auto;min-height:0}${LOOK}nav{display:flex;gap:6px;padding:6px 10px;overflow-x:auto;background:#fffefc;box-shadow:0 -1px 6px #443f5c26;flex:none}
nav button{flex:none;min-height:44px;min-width:44px;padding:0 16px;border:0;border-radius:99px;background:none;color:inherit;font:inherit;font-size:15px;max-width:16em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}nav button[aria-pressed=true]{background:#ffc4b8}:focus-visible{outline:2.5px solid;outline-offset:-3px}`
        page.append(style, box)
        let watch: IntersectionObserver | undefined
        const open1 = (t: Table) => {
          watch?.disconnect(); page.scrollTo(0, 0)
          const STEP = 150, { e, body } = table(t, STEP), end = document.createElement('div')
          let r = STEP
          end.style.cssText = 'height:40px;padding:8px 14px'
          box.replaceChildren(e, end)
          const more = () => { const to = Math.min(t.rows.length, r + STEP), all = document.createDocumentFragment(); for (; r < to; r++) all.append(row(t, r)); body.append(all); if (r >= t.rows.length) { watch!.disconnect(); if (t.more) end.textContent = '…' } }
          // the rows come while going down: thousands of them all at once would be slow for nothing
          watch = new IntersectionObserver((l) => { if (l.at(-1)!.isIntersecting) { more(); watch!.unobserve(end); if (r < t.rows.length) watch!.observe(end) } }, { root: page, rootMargin: '100% 0%' }); watch.observe(end)
        }
        for (const [i, t] of tables.entries()) {
          const b = document.createElement('button')
          b.textContent = t.name; b.ariaPressed = String(!i)
          b.onclick = () => { for (const x of tabs.children) x.ariaPressed = String(x === b); open1(t) }
          tabs.append(b)
        }
        open1(tables[0]!); if (tables.length > 1) page.after(tabs)
        room.zoom()
      },
      async cover(file, side, room) {
        const t = (await open(file, room, 24)).find((t) => t.columns), style = document.createElement('style'), box = document.createElement('div')
        if (!t) throw new Error('nothing to see')
        style.textContent = `${LOOK}main>div{width:420px;overflow:hidden}`; box.append(table({ ...t, columns: Math.min(t.columns, 8), rows: t.rows.map((r) => r.slice(0, 8)) }, 24).e); room.page.append(style, box); await room.load('paint')
        return (globalThis as unknown as { paint: typeof painter }).paint(box, side)
      },
    }
  },
} satisfies Reader as Reader
