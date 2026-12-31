import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import './italian.ts'
import { drawing, file, link, note, photo } from '../../src/content/basic.ts'
import calendar from '../../src/content/calendar.ts'
import todo from '../../src/content/todo.ts'
import { gameCard } from '../../src/content/game-card.ts'
import { Registry } from '../../src/core/registry.ts'
import { words } from '../../src/core/words.ts'
import type { Obj } from '../../src/core/document.ts'
import type { Content, Env } from '../../src/ports/content.ts'

// docs/behaviour.md says how each action is called. No name is written here: they are read from there and from the app, so whoever changes one changes both.
const read = (p: string): string => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')
const doc = read('docs/behaviour.md'), app = read('src/app.ts'), page = read('index.html')
const word = (key: string): string => { const w = (words as unknown as Record<string, unknown>)[key]; assert.equal(typeof w, 'string', `words.${key}`); return w as string }

/** One place in the row: more than one name when it depends on how the thing is. */
type Place = readonly string[]
const sorted = (l: readonly Place[]): string[] => l.map((p) => [...p].sort().join(' / '))
/** "Apri (se si sa leggere) · Fissa (se lo è già: Sgancia)": what is in brackets is when, and after the colon the other name. */
const written = (cell: string): Place[] => cell.replaceAll('**', '').split('·').map((c) => { const [, name, also] = /^([^(:]+?)\s*(?:\([^:)]*(?::\s*([^)]+))?\))?$/.exec(c.trim()) ?? assert.fail(`not a name: ${c}`); return [...name!.split(' o '), ...(also ? [also] : [])] })
const section = (title: string): string => { const at = doc.indexOf(`\n## ${title}\n`); assert.ok(at >= 0, title); const end = doc.indexOf('\n## ', at + 4); return doc.slice(at, end < 0 ? undefined : end) }
const rows = (text: string): string[][] => [...text.matchAll(/^\| (.+) \|$/gm)].map((m) => m[1]!.split(' | '))
const row = (text: string, start: string): string => { const r = rows(text).find((c) => c[0]!.startsWith(start)); assert.ok(r, start); return r.at(-1)! }

/** The body of a function of the app, up to the first line that closes it. */
function body(name: string): string {
  const at = app.search(new RegExp(`^(function|const) ${name}\\b`, 'm')); assert.ok(at >= 0, name)
  const text = app.slice(at), line = text.slice(0, text.indexOf('\n'))
  return /[{[]$/.test(line) ? text.slice(0, text.search(/\n[}\]]/)) : line
}
const names = (label: string): Place => [...label.matchAll(/words\.(\w+)/g)].map((m) => word(m[1]!))
/** The labels in the order they are written, with those of the pin where it is asked for. */
const offered = (name: string): Place[] => [...body(name).matchAll(/label: (.+?), (?:full|icon|on)\b|\bpinAction\((?!id: )/g)].map((m) => (m[1] ? names(m[1]) : offered('pinAction')[0]!))

const env = { page: () => 'https://example.com', playing: () => false } as unknown as Env
const game = gameCard(new Registry('games'), () => {}, () => 1)
/** One of each, as it is when it has all its actions. */
const things: Record<string, [Content, Record<string, unknown>]> = {
  'Nota': [note, { text: 'a' }], 'Link': [link, { url: 'https://example.com', text: 'a' }], 'Foto': [photo, { ref: 'a' }], 'Disegno': [drawing, { strokes: [] }],
  'File': [file, { name: 'a.pdf' }], 'File grande': [file, { name: 'a.zip', big: 'x.y' }], 'Gioco': [game, { game: 'tictactoe', m0_0: 0 }], 'Calendario': [calendar as Content, { month: '2001-01' }], 'Da fare': [todo as Content, { line_a: 'a' }],
}
const table = section('Le cose sulla mappa'), kind = (r: string[]): string => /\*\*(.+?)\*\*/.exec(r[0]!)?.[1] ?? ''

test('names: every thing in the table has the actions of the app, in the same order', () => {
  // the pencil, for what does not put it among its own; what is not straight; the last
  const last = [...body('thingActions').matchAll(/list\.push\(\{ label: (.+?), icon/g)].map((m) => names(m[1]!)), list = rows(table).filter((r) => kind(r))
  assert.equal(last.length, 3, 'what is added to the actions of every thing')
  assert.deepEqual(list.map(kind).sort(), ['Spazio', ...Object.keys(things)].sort(), 'a new row wants a thing here')
  for (const r of list) {
    const t = things[kind(r)], own = t && (t[0].choices?.({ id: 'x', type: t[0].type, ...t[1] } as Obj, env) ?? []).map((c): Place => [c.label])
    assert.deepEqual(sorted(written(r.at(-1)!)), sorted(own ? [...own, ...(own.some((p) => p[0] === last[0]![0]) ? [] : [last[0]!]), last[2]!] : offered('spaceActions')), kind(r))
  }
  // what comes before the last, only on what is not straight
  assert.ok(table.includes(`**${last[1]![0]}**, prima di ${last[2]![0]}`), last[1]![0])
})

test('names: in the dump, on a circle, on a pane and with several things too', () => {
  const first = /list\.unshift\(\{ label: (.+?), icon/.exec(body('thingActions'))
  assert.ok(first && row(section('Le pagine'), 'Un tocco su una cosa').includes(`: ${names(first[1]!)[0]}, poi le sue`), 'the dump')
  assert.deepEqual(sorted(written(row(section('Fissati'), 'Tieni premuto'))), sorted(offered('circleActions').map((p) => p.slice(0, 1))), 'a circle, which is always pinned: of two names, the first')
  assert.deepEqual(sorted(written(row(section('Affianca'), 'Tieni premuto'))), sorted(offered('paneActions')), 'a pane')
  const many = /id="manyActions">(.+?)<\/div>/.exec(page)![1]!, bar = [...many.matchAll(/data-text="(\w+)"/g)].map((m) => word(m[1]!))
  const said = rows(section('Più cose insieme')).map((r) => /^\*\*(.+?)\*\*/.exec(r[0]!)?.[1]).filter((n) => n && n !== word('done'))
  assert.ok(bar.length > 2); assert.deepEqual(said, bar, 'several things')
})
