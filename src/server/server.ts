import {once} from 'node:events'
import type {IncomingMessage, ServerResponse} from 'node:http'
import {context} from '@devvit/web/server'
import type {
  PartialJsonValue,
  TriggerResponse,
  UiResponse,
} from '@devvit/web/shared'
import {ApiEndpoint, type ErrorRsp, type LeaderboardRsp} from '../shared/api.ts'
import {formatDamage, weekKey} from '../shared/leaderboard.ts'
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
import {SAMPLE_SNAPSHOT} from './sample.ts'
import {rejectReason, takeSnapshot} from './snapshot.ts'

/**
 * Endpoint interni chiamati da Reddit (menu, scheduler): iniziano con /internal/.
 * Gli endpoint /api/ sono pubblici e devono restare in sola lettura.
 */
const Endpoint = {
  MenuTestSnapshot: 'internal/menu/test-snapshot',
  MenuPublishSample: 'internal/menu/publish-sample',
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
    rsp = await routeMenuPublishSample()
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
  try {
    const published = await publishSnapshot(SAMPLE_SNAPSHOT, {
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

/** Cron: snapshot della domenica sera, salvato solo se rispetta le regole di validità. */
async function routeCronSnapshot(): Promise<TriggerResponse> {
  const now = new Date()
  if (!isSnapshotTime(now)) return {}
  const week = weekKey(now)
  let problem: string | undefined
  try {
    const snapshot = await takeSnapshot({}, () => now)
    const previous = await loadSnapshot(snapshot.week)
    problem = rejectReason(snapshot, new Date(), previous)
    if (problem) console.warn(`snapshot ${week} scartato: ${problem}`)
    else {
      await saveSnapshot(snapshot)
      console.log(
        `snapshot ${week} salvato: ${snapshot.usersScanned} giocatori, totale ${snapshot.totalDamage}`,
      )
    }
  } catch (err) {
    problem = err instanceof Error ? err.message : String(err)
    console.error(`snapshot ${week} fallito: ${problem}`)
  }
  // Avvisa solo all'ultimo tentativo (23:55) e solo se la settimana è rimasta senza snapshot.
  if (problem && isLastSnapshotRun(now) && !(await loadSnapshot(week)))
    await sendAlert(
      `Snapshot ${week} non salvato`,
      `Nessuno snapshot valido per la settimana ${week}: lunedì la classifica non verrà pubblicata.

Ultimo errore: ${problem}`,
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
    await sendAlert(
      `Classifica ${week} non pubblicata`,
      `Manca lo snapshot della settimana ${week} in r/${context.subredditName}: il post di oggi non è stato pubblicato.`,
    )
    return {}
  }
  try {
    const previousSnapshot = await loadSnapshot(
      previousWeekKey(new Date(snapshot.capturedAt)),
    )
    await publishSnapshot(snapshot, {
      subredditName: context.subredditName,
      previousSnapshot,
    })
  } catch (err) {
    await sendAlert(
      `Classifica ${week} non pubblicata`,
      `Errore durante la pubblicazione in r/${context.subredditName}: ${err instanceof Error ? err.message : err}`,
    )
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
