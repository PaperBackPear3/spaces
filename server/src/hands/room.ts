import { DurableObject } from 'cloudflare:workers'
import type { Env } from '../env.ts'
import { NONSENSE, Table, type Line, type Seat } from './table.ts'
import { read, type Ticket } from './ticket.ts'

/** The name of the way we talk: whoever connects says it, and the ticket right after. */
export const PROTOCOL = 'spaces-hands-1'

interface Kept extends Seat { readonly room: string }

/** The people of one space who are here now. It keeps nothing: when the last one leaves there is nothing left of it. */
export class Room extends DurableObject<Env> {
  readonly #table = new Table(
    // while closing a connection is still in the list
    () => this.ctx.getWebSockets().filter((w) => w.readyState === WebSocket.OPEN).map(line),
    async (t) => { const k = await read(this.env, t); return k && k.room === this.#room() ? k : null },
  )
  #room(): string | undefined { return (this.ctx.getWebSockets()[0]?.deserializeAttachment() as Kept | undefined)?.room }

  /** Only the Worker gets here, and only with a ticket it has read. */
  override async fetch(q: Request): Promise<Response> {
    const { room, person, until } = JSON.parse(q.headers.get('x-ticket')!) as Ticket
    if (!this.#table.free(person, now())) return new Response(null, { status: 503 })
    const { 0: theirs, 1: mine } = new WebSocketPair()
    this.ctx.acceptWebSocket(mine)
    mine.serializeAttachment({ id: crypto.randomUUID().slice(0, 8), person, until, room } satisfies Kept)
    this.#table.enter(line(mine), now())
    return new Response(null, { status: 101, webSocket: theirs, headers: { 'Sec-WebSocket-Protocol': PROTOCOL } })
  }

  /** Called by the server, never from outside. */
  news(): void { this.#table.news(now()) }

  override webSocketMessage(w: WebSocket, said: string | ArrayBuffer): Promise<void> { return this.#table.hear(line(w), said, now()) }
  override webSocketClose(w: WebSocket): void { this.#table.leave(line(w), 1000, now()) }
  override webSocketError(w: WebSocket): void { this.#table.leave(line(w), NONSENSE, now()) }
}

const now = (): number => Date.now() / 1000
const line = (w: WebSocket): Line => {
  const k = w.deserializeAttachment() as Kept
  return {
    seat: k,
    // a connection may break between one word and the next: Cloudflare tells it apart
    send(t) { try { w.send(t) } catch { /* it is gone */ } },
    close(code) { try { w.close(code) } catch { /* it was already closed */ } },
    sit(s) { w.serializeAttachment({ ...s, room: k.room } satisfies Kept) },
  }
}
