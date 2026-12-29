# 022 Quale file è lo spazio

## Perché

Tra due file che dicevano di essere lo stesso spazio vinceva il più vecchio, e la data la può scrivere chiunque. Chi conosceva uno spazio poteva farne un doppione, invitare, e ricevere quello che si scriveva dopo. Trovato lavorando alla 0.6, il 29 dicembre 2026.

## Criteri

- [ ] Un invito a un altro file per uno spazio che ho già viene rifiutato: lo si dice, non cambia niente e non viene riproposto → `invite: to another file for a space I am in, it is refused and nothing changes`
- [ ] Vale per i miei spazi, per quelli di altri, per le foto, su un altro dispositivo e passando dalla pagina di Google su iPhone → by hand: `npm test`, tests/unit/twins.test.ts
- [ ] Chi può scrivere in un mio spazio non può farne passare i file per un altro mio spazio, né per la mia mappa → by hand: `npm test`, "cannot make its files pass"
- [ ] Chi era solo a guardare può essere invitato → `open link: invited later, one can change things`
- [ ] Due card con lo stesso riferimento in due spazi mostrano ognuna la sua foto → by hand: `npm test`, "is two pictures"
- [ ] Con due account veri, chi è invitato vede di chi è il file dello spazio → by hand

## Fuori

La cartella in cui un invitato mette un file grande: con questo permesso non può sapere di chi è. Il limite è scritto in `src/storage/drive/README.md`.
