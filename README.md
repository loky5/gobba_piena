# Gobba piena

App web per monitorare l'acqua che bevi ogni giorno, con un cammello colorato che si riempie di colore man mano che ti avvicini all'obiettivo.

- Pulsante **+** per aggiungere qualsiasi quantità (preset da 100 a 750 ml o quantità libera)
- Calcolo del **fabbisogno giornaliero** (peso, attività, clima) e **obiettivo** personalizzabile
- **Calendario** mensile con giorni di fila, obiettivi raggiunti e media
- **Promemoria** per bere: su Vercel con notifiche **Web Push** che arrivano anche ad app chiusa (app aggiunta alla schermata Home su iPhone e Android); su GitHub Pages solo mentre la pagina è aperta

I dati dell'acqua restano nel browser (localStorage) del dispositivo su cui la usi. Il server conosce solo l'iscrizione push, gli orari dei promemoria e il totale del giorno.

## Dove gira

- **GitHub Pages** (`https://loky5.github.io/gobba_piena/`): versione statica, senza push.
- **Vercel** (collegato a questo repo, deploy a ogni push su `main`): versione completa con push.

## Come funziona il push

- `manifest.webmanifest`, `sw.js`, `icons/`: rendono l'app installabile e mostrano le notifiche.
- `api/push.js`: `GET` dà la chiave pubblica VAPID, `POST` salva o cancella l'iscrizione in un Vercel Blob privato.
- `api/remind.js`: funzione privata lanciata da Vercel Schedules ogni 15 minuti (`vercel.json`); manda il promemoria a chi è nella sua fascia oraria, non ha raggiunto l'obiettivo e non beve da abbastanza tempo.

Variabili d'ambiente su Vercel: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, più quelle del Blob store collegato.

Le stime del fabbisogno sono indicative e non sostituiscono il parere di un medico.
