// SCRATCH, CI only: HOURLY-RULE.txt. hourly-app.mjs <node|bun> <updater|hand>
import { readFileSync, rmSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'
import {
  grant,
  privacyRows
} from '../../config/scripts/runtime-verification/macos-launchd-daemon/macos-privacy-states.mjs'
import { dump } from './inside.mjs'
import * as m from './mac-app.mjs'
const { LAB, UD, WORK, say, verdict, sh, until, alive, terms, file, got } = m
const { OLD, NEW } = process.env
const markers = () => sh(`ls "${UD}/runtime/bun-aot-failures" 2>/dev/null`)
const shells = () => Object.values(terms).map((x) => x.pid)
const project = () => m.cli(['repo', 'add', '--path', WORK, '--json'])
async function on(runtime, why) {
  const d = await m.only(runtime)
  verdict(d.runtime === runtime, `${why}: the daemon runs on ${runtime}`, JSON.stringify(d))
  return d
}
const unmarked = (why) => verdict(!markers(), `${why}: no marker`, markers() || 'none')
const N = 12
async function lines(why, wanted) {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9333')
  const held = {}
  try {
    const p = browser
      .contexts()[0]
      .pages()
      .find((x) => !/devtools/.test(x.url()))
    const list = m.cli(['terminal', 'list', '--json']).result?.terminals ?? []
    let last = `${list.length} listed`
    for (const { handle } of list) {
      m.cli(['terminal', 'switch', '--terminal', handle, '--json'])
      await delay(2000)
      const text = await until(
        () =>
          dump(p).then(
            (d) => d.lines.map((l) => l[0]).join('\n'),
            (e) => ((last = e.message), null)
          ),
        15_000
      )
      const rows = [...(text ?? '').matchAll(/T(\d+) row (\d+);/g)]
      if (rows.length) {
        held[rows[0][1]] = new Set(rows.map((r) => r[2])).size
      }
    }
    if (Object.keys(held).length < N) {
      say(`${why}: read ${Object.keys(held).length} of ${N}, last trouble: ${last}`)
    }
  } finally {
    await browser.close()
  }
  const all = Object.values(held)
  const short = all.filter((x) => x < 4900).length
  const text = `${all.length} terminals, ${short} short: ${JSON.stringify(held)}`
  if (wanted) {
    verdict(
      all.length === N && short === 0,
      `${why}: all ${N} terminals have their full scrollback`,
      text
    )
  } else {
    say(`${why}: ${text}`)
  }
}
async function closeAll() {
  const list = () => m.cli(['terminal', 'list', '--json']).result?.terminals ?? []
  for (const { handle } of list()) {
    m.cli(['terminal', 'close', '--terminal', handle, '--json'])
  }
  await delay(3000)
  say(`terminals after closing them all: ${list().length}`)
}
/** HOURLY-RULE.txt. OLD on `kind`; the update comes from the app's own updater, or by hand. */
async function hourly(kind, byHand) {
  const shown = { ORCA_BACKGROUND_LAUNCH: '' }
  const who = `${kind}${byHand ? ', app replaced by hand' : ', updated inside Orca'}`
  const version = (pid) =>
    /--app-version (\S+)/.exec(sh(`/bin/ps -ww -o command= -p ${pid}`))?.[1] ?? '?'
  const row = () =>
    m.daemons().map((d) => ({ ...d, version: version(d.pid).replace(/.*hourly\./, '') }))
  m.serveHelper('')
  m.forget()
  await m.stopEverything()
  m.install(OLD)
  grant(LAB, m.APP)
  const rights = JSON.stringify(privacyRows())
  const since = sh(`date '+%Y-%m-%d %H:%M:%S'`)
  await m.profile()
  await m.open(shown)
  project()
  await m.term('first')
  await m.download()
  if (kind === 'bun') {
    m.forget()
    await m.restart()
  }
  for (let i = 0; i < N; i++) {
    await m.term(`t${i}`)
    await m.type(`t${i}`, `clear; seq -f "T${i} row %g;" 1 8000`)
  }
  const old = await on(kind, `${who}: before the update`)
  await delay(5000)
  await lines(`${who}: before the update`, true)
  const access = async (tag) => {
    const f = `access-${tag}`
    rmSync(file(f), { force: true })
    await m.type(
      't1',
      `ls ~/Desktop >/dev/null 2>&1; D=$?; ls ~/Documents >/dev/null 2>&1; echo desktop $D documents $? > ${file(f)}`
    )
    return (await until(() => got(f), 30_000)) || 'no answer'
  }
  const accessBefore = await access('before')
  await m.type('t0', `for i in $(seq 1 100000); do echo $i > ${file('tick')}; sleep 1; done`)
  const loop = terms.t0
  delete terms.t0
  await delay(3000)
  let n = 0
  const every = async (why) => {
    await delay(5000)
    say(`SERVICE ${JSON.stringify({ who, why, now: row() })}`)
    await m.same(why)
    const t = Number(got('tick'))
    await delay(4000)
    verdict(
      alive(loop.pid) && Number(got('tick')) > t,
      `${why}: a running loop goes on`,
      `${t} then ${got('tick')}`
    )
    await lines(why, true)
    const d = row()
    verdict(d.length === 1, `${why}: exactly one terminal service`, JSON.stringify(d))
    if (d.length === 1) {
      await m.identity(d[0], why)
    }
    const a = await access(`${n++}`)
    verdict(
      a === accessBefore,
      `${why}: a terminal reaches the same folders as before`,
      `${accessBefore}; ${a}`
    )
    say(
      `SERVICE ${JSON.stringify({ who, why, runtime: d[0]?.runtime, version: d[0]?.version, moved: d[0]?.pid !== old.pid })}`
    )
    return d[0]
  }
  if (byHand) {
    await m.quit()
    m.install(NEW)
  } else {
    const status = async () =>
      JSON.stringify((await m.page('window.api.updater.getStatus()')).value ?? {})
    await m.page(`window.api.updater.check({ channel: 'hourly', targetTag: 'v${NEW}' })`)
    let s = await until(
      async () => {
        const x = await status()
        return /available|downloaded|error/.test(x) && !/checking/.test(x) && x
      },
      120_000,
      2000
    )
    if (!verdict(s?.includes(NEW) && !/error/.test(s), `${OLD} offers ${NEW}`, s)) {
      return
    }
    const t = Date.now()
    await m.page('window.api.updater.download()')
    const isReady = () => m.ready().some((r) => readFileSync(r, 'utf8').startsWith(NEW))
    let fetched = 0
    s = await until(
      async () => {
        if (!fetched && isReady()) {
          fetched = Date.now() - t
        }
        const x = await status()
        return /"downloaded"|error/.test(x) && x
      },
      1_200_000,
      2000
    )
    if (!verdict(/"downloaded"/.test(s ?? ''), 'the update is downloaded', s)) {
      return
    }
    say(
      `TIMING app update downloaded after ${Math.round((Date.now() - t) / 1000)} s; its daemon was ready ${fetched ? `after ${Math.round(fetched / 1000)} s` : 'NOT YET'}`
    )
    verdict(
      await until(isReady, 180_000, 1000),
      'the daemon of the new version is installed before the restart'
    )
    const before = m.appPid()
    say('install:', JSON.stringify(await m.page('window.api.updater.quitAndInstall()', 60_000)))
    if (
      !verdict(
        await until(
          () =>
            sh(`/usr/bin/defaults read ${m.APP}/Contents/Info CFBundleShortVersionString`) === NEW,
          300_000,
          1000
        ),
        `the app replaced itself with ${NEW}`
      )
    ) {
      return
    }
    await until(() => !alive(before), 60_000)
    await delay(15_000)
    if (m.appPid()) {
      await until(() => m.cli(['worktree', 'list', '--json'], 20_000).ok, 120_000, 1000)
      await delay(10_000)
      say(`SERVICE ${JSON.stringify({ who, why: 'start 1, Orca reopened itself', now: row() })}`)
      await m.quit()
    } else {
      say('it did not reopen by itself (started by a launchd job here); the next start is start 1')
    }
  }
  await m.open(shown)
  const first = await every(`${who}: next start`)
  if (!byHand) {
    verdict(
      first?.runtime === 'bun' && first.version === NEW.replace(/.*hourly\./, ''),
      `${who}: as expected, the new version's Bun service has the terminals`,
      JSON.stringify(first)
    )
  } else {
    await until(() => m.ready().some((r) => readFileSync(r, 'utf8').startsWith(NEW)), 240_000, 1000)
    await delay(30_000)
  }
  await delay(8000)
  await m.quit()
  await m.open(shown)
  await every(`${who}: one start later`)
  unmarked(who)
  const now = JSON.stringify(privacyRows())
  verdict(
    now === rights,
    `${who}: the permission rows are unchanged`,
    now === rights ? `${JSON.parse(now).length} rows` : now
  )
  const asked = sh(
    `sudo /usr/bin/log show --style compact --start '${since}' --predicate 'process == "tccd" AND eventMessage CONTAINS "AUTHREQ_PROMPTING"' 2>/dev/null | grep -i orca`
  )
  verdict(!asked, `${who}: macOS asked for no permission`, asked || 'none')
  const all = [...shells(), loop.pid]
  await closeAll()
  await m.quit()
  const rest = () =>
    sh(
      `/bin/ps axww -o pid=,args= | grep -F -e '${m.APP}/' -e '${UD}/' | grep -v -e grep -e '/bin/sh'`
    )
  const t = Date.now()
  await until(() => !rest() && !all.some(alive), 420_000, 3000)
  verdict(
    !rest() && !all.some(alive),
    `${who}: no process or service is left after everything is closed`,
    `${Math.round((Date.now() - t) / 1000)} s ${rest().slice(0, 500)}`
  )
}

const [kind, how] = process.argv.slice(2)
say(
  `#### hourly ${kind} ${how}, ${OLD} to ${NEW} on macOS ${sh('sw_vers -productVersion')} ${process.arch}`
)
try {
  await hourly(kind, how === 'hand')
} catch (e) {
  verdict(false, `${kind} ${how} ended early`, e.stack)
}
await m.stopEverything()
sh(`cp -R "${UD}/logs" "${LAB}/logs-${kind}-${how}" 2>/dev/null`)
say(`hourly ${kind} ${how}: ${m.failures() ? `${m.failures()} FAILED` : 'all passed'}`)
process.exit(m.failures() ? 1 : 0)
