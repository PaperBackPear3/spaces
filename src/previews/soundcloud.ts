import type { Site } from '../ports/preview.ts'
import { text } from './words.ts'

/** A person, a track, a set. One piece more is the code of a private one: not asked. */
const PAGE = /^\/([\w-]+)(\/sets\/[\w-]+|\/(?!sets\/?$)[\w-]+)?\/?$/
/** Pages of the site itself, or about who is looking. */
const NOT_PEOPLE = /^(charts|discover|feed|library|logout|messages|notifications|pages|people|search|settings|signin|stations|stream|tags|upload|you)$/

const soundcloud: Site = {
  answers: ['soundcloud.com'],
  pictures: ['.sndcdn.com'],
  async preview(url, ask) {
    // on.soundcloud.com is a short link: only opening it tells where it goes
    const [, who, what = ''] = (/^(www\.|m\.)?soundcloud\.com$/.test(url.hostname) && PAGE.exec(url.pathname)) || []
    if (!who || NOT_PEOPLE.test(who)) return null
    const a = await ask(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(`https://soundcloud.com/${who}${what}`)}`)
    return { title: text(a, 'title'), pictures: [text(a, 'thumbnail_url')] }
  },
}
export default soundcloud
