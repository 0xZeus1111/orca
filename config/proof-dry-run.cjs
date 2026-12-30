// Temporary: runs the build's real afterSign hook on a downloaded app.
const config = require('./electron-builder.config.cjs')
if (!process.env.PROOF_DRY_RUN) {
  throw new Error('This script never talks to Apple.')
}
config
  .afterSign({
    appOutDir: process.argv[2],
    arch: { x64: 1, arm64: 3 }[process.arch],
    electronPlatformName: 'darwin',
    packager: { appInfo: { productFilename: 'Orca' } }
  })
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
