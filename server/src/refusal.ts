/**
 * Why something was refused, in one word that the app knows. Nothing of what was sent, nor of what the storage answered, ever goes in here:
 * errors end up in screens and in logs.
 */
export type Why =
  /** This part is switched off, or was never set up. */
  | 'off'
  /** Not from one of our pages, or not asked the way they do. */
  | 'page'
  /** Not something we understand, or not signed as it should. */
  | 'bad'
  /** Too often. */
  | 'slow'
  /** The clock of the device is wrong: `now` tells the right time. */
  | 'clock'
  /** Sign again, with the `nonce` that comes along. */
  | 'nonce'
  /** The permission is over: only the person can give another. */
  | 'ended'
  /** The person did not allow what is needed. */
  | 'scope'
  /** No access to that space. */
  | 'no'
  /** More than can be read here in one go. */
  | 'big'
  /** The storage does not answer: try again later. */
  | 'busy'

const STATUS: Record<Why, number> = { off: 503, page: 403, bad: 400, slow: 429, clock: 400, nonce: 409, ended: 401, scope: 403, no: 403, big: 413, busy: 503 }

export class Refusal extends Error {
  readonly why: Why
  readonly more: Readonly<Record<string, string | number>>
  constructor(why: Why, more: Readonly<Record<string, string | number>> = {}) { super(why); this.why = why; this.more = more }
  answer(): Response { return Response.json({ error: this.why, ...this.more }, { status: STATUS[this.why] }) }
}
