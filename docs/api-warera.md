# Analisi API WarEra

Analisi effettuata il **2026-12-10** sull'API ufficiale `https://api2.warera.io/trpc/`.

## Autenticazione & Rate Limit
- **API Token:** **Non necessario** per gli endpoint pubblici usati per le classifiche (`country.getAllCountries`, `user.getUsersByCountry`, `user.getUserLite`, `ranking.getRanking`).
- **Protocollo:** Tutte le chiamate tRPC usano HTTP `GET` con parametro `input` serializzato in JSON.
- **User-Agent:** Il `User-Agent` di default di Python `urllib` riceve `403 Forbidden` da Cloudflare; impostare un `User-Agent` esplicito (es. `WarEraITA-Bot/1.0`) o usare `fetch` (Node/Devvit).
- **Rate Limit:** Header presenti su ogni risposta:
  - `ratelimit-limit: 100`
  - `ratelimit-policy: 100;w=60` (**100 richieste ogni 60 secondi**).
  - `ratelimit-remaining` (richieste rimaste nella finestra) e `ratelimit-reset` (secondi al reset).
  - **Verificato il 2026-12-10:** una richiesta tRPC in **batch conta come una sola richiesta**, qualunque sia il numero di procedure (`remaining` 99 → 98 dopo un batch da 5 `getUserLite`).
  - Il client deve leggere `ratelimit-remaining`/`ratelimit-reset` e mettersi in pausa quando `remaining` arriva a 1, invece di usare un ritmo fisso.

## Errori nelle risposte batch
- Esito misto: **HTTP 207 Multi-Status**; l'array contiene `{"result": ...}` per le voci riuscite e `{"error": ...}` per quelle fallite, nello stesso ordine degli input.
- Tutte le voci in errore: HTTP 4xx (es. `404`) con lo **stesso array** nel corpo.
- Formato errore: `{"error": {"message": "Users not found.", "code": -32004, "data": {"code": "NOT_FOUND", "httpStatus": 404, "path": "user.getUserLite"}}}`.
- Regola: `NOT_FOUND` (account eliminato) si può scartare; ogni altro errore va ritentato e, se persiste, **lo snapshot va annullato**. Una classifica con giocatori mancanti sembrerebbe valida ma sarebbe sbagliata.

## Dati Nazioni incluse (Italia + Proxy)
| Nazione | Codice | `countryId` | Popolazione attiva (al 2026-12-10) |
| :--- | :---: | :--- | :---: |
| **Italy** | `it` | `6813b6d446e731854c7ac7a2` | 237 |
| **Slovenia** | `si` | `6813b6d446e731854c7ac7b4` | 23 |
| **Liechtenstein** | `li` | `696a81da63e2489f47e5a28c` | 21 |
| **Mongolia** | `mn` | `683ddd2c24b5a2e114af15d7` | 14 |

## Strategia ottimale per estrarre la classifica aggregata (~13–20 richieste totali)

> **Nota:** `ranking.getRanking` restituisce solo la Top 100 globale (su ~20.758 giocatori) e ignora il parametro `countryId`. Per avere tutti i giocatori delle 4 nazioni in poche chiamate si usa invece la combinazione `user.getUsersByCountry` + **tRPC batching** su `user.getUserLite`.

1. **Lista ID utenti per ogni nazione (`user.getUsersByCountry`):**
   - `GET /trpc/user.getUsersByCountry?input={"countryId":"<ID>","limit":100}`
   - Paginazione tramite `nextCursor`.
   - Richiede ~6 chiamate totali per tutte e 4 le nazioni (3 per l'Italia, 1 ciascuna per Slovenia, Liechtenstein, Mongolia).

2. **Dettagli e punteggi in batch (`user.getUserLite`):**
   - `GET /trpc/user.getUserLite,user.getUserLite,...?batch=1&input={"0":{"userId":"..."},"1":{"userId":"..."}}`
   - Con batch da 25–50 utenti per richiesta, ~300–350 utenti richiedono **7–14 chiamate**.
   - **Totale per snapshot:** ~13–20 richieste HTTP (ampiamente sotto il limite di 100 req/60s).

## Formato dei numeri nel gioco
Il frontend (`app.warera.io`) ha un solo formattatore compatto, usato per i valori delle classifiche:

```js
new Intl.NumberFormat("en-US", { notation: "compact", compactDisplay: "short", maximumFractionDigits: 2 })
  .format(n).replace("K", "k")
```

Esempi: `1234 → 1.23k`, `999995 → 1M`, `31319080 → 31.32M`, `1234567890 → 1.23B`. In Devvit (JS) si usa identico; in Python lo replica `format_damage()` di `preview/generate_preview.py`, verificato su ~3000 valori senza differenze.

## Campi disponibili per ogni giocatore (`user.getUserLite`)
- `_id`, `username`, `country`, `isActive`, `militaryRank`, `mu`
- `avatarUrl` (URL pubblico diretto su `https://media.warera.io/avatars/...`)
- `rankings`:
  - `weeklyUserDamages`: `{ value, rank, tier }` ← **Danno settimanale** (si resetta domenica 24:00 UTC)
  - `userDamages`: `{ value, rank, tier }` (Danno totale)
  - `userWealth`, `userLevel`, `userReferrals`, `userTerrain`, `userCasesOpened`, `userBounty`, `userMercenaryEarnings`, `userSkinsOwned`, `userMilestoneTiers`, `userMissionsClaimed`

## Unità Militari (`mu.getById` in batch)
- Dai giocatori scaricati con `user.getUserLite` si raccolgono gli ID `mu` unici (al 2026-12-11 ~24 UM in totale, di cui ~20 nel perimetro IT/SI/LI/MN e 4 estere da escludere).
- **Richiesta batch:** `GET /trpc/mu.getById,mu.getById,...?batch=1&input={"0":{"muId":"..."},...}` (~1–2 richieste extra in tutto).
- **Campi usati:** `_id`, `name`, `country`, `avatarUrl`, `rankings.muWeeklyDamages.value`.
- **Formato errore `NOT_FOUND`:** identico a `user.getUserLite` (HTTP `404` con `error.data.code === "NOT_FOUND"`, scartabile).
