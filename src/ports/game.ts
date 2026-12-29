import type { Json } from '../core/document.ts'
import type { Palette } from './theme.ts'

export type Player = 0 | 1
export interface Result { readonly winner: Player | null }

/**
 * A turn-based game. It is a function of its moves: no network, no timers, no hidden state,
 * so it can be played days apart and looked at again later.
 * It draws on the same canvas as the map, so it is as fast as the map.
 */
export interface Game<State = unknown> {
  readonly id: string
  readonly name: string
  /** Board height divided by its width. */
  readonly ratio: number
  /** Rebuilds the match. Invalid moves are skipped: two people can write one at the same moment. */
  play(moves: readonly Json[]): State
  turn(s: State): Player
  result(s: State): Result | null
  /** Tap in board coordinates: u from 0 to 1, v from 0 to `ratio`. `null` when nothing can be played there. */
  hit(s: State, u: number, v: number): Json | null
  /** Draws in a box `w` wide with the origin at the top left. Under 60 pixels the shapes are enough. */
  draw(c: CanvasRenderingContext2D, s: State, w: number, p: Palette): void
}
