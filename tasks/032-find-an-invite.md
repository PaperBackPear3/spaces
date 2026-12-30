# 032 Trovare uno spazio a cui si è invitati

## Perché

Chi è invitato riceve la notifica di Drive, la apre e trova due file. Nell'app lo spazio non c'è, se non si apre il link scritto nella mail. Successo al proprietario con due account veri, con la 0.7.0. L'app non può elencare quello che altri hanno condiviso: Google glielo lascia vedere solo dopo che la persona ha scelto i file.

## Criteri

- [ ] Chi è collegato e non ha ancora niente trova sulla mappa vuota un pulsante per entrare in uno spazio condiviso, senza avere il link → `invite: found from the empty map, with no link`
- [ ] Il pulsante c'è anche nelle impostazioni, accanto ai propri spazi, e collega chi non lo è ancora → `invite: found from the settings, also before connecting`
- [ ] Si vede tutto e si tocca su telefono, flip, fold, tablet e computer → `invite: the button to come in is in sight`
- [ ] Basta scegliere un file: l'altro è già lì da confermare → `invite: one file is enough to go on`
- [ ] Chi si ferma a metà riprende da lì, senza ricominciare → `invite: stopped halfway, one goes on from there`
- [ ] Chi chiude la finestra senza scegliere non vede errori e resta dov'era → `invite: closing the window changes nothing`
- [ ] Un file che non è di uno spazio viene rifiutato con parole semplici → `invite: a file that is not of a space is refused`
- [ ] Dove l'archivio non sa farlo, il pulsante non c'è → `invite: no button where it cannot be done`
- [ ] Su iPhone e iPad si passa dalla pagina di Google e si torna nello spazio → `invite: on an iPhone, through the page of the storage`
- [ ] La mail comincia con il link dell'app e dice che il pulsante di Drive mostra solo i file → `invite by email: the folder is shared and the other comes in`
- [ ] Anche nella cartella su Drive c'è scritto come aprire lo spazio → `invite: the folder says how to open the space`
- [ ] Con due account veri: la finestra mostra davvero i file condivisi, e solo quelli → by hand: due account Google, Android e computer
- [ ] Con un iPhone o un iPad vero: si sceglie nella pagina di Google e si torna nello spazio → by hand

## Fuori

- Far comparire lo spazio da solo: servirebbe il permesso di vedere tutto il Drive, o il nostro server.
- Il pulsante "Apri con" dentro Drive: va prima configurato nella console di Google.

## Per il rilascio

- it: "Ti hanno invitato ma non trovi il link? Tocca «Entra in uno spazio condiviso», sulla mappa vuota o nelle impostazioni, e scegli i suoi file" · en: "Invited, but can’t find the link? Tap “Join a shared space”, on the empty map or in the settings, and choose its files"
- it: "La mail di invito comincia con il link che apre lo spazio" · en: "The invite email starts with the link that opens the space"
