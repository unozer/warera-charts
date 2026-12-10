# Todo & Roadmap

## Fase 1: Analisi API WarEra e Requisiti
- [x] Verificare gli endpoint di `https://api2.warera.io/trpc/` per ottenere i dati settimanali (documentato in `docs/api-warera.md`: `user.getUsersByCountry` + batch `user.getUserLite`, ~13–20 chiamate totali, senza API token).
- [x] Definire metrica e perimetro: **Top 10 Damage settimanale** (`weeklyUserDamages`) aggregando **Italia + Slovenia + Liechtenstein + Mongolia**.
- [x] Confermare orari: doppio snapshot domenica **23:50 UTC** e **23:55 UTC**, pubblicazione lunedì alle **06:00 `Europe/Rome`**.
- [x] Verificare i prerequisiti locali per Devvit (`node v24.14.0` e `npm 11.16.0` già installati).

## Fase 2: Setup Progetto Devvit
- [x] Inizializzare il progetto Devvit dal template `devvit-template-bare` (`devvit.json`, `src/server`, `src/shared`, test, CI). Vedi `decisioni.md` §7.
- [x] Configurare i permessi in `devvit.json`: HTTP verso `api2.warera.io` e Redis. Lo scheduler va aggiunto in Fase 4.
- [x] Implementare il client server-side per `api2.warera.io/trpc/` (`src/server/warera.ts`): pausa su `ratelimit-remaining`/`ratelimit-reset`, retry su 429/5xx/rete, voci batch fallite ritentate e snapshot annullato se restano mancanti, batch in parallelo (4).
- [x] Snapshot e regole di validità (`src/server/snapshot.ts`: `takeSnapshot`, `rejectReason`) con test.
- [x] Menu moderatore *"WarEra: test snapshot classifica"* (solo toast + log, non salva e non pubblica).
- [x] `npm run login` (u/unozer), account sviluppatore completato, `npm run upload`: app `warera-classifiche` v0.0.1 registrata, subreddit di test `r/warera_classifich_dev` creato, revisione del dominio `api2.warera.io` avviata (2026-12-10).
- [x] `README.md` nella root come descrizione dell'app (al primo upload mancava: verrà usato dal prossimo upload).
- [ ] Dopo l'approvazione del dominio: `npm run playtest`, poi dal subreddit di test usare il menu *"WarEra: test snapshot classifica"*.
- [ ] Aggiornare Node a 24.18 (`.nvmrc`, consigliato dal template; ora c'è 24.13, che passa comunque tutti i test).
- [x] Verificare nella documentazione Devvit come funzionano playtest, HTTP fetch e immagini (vedi `docs/devvit.md`): il playtest avviene in un subreddit privato separato; `api2.warera.io` richiede una revisione Reddit di 1–2 giorni lavorativi.
- [ ] **Subito:** primo `devvit upload` / `devvit playtest` minimo con `permissions.http.domains: ["api2.warera.io"]`, per far partire la revisione del dominio.
- [ ] Nel playtest, verificare se la webview carica direttamente gli avatar da `media.warera.io`; altrimenti caricarli con `media.upload` durante lo snapshot. Il logo va negli asset del client.
- [ ] Preparare Termini e condizioni e Privacy Policy (obbligatori per le app che usano `fetch`) e collegarli nei dettagli dell'app.
- [ ] Proteggere le route `/api/` delle azioni manuali con un controllo moderatore lato server.

## Fase 3: Grafica Custom Post (HTML/CSS)
- [x] Creare script di anteprima locale (`preview/generate_preview.py`) con dati reali di oggi (`preview/classifica.html`, `preview/data.json`).
- [x] Validare/rifinire il layout HTML/CSS insieme all'utente (tema WarEra `#0D1516`, logo ufficiale, avatar tondi, icona fiamma SVG, settimana estesa).
- [x] Correzioni allo script di anteprima (2026-12-10): errori batch non più ignorati, rate limit letto dagli header, formato danni identico al gioco, settimana/anno ISO dallo snapshot, escape HTML, output UTF-8 su Windows.
- [ ] Adattare il template HTML/CSS per Devvit Web (`src/client/index.html`) gestendo vista compatta ed espansa.

## Fase 4: Automazione & Test
- [ ] Implementare il cron di snapshot (`50 23 * * 0` e `55 23 * * 0` UTC) con salvataggio idempotente su Redis e le regole di validità di `decisioni.md` §2 (prima di 00:00 UTC, nessun utente mancante, danno totale non in calo).
- [ ] Implementare il cron di pubblicazione (`0 4,5 * * 1` UTC → `06:00 Europe/Rome`) con `reddit.submitCustomPost`, titolo `Classifica danni settimana X - YYYY` e flair `classifiche` (senza sticky automatico per ora).
- [ ] *(Opzionale futuro)* Sentire gli altri mod per eventuale sticky automatico su slot 2.
- [ ] Aggiungere un comando manuale da menu moderatore per testare snapshot e pubblicazione in qualsiasi momento (su subreddit di test o `r/WarEraITA`).
- [ ] Testare con `devvit playtest` e poi rilasciare con `devvit upload`.
