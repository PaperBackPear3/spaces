import type { Reader, Room } from '../ports/viewer.ts'

/** Photos of an iPhone, where the browser cannot read them by itself. Added to a space they become ordinary photos (`photo` in `index.ts`), so this shows only those kept as files. */
export default {
  draws: true,
  libraries: async () => (await import('./libraries.ts')).take('heif', 'heif.wasm'),
  skill: () => {
    interface Image { get_width(): number; get_height(): number; display(to: { data: Uint8ClampedArray; width: number; height: number }, done: (d: unknown) => void): void }
    interface Heif { HeifDecoder: new () => { decode(b: Uint8Array): Image[] } }
    const open = async (file: Blob, room: Room): Promise<HTMLCanvasElement> => {
      const got = await room.work(['heif'], async ({ bytes, wasm }: { bytes: ArrayBuffer; wasm: ArrayBuffer }) => {
        const lib = await (globalThis as unknown as { libheif(o: object): Promise<Heif> }).libheif({ wasmBinary: new Uint8Array(wasm), print() {}, printErr() {} })
        const im = new lib.HeifDecoder().decode(new Uint8Array(bytes))[0]
        if (!im) throw new Error('no picture')
        const width = im.get_width(), height = im.get_height()
        // the size is only what the file says: what it takes to hold it is asked for here
        if (!(width > 0 && height > 0 && width * height <= 60e6)) throw new Error('too big')
        const data = new Uint8ClampedArray(width * height * 4)
        await new Promise<void>((ok, no) => im.display({ data, width, height }, (d) => (d ? ok() : no(new Error('damaged')))))
        return { data, width, height }
      }, { bytes: await file.arrayBuffer(), wasm: await room.library('heif.wasm').arrayBuffer() })
      const c = document.createElement('canvas')
      c.width = got.width; c.height = got.height; c.getContext('2d')!.putImageData(new ImageData(got.data as Uint8ClampedArray<ArrayBuffer>, got.width, got.height), 0, 0)
      return c
    }
    const small = (c: HTMLCanvasElement, side: number): HTMLCanvasElement => {
      const k = Math.min(1, side / Math.max(c.width, c.height)), to = document.createElement('canvas'), g = to.getContext('2d')!
      to.width = Math.max(1, Math.round(c.width * k)); to.height = Math.max(1, Math.round(c.height * k)); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, to.width, to.height)
      c.width = c.height = 0
      return to
    }
    return {
      async show(file, room) {
        const c = small(await open(file, room), 4000)
        c.setAttribute('role', 'img'); c.ariaLabel = room.name
        c.style.cssText = 'display:block;width:calc(var(--k,1)*100%);height:calc(var(--k,1)*100%);object-fit:contain;padding:calc(var(--k,1)*12px)'
        room.page.style.cursor = 'grab'; room.page.append(c); room.zoom(true)
      },
      cover: async (file, side, room) => small(await open(file, room), side),
    }
  },
} satisfies Reader as Reader
