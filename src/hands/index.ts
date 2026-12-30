import type { Hands, Pass } from '../ports/hands.ts'

export interface Tools {
  readonly fetch: (url: string, init: RequestInit) => Promise<Response>
  readonly socket: (url: string, protocols: string[]) => Pick<WebSocket, 'send' | 'close' | 'readyState' | 'onmessage' | 'onclose'>
  readonly now: () => number
  /** Calls back later, unless what it returns is called first. */
  readonly after: (ms: number, f: () => void) => () => void
  readonly random: () => number
}

/** Ten positions a second: more would cost more and look the same. */
const EVERY = 100
/** Less than this and nobody would see it move: a thousandth of the space. */
const LEAST = 0.001
/** Further than this the server does not believe it: a hand that far is at the edge of the screen anyway. */
const FAR = 8
/** After a refusal it is asked less and less. */
const FIRST = 2_000, LONGEST = 300_000
/** The server is asked again for a ticket when this much of its time has gone by. */
const PART = 0.8
/** Longer than this the server takes it for nonsense. */
const BIG = 65_000
/** Connected for this long, a break is an accident and not a refusal. */
const WELL = 30_000
const PROTOCOL = 'spaces-hands-1', OPEN = 1

const id = (x: unknown): x is string => typeof x === 'string' && x.length <= 64
type At = readonly [x: number, y: number, place?: string]
const short = (v: number): number => Math.round(Math.min(FAR, Math.max(-FAR, v)) * 1e4) / 1e4
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)

/** The others' hands, through our server: each device talks only to it. What is said is in server/src/hands/table.ts. */
export function throughServer(server: string, tools: Partial<Tools> = {}): Hands {
  const at = server.replace(/\/+$/, '')
  const { fetch: ask, socket, now, after, random }: Tools = {
    fetch: (url, init) => fetch(url, init), socket: (url, p) => new WebSocket(url, p), now: () => performance.now(), random: Math.random,
    after: (ms, f) => { const t = setTimeout(f, ms); return () => clearTimeout(t) },
    ...tools,
  }

  async function ticket(pass: Pass): Promise<{ ticket: string; seconds: number; news: boolean; changes: boolean } | 'off'> {
    const r = await ask(`${at}/hands/ticket`, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XmlHttpRequest' }, body: JSON.stringify(pass), signal: AbortSignal.timeout(15_000) })
    const a = await r.json() as { ticket?: unknown; seconds?: unknown; news?: unknown; changes?: unknown; error?: unknown }
    if (a.error === 'off') return 'off'
    if (!r.ok || typeof a.ticket !== 'string' || !num(a.seconds)) throw new Error('no ticket')
    return { ticket: a.ticket, seconds: a.seconds, news: a.news === true, changes: a.changes === true }
  }

  return {
    join({ pass, me, onHand, onGone, onNews, onChange, onListeners }) {
      let left = false, failures = 0, line: ReturnType<Tools['socket']> | null = null
      /** Who else is here: device and person. My other devices are not others. */
      const others = new Map<string, string>()
      /** Every device that is here, mine too: news are for all of them. A server of before does not carry them, and then nobody listens. */
      const listeners = new Map<string, string>()
      let carries = false, changes = false, some = false
      const count = (): void => { const now = carries && listeners.size > 0; if (now !== some) { some = now; onListeners?.(now, now && changes) } }
      let cancel = (): void => {}, stop = (): void => {}
      let hand: At | null = null, told: At | null = null, said = -Infinity, waiting = false

      function say(): void {
        waiting = false
        if (left || !hand || !others.size || line?.readyState !== OPEN) return
        if (told && told[2] === hand[2] && Math.hypot(hand[0] - told[0], hand[1] - told[1]) < LEAST) return
        line.send(JSON.stringify(hand)); told = hand; said = now()
      }
      /** Now if it is time, otherwise once when it will be: the last position always arrives. */
      function soon(): void {
        if (waiting || !others.size) return
        const wait = said + EVERY - now()
        if (wait <= 0) return say()
        waiting = true; stop = after(wait, say)
      }
      const add = (device: unknown, person: unknown): void => {
        if (!id(device) || !id(person)) return
        listeners.set(device, person); count()
        if (person === me) return
        others.set(device, person)
        // who has just come does not know where I am
        told = null; soon()
      }
      function hear(text: unknown): void {
        let m: unknown
        try { m = JSON.parse(String(text)) } catch { return }
        if (!Array.isArray(m)) return
        const [what, a, b, c, d] = m as unknown[]
        if (what === 'here' && Array.isArray(a)) for (const o of a as unknown[]) { if (Array.isArray(o)) add(o[0], o[1]) }
        if (what === 'in') add(a, b)
        if (what === 'out' && id(a)) { listeners.delete(a); count(); if (others.delete(a)) onGone(a) }
        if (what === 'news') onNews?.()
        // who it comes from is said by the server, from their ticket
        if (what === 'change' && id(a) && typeof b === 'string' && b.length <= BIG && listeners.has(a)) onChange?.(b, listeners.get(a)!)
        if (what === 'at' && id(a) && others.has(a) && num(b) && num(c)) onHand({ id: a, person: others.get(a)!, x: b, y: c, ...(id(d) && { place: d }) })
      }
      function alone(): void { for (const o of others.keys()) onGone(o); others.clear(); listeners.clear(); count(); told = null }

      async function come(): Promise<void> {
        const t = await ticket(await pass())
        if (left || t === 'off') return
        carries = t.news; changes = t.changes
        const l = socket(`${at.replace(/^http/, 'ws')}/hands/room`, [PROTOCOL, t.ticket]), since = now()
        line = l
        l.onmessage = (e) => { if (line === l) hear(e.data) }
        l.onclose = () => { if (line !== l || left) return; line = null; cancel(); alone(); if (now() - since > WELL) failures = 0; again() }
        stay(l, t.seconds)
      }
      /** The server asks the storage again whether I may still be here. If it cannot, it puts me out by itself when the time is up. */
      function stay(l: NonNullable<typeof line>, seconds: number): void {
        cancel = after(seconds * 1000 * PART, () => {
          pass().then(ticket).then((t) => {
            if (left || line !== l || t === 'off') return
            if (l.readyState === OPEN) l.send(JSON.stringify(['stay', t.ticket]))
            stay(l, t.seconds)
          }).catch(() => { if (!left && line === l) stay(l, seconds * (1 - PART)) })
        })
      }
      function again(): void { cancel = after(Math.min(LONGEST, FIRST * 2 ** failures++) * (0.5 + random() / 2), go) }
      const go = (): void => { come().catch(() => { if (!left) again() }) }
      go()

      return {
        move(x, y, place) { hand = place ? [short(x), short(y), place] : [short(x), short(y)]; if (!left) soon() },
        news() { if (!left && some && line?.readyState === OPEN) line.send('["news"]') },
        change(sealed) { if (!left && some && changes && sealed.length <= BIG && line?.readyState === OPEN) line.send(JSON.stringify(['change', sealed])) },
        leave() { if (left) return; left = true; cancel(); stop(); line?.close(); line = null; others.clear(); listeners.clear(); count() },
      }
    },
  }
}
