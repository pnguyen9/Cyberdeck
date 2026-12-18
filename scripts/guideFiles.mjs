// The guide's built files, per language its page and the Markdown made from it: English in docs/guide/, another
// language in docs/guide/<language>/. Each comes from the template and the language's messages, which
// `npm run messages` compiles from docs/guide/messages/ into packages/messages/guide/.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { sourceLanguage } from '../packages/messages/src/messageFolders.ts'
import { generatedFolderOf, guideMessages } from '../packages/messages/src/messagePackages.ts'
import { guideFolder } from './guideLayout.mjs'
import { guideMarkdown } from './guideMarkdown.mjs'
import { guidePage, oneFolderDown } from './guidePage.mjs'
import { repositoryRoot } from './repositoryLayout.mjs'

/** Said at the top of each built page, under its doctype. */
const builtNotice = '<!-- Built by `npm run guide` from guide.template.html and messages/<language>.json: edit those, then run it again. -->'

/** The languages the guide's messages are compiled in, each a folder of the compiled modules. */
function compiledLanguages(compiledFolder) {
    return readdirSync(compiledFolder, { withFileTypes: true })
        .filter(entry => entry.isDirectory())
        .map(entry => entry.name)
        .sort()
}

/** Every built file of the guide, `path` relative to the repository root, from the files of `root`. */
export async function builtGuideFiles(root = repositoryRoot) {
    const template = readFileSync(join(root, guideFolder, 'guide.template.html'), 'utf8')
    const compiledFolder = join(root, generatedFolderOf(guideMessages))
    const languages = compiledLanguages(compiledFolder)
    const built = await Promise.all(languages.map(async (language) => {
        const { messages } = await import(pathToFileURL(join(compiledFolder, language, 'messages.ts')).href)
        const folder = language === sourceLanguage ? guideFolder : `${guideFolder}/${language}`
        const filled = guidePage(language === sourceLanguage ? template : oneFolderDown(template), messages, language)
        const page = filled.replace(/^<!doctype html>\n/u, `$&${builtNotice}\n`)

        return [
            { path: `${folder}/index.html`, content: page },
            { path: `${folder}/guide.md`, content: guideMarkdown(page) },
        ]
    }))

    return built.flat()
}
