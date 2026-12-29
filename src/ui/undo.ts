import { $ } from './dom.ts'

/** Long enough to notice, look for it and change one's mind. */
const TIME = 30_000
const done: { back: () => void; until: number }[] = []
let timer = 0

/** What was deleted can come back for half a minute, one thing at a time, from the latest. */
export function undoable(back: () => void): void { done.push({ back, until: Date.now() + TIME }); show() }
export function undoLast(): void { const u = done.pop(); show(); u?.back() }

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
