import { flattenStoredNodes, previewImport, required, type NameKind } from '@cyberdeck/core'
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
async function indexTabOver(story = STORY, language: 'en' | 'fr' = 'en') {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const memory = memoryProjectStore()
    const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)

    await open.importText(previewImport(story, open.project, layout), { type: 'newChapters' }, null)
    const model = createProjectModel(open, error => String(error))
    const opened: string[] = []
    const revealed: string[] = []
    const focused: string[] = []
    let askedName: { kind: NameKind; id: string } | null = null
    const indexTab = inScope(() => useIndexTab({
        ...model,
        openStoryboard: (chapterId, nodeId) => opened.push(nodeId === undefined ? chapterId : `${chapterId}/${nodeId}`),
        takeIndexFocus: () => {
            const taken = askedName

            askedName = null
            return taken
        },
        locale: () => language,
        messages: () => messagesIn(language).index,
        common: () => messagesIn(language).common,
        words: () => storyWords.en,
        screen: { revealName: key => revealed.push(key), focusRenameField: () => focused.push('rename') },
    }))
    const ask = (name: { kind: NameKind; id: string }) => {
        askedName = name
    }

    return { indexTab, model, open, opened, revealed, focused, ask }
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

        expect([score?.isOpen, score?.details?.values.map(value => value.name), indexTab.sections.value[1]?.isOpen]).toEqual([true, ['starts at 0'], true])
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

describe('the stats of foes in the index', () => {
    const FIGHT = [
        '# One',
        '[stats: Rat has HP 12, Speed 1.50]',
        '[stats: Moth has Wings 2]',
        '[foes: Rat, Rat, Moth]',
        '[choice: Aim on foes]',
        '> Run = Run [cancel]',
        '[add: HP of {Aim} -3]',
        '[flash: red on {Aim}]',
    ].join('\n')

    it('lists each kind with what its stats start at, under a card\'s counter as an example', async () => {
        const { indexTab } = await indexTabOver(FIGHT)

        expect(indexTab.foeStats.value).toEqual({
            entries: [
                { key: expect.any(String) as string, name: 'Rat', statsText: 'HP starts at 12 and Speed starts at 1.50', sizeText: null },
                { key: expect.any(String) as string, name: 'Moth', statsText: 'Wings starts at 2', sizeText: null },
            ],
            example: 'HP of Rat A',
            emptyText: null,
            isOpen: false,
        })
        indexTab.toggleFoeStats(true)
        expect(indexTab.foeStats.value?.isOpen).toBe(true)
    })

    it('gives a kind\'s size apart from its stats when not the usual one, in each language', async () => {
        const sized = (size: string) => FIGHT.replace('[stats: Moth has Wings 2]', `[stats: Moth has Wings 2, ${size}]`)
        const statsOfMoth = async (size: string, language?: 'fr') => {
            const { indexTab } = await indexTabOver(sized(size), language)
            const moth = indexTab.foeStats.value?.entries.find(entry => entry.name === 'Moth')

            return [moth?.statsText, moth?.sizeText]
        }

        expect(await statsOfMoth('drawn twice as large')).toEqual(['Wings starts at 2', 'Size: twice the usual'])
        expect(await statsOfMoth('drawn 1.5 times as large')).toEqual(['Wings starts at 2', 'Size: 1.5 times the usual'])
        expect(await statsOfMoth('drawn 1 times as large')).toEqual(['Wings starts at 2', null])
        expect(await statsOfMoth('drawn twice as large', 'fr')).toEqual(['Wings commence à 2', 'Taille\u00a0: le double de la normale'])
        expect(await statsOfMoth('drawn 0.5 times as large', 'fr')).toEqual(['Wings commence à 2', 'Taille\u00a0: 0,5 fois la normale'])
    })

    it('finds a kind by its name or a stat\'s, and steps aside while one kind of name is shown alone', async () => {
        const { indexTab } = await indexTabOver(FIGHT)

        indexTab.find('wing')
        expect([indexTab.foeStats.value?.entries.map(entry => entry.name), indexTab.foeStats.value?.isOpen]).toEqual([['Moth'], true])
        indexTab.find('nothing')
        expect(indexTab.foeStats.value?.emptyText).toBe(messagesIn('en').index.noFoeStatsOfThatName)
        indexTab.find('')
        indexTab.showKind('decision')
        expect(indexTab.foeStats.value).toBeNull()
    })

    it('takes a decision naming the card aimed at as read, never as given and not tested', async () => {
        const { indexTab } = await indexTabOver(FIGHT)

        expect(indexTab.warnings.value.map(warning => warning.name.name)).toEqual([])
        expect(entriesOf(indexTab, 'decision').map(entry => [entry.name.name, entry.summaryText])).toEqual([['Aim', expect.stringContaining('shown')]])
    })

    it('has no stats of foes for a story giving none', async () => {
        const { indexTab } = await indexTabOver()

        expect(indexTab.foeStats.value).toBeNull()
    })
})

describe('renaming from the index', () => {
    const pageTexts = (model: Awaited<ReturnType<typeof indexTabOver>>['model']) =>
        model.chapters.value.flatMap(chapter => flattenStoredNodes(chapter.nodes)).flatMap(node => node.type === 'page' ? [node.text] : [])

    async function openedOn(kind: NameKind, name: string, story = STORY) {
        const over = await indexTabOver(story)
        const entry = required(entriesOf(over.indexTab, kind).find(candidate => candidate.name.name === name))

        over.indexTab.toggle(entry.name)
        const details = required(entriesOf(over.indexTab, kind).find(candidate => candidate.name.id === entry.name.id)?.details)

        return { ...over, details, id: entry.name.id }
    }

    it('renames a counter, its text following, its field focused, and undoes it', async () => {
        const { indexTab, model, details, focused, id } = await openedOn('counter', 'Score')

        indexTab.startRenaming(required(details.renamable), 'Score')
        await nextTick()
        expect([indexTab.renaming.value?.label, indexTab.renaming.value?.name, focused]).toEqual(['New name for Score', 'Score', ['rename']])
        expect(entriesOf(indexTab, 'counter')[0]?.details?.isRenamingHere).toBe(true)
        indexTab.writeName('  Points  ')
        await indexTab.confirmRenaming()
        expect(indexTab.renaming.value).toBeNull()
        expect(model.project.value.counters.map(counter => [counter.id, counter.name, counter.formerNames])).toEqual([[id, 'Points', ['Score']]])
        expect(pageTexts(model)).toEqual(['Score {Points}.'])
        expect(model.message.value).toBe('Score is now Points. The text follows, and saves made before still find it.')
        expect(indexTab.undoText.value).toBe('Undo: Points back to Score')

        await indexTab.undoRenaming()
        expect(model.project.value.counters.map(counter => [counter.name, counter.formerNames])).toEqual([['Score', undefined]])
        expect(pageTexts(model)).toEqual(['Score {Score}.'])
        expect([indexTab.undoText.value, model.message.value]).toEqual([null, 'Score has its name back.'])
    })

    it('renames a decision\'s value, and says why a name is refused, keeping it to be set right', async () => {
        const { indexTab, model, details } = await openedOn('decision', 'Mood')
        const angry = required(details.values.find(value => value.name === 'Angry'))

        indexTab.startRenaming(required(angry.entry), angry.name)
        expect(entriesOf(indexTab, 'decision').find(entry => entry.name.name === 'Mood')?.details?.values.map(value => value.isRenaming)).toEqual([false, true])
        indexTab.writeName('calm')
        await indexTab.confirmRenaming()
        expect(indexTab.renaming.value?.problemText).toBe('Another value is already named “calm”.')
        indexTab.writeName('Sulky | Cross')
        await indexTab.confirmRenaming()
        expect(indexTab.renaming.value?.problemText).toContain('“Sulky | Cross” would not read as one name')
        indexTab.writeName(' ')
        await indexTab.confirmRenaming()
        expect(indexTab.renaming.value?.problemText).toBe('Give it a name.')
        indexTab.writeName('Furious')
        expect(indexTab.renaming.value?.problemText).toBeNull()
        await indexTab.confirmRenaming()
        expect(model.project.value.decisions.find(decision => decision.name === 'Mood')?.values.map(value => [value.name, value.formerNames]))
            .toEqual([['Calm', undefined], ['Furious', ['Angry']]])
    })

    it('notes the pictures found by a value\'s name, which keep theirs, and nothing for a value naming none', async () => {
        const story = ['# One', '[decision: Foe = rat | moth]', '[set: Foe = moth]', '[enter: foe attack-{Foe}]', '[bg: lair-{Foe}]', 'It strikes.']
        const { indexTab, details } = await openedOn('decision', 'Foe', story.join('\n'))
        const value = (name: string) => required(details.values.find(candidate => candidate.name === name))

        indexTab.startRenaming(required(value('moth').entry), 'moth')
        expect(indexTab.renaming.value?.picturesNote).toBe(
            'The pictures attack-moth (foe) and lair-moth are named after this value: they keep their names, '
            + 'and the story will stop finding them unless you rename them too.',
        )
        indexTab.startRenaming(required(details.renamable), 'Foe')
        expect(indexTab.renaming.value?.picturesNote).toBeNull()
    })

    it('refuses the name of another kind of entry, and closes on the name it bears or on cancelling', async () => {
        const { indexTab, model, details } = await openedOn('decision', 'Route')

        indexTab.startRenaming(required(details.renamable), 'Route')
        indexTab.writeName('score')
        await indexTab.confirmRenaming()
        expect(indexTab.renaming.value?.problemText).toBe('A counter is already named “score”.')
        indexTab.writeName('Route')
        await indexTab.confirmRenaming()
        expect([indexTab.renaming.value, model.message.value]).toEqual([null, null])
        indexTab.startRenaming(required(details.renamable), 'Route')
        indexTab.cancelRenaming()
        expect(indexTab.renaming.value).toBeNull()
    })

    it('offers no renaming of a dungeon\'s decision, but of its values', async () => {
        const story = ['[dungeon: Cellar]', '# # #', '# D #', '[end]', '[at D: way out = Drain]', '# One', '[walk: Cellar from D facing east]']
        const { indexTab } = await indexTabOver(story.join('\n'))
        const cellar = required(entriesOf(indexTab, 'decision').find(entry => entry.name.name === 'Cellar'))

        indexTab.toggle(cellar.name)
        const details = required(entriesOf(indexTab, 'decision').find(entry => entry.name.name === 'Cellar')?.details)

        expect([details.renamable, details.values.map(value => value.entry?.kind)]).toEqual([null, ['value']])
    })
})
