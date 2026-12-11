import {media, reddit, redis} from '@devvit/web/server'
import {
  formatDamage,
  formatRankDelta,
  formatWeekRange,
  type LeaderboardKind,
  postTitle,
  type Snapshot,
  withRankDeltas,
} from '../shared/leaderboard.ts'

/** Chiavi Redis (lo spazio è per installazione, cioè per subreddit). */
export const Keys = {
  /** Ultimo snapshot valido di una settimana, es. `snapshot:2026-W50` o `snapshot:mu:2026-W50`. */
  snapshot: (week: string, kind: LeaderboardKind = 'players'): string =>
    kind === 'mu' ? `snapshot:mu:${week}` : `snapshot:${week}`,
  /** ID del post già pubblicato per una settimana (idempotenza). */
  published: (week: string, kind: LeaderboardKind = 'players'): string =>
    kind === 'mu' ? `published:mu:${week}` : `published:${week}`,
  /** Snapshot mostrato da un post (copia immutabile letta dal client). */
  post: (postId: string): string => `post:${postId}`,
  /** URL Reddit di un avatar già ricaricato con media.upload (cache). */
  avatar: (avatarUrl: string): string => `avatar:${avatarUrl}`,
} as const

const FLAIR_TEXT = 'classifiche'

/** Scadenza dei dati non legati a un post (Devvit Rules: conservare al massimo ~30 giorni). */
const RETENTION_MS = 30 * 86_400_000
const expiresIn30Days = (): Date => new Date(Date.now() + RETENTION_MS)

export async function loadSnapshot(
  week: string,
  kind: LeaderboardKind = 'players',
): Promise<Snapshot | undefined> {
  const raw = await redis.get(Keys.snapshot(week, kind))
  return raw ? (JSON.parse(raw) as Snapshot) : undefined
}

export async function saveSnapshot(snapshot: Snapshot): Promise<void> {
  const kind = snapshot.kind ?? 'players'
  await redis.set(
    Keys.snapshot(snapshot.week, kind),
    JSON.stringify(snapshot),
    {
      expiration: expiresIn30Days(),
    },
  )
}

export async function loadPostSnapshot(
  postId: string,
): Promise<Snapshot | undefined> {
  const raw = await redis.get(Keys.post(postId))
  return raw ? (JSON.parse(raw) as Snapshot) : undefined
}

/**
 * Post eliminato o rimosso: cancella la copia della classifica mostrata dal post
 * (Devvit Rules, "Post/Comment Deletions"). L'ID in `published:<settimana>` è un
 * metadato e resta, così la settimana non viene ripubblicata.
 */
export async function deletePostData(postId: string): Promise<void> {
  await redis.del(Keys.post(postId))
}

/** Escape dei caratteri Markdown nei nomi scelti dai giocatori. */
function escapeMarkdown(text: string): string {
  return text.replace(/[\\`*_{}[\]()#+\-.!|<>~^]/g, '\\$&')
}

/** Versione testuale (Markdown) per old.reddit e per i client senza webview. */
export function textFallback(snapshot: Snapshot): string {
  const date = new Date(snapshot.capturedAt)
  const kind = snapshot.kind ?? 'players'
  const hasDelta = snapshot.top10.some(p => p.rankDelta !== undefined)
  const rows = snapshot.top10.map((p, i) => {
    const base = `| ${i + 1} | ${escapeMarkdown(p.username)} | ${p.countryFlag} ${p.countryCode.toUpperCase()} | ${formatDamage(p.damage)} |`
    if (!hasDelta) return base
    const delta = p.rankDelta !== undefined ? formatRankDelta(p.rankDelta) : ''
    return `${base} ${delta} |`
  })
  const subjectCol = kind === 'mu' ? 'Unità Militare' : 'Giocatore'
  const heading =
    kind === 'mu'
      ? '**Top 10 danno settimanale UM**'
      : '**Top 10 danno settimanale**'
  return [
    `${heading} · ${formatWeekRange(date)}`,
    '',
    hasDelta
      ? `| # | ${subjectCol} | Nazione | Danno | Δ |`
      : `| # | ${subjectCol} | Nazione | Danno |`,
    hasDelta ? '|:-:|:--|:-:|--:|:-:|' : '|:-:|:--|:-:|--:|',
    ...rows,
    '',
    '^(Italia · Slovenia · Liechtenstein · Mongolia — dati da WarEra)',
  ].join('\n')
}

async function findFlairId(subredditName: string): Promise<string | undefined> {
  try {
    const templates = await reddit.getPostFlairTemplates(subredditName)
    return templates.find(t => t.text.trim().toLowerCase() === FLAIR_TEXT)?.id
  } catch (err) {
    console.warn(`flair non disponibili: ${err}`)
    return
  }
}

/**
 * La webview del post blocca le immagini esterne (verificato in playtest il
 * 2026-12-10): gli avatar della Top 10 vengono ricaricati su Reddit con
 * media.upload e sostituiti con l'URL Reddit. Gli URL degli avatar WarEra
 * cambiano quando il giocatore cambia immagine, quindi la cache per URL resta valida.
 * Se un upload fallisce l'avatar resta vuoto e la card mostra l'iniziale.
 */
export async function hostAvatars(snapshot: Snapshot): Promise<Snapshot> {
  const top10 = await Promise.all(
    snapshot.top10.map(async p => {
      if (!p.avatarUrl.startsWith('https://')) return {...p, avatarUrl: ''}
      const cached = await redis.get(Keys.avatar(p.avatarUrl))
      if (cached) return {...p, avatarUrl: cached}
      try {
        const asset = await media.upload({url: p.avatarUrl, type: 'image'})
        await redis.set(Keys.avatar(p.avatarUrl), asset.mediaUrl, {
          expiration: expiresIn30Days(),
        })
        return {...p, avatarUrl: asset.mediaUrl}
      } catch (err) {
        console.warn(`avatar di ${p.username} non caricato: ${err}`)
        return {...p, avatarUrl: ''}
      }
    }),
  )
  return {...snapshot, top10}
}

export type PublishOptions = {
  subredditName: string
  /** Aggiunge "[TEST]" al titolo e non segna la settimana come pubblicata. */
  test?: boolean
  /** Snapshot della settimana precedente, per calcolare `rankDelta`. */
  previousSnapshot?: Snapshot
}

/**
 * Pubblica il post della classifica. Il titolo usa la data dello snapshot.
 * Se la settimana risulta già pubblicata (e non è un test) non fa nulla.
 */
export async function publishSnapshot(
  snapshot: Snapshot,
  opts: PublishOptions,
): Promise<{postId: string; url: string} | undefined> {
  const kind = snapshot.kind ?? 'players'
  if (!opts.test) {
    const already = await redis.get(Keys.published(snapshot.week, kind))
    if (already) {
      console.log(
        `settimana ${snapshot.week} (${kind}) già pubblicata (${already})`,
      )
      return
    }
  }

  const enriched = opts.previousSnapshot
    ? withRankDeltas(snapshot, opts.previousSnapshot)
    : snapshot
  const title = `${opts.test ? '[TEST] ' : ''}${postTitle(new Date(enriched.capturedAt), kind)}`
  const flairId = await findFlairId(opts.subredditName)
  if (!flairId)
    console.warn(`flair "${FLAIR_TEXT}" non trovato in r/${opts.subredditName}`)

  const hosted = await hostAvatars(enriched)
  const post = await reddit.submitCustomPost({
    subredditName: opts.subredditName,
    title,
    entry: 'default',
    postData: {week: enriched.week, kind},
    textFallback: {text: textFallback(enriched)},
    ...(flairId ? {flairId} : {}),
  })
  await redis.set(Keys.post(post.id), JSON.stringify(hosted))
  if (!opts.test) await redis.set(Keys.published(enriched.week, kind), post.id)
  console.log(`pubblicato ${post.id} "${title}"`)
  return {postId: post.id, url: post.url}
}
