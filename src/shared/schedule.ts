/**
 * Decide se un'esecuzione del cron deve agire. I cron partono più spesso del
 * necessario (lo scheduler Devvit non documenta il fuso orario) e queste
 * funzioni scelgono l'istante giusto: vedi docs/decisioni.md §2.
 */

import {weekKey} from './leaderboard.ts'

/** Domenica tra le 23:50 e le 23:59 UTC: ultimi minuti prima del reset settimanale. */
export function isSnapshotTime(now: Date): boolean {
  return (
    now.getUTCDay() === 0 &&
    now.getUTCHours() === 23 &&
    now.getUTCMinutes() >= 50
  )
}

/** Ultimo snapshot utile della settimana (23:55 UTC): se fallisce si avvisa. */
export function isLastSnapshotRun(now: Date): boolean {
  return isSnapshotTime(now) && now.getUTCMinutes() >= 55
}

/** Giorno della settimana e ora a Roma (gestisce ora legale e solare). */
export function romeTime(now: Date): {weekday: string; hour: number} {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome',
    weekday: 'short',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const get = (type: string): string =>
    parts.find(p => p.type === type)?.value ?? ''
  return {weekday: get('weekday'), hour: Number(get('hour'))}
}

/** Lunedì, ore 06 a Roma: momento della pubblicazione. */
export function isPublishTime(now: Date): boolean {
  const {weekday, hour} = romeTime(now)
  return weekday === 'Mon' && hour === 6
}

/** Settimana di gioco appena conclusa, rispetto a un istante del lunedì. */
export function previousWeekKey(now: Date): string {
  return weekKey(new Date(now.getTime() - 7 * 86_400_000))
}
