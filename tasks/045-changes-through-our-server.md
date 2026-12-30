# 045 Quello che fanno gli altri si vede subito

## Perché

Passando da Drive una nota o una mossa arriva in circa 3,5 secondi (misurato con due account veri il 30 dicembre 2026). Facendola passare anche dal nostro server, chiusa in modo che non possa leggerla, compare quasi subito.

## Criteri

- [x] Quello che faccio l'altra persona lo vede prima ancora che sia salvato, e dal server non passa niente di leggibile → `live: what one does is seen before it is saved, and the server cannot read it`
- [x] Se chi l'ha fatto se ne va prima di salvare, lo salva chi l'ha visto → `live: who sees it and stays alone still has it saved`
- [x] Con un server che non lo fa ancora, tutto va come prima → `live: next to a server of 0.8.0 the word still arrives, and no change is given to it` e `live: with a server of before everything goes on as before`
- [x] Messaggi persi, doppi, in ritardo, falsi o troppo lunghi non fanno danni → prove unitarie `passing:` e `together: told to each other as well`, prove del server `change:`
- [x] Quando una persona viene tolta la chiave cambia, e la chiave non finisce nella copia scaricata → prove unitarie `passing:`
- [ ] Con due account veri si vede meno attesa di prima → by hand: `http://localhost:5173/?speed` con due profili, dopo aver aggiornato il server di prova

## Fuori

Foto e file: il loro tempo è quello del caricamento. Chi guarda soltanto da un link continua a leggere da dove è salvato.
