# 016 La 0.5: aspetti e spazi fissati, senza perdere niente

## Perché

Il prototipo della 0.5 è stato disegnato da zero: giochi, tasti e maniglia sono copie approssimate, e molte funzioni mancano. Chi l'ha provato se n'è accorto (29 dicembre 2026). La 0.5 vera si costruisce dentro l'app: aggiunge, non sostituisce.

## Cosa cambia, deciso dal proprietario

- "Fissa" al posto di "Rinomina" attorno a uno spazio: il nome si cambia dal titolo, da dentro.
- L'aspetto dato da un altro a uno spazio condiviso si vede già dalla mia mappa.
- Spostare una mattonella in uno spazio condiviso la sposta per tutti.
- La riga dei fissati è piccola e si ingrandisce al passaggio, come il Dock di macOS.

## Criteri

I criteri di Insieme e dei passi 6 e 7 si aggiungono qui prima di quei passi. Le prove su forme, mattonelle, tondi, maniglia e azioni portano `{ tag: '@layout' }`. Alla fine di ogni passo si provano tutte su cinque schermi.

### Niente si perde

- [ ] Tutte le prove della 0.4.2 passano così come sono, tranne quelle su "Rinomina" attorno a uno spazio → la suite intera
- [ ] Giochi, calendario, disegni, file, dump, cartoline dei link, Incolla, Condividi, impostazioni, lingue, Annulla e Solo per me ci sono in ogni aspetto → `looks: everything is there in every look`
- [ ] La maniglia sta sul bordo della cosa scelta, anche quando la forma non è tonda → `looks: the handle sits on the edge`
- [ ] Le azioni seguono il bordo come oggi, su ogni forma → `looks: the choices follow the edge`
- [ ] Con l'aspetto Pastello la mappa è identica a quella della 0.4.2 → `looks: pastel is what it was`
- [ ] Uno spazio solo da guardare resta tale in ogni aspetto e se è fissato → `looks: looking changes nothing, in any look`

### Passo 1: la vista segue lo spazio, la forma sta in un posto solo

Niente di nuovo da vedere: serve ai passi dopo.

- [ ] Se lo spazio in cui sono viene spostato, la vista resta dentro, allo stesso punto → `map: moving the space one is in does not throw one out`
- [ ] La vista segue anche mentre vola, e quando lo spazio cambia misura → `camera: it follows the space it is in`
- [ ] La forma che si disegna attorno a uno spazio è la stessa che si tocca → `outline: what is traced is what is touched`

### Passo 2: gli aspetti

- [ ] Dalla matita, sulla mappa, due tocchi cambiano aspetto; resta dopo aver riaperto l'app → `looks: two taps to change it, and it stays`
- [ ] Annulla riporta l'aspetto di prima → `looks: undo brings the one before back`
- [ ] Chi aggiorna dalla 0.4 trova la sua mappa in Pastello, con i suoi colori → `looks: an older map opens as it was`
- [ ] Una versione vecchia che apre una mappa nuova non perde e non cancella l'aspetto → `looks: an older version leaves the new fields alone`
- [ ] Un aspetto con valori sconosciuti o sbagliati, arrivato da altri, si vede lo stesso → `looks: a broken recipe becomes pastel, value by value`
- [ ] In ogni aspetto e con ogni colore le parole si leggono (contrasto almeno 4,5) → `looks: words can be read in every look`
- [ ] Il bordo di ciò che è scelto segue la forma, per una cosa sola e per tante → `looks: the outline follows the shape`
- [ ] Si tocca quello che si vede: un dito appena fuori dal bordo tocca quello che c'è sotto → `looks: what is touched is what is seen`
- [ ] Scegli altre, Sposta, Spazio ed Elimina funzionano uguali in ogni aspetto → `looks: several things, in every look`
- [ ] Una parola lunghissima sta dentro il foglio con ogni carattere. Come nome di uno spazio, 40 lettere senza spazi si leggono anche su uno spazio piccolo, su telefono e su computer; i nomi corti restano come oggi → `looks: a word with no spaces stays inside`
- [ ] Nessun aspetto scarica niente da altri siti → `looks: nothing is fetched`
- [ ] Pizzicare resta fluido in ogni aspetto → by hand: su un telefono, mappa vera, tutti gli aspetti

### Passo 3: le mattonelle

- [ ] Le mattonelle riempiono lo schermo, senza buchi e senza coprirsi, su ogni misura e girando il telefono → `tiles: they fill the screen`
- [ ] Da uno a venti spazi, nessuna mattonella è così piccola da non poterla toccare → `tiles: from one to twenty, each can be touched`
- [ ] In uno spazio condiviso l'ordine è lo stesso per tutti; ogni schermo lo dispone secondo la sua forma → `tiles: the same order for everybody`
- [ ] Trascinata al centro di un'altra, ci entra → `tiles: on the middle it goes in`
- [ ] Trascinata sul bordo tra due, prende quel posto; una riga lo dice prima di lasciare → `tiles: on the edge it takes that place`
- [ ] Un solo Annulla rimette tutte al loro posto → `tiles: undo puts all of them back`
- [ ] Passando a un aspetto libero e tornando indietro niente si sposta e niente si sovrappone → `tiles: changing look moves nothing`
- [ ] Trascinando il vuoto ci si ferma su una mattonella intera → `tiles: it stops on a whole one`
- [ ] La maniglia sceglie tra tre misure; le altre si muovono solo quando il dito si alza → `tiles: three sizes, and nothing moves under the finger`
- [ ] Più cose scelte, al centro di una mattonella: ci entrano tutte → `tiles: several on the middle go in`
- [ ] Più spazi scelti, sul bordo: prendono quel posto uno dopo l'altro, nell'ordine in cui erano. Note e foto vanno nello spazio che contiene quel bordo → `tiles: several on the edge stay together`
- [ ] Trascinando più mattonelle, quelle rimaste non si spostano finché non si lascia → `tiles: the rest waits for the end of the drag`
- [ ] Con una cosa in mano, il bordo dello schermo fa salire di un livello, come oggi, anche se è anche il bordo di una mattonella → `tiles: resting on the edge of the screen still goes up`
- [ ] Uno spazio condiviso lasciato al centro di un'altra resta dov'era, e lo dice → `tiles: a shared one does not go in`
- [ ] Uno spazio da guardare si riordina sulla mia mappa, ma non dentro → `tiles: a space to look at moves only on my map`
- [ ] Con tutto lo schermo pieno si può ancora creare uno spazio, aprire il menu e scegliere più cose → `tiles: a full map can still be added to`
- [ ] Aggiungendo uno spazio si capisce dove sono finiti gli altri → by hand: una persona che non conosce l'app, con sette spazi

### Passo 4: l'interno già da fuori

- [ ] Uno spazio chiuso mostra il nome e le sue cose più grandi, disposte come sono dentro → `glimpse: a closed space shows its biggest things`
- [ ] Se dentro ci sono spazi e cose, se ne vede almeno uno di ogni tipo → `glimpse: at least one of each kind`
- [ ] Aprendo la mappa non si legge nessuno spazio, e l'interno si vede lo stesso → `glimpse: nothing is read to show it` `spaces: opening the map reads none of them, going in reads that one`
- [ ] Ingrandire una cosa con la maniglia la porta in vista → `glimpse: making something bigger shows it`
- [ ] Un tocco apre lo spazio anche se cade su una foto → `glimpse: a tap on it goes in`
- [ ] Scegliendo più cose, un tocco o un riquadro prende lo spazio, mai quello che si intravede → `glimpse: choosing takes the space, not what shows`
- [ ] Una cosa tolta, o spostata da più cose insieme, sparisce subito anche da fuori; con Annulla torna → `glimpse: it follows what changes`
- [ ] "Solo il nome" lo spegne per uno spazio, e quello che c'è dentro non resta scritto nel riassunto → `glimpse: only the name, when asked`
- [ ] Uno spazio piccolo mostra solo il nome → `glimpse: too small, only the name`
- [ ] Uno spazio che non si riesce a leggere mostra il nome, e gli altri funzionano → `glimpse: one that cannot be read shows its name`
- [ ] Con 40 spazi la mappa si apre in fretta come nella 0.4 → by hand: su un telefono, mappa vera, prima e dopo

### Passo 5: i fissati

**Fissare e sganciare**

- [ ] Attorno a uno spazio c'è Fissa al posto di Rinomina, e il nome si cambia dal titolo → `pins: pin is around a space, the name is changed from inside`
- [ ] Tre modi: tra le azioni, dalla puntina accanto al titolo, trascinandolo sulla riga → `pins: three ways to pin`
- [ ] La prima volta una riga dice dove è finito e come toglierlo → `pins: the first time it says where it went`
- [ ] Al massimo cinque: il sesto non entra, e lo dice → `pins: five at most`
- [ ] Senza fissati la riga non c'è; compare mentre si trascina uno spazio → `pins: no row until it is needed`
- [ ] Restano dopo aver riaperto l'app e arrivano sull'altro dispositivo, nello stesso ordine → `pins: they stay, and follow me`
- [ ] Le altre persone non vedono i miei fissati → `pins: nobody else sees them`
- [ ] Tolto uno spazio sparisce il suo tondo, e un solo Annulla riporta tutti e due → `pins: a deleted space takes its circle away`
- [ ] Uno spazio che cambia contenitore resta fissato → `pins: moved elsewhere, it is still pinned`
- [ ] Uno spazio solo da guardare si fissa, e lasciandoci sopra qualcosa non cambia → `pins: a space to look at can be pinned, not changed`

**I gesti sul tondo**

- [ ] Un tocco entra dove ero rimasto, due tocchi pure → `pins: a tap goes back where I was`
- [ ] Tenere premuto mostra Apri, Colora e Sgancia; Insieme arriva al passo 8 → `pins: holding shows what can be done`
- [ ] Trascinare lungo la riga cambia l'ordine → `pins: dragged along the row, the order changes`
- [ ] Lanciarlo lo sgancia, e lo spazio resta dov'è → `pins: thrown away, only the circle goes`
- [ ] Una cosa o uno spazio lasciati sopra ci entrano; fermandosi sopra si apre → `pins: dropped on a circle, it goes in`
- [ ] Uno spazio lasciato tra due tondi si fissa lì → `pins: a space between two circles is pinned there`

**Con più cose scelte**

- [ ] Lasciate sopra un tondo ci entrano tutte, disposte come erano; uno spazio condiviso resta dov'è → `pins: several dropped on a circle go in`
- [ ] Più spazi lasciati tra due tondi si fissano in fila, finché c'è posto; note e foto tornano dov'erano → `pins: several spaces between two circles are pinned`
- [ ] Mentre si sceglie, un tocco su un tondo ci porta lì e non perde la scelta → `pins: while choosing, a circle goes there`
- [ ] Uno spazio scelto ha il bordo anche sul suo tondo → `pins: a chosen space shows on its circle too`
- [ ] Trascinare il tondo di uno spazio scelto muove solo quel tondo → `pins: a circle is dragged alone`
- [ ] Un solo Annulla riporta tutto, fissati compresi → `pins: undone together`

**La riga**

- [ ] A riposo è piccola; con il mouse vicino cresce, e il tondo sotto il puntatore non si sposta → `pins: the row grows around the pointer`
- [ ] Con il dito un tocco entra subito, e scivolando cresce quello sotto il dito → `pins: with a finger one tap is enough` `pins: sliding a finger along the row`
- [ ] Con cinque fissati la riga sta nello schermo e non copre altri tasti, su ogni misura → `pins: five fit, and cover no button`
- [ ] Si raggiunge e si usa con la tastiera → `pins: with the keyboard`
- [ ] Le azioni attorno, il menu e i bottoni di "Scegli altre" non finiscono sotto la riga → `pins: nothing ends up under the row`

**Il salto**

- [ ] Un tocco a metà cambia destinazione senza scatti, e si arriva sull'ultimo toccato → `pins: another tap on the way changes the destination`
- [ ] Chi ha chiesto meno movimento vede una dissolvenza → `pins: with less movement it only fades`
- [ ] Il salto è fluido e non lampeggia → by hand: su un telefono, dieci salti di fila, in ogni aspetto

## Da decidere prima del passo indicato

1. **Passo 3.** Sulla mappa a mattonelle non c'è un punto vuoto: tenere premuto per creare uno spazio, i due tocchi per il menu e il riquadro con il dito non hanno dove cominciare. *Proposta:* si creano dal +, e per scegliere si usa "Scegli altre", poi un tocco per ciascuna. Dentro uno spazio, attorno alle cose, il vuoto c'è.
2. **Passo 3.** La maniglia ha tre misure invece di una qualsiasi. È un'eccezione da scrivere in `docs/behaviour.md`. *Motivo:* con misure libere le mattonelle non combaciano.
3. **Passo 5.** Trascinare un tondo sulla mappa apre un riquadro accanto, ma Insieme arriva al passo 8. *Proposta:* fino ad allora il tondo torna al suo posto.
4. **Passo 5.** Più cose scelte che comprendono note, lasciate tra due tondi: *proposta* sopra, si fissano gli spazi e il resto torna dov'era.
