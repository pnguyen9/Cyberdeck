// One group of a checks run, started by run.mjs with its own `CHECKS_PORT_OFFSET`: runs the checks whose run names
// `CHECKS_RUNS` lists (a JSON array), one after the other, each in a fresh browser profile or desktop home folder.
// The development servers belong to run.mjs, shared by every group: `serve` asks it for one. Each finished run is
// sent to run.mjs with its results and its duration, and printed.
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { DESKTOP_APPS, checksFolder, checkNames, outputFolder, rootFolder, runsOf } from './checkRuns.mjs'
import { openBrowser, openElectron, openFirefox, pause, portOf } from './harness.mjs'
import { runNode } from './processes.mjs'

/** Ports shifted by `CHECKS_PORT_OFFSET` (`portOf`), so that groups and copies of the repository can share a machine. */
const CHROME_PORT = portOf(9334)
const ELECTRON_PORT = portOf(9335)
const FIREFOX_PORT = portOf(9336)

const wanted = new Set(JSON.parse(process.env.CHECKS_RUNS ?? '[]'))
const names = checkNames().filter(name => wanted.has(name) || wanted.has(`${name} (Firefox)`))
const runs = (await runsOf(names)).filter(run => wanted.has(run.name))
const assets = process.env.CHECKS_ASSETS
const servedUrls = new Map()

/** The address of an application's development server, which run.mjs starts on the first request. */
function serve(app) {
    if (!servedUrls.has(app)) {
        servedUrls.set(app, new Promise((resolve, reject) => {
            const answer = message => {
                if (message.served === app) {
                    process.off('message', answer)

                    if (message.error === undefined) {
                        resolve(message.url)
                    } else {
                        reject(new Error(message.error))
                    }
                }
            }

            process.on('message', answer)
            process.send({ serve: app })
        }))
    }
    return servedUrls.get(app)
}

/** Builds a desktop application as `npm run build:desktop` does: the page, then each Electron process. */
async function buildDesktop(app) {
    const folder = DESKTOP_APPS[app]
    const vite = join(rootFolder, 'node_modules/vite/bin/vite.js')

    for (const [step, argumentsList] of [
        ['page', [vite, 'build']],
        ['main', [vite, 'build', '--config', 'vite.electron.config.ts', '--mode', 'main']],
        ['preload', [vite, 'build', '--config', 'vite.electron.config.ts', '--mode', 'preload']],
    ]) {
        const exitCode = await new Promise(resolve => runNode(argumentsList, folder, `build-${app}.log`).on('exit', resolve))

        if (exitCode !== 0) {
            throw new Error(`Building ${app} failed at its ${step}: see checks/output/build-${app}.log`)
        }
    }
}

const built = new Set()

/** Opens the page a run drives: a desktop build, built first, or a browser on the application's server. */
async function openPage({ app, browser }, output, context) {
    if (app in DESKTOP_APPS) {
        if (!built.has(app)) {
            await buildDesktop(app)
            built.add(app)
        }
        const home = join(output, 'home')

        rmSync(home, { recursive: true, force: true })
        context.home = home
        return await openElectron(output, ELECTRON_PORT, {
            electron: join(rootFolder, 'node_modules/electron/dist/electron'),
            appFolder: DESKTOP_APPS[app],
            home,
        })
    }
    context.url = await serve(app)
    return browser === 'firefox' ? await openFirefox(output, FIREFOX_PORT) : await openBrowser(output, CHROME_PORT)
}

/** Runs one check and gives its results: lines starting with PASS or FAIL. */
async function runOne(run) {
    const output = join(outputFolder, run.folder)
    const context = { fixtures: join(checksFolder, 'fixtures'), assets, output, serve, portOf }
    let page

    try {
        page = await openPage(run, output, context)
    } catch (error) {
        return [`FAIL ${run.name} did not start: ${error instanceof Error ? error.message : error}`]
    }

    try {
        await run.check(page, context)
    } catch (error) {
        page.results.push(`FAIL ${run.name} stopped: ${error instanceof Error ? error.message : error}`)
    } finally {
        await page.close()
    }
    return page.results
}

for (const run of runs) {
    const started = Date.now()
    const results = await runOne(run)

    console.log(`\n${run.name}\n${results.map(result => `  ${result}`).join('\n')}`)
    await new Promise(resolve => process.send({ name: run.name, results, seconds: Math.round((Date.now() - started) / 1000) }, resolve))
    await pause(300)
}
process.disconnect()
