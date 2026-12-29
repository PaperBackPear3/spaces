/** Asks one of the site's `answers` hosts and gives back its JSON. Fails on anything else: another host, a refusal, an answer too long or too late. */
export type Ask = (address: string) => Promise<unknown>

/** What a site says about one of its pages. Nothing here is trusted: whoever calls cleans the title and checks where the pictures are. */
export interface Found {
  readonly title: string
  /** Addresses, the best first: the first one that exists is taken. */
  readonly pictures?: readonly string[]
}

/**
 * A site that tells title and picture of its own pages to whoever asks, with no key and nobody in between.
 * It is asked once, by the person who pastes, and only about the page they have pasted.
 */
export interface Site {
  /** The only hosts asked for an answer. With a dot in front, everything under that domain. */
  readonly answers: readonly string[]
  /** The only hosts a picture is taken from, written the same way. */
  readonly pictures: readonly string[]
  /**
   * `null` when this is not a page it knows: a settings page, a private link, a search.
   * What it asks is built from the id of the page only: the rest of the address may say who sent it, or open something private.
   */
  preview(url: URL, ask: Ask): Promise<Found | null>
}
