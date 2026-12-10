import type {Snapshot} from './leaderboard.ts'

/** Endpoint chiamati dal client (webview del post). Sono pubblici: solo lettura. */
export const ApiEndpoint = {
  Leaderboard: 'api/leaderboard',
} as const

export type LeaderboardRsp = {snapshot: Snapshot}

export type ErrorRsp = {error: string; status: number}
