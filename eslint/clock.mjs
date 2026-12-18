import { domRestrictions } from './domRestrictions.mjs'

/**
 * The clock and chance are outside inputs: code that reads them directly gives results no test can repeat. The rules
 * of pure code, which renders through templates and takes the time and the seed as parameters.
 */
export const pureRules = (clockMessage, chanceMessage) => ({
    'no-restricted-properties': [
        'error',
        ...domRestrictions,
        { object: 'Date', property: 'now', message: clockMessage },
        { object: 'Math', property: 'random', message: chanceMessage },
    ],
    'no-restricted-syntax': ['error', { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: clockMessage }],
})
