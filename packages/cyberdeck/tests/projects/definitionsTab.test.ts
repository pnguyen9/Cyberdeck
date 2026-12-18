import { previewImport } from '@cyberdeck/core'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { cssReasonText } from '../../src/i18n/cssReasonSentences'
import { storyWords } from '../../src/i18n/storyWords'
import { problemMessage } from '../../src/i18n/problemSentences'
import { useDefinitionsTab } from '../../src/projects/definitions/useDefinitionsTab'
import { createNewProject, OpenProject } from '../../src/projects/session/openProject'
import { createProjectModel } from '../../src/projects/session/projectModel'
import { memoryProjectStore } from '../../src/platform/memoryProjectStore'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

const NOW = '2026-12-10T12:00:00.000Z'
const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }

const STORY = `# The Letter
[decision: Confession = Accept | Refuse]
Marie opens the letter.
[add: Trust]`

/** The Definitions tab over a project held in memory, made from the text given, with the CSS given. */
async function definitionsTabOver(storyText: string, css = '') {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const memory = memoryProjectStore()
    const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)

    await open.saveCss(css)
    const preview = previewImport(storyText, open.project, layout)

    expect(preview.problems.filter(problem => problem.severity === 'error')).toEqual([])
    await open.importText(preview, { type: 'newChapters' }, null)
    const model = createProjectModel(open, error => String(error))
    const definitions = inScope(() => useDefinitionsTab({
        ...model,
        layout,
        locale: () => 'en',
        messages: () => messagesIn('en').definitions,
        words: () => storyWords.en,
        describeProblem: problem => problemMessage(problem, 'en'),
        lineLabel: line => `Line ${String(line)}`,
        describeCssReason: why => cssReasonText(why, 'en'),
        usedNowhere: kind => messagesIn('en').common.usedNowhere({ kind }),
    }))

    return { definitions, model }
}

/** The entry found, failing the test when there is none. */
function found<Entry>(entry: Entry | undefined): Entry {
    if (entry === undefined) {
        throw new Error('No such entry')
    }
    return entry
}

describe('definitions tab', () => {
    it('lists a definition a chapter declares, worded with its place, and moves it into Definitions', async () => {
        const { definitions, model } = await definitionsTabOver(STORY)
        const confession = found(definitions.local.value[0])

        expect(confession.definition).toBe('Confession: Accept | Refuse')
        expect(confession.place).toBe('The Letter · at the start')
        expect(confession.hasUses).toBe(true)

        await definitions.moveHere(confession)
        await nextTick()
        expect(model.message.value).toBe('Confession is now in Definitions. To put it back, press Ctrl+Z in its chapter’s storyboard.')
        expect(definitions.local.value).toEqual([])
        expect(definitions.draft.value).toMatch(/\[decision: Confession = Accept \| Refuse\]/)
    })

    it('lists a counter made by use with where it is first used, and writes its declaration at the end of the text', async () => {
        const { definitions } = await definitionsTabOver(STORY)
        const trust = found(definitions.implicit.value.find(entry => entry.name === 'Trust'))

        expect(trust.place).toBe('first in The Letter · after 1')
        expect(trust.canDeclare).toBe(true)

        definitions.declare(trust)
        expect(definitions.isChanged.value).toBe(true)
        expect(definitions.draft.value.split('\n').at(-1)).toMatch(/^\[counter: Trust/)
    })

    it('lists the problems of the text by line, and saves it once they are fixed', async () => {
        const { definitions, model } = await definitionsTabOver(STORY)

        definitions.edit('[counter: Trust = 2]\n[counter: Trust = many]')
        expect(definitions.problems.value[0]?.lineLabel).toBe('Line 2')
        expect(definitions.hasErrors.value).toBe(true)
        await definitions.save()
        expect(model.message.value).toBeNull()

        definitions.edit('[counter: Trust = 2]')
        await definitions.save()
        expect(model.message.value).toBe('The definitions are saved.')
        expect(definitions.isChanged.value).toBe(false)
        expect(definitions.draft.value).toMatch(/\[counter: Trust = 2\]/)
    })

    it('checks the CSS as it is typed, saying the styles it makes and what it leaves out', async () => {
        const { definitions, model } = await definitionsTabOver(STORY)

        definitions.editCss('.ghost { color: #8af; }\nbody { color: red; }')
        expect(definitions.stylesText.value).toBe('Styles from the CSS: ghost.')
        expect(definitions.leftOut.value).toHaveLength(1)
        expect(definitions.leftOut.value[0]?.reason).toBe(cssReasonText({ code: 'classNamesOnly' }, 'en'))
        expect(definitions.cssTooLongText.value).toBeNull()

        await definitions.saveCss()
        expect(model.message.value).toBe('The CSS is saved; the parts listed are left out.')
        expect(definitions.isCssChanged.value).toBe(false)
    })

    it('points out the pages cut before a class of the CSS grew, which no longer fit the text box', async () => {
        const { definitions } = await definitionsTabOver(
            '# The Letter\n[style: ghost]Who is there, behind the door? Who is there, at night, in the house?',
            '.ghost { color: #8af }',
        )

        expect(definitions.tooLongText.value).toBeNull()
        definitions.editCss('.ghost { color: #8af; font-size: 1.5em }')
        await nextTick()
        expect(definitions.pagesTooLong.value.map(page => page.place)).toEqual(['The Letter · page 1'])
        expect(definitions.tooLongText.value).toMatch(/^1 page no longer fits the text box: its style grew larger/)
    })

    it('asks before leaving with unsaved changes: dropping them goes on, saving them goes on once saved', async () => {
        const { definitions, model } = await definitionsTabOver(STORY)
        const went: string[] = []

        definitions.edit('[counter: Trust = 2]')
        definitions.editCss('.ghost { color: #8af; }')
        definitions.ask(() => went.push('left'))
        expect(definitions.isAsking.value).toBe(true)
        expect(definitions.unsavedQuestion.value).toBe('Your changes to the definitions and the CSS aren’t saved.')

        definitions.answerDiscard()
        expect(went).toEqual(['left'])
        expect(definitions.hasChanges.value).toBe(false)

        definitions.editCss('.ghost { color: #8af; }')
        definitions.ask(() => went.push('left again'))
        await definitions.answerSave()
        expect(went).toEqual(['left', 'left again'])
        expect(model.project.value.css).toBe('.ghost { color: #8af; }')
        expect(definitions.isAsking.value).toBe(false)
    })

    it('asks about the changes of the text when its editing is cancelled, and keeps editing on request', async () => {
        const { definitions } = await definitionsTabOver(STORY)

        definitions.cancelEditing()
        expect(definitions.isAsking.value).toBe(false)
        definitions.edit('[counter: Trust = 2]')
        definitions.cancelEditing()
        expect(definitions.isAsking.value).toBe(true)
        definitions.keepEditing()
        expect(definitions.isAsking.value).toBe(false)
        expect(definitions.isChanged.value).toBe(true)
    })

    it('shows or hides the chapters\' title cards', async () => {
        const { definitions, model } = await definitionsTabOver(STORY)

        await definitions.showTitleCards(true)
        expect(model.project.value.chapterTitleCards).toBe(true)
        expect(model.message.value).toBe('Each chapter now shows its title as it starts.')
    })
})
