import type { Large } from '../ports/storage.ts'
import { words } from '../core/words.ts'
import { $, hush, say } from './dom.ts'

const short = (name: string): string => (name.length > 26 ? `${name.slice(0, 14)}…${name.slice(-9)}` : name)

/** Sends a big file and tells how far it is, unless something else is being told: one can go on with the map. `null` when it was stopped. */
export async function send(large: Large, doc: string, file: Blob, name: string): Promise<string | null> {
  const toast = $('toast'), ours = () => toast.classList.contains('on') && toast.querySelector('span')!.textContent === told
  let told = '', stopped = false
  const tell = (part: number): void => {
    if (stopped || (toast.classList.contains('on') && !ours())) return
    told = words.bigSending(short(name), Math.floor(part * 100)); say(told, words.bigStops, () => { stopped = true }, { stay: true })
  }
  say('', undefined, undefined, { stay: true }); hush(); tell(0)
  try { return await large.send(doc, file, name, tell, () => stopped) } finally { if (ours()) hush() }
}
