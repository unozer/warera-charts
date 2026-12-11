import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
  isLastSnapshotRun,
  isPublishTime,
  isSnapshotTime,
  previousWeekKey,
} from './schedule.ts'

test('snapshot solo domenica tra 23:50 e 23:59 UTC', () => {
  const yes = ['2026-12-13T23:50:00Z', '2026-12-13T23:55:00Z']
  const no = [
    '2026-12-13T23:45:00Z',
    '2026-12-14T00:00:00Z', // dopo il reset
    '2026-12-12T23:55:00Z', // sabato
    '2026-12-13T22:55:00Z',
  ]
  for (const iso of yes) assert.equal(isSnapshotTime(new Date(iso)), true, iso)
  for (const iso of no) assert.equal(isSnapshotTime(new Date(iso)), false, iso)
})

test('pubblicazione lunedì alle 06 di Roma, con ora solare e legale', () => {
  // Ora solare (UTC+1): 05:00 UTC = 06:00 Roma
  assert.equal(isPublishTime(new Date('2026-12-14T05:00:00Z')), true)
  assert.equal(isPublishTime(new Date('2026-12-14T04:00:00Z')), false)
  // Ora legale (UTC+2): 04:00 UTC = 06:00 Roma
  assert.equal(isPublishTime(new Date('2026-07-13T04:00:00Z')), true)
  assert.equal(isPublishTime(new Date('2026-07-13T05:00:00Z')), false)
  // Lunedì dopo il cambio all'ora legale (29/03/2026)
  assert.equal(isPublishTime(new Date('2026-03-30T04:00:00Z')), true)
  // Non di martedì
  assert.equal(isPublishTime(new Date('2026-12-15T05:00:00Z')), false)
})

test('il lunedì si pubblica la settimana appena chiusa', () => {
  assert.equal(previousWeekKey(new Date('2026-12-14T05:00:00Z')), '2026-W50')
  assert.equal(previousWeekKey(new Date('2027-01-04T05:00:00Z')), '2026-W53')
  // Anche a partire dalla data di snapshot (domenica), torna la settimana prima.
  assert.equal(previousWeekKey(new Date('2027-01-10T23:55:00Z')), '2026-W53')
})

test("l'avviso di snapshot mancante parte solo all'ultimo tentativo (23:55)", () => {
  assert.equal(isLastSnapshotRun(new Date('2026-12-13T23:50:00Z')), false)
  assert.equal(isLastSnapshotRun(new Date('2026-12-13T23:55:00Z')), true)
  assert.equal(isLastSnapshotRun(new Date('2026-12-12T23:55:00Z')), false)
})
