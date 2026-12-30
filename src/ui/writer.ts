/** What the sheet looks like: that of the note, so that one sees which one it is. */
export interface Dress { readonly paper: string; readonly ink: string; readonly font: string }
export interface Writer {
  /** On a touch screen, just above the keyboard. The field takes the focus right here: the keyboard opens only inside the touch. */
  open(d: Dress): void
  /** Over the note itself: who opens it says where. */
  inPlace(): void
  close(): void
  /** The words have changed: it is as tall as they need. */
  fit(): void
  /** Where it starts when it is as tall as it can get, and where it starts now. `null` when it is not there. */
  readonly highest: number | null
  readonly top: number | null
}

const GAP = 8, LINE = 26, LINES = 5, AROUND = 20, KEYBOARD = 100, WAIT = 700

/** The field one writes in on the map. `moved` is called when the sheet goes somewhere else. */
export function writer(box: HTMLElement, field: HTMLTextAreaElement, done: HTMLElement, moved: () => void): Writer {
  const sheet = (): boolean => box.classList.contains('sheet') && !box.hidden
  /** How tall the keyboard was the last time: it takes a moment to come and says so only when it is there, and the sheet is to be waiting for it. */
  let kept = { of: 0, tall: 0 }, coming = 0, low = 0, most = LINE, top = 0
  const place = (): void => {
    if (!sheet()) return
    const all = document.documentElement.clientHeight, v = window.visualViewport, start = v?.offsetTop ?? 0, tall = v?.height ?? all, there = all - tall > KEYBOARD
    if (there) { kept = { of: all, tall: all - tall }; clearTimeout(coming); coming = 0 }
    const free = coming && kept.of === all ? all - kept.tall : tall, was = low
    // told from the top: at the bottom some browsers count the keyboard, and some do not
    low = start + free - GAP - (free === all ? parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--b')) || 0 : 0)
    most = Math.max(LINE, Math.min(LINES * LINE, Math.floor((free * 0.36) / LINE) * LINE))
    box.style.transform = `translateY(${low}px) translateY(-100%)`
    if (!fit() && was !== low) moved()
  }
  /** Says whether it has changed. */
  const fit = (): boolean => {
    if (!sheet()) return false
    const at = field.scrollTop, was = top
    field.style.height = '0'; field.style.height = `${Math.min(field.scrollHeight, most + AROUND)}px`; field.scrollTop = at
    top = low - box.offsetHeight
    if (top === was) return false
    moved(); return true
  }
  window.visualViewport?.addEventListener('resize', place); window.visualViewport?.addEventListener('scroll', place)
  // touching the sheet around the words must not close the keyboard
  box.addEventListener('mousedown', (e) => { if (sheet() && e.target !== field) e.preventDefault() })
  done.addEventListener('click', () => field.blur())
  return {
    open({ paper, ink, font }) {
      field.removeAttribute('style'); box.classList.add('sheet'); box.hidden = false
      box.style.setProperty('--paper', paper); field.style.color = ink; field.style.fontFamily = font
      clearTimeout(coming); coming = window.setTimeout(() => { coming = 0; place() }, WAIT)
      place(); field.focus({ preventScroll: true })
    },
    inPlace() { field.removeAttribute('style'); box.classList.remove('sheet'); box.hidden = false },
    close() { clearTimeout(coming); coming = 0; box.hidden = true },
    fit() { fit() },
    get highest() { return sheet() ? low - most - AROUND - 16 : null },
    get top() { return sheet() ? top : null },
  }
}
