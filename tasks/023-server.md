# 023 Un piccolo server: collegati a lungo, e le mani dal vivo

Prende il posto di [011](011-hands-server.md) e del "Dopo" di [021](021-stay-connected.md).

## Perché

Google dà un permesso lungo solo a chi può custodire un segreto, e una pagina non può. Le mani degli altri, senza passare da un server, farebbero conoscere a ognuno l'indirizzo internet degli altri. Un solo server piccolo risolve tutte e due le cose. Approvato dal proprietario il 29 dicembre 2026.

## La regola

- Il server è facoltativo. Senza, l'app resta quella di prima: circa un'ora di Drive, e il nome di chi c'è.
- Le due parti si spengono una senza l'altra.
- Spazi, note e foto non passano mai dal server. Il server non conserva niente.

## Criteri

Le prove del server girano su Cloudflare in locale con un Google inventato: `npm --prefix server test`.

### Restare collegati

- [ ] Collegato una volta, il giorno dopo Drive è collegato da solo, senza un tocco → `server: connected once, it is connected the next day without a tap`
- [ ] Il permesso si rinnova da solo mentre si usa l'app → `server: the permission is renewed by itself while the app is open`
- [ ] Se Google chiude il permesso, l'app dice perché e basta un tocco → `server: when the storage ends it, it says why and one tap is enough`
- [ ] Scollegando, il permesso sparisce da qui e da Google, e si può entrare con un altro account → `server: disconnecting takes it away here and there, and another account can come in`
- [ ] Con il server spento o irraggiungibile ci si collega come prima, con un tocco → `server: switched off or out of reach, one still connects as before`
- [ ] Senza un server configurato non cambia niente di quello che si vede → `server: without one, nothing of it is there`
- [ ] La pagina non può leggere il permesso lungo, e copiato su un altro dispositivo non apre niente → by hand: `npm --prefix server test`, "a stolen copy"
- [ ] Una richiesta da un altro sito, troppo grande, troppo frequente o senza firma viene rifiutata → by hand: `npm --prefix server test`, "refused"
- [ ] Nessun permesso compare in registri, errori, indirizzi o messaggi → by hand: `npm --prefix server test`, "never told"
- [ ] La chiave del server si può cambiare senza far rientrare nessuno → by hand: `npm --prefix server test`, "changing the key"

### Le mani

- [ ] In due nello stesso spazio, ognuno vede la mano dell'altro muoversi, con il nome e mai l'email → `hands: each sees the hand of the other move, with the name`
- [ ] Entra solo chi ha accesso a quello spazio, e chi lo perde esce entro 5 minuti → `hands: whose access is closed goes out`, e by hand: `npm --prefix server test`, "comes in"
- [ ] L'identità la dice l'archivio, non chi si collega → by hand: `npm --prefix server test`, "made up"
- [ ] I dispositivi non si collegano mai tra loro → `hands: each sees the hand of the other move, with the name`
- [ ] Una mano non prende mai un tocco, segue la mappa e sfuma quando sta ferma → `hands: a hand takes no tap, goes with the map and fades when still`
- [ ] Con le mattonelle, su schermi di forma diversa, la mano indica la stessa cosa → `hands: with tiles it points at the same thing on screens of another shape`
- [ ] Con più riquadri aperti le mani non si vedono e non parte niente, come il nome di chi c'è → `hands: with several panes there are none, and nothing leaves`
- [ ] Da soli, con la pagina nascosta o guardando da un link non parte nessuna posizione → `hands: nothing leaves while alone, hidden or only looking`
- [ ] Con "riduci movimento" le mani non scivolano → `hands: with less motion nothing glides`
- [ ] Se il server si ferma, lo spazio funziona come prima e restano i nomi → `hands: when the server goes away the space works and the names stay`

### Da provare con cose vere

- [ ] Account Google vero: collegare, chiudere, riaprire il giorno dopo → by hand: `docs/server.md`, "Controllare"
- [ ] Due account veri su due reti diverse: le mani si vedono → by hand: `docs/server.md`, "Controllare"
- [ ] iPhone, Safari e schermata Home: collegare, e accettare un invito → by hand
- [ ] La pagina sulla privacy dice che cosa vede il server → by hand

## Fuori

- **Le mani per chi guarda da un link.** Non ha un account, quindi il server non può sapere chi è.
- **Scollegare un solo dispositivo a distanza.** Il server non conserva niente, quindi non ha un elenco dei dispositivi. "Scollega" vale per tutti.
- **Un secondo archivio.** Il posto è pronto (`server/src/hands/storages.ts`), non è scritto.

## Per il rilascio

- it: "Colleghi Google Drive una volta sola: l'app resta collegata anche nei giorni dopo" · en: "Connect Google Drive once: the app stays connected on the following days too"
- it: "In uno spazio condiviso vedi le mani degli altri muoversi, con il nome" · en: "In a shared space you see the others' hands move, with their name"
- it: "Nelle impostazioni puoi scollegare Google Drive" · en: "You can disconnect Google Drive from the settings"
