import { countingEnvironment, checkReferences, createProject, importText, storeImport, type PageLayout } from '../../src/index'
import type { PlayableStory } from '../../src/runtime/playableStory'
import { monospaceLayout } from '../monospaceLayout'

/**
 * Builds a story the way Cyberdeck will: import, check, store. Fails on any error, so tests start from valid stories.
 * Pages are cut to `layout`, two lines of 40 characters unless another is given.
 */
export function storyFromText(lines: string[], layout: PageLayout = monospaceLayout): PlayableStory {
    const imported = importText(lines.join('\n'), { layout, locale: 'en' })
    const problems = [...imported.problems, ...checkReferences(imported)].filter(problem => problem.severity === 'error')

    if (problems.length > 0) {
        throw new Error(`The test story has problems: ${JSON.stringify(problems)}`)
    }
    const environment = countingEnvironment()
    const stored = storeImport(imported, createProject({ name: 'Test', locale: 'en' }, environment), { fileName: null }, environment)

    return { project: stored.project, chapters: [...stored.chapters, ...stored.scenes], assetUrls: new Map() }
}
