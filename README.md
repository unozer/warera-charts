# WarEra Classifiche

Community app for **r/WarEraITA**. Every Monday morning it posts the weekly **Top 10 damage leaderboards** (players and Military Units) for Italy and the "proxy" countries used by Italian players (Slovenia, Liechtenstein, Mongolia).

> Unofficial, community-made app. Not affiliated with or endorsed by WarEra or its developers.

## What it does

- **Sunday night** (23:35 and 23:48 UTC, shortly before the game resets its weekly leaderboards) a scheduled GitHub Actions workflow reads the public WarEra API (`api2.warera.io`), builds both Top 10 snapshots (players and Military Units), and posts them as JSON embeds into a private community Discord channel.
- **Monday at 06:00 (Italian time)** the Devvit app reads the Sunday snapshot for the closed week from that private Discord channel (`discord.com`), saves it in Redis, and publishes two posts: one for players (`Classifica danni settimana <N> - <YEAR>`) and one for Military Units (`Classifica danni UM settimana <N> - <YEAR>`). Each card shows rank, avatar, name, country, damage, and week-over-week rank change (`▲`/`▼`/`=`/`N`, shown once a previous week exists). If the subreddit has a post flair named `classifiche`, it is applied.
- For old.reddit and clients without interactive posts, the post also contains a text table with the same leaderboard.
- Each week is published only once, even if the scheduled job runs several times.
- If something fails (snapshot not found or post not published), the app sends a notification to the subreddit's **Modmail** (*Notifications* section), configurable in the app settings.

## Who it is for

The moderators and community of r/WarEraITA. The app only works in subreddits where it is installed and requires no action from users.

## Important notes

- The Devvit app reads pre-computed public game snapshots (name, avatar, country, weekly damage) from the community's private Discord channel via `discord.com`, and **reads or sends zero Reddit user data** externally.
- Reddit posts cannot display external images, so the avatars of the 10 players are re-uploaded to Reddit when the post is published.
- Weekly snapshots and the avatar cache expire after 30 days. When a post is deleted or removed, the app deletes the leaderboard data linked to that post.
- If no valid snapshot is found on Monday morning, that week's post is not published and Modmail is notified.
- The leaderboard card and post titles are in Italian, the language of the community.

## Fetch Domains

The following domain is requested for this app:

- `discord.com` - Included in Devvit's Global Fetch Allowlist. Used strictly server-side (on Monday at 06:00 `Europe/Rome` and via the moderator test menu command) to read the weekly leaderboard JSON embeds posted to a private community Discord channel:
  - `GET /api/v10/channels/{channelId}/messages` (authenticated read-only request using the app's global `discordBotToken` secret and `discordChannelId` setting).
  - **Zero Reddit user data** (no usernames, user IDs, posts, comments, or analytics) is ever sent to `discord.com`.

## Configuration

1. In the app's global Developer Settings, set **`discordBotToken`** (Bot token with `View Channel` and `Read Message History` on the private snapshot channel) and **`discordChannelId`**.
2. Install the app in the subreddit from its page in the Reddit App Directory.
3. In the installation settings, **"Avvisi di errore in Modmail"** is enabled by default so errors are reported in the subreddit Modmail (*Notifications* section). Turn it off if you prefer logs only.
4. *(Optional)* Create a post flair with text `classifiche`: it will be applied to leaderboard posts.

Nothing else is needed: snapshots and publishing run automatically every week.

## Moderator commands

From the subreddit menu (moderators only):

| Command | What it does |
| :--- | :--- |
| **WarEra: test snapshot classifica** | Reads the latest snapshot from the configured Discord channel and shows a toast with the #1 player and #1 Military Unit. Saves and publishes nothing. |
| **WarEra: pubblica ora da Discord (TEST)** | Reads the latest real snapshots (players and Military Units) from Discord and publishes both `[TEST]` posts to the subreddit. |
| **WarEra: pubblica classifica di prova** | Publishes a `[TEST]` players post with sample data, without calling Discord. Meant for a test subreddit. |
| **WarEra: pubblica classifica UM di prova** | Publishes a `[TEST]` Military Units post with sample data, without calling Discord. Meant for a test subreddit. |
| **WarEra: test avviso** | Sends a test notification to the subreddit's Modmail (*Notifications* section). |

## Terms and privacy

- [Terms and Conditions](https://unozer.github.io/warera-charts/termini/)
- [Privacy Policy](https://unozer.github.io/warera-charts/privacy/)

## Contact

The r/WarEraITA moderators, via [modmail](https://www.reddit.com/message/compose?to=/r/WarEraITA).

## Development

Technical documentation and design decisions (in Italian) are in [`docs/`](docs/README.md).
