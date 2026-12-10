#!/usr/bin/env python3
"""Scarica i dati reali di oggi da WarEra (Italia + Proxy) e genera preview/classifica.html."""

import argparse
import json
import subprocess
import urllib.parse
from datetime import datetime, timedelta, timezone
from pathlib import Path

BASE_URL = "https://api2.warera.io/trpc"
COUNTRIES = [
    {"id": "6813b6d446e731854c7ac7a2", "code": "it", "name": "Italia", "flag": "🇮🇹"},
    {"id": "6813b6d446e731854c7ac7b4", "code": "si", "name": "Slovenia", "flag": "🇸🇮"},
    {"id": "696a81da63e2489f47e5a28c", "code": "li", "name": "Liechtenstein", "flag": "🇱🇮"},
    {"id": "683ddd2c24b5a2e114af15d7", "code": "mn", "name": "Mongolia", "flag": "🇲🇳"},
]
COUNTRY_BY_ID = {c["id"]: c for c in COUNTRIES}


def api_get(url: str) -> dict | list:
    out = subprocess.check_output(["curl", "-s", "-f", "-A", "WarEraITA-Preview/1.0", url])
    return json.loads(out)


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


def fetch_users_batched(user_ids: list[str], batch_size: int = 25) -> list[dict]:
    users: list[dict] = []
    for i in range(0, len(user_ids), batch_size):
        chunk = user_ids[i : i + batch_size]
        procs = ",".join(["user.getUserLite"] * len(chunk))
        inp = {str(idx): {"userId": uid} for idx, uid in enumerate(chunk)}
        url = f"{BASE_URL}/{procs}?batch=1&input=" + urllib.parse.quote(json.dumps(inp))
        resp = api_get(url)
        for item in resp:
            user = item.get("result", {}).get("data")
            if user:
                users.append(user)
    return users


def format_damage(value: float) -> str:
    if value >= 1_000_000:
        return f"{value / 1_000_000:.1f}M"
    if value >= 1_000:
        return f"{value / 1_000:.1f}K"
    return f"{int(value)}"


def format_week_range(ref_dt: datetime) -> str:
    months_it = [
        "Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno",
        "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre",
    ]
    monday = ref_dt - timedelta(days=ref_dt.weekday())
    sunday = monday + timedelta(days=6)
    if monday.year != sunday.year:
        return f"{monday.day:02d} {months_it[monday.month - 1]} {monday.year} - {sunday.day:02d} {months_it[sunday.month - 1]} {sunday.year}"
    if monday.month != sunday.month:
        return f"{monday.day:02d} {months_it[monday.month - 1]} - {sunday.day:02d} {months_it[sunday.month - 1]} {sunday.year}"
    return f"{monday.day:02d} - {sunday.day:02d} {months_it[sunday.month - 1]} {sunday.year}"


def main() -> None:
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

    rows_html = []
    medals = {1: "🥇", 2: "🥈", 3: "🥉"}
    for idx, p in enumerate(top10, 1):
        medal_or_num = medals.get(idx, str(idx))
        rank_cls = f"rank-{idx}" if idx <= 3 else "rank-other"
        avatar_html = (
            f'<img class="avatar" src="{p["avatarUrl"]}" alt="{p["username"]}" />'
            if p["avatarUrl"]
            else f'<div class="avatar avatar-fallback">{p["username"][:1].upper()}</div>'
        )
        rows_html.append(
            f"""
            <div class="row {rank_cls}">
              <div class="row-left">
                <span class="pos">{medal_or_num}</span>
                {avatar_html}
                <div class="player-info">
                  <span class="username">{p["username"]}</span>
                  <span class="country-tag" title="{p["countryName"]}">{p["countryFlag"]} {p["countryCode"].upper()}</span>
                </div>
              </div>
              <div class="row-right">
                <span class="score">{p["damageFormatted"]}</span>
                <span class="unit" title="{p["damage"]:,} dmg">
                  <svg class="flame-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M13.8 2.2C10.1 4.1 8.4 7.3 9.2 10.6c-.8-.9-1.1-2-.9-3.1C6.1 9.1 5 11.7 5.5 14.6c.4 2.4 2 4.3 4.2 5.2-1-.9-1.5-2.1-1.3-3.5.2-1.4 1.1-2.5 2.4-3.1-.3 1.2.1 2.4 1 3.1.9.7 2 .8 3 .3-.4 1.2-1.3 2.1-2.5 2.6 2.9.6 5.8-.9 6.9-3.7.8-2.1.4-4.5-1-6.3-.3 1.2-1.1 2.1-2.2 2.5.4-1.8-.2-3.7-1.6-4.9-.5 1.3-1.4 2.3-2.6 2.8.2-2.8 1-5.4 2-7.4Z"/>
                  </svg>
                </span>
              </div>
            </div>"""
        )

    week_range_str = format_week_range(datetime.now(timezone.utc))
    nations_html = " · ".join(f'{c["flag"]} {c["name"]}' for c in COUNTRIES)
    html = f"""<!DOCTYPE html>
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
      width: 34px;
      height: 34px;
      border-radius: 8px;
      object-fit: contain;
      background: #080E0F;
      border: 1px solid rgba(220, 93, 95, 0.55);
      box-shadow: 0 0 12px rgba(220, 93, 95, 0.22);
      padding: 2px;
      flex-shrink: 0;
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
        <img class="brand-logo" src="https://warera.io/android-chrome-192x192.png?v=3" alt="WarEra Logo" />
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
    (out_dir / "classifica.html").write_text(html, encoding="utf-8")
    print(f"Generato {out_dir / 'classifica.html'} (Top 10).")


if __name__ == "__main__":
    main()
