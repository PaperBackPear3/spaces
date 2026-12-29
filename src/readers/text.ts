import type { Reader } from '../ports/viewer.ts'

/** Words, code and pages as they are written: whatever is in them is only shown, never run. */
export default {
  draws: true,
  skill: () => {
    const PROSE = /\.(txt|text|md|markdown|srt|vtt)$|^[^.]+$/i, code = '15px/1.55 ui-monospace,Menlo,Consolas,monospace'
    const decode = (b: ArrayBuffer): string => {
      const a = new Uint8Array(b), utf16 = a[0] === 0xff && a[1] === 0xfe ? 'utf-16le' : a[0] === 0xfe && a[1] === 0xff ? 'utf-16be' : null
      if (utf16) return new TextDecoder(utf16).decode(a)
      if (a.subarray(0, 4000).includes(0)) throw new Error('these are not words')
      // `stream`: the first piece of a file may end in the middle of a letter
      try { return new TextDecoder('utf-8', { fatal: true }).decode(a, { stream: true }) } catch { return new TextDecoder('windows-1252').decode(a) }
    }
    return {
      async show(file, { page, name }) {
        const text = decode(await file.arrayBuffer()), PIECE = 12_000
        const style = document.createElement('style')
        // the pieces far from the screen are not laid out: a long file opens as fast as a short one
        style.textContent = `main{padding:20px max(18px,50% - 380px) 60px;-webkit-user-select:text;user-select:text}pre{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;tab-size:2;font:inherit;content-visibility:auto;contain-intrinsic-size:auto 5000px}`
        document.head.append(style)
        if (!PROSE.test(name)) page.style.font = code
        const all = document.createDocumentFragment()
        for (let i = 0; i < text.length;) {
          const end = text.indexOf('\n', i + PIECE), to = end < 0 || end > i + 2 * PIECE ? Math.min(text.length, i + 2 * PIECE) : end + 1, p = document.createElement('pre')
          p.textContent = text.slice(i, to); all.append(p); i = to
        }
        page.append(all)
      },
      async cover(file, side, { name }) {
        const text = decode(await file.slice(0, 4000).arrayBuffer()), c = document.createElement('canvas'), g = c.getContext('2d')!, prose = PROSE.test(name)
        const m = side * 0.06, size = side * 0.042, step = size * 1.5, width = side - 2 * m
        c.width = side; c.height = side * 0.7
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
        g.fillStyle = '#443f5c'; g.font = `${size}px ${prose ? 'system-ui,sans-serif' : 'ui-monospace,Menlo,Consolas,monospace'}`
        let y = m + size
        for (const l of text.replaceAll('\t', '  ').split(/\r?\n/)) {
          if (y > c.height) break
          let row = ''
          // prose goes on in the next line, code is cut
          if (prose) for (const w of l.slice(0, 2000).split(' ')) { const t = row ? `${row} ${w}` : w; if (row && g.measureText(t).width > width) { g.fillText(row, m, y, width); y += step; row = w } else row = t } else row = l.slice(0, 200)
          g.save(); g.beginPath(); g.rect(m, 0, width, c.height); g.clip(); g.fillText(row, m, y); g.restore(); y += step
        }
        return c
      },
    }
  },
} satisfies Reader as Reader
