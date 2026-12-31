# 048 Claude e gli altri agenti nei propri spazi (0.10)

## Perché

Si aggiunge un indirizzo al proprio agente (Claude, ChatGPT, altri), si entra con Google, e da lì si può dire "aggiungi il latte alla lista della spesa". Senza link e senza "Metti qui". Sostituisce il programma in `mcp/`.

## Come

Un MCP sul nostro server Cloudflare. L'agente entra con Google; il server legge e scrive su Drive per quella persona, solo mentre risponde.

**Il permesso.** Google dà al server un permesso lungo. Il server lo chiude con la sua chiave (come fa già per "restare collegati") e lo dà all'agente dentro il token. Il server non ne tiene copia. Chi ruba il token all'agente può usarlo finché non si scollega: qui non c'è la firma del dispositivo che c'è nell'app. Perciò il token dura un'ora, e quello che lo rinnova cambia ogni volta.

**Quello che va conservato** (cambiato il 31 dicembre 2026: il piano diceva "solo il codice già usato, per pochi minuti", e non bastava). Una riga per ogni agente fatto entrare: quante volte ha rinnovato, e quando, sotto un numero a caso. Non c'è scritto chi è la persona, né quale agente, né il permesso. Senza, "un rinnovo già usato scollega" e "scollega" non sarebbero veri. Sta in un Durable Object, che si cancella dopo 90 giorni senza uso.

**Scollegare un agente non toglie il permesso a Google.** Google toglie solo l'app intera, da tutti i dispositivi. Quello che l'agente ha in mano si apre solo qui, e da quel momento non vale più niente.

### Rotte nuove

| Rotta | Chi la chiama | Cosa fa |
| --- | --- | --- |
| `GET /.well-known/oauth-protected-resource/mcp` | l'agente | dice dove si entra |
| `GET /.well-known/oauth-authorization-server` | l'agente | dice come si entra |
| `GET /agents/enter` | il browser della persona | mostra quale agente chiede e che cosa potrà fare; poi Google |
| `POST /agents/enter` | il browser della persona | il sì della persona, poi si va da Google |
| `GET /agents/back` | Google | riporta la persona all'agente, con un codice che vale una volta |
| `POST /agents/token` | l'agente | dà e rinnova il token |
| `POST /agents/end` | l'agente | scollega |
| `POST /mcp` | l'agente | gli strumenti qui sotto |

Le sei di oggi (`/`, `/sign-in/start`, `/sign-in/renew`, `/sign-in/end`, `/hands/ticket`, `/hands/room`) non cambiano.

### Strumenti

| Strumento | Cosa fa | Richieste a Google |
| --- | --- | --- |
| `spaces` | nomi degli spazi, e quali sono condivisi | 3 |
| `read` | che cosa c'è in uno spazio: ogni cosa con il suo tipo e quello che c'è scritto | 4 |
| `open` | che cosa c'è in una foto o in un file | 6 |
| `days` | che cosa c'è in certi giorni, in tutti gli spazi | 3, più una per spazio, al massimo 20 spazi |
| `add` | una nota, una lista, un calendario o uno spazio | circa 10 |
| `change` | in una lista o in un calendario: aggiunge righe, le cambia, le sposta di giorno, le spunta, segna che la persona c'è | circa 10 |

Il piano ne aveva cinque, uno per gesto (`add_line`, `tick`…). Con spazi, calendario e file sarebbero diventati undici: chiesto dal proprietario di averne pochi. Ogni cosa ha un tipo e un id, e un tipo nuovo non porta uno strumento nuovo.

Niente eliminare, invitare, aggiungere foto e file. Due permessi separati, leggere e scrivere: chi vuole dà solo il primo.

### Che si veda subito

Dopo aver scritto su Drive, il server dice "c'è qualcosa di nuovo" nella stanza dello spazio, come fa già l'app quando salva (`news`): chi ha lo spazio aperto vede la riga dell'agente dopo pochi secondi. Passare solo dalla stanza, senza Drive, non basta: la stanza non conserva niente, e con l'app chiusa la riga andrebbe persa.

**Niente si perde.** Un dispositivo tiene una sua copia e rimette quello che non trova; il server no. Perciò rilegge subito dopo aver scritto, e ancora dopo qualche secondo, e se qualcuno ci ha scritto sopra riscrive.

### Quanto cambia

- **Server:** una cartella nuova `server/src/agents/`, circa quanto tutto il server di oggi (31 KB). Riusa `core/document.ts` e `content/lines.ts`, che non toccano la pagina, e parte di `storage/drive`.
- **App:** quasi niente: un tasto nel profilo per copiare l'indirizzo. Il piano diceva anche di segnare "un agente di…" su quello che scrive: l'app oggi non mostra chi ha scritto una nota, nemmeno tra persone, quindi non c'è dove metterlo.
- **`docs/privacy.md` e la regola in CLAUDE.md:** oggi dicono che il server non può leggere quello che si scrive. Con un agente collegato può, mentre risponde. Quello che legge arriva anche a chi fa l'agente. Per chi non collega un agente non cambia niente.

## Le due prove, fatte il 31 dicembre 2026

1. Google mostra all'agente gli stessi file che mostra all'app: entrando da Claude Code, con un account di prova, si vedono i suoi spazi.
2. Il tempo di calcolo. Una richiesta normale su Cloudflare è stata fermata a circa 2 secondi (e ne sono promessi 10 millesimi); un Durable Object ne ha fatti più di 8. Quindi il lavoro si fa nell'oggetto dell'agente, e uno spazio grande ci sta senza pagare.

## Criteri

- [ ] Senza essere entrati non si legge e non si scrive niente → by hand: `npm --prefix server test`, "agents"
- [ ] La pagina d'ingresso dice quale agente chiede e che cosa potrà fare, e senza il sì non succede niente → by hand: `npm --prefix server test`, "agents"
- [ ] Un codice vale una volta, un token vale un'ora e solo per questo server, un rinnovo già usato scollega → by hand: `npm --prefix server test`, "agents"
- [ ] Chi ha dato solo il permesso di leggere non può scrivere → by hand: `npm --prefix server test`, "agents"
- [ ] Una riga aggiunta da un agente mentre un'altra persona scrive nello stesso spazio: restano tutte e due → by hand: `npm --prefix server test`, "agents: two write at once and nothing is lost"
- [ ] Crea uno spazio, sulla prima pagina o dentro un altro, uguale a quelli dell'app → by hand: `npm --prefix server test`, "agents: it makes a space"
- [ ] Dice che cosa c'è nei giorni di tutti gli spazi, sposta un impegno, segna che la persona c'è, e non dice mai chi sono gli altri → by hand: `npm --prefix server test`, "agents: it knows what is on the days"
- [ ] Apre foto, PDF e testi, e di quello che non sa leggere lo dice → by hand: `npm --prefix server test`, "agents: it opens a photo"
- [ ] In uno spazio che si può solo guardare l'agente non scrive → by hand: `npm --prefix server test`, "agents"
- [ ] Quello che un agente aggiunge compare da solo a chi ha lo spazio aperto → `agents: what an agent adds appears by itself to who has the space open, and what they add stays`
- [ ] L'indirizzo è a un tocco dal profilo, solo con Drive collegato → `agents: the address is one tap away, only for who has connected a storage`
- [ ] La pagina del sì sta in ogni schermo → `agents: the page where one says yes fits the screen, and only what one taps happens`
- [ ] Niente permessi o contenuti nei registri del server → by hand: `npm --prefix server test`, "agents"
- [ ] Da Claude vero: "aggiungi il latte alla lista della spesa", e la riga compare → by hand, con i due account di prova

## Cosa fa il proprietario

- Google Cloud, prima in `spaces-519210` e poi in `spaces-prod-132549`: aggiungere l'indirizzo `/agents/back` del server a quelli di ritorno.
- "Publish app" su Google, dopo la pagina pubblica sulla privacy: finché è in Testing l'ingresso scade ogni 7 giorni.

## Fuori

La registrazione degli agenti (`/agents/register`, deciso il 31 dicembre 2026): è il modo vecchio di presentarsi, superato nelle regole di MCP del luglio 2026. L'agente si presenta con un indirizzo suo. Chi sa fare solo in quel modo non si collega. Spazi solo sul dispositivo, senza Drive: il server non può vederli. Eliminare, aggiungere foto e file, giochi. Più profili nello stesso collegamento: si collega l'indirizzo una volta per profilo, se l'agente lo permette.
