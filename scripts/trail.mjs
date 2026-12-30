// How long what is done in one window takes to be seen in the other, from what `src/ui/trail.ts` has written. `node scripts/trail.mjs [file]`
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/** What a person would call it, from which fields have changed. */
const kind = (type, fields) => fields.includes('type') ? `new ${type}` : fields.includes('text') ? `${type}, writing` : fields.includes('_deleted') ? `${type}, deleting` : fields.some((f) => f === 'x' || f === 'y') ? `${type}, moving` : `${type}, changing`

/**
 * One line for each thing done: letters one after the other are one. In milliseconds, `first` from the first of them to when something is seen, `last` from the last to when all of it is.
 * A later word covers the one before, so what counts is the first drawing that is not older.
 */
export function trips(marks, pause = 1_000) {
  // adding and writing are two things, and so are writing and what closing the note changes
  const all = [...marks].sort((a, b) => a.at - b.at), open = new Map(), done = []
  for (const m of all) if (m.what === 'made') for (const t of m.things) {
    const what = kind(t.type, Object.keys(t.fields)), key = `${m.me} ${m.doc} ${t.id} ${what}`, was = open.get(key)
    const same = was && m.at - was.to < pause
    if (same) { was.to = m.at; was.changes++; was.stamps.push([m.at, t.fields]) } else { const n = { by: m.me, doc: m.doc, id: t.id, kind: what, from: m.at, to: m.at, changes: 1, ...(m.untold && { untold: true }), stamps: [[m.at, t.fields]] }; open.set(key, n); done.push(n) }
  }
  const drawn = all.filter((m) => m.what === 'drawn')
  /** When everything in these fields, or something newer, is on another screen. */
  const seen = (a, [at, fields]) => {
    const left = new Map(Object.entries(fields))
    for (const m of drawn) if (m.at >= at && m.me !== a.by && m.doc === a.doc) for (const t of m.things) if (t.id === a.id) { for (const [k, v] of Object.entries(t.fields)) if (left.has(k) && v >= left.get(k)) left.delete(k); if (!left.size) return m }
  }
  /** The first from there on. In one device by order and not by time: one save can end and the next begin in the same instant. */
  const next = (what, from, a, mine) => all.find((m, i) => i >= from && m.what === what && m.doc === a.doc && (m.me === a.by) === mine), order = new Map(all.map((m, i) => [m, i]))
  return done.map(({ stamps, ...a }) => {
    const one = seen(a, stamps[0]), end = seen(a, stamps.at(-1))
    const w = next('write', all.findIndex((m) => m.at >= a.to), a, true), t = w && next('sent', order.get(w), a, true), write = w?.at, sent = t?.at
    const heard = t && all.find((m) => m.what === 'heard' && m.at >= sent && m.doc === a.doc && m.me !== a.by)?.at
    // sent before the last letter: the parts would be of another trip
    const whole = end && heard && heard <= end.at
    return { ...a, first: one && one.at - a.from, last: end && end.at - a.to, ...(end?.hidden && { hidden: true }), ...(whole && { wait: write - a.to, write: sent - write, word: heard - sent, read: end.at - heard }) }
  })
}
/** For each window, when it was not hearing the other at once and why: `alone`, `out` of the space, or covered by something. */
export function quiet(marks) {
  const now = new Map(), all = [], end = Math.max(...marks.map((m) => m.at))
  for (const m of [...marks].sort((a, b) => a.at - b.at)) if (['live', 'alone', 'out'].includes(m.what)) {
    const was = now.get(m.me); if (was) { was.for = m.at - was.at; now.delete(m.me) }
    if (m.what !== 'live' || m.hidden) { const q = { by: m.me, at: m.at, why: m.hidden ? 'covered' : m.what, for: end - m.at }; now.set(m.me, q); all.push(q) }
  }
  return all
}
const s = (ms) => ms === undefined ? '-' : (ms / 1000).toFixed(1), median = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]

export function told(list, still = []) {
  const who = [...new Set([...list, ...still].map((t) => t.by))], name = (id) => String.fromCharCode(65 + who.indexOf(id)), row = (c) => c.map((x, i) => String(x).padEnd([9, 4, 10, 30, 8, 7, 7, 7, 7, 7, 7][i])).join('').trimEnd()
  const kinds = Map.groupBy(list.filter((t) => t.last !== undefined && !t.hidden && !t.untold), (t) => t.kind)
  return [
    row(['when', 'by', 'object', 'what', 'changes', 'first', 'last', 'wait', 'write', 'word', 'read']),
    ...list.map((t) => row([new Date(t.from).toTimeString().slice(0, 8), name(t.by), t.id.slice(0, 8), t.kind + (t.hidden ? ' (hidden)' : t.untold ? ' (not live)' : ''), t.changes, s(t.first), s(t.last), s(t.wait), s(t.write), s(t.word), s(t.read)])),
    '', ...[...kinds].map(([k, l]) => `${k}: ${l.length}, in the middle ${s(median(l.map((t) => t.last)))} s, at most ${s(Math.max(...l.map((t) => t.last)))} s`), `never seen on the other side: ${list.filter((t) => t.last === undefined).length} of ${list.length}`,
    ...(still.length ? ['', 'not hearing the other at once:', ...still.map((q) => `${new Date(q.at).toTimeString().slice(0, 8)} ${name(q.by)}  ${q.why} for ${s(q.for)} s`)] : []),
  ].join('\n')
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const marks = readFileSync(process.argv[2] ?? '.deliveries/trail.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  console.log(told(trips(marks), quiet(marks)))
}
