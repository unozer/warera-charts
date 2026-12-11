import {once} from 'node:events'
import type {IncomingMessage, ServerResponse} from 'node:http'
import {context} from '@devvit/web/server'
import type {
  PartialJsonValue,
  TriggerResponse,
  UiResponse,
} from '@devvit/web/shared'
import {ApiEndpoint, type ErrorRsp, type LeaderboardRsp} from '../shared/api.ts'
import {
  formatDamage,
  type LeaderboardKind,
  type Snapshot,
  weekKey,
} from '../shared/leaderboard.ts'
import {
  isLastSnapshotRun,
  isPublishTime,
  isSnapshotTime,
  previousWeekKey,
} from '../shared/schedule.ts'
import {sendAlert} from './alert.ts'
import {
  deletePostData,
  loadPostSnapshot,
  loadSnapshot,
  publishSnapshot,
  saveSnapshot,
} from './publish.ts'
import {SAMPLE_MU_SNAPSHOT, SAMPLE_SNAPSHOT} from './sample.ts'
import {rejectReason, takeSnapshots} from './snapshot.ts'

/**
 * Endpoint interni chiamati da Reddit (menu, scheduler): iniziano con /internal/.
 * Gli endpoint /api/ sono pubblici e devono restare in sola lettura.
 */
const Endpoint = {
  MenuTestSnapshot: 'internal/menu/test-snapshot',
  MenuPublishSample: 'internal/menu/publish-sample',
  MenuPublishSampleMu: 'internal/menu/publish-sample-mu',
  MenuTestAlert: 'internal/menu/test-alert',
  TriggerPostDelete: 'internal/triggers/post-delete',
  CronSnapshot: 'internal/cron/snapshot',
  CronPublish: 'internal/cron/publish',
} as const

type AnyRsp = UiResponse | TriggerResponse | LeaderboardRsp | ErrorRsp

export async function onReq(
  reqMsg: IncomingMessage,
  rspMsg: ServerResponse,
): Promise<void> {
  try {
    await route(reqMsg, rspMsg)
  } catch (err) {
    const msg = `server error; ${err instanceof Error ? err.stack : err}`
    console.error(msg)
    writeJson<ErrorRsp>(500, {error: msg, status: 500}, rspMsg)
  }
}

async function route(
  reqMsg: IncomingMessage,
  rspMsg: ServerResponse,
): Promise<void> {
  const endpoint = reqMsg.url?.slice(1).split('?')[0]
  const isPost = reqMsg.method === 'POST'
  let rsp: AnyRsp
  if (endpoint === ApiEndpoint.Leaderboard && reqMsg.method === 'GET')
    rsp = await routeLeaderboard()
  else if (endpoint === Endpoint.MenuTestSnapshot && isPost)
    rsp = await routeMenuTestSnapshot()
  else if (endpoint === Endpoint.MenuPublishSample && isPost)
    rsp = await routeMenuPublishSample(SAMPLE_SNAPSHOT)
  else if (endpoint === Endpoint.MenuPublishSampleMu && isPost)
    rsp = await routeMenuPublishSample(SAMPLE_MU_SNAPSHOT)
  else if (endpoint === Endpoint.MenuTestAlert && isPost)
    rsp = await routeMenuTestAlert()
  else if (endpoint === Endpoint.TriggerPostDelete && isPost)
    rsp = await routePostDelete(reqMsg)
  else if (endpoint === Endpoint.CronSnapshot && isPost)
    rsp = await routeCronSnapshot()
  else if (endpoint === Endpoint.CronPublish && isPost)
    rsp = await routeCronPublish()
  else rsp = {error: 'not found', status: 404}

  writeJson<PartialJsonValue>('status' in rsp ? rsp.status : 200, rsp, rspMsg)
}

/** Client: lo snapshot mostrato dal post corrente. */
async function routeLeaderboard(): Promise<LeaderboardRsp | ErrorRsp> {
  const postId = context.postId
  if (!postId) return {error: 'nessun post', status: 400}
  const snapshot = await loadPostSnapshot(postId)
  if (!snapshot) return {error: 'classifica non trovata', status: 404}
  return {snapshot}
}

/** Menu moderatore: esegue uno snapshot senza salvarlo e mostra l'esito. */
async function routeMenuTestSnapshot(): Promise<UiResponse> {
  try {
    const snaps = await takeSnapshots()
    console.log(`snapshot di test: ${JSON.stringify(snaps)}`)
    const p1 = snaps.players.top10[0]
    const m1 = snaps.mu.top10[0]
    const pTop = p1 ? `${p1.username} ${formatDamage(p1.damage)}` : '-'
    const mTop = m1 ? `${m1.username} ${formatDamage(m1.damage)}` : '-'
    return {
      showToast: {
        text: `Snapshot ${snaps.players.week} OK: 1° ${pTop} · UM 1° ${mTop}`.slice(
          0,
          200,
        ),
        appearance: 'success',
      },
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`snapshot di test fallito: ${msg}`)
    return {showToast: `Snapshot fallito: ${msg}`.slice(0, 200)}
  }
}

/** Menu moderatore: pubblica un post [TEST] con i dati di esempio (nessuna chiamata a WarEra). */
async function routeMenuPublishSample(snapshot: Snapshot): Promise<UiResponse> {
  try {
    const published = await publishSnapshot(snapshot, {
      subredditName: context.subredditName,
      test: true,
    })
    if (!published) return {showToast: 'Nessun post pubblicato'}
    return {
      showToast: {text: 'Post di prova pubblicato', appearance: 'success'},
      navigateTo: published.url,
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`pubblicazione di prova fallita: ${msg}`)
    return {showToast: `Pubblicazione di prova fallita: ${msg}`.slice(0, 200)}
  }
}

const LEADERBOARD_KINDS: readonly LeaderboardKind[] = ['players', 'mu']

async function trySaveSnapshot(
  snapshot: Snapshot,
  finishedAt: Date,
): Promise<string | undefined> {
  const kind = snapshot.kind ?? 'players'
  const previous = await loadSnapshot(snapshot.week, kind)
  const problem = rejectReason(snapshot, finishedAt, previous)
  if (problem) {
    console.warn(`snapshot ${snapshot.week} (${kind}) scartato: ${problem}`)
    return `${kind}: ${problem}`
  }
  await saveSnapshot(snapshot)
  console.log(
    `snapshot ${snapshot.week} (${kind}) salvato: ${snapshot.usersScanned} voci, totale ${snapshot.totalDamage}`,
  )
  return
}

/** Cron: snapshot della domenica sera, salvato solo se rispetta le regole di validità. */
async function routeCronSnapshot(): Promise<TriggerResponse> {
  const now = new Date()
  if (!isSnapshotTime(now)) return {}
  const week = weekKey(now)
  const problems: string[] = []
  try {
    const {players, mu} = await takeSnapshots({}, () => now)
    const finishedAt = new Date()
    for (const snap of [players, mu]) {
      const p = await trySaveSnapshot(snap, finishedAt)
      if (p) problems.push(p)
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`snapshot ${week} fallito: ${msg}`)
    problems.push(msg)
  }
  // Avvisa solo all'ultimo tentativo (23:55) se almeno una classifica è rimasta senza snapshot.
  if (problems.length > 0 && isLastSnapshotRun(now)) {
    const missing: LeaderboardKind[] = []
    for (const kind of LEADERBOARD_KINDS) {
      if (!(await loadSnapshot(week, kind))) missing.push(kind)
    }
    if (missing.length > 0) {
      await sendAlert(
        `Snapshot ${week} non salvato`,
        `Manca uno snapshot valido per ${missing.join(', ')} nella settimana ${week}: lunedì la relativa classifica non verrà pubblicata.

Ultimo errore: ${problems.join(' | ')}`,
      )
    }
  }
  return {}
}

/** Cron: pubblicazione del lunedì alle 06 (Europe/Rome) delle classifiche della settimana chiusa. */
async function routeCronPublish(): Promise<TriggerResponse> {
  const now = new Date()
  if (!isPublishTime(now)) return {}
  const week = previousWeekKey(now)
  for (const kind of LEADERBOARD_KINDS) {
    const label = kind === 'mu' ? 'Classifica UM' : 'Classifica'
    const snapshot = await loadSnapshot(week, kind)
    if (!snapshot) {
      await sendAlert(
        `${label} ${week} non pubblicata`,
        `Manca lo snapshot (${kind}) della settimana ${week} in r/${context.subredditName}: il post di oggi non è stato pubblicato.`,
      )
      continue
    }
    if (snapshot.top10.length === 0) {
      await sendAlert(
        `${label} ${week} non pubblicata`,
        `Lo snapshot (${kind}) della settimana ${week} in r/${context.subredditName} non ha voci con danno > 0: il post non è stato pubblicato.`,
      )
      continue
    }
    try {
      const previousSnapshot = await loadSnapshot(
        previousWeekKey(new Date(snapshot.capturedAt)),
        kind,
      )
      await publishSnapshot(snapshot, {
        subredditName: context.subredditName,
        previousSnapshot,
      })
    } catch (err) {
      await sendAlert(
        `${label} ${week} non pubblicata`,
        `Errore durante la pubblicazione (${kind}) in r/${context.subredditName}: ${err instanceof Error ? err.message : err}`,
      )
    }
  }
  return {}
}

/** Menu moderatore: invia una notifica di prova in Modmail (Notifications). */
async function routeMenuTestAlert(): Promise<UiResponse> {
  const res = await sendAlert(
    'Avviso di prova',
    `Avviso di prova inviato da r/${context.subredditName}. Se lo vedi in Modmail (Notifications), gli avvisi di errore funzionano.`,
  )
  if (res.ok) {
    return {
      showToast: {
        text: 'Avviso di prova inviato in Modmail (Notifications)',
        appearance: 'success',
      },
    }
  }
  if (res.reason === 'disabled') {
    return {showToast: 'Avvisi in Modmail disabilitati nelle impostazioni'}
  }
  return {showToast: `Invio avviso fallito: ${res.error}`.slice(0, 200)}
}

/** Trigger: post eliminato o rimosso → cancella i dati della classifica collegati. */
async function routePostDelete(
  reqMsg: IncomingMessage,
): Promise<TriggerResponse> {
  const {postId} = await readJson<{postId?: string}>(reqMsg)
  if (postId) {
    await deletePostData(postId)
    console.log(`dati del post ${postId} eliminati`)
  }
  return {}
}

async function readJson<T>(reqMsg: IncomingMessage): Promise<T> {
  const chunks: Uint8Array[] = []
  reqMsg.on('data', chunk => chunks.push(chunk))
  await once(reqMsg, 'end')
  return JSON.parse(`${Buffer.concat(chunks)}`)
}

function writeJson<T extends PartialJsonValue>(
  status: number,
  json: Readonly<T>,
  rsp: ServerResponse,
): void {
  const body = JSON.stringify(json)
  rsp.writeHead(status, {
    'Content-Length': Buffer.byteLength(body),
    'Content-Type': 'application/json',
  })
  rsp.end(body)
}
