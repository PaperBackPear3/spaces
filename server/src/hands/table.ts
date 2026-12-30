/** One connection. What is written on it survives when Cloudflare puts the room to sleep. */
export interface Seat { readonly id: string; readonly person: string; readonly until: number }
export interface Line { readonly seat: Seat; send(text: string): void; close(code: number): void; /** Writes the seat again. */ sit(s: Seat): void }

/** Why the server closes. The app knows them (src/hands/index.ts). */
export const OVER = 4001, TOO_MUCH = 4008, NONSENSE = 4000

/** More people than this and the hands would only be in the way. It also keeps the work of one room small: everybody hears everybody. */
export const SEATS = 20
/** Phone, tablet, computer, and one that has not noticed it is gone. */
const EACH = 4
/** The app sends about ten positions a second. A few more in a row may have waited together on the way. */
const RATE = 12, BURST = 24, PATIENCE = 200
/** The space has centre 0 and radius 1. Somebody may be a little outside of it. */
const FAR = 8
/** The longest thing one can say is a new ticket. */
const LONGEST = 1024

/**
 * Who is in a room and what they hear of each other. Pure: connections, time and tickets come from outside.
 * People say: `[x,y]` my hand is there, or `[x,y,place]` there inside one of the spaces it contains, `["stay",ticket]` I may still be here,
 * `["news"]` I have just saved something in the space: what it is, only the storage knows.
 * They hear: `["here",[[id,person],…]]` who was already in, `["in",id,person]`, `["at",id,x,y]` with the place if there is one, `["news",id]`, `["out",id]`.
 */
export class Table {
  readonly #lines: () => Line[]
  readonly #ticket: (t: string) => Promise<{ person: string; until: number } | null>
  /** Forgotten when the room sleeps, and it only sleeps when nobody says anything. */
  readonly #said = new Map<string, { left: number; at: number; wasted: number }>()
  constructor(lines: () => Line[], ticket: (t: string) => Promise<{ person: string; until: number } | null>) { this.#lines = lines; this.#ticket = ticket }

  /** Nobody hears anything after their time: they are looked at before every word that goes out. */
  #others(me: string, now: number): Line[] {
    const all = this.#lines(), late = all.filter((l) => l.seat.until <= now)
    const inside = all.filter((l) => l.seat.until > now)
    for (const l of late) { l.close(OVER); this.#said.delete(l.seat.id); for (const o of inside) o.send(JSON.stringify(['out', l.seat.id])) }
    return inside.filter((l) => l.seat.id !== me)
  }

  /** Is there a seat? Asked before the connection is taken: whose time is up leaves theirs. */
  free(person: string, now: number): boolean {
    const all = this.#others('', now)
    return all.length < SEATS && all.filter((o) => o.seat.person === person).length < EACH
  }
  /** Right after `free`, with the line already among the others. */
  enter(line: Line, now: number): void {
    const others = this.#others(line.seat.id, now)
    line.send(JSON.stringify(['here', others.map((o) => [o.seat.id, o.seat.person])]))
    for (const o of others) o.send(JSON.stringify(['in', line.seat.id, line.seat.person]))
  }

  async hear(line: Line, said: unknown, now: number): Promise<void> {
    const { id, person, until } = line.seat, s = this.#said.get(id) ?? { left: BURST, at: now, wasted: 0 }
    s.left = Math.min(BURST, s.left + (now - s.at) * RATE); s.at = now; this.#said.set(id, s)
    if (s.left < 1) { if (++s.wasted > PATIENCE) this.leave(line, TOO_MUCH, now); return }
    s.left--
    if (until <= now) return this.leave(line, OVER, now)
    if (typeof said !== 'string' || said.length > LONGEST) return this.leave(line, NONSENSE, now)
    let m: unknown
    try { m = JSON.parse(said) } catch { return this.leave(line, NONSENSE, now) }
    if (Array.isArray(m) && m.length === 1 && m[0] === 'news') { const news = JSON.stringify(['news', id]); for (const o of this.#others(id, now)) o.send(news); return }
    if (!Array.isArray(m) || m.length < 2 || m.length > 3) return this.leave(line, NONSENSE, now)
    const [a, b, place] = m as unknown[]
    if (a === 'stay' && m.length === 2 && typeof b === 'string') {
      const t = await this.#ticket(b)
      // a ticket of another room, or of another person, is not a reason to stay
      if (!t || t.person !== person) return this.leave(line, OVER, now)
      return line.sit({ id, person, until: t.until })
    }
    if (typeof a !== 'number' || typeof b !== 'number' || !(Math.abs(a) <= FAR && Math.abs(b) <= FAR) || (m.length === 3 && !(typeof place === 'string' && /^[\w-]{1,40}$/.test(place)))) return this.leave(line, NONSENSE, now)
    // written again from the numbers: nothing of what somebody sends reaches the others as it is
    const at = JSON.stringify(['at', id, Math.round(a * 1e4) / 1e4, Math.round(b * 1e4) / 1e4, ...(m.length === 3 ? [place] : [])])
    for (const o of this.#others(id, now)) o.send(at)
  }

  leave(line: Line, code: number, now: number): void {
    this.#said.delete(line.seat.id); line.close(code)
    for (const o of this.#others(line.seat.id, now)) o.send(JSON.stringify(['out', line.seat.id]))
  }
}
