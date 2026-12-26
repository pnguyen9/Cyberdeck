import { readFileSync } from 'node:fs'
import {
    applyImport,
    chapterIn,
    countingEnvironment,
    createProject,
    previewImport,
    projectIn,
    StoryRuntime,
    withTextOf,
    type ChapterDocument,
    type Environment,
    type PlayableStory,
    type ProjectDocument,
} from '../../src/index'
import { englishStoryWords } from '../englishStoryWords'
import { storyFromText } from '../runtime/storyFromText'

/** The seed a game takes when `Math.random` gives 0.5, as the sample's check pins it before pressing Play. */
export const CHECK_SEED = Math.floor(0.5 * 2 ** 32)

/** Pages as wide as a whole paragraph, so that each page holds one. */
const WIDE_PAGES = { lineWidth: 10_000, maxLines: 2, measureText: (text: string) => Array.from(text).length }

const sampleText = (fileName: string) => readFileSync(new URL(`../../../../docs/sample/candlewick/${fileName}`, import.meta.url), 'utf8')

/** The Candlewick Undercroft sample, read from its text. */
export const candlewick = (): PlayableStory => storyFromText(sampleText('candlewick.txt').split('\n'), WIDE_PAGES)

/** The sample as players read it in French: its English text, the French one laid over it, played in French. */
export function candlewickInFrench(): PlayableStory {
    const environment = countingEnvironment()
    const english = importIn(sampleText('candlewick.txt'), createProject({ name: 'Candlewick', locale: 'en' }, environment), [], 'en', environment)
    const both = importIn(sampleText('candlewick.fr.txt'), english.project, english.chapters, 'fr', environment)

    return {
        project: projectIn(both.project, 'fr'),
        chapters: both.chapters.map(chapter => chapterIn(chapter, 'fr', both.project)),
        assetUrls: new Map(),
    }
}

/** Imports a text in a language as the editor does: its chapters laid over the stored ones in their places. */
function importIn(text: string, project: ProjectDocument, stored: readonly ChapterDocument[], language: string, environment: Environment) {
    const views = [...project.chapterOrder, ...project.sceneOrder].map(id =>
        chapterIn(required(stored.find(chapter => chapter.id === id)), language, project))
    const preview = previewImport(text, project, WIDE_PAGES, { language, scenes: views, places: { documents: views, words: englishStoryWords } })
    const errors = preview.problems.filter(problem => problem.severity === 'error')

    if (errors.length > 0) {
        throw new Error(`The sample has problems: ${JSON.stringify(errors)}`)
    }
    const applied = applyImport(
        preview,
        project,
        views.filter(view => project.chapterOrder.includes(view.id)),
        { type: 'newChapters' },
        { fileName: null },
        environment,
    )
    const byId = new Map(stored.map(chapter => [chapter.id, chapter]))

    for (const chapter of applied.chapters) {
        byId.set(chapter.id, withTextOf(byId.get(chapter.id), chapter, applied.project))
    }
    return { project: applied.project, chapters: [...byId.values()] }
}

/** The names of the story's values, by their ids. */
export const valueNamesOf = (story: PlayableStory) =>
    new Map(story.project.decisions.flatMap(decision => decision.values.map(value => [value.id, value.name])))

/** What a counter of the story holds, by its name. */
export const counterOf = (runtime: StoryRuntime, story: PlayableStory, name: string) =>
    runtime.snapshot.counters[required(story.project.counters.find(counter => counter.name === name)).id]

/** Sets a counter of the story by its name, as the preview's State panel does. */
export function setCounter(runtime: StoryRuntime, story: PlayableStory, name: string, units: number) {
    runtime.change({ type: 'counter', counterId: required(story.project.counters.find(counter => counter.name === name)).id, units })
}

/** The values the choice shown offers, by name (a card picked on the cards by its text), and a pick of one of them by its name. */
export function chooser(runtime: StoryRuntime, story: PlayableStory) {
    const valueNames = valueNamesOf(story)
    const nameOf = (option: { valueId: string, text: string }) => valueNames.get(option.valueId) ?? option.text
    const options = () => runtime.snapshot.step.type === 'choice' ? runtime.snapshot.step.choice.options : []
    const offered = () => options().map(nameOf)
    const pick = (value: string) => {
        runtime.choose(required(options().find(option => nameOf(option) === value)).id)
    }

    return { offered, pick }
}

/** Reads on the pages shown, their values filled in, up to the next stop that is not a page. */
export function readOn(runtime: StoryRuntime, pages: string[]) {
    for (let step = runtime.snapshot.step; step.type === 'page'; step = runtime.snapshot.step) {
        pages.push(runtime.withValues(step.page.text))
        runtime.next()
    }
}

/** The values given to decisions by name, one each or several, as the preview's State panel sets them. */
export function decide(runtime: StoryRuntime, story: PlayableStory, values: Readonly<Record<string, string | readonly string[]>>) {
    for (const [name, given] of Object.entries(values)) {
        const decision = required(story.project.decisions.find(candidate => candidate.name === name))
        const valueIds = [given].flat().map(value => required(decision.values.find(each => each.name === value)).id)

        runtime.change({ type: 'decision', decisionId: decision.id, valueIds })
    }
}

/** A run of the sample with its pages read so far, and the ways to drive it. */
export function started(story: PlayableStory = candlewick()) {
    const runtime = new StoryRuntime(story)
    const pages: string[] = []
    const { offered, pick } = chooser(runtime, story)
    const read = () => {
        const start = pages.length

        readOn(runtime, pages)
        return pages.slice(start)
    }

    runtime.start(CHECK_SEED)
    read()
    return {
        story,
        runtime,
        pages,
        offered,
        pick,
        read,
        decide: (name: string, ...values: string[]) => {
            decide(runtime, story, { [name]: values })
        },
        /** Steps onto a mark's square, and reads what it plays. */
        reach: (letter: string) => {
            runtime.reachMark(letter)
            return read()
        },
        counter: (name: string) => counterOf(runtime, story, name),
    }
}

export function required<Value>(value: Value | null | undefined): Value {
    if (value === null || value === undefined) {
        throw new Error('Missing value')
    }
    return value
}
