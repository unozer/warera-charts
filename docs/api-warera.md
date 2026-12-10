# Analisi API WarEra

Analisi effettuata il **2026-12-10** sull'API ufficiale `https://api2.warera.io/trpc/`.

## Autenticazione & Rate Limit
- **API Token:** **Non necessario** per gli endpoint pubblici usati per le classifiche (`country.getAllCountries`, `user.getUsersByCountry`, `user.getUserLite`, `ranking.getRanking`).
- **Protocollo:** Tutte le chiamate tRPC usano HTTP `GET` con parametro `input` serializzato in JSON.
- **User-Agent:** Il `User-Agent` di default di Python `urllib` riceve `403 Forbidden` da Cloudflare; impostare un `User-Agent` esplicito (es. `WarEraITA-Bot/1.0`) o usare `fetch` (Node/Devvit).
- **Rate Limit:** Header osservati sulla risposta:
  - `ratelimit-limit: 100`
  - `ratelimit-policy: 100;w=60` (**100 richieste ogni 60 secondi**).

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

## Campi disponibili per ogni giocatore (`user.getUserLite`)
- `_id`, `username`, `country`, `isActive`, `militaryRank`, `mu`
- `avatarUrl` (URL pubblico diretto su `https://media.warera.io/avatars/...`)
- `rankings`:
  - `weeklyUserDamages`: `{ value, rank, tier }` ← **Danno settimanale** (si resetta domenica 24:00 UTC)
  - `userDamages`: `{ value, rank, tier }` (Danno totale)
  - `userWealth`, `userLevel`, `userReferrals`, `userTerrain`, `userCasesOpened`, `userBounty`, `userMercenaryEarnings`, `userSkinsOwned`, `userMilestoneTiers`, `userMissionsClaimed`
