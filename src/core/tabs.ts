/** What one tab says to the others. A plain text is a document that was just saved. */
type Word = string | { readonly ask: string } | { readonly here: string; readonly tab: string } | { readonly saved: string; readonly tab: string; readonly busy: readonly string[] } | { readonly left: true }

export interface Tab {
  /** Another one saved this document. */
  onSaved(id: string): void
  /** Puts on the device whatever is only on screen or in memory, and tells what cannot be: a file on its way, for example. */
  settle(): Promise<readonly string[]>
  /** Somebody has signed out, or taken everything away from this device: what this tab knows is not true any more. */
  onLeft(): void
}
type Channel = Pick<BroadcastChannel, 'postMessage' | 'onmessage'>

/** How long to wait to hear who is there, and for those to have saved. One that is asleep does not answer: it saved everything when it was hidden. */
const HERE = 300, SAVED = 5_000

/** The same app open more than once in this browser. */
export function tabs(tab: Tab, channel: Channel = new BroadcastChannel('spaces'), wait = (ms: number) => new Promise<void>((ok) => { setTimeout(ok, ms) })) {
  const me = crypto.randomUUID(), tell = (w: Word): void => channel.postMessage(w)
  let hear: (w: Word) => void = () => {}
  channel.onmessage = ({ data }: { data: Word }) => {
    if (typeof data === 'string') return tab.onSaved(data)
    if (!data || typeof data !== 'object') return
    if ('left' in data) return tab.onLeft()
    if ('ask' in data) {
      const { ask } = data
      tell({ here: ask, tab: me })
      // one that cannot save does not answer, and is waited for in vain: better than being thought ready
      return void tab.settle().then((busy) => tell({ saved: ask, tab: me, busy }), () => {})
    }
    hear(data)
  }
  return {
    saved: (id: string): void => tell(id),
    left: (): void => tell({ left: true }),
    /** Has the others put everything on the device. Tells what they are still busy with; `null` when one of them has not managed. */
    async settle(): Promise<readonly string[] | null> {
      const ask = crypto.randomUUID(), there = new Set<string>(), busy: string[] = []
      let all = (): void => {}
      hear = (w) => {
        if (typeof w !== 'object') return
        if ('here' in w && w.here === ask) there.add(w.tab)
        if ('saved' in w && w.saved === ask) { there.delete(w.tab); busy.push(...w.busy); if (!there.size) all() }
      }
      tell({ ask })
      await wait(HERE)
      if (there.size) await Promise.race([new Promise<void>((ok) => { all = ok }), wait(SAVED)])
      hear = () => {}
      return there.size ? null : busy
    },
  }
}
