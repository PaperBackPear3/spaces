/**
 * What changed in each version, newest first, in the words of the people who use the app.
 * The settings page shows it and the release on GitHub is written from it. The first version must match package.json.
 */
export interface Release { readonly version: string; readonly date: string; readonly notes: { readonly it: readonly string[]; readonly en: readonly string[] } }

export const releases: readonly Release[] = [
  {
    version: '0.10.1', date: '2026-12-31',
    notes: {
      it: ['Un’icona nuova: un giardino di piastrelle', 'In fondo alle impostazioni ci sono la pagina sulla privacy e i termini di servizio'],
      en: ['A new icon: a garden made of tiles', 'At the bottom of the settings there are the privacy page and the terms of service'],
    },
  },
  {
    version: '0.10.0', date: '2026-12-31',
    notes: {
      it: [
        'Claude, ChatGPT e altri agenti possono entrare nei tuoi spazi, se lo vuoi tu: copia l’indirizzo dal profilo, dallo all’agente ed entra con Google',
        'Leggono note, liste, giorni, foto e file. Creano note, liste, calendari e spazi, e aggiungono, spostano o spuntano quello che c’è nelle liste e nei giorni',
        'Puoi farli solo leggere. Non eliminano e non invitano nessuno',
        'Quello che aggiungono compare da solo a chi ha lo spazio aperto',
      ],
      en: [
        'Claude, ChatGPT and other agents can come into your spaces, if you want: copy the address from the profile, give it to the agent and sign in with Google',
        'They read notes, lists, days, photos and files. They make notes, lists, calendars and spaces, and add, move or tick what is in lists and on days',
        'You can let them only read. They delete nothing and invite nobody',
        'What they add appears by itself to who has the space open',
      ],
    },
  },
  {
    version: '0.9.2', date: '2026-12-31',
    notes: {
      it: ['Frasi più chiare in tutta l’app, con una parola sola per ogni cosa', 'L’email d’invito ora dice giusto: si sceglie un file solo, quello con il nome dello spazio'],
      en: ['Clearer words all over the app, and one word only for each thing', 'The invite email now says it right: you choose one file only, the one with the name of the space'],
    },
  },
  {
    version: '0.9.1', date: '2026-12-30',
    notes: {
      it: ['Un link può portare una nota o un elenco: vai nello spazio che vuoi e tocca «Metti qui». Li scrive anche Claude, con un piccolo programma che non legge niente'],
      en: ['A link can bring a note or a list: go to the space you want and tap “Put it here”. Claude can write them too, with a small program that reads nothing'],
    },
  },
  {
    version: '0.9.0', date: '2026-12-30',
    notes: {
      it: [
        'Sul calendario ora si scrive: tocca un giorno e aggiungi una nota o una cosa da fare',
        'Nuova scheda «Da fare»: una lista da spuntare, con un giorno e chi lo fa. Se c’è il giorno, compare anche sul calendario',
        'Negli spazi condivisi tocca il tuo cerchio per aggiungerti a un giorno o a una cosa da fare',
        'Agenda: i giorni e le cose da fare di tutti i tuoi spazi. È sotto il profilo: tocca una riga e vai alla scheda',
        '«Come funziona» ora è un tutorial: provi ogni gesto su una mappa di prova, con un dito che mostra dove toccare',
        'Negli spazi condivisi le modifiche degli altri si vedono quasi subito',
        'Su Drive i tuoi spazi sono in una cartella sola, «spaces», con dentro una cartella per ogni spazio. Quelli già condivisi restano dove sono',
        'Chi inviti sceglie un file solo, quello con il nome dello spazio',
        'Negli spazi degli altri, per vedere le foto tocca «Mostra foto»: basta una volta per spazio',
      ],
      en: [
        'You can write on the calendar: tap a day and add a note or something to do',
        'A new To do card: a list to tick, with a day and who does it. What has a day is on the calendar too',
        'In shared spaces, tap your circle to add yourself to a day or to something to do',
        'Agenda: what to do and what is coming, from all your spaces, in one tap. It is under your profile, and takes you straight to the card',
        '“How it works” is now something you do: a map to practise on, one step at a time, with a finger that shows where to tap',
        'In shared spaces, what the others do shows almost at once',
        'On Drive your spaces are in one folder, “spaces”, each in its own. Those already shared stay where they are',
        'Whoever you invite chooses one file only, the one with the name of the space',
        'In other people’s spaces, tap “Show photos” to see the photos: once for each space is enough',
      ],
    },
  },
  {
    version: '0.8.0', date: '2026-12-30',
    notes: {
      it: [
        'Una matita sola: cambia quello che hai scelto o, se non hai scelto niente, il posto in cui sei',
        'Una scheda o uno spazio possono avere un aspetto tutto loro',
        'Puoi modificare più cose insieme: colore e aspetto, con un solo Annulla',
        'In uno spazio condiviso anche l\'aspetto può essere solo per te',
        'Sulla mappa vuota e nelle impostazioni c\'è «Come funziona»: pochi disegni che mostrano dove toccare e cosa succede',
        'Quello che fa l\'altra persona arriva ancora prima, anche mentre sta scrivendo o fa più cose di fila',
        'Il cestino rosso c\'è solo per quello che elimini davvero: togliere uno spazio condiviso dalla tua mappa ha un tasto suo',
        'Le pagine si chiudono con la X, gli strumenti con Fatto',
        'Due tocchi veloci valgono sempre come due tocchi, anche se il telefono è lento',
      ],
      en: [
        'One pencil: it changes what you have chosen or, with nothing chosen, the place you are in',
        'A card or a space can have a look of its own',
        'You can change several things together: colour and look, with a single Undo',
        'In a shared space the look too can be only for you',
        'On an empty map and in the settings there is “How it works”: a few small pictures that show where to tap and what happens',
        'What the other person does arrives even sooner, also while they are still writing or do several things in a row',
        'The red bin is only for what you really delete: taking a shared space off your map has its own button',
        'Pages close with the X, tools with Done',
        'Two quick taps always count as two, even when the phone is slow',
      ],
    },
  },
  {
    version: '0.7.2', date: '2026-12-30',
    notes: {
      it: [
        'Nello stesso spazio, quello che fa l\'altra persona compare in pochi secondi',
        'Le partite in due non si bloccano più: tocca sempre a uno solo',
        'I giochi hanno il tasto Gioca: toccarli per spostarli non fa più una mossa',
        'Se due account si erano mescolati, ognuno torna con il suo nome, e quello che avevi scritto solo tu resta in una copia tua',
      ],
      en: [
        'In the same space, what the other person does shows up in a few seconds',
        'Games for two no longer get stuck: it is always somebody\'s turn',
        'Games have a Play button: touching one to move it no longer makes a move',
        'If two accounts had been mixed, each has their own name again, and what only you had written stays in a copy of yours',
      ],
    },
  },
  {
    version: '0.7.1', date: '2026-12-30',
    notes: {
      it: [
        'Se su un dispositivo si collega un altro account, gli spazi di prima non finiscono più nel suo Drive',
        '"Esci dall\'account" svuota il dispositivo: gli spazi restano su Google Drive',
        'Ti hanno invitato ma non trovi il link? Tocca "Entra in uno spazio condiviso", sulla mappa vuota o nelle impostazioni, e scegli i suoi file',
        'La mappa si muove più fluida, soprattutto sul telefono quando ingrandisci o entri in uno spazio',
        'Una nota con una parola lunghissima non blocca più l\'app',
        'Nel profilo, se gli spazi sono tanti, vedi prima quelli che contano',
      ],
      en: [
        'When another account connects on the same device, the spaces that were there no longer end up on its Drive',
        '"Sign out" empties the device: your spaces stay on Google Drive',
        'Invited, but can\'t find the link? Tap "Join a shared space", on the empty map or in the settings, and choose its files',
        'The map moves more smoothly, above all on a phone when you zoom or enter a space',
        'A note with one very long word no longer freezes the app',
        'In the profile, when the spaces are many, you see first the ones that matter',
      ],
    },
  },
  {
    version: '0.7.0', date: '2026-12-30',
    notes: {
      it: [
        'Google Drive resta collegato anche dopo un\'ora e quando riapri l\'app. Finché l\'app è in prova, Google chiede di nuovo l\'accesso ogni 7 giorni',
        'Negli spazi condivisi vedi la mano di chi è lì con te, con il suo nome, mentre si muove',
        'Per queste due cose c\'è un piccolo server nostro: non riceve spazi, note o foto, e non conserva niente',
        'Dal telefono scrivi in un riquadro appena sopra la tastiera, sempre nello stesso posto, e la nota cambia sulla mappa',
      ],
      en: [
        'Google Drive stays connected after an hour too, and when you open the app again. While the app is being tried out, Google asks you to sign in again every 7 days',
        'In shared spaces you see the hand of whoever is there with you, with their name, as it moves',
        'For these two there is a small server of ours: it gets no spaces, notes or photos, and keeps nothing',
        'On a phone you write in a box just above the keyboard, always in the same place, and the note changes on the map',
      ],
    },
  },
  {
    version: '0.6.0', date: '2026-12-29',
    notes: {
      it: [
        'PDF, Word, Excel, Markdown, zip, audio e video si aprono dentro l\'app, e sulla mappa se ne vede la copertina. Niente parte da solo',
        'Le foto dell\'iPhone diventano foto normali',
        'Un file oltre 10 MB va da solo su Google Drive: qui resta la copertina, e si apre nella pagina di Drive',
        'Un invito a una copia di uno spazio che hai già viene rifiutato, e non cambia niente',
      ],
      en: [
        'PDF, Word, Excel, Markdown, zip, sounds and videos open inside the app, and the map shows their cover. Nothing plays by itself',
        'iPhone photos become normal photos',
        'A file over 10 MB goes to Google Drive by itself: its cover stays here, and it opens in Drive\'s own page',
        'An invite to a copy of a space you already have is refused, and nothing changes',
      ],
    },
  },
  {
    version: '0.5.0', date: '2026-12-29',
    notes: {
      it: [
        'La mappa ha un aspetto tutto tuo: dalla matita scegli Pastello, Mattonelle, Ritagli o Quaderno, cambiane i pezzi, disegna la tua forma o prendi i colori da una foto. A caso ne inventa uno. Vale ovunque o per uno spazio solo',
        'Le mattonelle riempiono lo schermo e si incastrano, senza buchi',
        'Fino a cinque spazi fissati in basso, a un tocco da dove sei. Insieme ne mette quattro sullo schermo',
        'Puoi scegliere più cose insieme, e spostarle, metterle in un nuovo spazio o eliminarle in un colpo solo',
        'Mentre trascini, fermati sul bordo dello schermo: esci dallo spazio e la vista ti segue. Quando qualcosa non si può fare, l\'app dice perché',
        'Il nome di uno spazio si cambia toccando il titolo, da dentro',
        'Google Drive resta collegato se riapri l\'app entro un\'ora, e riceve meno richieste: chi è con te vede le modifiche in circa 20 secondi',
        'Quello che hai cancellato da più di 30 giorni non occupa più posto',
        'Il codice è libero, con licenza AGPL 3.0: il link è nelle impostazioni',
      ],
      en: [
        'The map has a look of your own: from the pencil pick Pastel, Tiles, Cutouts or Notebook, change its parts, draw your own shape or take the colours from a photo. The dice make one up. Everywhere, or for one space only',
        'Tiles fill the screen and fit together, with no holes',
        'Up to five spaces pinned at the bottom, one tap from where you are. Together puts four on the screen',
        'You can choose several things at once, and move them, put them in a new space or delete them in one go',
        'While dragging, rest on the edge of the screen: you leave the space and the view follows you. When something cannot be done, the app says why',
        'A space is renamed by tapping its title, from inside',
        'Google Drive stays connected if you open the app again within an hour, and gets fewer requests: whoever is with you sees changes in about 20 seconds',
        'What you deleted more than 30 days ago takes no more room',
        'The code is free, under the AGPL 3.0 licence: the link is in the settings',
      ],
    },
  },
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
