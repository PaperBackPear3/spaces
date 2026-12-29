import type { Language, Words } from '../ports/language.ts'

/**
 * The language in use, and what it says. Everybody reads `words.something` at the moment of showing it:
 * a copy kept aside would stay in the old language when it changes.
 */
export let language: Language
export let words: Words
/** The names of the plain ones, without anything to fill in. */
export type Text = { [K in keyof Words]: Words[K] extends string ? K : never }[keyof Words]
export function speak(l: Language): void { language = l; words = l.words }

/** The first language wanted among those that exist. The country does not count: `it-CH` is `it`. */
export function choose(wanted: readonly string[], all: readonly string[], otherwise: string): string {
  for (const w of wanted) { const id = w.toLowerCase().split('-')[0]!; if (all.includes(id)) return id }
  return otherwise
}
