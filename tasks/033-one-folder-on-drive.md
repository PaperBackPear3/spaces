# 033 Una cartella sola su Drive

Da fare dopo la 0.8.0.

## Perché

Oggi gli spazi privati sono file sciolti nella pagina principale del Drive, e uno spazio ha una cartella sua solo da quando lo si condivide. Una cartella "spaces" tiene tutto insieme ed è più difficile cancellarne un pezzo per sbaglio.

## Come

- Una cartella "spaces", e dentro una cartella per ogni spazio della mappa, una accanto all'altra.
- **La cartella "spaces" non si condivide mai**, e la mappa personale nemmeno. Su Drive chi vede una cartella vede anche quello che c'è dentro: si condivide solo la cartella di uno spazio.
- Uno spazio dentro un altro non ha una cartella sua: sta nel documento dello spazio che lo contiene, come oggi.
- La cartella non serve a far comparire gli inviti: il permesso `drive.file` non mostra all'app i file condivisi da altri finché la persona non li sceglie ([032](032-find-an-invite.md)).

## Criteri

- [ ] Chi collega Drive per la prima volta trova una sola cosa nuova: la cartella "spaces" → `folder: everything is in one place`
- [ ] Chi ha già i file sciolti li ritrova nella cartella, senza perdere niente e senza doppioni, anche se ci si ferma a metà → `folder: what was there moves in, also after a stop`
- [ ] Condividere uno spazio non mostra all'altra persona né gli altri spazi né la mappa → `folder: sharing one space shows only that one`
- [ ] Uno spazio già condiviso resta aperto alle stesse persone, con lo stesso invito → `folder: who was in stays in`
- [ ] Chi sposta o rinomina la cartella su Drive non rompe niente → `folder: moved by hand it is still found`
- [ ] Con un Drive vero la cartella si presenta bene → by hand: drive.google.com, dal computer e dal telefono

## Fuori

Spostare i file degli spazi degli altri: stanno sul Drive di chi li ha creati.
