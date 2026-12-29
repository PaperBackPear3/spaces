# Anteprima dei file: catalogo e scelte per la 0.6

**Deciso il 29 dicembre 2026.** I criteri sono in [tasks/008](../tasks/008-file-previews.md). Prima della 0.6 un file era una card grigia con il nome: si poteva solo scaricare. L'obiettivo è quello di Anteprima sul Mac: si vede cos'è senza aprirlo, e si apre con due tocchi senza uscire dalla mappa.

**In breve:** i formati li leggono librerie famose, il modo di mostrarli lo facciamo noi. Un lettore PDF nostro non ha senso: quello di Mozilla è circa 3 MB di sorgenti, dieci volte tutta la nostra app.

## Come si vede un file

1. **La copertina, sulla mappa.** Chi aggiunge il file ne prepara un'immagine (la prima pagina, le prime righe), salvata nello spazio come una foto. Gli altri la vedono subito, senza scaricare nessuna libreria.
2. **Aperto, a tutto schermo.** "Apri" diventa la prima azione di ogni file, quindi bastano due tocchi. Si sfogliano le pagine, si ingrandisce, si chiude. Se un formato non si apre, resta "Scarica", come oggi.

**Niente parte da solo.** Audio e video aperti restano fermi e in silenzio finché la persona non tocca play, in ogni browser, anche riaprendo un file già visto. Nemmeno senza suono, e le copertine sono immagini ferme. Un tocco su play basta.

**I file aggiunti prima della 0.6** non hanno la copertina. La prima volta che li apre qualcuno che può modificare lo spazio, si prepara: senza un passo in Annulla e senza spostare il file. In uno spazio che si può solo guardare non succede.

## Catalogo

Il peso è quello scaricato (compresso), misurato il 29 dicembre 2026 sui file che l'app consegna davvero. Lo scarica solo chi aggiunge o apre un file di quel tipo.

### Nella 0.6

| File | Come | Peso | Licenza | Provato |
| --- | --- | --- | --- | --- |
| Audio: mp3, m4a, wav, flac, ogg | Browser | 0 | - | Il browser dichiara di leggerli |
| Video: mp4 (H.264), webm | Browser | 0 | - | Il browser dichiara di leggerli |
| SVG | Browser, come immagine: così non esegue codice | 0 | - | Sì |
| Testo, codice, JSON, HTML come testo | Browser | 0 | - | Sì |
| PDF | [pdf.js](https://github.com/mozilla/pdf.js), di Mozilla | 693 KB | Apache 2.0 | Sì |
| Word (docx) | [docx-preview](https://github.com/VolodymyrBaydalka/docxjs) e jszip | 48 KB | Apache 2.0, MIT | Sì |
| Excel, CSV (xlsx, xls, ods) | [SheetJS](https://docs.sheetjs.com) | 157 KB | Apache 2.0 | Sì, anche xlsb |
| Markdown | [marked](https://github.com/markedjs/marked) e [DOMPurify](https://github.com/cure53/DOMPurify) | 34 KB | MIT, Apache 2.0 | Sì |
| Zip: l'elenco di cosa c'è dentro | [fflate](https://github.com/101arrowz/fflate) | 13 KB | MIT | Sì |
| Foto HEIC dell'iPhone | [libheif](https://github.com/strukturag/libheif), solo dove il browser non le legge | 511 KB | LGPL 3.0 | Sì |

- **Il PDF pesa più di quanto stimato** (497 KB): c'è la versione per i telefoni meno recenti, e ci sono i pezzi per le scansioni e per i simboli.
- **"Provato"** vuol dire un file piccolo e semplice in Chromium e in WebKit, il motore di Safari. Mancano file veri e complicati, e telefoni veri.
- **HEIC:** [solo Safari le legge](https://caniuse.com/heif), e fino alla 0.6 negli altri browser l'app rispondeva che il file non si può aprire. Si convertono una volta, quando si aggiungono, e diventano foto normali.
- **I video dell'iPhone (HEVC)** in WebKit si dichiarano leggibili, nel Chromium di prova no. In Chrome vero va controllato.
- **SheetJS non si prende da npm.** Lì `xlsx` è fermo alla 0.18.5, con due falle note. La 0.20.3, che le corregge, sta solo sul loro sito. Usiamo `@e965/xlsx`: la stessa 0.20.3 ripubblicata su npm da altri, con la prova firmata di come è stata costruita. Così `npm audit` la controlla come le altre. Se un giorno non bastasse, il ripiego è `read-excel-file`, che però legge solo xlsx.
- **La LGPL di libheif** chiede di tenerla come file separato e sostituibile, e di citarla. È un file a parte, e le licenze di tutte sono nelle impostazioni.

### Dopo, se qualcuno li chiede

| File | Con cosa | Peso | Perché non subito |
| --- | --- | --- | --- |
| PowerPoint (pptx) | @aiden0z/pptx-renderer | 392 KB | È giovane (157 stelle) e non ne ho trovata una matura. Intanto: icona e Scarica |
| Libri (epub) | foliate-js | 9 KB, più il lettore | È un modo di leggere, non un'anteprima |
| Modelli 3D (glb, stl) | three.js | 206 KB | Bello in uno spazio, ma raro |
| Eventi (ics) | ical.js | 22 KB | Meglio importarli nel nostro calendario |
| Email (eml) | postal-mime | 28 KB | Raro |
| Colori nel codice | highlight.js | 57 KB | Il testo semplice basta |

### No

- **Collegamenti dentro i documenti:** si vedono ma non portano da nessuna parte, tranne quelli a un altro punto dello stesso file. Da un file di qualcun altro non si esce per sbaglio.
- **Pages, Numbers, Keynote, doc, ppt, rtf:** formati chiusi o vecchi, e non ho cercato una libreria apposta. Icona e Scarica.
- **Photoshop, TIFF, dwg:** formati da lavoro. Icona e Scarica.

## Perché non un visualizzatore unico già pronto

- **@file-viewer/core** dichiara 306 estensioni, ma ha circa 37.000 download a settimana contro i 69 milioni di pdf.js. Porta anche la sua interfaccia, con tasti e menu diversi dai nostri. Dipenderemmo da un progetto solo per tutto.
- **react-doc-viewer** richiede React.
- **L'anteprima di Google Drive** non può funzionare: i nostri file stanno tutti dentro un unico file che Drive non sa leggere.

Una libreria per formato si cambia una alla volta: ognuna sta dietro la stessa interfaccia.

## Quanto costa

| | Tutto nostro | Librerie |
| --- | --- | --- |
| Codice da scrivere | Un lettore per formato: per il PDF, milioni di caratteri | L'interfaccia comune, più 20-60 righe per formato (stima) |
| Da mantenere | Ogni stranezza di ogni file | Aggiornamenti di sette progetti |
| Sicurezza | Le falle le troviamo noi, o nessuno | Le trovano in tanti, ma bisogna aggiornare |
| Download | Meno | 1,5 MB in tutto, contro i 156 KB della prima apertura. Solo quando servono |

Le librerie costano meno, ma non zero. Ecco il lavoro che resta a noi.

### 1. I file degli altri si aprono in una stanza chiusa

Un file può contenere codice ostile. Nel 2026 pdf.js ha avuto [una falla](https://github.com/advisories/GHSA-hq66-cqwq-w95j) che poteva eseguire codice aprendo un PDF, corretta nella 6.2.108. Quindi ogni lettore gira in un `iframe` senza rete e senza accesso ai dati della mappa.

**Provato:** Word, Excel e PDF si aprono lì dentro in entrambi i motori, e da lì rete, dati salvati e pagina restano irraggiungibili. Un dettaglio per chi lo scrive: in Chromium il worker di pdf.js si blocca se è un modulo, funziona se è classico.

### 2. L'uso senza rete non deve scaricare tutto

`sw.js` salva ogni file dell'app alla prima apertura. Con le librerie, chiunque scaricherebbe otto volte tanto senza aver mai visto un PDF. Per questo sono fuori dall'elenco: si salvano al primo uso, e una versione nuova dell'app non le butta. Chi apre un PDF per la prima volta senza rete legge che serve la rete.

### 3. I file grandi non devono riempire il dispositivo

Su Drive le foto e i file di uno spazio stanno in un unico pacchetto, che si rispedisce **intero** a ogni aggiunta: con 100 MB già dentro, una ricevuta ne spedisce 100. E quello che si aggiunge resta anche sul dispositivo. Un video non può seguire questa strada.

| | Dove sta | Sul dispositivo |
| --- | --- | --- |
| Foto e copertine | Nel pacchetto, come oggi | Sì: sono leggere e servono per disegnare la mappa |
| File fino a 10 MB | Nel pacchetto, come oggi | Solo da chi li aggiunge. Chi li apre li scarica e non li conserva |
| File più grandi | Un file a sé su Drive | Mai: solo la copertina |

**Perché chi li aggiunge ne tiene una copia.** Se due persone aggiungono un file nello stesso momento, una può sovrascrivere il pacchetto dell'altra. Il file perso torna solo perché chi l'aveva messo ce l'ha ancora. Toglierlo dal dispositivo per fare posto vorrebbe dire rischiare di perderlo.

**Come funzionano i file grandi.**

- Il file va su Drive da solo, a pezzi: se cade la linea riprende da dove era. Si può andare avanti con la mappa, o fermarlo.
- La card compare **solo quando è arrivato**. Chiudendo la pagina a metà non resta niente, né qui né su Drive.
- Sulla mappa c'è la copertina, e "Apri" porta alla pagina di Drive, che mostra i video senza scaricarli interi.
- Senza Drive collegato si legge che serve, con il tasto per collegarlo: poi il file parte senza sceglierlo di nuovo.
- Il file è di chi lo aggiunge e occupa il suo Drive. In uno spazio condiviso va nella cartella dello spazio, quindi lo aprono tutti.
- Spostando la card o lo spazio, il file va con loro. Se è di un'altra persona può farlo solo lei: chi c'è nell'altro spazio non potrebbe aprirlo.
- La copia di sicurezza ne riporta il nome e l'indirizzo, non il contenuto.

**Cosa resta su Drive.** Eliminando la card, il file resta su Drive finché non si elimina lo spazio: per liberare posto prima, va tolto da lì a mano. Un file tolto da Drive a mano lascia sulla mappa una card che porta a una pagina di Drive che dice che non c'è più.

**Provato con due account veri il 29 dicembre 2026:** chi è invitato può aggiungere un file nella cartella di chi ha creato lo spazio. L'altra persona però non lo vede da questa app finché non lo sceglie nel selettore di Google, mentre dalla pagina di Drive dovrebbe aprirlo (non provato). L'invio a pezzi è provato solo contro un Drive finto: la prova con due account veri è pronta in `tests/real`. Vedere il video dentro spaces invece che su Drive è un passo ancora successivo: ogni persona dovrebbe scegliere quel file nel selettore di Google.

Anche la copertina va nel pacchetto, accanto al file.

### 4. Tenerle aggiornate

Versioni esatte, e `npm audit` a ogni push: una falla seria in ciò che arriva alle persone ferma la pubblicazione. Cosa fare in quel caso è in [src/readers](../src/readers/README.md).

## Cosa abbiamo fatto noi, e se ha senso

In `src` ci sono circa 6.000 righe, più 3.000 di prove. Le uniche librerie esterne sono quelle che leggono i file.

| Pezzo | Righe | Alternativa | Giudizio |
| --- | --- | --- | --- |
| Mappa e gesti | 610 | Konva, PixiJS, tldraw | **Tenere.** È ciò che rende spaces diversa, e tldraw ha una licenza sua |
| Documenti e unione | 390 | Yjs, Automerge | **Tenere.** Risolvono un problema che non abbiamo: due persone nella stessa frase |
| Google Drive | 850 | Nessuna che faccia questo | **Tenere.** È il pezzo più grosso, provato con account veri il 29 dicembre 2026 |
| Cartoline dei link | 290 | Nessuna senza un server | **Tenere.** Piccolo, ma si rompe quando un sito cambia |
| Giochi, calendario, card | 680 | - | **Tenere.** È il contenuto |
| Tasti e pannelli | 430 | Preact (4 KB) | **Tenere.** Rivedere se i pannelli crescono |
| Uso senza rete | 21 | Workbox | **Tenere**, con la modifica del punto 2 |
| Lettura dei file | 0 | Quelle del catalogo | **Librerie** |

**Ha senso gestirlo noi? Sì, tranne i formati dei file.** La regola: a mano ciò che rende spaces diversa o che sta in poche righe; librerie quando il problema è di tutti e il formato lo decide qualcun altro.

Il rischio vero non è una libreria mancante:

- **`src/app.ts` ha più di 1.000 righe**, quasi un quinto del codice. Il visualizzatore deve nascere fuori da lì.
- Drive è stato provato con due account veri, ma in un solo browser: mancano telefoni e Safari.

## In che ordine

1. **La base:** interfaccia comune (`src/ports/viewer.ts`), stanza chiusa, copertina, tutto schermo, uso senza rete. Con i formati del browser: audio, video, SVG, testo.
2. **PDF e HEIC**, i più utili ogni giorno.
3. **Word, Excel, Markdown, zip.**
4. **I file grandi, solo su Drive:** [tasks/010](../tasks/010-big-files.md). Fatto, da provare con account veri.

Ogni passo si può pubblicare da solo. I criteri si scrivono in `tasks/` prima del codice.

## Deciso

- Librerie per i formati, visualizzatore nostro.
- Audio e video non partono mai da soli.
- PowerPoint fuori dalla 0.6: icona e Scarica.
- I file sopra i 10 MB non si salvano sul dispositivo: stanno su Drive, da soli.
