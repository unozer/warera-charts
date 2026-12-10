# Pagina dell'app e pubblicazione

Cosa serve per far approvare l'app da Reddit e installarla su r/WarEraITA, che ha più di 200 iscritti.

## Perché serve

- Le app si possono installare solo su subreddit con **meno di 200 iscritti** (come quello di test) finché Reddit non le approva.
- Le app che usano **HTTP fetch** (per noi `api2.warera.io`) devono avere l'approvazione e **Termini e Privacy Policy propri**: un link ai documenti di Reddit non basta.
- La revisione si avvia con `npx devvit publish`. Di solito dura **circa una settimana**, di più per le app con funzioni "premium" come il fetch.
- Ogni modifica pubblicata in seguito passa di nuovo in revisione (in modo semplificato se non cambia funzionalità).

## Cosa compilare (insieme)

Pagina: <https://developers.reddit.com/apps/warera-classifiche> → impostazioni o dettagli dell'app.

| Campo | Contenuto |
| :--- | :--- |
| Descrizione breve | `Weekly Top 10 WarEra damage leaderboard for r/WarEraITA (Italy + Slovenia, Liechtenstein, Mongolia). Unofficial community app.` |
| Descrizione / About | Presa dal `README.md` nella root, già pronto, in inglese. Si aggiorna a ogni `devvit upload`/`publish`. |
| Terms and Conditions | `https://www.reddit.com/r/WarEraITA/wiki/warera-classifiche/termini` |
| Privacy Policy | `https://www.reddit.com/r/WarEraITA/wiki/warera-classifiche/privacy` |
| Icona | Il nostro mappamondo (lo stesso della card), **non** il logo WarEra. |

## Pagine wiki da creare su r/WarEraITA

| Pagina | Testo da incollare |
| :--- | :--- |
| `warera-classifiche/termini` | `docs/legal/termini.md` |
| `warera-classifiche/privacy` | `docs/legal/privacy.md` |

Il wiki di Reddit usa Markdown, quindi i file si incollano così come sono. Dopo la creazione, conviene impostare la modifica delle due pagine come riservata ai moderatori.

## Logo e marchio WarEra

Le Devvit Rules vietano loghi e marchi di terzi **senza permesso scritto** ("You may not use external logos or trademarks in your app without express written permission"; "Don't use third-party IP w/o permission"). **Deciso:** il logo ufficiale è stato tolto. La card usa un emblema nostro, un mappamondo stilizzato nello stesso rosso della scritta, e il nome "WarEra" resta solo come riferimento descrittivo. Dettagli in `decisioni.md` §10.
