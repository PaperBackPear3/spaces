/** What a reader finds in the room: a page of its own, and the file. No network, no saved data, nothing of the app. */
export interface Room {
  readonly page: HTMLElement
  readonly name: string
  readonly kind: string
  /** In the language of the person. */
  readonly words: { readonly play: string; readonly pause: string }
  /** How numbers are written there: `it`, `en`. */
  readonly language: string
  /** One of the `libraries` of the reader, as it is. */
  library(name: string): Blob
  /** Runs them here, one after the other. */
  load(...names: string[]): Promise<void>
  /**
   * Runs `job` on `input` away from the page, with those libraries, and gives back its answer. For all that is worked out from
   * a file without drawing it: whoever takes too long there is stopped, while here it would stop the app too, in Safari.
   * Like a skill, `job` is sent as text.
   */
  work<I, O>(names: readonly string[], job: (input: I) => O | Promise<O>, input: I): Promise<O>
  /**
   * Two fingers, two taps and the trackpad make the page bigger: `--k` goes from 1 to 8, and the reader uses it in its sizes.
   * `wheel`: the wheel too, as on the map. Not for what is longer than the screen, where it scrolls.
   */
  zoom(wheel?: boolean): void
}

/** What a reader can do there. When it fails, the file can still be downloaded. */
export interface Skill {
  /** Done when there is something to look at. */
  show(file: Blob, room: Room): Promise<void>
  /** Its first page, or what stands for it: at most `side` pixels each way. A reader with nothing to draw does not have it. */
  cover?(file: Blob, side: number, room: Room): Promise<HTMLCanvasElement>
}

/** Shows one kind of file, in the closed room of `src/readers`. */
export interface Reader {
  /** What it needs, by name: they are given to the room with the file, because from there nothing can be asked for. Fails with `Away` when the network is needed and is not there. */
  libraries?(): Promise<Readonly<Record<string, Blob>>>
  /** False when `cover` would have nothing to draw: the room is not even opened. */
  readonly draws: boolean
  /** Sent to the room as text: it must be whole by itself, and use nothing written outside of it. */
  readonly skill: () => Skill
}
/** The file may be fine: it is what reads it that has not arrived. */
export class Away extends Error {}
