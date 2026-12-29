/**
 * What changed in each version, newest first, in the words of the people who use the app.
 * The settings page shows it and the release on GitHub is written from it. The first version must match package.json.
 */
export interface Release { readonly version: string; readonly date: string; readonly notes: { readonly it: readonly string[]; readonly en: readonly string[] } }

export const releases: readonly Release[] = [
  {
    version: '0.1.0', date: '2026-12-29',
    notes: {
      it: ['Una mappa di spazi, uno dentro l\'altro, con il colore che vuoi', 'Note, foto, file, link, disegni e il dump', 'Tris, Forza 4, Quadretti e un calendario da segnare insieme', 'Profilo, copia dei dati e uso senza rete', 'In italiano e in inglese'],
      en: ['A map of spaces, one inside the other, in the colour you like', 'Notes, photos, files, links, drawings and the dump', 'Tic-tac-toe, Connect 4, Dots and boxes, and a calendar to mark together', 'Profile, a copy of your data, and it works offline', 'In Italian and in English'],
    },
  },
]
