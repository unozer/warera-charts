#!/usr/bin/env python3
"""Scarica i dati reali di oggi da WarEra (Italia + Proxy) e genera preview/classifica.html."""

import argparse
import html
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

BASE_URL = "https://api2.warera.io/trpc"
USER_AGENT = "WarEraITA-Preview/1.0"  # lo UA di default di urllib riceve 403 da Cloudflare
BATCH_SIZE = 25
MAX_ATTEMPTS = 4
COUNTRIES = [
    {"id": "6813b6d446e731854c7ac7a2", "code": "it", "name": "Italia", "flag": "🇮🇹"},
    {"id": "6813b6d446e731854c7ac7b4", "code": "si", "name": "Slovenia", "flag": "🇸🇮"},
    {"id": "696a81da63e2489f47e5a28c", "code": "li", "name": "Liechtenstein", "flag": "🇱🇮"},
    {"id": "683ddd2c24b5a2e114af15d7", "code": "mn", "name": "Mongolia", "flag": "🇲🇳"},
]
COUNTRY_BY_ID = {c["id"]: c for c in COUNTRIES}


class TransientApiError(Exception):
    """Errore temporaneo (rate limit, 5xx, rete): la richiesta va ritentata."""


def _rate_limit_pause(headers) -> None:
    """Rispetta gli header `ratelimit-*` di api2.warera.io (policy 100;w=60).

    Una richiesta tRPC in batch conta come UNA sola richiesta, qualunque sia il numero di procedure.
    """
    remaining = headers.get("ratelimit-remaining")
    reset = headers.get("ratelimit-reset")
    if remaining is not None and reset is not None and int(remaining) <= 1:
        wait = int(reset) + 1
        print(f"  rate limit quasi esaurito, attendo {wait}s", file=sys.stderr)
        time.sleep(wait)


def api_get(url: str) -> dict | list:
    """GET con User-Agent esplicito, rispetto del rate limit e retry sugli errori temporanei.

    Le risposte tRPC in batch possono arrivare con 207 (esito misto) o con 4xx se tutte le voci
    sono in errore: in quel caso il corpo è comunque l'array dei risultati e viene restituito.
    """
    for attempt in range(1, MAX_ATTEMPTS + 1):
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                body = resp.read()
                _rate_limit_pause(resp.headers)
                return json.loads(body)
        except urllib.error.HTTPError as e:
            body = e.read()
            if e.code == 429 or e.code >= 500:
                wait = int(e.headers.get("retry-after") or e.headers.get("ratelimit-reset") or 2 ** attempt)
                print(f"  HTTP {e.code}, tentativo {attempt}/{MAX_ATTEMPTS}, attendo {wait}s", file=sys.stderr)
                time.sleep(wait)
                continue
            try:
                parsed = json.loads(body)
            except ValueError:
                raise RuntimeError(f"HTTP {e.code} da {url[:120]}") from e
            if isinstance(parsed, list) and "batch=1" in url:
                return parsed
            raise RuntimeError(f"HTTP {e.code} da {url[:120]}: {parsed}") from e
        except (urllib.error.URLError, TimeoutError) as e:
            wait = 2 ** attempt
            print(f"  errore di rete ({e}), tentativo {attempt}/{MAX_ATTEMPTS}, attendo {wait}s", file=sys.stderr)
            time.sleep(wait)
    raise TransientApiError(f"Richiesta fallita dopo {MAX_ATTEMPTS} tentativi: {url[:120]}")


def fetch_country_user_ids(country_id: str) -> list[str]:
    ids: list[str] = []
    cursor: str | None = None
    while True:
        inp: dict = {"countryId": country_id, "limit": 100}
        if cursor:
            inp["cursor"] = cursor
        url = f"{BASE_URL}/user.getUsersByCountry?input=" + urllib.parse.quote(json.dumps(inp))
        data = api_get(url)["result"]["data"]
        ids.extend(item["_id"] for item in data["items"])
        cursor = data.get("nextCursor")
        if not cursor:
            break
    return ids


def _fetch_batch(chunk: list[str]) -> tuple[list[dict], list[str], list[str]]:
    """Ritorna (utenti, id non trovati, id con errore temporaneo) per un batch di getUserLite."""
    procs = ",".join(["user.getUserLite"] * len(chunk))
    inp = {str(idx): {"userId": uid} for idx, uid in enumerate(chunk)}
    url = f"{BASE_URL}/{procs}?batch=1&input=" + urllib.parse.quote(json.dumps(inp))
    resp = api_get(url)
    if not isinstance(resp, list) or len(resp) != len(chunk):
        raise RuntimeError(f"Risposta batch inattesa: {len(resp) if isinstance(resp, list) else type(resp)} voci per {len(chunk)} id")

    users: list[dict] = []
    not_found: list[str] = []
    failed: list[str] = []
    for uid, item in zip(chunk, resp):
        user = (item.get("result") or {}).get("data")
        if user:
            users.append(user)
            continue
        code = ((item.get("error") or {}).get("data") or {}).get("code")
        (not_found if code == "NOT_FOUND" else failed).append(uid)
    return users, not_found, failed


def fetch_users_batched(user_ids: list[str], batch_size: int = BATCH_SIZE) -> list[dict]:
    """Scarica tutti gli utenti. Ritenta le voci fallite; se alcune restano fallite interrompe.

    Una classifica con giocatori mancanti sembrerebbe valida ma sarebbe sbagliata: meglio fallire.
    Gli utenti NOT_FOUND (account eliminati tra listing e dettaglio) sono gli unici scartabili.
    """
    users: list[dict] = []
    pending = list(user_ids)
    not_found_all: list[str] = []
    for attempt in range(1, MAX_ATTEMPTS + 1):
        failed_round: list[str] = []
        for i in range(0, len(pending), batch_size):
            chunk = pending[i : i + batch_size]
            try:
                got, not_found, failed = _fetch_batch(chunk)
            except TransientApiError:
                got, not_found, failed = [], [], chunk
            users.extend(got)
            not_found_all.extend(not_found)
            failed_round.extend(failed)
        if not failed_round:
            break
        print(f"  {len(failed_round)} utenti falliti, ritento (giro {attempt}/{MAX_ATTEMPTS})", file=sys.stderr)
        pending = failed_round
        time.sleep(2 ** attempt)
    else:
        raise RuntimeError(f"{len(pending)} utenti non scaricati dopo {MAX_ATTEMPTS} giri: snapshot annullato")

    if not_found_all:
        print(f"  {len(not_found_all)} utenti non trovati (ignorati): {not_found_all}", file=sys.stderr)
    expected = len(user_ids) - len(not_found_all)
    if len(users) != expected:
        raise RuntimeError(f"Scaricati {len(users)} utenti su {expected} attesi: snapshot annullato")
    return users


_COMPACT_UNITS = [(Decimal(10) ** 12, "T"), (Decimal(10) ** 9, "B"), (Decimal(10) ** 6, "M"), (Decimal(10) ** 3, "k")]


def format_damage(value: float, max_fraction_digits: int = 2) -> str:
    """Replica il formatter del frontend WarEra (app.warera.io):

        new Intl.NumberFormat("en-US", {notation: "compact", compactDisplay: "short",
                                        maximumFractionDigits: 2}).format(n).replace("K", "k")

    Esempi: 1234 -> "1.23k", 999995 -> "1M", 31319080 -> "31.32M", 1234567890 -> "1.23B".
    """
    d = Decimal(str(value))
    sign = "-" if d < 0 else ""
    d = abs(d)
    q = Decimal(1).scaleb(-max_fraction_digits)

    def rnd(x: Decimal) -> Decimal:
        return x.quantize(q, rounding=ROUND_HALF_UP)

    # Come Intl: l'unità si sceglie dopo l'arrotondamento (999.995k -> 1M).
    unit_idx = next((i for i, (u, _) in enumerate(_COMPACT_UNITS) if d >= u), len(_COMPACT_UNITS))
    if unit_idx == len(_COMPACT_UNITS):
        num, suffix = rnd(d), ""
        if num >= 1000:
            unit_idx -= 1
    if unit_idx < len(_COMPACT_UNITS):
        divisor, suffix = _COMPACT_UNITS[unit_idx]
        num = rnd(d / divisor)
        if num >= 1000 and unit_idx > 0:
            divisor, suffix = _COMPACT_UNITS[unit_idx - 1]
            num = rnd(d / divisor)

    text = f"{num:f}"
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return f"{sign}{text}{suffix}"


def week_monday(snapshot_dt: datetime) -> datetime:
    """Lunedì (UTC) della settimana di gioco a cui appartiene lo snapshot.

    La settimana WarEra si azzera domenica 24:00 UTC, quindi si ragiona sempre in UTC: lo snapshot
    di domenica 23:55 UTC è ancora nella settimana che sta finendo, anche se a Roma è già lunedì.
    """
    utc = snapshot_dt.astimezone(timezone.utc)
    return (utc - timedelta(days=utc.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)


def post_title(snapshot_dt: datetime) -> str:
    """Titolo del post: usa settimana e anno ISO (es. 28/12/2026-03/01/2027 è la settimana 53 del 2026)."""
    iso_year, iso_week, _ = week_monday(snapshot_dt).isocalendar()
    return f"Classifica danni settimana {iso_week} - {iso_year}"


def format_week_range(snapshot_dt: datetime) -> str:
    months_it = [
        "Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno",
        "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre",
    ]
    monday = week_monday(snapshot_dt)
    sunday = monday + timedelta(days=6)
    if monday.year != sunday.year:
        return f"{monday.day:02d} {months_it[monday.month - 1]} {monday.year} - {sunday.day:02d} {months_it[sunday.month - 1]} {sunday.year}"
    if monday.month != sunday.month:
        return f"{monday.day:02d} {months_it[monday.month - 1]} - {sunday.day:02d} {months_it[sunday.month - 1]} {sunday.year}"
    return f"{monday.day:02d} - {sunday.day:02d} {months_it[sunday.month - 1]} {sunday.year}"


def main() -> None:
    # La console Windows (cp1252) non sa stampare le emoji delle bandiere.
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", action="store_true", help="Usa preview/data.json invece di chiamare l'API")
    args = parser.parse_args()

    out_dir = Path(__file__).parent
    cache_path = out_dir / "data.json"

    if args.cache and cache_path.exists():
        payload = json.loads(cache_path.read_text(encoding="utf-8"))
        top10 = payload["top10"]
    else:
        all_ids: list[str] = []
        for c in COUNTRIES:
            c_ids = fetch_country_user_ids(c["id"])
            print(f"{c['flag']} {c['name']}: {len(c_ids)} utenti")
            all_ids.extend(c_ids)

        unique_ids = list(dict.fromkeys(all_ids))
        users = fetch_users_batched(unique_ids)

        ranked = []
        for u in users:
            dmg = u.get("rankings", {}).get("weeklyUserDamages", {}).get("value", 0) or 0
            country = COUNTRY_BY_ID.get(u.get("country", ""), {"code": "??", "name": "Altro", "flag": "🏳️"})
            ranked.append(
                {
                    "id": u["_id"],
                    "username": u.get("username", "Unknown"),
                    "avatarUrl": u.get("avatarUrl") or "",
                    "countryCode": country["code"],
                    "countryName": country["name"],
                    "countryFlag": country["flag"],
                    "damage": dmg,
                    "damageFormatted": format_damage(dmg),
                }
            )

        ranked.sort(key=lambda x: x["damage"], reverse=True)
        top10 = ranked[:10]

        payload = {
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "totalUsersScanned": len(users),
            "top10": top10,
        }
        cache_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")

    snapshot_dt = datetime.fromisoformat(payload["generatedAt"])
    for p in top10:  # ricalcola sempre: la cache potrebbe avere un formato vecchio
        p["damageFormatted"] = format_damage(p["damage"])
    print(post_title(snapshot_dt))

    rows_html = []
    medals = {1: "🥇", 2: "🥈", 3: "🥉"}
    for idx, p in enumerate(top10, 1):
        medal_or_num = medals.get(idx, str(idx))
        rank_cls = f"rank-{idx}" if idx <= 3 else "rank-other"
        # username e avatarUrl li sceglie il giocatore: sempre con escape, e solo avatar https.
        username = html.escape(p["username"], quote=True)
        avatar_url = p["avatarUrl"] if p["avatarUrl"].startswith("https://") else ""
        avatar_html = (
            f'<img class="avatar" src="{html.escape(avatar_url, quote=True)}" alt="{username}" />'
            if avatar_url
            else f'<div class="avatar avatar-fallback">{html.escape(p["username"][:1].upper())}</div>'
        )
        rows_html.append(
            f"""
            <div class="row {rank_cls}">
              <div class="row-left">
                <span class="pos">{medal_or_num}</span>
                {avatar_html}
                <div class="player-info">
                  <span class="username">{username}</span>
                  <span class="country-tag" title="{p["countryName"]}">{p["countryFlag"]} {p["countryCode"].upper()}</span>
                </div>
              </div>
              <div class="row-right">
                <span class="score">{p["damageFormatted"]}</span>
                <span class="unit" title="{int(round(p["damage"])):,} dmg">
                  <svg class="flame-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M13.8 2.2C10.1 4.1 8.4 7.3 9.2 10.6c-.8-.9-1.1-2-.9-3.1C6.1 9.1 5 11.7 5.5 14.6c.4 2.4 2 4.3 4.2 5.2-1-.9-1.5-2.1-1.3-3.5.2-1.4 1.1-2.5 2.4-3.1-.3 1.2.1 2.4 1 3.1.9.7 2 .8 3 .3-.4 1.2-1.3 2.1-2.5 2.6 2.9.6 5.8-.9 6.9-3.7.8-2.1.4-4.5-1-6.3-.3 1.2-1.1 2.1-2.2 2.5.4-1.8-.2-3.7-1.6-4.9-.5 1.3-1.4 2.3-2.6 2.8.2-2.8 1-5.4 2-7.4Z"/>
                  </svg>
                </span>
              </div>
            </div>"""
        )

    week_range_str = format_week_range(snapshot_dt)
    nations_html = " · ".join(f'{c["flag"]} {c["name"]}' for c in COUNTRIES)
    page_html = f"""<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Preview Classifica WarEraITA</title>
  <style>
    :root {{
      --we-bg: #0D1516;
      --we-surface: #121E20;
      --we-surface-hover: #18272A;
      --we-border: #24383B;
      --we-red: #DC5D5F;
      --we-teal: #2DD4BF;
      --we-gold: #F5C451;
      --we-silver: #CBD5E1;
      --we-bronze: #D98A4E;
      --we-text: #EAF2F2;
      --we-muted: #8FA5A8;
      --we-mono: "Cascadia Mono", Consolas, Monaco, "Courier New", monospace;
    }}
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: var(--we-bg);
      color: var(--we-text);
      display: flex;
      justify-content: center;
      align-items: flex-start;
      padding: 24px 12px;
      min-height: 100vh;
    }}
    .card {{
      width: 100%;
      max-width: 680px;
      background-color: var(--we-surface);
      background-image:
        linear-gradient(rgba(45, 212, 191, 0.03) 1px, transparent 1px),
        linear-gradient(90deg, rgba(45, 212, 191, 0.03) 1px, transparent 1px);
      background-size: 24px 24px;
      border: 1px solid var(--we-border);
      border-top: 3px solid var(--we-red);
      border-radius: 8px;
      padding: 18px 16px 20px;
      box-shadow: 0 14px 34px rgba(0, 0, 0, 0.55);
    }}
    .header {{
      text-align: center;
      margin-bottom: 14px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--we-border);
    }}
    .brand {{
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      font-family: var(--we-mono);
      font-size: 19px;
      letter-spacing: 4px;
      color: var(--we-red);
      font-weight: 800;
      margin-bottom: 6px;
      text-transform: uppercase;
    }}
    .brand-logo {{
      width: 32px;
      height: 32px;
      flex-shrink: 0;
      color: inherit;
      filter: drop-shadow(0 0 6px rgba(220, 93, 95, 0.35));
    }}
    .title {{
      font-family: var(--we-mono);
      font-size: 19px;
      font-weight: 800;
      letter-spacing: 0.6px;
      color: #FFFFFF;
      margin-bottom: 10px;
      text-transform: uppercase;
    }}
    .meta {{
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: var(--we-muted);
    }}
    .badge {{
      background: rgba(13, 21, 22, 0.75);
      border: 1px solid var(--we-border);
      padding: 4px 10px;
      border-radius: 4px;
      color: var(--we-text);
      font-weight: 600;
      font-size: 12px;
      letter-spacing: 0.2px;
    }}
    .week-range {{
      font-family: var(--we-mono);
      font-size: 16px;
      font-weight: 700;
      color: #DCE6E7;
      letter-spacing: 0.5px;
    }}
    .list {{
      display: flex;
      flex-direction: column;
      gap: 6px;
    }}
    .row {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 12px;
      border-radius: 6px;
      background: rgba(13, 21, 22, 0.65);
      border: 1px solid var(--we-border);
      border-left: 3px solid transparent;
      transition: background 0.15s ease, border-color 0.15s ease;
    }}
    .row:hover {{
      background: var(--we-surface-hover);
      border-color: #324E52;
    }}
    .row.rank-1 {{
      background: linear-gradient(90deg, rgba(245, 196, 81, 0.13), rgba(13, 21, 22, 0.72));
      border-color: rgba(245, 196, 81, 0.35);
      border-left: 3px solid var(--we-gold);
    }}
    .row.rank-2 {{
      background: linear-gradient(90deg, rgba(203, 213, 225, 0.10), rgba(13, 21, 22, 0.72));
      border-color: rgba(203, 213, 225, 0.28);
      border-left: 3px solid var(--we-silver);
    }}
    .row.rank-3 {{
      background: linear-gradient(90deg, rgba(217, 138, 78, 0.11), rgba(13, 21, 22, 0.72));
      border-color: rgba(217, 138, 78, 0.30);
      border-left: 3px solid var(--we-bronze);
    }}
    .row-left {{
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }}
    .pos {{
      font-family: var(--we-mono);
      width: 26px;
      text-align: center;
      font-weight: 700;
      font-size: 13px;
      color: var(--we-muted);
      flex-shrink: 0;
    }}
    .rank-1 .pos, .rank-2 .pos, .rank-3 .pos {{
      font-size: 17px;
    }}
    .avatar {{
      width: 30px;
      height: 30px;
      border-radius: 50%;
      object-fit: cover;
      border: 1px solid var(--we-border);
      flex-shrink: 0;
      background: var(--we-bg);
    }}
    .avatar-fallback {{
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: var(--we-mono);
      font-weight: 700;
      font-size: 13px;
      color: var(--we-text);
    }}
    .player-info {{
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }}
    .username {{
      font-weight: 600;
      font-size: 14px;
      color: #FFFFFF;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }}
    .country-tag {{
      font-family: var(--we-mono);
      font-size: 10.5px;
      color: var(--we-muted);
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.08);
      padding: 1px 6px;
      border-radius: 4px;
      flex-shrink: 0;
    }}
    .row-right {{
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
      margin-left: 12px;
    }}
    .score {{
      font-family: var(--we-mono);
      font-weight: 700;
      font-size: 14px;
      color: var(--we-gold);
      font-variant-numeric: tabular-nums;
    }}
    .unit {{
      display: inline-flex;
      align-items: center;
      color: var(--we-red);
    }}
    .flame-icon {{
      width: 16px;
      height: 16px;
      display: block;
    }}
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="brand">
        <svg class="brand-logo" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.6" />
          <ellipse cx="12" cy="12" rx="4.3" ry="10" fill="none" stroke="currentColor" stroke-width="1.3" />
          <path d="M12 2v20M2 12h20M3.4 7h17.2M3.4 17h17.2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
        </svg>
        <span>WARERA</span>
      </div>
      <div class="title">TOP 10 - DANNO SETTIMANALE</div>
      <div class="meta">
        <span class="badge">{nations_html}</span>
        <span class="week-range">{week_range_str}</span>
      </div>
    </div>
    <div class="list">
      {"".join(rows_html)}
    </div>
  </div>
</body>
</html>
"""
    (out_dir / "classifica.html").write_text(page_html, encoding="utf-8")
    print(f"Generato {out_dir / 'classifica.html'} (Top 10).")


if __name__ == "__main__":
    main()
