import assert from 'node:assert/strict'
import {test} from 'node:test'
import {textFallback} from './publish.ts'
import {SAMPLE_MU_SNAPSHOT, SAMPLE_SNAPSHOT} from './sample.ts'

test('textFallback: tabella Markdown con variazione quando presente e 4 colonne senza snapshot precedente', () => {
  const [first, ...rest] = SAMPLE_SNAPSHOT.top10
  assert.ok(first)
  const snapWithDelta = {
    ...SAMPLE_SNAPSHOT,
    top10: [{...first, username: 'Evil|*Name_'}, ...rest],
  }
  const textWithDelta = textFallback(snapWithDelta)
  assert.match(textWithDelta, /07 - 13 Dicembre 2026/)
  assert.match(textWithDelta, /\| # \| Giocatore \| Nazione \| Danno \| Δ \|/)
  assert.match(
    textWithDelta,
    /\| 1 \| Evil\\\|\\\*Name\\_ \| 🇸🇮 SI \| 32\.47M \| = \|/,
  )
  assert.match(textWithDelta, /\| 2 \| Tayi \| 🇸🇮 SI \| 29\.67M \| ▲2 \|/)
  assert.match(textWithDelta, /\| 3 \| Rongo \| 🇮🇹 IT \| 27\.5M \| ▼1 \|/)
  assert.match(textWithDelta, /\| 4 \| Wells \| 🇸🇮 SI \| 25\.34M \| N \|/)
  assert.equal(
    textWithDelta.split('\n').filter(l => /^\| \d+ \|/.test(l)).length,
    10,
  )

  const snapNoDelta = {
    ...SAMPLE_SNAPSHOT,
    top10: SAMPLE_SNAPSHOT.top10.map(({rankDelta: _, ...p}) => p),
  }
  const textNoDelta = textFallback(snapNoDelta)
  assert.match(textNoDelta, /\| # \| Giocatore \| Nazione \| Danno \|$/m)
  assert.match(textNoDelta, /\| 1 \| Ventilatore \| 🇸🇮 SI \| 32\.47M \|$/m)

  const muText = textFallback(SAMPLE_MU_SNAPSHOT)
  assert.match(muText, /\*\*Top 10 danno settimanale UM\*\*/)
  assert.match(muText, /\| # \| Unità Militare \| Nazione \| Danno \| Δ \|/)
  assert.match(muText, /\| 1 \| Julian Alps Guard \| 🇸🇮 SI \| 418\.72M \| = \|/)
})
