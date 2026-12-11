import type {Snapshot} from '../shared/leaderboard.ts'

/**
 * Snapshot di esempio con dati reali del 2026-12-10 (da preview/data.json).
 * Serve a provare card e pubblicazione senza chiamare l'API WarEra.
 * `totalDamage` non è noto (la preview salva solo la Top 10) e vale 0.
 */
export const SAMPLE_SNAPSHOT: Snapshot = {
  capturedAt: '2026-12-10T18:02:26.564Z',
  week: '2026-W50',
  usersScanned: 309,
  totalDamage: 0,
  top10: [
    {
      id: '6969525d94c35f7bd58c7e5b',
      username: 'Ventilatore',
      avatarUrl:
        'https://media.warera.io/avatars/6969525d94c35f7bd58c7e5b-1768583246366-1jop18ev.jpg',
      countryCode: 'si',
      countryName: 'Slovenia',
      countryFlag: '🇸🇮',
      damage: 32470714,
      rankDelta: 0,
    },
    {
      id: '69ae88ea84786b5c772ef9a7',
      username: 'Tayi',
      avatarUrl:
        'https://media.warera.io/avatars/69ae88ea84786b5c772ef9a7-1796239744765-q7v2djov.png',
      countryCode: 'si',
      countryName: 'Slovenia',
      countryFlag: '🇸🇮',
      damage: 29669019,
      rankDelta: 2,
    },
    {
      id: '69df77a40e1f8588dc6a8081',
      username: 'Rongo',
      avatarUrl:
        'https://media.warera.io/avatars/69df77a40e1f8588dc6a8081-1785320790870-9p7uayk0.webp',
      countryCode: 'it',
      countryName: 'Italia',
      countryFlag: '🇮🇹',
      damage: 27499177,
      rankDelta: -1,
    },
    {
      id: '696951ebf8fa9f2c178a3a5c',
      username: 'Wells',
      avatarUrl:
        'https://media.warera.io/avatars/696951ebf8fa9f2c178a3a5c-1768583451971-xn5n3mt6.png',
      countryCode: 'si',
      countryName: 'Slovenia',
      countryFlag: '🇸🇮',
      damage: 25344014,
      rankDelta: 'new',
    },
    {
      id: '6a411c93acbed8c908b4c74a',
      username: 'AntonioGramish',
      avatarUrl:
        'https://media.warera.io/avatars/6a411c93acbed8c908b4c74a-1792848338127-fx4tqq8m.png',
      countryCode: 'si',
      countryName: 'Slovenia',
      countryFlag: '🇸🇮',
      damage: 24577562,
      rankDelta: 4,
    },
    {
      id: '69ce6f3724a65424203d7013',
      username: 'Palmiro_Togliatti',
      avatarUrl:
        'https://media.warera.io/avatars/69ce6f3724a65424203d7013-1796121645191-srknvss9.png',
      countryCode: 'si',
      countryName: 'Slovenia',
      countryFlag: '🇸🇮',
      damage: 24315378,
      rankDelta: -3,
    },
    {
      id: '6a65e9b725cc3dc563291f49',
      username: 'Alek_96',
      avatarUrl:
        'https://media.warera.io/avatars/6a65e9b725cc3dc563291f49-1785065087087-gvo5nanv.webp',
      countryCode: 'it',
      countryName: 'Italia',
      countryFlag: '🇮🇹',
      damage: 24157522,
      rankDelta: 0,
    },
    {
      id: '69d3bf008137730fe4345d1e',
      username: 'Gio_32_Warrior',
      avatarUrl:
        'https://media.warera.io/avatars/69d3bf008137730fe4345d1e-1788185120664-wnkccmgv.png',
      countryCode: 'si',
      countryName: 'Slovenia',
      countryFlag: '🇸🇮',
      damage: 23292765,
      rankDelta: 1,
    },
    {
      id: '69771149bb31638073c34dc3',
      username: 'Chaos_imo',
      avatarUrl:
        'https://media.warera.io/avatars/69771149bb31638073c34dc3-1771018091112-vgod2g3g.png',
      countryCode: 'si',
      countryName: 'Slovenia',
      countryFlag: '🇸🇮',
      damage: 23254360,
      rankDelta: 'new',
    },
    {
      id: '69d2ed249f38d300d59a2af1',
      username: 'frappa10',
      avatarUrl:
        'https://media.warera.io/avatars/69d2ed249f38d300d59a2af1-1793011708836-zc9zsqg5.webp',
      countryCode: 'it',
      countryName: 'Italia',
      countryFlag: '🇮🇹',
      damage: 22494882,
      rankDelta: -2,
    },
  ],
}
