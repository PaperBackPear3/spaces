import type { Doc } from '../../../src/core/document.ts'

export interface Shown { readonly id: string; /** `null`: it has none, or it is not known. */ readonly name: string | null; readonly shared: boolean }

/** The spaces of one person, for as long as one request lasts. It throws a `Refusal`: `ended` when the permission is over, `no` when it is not allowed, `busy` when nobody answers. */
export interface Shelf {
  /** Who they are, as the others know them in the app. */
  me(): Promise<string>
  /** The spaces that are on their map and that they may change. */
  spaces(): Promise<readonly Shown[]>
  /** One of those, or their own first page (`MAP`). `null`: it is not one of theirs. */
  read(id: string): Promise<Doc | null>
  /** The same, only to look: as the list just found it, with one question instead of three. Not to write on. */
  look(id: string): Promise<Doc | null>
  /** Only for one that has been read: it never makes a new one. */
  write(doc: Doc): Promise<void>
  /** A new space, of this person only. It is on their map when its place is written there. */
  create(doc: Doc): Promise<void>
  /** What is in a photo or a file of a space. `null`: it is not there. */
  file(id: string, ref: string): Promise<Blob | null>
  /** Where the person can open one of the biggest, that are not read here. `null`: it is not one of those. */
  page(way: string): string | null
  /** The room of a space, as in `hands/ticket.ts`: who is in it now is told that there is something new. */
  room(id: string): Promise<string>
}
