# 047 · Aggiungere allo spazio da fuori, anche da Claude

## Perché

Chi lavora con Claude vuole che note di versione e cose da fare arrivino in un suo spazio, senza ricopiarle. Senza dare a nessuno le chiavi del proprio Drive e senza token salvati.

## Come

**Un link che porta le cose con sé.** Dopo il `#` dell'indirizzo c'è quello che si vuole aggiungere: un titolo e delle righe. Quello che sta dopo il `#` il browser non lo manda a nessun sito. L'app si apre, mostra la scheda pronta, e un tocco la mette nello spazio scelto. Scrive l'app, con l'accesso che la persona ha già: va bene con qualunque archivio.

**Un piccolo MCP** (`mcp/`, a parte come `server/`), sul computer di chi lo usa, con un solo strumento: `add`. Prepara il link e lo apre nel browser. Non si collega a Google, non ha un accesso suo, non legge niente.

## Le altre strade, e perché no

- **OIDC:** dice chi è una persona, non dà il permesso di scrivere sul suo Drive. Servirebbe comunque un token di Google.
- **Accesso con Google dall'MCP, token solo in memoria:** possibile, ma va rifatto a ogni avvio, vale solo per Drive, e chi ha il programma può leggere tutti i file dell'app.
- **Passare dal nostro server:** dovrebbe tenere un accesso al posto della persona, o vedere quello che scrive.

## Criteri

- [ ] Un link con un titolo e delle righe apre l'app con la cosa pronta nella sua barra. Finché non si tocca non è scritto niente, e la barra non copre i tasti → `arriving: it waits, and nothing is written before the tap`
- [ ] Un tocco la mette nello spazio dove si è, e Annulla la toglie → `arriving: one tap puts it in the space where one is, and undo takes it away`
- [ ] Lasciata stare non resta, e ricaricando la pagina non torna → `arriving: left alone it is gone, and it does not come back with the page`
- [ ] Un link ostile non esegue niente, non diventa un altro tipo di cosa e non fa partire richieste: è testo → `arriving: whoever writes the link cannot do anything else`
- [ ] Titolo, righe e numero di righe hanno un limite → by hand: `npm test`, "arriving"
- [ ] L'MCP ha un solo strumento, che propone. Non legge, non accede, non salva niente, e quello che c'è nel link non è mai un comando → by hand: `npm test`, "mcp"
- [ ] Da Claude alla lista nel proprio spazio, su un computer vero → by hand: chiedere a Claude di aggiungere una lista, poi "Metti qui"

## Fuori

Aggiungere senza il tocco di conferma: qualunque sito potrebbe scrivere negli spazi di chi apre un suo link. Leggere gli spazi da Claude: quello che legge uscirebbe dal dispositivo, e va deciso a parte.

Anche: un giorno o una persona già scritti sulle righe, e più schede con un link solo.
