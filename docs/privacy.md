# Che cosa esce dal dispositivo

Tutto quello che l'app manda fuori, a chi, perché e per quanto resta. Se una modifica fa uscire qualcosa di nuovo, si scrive qui nello stesso momento. È un elenco di fatti tecnici, non un testo legale: la pagina sulla privacy per chi usa l'app nascerà da qui, e la rilegge una persona.

Chi non collega niente e non incolla link non manda niente a nessuno: spazi, note e foto restano nel suo browser.

| Quando | Che cosa | A chi | Quanto resta |
| --- | --- | --- | --- |
| Si apre il sito | L'indirizzo internet, come per ogni sito | GitHub, che ospita le pagine | Secondo le regole di GitHub |
| Si collega Google Drive | Spazi, note, foto e file, nel Drive della persona | Google | Finché la persona non li cancella |
| Si condivide uno spazio | Quello che c'è dentro, il nome e il colore del profilo, chi è lì adesso | Chi è nello spazio, attraverso Drive | Finché lo spazio esiste |
| Si condivide uno spazio | Sulla cartella, una riga con il nome dello spazio e il link per aprirlo; su ognuno dei due file, quale è l'altro | Chi può vedere la cartella, attraverso Drive | Finché la cartella esiste |
| Si cerca uno spazio condiviso | Niente di nuovo: la finestra è di Google, e l'app riceve solo i file che la persona sceglie | Google | Secondo le regole di Google |
| Si invita qualcuno per email | L'indirizzo email dell'invitato | Google, che manda la mail | Secondo le regole di Google |
| Si incolla un link di uno dei siti in `src/previews` | L'indirizzo del link, una volta, senza cookie, solo da chi lo incolla | Quel sito | Secondo le regole di quel sito |
| Si resta collegati a Drive (con il nostro server) | Il permesso di Google per i soli file dell'app | Il nostro server, che lo chiude e lo ridà al dispositivo | Non lo conserva |
| Si vedono le mani (con il nostro server) | Il permesso breve, quale spazio è aperto, il numero con cui Google identifica la persona, la posizione della mano | Il nostro server; agli altri nello spazio arrivano il numero e la posizione | Non lo conserva |
| Si usa il nostro server | L'indirizzo internet, per limitare gli abusi. Gli altri non lo vedono | Cloudflare, che lo ospita | Secondo le regole di Cloudflare |

Non ci sono statistiche, pubblicità o strumenti che seguono le persone. I dispositivi non si collegano mai tra loro.
