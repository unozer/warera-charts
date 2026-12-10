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

export type RankedPlayer = {
  id: string
  username: string
  avatarUrl: string
  countryCode: string
  countryName: string
  countryFlag: string
  /** Danno settimanale grezzo (`rankings.weeklyUserDamages.value`). */
  damage: number
}

export type Snapshot = {
  /** Inizio dello snapshot, ISO 8601 UTC. */
  capturedAt: string
  /** Settimana ISO di gioco, es. `2026-W50`. */
  week: string
  usersScanned: number
  /** Somma dei danni settimanali di tutti i giocatori letti. */
  totalDamage: number
  top10: RankedPlayer[]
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
export function postTitle(snapshotDate: Date): string {
  const {year, week} = isoWeek(snapshotDate)
  return `Classifica danni settimana ${week} - ${year}`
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
