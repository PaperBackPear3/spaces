import './viewer.css'
import { words } from '../core/words.ts'
import { Away } from '../ports/viewer.ts'
import { $, button, hush } from './dom.ts'
import { icons } from './icons.ts'

export interface Opened {
  readonly name: string
  /** `null` when it is neither here nor within reach. */
  readonly file: Promise<Blob | null>
  /** Fills the box, or fails. */
  show(into: HTMLElement, file: Blob, onEscape: () => void): Promise<void>
  save(): void
}

const round = (label: string, icon: keyof typeof icons, act: () => void): HTMLButtonElement => {
  const b = button('', act, 'ico')
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[icon]}</svg>`; b.ariaLabel = b.title = label
  return b
}

/** A page with one file on it. It is there at once, the file comes when it is ready; one tap, or Esc, and it is gone with everything it had open. */
export async function view(o: Opened): Promise<void> {
  const page = document.createElement('div'), top = document.createElement('header'), title = document.createElement('h2'), stage = document.createElement('section'), before = document.activeElement
  const save = round(words.saveFile, 'save', o.save), close = round(words.closeFile, 'close', leave)
  function leave(): void {
    page.remove(); removeEventListener('keydown', keys, true)
    for (const t of OUTSIDE) removeEventListener(t, stop, true)
    if (before instanceof HTMLElement) before.focus({ preventScroll: true })
  }
  // the map is still there behind: what is typed, pasted or dropped here is not for it
  const keys = (e: KeyboardEvent): void => { e.stopPropagation(); if (e.key === 'Escape') leave() }
  const stop = (e: Event): void => { e.stopPropagation(); e.preventDefault() }
  page.id = 'viewer'; page.setAttribute('role', 'dialog'); page.ariaModal = 'true'; page.ariaLabel = title.textContent = o.name
  stage.ariaBusy = 'true'
  top.append(title, save, close); page.append(top, stage)
  addEventListener('keydown', keys, true)
  for (const t of OUTSIDE) addEventListener(t, stop, true)
  hush(); document.body.insertBefore(page, $('toast')); close.focus({ preventScroll: true })

  const file = await o.file.catch(() => null)
  if (!page.isConnected) return
  try {
    if (file) await o.show(stage, file, leave)
  } catch (e) { sorry(e instanceof Away ? words.openNeedsNetwork : words.fileNotShown) }
  if (!file) sorry(words.cannotOpenFile)
  stage.ariaBusy = 'false'

  function sorry(text: string): void {
    const box = document.createElement('div'), p = document.createElement('p')
    box.className = 'sorry'; p.setAttribute('role', 'status'); p.textContent = text; box.append(p)
    save.remove(); if (file) box.append(button(words.saveFile, o.save, 'hot'))
    stage.replaceChildren(box)
  }
}
const OUTSIDE = ['paste', 'dragover', 'drop'] as const
