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
| Descrizione breve | `Classifica settimanale Top 10 dei danni WarEra per r/WarEraITA (Italia + Slovenia, Liechtenstein, Mongolia). App della community, non ufficiale.` |
| Descrizione / About | Presa dal `README.md` nella root, già pronto e in due lingue. Si aggiorna a ogni `devvit upload`/`publish`. |
| Terms and Conditions | `https://www.reddit.com/r/WarEraITA/wiki/warera-classifiche/termini` |
| Privacy Policy | `https://www.reddit.com/r/WarEraITA/wiki/warera-classifiche/privacy` |
| Icona | Da decidere: un'icona nostra, **non** il logo WarEra (vedi sotto). |

## Pagine wiki da creare su r/WarEraITA

| Pagina | Testo da incollare |
| :--- | :--- |
| `warera-classifiche/termini` | `docs/legal/termini.md` |
| `warera-classifiche/privacy` | `docs/legal/privacy.md` |

Il wiki di Reddit usa Markdown, quindi i file si incollano così come sono. Dopo la creazione, conviene impostare la modifica delle due pagine come riservata ai moderatori.

## Logo e marchio WarEra

Le Devvit Rules vietano loghi e marchi di terzi **senza permesso scritto** ("You may not use external logos or trademarks in your app without express written permission"; "Don't use third-party IP w/o permission"). Oggi la card mostra il logo ufficiale WarEra (`public/logo.png`). Le strade possibili:

1. **Chiedere un permesso scritto** agli sviluppatori di WarEra (Discord o email) per usare logo e nome in un'app della community.
2. **Togliere il logo** e usare un emblema nostro (es. la fiamma già usata per il danno), tenendo il nome "WarEra" solo come riferimento descrittivo ("classifiche di WarEra").

Decisione: vedi `decisioni.md`.
