// Build continua di client e server in parallelo (usato da `devvit playtest`).
// Multipiattaforma: Windows non ha `sh` nel PATH di npm.
import {spawn} from 'node:child_process'

const children = ['build:client', 'build:server'].map(script =>
  // Comando unico (nessun argomento da concatenare): evita l'avviso DEP0190 di Node.
  spawn(`npm run ${script} -- --watch=forever`, {
    shell: true,
    stdio: 'inherit',
  }),
)
const stop = () => {
  for (const child of children) child.kill()
  process.exit()
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
for (const child of children)
  child.on('exit', code => {
    if (code) stop()
  })
