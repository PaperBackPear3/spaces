import { newId, type Json } from '../core/document.ts'
import { LONG, changed } from './lines.ts'

/** As many as one link can bring. */
const LINES = 200, TITLE = 60, WORDS = 2000
const flat = (s: string, long: number): string => s.replace(/\s+/g, ' ').trim().slice(0, long)

/**
 * What a link brings with it, after the `#`: `add` is a title, with a `line` for each thing to do; without lines it is the text of a note. A browser sends to nobody what comes after the `#`.
 * Anybody can write a link: it is text, as long as text is here, and it becomes nothing else, not even a link. Who opens it decides whether to keep it.
 */
export function arriving(hash: string): Record<string, Json> | null {
  const q = new URLSearchParams(hash.replace(/^#/, '')), title = q.get('add')
  if (title === null) return null
  const lines = q.getAll('line').slice(0, LINES).map((l) => flat(l, LONG)).filter(Boolean)
  if (lines.length) return Object.assign({ type: 'todo', title: flat(title, TITLE) }, ...lines.map((text, i) => changed(newId(), { text, order: i + 1 }))) as Record<string, Json>
  const text = title.trim().slice(0, WORDS)
  return text ? { type: 'note', text } : null
}
