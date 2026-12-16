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
- **Stato attuale (2026-12-16):**
  - La `0.0.9` (*unlisted*, con `api2.warera.io`) è risultata **`Approved`** in *Review Status* (`Reviewer: AI`, `Policy: Passed` in 1m 18s), ma il dominio `api2.warera.io` è rimasto `Rejected` su `developer-settings` e la Modmail `r/Devvit` non ha ricevuto risposta entro 48h.
  - Si è quindi passati all'**architettura con ponte `discord.com` (Global Allowlist)**: GitHub Actions esegue lo snapshot su `api2.warera.io` la domenica sera (`23:35`/`23:48 UTC`) e lo pubblica su un canale Discord privato via Webhook; Devvit interroga solo `discord.com` (`GET /api/v10/channels/{id}/messages`) con `discordBotToken` e `discordChannelId` (`settings.global`) per leggere gli snapshot del lunedì.
  - La **`0.0.12`** (*unlisted*, ponte `discord.com` + fix `color-scheme: dark` e bordi righe 4–10 in `public/index.html`) è stata inviata in revisione con `npx devvit publish` il **2026-12-16**, approvata e installata sia sul subreddit di test `r/warera_classifich_dev` (dove i due post reali `[TEST]` `2026-W51` sono stati pubblicati da Discord) sia **in produzione su `r/WarEraITA`**.

## HTTP fetch verso `discord.com`
- Dichiarato in `devvit.json`:
  ```json
  "permissions": { "http": { "enable": true, "domains": ["discord.com"] } }
  ```
  Solo hostname esatto: niente wildcard, protocollo o path.
- `discord.com` è nella **Global Fetch Allowlist** di Devvit (pre-approvato), quindi non richiede l'eccezione dominio separata bloccata in precedenza su `api2.warera.io`.
- Il fetch esterno funziona **solo lato server**: il client (webview) può chiamare soltanto le route `/api/` della nostra app.
- Limiti: solo `https`, **timeout di 30 s per richiesta**.
- Un'app che usa `fetch` deve avere **Termini e condizioni** e una **Privacy Policy** collegati nei dettagli dell'app (già configurati su GitHub Pages).

## Immagini (emblema, bandiere e avatar)
- Il client non può fare fetch esterni. Per le immagini la strada documentata è:
  - **emblema:** mappamondo SVG inline in `index.html` (niente logo WarEra, vedi Devvit Rules); bandiere SVG in `public/flags/`;
  - **avatar:** `media.upload({ url, type: 'image' })` lato server, che li ricarica su Reddit e restituisce un `mediaUrl` ospitato da Reddit. Si fa durante lo snapshot, solo per i 10 della Top 10.
- **Verificato in playtest (2026-12-10):** `<img src="https://media.warera.io/...">` nella webview **non viene caricato**. Gli avatar vanno ricaricati con `media.upload` (fatto in `hostAvatars`, `src/server/publish.ts`).
- Il playtest ricarica l'app a ogni modifica dei file. Lanciare in parallelo un'altra build (es. `npm run build:client`) può creare due upload della stessa versione e far fermare il playtest con *"This AppVersion already exists"*: in quel caso basta rilanciare `npm run playtest`.

## Sicurezza delle route `/api/`
- Gli endpoint `/api/` **non sono privati**: chiunque carichi l'app può chiamarli.
- **Verificato:** l'unica route pubblica sotto `/api/` è `GET /api/leaderboard` in sola lettura; tutte le azioni manuali, cron e trigger stanno sotto `/internal/`, e le voci di menu moderatore hanno `"forUserType": "moderator"` in `devvit.json`.
