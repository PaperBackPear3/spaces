# 011 Le manine dal vivo, con un server nostro

Da fare più avanti. Deciso il 29 dicembre 2026.

## Perché

Vedere le mani degli altri muoversi è bello, ma collegare i dispositivi tra loro farebbe conoscere a ognuno l'indirizzo internet degli altri. Con un server in mezzo, come fanno Figma e simili, ognuno parla solo con il server e vede solo i nomi.

## Come

- **Dove:** Cloudflare Durable Objects, perché non c'è una macchina da gestire. Il piano gratuito basta: circa 55 ore di mani in movimento al giorno, contando tutte le persone, a 10 posizioni al secondo. Limiti da ricontrollare quando si comincia.
- **Cosa passa:** la posizione e l'identificativo della persona. Niente viene salvato. Note, foto e spazi restano su Drive.
- **Nel codice:** un altro fornitore dietro `src/ports/live.ts`. Il disegno e il movimento morbido delle mani sono nel commit `49b45f4`.

## Criteri

- [ ] In due nello stesso spazio, ognuno vede la mano dell'altro muoversi, con il nome → prova da scrivere
- [ ] Entra solo chi ha accesso a quello spazio → prova da scrivere
- [ ] I dispositivi non si collegano mai tra loro → prova da scrivere
- [ ] Senza server l'app funziona come prima, e resta il nome di chi è presente → prova da scrivere
- [ ] La pagina sulla privacy dice che il server vede gli indirizzi → by hand

## Da decidere

- Come il server riconosce chi può entrare, senza conservare niente.
- Chi crea l'account Cloudflare. Serve prima di cominciare.
