# WarEra Classifiche

*Italiano · [English below](#english)*

App della community **r/WarEraITA** che ogni lunedì mattina pubblica nel subreddit la classifica settimanale **Top 10 dei danni** dei giocatori di WarEra di Italia e delle nazioni "proxy" usate dai giocatori italiani (Slovenia, Liechtenstein, Mongolia).

> App non ufficiale, sviluppata dalla community. Non è affiliata a WarEra né approvata dai suoi sviluppatori.

## Cosa fa

- **Domenica sera** (23:50 e 23:55 UTC, poco prima che il gioco azzeri le classifiche settimanali) legge dall'API pubblica di WarEra i danni settimanali dei giocatori delle quattro nazioni e salva la Top 10.
- **Lunedì alle 06:00 (ora italiana)** pubblica un post con la classifica: una card con posizione, avatar, nome, nazione e danno di ciascun giocatore. Titolo: `Classifica danni settimana <N> - <ANNO>`. Se nel subreddit esiste un flair dei post chiamato `classifiche`, viene applicato.
- Per old.reddit e per le app senza supporto ai post interattivi, il post contiene anche una tabella di testo con la stessa classifica.
- Ogni settimana viene pubblicata una sola volta, anche se il cron gira più volte.
- Se qualcosa va storto (snapshot non salvato o post non pubblicato), l'app manda un messaggio privato **a un solo utente** scelto nelle impostazioni, non a tutti i moderatori.

## Per chi è

Per i moderatori e la community di r/WarEraITA. L'app funziona solo nei subreddit in cui è installata e non richiede alcuna azione agli utenti.

## Note importanti

- I dati arrivano solo dall'API **pubblica** di WarEra (`api2.warera.io`), senza account né token. L'app legge solo dati di gioco pubblici (nome, avatar, nazione, danno settimanale) e **nessun dato degli utenti Reddit**.
- I post Reddit non possono mostrare immagini esterne: gli avatar dei 10 giocatori vengono ricaricati su Reddit al momento della pubblicazione.
- Snapshot settimanali e cache degli avatar scadono dopo 30 giorni. Se un post viene eliminato o rimosso, l'app cancella i dati della classifica collegati a quel post.
- Se l'API di WarEra non risponde la domenica sera, quella settimana il post non viene pubblicato e l'utente impostato riceve un avviso.

## Configurazione

1. Installa l'app nel subreddit dalla sua pagina nella Reddit App Directory.
2. Nelle impostazioni dell'installazione compila **"Utente Reddit da avvisare in caso di errori"** con un nome utente senza `u/`. Lascialo vuoto per non ricevere avvisi.
3. *(Facoltativo)* Crea un flair dei post con testo `classifiche`: verrà applicato ai post della classifica.

Non serve altro: snapshot e pubblicazione partono da soli ogni settimana.

## Comandi per i moderatori

Dal menu del subreddit (riservati ai moderatori):

| Comando | Cosa fa |
| :--- | :--- |
| **WarEra: test snapshot classifica** | Legge subito i dati da WarEra e mostra un avviso con il numero di giocatori e il primo in classifica. Non salva e non pubblica nulla. |
| **WarEra: pubblica classifica di prova** | Pubblica un post `[TEST]` con dati di esempio, senza chiamare WarEra. Da usare in un subreddit di prova. |
| **WarEra: test avviso** | Invia un messaggio privato di prova all'utente impostato per gli avvisi. |

## Termini e privacy

- [Termini e condizioni](https://www.reddit.com/r/WarEraITA/wiki/warera-classifiche/termini)
- [Privacy Policy](https://www.reddit.com/r/WarEraITA/wiki/warera-classifiche/privacy)

## Contatti

Moderatori di r/WarEraITA, tramite [modmail](https://www.reddit.com/message/compose?to=/r/WarEraITA).

---

<a id="english"></a>

# WarEra Classifiche (English)

Community app for **r/WarEraITA**. Every Monday morning it posts the weekly **Top 10 damage leaderboard** of WarEra players from Italy and the "proxy" countries used by Italian players (Slovenia, Liechtenstein, Mongolia).

> Unofficial, community-made app. Not affiliated with or endorsed by WarEra or its developers.

## What it does

- **Sunday night** (23:50 and 23:55 UTC, shortly before the game resets its weekly leaderboards) it reads the weekly damage of the players of the four countries from WarEra's public API and stores the Top 10.
- **Monday at 06:00 (Italian time)** it publishes a post with the leaderboard: a card showing rank, avatar, name, country and damage of each player. Title: `Classifica danni settimana <N> - <YEAR>`. If the subreddit has a post flair named `classifiche`, it is applied.
- For old.reddit and clients without interactive posts, the post also contains a text table with the same leaderboard.
- Each week is published only once, even if the scheduled job runs several times.
- If something fails (snapshot not saved or post not published), the app sends a private message to **one user** chosen in the settings, not to all moderators.

## Who it is for

The moderators and community of r/WarEraITA. The app only works in subreddits where it is installed and requires no action from users.

## Important notes

- Data comes only from WarEra's **public** API (`api2.warera.io`), with no account or token. The app reads public game data only (name, avatar, country, weekly damage) and **no Reddit user data**.
- Reddit posts cannot display external images, so the avatars of the 10 players are re-uploaded to Reddit when the post is published.
- Weekly snapshots and the avatar cache expire after 30 days. When a post is deleted or removed, the app deletes the leaderboard data linked to that post.
- If WarEra's API does not respond on Sunday night, that week's post is not published and the configured user is alerted.

## Configuration

1. Install the app in the subreddit from its page in the Reddit App Directory.
2. In the installation settings, fill in **"Utente Reddit da avvisare in caso di errori"** (user to alert on errors) with a username without `u/`. Leave it empty to disable alerts.
3. *(Optional)* Create a post flair with text `classifiche`: it will be applied to leaderboard posts.

Nothing else is needed: snapshots and publishing run automatically every week.

## Moderator commands

From the subreddit menu (moderators only):

| Command | What it does |
| :--- | :--- |
| **WarEra: test snapshot classifica** | Reads WarEra data now and shows a toast with the number of players and the #1. Saves and publishes nothing. |
| **WarEra: pubblica classifica di prova** | Publishes a `[TEST]` post with sample data, without calling WarEra. Meant for a test subreddit. |
| **WarEra: test avviso** | Sends a test private message to the user configured for alerts. |

## Terms and privacy

- [Terms and Conditions](https://www.reddit.com/r/WarEraITA/wiki/warera-classifiche/termini)
- [Privacy Policy](https://www.reddit.com/r/WarEraITA/wiki/warera-classifiche/privacy)

## Contact

The r/WarEraITA moderators, via [modmail](https://www.reddit.com/message/compose?to=/r/WarEraITA).

## Development

Technical documentation and design decisions are in [`docs/`](docs/README.md).
