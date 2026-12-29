import type { Room, Skill } from '../ports/viewer.ts'

/** What goes in. */
export interface Task { readonly libraries: Readonly<Record<string, Blob>>; readonly skill: string; readonly file: Blob; readonly name: string; readonly kind: string; readonly words: Room['words']; readonly language: string; /** Only its cover, at most this big. */ readonly side?: number }
/** What comes out: pixels, never something to read or to run. */
export type Answer = 'shown' | 'failed' | 'escape' | ImageBitmap

/**
 * The first thing that runs in the room, and the only script the room accepts by itself.
 * It is sent there as text, so it uses nothing written outside of it.
 */
export function inside(): void {
  // the policy of the page does not stop these: they would reach the network
  for (const k of ['RTCPeerConnection', 'webkitRTCPeerConnection']) delete (window as unknown as Record<string, unknown>)[k]
  const page = document.querySelector('main')!, run = globalThis.eval as (code: string) => unknown // called by this name it sees only what everybody sees

  const zoom = (wheel = false): void => {
    let k = 1, from = 0, grab: { x: number; y: number } | null = null
    /** The point under the fingers stays there. */
    const grow = (to: number, x: number, y: number) => {
      const next = Math.min(8, Math.max(1, to)), X = (page.scrollLeft + x) / k, Y = (page.scrollTop + y) / k
      k = next; page.style.setProperty('--k', String(k)); page.scrollTo(X * k - x, Y * k - y)
    }
    const pair = (e: TouchEvent) => { const [a, b] = [e.touches[0]!, e.touches[1]!]; return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1 } }
    let touching = false
    page.addEventListener('touchstart', (e) => { touching = true; if (e.touches.length === 2) { from = k / pair(e).d; e.preventDefault() } }, { passive: false })
    page.addEventListener('touchmove', (e) => { if (e.touches.length === 2) { const p = pair(e); grow(from * p.d, p.x, p.y); if (e.cancelable) e.preventDefault() } }, { passive: false })
    page.addEventListener('touchend', (e) => { touching = e.touches.length > 0 })
    page.addEventListener('dblclick', (e) => grow(k > 1 ? 1 : 3, e.clientX, e.clientY))
    page.addEventListener('wheel', (e) => { if (wheel || e.ctrlKey) { e.preventDefault(); grow(k * Math.exp(-Math.min(120, Math.max(-120, e.deltaY * (e.deltaMode ? 18 : 1))) * (e.ctrlKey ? 0.011 : 0.0026)), e.clientX, e.clientY) } }, { passive: false })
    // the trackpad in Safari; on its phones these come together with the touches, already counted
    type Pinch = UIEvent & { scale: number; clientX: number; clientY: number }
    page.addEventListener('gesturestart', (e) => { e.preventDefault(); if (!touching) from = k })
    page.addEventListener('gesturechange', (e) => { e.preventDefault(); const p = e as Pinch; if (!touching) grow(from * p.scale, p.clientX, p.clientY) })
    // with the mouse it is dragged, as the map is
    page.addEventListener('pointerdown', (e) => { if (wheel && e.pointerType === 'mouse' && !e.button) { grab = { x: e.clientX, y: e.clientY }; page.setPointerCapture(e.pointerId) } })
    page.addEventListener('pointermove', (e) => { if (grab) { page.scrollBy(grab.x - e.clientX, grab.y - e.clientY); grab = { x: e.clientX, y: e.clientY } } })
    page.addEventListener('pointerup', () => { grab = null })
  }

  /** Longer than this, on a phone too, only a file made on purpose. */
  const PATIENCE = 30_000
  const worker = (parts: BlobPart[]) => new Worker(URL.createObjectURL(new Blob(parts, { type: 'text/javascript' })))

  // one file for each room, and nobody can send another
  addEventListener('message', async (e: MessageEvent<Task>) => {
    const door = e.ports[0]!, { libraries, skill, file, side, name, kind, words, language } = e.data
    const library = (n: string): Blob => { const b = libraries[n]; if (!b) throw new Error(`${n} was not given`); return b }
    const room: Room = {
      page, name, kind, words, language, zoom, library,
      async load(...names) { for (const n of names) run(await library(n).text()) },
      work: (names, job, input) => new Promise((ok, no) => {
        const w = worker([...names.flatMap((n) => [library(n), '\n;']), `onmessage=async(e)=>{try{postMessage({ok:await(${job})(e.data)})}catch(x){postMessage({no:String(x)})}}`])
        const end = (f: () => void) => { clearTimeout(late); w.terminate(); f() }, late = setTimeout(() => end(() => no(new Error('too long'))), PATIENCE)
        w.onmessage = (a) => end(() => { if ('no' in a.data) no(new Error(a.data.no)); else ok(a.data.ok) }); w.onerror = () => end(() => no(new Error('it broke')))
        w.postMessage(input)
      }),
    }
    const say = (a: Answer) => door.postMessage(a, a instanceof ImageBitmap ? [a] : [])
    addEventListener('keydown', (k) => { if (k.key === 'Escape') say('escape') })
    try {
      const s = (run(`(${skill})`) as () => Skill)()
      if (side === undefined) { await s.show(file, room); say('shown') } else say(await createImageBitmap(await s.cover!(file, side, room)))
    } catch { say('failed') }
  }, { once: true })
  // a link in a file goes nowhere: from here there is nowhere to go, and trying would leave an empty page. Those to another point of the file work
  const link = (e: Event) => {
    const a = (e.target as Element).closest?.('a,area'), to = a?.getAttribute('href') ?? ''
    if (!a) return
    e.preventDefault()
    if (to.length > 1 && to[0] === '#') { let id = to.slice(1); try { id = decodeURIComponent(id) } catch { /* as it is written */ } (document.getElementById(id) ?? document.getElementsByName(id)[0])?.scrollIntoView() }
  }
  for (const t of ['click', 'auxclick']) addEventListener(t, link, true)
  // a file dropped here would take the place of the page
  for (const t of ['dragover', 'drop']) addEventListener(t, (e) => e.preventDefault())
}
