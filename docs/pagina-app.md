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
| Terms and Conditions | `https://unozer.github.io/warera-charts/termini/` |
| Privacy Policy | `https://unozer.github.io/warera-charts/privacy/` |
| Icona | `assets/icon.png` (1024×1024 PNG, mappamondo rosso su sfondo `#121e20` con griglia teal, collegata in `devvit.json` → `marketingAssets.icon`). |

## Pubblicazione su GitHub Pages

I testi legali sono pubblicati tramite **GitHub Pages** a partire dalla cartella `site/` sul branch `gh-pages` (senza toccare il wiki di r/WarEraITA):

| Pagina | URL pubblico | Sorgente |
| :--- | :--- | :--- |
| Home | `https://unozer.github.io/warera-charts/` | `site/index.html` |
| Termini e condizioni | `https://unozer.github.io/warera-charts/termini/` | `site/termini/index.html` |
| Privacy Policy | `https://unozer.github.io/warera-charts/privacy/` | `site/privacy/index.html` |

Su GitHub (`unozer/warera-charts`): il repository deve essere **pubblico** e in **Settings → Pages** la sorgente deve essere impostata su **Deploy from a branch** → **`gh-pages`** / **`/(root)`**. Per aggiornare il sito dopo modifiche in `site/` su `main`: `git subtree push --prefix site origin gh-pages`. I testi di riferimento restano allineati con `docs/legal/termini.md` e `docs/legal/privacy.md`.

## Logo e marchio WarEra

Le Devvit Rules vietano loghi e marchi di terzi **senza permesso scritto** ("You may not use external logos or trademarks in your app without express written permission"; "Don't use third-party IP w/o permission"). **Deciso:** il logo ufficiale è stato tolto. La card usa un emblema nostro, un mappamondo stilizzato nello stesso rosso della scritta, e il nome "WarEra" resta solo come riferimento descrittivo. Dettagli in `decisioni.md` §10.
