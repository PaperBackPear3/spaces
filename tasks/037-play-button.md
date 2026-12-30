# 037 Il tasto Gioca

## Perché

Un tocco sul gioco era sempre una mossa. Chi voleva prenderlo per spostarlo giocava per sbaglio.

## Criteri

- [x] Un tocco sul gioco mostra le azioni, con Gioca per prima, e non fa mosse → `games: a tap picks it up, and only Play makes taps into moves`
- [x] Dopo Gioca ogni tocco è una mossa; un tocco altrove, Esc o l'uscita la finiscono → la stessa prova
- [x] Due tocchi sono Gioca, e trascinarlo lo sposta senza giocare → la stessa prova
- [x] Appena aggiunto si gioca subito → `games: two taps and you play right away`
- [ ] Il bordo del gioco in corso si vede ma non disturba → by hand: http://localhost:5173

## Fuori

Il calendario: un tocco segna ancora il giorno.

## Per il rilascio

- it: "I giochi hanno il tasto Gioca: toccarli per spostarli non fa più una mossa" · en: "Games have a Play button: touching one to move it no longer makes a move"
