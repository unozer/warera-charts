# WarEra Classifiche

Community app for **r/WarEraITA**. Every Monday morning it posts the weekly **Top 10 damage leaderboard** of WarEra players from Italy and the "proxy" countries used by Italian players (Slovenia, Liechtenstein, Mongolia).

> Unofficial, community-made app. Not affiliated with or endorsed by WarEra or its developers.

## What it does

- **Sunday night** (23:50 and 23:55 UTC, shortly before the game resets its weekly leaderboards) it reads the weekly damage of the players of the four countries from WarEra's public API and stores the Top 10.
- **Monday at 06:00 (Italian time)** it publishes a post with the leaderboard: a card showing rank, avatar, name, country, damage, and week-over-week rank change (`▲`/`▼`/`=`/`N`, shown once a previous week exists) of each player. The post title is in Italian: `Classifica danni settimana <N> - <YEAR>` ("Damage leaderboard week N"). If the subreddit has a post flair named `classifiche`, it is applied.
- For old.reddit and clients without interactive posts, the post also contains a text table with the same leaderboard.
- Each week is published only once, even if the scheduled job runs several times.
- If something fails (snapshot not saved or post not published), the app sends a notification to the subreddit's **Modmail** (*Notifications* section), configurable in the app settings.

## Who it is for

The moderators and community of r/WarEraITA. The app only works in subreddits where it is installed and requires no action from users.

## Important notes

- Data comes only from WarEra's **public** API (`api2.warera.io`), with no account or token. The app reads public game data only (name, avatar, country, weekly damage) and **no Reddit user data**.
- Reddit posts cannot display external images, so the avatars of the 10 players are re-uploaded to Reddit when the post is published.
- Weekly snapshots and the avatar cache expire after 30 days. When a post is deleted or removed, the app deletes the leaderboard data linked to that post.
- If WarEra's API does not respond on Sunday night, that week's post is not published and Modmail is notified.
- The leaderboard card and post titles are in Italian, the language of the community.

## Configuration

1. Install the app in the subreddit from its page in the Reddit App Directory.
2. In the installation settings, **"Avvisi di errore in Modmail"** is enabled by default so errors are reported in the subreddit Modmail (*Notifications* section). Turn it off if you prefer logs only.
3. *(Optional)* Create a post flair with text `classifiche`: it will be applied to leaderboard posts.

Nothing else is needed: snapshots and publishing run automatically every week.

## Moderator commands

From the subreddit menu (moderators only):

| Command | What it does |
| :--- | :--- |
| **WarEra: test snapshot classifica** | Reads WarEra data now and shows a toast with the number of players and the #1. Saves and publishes nothing. |
| **WarEra: pubblica classifica di prova** | Publishes a `[TEST]` post with sample data, without calling WarEra. Meant for a test subreddit. |
| **WarEra: test avviso** | Sends a test notification to the subreddit's Modmail (*Notifications* section). |

## Terms and privacy

- [Terms and Conditions](https://unozer.github.io/warera-charts/termini/)
- [Privacy Policy](https://unozer.github.io/warera-charts/privacy/)

## Contact

The r/WarEraITA moderators, via [modmail](https://www.reddit.com/message/compose?to=/r/WarEraITA).

## Development

Technical documentation and design decisions (in Italian) are in [`docs/`](docs/README.md).
