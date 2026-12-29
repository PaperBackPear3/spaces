import type { Live } from '../ports/live.ts'

/** Where the pretend friend goes, one stop after the other, and how long it rests there. */
const STOPS = [[-0.25, 0.1, 900], [0.3, 0.02, 1400], [0.12, 0.42, 700], [-0.38, -0.05, 2200], [0.05, -0.3, 1200]] as const
const STEP = 50, TRIP = 1300

/** For the example map: somebody who is not there, moving as a person would. Nothing is sent to anybody. */
export function pretend(person: string): Live {
  return {
    join(o) {
      let stop = 0, t = 0, timer: ReturnType<typeof setTimeout>
      const go = () => {
        const [ax, ay] = STOPS[stop]!, [bx, by, rest] = STOPS[(stop + 1) % STOPS.length]!
        t = Math.min(1, t + STEP / TRIP)
        const k = t * t * (3 - 2 * t), bend = Math.sin(t * Math.PI) * 0.06
        o.onHand({ id: 'pretend', person, x: ax + (bx - ax) * k + bend, y: ay + (by - ay) * k - bend })
        if (t < 1) timer = setTimeout(go, STEP); else { stop = (stop + 1) % STOPS.length; t = 0; timer = setTimeout(go, rest) }
      }
      timer = setTimeout(go, 1200)
      return { move() {}, leave() { clearTimeout(timer) } }
    },
  }
}
