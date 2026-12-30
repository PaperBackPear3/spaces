# 033 Una cartella sola su Drive, e una cosa sola da scegliere

Da fare dopo la 0.8.0.

## Perché

Oggi gli spazi privati sono file sciolti nella pagina principale del Drive, e uno spazio ha una cartella sua solo da quando lo si condivide. Una cartella "spaces" tiene tutto insieme ed è più difficile cancellarne un pezzo per sbaglio.

Chi è invitato deve scegliere due file dai nomi tecnici. Scegliere la cartella sarebbe più naturale, ma con il permesso `drive.file` Google dà all'app la cartella e non quello che c'è dentro. Leggerla da soli vorrebbe un permesso su tutto il Drive: no (deciso il 2026-12-30). Quindi la cosa da scegliere diventa una, con il nome dello spazio.

## Come

- Una cartella "spaces", e dentro una cartella per ogni spazio della mappa, una accanto all'altra.
- **La cartella "spaces" non si condivide mai**, e la mappa personale nemmeno. Su Drive chi vede una cartella vede anche quello che c'è dentro: si condivide solo la cartella di uno spazio.
- Uno spazio dentro un altro non ha una cartella sua: sta nel documento dello spazio che lo contiene, come oggi.
- **Si sceglie una cosa sola.** Nella cartella dello spazio "Vacanza" c'è il file "Vacanza", con tutto tranne le foto: scelto quello, si è dentro.
- **Le foto a parte, e solo se ci sono.** Stanno in "Vacanza – foto". Chi non lo ha ancora scelto vede al loro posto un riquadro con il tasto "Mostra foto": un tocco apre la finestra di Google su quel file soltanto, una volta per spazio. Lo stesso tasto compare quando chi è invitato vuole aggiungere una foto.
- Le foto non vanno nello stesso file delle note: Drive vuole il file intero a ogni modifica, e ogni nota diventerebbe lenta.
- **L'app non sa niente di tutto questo.** Che per le foto serva un altro permesso è un fatto di Drive: lo dice una parte facoltativa di `src/ports/storage.ts` ("le foto di questo spazio si vedono, o vanno chieste", e "chiedile"). Un archivio che non ce l'ha mostra le foto e basta, e il tasto non esiste. Cartelle, nomi dei file e scelta restano in `src/storage/drive`.
- La cartella non serve a far comparire gli inviti: il permesso `drive.file` non mostra all'app i file condivisi da altri finché la persona non li sceglie ([032](032-find-an-invite.md)).

## Criteri

- [ ] Chi collega Drive per la prima volta trova una sola cosa nuova: la cartella "spaces" → `folder: everything is in one place`
- [ ] Chi ha già i file sciolti li ritrova nella cartella, senza perdere niente e senza doppioni, anche se ci si ferma a metà → `folder: what was there moves in, also after a stop`
- [ ] Condividere uno spazio non mostra all'altra persona né gli altri spazi né la mappa → `folder: sharing one space shows only that one`
- [ ] Uno spazio già condiviso resta aperto alle stesse persone, con lo stesso invito → `folder: who was in stays in`
- [ ] Chi sposta o rinomina la cartella su Drive non rompe niente → `folder: moved by hand it is still found`
- [ ] Chi è invitato sceglie una cosa sola, con il nome dello spazio, ed è dentro → `invite: one thing to choose`
- [ ] Le foto non ancora scelte hanno il tasto "Mostra foto", che le fa comparire tutte; senza foto non si vede nessun tasto → `invite: photos are asked for once, and only if there are any`
- [ ] Chi non ha ancora scelto le foto non le cancella e non le rovina scrivendo nello spazio → `invite: without the photos nothing of them is lost`
- [ ] Chi aveva già scelto i due file non deve scegliere niente di nuovo → `invite: who was in has the photos already`
- [ ] Con un archivio che non chiede niente per le foto il tasto non compare mai → prova unitaria, con l'archivio finto
- [ ] Nessun nome di cartella o di file di Drive fuori da `src/storage/drive` → `tests/unit/agnostic.test.ts`
- [ ] Con un Drive vero la cartella si presenta bene → by hand: drive.google.com, dal computer e dal telefono

## Fuori

Spostare i file degli spazi degli altri: stanno sul Drive di chi li ha creati, e non compaiono nella mia cartella "spaces".

Aprire uno spazio da Drive con "Apri con": Google lo permette alle app che chiedono il permesso `drive.install`. Potrebbe togliere anche l'unica scelta rimasta, ma prima va provato con account veri.

**Spostare gli spazi già condivisi.** Per ora restano dove sono: Google non dice se chi è stato invitato resta dentro dopo uno spostamento, e rimetterli a posto non gli ridarebbe l'accesso. La pagina di prova (`tests/real`, pulsante 5) lo chiede a Google con due account e risponde SÌ o NO. Se è SÌ, si mette `SHARED_MOVES` a `true` in `src/storage/drive/places.ts`: le prove girano già in tutti e due i modi.

Mettere nella cartella anche una seconda mappa fatta dalla 0.8.0: da lì non la troverebbe, e ne farebbe una terza.

Quando le foto rimaste sul dispositivo partono tardi, dopo "Mostra foto" (`opened()`), gli altri non vengono avvisati: le vedono al loro giro. E una foto segnata come non arrivata resta così finché l'app non si riapre.

## Come è andata

- **La mappa di chi c'era già entra dopo due settimane.** La 0.8.0 non trova una mappa che sta in una cartella e ne farebbe un'altra: così c'è il tempo di riaprire l'app su ogni dispositivo. Gli spazi solo miei si spostano subito. Se una seconda mappa nasce lo stesso, si legge insieme alla prima e non ci si scrive mai: provato con la 0.8.0 vera, non si perde niente e niente di cancellato torna.
- **Un video grande si aggiunge anche senza aver chiesto le foto**, ma la sua scheda resta senza copertina: non vale la pena di fermarsi per quella.
- **Scoperto facendo le prove:** quando Drive diceva che uno spazio era cambiato, chi era lì insieme a un altro poteva non leggerlo subito, e se guardava spesso non lo leggeva affatto. Era così già nella 0.8.0.

## Novità

- it: Su Drive è tutto in una cartella sola, «spaces», e ogni spazio ha la sua. Gli spazi solo tuoi che c'erano già ci entrano da soli
- it: Chi è invitato sceglie una cosa sola, con il nome dello spazio
- it: Negli spazi degli altri le foto si chiedono una volta: tocca «Mostra foto»
- en: On Drive everything is in one folder, “spaces”, and each space has its own. The spaces only you can open go in by themselves
- en: Whoever is invited chooses one thing only, with the name of the space
- en: In other people’s spaces photos are asked for once: tap “Show photos”
