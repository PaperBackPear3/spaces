# 021 Restare collegati a Google Drive

## Perché

Bisogna ricollegare Drive troppo spesso. Chiesto dal proprietario il 29 dicembre 2026. Google dà a una pagina senza server un permesso di circa un'ora, e fino alla 0.4 lo si perdeva anche ricaricando la pagina.

## Criteri: subito, senza server

- [ ] Riaprendo o ricaricando entro l'ora, Drive è ancora collegato, senza toccare niente → by hand: `npm test`, "within the hour"
- [ ] Finita l'ora, o se Google lo rifiuta, il permesso non resta sul dispositivo → by hand: `npm test`, "nothing of it stays"
- [ ] Con Drive vero: collegare, ricaricare, e la sincronizzazione va avanti → by hand

## Dopo: un accesso che dura

Serve un piccolo server, perché Google dà un permesso lungo solo a chi può custodire un segreto. Può essere lo stesso di [011](011-hands-server.md). Da lì passa solo il permesso, mai spazi, note o foto. Finché l'app su Google è in "Testing" il permesso dura comunque 7 giorni: per andare oltre va premuto "Publish app". Da decidere con il proprietario.
