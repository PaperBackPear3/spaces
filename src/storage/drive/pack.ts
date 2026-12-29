import { words } from '../../core/words.ts'
import { DriveError } from './errors.ts'

/**
 * One Drive file holding many small ones:
 *
 *   "SPK1" | length of the index (4 bytes, little endian) | index as JSON | contents, one after the other
 *
 * Each content starts with its own reference. A reader with an old index would otherwise get the bytes
 * of another image without noticing, because Drive cannot tell which revision a range came from.
 */
const MAGIC = 'SPK1'
const HEAD = 8

type Item = readonly [ref: string, type: string, from: number, size: number]
export interface Index { readonly doc: string; readonly items: readonly Item[]; readonly start: number }

const mark = (ref: string) => new TextEncoder().encode(`${ref}\n`)

export function build(doc: string, items: readonly Item[], contents: BlobPart[]): Blob {
  const index = new TextEncoder().encode(JSON.stringify({ doc, items }))
  const head = new DataView(new ArrayBuffer(HEAD))
  for (let i = 0; i < 4; i++) head.setUint8(i, MAGIC.charCodeAt(i))
  head.setUint32(4, index.length, true)
  return new Blob([head.buffer, index, ...contents], { type: 'application/x-spaces-pack' })
}

export const isPack = (b: Uint8Array): boolean => new TextDecoder().decode(b.subarray(0, 4)) === MAGIC

/** Reads the index, or says how many bytes are needed to read it. */
export function readIndex(b: Uint8Array): Index | number {
  if (b.length < HEAD || !isPack(b)) throw broken()
  const start = HEAD + new DataView(b.buffer, b.byteOffset).getUint32(4, true)
  if (b.length < start) return start
  try {
    const { doc, items } = JSON.parse(new TextDecoder().decode(b.subarray(HEAD, start))) as { doc: string; items: Item[] }
    if (typeof doc !== 'string' || !Array.isArray(items)) throw broken()
    return { doc, items, start }
  } catch (e) { throw broken(e) }
}

export function add(pack: Blob, index: Index, ref: string, file: Blob): Blob {
  const m = mark(ref), old = pack.slice(index.start)
  return build(index.doc, [...index.items, [ref, file.type, old.size, m.length + file.size]], [old, m, file])
}

/** Where a file is inside the pack, last byte included. */
export function place(index: Index, ref: string): { from: number; to: number; type: string } | null {
  const i = index.items.find((x) => x[0] === ref)
  return i ? { from: index.start + i[2], to: index.start + i[2] + i[3] - 1, type: i[1] } : null
}

/** Null when the bytes belong to something else: the index was old. */
export async function open(bytes: Blob, ref: string, at: { from: number; to: number; type: string }): Promise<Blob | null> {
  const m = mark(ref)
  if (bytes.size !== at.to - at.from + 1) return null
  const found = new Uint8Array(await bytes.slice(0, m.length).arrayBuffer())
  return m.every((x, i) => x === found[i]) ? bytes.slice(m.length, bytes.size, at.type) : null
}

const broken = (cause?: unknown) => new DriveError(words.picturesDamaged, { reason: 'broken', cause })
