import type { Site } from '../ports/preview.ts'
import { text } from './words.ts'

const PAGE = /^\/(?:video\/|channels\/[\w-]+\/|groups\/[\w-]+\/videos\/)?(\d{1,12})\/?$/

const vimeo: Site = {
  answers: ['vimeo.com'],
  pictures: ['i.vimeocdn.com'],
  async preview(url, ask) {
    // a video that is not listed has a code after its number, or in `h`: it stays between those who have the link
    const id = /^(www\.|player\.)?vimeo\.com$/.test(url.hostname) && !url.searchParams.has('h') ? PAGE.exec(url.pathname)?.[1] : null
    if (!id) return null
    const a = await ask(`https://vimeo.com/api/oembed.json?width=640&url=${encodeURIComponent(`https://vimeo.com/${id}`)}`)
    return { title: text(a, 'title'), pictures: [text(a, 'thumbnail_url')] }
  },
}
export default vimeo
