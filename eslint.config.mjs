import { configureVueProject, defineConfigWithVueTs } from '@vue/eslint-config-typescript'
import base from './eslint/base.mjs'
import stylistic from './eslint/stylistic.mjs'
import vue from './eslint/vue.mjs'
import scripts from './eslint/scripts.mjs'
import syntaxBans from './eslint/clock.mjs'
import corePurity, { coreAreas } from './eslint/corePurity.mjs'
import browserGlobals, { hostGlobalAreas } from './eslint/globals.mjs'
import { hostGlobalsPlugin } from './eslint/noHostGlobals.mjs'
import layers from './eslint/layers.mjs'
import sizes from './eslint/sizes.mjs'
import typedProjects from './eslint/typedProjects.mjs'
import { repositoryRoot } from './scripts/repositoryLayout.mjs'

// The Vue files without a TypeScript script go without the type-aware rules. They are found from the root, where
// `files` patterns start, so that ESLint run from a package's folder skips those rules on them too.
configureVueProject({ rootDir: repositoryRoot })

// Each module under `eslint/` holds one guard; a later block overrides an earlier one for the files both match, and
// the typed projects come last. The `local` plugin's rule reads the areas of the host-globals guards by name.
export default defineConfigWithVueTs(
    { plugins: { local: hostGlobalsPlugin({ ...coreAreas, ...hostGlobalAreas }) } },
    base,
    stylistic,
    vue,
    scripts,
    syntaxBans,
    corePurity,
    browserGlobals,
    layers,
    sizes,
    typedProjects,
)
