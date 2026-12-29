# 014 I miei contatti, e un link che basta da solo

Da fare in una versione prossima. Qui ci sono le strade, da scegliere prima di scrivere i criteri.

## Perché

Per invitare qualcuno oggi si scrive la sua email. Chi invita sempre le stesse persone vorrebbe sceglierle da un elenco. E a volte si vuole solo mandare un link in una chat, senza chiedere l'email a nessuno.

## Contatti: tre strade

1. **Le persone che ho già invitato.** Le loro email restano solo nella mia mappa, che non è mai condivisa. Nessun permesso nuovo. È la strada consigliata per iniziare.
2. **La rubrica del telefono.** Alcuni browser per Android la aprono da soli e danno all'app solo la persona scelta. Da verificare quali; dove non c'è, il tasto non compare.
3. **I contatti di Google.** Serve un permesso in più, che legge tutta la rubrica, e probabilmente una verifica di Google più lunga. Da verificare.

## Un link che basta da solo

**Come lo vuole il proprietario (29 dicembre 2026):** io creo il link, e il link dà accesso al mio spazio. Chi lo riceve lo apre e lo vede tra i suoi, senza dare permessi su nessun file e, per guardare, senza nemmeno collegare Drive. Se collega il suo Drive, può condividere anche i suoi spazi con me.

**Guardare.** Drive permette di aprire una cartella a "chiunque abbia il link", solo in lettura. La pagina la leggerebbe con la chiave del sito, senza accesso. La documentazione di Google lo descrive in generale, non per ogni chiamata: lo dice il pulsante 3 di `tests/real/drive.html`. Serve che la chiave del progetto possa usare Google Drive API.

**Modificare.** Qui Google mette un limite: con il permesso che chiede spaces, l'app tocca solo i file che ha creato o che la persona sceglie nella finestra di Google. Chi vuole anche scrivere passa da lì una volta, oppure scrive in un file suo che l'altra persona legge. Da decidere dopo la prova.

**Il prezzo.** Chiunque riceva il link, anche inoltrato, vede lo spazio, finché non lo si chiude. Deve quindi esserci un modo per chiuderlo.

## Condividere una cosa sola

Su Drive si condivide la cartella di uno spazio, non una nota o una foto. Una strada: "Condividi" su una cosa crea uno spazio nuovo con dentro una copia, e invita lì.
