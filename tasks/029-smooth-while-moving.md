# 029 Fluida mentre si muove

## Perché

Su un telefono con lo schermo veloce la mappa andava un po' a scatti mentre si ingrandiva o si entrava in uno spazio. Il browser rifaceva da capo le lettere di ogni nome a ogni fotogramma, perché ogni volta avevano una misura nuova. Chiesto dal proprietario dopo aver provato la 0.6.0.

## Criteri

- [ ] Mentre si ingrandisce, le lettere non si rifanno a ogni fotogramma → `speed: letters are not made again at every frame of a zoom (Pastello)`
- [ ] Lo stesso con le carte ritagliate → `speed: letters are not made again at every frame of a zoom (Ritagli)`
- [ ] Lo stesso con le mattonelle → `speed: letters are not made again at every frame of a zoom (Mattonelle)`
- [ ] Da ferma la mappa è identica a prima, punto per punto → `speed: when it stops the map is what it would have been without moving (Pastello)`
- [ ] Lo stesso con le mattonelle, subito dopo aver lasciato → `speed: when it stops the map is what it would have been without moving (Mattonelle)`
- [ ] Se nessuno tocca niente non si ridisegna niente → `speed: nothing is drawn while nobody does anything`
- [ ] Con `?speed` nell'indirizzo si legge quanto va veloce, e un tocco la fa andare come prima per sentire la differenza → `speed: asked for in the address, it says how fast it goes`
- [ ] La memoria in più resta sotto 24 MB → by hand: `npm test`, "memory stays within its budget"
- [ ] Sul telefono non va più a scatti → by hand: `?demo&speed` in due browser dello stesso telefono, ingrandendo per dieci secondi in ognuno

## Fuori

- **Disegnare con WebGL:** solo se `?speed` dice che il nostro lavoro è breve e i fotogrammi arrivano tardi lo stesso.
- **Un'app nativa:** la causa era quante volte si rifanno le lettere, non il fatto di essere in un browser.

## Per il rilascio

- it: "La mappa si muove più fluida, soprattutto sul telefono quando ingrandisci o entri in uno spazio" · en: "The map moves more smoothly, above all on a phone when you zoom or enter a space"
