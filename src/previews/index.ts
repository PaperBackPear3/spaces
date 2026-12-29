import type { Registry } from '../core/registry.ts'
import type { Site } from '../ports/preview.ts'
import { door, type Fetch } from './ask.ts'
import { decode, tidy } from './words.ts'

export interface Preview { readonly title: string; readonly picture?: Blob }

/** The name the site is registered with: `it.m.wikipedia.org` is under `wikipedia.org`. */
function registered(host: string, sites: Registry<Site>): string | null {
  for (let h = host; h; h = h.includes('.') ? h.slice(h.indexOf('.') + 1) : '') if (sites.has(h)) return h
  return null
}

/**
 * Title and picture of the page at that address, asked to its own site and to nobody else.
 * It never fails: `null` when the site is not among those registered, and then nobody is asked anything, or when there is nothing to show.
 * To call once, when somebody pastes. Never for those who only look.
 */
export async function preview(address: string, sites: Registry<Site>, get?: Fetch, patience?: number): Promise<Preview | null> {
  try {
    const url = new URL(address), id = /^https?:$/.test(url.protocol) ? registered(url.hostname, sites) : null
    if (!id) return null
    const site = await sites.get(id), { ask, picture } = door(site, get, patience)
    const found = await site.preview(url, ask), title = found && tidy(decode(found.title))
    if (!title) return null
    for (const p of new Set(found.pictures)) if (p) try { return { title, picture: await picture(p) } } catch { /* the next one, or none: the title is worth showing by itself */ }
    return { title }
  } catch { return null }
}
