import type { Env } from '../env.ts'
import { drive } from './drive.ts'
import type { Shelf } from './shelf.ts'

/** A short permission and how long it lasts; and the long one, that only this server uses. */
export interface Short { readonly token: string; readonly seconds: number }

/**
 * What an agent needs of a storage: letting the person in through its own window, and then reading and writing for them.
 * To add one: write it next to `drive.ts` and add its line here. Which one it is travels, closed, in what the agent carries.
 */
export interface Place {
  ready(env: Env): boolean
  /** Its window, and the site it is on. `state` comes back as it is. */
  readonly site: string
  window(env: Env, back: string, state: string): string
  /** What the window has answered: a code that is good once, or `null` when the person has not said yes to everything. */
  code(answer: URLSearchParams): string | null
  start(env: Env, code: string, back: string): Promise<Short & { readonly long: string }>
  renew(env: Env, long: string): Promise<Short>
  open(token: string): Shelf
}

export const places: Readonly<Record<string, Place>> = { drive }
/** Until there are two, nobody is asked which one. */
export const FIRST = 'drive'
