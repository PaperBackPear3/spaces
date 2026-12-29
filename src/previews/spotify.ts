import type { Site } from '../ports/preview.ts'
import { text } from './words.ts'

const PAGE = /^\/(?:intl-[a-z-]+\/)?(track|album|artist|playlist|show|episode)\/([A-Za-z0-9]{22})\/?$/

const spotify: Site = {
  answers: ['open.spotify.com'],
  // which one changes from answer to answer
  pictures: ['.spotifycdn.com', '.scdn.co'],
  async preview(url, ask) {
    const [, kind, id] = (url.hostname === 'open.spotify.com' && PAGE.exec(url.pathname)) || []
    if (!kind || !id) return null
    const a = await ask(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/${kind}/${id}`)}`)
    return { title: text(a, 'title'), pictures: [text(a, 'thumbnail_url')] }
  },
}
export default spotify
