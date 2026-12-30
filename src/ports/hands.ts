/**
 * Seeing the others' hands move while they are in the same shared space, now. Nothing of this is kept.
 * A provider moves positions, and the word that something has changed, and nothing else: what has changed, names, colours and drawing belong to the app.
 * It must never put two people's devices in touch directly: each would learn the other's internet address.
 */
export interface Hands {
  /** Never fails: hands are an extra, and without them the space works as before. */
  join(o: Meeting): Room
}

export interface Meeting {
  /** What proves that I may be in this space, fresh each time (`pass` in ports/storage.ts). Asked again now and then, for as long as I stay. */
  pass(): Promise<Pass>
  /** Me, as the others know me: the id in `Person`. */
  readonly me: string
  /** Somebody's hand is there. Called about ten times a second for each person who moves. */
  onHand(h: Hand): void
  /** That hand will not move any more: its person left, or the connection dropped. */
  onGone(id: string): void
  /** Somebody has saved something in the space: it can be fetched now, without waiting for the next look. */
  onNews?(): void
  /** Whether there is now somebody who would hear `news`, also on another device of mine. */
  onListeners?(some: boolean): void
}

/** Only the storage it comes from, and its part of the server, know what is inside. */
export interface Pass { readonly storage: string; readonly pass: Readonly<Record<string, string>> }

export interface Room {
  /** Where my hand is. Call it as often as you like: what is too much, or for nobody, stays here. */
  move(x: number, y: number, place?: string): void
  /** Tells the others that I have saved something in the space. For nobody, or where it cannot be carried, it does nothing. */
  news(): void
  /** Afterwards nothing is sent nor reported. */
  leave(): void
}

/** `id` is a device, because one person may have two. The position is inside the space, or inside `place`, one of those it contains: centre 0, radius 1.
 * The place is said because with some looks what is inside lies differently on each screen. */
export interface Hand { readonly id: string; readonly person: string; readonly x: number; readonly y: number; readonly place?: string }
