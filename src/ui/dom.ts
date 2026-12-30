import { icons } from './icons.ts'
import { language, words, type Text } from '../core/words.ts'

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T

export const button = (label: string, onTap: () => void, cls = '', pressed?: boolean): HTMLButtonElement => {
  const b = document.createElement('button')
  b.textContent = label; b.className = cls; b.onclick = onTap
  if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed))
  return b
}

const picture = (label: string, inner: string, pressed: boolean, onTap: () => void): HTMLButtonElement => {
  const b = button('', onTap, '', pressed)
  b.setAttribute('aria-label', label); b.title = label
  b.innerHTML = `<svg viewBox="-50 -50 100 100" aria-hidden="true">${inner}</svg>` // only our own shapes and colours, never text from people
  return b
}
const hex = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#cccccc')
/** A crayon of that colour, in a square of a hundred around its middle. */
export const crayon = (color: string): string => `<g transform="rotate(17)" fill="${hex(color)}"><path d="M-9-30Q0-48 9-30z"/><rect x="-15" y="-31" width="30" height="74" rx="6"/><path d="M-15-20h30v5h-30zM-15 30h30v5h-30zM-9-30Q0-48 9-30z" fill="#443f5c" opacity=".16"/><rect x="-9" y="-12" width="5" height="38" fill="#fff" opacity=".45"/></g>`
export const crayonButton = (label: string, color: string, pressed: boolean, onTap: () => void): HTMLButtonElement => picture(label, crayon(color), pressed, onTap)
export const sheetButton = (label: string, color: string, pressed: boolean, onTap: () => void): HTMLButtonElement =>
  picture(label, `<rect x="-31" y="-39" width="62" height="78" rx="7" fill="${hex(color)}" stroke="#443f5c" stroke-opacity=".25" stroke-width="2.5"/>`, pressed, onTap)

/** Puts the words into the page. `index.html` says which one goes where: data-text inside, data-label for screen readers, data-title, data-hint in an empty field, data-icon for a drawing. */
export function fillPage(): void {
  document.documentElement.lang = language.id
  for (const s of document.querySelectorAll<SVGElement>('[data-icon]')) s.innerHTML = icons[s.dataset['icon'] as keyof typeof icons]
  for (const e of document.querySelectorAll<HTMLElement>('[data-text],[data-label],[data-title],[data-hint]')) {
    const { text, label, title, hint } = e.dataset as { [k: string]: Text | undefined }
    if (text) e.textContent = words[text]
    if (label) e.setAttribute('aria-label', words[label])
    if (title) e.title = words[title]
    if (hint) e.setAttribute('placeholder', words[hint])
  }
}

let timer = 0
export const hush = (): void => $('toast').classList.remove('on')
/** A line of text that goes away by itself, with at most one thing to do. `stay` keeps it until it is used. */
export function say(text: string, action?: string, onAction?: () => void, { up = false, stay = false } = {}): void {
  const t = $('toast'), b = t.querySelector('button')!
  t.querySelector('span')!.textContent = text; t.classList.remove('no')
  b.hidden = !action; b.textContent = action ?? ''; b.onclick = () => { hush(); onAction?.() }
  t.classList.toggle('up', up); t.classList.add('on')
  clearTimeout(timer); if (!stay) timer = window.setTimeout(hush, action ? 6000 : 3600)
}

/** Something was asked for and does not happen: what is wrong on top, why under it, with the time to read both. */
function sorry(title: string, why: string, stay = false, action?: string, onAction?: () => void): void {
  say('', action, onAction, { stay: true })
  const t = $('toast'), b = document.createElement('b')
  b.textContent = title; t.querySelector('span')!.replaceChildren(b, ' ', why); t.classList.add('no')
  if (!stay) timer = window.setTimeout(hush, 3000 + why.length * 45)
}
/** It is not allowed, and it never will be like this: `action` is what would make it possible. */
export const cannot = (why: string, stay?: boolean, action?: string, onAction?: () => void): void => sorry(words.cantDoThat, why, stay, action, onAction)
/** It should have worked: trying again may be enough. */
export const failed = (why: string, stay?: boolean): void => sorry(words.didntWork, why, stay)

export const typing = (): boolean => /^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName ?? '')
