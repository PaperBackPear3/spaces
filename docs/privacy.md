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
| Si salva qualcosa in uno spazio dove adesso c'è un'altra persona (con il nostro server) | Solo che quella persona ha cambiato lo spazio: non che cosa, né dove | Il nostro server, che lo dice a chi è nello spazio. Quello che è cambiato lo legge ognuno da Drive | Non lo conserva |
| Si usa il nostro server | L'indirizzo internet, per limitare gli abusi. Gli altri non lo vedono | Cloudflare, che lo ospita | Secondo le regole di Cloudflare |

**Che cosa resta sul dispositivo, e fino a quando.** Spazi, note, foto, file, nome e colore, bozze e posizioni stanno nel browser, senza password. Con Drive collegato ci sono anche il permesso di Google, che dura un'ora, e con il nostro server la chiave che lo rinnova. Accanto ai documenti è scritto di quale account sono, con il numero con cui Google lo identifica: mai con l'indirizzo o il nome. Quando il permesso finisce da solo resta tutto lì, perché quasi sempre torna la stessa persona. Se ne va in tre casi: si esce, si collega un altro account, o si cancellano i dati del browser.

**Quando si esce.** "Esci dall'account" manda prima quello che manca, poi cancella tutto quello che c'è scritto sopra. Restano solo l'app stessa, per aprirla senza rete, un codice casuale nuovo per il dispositivo e il fatto che la prossima volta bisogna scegliere l'account. Su Drive resta tutto. Non avvisa nessuno: per Google l'app resta autorizzata, anche per gli altri dispositivi, e si toglie da <https://myaccount.google.com/connections>. L'accesso al proprio account Google nel browser è un'altra cosa: si chiude da Google.

**Se si collega un altro account.** A Google si chiede prima di tutto chi è, e fino alla risposta non parte e non arriva nient'altro. Le cose di prima non vanno mai sul suo Drive, e le sue non vanno su quello di prima.

**Se due account si erano già mescolati.** Entrando in uno spazio dell'altro, quello che c'era scritto solo nella propria copia non gli arriva: resta in uno spazio a parte. L'identificatore nuovo che si prende (nei calendari e nelle partite degli spazi condivisi) è calcolato dal numero con cui Google identifica la persona, e chi è in quegli spazi vede già quel numero.

**Il limite.** Chi usa il dispositivo prima che si esca vede tutto, anche se il permesso è finito, e può scaricarne una copia. Su un computer di altri bisogna uscire. Una copia già scaricata, e quello che è stato copiato negli appunti, restano dove sono. "Tutto era già su Drive" vuol dire che c'era quando è stato mandato: se poi qualcuno l'ha cancellato da lì, il dispositivo non può saperlo senza il permesso di quell'account.

Non ci sono statistiche, pubblicità o strumenti che seguono le persone. I dispositivi non si collegano mai tra loro.
