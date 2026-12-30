import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import './italian.ts'
import calendar from '../../src/content/calendar.ts'
import { mark } from '../../src/content/lines.ts'
import { Clock, merge, newDoc, read, write, type Doc, type Json, type Obj } from '../../src/core/document.ts'
import type { Env } from '../../src/ports/content.ts'

mock.timers.enable({ apis: ['Date'], now: new Date(2027, 0, 15, 12) })

const PALETTE = { ink: 'ink', muted: 'muted', paper: 'paper', line: 'line', players: ['first', 'second'], highlight: 'highlight', crayons: [], sheets: [] }
const envOf = (me: string, change: Env['change'] = () => assert.fail('nothing should change'), before: string[] = []): Env =>
  ({ me, mine: () => [me, ...before], change, theme: { palette: PALETTE, titleFont: 'sans-serif', textFont: 'sans-serif', card: { round: .06, inner: .025, shadow: 'shadow' } }, image: () => undefined, notify() {}, beside: () => [], opened: () => null, face: () => undefined, open: () => assert.fail('nothing should open') }) as unknown as Env
const calendarWith = (fields: Record<string, Json> = {}): Obj => ({ id: 'c', type: 'calendar', ...fields })

/** The centre of a day of January 2027, which starts on a Friday. */
const u = (d: number): number => .04 + ((d + 3) % 7 + .5) * .92 / 7
const v = (d: number): number => .225 + (Math.floor((d + 3) / 7) + .5) * .125

function tap(o: Obj, x: number, y: number, me = 'anna'): Record<string, Json> | null {
  let fields: Record<string, Json> | null = null
  const used = calendar.tap(o, x, y, envOf(me, (id, f) => { assert.equal(id, o.id); fields = f }))
  assert.equal(used, fields !== null)
  return fields
}

/** A fake canvas that records what was written and in which colour. */
function draw(o: Obj, w: number, me = 'anna') {
  const texts: string[] = [], fills: string[] = [], strokes: string[] = [], h = w * calendar.ratio()
  const finite = (...n: number[]) => assert.ok(n.every(Number.isFinite))
  const point = (x: number, y: number) => { finite(x, y); assert.ok(x >= 0 && x <= w + 1e-6 && y >= 0 && y <= h + 1e-6) }
  const c = {
    fillStyle: '', strokeStyle: '', font: '', dots: 0,
    beginPath() {}, moveTo: point, lineTo: point,
    arc(x: number, y: number, r: number) { finite(r); point(x - r, y - r); point(x + r, y + r); if (this.fillStyle === 'second') this.dots++ },
    // the card has a shadow that sticks out a little
    roundRect(x: number, y: number, a: number, b: number) { finite(x, y, a, b); if (a < w) { point(x, y); point(x + a, y + b) } },
    fill() { fills.push(this.fillStyle) }, stroke() { strokes.push(this.strokeStyle) },
    fillText(s: string, x: number, y: number) { point(x, y); texts.push(s) },
  }
  calendar.draw(c as unknown as CanvasRenderingContext2D, o, w, envOf(me))
  return { texts, fills, strokes, dots: c.dots }
}

test('a new calendar shows the current month without storing it', () => {
  assert.deepEqual(calendar.create(), {})
  const { texts, strokes } = draw(calendarWith(), 300)
  assert.equal(texts[0], 'Gennaio 2027')
  assert.deepEqual(texts.slice(1, 8), ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'])
  assert.deepEqual(texts.slice(8), Array.from({ length: 31 }, (_, i) => String(i + 1)))
  assert.equal(strokes.filter((s) => s === 'ink').length, 1, 'today is outlined')
  assert.equal(draw(calendarWith({ month: '2027-02' }), 300).strokes.includes('ink'), false)
})

test('one tap opens the day, and changes nothing', () => {
  for (let d = 1; d <= 31; d++) {
    const opened: unknown[] = [], o = calendarWith()
    assert.equal(calendar.tap(o, u(d), v(d), { ...envOf('anna'), open: (...a: unknown[]) => { opened.push(a) } } as Env), true)
    assert.deepEqual(opened, [['c', `2027-01-${String(d).padStart(2, '0')}`]])
  }
})

test('my mark is put, and asked again it is taken away', () => {
  const field = 'd_2027-01-05_anna'
  assert.deepEqual(mark(calendarWith(), '2027-01-05', ['anna']), { [field]: true })
  assert.deepEqual(mark(calendarWith({ [field]: true }), '2027-01-05', ['anna']), { [field]: false })
  assert.deepEqual(mark(calendarWith({ [field]: false }), '2027-01-05', ['anna']), { [field]: true })
})

test('outside the days the calendar is picked up', () => {
  assert.equal(tap(calendarWith(), .5, .08), null, 'title')
  assert.equal(tap(calendarWith(), .1, .3), null, 'before the first')
  assert.equal(tap(calendarWith(), .5, .95), null, 'after the last')
  assert.equal(tap(calendarWith(), .01, .5), null, 'margin')
})

test('the arrows change month, across years too', () => {
  assert.deepEqual(tap(calendarWith(), .1, .08), { month: '2026-12' })
  assert.deepEqual(tap(calendarWith(), .9, .08), { month: '2027-02' })
  assert.deepEqual(tap(calendarWith({ month: '2026-12' }), .9, .08), { month: '2027-01' })
})

test('months have the right days, and a malformed month means the current one', () => {
  const days = (month: Json) => draw(calendarWith({ month }), 300).texts.length - 8
  assert.equal(days('2027-02'), 28)
  assert.equal(days('2028-02'), 29)
  assert.equal(days('2027-04'), 30)
  for (const m of [null, 3, '', '2027-13', '2027-00', 'ieri', []]) assert.equal(draw(calendarWith({ month: m }), 300).texts[0], 'Gennaio 2027')
})

test('two people marking at once do not erase each other', () => {
  const a = newDoc('s')
  write(a, new Clock('anna'), 'c', { type: 'calendar' })
  const b: Doc = structuredClone(a)
  for (const [doc, me] of [[a, 'anna'], [b, 'bruno']] as const) write(doc, new Clock(me), 'c', mark(read(doc, 'c')!, '2027-01-05', [me]))
  merge(a, b)
  const o = read(a, 'c')!
  assert.equal(o['d_2027-01-05_anna'], true)
  assert.equal(o['d_2027-01-05_bruno'], true)
  assert.equal(calendar.describe(o), 'Calendario, Gennaio 2027: 2 persone il giorno 5')
})

test("everybody's marks, mine and the best days are visible", () => {
  const o = calendarWith({
    'd_2027-01-05_anna': true, 'd_2027-01-05_bruno': true, 'd_2027-01-06_bruno': true, 'd_2027-01-07_bruno': false,
    'd_2027-02-05_bruno': true, 'd_2027-01-99_bruno': true, 'd_2027-01-xx_bruno': true, 'd_2027-01-08_bruno': 'yes',
  })
  const { fills, dots } = draw(o, 300)
  assert.equal(dots, 3)
  assert.equal(fills.filter((f) => f === 'first').length, 1)
  assert.equal(fills.filter((f) => f === 'highlight').length, 1)
  // somebody whose name ends like mine is not me
  assert.equal(draw(calendarWith({ 'd_2027-01-05_marianna': true }), 300).fills.includes('first'), false)
})

test('it describes itself in words', () => {
  assert.equal(calendar.describe(calendarWith()), 'Calendario, Gennaio 2027: nessun giorno segnato')
  assert.equal(calendar.describe(calendarWith({ 'd_2027-01-05_a': true, 'd_2027-01-09_b': true })), 'Calendario, Gennaio 2027: una persona nei giorni 5, 9')
})

test('it draws at every size, with many people too, and is fast', () => {
  const fields: Record<string, Json> = {}
  for (let d = 1; d <= 31; d++) for (let p = 0; p < 30; p++) fields[`d_2027-01-${String(d).padStart(2, '0')}_p${p}`] = (d * p) % 3 > 0
  const o = calendarWith(fields)
  for (const w of [40, 130, 900]) draw(o, w, 'p1')
  assert.deepEqual(draw(o, 40).texts, [], 'no text when small')
  const noop = () => {}, start = performance.now()
  const c = { beginPath: noop, fill: noop, stroke: noop, moveTo: noop, lineTo: noop, arc: noop, roundRect: noop, fillText: noop } as unknown as CanvasRenderingContext2D
  const env = envOf('p1')
  for (let n = 0; n < 500; n++) calendar.draw(c, o, 300, env)
  const average = (performance.now() - start) / 500
  assert.ok(average < 1, `${average} ms`)
})

test('a mark left when I was known by another name is still mine: asked again it is taken away, and leaves no second one', () => {
  const o = calendarWith({ 'd_2027-01-20_old': true, 'd_2027-01-20_bea': true })
  assert.deepEqual(mark(o, '2027-01-20', ['p-anna', 'old']), { 'd_2027-01-20_old': false })
  assert.deepEqual(mark(o, '2027-01-21', ['p-anna', 'old']), { 'd_2027-01-21_p-anna': true })
})
