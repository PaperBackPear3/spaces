/**
 * What changed in each version, newest first, in the words of the people who use the app.
 * The settings page shows it and the release on GitHub is written from it. The first version must match package.json.
 */
export interface Release { readonly version: string; readonly date: string; readonly notes: { readonly it: readonly string[]; readonly en: readonly string[] } }

export const releases: readonly Release[] = [
  {
    version: '0.2.0', date: '2026-12-29',
    notes: {
      it: ['Tocca una cosa e le azioni compaiono attorno a lei, non più in fondo', 'Lancia via una cosa o uno spazio per eliminarli', 'Annulla resta 30 secondi, in basso a sinistra', 'Foto e disegni si ingrandiscono, si ruotano e si allineano', 'I file si possono scaricare', 'Con il mouse trascini subito anche gli spazi, e il tasto destro mostra le azioni'],
      en: ['Tap a thing and what you can do appears around it, no longer at the bottom', 'Throw a thing or a space away to delete it', 'Undo stays for 30 seconds, at the bottom left', 'Photos and drawings can be resized, turned and straightened', 'Files can be downloaded', 'With a mouse you can drag spaces at once too, and the right button shows the actions'],
    },
  },
  {
    version: '0.1.0', date: '2026-12-29',
    notes: {
      it: ['Una mappa di spazi, uno dentro l\'altro, con il colore che vuoi', 'Note, foto, file, link, disegni e il dump', 'Tris, Forza 4, Quadretti e un calendario da segnare insieme', 'Profilo, copia dei dati e uso senza rete', 'In italiano e in inglese'],
      en: ['A map of spaces, one inside the other, in the colour you like', 'Notes, photos, files, links, drawings and the dump', 'Tic-tac-toe, Connect 4, Dots and boxes, and a calendar to mark together', 'Profile, a copy of your data, and it works offline', 'In Italian and in English'],
    },
  },
]
