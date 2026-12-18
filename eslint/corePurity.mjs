import { domRestrictions } from './domRestrictions.mjs'

// The clock and the timers are outside inputs: core takes them as parameters, so its results are repeatable.
const coreClockMessage = 'core is pure; take the time or the scheduler as a parameter.'
const coreChanceMessage = 'core is pure; take the seed or a seed source as a parameter.'
const coreTimers = ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'requestAnimationFrame', 'queueMicrotask']

export default [
    {
        files: ['packages/core/src/**'],
        rules: {
            'no-restricted-globals': ['error', ...coreTimers.map((name) => ({ name, message: coreClockMessage }))],
            'no-restricted-properties': [
                'error',
                ...domRestrictions,
                { object: 'Date', property: 'now', message: coreClockMessage },
                { object: 'Math', property: 'random', message: coreChanceMessage },
            ],
            'no-restricted-syntax': ['error', { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: coreClockMessage }],
        },
    },
]
