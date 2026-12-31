import { DurableObject } from 'cloudflare:workers'
import { sha256 } from '../bytes.ts'
import type { Env } from '../env.ts'
import { Refusal, type Why } from '../refusal.ts'
import { places } from './storages.ts'
import { TOOLS, Wrong, type Part } from './tools.ts'
import { renewed, type Kept } from './turn.ts'

/** Nobody has used it for this long: it is over, and nothing of it is left. */
const IDLE = 90 * 86_400_000
/** That it has ended is remembered for longer than a code lives, so that a code cannot begin it again. */
const AFTER = 3_600_000

/** How a tool has gone: what it says, what the agent got wrong, or why it could not be done. A mistake loses what it is on its way from one place to another, so it is told like this. */
export type Did = { readonly says: readonly Part[] } | { readonly wrong: string } | { readonly why: Why }

/**
 * One agent let in by one person. It keeps how many times it has been renewed and when, and nothing else: not who, not which agent, not the permission.
 * Its name is a number drawn when the person says yes, and it is written only inside what the agent carries, closed.
 *
 * What the agent asks for is done here too, and goes by without being kept: there is one of these for each agent, so what it writes can wait for its turn,
 * and here a big space has the time to be read (`server/README.md`).
 */
export class Grant extends DurableObject<Env> {
  #kept(): Promise<Kept | undefined> { return this.ctx.storage.get<Kept>('kept') }
  async #put(k: Kept, lasts: number): Promise<void> { await this.ctx.storage.put('kept', k); await this.ctx.storage.setAlarm(Date.now() + lasts) }

  /** No code has begun it yet. */
  async fresh(): Promise<boolean> { return !await this.#kept() }
  /** The code has been used. Once: the second time somebody has a copy, and it ends for both. */
  async begin(): Promise<number | null> {
    if (await this.#kept()) { await this.end(); return null }
    await this.#put({ turn: 1, at: Date.now() }, IDLE)
    return 1
  }
  /** The next turn, or `null` when it is over. */
  async next(turn: number): Promise<number | null> {
    const r = renewed(await this.#kept(), turn, Date.now())
    if (r.turn === null) { if (r.ends) await this.end() } else if (r.keep) await this.#put(r.keep, IDLE)
    return r.turn
  }
  async good(): Promise<boolean> { const k = await this.#kept(); return !!k && !k.ended }
  /** What never began has nothing to end, and nothing is written for it. */
  async end(): Promise<void> { if (await this.good()) await this.#put({ turn: 0, at: 0, ended: true }, AFTER) }
  override async alarm(): Promise<void> { await this.ctx.storage.deleteAll() }

  #last: Promise<unknown> = Promise.resolve()
  /** One at a time, for all that this agent writes. */
  readonly #alone = (f: () => Promise<void>): Promise<void> => { const p = this.#last.then(f); this.#last = p.catch(() => {}); return p }

  async use(place: string, token: string, tool: string, given: Record<string, unknown>): Promise<Did> {
    try {
      const shelf = places[place]!.open(token), t = TOOLS.find((t) => t.name === tool)!
      return { says: await t.run(given, {
        shelf, author: `agent-${this.ctx.id.toString().slice(-8)}`, alone: this.#alone,
        later: (f) => { this.ctx.waitUntil(f().catch(() => {})) },
        // it is already written: whoever is not told now sees it at their next look
        news: async (space) => { if (this.env.HANDS === 'on') try { await this.env.ROOMS.get(this.env.ROOMS.idFromName(await sha256(await shelf.room(space)))).news() } catch { /* nobody is told */ } },
      }) }
    } catch (e) { return e instanceof Wrong ? { wrong: e.message } : { why: e instanceof Refusal ? e.why : 'busy' } }
  }
}
