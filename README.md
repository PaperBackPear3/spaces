# spaces

[![Versione online](https://img.shields.io/github/v/release/PaperBackPear3/spaces?label=online)](https://paperbackpear3.github.io/spaces/) · [novità](CHANGELOG.md)

Una mappa a tutto schermo dei tuoi spazi: da soli, in due o in gruppo. Dentro ci metti note, foto, link, disegni, giochini, un calendario e le cose da fare. Si zooma per entrare, si trascina per spostarsi, e niente popup.

Funziona nel browser di telefoni, foldable, tablet e computer. Si può mettere nella schermata Home e usare senza rete.

L'idea completa è in [docs/idea.md](docs/idea.md).

## Provarla

```bash
npm install
npm run dev          # http://localhost:5173, vuota la prima volta
                     # http://localhost:5173/?demo per una mappa di esempio, che non salva niente
```

## Cosa c'è, cosa manca

| C'è                                                                  | Non c'è ancora                                       |
| -------------------------------------------------------------------- | ---------------------------------------------------- |
| Spazi dentro spazi, colore per tutti o solo per me                   |                                                      |
| Spazi fissati in basso, a un tocco da dove si è                      |                                                      |
| Fino a quattro spazi insieme sullo schermo                           |                                                      |
| Aspetti per la mappa o per uno spazio solo: Pastello, Mattonelle, Ritagli, Quaderno, uno fatto da te o preso da un altro | |
| L'interno di uno spazio si vede già da fuori                         |                                                      |
| Note, foto, file, link, disegni, dump                                | Storie a più mani, feed                              |
| Tris, Forza 4, Quadretti, in due, anche a distanza di giorni         | [Giochi in più di due](src/games/README.md), carte   |
| Calendario: si scrive sui giorni, e ognuno segna i suoi              | Orari, promemoria, cose che si ripetono              |
| Cose da fare, con un giorno e chi le fa: sono anche sul calendario   |                                                      |
| Profilo, copia di sicurezza, uso senza rete                          | Notifiche                                            |
| Claude o un altro agente nei propri spazi, con [il server](server/README.md): legge anche foto e file, crea, aggiunge, spunta. Provato con Claude Code | Da un agente: eliminare, aggiungere foto e file |
| Italiano e inglese, si cambia dal profilo                            | Altre lingue                                         |
| "Come funziona": una mappa per provare, un passo alla volta, con un dito che mostra dove toccare |                             |
| PDF, Word, Excel, foto dell'iPhone, zip, audio e video si aprono senza uscire | PowerPoint                                 |
| Condivisione con Google Drive                                        | I file oltre 10 MB, provati solo con un Drive finto  |
| Con [un piccolo server](docs/server.md), facoltativo: Drive resta collegato e si vedono subito le mani degli altri e quello che fanno, **provato solo con un Google finto** | Chat |

## Ogni azione costa il minimo di tocchi

È una regola: prima si fa, poi semmai si annulla. Le prove automatiche contano i tocchi.

| Azione                               | Come                                                                            | Tocchi |
| ------------------------------------ | ------------------------------------------------------------------------------- | ------ |
| Entrare in uno spazio                | tocco, pizzico o rotella                                                        | 1      |
| Nuovo spazio                         | tieni premuto su un punto vuoto: nasce "da nominare" e ci sei già dentro        | 1      |
| Dargli un nome                       | tocchi il titolo e scrivi                                                       | 1      |
| Spostare uno spazio                  | lo tieni premuto e lo trascini; con il mouse lo trascini e basta                | 1      |
| Cancellare una cosa o uno spazio     | lo lanci fuori dallo schermo; oppure lo tieni premuto, poi Elimina              | 1 o 2  |
| Riprendere quello che hai cancellato | Annulla, in basso a sinistra per 30 secondi                                     | 1      |
| Vedere cosa si può fare con una cosa | la tocchi: le azioni compaiono attorno a lei                                    | 1      |
| Ingrandire o ruotare una foto        | la tocchi, poi tiri la maniglia; oppure due dita                                | 2      |
| Incollare                            | tasto Incolla                                                                   | 1      |
| Scrivere, disegnare, foto, giochi    | premi +, scivoli sulla voce e lasci; oppure due tocchi                          | 1 o 2  |
| Spostare una cosa                    | la tieni premuta e la trascini; fermandoti su uno spazio ci entri, sul titolo esci | 1      |
| Cambiare colore a uno spazio         | la matita, poi il colore                                                        | 2      |
| Fissare uno spazio                   | lo tieni premuto, poi Fissa; oppure lo trascini in basso, o la puntina accanto al titolo | 1 o 2  |
| Andare in uno spazio fissato         | un tocco sul suo tondo, da qualsiasi punto                                      | 1      |
| Vedere più spazi insieme             | il tasto in fondo ai tondi; oppure trascini un tondo sulla mappa                | 1      |
| Cambiare aspetto alla mappa          | sulla mappa: la matita, poi l'aspetto                                          | 2      |
| Dare un aspetto a uno spazio solo    | da dentro: la matita, poi l'aspetto                                             | 2      |
| Cambiare colore o aspetto a una cosa | la tocchi, poi la matita o Modifica, poi il colore o l'aspetto                  | 3      |
| Farsi un aspetto                     | sulla mappa: la matita, due tocchi su un aspetto, poi disposizione, forma, carta, bordo, colori, lettere; oppure A caso | 2-4    |
| Cambiare lingua                      | profilo, poi la lingua                                                          | 2      |
| Vedere come funziona                 | sulla mappa vuota, il tasto in mezzo; altrimenti profilo, poi Come funziona     | 1 o 2  |
| Dump                                 | un tocco per aprirlo, sempre su una pagina vuota                                | 1      |

## Com'è fatta

Pochi pezzi con un confine chiaro. Ogni parte che può avere più versioni (archivi, giochi, contenuti, aspetti, lingue) sta dietro un'interfaccia piccola, e **un solo file**, [src/composition.ts](src/composition.ts), dice quali si usano. Aggiungerne una è scriverla e aggiungere una riga lì.

| Cartella                         | Cosa contiene                                        |
| -------------------------------- | ---------------------------------------------------- |
| [src/ports](src/ports)           | Le interfacce                                        |
| [src/core](src/core)             | Documenti, unione delle modifiche, salvataggio       |
| [src/storage](src/storage)       | Dove stanno i dati: dispositivo, Google Drive        |
| [src/games](src/games)           | I giochi                                             |
| [src/content](src/content)       | Note, foto, link, disegni, calendario, cose da fare  |
| [src/themes](src/themes)         | Gli aspetti, e di cosa sono fatti                    |
| [src/languages](src/languages)   | Tutti i testi, in italiano e in inglese              |
| [src/map](src/map)               | La mappa: gesti, zoom, disegno                       |
| [src/ui](src/ui)                 | Tasti e pannelli                                     |
| [src/hands](src/hands)           | Le mani degli altri e quello che fanno, dal vivo     |
| [server](server)                 | Il server facoltativo, su Cloudflare                 |
| [tests](tests)                   | Le prove e le regole per consegnare un lavoro        |
| [tasks](tasks)                   | Una scheda per ogni lavoro, con i criteri            |

Ogni cartella ha un README che spiega perché è fatta così.

### Strumenti pronti o fatti in casa?

Pronti dove il problema è di tutti: [Vite](https://vite.dev) per costruire, TypeScript, [Playwright](https://playwright.dev) per le prove, IndexedDB e Service Worker del browser per i dati e l'uso senza rete, accesso e selettore di Google.

A mano solo quello che rende spaces diversa:

- **La mappa.** Le librerie per tele infinite sono pensate per lavagne piatte; qui ci sono spazi dentro spazi che si aprono zoomando. In più pesano centinaia di KB o chiedono una licenza. Tutto il codice che spaces scarica all'apertura ne pesa circa 30, più 100 di caratteri.
- **Il salvataggio.** Le librerie di sincronizzazione risolvono la scrittura a più mani nello stesso testo. A noi basta "per ogni campo vince l'ultima modifica", che sono 20 righe e funziona anche con un archivio semplice come Drive.
- **I tasti.** Sono una dozzina: HTML normale. Se i pannelli crescono, il candidato è Preact, e si può mettere dentro `src/ui` senza toccare il resto.

La mappa può passare a WebGL (PixiJS) se un giorno serve: `npm run measure` dice quando.

## Dove stanno i dati

Sul dispositivo, subito e sempre. Google Drive è facoltativo: si collega dal profilo e serve per ritrovare la mappa su un altro dispositivo e per condividere. La pagina parla direttamente con Google, e vede solo i file che ha creato lei o che le hai dato tu. [Il nostro server](docs/server.md), se c'è, non conserva niente: tiene attivo il collegamento e passa agli altri nello spazio le mani e quello che è appena cambiato, chiuso in modo che non possa leggerlo. Tutto quello che esce è in [docs/privacy.md](docs/privacy.md).

Finché Drive non è collegato, cancellare i dati del browser cancella tutto, e Safari può farlo da solo dopo sette giorni senza visite se l'app non è nella schermata Home. Dal profilo si scarica una copia.

Dal profilo si esce anche da Google Drive: prima parte quello che manca, poi il dispositivo si svuota, e su Drive resta tutto. Se sullo stesso dispositivo si collega un altro account trova solo la sua mappa.

## Comandi

```bash
npm run build        # controlla i tipi e costruisce in dist/
npm test             # prove della logica, meno di un secondo
npm run e2e          # prove nel browser: telefono e computer, e su cinque schermi ciò che dipende dalla misura
npm run deliver -- 002   # prova un lavoro intero e scrive il resoconto
npm run measure      # quanto dura un fotogramma
```

La prima volta: `npx playwright install chromium`.

Come si pubblica una versione nuova: [docs/releases.md](docs/releases.md). Cosa è cambiato si legge nelle impostazioni dell'app.

## Licenza

Il codice è sotto [AGPL 3.0](LICENSE): si può usare, cambiare e distribuire, ma chi ne fa una versione sua, anche solo come sito, deve dare il codice delle sue modifiche con la stessa licenza. Il nome "spaces" e i contenuti delle persone non ne fanno parte.

I caratteri Playpen Sans e Figtree hanno la loro licenza, OFL 1.1, che accompagna l'app in [public/licenses.txt](public/licenses.txt). Una libreria nuova entra solo se la sua licenza va d'accordo con la AGPL 3.0, e se chiede di essere citata va aggiunta lì.
