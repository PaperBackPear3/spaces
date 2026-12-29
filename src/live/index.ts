import type { Live } from '../ports/live.ts'
import { room, type Tools } from './room.ts'

/** Google's own, used by most of the web for this: free, and with no promise that it will last. */
const STUN = ['stun:stun.l.google.com:19302']

/** Straight from browser to browser. The board is only needed to find each other. */
export function direct(tools: Partial<Tools> = {}): Live {
  return {
    join(o) {
      const Peer = tools.Peer ?? globalThis.RTCPeerConnection
      // switched off in some browsers, by choice or by a company
      if (!Peer) return { move() {}, leave() {} }
      return room(o, {
        stun: STUN,
        id: () => crypto.randomUUID().slice(0, 8),
        now: Date.now,
        after: (ms, f) => { const t = setTimeout(f, ms); return () => clearTimeout(t) },
        ...tools, Peer,
      })
    },
  }
}
