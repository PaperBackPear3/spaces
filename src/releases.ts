/**
 * What changed in each version, newest first, in the words of the people who use the app.
 * The settings page shows it and the release on GitHub is written from it. The first version must match package.json.
 */
export interface Release { readonly version: string; readonly date: string; readonly notes: { readonly it: readonly string[]; readonly en: readonly string[] } }

export const releases: readonly Release[] = [
  {
    version: '0.4.2', date: '2026-12-29',
    notes: {
      it: [
        'Condividi crea un link che basta da solo: chi lo apre vede il tuo spazio sulla sua mappa, senza accedere e senza scegliere file. Può solo guardare, e segue le tue modifiche',
        'Il link si chiude quando vuoi, da Condividi. Le impostazioni dicono quali spazi sono aperti',
        'Per far modificare qualcuno resta l\'invito con l\'email',
      ],
      en: [
        'Share makes a link that is enough by itself: whoever opens it sees your space on their map, without signing in and without choosing files. They can only look, and they follow your changes',
        'You can close the link whenever you like, from Share. The settings say which spaces are open',
        'To let somebody change things there is still the invite by email',
      ],
    },
  },
  {
    version: '0.4.1', date: '2026-12-29',
    notes: {
      it: [
        'Per invitare qualcuno in uno spazio basta la sua email: Google gli manda il link per entrare. Condividi è anche tra le azioni attorno a uno spazio',
        'Nelle impostazioni c\'è l\'elenco dei tuoi spazi: quanto occupa ciascuno, con chi è condiviso e se è già sincronizzato',
        'Nella mappa di esempio puoi collegare un Drive di prova e vedere come funziona, senza usare il tuo',
        'Se apri un invito appena ricevuto e i file non si vedono ancora, l\'app ti dice di aspettare un minuto e riprovare',
      ],
      en: [
        'To invite somebody to a space their email is enough: Google sends them the link to come in. Share is also among the choices around a space',
        'The settings list your spaces: how much each one takes, who it is shared with and whether it is in sync',
        'In the example map you can connect a practice Drive and see how it works, without using yours',
        'If you open an invite you have just received and the files are not there yet, the app tells you to wait a minute and try again',
      ],
    },
  },
  {
    version: '0.4.0', date: '2026-12-29',
    notes: {
      it: [
        'Negli spazi condivisi vedi chi altro è lì in quel momento, con il suo nome',
        'I link di YouTube, Spotify, Wikipedia, GitHub, Vimeo e SoundCloud diventano cartoline con foto e titolo. Quando incolli, il tuo dispositivo li chiede a quel sito, una volta sola',
        'Un pezzo di pagina copiato da un altro sito non perde più il suo link',
        'Nelle impostazioni vedi se è tutto sincronizzato, da quando, quanto spazio usi e con quale account Drive',
        'Collegando Google Drive, un profilo senza nome prende quello dell\'account',
        'Al computer basta iniziare a scrivere, o incollare: succede dove hai il mouse, senza premere tasti',
        'Chi riceve il link di spaces in una chat vede un\'anteprima',
      ],
      en: [
        'In shared spaces you see who else is there at that moment, with their name',
        'Links to YouTube, Spotify, Wikipedia, GitHub, Vimeo and SoundCloud become postcards with picture and title. When you paste, your device asks that site for them, only once',
        'A piece of a page copied from another site no longer loses its link',
        'The settings tell whether everything is in sync, since when, how much space you use and with which Drive account',
        'When you connect Google Drive, a profile with no name takes the one of the account',
        'On a computer just start typing, or paste: it happens where the mouse is, with no button to press',
        'Whoever receives the link to spaces in a chat sees a preview',
      ],
    },
  },
  {
    version: '0.3.0', date: '2026-12-29',
    notes: {
      it: [
        'Le stesse regole per tutto: tieni premuto o tasto destro e le azioni compaiono attorno, due tocchi fanno la prima',
        'Trascina per spostare, lancia via per eliminare, tira il pallino per ingrandire: vale per ogni cosa e per gli spazi',
        'Annulla riporta indietro ogni modifica per 30 secondi, in basso a sinistra',
        'Due tocchi su un punto vuoto aprono le voci del + proprio lì, tenere premuto crea uno spazio. Nelle impostazioni scegli cosa fanno',
        'Uno spazio si trascina dentro un altro, o fuori, con tutto quello che contiene',
        'Uno spazio si rinomina e si colora senza entrarci, una nota si colora con i pastelli',
        'Dal dump si trascina sulla mappa, e verso il dump si lascia sulla sua icona',
        'Foto e disegni si ruotano e si allineano. Foto e file si scaricano',
        'Una partita finita ricomincia solo con Rigioca',
      ],
      en: [
        'The same rules for everything: hold it or right click and what you can do appears around it, two taps do the first one',
        'Drag to move, throw away to delete, pull the round handle to make bigger: for every thing and for spaces',
        'Undo brings back any change for 30 seconds, at the bottom left',
        'Two taps on an empty spot open what the + offers, right there, and holding makes a space. Choose what they do in the settings',
        'A space can be dragged into another one, or out, with everything inside',
        'Rename and colour a space without going in, and colour a note with the crayons',
        'Drag from the dump onto the map, and drop on its button to put a thing in the dump',
        'Photos and drawings can be turned and straightened. Photos and files can be downloaded',
        'A finished match starts again only with Again',
      ],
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
