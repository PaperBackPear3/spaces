import { LOCK, type Doc } from '../core/document.ts'
import type { Step, Store } from '../core/store.ts'

/** One thing changed: which, of what kind, which of its fields and when each was written. Never what is in them. */
export interface Touched { readonly id: string; readonly type: string; readonly fields: Readonly<Record<string, string>> }
/** `made` here, `came` from somebody else, `drawn` when it is on the screen; `live`, `alone` (nobody hears me) or `out` of any shared space from now on; the others are the steps of the store. */
export interface Mark { readonly at: number; readonly me: string; readonly what: Step | 'made' | 'came' | 'drawn' | 'live' | 'alone' | 'out'; readonly doc: string; readonly things?: readonly Touched[]; /** A page nobody is looking at draws late. */ readonly hidden?: true; /** Our server is not telling the others: they see it when they look by themselves. */ readonly untold?: true }

const local = (marks: readonly Mark[]): void => { void fetch('/__trail', { method: 'POST', body: marks.map((m) => JSON.stringify(m)).join('\n') }).catch(() => {}) }

/**
 * Everything that happens in a shared space, with the time, for who measures it with two windows on one computer: they have the same clock.
 * Only with `?speed` and only in `npm run dev`: it is not in the app that people get. It goes to the computer it runs on, in `.deliveries/trail.jsonl`.
 */
export function trail(store: Store, me: string, where: () => string | null, { send = local, now = Date.now, draw = (f: () => void) => { requestAnimationFrame(f) }, hidden = () => document.hidden, every = 500 } = {}): () => void {
  // what was there, to know what is different: it stays in memory
  const known = new Map<string, Map<string, string>>(), waiting: Mark[] = []
  const mark = (what: Mark['what'], doc: string, things?: readonly Touched[]): void => { waiting.push({ at: now(), me, what, doc, ...(things && { things }), ...(hidden() && { hidden: true as const }), ...(doc && store.together !== doc && { untold: true as const }) }) }
  let was = ''
  /** Why something is seen late: nobody was told, the page was covered, or nobody was in the space. */
  function state(): void {
    const id = where(), what = id === null ? 'out' as const : store.together === id ? 'live' as const : 'alone' as const, is = `${what} ${id} ${hidden()}`
    if (is !== was) { was = is; mark(what, id ?? '') }
  }
  function look(): void {
    state()
    const id = where(), d = id === null ? undefined : store.doc(id)
    if (!id || !d) return
    const first = !known.has(id), seen = known.get(id) ?? new Map<string, string>(), mine: Touched[] = [], others: Touched[] = []
    known.set(id, seen)
    for (const [o, all] of Object.entries((d as Doc).objects)) {
      if (o === LOCK) continue
      const here: Record<string, string> = {}, there: Record<string, string> = {}
      for (const [k, v] of Object.entries(all)) {
        const key = `${o}.${k}`, is = JSON.stringify(v[0])
        // written again as it was, as when a note is closed: nobody sees anything
        if (seen.get(key) !== is) { seen.set(key, is); (v[1].endsWith(`-${me}`) ? here : there)[k] = v[1] }
      }
      const type = String(all['type']?.[0] ?? '')
      if (Object.keys(here).length) mine.push({ id: o, type, fields: here })
      if (Object.keys(there).length) others.push({ id: o, type, fields: there })
    }
    // what was already there when the other person came in is not news
    if (first) return
    if (mine.length) mark('made', id, mine)
    if (others.length) { mark('came', id, others); draw(() => mark('drawn', id, others)) }
  }
  const { onChange, onStep } = store
  store.onChange = () => { onChange(); look() }
  store.onStep = (s, id) => { onStep(s, id); if (s !== 'change') mark(s, id) }
  const timer = setInterval(() => { look(); if (waiting.length) send(waiting.splice(0)) }, every)
  return () => { clearInterval(timer); store.onChange = onChange; store.onStep = onStep }
}
