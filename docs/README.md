# Classifiche Automatiche r/WarEraITA

Sistema automatico per pubblicare ogni lunedì su [r/WarEraITA](https://www.reddit.com/r/WarEraITA/) le classifiche settimanali di **WarEra** (damage, donazioni, ecc.) tramite un'app **Reddit Devvit**.

## Architettura scelta

```text
[Domenica 23:55 UTC]  Devvit Cron ──► api2.warera.io/trpc/ ──► Salvataggio in Devvit Redis
                                                                        │
[Lunedì mattina]      Devvit Cron ──► Legge da Redis ──► reddit.submitCustomPost (HTML/CSS)
```

- **Piattaforma:** Reddit Devvit (Devvit Web Custom Post).
- **Frontend del post:** HTML + CSS renderizzato direttamente dentro Reddit (stile card interattiva espandibile, senza generazione di immagini `.png` esterne).
- **Backend & Scheduling:** Server Devvit ospitato su Reddit con cron integrati in `devvit.json` e persistenza su **Redis** di Devvit.
- **Fonte dati:** API tRPC di WarEra (`https://api2.warera.io/trpc/`).

## Struttura del repo

```text
devvit.json            Configurazione app Devvit (nome, permessi HTTP/Redis, menu, script)
src/shared/            Tipi, formato danni (come il gioco), settimana/titolo ISO — server e client
src/server/            Server Devvit: client API WarEra, snapshot, pubblicazione, cron, menu
src/client/            Card del post (webview): legge /api/leaderboard e disegna la Top 10
public/                Pagina del post (index.html, bandiere SVG) e bundle client generato
assets/                Icona dell'app 1024×1024 per l'App Directory (marketingAssets.icon)
site/                  Sito statico GitHub Pages (Termini e Privacy Policy pubblici)
tools/                 Script di build multipiattaforma (clean, watch)
preview/               Anteprima locale della card in Python (non fa parte dell'app)
docs/                  Documentazione
```

## Comandi

| Comando | Cosa fa |
| :--- | :--- |
| `npm install` | Installa le dipendenze (Node ≥ 24, consigliato 24.18 come da `.nvmrc`) |
| `npm test` | Typecheck, lint (Biome), test unitari e build |
| `npm run login` | Login Devvit con il proprio account Reddit (una volta sola) |
| `npm run upload` | Build e `devvit upload`: registra l'app e crea il subreddit privato di test |
| `npm run playtest` | Installa l'app sul subreddit di test con aggiornamento automatico e log nel terminale |
| `python preview/generate_preview.py [--cache]` | Rigenera l'anteprima HTML con i dati reali |

## Indice documentazione

- [api-warera.md](./api-warera.md) — Endpoint WarEra, rate limit, `countryId` Italia e strategia tRPC batching.
- [decisioni.md](./decisioni.md) — Registro delle decisioni tecniche e di prodotto.
- [devvit.md](./devvit.md) — Playtest, HTTP fetch, immagini e vincoli della piattaforma Devvit.
- [pagina-app.md](./pagina-app.md) — Pubblicazione su Reddit: campi della pagina dell'app, URL GitHub Pages, logo.
- [legal/termini.md](./legal/termini.md) e [legal/privacy.md](./legal/privacy.md) — Termini e Privacy Policy (IT + EN), pubblicati tramite `site/` su GitHub Pages.
- [todo.md](./todo.md) — Stato avanzamento e attività da svolgere.
