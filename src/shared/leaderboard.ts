/** Tipi e funzioni condivise tra server e client per la classifica settimanale. */

export type Country = {
  id: string
  code: string
  name: string
  flag: string
}

/** Italia + le 3 nazioni proxy (vedi docs/decisioni.md §5). */
export const COUNTRIES: readonly Country[] = [
  {id: '6813b6d446e731854c7ac7a2', code: 'it', name: 'Italia', flag: '🇮🇹'},
  {id: '6813b6d446e731854c7ac7b4', code: 'si', name: 'Slovenia', flag: '🇸🇮'},
  {
    id: '696a81da63e2489f47e5a28c',
    code: 'li',
    name: 'Liechtenstein',
    flag: '🇱🇮',
  },
  {id: '683ddd2c24b5a2e114af15d7', code: 'mn', name: 'Mongolia', flag: '🇲🇳'},
]

export const UNKNOWN_COUNTRY: Country = {
  id: '',
  code: '??',
  name: 'Altro',
  flag: '🏳️',
}

export type RankDelta = number | 'new'

export type RankedPlayer = {
  id: string
  username: string
  avatarUrl: string
  countryCode: string
  countryName: string
  countryFlag: string
  /** Danno settimanale grezzo (`rankings.weeklyUserDamages.value`). */
  damage: number
  /** Variazione di posizione rispetto alla Top 10 precedente (`>0` salito, `0` uguale, `<0` sceso, `'new'` nuovo ingresso). */
  rankDelta?: RankDelta
}

export type LeaderboardKind = 'players' | 'mu'

export type Snapshot = {
  /** Tipo di classifica (assente nei post precedenti → `'players'`). */
  kind?: LeaderboardKind
  /** Inizio dello snapshot, ISO 8601 UTC. */
  capturedAt: string
  /** Settimana ISO di gioco, es. `2026-W50`. */
  week: string
  usersScanned: number
  /** Somma dei danni settimanali di tutti i giocatori/UM letti. */
  totalDamage: number
  top10: RankedPlayer[]
}

/**
 * Calcola la variazione di posizione di ogni giocatore rispetto alla Top 10
 * della settimana precedente (abbinando per `id`). Se `previous` manca o è
 * vuoto, lascia `rankDelta` assente (così la colonna non viene mostrata).
 */
export function withRankDeltas(
  snapshot: Snapshot,
  previous?: Snapshot,
): Snapshot {
  if (!previous || previous.top10.length === 0) return snapshot
  const prevRank = new Map(previous.top10.map((p, i) => [p.id, i + 1]))
  return {
    ...snapshot,
    top10: snapshot.top10.map((p, i) => {
      const prev = prevRank.get(p.id)
      return {
        ...p,
        rankDelta: prev === undefined ? 'new' : prev - (i + 1),
      }
    }),
  }
}

/** Formato compatto della variazione: `▲2`, `▼1`, `=`, `N`. */
export function formatRankDelta(delta: RankDelta): string {
  if (delta === 'new') return 'N'
  if (delta === 0) return '='
  return delta > 0 ? `▲${delta}` : `▼${Math.abs(delta)}`
}

/**
 * Formattatore identico al frontend WarEra (app.warera.io):
 * 1234 -> "1.23k", 999995 -> "1M", 31319080 -> "31.32M".
 */
export function formatDamage(
  value: number,
  maxFractionDigits: number = 2,
): string {
  if (Number.isNaN(value)) return ''
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    compactDisplay: 'short',
    maximumFractionDigits: maxFractionDigits,
  })
    .format(value)
    .replace('K', 'k')
}

const DAY_MS = 86_400_000

/**
 * Lunedì 00:00 UTC della settimana di gioco che contiene `date`.
 * La settimana WarEra si azzera domenica 24:00 UTC: si ragiona sempre in UTC.
 */
export function weekMonday(date: Date): Date {
  const daysSinceMonday = (date.getUTCDay() + 6) % 7
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() - daysSinceMonday,
    ),
  )
}

/** Anno e settimana ISO 8601 (il 2026 ha 53 settimane). */
export function isoWeek(date: Date): {year: number; week: number} {
  const thursday = new Date(weekMonday(date).getTime() + 3 * DAY_MS)
  const year = thursday.getUTCFullYear()
  const dayOfYear = Math.floor(
    (thursday.getTime() - Date.UTC(year, 0, 1)) / DAY_MS,
  )
  return {year, week: Math.floor(dayOfYear / 7) + 1}
}

/** Chiave della settimana, es. `2026-W50`. */
export function weekKey(date: Date): string {
  const {year, week} = isoWeek(date)
  return `${year}-W${String(week).padStart(2, '0')}`
}

/** Titolo del post, calcolato dalla data dello snapshot (non da quella di pubblicazione). */
export function postTitle(
  snapshotDate: Date,
  kind: LeaderboardKind = 'players',
): string {
  const {year, week} = isoWeek(snapshotDate)
  return kind === 'mu'
    ? `Classifica danni UM settimana ${week} - ${year}`
    : `Classifica danni settimana ${week} - ${year}`
}

/** Titolo nella card del post. */
export function cardTitle(kind: LeaderboardKind = 'players'): string {
  return kind === 'mu'
    ? 'TOP 10 - DANNO SETTIMANALE UM'
    : 'TOP 10 - DANNO SETTIMANALE'
}

const MONTHS_IT = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
] as const

/** Range della settimana in italiano, es. `07 - 13 Dicembre 2026`. */
export function formatWeekRange(snapshotDate: Date): string {
  const monday = weekMonday(snapshotDate)
  const sunday = new Date(monday.getTime() + 6 * DAY_MS)
  const day = (d: Date): string => String(d.getUTCDate()).padStart(2, '0')
  const month = (d: Date): string => MONTHS_IT[d.getUTCMonth()] ?? ''
  const mY = monday.getUTCFullYear()
  const sY = sunday.getUTCFullYear()
  if (mY !== sY)
    return `${day(monday)} ${month(monday)} ${mY} - ${day(sunday)} ${month(sunday)} ${sY}`
  if (monday.getUTCMonth() !== sunday.getUTCMonth())
    return `${day(monday)} ${month(monday)} - ${day(sunday)} ${month(sunday)} ${sY}`
  return `${day(monday)} - ${day(sunday)} ${month(sunday)} ${sY}`
}
