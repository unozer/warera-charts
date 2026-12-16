import {once} from 'node:events'
import type {IncomingMessage, ServerResponse} from 'node:http'
import {context, settings} from '@devvit/web/server'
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
} from '../shared/leaderboard.ts'
import {isPublishTime, previousWeekKey} from '../shared/schedule.ts'
import {sendAlert} from './alert.ts'
import {
  DISCORD_BOT_TOKEN_SETTING,
  DISCORD_CHANNEL_ID_SETTING,
  fetchChannelSnapshots,
  fetchLatestSnapshotsFromDiscord,
  pickBestSnapshot,
} from './discord.ts'
import {
  deletePostData,
  loadPostSnapshot,
  loadSnapshot,
  publishSnapshot,
  saveSnapshot,
} from './publish.ts'
import {SAMPLE_MU_SNAPSHOT, SAMPLE_SNAPSHOT} from './sample.ts'

/**
 * Endpoint interni chiamati da Reddit (menu, scheduler): iniziano con /internal/.
 * Gli endpoint /api/ sono pubblici e devono restare in sola lettura.
 */
const Endpoint = {
  MenuTestSnapshot: 'internal/menu/test-snapshot',
  MenuPublishDiscordTest: 'internal/menu/publish-discord-test',
  MenuPublishSample: 'internal/menu/publish-sample',
  MenuPublishSampleMu: 'internal/menu/publish-sample-mu',
  MenuTestAlert: 'internal/menu/test-alert',
  TriggerPostDelete: 'internal/triggers/post-delete',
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
  else if (endpoint === Endpoint.MenuPublishDiscordTest && isPost)
    rsp = await routeMenuPublishDiscordTest()
  else if (endpoint === Endpoint.MenuPublishSample && isPost)
    rsp = await routeMenuPublishSample(SAMPLE_SNAPSHOT)
  else if (endpoint === Endpoint.MenuPublishSampleMu && isPost)
    rsp = await routeMenuPublishSample(SAMPLE_MU_SNAPSHOT)
  else if (endpoint === Endpoint.MenuTestAlert && isPost)
    rsp = await routeMenuTestAlert()
  else if (endpoint === Endpoint.TriggerPostDelete && isPost)
    rsp = await routePostDelete(reqMsg)
  else if (endpoint === Endpoint.CronPublish && isPost)
    rsp = await routeCronPublish()
  else rsp = {error: 'not found', status: 404}

  writeJson<PartialJsonValue>('status' in rsp ? rsp.status : 200, rsp, rspMsg)
}

async function loadDiscordConfig(): Promise<{
  botToken: string
  channelId: string
}> {
  const botToken = (
    await settings.get<string>(DISCORD_BOT_TOKEN_SETTING)
  )?.trim()
  const channelId = (
    await settings.get<string>(DISCORD_CHANNEL_ID_SETTING)
  )?.trim()
  if (!botToken || !channelId) {
    throw new Error(
      'Configura discordBotToken e discordChannelId nelle impostazioni globali app (Developer Settings)',
    )
  }
  return {botToken, channelId}
}

/** Client: lo snapshot mostrato dal post corrente. */
async function routeLeaderboard(): Promise<LeaderboardRsp | ErrorRsp> {
  const postId = context.postId
  if (!postId) return {error: 'nessun post', status: 400}
  const snapshot = await loadPostSnapshot(postId)
  if (!snapshot) return {error: 'classifica non trovata', status: 404}
  return {snapshot}
}

/** Menu moderatore: legge l'ultimo snapshot dal canale Discord senza salvare né pubblicare. */
async function routeMenuTestSnapshot(): Promise<UiResponse> {
  try {
    const cfg = await loadDiscordConfig()
    const latest = await fetchLatestSnapshotsFromDiscord(cfg)
    if (!latest.week) {
      return {
        showToast: 'Nessuno snapshot trovato nel canale Discord configurato',
      }
    }
    const p1 = latest.players?.top10[0]
    const m1 = latest.mu?.top10[0]
    const pTop = p1 ? `${p1.username} ${formatDamage(p1.damage)}` : '-'
    const mTop = m1 ? `${m1.username} ${formatDamage(m1.damage)}` : '-'
    const text = `Discord ${latest.week} OK: 1° ${pTop} · UM 1° ${mTop}`.slice(
      0,
      200,
    )
    console.log(text)
    return {
      showToast: {
        text,
        appearance: 'success',
      },
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`test snapshot Discord fallito: ${msg}`)
    return {showToast: `Test Discord fallito: ${msg}`.slice(0, 200)}
  }
}

/** Menu moderatore: legge gli ultimi snapshot reali da Discord e pubblica entrambi i post [TEST]. */
async function routeMenuPublishDiscordTest(): Promise<UiResponse> {
  try {
    const cfg = await loadDiscordConfig()
    const snaps = await fetchChannelSnapshots(cfg)
    const weeks = [...new Set(snaps.map(s => s.week))].sort((a, b) =>
      b.localeCompare(a),
    )
    const latestWeek = weeks[0]
    if (!latestWeek) {
      return {
        showToast: 'Nessuno snapshot trovato nel canale Discord configurato',
      }
    }

    const publishedUrls: string[] = []
    for (const kind of LEADERBOARD_KINDS) {
      const snap = pickBestSnapshot(snaps, latestWeek, kind)
      if (!snap || snap.top10.length === 0) continue
      const prevWeek = previousWeekKey(new Date(snap.capturedAt))
      const previousSnapshot =
        (await loadSnapshot(prevWeek, kind)) ??
        pickBestSnapshot(snaps, prevWeek, kind)
      const res = await publishSnapshot(snap, {
        subredditName: context.subredditName,
        test: true,
        previousSnapshot,
      })
      if (res) {
        publishedUrls.push(res.url)
        console.log(`post [TEST] ${kind} ${latestWeek} pubblicato: ${res.url}`)
      }
    }

    if (publishedUrls.length === 0) {
      return {
        showToast: `Nessun post pubblicato per ${latestWeek} (snapshot vuoto o assente)`,
      }
    }
    const text = `Pubblicati ${publishedUrls.length} post [TEST] da Discord (${latestWeek})`
    const firstUrl = publishedUrls[0]
    return firstUrl
      ? {showToast: {text, appearance: 'success'}, navigateTo: firstUrl}
      : {showToast: {text, appearance: 'success'}}
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`pubblicazione da Discord fallita: ${msg}`)
    return {showToast: `Pubblicazione fallita: ${msg}`.slice(0, 200)}
  }
}

/** Menu moderatore: pubblica un post [TEST] con i dati di esempio. */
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

/** Cron: pubblicazione del lunedì alle 06 (Europe/Rome) leggendo gli snapshot da Discord/Redis. */
async function routeCronPublish(): Promise<TriggerResponse> {
  const now = new Date()
  if (!isPublishTime(now)) return {}
  const week = previousWeekKey(now)

  let discordSnaps: Snapshot[] = []
  let discordError: string | undefined
  try {
    discordSnaps = await fetchChannelSnapshots(await loadDiscordConfig())
  } catch (err) {
    discordError = err instanceof Error ? err.message : String(err)
    console.error(`lettura snapshot da Discord fallita: ${discordError}`)
  }

  for (const kind of LEADERBOARD_KINDS) {
    const label = kind === 'mu' ? 'Classifica UM' : 'Classifica'
    const discordSnap = pickBestSnapshot(discordSnaps, week, kind)
    if (discordSnap) {
      await saveSnapshot(discordSnap)
    }

    const snapshot = await loadSnapshot(week, kind)
    if (!snapshot) {
      const extra = discordError ? `\n\nErrore Discord: ${discordError}` : ''
      await sendAlert(
        `${label} ${week} non pubblicata`,
        `Manca lo snapshot (${kind}) della settimana ${week} in r/${context.subredditName}: il post di oggi non è stato pubblicato.${extra}`,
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
      const prevWeek = previousWeekKey(new Date(snapshot.capturedAt))
      const previousSnapshot =
        (await loadSnapshot(prevWeek, kind)) ??
        pickBestSnapshot(discordSnaps, prevWeek, kind)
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
