# 046 Le cose da fare di tutti gli spazi, a portata di mano

## Perché

Le cose da fare e i giorni stanno ognuno nel suo spazio: per sapere che cosa c'è oggi bisogna ricordarsi dove guardare. La richiesta: "prendere per ogni spazio info tipo calendari, todo e cose che possono essere separate e poterci accedere da fuori, tipo un bottone fluttuante, un menù piccolo dove vedo tutte quelle cose con un rimando allo spazio specifico, e se clicco mi zoomma su lì".

## Come

- **Un bottone sotto il profilo**, con un numero: quello che aspetta me, in ritardo o per oggi. In basso ci sono già Annulla, i fissati e tre bottoni; lì è libero su tutti gli schermi. Se non c'è niente da mostrare non c'è nemmeno lui.
- **Un pannello piccolo sulla mappa**, "Agenda": in ritardo, oggi, i prossimi giorni, senza giorno. È una pagina, quindi si chiude con la X.
- **Mio** è quello su cui ci sono io, e quello su cui non c'è nessuno. Il resto è dietro "Di tutti". Il numero però conta quello di nessuno solo negli spazi dove sono da solo: in un gruppo non scenderebbe mai.
- **"Solo per me"** è un colore e un aspetto: non nasconde niente, nemmeno qui.
- **Ogni tipo di contenuto dice da sé che cosa ha da mostrare**, con una parte in più di `src/ports/content.ts`. Il pannello non ne conosce nessuno per nome: i giochi in cui tocca a me ci sono arrivati senza toccarlo.
- **Gli spazi chiusi non si aprono per saperlo.** Di ognuno resta sul dispositivo un elenco breve, rifatto quando lo spazio cambia. Uno mai letto si legge una volta sola, quando non si muove niente da due secondi.

## Criteri

- [ ] Il bottone c'è se c'è qualcosa, dentro e fuori dagli spazi, e il numero dice quante cose aspettano me entro oggi → `agenda: the button is there when there is something, with how much is for today`
- [ ] Lasciata aperta una notte, il giorno dopo conta giusto → `agenda: left open for a night, it knows it is another day`
- [ ] Prima in ritardo, poi oggi, i prossimi giorni e quelle senza giorno → `agenda: late, today, the next days, and what has no day`
- [ ] Prima le mie; con un tocco quelle di tutti, con chi c'è sopra → `agenda: mine first, and those of everybody with one tap`
- [ ] Si spunta lì, la riga resta dov'era, e Annulla la riporta → `agenda: ticked right there, and undone`
- [ ] Due tocchi e la mappa è su quella scheda, che si legge e per un momento si distingue dalle altre → `agenda: a tap on a row goes to that thing @layout`
- [ ] Di un calendario si apre anche il giorno, e la scheda resta in vista → `agenda: on a calendar the day opens too @layout`
- [ ] Il mese è quello giusto, solo su questo schermo → `agenda: a calendar turns to the right month, only here`
- [ ] Da dentro uno spazio a dentro un altro, e da lì si esce come sempre → `agenda: from inside one space to inside another`
- [ ] Un gioco in cui tocca a me c'è, e dopo la mossa non c'è più → `agenda: a game that waits for me`
- [ ] Degli spazi chiusi si sa senza leggerli → `agenda: the closed spaces are known without reading them`
- [ ] Quello che è stato buttato, che sta nel dump o in uno spazio che non ho più non c'è; di uno spazio solo da guardare c'è, tra quelle di tutti, e non si spunta → `agenda: what is there and what is not`
- [ ] La chiave di uno spazio condiviso non si mostra e non si tiene da parte → `agenda: what is there and what is not`, prova di unità
- [ ] Chi arriva dopo sullo stesso dispositivo non vede mai le cose di chi c'era prima, nemmeno per un momento: né uscendo, né collegando un altro account, né se il browser ha buttato i documenti → `agenda: who comes next never sees what was of somebody else`
- [ ] Quello che è finito non si tiene, anche se il calendario è lì da anni → prova di unità
- [ ] Quello che hanno scritto altri resta testo, e non ferma niente → `agenda: what others have written is only words`, prova di unità
- [ ] Con più riquadri aperti va in quello giusto → `agenda: with several panes open`
- [ ] Si chiude con la X, con Esc e toccando la mappa → `agenda: three ways out`
- [ ] Con la tastiera si fa tutto → `agenda: with the keyboard`
- [ ] Sta su ogni schermo, con la mappa in vista e tasti di almeno 44 pixel → `agenda: it fits every screen @layout`
- [ ] Aprire l'app e muovere la mappa costa come prima, con 30 spazi e 1.000 righe → misurato prima e dopo
- [ ] Si capisce che cos'è, su un telefono vero → by hand: iPhone e Android

## Misure

Schermo da telefono, processore rallentato quattro volte, 30 spazi e 1.020 righe. Ogni valore è la mediana di sette aperture; prima e dopo si sono alternati.

| | Prima | Dopo |
|---|---|---|
| App pronta | 260-317 ms | 280-312 ms |
| Il nostro codice per fotogramma mentre si pizzica, il 5% più lento | 4,8-6,7 ms | 5,3-6,3 ms |
| Aprire il pannello | | 26-32 ms |

Aprire l'app costa in media circa 8 ms in più, meno della differenza tra un giro e l'altro. L'elenco tenuto da parte è di circa 150.000 caratteri.

## Fuori

- **Una riga oltre la quattordicesima di un elenco**: si arriva sulla scheda, dove sta dietro "+n".
- **I "Ci sono" da soli**, senza niente di scritto: su un calendario dove si cerca una data sarebbero decine.
- **Il dump**: non è in nessuno spazio, ed è già a un tocco.
- **Il fatto che "Di tutti" resti scelto** la volta dopo.
- Cercare, filtrare, promemoria.

## Per il rilascio

- it: "Le cose da fare e i giorni di tutti i tuoi spazi, in un tocco: sotto il profilo c'è l'agenda, e da lì si va dritti alla scheda."
- en: "What to do and what is coming, from all your spaces, in one tap: the agenda is under your profile, and takes you straight to the card."
