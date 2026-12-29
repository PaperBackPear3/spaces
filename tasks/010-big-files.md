# 010 File grandi, solo su Drive

## Perché

Un video riempirebbe il dispositivo di tutti. Sopra i 10 MB il file va su Drive e sul dispositivo resta solo la copertina. Il ragionamento è in [docs/files.md](../docs/files.md).

## Criteri

- [ ] Un file sopra i 10 MB va su Drive come file a sé, senza rispedire il pacchetto → `big files: sent alone`
- [ ] Sul dispositivo resta solo la copertina, anche a chi l'ha aggiunto → `big files: only the cover stays here`
- [ ] Apri porta alla pagina di Drive → `big files: open goes to drive`
- [ ] Senza Drive collegato si dice che serve, e non si salva niente; collegandolo da lì il file parte, senza sceglierlo di nuovo → `big files: without drive nothing is kept`
- [ ] Se l'invio si interrompe, o lo ferma chi lo manda, non resta una card che non porta a niente → `big files: an interrupted one leaves nothing broken`
- [ ] Se Drive non lascia aggiungere il file a chi è invitato, lo si dice → `big files: a refusal is told`
- [ ] Spostando uno spazio, il file resta raggiungibile da chi lo vede, anche quando lo spazio di prima viene buttato → `big files: they move with their space`
- [ ] Spostando insieme file e spazi, chi è nell'altro spazio li vede e li apre tutti, e un solo Annulla li riporta → `big files: a group of files and a space, seen by who is in the other one`
- [ ] Una card scritta da un altro, che nomina un file di un mio spazio, non lo sposta, non lo ripesca dal cestino e non me lo fa portare via → `big files: a card from somebody else …`, `big files: moving a card of somebody else takes nothing of mine along`
- [ ] Con le mattonelle il file grande trova un posto libero → `big files: among the tiles it finds a free place`
- [ ] La copia di sicurezza ne riporta il nome → `big files: the backup names them`
- [ ] Se cade la linea si riprende da dove si era → by hand: `npm test`, "the line drops"
- [ ] Un invitato aggiunge un video e chi ha creato lo spazio lo apre, e viceversa → by hand: due account Google veri

## Fuori

Vedere il video dentro spaces invece che su Drive.
