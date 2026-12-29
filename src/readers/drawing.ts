import type { Reader } from '../ports/viewer.ts'

/** An SVG is shown as a picture, where browsers run no script and load nothing from outside. */
export default {
  draws: true,
  skill: () => {
    const open = async (file: Blob): Promise<HTMLImageElement> => {
      const im = new Image()
      im.src = URL.createObjectURL(new Blob([file], { type: 'image/svg+xml' }))
      await im.decode()
      return im
    }
    return {
      async show(file, { page, name, zoom }) {
        const im = await open(file)
        im.alt = name; im.draggable = false
        im.style.cssText = 'display:block;width:calc(var(--k,1)*100%);height:calc(var(--k,1)*100%);object-fit:contain;padding:calc(var(--k,1)*12px)'
        page.style.cursor = 'grab'
        page.append(im); zoom(true)
      },
      async cover(file, side) {
        const im = await open(file), w = im.naturalWidth || side, h = im.naturalHeight || side, k = side / Math.max(w, h), c = document.createElement('canvas'), g = c.getContext('2d')!
        c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k))
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
        g.drawImage(im, 0, 0, c.width, c.height)
        return c
      },
    }
  },
} satisfies Reader as Reader
