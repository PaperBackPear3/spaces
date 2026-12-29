import type { Site } from '../ports/preview.ts'
import { text } from './words.ts'

const HOSTS = /^(www\.|m\.|music\.)?youtube\.com$/
const VIDEO = /^[\w-]{11}$/, LIST = /^[\w-]{12,64}$/

/** The page as YouTube itself would write it, without who shared it and from which second. */
function page(u: URL): string | null {
  const [, first = '', second = ''] = u.pathname.split('/')
  const id = u.hostname === 'youtu.be' ? first : !HOSTS.test(u.hostname) ? '' : first === 'watch' ? u.searchParams.get('v') ?? '' : /^(shorts|live|embed)$/.test(first) ? second : ''
  if (VIDEO.test(id)) return `https://www.youtube.com/watch?v=${id}`
  const list = HOSTS.test(u.hostname) && first === 'playlist' ? u.searchParams.get('list') ?? '' : ''
  return LIST.test(list) ? `https://www.youtube.com/playlist?list=${list}` : null
}

const youtube: Site = {
  answers: ['www.youtube.com'],
  pictures: ['i.ytimg.com'],
  async preview(url, ask) {
    const p = page(url)
    if (!p) return null
    const a = await ask(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(p)}`), small = text(a, 'thumbnail_url')
    // the one it names has black bands above and below; the wide one is missing for old videos
    return { title: text(a, 'title'), pictures: [small.replace('/hqdefault.', '/hq720.'), small] }
  },
}
export default youtube
