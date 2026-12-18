/**
 * The packages whose words live in message files, each compiled from its `messages/<language>.json` into its own
 * `src/i18n/generated/`, and the guide's. A package without a `messages/` folder has nothing compiled, and must
 * have no generated folder either. A package may list top-level groups as sections that load on demand, each from a
 * module of its own; these packages load all their words with the page, and the compiler's fixture tests sections.
 */

import { compileMessages } from './compileMessages.ts'
import type { Emission, GeneratedModule } from './emitMessages.ts'
import type { Checked } from './messageFile.ts'
import { hasMessages, languageSetting, packageGeneratedFolder, readMessageSources } from './messageFolders.ts'

export interface MessagePackage extends Emission {
    /** The package's folder, relative to the repository root, holding its `messages/`. */
    readonly folder: string
    /** Where its modules are written, relative to the repository root, when not in its own `src/i18n/generated/`. */
    readonly generatedFolder?: string
}

/** Where the applications import `select` and `plural` from. */
const stageMessageFormat = '@cyberdeck/stage/messageFormat'

export const messagePackages: readonly MessagePackage[] = [
    // Datajack's screens all read their words as the page opens: see its src/i18n/messages.ts.
    { folder: 'packages/datajack', sections: [], messageFormatModule: stageMessageFormat },
    // Stage's player, panels and About box read their words from the first screen on: see its src/i18n/messages.ts.
    // It holds the runtime itself, three folders above a language's modules.
    { folder: 'packages/stage', sections: [], messageFormatModule: '../../../shared/messageFormat' },
    // The editor's screens all ship in its one script, so their words load with it: see its src/i18n/messages.ts.
    { folder: 'packages/cyberdeck', sections: [], messageFormatModule: stageMessageFormat },
    // The desktop shell's dialogs, read by the Electron main processes, which resolve imports as Node does. Its
    // messages are plain text, which imports no runtime: desktop does not depend on stage.
    { folder: 'packages/desktop', sections: [], messageFormatModule: stageMessageFormat, importExtension: '.js' },
]

/**
 * A small package-like folder the compiler's tests read: its committed output is typechecked and run there, and it is
 * compiled with the packages so that output stays current.
 */
export const compilerFixture: MessagePackage = {
    folder: 'packages/messages/tests/fixture',
    sections: ['notes'],
    messageFormatModule: stageMessageFormat,
}

/**
 * The guide's words (docs/guide/messages/), which its build script (scripts/buildGuide.mjs) puts into the guide's
 * template. Its modules are read only by that script and its test, in Node, so they sit in this build-time package,
 * typechecked and linted with it, outside docs/guide/, whose built files are published. Its messages hold inline
 * tags, which the guide renders as elements and links.
 */
export const guideMessages: MessagePackage = {
    folder: 'docs/guide',
    generatedFolder: 'packages/messages/guide',
    sections: [],
    messageFormatModule: stageMessageFormat,
    tagged: true,
    importExtension: '.ts',
}

/** Every folder `npm run messages` compiles. */
export const compiledFolders: readonly MessagePackage[] = [...messagePackages, guideMessages, compilerFixture]

/** Where the modules of `messagePackage` are written, relative to the repository root. */
export const generatedFolderOf = (messagePackage: MessagePackage): string =>
    messagePackage.generatedFolder ?? packageGeneratedFolder(messagePackage.folder)

/** The modules the message files of `messagePackage` compile to, or null while it has none. */
export function compilePackage(root: string, messagePackage: MessagePackage): Checked<GeneratedModule[]> | null {
    if (!hasMessages(root, messagePackage.folder)) return null
    return compileMessages(readMessageSources(root, messagePackage.folder), languageSetting, messagePackage)
}
