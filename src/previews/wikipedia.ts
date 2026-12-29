import type { Site } from '../ports/preview.ts'
import { text } from './words.ts'

const wikipedia: Site = {
  answers: ['.wikipedia.org'],
  pictures: ['thumb.wikimedia.org', 'upload.wikimedia.org'],
  async preview(url, ask) {
    const language = /^(?!www\.)([a-z-]+)\.(m\.)?wikipedia\.org$/.exec(url.hostname)?.[1]
    const name = url.pathname.startsWith('/wiki/') ? decodeURIComponent(url.pathname.slice(6)) : ''
    // with | one could ask for many pages at once: no page has it in its name
    if (!language || !name || name.includes('|')) return null
    // `redirects` follows a page that has changed name, `origin=*` is how it is asked by somebody who is not signed in
    const a = await ask(`https://${language}.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', redirects: '1', prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '640', titles: name, origin: '*' })}`)
    const page = (a as { query?: { pages?: { missing?: boolean; invalid?: boolean; special?: boolean; thumbnail?: unknown }[] } } | null)?.query?.pages?.[0]
    if (!page || page.missing || page.invalid || page.special) return null
    return { title: text(page, 'title'), pictures: [text(page.thumbnail, 'source')] }
  },
}
export default wikipedia
