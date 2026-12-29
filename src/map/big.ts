import type { Store } from '../core/store.ts'
import { MAP } from './scene.ts'

/** Somebody else's big file: it cannot be put where those of the other space could open it. */
export class NotMine extends Error {}

const note = (way: string): string => `big_${way}`
/**
 * Which document each of my big files is with is written on my own map. Only I write there, while a card may come from anybody in the same space,
 * and may name any file: what a card says is enough to open a page, never to move something of mine.
 */
export const belongs = (store: Store, doc: string, way: string): boolean => store.object(MAP, note(way))?.['doc'] === doc
/** I have put it there: from now on it goes with that document, also when this is known only after opening the app again. */
export function keepWith(store: Store, way: string, doc: string): void { store.change(MAP, note(way), { type: 'big', doc }); store.recheck(doc) }

/** Whether the big file of a card leaves with it: only if it is mine and was there because of me. Where I am alone a card can go without; elsewhere it stays. */
export async function canTake(store: Store, doc: string, way: unknown): Promise<boolean> {
  if (typeof way !== 'string') return false
  const own = belongs(store, doc, way)
  if (store.people(doc).length < 2 && !store.sealed(doc)) return own
  if (!own) throw new NotMine(way)
  if (!store.far?.signedIn()) throw new Error('nobody to ask')
  if (!await store.far.large?.mine(way)) throw new NotMine(way)
  return true
}
