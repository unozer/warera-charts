import {reddit, redis} from '@devvit/web/server'
import {
  formatDamage,
  formatWeekRange,
  postTitle,
  type Snapshot,
} from '../shared/leaderboard.ts'

/** Chiavi Redis (lo spazio è per installazione, cioè per subreddit). */
export const Keys = {
  /** Ultimo snapshot valido di una settimana, es. `snapshot:2026-W50`. */
  snapshot: (week: string): string => `snapshot:${week}`,
  /** ID del post già pubblicato per una settimana (idempotenza). */
  published: (week: string): string => `published:${week}`,
  /** Snapshot mostrato da un post (copia immutabile letta dal client). */
  post: (postId: string): string => `post:${postId}`,
} as const

const FLAIR_TEXT = 'classifiche'

export async function loadSnapshot(
  week: string,
): Promise<Snapshot | undefined> {
  const raw = await redis.get(Keys.snapshot(week))
  return raw ? (JSON.parse(raw) as Snapshot) : undefined
}

export async function saveSnapshot(snapshot: Snapshot): Promise<void> {
  await redis.set(Keys.snapshot(snapshot.week), JSON.stringify(snapshot))
}

export async function loadPostSnapshot(
  postId: string,
): Promise<Snapshot | undefined> {
  const raw = await redis.get(Keys.post(postId))
  return raw ? (JSON.parse(raw) as Snapshot) : undefined
}

/** Escape dei caratteri Markdown nei nomi scelti dai giocatori. */
function escapeMarkdown(text: string): string {
  return text.replace(/[\\`*_{}[\]()#+\-.!|<>~^]/g, '\\$&')
}

/** Versione testuale (Markdown) per old.reddit e per i client senza webview. */
export function textFallback(snapshot: Snapshot): string {
  const date = new Date(snapshot.capturedAt)
  const rows = snapshot.top10.map(
    (p, i) =>
      `| ${i + 1} | ${escapeMarkdown(p.username)} | ${p.countryFlag} ${p.countryCode.toUpperCase()} | ${formatDamage(p.damage)} |`,
  )
  return [
    `**Top 10 danno settimanale** · ${formatWeekRange(date)}`,
    '',
    '| # | Giocatore | Nazione | Danno |',
    '|:-:|:--|:-:|--:|',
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

export type PublishOptions = {
  subredditName: string
  /** Aggiunge "[TEST]" al titolo e non segna la settimana come pubblicata. */
  test?: boolean
}

/**
 * Pubblica il post della classifica. Il titolo usa la data dello snapshot.
 * Se la settimana risulta già pubblicata (e non è un test) non fa nulla.
 */
export async function publishSnapshot(
  snapshot: Snapshot,
  opts: PublishOptions,
): Promise<{postId: string; url: string} | undefined> {
  if (!opts.test) {
    const already = await redis.get(Keys.published(snapshot.week))
    if (already) {
      console.log(`settimana ${snapshot.week} già pubblicata (${already})`)
      return
    }
  }

  const title = `${opts.test ? '[TEST] ' : ''}${postTitle(new Date(snapshot.capturedAt))}`
  const flairId = await findFlairId(opts.subredditName)
  if (!flairId)
    console.warn(`flair "${FLAIR_TEXT}" non trovato in r/${opts.subredditName}`)

  const post = await reddit.submitCustomPost({
    subredditName: opts.subredditName,
    title,
    entry: 'default',
    postData: {week: snapshot.week},
    textFallback: {text: textFallback(snapshot)},
    ...(flairId ? {flairId} : {}),
  })
  await redis.set(Keys.post(post.id), JSON.stringify(snapshot))
  if (!opts.test) await redis.set(Keys.published(snapshot.week), post.id)
  console.log(`pubblicato ${post.id} "${title}"`)
  return {postId: post.id, url: post.url}
}
