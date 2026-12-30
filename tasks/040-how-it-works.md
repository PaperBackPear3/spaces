# 040 Come funziona

> Sostituita dalla [042](042-how-it-works-by-doing.md): la pagina di disegni non c'è più, al suo posto c'è una mappa per provare. Restano il tasto sulla mappa vuota e quello nelle impostazioni.

## Perché

Chi apre spaces per la prima volta vede una pagina bianca e quattro tasti. Niente dice che tenendo premuto nasce uno spazio, che il + ci mette dentro le cose, che lanciandole via si eliminano. Serve una pagina piccola che lo faccia vedere: per ogni schermata un disegnino che si muove, con un dito che va dove si tocca e quello che succede dopo, e sotto una riga che lo dice.

Non si apre da sola: niente popup, e chi sa già come funziona non deve chiudere niente prima di cominciare. Sulla mappa vuota è un tasto in mezzo, dove ci sarebbero gli spazi. Poi resta nelle impostazioni.

## Criteri

### Dove si trova

- [ ] Sulla mappa vuota, in mezzo, c'è "Come funziona": un tocco apre la pagina, e la tastiera non si apre → `guide: on an empty map it is one tap away`
- [ ] La prima volta non c'è altro: la mappa vuota, i suoi quattro tasti e questo → `first open: nothing is there`
- [ ] Appena c'è qualcosa sulla mappa il tasto non c'è più; se la mappa torna vuota, torna → `guide: the button is only on an empty map`
- [ ] Nelle impostazioni c'è sempre, anche nella mappa di esempio; chiusa la pagina, si è di nuovo lì → `guide: always in the settings`
- [ ] Con un archivio collegato compare solo dopo il primo giro, come "Entra in uno spazio condiviso"; i due tasti non si coprono, e nessuno dei due si sposta quando arriva l'altro → `guide: with a storage connected it waits for the first round`

### Cosa fa vedere

- [ ] Una scheda per ogni schermata, con un titolo e una o due frasi: creare uno spazio, entrare e uscire, aggiungere, spostare ed eliminare, il dump, colori e aspetti, il profilo → `guide: a card for each screen, with what it does`
- [ ] In ogni disegno un dito va dove si tocca, preme, e si vede cosa succede. Gli spazi sono disegnati con il pastello di quelli veri → `guide: in each picture a finger taps and something happens`
- [ ] Dove si può collegare un archivio c'è anche come ritrovare la mappa altrove e condividere, con il nome dell'archivio; dove non si può, no → `guide: keeping and sharing only where a storage can be connected`
- [ ] Gli spazi dei disegni hanno i nomi della mappa di esempio, e tutto è nella lingua in uso → `guide: in the language in use`
- [ ] Con "riduci movimento" niente si muove: ogni disegno è fermo sul momento del tocco → `guide: nothing moves for who asked for less motion`

### Come si esce

- [ ] È una pagina: ha la X, sempre in vista, e nessun altro tasto per uscire. X ed Esc chiudono, e sotto tutto è com'era → `guide: one tap and it is gone`
- [ ] "Mappa di esempio", in fondo, porta a provarla; nella mappa di esempio non c'è → `guide: from there to the example map`
- [ ] Mentre è aperta, quello che si scrive o si incolla non arriva alla mappa → `guide: the map behind feels nothing`

### Su ogni schermo

- [ ] Su telefono, flip, fold, tablet e computer: nessun disegno esce dallo schermo, tutto quello che c'è dentro cresce con lui, e niente scorre di lato → `guide: it fits every screen`
- [ ] Si scarica solo quando si apre: l'apertura dell'app non pesa di più. Dalla seconda volta funziona senza rete, come il resto → `guide: loaded only when opened`
- [ ] Su un telefono vero, Android e iPhone: i disegni si capiscono e si muovono lisci → by hand

## Decisioni

- **Non si apre da sola.** Sarebbe un tocco in più per tutti, anche per chi non la vuole, e l'unica cosa dell'app che chiede di essere chiusa prima di cominciare. Se si cambia idea: una chiamata a `openGuide()` all'avvio, quando la mappa è vuota.
- **Niente resta scritto sul dispositivo e niente esce.** Il tasto c'è perché la mappa è vuota, non perché "non l'hai ancora vista": non c'è niente da ricordare, e `docs/privacy.md` non cambia.
- **I disegni sono fatti con le cose vere**: il pastello dell'aspetto di partenza, le icone dei tasti, i nomi della mappa di esempio. Così non c'è una seconda grafica da tenere uguale alla prima. Non sono foto dello schermo: peserebbero, e andrebbero rifatte per ogni lingua.
- **Scritta per la 0.8.0**, con cui esce: una matita sola che cambia quello che è scelto o il posto in cui si è, e che si chiude con "Fatto"; nel dump i tasti rotondi; l'invito con il suo "Fatto"; il + senza "Incolla". Finché la matita della 0.8.0 non è nel codice, la scheda dei colori è avanti di un passo. L'icona della matita nei disegni è in un punto solo (`PENCIL` in `src/ui/guide.ts`): quando arrivano le icone nuove si cambia lì.
- **Quando una schermata cambia, cambia il suo disegno.** Uno che mostra quello che non c'è più insegna la cosa sbagliata.

## Fuori

- Una guida passo passo sulla mappa vera. Per provare c'è la mappa di esempio.
- Fissare gli spazi, più spazi insieme, i giochi: si scoprono usando.
- Le parole sotto i disegni lette una per una da uno screen reader mentre il disegno si muove: i disegni per lui non ci sono, le frasi sì.

## Per il rilascio

- it: "Sulla mappa vuota e nelle impostazioni c'è «Come funziona»: pochi disegni che mostrano dove toccare e cosa succede" · en: "On an empty map and in the settings there is “How it works”: a few small pictures that show where to tap and what happens"
