import type { Live } from '../ports/live.ts'

/** For the example map: somebody who is not there. Nothing is sent to anybody. */
export function pretend(person: string): Live {
  return { join({ onPeople }) { const t = setTimeout(() => onPeople([person]), 1200); return () => clearTimeout(t) } }
}
