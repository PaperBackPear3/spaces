import { language, words } from '../core/words.ts'
import type { Reader } from '../ports/viewer.ts'
import { inside, type Answer, type Task } from './inside.ts'

const LOOK = `:root{color-scheme:light}*{box-sizing:border-box}html,body{height:100%;margin:0;overflow:hidden;background:#fffefc;color:#443f5c;font:17px/1.5 system-ui,sans-serif;-webkit-text-size-adjust:100%}
main{height:100%;overflow:auto;overscroll-behavior:none;outline:0;touch-action:pan-x pan-y}`

/** What the room may do. No address is ever allowed, only what is already inside; the only script that starts by itself is ours, so nothing written in a file can. */
const policy = (script: string): string => `default-src 'none'; script-src '${script}' 'unsafe-eval'; worker-src blob:; style-src 'unsafe-inline'; img-src blob: data:; media-src blob:; font-src blob: data:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'`

const quoted = (s: string): string => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
let built: Promise<string> | undefined
/**
 * Two frames, one inside the other. A page can always leave for another address, and take with it what it has read:
 * only the policy of the page around it can forbid that, so the outer frame is there to forbid it.
 */
const walls = (): Promise<string> => (built ??= (async () => {
  const code = `(${inside})()`, sum = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)))
  const inner = `<!DOCTYPE html><meta charset="utf-8"><style>${LOOK}</style><body><main tabindex="0"></main><script>${code}</script>`
  return `<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${quoted(policy(`sha256-${btoa(String.fromCharCode(...sum))}`))}"><style>html,body,iframe{display:block;width:100%;height:100%;margin:0;border:0;background:#fffefc}</style><iframe sandbox="allow-scripts" srcdoc="${quoted(inner)}"></iframe>`
})())

/**
 * Opens a closed room in `into` and gives it the file. Who is inside has an origin of its own: it sees neither the app nor what is saved.
 * Taking the frame away from the page ends everything that was going on inside.
 */
export async function enter(into: HTMLElement, reader: Reader, task: Pick<Task, 'file' | 'name' | 'kind' | 'side'>, on: (a: Answer) => void): Promise<HTMLIFrameElement> {
  const [html, libraries] = await Promise.all([walls(), reader.libraries?.() ?? {}]), box = document.createElement('iframe'), { port1, port2 } = new MessageChannel()
  box.setAttribute('sandbox', 'allow-scripts'); box.title = task.name; box.srcdoc = html
  port1.onmessage = (e: MessageEvent<unknown>) => { const a = e.data; if (a === 'shown' || a === 'failed' || a === 'escape' || a instanceof ImageBitmap) on(a) }
  await new Promise((ok) => { box.onload = ok; into.append(box) })
  box.contentWindow![0]!.postMessage({ ...task, words: { play: words.play, pause: words.pause }, language: language.id, libraries, skill: String(reader.skill) } satisfies Task, '*', [port2])
  return box
}
