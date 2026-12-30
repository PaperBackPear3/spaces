# 042 Come funziona, facendolo

## Perché

La pagina della 040 è un elenco di disegni da scorrere: si guarda, e poi sulla mappa vera si ricomincia da capo. Chi l'ha vista ha chiesto esempi da fare, uno alla volta, come in una guida vera.

Così "Come funziona" diventa una mappa per provare: una cosa da fare, detta in poche parole, un dito che mostra dove, la persona la fa, succede davvero, e arriva la prossima. È l'app vera, con i suoi gesti e i suoi tasti, quindi insegna quello che è vero e non resta indietro quando una schermata cambia. Sostituisce la pagina della 040.

## Come

- **Una pagina sua, come la mappa di esempio** (`?learn`): l'app ha un solo archivio, aperto quando la pagina si carica, quindi una mappa per provare non può stare accanto a quella della persona nella stessa pagina. Sta in memoria: della mappa della persona non si legge e non si scrive niente.
- **Non un riquadro sopra l'app:** su un telefono il foglio su cui si scrive un nome si appoggia alla tastiera, e in un riquadro la tastiera non si sa dov'è.
- **Ogni passo ha la sua scena**, quella che i passi prima avrebbero lasciato. Chi lo fa va avanti da dove è arrivato lui; chi lo salta, o torna indietro, trova la scena fatta.

## Criteri

### La mappa per provare

- [ ] È l'app vera su una mappa vuota in memoria: quello che si fa lì non si ritrova sulla propria mappa, e niente viene scritto sul dispositivo o mandato fuori → `learn: a map to practise on, and nothing of it is kept`
- [ ] La mappa della persona non viene toccata: uscendo la si ritrova com'era, con quello che si stava scrivendo già salvato → `learn: my own map is as I left it`
- [ ] Si arriva dagli stessi due posti di prima, "Come funziona" sulla mappa vuota e nelle impostazioni (anche della mappa di esempio), con un tocco. Non si apre da sola, e da lì dentro non ci si rientra → `learn: one tap from the empty map and from the settings`
- [ ] Il tasto sulla mappa c'è solo finché è vuota → `learn: the button is only on an empty map`
- [ ] Con un archivio collegato compare solo dopo il primo giro, come "Entra in uno spazio condiviso"; i due tasti non si coprono, e nessuno dei due si sposta quando arriva l'altro → `learn: with a storage connected the button waits for the first round`
- [ ] Si scarica solo quando si apre, e dalla seconda volta funziona senza rete → `learn: loaded only when opened, and it works offline`

### Un passo alla volta

- [ ] Sullo schermo c'è una cosa sola da fare, in una riga di poche parole, e i pallini dicono a che punto si è. Solo l'ultimo passo, che dice il nome dell'archivio, può prenderne due → `learn: one thing to do, in one line`, `learn: it fits every screen`
- [ ] Un dito mostra dove e come: fermo dove si tiene premuto, un colpo dove si tocca. Non prende i tocchi, e sparisce mentre la persona ha il dito sullo schermo → `learn: a finger shows where, and never takes a touch`
- [ ] Fatta la cosa, succede davvero e arriva il passo dopo, da dove la persona è arrivata → `learn: done by hand, the next one comes`
- [ ] "Avanti" passa al passo dopo senza farlo, la freccia torna a quello prima, e ogni volta la scena è quella giusta → `learn: next and back always find the right scene`
- [ ] Chi fa un'altra cosa non rompe niente e non viene ripreso: il dito lo mostra di nuovo. Se la scena non c'è più, torna → `learn: doing something else breaks nothing`
- [ ] Facendo ogni volta quello che il dito mostra, e nient'altro, si arriva in fondo: dodici gesti → `learn: following the finger goes all the way`
- [ ] Creare uno spazio: tenere premuto un punto vuoto → `learn: making a space`
- [ ] Dargli un nome: il titolo, e si scrive. Con il dito, sul foglio sopra la tastiera → `learn: giving it a name`
- [ ] Uscire e rientrare → `learn: going out and in`
- [ ] Aggiungere una nota con il + → `learn: adding a note`
- [ ] Spostarla → `learn: moving it`
- [ ] Lanciarla via, e riprenderla con Annulla → `learn: throwing it away, and undo`
- [ ] Colorare con la matita → `learn: colouring with the pencil`
- [ ] Dove si può collegare un archivio, l'ultimo passo mostra dove si fa, con il suo nome, senza farlo: non c'è niente da aspettare, e "Fatto" esce → `learn: keeping and sharing are shown only where a storage can be connected`
- [ ] Dove non si può collegare niente quel passo non c'è, e l'ultimo è colorare → by hand: nella versione per Claude (`npm run artifact`), che è costruita senza archivi

### Il piccolo premio

- [ ] Quando l'app vede la cosa fatta, un segno di gioia piccolissimo dove era il dito: qualche puntino dei pastelli dell'aspetto in uso che si apre e svanisce in meno di un secondo, mentre il pallino del passo si riempie con un rimbalzo. Non prende i tocchi, lascia libero il mezzo, non fa aspettare il passo dopo → `learn: a little joy for a thing really done`
- [ ] Mai con "Avanti", né per il passo che si guarda soltanto: solo per quello che si è fatto davvero. All'ultima cosa da fare un po' di più, una volta. Niente suoni, parole o punti → `learn: no joy for going on without doing, and more of it at the end`
- [ ] Con "riduci movimento" il pallino si riempie, e basta → `learn: nothing moves for who asked for less motion`

### Uscire

- [ ] La X è sempre in vista ed esce con un tocco. Esc esce quando non c'è altro da chiudere, e all'ultimo passo esce anche "Fatto" → `learn: the X, Esc and Back leave`
- [ ] Con la X, Esc, "Fatto" e il tasto Indietro del telefono si torna dove si era: sulla mappa, o nelle impostazioni se si veniva da lì; dalla mappa di esempio, alla mappa di esempio → `learn: leaving goes back where one was`

### Per tutti, su ogni schermo

- [ ] Su telefono, flip, fold, tablet e computer: la riga non è tagliata, i tasti sono almeno di 44 pixel, niente copre il titolo, la matita, il profilo o i tasti in basso → `learn: it fits every screen`
- [ ] In italiano e in inglese, nella lingua in uso → `learn: in the language in use`
- [ ] Con "riduci movimento" il dito sta fermo dove si tocca; dove c'è da trascinare o lanciare, un cerchio tratteggiato dice verso dove → `learn: nothing moves for who asked for less motion`
- [ ] Con la tastiera si va avanti, indietro e fuori; chi usa uno screen reader sente la cosa da fare quando cambia, e a che passo è → `learn: with a keyboard, and said aloud`
- [ ] Su un telefono vero, Android e iPhone: i passi si fanno con il dito, la tastiera non copre la riga, il tasto Indietro esce → by hand
- [ ] Nella versione per Claude (`npm run artifact`): si apre e si esce → by hand: lì una pagina potrebbe non poterne caricare un'altra

### Quello che non serve più

- [ ] La pagina di disegni della 040 non c'è più: né il codice, né le sue parole, né le sue prove → `tests/unit/languages.test.ts`, e non resta nessuna prova `guide:`

## Decisioni

- **I passi sono otto, sette da fare:** creare uno spazio, dargli un nome, uscire e rientrare, una nota con il +, spostarla, lanciarla via e riprenderla, colorare; poi, dove c'è un archivio, dove si collega. In quest'ordine ognuno comincia da dove finisce quello prima.
- **La guida guarda soltanto.** Cinque volte al secondo legge della mappa quello che leggono anche le prove, e da lì capisce se la cosa è fatta e dove mostrarla. Non fa niente al posto della persona: quello che succede è l'app. Così non può insegnare una cosa che non è più vera.
- **"Avanti" e la freccia caricano la pagina di quel passo.** Costa un attimo, ma la scena è sempre quella giusta, senza una seconda strada per fare e disfare ogni cosa.
- **Per tornare dove si era si torna indietro di una pagina:** l'app di prima è lì com'era. Se chi la apriva era nelle impostazioni, le ritrova aperte anche quando il browser la carica di nuovo.
- **Niente resta scritto sul dispositivo e niente esce:** `docs/privacy.md` non cambia.

## Fuori

- Fissare gli spazi, più spazi insieme, i giochi, il dump: si scoprono usando.
- Ricordare a che passo si era: chi esce e rientra ricomincia dal primo.
- Farla partire da sola alla prima apertura.

## Per il rilascio

- it: "«Come funziona» ora si fa: una mappa per provare, un passo alla volta, con un dito che mostra dove toccare" · en: "“How it works” is now something you do: a map to practise on, one step at a time, with a finger that shows where to tap"
