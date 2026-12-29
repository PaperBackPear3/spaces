# 008 Anteprima dei file

## Perché

Un file oggi è una card grigia con il nome: per sapere cos'è bisogna scaricarlo. Deve funzionare come Anteprima sul Mac: si vede cos'è dalla mappa, e si apre senza uscire. Le scelte sono in [docs/files.md](../docs/files.md).

## Criteri

### La base

- [ ] Un file aggiunto mostra la sua copertina sulla mappa → `files: a file shows its cover`
- [ ] La card c'è subito, la copertina arriva dopo → `files: the card is there at once`
- [ ] Due tocchi aprono il file a tutto schermo, uno lo chiude → `files: two taps open it, one closes it`
- [ ] Un file che non si sa leggere, PowerPoint compreso, ha icona e Scarica → `files: an unknown kind can still be downloaded`
- [ ] Un file rovinato non blocca niente, e si può scaricare → `files: a damaged one stops nothing else`
- [ ] Audio, video, SVG e testo si aprono senza scaricare librerie → `files: what the browser reads needs no library`
- [ ] Una pagina HTML si vede come testo e non esegue niente → `files: a page is shown as words, never run`

### Le librerie

- [ ] Un PDF si apre e si sfoglia → `files: a pdf opens, page by page`
- [ ] Una foto HEIC diventa una foto normale → `files: an iphone photo becomes a photo`
- [ ] Word, Excel, CSV e Markdown si aprono → `files: documents and sheets open`
- [ ] Di uno zip si vede l'elenco → `files: a zip lists what is inside`

### Quello che non si vede

- [ ] Chi legge il file non raggiunge la rete, i dati salvati né la mappa → `files: a reader is closed in`
- [ ] Le librerie si scaricano solo quando servono, e poi funzionano senza rete → `files: readers come when needed, then work offline`
- [ ] Chi guarda uno spazio vede la copertina senza scaricare il file → `files: others see the cover without the file`
- [ ] Chi apre il file di un altro non lo conserva sul dispositivo → `files: opened from far away, it is not kept here`
- [ ] Spostando uno spazio, file e copertine vanno con lui → `files: they move with their space`
- [ ] Documenti veri si leggono bene → by hand: un PDF lungo, un Word con immagini, un Excel con più fogli, su iPhone e su Android

## Fuori

PowerPoint, libri, 3D. File sopra i 10 MB: sono in [010](010-big-files.md). Modificare i file.
