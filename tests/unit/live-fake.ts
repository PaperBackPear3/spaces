import type { Board } from '../../src/ports/live.ts'

/** Labels with the limits of Drive, which merges them one by one: written from its documentation. */
export class FakeBoard implements Board {
  readonly room = 28
  readonly labels: Record<string, string> = { doc: 'space', kind: 'doc' }
  reads = 0
  readonly writes: Record<string, string | null>[] = []
  down = false
  async read(): Promise<Record<string, string>> { this.reads++; if (this.down) throw new Error('down'); return { ...this.labels } }
  async write(c: Record<string, string | null>): Promise<void> {
    if (this.down) throw new Error('down')
    const after = Object.entries({ ...this.labels, ...c }).filter((e): e is [string, string] => e[1] !== null)
    for (const [k, v] of after) if (new TextEncoder().encode(k + v).length > 124) throw new Error(`too long: ${k}`)
    // all or nothing
    if (after.length > 30) throw new Error('too many labels')
    this.writes.push(c)
    for (const k in this.labels) delete this.labels[k]
    Object.assign(this.labels, Object.fromEntries(after))
  }
  get signs(): string[] { return Object.keys(this.labels).filter((k) => /^h[0-9a-f]{8}$/.test(k)) }
}

/** Time that passes only when asked. */
export class FakeTime {
  t = Date.parse('2027-01-01T10:00:00Z')
  #n = 0
  #due = new Map<number, { at: number; f: () => void }>()
  readonly now = (): number => this.t
  readonly after = (ms: number, f: () => void): (() => void) => { const n = this.#n++; this.#due.set(n, { at: this.t + ms, f }); return () => { this.#due.delete(n) } }
  get waiting(): number { return this.#due.size }
  async pass(ms: number): Promise<void> {
    const end = this.t + ms
    await settle()
    for (;;) {
      const first = [...this.#due].filter(([, d]) => d.at <= end).sort(([a, x], [b, y]) => x.at - y.at || a - b)[0]
      if (!first) break
      this.#due.delete(first[0]); this.t = Math.max(this.t, first[1].at); first[1].f()
      await settle()
    }
    this.t = end
  }
}
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)) }
