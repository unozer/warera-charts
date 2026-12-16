# Registro delle Decisioni

In questo file vengono tracciate le scelte tecniche e operative prese durante lo sviluppo del progetto.

---

## 2026-12-10

### 1. Piattaforma di pubblicazione: Reddit Devvit (Custom Post)
- **Decisione:** Usare **Reddit Devvit** (*Devvit Web*) invece di uno script Python esterno (`PRAW`).
- **Motivazione:**
  - Non richiede server esterni, VPS o deploy su Cloudflare.
  - Non è bloccato dalla *Responsible Builder Policy* (che richiede approvazione manuale per nuove app OAuth `prefs/apps`).
  - Permette di renderizzare grafiche HTML/CSS direttamente nel post (come `war-era-tier-list` su `r/Serbia_WarEra`) senza dover generare e caricare immagini `.png`.

### 2. Gestione del reset settimanale e orari (Domenica 24:00 UTC / Lunedì 06:00 IT)
- **Decisione:**
  1. **Doppio Snapshot di sicurezza:** Domenica alle **23:50 UTC** (`50 23 * * 0`) e alle **23:55 UTC** (`55 23 * * 0`) — legge i dati da WarEra e li salva in **Redis** di Devvit. Lo snapshot delle 23:55 sovrascrive quello delle 23:50 solo se va a buon fine.
  2. **Pubblicazione:** Lunedì alle **06:00 ora italiana (`Europe/Rome`)** tutto l'anno — cron su `0 4,5 * * 1` (04:00 e 05:00 UTC) con controllo nel codice dell'ora `Europe/Rome == 6` (per gestire automaticamente ora solare UTC+1 e ora legale UTC+2) e flag di idempotenza su Redis.
- **Motivazione:** Le classifiche settimanali di WarEra si azzerano la domenica alle 24:00 UTC; il doppio snapshot protegge da eventuali timeout momentanei dell'API o ritardi dello scheduler poco prima del reset.
- **Regole di validità dello snapshot** (aggiunte il 2026-12-10). Un cron in ritardo che parte dopo il reset riceverebbe danni azzerati e la chiamata "andrebbe a buon fine", sovrascrivendo lo snapshot buono. Uno snapshot si salva solo se:
  1. è iniziato **e** terminato prima di lunedì 00:00 UTC (stessa settimana di gioco);
  2. tutti gli utenti sono stati scaricati (solo `NOT_FOUND` è scartabile, vedi `api-warera.md`);
  3. se esiste già uno snapshot della stessa settimana, il **danno totale** del nuovo è ≥ di quello vecchio (nella settimana il danno può solo crescere).
- **Chiave dello snapshot:** ogni snapshot salva `capturedAt` (UTC) e la settimana ISO (`anno-settimana`). La pubblicazione del lunedì legge lo snapshot della settimana **precedente**; se manca, non pubblica e lo segnala ai mod.
- **Implementazione dei cron** (2026-12-10). La documentazione Devvit non indica il fuso orario dei cron, quindi i cron partono più spesso e il codice decide quando agire (`src/shared/schedule.ts`):
  - `snapshot` gira ogni 5 minuti (`*/5 * * * *`) e agisce solo **domenica tra le 23:50 e le 23:59 UTC**, cioè alle 23:50 e alle 23:55;
  - `publish` gira ogni ora (`0 * * * *`) e agisce solo **lunedì alle 06 di `Europe/Rome`**, con ora legale e solare gestite da `Intl`.
  - Il risultato è lo stesso dei cron originali, ma non dipende dal fuso dello scheduler.
- **Chiavi Redis:**
  - `snapshot:<settimana>`: ultimo snapshot valido;
  - `published:<settimana>`: ID del post pubblicato, per non pubblicare due volte;
  - `post:<postId>`: copia dello snapshot mostrato da quel post.

### 3. Documentazione di progetto
- **Decisione:** Mantenere tutta la documentazione, le decisioni e la lista delle attività in file Markdown nella cartella `docs/`.

### 4. Strategia API WarEra senza API Token
- **Decisione:** Usare `user.getUsersByCountry` (`limit: 100`) seguito da `user.getUserLite` in **tRPC batch** (25–50 utenti per richiesta) senza API token.
- **Motivazione:**
  - `ranking.getRanking` restituisce solo la Top 100 globale ignorando il filtro paese.
  - Il batching riduce il tutto a ~13–20 richieste HTTP totali per tutte e 4 le nazioni, restando ampiamente sotto il rate limit di **100 richieste / 60 secondi** di `api2.warera.io`.
  - Non serve esporre nessun `apiToken` personale nell'app.

### 5. Perimetro della classifica: Italia + Nazioni Proxy e Metrica iniziale
- **Decisione:**
  - **Metrica iniziale:** Classifica **Top 10** dei **danni settimanali dei player** (`rankings.weeklyUserDamages.value`).
  - **Nazioni incluse:** **Italia** (`it`) + le 3 nazioni proxy italiane: **Slovenia** (`si`), **Liechtenstein** (`li`), **Mongolia** (`mn`).
- **Motivazione:** Le 3 nazioni proxy ospitano giocatori italiani che devono comparire nella classifica della community `r/WarEraITA`. In grafica/tabella possiamo mostrare la bandiera della nazione di appartenenza (o un badge) accanto a ciascun player.

### 7. Struttura del progetto Devvit
- **Decisione:** Partire dal template ufficiale **`reddit/devvit-template-bare`** (commit `13dd59e`, Devvit `0.15.7`), copiato nella root del repo invece di usare il wizard `npm create devvit`, che richiede il login.
- **Motivazione:**
  - Senza framework (server Node `http`, build con esbuild): la card è HTML/CSS statico e React non serve.
  - Test con il runner integrato di Node, typecheck TypeScript e lint Biome già configurati, più la CI GitHub.
- **Dettagli:**
  - Nome app **`warera-classifiche`** (scelto il 2026-12-10 al primo upload, al posto di `warera-charts`). È in italiano come il subreddit, coincide con il flair `classifiche` e va bene anche per classifiche future oltre ai danni. Il nome **non si può cambiare** ed è visibile: è l'account autore dei post (u/warera-classifiche) e lo slug della pagina dell'app. Il repo GitHub resta `warera-charts`.
  - La descrizione dell'app (README.md nella root) dichiara che è un'app della community **non affiliata a WarEra**.
  - Per ora **solo server** *(completato in §8)*: il post (`post` in `devvit.json`, `src/client`) arriva con la Fase 3.
  - Il client API e le regole di snapshot sono il porting in TypeScript della logica già verificata in `preview/generate_preview.py`, con test sull'API simulata.
  - Menu moderatore *"WarEra: test snapshot classifica"*: esegue uno snapshot senza salvare né pubblicare e mostra un toast. Serve a verificare dal subreddit di test che il dominio `api2.warera.io` funzioni.

### 8. Rendering del post e test senza API (2026-12-10)
- **Decisione:**
  - La card è la pagina `public/index.html`, con lo stesso CSS della preview approvata, più `src/client/main.ts`. Il client chiede a `GET /api/leaderboard` lo snapshot del post corrente e costruisce l'HTML con `textContent`, quindi senza HTML iniettabile.
  - I dati del post stanno in Redis (`post:<postId>`), non in `postData`, che è limitato a 2 KB: la Top 10 con gli URL degli avatar non ci sta.
  - Ogni post ha un **testo di riserva** in Markdown (tabella Top 10) per old.reddit e per i client senza webview.
  - **Avatar:** il playtest del 2026-12-10 ha confermato che la webview **blocca le immagini esterne** (`media.warera.io`). Alla pubblicazione gli avatar della Top 10 vengono ricaricati su Reddit con `media.upload` (permesso `media` in `devvit.json`); l'URL Reddit resta in cache su Redis (`avatar:<url WarEra>`), così ogni avatar si carica una sola volta. Se un upload fallisce, compare l'iniziale del nome. L'emblema è un SVG inline nella pagina, senza file esterni.
  - **Niente scroll, soprattutto su mobile** (richiesta del 2026-12-10): la card occupa esattamente l'altezza del post. L'intestazione è compatta, le 10 righe si dividono lo spazio rimasto (`grid-template-rows: repeat(10, 1fr)`) e font e avatar scalano con `clamp()` in `vh`. Accanto al nome compare solo la bandiera SVG (senza pill né codice testuale, tooltip con il nome della nazione). Verificata in locale a 420×655, 360×560, 390×420 e 700×512.
  - **Bandiere come immagini** (`public/flags/*.svg`, da flagcdn.com, pubblico dominio): Windows non ha le emoji delle bandiere e mostrava le lettere (`SI`, `IT`). Le emoji restano solo nel testo di riserva Markdown e per nazioni sconosciute.
  - **Nessun margine** tra il riquadro del post e la card: la card riempie tutta la webview.
  - **Avatar più grandi** (aggiornato 2026-12-11): `clamp(24px, 5.6vh, 40px)`, prima `clamp(22px, 4.6vh, 36px)`.
  - **Variazione rispetto alla settimana precedente** (aggiunta il 2026-12-11, `v0.0.6`): al posto della fiamma a destra del danno compare la variazione rispetto alla Top 10 precedente (abbinata per `id` del giocatore e salvata dentro `post:<postId>` alla pubblicazione, così resta anche dopo i 30 giorni di scadenza degli snapshot): `▲2` in verde (`#34d399`), `▼1` in rosso (`#dc5d5f`), `=` in bianco e `N` in oro (`#f5c451`) per i nuovi ingressi in Top 10. Se manca lo snapshot della settimana precedente (primo post o settimana saltata), la colonna variazione viene omessa. Presente anche nella tabella Markdown di riserva.
  - **Layout approvato dall'utente** il 2026-12-10 ("il layout è perfetto").
  - **Username lunghi:** il font del singolo nome si riduce finché il nome entra, fino al **70%** della dimensione normale (`fitUsernames` in `src/client/main.ts`, ricalcolato al ridimensionamento). Oltre resta l'ellissi, con il nome completo nel tooltip. I nomi corti restano alla dimensione normale. Verificato con nomi di 20–30 caratteri anche a 360 px di larghezza.
  - Menu moderatore *"WarEra: pubblica classifica di prova"*: pubblica un post `[TEST]` con i dati di esempio (`src/server/sample.ts`, dati reali del 2026-12-10). Non chiama WarEra e non segna la settimana come pubblicata.
  - Gli script `clean` e `watch` sono in Node (`tools/`), perché su Windows `sh` e `rm` non sono nel PATH di npm.
- **Motivazione:** finché Reddit non approva `api2.warera.io`, card, titolo, flair e pubblicazione si possono provare nel subreddit di test con dati di esempio.

### 9. Avvisi di errore in Modmail Notifications (2026-12-10, aggiornato 2026-12-11)
- **Decisione:** se lo snapshot della domenica o la pubblicazione del lunedì falliscono, l'app invia una notifica nella sezione **Notifications della Modmail** del subreddit (`reddit.modMail.createModNotification`), controllata dal toggle `alertsEnabled` (default `true`).
- **Perché è cambiata rispetto all'idea iniziale (`2026-12-11`):** inizialmente era stato scelto `reddit.sendPrivateMessage` verso un singolo utente (`alertUser`), ma Reddit ha dismesso i PM legacy (e rimosso la whitelist utenti attendibili da `old.reddit.com/prefs/blocked/`), quindi `sendPrivateMessage` da app falliva con `NOT_WHITELISTED_BY_USER_MESSAGE` anche con le richieste di chat impostate su *Tutti*. `createModNotification` è stato verificato dal vivo su `r/warera_classifich_dev` (`v0.0.4`).
- **Quando parte l'avviso:**
  - snapshot: solo all'ultimo tentativo (23:55 UTC) e solo se la settimana è rimasta senza snapshot valido;
  - pubblicazione: se manca lo snapshot della settimana o se `submitCustomPost` fallisce.
- Menu moderatore *"WarEra: test avviso"* per verificare la consegna nella Modmail.

### 10. Conformità alle Devvit Rules (2026-12-10, aggiornato 2026-12-11)
- **Termini e Privacy Policy** propri, obbligatori per l'HTTP fetch, in italiano e inglese (`docs/legal/`).
- **Cancellazione dei dati:** trigger `onPostDelete` → cancella `post:<postId>`. Snapshot e cache avatar scadono dopo **30 giorni** (`expiration` di Redis), come raccomandato.
- **README per la revisione:** panoramica per non sviluppatori, configurazione e comandi, **solo in inglese** (richiesta dell'utente: la pagina dell'app è per i revisori Reddit e per l'App Directory). Card e titoli dei post restano in italiano; i documenti in `docs/` restano in italiano.
- **Dove stanno Termini e Privacy (aggiornato 2026-12-11):** la pagina dell'app chiede due **URL pubblici**. Inizialmente era stato ipotizzato il wiki di r/WarEraITA per tenere privato il repo; l'utente ha poi preferito non toccare quel subreddit e rendere pubblico il repo `unozer/warera-charts`, ospitando le pagine su **GitHub Pages** (`https://unozer.github.io/warera-charts/termini/` e `https://unozer.github.io/warera-charts/privacy/`). Il sito statico sta in `site/` (separato da `public/` usato da Devvit) ed è pubblicato sul branch `gh-pages` (`git subtree push --prefix site origin gh-pages`).
- **Logo WarEra → emblema nostro (deciso dall'utente, 2026-12-10):** le regole vietano loghi e marchi di terzi senza permesso scritto, quindi il logo ufficiale è stato tolto. Al suo posto c'è un **mappamondo stilizzato** in SVG inline, dello **stesso rosso della scritta** (`currentColor` → `--we-red`), con sfondo trasparente, interno al 18% di opacità e un leggero alone. "WarEra" resta solo come nome descrittivo del gioco.

### 6. Layout Card e Formato Post Reddit
- **Decisione:**
  - **Stile grafico:** Palette ufficiale WarEra (`#0D1516` / `#121E20`, font `Cascadia Mono`, accenti `#DC5D5F` e `#F5C451`), emblema mappamondo (all'inizio il logo ufficiale, poi sostituito: vedi §10), avatar tondi, icona fiamma SVG per il danno, lista nazioni per esteso e range settimana in italiano (es. `07 - 13 Dicembre 2026`).
  - **Titolo post:** `Classifica danni settimana <X> - <ANNO>`, dove `<X>` e `<ANNO>` sono settimana e **anno ISO** calcolati dalla data dello snapshot (in UTC), **non** dalla data di pubblicazione. Esempio: lo snapshot del 03/01/2027 dà `settimana 53 - 2026` (il 2026 ha 53 settimane ISO).
  - **Formato numeri:** identico al gioco (`Intl.NumberFormat` compatto `en-US`, max 2 decimali, `k`/`M`/`B`), vedi `api-warera.md`.
  - **Sicurezza:** username e URL avatar sono scelti dai giocatori; nel template vanno sempre con escape (o `textContent`), e gli avatar solo se `https://`.
  - **Post Flair:** `classifiche` (risolto automaticamente dai template del subreddit).
  - **Sticky:** **Disabilitato per ora** (su `r/WarEraITA` ci sono già 2 post pinnati; da verificare con gli altri mod se attivare in seguito la sostituzione automatica dello slot 2).

### 11. Secondo post settimanale: Unità Militari (UM) (2026-12-11, `v0.0.7`)
- **Decisione:** pubblicare ogni lunedì un secondo post con la classifica **Top 10 danni settimanali delle Unità Militari (UM)** (`Classifica danni UM settimana <X> - <ANNO>`, titolo card `TOP 10 - DANNO SETTIMANALE UM`).
- **Perimetro e raccolta:** dai `mu` dei giocatori già scaricati in `takeSnapshots` si interroga `mu.getById` in batch (~1–2 richieste HTTP in più, stesso dominio `api2.warera.io`). Restano incluse solo le UM con `country` in **Italia, Slovenia, Liechtenstein o Mongolia** e con `damage > 0` (fino a 10 righe; se sono meno di 10, la card mostra solo quelle presenti).
- **Redis e pubblicazione:** chiavi separate (`snapshot:mu:<settimana>`, `published:mu:<settimana>`) e idempotenza indipendente per i due post, ciascuno con la propria variazione settimanale (`▲`/`▼`/`=`/`N`) e fallback Markdown. Menu moderatore aggiuntivo *"WarEra: pubblica classifica UM di prova"*.

### 12. Snapshot esterno su GitHub Actions + ponte `discord.com` (2026-12-16, `v0.0.10`)
- **Decisione:** spostare la chiamata a `api2.warera.io` fuori da Devvit su un workflow **GitHub Actions** (`.github/workflows/snapshot-discord.yaml`, script `tools/push-snapshot-discord.ts`), che pubblica i due JSON snapshot su un canale Discord privato via Webhook; l'app Devvit richiede solo **`discord.com`** (Global Fetch Allowlist) in `devvit.json`, legge gli embed dal canale tramite Bot token (`src/server/discord.ts`) il lunedì alle 06:00 `Europe/Rome` dentro `routeCronPublish`, salva in Redis e pubblica le due card su Reddit.
- **Motivazione:** il 2026-12-16 la `v0.0.9` (*unlisted*) ha superato la review AI (`Policy: Passed` in 1m 18s), ma il dominio `api2.warera.io` è rimasto bloccato su `Rejected` (dalla richiesta `v0.0.1`) senza risposta dalla Modmail `r/Devvit` dopo oltre 48 ore. `discord.com` è invece nella Global Fetch Allowlist di Devvit.
- **Dettagli implementativi:**
  - I cron su GitHub Actions girano alle `23:35` e `23:48 UTC` della domenica (con margine per eventuali ritardi dei runner GitHub prima del reset delle `24:00 UTC`), e `tools/push-snapshot-discord.ts` applica ancora `rejectReason` prima di inviare.
  - Il cron `snapshot` è stato rimosso da `devvit.json` (resta solo `publish` ogni ora); `dist/server/index.cjs` non contiene più riferimenti a `api2.warera.io`.
  - Lato Devvit, `pickBestSnapshot` sceglie tra i messaggi della settimana quello con `totalDamage` maggiore; i segreti `discordBotToken` (`isSecret: true`) e `discordChannelId` stanno in `settings.global`. Nessun dato utente Reddit viene inviato a Discord.
