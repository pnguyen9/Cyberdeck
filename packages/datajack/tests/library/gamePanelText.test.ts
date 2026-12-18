import { describe, expect, it } from 'vitest'
import { messagesIn } from '../../src/i18n/messages'
import { chaptersLine, eraseChoices, questionText, startLabel } from '../../src/library/gamePanelText'
import { libraryCard } from '../../src/library/libraryCards'
import { someGame } from './libraryHarness'

const words = messagesIn('en').library
const letter = someGame('The Letter')

describe('a game\'s panel, worded', () => {
    it('counts the chapters alone, all installed, for a game without endings or illustrations', () => {
        expect(chaptersLine(libraryCard(letter.entry, null, null, 'en'), words, 'en')).toBe(words.chapterCount({ count: 1 }))
    })

    it('says how many chapters are installed, then the endings reached and the illustrations seen', () => {
        const entry = {
            ...letter.entry,
            endingCount: 3,
            illustrationCount: 4,
            chapters: [{ id: 'one', title: 'One', included: true }, { id: 'two', title: 'Two', included: false }],
        }
        const progress = { ...letter.emptyProgress(), endingIds: ['end'], illustrationIds: ['first', 'second'] }

        expect(chaptersLine(libraryCard(entry, null, progress, 'en'), words, 'en')).toBe(
            `${words.someChaptersMissing({ installed: 1, total: 2, missing: 'Two', missingCount: 1 })} · ${words.endingsReached({ reached: 1, total: 3 })} · ${words.illustrationsSeen({ seen: 2, total: 4 })}`,
        )
        expect(chaptersLine(libraryCard({ ...entry, endingCount: 0 }, null, progress, 'en'), words, 'en')).toBe(
            `${words.someChaptersMissing({ installed: 1, total: 2, missing: 'Two', missingCount: 1 })} · ${words.illustrationsSeen({ seen: 2, total: 4 })}`,
        )
    })

    it('asks the question of the action that waits for it', () => {
        expect(questionText('remove', 'The Letter', words)).toBe(words.confirmRemove({ gameName: 'The Letter' }))
        expect(questionText('erase', 'The Letter', words)).toBe(words.confirmEraseGame({ gameName: 'The Letter' }))
        expect(questionText('restart', 'The Letter', words)).toBe(words.confirmStartOver)
    })

    it('plays a game without an autosave, and starts a new game over one', () => {
        expect(startLabel({ autosave: null }, words)).toBe(words.play)
        expect(startLabel({ autosave: letter.save() }, words)).toBe(words.newGame)
    })

    it('offers to erase the progress, the saves, or both', () => {
        expect(eraseChoices(words)).toEqual([
            { label: words.eraseProgress, erased: { saves: false, progress: true } },
            { label: words.eraseSaves, erased: { saves: true, progress: false } },
            { label: words.eraseBoth, erased: { saves: true, progress: true } },
        ])
    })
})
