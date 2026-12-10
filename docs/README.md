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

## Indice documentazione

- [api-warera.md](./api-warera.md) — Endpoint WarEra, rate limit, `countryId` Italia e strategia tRPC batching.
- [decisioni.md](./decisioni.md) — Registro delle decisioni tecniche e di prodotto.
- [devvit.md](./devvit.md) — Playtest, HTTP fetch, immagini e vincoli della piattaforma Devvit.
- [todo.md](./todo.md) — Stato avanzamento e attività da svolgere.
