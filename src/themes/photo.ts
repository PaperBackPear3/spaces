import type { Colors } from '../ports/theme.ts'
import { contrast, fromHsl, hex, isColor, lighten, toHsl } from './color.ts'
import { CRAYONS } from './ingredients.ts'

const INK = '#2f2b45'
/** With some to spare: strokes of the same colour go over it. */
const readable = (c: string, ink: string): boolean => contrast(c, ink) >= 5.5

/** Ten crayons out of the pixels of a picture: the ten colours most of it is near to, lighter until words can be read on them. */
export function colorsFrom(d: Uint8ClampedArray): Colors {
  const px: number[][] = []
  for (let i = 0; i < d.length; i += 4) px.push([d[i]!, d[i + 1]!, d[i + 2]!])
  let means = CRAYONS.map((_, i) => px[Math.floor(((i + 0.5) / CRAYONS.length) * px.length)]!)
  for (let t = 0; t < 8; t++) {
    const sums = means.map(() => [0, 0, 0, 0])
    for (const p of px) {
      let near = 0, least = Infinity
      means.forEach((m, i) => { const e = (m[0]! - p[0]!) ** 2 + (m[1]! - p[1]!) ** 2 + (m[2]! - p[2]!) ** 2; if (e < least) { least = e; near = i } })
      const s = sums[near]!; for (let j = 0; j < 3; j++) s[j]! += p[j]!; s[3]!++
    }
    means = sums.map((s, i) => (s[3] ? s.slice(0, 3).map((v) => v / s[3]!) : means[i]!))
  }
  const list = means.map(toHsl).sort((a, b) => a[0] - b[0]), hue = list[CRAYONS.length >> 1]![0]
  return {
    sheet: fromHsl(hue, 0.3, 0.975), ink: INK,
    // some lighter than others, or a picture of one colour would give ten equal crayons
    crayons: list.map(([h, s, l], i) => { const c = fromHsl(h, Math.min(0.8, Math.max(0.25, s)), 0.7 + 0.18 * ((i * 0.37 + l) % 1)); let k = c; for (let j = 1; !readable(k, INK) && j < 20; j++) k = lighten(c, j * 0.05); return k }),
  }
}
/** The picture is only looked at, small, and forgotten. */
export function colorsOf(picture: CanvasImageSource): Colors {
  const k = document.createElement('canvas'); k.width = k.height = 48
  const c = k.getContext('2d', { willReadFrequently: true })!
  c.fillStyle = hex([255, 255, 255]); c.fillRect(0, 0, 48, 48); c.drawImage(picture, 0, 0, 48, 48)
  return colorsFrom(c.getImageData(0, 0, 48, 48).data)
}
/** Those that have been saved, perhaps by others: anything wrong, or that cannot be read, and they do not count. */
export function colorsIn(v: unknown): Colors | undefined {
  const { sheet, ink, crayons } = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  return isColor(sheet) && isColor(ink) && contrast(sheet, ink) >= 4.5 && contrast('#ffffff', lighten(ink, 0.3)) >= 4.5 && Array.isArray(crayons) && crayons.length === CRAYONS.length && crayons.every((c) => isColor(c) && readable(c, ink)) ? { sheet, ink, crayons } : undefined
}
