// What the tests of files do again and again: put one in a space, open it, look at it.
import { expect } from './hands.mjs'

export const put = (page, name, body) => page.locator('#file').setInputFiles({ name, mimeType: '', buffer: Buffer.from(body) })
export const viewer = (page) => page.locator('#viewer'), room = (page) => page.frameLocator('#viewer iframe').frameLocator('iframe')
export const around = (page) => page.locator('#around button')
/** In a space, with room to look at. */
export async function add(hands, page, name, body) { await put(page, name, body); await expect.poll(async () => (await hands.thing(name))?.in).toBeDefined(); return hands.thing(name) }
export const covered = (hands, name) => expect.poll(async () => (await hands.thing(name)).o.cover, { timeout: 10_000 }).toBeTruthy()
export const twice = async (hands, what) => { await hands.tap(what); await hands.tap(what) }
export const shown = (page) => expect(viewer(page).locator('section')).toHaveAttribute('aria-busy', 'false', { timeout: 10_000 })
export const close = (page) => viewer(page).getByRole('button', { name: 'Chiudi' })
/** The colour in the middle of the picture on the card. */
export const colorAt = (page, x, y) => page.evaluate(([x, y]) => { const c = document.getElementById('map'), k = c.width / innerWidth; return [...c.getContext('2d').getImageData(x * k, y * k, 1, 1).data].slice(0, 3) }, [x, y])
export const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 40)
