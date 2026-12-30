import type { Keys } from './seal.ts'

export interface Env extends Keys {
  /** The pages that may ask, separated by commas. */
  readonly PAGES: string
  readonly SIGN_IN: string
  readonly HANDS: string
  readonly GOOGLE_CLIENT_ID?: string
  readonly GOOGLE_CLIENT_SECRET?: string
  readonly ROOMS: DurableObjectNamespace
  readonly PER_ADDRESS: RateLimit
  readonly PER_DEVICE: RateLimit
}
