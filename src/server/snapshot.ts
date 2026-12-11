import {
  COUNTRIES,
  type RankedPlayer,
  type Snapshot,
  UNKNOWN_COUNTRY,
  weekKey,
} from '../shared/leaderboard.ts'
import {
  type ClientOptions,
  fetchCountryUserIds,
  fetchMus,
  fetchUsers,
} from './warera.ts'

const COUNTRY_BY_ID = new Map(COUNTRIES.map(c => [c.id, c]))

export type WeeklySnapshots = {players: Snapshot; mu: Snapshot}

/**
 * Legge tutti i giocatori di Italia + proxy e le relative Unità Militari,
 * calcolando entrambe le Top 10 settimanali (giocatori e UM in IT/SI/LI/MN).
 */
export async function takeSnapshots(
  clientOpts: ClientOptions = {},
  now: () => Date = () => new Date(),
): Promise<WeeklySnapshots> {
  const startedAt = now()
  const capturedAt = startedAt.toISOString()
  const week = weekKey(startedAt)
  const log = clientOpts.log ?? (msg => console.log(msg))

  const allIds: string[] = []
  for (const c of COUNTRIES) {
    const ids = await fetchCountryUserIds(c.id, clientOpts)
    log(`${c.name}: ${ids.length} utenti`)
    allIds.push(...ids)
  }
  const users = await fetchUsers([...new Set(allIds)], clientOpts)

  const rankedPlayers: RankedPlayer[] = users.map(u => {
    const country = COUNTRY_BY_ID.get(u.country ?? '') ?? UNKNOWN_COUNTRY
    return {
      id: u._id,
      username: u.username ?? 'Unknown',
      avatarUrl: u.avatarUrl ?? '',
      countryCode: country.code,
      countryName: country.name,
      countryFlag: country.flag,
      damage: u.rankings?.weeklyUserDamages?.value ?? 0,
    }
  })
  rankedPlayers.sort((a, b) => b.damage - a.damage)

  const muIds = [
    ...new Set(users.map(u => u.mu).filter((id): id is string => Boolean(id))),
  ]
  const allMus = await fetchMus(muIds, clientOpts)
  const inScopeMus = allMus.filter(m => COUNTRY_BY_ID.has(m.country ?? ''))
  log(
    `UM trovate: ${allMus.length}, nel perimetro IT+proxy: ${inScopeMus.length}`,
  )

  const rankedMus: RankedPlayer[] = inScopeMus.map(m => {
    const country = COUNTRY_BY_ID.get(m.country ?? '') ?? UNKNOWN_COUNTRY
    return {
      id: m._id,
      username: m.name ?? 'Unknown',
      avatarUrl: m.avatarUrl ?? '',
      countryCode: country.code,
      countryName: country.name,
      countryFlag: country.flag,
      damage: m.rankings?.muWeeklyDamages?.value ?? 0,
    }
  })
  const muTotalDamage = rankedMus.reduce((sum, m) => sum + m.damage, 0)
  const topMus = rankedMus
    .filter(m => m.damage > 0)
    .sort((a, b) => b.damage - a.damage)
    .slice(0, 10)

  return {
    players: {
      kind: 'players',
      capturedAt,
      week,
      usersScanned: users.length,
      totalDamage: rankedPlayers.reduce((sum, p) => sum + p.damage, 0),
      top10: rankedPlayers.slice(0, 10),
    },
    mu: {
      kind: 'mu',
      capturedAt,
      week,
      usersScanned: inScopeMus.length,
      totalDamage: muTotalDamage,
      top10: topMus,
    },
  }
}

/** Legge tutti i giocatori di Italia + proxy e calcola la Top 10 dei danni settimanali. */
export async function takeSnapshot(
  clientOpts: ClientOptions = {},
  now: () => Date = () => new Date(),
): Promise<Snapshot> {
  return (await takeSnapshots(clientOpts, now)).players
}

/**
 * Regole di validità (docs/decisioni.md §2). Ritorna il motivo del rifiuto,
 * oppure `undefined` se lo snapshot si può salvare.
 */
export function rejectReason(
  snapshot: Snapshot,
  finishedAt: Date,
  previous?: Snapshot,
): string | undefined {
  // Iniziato e finito nella stessa settimana di gioco, cioè prima del reset di domenica 24:00 UTC.
  if (weekKey(finishedAt) !== snapshot.week)
    return `snapshot iniziato in ${snapshot.week} ma terminato in ${weekKey(finishedAt)} (dopo il reset)`
  // Nella stessa settimana il danno può solo crescere.
  if (
    previous &&
    previous.week === snapshot.week &&
    snapshot.totalDamage < previous.totalDamage
  )
    return `danno totale in calo (${snapshot.totalDamage} < ${previous.totalDamage})`
  return
}
