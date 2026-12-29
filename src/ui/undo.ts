import { $, hush } from './dom.ts'

/** Long enough to notice, look for it and change one's mind. */
const TIME = 30_000
interface Done { readonly back: () => void; readonly until: number }
const done: Done[] = []
let timer = 0, together: (() => void)[] | null = null

/** What was just done can be undone for half a minute, one step at a time, from the latest. The answer forgets it. */
export function undoable(back: () => void): () => void {
  if (together) { together.unshift(back); return () => {} }
  const u = { back, until: Date.now() + TIME }
  done.push(u); show()
  return () => { const i = done.indexOf(u); if (i >= 0) { done.splice(i, 1); show() } }
}
/** Several changes that the person sees as one. */
export function asOne(f: () => void): void {
  if (together) return f()
  const all = (together = [] as (() => void)[])
  try { f() } finally { together = null }
  if (all.length) undoable(() => all.forEach((b) => b()))
}
export function undoLast(): void {
  const u = done.pop(); show()
  // what was said about it is not true any more; what went wrong still is
  if (!$('toast').classList.contains('no')) hush()
  u?.back()
}

function show(): void {
  const now = Date.now()
  while (done.length && done[0]!.until <= now) done.shift()
  const u = done.at(-1), b = $('undo')
  clearTimeout(timer); b.hidden = !u
  if (!u) return
  b.onclick = undoLast
  // the ring empties as the time goes by
  const ring = b.querySelector('circle')!
  for (const a of ring.getAnimations()) a.cancel()
  ring.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: 1 }], { duration: TIME, fill: 'forwards' }).currentTime = TIME - (u.until - now)
  timer = window.setTimeout(show, u.until - now + 20)
}
