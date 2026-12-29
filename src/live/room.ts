import type { Joining, Room } from '../ports/live.ts'
import { Link, type PeerConnection } from './link.ts'
import { ID, PERSON, notices } from './notices.ts'

export interface Tools {
  readonly Peer: PeerConnection
  /** Servers that tell a browser its address on the internet. */
  readonly stun: readonly string[]
  readonly id: () => string
  readonly now: () => number
  /** Calls back later, unless what it returns is called first. */
  readonly after: (ms: number, f: () => void) => () => void
}

/** How often the board is read: when all is quiet, while two people are connecting, and when it does not answer. */
const QUIET = 5000, CONNECTING = 1500, UNREACHABLE = 15_000
/** Just come in: two people who arrive together both find an empty board, and would wait for two quiet rounds. */
const JUST_IN = 10_000
/** I say I am here every BEAT; whoever has been silent for STALE is not called, and after FORGOTTEN anybody wipes what they left. */
const BEAT = 120_000, STALE = 300_000, FORGOTTEN = 900_000
/** Time to connect: through the board both have to read it, through somebody already connected it is a moment. */
const BY_BOARD = 20_000, BY_FRIEND = 8000
/** Some networks never allow it: after these attempts, that person is left alone. */
const TRIES = 4
/** Everybody is connected to everybody: with more people than this, the first ones are enough. */
const MOST = 8
/** Calls leave some of the board free, for signs and answers: without them nobody would connect any more. */
const SPARE = 10
/** When many arrive together the first CROWD call at once, the others one every TURN. */
const CROWD = 4, TURN = 3000
/** 20 positions a second, and the last one twice because it may get lost. */
const PACE = 50, AGAIN = 200
/** Around the space the maps are different: a hand there would mean nothing. */
export const EDGE = 1.5

interface Peer {
  readonly link: Link
  /** Which attempt it is, so that an old answer is not taken for the new one. */
  readonly attempt: string
  /** I am the one who called. */
  readonly called: boolean
  readonly friend: boolean
  readonly until: number
  answered: boolean
  open: boolean
  person: string
  last: number
  at: readonly [number, number] | null
}

/**
 * Who is here, and a direct connection with each. The one who came later calls; the first call goes through the board,
 * the others through whoever is already connected. Alone, there are only a sign on the board and somebody reading it.
 */
export function room(o: Joining, { Peer, stun, id: newId, now, after }: Tools): Room {
  const me = newId(), since = now(), board = notices(o.board)
  const peers = new Map<string, Peer>()
  const failed = new Map<string, { n: number; next: number }>()
  const heard = new Map<string, string>()
  let left = false, beat = -Infinity, attempts = 0
  let next = () => {}

  /* ---------- connecting ---------- */

  function start(id: string, attempt: string, called: boolean, friend: boolean): Peer {
    const p: Peer = {
      attempt, called, friend, until: now() + (friend ? BY_FRIEND : BY_BOARD), answered: false, open: false, person: '', last: -1, at: null,
      link: new Link(Peer, stun, {
        open() { if (p.open) return; p.open = true; failed.delete(id); p.link.say(`=${o.me}`); if (at) p.link.move(packed()) },
        text: (s) => { if (peers.get(id) === p) listen(id, p, s) },
        bytes: (b) => { if (peers.get(id) === p) moved(id, p, b) },
        closed: () => { if (peers.get(id) === p) lose(id, p) },
      }),
    }
    peers.set(id, p)
    return p
  }

  function lose(id: string, p: Peer): void {
    peers.delete(id)
    p.link.close()
    const n = p.open ? 0 : (failed.get(id)?.n ?? 0) + 1
    failed.set(id, { n, next: now() + (p.open ? 2000 : p.friend ? 0 : 5000 * 3 ** (n - 1)) })
    if (p.person) o.onGone(id)
  }

  /** Sends what the browser says once it is ready, unless in the meantime it is not needed any more. */
  async function tell(id: string, p: Peer, card: Promise<string>, send: (text: string) => boolean | void): Promise<void> {
    try {
      const c = await card
      if (peers.get(id) === p && send(c[0] + p.attempt + c.slice(1)) === false) lose(id, p)
    } catch { if (peers.get(id) === p) lose(id, p) }
  }
  const post = (to: string) => (text: string) => board.send({ from: me, to, text })

  function call(id: string, friends: readonly Peer[]): Promise<void> {
    const p = start(id, (attempts++ % 1296).toString(36).padStart(2, '0'), true, friends.length > 0)
    return tell(id, p, p.link.offer(), friends.length ? (text) => { for (const f of friends) f.link.say(`>${id}${text}`) } : post(id))
  }

  async function receive(from: string, text: string, reply: (text: string) => boolean | void, friend: boolean): Promise<void> {
    const m = /^([oap])([0-9a-z]{2})(.+)$/.exec(text)
    if (!m || from === me) return
    const attempt = m[2]!, card = m[1]! + m[3]!, old = peers.get(from)
    if (m[1] !== 'o') {
      if (!old?.called || old.answered || old.attempt !== attempt) return
      old.answered = true
      return old.link.accept(card).catch(() => { if (peers.get(from) === old) lose(from, old) })
    }
    // a letter stays on the board for a while, and friends deliver the same one many times
    if (heard.get(from) === attempt || (old?.called && !old.open)) return
    heard.set(from, attempt)
    if (old) lose(from, old)
    if (peers.size >= MOST) return
    const p = start(from, attempt, false, friend)
    return tell(from, p, p.link.answer(card), reply)
  }

  /** Words between two connected people: who I am (=), pass this on (>), somebody sends you this (<). */
  function listen(id: string, p: Peer, s: string): void {
    if (s.length > 1000) return
    const rest = s.slice(1), who = rest.slice(0, 8)
    if (s[0] === '=') { if (!p.person && PERSON.test(rest)) { p.person = rest; show(id, p) } }
    else if (!ID.test(who)) return
    else if (s[0] === '>') { const to = peers.get(who); if (to?.open) to.link.say(`<${id}${rest.slice(8)}`) }
    else if (s[0] === '<') void receive(who, rest.slice(8), (text) => p.link.say(`>${who}${text}`), true)
  }

  /* ---------- the board ---------- */

  async function look(): Promise<void> {
    const { signs, letters } = await board.read()
    if (left) return
    const t = now(), calling = () => [...peers.values()].some((p) => p.called && !p.friend && !p.open)
    for (const [id, p] of peers) if (!p.open && t > p.until) lose(id, p)
    if (t - beat >= BEAT) { beat = t; board.sign(me, { since, beat, person: o.me }) }
    for (const { from, to, text } of letters) {
      const old = !signs.has(from) || t - signs.get(from)!.beat > FORGOTTEN
      // they hold network addresses: they go away as soon as they have served
      if (from === me ? peers.get(to)?.open !== false : old) board.drop(from, to)
      else if (to === me) await receive(from, text, post(from), false)
    }
    for (const [id, s] of signs) if (id !== me && t - s.beat > FORGOTTEN) board.clear(id)

    const before = [...signs].filter(([id, s]) => id !== me && s.person !== o.me && Math.abs(t - s.beat) < STALE && (s.since < since || (s.since === since && id < me)))
      .sort(([a, x], [b, y]) => x.since - y.since || (a < b ? -1 : 1))
    const crowd = before.filter(([, s]) => s.since > since - JUST_IN).length, myTurn = now() - since >= (crowd - CROWD + 1) * TURN
    for (const [id] of before) {
      const f = failed.get(id)
      if (left || peers.size >= MOST) break
      if (peers.has(id) || (f && (f.n >= TRIES || now() < f.next))) continue
      const friends = f?.n ? [] : [...peers.values()].filter((p) => p.open)
      // one at a time, or a few people arriving together would fill the board
      if (friends.length || (myTurn && !calling() && board.free() >= SPARE)) await call(id, friends)
    }
    if (!left) await board.flush()
  }

  let round = Promise.resolve()
  function again(): void {
    round = look().then(() => (now() - since < JUST_IN || [...peers.values()].some((p) => !p.open) ? CONNECTING : QUIET), () => UNREACHABLE).then((ms) => { if (!left) next = after(ms, again) })
  }

  /* ---------- positions: number, x, y ---------- */

  let at: readonly [number, number] | null = null, count = 0, fresh = false
  let pause: (() => void) | undefined, repeat: (() => void) | undefined

  function packed(): ArrayBuffer {
    const b = new DataView(new ArrayBuffer(20))
    b.setUint32(0, count++); b.setFloat64(4, at![0]); b.setFloat64(12, at![1])
    return b.buffer
  }
  function send(): void { const b = packed(); for (const p of peers.values()) if (p.open) p.link.move(b) }
  function pump(): void {
    fresh = false; repeat?.(); repeat = undefined
    send()
    pause = after(PACE, () => { pause = undefined; if (fresh) pump(); else repeat = after(AGAIN, () => { repeat = undefined; send() }) })
  }

  function moved(id: string, p: Peer, b: ArrayBuffer): void {
    if (b.byteLength !== 20) return
    const v = new DataView(b), n = v.getUint32(0), x = v.getFloat64(4), y = v.getFloat64(12)
    if (n <= p.last || !(Math.hypot(x, y) <= EDGE)) return
    p.last = n; p.at = [x, y]
    show(id, p)
  }
  function show(id: string, p: Peer): void { if (p.person && p.at) o.onHand({ id, person: p.person, x: p.at[0], y: p.at[1] }) }

  again()
  return {
    move(x, y) {
      if (left || !(Math.hypot(x, y) <= EDGE) || (at?.[0] === x && at[1] === y)) return
      at = [x, y]
      if (pause) fresh = true
      else if ([...peers.values()].some((p) => p.open)) pump()
    },
    leave() {
      if (left) return
      left = true
      next(); pause?.(); repeat?.()
      for (const p of peers.values()) p.link.close()
      peers.clear()
      void round.then(() => { board.clear(me); return board.flush() }).catch(() => { /* it goes stale by itself */ })
    },
  }
}
