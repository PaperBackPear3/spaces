# 039 Ogni spazio ha la sua casa

Da fare prima di aggiungere un secondo archivio condivisibile, e non prima della [033](033-one-folder-on-drive.md) e della [035](035-ready-to-change-our-mind.md). La regola però vale da subito: niente di nuovo deve dare per scontato che l'archivio sia uno.

## Perché

Domani una persona potrà tenere le sue cose su Drive e un'altra sul nostro archivio, e devono poter stare nello stesso spazio (richiesta del 2026-12-30).

## Com'è oggi

- **Già pronto:** l'app non nomina mai Drive, i documenti e le foto si chiamano allo stesso modo in ogni archivio, due copie si uniscono senza perdere niente, l'invito dice già da che archivio viene (`#invite=drive.…`), e così la richiesta per le mani al nostro server.
- **Manca:** l'app usa un archivio lontano solo alla volta (`using.far`, `store.far`). Chi cambia archivio li cambia tutti insieme.

## Come

- **Uno spazio vive in un posto solo, la sua casa**, e chi è dentro legge e scrive lì, dovunque tenga gli spazi suoi. Tenere due copie uguali su due archivi vorrebbe qualcuno sempre acceso a copiare, e due elenchi di chi può entrare.
- **La casa di ogni spazio è scritta sulla mappa della persona**, il solo documento che nessun altro può scrivere.
- **Più archivi insieme, senza che l'app lo sappia:** un archivio che ne contiene altri (`src/storage/many.ts`) guarda di quale spazio si parla e gira la richiesta alla sua casa. Ha la stessa forma di tutti, quindi `Store` e `src/app.ts` non cambiano. Se una casa non risponde, le altre continuano.
- **Chi può entrare dipende dalla casa:**

| Casa dello spazio | Chi tiene le sue cose su Drive | Chi le tiene sul nostro archivio |
| --- | --- | --- |
| Drive di qualcuno | entra come oggi | entra solo se ha anche un account Google e lo collega |
| Nostro archivio | entra collegandosi anche lì, una volta | entra |

- **Quindi uno spazio misto sta di solito sul nostro archivio**: nessuno può scrivere sul Drive di un altro senza un account Google.
- **Cambiare casa:** solo il proprietario. Si copia tutto, foto comprese, si controlla che ci sia, e nella casa vecchia resta scritto dove è andato, così gli altri ci arrivano. L'identificativo dello spazio non cambia. Quello che qualcuno ha scritto intanto nella casa vecchia viene unito.
- **Chi è chi:** l'identificativo di una persona porta con sé l'archivio (`drive:…`). Se lo spazio cambia casa, segni sul calendario e posti nei giochi restano suoi: per questo `env.mine` è già un elenco.
- **Privacy:** su un nostro archivio i contenuti passano da noi, cosa che oggi non succede. Prima di accenderlo va scritto in `docs/privacy.md` e va detto a chi entra in uno spazio che ci vive.

## Criteri

Con due archivi finti, uno che assomiglia a Drive e uno no:

- [ ] Due persone che tengono le loro cose in archivi diversi scrivono nello stesso spazio, e ognuna vede l'altra → `homes: two storages, one space`
- [ ] Ogni spazio finisce solo nella sua casa, e la mappa solo in quella della persona → `homes: nothing goes to the wrong one`
- [ ] Una casa che non risponde non ferma le altre, e il profilo dice quale è → `homes: one is down, the others go on`
- [ ] Mani, giochi, calendario, foto e inviti funzionano in uno spazio misto → `homes: everything works in a mixed space`
- [ ] Uno spazio che cambia casa non perde niente, anche se ci si ferma a metà o qualcuno scrive intanto → `homes: moving loses nothing`
- [ ] Uscire dall'account controlla tutte le case prima di svuotare il dispositivo → `homes: leaving looks everywhere`
- [ ] Aggiungere un archivio tocca solo la sua cartella e `src/composition.ts` → prova unitaria

## Fuori

Il nostro archivio: qui si prepara il posto dove metterlo.
