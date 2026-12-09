import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const files = readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.mjs') && f !== 'all.mjs').sort()
let failed = 0
for (const file of files) {
  const result = spawnSync(process.execPath, [new URL(file, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')], { encoding: 'utf8' })
  const ok = result.status === 0
  if (!ok) failed += 1
  console.log((ok ? 'PASS ' : 'FAIL ') + file)
  if (!ok) console.log((result.stdout || '') + (result.stderr || ''))
}
if (failed > 0) { console.log(failed + ' failed'); process.exit(1) }
console.log('all ' + files.length + ' checks passed')
