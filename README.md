# WarEra Classifiche

App della community **r/WarEraITA** che ogni lunedì pubblica la classifica settimanale **Top 10 dei danni** dei giocatori di WarEra di Italia e delle nazioni proxy italiane (Slovenia, Liechtenstein, Mongolia).

> App non ufficiale, sviluppata dalla community. Non è affiliata a WarEra né approvata dai suoi sviluppatori.

## Come funziona

- La domenica sera, poco prima del reset settimanale delle 24:00 UTC, l'app legge i danni settimanali dall'API pubblica di WarEra (`api2.warera.io`).
- Il lunedì alle 06:00 (ora italiana) pubblica un post con la classifica nel subreddit.
- I moderatori hanno un comando di test nel menu del subreddit.

## Dati

L'app legge solo dati di gioco pubblici: nome del giocatore, avatar, nazione e danno settimanale. Non raccoglie dati degli utenti Reddit.

## Sviluppo

Documentazione tecnica e decisioni di progetto nella cartella [`docs/`](docs/README.md).
