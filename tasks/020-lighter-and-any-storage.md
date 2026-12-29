# 020 Più leggera, e con qualunque archivio

## Perché

Tutte le persone che usano l'app si dividono le stesse richieste a Google: 1.000.000 di unità al minuto. Oggi ogni pausa mentre si scrive spedisce lo spazio intero, e ogni 15 secondi si chiede l'elenco di tutto. Con qualche centinaio di persone che scrivono insieme ci si ferma. In più Drive non deve essere l'unica strada: domani uno potrà attaccare il suo archivio, o S3. Chiesto dal proprietario il 29 dicembre 2026.

## La regola

L'app non sa quale archivio c'è dall'altra parte. Quello che un archivio ha di suo (limiti, ritmo, cosa sa fare) lo dice lui attraverso `src/ports/storage.ts`. È scritta in `CLAUDE.md` e c'è una prova che la controlla.

## Criteri

Le prove di questo lavoro sono di logica (`tests/unit`): `npm run deliver` le fa girare prima di tutto e si ferma se una fallisce, ma i criteri li cerca solo tra quelle nel browser.

- [ ] In due si vedono ancora le modifiche dell'altro, e chi c'è → `sharing: invite, come in, and see each other's changes`
- [ ] Le impostazioni dicono ancora come va, anche quando l'archivio rifiuta → `sync: the settings tell how it is going`
- [ ] Aprendo le impostazioni parte subito quello che manca, così si vede che è al sicuro → `your spaces: one of somebody else takes no room of mine`
- [ ] Mentre si scrive, sul dispositivo si salva subito e sull'archivio poche volte; fermandosi parte entro pochi secondi → by hand: `npm test`, "writing for a minute"
- [ ] Chiudendo o cambiando pagina parte subito quello che manca → by hand: `npm test`, "leaving sends at once"
- [ ] Se nessun altro ha scritto, si manda senza prima riscaricare; se qualcuno ha scritto, non si perde niente → by hand: `npm test`, "nothing is downloaded before sending" e "somebody wrote meanwhile"
- [ ] Ogni 15 secondi si guarda solo lo spazio in cui si è; il resto ogni 3 minuti → by hand: `npm test`, "only what one is looking at"
- [ ] Quando l'archivio è in difficoltà si chiede sempre meno, e si riprende da soli → by hand: `npm test`, "asks less and less"
- [ ] Il contenuto di ciò che è stato cancellato da più di 30 giorni non occupa più posto, e non torna da un dispositivo rimasto indietro → by hand: `npm test`, "thirty days"
- [ ] Fuori da `src/storage` nessuno nomina un archivio o conta sui suoi limiti → by hand: `npm test`, "no storage is named"
- [ ] Un archivio che non sa dire la versione di un solo documento, o il suo ritmo, funziona lo stesso → by hand: `npm test`, "a storage that says nothing about itself"
- [ ] Due account veri: scrivere una nota lunga, e l'altro la vede entro mezzo minuto → by hand: due account Google

## Fuori

- **I file grandi da soli:** restano in [010](010-big-files.md). Servono le copertine della 0.6.
- **Un secondo archivio vero** (S3, il proprio server): qui si prepara il posto, non lo si scrive.

## Per il rilascio

Per chi usa l'app, da mettere in `src/releases.ts` nella versione che lo porta:

- it: "Mentre scrivi l'app parla molto meno con Google Drive: resta veloce anche quando la usano in tanti. Chi è con te vede le modifiche in circa 20 secondi" · en: "While you write, the app talks to Google Drive much less: it stays fast even when many people use it. Whoever is with you sees changes in about 20 seconds"
- it: "Una mappa con centinaia di spazi si muove più leggera" · en: "A map with hundreds of spaces moves more lightly"
- it: "Quello che hai cancellato da più di 30 giorni non occupa più posto" · en: "What you deleted more than 30 days ago takes no more room"
