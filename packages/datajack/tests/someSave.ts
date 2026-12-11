import {
    countingEnvironment,
    createProject,
    importText,
    storeImport,
    StoryRuntime,
    toSave,
    type PlayableStory,
    type SaveData,
} from '@cyberdeck/core'

const monospaceLayout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }

/** A story of one page, named `name`. */
export function someStory(name = 'Test'): PlayableStory {
    const environment = countingEnvironment()
    const stored = storeImport(
        importText('Hello.', { layout: monospaceLayout, locale: 'en' }),
        createProject({ name, locale: 'en' }, environment),
        { fileName: null },
        environment,
    )

    return { project: stored.project, chapters: stored.chapters, assetUrls: new Map<string, string>() }
}

/** A valid save of a one-page story, for tests about where saves are kept. */
export function someSave(story = someStory()): SaveData {
    const runtime = new StoryRuntime(story)

    runtime.start(0)
    return toSave(story, runtime.exportState(), '2026-10-26T12:00:00.000Z')
}
