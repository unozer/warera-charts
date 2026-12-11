import assert from 'node:assert/strict'
import {test} from 'node:test'
import type {Snapshot} from '../shared/leaderboard.ts'
import {rejectReason, takeSnapshot, takeSnapshots} from './snapshot.ts'
import {
  type ClientOptions,
  fetchMus,
  fetchUsers,
  type WarEraMu,
  type WarEraUser,
} from './warera.ts'

type Reply = {status: number; body: unknown; headers?: Record<string, string>}

/** Fetch finto: `handler` riceve l'URL decodificato e restituisce la risposta. */
function fakeFetch(handler: (url: URL) => Reply): {
  fetch: typeof fetch
  calls: URL[]
} {
  const calls: URL[] = []
  const f = async (input: string | URL | Request): Promise<Response> => {
    const url = new URL(String(input))
    calls.push(url)
    const r = handler(url)
    return new Response(JSON.stringify(r.body), {
      status: r.status,
      headers: r.headers,
    })
  }
  return {fetch: f as typeof fetch, calls}
}

function batchIds(url: URL): string[] {
  const input = JSON.parse(url.searchParams.get('input') ?? '{}') as Record<
    string,
    {userId?: string; muId?: string}
  >
  return Object.values(input).map(v => v.userId ?? v.muId ?? '')
}

const user = (
  id: string,
  damage: number,
  country = '',
  mu?: string,
): WarEraUser => ({
  _id: id,
  username: `u${id}`,
  country,
  mu,
  rankings: {weeklyUserDamages: {value: damage}},
})

const mu = (id: string, damage: number, country = ''): WarEraMu => ({
  _id: id,
  name: `MU ${id}`,
  country,
  rankings: {muWeeklyDamages: {value: damage}},
})

const ok = (data: WarEraUser | WarEraMu): unknown => ({result: {data}})
const err = (code: string): unknown => ({
  error: {message: code, data: {code}},
})

function opts(fetchFn: typeof fetch, extra: ClientOptions = {}): ClientOptions {
  return {
    fetch: fetchFn,
    sleep: async () => {},
    log: () => {},
    batchSize: 2,
    concurrency: 1,
    ...extra,
  }
}

test('batch misto (207): le voci fallite vengono ritentate', async () => {
  const seen = new Map<string, number>()
  const {fetch} = fakeFetch(url => {
    const items = batchIds(url).map(id => {
      const n = (seen.get(id) ?? 0) + 1
      seen.set(id, n)
      // "b" fallisce al primo tentativo con errore temporaneo
      return id === 'b' && n === 1
        ? err('INTERNAL_SERVER_ERROR')
        : ok(user(id, 1))
    })
    return {status: 207, body: items}
  })
  const users = await fetchUsers(['a', 'b', 'c'], opts(fetch))
  assert.deepEqual(users.map(u => u._id).sort(), ['a', 'b', 'c'])
  assert.equal(seen.get('b'), 2)
})

test('NOT_FOUND viene scartato, anche se tutto il batch è in errore (404)', async () => {
  const {fetch} = fakeFetch(url => {
    const ids = batchIds(url)
    if (ids.every(id => id === 'x'))
      return {status: 404, body: ids.map(() => err('NOT_FOUND'))}
    return {
      status: 207,
      body: ids.map(id => (id === 'x' ? err('NOT_FOUND') : ok(user(id, 1)))),
    }
  })
  const users = await fetchUsers(['a', 'x', 'x'], opts(fetch))
  assert.deepEqual(
    users.map(u => u._id),
    ['a'],
  )
})

test('errori temporanei persistenti: snapshot annullato invece di classifica incompleta', async () => {
  const {fetch} = fakeFetch(url => ({
    status: 207,
    body: batchIds(url).map(id =>
      id === 'b' ? err('TIMEOUT') : ok(user(id, 1)),
    ),
  }))
  await assert.rejects(
    fetchUsers(['a', 'b'], opts(fetch, {maxAttempts: 3})),
    /non scaricati dopo 3 giri/,
  )
})

test('429 viene ritentato rispettando retry-after; pausa su ratelimit-remaining', async () => {
  const sleeps: number[] = []
  let n = 0
  const {fetch} = fakeFetch((url): Reply => {
    n++
    if (n === 1) return {status: 429, body: {}, headers: {'retry-after': '7'}}
    return {
      status: 200,
      body: batchIds(url).map(id => ok(user(id, 1))),
      headers: {'ratelimit-remaining': '1', 'ratelimit-reset': '30'},
    }
  })
  await fetchUsers(
    ['a'],
    opts(fetch, {sleep: async ms => void sleeps.push(ms)}),
  )
  assert.deepEqual(sleeps, [7000, 31000])
})

test('takeSnapshot: Top 10 ordinata, nazioni, settimana e totale', async () => {
  const IT = '6813b6d446e731854c7ac7a2'
  const SI = '6813b6d446e731854c7ac7b4'
  const byCountry: Record<string, string[]> = {
    [IT]: ['a', 'b', 'c'],
    [SI]: ['d', 'a'], // "a" duplicato: va contato una volta
  }
  const damage: Record<string, number> = {a: 10, b: 50, c: 0, d: 30}
  const {fetch} = fakeFetch(url => {
    if (url.pathname.endsWith('user.getUsersByCountry')) {
      const {countryId} = JSON.parse(url.searchParams.get('input') ?? '{}')
      const items = (byCountry[countryId] ?? []).map(_id => ({_id}))
      return {status: 200, body: {result: {data: {items, nextCursor: null}}}}
    }
    return {
      status: 200,
      body: batchIds(url).map(id =>
        ok(user(id, damage[id] ?? 0, id === 'd' ? SI : IT)),
      ),
    }
  })
  const snap = await takeSnapshot(
    opts(fetch),
    () => new Date('2026-12-13T23:55:00Z'),
  )
  assert.equal(snap.week, '2026-W50')
  assert.equal(snap.usersScanned, 4)
  assert.equal(snap.totalDamage, 90)
  assert.deepEqual(
    snap.top10.map(p => [p.id, p.countryCode]),
    [
      ['b', 'it'],
      ['d', 'si'],
      ['a', 'it'],
      ['c', 'it'],
    ],
  )
})

test('rejectReason: dopo il reset o con danno in calo lo snapshot è rifiutato', () => {
  const snap: Snapshot = {
    capturedAt: '2026-12-13T23:55:00.000Z',
    week: '2026-W50',
    usersScanned: 1,
    totalDamage: 100,
    top10: [],
  }
  assert.equal(rejectReason(snap, new Date('2026-12-13T23:55:40Z')), undefined)
  assert.match(
    rejectReason(snap, new Date('2026-12-14T00:00:05Z')) ?? '',
    /dopo il reset/,
  )
  assert.match(
    rejectReason(snap, new Date('2026-12-13T23:55:40Z'), {
      ...snap,
      totalDamage: 200,
    }) ?? '',
    /in calo/,
  )
  assert.equal(
    rejectReason(snap, new Date('2026-12-13T23:55:40Z'), {
      ...snap,
      week: '2026-W49',
      totalDamage: 999,
    }),
    undefined,
  )
})

test('fetchMus: scarica in batch e scarta NOT_FOUND', async () => {
  const {fetch} = fakeFetch(url => {
    const ids = batchIds(url)
    return {
      status: 207,
      body: ids.map(id =>
        id === 'missing' ? err('NOT_FOUND') : ok(mu(id, 42)),
      ),
    }
  })
  const mus = await fetchMus(['m1', 'missing'], opts(fetch))
  assert.deepEqual(
    mus.map(m => m._id),
    ['m1'],
  )
  assert.deepEqual(await fetchMus([], opts(fetch)), [])
})

test('takeSnapshots: esclude UM estere e con danno 0, ordina per danno decrescente', async () => {
  const IT = '6813b6d446e731854c7ac7a2'
  const SI = '6813b6d446e731854c7ac7b4'
  const FOREIGN = 'foreign-country-id'
  const byCountry: Record<string, string[]> = {
    [IT]: ['u1', 'u2', 'u3'],
    [SI]: ['u4'],
  }
  const usersById: Record<string, WarEraUser> = {
    u1: user('u1', 100, IT, 'm_it'),
    u2: user('u2', 80, IT, 'm_zero'),
    u3: user('u3', 60, IT, 'm_foreign'),
    u4: user('u4', 90, SI, 'm_si'),
  }
  const musById: Record<string, WarEraMu> = {
    m_it: mu('m_it', 500, IT),
    m_si: mu('m_si', 900, SI),
    m_zero: mu('m_zero', 0, IT),
    m_foreign: mu('m_foreign', 9999, FOREIGN),
  }
  const {fetch} = fakeFetch(url => {
    if (url.pathname.endsWith('user.getUsersByCountry')) {
      const {countryId} = JSON.parse(url.searchParams.get('input') ?? '{}')
      const items = (byCountry[countryId] ?? []).map(_id => ({_id}))
      return {status: 200, body: {result: {data: {items, nextCursor: null}}}}
    }
    if (url.pathname.includes('mu.getById')) {
      return {
        status: 200,
        body: batchIds(url).map(id => ok(musById[id] ?? mu(id, 0))),
      }
    }
    return {
      status: 200,
      body: batchIds(url).map(id => ok(usersById[id] ?? user(id, 0))),
    }
  })

  const snaps = await takeSnapshots(
    opts(fetch),
    () => new Date('2026-12-13T23:55:00Z'),
  )
  assert.equal(snaps.players.kind, 'players')
  assert.equal(snaps.mu.kind, 'mu')
  assert.equal(snaps.mu.usersScanned, 3)
  assert.equal(snaps.mu.totalDamage, 1400)
  assert.deepEqual(
    snaps.mu.top10.map(m => [m.id, m.countryCode, m.damage]),
    [
      ['m_si', 'si', 900],
      ['m_it', 'it', 500],
    ],
  )
})
