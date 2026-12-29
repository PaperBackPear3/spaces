import type { Board } from '../ports/live.ts'

/** Somebody is in the space: since when, and when they last said so. Times are of their own clock. */
export interface Sign { readonly since: number; readonly beat: number; readonly person: string }
export interface Letter { readonly from: string; readonly to: string; readonly text: string }

/** A device in a space, for as long as it stays: 8 hexadecimal digits. */
export const ID = /^[0-9a-f]{8}$/
export const PERSON = /^[\w-]{1,64}$/
/** Drive allows 30 to one app, and two are already taken to recognise the file. */
const ROOM = 28
/** 124 bytes, less a name of 18. */
const PIECE = 106
const SIGN = /^h([0-9a-f]{8})$/, PART = /^h([0-9a-f]{8})([0-9a-f]{8})(\d)$/

/**
 * Signs and letters on a board of short labels:
 *
 *   h<who>            since . beat . person
 *   h<from><to><n>    piece n of a letter; the first one starts with how many they are
 *
 * Changes are gathered and leave together: one trip, and nobody ever reads half a letter.
 */
export function notices(board: Board) {
  let seen: Record<string, string> = {}
  let changes: Record<string, string | null> = {}
  const now = () => Object.entries({ ...seen, ...changes }).filter((e): e is [string, string] => e[1] !== null)
  const without = (yes: (key: string) => boolean) => { for (const [k] of now()) if (yes(k)) changes[k] = null }

  return {
    async read(): Promise<{ signs: Map<string, Sign>; letters: Letter[] }> {
      const all = await board.read(), signs = new Map<string, Sign>(), parts = new Map<string, string[]>()
      seen = {}
      for (const [k, v] of Object.entries(all)) {
        if (typeof v !== 'string') continue
        const who = SIGN.exec(k)?.[1], part = PART.exec(k)
        if (who || part) seen[k] = v
        if (who) {
          const m = /^([0-9a-z]{1,10})\.([0-9a-z]{1,10})\.(.+)$/.exec(v)
          if (m && PERSON.test(m[3]!)) signs.set(who, { since: parseInt(m[1]!, 36), beat: parseInt(m[2]!, 36), person: m[3]! })
        } else if (part) {
          const key = part[1]! + part[2]!, l = parts.get(key) ?? []
          l[Number(part[3])] = v
          parts.set(key, l)
        }
      }
      const letters: Letter[] = []
      for (const [key, l] of parts) {
        const n = Number(l[0]?.[0]), whole = Array.from({ length: n || 0 }, (_, i) => l[i])
        // also the broken ones, without text: whoever tidies up has to know that they are there
        letters.push({ from: key.slice(0, 8), to: key.slice(8), text: n && whole.every((p) => p !== undefined) ? whole.join('').slice(1) : '' })
      }
      return { signs, letters }
    },
    sign(who: string, s: Sign): void { changes[`h${who}`] = `${s.since.toString(36)}.${s.beat.toString(36)}.${s.person}` },
    /** How many labels are still free. */
    free: (): number => ROOM - now().length,
    /** False when the board is full: it will be tried again later. */
    send({ from, to, text }: Letter): boolean {
      const key = `h${from}${to}`, n = Math.ceil((text.length + 1) / PIECE)
      without((k) => k.length === 18 && k.startsWith(key))
      if (n > 9 || now().length + n > ROOM) return false
      const whole = `${n}${text}`
      for (let i = 0; i < n; i++) changes[key + i] = whole.slice(i * PIECE, (i + 1) * PIECE)
      return true
    },
    drop(from: string, to: string): void { without((k) => k.length === 18 && k.startsWith(`h${from}${to}`)) },
    /** Everything that somebody left. */
    clear(who: string): void { without((k) => k.startsWith(`h${who}`)) },
    async flush(): Promise<void> {
      const c = changes
      if (!Object.keys(c).length) return
      changes = {}
      try { await board.write(c) } catch (e) { changes = { ...c, ...changes }; throw e }
      for (const [k, v] of Object.entries(c)) if (v === null) delete seen[k]; else seen[k] = v
    },
  }
}
