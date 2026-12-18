import { configureVueProject, defineConfigWithVueTs } from '@vue/eslint-config-typescript'
import base from './eslint/base.mjs'
import stylistic from './eslint/stylistic.mjs'
import vue from './eslint/vue.mjs'
import scripts from './eslint/scripts.mjs'
import corePurity from './eslint/corePurity.mjs'
import browserGlobals from './eslint/globals.mjs'
import testHelpers from './eslint/testHelpers.mjs'
import sizes from './eslint/sizes.mjs'
import typedProjects from './eslint/typedProjects.mjs'
import { repositoryRoot } from './eslint/repositoryRoot.mjs'

// The Vue files without a TypeScript script go without the type-aware rules. They are found from the root, where
// `files` patterns start, so that ESLint run from a package's folder skips those rules on them too.
configureVueProject({ rootDir: repositoryRoot })

// Each module under `eslint/` holds one guard; a later block overrides an earlier one for the files both match, and
// the typed projects come last.
export default defineConfigWithVueTs(
    base,
    stylistic,
    vue,
    scripts,
    corePurity,
    browserGlobals,
    testHelpers,
    sizes,
    typedProjects,
)
