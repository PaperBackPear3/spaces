# Fare un rilascio

Un rilascio è una versione nuova in `main`: il resto è automatico.

1. In `package.json` cambia `version`. Il primo numero resta 0 finché l'app può ancora cambiare molto; il secondo cresce quando c'è qualcosa di nuovo da usare, il terzo per le sole correzioni.
2. In cima a `src/releases.ts` aggiungi la versione, la data e le novità in italiano e in inglese, con le parole di chi usa l'app. Sono le stesse che si leggono nelle impostazioni. Poi `npm run changelog`, che le porta in [CHANGELOG.md](../CHANGELOG.md).
3. `npm run deliver -- <attività>`, poi `npm run before`: tutte le prove, qui, tante insieme perché siano lente come su GitHub. Se è verde porta tutto su `main`, se no non si pubblica.

A quel punto GitHub rifà le prove e, se passano, pubblica il sito, mette l'etichetta `v0.2.0` e crea la pagina del rilascio con le novità. Se la versione non è cambiata fa solo le prove: il sito resta quello di prima.

La versione online si legge in cima al README su GitHub: il bollino mostra l'ultimo rilascio, che nasce solo dopo la pubblicazione del sito, e si aggiorna da solo in qualche minuto.

Chi ha già l'app aperta riceve la versione nuova alla prossima apertura.

**Tornare indietro:** riporta il codice a com'era con `git revert` e fai un rilascio con un numero nuovo. Un'etichetta pubblicata non si sposta.

**I dati restano leggibili.** Un documento scritto da una versione vecchia deve aprirsi in tutte quelle dopo. Se un giorno il formato cambia, il numero `format` in `src/core/document.ts` cresce e la conversione si scrive insieme.

L'anteprima su Claude si aggiorna a mano: `npm run artifact` prepara i file.
