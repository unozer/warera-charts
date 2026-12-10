import type {IncomingMessage, ServerResponse} from 'node:http'
import type {PartialJsonValue, UiResponse} from '@devvit/web/shared'
import {formatDamage} from '../shared/leaderboard.ts'
import {takeSnapshot} from './snapshot.ts'

type ErrorRsp = {error: string; status: number}

/** Endpoint interni chiamati da Reddit (menu, trigger, scheduler): iniziano con /internal/. */
const Endpoint = {
  MenuTestSnapshot: 'internal/menu/test-snapshot',
} as const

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
  if (endpoint === Endpoint.MenuTestSnapshot && reqMsg.method === 'POST') {
    writeJson<UiResponse>(200, await routeMenuTestSnapshot(), rspMsg)
    return
  }
  writeJson<ErrorRsp>(404, {error: 'not found', status: 404}, rspMsg)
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
