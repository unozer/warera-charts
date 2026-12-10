import assert from 'node:assert/strict'
import {test} from 'node:test'
import {textFallback} from './publish.ts'
import {SAMPLE_SNAPSHOT} from './sample.ts'

test('textFallback: tabella Markdown con settimana, danni formattati e nomi con escape', () => {
  const [first, ...rest] = SAMPLE_SNAPSHOT.top10
  assert.ok(first)
  const snap = {
    ...SAMPLE_SNAPSHOT,
    top10: [{...first, username: 'Evil|*Name_'}, ...rest],
  }
  const text = textFallback(snap)
  assert.match(text, /07 - 13 Dicembre 2026/)
  assert.match(text, /\| 1 \| Evil\\\|\\\*Name\\_ \| 🇸🇮 SI \| 32.47M \|/)
  assert.equal(text.split('\n').filter(l => /^\| \d+ \|/.test(l)).length, 10)
})
