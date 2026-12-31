import type { Grant } from './agents/grant.ts'
import type { Room } from './hands/room.ts'
import type { Keys } from './seal.ts'

export interface Env extends Keys {
  /** The pages that may ask, separated by commas. */
  readonly PAGES: string
  readonly SIGN_IN: string
  readonly HANDS: string
  readonly AGENTS: string
  readonly GOOGLE_CLIENT_ID?: string
  readonly GOOGLE_CLIENT_SECRET?: string
  readonly ROOMS: DurableObjectNamespace<Room>
  readonly GRANTS: DurableObjectNamespace<Grant>
  readonly PER_ADDRESS: RateLimit
  readonly PER_DEVICE: RateLimit
  /** What one agent of one person asks for. */
  readonly PER_AGENT: RateLimit
}
