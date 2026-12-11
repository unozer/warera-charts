import {ApiEndpoint, type LeaderboardRsp} from '../shared/api.ts'
import {
  COUNTRIES,
  cardTitle,
  formatDamage,
  formatRankDelta,
  formatWeekRange,
  type RankDelta,
  type RankedPlayer,
  type Snapshot,
} from '../shared/leaderboard.ts'

const MEDALS = ['🥇', '🥈', '🥉'] as const

/** Crea un elemento. I testi passano da textContent: niente HTML iniettabile. */
function el(
  tag: string,
  className: string,
  text?: string,
  attrs: Record<string, string> = {},
): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v)
  return node
}

function avatarFallback(username: string): HTMLElement {
  return el('div', 'avatar avatar-fallback', username.slice(0, 1).toUpperCase())
}

function avatar(p: RankedPlayer): HTMLElement {
  if (!p.avatarUrl.startsWith('https://')) return avatarFallback(p.username)
  const img = el('img', 'avatar', undefined, {
    src: p.avatarUrl,
    alt: p.username,
    referrerpolicy: 'no-referrer',
  })
  // Se la webview blocca le immagini esterne, mostra l'iniziale.
  img.addEventListener('error', () =>
    img.replaceWith(avatarFallback(p.username)),
  )
  return img
}

function deltaBadge(delta: RankDelta): HTMLElement {
  const [cls, title] =
    delta === 'new'
      ? ['delta-new', 'Nuovo ingresso in Top 10']
      : delta === 0
        ? ['delta-same', 'Stessa posizione della settimana scorsa']
        : delta > 0
          ? [
              'delta-up',
              `Salito di ${delta} ${delta === 1 ? 'posizione' : 'posizioni'}`,
            ]
          : [
              'delta-down',
              `Sceso di ${Math.abs(delta)} ${Math.abs(delta) === 1 ? 'posizione' : 'posizioni'}`,
            ]
  return el('span', `delta ${cls}`, formatRankDelta(delta), {title})
}

const FLAG_CODES = new Set(COUNTRIES.map(c => c.code))

/**
 * Bandiera come immagine inclusa nell'app (public/flags/): Windows non ha le
 * emoji delle bandiere e mostrerebbe le lettere. Nazione sconosciuta: emoji.
 */
function flag(code: string, emoji: string): HTMLElement {
  if (!FLAG_CODES.has(code)) return el('span', 'flag-emoji', emoji)
  return el('img', 'flag', undefined, {src: `flags/${code}.svg`, alt: ''})
}

function row(p: RankedPlayer, index: number): HTMLElement {
  const rank = index + 1
  const node = el('div', `row ${rank <= 3 ? `rank-${rank}` : 'rank-other'}`)

  const left = el('div', 'row-left')
  left.append(el('span', 'pos', MEDALS[index] ?? String(rank)), avatar(p))
  const info = el('div', 'player-info')
  const tag = el('span', 'country-tag', undefined, {title: p.countryName})
  tag.append(flag(p.countryCode, p.countryFlag))
  info.append(el('span', 'username', p.username, {title: p.username}), tag)
  left.append(info)

  const right = el('div', 'row-right')
  right.append(
    el('span', 'score', formatDamage(p.damage), {
      title: `${Math.round(p.damage).toLocaleString('en-US')} dmg`,
    }),
  )
  if (p.rankDelta !== undefined) right.append(deltaBadge(p.rankDelta))

  node.append(left, right)
  return node
}

function render(snapshot: Snapshot): void {
  const title = document.getElementById('title')
  const nations = document.getElementById('nations')
  const weekRange = document.getElementById('week-range')
  const list = document.getElementById('list')
  if (!nations || !weekRange || !list) return
  if (title) title.textContent = cardTitle(snapshot.kind)
  nations.replaceChildren(
    ...COUNTRIES.flatMap((c, i) => [
      ...(i > 0 ? [document.createTextNode(' · ')] : []),
      flag(c.code, c.flag),
      document.createTextNode(` ${c.name}`),
    ]),
  )
  weekRange.textContent = formatWeekRange(new Date(snapshot.capturedAt))
  list.style.setProperty('--rows', String(Math.max(1, snapshot.top10.length)))
  list.replaceChildren(...snapshot.top10.map(row))
}

/** Riduzione massima del font per i nomi lunghi, poi ellissi. */
const MIN_NAME_SCALE = 0.7

/**
 * Nomi lunghi: riduce il font del singolo nome finché entra (fino al 70%),
 * oltre resta l'ellissi e il nome completo è nel tooltip. Gli altri nomi
 * mantengono la dimensione normale.
 */
function fitUsernames(): void {
  for (const node of document.querySelectorAll<HTMLElement>('.username')) {
    node.style.fontSize = ''
    const base = Number.parseFloat(getComputedStyle(node).fontSize)
    let size = base
    while (
      node.scrollWidth > node.clientWidth &&
      size > base * MIN_NAME_SCALE
    ) {
      size = Math.max(base * MIN_NAME_SCALE, size - 0.5)
      node.style.fontSize = `${size}px`
    }
  }
}

let fitScheduled = false
function scheduleFit(): void {
  if (fitScheduled) return
  fitScheduled = true
  requestAnimationFrame(() => {
    fitScheduled = false
    fitUsernames()
  })
}

function showStatus(text: string): void {
  document.getElementById('list')?.replaceChildren(el('div', 'status', text))
}

async function init(): Promise<void> {
  try {
    const rsp = await fetch(`/${ApiEndpoint.Leaderboard}`, {
      headers: {Accept: 'application/json'},
    })
    if (!rsp.ok) {
      showStatus(
        rsp.status === 404
          ? 'Classifica non disponibile.'
          : `Errore ${rsp.status}`,
      )
      return
    }
    render(((await rsp.json()) as LeaderboardRsp).snapshot)
    scheduleFit()
    // Ricalcola quando il post cambia dimensione o i font finiscono di caricarsi.
    window.addEventListener('resize', scheduleFit)
    void document.fonts.ready.then(scheduleFit)
  } catch (err) {
    console.error(err)
    showStatus('Errore di caricamento.')
  }
}

void init()
