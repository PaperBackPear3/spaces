import { pack, unpack } from './card.ts'

export type PeerConnection = new (config: RTCConfiguration) => RTCPeerConnection

export interface Ears {
  open(): void
  text(s: string): void
  bytes(b: ArrayBuffer): void
  /** Lost, or closed by the other side. Never called after my own `close`. */
  closed(): void
}

/** Finding all one's addresses can take long on odd networks: after this, what has been found is enough. */
const LONG_ENOUGH = 1500

/** One direct connection between two browsers: words that always arrive, and positions that may get lost. */
export class Link {
  readonly #pc: RTCPeerConnection
  readonly #words: RTCDataChannel
  readonly #moves: RTCDataChannel
  #over = false

  constructor(Peer: PeerConnection, stun: readonly string[], ears: Ears) {
    this.#pc = new Peer({ iceServers: stun.map((urls) => ({ urls })) })
    // agreed beforehand: both sides open them, and nobody can add others
    this.#words = this.#pc.createDataChannel('words', { negotiated: true, id: 0 })
    // a position sent again would arrive late, when a newer one is already here
    this.#moves = this.#pc.createDataChannel('moves', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 })
    this.#moves.binaryType = 'arraybuffer'
    const end = () => { if (!this.#over) { this.close(); ears.closed() } }
    for (const c of [this.#words, this.#moves]) {
      c.onopen = () => { if (!this.#over && this.#words.readyState === 'open' && this.#moves.readyState === 'open') ears.open() }
      c.onclose = end
    }
    this.#words.onmessage = (e) => { if (!this.#over && typeof e.data === 'string') ears.text(e.data) }
    this.#moves.onmessage = (e) => { if (!this.#over && e.data instanceof ArrayBuffer) ears.bytes(e.data) }
    this.#pc.onconnectionstatechange = () => { if (this.#pc.connectionState === 'failed' || this.#pc.connectionState === 'closed') end() }
  }

  async offer(): Promise<string> { return this.#describe(await this.#pc.createOffer()) }
  async answer(card: string): Promise<string> { await this.#hear(card, 'offer'); return this.#describe(await this.#pc.createAnswer()) }
  accept(card: string): Promise<void> { return this.#hear(card, 'answer') }

  say(s: string): void { if (this.#words.readyState === 'open') this.#words.send(s) }
  /** On a slow network the old ones are skipped, not queued. */
  move(b: ArrayBuffer): void { if (this.#moves.readyState === 'open' && this.#moves.bufferedAmount < 1000) this.#moves.send(b) }
  close(): void { this.#over = true; this.#pc.close() }

  async #hear(card: string, type: RTCSdpType): Promise<void> {
    const d = unpack(card)
    if (d?.type !== type) throw new Error('not a card')
    await this.#pc.setRemoteDescription(d)
  }

  /** All at once and not address by address: each message is a trip to Drive. */
  async #describe(d: RTCSessionDescriptionInit): Promise<string> {
    const pc = this.#pc
    await pc.setLocalDescription(d)
    if (pc.iceGatheringState !== 'complete') await new Promise<void>((done) => {
      const t = setTimeout(done, LONG_ENOUGH)
      pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done() } })
    })
    return pack(pc.localDescription!.sdp)
  }
}
