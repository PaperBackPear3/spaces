/** Pictures ready to be drawn. The oldest unused ones are let go: on a phone memory runs out before anything else. */
export class Images {
  #ready = new Map<string, ImageBitmap | null>()
  readonly fetchBlob: (doc: string, ref: string) => Promise<Blob | null>
  readonly onReady: () => void
  readonly max: number
  constructor(fetchBlob: (doc: string, ref: string) => Promise<Blob | null>, onReady: () => void, max = 48) { this.fetchBlob = fetchBlob; this.onReady = onReady; this.max = max }

  get(doc: string, ref: string): ImageBitmap | undefined {
    const b = this.#ready.get(ref)
    if (b) { this.#ready.delete(ref); this.#ready.set(ref, b); return b }
    if (b === undefined) { this.#ready.set(ref, null); void this.#load(doc, ref) }
    return undefined
  }
  /** What could not be found may have arrived meanwhile. */
  retry(): void { for (const [k, b] of this.#ready) if (!b) this.#ready.delete(k) }

  async #load(doc: string, ref: string): Promise<void> {
    const blob = await this.fetchBlob(doc, ref).catch(() => null)
    if (!blob) return
    try { this.#ready.set(ref, await createImageBitmap(blob)) } catch { return }
    for (const [k, b] of this.#ready) { if (this.#ready.size <= this.max) break; if (b && k !== ref) { b.close(); this.#ready.delete(k) } }
    this.onReady()
  }
}

/** Photos from a phone weigh several megabytes: here they become light enough to travel. */
export async function shrink(file: Blob, side = 1600): Promise<{ blob: Blob; aspect: number }> {
  const im = await createImageBitmap(file), k = Math.min(1, side / Math.max(im.width, im.height)), aspect = im.height / im.width
  if (k === 1 && file.size < 300_000) { im.close(); return { blob: file, aspect } }
  const c = document.createElement('canvas')
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k)
  const g = c.getContext('2d')!
  const encode = (type: string) => new Promise<Blob | null>((ok) => c.toBlob(ok, type, 0.82))
  g.drawImage(im, 0, 0, c.width, c.height)
  let blob = await encode('image/webp')
  // Safari does not write webp and would silently give back a huge png
  if (blob?.type !== 'image/webp') { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); blob = await encode('image/jpeg') }
  im.close()
  return { blob: blob ?? file, aspect }
}
