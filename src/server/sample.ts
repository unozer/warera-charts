import type {Snapshot} from '../shared/leaderboard.ts'

/**
 * Snapshot di esempio con dati reali del 2026-12-10 (da preview/data.json).
 * Serve a provare card e pubblicazione senza chiamare l'API WarEra.
 * `totalDamage` non è noto (la preview salva solo la Top 10) e vale 0.
 */
export const SAMPLE_SNAPSHOT: Snapshot = {
  kind: 'players',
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

/** Snapshot di esempio per le Unità Militari (dati reali del 2026-12-11). */
export const SAMPLE_MU_SNAPSHOT: Snapshot = {
  kind: 'mu',
  capturedAt: '2026-12-11T14:25:00.000Z',
  week: '2026-W50',
  usersScanned: 20,
  totalDamage: 2076195206,
  top10: [
    {
      id: '69d0089dabdcd354687f45cc',
      username: 'Julian Alps Guard',
      avatarUrl:
        'https://media.warera.io/avatars/mu/mu-69d0089dabdcd354687f45cc-1775245942701-aslqveqi.png',
      countryCode: 'si',
      countryName: 'Slovenia',
      countryFlag: '🇸🇮',
      damage: 418718429,
      rankDelta: 0,
    },
    {
      id: '6a4d72b6fe0f8ff3bec566e7',
      username: 'PRAETORIANS',
      avatarUrl:
        'https://media.warera.io/avatars/mu/mu-6a4d72b6fe0f8ff3bec566e7-1787160892952-k23km25m.png',
      countryCode: 'it',
      countryName: 'Italia',
      countryFlag: '🇮🇹',
      damage: 378519351,
      rankDelta: 2,
    },
    {
      id: '69e7b760f9474bb158eb2952',
      username: 'Astartes',
      avatarUrl:
        'https://media.warera.io/avatars/mu/mu-69e7b760f9474bb158eb2952-1787693111121-97al7bj8.png',
      countryCode: 'it',
      countryName: 'Italia',
      countryFlag: '🇮🇹',
      damage: 285803487,
      rankDelta: -1,
    },
    {
      id: '6a63a8d30eec697c8d40bfcf',
      username: 'Brigata Okami',
      avatarUrl:
        'https://media.warera.io/avatars/mu/mu-6a63a8d30eec697c8d40bfcf-1785084327973-9e25e9jf.png',
      countryCode: 'it',
      countryName: 'Italia',
      countryFlag: '🇮🇹',
      damage: 166104817,
      rankDelta: 'new',
    },
    {
      id: '69f9bcd3b245fa3c49bb338f',
      username: 'Legio Gemini',
      avatarUrl:
        'https://media.warera.io/avatars/mu/mu-69f9bcd3b245fa3c49bb338f-1777974698919-86q2beg5.png',
      countryCode: 'it',
      countryName: 'Italia',
      countryFlag: '🇮🇹',
      damage: 147967801,
      rankDelta: 3,
    },
    {
      id: '69de83ed0e1f8588dc487d4b',
      username: 'Legio VI Arditi',
      avatarUrl:
        'https://media.warera.io/avatars/mu/mu-69de83ed0e1f8588dc487d4b-1785004107031-t34wkhu1.png',
      countryCode: 'it',
      countryName: 'Italia',
      countryFlag: '🇮🇹',
      damage: 134761927,
      rankDelta: -2,
    },
    {
      id: '6a00f61892e353276d7c6f34',
      username: 'Legione dei Randagi',
      avatarUrl:
        'https://media.warera.io/avatars/mu/mu-6a00f61892e353276d7c6f34-1792878402625-8hsy8wex.jpg',
      countryCode: 'it',
      countryName: 'Italia',
      countryFlag: '🇮🇹',
      damage: 123843259,
      rankDelta: 0,
    },
    {
      id: '6886502bdb293829ac2d83ff',
      username: 'Legio I Minervia',
      avatarUrl:
        'https://media.warera.io/avatars/mu/mu-6886502bdb293829ac2d83ff-1783961626043-wpqizpn8.png',
      countryCode: 'it',
      countryName: 'Italia',
      countryFlag: '🇮🇹',
      damage: 80204239,
      rankDelta: 1,
    },
    {
      id: '69e1e02e8515e0b071741bf6',
      username: 'The Pink Yaks',
      avatarUrl:
        'https://media.warera.io/avatars/mu/mu-69e1e02e8515e0b071741bf6-1776519909896-dmddqx00.png',
      countryCode: 'mn',
      countryName: 'Mongolia',
      countryFlag: '🇲🇳',
      damage: 59085608,
      rankDelta: 'new',
    },
    {
      id: '69bb39bbd079dc7ca5d47276',
      username: 'Legio VI Ferrata',
      avatarUrl:
        'https://media.warera.io/avatars/mu/mu-69bb39bbd079dc7ca5d47276-1783925365955-a9pfi2cg.png',
      countryCode: 'it',
      countryName: 'Italia',
      countryFlag: '🇮🇹',
      damage: 41590722,
      rankDelta: -1,
    },
  ],
}
