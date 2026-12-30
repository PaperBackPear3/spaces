# 025 Uscire, e lasciare pulito un computer condiviso

## Perché

Oggi "Scollega Google Drive" c'è solo con il nostro server, e il sito pubblicato non lo ha: chi si è collegato non può uscire. E su un computer condiviso, uscendo, gli spazi restano lì. Chiesto dal proprietario il 30 dicembre 2026.

> Cambiata prima di uscire: si era deciso che "Esci" lasciasse qui gli spazi, con un secondo tasto per toglierli. Ma quello che resta finiva sul Drive di chi si collegava dopo. Ora c'è un tasto solo, e svuota: [031](031-one-device-two-accounts.md).

## La regola

- **Esci vale per questo dispositivo, con e senza server.** Togliere il permesso da Google lo toglie a tutti i dispositivi insieme ([Google](https://developers.google.com/identity/oauth2/web/reference/js-reference): "revokes all of the scopes that the user granted to the app"). Chi esce dal computer di un altro resterebbe fuori anche dal suo telefono. Quindi qui si dimentica tutto, e a Google non si chiede niente. Chi vuole togliere l'app da ogni dispositivo lo fa dalla pagina del suo account Google.
- **Dall'archivio non si cancella mai niente.** Gli spazi si tolgono solo da qui, tutti insieme o nessuno.

## Criteri

- [ ] Il tasto c'è sempre quando un archivio è collegato, anche senza server e anche ad accesso scaduto → `leaving: the way out is under the account, whole, also when its permission has ended`
- [ ] La volta dopo Google chiede con quale account entrare; rientrando torna tutto: spazi condivisi, file grandi, aspetto, fissati e dump → `leaving: one tap, and it is like the first time; signing in brings everything back`
- [ ] Con il server, gli altri dispositivi restano collegati → `server: signing out is for this device only, and another account can come in`
- [ ] Un archivio che non sa uscire si lascia lo stesso → `leaving: a storage that cannot sign out is left all the same`
- [ ] Tutto il resto → [031](031-one-device-two-accounts.md)
- [ ] Con un account Google vero: Esci, poi Collega, e Google chiede quale account → by hand: `docs/server.md`, "Controllare"

## Fuori

- **Uscire da tutti i dispositivi insieme.** Si fa da <https://myaccount.google.com/connections>.
- **Togliere solo alcuni spazi.** Metà mappa confonde: o tutto o niente.

## Per il rilascio

Vedi [031](031-one-device-two-accounts.md).
