/**
 * Client per l'API tRPC pubblica di WarEra (https://api2.warera.io/trpc).
 * Comportamento verificato sull'API: vedi docs/api-warera.md.
 */

export const BASE_URL = 'https://api2.warera.io/trpc'
const USER_AGENT = 'WarEraITA-Bot/1.0'

export type WarEraUser = {
  _id: string
  username?: string
  country?: string
  avatarUrl?: string | null
  mu?: string | null
  rankings?: {weeklyUserDamages?: {value?: number | null}}
}

export type WarEraMu = {
  _id: string
  name?: string
  country?: string
  avatarUrl?: string | null
  rankings?: {muWeeklyDamages?: {value?: number | null}}
}

type BatchItem<T> = {
  result?: {data?: T | null}
  error?: {message?: string; data?: {code?: string}}
}

export type ClientOptions = {
  fetch?: typeof fetch
  sleep?: (ms: number) => Promise<void>
  log?: (msg: string) => void
  /** Tentativi per richiesta e giri di retry per gli utenti falliti. */
  maxAttempts?: number
  /** Utenti per richiesta batch `user.getUserLite`. */
  batchSize?: number
  /** Richieste batch in parallelo. Un batch conta come 1 sul rate limit. */
  concurrency?: number
}

type ResolvedOptions = Required<ClientOptions>

function resolve(opts: ClientOptions): ResolvedOptions {
  return {
    fetch: opts.fetch ?? ((input, init) => fetch(input, init)),
    sleep: opts.sleep ?? (ms => new Promise(r => setTimeout(r, ms))),
    log: opts.log ?? (msg => console.log(msg)),
    maxAttempts: opts.maxAttempts ?? 4,
    batchSize: opts.batchSize ?? 25,
    concurrency: opts.concurrency ?? 4,
  }
}

/** Errore temporaneo (rate limit, 5xx, rete) rimasto dopo tutti i tentativi. */
export class TransientApiError extends Error {}

/** Header `ratelimit-*` (policy 100;w=60): pausa se la finestra è quasi esaurita. */
async function rateLimitPause(
  headers: Headers,
  opts: ResolvedOptions,
): Promise<void> {
  const remaining = headers.get('ratelimit-remaining')
  const reset = headers.get('ratelimit-reset')
  if (remaining === null || reset === null || Number(remaining) > 1) return
  const waitS = Number(reset) + 1
  opts.log(`rate limit quasi esaurito, attendo ${waitS}s`)
  await opts.sleep(waitS * 1000)
}

/**
 * GET con User-Agent esplicito, rate limit e retry su 429/5xx/rete.
 * Le risposte batch possono avere status 207 (esito misto) o 4xx (tutte le voci
 * in errore): in entrambi i casi il corpo è l'array dei risultati.
 */
async function apiGet(url: string, opts: ResolvedOptions): Promise<unknown> {
  const isBatch = url.includes('batch=1')
  for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
    let rsp: Response
    try {
      rsp = await opts.fetch(url, {
        headers: {'User-Agent': USER_AGENT, Accept: 'application/json'},
      })
    } catch (err) {
      const waitS = 2 ** attempt
      opts.log(
        `errore di rete (${err instanceof Error ? err.message : err}), tentativo ${attempt}/${opts.maxAttempts}, attendo ${waitS}s`,
      )
      await opts.sleep(waitS * 1000)
      continue
    }

    if (rsp.status === 429 || rsp.status >= 500) {
      const waitS = Number(
        rsp.headers.get('retry-after') ??
          rsp.headers.get('ratelimit-reset') ??
          2 ** attempt,
      )
      opts.log(
        `HTTP ${rsp.status}, tentativo ${attempt}/${opts.maxAttempts}, attendo ${waitS}s`,
      )
      await opts.sleep(waitS * 1000)
      continue
    }
    await rateLimitPause(rsp.headers, opts)

    const text = await rsp.text()
    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      throw Error(
        `HTTP ${rsp.status}: risposta non JSON da ${url.slice(0, 120)}`,
      )
    }
    if (rsp.ok || (isBatch && Array.isArray(body))) return body
    throw Error(
      `HTTP ${rsp.status} da ${url.slice(0, 120)}: ${text.slice(0, 300)}`,
    )
  }
  throw new TransientApiError(
    `Richiesta fallita dopo ${opts.maxAttempts} tentativi: ${url.slice(0, 120)}`,
  )
}

/** ID di tutti gli utenti di una nazione (`user.getUsersByCountry`, a pagine da 100). */
export async function fetchCountryUserIds(
  countryId: string,
  clientOpts: ClientOptions = {},
): Promise<string[]> {
  const opts = resolve(clientOpts)
  const ids: string[] = []
  let cursor: string | undefined
  do {
    const input: Record<string, unknown> = {countryId, limit: 100}
    if (cursor) input.cursor = cursor
    const url = `${BASE_URL}/user.getUsersByCountry?input=${encodeURIComponent(JSON.stringify(input))}`
    const body = (await apiGet(url, opts)) as {
      result: {data: {items: {_id: string}[]; nextCursor?: string | null}}
    }
    const data = body.result.data
    ids.push(...data.items.map(item => item._id))
    cursor = data.nextCursor ?? undefined
  } while (cursor)
  return ids
}

type BatchOutcome<T> = {items: T[]; notFound: string[]; failed: string[]}

async function fetchBatch<T>(
  chunk: readonly string[],
  procedure: string,
  idKey: string,
  opts: ResolvedOptions,
): Promise<BatchOutcome<T>> {
  const procs = chunk.map(() => procedure).join(',')
  const input = Object.fromEntries(chunk.map((id, i) => [i, {[idKey]: id}]))
  const url = `${BASE_URL}/${procs}?batch=1&input=${encodeURIComponent(JSON.stringify(input))}`

  let rsp: unknown
  try {
    rsp = await apiGet(url, opts)
  } catch (err) {
    if (err instanceof TransientApiError)
      return {items: [], notFound: [], failed: [...chunk]}
    throw err
  }
  if (!Array.isArray(rsp) || rsp.length !== chunk.length)
    throw Error(
      `Risposta batch inattesa: ${Array.isArray(rsp) ? rsp.length : typeof rsp} voci per ${chunk.length} id`,
    )

  const out: BatchOutcome<T> = {items: [], notFound: [], failed: []}
  chunk.forEach((id, i) => {
    const item = rsp[i] as BatchItem<T>
    const data = item.result?.data
    if (data) out.items.push(data)
    else if (item.error?.data?.code === 'NOT_FOUND') out.notFound.push(id)
    else out.failed.push(id)
  })
  return out
}

/**
 * Scarica entità in batch tRPC (`user.getUserLite`, `mu.getById`). Le voci
 * fallite vengono ritentate; se restano mancanti si lancia un errore, perché
 * una classifica incompleta sembrerebbe valida ma sarebbe sbagliata. Solo
 * gli ID NOT_FOUND (eliminati) vengono scartati.
 */
async function fetchBatchByIds<T>(
  ids: readonly string[],
  procedure: string,
  idKey: string,
  label: string,
  clientOpts: ClientOptions = {},
): Promise<T[]> {
  if (ids.length === 0) return []
  const opts = resolve(clientOpts)
  const items: T[] = []
  const notFound: string[] = []
  let pending = [...ids]

  for (let round = 1; pending.length > 0; round++) {
    if (round > opts.maxAttempts)
      throw Error(
        `${pending.length} ${label} non scaricati dopo ${opts.maxAttempts} giri: snapshot annullato`,
      )
    if (round > 1) await opts.sleep(2 ** round * 1000)

    const chunks: string[][] = []
    for (let i = 0; i < pending.length; i += opts.batchSize)
      chunks.push(pending.slice(i, i + opts.batchSize))

    const failed: string[] = []
    let next = 0
    const worker = async (): Promise<void> => {
      while (next < chunks.length) {
        const chunk = chunks[next++]
        if (!chunk) break
        const out = await fetchBatch<T>(chunk, procedure, idKey, opts)
        items.push(...out.items)
        notFound.push(...out.notFound)
        failed.push(...out.failed)
      }
    }
    await Promise.all(
      Array.from({length: Math.min(opts.concurrency, chunks.length)}, worker),
    )

    if (failed.length > 0)
      opts.log(`${failed.length} ${label} falliti, ritento (giro ${round})`)
    pending = failed
  }

  if (notFound.length > 0)
    opts.log(`${notFound.length} ${label} non trovati (ignorati): ${notFound}`)
  const expected = ids.length - notFound.length
  if (items.length !== expected)
    throw Error(
      `Scaricati ${items.length} ${label} su ${expected} attesi: snapshot annullato`,
    )
  return items
}

/** Dettagli di tutti gli utenti (`user.getUserLite` in batch). */
export async function fetchUsers(
  userIds: readonly string[],
  clientOpts: ClientOptions = {},
): Promise<WarEraUser[]> {
  return fetchBatchByIds<WarEraUser>(
    userIds,
    'user.getUserLite',
    'userId',
    'utenti',
    clientOpts,
  )
}

/** Dettagli delle Unità Militari (`mu.getById` in batch). */
export async function fetchMus(
  muIds: readonly string[],
  clientOpts: ClientOptions = {},
): Promise<WarEraMu[]> {
  return fetchBatchByIds<WarEraMu>(
    muIds,
    'mu.getById',
    'muId',
    'UM',
    clientOpts,
  )
}
