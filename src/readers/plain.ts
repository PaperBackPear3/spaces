/** pdf.js is only made as a module, and the room runs plain scripts: what it exports becomes one object, `globalThis[name]`. */
export function plain(code: string, name: string): string {
  const [all, list] = /export\s*\{([^{}]*)\};?\s*$/.exec(code) ?? []
  if (!all || list === undefined) throw new Error(`${name} is not made as it used to be`)
  const fields = list.split(',').map((e) => { const [mine, theirs = mine] = e.trim().split(/\s+as\s+/); return `${theirs}:${mine}` })
  return `(()=>{"use strict";${code.slice(0, -all.length).replaceAll('import.meta.url', '""')};globalThis.${name}={${fields.join()}}})()`
}
/** A function of ours for the room, under that name: the same rule as a skill, whole by itself. */
export const ours = (name: string, f: (...a: never[]) => unknown): Blob => new Blob([`globalThis.${name}=${f}`])
