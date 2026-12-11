import {reddit, settings} from '@devvit/web/server'

/** Nome dell'impostazione (devvit.json → settings.subreddit). */
export const ALERT_USER_SETTING = 'alertUser'

export type AlertResult =
  | {ok: true; to: string}
  | {ok: false; reason: 'disabled'}
  | {ok: false; reason: 'error'; error: string}

/**
 * Avvisa una sola persona (impostazione `alertUser`, default u/unozer) con un
 * messaggio privato dall'account dell'app. Mai a tutti i mod. Se l'invio
 * fallisce o l'utente non è impostato, l'avviso resta solo nei log.
 */
export async function sendAlert(
  subject: string,
  text: string,
): Promise<AlertResult> {
  console.error(`AVVISO: ${subject} — ${text}`)
  try {
    const to = (await settings.get<string>(ALERT_USER_SETTING))
      ?.trim()
      .replace(/^\/?u\//, '')
    if (!to) return {ok: false, reason: 'disabled'}
    await reddit.sendPrivateMessage({
      to,
      subject: `[warera-classifiche] ${subject}`.slice(0, 100),
      text,
    })
    return {ok: true, to}
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error(`invio avviso fallito: ${msg}`)
    return {ok: false, reason: 'error', error: msg}
  }
}
