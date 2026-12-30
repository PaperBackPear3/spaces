# 034 Dentro e fuori da uno spazio condiviso

Da fare dopo la 0.8.0. Le regole nuove aspettano una decisione.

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

## Proposta

- **Dentro:** come oggi, ma l'app dice chi lo vedrà, con "Annulla".
- **Fuori:** spazi, note, foto e file si comportano allo stesso modo. Sulla propria mappa arriva una copia, che è solo propria, e l'originale resta agli altri. Per toglierlo a tutti lo si elimina da dentro.
- **Condiviso dentro un altro condiviso:** resta com'è, perché le persone sono diverse.

## Criteri

- [ ] Uno spazio privato entra in uno condiviso e si legge chi lo vede; "Annulla" lo riporta fuori anche per gli altri → `in and out: going in says who sees it`
- [ ] Uno spazio portato fuori diventa una copia privata, e agli altri non cambia niente → `in and out: a space taken out is a copy`
- [ ] Lo stesso per nota, foto, disegno e file → `in and out: a thing taken out is a copy`
- [ ] Quello che si cambia nella copia non arriva agli altri → `in and out: the copy goes its own way`
- [ ] Più cose insieme seguono la stessa regola → `in and out: many at once`

## Fuori

Permessi diversi per uno spazio dentro uno condiviso: chi vede quello fuori vede anche quello dentro.
