import { domRestrictions } from './domRestrictions.mjs'
import { SOURCE_FOLDERS } from '../scripts/repositoryLayout.mjs'

/**
 * ESLint keeps one set of `no-restricted-syntax` options per file, the last block's, so this module holds every
 * syntax ban of the package sources: the import forms the layer bans can't see, for all of them, and the clock and
 * chance for pure code, whose blocks repeat the import bans.
 */

// `no-restricted-imports` (layers.mjs) reads import and export declarations only. A module in the same folder crosses
// no layer, so an import of one stays allowed: the message compiler loads a package's sections that way.
const importMessage = 'Import statically, so the layer bans (eslint/layers.mjs) see it.'
const sameFolderModule = '/^\\.\\x2F[^\\x2F]+$/'
const importBans = [
    { selector: `ImportExpression:not([source.value=${sameFolderModule}])`, message: importMessage },
    { selector: `TSImportType:not([source.value=${sameFolderModule}])`, message: importMessage },
]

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
    'no-restricted-syntax': ['error', ...importBans, { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: clockMessage }],
})

export default [
    {
        files: SOURCE_FOLDERS.map((folder) => `packages/*/${folder}/**`),
        rules: { 'no-restricted-syntax': ['error', ...importBans] },
    },
]
