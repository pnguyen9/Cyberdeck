import { CONTROL_DIRECTIVE_NAMES, STAGE_KEYWORDS } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { describe, expect, it } from 'vitest'
import {
    completionAt,
    OFFERED_DIRECTIVES,
    tagEndingAt,
    tagKind,
    tagProblem,
    tagsIn,
    tagStartingAt,
    withNewBranch,
    type TagVocabulary,
} from '../../src/editing/tagText'
import { cyberdeckLanguages, messagesIn } from '../../src/i18n/messages'

const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }
const VOCABULARY: TagVocabulary = {
    characters: [{ name: 'Marie', expressions: ['normal', 'smile', 'surprised'] }, { name: 'Jules', expressions: ['normal'] }],
    backgrounds: ['classroom', 'rooftop'],
    music: ['calm'],
    sounds: ['door'],
    illustrations: ['Kiss'],
    videos: ['Opening'],
    positions: ['far-left', 'left', 'center', 'right', 'far-right'],
    decisions: [{ name: 'Answer', values: ['Truth', 'Dodge'] }],
    counters: ['Trust'],
    endings: ['Gone', 'Home'],
    scenes: ['Caught'],
    dungeons: ['Undercroft'],
    styles: ['Whisper'],
    memories: ["The ghost's name"],
}

/** Suggestions with the caret where `|` is. */
function suggest(textWithCaret: string) {
    const caret = textWithCaret.indexOf('|')
    const completion = completionAt(textWithCaret.replace('|', ''), caret, VOCABULARY, 'en')

    return completion === null ? null : { from: completion.from, labels: completion.items.map(item => item.label) }
}

describe('suggestions in a gauge', () => {
    it('offer the counter, then none, the counters for the maximum, then each kind of word once', () => {
        expect(suggest('[gauge: T|')?.labels).toEqual(['Trust'])
        expect(suggest('[gauge: Trust n|')?.labels).toEqual(['none'])
        expect(suggest('[gauge: Trust / {|')?.labels).toEqual(['Trust'])
        expect(suggest('[gauge: Trust / 10 top |')?.labels).toEqual(['left', 'right', 'numbers', 'green', 'blue', 'red', 'gold', 'purple'])
        expect(suggest('[gauge: Trust / 10 top red numbers |')?.labels).toEqual(['left', 'right'])
        expect(suggest('[gauge: Trust / 10 = |')).toBeNull()
    })
})

describe('suggestions of the foe cards’ counters', () => {
    const vocabulary: TagVocabulary = { ...VOCABULARY, foeCounters: ['HP of Rat A', 'HP of {Aim}'] }
    const { counter, foeCounter } = messagesIn('en').tagText.details
    const offered = (textWithCaret: string) =>
        completionAt(textWithCaret.replace('|', ''), textWithCaret.indexOf('|'), vocabulary, 'en')?.items.map(item => [item.label, item.detail])

    it('offer them after the project’s counters wherever a counter is changed, tested or shown on a bar', () => {
        expect(offered('[add: |')).toEqual([['Trust', counter], ['HP of Rat A', foeCounter], ['HP of {Aim}', foeCounter]])
        expect(offered('[gauge: HP|')).toEqual([['HP of Rat A', foeCounter], ['HP of {Aim}', foeCounter]])
        expect(offered('[set: HP of R|')).toEqual([['HP of Rat A', foeCounter]])
        expect(offered('[if: HP|')).toEqual([['HP of Rat A', foeCounter], ['HP of {Aim}', foeCounter]])
        expect(offered('[if: HP of Rat A |')?.map(([label]) => label)).toEqual(['>=', '<=', '>', '<', 'is'])
    })
})

describe('suggestions in a dungeon’s sentences', () => {
    it('offer the phrases after a dungeon’s name, a wall set, sights and corners', () => {
        expect(suggest('[dungeon: Undercroft|')).toBeNull()
        expect(suggest('[dungeon: Undercroft, |')?.labels).toEqual(['walls of', 'seeing', 'map', 'named'])
        expect(suggest('[dungeon: Undercroft, walls of M|')?.labels).toEqual(['Marie'])
        expect(suggest('[dungeon: Undercroft, seeing |')?.labels)
            .toEqual(['1 square', '2 squares', '3 squares', '4 squares', '5 squares', '{Trust} squares'])
        expect(suggest('[dungeon: Undercroft, map top|')?.labels).toEqual(['top left', 'top right'])
    })

    it('offer a mark’s phrases, the eight first when nothing is typed, the scenes, pictures and conditions after them', () => {
        expect(suggest('[at R: |')?.labels).toEqual(['play', 'once', 'only if', 'door', 'locked until', 'way out =', 'show', 'shown on the map'])
        expect(suggest('[at R: play Caught, na|')?.labels).toEqual(['named'])
        expect(suggest('[at R: play C|')?.labels).toEqual(['Caught'])
        expect(suggest('[at R: play Caught, sh|')?.labels).toEqual(['show', 'shown on the map'])
        expect(suggest('[at R: show J|')?.labels).toEqual(['Jules'])
        expect(suggest('[at L: door, locked until Answer is |')?.labels).toEqual(['not', 'Truth', 'Dodge'])
    })

    it('offer what every step does, the sounds, the values a walk stops with, and where the party is placed', () => {
        expect(suggest('[every step: |')?.labels).toEqual(['add', 'set', 'play', 'only if'])
        expect(suggest('[every step: add T|')?.labels).toEqual(['Trust'])
        expect(suggest('[every step: add Trust, play |')?.labels).toEqual(['Caught'])
        expect(suggest('[step sound: d|')?.labels).toEqual(['door'])
        expect(suggest('[place party: U|')?.labels).toEqual(['Undercroft'])
        expect(suggest('[place party: Undercroft 6,2 |')?.labels).toEqual(['facing'])
        expect(suggest('[place party: Undercroft 6,2 facing w|')?.labels).toEqual(['west'])
        const walked = { ...VOCABULARY, decisions: [{ name: 'Undercroft', values: ['Drain'] }] }

        expect(completionAt('[stop walking: ', 15, walked, 'en')?.items.map(item => item.label)).toEqual(['Drain'])
    })
})

describe('tags in the text', () => {
    const text = '[bg: rooftop]\n— Marie: Hi. [marie: smile]There.'

    it('are found with their brackets', () => {
        expect(tagsIn(text).map(tag => text.slice(tag.start, tag.end))).toEqual(['[bg: rooftop]', '[marie: smile]'])
    })

    it('are removed whole: the one before the caret by Backspace, the one after by Delete', () => {
        expect(tagEndingAt(text, 13)?.content).toBe('bg: rooftop')
        expect(tagStartingAt(text, text.indexOf('[marie'))?.content).toBe('marie: smile')
        expect(tagEndingAt(text, 12)).toBeNull()
    })

    it('are coloured by kind', () => {
        expect(['bg: x', 'enter: Marie', 'Marie: smile', 'if: Answer is Truth', 'wait: 1'].map(tagKind)).toEqual([
            'stage',
            'character',
            'character',
            'control',
            'pause',
        ])
    })

    it('say what is wrong with them, as the import would', () => {
        expect(tagProblem('enter: Marie left', VOCABULARY, layout, 'en')).toBeNull()
        expect(tagProblem('enter: Marie left right', VOCABULARY, layout, 'en')).not.toBeNull()
        expect(tagProblem('ener: Marie', VOCABULARY, layout, 'en')).toContain('enter')
        expect(['style: Whisper', 'style: italic', 'style: none'].map(content => tagProblem(content, VOCABULARY, layout, 'en'))).toEqual([
            null,
            null,
            null,
        ])
        expect(tagProblem('tint: purple', VOCABULARY, layout, 'en')).toContain('sepia, night, grey or none')
        expect(['style: italic', 'shake', 'text: full'].map(tagKind)).toEqual(['stage', 'stage', 'stage'])
        expect(tagProblem('if: Nothing is checked here', VOCABULARY, layout, 'en')).toBeNull()
        expect(['dungeon: Undercroft', 'at R: play Rats, once', 'AT  r: door'].map(tagKind)).toEqual(['control', 'control', 'control'])
        expect(tagProblem('at R: play Rats, once', VOCABULARY, layout, 'en')).toBeNull()
        expect(tagProblem('tint: purple', VOCABULARY, layout, 'fr')).toBe(
            '[tint: …] n’est pas compris\u00a0: il attend sepia, night, grey ou none.',
        )
    })
})

describe('a new branch', () => {
    it('goes before the block\'s own [else], past the blocks inside it, or before its [end]', () => {
        expect(withNewBranch('[if: A is B]\n[if: C is D]\nInside.\n[else]\nNot.\n[end]\n[else]\nOther.\n[end]'))
            .toBe('[if: A is B]\n[if: C is D]\nInside.\n[else]\nNot.\n[end]\n[else if: ]\n\n[else]\nOther.\n[end]')
        expect(withNewBranch('[if: A is B]\nYes.\n[end]')).toBe('[if: A is B]\nYes.\n[else if: ]\n\n[end]')
    })
})

describe('suggestions', () => {
    it('offer directives and characters after an opening bracket', () => {
        expect(suggest('[|')?.labels.slice(0, 3)).toEqual(['bg', 'transition', 'music'])
        expect(suggest('Text [e|')?.labels).toEqual(['enter', 'exit', 'else if', 'else', 'end', 'ending', 'every step'])
        expect(suggest('[Ma|')).toEqual({ from: 1, labels: ['Marie'] })
    })

    it('offer the names of what the directive takes', () => {
        expect(suggest('[bg: r|')?.labels).toEqual(['rooftop'])
        expect(suggest('[music: |')?.labels).toEqual(['calm', 'stop'])
        expect(suggest('[marie: s|')?.labels).toEqual(['smile', 'surprised'])
        expect(suggest('[ending: |')?.labels).toEqual(['Gone', 'Home'])
        expect(suggest('[remember: The|')?.labels).toEqual(["The ghost's name"])
    })

    it('offer a character first, then where and how it enters', () => {
        expect(suggest('[enter: J|')).toEqual({ from: 8, labels: ['Jules'] })
        expect(suggest('[enter: Marie s|')?.labels).toEqual(['smile', 'surprised', 'slide-from-left', 'slide-from-right'])
        expect(suggest('[exit: Marie f|')?.labels).toEqual(['fade'])
    })

    it('follow the grammar of conditions', () => {
        expect(suggest('[if: |')?.labels).toEqual(['Answer', 'Trust', 'remembered', 'seen ending', 'not'])
        expect(suggest('[if: Answer is Truth and Trust |')?.labels).toEqual(['>=', '<=', '>', '<', 'is'])
        // A word in the middle of a tag brings the space that follows; one that ends the tag closes it.
        expect(completionAt('[if: Ans', 8, VOCABULARY, 'en')?.items[0]?.insert).toBe('Answer ')
        expect(completionAt('[play: Ca', 9, VOCABULARY, 'en')?.items[0]?.insert).toBe('Caught]')
        expect(suggest('[add: T|')?.labels).toEqual(['Trust'])
        expect(suggest('[set: |')?.labels).toEqual(['Answer', 'Trust'])
        expect(suggest('[unset: |')?.labels).toEqual(['Answer'])
        expect(suggest('[if: Answer is |')?.labels).toEqual(['not', 'Truth', 'Dodge'])
        expect(suggest('[if: Answer is not D|')?.labels).toEqual(['Dodge'])
        expect(suggest('[if: seen ending |')?.labels).toEqual(['Gone', 'Home'])
        expect(suggest('[set: Answer = T|')?.labels).toEqual(['Truth'])
    })

    it('describe what they offer in the author\'s language, the words of the syntax staying as they are', () => {
        const completion = completionAt('[bg: r', 6, VOCABULARY, 'fr')

        expect(completion?.items.map(item => [item.label, item.detail])).toEqual([['rooftop', 'décor']])
        expect(completionAt('[e', 2, VOCABULARY, 'fr')?.items[0]).toEqual({
            label: 'enter',
            insert: 'enter: ',
            detail: 'un personnage entre en scène',
        })
    })

    it('offer every directive of core but its other spellings and the ones the import refuses', () => {
        const coreDirectives = [...STAGE_KEYWORDS, ...CONTROL_DIRECTIVE_NAMES]

        expect(coreDirectives.filter(directive => !OFFERED_DIRECTIVES.includes(directive))).toEqual(['background', 'cg', 'end if', 'label', 'jump'])
        expect(suggest('[ask c|')?.labels).toEqual(['ask code'])
        expect(inserts('[dun|')).toEqual({ from: 1, inserts: ['dungeon: '] })
        expect(inserts('[wal|')).toEqual({ from: 1, inserts: ['walk: '] })
        expect(suggest('[walk: Und|')?.labels).toEqual(['Undercroft'])
        // The mark comes before the colon: `[at R: …]`.
        expect(completionAt('[a', 2, VOCABULARY, 'en')?.items.find(item => item.label === 'at')?.insert).toBe('at ')
    })

    it.each(Object.keys(cyberdeckLanguages) as Locale[])('describe each directive they offer in %s', locale => {
        const undescribed = OFFERED_DIRECTIVES.filter(directive => {
            const offered = completionAt(`[${directive}`, directive.length + 1, VOCABULARY, locale)?.items.find(item => item.label === directive)

            return offered === undefined || offered.detail === ''
        })

        expect(undescribed).toEqual([])
    })

    it('stop once the tag is closed, or outside any tag', () => {
        expect(suggest('[bg: rooftop] |')).toBeNull()
        expect(suggest('Plain text|')).toBeNull()
    })
})

/** What is inserted, and from where, with the caret where `|` is. */
function inserts(textWithCaret: string) {
    const caret = textWithCaret.indexOf('|')
    const completion = completionAt(textWithCaret.replace('|', ''), caret, VOCABULARY, 'en')

    return completion === null ? null : { from: completion.from, inserts: completion.items.map(item => item.insert) }
}

describe('suggestions in each kind of tag', () => {
    // Names that close the tag end with `]`; words in the middle of one bring the space that follows.
    it.each([
        ['[background: c|', { from: 13, inserts: ['classroom]'] }],
        ['[video: |', { from: 8, inserts: ['Opening]'] }],
        ['[sound: |', { from: 8, inserts: ['door]'] }],
        ['[voice: d|', { from: 8, inserts: ['door]'] }],
        ['[transition: |', { from: 13, inserts: ['fade ', 'black ', 'white '] }],
        ['[transition: fade b|', { from: 18, inserts: ['black '] }],
        ['[shake: |', { from: 8, inserts: ['strong ', 'on '] }],
        ['[flash: |', { from: 8, inserts: ['white ', 'red ', 'black ', 'on '] }],
        ['[flash: red on |', { from: 15, inserts: ['Marie]', 'Jules]'] }],
        ['[party: |', { from: 8, inserts: ['Marie ', 'Jules ', 'none]'] }],
        ['[party: Marie, J|', { from: 15, inserts: ['Jules '] }],
        ['[overlay: |', { from: 10, inserts: ['Marie ', 'Jules ', 'none ', 'add ', 'remove '] }],
        ['[overlay: Marie |', { from: 16, inserts: ['on ', 'behind '] }],
        ['[overlay: add |', { from: 14, inserts: ['Marie ', 'Jules '] }],
        ['[overlay: add Marie |', { from: 20, inserts: ['on ', 'behind '] }],
        ['[frame: Marie on J|', { from: 17, inserts: ['Jules]'] }],
        ['[sort: Turns = |', { from: 15, inserts: ['places of ', 'members of the party]'] }],
        ['[sort: Turns = places of Speed |', { from: 31, inserts: ['highest first]', 'lowest first]'] }],
        ['[fade out: |', { from: 11, inserts: ['black ', 'white '] }],
        ['[illustration: |', { from: 15, inserts: ['Kiss]', 'none]'] }],
        ['[cg: K|', { from: 5, inserts: ['Kiss]'] }],
        ['[text: |', { from: 7, inserts: ['full]', 'box]'] }],
        ['[style: |', { from: 8, inserts: ['Whisper]', 'none]', 'italic]', 'bold]'] }],
        ['[tint: |', { from: 7, inserts: ['sepia]', 'night]', 'grey]', 'none]'] }],
        ['[play: |', { from: 7, inserts: ['Caught]'] }],
        ['[forget: |', { from: 9, inserts: ['The ghost\'s name]'] }],
        ['[choice: |', { from: 9, inserts: ['Answer]'] }],
        ['[choice: A|', { from: 9, inserts: ['Answer]'] }],
        ['[choice: Answer |', { from: 16, inserts: ['below ', 'as a street of ', 'on foes ', 'on party '] }],
        ['[choice: Answer below |', null],
        ['[choice: Answer a|', { from: 16, inserts: ['as a street of '] }],
        ['[choice: Answer as a street of |', { from: 31, inserts: ['Marie]', 'Jules]'] }],
        ['[choice: Answer as a street of J|', { from: 31, inserts: ['Jules]'] }],
        ['[choice: Answer as a street of Jules |', null],
        ['[choice: Answer as a street of Jules, |', { from: 38, inserts: ['buttons stay]'] }],
        ['[choice: Answer 10s below, |', { from: 27, inserts: ['buttons stay]'] }],
        ['[choice: Answer, b|', { from: 17, inserts: ['buttons stay]'] }],
        ['[music: calm, |', { from: 14, inserts: ['once]'] }],
        ['[music: Calm,o|', { from: 13, inserts: ['once]'] }],
        ['[music: stop, |', null],
        ['[music: storm, |', null],
        ['[add: |', { from: 6, inserts: ['Trust '] }],
        ['[gauge: |', { from: 8, inserts: ['Trust ', 'none]'] }],
        ['[gauge: Trust |', { from: 14, inserts: ['none]'] }],
        ['[gauge: Trust / 1|', null],
        ['[gauge: Trust / {T|', { from: 17, inserts: ['Trust} '] }],
        ['[gauge: Trust / 10 bottom right green |', { from: 38, inserts: ['numbers '] }],
        ['[shown: |', { from: 8, inserts: ['Answer]', 'Trust]', 'endings reached]'] }],
        ['[shown: Answer, T|', { from: 16, inserts: ['Trust]'] }],
        ['[shown after an ending: |', { from: 24, inserts: ['Answer]', 'Trust]', 'endings reached]'] }],
        ['[shown while not zero: |', { from: 23, inserts: ['Trust]'] }],
        ['[unset: Answer = |', { from: 17, inserts: ['Truth]', 'Dodge]'] }],
        ['[set: Trust = |', null],
        ['[else if: |', { from: 10, inserts: ['Answer ', 'Trust ', 'remembered ', 'seen ending ', 'not '] }],
        ['[only if: A|', { from: 10, inserts: ['Answer '] }],
        ['[if: not |', { from: 9, inserts: ['Answer ', 'remembered ', 'seen ending '] }],
        ['[if: Answer is not |', { from: 19, inserts: ['Truth ', 'Dodge '] }],
        ['[if: remembered |', { from: 16, inserts: ['The ghost\'s name '] }],
        ['[if: Trust and |', { from: 15, inserts: ['Answer ', 'Trust ', 'remembered ', 'seen ending ', 'not '] }],
        ['[if: Answer |', { from: 12, inserts: ['is ', 'and ', 'or '] }],
        ['[move: Marie |', { from: 13, inserts: ['far-left ', 'left ', 'center ', 'right ', 'far-right ', 'near ', 'far ', 'instant '] }],
        ['[enter: |', { from: 8, inserts: ['Marie ', 'Jules '] }],
        ['[exit: Marie |', { from: 13, inserts: ['instant ', 'fade ', 'slide-to-left ', 'slide-to-right ', 'wait '] }],
        ['[enter: Marie left |', { from: 19, inserts: ['far-left ', 'left ', 'center ', 'right ', 'far-right ', 'facing-left ', 'facing-right ', 'near '] }],
        ['[Marie: smile |', { from: 14, inserts: ['flip]'] }],
        ['[Marie: smile flip |', { from: 19, inserts: ['wait]'] }],
        ['[Marie: |', { from: 8, inserts: ['normal]', 'smile]', 'surprised]'] }],
        ['[Nobody: x |', { from: 11, inserts: ['flip]'] }],
        ['[Jules: n|', { from: 8, inserts: ['normal]'] }],
        ['[  en|', { from: 3, inserts: ['enter: ', 'end]', 'ending: '] }],
    ])('in %j', (textWithCaret, expected) => {
        expect(inserts(textWithCaret)).toEqual(expected)
    })

    it('start after the last line break, and only inside an open tag', () => {
        expect(inserts('a [bg: x]\n[|')?.from).toBe(11)
        expect(inserts('[bg: \n|')).toBeNull()
        expect(inserts('[]|')).toBeNull()
    })
})
