/** Words that come from outside: read with care, and never put in a page as HTML. */

const NAMED: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»' }

/** `&amp;` and its kind become the character they stand for, once only. What is not known stays as it is. */
export const decode = (s: string): string => s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,6}));/gi, (all, ten?: string, sixteen?: string, name?: string) => {
  if (name) return NAMED[name.toLowerCase()] ?? all
  const n = ten ? parseInt(ten, 10) : parseInt(sixteen!, 16)
  return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : all
})

const LONGEST = 120
/** One line, not too long, without characters that cannot be seen or that turn around what comes after. */
export function tidy(s: string): string {
  const letters = [...s.replace(/[\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, '').replace(/[\s\p{Cc}]+/gu, ' ').trim()]
  return letters.length > LONGEST ? letters.slice(0, LONGEST - 1).join('').trimEnd() + '…' : letters.join('')
}

/** A field of an answer, when it is there and it is text. */
export function text(answer: unknown, field: string): string {
  const v = typeof answer === 'object' && answer !== null ? (answer as Record<string, unknown>)[field] : undefined
  return typeof v === 'string' ? v : ''
}
