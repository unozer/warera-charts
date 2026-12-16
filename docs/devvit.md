# Note su Reddit Devvit

Fonte: documentazione ufficiale nel repo [`reddit/devvit-docs`](https://github.com/reddit/devvit-docs), letta il **2026-12-10**
(`docs/guides/tools/playtest.md`, `docs/capabilities/server/http-fetch.mdx`, `docs/capabilities/server/media-uploads.mdx`).

## Playtest: ambiente separato da r/WarEraITA
- `devvit upload` crea automaticamente un **subreddit di playtest** (creato da `u/devvit-dev-bot`) che:
  - è **privato**;
  - ha noi come moderatori;
  - ha l'app già installata;
  - consente l'accesso agli admin Reddit.
- `devvit playtest` installa l'app su quel subreddit; le modifiche al codice si aggiornano in tempo reale e i log arrivano nel terminale.
- Si può usare un altro subreddit (`devvit playtest <sub>`, `DEVVIT_SUBREDDIT` o `dev.subreddit` in `devvit.json`), ma **tutti i subreddit di playtest devono avere meno di 200 iscritti**. Quindi il playtest **non tocca r/WarEraITA**, che in ogni caso non va usato per i test.
- I post creati in playtest sono post Reddit reali, ma solo nel subreddit privato di test.
- Uscire dal playtest (Ctrl+C) **non** disinstalla la versione di test dal subreddit di test.
- Su r/WarEraITA l'app arriva solo con un'installazione esplicita (`devvit install WarEraITA`) dopo `devvit upload`.

## La nostra app
- **App:** `warera-classifiche` (account u/unozer). Pagina: <https://developers.reddit.com/apps/warera-classifiche>.
- **Subreddit di test (privato):** <https://www.reddit.com/r/warera_classifich_dev>, impostato in `devvit.json` → `dev.subreddit`.
- **Versione attuale:** `0.0.9` inviata in revisione *unlisted* con `npx devvit publish` il **2026-12-16** (stato `Submitted` in *Review Status* su <https://developers.reddit.com/apps/warera-classifiche>, con `README.md` aggiornato con `## Fetch Domains` e link diretto alla Swagger doc pubblica <https://api2.warera.io/docs/>; installata `0.0.7` su `r/warera_classifich_dev`, con icona mappamondo `assets/icon.png`, `sourceIgnores` per escludere `preview/` e `site/` dal pacchetto sorgente, avvisi di errore via Modmail Notifications, variazione settimanale `▲`/`▼`/`=`/`N` e secondo post settimanale per le UM).
- **Stato di `api2.warera.io`:** `Rejected` (aggiornato il 2026-12-12 su richiesta avviata con la `v0.0.1` del 2026-12-10, quando mancavano Termini/Privacy e la sezione `## Fetch Domains` con link a <https://api2.warera.io/docs/>). Il 2026-12-14 è stata caricata la `v0.0.8` con `## Fetch Domains` completa nel `README.md` e inviata la Modmail di riesame a `r/Devvit`; il 2026-12-16 è stata inviata la `v0.0.9` in App Review (*unlisted*) tramite `npx devvit publish` (<https://developers.reddit.com/apps/warera-classifiche/developer-settings>).

## HTTP fetch verso `api2.warera.io`
- Va dichiarato in `devvit.json`:
  ```json
  "permissions": { "http": { "enable": true, "domains": ["api2.warera.io"] } }
  ```
  Solo hostname esatto: niente wildcard, protocollo o path.
- `api2.warera.io` **non** è nella allowlist globale. La richiesta del dominio viene **inviata in revisione al primo playtest/upload**. La revisione richiede di solito **1–2 giorni lavorativi**, e gli admin possono anche rifiutarla. **Conviene avviarla il prima possibile.**
- Il fetch esterno funziona **solo lato server**: il client (webview) può chiamare soltanto le route `/api/` della nostra app.
- Limiti: solo `https`, **timeout di 30 s per richiesta**. Una singola chiamata batch WarEra dura pochi secondi, quindi va bene.
- Un'app che usa `fetch` deve avere **Termini e condizioni** e una **Privacy Policy** collegati nei dettagli dell'app.

## Immagini (emblema, bandiere e avatar)
- Il client non può fare fetch esterni. Per le immagini la strada documentata è:
  - **emblema:** mappamondo SVG inline in `index.html` (niente logo WarEra, vedi Devvit Rules); bandiere SVG in `public/flags/`;
  - **avatar:** `media.upload({ url, type: 'image' })` lato server, che li ricarica su Reddit e restituisce un `mediaUrl` ospitato da Reddit. Si fa durante lo snapshot, solo per i 10 della Top 10.
- **Verificato in playtest (2026-12-10):** `<img src="https://media.warera.io/...">` nella webview **non viene caricato**. Gli avatar vanno ricaricati con `media.upload` (fatto in `hostAvatars`, `src/server/publish.ts`).
- Il playtest ricarica l'app a ogni modifica dei file. Lanciare in parallelo un'altra build (es. `npm run build:client`) può creare due upload della stessa versione e far fermare il playtest con *"This AppVersion already exists"*: in quel caso basta rilanciare `npm run playtest`.

## Sicurezza delle route `/api/`
- Gli endpoint `/api/` **non sono privati**: chiunque carichi l'app può chiamarli.
- **Verificato:** l'unica route pubblica sotto `/api/` è `GET /api/leaderboard` in sola lettura; tutte le azioni manuali, cron e trigger stanno sotto `/internal/`, e le voci di menu moderatore hanno `"forUserType": "moderator"` in `devvit.json`.
