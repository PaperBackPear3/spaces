# 048 Claude e gli altri agenti nei propri spazi (0.10)

## Perché

Si aggiunge un indirizzo al proprio agente (Claude, ChatGPT, altri), si entra con Google, e da lì si può dire "aggiungi il latte alla lista della spesa". Senza link e senza "Metti qui". Sostituisce il programma in `mcp/`.

## Come

Un MCP sul nostro server Cloudflare. L'agente entra con Google; il server legge e scrive su Drive per quella persona, solo mentre risponde.

**Il permesso.** Google dà al server un permesso lungo. Il server lo chiude con la sua chiave (come fa già per "restare collegati") e lo dà all'agente dentro il token. Il server non ne tiene copia. Chi ruba il token all'agente può usarlo finché non si scollega: qui non c'è la firma del dispositivo che c'è nell'app. Perciò il token dura un'ora, e quello che lo rinnova cambia ogni volta.

**Quello che va conservato.** Solo per pochi minuti: il codice d'ingresso già usato, perché valga una volta sola. Sta in un Durable Object, che si cancella da sé. L'elenco degli agenti collegati non si conserva.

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

| Strumento | Cosa fa | Richieste a Google, stima |
| --- | --- | --- |
| `spaces` | nomi degli spazi, e quali sono condivisi | 2-3 |
| `read` | note, liste e giorni di uno spazio, come testo | 2-3 |
| `add` | una nota o una lista in uno spazio | 3-5 |
| `add_line` | una riga in una lista o in un giorno | 3-5 |
| `tick` | spunta o toglie la spunta | 3-5 |

Niente eliminare, spostare, invitare, foto e file. Due permessi separati, leggere e scrivere: chi vuole dà solo il primo.

### Che si veda subito

Dopo aver scritto su Drive, il server dice "c'è qualcosa di nuovo" nella stanza dello spazio, come fa già l'app quando salva (`news`): chi ha lo spazio aperto vede la riga dell'agente dopo pochi secondi. Passare solo dalla stanza, senza Drive, non basta: la stanza non conserva niente, e con l'app chiusa la riga andrebbe persa. La stanza oggi fa entrare le persone, non il server: è una piccola aggiunta.

### Quanto cambia

- **Server:** una cartella nuova `server/src/agents/`, circa quanto tutto il server di oggi (31 KB). Riusa `core/document.ts` e `content/lines.ts`, che non toccano la pagina, e parte di `storage/drive`.
- **App:** quasi niente: un tasto nel profilo per copiare l'indirizzo. Chi scrive è segnato come "un agente di…", così negli spazi condivisi si capisce.
- **`docs/privacy.md` e la regola in CLAUDE.md:** oggi dicono che il server non può leggere quello che si scrive. Con un agente collegato può, mentre risponde. Quello che legge arriva anche a chi fa l'agente. Per chi non collega un agente non cambia niente.

## Prima di tutto, due prove

1. Google dà a un'app solo i file che quell'app ha creato o che la persona ha scelto. Il server entra già con la stessa app Google della pagina (`server/src/signin/google.ts`), e con quei permessi la pagina vede i suoi file: quindi dovrebbe vederli anche l'agente. Resta da provare con un ingresso fatto dall'agente.
2. Il tempo di calcolo di `read` e `add_line` su uno spazio grande, su Cloudflare: il piano gratuito dà 10 ms per richiesta. Sul mio computer leggere, unire e riscrivere costa circa 1 ms per 100 cose, 3-5 ms per 1000 (300 KB), 26 ms per 4000 (1,2 MB). Uno spazio enorme non ci sta: o lo si dice, o si passa al piano da 5 dollari al mese.

## Criteri

- [ ] Senza essere entrati non si legge e non si scrive niente → by hand: `npm --prefix server test`, "agents"
- [ ] La pagina d'ingresso dice quale agente chiede e che cosa potrà fare, e senza il sì non succede niente → by hand: `npm --prefix server test`, "agents"
- [ ] Un codice vale una volta, un token vale un'ora e solo per questo server, un rinnovo già usato scollega → by hand: `npm --prefix server test`, "agents"
- [ ] Chi ha dato solo il permesso di leggere non può scrivere → by hand: `npm --prefix server test`, "agents"
- [ ] Una riga aggiunta da un agente mentre un'altra persona scrive nello stesso spazio: restano tutte e due → prova da scrivere, `agents: two write at once and nothing is lost`
- [ ] In uno spazio che si può solo guardare l'agente non scrive → by hand: `npm --prefix server test`, "agents"
- [ ] Niente permessi o contenuti nei registri del server → by hand: `npm --prefix server test`, "agents"
- [ ] Da Claude vero: "aggiungi il latte alla lista della spesa", e la riga compare → by hand, con i due account di prova

## Cosa fa il proprietario

- Google Cloud, prima in `spaces-519210` e poi in `spaces-prod-132549`: aggiungere l'indirizzo `/agents/back` del server a quelli di ritorno.
- "Publish app" su Google, dopo la pagina pubblica sulla privacy: finché è in Testing l'ingresso scade ogni 7 giorni.

## Fuori

La registrazione degli agenti (`/agents/register`, deciso il 31 dicembre 2026): è il modo vecchio di presentarsi, superato nelle regole di MCP del luglio 2026. L'agente si presenta con un indirizzo suo. Chi sa fare solo in quel modo non si collega. Spazi solo sul dispositivo, senza Drive: il server non può vederli. Eliminare, foto, file, giochi. Più profili nello stesso collegamento: si collega l'indirizzo una volta per profilo, se l'agente lo permette.
