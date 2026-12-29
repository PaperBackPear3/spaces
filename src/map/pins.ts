import { read, type Doc } from '../core/document.ts'

/** A space kept at hand. It is written on my map, so it follows me on my other devices and nobody else knows. */
export interface Pin { readonly id: string; /** The document it is in: to know where to read it, when it is inside another one. */ readonly doc: string; readonly order: number }
/** Where I was in it: in which space, and what part of it was in the middle, against its radius. */
export interface Pose { readonly in: string; readonly x: number; readonly y: number; /** How big that space was, compared with the screen. */ readonly k: number }

/** More than these do not fit under a thumb. */
export const MOST = 5
export const keyOf = (id: string): string => `pin_${id}`

/** All of them, in order. Two devices that were offline may have made more than `MOST` together: whoever shows them takes the first ones that are still there, and none is thrown away. */
export function pinsOf(map: Doc | undefined): Pin[] {
  const out: Pin[] = []
  for (const k in map?.objects) {
    const o = k.startsWith('pin_') ? read(map!, k) : undefined, order = o?.['order']
    if (o?.type === 'pin' && typeof o['doc'] === 'string' && typeof order === 'number' && Number.isFinite(order)) out.push({ id: k.slice(4), doc: o['doc'], order })
  }
  return out.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1))
}

/** Numbers for `n` of them in place `at` of the row, between those that are there. */
export function between(row: readonly Pin[], at: number, n = 1): number[] {
  const a = row[at - 1]?.order, b = row[at]?.order, from = a ?? (b ?? 1) - n - 1, to = b ?? (a ?? 0) + n + 1
  return Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 1)) / (n + 1))
}

const pose = (v: unknown): Pose | undefined => {
  const p = v as Partial<Pose> | null
  return p && typeof p === 'object' && typeof p.in === 'string' && [p.x, p.y, p.k].every((n) => typeof n === 'number' && Number.isFinite(n)) && p.k! > 0 ? (p as Pose) : undefined
}
/** How deep I was in each: only on this device, because another screen shows another part. */
export function readPoses(text: string | null): Map<string, Pose> {
  try { return new Map(Object.entries(JSON.parse(text ?? '{}') as Record<string, unknown>).flatMap(([id, v]) => { const p = pose(v); return p ? [[id, p] as const] : [] })) } catch { return new Map() }
}
