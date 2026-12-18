import { pureRules } from './clock.mjs'
import { hostGlobals } from './hostGlobals.mjs'

// Core runs in the browser and in Node alike, with no page and no file system: its runtime is ECMAScript plus the
// Web globals both provide that it needs for archives and hashing. The clock and the timers are outside inputs, taken
// as parameters, so its results are repeatable.
const coreClockMessage = 'core is pure; take the time or the scheduler as a parameter.'
const coreChanceMessage = 'core is pure; take the seed or a seed source as a parameter.'
const coreRuntimeMessage = 'core is pure; take what this global gives through a parameter from the stage or the application.'
const coreTimers = new Set(['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'requestAnimationFrame', 'queueMicrotask'])
const coreRuntime = new Set(['crypto', 'Blob', 'CompressionStream', 'DecompressionStream', 'Response', 'TextEncoder', 'TextDecoder'])

/** The `local/no-host-globals` area of core's sources. */
export const coreAreas = {
    core: {
        banned: new Set(hostGlobals.filter((name) => !coreRuntime.has(name))),
        messageOf: (name) => (coreTimers.has(name) ? coreClockMessage : coreRuntimeMessage),
    },
}

export default [
    {
        files: ['packages/core/src/**'],
        rules: { 'local/no-host-globals': ['error', 'core'], ...pureRules(coreClockMessage, coreChanceMessage) },
    },
]
