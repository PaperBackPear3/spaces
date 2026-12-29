import { clamp } from '../core/math.ts'

export type Triple = [number, number, number]
export const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
const rgb = (h: string): Triple => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Triple
export const hex = (a: readonly number[]): string => '#' + a.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')
/** Heavier (k > 1) without muddying the hue. */
export const deepen = (h: string, k: number): string => hex(rgb(h).map((v) => 255 - (255 - v) * k))
export const lighten = (h: string, a: number): string => hex(rgb(h).map((v) => v + (255 - v) * a))
export const mix = (a: string, b: string, t: number): string => { const q = rgb(b); return hex(rgb(a).map((v, i) => v + (q[i]! - v) * t)) }
/** Towards black, for a line on a colour that is already strong. */
export const shade = (h: string, a: number): string => hex(rgb(h).map((v) => v * (1 - a)))

const light = (h: string): number => { const [r, g, b] = rgb(h).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as Triple; return 0.2126 * r + 0.7152 * g + 0.0722 * b }
/** From 1 to 21. To be read, words need at least 4.5. */
export const contrast = (a: string, b: string): number => { const x = light(a), y = light(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

export function toHsl(c: readonly number[]): Triple {
  const [r, g, b] = c.map((v) => v / 255) as Triple, M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m
  return [d ? ((M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360 : 0, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]
}
export function fromHsl(h: number, s: number, l: number): string {
  const f = (n: number) => { const q = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(q - 3, 9 - q, 1))) }
  return hex([f(0), f(8), f(4)])
}
