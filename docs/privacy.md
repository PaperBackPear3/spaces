# Che cosa esce dal dispositivo

Tutto quello che l'app manda fuori, a chi, perché e per quanto resta. Se una modifica fa uscire qualcosa di nuovo, si scrive qui nello stesso momento. È un elenco di fatti tecnici, non un testo legale: la pagina sulla privacy per chi usa l'app nascerà da qui, e la rilegge una persona.

Chi non collega niente e non incolla link non manda niente a nessuno: spazi, note e foto restano nel suo browser.

| Quando | Che cosa | A chi | Quanto resta |
| --- | --- | --- | --- |
| Si apre il sito | L'indirizzo internet, come per ogni sito | GitHub, che ospita le pagine | Secondo le regole di GitHub |
| Si collega Google Drive | Spazi, note, foto e file, nel Drive della persona, in una cartella "spaces". Cartelle e file portano il nome degli spazi | Google | Finché la persona non li cancella |
| Si condivide uno spazio | Quello che c'è dentro, il nome e il colore del profilo, chi è lì adesso | Chi è nello spazio, attraverso Drive | Finché lo spazio esiste |
| Si condivide uno spazio | Sulla cartella, una riga con il nome dello spazio e il link per aprirlo; sui file dello spazio, quale è quello delle foto e in che cartella stanno | Chi può vedere la cartella, attraverso Drive | Finché la cartella esiste |
| Si cerca uno spazio condiviso | Niente di nuovo: la finestra è di Google, e l'app riceve solo i file che la persona sceglie | Google | Secondo le regole di Google |
| Si tocca "Mostra foto" in uno spazio di un altro | Niente di nuovo: la finestra è di Google, e l'app riceve il file delle foto di quello spazio, se la persona lo sceglie | Google | Secondo le regole di Google |
| Si invita qualcuno per email | L'indirizzo email dell'invitato | Google, che manda la mail | Secondo le regole di Google |
| Si incolla un link di uno dei siti in `src/previews` | L'indirizzo del link, una volta, senza cookie, solo da chi lo incolla | Quel sito | Secondo le regole di quel sito |
| Si resta collegati a Drive (con il nostro server) | Il permesso di Google per i soli file dell'app | Il nostro server, che lo chiude e lo ridà al dispositivo | Non lo conserva |
| Si vedono le mani (con il nostro server) | Il permesso breve, quale spazio è aperto, il numero con cui Google identifica la persona, la posizione della mano | Il nostro server; agli altri nello spazio arrivano il numero e la posizione | Non lo conserva |
| Si cambia qualcosa in uno spazio dove adesso c'è un'altra persona (con il nostro server) | Quello che è appena cambiato, chiuso con una chiave che il server non ha. Il server vede chi, in quale spazio, quando e quanto è lungo. Mai le foto e i file, né quello che c'era prima | Il nostro server, che lo passa a chi è nello spazio e può modificarlo | Non lo conserva. Lo stesso cambiamento si salva come sempre su Drive |
| Si è salvato, in uno spazio dove adesso c'è un'altra persona (con il nostro server) | Solo che c'è qualcosa di nuovo | Il nostro server, che lo dice agli altri | Non lo conserva |
| Si usa il nostro server | L'indirizzo internet, per limitare gli abusi. Gli altri non lo vedono | Cloudflare, che lo ospita | Secondo le regole di Cloudflare |

**La chiave di quello che passa dal nostro server.** Sta nel documento dello spazio, quindi la ha chi può aprirlo: le persone invitate e, se lo spazio è aperto a chi ha il link, anche chi guarda soltanto. A chi guarda non serve: legge già lo spazio, e per ricevere o mandare qualcosa il server chiede prima a Google se può modificarlo. Quando una persona viene tolta, la chiave cambia alla prima modifica di chi se n'è accorto, e lei non può più leggere quella nuova; chi era già dentro smette di ricevere entro cinque minuti, quando il server lo richiede a Google, e quello che manda non viene più ascoltato da chi sa già che è stato tolto. La chiave non va nella copia che si scarica.

**Fin dove arriva.** Il server non può aprire quello che passa. Ma per far entrare qualcuno riceve, per un momento e senza conservarlo, il suo permesso breve di Google, e con quello si potrebbero leggere i file dell'app. Il programma lo usa solo per chiedere chi è e se può modificare. Chi comanda il server potrebbe cambiare il programma: per questo il codice è pubblico, e l'accesso a Cloudflare va protetto.

**I link che portano qualcosa.** Un link può avere dentro una nota o un elenco, da mettere in uno spazio (`#add=`): lo scrive chiunque, per esempio Claude con il piccolo programma in `mcp/`. Quello che viene dopo il `#` il browser non lo manda a nessun sito, l'app lo toglie subito dall'indirizzo, e non scrive niente finché la persona non tocca "Metti qui". L'indirizzo intero può restare nella cronologia del browser, e andare con quella dove la persona la tiene sincronizzata. Il programma in `mcp/` non accede a niente, non salva niente e non può leggere gli spazi: a Claude non arriva niente di quello che c'è dentro.

**Che cosa resta sul dispositivo, e fino a quando.** Spazi, note, foto, file, nome e colore, bozze e posizioni stanno nel browser, senza password. Di ogni spazio c'è anche un elenco breve per l'agenda: le cose da fare e i giorni che devono ancora venire, con il testo, il giorno, chi c'è sopra e il nome dello spazio. È una copia di quello che è già lì, non va da nessuna parte, e se ne va insieme al resto quando si esce o si collega un altro account. Con Drive collegato ci sono anche il permesso di Google, che dura un'ora, e con il nostro server la chiave che lo rinnova. Accanto ai documenti è scritto di quale account sono, con il numero con cui Google lo identifica: mai con l'indirizzo o il nome. Quando il permesso finisce da solo resta tutto lì, perché quasi sempre torna la stessa persona. Se ne va in tre casi: si esce, si collega un altro account, o si cancellano i dati del browser.

**Quando si esce.** "Esci dall'account" manda prima quello che manca, poi cancella tutto quello che c'è scritto sopra. Restano solo l'app stessa, per aprirla senza rete, un codice casuale nuovo per il dispositivo e il fatto che la prossima volta bisogna scegliere l'account. Su Drive resta tutto. Non avvisa nessuno: per Google l'app resta autorizzata, anche per gli altri dispositivi, e si toglie da <https://myaccount.google.com/connections>. L'accesso al proprio account Google nel browser è un'altra cosa: si chiude da Google.

**Se si collega un altro account.** A Google si chiede prima di tutto chi è, e fino alla risposta non parte e non arriva nient'altro. Le cose di prima non vanno mai sul suo Drive, e le sue non vanno su quello di prima.

**Se due account si erano già mescolati.** Entrando in uno spazio dell'altro, quello che c'era scritto solo nella propria copia non gli arriva: resta in uno spazio a parte. L'identificatore nuovo che si prende (nei calendari e nelle partite degli spazi condivisi) è calcolato dal numero con cui Google identifica la persona, e chi è in quegli spazi vede già quel numero.

**Il limite.** Chi usa il dispositivo prima che si esca vede tutto, anche se il permesso è finito, e può scaricarne una copia. Su un computer di altri bisogna uscire. Una copia già scaricata, e quello che è stato copiato negli appunti, restano dove sono. "Tutto era già su Drive" vuol dire che c'era quando è stato mandato: se poi qualcuno l'ha cancellato da lì, il dispositivo non può saperlo senza il permesso di quell'account.

**Chi vede che cosa su Drive.** La cartella "spaces" e la mappa non si condividono mai. Chi è invitato in uno spazio vede solo la cartella di quello.

Non ci sono statistiche, pubblicità o strumenti che seguono le persone. I dispositivi non si collegano mai tra loro.
