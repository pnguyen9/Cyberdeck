import { describe, expect, it } from 'vitest'
import {
    applyImport,
    applyNodeEdit,
    createProject,
    exportText,
    flattenStoredNodes,
    NodeEditError,
    nodesText,
    previewImport,
    previewNodeEdit,
    type ChapterDocument,
    type NodeEditTarget,
    type ProjectDocument,
    type StoredPage,
} from '../../src/index'
import { monospaceLayout } from '../monospaceLayout'
import { englishStoryWords } from '../englishStoryWords'
import { required } from '../../src/shared/required'

const NOW = '2026-10-26T12:00:00.000Z'

function projectFrom(lines: string[]) {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const project = createProject({ name: 'Game', locale: 'en' }, environment)
    const preview = previewImport(lines.join('\n'), project, monospaceLayout)

    expect(preview.problems).toEqual([])
    const applied = applyImport(preview, project, [], { type: 'newChapters' }, { fileName: null }, environment)

    return { project: applied.project, chapters: applied.chapters, environment }
}

function edit(
    state: { project: ProjectDocument; chapters: ChapterDocument[]; environment: { createId: () => string; now: () => string } },
    target: NodeEditTarget,
    text: string,
) {
    const chapter = required(state.chapters[0])
    const preview = previewNodeEdit(text, state.project, state.chapters, chapter.id, target, monospaceLayout, englishStoryWords)

    return {
        preview,
        applied: preview.hasErrors ? null : applyNodeEdit(preview, state.project, state.chapters, chapter.id, target, state.environment),
    }
}

const pageOf = (chapter: ChapterDocument, text: string) =>
    required(flattenStoredNodes(chapter.nodes).find((node): node is StoredPage => node.type === 'page' && node.text === text))
const pageTexts = (chapter: ChapterDocument) => flattenStoredNodes(chapter.nodes).flatMap(node => node.type === 'page' ? [node.text] : [])

describe('editing a page as text', () => {
    it('shows the page as the lines that import into it', () => {
        const { project, chapters } = projectFrom(['[bg: street]', '— Marie: I read it. [marie: surprised] Then I saw.'])
        const page = required(flattenStoredNodes(required(chapters[0]).nodes)[0])

        expect(nodesText(project, [page])).toBe('[bg: street]\n— Marie: I read it. [Marie: surprised]Then I saw.')
    })

    it('refuses to replace a page that left its chapter while it was edited', () => {
        const state = projectFrom(['First.', 'Hello.'])
        const chapter = required(state.chapters[0])
        const page = pageOf(chapter, 'Hello.')
        const target: NodeEditTarget = { type: 'replace', nodeId: page.id }
        const preview = previewNodeEdit('Hello again.', state.project, state.chapters, chapter.id, target, monospaceLayout, englishStoryWords)
        const withoutPage = { ...chapter, nodes: chapter.nodes.filter(node => node.id !== page.id) }

        expect(() => applyNodeEdit(preview, state.project, [withoutPage], chapter.id, target, state.environment))
            .toThrow(new NodeEditError('editedNodeGone'))
    })

    it('replaces the page, keeping its identifier for saves', () => {
        const state = projectFrom(['First.', '— Marie: Hello.', 'Last.'])
        const page = pageOf(required(state.chapters[0]), 'Hello.')
        const { applied } = edit(state, { type: 'replace', nodeId: page.id }, '— Marie: Hello again. [marie: smile]')

        const chapter = required(applied).chapter

        expect(pageTexts(chapter)).toEqual(['First.', 'Hello again.', 'Last.'])
        const edited = pageOf(chapter, 'Hello again.')

        expect(edited.id).toBe(page.id)
        expect(edited.inlineCommands).toHaveLength(1)
        const marie = required(applied).project.characters.find(character => character.name === 'Marie')

        expect(marie?.expressions.map(expression => expression.name)).toEqual(['smile'])
    })

    it('cuts a page grown too long, as an import does', () => {
        const state = projectFrom(['Short.'])
        const page = pageOf(required(state.chapters[0]), 'Short.')
        const { applied } = edit(
            state,
            { type: 'replace', nodeId: page.id },
            'The wind did not stop. It never stops up here, and nobody ever came to see why that might be.',
        )

        expect(pageTexts(required(applied).chapter).length).toBeGreaterThan(1)
        expect(required(applied).nodeIds).toHaveLength(pageTexts(required(applied).chapter).length)
    })

    it('takes a page the import cut from its paragraph as narration, whatever its first words, and still points out a dash forgotten', () => {
        const state = projectFrom(['[loop]', 'The whole party has gained a level at last. Max HP: twelve for Wren and nineteen for Bryn.', '[break]', '[end]'])
        const chapter = required(state.chapters[0])
        const page = required(flattenStoredNodes(chapter.nodes).find(node => node.type === 'page' && node.text.startsWith('Max HP:')))
        const codesOf = (target: NodeEditTarget, text: string) => edit(state, target, text).preview.problems.map(problem => problem.code)

        expect(codesOf({ type: 'whole' }, nodesText(state.project, chapter.nodes))).toEqual([])
        expect(codesOf({ type: 'replace', nodeId: page.id }, nodesText(state.project, [page]))).toEqual([])
        expect(codesOf({ type: 'replace', nodeId: page.id }, 'Max HP: twelve.\nMarie: Well done.')).toEqual(['speakerWithoutDash'])
    })

    it('takes such a page as narration too when its chapter, exported as text, is imported back', () => {
        const { project, chapters } = projectFrom(['# One', 'The whole party has gained a level at last. Max HP: twelve for Wren and nineteen for Bryn.'])
        const text = exportText(project, chapters, { declareDecisions: false })
        const places = { documents: chapters, words: englishStoryWords }
        const codesOf = (written: string) => previewImport(written, project, monospaceLayout, { places }).problems.map(problem => problem.code)

        expect(text).toContain('\nMax HP: twelve')
        expect(codesOf(text)).toEqual([])
        expect(codesOf(`${text}Marie: Well done.`)).toEqual(['speakerWithoutDash'])
    })

    it('points out a dash forgotten before a character, even one whose name opens a page cut from its paragraph', () => {
        const state = projectFrom(['— Marie: Hello.', 'The whole party stops at the foot of the stairs. Marie: that was the name on the door they had found.'])
        const chapter = required(state.chapters[0])
        const page = required(flattenStoredNodes(chapter.nodes).find(node => node.type === 'page' && node.text.startsWith('Marie:')))
        const written = `${nodesText(state.project, chapter.nodes)}\nMarie: Well done.`

        expect(page).toBeDefined()
        expect(edit(state, { type: 'whole' }, written).preview.problems.at(-1)?.code).toBe('speakerWithoutDash')
    })

    it('takes as narration a page cut while counters were given room for seven digits and a sign', () => {
        const state = projectFrom(['[counter: Level = 1]', '[counter: Wren = 12]', 'First.', 'Second.'])
        const chapter = required(state.chapters[0])
        const texts = ['Level {Level} for {Wren}, all of you!', 'Max HP: {Wren} for Wren, and not one more.']
        const pages = flattenStoredNodes(chapter.nodes).filter((node): node is StoredPage => node.type === 'page')
        const cut = { ...chapter, nodes: pages.map((page, index) => ({ ...page, text: required(texts[index]) })) }

        expect(edit({ ...state, chapters: [cut] }, { type: 'whole' }, nodesText(state.project, cut.nodes)).preview.problems).toEqual([])
    })

    it('points out a dash forgotten after a page written on its own', () => {
        const state = projectFrom(['Hello.', 'Bye.'])
        const chapter = required(state.chapters[0])
        const forgotten = edit(state, { type: 'whole' }, 'Hello.\nMarie: Bye.')
        const saved = [required(forgotten.applied).chapter]
        const again = previewNodeEdit('Hello.\nMarie: Bye.', state.project, saved, chapter.id, { type: 'whole' }, monospaceLayout, englishStoryWords)

        expect(forgotten.preview.problems.map(problem => problem.code)).toEqual(['speakerWithoutDash'])
        expect(again.problems.map(problem => problem.code)).toEqual(['speakerWithoutDash'])
    })

    it('inserts new pages at a slot, creating the characters they name', () => {
        const state = projectFrom(['First.', 'Last.'])
        const { applied } = edit(state, { type: 'insert', slot: { containerId: null, index: 1 } }, '— Jules: I am new here.')

        expect(pageTexts(required(applied).chapter)).toEqual(['First.', 'I am new here.', 'Last.'])
        expect(required(applied).project.characters.map(character => character.name)).toEqual(['Jules'])
    })

    it('accepts a break written inside a loop, and refuses one outside', () => {
        const state = projectFrom(['[loop]', 'Again.', '[break]', '[end]', 'After.'])
        const again = pageOf(required(state.chapters[0]), 'Again.')

        expect(edit(state, { type: 'replace', nodeId: again.id }, 'Again.\n[break]').preview.problems).toEqual([])
        const after = pageOf(required(state.chapters[0]), 'After.')

        expect(edit(state, { type: 'replace', nodeId: after.id }, 'After.\n[break]').preview.problems.map(problem => problem.code)).toEqual([
            'breakOutsideLoop',
        ])
    })

    it('refuses unknown names and chapter headings', () => {
        const state = projectFrom(['Hello.'])
        const page = pageOf(required(state.chapters[0]), 'Hello.')

        expect(
            edit(state, { type: 'replace', nodeId: page.id }, '[if: Mood is Sad]\nHm.\n[end]').preview.problems.map(problem => problem.code),
        ).toEqual(['unknownDecision'])
        expect(
            edit(state, { type: 'replace', nodeId: page.id }, '# Another chapter\nHm.').preview.problems.map(problem => problem.code),
        ).toEqual(['chapterHeadingInEdit'])
    })
})

describe('editing a whole chapter as text', () => {
    it('writes the chapter anew from its text, keeping the identifiers of what stayed as it was', () => {
        const state = projectFrom([
            '[decision: Way = Left | Right]',
            'Morning.',
            '[choice: Way]',
            '> Go left = Left',
            '> Go right = Right',
            '[if: Way is Left]',
            'Left.',
            '[end]',
            'Evening.',
        ])
        const chapter = required(state.chapters[0])
        const text = nodesText(state.project, chapter.nodes, [], 'en')
        const { preview, applied } = edit(state, { type: 'whole' }, text.replace('Evening.', 'Night.').replace('Left.', 'Left, then home.'))

        expect(preview.problems).toEqual([])
        expect(pageTexts(required(applied).chapter)).toEqual(['Morning.', 'Left, then home.', 'Night.'])
        // The page left as it was, and the choice, keep their identifiers: saves on them still resume there.
        expect(pageOf(required(applied).chapter, 'Morning.').id).toBe(pageOf(chapter, 'Morning.').id)
        const choiceId = (nodes: ChapterDocument['nodes']) => flattenStoredNodes(nodes).find(node => node.type === 'choice')?.id

        expect(choiceId(required(applied).chapter.nodes)).toBe(choiceId(chapter.nodes))
    })

    it('refuses a heading, the chapter being the one shown', () => {
        const state = projectFrom(['Morning.'])

        expect(edit(state, { type: 'whole' }, '# Another\nNoon.').preview.hasErrors).toBe(true)
    })
})
