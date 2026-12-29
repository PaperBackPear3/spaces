import { kindOf } from '../core/kinds.ts'
import type { Registry } from '../core/registry.ts'
import type { Reader } from '../ports/viewer.ts'
import type { Answer } from './inside.ts'
import { enter } from './room.ts'

/** Shows the file in `into`. Fails when it cannot be shown. `onEscape`: the keyboard is in there, so the app would not hear it. */
export async function show(into: HTMLElement, file: Blob, name: string, readers: Registry<Reader>, onEscape: () => void): Promise<void> {
  const kind = kindOf(name)
  if (!kind) throw new Error(`nobody reads ${name}`)
  const reader = await readers.get(kind)
  let box: HTMLIFrameElement | undefined
  await new Promise<void>((ok, no) => {
    setTimeout(() => no(new Error('too long')), 60_000)
    enter(into, reader, { file, name, kind }, (a) => { if (a === 'escape') onEscape(); else if (a === 'shown') ok(); else no(new Error('damaged')) }).then((b) => { box = b }, no)
  }).catch((e) => { box?.remove(); throw e })
  // the arrows scroll at once
  box?.contentWindow?.[0]?.focus()
}

const SIDE = 640, PATIENCE = 30_000
let line: Promise<unknown> = Promise.resolve()
/**
 * The picture that stands for the file on the map, or `null` when there is nothing to draw or it cannot be read. It never fails.
 * One at a time: many files can be added together, and what is on screen comes first.
 */
export function cover(file: Blob, name: string, readers: Registry<Reader>): Promise<Blob | null> {
  const mine = line.then(() => draw(file, name, readers)).catch(() => null)
  line = mine
  return mine
}

/** A photo that this browser cannot read, as one it can. Fails when it is not a photo either way. */
export async function photo(file: Blob, name: string, readers: Registry<Reader>, side: number): Promise<Blob> {
  const b = kindOf(name) === 'photo' ? await draw(file, name, readers, side) : null
  if (!b) throw new Error('not a photo')
  return b
}

async function draw(file: Blob, name: string, readers: Registry<Reader>, side = SIDE): Promise<Blob | null> {
  const kind = kindOf(name), reader = kind && (await readers.get(kind))
  if (!reader?.draws) return null
  // where nobody sees it, but not hidden: a browser does not prepare what is hidden
  const corner = document.createElement('div')
  corner.className = 'cover-room'; corner.inert = true; corner.ariaHidden = 'true'
  corner.style.cssText = 'position:fixed;right:0;bottom:0;width:2px;height:2px;overflow:hidden;opacity:.01;pointer-events:none;z-index:-1'
  document.body.append(corner)
  try {
    const answer = await new Promise<Answer | null>((ok, no) => { setTimeout(ok, PATIENCE, null); enter(corner, reader, { file, name, kind: kind!, side }, ok).catch(no) })
    if (!(answer instanceof ImageBitmap) || answer.width > side || answer.height > side) return null
    const c = document.createElement('canvas')
    c.width = answer.width; c.height = answer.height
    c.getContext('2d')!.drawImage(answer, 0, 0); answer.close()
    return await new Promise((ok) => c.toBlob(ok, 'image/png'))
  } finally { corner.remove() }
}
