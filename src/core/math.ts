export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v))
/** From 0 to 1 between `a` and `b`, soft at both ends. */
export const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
/** A fixed number for each text: gives every space its own shape, the same for everybody. */
export const seedOf = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 6283) / 1000 }
