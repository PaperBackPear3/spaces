# 035 Pronti a cambiare idea sul database

Da fare insieme alla [034](034-in-and-out-of-a-shared-space.md), prima delle sue regole nuove.

## Perché

Per ora niente database: chi è in uno spazio e cosa può fare lo dice lo spazio di archiviazione. Se un giorno servisse un nostro server, i contenuti resterebbero comunque sul Drive delle persone, e il cambio deve toccare pochi file.

## Com'è oggi

- **Già pronto:** ogni modifica e ogni eliminazione passano da un punto solo, `Store.change`. L'archivio sta dietro `src/ports/storage.ts` e si sceglie in `src/composition.ts`.
- **Da sistemare:** "può farlo?" è chiesto in circa 40 righe, quasi tutte in `src/app.ts`, che ha più di 2.300 righe. Con le regole della 034 diventerebbero di più.

## Come

- **Un file solo per le regole**, `src/core/rights.ts`: dati la cosa, lo spazio e chi sono io, dice se posso modificare, eliminare, portare fuori. Non sa da dove arrivano le informazioni. Bottoni, tastiera, gesti e `Store` chiedono tutti a lui.
- **L'autore si scrive in un punto solo**, quando una cosa nasce, e non dove la si crea.
- **Chi è il proprietario e chi sono le persone** arriva da `src/ports`: oggi lo dice Drive, domani potrebbe dirlo un server.
- **I dati vecchi si aggiornano in un punto solo**, quando un documento viene letto, e una versione più vecchia dell'app non perde quello che non conosce.
- Niente codice per un database che non c'è: solo i confini.

## Criteri

- [ ] Fuori da `src/core/rights.ts` nessuno decide chi può fare cosa → prova unitaria, come `tests/unit/agnostic.test.ts`
- [ ] Con un archivio finto che tiene persone e permessi per conto suo, l'app si comporta allo stesso modo e cambia solo `src/composition.ts` → prova unitaria
- [ ] Una cosa nuova ha un autore, qualunque sia il modo in cui nasce → prova unitaria
- [ ] Un documento della 0.7 si apre, si aggiorna e resta leggibile dalla 0.7 → prova unitaria
- [ ] Per chi usa l'app non cambia niente → le prove che ci sono già

## Fuori

Il database, un nostro sistema di account, le email mandate da noi.
