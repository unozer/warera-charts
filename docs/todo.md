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
- [x] `README.md` nella root come descrizione dell'app (live su Developer Portal dalla `v0.0.2`, aggiornato alla `v0.0.4` con avvisi in Modmail).
- [x] Aggiungere la sezione obbligatoria `## Fetch Domains` in `README.md` con link a `https://api2.warera.io/docs/` e caricare la nuova versione (`v0.0.8`) con `npm run upload`.
- [x] Inviare Modmail di riesame a `r/Devvit` per `api2.warera.io` (inviata il 2026-12-14 da `u/unozer` con riferimento alla `v0.0.8` e ai link pubblici).
- [x] Inviare l'app in revisione *unlisted* con `npx devvit publish` (`v0.0.9`, 2026-12-16 → **`Approved`** in *Review Status* in 1m 18s con `Reviewer: AI`, ma `api2.warera.io` rimasto `Rejected` su `developer-settings`).
- [x] Passare a ponte **`discord.com`** (Global Allowlist): `src/server/discord.ts` + test, `devvit.json` (`domains: ["discord.com"]`, `settings.global`), `tools/push-snapshot-discord.ts` e workflow `.github/workflows/snapshot-discord.yaml`.
- [x] Pubblicare `v0.0.10` (*unlisted*) con `npx devvit publish` (2026-12-16) e installarla su `r/warera_classifich_dev`.
- [x] Configurare canale privato Discord + Webhook + Bot (`DISCORD_WEBHOOK_URL` su GitHub Secrets; `discordBotToken` e `discordChannelId` nelle Global App Settings su Devvit) e verificare lettura da Discord su `r/warera_classifich_dev`.
- [x] Aggiungere comando *"WarEra: pubblica ora da Discord (TEST)"*, pubblicare `v0.0.11` / `v0.0.12`, testare i 2 post reali `[TEST]` su `r/warera_classifich_dev` e installare **`v0.0.12` in produzione su `r/WarEraITA`** (2026-12-16).
- [ ] Aggiornare Node a 24.18 (`.nvmrc`, consigliato dal template; ora in locale c'è 24.14.0, che passa comunque tutti i test).
- [x] Verificare nella documentazione Devvit come funzionano playtest, HTTP fetch e immagini (vedi `docs/devvit.md`): il playtest avviene in un subreddit privato separato; `api2.warera.io` richiede una revisione Reddit di 1–2 giorni lavorativi.
- [x] Testi di Termini e Privacy Policy in italiano e inglese (`docs/legal/`), e sito statico in `site/` pushato sul branch `gh-pages` per GitHub Pages.
- [x] Repo `unozer/warera-charts` reso pubblico e GitHub Pages attivato (`gh-pages` / `/(root)`): `https://unozer.github.io/warera-charts/termini/` e `.../privacy/`.
- [x] Compilare la pagina dell'app (descrizione breve, link a Termini e Privacy su GitHub Pages salvati sul Developer Portal; icona `assets/icon.png` caricata dalla `v0.0.2`).
- [x] Logo WarEra sostituito da un emblema nostro (mappamondo SVG, Devvit Rules).
- [x] Icona dell'app per la pagina nell'App Directory, con lo stesso mappamondo (`assets/icon.png`, `marketingAssets.icon` in `devvit.json`).
- [x] Verifica sicurezza route `/api/`: `GET /api/leaderboard` è in sola lettura; menu, cron e trigger usano `/internal/` (`forUserType: moderator` in `devvit.json`).
- [x] Rifiniture pre-review (`v0.0.3` / `v0.0.4`): `sourceIgnores` (`preview/**`, `site/**`), `hostAvatars` eseguito prima di `submitCustomPost`, `try/catch` sui menu di test, installazione verificata su `r/warera_classifich_dev`.

## Fase 3: Grafica Custom Post (HTML/CSS)
- [x] Creare script di anteprima locale (`preview/generate_preview.py`) con dati reali di oggi (`preview/classifica.html`, `preview/data.json`).
- [x] Validare/rifinire il layout HTML/CSS insieme all'utente (tema WarEra `#0D1516`, logo ufficiale, avatar tondi, icona fiamma SVG, settimana estesa).
- [x] Correzioni allo script di anteprima (2026-12-10): errori batch non più ignorati, rate limit letto dagli header, formato danni identico al gioco, settimana/anno ISO dallo snapshot, escape HTML, output UTF-8 su Windows.
- [x] Portare la card in Devvit Web (`public/index.html` + `src/client/main.ts`), con dati da `GET /api/leaderboard` e testo di riserva Markdown per old.reddit.
- [x] Primo playtest della card: le immagini esterne sono bloccate e su mobile serviva lo scroll.
- [x] Avatar ricaricati con `media.upload` (con cache) e card ridisegnata per entrare intera nel post, senza scroll.
- [x] Secondo playtest (2026-12-10): su PC avatar ok, ma bandiere mostrate come lettere e margine intorno alla card. Corretti con bandiere SVG incluse e senza margine.
- [x] Verificare gli avatar su smartphone nel post di prova nuovo (`t3_1yhqeyc`): confermati ok su mobile; in `v0.0.5` avatar ingranditi (`clamp(24px, 5.6vh, 40px)`) e rimossa la pill intorno alla bandiera accanto al nome.

## Fase 4: Automazione & Test
- [x] Cron di snapshot (gira ogni 5 min, agisce domenica alle 23:50 e 23:55 UTC) con salvataggio su Redis e regole di validità (`decisioni.md` §2).
- [x] Cron di pubblicazione (gira ogni ora, agisce lunedì alle 06 `Europe/Rome`) con `reddit.submitCustomPost`, titolo `Classifica danni settimana X - YYYY`, flair `classifiche`, testo di riserva e controllo contro i doppi post. Sticky non attivo.
- [x] Avvisi di errore nella sezione **Notifications della Modmail** (`reddit.modMail.createModNotification`, impostazione `alertsEnabled` attiva di default) + menu *"WarEra: test avviso"*, verificati dal vivo su `r/warera_classifich_dev` (`v0.0.4`). *(Nota: `sendPrivateMessage` falliva con `NOT_WHITELISTED_BY_USER_MESSAGE` dopo la dismissione dei PM legacy Reddit.)*
- [x] Trigger `onPostDelete` e scadenza a 30 giorni per snapshot e cache degli avatar (Devvit Rules).
- [ ] *(Opzionale futuro)* Sentire gli altri mod per eventuale sticky automatico su slot 2.

## Idee future (da valutare)
- [x] **Variazione rispetto alla settimana precedente:** `▲2` (verde), `▼1` (rosso), `=` (bianco), `N` (oro) al posto della fiamma, omessa se manca lo snapshot precedente (implementata in `v0.0.6`).
- [x] **Classifica danni settimanale Unità Militari (UM):** secondo post settimanale (`Classifica danni UM settimana <X> - <ANNO>`) per le UM di IT/SI/LI/MN (`v0.0.7`).
- [ ] **Altre classifiche** dai campi di `getUserLite.rankings`: danno totale, ricchezza, livello, bounty, guadagni da mercenario, ecc. Un post per classifica oppure una card a schede.
- [ ] **Distacco dal primo** e/o **danno totale della community** nella card.
- [x] Menu moderatore: *"test snapshot classifica"*, *"pubblica classifica di prova"* e *"pubblica classifica UM di prova"* (dati di esempio, post `[TEST]`).
- [x] Dopo la verifica end-to-end su Discord: installata `v0.0.12` su `r/WarEraITA` (2026-12-16).
