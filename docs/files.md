# Anteprima dei file: catalogo e scelte per la 0.6

**Deciso il 29 dicembre 2026, non ancora scritto nel codice.** I criteri sono in [tasks/008](../tasks/008-file-previews.md). Oggi un file è una card grigia con il nome: si può solo scaricare. L'obiettivo è quello di Anteprima sul Mac: si vede cos'è senza aprirlo, e si apre con due tocchi senza uscire dalla mappa.

**In breve:** i formati li leggono librerie famose, il modo di mostrarli lo facciamo noi. Un lettore PDF nostro non ha senso: quello di Mozilla è circa 3 MB di sorgenti, dieci volte tutta la nostra app.

## Come si vede un file

1. **La copertina, sulla mappa.** Chi aggiunge il file ne prepara un'immagine (la prima pagina, le prime righe), salvata nello spazio come una foto. Gli altri la vedono subito, senza scaricare nessuna libreria.
2. **Aperto, a tutto schermo.** "Apri" diventa la prima azione di ogni file, quindi bastano due tocchi. Si sfogliano le pagine, si ingrandisce, si chiude. Se un formato non si apre, resta "Scarica", come oggi.

## Catalogo

Il peso è quello scaricato (compresso), misurato il 29 dicembre 2026 sulle versioni di quel giorno. Lo scarica solo chi aggiunge o apre un file di quel tipo.

### Nella 0.6

| File | Come | Peso | Licenza | Provato |
| --- | --- | --- | --- | --- |
| Audio: mp3, m4a, wav, flac, ogg | Browser | 0 | - | Il browser dichiara di leggerli |
| Video: mp4 (H.264), webm | Browser | 0 | - | Il browser dichiara di leggerli |
| SVG | Browser, come immagine: così non esegue codice | 0 | - | Sì |
| Testo, codice, JSON, HTML come testo | Browser | 0 | - | No |
| PDF | [pdf.js](https://github.com/mozilla/pdf.js), di Mozilla | 497 KB | Apache 2.0 | Sì |
| Word (docx) | [docx-preview](https://github.com/VolodymyrBaydalka/docxjs) | 49 KB | Apache 2.0 | Sì |
| Excel, CSV (xlsx, xls, ods) | [SheetJS](https://docs.sheetjs.com) | 155 KB | Apache 2.0 | Solo xlsx |
| Markdown | [marked](https://github.com/markedjs/marked) e [DOMPurify](https://github.com/cure53/DOMPurify) | 36 KB | MIT, Apache 2.0 | No |
| Zip: l'elenco di cosa c'è dentro | [fflate](https://github.com/101arrowz/fflate) | 4 KB | MIT | No |
| Foto HEIC dell'iPhone | [libheif](https://github.com/strukturag/libheif), solo dove il browser non le legge | 506 KB | LGPL 3.0 | Sì |

- **"Provato"** vuol dire un file piccolo e semplice in Chromium e in WebKit, il motore di Safari. Mancano file veri e complicati, e telefoni veri.
- **HEIC è un buco di oggi:** [solo Safari le legge](https://caniuse.com/heif). Negli altri browser l'app risponde che il file non si può aprire. Si convertono una volta, quando si aggiungono, e diventano foto normali.
- **I video dell'iPhone (HEVC)** in WebKit si dichiarano leggibili, nel Chromium di prova no. In Chrome vero va controllato.
- **SheetJS non si prende da npm.** Lì `xlsx` è fermo alla 0.18.5, con due falle note. Si installa la 0.20.3 [dal loro sito](https://docs.sheetjs.com/docs/getting-started/installation/frameworks), tenendone una copia nel repo.
- **La LGPL di libheif** chiede di tenerla come file separato e sostituibile, e di citarla. Caricandola solo quando serve, è già un file a parte.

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
| Download | Meno | 1,2 MB in tutto, contro i 148 KB di oggi. Solo quando servono |

Le librerie costano meno, ma non zero. Ecco il lavoro che resta a noi.

### 1. I file degli altri si aprono in una stanza chiusa

Un file può contenere codice ostile. Nel 2026 pdf.js ha avuto [una falla](https://github.com/advisories/GHSA-hq66-cqwq-w95j) che poteva eseguire codice aprendo un PDF, corretta nella 6.2.108. Quindi ogni lettore gira in un `iframe` senza rete e senza accesso ai dati della mappa.

**Provato:** Word, Excel e PDF si aprono lì dentro in entrambi i motori, e da lì rete, dati salvati e pagina restano irraggiungibili. Un dettaglio per chi lo scrive: in Chromium il worker di pdf.js si blocca se è un modulo, funziona se è classico.

### 2. L'uso senza rete non deve scaricare tutto

Oggi `sw.js` salva ogni file dell'app alla prima apertura. Con i lettori, chiunque scaricherebbe otto volte tanto senza aver mai visto un PDF. I lettori vanno esclusi dall'elenco e salvati al primo uso, e non buttati a ogni versione nuova.

### 3. I file grandi non devono riempire il dispositivo

**Oggi sul dispositivo resta tutto.** Quello che aggiungo ci viene salvato, quello che apro da Drive anche, e niente viene mai tolto. Su Drive, invece, i file di uno spazio stanno in un unico pacchetto che si rispedisce **intero** a ogni aggiunta: con 100 MB già dentro, una ricevuta ne spedisce 100.

| | Dove sta | Sul dispositivo |
| --- | --- | --- |
| Foto e copertine | Nel pacchetto, come oggi | Sì: sono leggere e servono per disegnare la mappa |
| File fino a 10 MB (0.6) | Nel pacchetto, come oggi | Solo da chi li aggiunge. Chi li apre li scarica e non li conserva |
| File più grandi (dopo la 0.6) | Un file a sé su Drive | Mai: solo la copertina |

**Perché chi li aggiunge ne tiene una copia.** Se due persone aggiungono un file nello stesso momento, una può sovrascrivere il pacchetto dell'altra. Il file perso torna solo perché chi l'aveva messo ce l'ha ancora. Toglierlo dal dispositivo per fare posto vorrebbe dire rischiare di perderlo.

**Come funzionerebbero i file grandi.** Il file va dritto su Drive, da solo: nessuno riscrive un file a sé, quindi non serve una copia di sicurezza. Sulla mappa c'è la copertina, e "Apri" porta alla pagina di Drive, che mostra i video senza scaricarli interi. Senza Drive collegato non si possono aggiungere, e la copia di sicurezza ne riporta solo il nome.

**Da provare con due account veri:** se chi è invitato può aggiungere un file nella cartella di chi ha creato lo spazio. Si parte dando per buono che si possa; se Drive rifiuta, l'app lo dice. Vedere il video dentro spaces invece che su Drive è un passo ancora successivo: ogni persona dovrebbe scegliere quel file nel selettore di Google.

Anche la copertina va nel pacchetto. Oggi il salvataggio spedisce solo il file nel campo `ref`: va aggiunto un secondo campo in `core/store.ts` e in `transplant.ts`.

### 4. Tenerle aggiornate

Versioni esatte, e `npm audit` nel workflow di pubblicazione, che oggi non c'è. SheetJS preso dal loro sito va controllato a mano.

## Cosa abbiamo fatto noi, e se ha senso

In `src` ci sono circa 6.000 righe, più 3.000 di prove. Nessuna libreria esterna gira nell'app.

| Pezzo | Righe | Alternativa | Giudizio |
| --- | --- | --- | --- |
| Mappa e gesti | 610 | Konva, PixiJS, tldraw | **Tenere.** È ciò che rende spaces diversa, e tldraw ha una licenza sua |
| Documenti e unione | 390 | Yjs, Automerge | **Tenere.** Risolvono un problema che non abbiamo: due persone nella stessa frase |
| Google Drive | 850 | Nessuna che faccia questo | **Tenere, ma provarlo.** È il pezzo più grosso e finora ha visto solo un Drive finto |
| Manine dal vivo | 480 | Trystero (78 KB), PeerJS | **Da tenere d'occhio.** È il più fragile: dipende da reti e browser. Le librerie però si appoggiano a server di altri, contro la nostra regola |
| Cartoline dei link | 290 | Nessuna senza un server | **Tenere.** Piccolo, ma si rompe quando un sito cambia |
| Giochi, calendario, card | 680 | - | **Tenere.** È il contenuto |
| Tasti e pannelli | 430 | Preact (4 KB) | **Tenere.** Rivedere se i pannelli crescono |
| Uso senza rete | 21 | Workbox | **Tenere**, con la modifica del punto 2 |
| Lettura dei file | 0 | Quelle del catalogo | **Librerie** |

**Ha senso gestirlo noi? Sì, tranne i formati dei file.** La regola: a mano ciò che rende spaces diversa o che sta in poche righe; librerie quando il problema è di tutti e il formato lo decide qualcun altro.

I due rischi veri non sono librerie mancanti:

- **`src/app.ts` ha più di 1.000 righe**, quasi un quinto del codice. Il visualizzatore deve nascere fuori da lì.
- **Drive e manine non sono mai stati provati con account e reti veri.** Se le manine non reggono la prova, meglio toglierle che aggiungere rattoppi.

## In che ordine

1. **La base:** interfaccia comune (`src/ports/viewer.ts`), stanza chiusa, copertina, tutto schermo, uso senza rete. Con i formati del browser: audio, video, SVG, testo.
2. **PDF e HEIC**, i più utili ogni giorno.
3. **Word, Excel, Markdown, zip.**
4. **I file grandi, solo su Drive:** [tasks/010](../tasks/010-big-files.md).

Ogni passo si può pubblicare da solo. I criteri si scrivono in `tasks/` prima del codice.

## Deciso

- Librerie per i formati, visualizzatore nostro.
- PowerPoint fuori dalla 0.6: icona e Scarica.
- I file grandi non si salvano sul dispositivo. Finché non c'è il passo 4, il limite resta 10 MB.
