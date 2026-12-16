import assert from 'node:assert/strict'
import {test} from 'node:test'
import type {Snapshot} from '../shared/leaderboard.ts'
import {
  type DiscordMessage,
  fetchChannelSnapshots,
  fetchLatestSnapshotsFromDiscord,
  parseSnapshotFromMessage,
  pickBestSnapshot,
} from './discord.ts'

function sampleSnap(overrides: Partial<Snapshot> = {}): Snapshot {
  return {
    kind: 'players',
    capturedAt: '2026-12-13T23:48:00.000Z',
    week: '2026-W50',
    usersScanned: 300,
    totalDamage: 100_000,
    top10: [],
    ...overrides,
  }
}

test('parseSnapshotFromMessage: estrae snapshot valido e ignora embed non validi', () => {
  const valid = sampleSnap()
  const msgOk: DiscordMessage = {
    id: '1',
    timestamp: '2026-12-13T23:48:01.000Z',
    embeds: [{title: 'players:2026-W50', description: JSON.stringify(valid)}],
  }
  assert.deepEqual(parseSnapshotFromMessage(msgOk), valid)

  const msgBadJson: DiscordMessage = {
    id: '2',
    timestamp: '2026-12-13T23:48:01.000Z',
    embeds: [{title: 'log', description: 'non è json {'}],
  }
  assert.equal(parseSnapshotFromMessage(msgBadJson), undefined)

  const msgInvalidShape: DiscordMessage = {
    id: '3',
    timestamp: '2026-12-13T23:48:01.000Z',
    embeds: [{description: JSON.stringify({hello: 'world'})}],
  }
  assert.equal(parseSnapshotFromMessage(msgInvalidShape), undefined)
})

test('pickBestSnapshot: sceglie danno totale maggiore tra doppio snapshot e filtra per settimana/tipo', () => {
  const olderLower = sampleSnap({
    capturedAt: '2026-12-13T23:35:00.000Z',
    totalDamage: 150_000,
  })
  const newerHigher = sampleSnap({
    capturedAt: '2026-12-13T23:48:00.000Z',
    totalDamage: 180_000,
  })
  const muSnap = sampleSnap({
    kind: 'mu',
    totalDamage: 200_000,
  })
  const otherWeek = sampleSnap({
    week: '2026-W49',
    totalDamage: 999_999,
  })

  const bestPlayers = pickBestSnapshot(
    [olderLower, newerHigher, muSnap, otherWeek],
    '2026-W50',
    'players',
  )
  assert.equal(bestPlayers?.totalDamage, 180_000)

  const bestMu = pickBestSnapshot(
    [olderLower, newerHigher, muSnap, otherWeek],
    '2026-W50',
    'mu',
  )
  assert.equal(bestMu?.kind, 'mu')
  assert.equal(bestMu?.totalDamage, 200_000)
})

test('fetchChannelSnapshots: invia header Bot e non espone mai il token in caso di errore HTTP', async () => {
  const secretToken = 'SUPER_SECRET_BOT_TOKEN_123'
  let seenAuth = ''
  let seenUrl = ''

  const okSnap = sampleSnap()
  const okFetch: typeof fetch = async (input, init) => {
    seenUrl = String(input)
    seenAuth = (init?.headers as Record<string, string>)?.Authorization ?? ''
    return new Response(
      JSON.stringify([
        {
          id: '10',
          timestamp: '2026-12-13T23:48:01Z',
          embeds: [{description: JSON.stringify(okSnap)}],
        },
        {
          id: '11',
          timestamp: '2026-12-13T23:40:00Z',
          embeds: [{description: 'testo libero'}],
        },
      ]),
      {status: 200, headers: {'Content-Type': 'application/json'}},
    )
  }

  const snaps = await fetchChannelSnapshots({
    botToken: secretToken,
    channelId: '998877',
    limit: 25,
    fetchImpl: okFetch,
  })
  assert.equal(
    seenUrl,
    'https://discord.com/api/v10/channels/998877/messages?limit=25',
  )
  assert.equal(seenAuth, `Bot ${secretToken}`)
  assert.equal(snaps.length, 1)
  assert.equal(snaps[0]?.week, '2026-W50')

  const errFetch: typeof fetch = async () =>
    new Response('Unauthorized', {status: 401})
  await assert.rejects(
    () =>
      fetchChannelSnapshots({
        botToken: secretToken,
        channelId: '998877',
        fetchImpl: errFetch,
      }),
    err => {
      assert.ok(err instanceof Error)
      assert.match(err.message, /HTTP 401/)
      assert.equal(err.message.includes(secretToken), false)
      return true
    },
  )
})

test('fetchLatestSnapshotsFromDiscord: sceglie la settimana più recente presente nel canale', async () => {
  const w49Players = sampleSnap({week: '2026-W49', totalDamage: 50_000})
  const w50Players = sampleSnap({week: '2026-W50', totalDamage: 75_000})
  const w50Mu = sampleSnap({
    week: '2026-W50',
    kind: 'mu',
    totalDamage: 60_000,
  })
  const fakeFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify([
        {
          id: '1',
          timestamp: '2026-12-06T23:55:00Z',
          embeds: [{description: JSON.stringify(w49Players)}],
        },
        {
          id: '2',
          timestamp: '2026-12-13T23:48:00Z',
          embeds: [{description: JSON.stringify(w50Players)}],
        },
        {
          id: '3',
          timestamp: '2026-12-13T23:48:01Z',
          embeds: [{description: JSON.stringify(w50Mu)}],
        },
      ]),
      {status: 200, headers: {'Content-Type': 'application/json'}},
    )

  const latest = await fetchLatestSnapshotsFromDiscord({
    botToken: 'tok',
    channelId: '123',
    fetchImpl: fakeFetch,
  })
  assert.equal(latest.week, '2026-W50')
  assert.equal(latest.players?.totalDamage, 75_000)
  assert.equal(latest.mu?.totalDamage, 60_000)
})
