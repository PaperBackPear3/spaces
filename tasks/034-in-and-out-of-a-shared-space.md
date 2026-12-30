# 034 Dentro e fuori da uno spazio condiviso

Da fare dopo la 0.8.0. Solo l'autore delle cose nuove va scritto prima.

## Perché

Chi sposta qualcosa dentro o fuori da uno spazio condiviso cambia chi lo vede. Oggi non viene detto, e uno spazio e una nota si comportano in modo diverso.

## Com'è oggi

Provato il 30 dicembre 2026 con due persone e un Drive finto.

| Cosa | Dove | Oggi |
|---|---|---|
| Spazio privato | dentro uno condiviso | Entra, e lo vedono tutti. L'app non lo dice |
| Spazio che sta in uno condiviso | fuori | Resta dov'è, e l'app dice perché |
| Nota | fuori da uno condiviso | Esce, e agli altri sparisce senza avviso |
| Spazio già condiviso | dentro un altro | Resta dov'è, e l'app dice perché |
| Mappa personale | condividerla | Non si può |

## Regole

Decise il 30 dicembre 2026.

- **Dentro:** come oggi, ma l'app dice chi lo vedrà, con "Annulla".
- **Fuori, una cosa creata da me:** scelgo io se farne una copia o toglierla agli altri. Trascinandola fuori arriva la copia, che non fa perdere niente a nessuno, e il messaggio ha il bottone per toglierla anche agli altri.
- **Fuori, una cosa creata da un'altra persona:** solo la copia.
- **Spazi, note, foto, disegni e file** seguono la stessa regola.
- **Condiviso dentro un altro condiviso:** resta com'è, perché le persone sono diverse.
- **Eliminare da dentro:** solo chi ha creato la cosa, e chi ha creato lo spazio. Modificare resta di tutti.

## Chi ha creato una cosa

- Oggi non è scritto: c'è solo il dispositivo dell'ultima modifica di ogni campo. Va scritto su ogni cosa nuova, prima possibile, perché per quelle già fatte non si può ricostruire.
- Una cosa senza autore la può togliere solo chi ha creato lo spazio. Gli altri ne fanno una copia.
- **È una regola dell'app, non una serratura.** Chi può modificare uno spazio può scrivere nel suo file su Drive, quindi con un altro programma può cambiare tutto. Tra persone che si invitano per nome basta. Per farla rispettare davvero servirebbe un server che controlla ogni modifica.

## Perché non un database, adesso

- I contenuti resterebbero su Drive, quindi chi è invitato dovrebbe comunque avere accesso a quei file e sceglierli una volta.
- L'app non funzionerebbe più senza il nostro server, e noi terremmo chi è in quale spazio e cosa può fare, anche con i contenuti su Drive: copie di sicurezza, cancellazioni, responsabilità.
- Il codice va tenuto pronto a cambiare idea: [035](035-ready-to-change-our-mind.md).
- Si riapre la questione se servono permessi diversi per persona, spazi aperti a sconosciuti, oppure la chat.

## Criteri

- [ ] Uno spazio privato entra in uno condiviso e si legge chi lo vede; "Annulla" lo riporta fuori anche per gli altri → `in and out: going in says who sees it`
- [ ] Portare fuori una cosa ne fa una copia privata, e agli altri non cambia niente → `in and out: taken out it is a copy`
- [ ] Lo stesso per uno spazio, con tutto quello che c'è dentro → `in and out: a space taken out is a copy`
- [ ] Una cosa creata da me si può togliere anche agli altri con un tocco in più, e si può annullare → `in and out: mine can be taken from everybody`
- [ ] Per una cosa di un altro quel bottone non c'è → `in and out: of somebody else only a copy`
- [ ] Una cosa senza autore la toglie solo chi ha creato lo spazio → `in and out: without an author only the owner of the space`
- [ ] Dentro uno spazio condiviso elimina solo chi ha creato la cosa o lo spazio; agli altri il bottone non c'è, nemmeno con la tastiera, il lancio o più cose insieme → `in and out: only who made it deletes it`
- [ ] Quello che si cambia nella copia non arriva agli altri → `in and out: the copy goes its own way`
- [ ] Più cose insieme, mie e di altri, seguono la stessa regola → `in and out: many at once`

## Fuori

Permessi diversi per uno spazio dentro uno condiviso: chi vede quello fuori vede anche quello dentro.
