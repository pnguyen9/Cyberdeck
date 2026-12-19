import { previewImport, required, type NameKind } from '@cyberdeck/core'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { storyWords } from '../../src/i18n/storyWords'
import { createNewProject, OpenProject } from '../../src/projects/session/openProject'
import { createProjectModel } from '../../src/projects/session/projectModel'
import { useIndexTab } from '../../src/projects/useIndexTab'
import { memoryProjectStore } from '../../src/platform/memoryProjectStore'
import { messagesIn } from '../../src/i18n/messages'

afterEach(stopScopes)

const NOW = '2026-12-10T12:00:00.000Z'
const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }
const STORY = [
    '# One',
    '[counter: Score]',
    '[add: Score]',
    '[decision: Mood = Calm | Angry]',
    '[set: Mood = Calm]',
    '[decision: Route = Left | Right]',
    '[if: Route is Left]',
    'Score {Score}.',
    '[end]',
].join('\n')

/**
 * The Index over a project of the story above, held in memory, with the places it opened in the
 * storyboard, the names it brought into view, and what asks it to show a name.
 */
async function indexTabOver(story = STORY) {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const memory = memoryProjectStore()
    const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)

    await open.importText(previewImport(story, open.project, layout), { type: 'newChapters' }, null)
    const model = createProjectModel(open, error => String(error))
    const opened: string[] = []
    const revealed: string[] = []
    let askedName: { kind: NameKind; id: string } | null = null
    const indexTab = inScope(() => useIndexTab({
        ...model,
        openStoryboard: (chapterId, nodeId) => opened.push(nodeId === undefined ? chapterId : `${chapterId}/${nodeId}`),
        takeIndexFocus: () => {
            const taken = askedName

            askedName = null
            return taken
        },
        locale: () => 'en',
        messages: () => messagesIn('en').index,
        common: () => messagesIn('en').common,
        words: () => storyWords.en,
        screen: { revealName: key => revealed.push(key) },
    }))
    const ask = (name: { kind: NameKind; id: string }) => {
        askedName = name
    }

    return { indexTab, model, opened, revealed, ask }
}

const entriesOf = (indexTab: Awaited<ReturnType<typeof indexTabOver>>['indexTab'], kind: NameKind) =>
    indexTab.sections.value.find(section => section.kind === kind)?.names ?? []

describe('index tab', () => {
    it('words what looks forgotten, what changes how the story plays first', async () => {
        const { indexTab } = await indexTabOver()
        const warnings = indexTab.warnings.value

        expect(warnings.map(warning => [warning.severity, warning.kindLabel, warning.name.name, warning.leadsSomewhere])).toEqual([
            ['warning', 'Decision', 'Route', true],
            ['notice', 'Decision', 'Mood', true],
        ])
        expect(warnings[0]?.text).toContain('no choice or [set] gives it a value')
    })

    it('lists each kind of name worded, a search finding a decision by its value', async () => {
        const { indexTab } = await indexTabOver()
        const [score] = entriesOf(indexTab, 'counter')

        expect([score?.name.name, score?.homeText, score?.details]).toEqual(['Score', 'declared in One · at the start', null])
        expect(entriesOf(indexTab, 'memory')).toEqual([])
        expect(indexTab.sections.value.find(section => section.kind === 'memory')?.emptyText).toBe(messagesIn('en').index.noneYet({ kind: 'memory' }))

        indexTab.find('angr')
        expect(entriesOf(indexTab, 'decision').map(entry => [entry.name.name, entry.matchedText])).toEqual([['Mood', ' · value Angry']])
        expect(indexTab.sections.value.every(section => section.isOpen)).toBe(true)
        expect(indexTab.sections.value.find(section => section.kind === 'counter')?.emptyText).toBe(messagesIn('en').index.noneOfThatName({ kind: 'counter' }))
    })

    it('opens the name it was asked to show, then brings it into view', async () => {
        const { indexTab, revealed, ask } = await indexTabOver()
        const scoreId = required(entriesOf(indexTab, 'counter')[0]).name.id

        ask({ kind: 'counter', id: scoreId })
        indexTab.showAskedName()
        const [score] = entriesOf(indexTab, 'counter')

        expect([score?.isOpen, score?.details?.values, indexTab.sections.value[1]?.isOpen]).toEqual([true, ['starts at 0'], true])
        expect(score?.details?.useGroups.map(group => group.heading)).toEqual(['declared · 1', 'changed · 1', 'shown · 1'])
        expect(revealed).toEqual([])
        await nextTick()
        expect(revealed).toEqual([`counter:${scoreId}`])
    })

    it('leads a place to the storyboard, and toggles a name open and closed', async () => {
        const { indexTab, opened } = await indexTabOver()
        const mood = required(entriesOf(indexTab, 'decision').find(entry => entry.name.name === 'Mood')).name

        indexTab.toggle(mood)
        const details = required(entriesOf(indexTab, 'decision').find(entry => entry.name.id === mood.id)?.details)
        const place = required(details.useGroups[0]?.uses[0])

        indexTab.openPlace(place)
        expect(opened).toEqual([`${place.documentId}/${required(place.nodeId)}`])
        indexTab.toggle(mood)
        expect(entriesOf(indexTab, 'decision').find(entry => entry.name.id === mood.id)?.isOpen).toBe(false)
    })

    it('sets when a name and the endings are shown to players, an unknown choice showing them never', async () => {
        const { indexTab } = await indexTabOver()
        const score = required(entriesOf(indexTab, 'counter')[0]).name

        await indexTab.setShown(score.id, 'whileNotZero')
        indexTab.toggle(score)
        expect(entriesOf(indexTab, 'counter')[0]?.details?.shown).toBe('whileNotZero')
        await indexTab.setShown(score.id, 'sometimes')
        expect(entriesOf(indexTab, 'counter')[0]?.details?.shown).toBe('never')
        await indexTab.setShownEndings('afterAnEnding')
        expect(indexTab.endingsShown.value).toBe('afterAnEnding')
    })

    it('lists dungeons walked, their marks open, their marks’ uses worded by letter, and one nobody walks', async () => {
        const { indexTab, opened } = await indexTabOver([
            '[dungeon: Cellar]',
            '# # # #',
            '# S R #',
            '# # D #',
            '[end]',
            '[at R: play Rats, once]',
            '[at D: way out = Drain]',
            '[dungeon: Attic]',
            '# # #',
            '# U #',
            '[end]',
            '[at U: way out = Ladder]',
            '# One',
            '[walk: Cellar from S facing east]',
            'Out.',
            '# Scene: Rats',
            'Rats.',
        ].join('\n'))

        expect(indexTab.warnings.value.map(warning => [warning.kindLabel, warning.name.name, warning.text])).toEqual([
            ['Dungeon', 'Attic', messagesIn('en').index.warning.dungeonNeverWalked],
        ])
        const [cellar, attic] = entriesOf(indexTab, 'dungeon')

        expect([cellar?.name.name, cellar?.homeText, cellar?.summaryText]).toEqual(['Cellar', '1 place', 'walked'])
        expect(attic?.summaryText).toBe('used nowhere')
        indexTab.toggle(required(cellar).name)
        const [opening] = entriesOf(indexTab, 'dungeon')

        expect(opening?.details?.marks).toEqual([{ letter: 'R', text: 'play Rats, once' }, { letter: 'D', text: 'way out = Drain' }])
        const decision = entriesOf(indexTab, 'decision').find(entry => entry.name.name === 'Cellar')

        expect(decision?.homeText).toBe('made by its dungeon')
        indexTab.toggle(required(decision).name)
        const given = entriesOf(indexTab, 'decision').find(entry => entry.name.name === 'Cellar')?.details?.useGroups[0]?.uses[0]

        expect(given?.roleText).toBe('given Drain by mark D')
        indexTab.openPlace(required(given))
        expect(opened).toHaveLength(1)
    })
})
