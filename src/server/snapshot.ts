import {
  COUNTRIES,
  type RankedPlayer,
  type Snapshot,
  UNKNOWN_COUNTRY,
  weekKey,
} from '../shared/leaderboard.ts'
import {type ClientOptions, fetchCountryUserIds, fetchUsers} from './warera.ts'

const COUNTRY_BY_ID = new Map(COUNTRIES.map(c => [c.id, c]))

/** Legge tutti i giocatori di Italia + proxy e calcola la Top 10 dei danni settimanali. */
export async function takeSnapshot(
  clientOpts: ClientOptions = {},
  now: () => Date = () => new Date(),
): Promise<Snapshot> {
  const startedAt = now()
  const log = clientOpts.log ?? (msg => console.log(msg))

  const allIds: string[] = []
  for (const c of COUNTRIES) {
    const ids = await fetchCountryUserIds(c.id, clientOpts)
    log(`${c.name}: ${ids.length} utenti`)
    allIds.push(...ids)
  }
  const users = await fetchUsers([...new Set(allIds)], clientOpts)

  const ranked: RankedPlayer[] = users.map(u => {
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
  ranked.sort((a, b) => b.damage - a.damage)

  return {
    capturedAt: startedAt.toISOString(),
    week: weekKey(startedAt),
    usersScanned: users.length,
    totalDamage: ranked.reduce((sum, p) => sum + p.damage, 0),
    top10: ranked.slice(0, 10),
  }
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
