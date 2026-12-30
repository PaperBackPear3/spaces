# 043 Un calendario in cui si scrive, e le cose da fare

## Perché

Sul calendario si poteva solo segnare un giorno: niente da scriverci, e da nessuna parte un elenco di cose da fare. La richiesta: "make the calendar work and add it also as a todo task manger/notes".

## Come

- **Una riga** ha le sue parole, se è una nota o una cosa da fare, la spunta, il giorno e il posto nell'ordine. Ognuna di queste cose è un campo a sé, come i segni sul calendario: chi scrive insieme non si cancella niente.
- **Sta sulla scheda dove è stata scritta**, calendario o elenco, e non in un oggetto suo. Così la segue ovunque, anche quando la sposta, la copia o la butta la 0.8.0, che delle righe non sa niente.
- **È scritta una volta sola.** Il calendario mostra anche le righe con un giorno delle altre schede dello stesso spazio, e la spunta torna sulla scheda da cui vengono.
- **Chi c'è, o chi lo fa,** è un modo solo per le due cose: ogni persona su ogni riga è un campo a sé, `with_<riga>_<persona>`. Chi si aggiunge nello stesso momento di un altro non lo cancella.
- **"Ci sono" su tutto il giorno resta** e serve a un'altra cosa: trovare un giorno che vada bene a tutti. È una parola accanto alla data, mentre la persona di una riga è un cerchio in fondo alla riga.
- **Come si leggono le righe** sta in `src/content/lines.ts`, senza niente di quello che si vede: la usa anche la pagina delle cose di tutti gli spazi (046).
- **Un foglio solo per scrivere**, lo stesso per un giorno e per un elenco. Con il dito sta sopra la tastiera, con il mouse di lato, e si chiude con Fatto.

## Criteri

Primo passo:

- [ ] Un tocco su un giorno lo apre, e la tastiera resta chiusa finché non si scrive → `days: one tap opens a day, and the keyboard waits`
- [ ] Si scrive una riga, Invio, la successiva: sono su quel giorno, e un solo Annulla toglie l'ultima → `days: written, Enter, and the next one`
- [ ] Una riga di un giorno è una nota o una cosa da fare → `days: a note, or something to do`
- [ ] "Ci sono" è dentro il giorno. I segni di prima restano e si contano → `days: my mark is inside the day, and those already there count`
- [ ] Un tocco su un altro giorno passa a quello; uno sul vuoto, Esc o Fatto chiudono → `days: from one day to another, and out`
- [ ] "Da fare" si aggiunge con due tocchi e si scrive subito → `to do: two taps and you write`
- [ ] Un tocco sul cerchio la spunta, e va in fondo, pallida → `to do: one tap ticks it, and it goes to the bottom`
- [ ] Il foglio sta sullo schermo con il calendario in vista, e i tasti sono almeno 44 pixel → `days: the sheet leaves the calendar in sight @layout`

Poi:

- [ ] Il mese dice quali giorni hanno qualcosa e, da vicino, le prime parole → prova di unità `days: the month says what is on each day, and from close the first words`
- [ ] Una riga si corregge e si elimina; vuota, se ne va → `to do: a line is changed, or taken away`
- [ ] Le righe si mettono in ordine trascinandole → `to do: put in order by dragging`
- [ ] A una riga si dà un giorno, con due tocchi se è oggi o domani, e si toglie → `to do: a line gets a day`
- [ ] Una riga scritta su un calendario cambia giorno e non resta mai senza → `days: moved to another day, and never left without one`
- [ ] Una riga con un giorno è sui calendari dello stesso spazio, e la spunta è una sola → `days: a line of a list is on its day, and a tick is one`
- [ ] Passato il giorno e non fatta, si vede senza parole, sull'elenco e sul mese → `days: late is seen, and only until it is done`
- [ ] Un tocco sul mio cerchio mi mette su una riga o mi toglie, due danno la riga a un altro, e si annulla. Dove sono solo non ci sono cerchi → `days: who is on a line, me with one tap`, `to do: a line gets a day`
- [ ] Le righe in cui ci sono si distinguono dalle altre senza parole → prova di unità `to do: the card says who, by when, what is late and what is mine`
- [ ] Chi non è più nello spazio resta sulle righe in cui era, e non viene più proposto → `days: who has left stays on the lines they were on`
- [ ] Due persone insieme non perdono niente: si aggiungono alla stessa riga, una la dà mentre l'altra la spunta, una cambia il giorno mentre l'altra scrive, una riordina mentre l'altra aggiunge → `days: two people at once lose nothing`
- [ ] Le modifiche degli altri non chiudono la tastiera a chi scrive → `days: one writes while the other changes the rest`
- [ ] Una scheda nuova non copre né le altre schede né il bordo di uno spazio, anche su un telefono largo 412 → `to do: a new card covers nothing`
- [ ] Un documento di adesso è buono per la 0.8.0, e quello che lei ci fa non perde niente → a mano, con le due versioni sullo stesso Drive finto
- [ ] Righe lunghissime, date inventate e migliaia di righe non fermano niente → prova di unità `lines: whatever is written by others stops nothing`
- [ ] Un elenco pieno lo dice, e non perde niente → `to do: a full list says so, and loses nothing`
- [ ] Nel dump è lo stesso elenco → `to do: in the dump it is the same list`
- [ ] Chi guarda da un link legge i giorni e non li cambia → `days: from a link one reads and changes nothing`
- [ ] C'è in ogni aspetto e visto da fuori → `days: drawn in every look, and from outside`
- [ ] Con la tastiera si fa tutto → `days: with the keyboard`
- [ ] Una riga aperta sta nel foglio, con il mese intero, su ogni schermo → `days: an open line stays in the sheet @layout`
- [ ] Muovere una mappa piena di elenchi e calendari costa come prima → `npm run measure`, prima e dopo
- [ ] Si scrive bene su un telefono vero, con la sua tastiera → by hand: iPhone e Android

## Prove che cambiano

Dicevano che un tocco segna il giorno, e adesso lo apre: `calendar: two taps to add it, one to mark a day` (ora `…one to open a day, one to mark it`), `leaving: who comes next plays and marks as themselves…`, `leaving: who marks a day as soon as the page opens…`, e quelle di unità del calendario sui segni. `twice: two taps on an empty spot…` e `twice: the settings say…` e `one way: paste is in the menu only where it pastes` contano le voci del menu: ce n'è una in più.

## Fuori

Promemoria e notifiche, che vogliono un server che le mandi. Orari, cose che si ripetono, Google Calendar, una pagina con le cose da fare di tutti gli spazi (è la 046). La strada resta aperta: un orario o una ripetizione sono un altro campo della riga.

## Righe per le note della versione

- it: "Sul calendario ora si scrive: tocca un giorno e aggiungi una nota o una cosa da fare."
- it: "Nuova scheda Da fare: un elenco da spuntare, con un giorno e chi lo fa. Quello che ha un giorno è anche sul calendario."
- it: "Negli spazi condivisi, un tocco sul tuo cerchio e ci sei anche tu."
- en: "You can write on the calendar: tap a day and add a note or something to do."
- en: "A new To do card: a list to tick, with a day and who does it. What has a day is on the calendar too."
- en: "In shared spaces, one tap on your circle and you're in as well."
