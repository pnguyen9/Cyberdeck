import { describe, expect, it } from 'vitest'
import {
    emptyProgressOf,
    nodeIdsIn,
    progressWithIds,
    saveWithIds,
    sharedIdChanges,
    withFirstLanguageIds,
    withTranslationsSharingIds,
    type ChapterDocument,
    type ProgressData,
    type SaveData,
    type StoredNode,
} from '../../src/index'

const page = (id: string, text = id): StoredNode => ({ type: 'page', id, kind: 'narration', speakerId: null, text, commandsBefore: [], inlineCommands: [] })
const choice = (id: string, options: readonly (readonly [string, string])[]): StoredNode => ({
    type: 'choice',
    id,
    decisionId: 'answer',
    options: options.map(([optionId, valueId]) => ({ id: optionId, text: optionId, valueId, condition: null })),
})
const condition = (id: string, branches: readonly (readonly [string, StoredNode[]])[]): StoredNode => ({
    type: 'condition',
    id,
    branches: branches.map(([branchId, nodes], index) => ({
        id: branchId,
        condition: index === 0 ? { type: 'is', decisionId: 'answer', valueId: 'yes', negated: false } : null,
        nodes,
    })),
})
const set = (id: string): StoredNode => ({ type: 'set', id, decisionId: 'answer', valueId: 'yes' })

/** A chapter in English: a page, a choice, a page, a condition with a page in each branch. */
const ENGLISH: StoredNode[] = [
    page('en-1'),
    choice('en-choice', [['en-yes', 'yes'], ['en-no', 'no']]),
    page('en-2'),
    condition('en-if', [['en-then', [page('en-3')]], ['en-else', [page('en-4')]]]),
]

/** The same chapter in French, which needs two pages where English has one at the start. */
const FRENCH: StoredNode[] = [
    page('fr-1'),
    page('fr-1b'),
    choice('fr-choice', [['fr-yes', 'yes'], ['fr-no', 'no']]),
    page('fr-2'),
    condition('fr-if', [['fr-then', [page('fr-3')]], ['fr-else', [page('fr-4')]]]),
]

const chapterWith = (french: StoredNode[]): ChapterDocument => ({
    formatVersion: '3.13',
    id: 'chapter',
    title: 'The Letter',
    nodes: ENGLISH,
    translations: { fr: { title: 'La Lettre', nodes: french } },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
})

describe('the node identifiers a translation shares with the first language', () => {
    it('are those of the nodes lined up by structure: choices and their options, conditions and their branches, pages in order', () => {
        const shared = withFirstLanguageIds(ENGLISH, FRENCH)

        expect(nodeIdsIn(shared)).toEqual(['en-1', 'fr-1b', 'en-choice', 'en-yes', 'en-no', 'en-2', 'en-if', 'en-then', 'en-3', 'en-else', 'en-4'])
        // The text stays the translation's.
        expect(shared[0]).toMatchObject({ type: 'page', text: 'fr-1' })
    })

    it('leave a part that does not line up its own: a choice of other values, and what is inside it', () => {
        const other = [page('fr-1'), choice('fr-choice', [['fr-maybe', 'maybe']]), set('fr-set'), page('fr-2')]
        const changes = sharedIdChanges(ENGLISH, other)

        expect([...changes]).toEqual([['fr-1', 'en-1'], ['fr-2', 'en-2']])
        // No kind of node lines up with another kind.
        expect(nodeIdsIn(withFirstLanguageIds(ENGLISH, other))).toContain('fr-set')
    })

    it('pair options by the value they give, whatever their order', () => {
        const swapped = [choice('fr-choice', [['fr-no', 'no'], ['fr-yes', 'yes']])]
        const english = [choice('en-choice', [['en-yes', 'yes'], ['en-no', 'no']])]

        expect(sharedIdChanges(english, swapped).get('fr-no')).toBe('en-no')
    })

    it('are left alone in a translation sharing some already, lined up by an earlier import', () => {
        const partly = [page('en-1'), page('fr-2')]

        expect(withFirstLanguageIds(ENGLISH, partly)).toBe(partly)
    })
})

describe('translations kept before the languages shared their identifiers', () => {
    it('take the first language\'s, the changes told for the progress and saves', () => {
        const { chapter, changes } = withTranslationsSharingIds(chapterWith(FRENCH))

        expect(nodeIdsIn(chapter.translations?.fr?.nodes ?? [])).toContain('en-choice')
        expect(changes.get('fr-choice')).toBe('en-choice')
        expect(changes.get('fr-yes')).toBe('en-yes')
        expect(changes.has('fr-1b')).toBe(false)
    })

    it('leave a chapter already sharing them as it is', () => {
        const sharing = withTranslationsSharingIds(chapterWith(FRENCH)).chapter
        const again = withTranslationsSharingIds(sharing)

        expect(again.chapter).toBe(sharing)
        expect(again.changes.size).toBe(0)
    })
})

const save = (nodeId: string, choiceId: string, optionId: string): SaveData => ({
    saveFormat: 1,
    game: { id: 'game', name: 'Game' },
    savedAt: '2026-01-01T00:00:00.000Z',
    chapter: 'The Letter',
    excerpt: '',
    page: { chapterId: 'chapter', nodeId },
    decisions: {},
    stage: { background: null, music: null, characters: [] },
    choices: [{ choiceId, optionId, decision: 'Answer', option: 'yes' }],
})

describe('progress and saves named after a translation\'s own identifiers', () => {
    const changes = new Map([['fr-choice', 'en-choice'], ['fr-yes', 'en-yes'], ['fr-2', 'en-2'], ['fr-observe', 'en-observe']])

    it('name the shared ones: a save\'s place and the options it picked', () => {
        const renamed = saveWithIds(save('fr-2', 'fr-choice', 'fr-yes'), changes)

        expect(renamed.page?.nodeId).toBe('en-2')
        expect(renamed.choices).toEqual([{ choiceId: 'en-choice', optionId: 'en-yes', decision: 'Answer', option: 'yes' }])
        const untouched = save('en-2', 'en-choice', 'en-yes')

        expect(saveWithIds(untouched, changes)).toBe(untouched)
    })

    it('join a point reached in both languages, its options taken put together, and the pages read', () => {
        const point = (choiceId: string, optionId: string) => ({
            key: `${choiceId}:values`,
            chapterId: 'chapter',
            choiceId,
            reachedAt: '2026-01-01T00:00:00.000Z',
            save: save(choiceId, choiceId, optionId),
            taken: [{ optionId, next: { type: 'end' as const, endingId: 'ending' } }],
        })
        const progress: ProgressData = {
            ...emptyProgressOf({ id: 'game', name: 'Game' }),
            points: [point('en-choice', 'en-no'), point('fr-choice', 'fr-yes')],
            endingIds: ['ending'],
            readPageIds: ['en-2', 'fr-2', 'fr-observe:hall', 'fr-1b'],
        }
        const renamed = progressWithIds(progress, changes)

        expect(renamed.points.map(joined => joined.key)).toEqual(['en-choice:values'])
        expect(renamed.points[0]?.taken.map(option => option.optionId)).toEqual(['en-no', 'en-yes'])
        expect(renamed.readPageIds).toEqual(['en-2', 'en-observe:hall', 'fr-1b'])
        expect(renamed.endingIds).toEqual(['ending'])
        expect(progressWithIds(renamed, changes)).toBe(renamed)
    })
})
