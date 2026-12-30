// Temporary proof code: lets an adhoc build stand in for an hourly.
const { execFileSync } = require('node:child_process')
const { copyFileSync, existsSync, writeFileSync } = require('node:fs')
const { dirname, join } = require('node:path')
const jitHost = require('./scripts/macos/terminal-host-bundle/macos-daemon-jit-host-bundle.cjs')
const {
  appleTools
} = require('./scripts/macos/terminal-host-bundle/hourly-mac-daemon-notarization.cjs')

const outDir = join(__dirname, '../.build/hourly-mac-daemon')
const runtimePath = join(__dirname, '../.build/proof-daemon/orca-daemon-runtime')
const isDryRun = Boolean(process.env.PROOF_DRY_RUN)

function prepare() {
  if (existsSync(join(outDir, 'attempted'))) {
    throw new Error('[proof] The pair failed before. Refusing to ship the app alone.')
  }
  process.env.ORCA_HOURLY_MAC_DAEMON_OUT = outDir
  process.env.ORCA_HOURLY_MAC_DAEMON_RUNTIME = runtimePath
}

function compile() {
  execFileSync(
    process.execPath,
    [
      '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON',
      join(__dirname, 'scripts/desktop-build/build-daemon-jit-runtime.mjs'),
      '--app-version',
      process.env.ORCA_ADHOC_BUILD_VERSION,
      '--out-dir',
      dirname(runtimePath)
    ],
    {
      stdio: 'inherit',
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        TMPDIR: process.env.TMPDIR,
        ORCAD_BUN_EXECUTABLE: join(process.env.RUNNER_TEMP, 'orca-bun-aot-1.5.0/package/bin/bun')
      }
    }
  )
}

const cdHash = (path) =>
  /^CDHash=(\w+)$/m.exec(
    execFileSync('/bin/sh', ['-c', 'codesign -dvvv "$1" 2>&1', 'sh', path], { encoding: 'utf8' })
  )?.[1]

const answerFile = (arch) =>
  join(process.env.RUNNER_TEMP, `bun-aot-runtime/orca-runtime-proof-notary-${arch}.json`)

/** Logs what is submitted, and keeps Apple's own list of the code hashes it accepted. */
function overrides(arch) {
  const submitted = () => ({
    app: cdHash(join(outDir, 'together/Orca.app')),
    daemon: cdHash(join(outDir, 'together/Orca Agents.app'))
  })
  const tools = {
    ...appleTools,
    async submit(archive, credentials) {
      const hashes = submitted()
      console.log(`[proof] submitted ${JSON.stringify(hashes)} at ${new Date().toISOString()}`)
      const answer = isDryRun
        ? {
            id: 'stand-in',
            status: process.env.PROOF_DRY_RUN === 'accept' ? 'Accepted' : 'Invalid'
          }
        : await appleTools.submit(archive, credentials)
      console.log(`[proof] answer ${JSON.stringify(answer)} at ${new Date().toISOString()}`)
      let log = null
      try {
        log = isDryRun
          ? { ticketContents: [] }
          : JSON.parse(
              execFileSync(
                '/usr/bin/xcrun',
                [
                  'notarytool',
                  'log',
                  answer.id,
                  '--apple-id',
                  credentials.appleId,
                  '--password',
                  credentials.appleIdPassword,
                  '--team-id',
                  credentials.teamId
                ],
                {
                  encoding: 'utf8',
                  stdio: ['ignore', 'pipe', 'ignore'],
                  maxBuffer: 64 * 1024 * 1024
                }
              )
            )
      } catch {
        console.log('[proof] Apple gave no log')
      }
      writeFileSync(answerFile(arch), JSON.stringify({ submitted: hashes, answer, log }))
      return answer
    },
    ...(isDryRun ? { staple: async () => {}, verifyNotarized: async () => {} } : {})
  }
  return {
    tools,
    ...(isDryRun
      ? {
          notarizeApp: async () => console.log('[proof] the app would be notarized alone'),
          host: { ...jitHost, verifyMacDaemonJitHost: () => {} }
        }
      : {})
  }
}

function publish(together, arch) {
  if (!together) {
    throw new Error('[proof] The pair fell back to the app alone.')
  }
  copyFileSync(
    join(outDir, 'helper.tar'),
    join(process.env.RUNNER_TEMP, `bun-aot-runtime/orca-runtime-proof-helper-${arch}.tar`)
  )
  console.log('[proof] daemon staged for the release')
}

module.exports = { compile, overrides, prepare, publish }
