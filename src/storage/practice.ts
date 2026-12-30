import type { Example } from '../ports/language.ts'
import type { Person, StorageProvider } from '../ports/storage.ts'
import { Clock, newDoc, write, type Doc } from '../core/document.ts'
import { MAP } from '../map/scene.ts'
import { memory } from './memory.ts'

/**
 * The map one practises on, to learn how the app works by doing it. It is as the steps before `step` would have left it,
 * so that any step can be the first: who skips one, or goes back, finds its scene made.
 * In memory, like the example map: nothing here is saved, and nothing of the person's own map is read.
 */
export function practice(e: Example, step: number): StorageProvider {
  // the first step begins as the app does the first time: with nothing at all
  if (step < 1) return memory()
  const clock = new Clock('practice', () => 1), me: Person = { id: 'p0', name: e.you, me: true }, map = newDoc(MAP), space = newDoc(SPACE)
  const docs: { doc: Doc; people: Person[] }[] = [{ doc: map, people: [me] }, { doc: space, people: [me] }]
  // a space, made and not yet named; then with its name; in the end coloured
  write(space, clock, SPACE, { type: 'space', name: step < 2 ? '' : e.holiday.name, color: step < 7 ? '#ffe59a' : '#b3def5' })
  write(map, clock, SPACE, { type: 'place', x: 0, y: 0, r: 150 })
  // from the step after the one that writes it, a note in the space
  if (step >= 4) write(space, clock, NOTE, { type: 'note', parent: SPACE, x: 0, y: 0.12, w: 0.34, text: e.holiday.beach, bg: 2 })
  return memory(docs)
}
const SPACE = 'practice1', NOTE = 'practice2'
