import type { Live } from '../ports/live.ts'

export interface Tools {
  readonly id: () => string
  readonly now: () => number
  /** Calls back later, unless what it returns is called first. */
  readonly after: (ms: number, f: () => void) => () => void
}

/** How often the board is read, and how often I say again that I am here. */
const LOOK = 10_000, BEAT = 60_000
/** Who has not said it again for this long, by my clock, has gone without a word: a closed lid, a lost network. */
const SILENT = 150_000
/** A sign seen for the first time counts only when it is not older than this, by the clock of who left it. Otherwise it has to change first. */
const OLD = 300_000, FORGOTTEN = 900_000
/** Drive allows 30 labels, and two are already taken to recognise the file. */
const ROOM = 28
/** h<device> = when . person */
const KEY = /^h[0-9a-f]{8}$/, SIGN = /^([0-9a-z]{1,10})\.([\w-]{1,64})$/

/** Everybody leaves a sign on the board and reads those of the others. Devices never talk to each other. */
export function signs(tools: Partial<Tools> = {}): Live {
  const { id, now, after }: Tools = {
    id: () => crypto.randomUUID().slice(0, 8), now: Date.now,
    after: (ms, f) => { const t = setTimeout(f, ms); return () => clearTimeout(t) },
    ...tools,
  }
  return {
    join({ board, me, onPeople }) {
      const mine = `h${id()}`, seen = new Map<string, { beat: string; at: number }>()
      let left = false, said = -Infinity, told = '', cancel = () => {}, busy: Promise<void>
      const tell = (ids: readonly string[]) => { const k = ids.join(); if (k !== told && !left) { told = k; onPeople(ids) } }

      async function look(): Promise<void> {
        const all = Object.entries(await board.read()).filter(([k]) => KEY.test(k) && k !== mine), t = now()
        if (left) return
        const here = new Set<string>(), changes: Record<string, string | null> = {}
        for (const [k, v] of all) {
          const m = SIGN.exec(String(v)), age = m ? t - parseInt(m[1]!, 36) : Infinity
          if (age > FORGOTTEN) { changes[k] = null; continue } // whoever comes tidies up
          let s = seen.get(k)
          if (s?.beat !== m![1]) seen.set(k, s = { beat: m![1]!, at: s || Math.abs(age) < OLD ? t : -Infinity })
          if (t - s!.at < SILENT && m![2] !== me) here.add(m![2]!)
        }
        for (const k of seen.keys()) if (!all.some(([a]) => a === k)) seen.delete(k)
        tell([...here].sort())
        if (t - said >= BEAT && all.length - Object.keys(changes).length < ROOM) { changes[mine] = `${t.toString(36)}.${me}`; said = t }
        if (Object.keys(changes).length) await board.write(changes).catch((e) => { said = -Infinity; throw e })
      }
      const go = (): void => { busy = look().catch(() => tell([])).then(() => { if (!left) cancel = after(LOOK, go) }) }
      go()
      return () => {
        if (left) return
        left = true; cancel()
        // a sign may be on its way: it is taken off only once it has arrived
        void busy.then(() => (said > -Infinity ? board.write({ [mine]: null }) : undefined)).catch(() => { /* the others notice by themselves */ })
      }
    },
  }
}
