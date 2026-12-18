// Compiles each package's messages/<language>.json into the modules of its src/i18n/generated/ (or the folder its
// entry in messagePackages.ts names), run from the repository root after changing a message file: `npm run messages`.
// The compiler is TypeScript in packages/messages, which Node runs by stripping its types.
import { writeGeneratedModules } from '../packages/messages/src/messageFolders.ts'
import { compiledFolders, compilePackage, generatedFolderOf } from '../packages/messages/src/messagePackages.ts'
import { repositoryRoot } from './repositoryLayout.mjs'

for (const messagePackage of compiledFolders) {
    const compiled = compilePackage(repositoryRoot, messagePackage)

    if (compiled === null) {
        console.log(`${messagePackage.folder}: no messages/ yet`)
    } else if (compiled.ok) {
        writeGeneratedModules(repositoryRoot, generatedFolderOf(messagePackage), compiled.value)
        console.log(`${messagePackage.folder}: ${compiled.value.map((module) => module.fileName).join(', ')}`)
    } else {
        console.error(compiled.problems.join('\n'))
        process.exitCode = 1
    }
}
