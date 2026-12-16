/**
 * Esegue lo snapshot di WarEra (giocatori + UM) e lo pubblica su un canale
 * Discord privato tramite Webhook, così l'app Devvit può leggerlo da
 * `discord.com` (Global Fetch Allowlist).
 *
 * Variabili d'ambiente:
 * - `DISCORD_WEBHOOK_URL`: obbligatoria se `DRY_RUN` non è `'1'`.
 * - `DRY_RUN=1`: non invia al webhook, stampa dimensione payload e anteprima.
 */

import {rejectReason, takeSnapshots} from '../src/server/snapshot.ts'
import {
  formatDamage,
  type LeaderboardKind,
  type Snapshot,
} from '../src/shared/leaderboard.ts'

const DISCORD_EMBED_DESC_LIMIT = 4096
const MAX_WEBHOOK_ATTEMPTS = 3

type WebhookPayload = {
  content: string
  embeds: Array<{title: string; description: string}>
}

function buildPayload(kind: LeaderboardKind, snap: Snapshot): WebhookPayload {
  const json = JSON.stringify(snap)
  if (json.length > DISCORD_EMBED_DESC_LIMIT) {
    throw new Error(
      `Payload ${kind} troppo grande per embed Discord (${json.length} > ${DISCORD_EMBED_DESC_LIMIT})`,
    )
  }
  return {
    content: `WARERA_SNAPSHOT ${kind} ${snap.week} ${snap.totalDamage}`,
    embeds: [{title: `${kind}:${snap.week}`, description: json}],
  }
}

async function postWebhook(
  webhookUrl: string,
  payload: WebhookPayload,
): Promise<void> {
  for (let attempt = 1; attempt <= MAX_WEBHOOK_ATTEMPTS; attempt++) {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
    })
    if (res.ok) return
    if (
      (res.status === 429 || res.status >= 500) &&
      attempt < MAX_WEBHOOK_ATTEMPTS
    ) {
      const retryAfter = Number(res.headers.get('retry-after') ?? 2)
      const waitMs = Math.max(1000, Math.ceil(retryAfter * 1000))
      console.warn(
        `Discord webhook HTTP ${res.status}, tentativo ${attempt}/${MAX_WEBHOOK_ATTEMPTS}, attendo ${waitMs}ms`,
      )
      await new Promise(resolve => setTimeout(resolve, waitMs))
      continue
    }
    throw new Error(`Discord webhook HTTP ${res.status}`)
  }
}

async function main(): Promise<void> {
  const dryRun = process.env.DRY_RUN === '1'
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL?.trim()
  if (!dryRun && !webhookUrl) {
    throw new Error('Variabile DISCORD_WEBHOOK_URL mancante')
  }

  const {players, mu} = await takeSnapshots()
  const finishedAt = new Date()

  const entries: Array<[LeaderboardKind, Snapshot]> = [
    ['players', players],
    ['mu', mu],
  ]

  for (const [kind, snap] of entries) {
    const problem = rejectReason(snap, finishedAt)
    if (problem) {
      throw new Error(`Snapshot ${kind} scartato: ${problem}`)
    }
  }

  const payloads = entries.map(([kind, snap]) => ({
    kind,
    snap,
    payload: buildPayload(kind, snap),
  }))

  for (const {kind, snap, payload} of payloads) {
    const top1 = snap.top10[0]
    const top1Label = top1
      ? `${top1.username} (${formatDamage(top1.damage)})`
      : '-'
    const descLen = payload.embeds[0]?.description.length ?? 0
    console.log(
      `[${kind}] week=${snap.week} scanned=${snap.usersScanned} total=${snap.totalDamage} top1=${top1Label} jsonBytes=${descLen}`,
    )
    if (!dryRun && webhookUrl) {
      await postWebhook(webhookUrl, payload)
    }
  }

  console.log(
    dryRun
      ? 'DRY_RUN=1 completato (nessun invio su Discord).'
      : 'Snapshot inviati su Discord.',
  )
}

await main()
