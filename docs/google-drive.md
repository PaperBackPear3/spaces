# Collegare Google Drive

Serve una volta sola, a chi pubblica l'app. Chi la usa preme solo "Collega Google Drive".

> Passi presi dalla documentazione di Google il 29 dicembre 2026. Il collegamento è stato provato solo con un Drive finto: la prova vera è l'ultima sezione.

## 1. Preparare Google

Su [console.cloud.google.com](https://console.cloud.google.com), con un account personale:

1. Crea un progetto e copia il suo **numero**: è `VITE_GOOGLE_APP_ID`.
2. Abilita **Google Drive API** e **Google Picker API**.
3. Google Auth platform > Branding: nome, email, pubblico **External**.
4. Data Access: aggiungi `.../auth/drive.file`. È il permesso minimo: l'app vede solo i suoi file.
5. Clients > Create client > **Web application**. Come origini l'indirizzo del sito senza percorso (`https://paperbackpear3.github.io`) e `http://localhost:5173`. Come redirect URI l'indirizzo esatto della pagina, barra finale compresa (`https://paperbackpear3.github.io/spaces/`). Il client ID è `VITE_GOOGLE_CLIENT_ID`.
6. APIs & Services > Credentials > **API key**. Limitala ai siti `https://paperbackpear3.github.io/*` e `https://docs.google.com/*`, e alla sola Picker API. È `VITE_GOOGLE_API_KEY`.
7. Audience: in **Testing** aggiungi a mano le persone (massimo 100, e il consenso scade ogni 7 giorni). Con **Publish app** entra chiunque.

## 2. Dare i tre valori all'app

- Sul proprio computer: copia `.env.example` in `.env.local` e riempilo.
- Sul sito: nel repository, Settings > Secrets and variables > Actions > **Variables**, con gli stessi tre nomi.

Finiscono dentro la pagina, quindi non sono segreti: li protegge il legame con l'indirizzo del sito. Il *client secret*, che Google mostra accanto al client ID, non serve e non va messo da nessuna parte.

## 3. Come funziona un invito

1. Dentro uno spazio tocchi **Condividi**: i suoi due file (dati e immagini) finiscono in una cartella, e si apre la pagina di Drive di quella cartella.
2. La condividi lì come **Editor** con chi vuoi, come faresti con qualunque cartella.
3. Mandi il link che l'app ti fa copiare.
4. Chi lo apre tocca **Entra** e sceglie i due file. Google chiede di sceglierli una volta: è il prezzo del permesso minimo.

## 4. Da provare con due account veri

- [ ] Computer e Android: collegare, invitare, entrare, vedere le modifiche dell'altra persona entro 15 secondi.
- [ ] iPhone, in Safari e dalla schermata Home: qui si passa da una pagina intera di Google invece che da una finestra. È la parte meno sicura.
- [ ] Rientrare dopo un'ora: l'accesso scade e compare il tasto per riprendere.
- [ ] Scrivere in due nello stesso momento.
