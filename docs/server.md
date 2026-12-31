# Il server

Serve a tre cose: restare collegati a Google Drive per molto tempo, vedere le mani degli altri, e far entrare Claude o un altro agente nei propri spazi, per chi lo vuole. Con le mani passa anche quello che si è appena cambiato, chiuso con una chiave che il server non ha, così gli altri lo vedono quasi subito. Non conserva niente di quello che si scrive: tutto si salva come sempre su Drive. È facoltativo: senza, l'app funziona come prima. Com'è fatto è scritto in [server/README.md](../server/README.md).

> Passi e nomi dei tasti presi dalla documentazione di Cloudflare, Google e GitHub il 29 dicembre 2026. Tutto è stato provato solo in locale, con un Google inventato: la prima prova vera è la sezione [Controllare](#controllare).

**Quattro regole.**

- I segreti si scrivono solo nel terminale, quando lo chiede il comando. Mai in un file del repository, in una chat o in una issue.
- Prima il server di prova, poi quello vero.
- Il piano è quello gratuito. Non serve una carta di pagamento: se il server finisce la sua parte gratuita si ferma fino a mezzanotte UTC, e l'app va avanti senza.

- Su Google resta nello "Standard Tier", quello di partenza, che non fa pagare. Non iscrivere il progetto allo "Scaled Tier": dal 1 aprile 2027 può costare ([Google](https://developers.google.com/workspace/drive/api/guides/quotas)).

I due server sono `spaces-test`, per l'app sul tuo computer, e `spaces`, per il sito. Hanno segreti separati.

## 1. L'account Cloudflare

Una volta sola.

1. Apri <https://dash.cloudflare.com/sign-up>.
2. Scrivi email e password.
3. Premi **Create Account**.
4. Apri l'email di Cloudflare e conferma l'indirizzo.
5. Attiva la verifica in due passaggi dal tuo profilo: chi entra lì comanda il server.
6. Nel terminale, dalla cartella del progetto: `cd server`
7. `npm ci`
8. `npx wrangler login`
9. Nella pagina che si apre, autorizza Wrangler.

## 2. Google, per il server di prova

Usa un progetto Google di prova, separato da quello vero, preparato come in [google-drive.md](google-drive.md). In [console.cloud.google.com](https://console.cloud.google.com), con il progetto di prova scelto in alto:

1. Apri **Google Auth Platform** > **Clients**.
2. Apri il client "Web application".
3. In **Authorized JavaScript origins** deve esserci `http://localhost:5173`.
4. In **Authorized redirect URIs** deve esserci `http://localhost:5173/`, con la barra finale. Per gli agenti aggiungi anche `https://spaces-test.NOME.workers.dev/agents/back`.
5. Premi **Add Secret**.
6. Lascia aperta la pagina: il segreto si vede solo adesso. Se lo perdi ne crei un altro (massimo due insieme).

## 3. Il server di prova

Nel terminale, dentro `server`:

1. Guarda che cosa verrebbe pubblicato, senza pubblicare: `npx wrangler deploy --env test --dry-run`
2. Pubblica: `npm run deploy:test`
3. La prima volta Cloudflare può chiederti di scegliere il nome del tuo indirizzo `workers.dev`: scrivilo e conferma. Tutti possono vederlo, quindi non metterci il tuo cognome.
4. Copia l'indirizzo che compare alla fine, `https://spaces-test.NOME.workers.dev`.
5. `npx wrangler secret put GOOGLE_CLIENT_ID --env test`
6. Incolla il client ID del progetto di prova e premi Invio.
7. `npx wrangler secret put GOOGLE_CLIENT_SECRET --env test`
8. Incolla il segreto del punto 2 e premi Invio.
9. Crea la chiave del server. Nessuno la vede, nemmeno tu, e non serve copiarla:

   ```bash
   node -e "process.stdout.write(crypto.getRandomValues(Buffer.alloc(32)).toString('base64'))" | npx wrangler secret put SEAL_KEY_A --env test
   ```

10. Apri l'indirizzo del punto 4 nel browser. Deve rispondere `{"signIn":true,"hands":true,"agents":true}`.

Poi, nel file `.env.local` nella cartella del progetto (sono indirizzi, non segreti):

```
VITE_SIGN_IN_SERVER=https://spaces-test.NOME.workers.dev
VITE_HANDS_SERVER=https://spaces-test.NOME.workers.dev
VITE_AGENTS_SERVER=https://spaces-test.NOME.workers.dev
```

Avvia l'app con `npm run dev` e passa a [Controllare](#controllare).

## 4. Il server vero

Solo quando la prova è andata bene.

1. Ripeti la sezione 2 sul progetto vero. L'origine è `https://paperbackpear3.github.io` e il redirect è `https://paperbackpear3.github.io/spaces/`.
2. Dentro `server`: `npm run deploy`
3. `npx wrangler secret put GOOGLE_CLIENT_ID --env=""`
4. Incolla il client ID vero.
5. `npx wrangler secret put GOOGLE_CLIENT_SECRET --env=""`
6. Incolla il segreto vero.
7. La chiave, diversa da quella di prova:

   ```bash
   node -e "process.stdout.write(crypto.getRandomValues(Buffer.alloc(32)).toString('base64'))" | npx wrangler secret put SEAL_KEY_A --env=""
   ```

8. Apri `https://spaces.NOME.workers.dev`. Deve rispondere `{"signIn":true,"hands":true,"agents":true}`.
9. Su GitHub, nel repository: **Settings** > **Secrets and variables** > **Actions** > scheda **Variables**.
10. Premi **New repository variable** e aggiungi `VITE_SIGN_IN_SERVER` con l'indirizzo del punto 8.
11. Fai lo stesso con `VITE_HANDS_SERVER`.
12. Fai un rilascio dell'app: le variabili entrano nella pagina quando viene costruita.
13. Quando hai finito: `npx wrangler logout`

### Accendere gli agenti

Google tiene al massimo 100 permessi lunghi per ogni persona e per ogni progetto; oltre, il più vecchio cade senza avviso. Ogni agente collegato, e ogni dispositivo, ne usa uno. Chi collega e scollega un agente decine di volte può quindi dover rientrare nell'app.

1. Su Google, nel progetto vero, aggiungi agli **Authorized redirect URIs** `https://spaces.NOME.workers.dev/agents/back`.
2. In `server/wrangler.jsonc`, nella parte del server vero, `AGENTS` deve essere `on`; poi `npm run deploy`.
3. Su GitHub aggiungi la variabile `VITE_AGENTS_SERVER`, con lo stesso indirizzo delle altre due, e fai un rilascio: compare il tasto nel profilo.

## 5. "Publish app"

Finché il progetto Google è in **Testing**, ogni permesso finisce dopo 7 giorni, anche con il server. L'app allora dice che il collegamento è scaduto, e basta un tocco.

1. Apri **Google Auth Platform** > **Audience**.
2. Premi **Publish app**.
3. Conferma. Lo stato diventa **In production**.

Da quel momento può entrare chiunque abbia un account Google. Il permesso che chiediamo (`drive.file`) non è tra quelli delicati, quindi non serve la revisione lunga ([Google](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)). Per mostrare nome e logo nella finestra Google può chiedere una verifica del marchio e una pagina sulla privacy: prima va scritta quella.

Un permesso finisce comunque se non si usa l'app per sei mesi, se la persona lo toglie dal suo account Google, o se si collegano più di 100 dispositivi con lo stesso account ([Google](https://developers.google.com/identity/protocols/oauth2)).

## Controllare

Restare collegati:

- [ ] Collega Google Drive dall'app. Si apre una finestra sola. **È la prova più importante**: dice che il vero Google accetta la firma del dispositivo.
- [ ] Lascia l'app aperta più di un'ora: nelle impostazioni resta "Tutto sincronizzato".
- [ ] Chiudi, e riapri il giorno dopo: è collegata senza toccare niente.
- [ ] Con due dispositivi collegati, su uno premi Impostazioni > **Esci dall'account**. Qui si svuota; l'altro resta collegato, anche dopo un'ora.
- [ ] Dove sei uscito premi **Collega Google Drive**: Google chiede con quale account. Prova anche con un altro: trova solo la sua mappa.
- [ ] Con due account sullo stesso browser, senza uscire: collega il primo, aspetta che il permesso finisca (o cancella `spaces.drive.session` dai dati del sito) e collega il secondo. Su nessuno dei due Drive arriva qualcosa dell'altro.
- [ ] La stessa prova sul sito senza server: anche lì Google chiede con quale account.
- [ ] Da iPhone, in Safari e dalla schermata Home: collega, e accetta un invito.

Le mani, con due account su due reti diverse (per esempio Wi-Fi e telefono):

- [ ] Nello stesso spazio condiviso ognuno vede la mano dell'altro, con il nome.
- [ ] Togli all'altra persona l'accesso alla cartella su Drive: entro cinque minuti la sua mano sparisce.

Gli agenti:

- [ ] Nel profilo premi **Copia l'indirizzo per Claude e altri agenti**, e aggiungilo a Claude tra i connettori. In Claude Code: `claude mcp add --transport http spaces INDIRIZZO`, poi `/mcp`.
- [ ] Si apre la nostra pagina con il nome dell'agente, poi Google. Alla fine l'agente dice che è collegato.
- [ ] Chiedi "aggiungi il latte alla lista della spesa", con lo spazio aperto nell'app: la riga compare da sola.
- [ ] Il giorno dopo funziona senza rientrare.

Il server:

- [ ] `npx wrangler tail --env=""` mentre usi l'app: arrivano le richieste, e nessuna riga contiene un permesso di Google. Chiudi con Ctrl+C. Da qui si possono vedere anche gli indirizzi internet delle persone: aprilo solo per capire un problema, e non salvarlo né condividerlo.

Se qualcosa non va:

| Cosa vedi | Che cosa vuol dire |
| --- | --- |
| `"signIn":false` | Manca un segreto, o `SIGN_IN` non è `on` |
| `"hands":false` | Manca `SEAL_KEY_A`, o `HANDS` non è `on` |
| `"agents":false` | Manca un segreto, o `AGENTS` non è `on` |
| Entrando da un agente Google dice `redirect_uri_mismatch` | Manca `/agents/back` tra gli indirizzi del client Google |
| Google dice `origin_mismatch` o `redirect_uri_mismatch` | L'indirizzo nel client Google non è identico a quello della pagina |
| Ci si collega, ma dura un'ora | L'app non trova il server: controlla le due variabili e rifai il rilascio |
| L'indirizzo del server risponde "Error 1027" | È finita la parte gratuita di oggi. Riparte a mezzanotte UTC |

## Spegnere

Dal modo più rapido al più pulito. In tutti l'app continua a funzionare.

- **Tutto, subito.** Su Cloudflare: **Workers & Pages** > `spaces` > **Settings** > **Domains & Routes**, e su `workers.dev` premi **Disable**. Attenzione: la prossima pubblicazione lo riaccende.
- **Una parte sola.** In `server/wrangler.jsonc` metti `"SIGN_IN": "off"`, `"HANDS": "off"` oppure `"AGENTS": "off"`, poi `npm run deploy`. Senza `HANDS` si fermano sia le mani sia quello che passa subito agli altri: torna ad arrivare da Drive.
- **Per sempre.** Togli le due variabili da GitHub e fai un rilascio. Poi elimina il server da Cloudflare.

Spegnere non toglie i permessi già dati a Google, e nemmeno **Esci dall'account**, che vale per un dispositivo solo: ognuno può farlo da <https://myaccount.google.com/connections>.

## Cambiare le chiavi

**La chiave del server**, senza far rientrare nessuno:

1. Metti una chiave nuova nel posto libero, con il comando di prima e `SEAL_KEY_B` al posto di `SEAL_KEY_A`.
2. In `server/wrangler.jsonc` metti `"SEAL_WITH": "B"`, poi `npm run deploy`.
3. Aspetta qualche settimana: chi apre l'app passa alla chiave nuova da solo.
4. `npx wrangler secret delete SEAL_KEY_A --env=""`. Chi non ha più aperto l'app dovrà fare un tocco.

Se pensi che qualcuno l'abbia letta, fai il punto 4 subito.

**Il segreto di Google:**

1. **Google Auth Platform** > **Clients** > il client > **Add Secret**.
2. `npx wrangler secret put GOOGLE_CLIENT_SECRET --env=""`, e incolla quello nuovo.
3. Controlla di riuscire a collegarti.
4. Accanto al segreto vecchio premi **Disable**, e dopo qualche giorno eliminalo.

## Pubblicare il server da GitHub

Facoltativo: si può continuare dal terminale. I segreti di Google e la chiave restano su Cloudflare, GitHub non li vede mai.

Su Cloudflare:

1. Apri <https://dash.cloudflare.com/?to=/:account/api-tokens>, la pagina **Account API tokens**.
2. Premi **Create Token**.
3. Parti da zero, con una regola per l'account, e dai un solo permesso: **Workers Scripts**, in modifica (**Edit** o **Write**).
4. In **Token expiration** scegli **1 year**.
5. Premi **Continue to summary**, poi **Create token**.
6. Lascia aperta la pagina: il token si vede solo adesso.

Che basti quel permesso è una deduzione dalla sua descrizione, da confermare alla prima pubblicazione di prova. Se Cloudflare rifiuta, il modello pronto è **Edit Cloudflare Workers**, che però può fare di più.

Su GitHub, nel repository:

1. **Settings** > **Environments** > **New environment**.
2. Scrivi `server` e premi **Configure environment**.
3. In **Deployment branches and tags** scegli **Selected branches and tags** e aggiungi `main`.
4. In **Required reviewers** aggiungi te stesso, così ogni pubblicazione aspetta il tuo sì.
5. **Add environment secret**: `CLOUDFLARE_API_TOKEN`, con il token.
6. **Add environment variable**: `CLOUDFLARE_ACCOUNT_ID`. Lo trovi su Cloudflare in **Workers & Pages**, accanto ad **Account ID**.

Poi, ogni volta: **Actions** > **publish the server** > **Run workflow**, e scegli `test` o `real`. Le prove del server girano prima, e se una fallisce non si pubblica.

**Chi ha quel token** può cambiare il codice del server, quindi anche fargli dire i segreti. Per questo sta in un environment, e non parte da solo a ogni commit.
