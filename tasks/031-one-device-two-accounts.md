# 031 Un dispositivo, due account

## Perché

Visto sulla 0.7.0 il 30 dicembre 2026: Anna scrive una nota privata, si collega ed esce. Bea si collega dallo stesso browser. La nota di Anna finisce sul Drive di Bea, insieme alla sua mappa. Niente sul dispositivo diceva di chi fosse quello che c'è, e collegarsi manda tutto. Succedeva anche senza uscire, quando il permesso era finito e si sceglieva un altro account.

## La regola

- **Quello che c'è su un dispositivo è di un account solo.** È scritto accanto ai documenti, nello stesso database, e se ne va con loro. È un identificatore opaco dell'archivio: mai l'indirizzo.
- **Prima di leggere, unire o mandare qualcosa si guarda chi è.** Il controllo è alla porta dell'archivio, non nei punti da cui si entra: ogni permesso nuovo si ferma lì, anche quello preso da un'altra scheda o rinnovato da solo. Finché non si sa chi è, non passa niente.
- **Se è un altro, non si mescola niente.** Se tutto era già sull'archivio di prima, qui si svuota e si ricomincia dalla mappa di chi entra. Se qualcosa non c'è, chi entra resta fuori.
- **Uscire svuota.** Un permesso che finisce da solo no: quasi sempre torna la stessa persona.

## Che cosa vuol dire "sicuramente sull'archivio"

Quando si può chiedere, si chiede. Quando no (un altro account, niente rete) valgono gli appunti: accanto a ogni documento c'è la versione che era uguale qui e là, scritta solo dopo che documento e file erano arrivati, e tolta prima di salvare qualunque modifica. Un appunto dice che c'era tutto; non può dire se da allora qualcuno l'ha cancellato di là.

## I dispositivi già in uso

Alla prima apertura si scrive una volta sola di chi è quello che c'è:

- niente documenti, o nessun segno di un archivio: di nessuno, e sarà del primo che si collega;
- un segno qualunque (gli appunti sulle versioni, i file annotati sulla mappa, "ero collegato", qualcosa lasciato dall'archivio): **di qualcuno**. Di chi, lo dice la mappa: dalla 0.5 c'è scritto di chi è il suo file, e la mappa non è mai condivisa. Se è chi entra, passa senza accorgersene. Se non lo è, o se la mappa nomina due persone (è già successo il guaio), vale la regola di un altro account.

**Quanto costa a chi torna con il suo account:** niente, se la mappa dice che è sua. Altrimenti, se era tutto sincronizzato, la mappa si svuota e si riempie da Drive. Se in più c'è qualcosa di non mandato, non può entrare finché non lo toglie: prima può scaricare una copia, e rimetterla dopo.

## Gli account già mescolati

Dopo la 0.7.0 sul Drive di Bea ci sono copie sue degli spazi di Anna, e una mappa che dice anche di chi sono i file di Anna, il nome, il colore e l'identificatore di Anna.

- **L'invito vero.** Bea entra nello spazio di Anna anche se ne ha una copia: lo permettono quegli appunti, che restano. Prima di entrare, quello che c'è solo nella sua copia va in uno spazio nuovo, solo suo, con tutto il resto intorno. Se non c'è niente di solo suo, non si crea niente. Il file vecchio resta sul suo Drive.
- **Mai verso Anna.** Sulla mappa di Bea è scritto quando è entrata (`apart_…`). Quello che è stato scritto prima, e che da Anna non c'è, non parte da nessun dispositivo e da nessuna scheda. Quello che Bea scrive in quello spazio su un altro dispositivo dopo essere entrata, ma prima che quel dispositivo lo sappia, invece parte.
- **Chi è chi.** È mescolata solo una mappa che nomina il file della mappa di un altro: non succede a nessun altro. Il primo che si era collegato su quel dispositivo resta com'è, con i suoi segni e le sue partite. L'altro prende un identificatore nuovo, lo stesso su tutti i suoi dispositivi. Nome e colore si tolgono se erano stati scritti prima che arrivasse: il nome torna quello dell'account. Se non si può dire di chi sono, restano, e la persona li riscrive.
- **Quanto costa.** I segni sul calendario e i posti nelle partite che la seconda persona aveva fatto con l'identificatore dell'altra restano dell'altra: sono scritti uguali, e nessuno li può distinguere.

## Criteri

- [ ] Già mescolati: l'invito vero funziona, quello che si scrive dopo arriva, quello privato di prima no, e resta → `mixed: the real invite works, and only what is written from then on reaches the other`
- [ ] Già mescolati: ognuno vede la mano dell'altro con il nome giusto → `mixed: each sees the hand of the other with the right name`
- [ ] Neanche da un'altra scheda o da un altro dispositivo → `mixed: nor from another tab or another device, which still have the copy of before`
- [ ] Neanche su un dispositivo nuovo, o quando i file vecchi non ci sono più → `mixed: also on a device where there was nothing yet, and with the old files thrown away`
- [ ] Chi non è mai stato mescolato non cambia in niente → `mixed: who was never mixed stays as they are`

- [ ] La porta: niente si chiede con un permesso prima di sapere di chi è e di avere avuto il sì, una volta per permesso → `door: nothing is asked for an account before it has been let in`, `door: another permission is asked again, wherever it comes from`, `door: when nobody can tell who it is nothing goes on, and it is asked again`, `door: while it is being decided everything waits`
- [ ] Le regole, una per una → `whose: …`
- [ ] Lo stesso account torna, e va avanti come sempre → `one owner: the same account comes back and nothing changes`
- [ ] Quello che non è mai stato di nessuno diventa di chi si collega → `one owner: what was never connected becomes of whoever connects`
- [ ] Un altro account, e di prima c'è tutto di là: qui resta solo il suo, e i due Drive non cambiano → `one owner: another account finds its own map, and not a byte of the other`
- [ ] Un altro account, e di prima manca qualcosa: resta fuori, e lo si dice senza dire di chi → `one owner: what has not been sent keeps another account out`
- [ ] Da lì si esce rientrando con quello di prima, o eliminando con due tocchi → `one owner: what has not been sent keeps another account out`, `one owner: deleting them wants two taps, and then the other account can come in`
- [ ] Non si riesce a sapere chi è: non parte niente, e si riprova → `one owner: while nobody can tell who it is nothing is sent`
- [ ] Entrando da un invito, o tornando dalla pagina di Google: stessa regola, e l'invito non si perde → `one owner: the same with an invite, which is still there afterwards`, `one owner: looking for a shared space, only once it is known who looks`, `one owner: also through the page of the storage and back`
- [ ] Con il server, tornando da soli → `one owner: also coming back by itself`
- [ ] Due schede, una per account → `one owner: two tabs, one with each account`
- [ ] Quello che si sta scrivendo quando arriva un altro non si perde → `one owner: what is being written when another account arrives is not lost`
- [ ] Una scheda rimasta indietro non scrive e non legge più niente qui → `one owner: a tab that was left behind neither writes nor reads here`
- [ ] Uno spazio che è di tutti e due resta com'è → `one owner: a space that both really have stays as it is`
- [ ] Un dispositivo della 0.7.0, uscito, con la mappa che dice di chi è → `one owner: a device left by 0.7.0 knows its own person, and no other`
- [ ] Un dispositivo della 0.7.0 dove è già successo → `one owner: where two accounts were already mixed nobody is let in without a choice`
- [ ] "Esci dall'account" svuota tutto, con un tocco → `leaving: one tap, and it is like the first time; signing in brings everything back`
- [ ] Delle parole di Anna non resta niente in nessun posto del dispositivo → `leaving: not a word stays anywhere on the device`, `leaving: nor in what is kept to open without a network`, `door: what comes from an account does not stay in what the browser keeps by itself`
- [ ] Se manca qualcosa lo dice, e lo stesso tasto diventa "Esci e perdi queste cose" → `leaving: what has not left yet stops it, and it says what and why`, `leaving: the second tap leaves all the same, on purpose`
- [ ] Senza rete, o con l'accesso scaduto, si esce lo stesso: subito se era tutto di là → `leaving: also without a network`
- [ ] Mentre sta mandando → `leaving: in the middle of sending`
- [ ] La pagina chiusa a metà → `leaving: closed halfway, it ends at the next opening`, `one owner: closed halfway, it ends at the next opening`
- [ ] Un permesso finito da solo non toglie niente → `one owner: a permission that ends by itself empties nothing`
- [ ] Le altre schede si svuotano anche loro → `leaving: the other tabs notice`, `leaving: a tab that was asleep leaves nothing behind when it is closed`
- [ ] Il tasto è sotto l'account, intero, anche ad accesso scaduto → `leaving: the way out is under the account, whole, also when its permission has ended`
- [ ] L'ultima copia di uno spazio visto da un link chiuso, e un file grande che parte, si dicono → `leaving: the last copy of a space whose link is closed is said`, `leaving: a big file on its way stops it`
- [ ] Quello che un'altra scheda non aveva mandato non si perde → `leaving: what another tab was writing is not lost`
- [ ] Con due account Google veri sullo stesso browser → by hand

## Fuori

- **Ripulire da soli i Drive già mescolati.** Non si può dire che cosa la persona vuole tenere: elimina lei gli spazi che non vuole.
- **Più account insieme sullo stesso dispositivo.** Uno alla volta.
- **Nascondere le cose a chi usa il dispositivo prima che si esca.** Non si può: è scritto in `docs/privacy.md`.

## Per il rilascio

- it: "Se su un dispositivo si collega un altro account, gli spazi di prima non finiscono più nel suo Drive" · en: "When another account connects on the same device, the spaces that were there no longer end up on its Drive"
- it: "Esci dall'account svuota il dispositivo: gli spazi restano su Google Drive" · en: "Sign out empties the device: your spaces stay on Google Drive"
