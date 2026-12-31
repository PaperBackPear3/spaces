# Come si comporta ogni cosa

L'elenco di tutti i gesti, su ogni cosa e in ogni pagina. Serve a controllare: prima di aggiungere qualcosa si guarda qui, e se un gesto fa una cosa diversa dalla regola è un errore, oppure va scritto tra le eccezioni con il motivo.

Segni: **✓** è così oggi nell'app. **0.5** è deciso o proposto per la 0.5 e non c'è ancora. Tra parentesi quadre la prova che lo controlla: `tests/unit/behaviour.test.ts` verifica che esista davvero, e `tests/unit/names.test.ts` che le azioni si chiamino come nell'app.

## Le regole, valide ovunque

| Gesto | Cosa fa, sempre |
|---|---|
| **Un tocco** | La usa: uno spazio si apre, il giorno di un calendario anche. Se non c'è niente da usare, mostra le azioni attorno |
| **Due tocchi** | La prima delle sue azioni |
| **Tieni premuto**, o tasto destro | Le azioni attorno: quattro, cinque per uno spazio che si può condividere e per una foto o un disegno storti. La prima è la principale, l'ultima la toglie |
| **Trascina** (con il dito dopo aver tenuto premuto, con il mouse subito) | La sposta |
| **Lasciala sopra** qualcosa | Ci entra. Fermandosi sopra senza lasciare, si apre |
| **Fermati sul bordo** mentre trascini | La vista si allarga allo spazio che contiene, e restando lì sale ancora. Vicino a qualcosa, prima scorre |
| **Lancia** fuori dallo schermo | La toglie |
| **Maniglia**, o due dita su quella scelta | La ingrandisce. Foto e disegni ruotano anche |
| **Trascina il vuoto**, pizzica, rotella | Muove la mappa, avvicina e allontana |
| **Annulla** | Riporta indietro l'ultima modifica, per 30 secondi |
| **Esc** | Un passo indietro: chiude quello che è aperto, poi esce dallo spazio |
| **La X** in alto a destra | Chiude una pagina: dump, profilo, agenda, file aperto. È sempre in vista |
| **Fatto** | Chiude uno strumento: disegno, la propria forma, scrittura, la matita, scelta di più cose, invito |

- ✓ [one way: a page has the X] [one way: a tool has its Done]

**Il cestino e il rosso** ci sono solo per quello che si elimina davvero. Togliere dalla mia mappa uno spazio condiviso, che agli altri resta, ha un'icona sua [one way: the bin and the red are only for what is deleted].

**Quando non si può.** Una scheda chiara dice "Non si può" e sotto il motivo, con il nome di quello che si stava spostando. Se ci si ferma sopra il posto sbagliato lo dice prima di lasciare. Quello che non può stare lì torna piano dov'era. Se invece qualcosa si è rotto, il titolo è "Non ha funzionato" [no: a shared space over another one says why, before and after] [no: what breaks says so].

Due conseguenze:
- Niente si muove da sotto il dito: se qualcosa deve cambiare misura o posto, aspetta la fine del gesto.
- "Togliere" non chiede conferma, perché si può annullare.

## Le cose sulla mappa

| Cosa | Un tocco | Due tocchi | Azioni attorno, in ordine |
|---|---|---|---|
| **Spazio** | Entra | Entra | Apri · Fissa (se lo è già: Sgancia) · Modifica · Condividi · Elimina (se è condiviso, o solo da guardare: Togli) |
| **Nota** | Azioni | Scrive | Scrivi · Modifica · Copia · Elimina |
| **Link** | Azioni | Apre il sito | Apri · Copia · Modifica · Elimina |
| **Foto** | Azioni. Se è ancora da chiedere, la chiede | Zoom | Zoom · Scarica · Modifica · Elimina |
| **Disegno** | Azioni | Zoom | Zoom · Modifica · Elimina |
| **File** | Azioni | Lo apre a tutto schermo. Se non si sa leggere, lo scarica | Apri (se si sa leggere) · Scarica · Modifica · Elimina |
| **File grande**, sopra i 10 MB | Azioni | Apre la pagina di Drive dove sta | Apri · Modifica · Elimina |
| **Gioco** | Azioni. Dopo **Gioca**, fa la mossa | Gioca | Gioca · Rigioca · Modifica · Elimina |
| **Calendario** | Apre il giorno. Se è piccolo, prima si avvicina | Apre il giorno | Oggi · Modifica · Elimina |
| **Da fare** | Sul cerchio, spunta la riga. Altrove, azioni | Scrive | Scrivi · Copia · Modifica · Elimina |

**Condividi** c'è solo sugli spazi della mappa, con Drive collegabile: quelli dentro seguono lo spazio che li contiene [share: also from around a space of the map].

Su foto e disegni storti compare anche **Allinea**, prima di Elimina.

**Modifica** apre il pannello della matita su quella cosa: colore e aspetto. Vedi [La matita](#mattonelle-e-aspetti).

- ✓ Azioni e ordine [same: every kind of thing, its choices in order]
- ✓ Due tocchi [same: two taps do the first choice] [same: two taps are two also when the page is late]
- ✓ Tieni premuto e tocco danno le stesse azioni [around: holding does the same, and nothing moves] [around: with a mouse, drag at once and right click]
- ✓ Trascina, anche dentro e fuori da uno spazio [move: into an inner space, one gesture] [move: outside, stopping on the title, one gesture] [move space: into another one, with everything inside]
- ✓ Lancia [throw: a thing thrown away is deleted] [throw: a space too]
- ✓ Maniglia e due dita [same: everything can be made bigger, only pictures turn] [shape: two fingers on a picture just touched]
- ✓ Annulla [same: undo brings back every kind of change]
- ✓ Attorno a uno spazio **Fissa** ha preso il posto di Rinomina: il nome si cambia toccando il titolo, da dentro [pins: pin is around a space, the name is changed from inside]

## Scrivere sulla mappa

Una nota, o il nome di uno spazio.

| Dove | Come si scrive |
|---|---|
| **Con il dito** | Su un foglio attaccato alla tastiera: sempre lì, con lettere sempre grandi uguali. È della carta di quello che si scrive, che sulla mappa è contornato e cambia intanto. Cresce fino a cinque righe, poi scorre |
| **Con il mouse** | Nella nota stessa, e il nome nel titolo |

Si finisce con **Fatto**, con Esc o toccando fuori: quello che si tocca fa quello che fa sempre. In un nome finisce anche Invio. Un solo Annulla riporta tutto com'era.

La mappa non si avvicina e non si allontana. Si sposta solo se la nota finirebbe sotto il foglio, e alla fine torna dov'era. Se la nota è più alta del posto che c'è, se ne vede la fine [writing: of a long note one sees the end].

- ✓ [writing: just above the keyboard, the same place and size at any zoom] [writing: it stays on the keyboard, whatever that does] [writing: it grows with the words, up to a limit]
- ✓ [writing: the note changes on the map, outlined and in sight] [writing: the map stays where it was] [writing: one way to finish, and the usual ones]
- ✓ [writing: the name of a space, on the same sheet] [writing: in a pane too] [writing: with a mouse, in place]

## Più cose insieme

Da una cosa selezionata, **Scegline altre** in basso. Da lì in poi:

| Gesto | Cosa fa |
|---|---|
| Un tocco su una cosa o su uno spazio chiuso | La sceglie, o la toglie dalla scelta |
| Trascina una di loro | Si muovono tutte, disposte come erano. Lanciarle le elimina |
| Tieni premuto il vuoto e trascina | Un riquadro: sceglie quello che c'è dentro |
| **Modifica** | Colore e aspetto di tutte, con un solo Annulla. Si offre solo quello che accettano tutte |
| **Sposta** | Le prende in mano: un tocco dove si vogliono |
| **Spazio** | Le mette in uno spazio nuovo, lì dove erano |
| **Elimina** (se sono tutti spazi condivisi: **Togli**) | Le toglie |
| **Fatto**, un tocco sul vuoto, o Esc | Lascia perdere la scelta |

Muovere la mappa ed entrare e uscire dagli spazi non perde la scelta. Un solo Annulla riporta tutto. Con il mouse bastano Maiusc e clic, o Maiusc e trascina per il riquadro; Ctrl o Cmd + A sceglie tutto quello che c'è nello spazio.

- ✓ [many: chosen one by one, with a finger too] [many: from different spaces] [many: with a mouse, shift adds and draws a frame]
- ✓ [many: dragged together, they keep their places] [many: picked up and put down with a tap] [many: into a new space] [many: deleted together, and undone together]
- ✓ [many: let go of the choice] [many: a shared space stays, the rest goes]
- ✓ La vista segue chi trascina [drag out: resting on the edge goes up, as many levels as one likes] [drag out: a space too]

## Un punto vuoto

| Gesto | Cosa fa |
|---|---|
| Un tocco | Chiude quello che è aperto |
| Due tocchi | Apre il menu lì, con Incolla, che incolla in quel punto. Si cambia nelle impostazioni |
| Tieni premuto | Crea uno spazio lì. Si cambia nelle impostazioni |
| Tasto destro | Apre il menu lì |

- ✓ [one way: paste is in the menu only where it pastes] [twice: two taps on an empty spot open the menu there] [twice: the settings say what it does] [new space: holding an empty spot, one gesture] [hold: the same as two taps, when chosen on purpose]

## I bottoni sulla mappa

| Bottone | Un tocco | Altri gesti |
|---|---|---|
| **+** | Apre il menu, senza Incolla: è lì accanto | Tieni premuto e scivola su una voce: la sceglie |
| **Dump** | Apre la pagina | Una cosa lasciata sopra ci entra |
| **Titolo** dello spazio in cui sei | Cambia il nome | Una cosa tenuta ferma sopra esce dallo spazio |
| **Freccia** accanto al titolo | Esce | |
| **Matita** | Modifica quello che è scelto o, se non è scelto niente, il posto in cui sei: vedi [La matita](#mattonelle-e-aspetti) | |
| **Condividi** | Un campo per l'email: Invio manda l'invito, per modificare. "Copia il link" lascia solo guardare | "Disattiva il link", se è aperto |
| **Profilo** | Impostazioni | |
| **Agenda**, sotto il profilo, quando c'è qualcosa | Apre le cose da fare e i giorni di tutti gli spazi. Il numero dice quante aspettano me, in ritardo o per oggi | |
| **Entra in uno spazio condiviso**, sulla mappa vuota di chi è collegato, e nelle impostazioni | Si scelgono i file dello spazio tra quelli condivisi da altri, e si entra | |
| **Come funziona**, sulla mappa vuota, in mezzo, e nelle impostazioni | Apre la mappa per provare, dove si impara facendo: una pagina sua, come la mappa di esempio | |

- ✓ [new space: sliding from the +, one gesture] [dump: dropped on its button, a thing goes in] [name: one tap on the title and you write] [map: the profile is always in sight, at any depth]
- L'invito si chiude con Fatto, toccando la mappa, con Esc o toccando di nuovo Condividi [invite by email: a wrong address is said at once]
- ✓ "Come funziona" non si apre da sola. Sta sulla mappa finché è vuota, appena sopra "Entra in uno spazio condiviso", e nessuno dei due si sposta quando arriva l'altro. Con un archivio collegato aspetta il primo giro, come quello [learn: one tap from the empty map and from the settings] [learn: the button is only on an empty map] [learn: with a storage connected the button waits for the first round]
- Chi è invitato entra anche senza il link [invite: found from the empty map, with no link] [invite: found from the settings, also before connecting]. Si sceglie una cosa sola, con il nome dello spazio [invite: one thing to choose]. Chi chiude la finestra senza scegliere riprova da lì [invite: nothing ticked, one goes on from there]
- **Le foto degli altri si chiedono una volta per spazio.** Al loro posto c'è "Mostra foto": un tocco apre la scelta di quel file, e arrivano tutte. Senza foto il tasto non c'è [invite: photos are asked for once, and only if there are any]. Chi le aveva già non vede niente di nuovo [invite: who was in has the photos already]
- Prima di averle chieste, chi scrive nello spazio non le tocca. Al posto di "Foto o file" il + dice "Mostra foto". Un file trascinato o incollato aspetta quella scelta, e uno spazio con foto non ancora viste non si porta altrove [invite: without the photos nothing of them is lost]
- Su Drive è tutto nella cartella "spaces" [folder: everything is in one place], anche quello che c'era prima, se è solo mio: quello che altri possono già aprire resta dov'è [folder: what was there moves in, also after a stop]. Chi è invitato vede solo il suo spazio [folder: sharing one space shows only that one], chi c'era resta [folder: who was in stays in], e la cartella si può spostare o rinominare [folder: moved by hand it is still found]
- Un invito a un altro file per uno spazio che si ha già viene rifiutato: lo si dice, non cambia niente e non viene riproposto [invite: to another file for a space I am in, it is refused and nothing changes]
- **0.5** Il titolo è lo spazio in cui sei, quindi tenendolo premuto mostra le azioni di quello spazio. Oggi non fa niente.

**Uno spazio visto da un link.** Si apre da solo e resta sulla mia mappa. Dentro posso muovermi, avvicinarmi, aprire e copiare. Tutto il resto non c'è, o dice "Qui puoi solo guardare" [open link: looking changes nothing]. Sulla mia mappa lo sposto, lo coloro solo per me e lo tolgo. Se il link viene chiuso resta l'ultima copia [open link: closed, nobody new comes in].

**Chi c'è adesso.** In uno spazio condiviso, sotto il titolo si legge il nome di chi altro è lì. È solo da leggere: non risponde ai gesti.

- ✓ [here: in a shared space it says who else is there, elsewhere nobody]

**Quello che fanno gli altri.** Se siamo nello stesso spazio nello stesso momento, con il [server](server.md), una nota o una mossa dell'altra persona compare quasi subito, anche mentre la sta ancora scrivendo. Le foto e i file compaiono quando sono caricati, e la prima modifica dopo che qualcuno è entrato o è stato tolto può metterci qualche secondo. Senza il server, o con più riquadri aperti, in una ventina [live: a note, and what is changed in it] [live: what one does is seen before it is saved, and the server cannot read it] [live: with a server of before everything goes on as before].

**Giocare.** Un gioco si prende e si sposta come tutto il resto, senza fare mosse per sbaglio. Con **Gioca** i tocchi diventano mosse, e un bordo lo mostra; finisce toccando altrove, aprendo la matita, con Esc o uscendo. Appena aggiunto, o dopo Rigioca, si gioca subito [games: a tap picks it up, and only Play makes taps into moves].

**Una partita in due.** Ognuno gioca il suo segno, e tocca a uno alla volta. Il segno è di chi fa la prima mossa con quello. Senza rete non si gioca al posto dell'altra persona [live: a match between two people, one move after the other].

**Le mani degli altri.** Con il [server](server.md) si vede anche la mano di chi è lì, con il suo colore e il suo nome, dove sta indicando nello spazio. Non prende mai un tocco: si tocca quello che c'è sotto. Ferma per dieci secondi sfuma. Con più riquadri aperti le mani non ci sono, come il nome di chi c'è. Chi guarda da un link non ha una mano e non vede quelle degli altri. Senza server resta solo il nome.

- ✓ [hands: each sees the hand of the other move, with the name] [hands: a hand takes no tap, goes with the map and fades when still] [hands: nothing leaves while alone, hidden or only looking] [hands: with several panes there are none, and nothing leaves]

## Le pagine

**Agenda**

Le cose da fare e i giorni di tutti gli spazi, in un pannello piccolo sulla mappa: in ritardo, oggi, i prossimi giorni, senza giorno. Di ognuna si legge che cos'è, quando, chi c'è sopra e in quale spazio sta. Anche un gioco in cui tocca a me.

| Gesto | Cosa fa |
|---|---|
| Un tocco su una riga | Chiude l'agenda e va a quella scheda, che per un momento ha il bordo acceso. Di un calendario si apre anche il giorno, e il mese si gira solo qui |
| Un tocco sul cerchio | La spunta, o toglie la spunta. Resta dov'è finché non si chiude, e Annulla la riporta |
| **Di tutti** | Mostra anche quelle degli altri. Un altro tocco, e tornano solo le mie |
| La X, Esc, un tocco sulla mappa, o di nuovo il bottone | La chiude |

- **Le mie** sono quelle su cui ci sono io e quelle su cui non c'è nessuno. Se non ce ne sono, si vedono quelle di tutti. Il numero conta solo quelle su cui ci sono io e, negli spazi dove sono da solo, quelle di nessuno: altrimenti in un gruppo non scenderebbe mai.
- Non ci sono: le cose già fatte, quelle eliminate, il dump, gli spazi che non ho più, i "Ci sono" senza niente di scritto. Una nota su un giorno passato è finita: in ritardo è solo una cosa da fare.
- Di uno spazio che posso solo guardare si vedono in "Di tutti", non contano nel numero e non si spuntano.
- ✓ [agenda: the button is there when there is something, with how much is for today] [agenda: on a map with nothing to do there is no button] [agenda: left open for a night, it knows it is another day] [agenda: late, today, the next days, and what has no day] [agenda: mine first, and those of everybody with one tap]
- ✓ [agenda: ticked right there, and undone] [agenda: a tap on a row goes to that thing @layout] [agenda: on a calendar the day opens too @layout] [agenda: a calendar turns to the right month, only here] [agenda: from inside one space to inside another] [agenda: a game that waits for me] [agenda: with several panes open]
- ✓ [agenda: what is there and what is not] [agenda: what others have written is only words] [agenda: three ways out] [agenda: with the keyboard] [agenda: it fits every screen @layout]
- ✓ Gli spazi chiusi non si leggono per saperlo: si tiene da parte un elenco breve di ognuno [agenda: the closed spaces are known without reading them] [agenda: a space never listed is read once, when nothing moves]. Chi arriva dopo sullo stesso dispositivo non vede mai quelle di chi c'era prima [agenda: who comes next never sees what was of somebody else]

**Dump**

| Gesto | Cosa fa |
|---|---|
| Un tocco su una cosa, o tieni premuto | Le azioni attorno: Sposta, poi le sue |
| Trascina | La pagina svanisce e la cosa è in mano, sulla mappa |
| Lancia | La elimina |

- ✓ [dump: the same choices, around the thing] [dump: dragged onto the map]
- In basso **Incolla** e **Foto o file**, rotondi e con l'icona come nel menu [one way: in the dump, the same round buttons]
- **0.5** Due tocchi: la sua azione principale, come sulla mappa. Oggi non fanno niente in più di uno.
- **0.5** Due tocchi su un punto vuoto: il menu, con le voci che possono stare nel dump. Oggi non fanno niente.

**Come funziona**

Una mappa per provare, in memoria: è l'app vera, ma della mappa di chi la usa non legge e non scrive niente. Sotto il titolo una riga dice una cosa da fare, e un dito mostra dove. Quando la cosa è fatta c'è un piccolo segno di gioia, e arriva la prossima.

| Gesto | Cosa fa |
|---|---|
| Fare la cosa che dice la riga | Succede davvero, il suo pallino si riempie e arriva il passo dopo |
| Fare altro | Quello che fa sempre. Il dito mostra di nuovo cosa c'era da fare; se la scena non c'è più, torna da sola |
| **Avanti**, o la freccia indietro | Il passo dopo, o quello prima, con la sua scena già fatta |
| Un tocco sulla X; Esc, quando non c'è altro da chiudere; il tasto Indietro del telefono | Esce: si torna dove si era, anche nelle impostazioni |
| **Fatto**, all'ultimo passo | Esce |

I passi: creare uno spazio, dargli un nome, uscire e rientrare, una nota con il +, spostarla, lanciarla via e riprenderla con Annulla, colorare con la matita. Dove si può collegare un archivio, l'ultimo mostra dove si fa, senza farlo.

- ✓ [learn: a map to practise on, and nothing of it is kept] [learn: my own map is as I left it] [learn: loaded only when opened, and it works offline]
- ✓ [learn: one thing to do, in one line] [learn: a finger shows where, and never takes a touch] [learn: done by hand, the next one comes] [learn: next and back always find the right scene] [learn: doing something else breaks nothing] [learn: following the finger goes all the way]
- ✓ [learn: making a space] [learn: giving it a name] [learn: going out and in] [learn: adding a note] [learn: moving it] [learn: throwing it away, and undo] [learn: colouring with the pencil] [learn: keeping and sharing are shown only where a storage can be connected]
- ✓ Il segno di gioia c'è solo per quello che si è fatto davvero, mai con Avanti; non prende i tocchi e dura meno di un secondo [learn: a little joy for a thing really done] [learn: no joy for going on without doing, and more of it at the end]
- ✓ [learn: the X, Esc and Back leave] [learn: leaving goes back where one was]
- ✓ [learn: it fits every screen] [learn: in the language in use] [learn: nothing moves for who asked for less motion] [learn: with a keyboard, and said aloud]

**File aperto**

| Gesto | Cosa fa |
|---|---|
| Un tocco sulla X, o Esc | Lo chiude |
| Un tocco sulla freccia in giù | Lo scarica |
| Un tocco su play | Fa partire un audio o un video. Da soli non partono mai, nemmeno senza suono |
| Pizzica, due tocchi | Ingrandisce un PDF, un foglio o un disegno. Il disegno anche con la rotella; il resto si scorre, e il testo si seleziona |
| Un tocco su una linguetta in basso | In Excel, passa a un altro foglio |
| Un tocco su un link scritto nel file | Niente, se porta fuori: da un file di qualcun altro non si esce per sbaglio. Se porta a un altro punto del file, ci va |

- ✓ [files: two taps open it, one closes it] [files: an unknown kind can still be downloaded] [files: a drawing gets bigger, the page does not] [files: nothing plays by itself] [files: a pdf opens, page by page] [files: documents and sheets open] [files: what is written in a document neither runs nor calls]

**Impostazioni.** Si scorre, si tocca, il testo si seleziona. Non ci sono gesti nascosti. "I tuoi spazi" è un elenco da leggere: per ogni spazio dice quanto occupa, con chi è condiviso e se è sincronizzato. Il titolo dice quanto occupano tutti insieme.

Da sette spazi in su si vedono la mappa e i primi cinque: quelli non ancora sincronizzati, poi quelli con il link disattivato, poi i più grandi. "Mostra tutti (23)" apre gli altri lì sotto, e lo stesso tasto li richiude. Se uno di quelli nascosti ha un problema lo dice il tasto. L'ordine si decide quando si apre la pagina: mentre si legge non si sposta niente.

- ✓ [your spaces: a few stay as they are] [your spaces: many are folded, and one line opens and closes them] [your spaces: first the ones with a problem, then the largest] [your spaces: a problem among the folded ones shows from outside] [your spaces: folded ones with the keyboard and a screen reader]

**Uscire.** Sotto l'account collegato c'è "Esci dall'account", con e senza il nostro server, anche ad accesso scaduto e senza rete. Prima manda quello che manca; poi toglie tutto da questo dispositivo, e l'app torna come alla prima apertura. Un tocco solo, perché rientrando torna tutto: dall'archivio non si cancella niente, e gli altri dispositivi restano collegati. Dopo, Google chiede con quale account entrare.

Se qualcosa non è sicuramente sull'archivio non esce. Dice che cosa, e lo stesso tasto diventa "Esci e perdi queste cose", in rosso: il secondo tocco esce lo stesso. Le altre schede aperte salvano prima quello che si stava scrivendo, e poi si svuotano anche loro. Nella mappa di esempio esce e basta.

- ✓ [leaving: the way out is under the account, whole, also when its permission has ended] [leaving: one tap, and it is like the first time; signing in brings everything back] [server: signing out is for this device only, and another account can come in]
- ✓ [leaving: not a word stays anywhere on the device] [leaving: nor in what is kept to open without a network] [leaving: closed halfway, it ends at the next opening]
- ✓ [leaving: what has not left yet stops it, and it says what and why] [leaving: the second tap leaves all the same, on purpose] [leaving: also without a network] [leaving: in the middle of sending]
- ✓ [leaving: the last copy of a space whose link is closed is said] [leaving: a big file on its way stops it] [leaving: the other tabs notice] [leaving: what another tab was writing is not lost] [leaving: a tab that was asleep leaves nothing behind when it is closed] [leaving: a storage that cannot sign out is left all the same]

**Un dispositivo, un account.** Quello che c'è su un dispositivo è dell'account che si è collegato lì. Quando ne arriva un altro, in qualunque modo, si guarda prima di leggere o mandare qualsiasi cosa:

| Quello che c'è qui | Cosa succede |
|---|---|
| Non è mai stato collegato | Diventa di chi si collega |
| È dello stesso account | Si va avanti, senza accorgersene |
| È di un altro, ed è tutto sul suo archivio | Qui si svuota, e si apre la mappa di chi arriva |
| È di un altro, e qualcosa non è sul suo archivio | Chi arriva resta fuori. L'app dice che ci sono cose non salvate, senza dire di chi, e dà due uscite: rientrare con l'account di prima, o eliminarle con due tocchi |
| Non si riesce a sapere chi arriva | Non parte niente, e si riprova |

Un permesso che finisce da solo non toglie niente. Un invito aperto prima si ritrova dopo.

- ✓ [one owner: the same account comes back and nothing changes] [one owner: what was never connected becomes of whoever connects] [one owner: a permission that ends by itself empties nothing]
- ✓ [one owner: another account finds its own map, and not a byte of the other] [one owner: a space that both really have stays as it is] [one owner: closed halfway, it ends at the next opening]
- ✓ [one owner: what has not been sent keeps another account out] [one owner: deleting them wants two taps, and then the other account can come in] [one owner: while nobody can tell who it is nothing is sent]
- ✓ [one owner: the same with an invite, which is still there afterwards] [one owner: looking for a shared space, only once it is known who looks] [one owner: also through the page of the storage and back] [one owner: also coming back by itself]
- ✓ [one owner: two tabs, one with each account] [one owner: what is being written when another account arrives is not lost] [one owner: a tab that was left behind neither writes nor reads here]
- ✓ [one owner: a device left by 0.7.0 knows its own person, and no other] [one owner: where two accounts were already mixed nobody is let in without a choice]

**Se due account erano già mescolati.** Le copie che uno ha degli spazi dell'altro restano sue, e le elimina quando vuole. L'invito vero a uno di quegli spazi funziona: si entra in quello dell'altro, e da lì si scrive insieme. Quello che c'era scritto solo nella propria copia non arriva mai all'altro: resta in uno spazio a parte, "(la mia copia)". Nome, colore e segni di chi era arrivato dopo tornano suoi.

- ✓ [mixed: the real invite works, and only what is written from then on reaches the other] [mixed: each sees the hand of the other with the right name]
- ✓ [mixed: nor from another tab or another device, which still have the copy of before] [mixed: also on a device where there was nothing yet, and with the old files thrown away]

- ✓ [settings: the way out is always in sight] [settings: words can be selected, on the map they cannot] [settings: nothing moves from under the finger] [your spaces: size, people and sync of each one]

**Colori.** Un tocco applica subito, e la barra resta aperta per provarne un altro. Un tocco sulla mappa la chiude. **Disegno.** Il dito disegna, due dita muovono la mappa, Fatto conclude. Anche disegnando la propria forma: lì alzare il dito la finisce, e Fatto lascia tutto com'era, anche quello che era scelto.

- ✓ [color: for everybody in two taps] [draw: two taps and you draw]

## Tastiera e mouse

| Tasto | Cosa fa |
|---|---|
| Una lettera | Comincia una nota dove si trova il mouse |
| Incolla | Mette lì quello che è stato copiato |
| Ctrl o Cmd + Z | Annulla |
| Frecce, + e − | Muovono la mappa, avvicinano e allontanano |
| Esc | Un passo indietro |

- ✓ [keyboard: typing starts a note where the mouse is] [keyboard: paste goes where the mouse is] [keyboard: shortcuts do not write]
- **0.5** Con una cosa scelta, Invio fa la sua prima azione. Oggi non fa niente.
- ✓ Canc toglie quello che è scelto [keyboard: delete takes away what is chosen]
- **0.5** Il tasto indietro del telefono fa come Esc. Oggi esce dall'app.

## Il passaggio da uno spazio all'altro

Da un fissato all'altro lo spazio nuovo si apre da dove lo hai toccato e copre quello di prima, che resta fermo sotto. Dura 0,65 secondi, parte e si ferma piano. Un altro tocco a metà cambia direzione senza aspettare; un tocco sulla mappa fa arrivare subito. Chi ha chiesto al dispositivo meno movimento vede una dissolvenza.

- ✓ Tra i fissati [pins: it opens out of its circle] [pins: another tap on the way changes the destination] [pins: a touch during the jump is already there] [pins: with less movement it only fades]
- Aprendo e chiudendo Affianca i riquadri scivolano al loro posto, con lo stesso tempo.
- Entrando e uscendo dalla mappa ci si avvicina e ci si allontana, come sempre.

## Fissati

Un tondo in basso **è lo spazio**, solo più a portata di mano. Quindi risponde come lo spazio.

**Si capisce guardandolo:**
- La riga si comporta come il Dock del Mac: a riposo è piccola e bassa, con i tondi vicini. Quando il mouse si avvicina cresce, e quello sotto il puntatore è il più grande.
- Il nome compare sopra il tondo su cui sei con il mouse. Con il dito, quando lo tieni premuto; mentre porti una cosa si leggono tutti.
- Dentro il tondo si vedono il colore e le due cose più grandi dello spazio. Se si vede solo il nome, la sua iniziale.
- Con il dito la riga a riposo è un po' più grande, perché ogni tondo si possa toccare: un tocco entra subito, non serve prima ingrandirla.
- Il tondo dello spazio in cui sei ha il bordo colorato.
- Sulla mappa, uno spazio fissato ha una puntina accanto al nome.
- La parola è una sola: **Fissa**, e il contrario è **Sgancia**. Ovunque, anche accanto al titolo.
- La prima volta che fissi uno spazio, una riga dice dove è finito e come toglierlo.
- Senza spazi fissati la riga non c'è. Compare mentre trascini uno spazio, con scritto "Lascia qui per fissarlo": vale solo lì sopra, attorno c'è la mappa.
- Li vedo solo io, su tutti i miei dispositivi. Il punto in cui ero rimasto, solo su questo.

- ✓ [pins: the row grows around the pointer] [pins: with a finger one tap is enough] [pins: a circle shows what is in its space] [pins: a pinned space can be told on the map] [pins: the first time it says where it went] [pins: no row until it is needed] [pins: nothing ends up under the row] [pins: nobody else sees them] [pins: they follow me on my other device]

**Crearne uno**, tre modi per la stessa cosa: trascina uno spazio sulla riga in basso, scegli Fissa tra le sue azioni, oppure tocca la puntina accanto al titolo. Al massimo cinque. Si fissa anche uno spazio dentro un altro, e uno solo da guardare.

- ✓ [pins: three ways to pin] [pins: five at most] [pins: a space to look at can be pinned, not changed]

| Gesto sul tondo | Cosa fa |
|---|---|
| Un tocco | Entra, alla profondità in cui l'avevi lasciato. Se ci sei già, torna alla porta |
| Due tocchi | Entra |
| Tieni premuto, o tasto destro | Apri · Affianca · Modifica · **Sgancia** |
| Trascina lungo la riga | Cambia l'ordine |
| Trascina sulla mappa | Si apre accanto a quello che stai guardando: vedi [Affianca](#affianca) |
| Lascia una cosa o uno spazio sopra | Ci entra. Fermandosi sopra, si apre |
| Lascia uno spazio tra due tondi | Lo fissa lì; lo spazio sulla mappa non si sposta |
| Lascia più cose scelte | Sopra un tondo entrano tutte. Tra due tondi si fissano gli spazi, il resto torna dov'era |
| Lancia | Lo sgancia |

Con la tastiera: Tab ci arriva, le frecce passano da uno all'altro, Invio entra, Canc sgancia.

Da un tondo non si elimina mai lo spazio: si toglie solo il tondo. Lo spazio resta dov'è.

- ✓ [pins: a tap goes back where I was] [pins: holding shows what can be done] [pins: dragged along the row, the order changes] [pins: dropped on a circle, it goes in] [pins: a space dropped on a circle goes in, unless it cannot] [pins: a space between two circles is pinned there] [pins: thrown away, only the circle goes] [pins: with the keyboard]
- ✓ Con più cose scelte [pins: several dropped on a circle go in] [pins: several spaces between two circles are pinned] [pins: while choosing, a circle goes there] [pins: a circle is dragged alone] [pins: undone together]

## Affianca

Più spazi sullo schermo nello stesso momento. Ogni riquadro **è la mappa**, solo più piccola: dentro valgono tutti i gesti di sempre, dal primo tocco.

**Aprirlo:** il tasto in fondo ai tondi apre il posto in cui sei e i fissati; oppure trascina un tondo sulla mappa, e mentre lo porti si vede dove andrà. Al massimo quattro: quando ci sono già tutti, quello nuovo prende il posto di quello su cui lo lasci. Un tondo toccato passa al suo riquadro, o lo apre.

- ✓ [together: the last button opens them all, and closes them] [together: a circle dragged onto the map opens there] [together: never the same place twice] [together: everything has its place] [together: with the keyboard]

| Gesto | Cosa fa |
|---|---|
| Dentro un riquadro | Come sulla mappa. Il riquadro in cui lavori cresce, a gesto finito |
| Trascina una cosa da un riquadro all'altro | La sposta in quello spazio. Se lì non può stare, torna dov'era e una riga dice perché |
| Tocca uno spazio che ha già il suo riquadro | Passa a quello |
| Allontana | Si ferma quando lo spazio si vede tutto. Non ne esce, così due riquadri non mostrano mai lo stesso posto |

Aprendoli, e quando cambiano misura, si vede tutto quello che c'è dentro. Mentre scrivi con il telefono, o scegli un aspetto, il riquadro che usi prende il posto che il foglio o il menu lasciano libero e gli altri aspettano.

- ✓ [together: one never leaves the space of a pane] [together: all there is can be seen] [together: a pane is the map, only smaller] [together: with tiles too] [together: the one I work in grows, but not under the finger] [together: writing and choosing a look stay in sight]
- ✓ Da uno all'altro [together: things go from one to the other] [together: what cannot go there goes back]

| Gesto sul titolo del riquadro | Cosa fa |
|---|---|
| Un tocco | Il riquadro cresce |
| Due tocchi | Resta solo quello, a tutto schermo |
| Tieni premuto, o tasto destro | Solo questo · Fissa o Sgancia · Chiudi |
| Trascina | Lo scambia di posto con un altro |
| Lancia | Lo chiude |

Il titolo dice dove sei: se dentro il riquadro sei sceso in un altro spazio c'è anche il suo nome, e la freccia torna indietro di un passo. Il nome dello spazio si cambia da solo a tutto schermo, non da qui.

Esc, o di nuovo il tasto accanto ai tondi: resta solo il riquadro in cui stavi lavorando. I riquadri non si ritrovano alla visita dopo, i fissati sì. Uno spazio tolto mentre è aperto chiude il suo.

- ✓ [together: the title says where I am] [together: the title is held, dragged and thrown] [together: a space that is gone closes its pane] [together: a space to look at stays as it is]

## Mattonelle e aspetti

- Una mattonella è uno spazio: stessi gesti e stesse azioni.
- Si incastrano sempre: tra loro non c'è mai un buco, solo lo spazio scelto con l'aspetto, che conta come vuoto. Quando una arriva, cambia misura o se ne va, le altre scivolano a chiudere, e si muovono in poche.
- Note, foto e giochi che stanno accanto a degli spazi hanno una mattonella loro. Dentro si mettono dove si vuole.
- In uno spazio condiviso le mattonelle stanno nello stesso ordine per tutti: chi ne sposta una la sposta per tutti. La disposizione cambia con la forma dello schermo.
- **Il posto dà la forma, lo spazio dà la materia.** Uno spazio può avere un aspetto suo: resta della forma di quelli che ha accanto, ma è fatto della sua carta, dei suoi colori e delle sue lettere. I tasti restano i miei ovunque.
- Trascinata **al centro** di un'altra ci entra, come ovunque. **Sul bordo** tra due, prende quel posto: una riga lo mostra prima di lasciare.
- Trascinando il vuoto ci si ferma sempre su una mattonella intera: una spinta decisa porta a quella accanto.
- Passare a un aspetto libero e tornare non sposta niente: il posto sulla mappa libera e l'ordine delle mattonelle sono due cose diverse.
- Di uno spazio chiuso si vedono il nome e, se l'aspetto lo prevede, le sue cose più grandi, messe come sono dentro: per far vedere una cosa la si ingrandisce. Se è troppo piccolo si vede solo il nome.
- Quello che si intravede non si tocca: un tocco entra nello spazio, scegliere prende lo spazio.
- "Solo il nome" e "Si vede dentro" sono una parte dell'aspetto, come la carta e le lettere: valgono per quello a cui si dà l'aspetto.
- Un aspetto nella barra: un tocco lo applica. Due tocchi, o tieni premuto, per modificarlo.

### La matita

**La matita modifica quello che è scelto. Se non è scelto niente, il posto in cui si è.** Si apre dall'angolo e da **Modifica** attorno a una cosa: il pannello è lo stesso. L'icona nell'angolo dice che cosa cambierà: la mappa, uno spazio, una scheda, più cose. Quando si chiude, quello che era scelto è di nuovo scelto.

| Nel pannello, dall'alto | Cosa fa |
|---|---|
| **Modifica la selezione** | Colore e aspetto di quello che è scelto. Si apre sempre così |
| **Modifica tutto** | L'aspetto di tutta la mia mappa. Quello che è scelto lascia il suo, così il cambio si vede. Un solo Annulla |
| I colori | Di quello che è scelto; sulla mappa, il foglio |
| **Come il resto** | Toglie l'aspetto: torna a essere come il posto in cui sta, che può averne uno suo |
| Gli aspetti | Una scheda cambia da sola, e si vedono solo gli aspetti che su di lei si distinguono. Uno spazio cambia con quello che c'è dentro; quello che dentro ha un aspetto suo lo tiene |
| **Modifica**, tra gli aspetti | Le parti di un aspetto. Su una scheda solo colori, bordo e lettere |
| **Per tutti**, **Solo per me** | Solo per uno spazio condiviso, per il colore e per l'aspetto. "Per tutti" toglie anche quello che era solo mio |
| **Fatto** | Chiude. Anche un tocco sul vuoto, la matita, Esc |

- "Modifica la selezione" e "Modifica tutto" non ci sono sulla mappa senza niente di scelto, e nemmeno dove l'aspetto lo dà uno spazio attorno: lì "tutto" non si vedrebbe. Toccarli non cambia niente.
- "Solo per me" con un aspetto nasconde anche quelli che altri hanno dato alle cose lì dentro.
- "Modifica tutto" non toglie mai l'aspetto che ha dato un altro: smetto di vederlo solo io.
- L'aspetto che un altro ha dato a uno spazio si prende per tutta la mappa: è tra quelli di "Modifica tutto", con il nome dello spazio.
- Chi può solo guardare ha solo "Solo per me", e tra gli aspetti ritrova quello dello spazio, con il suo nome.
- Quello che si cambia resta in vista sopra il pannello. Nel dump si cambia solo il colore delle note, perché lì attorno non c'è niente.

- ✓ [pencil: it changes what is chosen, and gives the choice back] [pencil: several at once, and one undo] [pencil: of several, a part changes and the rest stays as it was] [pencil: a game keeps Play first, and the pencil ends it] [pencil: leaving the drawing of a shape gives the choice back] [pencil: spaces together]
- ✓ [pencil: its icon and its name say what it will change] [pencil: the four icons can be told apart] [pencil: the same panel from both doors, and one word] [pencil: what, colours, looks, who, and one way to finish]
- ✓ [pencil: everything, and what is chosen goes along] [pencil: no question where there is one answer] [pencil: a look only for me]
- ✓ [apart: one card, in three taps, and nothing else changes] [apart: as around it is what is around it] [apart: the pictures are of that card, and no two are the same] [apart: on a card only what shows on a card]
- ✓ [apart: a space, with what is in it] [apart: it stays in sight over the menu] [apart: on a phone held sideways too] [apart: it keeps its look while the map moves] [apart: it goes along] [apart: with others]

### Prove di mattonelle e aspetti

- ✓ [tiles: they fill the screen] [tiles: inside too, and the things have one of their own] [tiles: on the middle it goes in] [tiles: on the edge it takes that place] [tiles: it stops on a whole one]
- ✓ [tiles: undo puts all of them back] [tiles: changing look moves nothing] [tiles: the gap counts as empty] [tiles: a shared one does not go in] [tiles: a space to look at moves only on my map]
- ✓ [glimpse: a closed space shows its biggest things] [glimpse: making something bigger shows it] [glimpse: a tap on it goes in] [glimpse: choosing takes the space, not what shows] [glimpse: only the name, when asked]
- ✓ [recipe: two taps or holding a look open it to be changed]
- ✓ [here: a look for one space only] [here: the place gives the shape, the space what it is made of] [here: what is inside follows] [here: tiles in a free map, and the other way round] [here: one tap takes it back, and so does undo] [here: it goes along when the space is moved]
- ✓ [here: everybody in it sees it, from outside too] [here: my own way, for me only] [here: taking it] [here: a space to look at keeps its look]

## Giorni e cose da fare

Un giorno del calendario e un elenco "Da fare" si scrivono nello stesso foglio: in basso con il dito, di lato con il mouse. Si chiude con Fatto, Esc o un tocco sul vuoto.

| Gesto | Cosa fa |
|---|---|
| **Scrivi** e Invio | Aggiunge una riga e passa alla successiva. Su un giorno è una nota, con la spunta accesa è una cosa da fare |
| **Il cerchio** a sinistra | La spunta: va in fondo, pallida, con la faccia di chi l'ha fatta |
| **Le parole** | Aprono la riga: testo, giorno (Oggi, Domani, un altro), persone, Elimina. La tastiera aspetta che si tocchi il testo |
| **Il mio cerchio** a destra, solo dove si è in più di uno | Mi mette sulla riga, e mi toglie |
| **Trascina** (con il dito dopo aver tenuto premuto, con il mouse subito), o Alt e le frecce | Cambia l'ordine |
| **Ci sono**, accanto alla data | Vale per tutto il giorno: serve a trovarne uno che vada bene a tutti |

Senza parole, sulla scheda, nel foglio e nel mese:
- il mio colore dietro una riga: ci sono io. Nel mese piccolo l'angolo del giorno è pieno; se ci sono solo altri è vuoto; se è tutto fatto è pallido;
- un "!" tondo: il giorno è passato e non è fatta.

Una riga con un giorno è una sola, scritta sulla sua scheda: si vede su tutti i calendari dello stesso spazio, e la spunta è la stessa. Quella scritta su un calendario non può restare senza giorno, perché non si vedrebbe da nessuna parte.

- ✓ [days: one tap opens a day, and the keyboard waits] [days: written, Enter, and the next one] [days: a note, or something to do] [days: from one day to another, and out] [days: my mark is inside the day, and those already there count]
- ✓ [to do: two taps and you write] [to do: one tap ticks it, and it goes to the bottom] [to do: a line is changed, or taken away] [to do: put in order by dragging] [to do: a line gets a day] [to do: a new card covers nothing] [to do: a full list says so, and loses nothing] [to do: in the dump it is the same list]
- ✓ [days: a line of a list is on its day, and a tick is one] [days: moved to another day, and never left without one] [days: late is seen, and only until it is done] [days: who is on a line, me with one tap] [days: with the keyboard]
- ✓ [days: two people at once lose nothing] [days: one writes while the other changes the rest] [days: who has left stays on the lines they were on] [days: from a link one reads and changes nothing]

## Qualcosa che arriva con un link

Un link può portare una nota o un elenco di cose da fare, scritto da chiunque. L'app si apre con una barra in basso: il titolo, la X e "Metti qui".

- La barra resta mentre si va nello spazio giusto: "Metti qui" mette la scheda dove si è, nel primo posto libero. Annulla la toglie.
- Prima del tocco non è scritto niente. La X la lascia andare, e ricaricando la pagina non torna.
- In uno spazio che si guarda soltanto dice che lì non si può, e la barra resta.

## Un agente nei propri spazi

Chi ha collegato Google Drive trova nel profilo "Copia l'indirizzo per Claude e altri agenti". L'indirizzo si dà all'agente, che apre la nostra pagina: chi chiede, che cosa potrà fare, e tre tasti: "Sì, entra con Google", "Solo leggere", "No".

- L'agente legge tutto quello che c'è negli spazi: note, link, liste, giorni, foto e file. Audio, video, archivi e file oltre 4 MB no: ne sa solo il nome. Dei giochi sa solo che ci sono.
- Crea note, liste, calendari e spazi. In liste e calendari aggiunge righe, le cambia, le sposta di giorno, mette o toglie le spunte, e segna che la persona c'è. Non elimina, non invita, non aggiunge foto o file.
- Uno spazio creato sulla prima pagina è solo della persona, come quando lo crea dall'app.
- Quello che aggiunge compare da solo a chi ha lo spazio aperto, nel primo posto libero. Una spunta è della persona che ha fatto entrare l'agente.
- In uno spazio che si guarda soltanto non scrive.
- Senza Drive collegato il tasto non c'è: gli spazi sono solo sul dispositivo, e l'agente non li vedrebbe.
- ✓ [agents: the address is one tap away, only for who has connected a storage] [agents: what an agent adds appears by itself to who has the space open, and what they add stays] [agents: the page where one says yes fits the screen, and only what one taps happens @layout]

## Eccezioni, con il motivo

- **Il cerchio di una cosa da fare, e gioco dopo Gioca:** due tocchi sono due spunte o due mosse. Aspettare per capire se arriva il secondo renderebbe lento il gioco.
- **Tasto destro su un punto vuoto:** apre sempre il menu, anche se tenere premuto fa altro. Con il mouse è quello che ci si aspetta.
- **Uno spazio non va nel dump:** il dump tiene cose singole. *Oggi, lasciato su quel bottone, finisce sulla mappa lì sotto.*
- **Uno spazio condiviso non entra in un altro:** cambierebbe chi lo vede [move space: a shared one stays where the others see it].
- **La maniglia di una mattonella ha tre misure, a scatti:** su una mappa a incastro la misura dice quanto posto prende rispetto alle altre. Con misure libere ogni millimetro sposterebbe tutte le vicine, e non si capirebbe più dove sono finite [tiles: three sizes, and it stays under the finger].
- **Nel dump non c'è la maniglia:** la misura si sceglie sulla mappa.
