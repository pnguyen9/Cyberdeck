import fs from 'node:fs'
import path from 'node:path'
import { isCodeFile, PACKAGE_SCOPE, packagesIn, repositoryRoot, SOURCE_FOLDERS } from '../scripts/repositoryLayout.mjs'

/**
 * Import boundaries, type-only imports counted unless an entry says otherwise. ESLint keeps one set of
 * `no-restricted-imports` options per file, the last block's, so every block below repeats the bans that reach its
 * files: the test helpers, the package order, `.ts` files never importing `.vue` files, and the layer order of the
 * folder the files sit in. These bans read import and export declarations only; `clock.mjs` bans the `import()` and
 * `import('…').Type` they can't see. `npm run lint` also runs `scripts/importCycles.mjs`, which fails on any file or
 * folder import cycle, dynamic imports included.
 */

const APPLICATIONS = ['cyberdeck', 'datajack']

/** Each package and the packages it may import: the workspace packages its manifest depends on. */
const PACKAGE_IMPORTS = Object.fromEntries(packagesIn(repositoryRoot).map(({ folderName, manifest }) => {
    const dependencies = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })

    return [folderName, dependencies.filter((name) => name.startsWith(PACKAGE_SCOPE)).map((name) => name.slice(PACKAGE_SCOPE.length))]
}))

/** The two applications never import each other. */
function checkApplicationsApart() {
    for (const application of APPLICATIONS) {
        const others = PACKAGE_IMPORTS[application].filter((imported) => APPLICATIONS.includes(imported))

        if (others.length > 0) throw new Error(`eslint/layers.mjs: ${application} depends on ${others.join(', ')}; the applications never import each other.`)
    }
}

/**
 * Each package's folders under `src/`, from the bottom up: a folder imports only folders of the layers below its
 * own, never a folder beside it, above it, or the loose files of `src/` (composition roots and entries). Message
 * folders sit at the bottom, over an application's `model/` of plain types, constants and errors; `platform/` sits
 * at the top, so only the composition roots bind its adapters. Stage's `ports/`, the interfaces of the clock and
 * the scheduler that features are handed, sits at the bottom beside `shared/`, under `i18n/`. The folders the
 * message compiler writes take their place below `i18n/` (`withGeneratedMessages`).
 */
const WRITTEN_LAYERS = {
    core: [
        ['shared'],
        ['format'],
        ['runtime', 'pagination', 'assets'],
        ['saves', 'archive'],
        ['importer'],
        ['storyboard', 'storing'],
        ['export'],
        ['progress'],
        ['project'],
    ],
    stage: [['shared', 'ports'], ['i18n'], ['input', 'look'], ['app', 'map'], ['settings'], ['playback'], ['player'], ['components', 'platform']],
    desktop: [['i18n']],
    messages: [],
    cyberdeck: [
        ['model'],
        ['i18n'],
        ['importing', 'settings', 'shortcuts'],
        ['editing', 'projects/session'],
        ['projects/definitions', 'projects/storyboard'],
        ['projects'],
        ['platform'],
    ],
    datajack: [['model'], ['i18n', 'ports'], ['components'], ['profiles'], ['library', 'play'], ['platform']],
}

/** The folder of the generated module gathering every language's, above the languages' own folders. */
const GATHERED_LANGUAGES = 'languages'

/**
 * The folders `npm run messages` writes in a package's `src/i18n/generated/`: the `Messages` type at the top, under a
 * folder per language whose modules import it, under the `languages/` folder gathering them, all under the `i18n/`
 * that reads them. Stage's language modules also import `shared/messageFormat.ts`, so `shared/` sits below them.
 */
function generatedMessageLayers(packageName) {
    const generated = path.join(repositoryRoot, 'packages', packageName, 'src', 'i18n', 'generated')
    const folders = fs.existsSync(generated)
        ? fs.readdirSync(generated, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name)
        : []
    const languageFolders = folders.filter((folder) => folder !== GATHERED_LANGUAGES).map((folder) => `i18n/generated/${folder}`)

    return [['i18n/generated'], languageFolders, [`i18n/generated/${GATHERED_LANGUAGES}`]]
}

/** Each package's layers with the generated message folders placed under the layer holding `i18n/`. */
function withGeneratedMessages(layersByPackage) {
    return Object.fromEntries(Object.entries(layersByPackage).map(([packageName, layers]) => {
        const i18nIndex = layers.findIndex((layer) => layer.includes('i18n'))

        if (i18nIndex === -1) return [packageName, layers]
        return [packageName, [...layers.slice(0, i18nIndex), ...generatedMessageLayers(packageName), ...layers.slice(i18nIndex)]]
    }))
}

const LAYERS = withGeneratedMessages(WRITTEN_LAYERS)

/** The loose files of `src/` that may import Vue components: the entry that exports them and the one that mounts the app. */
const ROOTS_IMPORTING_VUE = ['index.ts', 'main.ts']

const testHelpers = { name: '@cyberdeck/stage/testing', message: 'Test helpers are for tests only.' }

const vueFiles = {
    regex: '\\.vue$',
    caseSensitive: true,
    message: 'A .ts file never imports a .vue file: only the composition roots and the package entry do.',
}

/** The model folders hold plain data shared with `i18n/`: no Vue, and only types from the stage barrel, which holds components. */
const modelPaths = [
    { name: 'vue', message: 'model/ holds plain types, constants and errors, without Vue.' },
    { name: '@cyberdeck/stage', allowTypeImports: true, message: 'model/ takes only types from the stage barrel; values come from a pure subpath.' },
]

const coreVue = { regex: '^(?:vue|@vue/.+)$', caseSensitive: true, message: 'core is plain TypeScript, without Vue.' }

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function packageBans(packageName) {
    const allowed = PACKAGE_IMPORTS[packageName]
    const banned = Object.keys(PACKAGE_IMPORTS).filter((other) => !allowed.includes(other))
    const packageOrder = 'core under stage and desktop, those under the two applications, which never import each other'
    const allowedText = allowed.length > 0 ? `only ${allowed.join(', ')}` : 'no other package'
    const bans = [
        {
            regex: `^@cyberdeck/(?:${banned.join('|')})(?:/|$)`,
            caseSensitive: true,
            message: `${packageName} imports ${allowedText}: ${packageOrder}; inside a package, import by relative path.`,
        },
        {
            regex: `^(?:\\.\\./){2,}(?:${Object.keys(PACKAGE_IMPORTS).join('|')})/`,
            caseSensitive: true,
            message: 'Another package is imported by its @cyberdeck/ name.',
        },
    ]

    return packageName === 'core' ? [...bans, coreVue] : bans
}

/** The relative specifiers, written from `folder`, that name a file directly in `target`. */
function filesOfFolderRegex(folder, targets) {
    const specifiers = targets.map((target) => {
        const relative = path.posix.relative(folder, target)

        return escapeRegex(relative.startsWith('.') ? relative : `./${relative}`)
    })

    return `^(?:${specifiers.join('|')})/[^/]+$`
}

function layerBan(packageName, layers, layerIndex, folder) {
    const sourceRoot = `packages/${packageName}/src`
    const below = layers.slice(0, layerIndex).flat()
    const banned = layers.slice(layerIndex).flat().filter((other) => other !== folder)
    const targets = [...banned.map((other) => `${sourceRoot}/${other}`), sourceRoot]

    return {
        regex: filesOfFolderRegex(`${sourceRoot}/${folder}`, targets),
        caseSensitive: true,
        message: `${packageName}'s layer order (eslint/layers.mjs): ${folder}/ imports only ${below.map((name) => `${name}/`).join(', ') || 'other packages'}.`,
    }
}

const restrictImports = (patterns, paths = []) => ({
    'no-restricted-imports': 'off',
    '@typescript-eslint/no-restricted-imports': ['error', { paths: [testHelpers, ...paths], patterns }],
})

/** The same bans for a set of files, with `.vue` imports banned in its `.ts` files. */
function blocksFor(filesOf, patterns, paths) {
    return [
        { files: filesOf('*.vue'), rules: restrictImports(patterns, paths) },
        { files: filesOf('*.ts'), rules: restrictImports([...patterns, vueFiles], paths) },
    ]
}

/** Every folder under a package's `src/` that holds code must have its place in the layer order. */
function checkEveryFolderPlaced(packageName) {
    const sourceRoot = path.join(repositoryRoot, 'packages', packageName, 'src')
    const placed = new Set(LAYERS[packageName].flat())
    const holdsCode = (folder) => fs.readdirSync(path.join(sourceRoot, folder)).some(isCodeFile)
    const folders = fs.readdirSync(sourceRoot, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => path.relative(sourceRoot, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    const unplaced = folders.filter((folder) => holdsCode(folder) && !placed.has(folder))

    if (unplaced.length > 0) throw new Error(`eslint/layers.mjs: place ${unplaced.join(', ')} in ${packageName}'s layer order.`)
}

function packageBlocks(packageName) {
    checkEveryFolderPlaced(packageName)

    const packageFolder = `packages/${packageName}`
    const bans = packageBans(packageName)
    const layers = LAYERS[packageName]
    const modelExtras = (folder) => (folder === 'model' ? modelPaths : [])
    const folderBlocks = layers.flatMap((layer, layerIndex) => layer.flatMap((folder) => blocksFor(
        (extension) => [`${packageFolder}/src/${folder}/${extension}`],
        [...bans, layerBan(packageName, layers, layerIndex, folder)],
        modelExtras(folder),
    )))

    return [
        ...blocksFor((extension) => SOURCE_FOLDERS.map((folder) => `${packageFolder}/${folder}/**/${extension}`), bans),
        { files: ROOTS_IMPORTING_VUE.map((root) => `${packageFolder}/src/${root}`), rules: restrictImports(bans) },
        ...folderBlocks,
    ]
}

/**
 * The build files at the root and the scripts import a package by its `@cyberdeck/` name, through the entries its
 * `package.json` exports, never a file of its `src/` by path. The message compiler is the exception: it has no
 * entries, and Node runs its `.ts` files by path (`npm run messages`).
 */
const buildFileBlock = {
    files: ['*.ts', 'scripts/**/*.{ts,mjs,js}'],
    rules: restrictImports([
        {
            regex: '^(?:\\./|(?:\\.\\./)+)packages/(?!messages/src/)[^/]+/src/',
            caseSensitive: true,
            message: 'Build files and scripts import a package by its @cyberdeck/ name, through an entry of its package.json exports.',
        },
    ]),
}

/**
 * The stage modules the web build's config loads (`webBuild.ts`, `sampleBuild.ts`): Node reads them while it loads
 * the Vite config, as they are, and resolves no import without its extension, so they import nothing but types.
 * A ban on every import replaces the layer bans for them, which it covers.
 */
const buildConfigEntryBlock = {
    files: ['app/offline.ts', 'app/splash.ts', 'app/samples.ts', 'look/presetLooks.ts', 'i18n/locales.ts']
        .map((file) => `packages/stage/src/${file}`),
    rules: restrictImports([
        {
            regex: '.',
            allowTypeImports: true,
            message: 'The web build\'s config loads this file in Node as it is, which resolves no import without its extension: keep it free of imports.',
        },
    ]),
}

checkApplicationsApart()

export default [...Object.keys(PACKAGE_IMPORTS).flatMap(packageBlocks), buildConfigEntryBlock, buildFileBlock]
