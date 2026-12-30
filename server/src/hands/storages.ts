import type { Refusal } from '../refusal.ts'
import { drive } from './drive.ts'

/** Who somebody is and where they may be, as their storage tells it. */
export interface Guest {
  /** The space, as the storage knows it: the same for everybody who is in it. */
  readonly space: string
  /** The person, as the others know them in the app. Never a name, never an address. */
  readonly person: string
}

/**
 * How a storage says whether somebody may be in a space. `pass` is what the app of that person has sent: nothing in it is believed,
 * it only serves to ask the storage. It throws a `Refusal`: `ended` when the permission is over, `no` when there is no access, `busy` when nobody answers.
 * To add one: write it next to `drive.ts`, add its line here, and give the app its `pass` (`src/ports/storage.ts`).
 */
export type Check = (pass: Readonly<Record<string, unknown>>) => Promise<Guest>
export type { Refusal }

export const storages: Readonly<Record<string, Check>> = { drive }
