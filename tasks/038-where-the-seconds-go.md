# 038 Dove vanno i secondi

## Perché

Con due account veri una nota compariva dall'altra parte dopo 4-6 secondi.

## Dove andavano

Tutto era in fila: aspettare che uno smetta di scrivere (0,6 s), chiedere a Drive se qualcun altro ha scritto, scrivere, ricontrollare le foto, avvisare, richiedere a Drive del file, scaricarlo. E chi scriveva senza mai fermarsi non mandava niente fino alla fine.

## Criteri

- [x] La domanda a Drive si fa mentre si scrive → prova unitaria `together: whether somebody else has written is asked while one is still writing`
- [x] Chi legge scarica mentre chiede, e crede solo a quello che combacia → prova unitaria `drive: what is inside comes down while asking which version it is`
- [x] Chi scrive senza fermarsi si vede lo stesso → prova unitaria `together: who writes without stopping is seen every couple of seconds`
- [x] Due persone che scrivono insieme non perdono niente, anche se gli avvisi non arrivano → prova unitaria `together: two people writing at the same moment both keep everything`
- [x] Con `?speed` si leggono i tempi, mai che cosa è stato scritto → `live: with ?speed it says how long it took to get there`
- [x] In sviluppo ogni azione si segue fino all'altra finestra, senza che cosa c'è scritto → prova unitaria `trail: what one does is followed until the other sees it`
- [ ] I tempi con Drive vero → by hand: http://localhost:5173/?speed con due account

## Misure

Con un Drive finto lento quanto quello vero (domanda 0,45 s, lettura 0,55, scrittura 1,3), dall'ultima lettera a quando si vede: prima 2,3-4,8 s, ora 2,4-2,5. Un gioco nuovo: prima 3,4 s, ora 2,4. Più di così non si scende passando da Drive: solo scrivere e leggere sono 1,9 s.

Con Drive vero (un account, 8 giri, 30 dicembre 2026, `tests/real` pulsante 4), valori di mezzo: domanda 0,54 s, scrittura 1,62, lettura in fila 1,39, lettura insieme 0,87. L'impronta arriva ed è giusta; 18 letture su 18 trovano subito quello che è appena stato scritto. Conto di una nota breve, senza il passaggio dal nostro server: prima 4,2 s, dopo 3,2. Il giro intero tra due persone resta da misurare con `?speed`.

## Per il rilascio

- it: "Quello che fa l'altra persona arriva ancora prima, anche mentre sta scrivendo" · en: "What the other person does arrives even sooner, also while they are still writing"
