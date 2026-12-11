import assert from 'node:assert/strict'
import {test} from 'node:test'
import {
  cardTitle,
  formatDamage,
  formatRankDelta,
  formatWeekRange,
  isoWeek,
  postTitle,
  type RankedPlayer,
  type Snapshot,
  weekKey,
  withRankDeltas,
} from './leaderboard.ts'

test('formatDamage come il frontend WarEra', () => {
  const cases: [number, string][] = [
    [0, '0'],
    [999, '999'],
    [1000, '1k'],
    [1005, '1.01k'],
    [1234, '1.23k'],
    [99995, '100k'],
    [999950, '999.95k'],
    [999995, '1M'],
    [19955427, '19.96M'],
    [31319080, '31.32M'],
    [32204702, '32.2M'],
    [1234567890, '1.23B'],
  ]
  for (const [value, expected] of cases)
    assert.equal(formatDamage(value), expected, `formatDamage(${value})`)
})

test('settimana e titolo dalla data dello snapshot (UTC, anno ISO)', () => {
  const cases: [string, string, string][] = [
    [
      '2026-12-13T23:55:00Z',
      'Classifica danni settimana 50 - 2026',
      '07 - 13 Dicembre 2026',
    ],
    [
      '2027-01-03T23:55:00Z',
      'Classifica danni settimana 53 - 2026',
      '28 Dicembre 2026 - 03 Gennaio 2027',
    ],
    [
      '2026-01-04T23:50:00Z',
      'Classifica danni settimana 1 - 2026',
      '29 Dicembre 2025 - 04 Gennaio 2026',
    ],
    [
      '2027-01-10T23:55:00Z',
      'Classifica danni settimana 1 - 2027',
      '04 - 10 Gennaio 2027',
    ],
    [
      '2026-11-29T23:55:00Z',
      'Classifica danni settimana 48 - 2026',
      '23 - 29 Novembre 2026',
    ],
    [
      '2026-12-06T12:00:00Z',
      'Classifica danni settimana 49 - 2026',
      '30 Novembre - 06 Dicembre 2026',
    ],
  ]
  for (const [iso, title, range] of cases) {
    const d = new Date(iso)
    assert.equal(postTitle(d), title, iso)
    assert.equal(
      postTitle(d, 'mu'),
      title.replace('Classifica danni', 'Classifica danni UM'),
      `${iso} mu`,
    )
    assert.equal(formatWeekRange(d), range, iso)
  }
  assert.equal(cardTitle('players'), 'TOP 10 - DANNO SETTIMANALE')
  assert.equal(cardTitle('mu'), 'TOP 10 - DANNO SETTIMANALE UM')
})

test('il reset di domenica 24:00 UTC cambia settimana, anche se a Roma è già lunedì', () => {
  assert.equal(weekKey(new Date('2026-12-13T23:59:59Z')), '2026-W50')
  assert.equal(weekKey(new Date('2026-12-14T00:00:00Z')), '2026-W51')
  assert.deepEqual(isoWeek(new Date('2026-12-31T10:00:00Z')), {
    year: 2026,
    week: 53,
  })
})

function makePlayer(
  id: string,
  username: string,
  damage: number,
): RankedPlayer {
  return {
    id,
    username,
    avatarUrl: '',
    countryCode: 'it',
    countryName: 'Italia',
    countryFlag: '🇮🇹',
    damage,
  }
}

test('formatRankDelta: salita, discesa, stabile e nuovo', () => {
  assert.equal(formatRankDelta('new'), 'N')
  assert.equal(formatRankDelta(0), '=')
  assert.equal(formatRankDelta(2), '▲2')
  assert.equal(formatRankDelta(-3), '▼3')
})

test('withRankDeltas: calcola variazioni per id e omette la colonna senza settimana precedente', () => {
  const current: Snapshot = {
    capturedAt: '2026-12-20T23:55:00Z',
    week: '2026-W51',
    usersScanned: 100,
    totalDamage: 1000,
    top10: [
      makePlayer('a', 'Alpha', 400),
      makePlayer('c', 'CharlieRenamed', 300),
      makePlayer('b', 'Bravo', 200),
      makePlayer('d', 'DeltaNew', 100),
    ],
  }
  const previous: Snapshot = {
    capturedAt: '2026-12-13T23:55:00Z',
    week: '2026-W50',
    usersScanned: 90,
    totalDamage: 900,
    top10: [
      makePlayer('a', 'Alpha', 350),
      makePlayer('b', 'Bravo', 250),
      makePlayer('x', 'Other', 200),
      makePlayer('c', 'Charlie', 100),
    ],
  }

  const noPrev = withRankDeltas(current)
  assert.deepEqual(
    noPrev.top10.map(p => p.rankDelta),
    [undefined, undefined, undefined, undefined],
  )

  const withPrev = withRankDeltas(current, previous)
  assert.deepEqual(
    withPrev.top10.map(p => p.rankDelta),
    [0, 2, -1, 'new'],
  )
})
