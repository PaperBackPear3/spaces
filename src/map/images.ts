/** Widths a picture is prepared in, in real pixels; the last is the picture as it is. Few steps, or every pinch would prepare it again. */
const WIDTHS = [256, 640, Infinity]
/** Prepared together: more than this and the first one to be seen waits for the others. */
const TOGETHER = 3

interface Picture { readonly doc: string; readonly ref: string; bitmap?: ImageBitmap; width: number; wanted: number; asked: number; busy: boolean; failed: boolean; /** Whether it may be asked for elsewhere, or only looked for on this device. */ far: boolean }

/**
 * Pictures ready to be drawn, only the ones on screen and only as big as they are seen: a full one takes eight megabytes.
 * Whoever draws asks at every frame; what is not asked for any more is not prepared, and is the first to go when memory is over `budget`.
 */
export class Images {
  #all = new Map<string, Picture>()
  #frame = 0
  #busy = 0
  /** How many have come so far. */
  arrived = 0
  readonly fetchBlob: (doc: string, ref: string, far: boolean) => Promise<Blob | null>
  readonly onReady: () => void
  readonly budget: number
  constructor(fetchBlob: (doc: string, ref: string, far: boolean) => Promise<Blob | null>, onReady: () => void, budget = 64e6) { this.fetchBlob = fetchBlob; this.onReady = onReady; this.budget = budget }

  /** To call before drawing: what is asked for from here on is what is on screen. */
  frame(): void { this.#frame++ }

  /** The picture, if there is one, even smaller than `px`: the right one replaces it when it is ready. With 0, only what is there already. Without `far` nothing is asked of anybody, and not having found it here does not count when it may be asked for. */
  get(doc: string, ref: string, px = Infinity, far = true): ImageBitmap | undefined {
    // the same reference in two documents may be two pictures: what a card of somebody else says must not change those of another space
    const key = `${doc}/${ref}`
    let p = this.#all.get(key)
    if (!p) this.#all.set(key, (p = { doc, ref, width: 0, wanted: 0, asked: 0, busy: false, failed: false, far }))
    if (far && !p.far) { p.far = true; p.failed = false }
    p.asked = this.#frame
    // a little stretching cannot be seen
    p.wanted = px > 0 ? WIDTHS.find((w) => px <= w * 1.2)! : 0
    if (p.wanted > p.width) this.#next()
    return p.bitmap
  }
  /** It has been looked for, and it is not here. */
  missing(doc: string, ref: string): boolean { return !!this.#all.get(`${doc}/${ref}`)?.failed }
  /** What could not be found may have arrived meanwhile. */
  retry(): void { for (const p of this.#all.values()) p.failed = false }
  /** Memory taken, in bytes. */
  get size(): number { let n = 0; for (const { bitmap: b } of this.#all.values()) if (b) n += b.width * b.height * 4; return n }

  #next(): void {
    for (const p of this.#all.values()) {
      if (this.#busy >= TOGETHER) return
      if (!p.busy && !p.failed && p.wanted > p.width && p.asked >= this.#frame - 1) void this.#prepare(p)
    }
  }

  async #prepare(p: Picture): Promise<void> {
    const width = p.wanted, { far } = p
    p.busy = true; this.#busy++
    try {
      const blob = await this.fetchBlob(p.doc, p.ref, far)
      if (!blob) throw new Error('not here')
      const bitmap = await (width === Infinity ? createImageBitmap(blob) : createImageBitmap(blob, { resizeWidth: width, resizeQuality: 'medium' }).catch(() => createImageBitmap(blob)))
      p.bitmap?.close()
      p.bitmap = bitmap; p.width = width; this.arrived++
      this.#tidy()
    } catch { p.failed = far === p.far }
    p.busy = false; this.#busy--
    // even after a failure: the others are waiting
    this.onReady(); this.#next()
  }

  #tidy(): void {
    let size = this.size
    if (size <= this.budget) return
    for (const [key, p] of [...this.#all].sort(([, a], [, b]) => a.asked - b.asked)) {
      if (size <= this.budget || p.asked >= this.#frame - 1) return
      if (!p.bitmap || p.busy) continue
      size -= p.bitmap.width * p.bitmap.height * 4
      p.bitmap.close(); this.#all.delete(key)
    }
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
