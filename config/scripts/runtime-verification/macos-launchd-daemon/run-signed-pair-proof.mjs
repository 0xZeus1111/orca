// Temporary: a real signed app and the daemon notarized with it, through the app's own install and launch code.
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'esbuild'
import { packDaemonJitAsset } from '../../desktop-build/daemon-jit-release-asset.mjs'

const [app, helperTar, version] = process.argv.slice(2)
const scratch = join(process.env.RUNNER_TEMP, 'signed-pair')
const assets = join(scratch, 'assets')
const run = (program, args, options = {}) =>
  execFileSync(program, args, { stdio: ['ignore', 'inherit', 'inherit'], ...options })
mkdirSync(assets, { recursive: true })
packDaemonJitAsset(helperTar, join(assets, 'good'))
// One changed byte string in the main program, repacked with matching checksums: only the signature can tell.
const altered = join(scratch, 'altered')
mkdirSync(altered)
run('/usr/bin/tar', ['-xf', helperTar, '-C', altered])
appendFileSync(join(altered, 'Orca Agents.app/Contents/MacOS/Orca Agents'), 'x')
run('/usr/bin/tar', [
  '--format',
  'ustar',
  '--no-xattrs',
  '--no-mac-metadata',
  '-cf',
  join(scratch, 'altered.tar'),
  '-C',
  altered,
  'Orca Agents.app'
])
packDaemonJitAsset(join(scratch, 'altered.tar'), join(assets, 'altered'))
const proof = join(scratch, 'proof.cjs')
await build({
  entryPoints: [join(import.meta.dirname, 'launchd-daemon-proof.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  external: ['electron'],
  outfile: proof,
  logLevel: 'error'
})
for (const phase of [
  'signed-trust',
  ...(version.includes('-hourly.') ? ['signed-opted-in'] : []),
  'signed-lifecycle'
]) {
  run(join(app, 'Contents/MacOS/Orca'), [proof, app, phase, join(scratch, `${phase}.json`)], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      ORCA_PROOF_ASSETS: assets,
      PROOF_VERSION: version
    }
  })
}
