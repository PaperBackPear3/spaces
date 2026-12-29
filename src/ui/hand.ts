import type { Theme } from '../ports/theme.ts'

/** A small hand that points up and to the left: the tip of the finger is at 0, 0. */
const HAND = (() => {
  const h = new Path2D(), part = (x: number, y: number, w: number, l: number, r: number) => h.roundRect(x, y, w, l, r)
  part(-2.4, -1, 4.8, 17, 2.4); part(1.8, 7, 4.6, 9, 2.3); part(5.8, 8, 4.4, 9, 2.2); part(9.6, 9.4, 4, 8, 2); part(-2.4, 10.5, 16, 12, 5.5)
  // the thumb, open to the side
  const t = new Path2D(); t.roundRect(-2.3, -9, 4.6, 11, 2.3)
  h.addPath(t, new DOMMatrix().translate(0.4, 18).rotate(-52))
  return h
})()
const LONGEST = 18

/** Somebody's hand, in their colour and with their name: always the same size, because it is over the map and not on it. */
export function drawHand(c: CanvasRenderingContext2D, theme: Theme, x: number, y: number, name: string, color: string, alpha: number): void {
  const p = theme.palette, letters = [...name], short = letters.length > LONGEST ? `${letters.slice(0, LONGEST - 1).join('')}…` : name
  c.save(); c.globalAlpha = alpha; c.translate(x, y)
  c.save(); c.rotate(-0.38); c.lineJoin = 'round'
  c.strokeStyle = '#fff'; c.lineWidth = 7; c.stroke(HAND)
  c.strokeStyle = p.ink; c.lineWidth = 3; c.stroke(HAND)
  c.fillStyle = color; c.fill(HAND); c.restore()
  // the name, a pill like every other word over the map
  c.font = `600 13px ${theme.textFont},system-ui,sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle'
  const w = c.measureText(short).width + 20
  c.beginPath(); c.roundRect(19, 21, w, 24, 12)
  c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke(); c.fillStyle = color; c.fill()
  c.fillStyle = p.ink; c.fillText(short, 29, 33.5)
  c.restore()
}
