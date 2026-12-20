// The runs the checks make: one per `checks/<name>.check.mjs`, in Chrome or, for a desktop build, in Electron, and
// one more in Firefox, named `<name> (Firefox)`, for a check exporting `firefox = true`.
import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const checksFolder = dirname(fileURLToPath(import.meta.url))
export const rootFolder = join(checksFolder, '..')
export const outputFolder = join(checksFolder, 'output')
export const DESKTOP_APPS = {
    'cyberdeck-desktop': join(rootFolder, 'packages/cyberdeck'),
    'datajack-desktop': join(rootFolder, 'packages/datajack'),
}

/** The names of every check, from their files. */
export function checkNames() {
    return readdirSync(checksFolder)
        .filter(candidate => candidate.endsWith('.check.mjs'))
        .map(fileName => fileName.slice(0, -'.check.mjs'.length))
        .sort()
}

/**
 * Every run of the named checks: `name`, its output `folder`, its `app`, `browser`, `isDesktop`, `writesBuilds` (a
 * check that builds the applications into their dist/ folders, as a desktop build does) and the `check` itself.
 */
export async function runsOf(names) {
    const runs = []

    for (const name of names) {
        const module = await import(pathToFileURL(join(checksFolder, `${name}.check.mjs`)).href)
        const app = module.app ?? 'cyberdeck'
        const isDesktop = app in DESKTOP_APPS
        const shared = { app, isDesktop, writesBuilds: module.writesBuilds === true, check: module.default }

        runs.push({ ...shared, name, folder: name, browser: 'chrome' })

        if (module.firefox === true && !isDesktop) {
            runs.push({ ...shared, name: `${name} (Firefox)`, folder: `${name}-firefox`, browser: 'firefox' })
        }
    }
    return runs
}
