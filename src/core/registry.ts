/**
 * One registry for everything that can have several providers: storage, games, content, themes, languages.
 * A provider is loaded only when needed, so adding one does not slow down the first paint.
 */
export interface Provider<T> {
  readonly id: string
  /** Only for what people can choose. A function, because the language can change. */
  name?(): string
  /** Its drawing on the button that adds it: 24 by 24, only lines, like `src/ui/icons.ts`. Here because the provider may not be loaded yet. */
  readonly icon?: string
  load(): Promise<T>
}

export class Registry<T> {
  readonly kind: string
  #all = new Map<string, Provider<T>>()
  #loading = new Map<string, Promise<T>>()
  #ready = new Map<string, T>()

  constructor(kind: string) { this.kind = kind }

  add(...providers: Provider<T>[]): this {
    for (const p of providers) {
      if (this.#all.has(p.id)) throw new Error(`${this.kind}: "${p.id}" is already registered`)
      this.#all.set(p.id, p)
    }
    return this
  }

  list(): readonly Provider<T>[] { return [...this.#all.values()] }
  has(id: string): boolean { return this.#all.has(id) }
  /** Already loaded? For drawing code, which cannot wait. */
  ready(id: string): T | undefined { return this.#ready.get(id) }

  get(id: string): Promise<T> {
    let p = this.#loading.get(id)
    if (!p) {
      const provider = this.#all.get(id)
      if (!provider) return Promise.reject(new Error(`${this.kind}: "${id}" does not exist`))
      p = provider.load().then((x) => { this.#ready.set(id, x); return x })
      // when the network is down, the next attempt must be able to try again
      p.catch(() => this.#loading.delete(id))
      this.#loading.set(id, p)
    }
    return p
  }
}
