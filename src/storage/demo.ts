import type { StorageProvider } from '../ports/storage.ts'
import { Clock, newDoc, write, type Doc, type Json } from '../core/document.ts'
import { DUMP, MAP } from '../map/scene.ts'
import { memory } from './memory.ts'

type Values = Record<string, Json>
const note = (x: number, y: number, w: number, text: string, bg = 0): Values => ({ type: 'note', x, y, w, text, bg })
const link = (x: number, y: number, w: number, text: string): Values => ({ type: 'link', x, y, w, text, url: 'https://example.com' })

/** An invented map, to try the app and to test it. Nothing here is saved. */
export function demo(): StorageProvider {
  const clock = new Clock('demo', () => 1), map = newDoc(MAP), docs: { doc: Doc; people: { id: string; name: string; me?: boolean }[] }[] = []
  let n = 0
  const id = () => `demo${++n}`
  const fill = (doc: Doc, parent: string, things: Values[]) => { for (const t of things) write(doc, clock, id(), { ...t, parent }) }
  const space = (name: string, x: number, y: number, r: number, color: string, others: number, things: Values[], inner: [string, number, number, number, string, Values[]][] = []) => {
    const me = id(), doc = newDoc(me)
    write(doc, clock, me, { type: 'space', name, color })
    write(map, clock, me, { type: 'place', x, y, r })
    fill(doc, me, things)
    for (const [name, x, y, r, color, t] of inner) { const k = id(); write(doc, clock, k, { type: 'space', parent: me, name, x, y, r, color }); fill(doc, k, t) }
    docs.push({ doc, people: ['Tu', 'Marco', 'Giulia', 'Luca'].slice(0, others + 1).map((name, i) => ({ id: `p${i}`, name, ...(!i && { me: true }) })) })
  }
  space('Spazio con Marco', -215, -175, 175, '#ffb9b0', 1, [
    { type: 'game', game: 'tictactoe', x: 0.02, y: 0.26, w: 0.3 }, note(0.42, 0.18, 0.28, 'La battuta del cinema. Mai dimenticarla.', 1),
  ], [
    ['Musica', -0.4, -0.24, 0.22, '#bccbf7', [note(-0.3, -0.1, 0.34, 'Dischi da ascoltare tutti interi, senza saltare niente'), link(0.25, -0.15, 0.4, 'La playlist del viaggio')]],
    ['Film da vedere', 0.42, -0.26, 0.23, '#b4e6d0', [note(-0.1, 0, 0.4, 'Uno a testa, a turno. Vietato dire "boh, scegli tu"', 1)]],
  ])
  space('Idee di Natale', 165, -215, 165, '#b3def5', 0, [note(-0.36, 0.16, 0.3, 'Quest\'anno: regali fatti a mano, o niente', 1), link(0.1, -0.1, 0.32, 'Carta da pacchi con i timbri')])
  space('Vacanza', -30, 110, 170, '#ffe59a', 3, [
    note(0.02, 0.24, 0.27, 'la spiaggia giusta', 2), note(0.4, 0.18, 0.27, 'Crema solare. L\'anno scorso non è bastata.'), { type: 'calendar', x: -0.36, y: 0.22, w: 0.34 },
  ], [
    ['Dove dormire', -0.33, -0.3, 0.24, '#ffcfae', [link(-0.24, -0.12, 0.4, 'Casetta con il terrazzo'), note(0.2, 0.2, 0.34, 'Votate entro domenica!', 1)]],
    ['Itinerario', 0.34, -0.27, 0.24, '#b4e6d0', [note(-0.3, -0.08, 0.32, 'Giorno 1: arrivare e basta'), note(0.12, 0.12, 0.32, 'Giorno 2: barca', 2)]],
  ])
  space('Ricette', 300, 95, 150, '#d3e8ae', 1, [note(-0.3, 0.1, 0.34, 'Pasta al forno: farne il doppio, sempre'), link(0.3, 0.06, 0.34, 'Pane senza impasto')], [['Dolci', 0, -0.4, 0.24, '#fbc2dc', [note(0, 0, 0.4, 'Tiramisù. Il resto è contorno.', 1)]]])
  space('La città nebbiosa', -350, 170, 140, '#d6c6f6', 0, [note(-0.2, -0.1, 0.4, 'Il lampione si accendeva solo quando nessuno guardava.')])
  space('Cozzaglia', -170, 420, 130, '#fbc2dc', 1, [note(-0.3, -0.14, 0.32, 'lol', 1), note(0.3, 0.14, 0.32, 'comprare le lampadine')])
  fill(map, DUMP, [note(0, 0, 1, 'idea: una stanza che cambia con la pioggia'), note(0, 0, 1, 'chiamare il dentista', 2)])
  return memory([{ doc: map, people: [{ id: 'p0', name: 'Tu', me: true }] }, ...docs])
}
