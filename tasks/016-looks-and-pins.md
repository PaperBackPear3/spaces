# 016 La 0.5: aspetti e spazi fissati, senza perdere niente

## Perché

Il prototipo della 0.5 è stato disegnato da zero: giochi, tasti e maniglia sono copie approssimate, e molte funzioni mancano. Chi l'ha provato se n'è accorto (29 dicembre 2026). La 0.5 vera si costruisce dentro l'app: aggiunge, non sostituisce.

## Cosa cambia, deciso dal proprietario

- "Fissa" al posto di "Rinomina" attorno a uno spazio: il nome si cambia dal titolo, da dentro.
- L'aspetto dato da un altro a uno spazio condiviso si vede già dalla mia mappa.
- Spostare una mattonella in uno spazio condiviso la sposta per tutti.
- La riga dei fissati è piccola e si ingrandisce al passaggio, come il Dock di macOS.

## Criteri

Le prove su forme, mattonelle, tondi, maniglia e azioni portano `{ tag: '@layout' }`. Alla fine di ogni passo si provano tutte su cinque schermi.

### Niente si perde

- [ ] Tutte le prove della 0.4.2 passano così come sono, tranne quelle su "Rinomina" attorno a uno spazio → by hand: la suite intera su cinque schermi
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

### Il menu degli aspetti (era il passo 7, viene prima delle mattonelle)

Tutto in un posto, come nel prototipo: si tocca e la mappa dietro cambia subito. "A incastro", "Con aria", Mattonelle e Quaderno sono arrivati con il passo 3, "Si vede dentro" e "Solo il nome" con il passo 4.

- [ ] Ogni aspetto è una piccola figura con il nome sotto; un tocco lo mette → `recipe: each look is a picture with its name`
- [ ] Cambialo mostra forma, carta e bordo, colori e lettere: un tocco per ciascuno, e la mappa dietro cambia subito → `recipe: one tap on an ingredient, and the map changes at once`
- [ ] Due tocchi su un aspetto, tenerlo premuto o il tasto destro lo aprono per cambiarlo → `recipe: two taps or holding a look open it to be changed`
- [ ] Ogni scelta è un Annulla; più volte A caso di fila tornano indietro una alla volta → `recipe: each choice is one undo, the dice too`
- [ ] A caso fa solo combinazioni che stanno bene insieme e si leggono: contrasto almeno 4,5 su molti risultati → `recipe: the dice only throws what can be read`
- [ ] Una forma disegnata con il dito diventa quella dei miei spazi, e resta → `recipe: drawn with a finger, it is the shape of my spaces`
- [ ] Uno scarabocchio troppo piccolo lo dice e non cambia niente → `recipe: a line too small changes nothing, and says so`
- [ ] Dieci colori da una foto; la foto non viene salvata né mandata → `recipe: the colours of a photo, and the photo goes nowhere`
- [ ] Qualunque foto dà colori su cui si legge → `recipe: whatever the picture, words can be read`
- [ ] Quello che ho fatto io resta a portata di mano dopo averne provato un altro → `recipe: mine stays at hand after trying another`
- [ ] Il colore del foglio si sceglie ancora → `recipe: the sheet can still be chosen`
- [ ] Con il menu aperto la mappa si vede sopra, e il menu sta nello schermo → `recipe: the map is in sight above the open menu`
- [ ] Con ogni forma, anche disegnata, si tocca quello che si vede → `outline: what is traced is what is touched`
- [ ] Una forma o dei colori rovinati, arrivati da altri, si vedono in Pastello → `recipe: a broken drawing or palette becomes pastel`

### Passo 3: le mattonelle

- [ ] Le mattonelle riempiono lo schermo, senza buchi e senza coprirsi, su ogni misura e girando il telefono → `tiles: they fill the screen`
- [ ] Da uno a venti spazi, nessuna mattonella è così piccola da non poterla toccare → `tiles: from one to twenty, each can be touched`
- [ ] In uno spazio condiviso l'ordine è lo stesso per tutti; ogni schermo lo dispone secondo la sua forma → `tiles: the same order for everybody`
- [ ] Trascinata al centro di un'altra, ci entra → `tiles: on the middle it goes in`
- [ ] Trascinata sul bordo tra due, prende quel posto; una riga lo dice prima di lasciare → `tiles: on the edge it takes that place`
- [ ] Un solo Annulla rimette tutte al loro posto → `tiles: undo puts all of them back`
- [ ] Passando a un aspetto libero e tornando indietro niente si sposta e niente si sovrappone → `tiles: changing look moves nothing`
- [ ] Trascinando il vuoto ci si ferma su una mattonella intera → `tiles: it stops on a whole one`
- [ ] La maniglia sceglie tra tre misure, a scatti; quella che si tira resta sotto il dito → `tiles: three sizes, and it stays under the finger`
- [ ] Più cose scelte, al centro di una mattonella: ci entrano tutte → `tiles: several on the middle go in`
- [ ] Più spazi scelti, sul bordo: prendono quel posto uno dopo l'altro, nell'ordine in cui erano. Note e foto vanno nello spazio che contiene quel bordo → `tiles: several on the edge stay together`
- [ ] Trascinando più mattonelle, quelle rimaste non si spostano finché non si lascia → `tiles: the rest waits for the end of the drag`
- [ ] Con una cosa in mano, il bordo dello schermo fa salire di un livello, come oggi, anche se è anche il bordo di una mattonella → `tiles: resting on the edge of the screen still goes up`
- [ ] Uno spazio da guardare si riordina sulla mia mappa, ma non dentro → `tiles: a space to look at moves only on my map`
- [ ] Con tutto lo schermo pieno si può ancora creare uno spazio, aprire il menu e scegliere più cose → `tiles: a full map can still be added to`
- [ ] Si incastrano sempre, senza buchi e senza coprirsi, con ogni miscuglio delle tre misure, da uno a dodici spazi, anche girando o aprendo il telefono; tra loro c'è solo lo spazio scelto, uguale ovunque. Le mattonelle si dividono il rettangolo in proporzione alla loro misura, quindi un buco non può esistere → `tiles: any mix of sizes fits together`
- [ ] Quando una cambia misura, arriva, si sposta o se ne va, le altre chiudono il buco: si muovono in poche, l'ordine resta, e il numero di quelle che cambiano posto non supera quello misurato → `tiles: few of them move`
- [ ] Quelle che si muovono scivolano al loro posto, non saltano → `tiles: they glide to their place`
- [ ] Mentre si tira la maniglia si vede già dove andranno le altre, prima di lasciare → `tiles: while pulling, one sees how they will settle`
- [ ] Lo spazio tra le mattonelle e il margine attorno contano come vuoto → `tiles: the gap counts as empty`
- [ ] Una condivisa portata al centro di un'altra dice perché non può e torna scivolando al suo posto → `tiles: a shared one does not go in`
- [ ] Vale anche dopo aver girato o aperto il telefono, senza ricordi dello schermo di prima → `tiles: after turning the device too`
- [ ] Quella che si tira resta dov'era mentre le altre si sistemano → `tiles: the one that changes size stays where it was`
- [ ] Annullando, o riaprendo l'app domani, si ritrova esattamente la disposizione di prima → `tiles: going back finds exactly what there was`
- [ ] Anche dentro uno spazio gli spazi sono mattonelle; note, foto e giochi stanno insieme in una mattonella loro, e restano dove li metto → `tiles: inside too, and the things have one of their own`
- [ ] Aggiungendo una cosa, o lasciandola vicino al bordo, le altre note e foto non si spostano → `tiles: what is added moves nothing else`
- [ ] Entrando in una mattonella, quelle accanto restano chiuse e non vengono lette → `tiles: what is around stays closed`
- [ ] Una cosa portata fuori passando dal titolo arriva sulla mappa, non nella mattonella che sta sotto il titolo → `tiles: out by the title, not into what is under it`
- [ ] Nel menu compaiono Mattonelle, Quaderno e la riga Disposizione: Libera, A incastro, Con aria → `recipe: each look is a picture with its name`, `recipe: one tap on an ingredient, and the map changes at once`
- [ ] Anche in Mattonelle e Quaderno le parole si leggono: contrasto almeno 4,5 sui colori che si vedono davvero → `looks: words can be read on the colours that are drawn, tiles too`
- [ ] Zoom e trascinamento restano fluidi con le mattonelle → by hand: su un telefono, mappa vera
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
- [ ] Nel menu la riga "Da chiuso": Si vede dentro, Solo il nome. Pastello parte da Solo il nome, perché resta quello della 0.4.2; gli altri tre da Si vede dentro → `recipe: one tap on an ingredient, and the map changes at once`
- [ ] Le cose stanno come dentro, solo più vicine, senza coprirsi e senza uscire → `glimpse: as they are inside, only closer`
- [ ] Aprendo, ognuna va al suo posto vero senza saltare → `glimpse: opening it, each flies to its place`
- [ ] Il riassunto di uno spazio è piccolo, anche se dentro c'è una nota lunghissima o un disegno enorme → `glimpse: the summary is small, whatever is inside`
- [ ] Uno spazio tolto non lascia niente nel riassunto → `glimpse: one taken away leaves nothing written`
- [ ] Guardare la mappa non chiede niente a Drive → `glimpse: looking at the map asks nothing of Drive`
- [ ] Con 40 spazi la mappa si apre in fretta come nella 0.4 → by hand: su un telefono, mappa vera, prima e dopo

### Passo 5: i fissati

**Fissare e sganciare**

- [ ] Attorno a uno spazio c'è Fissa al posto di Rinomina, e il nome si cambia dal titolo → `pins: pin is around a space, the name is changed from inside`
- [ ] Tre modi: tra le azioni, dalla puntina accanto al titolo, trascinandolo sulla riga → `pins: three ways to pin`
- [ ] La prima volta una riga dice dove è finito e come toglierlo → `pins: the first time it says where it went`
- [ ] Al massimo cinque: il sesto non entra, e lo dice → `pins: five at most`
- [ ] Senza fissati la riga non c'è; compare mentre si trascina uno spazio → `pins: no row until it is needed`
- [ ] Restano dopo aver riaperto l'app e arrivano sull'altro dispositivo, nello stesso ordine → `pins: they stay, one inside another too, without reading it` `pins: they follow me on my other device`
- [ ] Le altre persone non vedono i miei fissati → `pins: nobody else sees them`
- [ ] Tolto uno spazio sparisce il suo tondo, e un solo Annulla riporta tutti e due → `pins: a deleted space takes its circle away`
- [ ] Uno spazio che cambia contenitore resta fissato → `pins: moved elsewhere, it is still pinned`
- [ ] Uno spazio solo da guardare si fissa, e lasciandoci sopra qualcosa non cambia → `pins: a space to look at can be pinned, not changed`
- [ ] Si fissa anche uno spazio dentro un altro, e aprendo la mappa non si legge nessuno spazio per mostrarne il tondo → `pins: they stay, one inside another too, without reading it`
- [ ] Un tondo mostra il colore e le cose più grandi dello spazio, o la sua iniziale se si vede solo il nome → `pins: a circle shows what is in its space`
- [ ] Sulla mappa uno spazio fissato ha una puntina accanto al nome → `pins: a pinned space can be told on the map`
- [ ] Due dispositivi senza rete possono superare i cinque: se ne vedono cinque, nessuno va perso → `pins: more than five from two devices, none is lost`

**I gesti sul tondo**

- [ ] Un tocco entra dove ero rimasto, due tocchi pure → `pins: a tap goes back where I was`
- [ ] Tenere premuto mostra Apri, Insieme, Colora e Sgancia → `pins: holding shows what can be done`
- [ ] Trascinare lungo la riga cambia l'ordine → `pins: dragged along the row, the order changes`
- [ ] Lanciarlo lo sgancia, e lo spazio resta dov'è → `pins: thrown away, only the circle goes`
- [ ] Una cosa o uno spazio lasciati sopra ci entrano; fermandosi sopra si apre → `pins: dropped on a circle, it goes in` `pins: a space dropped on a circle goes in, unless it cannot`
- [ ] Uno spazio lasciato tra due tondi si fissa lì → `pins: a space between two circles is pinned there`
- [ ] Con le mattonelle, quello che è sui tondi non accende anche la riga tra due mattonelle, e la mappa resta com'è → `pins: among the tiles, one goes on the row or on the map, never both`
- [ ] Una riga di testo che compare non copre niente: sotto si può toccare, e con Annulla va via → `pins: the first time it says where it went`

**Con più cose scelte**

- [ ] Lasciate sopra un tondo ci entrano tutte, disposte come erano; uno spazio condiviso resta dov'è → `pins: several dropped on a circle go in`
- [ ] Più spazi lasciati tra due tondi si fissano in fila, finché c'è posto; note e foto tornano dov'erano, e una riga lo dice → `pins: several spaces between two circles are pinned`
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
- [ ] Lo spazio nuovo si apre dal suo tondo e copre quello di prima, che resta fermo sotto → `pins: it opens out of its circle`
- [ ] Un tocco sulla mappa durante il salto agisce già sullo spazio nuovo → `pins: a touch during the jump is already there`
- [ ] Chi ha chiesto meno movimento vede una dissolvenza → `pins: with less movement it only fades`
- [ ] Il salto è fluido e non lampeggia → by hand: su un telefono, dieci salti di fila, in ogni aspetto

### Passo 6: Solo qui, A modo mio, Prendilo

Il posto dà la forma, lo spazio dà la materia: uno spazio con un aspetto suo resta della forma di quelli che ha accanto, ma è fatto della sua carta, dei suoi colori e delle sue lettere. L'aspetto sta nello spazio, quindi lo vedono tutti quelli che ci sono; chi preferisce il proprio lo dice una volta, e vale solo per sé.

**Solo qui**

- [ ] Da dentro uno spazio la matita mostra anche gli aspetti. "Ovunque" cambia la mappa, "Solo qui" solo lo spazio in cui sono e quello che c'è dentro → `here: a look for one space only`
- [ ] Da fuori, anche chiuso, lo spazio ha la sua materia e la forma del posto in cui sta → `here: the place gives the shape, the space what it is made of`
- [ ] Uno spazio dentro un altro ha l'aspetto di quello che lo contiene, finché non ne ha uno suo → `here: what is inside follows`
- [ ] A incastro dentro una mappa libera, e libero dentro una a incastro: dentro riempie lo schermo, e tornando nessuno si è spostato → `here: tiles in a free map, and the other way round`
- [ ] "Ovunque" gli toglie l'aspetto suo; ogni scelta è un solo Annulla → `here: one tap takes it back, and so does undo`
- [ ] Note e nomi si scrivono con le lettere del posto; i tasti restano i miei → `here: one writes with the letters of the place`
- [ ] Con la mappa aperta senza leggere gli spazi, si vede già di che materia sono → `here: it shows without reading the space`
- [ ] Spostato dentro un altro spazio, o fuori, porta con sé il suo aspetto → `here: it goes along when the space is moved`
- [ ] Il menu aperto lascia vedere la mappa, e ogni tasto è di almeno 44 pixel → `here: the menu leaves the map in sight`

**Con altre persone**

- [ ] L'aspetto di uno spazio condiviso si vede uguale da tutti, già dalla mappa → `here: everybody in it sees it, from outside too`
- [ ] "A modo mio" mostra quello spazio con il mio aspetto, solo a me; "Solo qui" torna a quello che ha → `here: my own way, for me only`
- [ ] "Prendilo" lo mette su tutta la mia mappa e lo tiene come "Il mio"; un solo Annulla → `here: taking it`
- [ ] Uno spazio solo da guardare non cambia aspetto; "A modo mio" e "Prendilo" funzionano → `here: a space to look at keeps its look`
- [ ] Un aspetto scritto male, o di una versione più nuova, non rompe niente → `here: a broken look breaks nothing`

### Passo 8: Insieme

Più spazi sullo schermo nello stesso momento, fino a quattro. Ogni riquadro è la mappa, solo più piccola: dentro valgono gli stessi gesti, con lo stesso codice. Ognuno resta nel suo spazio, altrimenti allontanando si finirebbe con quattro copie della stessa mappa.

**Aprire e chiudere**

- [ ] Il tasto in fondo ai tondi apre insieme il posto in cui sono e i fissati, al massimo quattro; di nuovo il tasto, o Esc, e resta solo il riquadro in cui lavoro → `together: the last button opens them all, and closes them`
- [ ] Un tondo trascinato sulla mappa si apre lì accanto, e mentre lo trascino si vede dove; quando sono già quattro prende il posto di uno → `together: a circle dragged onto the map opens there`
- [ ] Un tondo toccato mentre ci sono i riquadri passa al suo, o lo apre: mai due volte lo stesso → `together: never the same place twice`
- [ ] Tenere premuto un tondo mostra anche Insieme → `pins: holding shows what can be done`
- [ ] Su ogni schermo i riquadri non si coprono, stanno tutti dentro, lasciano liberi i tasti, e ogni titolo è alto almeno 44 pixel → `together: everything has its place`

**Dentro un riquadro**

- [ ] Allontanando ci si ferma quando si vede tutto lo spazio, e non se ne esce → `together: one never leaves the space of a pane`
- [ ] Aprendoli, e quando cambiano misura, si vede tutto quello che c'è nello spazio → `together: all there is can be seen`
- [ ] Scrivere, aggiungere, spostare, colorare, cancellare, scegliere più cose e Annulla funzionano come sulla mappa, nel riquadro che tocco → `together: a pane is the map, only smaller`
- [ ] Anche a incastro, e con gli spazi che hanno un aspetto loro → `together: with tiles too`
- [ ] Il riquadro in cui lavoro cresce quando il gesto è finito, mai sotto il dito → `together: the one I work in grows, but not under the finger`
- [ ] Scrivendo su un telefono la nota resta sopra la tastiera, e il menu della matita non copre il riquadro che cambia → `together: writing and choosing a look stay in sight`

**Da un riquadro all'altro**

- [ ] Una cosa, uno spazio o più cose insieme si trascinano da un riquadro all'altro; un solo Annulla → `together: things go from one to the other`
- [ ] Quello che non può andare lì torna dov'era, e una riga dice perché → `together: what cannot go there goes back`

**Il titolo**

- [ ] Dice dove sono; un tocco fa crescere il riquadro, due lo lasciano da solo, la freccia torna indietro di un passo → `together: the title says where I am`
- [ ] Tenere premuto mostra Da solo, Fissa o Sgancia, Chiudi; trascinato su un altro si scambiano, lanciato si chiude → `together: the title is held, dragged and thrown`
- [ ] Uno spazio tolto mentre è in un riquadro chiude il riquadro, e gli altri si allargano → `together: a space that is gone closes its pane`
- [ ] Uno spazio solo da guardare si guarda anche lì, e non cambia → `together: a space to look at stays as it is`

## Deciso prima dei passi

1. **Mappa piena di mattonelle.** Si crea dal +, si sceglie con "Scegli altre". In più contano come vuoto lo spazio tra le mattonelle e il margine attorno.
2. **Maniglia.** Tre misure, a scatti: con misure libere le mattonelle non combaciano. Il proprietario è d'accordo; l'eccezione va in `docs/behaviour.md`.
3. **Un tondo trascinato sulla mappa prima che ci sia Insieme.** Torna al suo posto scivolando, senza perdere niente.
4. **Più cose scelte lasciate tra due tondi.** Gli spazi si fissano, il resto torna dov'era, e una riga lo dice. Un solo Annulla.
5. **Quello che non si può fare** passa da `cannot(perché)`, quello che si rompe da `failed(perché)`; quello che non può restare dov'è scivola indietro.
