import { decode, tidy } from './words.ts'

export interface Copied { readonly url: string; readonly title?: string }

/** More than this is something to read, not the title of a link. */
const LONGEST = 300
const BIGGEST = 200_000
const TAG = /<(\/?)([a-z][\w:-]{0,40})(?![\w:-])((?:"[^"]*"|'[^']*'|[^'"<>])*)>/iy
const COMMENT = /<!--[^]*?-->|<[!?][^<>]*>/y
/** They do not split a word; every other tag does. */
const INLINE = /^(a|abbr|b|bdi|bdo|cite|code|em|font|i|mark|q|s|small|span|strong|sub|sup|u|wbr)$/
/** What is inside is not shown. */
const UNSEEN = /^(head|script|style|template|title|noscript)$/

function attribute(attributes: string, name: string): string {
  for (const [, n, a, b, c] of attributes.matchAll(/([^\s=/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g)) if (n!.toLowerCase() === name) return decode(a ?? b ?? c ?? '')
  return ''
}
function web(s: string): string | null {
  if (!/^https?:\/\/\S+$/i.test(s)) return null
  try { return new URL(s).href } catch { return null }
}

/** The only link in a piece of page, when there is nothing written outside of it. */
function onlyLink(html: string): { href: string; title: string } | null {
  if (html.length > BIGGEST) return null
  const small = html.toLowerCase()
  let href: string | null = null, inside = false, heading = false, all = '', head = '', picture = ''
  for (let i = 0; i < html.length;) {
    if (html[i] !== '<') {
      const end = html.indexOf('<', i), t = decode(html.slice(i, end < 0 ? html.length : end))
      i = end < 0 ? html.length : end
      if (!inside && tidy(t)) return null
      all += t; if (heading) head += t
      continue
    }
    COMMENT.lastIndex = TAG.lastIndex = i
    if (COMMENT.test(html)) { i = COMMENT.lastIndex; continue }
    const m = TAG.exec(html)
    // browsers write well-formed HTML: anything else is not worth guessing
    if (!m) return null
    i = TAG.lastIndex
    const closing = m[1] === '/', tag = m[2]!.toLowerCase(), attributes = m[3]!
    if (!INLINE.test(tag)) { all += ' '; head += ' ' }
    if (UNSEEN.test(tag) && !closing) {
      const end = small.indexOf(`</${tag}`, i)
      if (end < 0) return null
      i = end
    } else if (tag === 'a') {
      inside = false
      const to = closing ? null : web(attribute(attributes, 'href'))
      // two links to the same page are one: often the picture and the title each have theirs
      if (to) { if (href && href !== to) return null; href = to; inside = true }
    } else if (/^h[1-6]$/.test(tag)) heading = !closing && !tidy(head)
    else if (tag === 'img' && inside) picture ||= attribute(attributes, 'alt')
  }
  const title = tidy(head) || tidy(all) || tidy(picture)
  return href && title && all.replace(/\s+/g, ' ').trim().length <= LONGEST ? { href, title } : null
}

const bare = (s: string): string => s.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')

/**
 * What was copied, when it is a link: its address, or a piece of page that is all one link. Nobody is asked anything.
 * `null` when there is something else too: words with a link among them are words, and would be lost.
 */
export function copied(plain: string, html = ''): Copied | null {
  const address = plain.trim(), here = web(address), link = onlyLink(html)
  if (!here) {
    return link ? { url: link.href, ...(bare(link.title) !== bare(link.href) && { title: link.title }) } : null
  }
  // the words of a link that goes somewhere else would lie about this one
  const title = link?.href === here && !web(link.title) && bare(link.title) !== bare(address) ? link.title : ''
  return { url: address, ...(title && { title }) }
}
