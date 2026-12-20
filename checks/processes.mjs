// Starting and stopping the processes of a checks run, so that a stopped run leaves nothing holding a port.
import { spawn } from 'node:child_process'
import { openSync } from 'node:fs'
import { join } from 'node:path'
import { outputFolder } from './checkRuns.mjs'
import { pause } from './harness.mjs'

/** Inherited from VS Code's terminal, this setting would make Vite's and Electron's child processes plain Node. */
export const environment = { ...process.env }

delete environment.ELECTRON_RUN_AS_NODE

/**
 * Runs a command with this Node (the one first on the PATH may be another version), its output in a log of
 * checks/output. A `detached` one leads a process group of its own, which `stopGroup` ends with all it started.
 */
export function runNode(argumentsList, folder, logName, { detached = false } = {}) {
    const log = openSync(join(outputFolder, logName), 'w')

    return spawn(process.execPath, argumentsList, { cwd: folder, env: environment, stdio: ['ignore', log, log], detached })
}

/** Whether a child process has ended. */
export function hasEnded(child) {
    return child.exitCode !== null || child.signalCode !== null
}

function signalGroup(child, signal) {
    try {
        process.kill(-child.pid, signal)
    } catch {
        // The whole group has already ended.
    }
}

/**
 * Ends a detached child and every process it started (browsers, servers, builds), which share its process group:
 * asks them to end, then kills whatever is left a few seconds later.
 */
export async function stopGroup(child) {
    signalGroup(child, 'SIGTERM')

    if (!hasEnded(child)) {
        await Promise.race([new Promise(resolve => child.once('exit', resolve)), pause(5000)])
    }
    await pause(500)
    signalGroup(child, 'SIGKILL')
}
