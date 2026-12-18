import { domRestrictions } from './domRestrictions.mjs'
import { clockRestrictions, newDateRestriction } from './clock.mjs'
import { hostGlobals } from './hostGlobals.mjs'

// Core runs in the browser and in Node alike, with no page and no file system: its runtime is ECMAScript plus the
// Web globals both provide that it needs for archives and hashing. The clock and the timers are outside inputs, taken
// as parameters, so its results are repeatable.
const coreClockMessage = 'core is pure; take the time or the scheduler as a parameter.'
const coreChanceMessage = 'core is pure; take the seed or a seed source as a parameter.'
const coreRuntimeMessage = 'core is pure; take what this global gives through a parameter from the stage or the application.'
const coreTimers = new Set(['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'requestAnimationFrame', 'queueMicrotask'])
const coreRuntime = new Set(['crypto', 'Blob', 'CompressionStream', 'DecompressionStream', 'Response', 'TextEncoder', 'TextDecoder'])
const coreRestrictedGlobals = hostGlobals.filter((name) => !coreRuntime.has(name))
const hostGlobalRestriction = (name) => ({ name, message: coreTimers.has(name) ? coreClockMessage : coreRuntimeMessage })

export default [
    {
        files: ['packages/core/src/**'],
        rules: {
            'no-restricted-globals': ['error', ...coreRestrictedGlobals.map(hostGlobalRestriction)],
            'no-restricted-properties': ['error', ...domRestrictions, ...clockRestrictions(coreClockMessage, coreChanceMessage)],
            'no-restricted-syntax': ['error', newDateRestriction(coreClockMessage)],
        },
    },
]
