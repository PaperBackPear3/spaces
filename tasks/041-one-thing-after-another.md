# 041 Una cosa dopo l'altra

## Perché

Provato da due account veri il 30 dicembre 2026 (353 secondi, 39 azioni): una cosa sola arriva in circa 3 secondi, ma quella fatta subito dopo ne aspettava 4-6.

## Dove andavano

- Se qualcosa cambiava durante un salvataggio, quello dopo rileggeva tutto da Drive: circa 1,4 s.
- Dopo ogni salvataggio, in uno spazio con foto, si ricontrollavano tutte: circa 0,5 s.
- Chiudere una nota la salvava un'altra volta uguale, e quello che si faceva dopo aspettava.
- Quando l'altra persona tornava, si guardava solo al giro dopo.

## Criteri

- [x] Quello che si fa durante un salvataggio parte subito dopo, senza rileggere → prova unitaria `together: what is done while the last thing is still leaving goes right after it`
- [x] Le foto si ricontrollano dopo un minuto, o se qualcun altro ha scritto → la stessa prova
- [x] Se qualcuno scrive mentre salvo, si guarda prima di salvare ancora → prova unitaria `together: whoever writes while I am saving is heard before I save again`
- [x] Quando qualcuno torna si guarda subito → prova unitaria `together: when somebody is here again`
- [x] Due persone insieme non perdono niente → prova unitaria `together: two people writing at the same moment both keep everything`
- [x] Il registro dice perché una finestra non sentiva l'altra → `trail: what one does is followed until the other sees it`
- [ ] Con due account veri → by hand: http://localhost:5173/?speed

## Misure

Stesse azioni in fila, Drive finto lento come quello vero, una volta sola: spostare un gioco prima 5,9 s, ora 3,0; scrivere una nota prima 4,7, ora 2,8.

## Per il rilascio

- it: "Facendo più cose di fila, l'altra persona le vede prima" · en: "When you do several things in a row, the other person sees them sooner"
