import type {LeaderboardKind, Snapshot} from '../shared/leaderboard.ts'

/** Chiavi delle impostazioni globali (devvit.json → settings.global). */
export const DISCORD_BOT_TOKEN_SETTING = 'discordBotToken'
export const DISCORD_CHANNEL_ID_SETTING = 'discordChannelId'

const DISCORD_API_BASE = 'https://discord.com/api/v10'
const DISCORD_USER_AGENT =
  'DiscordBot (https://github.com/unozer/warera-charts, 1.0)'

export type DiscordEmbed = {
  title?: string
  description?: string
}

export type DiscordMessage = {
  id: string
  timestamp: string
  embeds?: DiscordEmbed[]
}

export type DiscordClientOptions = {
  botToken: string
  channelId: string
  limit?: number
  fetchImpl?: typeof fetch
}

function isValidSnapshot(value: unknown): value is Snapshot {
  if (!value || typeof value !== 'object') return false
  const s = value as Record<string, unknown>
  if (typeof s.week !== 'string' || s.week.length === 0) return false
  if (typeof s.capturedAt !== 'string' || s.capturedAt.length === 0)
    return false
  if (typeof s.totalDamage !== 'number' || !Number.isFinite(s.totalDamage))
    return false
  if (typeof s.usersScanned !== 'number' || !Number.isFinite(s.usersScanned))
    return false
  if (!Array.isArray(s.top10)) return false
  if (s.kind !== undefined && s.kind !== 'players' && s.kind !== 'mu')
    return false
  return true
}

/** Estrae uno Snapshot valido dal primo embed JSON presente in un messaggio Discord. */
export function parseSnapshotFromMessage(
  msg: DiscordMessage,
): Snapshot | undefined {
  for (const embed of msg.embeds ?? []) {
    if (!embed.description) continue
    try {
      const parsed: unknown = JSON.parse(embed.description)
      if (isValidSnapshot(parsed)) return parsed
    } catch {
      // Embed testuali o non-JSON vanno ignorati.
    }
  }
  return
}

/**
 * Tra più snapshot della stessa settimana e tipo (es. 23:35 e 23:48 UTC),
 * sceglie quello con danno totale maggiore; a parità, il più recente.
 */
export function pickBestSnapshot(
  snapshots: readonly Snapshot[],
  week: string,
  kind: LeaderboardKind,
): Snapshot | undefined {
  const matches = snapshots.filter(
    s => s.week === week && (s.kind ?? 'players') === kind,
  )
  if (matches.length === 0) return
  matches.sort((a, b) => {
    if (b.totalDamage !== a.totalDamage) return b.totalDamage - a.totalDamage
    return b.capturedAt.localeCompare(a.capturedAt)
  })
  return matches[0]
}

/** Legge gli snapshot recenti dal canale Discord privato tramite REST API v10. */
export async function fetchChannelSnapshots(
  opts: DiscordClientOptions,
): Promise<Snapshot[]> {
  const limit = opts.limit ?? 30
  const fetchImpl = opts.fetchImpl ?? fetch
  const url = `${DISCORD_API_BASE}/channels/${encodeURIComponent(opts.channelId)}/messages?limit=${limit}`
  const res = await fetchImpl(url, {
    method: 'GET',
    headers: {
      Authorization: `Bot ${opts.botToken}`,
      'User-Agent': DISCORD_USER_AGENT,
      Accept: 'application/json',
    },
  })
  if (!res.ok) {
    // Non includere mai botToken nei messaggi di errore.
    throw new Error(
      `Discord API HTTP ${res.status} su canale ${opts.channelId}`,
    )
  }
  const messages = (await res.json()) as DiscordMessage[]
  if (!Array.isArray(messages)) return []
  const snapshots: Snapshot[] = []
  for (const msg of messages) {
    const snap = parseSnapshotFromMessage(msg)
    if (snap) snapshots.push(snap)
  }
  return snapshots
}

/** Restituisce i migliori snapshot (players e UM) per una specifica settimana ISO. */
export async function fetchWeekSnapshotsFromDiscord(
  week: string,
  opts: DiscordClientOptions,
): Promise<{players?: Snapshot; mu?: Snapshot}> {
  const snapshots = await fetchChannelSnapshots(opts)
  return {
    players: pickBestSnapshot(snapshots, week, 'players'),
    mu: pickBestSnapshot(snapshots, week, 'mu'),
  }
}

/** Trova la settimana più recente presente nel canale Discord e restituisce i relativi snapshot. */
export async function fetchLatestSnapshotsFromDiscord(
  opts: DiscordClientOptions,
): Promise<{week?: string; players?: Snapshot; mu?: Snapshot}> {
  const snapshots = await fetchChannelSnapshots(opts)
  if (snapshots.length === 0) return {}
  const weeks = [...new Set(snapshots.map(s => s.week))].sort((a, b) =>
    b.localeCompare(a),
  )
  const latestWeek = weeks[0]
  if (!latestWeek) return {}
  return {
    week: latestWeek,
    players: pickBestSnapshot(snapshots, latestWeek, 'players'),
    mu: pickBestSnapshot(snapshots, latestWeek, 'mu'),
  }
}
