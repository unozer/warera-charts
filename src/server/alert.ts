import {context, reddit, settings} from '@devvit/web/server'

/** Nome dell'impostazione (devvit.json → settings.subreddit). */
export const ALERTS_ENABLED_SETTING = 'alertsEnabled'

export type AlertResult =
  | {ok: true; conversationId: string}
  | {ok: false; reason: 'disabled'}
  | {ok: false; reason: 'error'; error: string}

/**
 * Invia una notifica nella sezione Notifications della Modmail del subreddit
 * (impostazione `alertsEnabled`, attiva di default). Se disabilitata o se la
 * chiamata fallisce, l'avviso resta comunque nei log.
 */
export async function sendAlert(
  subject: string,
  text: string,
): Promise<AlertResult> {
  console.error(`AVVISO: ${subject} — ${text}`)
  try {
    const enabled =
      (await settings.get<boolean>(ALERTS_ENABLED_SETTING)) ?? true
    if (!enabled) return {ok: false, reason: 'disabled'}
    // createModNotification antepone "[notification] " (15 caratteri) al subject (max 100).
    const conversationId = await reddit.modMail.createModNotification({
      subredditId: context.subredditId,
      subject: `[warera-classifiche] ${subject}`.slice(0, 85),
      bodyMarkdown: text,
    })
    return {ok: true, conversationId}
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`invio avviso fallito: ${msg}`)
    return {ok: false, reason: 'error', error: msg}
  }
}
