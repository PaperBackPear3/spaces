/**
 * Seeing the others' hands move while they are in the same space, now. Nothing of this is kept.
 * A provider moves positions and nothing else: names, colours and drawing belong to the app.
 */
export interface Live {
  /** Never fails: hands are an extra, and without them the space works as before. */
  join(o: Joining): Room
}

export interface Joining {
  /** Where the people of this space leave each other the few words needed to connect. */
  readonly board: Board
  /** Me, as the others know me: the id in `Person`. */
  readonly me: string
  /** Somebody's hand is here. Called up to 20 times a second for each person. */
  onHand(h: Hand): void
  /** That hand will not move any more: its person left, or the connection dropped. */
  onGone(id: string): void
}

export interface Room {
  /** Where my hand is. Call it as often as you like, only while it moves: what is too much is dropped here. */
  move(x: number, y: number): void
  /** Afterwards nothing is sent nor reported. */
  leave(): void
}

/** `id` is a device, because one person may have two. The position is inside the space, which has centre 0 and radius 1. */
export interface Hand { readonly id: string; readonly person: string; readonly x: number; readonly y: number }

/**
 * A handful of short labels that everybody in the space can read and write, apart from the document:
 * they change one by one, so two people never overwrite each other and the document does not grow.
 * At most 30 of them, 124 bytes each with their name: the limits of Drive, the narrowest we know.
 */
export interface Board {
  read(): Promise<Readonly<Record<string, string>>>
  /** Only the labels named here change; `null` takes one away, also when it is not there. */
  write(changes: Readonly<Record<string, string | null>>): Promise<void>
}
