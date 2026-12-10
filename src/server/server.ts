import type {IncomingMessage, ServerResponse} from 'node:http'
import {context} from '@devvit/web/server'
import type {
  PartialJsonValue,
  TriggerResponse,
  UiResponse,
} from '@devvit/web/shared'
import {ApiEndpoint, type ErrorRsp, type LeaderboardRsp} from '../shared/api.ts'
import {formatDamage} from '../shared/leaderboard.ts'
import {
  isPublishTime,
  isSnapshotTime,
  previousWeekKey,
} from '../shared/schedule.ts'
import {
  loadPostSnapshot,
  loadSnapshot,
  publishSnapshot,
  saveSnapshot,
} from './publish.ts'
import {SAMPLE_SNAPSHOT} from './sample.ts'
import {rejectReason, takeSnapshot} from './snapshot.ts'

/**
 * Endpoint interni chiamati da Reddit (menu, scheduler): iniziano con /internal/.
 * Gli endpoint /api/ sono pubblici e devono restare in sola lettura.
 */
const Endpoint = {
  MenuTestSnapshot: 'internal/menu/test-snapshot',
  MenuPublishSample: 'internal/menu/publish-sample',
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
    rsp = await routeMenuPublishSample()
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
    const snap = await takeSnapshot()
    console.log(`snapshot di test: ${JSON.stringify(snap)}`)
    const first = snap.top10[0]
    const top = first
      ? `1° ${first.username} ${formatDamage(first.damage)}`
      : 'nessun giocatore'
    return {
      showToast: {
        text: `Snapshot ${snap.week} OK: ${snap.usersScanned} giocatori, ${top}`,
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
async function routeMenuPublishSample(): Promise<UiResponse> {
  const published = await publishSnapshot(SAMPLE_SNAPSHOT, {
    subredditName: context.subredditName,
    test: true,
  })
  if (!published) return {showToast: 'Nessun post pubblicato'}
  return {
    showToast: {text: 'Post di prova pubblicato', appearance: 'success'},
    navigateTo: published.url,
  }
}

/** Cron: snapshot della domenica sera, salvato solo se rispetta le regole di validità. */
async function routeCronSnapshot(): Promise<TriggerResponse> {
  const now = new Date()
  if (!isSnapshotTime(now)) return {}
  const snapshot = await takeSnapshot({}, () => now)
  const previous = await loadSnapshot(snapshot.week)
  const reason = rejectReason(snapshot, new Date(), previous)
  if (reason) {
    console.warn(`snapshot ${snapshot.week} scartato: ${reason}`)
    return {}
  }
  await saveSnapshot(snapshot)
  console.log(
    `snapshot ${snapshot.week} salvato: ${snapshot.usersScanned} giocatori, totale ${snapshot.totalDamage}`,
  )
  return {}
}

/** Cron: pubblicazione del lunedì alle 06 (Europe/Rome) della settimana appena chiusa. */
async function routeCronPublish(): Promise<TriggerResponse> {
  const now = new Date()
  if (!isPublishTime(now)) return {}
  const week = previousWeekKey(now)
  const snapshot = await loadSnapshot(week)
  if (!snapshot) {
    console.error(`nessuno snapshot per ${week}: pubblicazione saltata`)
    return {}
  }
  await publishSnapshot(snapshot, {subredditName: context.subredditName})
  return {}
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
