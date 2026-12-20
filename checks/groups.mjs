// Splitting a checks run into groups of about the same length, from each run's duration in the previous runs,
// kept in checks/output/durations.json (machine-local, like the rest of checks/output/).
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { outputFolder } from './checkRuns.mjs'

const durationsFile = join(outputFolder, 'durations.json')
/** The duration guessed for a run never timed when none is: about a typical check's. */
const GUESSED_SECONDS = 15

/** Each run's duration in seconds, by run name, from the last run that made it. */
export function readDurations() {
    try {
        return JSON.parse(readFileSync(durationsFile, 'utf8'))
    } catch {
        return {}
    }
}

/** Keeps the durations of a run's checks for the next one, beside those of the checks it did not make. */
export function saveDurations(durations, measured) {
    writeFileSync(durationsFile, `${JSON.stringify({ ...durations, ...measured }, null, 4)}\n`)
}

/** The median of the known durations, for runs never timed. */
function guessedSeconds(durations) {
    const known = Object.values(durations).filter(Number.isFinite).sort((first, second) => first - second)

    return known.length === 0 ? GUESSED_SECONDS : known[Math.floor(known.length / 2)]
}

/**
 * Splits runs into `groupCount` groups: the longest first, each into the group with the least time so far. Each
 * group keeps its runs in name order.
 */
export function balance(runs, groupCount, durations) {
    const guess = guessedSeconds(durations)
    const secondsOf = run => durations[run.name] ?? guess
    const groups = Array.from({ length: groupCount }, () => ({ runs: [], seconds: 0 }))

    for (const run of [...runs].sort((first, second) => secondsOf(second) - secondsOf(first))) {
        const shortest = groups.reduce((best, group) => (group.seconds < best.seconds ? group : best))

        shortest.runs.push(run)
        shortest.seconds += secondsOf(run)
    }

    for (const group of groups) {
        group.runs.sort((first, second) => first.name.localeCompare(second.name))
    }
    return groups.filter(group => group.runs.length > 0)
}
