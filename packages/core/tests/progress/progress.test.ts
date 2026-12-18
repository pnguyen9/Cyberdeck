import { describe, expect, it } from 'vitest'
import {
    decisionsTestedFrom,
    emptyProgress,
    exploreStory,
    layOutProgressMap,
    optionLabel,
    mergeProgress,
    parseProgress,
    recordChoiceReached,
    recordOptionPicked,
    parseSave,
    toSave,
    recordEndReached,
    recordPageRead,
    recordIllustrationSeen,
    recordLasting,
    withLasting,
    stateFromSave,
    StoryRuntime,
    type PendingOption,
    type PlayableStory,
    type ProgressData,
} from '../../src/index'
import { storyFromText } from '../runtime/storyFromText'
import { pointKeyOf, stagedPointKeyOf } from '../../src/progress/progress'
import { findGuidedPath } from '../../src/progress/guidedSearch'
import { required } from '../../src/shared/required'

const NOW = '2026-10-26T12:00:00.000Z'

/** Mood is tested again at the door; the hat only right after it is chosen. */
const STORY = [
    '[choice: Mood]', '> Smile = Happy', '> Frown = Sad',
    '[if: Mood is Happy]', 'You smile.', '[else]', 'You frown.', '[end]',
    '[choice: Hat]', '> Red hat = Red', '> Blue hat = Blue',
    '[if: Hat is Red]', 'Red.', '[else]', 'Blue.', '[end]',
    '[choice: Door]', '> Open = Open', '> Leave = Leave',
    '[if: Door is Open]', '[if: Mood is Happy]', 'A party!', '[ending: Party]', '[end]', 'Empty.', '[ending: Empty]', '[end]',
    'You leave.',
]

/** Plays like Datajack does, recording progress at every stop, picking the options named in turn. */
function play(
    story: PlayableStory,
    progress: ProgressData,
    optionTexts: string[],
    runtime = startedRuntime(story),
    arrivedBy: PendingOption | null = null,
): ProgressData {
    let pending = arrivedBy
    const remaining = [...optionTexts]

    for (;;) {
        const step = runtime.snapshot.step

        if (step.type === 'page') {
            progress = recordPageRead(progress, step.page.id)
            runtime.next()
        } else if (step.type === 'choice') {
            const recorded = recordChoiceReached(progress, story, runtime.exportState(), pending, NOW)

            progress = recorded.progress
            const wanted = remaining.shift()
            const option = step.choice.options.find(candidate => candidate.text === wanted)

            if (option === undefined) {
                throw new Error(`No option ${String(wanted)} among ${step.choice.options.map(candidate => candidate.text).join(', ')}`)
            }
            pending = { pointKey: recorded.pointKey, optionId: option.id }
            runtime.choose(option.id)
        } else if (step.type === 'end') {
            return recordEndReached(progress, step.endingId, pending)
        }
    }
}

function startedRuntime(story: PlayableStory) {
    const runtime = new StoryRuntime(story)

    runtime.start(0)
    return runtime
}

describe('progress', () => {
    it('merges paths that agree on the decisions still tested, and keeps the others apart', () => {
        const story = storyFromText(STORY)
        let progress = play(story, emptyProgress(story), ['Smile', 'Red hat', 'Open'])

        progress = play(story, progress, ['Smile', 'Blue hat', 'Open'])

        expect(progress.points).toHaveLength(3)
        const hat = required(progress.points[1])

        expect(hat.taken.map(option => option.next)).toEqual([
            { type: 'point', key: required(progress.points[2]).key },
            { type: 'point', key: required(progress.points[2]).key },
        ])

        progress = play(story, progress, ['Frown', 'Red hat', 'Leave'])
        expect(progress.points).toHaveLength(5)
        expect(progress.endingIds.map(endingId => story.project.endings.find(ending => ending.id === endingId)?.name)).toEqual(['Party'])
    })

    it('does not tell points apart by what the profile carries between playthroughs, and plays from them with what it holds now', () => {
        const story = storyFromText([
            '[counter lasting: Money = 100]',
            'At the table.',
            '[choice: Table]',
            '> Play = Play',
            '> Leave = Leave',
            '[if: Table is Play]',
            '[add: Money 50]',
            '[end]',
            '[if: Money >= 200]',
            '[ending: Rich]',
            '[end]',
            '[ending: Done]',
        ])
        const playThrough = (progress: ProgressData) => {
            const runtime = new StoryRuntime(story)

            runtime.useLasting(progress.lasting ?? { decisions: {}, counters: {} })
            runtime.start(0)
            const played = play(story, progress, ['Play'], runtime)

            return recordLasting(played, runtime.lastingValues)
        }
        const twice = playThrough(playThrough(emptyProgress(story)))

        expect(twice.points).toHaveLength(1)
        const moneyId = required(story.project.counters.find(counter => counter.name === 'Money')).id
        const atPoint = stateFromSave(story, required(twice.points[0]).save, () => 0)
        const fromPoint = withLasting(story, atPoint, required(twice.lasting))

        expect([atPoint.counters[moneyId], fromPoint.counters[moneyId]]).toEqual([undefined, 200])
    })

    it('keeps apart arrivals at a choice inside a loop that differ on what the loop tests before it', () => {
        const story = storyFromText([
            '[decision: Book = Read]',
            '[loop]',
            '[if: Book is Read]', 'You know this place now.', '[end]',
            '[choice: Where]', '> The library = Library', '> The park = Park', '> Go home = Home',
            '[if: Where is Library]', '[set: Book = Read]', '[else if: Where is Home]', '[break]', '[end]',
            '[end]',
            'Home.',
        ])
        // Before the book is read, and after: two points. The place picked the round before is no
        // matter, the choice giving it again before anything tests it.
        const progress = play(story, emptyProgress(story), ['The park', 'The library', 'The park', 'Go home'])

        expect(progress.points).toHaveLength(2)
    })

    it('links an option to every point it led to, the next one told apart by a value drawn after it', () => {
        const story = storyFromText([
            '[counter: Coin = 0]',
            '[choice: Wake]', '> Get up = Up', '> Sleep in = In',
            '[set: Coin = random 1 2]',
            '[choice: Walk]', '> Walk = Walk',
            '[if: Coin is 1]', 'Heads.', '[else]', 'Tails.', '[end]',
        ])
        let progress = emptyProgress(story)

        // Played with one seed after another until both heads and tails were drawn.
        for (let seed = 0; seed < 50 && progress.points.length < 3; seed++) {
            const runtime = new StoryRuntime(story)

            runtime.start(seed)
            progress = play(story, progress, ['Get up', 'Walk'], runtime)
        }
        const walks = progress.points.filter(point => point.choiceId !== required(progress.points[0]).choiceId)

        expect(walks).toHaveLength(2)
        expect(required(progress.points[0]).taken).toEqual(
            walks.map(walk => ({ optionId: required(required(progress.points[0]).taken[0]).optionId, next: { type: 'point', key: walk.key } })),
        )
    })

    it('records the pages read once', () => {
        const story = storyFromText(STORY)
        const progress = play(story, emptyProgress(story), ['Smile', 'Red hat', 'Open'])

        expect(progress.readPageIds).toHaveLength(3)
        expect(recordPageRead(progress, required(progress.readPageIds[0]))).toBe(progress)
    })

    it('resumes a point exactly, so that another option joins the same map', () => {
        const story = storyFromText(STORY)
        let progress = play(story, emptyProgress(story), ['Frown', 'Red hat', 'Open'])
        const door = required(progress.points[2])

        const runtime = new StoryRuntime(story)

        runtime.restoreState(stateFromSave(story, door.save, () => 0))
        progress = play(story, progress, ['Leave'], runtime)

        expect(progress.points).toHaveLength(3)
        const empty = required(story.project.endings.find(ending => ending.name === 'Empty'))

        expect(required(progress.points[2]).taken.map(option => option.next)).toEqual([
            { type: 'end', endingId: empty.id },
            { type: 'end', endingId: null },
        ])
    })

    it('resumes a choice reached with a decision unset at the same point, and joins points keyed the way they were before', () => {
        const story = storyFromText([
            '[choice: Seen]', '> Library = Library', '[unset: Seen]',
            '[loop]', '[choice: Where]', '> Library = Library [if: Seen is not Library]', '> Home = Home',
            '[if: Where is Home]', '[break]', '[end]', '[set: Seen = Library]', '[end]', 'Home.',
        ])
        const runtime = startedRuntime(story)
        const first = runtime.snapshot.step

        runtime.choose(first.type === 'choice' ? required(first.choice.options[0]).id : '')
        const reached = recordChoiceReached(emptyProgress(story), story, runtime.exportState(), null, NOW)

        // Through a save, as when the map is closed or a point played from: the decision unset is no longer there.
        const resumed = new StoryRuntime(story)

        resumed.restoreState(stateFromSave(story, toSave(story, runtime.exportState(), NOW), () => 0))
        const again = recordChoiceReached(reached.progress, story, resumed.exportState(), null, NOW)

        expect([again.progress.points.length, again.pointKey]).toEqual([1, reached.pointKey])

        const point = required(reached.progress.points[0])
        const keyBefore = pointKeyOf(point.choiceId, point.save, decisionsTestedFrom(story, point.choiceId), { keepsUnset: true })

        expect(keyBefore).not.toBe(point.key)
        const joined = recordChoiceReached(
            { ...reached.progress, points: [{ ...point, key: keyBefore }] },
            story,
            runtime.exportState(),
            null,
            NOW,
        )

        expect([joined.progress.points.length, joined.pointKey]).toEqual([1, keyBefore])
    })

    it('records each illustration seen once, ignoring a page without one', () => {
        const story = storyFromText(STORY)
        const seen = recordIllustrationSeen(recordIllustrationSeen(emptyProgress(story), 'sunset'), 'harbour')

        expect(seen.illustrationIds).toEqual(['sunset', 'harbour'])
        expect(recordIllustrationSeen(seen, 'sunset')).toBe(seen)
        expect(recordIllustrationSeen(seen, null)).toBe(seen)
    })

    it('reads back the illustrations seen, dropping what is not a name', () => {
        const story = storyFromText(STORY)
        const written = { ...JSON.parse(JSON.stringify(emptyProgress(story))), illustrationIds: ['sunset', 7, null, 'harbour'] }

        expect(parseProgress(written)?.illustrationIds).toEqual(['sunset', 'harbour'])
    })

    it('reads back what it wrote, dropping what is broken', () => {
        const story = storyFromText(STORY)
        const progress = play(story, emptyProgress(story), ['Smile', 'Red hat', 'Open'])
        const written = JSON.parse(JSON.stringify(progress))

        expect(parseProgress(written)).toEqual(progress)

        written.points[0].save = { broken: true }
        expect(parseProgress(written)?.points).toHaveLength(2)
        expect(parseProgress({ progressFormat: 2 })).toBeNull()
    })
})

describe('the map', () => {
    it('searches for an ending only some values open, and draws its way', () => {
        // Three days, each raising one bond: only a player who chose Mika twice may see her ending.
        const days = [1, 2, 3].flatMap(day => [
            `[choice: Day${String(day)}]`,
            '> Mika = Mika',
            '> Sota = Sota',
            '> Rest = Rest',
            `[if: Day${String(day)} is Mika]`,
            '[add: MikaBond 1]',
            `[else if: Day${String(day)} is Sota]`,
            '[add: SotaBond 1]',
            '[end]',
            `Day ${String(day)} ends.`,
        ])
        const story = storyFromText([
            '[counter: MikaBond = 0]',
            '[counter: SotaBond = 0]',
            ...days,
            '[choice: Evening]',
            '> Find Mika = Mika [if: MikaBond >= 2]',
            '> Go home = Home',
            '[if: Evening is Mika]',
            '[ending: Fireworks]',
            '[end]',
            '[ending: Quiet]',
        ])
        const fireworks = required(required(story.chapters[0]).nodes.flatMap(function find(node): string[] {
            return node.type === 'ending' && story.project.endings.find(ending => ending.id === node.endingId)?.name === 'Fireworks'
                ? [node.id]
                : node.type === 'condition'
                    ? node.branches.flatMap(branch => branch.nodes.flatMap(find))
                    : []
        })[0])
        const path = findGuidedPath(story, fireworks)

        expect(path).not.toBeNull()
        const { progress, isWhole } = exploreStory(story, () => 0)

        expect([progress.endingIds.length, isWhole]).toEqual([2, true])
        // The option only those values open is played from the map from a path where it is offered.
        const evening = required(
            layOutProgressMap(progress, story).nodes.flatMap(node => node.type === 'point' && node.decisionName === 'Evening' ? [node] : [])[0],
        )
        const mika = evening.options.find(option => option.text === 'Find Mika')
        const runtime = new StoryRuntime(story)

        runtime.restoreState(stateFromSave(story, mika?.offeredIn ?? evening.point.save, () => 0))
        const step = runtime.snapshot.step

        expect(step.type === 'choice' && step.choice.options.map(option => option.text)).toEqual(['Find Mika', 'Go home'])
    })

    it('draws a choice a loop asks again as a point after the first, every line going forward', () => {
        // Two stops of an afternoon, each a place and, at the shop, a scene with its own choice.
        const story = storyFromText([
            '[set: Slots = 0]',
            '[loop]',
            '[choice: Where]',
            '> The shop = Shop',
            '> The library = Library',
            '[if: Where is Shop]',
            '[play: Shop]',
            '[end]',
            '[add: Slots 1]',
            '[if: Slots >= 2]',
            '[break]',
            '[end]',
            '[end]',
            '[ending: Home]',
            '',
            '# Scene: Shop',
            '[choice: Dango]',
            '> Sweet = Sweet',
            '> Plain = Plain',
            'Thanks!',
        ])
        const map = layOutProgressMap(exploreStory(story, () => 0).progress, story)
        const columnOf = new Map(map.nodes.map(node => [node.key, node.column]))
        const names = map.nodes.flatMap(node => node.type === 'point' ? [node.decisionName] : []).sort()

        expect(names).toEqual(['Dango', 'Dango', 'Where', 'Where'])
        expect(map.edges.every(edge => required(columnOf.get(edge.to)) > required(columnOf.get(edge.from)))).toBe(true)
    })

    it('explores every path of the story, each choice one point, every option taken, every ending found', () => {
        const story = storyFromText(STORY)
        const { progress, isWhole } = exploreStory(story, () => 0)
        const map = layOutProgressMap(progress, story)

        expect(isWhole).toBe(true)
        expect([...progress.endingIds].sort()).toEqual(story.project.endings.map(ending => ending.id).sort())
        expect(map.nodes.every(node => node.type !== 'point' || node.options.every(option => option.isTaken))).toBe(true)
        expect(map.nodes.filter(node => node.type === 'point').map(node => node.decisionName).sort()).toEqual(['Door', 'Hat', 'Mood'])
    })

    it('lays points out left to right, lanes per option, endings last', () => {
        const story = storyFromText(STORY)
        let progress = play(story, emptyProgress(story), ['Smile', 'Red hat', 'Open'])

        progress = play(story, progress, ['Frown', 'Blue hat', 'Leave'])
        const map = layOutProgressMap(progress, story)

        const shown = map.nodes.map(node => {
            const place = `@${String(node.column)},${String(node.row)}`

            if (node.type !== 'point') return `end ${node.endingName ?? '(plain)'} ${place}`
            const options = node.options.map(option => `${option.text}${option.isTaken ? '' : '?'}`)

            return `${node.decisionName} ${place} [${options.join(', ')}]`
        })

        expect(shown).toEqual([
            'Mood @0,0 [Smile, Frown]',
            'Hat @1,0 [Red hat, Blue hat?]',
            'Door @2,0 [Open, Leave?]',
            'Hat @1,1 [Red hat?, Blue hat]',
            'Door @2,1 [Open?, Leave]',
            'end Party @3,0',
            'end (plain) @3,1',
        ])
        expect(map.edges).toHaveLength(6)
        expect([map.endingsReached, map.endingsTotal]).toEqual([1, 2])
    })
})

describe('the map of what was played', () => {
    it('joins paths that reach a choice with different stages, and keeps points recorded with the stage', () => {
        const lines = [
            '[choice: Way]',
            '> Park = Park',
            '> Street = Street',
            '[if: Way is Park]',
            '[bg: park]',
            '[enter: marie]',
            'Trees.',
            '[else]',
            '[bg: street]',
            'Cars.',
            '[end]',
            '[choice: Then]',
            '> Home = Home',
            'Done.',
        ]
        const story = storyFromText(lines)
        let progress = play(story, emptyProgress(story), ['Park', 'Home'])

        progress = play(story, progress, ['Street', 'Home'])
        expect(progress.points.map(point => point.choiceId === required(story.chapters[0]).nodes.at(-2)?.id ? 'Then' : 'Way')).toEqual([
            'Way',
            'Then',
        ])

        // A point keyed the way it was before 3.2, the stage in its key: the same arrival joins it.
        const runtime = startedRuntime(story)
        const first = runtime.snapshot.step

        runtime.choose(first.type === 'choice' ? required(first.choice.options[0]).id : '')

        while (runtime.snapshot.step.type === 'page') {
            runtime.next()
        }
        const fresh = recordChoiceReached(emptyProgress(story), story, runtime.exportState(), null, NOW).progress
        const point = required(fresh.points[0])
        const legacyKey = stagedPointKeyOf(point.choiceId, point.save, decisionsTestedFrom(story, point.choiceId))

        expect(legacyKey).not.toBe(point.key)
        const legacy = { ...fresh, points: [{ ...point, key: legacyKey }] }
        const joined = recordChoiceReached(legacy, story, runtime.exportState(), null, NOW)

        expect([joined.progress.points.length, joined.pointKey]).toEqual([1, legacyKey])
    })

    it('marks an option taken when picked, and links it to the next choice after the game was left and resumed', () => {
        const story = storyFromText(STORY)
        const runtime = startedRuntime(story)
        const onAPage = () => runtime.snapshot.step.type === 'page'

        while (onAPage()) {
            runtime.next()
        }
        const reached = recordChoiceReached(emptyProgress(story), story, runtime.exportState(), null, NOW)
        const step = runtime.snapshot.step
        const smile = step.type === 'choice' ? required(step.choice.options[0]).id : ''
        const picked = { pointKey: reached.pointKey, optionId: smile }
        let progress = recordOptionPicked(reached.progress, picked)

        expect(progress.points[0]?.taken).toEqual([{ optionId: smile, next: null }])
        runtime.choose(smile)
        // Left on the page after the choice: the autosave keeps the option picked.
        const autosave = parseSave(JSON.parse(JSON.stringify({ ...toSave(story, runtime.exportState(), NOW), arrivedBy: picked })))

        expect(autosave?.arrivedBy).toEqual(picked)

        while (onAPage()) {
            runtime.next()
        }
        progress = recordChoiceReached(progress, story, runtime.exportState(), autosave?.arrivedBy ?? null, NOW).progress
        expect(progress.points[0]?.taken).toEqual([{ optionId: smile, next: { type: 'point', key: required(progress.points[1]).key } }])
    })

    it('shows each option with the values its point held, as the choice did', () => {
        const story = storyFromText([
            '[counter: Money = 1000.00]',
            '[choice: Bet]',
            '> Ten = Ten',
            '> Everything: {Money} dollars = All',
            'Done.',
        ])
        const progress = play(story, emptyProgress(story), ['Everything: 1,000.00 dollars'])
        const point = layOutProgressMap(progress, story).nodes.find(node => node.type === 'point')

        expect(point?.type === 'point' ? point.options.map(option => option.text) : null).toEqual(['Ten', 'Everything: 1,000.00 dollars'])
    })
})

describe('progress brought from elsewhere', () => {
    it('joins what either reached, each point with the options taken in both, the lasting values brought', () => {
        const story = storyFromText(['Hello.'])
        const base = emptyProgress(story)
        const save = { saveFormat: 1 } as unknown as ProgressData['points'][number]['save']
        const own: ProgressData = {
            ...base,
            points: [
                {
                    key: 'door',
                    chapterId: 'c',
                    choiceId: 'door',
                    reachedAt: NOW,
                    save,
                    taken: [
                        { optionId: 'open', next: { type: 'end', endingId: 'out' } },
                        { optionId: 'knock', next: null },
                    ],
                },
            ],
            endingIds: ['out'],
            readPageIds: ['p1'],
            illustrationIds: ['sunset'],
            lasting: { decisions: {}, counters: { Coins: 1 } },
        }
        const brought: ProgressData = {
            ...base,
            points: [
                {
                    key: 'door',
                    chapterId: 'c',
                    choiceId: 'door',
                    reachedAt: NOW,
                    save,
                    taken: [
                        { optionId: 'knock', next: { type: 'point', key: 'hall' } },
                        { optionId: 'open', next: null },
                    ],
                },
                { key: 'hall', chapterId: 'c', choiceId: 'hall', reachedAt: NOW, save, taken: [] },
            ],
            endingIds: ['in'],
            readPageIds: ['p1', 'p2'],
            illustrationIds: ['harbour', 'sunset'],
            lasting: { decisions: {}, counters: { Coins: 7 } },
        }
        const merged = mergeProgress(own, brought)

        expect(merged.points.map(point => point.key)).toEqual(['door', 'hall'])
        expect(required(merged.points[0]).taken).toEqual([
            { optionId: 'open', next: { type: 'end', endingId: 'out' } },
            { optionId: 'knock', next: { type: 'point', key: 'hall' } },
        ])
        expect([merged.endingIds, merged.readPageIds, merged.illustrationIds, merged.lasting]).toEqual([
            ['out', 'in'],
            ['p1', 'p2'],
            ['sunset', 'harbour'],
            { decisions: {}, counters: { Coins: 7 } },
        ])
    })
})

describe('points of the map', () => {
    it('lead to their next points in the order of their options, whatever order they were played in, so that lines do not cross', () => {
        const story = storyFromText([
            '[choice: Door]',
            '> Open = Open',
            '> Leave = Leave',
            '[if: Door is Open]',
            'In.',
            '[ending: Party]',
            '[end]',
            'Out.',
            '[ending: Gone]',
        ])
        let progress = play(story, emptyProgress(story), ['Leave'])

        progress = play(story, progress, ['Open'])
        const ends = layOutProgressMap(progress, story).nodes.flatMap(node =>
            node.type === 'end' ? [`${String(node.endingName)} @${String(node.row)}`] : [])

        expect(ends.sort()).toEqual(['Gone @1', 'Party @0'])
    })

    it('are not told apart by a value the story always gives again before testing it', () => {
        const story = storyFromText([
            '[counter: Pick = 0]',
            '[loop]',
            '[choice: Where]', '> The shop = Shop', '> Home = Home',
            '[if: Where is Home]', '[break]', '[end]',
            '[play: Extra]',
            '[end]',
            'Home.',
            '# Scene: Extra',
            '[set: Pick = random 1 3]',
            '[if: Pick is 1]', 'One.', '[else]', 'Another.', '[end]',
        ])
        // Whatever was drawn the first time, coming back to the choice is the same point.
        const progress = play(story, emptyProgress(story), ['The shop', 'The shop', 'The shop', 'Home'])

        expect(progress.points).toHaveLength(1)
    })
})

describe('lines of the map', () => {
    const STOPS = [
        '[choice: Where]',
        '> The shop = Shop',
        '> Head straight home = Home',
        '[if: Where is Shop]',
        '[choice: Dango]',
        '> Sweet = Sweet',
        '> Plain = Plain',
        '[end]',
        '[choice: Night]',
        '> Sleep = Sleep',
        'Done.',
    ]

    it('say the option they follow where their point branches: its text, or its value when the text is long', () => {
        const story = storyFromText(STOPS)
        const map = layOutProgressMap(exploreStory(story, () => 0).progress, story)
        const names = new Map(map.nodes.map(node => [node.key, node.type === 'point' ? node.decisionName : 'end']))
        const lines = map.edges.map(edge => `${String(names.get(edge.from))} > ${String(names.get(edge.to))}: ${edge.label ?? '-'}`).sort()

        expect(lines).toEqual([
            'Dango > Night: Plain',
            'Dango > Night: Sweet',
            'Night > end: -',
            'Where > Dango: The shop',
            'Where > Night: Home',
        ])
    })

    it('cut a value too long as well', () => {
        expect([
            optionLabel('Decorations', 'Decor'),
            optionLabel('The cashier’s table', 'Cash'),
            optionLabel('Climb the library stairs', 'ClimbTheLibraryStairs'),
        ]).toEqual(['Decorations', 'Cash', 'ClimbTheLibra…'])
    })

    it('go under a point in their way, below its row, and straight on when none is', () => {
        const story = storyFromText(STOPS)
        const map = layOutProgressMap(exploreStory(story, () => 0).progress, story)
        const nodeOf = new Map(map.nodes.map(node => [node.key, node]))
        const home = required(map.edges.find(edge => edge.label === 'Home'))
        const dango = required(map.nodes.find(node => node.type === 'point' && node.decisionName === 'Dango'))

        // Home skips the column of Dango, which stands on its row.
        expect([required(nodeOf.get(home.from)).row, dango.row, required(nodeOf.get(home.to)).row]).toEqual([0, 0, 0])
        expect(home.under).toBe(0)
        expect(map.edges.filter(edge => edge !== home).every(edge => edge.under === null)).toBe(true)
    })
})
