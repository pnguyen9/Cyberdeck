// Runs the browser checks: `npm run checks` for those of the web pages, `npm run checks:desktop` for those of the
// desktop builds, `npm run checks:all` for both, `npm run checks -- name…` for some by name.
// A check runs against Cyberdeck's development server unless it exports another `app`: 'datajack', or a
// desktop build, 'cyberdeck-desktop' or 'datajack-desktop', which runs only when named or with --desktop or --all.
// Each check gets a fresh Chrome profile, or a fresh home folder for a desktop build; screenshots and
// results land in checks/output/<check>/. A check exporting `firefox = true` also runs in a headless
// Firefox, as `<check> (Firefox)`, its output in checks/output/<check>-firefox/.
//
// The checks run in groups at the same time, each a group.mjs process on its own port offset, from
// `CHECKS_PORT_OFFSET` upward: by default a group per two threads of the machine for a whole run, 1 for checks asked by name; `--groups=<count>`
// (or `CHECKS_GROUPS`) sets another count. Groups are balanced by each check's duration in the last run. The desktop
// checks, and the checks that build the applications as they do, make a group of their own. Each group writes its
// output to checks/output/group-<number>.log, then the run prints one summary of the failures. The development
// servers are this process's, shared by the groups. Stopping the run (Ctrl-C, SIGTERM) stops every group and
// server with what they started.
import { spawn } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { mkdirSync, openSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { checkNames, checksFolder, outputFolder, rootFolder, runsOf } from './checkRuns.mjs'
import { balance, readDurations, saveDurations } from './groups.mjs'
import { pause, portOf } from './harness.mjs'
import { environment, runNode, stopGroup } from './processes.mjs'

/** A group for every two of the machine's threads, each holding a browser and its share of the servers' work: 6 on 12 threads. */
const DEFAULT_GROUP_COUNT = Math.max(2, Math.floor(availableParallelism() / 2))
const BASE_OFFSET = Number(process.env.CHECKS_PORT_OFFSET ?? 0)
/** Development servers, at the run's own offset; ports outside the list browsers refuse to fetch from. */
const SERVERS = {
    cyberdeck: { port: portOf(4178), folder: join(rootFolder, 'packages/cyberdeck') },
    datajack: { port: portOf(4177), folder: join(rootFolder, 'packages/datajack') },
}
const vite = join(rootFolder, 'node_modules/vite/bin/vite.js')

const flags = process.argv.slice(2).filter(argument => argument.startsWith('--'))
const asked = process.argv.slice(2).filter(argument => !argument.startsWith('--'))
const askedGroups = flags.find(flag => flag.startsWith('--groups='))?.slice('--groups='.length) ?? process.env.CHECKS_GROUPS
const allNames = checkNames()
const unknownNames = asked.filter(name => !allNames.includes(name))

if (unknownNames.length > 0) {
    console.error(`No check named ${unknownNames.join(', ')}`)
    process.exit(1)
}

/** The runs asked for: those named, else those of the web pages, the desktop builds (--desktop) or both (--all). */
async function askedRuns() {
    if (asked.length > 0) {
        return await runsOf(asked)
    }
    const runs = await runsOf(allNames)

    return flags.includes('--all') ? runs : runs.filter(run => run.isDesktop === flags.includes('--desktop'))
}

const runs = await askedRuns()
const groupCount = Math.max(1, Number(askedGroups ?? (asked.length > 0 ? 1 : DEFAULT_GROUP_COUNT)) || 1)

if (runs.length === 0) {
    console.error('No checks to run')
    process.exit(1)
}

/**
 * The groups of the run: balanced by duration, but with the desktop checks and the checks building the applications
 * (whose builds would overwrite each other's) together in a group of their own when there are several groups.
 */
function planGroups(durations) {
    const apart = groupCount > 1 && runs.some(run => run.isDesktop) ? runs.filter(run => run.isDesktop || run.writesBuilds) : []

    if (apart.length === 0 || apart.length === runs.length) {
        return balance(runs, groupCount, durations)
    }
    return [...balance(runs.filter(run => !apart.includes(run)), groupCount - 1, durations), ...balance(apart, 1, durations)]
}

mkdirSync(outputFolder, { recursive: true })
const durations = readDurations()
const groups = planGroups(durations)
const isSingle = groups.length === 1
const servers = new Map()

/** The address of an application's development server, started on first use. */
function serve(app) {
    if (!servers.has(app)) {
        const { port, folder } = SERVERS[app]
        const url = `http://127.0.0.1:${port}/`
        const server = runNode([vite, '--host', '127.0.0.1', '--port', String(port), '--strictPort'], folder, `server-${app}.log`, { detached: true })

        servers.set(app, { server, ready: waitForServer(app, port, url) })
    }
    return servers.get(app).ready
}

async function waitForServer(app, port, url) {
    for (let attempt = 0; ; attempt++) {
        try {
            await fetch(url)
            return url
        } catch (error) {
            if (attempt === 100) {
                const cause = error.cause?.message ?? error.message

                throw new Error(`The development server of ${app} did not start on port ${port} (${cause}): see checks/output/server-${app}.log`)
            }
            await pause(200)
        }
    }
}

/** The test assets of make-test-assets.mjs, written once per run. */
async function writeAssets() {
    const assets = join(outputFolder, 'assets')

    rmSync(assets, { recursive: true, force: true })
    const exitCode = await new Promise(resolve =>
        runNode([join(checksFolder, 'make-test-assets.mjs'), assets], checksFolder, 'assets.log').on('exit', resolve))

    if (exitCode !== 0) {
        throw new Error('Writing the test assets failed: see checks/output/assets.log')
    }
    return assets
}

/** Answers a group's messages: a request for a development server, or a finished run with its results. */
function answer(group, child, message) {
    if (message.serve !== undefined) {
        serve(message.serve).then(
            url => child.send({ served: message.serve, url }),
            error => child.send({ served: message.serve, error: error.message }),
        )
        return
    }
    group.finished.push(message)
}

/** Starts a group's process, which leads a process group of its own; resolves with its exit code once it ends. */
function startGroup(group, index, assets) {
    const output = isSingle ? 'inherit' : openSync(join(outputFolder, group.log), 'w')
    const child = spawn(process.execPath, [join(checksFolder, 'group.mjs')], {
        cwd: rootFolder,
        env: {
            ...environment,
            CHECKS_PORT_OFFSET: String(BASE_OFFSET + index),
            CHECKS_RUNS: JSON.stringify(group.runs.map(run => run.name)),
            CHECKS_ASSETS: assets,
        },
        stdio: ['ignore', output, output, 'ipc'],
        detached: true,
    })

    group.child = child
    child.on('message', message => answer(group, child, message))
    return new Promise(resolve => child.on('exit', code => resolve(code)))
}

const formatSeconds = seconds => `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')} s`
const failuresOf = finished => finished.results.filter(result => result.startsWith('FAIL'))

/** The lines a group printed last, for a group that ended before its last check. */
function lastLines(group) {
    if (isSingle) {
        return []
    }
    return readFileSync(join(outputFolder, group.log), 'utf8').split('\n').filter(line => line.trim() !== '').slice(-20)
}

/** The summary of the run: each failing check with its failed lines, and each group that ended early. */
function summarise(started) {
    const lines = []
    let failures = 0

    for (const group of groups) {
        for (const finished of group.finished) {
            const failed = failuresOf(finished)

            failures += failed.length

            if (failed.length > 0) {
                lines.push(`${finished.name} (${group.label})`, ...failed.map(result => `  ${result}`))
            }
        }

        if (group.finished.length < group.runs.length) {
            failures += 1
            const missing = group.runs.slice(group.finished.length).map(run => run.name)

            lines.push(`FAIL ${group.label} ended with code ${group.exitCode} before ${missing.join(', ')}`, ...lastLines(group).map(line => `  ${line}`))
        }
    }
    const took = formatSeconds(Math.round((Date.now() - started) / 1000))

    if (lines.length > 0) {
        console.log(`\nFailures:\n${lines.join('\n')}`)
    }
    console.log(failures === 0 ? `\nAll checks passed in ${took}.` : `\n${failures} failed, in ${took}.`)
    return failures
}

/** Stops every group and server with all they started, so that no port stays held. */
async function stopEverything() {
    const children = [...groups.map(group => group.child), ...[...servers.values()].map(({ server }) => server)]

    await Promise.all(children.filter(child => child !== undefined).map(stopGroup))
}

/** The stop a signal asked for, with the exit code it ends the run with: none until a signal comes. */
let stop = null

for (const [signal, exitCode] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) {
    process.on(signal, () => {
        if (stop === null) {
            console.error(`\nStopping the checks (${signal})…`)
            stop = { exitCode, stopped: stopEverything() }
            stop.stopped.then(() => process.exit(exitCode))
        }
    })
}

const started = Date.now()
let failures = 1

try {
    const assets = await writeAssets()

    groups.forEach((group, index) => {
        group.label = `group ${index + 1}`
        group.log = `group-${index + 1}.log`
        group.finished = []
    })

    if (!isSingle) {
        for (const [index, group] of groups.entries()) {
            const names = group.runs.map(run => run.name)

            console.log(`${group.label} (offset ${BASE_OFFSET + index}, about ${formatSeconds(group.seconds)}): ${names.join(', ')}`)
        }
    }
    await Promise.all(groups.map(async (group, index) => {
        group.exitCode = await startGroup(group, index, assets)
        const failed = group.finished.filter(finished => failuresOf(finished).length > 0).length

        if (!isSingle && stop === null) {
            console.log(`${group.label} done: ${group.finished.length} of ${group.runs.length} checks, ${failed} failing, see checks/output/${group.log}`)
        }
    }))
    saveDurations(durations, Object.fromEntries(groups.flatMap(group => group.finished.map(finished => [finished.name, finished.seconds]))))

    if (stop === null) {
        failures = summarise(started)
    }
} catch (error) {
    console.error(error instanceof Error ? error.message : error)
} finally {
    await (stop?.stopped ?? stopEverything())
}
process.exit(stop?.exitCode ?? (failures === 0 ? 0 : 1))
