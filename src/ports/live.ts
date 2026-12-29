/**
 * Who else is in the same shared space, now. Nothing of this is kept.
 * A provider tells ids and nothing else: names and colours belong to the app.
 * It must never put two people's devices in touch directly: each would learn the other's internet address.
 */
export interface Live {
  /** Never fails: this is an extra, and without it the space works as before. What it returns is called to go away. */
  join(o: Joining): () => void
}

export interface Joining {
  /** Where the people of this space leave each other a few words. */
  readonly board: Board
  /** Me, as the others know me: the id in `Person`. */
  readonly me: string
  /** The others who are here, each once, whenever they change. */
  onPeople(ids: readonly string[]): void
}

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
