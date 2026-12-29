import type { Camera } from './camera.ts'

export interface Hole { readonly x: number; readonly y: number; readonly r: number }
const FADE = 200

/** Somewhere else opens out of a circle, like a round window, over the place one was in, which stays still underneath. */
export class Opening {
  readonly #was = document.createElement('canvas')
  #from: Hole | null = null
  #calm = false
  #far = 1
  #t = 0
  get on(): boolean { return !!this.#from }
  /** `canvas` is what is on the screen now. `far`: how many times nearer one gets. With `calm` nothing opens: what was there fades away. */
  start(canvas: HTMLCanvasElement, from: Hole, far: number, calm: boolean): void {
    if (this.#was.width !== canvas.width || this.#was.height !== canvas.height) { this.#was.width = canvas.width; this.#was.height = canvas.height }
    this.#was.getContext('2d')!.drawImage(canvas, 0, 0); this.#from = from; this.#far = far; this.#calm = calm; this.#t = performance.now()
  }
  stop(): void { this.#from = null }

  /** Before drawing where one is going: from here on it shows only through the window. */
  before(c: CanvasRenderingContext2D, cam: Camera): void {
    if (!this.#from || this.#calm) return
    const h = this.#hole(cam)
    c.globalAlpha = 1; c.drawImage(this.#was, 0, 0, cam.W, cam.H)
    c.fillStyle = `rgb(255 255 255 / ${0.45 * cam.progress})`; c.fillRect(0, 0, cam.W, cam.H)
    c.fillStyle = '#fff'; c.beginPath(); c.arc(h.x, h.y, h.r + 4, 0, 7); c.fill()
    c.save(); c.beginPath(); c.arc(h.x, h.y, h.r, 0, 7); c.clip()
  }
  after(c: CanvasRenderingContext2D, cam: Camera): void {
    if (!this.#from) return
    if (!this.#calm) { c.restore(); if (cam.still) this.stop(); return }
    const q = (performance.now() - this.#t) / FADE
    if (q >= 1) return this.stop()
    c.globalAlpha = 1 - q; c.drawImage(this.#was, 0, 0, cam.W, cam.H); c.globalAlpha = 1
  }
  /** From its circle to past the corners of the screen, as fast as the view gets nearer: what is in the middle of it stays there. */
  #hole(cam: Camera): Hole {
    const { x, y, r } = this.#from!, e = cam.progress, R = Math.hypot(cam.W, cam.H) / 2 + 6, m = Math.abs(this.#far - 1) < 0.05 ? e : (this.#far ** e - 1) / (this.#far - 1)
    return { x: x + (cam.W / 2 - x) * m, y: y + (cam.H / 2 - y) * m, r: r * (R / r) ** e }
  }
}
