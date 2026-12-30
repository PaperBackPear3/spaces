# 030 Parole lunghissime

## Perché

Una nota con una sola parola di 40.000 lettere, per esempio una chiave o un indirizzo incollato, bloccava l'app all'apertura per più di venti secondi. Per ogni riga si misurava tutta la parola, togliendo una lettera alla volta, anche per le righe che non si vedono.

## Criteri

- [ ] Con una nota così la mappa si apre, ci si entra e ci si scrive senza che la pagina si fermi → `failures: a note of 40,000 letters without a space opens like any other`
- [ ] Il lavoro non cresce con la lunghezza della parola → by hand: `npm test`, "a word as long as a book"
- [ ] Le righe vanno a capo dove andavano prima, anche con le emoji composte → by hand: `npm test`, "a family of emoji"

## Fuori

- Un limite a quanto si può scrivere in una nota.

## Per il rilascio

- it: "Una nota con una parola lunghissima non blocca più l'app" · en: "A note with one very long word no longer freezes the app"
