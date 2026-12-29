import type { Board } from '../../src/ports/live.ts'
import type { PeerConnection } from '../../src/live/link.ts'

/** Labels with the limits of Drive, which merges them one by one: written from its documentation. */
export class FakeBoard implements Board {
  readonly labels: Record<string, string> = { doc: 'space', kind: 'doc' }
  reads = 0
  readonly writes: Record<string, string | null>[] = []
  down = false
  async read(): Promise<Record<string, string>> { this.reads++; if (this.down) throw new Error('down'); return { ...this.labels } }
  async write(c: Record<string, string | null>): Promise<void> {
    if (this.down) throw new Error('down')
    const after = Object.entries({ ...this.labels, ...c }).filter((e): e is [string, string] => e[1] !== null)
    for (const [k, v] of after) if (new TextEncoder().encode(k + v).length > 124) throw new Error(`too long: ${k}`)
    // all or nothing
    if (after.length > 30) throw new Error('too many labels')
    this.writes.push(c)
    for (const k in this.labels) delete this.labels[k]
    Object.assign(this.labels, Object.fromEntries(after))
  }
  get letters(): string[] { return Object.keys(this.labels).filter((k) => /^h[0-9a-f]{16}\d$/.test(k)) }
  get signs(): string[] { return Object.keys(this.labels).filter((k) => /^h[0-9a-f]{8}$/.test(k)) }
}

/** Time that passes only when asked. */
export class FakeTime {
  t = Date.parse('2027-01-01T10:00:00Z')
  #n = 0
  #due = new Map<number, { at: number; f: () => void }>()
  readonly now = (): number => this.t
  readonly after = (ms: number, f: () => void): (() => void) => { const n = this.#n++; this.#due.set(n, { at: this.t + ms, f }); return () => { this.#due.delete(n) } }
  get waiting(): number { return this.#due.size }
  async pass(ms: number): Promise<void> {
    const end = this.t + ms
    await settle()
    for (;;) {
      const first = [...this.#due].filter(([, d]) => d.at <= end).sort(([a, x], [b, y]) => x.at - y.at || a - b)[0]
      if (!first) break
      this.#due.delete(first[0]); this.t = Math.max(this.t, first[1].at); first[1].f()
      await settle()
    }
    this.t = end
  }
}
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)) }

/** Browsers that can reach each other, or not. `sent` holds every position that left. */
export class FakeNet {
  readonly made: FakePeer[] = []
  sent = 0
  blocked = false
  readonly Peer: PeerConnection
  constructor() { const net = this; this.Peer = class extends FakePeer { constructor(c: RTCConfiguration) { super(net, c) } } as unknown as PeerConnection }
  find(ufrag: string): FakePeer | undefined { return this.made.find((p) => p.ufrag === ufrag) }
  get open(): number { return this.made.filter((p) => p.connectionState === 'connected').length }
}

class FakeChannel {
  readyState = 'connecting'; bufferedAmount = 0; binaryType = 'blob'
  onopen: (() => void) | null = null; onclose: (() => void) | null = null; onmessage: ((e: { data: unknown }) => void) | null = null
  other: FakeChannel | undefined
  readonly net: FakeNet; readonly name: string
  constructor(net: FakeNet, name: string) { this.net = net; this.name = name }
  send(data: unknown): void { if (this.name === 'moves') this.net.sent++; const to = this.other; queueMicrotask(() => { if (to?.readyState === 'open') to.onmessage?.({ data }) }) }
  shut(): void { if (this.readyState !== 'closed') { this.readyState = 'closed'; queueMicrotask(() => this.onclose?.()) } }
}

export class FakePeer {
  readonly net: FakeNet; readonly config: RTCConfiguration
  readonly ufrag: string; readonly channels: FakeChannel[] = []
  connectionState = 'new'; iceGatheringState = 'new'
  onconnectionstatechange: (() => void) | null = null
  localDescription: RTCSessionDescriptionInit | null = null; remote: string | undefined
  constructor(net: FakeNet, config: RTCConfiguration) { this.net = net; this.config = config; this.ufrag = `u${String(net.made.length).padStart(3, '0')}`; net.made.push(this) }
  createDataChannel(name: string): FakeChannel { const c = new FakeChannel(this.net, name); this.channels.push(c); return c }
  async createOffer(): Promise<RTCSessionDescriptionInit> { return { type: 'offer', sdp: chrome(this.ufrag, 'actpass') } }
  async createAnswer(): Promise<RTCSessionDescriptionInit> { return { type: 'answer', sdp: chrome(this.ufrag, 'active') } }
  addEventListener(): void {}
  async setLocalDescription(d: RTCSessionDescriptionInit): Promise<void> { this.localDescription = d; this.iceGatheringState = 'complete'; this.#meet() }
  async setRemoteDescription(d: RTCSessionDescriptionInit): Promise<void> { this.remote = /ice-ufrag:(\S+)/.exec(d.sdp!)![1]; this.#meet() }
  #meet(): void {
    const other = this.net.find(this.remote ?? '')
    if (this.net.blocked || !this.localDescription || other?.remote !== this.ufrag || !other.localDescription || this.connectionState !== 'new') return
    for (const p of [this, other]) p.connectionState = 'connected'
    this.channels.forEach((c, i) => { c.other = other.channels[i]; other.channels[i]!.other = c })
    for (const c of [...this.channels, ...other.channels]) { c.readyState = 'open'; queueMicrotask(() => c.onopen?.()) }
  }
  close(): void { if (this.connectionState === 'closed') return; this.connectionState = 'closed'; for (const c of this.channels) { c.other?.shut(); c.shut() } }
  /** The network goes away without a word. */
  fail(): void { this.connectionState = 'failed'; this.onconnectionstatechange?.() }
}

export const PRINT = Array.from({ length: 32 }, (_, i) => (i * 7 + 3).toString(16).padStart(2, '0').toUpperCase()).join(':')
/** As Chrome writes it, with two home addresses hidden behind a name and one on the internet. */
export const chrome = (ufrag: string, setup: string): string => ['v=0', 'o=- 4611731400430051336 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=extmap-allow-mixed', 'a=msid-semantic: WMS',
  'm=application 54321 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 203.0.113.7',
  'a=candidate:1467250027 1 udp 2122260223 1b0dbd2c-6a7c-4d6e-9b0a-0f3b0c1d2e3f.local 54321 typ host generation 0 network-id 1 network-cost 10',
  'a=candidate:1467250028 1 udp 2122197247 2c0dbd2c-6a7c-4d6e-9b0a-0f3b0c1d2e3f.local 54322 typ host generation 0 network-id 2',
  'a=candidate:842163049 1 udp 1685987071 203.0.113.7 61000 typ srflx raddr 0.0.0.0 rport 0 generation 0 network-id 1 network-cost 10',
  'a=candidate:344579997 1 tcp 1518280447 1b0dbd2c-6a7c-4d6e-9b0a-0f3b0c1d2e3f.local 9 typ host tcptype active generation 0',
  `a=ice-ufrag:${ufrag}`, 'a=ice-pwd:asd88fgpdd777uzjYhagZgab', 'a=ice-options:trickle', `a=fingerprint:sha-256 ${PRINT}`, `a=setup:${setup}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n')
