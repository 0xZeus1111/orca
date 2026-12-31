// SCRATCH, CI only: HOURLY-RULE.txt. hourly-app.mjs <node|bun> <updater|hand|chat>
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { connect } from 'node:net'
import { join } from 'node:path'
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
/** The service lists the login process above each shell. */
const above = (name) => Number(got(name).split(' ')[1])
const project = () => m.cli(['repo', 'add', '--path', WORK, '--json'])
async function on(runtime, why) {
  const d = await m.only(runtime)
  verdict(d.runtime === runtime, `${why}: the daemon runs on ${runtime}`, JSON.stringify(d))
  return d
}
const unmarked = (why) => verdict(!markers(), `${why}: no marker`, markers() || 'none')
const N = 12
/** How many rows are held, in order, with none missing or doubled, up to `last`; 0 if any is. */
const unbroken = (rows, last) =>
  rows.at(-1) === last && rows.every((x, i) => i === 0 || x === rows[i - 1] + 1) ? rows.length : 0
async function lines(why, wanted) {
  let loopRows = null
  const written = Number(got('tick'))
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
        held[rows[0][1]] = unbroken(
          rows.map((r) => Number(r[2])),
          8000
        )
      }
      const ticks = [...(text ?? '').matchAll(/LOOP (\d+);/g)].map((r) => Number(r[1]))
      if (ticks.length) {
        loopRows = { held: unbroken(ticks, ticks.at(-1)), from: ticks[0], to: ticks.at(-1) }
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
  if (written) {
    verdict(
      loopRows?.held > 0 &&
        loopRows.to >= written &&
        (loopRows.from === 1 || loopRows.held >= 4900),
      `${why}: the loop's output has every line, also those printed during the update`,
      `${JSON.stringify(loopRows)}, ${written} written before reading`
    )
  }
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
/** Asks every service of this profile what it holds; `then` may use its connection. */
async function services(then) {
  const dir = join(UD, 'daemon')
  const found = []
  for (const f of readdirSync(dir)) {
    const v = Number(/^daemon-v(\d+)\.token$/.exec(f)?.[1])
    const path = join(dir, `daemon-v${v}.sock`)
    if (!v || !existsSync(path)) {
      continue
    }
    const token = readFileSync(join(dir, f), 'utf8').trim()
    const links = []
    try {
      const link = (role) =>
        new Promise((ok, no) => {
          const s = connect({ path })
          links.push(s)
          let text = ''
          s.setTimeout(30_000, () => no(new Error('no hello')))
          s.on('error', no)
          s.on('data', (b) => {
            text += b
            for (let i; (i = text.indexOf('\n')) >= 0; text = text.slice(i + 1)) {
              const line = JSON.parse(text.slice(0, i))
              if (line.type === 'hello') {
                ok([s, line])
              } else {
                s.emit('answer', line)
              }
            }
          })
          s.write(
            `${JSON.stringify({ type: 'hello', version: v, token, clientId: 'lab', role })}\n`
          )
        })
      const [control, hello] = await link('control')
      // Without it the service answers no question about chats.
      await link('stream')
      let n = 0
      const ask = (type, payload) =>
        new Promise((ok) => {
          const id = `lab-${n++}`
          const hear = (x) => x.id === id && (control.off('answer', hear), ok(x.payload ?? x))
          control.on('answer', hear)
          setTimeout(() => ok({ error: 'no answer' }), 30_000)
          control.write(`${JSON.stringify({ id, type, payload })}\n`)
        })
      const list = await ask('listSessions')
      const chatList = await ask('relayList', {})
      const relays = chatList.relays ?? []
      found.push({
        v,
        pid: hello.daemonIdentity?.pid,
        shells: (list.sessions ?? []).filter((x) => x.isAlive).map((x) => x.pid),
        relays: relays.map((x) => ({ id: x.relayId, pid: x.pid, ended: Boolean(x.exit) })),
        ...((!list.sessions || !chatList.relays) && { error: JSON.stringify([list, chatList]) })
      })
      await then?.(ask, found.at(-1))
    } catch (e) {
      found.push({ v, error: e.message })
    } finally {
      links.forEach((l) => l.destroy())
    }
  }
  return found
}
/** Two stand-in chats, started as the app starts an agent: one stays, one has just ended. */
async function chats() {
  const owner = sh(`find "${m.APP}" -name orca-provider-exec -type f | head -1`)
  const pids = {}
  await services(async (ask) => {
    for (const [name, script] of [
      ['running', 'echo hello; exec /bin/cat'],
      ['ended', 'echo hello; sleep 8']
    ]) {
      const spec = {
        command: '/bin/sh',
        args: ['-c', script],
        cwd: m.HOME,
        env: { PATH: '/usr/bin:/bin' },
        ownerExecutable: owner
      }
      const a = await ask('relaySpawn', { spec, chatKey: `lab-${name}`, agent: 'lab' })
      say(`chat ${name}:`, JSON.stringify(a).slice(0, 300))
      pids[name] = a.pid
      // Read once: a chat nobody ever read ends after a minute.
      await ask('relayAttach', { relayId: a.relayId, fromSeq: 0 })
    }
  })
  await delay(15_000)
  const now = (await services())[0]
  verdict(
    alive(pids.running) &&
      !alive(pids.ended) &&
      now?.relays.length === 2 &&
      now.relays.filter((x) => x.ended).length === 1,
    'the old service holds one running chat and one that just ended',
    JSON.stringify(now?.relays)
  )
  return pids.running
}
/** HOURLY-RULE.txt. OLD on `kind`; the update comes from the app's own updater, or by hand. */
async function hourly(kind, how) {
  const byHand = how === 'hand'
  const channel = (v) => (v.includes('-hourly.') ? 'hourly' : 'stable')
  const prefetched = kind === 'bun' && channel(OLD) === channel(NEW) && !byHand
  const shown = { ORCA_BACKGROUND_LAUNCH: '' }
  const who = `${kind}${byHand ? ', app replaced by hand' : ', updated inside Orca'}${how === 'chat' ? ', chats' : ''}`
  const version = (pid) =>
    /--app-version (\S+)/.exec(sh(`/bin/ps -ww -o command= -p ${pid}`))?.[1] ?? '?'
  const row = () =>
    m.daemons().map((d) => ({ ...d, version: version(d.pid).replace(/.*hourly\./, '') }))
  m.serveHelper('')
  m.forget()
  rmSync(file('tick'), { force: true })
  await m.stopEverything()
  m.install(OLD)
  grant(LAB, m.APP)
  const rights = JSON.stringify(privacyRows())
  const since = sh(`date '+%Y-%m-%d %H:%M:%S'`)
  // Nothing may replace either version in the middle of a row; the update itself is asked for below.
  await m.profile({
    experimentalBunAotRuntime: kind === 'bun' ? true : undefined,
    automaticUpdateMode: 'notify',
    automaticUpdates: false
  })
  await m.open(shown)
  project()
  await m.term('first')
  if (kind === 'bun') {
    await m.download()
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
  await m.term('loop')
  rmSync(file('tick'), { force: true })
  await m.type(
    'loop',
    `clear; for i in $(seq 1 100000); do echo "LOOP $i;"; echo $i > ${file('tick')}; sleep 0.5; done`
  )
  const loop = terms.loop
  delete terms.loop
  await delay(3000)
  say('services before the update:', JSON.stringify(await services()))
  const chat = how === 'chat' ? await chats() : 0
  let service = null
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
    // The service with the terminals, and beside it only one that still has a chat.
    let d, held
    await until(
      async () => {
        d = row()
        held = await services()
        return (
          held.filter((x) => x.shells?.length).length === 1 &&
          d.every((x) => held.some((h) => h.pid === x.pid && (h.shells.length || h.relays.length)))
        )
      },
      60_000,
      3000
    )
    const home = held.filter((x) => x.shells?.length)
    const beside = d.filter((x) => x.pid !== home[0]?.pid)
    const wantedShells = [...Object.keys(terms), 'loop'].map(above)
    verdict(
      home.length === 1 && wantedShells.every((p) => home[0].shells.includes(p)),
      `${why}: one service has all the terminals`,
      JSON.stringify(held)
    )
    verdict(
      beside.every((x) => held.find((h) => h.pid === x.pid)?.relays?.length) &&
        (chat ? beside.length <= 1 : !beside.length),
      `${why}: no other service without a chat of its own`,
      JSON.stringify(d)
    )
    if (chat) {
      verdict(
        alive(chat) && held.some((h) => h.relays?.some((x) => x.pid === chat && !x.ended)),
        `${why}: the running chat goes on`,
        chat
      )
    }
    d = d.filter((x) => x.pid === home[0]?.pid)
    service = d[0]
    if (d[0]) {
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
  const opensNew = async (name, why) => {
    await m.term(name)
    const held = await services()
    const at = held.find((x) => x.shells?.includes(above(name)))
    verdict(
      at && at.pid === service?.pid && service.version === NEW.replace(/.*hourly\./, ''),
      `${why}: a new terminal opens on the new version's service`,
      JSON.stringify({ shell: terms[name]?.pid, at: at?.pid, v: at?.v, service })
    )
  }
  if (byHand) {
    await m.quit()
    m.install(NEW)
  } else {
    const status = async () =>
      JSON.stringify((await m.page('window.api.updater.getStatus()')).value ?? {})
    // A release is found as every user finds it; an hourly is asked for by name.
    const wish = channel(NEW) === 'hourly' ? `{ channel: 'hourly', targetTag: 'v${NEW}' }` : ''
    await m.page(`window.api.updater.check(${wish})`)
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
    if (prefetched) {
      verdict(
        await until(isReady, 180_000, 1000),
        'the Bun daemon of the new version is installed before the restart'
      )
    }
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
      first?.runtime === (prefetched ? 'bun' : 'node') &&
        first.version === NEW.replace(/.*hourly\./, ''),
      `${who}: as expected, the new version's ${prefetched ? 'Bun' : 'Node'} service has the terminals`,
      JSON.stringify(first)
    )
  } else {
    await until(() => m.ready().some((r) => readFileSync(r, 'utf8').startsWith(NEW)), 240_000, 1000)
    await delay(30_000)
  }
  if (!byHand) {
    await opensNew('new1', `${who}: after the update`)
  }
  if (kind === 'bun') {
    say(
      'Bun files ready:',
      m
        .ready()
        .map((r) => readFileSync(r, 'utf8').split('\n')[0])
        .join(', ')
    )
  }
  await delay(8000)
  await m.quit()
  await m.open(shown)
  await every(`${who}: one start later`)
  await opensNew('new2', `${who}: one start later`)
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
  if (chat) {
    // An ended chat nobody read to its end may keep the old service for a day, so both are closed here.
    await services(async (ask, x) => {
      for (const { id } of x.relays) {
        say('chat closed:', JSON.stringify(await ask('relayClose', { relayId: id })).slice(0, 200))
      }
    })
  }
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
  await hourly(kind, how)
} catch (e) {
  verdict(false, `${kind} ${how} ended early`, e.stack)
}
await m.stopEverything()
sh(`cp -R "${UD}/logs" "${LAB}/logs-${kind}-${how}" 2>/dev/null`)
say(`hourly ${kind} ${how}: ${m.failures() ? `${m.failures()} FAILED` : 'all passed'}`)
process.exit(m.failures() ? 1 : 0)
