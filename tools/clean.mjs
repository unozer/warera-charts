// Rimuove gli output di build (multipiattaforma: Windows non ha `rm`).
import {readdirSync, rmSync} from 'node:fs'
import {join} from 'node:path'

rmSync('dist', {recursive: true, force: true})
for (const name of readdirSync('public'))
  if (/\.js(\.map)?$/.test(name)) rmSync(join('public', name), {force: true})
