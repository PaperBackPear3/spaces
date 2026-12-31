/** An answer may be lost on its way, and two windows of the same agent may renew together: for this long the renewal just used is still good. */
export const GRACE = 60_000

/** All that is kept of an agent. */
export interface Kept { readonly turn: number; readonly at: number; readonly ended?: true }

/**
 * Renewed with what was given at that turn. A number: that is the turn now, and `keep` is what to write, if anything. `null`: it is over.
 * One that was used long ago is a copy in the wrong hands, and `ends` says that it is over for both.
 */
export function renewed(k: Kept | undefined, turn: number, now: number): { readonly turn: number; readonly keep?: Kept } | { readonly turn: null; readonly ends: boolean } {
  if (!k || k.ended) return { turn: null, ends: false }
  if (turn === k.turn) return { turn: turn + 1, keep: { turn: turn + 1, at: now } }
  return turn === k.turn - 1 && now - k.at < GRACE ? { turn: k.turn } : { turn: null, ends: true }
}
