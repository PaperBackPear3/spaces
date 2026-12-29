/**
 * The top of `from`, which is on the page, as a picture of at most `side` pixels each way: what is written, the pictures, the colours and the lines of tables.
 * A browser gives no way to turn a page into pixels, so this goes over what it has laid out and draws it again. Enough for a cover, not to read.
 */
export function paint(from: HTMLElement, side: number): HTMLCanvasElement {
  const all = from.getBoundingClientRect(), tall = Math.min(all.width * 1.2, Math.max(all.height, all.width * 0.4)), k = side / Math.max(all.width, tall), c = document.createElement('canvas'), g = c.getContext('2d')!
  c.width = Math.round(all.width * k); c.height = Math.round(tall * k)
  g.scale(k, k); g.translate(-all.left, -all.top); g.fillStyle = '#fff'; g.fillRect(all.left, all.top, all.width, tall)
  const walk = document.createTreeWalker(from, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT), range = document.createRange(), clear = /^(transparent|rgba\(.*, 0\))$/, end = all.top + tall
  let left = 6000
  for (let n: Node | null = walk.currentNode; n && left-- > 0; n = walk.nextNode()) {
    if (n instanceof HTMLElement) {
      const r = n.getBoundingClientRect()
      if (!r.width || r.top > end) continue
      const s = getComputedStyle(n)
      if (!clear.test(s.backgroundColor)) { g.fillStyle = s.backgroundColor; g.fillRect(r.left, r.top, r.width, r.height) }
      for (const [w, color, x, y, W, H] of [[s.borderTopWidth, s.borderTopColor, 0, 0, 1, 0], [s.borderBottomWidth, s.borderBottomColor, 0, 1, 1, 0], [s.borderLeftWidth, s.borderLeftColor, 0, 0, 0, 1], [s.borderRightWidth, s.borderRightColor, 1, 0, 0, 1]] as const) {
        const b = parseFloat(w)
        if (b) { g.fillStyle = color; g.fillRect(r.left + x * (r.width - b), r.top + y * (r.height - b), W ? r.width : b, H ? r.height : b) }
      }
      if (n instanceof HTMLImageElement && n.complete && n.naturalWidth) g.drawImage(n, r.left, r.top, r.width, r.height)
    } else if (n.nodeValue?.trim() && n.parentElement) {
      const s = getComputedStyle(n.parentElement)
      if (s.visibility !== 'visible') continue
      g.fillStyle = s.color; g.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`
      // word by word: where a line ends is known only by looking
      for (const m of n.nodeValue.slice(0, 4000).matchAll(/\S+/g)) {
        range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length)
        const r = range.getBoundingClientRect()
        if (r.top > end) break
        if (!r.width || left-- < 0) continue
        const t = g.measureText(m[0]); g.fillText(m[0], r.left, (r.top + r.bottom + t.fontBoundingBoxAscent - t.fontBoundingBoxDescent) / 2, r.width)
      }
    }
  }
  return c
}
