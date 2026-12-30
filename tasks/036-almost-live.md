# 036 Quasi dal vivo

## Perché

In uno spazio condiviso quello che fa l'altra persona arrivava dopo 13-20 secondi, e una partita poteva bloccarsi: tutti e due leggevano "Tocca all'altra persona".

## Perché succedeva

- **Lento:** ognuno guardava su Drive ogni 15 secondi, e quello che si scriveva partiva dopo 5.
- **Bloccato:** il posto al gioco era segnato con un numero che sta nella mappa. Due account con una copia della stessa mappa avevano lo stesso numero, quindi per il gioco erano una persona sola.

## Criteri

- [x] Due persone nello stesso spazio giocano una partita intera, una mossa dopo l'altra, senza ricaricare → `live: a match between two people, one move after the other`
- [x] Lo stesso con due account che hanno la stessa mappa → `live: a match between two accounts that carry a copy of the same map`
- [x] Se tutti e due iniziano nello stesso momento la partita va avanti → prova unitaria `both start at the same moment`
- [x] Senza rete non si gioca al posto dell'altra persona → prova unitaria `alone the phone is passed around`
- [x] Chi entra per la prima volta viene notato entro una ventina di secondi, non tre minuti → `live: who comes in for the first time is noticed at the usual look`
- [x] Una nota arriva entro 5 secondi → `live: a note, and what is changed in it`
- [x] Pagina nuova con server vecchio: tutto come prima → `live: with a server of before everything goes on as before`
- [x] Il server dice solo che qualcosa è cambiato, non che cosa → prova del server `news: the others hear that there are some, not what they are`
- [x] Se Drive chiede di rallentare si torna al ritmo di prima → prove unitarie `together: a storage that asks to slow down` e `drive: asked to slow down once`
- [x] Su un dispositivo passato a un altro account ognuno gioca come sé stesso → `leaving: who comes next plays and marks as themselves`
- [x] Chi tocca appena la pagina si apre gioca e segna già come sé stesso → `leaving: who marks a day as soon as the page opens is already themselves`
- [ ] Con due account veri una mossa arriva in un paio di secondi → by hand: http://localhost:5173 con il server di prova aggiornato

## Le partite già cominciate

Tra due persone con mappe diverse vanno avanti: il posto preso con il numero di prima si riconosce ancora. Tra due account che hanno la stessa mappa restano ferme, perché il posto già scritto non dice di chi dei due è: "Rigioca" le fa ripartire.

## Quanto costa

Una mossa sono circa 5 richieste a Drive (270 unità su 1.000.000 al minuto per tutti) e un messaggio al nostro server. Due persone che cambiano qualcosa ogni 5 secondi, in un'ora: circa 3.600 richieste a Drive e 720 messaggi, che per Cloudflare valgono 36 richieste su 100.000 al giorno. Le mani ne usano molte di più.

## Fuori

Mandare la mossa stessa attraverso il nostro server: arriverebbe in meno di un secondo, ma i contenuti passerebbero da noi.

## Per il rilascio

- it: "Nello stesso spazio, quello che fa l'altra persona compare in un paio di secondi" · en: "In the same space, what the other person does shows up in a couple of seconds"
- it: "Le partite in due non si bloccano più: tocca sempre a uno solo" · en: "Games for two no longer get stuck: it is always somebody's turn"
